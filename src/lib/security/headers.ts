import type { CloudflareWorkerEnv } from '../env';

/**
 * Dynamically composes Content-Security-Policy headers so external payment SDKs
 * and tracking domains are ONLY permitted when their respective feature flags
 * or public IDs are explicitly configured.
 */
export function buildContentSecurityPolicy(env: CloudflareWorkerEnv): string {
  const scriptSrc = ["'self'", "'unsafe-inline'"];
  const connectSrc = ["'self'", 'https://open.er-api.com'];
  const frameSrc = ["'self'"];
  const imgSrc = ["'self'", 'data:', 'blob:', 'https:'];
  const styleSrc = ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'];
  const fontSrc = ["'self'", 'data:', 'https://fonts.gstatic.com'];

  const isTrue = (v?: string) => (v ?? '').trim().toLowerCase() === 'true';

  if (isTrue(env.PAYPAL_ENABLED)) {
    scriptSrc.push('https://www.paypal.com', 'https://www.sandbox.paypal.com');
    connectSrc.push(
      'https://www.paypal.com',
      'https://www.sandbox.paypal.com',
      'https://api-m.paypal.com',
      'https://api-m.sandbox.paypal.com',
    );
    frameSrc.push('https://www.paypal.com', 'https://www.sandbox.paypal.com');
  }

  if (isTrue(env.STRIPE_ENABLED)) {
    scriptSrc.push('https://js.stripe.com');
    connectSrc.push('https://api.stripe.com', 'https://checkout.stripe.com');
    frameSrc.push('https://js.stripe.com', 'https://checkout.stripe.com');
  }

  if (isTrue(env.ONEPAY_ENABLED) && env.ONEPAY_BASE_URL?.trim()) {
    try {
      const origin = new URL(env.ONEPAY_BASE_URL.trim()).origin;
      connectSrc.push(origin);
      frameSrc.push(origin);
    } catch {
      /* ignore malformed URL */
    }
  }

  if (env.PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
    scriptSrc.push('https://challenges.cloudflare.com');
    connectSrc.push('https://challenges.cloudflare.com');
    frameSrc.push('https://challenges.cloudflare.com');
  }

  if (env.PUBLIC_GTM_ID?.trim() || env.PUBLIC_GA4_ID?.trim()) {
    scriptSrc.push('https://www.googletagmanager.com', 'https://www.google-analytics.com');
    connectSrc.push(
      'https://www.googletagmanager.com',
      'https://www.google-analytics.com',
      'https://analytics.google.com',
      'https://*.google-analytics.com',
    );
  }

  if (env.PUBLIC_META_PIXEL_ID?.trim()) {
    scriptSrc.push('https://connect.facebook.net');
    connectSrc.push('https://www.facebook.com', 'https://graph.facebook.com');
  }

  if (env.PUBLIC_TIKTOK_PIXEL_ID?.trim()) {
    scriptSrc.push('https://analytics.tiktok.com');
    connectSrc.push('https://analytics.tiktok.com');
  }

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    `style-src ${styleSrc.join(' ')}`,
    `font-src ${fontSrc.join(' ')}`,
    `img-src ${imgSrc.join(' ')}`,
    `connect-src ${connectSrc.join(' ')}`,
    `frame-src ${frameSrc.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https:",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function applySecurityHeaders(
  response: Response,
  url: URL,
  env: CloudflareWorkerEnv,
): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');
  headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(self)',
  );

  if (url.protocol === 'https:') {
    headers.set(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload',
    );
  }

  const contentType = (headers.get('content-type') ?? '').toLowerCase();
  if (contentType.includes('text/html')) {
    headers.set('Content-Security-Policy', buildContentSecurityPolicy(env));
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Verifies Origin / Referer header on browser state-changing API mutations
 * (`POST`, `PUT`, `PATCH`, `DELETE`) to defend against CSRF.
 * Server-to-server webhooks (`/api/webhooks/*`) and cron (`/api/cron/*`) are exempt
 * because they rely on cryptographic HMAC / Bearer secrets.
 */
export function verifySameOriginCsrf(request: Request, url: URL): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  if (
    url.pathname.startsWith('/api/webhooks/') ||
    url.pathname.startsWith('/api/cron/')
  ) {
    return true;
  }

  if (!url.pathname.startsWith('/api/')) {
    return true;
  }

  const originHeader = request.headers.get('origin')?.trim();
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      return originUrl.host.toLowerCase() === url.host.toLowerCase();
    } catch {
      return false;
    }
  }

  const refererHeader = request.headers.get('referer')?.trim();
  if (refererHeader) {
    try {
      const refUrl = new URL(refererHeader);
      return refUrl.host.toLowerCase() === url.host.toLowerCase();
    } catch {
      return false;
    }
  }

  // Allow non-browser CLI/curl requests lacking Origin/Referer headers only when
  // they do not carry an admin session cookie (prevents cookie-based CSRF).
  const hasCookie = Boolean(request.headers.get('cookie')?.includes('__phamilash_admin_session'));
  return !hasCookie;
}
