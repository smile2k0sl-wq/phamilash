/// <reference types="@cloudflare/workers-types" />
import type { APIRoute } from 'astro';
import { invalidateCatalogCache } from '../../../lib/cache/catalog-cache';
import { getWorkerEnv } from '../../../lib/env';
import { resolveCommerceRepository } from '../../../lib/repositories';
import {
  adjustSapoInventoryForOrder,
  pullAllSapoInventoryToD1,
  registerSapoWebhooks,
  testSapoConnection,
} from '../../../lib/sapo/client';

export const prerender = false;

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/**
 * GET /api/admin/sapo-sync
 * Read-only connectivity test against Sapo Admin API (protected by /mi-tam middleware).
 */
export const GET: APIRoute = async () => {
  const status = await testSapoConnection();
  return json(status, status.ok ? 200 : status.skipped ? 400 : 502);
};

/**
 * POST /api/admin/sapo-sync
 * Inventory-only 2-way actions (NEVER creates Sapo orders):
 *  - { action: 'pull_inventory' }: pulls live stock from Sapo -> D1 for all 3,215 SKUs
 *  - { action: 'adjust_order_stock', orderId, direction: 'deduct' | 'restock' }:
 *      deducts or restocks Sapo variant stock for a specific Phami Lash order
 */
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      orderId?: string;
      direction?: 'deduct' | 'restock';
    };

    const action = String(body.action ?? 'pull_inventory');

    if (action === 'pull_inventory') {
      const env = await getWorkerEnv();
      const result = await pullAllSapoInventoryToD1({ db: env.DB });
      if (result.ok) {
        await invalidateCatalogCache(env.SESSION, ['products']);
      }
      return json(result, result.ok ? 200 : 502);
    }

    if (action === 'register_webhooks') {
      const env = await getWorkerEnv();
      const siteUrl = (env.PUBLIC_SITE_URL ?? 'https://phamilash.com').trim().replace(/\/+$/, '');
      const result = await registerSapoWebhooks(`${siteUrl}/api/webhooks/sapo`);
      return json(result, result.ok ? 200 : 502);
    }

    if (action === 'adjust_order_stock') {
      const orderId = String(body.orderId ?? '').trim();
      const direction: 'deduct' | 'restock' = body.direction === 'restock' ? 'restock' : 'deduct';
      if (!orderId) {
        return json({ ok: false, error: 'Thiếu mã đơn hàng (orderId).' }, 400);
      }

      const env = await getWorkerEnv();
      const { repo } = await resolveCommerceRepository();
      const order = (await repo.getOrders()).find((o) => o.id === orderId);
      if (!order) {
        return json({ ok: false, error: 'Không tìm thấy đơn hàng.' }, 404);
      }

      const sapoMap = new Map<string, { sapoVariantId: string | null; sapoSku: string | null }>();
      if (env.DB) {
        const variantIds = Array.from(new Set(order.items.map((i) => i.variantId).filter(Boolean)));
        if (variantIds.length > 0) {
          const placeholders = variantIds.map(() => '?').join(',');
          const rows = await env.DB
            .prepare(
              `SELECT id, sapo_variant_id, sapo_sku FROM product_variants WHERE id IN (${placeholders})`,
            )
            .bind(...variantIds)
            .all<{ id: string; sapo_variant_id: string | null; sapo_sku: string | null }>();
          for (const r of rows.results ?? []) {
            sapoMap.set(r.id, { sapoVariantId: r.sapo_variant_id, sapoSku: r.sapo_sku });
          }
        }
      }

      const result = await adjustSapoInventoryForOrder(
        order.items.map((item) => {
          const mapped = sapoMap.get(item.variantId);
          return {
            variantId: item.variantId,
            sku: item.sku,
            sapoVariantId: mapped?.sapoVariantId ?? null,
            sapoSku: mapped?.sapoSku ?? null,
            quantity: item.quantity,
          };
        }),
        direction,
      );

      if (env.DB && !result.skipped && result.adjusted > 0) {
        const marker =
          direction === 'restock'
            ? 'STOCK-RESTOCKED'
            : result.failed === 0
              ? 'STOCK-SYNCED'
              : 'STOCK-PARTIAL';
        await env.DB
          .prepare('UPDATE orders SET sapo_order_id = ? WHERE id = ?')
          .bind(marker, order.id)
          .run();
      }

      return json(result, result.ok ? 200 : 502);
    }

    return json({ ok: false, error: `Unknown Sapo sync action: ${action}` }, 400);
  } catch (err) {
    return json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Sapo inventory sync failed.',
      },
      500,
    );
  }
};
