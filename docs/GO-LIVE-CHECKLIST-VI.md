# Lộ Trình Dự Án & Danh Sách Kiểm Tra Go-Live — Phamilash Global

Tài liệu này dành riêng cho **Chủ Shop Phamilash**, tổng hợp toàn bộ lộ trình từ lúc xây dựng đến khi chạy quảng cáo bán hàng quốc tế chính thức (Go-Live) và giai đoạn mở rộng sau này — trình bày dễ hiểu, không cần kiến thức kỹ thuật.

---

## 1. Tổng Quan Tiến Độ Hiện Tại (Phases 0–4: Đã Hoàn Thành 100%)

Toàn bộ phần lõi kỹ thuật, giao diện bán hàng quốc tế và hệ thống quản trị đã được hoàn thiện sẵn sàng:

- [x] **Nền tảng Cloudflare Free 100%:** Website chạy trên Cloudflare Workers + cơ sở dữ liệu D1 + lưu trữ ảnh R2 + phiên đăng nhập KV (tối ưu tốc độ toàn cầu, chi phí vận hành $0/tháng ở giai đoạn đầu).
- [x] **Giao diện bán hàng quốc tế (100% tiếng Anh):**
  - Thiết kế đa màn hình full-width, bảng màu Glamr Rose đồng bộ, hỗ trợ đa tiền tệ hiển thị theo quốc gia (nhưng **luôn thanh toán chuẩn bằng USD**).
  - Bảng chọn biến thể (Matrix / Bulk Order) tiện cho thợ nối mi & chủ salon đặt sỉ/lẻ.
  - Tính năng **Nhận hàng trực tiếp tại Showroom TP.HCM (Gò Vấp)** với phí ship **$0.00 FREE** dành cho Việt kiều & thợ mi ghé Việt Nam (`497/4 Phạm Văn Chiêu, P.13, Q. Gò Vấp`).
- [x] **Trang quản trị nội bộ `/mi-tam` (100% tiếng Việt):**
  - Quản lý sản phẩm, tồn kho, biến thể, đơn hàng, mã giảm giá, bài viết blog, banner trang chủ và bật/tắt tính năng.
  - Đường dẫn `/admin` mặc định trả về 404 để tránh bị dò quét bảo mật.
- [x] **Thanh toán & Email tự động:**
  - Tích hợp **PayPal** (hỗ trợ Pay in 4) và **Stripe** (Visa, Mastercard, Amex, Apple Pay, Google Pay) tính giá & trừ kho an toàn phía máy chủ.
  - Tích hợp **Resend** gửi email xác nhận đơn hàng / hóa đơn tự động.
- [x] **SEO / GEO & Quảng cáo chuẩn quốc tế:**
  - Đầy đủ dữ liệu có cấu trúc JSON-LD (Product, Organization, Breadcrumb, FAQ), `/sitemap.xml` và `/feed.xml` cho Google Shopping.
  - Tích hợp **Meta Conversions API (CAPI)** và **TikTok Events API** có cơ chế chống trùng lặp `event_id` giữa trình duyệt và máy chủ.
  - Tích hợp **Cookie Consent Mode v2** tuân thủ quy định quyền riêng tư quốc tế (GDPR/CCPA).

---

## 2. Phase 5: Chuẩn Bị & Go-Live Chính Thức (Trước Khi Chạy Ads Bán Thật)

Hãy hoàn thành lần lượt **9 bước** dưới đây trước khi mở quảng cáo trả phí (Meta Ads / Google Ads / TikTok Ads):

### Bước 1: Chốt bảng giá USD chính thức
- [ ] Mở file Excel `data-import/PHAMILASH-BANG-GIA-USD-REVIEW.xlsx`.
- [ ] Kiểm tra lại giá bán lẻ USD (`price_usd_cents`), giá so sánh, và danh sách sản phẩm/biến thể cần bán đợt đầu.
- [ ] Sau khi chốt, kỹ thuật viên/AI sẽ nạp đè bảng giá chính thức này lên cơ sở dữ liệu **Cloudflare D1** để đồng bộ 100% với website.

### Bước 2: Mua & gắn tên miền chính thức (`phamilash.com`)
- [ ] Đảm bảo tên miền `phamilash.com` đã được mua và trỏ Nameserver về **Cloudflare DNS**.
- [ ] Bật SSL/TLS chế độ **Full (Strict)** trên Cloudflare (tự động cấp chứng chỉ khóa xanh HTTPS miễn phí).
- [ ] Gắn **Custom Domain** (`phamilash.com` và `www.phamilash.com`) trực tiếp vào Cloudflare Worker của dự án.

