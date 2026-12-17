import type { CloudflareWorkerEnv } from '../env';
import {
  toMetaEventName,
  toTikTokEventName,
  type TrackingEventName,
  type TrackingItem,
} from './events';

export const META_GRAPH_API_VERSION = 'v21.0';
export const TIKTOK_EVENTS_API_URL =
  'https://business-api.tiktok.com/open_api/v1.3/event/track/';

export interface ServerTrackingInput {
  eventName: TrackingEventName;
  /** Must equal the browser pixel event_id (`purchase_${orderNumber}` for purchases). */
  eventId: string;
  valueUsd: number;
  currency?: 'USD';
  items: TrackingItem[];
  orderNumber?: string;
  email?: string | null;
  phone?: string | null;
  sourceUrl?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  /** Unix seconds. Defaults to now. */
  eventTime?: number;
}

export type TrackingSendResult =
  | { skipped: true }
  | { skipped?: false; ok: boolean; status?: number; error?: string };

export interface TrackingSendOptions {
  fetchImpl?: typeof fetch;
}

export type TrackingEnv = Pick<
  CloudflareWorkerEnv,
  | 'PUBLIC_META_PIXEL_ID'
  | 'META_CAPI_ACCESS_TOKEN'
  | 'META_TEST_EVENT_CODE'
  | 'PUBLIC_TIKTOK_PIXEL_ID'
  | 'TIKTOK_EVENTS_ACCESS_TOKEN'
  | 'TIKTOK_TEST_EVENT_CODE'
>;

/**
 * Normalizes (trim + lowercase) and SHA-256 hashes a PII value with Web Crypto
 * (Workers native). Returns `null` for empty input. Phone numbers: pass
 * `{ digitsOnly: true }` to strip all non-digit characters before hashing.
 */
export async function hashSha256Normalized(
  value: string | null | undefined,
  options: { digitsOnly?: boolean } = {},
): Promise<string | null> {
  if (value === null || value === undefined) return null;
  let normalized = value.trim().toLowerCase();
  if (options.digitsOnly) normalized = normalized.replace(/\D+/g, '');
  if (!normalized) return null;
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(normalized),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function buildMetaCapiPayload(
  input: ServerTrackingInput,
  options: { testEventCode?: string } = {},
) {
  const [em, ph] = await Promise.all([
    hashSha256Normalized(input.email),
    hashSha256Normalized(input.phone, { digitsOnly: true }),
  ]);

  const userData: Record<string, unknown> = {};
  if (em) userData.em = [em];
  if (ph) userData.ph = [ph];
  if (input.clientIp) userData.client_ip_address = input.clientIp;
  if (input.userAgent) userData.client_user_agent = input.userAgent;

  const customData: Record<string, unknown> = {
    currency: 'USD',
    value: round2(input.valueUsd),
    content_type: 'product',
    content_ids: input.items.map((item) => item.id),
    contents: input.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      item_price: item.priceUsd,
    })),
    num_items: input.items.reduce((sum, item) => sum + item.quantity, 0),
  };
  if (input.orderNumber) customData.order_id = input.orderNumber;

  const event: Record<string, unknown> = {
    event_name: toMetaEventName(input.eventName),
    event_time: input.eventTime ?? Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    action_source: 'website',
    user_data: userData,
    custom_data: customData,
  };
  if (input.sourceUrl) event.event_source_url = input.sourceUrl;

  const payload: { data: Record<string, unknown>[]; test_event_code?: string } = {
    data: [event],
  };
  if (options.testEventCode) payload.test_event_code = options.testEventCode;
  return payload;
}

export async function buildTikTokEventsPayload(
  input: ServerTrackingInput,
  options: { pixelCode: string; testEventCode?: string },
) {
  const [email, phone] = await Promise.all([
    hashSha256Normalized(input.email),
    hashSha256Normalized(input.phone, { digitsOnly: true }),
  ]);

  const user: Record<string, unknown> = {};
  if (email) user.email = email;
  if (phone) user.phone = phone;
  if (input.clientIp) user.ip = input.clientIp;
  if (input.userAgent) user.user_agent = input.userAgent;

  const properties: Record<string, unknown> = {
    currency: 'USD',
    value: round2(input.valueUsd),
    content_type: 'product',
    contents: input.items.map((item) => ({
      content_id: item.id,
      content_name: item.name,
      quantity: item.quantity,
      price: item.priceUsd,
    })),
  };
  if (input.orderNumber) properties.order_id = input.orderNumber;

  const event: Record<string, unknown> = {
    event: toTikTokEventName(input.eventName),
    event_time: input.eventTime ?? Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    user,
    properties,
  };
  if (input.sourceUrl) event.page = { url: input.sourceUrl };

  const payload: Record<string, unknown> = {
    event_source: 'web',
    event_source_id: options.pixelCode,
    data: [event],
  };
  if (options.testEventCode) payload.test_event_code = options.testEventCode;
  return payload;
}

export async function sendMetaCapiEvent(
  env: TrackingEnv,
  input: ServerTrackingInput,
  options: TrackingSendOptions = {},
): Promise<TrackingSendResult> {
  const pixelId = env.PUBLIC_META_PIXEL_ID?.trim();
  const token = env.META_CAPI_ACCESS_TOKEN?.trim();
  if (!pixelId || !token) return { skipped: true };

  try {
    const payload = await buildMetaCapiPayload(input, {
      testEventCode: env.META_TEST_EVENT_CODE?.trim() || undefined,
    });
    const doFetch = options.fetchImpl ?? fetch;
    const res = await doFetch(
      `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(pixelId)}/events`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, access_token: token }),
      },
    );
    return { ok: res.ok, status: res.status };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Meta CAPI request failed.',
    };
  }
}

