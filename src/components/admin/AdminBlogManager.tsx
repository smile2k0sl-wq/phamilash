import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ExternalLink, ImagePlus, Loader2, Maximize2, Minimize2, Plus, RefreshCw, Save, Search, Sparkles, Trash2, X } from 'lucide-react';
import type { Product } from '../../lib/types';
import { ADMIN_IMAGE_SPECS, inspectImageFileAgainstSpec } from '../../lib/admin/image-specs';

interface Props {
  products: Product[];
  onToast: (msg: string) => void;
}

interface FaqItem {
  question: string;
  answer: string;
}

interface Article {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  bodyMarkdown: string;
  coverImageUrl: string;
  category: string;
  author: string;
  publishedAt: string;
  status: 'published' | 'draft';
  readTimeMinutes: number;
  focusKeyword: string;
  seoTitle: string;
  seoDescription: string;
  keyTakeaways: string[];
  faq: FaqItem[];
  relatedProductSlugs: string[];
}

interface MediaItem {
  key: string;
  url: string;
}

const CATEGORIES = [
  'Lash Mapping',
  'Product Guide',
  'Retention Science',
  'Salon Business',
  'Wholesale Tips',
  'Lash Education',
];

const input = 'h-10 w-full rounded-lg border border-slate-300 px-3.5 text-sm';
const textarea = 'w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm';
const primary =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8f3855] px-4 text-sm font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50';
const secondary =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50';
const card = 'rounded-xl border border-slate-200 bg-white p-4 sm:p-6';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const todayIso = () => new Date().toISOString().slice(0, 10);

const emptyArticle = (): Article => ({
  slug: '',
  title: '',
  excerpt: '',
  bodyMarkdown: '',
  coverImageUrl: '',
  category: CATEGORIES[0],
  author: 'Phami Lash Pro Education',
  publishedAt: todayIso(),
  status: 'draft',
  readTimeMinutes: 1,
  focusKeyword: '',
  seoTitle: '',
  seoDescription: '',
  keyTakeaways: [],
  faq: [],
  relatedProductSlugs: [],
});

const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-xs font-medium text-slate-600">
      <span className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate" title={label}>{label}</span>
        {hint}
      </span>
      {children}
    </label>
  );
}

