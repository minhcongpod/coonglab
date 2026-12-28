// Bảng điều khiển của màn chụp ở MacBook và điện thoại xoay ngang: thu gọn để ô đang chụp phóng kín chiều cao màn hình (Figma 907:6535, POD 27/12/2026).
// Vùng nhìn (.cx-main) luôn rộng hết màn hình, bảng nằm đè lên bên trái; view() cho biết bảng đang che bao nhiêu.
// Ba kiểu: đang ghim (mặc định) · gon: đã thu gọn, nút nổi trên hình · peek: đã thu gọn nhưng đưa chuột vào cạnh trái nên bảng tạm trượt ra, rời chuột thì vào lại.
// Mở kho hoặc chọn khung cần có bảng, nên lúc đó bảng tự ra, xong thì tự vào. Đang thu gọn mà chọn khung thì bảng ra ở bên phải, cạnh nút chọn khung (phai; POD, 28/12/2026).
import { isWide } from './fit.js';

const EDGE = 24, OUT = 16;             // px, bề rộng vùng nhạy ở cạnh trái; chuột ra khỏi bảng quá chừng này thì cất bảng
const IN_MS = 90, OUT_MS = 320;
const OFF = matchMedia('(prefers-reduced-motion:reduce)').matches;
const isLand = () => document.documentElement.classList.contains('land');
let full = false; // MacBook: khách đã thu gọn; nhớ tới khi tải lại trang
// điện thoại xoay ngang chật chỗ nên lúc nào cũng thu gọn, không có tab; muốn chỉnh bộ lọc thì xoay dọc (POD, 27/12/2026)
const isFull = () => isLand() && (!isWide() || full);

export const PANEL = '<i class="cx-panel"></i>';
export const TAB_BTN = `<button class="cx-tab" data-a="gon">
  <svg class="mo" viewBox="0 0 16 130" aria-hidden="true"><path d="M13.08 21.47 0 0l.03 129.56 12.86-20.3A20 20 0 0 0 16 98.56V31.87a20 20 0 0 0-2.92-10.4Z"/><path d="m10.6 60.2-4.8 4.8 4.8 4.8"/></svg>
  <svg class="dong" viewBox="0 0 23 130" aria-hidden="true"><path d="M18.05 20.6 0 0l.04 129.56 17.74-19.47A20 20 0 0 0 23 96.62V33.78a20 20 0 0 0-4.95-13.18Z"/><path d="m9.6 60.2 4.8 4.8-4.8 4.8"/></svg></button>`;

/**
 * @param {HTMLElement} camx màn chụp
 * @param {{busy: () => boolean, picking: () => boolean, closeBusy: () => void, onMove: () => void, signal: AbortSignal}} o
 *   busy: đang mở kho hoặc chọn khung · picking: đang chọn khung · closeBusy: đóng phần đó · onMove: chỗ dành cho hình vừa đổi
 */
export function dock(camx, { busy, picking, closeBusy, onMove, signal }) {
  const panel = camx.querySelector('.cx-panel'), tab = camx.querySelector('.cx-tab'), main = camx.querySelector('.cx-main');
  const floating = camx.querySelectorAll('.cx-top, .cx-row2');
  let peek = false, wait = 0, first = true;
  const pinned = () => !isFull() || busy();

  // Bảng trượt ra hoặc vào; các nút nổi thì hiện dần
  const slide = (show) => {
    if (OFF || !isLand()) return;
    const from = panel.classList.contains('phai') ? `${panel.offsetWidth}px 0` : `${-panel.offsetWidth - panel.offsetLeft}px 0`;
    if (show) {
      [panel, ...camx.querySelectorAll('.cx-top, .cx-big, .cx-tools, .cx-pickf, .cx-khow, .cx-row2')].forEach((el) => { if (el.offsetWidth) el.animate([{ translate: from }, { translate: '0 0' }], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' }); });
      return;
    }
    panel.animate([{ translate: '0 0', visibility: 'visible' }, { translate: from, visibility: 'visible' }], { duration: 300, easing: 'cubic-bezier(.4,0,.6,1)' });
    floating.forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay: 140, fill: 'backwards' }));
  };
  // Đặt lại lớp theo trạng thái. Trả về true nếu bảng vừa hiện hoặc vừa ẩn
  function sync() {
    if (pinned()) peek = false;
    const gon = !pinned() && !peek, was = camx.classList.contains('gon');
    camx.classList.toggle('gon', gon);
    camx.classList.toggle('peek', peek);
    const phai = isFull() && picking();
    camx.classList.toggle('phai', phai);
    if (!gon) panel.classList.toggle('phai', phai); // vừa đóng thì nền bảng còn ở bên phải để trượt ra ngoài
    if (!phai && !gon) camx.style.setProperty('--pw', `${panel.offsetLeft + panel.offsetWidth}px`);
    tab.setAttribute('aria-label', !pinned() ? 'Mở bảng điều khiển' : 'Thu gọn bảng điều khiển');
    tab.setAttribute('aria-expanded', !gon);
    if (gon !== was && !first) slide(!gon);
    first = false;
  }
  const later = (fn, ms) => { if (!wait) wait = setTimeout(() => { wait = 0; if (camx.isConnected) fn(); }, ms); };
  const stay = () => { clearTimeout(wait); wait = 0; };
  const setPeek = (on) => { peek = on; sync(); };

  tab.onclick = () => {
    stay();
    if (full && !busy()) full = false;
    else { full = true; if (busy()) { closeBusy(); return; } } // đóng kho, bảng khung thì phần đó tự vẽ lại
    sync(); onMove();
  };
  // chuột chạm cạnh trái thì bảng tạm trượt ra, đi khỏi bảng thì vào lại
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || pinned() || !isWide()) return;
    const x = e.clientX / (parseFloat(document.documentElement.style.zoom) || 1);
    if (!peek) { if (x <= EDGE && !e.buttons) later(() => setPeek(true), IN_MS); else stay(); return; }
    if (x > panel.offsetWidth + OUT && !e.buttons && !document.querySelector('.scrim')) later(() => setPeek(false), OUT_MS); else stay();
  }, { signal });
  signal.addEventListener('abort', stay);
  sync();
  return {
    sync,
    // phần bị bảng che ở bên trái (l), bên phải (r), và đang phóng kín màn hình hay không
    view() {
      if (!isLand()) return { l: 0, r: 0, full: false };
      if (!pinned()) return { l: 0, r: 0, full: true };
      if (camx.classList.contains('phai')) return { l: 0, r: main.offsetLeft + main.offsetWidth - panel.offsetLeft, full: false };
      return { l: panel.offsetLeft + panel.offsetWidth - main.offsetLeft, r: 0, full: false };
    },
  };
}
