import { useSyncExternalStore } from 'react';
import type { ClientCartItem, Product } from '../types';
import { applyLiveFxRates, getCountryMarket, type CountryMarket } from '../utils/currency';

export interface NotifyMeTarget {
  variantId: string;
  sku: string;
  productTitle: string;
  optionLabel: string;
}

export interface PickupTarget {
  productTitle: string;
  variantLabel: string;
}

export interface RecentlyViewedItem {
  slug: string;
  title: string;
  priceUsdCents: number;
  image?: string;
}

export interface SavedTrayItem {
  slug: string;
  title: string;
  priceUsdCents: number;
  defaultVariantId: string;
  image?: string;
  savedAt: string;
}

export interface StorefrontSnapshot {
  countryIso2: string;
  geoDetectedIso2: string | null;
  items: ClientCartItem[];
  recentlyViewed: RecentlyViewedItem[];
  favorites: SavedTrayItem[];
  orderNote: string;
  couponCode: string | null;
  isCartOpen: boolean;
  isSearchOpen: boolean;
  quickViewProduct: Product | null;
  notifyMeTarget: NotifyMeTarget | null;
  isBnplOpen: boolean;
  pickupTarget: PickupTarget | null;
}

const STORAGE_KEY_CART = 'phamilash_cart_v1';
const STORAGE_KEY_COUNTRY = 'phamilash_country_v1';
const STORAGE_KEY_RECENT = 'phamilash_recent_v1';
const STORAGE_KEY_FAVORITES = 'phamilash_favorites_v1';

const DEFAULT_SNAPSHOT: StorefrontSnapshot = {
  countryIso2: 'US',
  geoDetectedIso2: null,
  items: [],
  recentlyViewed: [],
  favorites: [],
  orderNote: '',
  couponCode: null,
  isCartOpen: false,
  isSearchOpen: false,
  quickViewProduct: null,
  notifyMeTarget: null,
  isBnplOpen: false,
  pickupTarget: null,
};

let state: StorefrontSnapshot = { ...DEFAULT_SNAPSHOT };
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function persistCart() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_CART,
      JSON.stringify({
        items: state.items,
        orderNote: state.orderNote,
        couponCode: state.couponCode,
      }),
    );
  } catch {
    // ignore storage quota issues
  }
}

function persistCountry() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_COUNTRY, state.countryIso2);
  } catch {
    // ignore
  }
}

function persistRecent() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_RECENT, JSON.stringify(state.recentlyViewed));
  } catch {
    // ignore
  }
}

function persistFavorites() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(state.favorites));
  } catch {
    // ignore
  }
}

