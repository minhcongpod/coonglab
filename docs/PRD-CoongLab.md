# TÀI LIỆU ĐẶC TẢ SẢN PHẨM (PRD)
## Dự án: CoongLab (Hệ sinh thái Coong Cafe – Coong Nợ)

---

### 1. Tổng quan Dự án
* **Tên ứng dụng:** **CoongLab**
* **Định vị thương hiệu:** Ứng dụng chỉnh sửa ảnh, ghép khung sáng tạo và xuất ảnh chất lượng cao để lưu trữ hoặc in lấy liền tại chỗ. Là mảnh ghép công nghệ – nghệ thuật nằm trong chuỗi **Coong Cafe** và **Coong Nợ**, mang hơi hướng của một "phòng thí nghiệm/xưởng tráng rửa ảnh" thu nhỏ, mộc mạc, gần gũi nhưng hiện đại.
* **Slogan gợi ý:** 
  * *Chỉnh chuẩn màu, in liền tay.*
  * *Nơi khoảnh khắc hóa thành bản in.*
* **Mục tiêu cốt lõi:** Giúp khách hàng ngồi tại quán hoặc người dùng cá nhân dễ dàng chụp/chọn ảnh, áp dụng các bộ lọc màu nghệ thuật, lồng vào các khung template độc quyền của nhà Coong, và xuất thành phẩm nhanh chóng để in lấy liền hoặc lưu giữ trên thiết bị.

---

### 2. Định hướng Giao diện & Trải nghiệm Người dùng (UI/UX)
* **Phong cách thiết kế:** Tối giản, nền tối (*Dark Mode*) lấy cảm hứng từ phòng tối tráng ảnh (*darkroom*) và các ứng dụng chỉnh sửa chuyên nghiệp (như VSCO, Lightroom).
* **Bố cục màn hình (Layout):**
  * **Khu vực trên cùng (Top Bar):** Chứa các nút điều hướng nhanh (Quay lại, Đổi template/Layout lưới, và Nút hành động chính: **Xuất / Lưu / In**).
  * **Khu vực trung tâm (Canvas):** Chiếm phần lớn diện tích màn hình để hiển thị trực quan hình ảnh và khung template đang thao tác.
  * **Khu vực dưới cùng (Bottom Dock):** Thiết kế tối ưu cho thao tác một tay (vùng chạm ngón cái). Gồm thanh chuyển đổi các nhóm công cụ chính ở sát đáy và dải tùy chọn/thanh trượt (*slider*) tinh chỉnh thông số ngay phía trên.

---

### 3. Luồng Trải nghiệm Người dùng (User Flow)

```text
[Mở CoongLab] 
      │
      ├──► 1. Chọn nguồn ảnh (Chụp trực tiếp từ Camera HOẶC Tải ảnh từ thiết bị)
      │
      ▼
[2. Ghép Template & Căn chỉnh] ──► Chọn khung có sẵn (Polaroid, Photostrip, Coong Edition...) & Kéo/Zoom/Xoay ảnh vào ô
      │
      ▼
[3. Chỉnh sửa Ảnh (Editor)] ──► Áp dụng Preset màu ──► Tinh chỉnh ánh sáng/màu sắc ──► Crop/Xoay ──► Thêm Text/Nhãn
      │
      ▼
[4. Xuất Thành phẩm (Export)] ──► Lưu file ảnh về máy / Chia sẻ mạng xã hội / Gửi lệnh in lấy liền
```

---

### 4. Chi tiết Tính năng Cốt lõi

#### 4.1. Nhập nguồn ảnh (Input)
* **Tải ảnh từ thiết bị (Upload):** Truy cập thư viện ảnh trên điện thoại/máy tính, hỗ trợ chọn 1 hoặc nhiều ảnh cùng lúc (đối với template ghép nhiều khung).
* **Chụp ảnh trực tiếp (In-app Camera):**
  * Mở camera trực tiếp ngay trong ứng dụng mà không cần thoát ra ngoài.
  * Hỗ trợ khung ngắm (*viewfinder*) hiển thị đè lớp mờ của template đang chọn để người dùng dễ căn góc chụp.
  * Trang bị các nút cơ bản: Đổi camera trước/sau, bật/tắt đèn Flash, tự động lật ngược ảnh selfie (*mirror*) để không bị ngược chữ trên bản in.
  * Cho phép xem nhanh và chọn **Chụp lại** hoặc **Dùng ảnh** để đưa thẳng vào trình chỉnh sửa.

