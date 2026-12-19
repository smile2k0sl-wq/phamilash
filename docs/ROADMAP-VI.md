# Lộ Trình Nâng Cấp Toàn Diện (Master Roadmap) — Phami Lash Global (`phamilash.com`)

> **Tài liệu nguồn duy nhất về Roadmap** để theo dõi mọi hạng mục còn lại và tính năng nâng cấp sau Go-Live, không bị sót khi chuyển phiên làm việc hoặc đổi tài khoản AI.
> Cập nhật lần cuối: **2026-12-19** · Kiến trúc: **100% Cloudflare Free** (Workers + D1 + R2 + KV + Workers AI + Zero Trust + Turnstile + Email Routing + Resend Free).

---

## ⚠️ Quy tắc đóng băng trong lúc chờ Bộ Công Thương duyệt (`online.gov.vn`)

Hồ sơ `phamilash.com` hiện đang ở trạng thái **Chờ duyệt**. Trong thời gian này:
- **GIỮ NGUYÊN TUYỆT ĐỐI:** 5 trang chính sách (`Shipping Policy`, `Return & Refund Policy`, `Privacy Policy`, `Terms of Service`, `Contact Us`), khối **COMPANY INFORMATION (HKD)** ở Footer và cụm 4 biểu tượng thanh toán (`PayPal`, `Visa`, `Mastercard`, `American Express`).
- Các chỉnh sửa giao diện mobile/đa màn hình, tối ưu hiệu năng, CMS nội bộ `/mi-tam`, email và tính năng không chạm vào 3 vùng trên đều triển khai bình thường.

---

## Giai đoạn A — Ưu tiên SỐ 1 (SEO/AEO/GEO + Tự động hóa Email chuẩn WooCommerce + UI)

### A1. Nâng cấp Tối ưu SEO / AEO / GEO Quốc tế Toàn Diện
- [ ] **Đổi toàn bộ 250 Slug sản phẩm sang tiếng Anh chuẩn SEO/AEO/GEO + Bảng Redirect 301 tự động:**
  - Chuyển slug tiếng Việt cũ (`mi-fan-volume-4d-005-cong-c-1000-fan`) sang tiếng Anh trùng tiêu đề (`4d-premade-volume-lash-fans-005-c-curl-1000-fans`).
  - Lưu bảng ánh xạ `old_slug → new_slug` trả về **HTTP 301 Permanent Redirect** để **không gãy link PDF đã nộp Bộ Công Thương**, không mất index Google, và không ảnh hưởng đồng bộ kho Sapo (vì Sapo nối bằng `sapo_variant_id` + `sapo_sku`).
- [ ] **Tối ưu AEO / GEO cho công cụ tìm kiếm AI (ChatGPT, Perplexity, Google AI Overviews, Claude):**
  - Tạo **`/llms.txt`** & **`/llms-full.txt`** chuẩn quốc tế liệt kê thương hiệu, danh mục, chính sách giao vận toàn cầu, dòng sản phẩm chủ lực và 40 bài kiến thức nối mi để AI trích dẫn trực tiếp `phamilash.com`.
  - Tối ưu **`/robots.txt`** mở tường minh cho `Googlebot`, `OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot` đồng thời chặn quét `/mi-tam`, `/cart`, `/checkout`, `/account`.
  - Hoàn thiện **`canonical` URL**, **Open Graph (`og:title`, `og:description`, `og:image`, `og:price:amount`)** và **Twitter Card** trên 100% trang Sản phẩm, Danh mục, Blog và Trang chủ.
  - Bổ sung **`FAQPage` Schema + `MerchantReturnPolicy` + `OfferShippingDetails`** vào JSON-LD trang sản phẩm để hiển thị sao đánh giá, giá USD, tình trạng còn hàng và chính sách ship/đổi trả ngay trên Google Search & AI Answers.

