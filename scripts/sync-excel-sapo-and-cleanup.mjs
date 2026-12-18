#!/usr/bin/env node
/**
 * Syncs completed `SKU gốc Sapo` from data-import/PHAMILASH-BANG-GIA-USD-REVIEW.xlsx
 * into remote Cloudflare D1 `product_variants.sapo_sku` AND removes discontinued Product ID 909.
 */
import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';

const ROOT = process.cwd();
const XLSX_PATH = path.join(ROOT, 'data-import', 'PHAMILASH-BANG-GIA-USD-REVIEW.xlsx');
const OUT_SQL = path.join(ROOT, 'data-import', 'sync-sapo-skus-and-delete-909.sql');

const wb = XLSX.readFile(XLSX_PATH);
const ws = wb.Sheets['HOÀN THÀNH XONG GIÁ'];
const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

const keys = Object.keys(rows[0] || {});
const sapoSkuKey = keys.find((k) => k.toLowerCase().includes('sku gốc sapo'));
const sapoIdKey = keys.find((k) => k.toLowerCase().includes('sapo variant id'));
if (!sapoSkuKey) throw new Error('Missing SKU gốc Sapo column in Excel.');

const sql = [
  '-- Remove discontinued Product ID 909 (Nhíp gắp mi Classic cho học viên)',
  "DELETE FROM product_variants WHERE product_id = 'prod-909';",
  "DELETE FROM reviews WHERE product_id = 'prod-909';",
  "DELETE FROM products WHERE id = 'prod-909';",
];

let updatedCount = 0;
let skipped909 = 0;
let emptySku = 0;

for (const r of rows) {
  const pid = Number(r['ID SP cha'] || 0);
  const vid = Number(r['ID phân loại'] || 0);
  if (pid === 909) {
    skipped909++;
    continue;
  }
  const sapoSku = String(r[sapoSkuKey] || '').trim();
  const sapoId = sapoIdKey ? String(r[sapoIdKey] || '').trim() : '';
  if (!pid || !vid) continue;
  if (!sapoSku) {
    emptySku++;
    continue;
  }
  const d1VarId = `var-${pid}-${vid}`;
  const esc = (s) => s.replace(/'/g, "''");
  if (sapoId) {
    sql.push(
      `UPDATE product_variants SET sapo_sku = '${esc(sapoSku)}', sapo_variant_id = '${esc(sapoId)}' WHERE id = '${esc(d1VarId)}';`,
    );
  } else {
    sql.push(
      `UPDATE product_variants SET sapo_sku = '${esc(sapoSku)}' WHERE id = '${esc(d1VarId)}';`,
    );
  }
  updatedCount++;
}

fs.writeFileSync(OUT_SQL, sql.join('\n') + '\n', 'utf8');
console.log(
  JSON.stringify({
    totalExcelRows: rows.length,
    updatedSapoSkus: updatedCount,
    removedProd909Rows: skipped909,
    emptySkuRemaining: emptySku,
    sqlFile: OUT_SQL,
  }),
);
