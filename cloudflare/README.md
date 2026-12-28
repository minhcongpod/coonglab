# Tủ giữ ảnh 24 giờ (Cloudflare)

Web vẫn nằm ở Firebase Hosting. Phần này chỉ giữ ảnh và clip của link `coonglab.web.app/export/<12 số>` trong 24 giờ, dùng gói Free, không cần thẻ.

## Bật lần đầu

1. Tạo tài khoản ở https://dash.cloudflare.com, chọn gói Free.
2. Trong thư mục này:
   ```sh
   npx wrangler login
   npx wrangler kv namespace create ANH
   ```
3. Lệnh thứ hai in ra `id = "..."`. Dán mã đó vào `wrangler.toml`, thay `DAN_MA_ID_VAO_DAY`. Nếu wrangler hỏi có tự thêm vào file cấu hình không thì chọn không, để khỏi bị hai mục `ANH`.
4. `npx wrangler deploy`, lấy địa chỉ `https://coonglab-anh.<tên>.workers.dev`.
5. Dán địa chỉ vào `API` trong `public/js/share.js`, đổi `SHARE` thành `true`, rồi deploy web như thường.

## Giới hạn gói Free

1 GB, 1.000 lượt ghi một ngày (đặt lại lúc 7 giờ sáng Việt Nam), 25 MB một file. Hết mức thì không nhận ảnh mới, app không hiện mã QR, chụp, lưu và in vẫn chạy.
