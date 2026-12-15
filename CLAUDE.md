# Ghi chú cho Claude

- Không push lên `main` (sẽ tự deploy) trừ khi người dùng nói rõ "deploy". Làm việc trên nhánh `dev`.
- Đọc `docs/BAN-GIAO.md` trước khi làm.
- Trả lời chủ dự án (POD) bằng tiếng Việt. "deloy" = "deploy".
- App: `public/index.html` + `public/css/app.css` + `public/js/*.js` (ES module, không build). Chạy thử: `node tools/serve.js` rồi `python3 tools/smoke.py`.
