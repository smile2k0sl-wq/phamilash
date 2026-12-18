# Cloudflare Free Maximization & Anti-500 Architecture (`phamilash.com`)

> Target: Run `phamilash.com` reliably on **100% Cloudflare Free ($0/month)** for 20,000–50,000 real daily visits with **<40ms Edge TTFB**, **zero HTTP 500 D1 quota outages**, and **full Google/TikTok/Facebook bot crawlability**.

---

## 1. Already Automated in Code (Zero Dashboard Setup Needed)

1. **3-Tier D1 Catalog Cache (`src/lib/cache/catalog-cache.ts`):**
   - **L1 Worker RAM (60s):** 0 D1 reads, 0 Edge Cache reads, 0 KV reads.
   - **L2 Cloudflare Edge Cache API (`caches.default`, 5m):** Unlimited & Free at Cloudflare POPs (0 D1 reads, 0 KV reads).
   - **L3 Cloudflare KV `SESSION` (30m fresh / 24h retention):** <200 KV writes/day (vs 1,000 Free daily limit) + **24-hour Stale-If-Error anti-500 fallback** if D1 ever hits a transient error or daily limit.
   - **In-flight request coalescing:** Concurrent cold-start requests share 1 single D1 query.
   - **Instant invalidation:** Every mutation in `/mi-tam` (Products, Variants, Categories, Settings, Reviews, Blog, Bulk Actions, CSV Import, Sapo Sync) and `/api/webhooks/sapo` immediately clears L1 + L2 + L3 caches.
2. **Edge HTML Caching + `stale-if-error=86400` (`src/lib/cache/edge-headers.ts`, `src/middleware.ts`):**
   - Public storefront routes (`/`, `/collections/*`, `/products/*`, `/blogs/*`, `/pages/*` except `/pages/track-order`) emit:
     `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=3600, stale-if-error=86400`
     `CDN-Cache-Control: public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400`
   - Authenticated admin sessions (`__phamilash_admin_session` cookie or Cloudflare Access) bypass HTML cache automatically so edits appear in 0s.
   - Transactional/private routes (`/cart`, `/checkout*`, `/account*`, `/mi-tam*`, `/pages/track-order`) strictly emit `private, no-store`.
3. **Edge-Cached R2 Media Proxy (`src/pages/api/media/[...key].ts`):**
   - Uses `caches.default` + `ETag` `304 Not Modified` + `Cache-Control: public, max-age=31536000, immutable` so repeated image requests do **0 R2 reads**.
4. **Fast-Path D1 Bootstrap (`src/db/bootstrap.ts`):**
   - Verifies schema in 1 single row read (`SELECT 1 FROM categories LIMIT 1`) instead of executing 16 DDL statements on every Worker cold start.
5. **Admin Overview Short L1 Cache (`src/pages/api/admin/overview.ts`):**
   - 60s isolate RAM cache on `/api/admin/overview` (auto-cleared on any write or explicit `?fresh=1` reload).
6. **Edge-Cached Feeds & Search (`/sitemap.xml`, `/feed.xml`, `/api/search`):**
   - `s-maxage=3600, stale-while-revalidate=86400` on XML feeds and `s-maxage=120` on predictive search.

---

## 2. One-Time Cloudflare Dashboard Setup (3 Minutes — Cannot Be Done via Wrangler CLI)

> Wrangler CLI manages Workers, D1, KV, R2, and Secrets, but **Zone-level Cache Rules, WAF Rules, and Bot Fight Mode** must be toggled once in the Cloudflare Dashboard for `phamilash.com`. All rules below are **100% Free**.

### Step A — Enable 2 Free Cache Rules (Slashes Workers Requests by 90%–99%)
Go to **Cloudflare Dashboard → `phamilash.com` → Caching → Cache Rules → Create rule**:

