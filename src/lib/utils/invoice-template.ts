import type { AdminOrder, AdminOrderItem } from '../repositories/types';
import { buildTrackOrderUrl, generateQrSvgMarkup } from './qr';

type SapoAnnotatedItem = AdminOrderItem & {
  sapoVariantId?: string | null;
  sapoSku?: string | null;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatInvoiceDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function parseShippingAddressLines(order: AdminOrder): string[] {
  const addr = order.shippingAddress ?? {};
  const pick = (...keys: string[]) =>
    keys
      .map((key) => addr[key])
      .find((val) => typeof val === 'string' && val.trim().length > 0)
      ?.trim() ?? '';

  const cityStateZip = [
    pick('city'),
    pick('state', 'province'),
    pick('postalCode', 'zip', 'postal_code'),
  ]
    .filter(Boolean)
    .join(', ');

  return [
    pick('line1', 'address1', 'address'),
    pick('line2', 'address2'),
    cityStateZip,
    pick('country', 'countryCode'),
    pick('phone'),
  ].filter(Boolean);
}

function formatPaymentProvider(provider: AdminOrder['paymentProvider']): string {
  if (provider === 'paypal') return 'PayPal (USD)';
  if (provider === 'stripe') return 'Stripe (USD)';
  return 'PayPal / Stripe (USD)';
}

function formatPaymentStatus(status: AdminOrder['paymentStatus']): {
  label: string;
  bg: string;
  color: string;
} {
  switch (status) {
    case 'paid':
      return { label: 'PAID', bg: '#E6F4EE', color: '#1F6E52' };
    case 'refunded':
      return { label: 'REFUNDED', bg: '#F2EFEF', color: '#5A5553' };
    case 'failed':
      return { label: 'FAILED', bg: '#FDECEC', color: '#A32638' };
    default:
      return { label: 'PENDING', bg: '#FEF4E6', color: '#9A5B13' };
  }
}

export function buildLuxuryPhamiLashInvoiceHtml(
  order: AdminOrder,
  siteOrigin = '',
  qrSvg = '',
): string {
  const origin = siteOrigin.replace(/\/+$/, '');
  const logoSrc = `${origin}/brand/phami-lash-refined-blush-registered.svg`;
  const addressLines = parseShippingAddressLines(order);
  const paymentBadge = formatPaymentStatus(order.paymentStatus);
  const carrierTracking = order.trackingNumber?.trim() || 'Pending Dispatch';
  const noteText =
    order.orderNote?.trim() ||
    'Thank you for choosing Phami Lash. Every tray and studio tool is hand-inspected in Ho Chi Minh City prior to international dispatch.';

  const itemRows = order.items
    .map((rawItem, idx) => {
      const item = rawItem as SapoAnnotatedItem;
      const sapoParts: string[] = [];
      if (item.sapoSku?.trim()) {
        sapoParts.push(`Sapo SKU: ${escapeHtml(item.sapoSku.trim())}`);
      }
      if (item.sapoVariantId?.trim()) {
        sapoParts.push(`Sapo ID: ${escapeHtml(item.sapoVariantId.trim())}`);
      }
      const lineTotal = item.unitPriceCents * item.quantity;

      return `
        <tr>
          <td class="col-no">${String(idx + 1).padStart(2, '0')}</td>
          <td class="col-desc">
            <div class="item-title">${escapeHtml(item.titleSnapshot)}</div>
            <div class="item-meta">
              ${item.variantSnapshot ? `<span>${escapeHtml(item.variantSnapshot)}</span><span class="dot">&middot;</span>` : ''}
              <span class="sku-chip">SKU: ${escapeHtml(item.sku)}</span>
            </div>
            ${
              sapoParts.length > 0
                ? `<div class="sapo-meta">${sapoParts.join(' &middot; ')}</div>`
                : ''
            }
          </td>
          <td class="col-qty">${item.quantity}</td>
          <td class="col-unit">${formatUsd(item.unitPriceCents)}</td>
          <td class="col-amt">${formatUsd(lineTotal)}</td>
        </tr>
      `;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Phami Lash Invoice — ${escapeHtml(order.orderNumber)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;1,500;1,600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4;
      margin: 0;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #EFE7E9;
      color: #22201F;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .toolbar {
      max-width: 820px;
      margin: 18px auto 0;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding: 0 8px;
    }

    .toolbar button {
      appearance: none;
      border: 0;
      border-radius: 999px;
      padding: 10px 20px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      cursor: pointer;
    }

    .btn-print {
      background: #22201F;
      color: #FCF8F7;
    }

    .btn-close {
      background: #FFFFFF;
      color: #22201F;
      border: 1px solid #D9C6CC !important;
    }

    .sheet {
      position: relative;
      width: 100%;
      max-width: 820px;
      min-height: 1120px;
      margin: 14px auto 32px;
      background: #FCF8F7;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 24px 60px rgba(34, 32, 31, 0.14);
      display: flex;
      flex-direction: column;
    }

    /* Luxury Curved Wave Header */
    .wave-header {
      position: relative;
      background: #22201F;
      padding: 34px 44px 72px;
      color: #FCF8F7;
    }

    .header-grid {
      position: relative;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
    }

    .brand-col {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 300px;
    }

    .brand-logo {
      height: 44px;
      width: auto;
      object-fit: contain;
      object-position: left center;
      display: block;
    }

    .brand-tagline {
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #E4A3B5;
      font-weight: 600;
    }

    .title-col {
      text-align: right;
    }

    .invoice-word {
      margin: 0;
      font-size: 36px;
      font-weight: 700;
      letter-spacing: 0.14em;
      line-height: 1;
      color: #FCF8F7;
    }

    .invoice-sub {
      margin-top: 6px;
      font-size: 10px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #E4A3B5;
      font-weight: 600;
    }

    .header-wave-svg {
      position: absolute;
      left: 0;
      bottom: -1px;
      width: 100%;
      height: 62px;
      display: block;
      z-index: 1;
    }

    /* Main Content */
    .content {
      padding: 22px 44px 28px;
      flex: 1;
    }

    .meta-grid {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 28px;
      margin-bottom: 26px;
      align-items: start;
    }

    .section-kicker {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #8F3855;
      margin: 0 0 8px;
    }

    .bill-name {
      font-size: 16px;
      font-weight: 700;
      color: #22201F;
      margin: 0 0 4px;
    }

    .bill-lines {
      font-size: 12.5px;
      line-height: 1.6;
      color: #544D4B;
      margin: 0;
    }

    .bill-email {
      margin-top: 6px;
      font-size: 12px;
      color: #8F3855;
      font-weight: 500;
    }

    .invoice-meta-card {
      background: #FFFFFF;
      border: 1px solid #EBDCE1;
      border-radius: 12px;
      padding: 14px 18px;
    }

    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px dashed #EBDCE1;
      font-size: 12px;
    }

    .meta-row:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }

    .meta-row:first-child {
      padding-top: 0;
    }

    .meta-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #7D7170;
    }

    .meta-val {
      font-weight: 600;
      color: #22201F;
      text-align: right;
    }

    .status-pill {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
    }

    /* Rounded Table */
    .table-wrap {
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #E7D6DC;
      background: #FFFFFF;
      margin-bottom: 26px;
    }

    table.items {
      width: 100%;
      border-collapse: collapse;
    }

    table.items thead th {
      background: #22201F;
      color: #FCF8F7;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      padding: 13px 14px;
      text-align: left;
    }

    table.items thead th.col-qty,
    table.items thead th.col-unit,
    table.items thead th.col-amt {
      text-align: right;
    }

    table.items tbody td {
      padding: 13px 14px;
      border-bottom: 1px solid #F1E5E8;
      vertical-align: top;
      font-size: 12.5px;
      color: #22201F;
    }

    table.items tbody tr:nth-child(even) {
      background: #FDF9FA;
    }

    table.items tbody tr:last-child td {
      border-bottom: 0;
    }

    .col-no {
      width: 48px;
      font-weight: 600;
      color: #8F3855 !important;
    }

    .col-qty {
      width: 64px;
      text-align: right;
      font-weight: 600;
    }

    .col-unit {
      width: 108px;
      text-align: right;
      white-space: nowrap;
      color: #544D4B !important;
    }

    .col-amt {
      width: 116px;
      text-align: right;
      font-weight: 700;
      white-space: nowrap;
    }

    .item-title {
      font-weight: 600;
      color: #22201F;
      line-height: 1.35;
    }

    .item-meta {
      margin-top: 3px;
      font-size: 11px;
      color: #6E6563;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 5px;
    }

    .dot {
      color: #C7AAB3;
    }

    .sku-chip {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      color: #4A4341;
      background: #F7ECEF;
      padding: 1px 6px;
      border-radius: 4px;
    }

    .sapo-meta {
      margin-top: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10px;
      color: #8F3855;
      font-weight: 600;
    }

    /* Bottom 2-Column Grid */
    .bottom-grid {
      display: grid;
      grid-template-columns: 1.15fr 0.95fr;
      gap: 28px;
      align-items: start;
    }

    .legal-card {
      background: #FFFFFF;
      border: 1px solid #EBDCE1;
      border-radius: 12px;
      padding: 16px 18px;
      margin-bottom: 14px;
    }

    .legal-list {
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 11.5px;
      line-height: 1.65;
      color: #4A4341;
    }

    .legal-list li strong {
      color: #22201F;
    }

    .notes-card {
      background: #FAF3F5;
      border-left: 3px solid #8F3855;
      border-radius: 0 10px 10px 0;
      padding: 12px 14px;
      font-size: 11.5px;
      line-height: 1.55;
      color: #4A4341;
    }

    .totals-box {
      background: #F7ECEF;
      border-radius: 14px;
      padding: 18px 20px 20px;
      border: 1px solid #EBD5DC;
    }

    .tot-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 0;
      font-size: 12.5px;
      color: #4A4341;
    }

    .tot-row strong {
      color: #22201F;
      font-weight: 600;
    }

    .tot-row.discount strong {
      color: #1F6E52;
    }

    .tot-grand {
      margin-top: 12px;
      background: #22201F;
      color: #FCF8F7;
      border-radius: 10px;
      padding: 13px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }

    .tot-grand .amount {
      font-size: 18px;
      color: #E4A3B5;
      letter-spacing: 0.02em;
    }

    .thankyou-signoff {
      margin-top: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 18px;
      text-align: center;
    }

    .thankyou-text {
      text-align: center;
    }

    .invoice-qr-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 6px;
      border-radius: 10px;
      border: 1px solid #EBD5DC;
      background: #FFFFFF;
      flex-shrink: 0;
    }

    .invoice-qr-svg {
      width: 76px;
      height: 76px;
      display: block;
    }

    .invoice-qr-svg svg {
      width: 100%;
      height: 100%;
      display: block;
    }

    .invoice-qr-label {
      margin-top: 4px;
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #8F3855;
      white-space: nowrap;
    }

    .thankyou-script {
      font-family: 'Cormorant Garamond', Georgia, 'Times New Roman', serif;
      font-style: italic;
      font-weight: 600;
      font-size: 38px;
      line-height: 1;
      color: #8F3855;
      margin: 0;
    }

    .thankyou-cap {
      margin-top: 4px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #544D4B;
    }

    /* Bottom Curved Wave Footer */
    .wave-footer {
      position: relative;
      margin-top: auto;
      padding-top: 46px;
    }

    .footer-wave-svg {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
      height: 54px;
      display: block;
    }

    .footer-bar {
      background: #22201F;
      color: #FCF8F7;
      padding: 18px 44px 24px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px 20px;
      font-size: 11px;
    }

    .footer-contacts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 18px;
      color: #E4A3B5;
      font-weight: 500;
    }

    .footer-address {
      color: #D8CECC;
      font-size: 10.5px;
    }

    @page {
      size: A4;
      margin: 12mm 0 12mm 0;
    }

    @page :first {
      margin-top: 0;
    }

    @media print {
      html, body {
        background: #FCF8F7 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .toolbar {
        display: none !important;
      }

      .sheet {
        margin: 0;
        max-width: none;
        min-height: auto;
        border-radius: 0;
        box-shadow: none;
        overflow: visible !important;
      }

      .table-wrap {
        overflow: visible !important;
      }

      table.items thead {
        display: table-header-group;
      }

      table.items tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .bottom-grid,
      .wave-footer {
        break-inside: avoid;
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="btn-close" onclick="window.close()">Close</button>
    <button type="button" class="btn-print" onclick="window.print()">Print / Save PDF</button>
  </div>

  <article class="sheet">
    <header class="wave-header">
      <div class="header-grid">
        <div class="brand-col">
          <img class="brand-logo" src="${escapeHtml(logoSrc)}" alt="Phami Lash" />
          <div class="brand-tagline">Luxury Eyelash Extensions &amp; Pro Studio Supplies</div>
        </div>
        <div class="title-col">
          <h1 class="invoice-word">INVOICE</h1>
          <div class="invoice-sub">Commercial Export Receipt &middot; USD</div>
        </div>
      </div>

      <svg class="header-wave-svg" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,44 C320,122 680,-12 1060,64 C1240,100 1365,78 1440,56 L1440,120 L0,120 Z" fill="#8F3855" opacity="0.88" />
        <path d="M0,62 C360,130 740,14 1110,76 C1265,102 1375,86 1440,70 L1440,120 L0,120 Z" fill="#E4A3B5" opacity="0.95" />
        <path d="M0,78 C380,136 780,32 1140,86 C1285,108 1385,96 1440,84 L1440,120 L0,120 Z" fill="#FCF8F7" />
      </svg>
    </header>

    <main class="content">
      <section class="meta-grid">
        <div>
          <h2 class="section-kicker">Bill To</h2>
          <p class="bill-name">${escapeHtml(order.customerName)}</p>
          <p class="bill-lines">
            ${
              addressLines.length > 0
                ? addressLines.map(escapeHtml).join('<br />')
                : 'Address on file'
            }
          </p>
          <div class="bill-email">${escapeHtml(order.customerEmail)}</div>
        </div>

        <div class="invoice-meta-card">
          <div class="meta-row">
            <span class="meta-label">Invoice No</span>
            <span class="meta-val">#${escapeHtml(order.orderNumber)}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label">Invoice Date</span>
            <span class="meta-val">${escapeHtml(formatInvoiceDate(order.createdAt))}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label">Payment Status</span>
            <span class="meta-val">
              <span class="status-pill" style="background:${paymentBadge.bg};color:${paymentBadge.color};">
                ${paymentBadge.label}
              </span>
            </span>
          </div>
          <div class="meta-row">
            <span class="meta-label">Carrier / Tracking</span>
            <span class="meta-val">${escapeHtml(carrierTracking)}</span>
          </div>
        </div>
      </section>

      <section class="table-wrap">
        <table class="items">
          <thead>
            <tr>
              <th class="col-no">No.</th>
              <th>Description &amp; SKU</th>
              <th class="col-qty">Qty.</th>
              <th class="col-unit">Unit Price</th>
              <th class="col-amt">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
        </table>
      </section>

      <section class="bottom-grid">
        <div>
          <div class="legal-card">
            <h2 class="section-kicker">Export &amp; Legal Information</h2>
            <ul class="legal-list">
              <li><strong>Exporter:</strong> HO KINH DOANH LONG MI SAI GON</li>
              <li><strong>Tax ID:</strong> 8525785592-001</li>
              <li><strong>Payment Method:</strong> ${escapeHtml(formatPaymentProvider(order.paymentProvider))}</li>
              <li><strong>Customs HS Code:</strong> 6704.19 &mdash; Synthetic Eyelash Extensions</li>
              <li><strong>Country of Origin:</strong> Vietnam</li>
            </ul>
          </div>

          <div class="notes-card">
            <h2 class="section-kicker" style="margin-bottom:4px;">Notes</h2>
            <div>${escapeHtml(noteText)}</div>
          </div>
        </div>

        <div>
          <div class="totals-box">
            <div class="tot-row">
              <span>SUBTOTAL</span>
              <strong>${formatUsd(order.subtotalCents)}</strong>
            </div>
            <div class="tot-row">
              <span>SHIPPING</span>
              <strong>${order.shippingCents === 0 ? 'FREE ($0.00)' : formatUsd(order.shippingCents)}</strong>
            </div>
            <div class="tot-row discount">
              <span>DISCOUNT</span>
              <strong>${order.discountCents > 0 ? `-${formatUsd(order.discountCents)}` : '$0.00'}</strong>
            </div>
            <div class="tot-grand">
              <span>TOTAL USD</span>
              <span class="amount">${formatUsd(order.totalCents)}</span>
            </div>
          </div>

          <div class="thankyou-signoff">
            <div class="thankyou-text">
              <p class="thankyou-script">Thank You</p>
              <div class="thankyou-cap">For Your Purchase</div>
            </div>
            ${
              qrSvg
                ? `<div class="invoice-qr-box">
                    <div class="invoice-qr-svg">${qrSvg}</div>
                    <span class="invoice-qr-label">Scan to Track</span>
                  </div>`
                : ''
            }
          </div>
        </div>
      </section>
    </main>

    <footer class="wave-footer">
      <svg class="footer-wave-svg" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,58 C340,4 740,104 1140,38 C1285,14 1380,22 1440,34 L1440,100 L0,100 Z" fill="#E4A3B5" opacity="0.9" />
        <path d="M0,72 C360,22 760,110 1160,48 C1295,28 1385,36 1440,48 L1440,100 L0,100 Z" fill="#8F3855" opacity="0.9" />
        <path d="M0,84 C380,38 780,114 1180,60 C1305,44 1390,52 1440,62 L1440,100 L0,100 Z" fill="#22201F" />
      </svg>
      <div class="footer-bar">
        <div class="footer-contacts">
          <span>+84 378 702 898</span>
          <span>&middot;</span>
          <span>support@phamilash.com</span>
          <span>&middot;</span>
          <span>phamilash.com</span>
        </div>
        <div class="footer-address">
          497/4 Pham Van Chieu St., Go Vap, Ho Chi Minh City, Vietnam
        </div>
      </div>
    </footer>
  </article>

  <script>
    window.addEventListener('load', function () {
      window.setTimeout(function () {
        window.focus();
        window.print();
      }, 280);
    });
  </script>
</body>
</html>`;
}

export async function openLuxuryPhamiLashInvoice(
  order: AdminOrder,
  onPopupBlocked?: () => void,
): Promise<void> {
  if (typeof window === 'undefined') return;
  const origin = window.location.origin;
  let qrSvg = '';
  try {
    const trackUrl = buildTrackOrderUrl(
      origin,
      order.orderNumber,
      order.customerEmail,
    );
    qrSvg = await generateQrSvgMarkup(trackUrl);
  } catch {
    qrSvg = '';
  }

  const html = buildLuxuryPhamiLashInvoiceHtml(order, origin, qrSvg);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'width=940,height=1100');

  if (!win) {
    URL.revokeObjectURL(blobUrl);
    onPopupBlocked?.();
    return;
  }

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 60_000);
}

/**
 * Opens a single print-ready window containing multiple Luxury Phami Lash Invoices
 * separated cleanly by CSS page breaks so staff can print 20–50 orders in one batch.
 */
export async function openBatchLuxuryInvoices(
  orders: AdminOrder[],
  onPopupBlocked?: () => void,
): Promise<void> {
  if (typeof window === 'undefined' || orders.length === 0) return;
  if (orders.length === 1) {
    await openLuxuryPhamiLashInvoice(orders[0], onPopupBlocked);
    return;
  }

  const origin = window.location.origin;
  const renderedDocs = await Promise.all(
    orders.map(async (order) => {
      let qrSvg = '';
      try {
        const trackUrl = buildTrackOrderUrl(origin, order.orderNumber, order.customerEmail);
        qrSvg = await generateQrSvgMarkup(trackUrl);
      } catch {
        qrSvg = '';
      }
      return buildLuxuryPhamiLashInvoiceHtml(order, origin, qrSvg);
    }),
  );

  // Extract head/styles from the first invoice and stitch every <article class="invoice-sheet"> together
  const firstDoc = renderedDocs[0];
  const headMatch = firstDoc.match(/<head>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch ? headMatch[1] : '';
  const sheetsHtml = renderedDocs
    .map((doc, idx) => {
      const artMatch = doc.match(/<article class="invoice-sheet">[\s\S]*?<\/article>/i);
      const sheet = artMatch ? artMatch[0] : '';
      return `<div class="batch-invoice-wrap${idx < renderedDocs.length - 1 ? ' batch-break' : ''}">${sheet}</div>`;
    })
    .join('\n');

  const batchHtml = `<!doctype html>
<html lang="en">
<head>
  ${headHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>Phami Lash Batch Invoices (${orders.length} orders)</title>`)}
  <style>
    .batch-toolbar {
      max-width: 820px;
      margin: 0 auto 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: #22201F;
      color: #FCF8F7;
      padding: 12px 18px;
      border-radius: 12px;
      font-size: 13px;
    }
    .batch-toolbar button {
      background: #8F3855;
      color: #fff;
      border: 0;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 600;
      cursor: pointer;
    }
    .batch-invoice-wrap { margin-bottom: 28px; }
    @media print {
      .batch-toolbar { display: none !important; }
      .batch-invoice-wrap { margin-bottom: 0; }
      .batch-break { page-break-after: always; break-after: page; }
    }
  </style>
</head>
<body>
  <div class="batch-toolbar">
    <span><strong>Phami Lash Batch Print</strong> &middot; ${orders.length} Luxury Invoices ready</span>
    <button type="button" onclick="window.print()">Print All (${orders.length})</button>
  </div>
  ${sheetsHtml}
  <script>
    window.addEventListener('load', function () {
      window.setTimeout(function () {
        window.focus();
        window.print();
      }, 360);
    });
  </script>
</body>
</html>`;

  const blob = new Blob([batchHtml], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'width=960,height=1100');

  if (!win) {
    URL.revokeObjectURL(blobUrl);
    onPopupBlocked?.();
    return;
  }

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 90_000);
}
