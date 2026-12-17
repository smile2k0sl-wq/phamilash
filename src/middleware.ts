import { defineMiddleware } from 'astro:middleware';

function isLocalHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.local')
  );
}

/**
 * Cloudflare Access Zero Trust guard for /mi-tam and /api/admin.
 * - Production (Cloudflare Workers): requires Cf-Access-Authenticated-User-Email header.
 * - Localhost dev: allows direct preview with a visible local-dev banner.
 */
export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  const isAdminPath =
    url.pathname.startsWith('/mi-tam') || url.pathname.startsWith('/api/admin');

  if (!isAdminPath) {
    return next();
  }

  const cfAccessEmail = request.headers.get('Cf-Access-Authenticated-User-Email');
  if (cfAccessEmail || isLocalHost(url.hostname)) {
    return next();
  }

  if (url.pathname.startsWith('/api/admin')) {
    return new Response(
      JSON.stringify({
        error:
          'Unauthorized: Protect /mi-tam and /api/admin with Cloudflare Access Zero Trust.',
      }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }

  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Admin Protected</title></head><body style="font-family:sans-serif;padding:48px;max-width:560px;margin:auto;color:#282828;"><h1>Cloudflare Access Required</h1><p>This admin portal is protected by Cloudflare Zero Trust Access. Please sign in through your configured Cloudflare Access policy.</p></body></html>`,
    {
      status: 401,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    },
  );
});
