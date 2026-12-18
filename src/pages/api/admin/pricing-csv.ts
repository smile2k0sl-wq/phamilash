import type { APIRoute } from 'astro';
import { invalidateCatalogCache } from '../../../lib/cache/catalog-cache';
import { getWorkerEnv } from '../../../lib/env';
import { resolveCommerceRepository } from '../../../lib/repositories';

const HEADER = [
  'sku',
  'product_slug',
  'product_title',
  'variant_label',
  'price_usd',
  'compare_at_usd',
  'stock_quantity',
  'sapo_variant_id',
  'sapo_sku',
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** RFC4180-style parser supporting quoted fields, escaped quotes and embedded newlines. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

export const GET: APIRoute = async () => {
  const { repo } = await resolveCommerceRepository();
  const products = await repo.getAllProductsAdmin();
  const lines = [HEADER.join(',')];
  for (const p of products) {
    for (const v of p.variants) {
      lines.push(
        [
          v.sku,
          p.slug,
          p.title,
          v.optionLabel ??
            [v.dimension, v.curl, v.thickness, v.length].filter(Boolean).join(' / '),
          (v.priceUsdCents / 100).toFixed(2),
          v.compareAtPriceCents != null ? (v.compareAtPriceCents / 100).toFixed(2) : '',
          v.stockQuantity,
          v.sapoVariantId ?? '',
          v.sapoSku ?? '',
        ]
          .map(csvCell)
          .join(','),
      );
    }
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response('\uFEFF' + lines.join('\r\n') + '\r\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="phamilash-prices-${date}.csv"`,
    },
  });
};

interface PriceUpdate {
  sku: string;
  priceUsdCents: number;
  compareAtPriceCents: number | null | undefined;
  stockQuantity: number | undefined;
  sapoVariantId?: string;
  sapoSku?: string;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as { csvText?: string };
    if (typeof body.csvText !== 'string' || !body.csvText.trim()) {
      return json({ ok: false, error: 'csvText is required.' }, 400);
    }
    const rows = parseCsv(body.csvText);
    if (rows.length < 2) {
      return json({ ok: false, error: 'CSV must include a header and at least one row.' }, 400);
    }
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const col = (name: string) => header.indexOf(name);
    const iSku = col('sku');
    const iPrice = col('price_usd');
    const iCompare = col('compare_at_usd');
    const iStock = col('stock_quantity');
    const iSapoVariant = col('sapo_variant_id');
    const iSapoSku = col('sapo_sku');
    if (iSku < 0 || iPrice < 0) {
      return json({ ok: false, error: 'CSV header must include sku and price_usd.' }, 400);
    }

