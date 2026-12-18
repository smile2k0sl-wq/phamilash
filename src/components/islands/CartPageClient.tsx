import { useEffect, useState, type SyntheticEvent } from 'react';
import { Image as ImageIcon, Lock, ShoppingBag, Truck } from 'lucide-react';
import QuantityInput from '../storefront/QuantityInput';
import type { ServerCartCalculation } from '../../lib/utils/cart-pricing';
import { formatMoneyFromUsdCents } from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

export default function CartPageClient() {
  const { items, orderNote, couponCode, market } = useStorefront();
  const [serverCart, setServerCart] = useState<ServerCartCalculation | null>(null);
  const [couponInput, setCouponInput] = useState(couponCode ?? '');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, couponCode, countryIso2: market.iso2 }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ cart: ServerCartCalculation }>) : null))
      .then((data) => {
        if (data) setServerCart(data.cart);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [items, couponCode, market.iso2]);

  const handleCoupon = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    storefrontStore.setCouponCode(couponInput.trim() || null);
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-[var(--color-border-strong)]" />
        <h1 className="mt-4 text-2xl font-semibold tracking-[0.1em] uppercase">
          Your Cart is Empty
        </h1>
        <p className="mt-2 text-sm font-light text-[var(--color-muted)]">
          Browse our premade volume fans, classic trays, and precision tweezers.
        </p>
        <a
          href="/collections/all"
          className="focal-btn mt-6 inline-flex h-12 items-center justify-center rounded-full bg-[var(--color-btn-primary-bg)] px-8 text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
        >
          Continue Shopping
        </a>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-12">
      <h1 className="text-center text-3xl font-semibold tracking-[0.1em] uppercase">
        YOUR CART
      </h1>

      {serverCart && (
        <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4 text-center text-xs shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-center gap-2">
            <Truck className="h-4 w-4 text-[var(--color-brand-rose)]" />
            {serverCart.freeShippingProgress.unlocked ? (
              <span className="font-semibold text-[var(--color-success)]">
                FREE standard shipping unlocked for {serverCart.freeShippingProgress.zone.name}!
              </span>
            ) : (
              <span>
                Spend{' '}
                <strong>
                  {formatMoneyFromUsdCents(
                    serverCart.freeShippingProgress.remainingUsdCents,
                    market.currencyCode,
                  )}
                </strong>{' '}
                more for FREE shipping ({serverCart.freeShippingProgress.zone.name})
              </span>
            )}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
            <div
              className="h-full rounded-full bg-[var(--color-brand-rose)] transition-all duration-300"
              style={{ width: `${serverCart.freeShippingProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)] lg:col-span-8">
          {serverCart?.lines.map((line) => (
            <div key={line.variantId} className="flex flex-wrap items-center gap-4 py-5">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--color-surface-alt)] text-[var(--color-muted)]">
                {line.imageUrl ? (
                  <img src={line.imageUrl} alt={line.title} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-5 w-5 opacity-35" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <a
                  href={`/products/${line.productSlug}?variant=${encodeURIComponent(line.sku)}`}
                  className="text-sm font-semibold hover:underline"
                >
                  {line.title}
                </a>
                <div className="mt-1 text-xs font-light text-[var(--color-muted)]">
                  {line.optionLabel}
                </div>
                <div className="mt-1 text-xs font-semibold">
                  {formatMoneyFromUsdCents(line.unitPriceUsdCents, market.currencyCode)} each
                </div>
              </div>

              <QuantityInput
                size="md"
                min={0}
                max={999}
                value={line.quantity}
                onChange={(next) => storefrontStore.updateQuantity(line.variantId, next)}
                decreaseLabel={`Decrease quantity for ${line.title}`}
                increaseLabel={`Increase quantity for ${line.title}`}
                inputLabel={`Quantity for ${line.title}`}
                className="overflow-hidden rounded-full border border-[var(--color-border-strong)] bg-white"
              />

              <div className="w-24 text-right text-sm font-semibold">
                {formatMoneyFromUsdCents(line.lineTotalUsdCents, market.currencyCode)}
              </div>
            </div>
          ))}

          <div className="pt-6">
            <label className="text-xs font-semibold tracking-[0.12em] uppercase">
              Order Note
            </label>
            <textarea
              rows={3}
              value={orderNote}
              onChange={(e) => storefrontStore.setOrderNote(e.target.value)}
              placeholder="Special delivery notes or salon invoice details..."
              className="mt-2 w-full rounded-lg border border-[var(--color-border-strong)] bg-white p-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
            />
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-6 shadow-[var(--shadow-sm)]">
            <h2 className="text-xs font-semibold tracking-[0.16em] uppercase">
              Order Summary
            </h2>

            <form onSubmit={handleCoupon} className="mt-4 flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code (WELCOME10)"
                className="h-10 flex-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-xs uppercase placeholder:normal-case focus:border-[var(--color-brand-rose)] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 rounded-full border border-[var(--color-ink)] bg-white px-4 text-xs font-semibold tracking-[0.1em] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
              >
                Apply
              </button>
            </form>
            {serverCart?.couponError && (
              <p className="mt-2 text-xs text-[var(--color-danger)]">{serverCart.couponError}</p>
            )}

            {serverCart && (
              <div className="mt-5 space-y-2 border-t border-[var(--color-border)] pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Subtotal</span>
                  <span>{formatMoneyFromUsdCents(serverCart.subtotalUsdCents, market.currencyCode)}</span>
                </div>
                {serverCart.tieredDiscountUsdCents > 0 && (
                  <div className="flex justify-between text-[var(--color-success)]">
                    <span>{serverCart.tieredDiscountLabel}</span>
                    <span>-{formatMoneyFromUsdCents(serverCart.tieredDiscountUsdCents, market.currencyCode)}</span>
                  </div>
                )}
                {serverCart.couponDiscountUsdCents > 0 && (
                  <div className="flex justify-between text-[var(--color-success)]">
                    <span>Promo ({serverCart.couponCode})</span>
                    <span>-{formatMoneyFromUsdCents(serverCart.couponDiscountUsdCents, market.currencyCode)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Estimated Shipping</span>
                  <span>
                    {serverCart.shippingUsdCents === 0
                      ? 'FREE'
                      : formatMoneyFromUsdCents(serverCart.shippingUsdCents, market.currencyCode)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-sm font-semibold">
                  <span>Estimated Total</span>
                  <span>{formatMoneyFromUsdCents(serverCart.totalUsdCents, market.currencyCode)}</span>
                </div>
                <p className="pt-1 text-[11px] text-[var(--color-muted)]">
                  All orders are processed in <strong>USD</strong> (
                  {formatMoneyFromUsdCents(serverCart.totalUsdCents, 'USD')} USD).
                </p>

                <a
                  href="/checkout"
                  className="focal-btn mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Proceed to Checkout
                </a>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
