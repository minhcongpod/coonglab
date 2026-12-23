// Hàng thẻ bộ lọc và thanh trượt 5 khấc, dùng chung màn chụp và trang Xuất.
import { onFrame } from './util.js';

// Icon chỉnh dạng đặc, 24px, màu theo chữ của thẻ (mắt, miệng là phần khoét)
const FACE_CUT = (x, y, k) => `M${x - 2.6 * k} ${y - 3.1 * k}a${1.15 * k} ${1.15 * k} 0 1 0 .01 0ZM${x + 2.6 * k} ${y - 3.1 * k}a${1.15 * k} ${1.15 * k} 0 1 0 .01 0ZM${x - 3.9 * k} ${y + 1.2 * k}h${7.8 * k}a${3.95 * k} ${3.95 * k} 0 0 1 ${-7.8 * k} 0Z`;
const ICONS = {
  auto: '<path d="m22.76 13.87-2.52-.72a7.02 7.02 0 0 1-4.76-4.76l-.72-2.52c-.11-.4-.77-.4-.89 0l-.72 2.52a7.02 7.02 0 0 1-4.76 4.76l-2.52.72a.46.46 0 0 0 0 .89l2.52.72a7.02 7.02 0 0 1 4.76 4.76l.72 2.53a.46.46 0 0 0 .89 0l.72-2.53a7.02 7.02 0 0 1 4.76-4.76l2.52-.72a.46.46 0 0 0 0-.89Z"/><path d="M10.63 5.59 9.21 5.18a3.9 3.9 0 0 1-2.69-2.69l-.41-1.42c-.06-.23-.44-.23-.5 0L5.2 2.49a3.9 3.9 0 0 1-2.69 2.69l-1.42.41a.26.26 0 0 0 0 .5l1.42.41A3.9 3.9 0 0 1 5.2 9.19l.41 1.42a.26.26 0 0 0 .5 0l.41-1.42a3.9 3.9 0 0 1 2.69-2.69l1.42-.41a.26.26 0 0 0 0-.5Z"/>',
  smooth: `<path fill-rule="evenodd" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z${FACE_CUT(12, 12, 1)}"/>`,
  white: `<path fill-rule="evenodd" d="M10.25 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Z${FACE_CUT(10.25, 13.5, 0.84)}"/><path d="M18.75 2.5v5.5M21.5 5.25H16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  lipstick: '<path d="M2 11.9c2.1-3 4.6-4.6 6.35-4.6 1.4 0 2.15.85 3.65.85s2.25-.85 3.65-.85c1.75 0 4.25 1.6 6.35 4.6-3.1.65-6.5.95-10 .95s-6.9-.3-10-.95Z"/><path d="M2.9 13.55c2.9.5 5.95.75 9.1.75s6.2-.25 9.1-.75C19 16.6 15.95 18.1 12 18.1s-7-1.5-9.1-4.55Z"/>',
  eye: '<path fill-rule="evenodd" d="M21.24 10.14C19.92 7.94 16.98 4.25 12 4.25S4.08 7.94 2.77 10.14a3.64 3.64 0 0 0 0 3.72C4.08 16.06 7.03 19.75 12 19.75s7.92-3.69 9.24-5.89a3.64 3.64 0 0 0 0-3.72ZM12 7.9a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 0 0 0-8.2Z"/><path d="M12 9.4a2.6 2.6 0 1 1-2.6 2.6c0-.2.02-.38.06-.56a1.4 1.4 0 0 0 1.98-1.98c.18-.04.36-.06.56-.06Z"/>',
  exposure: '<circle cx="12" cy="12" r="4.75"/><path d="M12 2.9v2M12 19.1v2M2.9 12h2M19.1 12h2M5.57 5.57l1.41 1.41M17.02 17.02l1.41 1.41M5.57 18.43l1.41-1.41M17.02 6.98l1.41-1.41" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  contrast: '<path fill-rule="evenodd" d="M12 2.25a9.75 9.75 0 1 0 0 19.5 9.75 9.75 0 0 0 0-19.5Zm0 3.25a6.5 6.5 0 0 1 0 13v-13Z"/>',
  sat: '<path d="M12 21.75A7.76 7.76 0 0 1 4.25 14c0-6.31 7.02-11.4 7.31-11.61a.75.75 0 0 1 .88 0C12.73 2.6 19.75 7.69 19.75 14A7.76 7.76 0 0 1 12 21.75Z"/>',
  sharp: '<path d="M18.69 22.25H5.31a3.95 3.95 0 0 1-3.48-5.85L8.44 4.55a4.04 4.04 0 0 1 7.12 0l6.61 11.85a3.95 3.95 0 0 1-3.48 5.85Z"/>',
  grain: '<path fill-rule="evenodd" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z' + [[9, 8.3], [14.4, 8.8], [11.7, 12.1], [8, 13.8], [15.8, 13.3], [12.4, 16.3]].map(([x, y]) => `M${x} ${y - 1.1}a1.1 1.1 0 1 0 .01 0Z`).join('') + '"/>',
  reset: '<path d="M21.75 12a9.76 9.76 0 0 1-18.48 4.33.75.75 0 0 1 1.34-.66A8.25 8.25 0 1 0 4.67 8.25H8a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 9V4a.75.75 0 0 1 1.5 0v2.81A9.75 9.75 0 0 1 21.75 12Z" stroke="currentColor" stroke-width=".5"/>',
};
const adjSvg = (k) => `<svg class="adj-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[k]}</svg>`;

// ----- hàng thẻ -----
const card = (p) => `<button class="cx-adj" data-k="${p.key}">${adjSvg(p.key)}<b>${p.label}</b></button>`;
/**
 * Dựng hàng thẻ một lần, sau đó chỉ đổi lớp của từng thẻ (kéo thanh trượt gọi mark liên tục).
 * @param {HTMLElement} row
 * @param {{key: string, label: string}[]} items
 * @param {(key: string) => void} pick
 */
export function cardRow(row, items, pick) {
  row.innerHTML = items.map(card).join('');
  const cards = [...row.children];
  cards.forEach((b) => { b.onclick = () => pick(b.dataset.k); });
  return {
    // on: thẻ đang chọn · set: đã chỉnh khác 0 (chữ vàng, kể cả khi chọn thẻ khác)
    mark(cur, isSet) {
      cards.forEach((b) => {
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
