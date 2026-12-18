import type { APIRoute } from 'astro';
import { ensureD1Initialized } from '../../../db/bootstrap';
import { cachedCatalogRead } from '../../../lib/cache/catalog-cache';
import { getWorkerEnv } from '../../../lib/env';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { AdminDashboardStats } from '../../../lib/repositories/types';
import type { Review } from '../../../lib/types';

export interface AdminProductSummary {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  categorySlug: string;
  status: 'active' | 'draft';
  isFeatured: boolean;
  primaryImage: string;
  imageCount: number;
  variantCount: number;
  minPriceUsdCents: number;
  outOfStockCount: number;
  lowStockVariants: number;
}

export interface LowStockAlertItem {
  variantId: string;
  productId: string;
  productTitle: string;
  sku: string;
  optionLabel: string;
  stockQuantity: number;
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface ProductSummaryRow {
  id: string;
  slug: string;
  title: string;
  category_id: string;
  status: 'active' | 'draft';
  is_featured: number;
  images_json: string;
}

interface VariantGroupRow {
  product_id: string;
  variant_count: number;
  min_price: number | null;
  oos_count: number;
  low_count: number;
}

interface LowStockRow {
  variant_id: string;
  product_id: string;
  product_title: string;
  sku: string;
  option_label: string;
  stock_quantity: number;
}

interface ReviewSqlRow {
  id: string;
  product_id: string;
  author_name: string;
  author_role: string;
  rating: number;
  title: string;
  body: string;
  images_json: string;
  is_verified_purchase: number;
  status: 'pending' | 'approved';
  created_at: string;
}

interface SubCountsRow {
  news_count: number;
  bis_count: number;
}

export const GET: APIRoute = async ({ url }) => {
  const bypassCache = url.searchParams.get('fresh') === '1';
  const [env, { repo, mode }] = await Promise.all([
    getWorkerEnv(),
    resolveCommerceRepository(),
  ]);

  if (mode === 'd1' && env.DB) {
    const db = env.DB;
    const payload = await cachedCatalogRead(
      'admin_overview',
      undefined,
      async () => {
        await ensureD1Initialized(db);

        const [
          prodRes,
          varAggRes,
          lowStockRes,
          revRes,
          subCountRes,
          categories,
          orders,
          settings,
        ] = await Promise.all([
          db
            .prepare(
              `SELECT id, slug, title, category_id, status, is_featured, images_json
               FROM products
               ORDER BY sales_rank ASC, updated_at DESC`,
            )
            .all<ProductSummaryRow>(),
          db
            .prepare(
              `SELECT product_id,
                      COUNT(*) AS variant_count,
                      MIN(price_usd_cents) AS min_price,
                      SUM(CASE WHEN stock_quantity <= 0 THEN 1 ELSE 0 END) AS oos_count,
                      SUM(CASE WHEN stock_quantity > 0 AND stock_quantity <= 5 THEN 1 ELSE 0 END) AS low_count
               FROM product_variants
               GROUP BY product_id`,
            )
            .all<VariantGroupRow>(),
          db
            .prepare(
              `SELECT v.id AS variant_id,
                      v.product_id,
                      p.title AS product_title,
                      v.sku,
                      COALESCE(v.option_label, v.sku) AS option_label,
                      v.stock_quantity
               FROM product_variants v
               JOIN products p ON p.id = v.product_id
               WHERE v.stock_quantity <= 5
               ORDER BY v.stock_quantity ASC, p.title ASC
               LIMIT 15`,
            )
            .all<LowStockRow>(),
          db
            .prepare(`SELECT * FROM reviews ORDER BY created_at DESC`)
            .all<ReviewSqlRow>(),
          db
            .prepare(
              `SELECT
                 (SELECT COUNT(*) FROM newsletter_subscribers) AS news_count,
                 (SELECT COUNT(*) FROM back_in_stock_subscriptions) AS bis_count`,
            )
            .first<SubCountsRow>(),
          repo.getCategories(),
          repo.getOrders(),
          repo.getSiteSettings(),
        ]);

        const catSlugById = new Map(categories.map((c) => [c.id, c.slug]));
        const aggByProduct = new Map(
          (varAggRes.results ?? []).map((row) => [row.product_id, row]),
        );
        const titleById = new Map<string, string>();

        let activeProducts = 0;
        let draftProducts = 0;
        let totalVariants = 0;
        let lowStockVariants = 0;
        let outOfStockVariants = 0;

        const products: AdminProductSummary[] = (prodRes.results ?? []).map((row) => {
          titleById.set(row.id, row.title);
          if (row.status === 'active') activeProducts += 1;
          else draftProducts += 1;

          const agg = aggByProduct.get(row.id);
          const variantCount = Number(agg?.variant_count ?? 0);
          const minPriceUsdCents = Number(agg?.min_price ?? 0);
          const outOfStockCount = Number(agg?.oos_count ?? 0);
          const lowCount = Number(agg?.low_count ?? 0);

          totalVariants += variantCount;
          outOfStockVariants += outOfStockCount;
          lowStockVariants += lowCount;

          const images = safeJson<string[]>(row.images_json, []);
          return {
            id: row.id,
            slug: row.slug,
            title: row.title,
            categoryId: row.category_id,
            categorySlug: catSlugById.get(row.category_id) ?? 'all',
            status: row.status,
            isFeatured: Boolean(row.is_featured),
            primaryImage: images[0] ?? '',
            imageCount: images.length,
            variantCount,
            minPriceUsdCents,
            outOfStockCount,
            lowStockVariants: lowCount,
          };
        });

        const lowStockAlerts: LowStockAlertItem[] = (lowStockRes.results ?? []).map(
          (r) => ({
            variantId: r.variant_id,
            productId: r.product_id,
            productTitle: r.product_title,
            sku: r.sku,
            optionLabel: r.option_label,
            stockQuantity: Number(r.stock_quantity ?? 0),
          }),
        );

        const reviews: Array<Review & { productTitle: string }> = (
          revRes.results ?? []
        ).map((r) => ({
          id: r.id,
          productId: r.product_id,
          productTitle: titleById.get(r.product_id) ?? r.product_id,
          authorName: r.author_name,
          authorRole: r.author_role,
          rating: Number(r.rating),
          title: r.title,
          body: r.body,
          images: safeJson<string[]>(r.images_json, []),
          isVerifiedPurchase: Boolean(r.is_verified_purchase),
          status: r.status,
          createdAt: r.created_at,
        }));

        const stats: AdminDashboardStats = {
          activeProducts,
          draftProducts,
          totalVariants,
          lowStockVariants,
          outOfStockVariants,
          totalOrders: orders.length,
          revenueUsdCents: orders
            .filter((o) => o.paymentStatus === 'paid')
            .reduce((sum, o) => sum + o.totalCents, 0),
          pendingReviews: reviews.filter((r) => r.status === 'pending').length,
          newsletterSubscribers: Number(subCountRes?.news_count ?? 0),
          backInStockSubscribers: Number(subCountRes?.bis_count ?? 0),
        };

        return {
          dataSource: mode,
          stats,
          categories,
          products,
          lowStockAlerts,
          orders,
          reviews,
          settings,
        };
      },
      { l1TtlMs: 60_000, useEdgeAndKv: false, bypassCache },
    );

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  // Mock fallback
  const [stats, categories, fullProducts, orders, reviews, settings] =
    await Promise.all([
      repo.getAdminDashboardStats(),
      repo.getCategories(),
      repo.getAllProductsAdmin(),
      repo.getOrders(),
      repo.getAllReviewsAdmin(),
      repo.getSiteSettings(),
    ]);

  const products: AdminProductSummary[] = fullProducts.map((p) => {
    const minPriceUsdCents = p.variants.length
      ? Math.min(...p.variants.map((v) => v.priceUsdCents))
      : 0;
    const outOfStockCount = p.variants.filter((v) => v.stockQuantity <= 0).length;
    const lowStockVariants = p.variants.filter(
      (v) => v.stockQuantity > 0 && v.stockQuantity <= 5,
    ).length;
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      categoryId: p.categoryId,
      categorySlug: p.categorySlug,
      status: p.status,
      isFeatured: p.isFeatured,
      primaryImage: p.images[0] ?? '',
      imageCount: p.images.length,
      variantCount: p.variants.length,
      minPriceUsdCents,
      outOfStockCount,
      lowStockVariants,
    };
  });

  const lowStockAlerts: LowStockAlertItem[] = fullProducts
    .flatMap((p) =>
      p.variants
        .filter((v) => v.stockQuantity <= 5)
        .map((v) => ({
          variantId: v.id,
          productId: p.id,
          productTitle: p.title,
          sku: v.sku,
          optionLabel: v.optionLabel ?? v.sku,
          stockQuantity: v.stockQuantity,
        })),
    )
    .sort((a, b) => a.stockQuantity - b.stockQuantity)
    .slice(0, 15);

  return new Response(
    JSON.stringify({
      dataSource: mode,
      stats,
      categories,
      products,
      lowStockAlerts,
      orders,
      reviews,
      settings,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    },
  );
};
