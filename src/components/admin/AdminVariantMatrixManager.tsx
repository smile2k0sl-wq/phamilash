import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Link2, Plus, Save, Trash2, Wand2 } from 'lucide-react';
import type { Product } from '../../lib/types';

type Variant = Product['variants'][number] & { sapoVariantId?: string | null; sapoSku?: string | null };
type SapoMeta = { sapoVariantId?: string | null; sapoSku?: string | null };

interface Props {
  product: Product;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
  onQuickSaveVariant: (
    v: Variant,
    priceUsdCents: number,
    compareAtPriceCents: number | null,
    stockQuantity: number,
    sapo?: SapoMeta,
  ) => Promise<void>;
  onDeleteVariant: (id: string) => Promise<void>;
}

const input = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs sm:text-sm focus:border-[#8f3855] focus:outline-none';
const vndInput = 'h-10 w-full rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs sm:text-sm text-amber-950 placeholder:text-amber-700/60 focus:border-amber-500 focus:outline-none';
const cell = 'h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs focus:border-[#8f3855] focus:outline-none';
const vndCell = 'h-8 w-20 rounded-lg border border-amber-300 bg-amber-50 px-2 text-xs text-amber-950 placeholder:text-amber-700/60 focus:border-amber-500 focus:outline-none';
const primary = 'h-9 rounded-lg bg-[#8f3855] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50';

const DEFAULT_FX_VND = 25400;
function vndToUsdPair(vnd: number, discountPct = 40): { retailUsd: string; compareUsd: string } | null {
  if (!Number.isFinite(vnd) || vnd <= 0) return null;
  const retail = Math.max(1, Math.round((vnd / DEFAULT_FX_VND) / 0.5) * 0.5);
  const compare = Math.max(retail + 0.5, Math.round((retail / (1 - discountPct / 100)) / 0.5) * 0.5);
  return { retailUsd: retail.toFixed(2), compareUsd: compare.toFixed(2) };
}

const parseVnd = (raw: string): number => {
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
};

const splitList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const toCents = (s: string): number | null => {
  if (s.trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

const usd = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2));

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-xs font-medium text-slate-600">
      <span className="mb-1 block truncate" title={label}>{label}</span>
      {children}
    </label>
  );
}

