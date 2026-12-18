#!/usr/bin/env node
/**
 * Phamilash Global E-Commerce — USD Pricing Review Sheet Generator
 *
 * Reads real exported product & variant JSON data from `data-import/extracted/`,
 * cross-checks image counts per product against the ZIP image index, converts
 * VND selling prices to clean retail USD prices using the project's USD/VND
 * exchange rate (`src/lib/data/countries.ts`), calculates ~40% compare-at USD
 * prices, and exports:
 *   1. `data-import/PHAMILASH-BANG-GIA-USD-REVIEW.xlsx`
 *      - Strictly matches the 19-column structure/headers/order of
 *        `data-import/HOÀN THÀNH SỬA GIÁ.xlsx`, plus 7 audit/catalog columns
 *        and a dedicated `Summary` sheet.
 *   2. `data-import/PHAMILASH-BANG-GIA-USD-REVIEW.csv` (UTF-8 with BOM)
 *
 * Read-only against local/remote D1 — never modifies database state.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DATA_IMPORT_DIR = path.join(ROOT_DIR, 'data-import');
const EXTRACTED_DIR = path.join(DATA_IMPORT_DIR, 'extracted');
const TEMPLATE_XLSX_PATH = path.join(DATA_IMPORT_DIR, 'HOÀN THÀNH SỬA GIÁ.xlsx');
const COUNTRIES_TS_PATH = path.join(ROOT_DIR, 'src', 'lib', 'data', 'countries.ts');

const PRODUCTS_JSON_PATH = path.join(EXTRACTED_DIR, 'products.json');
const VARIANTS_JSON_PATH = path.join(EXTRACTED_DIR, 'variants.json');
const IMAGE_INDEX_JSON_PATH = path.join(EXTRACTED_DIR, 'zip-image-index.json');
const EXCLUDED_CSV_PATH = path.join(EXTRACTED_DIR, 'EXCLUDED.csv');

const OUT_XLSX_PATH = path.join(DATA_IMPORT_DIR, 'PHAMILASH-BANG-GIA-USD-REVIEW.xlsx');
const OUT_CSV_PATH = path.join(DATA_IMPORT_DIR, 'PHAMILASH-BANG-GIA-USD-REVIEW.csv');

const TARGET_DISCOUNT = 0.4; // 40% compare-at discount -> compare_at = price_usd / 0.6
const MIN_RETAIL_USD = 1.0;

// Exact 19 headers from `HOÀN THÀNH SỬA GIÁ.xlsx` -> sheet `HOÀN THÀNH XONG GIÁ`
const TEMPLATE_HEADERS = [
  'Danh mục',
  'Tên sản phẩm',
  'Phân loại (y như trên web)',
  'Giá gốc hiện tại',
  'Giá KM hiện tại',
  '% giảm hiện tại',
  'GIÁ KM MỚI (nhập)',
  'GIÁ GỐC MỚI (tự tính)',
  '% giảm mới',
  'Còn hàng',
  'Nhóm phân loại',
  'Độ dày',
  'Số D / Fans',
  'Độ cong',
  'Chiều dài',
  'Loại / khác',
  'ID SP cha',
  'ID phân loại',
  'Kiểu',
];

// Additional international catalog & audit columns appended after the 19 template columns
const EXTRA_HEADERS = [
  'SKU',
  'Parent SKU',
  'Slug',
  'Tồn kho (SL)',
  'Số ảnh (ZIP)',
  'Ảnh chính',
  'Ghi chú / Cảnh báo',
];

const ALL_HEADERS = [...TEMPLATE_HEADERS, ...EXTRA_HEADERS];

function readJsonClean(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function readVndExchangeRate() {
  const fallback = 25400;
  if (!fs.existsSync(COUNTRIES_TS_PATH)) return fallback;
  const src = fs.readFileSync(COUNTRIES_TS_PATH, 'utf8');
  const match = src.match(/VND:\s*\{[^}]*rateFromUsd:\s*([\d.]+)/);
  if (!match) return fallback;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function countCsvDataRows(filePath) {
  if (!fs.existsSync(filePath)) return 0;
  const lines = fs
    .readFileSync(filePath, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  return Math.max(0, lines.length - 1);
}

/**
 * Round raw USD amount to clean retail USD increments ($0.50), with $1.00 floor.
 */
