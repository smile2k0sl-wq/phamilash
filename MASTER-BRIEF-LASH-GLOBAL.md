# MASTER BRIEF — LASH GLOBAL E-COMMERCE (CLOUDFLARE FULLSTACK EDITION)

> Bản bàn giao dự án website bán dụng cụ nối mi quốc tế cho **Antigravity / Claude Code / Codex**.
>
> Phiên bản: 2.4 (100% English + Cloudflare Free + Full `lostartistrylash.com` UI/UX + Governance cho Repo/Template & Plugins/Skills) · Ngày cập nhật: 17/12/2026
>
> Trạng thái: Đã chốt kiến trúc **Fullstack Serverless trên Cloudflare Free** (bỏ WordPress/WooCommerce và hosting iNET). Website chỉ sử dụng **1 ngôn ngữ duy nhất là Tiếng Anh (EN)**. Website tham khảo chính thức: `https://lostartistrylash.com/`. **Ưu tiên số 1 là dựng bản Prototype hoàn chỉnh 100% UI/UX, cấu trúc trang, slug và toàn bộ cơ chế kỹ thuật giống mẫu (dữ liệu Mock)** để chủ dự án duyệt, quyết định giữ/bỏ/thêm tính năng rồi mới tinh chỉnh theo Brand và nối thanh toán thật.

## 00. ĐỌC TRƯỚC KHI LÀM

Bạn là AI Coding Agent phụ trách dự án. Đọc toàn bộ tài liệu này trước khi tạo hoặc sửa mã nguồn.

**Mục tiêu cốt lõi:** Xây dựng website bán mi fan, mi khay và phụ kiện nối mi cho thị trường quốc tế đạt tốc độ cực nhanh trên toàn cầu, chi phí hạ tầng $0/tháng (Cloudflare Free), giao diện & trải nghiệm CRO đầy đủ như `lostartistrylash.com`, và chủ shop non-tech có thể tự quản lý sản phẩm/đơn hàng dễ dàng qua trang `/admin`.

### 0.1. Cách sử dụng tài liệu & Quy tắc ưu tiên

* Khởi tạo trong một thư mục dự án hoàn toàn mới, độc lập 100% với website Việt Nam `dungcunoimi.vn`.

* AI sử dụng **tiếng Việt** để trao đổi, báo cáo tiến độ, hướng dẫn thao tác và viết tài liệu vận hành. Mã nguồn, giao diện website, tên biến, tên file và commit dùng **tiếng Anh (EN)**.

* **Single Source of Truth:** File `MASTER-BRIEF-LASH-GLOBAL.md` là tài liệu có quyền ưu tiên cao nhất. Nếu có bất kỳ xung đột nào giữa các skill/plugin hỗ trợ với file này, **luôn ưu tiên tuân theo `MASTER-BRIEF-LASH-GLOBAL.md`**.

### 0.2. Phân quyền tự chủ cho Antigravity (Repo / Template / Plugins / Skills)

Để AI chủ động làm việc nhanh, không phải dừng lại hỏi những thao tác kỹ thuật nhỏ nhưng vẫn kiểm soát chặt chất lượng và bảo mật, áp dụng quy tắc 3 mức quyền sau:

1. **Được phép tự chọn & cài đặt (Không cần hỏi trước):**

   * **Starter Template chính chủ:** Chỉ dùng khung khởi tạo sạch của chính chủ Astro + Cloudflare (`astro` + `@astrojs/cloudflare`). **Tuyệt đối không** clone nguyên các repo/template bán hàng dựng sẵn của bên thứ 3 (tránh vướng code rác và xung đột CSS khi dựng theo `lostartistrylash.com`).

   * **Thư viện UI nền tảng (Headless & nhẹ):** Được tự cài các gói nhẹ, chuẩn accessibility phục vụ đúng thành phần phức tạp của web mẫu (ví dụ Radix UI / Headless UI cho Modal, Cart Drawer, Accordion; Embla Carousel nhẹ cho slider ảnh sản phẩm).

   * **Plugins / MCP / Skills chính chủ & miễn phí:** Được chủ động kích hoạt và dùng **Playwright** (mở xem trực tiếp `lostartistrylash.com`, chụp ảnh đối chiếu UI và chạy test E2E), **Context7** (tra cứu tài liệu Astro/Cloudflare bản mới nhất), **GitHub CLI/Plugin** và **Wrangler**.

2. **Bắt buộc phải hỏi chủ dự án trước khi cài/áp dụng:**

   * Bất kỳ Plugin, Skill hoặc MCP bên thứ 3 nào không rõ nguồn gốc, hoặc yêu cầu đăng nhập OAuth / cấp API token.

   * Bất kỳ template trả phí, thư viện UI nặng (như MUI, Ant Design) hoặc dịch vụ SaaS nào ngoài hệ Cloudflare + Resend đã chốt.

