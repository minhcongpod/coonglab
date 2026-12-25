// Ảnh ghép thu nhỏ: tường khung ở trang chủ, dải khung, ô ảnh ghép ở trang Xuất, bản in ở cuối clip.
import { S, tplNow } from './state.js';
import { TEMPLATES, resolveTemplate } from './templates.js';
import { allTexts, ensureFonts, renderComposite } from './render.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

// ----- khung lồng bộ ảnh đang làm; ô chưa có ảnh thì đen -----
const NEAR = 800; // px, bề ngang ô phóng to ở cuối clip (clip rộng 720)
const MAX = 120; // đủ cho mọi khung ở vài cỡ, mỗi ảnh chỉ ~5KB
const made = new Map(); // mọi thứ ảnh hưởng tới hình -> data URL
const words = (list) => (list && list.length ? JSON.stringify(list) : '');

/** @param {{texts?: Object[], empty?: string, mark?: number, bare?: boolean}} o mark: ô đang chụp, tô vàng · bare: không lồng ảnh, mọi ô màu đen */
export function mini(id, px, { texts = [], empty = '#000', mark = -1, bare = false } = {}) {
  const t = resolveTemplate(id), slots = bare ? [] : S.slots;
  const own = t.slots.map((_, i) => { const s = slots[i]; return s && s.photo ? s.photo.id + words(s.texts) : '-'; });
  const key = [id, px, empty, mark, t.art ? t.art() : '', own, words(texts)].join('|');
  let url = made.get(key);
  if (!url) {
    const k = px / Math.max(t.w, t.h), c = newCanvas(Math.round(t.w * k), Math.round(t.h * k));
    renderComposite(c.getContext('2d'), { tpl: id, slots, texts }, { scale: k, quality: 'thumb', empty, mark });
    url = c.toDataURL('image/jpeg', 0.85);
    freeCanvas(c);
    if (made.size >= MAX) made.delete(made.keys().next().value); // bỏ cái cũ nhất
    made.set(key, url);
  }
  return url;
}
export const sheetMini = () => mini(S.tpl, 120, { texts: S.texts, empty: '#000' });

// Bản in cho phần cuối của clip: { cv, spot, near }
// cv: cả bản in đúng cỡ in · spot: ô chứa tấm có đoạn clip này (cùng đơn vị với cv) · near: riêng ô đó vẽ to cho nét khi phóng kín khung hình
export async function sheetCanvas(clip) {
  const t = tplNow(), st = { ...S, qr: null };
  if (t.load) await t.load().catch(() => {});
  await ensureFonts(allTexts(S));
  const has = (test) => t.slots.reduce((at, _, i) => (S.slots[i] && S.slots[i].photo && test(S.slots[i]) ? i : at), -1);
  let i = has((s) => s.clip === clip);
  if (i < 0) i = Math.max(0, has(() => true));
  const spot = t.slots[i], k = NEAR / spot.w;
  const cv = newCanvas(t.w, t.h), near = newCanvas(NEAR, Math.round(spot.h * k));
  renderComposite(cv.getContext('2d'), st);
  renderComposite(near.getContext('2d'), st, { scale: k, x: spot.x, y: spot.y });
  return { cv, spot, near };
}

// ----- tường khung ở trang chủ: ô ảnh để đen như nền -----
const WALL = 500; // px, đủ nét cho màn hình 3x
const wall = new Map(); // khoá -> blob URL
const wallKey = (t) => `${t.id}/${t.slots.length}`; // khung của khách đổi được số ảnh
let queue = Promise.resolve();
export const wallReady = (t) => wall.get(wallKey(t));
// Vẽ lần lượt từng khung, nhường máy giữa hai khung để không khựng lúc mở app
export function wallThumb(t) {
  const job = queue.then(async () => {
    if (wallReady(t)) return wallReady(t);
    let whole = true;
    if (t.loadSmall) await t.loadSmall().catch(() => { whole = false; });
    const k = WALL / t.w, c = newCanvas(WALL, Math.round(t.h * k));
    renderComposite(c.getContext('2d'), { tpl: t.id, slots: [], texts: [] }, { scale: k, empty: '#000' });
    const blob = await toBlob(c, 'image/jpeg', 0.88);
    freeCanvas(c);
    const url = URL.createObjectURL(blob);
    if (whole) wall.set(wallKey(t), url);
    else setTimeout(() => URL.revokeObjectURL(url), 10000); // thiếu hình khung: chỉ hiện tạm, lần sau vẽ lại
    return url;
  });
  queue = job.catch(() => {});
  return job;
}
// Khung của khách đã xoá hoặc đổi số ảnh: trả các ảnh không còn dùng
export function trimWall() {
  const used = new Set(TEMPLATES.map(wallKey));
  [...wall].forEach(([k, url]) => { if (!used.has(k)) { URL.revokeObjectURL(url); wall.delete(k); } });
}
