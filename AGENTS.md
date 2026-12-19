# AGENTS.md — Phamilash Global E-Commerce

## Single Source of Truth & Session Startup (Director / Multi-Agent Playbook)
1. Always read `MASTER-BRIEF-LASH-GLOBAL.md`, `docs/HANDOFF.md`, and `docs/ROADMAP-VI.md` before planning or modifying code. If any instruction, skill, or plugin conflicts with `MASTER-BRIEF-LASH-GLOBAL.md`, the Master Brief takes precedence.
2. **Owner Profile:** Non-technical business owner managing this project via AI agents and preparing to hand over day-to-day operations to his sister (legal HKD owner). Explain options and actions in clear, practical Vietnamese without jargon, and automate repetitive tasks wherever possible.

## Language & Communication Rules
- Communicate with the project owner in **Vietnamese**.
- Write all source code, storefront UI copy, identifiers, file names, comments, and git commits in **English (EN)** only (single-language international storefront).
- Admin portal at `/mi-tam` is **100% Vietnamese UI**; `/admin` must stay `404` to deter scanners.

## Active MOIT Legal Freeze Rule (`online.gov.vn`)
- `phamilash.com` has been submitted to Vietnam MOIT (`online.gov.vn`, status `Chờ duyệt`).
- **DO NOT MODIFY** the 5 policy pages (`Shipping Policy`, `Return & Refund Policy`, `Privacy Policy`, `Terms of Service`, `Contact Us`), the Footer `COMPANY INFORMATION` (HKD) block, or the 4 honest payment badges (`PayPal`, `Visa`, `Mastercard`, `American Express`) until the owner confirms MOIT approval. If any requested UI edit touches these areas, flag it immediately and defer until after approval.
- Keep all legal entity info centralized in `src/lib/data/legal.ts` (zero hardcoded copies; zero references to `dungcunoimi.vn`).
- Always use the clean non-`®` brand logos (`public/brand/phami-lash-refined-blush.svg` & `phami-lash-refined-burgundy.png`); never reintroduce `®` logos.

## Architecture Rules (100% Cloudflare Free)
- Stack: Astro (SSR via `@astrojs/cloudflare` v15) + TypeScript (strict) + Tailwind CSS v4 + React 19 Islands + Lucide React + Drizzle ORM + Cloudflare Workers / D1 / R2 / KV (`SESSION`) / Workers AI Free / Zero Trust Access / Turnstile / Resend Free.
- Data Layer uses the Adapter Pattern (`CommerceRepository` with `MockRepository` and `D1Repository`, switched via `DATA_SOURCE=mock | d1`). Any new repository method must be implemented in BOTH repositories.
- Never trust client-supplied prices, currencies, or totals. Cart stores only `variantId`, `quantity`, and `orderNote`; all USD pricing and inventory checks happen server-side from D1.
- Base pricing is strictly **USD (`price_usd_cents`)**; other currencies are display-only estimates. All orders are charged in USD.
- Keep brand visual identity isolated in `src/styles/tokens.css` and toggleable UI modules behind `src/lib/feature-flags.ts`.

## UI / UX & Responsive QA Guardrails (Mandatory)
- **Mandatory Full-Width Multi-Screen Layout:** Every storefront page and admin view MUST use full-width fluid containers (`w-full px-4 sm:px-6 lg:px-10 xl:px-12`), filling wider viewports with balanced multi-column grids/sidebars (never narrow boxed center columns or stretched cards).
- **Unified Spacing, Radius & Control Scale:** Keep spacing (`px-4 sm:px-6 lg:px-10 xl:px-12`), card radii (`rounded-2xl` storefront / `rounded-xl` admin), input/select controls (`rounded-lg`, uniform height `h-10` in admin / `h-12` in storefront, consistent padding `px-3.5` and `pr-8` on selects) 100% consistent across all pages and components.
- **Anti-Overflow Guardrail:** Never place action buttons inside narrow fixed-column grids that clip button text; always use `whitespace-nowrap shrink-0` on buttons paired with `flex-wrap` or responsive multi-row grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). Align inline form rows with `items-end` and concise single-line labels (`truncate`), wrap every data `<table>` in `overflow-x-auto`, and enforce horizontal multi-column layouts on desktop for receipts/cards.
- **Official Brand, Social & Payment Icons Only:** Always use official SVG brand/payment icons from `public/icons/payments/` and `src/components/icons/BrandIcons.tsx` — never substitute generic Lucide icons (`CreditCard`, `Phone`, etc.) for named payment gateways or social platforms.
- **Zero Technical Leaks to Customers:** Never display internal IDs or technical jargon (`Sapo ID`, `Sapo SKU`, `STOCK-SYNCED`, `D1`, `IPN`, `SKU:` chips) in customer-facing storefront views, Thank-You receipts, printable invoices, or order tracking.

