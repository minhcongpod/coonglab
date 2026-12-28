// Khung khách tự tải lên (Figma 958:2191). Chỉ nằm trong máy họ (IndexedDB), không gửi lên máy chủ.
import { TEMPLATES, COUNTS, layoutSlots } from './templates.js';
import { freeCanvas, loadImage, newCanvas, toBlob } from './util.js';

const DB = 'coonglab';
const STORE = 'frames';
function db() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run(mode, fn) {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const tx = d.transaction(STORE, mode);
      const rq = fn(tx.objectStore(STORE));
      tx.oncomplete = () => ok(rq.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { d.close(); }
}

async function openFrame(blob) {
  const url = URL.createObjectURL(blob);
  try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

// Thứ tự chụp: hết một cột từ trên xuống rồi mới sang cột bên phải
function byColumn(slots) {
  const cols = [];
  [...slots].sort((a, b) => a.x - b.x).forEach((s) => {
    const c = cols[cols.length - 1];
    if (c && s.x < c[0].x + c[0].w / 2) c.push(s); else cols.push([s]);
  });
  return cols.flatMap((c) => c.sort((a, b) => a.y - b.y));
}

// rec → phần tử TEMPLATES. over = khung có ô trong suốt, vẽ đè lên ảnh; false: khung kiểu cũ (trước 28/12/2026) không có ô trong suốt, nằm dưới ảnh.
function toTemplate(rec, img) {
  const draw = (ctx, W, H) => ctx.drawImage(img, 0, 0, W, H);
  return {
    id: rec.id, name: rec.name, cat: 'mine', mine: true,
    w: rec.w, h: rec.h, slots: byColumn(rec.slots), // khung lưu từ trước còn xếp theo hàng ngang
    bg(ctx, W, H) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); if (!rec.over) draw(ctx, W, H); },
    fg(ctx, W, H) { if (rec.over) draw(ctx, W, H); },
  };
}

export const myFrames = () => TEMPLATES.filter((t) => t.mine);

export async function loadMyFrames() {
  let list = [];
  try { list = await run('readonly', (s) => s.getAll()); } catch (e) { return; } // chế độ ẩn danh có thể chặn
  list.sort((a, b) => a.ts - b.ts);
  for (const rec of list) {
    try {
      const img = await openFrame(new Blob([rec.data], { type: rec.type }));
      if (!TEMPLATES.some((t) => t.id === rec.id)) TEMPLATES.unshift(toTemplate(rec, img));
    } catch (e) { /* bỏ qua khung hỏng */ }
  }
}

export async function removeFrame(id) {
  const i = TEMPLATES.findIndex((t) => t.id === id);
  if (i >= 0) TEMPLATES.splice(i, 1);
  await run('readwrite', (s) => s.delete(id)).catch(() => {}); // chế độ ẩn danh: khung vốn không lưu được
}

