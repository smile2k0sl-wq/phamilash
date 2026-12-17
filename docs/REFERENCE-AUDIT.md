# Reference Site UI/UX & Technical Audit — `lostartistrylash.com`

> Audited live on: 2026-12-17 via built-in browser inspection of `https://lostartistrylash.com/` (zero blocked origins).
> Purpose: Serve as the faithful UI/UX blueprint for Phase 1 Prototype (100% English, Cloudflare Free), while applying the architectural upgrades mandated by `MASTER-BRIEF-LASH-GLOBAL.md`.

---

## 1. Visual Design System (Computed Tokens)

**Reference Platform:** Shopify Focal Theme (heavily customized with multi-product pre-fan template, Klaviyo Reviews & Popup, Smile.io Loyalty launcher, Shop Pay / Sezzle BNPL).

### Color Palette
| Token / UI Surface | Hex | Usage |
| --- | --- | --- |
| Primary Background (`--color-bg`) | `#FFFFFF` | Main storefront canvas |
| Secondary Surface (`--color-surface-alt`) | `#F5F5F5` | Product image frames, upsell shelves, alternating bands |
| Primary Ink / Headings / Sticky Header & Footer (`--color-ink`) | `#282828` | Primary typography, primary CTA buttons (`#282828` bg / `#FFFFFF` text), Header & Footer bars |
| Subdued / Muted Text (`--color-muted`) | `rgba(40, 40, 40, 0.70)` | Secondary descriptions, variant counts, captions |
| Top Cross-Brand Bar | `#FFFFFF` bg / `#000000` text | `40px` bar separated by `1px solid #333333` bottom border |
| Announcement Bar | `#000000` bg / `#FFFFFF` text | Static top promo bar |
| Header / Footer Dividers | `#484848` | Subtle borders inside dark `#282828` chrome |
| Light Borders (`--color-border` / `--color-border-strong`) | `#DFDFDF` / `#A9A9A9` | Cards, inputs, variant swatch tiles |
| Sale / Discount / Error (`--color-sale`) | `#DE2A2A` | `SAVE XX%` badges, sale prices, validation alerts |
| Sold Out Accent (`--color-sold-out`) | `#D7C3A4` | Sold-out badge / subdued unavailable highlight |
| Star Ratings (`--color-star`) | `#F6A429` | 5-star review ratings |
| Success / Pickup Indicator (`--color-success`) | `#2E9E7B` | In-stock / Local pickup ready checkmarks |

### Typography & Geometry
- **Font Family:** `Outfit, sans-serif` for both headings and body.
- **Weights:** Headings `600` (uppercase with wide tracking); Body `300` (regular) & `600` (emphasis).
- **Scale:** Body `15px` | `H1 36px` | `H2 30px` | `H3 26px` | `H4 24px` | `H5 20px` | `H6 16px` | Small labels `11px–12px`.
- **Corner Radius:** Sharp rectangular aesthetic (`0px` globally on buttons, cards, inputs, swatches). Only floating loyalty/chat launchers use pill rounding.
- **Control Heights:** Primary buttons & form inputs `48px`; compact secondary buttons `40px`.

*(All values are isolated in `src/styles/tokens.css` so Phamilash brand colors/fonts can be swapped in under 5 minutes in Phase 2.)*

---

## 2. Top Bars, Header & Mega Menu Structure

1. **Top Cross-Brand Bar** *(behind `enableCrossBrandBar` flag)*: Single `40px` row (`Shop our brands:` + pipe-separated brand links).
2. **Announcement Bar (`#000000`)**: Shipping / free shipping promo copy.
3. **Sticky Main Header (`#282828`)**:
   - **Row 1:** Centered wordmark logo (`110px` desktop) + right utility bar: Country/Currency selector (pinning US/Canada at top), Search trigger, Account icon, Cart icon with item count badge.
   - **Row 2 (10 Top-Level Navigation Items):**
     `SALE` | `LASHES` | `LIQUIDS` | `TWEEZERS` | `ACCESSORIES` | `AFTERCARE` | `DIY` | `TRAINING` *(flagged)* | `BROWS + LIFTS` | `DIGITAL LASH TRY-ON` *(flagged)*
   - **`LASHES` Mega Menu (multi-column 6 + 2 grid):**
     - `PREMADE VOLUME FANS` (Anime Collection, Wispy + Textured, Black/Brown/Color Premade Fans, V Neck, YY, Clover + W)
     - `CLASSIC` (Black, Brown, Black Flats, Bottom Lashes)
     - `VOLUME` (Black, Brown, Color, Bottom Lashes)
     - `FLAT LASHES` | `EASY FANS` | `BOTTOM LASHES` | `KITS` | `SALE`

