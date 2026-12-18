# Gemini Web Handoff — Full 20 SEO & GEO Blog Articles for Phami Lash (`phamilash.com`)

> **Mục tiêu:** Đạt trọn bộ **20 bài viết chuẩn SEO + GEO** đồng bộ 100% **phong cách biên tập của web mẫu (`Lost Artistry Lash`)** trước khi Go-Live — gồm **viết lại nâng cấp 3 bài sẵn có (bài #1–#3, giữ nguyên slug cũ)** + **17 bài mới hoàn toàn (bài #4–#20)**.
>
> **Hướng dẫn giao việc cho Gemini Web (`https://gemini.google.com`):**
> 1. Copy toàn bộ **PART 1 (Master Prompt)** + **PART 2 (Bảng 20 bài kèm ảnh R2 thật & sản phẩm thật)** dán vào **Gemini Web**.
> 2. Chia thành **4 lượt** trong cùng 1 khung chat để Gemini viết sâu, dài 1.100–1.500 từ/bài mà không bị cắt ngắn:
>    - Lượt 1: *"Write articles #1 to #5 as a valid JSON array following the exact schema."*
>    - Lượt 2: *"Continue with articles #6 to #10 as a valid JSON array."*
>    - Lượt 3: *"Continue with articles #11 to #15 as a valid JSON array."*
>    - Lượt 4: *"Finish with articles #16 to #20 as a valid JSON array."*
> 3. Lưu gộp 20 bài thành 1 file JSON duy nhất tại `d:\phamilash\data-import\blog-20-articles.json` rồi gửi lại vào Antigravity — em sẽ chạy 1 lệnh nạp toàn bộ 20 bài vào D1 `blog_articles` (tự động ghi đè nâng cấp 3 bài cũ & thêm 17 bài mới, hiện ngay trên `/blogs/news`, Trang chủ & `/sitemap.xml`)!

---

## PART 1 — COPY-PASTE MASTER PROMPT FOR GEMINI WEB

```text
You are the Head Lash Educator & Technical SEO/GEO Editor for **Phami Lash** (`https://phamilash.com`), an international lash supply brand handcrafted in Ho Chi Minh City, Vietnam and shipped worldwide to lash artists, studio owners, and lash academies across the US, Canada, Australia, UK, and Europe.

### EDITORIAL VOICE & REFERENCE STYLE (MANDATORY — INSPIRED BY LOST ARTISTRY LASH)
Write in the authentic, modern, educator-to-artist voice of top North American / Australian lash academy blogs (like Lost Artistry Lash):
- **Tone:** Warm, confident, practical, peer-to-peer lash educator ("Hey lash artists / If you’ve ever fought stubborn inner corners at hour two of a full set..."). Zero stiff corporate jargon, zero robotic AI filler phrases ("In the ever-evolving world of...", "In conclusion, lash extensions are...").
- **Studio-Floor Precision:** Use real millimeter measurements (`0.03mm`, `0.05mm`, `0.07mm`, `8–15mm`), curl geometry (`J/B/C/CC/D/L/M/U`), isolation angles, fan symmetry, weight-per-natural-lash math, and practical troubleshooting that working lash techs can apply on their very next client.
- **Brand Name:** Always write **Phami Lash** (two words). Never mention any competitor brand name or Vietnamese domestic domain.
- **Export-Safe Product Scope ONLY:** Recommend ONLY dry lash supplies sold on Phami Lash: premade volume fans (3D–20D), classic/volume/YY/colored/Douyin lash trays, easy-fan blooming trays, hand-tested stainless-steel tweezers, practice mannequin/training kits, silicone lash lift shields, hydrogel/bottom lash pads & Japanese tape, lint-free nozzle wipes, and lash tiles/storage boxes. Never invent or link to liquid glues/removers/primers we do not sell.

### SEO + GEO (AI OVERVIEW / CHATGPT / PERPLEXITY CITATION) STRUCTURE
Every article MUST follow this exact high-ranking blueprint:
1. **Length:** **1,100–1,500 words** in `bodyMarkdown`.
2. **Direct GEO Answer Opening:** Begin `bodyMarkdown` with a crisp 45–65 word direct-answer paragraph that clearly answers the primary search intent (so Google AI Overviews & Perplexity cite Phami Lash verbatim).
3. **Scannable Formatting:**
   - Clear `##` and `###` subheadings containing natural semantic variations of the `focusKeyword`.
   - At least **1 structured Markdown comparison/reference table** (`| Column A | Column B | Column C |`).
   - Practical bulleted/numbered lash-room checklists or step-by-step mapping zones.
   - **1–2 signature educator callout blockquotes** formatted as `> **Pro tip:** ...`.
4. **1 Inline Visual:** Embed **1 inline Markdown image** inside `bodyMarkdown` using the exact assigned `/api/media/products/.../02-hover.webp` path with descriptive SEO alt text.
5. **2–3 Natural Internal Links:** Link organically inside `bodyMarkdown` to the verified `/products/<slug>` and `/collections/<slug>` URLs assigned to that article (never invent slugs).
6. **GEO Key Takeaways (`keyTakeaways`):** 4–5 crisp, standalone TL;DR bullet sentences.
7. **FAQ Schema (`faq`):** 4–5 realistic lash-artist questions with concise 2–3 sentence expert answers (rendered as `FAQPage` JSON-LD).
8. **Meta Tags:**
   - `seoTitle`: 50–60 characters, includes `focusKeyword` + `| Phami Lash`.
   - `seoDescription`: 140–155 characters, action-oriented meta summary containing `focusKeyword`.

### STRICT JSON OUTPUT FORMAT
Return ONLY a valid raw JSON array `[ { ... }, { ... } ]` (inside a single ```json code block, properly escaped newlines `\n` inside strings, zero trailing commas) matching this exact schema:

{
  "slug": "exact-assigned-slug",
  "title": "Compelling Editorial Headline (EN)",
  "excerpt": "2-sentence preview hook (140-180 chars)",
  "category": "Exact assigned category",
  "author": "Phami Lash Pro Education",
  "coverImageUrl": "/api/media/products/.../01-main.webp",
  "bodyMarkdown": "Full 1,100-1,500 word Markdown article with GEO opening, ##/### headings, Markdown table, > **Pro tip:** callouts, 1 inline image, and verified internal links",
  "keyTakeaways": [
    "Standalone TL;DR takeaway 1.",
    "Standalone TL;DR takeaway 2.",
    "Standalone TL;DR takeaway 3.",
    "Standalone TL;DR takeaway 4."
  ],
  "faq": [
    {
      "question": "Realistic lash artist question?",
      "answer": "Concise 2-3 sentence expert answer."
    }
  ],
  "relatedProductSlugs": ["verified-slug-1", "verified-slug-2", "verified-slug-3"],
  "focusKeyword": "exact assigned focus keyword",
  "seoTitle": "50-60 char title | Phami Lash",
  "seoDescription": "140-155 char meta description",
  "readTimeMinutes": 6,
  "status": "published",
  "publishedAt": "2026-12-XX"
}
```

---

## PART 2 — FULL 20 ARTICLES (3 UPGRADED EXISTING + 17 NEW) WITH VERIFIED LIVE R2 IMAGES & SLUGS

> **Important:** Articles **#1, #2, #3** keep our 3 existing URL slugs so we upgrade them into full Lost-Artistry-style SEO/GEO powerhouses without breaking any links. Articles **#4–#20** are 17 brand-new pillar guides.
> For each article's **inline body image**, replace `01-main.webp` with `02-hover.webp` from the same product folder (all `02-hover.webp` files are verified live on R2!).

| # | Type | Exact `slug` | `focusKeyword` | `category` | `publishedAt` | Verified `coverImageUrl` | Verified `relatedProductSlugs` |
|---|---|---|---|---|---|---|---|
| 1 | **Upgrade** | `short-stem-vs-long-stem-premade-fans-guide` | `short stem vs long stem premade fans` | `Lash Technique` | `2026-12-18` | `/api/media/products/mi-fan-6d-mix-size/01-main.webp` | `mi-fan-6d-mix-size`, `mi-fan-volume-4d-005-cong-c-1000-fan`, `mi-fan-10d-mix`, `nhip-gap-mi-fan-10d-20d` |
| 2 | **Upgrade** | `how-to-map-anime-wispy-lash-sets` | `anime wispy lash mapping` | `Lash Mapping` | `2026-12-17` | `/api/media/products/mi-khay-douyin-ngon-bay/01-main.webp` | `mi-khay-douyin-ngon-bay`, `mi-bong-xu-douyin-trung-hoa-mix-size`, `nhip-chim-canh-cut-douyin-mui-nham`, `nhip-noi-mi-douyin` |
| 3 | **Upgrade** | `maximizing-lash-retention-across-climates` | `how to improve lash extension retention` | `Retention & Science` | `2026-12-16` | `/api/media/products/mi-fan-5d-1000-fan/01-main.webp` | `mi-fan-5d-1000-fan`, `mi-khay-crystal-mix-size`, `giay-lau-dau-keo`, `bang-keo-nhat-dan-mi-duoi` |
| 4 | New | `3d-to-14d-premade-volume-fans-weight-chart` | `premade volume fans weight chart` | `Product Guides` | `2026-12-15` | `/api/media/products/mi-fan-volume-4d-005-cong-c-1000-fan/01-main.webp` | `mi-fan-volume-4d-005-cong-c-1000-fan`, `mi-fan-6d-1000-fan`, `mi-fan-10d-mix`, `mi-fan-14d-500-fan` |
| 5 | New | `heat-bonded-vs-glue-bonded-premade-fans` | `heat bonded vs glue bonded premade fans` | `Retention & Science` | `2026-12-14` | `/api/media/products/mi-fan-8d-500-fan/01-main.webp` | `mi-fan-8d-500-fan`, `mi-fan-5d-1000-fan`, `mi-fan-6d-1000-fan` |
| 6 | New | `lash-curl-chart-j-b-c-cc-d-l-u-guide` | `lash extension curl chart` | `Lash Mapping` | `2026-12-13` | `/api/media/products/mi-khay-crystal-mix-size/01-main.webp` | `mi-khay-crystal-mix-size`, `mi-khay-crystal-cong-cc`, `mi-khay-crystal-cong-d`, `mi-khay-crystal-cong-u` |
| 7 | New | `yy-lashes-vs-classic-vs-volume-guide` | `yy lash extensions vs classic` | `Product Guides` | `2026-12-12` | `/api/media/products/mi-khay-crystal-yy-mix/01-main.webp` | `mi-khay-crystal-yy-mix`, `mi-khay-yy-0-07mm`, `mi-khay-crystal-mix-size` |
| 8 | New | `douyin-and-manga-lash-mapping-blueprint` | `douyin lash mapping guide` | `Lash Mapping` | `2026-12-11` | `/api/media/products/mi-bong-xu-douyin-trung-hoa-mix-size/01-main.webp` | `mi-bong-xu-douyin-trung-hoa-mix-size`, `mi-khay-douyin-ngon-bay`, `nhip-chim-canh-cut-douyin-mui-nham`, `nhip-noi-mi-douyin` |
| 9 | New | `brown-lash-extensions-styling-guide` | `brown lash extensions guide` | `Lash Mapping` | `2026-12-10` | `/api/media/products/mi-mau-nau-tay/01-main.webp` | `mi-mau-nau-tay`, `mi-nau-tay-mix-size`, `mi-khay-mau-crystal-mix` |
| 10 | New | `colored-and-glitter-lash-extensions-editorial` | `colored lash extensions mapping` | `Lash Mapping` | `2026-12-09` | `/api/media/products/mi-fan-5d-mix-7-mau/01-main.webp` | `mi-fan-5d-mix-7-mau`, `mi-fan-5d-xanh-duong`, `mi-fan-5d-mau-tim`, `mi-kim-tuyen-cong-c` |
| 11 | New | `how-to-choose-lash-isolation-and-volume-tweezers` | `best lash extension tweezers` | `Product Guides` | `2026-12-08` | `/api/media/products/nhip-gap-mi-fan-10d-20d/01-main.webp` | `nhip-gap-mi-fan-10d-20d`, `nhip-noi-mi-pakistan-mui-nham`, `nhip-tach-mi-ca-heo`, `nhip-noi-mi-classic-ca-heo-vang` |
| 12 | New | `how-to-clean-calibrate-and-sanitize-lash-tweezers` | `how to sanitize lash tweezers` | `Lash Technique` | `2026-12-07` | `/api/media/products/nhip-tach-mi/01-main.webp` | `nhip-tach-mi`, `nhip-tach-mi-dau-cong`, `nhip-noi-mi-dau-thang`, `giay-lau-dau-keo` |
| 13 | New | `easy-fan-blooming-lashes-vs-premade-fans` | `easy fan lashes vs premade fans` | `Lash Technique` | `2026-12-06` | `/api/media/products/mi-tru-hoa-than-5d/01-main.webp` | `mi-tru-hoa-than-5d`, `mi-bong-xu-douyin-trung-hoa-mix-size`, `mi-fan-5d-mix-size` |
| 14 | New | `bottom-lash-extensions-application-and-taping` | `bottom lash extensions guide` | `Lash Technique` | `2026-12-05` | `/api/media/products/gel-pad-dan-mi-duoi/01-main.webp` | `gel-pad-dan-mi-duoi`, `bang-keo-nhat-dan-mi-duoi`, `nhip-noi-mi-classic-mui-ngan` |
| 15 | New | `lash-extension-diameter-003-005-007-010-safety` | `lash extension thickness chart` | `Retention & Science` | `2026-12-04` | `/api/media/products/mi-fan-12d-500-fan/01-main.webp` | `mi-fan-volume-4d-005-cong-c-1000-fan`, `mi-fan-12d-500-fan`, `mi-fan-20d-500-fan`, `mi-fan-3d` |
| 16 | New | `how-to-cut-full-set-lash-time-under-90-minutes` | `how to lash faster premade fans` | `Studio Business` | `2026-12-03` | `/api/media/products/mi-fan-10d-mix/01-main.webp` | `mi-fan-10d-mix`, `mi-fan-6d-mix-size`, `bang-cong-dan-line-mi`, `hop-dung-mi-fan-vuong` |
| 17 | New | `korean-pbt-fiber-science-true-matte-curl-retention` | `korean pbt lash extensions quality` | `Retention & Science` | `2026-12-02` | `/api/media/products/mi-fan-7d-1000-fan/01-main.webp` | `mi-fan-7d-1000-fan`, `mi-fan-volume-10d`, `mi-khay-crystal-mix-size` |
| 18 | New | `beginner-lash-artist-practice-roadmap-mannequin` | `beginner lash extension practice kit` | `Studio Business` | `2026-12-01` | `/api/media/products/combo-hoc-noi-mi-7/01-main.webp` | `combo-hoc-noi-mi-7`, `combo-hoc-noi-mi-9`, `dau-ma-no-canh-noi-mi`, `long-mi-gia-tap-noi` |
| 19 | New | `lash-lift-silicone-shield-sizing-ss-to-ll-guide` | `lash lift shield size chart` | `Lash Technique` | `2026-11-30` | `/api/media/products/truc-uon-mi-silicon-hong/01-main.webp` | `truc-uon-mi-silicon-hong`, `bang-do-rua-mat`, `bang-keo-nhat-dan-mi-duoi` |
| 20 | New | `wholesale-lash-supplies-salon-profit-margin-guide` | `wholesale lash extension supplies profit` | `Studio Business` | `2026-11-29` | `/api/media/products/mi-fan-14d-1000-fan/01-main.webp` | `mi-fan-14d-1000-fan`, `mi-fan-4d-1000-fan`, `mi-fan-5d-mix-size`, `mi-fan-3d-mix-size` |

---

## PART 3 — VERIFIED COLLECTION & GUIDE URLS FOR INTERNAL LINKS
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
