// Ảnh của khách: mở file, thu nhỏ thành các cỡ cần dùng, trả bộ nhớ khi bỏ.
import { freeCanvas, newCanvas, toBlob, withImage } from './util.js';

const FULL = 3000, PREVIEW = 1400, THUMB = 200; // cạnh dài, px

// Bản sao thu nhỏ về cạnh dài tối đa max
export function scaleTo(src, max) {
  const s = Math.min(1, max / Math.max(src.width, src.height));
  const c = newCanvas(Math.max(1, Math.round(src.width * s)), Math.max(1, Math.round(src.height * s)));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

let nextId = 1;
// Bản đủ nét (hd) chỉ nằm ở dạng canvas lúc vừa chụp và lúc đang xuất; còn lại cất dạng JPEG, nhẹ hơn khoảng 10 lần.
//   hd = { cv: canvas hoặc null, blob: JPEG hoặc null, use: bao nhiêu chỗ đang dùng, dead: ảnh đã bỏ }
const PACK_MS = 1300; // đợi hiệu ứng chụp chạy xong mới nén, cho đỡ khựng
/** @returns {import('./state.js').Photo} */
export function makePhoto(canvas, blob = null) {
  const hd = { cv: canvas, blob, use: 0, dead: false, job: null };
  const p = { id: nextId++, w: canvas.width, h: canvas.height, hd, preview: scaleTo(canvas, PREVIEW), thumb: scaleTo(canvas, THUMB) };
  if (blob) rest(hd); else setTimeout(() => { if (!hd.dead) packed(p).catch((e) => console.warn('[ảnh] nén', e)); }, PACK_MS);
  return p;
}
const rest = (hd) => { if (hd.cv && !hd.use && (hd.blob || hd.dead)) { freeCanvas(hd.cv); hd.cv = null; } };
/** JPEG bản đủ nét @returns {Promise<Blob>} */
export async function packed({ hd }) {
  if (hd.blob) return hd.blob;
  if (!hd.job) {
    hd.use++; // đang nén thì đừng trả canvas
    hd.job = toBlob(hd.cv).then((b) => { hd.blob = b; }).finally(() => { hd.use--; hd.job = null; rest(hd); });
  }
  await hd.job;
  return hd.blob;
}
/** Mở bản đủ nét của các ảnh, chạy fn, rồi cất lại */
export async function withFull(photos, fn) {
  const list = [...new Set(photos.map((p) => p.hd))];
  list.forEach((hd) => { hd.use++; });
  try {
    for (const hd of list) if (!hd.cv) {
      const cv = await openRaw(hd.blob);
      if (hd.cv) freeCanvas(cv); else hd.cv = cv; // chỗ khác vừa mở xong trước
    }
    return await fn();
  } finally { list.forEach((hd) => { hd.use--; rest(hd); }); }
}
export const openRaw = (blob) => withImage(blob, (im) => scaleTo(im, FULL));
export const freePhoto = (p) => { p.hd.dead = true; rest(p.hd); [p.preview, p.thumb].forEach(freeCanvas); };

// Ảnh nhỏ dạng địa chỉ cho <img>, nhớ theo từng ảnh và tự mất cùng ảnh đó
const urls = new WeakMap();
export function photoThumb(photo) {
  if (!urls.has(photo)) urls.set(photo, photo.thumb.toDataURL('image/jpeg', 0.8));
  return urls.get(photo);
}
