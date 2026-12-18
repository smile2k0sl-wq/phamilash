# Hồ Sơ Thông Báo Bộ Công Thương (`online.gov.vn`) — `phamilash.com`

> **Mục chọn trên `online.gov.vn`:**
> **Nền tảng TMĐT kinh doanh trực tiếp có đặt hàng trực tuyến → 1. Tạo hồ sơ mới** *(KHÔNG chọn mục "nước ngoài" vì pháp nhân là Hộ kinh doanh Việt Nam).*
>
> **Thời điểm bấm "Lưu & Gửi duyệt":** Ngay sau khi sáng mai (sau 07:00 VN) deploy bản mới lên `https://phamilash.com` chạy ổn định `HTTP 200` và xuất 6 file PDF chụp giao diện thật từ `https://phamilash.com`.

---

## Phần 1 — Người chịu trách nhiệm quản lý hoạt động TMĐT
- Nếu anh là Chủ hộ kinh doanh đứng tên trên GPKD: tích chọn **`Trùng thông tin người đại diện pháp luật`** (hoặc điền Họ tên, Chức danh `Chủ hộ kinh doanh`, CCCD, Địa chỉ, SĐT `0378702898`, Email `support@phamilash.com`).

---

## Phần 2 — Thông tin nền tảng
- **Logo nền tảng / Logo website:** Tải lên file logo nền sáng/nền đậm từ `public/brand/phami-lash-refined-blush-registered.svg` (nếu cổng BCT chỉ nhận PNG/JPG, dùng file PNG trong `data-import/phami-lash-refined-kit.zip`).
- **Hình thức hoạt động:** Chọn **`Chỉ có website`**.
- **Địa chỉ website:** `phamilash.com`
- **Địa chỉ phụ website:** `www.phamilash.com`
- **Chủ sở hữu tên miền:** `HỘ KINH DOANH LÔNG MI SÀI GÒN` *(hoặc đúng tên cá nhân đứng tên mua tên miền trên hóa đơn nhà đăng ký tên miền)*.
- **Đơn vị cung cấp hosting:** Chọn **`Cloudflare, Inc.`** (nếu không có trong danh sách sẵn thì chọn **Khác** → nhập `Cloudflare, Inc. (Cloudflare Workers / D1 / R2)`).
- **Loại hàng hóa hoặc dịch vụ được giao dịch trên nền tảng:** Chọn **`Mỹ phẩm / Làm đẹp / Dụng cụ làm đẹp`** (phụ kiện nối mi, mi giả, nhíp nối mi, dụng cụ học nối mi).
- **Ngôn ngữ:** Chọn **`Tiếng Anh`** *(vì website bán lẻ quốc tế 100% tiếng Anh)*.

---

## Phần 3 — Danh sách 6 file PDF bắt buộc (`<= 15MB` / file, chụp giao diện thật từ `https://phamilash.com`)

*(Sau khi deploy live sáng mai, em sẽ chạy script Playwright xuất tự động trọn bộ 6 file PDF sạch sẽ này cho anh vào thư mục `data-import/moit-pdfs/` để anh chỉ việc bấm Upload!)*

