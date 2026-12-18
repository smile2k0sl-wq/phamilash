import fs from 'node:fs';
import path from 'node:path';

const INPUT_FILES = [
  'data-import/blog-20-articles.json',
  'data-import/blog-20-articles-batch2.json',
];
const OUTPUT_SQL = 'data-import/generated/d1-import-40-blogs.sql';

function parseFlexibleJsonArrays(rawText, filePath) {
  let cleaned = rawText.replace(/^\uFEFF/, '').trim();
  // Strip markdown ```json ... ``` fences if present
  cleaned = cleaned.replace(/^```(?:json)?\s*/gim, '').replace(/```\s*$/gim, '').trim();

  // First try direct JSON.parse
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') return [parsed];
  } catch {
    // Handle multiple concatenated JSON arrays `[...]\n[...]` pasted from multi-turn Gemini output
    const merged = cleaned.replace(/\]\s*,?\s*\[/g, ',');
    try {
      const parsed = JSON.parse(merged);
      if (Array.isArray(parsed)) return parsed;
    } catch (err) {
      throw new Error(
        `Invalid JSON in ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  return [];
}

function sqlStr(val) {
  return `'${String(val ?? '').replace(/'/g, "''")}'`;
}

function calcReadMinutes(md) {
  const words = String(md ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

const allArticles = [];
const seenSlugs = new Set();
const warnings = [];

for (const rel of INPUT_FILES) {
  const abs = path.resolve(rel);
  if (!fs.existsSync(abs)) {
    warnings.push(`Missing file: ${rel}`);
    continue;
  }
  const raw = fs.readFileSync(abs, 'utf8');
  const items = parseFlexibleJsonArrays(raw, rel);
  console.log(`[blog-import] Loaded ${items.length} articles from ${rel}`);

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const slug = String(item.slug ?? '')
      .trim()
      .toLowerCase();
    const title = String(item.title ?? '').trim();
    if (!slug || !title) {
      warnings.push(`Skipped article missing slug/title in ${rel}`);
      continue;
    }
    if (seenSlugs.has(slug)) {
      warnings.push(`Duplicate slug skipped: ${slug}`);
      continue;
    }
    seenSlugs.add(slug);

    const bodyMarkdown = String(item.bodyMarkdown ?? '').trim();
    const words = bodyMarkdown.split(/\s+/).filter(Boolean).length;
    if (words < 500) {
      warnings.push(`Short article (${words} words): ${slug}`);
    }

    const keyTakeaways = Array.isArray(item.keyTakeaways)
      ? item.keyTakeaways.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const faq = Array.isArray(item.faq)
      ? item.faq
          .filter((f) => f && f.question && f.answer)
          .map((f) => ({
            question: String(f.question).trim(),
            answer: String(f.answer).trim(),
          }))
      : [];
    const relatedProductSlugs = Array.isArray(item.relatedProductSlugs)
      ? item.relatedProductSlugs.map((s) => String(s).trim()).filter(Boolean)
      : [];

    const now = new Date().toISOString();
    const publishedAt = String(item.publishedAt ?? now.slice(0, 10)).trim() || now.slice(0, 10);

    allArticles.push({
      id: `blog-${slug}`,
      slug,
      title,
      excerpt: String(item.excerpt ?? '').trim(),
      category: String(item.category ?? 'Lash Technique').trim() || 'Lash Technique',
      author: String(item.author ?? 'Phami Lash Pro Education').trim() || 'Phami Lash Pro Education',
      coverImageUrl: String(item.coverImageUrl ?? '').trim(),
      bodyMarkdown,
      keyTakeaways,
      faq,
      relatedProductSlugs,
      focusKeyword: String(item.focusKeyword ?? '').trim(),
      seoTitle: String(item.seoTitle ?? `${title} | Phami Lash`).trim(),
      seoDescription: String(item.seoDescription ?? item.excerpt ?? '').trim(),
      readTimeMinutes:
        typeof item.readTimeMinutes === 'number' && item.readTimeMinutes > 0
          ? Math.round(item.readTimeMinutes)
          : calcReadMinutes(bodyMarkdown),
      status: item.status === 'draft' ? 'draft' : 'published',
      publishedAt,
      createdAt: now,
      updatedAt: now,
      words,
    });
  }
}

const statements = [
  `CREATE TABLE IF NOT EXISTS blog_articles (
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
);`,
];

for (const a of allArticles) {
  statements.push(
    `INSERT INTO blog_articles (id, slug, title, excerpt, category, author, cover_image_url, body_markdown, key_takeaways_json, faq_json, related_product_slugs_json, focus_keyword, seo_title, seo_description, read_time_minutes, status, published_at, created_at, updated_at) VALUES (${[
      sqlStr(a.id),
      sqlStr(a.slug),
      sqlStr(a.title),
      sqlStr(a.excerpt),
      sqlStr(a.category),
      sqlStr(a.author),
      sqlStr(a.coverImageUrl),
      sqlStr(a.bodyMarkdown),
      sqlStr(JSON.stringify(a.keyTakeaways)),
      sqlStr(JSON.stringify(a.faq)),
      sqlStr(JSON.stringify(a.relatedProductSlugs)),
      sqlStr(a.focusKeyword),
      sqlStr(a.seoTitle),
      sqlStr(a.seoDescription),
      a.readTimeMinutes,
      sqlStr(a.status),
      sqlStr(a.publishedAt),
      sqlStr(a.createdAt),
      sqlStr(a.updatedAt),
    ].join(', ')}) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, excerpt = excluded.excerpt, category = excluded.category, author = excluded.author, cover_image_url = excluded.cover_image_url, body_markdown = excluded.body_markdown, key_takeaways_json = excluded.key_takeaways_json, faq_json = excluded.faq_json, related_product_slugs_json = excluded.related_product_slugs_json, focus_keyword = excluded.focus_keyword, seo_title = excluded.seo_title, seo_description = excluded.seo_description, read_time_minutes = excluded.read_time_minutes, status = excluded.status, published_at = excluded.published_at, updated_at = excluded.updated_at;`,
  );
}

fs.mkdirSync(path.dirname(OUTPUT_SQL), { recursive: true });
fs.writeFileSync(OUTPUT_SQL, statements.join('\n\n') + '\n', 'utf8');

const avgWords =
  allArticles.length > 0
    ? Math.round(allArticles.reduce((sum, a) => sum + a.words, 0) / allArticles.length)
    : 0;
const totalFaq = allArticles.reduce((sum, a) => sum + a.faq.length, 0);

console.log(
  `[blog-import] SUCCESS: ${allArticles.length} valid unique articles | avg ${avgWords} words/article | ${totalFaq} FAQ items -> ${OUTPUT_SQL}`,
);
if (warnings.length > 0) {
  console.log('[blog-import] Warnings:', warnings.join(' | '));
}
