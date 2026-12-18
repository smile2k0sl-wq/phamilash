import type { APIRoute } from 'astro';
import { ensureD1Initialized } from '../../../db/bootstrap';
import { getWorkerEnv } from '../../../lib/env';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { ProductUpsertInput } from '../../../lib/repositories/types';
import type {
  Product,
  ProductSpecs,
  ProductVariant,
  SeoMeta,
} from '../../../lib/types';

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface ProductSqlRow {
  id: string;
  slug: string;
  sibling_group_id: string | null;
  sibling_label: string | null;
  sibling_fan_type: string | null;
  sibling_color: string | null;
  sibling_color_hex: string | null;
  title: string;
  subtitle: string;
  description: string;
  specs_json: string;
  badges_json: string;
  images_json: string;
  collection_slugs_json: string;
  category_id: string;
  status: 'active' | 'draft';
  is_featured: number;
  is_best_seller: number;
  sales_rank: number;
  seo_meta_json: string;
  created_at: string;
  updated_at: string;
}

interface VariantSqlRow {
  id: string;
  product_id: string;
  sku: string;
  dimension: string | null;
  curl: string | null;
  thickness: string | null;
  length: string | null;
  length_type: 'single' | 'mixed';
  option_label: string | null;
  price_usd_cents: number;
  compare_at_price_cents: number | null;
  stock_quantity: number;
  weight_grams: number;
  image_url: string | null;
  is_active: number;
  sapo_variant_id: string | null;
  sapo_sku: string | null;
}

export const GET: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id')?.trim();
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing product id.' }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
        },
      },
    );
  }

  const [env, { repo, mode }] = await Promise.all([
    getWorkerEnv(),
    resolveCommerceRepository(),
  ]);

  if (mode === 'd1' && env.DB) {
    const db = env.DB;
    await ensureD1Initialized(db);

    const [row, varRes, reviewRes] = await Promise.all([
      db
        .prepare(`SELECT * FROM products WHERE id = ? LIMIT 1`)
        .bind(id)
        .first<ProductSqlRow>(),
      db
        .prepare(
          `SELECT * FROM product_variants WHERE product_id = ? ORDER BY sku ASC`,
        )
        .bind(id)
        .all<VariantSqlRow>(),
      db
        .prepare(
          `SELECT rating FROM reviews WHERE product_id = ? AND status = 'approved'`,
        )
        .bind(id)
        .all<{ rating: number }>(),
    ]);

    if (!row) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Product not found.' }),
        {
          status: 404,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'private, no-store',
          },
        },
      );
    }

    const catRow = await db
      .prepare(`SELECT slug FROM categories WHERE id = ? LIMIT 1`)
      .bind(row.category_id)
      .first<{ slug: string }>();
    const catSlug = catRow?.slug ?? 'all';

    const ratings = (reviewRes.results ?? []).map((r) => Number(r.rating));
    const ratingAverage =
      ratings.length > 0
        ? Math.round(
            (ratings.reduce((sum, x) => sum + x, 0) / ratings.length) * 10,
          ) / 10
        : 4.9;

    const variants: ProductVariant[] = (varRes.results ?? []).map((v) => ({
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      dimension: v.dimension,
      curl: v.curl,
      thickness: v.thickness,
      length: v.length,
      lengthType: v.length_type,
      optionLabel: v.option_label,
      priceUsdCents: Number(v.price_usd_cents),
      compareAtPriceCents:
        v.compare_at_price_cents !== null
          ? Number(v.compare_at_price_cents)
          : null,
      stockQuantity: Number(v.stock_quantity),
      weightGrams: Number(v.weight_grams),
      imageUrl: v.image_url,
      isActive: Boolean(v.is_active),
      sapoVariantId: v.sapo_variant_id ?? null,
      sapoSku: v.sapo_sku ?? null,
    }));

    const product: Product = {
      id: row.id,
      slug: row.slug,
      siblingGroupId: row.sibling_group_id,
      siblingLabel: row.sibling_label,
      siblingFanType: row.sibling_fan_type,
      siblingColor: row.sibling_color,
      siblingColorHex: row.sibling_color_hex,
      title: row.title,
      subtitle: row.subtitle,
      description: row.description,
      specs: safeJson<ProductSpecs>(row.specs_json, {}),
      badges: safeJson<string[]>(row.badges_json, []),
      images: safeJson<string[]>(row.images_json, []),
      categoryId: row.category_id,
      categorySlug: catSlug,
      collectionSlugs: safeJson<string[]>(row.collection_slugs_json, [
        'all',
        catSlug,
      ]),
      status: row.status,
      isFeatured: Boolean(row.is_featured),
      isBestSeller: Boolean(row.is_best_seller),
      salesRank: Number(row.sales_rank),
      seoMeta: safeJson<SeoMeta>(row.seo_meta_json, {
        title: `${row.title} | Phami Lash`,
        description: row.description.slice(0, 155),
      }),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      variants,
      ratingAverage,
      reviewCount: ratings.length,
    };

    return new Response(JSON.stringify({ ok: true, product }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  // Mock fallback
  const all = await repo.getAllProductsAdmin();
  const product = all.find((p) => p.id === id) ?? null;
  if (!product) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Product not found.' }),
      {
        status: 404,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
        },
      },
    );
  }

  return new Response(JSON.stringify({ ok: true, product }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
    },
  });
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as ProductUpsertInput;
    if (!body.title?.trim() || !body.slug?.trim() || !body.categoryId?.trim()) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Title, slug, and category are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    const product = await repo.upsertProduct(body);
    return new Response(JSON.stringify({ ok: true, product }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save product.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const DELETE: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id');
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing product id.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const { repo } = await resolveCommerceRepository();
  await repo.deleteProduct(id);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
    },
  });
};
