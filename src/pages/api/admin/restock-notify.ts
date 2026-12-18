import type { APIRoute } from 'astro';
import { ensureD1Initialized } from '../../../db/bootstrap';
import { getWorkerEnv } from '../../../lib/env';

export const prerender = false;

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'private, no-store',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

interface PendingRestockRow {
  subscription_id: string;
  email: string;
  sku: string;
  variant_id: string;
  dimension: string | null;
  curl: string | null;
  thickness: string | null;
  length: string | null;
  option_label: string | null;
  price_usd_cents: number;
  stock_quantity: number;
  product_title: string;
  product_slug: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVariantSummary(row: PendingRestockRow): string {
  const parts = [
    row.dimension,
    row.curl ? `${row.curl} Curl` : null,
    row.thickness,
    row.length,
    row.option_label,
  ].filter((part): part is string => Boolean(part && part.trim()));
  return parts.length > 0 ? parts.join(' · ') : row.sku;
}

function formatUsd(cents: number): string {
  return `$${(Number(cents || 0) / 100).toFixed(2)} USD`;
}

function buildRestockEmailHtml(row: PendingRestockRow, productUrl: string): string {
  const safeTitle = escapeHtml(row.product_title);
  const safeVariant = escapeHtml(formatVariantSummary(row));
  const safeSku = escapeHtml(row.sku);
  const safePrice = escapeHtml(formatUsd(row.price_usd_cents));
  const safeUrl = escapeHtml(productUrl);

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#f7f4f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#282828;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #ece5e1;">
    <div style="background:#22201f;padding:24px 28px;color:#ffffff;">
      <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#e7c6d0;font-weight:600;">PHAMI LASH · BACK IN STOCK</div>
      <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;font-weight:700;">Your Requested Lash Supply Has Restocked</h1>
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#4a4441;">
        Good news! The item you signed up for is freshly back in stock and ready to ship worldwide from Phami Lash.
      </p>
      <div style="background:#faf7f5;border:1px solid #eadfdb;border-radius:12px;padding:18px;margin-bottom:22px;">
        <div style="font-size:16px;font-weight:700;color:#22201f;margin-bottom:6px;">${safeTitle}</div>
        <div style="font-size:14px;color:#6b6460;margin-bottom:8px;">${safeVariant}</div>
        <div style="font-size:13px;color:#6b6460;">SKU: <strong style="color:#282828;">${safeSku}</strong> · Price: <strong style="color:#8f3855;">${safePrice}</strong></div>
      </div>
      <a href="${safeUrl}" style="display:inline-block;background:#8f3855;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:13px 24px;border-radius:10px;">
        Shop Now Before It Sells Out
      </a>
      <p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:#7a726d;">
        All orders settle in USD with automatic salon tier savings (Buy 3+ Save 5%, Buy 6+ Save 10%, Buy 12+ Save 15%).
      </p>
    </div>
  </div>
</body>
</html>`;
}

export const POST: APIRoute = async () => {
  try {
    const env = await getWorkerEnv();
    const resendKey = env.RESEND_API_KEY?.trim() || '';
    const dryRun = !resendKey;

    if (!env.DB) {
      return json({ ok: true, matched: 0, sent: 0, dryRun });
    }

    await ensureD1Initialized(env.DB);

    const queryRes = await env.DB.prepare(
      `SELECT
        b.id AS subscription_id,
        b.email AS email,
        b.sku AS sku,
        b.variant_id AS variant_id,
        v.dimension AS dimension,
        v.curl AS curl,
        v.thickness AS thickness,
        v.length AS length,
        v.option_label AS option_label,
        v.price_usd_cents AS price_usd_cents,
        v.stock_quantity AS stock_quantity,
        p.title AS product_title,
        p.slug AS product_slug
      FROM back_in_stock_subscriptions b
      INNER JOIN product_variants v ON v.id = b.variant_id
      INNER JOIN products p ON p.id = v.product_id
      WHERE b.notified_at IS NULL
        AND v.stock_quantity > 0
        AND v.is_active = 1
      ORDER BY b.created_at ASC
      LIMIT 50`,
    ).all<PendingRestockRow>();

    const rows = queryRes.results ?? [];
    const matched = rows.length;

    if (matched === 0 || dryRun) {
      return json({ ok: true, matched, sent: 0, dryRun });
    }

    const siteUrl = (
      env.PUBLIC_SITE_URL?.trim() || 'https://phamilash.com'
    ).replace(/\/+$/, '');
    const fromEmail =
      env.RESEND_FROM_EMAIL?.trim() || 'Phami Lash Orders <orders@phamilash.com>';

    let sent = 0;

    for (const row of rows) {
      const productUrl = `${siteUrl}/products/${encodeURIComponent(row.product_slug)}`;
      const variantSummary = formatVariantSummary(row);
      const subject = `Back in Stock: ${row.product_title} (${variantSummary}) | Phami Lash`;
      const html = buildRestockEmailHtml(row, productUrl);
      const text = [
        `Good news! ${row.product_title} (${variantSummary}, SKU: ${row.sku}) is back in stock at Phami Lash.`,
        `Price: ${formatUsd(row.price_usd_cents)}`,
        `Shop now: ${productUrl}`,
      ].join('\n\n');

      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [row.email],
            subject,
            html,
            text,
          }),
        });

        if (res.ok) {
          const now = new Date().toISOString();
          await env.DB.prepare(
            `UPDATE back_in_stock_subscriptions SET notified_at = ? WHERE id = ?`,
          )
            .bind(now, row.subscription_id)
            .run();
          sent += 1;
        }
      } catch {
        // Keep notified_at NULL so failed sends are retried on the next trigger
      }
    }

    return json({ ok: true, matched, sent, dryRun: false });
  } catch (err) {
    return json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to process restock notifications.',
      },
      500,
    );
  }
};
