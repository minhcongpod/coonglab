// Khung người dùng tự tải lên. Chỉ nằm trong máy họ (IndexedDB), không gửi lên máy chủ.
import { TEMPLATES, COUNTS, layoutSlots } from './templates.js';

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

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function loadImg(blob) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = () => { ok(im); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('decode')); };
    im.src = url;
  });
}

// rec → phần tử TEMPLATES. over = khung có ô trong suốt, vẽ đè lên ảnh; ngược lại khung nằm dưới, ảnh đặt lên trên.
function toTemplate(rec, img) {
  const draw = (ctx, W, H) => ctx.drawImage(img, 0, 0, W, H);
  return {
    id: rec.id, name: rec.name, cat: 'mine', mine: true, solid: !rec.over, // solid: không có ô trong suốt, vị trí ảnh theo khung mẫu
    size: rec.w > rec.h ? '15 × 10 cm' : '10 × 15 cm',
    w: rec.w, h: rec.h, slots: rec.slots,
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
      const img = await loadImg(new Blob([rec.data], { type: rec.type }));
      if (!TEMPLATES.some((t) => t.id === rec.id)) TEMPLATES.unshift(toTemplate(rec, img));
    } catch (e) { /* bỏ qua khung hỏng */ }
  }
}

export async function removeFrame(id) {
  await run('readwrite', (s) => s.delete(id));
  const i = TEMPLATES.findIndex((t) => t.id === id);
  if (i >= 0) TEMPLATES.splice(i, 1);
}

// ----- tìm ô ảnh từ vùng trong suốt -----
function findSlots(cv) {
  const k = 4; // dò trên bản thu nhỏ 4 lần
  const w = cv.width / k, h = cv.height / k;
  const c = canvas(w, h);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(cv, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h);
  let total = 0;
  for (let i = 0; i < m.length; i++) if (d[i * 4 + 3] < 128) { m[i] = 1; total++; }
  if (total < w * h * 0.02) return null; // không có ô trong suốt
  if (total > w * h * 0.985) throw new Error('empty');

  // 1. Khớp một trong 4 bố cục mẫu thì dùng đúng toạ độ mẫu (kể cả khi có hình trang trí lấn vào ô)
  let best = null;
  for (const n of COUNTS) {
    const L = layoutSlots(n);
    if (L.w !== cv.width || L.h !== cv.height) continue;
    let inter = 0, area = 0, ok = true;
    for (const s of L.slots) {
      const x0 = Math.round(s.x / k), y0 = Math.round(s.y / k), x1 = Math.round((s.x + s.w) / k), y1 = Math.round((s.y + s.h) / k);
      let hit = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) hit += m[yy * w + xx];
      const a = (x1 - x0) * (y1 - y0);
      if (hit < a * 0.5) ok = false;
      inter += hit; area += a;
    }
    const iou = inter / (area + total - inter);
    if (ok && iou > 0.85 && (!best || iou > best.iou)) best = { iou, slots: L.slots };
  }
  if (best) return best.slots;

  // 2. Bố cục riêng: mỗi mảng trong suốt đủ lớn là một ô
  const out = [];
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
    if (cnt < w * h * 0.015) continue;
    // nới 1 điểm mỗi bên để không hở viền
    const ax = Math.max(0, (x0 - 1) * k), ay = Math.max(0, (y0 - 1) * k);
    out.push({ x: ax, y: ay, w: Math.min(cv.width, (x1 + 2) * k) - ax, h: Math.min(cv.height, (y1 + 2) * k) - ay });
  }
  if (!out.length) return null;
  // thứ tự chụp: trên → dưới, trái → phải
  out.sort((a, b) => a.y - b.y);
  const rows = [];
  out.forEach((s) => {
    const r = rows[rows.length - 1];
    if (r && s.y < r[0].y + r[0].h / 2) r.push(s); else rows.push([s]);
  });
  return rows.flatMap((r) => r.sort((a, b) => a.x - b.x)).slice(0, 8);
}

// Mã lỗi: decode (không mở được), ratio (sai tỉ lệ 10×15), empty (ảnh trong suốt hoàn toàn), store (máy không cho lưu)
// n: số ảnh dùng khi khung không có ô trong suốt (theo tab đang chọn)
export async function addFrame(file, n) {
  const img = await loadImg(file);
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const land = iw > ih;
  const W = land ? 1800 : 1200, H = land ? 1200 : 1800;
  if (Math.abs((iw / ih) / (W / H) - 1) > 0.03) throw new Error('ratio');
  const cv = canvas(W, H);
  cv.getContext('2d').drawImage(img, 0, 0, W, H);
  let slots = findSlots(cv);
  const over = !!slots;
  if (!slots) {
    slots = layoutSlots(land ? 2 : n === 2 ? 4 : n).slots;
  }
  const type = over ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((ok) => cv.toBlob(ok, type, 0.93));
  const rec = {
    id: `mine-${Date.now().toString(36)}`,
    name: (file.name || '').replace(/\.[^.]+$/, '').slice(0, 40) || 'Khung của tôi',
    w: W, h: H, slots, over, type, data: await blob.arrayBuffer(), ts: Date.now(),
  };
  try { await run('readwrite', (s) => s.put(rec)); } catch (e) { throw new Error('store'); }
  try { navigator.storage?.persist?.(); } catch (e) { /* không bắt buộc */ }
  TEMPLATES.unshift(toTemplate(rec, cv));
  return rec.id;
}

// Đổi số ảnh của khung không có ô trong suốt (chỉ giữa các bố cục cùng chiều giấy)
export async function setFrameCount(id, n) {
  const i = TEMPLATES.findIndex((t) => t.id === id);
  const t = TEMPLATES[i];
  const L = layoutSlots(n);
  if (!t || !t.solid || L.w !== t.w || L.h !== t.h) return false;
  const rec = await run('readonly', (st) => st.get(id));
  rec.slots = L.slots;
  await run('readwrite', (st) => st.put(rec));
  t.slots = L.slots;
  return true;
}
