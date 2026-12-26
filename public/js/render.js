// Vẽ thành phẩm (khung + ảnh) lên canvas. Dùng chung cho xem trước và xuất file.
import { drawQr, qrSpot } from './qr.js';
import { withFull } from './photo.js';
import { resolveTemplate } from './templates.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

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
  ctx.restore();
}

const box = (ctx, r, color) => { ctx.fillStyle = color; ctx.fillRect(r.x, r.y, r.w, r.h); };
/**
 * Vẽ ảnh ghép.
 * @param {{tpl: string, slots: Object[]}} st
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
  const spot = st.qr && qrSpot(tpl); // mã QR nằm trên cùng để luôn quét được
  if (spot) drawQr(ctx, st.qr.m, spot);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Riêng một ô r (chỉ ảnh, không có khung), phóng scale lần
export function renderSlot(ctx, r, s, scale) {
  ctx.setTransform(scale, 0, 0, scale, -r.x * scale, -r.y * scale);
  drawImageInSlot(ctx, r, s, s.photo.preview);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// File JPEG đúng cỡ in của khung
export async function exportBlob(st) {
  const tpl = resolveTemplate(st.tpl);
  if (tpl.load) await tpl.load(); // khung có hình: chờ bản đủ cỡ in
  const c = newCanvas(tpl.w, tpl.h);
  try {
    const used = st.slots.slice(0, tpl.slots.length).filter((s) => s && s.photo).map((s) => s.photo);
    await withFull(used, () => renderComposite(c.getContext('2d'), st, { quality: 'full' }));
    return await toBlob(c);
  } finally { freeCanvas(c); }
}
