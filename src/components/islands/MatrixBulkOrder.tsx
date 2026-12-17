import { useMemo, useState } from 'react';
import { Bell, Minus, Plus, ShoppingBag, Tag } from 'lucide-react';
import type { Product, ProductVariant } from '../../lib/types';
import {
  formatMoneyFromUsdCents,
  getTieredDiscountForQuantity,
} from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface Props {
  product: Product;
  stockMap: Record<string, number>;
}

export default function MatrixBulkOrder({ product, stockMap }: Props) {
  const { market } = useStorefront();
  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.isActive),
    [product.variants],
  );

  const dimensions = useMemo(
    () =>
      Array.from(
        new Set(
          activeVariants.map((v) => v.dimension).filter((d): d is string => Boolean(d)),
        ),
      ),
    [activeVariants],
  );
  const curls = useMemo(
    () =>
      Array.from(
        new Set(
          activeVariants.map((v) => v.curl).filter((c): c is string => Boolean(c)),
        ),
      ),
    [activeVariants],
  );
  const lengths = useMemo(
    () =>
      Array.from(
        new Set(
          activeVariants.map((v) => v.length).filter((l): l is string => Boolean(l)),
        ),
      ),
    [activeVariants],
  );

  const [activeDimension, setActiveDimension] = useState<string | null>(
    dimensions[0] ?? null,
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const variantLookup = useMemo(() => {
    const map = new Map<string, ProductVariant>();
    for (const v of activeVariants) {
      map.set(`${v.dimension ?? ''}::${v.curl ?? ''}::${v.length ?? ''}`, v);
    }
    return map;
  }, [activeVariants]);

  const setQty = (variantId: string, nextQty: number, maxStock: number) => {
    const clamped = Math.max(0, Math.min(maxStock, Math.min(99, nextQty)));
    setQuantities((prev) => {
      if (clamped === 0) {
        const copy = { ...prev };
        delete copy[variantId];
        return copy;
      }
      return { ...prev, [variantId]: clamped };
    });
  };

  const summary = useMemo(() => {
    let totalCount = 0;
    let subtotalCents = 0;
    const entries: Array<{ variantId: string; quantity: number }> = [];

    for (const [variantId, qty] of Object.entries(quantities)) {
      if (qty <= 0) continue;
      const v = activeVariants.find((item) => item.id === variantId);
      if (!v) continue;
      totalCount += qty;
      subtotalCents += v.priceUsdCents * qty;
      entries.push({ variantId, quantity: qty });
    }

    const tiered = getTieredDiscountForQuantity(totalCount);
    const discountCents = Math.round(
      (subtotalCents * tiered.discountPercent) / 100,
    );

    return {
      totalCount,
      subtotalCents,
      discountCents,
      finalCents: subtotalCents - discountCents,
      tiered,
      entries,
    };
  }, [quantities, activeVariants]);

  const handleBulkAdd = () => {
    if (summary.entries.length === 0) return;
    storefrontStore.addManyItems(summary.entries, true);
    setQuantities({});
  };

  return (
    <div data-testid="matrix-bulk-order" className="space-y-4">
      <div className="border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3 text-xs text-[var(--color-muted)]">
        <strong className="font-semibold text-[var(--color-ink)]">
          Quick Salon Matrix Order:
        </strong>{' '}
        Add multiple curls and lengths at once. Automatically unlocks{' '}
        <strong className="text-[var(--color-ink)]">Buy 3+ Save 5%</strong>,{' '}
        <strong className="text-[var(--color-ink)]">Buy 6+ Save 10%</strong>, and{' '}
        <strong className="text-[var(--color-ink)]">12+ Save 15%</strong>.
      </div>

      {/* Dimension Selector Pills */}
      {dimensions.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase">
            Select Dimension to Populate Grid
          </div>
          <div className="flex flex-wrap gap-1.5">
            {dimensions.map((dim) => (
              <button
                key={dim}
                type="button"
                onClick={() => setActiveDimension(dim)}
                className={`border px-3 py-1.5 text-xs font-medium transition ${
                  activeDimension === dim
                    ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                    : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                }`}
              >
                {dim}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Matrix Table: Lengths (rows) x Curls (columns) */}
      <div className="overflow-x-auto border border-[var(--color-border)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-alt)]">
              <th className="px-3 py-2.5 text-[11px] font-semibold tracking-[0.1em] uppercase">
                Length
              </th>
              {curls.map((curl) => (
                <th
                  key={curl}
                  className="px-2 py-2.5 text-center text-[11px] font-semibold tracking-[0.1em] uppercase"
                >
                  {curl} Curl
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {lengths.map((length) => (
              <tr key={length} className="bg-white">
                <td className="px-3 py-2 font-medium whitespace-nowrap text-[var(--color-ink)]">
                  {length}
                </td>
                {curls.map((curl) => {
                  const variant = variantLookup.get(
                    `${activeDimension ?? ''}::${curl}::${length}`,
                  );
                  if (!variant) {
                    return (
                      <td
                        key={curl}
                        className="px-2 py-2 text-center text-[11px] text-[var(--color-border-strong)]"
                      >
                        —
                      </td>
                    );
                  }

                  const liveStock = stockMap[variant.id] ?? variant.stockQuantity;
                  if (liveStock <= 0) {
                    return (
                      <td key={curl} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          title={`Notify me when ${variant.sku} restocks`}
                          onClick={() =>
                            storefrontStore.openNotifyMe({
                              variantId: variant.id,
                              sku: variant.sku,
                              productTitle: product.title,
                              optionLabel: variant.optionLabel ?? variant.sku,
                            })
                          }
                          className="inline-flex items-center gap-1 border border-dashed border-[var(--color-danger)] px-2 py-1 text-[10px] font-medium text-[var(--color-danger)] hover:bg-red-50"
                        >
                          <Bell className="h-3 w-3" />
                          Notify
                        </button>
                      </td>
                    );
                  }

                  const qty = quantities[variant.id] ?? 0;
                  return (
                    <td key={curl} className="px-2 py-2 text-center">
                      <div className="mx-auto inline-flex items-center border border-[var(--color-border-strong)] bg-white">
                        <button
                          type="button"
                          aria-label={`Decrease ${variant.sku}`}
                          onClick={() => setQty(variant.id, qty - 1, liveStock)}
                          className="flex h-7 w-6 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${variant.sku}`}
                          onClick={() => setQty(variant.id, qty + 1, liveStock)}
                          className="flex h-7 w-6 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live Bulk Summary & One-Click Add */}
      <div className="border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-semibold text-[var(--color-ink)]">
              {summary.totalCount} {summary.totalCount === 1 ? 'tray' : 'trays'} selected
            </span>
            {summary.tiered.activeRule && (
              <span className="ml-2 inline-flex items-center gap-1 bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900 uppercase">
                <Tag className="h-3 w-3" />
                {summary.tiered.activeRule.label}
              </span>
            )}
          </div>
          <div className="text-right">
            <span className="text-sm font-semibold text-[var(--color-ink)]">
              {formatMoneyFromUsdCents(summary.finalCents, market.currencyCode)}
            </span>
            {summary.discountCents > 0 && (
              <span className="ml-2 text-xs text-[var(--color-muted)] line-through">
                {formatMoneyFromUsdCents(summary.subtotalCents, market.currencyCode)}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={summary.totalCount === 0}
          onClick={handleBulkAdd}
          data-testid="matrix-bulk-add-btn"
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>
            {summary.totalCount > 0
              ? `Add ${summary.totalCount} Trays to Cart`
              : 'Select Quantities Above'}
          </span>
        </button>
      </div>
    </div>
  );
}
