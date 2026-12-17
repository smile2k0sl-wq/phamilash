import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import type { AdminOrder } from '../../lib/repositories/types';
import type { EmailDispatchResult } from '../../lib/payments/email';
import { formatMoneyFromUsdCents } from '../../lib/utils/currency';
import { storefrontStore } from '../../lib/store/storefront-store';
import { trackStorefrontEvent } from '../../lib/tracking/events';

function trackPurchaseOnce(order: AdminOrder) {
  const storageKey = `phamilash_purchase_tracked_${order.orderNumber}`;
  try {
    if (window.sessionStorage.getItem(storageKey)) return;
  } catch {
    /* sessionStorage unavailable: rely on event_id deduplication */
  }

  const result = trackStorefrontEvent({
    eventName: 'purchase',
    eventId: `purchase_${order.orderNumber}`,
    orderNumber: order.orderNumber,
    valueUsd: order.totalCents / 100,
    currency: 'USD',
    email: order.customerEmail,
    items: order.items.map((item) => ({
      id: item.sku,
      name: item.titleSnapshot,
      quantity: item.quantity,
      priceUsd: item.unitPriceCents / 100,
    })),
  });

  // Only mark as sent when consent allowed something to fire.
  if (result.dataLayer || result.fbq || result.ttq) {
    try {
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      /* ignore */
    }
  }
}

export default function CheckoutReturnClient() {
  const [status, setStatus] = useState<'verifying' | 'paid' | 'error'>('verifying');
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [emailInfo, setEmailInfo] = useState<EmailDispatchResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current || typeof window === 'undefined') return;
    ranRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const provider = params.get('provider') === 'stripe' ? 'stripe' : 'paypal';
    const orderNumber = params.get('order') ?? '';
    const token = params.get('token');
    const sessionId = params.get('session_id');
    const sandboxSim = params.get('sandbox_sim') === '1';
    const simulateOutcome =
      params.get('simulate') === 'failed' ? 'failed' : 'success';

    if (!orderNumber) {
      setStatus('error');
      setErrorMsg('Missing order reference in return URL.');
      return;
    }

    fetch('/api/payments/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        orderNumber,
        token,
        sessionId,
        sandboxSim,
        simulateOutcome,
      }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          ok?: boolean;
          order?: AdminOrder;
          email?: EmailDispatchResult | null;
          error?: string;
        };
        if (res.ok && data.ok && data.order) {
          setOrder(data.order);
          setEmailInfo(data.email ?? null);
          setStatus('paid');
          storefrontStore.clearCart();
          trackPurchaseOnce(data.order);
        } else {
          setErrorMsg(data.error ?? 'Payment verification failed.');
          setStatus('error');
        }
      })
      .catch(() => {
        setErrorMsg('Network error while verifying payment.');
        setStatus('error');
      });
  }, []);

  if (status === 'verifying') {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-xs font-semibold tracking-[0.16em] text-[var(--color-muted)] uppercase">
          Verifying USD payment &amp; updating studio inventory...
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        data-testid="checkout-return-error"
        className="mx-auto max-w-xl px-4 py-20 text-center"
      >
        <AlertCircle className="mx-auto h-12 w-12 text-[var(--color-danger)]" />
        <h1 className="mt-4 text-2xl font-semibold tracking-[0.08em] uppercase">
          Payment Was Not Completed
        </h1>
        <p className="mt-2 text-sm font-light text-[var(--color-muted)]">
          {errorMsg} Your cart items are still saved so you can try again.
        </p>
        <a
          href="/checkout"
          className="mt-7 inline-flex h-12 items-center justify-center bg-[var(--color-btn-primary-bg)] px-8 text-xs font-semibold tracking-[0.16em] text-white uppercase"
        >
          Return to Checkout
        </a>
      </div>
    );
  }

  return (
    <div
      data-testid="mock-order-confirmation"
      className="mx-auto max-w-2xl px-4 py-16 text-center"
    >
      <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--color-success)]" />
      <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-[var(--color-muted)] uppercase">
        PAYMENT CONFIRMED · PROCESSED IN USD
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[0.08em] uppercase">
        THANK YOU FOR YOUR ORDER!
      </h1>

      {order && (
        <>
          <p className="mt-3 text-sm font-light text-[var(--color-muted)]">
            Order{' '}
            <strong className="font-mono text-[var(--color-ink)]">
              {order.orderNumber}
            </strong>{' '}
            — Total Paid:{' '}
            <strong className="text-[var(--color-ink)]">
              {formatMoneyFromUsdCents(order.totalCents, 'USD')} USD
            </strong>{' '}
            via <span className="uppercase">{order.paymentProvider}</span>.
          </p>

          <div className="mt-6 flex items-center justify-center gap-2 border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-4 py-3 text-xs text-[var(--color-muted)]">
            <Mail className="h-4 w-4 shrink-0 text-[var(--color-ink)]" />
            {emailInfo?.sent ? (
              <span>
                Order confirmation emailed to{' '}
                <strong className="text-[var(--color-ink)]">
                  {order.customerEmail}
                </strong>{' '}
                via Resend.
              </span>
            ) : (
              <span>
                Order saved to Cloudflare D1 &amp; inventory updated. (Add{' '}
                <code>RESEND_API_KEY</code> in <code>.dev.vars</code> to dispatch live
                emails to {order.customerEmail}.)
              </span>
            )}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={`/pages/track-order?order=${encodeURIComponent(order.orderNumber)}&email=${encodeURIComponent(order.customerEmail)}`}
              className="inline-flex h-12 items-center justify-center bg-[var(--color-btn-primary-bg)] px-7 text-xs font-semibold tracking-[0.14em] text-white uppercase"
            >
              Track Your Order
            </a>
            <a
              href="/collections/all"
              className="inline-flex h-12 items-center justify-center border border-[var(--color-ink)] px-7 text-xs font-semibold tracking-[0.14em] uppercase"
            >
              Continue Shopping
            </a>
          </div>
        </>
      )}
    </div>
  );
}
