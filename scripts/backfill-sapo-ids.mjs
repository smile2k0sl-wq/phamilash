#!/usr/bin/env node
/**
 * Generates SQL batch to backfill exact `sapo_variant_id` from data-import/extracted/variants.json
 * into remote Cloudflare D1 `product_variants` (matching by `var-<woo_product_id>-<woo_variation_id>`
 * and slug fallback).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PRODS_PATH = path.join(ROOT, 'data-import', 'extracted', 'products.json');
const VARS_PATH = path.join(ROOT, 'data-import', 'extracted', 'variants.json');
const OUT_SQL = path.join(ROOT, 'data-import', 'backfill-sapo-ids.sql');

const products = JSON.parse(fs.readFileSync(PRODS_PATH, 'utf8'));
const variants = JSON.parse(fs.readFileSync(VARS_PATH, 'utf8'));

const prodBySlug = new Map();
for (const p of products) {
  if (p.slug && p.woo_product_id) {
    prodBySlug.set(String(p.slug).trim(), p.woo_product_id);
  }
}

const sqlLines = [];
const seenIds = new Set();

for (const v of variants) {
  const sapoVarId = String(v.sapo_variant_id || '').trim();
  if (!sapoVarId) continue;

  const wooProdId = prodBySlug.get(String(v.product_slug || '').trim());
  const wooVarId = v.woo_variation_id;
  if (!wooProdId || !wooVarId) continue;

  const d1VariantId = `var-${wooProdId}-${wooVarId}`;
  if (seenIds.has(d1VariantId)) continue;
  seenIds.add(d1VariantId);

  const safeSapoId = sapoVarId.replace(/'/g, "''");
  const safeId = d1VariantId.replace(/'/g, "''");
  sqlLines.push(
    `UPDATE product_variants SET sapo_variant_id = '${safeSapoId}' WHERE id = '${safeId}';`,
  );
}

fs.writeFileSync(OUT_SQL, sqlLines.join('\n') + '\n', 'utf8');
console.log(`Generated ${sqlLines.length} UPDATE statements -> ${OUT_SQL}`);
