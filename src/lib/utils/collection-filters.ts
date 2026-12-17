import type {
  CollectionFilterParams,
  CollectionSortOption,
  Product,
} from '../types';

export const COLLECTION_SORT_OPTIONS: ReadonlyArray<{
  value: CollectionSortOption;
  label: string;
}> = [
  { value: 'featured', label: 'Featured' },
  { value: 'best-selling', label: 'Best selling' },
  { value: 'title-asc', label: 'Alphabetically, A-Z' },
  { value: 'title-desc', label: 'Alphabetically, Z-A' },
  { value: 'price-asc', label: 'Price, low to high' },
  { value: 'price-desc', label: 'Price, high to low' },
  { value: 'date-asc', label: 'Date, old to new' },
  { value: 'date-desc', label: 'Date, new to old' },
];

const VALID_SORTS = new Set<string>(COLLECTION_SORT_OPTIONS.map((o) => o.value));

function parseListParam(params: URLSearchParams, key: string): string[] {
  const all = params.getAll(key);
  const values: string[] = [];
  for (const entry of all) {
    for (const part of entry.split(',')) {
      const trimmed = part.trim();
      if (trimmed && !values.includes(trimmed)) {
        values.push(trimmed);
      }
    }
  }
  return values;
}

export function parseCollectionFilterParams(
  searchParams: URLSearchParams,
): CollectionFilterParams {
  const dimension = parseListParam(searchParams, 'dimension');
  const curl = parseListParam(searchParams, 'curl');
  const thickness = parseListParam(searchParams, 'thickness');
  const length = parseListParam(searchParams, 'length');

  const rawAvail = searchParams.get('availability');
  const availability: CollectionFilterParams['availability'] =
    rawAvail === 'in-stock' || rawAvail === 'out-of-stock' ? rawAvail : 'all';

  const rawMin = searchParams.get('minPrice');
  const rawMax = searchParams.get('maxPrice');
  const minPriceUsd =
    rawMin !== null && rawMin !== '' && Number.isFinite(Number(rawMin))
      ? Math.max(0, Number(rawMin))
      : undefined;
  const maxPriceUsd =
    rawMax !== null && rawMax !== '' && Number.isFinite(Number(rawMax))
      ? Math.max(0, Number(rawMax))
      : undefined;

  const rawSort = searchParams.get('sort') ?? 'featured';
  const sort: CollectionSortOption = VALID_SORTS.has(rawSort)
    ? (rawSort as CollectionSortOption)
    : 'featured';

  return {
    dimension,
    curl,
    thickness,
    length,
    availability,
    minPriceUsd,
    maxPriceUsd,
    sort,
  };
}

export function serializeCollectionFilterParams(
  filters: CollectionFilterParams,
): string {
  const params = new URLSearchParams();

  if (filters.dimension && filters.dimension.length > 0) {
    params.set('dimension', filters.dimension.join(','));
  }
  if (filters.curl && filters.curl.length > 0) {
    params.set('curl', filters.curl.join(','));
  }
  if (filters.thickness && filters.thickness.length > 0) {
    params.set('thickness', filters.thickness.join(','));
  }
  if (filters.length && filters.length.length > 0) {
    params.set('length', filters.length.join(','));
  }
  if (filters.availability && filters.availability !== 'all') {
    params.set('availability', filters.availability);
  }
  if (typeof filters.minPriceUsd === 'number') {
    params.set('minPrice', String(filters.minPriceUsd));
  }
  if (typeof filters.maxPriceUsd === 'number') {
    params.set('maxPrice', String(filters.maxPriceUsd));
  }
  if (filters.sort && filters.sort !== 'featured') {
    params.set('sort', filters.sort);
  }

  return params.toString();
}

function getMinPriceCents(product: Product): number {
  const active = product.variants.filter((v) => v.isActive);
  return active.length > 0 ? Math.min(...active.map((v) => v.priceUsdCents)) : 0;
}

function getMaxPriceCents(product: Product): number {
  const active = product.variants.filter((v) => v.isActive);
  return active.length > 0 ? Math.max(...active.map((v) => v.priceUsdCents)) : 0;
}

export function filterAndSortProducts(
  products: Product[],
  filters: CollectionFilterParams,
): Product[] {
  let result = [...products];

  if (filters.dimension && filters.dimension.length > 0) {
    result = result.filter((p) =>
      p.variants.some(
        (v) => v.isActive && v.dimension && filters.dimension!.includes(v.dimension),
      ),
    );
  }
  if (filters.curl && filters.curl.length > 0) {
    result = result.filter((p) =>
      p.variants.some((v) => v.isActive && v.curl && filters.curl!.includes(v.curl)),
    );
  }
  if (filters.thickness && filters.thickness.length > 0) {
    result = result.filter((p) =>
      p.variants.some(
        (v) => v.isActive && v.thickness && filters.thickness!.includes(v.thickness),
      ),
    );
  }
  if (filters.length && filters.length.length > 0) {
    result = result.filter((p) =>
      p.variants.some(
        (v) => v.isActive && v.length && filters.length!.includes(v.length),
      ),
    );
  }
  if (filters.availability === 'in-stock') {
    result = result.filter((p) =>
      p.variants.some((v) => v.isActive && v.stockQuantity > 0),
    );
  } else if (filters.availability === 'out-of-stock') {
    result = result.filter((p) =>
      p.variants.some((v) => v.isActive && v.stockQuantity <= 0),
    );
  }
  if (typeof filters.minPriceUsd === 'number') {
    const minCents = filters.minPriceUsd * 100;
    result = result.filter((p) => getMaxPriceCents(p) >= minCents);
  }
  if (typeof filters.maxPriceUsd === 'number') {
    const maxCents = filters.maxPriceUsd * 100;
    result = result.filter((p) => getMinPriceCents(p) <= maxCents);
  }

  switch (filters.sort ?? 'featured') {
    case 'best-selling':
      result.sort((a, b) => a.salesRank - b.salesRank);
      break;
    case 'title-asc':
      result.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'title-desc':
      result.sort((a, b) => b.title.localeCompare(a.title));
      break;
    case 'price-asc':
      result.sort((a, b) => getMinPriceCents(a) - getMinPriceCents(b));
      break;
    case 'price-desc':
      result.sort((a, b) => getMinPriceCents(b) - getMinPriceCents(a));
      break;
    case 'date-asc':
      result.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      break;
    case 'date-desc':
      result.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      break;
    case 'featured':
    default:
      result.sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return a.salesRank - b.salesRank;
      });
      break;
  }

  return result;
}