#### 4.2. Ghép ảnh vào Template có sẵn
* **Thư viện Template phân loại theo chủ đề:**
  * *Coong Signature:* Các khung mang dấu ấn nhận diện của Coong Cafe, Coong Nợ (kèm logo, họa tiết đặc trưng).
  * *Photobooth / Strip:* Khung dọc 2, 3 hoặc 4 ô ảnh liên tiếp.
  * *Polaroid / Film:* Khung viền trắng cổ điển, khung cuộn phim 35mm.
  * *Postcard / Seasonal:* Khung thiệp chúc mừng, khung theo mùa/sự kiện đặc biệt.
* **Tương tác linh hoạt trên khung:**
  * Chạm vào từng ô ảnh để thay thế, hoán đổi vị trí giữa các ô.
  * Thao tác đa điểm (chụm/mở ngón tay để zoom, kéo để di chuyển, xoay góc) trực tiếp bên trong vùng hiển thị của từng ô template.

#### 4.3. Bộ công cụ Chỉnh sửa Ảnh toàn diện (Full Photo Editor)
Được bố trí gọn gàng trên thanh công cụ dưới đáy màn hình:
* **Tab 1: Bộ lọc màu (Presets & Filters):**
  * Các công thức màu làm sẵn mang chất riêng (tông màu phim ấm, hoài cổ, đen trắng nghệ thuật, tươi sáng...).
  * Hiển thị ảnh thu nhỏ (*thumbnail*) xem trước trực tiếp trên chính bức ảnh của người dùng, cho phép kéo thanh trượt điều chỉnh cường độ áp dụng bộ lọc.
* **Tab 2: Tinh chỉnh thông số (Adjustments):**
  * Cung cấp thanh trượt (*slider*) mượt mà cho từng thông số:
    * *Ánh sáng:* Phơi sáng (*Exposure*), Tương phản (*Contrast*), Vùng sáng (*Highlights*), Vùng tối (*Shadows*).
    * *Màu sắc & Chi tiết:* Nhiệt độ màu (*Warmth/Temp*), Độ bão hòa (*Saturation*), Độ sắc nét/rõ nét (*Clarity/Sharpen*), Hạt nhiễu phim (*Grain*).
* **Tab 3: Cắt & Bố cục (Crop & Transform):**
  * Cắt ảnh theo các tỉ lệ chuẩn phục vụ in ấn (1:1, 3:4, 4:3, 9:16, khổ 4x6, 2x6) hoặc kéo tự do.
  * Xoay góc 90 độ, xoay nghiêng căn chỉnh đường chân trời, lật ngang/dọc.
* **Tab 4: Chèn Chữ & Nhãn (Text & Caption):**
  * Thêm lời nhắn, ngày tháng check-in, tên đồ uống hoặc trích dẫn.
  * Bộ font chữ chọn lọc (font viết tay, font máy đánh chữ, font không chân hiện đại).
  * Tùy chỉnh màu chữ, màu nền nhãn, căn lề và kéo thả trực tiếp vị trí/kích thước chữ trên ảnh.

#### 4.4. Xuất ảnh, Lưu trữ & Chia sẻ (Export & Print)
* **Lưu ảnh về thiết bị (Save File):** Cho phép tải và lưu trực tiếp file ảnh thành phẩm (đã gộp đầy đủ lớp template, màu sắc và chữ) về thư viện ảnh của máy với độ phân giải cao.
* **Chia sẻ nhanh (Share):** Tích hợp trình chia sẻ mặc định của thiết bị để gửi ảnh qua tin nhắn, AirDrop hoặc đăng trực tiếp lên mạng xã hội (Facebook, Instagram, TikTok...).
* **Xuất bản in lấy liền (Print Ready):** Hỗ trợ xuất file chuẩn hệ màu/kích thước in ấn hoặc gửi trực tiếp lệnh in sang quầy/máy in ảnh lấy liền tại không gian Coong Cafe.

---

### 5. Ghi chú Triển khai & Mở rộng Tương lai
* **Tính đồng bộ hệ sinh thái:** Có thể tích hợp mã QR đặt tại các bàn của **Coong Cafe** để khách quét và truy cập nhanh vào **CoongLab** (dạng Web App hoặc Mini App), tạo trải nghiệm liền mạch từ lúc gọi đồ uống đến lúc cầm trên tay tấm ảnh kỷ niệm.
* **Mở rộng sản phẩm vật lý:** Từ nền tảng file xuất của CoongLab, có thể mở rộng thêm các dịch vụ in ấn tại quán như in sticker cá nhân, in thẻ bo góc (*photocard*), hoặc in bưu thiếp gửi tặng bạn bè.