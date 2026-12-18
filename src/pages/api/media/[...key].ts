import type { APIRoute } from 'astro';
import { getCloudflareEdgeCache } from '../../../lib/cache/catalog-cache';
import { getWorkerEnv } from '../../../lib/env';

const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

export const GET: APIRoute = async ({ params, request, url }) => {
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

  // Edge Cache lookup (UNLIMITED & FREE in Cloudflare POPs -> 0 R2 reads on hit)
  const edgeCache = getCloudflareEdgeCache();
  const normalizedCacheUrl = `${url.origin}${url.pathname}`;
  const cacheReq = new Request(normalizedCacheUrl, { method: 'GET' });

  if (edgeCache) {
    try {
      const cached = await edgeCache.match(cacheReq);
      if (cached) {
        const clientEtag = request.headers.get('if-none-match');
        const cachedEtag = cached.headers.get('etag');
        if (clientEtag && cachedEtag && clientEtag === cachedEtag) {
          return new Response(null, {
            status: 304,
            headers: {
              ETag: cachedEtag,
              'Cache-Control': IMMUTABLE_CACHE_CONTROL,
              'CDN-Cache-Control': IMMUTABLE_CACHE_CONTROL,
            },
          });
        }
        return cached;
      }
    } catch {
      // Fall through to R2 lookup
    }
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
  headers.set('Cache-Control', IMMUTABLE_CACHE_CONTROL);
  headers.set('CDN-Cache-Control', IMMUTABLE_CACHE_CONTROL);
  headers.set('ETag', obj.httpEtag);

  const response = new Response(obj.body as BodyInit, { status: 200, headers });

  if (edgeCache) {
    try {
      await edgeCache.put(cacheReq, response.clone());
    } catch {
      // Ignore edge cache put errors
    }
  }

  return response;
};
