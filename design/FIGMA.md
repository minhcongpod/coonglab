# Thiết kế CoongLab trên Figma

- **File Figma:** https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=565-3208
- **File key:** `zPMuqeH5Ps1noce052zdpf`
- **Trang:** `Lab` (node `565:3208`)
- **Design system dùng chung:** Coongno v2 (giống Coong Cafe / Coong Nợ): biến màu, spacing, radius, text style Space Grotesk, component Button, Icon button, Tab và bộ icon. Màu nhấn: vàng.

> File Figma thuộc **tài khoản Figma** của bạn, không thuộc tài khoản Claude. Đổi tài khoản Claude không làm mất file này.

## Bản mới nhất (24/12/2026): section "App hiện tại · 24/12/2026" (node `734:908`), đúng với app

| Màn hình | Node ID |
|---|---|
| 01 Trang chủ | `734:909` |
| 02 Khung của bạn · khung mẫu | `734:1719` |
| 03 Khung của bạn · sau khi tải lên | `734:1739` |
| 04 Chụp ảnh · đang chụp ảnh 2 | `734:2255` |
| 05 Chụp ảnh · đếm ngược | `734:2474` |
| 06 Chụp ảnh · chọn khung | `734:2642` |
| 07 Chụp ảnh · chưa cho phép camera | `734:3866` |
| 08 Đủ ảnh · xem cả khung | `734:4070` |
| 09 Đủ ảnh · phóng to bằng hai ngón | `734:4248` |
| 10 Xuất video, có thanh cắt | `734:4521` |
| 11 Xuất ảnh | `734:4723` |

Component đổi cùng ngày: Lab · Tool (`567:3372`) nền đặc `#1a1a1a`, đang chọn `#312701`; logo (`567:3231`) chữ LAB in hoa. Icon hẹn giờ 3 giây, 5 giây, tắt: `730:1921`.

## Bản trước (23/12/2026): "Section 3" (node `644:2243`)

| Màn hình | Node ID |
|---|---|
| 01B Trang chủ · Tường ảnh (**đã chốt**, app làm theo màn này) | `704:836` |
| 02 Trang chủ · Khung của tôi | `653:963` |
| 03C Khung của bạn · khung mẫu, tải khung lên | `663:1893` |
| 03C Khung của bạn · sau khi tải lên | `644:3354` |
| 06 Chụp ảnh | `655:1181` |
| 07 Chụp ảnh · Đang chỉnh | `655:1286` |
| 08 Chụp ảnh · Hẹn giờ đếm ngược | `655:1387` |
| 09 Chụp ảnh · Chưa cho phép camera | `655:1491` |
| 10 Xuất ảnh ("Section 4" `673:7760`) | `678:1454` |
| 10 Xuất ảnh · Đổi khung | `678:1501` |
| 10 Xuất ảnh · Thêm chữ | `678:1557` |
| 10 Xuất ảnh · Bộ lọc | `682:1359` |

Không chọn: `653:885` (lưới thẻ), `704:781` (vuốt từng khung), `704:887` (kệ theo chủ đề).

Component thêm: Lab · Frame (`651:831`), Frame card (`652:804`), Frame row (`652:833`), Photo slot (`651:837`), Camera button (`651:838`), Camera top bar (`652:834`), Camera dock (`652:884`), Shutter (`651:841`), Slider 1 chiều (`651:844`), Button nhỏ (`652:805`).

## Màn thêm ngày 24/12/2026 (cùng section `734:908`)

Cắt clip (26/12/2026): section `876:1261`, component thanh cắt `876:1926`. Điện thoại: chưa cắt `876:1933`, đang kéo `876:2152`, đã cắt `876:2374`. MacBook: chưa cắt `876:2596`, đang kéo `876:2902`.

Màn kín (27/12/2026): section `917:2184`. MacBook đủ ảnh `917:2187`. Điện thoại xoay ngang: đang chụp `917:2292`, đủ ảnh `917:2463`, kho ảnh `917:2634`, chọn khung `917:2754`. MacBook chọn khung bên phải `924:2317`, kho ảnh `924:4251`. MacBook đang chụp: `907:2340`.

Kho ảnh: 16 kho trống `755:673`, 17 ảnh bay `755:891`, 18 chọn ảnh `755:1062`, 19 đủ 10 ảnh `755:1268`, 20 Xuất ảnh `755:1480`, 21 trạng thái `755:1736`, component `754:661`. Popup đã lưu ảnh `758:827`, đã lưu clip `758:1012`. Khách quét QR `758:1213`. Khung có QR: section `747:632`. Khung Couple (đã bỏ khỏi app 25/12/2026): section `796:4977` (Trứng và bánh mì 1/2/4/6 ảnh `819:1169`, `819:1313`, `742:632`, `819:1453`; Trăng và mặt trời `819:1640`, `819:1790`, `742:3480`, `819:1939`).

## Khung ảnh New Year 2027: section "Frame có QR" (node `747:632`)

Đúng cỡ in (1200 × 1800, bản 2 ảnh 1800 × 1200). Xuất khung: ẩn lớp "Ảnh mẫu (ẩn khi xuất khung)" và lớp "QR (mẫu, app gắn mã thật)", xuất PNG 1x. Section gốc `682:1779` đã xoá trên Figma; hình khung app đang dùng là bản xuất từ section đó.

| Kiểu | 1 ảnh | 2 ảnh | 4 ảnh | 6 ảnh |
|---|---|---|---|---|
| 01 Pháo hoa nửa đêm | `747:633` | `747:683` | `747:765` | `747:838` |
| 02 Vang và champagne | `747:934` | `747:1014` | `747:1107` | `747:1196` |
| 08 Bill cuối năm | `747:1676` | `747:1808` | `747:1973` | `747:2187` |
| 11 Tranh cắt giấy | `747:3549` | `747:3637` | `747:3743` | `747:3885` |

Đã bỏ hẳn: 03 Disco party, 09 Quán bar neon, 10 Đang tải 2027 (24/12/2026); 04, 05, 06, 07 (trước đó).

## Bản cũ: Section "CoongLab · Screens" (node `569:3261`), khung 390×844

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

**Mã QR ở trang Xuất, POD CHỐT PHƯƠNG ÁN C ngày 28/12/2026 (đã viết vào app, chờ bật Cloudflare):** section `943:2157`: điện thoại `943:3028`, MacBook `943:3214`. Nút QR thay nút chia sẻ ở góc phải thanh trên. Bấm vào thì mở màn vàng `#ffcc00`: mã to, link `coonglab.web.app/export/{12 số}`, nút Mở link và Chép link (điện thoại: Chép link là nút đen; MacBook: Mở link là nút đen). MacBook chỉ che phần hình lớn. Link và file sống 24 giờ, giữ ở Cloudflare.

