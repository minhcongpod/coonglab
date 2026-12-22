# Coong Lab · Tài liệu bàn giao

Cập nhật: 18/12/2026.

## 1. App là gì

**Coong Lab** (https://coonglab.web.app) là web app chỉnh ảnh và ghép khung của nhà Coong (cùng hệ với Coong Cafe, Coong Nợ): chụp hoặc tải ảnh, ghép vào khung template, áp preset màu, tinh chỉnh, cắt/xoay, thêm chữ, rồi xuất ảnh JPG đúng khổ in 300dpi để lưu, chia sẻ hoặc in lấy liền. PRD và thiết kế: Project "Coong Lab" trên claude.ai, Figma file `zPMuqeH5Ps1noce052zdpf` trang **Lab** (node `565:3208`).

## 2. Hạ tầng

- **Firebase project:** `coonglab` (gói Spark miễn phí). **Hosting site:** `coonglab` → coonglab.web.app.
- Chỉ dùng Hosting + Analytics (`public/js/firebase.js`, tải sau 1,5 giây, lỗi thì bỏ qua). Không có Firestore, không lưu ảnh lên máy chủ: mọi xử lý ảnh chạy trên máy người dùng.
- Không build. Thư viện ngoài: Google Fonts (Space Grotesk, Patrick Hand, Space Mono, đều có tiếng Việt), Firebase JS SDK 10.12.2 từ gstatic.

## 3. Deploy

**Cách 1 · từ máy Mac (đang dùng):**
```sh
cd coonglab
npx firebase-tools login          # lần đầu, đăng nhập Google chủ project coonglab
npx firebase-tools deploy --only hosting
```

**Cách 2 · GitHub Actions (giống Coong Nợ):** repo có sẵn `.github/workflows/deploy.yml` (push `main` → deploy) và `preview.yml` (push `dev` → link test). Cần:
1. Tạo repo `minhcongpod/coonglab`, đẩy code lên.
2. Firebase Console → Project settings → Service accounts → Generate new private key.
3. GitHub repo → Settings → Secrets and variables → Actions → New secret `FIREBASE_SERVICE_ACCOUNT` = toàn bộ nội dung file JSON.

## 4. Bản đồ code (`public/js/`)

| File | Nội dung |
|---|---|
| `main.js` | Trạng thái `S`, điều hướng, Trang chủ, Chọn khung, Editor (5 tab Khung/Màu/Chỉnh/Cắt/Chữ), cử chỉ kéo/chụm/xoay, sheet Xuất |
| `camera.js` | Camera trong app: khung ngắm theo tỉ lệ ô đang chụp, đổi camera, flash (đèn torch nếu có, không thì nháy màn hình), lật gương selfie, xem lại Chụp lại/Dùng ảnh, chụp lần lượt từng ô |
| `templates.js` | 4 bố cục và 4 khung cơ bản (kích thước = pixel in 300dpi) |
| `custom.js` | Khung người dùng tự tải lên, lưu trong máy họ |
| `imageproc.js` | Preset màu, thông số chỉnh, xử lý pixel (LUT + bão hoà + sắc nét + hạt phim), bộ nhớ đệm ảnh đã áp màu |
| `render.js` | Vẽ thành phẩm lên canvas (dùng chung cho xem trước và xuất), `slotGeom` giữ ảnh luôn phủ kín ô khi kéo/xoay, xuất JPG |
| `beauty.js` | Làm đẹp trực tiếp trên camera: MediaPipe Face Landmarker (tải từ jsDelivr + model từ storage.googleapis.com, chỉ khi bật) tìm 478 điểm mặt; WebGL pass 1 chỉnh dáng (thon mặt, gò má, quai hàm, cằm, mũi, mắt to), pass 2–3 box blur nửa độ phân giải, pass 4 mịn + trắng da theo thuật toán GPUPixel (mean/variance + LUT `public/img/beauty/`). Xem trước 1280px, lúc chụp vẽ lại 1920px |
| `beauty-panel.js` | Bảng chỉnh làm đẹp kiểu BeautyCam (thanh trượt, dải nút, Đặt lại, giữ để so sánh), lưu thông số ở localStorage `coonglab.beauty.v1` |
| `firebase.js` | Analytics, sự kiện: `photo_upload`, `template_select`, `export_save`, `export_share` |

Thêm khung mới: thêm một phần tử vào `TEMPLATES` trong `templates.js` (`w`, `h` theo pixel 300dpi, `slots`, hàm `bg`, `fg`). Thêm preset: thêm vào `PRESETS` trong `imageproc.js`.

## 4a. Luồng 3 trang (từ 18/12/2026, bỏ màn chỉnh sửa)

1. **Trang chủ** (`renderHome`, Figma `653:885`, `653:963`): logo, nút tròn tải khung, tab Tất cả / Của tôi (chỉ khi máy có khung tự tải) / 1 / 2 / 4 / 6 ảnh, lưới thẻ chỉ có hình khung với ô ảnh xám, thẻ đang chọn viền vàng, nút **Chụp với khung này**. Chạm lại vào khung của mình đang chọn thì mở trang khung để xem to hoặc xoá.
2. **Chụp ảnh** (`camera.js`): xem mục 4b. Nút Back đưa về trang chủ, giữ ảnh đã chụp.
3. **Xuất** (`renderExport` trong `main.js`, chữ ở `words.js`; Figma `673:7760`): xem to một thứ, dải chọn 52px gồm ảnh ghép, clip hậu trường (nếu có) và từng ảnh lẻ.
   - Nút quay lại: về thẳng màn chụp để chụp lại (đang mở bảng khung/chữ thì bỏ thay đổi, đóng bảng). Nút **+**: hỏi xoá rồi về trang chủ chọn khung, chụp bộ mới. Nút **✓**: giữ thay đổi.
   - **Đổi khung**: các khung cùng số ảnh (khung có sẵn trước, khung của khách sau) và nút tải khung lên; khung tải lên khác số ảnh thì không nhận.
   - **Chữ** (`S.texts`: text, font, color, x, y, size theo tỉ lệ khung): kéo để dời, kéo góc hoặc chụm 2 ngón để đổi cỡ, chạm lại để sửa chữ, × để xoá. 6 font Google có tiếng Việt (`FONTS` trong `render.js`), 9 màu. Chữ chưa bị dời thì tự nằm ở khoảng trống dưới ảnh, đổi khung thì tự đặt lại.
   - **In** (`printFile`): hộp in của máy, giấy 10 × 15 không lề. App ghim trên iPhone mở bảng chia sẻ, chọn In. Chưa có in tại quầy.
   - **Lưu**: iPhone mở bảng chia sẻ (có Lưu hình ảnh và gửi đi), máy khác tải file. iPhone đòi thao tác chạm mới cho mở bảng này, nên tạo file lâu quá thì hiện thêm nút xác nhận (`nativeShare`).
- Ảnh ghép không áp thêm preset màu (`S.preset = 'none'`); màu và làm đẹp đã chỉnh trên camera.
- **Clip hậu trường** (`clip.js`, `mp4.js`): giữ ~2 giây trước mỗi lần chụp, ghép theo thứ tự ô thành MP4. Chi tiết ở mục "Cập nhật 22/12/2026". Ảnh chọn từ máy không có clip.
- `tools/smoke.py` và phần editor cũ (`renderEditor`, các panel) đã bỏ khỏi `main.js`; `imageproc.js`/`render.js` vẫn dùng để ghép ảnh và xuất.

- **Khung cơ bản** (`TEMPLATES` trong `templates.js`): chỉ 4 khung 1 / 2 / 4 / 6 ảnh, nền trắng, không chữ, không logo. Giấy luôn 10 × 15 cm (1200 × 1800 px; khung 2 ảnh nằm ngang 1800 × 1200). Mọi ô tỉ lệ 4:5, toạ độ nằm trong `layout(n)`: lề trên/hai bên 48px (4 mm), khe giữa các hàng 24px, khe trục giữa = 2 × lề bên để cắt đôi chia 2 người; khung 6 ảnh lề trên = dưới = 48px, hai bên 79px. Khung Giáng sinh sẽ thiết kế sau; 10 kiểu khung cũ trên 4 bố cục này (gồm Noel) còn trong git, commit `238bc76`.
- **Trang khung** (`/khung`, `renderFrames`, Figma `663:1893` và `644:3354`): chọn số ảnh, xem khung mẫu to, tải mẫu PNG/SVG, tải khung lên. Tải xong thì hiện khung đó ghép ảnh mẫu: Chụp với khung này, Chọn file khác (thay khung vừa tải), thùng rác. `custom.js`: nhận PNG/JPG/WebP tỉ lệ 2:3 hoặc 3:2 (lệch tối đa 3%), chỉ lưu trong IndexedDB của trình duyệt (`coonglab` / `frames`), không gửi lên máy chủ. Ô ảnh dò từ vùng trong suốt: khớp bố cục mẫu thì dùng toạ độ mẫu, không thì mỗi mảng trong suốt là một ô (tối đa 8). File không có vùng trong suốt: số ảnh theo tab đang chọn, đổi tab để đổi lại.
- **Ảnh mẫu** ở màn sau khi tải khung lên: `public/img/mau.jpg` (lấy từ Figma `566:3209`).
- **Khung mẫu để thiết kế**: `public/khung-mau/coonglab-{1,2,4,6}-anh.png|svg`. Đổi `layout(n)` thì phải làm lại các file này.

## 4c. Co giãn theo màn hình (`public/js/fit.js`, cùng quy tắc Coong Nợ / Coong Cafe)

- Mọi kích thước trong CSS viết theo khung Figma 390 × 844. `fit()` đặt `zoom` cho `<html>` và các biến `--z`, `--aw`, `--ah`, `--ax`, `--ay` (cỡ và vị trí `#app`).
- Điện thoại (rộng ≤ 500): zoom = rộng / 390, cao = màn hình / zoom. Máy tính bảng, máy tính (lớp `dev`): khung 390 × 844 ở giữa, zoom = min(rộng/390, cao/844), bo góc 34.
- Thêm so với hai app kia: xoay ngang (cao ≤ 500, lớp `land`) dùng lưới 2 cột; màn lùn (cao dưới 700 sau zoom, lớp `short`) bớt khoảng trống.
- `env(safe-area-inset-*)` không bị zoom nên luôn chia cho `--z` (biến `--sat`, `--sab`, `--sal`, `--sar`). Canvas dùng `canvasDpr()` để nét theo zoom. Không dùng `vh`/`dvh` trong CSS.
- Máy tính dùng chuột: kéo hoặc lăn chuột để cuộn các dải ngang.

## 4b. Màn chụp ảnh (thiết kế Figma mới nhất: section `644:2243`, các màn `655:1181`, `655:1286`, `655:1387`, `655:1491`)

- Bố cục v3 (22/12/2026): thanh trên có Back (về trang chủ, cũng là chỗ đổi khung), Flash, Đổi camera trước/sau, Hẹn giờ, Xuất. Flash bật/tắt đổi icon tia sét / tia sét gạch chéo, màu trắng; nút đổi camera luôn trắng; hẹn giờ đang bật thì vàng (Figma 673:7254). Không có logo.
  - Cột trái 52px: sơ đồ ô của khung, dưới là dải ô dọc 52×52 (ô đang chụp viền vàng, chạm để chụp lại ô đó). Mép dải mờ dần 52px ở phía còn ô bị khuất.
  - Khung 1 ảnh cũng có cột trái như các khung khác (22/12/2026, người dùng đổi lại).
  - Hàng nút dưới (Figma 652:872): nút ảnh và nút đưa về 0 cỡ 52px, nằm giữa hai bên nút chụp.
  - Thẻ bộ lọc có 3 trạng thái (Figma 567:3372): chưa chỉnh = trắng; đang chọn = chữ vàng, viền vàng, nền vàng mờ; đã chỉnh khác 0 = chữ vàng kể cả khi chọn thẻ khác.
  - Chụp không tự lưu ảnh vào máy, chỉ lưu ở màn Xuất.
  - Khung ngắm bo góc 16px, đúng tỉ lệ ô đang chụp, chiếm phần còn lại bên phải.
  - Dưới khung ngắm **luôn hiện** thanh trượt và hàng thẻ chỉnh 64×76 (cuộn ngang, thẻ đang chọn viền vàng 2px, nền vàng 16%, icon và chữ vàng; Tự động đang bật chỉ có icon và chữ vàng): Tự động, Mịn da, Sáng da, Son, Mắt, Phơi sáng, Tương phản, Bão hòa, Sắc nét, Hạt phim. Mục hai chiều có vạch ở giữa. Thẻ Vùng sáng, Vùng tối, Nhiệt độ trong Figma chỉ là minh hoạ, app không có.
  - Hàng cuối: ảnh tròn 44px (chọn ảnh từ máy cho ô), nút chụp, nút vàng **đưa mọi chỉnh về 0**.
- Máy không chạy được bộ lọc (không có WebGL) thì ẩn cả thanh trượt và thẻ chỉnh.
- Chụp xong ảnh vào ô luôn (không có bước xem lại), tự nhảy sang ô trống kế tiếp.
- Hẹn giờ: **Tắt** = chụp thủ công (bấm là chụp 1 ảnh). **3s / 5s** = chụp tự động: bấm nút 1 lần, mỗi ảnh đếm ngược 3s (5s) giữa màn hình rồi chụp, chuyển sang ô kế tiếp và đếm tiếp cho đến khi kín các ô. Bấm nút chụp lần nữa để dừng.
- Giữ ngón tay trên khung ngắm để xem ảnh gốc chưa chỉnh (như iPhone), thả tay là trở lại. Màn chụp không hiện thông báo (toast) nào.
- **Tự động** = Mịn da 30% + Sáng da 20%. Mỗi lần vào màn chụp đều bật Tự động (đi đổi khung rồi quay lại thì giữ chỉnh đang có). Bật thì chỉ icon và chữ Tự động sáng vàng; bấm lại để tắt hết; kéo tay bất kỳ thanh nào thì Tự động tắt.
- Thông số chỉ giữ trong phiên chụp (không lấy lại thông số cũ khi mở camera). Bộ nhận diện khuôn mặt (~13MB) chỉ tải khi dùng Mắt hoặc Son.
- Icon lấy từ Figma đặt ở `public/img/cam/` (shutter, bolt, timer3, timer5, timerOff, camSwitch, rotateLeft, sun, contrast, sparkle). Icon các mục còn lại vẽ riêng trong `ADJ_ICONS` của `camera.js`.
- `beauty-panel.js` (bảng chỉnh kiểu cũ) không còn được dùng.

## 5. Thiết kế

Nền đen, vàng `#fc0`, font Space Grotesk, tokens Coongno v2 (ở `:root` trong `app.css`), khung 430px giữa màn hình.

## 6. Chạy thử

```sh
node tools/serve.js          # http://localhost:8123
python3 tools/smoke.py       # chạy hết luồng bằng Chromium headless, ảnh chụp ở /home/claude/test/shots
```
Camera chỉ chạy trên https hoặc localhost.

## 7. Việc còn mở

- **In lấy liền tại quầy** (nút đang hiện "Sắp có"): cần Firestore lưu lệnh in + màn hình quầy nhận lệnh, mã in, tiến trình (Figma màn 11–12).
- Logo "lab" đang là chữ Space Grotesk, thay khi có logo thật.
- Ảnh HEIC chỉ mở được trên Safari (iPhone tự đổi sang JPG khi chọn từ thư viện).

## Cập nhật 22/12/2026: camera, flash, clip, màn Xuất

- **Flash** (`setTorch` trong `camera.js`): chỉ lóe lúc chụp: camera sau bật đèn máy 0,7 giây rồi chụp và tắt; camera trước lóe trắng màn hình 0,5 giây lúc chụp. Máy không cho web bật đèn thì nút mờ đi.
- **Đổi camera** (`openSide`): xin đích danh camera sau. Hình chỉ lật gương khi camera trước đã thật sự lên hình. Máy một camera thì giữ nguyên.
- **Quyền camera**: iPhone không nhớ quyền cho app ghim ra màn hình chính (WebKit 215884), nên tối đa còn 1 lần hỏi mỗi lần mở app. Để không hỏi thêm: `KEEP` giữ camera khi rời màn chụp, `main.js go()` không đổi địa chỉ khi `STANDALONE`.
- **Màn chưa cấp quyền** (Figma 655:1491): nút "Vào cài đặt" xin lại quyền, nếu vẫn bị chặn thì hiện 3 bước hướng dẫn. Web không tự mở được Cài đặt của máy.
- **Clip hậu trường**: `clip.js` H264Ring nén H.264 bằng WebCodecs ngay khi chụp, mỗi khung camera (30/giây) là một khung clip, 720px cạnh ngắn; `mp4.js` ghép file, không nén lại. Máy không có WebCodecs dùng cách cũ (JPEG + MediaRecorder, tối đa 20/giây).
- **Làm đẹp** chỉ vẽ khi camera có khung mới.
