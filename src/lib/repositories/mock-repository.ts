import {
  SEED_BLOG_ARTICLES,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from '../../db/seed';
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
  ProductVariant,
  Review,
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

function hasInStockVariant(product: Product): boolean {
  return product.variants.some((v) => v.isActive && v.stockQuantity > 0);
}

function uniqueSorted(values: Array<string | null | undefined>): string[] {
  const set = new Set<string>();
  for (const val of values) {
    if (val) set.add(val);
  }
  return Array.from(set);
}

export class MockRepository implements CommerceRepository {
  private productsState: Product[] = structuredClone(SEED_PRODUCTS);
  private reviewsState: Review[] = structuredClone(SEED_REVIEWS);
  private ordersState: AdminOrder[] = [
    {
      id: 'ord-demo-8842',
      orderNumber: 'PHM-2026-8842',
      customerEmail: 'artist@demo.com',
      customerName: 'Hannah Miller · Luxe Lash Studio',
      shippingAddress: {
        address: '1200 Congress Ave, Suite 4B',
        city: 'Austin',
        postalCode: '78701',
        country: 'United States',
      },
      shippingZone: 'north_america',
      orderNote: 'Please include printed curl mapping chart.',
      displayCurrency: 'USD',
      chargedCurrency: 'USD',
      subtotalCents: 11300,
      shippingCents: 1200,
      discountCents: 565,
      totalCents: 11935,
      paymentProvider: 'mock',
      paymentIntentId: 'mock_pi_8842',
      paymentStatus: 'paid',
      fulfillmentStatus: 'shipped',
      sapoOrderId: null,
      trackingNumber: 'DHL-8924-5519-02',
      createdAt: '2026-12-15T10:30:00Z',
      items: [],
    },
  ];
  private settingsState: StoreSiteSettings = {
    featureFlags: { ...DEFAULT_FEATURE_FLAGS },
    brand: { ...DEFAULT_BRAND_THEME },
    shippingZones: structuredClone(SHIPPING_ZONES),
    heroSlides: structuredClone(DEFAULT_HERO_SLIDES),
    socialLinks: { ...DEFAULT_SOCIAL_LINKS },
    homeSections: structuredClone(DEFAULT_HOME_SECTIONS),
  };

  async getCategories(): Promise<Category[]> {
    return [...SEED_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getCategoryBySlug(slug: string): Promise<Category | null> {
    return SEED_CATEGORIES.find((c) => c.slug === slug) ?? null;
  }

  async getProducts(): Promise<Product[]> {
    return this.productsState.filter((p) => p.status === 'active');
  }

  async getAllProductsAdmin(): Promise<Product[]> {
    return [...this.productsState];
  }

  async getFeaturedProducts(limit = 8): Promise<Product[]> {
    return this.productsState
      .filter((p) => p.status === 'active' && p.isFeatured)
      .sort((a, b) => a.salesRank - b.salesRank)
      .slice(0, limit);
  }

  async getProductsByCategorySlugs(
    slugs: string[],
    limitPerCategory = 8,
  ): Promise<Record<string, Product[]>> {
    const result: Record<string, Product[]> = {};
    for (const slug of slugs) {
      result[slug] = this.productsState
        .filter(
          (p) =>
            p.status === 'active' &&
            (p.categorySlug === slug || p.collectionSlugs.includes(slug)),
        )
        .sort((a, b) => a.salesRank - b.salesRank)
        .slice(0, limitPerCategory);
    }
    return result;
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    return (
      this.productsState.find(
        (p) => p.status === 'active' && p.slug === slug,
      ) ?? null
    );
  }

  async getSiblingProducts(siblingGroupId: string): Promise<SiblingProductLink[]> {
    return this.productsState
      .filter(
        (p) => p.status === 'active' && p.siblingGroupId === siblingGroupId,
      )
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        siblingLabel: p.siblingLabel ?? p.title,
        siblingFanType: p.siblingFanType,
        siblingColor: p.siblingColor,
        siblingColorHex: p.siblingColorHex,
        primaryImage: p.images[0] ?? '',
        inStock: hasInStockVariant(p),
      }));
  }

  async getProductsByCollection(
    collectionSlug: string,
    filters: CollectionFilterParams = {},
  ) {
    const category = await this.getCategoryBySlug(collectionSlug);
    const baseProducts = this.productsState.filter((p) => {
      if (p.status !== 'active') return false;
      if (collectionSlug === 'all') return true;
      return p.collectionSlugs.includes(collectionSlug);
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
    for (const product of this.productsState) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (variant) return { product, variant };
    }
    return null;
  }

  async getVariantBySku(sku: string) {
    const normalized = sku.trim().toLowerCase();
    for (const product of this.productsState) {
      const variant = product.variants.find(
        (v) => v.sku.toLowerCase() === normalized,
      );
      if (variant) return { product, variant };
    }
    return null;
  }

  async getInventoryByVariantIds(
    variantIds: string[],
  ): Promise<InventoryStatus[]> {
    const idSet = new Set(variantIds);
    const results: InventoryStatus[] = [];
    for (const product of this.productsState) {
      for (const variant of product.variants) {
        if (idSet.has(variant.id)) {
          results.push({
            variantId: variant.id,
            sku: variant.sku,
            stockQuantity: variant.stockQuantity,
            inStock: variant.isActive && variant.stockQuantity > 0,
            priceUsdCents: variant.priceUsdCents,
          });
        }
      }
    }
    return results;
  }

  async getReviewsByProductId(productId: string): Promise<Review[]> {
    return this.reviewsState
      .filter((r) => r.productId === productId && r.status === 'approved')
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async getAllReviewsAdmin(): Promise<Array<Review & { productTitle: string }>> {
    return this.reviewsState.map((r) => ({
      ...r,
      productTitle:
        this.productsState.find((p) => p.id === r.productId)?.title ?? r.productId,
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
    const rev: Review = {
      id: `rev-${Date.now()}`,
      productId: input.productId,
      authorName: input.authorName,
      authorRole: input.authorRole ?? 'Lash Artist',
      rating: input.rating,
      title: input.title,
      body: input.body,
      images: [],
      isVerifiedPurchase: false,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.reviewsState.unshift(rev);
    return rev;
  }

  async updateReviewStatus(
    reviewId: string,
    status: 'pending' | 'approved',
  ): Promise<void> {
    const found = this.reviewsState.find((r) => r.id === reviewId);
    if (found) found.status = status;
  }

  async deleteReview(reviewId: string): Promise<void> {
    this.reviewsState = this.reviewsState.filter((r) => r.id !== reviewId);
  }

  async getCouponByCode(code: string): Promise<Coupon | null> {
    const normalized = code.trim().toUpperCase();
    return (
      SEED_COUPONS.find(
        (c) => c.code.toUpperCase() === normalized && c.isActive,
      ) ?? null
    );
  }

  async getBlogArticles(): Promise<BlogArticleSummary[]> {
    return [...SEED_BLOG_ARTICLES];
  }

  async searchStorefront(query: string): Promise<PredictiveSearchResult> {
    const q = query.trim().toLowerCase();
    if (!q) return { query, products: [], collections: [], articles: [] };

    const products = this.productsState.filter((p) => {
      if (p.status !== 'active') return false;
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

    const collections = SEED_CATEGORIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q),
    );

    const articles = SEED_BLOG_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q),
    );

    return { query, products, collections, articles };
  }

  async getFeatureFlags(): Promise<FeatureFlags> {
    return { ...this.settingsState.featureFlags };
  }

  async getSiteSettings(): Promise<StoreSiteSettings> {
    return structuredClone(this.settingsState);
  }

  async updateSiteSettings(
    partial: Partial<StoreSiteSettings>,
  ): Promise<StoreSiteSettings> {
    this.settingsState = {
      featureFlags: partial.featureFlags
        ? resolveFeatureFlags({
            ...this.settingsState.featureFlags,
            ...partial.featureFlags,
          })
        : this.settingsState.featureFlags,
      brand: partial.brand
        ? { ...this.settingsState.brand, ...partial.brand }
        : this.settingsState.brand,
      shippingZones: partial.shippingZones
        ? { ...this.settingsState.shippingZones, ...partial.shippingZones }
        : this.settingsState.shippingZones,
      heroSlides: partial.heroSlides ?? this.settingsState.heroSlides,
      socialLinks: partial.socialLinks
        ? {
            ...DEFAULT_SOCIAL_LINKS,
            ...this.settingsState.socialLinks,
            ...partial.socialLinks,
          }
        : this.settingsState.socialLinks,
      homeSections: partial.homeSections
        ? {
            ...DEFAULT_HOME_SECTIONS,
            ...(this.settingsState.homeSections ?? {}),
            ...partial.homeSections,
            popularCollections: {
              ...DEFAULT_HOME_SECTIONS.popularCollections,
              ...(this.settingsState.homeSections?.popularCollections ?? {}),
              ...(partial.homeSections.popularCollections ?? {}),
            },
            testimonialPortraits:
              partial.homeSections.testimonialPortraits ??
              this.settingsState.homeSections?.testimonialPortraits ??
              [...DEFAULT_HOME_SECTIONS.testimonialPortraits],
          }
        : this.settingsState.homeSections,
    };
    return structuredClone(this.settingsState);
  }

  async upsertProduct(input: ProductUpsertInput): Promise<Product> {
    const idx = input.id
      ? this.productsState.findIndex((p) => p.id === input.id)
      : -1;
    const now = new Date().toISOString();
    const cat = SEED_CATEGORIES.find((c) => c.id === input.categoryId);
    const catSlug = cat?.slug ?? 'all';
    if (idx >= 0) {
      const existing = this.productsState[idx];
      const updated: Product = {
        ...existing,
        slug: input.slug,
        title: input.title,
        subtitle: input.subtitle ?? existing.subtitle,
        description: input.description ?? existing.description,
        categoryId: input.categoryId,
        categorySlug: catSlug,
        collectionSlugs: input.collectionSlugs ?? existing.collectionSlugs,
        images: input.images ?? existing.images,
        badges: input.badges ?? existing.badges,
        status: input.status,
        isFeatured: input.isFeatured ?? existing.isFeatured,
        seoMeta: input.seoMeta ?? existing.seoMeta,
        updatedAt: now,
      };
      this.productsState[idx] = updated;
      return updated;
    }

    const created: Product = {
      id: input.id ?? `prod-${Date.now()}`,
      slug: input.slug,
      siblingGroupId: input.siblingGroupId ?? null,
      siblingLabel: input.siblingLabel ?? null,
      siblingFanType: input.siblingFanType ?? null,
      siblingColor: input.siblingColor ?? null,
      siblingColorHex: input.siblingColorHex ?? null,
      title: input.title,
      subtitle: input.subtitle ?? '',
      description: input.description ?? '',
      specs: {},
      badges: input.badges ?? [],
      images: input.images ?? [],
      categoryId: input.categoryId,
      categorySlug: catSlug,
      collectionSlugs: ['all', catSlug, ...(input.collectionSlugs ?? [])],
      status: input.status,
      isFeatured: input.isFeatured ?? false,
      isBestSeller: input.isBestSeller ?? false,
      salesRank: input.salesRank ?? 50,
      seoMeta: input.seoMeta ?? {
        title: input.title,
        description: input.description ?? '',
      },
      createdAt: now,
      updatedAt: now,
      variants: [],
      ratingAverage: 5,
      reviewCount: 0,
    };
    this.productsState.unshift(created);
    return created;
  }

  async deleteProduct(productId: string): Promise<void> {
    this.productsState = this.productsState.filter((p) => p.id !== productId);
  }

  async upsertVariant(input: VariantUpsertInput): Promise<ProductVariant> {
    const prod = this.productsState.find((p) => p.id === input.productId);
    const prior = prod?.variants.find((v) => v.id === input.id);
    const variant: ProductVariant = {
      id: input.id ?? `${input.productId}-v-${Date.now()}`,
      productId: input.productId,
      sku: input.sku,
      dimension: input.dimension ?? null,
      curl: input.curl ?? null,
      thickness: input.thickness ?? null,
      length: input.length ?? null,
      lengthType: input.lengthType ?? 'single',
      optionLabel: input.optionLabel ?? input.sku,
      priceUsdCents: input.priceUsdCents,
      compareAtPriceCents: input.compareAtPriceCents ?? null,
      stockQuantity: input.stockQuantity,
      weightGrams: input.weightGrams ?? 45,
      imageUrl: input.imageUrl ?? null,
      isActive: input.isActive ?? true,
      sapoVariantId:
        input.sapoVariantId !== undefined
          ? input.sapoVariantId?.trim() || null
          : (prior?.sapoVariantId ?? null),
      sapoSku:
        input.sapoSku !== undefined
          ? input.sapoSku?.trim() || null
          : (prior?.sapoSku ?? null),
    };
    if (prod) {
      const idx = prod.variants.findIndex((v) => v.id === variant.id);
      if (idx >= 0) prod.variants[idx] = variant;
      else prod.variants.push(variant);
    }
    return variant;
  }

  async deleteVariant(variantId: string): Promise<void> {
    for (const p of this.productsState) {
      p.variants = p.variants.filter((v) => v.id !== variantId);
    }
  }

  async getOrders(): Promise<AdminOrder[]> {
    return [...this.ordersState];
  }

  async getOrdersByEmail(email: string): Promise<AdminOrder[]> {
    const clean = email.trim().toLowerCase();
    if (!clean) return [];
    return this.ordersState.filter(
      (o) => o.customerEmail.trim().toLowerCase() === clean,
    );
  }

  async getOrderById(orderId: string): Promise<AdminOrder | null> {
    return this.ordersState.find((o) => o.id === orderId) ?? null;
  }

  async getOrderByNumber(orderNumber: string): Promise<AdminOrder | null> {
    return (
      this.ordersState.find(
        (o) => o.orderNumber.toUpperCase() === orderNumber.trim().toUpperCase(),
      ) ?? null
    );
  }

  async getOrderByPaymentIntentId(
    paymentIntentId: string,
  ): Promise<AdminOrder | null> {
    return (
      this.ordersState.find((o) => o.paymentIntentId === paymentIntentId) ?? null
    );
  }

  async getOrderByNumberAndEmail(
    orderNumber: string,
    email: string,
  ): Promise<AdminOrder | null> {
    return (
      this.ordersState.find(
        (o) =>
          o.orderNumber.toUpperCase() === orderNumber.trim().toUpperCase() &&
          o.customerEmail.toLowerCase() === email.trim().toLowerCase(),
      ) ?? null
    );
  }

  async createOrder(input: CreateOrderInput): Promise<AdminOrder> {
    const id = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const initialStatus = input.initialPaymentStatus ?? 'pending';
    const year = new Date().getUTCFullYear();
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0');
    const order: AdminOrder = {
      id,
      orderNumber: `PHM-${year}-${suffix}`,
      customerEmail: input.customerEmail,
      customerName: input.customerName,
      shippingAddress: input.shippingAddress,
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
      settlementFxRate: input.settlementFxRate ?? 1,
      consentAcceptedAt: input.consentAcceptedAt ?? null,
      marketingOptIn: Boolean(input.marketingOptIn),
      piiAnonymizedAt: null,
      paymentStatus: initialStatus,
      fulfillmentStatus: 'unfulfilled',
      sapoOrderId: null,
      trackingNumber: null,
      createdAt: new Date().toISOString(),
      items: input.items.map((item, i) => ({
        id: `oi-${Date.now()}-${i}`,
        orderId: id,
        ...item,
      })),
    };
    this.ordersState.unshift(order);
    if (initialStatus === 'paid') {
      this.decrementMockStock(order);
    }
    return order;
  }

  private decrementMockStock(order: AdminOrder) {
    for (const item of order.items) {
      for (const p of this.productsState) {
        const v = p.variants.find((variant) => variant.id === item.variantId);
        if (v) {
          v.stockQuantity = Math.max(0, v.stockQuantity - item.quantity);
        }
      }
    }
  }

  async attachPaymentIntent(
    orderId: string,
    paymentIntentId: string,
  ): Promise<void> {
    const found = this.ordersState.find((o) => o.id === orderId);
    if (found) found.paymentIntentId = paymentIntentId;
  }

  async markOrderPaidAtomic(
    orderId: string,
    paymentIntentId: string,
  ): Promise<{ transitioned: boolean; order: AdminOrder | null }> {
    const found = this.ordersState.find((o) => o.id === orderId);
    if (!found) return { transitioned: false, order: null };
    if (found.paymentStatus === 'paid') {
      return { transitioned: false, order: found };
    }
    found.paymentStatus = 'paid';
    found.paymentIntentId = paymentIntentId || found.paymentIntentId;
    this.decrementMockStock(found);
    return { transitioned: true, order: found };
  }

  async markOrderFailed(orderId: string): Promise<AdminOrder | null> {
    const found = this.ordersState.find((o) => o.id === orderId);
    if (!found) return null;
    if (found.paymentStatus === 'pending') {
      found.paymentStatus = 'failed';
    }
    return found;
  }

  async updateOrderFulfillment(
    orderId: string,
    updates: {
      fulfillmentStatus?: AdminOrder['fulfillmentStatus'];
      paymentStatus?: AdminOrder['paymentStatus'];
      trackingNumber?: string | null;
    },
  ): Promise<AdminOrder | null> {
    const found = this.ordersState.find((o) => o.id === orderId);
    if (!found) return null;
    if (updates.fulfillmentStatus) found.fulfillmentStatus = updates.fulfillmentStatus;
    if (updates.paymentStatus) found.paymentStatus = updates.paymentStatus;
    if (updates.trackingNumber !== undefined) found.trackingNumber = updates.trackingNumber;
    return found;
  }

  async addBackInStockSubscription(): Promise<void> {}
  async addNewsletterSubscriber(): Promise<void> {}

  async getAdminDashboardStats(): Promise<AdminDashboardStats> {
    const allVars = this.productsState.flatMap((p) => p.variants);
    return {
      activeProducts: this.productsState.filter((p) => p.status === 'active').length,
      draftProducts: this.productsState.filter((p) => p.status === 'draft').length,
      totalVariants: allVars.length,
      lowStockVariants: allVars.filter((v) => v.stockQuantity > 0 && v.stockQuantity <= 5).length,
      outOfStockVariants: allVars.filter((v) => v.stockQuantity <= 0).length,
      totalOrders: this.ordersState.length,
      revenueUsdCents: this.ordersState.reduce((s, o) => s + o.totalCents, 0),
      pendingReviews: this.reviewsState.filter((r) => r.status === 'pending').length,
      newsletterSubscribers: 0,
      backInStockSubscribers: 0,
    };
  }
}
