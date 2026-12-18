import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Image as ImageIcon,
  Layers,
  Package,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { FeatureFlags } from '../../lib/feature-flags';
import type {
  Category,
  Product,
  SiblingProductLink,
} from '../../lib/types';
import {
  COUNTRY_MARKETS,
  calculateFreeShippingProgress,
  calculateSavePercent,
  formatMoneyFromUsdCents,
  getCountryMarket,
} from '../../lib/utils/currency';
import {
  buildVariantUrl,
  evaluateVariantMatrix,
  getInitialVariantSelection,
  selectVariantAttribute,
} from '../../lib/utils/variant-matrix';

interface Props {
  products: Product[];
  categories: Category[];
  siblings: SiblingProductLink[];
  initialFlags: FeatureFlags;
}

export default function Milestone1CatalogPreview({
  products,
  categories,
  siblings,
  initialFlags,
}: Props) {
  const [countryIso2, setCountryIso2] = useState<string>('US');
  const activeMarket = useMemo(
    () => getCountryMarket(countryIso2),
    [countryIso2],
  );
  const currency = activeMarket.currencyCode;
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [flags, setFlags] = useState<FeatureFlags>(initialFlags);

  // Interactive Sibling + Variant Matrix sandbox using Premade Volume Fans group
  const [activeSiblingSlug, setActiveSiblingSlug] = useState<string>(
    'premade-volume-fans-short-stem-matte-black',
  );

  const activeProduct = useMemo(
    () =>
      products.find((p) => p.slug === activeSiblingSlug) ??
      products[0],
    [products, activeSiblingSlug],
  );

  const [selection, setSelection] = useState(() =>
    getInitialVariantSelection(activeProduct.variants).selection,
  );

  const handleSiblingChange = (slug: string) => {
    setActiveSiblingSlug(slug);
    const nextProduct = products.find((p) => p.slug === slug);
    if (nextProduct) {
      setSelection(getInitialVariantSelection(nextProduct.variants).selection);
    }
  };

  const matrix = useMemo(
    () => evaluateVariantMatrix(activeProduct.variants, selection),
    [activeProduct, selection],
  );

  const shippingPreview = useMemo(
    () => calculateFreeShippingProgress(8400, countryIso2),
    [countryIso2],
  );

  const visibleProducts = useMemo(() => {
    if (selectedCollection === 'all') return products;
    return products.filter((p) =>
      p.collectionSlugs.includes(selectedCollection),
    );
  }, [products, selectedCollection]);

  const toggleFlag = (key: keyof FeatureFlags) => {
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-12">
      {/* Top Status & Currency Switcher Bar */}
      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-medium tracking-[0.14em] text-[var(--color-ink)] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Phase 1 · Milestone 1 Foundation Live
            </span>
            <h1 className="mt-3 font-[var(--font-heading)] text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
              Phami Lash Global Storefront — Architecture &amp; Data Sandbox
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-muted)]">
              Clean Astro + Cloudflare Workers + Tailwind CSS v4 + React Islands + Drizzle D1
              schema with single-USD pricing, regional display currency conversion, Sibling
              Product Linking, and 3-axis Variant Matrix locking.
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 sm:min-w-[290px]">
            <label
              htmlFor="m1-currency"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase"
            >
              <Globe className="h-3.5 w-3.5" />
              Country / Currency ({COUNTRY_MARKETS.length} markets)
            </label>
            <select
              id="m1-currency"
              value={countryIso2}
              onChange={(e) => setCountryIso2(e.target.value)}
              className="rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-white px-3 py-2 text-sm font-medium text-[var(--color-ink)] focus:outline-none"
            >
              <optgroup label="Featured Markets">
                {COUNTRY_MARKETS.filter((m) => m.pinned).map((m) => (
                  <option key={m.iso2} value={m.iso2}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All Countries / Regions (A–Z)">
                {COUNTRY_MARKETS.filter((m) => !m.pinned).map((m) => (
                  <option key={m.iso2} value={m.iso2}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            </select>
            <p className="text-xs text-[var(--color-muted)]">
              Free Shipping ({shippingPreview.zone.name}):{' '}
              <strong className="text-[var(--color-ink)]">
                {formatMoneyFromUsdCents(
                  shippingPreview.zone.freeShippingThresholdUsdCents,
                  currency,
                )}
              </strong>{' '}
              · All orders processed in USD.
            </p>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-6 sm:grid-cols-4">
          <div className="rounded-[var(--radius-sm)] bg-[var(--color-bg)] p-3.5">
            <div className="text-xs uppercase tracking-[0.1em] text-[var(--color-muted)]">
              Mock Products
            </div>
            <div
              data-testid="catalog-count"
              className="mt-1 text-2xl font-semibold text-[var(--color-ink)]"
            >
              {products.length}
            </div>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-[var(--color-bg)] p-3.5">
            <div className="text-xs uppercase tracking-[0.1em] text-[var(--color-muted)]">
              Collections
            </div>
            <div className="mt-1 text-2xl font-semibold text-[var(--color-ink)]">
              {categories.length}
            </div>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-[var(--color-bg)] p-3.5">
            <div className="text-xs uppercase tracking-[0.1em] text-[var(--color-muted)]">
              Total SKUs
            </div>
            <div className="mt-1 text-2xl font-semibold text-[var(--color-ink)]">
              {products.reduce((sum, p) => sum + p.variants.length, 0)}
            </div>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-[var(--color-bg)] p-3.5">
            <div className="text-xs uppercase tracking-[0.1em] text-[var(--color-muted)]">
              Data Source
            </div>
            <div className="mt-1 text-lg font-semibold text-[var(--color-ink)]">
              MockRepository
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Sibling Product Linking + 3-Axis Variant Matrix Demo */}
      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
          <Layers className="h-4 w-4" />
          Core Logic Verification · Sibling Linking + Variant Matrix Locking
        </div>
        <h2 className="mt-2 font-[var(--font-heading)] text-2xl font-semibold text-[var(--color-ink)]">
          {activeProduct.title}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Test switching Fan Type / Color sibling products, selecting <strong>3D</strong> (locks
          unavailable <strong>DD</strong> curl), or selecting <strong>6D + D + 12mm</strong> (out
          of stock → switches CTA to <em>Notify Me When Available</em>).
        </p>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex aspect-square items-center justify-center overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-alt)]">
              {activeProduct.images[0] ? (
                <img
                  src={activeProduct.images[0]}
                  alt={activeProduct.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 px-6 text-center text-[var(--color-muted)]">
                  <ImageIcon className="h-8 w-8 opacity-40" />
                  <span className="text-xs font-medium tracking-[0.14em] uppercase">
                    Product Image Slot
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7">
            {/* Sibling Products */}
            <div>
              <div className="text-xs font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                Sibling Product Group (`sg-premade-volume-fans` · Fan Type × Color)
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {siblings.map((sib) => {
                  const isActive = sib.slug === activeProduct.slug;
                  return (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => handleSiblingChange(sib.slug)}
                      className={`inline-flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium transition ${
                        isActive
                          ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                          : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                      }`}
                    >
                      {sib.siblingColorHex && (
                        <span
                          className="h-3 w-3 rounded-full border border-white/60"
                          style={{ backgroundColor: sib.siblingColorHex }}
                        />
                      )}
                      {sib.siblingLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dimension */}
            <div>
              <div className="text-xs font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                Dimension: <span className="text-[var(--color-ink)]">{selection.dimension}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {matrix.dimensions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setSelection((curr) =>
                        selectVariantAttribute(
                          activeProduct.variants,
                          curr,
                          'dimension',
                          opt.value,
                        ),
                      )
                    }
                    className={`rounded-[var(--radius-sm)] border px-3.5 py-1.5 text-xs font-medium transition ${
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

            {/* Curl */}
            <div>
              <div className="text-xs font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                Curl: <span className="text-[var(--color-ink)]">{selection.curl}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {matrix.curls.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={!opt.exists}
                    onClick={() =>
                      setSelection((curr) =>
                        selectVariantAttribute(
                          activeProduct.variants,
                          curr,
                          'curl',
                          opt.value,
                        ),
                      )
                    }
                    className={`rounded-[var(--radius-sm)] border px-3.5 py-1.5 text-xs font-medium transition ${
                      !opt.exists
                        ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-muted)] line-through opacity-45'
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

            {/* Length */}
            <div>
              <div className="text-xs font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                Length: <span className="text-[var(--color-ink)]">{selection.length}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {matrix.lengths.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={!opt.exists}
                    onClick={() =>
                      setSelection((curr) =>
                        selectVariantAttribute(
                          activeProduct.variants,
                          curr,
                          'length',
                          opt.value,
                        ),
                      )
                    }
                    className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-xs font-medium transition ${
                      !opt.exists
                        ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-muted)] line-through opacity-45'
                        : opt.selected
                          ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                          : !opt.inStock
                            ? 'border-dashed border-[var(--color-danger)] bg-white text-[var(--color-danger)]'
                            : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                    }`}
                  >
                    {opt.value}
                    {opt.exists && !opt.inStock ? ' (OOS)' : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Variant Readout */}
            {matrix.matchedVariant && (
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[var(--color-muted)]">
                      SKU: {matrix.matchedVariant.sku}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold text-[var(--color-ink)]">
                        {formatMoneyFromUsdCents(
                          matrix.matchedVariant.priceUsdCents,
                          currency,
                        )}
                      </span>
                      {matrix.matchedVariant.compareAtPriceCents && (
                        <span className="text-sm text-[var(--color-muted)] line-through">
                          {formatMoneyFromUsdCents(
                            matrix.matchedVariant.compareAtPriceCents,
                            currency,
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      matrix.isOutOfStock
                        ? 'bg-red-50 text-[var(--color-danger)]'
                        : 'bg-emerald-50 text-[var(--color-success)]'
                    }`}
                  >
                    {matrix.isOutOfStock
                      ? 'Out of Stock'
                      : `In Stock (${matrix.matchedVariant.stockQuantity} units)`}
                  </span>
                </div>

                <div className="mt-3 text-xs font-mono text-[var(--color-muted)]">
                  Synced URL:{' '}
                  <span className="text-[var(--color-ink)]">
                    {buildVariantUrl(
                      `/products/${activeProduct.slug}`,
                      matrix.matchedVariant.sku,
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  className={`mt-4 w-full rounded-[var(--radius-sm)] px-5 py-3 text-xs font-semibold tracking-[0.16em] uppercase transition ${
                    matrix.isOutOfStock
                      ? 'border border-[var(--color-ink)] bg-white text-[var(--color-ink)]'
                      : 'bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-text)] hover:opacity-90'
                  }`}
                >
                  {matrix.isOutOfStock
                    ? `Notify Me When Available (${matrix.matchedVariant.sku})`
                    : 'Add to Cart'}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Flags Toggle Preview */}
      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
          <SlidersHorizontal className="h-4 w-4" />
          Feature Flags (`src/lib/feature-flags.ts`)
        </div>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          All reference features default to <strong>ON</strong> in Phase 1 Prototype so you can
          evaluate and decide which modules to keep or turn off in Phase 2.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(flags) as Array<keyof FeatureFlags>).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleFlag(key)}
              className={`flex items-center justify-between rounded-[var(--radius-sm)] border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                flags[key]
                  ? 'border-[var(--color-ink)] bg-[var(--color-bg)] text-[var(--color-ink)]'
                  : 'border-[var(--color-border)] bg-white text-[var(--color-muted)]'
              }`}
            >
              <span className="truncate font-mono">{key}</span>
              <span
                className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  flags[key]
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'bg-[var(--color-border)] text-[var(--color-muted)]'
                }`}
              >
                {flags[key] ? 'ON' : 'OFF'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Catalog Grid Preview (19 Mock Products) */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
              <Package className="h-4 w-4" />
              Mock Catalog Preview ({visibleProducts.length} items)
            </div>
            <h2 className="mt-1 font-[var(--font-heading)] text-2xl font-semibold text-[var(--color-ink)]">
              Smart Product Cards — Single-Variant vs. Multi-Variant
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.slice(0, 8).map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCollection(cat.slug)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  selectedCollection === cat.slug
                    ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                    : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visibleProducts.map((product) => {
            const minPrice = Math.min(
              ...product.variants.map((v) => v.priceUsdCents),
            );
            const firstCompare = product.variants[0]?.compareAtPriceCents ?? null;
            const savePct = calculateSavePercent(minPrice, firstCompare);
            const isMultiVariant = product.variants.length > 1;

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-white transition hover:shadow-[var(--shadow-md)]"
              >
                <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-[var(--color-surface-alt)]">
                  {product.images[0] ? (
                    <>
                      <img
                        src={product.images[0]}
                        alt={product.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:opacity-0"
                      />
                      {product.images[1] && (
                        <img
                          src={product.images[1]}
                          alt={`${product.title} alternate view`}
                          className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-500 group-hover:opacity-100"
                        />
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[var(--color-muted)]">
                      <ImageIcon className="h-6 w-6 opacity-35" />
                      <span className="text-[10px] tracking-[0.14em] uppercase opacity-70">
                        Image Slot
                      </span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    {savePct && (
                      <span className="inline-flex items-center gap-1 bg-[var(--color-sale)] px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-white uppercase">
                        <Tag className="h-3 w-3" />
                        Save {savePct}%
                      </span>
                    )}
                    {product.siblingGroupId && (
                      <span className="bg-[var(--color-ink)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-white uppercase">
                        Sibling Group
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="text-[11px] tracking-[0.1em] text-[var(--color-muted)] uppercase">
                    {product.categorySlug.replaceAll('-', ' ')}
                  </div>
                  <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-[var(--color-ink)]">
                    {product.title}
                  </h3>
                  <div className="mt-1 text-xs text-[var(--color-muted)]">
                    {isMultiVariant
                      ? `${product.variants.length} options available`
                      : 'Single variant · 1-tap add'}
                  </div>

                  <div className="mt-auto pt-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-[var(--color-ink)]">
                        {isMultiVariant ? 'From ' : ''}
                        {formatMoneyFromUsdCents(minPrice, currency)}
                      </span>
                      {firstCompare && (
                        <span className="text-xs text-[var(--color-muted)] line-through">
                          {formatMoneyFromUsdCents(firstCompare, currency)}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-ink)] py-2 text-center text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
                      {isMultiVariant ? 'Quick View' : '+ Add to Cart'}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Milestone Roadmap Banner */}
      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-ink)] p-6 text-white">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div>
            <h3 className="text-base font-semibold">
              Milestone 1 Complete — Ready for Milestone 2 (Full lostartistrylash.com Homepage &amp; Cart Drawer)
            </h3>
            <p className="mt-1 text-sm text-white/75">
              Next up after your approval: Main Header + Multi-Column Mega Menu + 3-Group
              Predictive Search, Slide-out Cart Drawer, Footer, and all 13 Homepage sections.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