3. **Bắt buộc ghi nhận minh bạch:**

   * Mọi thư viện, starter template, plugin hoặc skill được cài thêm phải ghi rõ tên, phiên bản và lý do sử dụng vào `docs/DECISIONS.md` để dễ bảo trì và bàn giao giữa Antigravity / Claude Code / Codex.

### 0.3. Quy tắc an toàn không được vi phạm

* Không can thiệp, sửa đổi hay làm ảnh hưởng đến `dungcunoimi.vn` hoặc hosting iNET hiện tại.

* Không tự ý mua tên miền, nâng cấp gói trả phí hoặc kích hoạt dịch vụ phát sinh tiền.

* Không gửi đơn thật, thanh toán thật, bật quảng cáo thật trong giai đoạn thử nghiệm.

* Không yêu cầu chủ dự án dán mật khẩu, API key, token, secret vào chat hoặc repo. Hướng dẫn nhập qua `.dev.vars` (local) hoặc `wrangler secret put` / Cloudflare Dashboard.

* Không báo cáo hoàn thành tích hợp thật nếu mới chỉ chạy mock.

* **Về bản quyền khi dựng mẫu:** Giai đoạn Prototype được phép dựng lại **100% cấu trúc bố cục, luồng UX, hiệu ứng và tính năng** của `lostartistrylash.com` để chủ dự án trải nghiệm và quyết định giữ/bỏ. Tuy nhiên, **tuyệt đối không** dùng logo, tên thương hiệu hay ảnh bản quyền của họ khi lên Production; tách toàn bộ màu sắc/font/nội dung vào Design Tokens và Data Layer để dễ dàng "thay áo" sang brand của chủ dự án.

### 0.4. Thông tin dự án hiện tại

| Thông tin | Hiện trạng | 
| ----- | ----- | 
| Website tham khảo UI/UX | `https://lostartistrylash.com/` | 
| Kiến trúc đã chốt | 100% Cloudflare Free (Astro + Workers + D1 + R2 + Access) | 
| Ngôn ngữ website | **100% Tiếng Anh (EN)** — không làm đa ngôn ngữ | 
| Cơ chế giá & Tiền tệ | **1 bảng giá gốc USD** + Bộ chọn Quốc gia/Tiền tệ quy đổi hiển thị tham khảo (USD, CAD, AUD, EUR, GBP, VND...) + **Chốt thanh toán bằng USD** | 
| Tên thương hiệu quốc tế | `[phamilash]` | 
| Tên miền quốc tế | `[CHƯA CHỐT — dùng preview *.workers.dev ở Phase 1]` | 
| Website Việt Nam (độc lập) | `https://dungcunoimi.vn` (không đụng chạm) | 
| Cổng thanh toán quốc tế | `[CẦN XÁC MINH — dự kiến PayPal Checkout và/hoặc Stripe Checkout]` | 
| Đồng bộ kho Sapo | `[TÁCH SANG PHASE 5 — MVP quản lý kho trực tiếp trên D1 /admin]` | 
| Danh mục/SKU/ảnh thật | `[CUNG CẤP SAU KHI DUYỆT PROTOTYPE PHASE 1]` | 

## 01. BỐI CẢNH & PHẠM VI SẢN PHẨM

### 1.1. Mục tiêu kinh doanh

* Phục vụ kỹ thuật viên nối mi (lash artists), salon và khách mua lẻ/sỉ tại nước ngoài (Mỹ, Canada, Úc, Châu Âu...).

* Danh mục tinh gọn, tập trung vào sản phẩm ngách có nhiều biến thể kỹ thuật (Dimension 3D–20D, Curl C/CC/D/DD/L/M, Thickness 0.03–0.07, Length Single/Mixed).

* Tốc độ tải trang toàn cầu cực nhanh (Edge computing), không bị độ trễ do server đặt tại Việt Nam.

* Đẩy mạnh giá trị trung bình đơn hàng (AOV) bằng **Bundles/Tiered Pricing** và **Ngưỡng Freeship theo khu vực** để tối ưu chi phí vận chuyển quốc tế từ Việt Nam.

### 1.2. Phạm vi sản phẩm

* **Giai đoạn Prototype (Phase 1):** Dựng đủ dữ liệu mock cho các nhóm sản phẩm/menu giống `lostartistrylash.com` (Premade Volume Fans, Classic/Volume/Flat/Easy Fans, Tweezers, Accessories, Kits, Sale...) để chủ shop xem trọn vẹn giao diện.

* **Giai đoạn Production (Phase 2+):** Tập trung bán hàng thật các nhóm **Mi fan (Premade Fans), Mi khay (Lash Trays), Nhíp (Tweezers) và Phụ kiện chọn lọc**; ẩn hoặc bỏ các mục chưa bán (như Liquids/Keo, Courses/LMS, Local Pickup) thông qua cấu hình Feature Flags & `/admin`.

## 02. KIẾN TRÚC HỆ THỐNG (100% CLOUDFLARE FREE)

Toàn bộ Frontend, Backend API, Database, Lưu trữ ảnh và Trang quản trị nằm trong **1 repository TypeScript duy nhất**, chạy trên hạ tầng Cloudflare Edge.

