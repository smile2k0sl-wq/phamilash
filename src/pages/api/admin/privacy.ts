/// <reference types="@cloudflare/workers-types" />
import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';

export const prerender = false;

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

async function shortHashHex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Admin Customer Privacy Operations (`/api/admin/privacy`)
 * Protected by `/mi-tam` Zero Trust / Passcode middleware.
 *
 * - GET ?email=user@example.com  -> Exports all personal records held for that email (DSAR export)
 * - POST { action: 'anonymize', email } -> Anonymizes PII on orders (preserves financial USD accounting totals)
 *   and deletes newsletter + back-in-stock records for that email.
 */
export const GET: APIRoute = async ({ url }) => {
  const email = (url.searchParams.get('email') ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return json({ ok: false, error: 'Vui lòng nhập email khách hàng hợp lệ.' }, 400);
  }

  const env = await getWorkerEnv();
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database is unavailable.' }, 503);
  }

  const [orderRows, newsRows, bisRows] = await Promise.all([
    env.DB
      .prepare(
        `SELECT id, order_number, customer_name, customer_email, shipping_address_json,
                total_cents, payment_provider, payment_status, fulfillment_status,
                consent_accepted_at, marketing_opt_in, pii_anonymized_at, created_at
         FROM orders
         WHERE LOWER(customer_email) = ?
         ORDER BY created_at DESC`,
      )
      .bind(email)
      .all(),
    env.DB
      .prepare('SELECT id, email, source, created_at FROM newsletter_subscribers WHERE LOWER(email) = ?')
      .bind(email)
      .all(),
    env.DB
      .prepare('SELECT id, variant_id, sku, email, notified_at, created_at FROM back_in_stock_subscriptions WHERE LOWER(email) = ?')
      .bind(email)
      .all(),
  ]);

  return json({
    ok: true,
    exportedAt: new Date().toISOString(),
    subjectEmail: email,
    records: {
      orders: orderRows.results ?? [],
      newsletterSubscriptions: newsRows.results ?? [],
      backInStockSubscriptions: bisRows.results ?? [],
    },
  });
};

export const POST: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    email?: string;
  };
  const email = (body.email ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return json({ ok: false, error: 'Vui lòng nhập email khách hàng hợp lệ.' }, 400);
  }

  const env = await getWorkerEnv();
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database is unavailable.' }, 503);
  }

  if (body.action !== 'anonymize') {
    return json({ ok: false, error: 'Unsupported privacy action.' }, 400);
  }

  const nowIso = new Date().toISOString();
  const hash = await shortHashHex(`${email}:${nowIso}`);
  const redactedEmail = `anonymized-${hash}@redacted.local`;
  const redactedAddress = JSON.stringify({
    address: '[REDACTED]',
    city: '[REDACTED]',
    postalCode: '[REDACTED]',
    country: '[REDACTED]',
  });

  const [ordersRes, newsRes, bisRes] = await Promise.all([
    env.DB
      .prepare(
        `UPDATE orders
         SET customer_name = 'Anonymized Customer',
             customer_email = ?,
             shipping_address_json = ?,
             order_note = '',
             marketing_opt_in = 0,
             pii_anonymized_at = ?
         WHERE LOWER(customer_email) = ?`,
      )
      .bind(redactedEmail, redactedAddress, nowIso, email)
      .run(),
    env.DB
      .prepare('DELETE FROM newsletter_subscribers WHERE LOWER(email) = ?')
      .bind(email)
      .run(),
    env.DB
      .prepare('DELETE FROM back_in_stock_subscriptions WHERE LOWER(email) = ?')
      .bind(email)
      .run(),
  ]);

  return json({
    ok: true,
    anonymizedAt: nowIso,
    ordersAnonymized: Number(ordersRes.meta?.changes ?? 0),
    newsletterRemoved: Number(newsRes.meta?.changes ?? 0),
    backInStockRemoved: Number(bisRes.meta?.changes ?? 0),
    message: `Đã ẩn danh PII trên ${Number(ordersRes.meta?.changes ?? 0)} đơn hàng (giữ nguyên số liệu kế toán USD) và xóa ${Number(newsRes.meta?.changes ?? 0) + Number(bisRes.meta?.changes ?? 0)} bản ghi email.`,
  });
};
