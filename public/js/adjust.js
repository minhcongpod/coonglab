// Hàng thẻ bộ lọc (màn chụp và trang Xuất), thước chạm (màn chụp), thanh trượt 5 khấc (trang Xuất).
import { onFrame } from './util.js';

// Icon chỉnh dạng đặc, 24px, màu theo chữ của thẻ (mắt, miệng là phần khoét)
const ICONS = {
  auto: '<path d="m22.76 13.87-2.52-.72a7.02 7.02 0 0 1-4.76-4.76l-.72-2.52c-.11-.4-.77-.4-.89 0l-.72 2.52a7.02 7.02 0 0 1-4.76 4.76l-2.52.72a.46.46 0 0 0 0 .89l2.52.72a7.02 7.02 0 0 1 4.76 4.76l.72 2.53a.46.46 0 0 0 .89 0l.72-2.53a7.02 7.02 0 0 1 4.76-4.76l2.52-.72a.46.46 0 0 0 0-.89Z"/><path d="M10.63 5.59 9.21 5.18a3.9 3.9 0 0 1-2.69-2.69l-.41-1.42c-.06-.23-.44-.23-.5 0L5.2 2.49a3.9 3.9 0 0 1-2.69 2.69l-1.42.41a.26.26 0 0 0 0 .5l1.42.41A3.9 3.9 0 0 1 5.2 9.19l.41 1.42a.26.26 0 0 0 .5 0l.41-1.42a3.9 3.9 0 0 1 2.69-2.69l1.42-.41a.26.26 0 0 0 0-.5Z"/>',
  smooth: '<path transform="scale(1.0909)" fill-rule="evenodd" d="M11 1.89258C9.19872 1.89258 7.4379 2.42672 5.94019 3.42745C4.44248 4.42819 3.27516 5.85057 2.58584 7.51474C1.89652 9.1789 1.71617 11.0101 2.06758 12.7768C2.41899 14.5434 3.28639 16.1662 4.56008 17.4399C5.83378 18.7136 7.45656 19.581 9.22323 19.9324C10.9899 20.2838 12.8211 20.1035 14.4853 19.4142C16.1494 18.7248 17.5718 17.5575 18.5725 16.0598C19.5733 14.5621 20.1074 12.8013 20.1074 11C20.1074 8.58456 19.1479 6.26805 17.4399 4.56008C15.7319 2.85211 13.4154 1.89258 11 1.89258ZM14.3338 7.72732a1.1672 1.1672 0 1 1 0 2.3344a1.1672 1.1672 0 1 1 0-2.3344ZM7.66621 7.72732a1.1672 1.1672 0 1 1 0 2.3344a1.1672 1.1672 0 1 1 0-2.3344ZM16.1289 13.3224C15.7466 15.5046 13.5956 17.0181 11 17.0181C8.40439 17.0181 6.25456 15.5046 5.87228 13.3224C5.86818 13.3002 5.86577 13.2778 5.86509 13.2553C5.86509 12.9401 6.24856 12.7364 6.5841 12.8514C7.87831 13.2984 9.38823 13.5261 11.0012 13.5261C12.6142 13.5261 14.1241 13.2984 15.4183 12.8514C15.7526 12.7316 16.1373 12.9389 16.1373 13.2553C16.1362 13.2778 16.1334 13.3003 16.1289 13.3224Z"/>',
  white: '<path transform="scale(1.0909)" fill-rule="evenodd" d="M8.73316 5.78125C7.25265 5.78125 5.80538 6.22027 4.57438 7.0428C3.34338 7.86533 2.38394 9.03442 1.81737 10.4022C1.2508 11.77 1.10256 13.2751 1.3914 14.7272C1.68023 16.1793 2.39316 17.5131 3.44004 18.56C4.48692 19.6068 5.82073 20.3198 7.27279 20.6086C8.72485 20.8974 10.23 20.7492 11.5978 20.1826C12.9656 19.6161 14.1347 18.6566 14.9572 17.4256C15.7797 16.1946 16.2187 14.7474 16.2187 13.2668C16.2187 11.2815 15.4301 9.37755 14.0263 7.97373C12.6224 6.56991 10.7185 5.78125 8.73316 5.78125ZM11.4733 10.577a.9594 .9594 0 1 1 0 1.9188a.9594 .9594 0 1 1 0-1.9188ZM5.99303 10.577a.9594 .9594 0 1 1 0 1.9188a.9594 .9594 0 1 1 0-1.9188ZM12.9487 15.1757C12.6345 16.9693 10.8665 18.2132 8.73316 18.2132C6.59976 18.2132 4.83277 16.9693 4.51857 15.1757C4.51519 15.1575 4.51322 15.139 4.51266 15.1205C4.51266 14.8615 4.82784 14.694 5.10363 14.7886C6.16737 15.156 7.4084 15.3431 8.73414 15.3431C10.0599 15.3431 11.3009 15.156 12.3647 14.7886C12.6395 14.6901 12.9556 14.8605 12.9556 15.1205C12.9548 15.139 12.9524 15.1575 12.9487 15.1757Z"/><path d="M18.99 2.26v5.5M21.74 5.01h-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  lipstick: '<path transform="scale(1.0909)" fill-rule="evenodd" d="M20.4786 10.2855L15.2905 5.76439C14.5727 5.21311 13.6828 4.97835 12.7835 5.0988C12.1094 5.1905 11.4945 5.4755 10.9992 5.91797C10.5039 5.47554 9.88904 5.1905 9.21497 5.0988C8.32117 4.97782 7.42737 5.21262 6.67913 5.78813L1.51975 10.2855C1.32851 10.4534 1.29787 10.8601 1.4406 11.0495C4.20834 14.7332 7.80581 16.9322 10.9991 16.9322C14.1925 16.9322 17.7899 14.7333 20.5577 11.0495C20.7053 10.8536 20.6685 10.4523 20.4786 10.2855ZM12.9428 10.9998L11.9422 11.6654C11.3689 12.0465 10.6295 12.0465 10.0561 11.6654L9.0555 10.9998C8.89088 10.8903 8.71706 10.7994 8.54274 10.7103C8.71706 10.6213 8.89088 10.5304 9.0555 10.4209L10.0561 9.75529C10.6295 9.37418 11.3689 9.37418 11.9422 9.75529L12.9428 10.4209C13.1075 10.5304 13.2813 10.6213 13.4556 10.7103C13.2812 10.7994 13.1075 10.8903 12.9428 10.9998Z"/>',
  eye: '<path transform="scale(1.0909)" fill-rule="evenodd" d="M13.8493 10.9999C13.8493 12.5717 12.5718 13.8493 11 13.8493C9.42816 13.8493 8.15062 12.5717 8.15062 10.9999C8.15062 10.6383 8.22514 10.2953 8.34844 9.97621C8.54944 10.1358 8.79197 10.2456 9.06861 10.2456C9.71826 10.2456 10.2456 9.71824 10.2456 9.06859C10.2456 8.79194 10.1358 8.54942 9.97623 8.34841C10.2954 8.22511 10.6384 8.1506 11 8.1506C12.5718 8.1506 13.8493 9.42814 13.8493 10.9999ZM19.9024 12.5303C18.6311 14.6585 15.7755 18.2528 11 18.2528C6.22447 18.2528 3.36887 14.6585 2.09754 12.5303C1.53389 11.5875 1.53389 10.4124 2.09754 9.46953C3.36887 7.34133 6.22447 3.74707 11 3.74707C15.7755 3.74707 18.6311 7.34133 19.9024 9.46953C20.466 10.4124 20.466 11.5875 19.9024 12.5303ZM15.4035 10.9999C15.4035 8.5723 13.4286 6.59641 11 6.59641C8.57129 6.59641 6.59644 8.5723 6.59644 10.9999C6.59644 13.4276 8.57129 15.4035 11 15.4035C13.4286 15.4035 15.4035 13.4276 15.4035 10.9999Z"/>',
  exposure: '<circle cx="12" cy="12" r="4.75"/><path d="M12 2.9v2M12 19.1v2M2.9 12h2M19.1 12h2M5.57 5.57l1.41 1.41M17.02 17.02l1.41 1.41M5.57 18.43l1.41-1.41M17.02 6.98l1.41-1.41" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  contrast: '<path fill-rule="evenodd" d="M12 2.25a9.75 9.75 0 1 0 0 19.5 9.75 9.75 0 0 0 0-19.5Zm0 3.25a6.5 6.5 0 0 1 0 13v-13Z"/>',
  sat: '<path d="M12 21.75A7.76 7.76 0 0 1 4.25 14c0-6.31 7.02-11.4 7.31-11.61a.75.75 0 0 1 .88 0C12.73 2.6 19.75 7.69 19.75 14A7.76 7.76 0 0 1 12 21.75Z"/>',
  sharp: '<path d="M18.69 22.25H5.31a3.95 3.95 0 0 1-3.48-5.85L8.44 4.55a4.04 4.04 0 0 1 7.12 0l6.61 11.85a3.95 3.95 0 0 1-3.48 5.85Z"/>',
  grain: '<path fill-rule="evenodd" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z' + [[9, 8.3], [14.4, 8.8], [11.7, 12.1], [8, 13.8], [15.8, 13.3], [12.4, 16.3]].map(([x, y]) => `M${x} ${y - 1.1}a1.1 1.1 0 1 0 .01 0Z`).join('') + '"/>',
  reset: '<path d="M21.75 12a9.76 9.76 0 0 1-18.48 4.33.75.75 0 0 1 1.34-.66A8.25 8.25 0 1 0 4.67 8.25H8a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 9V4a.75.75 0 0 1 1.5 0v2.81A9.75 9.75 0 0 1 21.75 12Z" stroke="currentColor" stroke-width=".5"/>',
};
const adjSvg = (k) => `<svg class="adj-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[k]}</svg>`;

