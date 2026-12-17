# CLAUDE.md

Read `AGENTS.md` and `MASTER-BRIEF-LASH-GLOBAL.md` before making any changes.

## Quick Commands
- `npm run dev` — Start Astro local dev server
- `npm run build` — Build for Cloudflare Workers
- `npm run test` — Run Vitest unit tests
- `npm run test:e2e` — Run Playwright E2E tests
- `npm run typecheck` — Run `astro check` + TypeScript strict check

## Current Milestones (Phase 0 & Phase 1)
1. Milestone 1: Reference audit (`docs/REFERENCE-AUDIT.md`), Astro + Cloudflare scaffold, `tokens.css`, Feature Flags, Drizzle schema (`sibling_group_id`), `MockRepository` (15+ lash products).
2. Milestone 2: Header/MegaMenu/Search/Currency, Footer, Cart Drawer, 13 Homepage sections.
3. Milestone 3: Collection page (Smart Product Card, 8 sorts, URL-synced filters) & PDP (Sibling linking, Variant Matrix, `?variant=SKU`, Matrix Order, Reviews, Notify Me, BNPL, Pickup Drawer).
4. Milestone 4: Secondary pages, Blog, Contact branching flow, Policies, Mock Checkout, Vitest + Playwright E2E, Cloudflare Workers preview deploy.
