import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder } from '../repositories/types';
import type {
  GatewayCheckoutSession,
  GatewayCreateCheckoutContext,
  GatewayPublicStatus,
  PaymentGatewayAdapter,
} from './types';

const STRIPE_API_BASE = 'https://api.stripe.com/v1';

export function isStripeEnabled(env: CloudflareWorkerEnv): boolean {
  return (env.STRIPE_ENABLED ?? 'false').trim().toLowerCase() === 'true';
}

export function isStripeConfigured(env: CloudflareWorkerEnv): boolean {
  return Boolean(env.STRIPE_SECRET_KEY?.trim());
}

/**
 * Creates a Hosted Stripe Checkout Session strictly billed in USD using Workers-native fetch.
 */
export async function createStripeCheckoutSession(
  env: CloudflareWorkerEnv,
  order: AdminOrder,
  siteOrigin: string,
): Promise<{ sessionId: string; checkoutUrl: string }> {
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('client_reference_id', order.orderNumber);
  params.set('customer_email', order.customerEmail);
  params.set(
    'success_url',
    `${siteOrigin}/checkout/return?provider=stripe&order=${encodeURIComponent(order.orderNumber)}&session_id={CHECKOUT_SESSION_ID}`,
  );
  params.set(
    'cancel_url',
    `${siteOrigin}/checkout/cancel?provider=stripe&order=${encodeURIComponent(order.orderNumber)}`,
  );
  params.set('metadata[order_id]', order.id);
  params.set('metadata[order_number]', order.orderNumber);

  // Send authoritative discounted USD total cleanly as line items
  // If discounts exist, distribute cleanly via a single verified checkout summary or per-item + shipping
  if (order.discountCents > 0) {
    const netMerchandiseCents = Math.max(0, order.subtotalCents - order.discountCents);
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set(
      'line_items[0][price_data][product_data][name]',
      `Phami Lash Order ${order.orderNumber} (${order.items.reduce((s, i) => s + i.quantity, 0)} items after discounts)`,
    );
    params.set(
      'line_items[0][price_data][unit_amount]',
      String(netMerchandiseCents),
    );
    params.set('line_items[0][quantity]', '1');

    if (order.shippingCents > 0) {
      params.set('line_items[1][price_data][currency]', 'usd');
      params.set(
        'line_items[1][price_data][product_data][name]',
        `International Tracked Shipping (${order.shippingZone})`,
      );
      params.set(
        'line_items[1][price_data][unit_amount]',
        String(order.shippingCents),
      );
      params.set('line_items[1][quantity]', '1');
    }
  } else {
    order.items.forEach((item, idx) => {
      params.set(`line_items[${idx}][price_data][currency]`, 'usd');
      params.set(
        `line_items[${idx}][price_data][product_data][name]`,
        `${item.titleSnapshot} — ${item.variantSnapshot}`,
      );
      params.set(
        `line_items[${idx}][price_data][unit_amount]`,
        String(item.unitPriceCents),
      );
      params.set(`line_items[${idx}][quantity]`, String(item.quantity));
    });

    if (order.shippingCents > 0) {
      const idx = order.items.length;
      params.set(`line_items[${idx}][price_data][currency]`, 'usd');
      params.set(
        `line_items[${idx}][price_data][product_data][name]`,
        `International Tracked Shipping (${order.shippingZone})`,
      );
      params.set(
        `line_items[${idx}][price_data][unit_amount]`,
        String(order.shippingCents),
      );
      params.set(`line_items[${idx}][quantity]`, '1');
    }
  }

  const res = await fetch(`${STRIPE_API_BASE}/checkout/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY?.trim()}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': `checkout_${order.id}`,
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Stripe create session failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string; url?: string };
  if (!data.url) {
    throw new Error('Stripe Checkout session did not return a redirect URL.');
  }

  return { sessionId: data.id, checkoutUrl: data.url };
}

export async function retrieveStripeCheckoutSession(
  env: CloudflareWorkerEnv,
  sessionId: string,
): Promise<{
  id: string;
  paymentStatus: string;
  paymentIntent: string | null;
  orderId: string | null;
}> {
  const res = await fetch(
    `${STRIPE_API_BASE}/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY?.trim()}`,
      },
    },
  );

  if (!res.ok) {
    throw new Error(`Stripe retrieve session failed (${res.status})`);
  }

  const data = (await res.json()) as {
    id: string;
    payment_status?: string;
    payment_intent?: string | null;
    metadata?: { order_id?: string };
  };

  return {
    id: data.id,
    paymentStatus: data.payment_status ?? 'unpaid',
    paymentIntent: data.payment_intent ?? data.id,
    orderId: data.metadata?.order_id ?? null,
  };
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function computeStripeHmacHex(
  secret: string,
  payload: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payload),
  );
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verifies Stripe-Signature header using Web Crypto HMAC-SHA256 (Workers-native).
 * Enforces timestamp tolerance (default 300s) against replay attacks.
 */
export async function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string | undefined,
  options: { toleranceSeconds?: number; nowSeconds?: number } = {},
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret?.trim()) return false;

  const parts = signatureHeader.split(',');
  let timestamp: string | null = null;
  const v1Signatures: string[] = [];

  for (const part of parts) {
    const [k, v] = part.trim().split('=');
    if (k === 't' && v) timestamp = v;
    if (k === 'v1' && v) v1Signatures.push(v);
  }

  if (!timestamp || v1Signatures.length === 0) return false;

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) return false;

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = options.toleranceSeconds ?? 300;
  if (Math.abs(now - tsNum) > tolerance) return false;

  const expected = await computeStripeHmacHex(
    webhookSecret.trim(),
    `${timestamp}.${rawBody}`,
  );

  return v1Signatures.some((sig) => timingSafeEqualHex(sig, expected));
}

export const stripeGatewayAdapter: PaymentGatewayAdapter = {
  provider: 'stripe',

  isEnabled(env: CloudflareWorkerEnv): boolean {
    return isStripeEnabled(env);
  },

  isConfigured(env: CloudflareWorkerEnv): boolean {
    return isStripeConfigured(env);
  },

  getPublicStatus(env: CloudflareWorkerEnv): GatewayPublicStatus {
    const enabled = isStripeEnabled(env);
    const configured = isStripeConfigured(env);
    let mode: GatewayPublicStatus['mode'] = 'disabled';
    if (enabled) {
      if (!configured) {
        mode = 'unconfigured';
      } else {
        mode = env.STRIPE_SECRET_KEY?.trim().startsWith('sk_live_')
          ? 'live'
          : 'sandbox';
      }
    }
    return {
      provider: 'stripe',
      enabled,
      configured,
      ready: enabled && configured,
      mode,
      settlementCurrency: 'USD',
      guestCardSupported: true,
    };
  },

  async createHostedCheckout(
    ctx: GatewayCreateCheckoutContext,
  ): Promise<GatewayCheckoutSession> {
    if (!isStripeEnabled(ctx.env)) {
      throw new Error('GATEWAY_DISABLED: Stripe is currently disabled.');
    }
    if (!isStripeConfigured(ctx.env)) {
      throw new Error('GATEWAY_UNCONFIGURED: Stripe credentials are not configured.');
    }
    const created = await createStripeCheckoutSession(ctx.env, ctx.order, ctx.siteOrigin);
    return {
      provider: 'stripe',
      gatewayOrderRef: created.sessionId,
      redirectUrl: created.checkoutUrl,
      settlementCurrency: 'USD',
      settlementAmountMinor: ctx.order.totalCents,
      settlementFxRate: 1,
    };
  },
};