// ----- hàng thẻ -----
// ring: vòng tròn quanh icon cho biết đang chỉnh bao nhiêu (màn chụp, Figma 880:1887). Auto và Reset không có mức nên không có vòng
const RING = '<svg class="cx-ringv" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25.1"/><circle cx="26" cy="26" r="25.1" pathLength="1"/></svg>';
const card = (p, ring) => `<button class="cx-adj" data-k="${p.key}" aria-label="${p.label}">${ring && p.max ? RING : ''}${adjSvg(p.key)}<b>${p.label}</b></button>`;
/**
 * Dựng hàng thẻ một lần, sau đó chỉ đổi lớp của từng thẻ (kéo thanh trượt gọi mark liên tục).
 * @param {HTMLElement} row
 * @param {{key: string, label: string}[]} items
 * @param {(key: string) => void} pick
 * @param {boolean} [ring] có vòng mức quanh icon
 */
export function cardRow(row, items, pick, ring) {
  row.innerHTML = items.map((p) => card(p, ring)).join('');
  const cards = [...row.children];
  cards.forEach((b) => { b.onclick = () => pick(b.dataset.k); });
  return {
    // on: thẻ đang chọn · set: đã chỉnh khác 0 (chữ vàng, kể cả khi chọn thẻ khác)
    // level: mức 0..1 của từng thẻ, cho vòng quanh icon
    mark(cur, isSet, level) {
      cards.forEach((b) => {
        if (level) b.style.setProperty('--v', level(b.dataset.k));
        b.classList.toggle('on', b.dataset.k === cur);
        b.classList.toggle('set', isSet(b.dataset.k));
      });
    },
    // thẻ bị khuất một phần thì cuộn vào trong tầm nhìn
    reveal(key) {
      const b = cards.find((x) => x.dataset.k === key);
      const from = b.offsetLeft - row.offsetLeft - 16, to = from + b.offsetWidth + 32;
      const left = from < row.scrollLeft ? from : to > row.scrollLeft + row.clientWidth ? to - row.clientWidth : null;
      if (left != null) row.scrollTo({ left, behavior: 'smooth' });
    },
  };
}

