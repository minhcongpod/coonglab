# Thiết kế CoongLab trên Figma

- **File Figma:** https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=565-3208
- **File key:** `zPMuqeH5Ps1noce052zdpf`
- **Trang:** `Lab` (node `565:3208`)
- **Design system dùng chung:** Coongno v2 (giống Coong Cafe / Coong Nợ): biến màu, spacing, radius, text style Space Grotesk, component Button, Icon button, Tab và bộ icon. Màu nhấn: vàng.

> File Figma thuộc **tài khoản Figma** của bạn, không thuộc tài khoản Claude. Đổi tài khoản Claude không làm mất file này.

## Section "CoongLab · Screens" (node `569:3261`), khung 390×844

| # | Màn hình | Node ID | Link |
|---|---|---|---|
| 01 | Trang chủ · Chọn nguồn ảnh | `569:3262` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=569-3262) |
| 02 | Camera · Khung ngắm template | `569:3382` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=569-3382) |
| 03 | Camera · Xem lại ảnh | `569:3437` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=569-3437) |
| 04 | Chọn template | `569:3464` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=569-3464) |
| 05 | Editor · Khung & căn ảnh | `570:3407` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=570-3407) |
| 06 | Editor · Màu (Preset) | `570:3492` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=570-3492) |
| 07 | Editor · Chỉnh (chọn thông số) | `570:3566` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=570-3566) |
| 08 | Editor · Chỉnh (kéo thanh trượt) | `570:3646` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=570-3646) |
| 09 | Editor · Cắt & xoay | `571:3602` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=571-3602) |
| 10 | Editor · Chèn chữ & nhãn | `571:3740` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=571-3740) |
| 11 | Xuất · Lưu / Chia sẻ / In | `571:3817` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=571-3817) |
| 12 | In · Đã gửi lệnh in | `571:3890` | [mở](https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=571-3890) |

## Section "CoongLab · Components" (node `567:3208`)

| Component | Node ID | Ghi chú |
|---|---|---|
| icon/lab-crop, lab-text, lab-frame, lab-mirror, lab-shutter | `567:3212`, `567:3217`, `567:3221`, `567:3226`, `567:3230` | 4 icon đầu vẽ thêm vì DS chưa có |
| icon/i-logo-lab (logo "coong lab") | `567:3231` | Hiện chỉ là chữ, nên thay logo thật |
| Lab · Editor dock (Active = Khung / Màu / Chỉnh / Cắt / Chữ) | `567:3363` | Dock 5 tab dưới đáy editor |
| Lab · Tool (Selected = No / Yes) | `567:3372` | Nút công cụ |
| Lab · Preset (Selected = No / Yes) | `567:3379` | Ô preset màu |
| Lab · Slider | `567:3380` | Thanh trượt |
| Lab · Template (Polaroid / Strip / Film 35mm / Coong Signature / Postcard) | `568:3305` | 5 khung template |
| asset/photo-cafe | `566:3209` | Ảnh mẫu quán cà phê (tạo bằng Figma AI) |

## Xuất ảnh PNG các màn hình (làm tay)

Gói này không kèm ảnh chụp màn hình vì môi trường đóng gói không tải được ảnh từ Figma. Muốn có PNG:
1. Mở file Figma, vào trang **Lab**.
2. Chọn section **CoongLab · Screens** (hoặc từng frame 01–12).
3. Ở panel bên phải, mục **Export**, bấm `+`, chọn **PNG 2x**, rồi **Export**.
4. Bỏ file PNG vào thư mục `design/screens/` của repo này nếu muốn lưu kèm.