```mermaid
flowchart TD
    U[Khách hàng quốc tế] --> CF[Cloudflare Workers - Astro SSR/Static]
    CF --> D1[(Cloudflare D1 - SQLite Database)]
    CF --> R2[(Cloudflare R2 - Ảnh sản phẩm)]
    CF --> PAY[PayPal Checkout / Stripe Checkout - USD]
    PAY -->|Webhook xác thực thanh toán| CF
    CF -->|Gửi email xác nhận đơn| RESEND[Resend Email API]
    CF -->|Server-side Purchase Event| ADS[Meta CAPI / TikTok Events API]
    ADMIN[Chủ shop] --> ACCESS[Cloudflare Access - OTP/Google Login]
    ACCESS --> CF
    CF -.->|Phase 5: Webhook + Cron| SAPO[Sapo API - Đồng bộ kho]
    GH[GitHub Private + Actions] --> CF
```

### Nguyên tắc kiến trúc bắt buộc

1. **Adapter Pattern cho Data Layer:** Tạo interface chuẩn (`CommerceRepository`) với 2 implementation:

   * `MockRepository`: dùng dữ liệu mẫu cục bộ (JSON tiếng Anh) phục vụ Phase 1 dựng 100% UI/UX cực nhanh.

   * `D1Repository`: kết nối trực tiếp Cloudflare D1 qua Drizzle ORM ở Phase 2.

   * Chuyển đổi qua biến môi trường `DATA_SOURCE=mock | d1`.

2. **Tách biệt Design Tokens & Feature Flags:**

   * Toàn bộ màu sắc, typography, spacing, border-radius định nghĩa tập trung trong `src/styles/tokens.css` để đổi nhận diện thương hiệu trong 5 phút.

   * Mọi tính năng mở rộng của `lostartistrylash.com` đều có công tắc bật/tắt trong `site_settings` / `featureFlags` (`enableCrossBrandBar`, `enableWelcomePopup`, `enableLoyaltyWidget`, `enableChatWidget`, `enableBnplBadge`, `enableLocalPickup`, `enableTrainingMenu`, `enableDigitalTryOn`) để chủ shop dễ dàng giữ hoặc bỏ sau Phase 1.

3. **Tách lớp Cache giao diện & Kiểm tra tồn kho/giá phía Server:**

   * Trang sản phẩm và danh mục được cache ở Cloudflare Edge để tải siêu nhanh, nhưng trạng thái tồn kho tách ra API siêu nhẹ (`/api/inventory`) để cập nhật mới mà không cần build lại web.

   * Giỏ hàng phía client **chỉ lưu `variantId`, `quantity` và `orderNote`**. Tuyệt đối không tin giá hoặc tổng tiền từ trình duyệt gửi lên; mọi phiên Checkout đều phải do Cloudflare Worker tính lại giá gốc USD và kiểm tra tồn kho từ Database trước khi gọi sang PayPal/Stripe.

## 03. CƠ CHẾ GIÁ GỐC USD & QUY ĐỔI TIỀN TỆ HIỂN THỊ

* **1 Bảng giá gốc duy nhất:** Mọi sản phẩm, biến thể, mã giảm giá và phí ship đều lưu và tính toán bằng **USD (`price_usd_cents`)**.

* **Bộ chọn Quốc gia & Tiền tệ hiển thị (Country/Region Selector):** Đặt trên Header và Footer giống `lostartistrylash.com` (hỗ trợ mặc định: `United States (USD $)`, `Canada (CAD $)`, `Australia (AUD $)`, `United Kingdom (GBP £)`, `European Union (EUR €)`, `Vietnam (VND ₫)`...).

  * Tự động quy đổi giá hiển thị theo tỷ giá tham khảo (cập nhật 1 lần/ngày qua Cron Trigger ở Phase 2, dùng tỷ giá mock ở Phase 1) và làm tròn đẹp mắt.

  * **Chốt đơn bằng USD:** Tại Cart Drawer và Checkout, hiển thị rõ dòng ghi chú *"All orders are processed in USD"*. Thanh toán thật thu bằng USD để tránh lỗ tỷ giá và rắc rối khi hoàn tiền.

* **Shipping Zones & Ngưỡng Freeship theo khu vực:** Cấu hình linh hoạt theo vùng (Bắc Mỹ, Úc, Châu Âu, Quốc tế khác). Thanh tiến trình **Free Shipping Progress Bar** trong Cart Drawer tự động tính theo khu vực khách đang chọn.

## 04. BỘ CÔNG CỤ CHÍNH THỨC (FULL TECH STACK)

