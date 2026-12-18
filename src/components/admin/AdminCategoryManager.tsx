import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ImagePlus, Pencil, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { ADMIN_IMAGE_SPECS, inspectImageFileAgainstSpec } from '../../lib/admin/image-specs';

interface Props {
  onRefreshOverview: () => Promise<void>;
  onToast: (msg: string) => void;
}

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  productCount?: number;
}

interface FormState {
  id: string | null;
  name: string;
  slug: string;
  description: string;
  sortOrder: string;
  imageUrl: string;
}

const EMPTY: FormState = { id: null, name: '', slug: '', description: '', sortOrder: '0', imageUrl: '' };

const input = 'h-10 w-full rounded-lg border border-slate-300 px-3.5 text-sm';
const primary =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8f3855] px-4 text-sm font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50';
const secondary =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-xs font-medium text-slate-600">
      <span className="mb-1 block truncate" title={label}>{label}</span>
      {children}
    </label>
  );
}

export default function AdminCategoryManager({ onRefreshOverview, onToast }: Props) {
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/categories');
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        categories?: CategoryRow[];
        items?: CategoryRow[];
      };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Không tải được danh mục.');
        return;
      }
      const list = data.categories ?? data.items ?? [];
      setRows([...list].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)));
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const edit = (c: CategoryRow) => {
    setForm({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      sortOrder: String(c.sortOrder ?? 0),
      imageUrl: c.imageUrl ?? '',
    });
    setSlugTouched(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const reset = () => {
    setForm(EMPTY);
    setSlugTouched(false);
  };

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const check = await inspectImageFileAgainstSpec(file, 'categoryCover');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'categories');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !data.ok || !data.url) {
        onToast(data.error ?? 'Tải ảnh thất bại.');
        return;
      }
      setForm((f) => ({ ...f, imageUrl: data.url ?? '' }));
      onToast(
        check?.warningVi
          ? `Đã tải ảnh danh mục lên R2. ${check.warningVi}`
          : `Đã tải ảnh đại diện (${check ? `${check.width}×${check.height}px` : 'chuẩn'}) lên R2.`,
      );
    } catch {
      onToast('Lỗi mạng khi tải ảnh.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = async () => {
    const name = form.name.trim();
    const slug = (form.slug.trim() || slugify(name)).trim();
    if (!name || !slug) {
      onToast('Cần nhập Tên danh mục và Slug.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: form.id ?? undefined,
          name,
          slug,
          description: form.description.trim(),
          sortOrder: Math.max(0, Math.floor(Number(form.sortOrder) || 0)),
          imageUrl: form.imageUrl,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Lưu danh mục thất bại.');
        return;
      }
      onToast(data.message ?? (form.id ? 'Đã cập nhật danh mục.' : 'Đã tạo danh mục mới.'));
      reset();
      await load();
      await onRefreshOverview();
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: CategoryRow) => {
    const warn = (c.productCount ?? 0) > 0 ? ` Danh mục đang có ${c.productCount} sản phẩm.` : '';
    if (!window.confirm(`Xóa danh mục "${c.name}"?${warn}`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(c.id)}`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Xóa danh mục thất bại.');
        return;
      }
      onToast(data.message ?? 'Đã xóa danh mục.');
      if (form.id === c.id) reset();
      await load();
      await onRefreshOverview();
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-4">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-slate-800">
            {form.id ? 'Sửa danh mục' : 'Thêm danh mục mới'}
          </h3>
          <Field label="Tên danh mục (EN)">
            <input
              className={input}
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugify(name) }));
              }}
              placeholder="Lash Extension Trays"
            />
          </Field>
          <Field label="Slug">
            <input
              className={input}
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm((f) => ({ ...f, slug: slugify(e.target.value) }));
              }}
              placeholder="lash-extension-trays"
            />
          </Field>
          <Field label="Mô tả SEO">
            <textarea
              className="min-h-[88px] w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Thứ tự hiển thị">
            <input
              className={input}
              inputMode="numeric"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
          </Field>
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-600">Ảnh đại diện</span>
            <p className="mb-2 text-[11px] text-slate-500">
              Chuẩn: <strong>{ADMIN_IMAGE_SPECS.categoryCover.recommendedSize}</strong> · {ADMIN_IMAGE_SPECS.categoryCover.aspectRatioLabel} · {ADMIN_IMAGE_SPECS.categoryCover.formatLabel}
            </p>
            {form.imageUrl ? (
              <div className="relative mb-2 aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img src={form.imageUrl} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  title="Gỡ ảnh"
                  onClick={() => setForm({ ...form, imageUrl: '' })}
                  className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-red-600 shadow"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
            />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className={`${secondary} w-full`}>
              <ImagePlus className="h-4 w-4" /> {uploading ? 'Đang tải lên...' : 'Tải ảnh lên R2'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void save()} className={`${primary} flex-1`}>
              <Save className="h-4 w-4" /> {form.id ? 'Cập nhật' : 'Lưu danh mục'}
            </button>
            <button type="button" onClick={reset} className={secondary}>
              <Plus className="h-4 w-4" /> Mới
            </button>
          </div>
        </div>
      </div>

      <div className="min-w-0 lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4 sm:p-5">
            <h3 className="min-w-0 flex-1 text-sm font-semibold text-slate-800">Tất cả danh mục ({rows.length})</h3>
            <button type="button" onClick={() => void load()} className={`${secondary} min-h-[38px]`}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Tải lại
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-3 py-2">Ảnh</th>
                  <th className="px-3 py-2">Tên</th>
                  <th className="px-3 py-2">Slug</th>
                  <th className="px-3 py-2">Sản phẩm</th>
                  <th className="px-3 py-2">Thứ tự</th>
                  <th className="px-3 py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                      {loading ? 'Đang tải...' : 'Chưa có danh mục nào.'}
                    </td>
                  </tr>
                ) : (
                  rows.map((c) => (
                    <tr key={c.id} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        {c.imageUrl ? (
                          <img src={c.imageUrl} alt="" className="h-10 w-10 rounded-lg border border-slate-200 object-cover" />
                        ) : (
                          <div className="h-10 w-10 rounded-lg bg-slate-100" />
                        )}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-800">{c.name}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-600">{c.slug}</td>
                      <td className="px-3 py-2">
                        <span className="rounded-md bg-[#8f3855]/10 px-2 py-0.5 text-xs font-semibold text-[#8f3855]">
                          {c.productCount ?? 0}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{c.sortOrder}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => edit(c)}
                            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Sửa
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void remove(c)}
                            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600 whitespace-nowrap hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