export function hydrateStorefrontFromStorage() {
  if (hydrated || typeof window === 'undefined') return;
  hydrated = true;

  let nextCountry = state.countryIso2;
  let geoDetected: string | null = null;
  let nextItems = state.items;
  let nextRecent = state.recentlyViewed;
  let nextFavorites = state.favorites;
  let nextNote = state.orderNote;
  let nextCoupon = state.couponCode;

  try {
    const win = window as Window & { __PHAMILASH_GEO_ISO2__?: string };
    const edgeGeo =
      typeof win.__PHAMILASH_GEO_ISO2__ === 'string' && win.__PHAMILASH_GEO_ISO2__.length === 2
        ? getCountryMarket(win.__PHAMILASH_GEO_ISO2__).iso2
        : null;
    geoDetected = edgeGeo;

    const urlGeo = new URLSearchParams(window.location.search).get('geo')?.trim().toUpperCase();
    const savedCountry = window.localStorage.getItem(STORAGE_KEY_COUNTRY);

    if (urlGeo && urlGeo.length === 2) {
      nextCountry = getCountryMarket(urlGeo).iso2;
    } else if (savedCountry) {
      nextCountry = getCountryMarket(savedCountry).iso2;
    } else if (edgeGeo) {
      nextCountry = edgeGeo;
    }

    const rawRecent = window.localStorage.getItem(STORAGE_KEY_RECENT);
    if (rawRecent) {
      const parsedRecent = JSON.parse(rawRecent) as RecentlyViewedItem[];
      if (Array.isArray(parsedRecent)) {
        nextRecent = parsedRecent.slice(0, 6);
      }
    }

    const rawFavs = window.localStorage.getItem(STORAGE_KEY_FAVORITES);
    if (rawFavs) {
      const parsedFavs = JSON.parse(rawFavs) as SavedTrayItem[];
      if (Array.isArray(parsedFavs)) {
        nextFavorites = parsedFavs.slice(0, 24);
      }
    }

    const rawCart = window.localStorage.getItem(STORAGE_KEY_CART);
    if (rawCart) {
      const parsed = JSON.parse(rawCart) as {
        items?: ClientCartItem[];
        orderNote?: string;
        couponCode?: string | null;
      };
      if (Array.isArray(parsed.items)) {
        nextItems = parsed.items.filter(
          (i) => typeof i.variantId === 'string' && typeof i.quantity === 'number' && i.quantity > 0,
        );
      }
      if (typeof parsed.orderNote === 'string') nextNote = parsed.orderNote;
      if (typeof parsed.couponCode === 'string' || parsed.couponCode === null) {
        nextCoupon = parsed.couponCode ?? null;
      }
    }
  } catch {
    // fallback to clean state
  }

  state = {
    ...state,
    countryIso2: nextCountry,
    geoDetectedIso2: geoDetected,
    items: nextItems,
    recentlyViewed: nextRecent,
    favorites: nextFavorites,
    orderNote: nextNote,
    couponCode: nextCoupon,
  };
  emit();

  // Sync live daily USD exchange rates once per 12h session (non-blocking)
  try {
    const cacheKey = 'phamilash_fx_v1';
    const cachedRaw = window.sessionStorage.getItem(cacheKey);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as { ts?: number; rates?: Record<string, number> };
      if (cached.rates && typeof cached.ts === 'number' && Date.now() - cached.ts < 12 * 3600 * 1000) {
        applyLiveFxRates(cached.rates);
        emit();
        return;
      }
    }
    fetch('/api/fx-rates')
      .then((r) => (r.ok ? (r.json() as Promise<{ rates?: Record<string, number> }>) : null))
      .then((data) => {
        if (data?.rates) {
          applyLiveFxRates(data.rates);
          try {
            window.sessionStorage.setItem(
              cacheKey,
              JSON.stringify({ ts: Date.now(), rates: data.rates }),
            );
          } catch {
            // ignore
          }
          emit();
        }
      })
      .catch(() => {
        // stay on fallback rates silently
      });
  } catch {
    // ignore
  }
}