function Counter({ value, min, max }: { value: number; min: number; max: number }) {
  const ok = value >= min && value <= max;
  return (
    <span className={`font-semibold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>
      {value}/{max}
    </span>
  );
}

/* ---------- Minimal markdown preview (no raw HTML injection) ---------- */

function renderInline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${n++}`;
    if (m[2] !== undefined && m[3]) {
      out.push(<img key={k} src={m[3]} alt={m[2]} className="my-3 max-h-80 rounded-xl" />);
    } else if (m[4] && m[5]) {
      out.push(
        <a key={k} href={m[5]} className="text-[#8f3855] underline" target="_blank" rel="noopener noreferrer">
          {m[4]}
        </a>,
      );
    } else if (m[6]) {
      out.push(<strong key={k}>{m[6]}</strong>);
    } else if (m[7]) {
      out.push(<em key={k}>{m[7]}</em>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MarkdownPreview({ source }: { source: string }) {
  const lines = source.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = `b${b++}`;
    if (!line.trim()) {
      i++;
    } else if (/^###\s+/.test(line)) {
      blocks.push(
        <h3 key={key} className="mb-2 mt-4 text-lg font-bold text-slate-900">
          {renderInline(line.replace(/^###\s+/, ''), key)}
        </h3>,
      );
      i++;
    } else if (/^##\s+/.test(line)) {
      blocks.push(
        <h2 key={key} className="mb-2 mt-5 text-xl font-bold text-slate-900">
          {renderInline(line.replace(/^##\s+/, ''), key)}
        </h2>,
      );
      i++;
    } else if (/^#\s+/.test(line)) {
      blocks.push(
        <h1 key={key} className="mb-2 mt-5 text-2xl font-bold text-slate-900">
          {renderInline(line.replace(/^#\s+/, ''), key)}
        </h1>,
      );
      i++;
    } else if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(
        <blockquote key={key} className="my-3 rounded-lg border-l-4 border-[#8f3855] bg-[#8f3855]/5 p-3 text-sm text-slate-800">
          {renderInline(buf.join(' '), key)}
        </blockquote>,
      );
    } else if (/^\s*[-*]\s+/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      blocks.push(
        <ul key={key} className="my-2 list-disc space-y-1 pl-6 text-sm text-slate-800">
          {buf.map((t, idx) => (
            <li key={idx}>{renderInline(t, `${key}-${idx}`)}</li>
          ))}
        </ul>,
      );
    } else if (/^\s*\d+\.\s+/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*\d+\.\s+/, ''));
      blocks.push(
        <ol key={key} className="my-2 list-decimal space-y-1 pl-6 text-sm text-slate-800">
          {buf.map((t, idx) => (
            <li key={idx}>{renderInline(t, `${key}-${idx}`)}</li>
          ))}
        </ol>,
      );
    } else if (line.trim().startsWith('|')) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) buf.push(lines[i++]);
      const cells = (r: string) =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const rows = buf.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r) || !r.includes('-')).map(cells);
      const head = rows[0] ?? [];
      const body = rows.slice(1);
      blocks.push(
        <div key={key} className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {head.map((h, idx) => (
                  <th key={idx} className="border border-slate-300 bg-slate-50 px-3 py-1.5 text-left">
                    {renderInline(h, `${key}h${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, ci) => (
                    <td key={ci} className="border border-slate-300 px-3 py-1.5">
                      {renderInline(c, `${key}r${ri}c${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else {
      const buf: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,3}\s|>|\s*[-*]\s|\s*\d+\.\s|\|)/.test(lines[i])
      ) {
        buf.push(lines[i++]);
      }
      if (buf.length === 0) {
        i++;
      } else {
        blocks.push(
          <p key={key} className="my-2 text-sm leading-relaxed text-slate-800">
            {renderInline(buf.join(' '), key)}
          </p>,
        );
      }
    }
  }
  if (blocks.length === 0) return <p className="text-sm text-slate-500">Chưa có nội dung để xem trước.</p>;
  return <div>{blocks}</div>;
}

/* ---------- Component ---------- */

export default function AdminBlogManager({ products, onToast }: Props) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [catFilter, setCatFilter] = useState('all');

  const [form, setForm] = useState<Article>(emptyArticle());
  const [slugTouched, setSlugTouched] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [mobileShowEditor, setMobileShowEditor] = useState(false);
  const [focusEditor, setFocusEditor] = useState(false);
  const [selectedArticleIds, setSelectedArticleIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const handleBulkArticles = async (action: 'published' | 'draft' | 'delete') => {
    if (!selectedArticleIds.length) return;
    if (action === 'delete' && !window.confirm(`Xóa vĩnh viễn ${selectedArticleIds.length} bài viết đã chọn?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'delete'
            ? { action: 'articles_delete', ids: selectedArticleIds }
            : { action: 'articles_status', ids: selectedArticleIds, status: action },
        ),
      });
      if (res.ok) {
        onToast(
          action === 'delete'
            ? `Đã xóa ${selectedArticleIds.length} bài viết.`
            : action === 'published'
              ? `Đã xuất bản ${selectedArticleIds.length} bài viết.`
              : `Đã chuyển ${selectedArticleIds.length} bài về Bản nháp.`,
        );
        setSelectedArticleIds([]);
        await load();
      } else {
        onToast('Thao tác hàng loạt bài viết thất bại.');
      }
    } finally {
      setBulkBusy(false);
    }
  };
  const [productSearch, setProductSearch] = useState('');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerItems, setPickerItems] = useState<MediaItem[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'cover' | 'body'>('cover');

  const [aiTopic, setAiTopic] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  const coverRef = useRef<HTMLInputElement>(null);
  const bodyImgRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const set = <K extends keyof Article>(k: K, v: Article[K]) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/articles');
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        articles?: Article[];
        items?: Article[];
      };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Không tải được danh sách bài viết.');
        return;
      }
      setArticles(data.articles ?? data.items ?? []);
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q);
    });
  }, [articles, search, statusFilter, catFilter]);

  const counts = useMemo(
    () => ({
      all: articles.length,
      published: articles.filter((a) => a.status === 'published').length,
      draft: articles.filter((a) => a.status === 'draft').length,
    }),
    [articles],
  );

  const scrollToTopOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openArticle = (a: Article) => {
    setForm({
      ...emptyArticle(),
      ...a,
      publishedAt: (a.publishedAt ?? '').slice(0, 10) || todayIso(),
      keyTakeaways: a.keyTakeaways ?? [],
      faq: a.faq ?? [],
      relatedProductSlugs: a.relatedProductSlugs ?? [],
    });
    setSlugTouched(true);
    setMode('edit');
    setMobileShowEditor(true);
    scrollToTopOnMobile();
  };

  const newArticle = (openOnMobile = true) => {
    setForm(emptyArticle());
    setSlugTouched(false);
    setMode('edit');
    if (openOnMobile) {
      setMobileShowEditor(true);
      scrollToTopOnMobile();
    } else {
      setMobileShowEditor(false);
    }
  };

  /* ----- upload helpers ----- */
  const uploadImage = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'blog');
    try {
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !data.ok || !data.url) {
        onToast(data.error ?? 'Tải ảnh thất bại.');
        return null;
      }
      return data.url;
    } catch {
      onToast('Lỗi mạng khi tải ảnh.');
      return null;
    }
  };

  const uploadCover = async (file: File) => {
    setUploading(true);
    const check = await inspectImageFileAgainstSpec(file, 'blogCover');
    const url = await uploadImage(file);
    setUploading(false);
    if (coverRef.current) coverRef.current.value = '';
    if (url) {
      set('coverImageUrl', url);
      onToast(
        check?.warningVi
          ? `Đã tải ảnh bìa lên R2. ${check.warningVi}`
          : `Đã tải ảnh bìa (${check ? `${check.width}×${check.height}px` : 'chuẩn'}) lên R2.`,
      );
    }
  };

  /* ----- editor ----- */
  const insertText = (before: string, after = '', placeholder = '') => {
    const ta = bodyRef.current;
    const text = form.bodyMarkdown;
    if (!ta) {
      set('bodyMarkdown', `${text}${text && !text.endsWith('\n') ? '\n' : ''}${before}${placeholder}${after}`);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = text.slice(start, end) || placeholder;
    const next = text.slice(0, start) + before + selected + after + text.slice(end);
    set('bodyMarkdown', next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + before.length;
      ta.setSelectionRange(pos, pos + selected.length);
    });
  };

  const insertBlock = (block: string) => {
    const ta = bodyRef.current;
    const text = form.bodyMarkdown;
    const pos = ta ? ta.selectionStart : text.length;
    const lead = pos > 0 && text[pos - 1] !== '\n' ? '\n\n' : '';
    const next = text.slice(0, pos) + lead + block + '\n\n' + text.slice(ta ? ta.selectionEnd : pos);
    set('bodyMarkdown', next);
  };

  const insertLink = () => {
    const url = window.prompt('Nhập đường dẫn liên kết (URL):', 'https://');
    if (!url) return;
    insertText('[', `](${url})`, 'văn bản liên kết');
  };

  const insertBodyImage = async (file: File) => {
    setUploading(true);
    const url = await uploadImage(file);
    setUploading(false);
    if (bodyImgRef.current) bodyImgRef.current.value = '';
    if (url) {
      insertBlock(`![${file.name.replace(/\.[^.]+$/, '')}](${url})`);
      onToast('Đã chèn ảnh vào bài viết.');
    }
  };

  /* ----- R2 picker ----- */
  const openPicker = async (target: 'cover' | 'body') => {
    setPickerTarget(target);
    setPickerOpen(true);
    setPickerLoading(true);
    try {
      const res = await fetch('/api/admin/media?prefix=blog/&limit=100');
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; items?: MediaItem[]; error?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Không tải được kho R2.');
        return;
      }
      setPickerItems(data.items ?? []);
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setPickerLoading(false);
    }
  };

  const pick = (it: MediaItem) => {
    if (pickerTarget === 'cover') set('coverImageUrl', it.url);
    else insertBlock(`![${it.key.split('/').pop() ?? 'image'}](${it.url})`);
    setPickerOpen(false);
  };

  /* ----- SEO / GEO score ----- */
  const seo = useMemo(() => {
    const kw = form.focusKeyword.trim().toLowerCase();
    const title = (form.seoTitle || form.title).trim();
    const meta = form.seoDescription.trim();
    const body = form.bodyMarkdown.toLowerCase();
    const checks: Array<{ ok: boolean; label: string }> = [
      { ok: !!kw && title.toLowerCase().includes(kw), label: 'Từ khóa chính có trong tiêu đề' },
      { ok: !!kw && form.slug.toLowerCase().includes(slugify(kw)), label: 'Từ khóa chính có trong đường dẫn (slug)' },
      { ok: !!kw && meta.toLowerCase().includes(kw), label: 'Từ khóa chính có trong mô tả meta' },
      { ok: !!kw && body.includes(kw), label: 'Từ khóa chính có trong nội dung bài' },
      { ok: title.length >= 40 && title.length <= 65, label: 'Độ dài tiêu đề SEO 40–65 ký tự' },
      { ok: meta.length >= 110 && meta.length <= 165, label: 'Độ dài mô tả meta 110–165 ký tự' },
      { ok: wordCount(form.bodyMarkdown) >= 400, label: 'Nội dung từ 400 từ trở lên' },
      { ok: /^#{2,3}\s+\S/m.test(form.bodyMarkdown), label: 'Có thẻ tiêu đề phụ H2/H3' },
      { ok: !!form.coverImageUrl, label: 'Có ảnh bìa bài viết' },
      { ok: form.keyTakeaways.some((t) => t.trim()), label: 'Có khối GEO Tóm tắt chuyên gia (Key Takeaways)' },
      { ok: form.faq.some((f) => f.question.trim() && f.answer.trim()), label: 'Có mục FAQ (Hỏi & Đáp)' },
    ];
    const passed = checks.filter((c) => c.ok).length;
    return { checks, score: Math.round((passed / checks.length) * 100) };
  }, [form]);

  const scoreColor = seo.score >= 80 ? 'text-emerald-600' : seo.score >= 50 ? 'text-amber-600' : 'text-red-600';

  const generateAiBlogDraft = async () => {
    const topic = aiTopic.trim() || form.title.trim();
    if (!topic) {
      onToast('Nhập chủ đề bài viết (VN hoặc EN) để AI soạn bài SEO/GEO.');
      return;
    }
    setAiGenerating(true);
    try {
      const res = await fetch('/api/admin/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'blog_geo_draft',
          topic,
          category: form.category,
          focusKeyword: form.focusKeyword.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        provider?: string;
        title?: string;
        slug?: string;
        excerpt?: string;
        focusKeyword?: string;
        seoTitle?: string;
        seoDescription?: string;
        bodyMarkdown?: string;
        keyTakeaways?: string[];
        faq?: FaqItem[];
      };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'AI tạo bài viết thất bại.');
        return;
      }
      setForm((prev) => ({
        ...prev,
        title: data.title ?? prev.title,
        slug: data.slug ? slugify(data.slug) : data.title ? slugify(data.title) : prev.slug,
        excerpt: data.excerpt ?? prev.excerpt,
        bodyMarkdown: data.bodyMarkdown ?? prev.bodyMarkdown,
        focusKeyword: data.focusKeyword ?? prev.focusKeyword,
        seoTitle: data.seoTitle ?? prev.seoTitle,
        seoDescription: data.seoDescription ?? prev.seoDescription,
        keyTakeaways: Array.isArray(data.keyTakeaways) ? data.keyTakeaways : prev.keyTakeaways,
        faq: Array.isArray(data.faq) ? data.faq : prev.faq,
      }));
      setSlugTouched(true);
      setMode('edit');
      const engineLabel =
        data.provider === 'gemini'
          ? 'Gemini 2.5 Flash'
          : data.provider === 'cloudflare-workers-ai'
            ? 'Cloudflare Workers AI'
            : data.provider ?? 'AI Studio';
      onToast(`Đã tạo bài Blog + FAQ GEO hoàn chỉnh bằng ${engineLabel}!`);
    } catch {
      onToast('Lỗi mạng khi gọi AI soạn bài.');
    } finally {
      setAiGenerating(false);
    }
  };

  /* ----- save / delete ----- */
  const save = async () => {
    const title = form.title.trim();
    const slug = (form.slug.trim() || slugify(title)).trim();
    if (!title || !slug) {
      onToast('Cần nhập Tiêu đề và Slug.');
      return;
    }
    setSaving(true);
    try {
      const payload: Article = {
        ...form,
        title,
        slug,
        readTimeMinutes: Math.max(1, Math.ceil(wordCount(form.bodyMarkdown) / 220)),
        keyTakeaways: form.keyTakeaways.map((t) => t.trim()).filter(Boolean),
        faq: form.faq.filter((f) => f.question.trim() && f.answer.trim()),
        relatedProductSlugs: form.relatedProductSlugs.slice(0, 4),
      };
      const res = await fetch('/api/admin/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        id?: string;
        article?: { id?: string };
      };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Lưu bài viết thất bại.');
        return;
      }
      onToast(data.message ?? 'Đã lưu bài viết.');
      setForm((f) => ({ ...f, slug, id: f.id ?? data.article?.id ?? data.id }));
      setSlugTouched(true);
      await load();
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: Article) => {
    if (!window.confirm(`Xóa bài viết "${a.title}"?`)) return;
    try {
      const res = await fetch(`/api/admin/articles?id=${encodeURIComponent(a.id ?? a.slug)}`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Xóa bài viết thất bại.');
        return;
      }
      onToast(data.message ?? 'Đã xóa bài viết.');
      if (form.id === a.id && form.slug === a.slug) newArticle(false);
      await load();
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    }
  };

  /* ----- shoppable products ----- */
  const productMatches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) => !form.relatedProductSlugs.includes(p.slug) && (p.title.toLowerCase().includes(q) || p.slug.includes(q)),
      )
      .slice(0, 6);
  }, [products, productSearch, form.relatedProductSlugs]);

  const attached = form.relatedProductSlugs
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p): p is Product => Boolean(p));

  const serpTitle = (form.seoTitle || form.title || 'Tiêu đề bài viết').slice(0, 70);
  const wc = wordCount(form.bodyMarkdown);

  const toolBtn =
    'inline-flex h-9 shrink-0 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50';

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
      {/* ---------------- Left: post list ---------------- */}
      <div
        className={`${
          mobileShowEditor
            ? 'hidden'
            : focusEditor
              ? 'block lg:hidden'
              : 'block'
        } min-w-0 space-y-3 lg:sticky lg:top-[72px] lg:w-[300px] lg:shrink-0 xl:w-[320px]`}
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 flex-1 text-sm font-semibold text-slate-800">Bài viết ({articles.length})</h3>
            <button type="button" title="Tải lại" onClick={() => void load()} className={`${secondary} !px-3`}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button type="button" onClick={() => newArticle(true)} className={primary}>
              <Plus className="h-4 w-4" /> Viết bài mới
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3.5 text-sm"
              placeholder="Tìm tiêu đề, slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', 'Tất cả'],
                ['published', 'Đã xuất bản'],
                ['draft', 'Bản nháp'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`h-9 shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                  statusFilter === id ? 'bg-[#8f3855] text-white' : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                {label} ({counts[id]})
              </button>
            ))}
          </div>
          <select className={`${input} pr-8`} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">Tất cả danh mục</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px]">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={
                  filtered.length > 0 &&
                  filtered.every((a) => selectedArticleIds.includes(a.id ?? a.slug))
                }
                onChange={(e) =>
                  setSelectedArticleIds(
                    e.target.checked ? filtered.map((a) => a.id ?? a.slug) : [],
                  )
                }
                className="accent-[#8f3855]"
              />
              <span>
                {selectedArticleIds.length > 0
                  ? `Đã chọn ${selectedArticleIds.length} bài`
                  : `Chọn tất cả (${filtered.length})`}
              </span>
            </label>
            {selectedArticleIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkArticles('published')}
                  className="rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                >
                  Xuất bản
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkArticles('draft')}
                  className="rounded-md bg-amber-600 px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                >
                  Nháp
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkArticles('delete')}
                  className="rounded-md bg-red-600 px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                >
                  Xóa
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {filtered.length === 0 ? (
            <p className={`${card} text-center text-sm text-slate-500`}>
              {loading ? 'Đang tải...' : 'Không có bài viết phù hợp.'}
            </p>
          ) : (
            filtered.map((a) => {
              const keyId = a.id ?? a.slug;
              const isChecked = selectedArticleIds.includes(keyId);
              return (
              <div
                key={keyId}
                className={`flex gap-2.5 rounded-xl border bg-white p-3 ${
                  isChecked || form.slug === a.slug
                    ? 'border-[#8f3855] ring-1 ring-[#8f3855]/30'
                    : 'border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  aria-label={`Chọn bài ${a.title}`}
                  onChange={() =>
                    setSelectedArticleIds((prev) =>
                      prev.includes(keyId) ? prev.filter((x) => x !== keyId) : [...prev, keyId],
                    )
                  }
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#8f3855]"
                />
                <button type="button" onClick={() => openArticle(a)} className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {a.coverImageUrl ? <img src={a.coverImageUrl} alt="" className="h-full w-full object-cover" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => openArticle(a)} className="block w-full text-left">
                    <p className="line-clamp-2 text-sm font-semibold text-slate-900">{a.title}</p>
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-semibold ${
                        a.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {a.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'}
                    </span>
                    <span>{a.category}</span>
                    <span>· {a.readTimeMinutes} phút đọc</span>
                    <span>· {(a.publishedAt ?? '').slice(0, 10)}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <a
                      href={`/blogs/news/${a.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Xem bài
                    </a>
                    <button
                      type="button"
                      onClick={() => void remove(a)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-semibold text-red-600 whitespace-nowrap hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Xóa
                    </button>
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>
      </div>

      {/* ---------------- Right: editor ---------------- */}
      <div className={`${mobileShowEditor ? 'block' : 'hidden lg:block'} min-w-0 flex-1 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileShowEditor(false)}
            className="lg:hidden inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 whitespace-nowrap hover:bg-slate-50"
          >
            ← Quay lại danh sách bài viết
          </button>
          <button
            type="button"
            onClick={() => setFocusEditor((v) => !v)}
            className={`hidden h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition lg:inline-flex ${
              focusEditor
                ? 'border-[#8f3855] bg-[#faf1f4] text-[#8f3855]'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
            }`}
          >
            {focusEditor ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" /> Hiện danh sách bài viết
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" /> Mở rộng khung soạn thảo
              </>
            )}
          </button>
        </div>

        {/* AI Soạn bài Blog + FAQ GEO */}
        <div className="rounded-xl border border-[#8f3855]/25 bg-gradient-to-r from-[#fff5f8] via-white to-[#fff5f8] p-4 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#8f3855]">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>AI Soạn bài Blog + FAQ GEO (Tiếng Anh chuẩn quốc tế)</span>
            </div>
            <span className="text-[11px] text-slate-500">
              Nhập chủ đề VN hoặc EN — AI tự điền bài Markdown, SEO Meta, Key Takeaways &amp; FAQ
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              className={`${input} min-w-0 w-full flex-1 bg-white sm:min-w-[240px]`}
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void generateAiBlogDraft();
                }
              }}
              placeholder="VD: So sánh mi fan chân ngắn & chân dài cho thợ mới"
            />
            <button
              type="button"
              disabled={aiGenerating}
              onClick={() => void generateAiBlogDraft()}
              className={primary}
            >
              {aiGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {aiGenerating ? 'Đang soạn bài...' : '✨ AI Tạo bài SEO/GEO'}
            </button>
          </div>
        </div>

        <div className={`${card} space-y-3`}>
          <h3 className="text-sm font-semibold text-slate-800">{form.id ? 'Chỉnh sửa bài viết' : 'Bài viết mới'}</h3>
          <Field label="Tiêu đề bài viết (EN)">
            <input
              className={input}
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }));
              }}
              placeholder="How to choose the right lash curl for every eye shape"
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 items-end">
            <Field label="Đường dẫn Slug">
              <input
                className={input}
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set('slug', slugify(e.target.value));
                }}
              />
            </Field>
            <Field label="Danh mục">
              <select className={`${input} pr-8`} value={form.category} onChange={(e) => set('category', e.target.value)}>
                {form.category && !CATEGORIES.includes(form.category) && (
                  <option value={form.category}>{form.category}</option>
                )}
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tác giả">
              <input className={input} value={form.author} onChange={(e) => set('author', e.target.value)} />
            </Field>
            <Field label="Ngày đăng">
              <input
                type="date"
                className={input}
                value={form.publishedAt.slice(0, 10)}
                onChange={(e) => set('publishedAt', e.target.value)}
              />
            </Field>
            <Field label="Trạng thái">
              <select
                className={`${input} pr-8`}
                value={form.status}
                onChange={(e) => set('status', e.target.value === 'published' ? 'published' : 'draft')}
              >
                <option value="published">Xuất bản ngay</option>
                <option value="draft">Bản nháp</option>
              </select>
            </Field>
          </div>
        </div>

        {/* Cover image */}
        <div className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Ảnh bìa bài viết (Cover Image R2)</h3>
            <span className="rounded-full bg-[#fdf7f9] px-2.5 py-0.5 text-[11px] font-medium text-[#5c3040] ring-1 ring-[#e6d5dc]">
              Chuẩn: {ADMIN_IMAGE_SPECS.blogCover.recommendedSize} · {ADMIN_IMAGE_SPECS.blogCover.aspectRatioLabel}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {form.coverImageUrl ? (
                <img src={form.coverImageUrl} alt="Ảnh bìa" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">Xem trước 16:9</div>
              )}
            </div>
            <div className="flex flex-col justify-center gap-2">
              <input
                ref={coverRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadCover(f);
                }}
              />
              <button type="button" disabled={uploading} onClick={() => coverRef.current?.click()} className={primary}>
                <ImagePlus className="h-4 w-4" /> {uploading ? 'Đang tải lên...' : 'Tải ảnh bìa lên R2'}
              </button>
              <button type="button" onClick={() => void openPicker('cover')} className={secondary}>
                Chọn từ kho R2
              </button>
              {form.coverImageUrl && (
                <button
                  type="button"
                  onClick={() => set('coverImageUrl', '')}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-red-200 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  <X className="h-4 w-4" /> Gỡ ảnh bìa
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Body editor */}
        <div className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex-1 text-sm font-semibold text-slate-800">Nội dung bài viết (Markdown)</h3>
            {(
              [
                ['edit', 'Soạn thảo'],
                ['preview', 'Xem trước'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`h-9 shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                  mode === id ? 'bg-[#8f3855] text-white' : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={toolBtn} onClick={() => insertText('\n## ', '\n', 'Tiêu đề phụ')}>
              H2
            </button>
            <button type="button" className={toolBtn} onClick={() => insertText('\n### ', '\n', 'Tiêu đề nhỏ')}>
              H3
            </button>
            <button type="button" className={toolBtn} onClick={() => insertText('**', '**', 'in đậm')}>
              Đậm
            </button>
            <button type="button" className={toolBtn} onClick={() => insertText('*', '*', 'in nghiêng')}>
              Nghiêng
            </button>
            <button type="button" className={toolBtn} onClick={() => insertBlock('- Ý thứ nhất\n- Ý thứ hai\n- Ý thứ ba')}>
              Danh sách
            </button>
            <button type="button" className={toolBtn} onClick={() => insertBlock('> **Pro tip:** Nhập mẹo chuyên gia tại đây.')}>
              Mẹo chuyên gia (&gt;)
            </button>
            <button
              type="button"
              className={toolBtn}
              onClick={() =>
                insertBlock('| Tiêu chí | Lựa chọn A | Lựa chọn B |\n| --- | --- | --- |\n| Độ cong | C | D |\n| Độ dày | 0.07 | 0.10 |')
              }
            >
              Bảng so sánh
            </button>
            <button type="button" className={toolBtn} onClick={insertLink}>
              Chèn Link
            </button>
            <input
              ref={bodyImgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void insertBodyImage(f);
              }}
            />
            <button type="button" className={toolBtn} disabled={uploading} onClick={() => bodyImgRef.current?.click()}>
              Chèn ảnh R2
            </button>
            <button type="button" className={toolBtn} onClick={() => void openPicker('body')}>
              Ảnh từ kho
            </button>
          </div>
          {mode === 'edit' ? (
            <textarea
              ref={bodyRef}
              className={`${textarea} min-h-[360px] font-mono`}
              value={form.bodyMarkdown}
              onChange={(e) => set('bodyMarkdown', e.target.value)}
              placeholder="Viết nội dung bài bằng Markdown..."
            />
          ) : (
            <div className="min-h-[360px] rounded-lg border border-slate-200 bg-white p-4">
              <MarkdownPreview source={form.bodyMarkdown} />
            </div>
          )}
          <p className="text-xs text-slate-500">
            {wc} từ · khoảng {Math.max(1, Math.ceil(wc / 200))} phút đọc
          </p>
        </div>

        {/* SEO & GEO */}
        <div className={`${card} space-y-3`}>
          <h3 className="text-sm font-semibold text-slate-800">SEO &amp; GEO (RankMath)</h3>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="space-y-3">
              <Field label="Từ khóa chính (Focus Keyword)">
                <input className={input} value={form.focusKeyword} onChange={(e) => set('focusKeyword', e.target.value)} />
              </Field>
              <Field
                label="Tiêu đề SEO (50–60 ký tự)"
                hint={<Counter value={form.seoTitle.length} min={50} max={60} />}
              >
                <input className={input} value={form.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} />
              </Field>
              <Field
                label="Mô tả Meta (140–160 ký tự)"
                hint={<Counter value={form.seoDescription.length} min={140} max={160} />}
              >
                <textarea
                  className={`${textarea} min-h-[84px]`}
                  value={form.seoDescription}
                  onChange={(e) => set('seoDescription', e.target.value)}
                />
              </Field>
              <Field label="Đoạn trích dẫn (Excerpt)">
                <textarea
                  className={`${textarea} min-h-[72px]`}
                  value={form.excerpt}
                  onChange={(e) => set('excerpt', e.target.value)}
                />
              </Field>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="mb-1 text-[11px] font-semibold uppercase text-slate-500">Xem trước Google Search</p>
                <p className="truncate text-xs text-slate-600">phamilash.com › blogs › news › {form.slug || 'slug-bai-viet'}</p>
                <p className="truncate text-lg text-[#1a0dab]">{serpTitle}</p>
                <p className="line-clamp-2 text-sm text-slate-600">
                  {(form.seoDescription || form.excerpt || 'Mô tả meta sẽ hiển thị tại đây.').slice(0, 170)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center gap-3">
                <span className={`text-4xl font-bold ${scoreColor}`}>{seo.score}</span>
                <div className="text-xs text-slate-500">
                  <p className="font-semibold text-slate-800">Điểm SEO/GEO (0–100)</p>
                  <p>
                    {seo.checks.filter((c) => c.ok).length}/{seo.checks.length} tiêu chí đạt
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5">
                {seo.checks.map((c) => (
                  <li key={c.label} className="flex items-start gap-2 text-xs">
                    <span
                      className={`mt-0.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                        c.ok ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                    />
                    <span className={c.ok ? 'text-slate-700' : 'text-slate-500'}>{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* GEO key takeaways */}
        <div className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 flex-1 text-sm font-semibold text-slate-800">GEO: Tóm tắt chuyên gia (Key Takeaways / TL;DR)</h3>
            <button type="button" className={secondary} onClick={() => set('keyTakeaways', [...form.keyTakeaways, ''])}>
              <Plus className="h-4 w-4" /> Thêm ý
            </button>
          </div>
          {form.keyTakeaways.length === 0 && <p className="text-xs text-slate-500">Chưa có ý tóm tắt nào.</p>}
          {form.keyTakeaways.map((t, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                className={input}
                value={t}
                onChange={(e) =>
                  set(
                    'keyTakeaways',
                    form.keyTakeaways.map((x, i) => (i === idx ? e.target.value : x)),
                  )
                }
                placeholder={`Ý chính #${idx + 1}`}
              />
              <button
                type="button"
                title="Xóa ý"
                onClick={() =>
                  set(
                    'keyTakeaways',
                    form.keyTakeaways.filter((_, i) => i !== idx),
                  )
                }
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <div className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 flex-1 text-sm font-semibold text-slate-800">FAQ Schema (Hỏi &amp; Đáp chuẩn AI Search)</h3>
            <button
              type="button"
              className={secondary}
              onClick={() => set('faq', [...form.faq, { question: '', answer: '' }])}
            >
              <Plus className="h-4 w-4" /> Thêm câu hỏi
            </button>
          </div>
          {form.faq.length === 0 && <p className="text-xs text-slate-500">Chưa có câu hỏi nào.</p>}
          {form.faq.map((f, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-slate-200 p-3">
              <div className="flex gap-2">
                <input
                  className={input}
                  placeholder="Câu hỏi"
                  value={f.question}
                  onChange={(e) =>
                    set(
                      'faq',
                      form.faq.map((x, i) => (i === idx ? { ...x, question: e.target.value } : x)),
                    )
                  }
                />
                <button
                  type="button"
                  title="Xóa câu hỏi"
                  onClick={() =>
                    set(
                      'faq',
                      form.faq.filter((_, i) => i !== idx),
                    )
                  }
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                className={`${textarea} min-h-[64px]`}
                placeholder="Câu trả lời"
                value={f.answer}
                onChange={(e) =>
                  set(
                    'faq',
                    form.faq.map((x, i) => (i === idx ? { ...x, answer: e.target.value } : x)),
                  )
                }
              />
            </div>
          ))}
        </div>

        {/* Shoppable products */}
        <div className={`${card} space-y-3`}>
          <h3 className="text-sm font-semibold text-slate-800">
            Gắn sản phẩm bán kèm trong bài (Shoppable Products, tối đa 4 SP)
          </h3>
          <div className="relative">
            <input
              className={input}
              placeholder={form.relatedProductSlugs.length >= 4 ? 'Đã đạt tối đa 4 sản phẩm' : 'Tìm sản phẩm theo tên...'}
              disabled={form.relatedProductSlugs.length >= 4}
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
            {productMatches.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                {productMatches.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        set('relatedProductSlugs', [...form.relatedProductSlugs, p.slug].slice(0, 4));
                        setProductSearch('');
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      {p.images[0] ? <img src={p.images[0]} alt="" className="h-8 w-8 rounded-lg object-cover" /> : null}
                      <span className="truncate">{p.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {attached.map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
                {p.images[0] ? <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" /> : null}
                <span className="line-clamp-2 flex-1 text-xs font-medium text-slate-800">{p.title}</span>
                <button
                  type="button"
                  title="Gỡ sản phẩm"
                  onClick={() =>
                    set(
                      'relatedProductSlugs',
                      form.relatedProductSlugs.filter((slug) => slug !== p.slug),
                    )
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={saving} onClick={() => void save()} className={primary}>
            <Save className="h-4 w-4" /> {saving ? 'Đang lưu...' : form.status === 'published' ? 'Lưu & xuất bản' : 'Lưu bản nháp'}
          </button>
          <button type="button" onClick={() => newArticle(true)} className={secondary}>
            <Plus className="h-4 w-4" /> Bài mới
          </button>
        </div>
      </div>

      {/* R2 picker modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-4xl overflow-auto rounded-xl bg-white p-4">
            <div className="mb-3 flex items-center">
              <h3 className="flex-1 text-sm font-semibold text-slate-800">Chọn ảnh từ kho R2 (blog/)</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {pickerLoading ? (
              <p className="p-6 text-center text-sm text-slate-500">Đang tải...</p>
            ) : pickerItems.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">Kho ảnh bài viết đang trống.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                {pickerItems.map((it) => (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => pick(it)}
                    className="overflow-hidden rounded-xl border border-slate-200 hover:border-[#8f3855]"
                  >
                    <div className="aspect-square bg-slate-50">
                      <img src={it.url} alt={it.key} loading="lazy" className="h-full w-full object-cover" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