## Production Engineering Lessons (Cloudflare Free, D1, Cache & Sapo)
- **D1 Rows Read Discipline (5M/day Free Limit):**
  - Never wrap indexed columns in SQLite functions inside `WHERE` (e.g., `WHERE UPPER(sapo_sku) = ...` disables indexes and causes full 3,215-row table scans!). Always query exact indexed columns (`sapo_variant_id`, `sapo_sku`, `sku`, `customer_email`, `order_number`) using batched `IN (...)` queries.
  - Never execute N+1 queries in loops (`calculateServerCart` uses cached catalog + 1 single `getInventoryByVariantIds` query) and never fetch entire `orders` tables for single-customer routes (`/api/account/orders` uses `getOrdersByEmail`).
- **3-Tier Cache + Anti-500 Stale-If-Error Shield:**
  - Preserve `cachedCatalogRead` (`src/lib/cache/catalog-cache.ts`: L1 Worker RAM 60s → L2 Edge `caches.default` 5m → L3 KV `SESSION` 30m fresh / 24h stale-if-error fallback) and `buildNormalizedHtmlCacheUrl` (`src/lib/cache/edge-headers.ts`: strips `utm_*`, `fbclid`, `gclid`, `ttclid`, etc.).
- **No `ReadableStream.tee()` Deadlock in Middleware:**
  - In `src/middleware.ts`, ALWAYS buffer `text/html` responses via `await secured.arrayBuffer()` before calling `edgeCache.put(...)`. NEVER call `edgeCache.put(key, res.clone())` on an unbuffered Astro SSR stream — pages >64KB (such as multi-variant PDPs) will hit Web Streams backpressure deadlock and hang/timeout!
- **Variant Integrity & Lean HTML Budget (`<100 KB` target):**
  - Currently `SmartProductCard` passes its in-memory `product` prop directly into `QuickViewModal`, which inflated `/` HTML to `1.14 MB` and `/collections/all` to `3.03 MB` after importing 250 products / 3,215 variants.
  - **NEVER** blindly truncate `variants` without wiring an on-demand fetch (it causes `"2 options available"` regression). Instead, the proper architectural upgrade (Priority #0 in `ROADMAP-VI.md` A3) is: add `GET /api/products/[slug]` (edge-cached) so `QuickViewModal` loads full variants on open, and pass lightweight card summaries (`variantCount`, min/compare prices, facet values) to Homepage / Collection / PDP related cards so HTML drops below `100 KB`.
- **Sapo POS 2-Way Inventory-Only Contract (Strict):**
  - **NEVER push website orders to Sapo** (owner forbids it to avoid mixing international web orders with Shopee/TikTok/domestic POS orders).
  - Sapo webhooks (`src/pages/api/webhooks/sapo.ts` + `src/lib/sapo/catalog-sync.ts`) ONLY update `stock_quantity` on existing variants (never overwrite manual `/mi-tam` English titles, USD prices, images, or SEO), auto-import new export-safe items as `draft` (filtering liquids/glues/batteries), skip unchanged stock writes, and ONLY invalidate `products` cache when a variant crosses the `0 ↔ >0` stock boundary.
  - Paid orders deduct Sapo stock exactly once via `markOrderPaidAtomic` → `adjustSapoInventoryForOrder`.

## Payments & Security Contract
- Keep `PAYPAL_ENABLED=false`, `STRIPE_ENABLED=false`, `ONEPAY_ENABLED=false`, `CHECKOUT_INQUIRY_FALLBACK=true` in `wrangler.toml` until the owner supplies live credentials and explicitly asks to enable them.
- Never build self-hosted card input forms (maintain PCI isolation via hosted PayPal/OnePAY/Stripe flows). Verify all webhook/IPN signatures server-side via Web Crypto with `payment_webhook_events` deduplication. Never enable local payment simulators on production domains.
- Enforce `checkRateLimit` + `readJsonBodyLimited` on all public APIs (plus Turnstile + honeypot on public forms), CSRF same-origin checks in middleware, and redact PII/secrets in logs (`src/lib/security/redact.ts`).

## Build, Verification & Deployment Workflow (Windows + Wrangler)
1. **Verify before every deploy:** Run `npx.cmd tsc --noEmit` (0 errors) → `npm.cmd run test` (Vitest 100% pass) → `npm.cmd run build`.
2. **Pure Wrangler Deploy ONLY (NEVER `cf deploy`):** `@astrojs/cloudflare` v15 builds into `.cloudflare/output/v1/workers/default/`. Copy that folder into `dist/worker`, delete `.cloudflare/output`, then deploy with `npx.cmd wrangler deploy --config wrangler.toml`.
3. **Cloudflare Dashboard Wirefilter Note:** In Dashboard WAF Custom Rules, `contains` is an infix operator (`field contains "val"`), NOT a function call.

## Governance & Safety
- Never touch `dungcunoimi.vn` or iNET hosting.
- Never request or commit secrets/API keys or `data-import/`; use `.dev.vars` locally and `wrangler secret put` in Cloudflare.
- Document every installed library, starter template, plugin, or skill in `docs/DECISIONS.md`.
- Update `docs/HANDOFF.md` and `docs/ROADMAP-VI.md` at the end of every work session and push cleanly to GitHub `main`.
