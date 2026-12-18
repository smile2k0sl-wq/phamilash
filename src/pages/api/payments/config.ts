import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import { buildPaymentsConfigSnapshot } from '../../../lib/payments';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const env = await getWorkerEnv();

  // Optional D1 override for OnePAY USD -> VND settlement rate (managed in /mi-tam)
  let dbVndRate: number | null = null;
  if (env.DB) {
    try {
      const row = await env.DB
        .prepare("SELECT value_json FROM site_settings WHERE key = 'onepay_usd_to_vnd_rate'")
        .first<{ value_json: string }>();
      if (row?.value_json) {
        const parsed = Number(JSON.parse(row.value_json));
        if (Number.isFinite(parsed) && parsed >= 1000) dbVndRate = parsed;
      }
    } catch {
      /* fallback to env rate */
    }
  }

  const snapshot = buildPaymentsConfigSnapshot(env, url.hostname, {
    usdToVndRateOverride: dbVndRate,
  });

  return new Response(JSON.stringify(snapshot), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
};
