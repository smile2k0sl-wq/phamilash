import { LEGAL_ENTITY } from '../data/legal';
import type {
  Product,
  ProductVariant,
  Review,
  SiblingProductLink,
} from '../types';

export type JsonLdObject = Record<string, unknown>;

export const BRAND_NAME = 'Phami Lash';

export const DEFAULT_SAME_AS: readonly string[] = [
  'https://facebook.com/tawalashes',
  'https://www.tiktok.com/@dungcunoimisaigon',
];

const SCHEMA_CONTEXT = 'https://schema.org';

export function normalizeSiteUrl(siteUrl: string): string {
  return siteUrl.trim().replace(/\/+$/, '');
}

export function absoluteUrl(siteUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = normalizeSiteUrl(siteUrl);
  return `${base}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function formatUsdPrice(priceUsdCents: number): string {
  return (priceUsdCents / 100).toFixed(2);
}

// ---------------------------------------------------------------------------
// Organization
// ---------------------------------------------------------------------------

export function buildOrganizationJsonLd(
  siteUrl: string,
  sameAs: readonly string[] = DEFAULT_SAME_AS,
): JsonLdObject {
  const base = normalizeSiteUrl(siteUrl);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Organization',
    '@id': `${base}/#organization`,
    name: LEGAL_ENTITY.brandName,
    legalName: LEGAL_ENTITY.legalNameEn,
    url: `${base}/`,
    logo: `${base}/brand/phami-lash-refined-burgundy-registered.png`,
    email: LEGAL_ENTITY.supportEmail,
    telephone: LEGAL_ENTITY.hotlineInternational,
    taxID: LEGAL_ENTITY.taxId,
    address: {
      '@type': 'PostalAddress',
      streetAddress: LEGAL_ENTITY.addressEn,
      addressLocality: 'Ho Chi Minh City',
      addressCountry: 'VN',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: LEGAL_ENTITY.supportEmail,
        telephone: LEGAL_ENTITY.hotlineInternational,
        availableLanguage: ['English'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        email: LEGAL_ENTITY.wholesaleEmail,
        availableLanguage: ['English'],
      },
    ],
    sameAs: [...sameAs],
  };
}

// ---------------------------------------------------------------------------
// WebSite + SearchAction
// ---------------------------------------------------------------------------

export function buildWebsiteJsonLd(siteUrl: string): JsonLdObject {
  const base = normalizeSiteUrl(siteUrl);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: BRAND_NAME,
    url: `${base}/`,
    inLanguage: 'en',
    publisher: { '@id': `${base}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${base}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

// ---------------------------------------------------------------------------
// ProductGroup
// ---------------------------------------------------------------------------

/** A sibling may be a lightweight link (no variants) or a full product. */
export type SiblingInput = SiblingProductLink | Product;

function hasVariants(sibling: SiblingInput): sibling is Product {
  return Array.isArray((sibling as Product).variants);
}

function variantDisplayName(product: Product, variant: ProductVariant): string {
  return variant.optionLabel ? `${product.title} - ${variant.optionLabel}` : product.title;
}

function buildVariantJsonLd(
  product: Product,
  variant: ProductVariant,
  siteUrl: string,
  groupId: string,
): JsonLdObject {
  const url = `${absoluteUrl(siteUrl, `/products/${product.slug}`)}?variant=${encodeURIComponent(variant.sku)}`;
  const image = variant.imageUrl ?? product.images[0] ?? null;
  const inStock = variant.stockQuantity > 0;
  const node: JsonLdObject = {
    '@type': 'Product',
    sku: variant.sku,
    name: variantDisplayName(product, variant),
    url,
    inProductGroupWithID: groupId,
    brand: { '@type': 'Brand', name: BRAND_NAME },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'USD',
      price: formatUsdPrice(variant.priceUsdCents),
      availability: inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: BRAND_NAME },
    },
  };
  if (image) node.image = absoluteUrl(siteUrl, image);
  if (variant.weightGrams > 0) {
    node.weight = {
      '@type': 'QuantitativeValue',
      value: variant.weightGrams,
      unitCode: 'GRM',
    };
  }
  if (product.siblingColor) node.color = product.siblingColor;
  const additionalProperty: JsonLdObject[] = [];
  for (const [name, value] of [
    ['Dimension', variant.dimension],
    ['Curl', variant.curl],
    ['Thickness', variant.thickness],
    ['Length', variant.length],
  ] as const) {
    if (value) {
      additionalProperty.push({ '@type': 'PropertyValue', name, value });
    }
  }
  if (additionalProperty.length > 0) node.additionalProperty = additionalProperty;
  return node;
}

function collectVariesBy(products: Product[]): string[] {
  const variants = products.flatMap((p) => p.variants.filter((v) => v.isActive));
  const varies = (pick: (v: ProductVariant) => string | null): boolean =>
    new Set(variants.map(pick).filter((x): x is string => Boolean(x))).size > 1;

  const result: string[] = [];
  if (varies((v) => v.dimension)) result.push('dimension');
  if (varies((v) => v.curl)) result.push('curl');
  if (varies((v) => v.thickness)) result.push('thickness');
  if (varies((v) => v.length)) result.push('length');
  const colors = new Set(products.map((p) => p.siblingColor).filter(Boolean));
  if (colors.size > 1) result.push('https://schema.org/color');
  return result;
}

export function buildAggregateRating(reviews: Review[]): JsonLdObject | null {
  const approved = reviews.filter((r) => r.status === 'approved');
  if (approved.length === 0) return null;
  const total = approved.reduce((sum, r) => sum + r.rating, 0);
  return {
    '@type': 'AggregateRating',
    ratingValue: (total / approved.length).toFixed(1),
    reviewCount: approved.length,
    bestRating: 5,
    worstRating: 1,
  };
}

export function buildProductGroupJsonLd(
  product: Product,
  siblings: SiblingInput[],
  siteUrl: string,
  reviews: Review[] = [],
): JsonLdObject {
  const groupId = product.siblingGroupId ?? product.id;

  // Current product plus any sibling that carries full variant data.
  const groupProducts: Product[] = [product];
  for (const sibling of siblings) {
    if (sibling.id !== product.id && hasVariants(sibling)) {
      groupProducts.push(sibling);
    }
  }

  const hasVariant = groupProducts.flatMap((p) =>
    p.variants
      .filter((v) => v.isActive)
      .map((v) => buildVariantJsonLd(p, v, siteUrl, groupId)),
  );

  const node: JsonLdObject = {
    '@context': SCHEMA_CONTEXT,
    '@type': 'ProductGroup',
    '@id': `${absoluteUrl(siteUrl, `/products/${product.slug}`)}#product-group`,
    productGroupID: groupId,
    name: product.title,
    description: product.description,
    url: absoluteUrl(siteUrl, `/products/${product.slug}`),
    brand: { '@type': 'Brand', name: BRAND_NAME },
    variesBy: collectVariesBy(groupProducts),
    hasVariant,
  };

  if (product.images.length > 0) {
    node.image = product.images.map((img) => absoluteUrl(siteUrl, img));
  }

  const rating = buildAggregateRating(reviews);
  if (rating) node.aggregateRating = rating;

  return node;
}

