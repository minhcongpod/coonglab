// Bộ lọc ở trang Xuất (Figma 682:1359): chỉnh lại ảnh đã chụp từ ảnh gốc, cùng bộ thông số với màn chụp.
import { makePhoto, openRaw, scaleTo, freePhoto } from './photo.js';
import { AUTO, loadBeautyLib } from './live.js';
import { SLIDER, bindSlider, cardRow } from './adjust.js';
import { freeCanvas, newCanvas, onFrame, sleep, toBlob } from './util.js';

const FACE = ['lipstick', 'eye']; // bộ lọc cần biết vị trí khuôn mặt
let still = null; // một bộ vẽ WebGL dùng chung cho mọi ảnh
async function engine() {
  await loadBeautyLib();
  const CB = window.CoongBeauty;
  if (!CB || !CB.isSupported()) throw new Error('webgl');
  if (!still) { still = new CB(null); still._initGL(); }
  for (let i = 0; i < 60 && !still.lutReady; i++) await sleep(50);
  return CB;
}
const needFace = (v) => FACE.some((k) => Math.abs(v[k] || 0) > 0.005);
// Vẽ cv với bộ thông số v vào canvas out
function draw(cv, v, faces, out) {
  still.renderStill(cv, v, faces);
  const { width: w, height: h } = still.canvas;
  if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
  out.getContext('2d').drawImage(still.canvas, 0, 0);
  return out;
}

// Ảnh gốc thu nhỏ và khuôn mặt đã tìm: nhớ theo ảnh gốc, mở lại bộ lọc không phải giải nén lại từ đầu
const known = new WeakMap(); // photo.raw -> { side, small, faces }
async function source(p, side) {
  if (!p.raw) return { small: scaleTo(p.full, side), faces: p.faces || null }; // ảnh chọn từ máy
  let k = known.get(p.raw);
  if (!k || k.side !== side) {
    const full = await openRaw(await p.raw);
    if (k) freeCanvas(k.small);
    k = { side, small: scaleTo(full, side), faces: p.faces || (k && k.faces) || null };
    freeCanvas(full);
    known.set(p.raw, k);
  }
  return k;
}

/**
 * Phiên chỉnh cho một hay nhiều ảnh.
 * @param {import('./state.js').Slot[]} slots
 * @param {number} side cạnh dài ảnh xem trước
 * @param {() => void} onDraw vẽ lại màn hình
 */
export async function filterSession(slots, side, onDraw) {
  const CB = await engine();
  const PARAMS = CB.PARAMS;
  const zero = Object.fromEntries(PARAMS.map((p) => [p.key, 0]));
  const list = await Promise.all(slots.map(async (s) => {
    const p = s.photo;
    return { s, old: p, src: await source(p, side), out: newCanvas(0, 0), v: { ...zero, ...(p.params || {}) }, auto: !!p.auto, dirty: false };
  }));
  let closed = false;
  const redraw = onFrame(() => {
    if (closed) return;
    list.forEach((it) => { if (it.dirty) it.s.photo = { ...it.old, preview: draw(it.src.small, it.v, it.src.faces, it.out) }; });
    onDraw();
  });
  const loadFaces = async () => {
    for (const it of list) if (!it.src.faces && needFace(it.v)) {
      try { it.src.faces = await CB.detectStill(it.src.small); } catch (e) { return; } // không tải được bộ nhận diện: bỏ qua son, mắt
      if (closed) return;
      redraw();
    }
  };
  const touch = () => { list.forEach((it) => { it.dirty = true; }); redraw(); loadFaces(); };
  const close = () => {
    closed = true;
    redraw.cancel();
    list.forEach((it) => { it.s.photo = it.old; freeCanvas(it.out); });
  };
  return {
    PARAMS,
    get: (k) => list[0].v[k] || 0,
    auto: () => list.every((it) => it.auto),
    set(k, v) { list.forEach((it) => { it.v[k] = v; it.auto = false; }); touch(); },
    toggleAuto() { const on = !this.auto(); list.forEach((it) => { it.v = { ...zero, ...(on ? AUTO : {}) }; it.auto = on; }); touch(); },
    changed: () => list.some((it) => it.dirty),
    cancel: close,
    // Áp lên ảnh cỡ đầy đủ
    async apply() {
      await loadFaces();
      close();
      for (const it of list) {
        if (!it.dirty) continue;
        const p = it.old, raw = p.raw || toBlob(p.full); // ảnh chọn từ máy: giữ bản chưa lọc để còn chỉnh lại
        const full = p.raw ? await openRaw(await raw) : p.full;
        const done = Object.assign(makePhoto(draw(full, it.v, it.src.faces, newCanvas(0, 0))), { raw, params: it.v, auto: it.auto, faces: it.src.faces });
        await raw;
        if (full !== p.full) freeCanvas(full);
        it.s.photo = it.old = done; // ảnh sau có lỗi thì cancel() vẫn giữ ảnh này
        freePhoto(p);
      }
      const dot = newCanvas(2, 2); // thu bộ vẽ lại: cỡ in chiếm hơn trăm MB bộ nhớ hình
      still.renderStill(dot, zero, null);
      freeCanvas(dot);
    },
  };
}

// Thanh trượt + hàng thẻ, cùng giao diện màn chụp
export function filterPanel(root, ses) {
  root.innerHTML = `${SLIDER}<div class="cx-adjrow"></div>`;
  let cur = 'smooth';
  const range = () => ses.PARAMS.find((p) => p.key === cur);
  const slider = bindSlider(root.querySelector('.cx-slider'), range, (v) => { ses.set(cur, v); show(); });
  const cards = cardRow(root.querySelector('.cx-adjrow'), [{ key: 'auto', label: 'Auto' }, ...ses.PARAMS], (k) => {
    if (k === 'auto') ses.toggleAuto(); else { cur = k; cards.reveal(k); }
    show();
  });
  function show() {
    cards.mark(cur, (k) => (k === 'auto' ? ses.auto() : !!ses.get(k)));
    slider.paint(ses.get(cur));
  }
  show();
}
