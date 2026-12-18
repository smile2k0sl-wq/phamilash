import { describe, expect, it } from 'vitest';
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildOrganizationJsonLd,
  buildProductGroupJsonLd,
  buildWebsiteJsonLd,
} from '../../src/lib/seo/jsonld';
import { LEGAL_ENTITY } from '../../src/lib/data/legal';
import type { Product, ProductVariant, Review } from '../../src/lib/types';

const SITE = 'https://phamilash.com/';

function makeVariant(overrides: Partial<ProductVariant>): ProductVariant {
  return {
    id: 'v1',
    productId: 'p1',
    sku: 'PF-SS-3D-C-010',
    dimension: '3D',
    curl: 'C',
    thickness: '0.07',
    length: '10mm',
    lengthType: 'single',
    optionLabel: '3D / C / 10mm',
    priceUsdCents: 1850,
    compareAtPriceCents: null,
    stockQuantity: 12,
    weightGrams: 20,
    imageUrl: null,
    isActive: true,
    ...overrides,
  };
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    slug: 'premade-volume-fans-short-stem-matte-black',
    siblingGroupId: 'sg-premade-volume-fans',
    siblingLabel: 'Matte Black / Short Stem',
    siblingFanType: 'Short Stem',
    siblingColor: 'Matte Black',
    siblingColorHex: '#111111',
    title: 'Premade Volume Fans Short Stem',
    subtitle: '',
    description: 'Heat-bonded premade volume fans.',
    specs: {},
    badges: [],
    images: ['/images/fans.jpg'],
    categoryId: 'c1',
    categorySlug: 'premade-volume-fans',
    collectionSlugs: [],
    status: 'active',
    isFeatured: false,
    isBestSeller: false,
    salesRank: 1,
    seoMeta: { title: 't', description: 'd' },
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    variants: [
      makeVariant({}),
      makeVariant({
        id: 'v2',
        sku: 'PF-SS-5D-D-012',
        dimension: '5D',
        curl: 'D',
        length: '12mm',
        priceUsdCents: 2099,
        stockQuantity: 0,
      }),
      makeVariant({ id: 'v3', sku: 'PF-SS-OLD', isActive: false }),
    ],
    ratingAverage: 0,
    reviewCount: 0,
    ...overrides,
  };
}

function makeReview(rating: number, status: Review['status']): Review {
  return {
    id: `r-${rating}-${status}`,
    productId: 'p1',
    authorName: 'A',
    authorRole: 'Lash Artist',
    rating,
    title: 't',
    body: 'b',
    images: [],
    isVerifiedPurchase: true,
    status,
    createdAt: '2026-02-01',
  };
}

describe('buildProductGroupJsonLd', () => {
  const product = makeProduct();
  const group = buildProductGroupJsonLd(product, [], SITE, []) as any;

  it('builds a ProductGroup with brand and group id', () => {
    expect(group['@type']).toBe('ProductGroup');
    expect(group.productGroupID).toBe('sg-premade-volume-fans');
    expect(group.brand).toEqual({ '@type': 'Brand', name: 'Phami Lash' });
    expect(group.name).toBe(product.title);
  });

  it('emits only active variants with SKU and USD price strings', () => {
    expect(group.hasVariant).toHaveLength(2);
    const [first, second] = group.hasVariant;
    expect(first.sku).toBe('PF-SS-3D-C-010');
    expect(first.offers.priceCurrency).toBe('USD');
    expect(first.offers.price).toBe('18.50');
    expect(second.sku).toBe('PF-SS-5D-D-012');
    expect(second.offers.price).toBe('20.99');
  });

  it('maps stock to availability and sets new condition', () => {
    const [inStock, outOfStock] = group.hasVariant;
    expect(inStock.offers.availability).toBe('https://schema.org/InStock');
    expect(outOfStock.offers.availability).toBe('https://schema.org/OutOfStock');
    expect(inStock.offers.itemCondition).toBe('https://schema.org/NewCondition');
  });

  it('builds absolute variant urls with ?variant=SKU', () => {
    expect(group.hasVariant[0].offers.url).toBe(
      'https://phamilash.com/products/premade-volume-fans-short-stem-matte-black?variant=PF-SS-3D-C-010',
    );
  });

  it('computes variesBy from differing variant attributes', () => {
    expect(group.variesBy).toEqual(
      expect.arrayContaining(['dimension', 'curl', 'length']),
    );
    expect(group.variesBy).not.toContain('thickness');
  });

  it('omits aggregateRating without approved reviews', () => {
    expect(group.aggregateRating).toBeUndefined();
    const pendingOnly = buildProductGroupJsonLd(product, [], SITE, [
      makeReview(5, 'pending'),
    ]) as any;
    expect(pendingOnly.aggregateRating).toBeUndefined();
  });

  it('computes aggregateRating from approved reviews only', () => {
    const rated = buildProductGroupJsonLd(product, [], SITE, [
      makeReview(5, 'approved'),
      makeReview(4, 'approved'),
      makeReview(1, 'pending'),
    ]) as any;
    expect(rated.aggregateRating.reviewCount).toBe(2);
    expect(rated.aggregateRating.ratingValue).toBe('4.5');
  });

  it('includes variants from full sibling products and adds color to variesBy', () => {
    const sibling = makeProduct({
      id: 'p2',
      slug: 'premade-volume-fans-short-stem-dark-brown',
      siblingColor: 'Dark Brown',
      variants: [makeVariant({ id: 'v9', productId: 'p2', sku: 'PF-SS-DB-3D' })],
    });
    const multi = buildProductGroupJsonLd(product, [sibling], SITE, []) as any;
    expect(multi.hasVariant.map((v: any) => v.sku)).toContain('PF-SS-DB-3D');
    expect(multi.variesBy).toContain('https://schema.org/color');
  });

  it('falls back to product id when there is no sibling group', () => {
    const solo = buildProductGroupJsonLd(
      makeProduct({ siblingGroupId: null }),
      [],
      SITE,
      [],
    ) as any;
    expect(solo.productGroupID).toBe('p1');
  });
});

