import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder } from '../repositories/types';
import type {
  GatewayCheckoutSession,
  GatewayCreateCheckoutContext,
  GatewayPublicStatus,
  PaymentGatewayAdapter,
} from './types';

function getPayPalBaseUrl(env: CloudflareWorkerEnv): string {
  return (env.PAYPAL_ENV ?? 'sandbox').toLowerCase() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

export function isPayPalEnabled(env: CloudflareWorkerEnv): boolean {
  return (env.PAYPAL_ENABLED ?? 'false').trim().toLowerCase() === 'true';
}

export function isPayPalConfigured(env: CloudflareWorkerEnv): boolean {
  return Boolean(env.PAYPAL_CLIENT_ID?.trim() && env.PAYPAL_CLIENT_SECRET?.trim());
}

/**
 * Builds the official PayPal JS SDK URL configured to preserve Guest Debit/Credit Card checkout.
 * Note: `card` is intentionally NEVER added to `disable-funding`. PayPal still applies its own
 * dynamic risk, cookie, region, and currency eligibility checks per shopper session.
 */
export function buildPayPalJsSdkUrl(
  clientId: string,
  currency: 'USD' = 'USD',
): string {
  const params = new URLSearchParams({
    'client-id': clientId.trim(),
    currency,
    intent: 'capture',
    components: 'buttons',
    'enable-funding': 'card,paylater',
  });
  return `https://www.paypal.com/sdk/js?${params.toString()}`;
}

async function getPayPalAccessToken(env: CloudflareWorkerEnv): Promise<string> {
  const credentials = btoa(
    `${env.PAYPAL_CLIENT_ID?.trim()}:${env.PAYPAL_CLIENT_SECRET?.trim()}`,
  );
  const res = await fetch(`${getPayPalBaseUrl(env)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    throw new Error(`PayPal OAuth failed (${res.status})`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('PayPal OAuth did not return an access token.');
  }
  return data.access_token;
}

function centsToUsdString(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2);
}

/**
 * Creates a PayPal Checkout Order (Orders v2 API) strictly settled in USD.
 */
export async function createPayPalCheckoutOrder(
  env: CloudflareWorkerEnv,
  order: AdminOrder,
  siteOrigin: string,
): Promise<{ paypalOrderId: string; approvalUrl: string }> {
  const token = await getPayPalAccessToken(env);

  const payload = {
    intent: 'CAPTURE',
    purchase_units: [
      {
        reference_id: order.orderNumber,
        custom_id: order.id,
        description: `Phami Lash Order ${order.orderNumber}`,
        amount: {
          currency_code: 'USD',
          value: centsToUsdString(order.totalCents),
          breakdown: {
            item_total: {
              currency_code: 'USD',
              value: centsToUsdString(order.subtotalCents),
            },
            shipping: {
              currency_code: 'USD',
              value: centsToUsdString(order.shippingCents),
            },
            discount: {
              currency_code: 'USD',
              value: centsToUsdString(order.discountCents),
            },
          },
        },
        items: order.items.map((item) => ({
          name: `${item.titleSnapshot} (${item.variantSnapshot})`.slice(0, 127),
          sku: item.sku.slice(0, 127),
          quantity: String(item.quantity),
          unit_amount: {
            currency_code: 'USD',
            value: centsToUsdString(item.unitPriceCents),
          },
        })),
      },
    ],
    payment_source: {
      paypal: {
        experience_context: {
          brand_name: 'Phami Lash',
          // Prioritize Guest Checkout (Debit or Credit Card) for shoppers without a PayPal account.
          // Merchant must also enable "PayPal account optional: On" in PayPal Business Dashboard.
          landing_page: 'GUEST_CHECKOUT',
          user_action: 'PAY_NOW',
          shipping_preference: 'NO_SHIPPING',
          return_url: `${siteOrigin}/checkout/return?provider=paypal&order=${encodeURIComponent(order.orderNumber)}`,
          cancel_url: `${siteOrigin}/checkout/cancel?provider=paypal&order=${encodeURIComponent(order.orderNumber)}`,
        },
      },
    },
  };

  const res = await fetch(`${getPayPalBaseUrl(env)}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': order.id,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal create order failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    id: string;
    links?: Array<{ rel: string; href: string }>;
  };

  const approveLink =
    data.links?.find((l) => l.rel === 'approve')?.href ??
    data.links?.find((l) => l.rel === 'payer-action')?.href;

  if (!approveLink) {
    throw new Error('PayPal response missing approval URL.');
  }

  return {
    paypalOrderId: data.id,
    approvalUrl: approveLink,
  };
}

/**
 * Captures an approved PayPal order server-side.
 */
export async function capturePayPalOrder(
  env: CloudflareWorkerEnv,
  paypalOrderId: string,
): Promise<{ status: string; captureId: string | null }> {
  const token = await getPayPalAccessToken(env);
  const res = await fetch(
    `${getPayPalBaseUrl(env)}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal capture failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    status: string;
    purchase_units?: Array<{
      payments?: { captures?: Array<{ id: string; status: string }> };
    }>;
  };

  const captureId =
    data.purchase_units?.[0]?.payments?.captures?.[0]?.id ?? paypalOrderId;

  return { status: data.status, captureId };
}

/**
 * Verifies a PayPal Webhook event using PayPal's official verify-webhook-signature API.
 */
export async function verifyPayPalWebhookSignature(
  env: CloudflareWorkerEnv,
  headers: Headers,
  webhookEvent: unknown,
): Promise<boolean> {
  if (!isPayPalConfigured(env) || !env.PAYPAL_WEBHOOK_ID) {
    return false;
  }

  const transmissionId = headers.get('paypal-transmission-id');
  const transmissionTime = headers.get('paypal-transmission-time');
  const certUrl = headers.get('paypal-cert-url');
  const authAlgo = headers.get('paypal-auth-algo');
  const transmissionSig = headers.get('paypal-transmission-sig');

  if (
    !transmissionId ||
    !transmissionTime ||
    !certUrl ||
    !authAlgo ||
    !transmissionSig
  ) {
    return false;
  }

  const token = await getPayPalAccessToken(env);
  const res = await fetch(
    `${getPayPalBaseUrl(env)}/v1/notifications/verify-webhook-signature`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transmission_id: transmissionId,
        transmission_time: transmissionTime,
        cert_url: certUrl,
        auth_algo: authAlgo,
        transmission_sig: transmissionSig,
        webhook_id: env.PAYPAL_WEBHOOK_ID,
        webhook_event: webhookEvent,
      }),
    },
  );

  if (!res.ok) return false;
  const data = (await res.json()) as { verification_status?: string };
  return data.verification_status === 'SUCCESS';
}

export const payPalGatewayAdapter: PaymentGatewayAdapter = {
  provider: 'paypal',

  isEnabled(env: CloudflareWorkerEnv): boolean {
    return isPayPalEnabled(env);
  },

  isConfigured(env: CloudflareWorkerEnv): boolean {
    return isPayPalConfigured(env);
  },

  getPublicStatus(env: CloudflareWorkerEnv): GatewayPublicStatus {
    const enabled = isPayPalEnabled(env);
    const configured = isPayPalConfigured(env);
    let mode: GatewayPublicStatus['mode'] = 'disabled';
    if (enabled) {
      if (!configured) {
        mode = 'unconfigured';
      } else {
        mode =
          (env.PAYPAL_ENV ?? 'sandbox').trim().toLowerCase() === 'live'
            ? 'live'
            : 'sandbox';
      }
    }
    return {
      provider: 'paypal',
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
    if (!isPayPalEnabled(ctx.env)) {
      throw new Error('GATEWAY_DISABLED: PayPal is currently disabled.');
    }
    if (!isPayPalConfigured(ctx.env)) {
      throw new Error('GATEWAY_UNCONFIGURED: PayPal credentials are not configured.');
    }
    const created = await createPayPalCheckoutOrder(ctx.env, ctx.order, ctx.siteOrigin);
    return {
      provider: 'paypal',
      gatewayOrderRef: created.paypalOrderId,
      redirectUrl: created.approvalUrl,
      settlementCurrency: 'USD',
      settlementAmountMinor: ctx.order.totalCents,
      settlementFxRate: 1,
    };
  },
};
