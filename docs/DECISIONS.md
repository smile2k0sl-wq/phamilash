# Technical Decisions & Dependency Ledger (`docs/DECISIONS.md`)

All starter frameworks, libraries, plugins, and tooling adopted under Section 0.2 governance of `MASTER-BRIEF-LASH-GLOBAL.md` are recorded transparently below.

## 1. Starter Template & Framework
| Package | Version | License / Source | Rationale |
| --- | --- | --- | --- |
| `astro` | `^7.5.2` | Official Astro (MIT) | Clean official starter (no third-party storefront template). Supports Hybrid/SSR + Islands architecture for global speed. |
| `@astrojs/cloudflare` | `^15.0.0` | Official Astro (MIT) | First-party adapter for deploying SSR pages and Worker API routes to Cloudflare Workers Free tier. |
| `@astrojs/react` | `^7.1.10` | Official Astro (MIT) | Enables selective React Islands for interactive storefront components (Cart Drawer, Variant Matrix, Filters, Modals). |
| `react` / `react-dom` | `^19.2.0` | Official Meta (MIT) | Runtime for interactive islands. |
| `tailwindcss` + `@tailwindcss/vite` | `^4.3.5` | Official Tailwind Labs (MIT) | Utility CSS v4 paired cleanly with CSS custom properties in `src/styles/tokens.css`. |

## 2. Lightweight Headless UI & Icons (Section 0.2 Approved)
| Package | Version | License / Source | Rationale |
| --- | --- | --- | --- |
| `lucide-react` | `^0.563.0` | MIT | Official icon set specified in Master Brief Section 04. Tree-shakable and lightweight. |
| `@radix-ui/react-dialog` | `^1.1.15` | MIT | Accessible headless primitives for Cart Drawer, Quick View Modal, Notify Me Modal, BNPL Modal, Welcome Popup, and Pickup Drawer. |
| `@radix-ui/react-accordion` | `^1.2.12` | MIT | Accessible headless accordion for FAQ, Mobile Mega Menu groups, PDP specs, and Collection Filters. |
| `embla-carousel-react` | `^8.6.0` | MIT | Ultra-lightweight touch-friendly slider for Hero Banner, Featured Product Carousel, Testimonials, and PDP Image Gallery. |
| `page-mascot` | `^0.1.0` | MIT (`nilbuild/page-mascot`) | Ultra-lightweight cursor-tracking sprite mascot (`ballerina`) tailored as the Phamilash bottom-right `Lash Artist Support` concierge widget. |
| Official Payment SVGs | Static SVGs | MIT (`activemerchant/payment_icons`) | Official Shopify/ActiveMerchant vector badges (`visa`, `master`, `american_express`, `discover`, `paypal`, `apple_pay`, `google_pay`, `shopify_pay`, `sezzle`) served statically from `public/icons/payments/`. |

## 3. Database, Cloudflare Tooling & Testing
| Package | Version | License / Source | Rationale |
| --- | --- | --- | --- |
| `drizzle-orm` | `^0.45.4` | Apache-2.0 | Type-safe SQLite ORM for Cloudflare D1 schema (`src/db/schema.ts`), shared across Mock & D1 phases. |
| `drizzle-kit` | `^0.31.8` | MIT | Schema migration generator for Cloudflare D1 (`npm run db:generate`). |
| `wrangler` | `^4.175.0` | Cloudflare (MIT/Apache-2.0) | Official Cloudflare CLI for local Workers emulation, D1/R2 bindings, and preview deployments (`*.workers.dev`). |
| `vitest` | `^3.2.4` | MIT | Fast unit test runner for currency conversion, tiered pricing, server cart calculation, variant matrix locking, and repository logic. |
| `@playwright/test` | `^1.52.0` | Microsoft (Apache-2.0) | Automated E2E verification across Desktop (`1440px`), Tablet (`768px`), and Mobile (`390px`). |
| `@astrojs/check` + `typescript` | `^0.9.6` / `^5.9.3` | Official (MIT/Apache-2.0) | Strict TypeScript & Astro template validation (`npm run typecheck`). |

