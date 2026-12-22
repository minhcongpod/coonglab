// Co giãn theo màn hình, cùng quy tắc với Coong Nợ (fitZoom) và Coong Cafe (fit):
// - điện thoại (rộng ≤ 500): phóng cả giao diện theo bề ngang 390, máy dài thì cao thêm, luôn lấp kín màn hình
// - máy tính bảng, máy tính: khung 390 × 844 đặt giữa, phóng vừa cửa sổ, bo góc
// - thêm cho Coong Lab: điện thoại xoay ngang (cao ≤ 500) dùng bố cục 2 cột, lớp html.land;
//   màn hình lùn (cao dưới 700 sau khi phóng) bớt khoảng trống, lớp html.short
const FW = 390, FH = 844;
export let Z = 1;
export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const STANDALONE = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches; // mở từ màn hình chính
const COARSE = matchMedia('(pointer:coarse)').matches;

export function fit() {
  const de = document.documentElement;
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  const land = w > h && h <= 500;
  const phone = w <= 500 && !land;
  // app ghim ra màn hình chính trên iPhone: innerHeight có lúc hụt tới ~50px so với màn hình thật (xem docs Coong Nợ)
  const sa = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let full = h;
  if (sa && COARSE && phone) {
    const sh = Math.max(screen.width, screen.height);
    if (sh > h && sh - h <= 80) full = sh;
  }
  Z = land ? h / FW : phone ? w / FW : Math.min(w / FW, h / FH);
  const aw = land ? w / Z : FW;
  const ah = land ? FW : phone ? full / Z : FH;
  de.style.zoom = Z;
  const set = (k, v) => de.style.setProperty(k, v);
  set('--z', Z);
  set('--aw', aw + 'px');
  set('--ah', ah + 'px');
  // đặt khung vào đúng pixel nguyên để mép không bị lộ vạch
  set('--ax', Math.round((w - aw * Z) / 2) / Z + 'px');
  set('--ay', (land || phone ? 0 : Math.round((h - ah * Z) / 2) / Z) + 'px');
  de.classList.toggle('land', land);
  de.classList.toggle('short', !land && ah < 700);
  de.classList.toggle('dev', !land && !phone);
  // iPhone chỉ vẽ kín tới đáy khi trang cuộn được, nên trang ghim cao hơn màn hình 1px
  document.body.style.minHeight = sa ? full / Z + 1 + 'px' : '';
}
fit();
addEventListener('resize', fit);
// iPhone báo kích thước khác lúc mới mở / xoay máy / quay lại app: đo lại vài lần
const refit = () => { fit(); dispatchEvent(new Event('refit')); };
['pageshow', 'load', 'orientationchange'].forEach((t) => addEventListener(t, () => { refit(); setTimeout(refit, 300); setTimeout(refit, 1200); }));

// Độ nét canvas: tính cả mức phóng của giao diện
export const canvasDpr = () => Math.min((window.devicePixelRatio || 1) * Z, 3);

// Máy tính dùng chuột: kéo ngang hoặc lăn chuột để cuộn các dải (bộ lọc, tab, dải ảnh)
const STRIPS = '.hm-tabs, .cx-adjrow, .xp-strip, .cx-strip, .xp-frames, .xp-fonts';
let drag = null;
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button) return;
  const el = e.target.closest && e.target.closest(STRIPS);
  if (el) drag = { el, x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, moved: false };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = (e.clientX - drag.x) / Z, dy = (e.clientY - drag.y) / Z;
  if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
  if (drag.moved) { drag.el.scrollLeft = drag.l - dx; drag.el.scrollTop = drag.t - dy; }
});
addEventListener('pointerup', () => {
  if (drag && drag.moved) { // vừa kéo xong thì không tính là bấm
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', stop, { capture: true }), 50);
  }
  drag = null;
});
addEventListener('wheel', (e) => {
  const el = e.target.closest && e.target.closest(STRIPS);
  if (!el || el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  el.scrollLeft += e.deltaY;
}, { passive: true });
addEventListener('dragstart', (e) => { if (e.target.tagName === 'IMG') e.preventDefault(); });
