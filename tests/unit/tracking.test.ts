import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const consentState = {
  necessary: true as const,
  analytics: false,
  marketing: false,
  updatedAt: null as string | null,
};

vi.mock('../../src/lib/tracking/consent', () => ({
  readConsentState: () => ({ ...consentState }),
}));

import {
  createTrackingEventId,
  trackStorefrontEvent,
} from '../../src/lib/tracking/events';
import {
  buildMetaCapiPayload,
  buildTikTokEventsPayload,
  dispatchServerTrackingEvent,
  hashSha256Normalized,
  parseClientTrackingBody,
  sendMetaCapiEvent,
  sendTikTokServerEvent,
  type ServerTrackingInput,
} from '../../src/lib/tracking/server';
import { markOrderPaidIdempotent } from '../../src/lib/payments/finalize-order';
import { MockRepository } from '../../src/lib/repositories/mock-repository';

const sampleInput: ServerTrackingInput = {
  eventName: 'purchase',
  eventId: 'purchase_PH-1001',
  valueUsd: 59.5,
  currency: 'USD',
  orderNumber: 'PH-1001',
  email: '  Buyer@Example.COM ',
  phone: '+1 (555) 010-9999',
  sourceUrl: 'https://phamilash.com/checkout/return?order=PH-1001',
  clientIp: '203.0.113.9',
  userAgent: 'UnitTest/1.0',
  eventTime: 1_700_000_000,
  items: [{ id: 'SKU-1', name: 'Lash Kit', quantity: 2, priceUsd: 29.75 }],
};

describe('tracking event ids', () => {
  it('produces deterministic purchase_${orderNumber} ids for client and server', () => {
    expect(createTrackingEventId('purchase', 'PH-1001')).toBe('purchase_PH-1001');
    expect(createTrackingEventId('purchase', 'PH-1001')).toBe(
      createTrackingEventId('purchase', 'PH-1001'),
    );
    expect(() => createTrackingEventId('purchase')).toThrow();
  });

  it('generates unique ids for other events and deterministic ones with a key', () => {
    expect(createTrackingEventId('add_to_cart', 'abc')).toBe('add_to_cart_abc');
    const a = createTrackingEventId('view_item');
    const b = createTrackingEventId('view_item');
    expect(a).toMatch(/^view_item_/);
    expect(a).not.toBe(b);
  });
});

describe('SHA-256 PII hashing', () => {
  it('normalizes then hashes (known vector for "test@example.com")', async () => {
    const expected =
      '973dfe463ec85785f5f95af5ba3906eedb2d931c24e69824a89ea65dba4e813b';
    expect(await hashSha256Normalized('  Test@Example.com ')).toBe(expected);
  });

  it('strips non-digits for phones and returns null for empty values', async () => {
    const a = await hashSha256Normalized('+1 (555) 010-9999', { digitsOnly: true });
    const b = await hashSha256Normalized('15550109999');
    expect(a).toBe(b);
    expect(await hashSha256Normalized('   ')).toBeNull();
    expect(await hashSha256Normalized(undefined)).toBeNull();
  });
});

describe('server payload builders', () => {
  it('builds a Meta CAPI payload with matching event_id and hashed PII', async () => {
    const payload = await buildMetaCapiPayload(sampleInput, {
      testEventCode: 'TEST123',
    });
    const event = payload.data[0] as Record<string, any>;
    expect(event.event_name).toBe('Purchase');
    expect(event.event_id).toBe('purchase_PH-1001');
    expect(event.action_source).toBe('website');
    expect(event.user_data.em[0]).toMatch(/^[a-f0-9]{64}$/);
    expect(event.user_data.em[0]).toBe(
      await hashSha256Normalized('buyer@example.com'),
    );
    expect(event.user_data.client_ip_address).toBe('203.0.113.9');
    expect(event.custom_data.currency).toBe('USD');
    expect(event.custom_data.value).toBe(59.5);
    expect(event.custom_data.order_id).toBe('PH-1001');
    expect(JSON.stringify(payload)).not.toContain('Buyer@Example');
    expect(payload.test_event_code).toBe('TEST123');
  });

  it('builds a TikTok Events API v1.3 payload with the same event_id', async () => {
    const payload = (await buildTikTokEventsPayload(sampleInput, {
      pixelCode: 'TTPIXEL',
    })) as Record<string, any>;
    expect(payload.event_source).toBe('web');
    expect(payload.event_source_id).toBe('TTPIXEL');
    const event = payload.data[0];
    expect(event.event).toBe('CompletePayment');
    expect(event.event_id).toBe('purchase_PH-1001');
    expect(event.user.email).toMatch(/^[a-f0-9]{64}$/);
    expect(event.properties.currency).toBe('USD');
    expect(event.properties.contents[0].content_id).toBe('SKU-1');
  });

  it('uses the same event_id for Meta and TikTok payloads', async () => {
    const meta = await buildMetaCapiPayload(sampleInput);
    const tt = (await buildTikTokEventsPayload(sampleInput, {
      pixelCode: 'x',
    })) as Record<string, any>;
    expect((meta.data[0] as Record<string, unknown>).event_id).toBe(
      tt.data[0].event_id,
    );
  });
});

