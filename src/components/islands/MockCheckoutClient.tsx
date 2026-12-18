import { useEffect, useState, type SyntheticEvent } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { OfficialPaymentIcon } from '../icons/BrandIcons';
import type { EmailDispatchResult } from '../../lib/payments/email';
import type { AdminOrder } from '../../lib/repositories/types';
import type { ServerCartCalculation } from '../../lib/utils/cart-pricing';
import { COUNTRY_MARKETS, formatMoneyFromUsdCents } from '../../lib/utils/currency';
import OrderThankYouReceipt from '../storefront/OrderThankYouReceipt';
import QuantityInput from '../storefront/QuantityInput';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface PaymentConfigResponse {
  paypal: { configured: boolean; mode: string };
  stripe: { configured: boolean; mode: string };
  resend: { configured: boolean; mode: string };
  chargedCurrency: 'USD';
}

export default function MockCheckoutClient() {
  const { items, orderNote, couponCode, market } = useStorefront();
  const [serverCart, setServerCart] = useState<ServerCartCalculation | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse | null>(
    null,
  );
  const [shippingMethod, setShippingMethod] = useState<
    'standard' | 'express' | 'pickup'
  >('standard');
  const [paymentMethod, setPaymentMethod] = useState<'paypal' | 'stripe'>(
    'paypal',
  );

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [countryIso2, setCountryIso2] = useState(market.iso2);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<AdminOrder | null>(null);
  const [completedEmailInfo, setCompletedEmailInfo] =
    useState<EmailDispatchResult | null>(null);

  useEffect(() => {
    setCountryIso2(market.iso2);
  }, [market.iso2]);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => (res.ok ? (res.json() as Promise<PaymentConfigResponse>) : null))
      .then((data) => {
        if (data) setPaymentConfig(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, couponCode, countryIso2 }),
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<{ cart: ServerCartCalculation }>) : null,
      )
      .then((data) => {
        if (data) setServerCart(data.cart);
      })
      .catch(() => {});
  }, [items, couponCode, countryIso2]);

  if (completedOrder) {
    return (
      <OrderThankYouReceipt
        order={completedOrder}
        emailInfo={completedEmailInfo}
      />
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold tracking-[0.1em] uppercase">
          Your Checkout Cart is Empty
        </h1>
        <a
          href="/collections/all"
          className="focal-btn mt-6 inline-flex h-12 items-center justify-center rounded-full bg-[var(--color-btn-primary-bg)] px-8 text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
        >
          Shop Lash Supplies
        </a>
      </div>
    );
  }

  const shippingCents = serverCart
    ? shippingMethod === 'pickup'
      ? 0
      : shippingMethod === 'express'
        ? serverCart.freeShippingProgress.zone.expressRateUsdCents
        : serverCart.shippingUsdCents
    : 0;

  const finalUsdCents = serverCart
    ? serverCart.totalUsdCents - serverCart.shippingUsdCents + shippingCents
    : 0;

  const handleCheckoutSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setCheckoutError(null);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          couponCode,
          orderNote,
          countryIso2,
          shippingMethod,
          paymentProvider: paymentMethod,
          customerEmail: email,
          customerName: fullName,
          address,
          city,
          postalCode,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        redirectUrl?: string;
        order?: AdminOrder;
        email?: EmailDispatchResult | null;
        error?: string;
      };
      if (res.ok && json.ok && json.redirectUrl) {
        window.location.href = json.redirectUrl;
      } else if (res.ok && json.ok && json.order) {
        setCompletedOrder(json.order);
        setCompletedEmailInfo(json.email ?? null);
        storefrontStore.clearCart();
        setSubmitting(false);
      } else {
        setCheckoutError(json.error ?? 'Unable to initiate checkout.');
        setSubmitting(false);
      }
    } catch {
      setCheckoutError('Network error while connecting to checkout gateway.');
      setSubmitting(false);
    }
  };

  const selectedGateway =
    paymentMethod === 'paypal' ? paymentConfig?.paypal : paymentConfig?.stripe;

  return (
    <div className="w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-12">
      <div className="mb-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-canvas-blush)] px-5 py-3.5 text-center text-xs text-[var(--color-ink)]">
        <strong>Secure Hosted USD Checkout:</strong>{' '}
        {selectedGateway?.configured ? (
          <span>
            Connected to{' '}
            <strong className="uppercase">
              {paymentMethod} ({selectedGateway.mode})
            </strong>
            . You will be redirected to complete payment securely in USD.
          </span>
        ) : (
          <span>
            Running in <strong>Local Sandbox Simulator</strong> (add PayPal / Stripe Sandbox
            keys to <code>.dev.vars</code> to redirect to live Sandbox checkout).
          </span>
        )}
      </div>

      <form
        onSubmit={handleCheckoutSubmit}
        className="grid gap-10 lg:grid-cols-12"
      >
        {/* Left: Shipping & Payment */}
        <div className="space-y-8 lg:col-span-7">
          <div>
            <h1 className="text-xl font-semibold tracking-[0.1em] uppercase">
              1. Contact &amp; Shipping Address
            </h1>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="artist@yourstudio.com"
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Full Name / Studio Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Hannah Miller"
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Destination Country / Region
                </label>
                <select
                  value={countryIso2}
                  onChange={(e) => {
                    setCountryIso2(e.target.value);
                    storefrontStore.setCountry(e.target.value);
                  }}
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                >
                  {COUNTRY_MARKETS.map((m) => (
                    <option key={m.iso2} value={m.iso2}>
                      {m.country} ({m.currencyCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Street Address {shippingMethod === 'pickup' ? '(Optional for Pickup)' : ''}
                </label>
                <input
                  type="text"
                  required={shippingMethod !== 'pickup'}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={
                    shippingMethod === 'pickup'
                      ? 'Optional — Picking up at HCMC Go Vap Showroom'
                      : '1200 Congress Ave, Suite 4B'
                  }
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  City {shippingMethod === 'pickup' ? '(Optional)' : ''}
                </label>
                <input
                  type="text"
                  required={shippingMethod !== 'pickup'}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={shippingMethod === 'pickup' ? 'Ho Chi Minh City' : 'Austin'}
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Postal / ZIP Code {shippingMethod === 'pickup' ? '(Optional)' : ''}
                </label>
                <input
                  type="text"
                  required={shippingMethod !== 'pickup'}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder={shippingMethod === 'pickup' ? '700000' : '78701'}
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Shipping Method */}
          {serverCart && (
            <div>
              <h2 className="text-xl font-semibold tracking-[0.1em] uppercase">
                2. Shipping Method ({serverCart.freeShippingProgress.zone.name})
              </h2>
              <div className="mt-4 space-y-2.5 text-xs">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border-strong)] bg-white p-4 transition hover:border-[var(--color-brand-rose)]">
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={shippingMethod === 'standard'}
                      onChange={() => setShippingMethod('standard')}
                      className="accent-[var(--color-ink)]"
                    />
                    <span>
                      <strong className="block font-semibold uppercase">
                        Tracked Standard Air
                      </strong>
                      <span className="text-[var(--color-muted)]">
                        {serverCart.freeShippingProgress.zone.estimatedDays}
                      </span>
                    </span>
                  </span>
                  <span className="font-semibold">
                    {serverCart.shippingUsdCents === 0
                      ? 'FREE'
                      : `${formatMoneyFromUsdCents(serverCart.shippingUsdCents, 'USD')} USD`}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border-strong)] bg-white p-4 transition hover:border-[var(--color-brand-rose)]">
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={shippingMethod === 'express'}
                      onChange={() => setShippingMethod('express')}
                      className="accent-[var(--color-ink)]"
                    />
                    <span>
                      <strong className="block font-semibold uppercase">
                        DHL / FedEx Priority Express
                      </strong>
                      <span className="text-[var(--color-muted)]">
                        3–5 business days worldwide
                      </span>
                    </span>
                  </span>
                  <span className="font-semibold">
                    {formatMoneyFromUsdCents(
                      serverCart.freeShippingProgress.zone.expressRateUsdCents,
                      'USD',
                    )}{' '}
                    USD
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border-strong)] bg-white p-4 transition hover:border-[var(--color-brand-rose)]">
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={shippingMethod === 'pickup'}
                      onChange={() => setShippingMethod('pickup')}
                      className="accent-[var(--color-ink)]"
                    />
                    <span>
                      <strong className="block font-semibold uppercase">
                        Store Showroom Pickup — Ho Chi Minh City
                      </strong>
                      <span className="text-[var(--color-muted)]">
                        497/4 Pham Van Chieu, Go Vap · Ready in 2–4 hours (Mon–Sat, 9 AM – 6 PM ICT)
                      </span>
                    </span>
                  </span>
                  <span className="font-semibold text-[var(--color-success)]">
                    $0.00 FREE
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Payment Gateway Selection (PayPal + Stripe, USD) */}
          <div>
            <h2 className="text-xl font-semibold tracking-[0.1em] uppercase">
              3. Payment Gateway (Charged in USD)
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                data-testid="checkout-provider-paypal"
                onClick={() => setPaymentMethod('paypal')}
                className={`rounded-xl border p-4 text-left text-xs transition ${
                  paymentMethod === 'paypal'
                    ? 'border-[var(--color-brand-rose)] bg-[var(--color-surface-alt)] font-semibold ring-1 ring-[var(--color-brand-rose)]/30'
                    : 'border-[var(--color-border-strong)] bg-white hover:border-[var(--color-ink)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 uppercase">
                    <OfficialPaymentIcon id="paypal" className="h-5 w-8" />
                    <span>PayPal / Pay in 4</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)] uppercase">
                    {paymentConfig?.paypal.configured
                      ? paymentConfig.paypal.mode
                      : 'sandbox sim'}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <OfficialPaymentIcon id="paypal" className="h-4 w-7" />
                  <OfficialPaymentIcon id="sezzle" className="h-4 w-7" />
                  <span className="ml-1 font-light text-[var(--color-muted)]">
                    Hosted PayPal checkout (USD)
                  </span>
                </div>
              </button>

              <button
                type="button"
                data-testid="checkout-provider-stripe"
                onClick={() => setPaymentMethod('stripe')}
                className={`rounded-xl border p-4 text-left text-xs transition ${
                  paymentMethod === 'stripe'
                    ? 'border-[var(--color-brand-rose)] bg-[var(--color-surface-alt)] font-semibold ring-1 ring-[var(--color-brand-rose)]/30'
                    : 'border-[var(--color-border-strong)] bg-white hover:border-[var(--color-ink)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 uppercase">
                    <OfficialPaymentIcon id="visa" className="h-5 w-8" />
                    <span>Stripe (Cards &amp; Wallets)</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)] uppercase">
                    {paymentConfig?.stripe.configured
                      ? paymentConfig.stripe.mode
                      : 'sandbox sim'}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <OfficialPaymentIcon id="visa" className="h-4 w-7" />
                  <OfficialPaymentIcon id="master" className="h-4 w-7" />
                  <OfficialPaymentIcon id="american_express" className="h-4 w-7" />
                  <OfficialPaymentIcon id="apple_pay" className="h-4 w-7" />
                  <OfficialPaymentIcon id="google_pay" className="h-4 w-7" />
                </div>
              </button>
            </div>
          </div>

          {checkoutError && (
            <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-[var(--color-danger)]">
              {checkoutError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-testid="mock-checkout-submit"
            className="flex h-12 w-full items-center justify-center gap-2 bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:opacity-90 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            <span>
              {submitting
                ? `Connecting to ${paymentMethod.toUpperCase()}...`
                : `Pay ${formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD with ${paymentMethod.toUpperCase()}`}
            </span>
          </button>
        </div>

        {/* Right: Authoritative Server Order Summary */}
        <aside className="lg:col-span-5">
          <div className="border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-6">
            <h2 className="text-xs font-semibold tracking-[0.16em] uppercase">
              Order Summary
            </h2>
            {serverCart && (
              <>
                <ul className="mt-4 divide-y divide-[var(--color-border)]">
                  {serverCart.lines.map((line) => (
                    <li
                      key={line.variantId}
                      className="flex justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold">{line.title}</div>
                        <div className="text-[var(--color-muted)]">{line.optionLabel}</div>
                        <QuantityInput
                          size="sm"
                          min={0}
                          max={999}
                          value={
                            items.find((i) => i.variantId === line.variantId)?.quantity ??
                            line.quantity
                          }
                          onChange={(next) => storefrontStore.updateQuantity(line.variantId, next)}
                          decreaseLabel={`Decrease quantity for ${line.title}`}
                          increaseLabel={`Increase quantity for ${line.title}`}
                          inputLabel={`Quantity for ${line.title}`}
                          className="mt-2 overflow-hidden rounded-full border border-[var(--color-border-strong)] bg-white"
                        />
                      </div>
                      <div className="font-semibold whitespace-nowrap">
                        {formatMoneyFromUsdCents(line.lineTotalUsdCents, 'USD')}
                      </div>
                    </li>
                  ))}
                </ul>

                {orderNote && (
                  <div className="mt-3 rounded-lg border border-[var(--color-border)] bg-white p-3 text-xs">
                    <span className="font-semibold uppercase">Order Note:</span>{' '}
                    {orderNote}
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--color-muted)]">Subtotal (USD)</span>
                    <span>
                      {formatMoneyFromUsdCents(serverCart.subtotalUsdCents, 'USD')}
                    </span>
                  </div>
                  {serverCart.tieredDiscountUsdCents > 0 && (
                    <div className="flex justify-between text-[var(--color-success)]">
                      <span>{serverCart.tieredDiscountLabel}</span>
                      <span>
                        -
                        {formatMoneyFromUsdCents(
                          serverCart.tieredDiscountUsdCents,
                          'USD',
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
                          'USD',
                        )}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--color-muted)]">Shipping (USD)</span>
                    <span>
                      {shippingCents === 0
                        ? 'FREE'
                        : formatMoneyFromUsdCents(shippingCents, 'USD')}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-semibold">
                    <span>Total Charged (USD)</span>
                    <span>{formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD</span>
                  </div>
                  {market.currencyCode !== 'USD' && (
                    <div className="text-[11px] text-[var(--color-muted)]">
                      Display estimate: ~
                      {formatMoneyFromUsdCents(finalUsdCents, market.currencyCode)}.
                      All orders are processed in USD.
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2 text-[11px] text-[var(--color-muted)]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-success)]" />
                  <span>
                    Server-verified USD pricing · Atomic stock reservation &amp; webhook
                    idempotency.
                  </span>
                </div>
              </>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}
