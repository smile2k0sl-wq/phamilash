import type { CloudflareWorkerEnv } from '../env';
import { onePayGatewayAdapter } from './onepay';
import { payPalGatewayAdapter } from './paypal';
import { stripeGatewayAdapter } from './stripe';
import type {
  PaymentGatewayAdapter,
  PaymentGatewayProvider,
  PaymentsConfigSnapshot,
} from './types';

const REGISTRY: Record<PaymentGatewayProvider, PaymentGatewayAdapter> = {
  paypal: payPalGatewayAdapter,
  stripe: stripeGatewayAdapter,
  onepay: onePayGatewayAdapter,
};

export function getPaymentGatewayAdapter(
  provider: PaymentGatewayProvider,
): PaymentGatewayAdapter {
  return REGISTRY[provider];
}

export function isGatewayEnabled(
  provider: PaymentGatewayProvider,
  env: CloudflareWorkerEnv,
): boolean {
  return REGISTRY[provider].isEnabled(env);
}

export function isInquiryFallbackEnabled(env: CloudflareWorkerEnv): boolean {
  const raw = env.CHECKOUT_INQUIRY_FALLBACK;
  if (raw === undefined || raw === '') return true;
  return raw.trim().toLowerCase() === 'true';
}

/**
 * Strictly restricts local mock payment simulation to localhost/127.0.0.1 ONLY.
 * NEVER permitted on phamilash.com, *.workers.dev, or any non-local production host.
 */
export function isLocalPaymentSimulatorAllowed(
  env: CloudflareWorkerEnv,
  hostname: string,
): boolean {
  const lower = hostname.trim().toLowerCase();
  const isLoopback = lower === 'localhost' || lower === '127.0.0.1';
  if (!isLoopback) return false;
  return (env.ALLOW_LOCAL_PAYMENT_SIMULATOR ?? 'false').trim().toLowerCase() === 'true';
}

export function buildPaymentsConfigSnapshot(
  env: CloudflareWorkerEnv,
  hostname: string,
  opts?: { usdToVndRateOverride?: number | null },
): PaymentsConfigSnapshot {
  const paypal = payPalGatewayAdapter.getPublicStatus(env);
  const stripe = stripeGatewayAdapter.getPublicStatus(env);
  const onepay = onePayGatewayAdapter.getPublicStatus(env, opts);
  const resendConfigured = Boolean(env.RESEND_API_KEY?.trim());

  return {
    paypal,
    stripe,
    onepay,
    inquiryFallback: {
      enabled: isInquiryFallbackEnabled(env),
    },
    resend: {
      configured: resendConfigured,
      mode: resendConfigured ? 'resend' : 'local_preview',
    },
    anyOnlineGatewayEnabled: paypal.enabled || stripe.enabled || onepay.enabled,
    localSimulatorAllowed: isLocalPaymentSimulatorAllowed(env, hostname),
    chargedCurrency: 'USD',
  };
}

export function gatewayDisabledJsonResponse(
  provider: PaymentGatewayProvider,
  reason?: string,
): Response {
  const label =
    provider === 'paypal' ? 'PayPal' : provider === 'stripe' ? 'Stripe' : 'OnePAY';
  return new Response(
    JSON.stringify({
      ok: false,
      code: 'GATEWAY_DISABLED',
      provider,
      error:
        reason ??
        `${label} online checkout is currently disabled pending merchant activation.`,
    }),
    {
      status: 503,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    },
  );
}