function roundRetailUsd(rawUsd) {
  if (!Number.isFinite(rawUsd) || rawUsd <= 0) return 0;
  const rounded = Math.round(rawUsd * 2) / 2;
  return Number(Math.max(MIN_RETAIL_USD, rounded).toFixed(2));
}

/**
 * Compute compare-at USD price targeting ~40% discount (`price_usd / 0.6`),
 * rounded to nearest $0.50 and strictly greater than `priceUsd`.
 */
function computeCompareAtUsd(priceUsd, discountRate = TARGET_DISCOUNT) {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return 0;
  const rawCompare = priceUsd / (1 - discountRate);
  let compareAt = Math.round(rawCompare * 2) / 2;
  if (compareAt <= priceUsd) {
    compareAt = priceUsd + 0.5;
  }
  return Number(compareAt.toFixed(2));
}

function formatAttributesLabel(variant) {
  if (variant.option_label && String(variant.option_label).trim()) {
    return String(variant.option_label).trim();
  }
  if (
    variant.attributes_raw &&
    typeof variant.attributes_raw === 'object' &&
    !Array.isArray(variant.attributes_raw)
  ) {
    const entries = Object.entries(variant.attributes_raw)
      .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
      .map(([k, val]) => `${k}: ${String(val).trim()}`);
    if (entries.length > 0) return entries.join(' | ');
  }
  return '';
}

function getOtherAttributes(variant) {
  if (
    !variant.attributes_raw ||
    typeof variant.attributes_raw !== 'object' ||
    Array.isArray(variant.attributes_raw)
  ) {
    return '';
  }
  const knownKeys = new Set([
    'do-cong',
    'do-day',
    'chieu-dai',
    'quy-cach-chieu-dai',
    'so-d',
    'so-fan',
  ]);
  const extras = Object.entries(variant.attributes_raw)
    .filter(([k, val]) => !knownKeys.has(k) && val !== null && val !== undefined && String(val).trim() !== '')
    .map(([, val]) => String(val).trim());
  return extras.join(' · ');
}

function safeStr(val) {
  if (val === null || val === undefined) return '';
  return String(val);
}

