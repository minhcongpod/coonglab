// Tạo file và lưu vào máy: ảnh ghép, từng ảnh lẻ. iPhone đi qua bảng chia sẻ (Lưu hình ảnh, gửi đi, in).
import { INAPP, isIOS } from './fit.js';
import { holdToSave } from './inapp.js';
import { packed, withFull } from './photo.js';
import { drawText, ensureFonts } from './render.js';
import { sheet } from './ui.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

const canShareFile = (f) => !!(navigator.canShare && navigator.canShare({ files: [f] }));

// Mở bảng chia sẻ của máy. Nếu tạo file lâu quá, trình duyệt đòi chạm lại thì hỏi thêm một lần chạm.
async function nativeShare(data) {
  try { await navigator.share(data); return true; } catch (e) {
    if (e && e.name === 'AbortError') return false; // người dùng tự đóng
    if (e && e.name === 'NotAllowedError') {
      const v = await sheet('<div class="fr-ask"><b>File đã sẵn sàng</b><div class="fr-n"><button class="btn y" data-v="1">Mở để lưu hoặc chia sẻ</button></div></div>');
      if (!v) return false;
      try { await navigator.share(data); return true; } catch (e2) { if (e2 && e2.name === 'AbortError') return false; throw e2; }
    }
    throw e;
  }
}
// Trả về false nếu người dùng tự đóng bảng chia sẻ
export async function saveFile(file) {
  // iPhone: bảng chia sẻ có nút "Lưu hình ảnh / Lưu video" vào app Ảnh
  if ((isIOS || INAPP) && canShareFile(file)) {
    try { return await nativeShare({ files: [file] }); } catch (e) { if (!INAPP) throw e; }
  }
  if (INAPP) { await holdToSave(file); return false; } // tải file ở đây im lặng thất bại, không được báo "Đã lưu"
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return true;
}

// JPEG đủ nét của một ảnh lẻ, kèm chữ riêng của ảnh đó
export async function photoBlob({ photo, texts = [] }) {
  if (!texts.length) return packed(photo);
  await ensureFonts(texts);
  const { w, h } = photo, c = newCanvas(w, h), ctx = c.getContext('2d');
  try {
    await withFull([photo], () => ctx.drawImage(photo.hd.cv, 0, 0, w, h));
    texts.forEach((t) => drawText(ctx, t, { w, h }));
    return await toBlob(c);
  } finally { freeCanvas(c); }
}
