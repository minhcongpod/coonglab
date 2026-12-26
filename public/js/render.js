// Vẽ thành phẩm (khung + ảnh + chữ) lên canvas. Dùng chung cho xem trước và xuất file.
import { drawQr, qrSpot } from './qr.js';
import { withFull } from './photo.js';
import { resolveTemplate } from './templates.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

// Font chữ ghép lên ảnh: đều có đủ dấu tiếng Việt. lh: độ cao dòng
export const FONTS = {
  sans: { css: '"Space Grotesk", sans-serif', weight: 700, lh: 1.25 },
  hand: { css: '"Patrick Hand", cursive', weight: 400, lh: 1.25 },
  dance: { css: '"Dancing Script", cursive', weight: 700, lh: 1.3 },
  pac: { css: '"Pacifico", cursive', weight: 400, lh: 1.7 },
  play: { css: '"Playfair Display", serif', weight: 700, lh: 1.35 },
  type: { css: '"Space Mono", monospace', weight: 700, lh: 1.4 },
};

/** @returns {import('./state.js').Slot} */
export const newSlot = (photo = null) => ({ photo, x: 0, y: 0, scale: 1 });

const limit = (v, m) => Math.max(-m, Math.min(m, v));
// Mức phóng và độ lệch (đã giới hạn) để ảnh luôn phủ kín ô
function slotGeom(r, s, img) {
  const k = Math.max(r.w / img.width, r.h / img.height) * s.scale;
  const over = Math.max(0, (img.height * k - r.h) / 2);
  // ảnh dọc đặt vào ô ngang (khách đổi khung): lấy phần hơi lệch lên trên để không cắt mất đầu
  const up = r.w > r.h && img.height > img.width ? over / 2 : 0;
  return { k, x: limit(s.x * r.w, Math.max(0, (img.width * k - r.w) / 2)), y: limit(s.y * r.h + up, over) };
}
function drawImageInSlot(ctx, r, s, img) {
  const g = slotGeom(r, s, img);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.translate(r.x + r.w / 2 + g.x, r.y + r.h / 2 + g.y);
  ctx.scale(g.k, g.k);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(-img.width / 2, -img.height / 2);
  ctx.drawImage(img, 0, 0);
  if (s.texts) s.texts.forEach((t) => drawText(ctx, t, { w: img.width, h: img.height })); // chữ riêng của ảnh này
  ctx.restore();
}

// Chữ: { text, font, color, x, y (tâm, 0..1), size (phần của bề ngang khung), rot (radian), bg }
// bg: 0 không nền | 1 nền đặc màu đang chọn, chữ tự đổi đen/trắng | 2 nền đen mờ, chữ màu đang chọn (giống story Facebook)
export function textMetrics(ctx, t, tpl) {
  const f = FONTS[t.font] || FONTS.sans;
  const size = t.size * tpl.w, lh = size * f.lh;
  ctx.font = `${f.weight} ${size}px ${f.css}`;
  const lines = String(t.text || ' ').split('\n');
  const ms = lines.map((l) => ctx.measureText(l));
  const px = t.bg ? size * 0.35 : 0, py = t.bg ? size * 0.06 : 0;
  const w = Math.max(...ms.map((m) => m.width)) + px * 2, h = lh * lines.length + py * 2;
  const asc = ms[0].fontBoundingBoxAscent || size * 0.95, desc = ms[0].fontBoundingBoxDescent || size * 0.25;
  return { lines, widths: ms.map((m) => m.width), size, lh, px, py, base: (lh - asc - desc) / 2 + asc, box: { x: t.x * tpl.w - w / 2, y: t.y * tpl.h - h / 2, w, h } };
}
const isLight = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 > 150; };
function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}
export function drawText(ctx, t, tpl) {
  ctx.save();
  const m = textMetrics(ctx, t, tpl), top = -m.box.h / 2 + m.py;
  ctx.translate(t.x * tpl.w, t.y * tpl.h);
  ctx.rotate(t.rot || 0);
  if (t.bg) {
    // nền ôm theo từng dòng, gộp thành một hình để chỗ chồng nhau không đậm hơn
    const r = m.size * 0.28;
    ctx.beginPath();
    m.lines.forEach((l, i) => {
      if (!l.trim()) return;
      const w = m.widths[i] + m.px * 2, y0 = top + i * m.lh - (i ? 0 : m.py), y1 = top + (i + 1) * m.lh + (i === m.lines.length - 1 ? m.py : 0);
      rr(ctx, -w / 2, y0, w, y1 - y0, r);
      if (i && m.lines[i - 1].trim()) { // lấp khe bo góc giữa hai dòng
        const k = Math.min(w, m.widths[i - 1] + m.px * 2);
        ctx.rect(-k / 2, y0 - r, k, r * 2);
      }
    });
    ctx.fillStyle = t.bg === 1 ? t.color : 'rgba(0,0,0,.5)';
    ctx.fill();
  }
  ctx.fillStyle = t.bg === 1 ? (isLight(t.color) ? '#000' : '#fff') : t.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  m.lines.forEach((l, i) => ctx.fillText(l, 0, top + i * m.lh + m.base));
  ctx.restore();
  return m.box;
}

