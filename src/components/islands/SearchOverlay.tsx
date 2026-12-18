import { useEffect, useRef, useState } from 'react';
import { ArrowRight, FileText, FolderOpen, Image as ImageIcon, Search, X } from 'lucide-react';
import type { BlogArticleSummary, Category, Product } from '../../lib/types';
import { formatMoneyFromUsdCents } from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface SearchResponsePayload {
  query: string;
  products: Product[];
  totalProducts: number;
  collections: Category[];
  articles: BlogArticleSummary[];
}

export default function SearchOverlay() {
  const { isSearchOpen, market } = useStorefront();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResponsePayload | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isSearchOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') storefrontStore.closeSearch();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        if (res.ok) {
          const data = (await res.json()) as SearchResponsePayload;
          setResults(data);
        }
      } catch {
        // aborted
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isSearchOpen]);

  if (!isSearchOpen) return null;

  const hasQuery = query.trim().length > 0;
  const hasAnyResults =
    results &&
    (results.products.length > 0 ||
      results.collections.length > 0 ||
      results.articles.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget) storefrontStore.closeSearch();
      }}
    >
      <div className="animate-focal-mega w-full rounded-b-3xl border-b border-[var(--color-border)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-lg)]">
        <div className="w-full px-4 py-5 sm:px-6 lg:px-10 xl:px-12">
          <form
            action="/search"
            method="get"
            className="flex items-center gap-3 border-b border-[var(--color-brand-rose)]/40 pb-3"
          >
            <Search className="h-5 w-5 shrink-0 text-[var(--color-brand-rose)]" />
            <input
              ref={inputRef}
              data-testid="search-overlay-input"
              name="q"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search premade fans, curls (C, CC, D), tweezers, lash guides... (Press Esc to close)"
              aria-label="Search store"
              className="w-full bg-transparent text-base font-light text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
            />
            {hasQuery && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-xs tracking-[0.1em] text-[var(--color-muted)] uppercase hover:text-[var(--color-ink)]"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => storefrontStore.closeSearch()}
              aria-label="Close search"
              className="p-1 text-[var(--color-ink)] hover:opacity-70"
            >
              <X className="h-5 w-5" />
            </button>
          </form>

          {/* Suggested Quick Queries when empty */}
          {!hasQuery && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold tracking-[0.1em] text-[var(--color-muted)] uppercase">
                Popular:
              </span>
              {['Premade', 'Short Stem', 'Dark Brown', 'Anime', 'Tweezer', 'Starter Kit'].map(
                (term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-full border border-[var(--color-border)] px-3.5 py-1 text-xs font-normal text-[var(--color-ink)] transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
                  >
                    {term}
                  </button>
                ),
              )}
            </div>
          )}

          {/* Live 3-Group Predictive Search Results */}
          {hasQuery && (
            <div className="mt-6 max-h-[68dvh] overflow-y-auto overscroll-contain">
              {loading && !results ? (
                <div className="py-8 text-center text-xs tracking-[0.12em] text-[var(--color-muted)] uppercase">
                  Searching catalog...
                </div>
              ) : !hasAnyResults ? (
                <div className="py-8 text-center text-sm text-[var(--color-muted)]">
                  No results found for &ldquo;{query}&rdquo;. Try searching &ldquo;premade&rdquo;,
                  &ldquo;tweezer&rdquo;, or &ldquo;classic&rdquo;.
                </div>
              ) : (
                <div className="grid gap-8 lg:grid-cols-12">
                  {/* Group 1: Products */}
                  <div className="lg:col-span-7">
                    <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2 text-xs font-semibold tracking-[0.14em] uppercase">
                      <span>Products ({results.totalProducts})</span>
                    </div>
                    {results.products.length === 0 ? (
                      <p className="py-4 text-xs text-[var(--color-muted)]">
                        No matching products.
                      </p>
                    ) : (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {results.products.map((product) => {
                          const minCents = Math.min(
                            ...product.variants.map((v) => v.priceUsdCents),
                          );
                          return (
                            <a
                              key={product.id}
                              href={`/products/${product.slug}`}
                              onClick={() => storefrontStore.closeSearch()}
                              className="group flex items-center gap-3 rounded-xl border border-transparent p-2 transition hover:border-[var(--color-border)] hover:bg-[var(--color-surface-alt)]"
                            >
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--color-surface-alt)] text-[var(--color-muted)]">
                                {product.images[0] ? (
                                  <img
                                    src={product.images[0]}
                                    alt={product.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <ImageIcon className="h-4 w-4 opacity-40" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="line-clamp-2 text-xs font-medium text-[var(--color-ink)] group-hover:underline">
                                  {product.title}
                                </div>
                                <div className="mt-1 text-xs font-semibold text-[var(--color-ink)]">
                                  {product.variants.length > 1 ? 'From ' : ''}
                                  {formatMoneyFromUsdCents(minCents, market.currencyCode)}
                                </div>
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Group 2: Collections & Group 3: Articles */}
                  <div className="space-y-6 lg:col-span-5">
                    <div>
                      <div className="flex items-center gap-1.5 border-b border-[var(--color-border)] pb-2 text-xs font-semibold tracking-[0.14em] uppercase">
                        <FolderOpen className="h-3.5 w-3.5" />
                        Collections ({results.collections.length})
                      </div>
                      {results.collections.length === 0 ? (
                        <p className="py-3 text-xs text-[var(--color-muted)]">
                          No matching collections.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {results.collections.map((col) => (
                            <li key={col.id}>
                              <a
                                href={`/collections/${col.slug}`}
                                onClick={() => storefrontStore.closeSearch()}
                                className="flex items-center justify-between py-1 text-xs font-medium text-[var(--color-ink)] hover:underline"
                              >
                                <span>{col.name}</span>
                                <ArrowRight className="phm-arrow h-3.5 w-3.5 opacity-60" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 border-b border-[var(--color-border)] pb-2 text-xs font-semibold tracking-[0.14em] uppercase">
                        <FileText className="h-3.5 w-3.5" />
                        Articles ({results.articles.length})
                      </div>
                      {results.articles.length === 0 ? (
                        <p className="py-3 text-xs text-[var(--color-muted)]">
                          No matching articles.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {results.articles.map((art) => (
                            <li key={art.slug}>
                              <a
                                href={`/blogs/news/${art.slug}`}
                                onClick={() => storefrontStore.closeSearch()}
                                className="block text-xs font-medium text-[var(--color-ink)] hover:underline"
                              >
                                {art.title}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 flex justify-center border-t border-[var(--color-border)] pt-4">
                <a
                  href={`/search?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => storefrontStore.closeSearch()}
                  className="focal-btn inline-flex items-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] px-6 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase transition hover:bg-[var(--color-brand-rose-hover)]"
                >
                  View all results for &ldquo;{query.trim()}&rdquo;
                  <ArrowRight className="phm-arrow h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
