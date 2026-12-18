import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, ExternalLink, RefreshCw, Search, Trash2, UploadCloud, X } from 'lucide-react';
import { ADMIN_IMAGE_SPECS, inspectImageFileAgainstSpec, type ImageSlotKey } from '../../lib/admin/image-specs';

interface Props {
  onToast: (msg: string) => void;
}

interface MediaItem {
  key: string;
  url: string;
  size: number;
  uploaded: string;
}

interface MediaResponse {
  ok?: boolean;
  error?: string;
  items?: MediaItem[];
  truncated?: boolean;
  cursor?: string;
}

const FOLDERS: Array<{ id: string; label: string; prefix: string }> = [
  { id: 'all', label: 'Tất cả', prefix: '' },
  { id: 'products', label: 'Ảnh sản phẩm (products/)', prefix: 'products/' },
  { id: 'banners', label: 'Banner (banners/)', prefix: 'banners/' },
  { id: 'blog', label: 'Ảnh bài viết (blog/)', prefix: 'blog/' },
];

const secondary =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50';

export default function AdminMediaLibraryTab({ onToast }: Props) {
  const [folder, setFolder] = useState('all');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleKey = (key: string) =>
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );

  const handleBulkDeleteMedia = async () => {
    if (!selectedKeys.length) return;
    if (
      !window.confirm(
        `Xóa vĩnh viễn ${selectedKeys.length} ảnh khỏi Cloudflare R2? Ảnh đang dùng trên web sẽ bị lỗi hiển thị.`,
      )
    ) {
      return;
    }
    setBulkDeleting(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'media_delete', keys: selectedKeys }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        deleted?: number;
        error?: string;
      };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Xóa hàng loạt ảnh thất bại.');
        return;
      }
      const delSet = new Set(selectedKeys);
      setItems((prev) => prev.filter((x) => !delSet.has(x.key)));
      if (selected && delSet.has(selected.key)) setSelected(null);
      setSelectedKeys([]);
      onToast(`Đã xóa ${data.deleted ?? delSet.size} ảnh khỏi R2.`);
    } catch {
      onToast('Lỗi mạng khi xóa ảnh hàng loạt.');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleBulkCopyUrls = async () => {
    const urls = items.filter((i) => selectedKeys.includes(i.key)).map((i) => i.url);
    if (!urls.length) return;
    try {
      await navigator.clipboard.writeText(urls.join('\n'));
      onToast(`Đã copy ${urls.length} đường dẫn ảnh.`);
    } catch {
      onToast('Không thể copy đường dẫn.');
    }
  };

  const prefix = FOLDERS.find((f) => f.id === folder)?.prefix ?? '';

  const load = useCallback(
    async (append: boolean, cur?: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ prefix, limit: '100' });
        if (cur) qs.set('cursor', cur);
        const res = await fetch(`/api/admin/media?${qs.toString()}`);
        const data = (await res.json().catch(() => ({}))) as MediaResponse;
        if (!res.ok || data.ok === false) {
          onToast(data.error ?? 'Không tải được thư viện media.');
          return;
        }
        const list = data.items ?? [];
        setItems((prev) => (append ? [...prev, ...list] : list));
        setMore(Boolean(data.truncated));
        setCursor(data.cursor);
      } catch {
        onToast('Lỗi mạng, vui lòng thử lại.');
      } finally {
        setLoading(false);
      }
    },
    [prefix, onToast],
  );

  useEffect(() => {
    setSelected(null);
    void load(false);
  }, [load]);

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) {
      onToast('Chỉ hỗ trợ tệp ảnh.');
      return;
    }
    const target = folder === 'all' ? 'products' : folder;
    const specKey: ImageSlotKey =
      target === 'banners' ? 'heroBanner' : target === 'blog' ? 'blogCover' : 'productGallery';
    setUploading(true);
    let ok = 0;
    const warnings: string[] = [];
    try {
      for (const file of list) {
        const check = await inspectImageFileAgainstSpec(file, specKey);
        if (check?.warningVi) warnings.push(check.warningVi);
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folder', target);
        try {
          const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
          const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
          if (res.ok && data.ok) ok += 1;
          else onToast(`${file.name}: ${data.error ?? 'Tải lên thất bại.'}`);
        } catch {
          onToast(`${file.name}: lỗi mạng.`);
        }
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
    if (ok > 0) {
      onToast(
        warnings.length > 0
          ? `Đã tải lên ${ok}/${list.length} ảnh vào ${target}/. ${warnings[0]}`
          : `Đã tải lên ${ok}/${list.length} ảnh đúng chuẩn vào ${target}/.`,
      );
      await load(false);
    }
  };

  const copyPath = async (it: MediaItem) => {
    try {
      await navigator.clipboard.writeText(it.url);
      onToast('Đã copy đường dẫn ảnh.');
    } catch {
      onToast('Không thể copy đường dẫn.');
    }
  };

  const remove = async (it: MediaItem) => {
    if (!window.confirm(`Xóa vĩnh viễn "${it.key}" khỏi R2? Ảnh đang được dùng sẽ bị lỗi hiển thị.`)) return;
    try {
      const res = await fetch(`/api/admin/media?key=${encodeURIComponent(it.key)}`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Xóa ảnh thất bại.');
        return;
      }
      onToast('Đã xóa ảnh khỏi R2.');
      setItems((prev) => prev.filter((x) => x.key !== it.key));
      setSelected(null);
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    }
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? items.filter((i) => i.key.toLowerCase().includes(q)) : items;
  }, [items, search]);

  const selectedDetails = selected ? (
    <>
      <div className="flex items-center">
        <h3 className="flex-1 text-sm font-semibold text-slate-800">Chi tiết ảnh</h3>
        <button
          type="button"
          title="Đóng"
          onClick={() => setSelected(null)}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        <img src={selected.url} alt={selected.key} className="max-h-[280px] w-full object-contain sm:max-h-[320px]" />
      </div>
      <dl className="space-y-1 text-xs text-slate-600">
        <div>
          <dt className="font-semibold text-slate-800">Khóa (key)</dt>
          <dd className="break-all font-mono">{selected.key}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-800">Đường dẫn</dt>
          <dd className="break-all font-mono">{selected.url}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-800">Dung lượng</dt>
          <dd>{(selected.size / 1024).toFixed(1)} KB</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-800">Ngày tải lên</dt>
          <dd>{new Date(selected.uploaded).toLocaleString('vi-VN')}</dd>
        </div>
      </dl>
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void copyPath(selected)}
          className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8f3855] px-3 text-sm font-semibold text-white whitespace-nowrap hover:opacity-90"
        >
          <Copy className="h-4 w-4 shrink-0" /> Copy đường dẫn (/api/media/...)
        </button>
        <a href={selected.url} target="_blank" rel="noopener noreferrer" className={`${secondary} min-h-[40px] w-full`}>
          <ExternalLink className="h-4 w-4 shrink-0" /> Mở ảnh trong tab mới
        </a>
        <button
          type="button"
          onClick={() => void remove(selected)}
          className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-600 whitespace-nowrap hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4 shrink-0" /> Xóa khỏi R2
        </button>
      </div>
    </>
  ) : null;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
      <div className={selected ? 'min-w-0 space-y-4 lg:col-span-8' : 'min-w-0 space-y-4 lg:col-span-12'}>
        <div className="flex flex-wrap gap-2">
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFolder(f.id)}
              className={`min-h-[38px] h-10 shrink-0 rounded-lg px-3.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                folder === f.id ? 'bg-[#8f3855] text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length) void uploadFiles(e.dataTransfer.files);
          }}
          onClick={() => fileRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-4 sm:p-6 text-center ${
            dragging ? 'border-[#8f3855] bg-[#8f3855]/5' : 'border-slate-300 bg-white'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void uploadFiles(e.target.files);
            }}
          />
          <UploadCloud className="mx-auto h-8 w-8 text-[#8f3855]" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {uploading ? 'Đang tải lên...' : 'Kéo thả nhiều ảnh vào đây hoặc bấm để chọn tệp'}
          </p>
          <p className="text-xs text-slate-500">
            Tải vào thư mục: {folder === 'all' ? 'products' : folder}/ · JPG, PNG, WebP, AVIF · tối đa 5MB/ảnh
          </p>
          <div className="mt-3 grid grid-cols-1 gap-1.5 rounded-lg border border-[#e6d5dc] bg-white/90 px-3 py-2 text-left text-[11px] text-[#5c3040] sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <strong>Hero Banner:</strong> {ADMIN_IMAGE_SPECS.heroBanner.recommendedSize}
            </div>
            <div>
              <strong>Sản phẩm:</strong> {ADMIN_IMAGE_SPECS.productGallery.recommendedSize}
            </div>
            <div>
              <strong>Bìa Blog:</strong> {ADMIN_IMAGE_SPECS.blogCover.recommendedSize}
            </div>
            <div>
              <strong>Danh mục / Mục Home:</strong> {ADMIN_IMAGE_SPECS.homeBanner.recommendedSize}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 w-full flex-1 sm:min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3.5 text-sm"
              placeholder="Tìm theo tên tệp..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="button" onClick={() => void load(false)} disabled={loading} className={`${secondary} min-h-[38px]`}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
          <button
            type="button"
            onClick={() => {
              setMultiSelect((m) => !m);
              setSelectedKeys([]);
            }}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-xs sm:text-sm font-semibold whitespace-nowrap ${
              multiSelect
                ? 'border-[#8f3855] bg-[#faf1f4] text-[#8f3855]'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {multiSelect ? 'Tắt chọn nhiều' : 'Chọn nhiều ảnh'}
          </button>
          <span className="inline-flex h-10 shrink-0 items-center text-xs text-slate-500">{visible.length} ảnh</span>
        </div>

        {multiSelect && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#8f3855]/30 bg-[#faf1f4] px-4 py-2.5 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#8f3855]">
              <input
                type="checkbox"
                checked={
                  visible.length > 0 && visible.every((i) => selectedKeys.includes(i.key))
                }
                onChange={(e) =>
                  setSelectedKeys(e.target.checked ? visible.map((i) => i.key) : [])
                }
                className="h-4 w-4 accent-[#8f3855]"
              />
              <span>
                {selectedKeys.length > 0
                  ? `Đã chọn ${selectedKeys.length} ảnh`
                  : `Chọn tất cả (${visible.length} ảnh)`}
              </span>
            </label>
            {selectedKeys.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleBulkCopyUrls()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy {selectedKeys.length} URL
                </button>
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={() => void handleBulkDeleteMedia()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Xóa {selectedKeys.length} ảnh R2
                </button>
              </div>
            )}
          </div>
        )}

        {visible.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            {loading ? 'Đang tải...' : 'Chưa có ảnh nào.'}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {visible.map((it) => {
              const isChecked = selectedKeys.includes(it.key);
              return (
              <button
                key={it.key}
                type="button"
                onClick={() => (multiSelect ? toggleKey(it.key) : setSelected(it))}
                className={`relative overflow-hidden rounded-xl border bg-white text-left transition ${
                  isChecked || selected?.key === it.key
                    ? 'border-[#8f3855] ring-2 ring-[#8f3855]/30'
                    : 'border-slate-200'
                }`}
              >
                {multiSelect && (
                  <span
                    className={`absolute top-2 left-2 z-10 flex h-5 w-5 items-center justify-center rounded-md border text-[10px] font-bold ${
                      isChecked
                        ? 'border-[#8f3855] bg-[#8f3855] text-white'
                        : 'border-slate-300 bg-white/90 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                )}
                <div className="aspect-square bg-slate-50">
                  <img src={it.url} alt={it.key} loading="lazy" className="h-full w-full object-cover" />
                </div>
                <p className="truncate px-2 py-1.5 text-[11px] text-slate-600">{it.key.split('/').pop()}</p>
              </button>
              );
            })}
          </div>
        )}

        {more && (
          <div className="text-center">
            <button type="button" disabled={loading} onClick={() => void load(true, cursor)} className={secondary}>
              {loading ? 'Đang tải...' : 'Tải thêm'}
            </button>
          </div>
        )}
      </div>

      {selected && (
        <>
          {/* Desktop sticky sidebar */}
          <aside className="hidden lg:block lg:col-span-4">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:sticky lg:top-20">
              {selectedDetails}
            </div>
          </aside>

          {/* Mobile & Tablet bottom-sheet / modal overlay */}
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4 lg:hidden"
            onClick={() => setSelected(null)}
          >
            <div
              className="max-h-[90dvh] w-full space-y-3 overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-5"
              onClick={(e) => e.stopPropagation()}
            >
              {selectedDetails}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
