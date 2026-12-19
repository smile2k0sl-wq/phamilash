import { defineMiddleware } from 'astro:middleware';
import { getCloudflareEdgeCache } from './lib/cache/catalog-cache';
import {
  buildNormalizedHtmlCacheUrl,
  isPrivateNoStorePath,
  isPublicCacheableStorefrontRequest,
  PRIVATE_NO_STORE_CACHE_CONTROL,
  PUBLIC_HTML_CACHE_CONTROL,
  PUBLIC_HTML_CDN_CACHE_CONTROL,
} from './lib/cache/edge-headers';
import { getWorkerEnv } from './lib/env';
import {
  ADMIN_SESSION_COOKIE,
  parseCookieHeader,
  verifyAdminSessionToken,
} from './lib/security/admin-auth';
import {
  applySecurityHeaders,
  verifySameOriginCsrf,
} from './lib/security/headers';

function isLocalHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.local')
  );
}

const LOGIN_HTML = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><link rel="icon" type="image/svg+xml" href="/brand/phami-lash-favicon.svg?v=3"><title>Đăng nhập quản trị · Phami Lash</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f7f4f2;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#282828;padding:16px}
.card{width:100%;max-width:400px;background:#fff;border-radius:16px;box-shadow:0 10px 40px rgba(34,32,31,.12);overflow:hidden}
.head{background:#22201f;padding:28px 24px;text-align:center}.head img{height:44px;max-width:80%}
.body{padding:28px 24px}h1{margin:0 0 6px;font-size:20px}p{margin:0 0 20px;color:#6b6460;font-size:14px}
input{width:100%;height:44px;border:1px solid #d9d2ce;border-radius:8px;padding:0 14px;font-size:15px;outline:none}input:focus{border-color:#8f3855}
button{width:100%;height:44px;margin-top:14px;border:0;border-radius:8px;background:#8f3855;color:#fff;font-size:15px;font-weight:600;cursor:pointer}button:disabled{opacity:.6;cursor:wait}
#err{min-height:20px;margin-top:12px;color:#b3261e;font-size:13px}
</style></head><body>
<form class="card" id="f"><div class="head"><img src="/brand/phami-lash-refined-blush.svg" alt="Phami Lash"></div>
<div class="body"><h1>Đăng nhập quản trị</h1><p>Nhập mật khẩu để truy cập khu vực quản lý.</p>
<input id="p" type="password" placeholder="Mật khẩu quản trị" autocomplete="current-password" autofocus required>
<button id="b" type="submit">Đăng nhập</button><div id="err" role="alert"></div></div></form>
<script>
var f=document.getElementById('f'),p=document.getElementById('p'),b=document.getElementById('b'),e=document.getElementById('err');
f.addEventListener('submit',function(ev){ev.preventDefault();e.textContent='';b.disabled=true;
fetch('/api/admin/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({passcode:p.value})})
.then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d}})})
.then(function(x){if(x.ok&&x.d.ok){location.href='/mi-tam';}else{e.textContent=x.d.error||'Đăng nhập thất bại.';b.disabled=false;}})
.catch(function(){e.textContent='Không thể kết nối máy chủ.';b.disabled=false;});});
</script></body></html>`;

/**
 * Admin guard for /mi-tam and /api/admin.
 * Allows: Cloudflare Access identity, localhost dev, or a valid passcode session cookie.
 */
export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  // Canonical 301 redirect: www.phamilash.com -> phamilash.com
  if (url.hostname === 'www.phamilash.com') {
    return Response.redirect(
      `https://phamilash.com${url.pathname}${url.search}`,
      301,
    );
  }

  const env = await getWorkerEnv();

  // CSRF Origin protection for state-changing API mutations
  if (!verifySameOriginCsrf(request, url)) {
    return applySecurityHeaders(
      new Response(
        JSON.stringify({
          ok: false,
          code: 'CSRF_ORIGIN_MISMATCH',
          error: 'Cross-origin mutation request blocked.',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        },
      ),
      url,
      env,
    );
  }

  const isAdminPath =
    url.pathname.startsWith('/mi-tam') || url.pathname.startsWith('/api/admin');

  if (!isAdminPath || url.pathname === '/api/admin/auth') {
    const canEdgeCacheHtml =
      !isLocalHost(url.hostname) &&
      isPublicCacheableStorefrontRequest(request, url);
    const edgeCache = canEdgeCacheHtml ? getCloudflareEdgeCache() : null;
    const htmlCacheKey = edgeCache
      ? new Request(buildNormalizedHtmlCacheUrl(url), { method: 'GET' })
      : null;

    if (edgeCache && htmlCacheKey && request.method === 'GET') {
      try {
        const cachedHtml = await edgeCache.match(htmlCacheKey);
        if (cachedHtml) {
          return applySecurityHeaders(cachedHtml, url, env);
        }
      } catch {
        // Ignore Edge Cache lookup errors and render fresh
      }
    }

    const res = await next();
    const secured = applySecurityHeaders(res, url, env);

    if (canEdgeCacheHtml && secured.status === 200) {
      const contentType = secured.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) {
        // Buffer HTML once before caching to avoid ReadableStream.tee() backpressure stalls
        // on larger SSR product pages (>64KB) in Cloudflare Workers.
        const htmlBuffer = await secured.arrayBuffer();
        const headers = new Headers(secured.headers);
        headers.set('Cache-Control', PUBLIC_HTML_CACHE_CONTROL);
        headers.set('CDN-Cache-Control', PUBLIC_HTML_CDN_CACHE_CONTROL);
        headers.set('Content-Length', String(htmlBuffer.byteLength));

        if (edgeCache && htmlCacheKey && request.method === 'GET') {
          try {
            await edgeCache.put(
              htmlCacheKey,
              new Response(htmlBuffer, {
                status: secured.status,
                statusText: secured.statusText,
                headers,
              }),
            );
          } catch {
            // Ignore Edge Cache write errors
          }
        }
        return new Response(htmlBuffer, {
          status: secured.status,
          statusText: secured.statusText,
          headers,
        });
      }
    } else if (
      isPrivateNoStorePath(url.pathname) &&
      !secured.headers.has('Cache-Control')
    ) {
      const headers = new Headers(secured.headers);
      headers.set('Cache-Control', PRIVATE_NO_STORE_CACHE_CONTROL);
      return new Response(secured.body, {
        status: secured.status,
        statusText: secured.statusText,
        headers,
      });
    }

    return secured;
  }

  const cfAccessEmail = request.headers.get('Cf-Access-Authenticated-User-Email');
  if (cfAccessEmail || isLocalHost(url.hostname)) {
    const res = await next();
    return applySecurityHeaders(res, url, env);
  }

  const passcode = env.ADMIN_ACCESS_PASSCODE?.trim();
  if (passcode) {
    const token = parseCookieHeader(request.headers.get('cookie'), ADMIN_SESSION_COOKIE);
    if (await verifyAdminSessionToken(token, passcode)) {
      const res = await next();
      return applySecurityHeaders(res, url, env);
    }
  }

  if (url.pathname.startsWith('/api/admin')) {
    return applySecurityHeaders(
      new Response(
        JSON.stringify({
          error: 'Unauthorized: Sign in via Cloudflare Access or Admin Passcode.',
        }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        },
      ),
      url,
      env,
    );
  }

  if (passcode) {
    return applySecurityHeaders(
      new Response(LOGIN_HTML, {
        status: 401,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      }),
      url,
      env,
    );
  }

  return applySecurityHeaders(
    new Response(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Admin Protected</title></head><body style="font-family:sans-serif;padding:48px;max-width:560px;margin:auto;color:#282828;"><h1>Cloudflare Access Required</h1><p>This admin portal is protected by Cloudflare Zero Trust Access. Please sign in through your configured Cloudflare Access policy.</p></body></html>`,
      {
        status: 401,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      },
    ),
    url,
    env,
  );
});