    const errors: string[] = [];
    const updates: PriceUpdate[] = [];
    let skipped = 0;
    const seen = new Set<string>();

    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      const line = r + 1;
      const sku = (cells[iSku] ?? '').trim();
      if (!sku) {
        errors.push(`Line ${line}: missing sku.`);
        skipped++;
        continue;
      }
      if (seen.has(sku.toUpperCase())) {
        errors.push(`Line ${line}: duplicate sku ${sku}.`);
        skipped++;
        continue;
      }
      const price = Number((cells[iPrice] ?? '').trim());
      if (!Number.isFinite(price) || price <= 0) {
        errors.push(`Line ${line}: invalid price_usd for ${sku}.`);
        skipped++;
        continue;
      }
      let compare: number | null | undefined;
      if (iCompare >= 0) {
        const raw = (cells[iCompare] ?? '').trim();
        if (raw === '') {
          compare = null;
        } else {
          const n = Number(raw);
          if (!Number.isFinite(n) || n < 0) {
            errors.push(`Line ${line}: invalid compare_at_usd for ${sku}.`);
            skipped++;
            continue;
          }
          compare = n > 0 ? Math.round(n * 100) : null;
        }
      }
      let stock: number | undefined;
      if (iStock >= 0) {
        const raw = (cells[iStock] ?? '').trim();
        if (raw !== '') {
          const n = Number(raw);
          if (!Number.isInteger(n) || n < 0) {
            errors.push(`Line ${line}: invalid stock_quantity for ${sku}.`);
            skipped++;
            continue;
          }
          stock = n;
        }
      }
      let sapoVariantId: string | undefined;
      if (iSapoVariant >= 0) {
        const raw = (cells[iSapoVariant] ?? '').trim();
        if (raw !== '') {
          if (!/^\d+$/.test(raw)) {
            errors.push(`Line ${line}: sapo_variant_id must be numeric for ${sku}.`);
            skipped++;
            continue;
          }
          sapoVariantId = raw;
        }
      }
      const sapoSku =
        iSapoSku >= 0 ? (cells[iSapoSku] ?? '').trim() || undefined : undefined;
      seen.add(sku.toUpperCase());
      updates.push({
        sku,
        priceUsdCents: Math.round(price * 100),
        compareAtPriceCents: compare,
        stockQuantity: stock,
        sapoVariantId,
        sapoSku,
      });
    }

    const { repo, mode } = await resolveCommerceRepository();
    const env = await getWorkerEnv();
    let updated = 0;

    if (mode === 'd1' && env.DB) {
      const db = env.DB;
      const stmts = updates.map((u) => {
        const sets = ['price_usd_cents = ?'];
        const binds: Array<number | string | null> = [u.priceUsdCents];
        if (u.compareAtPriceCents !== undefined) {
          sets.push('compare_at_price_cents = ?');
          binds.push(u.compareAtPriceCents);
        }
        if (u.stockQuantity !== undefined) {
          sets.push('stock_quantity = ?');
          binds.push(u.stockQuantity);
        }
        if (u.sapoVariantId !== undefined) {
          sets.push('sapo_variant_id = ?');
          binds.push(u.sapoVariantId);
        }
        if (u.sapoSku !== undefined) {
          sets.push('sapo_sku = ?');
          binds.push(u.sapoSku);
        }
        return db
          .prepare(`UPDATE product_variants SET ${sets.join(', ')} WHERE sku = ?`)
          .bind(...binds, u.sku);
      });
      for (let i = 0; i < stmts.length; i += 80) {
        const results = await db.batch(stmts.slice(i, i + 80));
        results.forEach((res, idx) => {
          if ((res.meta?.changes ?? 0) > 0) {
            updated++;
          } else {
            skipped++;
            errors.push(`SKU not found: ${updates[i + idx].sku}`);
          }
        });
      }
    } else {
      const products = await repo.getAllProductsAdmin();
      const bySku = new Map(
        products.flatMap((p) => p.variants.map((v) => [v.sku.toUpperCase(), v] as const)),
      );
      for (const u of updates) {
        const v = bySku.get(u.sku.toUpperCase());
        if (!v) {
          skipped++;
          errors.push(`SKU not found: ${u.sku}`);
          continue;
        }
        await repo.upsertVariant({
          id: v.id,
          productId: v.productId,
          sku: v.sku,
          dimension: v.dimension,
          curl: v.curl,
          thickness: v.thickness,
          length: v.length,
          lengthType: v.lengthType,
          optionLabel: v.optionLabel,
          priceUsdCents: u.priceUsdCents,
          compareAtPriceCents:
            u.compareAtPriceCents !== undefined ? u.compareAtPriceCents : v.compareAtPriceCents,
          stockQuantity: u.stockQuantity !== undefined ? u.stockQuantity : v.stockQuantity,
          weightGrams: v.weightGrams,
          imageUrl: v.imageUrl,
          isActive: v.isActive,
          sapoVariantId: u.sapoVariantId ?? v.sapoVariantId ?? null,
          sapoSku: u.sapoSku ?? v.sapoSku ?? null,
        });
        updated++;
      }
    }

    if (updated > 0) {
      await invalidateCatalogCache(env.SESSION, ['products']);
    }

    return json({ ok: true, updated, skipped, errors: errors.slice(0, 100) });
  } catch (err) {
    return json(
      { ok: false, error: err instanceof Error ? err.message : 'CSV import failed.' },
      400,
    );
  }
};
