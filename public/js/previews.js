// Ảnh ghép thu nhỏ: tường khung ở trang chủ, dải khung, ô ảnh ghép ở trang Xuất, bản in ở cuối clip.
import { S, tplNow } from './state.js';
import { TEMPLATES, resolveTemplate } from './templates.js';
import { allTexts, ensureFonts, renderComposite, renderSlot } from './render.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

// ----- khung lồng bộ ảnh đang làm; ô chưa có ảnh thì đen -----
const PIC = 760; // px, cạnh dài của từng ảnh ở đoạn kết clip (clip rộng 720)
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

// Cho đoạn kết của clip: { cv, pics }
// cv: cả bản in đúng cỡ in · pics: từng ảnh trong khung { x, y, w, h: chỗ của ô trên bản in, cv: riêng ảnh đó }, ô trống thì bỏ qua
export async function outroParts() {
  const t = tplNow(), cv = newCanvas(t.w, t.h);
  if (t.load) await t.load().catch(() => {});
  await ensureFonts(allTexts(S));
  renderComposite(cv.getContext('2d'), { ...S, qr: null });
  const pics = t.slots.flatMap((r, i) => {
    const s = S.slots[i];
    if (!s || !s.photo) return [];
    const k = PIC / Math.max(r.w, r.h), c = newCanvas(Math.round(r.w * k), Math.round(r.h * k));
    renderSlot(c.getContext('2d'), r, s, k);
    return [{ x: r.x, y: r.y, w: r.w, h: r.h, cv: c }];
  });
  return { cv, pics };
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
