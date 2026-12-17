import { describe, expect, it } from 'vitest';
import { SEED_PRODUCTS } from '../../src/db/seed';
import {
  COLLECTION_SORT_OPTIONS,
  filterAndSortProducts,
  parseCollectionFilterParams,
  serializeCollectionFilterParams,
} from '../../src/lib/utils/collection-filters';

describe('Collection Filter & URL Sync Utilities', () => {
  it('supports all 8 required sort modes', () => {
    expect(COLLECTION_SORT_OPTIONS.length).toBe(8);
  });

  it('round-trips multi-facet filters and sort state cleanly through URL query params', () => {
    const input = new URLSearchParams(
      'curl=D,CC&dimension=5D,6D&availability=in-stock&minPrice=20&maxPrice=60&sort=price-asc',
    );
    const parsed = parseCollectionFilterParams(input);
    expect(parsed).toEqual({
      dimension: ['5D', '6D'],
      curl: ['D', 'CC'],
      thickness: [],
      length: [],
      availability: 'in-stock',
      minPriceUsd: 20,
      maxPriceUsd: 60,
      sort: 'price-asc',
    });

    const serialized = serializeCollectionFilterParams(parsed);
    expect(serialized).toContain('curl=D%2CCC');
    expect(serialized).toContain('dimension=5D%2C6D');
    expect(serialized).toContain('sort=price-asc');
  });

  it('filters products by dimension + curl and sorts by price ascending/descending', () => {
    const filteredAsc = filterAndSortProducts(SEED_PRODUCTS, {
      dimension: ['6D'],
      curl: ['D'],
      sort: 'price-asc',
    });
    const filteredDesc = filterAndSortProducts(SEED_PRODUCTS, {
      dimension: ['6D'],
      curl: ['D'],
      sort: 'price-desc',
    });

    expect(filteredAsc.length).toBeGreaterThan(0);
    expect(filteredAsc.length).toBe(filteredDesc.length);
    const firstMin = Math.min(...filteredAsc[0].variants.map((v) => v.priceUsdCents));
    const lastMin = Math.min(
      ...filteredAsc[filteredAsc.length - 1].variants.map((v) => v.priceUsdCents),
    );
    expect(firstMin).toBeLessThanOrEqual(lastMin);
  });
});
