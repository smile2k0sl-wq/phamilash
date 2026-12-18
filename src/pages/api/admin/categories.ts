import type { APIRoute } from 'astro';
import { invalidateCatalogCache } from '../../../lib/cache/catalog-cache';
import { getWorkerEnv } from '../../../lib/env';
import { resolveCommerceRepository } from '../../../lib/repositories';

export const prerender = false;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface CategoryAdminRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  parentId: string | null;
  imageUrl: string;
  sortOrder: number;
  productCount: number;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function listCategories(): Promise<CategoryAdminRow[]> {
  const env = await getWorkerEnv();
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        `SELECT c.id, c.slug, c.name, c.description, c.parent_id AS parentId, c.image_url AS imageUrl,
                c.sort_order AS sortOrder,
                (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS productCount
         FROM categories c ORDER BY c.sort_order ASC, c.name ASC`,
      ).all<CategoryAdminRow>();
      return res.results ?? [];
    } catch {
      // fall through to repository
    }
  }
  const { repo } = await resolveCommerceRepository();
  const [categories, products] = await Promise.all([
    repo.getCategories(),
    repo.getAllProductsAdmin(),
  ]);
  return categories.map((c) => ({
    ...c,
    productCount: products.filter((p) => p.categoryId === c.id).length,
  }));
}

export const GET: APIRoute = async () => {
  const categories = await listCategories();
  return json({ ok: true, categories });
};

export const POST: APIRoute = async ({ request }) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, 400);
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
  if (!name) return json({ ok: false, error: 'Tên danh mục là bắt buộc.' }, 400);
  if (!SLUG_PATTERN.test(slug)) {
    return json(
      { ok: false, error: 'Slug chỉ gồm chữ thường, số và dấu gạch ngang.' },
      400,
    );
  }
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.round(Number(body.sortOrder)) : 0;
  const id =
    typeof body.id === 'string' && body.id.trim() ? body.id.trim() : crypto.randomUUID();

  const env = await getWorkerEnv();
  if (!env.DB) {
    return json({ ok: false, error: 'Chưa kết nối D1; không thể lưu danh mục ở chế độ mock.' }, 503);
  }
  try {
    await env.DB.prepare(
      `INSERT INTO categories (id, slug, name, description, image_url, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, name = excluded.name,
         description = excluded.description, image_url = excluded.image_url,
         sort_order = excluded.sort_order`,
    )
      .bind(id, slug, name, description, imageUrl, sortOrder)
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Không thể lưu danh mục.';
    return json({ ok: false, error: message }, 400);
  }
  await invalidateCatalogCache(env.SESSION, ['categories', 'products']);
  return json({ ok: true, category: { id, slug, name, description, imageUrl, sortOrder } });
};

export const DELETE: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id')?.trim() ?? '';
  if (!id) return json({ ok: false, error: 'Thiếu id danh mục.' }, 400);
  const env = await getWorkerEnv();
  if (!env.DB) {
    return json({ ok: false, error: 'Chưa kết nối D1; không thể xóa danh mục ở chế độ mock.' }, 503);
  }
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?')
    .bind(id)
    .first<{ n: number }>();
  if ((count?.n ?? 0) > 0) {
    return json(
      {
        ok: false,
        error: 'Danh mục vẫn còn sản phẩm, hãy chuyển sản phẩm sang danh mục khác trước khi xóa.',
      },
      400,
    );
  }
  await env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  await invalidateCatalogCache(env.SESSION, ['categories', 'products']);
  return json({ ok: true });
};