| STT | Tên tài liệu trên `online.gov.vn` | Trang nguồn trên `phamilash.com` để xuất PDF | Trạng thái QA web |
|---|---|---|---|
| 1 | Chính sách bảo mật `(*)` | `https://phamilash.com/pages/privacy-policy` | ✅ Đã đủ 100% (dữ liệu thu thập, mục đích, chia sẻ bên thứ 3, lưu trữ, quyền người dùng, đầu mối `privacy@phamilash.com`) |
| 2 | Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại `(*)` | `https://phamilash.com/pages/refund-policy` + `https://phamilash.com/pages/questions` | ✅ Đã đủ 100% (Hotline `+84 378 702 898`, Email `support@phamilash.com`, địa chỉ Gò Vấp, phản hồi 24–48h, xử lý 3–7 ngày) |
| 3 | Chính sách giá `(*)` | `https://phamilash.com/pages/terms-and-conditions` + 1 trang sản phẩm mẫu | ✅ Đã đủ 100% (niêm yết gốc bằng USD, tỷ giá quy đổi tham khảo, công bố rõ phí ship & thuế nhập khẩu tại điểm đến) |
| 4 | Chính sách về thanh toán `(*)` | `https://phamilash.com/pages/terms-and-conditions` + `https://phamilash.com/checkout` | ✅ Đã đủ 100% (thanh toán quốc tế USD qua PayPal, thẻ thanh toán quốc tế qua OnePAY/Stripe khi kích hoạt, đặt hàng nhận hóa đơn xác nhận qua email; không lưu trữ thông tin thẻ) |
| 5 | Các điều kiện hoặc hạn chế trong việc cung cấp hàng hóa `(*)` | `https://phamilash.com/pages/terms-and-conditions` + `https://phamilash.com/pages/shipping-policy` | ✅ Đã đủ 100% (chỉ cung cấp hàng khô an toàn xuất khẩu không chứa keo/chất lỏng dễ cháy; phạm vi giao 4 khu vực quốc tế & nhận tại kho TP.HCM; điều kiện vệ sinh không đổi trả hàng đã bóc tem niêm phong; khách hàng từ 18 tuổi) |
| 6 | Chính sách giao hàng, đổi trả và hoàn tiền `(*)` | `https://phamilash.com/pages/shipping-policy` + `https://phamilash.com/pages/refund-policy` | ✅ Đã đủ 100% (xuất kho TP.HCM trong 1–2 ngày làm việc, ngưỡng Free Ship 4 vùng, nhận miễn phí tại showroom Gò Vấp, kiểm hàng khi nhận, đổi trả 30 ngày nguyên seal, hoàn tiền USD 3–7 ngày làm việc) |
| 7 | Hình thức hỗ trợ trực tuyến *(tùy chọn)* | `https://phamilash.com/pages/questions` | ✅ Có form liên hệ theo danh mục, nút Chat `Lash Artist Support`, WhatsApp, Zalo, Email |

---

## Phần 4 — Nội dung Copy–Paste sẵn vào 7 ô văn bản trên `online.gov.vn` (Ảnh 3 & Ảnh 4)

### 1. Chính sách bảo mật
```text
Website phamilash.com công bố công khai Chính sách bảo mật tại https://phamilash.com/pages/privacy-policy. Hộ kinh doanh Lông Mi Sài Gòn chỉ thu thập các thông tin cần thiết để xử lý và giao đơn hàng (họ tên, email, số điện thoại, địa chỉ nhận hàng, ghi chú đơn hàng); không thu thập hay lưu trữ số thẻ ngân hàng, mã CVV hoặc thông tin nhạy cảm không liên quan. Dữ liệu chỉ được chia sẻ với các bên xử lý cần thiết (hạ tầng lưu trữ Cloudflare, cổng thanh toán quốc tế khi kích hoạt, đơn vị vận chuyển quốc tế DHL/FedEx/UPS) theo nguyên tắc bảo mật mã hóa HTTPS. Khách hàng có toàn quyền yêu cầu truy cập, chỉnh sửa, ẩn danh hoặc xóa dữ liệu cá nhân thông qua email privacy@phamilash.com hoặc support@phamilash.com.
```

### 2. Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại
```text
Mọi phản ánh, yêu cầu bảo hành, đổi trả hoặc khiếu nại được tiếp nhận qua 3 kênh chính thức công bố tại https://phamilash.com/pages/questions và chân trang website:
- Email CSKH: support@phamilash.com (quản lý theo mã đơn hàng)
- Hotline / WhatsApp: +84 378 702 898 (Thứ 2 – Thứ 7, 9:00 – 18:00 giờ VN)
- Địa chỉ tiếp nhận trực tiếp: 497/4 Phạm Văn Chiêu, Phường 13, Quận Gò Vấp, TP. Hồ Chí Minh.
Quy trình xử lý: Ghi nhận phản hồi trong vòng 24–48 giờ làm việc; xác minh hình ảnh/video mở hộp và giải quyết đổi mới miễn phí hoặc hoàn tiền trong vòng 3–7 ngày làm việc.
```

### 3. Chính sách giá
```text
Toàn bộ sản phẩm trên phamilash.com được niêm yết giá gốc công khai, minh bạch bằng Đô la Mỹ (USD) trên từng trang sản phẩm và từng phân loại (SKU). Chức năng chuyển đổi sang các loại tiền tệ khác (AUD, CAD, EUR, GBP, VND...) chỉ mang tính chất ước tính tham khảo theo tỷ giá hàng ngày; mọi đơn hàng đều được chốt và thanh toán bằng USD. Phí vận chuyển quốc tế được tính tự động theo khu vực giao hàng trước khi khách xác nhận đặt đơn; thuế nhập khẩu/VAT tại quốc gia nhận hàng (nếu có) được thông báo rõ do người mua thanh toán theo quy định hải quan nước sở tại. Chi tiết tại https://phamilash.com/pages/terms-and-conditions.
```

