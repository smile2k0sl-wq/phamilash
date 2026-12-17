# Project Roadmap & Milestone Tracker (`docs/TASKS.md`)

## Phase 0 & Phase 1 — 4-Milestone Execution Plan (Mock Prototype)

### Milestone 1 — Audit, Scaffold, Design Tokens, Schema & Mock Data (Completed)
- [x] Save Single Source of Truth (`MASTER-BRIEF-LASH-GLOBAL.md`, `AGENTS.md`, `CLAUDE.md`)
- [x] Live UI/UX & visual audit of `https://lostartistrylash.com/` -> `docs/REFERENCE-AUDIT.md`
- [x] Initialize clean Astro + Cloudflare Workers + Tailwind CSS v4 + React Islands + TypeScript + Lucide + Radix + Embla + Drizzle + Vitest + Playwright
- [x] Define Drizzle D1 schema (`src/db/schema.ts`) including `sibling_group_id`, variants, reviews, orders, coupons, settings
- [x] Define Feature Flags (`src/lib/feature-flags.ts`)
- [x] Build `CommerceRepository` adapter + `MockRepository` + 21 lash products (`src/db/seed.ts`) with Sibling Product Linking (`Fan Type × Color`) & 3-axis Variant Matrix (`Dimension × Curl × Length`)
- [x] Build USD pricing, multi-currency conversion, regional Free Shipping zones, tiered discounts, and zero-trust server cart pricing engine
- [x] Build `/api/inventory` and `/api/health` Worker routes
- [x] Finalize `src/styles/tokens.css` & `src/styles/global.css` from audit measurements
- [x] Generate clean local SVG catalog visuals (`public/images/`) and Milestone 1 verification storefront preview on `localhost`
- [x] Pass Vitest unit tests (`tests/unit/*`)
- [x] Verify `astro build`, `typecheck`, update `docs/HANDOFF.md`, and run local server for owner approval

