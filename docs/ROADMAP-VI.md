# Lộ Trình Nâng Cấp Toàn Diện (Master Roadmap) — Phami Lash Global (`phamilash.com`)

> **Tài liệu nguồn duy nhất về Roadmap** để theo dõi mọi hạng mục còn lại và tính năng nâng cấp sau Go-Live, không bị sót khi chuyển phiên làm việc hoặc đổi tài khoản AI.
> Cập nhật lần cuối: **2026-12-19** · Kiến trúc: **100% Cloudflare Free** (Workers + D1 + R2 + KV + Workers AI + Zero Trust + Turnstile + Email Routing + Resend Free).

---

## ⚠️ Quy tắc đóng băng trong lúc chờ Bộ Công Thương duyệt (`online.gov.vn`)

Hồ sơ `phamilash.com` hiện đang ở trạng thái **Chờ duyệt**. Trong thời gian này:
- **GIỮ NGUYÊN TUYỆT ĐỐI:** 5 trang chính sách (`Shipping Policy`, `Return & Refund Policy`, `Privacy Policy`, `Terms of Service`, `Contact Us`), khối **COMPANY INFORMATION (HKD)** ở Footer và cụm 4 biểu tượng thanh toán (`PayPal`, `Visa`, `Mastercard`, `American Express`).
- Các chỉnh sửa giao diện mobile/đa màn hình, tối ưu hiệu năng, CMS nội bộ `/mi-tam`, email và tính năng không chạm vào 3 vùng trên đều triển khai bình thường.

---

## Giai đoạn A — Đang chờ xử lý / Ưu tiên ngay khi có danh sách & hạn mức mới

### A1. Hoàn thiện Giao diện Mobile & Đa Màn Hình (Storefront + Admin)
- [ ] Nhận danh sách gom lỗi giao diện mobile (375–430px), tablet (768–1024px) và desktop rộng (1440px–2560px) từ chủ shop và xử lý trọn gói 1 lượt.
- [ ] QA lại toàn bộ trang chủ, bộ sưu tập, chi tiết sản phẩm, giỏ hàng, checkout, blog và `/mi-tam` trên đa màn hình.

### A2. Hệ thống Email Thông Báo & Bộ Email Template Luxury (Resend Free — 3.000 email/tháng)
- [ ] **Thiết kế bộ Email Template chuẩn thương hiệu Phami Lash** (cùng phong cách Luxury Invoice: Espresso `#22201F`, Blush `#E4A3B5`, Burgundy `#8F3855`, logo chính thức, hiển thị đẹp trên Gmail Mobile, Apple Mail, Outlook).
- [ ] **Bổ sung BCC về chủ shop (`orders@phamilash.com`) & `reply_to`** cho email xác nhận đơn đã thanh toán (`sendOrderConfirmationEmail`), đồng bộ với email `pending_inquiry` đã bật.
- [ ] **Email Xác nhận Giao hàng & Mã vận đơn (`Shipping Confirmation + Tracking`)**: tự động gửi cho khách ngay khi chủ shop cập nhật trạng thái `shipped` + mã vận đơn trong `/mi-tam`.
- [ ] **Email Chào mừng Newsletter (`WELCOME10`)**: tự gửi mã giảm giá 10% khi khách đăng ký ở Popup/Footer.
- [ ] **Email Thông báo đơn hủy / hoàn tiền (`Cancelled / Refunded`)**: thông báo minh bạch tự động từ `/mi-tam`.
- [ ] **Email Form Liên hệ & Đăng ký sỉ (`Contact Us` / `Wholesale`)**: bắn thông báo về `support@phamilash.com` / `wholesale@phamilash.com` kèm email xác nhận đã tiếp nhận cho khách.
- [ ] **Thiết lập Reply khách bằng đuôi `@phamilash.com` — Mẹo 0đ dễ bàn giao nhất cho chị gái (không cần học app mới):**
  1. Tạo **1 tài khoản Gmail mới hoàn toàn riêng cho shop** (VD: `phamilash.official@gmail.com` — miễn phí 15GB, tách sạch Gmail cá nhân của anh và của chị gái).
  2. Vào **Cloudflare Dashboard → Email → Email Routing → Destination addresses** → thêm địa chỉ Gmail mới của shop, xác nhận link kích hoạt, rồi đổi đích chuyển tiếp của 4 địa chỉ (`orders@`, `support@`, `wholesale@`, `privacy@phamilash.com`) sang Gmail mới đó.
  3. Mở Gmail mới của shop trên máy tính → **Cài đặt (bánh răng) → Xem tất cả chế độ cài đặt → Tài khoản và nhập (Accounts and Import) → Gửi thư bằng địa chỉ khác → Thêm địa chỉ email khác**, lần lượt thêm 4 địa chỉ `@phamilash.com` với thông số SMTP miễn phí của Resend:
     - **SMTP Server:** `smtp.resend.com` · **Port:** `465` (SSL)
     - **Username:** `resend`
     - **Password:** mã `RESEND_API_KEY` đang dùng.
  4. Xác nhận mã OTP gửi về hộp thư đến của Gmail shop, rồi tích chọn **"Trả lời từ cùng một địa chỉ đã nhận thư" (Reply from the same address the message was sent to)**.
  5. Cài app **Gmail** trên điện thoại chị gái và đăng nhập tài khoản Gmail shop này: chị nhận và trả lời khách **100% hiển thị đuôi `@phamilash.com`**, không bao giờ lộ `@gmail.com`, không cần sửa DNS/MX, 0đ trọn đời.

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
- [ ] **Chuyển toàn bộ 250 Slug sản phẩm sang tiếng Anh chuẩn SEO/AEO/GEO kèm Redirect 301 tự động (làm sau khi BCT duyệt):** Đổi slug tiếng Việt cũ (`mi-fan-volume-4d-...`) sang tiếng Anh trùng tiêu đề (`4d-premade-volume-lash-fans-...`) kèm bảng redirect 301 để không gãy link PDF đã nộp BCT và không ảnh hưởng đồng bộ Sapo (Sapo nối bằng `sapo_variant_id` & `sapo_sku`).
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

