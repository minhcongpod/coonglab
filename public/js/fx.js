// Chuyển động, cùng kiểu với Coong Nợ (public/js/ui.js: pop, animIn): vào trang thì tiêu đề đứng yên,
// các khối bên dưới nảy lên lần lượt, mỗi khối cách nhau 45ms. Bấm nút thì nút lún xuống, thả ra thì nảy.
const OFF = matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate;
const SPRING = 'cubic-bezier(.34,1.4,.64,1)';
const SMOOTH = 'cubic-bezier(.22,1,.36,1)';

const pop = (el, delay, from = '0 16px') => el.animate(
  [{ opacity: 0, translate: from, scale: 0.97 }, { opacity: 1, translate: '0 0', scale: 1 }],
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

// Một hàng cùng loại hiện ra lần lượt theo đúng thứ tự đọc.
// 'x': từ trái qua phải (thẻ bộ lọc). 'y': từ trên xuống dưới
const FROM = { x: '-20px 0', y: '0 -16px' }, STEP = 80;
export function lineIn(list, dir, first = 60, at = 0) {
  if (OFF) return;
  [...list].filter(shown).forEach((el, k) => {
    const a = pop(el, first + Math.min(k, 12) * STEP, FROM[dir]);
    if (at) a.currentTime = at;
  });
}

// el bay cong từ chỗ của from vào giữa nút to, nhỏ dần và nghiêng nhẹ. Đo theo tỉ lệ của layer vì app bị phóng bằng zoom
export async function flyTo(el, from, to, layer) {
  if (OFF) return;
  const L = layer.getBoundingClientRect(), k = L.width / layer.offsetWidth;
  const box = (n) => { const r = n.getBoundingClientRect(); return { x: (r.left + r.width / 2 - L.left) / k, y: (r.top + r.height / 2 - L.top) / k, w: r.width / k, h: r.height / k }; };
  const a = box(from), b = box(to), end = 55 / a.h, mid = { x: a.x + (b.x - a.x) * 0.15, y: a.y + (b.y - a.y) * 0.75 };
  el.style.cssText = `width:${a.w}px;height:${a.h}px;left:${a.x - a.w / 2}px;top:${a.y - a.h / 2}px`;
  layer.appendChild(el);
  const steps = [...Array(13)].map((_, i) => {
    const p = i / 12, q = 1 - p, x = q * q * a.x + 2 * q * p * mid.x + p * p * b.x, y = q * q * a.y + 2 * q * p * mid.y + p * p * b.y;
    return { transform: `translate(${x - a.x}px,${y - a.y}px) rotate(${-12 * Math.sin(p * Math.PI)}deg) scale(${1 + (end - 1) * (1 - q * q)})`, borderRadius: `${6 / (1 + (end - 1) * (1 - q * q))}px` };
  });
  await el.animate(steps, { duration: 600, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' }).finished.catch(() => {});
  el.remove();
}

// Phần nền dưới (lớp ::after của el) vừa đổi chỗ dy px: trượt từ chỗ cũ sang chỗ mới, cùng nhịp với .cx-board
export function slideEdge(el, dy) {
  if (OFF || !dy) return;
  el.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 560, easing: SMOOTH, pseudoElement: '::after' });
}

// Bảng chỉnh ở trang Xuất: trượt từ dưới lên khi mở, trượt xuống khi đóng. Trả về hàm kết thúc ngay. done: chạy một lần khi xong
export function slideSheet(els, dy, out, done = () => {}) {
  let over = false;
  const run = OFF ? [] : els.map((el) => el.animate([{ translate: `0 ${out ? 0 : dy}px` }, { translate: `0 ${out ? dy : 0}px` }], { duration: out ? 300 : 380, easing: out ? 'cubic-bezier(.4,0,.6,1)' : SMOOTH, fill: 'both' }));
  const end = () => { if (over) return; over = true; done(); run.forEach((a) => a.cancel()); };
  if (run.length) run[0].finished.then(end, () => {}); else end();
  return end;
}

// ----- vào trang -----
const byTop = (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top;
const BLOCKS = {
  home: (q) => [...q('.hm-321 > *'), ...q('.hm-tabs'), ...q('.hm-it').sort(byTop), ...q('.hm-bar')],
  camera: (q) => q('.cx-main, .cx-slider, .cx-left, .cx-shutter, .cx-frm'),
  export: (q) => q('.xp-view, .xp-it, .xp-act button'),
  shared: (q) => q('.busy, .sh-msg > *'),
  frames: (q) => q('.fr-tabs, .fr-box, .fr-act .btn'),
};
// các hàng hiện lần lượt, chạy song song với các khối ở trên
const LINES = { camera: [['.cx-adj', 'x']] };
const LAST = 60 + 12 * STEP + 520;
function run(view, root, at) {
  popIn(BLOCKS[view]((s) => [...root.querySelectorAll(s)]), 60, at);
  (LINES[view] || []).forEach(([s, dir]) => lineIn(root.querySelectorAll(s), dir, 120, at));
}
let seen = '', t0 = 0;
export function enterPage(view, root) {
  if (OFF) return;
  seen = view; t0 = performance.now();
  run(view, root, 0);
}
// trang vừa vẽ lại (ví dụ khung của khách đọc xong) khi hiệu ứng vào trang chưa chạy hết
export function resumePage(view, root) {
  const at = performance.now() - t0;
  if (!OFF && view === seen && at < LAST) run(view, root, at);
}

// ----- vuốt quay lại (cùng kiểu Coong Nợ): trang chạy theo tay và mờ dần -----
export function dragPage(page, dx) {
  page.style.transform = `translateX(${dx * 0.6}px)`;
  page.style.opacity = 1 - Math.min(dx / 380, 0.6);
}
const rest = (page) => { const from = { transform: page.style.transform, opacity: page.style.opacity }; page.style.transform = page.style.opacity = ''; return from; };
// thả tay giữa chừng, hoặc trang còn ở lại: về chỗ cũ
export function dropPage(page) {
  const from = rest(page);
  if (!OFF) page.animate([from, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
}
// Trang này mờ hẳn đi, rồi change() đổi sang trang trước, trang đó hiện dần lên
export async function swapPage(page, root, change) {
  const from = rest(page);
  if (OFF) { change(); return; }
  page.style.pointerEvents = 'none';
  const x = parseFloat(from.transform.slice(11)) || 0;
  const out = page.animate([from, { transform: `translateX(${x + 48}px)`, opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' });
  await out.finished.catch(() => {});
  change();
  page.style.pointerEvents = '';
  out.cancel(); // chưa đổi trang được (tấm đang chụp dở) thì hiện lại
  root.querySelector('.screen').animate({ opacity: [0, 1] }, { duration: 380, easing: 'ease-out' });
}

// ----- bấm nút: lún xuống rồi nảy -----
const PRESS = 'button, a.btn';
const WIDE = '.btn, .hm-it, .hm-tab, .cx-adj, .xp-fr, .xp-it, .cx-ftabs button, .xp-fonts button, .hm-321 button';
const KEYS = ['k', 'n', 'id', 'cat', 'slot', 'c', 'f', 'a', 'tpl'];
let held = null, hold = null, wait = 0;
const letGo = () => { clearTimeout(wait); if (hold) hold.cancel(); held = hold = null; };
function spring(b) {
  if (OFF) return;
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
