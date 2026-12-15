# Lịch sử thiết kế CoongLab (tóm tắt từ tài khoản Claude cũ)

## 10/12/2026 · Thiết kế màn hình trên Figma

**Đầu vào:**
- PRD: `docs/PRD-CoongLab.md`
- Trang Figma **Lab**: https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=565-3208
- Yêu cầu: dùng lại design system như Coong Cafe và Coong Nợ.
- Ảnh tham khảo bố cục editor: `assets/anh-tham-khao-editor.png` (3 màn hình nền tối: thanh trên có lưới + nút đóng, ảnh lớn ở giữa, dải preset, hàng icon chỉnh, slider có huỷ/xác nhận, dock dưới đáy với các tab khung, chỉnh, cắt, hiệu ứng).

**Kết quả:** 12 màn hình trên trang Lab, dùng DS Coongno v2.
- **Nhập ảnh (01–04):** Trang chủ (Chụp ảnh / Tải ảnh lên), Camera có lớp khung template mờ để căn góc, Flash và Mirror, Xem lại (Chụp lại / Dùng ảnh), Chọn khung theo danh mục.
- **Editor (05–10):** thanh trên (Quay lại, Đổi khung, Xuất), ảnh ở giữa, dock dưới đáy 5 tab Khung, Màu, Chỉnh, Cắt, Chữ. Có màn ghép ảnh vào ô, preset kèm thanh cường độ, chọn thông số chỉnh, kéo slider có nút huỷ/xác nhận, cắt theo tỉ lệ in (4x6, 2x6…) có thước xoay, chèn nhãn chữ.
- **Xuất (11–12):** sheet Lưu về máy / Chia sẻ / In lấy liền tại quầy có chọn số bản in, rồi màn "Đã gửi lệnh in" có mã in và các bước tiến trình.

**Dùng từ DS:** tất cả màu, spacing, radius gắn biến Coongno v2. Chữ dùng text style Space Grotesk. Nút, nút icon và Tab là instance component của Coong Nợ, icon lấy từ trang Component. Màu nhấn vàng.

**Tự thêm (section "CoongLab · Components"):** logo "coong lab", dock editor, ô preset, nút công cụ, slider, 5 khung template (Polaroid, Photostrip, Film 35mm, Coong Signature, Postcard), và 4 icon mới (cắt, chữ, khung, lật gương).

**Việc còn mở:**
- Logo "lab" hiện chỉ là chữ, cần thay logo thật.
- Chưa có mã nguồn app.
- Chưa nhận góp ý của bạn về 12 màn hình.
