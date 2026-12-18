import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { AdminOrder } from '../../lib/repositories/types';
import type { EmailDispatchResult } from '../../lib/payments/email';
import { storefrontStore } from '../../lib/store/storefront-store';
import { trackStorefrontEvent } from '../../lib/tracking/events';
import OrderThankYouReceipt from '../storefront/OrderThankYouReceipt';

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
      <div className="w-full bg-gradient-to-b from-[#FAF1F4] to-white px-4 py-20 sm:px-6 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-lg rounded-3xl border border-[#EFE0E5] bg-white px-6 py-14 text-center shadow-sm">
          <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#8F3855]" />
          <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-[var(--color-muted)] uppercase">
            Verifying USD payment &amp; updating studio inventory...
          </p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        data-testid="checkout-return-error"
        className="w-full bg-gradient-to-b from-[#FAF1F4] to-white px-4 py-16 sm:px-6 lg:px-10 xl:px-12"
      >
        <div className="mx-auto max-w-lg rounded-3xl border border-[#EFE0E5] bg-white px-6 py-12 text-center shadow-sm">
          <AlertCircle className="mx-auto h-12 w-12 text-[var(--color-danger)]" />
          <h1 className="mt-4 text-2xl font-semibold tracking-[0.06em] text-[#22201F]">
            Payment Was Not Completed
          </h1>
          <p className="mt-2 text-sm font-light text-[var(--color-muted)]">
            {errorMsg} Your cart items are still saved so you can try again.
          </p>
          <a
            href="/checkout"
            className="mt-7 inline-flex h-12 items-center justify-center rounded-full bg-[var(--color-btn-primary-bg)] px-8 text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:opacity-90"
          >
            Return to Checkout
          </a>
        </div>
      </div>
    );
  }

  if (status === 'paid' && order) {
    return <OrderThankYouReceipt order={order} emailInfo={emailInfo} />;
  }

  return null;
}
