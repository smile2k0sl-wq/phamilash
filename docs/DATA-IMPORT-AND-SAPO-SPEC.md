# Tài Liệu Chuẩn Hóa Dữ Liệu Sản Phẩm & Kết Nối Kho Sapo (`phamilash.com`)

> **Mục đích:** Gửi cho Dev của website chính (`dungcunoimi.vn` / Sapo) để xuất trọn bộ dữ liệu sản phẩm, ảnh gốc và cấu hình API/Webhook đồng bộ tồn kho sang hệ thống bán hàng quốc tế **Phamilash Global** (chạy trên Cloudflare Workers + D1 + R2).

---

## 1. Phạm vi sản phẩm xuất khẩu (Nên xuất vs. Bỏ qua)

### ✅ NÊN XUẤT SANG PHAMILASH GLOBAL (100% hàng khô, nhẹ, thông quan dễ)
1. **Mi Fan Volume (3D – 20D):** Short Stem, Long Stem, Pointy Base, Promade Fan.
2. **Mi Khay (Tray Lashes):** Classic, Volume, Flat, YY / W / Y, Wispy / Katun / Douyin / Anime, Mi Màu (Colored), Mi Dưới (Bottom Lashes).
3. **Nhíp Nối Mi (Tweezers):** Thép không gỉ (nhíp gắp fan, nhíp tách, nhíp L-boot / 90°).
4. **Dụng cụ khô không lỏng / không pin:** Băng keo, miếng dán silicon, cọ/chổi/tăm bông, nhẫn đựng keo, đá pha lê, khay tạo fan, đầu canh tập nối mi, hộp/túi/cốp đựng đồ, gương soi mi.

### ❌ KHÔNG XUẤT SANG PHAMILASH GLOBAL (Vướng hải quan / phụ phí hàng nguy hiểm DG)
- Keo nối mi (Cyanoacrylate), Bonder, Primer, Remover, Dung dịch vệ sinh dạng lỏng, Thuốc uốn mi (Lash Lift lotions).
- Quạt mini / đèn sạc có pin Lithium (vướng quy định hàng không IATA UN3481).

---

## 2. Định dạng File Xuất Sản Phẩm (`products.json` hoặc `products.csv` + `variants.csv`)

### A. Bảng Sản Phẩm (`products`)
| Trường (`field`) | Kiểu dữ liệu | Bắt buộc | Giải thích & Ví dụ |
| --- | --- | --- | --- |
| `sapo_product_id` | string | Có | ID sản phẩm gốc trên Sapo (dùng để đối chiếu sync sau này) |
| `slug` | string | Có | Đường dẫn tiếng Anh không dấu, viết thường, nối gạch ngang. VD: `premade-volume-fans-short-stem-matte-black` |
| `title_en` | string | Có | Tên sản phẩm tiếng Anh chuẩn ngành mi. VD: `Pro Premade Volume Fans — Short Stem (Matte Black)` |
| `title_vi` | string | Khuyến nghị | Tên gốc tiếng Việt trên `dungcunoimi.vn` để đội vận hành đối chiếu |
| `category_slug` | string | Có | 1 trong: `premade-volume-fans`, `classic`, `volume`, `flat-lashes`, `easy-fans`, `bottom-lashes`, `tweezers`, `accessories`, `kits` |
| `sibling_group_id` | string | Nếu có | Gom các sản phẩm cùng dòng nhưng khác dáng chân / màu sắc để hiện swatch chuyển qua lại (VD: `sg-premade-fans`) |
| `sibling_label` | string | Nếu có | Nhãn ngắn trên nút chuyển dòng. VD: `Short Stem · Matte Black` |
| `sibling_fan_type` | string | Nếu có | VD: `Short Stem` / `Long Stem` / `Pointy Base` |
| `sibling_color` | string | Nếu có | VD: `Matte Black` / `Dark Brown` / `Warm Mocha` |
| `sibling_color_hex` | string | Nếu có | Mã màu HEX cho chấm tròn swatch. VD: `#141414`, `#4A2F22` |
| `description_en` | string (Markdown) | Có | Mô tả sản phẩm tiếng Anh (hoặc gửi tiếng Việt để team AI dịch chuẩn chuyên ngành) |
| `specs` | JSON | Khuyến nghị | `{ "material": "Korean PBT", "fanCount": "1,000 fans/box", "stemType": "Short Stem", "finish": "Ultra Matte", "highlights": ["..."] }` |
| `badges` | string[] | Tùy chọn | VD: `["BEST SELLER"]`, `["NEW"]`, `["TRENDING"]` |
| `images` | string[] | Có | Danh sách tên file ảnh hoặc URL ảnh gốc (ảnh 1 = ảnh chính, ảnh 2 = ảnh hover đổi góc) |
| `status` | enum | Có | `active` hoặc `draft` |

### B. Bảng Biến Thể & Giá USD (`variants`)
> **Quy tắc cốt lõi:** Mọi giá bán gốc phải quy đổi về **USD (`price_usd_cents`)** — ví dụ `$22.00 USD` = `2200`. Mã **`sku` phải khớp 1:1 với mã SKU trong Sapo**!