| Thành phần | Công nghệ chính thức | Hạn mức / Chi phí cơ bản | 
| ----- | ----- | ----- | 
| **Frontend & Backend API** | **Astro** (Hybrid/SSR mode) | Miễn phí | 
| **Ngôn ngữ lập trình** | **TypeScript** (strict mode) | Miễn phí | 
| **CSS & UI System** | **Tailwind CSS** + CSS Design Tokens | Miễn phí | 
| **Thành phần tương tác** | **React Islands** (Cart Drawer, Variant Selector, Matrix Order, Filter, Quick View, Search, Modals) | Miễn phí | 
| **Icons** | **Lucide React** | Miễn phí | 
| **Hosting & Compute** | **Cloudflare Workers** (Free tier: 100k req/ngày) | Miễn phí theo hạn mức | 
| **Database** | **Cloudflare D1** (SQLite: 5GB, 5M reads/ngày) | Miễn phí theo hạn mức | 
| **ORM & Migration** | **Drizzle ORM** + `drizzle-kit` | Miễn phí | 
| **Lưu trữ ảnh/Media** | **Cloudflare R2** (10GB, $0 egress) | Miễn phí theo hạn mức | 
| **CDN, DNS, SSL** | **Cloudflare Free** | Miễn phí | 
| **Chống bot / Spam** | **Cloudflare Turnstile** | Miễn phí | 
| **Bảo mật trang `/admin`** | **Cloudflare Access** (Zero Trust, tối đa 50 users) | Miễn phí | 
| **Quản trị nội dung (Blog)** | **Astro Content Collections** (Markdown/MDX) | Miễn phí | 
| **Quản trị sản phẩm & Đơn** | Custom `/admin` (Astro + React + D1) | Miễn phí | 
| **Checkout & Thanh toán** | **PayPal Checkout** và/hoặc **Stripe Checkout** (Hosted, thu USD) | Phí giao dịch theo đơn | 
| **Email giao dịch** | **Resend** (3.000 email/tháng) | Miễn phí theo hạn mức | 
| **Đồng bộ kho (Phase 5)** | **Cloudflare Workers Webhooks + Cron Triggers** → Sapo API | Miễn phí (Workers) | 
| **Quản lý mã nguồn** | **GitHub Private Repository** | Miễn phí | 
| **CI/CD & Deploy** | **GitHub Actions** + **Wrangler CLI** | Miễn phí theo hạn mức | 
| **Kiểm thử logic (Unit)** | **Vitest** | Miễn phí | 
| **Kiểm thử giao diện (E2E)** | **Playwright** | Miễn phí | 
| **Theo dõi lỗi** | **Cloudflare Workers Logs** | Miễn phí theo hạn mức | 
| **SEO & GEO** | Static/SSR HTML + JSON-LD Schema + Sitemap + Entity SEO | Miễn phí | 
| **Google Shopping Feed** | Route `/feed.xml` sinh động từ D1 cho **Google Merchant Center** | Miễn phí | 
| **Tracking & Ads** | **GTM + GA4**, **Meta Pixel + CAPI**, **TikTok Pixel + Events API** | Miễn phí tích hợp | 
| **Phân tích hành vi** | **Microsoft Clarity** (tùy chọn khi chạy Ads) | Miễn phí | 
| **AI Development** | **Antigravity / Claude Code / Codex** | Gói đang sử dụng | 

## 05. SITEMAP, SLUG & TOÀN BỘ TÍNH NĂNG `lostartistrylash.com` (PHASE 1)

**Mục tiêu Phase 1:** Dựng lại đầy đủ 100% cấu trúc trang, đường dẫn (slug), giao diện (Desktop & Mobile) và mọi cơ chế kỹ thuật của `https://lostartistrylash.com/` với dữ liệu Mock tiếng Anh.

### 5.1. Sitemap & Cấu trúc Slug chuẩn

| Nhóm trang | Đường dẫn (Slug) | Nội dung & Chức năng | 
| ----- | ----- | ----- | 
| **Trang chủ** | `/` | Full homepage theo đúng thứ tự 13 section mục 5.2 | 
| **Danh mục** | `/collections/[slug]` | `/collections/all`, `/collections/sale`, `/collections/premade-volume-fans`, `/collections/classic`, `/collections/volume`, `/collections/flat-lashes`, `/collections/easy-fans`, `/collections/bottom-lashes`, `/collections/kits`, `/collections/tweezers`, `/collections/accessories`, `/collections/aftercare`, `/collections/diy`, `/collections/brows-lifts`, `/collections/liquids` | 
| **Chi tiết sản phẩm** | `/products/[slug]` | Trang sản phẩm đầy đủ biến thể, Sibling Product Linking, ma trận đặt nhanh, reviews, BNPL, Notify Me | 
| **Tìm kiếm** | `/search` | Trang kết quả tìm kiếm đầy đủ (kèm Predictive Search 3 nhóm ngay trên Header) | 
| **Giỏ hàng & Thanh toán** | `/cart`, `/checkout` | Trang giỏ hàng (bổ trợ Cart Drawer) và trang Mock Checkout | 
| **Tài khoản / Tra cứu** | `/account`, `/pages/track-order` | Phase 1 dựng UI Mock `/account`; Phase 2 chuyển sang Guest Checkout + trang `/pages/track-order` (tra cứu bằng Email + Order Number) | 
| **Blog / Kiến thức** | `/blogs/news`, `/blogs/news/[slug]` | Danh sách bài viết và trang chi tiết bài viết (Astro Content Collections) | 
| **Trang thông tin** | `/pages/about`, `/pages/faq`, `/pages/questions`, `/pages/wholesale` | Giới thiệu thương hiệu, FAQ (Accordion), **Contact phân nhánh (Get Started -> chọn chủ đề -> form tương ứng)**, Trang mua sỉ | 
| **Trang chính sách** | `/pages/shipping-policy`, `/pages/refund-policy`, `/pages/privacy-policy`, `/pages/terms-and-conditions` | Đầy đủ các trang chính sách giống Footer của mẫu | 
| **Trang mở rộng (Flag)** | `/pages/lash-mapping-guide`, `/pages/digital-lash-try-on` | Giữ `/pages/lash-mapping-guide` (tài liệu hướng dẫn chọn mi/mapping cho SEO, **bỏ hẳn LMS bán khóa học**); `/pages/digital-lash-try-on` chỉ làm mô phỏng nhẹ (chọn dáng mắt mẫu xem kiểu mi, **không nhúng thư viện AR nặng**), có flag bật/tắt | 
| **Hệ thống** | `/404`, `/feed.xml`, `/sitemap.xml` | Trang báo lỗi 404, Feed Google Merchant Center, Sitemap SEO | 