describe('safe no-op and sending', () => {
  it('skips when pixel ids or tokens are unset (no network call)', async () => {
    const fetchImpl = vi.fn();
    expect(await sendMetaCapiEvent({}, sampleInput, { fetchImpl })).toEqual({
      skipped: true,
    });
    expect(
      await sendMetaCapiEvent({ PUBLIC_META_PIXEL_ID: '1' }, sampleInput, {
        fetchImpl,
      }),
    ).toEqual({ skipped: true });
    expect(await sendTikTokServerEvent({}, sampleInput, { fetchImpl })).toEqual({
      skipped: true,
    });
    expect(
      await sendTikTokServerEvent(
        { TIKTOK_EVENTS_ACCESS_TOKEN: 't' },
        sampleInput,
        { fetchImpl },
      ),
    ).toEqual({ skipped: true });
    expect(await dispatchServerTrackingEvent({}, sampleInput, { fetchImpl })).toEqual({
      meta: { skipped: true },
      tiktok: { skipped: true },
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('posts to Graph API v21.0 and TikTok v1.3 when configured, never throws', async () => {
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      calls.push(String(url));
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;
    const result = await dispatchServerTrackingEvent(
      {
        PUBLIC_META_PIXEL_ID: '111',
        META_CAPI_ACCESS_TOKEN: 'm',
        PUBLIC_TIKTOK_PIXEL_ID: 'TT',
        TIKTOK_EVENTS_ACCESS_TOKEN: 't',
      },
      sampleInput,
      { fetchImpl },
    );
    expect(result.meta).toEqual({ ok: true, status: 200 });
    expect(result.tiktok).toEqual({ ok: true, status: 200 });
    expect(calls).toContain('https://graph.facebook.com/v21.0/111/events');
    expect(calls).toContain(
      'https://business-api.tiktok.com/open_api/v1.3/event/track/',
    );

    const boom = vi.fn(async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    const failed = await dispatchServerTrackingEvent(
      { PUBLIC_META_PIXEL_ID: '1', META_CAPI_ACCESS_TOKEN: 'm' },
      sampleInput,
      { fetchImpl: boom },
    );
    expect(failed.meta).toMatchObject({ ok: false });
  });
});

describe('client consent gating', () => {
  const pushed: Record<string, unknown>[] = [];
  const fbq = vi.fn();
  const ttqTrack = vi.fn();
  const fetchMock = vi.fn(async () => new Response('{}'));

  beforeEach(() => {
    pushed.length = 0;
    fbq.mockClear();
    ttqTrack.mockClear();
    fetchMock.mockClear();
    consentState.analytics = false;
    consentState.marketing = false;
    (globalThis as any).window = {
      dataLayer: pushed,
      fbq,
      ttq: { track: ttqTrack },
      location: { href: 'https://phamilash.com/products/x' },
    };
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    delete (globalThis as any).window;
    vi.unstubAllGlobals();
  });

  const purchase = {
    eventName: 'purchase' as const,
    eventId: 'purchase_PH-1001',
    orderNumber: 'PH-1001',
    valueUsd: 59.5,
    items: [{ id: 'SKU-1', quantity: 2, priceUsd: 29.75 }],
  };

  it('fires nothing without analytics or marketing consent', () => {
    const result = trackStorefrontEvent(purchase);
    expect(result).toMatchObject({
      dataLayer: false,
      fbq: false,
      ttq: false,
      server: false,
    });
    expect(pushed).toHaveLength(0);
    expect(fbq).not.toHaveBeenCalled();
    expect(ttqTrack).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('analytics only: pushes dataLayer with event_id, no pixels, no POST', () => {
    consentState.analytics = true;
    trackStorefrontEvent(purchase);
    expect(pushed).toHaveLength(1);
    expect(pushed[0]).toMatchObject({
      event: 'purchase',
      event_id: 'purchase_PH-1001',
      ecommerce: { currency: 'USD', value: 59.5, transaction_id: 'PH-1001' },
    });
    expect(fbq).not.toHaveBeenCalled();
    expect(ttqTrack).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marketing: fires pixels with the shared event_id', () => {
    consentState.marketing = true;
    trackStorefrontEvent(purchase);
    expect(pushed).toHaveLength(0);
    expect(fbq).toHaveBeenCalledWith(
      'track',
      'Purchase',
      expect.objectContaining({ currency: 'USD', value: 59.5 }),
      { eventID: 'purchase_PH-1001' },
    );
    expect(ttqTrack).toHaveBeenCalledWith(
      'CompletePayment',
      expect.objectContaining({ currency: 'USD' }),
      { event_id: 'purchase_PH-1001' },
    );
    // purchase is sent server-side by the payment finalizer, never from the browser
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marketing: non-purchase events POST the same event_id to the Worker', () => {
    consentState.marketing = true;
    const result = trackStorefrontEvent({
      eventName: 'add_to_cart',
      eventId: 'add_to_cart_abc',
      valueUsd: 10,
      items: [{ id: 'SKU-1', quantity: 1 }],
    });
    expect(result.server).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/tracking/event');
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      eventName: 'add_to_cart',
      eventId: 'add_to_cart_abc',
      consentMarketing: true,
      currency: 'USD',
    });
  });
});

describe('POST /api/tracking/event validation', () => {
  const valid = {
    eventName: 'add_to_cart',
    eventId: 'add_to_cart_abc',
    valueUsd: 10,
    currency: 'USD',
    items: [{ id: 'SKU-1', quantity: 1 }],
    consentMarketing: true,
  };

  it('rejects when consentMarketing is not true', () => {
    const res = parseClientTrackingBody({ ...valid, consentMarketing: false });
    expect(res).toMatchObject({ ok: false, status: 403 });
    expect(parseClientTrackingBody({ ...valid, consentMarketing: undefined })).toMatchObject(
      { ok: false },
    );
  });

  it('accepts a valid payload and preserves the exact eventId', () => {
    const res = parseClientTrackingBody(valid);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.input.eventId).toBe('add_to_cart_abc');
  });

  it('rejects bad currency, event names, and items', () => {
    expect(parseClientTrackingBody({ ...valid, currency: 'EUR' }).ok).toBe(false);
    expect(parseClientTrackingBody({ ...valid, eventName: 'hack' }).ok).toBe(false);
    expect(parseClientTrackingBody({ ...valid, items: [{ id: '', quantity: 1 }] }).ok).toBe(
      false,
    );
    expect(parseClientTrackingBody(null).ok).toBe(false);
  });
});

describe('finalize-order server purchase dispatch', () => {
  it('dispatches purchase_${orderNumber} exactly once and survives tracking failure', async () => {
    const orderItem = {
      id: 'i1',
      orderId: 'o1',
      variantId: 'v1',
      sku: 'SKU-1',
      titleSnapshot: 'Lash Kit',
      variantSnapshot: 'Default',
      quantity: 2,
      unitPriceCents: 2975,
    };
    const order = {
      id: 'o1',
      orderNumber: 'PH-1001',
      customerEmail: 'buyer@example.com',
      totalCents: 5950,
      items: [orderItem],
    };
    let transitioned = true;
    const repo = {
      markOrderPaidAtomic: async () => ({ transitioned, order }),
    } as unknown as InstanceType<typeof MockRepository>;
    const tracking = vi.fn(async () => {
      throw new Error('tracking exploded');
    });
    const emailDispatcher = vi.fn(async () => ({ sent: false })) as any;

    const first = await markOrderPaidIdempotent({
      repo,
      env: {},
      orderId: 'o1',
      paymentIntentId: 'pi_1',
      siteOrigin: 'https://phamilash.com',
      emailDispatcher,
      trackingDispatcher: tracking as any,
    });
    expect(first.ok).toBe(true);
    expect(tracking).toHaveBeenCalledTimes(1);
    const input = (tracking.mock.calls[0] as unknown as [unknown, ServerTrackingInput])[1];
    expect(input.eventId).toBe('purchase_PH-1001');
    expect(input.valueUsd).toBe(59.5);
    expect(input.items[0]).toMatchObject({ id: 'SKU-1', quantity: 2, priceUsd: 29.75 });

    transitioned = false;
    const replay = await markOrderPaidIdempotent({
      repo,
      env: {},
      orderId: 'o1',
      paymentIntentId: 'pi_1',
      siteOrigin: 'https://phamilash.com',
      emailDispatcher,
      trackingDispatcher: tracking as any,
    });
    expect(replay.alreadyProcessed).toBe(true);
    expect(tracking).toHaveBeenCalledTimes(1);
  });
});