function VariantRow({
  v,
  showSapoInputs,
  onSave,
  onDelete,
}: {
  v: Variant;
  showSapoInputs: boolean;
  onSave: Props['onQuickSaveVariant'];
  onDelete: Props['onDeleteVariant'];
}) {
  const [vnd, setVnd] = useState('');
  const [price, setPrice] = useState(usd(v.priceUsdCents));
  const [compare, setCompare] = useState(usd(v.compareAtPriceCents));
  const [stock, setStock] = useState(String(v.stockQuantity));
  const [sapoId, setSapoId] = useState(v.sapoVariantId ?? '');
  const [sapoSku, setSapoSku] = useState(v.sapoSku ?? '');
  const [busy, setBusy] = useState(false);

  const handleVndChange = (raw: string) => {
    setVnd(raw);
    const pair = vndToUsdPair(parseVnd(raw));
    if (pair) {
      setPrice(pair.retailUsd);
      setCompare(pair.compareUsd);
    }
  };

  const save = async () => {
    const p = toCents(price);
    if (p === null) return;
    setBusy(true);
    try {
      await onSave(v, p, toCents(compare), Math.max(0, Math.floor(Number(stock) || 0)), {
        sapoVariantId: sapoId.trim() || null,
        sapoSku: sapoSku.trim() || null,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className="border-t border-slate-100 transition hover:bg-[#fdfbfc]">
      <td className="min-w-[155px] px-2.5 py-2 font-mono text-xs">
        <div className="font-semibold text-slate-800 leading-tight">{v.sku}</div>
        {(v.sapoVariantId || v.sapoSku) && (
          <div className="mt-0.5 truncate font-sans text-[10px] font-medium text-teal-700">
            Sapo: {[v.sapoVariantId, v.sapoSku].filter(Boolean).join(' · ')}
          </div>
        )}
        {showSapoInputs && (
          <div className="mt-1.5 grid grid-cols-2 gap-1">
            <input
              className="h-7 w-full rounded-md border border-slate-300 bg-white px-1.5 font-sans text-[11px]"
              placeholder="Sapo ID"
              value={sapoId}
              onChange={(e) => setSapoId(e.target.value)}
            />
            <input
              className="h-7 w-full rounded-md border border-slate-300 bg-white px-1.5 font-sans text-[11px]"
              placeholder="SKU Sapo"
              value={sapoSku}
              onChange={(e) => setSapoSku(e.target.value)}
            />
          </div>
        )}
      </td>
      <td className="px-2 py-2 text-xs text-slate-600">
        {[v.dimension, v.curl, v.thickness, v.length].filter(Boolean).join(' / ') || '—'}
      </td>
      <td className="w-[88px] px-1 py-2">
        <input
          className={vndCell}
          inputMode="numeric"
          placeholder="VND"
          title="Nhập giá VND để tự đổi sang Giá bán & Giá gốc USD"
          value={vnd}
          onChange={(e) => handleVndChange(e.target.value)}
        />
      </td>
      <td className="w-[84px] px-1 py-2">
        <input className={cell} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
      </td>
      <td className="w-[84px] px-1 py-2">
        <input className={cell} inputMode="decimal" value={compare} onChange={(e) => setCompare(e.target.value)} />
      </td>
      <td className="w-[68px] px-1 py-2">
        <input
          className={`${cell} ${v.stockQuantity <= 0 ? 'border-red-300 bg-red-50/40 text-red-700' : ''}`}
          inputMode="numeric"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
        />
      </td>
      <td className="whitespace-nowrap px-2 py-2 text-right">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="mr-1 inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#8f3855] px-2.5 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" /> Lưu
        </button>
        <button
          type="button"
          title="Xóa biến thể"
          onClick={() => {
            if (window.confirm(`Xóa biến thể ${v.sku}?`)) void onDelete(v.id);
          }}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
}

export default function AdminVariantMatrixManager({
  product,
  onRefresh,
  onToast,
  onQuickSaveVariant,
  onDeleteVariant,
}: Props) {
  const [search, setSearch] = useState('');
  const [onlyOut, setOnlyOut] = useState(false);
  const [showSapoInputs, setShowSapoInputs] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const [bulkVnd, setBulkVnd] = useState('');
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkCompare, setBulkCompare] = useState('');
  const [bulkStock, setBulkStock] = useState('');
  const [busy, setBusy] = useState(false);

  const [matrixOpen, setMatrixOpen] = useState(false);
  const [prefix, setPrefix] = useState(
    product.slug
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
  );
  const [fans, setFans] = useState('');
  const [curls, setCurls] = useState('');
  const [thicks, setThicks] = useState('');
  const [lengths, setLengths] = useState('');
  const [mPrice, setMPrice] = useState('');
  const [mCompare, setMCompare] = useState('');
  const [mStock, setMStock] = useState('0');

  const [qa, setQa] = useState({ sku: '', vnd: '', price: '', compare: '', stock: '0', curl: '', length: '' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return product.variants.filter((v) => {
      if (onlyOut && v.stockQuantity > 0) return false;
      if (!q) return true;
      return [v.sku, v.curl, v.length, v.thickness, v.dimension].some((x) => (x ?? '').toLowerCase().includes(q));
    });
  }, [product.variants, search, onlyOut]);

  const combos = useMemo(
    () =>
      Math.max(1, splitList(fans).length) *
      Math.max(1, splitList(curls).length) *
      Math.max(1, splitList(thicks).length) *
      Math.max(1, splitList(lengths).length),
    [fans, curls, thicks, lengths],
  );

  const post = async (url: string, body: unknown, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Thao tác thất bại.');
        return false;
      }
      onToast(data.message ?? okMsg);
      await onRefresh();
      return true;
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const applyBulk = async () => {
    const priceUsdCents = toCents(bulkPrice);
    const compareAtPriceCents = toCents(bulkCompare);
    const stockQuantity = bulkStock.trim() === '' ? null : Math.max(0, Math.floor(Number(bulkStock) || 0));
    if (priceUsdCents === null && compareAtPriceCents === null && stockQuantity === null) {
      onToast('Nhập ít nhất một giá trị để áp dụng.');
      return;
    }
    if (!window.confirm(`Áp dụng cho toàn bộ ${product.variants.length} biến thể?`)) return;
    await post(
      '/api/admin/bulk',
      { action: 'variants_bulk_update', productId: product.id, priceUsdCents, compareAtPriceCents, stockQuantity },
      'Đã cập nhật hàng loạt biến thể.',
    );
  };

  const generate = async () => {
    const price = toCents(mPrice);
    if (!prefix.trim() || price === null) {
      onToast('Cần nhập Tiền tố SKU và Giá bán.');
      return;
    }
    const ok = await post(
      '/api/admin/bulk',
      {
        action: 'variants_matrix_generate',
        productId: product.id,
        skuPrefix: prefix.trim(),
        dimensions: splitList(fans),
        curls: splitList(curls),
        thicknesses: splitList(thicks),
        lengths: splitList(lengths),
        priceUsdCents: price,
        compareAtPriceCents: toCents(mCompare),
        stockQuantity: Math.max(0, Math.floor(Number(mStock) || 0)),
      },
      'Đã tạo hàng loạt biến thể.',
    );
    if (ok) setMatrixOpen(false);
  };

  const quickAdd = async () => {
    const price = toCents(qa.price);
    if (!qa.sku.trim() || price === null) {
      onToast('Cần nhập SKU và Giá bán.');
      return;
    }
    const ok = await post(
      '/api/admin/variants',
      {
        productId: product.id,
        sku: qa.sku.trim(),
        curl: qa.curl.trim() || null,
        length: qa.length.trim() || null,
        priceUsdCents: price,
        compareAtPriceCents: toCents(qa.compare),
        stockQuantity: Math.max(0, Math.floor(Number(qa.stock) || 0)),
        isActive: true,
      },
      'Đã thêm biến thể.',
    );
    if (ok) setQa({ sku: '', vnd: '', price: '', compare: '', stock: '0', curl: '', length: '' });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h4 className="mb-3 text-sm font-semibold text-slate-800">Áp dụng hàng loạt</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 items-end">
          <Field label="Giá KM VND (tự đổi $)">
            <input
              className={vndInput}
              inputMode="numeric"
              placeholder="VD: 120000"
              value={bulkVnd}
              onChange={(e) => {
                const raw = e.target.value;
                setBulkVnd(raw);
                const pair = vndToUsdPair(parseVnd(raw));
                if (pair) {
                  setBulkPrice(pair.retailUsd);
                  setBulkCompare(pair.compareUsd);
                }
              }}
            />
          </Field>
          <Field label="Giá bán USD ($)">
            <input className={input} inputMode="decimal" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} />
          </Field>
          <Field label="Giá gốc USD ($)">
            <input className={input} inputMode="decimal" value={bulkCompare} onChange={(e) => setBulkCompare(e.target.value)} />
          </Field>
          <Field label="Tồn kho">
            <input className={input} inputMode="numeric" value={bulkStock} onChange={(e) => setBulkStock(e.target.value)} />
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={busy || product.variants.length === 0}
            onClick={() => void applyBulk()}
            className={primary}
          >
            Áp dụng tất cả ({product.variants.length})
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setMatrixOpen((o) => !o)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-slate-800"
        >
          <Wand2 className="h-4 w-4 text-[#8f3855]" />
          <span className="flex-1">Tạo nhanh tổ hợp biến thể (Matrix Generator)</span>
          {matrixOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {matrixOpen && (
          <div className="space-y-3 border-t border-slate-100 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <Field label="Tiền tố SKU">
                <input className={input} value={prefix} onChange={(e) => setPrefix(e.target.value)} />
              </Field>
              <Field label="Loại fan (VD: 4D, 5D, 6D)">
                <input className={input} value={fans} onChange={(e) => setFans(e.target.value)} placeholder="4D, 5D, 6D" />
              </Field>
              <Field label="Độ cong (VD: C, CC, D)">
                <input className={input} value={curls} onChange={(e) => setCurls(e.target.value)} placeholder="C, CC, D" />
              </Field>
              <Field label="Độ dày sợi (VD: 0.05, 0.07)">
                <input className={input} value={thicks} onChange={(e) => setThicks(e.target.value)} placeholder="0.05, 0.07" />
              </Field>
              <Field label="Độ dài (VD: 9mm, 10mm, Mix)">
                <input className={input} value={lengths} onChange={(e) => setLengths(e.target.value)} placeholder="9mm, 10mm, 11mm, 12mm, Mix" />
              </Field>
              <Field label="Giá bán ($)">
                <input className={input} inputMode="decimal" value={mPrice} onChange={(e) => setMPrice(e.target.value)} />
              </Field>
              <Field label="Giá gốc ($)">
                <input className={input} inputMode="decimal" value={mCompare} onChange={(e) => setMCompare(e.target.value)} />
              </Field>
              <Field label="Tồn kho mặc định">
                <input className={input} inputMode="numeric" value={mStock} onChange={(e) => setMStock(e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-slate-600">Sẽ tạo tối đa {combos} biến thể mới</span>
              <button type="button" disabled={busy} onClick={() => void generate()} className={primary}>
                Tạo hàng loạt biến thể
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setQuickAddOpen((o) => !o)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4 text-[#8f3855]" />
          <span className="flex-1">Thêm nhanh 1 biến thể lẻ</span>
          {quickAddOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {quickAddOpen && (
          <div className="border-t border-slate-100 p-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 items-end">
              <Field label="SKU">
                <input className={input} value={qa.sku} onChange={(e) => setQa({ ...qa, sku: e.target.value })} />
              </Field>
              <Field label="Độ cong">
                <input className={input} value={qa.curl} onChange={(e) => setQa({ ...qa, curl: e.target.value })} />
              </Field>
              <Field label="Độ dài">
                <input className={input} value={qa.length} onChange={(e) => setQa({ ...qa, length: e.target.value })} />
              </Field>
              <Field label="VND → $">
                <input
                  className={vndInput}
                  inputMode="numeric"
                  placeholder="VND"
                  value={qa.vnd}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const pair = vndToUsdPair(parseVnd(raw));
                    setQa((prev) => ({
                      ...prev,
                      vnd: raw,
                      ...(pair ? { price: pair.retailUsd, compare: pair.compareUsd } : {}),
                    }));
                  }}
                />
              </Field>
              <Field label="Giá bán ($)">
                <input className={input} inputMode="decimal" value={qa.price} onChange={(e) => setQa({ ...qa, price: e.target.value })} />
              </Field>
              <Field label="Giá gốc ($)">
                <input className={input} inputMode="decimal" value={qa.compare} onChange={(e) => setQa({ ...qa, compare: e.target.value })} />
              </Field>
              <Field label="Tồn kho">
                <input className={input} inputMode="numeric" value={qa.stock} onChange={(e) => setQa({ ...qa, stock: e.target.value })} />
              </Field>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => void quickAdd()}
                className={`${primary} inline-flex items-center justify-center gap-1.5`}
              >
                <Plus className="h-4 w-4" /> Thêm biến thể
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 bg-[#faf9fa] p-3">
          <input
            className="h-9 min-w-0 w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#8f3855] focus:outline-none sm:min-w-[180px]"
            placeholder="Lọc theo SKU / độ cong / độ dài / mã Sapo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyOut}
              onChange={(e) => setOnlyOut(e.target.checked)}
              className="accent-[#8f3855]"
            />
            Chỉ xem hết hàng
          </label>
          <button
            type="button"
            onClick={() => setShowSapoInputs((s) => !s)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition ${
              showSapoInputs
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            {showSapoInputs ? 'Ẩn ô sửa Sapo' : 'Sửa mã Sapo'}
          </button>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            {filtered.length}/{product.variants.length} SKU
          </span>
        </div>
        <div className="max-h-[480px] overflow-x-auto overflow-y-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#faf7f8] text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2.5 py-2.5">SKU / Sapo</th>
                <th className="px-2 py-2.5">Thuộc tính</th>
                <th className="px-1.5 py-2.5 whitespace-nowrap">VND → $</th>
                <th className="px-1.5 py-2.5 whitespace-nowrap">Giá bán ($)</th>
                <th className="px-1.5 py-2.5 whitespace-nowrap">Giá gốc ($)</th>
                <th className="px-1.5 py-2.5 whitespace-nowrap">Tồn kho</th>
                <th className="px-2 py-2.5 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                    Không có biến thể phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <VariantRow
                    key={`${v.id}-${v.priceUsdCents}-${v.compareAtPriceCents}-${v.stockQuantity}-${(v as Variant).sapoVariantId ?? ''}-${(v as Variant).sapoSku ?? ''}`}
                    v={v as Variant}
                    showSapoInputs={showSapoInputs}
                    onSave={onQuickSaveVariant}
                    onDelete={onDeleteVariant}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