describe('buildOrganizationJsonLd', () => {
  it('uses LEGAL_ENTITY data', () => {
    const org = buildOrganizationJsonLd(SITE) as any;
    expect(org['@type']).toBe('Organization');
    expect(org.name).toBe('Phami Lash');
    expect(org.url).toBe('https://phamilash.com/');
    expect(org.email).toBe(LEGAL_ENTITY.supportEmail);
    expect(org.telephone).toBe(LEGAL_ENTITY.hotlineInternational);
    expect(org.address.streetAddress).toBe(LEGAL_ENTITY.addressEn);
    expect(org.address.addressCountry).toBe('VN');
    expect(org.sameAs.length).toBeGreaterThan(0);
  });
});

describe('buildWebsiteJsonLd', () => {
  it('includes SearchAction targeting /search?q={search_term_string}', () => {
    const site = buildWebsiteJsonLd(SITE) as any;
    expect(site['@type']).toBe('WebSite');
    expect(site.potentialAction['@type']).toBe('SearchAction');
    expect(site.potentialAction.target.urlTemplate).toBe(
      'https://phamilash.com/search?q={search_term_string}',
    );
    expect(site.potentialAction['query-input']).toBe(
      'required name=search_term_string',
    );
  });
});

describe('buildBreadcrumbJsonLd', () => {
  it('numbers items and resolves absolute urls', () => {
    const crumbs = buildBreadcrumbJsonLd(
      [
        { name: 'Home', url: '/' },
        { name: 'Classic', url: '/collections/classic' },
      ],
      SITE,
    ) as any;
    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs.itemListElement).toHaveLength(2);
    expect(crumbs.itemListElement[0]).toMatchObject({
      position: 1,
      name: 'Home',
      item: 'https://phamilash.com/',
    });
    expect(crumbs.itemListElement[1].item).toBe(
      'https://phamilash.com/collections/classic',
    );
  });
});

describe('buildArticleJsonLd', () => {
  it('builds a BlogPosting', () => {
    const article = buildArticleJsonLd(
      {
        slug: 'anime-sets',
        title: 'Anime Sets',
        excerpt: 'Map anime sets.',
        publishedAt: '2026-11-21',
        author: 'Phami Lash Studio Lab',
        category: 'Lash Mapping',
      },
      SITE,
    ) as any;
    expect(article['@type']).toBe('BlogPosting');
    expect(article.headline).toBe('Anime Sets');
    expect(article.datePublished).toBe('2026-11-21');
    expect(article.author.name).toBe('Phami Lash Studio Lab');
    expect(article.mainEntityOfPage['@id']).toBe(
      'https://phamilash.com/blogs/news/anime-sets',
    );
    expect(article.publisher.name).toBe('Phami Lash');
  });
});

describe('buildCollectionPageJsonLd', () => {
  it('lists products as an ItemList', () => {
    const page = buildCollectionPageJsonLd(
      { slug: 'classic', name: 'Classic', description: 'Classic lashes' },
      [{ slug: 'a', title: 'A' }],
      SITE,
    ) as any;
    expect(page['@type']).toBe('CollectionPage');
    expect(page.mainEntity.itemListElement[0].url).toBe(
      'https://phamilash.com/products/a',
    );
  });
});
