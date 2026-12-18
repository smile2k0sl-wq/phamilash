import { useState } from 'react';
import { Check, Heart, Image as ImageIcon, Plus } from 'lucide-react';
import type { Product } from '../../lib/types';
import {
  calculateSavePercent,
  formatMoneyFromUsdCents,
} from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface Props {
  product: Product;
  siblingCount?: number;
}

export default function SmartProductCard({ product, siblingCount }: Props) {
  const { market, favorites } = useStorefront();
  const [justAdded, setJustAdded] = useState(false);
  const activeVariants = product.variants.filter((v) => v.isActive);
  const firstVariant = activeVariants[0];
  const isSingleVariant = activeVariants.length <= 1;
  const isSaved = favorites.some((f) => f.slug === product.slug);

  const minPriceCents = activeVariants.length
    ? Math.min(...activeVariants.map((v) => v.priceUsdCents))
    : 0;
  const maxPriceCents = activeVariants.length
    ? Math.max(...activeVariants.map((v) => v.priceUsdCents))
    : 0;
  const compareAtCents = firstVariant?.compareAtPriceCents ?? null;
  const savePct = calculateSavePercent(minPriceCents, compareAtCents);
  const hasStock = activeVariants.some((v) => v.stockQuantity > 0);

  return (
    <article
      data-testid={`product-card-${product.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white shadow-[var(--shadow-sm)] transition duration-300 hover:-translate-y-1 hover:border-[var(--color-brand-accent)]/75 hover:shadow-[var(--shadow-md)]"
    >
      {/* Edge-to-Edge 1:1 Image Frame with Soft Bottom Curve matching Outer Card */}
      <div className="relative aspect-square overflow-hidden rounded-b-2xl bg-[var(--color-media-frame)]">
        <a
          href={`/products/${product.slug}`}
          draggable={false}
          className="flex h-full w-full items-center justify-center"
        >
          {product.images[0] ? (
            <>
              <img
                src={product.images[0]}
                alt={product.title}
                loading="lazy"
                draggable={false}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] group-hover:opacity-0"
              />
              {product.images[1] && (
                <img
                  src={product.images[1]}
                  alt={`${product.title} alternate view`}
                  loading="lazy"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5 px-4 text-center text-[var(--color-muted)] transition duration-300 group-hover:scale-[1.04]">
              <ImageIcon className="h-6 w-6 opacity-35" />
              <span className="text-[10px] tracking-[0.14em] uppercase opacity-70">
                Product Image Slot
              </span>
            </div>
          )}
        </a>

        {/* Top-Left Pill Badges */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-1">
          {savePct && (
            <span className="rounded-full bg-[var(--color-sale)] px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-white uppercase shadow-xs">
              SAVE {savePct}%
            </span>
          )}
          {!hasStock && (
            <span className="rounded-full bg-[var(--color-sold-out)] px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase">
              SOLD OUT
            </span>
          )}
          {!savePct && product.badges[0] && (
            <span className="rounded-full bg-[var(--color-ink)]/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-white uppercase">
              {product.badges[0]}
            </span>
          )}
        </div>

        {/* Top-Right Studio Favorite / Rebuy Heart */}
        {firstVariant && (
          <button
            type="button"
            aria-label={isSaved ? 'Remove from saved trays' : 'Save tray for quick reorder'}
            title={isSaved ? 'Saved in Studio Favorites' : 'Save for quick reorder'}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              storefrontStore.toggleFavorite({
                slug: product.slug,
                title: product.title,
                priceUsdCents: minPriceCents,
                defaultVariantId: firstVariant.id,
                image: product.images[0],
              });
            }}
            className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border shadow-xs backdrop-blur-xs transition ${
              isSaved
                ? 'border-[var(--color-brand-rose)] bg-[var(--color-brand-rose)] text-white'
                : 'border-white/70 bg-white/85 text-[var(--color-ink)] hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      {/* Centered Editorial Info Stack */}
      <div className="flex flex-1 flex-col px-3.5 pt-3.5 pb-3.5 text-center">
        <a
          href={`/products/${product.slug}`}
          className="line-clamp-2 text-[13px] font-medium leading-snug text-[var(--color-ink)] transition hover:opacity-70"
        >
          {product.title}
        </a>

        {/* Pricing */}
        <div className="mt-1.5 flex flex-wrap items-baseline justify-center gap-2 text-[13px]">
          <span
            className={`font-semibold ${
              savePct ? 'text-[var(--color-sale)]' : 'text-[var(--color-ink)]'
            }`}
          >
            {maxPriceCents > minPriceCents || !isSingleVariant ? 'From ' : ''}
            {formatMoneyFromUsdCents(minPriceCents, market.currencyCode)}
          </span>
          {compareAtCents && (
            <span className="text-xs font-light text-[var(--color-muted)] line-through">
              {formatMoneyFromUsdCents(compareAtCents, market.currencyCode)}
            </span>
          )}
        </div>

        {/* Variant / Sibling Count Sub-text */}
        <div className="mt-1 min-h-[16px] text-[11px] font-light text-[var(--color-muted)]">
          {siblingCount && siblingCount > 1
            ? `${siblingCount} styles / colors available`
            : !isSingleVariant
              ? `${activeVariants.length} options available`
              : '\u00A0'}
        </div>

        {/* Smart CTA: 1-Variant = + Add to cart | Multi-Variant = Quick view */}
        <div className="mt-auto pt-3">
          {isSingleVariant && firstVariant ? (
            <button
              type="button"
              disabled={!hasStock}
              onClick={() => {
                storefrontStore.addItem(firstVariant.id, 1, true);
                setJustAdded(true);
                setTimeout(() => setJustAdded(false), 1200);
              }}
              className={`focal-btn flex h-10 w-full items-center justify-center gap-1.5 rounded-full border text-[11px] font-semibold tracking-[0.12em] text-white uppercase disabled:cursor-not-allowed disabled:opacity-40 ${
                justAdded
                  ? 'border-[var(--color-success)] bg-[var(--color-success)]'
                  : 'border-[var(--color-btn-primary-bg)] bg-[var(--color-btn-primary-bg)] hover:bg-[var(--color-brand-rose-hover)]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add to cart</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => storefrontStore.openQuickView(product)}
              className="focal-btn flex h-10 w-full items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] text-[11px] font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase hover:border-[var(--color-btn-primary-bg)] hover:bg-[var(--color-btn-primary-bg)] hover:text-white"
            >
              Quick view
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
