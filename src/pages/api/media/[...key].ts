import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';

export const GET: APIRoute = async ({ params }) => {
  const rawKey = params.key;
  if (!rawKey) {
    return new Response('Not found', { status: 404 });
  }

  let key = rawKey.replace(/^\/+/, '');
  try {
    key = decodeURIComponent(key);
  } catch {
    // Keep rawKey if malformed encoding
  }

  const env = await getWorkerEnv();
  if (!env.MEDIA_BUCKET) {
    return new Response('R2 MEDIA_BUCKET not configured', { status: 503 });
  }

  const obj = await env.MEDIA_BUCKET.get(key);
  if (!obj) {
    return new Response('Media file not found', { status: 404 });
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  const lower = key.toLowerCase();
  if (!headers.has('Content-Type') || headers.get('Content-Type') === 'application/octet-stream') {
    if (lower.endsWith('.webp')) {
      headers.set('Content-Type', 'image/webp');
    } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      headers.set('Content-Type', 'image/jpeg');
    } else if (lower.endsWith('.png')) {
      headers.set('Content-Type', 'image/png');
    } else if (lower.endsWith('.svg')) {
      headers.set('Content-Type', 'image/svg+xml');
    } else if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/octet-stream');
    }
  }
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);

  return new Response(obj.body as BodyInit, { status: 200, headers });
};
