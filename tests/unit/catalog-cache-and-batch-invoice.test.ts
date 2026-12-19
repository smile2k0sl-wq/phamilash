import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  cachedCatalogRead,
  clearL1CatalogCache,
  invalidateCatalogCache,
} from '../../src/lib/cache/catalog-cache';
import {
  buildNormalizedHtmlCacheUrl,
  isPrivateNoStorePath,
  isPublicCacheableStorefrontRequest,
} from '../../src/lib/cache/edge-headers';
import { buildOrderInquiryEmailHtml } from '../../src/lib/payments/email';
import {
  buildBatchLuxuryInvoicesHtml,
  buildLuxuryPhamiLashInvoiceHtml,
} from '../../src/lib/utils/invoice-template';
import type { AdminOrder } from '../../src/lib/repositories/types';

function makeMockKv() {
  const store = new Map<string, string>();
  const kv = {
    get: vi.fn(async (key: string, type?: string) => {
      const raw = store.get(key);
      if (raw === undefined) return null;
      return type === 'json' ? JSON.parse(raw) : raw;
    }),
    put: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    delete: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  };
  return { kv: kv as unknown as KVNamespace, spies: kv, store };
}

function makeOrder(orderNumber: string): AdminOrder {
  return {
    id: `ord-${orderNumber}`,
    orderNumber,
    customerEmail: 'artist@example.com',
    customerName: 'Hannah Miller',
    shippingAddress: {
      address: '1200 Congress Ave',
      city: 'Austin',
      postalCode: '78701',
      country: 'United States',
    },
    shippingZone: 'north_america',
    orderNote: '',
    displayCurrency: 'USD',
    chargedCurrency: 'USD',
    subtotalCents: 4200,
    shippingCents: 1200,
    discountCents: 0,
    totalCents: 5400,
    paymentProvider: 'paypal',
    paymentIntentId: 'pi_test',
    gatewayOrderRef: 'PP-123',
    settlementCurrency: 'USD',
    settlementAmountMinor: 5400,
    settlementFxRate: 1,
    consentAcceptedAt: '2026-12-18T00:00:00Z',
    marketingOptIn: false,
    piiAnonymizedAt: null,
    paymentStatus: 'paid',
    fulfillmentStatus: 'processing',
    sapoOrderId: 'STOCK-SYNCED',
    trackingNumber: null,
    createdAt: '2026-12-18T10:00:00Z',
    items: [
      {
        id: 'oi-1',
        orderId: `ord-${orderNumber}`,
        variantId: 'v-1',
        sku: 'PM-5D-C-10',
        titleSnapshot: '5D Premade Volume Lash Fans',
        variantSnapshot: '5D / C Curl / 10mm',
        quantity: 2,
        unitPriceCents: 2100,
      },
    ],
  };
}