// ----- thanh trượt: kéo tới gần khấc nào thì hút vào khấc đó -----
const TICKS = [0, 0.25, 0.5, 0.75, 1];
const PULL = 0.035; // khoảng hút mỗi bên, phần của chiều dài thanh (~11px)
export const SLIDER = `<div class="cx-slider"><div class="cx-track">${TICKS.map((t) => `<i class="cx-tick" style="left:${t * 100}%"></i>`).join('')}<i class="cx-fill"></i><i class="cx-thumb"></i></div></div>`;
const snap = (pos) => TICKS.find((t) => Math.abs(t - pos) <= PULL) ?? pos;

/**
 * @param {HTMLElement} el phần tử .cx-slider
 * @param {() => {min: number, max: number}|undefined} range thông số đang chỉnh
 * @param {(value: number) => void} change gọi tối đa một lần mỗi khung hình
 */
export function bindSlider(el, range, change) {
  const track = el.querySelector('.cx-track'), fill = el.querySelector('.cx-fill'), thumb = el.querySelector('.cx-thumb');
  const ticks = [...el.querySelectorAll('.cx-tick')];
  let rect = null, last = null; // rect: đo một lần lúc chạm, khỏi bắt trình duyệt tính lại bố cục khi kéo
  const at = (x) => {
    const r = range();
    if (!r || !rect) return;
    const pos = snap(Math.max(0, Math.min(1, (x - rect.left) / rect.width)));
    const v = Math.round((r.min + (r.max - r.min) * pos) * 100) / 100;
    if (v === last) return;
    last = v;
    change(v);
  };
  const move = onFrame(at);
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
    rect = track.getBoundingClientRect(); last = null;
    at(e.clientX);
  };
  el.onpointermove = (e) => { if (rect) move(e.clientX); };
  el.onpointerup = el.onpointercancel = () => { move.flush(); rect = null; el.classList.remove('drag'); };
  return {
    paint(value) {
      const { min, max } = range(), pos = (value - min) / (max - min), two = min < 0; // two: có cả âm và dương, 0 nằm ở khấc giữa
      const lo = Math.min(pos, 0.5), hi = Math.max(pos, 0.5);
      fill.style.left = two ? lo * 100 + '%' : '-12px'; // một chiều: chạy từ đầu vạch
      fill.style.width = two ? (hi - lo) * 100 + '%' : `calc(${pos * 100}% + 12px)`;
      thumb.style.left = pos * 100 + '%';
      ticks.forEach((t, i) => {
        const v = TICKS[i];
        t.classList.toggle('in', two ? v !== 0.5 && v >= lo && v <= hi : v <= pos);
        t.classList.toggle('mid', two && v === 0.5);
      });
    },
  };
}

