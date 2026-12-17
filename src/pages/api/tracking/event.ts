import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  dispatchServerTrackingEvent,
  parseClientTrackingBody,
} from '../../../lib/tracking/server';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const parsed = parseClientTrackingBody(body);
  if (!parsed.ok) {
    return json({ ok: false, error: parsed.error }, parsed.status);
  }

  // Purchases are sent exactly once by the payment finalizer (server-authoritative,
  // event_id = purchase_${orderNumber}); never trust a browser-supplied purchase.
  if (parsed.input.eventName === 'purchase') {
    return json({ ok: true, skipped: 'purchase_is_server_authoritative' }, 200);
  }

  let ip: string | null = request.headers.get('cf-connecting-ip');
  if (!ip) {
    try {
      ip = clientAddress ?? null;
    } catch {
      ip = null;
    }
  }

  try {
    const env = await getWorkerEnv();
    const result = await dispatchServerTrackingEvent(env, {
      ...parsed.input,
      clientIp: ip,
      userAgent: request.headers.get('user-agent'),
    });
    return json(
      {
        ok: true,
        eventId: parsed.input.eventId,
        meta: 'skipped' in result.meta && result.meta.skipped ? 'skipped' : 'sent',
        tiktok:
          'skipped' in result.tiktok && result.tiktok.skipped ? 'skipped' : 'sent',
      },
      202,
    );
  } catch {
    return json({ ok: true, eventId: parsed.input.eventId }, 202);
  }
};