1. **Rule 1: `Cache R2 Product Media (1 Year)`**
   - **When incoming requests match:** Custom filter expression:
     ```text
     (starts_with(http.request.uri.path, "/api/media/"))
     ```
   - **Cache eligibility:** `Eligible for cache`
   - **Edge TTL:** `Use cache-control header if present, bypass cache if not` (or Override: `1 year`)
   - **Browser TTL:** `Respect origin TTL`
   - *Result:* All product/banner/blog images are served directly from Cloudflare Edge CDN with **0 Worker invocations**.

2. **Rule 2: `Cache Public Storefront HTML & Feeds`**
   - **When incoming requests match:** Custom filter expression:
     ```text
     (
       http.request.method eq "GET" and
       not http.cookie contains "__phamilash_admin_session" and
       (
         http.request.uri.path eq "/" or
         starts_with(http.request.uri.path, "/collections/") or
         starts_with(http.request.uri.path, "/products/") or
         starts_with(http.request.uri.path, "/blogs/") or
         (starts_with(http.request.uri.path, "/pages/") and http.request.uri.path ne "/pages/track-order") or
         http.request.uri.path eq "/sitemap.xml" or
         http.request.uri.path eq "/feed.xml"
       )
     )
     ```
   - **Cache eligibility:** `Eligible for cache`
   - **Edge TTL:** `Use cache-control header if present, bypass cache if not`
   - **Serve stale content while updating:** `On`
   - *Result:* Googlebot and international shoppers receive Edge-cached HTML in `<40ms` with **0 Worker requests & 0 D1 reads**, plus 24h `stale-if-error` protection!

### Step B — Enable Free Bot Protection (Cuts 50%–70% Junk Traffic Before Workers)
Go to **Cloudflare Dashboard → `phamilash.com` → Security → Bots**:
- Toggle **Bot Fight Mode**: `ON`
- Toggle **Block AI Scrapers and Crawlers**: `ON`

### Step C — Add 2 Free WAF Custom Rules (Blocks Scanners & Scraper Bots at Edge)
Go to **Cloudflare Dashboard → `phamilash.com` → Security → WAF → Custom rules → Create rule**:

1. **Rule 1: `Block Vulnerability Scanners (WP/PHP/.env)`**
   - **Expression:**
     ```text
     (
       starts_with(http.request.uri.path, "/wp-") or
       ends_with(http.request.uri.path, ".php") or
       contains(http.request.uri.path, "/.env") or
       http.request.uri.path eq "/xmlrpc.php" or
       http.request.uri.path eq "/admin" or
       starts_with(http.request.uri.path, "/admin/")
     )
     ```
   - **Action:** `Block`

2. **Rule 2: `Block Aggressive SEO Scrapers (Keep Google/Bing/Social Bots)`**
   - **Expression:**
     ```text
     (
       not cf.client.bot and
       (
         contains(lower(http.user_agent), "ahrefsbot") or
         contains(lower(http.user_agent), "semrushbot") or
         contains(lower(http.user_agent), "mj12bot") or
         contains(lower(http.user_agent), "dotbot") or
         contains(lower(http.user_agent), "blexbot") or
         contains(lower(http.user_agent), "bytespider") or
         contains(lower(http.user_agent), "petalbot") or
         contains(lower(http.user_agent), "dataforseobot")
       )
     )
     ```
   - **Action:** `Block`
   - *Note:* `not cf.client.bot` guarantees verified Googlebot, Bingbot, Facebook, TikTok, and Pinterest crawlers are NEVER blocked.

---

## 3. When to Consider Upgrading to Workers Paid ($5/month)
- With Sections 1 + 2 enabled, **Cloudflare Free ($0/month)** safely handles **20,000–50,000 real daily visits**.
- Once daily order volume grows consistently (e.g. 20–50+ paid orders/day from heavy Ads), upgrading to **Workers Paid ($5/month)** removes the D1 5M/day hard cap and unlocks **25 Billion D1 rows read/month + 10M Workers requests/month**.
