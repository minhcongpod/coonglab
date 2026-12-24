// Phóng to ảnh bằng hai ngón, đã phóng thì kéo một ngón để xem quanh. Bấm một cái vẫn là bấm như thường.
// Máy tính: chụm hai ngón trên trackpad (hoặc Ctrl + lăn chuột) để phóng, cuộn hoặc kéo chuột để xem quanh.
import { clamp } from './util.js';

const MAX = 5;
const EDGE = 28; // sát mép trái: chặn thao tác quay lại của Safari khi đang kéo ảnh

/**
 * @param {HTMLElement} area vùng nhìn, cũng là nơi nhận thao tác. Đang phóng thì có lớp .zoomed (swipe.js bỏ qua)
 * @param {{els: () => HTMLElement[], box: () => {x: number, y: number, w: number, h: number}, on: () => boolean, done?: (k: number) => void}} o
 *   els: những lớp phóng cùng nhau · box: chỗ của ảnh trong vùng nhìn lúc chưa phóng · on: lúc này có cho phóng không · done: vừa thả tay
 */
export function pinchZoom(area, { els, box, on, done = () => {} }) {
  let k = 1, x = 0, y = 0;
  let g = null; // cử chỉ đang làm: { n: số ngón, x, y, d, moved }
  const paint = () => {
    const big = k > 1;
    area.classList.toggle('zoomed', big);
    els().forEach((el) => {
      el.style.transformOrigin = big ? `${-el.offsetLeft}px ${-el.offsetTop}px` : ''; // mọi lớp phóng từ góc của vùng nhìn
      el.style.scale = big ? k : '';
      el.style.translate = big ? `${x}px ${y}px` : '';
    });
  };
  const reset = () => { if (g) g.dead = true; if (k === 1) return; k = 1; x = y = 0; paint(); };
  const hold = (v) => els().forEach((el) => el.classList.toggle('zooming', v)); // bám sát tay, tắt chuyển động
  // Ảnh lớn hơn vùng nhìn thì không hở mép, nhỏ hơn thì không ra khỏi vùng nhìn
  const keep = (v, p, s, full) => { const a = -p * k, b = full - (p + s) * k; return clamp(v, Math.min(a, b), Math.max(a, b)); };
  // Đưa điểm (px, py) đang nằm dưới tay tới (qx, qy) và phóng tới mức to
  const go = (px, py, qx, qy, to) => {
    const n = clamp(to, 1, MAX);
    x = qx - ((px - x) * n) / k;
    y = qy - ((py - y) * n) / k;
    k = n;
    if (k < 1.02) { k = 1; x = y = 0; } else {
      const b = box();
      x = keep(x, b.x, b.w, area.clientWidth);
      y = keep(y, b.y, b.h, area.clientHeight);
    }
    paint();
  };
  // Toạ độ trên màn hình -> toạ độ trong vùng nhìn (giao diện được phóng bằng zoom, xem fit.js)
  const at = (cx, cy) => { const r = area.getBoundingClientRect(), m = area.clientWidth / r.width; return { x: (cx - r.left) * m, y: (cy - r.top) * m }; };
  const read = (ts) => {
    const a = at(ts[0].clientX, ts[0].clientY);
    if (ts.length < 2) return { n: 1, ...a, d: 1 };
    const b = at(ts[1].clientX, ts[1].clientY);
    return { n: 2, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };

  area.addEventListener('touchstart', (e) => {
    if (!on()) { g = null; return; }
    const two = e.touches.length > 1;
    if (!two && k === 1) { g = null; return; } // chưa phóng: một ngón là bấm hoặc vuốt quay lại
    g = { ...read(e.touches), moved: two || !!(g && g.moved) };
    if (e.cancelable && (two || e.touches[0].clientX < EDGE)) e.preventDefault();
  }, { passive: false });
  area.addEventListener('touchmove', (e) => {
    if (!g || g.dead) return;
    if (e.cancelable) e.preventDefault();
    const p = read(e.touches);
    if (p.n !== g.n) { g = { ...p, moved: true }; return; }
    if (!g.moved && Math.hypot(p.x - g.x, p.y - g.y) < 6) return; // tay hơi rung vẫn là bấm
    hold(true);
    go(g.x, g.y, p.x, p.y, k * (p.d / g.d));
    g = { ...p, moved: true };
  }, { passive: false });
  const end = (e) => {
    if (!g) return;
    if (g.moved && e.cancelable) e.preventDefault(); // vừa kéo xong không tính là bấm
    if (e.touches.length) { if (!g.dead) g = { ...read(e.touches), moved: g.moved }; return; }
    const { moved, dead } = g;
    g = null;
    hold(false);
    if (moved && !dead) done(k);
  };
  area.addEventListener('touchend', end);
  area.addEventListener('touchcancel', end);

  // ----- máy tính -----
  let idle = 0;
  const settle = () => { clearTimeout(idle); idle = setTimeout(() => { hold(false); if (area.isConnected) done(k); }, 180); };
  area.addEventListener('wheel', (e) => {
    if (!on() || (!e.ctrlKey && k === 1)) return;
    e.preventDefault();
    const p = at(e.clientX, e.clientY);
    hold(true);
    if (e.ctrlKey) go(p.x, p.y, p.x, p.y, k * Math.exp(-clamp(e.deltaY, -50, 50) / 100));
    else go(p.x, p.y, p.x - e.deltaX, p.y - e.deltaY, k);
    settle();
  }, { passive: false });
  if (!('ontouchstart' in window)) { // Safari trên Mac báo chụm hai ngón bằng sự kiện riêng
    let k0 = 1;
    area.addEventListener('gesturestart', (e) => { e.preventDefault(); k0 = k; });
    area.addEventListener('gesturechange', (e) => {
      e.preventDefault();
      if (!on()) return;
      const p = at(e.clientX, e.clientY);
      hold(true); go(p.x, p.y, p.x, p.y, k0 * e.scale); settle();
    });
  }
  area.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || k === 1 || !on()) return;
    let p = at(e.clientX, e.clientY), moved = false;
    const move = (m) => {
      const n = at(m.clientX, m.clientY);
      if (!moved && Math.hypot(n.x - p.x, n.y - p.y) < 5) return;
      moved = true;
      hold(true); go(p.x, p.y, n.x, n.y, k);
      p = n;
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      hold(false);
      if (!moved) return;
      const stop = (c) => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', stop, { capture: true });
      setTimeout(() => removeEventListener('click', stop, { capture: true }), 50);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });
  return { reset };
}