export async function sendTikTokServerEvent(
  env: TrackingEnv,
  input: ServerTrackingInput,
  options: TrackingSendOptions = {},
): Promise<TrackingSendResult> {
  const pixelCode = env.PUBLIC_TIKTOK_PIXEL_ID?.trim();
  const token = env.TIKTOK_EVENTS_ACCESS_TOKEN?.trim();
  if (!pixelCode || !token) return { skipped: true };

  try {
    const payload = await buildTikTokEventsPayload(input, {
      pixelCode,
      testEventCode: env.TIKTOK_TEST_EVENT_CODE?.trim() || undefined,
    });
    const doFetch = options.fetchImpl ?? fetch;
    const res = await doFetch(TIKTOK_EVENTS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Access-Token': token },
      body: JSON.stringify(payload),
    });
    return { ok: res.ok, status: res.status };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : 'TikTok Events API request failed.',
    };
  }
}

/** Sends the event to Meta CAPI and TikTok Events API in parallel. Never throws. */
export async function dispatchServerTrackingEvent(
  env: TrackingEnv,
  input: ServerTrackingInput,
  options: TrackingSendOptions = {},
): Promise<{ meta: TrackingSendResult; tiktok: TrackingSendResult }> {
  const failed = (reason: unknown): TrackingSendResult => ({
    ok: false,
    error: reason instanceof Error ? reason.message : 'Tracking dispatch failed.',
  });
  const [meta, tiktok] = await Promise.allSettled([
    sendMetaCapiEvent(env, input, options),
    sendTikTokServerEvent(env, input, options),
  ]);
  return {
    meta: meta.status === 'fulfilled' ? meta.value : failed(meta.reason),
    tiktok: tiktok.status === 'fulfilled' ? tiktok.value : failed(tiktok.reason),
  };
}

const CLIENT_EVENT_NAMES: readonly TrackingEventName[] = [
  'view_item',
  'add_to_cart',
  'begin_checkout',
  'purchase',
];
const EVENT_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;

export type ClientTrackingBodyResult =
  | { ok: true; input: ServerTrackingInput }
  | { ok: false; error: string; status: number };

/**
 * Validates the JSON body of POST /api/tracking/event.
 * Rejects anything without `consentMarketing === true` (nothing is dispatched).
 */
export function parseClientTrackingBody(body: unknown): ClientTrackingBodyResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid JSON body.', status: 400 };
  }
  const b = body as Record<string, unknown>;

  if (b.consentMarketing !== true) {
    return { ok: false, error: 'Marketing consent not granted.', status: 403 };
  }
  if (
    typeof b.eventName !== 'string' ||
    !CLIENT_EVENT_NAMES.includes(b.eventName as TrackingEventName)
  ) {
    return { ok: false, error: 'Unsupported eventName.', status: 400 };
  }
  if (typeof b.eventId !== 'string' || !EVENT_ID_PATTERN.test(b.eventId)) {
    return { ok: false, error: 'Invalid eventId.', status: 400 };
  }
  if (
    typeof b.valueUsd !== 'number' ||
    !Number.isFinite(b.valueUsd) ||
    b.valueUsd < 0 ||
    b.valueUsd > 1_000_000
  ) {
    return { ok: false, error: 'Invalid valueUsd.', status: 400 };
  }
  if (b.currency !== undefined && b.currency !== 'USD') {
    return { ok: false, error: 'Only USD is supported.', status: 400 };
  }
  if (!Array.isArray(b.items) || b.items.length > 50) {
    return { ok: false, error: 'Invalid items.', status: 400 };
  }

  const items: TrackingItem[] = [];
  for (const raw of b.items as unknown[]) {
    const it = raw as Record<string, unknown> | null;
    if (
      !it ||
      typeof it.id !== 'string' ||
      !it.id ||
      it.id.length > 128 ||
      typeof it.quantity !== 'number' ||
      !Number.isInteger(it.quantity) ||
      it.quantity < 1 ||
      it.quantity > 999
    ) {
      return { ok: false, error: 'Invalid item.', status: 400 };
    }
    items.push({
      id: it.id,
      name: typeof it.name === 'string' ? it.name.slice(0, 200) : undefined,
      quantity: it.quantity,
      priceUsd:
        typeof it.priceUsd === 'number' && Number.isFinite(it.priceUsd) && it.priceUsd >= 0
          ? it.priceUsd
          : undefined,
    });
  }

  const email =
    typeof b.email === 'string' && b.email.length <= 254 ? b.email : undefined;
  const sourceUrl =
    typeof b.sourceUrl === 'string' && /^https?:\/\//i.test(b.sourceUrl)
      ? b.sourceUrl.slice(0, 2048)
      : undefined;

  return {
    ok: true,
    input: {
      eventName: b.eventName as TrackingEventName,
      eventId: b.eventId,
      valueUsd: b.valueUsd,
      currency: 'USD',
      items,
      email,
      sourceUrl,
    },
  };
}
