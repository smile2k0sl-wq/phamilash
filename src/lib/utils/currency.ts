import {
  COUNTRY_MARKETS,
  COUNTRY_MARKET_MAP,
  CURRENCY_RATES,
  type CountryMarket,
  type CurrencyRateConfig,
} from '../data/countries';
import type {
  CurrencyCode,
  ShippingZoneConfig,
  ShippingZoneId,
  TieredPricingRule,
} from '../types';

export { COUNTRY_MARKETS, COUNTRY_MARKET_MAP, CURRENCY_RATES };
export type { CountryMarket, CurrencyRateConfig };

export const SHIPPING_ZONES: Record<ShippingZoneId, ShippingZoneConfig> = {
  north_america: {
    id: 'north_america',
    name: 'North America (US & Canada)',
    freeShippingThresholdUsdCents: 15000, // $150 USD
    standardRateUsdCents: 1200,
    expressRateUsdCents: 2800,
    estimatedDays: '5–8 business days',
  },
  australia: {
    id: 'australia',
    name: 'Australia & New Zealand',
    freeShippingThresholdUsdCents: 16500, // $165 USD
    standardRateUsdCents: 1400,
    expressRateUsdCents: 3000,
    estimatedDays: '5–9 business days',
  },
  europe: {
    id: 'europe',
    name: 'UK & Europe',
    freeShippingThresholdUsdCents: 17500, // $175 USD
    standardRateUsdCents: 1500,
    expressRateUsdCents: 3200,
    estimatedDays: '6–10 business days',
  },
  international: {
    id: 'international',
    name: 'Rest of World',
    freeShippingThresholdUsdCents: 20000, // $200 USD
    standardRateUsdCents: 1800,
    expressRateUsdCents: 3600,
    estimatedDays: '7–12 business days',
  },
};

export const TIERED_PRICING_RULES: TieredPricingRule[] = [
  { minQuantity: 3, discountPercent: 5, label: 'Buy 3+ Save 5%' },
  { minQuantity: 6, discountPercent: 10, label: 'Buy 6+ Save 10%' },
  { minQuantity: 12, discountPercent: 15, label: 'Salon Pack 12+ Save 15%' },
];

const LIVE_FX_OVERRIDES: Record<string, number> = {};

/**
 * Applies daily live USD exchange rates fetched from /api/fx-rates (cached 24h on Cloudflare Edge).
 * All checkout transactions still settle authoritatively in USD.
 */
export function applyLiveFxRates(rates: Record<string, number>): void {
  for (const [code, rate] of Object.entries(rates)) {
    const key = code.toUpperCase();
    if (key in CURRENCY_RATES && typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
      LIVE_FX_OVERRIDES[key] = rate;
    }
  }
}

export function isValidCurrency(code: string | null | undefined): boolean {
  return Boolean(code && code.toUpperCase() in CURRENCY_RATES);
}

export function getCurrencyRate(code: CurrencyCode = 'USD'): CurrencyRateConfig {
  const key = code.toUpperCase();
  const base = CURRENCY_RATES[key] ?? CURRENCY_RATES.USD;
  const liveRate = LIVE_FX_OVERRIDES[key];
  if (typeof liveRate === 'number' && liveRate > 0) {
    return { ...base, rateFromUsd: liveRate };
  }
  return base;
}

export function getCountryMarket(iso2 = 'US'): CountryMarket {
  return COUNTRY_MARKET_MAP[iso2.toUpperCase()] ?? COUNTRY_MARKET_MAP.US;
}

export function getShippingZoneForCountry(iso2 = 'US'): ShippingZoneConfig {
  const market = getCountryMarket(iso2);
  return SHIPPING_ZONES[market.shippingZone];
}

export function getShippingZoneForCurrency(
  code: CurrencyCode = 'USD',
): ShippingZoneConfig {
  const upper = code.toUpperCase();
  if (upper === 'USD' || upper === 'CAD' || upper === 'MXN') {
    return SHIPPING_ZONES.north_america;
  }
  if (upper === 'AUD' || upper === 'NZD' || upper === 'FJD') {
    return SHIPPING_ZONES.australia;
  }
  if (
    ['GBP', 'EUR', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'ISK', 'TRY', 'UAH'].includes(
      upper,
    )
  ) {
    return SHIPPING_ZONES.europe;
  }
  return SHIPPING_ZONES.international;
}

/**
 * Converts base USD cents into display currency value with clean storefront rounding.
 * Note: Checkout is always settled in USD.
 */
export function convertUsdCentsToDisplayAmount(
  usdCents: number,
  currencyCode: CurrencyCode = 'USD',
): number {
  const config = getCurrencyRate(currencyCode);
  const raw = (usdCents / 100) * config.rateFromUsd;
  if (config.decimals === 0) {
    if (config.rateFromUsd >= 1000) {
      return Math.round(raw / 1000) * 1000;
    }
    return Math.round(raw);
  }
  return Math.round(raw * 100) / 100;
}

export function formatMoneyFromUsdCents(
  usdCents: number,
  currencyCode: CurrencyCode = 'USD',
): string {
  const config = getCurrencyRate(currencyCode);
  const amount = convertUsdCentsToDisplayAmount(usdCents, currencyCode);

  if (config.code === 'VND') {
    return `${amount.toLocaleString('en-US')}${config.symbol}`;
  }

  return `${config.symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: config.decimals,
    maximumFractionDigits: config.decimals,
  })}`;
}

export function calculateSavePercent(
  priceUsdCents: number,
  compareAtPriceCents: number | null,
): number | null {
  if (!compareAtPriceCents || compareAtPriceCents <= priceUsdCents) {
    return null;
  }
  const pct = Math.round(
    ((compareAtPriceCents - priceUsdCents) / compareAtPriceCents) * 100,
  );
  return pct > 0 ? pct : null;
}

export function getTieredDiscountForQuantity(totalItemQuantity: number): {
  discountPercent: number;
  activeRule: TieredPricingRule | null;
  nextRule: TieredPricingRule | null;
} {
  let activeRule: TieredPricingRule | null = null;
  let nextRule: TieredPricingRule | null = null;

  for (const rule of TIERED_PRICING_RULES) {
    if (totalItemQuantity >= rule.minQuantity) {
      activeRule = rule;
    } else if (!nextRule) {
      nextRule = rule;
    }
  }

  return {
    discountPercent: activeRule?.discountPercent ?? 0,
    activeRule,
    nextRule,
  };
}

export function calculateFreeShippingProgress(
  subtotalUsdCents: number,
  currencyOrCountryCode: string = 'USD',
  shippingZonesOverride?: Record<ShippingZoneId, ShippingZoneConfig>,
): {
  zone: ShippingZoneConfig;
  remainingUsdCents: number;
  percent: number;
  unlocked: boolean;
} {
  const defaultZone =
    currencyOrCountryCode.length === 2 &&
    currencyOrCountryCode.toUpperCase() in COUNTRY_MARKET_MAP
      ? getShippingZoneForCountry(currencyOrCountryCode)
      : getShippingZoneForCurrency(currencyOrCountryCode);

  const zone = shippingZonesOverride?.[defaultZone.id] ?? defaultZone;

  const threshold = zone.freeShippingThresholdUsdCents;
  const remainingUsdCents = Math.max(0, threshold - subtotalUsdCents);
  const percent =
    threshold > 0
      ? Math.min(100, Math.round((subtotalUsdCents / threshold) * 100))
      : 100;
  return {
    zone,
    remainingUsdCents,
    percent,
    unlocked: remainingUsdCents === 0 && subtotalUsdCents > 0,
  };
}
