// Ảnh của khách: mở file, thu nhỏ thành các cỡ cần dùng, trả bộ nhớ khi bỏ.
import { freeCanvas, newCanvas, withImage } from './util.js';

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
/** @returns {import('./state.js').Photo} */
export const makePhoto = (canvas) => ({ id: nextId++, full: canvas, preview: scaleTo(canvas, PREVIEW), thumb: scaleTo(canvas, THUMB) });
export const openPhoto = (file) => withImage(file, (im) => makePhoto(scaleTo(im, FULL)));
export const openRaw = (blob) => withImage(blob, (im) => scaleTo(im, FULL));
export const freePhoto = (p) => [p.full, p.preview, p.thumb].forEach(freeCanvas);

// Ảnh nhỏ dạng địa chỉ cho <img>, nhớ theo từng ảnh và tự mất cùng ảnh đó
const urls = new WeakMap();
export function photoThumb(photo) {
  if (!urls.has(photo)) urls.set(photo, photo.thumb.toDataURL('image/jpeg', 0.8));
  return urls.get(photo);
}
