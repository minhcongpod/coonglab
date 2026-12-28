# Coong Lab · Tài liệu bàn giao

Cập nhật: 24/12/2026.

## 1. App là gì

**Coong Lab** (https://coonglab.web.app) là web app chỉnh ảnh và ghép khung của nhà Coong (cùng hệ với Coong Cafe, Coong Nợ): chụp hoặc tải ảnh, ghép vào khung template, chỉnh bộ lọc, rồi xuất ảnh JPG đúng khổ in 300dpi để lưu, chia sẻ hoặc in lấy liền. PRD và thiết kế: Project "Coong Lab" trên claude.ai, Figma file `zPMuqeH5Ps1noce052zdpf` trang **Lab** (node `565:3208`). Các màn đúng với app hiện tại: section `734:908`, bảng node ở `design/FIGMA.md`.

## 2. Hạ tầng

- **Firebase project:** `coonglab` (gói Spark miễn phí). **Hosting site:** `coonglab` → coonglab.web.app.
- **Storage** (cần gói Blaze, xem mục 4d): chỉ cho link xem ảnh 24 giờ. Chưa bật thì MacBook tự ẩn mã QR, nút chia sẻ báo chưa tạo được link.
- Ngoài ra chỉ dùng Hosting + Analytics (`public/js/firebase.js`, tải sau 1,5 giây, lỗi thì bỏ qua). Không có Firestore, ngoài link 24 giờ thì không lưu ảnh lên máy chủ: mọi xử lý ảnh chạy trên máy người dùng.
- Không build. Thư viện ngoài: Google Fonts (Space Grotesk), Firebase JS SDK 10.12.2 từ gstatic.

## 3. Deploy

**Cách 1 · từ máy Mac (đang dùng):**
```sh
cd coonglab
npx firebase-tools login          # lần đầu, đăng nhập Google chủ project coonglab
npx firebase-tools deploy --only hosting --project coonglab
```

**Cách 2 · GitHub Actions (giống Coong Nợ):** repo có sẵn `.github/workflows/deploy.yml` (push `main` → deploy) và `preview.yml` (push `dev` → link test). Cần:
1. Tạo repo `minhcongpod/coonglab`, đẩy code lên.
2. Firebase Console → Project settings → Service accounts → Generate new private key.
3. GitHub repo → Settings → Secrets and variables → Actions → New secret `FIREBASE_SERVICE_ACCOUNT` = toàn bộ nội dung file JSON.

## 4. Bản đồ code (`public/js/`)

Sắp lại ngày 23/12/2026: mỗi trang một file, phần dùng chung tách riêng, không còn import vòng. `main.js` chỉ khởi động app. Kiểu dữ liệu (`Photo`, `Slot`, `Word`, `Template`) ghi bằng JSDoc ở đầu `state.js`.

**Trang**

| File | Nội dung |
|---|---|
| `home.js` | Trang chủ, tường ảnh |
| `camera.js` | Màn chụp: bố cục, hẹn giờ, chụp, nối các phần bên dưới |
| `export.js` | Trang Xuất: xem, cắt clip, lưu (MacBook: in) |
| `frames.js` | Trang khung của bạn (`/khung`) |

**Nền chung**

| File | Nội dung |
|---|---|
| `state.js` | Trạng thái `S`, các ô ảnh (`putPhoto`, `firstEmpty`, `dropSet`) |
| `nav.js` | `go(trang)`. Trang tự khai báo bằng `definePage(tên, { render, leave })`; `leave` là nơi dọn stream, observer, canvas |
| `ui.js` | Icon, logo, toast, màn chờ, bảng hỏi (`sheet`) |
| `util.js` | Canvas tạm, mở ảnh, `onFrame` (gộp việc theo khung hình khi kéo) |
| `swipe.js` | Vuốt sang phải (hoặc kéo chuột) để quay lại, kiểu Coong Nợ: trang chạy theo tay 60% và mờ dần, quá 80px thì mờ hẳn, trang trước hiện dần (`dragPage`, `swapPage` trong `fx.js`). Trang khai `stays` nếu lúc đó nút back chỉ hỏi lại hoặc đóng bảng. Chỗ kéo ngang có việc khác thì thêm vào `BUSY` |
| `zoom.js` | Hai ngón để phóng ảnh (tối đa 5 lần), đã phóng thì kéo một ngón; bấm vẫn là bấm. Dùng ở màn chụp lúc xem cả khung và ở trang Xuất với ảnh ghép, ảnh lẻ (không cho clip). Vùng đang phóng có lớp `.zoomed`, `swipe.js` bỏ qua để không quay lại nhầm. `pinchValue`: hai ngón zoom camera trên màn chụp, 1 tới 3 lần, giữ nguyên giữa các ảnh, đổi camera trước/sau thì về 1. Zoom bằng cách cắt hình (`zoom` trong `view.js`), ảnh, ảnh gốc và clip cùng một vùng. Thu dưới 1 (tới 0,5) là góc rộng: `setLens` trong `camera-stream.js` bảo máy đổi sang ống kính siêu rộng, chỉ khi camera báo có (`zoom.min < 1`: camera sau iPhone 11 trở lên, iOS 17 trở lên; camera trước iPhone không có) |
| `fit.js`, `fx.js`, `firebase.js` | Co giãn màn hình; chuyển động (trang mới: thêm khối vào `BLOCKS`; hàng hiện lần lượt trái qua phải hoặc trên xuống: `LINES`, `lineIn`); Analytics |

**Camera**

| File | Nội dung |
|---|---|
| `camera-stream.js` | Mở, đổi, tạm tắt, tắt hẳn camera; đèn flash |
| `camera-board.js` | Khung thật phóng to trên màn chụp: camera nằm trong ô đang chụp, trượt sang ô kế, thu ra cả khung; viền nút chụp |
| `view.js` | Cắt hình đúng khung ngắm |
| `live.js` | Bộ lọc trên khung ngắm, mức mặc định (`DEF`) |
| `hand.js` | Nhận chữ V để bắt đầu chụp |
| `face.js`, `face-worker.js` | Tìm khuôn mặt bằng MediaPipe (tải từ jsDelivr, chỉ khi dùng Son hoặc Mắt), chạy ở luồng riêng để không khựng nút bấm và hiệu ứng. Máy cũ không chạy được luồng riêng thì tự về luồng chính. Worker phải là kiểu cũ, không phải module |
| `beauty.js` | Bộ vẽ WebGL. Thuật toán GPUPixel, LUT ở `public/img/beauty/` |
| `recorder.js` | Ghi hậu trường: giữ mấy giây gần nhất, cắt gắn vào ô khi chụp |
| `shoot.js` | Vào màn chụp, chọn ảnh từ máy |

**Ảnh, khung, xuất**

| File | Nội dung |
|---|---|
| `photo.js` | Mở file, tạo 3 cỡ ảnh, trả bộ nhớ (`freePhoto`) |
| `render.js` | Vẽ ảnh ghép, `exportBlob` (JPEG đúng cỡ in) |
| `previews.js` | Ảnh khung thu nhỏ, có nhớ lại (`mini`, `wallThumb`) |
| `templates.js`, `custom.js` | Khung có sẵn; khung khách tải lên |
| `frame-row.js` | Bảng chọn khung (`framePicker`): tab, hàng khung, nút tải khung, dùng ở màn chụp |
| `adjust.js` | Thẻ bộ lọc và thước chạm của màn chụp |
| `dock.js` | Thu gọn, mở bảng điều khiển ở màn chụp (MacBook, điện thoại xoay ngang) |
| `clip.js`, `clip-plan.js`, `clip-fx.js`, `clip-job.js`, `trim-bar.js`, `mp4.js` | Dựng, phát, cắt clip; tính nhịp; flash và đoạn kết; việc dựng ở nền; thanh cắt; ghép file MP4 |
| `save.js` | Lưu file, bảng chia sẻ của iPhone |

Quy ước:
- **Thêm file js** thì thêm dòng `modulepreload` vào `index.html` (smoke.py có kiểm).
- Canvas tạm dùng xong gọi `freeCanvas`. Listener gắn vào `document`/`window` trong một trang phải gỡ ở `leave`.
- Việc nặng khi kéo (thước chạm) đi qua `onFrame`, mỗi khung hình tối đa một lần. Kéo chỉ đổi lớp và style, không dựng lại HTML.
- Thứ tự ô (`slots`) cũng là thứ tự chụp, thứ tự ảnh lẻ và thứ tự clip: hết cột trái từ trên xuống rồi sang cột phải (24/12/2026).
- Thêm khung mới: thêm một phần tử vào `TEMPLATES` trong `templates.js` (`w`, `h` theo pixel 300dpi, `slots`, `bg`, `fg`).

## 4a. Luồng 3 trang (từ 18/12/2026, bỏ màn chỉnh sửa)

1. **Trang chủ** (`home.js`, tường ảnh, Figma `704:836`): logo, nút tròn tải khung, hàng 3 · 2 · 1 · máy ảnh (chạm ô máy ảnh là vào chụp), tab Tất cả / New Year / Của tôi (chỉ khi máy có khung tự tải) / 1 / 2 / 4 / 6 ảnh dính trên đầu khi cuộn, lưới so le 2 cột (xoay ngang 4 cột) khung có ô ảnh màu đen như nền, không dùng ảnh mẫu (từ 24/12/2026; `wallThumb`, vẽ lần lượt từng khung), khung đang chọn viền vàng và dấu tích, thanh dưới luôn hiện khung đang chọn và nút **Lên hình**. Thứ tự khung ở tường: `wallOrder`. Chạm lại vào khung của mình đang chọn thì mở trang khung để xem to hoặc xoá.
2. **Chụp ảnh** (`camera.js`): xem mục 4b. Nút Back: chưa có ảnh nào thì về thẳng trang chủ; đã có ảnh thì hỏi "Bỏ bộ ảnh này?", chọn Rời đi là xoá cả bộ (`dropSet`). Mỗi lần chụp, riêng khung ngắm tối lại một nhịp (`.cx-blink`); màn hình chỉ sáng trắng khi bật flash với camera trước.
3. **Xuất** (`export.js`; Figma `796:4893`, POD rút gọn 21:26 ngày 26/12/2026): xem to một thứ, dải chọn 52px gồm ảnh ghép, clip hậu trường (nếu có) và từng ảnh lẻ, dưới cùng là nút lưu (MacBook có thêm nút In). Đã bỏ hẳn đổi khung, thêm chữ, bộ lọc ở trang này: khung và bộ lọc chọn ở màn chụp, ảnh không giữ bản gốc chưa lọc nữa.
   - Nút quay lại: về thẳng màn chụp để chụp lại hoặc đổi khung.
   - **Lưu**: iPhone mở bảng chia sẻ (có Lưu hình ảnh và gửi đi), máy khác tải file. iPhone đòi thao tác chạm mới cho mở bảng này, nên tạo file lâu quá thì hiện thêm nút xác nhận (`nativeShare`).
   - Chụp không bao giờ được im lặng mất ảnh: `takeShot` ghi ảnh vào ô trước mọi việc khác, làm đẹp hoặc nhận diện mặt lỗi thì lấy ảnh gốc của camera, lỗi khác thì hiện thông báo. `beauty.js` tự tải lại bộ nhận diện sau 5 lỗi liên tiếp. Canvas dùng xong trả bộ nhớ ngay (iPhone có giới hạn).
   - SVG được trình duyệt nhớ đệm nên đổi hình icon thì tăng số `?v=` trong `mico` (`ui.js`).
- Ảnh ghép không áp thêm màu; màu và làm đẹp nằm sẵn trong từng ảnh.
- **Clip hậu trường** (`clip.js`, `mp4.js`), theo quy tắc POD đưa ngày 26/12/2026: chỉ ảnh chụp bằng **đếm ngược 5 giây** mới có clip (kể cả lúc chụp lại một ô). Chụp tay hoặc chọn ảnh từ máy thì không; kho không có tấm nào hẹn giờ thì trang Xuất không có mục clip. Các cảnh nối theo thứ tự chụp trong kho, mỗi cảnh là những giây ngay trước lúc bấm chụp, đúng tốc độ thật. Độ dài mỗi cảnh theo tổng số ảnh trong kho (`shotSecs` trong `clip-plan.js`): 1 đến 2 ảnh 5 giây, 3 đến 4 ảnh 3 giây, 5 đến 9 ảnh 2 giây (POD sửa 12:46); quay được ngắn hơn thì lấy phần có. Cảnh trước hoà vào cảnh sau 0,3 giây, mỗi cảnh tiến gần 12%. Mỗi lúc bấm chụp có đèn flash (`clip-fx.js`): chớp mồi nhẹ rồi chớp chính, chỗ sáng loé trước, tắt dần trong khoảng 0,4 giây; không chớp dồn quá 3 lần một giây vì dễ gây khó chịu cho người nhạy với ánh sáng nháy. Đoạn kết (`outro`): các ảnh trong khung rơi nhanh chồng lên nhau trong 0,5 giây, bay về đúng ô trong 0,5 giây kèm một chớp nhẹ, thành bản in rồi giữ 2 giây tới hết clip. Giờ của từng khung hình được xếp lại cho đều (`evenTimes`); camera chậm hơn 27 hình/giây thì trộn hai khung liền nhau. Lúc đang ghép, trang Xuất phát tạm đoạn đầu kèm phần trăm. Máy ghi luôn giữ 5 giây gần nhất (`KEEP`) vì lúc chụp chưa biết kho sẽ có mấy ảnh, và chỉ ghi trong lúc đếm.
- **Bộ lọc màn chụp** (POD chốt 21:37 ngày 26/12/2026, Figma 880:3231, cả điện thoại và MacBook): hàng 9 nút tròn 52 cách nhau 8, vuốt ngang, hai mép mờ dần 56px (đầu nào cuộn hết thì hiện rõ): Mịn da, Sáng da, Son, Mắt, Phơi sáng, Tương phản, Bão hoà, Sắc nét, Reset ở cuối. Đã bỏ Auto và Hạt phim. Mỗi lần mở camera về mức mặc định Mịn da 25, Sáng da 25, Sắc nét 100 (`DEF` trong `live.js`), bấm Reset cũng về mức này. Trên hàng nút là thước chạm (`bindRuler` trong `adjust.js`): kim đứng giữa, vuốt thước hoặc chạm vào vạch, thả tay thì trôi theo quán tính, hút nhẹ ở các vạch 0, 25, 50, 75, 100 phần trăm thước. Phơi sáng, Tương phản, Bão hoà chạy từ -100 tới 100, số 0 ở giữa. Vòng vàng quanh icon là mức đang chỉnh, số âm thì chạy ngược chiều, ở 0 thì không có vòng. Thanh trên điện thoại: icon 24, cách nhau 8, thứ tự đổi camera, flash, chữ V, hẹn giờ.
- **Giơ chữ V để chụp** (`hand.js`, 26/12/2026): nút chữ V trên thanh trên để tắt bật; mỗi lần mở app MacBook bật sẵn, điện thoại tắt sẵn, không nhớ lựa chọn cũ. Giữ chữ V 1 giây là tự đếm 5 giây rồi chụp liền cả lượt tới khi kín khung. Đủ ảnh rồi thì mỗi lần giơ chụp thêm 1 ảnh, lần lượt thay ô 1, 2, 3..., ảnh cũ vẫn ở trong kho, tới khi kho đủ 9 ảnh; lúc này không hiện dòng nhắc chụp lại (chạm vẫn được). Chữ V chỉ chạy khi bật hẹn giờ 5s: tắt hẹn giờ thì chữ V tắt theo, bấm bật chữ V thì hẹn giờ bật theo. Chỉ nhìn phần hình trong ô đang chụp, xen kẽ cả hình với từng vùng phóng to (`ZONES`) để nhận được tay ở xa; chỉ nhìn lúc chờ (đang đếm, kho đầy, mở kho, chọn khung thì nghỉ). Vừa chụp hoặc vừa bấm dừng thì phải hạ tay rồi giơ lại. Dùng MediaPipe Hand Landmarker (7,8 MB, tải từ Google, chạy ở luồng riêng cùng `face-worker.js`); không tải được thì không hiện dòng nhắc, chụp như thường. Tắt thì không tải.
- **Đủ ảnh** (26/12/2026, Figma 734:4070 và 862:1237): dưới khung có dòng "Chưa ưng? Chạm từng ô để chụp lại" (`.cx-again`, class `du` trên `.camx`), chỉ hiện khi đã đủ ảnh, không có ở khung 1 ảnh (class `mot`) và lúc bật chữ V; ẩn lúc mở kho, chọn khung, phóng to. Trang Xuất trên điện thoại: nút cách đáy trang 16.
- **Cắt clip** (`trim-bar.js`, 26/12/2026): chọn clip ở trang Xuất thì hiện thanh cắt kiểu iPhone, điện thoại nằm trên dải chọn, MacBook nằm trên nút lưu: nút phát, dải hình, hai tay nắm (xám khi chưa cắt, vàng khi đã cắt), vạch đang phát. Còn ít nhất 1 giây. Khoảng đã cắt nằm ở `job.range` (`clip-job.js`), mất khi kho đổi ảnh. Lưu thì `cutClip` (`clip.js`) cắt trên các khung đã nén, chỉ nén lại khúc lẻ dưới 1 giây ở đầu nên xong ngay, không giảm nét. Hình nhỏ trên dải lấy sẵn lúc dựng clip (`film`).
- Màn chỉnh sửa cũ (preset màu, cắt, xoay) đã bỏ hẳn khỏi mã ngày 23/12/2026 (`imageproc.js`, `beauty-panel.js` không còn).

- **Khung cơ bản** (`TEMPLATES` trong `templates.js`): 4 khung 1 / 2 / 4 / 6 ảnh, nền trắng, không chữ, không logo. Giấy luôn 10 × 15 cm (1200 × 1800 px; khung 2 ảnh nằm ngang 1800 × 1200). Mọi ô tỉ lệ 4:5, toạ độ nằm trong `layout(n)`: lề trên/hai bên 48px (4 mm), khe giữa các hàng 24px, khe trục giữa = 2 × lề bên để cắt đôi chia 2 người; khung 6 ảnh lề trên = dưới = 48px, hai bên 79px. Khung Giáng sinh sẽ thiết kế sau; 10 kiểu khung cũ trên 4 bố cục này (gồm Noel) còn trong git, commit `238bc76`.
- **Tải khung lên đang cất đi** (POD, 25/12/2026): `UPLOAD = false` trong `custom.js` ẩn nút ở trang chủ, thẻ cuối hàng khung và trang `/khung`. Đổi thành `true` là mọi thứ dưới đây chạy lại; khung khách đã lưu vẫn còn trong máy họ.
- **Trang khung** (`/khung`, `frames.js`, Figma `663:1893` và `644:3354`): chọn số ảnh, xem khung mẫu to, tải mẫu PSD/SVG, tải khung lên. Tải xong thì hiện khung đó, ô ảnh màu đen: Lên hình thôi!, Chọn file khác (thay khung vừa tải), thùng rác. `custom.js`: nhận PNG/JPG/WebP tỉ lệ 2:3 hoặc 3:2 (lệch tối đa 3%), chỉ lưu trong IndexedDB của trình duyệt (`coonglab` / `frames`), không gửi lên máy chủ. Ô ảnh dò từ vùng trong suốt: khớp bố cục mẫu thì dùng toạ độ mẫu, không thì mỗi mảng trong suốt là một ô (tối đa 8). File không có vùng trong suốt: số ảnh theo tab đang chọn, đổi tab để đổi lại.
- Ảnh mẫu (`img/mau.jpg`) đã bỏ khỏi app ngày 24/12/2026: ô chưa có ảnh để màu đen ở trang chủ và trang khung tải lên, màu xám ở khung mẫu.
- **Vùng an toàn khi in** (POD, 10:14 ngày 28/12/2026: in khổ 4 × 6 inch bị lẹm mất chữ): ở mọi khung, chữ và ô ảnh cách mép giấy ít nhất 60 px (0,5 cm); chỉ nền và hoạ tiết trang trí được tràn ra mép, không để viền trắng. Đã lùi cả 39 khung có hình và 6 khung trắng. Ô ảnh của khung New Year ghi riêng ở `ART_SLOTS`, khung một kiểu ở `ONES`, khung trắng ở `layout()`. Đổi hình khung thì tăng `?v=` ở cả `-nho.webp` và `.webp`. Thêm khung mới phải theo quy tắc này. `smoke.py` kiểm ô ảnh, chữ thì phải xem bằng mắt. Chỗ đặt mã QR (`SPOT` trong `qr.js`, đang tắt) tính theo hình cũ, bật lại thì phải đo lại.
- **Khung New Year 2027** (`ART.newyear` trong `templates.js`, 13 khung; 25/12/2026 POD bỏ thêm bản `1-6`, `2-1`, `8-1`, ghi ở `off`; Figma section `747:632`; section gốc `682:1779` đã xoá): 4 kiểu (số 1, 2, 8, 11; ngày 24/12/2026 POD bỏ hẳn 3 Disco party, 9 Quán bar neon, 10 Đang tải 2027; 4, 5, 6, 7 đã bỏ trước đó) × 1/2/4/6 ảnh, file `public/img/khung/ny-{kiểu}-{số ảnh}.webp` (đủ cỡ in, ô ảnh trong suốt, vẽ đè lên ảnh) và bản `-nho.webp` (rộng 500 px, cho danh sách khung; đổi hình thì tăng `?v=` trong `templates.js`). Mở app chỉ tải bản nhỏ (`loadArt`, ~760KB); bản đủ cỡ tải khi khung được dùng (`load`), `exportBlob` luôn chờ bản này. Sửa trên Figma thì ẩn lớp "Ảnh mẫu (ẩn khi xuất khung)", xuất PNG 1x nền trong rồi đổi sang WebP không mất nét. Khung mới đứng trước khung cơ bản, khung đầu danh sách là khung chọn sẵn (`DEFAULT_TPL`). Hết mùa: xoá `newyear` trong `CATEGORIES`, `THEMES` và `ART`.
- **Khung Couple: đã bỏ** (25/12/2026, POD). Hình vẫn còn trên Figma section `796:4977` và trong git trước ngày này.
- **Khung một kiểu** (25/12/2026, `ONES` trong `templates.js`): 12 khung POD chọn đợt đầu (đã xoá Băng cát-xét và In lệch 26/12/2026), mỗi ý tưởng một bố cục riêng, chia 3 tab Retro (5), Bưu thiếp (4), Yêu chó (3 khung ngang 1 ảnh chụp tập thể: `yc-01`, `tc-02`, `tc-03`). Mỗi dòng: mã, tab, tên, màu nền, ô ảnh, giấy ngang hay dọc. File `public/img/khung/{mã}.webp` và `{mã}-nho.webp` (rộng 500 px). Ô tròn, tim, vòm, nghiêng: ô khai báo là hình chữ nhật bao ngoài, hình khung che phần thừa. Thêm khung: thêm 2 file webp, một dòng trong `ONES`, một dòng trong `SPOT` (`qr.js`), sửa số khung trong `tools/smoke.py`.
- **14 khung chọn từ bộ 1000** (26/12/2026, cũng nằm trong `ONES`, tab ghi `'pick'`): `hd-1a`, `hd-2e`, `id-4c`, `wt-4b`, `wt-4e`, `wt-6b`, `zn-1a`, `zn-4a`, `ct-1b`, `ct-4c`, `mb-1a`, `mb-2e`, `vu-1c`, `vu-2a`. Chỉ hiện ở tab 1, 2, 4, 6 ảnh, chưa có tab chủ đề. Chữ trên khung không ghi ngày cụ thể. Muốn cho vào tab chủ đề thì đổi `'pick'` thành mã tab.
- **Khung mẫu để thiết kế** (đã xoá khỏi web 25/12/2026 cho nhẹ; lấy lại bằng `git checkout a093fa0 -- public/khung-mau` trước khi bật `UPLOAD`): `public/khung-mau/coonglab-{1,2,4,6}-anh.psd|svg` (lớp ô xám và đường cắt phải ẩn/xoá trước khi xuất PNG). Đổi `layout(n)` thì phải làm lại các file này.

## 4c. Co giãn theo màn hình (`public/js/fit.js`, cùng quy tắc Coong Nợ / Coong Cafe)

- Mọi kích thước trong CSS viết theo khung Figma 390 × 844. `fit()` đặt `zoom` cho `<html>` và các biến `--z`, `--aw`, `--ah`, `--ax`, `--ay` (cỡ và vị trí `#app`).
- Điện thoại (rộng ≤ 500): zoom = rộng / 390, cao = màn hình / zoom.
- MacBook, máy tính dùng chuột (cao > 500, rộng > 1,15 lần cao): lớp `wide` (luôn kèm `land`), kín màn hình, bảng điều khiển 440 bên trái, hình lớn bên phải (từ 25/12/2026, Figma `780:774`, section `779:767`). CSS ở cuối `app.css`. Trang chủ có `.hm-side` thay thanh đáy; màn chụp có khung xem to `.cx-big`, đủ ảnh thì có nút Xuất to `.cx-done`.
- iPad, cửa sổ hẹp (lớp `dev`): khung 390 × 844 ở giữa, zoom = min(rộng/390, cao/844), bo góc 34. POD chốt không làm bố cục riêng cho iPad (24/12/2026).
- **Camera ngoài** (24/12/2026, `camera-stream.js`): cắm webcam USB là tự chuyển sang, rút ra thì về camera của máy, nhớ lựa chọn trong `localStorage` (`lab-camera`, `lab-mirror:<tên>`). Chỉ chạy ở bố cục MacBook. Nút đổi camera mở danh sách camera và công tắc Lật gương; icon của nút và từng dòng theo loại camera (Figma `780:3404`): `webcam` cho camera của máy, `camExt` cho máy ảnh cắm ngoài; nút trên header luôn vàng. Camera ngoài xin hình 2560 × 1440. Phím cách hoặc Enter là chụp.
- Thêm so với hai app kia: xoay ngang (cao ≤ 500, lớp `land`) dùng lưới 2 cột; màn lùn (cao dưới 700 sau zoom, lớp `short`) bớt khoảng trống.
- `env(safe-area-inset-*)` không bị zoom nên luôn chia cho `--z` (biến `--sat`, `--sab`, `--sal`, `--sar`). Canvas dùng `canvasDpr()` để nét theo zoom. Không dùng `vh`/`dvh` trong CSS.
- Máy tính dùng chuột: kéo hoặc lăn chuột để cuộn các dải ngang.

## 4b. Màn chụp ảnh (thiết kế Figma mới nhất: section `644:2243`, các màn `655:1181`, `655:1286`, `655:1387`, `655:1491`)

**Bản mới từ 24/12/2026 (Figma `727:1273`), thay cho cột trái và khung ngắm cũ:**
- Khung thật của khách phóng to giữa màn hình, camera nằm ngay trong ô đang chụp (viền vàng 3,7px), hoạ tiết của khung đè lên hình. Ô rộng 83% màn hình, cách thanh trên 32px. Không còn sơ đồ khung và dải ô bên trái.
- Chụp xong: để yên 0,28 giây rồi khung trượt sang ô trống kế tiếp. Đủ ảnh: ẩn bộ lọc, thu ra cả khung (`.whole`), tạm dừng làm đẹp và ghi clip.
- Chạm vào một ảnh để phóng lại và chụp thay ảnh đó. Chạm viền khung để xem cả khung, chạm lần nữa để quay về. Đang xem cả khung mà bấm nút chụp hoặc icon ảnh thì phóng về ô gần nhất trước, bấm lần nữa mới làm (để không thay nhầm ảnh).
- `camTarget(-1)` = mở màn chụp ở chế độ xem cả khung.
- Bộ lọc Mắt chỉ có chiều to lên (0 đến 1).
- Khung ảnh tràn ra dưới thanh trên và bảng dưới, phủ đen 80% (`.cx-shade`). Chụp xong ô ảnh tối 20% một nhịp (`.cx-blink`), rồi khung trượt 0,8 giây sang ô kế tiếp.
- Hình khung nhỏ bên phải nút chụp (24/12/2026): ảnh vừa chụp hiện ngay trong ô, ô đang chụp vàng, ô trống đen; bấm để mở phần đổi khung.
- Mở và đóng bảng chọn khung (24/12/2026): bộ lọc cao `--ph` = 122px (màn thấp 106px); riêng lúc đủ ảnh thì ẩn hẳn phần này để xem khung to nhất (25/12/2026), nền bảng trượt theo (`slideEdge`); nền bảng đen 80% thêm một lớp đen dần xuống đáy; hình khung nhỏ thu lại thành nút ✓, thẻ khung hiện lần lượt từ trái qua phải như thẻ bộ lọc (`lineIn`). Hàng cuộn ngang nào cũng chừa 8px trên dưới để viền và cú nảy không bị xén.
- Các dòng dưới đây về cột trái, sơ đồ và dải ô là bản cũ.


- Bố cục v3 (22/12/2026): thanh trên có Back (về trang chủ, cũng là chỗ đổi khung), Flash, Đổi camera trước/sau, Hẹn giờ, Xuất. Flash bật/tắt đổi icon tia sét / tia sét gạch chéo, màu trắng; nút đổi camera luôn trắng; hẹn giờ đang bật thì vàng (Figma 673:7254). Không có logo.
  - Cột trái 52px: sơ đồ ô của khung (ô cách nhau 1px, ô đang chụp trắng mờ 25%), dưới là dải ô dọc 52×52 (ô đang chụp viền vàng, chạm để chụp lại ô đó). Mép dải mờ dần 52px ở phía còn ô bị khuất.
  - Khung 1 ảnh cũng có cột trái như các khung khác (22/12/2026, người dùng đổi lại).
  - Hàng nút dưới (Figma 682:1751): bên trái là kho ảnh (mục 4e), giữa nút chụp 80px, bên phải là hình khung đang dùng (cạnh dài 60px, bo góc 2, viền trắng 10% 1px, ô ảnh màu đen), chạm để mở bảng chọn khung, chạm lại để đóng.
  - Thanh trượt bộ lọc (`SLIDER`, `bindSlider` trong `adjust.js`, dùng chung màn chụp và trang Xuất) có 5 khấc 0, 25, 50, 75, 100%; kéo tới cách khấc 3,5% thì hút vào.
  - Sơ đồ khung ở bảng trái (MacBook): bấm ô nào là chụp lại ô đó (25/12/2026). Chọn lại khung bằng hình khung bên phải nút chụp (Figma 668:6663): tab theo số ảnh, hàng khung, nút tải khung lên, nút Áp dụng. Ảnh đã chụp giữ nguyên theo thứ tự ô; khung ít ô hơn thì ảnh dư ẩn đi, chọn lại khung nhiều ô thì hiện lại.
  - Thẻ bộ lọc có 3 trạng thái (Figma 567:3372): chưa chỉnh = trắng; đang chọn = chữ vàng, nền vàng mờ, không viền (23/12/2026); đã chỉnh khác 0 = chữ vàng kể cả khi chọn thẻ khác.
  - Chụp không tự lưu ảnh vào máy, chỉ lưu ở màn Xuất.
  - Khung ngắm bo góc 16px, đúng tỉ lệ ô đang chụp, chiếm phần còn lại bên phải.
  - Hàng cuối: ảnh tròn 44px (chọn ảnh từ máy cho ô), nút chụp, nút vàng **đưa mọi chỉnh về 0**.
- Máy không chạy được bộ lọc (không có WebGL) thì ẩn cả thanh trượt và thẻ chỉnh.
- Viền nút chụp (88px) đầy dần theo số ảnh đã chụp, mỗi ảnh 1/n vòng, bắt đầu từ đỉnh, theo chiều kim đồng hồ (`drawRing`).
- Chụp xong ảnh vào ô luôn (không có bước xem lại), tự nhảy sang ô trống kế tiếp.
- Hẹn giờ chỉ có 5s (mặc định) và Tắt, bấm để đổi (POD bỏ 3s ngày 26/12/2026). Đủ ảnh mà chạm vào một ô: chỉ mở camera ở ô đó, chờ khách bấm chụp hoặc giơ chữ V mới chụp (POD, 21:53 ngày 26/12/2026; trước đó tự đếm luôn), cả điện thoại và MacBook (`pick`, `again` trong `camera.js`); chạm ra ngoài ô thì về cả khung; bấm nút chụp giữa chừng thì dừng, giữ ảnh cũ. Icon hẹn giờ và flash nằm chồng sẵn (`swapIcons` trong `camera.js`), đổi trạng thái là hiện ngay và nảy nhẹ, không chớp. Icon đổi theo trạng thái được tải sẵn (`WARM` trong `ui.js`), thêm icon kiểu này thì thêm tên vào đó. **Tắt** = chụp thủ công (bấm là chụp 1 ảnh). **5s** = chụp tự động: bấm nút 1 lần, mỗi ảnh đếm ngược 5s giữa màn hình rồi chụp, chuyển sang ô kế tiếp và đếm tiếp cho đến khi kín các ô. Bấm nút chụp lần nữa để dừng.
- Giữ ngón tay trên khung ngắm để xem ảnh gốc chưa chỉnh (như iPhone), thả tay là trở lại. Màn chụp không hiện thông báo (toast) nào.
- Son và Mắt cần nhận diện khuôn mặt, khách chỉnh tới mới tải MediaPipe (13 MB); son vẽ cho mọi người trong hình (tối đa 4 mặt), chỉnh Mắt chỉ áp dụng cho một mặt. Mỗi lần vào màn chụp đều bật Tự động (đi đổi khung rồi quay lại thì giữ chỉnh đang có). Bật thì thẻ Auto có nền vàng mờ, icon và chữ vàng; bấm lại để tắt hết; kéo tay bất kỳ thanh nào thì Tự động tắt.
- Thông số chỉ giữ trong phiên chụp (không lấy lại thông số cũ khi mở camera). Bộ nhận diện khuôn mặt (~13MB) chỉ tải khi dùng Mắt hoặc Son.
- Icon lấy từ Figma đặt ở `public/img/cam/` (bolt, timer3, timer5, timerOff, camSwitch…). Icon các thẻ bộ lọc vẽ riêng trong `ICONS` của `adjust.js`. Icon hẹn giờ: Figma 730:1921 (24/12/2026).

## 4d. Mã QR và link xem ảnh 24 giờ (24/12/2026, sửa 25/12/2026)

**ĐANG TẮT** (POD chưa muốn bật gói Blaze, 25/12/2026): `SHARE = false` trong `share.js`. Nút chia sẻ, nút chép link và mã QR không hiện, app không gọi tới Storage. Muốn dùng lại: làm các bước "Bật lần đầu" bên dưới rồi đổi thành `true`.

- MacBook (`isWide()`): mở trang Xuất là bộ ảnh được tải lên ngay, vì mã QR hiện trên ảnh ghép và khách có thể quét từ màn hình. 
- Nút chia sẻ trên đầu trang Xuất (`.xp-share`, POD 25/12/2026, Figma `758:828`): điện thoại chỉ tải lên khi khách bấm nút này, chờ mọi file lên hết (`all` trong `publish`) rồi mới mở bảng chia sẻ của máy, vì khách chuyển sang app khác là iPhone ngừng tải. Trình duyệt đòi chạm lại hoặc không có bảng chia sẻ thì hiện popup Chép link, Gửi link (`sendLink`).
- `share.js`: tạo ID ngẫu nhiên, tải file `m` trước (lên được thì mới hiện mã), rồi ảnh ghép, clip, ảnh lẻ. Sửa khung, chữ, bộ lọc rồi bấm ✓ thì thành link mới; ảnh lẻ không đổi và mới tải trong 1 giờ thì dùng lại file cũ, hạn của link tính theo file cũ nhất. Không lưu lịch sử link.
- `qr.js`: tạo mã và bảng `SPOT` ghi chỗ đặt mã trên từng khung, 124 đến 155 px (1 đến 1,3 cm khi in). Thêm khung mới thì thêm một dòng vào `SPOT`; thiếu thì app tự tìm chỗ không chạm ô ảnh. Khung 2, 4, 6 ảnh in xong cắt đôi nên mã luôn nằm trọn ở nửa bên phải; khung `basic-6` không còn chỗ trống nên mã chạm nhẹ góc dưới của ảnh cuối.
- `shared.js`: trang `/x/{ID}`, chỉ xem, lưu, chia sẻ tiếp (Figma `758:1213`); hết hạn thì mời tạo bộ mới. Nút chép link nằm ở trang Xuất trên MacBook.
- `storage.rules`: không liệt kê, không sửa, không xoá; quá 24 giờ thì không đọc được. File thật do quy tắc vòng đời của bucket xoá (`age: 1`; Google quét không theo giờ cố định, có thể trễ thêm tới khoảng một ngày). Phải tắt soft delete, nếu không Google giữ bản đã xoá thêm 7 ngày. Không dùng Firestore.
- Bật lần đầu: nâng gói Blaze → Console → Storage → Get started → `npx firebase-tools deploy --only storage --config firebase.storage.json --project coonglab` → đặt CORS, vòng đời và tắt soft delete cho bucket (Cloud Shell, lệnh dưới). `storage.rules` để ở file cấu hình riêng để lệnh deploy Hosting không bị lỗi khi Storage chưa bật.

```
B=gs://coonglab.firebasestorage.app
echo '[{"origin":["*"],"method":["GET"],"responseHeader":["Content-Type"],"maxAgeSeconds":3600}]' > cors.json
echo '{"rule":[{"action":{"type":"Delete"},"condition":{"age":1}}]}' > life.json
gcloud storage buckets update $B --cors-file=cors.json --lifecycle-file=life.json --clear-soft-delete
```

## 4e. Kho ảnh (24/12/2026, Figma `755:1062`, `755:1268`)

- `S.shots` là mọi ảnh đã chụp, tối đa `MAX_SHOTS` = 9. `S.slots[i]` trỏ tới một ảnh trong kho hoặc là ô trống; một ảnh dùng được ở nhiều ô. Chụp lại một ô thì ảnh cũ vẫn ở trong kho. Chỉ `dropShot` và `dropSet` mới trả bộ nhớ ảnh.
- `tray.js`: chồng ảnh cạnh nút chụp (0 ảnh: trống, 1 ảnh: một tấm, từ 2 ảnh: xoè ra kèm số đếm, hai tấm sau mờ còn 60% và 30%), hàng ảnh vuốt ngang, ảnh bay vào kho (`flyTo` trong `fx.js`, 0,6 giây).
- Mở kho (lớp `khom`; POD chốt 09:22 ngày 27/12/2026, Figma `901:2317` điện thoại, `893:5278` MacBook): điện thoại là hàng ảnh 66 × 66 vuốt ngang, cuối hàng là ô Xoá hết, dưới là nút ✓ ghi số ảnh ("4/9") để đóng kho và nút Xoá, cao 44, thay chỗ nút chụp. MacBook có thêm hàng "Kho ảnh 4/9" và Xoá tất cả ở trên, ảnh xếp lưới 3 cột, nút ghi Xong. **Chụp tới tấm thứ 9 (`MAX_SHOTS`) thì kho tự mở** sau khi khung thu lại (`fullLater` trong `camera.js`), cuộn sẵn tới ảnh mới nhất. Chạm ô trên khung rồi chạm ảnh để đặt; số vàng là ô đang dùng ảnh. Khung lúc đủ ảnh chỉ cao tới mép trên của kho (`floor` trong `camera-board.js`) nên mở, đóng kho hay chọn ảnh thì khung đứng yên. Xoá thì xoá ảnh đang chọn, có hỏi lại; ảnh vừa đặt mà xoá luôn thì ô lấy lại ảnh trước đó. Xoá hết (popup `901:2771`) xoá hết ảnh, clip và bản lưu tạm rồi về chụp từ ô 1.
- Chọn khung ở màn chụp (lớp `pickf`; POD, 23:06 ngày 26/12/2026, Figma `904:8515`, `904:6545`): bảng khung thay cả bộ lọc và hàng nút chụp, dưới cùng là nút Áp dụng (điện thoại cao 44, MacBook 52). Chọn khung nào là đổi ngay, Áp dụng để đóng bảng. Đang đếm hoặc đang chụp thì không mở được. Lúc mở kho hoặc chọn khung, nút Xuất mờ và khoá hẳn (`drawExport`); phím cách, Enter thì như bấm nút vàng.
- **Thu gọn bảng điều khiển** (`dock.js`; POD, 10:38 ngày 27/12/2026, Figma `907:6535`; MacBook và điện thoại xoay ngang): tab ở mép bảng để thu gọn, ô chụp phóng cao kín màn hình, nút nổi trên hình nền đen 60%, tab vàng ở cạnh trái để mở lại. MacBook đưa chuột vào cạnh trái (24px) thì bảng tạm trượt ra đè lên hình (`peek`), rời chuột thì vào lại, bấm tab vàng thì ghim. Mở kho hoặc chọn khung thì bảng tự ra, xong tự vào. Xem cả khung thì nút chụp dạt sang phải cho khỏi che. Trạng thái nhớ tới khi tải lại trang. Vùng nhìn `.cx-main` luôn rộng hết màn hình, `view()` cho biết bảng che bao nhiêu bên trái.
- **Điện thoại xoay ngang** (POD, 12:00 đến 12:02 ngày 27/12/2026): luôn hiện kín màn hình, không có tab mở bảng; muốn chỉnh bộ lọc thì xoay dọc. Vẫn có kho ảnh (góc trái dưới) và chọn khung (góc phải dưới), bấm vào thì bảng 276 trượt ra (kho bên trái, khung bên phải; Figma `918:2263`, POD 11:00 ngày 28/12/2026), thiết kế như MacBook: kho là lưới 3 cột có "Kho ảnh 4/9", Xoá tất cả, Xong; khung là lưới 3 cột cuộn dọc, cách nút Áp dụng 8 (MacBook 16). Lúc này hàng nút trên (quay lại, camera, flash, V, hẹn giờ, Xuất) ẩn đi, bảng chiếm hết chiều cao, cách mép 16 (Figma `918:2263`, POD 17:50). Trang Xuất: bảng bên trái, dải chọn là lưới 4 cột.
- **Màn kín của MacBook và điện thoại xoay ngang là một giao diện** (POD, 11:00 ngày 28/12/2026): POD chỉ báo sửa trên MacBook thì sửa luôn cả điện thoại xoay ngang. Nút chụp nằm giữa cạnh phải ở cả hai, lúc đang chụp và lúc đủ ảnh.
- Chọn khung khi đang ở màn kín (MacBook thu gọn, điện thoại xoay ngang; POD, 09:43 ngày 28/12/2026): nút ở góc phải dưới, bấm thì bảng khung trượt ra từ bên phải (`phai` trong `dock.js`). MacBook để bảng ghim thì vẫn mở ngay trong bảng trái. Mở kho hay chọn khung đều ẩn hàng nút trên. Đưa chuột vào nút kho ảnh, chọn khung thì nút to lên 1,2 lần. Dòng "Chưa ưng? Chạm từng ô để chụp lại" ở màn kín nằm giữa cạnh dưới, cả hai thiết bị (POD, 12:00 ngày 27/12/2026).
- Đang mở kho hoặc chọn khung, chạm chỗ trống trên hình là đóng (POD, 12:04 ngày 27/12/2026). Ở kho thì chạm vào khung vẫn là chọn ô; ở chọn khung thì chạm vào khung cũng đóng.
- Đổi khung (màn chụp và trang Xuất): `fillFrame` tự lấy ảnh chưa dùng trong kho, theo thứ tự chụp, điền vào các ô trống. Kho không đủ thì điền hết số có, còn thiếu mới phải chụp.
- Đủ 9 ảnh (POD giảm từ 12, 26/12/2026): nút chụp mờ, bấm vào thì mở kho.
- Trang Xuất: dải chọn có mọi ảnh trong kho; clip nối hậu trường của các ảnh chụp hẹn giờ trong kho. Ảnh ghép và clip đứng yên bên trái, rồi vách ngăn, chỉ ảnh lẻ vuốt ngang và mờ thành đen khi trượt tới vách (`stripHtml`, `stripFade` trong `ui.js`; Figma `758:908`). Trang quét QR dùng chung dải này.
- Đã bỏ phần chọn ảnh có sẵn từ máy.

## 5. Thiết kế

Nền đen, vàng `#fc0`, font Space Grotesk, tokens Coongno v2 (ở `:root` trong `app.css`), khung 430px giữa màn hình.

## 6. Chạy thử

```sh
node tools/serve.js          # http://localhost:8123
python3 tools/smoke.py       # chạy hết luồng với camera giả, in đạt / HỎNG (cần playwright, pillow)
```
Camera chỉ chạy trên https hoặc localhost.

## 7. Việc còn mở

- **In lấy liền tại quầy** (chưa có nút trong app; hiện in qua bảng chia sẻ của máy): cần Firestore lưu lệnh in + màn hình quầy nhận lệnh, mã in, tiến trình (Figma màn 11–12).
- Ảnh xem trước khi chia sẻ link (OG image): Figma `696:857` (chốt 22/12/2026), xuất PNG 1x đè lên `public/og-image.png` rồi tăng `?v=` ở `og:image` trong `index.html`.
- (Đã xong 22/12/2026) Logo coong LAB: `LOGO` trong `ui.js` (Figma `682:5814`). Icon máy ảnh nền vàng: `icon-*.png`, `apple-touch-icon.png`, `favicon*`; đổi icon thì tăng số `?v=` trong `index.html` và `manifest.webmanifest`.
- Ảnh HEIC chỉ mở được trên Safari (iPhone tự đổi sang JPG khi chọn từ thư viện).

## Cập nhật 22/12/2026: camera, flash, clip, màn Xuất

- **Flash** (`setTorch` trong `camera-stream.js`): chỉ lóe lúc chụp: camera sau bật đèn máy 0,7 giây rồi chụp và tắt; camera trước lóe trắng màn hình 0,5 giây lúc chụp. Máy không cho web bật đèn thì nút mờ đi.
- **Đổi camera** (`openSide`): xin đích danh camera sau. Hình chỉ lật gương khi camera trước đã thật sự lên hình. Máy một camera thì giữ nguyên.
- **Mở camera không bị phóng to**: `settle()` che hình (`.cx-vf.wait`) tới khi cỡ hình đứng yên và đúng chiều màn hình (tối đa 1 giây), vì iPhone hay trả vài khung nằm ngang lúc mới mở.
- **Quyền camera**: iPhone không nhớ quyền cho app ghim ra màn hình chính (WebKit 215884), nên tối đa còn 1 lần hỏi mỗi lần mở app. Để không hỏi thêm: `KEEP` giữ camera khi từ màn chụp về trang chủ (riêng trang Xuất thì tắt hẳn bằng `stopCamera` theo yêu cầu, để đồng hồ iPhone hết đỏ; quay lại chụp có thể bị hỏi quyền lần nữa), `go()` trong `nav.js` không đổi địa chỉ khi `STANDALONE`.
- **Màn chưa cấp quyền** (Figma 655:1491): nút "Cấp quyền" xin lại quyền, nếu vẫn bị chặn thì hiện 3 bước hướng dẫn. Web không tự mở được Cài đặt của máy.
- **Clip hậu trường**: `recorder.js` dùng H264Ring (`clip.js`) nén H.264 bằng WebCodecs ngay khi chụp, mỗi khung camera (30/giây) là một khung clip, 720px cạnh ngắn; ở trang Xuất `makeClip` giải nén, cắt phần cuối mỗi đoạn theo `clipPlan` và nén lại ở nền (`composeFoot` làm một lần, `composeEnd` làm lại khi đổi khung/chữ/bộ lọc), `mp4.js` ghép file. Dựng lỗi thì ghép thẳng các đoạn như cũ. Máy không có WebCodecs dùng cách cũ (JPEG + MediaRecorder, 15/giây).
- **Làm đẹp** chỉ vẽ khi camera có khung mới.
- **Giảm nóng máy** (sửa 24/12/2026): khung ngắm vẽ ở cạnh dài 960 (ảnh chụp vẫn 1920); máy chưa vẽ kịp khung trước thì bỏ khung sau (`_behind`). Tìm mặt khoảng 7 lần/giây, mặt đang di chuyển thì 11, không có ai thì 2, không dùng Son và Mắt thì không tìm. Đang bật hẹn giờ thì bấm chụp mới ghi clip (trừ khung 1 ảnh: ghi sẵn vì cảnh dài gần 5 giây); chụp tay thì ghi sẵn, 60 giây không ai chạm mới ngừng. 20 giây không ai chạm thì vẽ 15 hình/giây. App ghim rời màn chụp 90 giây thì tắt hẳn camera.
- **Lúc chụp**: giữ lại đúng một khung hình (`grabFrame`), ảnh gốc, ảnh đã lọc và vị trí mặt đều lấy từ khung đó; tìm mặt quá 0,4 giây thì dùng vị trí gần nhất.

## Cập nhật 25/12/2026: sửa sau đợt rà soát trên điện thoại

- **Trong Zalo, Facebook, Instagram** (`INAPP` trong `fit.js`, `inapp.js`): trước khi vào chụp hỏi một lần "Mở bằng Safari / Chrome". Bấm Lưu mà app đó không có bảng chia sẻ thì hiện ảnh để nhấn giữ, không báo "Đã lưu"; clip thì chỉ đường mở trình duyệt thật.
- **Nút Back** (`nav.js`): rời trang chủ thì thêm một mốc lịch sử, Back chạy như nút Quay lại; đang mở bảng hỏi thì đóng bảng. App ghim trên iPhone không dùng.
- **Lưu tạm bộ ảnh** (`draft.js`, IndexedDB `coonglab-tam`): ảnh, ảnh gốc, chữ, bộ lọc, clip. Mở lại app trong 6 giờ thì hỏi làm tiếp. Xoá khi bỏ bộ ảnh hoặc chụp bộ mới. MacBook không lưu vì là máy dùng chung.
- **Bộ nhớ ảnh** (`photo.js`): không còn `photo.full`. Bản đủ nét nằm ở `photo.hd` dạng JPEG, mở bằng `withFull(photos, fn)` rồi tự cất; cỡ ở `photo.w`, `photo.h`. 10 ảnh từ khoảng 130 MB còn khoảng 75 MB (đo với camera giả 1080 × 1440).
- Rời app lúc hẹn giờ thì dừng. Vừa đủ ảnh thì bỏ qua các cú bấm chụp liền tay (`DONE_MS`). Khung chưa đủ ảnh thì không xuất được, cả điện thoại và MacBook (POD, 25/12/2026): nút Xuất mờ, bấm vào báo còn mấy ô (`emptyCount` trong `state.js`). Ở trang Xuất đổi sang khung nhiều ô hơn mà thiếu ảnh thì chưa lưu được ảnh ghép: chụp thêm hoặc đổi khung; ảnh lẻ và clip vẫn lưu được. Chữ dài tự xuống dòng (`wrap` trong `words.js`, chữ khách gõ giữ ở `src`).
- **Tab Tất cả đã bỏ** ở trang chủ và bảng chọn khung; thứ tự tab: New Year, Retro, Bưu thiếp, Yêu chó, rồi 1, 2, 4, 6 ảnh. Khung trắng nằm trong các tab 1, 2, 4, 6 ảnh.
- **MacBook, bảng bên trái** (POD chốt 25/12/2026, Figma `780:853`): màn chụp không có logo, nút Xuất nằm góc phải thanh trên như điện thoại, mờ tới khi đủ ảnh; bộ lọc 6 thẻ một hàng. Đủ ảnh thì bảng giữ nguyên, không tự mở kho; kho chỉ mở khi bấm chồng ảnh, dạng lưới 3 cột. Trang Xuất: dải chọn là lưới 3 cột trong bảng, cuộn và chọn tấm khác được cả khi đang sửa chữ hoặc bộ lọc (`swap` trong `export.js`: phần đã chỉnh ở tấm trước được giữ), mép dưới lưới mờ dần. Bảng chọn khung che hết lưới.
- **Nút Mới ở trang Xuất đã bỏ** (25/12/2026). Chụp bộ mới: quay lại màn chụp, quay lại lần nữa, chọn Rời đi. Lúc rời đi, MacBook chờ tạo xong file cho link QR (`sharesMade`) rồi mới xoá bộ ảnh. Trang quét QR cũng thay nút Mới bằng nút chia sẻ.
- **Bảng chọn khung** (25/12/2026): mọi ô ảnh trong thẻ khung màu đen, không lồng ảnh đã chụp (`mini(..., { bare: true })`). Khung nhỏ cạnh nút chụp cao 55, bo 6, bằng chồng ảnh ở bên trái.
- **Điện thoại, trang Xuất** (26/12/2026, Figma `734:4723`, `734:4521`): vùng dưới `--bar` = 152px (màn thấp 140px) gồm dải chọn và nút lưu, đứng yên khi đổi thứ đang xem. Clip thì thanh cắt cao 40 nằm trên dải chọn 16px; clip và ảnh lẻ nằm giữa khoảng trống phía trên thanh cắt, ảnh ghép 358 × 537 (`fit` trong `export.js`).
- **Tab đang chọn** của bảng khung và trang chủ: nền đặc `#434343` để khung phía sau không lộ qua chữ.
- **Bảng trái MacBook** nền trắng 8% (`--panel` #141414), ô và nút trong bảng `--tile` #272727.
- **Logo MacBook** cao 36 theo Figma (`.wide .hm-logo`, hình 168 × 30, phần còn lại là khoảng trống trong component).
- **Bấm logo** ở mọi trang là về trang chủ (`LOGO_BTN` trong `ui.js`, `toHome` trong `nav.js`). Màn chụp và trang Xuất đang có ảnh thì hỏi "Bỏ bộ ảnh này?" trước (`leave.js`).
- **Nút In** (`print.js`, chỉ MacBook, Figma `796:4963`): mở hộp thoại in của máy với tấm đang xem, khổ 4 × 6 inch, không lề, ảnh ngang thì giấy ngang. Clip thì không in được, khung còn ô trống thì hỏi như lúc lưu.
- **MacBook, khung to ở bảng trái màn chụp**: bấm ô nào là chụp lại ô đó (`drawBig` trong `camera.js`); đổi khung thì bấm hình khung nhỏ cạnh nút chụp. Điện thoại: chạm ô ngay trên khung lớn.
- **Nút Lên hình** có icon máy ảnh (`camExt`).
- **Khung ảnh ngang** (POD chốt 4:3, 25/12/2026, Figma `829:1173`): bố cục `1n` (giấy ngang, ảnh 1424 × 1068 ở giữa) và `6n` (6 ô 504 × 378, cắt đôi được) trong `layout()`. Hiện có khung trắng `basic-1n`, `basic-6n`, nằm trong tab 1 ảnh và 6 ảnh; khung có hình chưa vẽ. Ảnh dọc đổi sang ô ngang thì lấy phần lệch lên trên (`slotGeom`).
