import { getWorkerEnv } from '../env';

const VND_TO_USD_RATE = 25_400;
const D1_BATCH_SIZE = 80;

const EXPORT_DENYLIST_KEYWORDS: readonly string[] = [
  'keo noi',
  'keo dan mi',
  'glue',
  'adhesive',
  'sap thao',
  'remover',
  'primer',
  'bonder',
  'super bonder',
  'bot ve sinh',
  'shampoo',
  'cleanser',
  'gel thao',
  'nuoc rua',
  'dung dich',
  'pin',
  'battery',
  'batteries',
  'den led',
  'den uv',
  'uv lamp',
  'may say',
  'quat mini',
  'may phun',
  'liquid',
  'serum',
  'cream',
  'oil',
  'alcohol',
  'acetone',
  'aerosol',
  'thuoc uon',
  'thuoc nhuom',
  'uon mi',
];

const EXPORT_ALLOWLIST_SIGNALS: readonly string[] = [
  'mi fan',
  'mi khay',
  'mi chum',
  'mi classic',
  'mi volume',
  'mi flat',
  'mi anime',
  'mi mau',
  'nhip',
  'tweezer',
  'lash',
  'bang keo',
  'tape',
  'gelpad',
  'gel patch',
  'choi',
  'tam bong',
  'guong',
  'mirror',
  'de dung',
  'khay',
  'pallet',
  'keo cat',
  'scissors',
  'tui',
  'hop',
  'mannequin',
  'dau canh',
];

export interface SapoExportSafetyResult {
  safe: boolean;
  reason?: string;
}

export interface SapoIncomingVariant {
  id?: number | string | null;
  variant_id?: number | string | null;
  sku?: string | null;
  barcode?: string | null;
  title?: string | null;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  price?: number | string | null;
  compare_at_price?: number | string | null;
  inventory_quantity?: number | string | null;
  available?: number | string | null;
  grams?: number | string | null;
  weight?: number | string | null;
  image_src?: string | null;
}

export interface SapoIncomingProduct {
  id?: number | string | null;
  name?: string | null;
  title?: string | null;
  alias?: string | null;
  handle?: string | null;
  content?: string | null;
  body_html?: string | null;
  summary?: string | null;
  product_type?: string | null;
  tags?: string | string[] | null;
  images?: Array<string | { src?: string | null; url?: string | null }> | null;
  image?: string | { src?: string | null; url?: string | null } | null;
  variants?: SapoIncomingVariant[] | null;
}

export interface SapoProductDeleteInput {
  sapoProductId?: string | number | null;
  sapoVariantIds?: Array<string | number>;
}

export interface SapoDeleteSyncResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  deletedVariants: number;
  deletedProducts: number;
  draftedProducts: number;
}

export interface SapoUpsertSyncResult {
  ok: boolean;
  skipped?: boolean;
  action: 'inventory_updated' | 'draft_created' | 'skipped_unsafe' | 'skipped_no_db';
  reason?: string;
  productId?: string;
  slug?: string;
  updatedVariants?: number;
  createdVariants?: number;
  stockBoundaryChanged?: boolean;
}

export interface SapoInventoryLevelInput {
  sapoVariantId?: string | number | null;
  sapoSku?: string | null;
  available: number;
}

function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(normalizedText: string, keyword: string): boolean {
  if (!keyword) return false;
  if (keyword.length <= 3) {
    const pattern = new RegExp(
      `(?:^|[^a-z0-9])${escapeRegExp(keyword)}(?:s|es)?(?:$|[^a-z0-9])`,
    );
    return pattern.test(normalizedText);
  }
  return normalizedText.includes(keyword);
}

