/// <reference types="@cloudflare/workers-types" />
import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import { runD1MaintenanceCleanup } from '../../../lib/maintenance/cleanup';
import { pullAllSapoInventoryToD1 } from '../../../lib/sapo/client';
import { applyLiveFxRates } from '../../../lib/utils/currency';

export const prerender = false;

const JSON_HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

interface ErApiResponse {
  result?: string;
  rates?: Record<string, number>;
}

async function refreshLiveUsdFxRates(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as ErApiResponse;
    if (data.result === 'success' && data.rates && typeof data.rates.EUR === 'number') {
      applyLiveFxRates(data.rates);
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function countPendingRestockAlerts(db?: D1Database): Promise<number> {
  if (!db) return 0;
  try {
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM back_in_stock_subscriptions b
         INNER JOIN product_variants v ON v.id = b.variant_id
         WHERE b.notified_at IS NULL
           AND v.stock_quantity > 0
           AND v.is_active = 1`,
      )
      .first<{ cnt: number }>();
    return Number(row?.cnt ?? 0);
  } catch {
    return 0;
  }
}

/**
 * Scheduled D1 cleanup, live USD FX refresh, and pending restock alert check.
 * Auth: `Authorization: Bearer <CRON_SECRET>` or `x-cron-secret: <CRON_SECRET>`.
 */
const handle: APIRoute = async ({ request }) => {
  const env = await getWorkerEnv();
  const secret = env.CRON_SECRET?.trim();
  if (!secret) {
    return json({ ok: false, error: 'CRON_SECRET is not configured.' }, 503);
  }

  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const provided = bearer ?? request.headers.get('x-cron-secret')?.trim() ?? '';
  if (!provided || !timingSafeEqual(provided, secret)) {
    return json({ ok: false, error: 'Unauthorized.' }, 401);
  }

  const [cleanup, fxRefreshed, pendingRestockAlerts, sapoInventorySync] = await Promise.all([
    runD1MaintenanceCleanup(),
    refreshLiveUsdFxRates(),
    countPendingRestockAlerts(env.DB),
    pullAllSapoInventoryToD1({ db: env.DB }).catch((err) => ({
      ok: false,
      skipped: false,
      pagesFetched: 0,
      sapoVariantsSeen: 0,
      matchedInD1: 0,
      stockUpdated: 0,
      unchanged: 0,
      message: err instanceof Error ? err.message : 'Sapo inventory pull failed.',
    })),
  ]);

  return json({ ok: true, cleanup, fxRefreshed, pendingRestockAlerts, sapoInventorySync });
};

export const GET = handle;
export const POST = handle;
