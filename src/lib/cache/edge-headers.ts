import { ADMIN_SESSION_COOKIE, parseCookieHeader } from '../security/admin-auth';

export const PUBLIC_HTML_CACHE_CONTROL =
  'public, max-age=60, s-maxage=300, stale-while-revalidate=3600, stale-if-error=86400';

export const PUBLIC_HTML_CDN_CACHE_CONTROL =
  'public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400';

export const PRIVATE_NO_STORE_CACHE_CONTROL = 'private, no-store';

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
