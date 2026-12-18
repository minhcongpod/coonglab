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

## 4b. Làm đẹp trên camera

- Nút mặt cười trên thanh trên của camera mở bảng làm đẹp. Lần đầu bấm mới tải bộ nhận diện (~13MB, trình duyệt cache lại); những lần sau tự bật nếu đã lưu thông số.
- Khi đang bật, khung ngắm là canvas WebGL vẽ đè lên video; nút chụp lấy ảnh từ canvas này nên ảnh chụp giống hệt khung ngắm.
- Mịn da và trắng da chuyển từ GPUPixel (github.com/pixpark/gpupixel, Apache License 2.0, © PixPark): shader `beauty_face_unit_filter.cc` và 4 ảnh LUT `lookup_gray/origin/skin/light.png`. Giữ ghi chú nguồn này nếu sửa hoặc phát hành lại.
- Chỉnh độ mạnh tối đa ở `_shape()` và `uEyeAmt` trong `beauty.js`. Kéo mạnh quai hàm/thon mặt sẽ làm cong nhẹ nền sát mặt (giống BeautyCam).

- Bảng làm đẹp có 3 tab:
  - **Làm đẹp** (cần nhận diện mặt): Mịn da, Sáng da, Thon mặt, Gò má, Quai hàm, Cằm, Mũi, Mắt to, Son môi, Má hồng. Son môi tô theo vùng môi của MediaPipe (blend overlay + multiply như face_makeup_filter của GPUPixel), màu ở `beauty.lipColor`; má hồng là vùng tròn mềm trên gò má (soft light), màu ở `beauty.blushColor`.
  - **Hiệu ứng** (chọn 1, có thanh cường độ, không cần tải nhận diện mặt): Đen trắng, Âm bản, Phác hoạ, Hoạt hình, Hoạt hình mịn, Gạch chéo, Chạm nổi, Chấm in, Pixel, Áp phích, Cầu kính, Khúc xạ cầu, Viền sáng (Sobel), Nét vẽ (Canny), Làm mờ, Kính mờ (iOS blur), Mịn ảnh (bilateral). Shader trong `FX` của `beauty.js`.
  - **Màu**: Phơi sáng, Độ sáng, Tương phản, Bão hoà, Sắc độ, Nhiệt độ, Tông màu (white balance), Đỏ/Xanh lá/Xanh dương (RGB), Dải sáng (luminance range). Bộ lọc HSB của GPUPixel = Sắc độ + Bão hoà + Độ sáng nên không tách riêng.
  - Các filter còn lại trong GPUPixel là bước trung gian (box blur, gaussian, high pass, convolution 3x3, non-maximum suppression…) và đã nằm bên trong các hiệu ứng trên.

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