### A2. Tự động hóa 100% Email Giao Dịch & Bộ Template Luxury (Chuẩn WooCommerce — Resend Free 3.000 thư/tháng)
- [ ] **Bộ Email Template Luxury đồng bộ thương hiệu Phami Lash** (Espresso `#22201F`, Blush `#E4A3B5`, Burgundy `#8F3855`, logo chính thức, hiển thị đẹp trên Gmail Mobile, Apple Mail, Outlook).
- [ ] **Tự động hóa 2 chiều (Khách + Chủ shop `orders@phamilash.com`) cho toàn bộ 8 sự kiện:**
  1. Đơn `pending_inquiry` (đã có — nâng cấp giao diện Luxury Template).
  2. Đơn `paid` (bổ sung **BCC tự động về `orders@phamilash.com`** + `reply_to` + link mở nhanh đơn trong `/mi-tam`).
  3. **Chuyển trạng thái `processing` / `shipped` + Mã vận đơn** trong `/mi-tam` → tự động bắn email báo đã gửi hàng kèm link theo dõi cho khách (chị gái không cần tự gõ tiếng Anh).
  4. **Chuyển trạng thái `delivered`** → tự động gửi email cảm ơn & xác nhận đã giao thành công.
  5. **Chuyển trạng thái `cancelled` / `refunded`** → tự động gửi email thông báo hủy/hoàn tiền minh bạch + tùy chọn tự hoàn tồn kho.
  6. **Chào mừng Newsletter (`WELCOME10`)** → tự gửi mã giảm giá 10% ngay khi khách đăng ký.
  7. **Form Liên hệ (`Contact Us`) & Đăng ký Sỉ (`Wholesale`)** → tự động gửi thông báo về `support@` / `wholesale@phamilash.com` kèm email xác nhận đã tiếp nhận cho khách.
  8. **Báo hàng về (`Back in Stock`)** → nâng cấp lên Luxury Template (tự chạy khi restock từ Sapo hoặc bấm nút trong `/mi-tam`).
- [ ] **Hoàn thiện các tính năng còn thiếu so với WooCommerce trong `/mi-tam`:**
  - **Order Timeline & Customer Order Notes:** Nhật ký lịch sử từng mốc đơn hàng (đặt đơn, thanh toán, trừ kho Sapo, đã gửi email nào) + ô **"Gửi ghi chú cho khách qua Email"** và nút **"Gửi lại Email hóa đơn (Resend Email)"** 1 chạm.
  - **Tab Quản lý Mã Giảm Giá (Coupons CRUD) đầy đủ trong `/mi-tam`:** Tạo/sửa/tắt mã giảm giá (% hoặc $ cố định), đơn tối thiểu, giới hạn số lượt dùng, ngày hết hạn (không cần đụng DB).
  - **Hoàn tồn kho tự động (Restock on Cancel/Refund):** Khi chị gái chuyển đơn sang Hủy/Hoàn tiền trong `/mi-tam`, hiện 1 checkbox hoàn lại tồn kho D1 + Sapo an toàn.
- [ ] **Thiết lập Reply khách bằng đuôi `@phamilash.com` — Mẹo 0đ dễ bàn giao nhất cho chị gái (không cần học app mới):**
  1. Tạo **1 tài khoản Gmail mới hoàn toàn riêng cho shop** (VD: `phamilash.official@gmail.com` — miễn phí 15GB, tách sạch Gmail cá nhân của anh và của chị gái).
  2. Vào **Cloudflare Dashboard → Email → Email Routing → Destination addresses** → thêm địa chỉ Gmail mới của shop, xác nhận link kích hoạt, rồi đổi đích chuyển tiếp của 4 địa chỉ (`orders@`, `support@`, `wholesale@`, `privacy@phamilash.com`) sang Gmail mới đó.
  3. Mở Gmail mới của shop trên máy tính → **Cài đặt (bánh răng) → Xem tất cả chế độ cài đặt → Tài khoản và nhập (Accounts and Import) → Gửi thư bằng địa chỉ khác → Thêm địa chỉ email khác**, lần lượt thêm 4 địa chỉ `@phamilash.com` với thông số SMTP miễn phí của Resend:
     - **SMTP Server:** `smtp.resend.com` · **Port:** `465` (SSL)
     - **Username:** `resend`
     - **Password:** mã `RESEND_API_KEY` đang dùng.
  4. Xác nhận mã OTP gửi về hộp thư đến của Gmail shop, rồi tích chọn **"Trả lời từ cùng một địa chỉ đã nhận thư" (Reply from the same address the message was sent to)**.
  5. Cài app **Gmail** trên điện thoại chị gái và đăng nhập tài khoản Gmail shop này: chị nhận và trả lời khách **100% hiển thị đuôi `@phamilash.com`**, không bao giờ lộ `@gmail.com`, không cần sửa DNS/MX, 0đ trọn đời.
  6. Dán sẵn chữ ký HTML & 6 mẫu trả lời nhanh từ `docs/GMAIL-SIGNATURE-AND-TEMPLATES.html`.

