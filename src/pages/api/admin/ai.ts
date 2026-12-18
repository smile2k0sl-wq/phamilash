import type { APIRoute } from 'astro';
import {
  generateBlogGeoDraft,
  generateProductSeoCopy,
  generateReviewReply,
  type AiProvider,
} from '../../../lib/ai/studio-assistant';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { Product } from '../../../lib/types';

export const prerender = false;

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'private, no-store',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

interface AdminAiRequestBody {
  action?: string;
  // product_seo_copy
  title?: string;
  categoryName?: string;
  subtitle?: string;
  description?: string;
  sampleAttributes?: string;
  // blog_geo_draft
  topic?: string;
  category?: string;
  focusKeyword?: string;
  // review_reply
  productTitle?: string;
  authorName?: string;
  rating?: number;
  reviewTitle?: string;
  reviewBody?: string;
  // bulk_draft_seo
  limit?: number;
}

function summarizeProductAttributes(product: Product): string {
  const curls = new Set<string>();
  const thicknesses = new Set<string>();
  const lengths = new Set<string>();
  const dimensions = new Set<string>();

  for (const v of product.variants) {
    if (v.dimension) dimensions.add(v.dimension);
    if (v.curl) curls.add(v.curl);
    if (v.thickness) thicknesses.add(v.thickness);
    if (v.length) lengths.add(v.length);
  }

  const parts: string[] = [];
  if (dimensions.size > 0) parts.push(`Fans: ${Array.from(dimensions).slice(0, 6).join(', ')}`);
  if (curls.size > 0) parts.push(`Curls: ${Array.from(curls).slice(0, 6).join(', ')}`);
  if (thicknesses.size > 0) {
    parts.push(`Thickness: ${Array.from(thicknesses).slice(0, 6).join(', ')}`);
  }
  if (lengths.size > 0) parts.push(`Lengths: ${Array.from(lengths).slice(0, 8).join(', ')}`);
  return parts.join(' | ');
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as AdminAiRequestBody;
    const action = body.action?.trim();

    if (!action) {
      return json({ ok: false, error: 'Missing required field: action.' }, 400);
    }

    if (action === 'product_seo_copy') {
      const title = body.title?.trim();
      if (!title) {
        return json({ ok: false, error: 'Product title is required.' }, 400);
      }
      const res = await generateProductSeoCopy({
        title,
        categoryName: body.categoryName?.trim(),
        subtitle: body.subtitle?.trim(),
        description: body.description?.trim(),
        sampleAttributes: body.sampleAttributes?.trim(),
      });
      return json({ ok: true, ...res });
    }

    if (action === 'blog_geo_draft') {
      const topic = body.topic?.trim();
      if (!topic) {
        return json({ ok: false, error: 'Blog topic is required.' }, 400);
      }
      const res = await generateBlogGeoDraft({
        topic,
        category: body.category?.trim(),
        focusKeyword: body.focusKeyword?.trim(),
      });
      return json({ ok: true, ...res });
    }

    if (action === 'review_reply') {
      const productTitle = body.productTitle?.trim() || 'Phami Lash Supplies';
      const authorName = body.authorName?.trim() || 'Valued Lash Artist';
      const reviewTitle = body.reviewTitle?.trim() || '';
      const reviewBody = body.reviewBody?.trim() || '';
      const rating = Number.isFinite(Number(body.rating)) ? Number(body.rating) : 5;

      if (!reviewTitle && !reviewBody) {
        return json(
          { ok: false, error: 'Review title or review body is required.' },
          400,
        );
      }

      const res = await generateReviewReply({
        productTitle,
        authorName,
        rating,
        reviewTitle,
        reviewBody,
      });
      return json({ ok: true, ...res });
    }

    if (action === 'bulk_draft_seo') {
      const maxBatch = Math.max(1, Math.min(5, Math.round(Number(body.limit) || 5)));
      const { repo } = await resolveCommerceRepository();
      const [allProducts, allCategories] = await Promise.all([
        repo.getAllProductsAdmin(),
        repo.getCategories(),
      ]);

      const categoryNameById = new Map(allCategories.map((c) => [c.id, c.name]));
      const draftProducts = allProducts
        .filter((p) => p.status === 'draft')
        .slice(0, maxBatch);

      if (draftProducts.length === 0) {
        return json({
          ok: true,
          updated: 0,
          provider: 'smart-template' as AiProvider,
          titles: [] as string[],
        });
      }

      let lastProvider: AiProvider = 'smart-template';
      const titles: string[] = [];

      for (const product of draftProducts) {
        const res = await generateProductSeoCopy({
          title: product.title,
          categoryName: categoryNameById.get(product.categoryId) ?? product.categorySlug,
          subtitle: product.subtitle,
          description: product.description,
          sampleAttributes: summarizeProductAttributes(product),
        });
        lastProvider = res.provider;

        await repo.upsertProduct({
          id: product.id,
          slug: product.slug,
          title: res.title,
          subtitle: res.subtitle,
          description: res.description,
          categoryId: product.categoryId,
          collectionSlugs: product.collectionSlugs,
          siblingGroupId: product.siblingGroupId,
          siblingLabel: product.siblingLabel,
          siblingFanType: product.siblingFanType,
          siblingColor: product.siblingColor,
          siblingColorHex: product.siblingColorHex,
          badges: product.badges,
          images: product.images,
          status: product.status,
          isFeatured: product.isFeatured,
          isBestSeller: product.isBestSeller,
          salesRank: product.salesRank,
          seoMeta: {
            title: res.seoTitle,
            description: res.seoDescription,
          },
        });

        titles.push(res.title);
      }

      return json({
        ok: true,
        updated: titles.length,
        provider: lastProvider,
        titles,
      });
    }

    return json(
      {
        ok: false,
        error: `Unsupported action "${action}". Expected product_seo_copy, blog_geo_draft, review_reply, or bulk_draft_seo.`,
      },
      400,
    );
  } catch (err) {
    return json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'AI assistant request failed.',
      },
      500,
    );
  }
};