describe('2-Tier D1 Catalog Cache & Stale-If-Error Anti-500 Protection', () => {
  beforeEach(() => {
    clearL1CatalogCache();
  });

  it('serves repeated reads from L1 RAM with 0 D1 calls and 0 KV calls', async () => {
    const { kv, spies } = makeMockKv();
    const loader = vi.fn(async () => [{ id: 'p1', title: '5D Fans' }]);

    const first = await cachedCatalogRead('products', kv, loader);
    const second = await cachedCatalogRead('products', kv, loader);
    const third = await cachedCatalogRead('products', kv, loader);

    expect(first).toEqual([{ id: 'p1', title: '5D Fans' }]);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(spies.get).toHaveBeenCalledTimes(1);
    expect(spies.put).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent cold-start requests into 1 single D1 query', async () => {
    const { kv } = makeMockKv();
    const loader = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return { count: 250 };
    });

    const results = await Promise.all([
      cachedCatalogRead('products', kv, loader),
      cachedCatalogRead('products', kv, loader),
      cachedCatalogRead('products', kv, loader),
      cachedCatalogRead('products', kv, loader),
    ]);

    expect(loader).toHaveBeenCalledTimes(1);
    for (const res of results) {
      expect(res).toEqual({ count: 250 });
    }
  });

  it('serves cold isolates from L2 KV with 0 D1 reads when fresh', async () => {
    const { kv } = makeMockKv();
    const loader = vi.fn(async () => ['cat-a', 'cat-b']);

    await cachedCatalogRead('categories', kv, loader);
    expect(loader).toHaveBeenCalledTimes(1);

    // Simulate brand-new cold Worker isolate (empty L1 RAM)
    clearL1CatalogCache();

    const fromKv = await cachedCatalogRead('categories', kv, loader);
    expect(fromKv).toEqual(['cat-a', 'cat-b']);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('invalidates both L1 and L2 immediately on admin write or webhook', async () => {
    const { kv } = makeMockKv();
    let version = 1;
    const loader = vi.fn(async () => ({ version }));

    expect(await cachedCatalogRead('settings', kv, loader)).toEqual({ version: 1 });

    version = 2;
    await invalidateCatalogCache(kv, ['settings']);

    expect(await cachedCatalogRead('settings', kv, loader)).toEqual({ version: 2 });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('falls back to stale KV snapshot instead of throwing HTTP 500 when D1 hits daily limit', async () => {
    const { kv, store } = makeMockKv();
    // Seed an expired (30-min-old) snapshot in KV
    store.set(
      'phm_cat_v1:products',
      JSON.stringify({
        fetchedAt: Date.now() - 30 * 60_000,
        data: [{ id: 'p-cached', title: 'Cached Lash Tray' }],
      }),
    );

    const failingD1Loader = vi.fn(async () => {
      throw new Error('D1_ERROR: exceeded daily rows read limit');
    });

    const rescued = await cachedCatalogRead('products', kv, failingD1Loader);
    expect(failingD1Loader).toHaveBeenCalledTimes(1);
    expect(rescued).toEqual([{ id: 'p-cached', title: 'Cached Lash Tray' }]);
  });
});

describe('Batch Luxury Invoice Printing', () => {
  it('stitches all selected orders into non-empty invoice sheets with page breaks and zero technical Sapo leaks', () => {
    const orders = [
      makeOrder('PHM-2026-9001'),
      makeOrder('PHM-2026-9002'),
      makeOrder('PHM-2026-9003'),
      makeOrder('PHM-2026-9004'),
    ];
    const singleDocs = orders.map((o) =>
      buildLuxuryPhamiLashInvoiceHtml(o, 'https://phamilash.com', ''),
    );
    const batchHtml = buildBatchLuxuryInvoicesHtml(singleDocs, orders.length);

    const sheetMatches = batchHtml.match(/<article class="sheet">/g) ?? [];
    const breakMatches = batchHtml.match(/batch-break/g) ?? [];

    expect(sheetMatches).toHaveLength(4);
    expect(breakMatches).toHaveLength(4); // 1 CSS rule + 3 divider divs between 4 sheets
    for (const o of orders) {
      expect(batchHtml).toContain(`#${o.orderNumber}`);
    }
    expect(batchHtml).not.toMatch(/Sapo ID|STOCK-SYNCED|SKU:/i);
  });
});

describe('Public Edge HTML Cache & Private No-Store Route Guards', () => {
  it('allows Edge HTML caching on public storefront routes for anonymous shoppers', () => {
    const publicPaths = [
      '/',
      '/collections/premade-volume-fans',
      '/products/5d-premade-fans',
      '/blogs/news',
      '/blogs/news/lash-curl-guide',
      '/pages/shipping-policy',
      '/pages/privacy-policy',
    ];
    for (const p of publicPaths) {
      const url = new URL(`https://phamilash.com${p}`);
      const req = new Request(url, { method: 'GET' });
      expect(isPublicCacheableStorefrontRequest(req, url)).toBe(true);
    }
  });

  it('bypasses Edge HTML cache for authenticated admins and transactional routes', () => {
    const homeUrl = new URL('https://phamilash.com/');
    expect(
      isPublicCacheableStorefrontRequest(
        new Request(homeUrl, {
          headers: { cookie: '__phamilash_admin_session=tok123' },
        }),
        homeUrl,
      ),
    ).toBe(false);
    expect(
      isPublicCacheableStorefrontRequest(
        new Request(homeUrl, {
          headers: { 'Cf-Access-Authenticated-User-Email': 'owner@phamilash.com' },
        }),
        homeUrl,
      ),
    ).toBe(false);

    const privatePaths = [
      '/cart',
      '/checkout',
      '/checkout/return',
      '/account',
      '/mi-tam',
      '/pages/track-order',
      '/search',
    ];
    for (const p of privatePaths) {
      const url = new URL(`https://phamilash.com${p}`);
      expect(isPublicCacheableStorefrontRequest(new Request(url), url)).toBe(false);
      expect(isPrivateNoStorePath(p)).toBe(true);
    }
  });

  it('strips ad/tracking query parameters while preserving functional storefront query parameters', () => {
    const adHome = new URL(
      'https://phamilash.com/?fbclid=IwAR123&utm_source=meta&utm_medium=cpc&ttclid=abc',
    );
    expect(buildNormalizedHtmlCacheUrl(adHome)).toBe('https://phamilash.com/');

    const filteredCollection = new URL(
      'https://phamilash.com/collections/premade-volume-fans?sort=price-asc&utm_campaign=summer&curl=CC&gclid=xyz',
    );
    expect(buildNormalizedHtmlCacheUrl(filteredCollection)).toBe(
      'https://phamilash.com/collections/premade-volume-fans?curl=CC&sort=price-asc',
    );
  });

  it('builds clear unpaid Pro-Forma Invoice inquiry email HTML without claiming Paid', () => {
    const order = makeOrder('PHM-2026-99AB12');
    const mail = buildOrderInquiryEmailHtml(order, 'https://phamilash.com');
    expect(mail.subject).toContain('PHM-2026-99AB12');
    expect(mail.html).toContain('Estimated Total (USD · Unpaid)');
    expect(mail.html).not.toContain('Total Paid');
  });
});