---

## Giai đoạn D — Tự động hóa Vận hành & Mở rộng Quy mô (Post-Go-Live)

- [ ] **Thông báo đơn hàng mới tức thì về Telegram / Zalo Bot cho Chủ shop:** Ngay khi có đơn `paid` hoặc `pending_inquiry`, bắn tin nhắn tức thì gồm mã đơn, tên khách, địa chỉ, danh sách **SKU gốc Sapo + số lượng** và tổng USD về điện thoại để kho đóng hàng ngay.
- [ ] **Email tự động Kéo lại Giỏ hàng bỏ quên (Abandoned Cart) & Xin Đánh giá sau 10 ngày nhận hàng:** Chạy tự động qua Cloudflare Cron + Resend Free (kèm ưu đãi 5% cho giỏ bỏ quên và link gửi đánh giá có ảnh thật).
- [ ] **AI Tự đặt tên file & gắn thẻ Alt SEO tiếng Anh cho ảnh R2:** Tự sinh `alt` chuẩn SEO qua Cloudflare Workers AI Free mỗi khi tải ảnh mới lên R2 để kéo traffic Google Images quốc tế.
- [ ] **Bật Cloudflare Cron Trigger định kỳ (`wrangler.toml`):** Tự động chạy `/api/cron/maintenance` dọn log webhook quá 90 ngày, đơn `pending` bỏ trống quá 30 ngày, và cập nhật tỷ giá ngoại tệ hàng ngày.
- [ ] **Đăng nhập thật bằng Google / Apple OAuth tại `/account`:** Cho phép khách quốc tế đăng nhập 1 chạm, đồng bộ *Saved Lash Templates* và tích điểm *Lash Cash* xuyên thiết bị.
- [ ] **Tùy chọn mở lại `Digital Lash Try-On`:** Bật lại cờ `enableDigitalTryOn` trong `/mi-tam` khi có bộ ảnh mẫu mắt / tài nguyên AR riêng của Phami Lash.
- [ ] **Mở rộng hạ tầng khi traffic vượt gói Free (>100.000 lượt/ngày):** Nâng cấp Cloudflare Workers Paid ($5/tháng) bằng 1 cú bấm trên Dashboard, không cần sửa code hay đổi kiến trúc.
