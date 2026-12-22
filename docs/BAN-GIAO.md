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
| `templates.js` | Định nghĩa khung (kích thước = pixel in 300dpi), vẽ nền/viền/chữ của khung, logo `drawLogo` (chữ "coong" là vector gốc của Coong Nợ + chữ "lab" vàng) |
| `imageproc.js` | Preset màu, thông số chỉnh, xử lý pixel (LUT + bão hoà + sắc nét + hạt phim), bộ nhớ đệm ảnh đã áp màu |
| `render.js` | Vẽ thành phẩm lên canvas (dùng chung cho xem trước và xuất), `slotGeom` giữ ảnh luôn phủ kín ô khi kéo/xoay, xuất JPG |
| `beauty.js` | Làm đẹp trực tiếp trên camera: MediaPipe Face Landmarker (tải từ jsDelivr + model từ storage.googleapis.com, chỉ khi bật) tìm 478 điểm mặt; WebGL pass 1 chỉnh dáng (thon mặt, gò má, quai hàm, cằm, mũi, mắt to), pass 2–3 box blur nửa độ phân giải, pass 4 mịn + trắng da theo thuật toán GPUPixel (mean/variance + LUT `public/img/beauty/`). Xem trước 1280px, lúc chụp vẽ lại 1920px |
| `beauty-panel.js` | Bảng chỉnh làm đẹp kiểu BeautyCam (thanh trượt, dải nút, Đặt lại, giữ để so sánh), lưu thông số ở localStorage `coonglab.beauty.v1` |
| `firebase.js` | Analytics, sự kiện: `photo_upload`, `template_select`, `export_save`, `export_share` |

Thêm khung mới: thêm một phần tử vào `TEMPLATES` trong `templates.js` (`w`, `h` theo pixel 300dpi, `slots`, hàm `bg`, `fg`). Thêm preset: thêm vào `PRESETS` trong `imageproc.js`.

## 4a. Luồng 3 trang (từ 18/12/2026, bỏ màn chỉnh sửa)

1. **Trang chủ** (`renderHome` trong `main.js`, thiết kế Figma `644:1968`): logo, tab lọc **Tất cả / Giáng sinh / Cơ bản** (Cơ bản = mọi khung không phải mùa lễ, xem `inCategory` trong `templates.js`), lưới thẻ khung (chạm để chọn, thẻ đang chọn viền vàng + dấu tích), nút **Dùng khung này** mở màn chụp. Không còn nút Ghép ảnh riêng: chọn ảnh có sẵn bằng ảnh tròn ở màn chụp.
2. **Chụp ảnh** (`camera.js`): xem mục 4b. Nút Back (bên trái logo), logo và nút khung (Polaroid trắng) đều đưa về trang chủ, giữ ảnh đã chụp.
3. **Xuất** (`renderExport` trong `main.js`): ảnh ghép (chạm vào ô để quay lại chụp ô đó), Lưu ảnh / Chia sẻ, **Clip hậu trường** (xem trước, Lưu clip / Chia sẻ clip), In lấy liền (sắp có), Chụp bộ mới (xoá ảnh, mở camera).
- Ảnh ghép không áp thêm preset màu (`S.preset = 'none'`); màu và làm đẹp đã chỉnh trên camera.
- **Clip hậu trường** (`clip.js`): khi camera mở, cứ 1/12 giây giữ một khung hình 640px của khung ngắm (đã làm đẹp, đúng vùng cắt) trong bộ nhớ, chỉ giữ ~2 giây gần nhất. Mỗi lần chụp, 2 giây đó được nén JPEG và gắn vào ô (`S.slots[i].clip`). Ở trang Xuất, các đoạn ghép theo thứ tự ô; Lưu/Chia sẻ thì quay lại thành video bằng MediaRecorder (MP4 H.264 trên Safari/Chrome mới, WebM nếu không có MP4), mất đúng bằng độ dài clip (4 ảnh ≈ 8 giây). Ảnh chọn từ máy không có clip.
- `tools/smoke.py` và phần editor cũ (`renderEditor`, các panel) đã bỏ khỏi `main.js`; `imageproc.js`/`render.js` vẫn dùng để ghép ảnh và xuất.

- **Khung Giáng sinh** (`XMAS` trong `templates.js`, cat `xmas`): Noel đỏ (1 ảnh 4x6), Noel thông (4 ảnh 4x6, nền xanh thông), Photostrip Noel (3 ảnh 2x6), Polaroid tuyết (1 ảnh). Hoa tuyết vẽ bằng code, vị trí cố định theo seed, tránh ô ảnh; chữ dùng font Patrick Hand. Hết mùa lễ thì xoá `...XMAS` khỏi `TEMPLATES` (và tab Giáng sinh trong `CATEGORIES`).
- **Khung tối giản** (`minimalFrame` trong `templates.js`, mục lọc "Tối giản"): nền trắng hoặc đen, không chữ; 2 / 4 / 6 / 8 ảnh xếp 2 cột (khổ 4x6 dọc; riêng 2 ảnh là 6x4 ngang). Lề trái = trên = phải = 48px, lề dưới 192px, khe giữa các ảnh 24px cùng màu nền; khe trục giữa 96px để cắt đôi chia 2 người (mỗi nửa còn lề 48px hai bên). Thứ tự ô: trái → phải, trên → dưới.

