# CoongLab · Gói bàn giao

CoongLab là app chỉnh ảnh, ghép khung và in lấy liền tại quầy, thuộc hệ sinh thái Coong Cafe và Coong Nợ. Hiện app đang ở giai đoạn **thiết kế**: có PRD và 12 màn hình trên Figma, **chưa có mã nguồn**.

Gói này gom mọi thứ của app để bạn chuyển sang một tài khoản Claude khác và làm tiếp mà không mất ngữ cảnh.

---

## 1. Trong gói có gì

```
coonglab/
├── README.md                     ← hướng dẫn này
├── docs/
│   ├── PRD-CoongLab.md           ← tài liệu đặc tả sản phẩm (bản gốc bạn đã upload)
│   └── LICH-SU-THIET-KE.md       ← tóm tắt những gì đã làm với Claude
├── design/
│   └── FIGMA.md                  ← link Figma, node ID của 12 màn hình và các component
├── assets/
│   └── anh-tham-khao-editor.png  ← ảnh tham khảo bố cục editor (3 màn hình nền tối)
└── PROMPT-KHOI-DONG.md           ← đoạn mô tả dán vào project mới để Claude hiểu ngay
```

## 2. Cái gì chuyển được, cái gì không

| Thứ | Nằm ở đâu | Đổi tài khoản Claude thì sao |
|---|---|---|
| File thiết kế Figma | Tài khoản **Figma** của bạn | Không ảnh hưởng. Chỉ cần nối lại Figma ở tài khoản Claude mới (bước 4). |
| Repo GitHub này | Tài khoản **GitHub** `minhcongpod` | Không ảnh hưởng. Chỉ cần nối lại GitHub ở tài khoản Claude mới (bước 5). |
| PRD, ảnh tham khảo | Trong repo / file zip này | Upload lại vào project mới (bước 3). |
| Project "Coong Lab", các thread, lịch sử chat | Tài khoản Claude cũ | **Không chuyển được.** Phần quan trọng đã tóm tắt trong `docs/LICH-SU-THIET-KE.md`. |
| Artifact | Tài khoản Claude cũ | Project này **chưa có artifact nào**, nên không cần làm gì. Nếu sau này có, artifact gắn với tài khoản: phải tải HTML về rồi publish lại ở tài khoản mới. |
| Memory của Claude | Tài khoản Claude cũ | Project này đang tắt memory, không có gì để chuyển. |
| Connector (Figma, GitHub…) | Cài đặt tài khoản Claude | **Không chuyển được.** Phải kết nối lại ở tài khoản mới. |

## 3. Tạo lại project trên tài khoản Claude mới

1. Đăng nhập tài khoản Claude mới tại https://claude.ai.
2. Tạo project mới, đặt tên ví dụ **Coong Lab**.
3. Thêm repo GitHub của gói này vào project (sau khi làm bước 5), hoặc upload các file sau vào phần file của project:
   - `docs/PRD-CoongLab.md`
   - `assets/anh-tham-khao-editor.png`
   - `design/FIGMA.md`
   - `docs/LICH-SU-THIET-KE.md`
4. Mở `PROMPT-KHOI-DONG.md`, copy nội dung và dán vào phần **hướng dẫn của project** (project instructions), hoặc dán làm tin nhắn đầu tiên.

## 4. Nối lại Figma

1. Ở tài khoản Claude mới, vào **Settings → Connectors**, thêm **Figma**, đăng nhập **đúng tài khoản Figma** đang giữ file CoongLab.
2. Kiểm tra bằng cách nhờ Claude mở link: https://www.figma.com/design/zPMuqeH5Ps1noce052zdpf/?node-id=565-3208
3. Nếu bạn muốn dùng **tài khoản Figma khác**:
   - Trong Figma, bấm **Share** ở file, mời tài khoản Figma mới với quyền **can edit**, hoặc chuyển quyền sở hữu (Share → chọn người → **Transfer ownership**, hoặc chuyển file sang team của tài khoản mới).
   - Đảm bảo tài khoản mới cũng truy cập được **library Coongno v2** (DS chung với Coong Cafe / Coong Nợ). Nếu không, các component và biến màu sẽ bị ngắt liên kết.
4. Lưu ý: ảnh mẫu trong file được tạo bằng Figma AI (tốn credit Figma). Credit tính theo tài khoản Figma, không theo Claude.

## 5. Nối lại GitHub

1. Ở tài khoản Claude mới, mở https://claude.ai/connect-github và đăng nhập GitHub `minhcongpod`.
2. Cài **Claude GitHub App** cho repo này: https://github.com/apps/claude/installations/select_target (chọn repo `coonglab`, hoặc All repositories).
3. Nếu bạn dùng **tài khoản GitHub khác**: vào repo → **Settings → Collaborators** để mời tài khoản đó, hoặc **Settings → Transfer ownership** để chuyển hẳn repo.
4. Repo đang để **public** (ai có link cũng xem được). Muốn ẩn đi thì vào **Settings → General → Danger Zone → Change visibility → Private**.

## 6. Kiểm tra sau khi chuyển

- [ ] Claude ở tài khoản mới đọc được `PRD-CoongLab.md`.
- [ ] Claude mở được file Figma và thấy trang **Lab** với 12 màn hình.
- [ ] Claude thấy được repo `coonglab` trên GitHub.
- [ ] Thử nhờ: *"Đọc PRD và FIGMA.md rồi tóm tắt app CoongLab cho mình"*. Nếu trả lời đúng là đã chuyển xong.

## 7. Sau khi chuyển xong (tuỳ chọn)

- Xoá project "Coong Lab" ở tài khoản cũ nếu không dùng nữa (làm sau khi đã kiểm tra mục 6).
- Gỡ connector Figma / GitHub ở tài khoản cũ nếu không dùng tài khoản đó nữa.