| Trường (`field`) | Kiểu dữ liệu | Bắt buộc | Giải thích & Ví dụ |
| --- | --- | --- | --- |
| `sapo_variant_id` | string | Có | ID biến thể gốc trên Sapo |
| `product_slug` | string | Có | Khớp với `slug` ở bảng Sản phẩm |
| `sku` | string (UNIQUE) | Có | Mã SKU duy nhất, khớp 100% với Sapo. VD: `PM-SS-BLK-6D-D-12MM` |
| `dimension` | string | Nếu là mi | Số D / kiểu mi. VD: `3D`, `5D`, `6D`, `8D`, `10D`, `14D`, `0.15 Flat` |
| `curl` | string | Nếu là mi | Độ cong. VD: `C`, `CC`, `D`, `DD`, `L`, `M` |
| `thickness` | string | Nếu là mi | Độ dày. VD: `0.03`, `0.05`, `0.07`, `0.10`, `0.15` |
| `length` | string | Nếu là mi | Độ dài. VD: `8mm`, `9mm`, `10mm`, `11mm`, `12mm`, `Mixed 8-15mm` |
| `length_type` | enum | Có | `single` (khay 1 số) hoặc `mixed` (khay mix số) |
| `option_label` | string | Có | Tên rút gọn hiển thị trên giỏ hàng/hóa đơn. VD: `6D · D Curl · 12mm` |
| `price_usd_cents` | integer | Có | Giá bán USD tính bằng cent (`$19.50` -> `1950`) |
| `compare_at_price_cents` | integer / null | Tùy chọn | Giá gốc trước khi giảm (tự động tính nhãn `SAVE XX%`) |
| `stock_quantity` | integer | Có | Số lượng tồn kho hiện tại trên Sapo (`0` -> tự đổi sang nút `Notify Me`) |
| `weight_grams` | integer | Có | Trọng lượng thực tế sau đóng gói (gram) để tính cước DHL/FedEx (VD: khay mi ~ `45`, hộp fan 1000 ~ `85`, nhíp ~ `55`) |

---

## 3. Quy cách Ảnh Sản Phẩm (Tối ưu cho Cloudflare R2)
- **Tỷ lệ chuẩn:** Hình vuông `1:1` (khuyến nghị `1200x1200px` hoặc tối thiểu `800x800px`).
- **Định dạng:** `.webp` hoặc `.jpg` chất lượng 85%, dung lượng mỗi ảnh `< 350KB` (nền sạch, không đóng watermark tiếng Việt `dungcunoimi.vn` hay số điện thoại VN lên ảnh bán quốc tế!).
- **Quy tắc đặt tên thư mục:**
  - `images/<product_slug>/01-main.webp` (ảnh đại diện chính)
  - `images/<product_slug>/02-hover.webp` (ảnh cận cảnh chân mi / sợi mi khi rê chuột)
  - `images/<product_slug>/03-detail.webp` (ảnh bảng thông số / mở hộp)
- Dev site chính chỉ cần nén 1 file `.zip` (chứa `products.json`, `variants.json` và thư mục `images/`) hoặc gửi link Google Drive — bên Phamilash sẽ chạy script import 1 lần lên Cloudflare D1 & R2.

---

## 4. Hợp Đồng Kỹ Thuật Kết Nối Kho Sapo (Phase 5 — Ready-to-Wire)

Hệ thống Phamilash đã có sẵn thư mục adapter `src/lib/sapo/` hỗ trợ 2 chiều đồng bộ:

### A. Thông tin cần Dev Sapo cung cấp (chỉ điền vào Cloudflare Secrets — KHÔNG gửi qua git)
1. `SAPO_STORE_DOMAIN`: VD `ten-cua-hang.mysapo.net`
2. `SAPO_API_KEY` & `SAPO_API_SECRET` (hoặc `SAPO_ACCESS_TOKEN` của Private App trên Sapo có quyền đọc/ghi `products`, `inventory`, `orders`).
3. `SAPO_LOCATION_ID`: ID chi nhánh kho dùng để trừ tồn cho đơn quốc tế (VD: Kho Gò Vấp TP.HCM).
4. `SAPO_WEBHOOK_SECRET`: Chuỗi bí mật để xác thực chữ ký `X-Sapo-Hmac-Sha256` khi Sapo bắn webhook tồn kho về Phamilash.

### B. Luồng Đồng Bộ 2 Chiều (Source of Truth = `SKU`)
1. **Chiều 1 (Sapo → Phamilash):** Khi nhân viên bán/nhập kho tại TP.HCM làm đổi tồn kho trên Sapo → Sapo gửi webhook `inventory_levels/update` (hoặc cron Cloudflare Workers mỗi 15 phút gọi `GET /admin/variants.json`) → Phamilash đối chiếu theo `sku` và cập nhật `product_variants.stock_quantity` trên Cloudflare D1.
2. **Chiều 2 (Phamilash → Sapo):** Khi khách quốc tế thanh toán **thành công** (PayPal/Stripe webhook xác nhận `payment_status = 'paid'`) → Cloudflare Workers gọi `POST /admin/orders.json` tạo đơn mới trên Sapo kèm ghi chú `[PHAMILASH GLOBAL - PAID USD]` và lưu lại `sapo_order_id` vào bảng `orders` trên D1 để tự động trừ kho chung TP.HCM (tránh bán âm kho).

---

## 5. Checklist Đầu Việc Gửi Cho Dev Site Chính
- [ ] Xuất file `products.json` & `variants.json` (lọc bỏ keo/dung dịch/pin Lithium).
- [ ] Cung cấp bảng giá bán lẻ USD & trọng lượng gram theo từng dòng.
- [ ] Nén bộ ảnh gốc **không watermark VN** đặt tên theo `slug`.
- [ ] Tạo Private App trên Sapo và chuẩn bị `SAPO_LOCATION_ID` kho xuất quốc tế (chỉ điền key khi sẵn sàng nối Phase 5).