const box = (ctx, r, color) => { ctx.fillStyle = color; ctx.fillRect(r.x, r.y, r.w, r.h); };
/**
 * Vẽ ảnh ghép.
 * @param {{tpl: string, slots: Object[], texts: Object[]}} st
 * @param {Object} opt
 * @param {number} [opt.scale] tỉ lệ so với cỡ in
 * @param {number} [opt.x] góc trái trên của vùng cần vẽ, để chỉ vẽ một phần bản in
 * @param {number} [opt.y]
 * @param {'full'|'preview'|'thumb'} [opt.quality] lấy bản ảnh nào; 'full' phải gọi trong withFull
 * @param {string} [opt.empty] màu ô chưa có ảnh
 * @param {number} [opt.mark] ô đang chụp, tô vàng
 */
export function renderComposite(ctx, st, { scale = 1, x = 0, y = 0, quality = 'preview', empty = '#000', mark = -1 } = {}) {
  const tpl = resolveTemplate(st.tpl);
  ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  ctx.clearRect(0, 0, tpl.w, tpl.h);
  const pic = (p) => (quality === 'full' ? p.hd.cv || p.preview : p[quality]);
  tpl.bg(ctx, tpl.w, tpl.h);
  tpl.slots.forEach((r, i) => {
    const s = st.slots[i];
    if (i === mark) box(ctx, r, '#ffcc00');
    else if (s && s.photo) drawImageInSlot(ctx, r, s, pic(s.photo));
    else box(ctx, r, empty);
  });
  tpl.fg(ctx, tpl.w, tpl.h);
  st.texts.forEach((t) => drawText(ctx, t, tpl));
  const spot = st.qr && qrSpot(tpl); // mã QR nằm trên cùng để luôn quét được
  if (spot) drawQr(ctx, st.qr.m, spot);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Riêng một ô r (ảnh và chữ của ảnh đó, không có khung), phóng scale lần
export function renderSlot(ctx, r, s, scale) {
  ctx.setTransform(scale, 0, 0, scale, -r.x * scale, -r.y * scale);
  drawImageInSlot(ctx, r, s, s.photo.preview);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Mọi chữ có trong bộ ảnh: chữ trên ảnh ghép và chữ riêng từng ảnh
export const allTexts = (st) => [...st.texts, ...st.slots.flatMap((s) => (s && s.texts) || [])];
// Tải font đúng những chữ đang dùng (Google chia font theo bộ ký tự)
export async function ensureFonts(texts = []) {
  if (!document.fonts) return;
  try {
    await Promise.all(texts.map((t) => { const f = FONTS[t.font] || FONTS.sans; return document.fonts.load(`${f.weight} 40px ${f.css}`, t.text || 'a'); }));
  } catch (e) { /* vẫn vẽ bằng font dự phòng */ }
}

// File JPEG đúng cỡ in của khung
export async function exportBlob(st) {
  await ensureFonts(allTexts(st));
  const tpl = resolveTemplate(st.tpl);
  if (tpl.load) await tpl.load(); // khung có hình: chờ bản đủ cỡ in
  const c = newCanvas(tpl.w, tpl.h);
  try {
    const used = st.slots.slice(0, tpl.slots.length).filter((s) => s && s.photo).map((s) => s.photo);
    await withFull(used, () => renderComposite(c.getContext('2d'), st, { quality: 'full' }));
    return await toBlob(c);
  } finally { freeCanvas(c); }
}
