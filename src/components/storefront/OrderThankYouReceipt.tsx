import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Mail,
  MapPin,
  Printer,
  QrCode,
  Sparkles,
  Truck,
} from 'lucide-react';
import { PaymentProviderBadge } from '../icons/BrandIcons';
import type { EmailDispatchResult } from '../../lib/payments/email';
import type { AdminOrder } from '../../lib/repositories/types';
import { formatMoneyFromUsdCents } from '../../lib/utils/currency';
import { openLuxuryPhamiLashInvoice } from '../../lib/utils/invoice-template';
import { buildTrackOrderUrl, generateQrSvgMarkup } from '../../lib/utils/qr';

export interface OrderThankYouReceiptProps {
  order: AdminOrder;
  emailInfo?: EmailDispatchResult | null;
  onContinueShopping?: () => void;
}

function parseAddressLines(order: AdminOrder): string[] {
  const addr = order.shippingAddress ?? {};
  const pick = (...keys: string[]) =>
    keys
      .map((key) => addr[key])
      .find((val) => typeof val === 'string' && val.trim().length > 0)
      ?.trim() ?? '';

  const cityStateZip = [
    pick('city'),
    pick('state', 'province'),
    pick('postalCode', 'zip', 'postal_code'),
  ]
    .filter(Boolean)
    .join(', ');

  return [
    pick('line1', 'address1', 'address'),
    pick('line2', 'address2'),
    cityStateZip,
    pick('country', 'countryCode'),
  ].filter(Boolean);
}

function isPickupOrder(order: AdminOrder): boolean {
  const note = (order.orderNote ?? '').toLowerCase();
  if (note.includes('pickup') || note.includes('showroom')) return true;
  return Object.values(order.shippingAddress ?? {}).some((v) =>
    typeof v === 'string' ? v.toLowerCase().includes('showroom pickup') : false,
  );
}

function formatProviderLabel(provider: AdminOrder['paymentProvider']): string {
  if (provider === 'paypal') return 'PayPal';
  if (provider === 'stripe') return 'Stripe';
  return 'Preview Checkout';
}

function formatPaymentStatusLabel(
  status: AdminOrder['paymentStatus'],
): { label: string; className: string } {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      };
    case 'refunded':
      return {
        label: 'Refunded',
        className: 'border-stone-200 bg-stone-100 text-stone-700',
      };
    case 'failed':
      return {
        label: 'Payment Failed',
        className: 'border-rose-200 bg-rose-50 text-rose-700',
      };
    default:
      return {
        label: 'Pending',
        className: 'border-amber-200 bg-amber-50 text-amber-700',
      };
  }
}

