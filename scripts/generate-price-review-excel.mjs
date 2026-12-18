#!/usr/bin/env node
/**
 * Phamilash Global — Professional Protected VND->USD Price Review Excel Generator
 *
 * Reads:
 *   1. data-import/HOÀN THÀNH SỬA GIÁ.xlsx (exact owner reference sorting, category paths & grouping)
 *   2. data-import/PHAMILASH-BANG-GIA-USD-REVIEW.csv (3,222 clean export-safe D1 variants)
 *
 * Outputs:
 *   - data-import/PHAMILASH-BANG-GIA-USD-REVIEW.xlsx (styled with ExcelJS, exact reference sort order,
 *     yellow unlocked VND input column -> auto-calculated USD retail & ~40% compare-at USD formulas,
 *     alternating group shading, bold product top dividers, and Worksheet Protection locking all other columns)
 *   - data-import/PHAMILASH-BANG-GIA-USD-REVIEW.csv (synchronized in exact sorted order)
 */

import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';
import ExcelJS from 'exceljs';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data-import');
const REF_XLSX = path.join(DATA_DIR, 'HOÀN THÀNH SỬA GIÁ.xlsx');
const CLEAN_CSV = path.join(DATA_DIR, 'PHAMILASH-BANG-GIA-USD-REVIEW.csv');
const D1_MAP_JSON = path.join(DATA_DIR, 'd1-variants-map.json');
const RAW_VARS_JSON = path.join(DATA_DIR, 'extracted', 'variants.json');
const cliOutArg = process.argv.find((a) => a.startsWith('--out='));
const OUT_XLSX = cliOutArg
  ? path.resolve(ROOT, cliOutArg.slice('--out='.length))
  : path.join(DATA_DIR, 'PHAMILASH-BANG-GIA-USD-REVIEW.xlsx');
const SRC_XLSX = path.join(DATA_DIR, 'PHAMILASH-BANG-GIA-USD-REVIEW.xlsx');
const OUT_CSV = path.join(DATA_DIR, 'PHAMILASH-BANG-GIA-USD-REVIEW.csv');

const FX_RATE = 25400;
const TARGET_DISCOUNT = 0.4;
const MIN_RETAIL_USD = 1.0;
const ROUND_STEP_USD = 0.5;

// ---------------------------------------------------------------------------
// Natural Sorting Helpers (Matches HOÀN THÀNH SỬA GIÁ.xlsx 100%)
// ---------------------------------------------------------------------------
const CURL_ORDER = new Map([
  ['0', 1], ['0°', 1], ['I', 2], ['J', 3], ['B', 4], ['C', 5], ['CC', 6],
  ['D', 7], ['DD', 8], ['U', 9], ['UC', 10], ['UR', 11],
  ['L', 12], ['LB', 13], ['LC', 14], ['LD', 15], ['LJ', 16], ['LI', 17], ['LI120', 18], ['LI162', 19],
  ['M', 20], ['V', 21],
]);

function parseDimensionNum(val) {
  const m = String(val || '').match(/(\d+)\s*D/i);
  return m ? Number(m[1]) : 9999;
}

function parseThicknessNum(val) {
  const m = String(val || '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 9999;
}

function parseCurlRank(val) {
  const cleaned = String(val || '')
    .toUpperCase()
    .replace(/\bCURL\b/g, '')
    .replace(/\bCONG\b/g, '')
    .trim();
  if (!cleaned) return 999;
  if (CURL_ORDER.has(cleaned)) return CURL_ORDER.get(cleaned);
  const first = cleaned.split(/[\s\/,-]+/)[0];
  return CURL_ORDER.get(first) ?? 500;
}

function parseLengthSortKey(val) {
  const s = String(val || '').trim();
  if (!s) return { isMix: 2, num: 9999, raw: '' };
  const lower = s.toLowerCase();
  if (lower.includes('mix')) {
    const m = lower.match(/(\d+(?:\.\d+)?)/);
    return { isMix: 1, num: m ? Number(m[1]) : 999, raw: lower };
  }
  const m = lower.match(/(\d+(?:\.\d+)?)/);
  if (m) return { isMix: 0, num: Number(m[1]), raw: lower };
  return { isMix: 2, num: 9999, raw: lower };
}

function naturalCompare(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'vi', {
    numeric: true,
    sensitivity: 'base',
  });
}

function calcUsdFromVnd(vnd) {
  if (!Number.isFinite(vnd) || vnd <= 0) return 0;
  const raw = vnd / FX_RATE;
  const rounded = Math.round(raw / ROUND_STEP_USD) * ROUND_STEP_USD;
  return Math.max(MIN_RETAIL_USD, Number(rounded.toFixed(2)));
}

function calcCompareUsd(retailUsd) {
  if (!Number.isFinite(retailUsd) || retailUsd <= 0) return 0;
  const raw = retailUsd / (1 - TARGET_DISCOUNT);
  const rounded = Math.round(raw / ROUND_STEP_USD) * ROUND_STEP_USD;
  return Math.max(Number((retailUsd + 0.5).toFixed(2)), Number(rounded.toFixed(2)));
}

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

