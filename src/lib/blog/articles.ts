import { getWorkerEnv } from '../env';
import { cachedCatalogRead, invalidateCatalogCache } from '../cache/catalog-cache';
import { SEED_BLOG_ARTICLES } from '../../db/seed';

export interface BlogFaqItem {
  question: string;
  answer: string;
}

export type BlogArticleStatus = 'published' | 'draft';

export interface BlogArticleRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  coverImageUrl: string;
  bodyMarkdown: string;
  keyTakeaways: string[];
  faq: BlogFaqItem[];
  relatedProductSlugs: string[];
  focusKeyword: string;
  seoTitle: string;
  seoDescription: string;
  readTimeMinutes: number;
  status: BlogArticleStatus;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
  source: 'seed' | 'd1';
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CREATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS blog_articles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Lash Technique',
  author TEXT NOT NULL DEFAULT 'Phami Lash Pro Education',
  cover_image_url TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL DEFAULT '',
  key_takeaways_json TEXT NOT NULL DEFAULT '[]',
  faq_json TEXT NOT NULL DEFAULT '[]',
  related_product_slugs_json TEXT NOT NULL DEFAULT '[]',
  focus_keyword TEXT NOT NULL DEFAULT '',
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  read_time_minutes INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseJsonArray<T>(raw: unknown): T[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function calculateReadTimeMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

function dateMs(value: string): number {
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

function sortNewestFirst(items: BlogArticleRecord[]): BlogArticleRecord[] {
  return [...items].sort((a, b) => dateMs(b.publishedAt) - dateMs(a.publishedAt));
}

function cleanStringList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter((v) => v.length > 0);
}

function cleanFaq(values: unknown): BlogFaqItem[] {
  if (!Array.isArray(values)) return [];
  const out: BlogFaqItem[] = [];
  for (const item of values) {
    if (!item || typeof item !== 'object') continue;
    const q = str((item as Record<string, unknown>).question).trim();
    const a = str((item as Record<string, unknown>).answer).trim();
    if (q && a) out.push({ question: q, answer: a });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Seed articles (built-in) — bodies come from src/content/blog/*.md
// ---------------------------------------------------------------------------

function stripFrontmatter(raw: string): string {
  const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(raw);
  return (match ? raw.slice(match[0].length) : raw).trim();
}

function loadSeedBodies(): Record<string, string> {
  const bodies: Record<string, string> = {};
  try {
    const modules = import.meta.glob('../../content/blog/*.md', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, unknown>;
    for (const [path, raw] of Object.entries(modules)) {
      if (typeof raw !== 'string') continue;
      const file = path.split('/').pop() ?? '';
      const slug = file.replace(/\.md$/i, '');
      if (slug) bodies[slug] = stripFrontmatter(raw);
    }
  } catch {
    // Markdown bodies unavailable in this runtime; seeds fall back to excerpts.
  }
  return bodies;
}

function buildSeedArticles(): BlogArticleRecord[] {
  const bodies = loadSeedBodies();
  return SEED_BLOG_ARTICLES.map((seed) => {
    const bodyMarkdown = bodies[seed.slug] ?? '';
    return {
      id: `seed-${seed.slug}`,
      slug: seed.slug,
      title: seed.title,
      excerpt: seed.excerpt,
      category: seed.category,
      author: 'Phami Lash Pro Education',
      coverImageUrl: seed.imageUrl ?? '',
      bodyMarkdown,
      keyTakeaways: [],
      faq: [],
      relatedProductSlugs: [],
      focusKeyword: '',
      seoTitle: '',
      seoDescription: '',
      readTimeMinutes: seed.readTimeMinutes,
      status: 'published',
      publishedAt: seed.publishedAt,
      createdAt: seed.publishedAt,
      updatedAt: seed.publishedAt,
      source: 'seed',
    } satisfies BlogArticleRecord;
  });
}

// ---------------------------------------------------------------------------
// D1 access
// ---------------------------------------------------------------------------

type D1Row = Record<string, unknown>;

function rowToRecord(row: D1Row): BlogArticleRecord {
  const body = str(row.body_markdown);
  return {
    id: str(row.id),
    slug: str(row.slug),
    title: str(row.title),
    excerpt: str(row.excerpt),
    category: str(row.category, 'Lash Technique'),
    author: str(row.author, 'Phami Lash Pro Education'),
    coverImageUrl: str(row.cover_image_url),
    bodyMarkdown: body,
    keyTakeaways: cleanStringList(parseJsonArray<string>(row.key_takeaways_json)),
    faq: cleanFaq(parseJsonArray<BlogFaqItem>(row.faq_json)),
    relatedProductSlugs: cleanStringList(
      parseJsonArray<string>(row.related_product_slugs_json),
    ),
    focusKeyword: str(row.focus_keyword),
    seoTitle: str(row.seo_title),
    seoDescription: str(row.seo_description),
    readTimeMinutes:
      typeof row.read_time_minutes === 'number' && row.read_time_minutes > 0
        ? row.read_time_minutes
        : calculateReadTimeMinutes(body),
    status: row.status === 'draft' ? 'draft' : 'published',
    publishedAt: str(row.published_at),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    source: 'd1',
  };
}

async function readD1Articles(bypassCache = false): Promise<BlogArticleRecord[]> {
  try {
    const env = await getWorkerEnv();
    if (!env.DB) return [];
    const db = env.DB;
    return await cachedCatalogRead(
      'blogs',
      env.SESSION,
      async () => {
        const result = await db.prepare('SELECT * FROM blog_articles').all<D1Row>();
        return (result.results ?? []).map(rowToRecord).filter((a) => a.slug);
      },
      { bypassCache },
    );
  } catch {
    // Table not migrated yet or no D1 binding (local mock) -> seeds only.
    return [];
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function listBlogArticles(
  options: { includeDrafts?: boolean } = {},
): Promise<BlogArticleRecord[]> {
  const merged = new Map<string, BlogArticleRecord>();
  for (const seed of buildSeedArticles()) merged.set(seed.slug, seed);
  for (const row of await readD1Articles(Boolean(options.includeDrafts))) {
    merged.set(row.slug, row);
  }
  const all = [...merged.values()];
  const visible = options.includeDrafts ? all : all.filter((a) => a.status === 'published');
  return sortNewestFirst(visible);
}

export async function getBlogArticleBySlug(
  slug: string,
  includeDrafts = false,
): Promise<BlogArticleRecord | null> {
  const all = await listBlogArticles({ includeDrafts });
  return all.find((a) => a.slug === slug) ?? null;
}

export async function upsertBlogArticle(
  input: Partial<BlogArticleRecord> & { title: string; slug: string },
): Promise<BlogArticleRecord> {
  const title = input.title.trim();
  const slug = input.slug.trim().toLowerCase();
  if (!title) throw new Error('Title is required.');
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error('Slug must use lowercase letters, numbers and single hyphens only.');
  }
  const env = await getWorkerEnv();
  if (!env.DB) throw new Error('D1 database is not available; cannot save article.');
  const db = env.DB;
  await db.prepare(CREATE_TABLE_SQL).run();

  const existing = await db
    .prepare('SELECT * FROM blog_articles WHERE slug = ? OR id = ? LIMIT 1')
    .bind(slug, input.id ?? '')
    .first<D1Row>();
  const prev = existing ? rowToRecord(existing) : null;

  const now = new Date().toISOString();
  const bodyMarkdown = input.bodyMarkdown ?? prev?.bodyMarkdown ?? '';
  const record: BlogArticleRecord = {
    id: prev?.id ?? (input.id && !input.id.startsWith('seed-') ? input.id : crypto.randomUUID()),
    slug,
    title,
    excerpt: (input.excerpt ?? prev?.excerpt ?? '').trim(),
    category: (input.category ?? prev?.category ?? 'Lash Technique').trim() || 'Lash Technique',
    author:
      (input.author ?? prev?.author ?? 'Phami Lash Pro Education').trim() ||
      'Phami Lash Pro Education',
    coverImageUrl: (input.coverImageUrl ?? prev?.coverImageUrl ?? '').trim(),
    bodyMarkdown,
    keyTakeaways: cleanStringList(input.keyTakeaways ?? prev?.keyTakeaways ?? []),
    faq: cleanFaq(input.faq ?? prev?.faq ?? []),
    relatedProductSlugs: cleanStringList(
      input.relatedProductSlugs ?? prev?.relatedProductSlugs ?? [],
    ),
    focusKeyword: (input.focusKeyword ?? prev?.focusKeyword ?? '').trim(),
    seoTitle: (input.seoTitle ?? prev?.seoTitle ?? '').trim(),
    seoDescription: (input.seoDescription ?? prev?.seoDescription ?? '').trim(),
    readTimeMinutes:
      typeof input.readTimeMinutes === 'number' && input.readTimeMinutes > 0
        ? Math.round(input.readTimeMinutes)
        : calculateReadTimeMinutes(bodyMarkdown),
    status: (input.status ?? prev?.status) === 'draft' ? 'draft' : 'published',
    publishedAt: (input.publishedAt ?? prev?.publishedAt ?? now).trim() || now,
    createdAt: prev?.createdAt || now,
    updatedAt: now,
    source: 'd1',
  };

  await db
    .prepare(
      `INSERT INTO blog_articles (id, slug, title, excerpt, category, author, cover_image_url, body_markdown,
        key_takeaways_json, faq_json, related_product_slugs_json, focus_keyword, seo_title, seo_description,
        read_time_minutes, status, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        slug = excluded.slug, title = excluded.title, excerpt = excluded.excerpt, category = excluded.category,
        author = excluded.author, cover_image_url = excluded.cover_image_url, body_markdown = excluded.body_markdown,
        key_takeaways_json = excluded.key_takeaways_json, faq_json = excluded.faq_json,
        related_product_slugs_json = excluded.related_product_slugs_json, focus_keyword = excluded.focus_keyword,
        seo_title = excluded.seo_title, seo_description = excluded.seo_description,
        read_time_minutes = excluded.read_time_minutes, status = excluded.status,
        published_at = excluded.published_at, updated_at = excluded.updated_at`,
    )
    .bind(
      record.id,
      record.slug,
      record.title,
      record.excerpt,
      record.category,
      record.author,
      record.coverImageUrl,
      record.bodyMarkdown,
      JSON.stringify(record.keyTakeaways),
      JSON.stringify(record.faq),
      JSON.stringify(record.relatedProductSlugs),
      record.focusKeyword,
      record.seoTitle,
      record.seoDescription,
      record.readTimeMinutes,
      record.status,
      record.publishedAt,
      record.createdAt,
      record.updatedAt,
    )
    .run();

  await invalidateCatalogCache(env.SESSION, ['blogs']);
  return record;
}

export async function deleteBlogArticle(id: string): Promise<void> {
  const env = await getWorkerEnv();
  if (!env.DB) return;
  try {
    await env.DB.prepare('DELETE FROM blog_articles WHERE id = ?').bind(id).run();
    await invalidateCatalogCache(env.SESSION, ['blogs']);
  } catch {
    // Table missing: nothing to delete.
  }
}

// ---------------------------------------------------------------------------
// Markdown renderer (escapes raw HTML first => XSS-safe)
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(url: string): boolean {
  const u = url.trim().replace(/&amp;/g, '&');
  if (/[\s\u0000-\u001f]/.test(u)) return false;
  return /^(https?:\/\/|mailto:|#|\/(?!\/))/i.test(u);
}

function renderInline(escaped: string): string {
  let out = escaped;
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, url: string) =>
    isSafeUrl(url) ? `<img src="${url}" alt="${alt}" loading="lazy" class="rounded-2xl" />` : alt,
  );
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) =>
    isSafeUrl(url)
      ? `<a href="${url}"${/^https?:/i.test(url) ? ' rel="noopener nofollow" target="_blank"' : ''}>${text}</a>`
      : text,
  );
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
  return out;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

export function renderBlogMarkdownToHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = Math.max(2, Math.min(4, (heading[1] ?? '##').length));
      html.push(`<h${level}>${renderInline(escapeHtml(heading[2] ?? ''))}</h${level}>`);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      html.push('<hr />');
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const parts: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
        parts.push((lines[i] ?? '').trim().replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote><p>${renderInline(escapeHtml(parts.join(' ')))}</p></blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? '').trim())) {
        items.push((lines[i] ?? '').trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      html.push(
        `<ul>${items.map((t) => `<li>${renderInline(escapeHtml(t))}</li>`).join('')}</ul>`,
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test((lines[i] ?? '').trim())) {
        items.push((lines[i] ?? '').trim().replace(/^\d+[.)]\s+/, ''));
        i++;
      }
      html.push(
        `<ol>${items.map((t) => `<li>${renderInline(escapeHtml(t))}</li>`).join('')}</ol>`,
      );
      continue;
    }

    if (
      trimmed.startsWith('|') &&
      /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test((lines[i + 1] ?? '').trim())
    ) {
      const header = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push(splitTableRow(lines[i] ?? ''));
        i++;
      }
      const th = header.map((c) => `<th>${renderInline(escapeHtml(c))}</th>`).join('');
      const tr = rows
        .map(
          (r) =>
            `<tr>${r.map((c) => `<td>${renderInline(escapeHtml(c))}</td>`).join('')}</tr>`,
        )
        .join('');
      html.push(
        `<div class="overflow-x-auto"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`,
      );
      continue;
    }

    // Paragraph: gather until blank line or block start.
    const para: string[] = [];
    while (i < lines.length) {
      const l = (lines[i] ?? '').trim();
      if (
        !l ||
        /^#{1,4}\s+/.test(l) ||
        l.startsWith('>') ||
        /^[-*]\s+/.test(l) ||
        /^\d+[.)]\s+/.test(l) ||
        l.startsWith('|')
      ) {
        break;
      }
      para.push(l);
      i++;
    }
    if (para.length === 0) {
      i++;
      continue;
    }
    html.push(`<p>${renderInline(escapeHtml(para.join(' ')))}</p>`);
  }

  return html.join('\n');
}
