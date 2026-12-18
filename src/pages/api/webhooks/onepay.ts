import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  gatewayDisabledJsonResponse,
  isOnePayConfigured,
  isOnePayEnabled,
  markOrderPaidIdempotent,
  parseOnePayIpnParams,
  verifyOnePayIpnSignature,
} from '../../../lib/payments';
import { resolveCommerceRepository } from '../../../lib/repositories';

export const prerender = false;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function extractParams(request: Request, url: URL): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [k, v] of url.searchParams.entries()) {
    out[k] = v;
  }

  if (request.method === 'POST') {
    const contentType = (request.headers.get('content-type') ?? '').toLowerCase();
    const raw = await request.text();
    if (raw.length > 32_768) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    if (contentType.includes('application/json') && raw.trim()) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v !== null && v !== undefined) out[k] = String(v);
      }
    } else if (raw.trim()) {
      const form = new URLSearchParams(raw);
      for (const [k, v] of form.entries()) {
        out[k] = v;
      }
    }
  }
  return out;
}

/**
 * OnePAY Server-to-Server IPN Endpoint (`/api/webhooks/onepay`)
 *
 * Security checks:
 * 1) Strict feature flag gate (`ONEPAY_ENABLED=true`) — returns 503 GATEWAY_DISABLED when OFF.
 * 2) Web Crypto HMAC signature verification via isolated `onepay-crypto.ts` (fail-closed).
 * 3) Authoritative reconciliation against D1 order: `order_ref`, `settlement_amount_minor`, `settlement_currency`.
 * 4) DB-level idempotency via `payment_webhook_events` UNIQUE(provider, event_id).
 */
const handleIpn: APIRoute = async ({ request, url }) => {
  const env = await getWorkerEnv();

  if (!isOnePayEnabled(env)) {
    return gatewayDisabledJsonResponse('onepay');
  }
  if (!isOnePayConfigured(env)) {
    return json(
      { ok: false, code: 'GATEWAY_UNCONFIGURED', error: 'OnePAY credentials are not configured.' },
      503,
    );
  }

  let params: Record<string, string>;
  try {
    params = await extractParams(request, url);
  } catch (err) {
    const tooLarge = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE';
    return json(
      { ok: false, error: tooLarge ? 'Payload exceeds maximum allowed size.' : 'Malformed IPN payload.' },
      tooLarge ? 413 : 400,
    );
  }

  // Verify cryptographic signature using Web Crypto API (fail-closed)
  const validSig = await verifyOnePayIpnSignature(params, env.ONEPAY_HASH_SECRET);
  if (!validSig) {
    return json({ ok: false, code: 'INVALID_SIGNATURE', error: 'Invalid OnePAY IPN signature.' }, 401);
  }

  const parsed = parseOnePayIpnParams(params);
  if (!parsed.validFormat) {
    return json({ ok: false, error: 'Missing required OnePAY IPN fields.' }, 400);
  }

  const { repo } = await resolveCommerceRepository();
  const order = await repo.getOrderByNumber(parsed.orderRef);
  if (!order) {
    return json({ ok: true, ignored: true, reason: 'Order not found' }, 200);
  }

  // Verify authoritative settlement amount & currency stored in D1 at order creation
  const expectedCurrency = order.settlementCurrency ?? 'USD';
  const expectedAmount =
    order.settlementAmountMinor && order.settlementAmountMinor > 0
      ? order.settlementAmountMinor
      : order.totalCents;

  if (parsed.currency && parsed.currency !== expectedCurrency) {
    return json(
      { ok: false, code: 'CURRENCY_MISMATCH', error: 'OnePAY settlement currency mismatch.' },
      400,
    );
  }
  if (parsed.amountMinor !== expectedAmount) {
    return json(
      { ok: false, code: 'AMOUNT_MISMATCH', error: 'OnePAY settlement amount mismatch.' },
      400,
    );
  }

  // DB-level webhook deduplication (prevents replay / double processing)
  if (env.DB && parsed.eventId) {
    try {
      const insertRes = await env.DB
        .prepare(
          `INSERT OR IGNORE INTO payment_webhook_events
             (id, provider, event_id, event_type, order_id, status, created_at)
           VALUES (?, 'onepay', ?, ?, ?, 'processed', ?)`,
        )
        .bind(
          crypto.randomUUID(),
          parsed.eventId,
          parsed.isApproved ? 'onepay.ipn.approved' : 'onepay.ipn.declined',
          order.id,
          new Date().toISOString(),
        )
        .run();
      if ((insertRes.meta?.changes ?? 1) === 0) {
        return json({ ok: true, idempotent: true, orderNumber: order.orderNumber }, 200);
      }
    } catch {
      /* continue with order-level atomic idempotency */
    }
  }

  const siteOrigin = env.PUBLIC_SITE_URL || url.origin;

  if (parsed.isApproved) {
    const result = await markOrderPaidIdempotent({
      repo,
      env,
      orderId: order.id,
      paymentIntentId: parsed.gatewayTxnRef,
      siteOrigin,
    });
    return json(
      {
        ok: true,
        orderNumber: order.orderNumber,
        idempotent: result.alreadyProcessed,
      },
      200,
    );
  }

  await repo.markOrderFailed(order.id);
  return json({ ok: true, orderNumber: order.orderNumber, status: 'failed' }, 200);
};

export const GET = handleIpn;
export const POST = handleIpn;
