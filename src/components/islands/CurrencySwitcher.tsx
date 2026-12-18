import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import { COUNTRY_MARKETS } from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface Props {
  placement?: 'header' | 'footer' | 'mobile';
}

export default function CurrencySwitcher({ placement = 'header' }: Props) {
  const { market } = useStorefront();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // Only auto-focus search input on fine-pointer desktop (prevents iOS keyboard auto-open/scroll jump)
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      inputRef.current?.focus({ preventScroll: true });
    }

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const filteredMarkets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_MARKETS;
    return COUNTRY_MARKETS.filter(
      (m) =>
        m.country.toLowerCase().includes(q) ||
        m.currencyCode.toLowerCase().includes(q) ||
        m.label.toLowerCase().includes(q),
    );
  }, [query]);

  const pinnedMarkets = useMemo(
    () => filteredMarkets.filter((m) => m.pinned),
    [filteredMarkets],
  );
  const otherMarkets = useMemo(
    () => filteredMarkets.filter((m) => !m.pinned),
    [filteredMarkets],
  );

  const handleSelect = (iso2: string) => {
    storefrontStore.setCountry(iso2);
    setOpen(false);
    setQuery('');
  };

  const isUpward = placement === 'footer';
  const isLight = placement === 'mobile';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Select country and display currency"
        data-testid={`currency-trigger-${placement}`}
        className={`inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.04em] transition ${
          isLight
            ? 'w-full justify-between border border-[var(--color-border-strong)] bg-white px-3 py-2.5 text-[var(--color-ink)]'
            : placement === 'footer'
              ? 'border border-[var(--color-chrome-border)] bg-transparent px-3 py-2 text-white hover:border-white'
              : 'px-2 py-1.5 text-white/90 hover:text-white'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Globe className="h-3.5 w-3.5 shrink-0 opacity-80" />
          <span className="max-w-[180px] truncate">{market.label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Country and currency selector"
          className={`z-50 w-72 overflow-hidden rounded-2xl border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-md)] ${
            isUpward
              ? 'absolute bottom-full left-0 mb-2'
              : placement === 'mobile'
                ? 'absolute bottom-full left-0 right-0 mb-1 w-full'
                : 'absolute top-full right-0 mt-2'
          }`}
        >
          <div className="border-b border-[var(--color-border)] p-2.5">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--color-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 200+ countries..."
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] py-2 pr-3 pl-8 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-brand-rose)] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto py-1">
            {pinnedMarkets.length > 0 && (
              <div className="border-b border-[var(--color-border)] pb-1">
                {pinnedMarkets.map((m) => (
                  <button
                    key={m.iso2}
                    type="button"
                    onClick={() => handleSelect(m.iso2)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-[var(--color-surface-alt)] ${
                      m.iso2 === market.iso2 ? 'font-semibold text-[var(--color-ink)]' : 'font-normal text-[var(--color-ink)]'
                    }`}
                  >
                    <span>{m.label}</span>
                    {m.iso2 === market.iso2 && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}

            {otherMarkets.length === 0 && pinnedMarkets.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[var(--color-muted)]">
                No matching countries found.
              </div>
            ) : (
              otherMarkets.map((m) => (
                <button
                  key={m.iso2}
                  type="button"
                  onClick={() => handleSelect(m.iso2)}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-[var(--color-surface-alt)] ${
                    m.iso2 === market.iso2 ? 'font-semibold text-[var(--color-ink)]' : 'font-light text-[var(--color-ink)]'
                  }`}
                >
                  <span>{m.label}</span>
                  {m.iso2 === market.iso2 && <Check className="h-3.5 w-3.5" />}
                </button>
              ))
            )}
          </div>

          <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-2 text-[11px] text-[var(--color-muted)]">
            Display estimate only. All orders are processed in USD.
          </div>
        </div>
      )}
    </div>
  );
}