### Bước 3: Thiết lập Email tên miền riêng miễn phí (Cloudflare Email Routing + Resend)
- [ ] Trong Cloudflare Dashboard → **Email → Email Routing** (miễn phí), tạo 5 địa chỉ chuyển tiếp về Gmail/email cá nhân của chủ shop:
  - `support@phamilash.com` (chăm sóc khách hàng)
  - `orders@phamilash.com` (thông báo đơn hàng)
  - `wholesale@phamilash.com` (khách sỉ / salon)
  - `hello@phamilash.com` (liên hệ chung)
  - `noreply@phamilash.com` (gửi email hệ thống tự động)
- [ ] Đăng nhập **Resend.com**, thêm tên miền `phamilash.com` và copy các bản ghi DNS (DKIM, SPF) vào Cloudflare DNS để email hóa đơn gửi đi không bị rơi vào mục Spam.

### Bước 4: Khóa bảo mật trang quản trị `/mi-tam` bằng Cloudflare Zero Trust Access
- [ ] Vào **Cloudflare Zero Trust → Access → Applications → Add an application (Self-hosted)**.
- [ ] Tạo chính sách bảo vệ cho 2 đường dẫn:
  - `phamilash.com/mi-tam*`
  - `phamilash.com/api/admin/*`
- [ ] Chỉ cho phép **email chính thức của chủ shop** (nhận mã OTP qua email hoặc đăng nhập Google) mới được quyền truy cập. Người lạ truy cập sẽ bị chặn ngay từ vòng ngoài Cloudflare.

### Bước 5: Nạp khóa bảo mật thanh toán & email thật (Live Secrets)
Khi sẵn sàng nhận tiền thật, nạp các khóa **Live** (không dùng khóa Sandbox/Test) bằng lệnh `wrangler secret put <TEN_BIEN>`:
- [ ] **PayPal Live** (lấy từ PayPal Developer Dashboard ở chế độ Live):
  - `PAYPAL_CLIENT_ID`
  - `PAYPAL_CLIENT_SECRET`
  - `PAYPAL_WEBHOOK_ID`
  - `PAYPAL_ENV` = `live`
- [ ] **Stripe Live** (lấy từ Stripe Dashboard ở chế độ Live, tắt Test Mode):
  - `STRIPE_SECRET_KEY`
  - `STRIPE_WEBHOOK_SECRET`
- [ ] **Resend Email:**
  - `RESEND_API_KEY`
- [ ] Kiểm tra lại Webhook URL trên cả PayPal và Stripe đã trỏ đúng về `https://phamilash.com/api/webhooks/paypal` và `https://phamilash.com/api/webhooks/stripe`.

### Bước 6: Nạp mã đo lường quảng cáo & kết nối Google
- [ ] Nạp các biến môi trường / secrets cho Tracking:
  - `PUBLIC_GTM_ID` (Google Tag Manager)
  - `PUBLIC_GA4_ID` (Google Analytics 4)
  - `PUBLIC_META_PIXEL_ID` & `META_CAPI_ACCESS_TOKEN` (Facebook/Instagram Ads)
  - `PUBLIC_TIKTOK_PIXEL_ID` & `TIKTOK_EVENTS_ACCESS_TOKEN` (TikTok Ads)
- [ ] **Google Search Console:** Xác minh chủ sở hữu `phamilash.com` và gửi sơ đồ trang `https://phamilash.com/sitemap.xml`.
- [ ] **Google Merchant Center:** Kết nối nguồn cấp dữ liệu sản phẩm `https://phamilash.com/feed.xml` để chạy Google Shopping miễn phí & trả phí.

### Bước 7: Hoàn thiện hình ảnh thật & liên kết Mạng Xã Hội
- [ ] Cập nhật link chính thức của **Instagram, Pinterest, YouTube** trong phần cài đặt trang quản trị `/mi-tam` (hoặc cấu hình footer).
- [ ] Đăng nhập `/mi-tam`, tải lên ảnh **Banner Hero trang chủ**, **ảnh Brand Story**, và **ảnh bài viết Blog** thật của Phamilash (ảnh sẽ tự động lưu lên Cloudflare R2, tải cực nhanh).

### Bước 8: Đăng ký / cập nhật thông báo Bộ Công Thương Việt Nam (Nếu cần)
- [ ] *(Áp dụng nếu đăng ký mới hoặc cập nhật tên miền thương mại điện tử với Bộ Công Thương Việt Nam)*:
  - Truy cập cổng thông tin `online.gov.vn`.
  - Chuẩn bị sẵn hồ sơ pháp lý hiện có của hộ kinh doanh:
    - **Số Giấy ĐKKD:** `41M8053841`
    - **Mã số thuế:** `8525785592-001`
    - **Tên người đại diện pháp luật** trên giấy phép kinh doanh
  - Sau khi được duyệt, gắn huy hiệu / liên kết xác nhận Bộ Công Thương vào chân trang (Footer).