## 4b. Màn chụp ảnh (thiết kế Figma mới nhất: section node `644:1900`)

- Bố cục v2 (22/12/2026): thanh trên chỉ có Back + logo và nút Xuất. Khung ngắm bo góc 16px, đúng tỉ lệ ô đang chụp, nằm giữa 2 cột 40px:
  - Cột trái (trên xuống): Đổi khung (về trang chủ), Flash, Đổi camera trước/sau (icon máy ảnh), Hẹn giờ; dưới cùng là nút vàng **đưa mọi chỉnh về 0**.
  - Cột phải: sơ đồ ô của khung, dưới là dải ô dọc 40×40 (ô đang chụp viền vàng, chạm để chụp lại ô đó).
  - Hàng dưới: ảnh tròn 44px (chọn ảnh từ máy cho ô), nút chụp, nút Chỉnh (khi mở dải chỉnh thì thành mũi tên thu gọn màu vàng). Dải chỉnh hiện giữa khung ngắm và hàng nút.
- Icon mới từ Figma: `img/cam/camSwitch.svg`, `resetFlip.svg`, `sliders24.svg`, `collapseY.svg`.
- Mô tả bên dưới là bản trước (section `627:2392`); logic chụp, hẹn giờ, làm đẹp, clip giữ nguyên.

### Bản trước

- `camera.js` dựng theo thiết kế: thanh trên (logo về trang chủ, hẹn giờ tắt → 3s → 5s, đổi camera trước/sau, flash, **Xuất** sang trang Xuất; nút đang bật chỉ đổi icon sang vàng), khung ngắm tràn màn hình (phần ngoài tỉ lệ ô được tối đi, ảnh chụp cắt đúng vùng sáng), sơ đồ ô của khung ở góc trên trái.
- Thanh dưới 2 trạng thái:
  - **Ô ảnh**: nút đổi khung (Polaroid trắng) → trang chủ để chọn khung; dải ô (ô đang chụp viền vàng, chạm ô để chụp lại ô đó); ảnh tròn bên trái = chọn ảnh từ máy cho ô đang chọn (ở lại camera); nút chụp; nút chỉnh (sliders).
  - **Chỉnh**: dải Tự động, Mịn da, Sáng da, Son, Mắt, Phơi sáng, Tương phản, Bão hòa, Sắc nét, Hạt phim; vòng tròn quanh icon thể hiện mức chỉnh (âm thì ngược chiều); thanh trượt nằm trên khung ngắm (hai chiều có vạch giữa với các mục âm/dương). Nút trái = Đặt lại (Mịn da 30%), nút phải = thu gọn.
- Chụp xong ảnh vào ô luôn (không có bước xem lại), tự nhảy sang ô trống kế tiếp.
- Hẹn giờ: **Tắt** = chụp thủ công (bấm là chụp 1 ảnh). **3s / 5s** = chụp tự động: bấm nút 1 lần, mỗi ảnh đếm ngược 3s (5s) giữa màn hình rồi chụp, chuyển sang ô kế tiếp và đếm tiếp cho đến khi kín các ô. Bấm nút chụp lần nữa để dừng.
- Giữ ngón tay trên khung ngắm để xem ảnh gốc chưa chỉnh (như iPhone), thả tay là trở lại. Màn chụp không hiện thông báo (toast) nào.
- **Tự động** = Mịn da 30% + Sáng da 20%. Mỗi lần vào màn chụp đều bật Tự động (đi đổi khung rồi quay lại thì giữ chỉnh đang có). Bật thì chỉ icon và chữ Tự động sáng vàng; bấm lại để tắt hết; kéo tay bất kỳ thanh nào thì Tự động tắt. Nút Đặt lại = về Tự động.
- Thông số chỉ giữ trong phiên chụp (không lấy lại thông số cũ khi mở camera). Bộ nhận diện khuôn mặt (~13MB) chỉ tải khi dùng Mắt hoặc Son.
- Icon thiết kế lấy từ Figma đặt ở `public/img/cam/` (shutter, sliders, bolt, flip, reset, collapse, polaroid, timer3, timer5, timerOff). Icon 10 mục chỉnh vẽ riêng trong `ADJ_ICONS` của `camera.js` (nét 1.5px, 24px).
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
