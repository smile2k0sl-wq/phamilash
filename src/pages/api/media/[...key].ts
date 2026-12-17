import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';

export const GET: APIRoute = async ({ params }) => {
  const key = params.key;
  if (!key) {
    return new Response('Not found', { status: 404 });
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
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream');
  }
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);

  return new Response(obj.body as BodyInit, { status: 200, headers });
};
