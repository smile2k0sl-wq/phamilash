import { describe, expect, it } from 'vitest';
import { SEED_PRODUCTS } from '../../src/db/seed';
import {
  buildVariantUrl,
  evaluateVariantMatrix,
  getInitialVariantSelection,
  selectVariantAttribute,
} from '../../src/lib/utils/variant-matrix';

describe('Variant Matrix & URL State Logic', () => {
  const shortStemBlack = SEED_PRODUCTS.find(
    (p) => p.slug === 'premade-volume-fans-short-stem-matte-black',
  )!;

  it('resolves initial variant from ?variant=SKU when provided', () => {
    const { variant, selection } = getInitialVariantSelection(
      shortStemBlack.variants,
      'PM-SS-BLK-6D-D-12MM',
    );
    expect(variant?.sku).toBe('PM-SS-BLK-6D-D-12MM');
    expect(selection).toEqual({ dimension: '6D', curl: 'D', length: '12mm' });
  });

  it('marks non-existent combinations as exists=false so UI can lock/dim them', () => {
    // 3D + DD curl is intentionally excluded in seed data
    const state = evaluateVariantMatrix(shortStemBlack.variants, {
      dimension: '3D',
      curl: 'C',
      length: '10mm',
    });

    const ddCurl = state.curls.find((c) => c.value === 'DD');
    expect(ddCurl?.exists).toBe(false);

    const cCurl = state.curls.find((c) => c.value === 'C');
    expect(cCurl?.exists).toBe(true);
  });

  it('keeps existing out-of-stock SKU selectable and flags isOutOfStock=true for Notify Me', () => {
    const state = evaluateVariantMatrix(shortStemBlack.variants, {
      dimension: '6D',
      curl: 'D',
      length: '12mm',
    });

    expect(state.matchedVariant?.sku).toBe('PM-SS-BLK-6D-D-12MM');
    expect(state.isOutOfStock).toBe(true);
  });

  it('snaps curl/length to valid combo when changing dimension to incompatible state', () => {
    const next = selectVariantAttribute(
      shortStemBlack.variants,
      { dimension: '6D', curl: 'DD', length: '12mm' },
      'dimension',
      '3D',
    );
    // Since 3D + DD does not exist, curl must snap to an available curl for 3D
    expect(next.dimension).toBe('3D');
    expect(next.curl).not.toBe('DD');
    const verified = evaluateVariantMatrix(shortStemBlack.variants, next);
    expect(verified.matchedVariant).not.toBeNull();
  });

  it('builds canonical ?variant=SKU URL for history.replaceState', () => {
    expect(
      buildVariantUrl(
        '/products/premade-volume-fans-short-stem-matte-black',
        'PM-SS-BLK-6D-D-12MM',
      ),
    ).toBe(
      '/products/premade-volume-fans-short-stem-matte-black?variant=PM-SS-BLK-6D-D-12MM',
    );
  });
});
