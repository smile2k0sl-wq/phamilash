export type CurrencyCode = string;

export type ShippingZoneId = 'north_america' | 'australia' | 'europe' | 'international';

export interface CurrencyConfig {
  code: CurrencyCode;
  country: string;
  iso2: string;
  label: string;
  symbol: string;
  rateFromUsd: number;
  decimals: number;
  shippingZone: ShippingZoneId;
}

export interface ShippingZoneConfig {
  id: ShippingZoneId;
  name: string;
  freeShippingThresholdUsdCents: number;
  standardRateUsdCents: number;
  expressRateUsdCents: number;
  estimatedDays: string;
}

export interface ProductSpecs {
  material?: string;
  fanCount?: string;
  stemType?: string;
  finish?: string;
  trayRows?: string;
  origin?: string;
  highlights?: string[];
}

export interface SeoMeta {
  title: string;
  description: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  dimension: string | null;
  curl: string | null;
  thickness: string | null;
  length: string | null;
  lengthType: 'single' | 'mixed';
  optionLabel: string | null;
  priceUsdCents: number;
  compareAtPriceCents: number | null;
  stockQuantity: number;
  weightGrams: number;
  imageUrl: string | null;
  isActive: boolean;
  sapoVariantId?: string | null;
  sapoSku?: string | null;
}

export interface BlogFaqItem {
  question: string;
  answer: string;
}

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
  status: 'published' | 'draft';
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
  source?: 'd1' | 'seed';
}

export interface SiblingProductLink {
  id: string;
  slug: string;
  title: string;
  siblingLabel: string;
  siblingFanType: string | null;
  siblingColor: string | null;
  siblingColorHex: string | null;
  primaryImage: string;
  inStock: boolean;
}

export interface Product {
  id: string;
  slug: string;
  siblingGroupId: string | null;
  siblingLabel: string | null;
  siblingFanType: string | null;
  siblingColor: string | null;
  siblingColorHex: string | null;
  title: string;
  subtitle: string;
  description: string;
  specs: ProductSpecs;
  badges: string[];
  images: string[];
  categoryId: string;
  categorySlug: string;
  collectionSlugs: string[];
  status: 'active' | 'draft';
  isFeatured: boolean;
  isBestSeller: boolean;
  salesRank: number;
  seoMeta: SeoMeta;
  createdAt: string;
  updatedAt: string;
  variants: ProductVariant[];
  ratingAverage: number;
  reviewCount: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  parentId: string | null;
  imageUrl: string;
  sortOrder: number;
}

export interface Review {
  id: string;
  productId: string;
  authorName: string;
  authorRole: string;
  rating: number;
  title: string;
  body: string;
  images: string[];
  isVerifiedPurchase: boolean;
  status: 'pending' | 'approved';
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderCents: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}

export interface BlogArticleSummary {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  imageUrl: string;
  publishedAt: string;
  readTimeMinutes: number;
}

export type CollectionSortOption =
  | 'featured'
  | 'best-selling'
  | 'title-asc'
  | 'title-desc'
  | 'price-asc'
  | 'price-desc'
  | 'date-asc'
  | 'date-desc';

export interface CollectionFilterParams {
  dimension?: string[];
  curl?: string[];
  thickness?: string[];
  length?: string[];
  availability?: 'all' | 'in-stock' | 'out-of-stock';
  minPriceUsd?: number;
  maxPriceUsd?: number;
  sort?: CollectionSortOption;
}

export interface PredictiveSearchResult {
  query: string;
  products: Product[];
  collections: Category[];
  articles: BlogArticleSummary[];
}

export interface ClientCartItem {
  variantId: string;
  quantity: number;
}

export interface ClientCartState {
  items: ClientCartItem[];
  orderNote: string;
  couponCode: string | null;
}

export interface TieredPricingRule {
  minQuantity: number;
  discountPercent: number;
  label: string;
}

export interface InventoryStatus {
  variantId: string;
  sku: string;
  stockQuantity: number;
  inStock: boolean;
  priceUsdCents: number;
}
