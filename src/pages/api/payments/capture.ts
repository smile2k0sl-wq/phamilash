import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  capturePayPalOrder,
  isPayPalConfigured,
  isStripeConfigured,
  markOrderPaidIdempotent,
  retrieveStripeCheckoutSession,
} from '../../../lib/payments';
import { resolveCommerceRepository } from '../../../lib/repositories';

interface CaptureBody {
  provider?: 'paypal' | 'stripe';
  orderNumber?: string;
  token?: string | null;
  sessionId?: string | null;
  sandboxSim?: boolean;
  simulateOutcome?: 'success' | 'failed';
}

export const POST: APIRoute = async ({ request, url }) => {
  try {
    const body = (await request.json()) as CaptureBody;
    const orderNumber = (body.orderNumber ?? '').trim();
    if (!orderNumber) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing orderNumber.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const env = await getWorkerEnv();
    const siteOrigin = env.PUBLIC_SITE_URL || url.origin;
    const { repo } = await resolveCommerceRepository();
    const order = await repo.getOrderByNumber(orderNumber);

    if (!order) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Order not found.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // Already paid (idempotent safe return)
    if (order.paymentStatus === 'paid') {
      return new Response(
        JSON.stringify({
          ok: true,
          alreadyProcessed: true,
          order,
          email: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const provider = body.provider ?? order.paymentProvider;

    // 1. Real PayPal Orders v2 Capture
    if (provider === 'paypal' && isPayPalConfigured(env) && body.token && !body.sandboxSim) {
      const cap = await capturePayPalOrder(env, body.token);
      if (cap.status !== 'COMPLETED') {
        await repo.markOrderFailed(order.id);
        return new Response(
          JSON.stringify({
            ok: false,
            error: `PayPal payment not completed (status: ${cap.status}).`,
          }),
          { status: 402, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const finalized = await markOrderPaidIdempotent({
        repo,
        env,
        orderId: order.id,
        paymentIntentId: cap.captureId ?? body.token,
        siteOrigin,
      });

      return new Response(JSON.stringify(finalized), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. Real Stripe Checkout Session Verification
    if (provider === 'stripe' && isStripeConfigured(env) && body.sessionId && !body.sandboxSim) {
      const session = await retrieveStripeCheckoutSession(env, body.sessionId);
      if (session.paymentStatus !== 'paid') {
        await repo.markOrderFailed(order.id);
        return new Response(
          JSON.stringify({
            ok: false,
            error: `Stripe session not paid (status: ${session.paymentStatus}).`,
          }),
          { status: 402, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const finalized = await markOrderPaidIdempotent({
        repo,
        env,
        orderId: order.id,
        paymentIntentId: session.paymentIntent ?? session.id,
        siteOrigin,
      });

      return new Response(JSON.stringify(finalized), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 3. Preview / Local Sandbox Simulator (permitted on localhost & *.workers.dev ONLY when real gateway keys are unset)
    const isPreviewHost =
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname.endsWith('.workers.dev');
    const realProviderConfigured =
      provider === 'paypal' ? isPayPalConfigured(env) : isStripeConfigured(env);
    if (body.sandboxSim && isPreviewHost && !realProviderConfigured) {
      if (body.simulateOutcome === 'failed') {
        const failed = await repo.markOrderFailed(order.id);
        return new Response(
          JSON.stringify({
            ok: false,
            failed: true,
            order: failed,
            error: 'Simulated payment decline — stock was NOT deducted.',
          }),
          { status: 402, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const finalized = await markOrderPaidIdempotent({
        repo,
        env,
        orderId: order.id,
        paymentIntentId: body.token || order.paymentIntentId || `sim_${Date.now()}`,
        siteOrigin,
      });

      return new Response(JSON.stringify(finalized), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Unable to verify payment credentials for this capture request.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Payment capture failed.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
