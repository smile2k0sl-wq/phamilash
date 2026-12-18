import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  capturePayPalOrder,
  gatewayDisabledJsonResponse,
  isGatewayEnabled,
  isLocalPaymentSimulatorAllowed,
  isPayPalConfigured,
  isStripeConfigured,
  markOrderPaidIdempotent,
  retrieveStripeCheckoutSession,
} from '../../../lib/payments';
import { resolveCommerceRepository } from '../../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  readJsonBodyLimited,
} from '../../../lib/security/rate-limit';
import { safeErrorMessage } from '../../../lib/security/redact';

export const prerender = false;

interface CaptureBody {
  provider?: 'paypal' | 'stripe' | 'onepay';
  orderNumber?: string;
  token?: string | null;
  sessionId?: string | null;
  sandboxSim?: boolean;
  simulateOutcome?: 'success' | 'failed';
}

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

export const POST: APIRoute = async ({ request, url }) => {
  try {
    const rl = checkRateLimit({
      key: `capture:${getClientIp(request)}`,
      limit: 20,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl.retryAfterSeconds);
    }

    const parsed = await readJsonBodyLimited<CaptureBody>(request, 16_384);
    if (!parsed.ok) {
      return json({ ok: false, error: parsed.error }, parsed.status);
    }
    const body = parsed.data;

    const orderNumber = (body.orderNumber ?? '').trim();
    if (!orderNumber) {
      return json({ ok: false, error: 'Missing orderNumber.' }, 400);
    }

    const env = await getWorkerEnv();
    const siteOrigin = env.PUBLIC_SITE_URL || url.origin;
    const { repo } = await resolveCommerceRepository();
    const order = await repo.getOrderByNumber(orderNumber);

    if (!order) {
      return json({ ok: false, error: 'Order not found.' }, 404);
    }

    // Already paid (idempotent safe return)
    if (order.paymentStatus === 'paid') {
      return json({
        ok: true,
        alreadyProcessed: true,
        order,
        email: null,
      });
    }

    const provider = body.provider ?? order.paymentProvider;

    // OnePAY never captures via frontend return — IPN server-to-server only
    if (provider === 'onepay') {
      if (!isGatewayEnabled('onepay', env)) {
        return gatewayDisabledJsonResponse('onepay');
      }
      return json(
        {
          ok: false,
          code: 'SERVER_IPN_REQUIRED',
          error: 'OnePAY payments are finalized strictly via server-to-server IPN notification.',
        },
        403,
      );
    }

    if (provider !== 'paypal' && provider !== 'stripe') {
      return json(
        { ok: false, code: 'INVALID_PROVIDER', error: 'Order cannot be captured via this endpoint.' },
        400,
      );
    }

    // Strict feature-flag enforcement: disabled gateways NEVER mark an order paid
    if (!isGatewayEnabled(provider, env)) {
      return gatewayDisabledJsonResponse(provider);
    }

    // 1. Real PayPal Orders v2 Capture (server-side verification only)
    if (provider === 'paypal' && isPayPalConfigured(env) && body.token && !body.sandboxSim) {
      const cap = await capturePayPalOrder(env, body.token);
      if (cap.status !== 'COMPLETED') {
        await repo.markOrderFailed(order.id);
        return json(
          {
            ok: false,
            error: `PayPal payment not completed (status: ${cap.status}).`,
          },
          402,
        );
      }

      const finalized = await markOrderPaidIdempotent({
        repo,
        env,
        orderId: order.id,
        paymentIntentId: cap.captureId ?? body.token,
        siteOrigin,
      });

      return json(finalized, 200);
    }

    // 2. Real Stripe Checkout Session Verification (server-side retrieval only)
    if (provider === 'stripe' && isStripeConfigured(env) && body.sessionId && !body.sandboxSim) {
      const session = await retrieveStripeCheckoutSession(env, body.sessionId);
      if (session.paymentStatus !== 'paid') {
        await repo.markOrderFailed(order.id);
        return json(
          {
            ok: false,
            error: `Stripe session not paid (status: ${session.paymentStatus}).`,
          },
          402,
        );
      }

      const finalized = await markOrderPaidIdempotent({
        repo,
        env,
        orderId: order.id,
        paymentIntentId: session.paymentIntent ?? session.id,
        siteOrigin,
      });

      return json(finalized, 200);
    }

    // 3. Strictly Local-Only Dev Simulator (NEVER permitted on phamilash.com or *.workers.dev)
    const realProviderConfigured =
      provider === 'paypal' ? isPayPalConfigured(env) : isStripeConfigured(env);
    if (
      body.sandboxSim &&
      isLocalPaymentSimulatorAllowed(env, url.hostname) &&
      !realProviderConfigured
    ) {
      if (body.simulateOutcome === 'failed') {
        const failed = await repo.markOrderFailed(order.id);
        return json(
          {
            ok: false,
            failed: true,
            order: failed,
            error: 'Simulated payment decline — stock was NOT deducted.',
          },
          402,
        );
      }

      const finalized = await markOrderPaidIdempotent({
        repo,
        env,
        orderId: order.id,
        paymentIntentId: body.token || order.paymentIntentId || `sim_${Date.now()}`,
        siteOrigin,
      });

      return json(finalized, 200);
    }

    return json(
      {
        ok: false,
        code: 'VERIFICATION_FAILED',
        error: 'Unable to verify payment credentials for this capture request.',
      },
      400,
    );
  } catch (err) {
    return json(
      {
        ok: false,
        error: safeErrorMessage(err, 'Payment capture failed.'),
      },
      400,
    );
  }
};
