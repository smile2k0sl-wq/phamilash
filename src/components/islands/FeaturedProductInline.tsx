import { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  HelpCircle,
  Image as ImageIcon,
  Minus,
  Plus,
  Share2,
  Star,
  ZoomIn,
} from 'lucide-react';
import type { FeatureFlags } from '../../lib/feature-flags';
import type { Product, SiblingProductLink } from '../../lib/types';
import {
  calculateSavePercent,
  formatMoneyFromUsdCents,
} from '../../lib/utils/currency';
import {
  evaluateVariantMatrix,
  getInitialVariantSelection,
  selectVariantAttribute,
} from '../../lib/utils/variant-matrix';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface Props {
  siblingProducts: Product[];
  siblingLinks: SiblingProductLink[];
  initialSlug: string;
  flags: FeatureFlags;
}

export default function FeaturedProductInline({
  siblingProducts,
  siblingLinks,
  initialSlug,
  flags,
}: Props) {
  const { market } = useStorefront();
  const [activeSlug, setActiveSlug] = useState(initialSlug);
  const [activeThumb, setActiveThumb] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const product = useMemo(
    () =>
      siblingProducts.find((p) => p.slug === activeSlug) ?? siblingProducts[0],
    [siblingProducts, activeSlug],
  );

  const [selection, setSelection] = useState(() =>
    getInitialVariantSelection(product.variants).selection,
  );

  const handleSiblingSwitch = (slug: string) => {
    setActiveSlug(slug);
    setActiveThumb(0);
    const next = siblingProducts.find((p) => p.slug === slug);
    if (next) {
      setSelection(getInitialVariantSelection(next.variants).selection);
    }
  };

  const matrix = useMemo(
    () => evaluateVariantMatrix(product.variants, selection),
    [product, selection],
  );

  const activeVariant = matrix.matchedVariant ?? product.variants[0];
  const savePct = activeVariant
    ? calculateSavePercent(
        activeVariant.priceUsdCents,
        activeVariant.compareAtPriceCents,
      )
    : null;

  const shareUrl = `https://phamilash.com/products/${product.slug}`;
  const shareTitle = encodeURIComponent(product.title);

  return (
    <section
      data-testid="featured-product-inline"
      className="border-t border-[var(--color-border)] bg-white py-16 lg:py-20"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Gallery Frame + Zoom + Thumbnails */}
          <div className="lg:col-span-5 xl:col-span-5">
            <div className="relative aspect-square overflow-hidden border border-[var(--color-border)] bg-[var(--color-media-frame)]">
              {product.images[activeThumb] ? (
                <img
                  src={product.images[activeThumb]}
                  alt={product.title}
                  className={`h-full w-full object-cover transition duration-300 ${
                    zoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                  onClick={() => setZoomed((z) => !z)}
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
                    Featured Product Gallery Slot 0{activeThumb + 1}
                  </span>
                </div>
              )}

              {savePct && (
                <span className="absolute top-3 left-3 bg-[var(--color-sale)] px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-white uppercase">
                  SAVE {savePct}%
                </span>
              )}

              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label="Toggle image zoom"
                className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            {/* Thumbnail Strip (3 slots) */}
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveThumb(idx)}
                  aria-label={`View gallery slot ${idx + 1}`}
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

          {/* Right: Live Product Info, Sibling Switcher, Variant Matrix, Pickup & Share */}
          <div className="space-y-5 lg:col-span-7 xl:col-span-7">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-muted)] uppercase">
                PREMADE VOLUME FANS · SPOTLIGHT
              </div>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-[0.06em] text-[var(--color-ink)] uppercase sm:text-3xl">
                <a href={`/products/${product.slug}`} className="hover:opacity-75">
                  {product.title}
                </a>
              </h2>

              {/* Star Rating */}
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-0.5 text-[var(--color-star)]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </span>
                <span className="font-medium text-[var(--color-ink)]">
                  {product.ratingAverage.toFixed(1)}
                </span>
                <span className="text-[var(--color-muted)]">
                  ({product.reviewCount} reviews)
                </span>
              </div>

              {/* Price */}
              {activeVariant && (
                <div className="mt-3 flex items-baseline gap-3">
                  <span
                    className={`text-xl font-semibold ${
                      savePct ? 'text-[var(--color-sale)]' : 'text-[var(--color-ink)]'
                    }`}
                  >
                    {formatMoneyFromUsdCents(
                      activeVariant.priceUsdCents,
                      market.currencyCode,
                    )}
                  </span>
                  {activeVariant.compareAtPriceCents && (
                    <span className="text-sm font-light text-[var(--color-muted)] line-through">
                      {formatMoneyFromUsdCents(
                        activeVariant.compareAtPriceCents,
                        market.currencyCode,
                      )}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-[var(--color-muted)]">
                    SKU: {activeVariant.sku}
                  </span>
                </div>
              )}

              {/* BNPL Installment Line (Flagged) */}
              {flags.enableBnplBadge && activeVariant && (
                <div className="mt-2 flex items-center gap-1.5 text-xs font-light text-[var(--color-muted)]">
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
                    aria-label="Learn about installment payments"
                    className="inline-flex items-center text-[var(--color-ink)] hover:opacity-70"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Sibling Product Selector (Fan Type x Color) */}
            <div>
              <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                Fan Type &amp; Shade:{' '}
                <span className="font-normal text-[var(--color-muted)]">
                  {product.siblingLabel}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {siblingLinks.map((sib) => {
                  const isCurrent = sib.slug === product.slug;
                  return (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => handleSiblingSwitch(sib.slug)}
                      className={`inline-flex items-center gap-2 border px-3 py-2 text-xs font-medium transition ${
                        isCurrent
                          ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                          : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                      }`}
                    >
                      {sib.siblingColorHex && (
                        <span
                          className="h-3 w-3 border border-white/60"
                          style={{ backgroundColor: sib.siblingColorHex }}
                        />
                      )}
                      {sib.siblingLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dimension */}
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
                    onClick={() =>
                      setSelection((curr) =>
                        selectVariantAttribute(
                          product.variants,
                          curr,
                          'dimension',
                          opt.value,
                        ),
                      )
                    }
                    className={`min-w-[46px] border px-3 py-2 text-xs font-medium transition ${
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

            {/* Curl */}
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
                    disabled={!opt.exists}
                    onClick={() =>
                      setSelection((curr) =>
                        selectVariantAttribute(
                          product.variants,
                          curr,
                          'curl',
                          opt.value,
                        ),
                      )
                    }
                    className={`min-w-[46px] border px-3 py-2 text-xs font-medium transition ${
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

            {/* Length */}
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
                    disabled={!opt.exists}
                    onClick={() =>
                      setSelection((curr) =>
                        selectVariantAttribute(
                          product.variants,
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

            {/* Quantity & Primary CTA */}
            {activeVariant && (
              <div className="space-y-3 pt-1">
                {matrix.isOutOfStock ? (
                  <button
                    type="button"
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
                    <div className="inline-flex h-12 items-center justify-between border border-[var(--color-border-strong)] sm:w-32">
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
                      onClick={() =>
                        storefrontStore.addItem(activeVariant.id, quantity, true)
                      }
                      className="h-12 flex-1 bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:opacity-90"
                    >
                      Add to cart
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Local Pickup Info (Feature Flagged) */}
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

            {/* Share Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4 text-xs">
              <div className="flex items-center gap-3">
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

              <a
                href={`/products/${product.slug}`}
                className="font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase underline hover:opacity-70"
              >
                Full Details →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
