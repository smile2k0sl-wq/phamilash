# Sổ Tay Vận Hành Cửa Hàng Quốc Tế — Phami Lash (`/mi-tam`)

Tài liệu hướng dẫn ngắn gọn, dễ thao tác bằng tiếng Việt dành cho chủ cửa hàng **Phami Lash** (Hộ Kinh Doanh Lông Mi Sài Gòn) để tự quản trị toàn bộ website bán hàng quốc tế mà **không cần biết lập trình**.

---

## 1. Truy cập trang quản trị
- **Đường dẫn bảo mật:** `https://<domain-cua-ban>/mi-tam` *(Lưu ý: đường dẫn `/admin` cố tình trả về 404 để tránh bot dò quét)*.
- **Bảo mật Zero Trust:** Sau khi gắn tên miền thật và bật Cloudflare Access Zero Trust, chỉ email chủ shop đã khai báo mới đăng nhập được vào `/mi-tam` (xác thực qua mã OTP gửi về email).

---

## 2. Hướng dẫn 6 khu vực chính trong `/mi-tam`

### Tab 1 — Tổng quan (Dashboard)
- Theo dõi nhanh doanh thu **USD**, tổng số đơn hàng, số đơn đã thanh toán / chờ giao, đánh giá chờ duyệt, số sản phẩm & biến thể còn hàng, và thống kê tăng trưởng.

### Tab 2 — Sản phẩm & Biến thể
- **Thêm / Sửa sản phẩm:** Bấm chọn sản phẩm hoặc tạo mới. Điền tiêu đề, mô tả, thông số **bằng tiếng Anh (EN)** vì khách xem web là khách quốc tế.
- **Tải ảnh sản phẩm lên Cloudflare R2:** Chọn ảnh `.webp` / `.jpg` / `.png` và bấm tải lên — hệ thống tự lưu trữ trên **Cloudflare R2 (`phamilash-media`)** miễn phí băng thông, không tốn dung lượng database.
- **Quản lý biến thể (Size / Độ cong / Số D / Giá USD / Tồn kho):**
  - Mọi giá gốc đều tính bằng **USD** (web tự đổi ra AUD, CAD, GBP, EUR, VND… cho khách xem tham khảo theo tỷ giá cập nhật hàng ngày, khi thanh toán luôn thu bằng USD).
  - Nếu một size hết hàng (`Tồn kho = 0`), trên web tự chuyển nút thành **"Notify Me When Available"** để khách để lại email chờ hàng về.
- **Cập nhật giá hàng loạt bằng file Excel:**
  - Dùng file `data-import/PHAMILASH-BANG-GIA-USD-REVIEW.xlsx` (chỉ nhập giá VND mới vào **cột G nền vàng**, Excel tự quy đổi sang giá bán USD và giá gốc ~40%). Gửi lại file để chạy lệnh cập nhật đồng loạt lên D1 trong 5 giây.

### Tab 3 — Đơn hàng & Giao vận
- Xem danh sách đơn đặt hàng, phương thức thanh toán (**PayPal** / **Stripe**), địa chỉ nhận quốc tế hoặc **Nhận tại showroom Gò Vấp (Local Pickup - $0)**.
- **Xử lý đơn:** Cập nhật trạng thái (`processing` → `shipped` → `delivered`) và nhập **Mã vận đơn (DHL / FedEx / UPS / EMS)** — khách có thể tự tra cứu ngay tại `/pages/track-order` hoặc `/account`.
- **Xuất CSV:** Bấm **"Xuất CSV đơn hàng"** để lưu sổ sách kế toán hoặc gửi đối tác vận chuyển.

### Tab 4 — Đánh giá (Reviews)
- Khách hàng gửi đánh giá mới từ trang sản phẩm sẽ nằm ở trạng thái **Chờ duyệt (`pending`)** để chống spam.
- Chủ shop bấm **Duyệt (`Approve`)** để hiển thị công khai trên web hoặc **Xóa** nếu là spam.

### Tab 5 — Mã giảm giá & Khách hàng (CRM)
- Tạo/bật/tắt mã giảm giá theo `%` hoặc số tiền USD cố định (ví dụ `WELCOME10` giảm 10%).
- Xem danh sách khách đăng ký nhận bản tin (Newsletter) và danh sách khách đang chờ hàng về (Back-in-Stock) theo từng SKU.

### Tab 6 — Cài đặt & Thương hiệu
- **Bật/Tắt tính năng nhanh (Feature Flags):**
  - Bật/tắt **Local Pickup (Showroom Gò Vấp)**, **Welcome Popup 10%**, **Lash Cash**, **Linh vật hỗ trợ**, **Trả góp BNPL**, **Digital Lash Try-On**, **Menu Lash Guides**.
- **Chỉnh màu sắc & Banner Hero:** Thay đổi chữ thông báo Freeship, slide Hero trang chủ và ngưỡng Freeship từng khu vực (Mỹ/Canada, Úc/NZ, Châu Âu/UK, Châu Á).
- **Bảo trì & Bảo vệ gói Cloudflare Free:** Hệ thống tích hợp API `/api/admin/maintenance` dọn các đơn nháp chưa thanh toán quá 30 ngày & lịch sử báo hết hàng quá 90 ngày, giữ Cloudflare D1 luôn gọn nhẹ (hiện chỉ ~1.65 MB / 5.000 MB miễn phí!).

---

## 3. Lộ trình bật các tích hợp nâng cao trước & sau Go-Live
Chi tiết từng khóa bí mật cần điền (`wrangler secret put`) nằm tại `docs/GO-LIVE-CHECKLIST-VI.md`:
1. **Chống bot miễn phí (Cloudflare Turnstile):** Tạo cặp key trên Cloudflare Dashboard → gắn `PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY`.
2. **Thanh toán USD thật (PayPal & Stripe):** Đổi từ Sandbox sang Live credentials qua `wrangler secret put`.
3. **Email xác nhận đơn (Resend):** Xác thực domain `phamilash.com` trên Resend Free (3.000 email/tháng) để tự gửi hóa đơn & mã vận đơn cho khách.
4. **Kết nối Sapo (khi đơn quốc tế ổn định):** Code khung đồng bộ đã cài sẵn tại `src/lib/sapo/client.ts` — chỉ cần nạp 3 khóa `SAPO_STORE_DOMAIN`, `SAPO_API_KEY`, `SAPO_API_SECRET` là tự đẩy đơn USD về Sapo theo đúng mã SKU.