### Milestone 2 — Global Shell, Cart Drawer & 13 Homepage Sections (Completed)
- [x] Top Cross-Brand Bar (flagged) + Announcement Bar
- [x] Main Header + Multi-column Mega Menu (`SALE`, `LASHES`, `LIQUIDS`, `TWEEZERS`, `ACCESSORIES`, `AFTERCARE`, `DIY`, `TRAINING`, `BROWS + LIFTS`, `DIGITAL LASH TRY-ON`) + Mobile Drawer Menu
- [x] Predictive Search Overlay (3 groups: Products / Collections / Articles via `/api/search`)
- [x] Country/Currency Selector synced globally (204 countries/territories, US & Canada pinned + A–Z searchable popover in Header, Footer & Mobile Menu)
- [x] Slide-out Cart Drawer (Regional Free Shipping Progress Bar, Tiered Pricing badge, Order Note sub-drawer, Coupon, Cart Upsell, USD checkout disclosure via `/api/cart`)
- [x] Full 13 Homepage Sections matching `lostartistrylash.com` order (including Featured Product Inline Section #11 with Gallery Zoom, BNPL, Sibling Switcher, Variant Matrix, Local Pickup, Share)
- [x] Footer (Company, Newsletter via `/api/newsletter`, Follow Us, Help, Currency Selector, Payment badges) + Quick View Modal + Notify Me Modal (`/api/notify`) + BNPL Modal + Pickup Drawer + Welcome Popup & Floating Widgets (flagged)

### Milestone 3 — Collections & Product Detail Page (PDP) (Completed)
- [x] `/collections/[slug]` with Smart Product Card (1-variant `+ Add to cart` vs multi-variant `Quick view`, color count, `From $XX`, `Save XX%`, hover image swap ready)
- [x] All 8 sort modes + URL-synced facet filters (`?curl=D&dimension=5D&sort=price-asc`) with Desktop sidebar & Mobile drawer + Active Filter Chips
- [x] Quick View Modal
- [x] `/products/[slug]` with Sibling Product Linking (`Fan Type × Color` dedicated URL links), 3-axis Variant Matrix locking, `?variant=SKU` URL sync (`history.replaceState`), live `/api/inventory` stock check, Out-of-Stock -> `Notify Me When Available` Modal pre-filled with SKU
- [x] Quick Bulk / Matrix Order tab for lash artists/salons with live tiered savings summary
- [x] Product Reviews (5-star distribution histogram, star filters, review search, sort, verified buyer badges, Write a Review form), BNPL Installment Modal (flagged), Local Pickup Drawer (flagged), JSON-LD Product schema, Related Products

### Milestone 4 — Secondary Pages, Mock Checkout, E2E Suite & Cloudflare Preview Deploy (Completed)
- [x] Blog (`/blogs/news`, `/blogs/news/[slug]` via Astro Content Collections)
- [x] Info & Policy Pages (`/pages/about`, `/pages/faq`, `/pages/wholesale`, `/pages/shipping-policy`, `/pages/refund-policy`, `/pages/privacy-policy`, `/pages/terms-and-conditions`)
- [x] Branching Contact Flow (`/pages/questions` — Get Started -> Order / Wholesale / Product Consultation)
- [x] Flagged Extensions (`/pages/lash-mapping-guide`, lightweight `/pages/digital-lash-try-on`)
- [x] `/search`, `/cart`, `/checkout` (Mock Checkout), `/account`, `/pages/track-order`, `/404`, `/feed.xml`, `/sitemap.xml`
- [x] Full Playwright E2E suite passing on Desktop (`1440px`), Tablet (`768px`), Mobile (`390px`)
- [ ] Deploy preview build to Cloudflare Workers (`*.workers.dev`) — deferred by owner until local build is complete

## Phase 2 — Brand Customization, Cloudflare D1/R2 & Non-Tech `/admin` (Completed Locally)
- [x] Local & Production Cloudflare D1 + R2 bindings (`cloudflare.config.ts`) + Drizzle SQL migration (`drizzle/0000_eminent_logan.sql`) + auto-bootstrap (`src/db/bootstrap.ts`)
- [x] Full `D1Repository` implementation (`src/lib/repositories/d1-repository.ts`) + Adapter switch (`DATA_SOURCE=d1 | mock`)
- [x] Cloudflare Access Zero Trust middleware (`src/middleware.ts`) protecting `/admin/*` & `/api/admin/*` in production with local dev preview mode
- [x] Full `/admin` dashboard (`src/pages/admin/index.astro`, `AdminDashboard.tsx`): Overview KPIs, Products & Variants CRUD (USD pricing, compare-at, stock), direct R2 Image Upload (`/api/admin/upload` & `/api/media/[...key]`), Orders & Tracking management, Reviews Moderation, live 8 Feature Flags toggles, Brand Identity Tokens editor, Regional Shipping Zones editor, and Hero Banner Slides editor
- [x] Connected Storefront Checkout (`/api/checkout`), Order Lookup (`/api/orders/lookup`), Reviews (`/api/reviews`), Newsletter & Back-in-Stock directly to D1
- [x] Transitioned `/account` -> 302 redirect to Guest Order Lookup (`/pages/track-order`)
- [x] Created Vietnamese Owner Manual (`docs/USER-MANUAL-VI.md`)

## Phase 3 — Real Checkout (PayPal + Stripe USD), Webhooks & Resend Email (Completed Locally)
- [x] Workers-native PayPal Orders v2 adapter (`src/lib/payments/paypal.ts` — OAuth2, USD breakdown, Capture, Webhook signature verify)
- [x] Workers-native Stripe Checkout Sessions adapter (`src/lib/payments/stripe.ts` — Hosted USD Checkout, Web Crypto HMAC-SHA256 webhook signature verifier with replay tolerance)
- [x] Resend Transactional Order Confirmation Email (`src/lib/payments/email.ts` — USD receipt HTML + tracking link)
- [x] Atomic D1 idempotency engine (`markOrderPaidAtomic` + `markOrderPaidIdempotent`) guaranteeing stock & email execute at most once across Return URL + duplicate webhooks
- [x] Endpoints: `/api/payments/config`, `/api/checkout`, `/api/payments/capture`, `/api/webhooks/stripe`, `/api/webhooks/paypal` + pages `/checkout/return` & `/checkout/cancel`
- [x] Unit & E2E verification covering success, cancel, failed/declined, invalid webhook signatures, and duplicate webhook idempotency