function normalizeTags(tags?: string | string[] | null): string[] {
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function slugify(value: string): string {
  const base = normalizeVietnamese(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || `sapo-product-${Date.now().toString(36)}`;
}

function parseStockQuantity(variant: SapoIncomingVariant): number {
  const raw = variant.inventory_quantity ?? variant.available ?? 0;
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.round(num));
}

function estimateUsdPricingFromVnd(vndPriceRaw: number | string | null | undefined): {
  priceUsdCents: number;
  compareAtPriceCents: number;
} {
  const vnd = Number(vndPriceRaw ?? 0);
  const rawUsdCents =
    Number.isFinite(vnd) && vnd > 0 ? (vnd / VND_TO_USD_RATE) * 100 : 100;
  const priceUsdCents = Math.max(100, Math.round(rawUsdCents / 50) * 50);
  const compareAtPriceCents = Math.max(
    priceUsdCents + 50,
    Math.round((priceUsdCents * 1.4) / 50) * 50,
  );
  return { priceUsdCents, compareAtPriceCents };
}

function extractImageUrls(payload: SapoIncomingProduct): string[] {
  const urls: string[] = [];
  if (Array.isArray(payload.images)) {
    for (const img of payload.images) {
      if (typeof img === 'string' && img.trim()) {
        urls.push(img.trim());
      } else if (img && typeof img === 'object') {
        const candidate = (img.src ?? img.url ?? '').trim();
        if (candidate) urls.push(candidate);
      }
    }
  }
  if (urls.length === 0 && payload.image) {
    if (typeof payload.image === 'string' && payload.image.trim()) {
      urls.push(payload.image.trim());
    } else if (typeof payload.image === 'object') {
      const candidate = (payload.image.src ?? payload.image.url ?? '').trim();
      if (candidate) urls.push(candidate);
    }
  }
  return Array.from(new Set(urls)).slice(0, 10);
}

async function runBatches(
  db: D1Database,
  statements: D1PreparedStatement[],
): Promise<void> {
  for (let i = 0; i < statements.length; i += D1_BATCH_SIZE) {
    await db.batch(statements.slice(i, i + D1_BATCH_SIZE));
  }
}

/**
 * Classifies whether an incoming Sapo product is safe for international air export
 * (dry lash trays & tools only — blocks liquids, adhesives, batteries, electronics, chemicals).
 */
export function isExportSafeSapoProduct(
  title: string,
  productType?: string,
  tags?: string[],
): SapoExportSafetyResult {
  const combined = normalizeVietnamese(
    [title ?? '', productType ?? '', ...(tags ?? [])].join(' '),
  );

  if (!combined) {
    return {
      safe: false,
      reason: 'Outside export-safe lash/dry-tools whitelist',
    };
  }

  for (const denied of EXPORT_DENYLIST_KEYWORDS) {
    if (matchesKeyword(combined, denied)) {
      return {
        safe: false,
        reason: `Blocked by export safety denylist (${denied})`,
      };
    }
  }

  for (const allowed of EXPORT_ALLOWLIST_SIGNALS) {
    if (matchesKeyword(combined, allowed)) {
      return { safe: true };
    }
  }

  return {
    safe: false,
    reason: 'Outside export-safe lash/dry-tools whitelist',
  };
}

/**
 * Removes deleted Sapo variants from D1.
 * Any affected product left with 0 variants is marked `draft` if referenced by `order_items`
 * (preserving order history), or deleted cleanly if never ordered.
 */
export async function syncSapoProductDelete({
  sapoProductId,
  sapoVariantIds,
}: SapoProductDeleteInput): Promise<SapoDeleteSyncResult> {
  const env = await getWorkerEnv();
  const db = env.DB;

  if (!db) {
    return {
      ok: true,
      skipped: true,
      reason: 'D1 database binding unavailable.',
      deletedVariants: 0,
      deletedProducts: 0,
      draftedProducts: 0,
    };
  }

  const normalizedVariantIds = Array.from(
    new Set(
      (sapoVariantIds ?? [])
        .map((id) => String(id).trim())
        .filter(Boolean),
    ),
  );
  const candidateProductIds = new Set<string>();
  const deletedVariantIdsByProduct = new Map<string, string[]>();
  let deletedVariants = 0;

  if (sapoProductId !== null && sapoProductId !== undefined && String(sapoProductId).trim()) {
    const sapoPrefixedId = `sapo-${String(sapoProductId).trim()}`;
    const existingProd = await db
      .prepare('SELECT id FROM products WHERE id = ?')
      .bind(sapoPrefixedId)
      .first<{ id: string }>();
    if (existingProd?.id) {
      candidateProductIds.add(existingProd.id);
      const prodVariants = await db
        .prepare('SELECT id FROM product_variants WHERE product_id = ?')
        .bind(existingProd.id)
        .all<{ id: string }>();
      for (const row of prodVariants.results ?? []) {
        const list = deletedVariantIdsByProduct.get(existingProd.id) ?? [];
        list.push(row.id);
        deletedVariantIdsByProduct.set(existingProd.id, list);
      }
      if (normalizedVariantIds.length === 0 && (prodVariants.results?.length ?? 0) > 0) {
        const delRes = await db
          .prepare('DELETE FROM product_variants WHERE product_id = ?')
          .bind(existingProd.id)
          .run();
        deletedVariants += delRes.meta?.changes ?? 0;
      }
    }
  }

  if (normalizedVariantIds.length > 0) {
    const placeholders = normalizedVariantIds.map(() => '?').join(', ');
    const matchedRows = await db
      .prepare(
        `SELECT id, product_id FROM product_variants WHERE sapo_variant_id IN (${placeholders})`,
      )
      .bind(...normalizedVariantIds)
      .all<{ id: string; product_id: string }>();

    for (const row of matchedRows.results ?? []) {
      candidateProductIds.add(row.product_id);
      const list = deletedVariantIdsByProduct.get(row.product_id) ?? [];
      list.push(row.id);
      deletedVariantIdsByProduct.set(row.product_id, list);
    }

    if ((matchedRows.results?.length ?? 0) > 0) {
      const delRes = await db
        .prepare(
          `DELETE FROM product_variants WHERE sapo_variant_id IN (${placeholders})`,
        )
        .bind(...normalizedVariantIds)
        .run();
      deletedVariants += delRes.meta?.changes ?? matchedRows.results?.length ?? 0;
    }
  }

  let deletedProducts = 0;
  let draftedProducts = 0;
  const now = new Date().toISOString();

  for (const productId of candidateProductIds) {
    const remaining = await db
      .prepare('SELECT COUNT(*) AS cnt FROM product_variants WHERE product_id = ?')
      .bind(productId)
      .first<{ cnt: number }>();

    if ((remaining?.cnt ?? 0) > 0) {
      continue;
    }

    const removedVariantIds = Array.from(
      new Set(deletedVariantIdsByProduct.get(productId) ?? []),
    );
    let referencedInOrders = false;

    if (removedVariantIds.length > 0) {
      const orderPlaceholders = removedVariantIds.map(() => '?').join(', ');
      const refRow = await db
        .prepare(
          `SELECT id FROM order_items WHERE variant_id IN (${orderPlaceholders}) LIMIT 1`,
        )
        .bind(...removedVariantIds)
        .first<{ id: string }>();
      referencedInOrders = Boolean(refRow?.id);
    }

    if (referencedInOrders) {
      await db
        .prepare("UPDATE products SET status = 'draft', updated_at = ? WHERE id = ?")
        .bind(now, productId)
        .run();
      draftedProducts++;
    } else {
      await db
        .prepare('DELETE FROM products WHERE id = ?')
        .bind(productId)
        .run();
      deletedProducts++;
    }
  }

  return {
    ok: true,
    deletedVariants,
    deletedProducts,
    draftedProducts,
  };
}

/**
 * Smart Sapo product upsert:
 * - Existing variants (matched by `sapo_variant_id` or `sapo_sku`): updates ONLY `stock_quantity`
 *   so manual `/mi-tam` English titles, USD prices, images, descriptions, and SEO metadata are 100% preserved.
 * - Brand-new products (no variants matched in D1): runs export-safety filter; if safe, inserts as
 *   `status = 'draft'` with estimated USD price (VND / 25,400 rounded to $0.50, min $1.00, +40% compare-at).
 */
export async function syncSapoProductUpsert(
  payload: SapoIncomingProduct,
): Promise<SapoUpsertSyncResult> {
  const env = await getWorkerEnv();
  const db = env.DB;

  if (!db) {
    return {
      ok: true,
      skipped: true,
      action: 'skipped_no_db',
      reason: 'D1 database binding unavailable.',
    };
  }

  const incomingVariants = Array.isArray(payload.variants) ? payload.variants : [];
  const matchedUpdates: Array<{
    variantId: string;
    stockQuantity: number;
    crossedZero: boolean;
  }> = [];

  // Batch lookup by indexed `sapo_variant_id` first (1 query instead of N full table scans!)
  const incomingSapoIds = Array.from(
    new Set(
      incomingVariants
        .map((v) => {
          const raw = v.id ?? v.variant_id;
          return raw !== null && raw !== undefined && String(raw).trim()
            ? String(raw).trim()
            : null;
        })
        .filter((x): x is string => Boolean(x)),
    ),
  );

  const bySapoId = new Map<string, { id: string; stock_quantity: number }>();
  for (let i = 0; i < incomingSapoIds.length; i += 60) {
    const chunk = incomingSapoIds.slice(i, i + 60);
    const placeholders = chunk.map(() => '?').join(',');
    const res = await db
      .prepare(
        `SELECT id, sapo_variant_id, stock_quantity FROM product_variants WHERE sapo_variant_id IN (${placeholders})`,
      )
      .bind(...chunk)
      .all<{ id: string; sapo_variant_id: string; stock_quantity: number }>();
    for (const row of res.results ?? []) {
      if (row.sapo_variant_id) {
        bySapoId.set(row.sapo_variant_id, {
          id: row.id,
          stock_quantity: Number(row.stock_quantity ?? 0),
        });
      }
    }
  }

  // Only look up unmatched SKUs using exact indexed `sapo_sku` / `sku` (NEVER `UPPER()` full scans!)
  const unmatchedSkus = Array.from(
    new Set(
      incomingVariants
        .filter((v) => {
          const raw = v.id ?? v.variant_id;
          const sid = raw !== null && raw !== undefined ? String(raw).trim() : '';
          return !sid || !bySapoId.has(sid);
        })
        .map((v) => v.sku?.trim() || '')
        .filter(Boolean),
    ),
  );

  const bySku = new Map<string, { id: string; stock_quantity: number }>();
  for (let i = 0; i < unmatchedSkus.length; i += 40) {
    const chunk = unmatchedSkus.slice(i, i + 40);
    const placeholders = chunk.map(() => '?').join(',');
    const [resSapoSku, resSku] = await Promise.all([
      db
        .prepare(
          `SELECT id, sapo_sku, stock_quantity FROM product_variants WHERE sapo_sku IN (${placeholders})`,
        )
        .bind(...chunk)
        .all<{ id: string; sapo_sku: string; stock_quantity: number }>(),
      db
        .prepare(
          `SELECT id, sku, stock_quantity FROM product_variants WHERE sku IN (${placeholders})`,
        )
        .bind(...chunk)
        .all<{ id: string; sku: string; stock_quantity: number }>(),
    ]);
    for (const row of resSapoSku.results ?? []) {
      if (row.sapo_sku) {
        bySku.set(row.sapo_sku, {
          id: row.id,
          stock_quantity: Number(row.stock_quantity ?? 0),
        });
      }
    }
    for (const row of resSku.results ?? []) {
      if (row.sku && !bySku.has(row.sku)) {
        bySku.set(row.sku, {
          id: row.id,
          stock_quantity: Number(row.stock_quantity ?? 0),
        });
      }
    }
  }

  let matchedCount = 0;
  for (const v of incomingVariants) {
    const rawSapoId = v.id ?? v.variant_id;
    const sapoVariantId =
      rawSapoId !== null && rawSapoId !== undefined && String(rawSapoId).trim()
        ? String(rawSapoId).trim()
        : null;
    const sapoSku = v.sku?.trim() || null;

    const existing =
      (sapoVariantId ? bySapoId.get(sapoVariantId) : undefined) ??
      (sapoSku ? bySku.get(sapoSku) : undefined);

    if (existing) {
      matchedCount += 1;
      const nextStock = parseStockQuantity(v);
      // Skip no-op writes when stock did not change!
      if (existing.stock_quantity !== nextStock) {
        matchedUpdates.push({
          variantId: existing.id,
          stockQuantity: nextStock,
          crossedZero: (existing.stock_quantity <= 0) !== (nextStock <= 0),
        });
      }
    }
  }

  // Existing product/variants: STRICTLY update ONLY variants whose stock actually changed
  if (matchedCount > 0) {
    if (matchedUpdates.length > 0) {
      const statements = matchedUpdates.map((item) =>
        db
          .prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?')
          .bind(item.stockQuantity, item.variantId),
      );
      await runBatches(db, statements);
    }

    return {
      ok: true,
      action: 'inventory_updated',
      updatedVariants: matchedUpdates.length,
      stockBoundaryChanged: matchedUpdates.some((u) => u.crossedZero),
    };
  }

  // Brand-new product: run export-safety filter first
  const title = (payload.name ?? payload.title ?? '').trim();
  const productType = payload.product_type?.trim() ?? undefined;
  const tags = normalizeTags(payload.tags);

  const safety = isExportSafeSapoProduct(title, productType, tags);
  if (!safety.safe) {
    return {
      ok: true,
      skipped: true,
      action: 'skipped_unsafe',
      reason: safety.reason,
    };
  }

  // Resolve a valid category_id from D1 categories table
  const categoryRows = await db
    .prepare('SELECT id, slug FROM categories ORDER BY sort_order ASC')
    .all<{ id: string; slug: string }>();
  const categories = categoryRows.results ?? [];
  const normalizedTitle = normalizeVietnamese(`${title} ${productType ?? ''}`);
  let categoryId = categories[0]?.id ?? 'cat-lash-trays';

  if (categories.length > 1) {
    const isTool =
      normalizedTitle.includes('nhip') ||
      normalizedTitle.includes('tweezer') ||
      normalizedTitle.includes('tape') ||
      normalizedTitle.includes('bang keo') ||
      normalizedTitle.includes('gelpad') ||
      normalizedTitle.includes('guong') ||
      normalizedTitle.includes('mirror') ||
      normalizedTitle.includes('scissors') ||
      normalizedTitle.includes('keo cat') ||
      normalizedTitle.includes('mannequin');

    if (isTool) {
      const toolCat = categories.find(
        (c) =>
          c.slug.includes('tool') ||
          c.slug.includes('tweezer') ||
          c.slug.includes('accessor'),
      );
      if (toolCat) categoryId = toolCat.id;
    }
  }

  const now = new Date().toISOString();
  const suffix = Date.now().toString(36).slice(-5);
  const rawSapoProductId =
    payload.id !== null && payload.id !== undefined && String(payload.id).trim()
      ? String(payload.id).trim()
      : null;
  const productId = rawSapoProductId
    ? `sapo-${rawSapoProductId}`
    : `sapo-${crypto.randomUUID().slice(0, 12)}`;

  const baseSlug = slugify(payload.alias ?? payload.handle ?? title);
  const existingSlug = await db
    .prepare('SELECT id FROM products WHERE slug = ? LIMIT 1')
    .bind(baseSlug)
    .first<{ id: string }>();
  const slug = existingSlug ? `${baseSlug}-${suffix}` : baseSlug;

  const images = extractImageUrls(payload);
  const description = (payload.summary ?? payload.content ?? payload.body_html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500);

  await db
    .prepare(
      `INSERT INTO products (
        id, slug, title, subtitle, description,
        specs_json, badges_json, images_json, collection_slugs_json,
        category_id, status, is_featured, is_best_seller, sales_rank,
        seo_meta_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 0, 0, 100, ?, ?, ?)`,
    )
    .bind(
      productId,
      slug,
      title,
      'Imported from Sapo — Pending English review & USD pricing',
      description,
      '{}',
      '[]',
      JSON.stringify(images),
      '["all"]',
      categoryId,
      '{}',
      now,
      now,
    )
    .run();

  const variantsToCreate: SapoIncomingVariant[] =
    incomingVariants.length > 0
      ? incomingVariants
      : [{ id: rawSapoProductId, sku: null, title: 'Default', price: 0, inventory_quantity: 0 }];

  const variantStatements: D1PreparedStatement[] = [];
  let idx = 0;

  for (const v of variantsToCreate) {
    idx++;
    const rawVarId = v.id ?? v.variant_id;
    const sapoVariantId =
      rawVarId !== null && rawVarId !== undefined && String(rawVarId).trim()
        ? String(rawVarId).trim()
        : null;
    const sapoSku = v.sku?.trim() || null;

    let sku = sapoSku || `SAPO-${sapoVariantId ?? `${suffix}-${idx}`}`;
    const existingSku = await db
      .prepare('SELECT id FROM product_variants WHERE sku = ? LIMIT 1')
      .bind(sku)
      .first<{ id: string }>();
    if (existingSku) {
      sku = `${sku}-${suffix}${idx}`;
    }

    const { priceUsdCents, compareAtPriceCents } = estimateUsdPricingFromVnd(v.price);
    const stockQuantity = parseStockQuantity(v);
    const optionLabel =
      [v.option1, v.option2, v.option3]
        .map((x) => (x ?? '').trim())
        .filter((x) => x && x.toLowerCase() !== 'default title')
        .join(' / ') ||
      (v.title && v.title.toLowerCase() !== 'default title' ? v.title.trim() : null);

    const weightRaw = Number(v.grams ?? v.weight ?? 45);
    const weightGrams =
      Number.isFinite(weightRaw) && weightRaw > 0 ? Math.round(weightRaw) : 45;
    const variantId = sapoVariantId
      ? `sapo-var-${sapoVariantId}`
      : `sapo-var-${crypto.randomUUID().slice(0, 12)}`;

    variantStatements.push(
      db
        .prepare(
          `INSERT INTO product_variants (
            id, product_id, sku, option_label,
            price_usd_cents, compare_at_price_cents,
            stock_quantity, weight_grams, image_url,
            is_active, sapo_variant_id, sapo_sku
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        )
        .bind(
          variantId,
          productId,
          sku,
          optionLabel,
          priceUsdCents,
          compareAtPriceCents,
          stockQuantity,
          weightGrams,
          v.image_src?.trim() || null,
          sapoVariantId,
          sapoSku,
        ),
    );
  }

  await runBatches(db, variantStatements);

  return {
    ok: true,
    action: 'draft_created',
    productId,
    slug,
    createdVariants: variantStatements.length,
  };
}

/**
 * Updates ONLY `stock_quantity` for a single variant from Sapo `inventory_levels/update`.
 */
export async function syncSapoInventoryLevel(
  input: SapoInventoryLevelInput,
): Promise<{
  ok: boolean;
  skipped?: boolean;
  updated: number;
  stockBoundaryChanged?: boolean;
}> {
  const env = await getWorkerEnv();
  const db = env.DB;

  if (!db) {
    return { ok: true, skipped: true, updated: 0 };
  }

  const stock = Math.max(0, Math.round(Number(input.available) || 0));
  const sapoVariantId =
    input.sapoVariantId !== null &&
    input.sapoVariantId !== undefined &&
    String(input.sapoVariantId).trim()
      ? String(input.sapoVariantId).trim()
      : null;
  const sapoSku = input.sapoSku?.trim() || null;

  let existing: { id: string; stock_quantity: number } | null = null;
  if (sapoVariantId) {
    existing = await db
      .prepare('SELECT id, stock_quantity FROM product_variants WHERE sapo_variant_id = ? LIMIT 1')
      .bind(sapoVariantId)
      .first<{ id: string; stock_quantity: number }>();
  }
  if (!existing && sapoSku) {
    existing = await db
      .prepare('SELECT id, stock_quantity FROM product_variants WHERE sapo_sku = ? LIMIT 1')
      .bind(sapoSku)
      .first<{ id: string; stock_quantity: number }>();
  }
  if (!existing && sapoSku) {
    existing = await db
      .prepare('SELECT id, stock_quantity FROM product_variants WHERE sku = ? LIMIT 1')
      .bind(sapoSku)
      .first<{ id: string; stock_quantity: number }>();
  }

  if (!existing) {
    return { ok: true, updated: 0 };
  }

  const prevStock = Number(existing.stock_quantity ?? 0);
  if (prevStock === stock) {
    return { ok: true, updated: 0 };
  }

  await db
    .prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?')
    .bind(stock, existing.id)
    .run();

  return {
    ok: true,
    updated: 1,
    stockBoundaryChanged: (prevStock <= 0) !== (stock <= 0),
  };
}
