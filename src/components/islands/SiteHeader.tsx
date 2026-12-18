import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Accordion from '@radix-ui/react-accordion';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import type { FeatureFlags } from '../../lib/feature-flags';
import {
  DEFAULT_BRAND_THEME,
  type BrandThemeSetting,
} from '../../lib/site-settings';
import type { ShippingZoneConfig, ShippingZoneId } from '../../lib/types';
import {
  CROSS_BRAND_LINKS,
  LASHES_MEGA_MENU_COLUMNS,
  TOP_NAV_ITEMS,
} from '../../lib/data/navigation';
import {
  formatMoneyFromUsdCents,
  getShippingZoneForCountry,
} from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';
import CurrencySwitcher from './CurrencySwitcher';
import SearchOverlay from './SearchOverlay';

interface Props {
  flags: FeatureFlags;
  brand?: BrandThemeSetting;
  shippingZones?: Record<ShippingZoneId, ShippingZoneConfig>;
}

export default function SiteHeader({
  flags,
  brand = DEFAULT_BRAND_THEME,
  shippingZones,
}: Props) {
  const { market, totalCartCount, favorites } = useStorefront();
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);

  // Global keyboard shortcuts: Ctrl+K / Cmd+K / '/' (Search), Shift+C (Cart), Esc (Close)
  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.userAgent));
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingField =
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable);

      // Ctrl+K or Cmd+K works anywhere (even inside inputs)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        storefrontStore.openSearch();
        return;
      }

      if (isTypingField) return;

      // '/' opens quick search
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        storefrontStore.openSearch();
        return;
      }

      // Shift+C opens Cart Drawer
      if (e.shiftKey && e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        storefrontStore.openCart();
        return;
      }

      // Shift+S opens Support / Contact page
      if (e.shiftKey && e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        window.location.href = '/';
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleNavItems = TOP_NAV_ITEMS.filter(
    (item) => !item.flag || flags[item.flag],
  );

  const defaultZone = getShippingZoneForCountry(market.iso2);
  const shippingZone = shippingZones?.[defaultZone.id] ?? defaultZone;
  const freeShipLabel = formatMoneyFromUsdCents(
    shippingZone.freeShippingThresholdUsdCents,
    market.currencyCode,
  );

  return (
    <>
      {/* SECTION 1a: Top Cross-Brand Bar (Feature Flagged) */}
      {flags.enableCrossBrandBar && (
        <div
          data-testid="cross-brand-bar"
          className="border-b border-[var(--color-crossbar-border)] bg-[var(--color-crossbar-bg)] text-[var(--color-crossbar-text)]"
        >
          <div className="flex h-10 w-full items-center justify-center gap-3 overflow-x-auto px-4 text-[11px] whitespace-nowrap sm:px-6 lg:px-10">
            <span className="font-normal text-black/70">Shop our brands:</span>
            {CROSS_BRAND_LINKS.map((brand, idx) => (
              <span key={brand.label} className="inline-flex items-center gap-3">
                {idx > 0 && <span className="opacity-40">|</span>}
                <a
                  href={brand.href}
                  className="font-semibold tracking-[0.12em] text-black uppercase transition hover:opacity-70"
                >
                  {brand.label}
                </a>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1b: Announcement Bar (#000000) */}
      <div
        data-testid="announcement-bar"
        className="bg-[var(--color-announcement-bg)] px-4 py-2 text-center text-[11px] font-medium tracking-[0.12em] text-[var(--color-announcement-text)] uppercase"
      >
        Free shipping to {shippingZone.name} on orders {freeShipLabel}+ · {brand.announcementPrefix}
      </div>

      {/* SECTION 2: Sleek Frosted Sticky Header & Soft-Curved Multi-Column Mega Menu */}
      <header
        className="sticky top-0 z-40 border-b border-white/10 bg-[var(--color-chrome-bg)]/95 text-[var(--color-chrome-text)] shadow-[0_10px_30px_rgba(34,32,31,0.14)] backdrop-blur-md"
        onMouseLeave={() => setMegaOpen(false)}
      >
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
          {/* Top Utility Row */}
          <div className="grid h-16 grid-cols-3 items-center">
            {/* Left: Mobile Menu Trigger + Desktop Pill Search Bar */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex items-center gap-2 rounded-full p-2 text-white transition hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-5 w-5" />
                <span className="hidden text-xs font-semibold tracking-[0.1em] uppercase sm:inline">
                  Menu
                </span>
              </button>
              <button
                type="button"
                onClick={() => storefrontStore.openSearch()}
                aria-label="Search store"
                className="rounded-full p-2 text-white transition hover:bg-white/10 lg:hidden"
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => storefrontStore.openSearch()}
                aria-label="Open predictive search (Ctrl+K or /)"
                data-testid="header-search-btn"
                className="hidden h-9 items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 text-xs font-light text-white/75 transition hover:border-white/35 hover:bg-white/[0.12] hover:text-white lg:inline-flex"
              >
                <Search className="h-3.5 w-3.5 text-[var(--color-brand-pastel)]" />
                <span>Search fans, curls, tweezers...</span>
                <kbd className="ml-1 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-medium text-white/80">
                  {isMac ? '⌘K' : 'Ctrl K'}
                </kbd>
              </button>
            </div>

            {/* Center: Official Brand SVG Logo (Blush #E4A3B5 on Espresso #22201F) */}
            <div className="flex justify-center">
              <a
                href="/"
                aria-label={`${brand.brandName} Home`}
                className="group inline-flex items-center py-1"
              >
                <img
                  src="/brand/phami-lash-refined-blush-registered.svg"
                  alt={brand.brandName}
                  className="h-9 w-auto object-contain transition duration-300 group-hover:scale-[1.03] group-hover:opacity-95 sm:h-11"
                />
                <span className="sr-only">{brand.brandName}</span>
              </a>
            </div>

            {/* Right: Country/Currency + Account + Cart */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-3">
              <div className="hidden lg:block">
                <CurrencySwitcher placement="header" />
              </div>

              <a
                href="/account#saved"
                aria-label="Saved Studio Trays"
                title="Saved Studio Trays"
                className="relative hidden rounded-full p-2 text-white/90 transition hover:bg-white/10 hover:text-white md:inline-flex"
              >
                <Heart className="h-[18px] w-[18px]" />
                {favorites.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-brand-accent)] px-1 text-[9px] font-bold text-[#22201f]">
                    {favorites.length}
                  </span>
                )}
              </a>

              <a
                href="/account"
                aria-label="Account & Order History"
                className="hidden rounded-full p-2 text-white/90 transition hover:bg-white/10 hover:text-white sm:inline-flex"
              >
                <User className="h-[18px] w-[18px]" />
              </a>

              <button
                type="button"
                onClick={() => storefrontStore.openCart()}
                aria-label="Open shopping cart"
                data-testid="header-cart-btn"
                className="relative inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-white transition hover:border-[var(--color-brand-accent)] hover:bg-white/[0.14]"
              >
                <ShoppingBag className="h-[17px] w-[17px]" />
                <span
                  data-testid="header-cart-count"
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-brand-rose)] px-1.5 text-[10px] font-semibold text-white"
                >
                  {totalCartCount}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop Soft Pill Navigation Row */}
          <nav
            aria-label="Primary navigation"
            className="hidden border-t border-white/10 lg:block"
          >
            <ul className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 py-2.5">
              {visibleNavItems.map((item) => (
                <li
                  key={item.id}
                  onMouseEnter={() => setMegaOpen(Boolean(item.hasMegaMenu))}
                >
                  <a
                    href={item.href}
                    className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12px] font-semibold tracking-[0.11em] uppercase transition ${
                      item.highlight
                        ? 'bg-[var(--color-brand-rose)]/25 text-[var(--color-brand-pastel)] hover:bg-[var(--color-brand-rose)] hover:text-white'
                        : 'text-white/90 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                    {item.hasMegaMenu && (
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${
                          megaOpen ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Desktop 8-Column Floating Rounded LASHES Mega Menu */}
        {megaOpen && (
          <div className="hidden px-4 pb-3 lg:block xl:px-8">
            <div
              data-testid="lashes-mega-menu"
              className="animate-focal-mega rounded-2xl border border-[var(--color-border)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-lg)]"
            >
              <div className="w-full px-8 py-7 xl:px-10">
                <div className="grid grid-cols-6 gap-x-6 gap-y-8 2xl:grid-cols-8">
                  {LASHES_MEGA_MENU_COLUMNS.map((col) => (
                    <div key={col.heading}>
                      <a
                        href={col.href}
                        className="block border-b border-[var(--color-border)] pb-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase transition hover:text-[var(--color-brand-rose)]"
                      >
                        {col.heading}
                      </a>
                      <ul className="mt-3 space-y-2">
                        {col.links.map((link) => (
                          <li key={link.label}>
                            <a
                              href={link.href}
                              className="text-[13px] font-light text-[var(--color-muted)] transition hover:text-[var(--color-brand-rose)]"
                            >
                              {link.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      <Dialog.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="animate-drawer-left fixed top-0 bottom-0 left-0 z-50 flex w-[88vw] max-w-sm flex-col bg-white text-[var(--color-ink)] shadow-[var(--shadow-drawer)] focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-chrome-bg)] px-5 py-3.5 text-white">
              <Dialog.Title className="flex items-center gap-2">
                <img
                  src="/brand/phami-lash-refined-blush-registered.svg"
                  alt="Phami Lash"
                  className="h-7 w-auto object-contain"
                />
                <span className="sr-only">PHAMI LASH MENU</span>
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close mobile menu"
                className="p-1 text-white hover:opacity-75"
              >
                <X className="h-5 w-5" />
              </Dialog.Close>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <ul className="divide-y divide-[var(--color-border)]">
                {visibleNavItems.map((item) =>
                  item.hasMegaMenu ? (
                    <li key={item.id} className="py-1">
                      <Accordion.Root type="single" collapsible>
                        <Accordion.Item value="lashes">
                          <Accordion.Header>
                            <Accordion.Trigger className="flex w-full items-center justify-between py-2.5 text-xs font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase">
                              <span>{item.label}</span>
                              <ChevronDown className="h-4 w-4" />
                            </Accordion.Trigger>
                          </Accordion.Header>
                          <Accordion.Content className="pb-3 pl-3">
                            <div className="space-y-4 pt-1">
                              {LASHES_MEGA_MENU_COLUMNS.map((col) => (
                                <div key={col.heading}>
                                  <a
                                    href={col.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="block text-[11px] font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase"
                                  >
                                    {col.heading}
                                  </a>
                                  <ul className="mt-1.5 space-y-1.5 pl-2">
                                    {col.links.map((link) => (
                                      <li key={link.label}>
                                        <a
                                          href={link.href}
                                          onClick={() => setMobileMenuOpen(false)}
                                          className="block text-xs font-light text-[var(--color-muted)]"
                                        >
                                          {link.label}
                                        </a>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </Accordion.Content>
                        </Accordion.Item>
                      </Accordion.Root>
                    </li>
                  ) : (
                    <li key={item.id}>
                      <a
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`block py-3 text-xs font-semibold tracking-[0.14em] uppercase ${
                          item.highlight
                            ? 'text-[var(--color-sale)]'
                            : 'text-[var(--color-ink)]'
                        }`}
                      >
                        {item.label}
                      </a>
                    </li>
                  ),
                )}
              </ul>

              <div className="mt-6 border-t border-[var(--color-border)] pt-4">
                <a
                  href="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-[var(--color-ink)] uppercase"
                >
                  <User className="h-4 w-4" />
                  My Account / Track Order
                </a>
              </div>
            </div>

            <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
              <div className="mb-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                Country / Currency
              </div>
              <CurrencySwitcher placement="mobile" />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* 3-Group Predictive Search Overlay */}
      <SearchOverlay />
    </>
  );
}