// ----- thước chạm ở màn chụp (Figma 880:1887): kim đứng yên ở giữa, vuốt thước qua lại -----
// 40 vạch cách nhau 9px, vuốt hết bề ngang màn hình là đi từ 0 tới 100. Vạch dài ở 0, 12,5, 25, 37,5... nên mức Auto (25) nằm đúng vạch dài
const STEPS = 40, UNIT = 9;
const TAPE = `<svg width="${STEPS * UNIT + 1.5}" height="28" aria-hidden="true">${Array.from({ length: STEPS + 1 }, (_, i) => (i % 5 ? `<rect x="${i * UNIT}" y="14" width="1.5" height="8" rx=".75" opacity=".5"/>` : `<rect x="${i * UNIT}" y="10" width="1.5" height="16" rx=".75"/>`)).join('')}</svg>`;
export const RULER = `<div class="cx-rule" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100"><div class="cx-tape"><div>${TAPE}</div><div>${TAPE}</div></div><i></i><p><span></span><b></b></p></div>`;
/**
 * @param {HTMLElement} el phần tử .cx-rule
 * @param {() => {min: number, max: number, label: string}|undefined} range thông số đang chỉnh, từ 0 trở lên
 * @param {(value: number) => void} change gọi tối đa một lần mỗi khung hình
 */
