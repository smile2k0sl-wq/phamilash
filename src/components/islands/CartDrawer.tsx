import { useEffect, useState, type SyntheticEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  CheckCircle2,
  Image as ImageIcon,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Truck,
  X,
} from 'lucide-react';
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
    orderNote,
    couponCode,
    market,
    totalCartCount,
  } = useStorefront();

  const [serverCart, setServerCart] = useState<ServerCartCalculation | null>(null);
  const [upsells, setUpsells] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const [noteOpen, setNoteOpen] = useState(false);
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
    storefrontStore.setCouponCode(couponInput.trim() || null);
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
          className="animate-drawer-right fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-[440px] flex-col bg-white text-[var(--color-ink)] shadow-[var(--shadow-drawer)] focus:outline-none"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
            <Dialog.Title className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase">
              <ShoppingBag className="h-4 w-4" />
              <span>
                {totalCartCount} {totalCartCount === 1 ? 'ITEM' : 'ITEMS'}
              </span>
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close cart"
              className="p-1 text-[var(--color-ink)] hover:opacity-70"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          {/* Regional Free Shipping Progress Bar */}
          {freeShip && (
            <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)] px-5 py-3">
              <div className="flex items-center gap-2 text-xs">
                <Truck className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink)]" />
                {freeShip.unlocked ? (
                  <span className="font-medium text-[var(--color-success)]">
                    You unlocked FREE standard shipping to {freeShip.zone.name}!
                  </span>
                ) : (
                  <span className="font-light text-[var(--color-ink)]">
                    Spend{' '}
                    <strong className="font-semibold">
                      {formatMoneyFromUsdCents(
                        freeShip.remainingUsdCents,
                        market.currencyCode,
                      )}
                    </strong>{' '}
                    more for FREE shipping ({freeShip.zone.name})
                  </span>
                )}
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                <div
                  className="h-full rounded-full bg-[var(--color-brand-rose)] transition-all duration-300"
                  style={{ width: `${freeShip.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Tiered Volume Discount Visual Progress Tracker (3 / 6 / 12+ Trays) */}
          {totalCartCount > 0 && (
            <div className="border-b border-[var(--color-border)] bg-white px-5 py-3 text-[11px]">
              {tieredInfo.activeRule ? (
                <div className="flex items-center justify-between text-[var(--color-success)]">
                  <span className="inline-flex items-center gap-1.5 font-semibold tracking-[0.06em] uppercase">
                    <Tag className="h-3 w-3" />
                    {tieredInfo.activeRule.label} Applied
                  </span>
                  {tieredInfo.nextRule && (
                    <span className="text-[var(--color-muted)]">
                      +{tieredInfo.nextRule.minQuantity - totalCartCount} for{' '}
                      {tieredInfo.nextRule.discountPercent}% off
                    </span>
                  )}
                </div>
              ) : (
                tieredInfo.nextRule && (
                  <div className="text-[var(--color-muted)]">
                    <strong className="font-semibold text-[var(--color-ink)]">
                      Salon Bulk Savings:
                    </strong>{' '}
                    Add {tieredInfo.nextRule.minQuantity - totalCartCount} more item(s) to unlock{' '}
                    <strong className="font-semibold text-[var(--color-brand-rose)]">
                      {tieredInfo.nextRule.label}
                    </strong>
                  </div>
                )
              )}
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                {[
                  { min: 3, label: '3+ · 5%' },
                  { min: 6, label: '6+ · 10%' },
                  { min: 12, label: '12+ · 15%' },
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
          )}

          {/* Scrollable Cart Items + Upsells */}
          <div className="flex-1 overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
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
                  className="mt-6 bg-[var(--color-btn-primary-bg)] px-6 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:opacity-90"
                >
                  Start Shopping
                </a>
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border)] px-5">
                {loading && !serverCart ? (
                  <div className="py-10 text-center text-xs tracking-[0.12em] text-[var(--color-muted)] uppercase">
                    Calculating server USD prices...
                  </div>
                ) : (
                  serverCart?.lines.map((line) => (
                    <div key={line.variantId} className="flex gap-3.5 py-4">
                      <a
                        href={`/products/${line.productSlug}?variant=${encodeURIComponent(line.sku)}`}
                        onClick={() => storefrontStore.closeCart()}
                        className="flex h-20 w-20 shrink-0 items-center justify-center bg-[var(--color-surface-alt)] text-[var(--color-muted)]"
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
                        <a
                          href={`/products/${line.productSlug}?variant=${encodeURIComponent(line.sku)}`}
                          onClick={() => storefrontStore.closeCart()}
                          className="line-clamp-2 text-xs font-semibold text-[var(--color-ink)] hover:underline"
                        >
                          {line.title}
                        </a>
                        <div className="mt-0.5 text-[11px] font-light text-[var(--color-muted)]">
                          {line.optionLabel} · <span className="font-mono">{line.sku}</span>
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[var(--color-ink)]">
                          {formatMoneyFromUsdCents(
                            line.lineTotalUsdCents,
                            market.currencyCode,
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[var(--color-border-strong)]">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${line.title}`}
                              onClick={() =>
                                storefrontStore.updateQuantity(
                                  line.variantId,
                                  line.quantity - 1,
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-medium">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${line.title}`}
                              onClick={() =>
                                storefrontStore.updateQuantity(
                                  line.variantId,
                                  line.quantity + 1,
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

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
            )}

            {/* YOU MAY ALSO LIKE — Upsell Shelf */}
            {upsells.length > 0 && (
              <div className="mt-4 border-t border-[var(--color-border)] bg-[var(--color-surface-alt)] px-5 py-4">
                <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
                  YOU MAY ALSO LIKE
                </div>
                <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                  {upsells.map((product) => {
                    const firstVariant = product.variants[0];
                    const isSingle = product.variants.length === 1;
                    const minPrice = Math.min(
                      ...product.variants.map((v) => v.priceUsdCents),
                    );
                    return (
                      <div
                        key={product.id}
                        className="flex w-44 shrink-0 flex-col border border-[var(--color-border)] bg-white p-2.5"
                      >
                        <div className="flex aspect-square items-center justify-center bg-[var(--color-surface-alt)] text-[var(--color-muted)]">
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
                          className="mt-2.5 w-full border border-[var(--color-ink)] py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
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

          {/* Drawer Footer: Coupon, Order Note, Totals & USD Checkout */}
          {items.length > 0 && serverCart && (
            <div className="relative border-t border-[var(--color-border)] bg-white px-5 py-4">
              {/* Promo Code Form */}
              <form onSubmit={handleApplyCoupon} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (try WELCOME10)"
                  aria-label="Promo code"
                  className="h-9 flex-1 border border-[var(--color-border-strong)] px-3 text-xs uppercase placeholder:normal-case focus:border-[var(--color-ink)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 border border-[var(--color-ink)] px-4 text-[11px] font-semibold tracking-[0.12em] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
                >
                  Apply
                </button>
              </form>
              {serverCart.couponError && (
                <p className="mb-2 text-[11px] text-[var(--color-danger)]">
                  {serverCart.couponError}
                </p>
              )}
              {serverCart.couponCode && (
                <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--color-success)]">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Code {serverCart.couponCode} applied (-
                    {formatMoneyFromUsdCents(
                      serverCart.couponDiscountUsdCents,
                      market.currencyCode,
                    )}
                    )
                  </span>
                  <button
                    type="button"
                    onClick={() => storefrontStore.setCouponCode(null)}
                    className="text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Order Note Toggle & Sub-drawer */}
              <div className="mb-3 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setNoteOpen((v) => !v)}
                  className="text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                >
                  {orderNote ? 'Edit order note' : 'Add order note'}
                </button>
                <span className="text-[11px] text-[var(--color-muted)]">
                  Shipping &amp; taxes at checkout
                </span>
              </div>

              {noteOpen && (
                <div className="mb-3 border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] p-3">
                  <div className="mb-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase">
                    Add Order Note
                  </div>
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="How can we help you? (e.g. studio delivery instructions)"
                    className="w-full border border-[var(--color-border)] bg-white p-2 text-xs focus:border-[var(--color-ink)] focus:outline-none"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteOpen(false)}
                      className="px-3 py-1.5 text-[11px] text-[var(--color-muted)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      className="bg-[var(--color-btn-primary-bg)] px-4 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-white uppercase"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}

              {/* Discount Breakdown */}
              <div className="space-y-1 border-t border-[var(--color-border)] pt-3 text-xs">
                <div className="flex justify-between text-[var(--color-muted)]">
                  <span>Subtotal</span>
                  <span>
                    {formatMoneyFromUsdCents(
                      serverCart.subtotalUsdCents,
                      market.currencyCode,
                    )}
                  </span>
                </div>
                {serverCart.tieredDiscountUsdCents > 0 && (
                  <div className="flex justify-between text-[var(--color-success)]">
                    <span>{serverCart.tieredDiscountLabel}</span>
                    <span>
                      -
                      {formatMoneyFromUsdCents(
                        serverCart.tieredDiscountUsdCents,
                        market.currencyCode,
                      )}
                    </span>
                  </div>
                )}
                {serverCart.couponDiscountUsdCents > 0 && (
                  <div className="flex justify-between text-[var(--color-success)]">
                    <span>Promo ({serverCart.couponCode})</span>
                    <span>
                      -
                      {formatMoneyFromUsdCents(
                        serverCart.couponDiscountUsdCents,
                        market.currencyCode,
                      )}
                    </span>
                  </div>
                )}
              </div>

              {/* Authoritative USD Checkout Note */}
              <p className="mt-2 text-[11px] text-[var(--color-muted)]">
                All orders are processed in <strong>USD</strong> (estimated total:{' '}
                <strong>
                  {formatMoneyFromUsdCents(serverCart.totalUsdCents, market.currencyCode)}
                </strong>
                ).
              </p>

              <a
                href="/checkout"
                onClick={() => storefrontStore.closeCart()}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:opacity-90"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>
                  Checkout • {formatMoneyFromUsdCents(serverCart.totalUsdCents, 'USD')} USD
                </span>
              </a>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
