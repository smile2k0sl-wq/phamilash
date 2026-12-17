import { useEffect, useMemo, useState } from 'react';
import * as Accordion from '@radix-ui/react-accordion';
import {
  Bell,
  Check,
  ChevronDown,
  Grid,
  HelpCircle,
  Image as ImageIcon,
  Minus,
  Plus,
  Share2,
  SlidersHorizontal,
  Star,
  ZoomIn,
} from 'lucide-react';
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
  const { market, recentlyViewed } = useStorefront();
  const [activeThumb, setActiveThumb] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [orderMode, setOrderMode] = useState<'standard' | 'matrix'>('standard');
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [stockMap, setStockMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(product.variants.map((v) => [v.id, v.stockQuantity])),
  );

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
  const shareTitle = encodeURIComponent(product.title);

  return (
    <div className="w-full px-4 py-8 sm:px-6 lg:px-10 lg:py-12 xl:px-12">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Square Gallery + Zoom + Thumbnail Strip */}
        <div className="lg:sticky lg:top-32 lg:col-span-5">
          <div className="relative aspect-square overflow-hidden border border-[var(--color-border)] bg-[var(--color-media-frame)]">
            {product.images[activeThumb] ? (
              <img
                src={product.images[activeThumb]}
                alt={product.title}
                onClick={() => setZoomed((z) => !z)}
                className={`h-full w-full object-cover transition duration-300 ${
                  zoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              />
            ) : (
              <div
                onClick={() => setZoomed((z) => !z)}
                className={`flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--color-muted)] transition ${
                  zoomed ? 'scale-105 cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              >
                <ImageIcon className="h-10 w-10 opacity-30" />
                <span className="text-xs font-medium tracking-[0.16em] uppercase opacity-70">
                  Product Image Slot 0{activeThumb + 1}
                </span>
              </div>
            )}

            <div className="absolute top-3 left-3 flex flex-col gap-1">
              {savePct && (
                <span className="bg-[var(--color-sale)] px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-white uppercase">
                  SAVE {savePct}%
                </span>
              )}
              {matrix.isOutOfStock && (
                <span className="bg-[var(--color-sold-out)] px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase">
                  SOLD OUT
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label="Toggle product image zoom"
              className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveThumb(idx)}
                className={`flex aspect-square items-center justify-center border bg-[var(--color-surface-alt)] text-[10px] tracking-[0.12em] text-[var(--color-muted)] uppercase transition ${
                  activeThumb === idx
                    ? 'border-[var(--color-ink)] text-[var(--color-ink)]'
                    : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                {product.images[idx] ? (
                  <img
                    src={product.images[idx]}
                    alt={`${product.title} view ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>View 0{idx + 1}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Info, Sibling Linking, Matrix/Bulk Order, Pickup & Accordions */}
        <div className="space-y-6 lg:col-span-7">
          <div>
            <div className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-muted)] uppercase">
              PHAMILASH · {product.categorySlug.replaceAll('-', ' ')}
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-[0.06em] text-[var(--color-ink)] uppercase sm:text-3xl">
              {product.title}
            </h1>
            {product.subtitle && (
              <p className="mt-1.5 text-sm font-light text-[var(--color-muted)]">
                {product.subtitle}
              </p>
            )}

            {/* Star Rating Anchor */}
            <a
              href="#reviews"
              className="mt-2.5 inline-flex items-center gap-2 text-xs hover:opacity-75"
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

            {/* Price & SKU */}
            {activeVariant && (
              <div className="mt-4 flex flex-wrap items-baseline gap-3">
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
                  data-testid="pdp-sku"
                  className="font-mono text-xs text-[var(--color-muted)]"
                >
                  SKU: {activeVariant.sku}
                </span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${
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
                          className={`border px-3.5 py-2 text-xs font-medium transition ${
                            isCurrent
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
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
                          className={`inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-medium transition ${
                            isCurrent
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                          }`}
                        >
                          {sib.siblingColorHex && (
                            <span
                              className="h-3.5 w-3.5 border border-white/70"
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
            <div className="grid grid-cols-2 border border-[var(--color-border-strong)]">
              <button
                type="button"
                data-testid="pdp-tab-standard"
                onClick={() => setOrderMode('standard')}
                className={`flex h-10 items-center justify-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase transition ${
                  orderMode === 'standard'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'bg-white text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Single Selector
              </button>
              <button
                type="button"
                data-testid="pdp-tab-matrix"
                onClick={() => setOrderMode('matrix')}
                className={`flex h-10 items-center justify-center gap-2 border-l border-[var(--color-border-strong)] text-[11px] font-semibold tracking-[0.12em] uppercase transition ${
                  orderMode === 'matrix'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'bg-white text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]'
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
                        className={`min-w-[48px] border px-3.5 py-2 text-xs font-medium transition ${
                          opt.selected
                            ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                            : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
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
                        className={`min-w-[48px] border px-3.5 py-2 text-xs font-medium transition ${
                          !opt.exists
                            ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-muted)] line-through opacity-40'
                            : opt.selected
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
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
                        className={`border px-3 py-2 text-xs font-medium transition ${
                          !opt.exists
                            ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-muted)] line-through opacity-40'
                            : opt.selected
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : !opt.inStock
                                ? 'border-dashed border-[var(--color-danger)] bg-white text-[var(--color-danger)]'
                                : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                        }`}
                      >
                        {opt.value}
                        {opt.exists && !opt.inStock ? ' (Sold Out)' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity & Primary CTA (Add to Cart OR Notify Me When Available) */}
              {activeVariant && (
                <div className="space-y-3 pt-2">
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
                      className="flex h-12 w-full items-center justify-center gap-2 border border-[var(--color-ink)] bg-white text-xs font-semibold tracking-[0.16em] text-[var(--color-ink)] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
                    >
                      <Bell className="h-4 w-4" />
                      Notify Me When Available
                    </button>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="inline-flex h-12 items-center justify-between overflow-hidden rounded-full border border-[var(--color-border-strong)] bg-white sm:w-32">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          aria-label="Decrease quantity"
                          className="flex h-full w-10 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-semibold">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                          aria-label="Increase quantity"
                          className="flex h-full w-10 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        data-testid="pdp-add-to-cart-btn"
                        onClick={() =>
                          storefrontStore.addItem(activeVariant.id, quantity, true)
                        }
                        className="focal-btn h-12 flex-1 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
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
            <div className="flex items-start gap-2.5 border-t border-[var(--color-border)] pt-4 text-xs">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" />
              <div>
                <div className="font-medium text-[var(--color-ink)]">
                  Pickup available at <strong>PHAMILASH STUDIO WAREHOUSE</strong>
                </div>
                <div className="mt-0.5 font-light text-[var(--color-muted)]">
                  Usually ready in 24 hours
                </div>
                <button
                  type="button"
                  onClick={() =>
                    storefrontStore.openPickup({
                      productTitle: product.title,
                      variantLabel: activeVariant.optionLabel ?? activeVariant.sku,
                    })
                  }
                  className="mt-1.5 text-xs font-medium text-[var(--color-ink)] underline hover:opacity-70"
                >
                  View store information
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

          {/* Share Row */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
              <Share2 className="h-3.5 w-3.5" />
              Share
            </span>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:underline"
            >
              Facebook
            </a>
            <a
              href={`https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&description=${shareTitle}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:underline"
            >
              Pinterest
            </a>
            <a
              href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${shareTitle}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:underline"
            >
              Twitter
            </a>
            <a
              href={`mailto:?subject=${shareTitle}&body=${encodeURIComponent(shareUrl)}`}
              className="text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:underline"
            >
              Email
            </a>
          </div>
        </div>
      </div>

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
          className="animate-focal-fade-up fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--color-border)] bg-white/95 px-4 py-3 shadow-[0_-10px_28px_rgba(34,32,31,0.12)] backdrop-blur-md sm:px-6 lg:px-10 xl:px-12"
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