/**
 * Hai ngón phóng ra thu vào để đổi một con số (zoom camera). Máy tính: chụm trên trackpad hoặc Ctrl + lăn chuột.
 * @param {HTMLElement} area
 * @param {{on: () => boolean, get: () => number, set: (v: number) => void, start?: () => void, min?: () => number, max: number}} o từ min (thường là 1) đến max
 */
export function pinchValue(area, { on, get, set, start = () => {}, min = () => 1, max }) {
  const far = (ts) => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY) || 1;
  const put = (v) => { const n = clamp(v, min(), max); set(Math.abs(n - 1) < 0.04 ? 1 : n); }; // gần 1 thì dừng ở 1
  let g = null; // { d: khoảng cách hai ngón lúc đầu, v: số lúc đầu }; còn giữ tới khi nhấc hết tay
  area.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2 || !on()) return;
    if (e.cancelable) e.preventDefault();
    g = { d: far(e.touches), v: get() };
    start();
  }, { passive: false });
  area.addEventListener('touchmove', (e) => {
    if (!g) return;
    if (e.cancelable) e.preventDefault();
    if (e.touches.length === 2 && on()) put(g.v * far(e.touches) / g.d);
  }, { passive: false });
  const end = (e) => {
    if (!g) return;
    if (e.cancelable) e.preventDefault(); // không tính là bấm
    if (!e.touches.length) g = null;
  };
  area.addEventListener('touchend', end);
  area.addEventListener('touchcancel', end);
  area.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || !on()) return;
    e.preventDefault();
    put(get() * Math.exp(-clamp(e.deltaY, -50, 50) / 100));
  }, { passive: false });
  if (!('ontouchstart' in window)) {
    let v0 = 1;
    area.addEventListener('gesturestart', (e) => { e.preventDefault(); v0 = get(); });
    area.addEventListener('gesturechange', (e) => { e.preventDefault(); if (on()) put(v0 * e.scale); });
  }
}
