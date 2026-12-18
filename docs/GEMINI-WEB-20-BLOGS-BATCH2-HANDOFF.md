# Gemini Web Handoff (Batch 2) — 20 Additional SEO & GEO Blog Articles (#21–#40) for Phami Lash (`phamilash.com`)

> **Mục tiêu:** Chạy song song ở tab Gemini Web thứ 2 để viết thêm **20 bài chuyên sâu hoàn toàn khác (Bài #21–#40)** — không trùng lặp bất kỳ chủ đề nào trong Batch 1 ([GEMINI-WEB-20-BLOGS-HANDOFF.md](file:///d:/phamilash/docs/GEMINI-WEB-20-BLOGS-HANDOFF.md)), nâng tổng kho nội dung SEO/GEO trước Go-Live lên **40 bài chuẩn phong cách web mẫu (`Lost Artistry Lash`)**.
>
> **Hướng dẫn chạy ở tab Gemini Web mới (`https://gemini.google.com`):**
> 1. Copy toàn bộ **PART 1 (Master Prompt)** + **PART 2 (Bảng 20 bài #21–#40 kèm ảnh R2 thật & slug SP thật)** dán vào tab Gemini Web mới.
> 2. Chia làm **4 lượt** trong cùng tab chat đó để Gemini viết dài, sâu (1.100–1.500 từ/bài) không bị cắt:
>    - Lượt 1: *"Write articles #21 to #25 as a valid JSON array following the exact schema."*
>    - Lượt 2: *"Continue with articles #26 to #30 as a valid JSON array."*
>    - Lượt 3: *"Continue with articles #31 to #35 as a valid JSON array."*
>    - Lượt 4: *"Finish with articles #36 to #40 as a valid JSON array."*
> 3. Lưu gộp 20 bài này thành file `d:\phamilash\data-import\blog-20-articles-batch2.json` rồi đưa lại đây — em sẽ nạp cả 2 file (tổng **40 bài**) vào D1 `blog_articles` trong 1 lần!

---

## PART 1 — COPY-PASTE MASTER PROMPT FOR GEMINI WEB

```text
You are the Head Lash Educator & Technical SEO/GEO Editor for **Phami Lash** (`https://phamilash.com`), an international lash supply brand handcrafted in Ho Chi Minh City, Vietnam and shipped worldwide to lash artists, studio owners, and lash academies across the US, Canada, Australia, UK, and Europe.

### EDITORIAL VOICE & REFERENCE STYLE (MANDATORY — INSPIRED BY LOST ARTISTRY LASH)
Write in the authentic, modern, educator-to-artist voice of leading North American / Australian lash academy blogs (like Lost Artistry Lash):
- **Tone:** Warm, sharp, practical, peer-to-peer lash educator ("Hey lash artists / Every lash tech hits that moment mid-set when..."). Zero stiff corporate tone, zero generic AI filler ("In today's fast-paced beauty industry...", "In conclusion...").
- **Studio-Floor Precision:** Use real millimeter measurements (`0.03mm`, `0.05mm`, `0.07mm`, `0.10mm`, `5–16mm`), curl geometry (`J/B/C/CC/D/L/M/U`), taping angles, layering rows (top/middle/bottom), isolation ergonomics, and real studio math.
- **Brand Name:** Always write **Phami Lash** (two words). Never mention any competitor brand or Vietnamese domestic domain.
- **Export-Safe Product Scope ONLY:** Recommend ONLY dry lash supplies sold on Phami Lash: premade volume fans (3D–20D), wispy/Katun spikes, classic/volume/cashmere/silk/colored/rhinestone lash trays, bottom lash trays, hand-tested Pakistan/stainless tweezers & tweezer sets, training kits, silicone lash lift shields, foam/Japanese under-eye tape, inspection mirrors, spoolie wands, lash organizers, glue rings/flower cups, and precision scissors. Never invent or link to liquid adhesives/removers/primers we do not sell.

### SEO + GEO (AI OVERVIEW / CHATGPT / PERPLEXITY CITATION) STRUCTURE
Every article MUST follow this exact high-ranking blueprint:
1. **Length:** **1,100–1,500 words** in `bodyMarkdown`.
2. **Direct GEO Answer Opening:** Start `bodyMarkdown` with a crisp 45–65 word direct-answer paragraph that cleanly answers the search query for Google AI Overviews & Perplexity citations.
3. **Scannable Formatting:**
   - Clear `##` and `###` subheadings containing natural semantic variations of `focusKeyword`.
   - At least **1 structured Markdown comparison/reference table** (`| Column A | Column B | Column C |`).
   - Step-by-step mapping zones or lash-room checklists.
   - **1–2 signature educator callout blockquotes** formatted as `> **Pro tip:** ...`.
4. **1 Inline Visual:** Embed **1 inline Markdown image** inside `bodyMarkdown` using the exact assigned `/api/media/products/.../02-hover.webp` path with descriptive SEO alt text.
5. **2–3 Natural Internal Links:** Link organically inside `bodyMarkdown` to the verified `/products/<slug>` and `/collections/<slug>` URLs assigned to that article (never invent slugs).
6. **GEO Key Takeaways (`keyTakeaways`):** 4–5 crisp, standalone TL;DR bullet sentences.
7. **FAQ Schema (`faq`):** 4–5 realistic lash-artist questions with concise 2–3 sentence expert answers (for `FAQPage` JSON-LD).
8. **Meta Tags:**
   - `seoTitle`: 50–60 characters, includes `focusKeyword` + `| Phami Lash`.
   - `seoDescription`: 140–155 characters, action-oriented meta summary containing `focusKeyword`.

### STRICT JSON OUTPUT FORMAT
Return ONLY a valid raw JSON array `[ { ... }, { ... } ]` (inside a single ```json code block, properly escaped newlines `\n`, zero trailing commas) matching this exact schema:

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
  "publishedAt": "2026-11-XX"
}
```

---

## PART 2 — 20 BRAND-NEW TOPICS (BATCH 2: #21–#40) WITH VERIFIED LIVE R2 IMAGES & SLUGS

> Every `coverImageUrl` and `relatedProductSlugs` below is **100% verified live** on `phamilash.com` and distinct from Batch 1 (#1–#20).
> For each article's **inline body image**, replace `01-main.webp` with `02-hover.webp` from the same product folder.

| # | Exact `slug` | `focusKeyword` | `category` | `publishedAt` | Verified `coverImageUrl` | Verified `relatedProductSlugs` |
|---|---|---|---|---|---|---|
| 21 | `cat-eye-vs-doll-eye-vs-squirrel-lash-mapping` | `cat eye vs doll eye lash mapping` | `Lash Mapping` | `2026-11-28` | `/api/media/products/mi-khay-crystal-cong-c/01-main.webp` | `mi-khay-crystal-cong-c`, `mi-fan-7d-mix-size`, `mi-khay-to-lua` |
| 22 | `l-curl-lash-mapping-hooded-and-monolid-eyes` | `l curl lash extensions hooded eyes` | `Lash Mapping` | `2026-11-27` | `/api/media/products/mi-khay-crystal-cong-l/01-main.webp` | `mi-khay-crystal-cong-l`, `mi-khay-trung-hoa-mix`, `mi-khay-crystal-cong-c` |
| 23 | `wet-look-and-katun-spike-lash-mapping-guide` | `wet look lash extensions mapping` | `Lash Mapping` | `2026-11-26` | `/api/media/products/mi-tru-katun-5d-wispy/01-main.webp` | `mi-tru-katun-5d-wispy`, `mi-tru-katun-mix-12-15mm`, `mi-fan-katun-7d-size-le`, `mi-fan-wispy-5d-mix` |
| 24 | `mega-volume-003mm-12d-to-20d-safety-guide` | `mega volume lash extensions 0.03mm` | `Retention & Science` | `2026-11-25` | `/api/media/products/mi-long-tho-magic/01-main.webp` | `mi-long-tho-magic`, `mi-fan-16d-mix-size`, `mi-fan-20d-mix-size`, `nhip-noi-mi-pakistan-10-20d` |
| 25 | `hybrid-lash-extensions-ratio-classic-premade-fans` | `hybrid lash extensions ratio guide` | `Lash Technique` | `2026-11-24` | `/api/media/products/mi-fan-3d-1000-fan/01-main.webp` | `mi-fan-3d-1000-fan`, `mi-khay-to-lua`, `mi-fan-wispy-5d-mix` |
| 26 | `inner-and-outer-corner-lash-extension-mastery` | `inner corner lash extensions tips` | `Lash Technique` | `2026-11-23` | `/api/media/products/nhip-noi-mi-dau-cong/01-main.webp` | `nhip-noi-mi-dau-cong`, `mi-duoi-mix-cong-b-j`, `mi-khay-crystal-cong-b-j` |
| 27 | `under-eye-taping-and-eyelid-lifting-techniques` | `lash extension taping techniques` | `Lash Technique` | `2026-11-22` | `/api/media/products/bang-keo-noi-mi-simili/01-main.webp` | `bang-keo-noi-mi-simili`, `bang-keo-gai-dan-mi-duoi`, `keo-cat-tia-long-mi` |
| 28 | `lash-layering-top-middle-bottom-row-mapping` | `lash layering technique guide` | `Lash Mapping` | `2026-11-21` | `/api/media/products/mi-fan-8d-1000-fan/01-main.webp` | `mi-fan-8d-1000-fan`, `mi-fan-12d-mix`, `nhip-noi-mi-volume-tron` |
| 29 | `lash-inspection-mirror-7-point-quality-check` | `lash extension quality check mirror` | `Lash Technique` | `2026-11-20` | `/api/media/products/guong-noi-mi-hoang-cung-tron/01-main.webp` | `guong-noi-mi-hoang-cung-tron`, `choi-chai-mi-kim-tuyen`, `nhip-noi-mi-dau-thang-pakistan` |
| 30 | `45-degree-vs-90-degree-vs-straight-lash-tweezers` | `lash tweezer angles guide` | `Product Guides` | `2026-11-19` | `/api/media/products/bo-nhip-noi-mi-pakistan/01-main.webp` | `bo-nhip-noi-mi-pakistan`, `nhip-noi-mi-classic-45-do`, `bo-nhip-tao-fan-volume`, `nhip-noi-mi-dau-thang-vang` |
| 31 | `lash-extension-aftercare-guide-for-salon-clients` | `lash extension aftercare routine` | `Retention & Science` | `2026-11-18` | `/api/media/products/choi-chai-mi-kim-tuyen/01-main.webp` | `choi-chai-mi-kim-tuyen`, `mi-fan-7d-mix-size`, `mi-long-chon-mix` |
| 32 | `faux-mink-cashmere-vs-silk-lash-extensions` | `cashmere vs silk lash extensions` | `Product Guides` | `2026-11-17` | `/api/media/products/mi-long-chon-mix/01-main.webp` | `mi-long-chon-mix`, `mi-long-chon`, `mi-khay-to-lua`, `mi-long-tho-magic` |
| 33 | `festive-colored-and-rhinestone-lash-sets-guide` | `colored lash extensions ideas` | `Lash Mapping` | `2026-11-16` | `/api/media/products/mi-mix-6-mau-cong-d/01-main.webp` | `mi-mix-6-mau-cong-d`, `mi-mau-do-ruou-vang`, `mi-mau-xanh-mong-ket`, `mi-khay-crystal-dinh-da` |
| 34 | `how-to-organize-your-lash-cart-and-fan-station` | `lash cart organization setup` | `Studio Business` | `2026-11-15` | `/api/media/products/hop-dung-mi-10-ngan/01-main.webp` | `hop-dung-mi-10-ngan`, `nut-dung-keo-1kg`, `nhip-noi-mi-dau-cong-classic` |
| 35 | `premade-fan-lash-fills-pricing-and-timing-guide` | `lash extension fill pricing guide` | `Studio Business` | `2026-11-14` | `/api/media/products/mi-fan-12d-mix/01-main.webp` | `mi-fan-12d-mix`, `mi-fan-volume-12d`, `nhip-tao-fan-volume` |
| 36 | `building-student-lash-training-kits-for-academies` | `lash training kit essentials` | `Studio Business` | `2026-11-13` | `/api/media/products/combo-hoc-noi-mi-13/01-main.webp` | `combo-hoc-noi-mi-13`, `combo-hoc-noi-mi-11`, `combo-hoc-noi-mi-2` |
| 37 | `fine-vs-coarse-natural-lashes-safe-length-chart` | `safe lash extension length natural lashes` | `Retention & Science` | `2026-11-12` | `/api/media/products/mi-fan-volume-12d/01-main.webp` | `mi-fan-3d-1000-fan`, `mi-fan-8d-1000-fan`, `mi-long-tho-magic` |
| 38 | `narrow-vs-wide-volume-fans-density-and-texture` | `narrow vs wide volume lash fans` | `Lash Technique` | `2026-11-11` | `/api/media/products/mi-fan-14d-mix-size/01-main.webp` | `mi-fan-14d-mix-size`, `mi-fan-wispy-5d-mix`, `nhip-noi-mi-pakistan` |
| 39 | `b-curl-and-j-curl-natural-mature-eye-lash-sets` | `b curl vs j curl lash extensions` | `Lash Mapping` | `2026-11-10` | `/api/media/products/mi-khay-crystal-cong-b-j/01-main.webp` | `mi-khay-crystal-cong-b-j`, `mi-duoi-mix-cong-b-j`, `nhip-noi-mi-classic-vang-pakistan` |
| 40 | `monthly-lash-salon-inventory-and-restock-checklist` | `lash salon inventory checklist` | `Studio Business` | `2026-11-09` | `/api/media/products/truc-uon-mi-hinh-dao/01-main.webp` | `nut-dung-keo-1kg`, `truc-uon-mi-hinh-dao`, `truc-uon-mi-nang-cung`, `hop-dung-mi-10-ngan` |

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
