import { readConsentState } from './consent';

export type TrackingEventName =
  | 'view_item'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'purchase';

export interface TrackingItem {
  /** Product variant SKU (matches `g:id` in /feed.xml and JSON-LD `sku`). */
  id: string;
  name?: string;
  quantity: number;
  /** Unit price in USD (display value only, never used for charging). */
  priceUsd?: number;
}

export interface StorefrontTrackingPayload {
  eventName: TrackingEventName;
  /** Optional override. For `purchase` this MUST be `purchase_${orderNumber}`. */
  eventId?: string;
  valueUsd: number;
  currency?: 'USD';
  items: TrackingItem[];
  /** Order number, used as GA4 `transaction_id` for purchases. */
  orderNumber?: string;
  email?: string;
}

export interface TrackingDispatchResult {
  eventId: string;
  dataLayer: boolean;
  fbq: boolean;
  ttq: boolean;
  server: boolean;
}

function randomSuffix(): string {
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj?.getRandomValues) {
    const bytes = new Uint8Array(6);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

/**
 * Deterministic event_id used to deduplicate browser pixels and server-side
 * CAPI / Events API calls. `purchase` ALWAYS yields `purchase_${orderNumber}`.
 * Other events yield `${eventName}_${uniqueKey}` when a key is supplied, otherwise
 * a unique random id.
 */
export function createTrackingEventId(
  eventName: TrackingEventName | string,
  uniqueKey?: string,
): string {
  const key = (uniqueKey ?? '').trim();
  if (eventName === 'purchase') {
    if (!key) {
      throw new Error('A purchase event_id requires the order number as uniqueKey.');
    }
    return `purchase_${key}`;
  }
  if (key) return `${eventName}_${key}`;
  return `${eventName}_${Date.now().toString(36)}${randomSuffix()}`;
}

const META_EVENT_NAMES: Record<TrackingEventName, string> = {
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  purchase: 'Purchase',
};

const TIKTOK_EVENT_NAMES: Record<TrackingEventName, string> = {
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  purchase: 'CompletePayment',
};

export function toMetaEventName(eventName: TrackingEventName): string {
  return META_EVENT_NAMES[eventName];
}

export function toTikTokEventName(eventName: TrackingEventName): string {
  return TIKTOK_EVENT_NAMES[eventName];
}

interface TrackingWindow {
  dataLayer?: Record<string, unknown>[];
  fbq?: (...args: unknown[]) => void;
  ttq?: { track?: (...args: unknown[]) => void };
  location?: { href?: string };
}

function getWindow(): TrackingWindow | null {
  const w = (globalThis as { window?: TrackingWindow }).window;
  return w ?? null;
}

function resolveEventId(payload: StorefrontTrackingPayload): string {
  if (payload.eventId) return payload.eventId;
  if (payload.eventName === 'purchase') {
    return createTrackingEventId('purchase', payload.orderNumber);
  }
  return createTrackingEventId(payload.eventName);
}

function buildContents(items: TrackingItem[]) {
  return items.map((item) => ({
    id: item.id,
    quantity: item.quantity,
    item_price: item.priceUsd,
  }));
}

/**
 * Consent-gated browser tracker.
 * - analytics granted  -> GA4 / GTM dataLayer push
 * - marketing granted  -> Meta Pixel + TikTok Pixel with the shared event_id and a
 *   non-blocking POST to /api/tracking/event (server-side CAPI / Events API).
 *   `purchase` is NOT posted from the browser: the payment finalizer already
 *   sends it server-side exactly once with the same `purchase_${orderNumber}` id.
 * - neither granted    -> nothing fires.
 */
export function trackStorefrontEvent(
  payload: StorefrontTrackingPayload,
): TrackingDispatchResult {
  const eventId = resolveEventId(payload);
  const result: TrackingDispatchResult = {
    eventId,
    dataLayer: false,
    fbq: false,
    ttq: false,
    server: false,
  };

  const win = getWindow();
  if (!win) return result;

  const consent = readConsentState();
  if (!consent.analytics && !consent.marketing) return result;

  const currency = 'USD';
  const value = Number.isFinite(payload.valueUsd) ? payload.valueUsd : 0;

  if (consent.analytics) {
    try {
      win.dataLayer = win.dataLayer ?? [];
      win.dataLayer.push({
        event: payload.eventName,
        event_id: eventId,
        ecommerce: {
          currency,
          value,
          ...(payload.orderNumber ? { transaction_id: payload.orderNumber } : {}),
          items: payload.items.map((item) => ({
            item_id: item.id,
            item_name: item.name,
            price: item.priceUsd,
            quantity: item.quantity,
          })),
        },
      });
      result.dataLayer = true;
    } catch {
      /* tracking must never break the storefront */
    }
  }

  if (consent.marketing) {
    const params = {
      value,
      currency,
      content_type: 'product',
      content_ids: payload.items.map((item) => item.id),
      contents: buildContents(payload.items),
      num_items: payload.items.reduce((sum, item) => sum + item.quantity, 0),
    };

    try {
      if (typeof win.fbq === 'function') {
        win.fbq('track', toMetaEventName(payload.eventName), params, {
          eventID: eventId,
        });
        result.fbq = true;
      }
    } catch {
      /* ignore pixel errors */
    }

    try {
      if (win.ttq && typeof win.ttq.track === 'function') {
        win.ttq.track(
          toTikTokEventName(payload.eventName),
          {
            value,
            currency,
            content_type: 'product',
            contents: payload.items.map((item) => ({
              content_id: item.id,
              content_name: item.name,
              quantity: item.quantity,
              price: item.priceUsd,
            })),
          },
          { event_id: eventId },
        );
        result.ttq = true;
      }
    } catch {
      /* ignore pixel errors */
    }

    if (payload.eventName !== 'purchase' && typeof fetch === 'function') {
      try {
        void fetch('/api/tracking/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            eventName: payload.eventName,
            eventId,
            valueUsd: value,
            currency,
            items: payload.items,
            email: payload.email,
            sourceUrl: win.location?.href,
            consentMarketing: true,
          }),
        }).catch(() => undefined);
        result.server = true;
      } catch {
        /* non-blocking */
      }
    }
  }

  return result;
}
