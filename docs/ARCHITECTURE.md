# Architecture — Phamilash Global E-Commerce

## 1. High-Level Architecture (100% Cloudflare Free)

All frontend pages, server-side API endpoints, database access, media delivery, and admin tools run inside a single TypeScript repository deployed to **Cloudflare Workers**.

- **Web Framework:** Astro (`output: 'server'` hybrid SSR/prerender) + `@astrojs/cloudflare`
- **Interactive UI:** React Islands (`@astrojs/react`) hydrated selectively only where user interaction is required (Cart Drawer, Variant Picker, Bulk Matrix Order, Predictive Search, Currency Switcher, Quick View, Modals).
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) layered on top of centralized brand Design Tokens in `src/styles/tokens.css`.
- **Database & ORM:** Drizzle ORM (`src/db/schema.ts`) targeting Cloudflare D1 (SQLite).
- **Media Storage (Phase 2+):** Cloudflare R2 (`MEDIA_BUCKET`) with $0 egress.
- **Security (Phase 2+):** Cloudflare Access protecting `/admin/*`; Cloudflare Turnstile on contact, newsletter, and Notify Me forms.

## 2. Core Architectural Patterns

### 2.1. Repository Adapter Pattern (`DATA_SOURCE=mock | d1`)
- Interface: `src/lib/repositories/types.ts` (`CommerceRepository`)
- Phase 1 Implementation: `src/lib/repositories/mock-repository.ts` backed by `src/db/seed.ts` (21 lash products, 15 collections, Sibling Groups, Variant Matrices, Reviews, Coupons, Blog articles).
- Phase 2 Implementation: `src/lib/repositories/d1-repository.ts` backed by Cloudflare D1 + Drizzle ORM.
- Factory: `src/lib/repositories/index.ts` switches cleanly via `DATA_SOURCE`.

### 2.2. Sibling Product Linking (`sibling_group_id`)
Instead of stuffing `Fan Type × Color × Dimension × Curl × Length` (thousands of SKUs) into a single product record, each `(Fan Type, Color)` pair is its own product with a dedicated SEO URL and shared `sibling_group_id`.
- On PDP, Fan Type and Color switchers render as direct links between sibling products.
- Each product only evaluates a clean 3-axis Variant Matrix (`Dimension × Curl × Length`) via `src/lib/utils/variant-matrix.ts`.
- Non-existent combinations are marked `exists: false` (dimmed/disabled); existing out-of-stock SKUs stay selectable and switch the primary CTA to `Notify Me When Available` pre-filled with that exact SKU.
- Active variant state syncs to `?variant=SKU` via `history.replaceState`.

### 2.3. Single USD Price Table + Multi-Currency Display
- Every product variant, coupon, and shipping zone stores authoritative prices in **`price_usd_cents`**.
- Display currencies (`USD`, `CAD`, `AUD`, `GBP`, `EUR`, `VND`) convert visually with clean storefront rounding (`src/lib/utils/currency.ts`).
- All checkouts settle in **USD** with clear disclosure: *"All orders are processed in USD"*.

### 2.4. Zero Client Price Trust & Edge Inventory Separation
- Client cart state only stores `{ variantId, quantity }`, `orderNote`, and optional `couponCode`.
- `src/lib/utils/cart-pricing.ts` recalculates line prices, tiered volume discounts (`Buy 3+ Save 5%`, `Buy 6+ Save 10%`, `12+ Save 15%`), coupon validity, regional Free Shipping Progress Bar thresholds, and totals strictly on the server.
- Stock status is served via a lightweight non-cached endpoint `/api/inventory?ids=...` so storefront HTML pages can be edge-cached without showing stale stock.

### 2.5. Centralized Design Tokens & Feature Flags
- `src/styles/tokens.css`: Brand palette, typography, radii, shadows, and container dimensions (rebrand in <5 minutes in Phase 2).
- `src/lib/feature-flags.ts`: Toggleable flags (`enableCrossBrandBar`, `enableWelcomePopup`, `enableLoyaltyWidget`, `enableChatWidget`, `enableBnplBadge`, `enableLocalPickup`, `enableTrainingMenu`, `enableDigitalTryOn`).
