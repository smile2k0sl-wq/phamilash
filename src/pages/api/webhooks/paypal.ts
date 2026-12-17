import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  markOrderPaidIdempotent,
  verifyPayPalWebhookSignature,
} from '../../../lib/payments';
import { resolveCommerceRepository } from '../../../lib/repositories';

interface PayPalWebhookEvent {
  id: string;
  event_type: string;
  resource?: {
    id?: string;
    custom_id?: string;
    invoice_id?: string;
    supplementary_data?: {
      related_ids?: { order_id?: string };
    };
  };
}

export const POST: APIRoute = async ({ request, url }) => {
  let event: PayPalWebhookEvent;
  try {
    event = (await request.json()) as PayPalWebhookEvent;
  } catch {
    return new Response(
      JSON.stringify({ received: false, error: 'Malformed JSON body.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const env = await getWorkerEnv();
  const valid = await verifyPayPalWebhookSignature(env, request.headers, event);

  if (!valid) {
    return new Response(
      JSON.stringify({ received: false, error: 'Invalid PayPal webhook signature.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { repo } = await resolveCommerceRepository();
  const siteOrigin = env.PUBLIC_SITE_URL || url.origin;
  const resource = event.resource;
  const relatedOrderId = resource?.supplementary_data?.related_ids?.order_id;

  const order =
    (resource?.custom_id ? await repo.getOrderById(resource.custom_id) : null) ??
    (relatedOrderId ? await repo.getOrderByPaymentIntentId(relatedOrderId) : null) ??
    (resource?.id ? await repo.getOrderByPaymentIntentId(resource.id) : null);

  if (!order) {
    return new Response(
      JSON.stringify({ received: true, ignored: true, reason: 'Order not found' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  if (
    event.event_type === 'PAYMENT.CAPTURE.COMPLETED' ||
    event.event_type === 'CHECKOUT.ORDER.COMPLETED'
  ) {
    const result = await markOrderPaidIdempotent({
      repo,
      env,
      orderId: order.id,
      paymentIntentId: resource?.id ?? event.id,
      siteOrigin,
    });

    return new Response(
      JSON.stringify({
        received: true,
        orderNumber: order.orderNumber,
        idempotent: result.alreadyProcessed,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  if (
    event.event_type === 'PAYMENT.CAPTURE.DENIED' ||
    event.event_type === 'PAYMENT.CAPTURE.DECLINED'
  ) {
    await repo.markOrderFailed(order.id);
    return new Response(
      JSON.stringify({
        received: true,
        orderNumber: order.orderNumber,
        status: 'failed',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  return new Response(
    JSON.stringify({ received: true, unhandledEvent: event.event_type }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
};