### 5.2. Thứ tự 13 Section trên Trang chủ (`/`) giống `lostartistrylash.com`

 1. **Top Cross-Brand Bar** (flag bật/tắt) + **Announcement Bar** (thông báo giao hàng / ngưỡng Freeship).
 2. **Main Header & Mega Menu:** Logo, Mega Menu đa cấp (`SALE`, `LASHES` [chia cột Premade Volume Fans / Classic / Volume / Flat / Easy Fans / Bottom / Kits], `TWEEZERS`, `ACCESSORIES`, `AFTERCARE`, `DIY`, `TRAINING`, `BROWS + LIFTS`, `DIGITAL LASH TRY-ON`), nút Predictive Search, Country/Currency Selector, Account Icon, Cart Icon (kèm badge số lượng). Mobile dùng Drawer Menu mượt mà.
 3. **Hero Banner Slider:** Full-width slider (2+ slide), tiêu đề lớn, phụ đề, nút CTA.
 4. **Featured Product Carousel:** Tiêu đề + mô tả ngắn + dải sản phẩm bán chạy dùng **Smart Product Card** (mục 5.4).
 5. **Split Promotional Banner:** Ảnh lớn + khối nội dung quảng bá (Wholesale / Salon Program) + CTA `Learn More`.
 6. **Testimonials Slider:** Carousel đánh giá từ các chuyên gia/chủ salon (Tên, Chức danh, Trích dẫn).
 7. **New Arrival Highlight Section:** Khối giới thiệu bộ sưu tập mới (ví dụ *Anime Lashes / Soft Premade Fans*) + trích dẫn review nổi bật của khách hàng.
 8. **Blog Posts Grid (`Stay up-to-date`):** 3 bài viết mới nhất kèm ảnh thumbnail, tiêu đề, trích đoạn.
 9. **Popular Collections Grid:** 3 cột thẻ hình ảnh lớn dẫn vào các danh mục chính (Lash Fans, Tweezers, Lash Supplies).
10. **Our Story Section:** Câu chuyện thương hiệu + ảnh đại diện + nút `GET STARTED`.
11. **Featured Product Inline Section (Điểm nhấn đặc trưng của mẫu):** Hiển thị trực tiếp 1 sản phẩm tiêu biểu ngay trên trang chủ với đầy đủ Gallery Zoom, giá, dòng trả góp BNPL, bộ chọn biến thể (Dimension × Curl × Length), Quantity, `Add to cart`, `Notify Me When Available`, **Local Pickup Info** (flag bật/tắt) và nút Share (Facebook, Pinterest, Twitter, Email).
12. **Trust Bar (4 cột):** *Free shipping* (ngưỡng theo vùng), *Customer service*, *Secure payment*, *Contact us*.
13. **Footer:** Cột `COMPANY` (`About`, `FAQ`, `Blog`, `Contact`, `Eyelash Extension Supplies`), form `Newsletter`, `Follow us` (Social links), cột `HELP` (`My Account`, `Shipping Policy`, `Refund Policy`, `Privacy Policy`, `Terms and Conditions`), Country/Currency Selector, biểu tượng các cổng thanh toán.

### 5.3. Toàn bộ Modal, Drawer & Tính năng tương tác (CRO)

