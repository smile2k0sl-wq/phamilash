import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const env = await getWorkerEnv();
  if (!env.MEDIA_BUCKET) {
    return json({ ok: true, items: [], truncated: false });
  }
  const prefix = url.searchParams.get('prefix') ?? 'products/';
  const cursor = url.searchParams.get('cursor') ?? undefined;
  const rawLimit = Number(url.searchParams.get('limit') ?? 50);
  const limit = Math.max(1, Math.min(100, Number.isFinite(rawLimit) ? rawLimit : 50));

  try {
    const listed = await env.MEDIA_BUCKET.list({ prefix, cursor, limit });
    const items = listed.objects.map((o) => ({
      key: o.key,
      url: '/api/media/' + o.key,
      size: o.size,
      uploaded: o.uploaded.toISOString(),
    }));
    return json({
      ok: true,
      items,
      truncated: listed.truncated,
      cursor: listed.truncated ? listed.cursor : undefined,
    });
  } catch (err) {
    return json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to list media.' },
      500,
    );
  }
};

export const DELETE: APIRoute = async ({ url }) => {
  const key = (url.searchParams.get('key') ?? '').trim();
  if (!key || key.includes('..') || key.startsWith('/')) {
    return json({ ok: false, error: 'Invalid media key.' }, 400);
  }
  const env = await getWorkerEnv();
  if (!env.MEDIA_BUCKET) {
    return json({ ok: false, error: 'MEDIA_BUCKET is not configured.' }, 503);
  }
  try {
    await env.MEDIA_BUCKET.delete(key);
    return json({ ok: true });
  } catch (err) {
    return json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to delete media.' },
      500,
    );
  }
};
