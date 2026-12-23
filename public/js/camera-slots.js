// Cột trái màn chụp: sơ đồ khung và dải ô ảnh; cùng viền nút chụp đầy dần theo số ảnh đã có.
import { S } from './state.js';
import { photoThumb } from './photo.js';
import { clamp } from './util.js';

const FADE = 52; // mép dải ô mờ dần ở phía còn ô bị khuất
const photoAt = (i) => S.slots[i] && S.slots[i].photo;
const thumb = (photo, empty = '') => (photo ? `<img src="${photoThumb(photo)}" alt="">` : empty);

// Vị trí các ô trên sơ đồ rộng 52
function mapCells(t) {
  if (t.mine) { // khung tự tải lên: đúng vị trí thật
    const x0 = Math.min(...t.slots.map((r) => r.x)), y0 = Math.min(...t.slots.map((r) => r.y));
    const x1 = Math.max(...t.slots.map((r) => r.x + r.w)), y1 = Math.max(...t.slots.map((r) => r.y + r.h));
    const k = Math.min(52 / (x1 - x0), 96 / (y1 - y0));
    return t.slots.map((r) => ({ x: (r.x - x0) * k, y: (r.y - y0) * k, w: r.w * k, h: r.h * k }));
  }
  // còn lại: lưới khít 2 cột, cách nhau 1px (Figma 655:1310)
  const w = t.slots.length > 1 ? 25.5 : 52, h = w * t.slots[0].h / t.slots[0].w;
  return t.slots.map((_, i) => ({ x: (i % 2) * (w + 1), y: Math.floor(i / 2) * (h + 1), w, h }));
}

/**
 * @param {HTMLElement} root màn chụp
 * @param {(i: number) => void} pick chạm vào một ô để chụp lại ô đó
 */
export function slotColumn(root, pick) {
  const map = root.querySelector('.cx-map'), strip = root.querySelector('.cx-strip'), ring = root.querySelector('.cx-shutter circle');
  const fade = () => {
    const rest = strip.scrollHeight - strip.clientHeight - strip.scrollTop;
    strip.style.setProperty('--ft', clamp(strip.scrollTop, 0, FADE) + 'px');
    strip.style.setProperty('--fb', clamp(rest, 0, FADE) + 'px');
  };
  strip.addEventListener('scroll', fade, { passive: true });
  strip.addEventListener('click', (e) => { const b = e.target.closest('[data-slot]'); if (b) pick(+b.dataset.slot); });

  function drawMap(t, idx) {
    const cells = mapCells(t);
    map.style.width = Math.max(...cells.map((c) => c.x + c.w)) + 'px';
    map.style.height = Math.max(...cells.map((c) => c.y + c.h)) + 'px';
    map.innerHTML = cells.map((c, i) => `<i class="${i === idx ? 'cur' : ''}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px">${thumb(photoAt(i))}</i>`).join('');
  }
  function drawStrip(t, idx) {
    strip.innerHTML = t.slots.map((_, i) => `<button class="cx-slot ${i === idx ? 'cur' : ''}" data-slot="${i}">${thumb(photoAt(i), `<span>${i + 1}</span>`)}</button>`).join('');
    // chỉ cuộn trong dải ô (scrollIntoView sẽ cuộn cả khung app); chừa chỗ cho vùng mờ
    const cur = strip.querySelector('.cur'), top = cur.offsetTop - strip.offsetTop, bottom = top + cur.offsetHeight;
    if (top - FADE < strip.scrollTop) strip.scrollTop = top - FADE;
    else if (bottom + FADE > strip.scrollTop + strip.clientHeight) strip.scrollTop = bottom + FADE - strip.clientHeight;
    fade();
  }
  // khung 4 ảnh thì mỗi ảnh đi 1/4 vòng (Figma 682:5954)
  function drawRing(t) {
    const done = t.slots.filter((_, i) => photoAt(i)).length;
    ring.style.strokeDashoffset = 1 - done / t.slots.length;
    ring.style.opacity = done ? 1 : 0;
  }
  return {
    fade,
    draw(t, idx) { drawRing(t); drawMap(t, idx); drawStrip(t, idx); },
  };
}