* **Slide-out Cart Drawer:** Free Shipping Progress Bar theo khu vực, danh sách sản phẩm + tăng/giảm/xóa, hiển thị giảm giá **Tiered Pricing** (*Mua nhiều giảm sâu*), khung **Add order note**, gợi ý **Cart Upsell / Cross-sell**, nhập mã giảm giá (mock), ghi chú chốt thanh toán bằng USD, nút Checkout.
* **Quick View Modal:** Bấm từ Smart Product Card để xem nhanh ảnh, chọn biến thể và thêm giỏ không cần rời trang.
* **PDP Variant Selector + Quick Bulk/Matrix Order:** Chọn biến thể chuẩn kèm tab/chế độ **Ma trận đặt nhanh nhiều độ dài cùng lúc** cho thợ mi/salon.
* **Notify Me When Available Modal:** Mở khi bấm vào nút trên biến thể hết hàng.
* **BNPL Installment Info Modal:** Bấm vào dòng *"Interest-free payments with PayPal/Sezzle"* để mở popup giải thích chia kỳ thanh toán (flag bật/tắt).
* **Local Pickup Drawer:** Nút `View store information` mở drawer thông tin kho lấy hàng (flag bật/tắt).
* **Welcome Newsletter Popup:** Hiện sau 5–10 giây (tặng mã giảm 10% đơn đầu, lưu cookie/localStorage để không hiện lặp lại, flag bật/tắt).
* **Product Reviews Section (PDP):** Hiển thị tổng sao, biểu đồ đánh giá, danh sách review kèm ảnh và bộ lọc theo số sao (dữ liệu mock).
* **Floating Widgets (Flag bật/tắt):** Nút Chat hỗ trợ nổi (WhatsApp/Messenger/Form) và nút Loyalty/Rewards UI mock.

### 5.4. Cơ chế xử lý kỹ thuật sâu (Bắt buộc tuân thủ để không code sai logic)

1. **Kỹ thuật Sibling Product Linking (Sản phẩm anh em):**
   * Với dòng mi có nhiều tầng thuộc tính (`Fan Type × Color × Dimension × Curl × Length`), **tuyệt đối không** nhồi hàng chục nghìn tổ hợp vào 1 sản phẩm duy nhất.
   * Tách từng cặp `Fan Type + Color` thành các sản phẩm có URL riêng nhưng gắn chung `sibling_group_id`. Trên trang PDP, hiển thị các nút chọn `Fan Type` và `Color` như link chuyển trang mượt sang sản phẩm anh em; mỗi sản phẩm chỉ xử lý ma trận 3 chiều (`Dimension × Curl × Length`).
2. **Ma trận khóa biến thể & Đồng bộ URL (Variant Matrix & URL State):**
   * Khi khách chọn 1 thuộc tính (ví dụ `6D`), các tổ hợp không tồn tại phải tự động **làm mờ/vô hiệu hóa** (không để khách bấm rồi báo lỗi).
   * Khi chọn đúng tổ hợp **đang hết hàng**, nút `Add to Cart` tự đổi thành `Notify Me When Available` và **tự điền sẵn đúng tên/SKU biến thể đó** vào Notify Me Modal.
   * Mỗi lần đổi biến thể, tự động cập nhật URL theo dạng `?variant=SKU` (`history.replaceState`) để chia sẻ link hoặc chạy quảng cáo trỏ đúng khay mi.
3. **Smart Product Card (Thẻ sản phẩm thông minh):**
   * Sản phẩm **chỉ có 1 biến thể** (như nhíp, phụ kiện): hiển thị nút **`+ Add to cart`** mua ngay 1 chạm.
   * Sản phẩm **nhiều biến thể**: hiển thị nút **`Quick view`**, dòng báo số màu/loại (ví dụ `8 colors available`), giá bắt đầu từ (`From $42.00`), huy hiệu phần trăm giảm giá (`Save XX%` tính tự động từ `compare_at_price`), và **hiệu ứng đổi sang ảnh thứ 2 khi rê chuột (Hover Image Swap)**.
4. **Predictive Search 3 nhóm & Bộ lọc danh mục đồng bộ URL:**
   * Ô tìm kiếm trên Header vừa gõ vừa xổ kết quả chia 3 nhóm (*Products / Collections / Articles*) kèm nút `View all results` dẫn tới `/search`.
   * Trang `/collections/[slug]` có đủ **8 kiểu sắp xếp** (`Featured`, `Best selling`, `A-Z`, `Z-A`, `Price low-high`, `Price high-low`, `Date old-new`, `Date new-old`) và toàn bộ bộ lọc (Dimension, Curl, Thickness, Length, Availability, Price) phải **đồng bộ lên URL query params** (ví dụ `?curl=D&dimension=5D&sort=price-asc`) để bấm Back không mất trạng thái lọc.
5. **Contact Us phân nhánh (`/pages/questions`):**
   * Không hiển thị form nhập cứng ngay lập tức; dùng nút `Get Started` mở luồng chọn chủ đề phân nhánh (*Order Inquiry → yêu cầu Order Number*; *Wholesale Inquiry → mở form báo giá sỉ*; *Product Consultation → mở khung nhắn tin*).

### 5.5. Nghiệm thu Phase 1

