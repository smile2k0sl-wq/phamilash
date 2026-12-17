import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Bell, Image as ImageIcon, Minus, Plus, X } from 'lucide-react';
import {
  calculateSavePercent,
  formatMoneyFromUsdCents,
} from '../../lib/utils/currency';
import {
  evaluateVariantMatrix,
  getInitialVariantSelection,
  selectVariantAttribute,
  type VariantSelection,
} from '../../lib/utils/variant-matrix';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

export default function QuickViewModal() {
  const { quickViewProduct, market } = useStorefront();
  const [selection, setSelection] = useState<VariantSelection>({
    dimension: null,
    curl: null,
    length: null,
  });
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!quickViewProduct) return;
    setSelection(getInitialVariantSelection(quickViewProduct.variants).selection);
    setQuantity(1);
  }, [quickViewProduct]);

  const matrix = useMemo(() => {
    if (!quickViewProduct) return null;
    return evaluateVariantMatrix(quickViewProduct.variants, selection);
  }, [quickViewProduct, selection]);

  if (!quickViewProduct || !matrix) return null;

  const activeVariant = matrix.matchedVariant ?? quickViewProduct.variants[0];
  const savePct = activeVariant
    ? calculateSavePercent(
        activeVariant.priceUsdCents,
        activeVariant.compareAtPriceCents,
      )
    : null;

  return (
    <Dialog.Root
      open={Boolean(quickViewProduct)}
      onOpenChange={(open) => {
        if (!open) storefrontStore.closeQuickView();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Dialog.Content
          data-testid="quick-view-modal"
          className="animate-modal-in fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[92vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-lg)] focus:outline-none thin-scrollbar"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--color-border)] bg-white/95 px-5 py-3.5 backdrop-blur-xs sm:px-6">
            <Dialog.Title className="text-xs font-semibold tracking-[0.16em] uppercase">
              Quick View
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close quick view"
              className="rounded-full p-1.5 text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)]"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-12">
            {/* Image Slot */}
            <div className="md:col-span-5">
              <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[var(--color-media-frame)] text-[var(--color-muted)]">
                {quickViewProduct.images[0] ? (
                  <img
                    src={quickViewProduct.images[0]}
                    alt={quickViewProduct.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <ImageIcon className="h-7 w-7 opacity-35" />
                    <span className="text-[10px] tracking-[0.14em] uppercase opacity-70">
                      Image Slot
                    </span>
                  </div>
                )}
                {savePct && (
                  <span className="absolute top-3 left-3 bg-[var(--color-sale)] px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] text-white uppercase">
                    Save {savePct}%
                  </span>
                )}
              </div>
            </div>

            {/* Details & Matrix */}
            <div className="space-y-4 md:col-span-7">
              <div>
                <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
                  PHAMILASH
                </div>
                <h3 className="mt-1 text-xl font-semibold tracking-[0.04em] text-[var(--color-ink)] uppercase">
                  {quickViewProduct.title}
                </h3>
                {activeVariant && (
                  <div className="mt-2 flex items-baseline gap-2.5">
                    <span
                      className={`text-lg font-semibold ${
                        savePct ? 'text-[var(--color-sale)]' : 'text-[var(--color-ink)]'
                      }`}
                    >
                      {formatMoneyFromUsdCents(
                        activeVariant.priceUsdCents,
                        market.currencyCode,
                      )}
                    </span>
                    {activeVariant.compareAtPriceCents && (
                      <span className="text-sm text-[var(--color-muted)] line-through">
                        {formatMoneyFromUsdCents(
                          activeVariant.compareAtPriceCents,
                          market.currencyCode,
                        )}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Dimension */}
              {matrix.dimensions.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.12em] uppercase">
                    Dimension:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {selection.dimension}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {matrix.dimensions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setSelection((curr) =>
                            selectVariantAttribute(
                              quickViewProduct.variants,
                              curr,
                              'dimension',
                              opt.value,
                            ),
                          )
                        }
                        className={`border px-3 py-1.5 text-xs font-medium transition ${
                          opt.selected
                            ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                            : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Curl */}
              {matrix.curls.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.12em] uppercase">
                    Curl:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {selection.curl}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {matrix.curls.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!opt.exists}
                        onClick={() =>
                          setSelection((curr) =>
                            selectVariantAttribute(
                              quickViewProduct.variants,
                              curr,
                              'curl',
                              opt.value,
                            ),
                          )
                        }
                        className={`border px-3 py-1.5 text-xs font-medium transition ${
                          !opt.exists
                            ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-muted)] line-through opacity-40'
                            : opt.selected
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Length */}
              {matrix.lengths.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.12em] uppercase">
                    Length:{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      {selection.length}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {matrix.lengths.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!opt.exists}
                        onClick={() =>
                          setSelection((curr) =>
                            selectVariantAttribute(
                              quickViewProduct.variants,
                              curr,
                              'length',
                              opt.value,
                            ),
                          )
                        }
                        className={`border px-2.5 py-1.5 text-xs font-medium transition ${
                          !opt.exists
                            ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-muted)] line-through opacity-40'
                            : opt.selected
                              ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                              : !opt.inStock
                                ? 'border-dashed border-[var(--color-danger)] text-[var(--color-danger)]'
                                : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity & CTA */}
              {activeVariant && (
                <div className="space-y-3 pt-2">
                  {matrix.isOutOfStock ? (
                    <button
                      type="button"
                      onClick={() => {
                        storefrontStore.closeQuickView();
                        storefrontStore.openNotifyMe({
                          variantId: activeVariant.id,
                          sku: activeVariant.sku,
                          productTitle: quickViewProduct.title,
                          optionLabel: activeVariant.optionLabel ?? activeVariant.sku,
                        });
                      }}
                      className="flex h-12 w-full items-center justify-center gap-2 border border-[var(--color-ink)] bg-white text-xs font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase transition hover:bg-[var(--color-ink)] hover:text-white"
                    >
                      <Bell className="h-4 w-4" />
                      Notify Me When Available
                    </button>
                  ) : (
                    <div className="flex gap-3">
                      <div className="inline-flex h-12 items-center overflow-hidden rounded-full border border-[var(--color-border-strong)]">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="flex h-full w-10 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-10 text-center text-xs font-semibold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                          className="flex h-full w-10 items-center justify-center hover:bg-[var(--color-surface-alt)]"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          storefrontStore.addItem(activeVariant.id, quantity, true)
                        }
                        className="focal-btn h-12 flex-1 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                      >
                        Add to Cart
                      </button>
                    </div>
                  )}

                  <a
                    href={`/products/${quickViewProduct.slug}?variant=${encodeURIComponent(activeVariant.sku)}`}
                    onClick={() => storefrontStore.closeQuickView()}
                    className="block text-center text-xs font-medium text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                  >
                    View full product details
                  </a>
                </div>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