function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function OrderThankYouReceipt({
  order,
  emailInfo,
  onContinueShopping,
}: OrderThankYouReceiptProps) {
  const [qrSvg, setQrSvg] = useState<string>('');
  const addressLines = parseAddressLines(order);
  const pickup = isPickupOrder(order);
  const lashCashPoints = Math.floor(order.totalCents / 10);
  const paymentStatus = formatPaymentStatusLabel(order.paymentStatus);
  const trackHref = `/pages/track-order?order=${encodeURIComponent(order.orderNumber)}&email=${encodeURIComponent(order.customerEmail)}`;

  useEffect(() => {
    let active = true;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://phamilash.com';
    const trackUrl = buildTrackOrderUrl(
      origin,
      order.orderNumber,
      order.customerEmail,
    );

    void generateQrSvgMarkup(trackUrl)
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });

    return () => {
      active = false;
    };
  }, [order.orderNumber, order.customerEmail]);

  return (
    <section
      data-testid="mock-order-confirmation"
      className="w-full bg-[#FAF1F4] px-4 py-8 sm:px-6 lg:px-10 lg:py-12 xl:px-12"
    >
      <div className="relative mx-auto w-full max-w-5xl rounded-3xl border border-[#EFE0E5] bg-white shadow-[0_14px_40px_rgba(34,32,31,0.07)]">
        <div className="lg:grid lg:grid-cols-12">
          {/* LEFT TICKET MAIN BODY (7 Cols) */}
          <div className="rounded-t-3xl bg-white p-6 sm:p-8 lg:col-span-7 lg:rounded-l-3xl lg:rounded-tr-none lg:p-9">
            {/* Compact Celebratory Header */}
            <div className="flex flex-wrap items-start gap-4">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8F3855] to-[#6E2640] text-white shadow-md ring-6 ring-[#FAF1F4]">
                <Check className="h-7 w-7 stroke-[2.5]" />
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                  <Sparkles className="h-3 w-3" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#EBD5DC] bg-[#FAF1F4] px-3 py-0.5 font-mono text-xs font-semibold tracking-wider text-[#8F3855]">
                    #{order.orderNumber}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${paymentStatus.className}`}
                  >
                    {paymentStatus.label}
                  </span>
                </div>

                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#22201F] sm:text-3xl">
                  Thank you for your order!
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6B5F62]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#8F3855]" />
                    {formatOrderDate(order.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 text-[#8F3855]" />
                    {pickup
                      ? 'Ready for FREE HCMC Showroom Pickup'
                      : '3–7 business days via Express'}
                  </span>
                </div>
              </div>
            </div>

            {/* Compact 2-Col Info Strip: Delivering To & Receipt Email */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#F2E5E9] bg-[#FCF9FA] p-3.5">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FAF1F4] text-[#8F3855]">
                    <MapPin className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 text-xs leading-relaxed">
                    <p className="text-[10px] font-semibold tracking-[0.14em] text-[#8F3855] uppercase">
                      {pickup ? 'Pickup Contact' : 'Delivering To'}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#22201F]">
                      {order.customerName}
                    </p>
                    {addressLines.length > 0 && (
                      <p className="mt-0.5 text-[11px] text-[#5F5658]">
                        {addressLines.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#F2E5E9] bg-[#FCF9FA] p-3.5">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FAF1F4] text-[#8F3855]">
                    <Mail className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 text-xs leading-relaxed">
                    <p className="text-[10px] font-semibold tracking-[0.14em] text-[#8F3855] uppercase">
                      {emailInfo?.sent ? 'Confirmation Sent' : 'Receipt Email'}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#22201F]">
                      {order.customerEmail}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5F5658]">
                      Paid via {formatProviderLabel(order.paymentProvider)} (USD)
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable Itemized Receipt */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold tracking-[0.14em] text-[#8F3855] uppercase">
                  Order Receipt ({order.items.length}{' '}
                  {order.items.length === 1 ? 'Item' : 'Items'})
                </p>
                {order.items.length > 4 && (
                  <span className="text-[11px] text-[#6B5F62]">
                    Scroll to view all items
                  </span>
                )}
              </div>

              <ul className="mt-2.5 max-h-[260px] divide-y divide-[#F3E7EB] overflow-y-auto pr-1">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#22201F] px-1.5 text-[10px] font-semibold text-white">
                        {item.quantity}×
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#22201F]">
                          {item.titleSnapshot}
                        </p>
                        {item.variantSnapshot && (
                          <p className="mt-0.5 text-[11px] text-[#6B5F62]">
                            {item.variantSnapshot}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold whitespace-nowrap text-[#22201F]">
                      {formatMoneyFromUsdCents(
                        item.unitPriceCents * item.quantity,
                        'USD',
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Totals & Payment / Lash Cash Badges */}
            <div className="mt-4 space-y-2 border-t border-[#F2E5E9] pt-4 text-xs">
              <div className="flex justify-between text-[#6B5F62]">
                <span>Subtotal</span>
                <span className="font-medium text-[#22201F]">
                  {formatMoneyFromUsdCents(order.subtotalCents, 'USD')}
                </span>
              </div>
              {order.discountCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-semibold">
                    -{formatMoneyFromUsdCents(order.discountCents, 'USD')}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#6B5F62]">
                <span>Shipping</span>
                <span className="font-medium text-[#22201F]">
                  {order.shippingCents === 0
                    ? 'FREE'
                    : formatMoneyFromUsdCents(order.shippingCents, 'USD')}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#EBD8DF] pt-3">
                <span className="text-sm font-semibold text-[#22201F]">
                  Total Paid (USD)
                </span>
                <span className="text-lg font-bold text-[#8F3855]">
                  {formatMoneyFromUsdCents(order.totalCents, 'USD')} USD
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <PaymentProviderBadge provider={order.paymentProvider} />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FAF1F4] to-[#F4DFE6] px-3 py-1 text-[11px] font-semibold text-[#8F3855]">
                <Sparkles className="h-3.5 w-3.5" />
                Earned +{lashCashPoints} Lash Cash pts
              </span>
            </div>
          </div>

          {/* Mobile Horizontal Notched Tear-Line */}
          <div className="relative flex items-center bg-gradient-to-b from-white to-[#FCF8F9] py-2 lg:hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[15px] z-20 h-7 w-7 rounded-full border-r border-[#EFE0E5] bg-[#FAF1F4]"
            />
            <div className="mx-4 w-full border-t-2 border-dashed border-[#EBD8DF]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-[15px] z-20 h-7 w-7 rounded-full border-l border-[#EFE0E5] bg-[#FAF1F4]"
            />
          </div>

          {/* RIGHT TICKET STUB (5 Cols) */}
          <aside className="relative flex flex-col justify-between rounded-b-3xl bg-[#FCF8F9] p-6 sm:p-8 lg:col-span-5 lg:rounded-r-3xl lg:rounded-bl-none lg:border-l-2 lg:border-dashed lg:border-[#EBD8DF] lg:p-9">
            {/* Desktop Top & Bottom Ticket Stub Circular Notches */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[15px] -left-[15px] z-20 hidden h-7 w-7 rounded-full border-b border-[#EFE0E5] bg-[#FAF1F4] lg:block"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[15px] -left-[15px] z-20 hidden h-7 w-7 rounded-full border-t border-[#EFE0E5] bg-[#FAF1F4] lg:block"
            />

            {/* Real Scannable QR Ticket Card */}
            <div className="flex flex-col items-center text-center">
              <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8F3855] uppercase">
                Digital Dispatch Pass
              </span>

              <div className="mt-4 rounded-2xl border border-[#EFE0E5] bg-white p-4 shadow-sm">
                {qrSvg ? (
                  <div
                    className="flex h-40 w-40 items-center justify-center [&_svg]:h-full [&_svg]:w-full"
                    role="img"
                    aria-label={`Scannable tracking QR code for order ${order.orderNumber}`}
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                ) : (
                  <div
                    className="flex h-40 w-40 items-center justify-center"
                    role="img"
                    aria-label={`Generating tracking QR code for order ${order.orderNumber}`}
                  >
                    <QrCode className="h-14 w-14 animate-pulse text-[#D9B8C3]" />
                  </div>
                )}
              </div>

              <p className="mt-3.5 text-[11px] font-semibold tracking-[0.18em] text-[#22201F] uppercase">
                SCAN TO TRACK ORDER
              </p>
              <p className="mt-1 font-mono text-xs font-semibold tracking-[0.16em] text-[#8F3855]">
                #{order.orderNumber}
              </p>
              <p className="mt-2 max-w-[240px] text-[11px] leading-relaxed text-[#6B5F62]">
                Point your phone camera at the QR code anytime to open live
                dispatch status &amp; courier tracking.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 space-y-2.5">
              <a
                href={trackHref}
                className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-full bg-[#22201F] px-6 text-xs font-semibold tracking-[0.14em] whitespace-nowrap text-white uppercase transition hover:bg-[#8F3855]"
              >
                TRACK YOUR ORDER
              </a>

              <button
                type="button"
                onClick={() => void openLuxuryPhamiLashInvoice(order)}
                className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-[#22201F] bg-white px-5 text-xs font-semibold tracking-[0.12em] whitespace-nowrap text-[#22201F] uppercase transition hover:border-[#8F3855] hover:bg-[#FAF1F4] hover:text-[#8F3855]"
              >
                <Printer className="h-4 w-4 shrink-0" />
                DOWNLOAD / PRINT INVOICE
              </button>

              <div className="pt-2 text-center">
                {onContinueShopping ? (
                  <button
                    type="button"
                    onClick={onContinueShopping}
                    className="text-xs font-medium tracking-[0.1em] text-[#6B5F62] underline-offset-4 transition hover:text-[#8F3855] hover:underline"
                  >
                    Continue Shopping
                  </button>
                ) : (
                  <a
                    href="/"
                    className="text-xs font-medium tracking-[0.1em] text-[#6B5F62] underline-offset-4 transition hover:text-[#8F3855] hover:underline"
                  >
                    Continue Shopping
                  </a>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