// ---------------------------------------------------------------------------
// BreadcrumbList
// ---------------------------------------------------------------------------

export interface BreadcrumbItemInput {
  name: string;
  /** Path (e.g. `/collections/classic`) or absolute URL. */
  url: string;
}

export function buildBreadcrumbJsonLd(
  items: BreadcrumbItemInput[],
  siteUrl: string,
): JsonLdObject {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(siteUrl, item.url),
    })),
  };
}

// ---------------------------------------------------------------------------
// Article / BlogPosting
// ---------------------------------------------------------------------------

export interface ArticleInput {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  author?: string;
  category?: string;
  imageUrl?: string | null;
  updatedAt?: string | null;
  coverImageUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export function buildFaqPageJsonLd(
  faqs: Array<{ question: string; answer: string }>,
): JsonLdObject | null {
  const valid = faqs.filter((f) => f.question.trim() && f.answer.trim());
  if (valid.length === 0) return null;
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'FAQPage',
    mainEntity: valid.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

export function buildArticleJsonLd(post: ArticleInput, siteUrl: string): JsonLdObject {
  const base = normalizeSiteUrl(siteUrl);
  const url = `${base}/blogs/news/${post.slug}`;
  const node: JsonLdObject = {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt,
    url,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    inLanguage: 'en',
    author: {
      '@type': 'Person',
      name: post.author ?? 'Phami Lash Editorial Team',
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${base}/#organization`,
      name: BRAND_NAME,
    },
  };
  if (post.category) node.articleSection = post.category;
  const image = post.coverImageUrl || post.imageUrl;
  if (image) node.image = absoluteUrl(siteUrl, image);
  return node;
}

// ---------------------------------------------------------------------------
// CollectionPage
// ---------------------------------------------------------------------------

export function buildCollectionPageJsonLd(
  collection: { slug: string; name: string; description: string },
  products: Array<Pick<Product, 'slug' | 'title'>>,
  siteUrl: string,
): JsonLdObject {
  const url = absoluteUrl(siteUrl, `/collections/${collection.slug}`);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'CollectionPage',
    '@id': `${url}#collection`,
    name: collection.name,
    description: collection.description,
    url,
    isPartOf: { '@id': `${normalizeSiteUrl(siteUrl)}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.slice(0, 50).map((p, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absoluteUrl(siteUrl, `/products/${p.slug}`),
        name: p.title,
      })),
    },
  };
}
