// Chuyển động, cùng kiểu với Coong Nợ (public/js/ui.js: pop, animIn): vào trang thì tiêu đề đứng yên,
// các khối bên dưới nảy lên lần lượt, mỗi khối cách nhau 45ms. Bấm nút thì nút lún xuống, thả ra thì nảy.
const OFF = matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate;
const SPRING = 'cubic-bezier(.34,1.4,.64,1)';

const pop = (el, delay) => el.animate(
  [{ opacity: 0, translate: '0 16px', scale: 0.97 }, { opacity: 1, translate: '0 0', scale: 1 }],
  { duration: 520, delay, easing: SPRING, fill: 'backwards' },
);
const shown = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth;
};
// Các khối nảy lên lần lượt. at: đã chạy được bao lâu (trang vẽ lại giữa chừng thì chạy tiếp, không giật về đầu)
export function popIn(list, first = 60, at = 0) {
  if (OFF) return;
  [...list].filter(shown).forEach((el, k) => {
    const a = pop(el, first + Math.min(k, 12) * 45);
    if (at) a.currentTime = at;
  });
}

// ----- vào trang -----
const byTop = (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top;
const BLOCKS = {
  home: (q) => [...q('.hm-321 > *'), ...q('.hm-tabs'), ...q('.hm-it').sort(byTop), ...q('.hm-bar')],
  camera: (q) => q('.cx-map, .cx-strip, .cx-vf, .cx-slider, .cx-adjrow, .cx-left, .cx-shutter, .cx-frm'),
  export: (q) => q('.xp-view, .xp-it, .xp-act > *'),
  frames: (q) => q('.fr-tabs, .fr-box, .fr-act .btn'),
};
const LAST = 60 + 12 * 45 + 520;
let seen = '', t0 = 0;
export function enterPage(view, root) {
  if (OFF) return;
  seen = view; t0 = performance.now();
  popIn(BLOCKS[view]((s) => [...root.querySelectorAll(s)]));
}
// trang vừa vẽ lại (ví dụ khung của khách đọc xong) khi hiệu ứng vào trang chưa chạy hết
export function resumePage(view, root) {
  const at = performance.now() - t0;
  if (!OFF && view === seen && at < LAST) popIn(BLOCKS[view]((s) => [...root.querySelectorAll(s)]), 60, at);
}

// ----- bấm nút: lún xuống rồi nảy -----
const PRESS = 'button, a.btn';
const WIDE = '.btn, .hm-it, .hm-tab, .cx-adj, .xp-fr, .xp-it, .cx-slot, .cx-ftabs button, .xp-fonts button, .hm-321 button';
const KEYS = ['k', 'n', 'id', 'cat', 'slot', 'c', 'f', 'a', 'tpl'];
let held = null, hold = null, wait = 0;
const letGo = () => { clearTimeout(wait); if (hold) hold.cancel(); held = hold = null; };
function spring(b) {
  const w = b.matches(WIDE);
  b.animate({ scale: w ? [0.94, 1.03, 0.99, 1] : [0.84, 1.14, 0.96, 1], offset: [0, 0.4, 0.72, 1] }, { duration: 460, easing: 'ease-out' });
  const ic = b.querySelector('.mico, svg');
  if (w && ic) ic.animate({ scale: [0.8, 1.22, 0.94, 1], offset: [0, 0.4, 0.72, 1] }, { duration: 520, easing: 'ease-out' });
}
// nút có thể vừa được vẽ lại bởi chính cú bấm: tìm nút mới thay cho nó
function current(b) {
  if (b.isConnected) return b;
  const k = KEYS.find((x) => b.dataset[x] != null);
  return k ? [...document.querySelectorAll(`button[data-${k}]`)].find((x) => x.dataset[k] === b.dataset[k] && x.classList[0] === b.classList[0]) : null;
}
export function bouncy(root) {
  if (OFF) return;
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest(PRESS);
    letGo();
    if (!b || b.disabled || b.closest('.tx-layer')) return; // tay nắm của chữ: kéo, không nảy
    held = b;
    hold = b.animate({ scale: [1, b.matches(WIDE) ? 0.94 : 0.84] }, { duration: 110, easing: 'ease-out', fill: 'forwards' });
  }, true);
  document.addEventListener('pointercancel', letGo, true); // chuyển sang cuộn
  // iPhone báo click trễ hơn lúc nhấc tay: chờ một chút rồi mới bỏ
  document.addEventListener('pointerup', () => { clearTimeout(wait); wait = setTimeout(letGo, 300); }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest(PRESS);
    if (!b || b !== held) return;
    letGo();
    const now = current(b);
    if (now && !now.disabled) spring(now);
  });
}
