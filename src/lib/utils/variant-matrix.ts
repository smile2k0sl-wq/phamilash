import type { ProductVariant } from '../types';

export interface VariantSelection {
  dimension: string | null;
  curl: string | null;
  length: string | null;
}

export interface VariantOptionState {
  value: string;
  exists: boolean;
  inStock: boolean;
  selected: boolean;
}

export interface VariantMatrixState {
  dimensions: VariantOptionState[];
  curls: VariantOptionState[];
  lengths: VariantOptionState[];
  matchedVariant: ProductVariant | null;
  isOutOfStock: boolean;
}

const CURL_ORDER = new Map<string, number>([
  ['I', 1], ['J', 2], ['B', 3], ['C', 4], ['CC', 5],
  ['D', 6], ['DD', 7], ['U', 8], ['UC', 9], ['UR', 10],
  ['L', 11], ['LB', 12], ['LC', 13], ['LD', 14], ['LJ', 15], ['M', 16],
]);

export function sortDimensions(values: string[]): string[] {
  return [...values].sort((a, b) => {
    const na = Number(a.match(/(\d+)/)?.[1] ?? 999);
    const nb = Number(b.match(/(\d+)/)?.[1] ?? 999);
    if (na !== nb) return na - nb;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

export function sortCurls(values: string[]): string[] {
  return [...values].sort((a, b) => {
    const ka = a.toUpperCase().replace(/\s*CURL\b/g, '').trim();
    const kb = b.toUpperCase().replace(/\s*CURL\b/g, '').trim();
    const ra = CURL_ORDER.get(ka) ?? 500;
    const rb = CURL_ORDER.get(kb) ?? 500;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

export function sortLengths(values: string[]): string[] {
  return [...values].sort((a, b) => {
    const aMix = /mix/i.test(a) ? 1 : 0;
    const bMix = /mix/i.test(b) ? 1 : 0;
    if (aMix !== bMix) return aMix - bMix;
    const na = Number(a.match(/(\d+(?:\.\d+)?)/)?.[1] ?? 9999);
    const nb = Number(b.match(/(\d+(?:\.\d+)?)/)?.[1] ?? 9999);
    if (na !== nb) return na - nb;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

function uniqueValues(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (value && !seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

export function getInitialVariantSelection(
  variants: ProductVariant[],
  skuFromUrl?: string | null,
): { variant: ProductVariant | null; selection: VariantSelection } {
  const activeVariants = variants.filter((v) => v.isActive);
  if (activeVariants.length === 0) {
    return {
      variant: null,
      selection: { dimension: null, curl: null, length: null },
    };
  }

  const bySku = skuFromUrl
    ? activeVariants.find((v) => v.sku.toLowerCase() === skuFromUrl.toLowerCase())
    : undefined;

  const chosen =
    bySku ??
    activeVariants.find((v) => v.stockQuantity > 0) ??
    activeVariants[0];

  return {
    variant: chosen,
    selection: {
      dimension: chosen.dimension,
      curl: chosen.curl,
      length: chosen.length,
    },
  };
}

/**
 * Evaluates a 3-dimensional lash variant matrix (Dimension x Curl x Length).
 * Non-existent combinations are flagged `exists: false` so UI can dim/disable them,
 * while existing but zero-stock variants remain selectable so users can trigger
 * "Notify Me When Available" pre-filled with that exact SKU.
 */
export function evaluateVariantMatrix(
  variants: ProductVariant[],
  selection: VariantSelection,
): VariantMatrixState {
  const activeVariants = variants.filter((v) => v.isActive);

  const allDimensions = sortDimensions(uniqueValues(activeVariants.map((v) => v.dimension)));
  const allCurls = sortCurls(uniqueValues(activeVariants.map((v) => v.curl)));
  const allLengths = sortLengths(uniqueValues(activeVariants.map((v) => v.length)));

  const dimensions: VariantOptionState[] = allDimensions.map((dim) => {
    const matching = activeVariants.filter((v) => v.dimension === dim);
    return {
      value: dim,
      exists: matching.length > 0,
      inStock: matching.some((v) => v.stockQuantity > 0),
      selected: selection.dimension === dim,
    };
  });

  const curls: VariantOptionState[] = allCurls.map((curl) => {
    const matching = activeVariants.filter(
      (v) =>
        v.curl === curl &&
        (selection.dimension === null || v.dimension === selection.dimension),
    );
    return {
      value: curl,
      exists: matching.length > 0,
      inStock: matching.some((v) => v.stockQuantity > 0),
      selected: selection.curl === curl,
    };
  });

  const lengths: VariantOptionState[] = allLengths.map((length) => {
    const matching = activeVariants.filter(
      (v) =>
        v.length === length &&
        (selection.dimension === null || v.dimension === selection.dimension) &&
        (selection.curl === null || v.curl === selection.curl),
    );
    return {
      value: length,
      exists: matching.length > 0,
      inStock: matching.some((v) => v.stockQuantity > 0),
      selected: selection.length === length,
    };
  });

  const matchedVariant =
    activeVariants.find(
      (v) =>
        (allDimensions.length === 0 || v.dimension === selection.dimension) &&
        (allCurls.length === 0 || v.curl === selection.curl) &&
        (allLengths.length === 0 || v.length === selection.length),
    ) ?? null;

  return {
    dimensions,
    curls,
    lengths,
    matchedVariant,
    isOutOfStock: matchedVariant !== null && matchedVariant.stockQuantity <= 0,
  };
}

/**
 * When a user switches a higher-level attribute (e.g. Dimension), automatically
 * snap Curl/Length to the nearest valid combination if the previous combination
 * does not exist.
 */
export function selectVariantAttribute(
  variants: ProductVariant[],
  current: VariantSelection,
  attribute: keyof VariantSelection,
  value: string,
): VariantSelection {
  const activeVariants = variants.filter((v) => v.isActive);
  const next: VariantSelection = { ...current, [attribute]: value };

  const exact = activeVariants.find(
    (v) =>
      (next.dimension === null || v.dimension === next.dimension) &&
      (next.curl === null || v.curl === next.curl) &&
      (next.length === null || v.length === next.length),
  );
  if (exact) {
    return {
      dimension: exact.dimension,
      curl: exact.curl,
      length: exact.length,
    };
  }

  // Fallback: match the newly selected attribute + as many existing attributes as possible
  const fallback =
    activeVariants.find(
      (v) =>
        v[attribute] === value &&
        (attribute === 'dimension'
          ? v.curl === current.curl
          : attribute === 'curl'
            ? v.dimension === current.dimension
            : v.dimension === current.dimension && v.curl === current.curl),
    ) ??
    activeVariants.find((v) => v[attribute] === value);

  if (!fallback) {
    return current;
  }

  return {
    dimension: fallback.dimension,
    curl: fallback.curl,
    length: fallback.length,
  };
}

export function buildVariantUrl(pathname: string, sku: string): string {
  const url = new URL(pathname, 'https://phamilash.local');
  url.searchParams.set('variant', sku);
  return `${url.pathname}${url.search}`;
}