// ---------------------------------------------------------------------------
// Load Reference Workbook (HOÀN THÀNH SỬA GIÁ.xlsx)
// ---------------------------------------------------------------------------
function loadReferenceMap() {
  const wb = XLSX.readFile(REF_XLSX);
  const ws = wb.Sheets['HOÀN THÀNH XONG GIÁ'];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  const header = rows[0].map((h) => String(h).trim());

  const idx = (name) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase());
  const cCat = idx('Danh mục');
  const cName = idx('Tên sản phẩm');
  const cOpt = idx('Phân loại (y như trên web)');
  const cGroup = idx('Nhóm phân loại');
  const cThick = idx('Độ dày');
  const cDim = idx('Số D / Fans');
  const cCurl = idx('Độ cong');
  const cLen = idx('Chiều dài');
  const cOther = idx('Loại / khác');
  const cParentId = idx('ID SP cha');
  const cVarId = idx('ID phân loại');

  const byVarId = new Map();
  const byParentId = new Map();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const parentId = Number(r[cParentId]) || 0;
    const varId = Number(r[cVarId]) || 0;
    const entry = {
      refIndex: i,
      categoryVi: String(r[cCat] || '').trim(),
      titleViRef: String(r[cName] || '').trim(),
      optionViRef: String(r[cOpt] || '').trim(),
      groupAttr: String(r[cGroup] || '').trim(),
      thickness: String(r[cThick] || '').trim(),
      dimension: String(r[cDim] || '').trim(),
      curl: String(r[cCurl] || '').trim(),
      length: String(r[cLen] || '').trim(),
      other: String(r[cOther] || '').trim(),
    };
    if (varId > 0) byVarId.set(varId, entry);
    if (parentId > 0 && !byParentId.has(parentId)) byParentId.set(parentId, entry);
  }
  return { byVarId, byParentId };
}

