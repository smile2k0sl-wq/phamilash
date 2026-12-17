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

export interface FinalizeOrderResult {
  ok: boolean;
  alreadyProcessed: boolean;
  order: AdminOrder | null;
  email: EmailDispatchResult | null;
}

/**
 * Idempotent payment finalizer shared by Return URL captures AND PayPal/Stripe Webhooks.
 * Guarantees stock is decremented and Resend email is sent AT MOST ONCE per order.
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
  };
}
