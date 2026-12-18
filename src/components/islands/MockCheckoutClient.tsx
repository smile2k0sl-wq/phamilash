import { useEffect, useState, type SyntheticEvent } from 'react';
import { CheckCircle2, FileText, Lock, Mail, Printer, ShieldCheck } from 'lucide-react';
import { OfficialPaymentIcon } from '../icons/BrandIcons';
import { LEGAL_ENTITY } from '../../lib/data/legal';
import type { EmailDispatchResult } from '../../lib/payments/email';
import type { PaymentsConfigSnapshot } from '../../lib/payments/types';
import type { AdminOrder } from '../../lib/repositories/types';
import type { ServerCartCalculation } from '../../lib/utils/cart-pricing';
import { COUNTRY_MARKETS, formatMoneyFromUsdCents } from '../../lib/utils/currency';
import { openLuxuryPhamiLashInvoice } from '../../lib/utils/invoice-template';
import OrderThankYouReceipt from '../storefront/OrderThankYouReceipt';
import QuantityInput from '../storefront/QuantityInput';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

type CheckoutSelection = 'paypal' | 'stripe' | 'onepay' | 'inquiry';

export default function MockCheckoutClient() {
  const { items, orderNote, couponCode, market } = useStorefront();
  const [serverCart, setServerCart] = useState<ServerCartCalculation | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentsConfigSnapshot | null>(null);
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express' | 'pickup'>(
    'standard',
  );
  const [paymentMethod, setPaymentMethod] = useState<CheckoutSelection>('inquiry');

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [countryIso2, setCountryIso2] = useState(market.iso2);

  // Privacy & Legal Consent (NEVER pre-ticked!)
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<AdminOrder | null>(null);
  const [completedEmailInfo, setCompletedEmailInfo] =
    useState<EmailDispatchResult | null>(null);
  const [inquiryOrder, setInquiryOrder] = useState<AdminOrder | null>(null);

  useEffect(() => {
    setCountryIso2(market.iso2);
  }, [market.iso2]);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => (res.ok ? (res.json() as Promise<PaymentsConfigSnapshot>) : null))
      .then((data) => {
        if (!data) return;
        setPaymentConfig(data);
        if (data.paypal.enabled) setPaymentMethod('paypal');
        else if (data.onepay.enabled) setPaymentMethod('onepay');
        else if (data.stripe.enabled) setPaymentMethod('stripe');
        else setPaymentMethod('inquiry');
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

  if (inquiryOrder) {
    return (
      <div className="w-full px-4 py-12 sm:px-6 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-sm sm:p-10">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="h-7 w-7 shrink-0" />
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] uppercase">
                Order Request Received · Pro-Forma Invoice Ready
              </p>
              <h1 className="text-xl font-semibold text-[var(--color-ink)] sm:text-2xl">
                Thank You! Reference #{inquiryOrder.orderNumber}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--color-muted)]">
            Your order request has been saved securely under{' '}
            <strong className="text-[var(--color-ink)]">{inquiryOrder.customerEmail}</strong>{' '}
            (status: <strong>Pending Invoice Confirmation</strong>). Our export fulfillment team
            will email your verified USD payment link and dispatch timeline within 24 business
            hours. No card charge has been made.
          </p>

          <div className="mt-6 grid gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4 text-xs sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                Order Reference
              </div>
              <div className="mt-1 font-mono font-semibold text-[var(--color-ink)]">
                #{inquiryOrder.orderNumber}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                Estimated Total (USD)
              </div>
              <div className="mt-1 font-semibold text-[var(--color-brand-rose)]">
                {formatMoneyFromUsdCents(inquiryOrder.totalCents, 'USD')} USD
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                Order Desk Contact
              </div>
              <div className="mt-1 font-medium text-[var(--color-ink)]">
                {LEGAL_ENTITY.ordersEmail}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void openLuxuryPhamiLashInvoice(inquiryOrder)}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] px-6 text-xs font-semibold tracking-[0.12em] text-white uppercase whitespace-nowrap hover:opacity-90"
            >
              <Printer className="h-4 w-4" />
              Download / Print Pro-Forma Invoice
            </button>
            <a
              href="/collections/all"
              className="inline-flex h-11 shrink-0 items-center rounded-full border border-[var(--color-border-strong)] px-6 text-xs font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase whitespace-nowrap hover:border-[var(--color-ink)]"
            >
              Continue Browsing
            </a>
          </div>
        </div>
      </div>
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

  const anyOnlineEnabled = Boolean(paymentConfig?.anyOnlineGatewayEnabled);
  const inquiryEnabled = paymentConfig ? paymentConfig.inquiryFallback.enabled : true;
  const onePayVndMode =
    paymentMethod === 'onepay' &&
    paymentConfig?.onepay.enabled &&
    paymentConfig.onepay.settlementCurrency === 'VND';
  const onePayVndRate = paymentConfig?.onepay.usdToVndRate ?? 25400;
  const onePayVndTotal = Math.max(
    1000,
    Math.round(((finalUsdCents / 100) * onePayVndRate) / 1000) * 1000,
  );

  const handleCheckoutSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!acceptedPolicies) {
      setCheckoutError('Please review and accept our Privacy Policy and Terms of Service to continue.');
      return;
    }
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
          acceptedPolicies,
          marketingOptIn,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        mode?: string;
        redirectUrl?: string;
        order?: AdminOrder;
        email?: EmailDispatchResult | null;
        error?: string;
      };
      if (res.ok && json.ok && json.mode === 'inquiry' && json.order) {
        setInquiryOrder(json.order);
        storefrontStore.clearCart();
        setSubmitting(false);
      } else if (res.ok && json.ok && json.redirectUrl) {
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
      setCheckoutError('Network error while connecting to checkout service.');
      setSubmitting(false);
    }
  };

  const canSubmit =
    !submitting &&
    acceptedPolicies &&
    (anyOnlineEnabled || (paymentMethod === 'inquiry' && inquiryEnabled));

  return (
    <div className="w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-12">
      {/* Top Status Banner */}
      <div className="mb-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-canvas-blush)] px-5 py-3.5 text-center text-xs text-[var(--color-ink)]">
        {anyOnlineEnabled ? (
          <span>
            <strong>Secure Hosted Checkout:</strong> All card details are entered exclusively on
            our certified payment partner’s encrypted checkout page — Phami Lash never stores raw
            card numbers.
          </span>
        ) : (
          <span>
            <strong>Online Payment Activation in Progress:</strong> Card &amp; PayPal online
            checkout is currently completing merchant verification. You can submit an{' '}
            <strong>Order Invoice Request</strong> below to lock in your quote and receive an
            official USD invoice by email.
          </span>
        )}
      </div>

      <form onSubmit={handleCheckoutSubmit} className="grid gap-10 lg:grid-cols-12">
        {/* Left: Shipping & Payment */}
        <div className="space-y-8 lg:col-span-7">
          <div>
            <h1 className="text-xl font-semibold tracking-[0.1em] uppercase">
              1. Contact &amp; Shipping Address
            </h1>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Email Address *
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
                  Full Name / Studio Name *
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
                  className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 pr-8 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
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
                  Street Address {shippingMethod === 'pickup' ? '(Optional for Pickup)' : '*'}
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
                  City {shippingMethod === 'pickup' ? '(Optional)' : '*'}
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
                  Postal / ZIP Code {shippingMethod === 'pickup' ? '(Optional)' : '*'}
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
                        {LEGAL_ENTITY.addressEn} · Ready in 2–4 hours ({LEGAL_ENTITY.businessHoursEn})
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

          {/* 3. Payment Method Selection */}
          <div>
            <h2 className="text-xl font-semibold tracking-[0.1em] uppercase">
              3. Payment Method
            </h2>

            {anyOnlineEnabled ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {paymentConfig?.paypal.enabled && (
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
                        <span>PayPal &amp; Debit / Credit Card</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)] uppercase">
                        USD
                      </span>
                    </div>
                    <p className="mt-2 font-normal leading-relaxed text-[var(--color-muted)]">
                      Pay with your PayPal balance or checkout as a guest with Visa/Mastercard
                      (guest card availability depends on PayPal regional &amp; session eligibility).
                    </p>
                  </button>
                )}

                {paymentConfig?.onepay.enabled && (
                  <button
                    type="button"
                    data-testid="checkout-provider-onepay"
                    onClick={() => setPaymentMethod('onepay')}
                    className={`rounded-xl border p-4 text-left text-xs transition ${
                      paymentMethod === 'onepay'
                        ? 'border-[var(--color-brand-rose)] bg-[var(--color-surface-alt)] font-semibold ring-1 ring-[var(--color-brand-rose)]/30'
                        : 'border-[var(--color-border-strong)] bg-white hover:border-[var(--color-ink)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 uppercase">
                        <OfficialPaymentIcon id="visa" className="h-5 w-8" />
                        <span>OnePAY International Cards</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)] uppercase">
                        {paymentConfig.onepay.settlementCurrency}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <OfficialPaymentIcon id="visa" className="h-4 w-7" />
                      <OfficialPaymentIcon id="master" className="h-4 w-7" />
                      <OfficialPaymentIcon id="american_express" className="h-4 w-7" />
                    </div>
                  </button>
                )}

                {paymentConfig?.stripe.enabled && (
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
                        USD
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
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-[var(--color-border-strong)] bg-white p-5">
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-rose)]" />
                  <div className="space-y-2 text-xs leading-relaxed text-[var(--color-muted)]">
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      Online Payment Gateways Activating Soon
                    </p>
                    <p>
                      Our online PayPal, OnePAY, and international card gateways are completing
                      final merchant verification. No credit card details are collected on this
                      page.
                    </p>
                    {inquiryEnabled ? (
                      <p className="text-[var(--color-ink)]">
                        <strong>Order Invoice Request:</strong> Submit your cart below to reserve a
                        server-verified USD pro-forma invoice and receive an official payment link
                        at <strong>{LEGAL_ENTITY.ordersEmail}</strong> within 24 hours.
                      </p>
                    ) : (
                      <p>
                        Please contact{' '}
                        <a
                          href={`mailto:${LEGAL_ENTITY.ordersEmail}`}
                          className="font-semibold text-[var(--color-brand-rose)] underline"
                        >
                          {LEGAL_ENTITY.ordersEmail}
                        </a>{' '}
                        or WhatsApp {LEGAL_ENTITY.hotlineInternational} to place your studio order.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Clear Dual USD + VND disclosure when OnePAY settles in VND */}
            {onePayVndMode && (
              <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-950">
                <div className="font-semibold">
                  OnePAY Settlement Currency Notice (USD → VND)
                </div>
                <p className="mt-1">
                  Order total: <strong>{formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD</strong>{' '}
                  · Settled via OnePAY at{' '}
                  <strong>{onePayVndTotal.toLocaleString('en-US')} VND</strong> (indicative rate: 1
                  USD = {onePayVndRate.toLocaleString('en-US')} VND).
                </p>
              </div>
            )}
          </div>

          {/* 4. Explicit Un-Ticked Privacy & Terms Consent (VN & International Compliance) */}
          <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-white p-4 text-xs">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                required
                checked={acceptedPolicies}
                onChange={(e) => setAcceptedPolicies(e.target.checked)}
                data-testid="checkout-consent-policies"
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand-rose)]"
              />
              <span className="leading-relaxed text-[var(--color-ink)]">
                I have read and agree to the{' '}
                <a
                  href="/pages/privacy-policy"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[var(--color-brand-rose)] underline"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="/pages/terms-and-conditions"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[var(--color-brand-rose)] underline"
                >
                  Terms of Service
                </a>{' '}
                (required). *
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                data-testid="checkout-consent-marketing"
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand-rose)]"
              />
              <span className="leading-relaxed text-[var(--color-muted)]">
                Send me occasional studio restock drops and lash artist offers by email (optional —
                unsubscribe anytime).
              </span>
            </label>
          </div>

          {checkoutError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[var(--color-danger)]">
              {checkoutError}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            data-testid="mock-checkout-submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {paymentMethod === 'inquiry' ? (
              <Mail className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            <span>
              {submitting
                ? paymentMethod === 'inquiry'
                  ? 'Saving Order Invoice Request...'
                  : `Connecting to ${paymentMethod.toUpperCase()}...`
                : paymentMethod === 'inquiry'
                  ? `Request USD Pro-Forma Invoice (${formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD)`
                  : onePayVndMode
                    ? `Continue to OnePAY (${formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD / ${onePayVndTotal.toLocaleString('en-US')} VND)`
                    : `Continue to ${paymentMethod.toUpperCase()} (${formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD)`}
            </span>
          </button>
        </div>

        {/* Right: Authoritative Server Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-6">
            <h2 className="text-xs font-semibold tracking-[0.16em] uppercase">Order Summary</h2>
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
                    <span className="font-semibold uppercase">Order Note:</span> {orderNote}
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--color-muted)]">Subtotal (USD)</span>
                    <span>{formatMoneyFromUsdCents(serverCart.subtotalUsdCents, 'USD')}</span>
                  </div>
                  {serverCart.tieredDiscountUsdCents > 0 && (
                    <div className="flex justify-between text-[var(--color-success)]">
                      <span>{serverCart.tieredDiscountLabel}</span>
                      <span>
                        -{formatMoneyFromUsdCents(serverCart.tieredDiscountUsdCents, 'USD')}
                      </span>
                    </div>
                  )}
                  {serverCart.couponDiscountUsdCents > 0 && (
                    <div className="flex justify-between text-[var(--color-success)]">
                      <span>Promo ({serverCart.couponCode})</span>
                      <span>
                        -{formatMoneyFromUsdCents(serverCart.couponDiscountUsdCents, 'USD')}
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
                    <span>Total (USD)</span>
                    <span>{formatMoneyFromUsdCents(finalUsdCents, 'USD')} USD</span>
                  </div>
                  {onePayVndMode && (
                    <div className="flex justify-between text-xs font-semibold text-blue-900">
                      <span>OnePAY Settlement (VND)</span>
                      <span>{onePayVndTotal.toLocaleString('en-US')} VND</span>
                    </div>
                  )}
                  {market.currencyCode !== 'USD' && (
                    <div className="text-[11px] text-[var(--color-muted)]">
                      Display estimate: ~{formatMoneyFromUsdCents(finalUsdCents, market.currencyCode)}.
                      Authoritative store pricing is calculated in USD.
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2 text-[11px] text-[var(--color-muted)]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-success)]" />
                  <span>
                    Zero card data stored on Phami Lash servers · Verified USD pricing &amp;
                    encrypted hosted checkout.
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
