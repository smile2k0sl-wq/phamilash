import { ADMIN_SESSION_COOKIE, parseCookieHeader } from '../security/admin-auth';

export const PUBLIC_HTML_CACHE_CONTROL =
  'public, max-age=60, s-maxage=300, stale-while-revalidate=3600, stale-if-error=86400';

export const PUBLIC_HTML_CDN_CACHE_CONTROL =
  'public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400';

export const PRIVATE_NO_STORE_CACHE_CONTROL = 'private, no-store';

const STRIPPED_TRACKING_PARAM_EXACT = new Set([
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
  'ttclid',
  'msclkid',
  'twclid',
  'yclid',
  'igshid',
  'srsltid',
  'mc_cid',
  'mc_eid',
  '_gl',
  '_ga',
  'ref',
]);

/**
 * Strips ad/analytics tracking query parameters (`utm_*`, `fbclid`, `gclid`, `ttclid`, etc.)
 * and canonicalizes remaining storefront query parameters so ad clicks share a single Edge Cache entry.
 */
export function buildNormalizedHtmlCacheUrl(url: URL): string {
  if (!url.search) {
    return `${url.origin}${url.pathname}`;
  }
  const kept: Array<[string, string]> = [];
  for (const [rawKey, value] of url.searchParams.entries()) {
    const key = rawKey.toLowerCase();
    if (key.startsWith('utm_') || STRIPPED_TRACKING_PARAM_EXACT.has(key)) {
      continue;
    }
    kept.push([rawKey, value]);
  }
  if (kept.length === 0) {
    return `${url.origin}${url.pathname}`;
  }
  kept.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const qs = new URLSearchParams(kept).toString();
  return `${url.origin}${url.pathname}?${qs}`;
}

/**
 * Returns true if the request is a public, cookie-independent storefront HTML page
 * safe to cache at Cloudflare Edge POPs (reduces D1 + Workers usage by 90%–99%
 * and enables 24h stale-if-error protection against HTTP 500).
 */
export function isPublicCacheableStorefrontRequest(
  request: Request,
  url: URL,
): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return false;
  }

  // Never serve cached HTML to authenticated admins so edits appear in 0s
  if (request.headers.get('Cf-Access-Authenticated-User-Email')) {
    return false;
  }
  const adminToken = parseCookieHeader(
    request.headers.get('cookie'),
    ADMIN_SESSION_COOKIE,
  );
  if (adminToken) {
    return false;
  }

  const p = url.pathname;
  if (p === '/') return true;
  if (p.startsWith('/collections/')) return true;
  if (p.startsWith('/products/')) return true;
  if (p.startsWith('/blogs/')) return true;
  if (p.startsWith('/pages/') && p !== '/pages/track-order') return true;
  return false;
}

/**
 * Returns true if the path handles private/transactional user or admin state
 * and must strictly emit `private, no-store`.
 */
export function isPrivateNoStorePath(pathname: string): boolean {
  return (
    pathname === '/cart' ||
    pathname === '/search' ||
    pathname === '/pages/track-order' ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/mi-tam')
  );
}
