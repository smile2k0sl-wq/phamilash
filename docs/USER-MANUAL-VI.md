# Hướng Dẫn Sử Dụng Trang Quản Trị `/mi-tam` (Tiếng Việt)

> Dành cho chủ shop Phamilash (không cần biết lập trình). Toàn bộ thao tác dưới đây lưu trực tiếp vào cơ sở dữ liệu **Cloudflare D1** và kho ảnh **Cloudflare R2** (chạy thật ngay ở local và tự động chạy trên Cloudflare khi deploy).

---

## 1. Cách truy cập `/mi-tam`
* **Khi đang chạy trên máy cá nhân (local):** Mở trình duyệt vào http://127.0.0.1:4321/mi-tam (không cần mật khẩu khi chạy local). Đường dẫn cũ `/admin` đã được tắt (`404`) để chống bot dò quét.
* **Khi đã deploy lên Cloudflare Production:** Trang `/mi-tam` và `/api/admin/*` được khóa tự động bằng **Cloudflare Access (Zero Trust)** — bạn chỉ cần nhập email chủ shop và mã OTP (hoặc đăng nhập Google) để vào, người ngoài không thể truy cập.

---

## 2. Hướng dẫn 5 mục chính trong `/mi-tam`

### Tab 1: Overview (Tổng quan)
Xem nhanh số sản phẩm đang bán/nháp, tổng số SKU, cảnh báo SKU hết hàng (`OOS`), số đơn hàng, doanh thu USD và đánh giá mới đang chờ duyệt.

### Tab 2: Products (Sản phẩm, Biến thể, Giá USD, Tồn kho & Upload Ảnh R2)
1. **Thêm sản phẩm mới:** Bấm nút **`+ New`**, điền Tên sản phẩm, Slug (đường dẫn ngắn không dấu), Danh mục, chọn `Active` để hiện lên web hoặc `Draft` để ẩn tạm thời, rồi bấm **`Save Product to D1`**.
2. **Upload ảnh thật của shop:** Trong phần **Product Photos (Cloudflare R2 Storage)**, bấm **`Upload Image`** và chọn ảnh (JPG, PNG, WebP dưới 5MB) từ máy tính → bấm **`Save Product to D1`**. Ảnh sẽ lập tức thay thế khung trống `#F5F5F5` trên toàn website (ảnh đầu tiên là ảnh chính, ảnh thứ 2 sẽ tự động chạy hiệu ứng đổi ảnh khi khách rê chuột).
3. **Sửa giá USD & tồn kho từng biến thể:** Kéo xuống bảng **Variants, USD Pricing & Inventory**:
   * Đổi cột **Price ($)** (giá bán gốc USD), **Compare ($)** (giá gốc trước giảm — web tự tính nhãn `SAVE XX%`) và **Stock** (tồn kho, đặt về `0` sẽ tự đổi nút mua sang `Notify Me When Available`).
   * Bấm **`Save`** ngay trên từng dòng biến thể.
   * Để thêm biến thể mới (`Dimension`, `Curl`, `Length`), điền ở hàng dưới cùng và bấm **`+ Add Variant`**.

### Tab 3: Orders (Quản lý đơn hàng & Mã vận đơn)
* Mọi đơn khách đặt từ `/checkout` sẽ tự động lưu tại đây và trừ tồn kho tương ứng.
* Để cập nhật tiến độ giao hàng: chọn trạng thái (`Unfulfilled` → `Processing` → `Shipped` → `Delivered`), dán mã vận đơn DHL/FedEx vào ô **Tracking #**, rồi bấm **`Save Fulfillment Update`**. Khách hàng tra cứu tại `/pages/track-order` sẽ thấy trạng thái và mã vận đơn mới ngay lập tức.

### Tab 4: Reviews (Duyệt đánh giá khách hàng)
* Khi khách gửi đánh giá trên trang sản phẩm, đánh giá sẽ vào trạng thái **`pending`** (chưa hiện công khai).
* Vào tab **Reviews**, bấm **`Approve`** để hiển thị công khai trên trang sản phẩm, **`Hide`** để ẩn lại, hoặc **`Delete`** để xóa hẳn.

### Tab 5: Settings & Brand (Đổi Brand, Bật/Tắt Tính Năng, Ngưỡng Freeship & Banner)
1. **Feature Flags (8 công tắc):** Bấm để bật (`ON`) hoặc tắt (`OFF`) từng mục như Cross-Brand Bar, Welcome Popup, Loyalty Widget, Chat Widget, BNPL, Local Pickup, Training Menu, Digital Try-On.
2. **Brand Identity & Design Tokens:** Đổi trực tiếp tên thương hiệu, màu Header/Footer, màu nút mua chính, màu nhãn Sale, và độ bo góc (`0px / 4px / 8px`).
3. **Shipping Zones & Free Shipping Thresholds (USD):** Chỉnh ngưỡng Freeship ($), phí ship Standard ($) và Express ($) cho 4 khu vực (*North America, Australia & NZ, UK & Europe, Rest of World*).
4. **Homepage Hero Banner Slides:** Sửa tiêu đề, nút CTA, đường dẫn và upload ảnh Banner trang chủ trực tiếp lên R2.
5. Bấm nút **`Save All Store Settings to D1`** ở cuối trang rồi mở/F5 trang chủ để xem thay đổi ngay lập tức!