// ----- tìm ô ảnh từ vùng trong suốt -----
function findSlots(cv) {
  const k = 4; // dò trên bản thu nhỏ 4 lần
  const w = cv.width / k, h = cv.height / k;
  const c = newCanvas(w, h);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(cv, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  freeCanvas(c);
  const m = new Uint8Array(w * h);
  let total = 0;
  for (let i = 0; i < m.length; i++) if (d[i * 4 + 3] < 128) { m[i] = 1; total++; }
  if (total < w * h * 0.02) return null; // không có ô trong suốt
  if (total > w * h * 0.985) throw new Error('empty');

  // 1. Bố cục mẫu nào trùng phần lớn với vùng trong suốt (so trước, vì bước 2 đánh dấu lên m)
  const like = COUNTS.map(layoutSlots).filter((L) => {
    if (L.w !== cv.width || L.h !== cv.height) return false;
    let inter = 0, area = 0, ok = true;
    for (const s of L.slots) {
      const x0 = Math.round(s.x / k), y0 = Math.round(s.y / k), x1 = Math.round((s.x + s.w) / k), y1 = Math.round((s.y + s.h) / k);
      let hit = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) hit += m[yy * w + xx];
      const a = (x1 - x0) * (y1 - y0);
      if (hit < a * 0.5) ok = false;
      inter += hit; area += a;
    }
    return ok && inter / (area + total - inter) > 0.7; // lọc thô, bước 3 mới xét kỹ
  });

  // 2. Mỗi mảng trong suốt đủ lớn là một ô
  const out = [], bits = []; // bits: cả những mẩu nhỏ
  const st = new Int32Array(w * h);
  for (let i = 0; i < m.length; i++) {
    if (m[i] !== 1) continue;
    let sp = 0, cnt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    st[sp++] = i; m[i] = 2;
    while (sp) {
      const p = st[--sp], px = p % w, py = (p / w) | 0;
      cnt++;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (py < y0) y0 = py; if (py > y1) y1 = py;
      if (px > 0 && m[p - 1] === 1) { m[p - 1] = 2; st[sp++] = p - 1; }
      if (px < w - 1 && m[p + 1] === 1) { m[p + 1] = 2; st[sp++] = p + 1; }
      if (py > 0 && m[p - w] === 1) { m[p - w] = 2; st[sp++] = p - w; }
      if (py < h - 1 && m[p + w] === 1) { m[p + w] = 2; st[sp++] = p + w; }
    }
    // nới 1 điểm mỗi bên để không hở viền
    const ax = Math.max(0, (x0 - 1) * k), ay = Math.max(0, (y0 - 1) * k);
    const box = { x: ax, y: ay, w: Math.min(cv.width, (x1 + 2) * k) - ax, h: Math.min(cv.height, (y1 + 2) * k) - ay };
    bits.push(box);
    if (cnt >= w * h * 0.015) out.push(box);
  }
  // 3. Hình trang trí cắt ngang ô: các mảnh nằm gọn trong từng ô của một bố cục mẫu, gộp lại vừa bằng ô đó thì là một ô
  const PAD = 40, mid = (b, s, x, w) => b[x] + b[w] / 2 > s[x] - PAD && b[x] + b[w] / 2 < s[x] + s[w] + PAD && b[w] < s[w] * 1.25;
  const inside = (b, s) => mid(b, s, 'x', 'w') && mid(b, s, 'y', 'h');
  const join = (s) => {
    const l = bits.filter((b) => inside(b, s)), x0 = Math.min(...l.map((b) => b.x)), y0 = Math.min(...l.map((b) => b.y));
    return { x: x0, y: y0, w: Math.max(...l.map((b) => b.x + b.w)) - x0, h: Math.max(...l.map((b) => b.y + b.h)) - y0 };
  };
  for (const { slots } of like) {
    if (slots.length === 1 && out.length > 1) continue; // nhiều ô xếp sát nhau cũng giống một ô to
    if (!out.every((b) => slots.filter((s) => inside(b, s)).length === 1)) continue; // mảnh nằm giữa hai ô mẫu: bố cục riêng của khách
    const whole = slots.map(join);
    if (whole.every((b, i) => b.w > slots[i].w * 0.85 && b.h > slots[i].h * 0.85)) return whole;
  }
  if (!out.length) return null;
  return byColumn(out).slice(0, 8);
}

/** Thêm một khung, trả về id. Báo lỗi khi không mở được, sai tỉ lệ 10 × 15 hoặc không có ô trong suốt. */
let made = 0;
export async function addFrame(file) {
  const img = await openFrame(file);
  const iw = img.naturalWidth, ih = img.naturalHeight, land = iw > ih;
  const W = land ? 1800 : 1200, H = land ? 1200 : 1800;
  if (Math.abs((iw / ih) / (W / H) - 1) > 0.03) throw new Error('ratio');
  const cv = newCanvas(W, H);
  cv.getContext('2d').drawImage(img, 0, 0, W, H);
  const slots = findSlots(cv);
  if (!slots) throw new Error('no-slot');
  const rec = {
    id: `mine-${Date.now().toString(36)}${made++}`,
    name: (file.name || '').replace(/\.[^.]+$/, '').slice(0, 40) || 'Khung của bạn',
    w: W, h: H, slots, over: true, type: 'image/png', data: await (await toBlob(cv, 'image/png')).arrayBuffer(), ts: Date.now(),
  };
  // máy không cho lưu (ẩn danh, hết chỗ) thì vẫn dùng được tới khi đóng app
  await run('readwrite', (s) => s.put(rec)).then(() => navigator.storage?.persist?.()).catch((e) => console.warn('[khung] không lưu được', e));
  TEMPLATES.unshift(toTemplate(rec, cv));
  return rec.id;
}
