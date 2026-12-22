// Chữ trên ảnh ghép (Figma 678:1557): gõ chữ, chọn font, màu, kéo để di chuyển, kéo góc hoặc chụm 2 ngón để đổi cỡ.
import { FONTS, textMetrics } from './render.js';

export const COLORS = ['#ffffff', '#000000', '#ffcc00', '#ff383c', '#ff2d92', '#ff8a00', '#34c759', '#00c2ee', '#8b5cf6'];
const MIN = 0.025, MAX = 0.6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cx = document.createElement('canvas').getContext('2d');
export const boxOf = (t, tpl) => textMetrics(cx, t, tpl).box;

// Chữ dài quá bề ngang khung thì thu lại
export function shrink(t, tpl) {
  const w = boxOf(t, tpl).w;
  if (w > tpl.w * 0.92) t.size *= (tpl.w * 0.92) / w;
}
// Chỗ đặt chữ ban đầu: khoảng trống dưới các ảnh, không có thì giữa khung
export function place(t, tpl) {
  const low = Math.max(...tpl.slots.map((s) => s.y + s.h)), room = tpl.h - low;
  t.x = 0.5;
  t.size = 0.1;
  if (room > tpl.h * 0.07) {
    t.y = (low + room / 2) / tpl.h;
    t.size = Math.min(t.size, (room * 0.85) / ((FONTS[t.font] || FONTS.sans).lh * tpl.w * String(t.text).split('\n').length));
  } else t.y = 0.5;
  shrink(t, tpl);
}

// Ô gõ chữ phủ cả màn hình. Phải gọi ngay trong lúc chạm thì iPhone mới bật bàn phím. Trả về chữ (có thể rỗng)
export function askText(app, t, check) {
  const f = FONTS[t.font] || FONTS.sans;
  const d = document.createElement('div');
  d.className = 'tx-in';
  d.innerHTML = `<button class="cbtn y" aria-label="Xong">${check}</button><textarea rows="1" maxlength="120" placeholder="Nhập chữ" autocomplete="off" spellcheck="false"></textarea>`;
  const ta = d.querySelector('textarea');
  ta.style.fontFamily = f.css;
  ta.style.fontWeight = f.weight;
  ta.style.lineHeight = f.lh;
  ta.style.color = t.color === '#000000' ? '#fff' : t.color; // chữ đen không thấy trên nền tối
  ta.value = t.text || '';
  const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  app.appendChild(d);
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
  grow();
  return new Promise((ok) => {
    let end = false;
    const done = () => { if (end) return; end = true; ta.blur(); d.remove(); scrollTo(0, 0); ok(ta.value.replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '')); };
    ta.oninput = grow;
    ta.onkeydown = (e) => { if (e.key === 'Escape') done(); };
    d.onclick = (e) => { if (e.target !== ta) done(); };
  });
}

// Lớp chạm phủ trên ảnh. o: { texts(), tpl(), sel(), editing(), select(i), change(), edit(i), remove(i), icons }
export function wordLayer(layer, o) {
  const draw = () => {
    const tpl = o.tpl();
    layer.classList.toggle('edit', o.editing());
    layer.innerHTML = o.texts().map((t, i) => `<div class="tx ${o.editing() && i === o.sel() ? 'on' : ''}" data-i="${i}">${o.editing() && i === o.sel() ? `<button class="tx-x" aria-label="Xoá chữ">${o.icons.x}</button><span class="tx-s">${o.icons.scale}</span>` : ''}</div>`).join('');
    move(tpl);
  };
  const move = (tpl = o.tpl()) => layer.querySelectorAll('.tx').forEach((el) => {
    const b = boxOf(o.texts()[+el.dataset.i], tpl);
    el.style.cssText = `left:${(b.x / tpl.w) * 100}%;top:${(b.y / tpl.h) * 100}%;width:${(b.w / tpl.w) * 100}%;height:${(b.h / tpl.h) * 100}%`;
  });
  const pts = new Map();
  let act = null, tap = -1;
  const cur = () => o.texts()[o.sel()];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
  layer.onpointerdown = (e) => {
    if (e.target.closest('.tx-x')) return;
    if (!o.editing()) return;
    tap = -1;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = layer.getBoundingClientRect();
    if (pts.size === 2 && cur()) {
      const [a, b] = [...pts.values()];
      act = { kind: 'pinch', d: dist(a, b), size: cur().size };
      return;
    }
    if (pts.size > 1) return;
    const el = e.target.closest('.tx');
    if (e.target.closest('.tx-s')) {
      const c = { x: r.left + cur().x * r.width, y: r.top + cur().y * r.height };
      act = { kind: 'size', c, d: dist(c, { x: e.clientX, y: e.clientY }), size: cur().size };
    } else if (el) {
      const i = +el.dataset.i, was = i === o.sel();
      if (!was) o.select(i);
      act = { kind: 'move', was, i, x: cur().x, y: cur().y, px: e.clientX, py: e.clientY, r, moved: false };
    } else act = null;
  };
  layer.onpointermove = (e) => {
    if (!pts.has(e.pointerId) || !act || !cur()) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const t = cur();
    if (act.kind === 'move') {
      const dx = e.clientX - act.px, dy = e.clientY - act.py;
      if (!act.moved && Math.hypot(dx, dy) < 5) return;
      act.moved = true;
      t.x = clamp(act.x + dx / act.r.width, 0, 1);
      t.y = clamp(act.y + dy / act.r.height, 0, 1);
      if (Math.abs(t.x - 0.5) < 0.012) t.x = 0.5; // hút vào giữa
    } else if (act.kind === 'size') t.size = clamp((act.size * dist(act.c, { x: e.clientX, y: e.clientY })) / act.d, MIN, MAX);
    else { const [a, b] = [...pts.values()]; t.size = clamp((act.size * dist(a, b)) / act.d, MIN, MAX); }
    t.moved = true; // đã tự đặt chỗ: đổi khung không tự dời nữa
    move();
    o.change();
  };
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return;
    const a = act;
    act = null;
    if (e.type === 'pointerup' && a && a.kind === 'move' && a.was && !a.moved) tap = a.i; // chạm lại chữ đang chọn: sửa chữ (mở ở sự kiện click để iPhone bật bàn phím)
  };
  layer.onpointerup = up;
  layer.onpointercancel = up;
  layer.onclick = (e) => {
    if (tap >= 0) { const i = tap; tap = -1; o.edit(i); return; }
    if (e.target.closest('.tx-x')) { o.remove(o.sel()); return; }
    const el = e.target.closest('.tx');
    if (el && !o.editing()) o.open(+el.dataset.i);
  };
  return { draw, move };
}
