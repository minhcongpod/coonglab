// Trạng thái của app và các ô ảnh. Không đụng tới giao diện.
import { DEFAULT_TPL, resolveTemplate } from './templates.js';
import { newSlot } from './render.js';
import { freePhoto } from './photo.js';

/**
 * Một tấm ảnh. raw, params, auto chỉ có ở ảnh chụp đã làm đẹp, để trang Xuất chỉnh lại từ ảnh gốc.
 * @typedef {Object} Photo
 * @property {number} id
 * @property {HTMLCanvasElement} full     bản đủ nét để in
 * @property {HTMLCanvasElement} preview  cạnh dài 1400, để xem
 * @property {HTMLCanvasElement} thumb    cạnh dài 200, cho các dải ảnh
 * @property {Promise<Blob>} [raw]        JPEG gốc của camera, chưa lọc
 * @property {Object<string, number>} [params] mức các bộ lọc đang áp
 * @property {boolean} [auto]             đang bật Auto
 * @property {Float32Array[]} [faces]     điểm mốc khuôn mặt, theo tỉ lệ 0..1
 */
/**
 * Chữ trên ảnh. Vị trí và cỡ tính theo tỉ lệ khung.
 * @typedef {{text: string, font: string, color: string, x: number, y: number, size: number, rot: number, bg: 0|1|2, moved?: boolean}} Word
 */
/**
 * Một ô của khung. x, y, scale: cách cắt ảnh trong ô.
 * @typedef {{photo: Photo|null, x: number, y: number, scale: number, texts?: Word[], clip?: Object}} Slot
 */
/**
 * @typedef {Object} Template
 * @property {string} id
 * @property {string} name
 * @property {string} cat 'newyear' | 'basic' | 'mine'
 * @property {number} w
 * @property {number} h
 * @property {{x: number, y: number, w: number, h: number}[]} slots
 * @property {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} bg  vẽ dưới ảnh
 * @property {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} fg  vẽ đè lên ảnh
 * @property {() => Promise<void>} [loadSmall] tải hình khung bản nhỏ
 * @property {() => Promise<void>} [load]      tải hình khung bản đủ cỡ in
 * @property {() => 0|1|2} [art]               0 chưa tải, 1 có bản nhỏ, 2 có bản đủ cỡ
 */

/** @type {{view: string, tpl: string, tplCat: string, slots: Slot[], texts: Word[], qr: {id: string, m: number[][]}|null}} */
export const S = {
  view: 'home',
  tpl: DEFAULT_TPL,
  tplCat: 'all', // tab đang chọn ở trang chủ
  slots: [],
  texts: [], // chữ trên ảnh ghép; chữ riêng của một ảnh nằm trong slot.texts
  qr: null, // { id, m } mã QR của link xem ảnh, xem share.js; null thì ảnh không có mã
};

export const tplNow = () => resolveTemplate(S.tpl);
export const nSlots = () => tplNow().slots.length;

// Không bao giờ cắt bớt S.slots: đổi sang khung ít ô hơn rồi đổi lại thì ảnh vẫn còn.
export function ensureSlots() {
  for (let i = 0, n = nSlots(); i < n; i++) if (!S.slots[i]) S.slots[i] = newSlot();
}
export function firstEmpty(from = 0) {
  ensureSlots();
  const n = nSlots();
  for (let i = 0; i < n; i++) {
    const k = (from + i) % n;
    if (!S.slots[k].photo) return k;
  }
  return -1;
}
export const hasPhotos = () => S.slots.slice(0, nSlots()).some((s) => s && s.photo);

// Đặt ảnh vào ô, trả bộ nhớ của ảnh cũ
export function putPhoto(i, photo) {
  const old = S.slots[i] && S.slots[i].photo;
  S.slots[i] = newSlot(photo);
  if (old) freePhoto(old);
  return S.slots[i];
}

// ô mà màn chụp sẽ mở
let camSlot = 0;
export const camTarget = (i) => { camSlot = i; }; // -1: đủ ảnh rồi, mở ra xem cả khung
export const getCamSlot = () => camSlot;

// Bỏ cả bộ ảnh đang làm (ảnh, chữ, clip) để bắt đầu lại
export function dropSet() {
  S.slots.forEach((s) => { if (s && s.photo) freePhoto(s.photo); });
  S.slots = []; S.texts = []; S.qr = null;
  ensureSlots(); camTarget(0);
}