function safeNum(val) {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function csvEscape(value) {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function median(sortedNums) {
  if (sortedNums.length === 0) return 0;
  const mid = Math.floor(sortedNums.length / 2);
  return sortedNums.length % 2 === 0
    ? Number(((sortedNums[mid - 1] + sortedNums[mid]) / 2).toFixed(2))
    : Number(sortedNums[mid].toFixed(2));
}

function main() {
  const fxRate = readVndExchangeRate();
  console.log(`[prepare-pricing-sheet] FX rate from countries.ts: 1 USD = ${fxRate.toLocaleString('en-US')} VND`);

  // 1. Load template workbook to verify exact headers and borrow clean Vietnamese category breadcrumbs
  const tplByVarId = new Map();
  const tplByProdId = new Map();
  if (fs.existsSync(TEMPLATE_XLSX_PATH)) {
    const tplWb = XLSX.readFile(TEMPLATE_XLSX_PATH);
    const tplWs = tplWb.Sheets['HOÀN THÀNH XONG GIÁ'];
    if (tplWs) {
      const tplHeaderRow = XLSX.utils.sheet_to_json(tplWs, { header: 1, defval: '' })[0] || [];
      const headersMatch =
        TEMPLATE_HEADERS.length === tplHeaderRow.length &&
        TEMPLATE_HEADERS.every((h, idx) => h === tplHeaderRow[idx]);
      if (!headersMatch) {
        throw new Error(
          `Template header mismatch! Expected ${JSON.stringify(TEMPLATE_HEADERS)}, got ${JSON.stringify(tplHeaderRow)}`,
        );
      }
      const tplRows = XLSX.utils.sheet_to_json(tplWs, { defval: '' });
      for (const r of tplRows) {
        const varId = safeNum(r['ID phân loại']);
        const prodId = safeNum(r['ID SP cha']);
        if (varId > 0) tplByVarId.set(varId, r);
        if (prodId > 0 && !tplByProdId.has(prodId)) tplByProdId.set(prodId, r);
      }
      console.log(
        `[prepare-pricing-sheet] Verified 19 template headers from HOÀN THÀNH SỬA GIÁ.xlsx (${tplRows.length} template rows).`,
      );
    }
  }

  // 2. Load exported products, variants, and ZIP image index
  const products = readJsonClean(PRODUCTS_JSON_PATH);
  const variants = readJsonClean(VARIANTS_JSON_PATH);
  const zipImages = fs.existsSync(IMAGE_INDEX_JSON_PATH) ? readJsonClean(IMAGE_INDEX_JSON_PATH) : [];
  const excludedCount = countCsvDataRows(EXCLUDED_CSV_PATH);

  const productBySlug = new Map(products.map((p) => [p.slug, p]));
  const variantsBySlug = new Map();
  const skuUsageCount = new Map();

  for (const v of variants) {
    if (!variantsBySlug.has(v.product_slug)) variantsBySlug.set(v.product_slug, []);
    variantsBySlug.get(v.product_slug).push(v);
    const skuKey = safeStr(v.sku).trim();
    if (skuKey) {
      skuUsageCount.set(skuKey, (skuUsageCount.get(skuKey) || 0) + 1);
    }
  }

  const imagesBySlug = new Map();
  for (const imgPath of zipImages) {
    const parts = safeStr(imgPath).split('/');
    if (parts[0] === 'images' && parts.length >= 3) {
      const slug = parts[1];
      if (!imagesBySlug.has(slug)) imagesBySlug.set(slug, []);
      imagesBySlug.get(slug).push(imgPath);
    }
  }
  for (const list of imagesBySlug.values()) {
    list.sort();
  }

  // 3. Build unified pricing rows
  const dataRows = [];
  const csvRows = [ALL_HEADERS];

  let missingVndCount = 0;
  let flooredMinUsdCount = 0;
  let zeroZipImgVariants = 0;
  let outOfStockCount = 0;
  let dupSkuVariants = 0;

  const usdPrices = [];
  const compareAtPrices = [];
  const vndPrices = [];
  const discountPercents = [];
  const categoryStats = new Map();
  const missingPriceAnomalies = [];

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    const prod = productBySlug.get(v.product_slug);
    if (!prod) continue;

    const tplRow = tplByVarId.get(safeNum(v.woo_variation_id)) || tplByProdId.get(safeNum(prod.woo_product_id));
    const prodVariants = variantsBySlug.get(prod.slug) || [];
    const zipImgs = imagesBySlug.get(prod.slug) || [];
    const mainImg = zipImgs[0] || (Array.isArray(prod.images) && prod.images[0]) || '';

    const priceVndOriginal = safeNum(v.price_vnd);
    const saleVndCurrent = safeNum(v.sale_price_vnd);
    const effectiveVnd = saleVndCurrent > 0 ? saleVndCurrent : priceVndOriginal;

    const currentDiscountRatio =
      priceVndOriginal > 0 && saleVndCurrent > 0 && saleVndCurrent <= priceVndOriginal
        ? Number((1 - saleVndCurrent / priceVndOriginal).toFixed(4))
        : 0;

    const rawUsd = effectiveVnd > 0 ? effectiveVnd / fxRate : 0;
    const priceUsd = roundRetailUsd(rawUsd);
    const compareAtUsd = computeCompareAtUsd(priceUsd, TARGET_DISCOUNT);
    const newDiscountRatio =
      compareAtUsd > 0 && priceUsd > 0 ? Number((1 - priceUsd / compareAtUsd).toFixed(4)) : 0;

    const isSimple =
      safeNum(v.woo_variation_id) === safeNum(prod.woo_product_id) ||
      (prodVariants.length === 1 && !formatAttributesLabel(v));

    const flags = [];
    if (effectiveVnd <= 0) {
      missingVndCount++;
      flags.push('MISSING_VND_PRICE');
      missingPriceAnomalies.push({
        slug: prod.slug,
        sku: safeStr(v.sku),
        title: safeStr(prod.title_vi),
        varId: safeNum(v.woo_variation_id),
        reason: 'Missing or 0 VND price',
      });
    } else {
      vndPrices.push(effectiveVnd);
      usdPrices.push(priceUsd);
      compareAtPrices.push(compareAtUsd);
      discountPercents.push(Math.round(newDiscountRatio * 100));
      if (rawUsd < MIN_RETAIL_USD) {
        flooredMinUsdCount++;
        flags.push(`MIN_USD_FLOOR ($${rawUsd.toFixed(2)} -> $${priceUsd.toFixed(2)})`);
      }
    }

    if (zipImgs.length === 0) {
      zeroZipImgVariants++;
      flags.push('NO_ZIP_IMAGES');
    }

    const skuStr = safeStr(v.sku).trim();
    if (skuStr && (skuUsageCount.get(skuStr) || 0) > 1) {
      dupSkuVariants++;
      flags.push('SHARED_PARENT_SKU');
    }

    const inStock = safeStr(v.stock_status).toLowerCase() === 'instock';
    if (!inStock) {
      outOfStockCount++;
    }

    const categoryLabel =
      (tplRow && safeStr(tplRow['Danh mục']).trim()) ||
      (Array.isArray(prod.woo_categories) && prod.woo_categories.length > 0
        ? `${safeStr(prod.category_slug)} (${prod.woo_categories.join(' > ')})`
        : safeStr(prod.category_slug));

    const optionLabel =
      (tplRow && safeStr(tplRow['Phân loại (y như trên web)']).trim()) ||
      formatAttributesLabel(v) ||
      (isSimple ? '—' : safeStr(v.sku));

    const groupAttr =
      (tplRow && safeStr(tplRow['Nhóm phân loại']).trim()) ||
      (safeStr(v.option_label).split('·')[0] || '').trim();

    const thicknessVal = safeStr(v.thickness).trim() || (tplRow ? safeStr(tplRow['Độ dày']).trim() : '');
    const dimensionVal = safeStr(v.dimension).trim() || (tplRow ? safeStr(tplRow['Số D / Fans']).trim() : '');
    const curlVal = safeStr(v.curl).trim() || (tplRow ? safeStr(tplRow['Độ cong']).trim() : '');
    const lengthVal = safeStr(v.length).trim() || (tplRow ? safeStr(tplRow['Chiều dài']).trim() : '');
    const otherVal = (tplRow ? safeStr(tplRow['Loại / khác']).trim() : '') || getOtherAttributes(v);

    const rowObj = {
      categoryLabel,
      title: safeStr(prod.title_vi).trim() || safeStr(prod.title_en).trim(),
      optionLabel,
      priceVndOriginal,
      saleVndCurrent,
      currentDiscountRatio,
      priceUsd,
      compareAtUsd,
      newDiscountRatio,
      stockLabel: inStock ? 'Còn' : 'Hết',
      groupAttr,
      thicknessVal,
      dimensionVal,
      curlVal,
      lengthVal,
      otherVal,
      parentId: safeNum(prod.woo_product_id),
      variationId: safeNum(v.woo_variation_id),
      typeLabel: isSimple ? 'Đơn' : 'Phân loại',
      sku: skuStr,
      parentSku: safeStr(prod.parent_sku).trim(),
      slug: safeStr(prod.slug).trim(),
      stockQty: safeNum(v.stock_quantity),
      imageCount: zipImgs.length,
      mainImg: safeStr(mainImg),
      notes: flags.join('; '),
    };

    dataRows.push(rowObj);

    csvRows.push([
      rowObj.categoryLabel,
      rowObj.title,
      rowObj.optionLabel,
      rowObj.priceVndOriginal,
      rowObj.saleVndCurrent,
      `${Math.round(rowObj.currentDiscountRatio * 100)}%`,
      rowObj.priceUsd.toFixed(2),
      rowObj.compareAtUsd.toFixed(2),
      `${Math.round(rowObj.newDiscountRatio * 100)}%`,
      rowObj.stockLabel,
      rowObj.groupAttr,
      rowObj.thicknessVal,
      rowObj.dimensionVal,
      rowObj.curlVal,
      rowObj.lengthVal,
      rowObj.otherVal,
      rowObj.parentId,
      rowObj.variationId,
      rowObj.typeLabel,
      rowObj.sku,
      rowObj.parentSku,
      rowObj.slug,
      rowObj.stockQty,
      rowObj.imageCount,
      rowObj.mainImg,
      rowObj.notes,
    ]);

    // Track per-category metrics
    const catKey = safeStr(prod.category_slug) || 'uncategorized';
    if (!categoryStats.has(catKey)) {
      categoryStats.set(catKey, {
        categorySlug: catKey,
        productSlugs: new Set(),
        variantCount: 0,
        imageCount: 0,
        minUsd: Infinity,
        maxUsd: 0,
      });
    }
    const cs = categoryStats.get(catKey);
    if (!cs.productSlugs.has(prod.slug)) {
      cs.productSlugs.add(prod.slug);
      cs.imageCount += zipImgs.length;
    }
    cs.variantCount++;
    if (priceUsd > 0) {
      if (priceUsd < cs.minUsd) cs.minUsd = priceUsd;
      if (priceUsd > cs.maxUsd) cs.maxUsd = priceUsd;
    }
  }

  // Products with 0 variants in variants.json
  const productsWithoutVariants = products.filter((p) => !variantsBySlug.has(p.slug));
  const uniqueDupSkus = [...skuUsageCount.entries()].filter(([, count]) => count > 1).length;

  // 4. Build Workbook (`PHAMILASH-BANG-GIA-USD-REVIEW.xlsx`)
  const wb = XLSX.utils.book_new();

  // Sheet 1: HUONG_DAN (matches template tab 1, updated for USD review)
  const huongDanAoa = [
    ['HƯỚNG DẪN REVIEW BẢNG GIÁ USD – PHAMILASH GLOBAL'],
    [`Dữ liệu sản phẩm xuất từ phamilash_export_2026-12-18.zip. Tỷ giá chuẩn dự án: 1 USD = ${fxRate.toLocaleString('en-US')} VND (src/lib/data/countries.ts).`],
    [''],
    ['1. Mở tab "HOÀN THÀNH XONG GIÁ" — giữ nguyên 100% thứ tự 19 cột quen thuộc (A–S) + thêm 7 cột kiểm tra (T–Z: SKU, Slug, tồn kho, số ảnh ZIP, cảnh báo).'],
    ['2. Cột D–E giữ nguyên giá VND gốc & giá KM VND hiện tại để đối chiếu nhanh.'],
    ['3. Cột G "GIÁ KM MỚI (nhập)" là GIÁ BÁN USD đề xuất (đã quy đổi từ VND và làm tròn đẹp theo bước $0.50, tối thiểu $1.00). Chủ shop chỉ cần sửa trực tiếp cột G nếu muốn chỉnh giá bán USD.'],
    ['4. Cột H "GIÁ GỐC MỚI (tự tính)" là Compare-At Price USD (giá gạch) tự tính theo công thức = ROUND((G / (1 - CAI_DAT!$B$3)) * 2, 0) / 2 (~40% giảm giá).'],
    ['5. Muốn đổi mức % giảm giá mặc định (đang là 40%): sửa ô B3 ở tab CAI_DAT.'],
    ['6. Xem tab "Summary" để kiểm tra tổng số sản phẩm, biến thể, khoảng giá USD, thống kê theo danh mục và các cảnh báo cần rà soát trước khi nhập D1.'],
    ['7. File này CHỈ để rà soát giá — chưa ghi đè database D1 local hay production.'],
  ];
  const wsHuongDan = XLSX.utils.aoa_to_sheet(huongDanAoa);
  wsHuongDan['!cols'] = [{ wch: 115 }];
  XLSX.utils.book_append_sheet(wb, wsHuongDan, 'HUONG_DAN');

  // Sheet 2: HOÀN THÀNH XONG GIÁ (exact 19 template columns + 7 audit columns)
  const wsMain = XLSX.utils.aoa_to_sheet([ALL_HEADERS]);
  for (let idx = 0; idx < dataRows.length; idx++) {
    const r = dataRows[idx];
    const excelRow = idx + 2; // 1-indexed, row 1 is header

    const setCell = (colIdx, cellObj) => {
      const ref = XLSX.utils.encode_cell({ r: excelRow - 1, c: colIdx });
      wsMain[ref] = cellObj;
    };

    setCell(0, { t: 's', v: r.categoryLabel });
    setCell(1, { t: 's', v: r.title });
    setCell(2, { t: 's', v: r.optionLabel });
    setCell(3, { t: 'n', v: r.priceVndOriginal, z: '#,##0' });
    setCell(4, { t: 'n', v: r.saleVndCurrent, z: '#,##0' });
    setCell(5, {
      t: 'n',
      v: r.currentDiscountRatio,
      f: `IF(AND(ISNUMBER(E${excelRow}),D${excelRow}>0),1-E${excelRow}/D${excelRow},0)`,
      z: '0%',
    });
    setCell(6, { t: 'n', v: r.priceUsd, z: '$#,##0.00' });
    setCell(7, {
      t: 'n',
      v: r.compareAtUsd,
      f: `IF(AND(ISNUMBER(G${excelRow}),G${excelRow}>0),MAX(G${excelRow}+0.5,ROUND((G${excelRow}/(1-CAI_DAT!$B$3))*2,0)/2),0)`,
      z: '$#,##0.00',
    });
    setCell(8, {
      t: 'n',
      v: r.newDiscountRatio,
      f: `IF(AND(ISNUMBER(G${excelRow}),ISNUMBER(H${excelRow}),H${excelRow}>0),1-G${excelRow}/H${excelRow},0)`,
      z: '0%',
    });
    setCell(9, { t: 's', v: r.stockLabel });
    setCell(10, { t: 's', v: r.groupAttr });
    setCell(11, { t: 's', v: r.thicknessVal });
    setCell(12, { t: 's', v: r.dimensionVal });
    setCell(13, { t: 's', v: r.curlVal });
    setCell(14, { t: 's', v: r.lengthVal });
    setCell(15, { t: 's', v: r.otherVal });
    setCell(16, { t: 'n', v: r.parentId, z: '0' });
    setCell(17, { t: 'n', v: r.variationId, z: '0' });
    setCell(18, { t: 's', v: r.typeLabel });
    setCell(19, { t: 's', v: r.sku });
    setCell(20, { t: 's', v: r.parentSku });
    setCell(21, { t: 's', v: r.slug });
    setCell(22, { t: 'n', v: r.stockQty, z: '#,##0' });
    setCell(23, { t: 'n', v: r.imageCount, z: '#,##0' });
    setCell(24, { t: 's', v: r.mainImg });
    setCell(25, { t: 's', v: r.notes });
  }

  wsMain['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: dataRows.length, c: ALL_HEADERS.length - 1 },
  });
  wsMain['!cols'] = [
    { wch: 34 }, // A Danh mục
    { wch: 48 }, // B Tên sản phẩm
    { wch: 30 }, // C Phân loại
    { wch: 15 }, // D Giá gốc VND
    { wch: 15 }, // E Giá KM VND
    { wch: 12 }, // F % giảm hiện tại
    { wch: 16 }, // G GIÁ KM MỚI USD
    { wch: 18 }, // H GIÁ GỐC MỚI USD
    { wch: 12 }, // I % giảm mới
    { wch: 10 }, // J Còn hàng
    { wch: 20 }, // K Nhóm phân loại
    { wch: 10 }, // L Độ dày
    { wch: 12 }, // M Số D / Fans
    { wch: 14 }, // N Độ cong
    { wch: 16 }, // O Chiều dài
    { wch: 22 }, // P Loại / khác
    { wch: 10 }, // Q ID SP cha
    { wch: 12 }, // R ID phân loại
    { wch: 11 }, // S Kiểu
    { wch: 18 }, // T SKU
    { wch: 14 }, // U Parent SKU
    { wch: 36 }, // V Slug
    { wch: 12 }, // W Tồn kho
    { wch: 12 }, // X Số ảnh ZIP
    { wch: 46 }, // Y Ảnh chính
    { wch: 36 }, // Z Ghi chú / Cảnh báo
  ];
  wsMain['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: dataRows.length, c: ALL_HEADERS.length - 1 },
    }),
  };
  XLSX.utils.book_append_sheet(wb, wsMain, 'HOÀN THÀNH XONG GIÁ');

  // Sheet 3: CAI_DAT (matches template tab 3, updated to 40% discount + FX rate)
  const caiDatAoa = [
    ['CÀI ĐẶT', ''],
    ['', ''],
    ['% giảm mặc định toàn site (Compare-At USD)', TARGET_DISCOUNT],
    ['Tỷ giá quy đổi VND / 1 USD (src/lib/data/countries.ts)', fxRate],
    ['Giá bán USD tối thiểu (floor)', MIN_RETAIL_USD],
    ['Bước làm tròn giá USD', 0.5],
    [
      'Công thức: Giá gốc USD = ROUND((Giá bán USD / (1 - B3)) * 2, 0) / 2. Mặc định 40%: bán $3.00 -> giá gốc $5.00; bán $4.50 -> giá gốc $7.50.',
      '',
    ],
  ];
  const wsCaiDat = XLSX.utils.aoa_to_sheet(caiDatAoa);
  wsCaiDat['B3'].z = '0%';
  wsCaiDat['B4'].z = '#,##0';
  wsCaiDat['B5'].z = '$#,##0.00';
  wsCaiDat['B6'].z = '$#,##0.00';
  wsCaiDat['!cols'] = [{ wch: 62 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsCaiDat, 'CAI_DAT');

  // Sheet 4: Summary
  const sortedUsd = [...usdPrices].sort((a, b) => a - b);
  const sortedCompare = [...compareAtPrices].sort((a, b) => a - b);
  const sortedVnd = [...vndPrices].sort((a, b) => a - b);
  const avgUsd =
    sortedUsd.length > 0
      ? Number((sortedUsd.reduce((sum, x) => sum + x, 0) / sortedUsd.length).toFixed(2))
      : 0;
  const avgDiscountPct =
    discountPercents.length > 0
      ? Number((discountPercents.reduce((sum, x) => sum + x, 0) / discountPercents.length).toFixed(1))
      : 0;

  const summaryAoa = [
    ['PHAMILASH GLOBAL — USD PRICING REVIEW SUMMARY', ''],
    ['Generated At (UTC)', new Date().toISOString()],
    ['Source Export Archive', 'data-import/phamilash_export_2026-12-18.zip'],
    ['Template Reference', 'data-import/HOÀN THÀNH SỬA GIÁ.xlsx'],
    ['', ''],
    ['1. CATALOG & PRICING OVERVIEW', 'Value'],
    ['Total Products (products.json)', products.length],
    ['Total Variants Exported (variants.json)', dataRows.length],
    ['Total WebP Images Indexed in ZIP', zipImages.length],
    ['Excluded Restricted Products (EXCLUDED.csv)', excludedCount],
    ['FX Rate Used (VND per 1 USD — countries.ts)', fxRate],
    ['USD Retail Rounding Rule', 'Nearest $0.50 (Minimum $1.00)'],
    ['Target Compare-At Discount', '40% (price_usd / 0.6 rounded to nearest $0.50)'],
    ['Actual Average Displayed Discount (%)', `${avgDiscountPct}%`],
    ['Min Effective VND Price', sortedVnd[0] ?? 0],
    ['Max Effective VND Price', sortedVnd[sortedVnd.length - 1] ?? 0],
    ['Min Retail USD Price', sortedUsd[0] ?? 0],
    ['Median Retail USD Price', median(sortedUsd)],
    ['Average Retail USD Price', avgUsd],
    ['Max Retail USD Price', sortedUsd[sortedUsd.length - 1] ?? 0],
    ['Min Compare-At USD Price', sortedCompare[0] ?? 0],
    ['Max Compare-At USD Price', sortedCompare[sortedCompare.length - 1] ?? 0],
    ['', ''],
    ['2. OWNER REVIEW FLAGS & ANOMALIES', 'Count'],
    ['Variants with Missing / 0 VND Price', missingVndCount],
    ['Products with 0 Variants in variants.json', productsWithoutVariants.length],
    ['Variants with 0 ZIP Images', zeroZipImgVariants],
    ['Variants Floored to $1.00 Minimum (< 25,400 VND)', flooredMinUsdCount],
    ['Shared Parent SKUs Across Multiple Variants (unique SKUs)', uniqueDupSkus],
    ['Total Variant Rows Sharing a Parent SKU', dupSkuVariants],
    ['Variants Currently Out of Stock (Hết)', outOfStockCount],
    ['', ''],
    ['3. CATEGORY BREAKDOWN', 'Products', 'Variants', 'ZIP Images', 'Min USD', 'Max USD'],
  ];

  for (const cs of [...categoryStats.values()].sort((a, b) => b.variantCount - a.variantCount)) {
    summaryAoa.push([
      cs.categorySlug,
      cs.productSlugs.size,
      cs.variantCount,
      cs.imageCount,
      Number.isFinite(cs.minUsd) ? cs.minUsd : 0,
      cs.maxUsd,
    ]);
  }

  summaryAoa.push(['', '']);
  summaryAoa.push(['4. FLAGGED PRODUCTS WITH 0 VARIANTS (NEEDS OWNER DECISION)', 'Woo ID', 'Parent SKU', 'Category', 'Title', 'Note']);
  if (productsWithoutVariants.length === 0) {
    summaryAoa.push(['None', '', '', '', '', '']);
  } else {
    for (const p of productsWithoutVariants) {
      summaryAoa.push([
        safeStr(p.slug),
        safeNum(p.woo_product_id),
        safeStr(p.parent_sku),
        safeStr(p.category_slug),
        safeStr(p.title_vi),
        '0 variants in variants.json — verify if chemical/liquid product should be excluded',
      ]);
    }
  }

  if (missingPriceAnomalies.length > 0) {
    summaryAoa.push(['', '']);
    summaryAoa.push(['5. FLAGGED VARIANTS WITH MISSING / 0 VND PRICE', 'Variation ID', 'SKU', 'Slug', 'Title', 'Reason']);
    for (const a of missingPriceAnomalies) {
      summaryAoa.push([a.slug, a.varId, a.sku, a.slug, a.title, a.reason]);
    }
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);
  wsSummary['!cols'] = [
    { wch: 52 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
    { wch: 44 },
    { wch: 54 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // 5. Write XLSX and CSV (UTF-8 with BOM)
  XLSX.writeFile(wb, OUT_XLSX_PATH);
  const csvContent = '\uFEFF' + csvRows.map((row) => row.map(csvEscape).join(',')).join('\r\n') + '\r\n';
  fs.writeFileSync(OUT_CSV_PATH, csvContent, 'utf8');

  console.log(`[prepare-pricing-sheet] Wrote XLSX: ${OUT_XLSX_PATH}`);
  console.log(`[prepare-pricing-sheet] Wrote CSV:  ${OUT_CSV_PATH}`);
  console.log(
    `[prepare-pricing-sheet] Done: ${products.length} products, ${dataRows.length} variants, ${zipImages.length} zip images, ${missingVndCount} missing VND prices, ${productsWithoutVariants.length} products without variants.`,
  );
}

main();
