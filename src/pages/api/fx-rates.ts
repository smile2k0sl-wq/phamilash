import type { APIRoute } from 'astro';
import { CURRENCY_RATES } from '../../lib/utils/currency';

function getFallbackRateMap(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [code, cfg] of Object.entries(CURRENCY_RATES)) {
    out[code] = cfg.rateFromUsd;
  }
  return out;
}

interface ErApiResponse {
  result?: string;
  time_last_update_utc?: string;
  rates?: Record<string, number>;
}

/**
 * Daily live USD exchange rate proxy cached on Cloudflare Edge for 24h (zero API key, 100% Free).
 * Falls back gracefully to static USD_TO_CURRENCY_RATES if upstream is unreachable.
 */
export const GET: APIRoute = async () => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as ErApiResponse;
      if (data.result === 'success' && data.rates && typeof data.rates.EUR === 'number') {
        const merged: Record<string, number> = getFallbackRateMap();
        for (const [code, rate] of Object.entries(data.rates)) {
          if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
            merged[code.toUpperCase()] = rate;
          }
        }
        return new Response(
          JSON.stringify({
            source: 'live-daily',
            base: 'USD',
            updatedAt: data.time_last_update_utc ?? new Date().toISOString(),
            rates: merged,
          }),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              // Browser caches 12h, Cloudflare Edge caches 24h (daily refresh!)
              'Cache-Control': 'public, max-age=43200, s-maxage=86400',
            },
          },
        );
      }
    }
  } catch {
    // Graceful fallback to static bundled rates
  }

  return new Response(
    JSON.stringify({
      source: 'fallback-static',
      base: 'USD',
      updatedAt: new Date().toISOString(),
      rates: getFallbackRateMap(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    },
  );
};
