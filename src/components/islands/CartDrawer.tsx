import { useEffect, useState, type SyntheticEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  CheckCircle2,
  Heart,
  Image as ImageIcon,
  Lock,
  ShoppingBag,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import QuantityInput from '../storefront/QuantityInput';
import type { Product } from '../../lib/types';
import type { ServerCartCalculation } from '../../lib/utils/cart-pricing';
import {
  formatMoneyFromUsdCents,
  getTieredDiscountForQuantity,
} from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface CartApiResponse {
  cart: ServerCartCalculation;
  upsells: Product[];
}

export default function CartDrawer() {
  const {
    isCartOpen,
    items,
    favorites,
    orderNote,
    couponCode,
    market,
    totalCartCount,
  } = useStorefront();

  const [serverCart, setServerCart] = useState<ServerCartCalculation | null>(null);
  const [upsells, setUpsells] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const [noteOpen, setNoteOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState(orderNote);
  const [couponInput, setCouponInput] = useState(couponCode ?? '');

  useEffect(() => {
    setNoteDraft(orderNote);
  }, [orderNote]);

  useEffect(() => {
    setCouponInput(couponCode ?? '');
  }, [couponCode]);

  useEffect(() => {
    if (!isCartOpen) return;
    const controller = new AbortController();
    setLoading(true);

    fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items,
        couponCode,
        countryIso2: market.iso2,
      }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<CartApiResponse>) : null))
      .then((data) => {
        if (data) {
          setServerCart(data.cart);
          setUpsells(data.upsells);
        }
      })
      .catch(() => {
        // aborted
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [isCartOpen, items, couponCode, market.iso2]);

  const handleApplyCoupon = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = couponInput.trim() || null;
    storefrontStore.setCouponCode(cleaned);
    if (cleaned) setPromoOpen(false);
  };

  const handleSaveNote = () => {
    storefrontStore.setOrderNote(noteDraft);
    setNoteOpen(false);
  };

  const tieredInfo = getTieredDiscountForQuantity(totalCartCount);
  const freeShip = serverCart?.freeShippingProgress;

  return (
    <Dialog.Root
      open={isCartOpen}
      onOpenChange={(open) => {
        if (!open) storefrontStore.closeCart();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          data-testid="cart-drawer"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="animate-drawer-right fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-[440px] flex-col bg-white text-[var(--color-ink)] shadow-[var(--shadow-drawer)] focus:outline-none"
        >
          {/* Drawer Header (Compact for Mobile Viewport) */}
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
            <Dialog.Title className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase">
              <ShoppingBag className="h-4 w-4 text-[var(--color-brand-rose)]" />
              <span>
                {totalCartCount} {totalCartCount === 1 ? 'ITEM' : 'ITEMS'}
              </span>
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close cart"
              className="rounded-full p-1 text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          {/* Ultra-Compact Single-Strip Free Shipping Bar (Maximizes Cart List Space on Mobile!) */}
          {freeShip && (
            <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)] px-4 py-2 sm:px-5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-rose)]" />
                  {freeShip.unlocked ? (
                    <span className="truncate font-semibold text-[var(--color-success)]">
                      FREE shipping unlocked ({freeShip.zone.name})
                    </span>
                  ) : (
                    <span className="truncate font-light text-[var(--color-ink)]">
                      Add{' '}
                      <strong className="font-semibold">
                        {formatMoneyFromUsdCents(
                          freeShip.remainingUsdCents,
                          market.currencyCode,
                        )}
                      </strong>{' '}
                      for FREE shipping
                    </span>
                  )}
                </span>
                {totalCartCount > 0 && tieredInfo.activeRule ? (
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]">
                    {tieredInfo.activeRule.label}
                  </span>
                ) : totalCartCount > 0 && tieredInfo.nextRule ? (
                  <span className="shrink-0 rounded-full bg-[var(--color-canvas-blush)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-brand-rose)]">
                    +{tieredInfo.nextRule.minQuantity - totalCartCount} → {tieredInfo.nextRule.discountPercent}% off
                  </span>
                ) : null}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                <div
                  className="h-full rounded-full bg-[var(--color-brand-rose)] transition-all duration-300"
                  style={{ width: `${freeShip.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Scrollable Cart Items + Tier Tracker + Saved Trays + Upsells */}
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <ShoppingBag className="h-10 w-10 text-[var(--color-border-strong)]" />
                <p className="mt-4 text-sm font-semibold tracking-[0.12em] uppercase">
                  Your cart is empty
                </p>
                <p className="mt-2 text-xs font-light text-[var(--color-muted)]">
                  Explore premade volume fans, classic trays, and hand-tested tweezers.
                </p>
                <a
                  href="/collections/all"
                  onClick={() => storefrontStore.closeCart()}
                  className="focal-btn mt-6 rounded-full bg-[var(--color-btn-primary-bg)] px-7 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                >
                  Start Shopping
                </a>
              </div>
            ) : (
              <>
                <div className="divide-y divide-[var(--color-border)] px-4 sm:px-5">
                  {loading && !serverCart ? (
                    <div className="py-10 text-center text-xs tracking-[0.12em] text-[var(--color-muted)] uppercase">
                      Calculating server USD prices...
                    </div>
                  ) : (
                    serverCart?.lines.map((line) => (
                      <div key={line.variantId} className="flex gap-3 py-3">
                        <a
                          href={`/products/${line.productSlug}?variant=${encodeURIComponent(line.sku)}`}
                          onClick={() => storefrontStore.closeCart()}
                          className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--color-surface-alt)] text-[var(--color-muted)] sm:h-20 sm:w-20"
                        >
                          {line.imageUrl ? (
                            <img
                              src={line.imageUrl}
                              alt={line.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-5 w-5 opacity-35" />
                          )}
                        </a>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <a
                              href={`/products/${line.productSlug}?variant=${encodeURIComponent(line.sku)}`}
                              onClick={() => storefrontStore.closeCart()}
                              className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--color-ink)] hover:underline"
                            >
                              {line.title}
                            </a>
                            <span className="shrink-0 text-xs font-semibold text-[var(--color-ink)]">
                              {formatMoneyFromUsdCents(
                                line.lineTotalUsdCents,
                                market.currencyCode,
                              )}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-light text-[var(--color-muted)]">
                            {line.optionLabel}
                          </div>

                          <div className="mt-2 flex items-center justify-between">
                            <QuantityInput
                              size="sm"
                              min={0}
                              max={999}
                              value={line.quantity}
                              onChange={(next) =>
                                storefrontStore.updateQuantity(line.variantId, next)
                              }
                              decreaseLabel={`Decrease quantity for ${line.title}`}
                              increaseLabel={`Increase quantity for ${line.title}`}
                              inputLabel={`Quantity for ${line.title}`}
                              className="overflow-hidden rounded-full border border-[var(--color-border-strong)]"
                            />

                            <button
                              type="button"
                              onClick={() => storefrontStore.removeItem(line.variantId)}
                              className="text-[11px] text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Salon Tier Progress Pills inside scrollable area (never crowds header!) */}
                <div className="border-t border-[var(--color-border)] bg-white px-4 py-2.5 sm:px-5">
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                    {[
                      { min: 3, label: '3+ · 5% OFF' },
                      { min: 6, label: '6+ · 10% OFF' },
                      { min: 12, label: '12+ · 15% OFF' },
                    ].map((step) => {
                      const reached = totalCartCount >= step.min;
                      return (
                        <div
                          key={step.min}
                          className={`rounded-full px-2 py-0.5 font-semibold transition ${
                            reached
                              ? 'bg-[var(--color-brand-rose)] text-white'
                              : 'bg-[var(--color-surface-alt)] text-[var(--color-muted)]'
                          }`}
                        >
                          {step.label}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* SAVED STUDIO TRAYS — 1-Click Rebuy Shelf */}
            {favorites.length > 0 && (
              <div className="mt-4 border-t border-[var(--color-border)] bg-[var(--color-canvas-blush)]/45 px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--color-brand-rose)] uppercase">
                    <Heart className="h-3.5 w-3.5 fill-current" />
                    YOUR SAVED TRAYS ({favorites.length})
                  </span>
                  <a
                    href="/account"
                    onClick={() => storefrontStore.closeCart()}
                    className="text-[11px] font-medium text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                  >
                    Manage
                  </a>
                </div>
                <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-1">
                  {favorites.slice(0, 6).map((fav) => (
                    <div
                      key={fav.slug}
                      className="flex w-40 shrink-0 flex-col rounded-xl border border-[var(--color-border)] bg-white p-2.5 shadow-xs"
                    >
                      <a
                        href={`/products/${fav.slug}`}
                        onClick={() => storefrontStore.closeCart()}
                        className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-[var(--color-surface-alt)]"
                      >
                        {fav.image ? (
                          <img src={fav.image} alt={fav.title} className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-4 w-4 opacity-35" />
                        )}
                      </a>
                      <a
                        href={`/products/${fav.slug}`}
                        onClick={() => storefrontStore.closeCart()}
                        className="mt-2 line-clamp-2 text-[11px] font-semibold text-[var(--color-ink)] hover:underline"
                      >
                        {fav.title}
                      </a>
                      <div className="mt-1 text-[11px] font-semibold text-[var(--color-brand-rose)]">
                        {formatMoneyFromUsdCents(fav.priceUsdCents, market.currencyCode)}
                      </div>
                      <button
                        type="button"
                        onClick={() => storefrontStore.addItem(fav.defaultVariantId, 1, true)}
                        className="mt-2 w-full rounded-full bg-[var(--color-btn-primary-bg)] py-1.5 text-[10px] font-semibold tracking-[0.1em] text-white uppercase transition hover:bg-[var(--color-brand-rose-hover)]"
                      >
                        + Quick Rebuy
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* YOU MAY ALSO LIKE — Upsell Shelf */}
            {upsells.length > 0 && (
              <div className="mt-4 border-t border-[var(--color-border)] bg-[var(--color-surface-alt)] px-5 py-4">
                <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
                  YOU MAY ALSO LIKE
                </div>
                <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-2">
                  {upsells.map((product) => {
                    const firstVariant = product.variants[0];
                    const isSingle = product.variants.length === 1;
                    const minPrice = Math.min(
                      ...product.variants.map((v) => v.priceUsdCents),
                    );
                    return (
                      <div
                        key={product.id}
                        className="flex w-44 shrink-0 flex-col rounded-xl border border-[var(--color-border)] bg-white p-2.5 shadow-xs"
                      >
                        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-[var(--color-surface-alt)] text-[var(--color-muted)]">
                          {product.images[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-4 w-4 opacity-35" />
                          )}
                        </div>
                        <a
                          href={`/products/${product.slug}`}
                          onClick={() => storefrontStore.closeCart()}
                          className="mt-2 line-clamp-2 text-[11px] font-semibold text-[var(--color-ink)] hover:underline"
                        >
                          {product.title}
                        </a>
                        <div className="mt-1 text-[11px] font-medium text-[var(--color-ink)]">
                          {isSingle ? '' : 'From '}
                          {formatMoneyFromUsdCents(minPrice, market.currencyCode)}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isSingle && firstVariant) {
                              storefrontStore.addItem(firstVariant.id, 1, true);
                            } else {
                              storefrontStore.openQuickView(product);
                            }
                          }}
                          className="mt-2.5 w-full rounded-full border border-[var(--color-ink)] py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
                        >
                          {isSingle ? '+ Add' : 'Quick view'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Ultra-Compact Sticky Drawer Footer (Collapsible Promo & Note -> leaves max height for cart items!) */}
          {items.length > 0 && serverCart && (
            <div className="relative border-t border-[var(--color-border)] bg-white px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              {/* 1-Line Collapsible Action Pills Row (Promo Code + Order Note) */}
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {serverCart.couponCode ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-[var(--color-success)]">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>
                      {serverCart.couponCode} (-
                      {formatMoneyFromUsdCents(
                        serverCart.couponDiscountUsdCents,
                        market.currencyCode,
                      )}
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() => storefrontStore.setCouponCode(null)}
                      aria-label="Remove promo code"
                      className="ml-0.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPromoOpen((v) => !v);
                      setNoteOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2.5 py-1 font-medium text-[var(--color-ink)] transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
                  >
                    <Tag className="h-3 w-3" />
                    <span>{promoOpen ? 'Hide promo' : '+ Promo code'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setNoteOpen((v) => !v);
                    setPromoOpen(false);
                  }}
                  className="text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                >
                  {orderNote ? 'Edit note' : '+ Order note'}
                </button>
              </div>

              {/* Expandable Promo Code Form */}
              {(promoOpen || Boolean(serverCart.couponError)) && !serverCart.couponCode && (
                <form onSubmit={handleApplyCoupon} className="mb-2 flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Promo code (WELCOME10)"
                    aria-label="Promo code"
                    className="h-9 flex-1 rounded-lg border border-[var(--color-border-strong)] px-3 text-xs uppercase placeholder:normal-case focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-full border border-[var(--color-ink)] px-4 text-[11px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
                  >
                    Apply
                  </button>
                </form>
              )}
              {serverCart.couponError && (
                <p className="mb-1.5 text-[11px] text-[var(--color-danger)]">
                  {serverCart.couponError}
                </p>
              )}

              {/* Expandable Order Note */}
              {noteOpen && (
                <div className="mb-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-2.5">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Delivery or salon invoice instructions..."
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white p-2 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <div className="mt-1.5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteOpen(false)}
                      className="rounded-full px-3 py-1 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      className="rounded-full bg-[var(--color-btn-primary-bg)] px-3.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Subtotal & Savings Summary */}
              <div className="flex items-baseline justify-between border-t border-[var(--color-border)] pt-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 text-[var(--color-muted)]">
                  <span className="font-medium text-[var(--color-ink)]">Subtotal</span>
                  {serverCart.tieredDiscountUsdCents > 0 && (
                    <span className="text-[11px] font-medium text-[var(--color-success)]">
                      (-{formatMoneyFromUsdCents(serverCart.tieredDiscountUsdCents, market.currencyCode)} tier)
                    </span>
                  )}
                </div>
                <span className="text-sm font-semibold text-[var(--color-ink)]">
                  {formatMoneyFromUsdCents(serverCart.subtotalUsdCents - serverCart.tieredDiscountUsdCents - serverCart.couponDiscountUsdCents, market.currencyCode)}
                </span>
              </div>

              <a
                href="/checkout"
                onClick={() => storefrontStore.closeCart()}
                className="focal-btn mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase transition hover:bg-[var(--color-brand-rose-hover)]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>
                  Checkout • {formatMoneyFromUsdCents(serverCart.totalUsdCents, 'USD')} USD
                </span>
              </a>
              <p className="mt-1 text-center text-[10px] text-[var(--color-muted)]">
                Shipping &amp; taxes at checkout · Charged in USD
              </p>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