### A3. Hoàn thiện Hiệu Năng Siêu Nhẹ & Giao diện Mobile / Đa Màn Hình (13+ Hạng Mục)

> **Lưu ý kiểm tra đa màn hình:** Chủ shop không có nhiều thiết bị test nên bắt buộc QA tự động (Playwright + kiểm tra layout) đủ 4 mốc: **Mobile 375–390px, Mobile lớn 430px, Tablet 768–1024px, Desktop 1440–1920px**.

0. **🔴 [ƯU TIÊN TUYỆT ĐỐI #0 — NGUYÊN NHÂN CHÍNH GÂY LAG/CHẬM/TRẮNG TRANG] Giảm 95% dung lượng HTML Trang chủ (`1.14 MB` → `<80 KB`) & `/collections/all` (`3.03 MB` → `<100 KB`):**
   - *Đo thực tế 2026-12-19:* `/` đang nặng `1.14 MB` HTML, `/collections/all` nặng `3.03 MB` HTML (`ttfb 1.67s`, `total 1.98s`), `/products/mi-fan-6d-1000-fan` nặng `262 KB` — nguyên nhân là toàn bộ mảng 3.215 `variants` đang bị nhồi thẳng vào HTML để phục vụ `QuickViewModal`!
   - *Giải pháp triệt để (không giảm trải nghiệm mua):*
     1. Tạo endpoint siêu nhẹ `GET /api/products/[slug]` (đọc từ 3-tier cache, `Cache-Control: public, max-age=60, s-maxage=300`) trả về đầy đủ `variants` của đúng 1 sản phẩm.
     2. Nâng cấp `QuickViewModal.tsx` khi mở lên nếu `product.variants` là bản rút gọn thì tự fetch `/api/products/[slug]` trong ~30ms (kèm skeleton nhỏ gọn) để hiển thị đủ 100% Curl / Dimension / Length / tồn kho.
     3. Chuyển `SmartProductCard` (trên Trang chủ, `/collections/`, `/search`, Related PDP) nhận `ProductCardSummary` siêu gọn (chỉ `id`, `slug`, `title`, `images[0..1]`, `minPriceUsdCents`, `compareAtPriceCents`, `variantCount`, `inStock`, `badges`, `facetSummary` cho bộ lọc) — **KHÔNG nhồi 50–100 `variants` vào HTML nữa!**
     4. Chuyển lọc/phân trang `/collections/[slug]` sang nhẹ hoàn toàn (không nhồi 3.215 biến thể vào `<astro-island props>`), mục tiêu **mọi trang tải `<0.4s` ngay cả trên 4G**!
   - *Hạ tầng khuyến nghị trước Go-Live chạy Ads:* Nâng cấp **Cloudflare Workers Paid ($5/tháng)** (mở trần CPU từ `10ms` → `30.000ms` và D1 từ `5M/ngày` → `25 Tỷ dòng/tháng` bằng 1 cú bấm trên Dashboard, không cần đổi code).

1. **✅ [ĐÃ XỬ LÝ LIVE] Lỗi màn trắng / tải file + Phân trang + Xóa gạch ngang thừa + Bo tròn tab danh mục ở `/collections/` (Ảnh 5 & ảnh `/collections/all`):**
   - Đã rút gọn dữ liệu truyền vào `CollectionBrowser` (bỏ `description`, `specs`, ảnh phụ thừa — giữ đủ `variants`), thêm **Phân trang 24 sản phẩm/trang** (giảm tải trang `All Products` / `Sale` cực nhẹ), xóa đường gạch ngang trên thừa (`border-y` → `border-b`) và bo tròn toàn bộ tab chuyển danh mục (`rounded-full`).
2. **🔴 Lỗi chọn biến thể `LENGTH` bị gạch ngang (hết hàng) nhưng vẫn hiện `IN STOCK` & thêm giỏ/checkout được (Ảnh 1):**
   - *Nguyên nhân:* Một số sản phẩm (như *Chestnut Brown Lash Extension Tray*) có biến thể thực tế lưu `length = null` trong khi biến thể khác có `"Mixed Lengths"`, làm nút `Mixed Lengths` hiện gạch ngang mờ dù biến thể đang chọn vẫn còn hàng (`stock > 0`).
   - *Cách xử lý:* Trong `ProductDetailClient.tsx` & `QuickViewModal.tsx`, ẩn nhóm chọn thuộc tính nếu biến thể hiện tại không dùng thuộc tính đó hoặc chỉ có 1 giá trị không khả dụng; đồng thời khóa chặt cả nút `Add to Cart` / `Quick Add` / Checkout nếu biến thể thực sự `stock <= 0` hoặc chưa khớp biến thể hợp lệ.
3. **✅ [ĐÃ XỬ LÝ LIVE] Bộ lọc `AVAILABILITY` chọn `In stock` hoặc `Out of stock` không hiện chấm tròn đã chọn (Ảnh 2–3):**
   - *Nguyên nhân:* `filterPanels` render cả ở desktop sidebar ẩn lẫn mobile drawer dùng chung `name="availability-..."` làm xung đột radio trình duyệt. Đã tách `scope` (`desktop`/`mobile`) + thay bằng nút radio custom chấm tròn sắc nét.
4. **🟠 Ẩn nhóm chọn `DIMENSION` / `CURL` thừa khi sản phẩm chỉ có 1 giá trị cố định (Ảnh 4):**
   - *Cách xử lý:* Với các sản phẩm mi fan cố định (VD chỉ có 1 `4D` hoặc 1 `C Curl`), ẩn hàng nút chọn thừa (không bắt khách nhìn/bấm 1 nút duy nhất không đổi được) trong `ProductDetailClient.tsx` & `QuickViewModal.tsx`, chỉ giữ các thuộc tính có `>= 2` lựa chọn (như `LENGTH 8mm–16mm`).
5. **🟠 Bổ sung `Saved Studio Trays` (Yêu thích) vào Nav Menu Mobile (`SiteHeader.tsx`):**
   - Thêm lối tắt `Saved Studio Trays` kèm số lượng badge ngay trong menu ngăn kéo mobile (đồng bộ với icon trái tim trên desktop).
6. **🟠 Thu gọn Tag giảm giá (`SAVE XX%`) trên Mobile cho cân đối thẻ sản phẩm (`SmartProductCard.tsx`, `QuickViewModal.tsx`, `FeaturedProductCarousel.tsx`):**
   - Giảm padding & cỡ chữ badge giảm giá ở `<sm` (`px-2 py-0.5 text-[10px]`) để không che mất ảnh sản phẩm ở lưới 2 cột mobile.
7. **🟠 Sửa lỗi tràn lề phải trên Mobile ở Blog, Shipping Policy và rà soát toàn site (Ảnh 6):**
   - *Nguyên nhân:* Ảnh/bảng/khối `KEY TAKEAWAYS` hoặc container không có `min-w-0 max-w-full overflow-x-clip` khiến lề phải bị cắt sát mép trên iPhone 390px.
   - *Cách xử lý:* Rà soát toàn bộ `blogs/news/[slug].astro`, `pages/[slug].astro`, `pages/*.astro`, `index.astro`, đảm bảo mọi container, ảnh, bảng (`overflow-x-auto`) và chữ dài (`break-words`) đều chuẩn padding `px-4 sm:px-6 lg:px-10 xl:px-12` trên mobile.
   - *✅ Chủ shop đã duyệt:* Xử lý luôn cho `shipping-policy` & `Contact Us` — **chỉ chỉnh thuần CSS khung lề & bo góc, tuyệt đối không đổi 1 chữ nội dung pháp lý BCT**.
8. **🟠 Thêm nút `View All Guides` ở khối Blog Trang chủ + Phân trang & Lọc chủ đề cho trang `/blogs/news` (`src/pages/index.astro`, `src/pages/blogs/news/index.astro`):**
   - Gắn nút `View All Guides` dẫn thẳng tới `/blogs/news` ở Trang chủ.
   - Bổ sung **Phân trang 12 bài/trang** (kèm lọc nhanh theo chủ đề bài viết) cho trang `/blogs/news` đang có 40 bài viết để tải cực nhẹ, không phải cuộn quá dài trên mobile/desktop.
9. **🟠 Cơ chế Cuộn Trang thông minh (Mở trang mới → lên đầu trang; Bấm Back → giữ đúng vị trí cũ):**
   - *Nguyên nhân:* Đoạn script trong `BaseLayout.astro` hiện ép `history.scrollRestoration = 'manual'` + `window.scrollTo(0, 0)` ở mọi lần tải trang (kể cả khi bấm Back).
   - *Cách xử lý:* Phân biệt `performance.getEntriesByType('navigation')[0]?.type === 'back_forward'` và `event.persisted` (bfcache) → chỉ `scrollTo(0, 0)` khi đi tới trang mới (`navigate`), còn khi bấm **Back/Forward** thì trả về đúng vị trí cuộn cũ của khách!
10. **🟠 Nâng cấp trang `Search Store` (`/search`) có đầy đủ Bộ lọc chuẩn như `/collections/` + Rà soát đồng bộ Bo Góc toàn site (Ảnh 7):**
    - Tái sử dụng bộ lọc & sắp xếp chuẩn từ `CollectionBrowser.tsx` ngay trên trang `src/pages/search.astro`.
    - Quét toàn site (`search.astro`, `collections/[slug].astro` quick category pills, `ContactFlow.tsx`, `Checkout`, `Account`, `FAQ`, `Wholesale`, `Blog`, `Buttons/Inputs/Selects`) loại bỏ 100% các ô input/nút/card còn **vuông góc** → đồng bộ `rounded-lg` / `rounded-full` / `rounded-2xl` theo đúng `AGENTS.md`.
11. **🟠 Cân đối lại kích thước Ô nhập số lượng (`QuantityInput.tsx`) trên đa màn hình (Ảnh 8):**
    - Thu gọn chiều rộng & chiều cao `QuantityInput` cân đối hơn theo ngữ cảnh (`compact` ở Cart Drawer/Checkout: `h-9 w-28`, `default` ở PDP/Spotlight: `h-11 w-32 sm:w-36`) để không bị quá to, thô trên iPhone lẫn Desktop.
12. **🟠 Thiết kế lại nút nổi `Lash Cash` (dạng tab dính mép trái) & giữ gọn Linh vật `Lash Artist Support`:**
    - **`Lash Cash`:** Làm dạng icon tab dính sát mép trái màn hình (giống tai nắm gọn, không che nội dung), khi nhấn vào mới mở rộng ra modal/panel.
    - **`Lash Artist Support` (Linh vật):** Giữ nguyên vị trí góc phải dưới quen thuộc trên desktop; trên mobile thu gọn thành nút tròn avatar linh vật nhỏ gọn (ẩn thanh chữ dài *"Lash Artist Support"*) để vừa giữ nhận diện dễ thương vừa không đè chữ/giá sản phẩm.
13. **🟠 Nâng cấp nút `SALE` trên thanh điều hướng (`SiteHeader.tsx` + `BaseLayout.astro`):**
    - Hiển thị tự động **`SALE · Starting at $X`** (hoặc tự quy đổi theo tiền tệ khách chọn) lấy động từ **biến thể giảm giá thấp nhất còn hàng trong D1** (tự cập nhật khi đổi giá/chạy Flash Sale; thiết kế gọn `whitespace-nowrap` để không làm vỡ dòng thanh menu trên laptop/tablet/mobile).

---

## Giai đoạn B — Kích hoạt Pháp lý, Thanh toán thật & Đo lường Quảng cáo

### B1. Sau khi Bộ Công Thương duyệt (`Đã xác nhận`)
- [ ] Gắn đường dẫn xác nhận Bộ Công Thương mới (`moitNoticeUrl`) vào `src/lib/data/legal.ts` và hiển thị huy hiệu "Đã thông báo Bộ Công Thương" chính thức ở Footer.

### B2. Kích hoạt Cổng Thanh Toán Quốc Tế (PayPal + OnePAY + tùy chọn Stripe)
- [ ] **PayPal Business Live + Guest Checkout:**
  - Nạp secrets (`PAYPAL_ENV=live`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`).
  - Chủ shop bật `PayPal account optional: On` trong PayPal Business Dashboard.
  - Bật `PAYPAL_ENABLED=true`, test đặt đơn thật `$1–$2` trên trình duyệt ẩn danh (Incognito) xác minh nút trả bằng thẻ không cần tài khoản PayPal + Webhook cập nhật `paid` + trừ kho 2 chiều Sapo + gửi email Resend.
- [ ] **OnePAY (Cổng thẻ quốc tế VN):**
  - Nhận tài liệu Sandbox/Live chính thức từ OnePAY → điền chuẩn field & chữ ký vào `src/lib/payments/onepay-crypto.ts` (đã cô lập sẵn `TODO(ONEPAY-SPEC)`).
  - Nạp secrets (`ONEPAY_MERCHANT_ID`, `ONEPAY_ACCESS_CODE`, `ONEPAY_HASH_SECRET`, `ONEPAY_SETTLEMENT_CURRENCY`) → bật `ONEPAY_ENABLED=true` → test Return URL + IPN.
- [ ] **Tắt chế độ Inquiry fallback** (`CHECKOUT_INQUIRY_FALLBACK=false`) sau khi cổng thanh toán online đã chạy ổn định.

### B3. Hoàn thiện Giá bán, Quảng cáo, SEO & Bàn giao cho Chị gái
- [ ] **Chốt bảng giá USD chính thức (nếu có điều chỉnh):** Kiểm tra lại giá USD trong `/mi-tam` (hoặc file `data-import/PHAMILASH-BANG-GIA-USD-DIEN-GIA.xlsx`) trước khi chạy quảng cáo trả phí.
- [ ] **Meta Pixel + Conversions API (CAPI)** (`PUBLIC_META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`) — chống trùng `event_id`.
- [ ] **TikTok Pixel + Events API** (`PUBLIC_TIKTOK_PIXEL_ID`, `TIKTOK_EVENTS_ACCESS_TOKEN`) — chống trùng `event_id`.
- [ ] **Google Search Console:** Xác minh `phamilash.com` và gửi `https://phamilash.com/sitemap.xml` (đã có đủ 250 sản phẩm + 40 bài blog SEO/GEO).
- [ ] **Google Merchant Center:** Kết nối `https://phamilash.com/feed.xml` chạy Google Shopping miễn phí & trả phí.
- [ ] **Cập nhật ảnh thật & link MXH thật** trong `/mi-tam` (Hero, Banner sỉ, Câu chuyện thương hiệu, ảnh Blog, Instagram / Pinterest / YouTube).
- [ ] **Bảo mật tài khoản & Checklist bàn giao cho Chị gái:**
  - Bật **2FA (xác thực 2 bước)** cho tài khoản Cloudflare, PayPal Business, Resend và Gmail shop.
  - Thêm email của chị gái vào chính sách **Cloudflare Zero Trust Access** để chị mở `/mi-tam` quản lý đơn hàng trực tiếp trên điện thoại/máy tính.
  - Gửi chị tài liệu hướng dẫn vận hành tiếng Việt từng bước tại `docs/USER-MANUAL-VI.md`.
  - Rà soát lần cuối nội dung 5 trang chính sách pháp lý trước khi mở thanh toán thật.

---

## Giai đoạn C — Nâng cấp Trải nghiệm Mua Lặp Lại & Bán Sỉ (8 Tính Năng Tăng Trưởng)

> Đánh giá và sắp xếp theo độ ưu tiên từ bảng kế hoạch nâng cấp của chủ shop — **6/8 tính năng chạy 100% Cloudflare Free, 0 chi phí phát sinh**.

### C1. Ưu tiên cao — Làm ngay sau khi reset hạn mức (Giai đoạn 1)
1. **PWA (Progressive Web App — `manifest.json` + Service Worker):**
   - Cho phép thợ nối mi lưu biểu tượng `Phami Lash` ra màn hình chính iPhone/Android, mở toàn màn hình mượt như App.
   - Nguyên tắc kỹ thuật: chỉ cache asset tĩnh/icon/font, **tuyệt đối không** cache hay can thiệp `/cart`, `/checkout`, `/account`, `/mi-tam` và `/api/*`.
2. **Nâng cấp Bulk Matrix Order UI (Tối ưu Mobile):**
   - Nền tảng `MatrixBulkOrder.tsx` đã có sẵn; nâng cấp giao diện mobile: cố định cột độ dài (`sticky`), vuốt ngang mượt có chỉ dẫn, và thanh chọn nhanh số lượng cho thợ đặt nhiều cong/dày/dài trên 1 màn hình.
3. **Hoàn thiện 1-Click Reorder (Đặt lại đơn cũ 1 chạm):**
   - Đã có nút Reorder ở `/account` & `/pages/track-order`; nâng cấp kiểm tra tồn kho live qua `/api/inventory` trước khi đẩy vào giỏ (tự bỏ qua mã hết hàng/ngừng bán và hiển thị thông báo rõ cho khách).

### C2. Tăng tỷ lệ quay lại & Tốc độ chốt đơn sỉ (Giai đoạn 2)
4. **Saved Lash Templates (Lưu bộ mi nhập định kỳ theo tên):**
   - Nâng cấp tính năng *Saved Trays* hiện có cho phép khách đặt tên nhiều bộ Preset riêng (VD: *"Restock hàng tuần"*, *"Bộ Wispy 0.05"*, *"Khách salon Classic"*) và bấm **Add All to Cart** trong 1 chạm.
5. **Shareable Cart Link (Link giỏ hàng chốt đơn sỉ nhanh):**
   - Tạo nút **"Copy Shareable Cart Link"** (mã hóa `SKU:QTY` trên URL, ví dụ `https://phamilash.com/cart?share=...`) ngay trong Giỏ hàng và trong `/mi-tam` để sale gửi qua WhatsApp / Instagram / Zalo cho khách mở ra có sẵn đúng giỏ hàng để thanh toán.
6. **Web Push Notification (OneSignal Free hoặc Firebase FCM):**
   - Gửi thông báo đẩy (Sale, Restock hàng mới, nhắc điểm *Lash Cash*) lên điện thoại khách hàng.
   - Triển khai khi web bắt đầu có lượng khách quay lại ổn định và tích hợp tôn trọng lựa chọn **Cookie/Privacy Consent**.

### C3. Mở rộng Bán sỉ lớn & Doanh thu định kỳ (Giai đoạn 3)
7. **CSV / Excel Bulk Order Upload (Nhập file đặt sỉ hàng loạt):**
   - Thêm khu vực tải file mẫu CSV/Excel (`SKU`, `Quantity`) tại trang `/pages/wholesale` (và Giỏ hàng), parse 100% trên trình duyệt rồi kiểm kho qua `/api/inventory` để thêm hàng chục/trăm mã vào giỏ trong 2 giây (không tốn tài nguyên server).
8. **Auto-Restock Subscription (Đặt hàng định kỳ 30/45 ngày, giảm 5–10%):**
   - Tích hợp thanh toán định kỳ tự động qua **PayPal Subscriptions / Stripe Subscriptions**.
   - **Điều kiện triển khai:** chỉ làm sau khi tài khoản PayPal Business / Stripe Live đã được duyệt và bật chính thức.

### C4. 6 Nâng cấp Quản trị & Tăng chuyển đổi chuẩn WooCommerce (100% Cloudflare Free)
- [ ] **Tạo đơn thủ công + Link thanh toán 1 chạm (Manual Order / Pay-by-Link):** Tạo đơn nháp trong `/mi-tam` cho khách sỉ chốt qua WhatsApp/Instagram/Email (chọn mã, áp giá sỉ riêng) → copy link thanh toán PayPal/OnePAY gửi khách 1 chạm, tự trừ kho Sapo.
- [ ] **Sổ Khách hàng & LTV (Customers CRM):** Gom lịch sử theo từng khách hàng (tổng chi tiêu, số đơn, quốc gia, điểm *Lash Cash*, ghi chú nội bộ *"Salon Mỹ hay lấy 0.05 D curl"*).
- [ ] **Báo cáo nâng cao theo Sản phẩm / Độ cong / Quốc gia:** Thống kê Top sản phẩm/size bán chạy và Doanh thu theo quốc gia (Mỹ, Úc, EU, Canada...) ngay trong `/mi-tam` để tối ưu Ads và nhập hàng.
- [ ] **Đánh giá kèm Ảnh thật của khách (Photo Reviews):** Cho phép khách tải 1–3 ảnh bộ mi nối thực tế lên R2 khi gửi đánh giá (chờ duyệt trong `/mi-tam`).
- [ ] **Combo / Mua kèm tiết kiệm (Frequently Bought Together / Product Bundles):** Gợi ý combo trực tiếp dưới nút Mua (VD: *Khay Fan + Nhíp gắp + Phụ kiện giảm thêm \$5*) để tăng giá trị đơn trung bình (AOV).
- [ ] **Cảnh báo sắp hết hàng cho Chủ shop (Low Stock Alert):** Tự động gom danh sách mã bán chạy tụt tồn kho dưới ngưỡng (VD `≤ 5`) báo 1 lần/ngày qua Email/Telegram.

---

## Giai đoạn D — Tự động hóa Vận hành & Mở rộng Quy mô (Post-Go-Live)

- [ ] **Thông báo đơn hàng mới tức thì về Telegram / Zalo Bot cho Chủ shop:** Ngay khi có đơn `paid` hoặc `pending_inquiry`, bắn tin nhắn tức thì gồm mã đơn, tên khách, địa chỉ, danh sách **SKU gốc Sapo + số lượng** và tổng USD về điện thoại để kho đóng hàng ngay.
- [ ] **Email tự động Kéo lại Giỏ hàng bỏ quên (Abandoned Cart) & Xin Đánh giá sau 10 ngày nhận hàng:** Chạy tự động qua Cloudflare Cron + Resend Free (kèm ưu đãi 5% cho giỏ bỏ quên và link gửi đánh giá có ảnh thật).
- [ ] **AI Tự đặt tên file & gắn thẻ Alt SEO tiếng Anh cho ảnh R2:** Tự sinh `alt` chuẩn SEO qua Cloudflare Workers AI Free mỗi khi tải ảnh mới lên R2 để kéo traffic Google Images quốc tế.
- [ ] **Bật Cloudflare Cron Trigger định kỳ (`wrangler.toml`):** Tự động chạy `/api/cron/maintenance` dọn log webhook quá 90 ngày, đơn `pending` bỏ trống quá 30 ngày, và cập nhật tỷ giá ngoại tệ hàng ngày.
- [ ] **Đăng nhập thật bằng Google / Apple OAuth tại `/account`:** Cho phép khách quốc tế đăng nhập 1 chạm, đồng bộ *Saved Lash Templates* và tích điểm *Lash Cash* xuyên thiết bị.
- [ ] **Tùy chọn mở lại `Digital Lash Try-On`:** Bật lại cờ `enableDigitalTryOn` trong `/mi-tam` khi có bộ ảnh mẫu mắt / tài nguyên AR riêng của Phami Lash.
- [ ] **Mở rộng hạ tầng khi traffic vượt gói Free (>100.000 lượt/ngày):** Nâng cấp Cloudflare Workers Paid ($5/tháng) bằng 1 cú bấm trên Dashboard, không cần sửa code hay đổi kiến trúc.

---

## Giai đoạn E — Tối đa hóa Chuyển đổi & Giữ chân khách chuẩn Toàn cầu (Shopify Plus / Sephora / Lash Brands)

> Đã chọn lọc kỹ các tính năng thực chiến nhất cho ngành mi nối quốc tế (loại bỏ các chiêu popup giả tạo làm giảm uy tín thương hiệu).

- [ ] **Quà tặng tự động theo mốc đơn hàng (Free Gift With Purchase — 2 mốc thưởng trên thanh Giỏ hàng):** Mở rộng thanh Freeship trong Cart Drawer thành 2 mốc (VD: *Đơn từ \$75 → Tặng phụ kiện / mẫu thử miễn phí*; *Đơn từ \$150 → Freeship + Tặng 1 khay Mix mới*) giúp tăng giá trị đơn trung bình (AOV) và giới thiệu dòng sản phẩm mới.
- [ ] **Trợ lý Quiz chọn Mi thông minh 30 giây (Interactive Lash Finder):** Nâng cấp `LashStudioFinder` thành 3 câu hỏi nhanh (*Kiểu nối → Độ cong ưa thích → Fan sẵn hay tự tạo*) trả ra đúng 3 sản phẩm & thông số + nút **Add All to Cart** 1 chạm.
- [ ] **Giới thiệu bạn bè / Học viện nối mi (Referral & Ambassador "Give 10%, Get Lash Cash"):** Cấp mã/link giới thiệu riêng cho thợ mi & giảng viên dạy nối mi; học viên dùng mã được giảm đơn đầu, người giới thiệu tự động nhận điểm *Lash Cash* khi đơn hoàn tất.
- [ ] **Tài khoản Salon VIP / B2B duyệt trong `/mi-tam`:** Chị gái duyệt 1 nút cho đối tác sỉ quen → khách đăng nhập `/account` tự động thấy mức chiết khấu VIP cố định (15%–25%) trên toàn site + nút xuất báo giá PDF.
- [ ] **Gợi ý mua kèm thông minh theo ngữ cảnh Giỏ hàng (Smart Contextual Cross-Sell):** Tự nhận diện món còn thiếu trong giỏ (VD: khách đã chọn *Premade Fans* nhưng chưa có *Nhíp gắp* hoặc *Băng keo/Gel pad* → tự ưu tiên gợi ý đúng nhóm bổ trợ đó ngay trong Cart Drawer).
