// Vẽ thành phẩm (khung + ảnh + màu + chữ) lên canvas. Dùng chung cho xem trước và xuất file.
import { resolveTemplate, YELLOW } from './templates.js';
import { buildLook, getLooked } from './imageproc.js';

export const FONTS = {
  sans: { label: 'Không chân', css: '"Space Grotesk", sans-serif', weight: 700 },
  hand: { label: 'Viết tay', css: '"Patrick Hand", cursive', weight: 400 },
  type: { label: 'Máy chữ', css: '"Space Mono", monospace', weight: 400 },
};

export function newSlot(photo = null) {
  return { photo, x: 0, y: 0, scale: 1, rot: 0, straighten: 0, rot90: 0, flipH: false, flipV: false };
}

// Ảnh mẫu tự vẽ (cho ảnh thu nhỏ của khung)
let sample = null;
export function samplePhoto() {
  if (sample) return sample;
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 600;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 600, 600);
  grd.addColorStop(0, '#3b2a1e');
  grd.addColorStop(0.55, '#8a5a34');
  grd.addColorStop(1, '#e0b072');
  g.fillStyle = grd;
  g.fillRect(0, 0, 600, 600);
  const dots = [[120, 110, 70, '#ffd98a'], [470, 90, 50, '#fff0c4'], [300, 60, 34, '#ffc66b'], [540, 260, 60, '#ffb35a'], [80, 300, 40, '#ffe1a3']];
  for (const [x, y, r, col] of dots) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // cốc cà phê
  g.fillStyle = '#f4ece0';
  g.beginPath();
  g.ellipse(300, 470, 150, 40, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fbf6ee';
  g.fillRect(220, 330, 160, 130);
  g.beginPath();
  g.ellipse(300, 460, 80, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#5a3520';
  g.beginPath();
  g.ellipse(300, 332, 80, 20, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#fbf6ee';
  g.lineWidth = 16;
  g.beginPath();
  g.arc(392, 392, 32, -Math.PI / 2, Math.PI / 2);
  g.stroke();
  sample = c;
  return c;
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

export function textMetrics(ctx, t, tpl) {
  const f = FONTS[t.font] || FONTS.sans;
  const size = t.size * tpl.w;
  ctx.font = `${f.weight} ${size}px ${f.css}`;
  const lines = String(t.text || ' ').split('\n');
  const lh = size * 1.18;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pad = t.bg ? size * 0.35 : size * 0.12;
  const bw = w + pad * 2;
  const bh = lh * lines.length + pad * 2 - (lh - size);
  const cx = t.x * tpl.w;
  const cy = t.y * tpl.h;
  return { lines, size, lh, w, pad, box: { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh }, f };
}

function drawText(ctx, t, tpl) {
  const m = textMetrics(ctx, t, tpl);
  const { box, pad, lines, size, lh, f } = m;
  ctx.save();
  if (t.bg) {
    ctx.fillStyle = t.bg;
    const rr = Math.min(size * 0.3, box.h / 2);
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(box.x, box.y, box.w, box.h, rr) : ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill();
  }
  ctx.fillStyle = t.color;
  ctx.font = `${f.weight} ${size}px ${f.css}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = t.align;
  const x = t.align === 'left' ? box.x + pad : t.align === 'right' ? box.x + box.w - pad : box.x + box.w / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, box.y + pad + i * lh - size * 0.05));
  ctx.restore();
  return box;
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

export async function ensureFonts() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('700 40px "Space Grotesk"'),
      document.fonts.load('500 40px "Space Grotesk"'),
      document.fonts.load('400 40px "Patrick Hand"', 'Cà phê'),
      document.fonts.load('400 40px "Space Mono"', 'Cà phê'),
    ]);
  } catch (e) {
    /* vẫn vẽ bằng font dự phòng */
  }
}

export async function exportBlob(st, type = 'image/jpeg') {
  await ensureFonts();
  const tpl = resolveTemplate(st.tpl, st.ratio);
  const c = document.createElement('canvas');
  c.width = tpl.w;
  c.height = tpl.h;
  const ctx = c.getContext('2d');
  renderComposite(ctx, { ...st, selText: -1 }, { scale: 1, quality: 'full' });
  const blob = await new Promise((res) => c.toBlob(res, type, 0.95));
  return { blob, tpl, canvas: c };
}