### Bước 9: Test 1 đơn hàng thật ($1–$2 USD) trước khi chạy Ads
- [ ] Tạo tạm 1 mã giảm giá hoặc 1 sản phẩm test giá `$1–$2 USD` (hoặc mua 1 sản phẩm thật).
- [ ] Thực hiện thanh toán thật qua **PayPal** và **Stripe**:
  1. Kiểm tra tiền về tài khoản PayPal/Stripe Live.
  2. Kiểm tra đơn hàng hiện trong `/mi-tam` ở trạng thái đã thanh toán (`paid`) và **tồn kho tự động trừ đúng số lượng**.
  3. Kiểm tra email hóa đơn gửi về hộp thư khách hàng qua Resend.
  4. Mở **Meta Events Manager** & **TikTok Events Manager** kiểm tra sự kiện `Purchase` ghi nhận đủ cả Browser + Server và đã **chống trùng `event_id`** thành công.

---

## 3. Phase 6: Sau Go-Live — Tối Ưu & Mở Rộng Khi Có Doanh Thu

Khi website đã vận hành ổn định và bắt đầu có đơn hàng đều đặn, bạn có thể triển khai tiếp các nâng cấp sau:

1. **Kết nối đồng bộ tồn kho & đơn hàng 2 chiều với Sapo:**
   - Kích hoạt module tích hợp sẵn tại `src/lib/sapo/` (theo đặc tả kỹ thuật trong [DATA-IMPORT-AND-SAPO-SPEC.md](file:///d:/phamilash/docs/DATA-IMPORT-AND-SAPO-SPEC.md)) để bán hàng tại quầy Việt Nam và bán online quốc tế dùng chung 1 kho, tránh bán hụt hàng.
2. **Bật lịch tự động sao lưu (Auto-Backup D1) & dọn rác dữ liệu:**
   - Tự động xuất dữ liệu D1 ra file JSON định kỳ và tự động dọn các đơn hàng `pending` (khách bấm thanh toán nhưng bỏ ngang) quá 30 ngày — giúp dung lượng cơ sở dữ liệu luôn gọn nhẹ trong gói Cloudflare Free.
3. **Nâng cấp đăng nhập thật bằng Google / Apple tại `/account`:**
   - Triển khai OAuth thật để khách hàng quốc tế đăng nhập 1 chạm, xem lịch sử đơn hàng và **tích điểm Lash Cash tự động** cho các lần mua lại.
4. **Mở rộng hạ tầng khi lưu lượng tăng vọt (>100.000 lượt truy cập/ngày):**
   - Nếu chạy Ads mạnh vượt mức miễn phí của Cloudflare Workers, chỉ cần nâng cấp lên gói **Workers Paid ($5/tháng)** bằng **1 cú bấm trên Cloudflare Dashboard**, hoàn toàn không phải sửa code hay chuyển server.
5. **Tùy chọn mở lại tính năng `Digital Lash Try-On`:**
   - Khi có bộ ảnh mẫu mắt / công nghệ AR riêng của Phamilash, chỉ cần bật lại cờ `enableDigitalTryOn` trong `/mi-tam` để khách thử dáng mi trực tiếp trên web.
6. **Thông báo đơn hàng mới tức thì về Telegram / Zalo Bot cho Chủ shop:**
   - Ngay khi PayPal / Stripe xác nhận thanh toán (`paid`), gửi tin nhắn tức thì gồm mã đơn, tên khách, địa chỉ, danh sách **SKU gốc Sapo + Sapo Variant ID** và tổng USD về điện thoại để kho đóng hàng trong 5 phút.
7. **Email tự động Kéo lại Giỏ hàng bỏ quên (Abandoned Cart) & Xin Đánh giá sau 10 ngày nhận hàng:**
   - Tự động gửi email nhắc đơn qua Resend kèm mã ưu đãi 5% cho khách bỏ quên giỏ hàng, và gửi email mời đánh giá kèm ảnh thật sau 10 ngày giao thành công để tăng sao uy tín quốc tế.
8. **AI Tự đặt tên file & gắn thẻ Alt SEO cho ảnh tải lên kho R2:**
   - Tự động sinh mô tả `alt` tiếng Anh chuẩn SEO cho mọi ảnh sản phẩm & blog mới tải lên R2, giúp hình ảnh Phami Lash lên top Google Images quốc tế.
