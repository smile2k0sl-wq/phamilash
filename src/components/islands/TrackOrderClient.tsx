import { useEffect, useState, type SyntheticEvent } from 'react';
import { CheckCircle2, Package, RotateCcw, Truck } from 'lucide-react';
import type { AdminOrder } from '../../lib/repositories/types';
import { storefrontStore } from '../../lib/store/storefront-store';

export default function TrackOrderClient() {
  const [orderNumber, setOrderNumber] = useState('PHM-2026-8842');
  const [email, setEmail] = useState('artist@demo.com');
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const performLookup = async (oNum: string, em: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/lookup?order=${encodeURIComponent(oNum.trim())}&email=${encodeURIComponent(em.trim())}`,
      );
      const data = (await res.json()) as {
        ok?: boolean;
        order?: AdminOrder;
        error?: string;
      };
      if (res.ok && data.ok && data.order) {
        setOrder(data.order);
      } else {
        setOrder(null);
        setError(data.error ?? 'Order not found.');
      }
    } catch {
      setError('Unable to reach order lookup service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const o = params.get('order');
    const e = params.get('email');
    if (o && e) {
      setOrderNumber(o);
      setEmail(e);
      performLookup(o, e);
    }
  }, []);

  const handleLookup = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!orderNumber.trim() || !email.trim()) return;
    performLookup(orderNumber, email);
  };

  const stepIndex =
    order?.fulfillmentStatus === 'delivered'
      ? 3
      : order?.fulfillmentStatus === 'shipped'
        ? 2
        : order?.fulfillmentStatus === 'processing'
          ? 1
          : 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--color-muted)] uppercase">
          GUEST CHECKOUT · REAL-TIME D1 ORDER LOOKUP
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[0.08em] uppercase">
          TRACK YOUR ORDER
        </h1>
        <p className="mt-2 text-sm font-light text-[var(--color-muted)]">
          No account password required. Enter your order number and checkout email (demo:{' '}
          <strong className="font-mono text-[var(--color-ink)]">PHM-2026-8842</strong> /{' '}
          <span className="font-mono">artist@demo.com</span>).
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="mt-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-6 shadow-[var(--shadow-sm)]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
              Order Number
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm uppercase focus:border-[var(--color-brand-rose)] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="focal-btn mt-4 h-12 w-full rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)] disabled:opacity-50"
        >
          {loading ? 'Looking up order...' : 'Track Order'}
        </button>
        {error && (
          <p className="mt-3 text-center text-xs text-[var(--color-danger)]">{error}</p>
        )}
      </form>

      {order && (
        <div
          data-testid="order-tracking-result"
          className="mt-8 rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-4">
            <div>
              <div className="font-mono text-xs text-[var(--color-muted)]">
                {order.orderNumber} · ${(order.totalCents / 100).toFixed(2)} USD
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-sm font-semibold uppercase">
                <Truck className="h-4 w-4 text-[var(--color-success)]" />
                Status: {order.fulfillmentStatus}
              </div>
            </div>
            <div className="text-right text-xs text-[var(--color-muted)]">
              <div>Tracking Number</div>
              <div className="font-mono font-semibold text-[var(--color-ink)]">
                {order.trackingNumber ?? 'Pending carrier scan'}
              </div>
            </div>
          </div>

          <ol className="mt-5 space-y-3.5">
            {[
              'Order Confirmed (Paid in USD)',
              'Quality Checked & Packed at Studio Hub',
              'Dispatched via International Express',
              'Delivered',
            ].map((label, idx) => {
              const done = idx <= stepIndex && order.fulfillmentStatus !== 'cancelled';
              return (
                <li key={label} className="flex items-start gap-3 text-xs">
                  {done ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" />
                  ) : (
                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-border-strong)]" />
                  )}
                  <span
                    className={
                      done
                        ? 'font-medium text-[var(--color-ink)]'
                        : 'text-[var(--color-muted)]'
                    }
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>

          {order.items.length > 0 && (
            <div className="mt-6 border-t border-[var(--color-border)] pt-4">
              <div className="text-[11px] font-semibold tracking-[0.12em] uppercase">
                Items in this Order
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-[var(--color-muted)]">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      {item.quantity}× {item.titleSnapshot} ({item.variantSnapshot})
                    </span>
                    <span className="font-medium text-[var(--color-ink)]">
                      ${((item.unitPriceCents * item.quantity) / 100).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() =>
                  storefrontStore.addManyItems(
                    order.items.map((item) => ({
                      variantId: item.variantId,
                      quantity: item.quantity,
                    })),
                    true,
                  )
                }
                className="focal-btn mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] px-5 text-xs font-semibold tracking-[0.1em] text-[var(--color-brand-rose)] uppercase hover:bg-[var(--color-brand-rose)] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Buy Again (Reorder All Items)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
