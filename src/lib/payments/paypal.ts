import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder } from '../repositories/types';

function getPayPalBaseUrl(env: CloudflareWorkerEnv): string {
  return (env.PAYPAL_ENV ?? 'sandbox').toLowerCase() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

export function isPayPalConfigured(env: CloudflareWorkerEnv): boolean {
  return Boolean(env.PAYPAL_CLIENT_ID?.trim() && env.PAYPAL_CLIENT_SECRET?.trim());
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
    application_context: {
      brand_name: 'Phami Lash',
      landing_page: 'LOGIN',
      user_action: 'PAY_NOW',
      return_url: `${siteOrigin}/checkout/return?provider=paypal&order=${encodeURIComponent(order.orderNumber)}`,
      cancel_url: `${siteOrigin}/checkout/cancel?provider=paypal&order=${encodeURIComponent(order.orderNumber)}`,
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
