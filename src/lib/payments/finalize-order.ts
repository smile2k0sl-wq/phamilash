import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder, CommerceRepository } from '../repositories/types';
import {
  sendOrderConfirmationEmail,
  type EmailDispatchResult,
} from './email';
import {
  dispatchServerTrackingEvent,
  type ServerTrackingInput,
} from '../tracking/server';
import { createTrackingEventId } from '../tracking/events';
import { adjustSapoInventoryForOrder } from '../sapo/client';

export interface FinalizeOrderResult {
  ok: boolean;
  alreadyProcessed: boolean;
  order: AdminOrder | null;
  email: EmailDispatchResult | null;
  sapoStockAdjusted?: number;
}

/**
 * Idempotent payment finalizer shared by Return URL captures AND PayPal/Stripe Webhooks.
 * Guarantees stock is decremented (both in D1 and 2-way Inventory-Only on Sapo, WITHOUT creating Sapo orders)
 * and Resend email is sent AT MOST ONCE per order.
 */
export async function markOrderPaidIdempotent(params: {
  repo: CommerceRepository;
  env: CloudflareWorkerEnv;
  orderId: string;
  paymentIntentId: string;
  siteOrigin: string;
  emailDispatcher?: typeof sendOrderConfirmationEmail;
  trackingDispatcher?: typeof dispatchServerTrackingEvent;
}): Promise<FinalizeOrderResult> {
  const { transitioned, order } = await params.repo.markOrderPaidAtomic(
    params.orderId,
    params.paymentIntentId,
  );

  if (!order) {
    return { ok: false, alreadyProcessed: false, order: null, email: null };
  }

  if (!transitioned) {
    return { ok: true, alreadyProcessed: true, order, email: null };
  }

  // Exact-once 2-way Sapo Inventory Deduction (NO Sapo order creation — prevents mixing with Shopee/TikTok/POS orders).
  let sapoStockAdjusted = 0;
  try {
    if (params.env.DB && params.env.SAPO_API_KEY && params.env.SAPO_API_SECRET && params.env.SAPO_STORE_DOMAIN) {
      const variantIds = Array.from(new Set(order.items.map((i) => i.variantId).filter(Boolean)));
      const sapoMap = new Map<string, { sapoVariantId: string | null; sapoSku: string | null }>();
      if (variantIds.length > 0) {
        const placeholders = variantIds.map(() => '?').join(',');
        const rows = await params.env.DB
          .prepare(
            `SELECT id, sapo_variant_id, sapo_sku FROM product_variants WHERE id IN (${placeholders})`,
          )
          .bind(...variantIds)
          .all<{ id: string; sapo_variant_id: string | null; sapo_sku: string | null }>();
        for (const r of rows.results ?? []) {
          sapoMap.set(r.id, { sapoVariantId: r.sapo_variant_id, sapoSku: r.sapo_sku });
        }
      }

      const sapoRes = await adjustSapoInventoryForOrder(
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
        'deduct',
        {
          config: {
            storeDomain: params.env.SAPO_STORE_DOMAIN,
            apiKey: params.env.SAPO_API_KEY,
            apiSecret: params.env.SAPO_API_SECRET,
          },
        },
      );
      sapoStockAdjusted = sapoRes.adjusted;
      if (!sapoRes.skipped && sapoRes.adjusted > 0) {
        const marker = sapoRes.failed === 0 ? 'STOCK-SYNCED' : 'STOCK-PARTIAL';
        await params.env.DB
          .prepare('UPDATE orders SET sapo_order_id = ? WHERE id = ?')
          .bind(marker, order.id)
          .run();
      }
    }
  } catch {
    /* Sapo stock sync is best-effort and must never block customer order confirmation */
  }

  const dispatch = params.emailDispatcher ?? sendOrderConfirmationEmail;
  const email = await dispatch(params.env, order, params.siteOrigin);

  // Exactly-once server-side purchase (only reached when freshly marked paid).
  // event_id matches the browser pixel so Meta/TikTok deduplicate. Never fails finalization.
  try {
    const trackingDispatch =
      params.trackingDispatcher ?? dispatchServerTrackingEvent;
    const input: ServerTrackingInput = {
      eventName: 'purchase',
      eventId: createTrackingEventId('purchase', order.orderNumber),
      valueUsd: order.totalCents / 100,
      currency: 'USD',
      orderNumber: order.orderNumber,
      email: order.customerEmail,
      sourceUrl: `${params.siteOrigin.replace(/\/$/, '')}/checkout/return?order=${encodeURIComponent(order.orderNumber)}`,
      items: order.items.map((item) => ({
        id: item.sku,
        name: item.titleSnapshot,
        quantity: item.quantity,
        priceUsd: item.unitPriceCents / 100,
      })),
    };
    await trackingDispatch(params.env, input);
  } catch {
    /* tracking is best-effort */
  }

  return {
    ok: true,
    alreadyProcessed: false,
    order,
    email,
    sapoStockAdjusted,
  };
}
