import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  gatewayDisabledJsonResponse,
  isStripeEnabled,
  markOrderPaidIdempotent,
  verifyStripeWebhookSignature,
} from '../../../lib/payments';
import { resolveCommerceRepository } from '../../../lib/repositories';

interface StripeWebhookEvent {
  id: string;
  type: string;
  data?: {
    object?: {
      id?: string;
      payment_intent?: string | null;
      client_reference_id?: string | null;
      metadata?: { order_id?: string; order_number?: string };
    };
  };
}

export const POST: APIRoute = async ({ request, url }) => {
  const env = await getWorkerEnv();
  if (!isStripeEnabled(env)) {
    return gatewayDisabledJsonResponse('stripe');
  }

  const rawBody = await request.text();
  if (rawBody.length > 131_072) {
    return new Response(
      JSON.stringify({ received: false, error: 'Payload too large.' }),
      { status: 413, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const signature = request.headers.get('stripe-signature');

  const valid = await verifyStripeWebhookSignature(
    rawBody,
    signature,
    env.STRIPE_WEBHOOK_SECRET,
  );

  if (!valid) {
    return new Response(
      JSON.stringify({ received: false, error: 'Invalid Stripe webhook signature.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    );
  }

  let event: StripeWebhookEvent;
  try {
    event = JSON.parse(rawBody) as StripeWebhookEvent;
  } catch {
    return new Response(
      JSON.stringify({ received: false, error: 'Malformed JSON body.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { repo } = await resolveCommerceRepository();
  const siteOrigin = env.PUBLIC_SITE_URL || url.origin;
  const obj = event.data?.object;

  const order =
    (obj?.metadata?.order_id
      ? await repo.getOrderById(obj.metadata.order_id)
      : null) ??
    (obj?.client_reference_id
      ? await repo.getOrderByNumber(obj.client_reference_id)
      : null) ??
    (obj?.id ? await repo.getOrderByPaymentIntentId(obj.id) : null);

  if (!order) {
    return new Response(
      JSON.stringify({ received: true, ignored: true, reason: 'Order not found' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  if (env.DB && event.id) {
    try {
      const ins = await env.DB
        .prepare(
          `INSERT OR IGNORE INTO payment_webhook_events
             (id, provider, event_id, event_type, order_id, status, created_at)
           VALUES (?, 'stripe', ?, ?, ?, 'processed', ?)`,
        )
        .bind(
          crypto.randomUUID(),
          event.id,
          event.type ?? 'unknown',
          order.id,
          new Date().toISOString(),
        )
        .run();
      if ((ins.meta?.changes ?? 1) === 0) {
        return new Response(
          JSON.stringify({
            received: true,
            orderNumber: order.orderNumber,
            idempotent: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
    } catch {
      /* fallback to atomic order guard */
    }
  }

  if (event.type === 'checkout.session.completed') {
    const result = await markOrderPaidIdempotent({
      repo,
      env,
      orderId: order.id,
      paymentIntentId: obj?.payment_intent ?? obj?.id ?? event.id,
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
    event.type === 'checkout.session.expired' ||
    event.type === 'payment_intent.payment_failed'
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
    JSON.stringify({ received: true, unhandledEvent: event.type }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
};
