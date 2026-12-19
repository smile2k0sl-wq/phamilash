/// <reference types="@cloudflare/workers-types" />
import { and, eq, desc, asc, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { ensureD1Initialized } from '../../db/bootstrap';
import {
  cachedCatalogRead,
  invalidateCatalogCache,
} from '../cache/catalog-cache';
import {
  backInStockSubscriptions,
  categories,
  coupons,
  newsletterSubscribers,
  orderItems,
  orders,
  products,
  productVariants,
  reviews,
  siteSettings,
  type ProductRow,
  type ProductVariantRow,
} from '../../db/schema';
import { SEED_BLOG_ARTICLES } from '../../db/seed';
import { listBlogArticles } from '../blog/articles';
import {
  DEFAULT_FEATURE_FLAGS,
  resolveFeatureFlags,
  type FeatureFlags,
} from '../feature-flags';
import {
  DEFAULT_BRAND_THEME,
  DEFAULT_HERO_SLIDES,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_SOCIAL_LINKS,
  type HomeSectionImagesSetting,
  type SocialLinksSetting,
  type BrandThemeSetting,
  type HeroSlideSetting,
  type StoreSiteSettings,
} from '../site-settings';
import type {
  BlogArticleSummary,
  Category,
  CollectionFilterParams,
  Coupon,
  InventoryStatus,
  PredictiveSearchResult,
  Product,
  ProductSpecs,
  ProductVariant,
  Review,
  SeoMeta,
  ShippingZoneConfig,
  ShippingZoneId,
  SiblingProductLink,
} from '../types';
import { filterAndSortProducts } from '../utils/collection-filters';
import { SHIPPING_ZONES } from '../utils/currency';
import type {
  AdminDashboardStats,
  AdminOrder,
  CommerceRepository,
  CreateOrderInput,
  ProductUpsertInput,
  VariantUpsertInput,
} from './types';

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapVariant(row: ProductVariantRow): ProductVariant {
  return {
    id: row.id,
    productId: row.productId,
    sku: row.sku,
    dimension: row.dimension,
    curl: row.curl,
    thickness: row.thickness,
    length: row.length,
    lengthType: row.lengthType,
    optionLabel: row.optionLabel,
    priceUsdCents: row.priceUsdCents,
    compareAtPriceCents: row.compareAtPriceCents,
    stockQuantity: row.stockQuantity,
    weightGrams: row.weightGrams,
    imageUrl: row.imageUrl,
    isActive: row.isActive,
    sapoVariantId: row.sapoVariantId ?? null,
    sapoSku: row.sapoSku ?? null,
  };
}

function uniqueSorted(values: Array<string | null | undefined>): string[] {
  const set = new Set<string>();
  for (const val of values) {
    if (val) set.add(val);
  }
  return Array.from(set);
}

const D1_PARAM_CHUNK_SIZE = 50;

function chunkArray<T>(items: T[], size = D1_PARAM_CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export class D1Repository implements CommerceRepository {
  private readonly d1: D1Database;
  private readonly kv?: KVNamespace;

  constructor(d1: D1Database, kv?: KVNamespace) {
    this.d1 = d1;
    this.kv = kv;
  }

  private async getDb() {
    await ensureD1Initialized(this.d1);
    return drizzle(this.d1);
  }

  private async hydrateProducts(rows: ProductRow[]): Promise<Product[]> {
    if (rows.length === 0) return [];
    const db = await this.getDb();
    const productIds = rows.map((r) => r.id);

    const [catRows, variantRows, reviewRows] =
      productIds.length > D1_PARAM_CHUNK_SIZE
        ? await Promise.all([
            db.select().from(categories),
            db.select().from(productVariants),
            db.select().from(reviews),
          ])
        : await Promise.all([
            db.select().from(categories),
            db
              .select()
              .from(productVariants)
              .where(inArray(productVariants.productId, productIds)),
            db
              .select()
              .from(reviews)
              .where(inArray(reviews.productId, productIds)),
          ]);

    const catSlugById = new Map(catRows.map((c) => [c.id, c.slug]));
    const variantsByProduct = new Map<string, ProductVariant[]>();
    for (const v of variantRows) {
      const list = variantsByProduct.get(v.productId) ?? [];
      list.push(mapVariant(v));
      variantsByProduct.set(v.productId, list);
    }

    const approvedReviewsByProduct = new Map<string, number[]>();
    for (const r of reviewRows) {
      if (r.status !== 'approved') continue;
      const list = approvedReviewsByProduct.get(r.productId) ?? [];
      list.push(r.rating);
      approvedReviewsByProduct.set(r.productId, list);
    }

    return rows.map((row) => {
      const catSlug = catSlugById.get(row.categoryId) ?? 'all';
      const ratings = approvedReviewsByProduct.get(row.id) ?? [];
      const avg =
        ratings.length > 0
          ? Math.round(
              (ratings.reduce((s, x) => s + x, 0) / ratings.length) * 10,
            ) / 10
          : 4.9;
      const collectionSlugs = safeJson<string[]>(row.collectionSlugsJson, [
        'all',
        catSlug,
      ]);

      return {
        id: row.id,
        slug: row.slug,
        siblingGroupId: row.siblingGroupId,
        siblingLabel: row.siblingLabel,
        siblingFanType: row.siblingFanType,
        siblingColor: row.siblingColor,
        siblingColorHex: row.siblingColorHex,
        title: row.title,
        subtitle: row.subtitle,
        description: row.description,
        specs: safeJson<ProductSpecs>(row.specsJson, {}),
        badges: safeJson<string[]>(row.badgesJson, []),
        images: safeJson<string[]>(row.imagesJson, []),
        categoryId: row.categoryId,
        categorySlug: catSlug,
        collectionSlugs,
        status: row.status,
        isFeatured: row.isFeatured,
        isBestSeller: row.isBestSeller,
        salesRank: row.salesRank,
        seoMeta: safeJson<SeoMeta>(row.seoMetaJson, {
          title: `${row.title} | Phami Lash`,
          description: row.description.slice(0, 155),
        }),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        variants: variantsByProduct.get(row.id) ?? [],
        ratingAverage: avg,
        reviewCount: ratings.length,
      };
    });
  }

  async getCategories(): Promise<Category[]> {
    return cachedCatalogRead('categories', this.kv, async () => {
      const db = await this.getDb();
      const rows = await db
        .select()
        .from(categories)
        .orderBy(asc(categories.sortOrder));
      return rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        parentId: c.parentId,
        imageUrl: c.imageUrl,
        sortOrder: c.sortOrder,
      }));
    });
  }

  async getCategoryBySlug(slug: string): Promise<Category | null> {
    const all = await this.getCategories();
    return all.find((c) => c.slug === slug) ?? null;
  }

  async getProducts(): Promise<Product[]> {
    return cachedCatalogRead('products', this.kv, async () => {
      const db = await this.getDb();
      const rows = await db
        .select()
        .from(products)
        .where(eq(products.status, 'active'))
        .orderBy(asc(products.salesRank));
      return this.hydrateProducts(rows);
    });
  }

  async getAllProductsAdmin(): Promise<Product[]> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(products)
      .orderBy(asc(products.salesRank), desc(products.updatedAt));
    return this.hydrateProducts(rows);
  }

  async getFeaturedProducts(limit = 8): Promise<Product[]> {
    const allActive = await this.getProducts();
    const featured = allActive.filter((p) => p.isFeatured);
    if (featured.length >= limit) {
      return featured.slice(0, limit);
    }
    return allActive.slice(0, limit);
  }

  async getProductsByCategorySlugs(
    slugs: string[],
    limitPerCategory = 8,
  ): Promise<Record<string, Product[]>> {
    const allActive = await this.getProducts();
    const result: Record<string, Product[]> = {};
    for (const slug of slugs) {
      result[slug] = allActive
        .filter((p) => p.categorySlug === slug || p.collectionSlugs.includes(slug))
        .slice(0, limitPerCategory);
    }
    return result;
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    const allActive = await this.getProducts();
    return allActive.find((p) => p.slug === slug) ?? null;
  }

  async getSiblingProducts(siblingGroupId: string): Promise<SiblingProductLink[]> {
    const allActive = await this.getProducts();
    const siblings = allActive.filter((p) => p.siblingGroupId === siblingGroupId);
    return siblings.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      siblingLabel: p.siblingLabel ?? p.title,
      siblingFanType: p.siblingFanType,
      siblingColor: p.siblingColor,
      siblingColorHex: p.siblingColorHex,
      primaryImage: p.images[0] ?? '',
      inStock: p.variants.some((v) => v.isActive && v.stockQuantity > 0),
    }));
  }

  async getProductsByCollection(
    collectionSlug: string,
    filters: CollectionFilterParams = {},
  ) {
    const [category, activeProducts] = await Promise.all([
      this.getCategoryBySlug(collectionSlug),
      this.getProducts(),
    ]);

    const baseProducts = activeProducts.filter((p) => {
      if (collectionSlug === 'all') return true;
      if (collectionSlug === 'sale') {
        return (
          p.collectionSlugs.includes('sale') ||
          p.variants.some(
            (v) =>
              v.compareAtPriceCents !== null &&
              v.compareAtPriceCents > v.priceUsdCents,
          )
        );
      }
      return (
        p.categorySlug === collectionSlug ||
        p.collectionSlugs.includes(collectionSlug)
      );
    });

    const allVariants = baseProducts.flatMap((p) =>
      p.variants.filter((v) => v.isActive),
    );
    const allPrices = allVariants.map((v) => v.priceUsdCents / 100);

    const availableFacets = {
      dimensions: uniqueSorted(allVariants.map((v) => v.dimension)),
      curls: uniqueSorted(allVariants.map((v) => v.curl)),
      thicknesses: uniqueSorted(allVariants.map((v) => v.thickness)),
      lengths: uniqueSorted(allVariants.map((v) => v.length)),
      minPriceUsd: allPrices.length > 0 ? Math.floor(Math.min(...allPrices)) : 0,
      maxPriceUsd: allPrices.length > 0 ? Math.ceil(Math.max(...allPrices)) : 200,
    };

    const filtered = filterAndSortProducts(baseProducts, filters);
    return { category, products: filtered, availableFacets };
  }

  async getVariantById(variantId: string) {
    const db = await this.getDb();
    const vRows = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
      .limit(1);
    const vRow = vRows[0];
    if (!vRow) return null;

    const pRows = await db
      .select()
      .from(products)
      .where(eq(products.id, vRow.productId))
      .limit(1);
    if (!pRows[0]) return null;

    const hydrated = await this.hydrateProducts(pRows);
    const product = hydrated[0];
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) return null;
    return { product, variant };
  }

  async getVariantBySku(sku: string) {
    const db = await this.getDb();
    const vRows = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.sku, sku.trim()))
      .limit(1);
    const vRow = vRows[0];
    if (!vRow) return null;
    return this.getVariantById(vRow.id);
  }

  async getInventoryByVariantIds(
    variantIds: string[],
  ): Promise<InventoryStatus[]> {
    if (variantIds.length === 0) return [];
    const db = await this.getDb();
    const groups = await Promise.all(
      chunkArray(variantIds).map((chunk) =>
        db
          .select()
          .from(productVariants)
          .where(inArray(productVariants.id, chunk)),
      ),
    );
    return groups.flat().map((v) => ({
      variantId: v.id,
      sku: v.sku,
      stockQuantity: v.stockQuantity,
      inStock: v.isActive && v.stockQuantity > 0,
      priceUsdCents: v.priceUsdCents,
    }));
  }

  async getReviewsByProductId(productId: string): Promise<Review[]> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, productId))
      .orderBy(desc(reviews.createdAt));

    return rows
      .filter((r) => r.status === 'approved')
      .map((r) => ({
        id: r.id,
        productId: r.productId,
        authorName: r.authorName,
        authorRole: r.authorRole,
        rating: r.rating,
        title: r.title,
        body: r.body,
        images: safeJson<string[]>(r.imagesJson, []),
        isVerifiedPurchase: r.isVerifiedPurchase,
        status: r.status,
        createdAt: r.createdAt,
      }));
  }

  async getAllReviewsAdmin(): Promise<Array<Review & { productTitle: string }>> {
    const db = await this.getDb();
    const [revRows, prodRows] = await Promise.all([
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
      db.select({ id: products.id, title: products.title }).from(products),
    ]);
    const titleById = new Map(prodRows.map((p) => [p.id, p.title]));
    return revRows.map((r) => ({
      id: r.id,
      productId: r.productId,
      productTitle: titleById.get(r.productId) ?? r.productId,
      authorName: r.authorName,
      authorRole: r.authorRole,
      rating: r.rating,
      title: r.title,
      body: r.body,
      images: safeJson<string[]>(r.imagesJson, []),
      isVerifiedPurchase: r.isVerifiedPurchase,
      status: r.status,
      createdAt: r.createdAt,
    }));
  }

  async createReview(input: {
    productId: string;
    authorName: string;
    authorRole?: string;
    rating: number;
    title: string;
    body: string;
  }): Promise<Review> {
    const db = await this.getDb();
    const id = `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = new Date().toISOString();
    const clampedRating = Math.max(1, Math.min(5, Math.round(input.rating)));

    await db.insert(reviews).values({
      id,
      productId: input.productId,
      authorName: input.authorName.trim(),
      authorRole: input.authorRole?.trim() || 'Lash Artist',
      rating: clampedRating,
      title: input.title.trim(),
      body: input.body.trim(),
      imagesJson: '[]',
      isVerifiedPurchase: false,
      status: 'pending',
      createdAt: now,
    });

    return {
      id,
      productId: input.productId,
      authorName: input.authorName.trim(),
      authorRole: input.authorRole?.trim() || 'Lash Artist',
      rating: clampedRating,
      title: input.title.trim(),
      body: input.body.trim(),
      images: [],
      isVerifiedPurchase: false,
      status: 'pending',
      createdAt: now,
    };
  }

  async updateReviewStatus(
    reviewId: string,
    status: 'pending' | 'approved',
  ): Promise<void> {
    const db = await this.getDb();
    await db.update(reviews).set({ status }).where(eq(reviews.id, reviewId));
    await invalidateCatalogCache(this.kv, ['products']);
  }

  async deleteReview(reviewId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete(reviews).where(eq(reviews.id, reviewId));
    await invalidateCatalogCache(this.kv, ['products']);
  }

  async getCouponByCode(code: string): Promise<Coupon | null> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, code.trim().toUpperCase()))
      .limit(1);
    const c = rows[0];
    if (!c || !c.isActive) return null;
    return {
      id: c.id,
      code: c.code,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderCents: c.minOrderCents,
      maxUses: c.maxUses,
      usedCount: c.usedCount,
      expiresAt: c.expiresAt,
      isActive: c.isActive,
    };
  }

  async getBlogArticles(): Promise<BlogArticleSummary[]> {
    try {
      const live = await listBlogArticles({ includeDrafts: false });
      if (live.length > 0) {
        return live.map((a) => ({
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          category: a.category,
          publishedAt: a.publishedAt,
          readTimeMinutes: a.readTimeMinutes,
          imageUrl: a.coverImageUrl || '',
        }));
      }
    } catch {
      // Fallback to built-in seed articles
    }
    return [...SEED_BLOG_ARTICLES];
  }

  async searchStorefront(query: string): Promise<PredictiveSearchResult> {
    const q = query.trim().toLowerCase();
    if (!q) {
      return { query, products: [], collections: [], articles: [] };
    }
    const [activeProducts, cats, blogArticlesList] = await Promise.all([
      this.getProducts(),
      this.getCategories(),
      this.getBlogArticles(),
    ]);

    const matchedProducts = activeProducts.filter((p) => {
      const haystack = [
        p.title,
        p.subtitle,
        p.description,
        p.siblingLabel ?? '',
        p.categorySlug,
        ...p.variants.map(
          (v) => `${v.sku} ${v.dimension ?? ''} ${v.curl ?? ''} ${v.length ?? ''}`,
        ),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const matchedCollections = cats.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q),
    );

    const matchedArticles = blogArticlesList.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q),
    );

    return {
      query,
      products: matchedProducts,
      collections: matchedCollections,
      articles: matchedArticles,
    };
  }

  async getSiteSettings(): Promise<StoreSiteSettings> {
    return cachedCatalogRead('settings', this.kv, async () => {
      const db = await this.getDb();
      const rows = await db.select().from(siteSettings);
      const map = new Map(rows.map((r) => [r.key, r.valueJson]));

      const featureFlags = resolveFeatureFlags(
        safeJson<Partial<FeatureFlags>>(map.get('feature_flags'), DEFAULT_FEATURE_FLAGS),
      );
      const brand: BrandThemeSetting = {
        ...DEFAULT_BRAND_THEME,
        ...safeJson<Partial<BrandThemeSetting>>(map.get('brand_theme'), {}),
      };
      const shippingZones: Record<ShippingZoneId, ShippingZoneConfig> = {
        ...SHIPPING_ZONES,
        ...safeJson<Partial<Record<ShippingZoneId, ShippingZoneConfig>>>(
          map.get('shipping_zones'),
          {},
        ),
      };
      const heroSlides = safeJson<HeroSlideSetting[]>(
        map.get('hero_slides'),
        DEFAULT_HERO_SLIDES,
      );

      const socialLinks: SocialLinksSetting = {
        ...DEFAULT_SOCIAL_LINKS,
        ...safeJson<Partial<SocialLinksSetting>>(map.get('social_links'), {}),
      };

      const rawHome = safeJson<Partial<HomeSectionImagesSetting>>(
        map.get('home_sections'),
        {},
      );
      const homeSections: HomeSectionImagesSetting = {
        wholesaleBannerUrl:
          rawHome.wholesaleBannerUrl ?? DEFAULT_HOME_SECTIONS.wholesaleBannerUrl,
        newArrivalBannerUrl:
          rawHome.newArrivalBannerUrl ?? DEFAULT_HOME_SECTIONS.newArrivalBannerUrl,
        ourStoryImageUrl:
          rawHome.ourStoryImageUrl ?? DEFAULT_HOME_SECTIONS.ourStoryImageUrl,
        popularCollections: {
          ...DEFAULT_HOME_SECTIONS.popularCollections,
          ...(rawHome.popularCollections ?? {}),
        },
        testimonialPortraits: Array.isArray(rawHome.testimonialPortraits)
          ? [0, 1, 2, 3].map((i) => rawHome.testimonialPortraits?.[i] ?? '')
          : [...DEFAULT_HOME_SECTIONS.testimonialPortraits],
      };

      return {
        featureFlags,
        brand,
        shippingZones,
        heroSlides,
        socialLinks,
        homeSections,
      };
    });
  }

  async getFeatureFlags(): Promise<FeatureFlags> {
    const settings = await this.getSiteSettings();
    return settings.featureFlags;
  }

  async updateSiteSettings(
    partial: Partial<StoreSiteSettings>,
  ): Promise<StoreSiteSettings> {
    const db = await this.getDb();
    const current = await this.getSiteSettings();
    const next: StoreSiteSettings = {
      featureFlags: partial.featureFlags
        ? resolveFeatureFlags({ ...current.featureFlags, ...partial.featureFlags })
        : current.featureFlags,
      brand: partial.brand ? { ...current.brand, ...partial.brand } : current.brand,
      shippingZones: partial.shippingZones
        ? { ...current.shippingZones, ...partial.shippingZones }
        : current.shippingZones,
      heroSlides: partial.heroSlides ?? current.heroSlides,
      socialLinks: partial.socialLinks
        ? { ...DEFAULT_SOCIAL_LINKS, ...current.socialLinks, ...partial.socialLinks }
        : current.socialLinks,
      homeSections: partial.homeSections
        ? {
            ...DEFAULT_HOME_SECTIONS,
            ...(current.homeSections ?? {}),
            ...partial.homeSections,
            popularCollections: {
              ...DEFAULT_HOME_SECTIONS.popularCollections,
              ...(current.homeSections?.popularCollections ?? {}),
              ...(partial.homeSections.popularCollections ?? {}),
            },
            testimonialPortraits: Array.isArray(partial.homeSections.testimonialPortraits)
              ? [0, 1, 2, 3].map(
                  (i) => partial.homeSections?.testimonialPortraits?.[i] ?? '',
                )
              : current.homeSections?.testimonialPortraits ?? [
                  ...DEFAULT_HOME_SECTIONS.testimonialPortraits,
                ],
          }
        : current.homeSections,
    };

    const entries: Array<[string, unknown]> = [
      ['feature_flags', next.featureFlags],
      ['brand_theme', next.brand],
      ['shipping_zones', next.shippingZones],
      ['hero_slides', next.heroSlides],
      ['social_links', next.socialLinks ?? DEFAULT_SOCIAL_LINKS],
      ['home_sections', next.homeSections ?? DEFAULT_HOME_SECTIONS],
    ];

    for (const [key, value] of entries) {
      await db
        .insert(siteSettings)
        .values({ key, valueJson: JSON.stringify(value) })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { valueJson: JSON.stringify(value) },
        });
    }

    await invalidateCatalogCache(this.kv, ['settings']);
    return next;
  }

  async upsertProduct(input: ProductUpsertInput): Promise<Product> {
    const db = await this.getDb();
    const now = new Date().toISOString();
    const id = input.id || `prod-${Date.now()}`;
    const cleanSlug = input.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');

    const catRow = await db
      .select()
      .from(categories)
      .where(eq(categories.id, input.categoryId))
      .limit(1);
    const catSlug = catRow[0]?.slug ?? 'all';
    const collectionSlugs = Array.from(
      new Set(['all', catSlug, ...(input.collectionSlugs ?? [])]),
    );

    const existing = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (existing[0]) {
      await db
        .update(products)
        .set({
          slug: cleanSlug,
          title: input.title.trim(),
          subtitle: input.subtitle?.trim() ?? existing[0].subtitle,
          description: input.description?.trim() ?? existing[0].description,
          categoryId: input.categoryId,
          collectionSlugsJson: JSON.stringify(collectionSlugs),
          siblingGroupId:
            input.siblingGroupId !== undefined
              ? input.siblingGroupId || null
              : existing[0].siblingGroupId,
          siblingLabel:
            input.siblingLabel !== undefined
              ? input.siblingLabel || null
              : existing[0].siblingLabel,
          siblingFanType:
            input.siblingFanType !== undefined
              ? input.siblingFanType || null
              : existing[0].siblingFanType,
          siblingColor:
            input.siblingColor !== undefined
              ? input.siblingColor || null
              : existing[0].siblingColor,
          siblingColorHex:
            input.siblingColorHex !== undefined
              ? input.siblingColorHex || null
              : existing[0].siblingColorHex,
          badgesJson: JSON.stringify(
            input.badges ?? safeJson<string[]>(existing[0].badgesJson, []),
          ),
          imagesJson: JSON.stringify(
            input.images ?? safeJson<string[]>(existing[0].imagesJson, []),
          ),
          status: input.status,
          isFeatured: input.isFeatured ?? existing[0].isFeatured,
          isBestSeller: input.isBestSeller ?? existing[0].isBestSeller,
          salesRank: input.salesRank ?? existing[0].salesRank,
          seoMetaJson: input.seoMeta
            ? JSON.stringify(input.seoMeta)
            : existing[0].seoMetaJson,
          updatedAt: now,
        })
        .where(eq(products.id, id));
    } else {
      await db.insert(products).values({
        id,
        slug: cleanSlug,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() ?? '',
        description: input.description?.trim() ?? '',
        specsJson: '{}',
        badgesJson: JSON.stringify(input.badges ?? []),
        imagesJson: JSON.stringify(input.images ?? []),
        collectionSlugsJson: JSON.stringify(collectionSlugs),
        categoryId: input.categoryId,
        siblingGroupId: input.siblingGroupId || null,
        siblingLabel: input.siblingLabel || null,
        siblingFanType: input.siblingFanType || null,
        siblingColor: input.siblingColor || null,
        siblingColorHex: input.siblingColorHex || null,
        status: input.status,
        isFeatured: input.isFeatured ?? false,
        isBestSeller: input.isBestSeller ?? false,
        salesRank: input.salesRank ?? 50,
        seoMetaJson: JSON.stringify(
          input.seoMeta ?? {
            title: `${input.title.trim()} | Phami Lash`,
            description: (input.description ?? '').slice(0, 155),
          },
        ),
        createdAt: now,
        updatedAt: now,
      });

      // Create 1 default variant so newly added products are immediately sellable
      const defaultSku = `PHM-${Date.now().toString().slice(-6)}`;
      await db.insert(productVariants).values({
        id: `${id}-v1`,
        productId: id,
        sku: defaultSku,
        dimension: null,
        curl: null,
        thickness: null,
        length: null,
        lengthType: 'single',
        optionLabel: 'Standard',
        priceUsdCents: 2500,
        compareAtPriceCents: null,
        stockQuantity: 25,
        weightGrams: 50,
        imageUrl: null,
        isActive: true,
      });
    }

    const updated = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    await invalidateCatalogCache(this.kv, ['products']);
    const hydrated = await this.hydrateProducts(updated);
    return hydrated[0];
  }

  async deleteProduct(productId: string): Promise<void> {
    const db = await this.getDb();
    await db
      .delete(productVariants)
      .where(eq(productVariants.productId, productId));
    await db.delete(reviews).where(eq(reviews.productId, productId));
    await db.delete(products).where(eq(products.id, productId));
    await invalidateCatalogCache(this.kv, ['products']);
  }

  async upsertVariant(input: VariantUpsertInput): Promise<ProductVariant> {
    const db = await this.getDb();
    const id = input.id || `${input.productId}-v-${Date.now()}`;
    const existing = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, id))
      .limit(1);

    const payload = {
      productId: input.productId,
      sku: input.sku.trim().toUpperCase(),
      dimension: input.dimension || null,
      curl: input.curl || null,
      thickness: input.thickness || null,
      length: input.length || null,
      lengthType: input.lengthType ?? 'single',
      optionLabel:
        input.optionLabel ||
        [input.dimension, input.curl ? `${input.curl} Curl` : null, input.length]
          .filter(Boolean)
          .join(' / ') ||
        input.sku.trim().toUpperCase(),
      priceUsdCents: Math.max(0, Math.round(input.priceUsdCents)),
      compareAtPriceCents:
        typeof input.compareAtPriceCents === 'number' &&
        input.compareAtPriceCents > 0
          ? Math.round(input.compareAtPriceCents)
          : null,
      stockQuantity: Math.max(0, Math.floor(input.stockQuantity)),
      weightGrams: input.weightGrams ?? 45,
      imageUrl: input.imageUrl ?? null,
      isActive: input.isActive ?? true,
      sapoVariantId:
        input.sapoVariantId !== undefined
          ? input.sapoVariantId?.trim() || null
          : (existing[0]?.sapoVariantId ?? null),
      sapoSku:
        input.sapoSku !== undefined
          ? input.sapoSku?.trim() || null
          : (existing[0]?.sapoSku ?? null),
    };

    if (existing[0]) {
      await db
        .update(productVariants)
        .set(payload)
        .where(eq(productVariants.id, id));
    } else {
      await db.insert(productVariants).values({ id, ...payload });
    }

    const saved = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, id))
      .limit(1);
    await invalidateCatalogCache(this.kv, ['products']);
    return mapVariant(saved[0]);
  }

  async deleteVariant(variantId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete(productVariants).where(eq(productVariants.id, variantId));
    await invalidateCatalogCache(this.kv, ['products']);
  }

  private async hydrateOrders(
    orderRows: Array<typeof orders.$inferSelect>,
  ): Promise<AdminOrder[]> {
    if (orderRows.length === 0) return [];
    const db = await this.getDb();
    const ids = orderRows.map((o) => o.id);
    const itemGroups = await Promise.all(
      chunkArray(ids).map((chunk) =>
        db.select().from(orderItems).where(inArray(orderItems.orderId, chunk)),
      ),
    );
    const itemRows = itemGroups.flat();

    const itemsByOrder = new Map<string, AdminOrder['items']>();
    for (const item of itemRows) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push({
        id: item.id,
        orderId: item.orderId,
        variantId: item.variantId,
        sku: item.sku,
        titleSnapshot: item.titleSnapshot,
        variantSnapshot: item.variantSnapshot,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
      });
      itemsByOrder.set(item.orderId, list);
    }

    return orderRows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerEmail: o.customerEmail,
      customerName: o.customerName,
      shippingAddress: safeJson<Record<string, string>>(o.shippingAddressJson, {}),
      shippingZone: o.shippingZone,
      orderNote: o.orderNote,
      displayCurrency: o.displayCurrency,
      chargedCurrency: o.chargedCurrency,
      subtotalCents: o.subtotalCents,
      shippingCents: o.shippingCents,
      discountCents: o.discountCents,
      totalCents: o.totalCents,
      paymentProvider: o.paymentProvider,
      paymentIntentId: o.paymentIntentId,
      gatewayOrderRef: o.gatewayOrderRef ?? null,
      settlementCurrency: o.settlementCurrency === 'VND' ? 'VND' : 'USD',
      settlementAmountMinor: Number(o.settlementAmountMinor ?? o.totalCents),
      settlementFxRate: Number(o.settlementFxRate ?? 1),
      consentAcceptedAt: o.consentAcceptedAt ?? null,
      marketingOptIn: Boolean(o.marketingOptIn),
      piiAnonymizedAt: o.piiAnonymizedAt ?? null,
      paymentStatus: o.paymentStatus,
      fulfillmentStatus: o.fulfillmentStatus,
      sapoOrderId: o.sapoOrderId,
      trackingNumber: o.trackingNumber,
      createdAt: o.createdAt,
      items: itemsByOrder.get(o.id) ?? [],
    }));
  }

  async getOrders(): Promise<AdminOrder[]> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));
    return this.hydrateOrders(rows);
  }

  async getOrdersByEmail(email: string): Promise<AdminOrder[]> {
    const clean = email.trim().toLowerCase();
    if (!clean) return [];
    const db = await this.getDb();
    // Uses idx_orders_email (exact match on normalized lowercase customer_email)
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.customerEmail, clean))
      .orderBy(desc(orders.createdAt))
      .limit(100);
    return this.hydrateOrders(rows);
  }

  async getOrderById(orderId: string): Promise<AdminOrder | null> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!rows[0]) return null;
    const hydrated = await this.hydrateOrders(rows);
    return hydrated[0] ?? null;
  }

  async getOrderByNumber(orderNumber: string): Promise<AdminOrder | null> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
      .limit(1);
    if (!rows[0]) return null;
    const hydrated = await this.hydrateOrders(rows);
    return hydrated[0] ?? null;
  }

  async getOrderByPaymentIntentId(
    paymentIntentId: string,
  ): Promise<AdminOrder | null> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.paymentIntentId, paymentIntentId))
      .limit(1);
    if (!rows[0]) return null;
    const hydrated = await this.hydrateOrders(rows);
    return hydrated[0] ?? null;
  }

  async getOrderByNumberAndEmail(
    orderNumber: string,
    email: string,
  ): Promise<AdminOrder | null> {
    const db = await this.getDb();
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
      .limit(1);
    const found = rows[0];
    if (
      !found ||
      found.customerEmail.toLowerCase() !== email.trim().toLowerCase()
    ) {
      return null;
    }
    const hydrated = await this.hydrateOrders([found]);
    return hydrated[0] ?? null;
  }

  async createOrder(input: CreateOrderInput): Promise<AdminOrder> {
    const db = await this.getDb();
    const id = `ord-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const year = new Date().getUTCFullYear();
    const initialStatus = input.initialPaymentStatus ?? 'pending';

    const makeOrderNumber = () => {
      const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      let code = '';
      for (const b of bytes) code += alphabet[b % alphabet.length];
      return `PHM-${year}-${code}`;
    };

    let orderNumber = makeOrderNumber();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        await db.insert(orders).values({
          id,
          orderNumber,
          customerEmail: input.customerEmail.trim().toLowerCase(),
          customerName: input.customerName.trim(),
          shippingAddressJson: JSON.stringify(input.shippingAddress),
          shippingZone: input.shippingZone,
          orderNote: input.orderNote,
          displayCurrency: input.displayCurrency,
          chargedCurrency: 'USD',
          subtotalCents: input.subtotalCents,
          shippingCents: input.shippingCents,
          discountCents: input.discountCents,
          totalCents: input.totalCents,
          paymentProvider: input.paymentProvider,
          paymentIntentId: input.paymentIntentId ?? null,
          gatewayOrderRef: input.gatewayOrderRef ?? null,
          settlementCurrency: input.settlementCurrency ?? 'USD',
          settlementAmountMinor: input.settlementAmountMinor ?? input.totalCents,
          settlementFxRate: Math.round(input.settlementFxRate ?? 1),
          consentAcceptedAt: input.consentAcceptedAt ?? null,
          marketingOptIn: Boolean(input.marketingOptIn),
          piiAnonymizedAt: null,
          paymentStatus: initialStatus,
          fulfillmentStatus: 'unfulfilled',
          sapoOrderId: null,
          trackingNumber: null,
          createdAt: now,
        });
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (attempt < 3 && msg.toLowerCase().includes('unique') && msg.toLowerCase().includes('order_number')) {
          orderNumber = makeOrderNumber();
          continue;
        }
        throw err;
      }
    }

    if (input.items.length > 0) {
      const itemStmts = input.items.map((item, i) =>
        this.d1
          .prepare(
            `INSERT INTO order_items (id, order_id, variant_id, sku, title_snapshot, variant_snapshot, quantity, unit_price_cents)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            `oi-${Date.now()}-${i}-${crypto.randomUUID().slice(0, 6)}`,
            id,
            item.variantId,
            item.sku,
            item.titleSnapshot,
            item.variantSnapshot,
            item.quantity,
            item.unitPriceCents,
          ),
      );
      await this.d1.batch(itemStmts);

      if (initialStatus === 'paid') {
        const stockStmts = input.items.map((item) =>
          this.d1
            .prepare(
              `UPDATE product_variants
               SET stock_quantity = MAX(0, stock_quantity - ?)
               WHERE id = ?`,
            )
            .bind(item.quantity, item.variantId),
        );
        await this.d1.batch(stockStmts);
      }
    }

    if (initialStatus === 'paid') {
      await invalidateCatalogCache(this.kv, ['products']);
    }

    const created = await db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);
    const hydrated = await this.hydrateOrders(created);
    return hydrated[0];
  }

  private async decrementStockForItem(variantId: string, quantity: number) {
    await this.d1
      .prepare(
        `UPDATE product_variants
         SET stock_quantity = MAX(0, stock_quantity - ?)
         WHERE id = ?`,
      )
      .bind(quantity, variantId)
      .run();
  }

  async attachPaymentIntent(
    orderId: string,
    paymentIntentId: string,
  ): Promise<void> {
    const db = await this.getDb();
    await db
      .update(orders)
      .set({ paymentIntentId })
      .where(eq(orders.id, orderId));
  }

  /**
   * Atomic idempotency guard: updates payment_status -> 'paid' ONLY when not already 'paid'.
   * Prevents duplicate webhooks or concurrent Return URL + Webhook calls from double-decrementing
   * inventory or sending duplicate confirmation emails.
   */
  async markOrderPaidAtomic(
    orderId: string,
    paymentIntentId: string,
  ): Promise<{ transitioned: boolean; order: AdminOrder | null }> {
    await this.getDb();
    const res = await this.d1
      .prepare(
        `UPDATE orders
         SET payment_status = 'paid', payment_intent_id = COALESCE(?, payment_intent_id)
         WHERE id = ? AND payment_status != 'paid'`,
      )
      .bind(paymentIntentId, orderId)
      .run();

    const changed = (res.meta?.changes ?? 0) > 0;
    const order = await this.getOrderById(orderId);
    if (!order) {
      return { transitioned: false, order: null };
    }

    if (changed) {
      for (const item of order.items) {
        await this.decrementStockForItem(item.variantId, item.quantity);
      }
      await invalidateCatalogCache(this.kv, ['products']);
    }

    return { transitioned: changed, order };
  }

  async markOrderFailed(orderId: string): Promise<AdminOrder | null> {
    await this.getDb();
    await this.d1
      .prepare(
        `UPDATE orders
         SET payment_status = 'failed'
         WHERE id = ? AND payment_status = 'pending'`,
      )
      .bind(orderId)
      .run();
    return this.getOrderById(orderId);
  }

  async updateOrderFulfillment(
    orderId: string,
    updates: {
      fulfillmentStatus?: AdminOrder['fulfillmentStatus'];
      paymentStatus?: AdminOrder['paymentStatus'];
      trackingNumber?: string | null;
    },
  ): Promise<AdminOrder | null> {
    const db = await this.getDb();
    const existing = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!existing[0]) return null;

    await db
      .update(orders)
      .set({
        fulfillmentStatus:
          updates.fulfillmentStatus ?? existing[0].fulfillmentStatus,
        paymentStatus: updates.paymentStatus ?? existing[0].paymentStatus,
        trackingNumber:
          updates.trackingNumber !== undefined
            ? updates.trackingNumber
            : existing[0].trackingNumber,
      })
      .where(eq(orders.id, orderId));

    const updated = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    const hydrated = await this.hydrateOrders(updated);
    return hydrated[0] ?? null;
  }

  async addBackInStockSubscription(input: {
    variantId: string;
    sku: string;
    email: string;
  }): Promise<void> {
    const db = await this.getDb();
    await db.insert(backInStockSubscriptions).values({
      id: `bis-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      variantId: input.variantId,
      sku: input.sku,
      email: input.email.trim().toLowerCase(),
      notifiedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  async addNewsletterSubscriber(input: {
    email: string;
    source: 'popup' | 'footer';
  }): Promise<void> {
    const db = await this.getDb();
    await db
      .insert(newsletterSubscribers)
      .values({
        id: `news-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        email: input.email.trim().toLowerCase(),
        source: input.source,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
  }

  async getAdminDashboardStats(): Promise<AdminDashboardStats> {
    const db = await this.getDb();
    const [prodRows, varRows, ordRows, revRows, newsRows, bisRows] =
      await Promise.all([
        db.select({ status: products.status }).from(products),
        db
          .select({ stock: productVariants.stockQuantity })
          .from(productVariants),
        db
          .select({
            total: orders.totalCents,
            payStatus: orders.paymentStatus,
          })
          .from(orders),
        db.select({ status: reviews.status }).from(reviews),
        db.select({ id: newsletterSubscribers.id }).from(newsletterSubscribers),
        db
          .select({ id: backInStockSubscriptions.id })
          .from(backInStockSubscriptions),
      ]);

    return {
      activeProducts: prodRows.filter((p) => p.status === 'active').length,
      draftProducts: prodRows.filter((p) => p.status === 'draft').length,
      totalVariants: varRows.length,
      lowStockVariants: varRows.filter((v) => v.stock > 0 && v.stock <= 5).length,
      outOfStockVariants: varRows.filter((v) => v.stock <= 0).length,
      totalOrders: ordRows.length,
      revenueUsdCents: ordRows
        .filter((o) => o.payStatus === 'paid')
        .reduce((sum, o) => sum + o.total, 0),
      pendingReviews: revRows.filter((r) => r.status === 'pending').length,
      newsletterSubscribers: newsRows.length,
      backInStockSubscribers: bisRows.length,
    };
  }
}
