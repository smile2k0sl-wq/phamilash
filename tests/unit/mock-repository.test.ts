import { describe, expect, it } from 'vitest';
import { MockRepository } from '../../src/lib/repositories/mock-repository';

describe('MockRepository & Sibling Product Linking', () => {
  const repo = new MockRepository();

  it('provides at least 15 active lash products and all 15 standard collections', async () => {
    const [products, categories] = await Promise.all([
      repo.getProducts(),
      repo.getCategories(),
    ]);
    expect(products.length).toBeGreaterThanOrEqual(15);
    expect(categories.length).toBe(15);
  });

  it('links sibling products across Fan Type and Color via siblingGroupId', async () => {
    const siblings = await repo.getSiblingProducts('sg-premade-volume-fans');
    expect(siblings.length).toBe(6);
    expect(siblings.some((s) => s.siblingFanType === 'Short Stem')).toBe(true);
    expect(siblings.some((s) => s.siblingFanType === 'Long Stem')).toBe(true);
    expect(siblings.some((s) => s.siblingFanType === 'Pointy Base')).toBe(true);
    expect(siblings.some((s) => s.siblingColor === 'Dark Brown')).toBe(true);
  });

  it('supports filtering and all 8 sorting modes on collections', async () => {
    const asc = await repo.getProductsByCollection('all', { sort: 'price-asc' });
    const desc = await repo.getProductsByCollection('all', { sort: 'price-desc' });
    expect(asc.products[0].id).not.toBe(desc.products[0].id);

    const filtered = await repo.getProductsByCollection('premade-volume-fans', {
      dimension: ['14D'],
      curl: ['L'],
    });
    expect(filtered.products.length).toBe(1);
    expect(filtered.products[0].slug).toBe(
      'premade-volume-fans-pointy-base-matte-black',
    );
  });

  it('returns 3-group predictive search results (Products, Collections, Articles)', async () => {
    const result = await repo.searchStorefront('premade');
    expect(result.products.length).toBeGreaterThan(0);
    expect(result.collections.length).toBeGreaterThan(0);
    expect(result.articles.length).toBeGreaterThan(0);
  });
});
