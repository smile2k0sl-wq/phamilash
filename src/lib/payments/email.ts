import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder } from '../repositories/types';

export interface EmailDispatchResult {
  sent: boolean;
  mode: 'resend' | 'local_preview';
  messageId?: string;
  error?: string;
}

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)} USD`;
}

export function buildOrderConfirmationEmailHtml(
  order: AdminOrder,
  siteOrigin: string,
): { subject: string; html: string; text: string } {
  const trackUrl = `${siteOrigin}/pages/track-order?order=${encodeURIComponent(order.orderNumber)}&email=${encodeURIComponent(order.customerEmail)}`;
  const subject = `Order Confirmed: ${order.orderNumber} — Phami Lash`;

  const rowsHtml = order.items
    .map(
      (item) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #dfdfdf;font-size:13px;color:#282828;">
          <strong>${escapeHtml(item.titleSnapshot)}</strong><br/>
          <span style="color:#666666;font-size:12px;">${escapeHtml(item.variantSnapshot)} · SKU: ${escapeHtml(item.sku)} × ${item.quantity}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #dfdfdf;text-align:right;font-size:13px;font-weight:600;color:#282828;">
          ${formatUsd(item.unitPriceCents * item.quantity)}
        </td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#282828;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #dfdfdf;">
    <div style="background:#282828;color:#ffffff;padding:24px;text-align:center;letter-spacing:4px;font-size:18px;font-weight:600;">
      PHAMI LASH
    </div>
    <div style="padding:28px;">
      <p style="margin:0;font-size:11px;letter-spacing:2px;color:#666666;text-transform:uppercase;">Order Confirmed</p>
      <h1 style="margin:8px 0 12px;font-size:22px;letter-spacing:1px;text-transform:uppercase;">Thank you, ${escapeHtml(order.customerName)}</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#555555;">
        We have received your payment for order <strong>${escapeHtml(order.orderNumber)}</strong>. Our studio fulfillment team will inspect and dispatch your lash supplies within 1–2 business days.
      </p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        ${rowsHtml}
      </table>

      <table style="width:100%;font-size:13px;color:#282828;margin-bottom:24px;">
        <tr><td style="padding:4px 0;color:#666666;">Subtotal</td><td style="text-align:right;">${formatUsd(order.subtotalCents)}</td></tr>
        ${order.discountCents > 0 ? `<tr><td style="padding:4px 0;color:#2e9e7b;">Discounts</td><td style="text-align:right;color:#2e9e7b;">-${formatUsd(order.discountCents)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;color:#666666;">Shipping</td><td style="text-align:right;">${order.shippingCents === 0 ? 'FREE' : formatUsd(order.shippingCents)}</td></tr>
        <tr><td style="padding:10px 0 0;border-top:1px solid #282828;font-weight:600;font-size:15px;">Total Paid (USD)</td><td style="padding:10px 0 0;border-top:1px solid #282828;text-align:right;font-weight:600;font-size:15px;">${formatUsd(order.totalCents)}</td></tr>
      </table>

      <div style="text-align:center;margin:28px 0;">
        <a href="${trackUrl}" style="display:inline-block;background:#282828;color:#ffffff;text-decoration:none;padding:14px 28px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
          Track Your Order
        </a>
      </div>

      <p style="margin:0;font-size:11px;color:#777777;text-align:center;">
        All orders are processed in USD. Need help? Reply to this email or visit our Contact page.
      </p>
    </div>
  </div>
</body>
</html>`;

  const text = [
    `PHAMI LASH — ORDER CONFIRMED (${order.orderNumber})`,
    `Hello ${order.customerName},`,
    `Total Paid: ${formatUsd(order.totalCents)}`,
    `Track your order: ${trackUrl}`,
  ].join('\n\n');

  return { subject, html, text };
}

export function buildOrderInquiryEmailHtml(
  order: AdminOrder,
  siteOrigin: string,
): { subject: string; html: string; text: string } {
  const trackUrl = `${siteOrigin}/pages/track-order?order=${encodeURIComponent(order.orderNumber)}&email=${encodeURIComponent(order.customerEmail)}`;
  const subject = `Order Invoice Request Received: ${order.orderNumber} — Phami Lash`;

  const rowsHtml = order.items
    .map(
      (item) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #dfdfdf;font-size:13px;color:#282828;">
          <strong>${escapeHtml(item.titleSnapshot)}</strong><br/>
          <span style="color:#666666;font-size:12px;">${escapeHtml(item.variantSnapshot)} · SKU: ${escapeHtml(item.sku)} × ${item.quantity}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #dfdfdf;text-align:right;font-size:13px;font-weight:600;color:#282828;">
          ${formatUsd(item.unitPriceCents * item.quantity)}
        </td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#282828;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #dfdfdf;">
    <div style="background:#282828;color:#ffffff;padding:24px;text-align:center;letter-spacing:4px;font-size:18px;font-weight:600;">
      PHAMI LASH
    </div>
    <div style="padding:28px;">
      <p style="margin:0;font-size:11px;letter-spacing:2px;color:#8f3855;text-transform:uppercase;">Order Request &amp; Pro-Forma Invoice</p>
      <h1 style="margin:8px 0 12px;font-size:22px;letter-spacing:1px;text-transform:uppercase;">Thank you, ${escapeHtml(order.customerName)}</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#555555;">
        We have received your order request <strong>${escapeHtml(order.orderNumber)}</strong>. No payment has been charged yet. Our studio team will confirm stock availability, shipping quote, and send your official USD payment invoice within 1 business day.
      </p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        ${rowsHtml}
      </table>

      <table style="width:100%;font-size:13px;color:#282828;margin-bottom:24px;">
        <tr><td style="padding:4px 0;color:#666666;">Subtotal</td><td style="text-align:right;">${formatUsd(order.subtotalCents)}</td></tr>
        ${order.discountCents > 0 ? `<tr><td style="padding:4px 0;color:#2e9e7b;">Discounts</td><td style="text-align:right;color:#2e9e7b;">-${formatUsd(order.discountCents)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;color:#666666;">Estimated Shipping</td><td style="text-align:right;">${order.shippingCents === 0 ? 'FREE' : formatUsd(order.shippingCents)}</td></tr>
        <tr><td style="padding:10px 0 0;border-top:1px solid #282828;font-weight:600;font-size:15px;">Estimated Total (USD · Unpaid)</td><td style="padding:10px 0 0;border-top:1px solid #282828;text-align:right;font-weight:600;font-size:15px;">${formatUsd(order.totalCents)}</td></tr>
      </table>

      <div style="text-align:center;margin:28px 0;">
        <a href="${trackUrl}" style="display:inline-block;background:#8f3855;color:#ffffff;text-decoration:none;padding:14px 28px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">
          View Order Status
        </a>
      </div>

      <p style="margin:0;font-size:11px;color:#777777;text-align:center;">
        All invoices are issued in USD. Questions? Reply to this email or contact orders@phamilash.com.
      </p>
    </div>
  </div>
</body>
</html>`;

  const text = [
    `PHAMI LASH — ORDER INVOICE REQUEST (${order.orderNumber})`,
    `Hello ${order.customerName},`,
    `Estimated Total (Unpaid): ${formatUsd(order.totalCents)}`,
    `View status: ${trackUrl}`,
  ].join('\n\n');

  return { subject, html, text };
}

/**
 * Sends a Pro-Forma Invoice / Order Request email via Resend (to customer + BCC orders@phamilash.com).
 * Best-effort: never blocks checkout response.
 */
export async function sendOrderInquiryEmail(
  env: CloudflareWorkerEnv,
  order: AdminOrder,
  siteOrigin: string,
): Promise<EmailDispatchResult> {
  const { subject, html, text } = buildOrderInquiryEmailHtml(order, siteOrigin);

  if (!env.RESEND_API_KEY?.trim()) {
    return {
      sent: false,
      mode: 'local_preview',
      messageId: `local_inquiry_${order.orderNumber}`,
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `order-inquiry-${order.id}`,
      },
      body: JSON.stringify({
        from:
          env.RESEND_FROM_EMAIL?.trim() ||
          'Phami Lash Orders <orders@phamilash.com>',
        to: [order.customerEmail],
        bcc: ['orders@phamilash.com'],
        reply_to: 'orders@phamilash.com',
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        sent: false,
        mode: 'resend',
        error: `Resend API error (${res.status}): ${errText}`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return {
      sent: true,
      mode: 'resend',
      messageId: data.id,
    };
  } catch (err) {
    return {
      sent: false,
      mode: 'resend',
      error: err instanceof Error ? err.message : 'Resend dispatch failed',
    };
  }
}

/**
 * Sends transactional order confirmation via Resend API when RESEND_API_KEY is configured,
 * or safely returns a structured local preview result during keyless local development.
 */
export async function sendOrderConfirmationEmail(
  env: CloudflareWorkerEnv,
  order: AdminOrder,
  siteOrigin: string,
): Promise<EmailDispatchResult> {
  const { subject, html, text } = buildOrderConfirmationEmailHtml(order, siteOrigin);

  if (!env.RESEND_API_KEY?.trim()) {
    return {
      sent: false,
      mode: 'local_preview',
      messageId: `local_preview_${order.orderNumber}`,
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `order-confirm-${order.id}`,
      },
      body: JSON.stringify({
        from:
          env.RESEND_FROM_EMAIL?.trim() ||
          'Phami Lash Orders <onboarding@resend.dev>',
        to: [order.customerEmail],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        sent: false,
        mode: 'resend',
        error: `Resend API error (${res.status}): ${errText}`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return {
      sent: true,
      mode: 'resend',
      messageId: data.id,
    };
  } catch (err) {
    return {
      sent: false,
      mode: 'resend',
      error: err instanceof Error ? err.message : 'Resend dispatch failed',
    };
  }
}
