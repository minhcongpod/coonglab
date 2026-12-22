// Vẽ thành phẩm (khung + ảnh + màu + chữ) lên canvas. Dùng chung cho xem trước và xuất file.
import { resolveTemplate, YELLOW } from './templates.js';
import { buildLook, getLooked } from './imageproc.js';

// Font chữ ghép lên ảnh: đều có đủ dấu tiếng Việt. lh: độ cao dòng
export const FONTS = {
  sans: { css: '"Space Grotesk", sans-serif', weight: 700, lh: 1.25 },
  hand: { css: '"Patrick Hand", cursive', weight: 400, lh: 1.25 },
  dance: { css: '"Dancing Script", cursive', weight: 700, lh: 1.3 },
  pac: { css: '"Pacifico", cursive', weight: 400, lh: 1.7 },
  play: { css: '"Playfair Display", serif', weight: 700, lh: 1.35 },
  type: { css: '"Space Mono", monospace', weight: 700, lh: 1.4 },
};

export function newSlot(photo = null) {
  return { photo, x: 0, y: 0, scale: 1, rot: 0, straighten: 0, rot90: 0, flipH: false, flipV: false };
}

// Ảnh mẫu trong khung (cùng ảnh với thiết kế Figma). Chưa tải xong thì vẽ nền xám.
let sample = null;
let blank = null;
export function samplePhoto() {
  if (sample) return sample;
  if (!blank) {
    blank = document.createElement('canvas');
    blank.width = 60; blank.height = 80;
    const g = blank.getContext('2d');
    g.fillStyle = '#2c2c2c';
    g.fillRect(0, 0, 60, 80);
  }
  return blank;
}
export function loadSample() {
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => { sample = im; ok(); };
    im.onerror = () => ok();
    im.src = '/img/mau.jpg';
  });
}

// Tính hệ số phóng và độ lệch (đã giới hạn) để ảnh luôn phủ kín ô, kể cả khi xoay.
export function slotGeom(r, s, img) {
  const q = ((s.rot90 % 4) + 4) % 4;
  const iw = q % 2 ? img.height : img.width;
  const ih = q % 2 ? img.width : img.height;
  const t = ((s.rot + s.straighten) * Math.PI) / 180;
  const cs = Math.abs(Math.cos(t));
  const sn = Math.abs(Math.sin(t));
  // phóng tối thiểu để ô xoay nằm gọn trong ảnh
  const ax = (r.w / 2) * cs + (r.h / 2) * sn;
  const ay = (r.w / 2) * sn + (r.h / 2) * cs;
  const kMin = Math.max((2 * ax) / iw, (2 * ay) / ih);
  const k = kMin * s.scale;
  const dw = iw * k;
  const dh = ih * k;
  // độ lệch tâm ảnh, đổi sang hệ toạ độ của ảnh rồi giới hạn
  let ox = s.x * r.w;
  let oy = s.y * r.h;
  const c = Math.cos(t);
  const n = Math.sin(t);
  let ux = c * ox + n * oy;
  let uy = -n * ox + c * oy;
  const mx = Math.max(0, dw / 2 - ax);
  const my = Math.max(0, dh / 2 - ay);
  ux = Math.max(-mx, Math.min(mx, ux));
  uy = Math.max(-my, Math.min(my, uy));
  ox = c * ux - n * uy;
  oy = n * ux + c * uy;
  return { q, t, k, x: ox / r.w, y: oy / r.h };
}