export const storefrontStore = {
  getSnapshot(): StorefrontSnapshot {
    return state;
  },
  getServerSnapshot(): StorefrontSnapshot {
    return DEFAULT_SNAPSHOT;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    if (typeof window !== 'undefined' && !hydrated) {
      queueMicrotask(() => hydrateStorefrontFromStorage());
    }
    return () => {
      listeners.delete(listener);
    };
  },

  setCountry(iso2: string) {
    const market = getCountryMarket(iso2);
    state = { ...state, countryIso2: market.iso2 };
    persistCountry();
    emit();
  },

  recordRecentlyViewed(item: RecentlyViewedItem) {
    const deduped = state.recentlyViewed.filter((p) => p.slug !== item.slug);
    state = { ...state, recentlyViewed: [item, ...deduped].slice(0, 6) };
    persistRecent();
    emit();
  },

  toggleFavorite(item: Omit<SavedTrayItem, 'savedAt'>) {
    const exists = state.favorites.some((f) => f.slug === item.slug);
    const next = exists
      ? state.favorites.filter((f) => f.slug !== item.slug)
      : [{ ...item, savedAt: new Date().toISOString() }, ...state.favorites].slice(0, 24);
    state = { ...state, favorites: next };
    persistFavorites();
    emit();
  },

  removeFavorite(slug: string) {
    state = {
      ...state,
      favorites: state.favorites.filter((f) => f.slug !== slug),
    };
    persistFavorites();
    emit();
  },

  addItem(variantId: string, quantity = 1, openDrawer = true) {
    const qty = Math.max(1, Math.floor(quantity));
    const existing = state.items.find((i) => i.variantId === variantId);
    const items = existing
      ? state.items.map((i) =>
          i.variantId === variantId ? { ...i, quantity: Math.min(999, i.quantity + qty) } : i,
        )
      : [...state.items, { variantId, quantity: Math.min(999, qty) }];

    state = {
      ...state,
      items,
      isCartOpen: openDrawer ? true : state.isCartOpen,
      quickViewProduct: openDrawer ? null : state.quickViewProduct,
    };
    persistCart();
    emit();
  },

  addManyItems(entries: Array<{ variantId: string; quantity: number }>, openDrawer = true) {
    let items = [...state.items];
    for (const entry of entries) {
      const qty = Math.max(0, Math.floor(entry.quantity));
      if (qty <= 0) continue;
      const idx = items.findIndex((i) => i.variantId === entry.variantId);
      if (idx >= 0) {
        items[idx] = {
          ...items[idx],
          quantity: Math.min(999, items[idx].quantity + qty),
        };
      } else {
        items.push({ variantId: entry.variantId, quantity: Math.min(999, qty) });
      }
    }
    state = { ...state, items, isCartOpen: openDrawer ? true : state.isCartOpen };
    persistCart();
    emit();
  },

  updateQuantity(variantId: string, quantity: number) {
    const qty = Math.floor(quantity);
    const items =
      qty <= 0
        ? state.items.filter((i) => i.variantId !== variantId)
        : state.items.map((i) =>
            i.variantId === variantId ? { ...i, quantity: Math.min(999, qty) } : i,
          );
    state = { ...state, items };
    persistCart();
    emit();
  },

  removeItem(variantId: string) {
    state = {
      ...state,
      items: state.items.filter((i) => i.variantId !== variantId),
    };
    persistCart();
    emit();
  },

  clearCart() {
    state = { ...state, items: [], orderNote: '', couponCode: null };
    persistCart();
    emit();
  },

  setOrderNote(note: string) {
    state = { ...state, orderNote: note };
    persistCart();
    emit();
  },

  setCouponCode(code: string | null) {
    state = { ...state, couponCode: code ? code.trim().toUpperCase() : null };
    persistCart();
    emit();
  },

  openCart() {
    state = { ...state, isCartOpen: true, isSearchOpen: false };
    emit();
  },
  closeCart() {
    state = { ...state, isCartOpen: false };
    emit();
  },

  openSearch() {
    state = { ...state, isSearchOpen: true, isCartOpen: false };
    emit();
  },
  closeSearch() {
    state = { ...state, isSearchOpen: false };
    emit();
  },

  openQuickView(product: Product) {
    state = { ...state, quickViewProduct: product };
    emit();
  },
  closeQuickView() {
    state = { ...state, quickViewProduct: null };
    emit();
  },

  openNotifyMe(target: NotifyMeTarget) {
    state = { ...state, notifyMeTarget: target };
    emit();
  },
  closeNotifyMe() {
    state = { ...state, notifyMeTarget: null };
    emit();
  },

  openBnpl() {
    state = { ...state, isBnplOpen: true };
    emit();
  },
  closeBnpl() {
    state = { ...state, isBnplOpen: false };
    emit();
  },

  openPickup(target: PickupTarget) {
    state = { ...state, pickupTarget: target };
    emit();
  },
  closePickup() {
    state = { ...state, pickupTarget: null };
    emit();
  },
};

export function useStorefront(): StorefrontSnapshot & {
  market: CountryMarket;
  totalCartCount: number;
} {
  const snap = useSyncExternalStore(
    storefrontStore.subscribe,
    storefrontStore.getSnapshot,
    storefrontStore.getServerSnapshot,
  );
  const market = getCountryMarket(snap.countryIso2);
  const totalCartCount = snap.items.reduce((sum, i) => sum + i.quantity, 0);
  return { ...snap, market, totalCartCount };
}
