// App mở từ Zalo, Facebook, Instagram...: nhắc mở bằng trình duyệt thật trước khi chụp, và có cách lưu ảnh khi khách vẫn ở lại.
import { INAPP, isIOS } from './fit.js';
import { sheet, toast } from './ui.js';

const REAL = isIOS ? 'Safari' : 'Chrome';
const openBtn = `<button class="btn y" data-v="open">${isIOS ? 'Chép link' : 'Mở Chrome'}</button>`;
// iPhone không cho trang web tự mở Safari nên chỉ chép link; Android mở thẳng Chrome được
async function openReal() {
  if (!isIOS) { location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`; return; }
  try { await navigator.clipboard.writeText(location.href); toast('Đã chép link, mở Safari rồi dán vào'); } catch (e) { toast(`Mở Safari, gõ ${location.host}`); }
}

let asked = false;
/** Hỏi một lần trước khi vào chụp. Trả về true nếu khách chọn mở trình duyệt khác */
export async function askReal() {
  if (!INAPP || asked) return false;
  const v = await sheet(`<div class="fr-ask"><b>Mở bằng ${REAL} nhé</b><p>Trình duyệt trong app này có thể không lưu được ảnh và clip.</p><div class="fr-n"><button class="btn" data-v="stay">Vẫn chụp ở đây</button>${openBtn}</div></div>`, true);
  if (v === 'stay') asked = true;
  if (v === 'open') await openReal();
  return v !== 'stay';
}

const dataUrl = (file) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(file); });
/** Không tải được file: ảnh thì hiện ra để nhấn giữ và lưu, clip thì chỉ đường */
export async function holdToSave(file) {
  const photo = file.type.startsWith('image/');
  const v = await sheet(photo
    ? `<div class="fr-ask"><b>Nhấn giữ vào ảnh để lưu</b><img class="hold" src="${await dataUrl(file)}" alt="Ảnh của bạn"><p>Chọn "Lưu ảnh" trong bảng hiện ra.</p><div class="fr-n"><button class="btn" data-v="">Xong</button></div></div>`
    : `<div class="fr-ask"><b>Chưa lưu được clip ở đây</b><p>Trình duyệt trong app này không cho tải clip. Lần sau mở bằng ${REAL} rồi chụp để lưu được clip.</p><div class="fr-n"><button class="btn" data-v="">Đóng</button>${openBtn}</div></div>`, true);
  if (v === 'open') await openReal();
}