function drawImageInSlot(ctx, r, s, img) {
  const g = slotGeom(r, s, img);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.translate(r.x + r.w / 2 + g.x * r.w, r.y + r.h / 2 + g.y * r.h);
  ctx.rotate(g.q * (Math.PI / 2) + g.t);
  // k tính theo kích thước sau xoay 90°; ảnh vẽ theo kích thước gốc nên dùng cùng k
  ctx.scale(g.k * (s.flipH ? -1 : 1), g.k * (s.flipV ? -1 : 1));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

function drawPlaceholder(ctx, r, n) {
  ctx.save();
  ctx.fillStyle = '#2c2c2c';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const m = Math.min(r.w, r.h);
  ctx.strokeStyle = 'rgba(255,255,255,.45)';
  ctx.lineWidth = m * 0.02;
  ctx.lineCap = 'round';
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2 - m * 0.04;
  const L = m * 0.08;
  ctx.beginPath();
  ctx.moveTo(cx - L, cy);
  ctx.lineTo(cx + L, cy);
  ctx.moveTo(cx, cy - L);
  ctx.lineTo(cx, cy + L);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.font = `500 ${m * 0.065}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`Ô ${n} · chạm để thêm ảnh`, cx, cy + L + m * 0.11);
  ctx.restore();
}

// Chữ: { text, font, color, x, y (tâm, 0..1), size (phần của bề ngang khung) }
export function textMetrics(ctx, t, tpl) {
  const f = FONTS[t.font] || FONTS.sans;
  const size = t.size * tpl.w, lh = size * f.lh;
  ctx.font = `${f.weight} ${size}px ${f.css}`;
  const lines = String(t.text || ' ').split('\n');
  const ms = lines.map((l) => ctx.measureText(l));
  const w = Math.max(...ms.map((m) => m.width)), h = lh * lines.length;
  const asc = ms[0].fontBoundingBoxAscent || size * 0.95, desc = ms[0].fontBoundingBoxDescent || size * 0.25;
  return { lines, lh, base: (lh - asc - desc) / 2 + asc, box: { x: t.x * tpl.w - w / 2, y: t.y * tpl.h - h / 2, w, h } };
}
export function drawText(ctx, t, tpl) {
  ctx.save();
  const m = textMetrics(ctx, t, tpl);
  ctx.fillStyle = t.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  m.lines.forEach((l, i) => ctx.fillText(l, t.x * tpl.w, m.box.y + i * m.lh + m.base));
  ctx.restore();
  return m.box;
}

// st: trạng thái app. opt: { scale, quality: 'preview'|'full'|'thumb', guides, sample }
export function renderComposite(ctx, st, opt = {}) {
  const tpl = resolveTemplate(st.tpl, st.ratio);
  const scale = opt.scale || 1;
  const look = buildLook(st.preset, st.intensity, st.adj);
  const which = opt.quality === 'full' ? 'full' : opt.quality === 'thumb' ? 'thumb' : 'preview';
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, tpl.w, tpl.h);
  tpl.bg(ctx, tpl.w, tpl.h);
  tpl.slots.forEach((r, i) => {
    const s = st.slots[i];
    if (s && s.photo) {
      drawImageInSlot(ctx, r, s, getLooked(s.photo, which, look));
    } else if (opt.gray) {
      ctx.fillStyle = '#8e8e8e';
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } else if (opt.sample) {
      drawImageInSlot(ctx, r, newSlot(), samplePhoto());
    } else if (opt.guides) {
      drawPlaceholder(ctx, r, i + 1);
    } else {
      ctx.fillStyle = '#d8d3c8';
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
  });
  tpl.fg(ctx, tpl.w, tpl.h, { date: st.date });
  const boxes = (st.texts || []).map((t) => drawText(ctx, t, tpl));
  if (opt.guides) {
    const lw = 2.5 / scale;
    const r = tpl.slots[st.sel];
    if (r && st.selText < 0 && tpl.slots.length > 1) {
      ctx.strokeStyle = YELLOW;
      ctx.lineWidth = lw * 1.6;
      ctx.strokeRect(r.x + lw, r.y + lw, r.w - lw * 2, r.h - lw * 2);
    }
    if (st.selText >= 0 && boxes[st.selText]) {
      const b = boxes[st.selText];
      ctx.save();
      ctx.strokeStyle = YELLOW;
      ctx.lineWidth = lw;
      ctx.setLineDash([8 / scale, 6 / scale]);
      ctx.strokeRect(b.x - lw * 2, b.y - lw * 2, b.w + lw * 4, b.h + lw * 4);
      ctx.restore();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { tpl, boxes };
}

// Tải font đúng những chữ đang dùng (Google chia font theo bộ ký tự)
export async function ensureFonts(texts = []) {
  if (!document.fonts) return;
  try {
    await Promise.all(texts.map((t) => { const f = FONTS[t.font] || FONTS.sans; return document.fonts.load(`${f.weight} 40px ${f.css}`, t.text || 'a'); }));
  } catch (e) { /* vẫn vẽ bằng font dự phòng */ }
}

export async function exportBlob(st, type = 'image/jpeg') {
  await ensureFonts(st.texts);
  const tpl = resolveTemplate(st.tpl, st.ratio);
  const c = document.createElement('canvas');
  c.width = tpl.w;
  c.height = tpl.h;
  const ctx = c.getContext('2d');
  renderComposite(ctx, { ...st, selText: -1 }, { scale: 1, quality: 'full' });
  const blob = await new Promise((res) => c.toBlob(res, type, 0.95));
  return { blob, tpl, canvas: c };
}