---

## 3. Homepage 13-Section Sequence (Exact Blueprint)

1. **Top Cross-Brand Bar (flag) + Announcement Bar**
2. **Main Header + Mega Menu + Mobile Drawer**
3. **Hero Banner Slider** (full-width 2+ slides, white-bg/black-text inverted CTA on dark photography)
4. **Featured Product Carousel** (4-col desktop, 3-col tablet, 2-col mobile using Smart Product Cards)
5. **Split Promotional Banner** (Wholesale / Salon Program — replaces LMS course promotion per Master Brief)
6. **Testimonials Grid / Slider** (3 columns: portrait/avatar, name, role, quote)
7. **New Arrival Highlight Section** (`NEW ARRIVAL` / `ANIME LASHES` split showcase + centered customer review callout)
8. **Blog Posts Grid (`Stay up-to-date`)** (3 columns with thumbnail, title, excerpt)
9. **Popular Collections Grid** (`EYELASH EXTENSION SUPPLIES` / `POPULAR COLLECTIONS` — 3 visual collage cards)
10. **Our Story Section** (Brand story + `GET STARTED` CTA)
11. **Featured Product Inline Section** (Live interactive product showcase right on homepage: Gallery zoom, price, BNPL note, Dimension × Curl × Length selector, Quantity, `Add to cart` / `Notify Me`, Local Pickup drawer link [flag], Share buttons)
12. **Trust Bar (4 columns):** *Free Shipping* (synced dynamically with active shipping zone), *Customer Service*, *Secure Payment*, *Contact Us*
13. **Footer (`#282828`):** `COMPANY`, `NEWSLETTER`, `FOLLOW US`, `HELP`, Country/Currency selector, Payment method badges.

---

## 4. Collection, PDP & Cart Drawer — Reference vs. Master Brief Upgrades

| Area | Observed on `lostartistrylash.com` | Phamilash Phase 1 Implementation (Per Master Brief) |
| --- | --- | --- |
| **Collection Filters** | No sidebar filter UI (`0` facet groups); only Sort dropdown. | **Upgraded:** Full sidebar/drawer facet filters (Dimension, Curl, Thickness, Length, Availability, Price) + 8 Sort modes, all **synced to URL query params** (`?curl=D&dimension=5D&sort=price-asc`). |
| **Smart Product Cards** | Square `1:1` hover image swap, `SAVE XX%` (`#DE2A2A`), `From $XX`, color count text; no quick action button on grid. | **Upgraded:** Preserves hover image swap, `SAVE XX%`, `From $XX`, variant count, AND adds 1-tap **`+ Add to cart`** for single-variant items vs. **`Quick view`** for multi-variant items. |
| **PDP Multi-Attribute Lashes** | Custom `main-prefanmega` packs Fan Type + Dimension + Curl + Length into one mega-template; disables invalid combos; syncs `?variant=<id>`. | **Upgraded:** **Sibling Product Linking (`sibling_group_id`)** separates `Fan Type × Color` into clean SEO sibling URLs, while each PDP handles a fast 3-axis Variant Matrix (`Dimension × Curl × Length`) with `?variant=SKU` URL sync + Bulk/Matrix Order tab. |
| **Out-of-Stock Handling** | Disables unavailable options; no Notify Me form found on tested PDPs. | **Upgraded:** Non-existent combos are dimmed/disabled, while existing out-of-stock SKUs stay selectable and switch CTA to **`Notify Me When Available`** pre-filled with that exact SKU. |
| **Cart Drawer & Freeship Bar** | `$150 USD` Free Shipping progress bar (mismatched with `$250+` Trust Bar and hidden on VND), Order Note sub-drawer, `YOU MAY ALSO LIKE` upsell shelf, `CHECKOUT • $XX USD`. | **Upgraded:** Unified regional Free Shipping thresholds across Header/Trust Bar/Cart Drawer (visible for all currencies), Tiered Volume Pricing discounts, Coupon input, Order Note, Upsells, and clear *"All orders are processed in USD"* checkout disclosure. |
| **BNPL, Pickup & Reviews** | Shop Pay / Sezzle BNPL note, Local Pickup drawer (`View store information`), Klaviyo Reviews histogram + media filter. | Implemented cleanly with `enableBnplBadge` and `enableLocalPickup` feature flags + mock Reviews histogram, star filter, and verified badges. |