* Chạy mượt trên Desktop (`1440px`), Tablet (`768px`), Mobile (`390px`) qua kiểm thử Playwright.
* Không lỗi console, không vỡ layout.
* Đổi Quốc gia/Tiền tệ cập nhật giá nhất quán toàn trang và trong Cart Drawer.
* Toàn bộ luồng: *Predictive Search → Lọc danh mục (URL sync) → Quick View / PDP (Sibling Linking + Variant Matrix + `?variant=SKU` + Notify Me) → Cart Drawer (Freeship Bar + Order Note + Coupon) → Mock Checkout* hoạt động trơn tru và pass test tự động (Vitest + Playwright).
* Deploy thành công lên link preview Cloudflare Workers (`*.workers.dev`) để chủ dự án duyệt.

## 06. CẤU TRÚC DATABASE (CLOUDFLARE D1 + DRIZZLE ORM)

Chuẩn bị sẵn schema tiếng Anh gọn nhẹ cho Phase 2 (dùng chung TypeScript types với Mock Layer ở Phase 1):

* `products`: `id`, `slug`, `sibling_group_id` (nullable, nối các sản phẩm anh em cùng dòng mi), `sibling_label` (ví dụ `Dark Brown / Short Stem`), `title`, `description`, `specs_json`, `badges_json`, `category_id`, `status` (`active | draft`), `seo_meta_json`, `created_at`, `updated_at`.
* `product_variants`: `id`, `product_id`, `sku` (unique, map với Sapo sau này), `dimension` (3D–20D), `curl` (C/CC/D/DD/L/M), `thickness` (0.03/0.05/0.07), `length`, `length_type` (`single | mixed`), `price_usd_cents`, `compare_at_price_cents`, `stock_quantity`, `weight_grams`, `image_url`, `is_active`.
* `categories`: `id`, `slug`, `name`, `description`, `parent_id`, `image_url`, `sort_order`.
* `reviews`: `id`, `product_id`, `author_name`, `rating`, `title`, `body`, `images_json`, `is_verified_purchase`, `status` (`pending | approved`), `created_at`.
* `orders`: `id`, `order_number`, `customer_email`, `customer_name`, `shipping_address_json`, `shipping_zone`, `order_note`, `display_currency`, `charged_currency` (`USD`), `subtotal_cents`, `shipping_cents`, `discount_cents`, `total_cents`, `payment_provider` (`paypal | stripe`), `payment_intent_id`, `payment_status`, `fulfillment_status`, `sapo_order_id` (nullable), `tracking_number`, `created_at`.
* `order_items`: `id`, `order_id`, `variant_id`, `sku`, `title_snapshot`, `variant_snapshot`, `quantity`, `unit_price_cents`.
* `coupons`: `id`, `code`, `discount_type` (`percent | fixed`), `discount_value`, `min_order_cents`, `max_uses`, `used_count`, `expires_at`, `is_active`.
* `back_in_stock_subscriptions`: `id`, `variant_id`, `email`, `notified_at`, `created_at`.
* `newsletter_subscribers`: `id`, `email`, `source` (`popup | footer`), `created_at`.
* `site_settings`: `key`, `value_json` (lưu hero slides, announcement bar, tỷ giá quy đổi, shipping zones & ngưỡng freeship, feature flags bật/tắt popup/widget/pickup/training/try-on).

## 07. CẤU TRÚC THƯ MỤC REPOSITORY

```
lash-global/
├── src/
│   ├── components/
│   │   ├── layout/          # CrossBrandBar, AnnouncementBar, Header, MegaMenu, Footer
│   │   ├── storefront/      # HeroSlider, SmartProductCard, FeaturedProduct, Testimonials, BlogGrid, TrustBar, Reviews
│   │   ├── islands/         # React Islands: CartDrawer, QuickViewModal, VariantPicker, MatrixOrder, FilterSidebar, SearchOverlay, CurrencySwitcher, WelcomePopup, NotifyMeModal, BnplModal, PickupDrawer, ContactFlow, FloatingWidgets
│   │   └── admin/           # Các component cho trang quản trị /admin (Phase 2)
│   ├── content/             # Astro Content Collections (blogs, pages, faq, lash-mapping-guide)
│   ├── db/
│   │   ├── schema.ts        # Drizzle ORM schema cho Cloudflare D1
│   │   └── seed.ts          # Dữ liệu mẫu tiếng Anh ngành mi (15+ sản phẩm có Sibling Group & ma trận biến thể)
│   ├── lib/
│   │   ├── repositories/    # Interface + MockRepository + D1Repository
│   │   ├── payments/        # PayPal / Stripe checkout & webhook handlers (Phase 3)
│   │   ├── sapo/            # Sapo API adapter (Phase 5)
│   │   └── utils/           # Currency conversion, shipping zones, SEO JSON-LD, validation
│   ├── pages/
│   │   ├── index.astro
│   │   ├── collections/[slug].astro
│   │   ├── products/[slug].astro
│   │   ├── blogs/news/
│   │   ├── pages/[slug].astro
│   │   ├── search.astro
│   │   ├── cart.astro
│   │   ├── checkout.astro
│   │   ├── account.astro
│   │   ├── 404.astro
│   │   ├── admin/           # Trang quản trị bảo vệ bởi Cloudflare Access
│   │   ├── api/             # Cloudflare Worker API routes (inventory, cart, checkout, webhook, admin, notify, newsletter, rates)
│   │   └── feed.xml.ts      # Google Merchant Center Feed
│   └── styles/
│       ├── tokens.css       # Design Tokens (màu sắc, font, spacing)
│       └── global.css
├── tests/
│   ├── unit/                # Vitest (cart logic, tiered pricing, currency conversion, variant matrix)
│   └── e2e/                 # Playwright (full user journeys, modals/drawers, Desktop/Tablet/Mobile)
├── docs/
│   ├── REFERENCE-AUDIT.md   # Phân tích chi tiết lostartistrylash.com
│   ├── ARCHITECTURE.md
│   ├── DECISIONS.md         # Ghi rõ mọi template/thư viện/plugin/skill được cài thêm
│   ├── TASKS.md
│   ├── HANDOFF.md
│   └── USER-MANUAL-VI.md    # Hướng dẫn dùng /admin bằng tiếng Việt cho chủ shop
├── wrangler.toml            # Cấu hình Cloudflare Workers, D1, R2, Cron
├── drizzle.config.ts
├── astro.config.mjs
├── package.json
├── AGENTS.md
└── CLAUDE.md
```

