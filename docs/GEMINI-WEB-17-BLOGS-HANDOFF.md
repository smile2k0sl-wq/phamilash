# Gemini Web Handoff — 17 SEO & GEO Blog Articles for Phami Lash (`phamilash.com`)

> **Hướng dẫn sử dụng cho chủ dự án:**
> 1. Mở **Gemini Web** (`https://gemini.google.com`), dán **Phần 1 (Master Prompt)** + **Phần 2 (Danh sách 17 chủ đề kèm ảnh & sản phẩm thật)** vào.
> 2. Để Gemini viết dài, sâu và không bị cắt giữa chừng, nên chia làm **3 lượt** trong cùng 1 khung chat Gemini:
>    - Lượt 1: *"Write articles #1 to #6 as a valid JSON array following the exact schema."*
>    - Lượt 2: *"Continue with articles #7 to #12 as a valid JSON array."*
>    - Lượt 3: *"Finish with articles #13 to #17 as a valid JSON array."*
> 3. Lưu kết quả JSON thành file `d:\phamilash\data-import\blog-17-articles.json` rồi gửi lại vào Antigravity — em sẽ chạy 1 lệnh nạp toàn bộ 17 bài (cộng 3 bài sẵn có = **20 bài chuẩn SEO/GEO**) vào D1 `blog_articles` trong 5 giây!

---

## PART 1 — COPY-PASTE MASTER PROMPT FOR GEMINI WEB

```text
You are the Senior Lash Education Editor & Technical SEO/GEO Strategist for **Phami Lash** (`https://phamilash.com`), an international B2B/B2C supplier of Korean PBT premade volume lash fans, classic & YY lash trays, precision hand-tested tweezers, and export-safe dry lash studio supplies dispatched worldwide from Ho Chi Minh City, Vietnam.

### STRICT BRAND & CONTENT RULES
1. **Language:** 100% natural, authoritative international **English (US/Global)** tailored for professional lash artists, salon owners, and lash academies in the US, Canada, Australia, UK, and Europe.
2. **Brand Name:** Always write **Phami Lash** (two words). Never mention any Vietnamese domestic domain or unrelated brand.
3. **Export-Safe Product Scope:** Recommend ONLY dry lash supplies we sell: premade volume fans (3D–20D), classic/volume/YY/colored/Douyin lash trays, easy-fan blooming trays, precision stainless-steel tweezers, practice mannequin/training kits, lash lift silicone shields, hydrogel/bottom lash tapes, nozzle wipes, and acrylic storage/tiles. Do NOT invent or link to liquid adhesives/removers we do not sell.
4. **SEO + GEO (Generative Engine Optimization for Google AI Overviews, ChatGPT, Perplexity):**
   - Length per article: **1,100–1,500 words** of practical, technical, non-fluffy studio guidance.
   - Start `bodyMarkdown` with a crisp, direct answer paragraph (40–60 words) that AI search engines can cite cleanly.
   - Use clear `##` and `###` headings, at least **1 Markdown comparison table** (`| ... | ... |`), **bulleted checklists**, and **1–2 expert callout blockquotes** (`> **Pro tip:** ...`).
   - Include `keyTakeaways`: 4–5 crisp, standalone TL;DR bullet points (1 sentence each).
   - Include `faq`: 4–5 realistic lash-artist questions & concise 2–3 sentence answers (used for `FAQPage` JSON-LD schema).
   - Embed **1–2 natural internal links** in `bodyMarkdown` using relative URLs like `[10D Premade Volume Fans](/products/mi-fan-10d-mix)` or `[Precision Lash Tweezers](/collections/tweezers)` ONLY from the verified slugs provided below.
   - Include **1 inline Markdown image** inside `bodyMarkdown` using the verified `/api/media/...` path (e.g. `![Descriptive alt text](/api/media/products/.../02-hover.webp)`).
   - `seoTitle`: 50–60 characters, includes `focusKeyword` + `| Phami Lash`.
   - `seoDescription`: 140–155 characters, compelling click-through summary with `focusKeyword`.
5. **Do NOT duplicate our 3 existing published articles:**
   - `short-stem-vs-long-stem-premade-fans-guide`
   - `how-to-map-anime-wispy-lash-sets`
   - `maximizing-lash-retention-across-climates`
