import { useEffect, useMemo, useRef, useState } from 'react';
import * as Accordion from '@radix-ui/react-accordion';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import type {
  CollectionFilterParams,
  CollectionSortOption,
  Product,
} from '../../lib/types';
import {
  COLLECTION_SORT_OPTIONS,
  filterAndSortProducts,
  parseCollectionFilterParams,
  serializeCollectionFilterParams,
} from '../../lib/utils/collection-filters';
import SmartProductCard from '../storefront/SmartProductCard';

interface AvailableFacets {
  dimensions: string[];
  curls: string[];
  thicknesses: string[];
  lengths: string[];
  minPriceUsd: number;
  maxPriceUsd: number;
}

interface Props {
  collectionSlug: string;
  allProducts: Product[];
  initialFilters: CollectionFilterParams;
  availableFacets: AvailableFacets;
  siblingCounts: Record<string, number>;
}

const EMPTY_FILTERS: CollectionFilterParams = {
  dimension: [],
  curl: [],
  thickness: [],
  length: [],
  availability: 'all',
  minPriceUsd: undefined,
  maxPriceUsd: undefined,
  sort: 'featured',
};

const PAGE_SIZE = 24;

export default function CollectionBrowser({
  collectionSlug,
  allProducts,
  initialFilters,
  availableFacets,
  siblingCounts,
}: Props) {
  const [filters, setFilters] = useState<CollectionFilterParams>(initialFilters);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const gridTopRef = useRef<HTMLDivElement>(null);

  // Sync URL query params on every filter/sort change so Back preserves state
  const updateFilters = (
    updater: (prev: CollectionFilterParams) => CollectionFilterParams,
  ) => {
    setCurrentPage(1);
    setFilters((prev) => {
      const next = updater(prev);
      if (typeof window !== 'undefined') {
        const qs = serializeCollectionFilterParams(next);
        const nextUrl = qs
          ? `/collections/${collectionSlug}?${qs}`
          : `/collections/${collectionSlug}`;
        window.history.replaceState(null, '', nextUrl);
      }
      return next;
    });
  };

  useEffect(() => {
    const onPopState = () => {
      setFilters(
        parseCollectionFilterParams(new URLSearchParams(window.location.search)),
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const toggleFacet = (
    key: 'dimension' | 'curl' | 'thickness' | 'length',
    value: string,
  ) => {
    updateFilters((prev) => {
      const current = prev[key] ?? [];
      const nextList = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [key]: nextList };
    });
  };

  const resetAllFilters = () => {
    updateFilters((prev) => ({ ...EMPTY_FILTERS, sort: prev.sort }));
  };

  const filteredProducts = useMemo(
    () => filterAndSortProducts(allProducts, filters),
    [allProducts, filters],
  );

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedProducts = useMemo(
    () => filteredProducts.slice(pageStartIdx, pageStartIdx + PAGE_SIZE),
    [filteredProducts, pageStartIdx],
  );

  const goToPage = (page: number) => {
    const target = Math.max(1, Math.min(totalPages, page));
    if (target === safePage) return;
    setCurrentPage(target);
    if (typeof window !== 'undefined') {
      const top = gridTopRef.current
        ? gridTopRef.current.getBoundingClientRect().top + window.scrollY - 96
        : 0;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    if (safePage > 3) pages.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let p = start; p <= end; p += 1) pages.push(p);
    if (safePage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [safePage, totalPages]);

  const activeChips = useMemo(() => {
    const chips: Array<{ label: string; onRemove: () => void }> = [];
    for (const dim of filters.dimension ?? []) {
      chips.push({
        label: `Dimension: ${dim}`,
        onRemove: () => toggleFacet('dimension', dim),
      });
    }
    for (const curl of filters.curl ?? []) {
      chips.push({
        label: `Curl: ${curl}`,
        onRemove: () => toggleFacet('curl', curl),
      });
    }
    for (const th of filters.thickness ?? []) {
      chips.push({
        label: `Thickness: ${th}mm`,
        onRemove: () => toggleFacet('thickness', th),
      });
    }
    for (const len of filters.length ?? []) {
      chips.push({
        label: `Length: ${len}`,
        onRemove: () => toggleFacet('length', len),
      });
    }
    if (filters.availability && filters.availability !== 'all') {
      chips.push({
        label:
          filters.availability === 'in-stock' ? 'In Stock Only' : 'Out of Stock',
        onRemove: () => updateFilters((p) => ({ ...p, availability: 'all' })),
      });
    }
    if (typeof filters.minPriceUsd === 'number') {
      chips.push({
        label: `Min: $${filters.minPriceUsd} USD`,
        onRemove: () => updateFilters((p) => ({ ...p, minPriceUsd: undefined })),
      });
    }
    if (typeof filters.maxPriceUsd === 'number') {
      chips.push({
        label: `Max: $${filters.maxPriceUsd} USD`,
        onRemove: () => updateFilters((p) => ({ ...p, maxPriceUsd: undefined })),
      });
    }
    return chips;
  }, [filters]);

  const renderFilterPanels = (scope: 'desktop' | 'mobile') => (
    <Accordion.Root
      type="multiple"
      defaultValue={['availability', 'dimension', 'curl', 'price']}
      className="divide-y divide-[var(--color-border)]"
    >
      {/* Availability */}
      <Accordion.Item value="availability" className="py-3">
        <Accordion.Header>
          <Accordion.Trigger className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
            <span>Availability</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content className="pt-3">
          <div className="space-y-2.5 text-xs">
            {(
              [
                ['all', 'All items'],
                ['in-stock', 'In stock'],
                ['out-of-stock', 'Out of stock / Restocking'],
              ] as const
            ).map(([val, label]) => {
              const isSelected = (filters.availability ?? 'all') === val;
              return (
                <label
                  key={val}
                  className="flex cursor-pointer items-center gap-2.5 select-none"
                >
                  <input
                    type="radio"
                    name={`availability-${collectionSlug}-${scope}`}
                    value={val}
                    checked={isSelected}
                    onChange={() =>
                      updateFilters((p) => ({ ...p, availability: val }))
                    }
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                      isSelected
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)]'
                        : 'border-[var(--color-border-strong)] bg-white'
                    }`}
                  >
                    {isSelected && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span
                    className={
                      isSelected
                        ? 'font-medium text-[var(--color-ink)]'
                        : 'font-light text-[var(--color-ink)]'
                    }
                  >
                    {label}
                  </span>
                </label>
              );
            })}
          </div>
        </Accordion.Content>
      </Accordion.Item>

      {/* Dimension */}
      {availableFacets.dimensions.length > 0 && (
        <Accordion.Item value="dimension" className="py-3">
          <Accordion.Header>
            <Accordion.Trigger className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
              <span>Dimension</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="pt-3">
            <div className="flex flex-wrap gap-1.5">
              {availableFacets.dimensions.map((dim) => {
                const active = (filters.dimension ?? []).includes(dim);
                return (
                  <button
                    key={dim}
                    type="button"
                    data-testid={`filter-dimension-${dim}`}
                    onClick={() => toggleFacet('dimension', dim)}
                    className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                      active
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] font-semibold text-white'
                        : 'border-[var(--color-border-strong)] bg-white font-light text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                    }`}
                  >
                    {dim}
                  </button>
                );
              })}
            </div>
          </Accordion.Content>
        </Accordion.Item>
      )}

      {/* Curl */}
      {availableFacets.curls.length > 0 && (
        <Accordion.Item value="curl" className="py-3">
          <Accordion.Header>
            <Accordion.Trigger className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
              <span>Curl</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="pt-3">
            <div className="flex flex-wrap gap-1.5">
              {availableFacets.curls.map((curl) => {
                const active = (filters.curl ?? []).includes(curl);
                return (
                  <button
                    key={curl}
                    type="button"
                    data-testid={`filter-curl-${curl}`}
                    onClick={() => toggleFacet('curl', curl)}
                    className={`min-w-[38px] rounded-lg border px-2.5 py-1 text-xs transition ${
                      active
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] font-semibold text-white'
                        : 'border-[var(--color-border-strong)] bg-white font-light text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                    }`}
                  >
                    {curl}
                  </button>
                );
              })}
            </div>
          </Accordion.Content>
        </Accordion.Item>
      )}

      {/* Thickness */}
      {availableFacets.thicknesses.length > 0 && (
        <Accordion.Item value="thickness" className="py-3">
          <Accordion.Header>
            <Accordion.Trigger className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
              <span>Thickness</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="pt-3">
            <div className="space-y-1.5 text-xs">
              {availableFacets.thicknesses.map((th) => {
                const active = (filters.thickness ?? []).includes(th);
                return (
                  <label key={th} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleFacet('thickness', th)}
                      className="accent-[var(--color-ink)]"
                    />
                    <span className="font-light text-[var(--color-ink)]">{th}mm</span>
                  </label>
                );
              })}
            </div>
          </Accordion.Content>
        </Accordion.Item>
      )}

      {/* Length */}
      {availableFacets.lengths.length > 0 && (
        <Accordion.Item value="length" className="py-3">
          <Accordion.Header>
            <Accordion.Trigger className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
              <span>Length</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="pt-3">
            <div className="flex flex-wrap gap-1.5">
              {availableFacets.lengths.map((len) => {
                const active = (filters.length ?? []).includes(len);
                return (
                  <button
                    key={len}
                    type="button"
                    onClick={() => toggleFacet('length', len)}
                    className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                      active
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] font-semibold text-white'
                        : 'border-[var(--color-border-strong)] bg-white font-light text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                    }`}
                  >
                    {len}
                  </button>
                );
              })}
            </div>
          </Accordion.Content>
        </Accordion.Item>
      )}

      {/* Price Range (Base USD) */}
      <Accordion.Item value="price" className="py-3">
        <Accordion.Header>
          <Accordion.Trigger className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
            <span>Price (USD)</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content className="pt-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-[var(--color-muted)] uppercase">
                Min ($)
              </label>
              <input
                type="number"
                min={0}
                placeholder={String(availableFacets.minPriceUsd)}
                value={filters.minPriceUsd ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  updateFilters((p) => ({
                    ...p,
                    minPriceUsd: val === '' ? undefined : Math.max(0, Number(val)),
                  }));
                }}
                className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-ink)] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-[var(--color-muted)] uppercase">
                Max ($)
              </label>
              <input
                type="number"
                min={0}
                placeholder={String(availableFacets.maxPriceUsd)}
                value={filters.maxPriceUsd ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  updateFilters((p) => ({
                    ...p,
                    maxPriceUsd: val === '' ? undefined : Math.max(0, Number(val)),
                  }));
                }}
                className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-ink)] focus:outline-none"
              />
            </div>
          </div>
        </Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );

  return (
    <div
      ref={gridTopRef}
      className="w-full px-4 pt-5 pb-10 sm:px-6 lg:px-10 lg:pt-6 lg:pb-12 xl:px-12"
    >
      {/* Top Toolbar: Mobile Filter Button + Count + 8-Mode Sort Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3.5 lg:gap-4">
        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-xs font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase hover:border-[var(--color-ink)] lg:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Filters</span>
          {activeChips.length > 0 && (
            <span className="rounded-full bg-[var(--color-ink)] px-1.5 py-0.5 text-[10px] leading-none text-white">
              {activeChips.length}
            </span>
          )}
        </button>

        <span
          data-testid="collection-product-count"
          className="order-last mt-0 w-full text-[11px] font-light text-[var(--color-muted)] lg:order-first lg:w-auto lg:text-xs"
        >
          <strong className="font-semibold text-[var(--color-ink)]">{filteredProducts.length}</strong>{' '}
          {filteredProducts.length === 1 ? 'product' : 'products'}
        </span>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5 lg:flex-none">
          <label
            htmlFor="collection-sort"
            className="hidden text-[11px] font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase sm:inline"
          >
            Sort by:
          </label>
          <select
            id="collection-sort"
            data-testid="collection-sort-select"
            value={filters.sort ?? 'featured'}
            onChange={(e) =>
              updateFilters((prev) => ({
                ...prev,
                sort: e.target.value as CollectionSortOption,
              }))
            }
            className="h-10 min-w-0 max-w-[195px] flex-1 rounded-lg border border-[var(--color-border-strong)] bg-white pr-8 pl-3 text-xs font-medium sm:flex-none text-[var(--color-ink)] focus:border-[var(--color-brand-rose)] focus:outline-none"
          >
            {COLLECTION_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeChips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-ink)] bg-[var(--color-surface-alt)] px-3 py-1 text-[11px] font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-ink)] hover:text-white"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="ml-1 text-xs text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Main Content: Desktop Sidebar + Multi-Column Responsive Product Grid (More cards on wide screens, never stretched) */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr] xl:gap-10">
        <aside
          aria-label="Collection filters"
          className="hidden lg:block"
        >
          <div className="thin-scrollbar sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-white p-4 pb-10 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between border-b border-[var(--color-ink)] pb-2.5">
              <span className="text-xs font-semibold tracking-[0.16em] uppercase">
                Filter By
              </span>
              {activeChips.length > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                >
                  Reset
                </button>
              )}
            </div>
            {renderFilterPanels('desktop')}
          </div>
        </aside>

        <div className="min-w-0">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-6 py-16 text-center">
              <p className="text-sm font-semibold tracking-[0.12em] uppercase">
                No products match your selected filters
              </p>
              <p className="mt-2 text-xs font-light text-[var(--color-muted)]">
                Try clearing a curl, dimension, or price filter to see more lash supplies.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 h-10 rounded-lg bg-[var(--color-btn-primary-bg)] px-6 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:opacity-90"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div
                data-testid="collection-product-grid"
                className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 min-[1920px]:grid-cols-6"
              >
                {paginatedProducts.map((product) => (
                  <SmartProductCard
                    key={product.id}
                    product={product}
                    siblingCount={
                      product.siblingGroupId
                        ? siblingCounts[product.siblingGroupId]
                        : undefined
                    }
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--color-border)] pt-6 sm:flex-row"
                >
                  <p className="text-xs font-light text-[var(--color-muted)]">
                    Showing{' '}
                    <strong className="font-semibold text-[var(--color-ink)]">
                      {pageStartIdx + 1}–{Math.min(pageStartIdx + PAGE_SIZE, filteredProducts.length)}
                    </strong>{' '}
                    of{' '}
                    <strong className="font-semibold text-[var(--color-ink)]">
                      {filteredProducts.length}
                    </strong>{' '}
                    products
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => goToPage(safePage - 1)}
                      disabled={safePage <= 1}
                      aria-label="Previous page"
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-medium text-[var(--color-ink)] transition hover:border-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Prev</span>
                    </button>

                    {visiblePageNumbers.map((item, idx) =>
                      item === 'ellipsis' ? (
                        <span
                          key={`el-${idx}`}
                          className="px-1.5 text-xs text-[var(--color-muted)]"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => goToPage(item)}
                          aria-current={item === safePage ? 'page' : undefined}
                          className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2.5 text-xs font-medium transition ${
                            item === safePage
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                          }`}
                        >
                          {item}
                        </button>
                      ),
                    )}

                    <button
                      type="button"
                      onClick={() => goToPage(safePage + 1)}
                      disabled={safePage >= totalPages}
                      aria-label="Next page"
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-medium text-[var(--color-ink)] transition hover:border-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span className="hidden sm:inline">Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Filter Drawer */}
      <Dialog.Root open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="fixed top-0 bottom-0 left-0 z-50 flex w-[88vw] max-w-sm flex-col bg-white text-[var(--color-ink)] shadow-[var(--shadow-drawer)] focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
              <Dialog.Title className="text-xs font-semibold tracking-[0.16em] uppercase">
                Filters ({filteredProducts.length})
              </Dialog.Title>
              <Dialog.Close aria-label="Close filters" className="rounded-lg p-1">
                <X className="h-5 w-5" />
              </Dialog.Close>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-2">{renderFilterPanels('mobile')}</div>
            <div className="flex gap-3 border-t border-[var(--color-border)] p-4">
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-11 flex-1 rounded-lg border border-[var(--color-ink)] text-xs font-semibold tracking-[0.12em] uppercase"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="h-11 flex-1 rounded-lg bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.12em] text-white uppercase"
              >
                View ({filteredProducts.length})
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
