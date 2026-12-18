# AGENTS.md — Phamilash Global E-Commerce

## Single Source of Truth
Always read and follow `MASTER-BRIEF-LASH-GLOBAL.md` first. If any instruction, skill, or plugin conflicts with `MASTER-BRIEF-LASH-GLOBAL.md`, the Master Brief takes precedence.

## Language & Communication Rules
- Communicate with the project owner in **Vietnamese**.
- Write all source code, storefront UI copy, identifiers, file names, comments, and git commits in **English (EN)** only (single-language international storefront).

## Architecture Rules (100% Cloudflare Free)
- Stack: Astro (Hybrid/SSR) + TypeScript (strict) + Tailwind CSS + React Islands + Lucide React + Drizzle ORM + Cloudflare Workers / D1 / R2 / Access / Turnstile.
- Data Layer uses the Adapter Pattern (`CommerceRepository` with `MockRepository` for Phase 1 and `D1Repository` for Phase 2+, switched via `DATA_SOURCE=mock | d1`).
- Never trust client-supplied prices or totals. Cart stores only `variantId`, `quantity`, and `orderNote`; all USD pricing and inventory checks happen server-side.
- Base pricing is strictly **USD (`price_usd_cents`)**; other currencies are display-only estimates. All orders are charged in USD.
- Keep brand visual identity isolated in `src/styles/tokens.css` and toggleable UI modules behind `src/lib/feature-flags.ts`.
- **Mandatory Full-Width Multi-Screen Layout:** Every storefront page and admin view MUST use full-width fluid containers (`w-full px-4 sm:px-6 lg:px-10 xl:px-12`), filling wider viewports with balanced multi-column grids/sidebars (more cards or rich contextual sidebars — never narrow boxed center columns or stretched cards).
- Admin portal lives at `/mi-tam` (100% Vietnamese UI; `/admin` must stay 404 to deter scanners) and is protected by Cloudflare Access Zero Trust.
- **Unified Spacing, Radius & Control Scale:** Keep spacing (`px-4 sm:px-6 lg:px-10 xl:px-12`), card radii (`rounded-2xl` storefront / `rounded-xl` admin), input/select controls (`rounded-lg`, uniform height `h-10` in admin / `h-12` in storefront, consistent padding `px-3.5` and `pr-8` on selects) 100% consistent across all pages and components.
- **Anti-Overflow & Responsive QA Guardrail (Mandatory):** Never place action buttons inside narrow fixed-column grids that clip button text; always use `whitespace-nowrap shrink-0` on buttons paired with `flex-wrap` or responsive multi-row grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). Align inline form rows with `items-end` and concise single-line labels (`truncate`), wrap every data `<table>` in `overflow-x-auto`, and enforce horizontal multi-column layouts on desktop for receipts/cards (never narrow stretched vertical columns).
- **Official Brand, Social & Payment Icons Only:** Always use official SVG brand/payment icons from `public/icons/payments/` and `src/components/icons/BrandIcons.tsx` (`PaymentProviderBadge`, `OfficialPaymentIcon`, `PaymentBadgesStrip`, `SocialShareBar`, `WhatsAppIcon`, `ZaloIcon`, Google/Apple SVGs) — never substitute generic Lucide icons (`CreditCard`, `Phone`, etc.) for named payment gateways or social platforms.

## Governance & Safety
- Never touch `dungcunoimi.vn` or iNET hosting.
- Never request or commit secrets/API keys; use `.dev.vars` locally and `wrangler secret put` in Cloudflare.
- Document every installed library, starter template, plugin, or skill in `docs/DECISIONS.md`.
- Update `docs/HANDOFF.md` at the end of every work session.
