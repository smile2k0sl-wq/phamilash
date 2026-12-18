#!/usr/bin/env node
/**
 * Generates an idempotent SQL script inserting a realistic 18-item wholesale sample order
 * (PHM-2026-MULTI-18) into Cloudflare D1 so the owner can preview multi-page Luxury Invoice printing.
 */
import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';

const ROOT = process.cwd();
const XLSX_PATH = path.join(ROOT, 'data-import', 'PHAMILASH-BANG-GIA-USD-DIEN-GIA.xlsx');
const OUT_SQL = path.join(ROOT, 'data-import', 'seed-multi-item-demo-order.sql');

const wb = XLSX.readFile(XLSX_PATH);
const ws = wb.Sheets['HOÀN THÀNH XONG GIÁ'];
const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

// Pick 18 distinct products across categories for a realistic salon bulk order
const picked = [];
const seenProd = new Set();
for (const r of rows) {
  const pid = Number(r['ID SP cha'] || 0);
  const vid = Number(r['ID phân loại'] || 0);
  const sapoSku = String(r['SKU gốc Sapo (Dev điền bổ sung)'] || '').trim();
  const sapoId = String(r['Sapo Variant ID (Khớp kho 100%)'] || '').trim();
  const title = String(r['Tên sản phẩm (EN hiển thị web)'] || '').trim();
  const opt = String(r['Phân loại (y như trên web)'] || 'Standard').trim();
  const saleVnd = Number(r['Giá KM hiện tại (VND)'] || 0);
  if (!pid || !vid || !sapoSku || !title || seenProd.has(pid)) continue;
  seenProd.add(pid);
  const retailUsdCents = Math.max(100, Math.round(saleVnd / 25400 / 0.5) * 50);
  const qty = (picked.length % 5) + 2; // 2 to 6 trays each
  picked.push({
    varId: `var-${pid}-${vid}`,
    sku: sapoSku,
    sapoId,
    title,
    opt: `${opt} · Sapo ID ${sapoId}`,
    qty,
    unitCents: retailUsdCents,
  });
  if (picked.length >= 18) break;
}

const subtotalCents = picked.reduce((s, it) => s + it.unitCents * it.qty, 0);
const discountCents = Math.round(subtotalCents * 0.15); // 12+ Salon Bulk 15% OFF
const shippingCents = 0; // Free Express over $150
const totalCents = subtotalCents - discountCents + shippingCents;
const now = new Date().toISOString();
const esc = (s) => String(s).replace(/'/g, "''");

const addrJson = JSON.stringify({
  line1: '1420 Brickell Bay Dr, Suite 305',
  city: 'Miami',
  state: 'FL',
  postalCode: '33131',
  country: 'United States',
  phone: '+1 (305) 555-0194',
});

const sql = [
  "DELETE FROM order_items WHERE order_id = 'ord-demo-multi-18';",
  "DELETE FROM orders WHERE id = 'ord-demo-multi-18';",
  `INSERT INTO orders (id, order_number, customer_email, customer_name, shipping_address_json, shipping_zone, order_note, display_currency, charged_currency, subtotal_cents, shipping_cents, discount_cents, total_cents, payment_provider, payment_intent_id, payment_status, fulfillment_status, sapo_order_id, tracking_number, created_at) VALUES ('ord-demo-multi-18', 'PHM-2026-MULTI-18', 'studio.miami@example.com', 'Sophia Martinez — Velvet Lash Studio', '${esc(addrJson)}', 'north_america', 'Wholesale restock order (18 SKUs) — Please pack fragile tweezers with bubble wrap & attach Commercial Invoice outside box.', 'USD', 'USD', ${subtotalCents}, ${shippingCents}, ${discountCents}, ${totalCents}, 'paypal', 'PAYPAL-DEMO-MULTI-18', 'paid', 'processing', NULL, 'DHL Express: 8472910455', '${now}');`,
];

picked.forEach((it, idx) => {
  sql.push(
    `INSERT INTO order_items (id, order_id, variant_id, sku, title_snapshot, variant_snapshot, quantity, unit_price_cents) VALUES ('oi-demo-multi-${idx + 1}', 'ord-demo-multi-18', '${esc(it.varId)}', '${esc(it.sku)}', '${esc(it.title)}', '${esc(it.opt)}', ${it.qty}, ${it.unitCents});`,
  );
});

fs.writeFileSync(OUT_SQL, sql.join('\n') + '\n', 'utf8');
console.log(
  JSON.stringify({
    orderNumber: 'PHM-2026-MULTI-18',
    itemCount: picked.length,
    subtotalUsd: (subtotalCents / 100).toFixed(2),
    discountUsd: (discountCents / 100).toFixed(2),
    totalUsd: (totalCents / 100).toFixed(2),
  }),
);