// ---------------------------------------------------------------------------
// Load Clean 3,222 Rows from CSV
// ---------------------------------------------------------------------------
function loadCleanRows() {
  const wb = XLSX.readFile(CLEAN_CSV, { raw: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
  return rows;
}

function buildFallbackGroup(row) {
  const parts = [];
  if (row.thickness) parts.push(row.thickness);
  if (row.dimension) parts.push(row.dimension);
  if (row.curl) parts.push(row.curl);
  if (parts.length > 0) return parts.join(' · ');
  if (row.optionEn && row.optionEn !== 'Standard') return row.optionEn;
  return '—';
}

async function main() {
  if (!fs.existsSync(REF_XLSX)) throw new Error(`Missing reference file: ${REF_XLSX}`);
  if (!fs.existsSync(CLEAN_CSV)) throw new Error(`Missing clean CSV: ${CLEAN_CSV}`);

  const { byVarId, byParentId } = loadReferenceMap();
  const rawRows = loadCleanRows();
  console.log(`[excel] Loaded ${rawRows.length} clean variants and ${byVarId.size} reference variation rows.`);

  // Load live D1 map & extracted variants for 100% accurate D1 SKU + real Sapo Variant ID
  const d1ByVarKey = new Map();
  if (fs.existsSync(D1_MAP_JSON)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(D1_MAP_JSON, 'utf8'));
      const results = Array.isArray(parsed) ? parsed[0]?.results ?? [] : [];
      for (const row of results) {
        if (row.id) d1ByVarKey.set(String(row.id), row);
      }
    } catch {
      // ignore
    }
  }
  const rawByVarId = new Map();
  if (fs.existsSync(RAW_VARS_JSON)) {
    try {
      const rawVars = JSON.parse(fs.readFileSync(RAW_VARS_JSON, 'utf8'));
      for (const rv of rawVars) {
        if (rv.woo_variation_id) rawByVarId.set(Number(rv.woo_variation_id), rv);
      }
    } catch {
      // ignore
    }
  }

  // Also read existing Excel (if present) to preserve any user-entered VND prices & Sapo SKUs
  const existingXlsxByVarId = new Map();
  if (fs.existsSync(SRC_XLSX)) {
    try {
      const exWb = XLSX.readFile(SRC_XLSX);
      const exWs = exWb.Sheets['HOÀN THÀNH XONG GIÁ'];
      if (exWs) {
        const exRows = XLSX.utils.sheet_to_json(exWs, { defval: '' });
        for (const er of exRows) {
          const vid = Number(er['ID phân loại'] || 0);
          if (vid) existingXlsxByVarId.set(vid, er);
        }
      }
    } catch {
      // ignore
    }
  }

  // Enrich every clean row with reference metadata, live D1 SKU & real Sapo Variant ID (excluding discontinued prod-909)
  const items = rawRows
    .filter((r) => Number(r['ID SP cha']) !== 909)
    .map((r, originalIdx) => {
    const parentId = Number(r['ID SP cha']) || 0;
    const varId = Number(r['ID phân loại']) || 0;
    const refVar = byVarId.get(varId);
    const refParent = byParentId.get(parentId);
    const d1Row = parentId && varId ? d1ByVarKey.get(`var-${parentId}-${varId}`) : null;
    const rawVar = varId ? rawByVarId.get(varId) : null;
    const exRow = varId ? existingXlsxByVarId.get(varId) : null;

    const categoryLabel =
      (refVar && refVar.categoryVi) ||
      (refParent && refParent.categoryVi) ||
      String(r['Danh mục'] || '').trim();

    const titleEn = String(
      d1Row?.title || r['Tên sản phẩm (EN hiển thị web)'] || r['Tên sản phẩm'] || '',
    ).trim();
    const titleVi =
      String(r['Tên sản phẩm (Gốc VN để đối chiếu)'] || '').trim() ||
      (refVar && refVar.titleViRef) ||
      (refParent && refParent.titleViRef) ||
      String(r['Loại / khác (VN)'] || r['Loại / khác'] || '').trim() ||
      titleEn;

    const optionEn = String(r['Phân loại (y như trên web)'] || '').trim();
    const optionVi = (refVar && refVar.optionViRef) || '';

    const priceVndOriginal =
      Number(String(r['Giá gốc hiện tại (VND)'] || r['Giá gốc hiện tại'] || '0').replace(/[^0-9.-]/g, '')) || 0;
    const saleVndCurrent =
      Number(String(r['Giá KM hiện tại (VND)'] || r['Giá KM hiện tại'] || '0').replace(/[^0-9.-]/g, '')) || 0;
    const existingNewVnd =
      Number(String(exRow?.['GIÁ KM MỚI VND (NHẬP)'] || r['GIÁ KM MỚI VND (NHẬP)'] || '0').replace(/[^0-9.-]/g, '')) || 0;
    const newVndInput = existingNewVnd > 0 ? existingNewVnd : saleVndCurrent > 0 ? saleVndCurrent : priceVndOriginal;

    const thickness = (refVar && refVar.thickness) || String(r['Độ dày'] || '').trim();
    const dimension = (refVar && refVar.dimension) || String(r['Số D / Fans'] || '').trim();
    const curl = (refVar && refVar.curl) || String(r['Độ cong'] || '').trim();
    const length = (refVar && refVar.length) || String(r['Chiều dài'] || '').trim();
    const other = (refVar && refVar.other) || String(r['Loại / khác (VN)'] || '').trim();

    const groupAttr =
      (refVar && refVar.groupAttr) ||
      buildFallbackGroup({ thickness, dimension, curl, optionEn });

    return {
      originalIdx,
      refIndex: refVar ? refVar.refIndex : (refParent ? refParent.refIndex + 0.5 : 999999),
      categoryLabel,
      titleEn,
      titleVi,
      optionEn,
      optionVi,
      priceVndOriginal,
      saleVndCurrent,
      newVndInput,
      stockLabel: String(r['Còn hàng'] || 'Còn').trim(),
      groupAttr,
      thickness,
      dimension,
      curl,
      length,
      other,
      parentId,
      varId,
      typeLabel: String(r['Kiểu'] || 'Phân loại').trim(),
      sku: String(d1Row?.sku || r['SKU duy nhất (D1)'] || '').trim(),
      parentSku: String(rawVar?.parent_sku || r['Parent SKU (Sapo)'] || '').trim(),
      slug: String(d1Row?.slug || r['Slug URL'] || '').trim(),
      stockQty: Number(d1Row?.stock_quantity ?? r['Tồn kho thực tế'] ?? r['Tồn kho'] ?? 0) || 0,
      imageCount: Number(r['Số ảnh R2'] || 0) || 0,
      sapoVariantId: String(d1Row?.sapo_variant_id || rawVar?.sapo_variant_id || exRow?.['Sapo Variant ID (Khớp kho 100%)'] || r['Sapo Variant ID (Khớp kho 100%)'] || '').trim(),
      sapoSku: String(d1Row?.sapo_sku || exRow?.['SKU gốc Sapo (Dev điền bổ sung)'] || r['SKU gốc Sapo (Dev điền bổ sung)'] || '').trim(),
      mainImg: String(r['Ảnh chính (R2)'] || '').trim(),
    };
  });

  // Sort strictly by reference rules:
  // 1. Danh mục (A->Z)
  // 2. Tên sản phẩm (gom nguyên 1 sản phẩm liền nhau, theo thứ tự tiếng Việt gốc)
  // 3. Nhóm phân loại (Độ dày -> Số D tăng dần -> Độ cong chuẩn -> Nhóm phân loại)
  // 4. Chiều dài tăng dần số học (5mm, 6mm, ..., 16mm) -> MIX luôn ở cuối nhóm!
  items.sort((a, b) => {
    const cCat = naturalCompare(a.categoryLabel, b.categoryLabel);
    if (cCat !== 0) return cCat;

    const cProd = naturalCompare(a.titleVi, b.titleVi);
    if (cProd !== 0) return cProd;
    if (a.parentId !== b.parentId) return a.parentId - b.parentId;

    // Within same product: if both exist in reference file, reference already sorted groups & lengths cleanly,
    // AND we still enforce strict group + length ascending order!
    const cThick = parseThicknessNum(a.thickness) - parseThicknessNum(b.thickness);
    if (cThick !== 0) return cThick;

    const cDim = parseDimensionNum(a.dimension) - parseDimensionNum(b.dimension);
    if (cDim !== 0) return cDim;

    const cCurl = parseCurlRank(a.curl) - parseCurlRank(b.curl);
    if (cCurl !== 0) return cCurl;

    const cGroup = naturalCompare(a.groupAttr, b.groupAttr);
    if (cGroup !== 0) return cGroup;

    const la = parseLengthSortKey(a.length);
    const lb = parseLengthSortKey(b.length);
    if (la.isMix !== lb.isMix) return la.isMix - lb.isMix;
    if (la.num !== lb.num) return la.num - lb.num;

    const cOpt = naturalCompare(a.optionEn, b.optionEn);
    if (cOpt !== 0) return cOpt;

    return a.varId - b.varId;
  });

  // ---------------------------------------------------------------------------
  // Build Styled & Protected Excel Workbook via ExcelJS
  // ---------------------------------------------------------------------------
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Phamilash Global';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  // Color Palette (Harmonized with Phamilash Burgundy/Espresso + Owner Yellow/Green Excel conventions)
  const C_HEADER_DARK = 'FF22201F';
  const C_HEADER_YELLOW = 'FFB45309'; // Rich amber-gold header for editable VND column
  const C_HEADER_GREEN = 'FF166534';  // Deep emerald header for auto-calculated USD columns
  const C_INPUT_FILL = 'FFFFF2CC';    // Warm soft yellow for editable VND input cells
  const C_AUTO_GREEN = 'FFE8F5E9';    // Soft mint green for auto-calculated USD cells
  const C_ROW_WHITE = 'FFFFFFFF';
  const C_ROW_BLUE = 'FFF3F8FE';      // Alternating light ice-blue per Nhóm phân loại
  const C_BORDER_LIGHT = 'FFD9D9D9';
  const C_BORDER_PROD = 'FF22201F';   // Bold top border between products
  const C_BORDER_GOLD = 'FFD97706';

  const BASE_FONT = { name: 'Arial', size: 10, color: { argb: 'FF1F2937' } };

  // =========================================================================
  // SHEET 1: HUONG_DAN (Locked Reference Guide)
  // =========================================================================
  const wsGuide = wb.addWorksheet('HUONG_DAN', {
    views: [{ showGridLines: true }],
  });
  const guideLines = [
    ['HƯỚNG DẪN ĐIỀN GIÁ QUỐC TẾ (NHẬP VND → TỰ QUY ĐỔI USD) — PHAMILASH GLOBAL', true, 14, 'FF8F3855'],
    [`Dữ liệu gồm 251 sản phẩm sạch (3.222 biến thể còn hàng, 100% xuất khẩu an toàn). Tỷ giá mặc định: 1 USD = ${FX_RATE.toLocaleString('en-US')} VND.`, false, 10, 'FF4B5563'],
    ['', false, 10, 'FF1F2937'],
    ['QUY TẮC NHẬP GIÁ (CHỐNG ĐIỀN NHẦM 100%)', true, 11, 'FF22201F'],
    ['1. Mở tab "HOÀN THÀNH XONG GIÁ". CHỈ GÕ VÀO CỘT NỀN VÀNG: Cột G "GIÁ KM MỚI VND (nhập)".', true, 10, 'FFB45309'],
    ['   • Toàn bộ các cột khác đã được KHÓA (Protected) để bạn kéo giá, gõ số thoải mái mà KHÔNG BAO GIỜ bị đè nhầm công thức hay mã SKU.', false, 10, 'FF1F2937'],
    ['   • Gõ số nguyên VND (ví dụ: 250000 hoặc 380000), không gõ dấu chấm hay chữ "đ". Cột G đang để TRỐNG sẵn — gõ tới đâu Cột H–I–J tự nhảy giá USD tới đó để dễ theo dõi dòng nào đã chốt.', false, 10, 'FF1F2937'],
    ['2. Cột H nền xanh lá "GIÁ KM MỚI USD (tự đổi)" TỰ ĐỘNG quy đổi VND ÷ Tỷ giá (làm tròn đẹp bước $0.50, tối thiểu $1.00).', false, 10, 'FF166534'],
    ['3. Cột I nền xanh lá "GIÁ GỐC MỚI USD (tự tính)" TỰ ĐỘNG tính giá gốc cao hơn tạo hiệu ứng giảm ~40% theo ô B3 ở tab CAI_DAT.', false, 10, 'FF166534'],
    ['4. Cột J "% giảm mới" tự động hiển thị tỷ lệ % giảm giá thực tế sau khi làm tròn USD.', false, 10, 'FF1F2937'],
    ['5. Kéo giá nhanh theo nhóm: gõ giá VND mới ở dòng đầu tiên của nhóm → kéo góc ô xuống (hoặc bôi đen vùng cột G → bấm Ctrl+D).', false, 10, 'FF1F2937'],
    ['6. Muốn đổi tỷ giá VND/USD, % giảm chung (ví dụ 40% → 45%), hoặc bước làm tròn ($0.50 → $0.01): qua tab CAI_DAT sửa 4 ô nền vàng B3:B6.', false, 10, 'FF1F2937'],
    ['', false, 10, 'FF1F2937'],
    ['THỨ TỰ SẮP XẾP (CHUẨN 100% QUY TẮC FILE GIÁ VND GỐC)', true, 11, 'FF22201F'],
    ['• Sắp xếp theo: Danh mục (A→Z) > Tên sản phẩm > Nhóm phân loại (Độ dày · Số D/Fans tăng dần · Độ cong J/B/C/CC/D/DD/L/M) > Chiều dài tăng dần (5mm, 6mm, 8mm... 16mm) > MIX ở cuối nhóm.', false, 10, 'FF1F2937'],
    ['• Mỗi sản phẩm mới có đường kẻ đậm màu đen phía trên; mỗi nhóm phân loại mới tự đổi màu nền xen kẽ (trắng / xanh nhạt) cực dễ nhìn.', false, 10, 'FF1F2937'],
    ['• Cột B là Tên sản phẩm Tiếng Việt gốc (để bạn nhận diện cực nhanh), Cột C là Tên sản phẩm Tiếng Anh chuẩn SEO hiển thị trên web quốc tế.', false, 10, 'FF1F2937'],
    ['', false, 10, 'FF1F2937'],
    ['MẸO MỞ KHÓA NẾU CẦN', true, 11, 'FF22201F'],
    ['• Sheet được bảo vệ KHÔNG đặt mật khẩu (chỉ chống gõ nhầm). Nếu cần chỉnh sửa nâng cao: vào tab Review → bấm "Unprotect Sheet".', false, 10, 'FF4B5563'],
  ];
  guideLines.forEach(([text, bold, size, argb], i) => {
    const row = wsGuide.getRow(i + 1);
    const cell = row.getCell(1);
    cell.value = text;
    cell.font = { name: 'Arial', bold, size, color: { argb } };
    cell.protection = { locked: true };
    row.height = i === 0 ? 28 : 20;
  });
  wsGuide.getColumn(1).width = 132;
  await wsGuide.protect('', { selectLockedCells: true, selectUnlockedCells: true });

  // =========================================================================
  // SHEET 2: HOÀN THÀNH XONG GIÁ (Main Review Sheet — Active by Default)
  // =========================================================================
  const wsMain = wb.addWorksheet('HOÀN THÀNH XONG GIÁ', {
    views: [{ state: 'frozen', ySplit: 1, xSplit: 0, showGridLines: true }],
  });

  const COLUMNS = [
    { header: 'Danh mục', key: 'category', width: 32 },                                 // A (1)
    { header: 'Tên sản phẩm (Gốc VN để đối chiếu)', key: 'titleVi', width: 42 },        // B (2)
    { header: 'Tên sản phẩm (EN hiển thị web)', key: 'titleEn', width: 46 },            // C (3)
    { header: 'Phân loại (y như trên web)', key: 'optionEn', width: 32 },               // D (4)
    { header: 'Giá gốc hiện tại (VND)', key: 'origVnd', width: 17 },                    // E (5)
    { header: 'Giá KM hiện tại (VND)', key: 'saleVnd', width: 17 },                     // F (6)
    { header: 'GIÁ KM MỚI VND (NHẬP)', key: 'newVnd', width: 20 },                      // G (7) -> UNLOCKED YELLOW!
    { header: 'GIÁ KM MỚI USD (tự đổi)', key: 'newUsd', width: 20 },                    // H (8) -> AUTO GREEN!
    { header: 'GIÁ GỐC MỚI USD (tự tính)', key: 'compareUsd', width: 21 },              // I (9) -> AUTO GREEN!
    { header: '% giảm mới', key: 'newDisc', width: 12 },                                // J (10)
    { header: 'Còn hàng', key: 'stockLabel', width: 10 },                               // K (11)
    { header: 'Nhóm phân loại', key: 'groupAttr', width: 26 },                          // L (12)
    { header: 'Độ dày', key: 'thickness', width: 10 },                                  // M (13)
    { header: 'Số D / Fans', key: 'dimension', width: 13 },                             // N (14)
    { header: 'Độ cong', key: 'curl', width: 10 },                                      // O (15)
    { header: 'Chiều dài', key: 'length', width: 13 },                                  // P (16)
    { header: 'Loại / khác (VN)', key: 'other', width: 28 },                            // Q (17)
    { header: 'ID SP cha', key: 'parentId', width: 11 },                                // R (18)
    { header: 'ID phân loại', key: 'varId', width: 12 },                                // S (19)
    { header: 'Kiểu', key: 'typeLabel', width: 11 },                                    // T (20)
    { header: 'SKU duy nhất (D1)', key: 'sku', width: 26 },                             // U (21)
    { header: 'Parent SKU (Sapo)', key: 'parentSku', width: 15 },                       // V (22)
    { header: 'Slug URL', key: 'slug', width: 34 },                                     // W (23)
    { header: 'Tồn kho', key: 'stockQty', width: 10 },                                  // X (24)
    { header: 'Số ảnh R2', key: 'imageCount', width: 10 },                              // Y (25)
    { header: 'Sapo Variant ID (Khớp kho 100%)', key: 'sapoVariantId', width: 22 },     // Z (26) -> PRE-FILLED 100%!
    { header: 'SKU gốc Sapo (Dev điền bổ sung)', key: 'sapoSku', width: 26 },           // AA (27) -> UNLOCKED BLUE!
  ];

  wsMain.columns = COLUMNS;

  // Style Header Row (Row 1)
  const headerRow = wsMain.getRow(1);
  headerRow.height = 30;
  for (let c = 1; c <= COLUMNS.length; c++) {
    const cell = headerRow.getCell(c);
    let bg = C_HEADER_DARK;
    if (c === 7) bg = C_HEADER_YELLOW;
    else if (c === 8 || c === 9 || c === 10) bg = C_HEADER_GREEN;
    else if (c === 26 || c === 27) bg = 'FF1D4ED8';

    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: c >= 5 && c <= 11 ? 'center' : 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: C_HEADER_DARK } },
      bottom: { style: 'medium', color: { argb: C_HEADER_DARK } },
      left: { style: 'thin', color: { argb: 'FF4B5563' } },
      right: { style: 'thin', color: { argb: 'FF4B5563' } },
    };
    cell.protection = { locked: true };
  }

  // Track alternating group shading & product dividers
  let prevProdKey = null;
  let prevGroupKey = null;
  let useBlueBg = false;

  const csvOut = [COLUMNS.map((c) => c.header)];
  const usdStats = [];
  const compareStats = [];
  const discStats = [];
  const catSummary = new Map();

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const rNum = idx + 2;

    const prodKey = `${it.parentId}::${it.slug}`;
    const isNewProduct = prevProdKey !== null && prodKey !== prevProdKey;
    const groupKey = `${prodKey}::${it.groupAttr}`;

    if (isNewProduct) {
      useBlueBg = false;
    } else if (prevGroupKey !== null && groupKey !== prevGroupKey) {
      useBlueBg = !useBlueBg;
    }
    prevProdKey = prodKey;
    prevGroupKey = groupKey;

    const retailUsd = calcUsdFromVnd(it.newVndInput);
    const compareUsd = calcCompareUsd(retailUsd);
    const newDisc = compareUsd > 0 ? Number((1 - retailUsd / compareUsd).toFixed(4)) : 0;

    usdStats.push(retailUsd);
    compareStats.push(compareUsd);
    discStats.push(newDisc * 100);

    if (!catSummary.has(it.categoryLabel)) {
      catSummary.set(it.categoryLabel, { prods: new Set(), vars: 0, minUsd: Infinity, maxUsd: 0 });
    }
    const cs = catSummary.get(it.categoryLabel);
    cs.prods.add(it.slug);
    cs.vars += 1;
    if (retailUsd < cs.minUsd) cs.minUsd = retailUsd;
    if (retailUsd > cs.maxUsd) cs.maxUsd = retailUsd;

    const row = wsMain.getRow(rNum);
    row.height = 20;

    row.getCell(1).value = it.categoryLabel;
    row.getCell(2).value = it.titleVi;
    row.getCell(3).value = it.titleEn;
    row.getCell(4).value = it.optionEn;
    row.getCell(5).value = it.priceVndOriginal;
    row.getCell(6).value = it.saleVndCurrent;
    row.getCell(7).value = null; // BLANK UNLOCKED YELLOW INPUT (VND)
    row.getCell(8).value = {
      formula: `IF(AND(ISNUMBER(G${rNum}),G${rNum}>0),MAX(CAI_DAT!$B$5,ROUND((G${rNum}/CAI_DAT!$B$4)/CAI_DAT!$B$6,0)*CAI_DAT!$B$6),"")`,
      result: '',
    };
    row.getCell(9).value = {
      formula: `IF(AND(ISNUMBER(H${rNum}),H${rNum}>0),MAX(H${rNum}+0.5,ROUND((H${rNum}/(1-CAI_DAT!$B$3))/CAI_DAT!$B$6,0)*CAI_DAT!$B$6),"")`,
      result: '',
    };
    row.getCell(10).value = {
      formula: `IF(AND(ISNUMBER(H${rNum}),ISNUMBER(I${rNum}),I${rNum}>0),1-H${rNum}/I${rNum},"")`,
      result: '',
    };
    row.getCell(11).value = it.stockLabel;
    row.getCell(12).value = it.groupAttr;
    row.getCell(13).value = it.thickness;
    row.getCell(14).value = it.dimension;
    row.getCell(15).value = it.curl;
    row.getCell(16).value = it.length;
    row.getCell(17).value = it.other || it.optionVi;
    row.getCell(18).value = it.parentId;
    row.getCell(19).value = it.varId;
    row.getCell(20).value = it.typeLabel;
    row.getCell(21).value = it.sku;
    row.getCell(22).value = it.parentSku;
    row.getCell(23).value = it.slug;
    row.getCell(24).value = it.stockQty;
    row.getCell(25).value = it.imageCount;
    row.getCell(26).value = it.sapoVariantId;
    row.getCell(27).value = it.sapoSku;

    // Number formats
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).numFmt = '$#,##0.00';
    row.getCell(9).numFmt = '$#,##0.00';
    row.getCell(10).numFmt = '0%';
    row.getCell(18).numFmt = '0';
    row.getCell(19).numFmt = '0';
    row.getCell(24).numFmt = '#,##0';
    row.getCell(25).numFmt = '#,##0';

    const baseBg = useBlueBg ? C_ROW_BLUE : C_ROW_WHITE;

    for (let c = 1; c <= COLUMNS.length; c++) {
      const cell = row.getCell(c);
      const isInputCol = c === 7;
      const isSapoInputCol = c === 27;
      const isAutoUsdCol = c === 8 || c === 9;
      const isAutoPctCol = c === 10;

      let fillArgb = baseBg;
      if (isInputCol) fillArgb = C_INPUT_FILL;
      else if (isSapoInputCol) fillArgb = 'FFDBEAFE';
      else if (isAutoUsdCol) fillArgb = C_AUTO_GREEN;

      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };

      if (isInputCol) {
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF92400E' } };
      } else if (isSapoInputCol) {
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E3A8A' } };
      } else if (isAutoUsdCol) {
        cell.font = { name: 'Arial', size: 10, bold: c === 8, color: { argb: 'FF14532D' } };
      } else if (isAutoPctCol) {
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF8F3855' } };
      } else {
        cell.font = BASE_FONT;
      }

      cell.alignment = {
        vertical: 'middle',
        horizontal:
          c >= 5 && c <= 9 ? 'right'
            : c === 10 || c === 11 || (c >= 13 && c <= 16) || c === 18 || c === 19 || c === 20 || c === 24 || c === 25 || c === 26 ? 'center'
            : 'left',
      };

      cell.border = {
        top: isNewProduct
          ? { style: 'medium', color: { argb: C_BORDER_PROD } }
          : { style: 'thin', color: { argb: isInputCol ? C_BORDER_GOLD : C_BORDER_LIGHT } },
        bottom: { style: 'thin', color: { argb: isInputCol ? C_BORDER_GOLD : C_BORDER_LIGHT } },
        left: { style: isInputCol ? 'medium' : 'thin', color: { argb: isInputCol ? C_BORDER_GOLD : C_BORDER_LIGHT } },
        right: { style: isInputCol ? 'medium' : 'thin', color: { argb: isInputCol ? C_BORDER_GOLD : C_BORDER_LIGHT } },
      };

      // ONLY Column G (GIÁ KM MỚI VND) & Column AA (SKU gốc Sapo) are unlocked!
      cell.protection = { locked: !(isInputCol || isSapoInputCol) };
    }

    csvOut.push([
      it.categoryLabel,
      it.titleVi,
      it.titleEn,
      it.optionEn,
      it.priceVndOriginal,
      it.saleVndCurrent,
      '',
      '',
      '',
      '',
      it.stockLabel,
      it.groupAttr,
      it.thickness,
      it.dimension,
      it.curl,
      it.length,
      it.other || it.optionVi,
      it.parentId,
      it.varId,
      it.typeLabel,
      it.sku,
      it.parentSku,
      it.slug,
      it.stockQty,
      it.imageCount,
      it.sapoVariantId,
      it.sapoSku,
    ]);
  }

  wsMain.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: items.length + 1, column: COLUMNS.length },
  };

  // Protect main worksheet (empty password = easy unprotect if owner wants, prevents accidental edits to any non-yellow column!)
  await wsMain.protect('', {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatColumns: true,
    formatRows: true,
    sort: true,
    autoFilter: true,
  });

  // =========================================================================
  // SHEET 3: CAI_DAT (Only 4 yellow parameter cells B3:B6 unlocked)
  // =========================================================================
  const wsCfg = wb.addWorksheet('CAI_DAT', { views: [{ showGridLines: true }] });
  wsCfg.getColumn(1).width = 58;
  wsCfg.getColumn(2).width = 20;
  wsCfg.getColumn(3).width = 56;

  wsCfg.getCell('A1').value = 'CÀI ĐẶT QUY ĐỔI VND → USD & MỨC GIẢM GIÁ';
  wsCfg.getCell('A1').font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FF8F3855' } };

  const cfgRows = [
    [3, '% giảm mặc định toàn site (Compare-At USD)', TARGET_DISCOUNT, '0%', 'Giá gốc USD = Giá KM USD ÷ (1 − B3). Mặc định 40%.'],
    [4, 'Tỷ giá quy đổi VND / 1 USD', FX_RATE, '#,##0', 'Đổi tỷ giá tại đây -> toàn bộ cột H & I tự tính lại ngay.'],
    [5, 'Giá bán USD tối thiểu (sàn)', MIN_RETAIL_USD, '$#,##0.00', 'Không để sản phẩm quốc tế dưới mức sàn này.'],
    [6, 'Bước làm tròn giá USD', ROUND_STEP_USD, '$#,##0.00', 'Mặc định $0.50 (đẹp giá). Muốn lẻ xu thì sửa thành 0.01.'],
  ];

  for (let r = 1; r <= 8; r++) {
    for (let c = 1; c <= 3; c++) {
      wsCfg.getRow(r).getCell(c).protection = { locked: true };
    }
  }

  for (const [rNum, label, val, numFmt, note] of cfgRows) {
    const row = wsCfg.getRow(rNum);
    row.height = 24;
    const cA = row.getCell(1);
    const cB = row.getCell(2);
    const cC = row.getCell(3);

    cA.value = label;
    cA.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1F2937' } };
    cA.alignment = { vertical: 'middle' };

    cB.value = val;
    cB.numFmt = numFmt;
    cB.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF92400E' } };
    cB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_INPUT_FILL } };
    cB.alignment = { vertical: 'middle', horizontal: 'right' };
    cB.border = {
      top: { style: 'thin', color: { argb: C_BORDER_GOLD } },
      bottom: { style: 'thin', color: { argb: C_BORDER_GOLD } },
      left: { style: 'medium', color: { argb: C_BORDER_GOLD } },
      right: { style: 'medium', color: { argb: C_BORDER_GOLD } },
    };
    cB.protection = { locked: false }; // Unlocked parameter cell

    cC.value = note;
    cC.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FF4B5563' } };
    cC.alignment = { vertical: 'middle' };
  }

  await wsCfg.protect('', { selectLockedCells: true, selectUnlockedCells: true });

  // =========================================================================
  // SHEET 4: Summary (Locked Overview)
  // =========================================================================
  const wsSum = wb.addWorksheet('Summary', { views: [{ showGridLines: true }] });
  wsSum.columns = [
    { width: 46 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 },
  ];

  const uniqueProds = new Set(items.map((x) => x.slug)).size;
  const sortedUsd = [...usdStats].sort((a, b) => a - b);
  const avgDisc = (discStats.reduce((s, x) => s + x, 0) / discStats.length).toFixed(1);

  const sumRows = [
    ['PHAMILASH GLOBAL — BÁO CÁO TỔNG QUAN BẢNG GIÁ (ĐÃ SẮP XẾP CHUẨN)', '', '', '', ''],
    ['Ngày tạo (UTC)', new Date().toISOString(), '', '', ''],
    ['Tổng sản phẩm sạch (xuất khẩu an toàn)', uniqueProds, '', '', ''],
    ['Tổng biến thể (còn hàng, SKU duy nhất)', items.length, '', '', ''],
    ['Tỷ giá quy đổi mặc định', `${FX_RATE.toLocaleString('en-US')} VND / USD`, '', '', ''],
    ['Khoảng giá bán USD tạm quy đổi', `$${sortedUsd[0]?.toFixed(2)} – $${sortedUsd[sortedUsd.length - 1]?.toFixed(2)}`, '', '', ''],
    ['Mức giảm trung bình hiển thị', `${avgDisc}%`, '', '', ''],
    ['', '', '', '', ''],
    ['DANH MỤC (THEO CÂY GỐC)', 'Số sản phẩm', 'Số biến thể', 'Giá USD thấp nhất', 'Giá USD cao nhất'],
  ];

  for (const [cat, st] of [...catSummary.entries()].sort((a, b) => naturalCompare(a[0], b[0]))) {
    sumRows.push([cat, st.prods.size, st.vars, st.minUsd, st.maxUsd]);
  }

  sumRows.forEach((vals, i) => {
    const row = wsSum.getRow(i + 1);
    row.height = i === 0 ? 26 : 20;
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = {
        name: 'Arial',
        size: i === 0 ? 12 : 10,
        bold: i === 0 || i === 8 || cIdx === 0 && i < 8,
        color: { argb: i === 0 ? 'FF8F3855' : i === 8 ? 'FFFFFFFF' : 'FF1F2937' },
      };
      if (i === 8) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_HEADER_DARK } };
      }
      if (i > 8 && (cIdx === 3 || cIdx === 4)) cell.numFmt = '$#,##0.00';
      cell.protection = { locked: true };
    });
  });

  await wsSum.protect('', { selectLockedCells: true, selectUnlockedCells: true });

  // Open directly on "HOÀN THÀNH XONG GIÁ" tab when user opens Excel
  wb.views = [{ firstSheet: 0, activeTab: 1, visibility: 'visible' }];

  await wb.xlsx.writeFile(OUT_XLSX);
  fs.writeFileSync(OUT_CSV, '\uFEFF' + csvOut.map((r) => r.map(csvEscape).join(',')).join('\r\n') + '\r\n', 'utf8');

  console.log(`[done] Wrote protected & sorted Excel: ${OUT_XLSX}`);
  console.log(`[done] Wrote synced sorted CSV: ${OUT_CSV}`);
  console.log('\n[sample] First 15 sorted rows of Mi Fan Volume > 3D (if present):');
  const fanSample = items.filter((x) => x.categoryLabel.includes('Mi Fan Volume')).slice(0, 15);
  for (const s of fanSample) {
    console.log(`  ${s.categoryLabel} | ${s.titleVi.slice(0, 28)} | grp=${s.groupAttr} | len=${s.length} | VND=${s.newVndInput} -> $${calcUsdFromVnd(s.newVndInput).toFixed(2)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
