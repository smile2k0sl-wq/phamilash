import type { FeatureFlags } from '../feature-flags';
import type { StoreSiteSettings } from '../site-settings';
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
  SeoMeta,
  SiblingProductLink,
} from '../types';

export interface AdminOrderItem {
  id: string;
  orderId: string;
  variantId: string;
  sku: string;
  titleSnapshot: string;
  variantSnapshot: string;
  quantity: number;
  unitPriceCents: number;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  shippingAddress: Record<string, string>;
  shippingZone: string;
  orderNote: string;
  displayCurrency: string;
  chargedCurrency: string;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  paymentProvider: 'paypal' | 'stripe' | 'onepay' | 'inquiry' | 'mock';
  paymentIntentId: string | null;
  gatewayOrderRef?: string | null;
  settlementCurrency?: 'USD' | 'VND';
  settlementAmountMinor?: number;
  settlementFxRate?: number;
  consentAcceptedAt?: string | null;
  marketingOptIn?: boolean;
  piiAnonymizedAt?: string | null;
  paymentStatus: 'pending' | 'pending_inquiry' | 'paid' | 'failed' | 'refunded';
  fulfillmentStatus: 'unfulfilled' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  sapoOrderId: string | null;
  trackingNumber: string | null;
  createdAt: string;
  items: AdminOrderItem[];
}

export interface AdminDashboardStats {
  activeProducts: number;
  draftProducts: number;
  totalVariants: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  totalOrders: number;
  revenueUsdCents: number;
  pendingReviews: number;
  newsletterSubscribers: number;
  backInStockSubscribers: number;
}

export interface ProductUpsertInput {
  id?: string;
  slug: string;
  title: string;
  subtitle?: string;
  description?: string;
  categoryId: string;
  collectionSlugs?: string[];
  siblingGroupId?: string | null;
  siblingLabel?: string | null;
  siblingFanType?: string | null;
  siblingColor?: string | null;
  siblingColorHex?: string | null;
  badges?: string[];
  images?: string[];
  status: 'active' | 'draft';
  isFeatured?: boolean;
  isBestSeller?: boolean;
  salesRank?: number;
  seoMeta?: SeoMeta;
}

export interface VariantUpsertInput {
  id?: string;
  productId: string;
  sku: string;
  dimension?: string | null;
  curl?: string | null;
  thickness?: string | null;
  length?: string | null;
  lengthType?: 'single' | 'mixed';
  optionLabel?: string | null;
  priceUsdCents: number;
  compareAtPriceCents?: number | null;
  stockQuantity: number;
  weightGrams?: number;
  imageUrl?: string | null;
  isActive?: boolean;
  sapoVariantId?: string | null;
  sapoSku?: string | null;
}

export interface CreateOrderInput {
  customerEmail: string;
  customerName: string;
  shippingAddress: Record<string, string>;
  shippingZone: string;
  orderNote: string;
  displayCurrency: string;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  paymentProvider: 'paypal' | 'stripe' | 'onepay' | 'inquiry' | 'mock';
  initialPaymentStatus?: 'pending' | 'pending_inquiry' | 'paid';
  paymentIntentId?: string | null;
  gatewayOrderRef?: string | null;
  settlementCurrency?: 'USD' | 'VND';
  settlementAmountMinor?: number;
  settlementFxRate?: number;
  consentAcceptedAt?: string | null;
  marketingOptIn?: boolean;
  items: Array<{
    variantId: string;
    sku: string;
    titleSnapshot: string;
    variantSnapshot: string;
    quantity: number;
    unitPriceCents: number;
  }>;
}

export interface CommerceRepository {
  getCategories(): Promise<Category[]>;
  getCategoryBySlug(slug: string): Promise<Category | null>;

  getProducts(): Promise<Product[]>;
  getAllProductsAdmin(): Promise<Product[]>;
  getFeaturedProducts(limit?: number): Promise<Product[]>;
  getProductsByCategorySlugs(
    slugs: string[],
    limitPerCategory?: number,
  ): Promise<Record<string, Product[]>>;
  getProductBySlug(slug: string): Promise<Product | null>;
  getSiblingProducts(siblingGroupId: string): Promise<SiblingProductLink[]>;

  getProductsByCollection(
    collectionSlug: string,
    filters?: CollectionFilterParams,
  ): Promise<{
    category: Category | null;
    products: Product[];
    availableFacets: {
      dimensions: string[];
      curls: string[];
      thicknesses: string[];
      lengths: string[];
      minPriceUsd: number;
      maxPriceUsd: number;
    };
  }>;

  getVariantById(variantId: string): Promise<{
    product: Product;
    variant: ProductVariant;
  } | null>;
  getVariantBySku(sku: string): Promise<{
    product: Product;
    variant: ProductVariant;
  } | null>;
  getInventoryByVariantIds(variantIds: string[]): Promise<InventoryStatus[]>;

  getReviewsByProductId(productId: string): Promise<Review[]>;
  getAllReviewsAdmin(): Promise<Array<Review & { productTitle: string }>>;
  createReview(input: {
    productId: string;
    authorName: string;
    authorRole?: string;
    rating: number;
    title: string;
    body: string;
  }): Promise<Review>;
  updateReviewStatus(
    reviewId: string,
    status: 'pending' | 'approved',
  ): Promise<void>;
  deleteReview(reviewId: string): Promise<void>;

  getCouponByCode(code: string): Promise<Coupon | null>;
  getBlogArticles(): Promise<BlogArticleSummary[]>;
  searchStorefront(query: string): Promise<PredictiveSearchResult>;

  getFeatureFlags(): Promise<FeatureFlags>;
  getSiteSettings(): Promise<StoreSiteSettings>;
  updateSiteSettings(partial: Partial<StoreSiteSettings>): Promise<StoreSiteSettings>;

  // Admin Product & Variant CRUD
  upsertProduct(input: ProductUpsertInput): Promise<Product>;
  deleteProduct(productId: string): Promise<void>;
  upsertVariant(input: VariantUpsertInput): Promise<ProductVariant>;
  deleteVariant(variantId: string): Promise<void>;

  // Orders & Fulfillment
  getOrders(): Promise<AdminOrder[]>;
  getOrdersByEmail(email: string): Promise<AdminOrder[]>;
  getOrderById(orderId: string): Promise<AdminOrder | null>;
  getOrderByNumber(orderNumber: string): Promise<AdminOrder | null>;
  getOrderByPaymentIntentId(paymentIntentId: string): Promise<AdminOrder | null>;
  getOrderByNumberAndEmail(
    orderNumber: string,
    email: string,
  ): Promise<AdminOrder | null>;
  createOrder(input: CreateOrderInput): Promise<AdminOrder>;
  attachPaymentIntent(orderId: string, paymentIntentId: string): Promise<void>;
  markOrderPaidAtomic(
    orderId: string,
    paymentIntentId: string,
  ): Promise<{ transitioned: boolean; order: AdminOrder | null }>;
  markOrderFailed(orderId: string): Promise<AdminOrder | null>;
  updateOrderFulfillment(
    orderId: string,
    updates: {
      fulfillmentStatus?: AdminOrder['fulfillmentStatus'];
      paymentStatus?: AdminOrder['paymentStatus'];
      trackingNumber?: string | null;
    },
  ): Promise<AdminOrder | null>;

  // Subscriptions & Stats
  addBackInStockSubscription(input: {
    variantId: string;
    sku: string;
    email: string;
  }): Promise<void>;
  addNewsletterSubscriber(input: {
    email: string;
    source: 'popup' | 'footer';
  }): Promise<void>;
  getAdminDashboardStats(): Promise<AdminDashboardStats>;
}