### 4. Chính sách về thanh toán
```text
Website phamilash.com hỗ trợ thanh toán trực tuyến bằng USD thông qua các cổng thanh toán quốc tế được cấp phép (PayPal / thẻ thanh toán quốc tế Visa, Mastercard qua OnePAY/Stripe khi được kích hoạt chính thức) hoặc gửi yêu cầu đặt hàng nhận hóa đơn xác nhận (Pro-Forma Invoice) qua email orders@phamilash.com. Toàn bộ thao tác nhập thông tin thẻ diễn ra trực tiếp trên trang bảo mật của cổng thanh toán đối tác; phamilash.com không thu thập, không xử lý và không lưu trữ số thẻ hay mã bảo mật CVV của khách hàng. Đơn hàng chỉ chuyển trạng thái Đã thanh toán sau khi xác thực giao dịch thành công phía máy chủ.
```

### 5. Các điều kiện hoặc hạn chế trong việc cung cấp hàng hóa hoặc dịch vụ trên nền tảng
```text
- Phạm vi hàng hóa: phamilash.com chỉ kinh doanh trực tuyến các sản phẩm mi giả (mi fan sẵn, mi khay classic/volume/YY), nhíp nối mi và dụng cụ khô phục vụ ngành nối mi đáp ứng tiêu chuẩn vận chuyển hàng không quốc tế; không kinh doanh các chất lỏng/hóa chất dễ cháy bị hạn chế thông quan.
- Phạm vi địa lý: Giao hàng quốc tế tới 4 khu vực (Bắc Mỹ, Úc & New Zealand, Anh & Châu Âu, Quốc tế khác) và hỗ trợ nhận hàng trực tiếp miễn phí tại cửa hàng 497/4 Phạm Văn Chiêu, P.13, Q. Gò Vấp, TP.HCM.
- Điều kiện khác: Người mua phải từ đủ 18 tuổi hoặc có người giám hộ hợp pháp; vì lý do vệ sinh an toàn cho vùng mắt, không áp dụng đổi trả đối với khay mi/sản phẩm đã bóc tem niêm phong vệ sinh.
```

### 6. Chính sách giao hàng, đổi trả và hoàn tiền
```text
- Giao hàng (https://phamilash.com/pages/shipping-policy): Đơn hàng được kiểm tra và xuất kho từ TP. Hồ Chí Minh trong 1–2 ngày làm việc qua đơn vị vận chuyển quốc tế có mã theo dõi (DHL Express / FedEx / Standard Air) hoặc nhận miễn phí ($0.00) tại showroom Gò Vấp. Có chính sách miễn phí vận chuyển tiêu chuẩn khi đạt ngưỡng giá trị đơn theo từng khu vực hiển thị trực tiếp tại giỏ hàng và trang thanh toán. Khuyến khích khách kiểm tra ngoại quan kiện hàng và quay video mở hộp.
- Đổi trả & Hoàn tiền (https://phamilash.com/pages/refund-policy): Hỗ trợ đổi trả trong 30 ngày đối với sản phẩm chưa sử dụng, còn nguyên tem niêm phong; đổi mới miễn phí hoặc hoàn tiền 100% đối với hàng hư hỏng do vận chuyển hoặc giao sai mẫu khi khách báo trong 7 ngày kèm hình ảnh. Khoản hoàn tiền được xử lý bằng USD về đúng phương thức thanh toán ban đầu trong 3–7 ngày làm việc sau khi xác nhận.
```

### 7. Hình thức hỗ trợ trực tuyến
```text
Khách hàng được hỗ trợ trực tuyến qua các kênh: (1) Biểu mẫu liên hệ phân loại theo nhu cầu tại https://phamilash.com/pages/questions; (2) Nút trợ lý hỗ trợ nhanh "Lash Artist Support" tích hợp trực tiếp trên website; (3) Email support@phamilash.com; (4) Hotline / WhatsApp / Zalo +84 378 702 898 (Thứ 2 – Thứ 7, 9:00 – 18:00 giờ Việt Nam).
```
