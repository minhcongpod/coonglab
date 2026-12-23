// Ảnh ghép thu nhỏ: tường khung ở trang chủ, dải khung, ô ảnh ghép ở trang Xuất, ảnh cuối của clip.
import { S, tplNow } from './state.js';
import { TEMPLATES, resolveTemplate } from './templates.js';
import { allTexts, ensureFonts, loadSample, renderComposite } from './render.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

// ----- khung lồng bộ ảnh đang làm; ô chưa có ảnh thì xám -----
const MAX = 120; // đủ cho mọi khung ở vài cỡ, mỗi ảnh chỉ ~5KB
const made = new Map(); // mọi thứ ảnh hưởng tới hình -> data URL
const words = (list) => (list && list.length ? JSON.stringify(list) : '');

/** @param {{texts?: Object[], empty?: string, slots?: Object[]}} o */
export function mini(id, px, { texts = [], empty = '#8e8e8e', slots = S.slots } = {}) {
  const t = resolveTemplate(id);
  const own = t.slots.map((_, i) => { const s = slots[i]; return s && s.photo ? s.photo.id + words(s.texts) : '-'; });
  const key = [id, px, empty, t.art ? t.art() : '', own, words(texts)].join('|');
  let url = made.get(key);
  if (!url) {
    const k = px / Math.max(t.w, t.h), c = newCanvas(Math.round(t.w * k), Math.round(t.h * k));
    renderComposite(c.getContext('2d'), { tpl: id, slots, texts }, { scale: k, quality: 'thumb', empty });
    url = c.toDataURL('image/jpeg', 0.85);
    freeCanvas(c);
    if (made.size >= MAX) made.delete(made.keys().next().value); // bỏ cái cũ nhất
    made.set(key, url);
  }
  return url;
}
export const sheetMini = () => mini(S.tpl, 120, { texts: S.texts });

// Ảnh ghép hiện tại, dùng cho 2 giây cuối của clip
export async function sheetCanvas() {
  const t = tplNow(), k = 1100 / Math.max(t.w, t.h);
  if (t.load) await t.load().catch(() => {});
  await ensureFonts(allTexts(S));
  const c = newCanvas(Math.round(t.w * k), Math.round(t.h * k));
  renderComposite(c.getContext('2d'), S, { scale: k });
  return c;
}

// ----- tường khung ở trang chủ: khung lồng ảnh mẫu -----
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
    await Promise.all([loadSample(), t.loadSmall && t.loadSmall().catch(() => { whole = false; })]);
    const k = WALL / t.w, at = TEMPLATES.indexOf(t), c = newCanvas(WALL, Math.round(t.h * k));
    renderComposite(c.getContext('2d'), { tpl: t.id, slots: [], texts: [] }, { scale: k, sample: true, shot: t.slots.length === 1 ? (at % 2) * 3 : at });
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
