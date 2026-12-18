import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Images, Star, Trash2, UploadCloud, X, ZoomIn } from 'lucide-react';
import { ADMIN_IMAGE_SPECS, inspectImageFileAgainstSpec } from '../../lib/admin/image-specs';

interface Props {
  images: string[];
  onChange: (next: string[]) => void;
  onToast: (msg: string) => void;
  folder?: string;
}

interface MediaItem {
  key: string;
  url: string;
}

function parseMediaItems(data: unknown): MediaItem[] {
  const raw = data as { items?: unknown; objects?: unknown; files?: unknown; media?: unknown };
  const list = [raw.items, raw.objects, raw.files, raw.media].find(Array.isArray) as unknown[] | undefined;
  if (!list) return [];
  const out: MediaItem[] = [];
  for (const entry of list) {
    if (typeof entry === 'string') {
      out.push({ key: entry, url: entry.startsWith('/') || entry.startsWith('http') ? entry : `/api/media/${entry}` });
    } else if (entry && typeof entry === 'object') {
      const e = entry as { key?: string; url?: string };
      const key = e.key ?? e.url ?? '';
      if (!key) continue;
      out.push({ key, url: e.url ?? `/api/media/${key}` });
    }
  }
  return out;
}

export default function AdminProductMediaManager({ images, onChange, onToast, folder = 'products' }: Props) {
  const [dragOverZone, setDragOverZone] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaSearch, setMediaSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const uploadFiles = async (files: File[]) => {
    const list = files.filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      onToast('Vui lòng chọn file ảnh hợp lệ.');
      return;
    }
    let next = [...imagesRef.current];
    let ok = 0;
    const warnings: string[] = [];
    for (let i = 0; i < list.length; i++) {
      setProgress({ current: i + 1, total: list.length });
      try {
        const check = await inspectImageFileAgainstSpec(list[i], 'productGallery');
        if (check?.warningVi) warnings.push(check.warningVi);
        const fd = new FormData();
        fd.append('file', list[i]);
        fd.append('folder', folder);
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const data = (await res.json()) as { ok?: boolean; url?: string; error?: string };
        if (!res.ok || !data.ok || !data.url) {
          onToast(`Lỗi tải "${list[i].name}": ${data.error ?? 'không rõ nguyên nhân'}`);
          continue;
        }
        next = [...next, data.url];
        ok++;
        onChange(next);
      } catch {
        onToast(`Lỗi mạng khi tải "${list[i].name}".`);
      }
    }
    setProgress(null);
    if (ok) {
      onToast(
        warnings.length > 0
          ? `Đã tải ${ok}/${list.length} ảnh. ${warnings[0]}`
          : `Đã tải lên ${ok}/${list.length} ảnh đúng chuẩn.`,
      );
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const remove = (index: number) => onChange(images.filter((_, i) => i !== index));

  const addUrl = () => {
    const url = urlInput.trim();
    if (!url) return;
    if (!/^(https?:\/\/|\/)/i.test(url)) {
      onToast('Đường dẫn ảnh phải bắt đầu bằng http(s):// hoặc /');
      return;
    }
    if (images.includes(url)) {
      onToast('Ảnh này đã có trong sản phẩm.');
      return;
    }
    onChange([...images, url]);
    setUrlInput('');
  };

  const openPicker = async () => {
    setPickerOpen(true);
    setMediaLoading(true);
    try {
      const res = await fetch('/api/admin/media?prefix=products/&limit=80');
      if (!res.ok) throw new Error('bad');
      setMedia(parseMediaItems(await res.json()));
    } catch {
      onToast('Không tải được kho ảnh R2.');
      setMedia([]);
    } finally {
      setMediaLoading(false);
    }
  };

  const toggleMedia = (url: string) => {
    onChange(images.includes(url) ? images.filter((u) => u !== url) : [...images, url]);
  };

  const filteredMedia = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return q ? media.filter((m) => m.key.toLowerCase().includes(q)) : media;
  }, [media, mediaSearch]);

  const btn =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40';

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          if (dragIndex === null) {
            e.preventDefault();
            setDragOverZone(true);
          }
        }}
        onDragLeave={() => setDragOverZone(false)}
        onDrop={(e) => {
          if (dragIndex !== null) return;
          e.preventDefault();
          setDragOverZone(false);
          void uploadFiles(Array.from(e.dataTransfer.files));
        }}
        className={`rounded-xl border-2 border-dashed p-5 text-center ${
          dragOverZone ? 'border-[#8f3855] bg-[#8f3855]/5' : 'border-slate-300 bg-slate-50'
        }`}
      >
        <UploadCloud className="mx-auto h-7 w-7 text-[#8f3855]" />
        <p className="mt-1 text-sm font-medium text-slate-700">
          {progress ? `Đang tải ảnh ${progress.current}/${progress.total}...` : 'Kéo thả nhiều ảnh vào đây hoặc bấm để chọn'}
        </p>
        <p className="text-xs text-slate-500">
          Chuẩn ảnh SP: <strong>{ADMIN_IMAGE_SPECS.productGallery.recommendedSize}</strong> · Tỷ lệ{' '}
          {ADMIN_IMAGE_SPECS.productGallery.aspectRatioLabel} · {ADMIN_IMAGE_SPECS.productGallery.formatLabel} (
          {ADMIN_IMAGE_SPECS.productGallery.maxSizeLabel})
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={!!progress}
            onClick={() => fileRef.current?.click()}
            className="h-10 rounded-lg bg-[#8f3855] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            Chọn ảnh từ máy
          </button>
          <button
            type="button"
            onClick={() => void openPicker()}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Images className="h-4 w-4" /> Chọn từ kho ảnh R2
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            void uploadFiles(files);
          }}
        />
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addUrl();
            }
          }}
          placeholder="Dán đường dẫn ảnh (URL)"
          className="h-10 min-w-0 w-full flex-1 rounded-lg border border-slate-300 px-3.5 text-sm"
        />
        <button
          type="button"
          onClick={addUrl}
          className="h-10 rounded-lg border border-[#8f3855] px-4 text-sm font-semibold text-[#8f3855] hover:bg-[#8f3855]/5"
        >
          Thêm URL
        </button>
      </div>

      {images.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
          Chưa có ảnh nào. Ảnh đầu tiên sẽ là ảnh bìa.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((src, index) => (
            <div
              key={`${src}-${index}`}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                setOverIndex(index);
              }}
              onDrop={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                move(dragIndex, index);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={`overflow-hidden rounded-xl border bg-white ${
                overIndex === index && dragIndex !== index
                  ? 'border-[#8f3855] ring-2 ring-[#8f3855]/40'
                  : 'border-slate-200'
              } ${dragIndex === index ? 'opacity-50' : ''}`}
            >
              <div className="relative aspect-square bg-slate-100">
                <img src={src} alt={`Ảnh sản phẩm ${index + 1}`} className="h-full w-full object-cover" loading="lazy" />
                {index === 0 && (
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-[#8f3855] px-2 py-0.5 text-[10px] font-bold text-white">
                    ẢNH BÌA
                  </span>
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-1 p-1.5">
                <button type="button" title="Dịch sang trái" className={btn} disabled={index === 0} onClick={() => move(index, index - 1)}>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="button" title="Dịch sang phải" className={btn} disabled={index === images.length - 1} onClick={() => move(index, index + 1)}>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button type="button" title="Đặt ảnh bìa" className={btn} disabled={index === 0} onClick={() => move(index, 0)}>
                  <Star className="h-4 w-4" />
                </button>
                <button type="button" title="Phóng to" className={btn} onClick={() => setPreview(src)}>
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button type="button" title="Xóa" className={`${btn} text-red-600`} onClick={() => remove(index)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" onClick={() => setPreview(null)}>
          <button type="button" aria-label="Đóng" className="absolute right-4 top-4 rounded-lg bg-white p-2" onClick={() => setPreview(null)}>
            <X className="h-5 w-5" />
          </button>
          <img src={preview} alt="Xem trước" className="max-h-full max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      {pickerOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={() => setPickerOpen(false)}>
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center gap-2">
              <h3 className="flex-1 text-base font-semibold text-slate-800">Kho ảnh R2 ({filteredMedia.length})</h3>
              <button type="button" aria-label="Đóng" className={btn} onClick={() => setPickerOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              value={mediaSearch}
              onChange={(e) => setMediaSearch(e.target.value)}
              placeholder="Tìm theo tên file / slug..."
              className="mb-3 h-10 rounded-lg border border-slate-300 px-3.5 text-sm"
            />
            <div className="min-h-[200px] flex-1 overflow-y-auto">
              {mediaLoading ? (
                <p className="p-6 text-center text-sm text-slate-500">Đang tải kho ảnh...</p>
              ) : filteredMedia.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">Không có ảnh phù hợp.</p>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {filteredMedia.map((m) => {
                    const added = images.includes(m.url);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => toggleMedia(m.url)}
                        className={`relative overflow-hidden rounded-xl border-2 text-left ${added ? 'border-[#8f3855]' : 'border-slate-200'}`}
                      >
                        <img src={m.url} alt={m.key} loading="lazy" className="aspect-square w-full object-cover" />
                        {added && (
                          <span className="absolute right-1.5 top-1.5 rounded-full bg-[#8f3855] p-1 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <span className="block truncate px-1.5 py-1 text-[10px] text-slate-600">{m.key.split('/').pop()}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="mt-3 text-right">
              <button type="button" onClick={() => setPickerOpen(false)} className="h-10 rounded-lg bg-[#8f3855] px-5 text-sm font-semibold text-white">
                Xong
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
