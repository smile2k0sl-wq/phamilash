import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Accordion from '@radix-ui/react-accordion';
import * as Dialog from '@radix-ui/react-dialog';
import useEmblaCarousel from 'embla-carousel-react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  Grid,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  SlidersHorizontal,
  Star,
  Tag,
  X,
  ZoomIn,
} from 'lucide-react';
import QuantityInput from '../storefront/QuantityInput';
import { SocialShareBar } from '../icons/BrandIcons';
import type { FeatureFlags } from '../../lib/feature-flags';
import type { InventoryStatus, Product, SiblingProductLink } from '../../lib/types';
import {
  calculateSavePercent,
  formatMoneyFromUsdCents,
} from '../../lib/utils/currency';
import {
  buildVariantUrl,
  evaluateVariantMatrix,
  getInitialVariantSelection,
  selectVariantAttribute,
  type VariantSelection,
} from '../../lib/utils/variant-matrix';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';
import MatrixBulkOrder from './MatrixBulkOrder';

interface Props {
  product: Product;
  siblings: SiblingProductLink[];
  initialVariantSku: string | null;
  flags: FeatureFlags;
}

export default function ProductDetailClient({
  product,
  siblings,
  initialVariantSku,
  flags,
}: Props) {
  const { market, recentlyViewed, favorites } = useStorefront();
  const [activeThumb, setActiveThumb] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [orderMode, setOrderMode] = useState<'standard' | 'matrix'>('standard');
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [stockMap, setStockMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(product.variants.map((v) => [v.id, v.stockQuantity])),
  );

  const galleryImages = product.images;
  const slideCount = Math.max(1, galleryImages.length);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: slideCount > 1 });

  const onGallerySelect = useCallback(() => {
    if (!emblaApi) return;
    setActiveThumb(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onGallerySelect();
    emblaApi.on('select', onGallerySelect);
    return () => {
      emblaApi.off('select', onGallerySelect);
    };
  }, [emblaApi, onGallerySelect]);

  const goToSlide = (idx: number) => {
    const safeIdx = ((idx % slideCount) + slideCount) % slideCount;
    setActiveThumb(safeIdx);
    emblaApi?.scrollTo(safeIdx);
  };

  const isSaved = favorites.some((f) => f.slug === product.slug);

  // Record product into Recently Viewed strip & monitor scroll for Sticky Quick-Add Bar
  useEffect(() => {
    const minPrice = product.variants.length
      ? Math.min(...product.variants.map((v) => v.priceUsdCents))
      : 0;
    storefrontStore.recordRecentlyViewed({
      slug: product.slug,
      title: product.title,
      priceUsdCents: minPrice,
      image: product.images[0],
    });
  }, [product.slug, product.title, product.variants, product.images]);

  useEffect(() => {
    const onScroll = () => {
      const visible = window.scrollY > 560;
      setShowStickyBar(visible);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [selection, setSelection] = useState<VariantSelection>(
    () => getInitialVariantSelection(product.variants, initialVariantSku).selection,
  );

  // Merge live edge inventory from /api/inventory (keeps HTML cacheable while stock stays fresh)
  useEffect(() => {
    const ids = product.variants.map((v) => v.id).join(',');
    if (!ids) return;
    fetch(`/api/inventory?ids=${encodeURIComponent(ids)}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ items: InventoryStatus[] }>) : null))
      .then((data) => {
        if (!data?.items) return;
        const next: Record<string, number> = {};
        for (const item of data.items) {
          next[item.variantId] = item.stockQuantity;
        }
        setStockMap((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {
        // fallback to SSR stock snapshot
      });
  }, [product.id]);

  // Apply live stock map into variants for matrix evaluation
  const liveVariants = useMemo(
    () =>
      product.variants.map((v) => ({
        ...v,
        stockQuantity: stockMap[v.id] ?? v.stockQuantity,
      })),
    [product.variants, stockMap],
  );

  const matrix = useMemo(
    () => evaluateVariantMatrix(liveVariants, selection),
    [liveVariants, selection],
  );

  const activeVariant = matrix.matchedVariant ?? liveVariants[0];

  useEffect(() => {
    if (showStickyBar && activeVariant && !matrix.isOutOfStock) {
      document.documentElement.classList.add('has-sticky-buy-bar');
    } else {
      document.documentElement.classList.remove('has-sticky-buy-bar');
    }
    return () => {
      document.documentElement.classList.remove('has-sticky-buy-bar');
    };
  }, [showStickyBar, activeVariant, matrix.isOutOfStock]);

  // Sync active variant SKU to browser URL (?variant=SKU) using history.replaceState
  useEffect(() => {
    if (typeof window === 'undefined' || !activeVariant) return;
    const targetUrl = buildVariantUrl(window.location.pathname, activeVariant.sku);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== targetUrl) {
      window.history.replaceState(null, '', targetUrl);
    }
  }, [activeVariant?.sku]);

  const savePct = activeVariant
    ? calculateSavePercent(
        activeVariant.priceUsdCents,
        activeVariant.compareAtPriceCents,
      )
    : null;

  // Group siblings cleanly by Fan Type and Color for Sibling Product Linking
  const siblingFanTypes = useMemo(() => {
    const map = new Map<string, SiblingProductLink>();
    for (const sib of siblings) {
      if (!sib.siblingFanType) continue;
      // Prefer same color when switching Fan Type
      const existing = map.get(sib.siblingFanType);
      if (!existing || sib.siblingColor === product.siblingColor) {
        map.set(sib.siblingFanType, sib);
      }
    }
    return Array.from(map.entries());
  }, [siblings, product.siblingColor]);

  const siblingColors = useMemo(() => {
    const map = new Map<string, SiblingProductLink>();
    for (const sib of siblings) {
      if (!sib.siblingColor) continue;
      // Prefer same Fan Type when switching Color
      const existing = map.get(sib.siblingColor);
      if (!existing || sib.siblingFanType === product.siblingFanType) {
        map.set(sib.siblingColor, sib);
      }
    }
    return Array.from(map.entries());
  }, [siblings, product.siblingFanType]);

  const supportsMatrixBulk =
    matrix.curls.length > 0 && matrix.lengths.length > 1;

  const shareUrl = `https://phamilash.com/products/${product.slug}`;

  return (
    <div className="w-full px-4 py-5 sm:px-6 sm:py-8 lg:px-10 lg:py-12 xl:px-12">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* LEFT COLUMN: Reference-Style Swipeable Gallery + Arrow/Dots Bar + Lightbox Zoom */}
        <div className="lg:sticky lg:top-32 lg:col-span-5">
          <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-media-frame)]">
            <div ref={emblaRef} className="cursor-grab overflow-hidden active:cursor-grabbing">
              <div className="flex">
                {(galleryImages.length > 0 ? galleryImages : ['']).map((imgUrl, idx) => (
                  <div key={idx} className="relative aspect-square min-w-0 shrink-0 basis-full">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={`${product.title} view ${idx + 1}`}
                        draggable={false}
                        onClick={() => setLightboxOpen(true)}
                        className="h-full w-full cursor-zoom-in object-cover transition duration-300"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--color-muted)]">
                        <ImageIcon className="h-10 w-10 opacity-30" />
                        <span className="text-xs font-medium tracking-[0.16em] uppercase opacity-70">
                          Product Image Slot 0{idx + 1}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pointer-events-none absolute top-3 left-3 flex flex-col items-start gap-1">
              {savePct && (
                <span className="rounded-full bg-[var(--color-sale)] px-3 py-1 text-[11px] font-semibold tracking-[0.1em] text-white uppercase shadow-xs">
                  SAVE {savePct}%
                </span>
              )}
              {matrix.isOutOfStock && (
                <span className="rounded-full bg-[var(--color-sold-out)] px-3 py-1 text-[11px] font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase">
                  SOLD OUT
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Zoom product image"
              className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-white/95 text-[var(--color-ink)] shadow-sm backdrop-blur-xs transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          {/* Reference-Style Album Navigation Bar: ←  ▬ • • •  → */}
          {slideCount > 1 && (
            <div className="mt-3.5 flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => goToSlide(activeThumb - 1)}
                aria-label="Previous product photo"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-brand-rose)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2">
                {galleryImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      activeThumb === idx
                        ? 'w-6 bg-[var(--color-ink)]'
                        : 'w-1.5 bg-[var(--color-border-strong)] hover:bg-[var(--color-brand-rose)]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => goToSlide(activeThumb + 1)}
                aria-label="Next product photo"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-brand-rose)]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Desktop Thumbnail Strip */}
          {galleryImages.length > 1 && (
            <div className="mt-3 hidden grid-cols-4 gap-3 sm:grid">
              {galleryImages.slice(0, 8).map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`flex aspect-square items-center justify-center overflow-hidden rounded-xl border bg-[var(--color-surface-alt)] transition ${
                    activeThumb === idx
                      ? 'border-[var(--color-brand-rose)] ring-1 ring-[var(--color-brand-rose)]'
                      : 'border-[var(--color-border)] opacity-75 hover:border-[var(--color-border-strong)] hover:opacity-100'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.title} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Info, Sibling Linking, Matrix/Bulk Order, Pickup & Accordions */}
        <div className="space-y-6 lg:col-span-7">
          <div>
            <div className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-muted)] uppercase">
              PHAMI LASH · {product.categorySlug.replaceAll('-', ' ')}
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-[0.06em] text-[var(--color-ink)] uppercase sm:text-3xl">
              {product.title}
            </h1>
            {product.subtitle && (
              <p className="mt-1.5 text-sm font-light text-[var(--color-muted)]">
                {product.subtitle}
              </p>
            )}

            {/* Star Rating + Save Tray on ONE compact row */}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <a
                href="#reviews"
                className="inline-flex items-center gap-1.5 text-xs hover:opacity-75"
              >
                <span className="inline-flex items-center gap-0.5 text-[var(--color-star)]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </span>
                <span className="font-semibold text-[var(--color-ink)]">
                  {product.ratingAverage.toFixed(1)}
                </span>
                <span className="text-[var(--color-muted)] underline">
                  {product.reviewCount} reviews
                </span>
              </a>

              {activeVariant && (
                <button
                  type="button"
                  onClick={() =>
                    storefrontStore.toggleFavorite({
                      slug: product.slug,
                      title: product.title,
                      priceUsdCents: activeVariant.priceUsdCents,
                      defaultVariantId: activeVariant.id,
                      image: product.images[0],
                    })
                  }
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition ${
                    isSaved
                      ? 'border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] text-[var(--color-brand-rose)]'
                      : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                  <span>{isSaved ? 'Saved' : 'Save Tray'}</span>
                </button>
              )}
            </div>

            {/* Price & Stock Badge (SKU hidden from customer view) */}
            {activeVariant && (
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span
                  data-testid="pdp-price"
                  className={`text-2xl font-semibold ${
                    savePct ? 'text-[var(--color-sale)]' : 'text-[var(--color-ink)]'
                  }`}
                >
                  {formatMoneyFromUsdCents(
                    activeVariant.priceUsdCents,
                    market.currencyCode,
                  )}
                </span>
                {activeVariant.compareAtPriceCents && (
                  <span className="text-base font-light text-[var(--color-muted)] line-through">
                    {formatMoneyFromUsdCents(
                      activeVariant.compareAtPriceCents,
                      market.currencyCode,
                    )}
                  </span>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${
                    matrix.isOutOfStock
                      ? 'bg-red-50 text-[var(--color-danger)]'
                      : 'bg-emerald-50 text-[var(--color-success)]'
                  }`}
                >
                  {matrix.isOutOfStock
                    ? 'Out of Stock'
                    : `In Stock (${activeVariant.stockQuantity})`}
                </span>
              </div>
            )}

            {/* BNPL Installment Notice (Flagged) */}
            {flags.enableBnplBadge && activeVariant && (
              <div className="mt-2.5 flex items-center gap-1.5 text-xs font-light text-[var(--color-muted)]">
                <span>
                  4 interest-free payments of{' '}
                  <strong className="font-semibold text-[var(--color-ink)]">
                    {formatMoneyFromUsdCents(
                      Math.round(activeVariant.priceUsdCents / 4),
                      market.currencyCode,
                    )}
                  </strong>{' '}
                  with PayPal / Sezzle
                </span>
                <button
                  type="button"
                  onClick={() => storefrontStore.openBnpl()}
                  aria-label="Installment payment details"
                  className="inline-flex items-center text-[var(--color-ink)] hover:opacity-70"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* SIBLING PRODUCT LINKING (Dedicated URL links for Fan Type & Color) */}
          {siblings.length > 1 && (
            <div
              data-testid="sibling-product-links"
              className="space-y-4 border-y border-[var(--color-border)] py-5"
            >
              {siblingFanTypes.length > 1 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                    Fan Type:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {product.siblingFanType}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {siblingFanTypes.map(([fanType, sib]) => {
                      const isCurrent = fanType === product.siblingFanType;
                      return (
                        <a
                          key={fanType}
                          href={`/products/${sib.slug}`}
                          className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                            isCurrent
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                          }`}
                        >
                          {fanType}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {siblingColors.length > 1 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                    Color:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {product.siblingColor}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {siblingColors.map(([colorName, sib]) => {
                      const isCurrent = colorName === product.siblingColor;
                      return (
                        <a
                          key={colorName}
                          href={`/products/${sib.slug}`}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                            isCurrent
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                          }`}
                        >
                          {sib.siblingColorHex && (
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-white/70"
                              style={{ backgroundColor: sib.siblingColorHex }}
                            />
                          )}
                          {colorName}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE SWITCHER: Standard Selector vs. Quick Bulk / Matrix Order */}
          {supportsMatrixBulk && (
            <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[var(--color-border-strong)] bg-white p-1">
              <button
                type="button"
                data-testid="pdp-tab-standard"
                onClick={() => setOrderMode('standard')}
                className={`flex h-9 items-center justify-center gap-2 rounded-lg text-[11px] font-semibold tracking-[0.12em] uppercase transition ${
                  orderMode === 'standard'
                    ? 'bg-[var(--color-ink)] text-white shadow-xs'
                    : 'bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Single Selector
              </button>
              <button
                type="button"
                data-testid="pdp-tab-matrix"
                onClick={() => setOrderMode('matrix')}
                className={`flex h-9 items-center justify-center gap-2 rounded-lg text-[11px] font-semibold tracking-[0.12em] uppercase transition ${
                  orderMode === 'matrix'
                    ? 'bg-[var(--color-ink)] text-white shadow-xs'
                    : 'bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
                Bulk / Matrix Order
              </button>
            </div>
          )}

          {orderMode === 'matrix' && supportsMatrixBulk ? (
            <MatrixBulkOrder product={product} stockMap={stockMap} />
          ) : (
            <div className="space-y-5">
              {/* Dimension */}
              {matrix.dimensions.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                    Dimension:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {selection.dimension}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {matrix.dimensions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        data-testid={`pdp-dim-${opt.value}`}
                        onClick={() =>
                          setSelection((curr) =>
                            selectVariantAttribute(
                              liveVariants,
                              curr,
                              'dimension',
                              opt.value,
                            ),
                          )
                        }
                        className={`min-w-[48px] rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                          opt.selected
                            ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                            : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Curl */}
              {matrix.curls.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                    Curl:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {selection.curl}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {matrix.curls.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        data-testid={`pdp-curl-${opt.value}`}
                        disabled={!opt.exists}
                        onClick={() =>
                          setSelection((curr) =>
                            selectVariantAttribute(
                              liveVariants,
                              curr,
                              'curl',
                              opt.value,
                            ),
                          )
                        }
                        className={`min-w-[48px] rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                          !opt.exists
                            ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-muted)] line-through opacity-40'
                            : opt.selected
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Length */}
              {matrix.lengths.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                    Length:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {selection.length}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {matrix.lengths.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        data-testid={`pdp-length-${opt.value}`}
                        disabled={!opt.exists}
                        onClick={() =>
                          setSelection((curr) =>
                            selectVariantAttribute(
                              liveVariants,
                              curr,
                              'length',
                              opt.value,
                            ),
                          )
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                          !opt.exists
                            ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-muted)] line-through opacity-40'
                            : opt.selected
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : !opt.inStock
                                ? 'border-dashed border-[var(--color-danger)] bg-white text-[var(--color-danger)]'
                                : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                        }`}
                      >
                        {opt.value}
                        {opt.exists && !opt.inStock ? ' (Sold Out)' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Salon Bulk Savings Quick-Select Tier Pills (CRO & Rebuy Accelerator) */}
              {activeVariant && !matrix.isOutOfStock && (
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5">
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase">
                      <Tag className="h-3.5 w-3.5 text-[var(--color-brand-rose)]" />
                      Buy More, Save More
                    </span>
                    <span className="font-light text-[var(--color-muted)]">Auto-applied in Cart</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { qty: 1, label: '1 Box', badge: 'Standard', pct: 0 },
                      { qty: 3, label: '3+ Boxes', badge: 'Save 5%', pct: 5 },
                      { qty: 6, label: '6+ Boxes', badge: 'Save 10%', pct: 10 },
                      { qty: 12, label: '12+ Pack', badge: 'Save 15%', pct: 15 },
                    ].map((tier) => {
                      const active =
                        (tier.qty === 1 && quantity < 3) ||
                        (tier.qty === 3 && quantity >= 3 && quantity < 6) ||
                        (tier.qty === 6 && quantity >= 6 && quantity < 12) ||
                        (tier.qty === 12 && quantity >= 12);
                      return (
                        <button
                          key={tier.qty}
                          type="button"
                          onClick={() => setQuantity(tier.qty)}
                          className={`flex flex-col items-center rounded-xl border px-2 py-2 text-center transition ${
                            active
                              ? 'border-[var(--color-brand-rose)] bg-white shadow-xs ring-1 ring-[var(--color-brand-rose)]'
                              : 'border-[var(--color-border)] bg-white/70 hover:border-[var(--color-brand-accent)]'
                          }`}
                        >
                          <span className="text-[11px] font-semibold text-[var(--color-ink)]">
                            {tier.label}
                          </span>
                          <span
                            className={`mt-0.5 text-[10px] font-semibold ${
                              tier.pct > 0 ? 'text-[var(--color-brand-rose)]' : 'text-[var(--color-muted)]'
                            }`}
                          >
                            {tier.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity & Primary CTA (Add to Cart OR Notify Me When Available) */}
              {activeVariant && (
                <div className="space-y-3 pt-1">
                  {matrix.isOutOfStock ? (
                    <button
                      type="button"
                      data-testid="pdp-notify-me-btn"
                      onClick={() =>
                        storefrontStore.openNotifyMe({
                          variantId: activeVariant.id,
                          sku: activeVariant.sku,
                          productTitle: product.title,
                          optionLabel: activeVariant.optionLabel ?? activeVariant.sku,
                        })
                      }
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--color-ink)] bg-white text-xs font-semibold tracking-[0.16em] text-[var(--color-ink)] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
                    >
                      <Bell className="h-4 w-4" />
                      Notify Me When Available
                    </button>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <QuantityInput
                        size="lg"
                        min={1}
                        max={999}
                        value={quantity}
                        onChange={setQuantity}
                        className="h-12 w-full shrink-0 overflow-hidden rounded-full border border-[var(--color-border-strong)] bg-white sm:w-36"
                      />

                      <button
                        type="button"
                        data-testid="pdp-add-to-cart-btn"
                        onClick={() =>
                          storefrontStore.addItem(activeVariant.id, quantity, true)
                        }
                        className="focal-btn h-12 w-full shrink-0 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)] sm:w-auto sm:flex-1"
                      >
                        Add to Cart —{' '}
                        {formatMoneyFromUsdCents(
                          activeVariant.priceUsdCents * quantity,
                          market.currencyCode,
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Local Pickup Availability (Flagged) */}
          {flags.enableLocalPickup && activeVariant && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5 text-xs">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" />
              <div>
                <div className="font-medium text-[var(--color-ink)]">
                  Pickup available at{' '}
                  <strong>PHAMI LASH SHOWROOM — HO CHI MINH CITY (GO VAP)</strong>
                </div>
                <div className="mt-0.5 font-light text-[var(--color-muted)]">
                  Visiting Vietnam? Order online &amp; pick up with $0 shipping. Ready in 2–4 hours
                  (Mon–Sat, 9:00 AM – 6:00 PM ICT).
                </div>
                <button
                  type="button"
                  onClick={() =>
                    storefrontStore.openPickup({
                      productTitle: product.title,
                      variantLabel: activeVariant.optionLabel ?? activeVariant.sku,
                    })
                  }
                  className="mt-2 inline-flex items-center rounded-full border border-[var(--color-border-strong)] bg-white px-3 py-1 text-[11px] font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
                >
                  View showroom &amp; directions
                </button>
              </div>
            </div>
          )}

          {/* Collapsible Description & Specs Accordions */}
          <Accordion.Root
            type="multiple"
            defaultValue={['description']}
            className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]"
          >
            <Accordion.Item value="description">
              <Accordion.Header>
                <Accordion.Trigger className="flex w-full items-center justify-between py-4 text-xs font-semibold tracking-[0.14em] uppercase">
                  <span>Description &amp; Specifications</span>
                  <ChevronDown className="h-4 w-4" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="space-y-3 pb-4 text-sm font-light leading-relaxed text-[var(--color-muted)]">
                <p>{product.description}</p>
                {product.specs.highlights && product.specs.highlights.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--color-ink)]">
                    {product.specs.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
                <dl className="grid grid-cols-2 gap-2 pt-2 text-xs">
                  {product.specs.material && (
                    <div>
                      <dt className="font-semibold text-[var(--color-ink)]">Material</dt>
                      <dd>{product.specs.material}</dd>
                    </div>
                  )}
                  {product.specs.fanCount && (
                    <div>
                      <dt className="font-semibold text-[var(--color-ink)]">Volume</dt>
                      <dd>{product.specs.fanCount}</dd>
                    </div>
                  )}
                  {product.specs.stemType && (
                    <div>
                      <dt className="font-semibold text-[var(--color-ink)]">Stem Type</dt>
                      <dd>{product.specs.stemType}</dd>
                    </div>
                  )}
                  {product.specs.finish && (
                    <div>
                      <dt className="font-semibold text-[var(--color-ink)]">Finish</dt>
                      <dd>{product.specs.finish}</dd>
                    </div>
                  )}
                </dl>
              </Accordion.Content>
            </Accordion.Item>

            <Accordion.Item value="tiered">
              <Accordion.Header>
                <Accordion.Trigger className="flex w-full items-center justify-between py-4 text-xs font-semibold tracking-[0.14em] uppercase">
                  <span>Salon Tiered Savings</span>
                  <ChevronDown className="h-4 w-4" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="pb-4 text-xs font-light leading-relaxed text-[var(--color-muted)]">
                Mix and match any lash trays or tools across your cart to unlock automatic bulk
                discounts: <strong>Buy 3+ Save 5%</strong>, <strong>Buy 6+ Save 10%</strong>, or{' '}
                <strong>Salon Pack 12+ Save 15%</strong>. Need 50+ trays? Visit our{' '}
                <a href="/pages/wholesale" className="text-[var(--color-ink)] underline">
                  Wholesale Program
                </a>
                .
              </Accordion.Content>
            </Accordion.Item>

            <Accordion.Item value="shipping">
              <Accordion.Header>
                <Accordion.Trigger className="flex w-full items-center justify-between py-4 text-xs font-semibold tracking-[0.14em] uppercase">
                  <span>Worldwide Express Shipping</span>
                  <ChevronDown className="h-4 w-4" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="pb-4 text-xs font-light leading-relaxed text-[var(--color-muted)]">
                Tracked international dispatch to US, Canada, Australia, UK, Europe, and 200+
                destinations. All orders are processed securely in USD. See full timelines on our{' '}
                <a href="/pages/shipping-policy" className="text-[var(--color-ink)] underline">
                  Shipping Policy
                </a>
                .
              </Accordion.Content>
            </Accordion.Item>
          </Accordion.Root>

          {/* Share Row (Official Circular Social Icons + Copy Link) */}
          <SocialShareBar url={shareUrl} title={product.title} />
        </div>
      </div>

      {/* Fullscreen Lightbox Gallery Modal */}
      <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
          <Dialog.Content
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="fixed inset-4 z-50 flex flex-col items-center justify-center focus:outline-none sm:inset-8"
          >
            <Dialog.Title className="sr-only">{product.title} photo gallery</Dialog.Title>
            <Dialog.Close
              aria-label="Close zoom view"
              className="absolute top-0 right-0 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/30"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>

            <div className="relative flex max-h-[82vh] max-w-4xl items-center justify-center">
              {galleryImages[activeThumb] && (
                <img
                  src={galleryImages[activeThumb]}
                  alt={`${product.title} zoomed view ${activeThumb + 1}`}
                  className="max-h-[80vh] w-auto rounded-2xl object-contain shadow-2xl"
                />
              )}
            </div>

            {slideCount > 1 && (
              <div className="mt-4 flex items-center gap-4 rounded-full bg-white/15 px-4 py-2 text-white backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => goToSlide(activeThumb - 1)}
                  aria-label="Previous photo"
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-medium">
                  {activeThumb + 1} / {slideCount}
                </span>
                <button
                  type="button"
                  onClick={() => goToSlide(activeThumb + 1)}
                  aria-label="Next photo"
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/20"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Recently Viewed Studio Supplies Strip */}
      {recentlyViewed.filter((item) => item.slug !== product.slug).length > 0 && (
        <div className="mt-14 border-t border-[var(--color-border)] pt-10">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
            Recently Viewed Supplies
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {recentlyViewed
              .filter((item) => item.slug !== product.slug)
              .slice(0, 5)
              .map((item) => (
                <a
                  key={item.slug}
                  href={`/products/${item.slug}`}
                  className="group rounded-2xl border border-[var(--color-border)] bg-white p-3 transition hover:-translate-y-0.5 hover:border-[var(--color-brand-rose)] hover:shadow-[var(--shadow-sm)]"
                >
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[var(--color-media-frame)] text-[10px] text-[var(--color-muted)] uppercase">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>Photo Slot</span>
                    )}
                  </div>
                  <div className="mt-2.5 line-clamp-2 text-xs font-medium text-[var(--color-ink)] group-hover:text-[var(--color-brand-rose)]">
                    {item.title}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[var(--color-brand-rose)]">
                    From {formatMoneyFromUsdCents(item.priceUsdCents, market.currencyCode)}
                  </div>
                </a>
              ))}
          </div>
        </div>
      )}

      {/* Floating Sticky Quick-Add Bar on Scroll (Lifts floating docks smoothly above it) */}
      {showStickyBar && activeVariant && !matrix.isOutOfStock && (
        <div
          data-testid="pdp-sticky-buy-bar"
          className="animate-focal-fade-up fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--color-border)] bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(34,32,31,0.12)] backdrop-blur-md sm:px-6 lg:px-10 xl:px-12"
        >
          <div className="flex w-full items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[var(--color-ink)] sm:text-sm">
                {product.title}
              </div>
              <div className="truncate text-[11px] font-light text-[var(--color-muted)]">
                {activeVariant.optionLabel ?? activeVariant.sku} ·{' '}
                <strong className="font-semibold text-[var(--color-brand-rose)]">
                  {formatMoneyFromUsdCents(activeVariant.priceUsdCents, market.currencyCode)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => storefrontStore.addItem(activeVariant.id, quantity, true)}
              className="focal-btn h-10 shrink-0 rounded-full bg-[var(--color-btn-primary-bg)] px-6 text-[11px] font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
            >
              Quick Add ({quantity})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