## 08. ROADMAP TRIỂN KHAI THEO GIAI ĐOẠN

| Phase | Mục tiêu chính | Deliverables & Gate nghiệm thu | 
| ----- | ----- | ----- | 
| **Phase 0 — Audit & Setup** | Phân tích `lostartistrylash.com` bằng Playwright; khởi tạo repo từ starter sạch Astro + Cloudflare + Tailwind + React + TypeScript + Vitest + Playwright. | `docs/REFERENCE-AUDIT.md`, `docs/DECISIONS.md`, `src/styles/tokens.css`, Feature Flags, dữ liệu mock 15+ sản phẩm mi (có Sibling Groups & ma trận biến thể). | 
| **Phase 1 — 100% UI/UX Clone (Mock)** | Dựng đầy đủ theo 4 chặng nhỏ: (1) Khung + Mock Data, (2) Header/Footer/Cart Drawer/13 section Home, (3) Collection Filter/Sort + PDP Variant/Sibling/Matrix/Modals, (4) Pages phụ + Blog + E2E Test. | Pass Vitest + Playwright E2E (Desktop/Tablet/Mobile); deploy link preview `*.workers.dev`. **Chủ dự án duyệt, chốt bỏ/thêm tính năng và chốt Brand.** | 
| **Phase 2 — Brand Customization & D1 Admin** | Thay áo theo Brand thật; bật/tắt Feature Flags đã chốt; kết nối Cloudflare D1 + R2; dựng trang `/admin` (quản lý sản phẩm, biến thể, tồn kho, đơn hàng, banner, shipping zones, feature flags) khóa bằng Cloudflare Access; chuyển `/account` sang `/pages/track-order`. | Chủ shop tự thêm/sửa sản phẩm, đổi giá USD, chỉnh ngưỡng Freeship, thay banner, duyệt review không cần đụng code. | 
| **Phase 3 — Real Checkout & Email** | Tích hợp cổng thanh toán thật (PayPal Checkout / Stripe Checkout — thu USD) ở chế độ Sandbox; xử lý Webhook lưu đơn vào D1, trừ kho, gửi email xác nhận qua Resend. | Test pass toàn bộ case: thành công, hủy, lỗi, webhook trùng (idempotency). | 
| **Phase 4 — SEO, GEO, Tracking & Feed** | Hoàn thiện JSON-LD ProductGroup/Offer, `/feed.xml` cho Google Merchant Center, GTM + GA4, Meta CAPI, TikTok Events API, Consent banner. | Pass Rich Results Test, DebugView tracking, không đếm trùng `purchase`. | 
| **Phase 5 — Go-Live & Sapo (Tùy chọn)** | Gắn tên miền thật, kiểm tra pháp lý/chính sách, bật thanh toán thật. Sau khi có đơn ổn định, viết Worker Webhook + Cron đồng bộ kho/đơn sang Sapo API. | Website chạy production ổn định; bàn giao `docs/USER-MANUAL-VI.md`. | 

## 09. QUY TRÌNH BÀN GIAO GIỮA CÁC AGENT (HANDOFF)

Sau mỗi phiên làm việc, AI bắt buộc cập nhật `docs/HANDOFF.md` gồm:

* Ngày / Agent & Model thực hiện / Branch / Commit gần nhất.
* Phase & chặng vừa hoàn thành, danh sách file đã sửa.
* Lệnh test đã chạy (`npm run test`, `npx playwright test`, `npm run build`) và kết quả thực tế.
* Link preview (nếu đã deploy) và các blocker cần chủ dự án xác nhận.
* Task tiếp theo cần làm ngay.
