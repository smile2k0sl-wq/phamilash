import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import { resolveCommerceRepository } from '../../../lib/repositories';
import { pushOrderToSapo } from '../../../lib/sapo/client';

const MAX_COMBOS = 150;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function strArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((v) => String(v).trim()).filter(Boolean)
    : [];
}

function idArray(value: unknown): string[] {
  return strArray(value).slice(0, 500);
}

function skuPart(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9.]+/g, '')
    .replace(/\./g, '');
}

function validCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? '');
    const { repo, mode } = await resolveCommerceRepository();
    const env = await getWorkerEnv();
    const db = mode === 'd1' ? env.DB : undefined;

    switch (action) {
      case 'products_status': {
        const ids = idArray(body.ids);
        const status = body.status === 'active' || body.status === 'draft' ? body.status : null;
        if (!ids.length || !status) {
          return json({ ok: false, error: 'ids and a valid status are required.' }, 400);
        }
        const now = new Date().toISOString();
        if (db) {
          await db.batch(
            ids.map((id) =>
              db
                .prepare('UPDATE products SET status = ?, updated_at = ? WHERE id = ?')
                .bind(status, now, id),
            ),
          );
          return json({ ok: true, updated: ids.length });
        }
        const all = await repo.getAllProductsAdmin();
        let updated = 0;
        for (const id of ids) {
          const p = all.find((x) => x.id === id);
          if (!p) continue;
          await repo.upsertProduct({
            id: p.id,
            slug: p.slug,
            title: p.title,
            subtitle: p.subtitle,
            description: p.description,
            categoryId: p.categoryId,
            collectionSlugs: p.collectionSlugs,
            siblingGroupId: p.siblingGroupId,
            siblingLabel: p.siblingLabel,
            siblingFanType: p.siblingFanType,
            siblingColor: p.siblingColor,
            siblingColorHex: p.siblingColorHex,
            badges: p.badges,
            images: p.images,
            status,
            isFeatured: p.isFeatured,
            isBestSeller: p.isBestSeller,
            salesRank: p.salesRank,
          });
          updated++;
        }
        return json({ ok: true, updated });
      }

      case 'products_delete': {
        const ids = idArray(body.ids);
        if (!ids.length) return json({ ok: false, error: 'ids are required.' }, 400);
        for (const id of ids) {
          await repo.deleteProduct(id);
        }
        return json({ ok: true, deleted: ids.length });
      }

      case 'product_duplicate': {
        const id = String(body.id ?? '');
        const all = await repo.getAllProductsAdmin();
        const src = all.find((p) => p.id === id);
        if (!src) return json({ ok: false, error: 'Product not found.' }, 404);

        const suffix = Date.now().toString().slice(-4);
        const copy = await repo.upsertProduct({
          slug: `${src.slug}-copy-${suffix}`,
          title: `${src.title} (Copy)`,
          subtitle: src.subtitle,
          description: src.description,
          categoryId: src.categoryId,
          collectionSlugs: src.collectionSlugs,
          siblingGroupId: src.siblingGroupId,
          siblingLabel: src.siblingLabel,
          siblingFanType: src.siblingFanType,
          siblingColor: src.siblingColor,
          siblingColorHex: src.siblingColorHex,
          badges: src.badges,
          images: src.images,
          status: 'draft',
          isFeatured: false,
          isBestSeller: false,
          salesRank: src.salesRank,
        });

        if (db) {
          await db
            .prepare('UPDATE products SET specs_json = ? WHERE id = ?')
            .bind(JSON.stringify(src.specs ?? {}), copy.id)
            .run();
        }

        for (const v of src.variants) {
          await repo.upsertVariant({
            productId: copy.id,
            sku: `${v.sku}-CPY${suffix}`,
            dimension: v.dimension,
            curl: v.curl,
            thickness: v.thickness,
            length: v.length,
            lengthType: v.lengthType,
            optionLabel: v.optionLabel,
            priceUsdCents: v.priceUsdCents,
            compareAtPriceCents: v.compareAtPriceCents,
            stockQuantity: v.stockQuantity,
            weightGrams: v.weightGrams,
            imageUrl: v.imageUrl,
            isActive: v.isActive,
          });
        }
        return json({ ok: true, id: copy.id, slug: copy.slug });
      }

      case 'variants_bulk_update': {
        const productId = String(body.productId ?? '');
        if (!productId) return json({ ok: false, error: 'productId is required.' }, 400);
        const price = body.priceUsdCents === null ? undefined : body.priceUsdCents;
        const compare =
          body.compareAtPriceCents === null && body.clearCompareAt !== true
            ? undefined
            : body.compareAtPriceCents;
        const stock = body.stockQuantity === null ? undefined : body.stockQuantity;
        if (price !== undefined && !(validCents(price) && price > 0)) {
          return json({ ok: false, error: 'Invalid priceUsdCents.' }, 400);
        }
        if (compare !== undefined && compare !== null && !validCents(compare)) {
          return json({ ok: false, error: 'Invalid compareAtPriceCents.' }, 400);
        }
        if (stock !== undefined && !validCents(stock)) {
          return json({ ok: false, error: 'Invalid stockQuantity.' }, 400);
        }
        if (price === undefined && compare === undefined && stock === undefined) {
          return json({ ok: false, error: 'Nothing to update.' }, 400);
        }

        if (db) {
          const sets: string[] = [];
          const binds: Array<number | string | null> = [];
          if (price !== undefined) {
            sets.push('price_usd_cents = ?');
            binds.push(Math.round(price as number));
          }
          if (compare !== undefined) {
            sets.push('compare_at_price_cents = ?');
            binds.push(compare === null ? null : Math.round(compare as number));
          }
          if (stock !== undefined) {
            sets.push('stock_quantity = ?');
            binds.push(Math.round(stock as number));
          }
          const res = await db
            .prepare(`UPDATE product_variants SET ${sets.join(', ')} WHERE product_id = ?`)
            .bind(...binds, productId)
            .run();
          return json({ ok: true, updated: res.meta?.changes ?? 0 });
        }

        const product = (await repo.getAllProductsAdmin()).find((p) => p.id === productId);
        if (!product) return json({ ok: false, error: 'Product not found.' }, 404);
        for (const v of product.variants) {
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
            priceUsdCents: price !== undefined ? Math.round(price as number) : v.priceUsdCents,
            compareAtPriceCents:
              compare !== undefined
                ? compare === null
                  ? null
                  : Math.round(compare as number)
                : v.compareAtPriceCents,
            stockQuantity: stock !== undefined ? Math.round(stock as number) : v.stockQuantity,
            weightGrams: v.weightGrams,
            imageUrl: v.imageUrl,
            isActive: v.isActive,
          });
        }
        return json({ ok: true, updated: product.variants.length });
      }

      case 'variants_matrix_generate': {
        const productId = String(body.productId ?? '');
        const skuPrefix = String(body.skuPrefix ?? '').trim().toUpperCase();
        const priceUsdCents = body.priceUsdCents;
        const stockQuantity = body.stockQuantity;
        const compare = body.compareAtPriceCents;
        if (!productId || !skuPrefix) {
          return json({ ok: false, error: 'productId and skuPrefix are required.' }, 400);
        }
        if (!(validCents(priceUsdCents) && priceUsdCents > 0) || !validCents(stockQuantity)) {
          return json({ ok: false, error: 'Valid priceUsdCents and stockQuantity are required.' }, 400);
        }
        const dims = strArray(body.dimensions);
        const curls = strArray(body.curls);
        const thicks = strArray(body.thicknesses);
        const lengths = strArray(body.lengths);
        const D = dims.length ? dims : [''];
        const C = curls.length ? curls : [''];
        const T = thicks.length ? thicks : [''];
        const L = lengths.length ? lengths : [''];
        if (D.length * C.length * T.length * L.length > MAX_COMBOS) {
          return json(
            { ok: false, error: `Too many combinations (max ${MAX_COMBOS} per call).` },
            400,
          );
        }

        const all = await repo.getAllProductsAdmin();
        const existing = new Set(
          all.flatMap((p) => p.variants.map((v) => v.sku.toUpperCase())),
        );
        let created = 0;
        let skipped = 0;
        for (const d of D) {
          for (const c of C) {
            for (const t of T) {
              for (const l of L) {
                const parts = [skuPrefix, d, c, t, l].map((x, i) => (i === 0 ? x : skuPart(x)));
                const sku = parts.filter(Boolean).join('-');
                if (existing.has(sku)) {
                  skipped++;
                  continue;
                }
                await repo.upsertVariant({
                  productId,
                  sku,
                  dimension: d || null,
                  curl: c || null,
                  thickness: t || null,
                  length: l || null,
                  lengthType: 'single',
                  optionLabel: [c, t, l].filter(Boolean).join(' / ') || null,
                  priceUsdCents: Math.round(priceUsdCents),
                  compareAtPriceCents:
                    validCents(compare) && compare > 0 ? Math.round(compare) : null,
                  stockQuantity: Math.round(stockQuantity),
                  isActive: true,
                });
                existing.add(sku);
                created++;
              }
            }
          }
        }
        return json({ ok: true, created, skipped });
      }

      case 'sapo_retry_order': {
        const orderId = String(body.orderId ?? '');
        const order = (await repo.getOrders()).find((o) => o.id === orderId);
        if (!order) return json({ ok: false, error: 'Order not found.' }, 404);

        const allProducts = await repo.getAllProductsAdmin();
        const variantById = new Map(
          allProducts.flatMap((p) => p.variants.map((v) => [v.id, v] as const)),
        );

        const res = await pushOrderToSapo({
          orderNumber: order.orderNumber,
          customerEmail: order.customerEmail,
          customerName: order.customerName,
          shippingAddress: Object.values(order.shippingAddress ?? {})
            .filter(Boolean)
            .join(', '),
          currency: 'USD',
          totalUsd: order.totalCents / 100,
          note: order.orderNote,
          lines: order.items.map((i) => {
            const variant = variantById.get(i.variantId);
            return {
              sku: i.sku,
              title: i.titleSnapshot,
              variantTitle: i.variantSnapshot,
              quantity: i.quantity,
              unitPriceUsd: i.unitPriceCents / 100,
              sapoVariantId: variant?.sapoVariantId ?? null,
              sapoSku: variant?.sapoSku ?? null,
            };
          }),
        });

        if (res.sapoOrderId && env.DB) {
          await env.DB
            .prepare('UPDATE orders SET sapo_order_id = ? WHERE id = ?')
            .bind(res.sapoOrderId, order.id)
            .run();
        }
        return json({
          ok: res.ok,
          skipped: res.skipped,
          sapoOrderId: res.sapoOrderId,
          error: res.ok ? undefined : res.message,
        });
      }

      case 'campaign_discount': {
        const scope = String(body.scope ?? 'all').trim() || 'all';
        const discountPercent = Number(body.discountPercent ?? 0);
        const campaignMode =
          body.mode === 'compare_at_only' ? 'compare_at_only' : 'flash_sale';

        if (
          !Number.isFinite(discountPercent) ||
          discountPercent < 5 ||
          discountPercent > 85
        ) {
          return json(
            { ok: false, error: 'discountPercent must be between 5 and 85.' },
            400,
          );
        }

        if (db) {
          interface VariantPriceRow {
            id: string;
            price_usd_cents: number;
            compare_at_price_cents: number | null;
          }

          const queryRes =
            scope === 'all'
              ? await db
                  .prepare(
                    'SELECT id, price_usd_cents, compare_at_price_cents FROM product_variants',
                  )
                  .all<VariantPriceRow>()
              : await db
                  .prepare(
                    'SELECT pv.id, pv.price_usd_cents, pv.compare_at_price_cents FROM product_variants pv INNER JOIN products p ON p.id = pv.product_id WHERE p.category_id = ?',
                  )
                  .bind(scope)
                  .all<VariantPriceRow>();

          const variants = queryRes.results ?? [];

          if (campaignMode === 'flash_sale') {
            const existingSnap = await db
              .prepare(
                "SELECT key FROM site_settings WHERE key = 'price_snapshot_before_sale'",
              )
              .first<{ key: string }>();

            if (!existingSnap) {
              const snapshot = {
                savedAt: new Date().toISOString(),
                discountPercent,
                items: variants.map((v) => ({
                  id: v.id,
                  price: v.price_usd_cents,
                  compare: v.compare_at_price_cents,
                })),
              };
              await db
                .prepare(
                  "INSERT OR REPLACE INTO site_settings (key, value_json) VALUES ('price_snapshot_before_sale', ?)",
                )
                .bind(JSON.stringify(snapshot))
                .run();
            }

            const statements = variants.map((v) => {
              const base =
                v.compare_at_price_cents &&
                v.compare_at_price_cents > v.price_usd_cents
                  ? v.compare_at_price_cents
                  : v.price_usd_cents;
              const newPrice = Math.max(
                100,
                Math.round((base * (1 - discountPercent / 100)) / 50) * 50,
              );
              const newCompare = Math.max(base, newPrice + 50);
              return db
                .prepare(
                  'UPDATE product_variants SET price_usd_cents = ?, compare_at_price_cents = ? WHERE id = ?',
                )
                .bind(newPrice, newCompare, v.id);
            });

            for (let i = 0; i < statements.length; i += 80) {
              await db.batch(statements.slice(i, i + 80));
            }

            return json({
              ok: true,
              updated: variants.length,
              mode: campaignMode,
              discountPercent,
            });
          }

          const statements = variants.map((v) => {
            const newCompare = Math.max(
              v.price_usd_cents + 50,
              Math.round(
                (v.price_usd_cents / (1 - discountPercent / 100)) / 50,
              ) * 50,
            );
            return db
              .prepare(
                'UPDATE product_variants SET compare_at_price_cents = ? WHERE id = ?',
              )
              .bind(newCompare, v.id);
          });

          for (let i = 0; i < statements.length; i += 80) {
            await db.batch(statements.slice(i, i + 80));
          }

          return json({
            ok: true,
            updated: variants.length,
            mode: campaignMode,
            discountPercent,
          });
        }

        const allProducts = await repo.getAllProductsAdmin();
        const targetProducts =
          scope === 'all'
            ? allProducts
            : allProducts.filter((p) => p.categoryId === scope);
        const targetVariants = targetProducts.flatMap((p) => p.variants);

        for (const v of targetVariants) {
          if (campaignMode === 'flash_sale') {
            const base =
              v.compareAtPriceCents && v.compareAtPriceCents > v.priceUsdCents
                ? v.compareAtPriceCents
                : v.priceUsdCents;
            const newPrice = Math.max(
              100,
              Math.round((base * (1 - discountPercent / 100)) / 50) * 50,
            );
            const newCompare = Math.max(base, newPrice + 50);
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
              priceUsdCents: newPrice,
              compareAtPriceCents: newCompare,
              stockQuantity: v.stockQuantity,
              weightGrams: v.weightGrams,
              imageUrl: v.imageUrl,
              isActive: v.isActive,
              sapoVariantId: v.sapoVariantId,
              sapoSku: v.sapoSku,
            });
          } else {
            const newCompare = Math.max(
              v.priceUsdCents + 50,
              Math.round(
                (v.priceUsdCents / (1 - discountPercent / 100)) / 50,
              ) * 50,
            );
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
              priceUsdCents: v.priceUsdCents,
              compareAtPriceCents: newCompare,
              stockQuantity: v.stockQuantity,
              weightGrams: v.weightGrams,
              imageUrl: v.imageUrl,
              isActive: v.isActive,
              sapoVariantId: v.sapoVariantId,
              sapoSku: v.sapoSku,
            });
          }
        }

        return json({
          ok: true,
          updated: targetVariants.length,
          mode: campaignMode,
          discountPercent,
        });
      }

      case 'campaign_restore_prices': {
        if (!db) {
          return json(
            {
              ok: false,
              error: 'Chưa có bản chụp giá trước Sale để khôi phục.',
            },
            404,
          );
        }

        const snapRow = await db
          .prepare(
            "SELECT value_json FROM site_settings WHERE key = 'price_snapshot_before_sale'",
          )
          .first<{ value_json: string }>();

        if (!snapRow?.value_json) {
          return json(
            {
              ok: false,
              error: 'Chưa có bản chụp giá trước Sale để khôi phục.',
            },
            404,
          );
        }

        interface PriceSnapshot {
          savedAt?: string;
          discountPercent?: number;
          items?: Array<{
            id: string;
            price: number;
            compare: number | null;
          }>;
        }

        let parsed: PriceSnapshot = {};
        try {
          parsed = JSON.parse(snapRow.value_json) as PriceSnapshot;
        } catch {
          return json(
            {
              ok: false,
              error: 'Chưa có bản chụp giá trước Sale để khôi phục.',
            },
            404,
          );
        }

        const items = Array.isArray(parsed.items) ? parsed.items : [];
        if (!items.length) {
          return json(
            {
              ok: false,
              error: 'Chưa có bản chụp giá trước Sale để khôi phục.',
            },
            404,
          );
        }

        const statements = items.map((item) =>
          db
            .prepare(
              'UPDATE product_variants SET price_usd_cents = ?, compare_at_price_cents = ? WHERE id = ?',
            )
            .bind(
              Math.round(item.price),
              item.compare === null || item.compare === undefined
                ? null
                : Math.round(item.compare),
              item.id,
            ),
        );

        for (let i = 0; i < statements.length; i += 80) {
          await db.batch(statements.slice(i, i + 80));
        }

        await db
          .prepare(
            "DELETE FROM site_settings WHERE key = 'price_snapshot_before_sale'",
          )
          .run();

        return json({ ok: true, restored: items.length });
      }

      default:
        return json({ ok: false, error: 'Unknown bulk action.' }, 400);
    }
  } catch (err) {
    return json(
      { ok: false, error: err instanceof Error ? err.message : 'Bulk action failed.' },
      400,
    );
  }
};
