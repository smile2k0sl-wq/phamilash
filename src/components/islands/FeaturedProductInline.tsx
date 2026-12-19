import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import useEmblaCarousel from 'embla-carousel-react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  HelpCircle,
  Image as ImageIcon,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import QuantityInput from '../storefront/QuantityInput';
import { SocialShareBar } from '../icons/BrandIcons';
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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const product = useMemo(
    () =>
      siblingProducts.find((p) => p.slug === activeSlug) ?? siblingProducts[0],
    [siblingProducts, activeSlug],
  );

  const [selection, setSelection] = useState(() =>
    getInitialVariantSelection(product?.variants ?? []).selection,
  );

  const galleryImages = product?.images.length ? product.images : [];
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

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.reInit({ loop: slideCount > 1 });
    emblaApi.scrollTo(0, true);
    setActiveThumb(0);
  }, [emblaApi, activeSlug, slideCount]);

  const goToSlide = (idx: number) => {
    const safeIdx = ((idx % slideCount) + slideCount) % slideCount;
    setActiveThumb(safeIdx);
    emblaApi?.scrollTo(safeIdx);
  };

  const handleSiblingSwitch = (slug: string) => {
    setActiveSlug(slug);
    setActiveThumb(0);
    const next = siblingProducts.find((p) => p.slug === slug);
    if (next) {
      setSelection(getInitialVariantSelection(next.variants).selection);
    }
  };

  const matrix = useMemo(
    () => evaluateVariantMatrix(product?.variants ?? [], selection),
    [product, selection],
  );

  if (!product) {
    return null;
  }

  const activeVariant = matrix.matchedVariant ?? product.variants[0];
  const savePct = activeVariant
    ? calculateSavePercent(
        activeVariant.priceUsdCents,
        activeVariant.compareAtPriceCents,
      )
    : null;

  const shareUrl = `https://phamilash.com/products/${product.slug}`;

  return (
    <section
      data-testid="featured-product-inline"
      className="border-t border-[var(--color-border)] bg-white py-9 sm:py-14 lg:py-18"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Swipeable Embla Gallery Frame + Lightbox Zoom + Arrow/Dots Bar + Thumbnails */}
          <div className="lg:col-span-5 xl:col-span-5">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-media-frame)]">
              <div
                ref={emblaRef}
                data-testid="spotlight-gallery-viewport"
                className="h-full w-full cursor-grab overflow-hidden active:cursor-grabbing"
              >
                <div className="flex h-full">
                  {galleryImages.length > 0 ? (
                    galleryImages.map((imgUrl, idx) => (
                      <div
                        key={`${product.slug}-slide-${idx}`}
                        className="relative h-full min-w-0 flex-[0_0_100%] select-none"
                      >
                        <img
                          src={imgUrl}
                          alt={`${product.title} view ${idx + 1}`}
                          draggable={false}
                          loading={idx === 0 ? 'eager' : 'lazy'}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))
                  ) : (
                    <div className="flex h-full min-w-0 flex-[0_0_100%] flex-col items-center justify-center gap-2 text-[var(--color-muted)]">
                      <ImageIcon className="h-10 w-10 opacity-30" />
                      <span className="text-xs font-medium tracking-[0.16em] uppercase opacity-70">
                        Featured Product Gallery Slot 01
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {savePct && (
                <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[var(--color-sale)] px-3 py-1 text-[11px] font-semibold tracking-[0.1em] text-white uppercase shadow-xs">
                  SAVE {savePct}%
                </span>
              )}

              {galleryImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Zoom product image"
                  className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-white/95 text-[var(--color-ink)] shadow-sm backdrop-blur-xs transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Reference-style Navigation Bar: ←  ▬ • • •  → */}
            {slideCount > 1 && (
              <div className="mt-3.5 flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => goToSlide(activeThumb - 1)}
                  aria-label="Previous image"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-brand-rose)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2">
                  {galleryImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => goToSlide(idx)}
                      aria-label={`View image ${idx + 1}`}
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
                  aria-label="Next image"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-brand-rose)]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Desktop Thumbnail Strip */}
            {galleryImages.length > 1 && (
              <div className="mt-3 hidden grid-cols-4 gap-3 sm:grid">
                {galleryImages.slice(0, 4).map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    aria-label={`View gallery slot ${idx + 1}`}
                    className={`flex aspect-square items-center justify-center overflow-hidden rounded-xl border bg-[var(--color-surface-alt)] transition ${
                      activeThumb === idx
                        ? 'border-[var(--color-brand-rose)] ring-1 ring-[var(--color-brand-rose)]'
                        : 'border-[var(--color-border)] opacity-75 hover:border-[var(--color-border-strong)] hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.title} view ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Fullscreen Lightbox Zoom */}
            <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs" />
                <Dialog.Content
                  onOpenAutoFocus={(e) => e.preventDefault()}
                  onCloseAutoFocus={(e) => e.preventDefault()}
                  className="fixed inset-4 z-50 m-auto flex max-h-[90dvh] max-w-4xl flex-col items-center justify-center focus:outline-none"
                >
                  <Dialog.Title className="sr-only">{product.title} — Zoomed View</Dialog.Title>
                  <Dialog.Close
                    aria-label="Close zoom preview"
                    className="absolute top-2 right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[var(--color-ink)] shadow-md hover:bg-white"
                  >
                    <X className="h-5 w-5" />
                  </Dialog.Close>
                  {galleryImages[activeThumb] && (
                    <img
                      src={galleryImages[activeThumb]}
                      alt={`${product.title} zoomed view ${activeThumb + 1}`}
                      className="max-h-[82dvh] max-w-full rounded-2xl object-contain shadow-2xl"
                    />
                  )}
                  {slideCount > 1 && (
                    <div className="mt-4 flex items-center gap-4 rounded-full bg-white/95 px-4 py-1.5 text-xs font-medium text-[var(--color-ink)] shadow-md">
                      <button
                        type="button"
                        onClick={() => goToSlide(activeThumb - 1)}
                        aria-label="Previous zoomed image"
                        className="p-1 hover:text-[var(--color-brand-rose)]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span>
                        {activeThumb + 1} / {slideCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => goToSlide(activeThumb + 1)}
                        aria-label="Next zoomed image"
                        className="p-1 hover:text-[var(--color-brand-rose)]"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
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
                    with PayPal Pay in 4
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

            {/* Sibling Product Selector (Fan Type x Color / Curated Spotlight) */}
            {siblingLinks.length > 1 && (
              <div>
                <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                  Studio Selection:{' '}
                  <span className="font-normal text-[var(--color-muted)]">
                    {product.siblingLabel ?? product.title}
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
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                          isCurrent
                            ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                            : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                        }`}
                      >
                        {sib.siblingColorHex && (
                          <span
                            className="h-3 w-3 rounded-full border border-white/60"
                            style={{ backgroundColor: sib.siblingColorHex }}
                          />
                        )}
                        {sib.siblingLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
                      className={`min-w-[46px] rounded-lg border px-3 py-2 text-xs font-medium transition ${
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
                      className={`min-w-[46px] rounded-lg border px-3 py-2 text-xs font-medium transition ${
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
                      onClick={() =>
                        storefrontStore.addItem(activeVariant.id, quantity, true)
                      }
                      className="focal-btn h-12 w-full shrink-0 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:bg-[var(--color-brand-rose-hover)] sm:w-auto sm:flex-1"
                    >
                      Add to cart
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Local Pickup Info (Feature Flagged) */}
            {flags.enableLocalPickup && activeVariant && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5 text-xs">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" />
                <div>
                  <div className="font-medium text-[var(--color-ink)]">
                    Pickup available at{' '}
                    <strong>PHAMI LASH SHOWROOM — HO CHI MINH CITY (GO VAP)</strong>
                  </div>
                  <div className="mt-0.5 font-light text-[var(--color-muted)]">
                    Visiting Vietnam? Order online &amp; pick up with $0 shipping. Ready in 2–4
                    hours (Mon–Sat, 9:00 AM – 6:00 PM ICT).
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

            {/* Share Row (Official Circular Social Icons + Copy Link) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4 text-xs">
              <SocialShareBar url={shareUrl} title={product.title} />

              <a
                href={`/products/${product.slug}`}
                className="font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase underline hover:text-[var(--color-brand-rose)]"
              >
                Full Details <span className="phm-arrow">→</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