## 4. Plugins / Subagents Used
- **Built-in Browser Subagent**: Used to inspect `https://lostartistrylash.com/` live UI/UX structure, typography, color tokens, and layout sections for `docs/REFERENCE-AUDIT.md`.
- **No third-party paid templates, heavy UI frameworks (MUI/AntD), or unverified MCP plugins were installed.**

## 5. Architecture Decisions Log
- **ADR-001 (Empty Image Slots in Phase 1):** Per project owner directive, Phase 1 keeps product/collection/blog image slots cleanly empty (`#F5F5F5` aspect-locked frames with zero generated image files) to save token/asset quota and wait for the owner's real product catalog and photography. Replaced with real studio photos on Cloudflare R2 in Phase 2.
- **ADR-002 (Node.js Windows Execution):** Local workstation hosts Node.js `v26.13.0` at `D:\node.exe` and enforces PowerShell script policy blocking `.ps1` shims; CLI scripts use `npm.cmd` / `npx.cmd`.
- **ADR-003 (Cloudflare Vite Config `cloudflare.config.ts`):** `@astrojs/cloudflare@15.0.0` (bundled with `@cloudflare/vite-plugin@2.1.1`) reads `cloudflare.config.ts` instead of `wrangler.toml` for Worker bindings and environment variables. Both `cloudflare.config.ts` (active build/runtime config) and `wrangler.toml` (reference) are maintained in the repository.
- **ADR-004 (Cloudflare D1 100-Parameter Query Chunking):** Cloudflare D1 enforces a maximum of 100 bound SQL parameters per statement. Because premade lash products often exceed 100 variants per product, `D1Repository` chunks all `IN (...)` queries into batches of 50 (`D1_PARAM_CHUNK_SIZE = 50`).
- **ADR-005 (Workers-Native Payment & Email Adapters):** PayPal Orders v2, Stripe Hosted Checkout, Stripe HMAC-SHA256 webhook verification (`crypto.subtle`), and Resend Email API are implemented with standard Web APIs (`fetch` + Web Crypto) instead of heavy Node-only SDKs to keep Cloudflare Workers bundle size minimal and cold start near 0ms.
- **ADR-006 (Glamr Brand Palette & Full-Width Multi-Column Density):** Adopted the refined porcelain-cream / rose-blush / warm-espresso color palette inspired by `glamr.com.au` inside `src/styles/tokens.css` and `src/lib/site-settings.ts` (overridable live in `/admin`). Switched storefront layouts from a capped `1400px` container to full-width (`100%`) multi-column responsive grids (`2xl:grid-cols-5`, `min-[1920px]:grid-cols-6`) so ultrawide displays fill horizontal space with additional cards rather than stretching individual card widths.
- **ADR-007 (100% Vietnamese `/admin` Portal):** Per project owner directive, the Cloudflare Access-protected `/admin` portal is localized 100% into Vietnamese for internal operations while keeping the public international storefront 100% English (EN).
- **ADR-008 (Filtered UX/UI Micro-Interaction Patterns from `lucianlabs.dev/en/uxui-prompt/`):** Audited `lucianlabs.dev/en/uxui-prompt/` and adopted only e-commerce-appropriate micro-UX standards: immediate button state feedback (`Added ✓`), autoplay pause on hover/keyboard focus, `prefers-reduced-motion` safety, and accessible `:focus-visible` outlines. Explicitly rejected dark/light theme toggles, OS/desktop gimmicks, and non-commerce widgets to preserve conversion focus.
- **ADR-009 (Registered Legal Entity Info from `dungcunoimi.vn`):** Read publicly displayed Vietnamese business registration details (`HO KINH DOANH LONG MI SAI GON`, Tax ID `8525785592-001`, Business Reg. No. `41M8053841`, Go Vap HCMC address, hotline `+84 378 702 898`, email `cskh@dungcunoimi.vn`) strictly read-only without modifying `dungcunoimi.vn` or iNET hosting, and centralized them in `src/lib/data/legal.ts` for international Policy pages, About, Contact, and Footer.
- **ADR-010 (Custom Admin Route `/mi-tam` & Cloudflare Edge Geo-Currency):** Moved admin UI route from `/admin` to `/mi-tam` (returning `404` on `/admin` to deter automated scanners) while keeping Cloudflare Access Zero Trust guard on `/mi-tam` and `/api/admin/*`. Implemented zero-cost automatic Geo-Currency detection (`src/lib/utils/geo.ts`) reading Cloudflare `CF-IPCountry` edge header (plus `?geo=XX` local QA override and `Accept-Language` region fallback) without external paid GeoIP APIs.
- **ADR-011 (Original Soft-Rounded Boutique UI & Advanced Buyer UX):** Introduced harmonious soft rounding (`borderRadiusPx: 10`, `rounded-2xl` cards, pill buttons, frosted header, organic SVG wave footer) and original buyer features (`LashStudioFinder`, Cart Drawer 3/6/12+ visual tier tracker, PDP Sticky Quick-Add Bar, Recently Viewed strip) to elevate Phamilash beyond `lostartistrylash.com`.
- **ADR-012 (Export-Safe International Catalog & Mandatory Full-Width Rule):** Audited `dungcunoimi.vn` read-only and removed customs-restricted chemical liquids/glues/batteries from the primary international storefront navigation, focusing on dry PBT lashes, premade fans, tweezers, and non-liquid dry tools/accessories. Codified full-width multi-column layouts as mandatory across all storefront and admin pages in `AGENTS.md`.
- **ADR-013 (Daily Live USD FX Rates & Multi-Method `/account` Portal):** Added `/api/fx-rates` pulling free daily USD exchange rates from `open.er-api.com` cached 24h at Cloudflare Edge (`s-maxage=86400`) with static fallback. Built international multi-method `/account` portal (6-digit Email OTP, Google, Apple, Classic Password, Guest Track) synced with D1 orders. Kept `/mi-tam` 100% Cloudflare Free (Medusa-inspired Pro Analytics UI) instead of self-hosting MedusaJS/Vendure (which require paid PostgreSQL/Redis Node servers).
- **ADR-014 (Phase 4 Schema.org JSON-LD & GEO Structured Data):** Implemented pure TypeScript builders (`src/lib/seo/jsonld.ts`) and XSS-safe `<JsonLd slot="head" />` (`src/components/seo/JsonLd.astro`, escaping `<`, `>`, `&`, U+2028/U+2029) emitting `Organization` + `WebSite` (`SearchAction`) on `/`, `ProductGroup` with `hasVariant` authoritative USD `Offer`s (`?variant=SKU`) + `BreadcrumbList` on `/products/[slug]`, `CollectionPage` + `BreadcrumbList` on `/collections/[slug]`, and `BlogPosting` + `BreadcrumbList` on `/blogs/news/[slug]`.
- **ADR-015 (Phase 4 Global Opt-In Cookie Consent Mode v2):** Enforced global opt-in default (`analytics: false`, `marketing: false`) via `src/lib/tracking/consent.ts`, inline Consent Mode v2 default-denied initializer + consent-gated GTM/GA4/Meta/TikTok script loader in `src/layouts/BaseLayout.astro`, and full-width `CookieConsentBanner.tsx` (Accept All, Reject Non-Essential, Customize toggles, `phamilash:open-consent` re-open hook). Zero third-party tracking scripts load until explicitly consented and corresponding env IDs are configured.
- **ADR-016 (Phase 4 Server-Side Tracking & Deterministic `event_id` Deduplication):** Implemented Workers-native Web Crypto SHA-256 PII hashing (`src/lib/tracking/server.ts`), Meta CAPI v21.0 + TikTok Events API v1.3 adapters, consent-gated `POST /api/tracking/event` (403 when `consentMarketing !== true`), and deterministic `purchase_${orderNumber}` deduplication shared between `CheckoutReturnClient.tsx` (browser pixel, `sessionStorage`-guarded) and `markOrderPaidIdempotent()` (`src/lib/payments/finalize-order.ts`, server-authoritative exact-once). Browser cannot forge `purchase` events on `/api/tracking/event`, and all 8 tracking env vars remain optional with safe `{ skipped: true }` no-op when unset.