const GLIDE = 220; // ms, quán tính: thả tay thì thước trôi thêm rồi chậm dần
export function bindRuler(el, range, change) {
  const tape = el.querySelector('.cx-tape'), name = el.querySelector('span'), num = el.querySelector('b');
  let from = null, now = 0, last = null, raf = 0; // from: { x, pos, k: px thật trên 1px thiết kế, moved, path } lúc đặt tay; now: vị trí 0..1, kể cả đang trôi giữa hai vạch
  const lim = (p) => Math.max(0, Math.min(1, p)), show = () => el.style.setProperty('--x', `${-now * STEPS * UNIT}px`);
  // thước chạy mượt theo tay, còn thông số làm tròn tới 1
  const go = (pos) => {
    const r = range();
    if (!r) return;
    now = lim(pos);
    show();
    const v = Math.round((r.min + (r.max - r.min) * now) * 100) / 100;
    if (v === last) return;
    last = v;
    change(v);
  };
  const free = () => { cancelAnimationFrame(raf); raf = 0; el.classList.remove('spin'); };
  // trôi tới chỗ dừng đã tính sẵn (gần 0, 25, 50, 75, 100 thì hút vào đó), nên luôn dừng êm đúng một mức
  const glide = (speed) => {
    const end = Math.round(snap(lim(now + speed * GLIDE)) * 100) / 100, start = now, t0 = performance.now();
    el.classList.add('spin');
    const step = (t) => {
      const e = Math.exp(-Math.max(0, t - t0) / GLIDE);
      if (!el.isConnected) { raf = 0; return; }
      if (Math.abs(end - start) * e * STEPS * UNIT < 0.4) { go(end); free(); return; }
      go(end - (end - start) * e);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const move = onFrame((x) => { if (from) go(from.pos - (x - from.x) / from.k / (STEPS * UNIT)); });
  el.onpointerdown = (e) => {
    if (!range() || from) return;
    const spinning = !!raf;
    free(); // đang trôi mà chạm vào thì đứng lại ngay
    try { el.setPointerCapture(e.pointerId); } catch (x) { /* ngón tay vừa rời màn hình */ }
    const w = tape.getBoundingClientRect().width;
    from = { x: e.clientX, pos: now, k: w / tape.offsetWidth || 1, moved: spinning, path: [[e.timeStamp, e.clientX]] };
    last = null;
    el.classList.add('drag');
  };
  el.onpointermove = (e) => {
    if (!from) return;
    from.path.push([e.timeStamp, e.clientX]);
    while (from.path.length > 2 && e.timeStamp - from.path[0][0] > 90) from.path.shift();
    if (Math.abs(e.clientX - from.x) > 3) from.moved = true;
    if (from.moved) move(e.clientX);
  };
  el.onpointerup = (e) => {
    if (!from) return;
    move.flush();
    const f = from, r = tape.getBoundingClientRect(), a = f.path[0], b = f.path[f.path.length - 1];
    from = null;
    el.classList.remove('drag');
    if (!f.moved) { last = null; glide((e.clientX - r.left - r.width / 2) / f.k / (STEPS * UNIT) / GLIDE); return; } // chạm một cái: thước trôi tới chỗ vừa chạm
    const still = e.timeStamp - b[0] > 80 || b[0] - a[0] < 8; // dừng tay rồi mới nhấc: không trôi
    glide(still ? 0 : -(b[1] - a[1]) / (b[0] - a[0]) / f.k / (STEPS * UNIT));
  };
  el.onpointercancel = () => { from = null; el.classList.remove('drag'); glide(0); };
  el.onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    free();
    const r = range();
    if (r) change(Math.max(r.min, Math.min(r.max, Math.round((r.min + (r.max - r.min) * now) * 100 + d) / 100)));
  };
  return {
    stop: free, // đổi bộ lọc hoặc bấm Auto, Reset lúc thước còn trôi
    paint(value) {
      const r = range(), t = `${Math.round(value * 100)}`;
      if (!from && !raf) { now = (value - r.min) / (r.max - r.min); show(); }
      if (name.textContent !== r.label) name.textContent = r.label;
      num.textContent = t;
      el.setAttribute('aria-label', r.label);
      el.setAttribute('aria-valuenow', t);
    },
  };
}