6. **STRICT OUTPUT FORMAT:** Return ONLY a valid raw JSON array `[ { ... }, { ... } ]` with NO markdown fences outside the JSON (or a single clean ```json block) matching this EXACT TypeScript schema:

{
  "slug": "lowercase-hyphen-slug",
  "title": "Engaging SEO Headline (EN)",
  "excerpt": "2-sentence summary (140-180 chars)",
  "category": "One of: Lash Technique | Lash Mapping | Retention & Science | Studio Business | Product Guides",
  "author": "Phami Lash Pro Education",
  "coverImageUrl": "/api/media/products/.../01-main.webp",
  "bodyMarkdown": "Full Markdown article (1,100-1,500 words) with ## headings, Markdown table, > **Pro tip:** blockquotes, 1 inline image, and relative internal links",
  "keyTakeaways": ["4 to 5 concise TL;DR points"],
  "faq": [
    { "question": "Clear lash artist question?", "answer": "Direct 2-3 sentence expert answer." }
  ],
  "relatedProductSlugs": ["exact-slug-1", "exact-slug-2", "exact-slug-3"],
  "focusKeyword": "primary target keyword",
  "seoTitle": "50-60 char SEO title | Phami Lash",
  "seoDescription": "140-155 char meta description",
  "readTimeMinutes": 6,
  "status": "published",
  "publishedAt": "2026-12-XX"
}
```

---

## PART 2 — 17 ASSIGNED TOPICS WITH VERIFIED LIVE R2 IMAGES & PRODUCT SLUGS

> Every `coverImageUrl`, inline `02-hover.webp` / `03-detail.webp` image, and `relatedProductSlugs` below is **100% verified live** in `phamilash.com` Cloudflare R2 & D1. Use them verbatim!

| # | Slug | Focus Keyword | Category | Assigned `coverImageUrl` (Inline: replace `01-main.webp` with `02-hover.webp`) | Verified `relatedProductSlugs` |
|---|---|---|---|---|---|
| 1 | `3d-to-14d-premade-volume-fans-weight-chart` | `premade volume fans weight chart` | `Product Guides` | `/api/media/products/mi-fan-volume-4d-005-cong-c-1000-fan/01-main.webp` | `mi-fan-volume-4d-005-cong-c-1000-fan`, `mi-fan-6d-mix-size`, `mi-fan-10d-mix`, `mi-fan-14d-500-fan` |
| 2 | `heat-bonded-vs-glue-bonded-premade-fans` | `heat bonded vs glue bonded premade fans` | `Retention & Science` | `/api/media/products/mi-fan-5d-1000-fan/01-main.webp` | `mi-fan-5d-1000-fan`, `mi-fan-6d-1000-fan`, `mi-fan-8d-500-fan` |
| 3 | `lash-curl-chart-j-b-c-cc-d-l-u-guide` | `lash extension curl chart` | `Lash Mapping` | `/api/media/products/mi-khay-crystal-mix-size/01-main.webp` | `mi-khay-crystal-mix-size`, `mi-khay-crystal-cong-cc`, `mi-khay-crystal-cong-d`, `mi-khay-crystal-cong-u` |
| 4 | `yy-lashes-vs-classic-vs-volume-guide` | `yy lash extensions vs classic` | `Product Guides` | `/api/media/products/mi-khay-crystal-yy-mix/01-main.webp` | `mi-khay-crystal-yy-mix`, `mi-khay-yy-0-07mm`, `mi-khay-crystal-mix-size` |
| 5 | `douyin-and-manga-lash-mapping-blueprint` | `douyin lash mapping guide` | `Lash Mapping` | `/api/media/products/mi-bong-xu-douyin-trung-hoa-mix-size/01-main.webp` | `mi-bong-xu-douyin-trung-hoa-mix-size`, `mi-khay-douyin-ngon-bay`, `nhip-chim-canh-cut-douyin-mui-nham`, `nhip-noi-mi-douyin` |
| 6 | `brown-lash-extensions-styling-guide` | `brown lash extensions guide` | `Lash Mapping` | `/api/media/products/mi-mau-nau-tay/01-main.webp` | `mi-mau-nau-tay`, `mi-nau-tay-mix-size`, `mi-khay-mau-crystal-mix` |
| 7 | `colored-and-glitter-lash-extensions-editorial` | `colored lash extensions mapping` | `Lash Mapping` | `/api/media/products/mi-fan-5d-mix-7-mau/01-main.webp` | `mi-fan-5d-mix-7-mau`, `mi-fan-5d-xanh-duong`, `mi-fan-5d-mau-tim`, `mi-kim-tuyen-cong-c` |
| 8 | `how-to-choose-lash-isolation-and-volume-tweezers` | `best lash extension tweezers` | `Product Guides` | `/api/media/products/nhip-gap-mi-fan-10d-20d/01-main.webp` | `nhip-gap-mi-fan-10d-20d`, `nhip-noi-mi-pakistan-mui-nham`, `nhip-tach-mi-ca-heo`, `nhip-noi-mi-classic-ca-heo-vang` |
| 9 | `how-to-clean-calibrate-and-sanitize-lash-tweezers` | `how to sanitize lash tweezers` | `Lash Technique` | `/api/media/products/nhip-tach-mi/01-main.webp` | `nhip-tach-mi`, `nhip-tach-mi-dau-cong`, `nhip-noi-mi-dau-thang`, `giay-lau-dau-keo` |
| 10 | `easy-fan-blooming-lashes-vs-premade-fans` | `easy fan lashes vs premade fans` | `Lash Technique` | `/api/media/products/mi-tru-hoa-than-5d/01-main.webp` | `mi-tru-hoa-than-5d`, `mi-bong-xu-douyin-trung-hoa-mix-size`, `mi-fan-5d-mix-size` |
| 11 | `bottom-lash-extensions-application-and-taping` | `bottom lash extensions guide` | `Lash Technique` | `/api/media/products/gel-pad-dan-mi-duoi/01-main.webp` | `gel-pad-dan-mi-duoi`, `bang-keo-nhat-dan-mi-duoi`, `nhip-noi-mi-classic-mui-ngan` |
| 12 | `lash-extension-diameter-003-005-007-010-safety` | `lash extension thickness chart` | `Retention & Science` | `/api/media/products/mi-fan-12d-500-fan/01-main.webp` | `mi-fan-volume-4d-005-cong-c-1000-fan`, `mi-fan-12d-500-fan`, `mi-fan-20d-500-fan`, `mi-fan-3d` |
| 13 | `how-to-cut-full-set-lash-time-under-90-minutes` | `how to lash faster premade fans` | `Studio Business` | `/api/media/products/mi-fan-10d-mix/01-main.webp` | `mi-fan-10d-mix`, `mi-fan-6d-mix-size`, `bang-cong-dan-line-mi`, `hop-dung-mi-fan-vuong` |
| 14 | `korean-pbt-fiber-science-true-matte-curl-retention` | `korean pbt lash extensions quality` | `Retention & Science` | `/api/media/products/mi-fan-7d-1000-fan/01-main.webp` | `mi-fan-7d-1000-fan`, `mi-fan-volume-10d`, `mi-khay-crystal-mix-size` |
| 15 | `beginner-lash-artist-practice-roadmap-mannequin` | `beginner lash extension practice kit` | `Studio Business` | `/api/media/products/combo-hoc-noi-mi-7/01-main.webp` | `combo-hoc-noi-mi-7`, `combo-hoc-noi-mi-9`, `dau-ma-no-canh-noi-mi`, `long-mi-gia-tap-noi` |
| 16 | `lash-lift-silicone-shield-sizing-ss-to-ll-guide` | `lash lift shield size chart` | `Lash Technique` | `/api/media/products/truc-uon-mi-silicon-hong/01-main.webp` | `truc-uon-mi-silicon-hong`, `bang-do-rua-mat`, `bang-keo-nhat-dan-mi-duoi` |
| 17 | `wholesale-lash-supplies-salon-profit-margin-guide` | `wholesale lash extension supplies profit` | `Studio Business` | `/api/media/products/mi-fan-14d-1000-fan/01-main.webp` | `mi-fan-14d-1000-fan`, `mi-fan-4d-1000-fan`, `mi-fan-5d-mix-size`, `mi-fan-3d-mix-size` |

---

## PART 3 — VERIFIED COLLECTION LINKS ALLOWED IN BODY MARKDOWN
- `/collections/premade-volume-fans`
- `/collections/classic`
- `/collections/volume`
- `/collections/easy-fans`
- `/collections/tweezers`
- `/collections/bottom-lashes`
- `/collections/accessories`
- `/collections/kits`
- `/pages/wholesale`
- `/pages/lash-mapping-guide`
