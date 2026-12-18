import type { APIRoute } from 'astro';
import {
  deleteBlogArticle,
  listBlogArticles,
  upsertBlogArticle,
  type BlogArticleRecord,
} from '../../../lib/blog/articles';

export const prerender = false;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async () => {
  const articles = await listBlogArticles({ includeDrafts: true });
  return json({ ok: true, articles });
};

export const POST: APIRoute = async ({ request }) => {
  let body: Partial<BlogArticleRecord>;
  try {
    body = (await request.json()) as Partial<BlogArticleRecord>;
  } catch {
    return json({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, 400);
  }
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  if (!title || !slug) {
    return json({ ok: false, error: 'Tiêu đề và đường dẫn (slug) là bắt buộc.' }, 400);
  }
  try {
    const article = await upsertBlogArticle({ ...body, title, slug });
    return json({ ok: true, article });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Không thể lưu bài viết.';
    return json({ ok: false, error: message }, 400);
  }
};

export const DELETE: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id')?.trim() ?? '';
  if (!id) return json({ ok: false, error: 'Thiếu id bài viết.' }, 400);
  await deleteBlogArticle(id);
  return json({ ok: true });
};
