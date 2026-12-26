// Trạng thái của app và các ô ảnh. Không đụng tới giao diện.
import { DEFAULT_TPL, resolveTemplate } from './templates.js';
import { newSlot } from './render.js';
import { freePhoto } from './photo.js';

/**
 * Một tấm ảnh. raw, params, auto chỉ có ở ảnh chụp đã làm đẹp, để trang Xuất chỉnh lại từ ảnh gốc.
 * @typedef {Object} Photo
 * @property {number} id
 * @property {number} w, h                cỡ bản đủ nét
 * @property {Object} hd                  bản đủ nét để in, mở bằng withFull (photo.js)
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
 * @property {string} cat một trong THEMES (templates.js) | 'pick' (chỉ ở tab theo số ảnh) | 'basic' | 'mine'
 * @property {number} w
 * @property {number} h
 * @property {{x: number, y: number, w: number, h: number}[]} slots
 * @property {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} bg  vẽ dưới ảnh
 * @property {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} fg  vẽ đè lên ảnh
 * @property {() => Promise<void>} [loadSmall] tải hình khung bản nhỏ
 * @property {() => Promise<void>} [load]      tải hình khung bản đủ cỡ in
 * @property {() => 0|1|2} [art]               0 chưa tải, 1 có bản nhỏ, 2 có bản đủ cỡ
 */

export const MAX_SHOTS = 12;
/** @type {{view: string, tpl: string, tplCat: string, shots: Slot[], slots: Slot[], texts: Word[], qr: {id: string, m: number[][]}|null}} */
export const S = {
  view: 'home',
  tpl: DEFAULT_TPL,
  tplCat: '', // tab đang chọn ở trang chủ
  shots: [], // kho ảnh: mọi ảnh đã chụp theo thứ tự chụp, tối đa MAX_SHOTS
  slots: [], // ô của khung: trỏ tới một ảnh trong kho, hoặc ô trống. Một ảnh dùng được ở nhiều ô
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
// số ô của khung chưa có ảnh; còn ô trống thì chưa xuất được ảnh ghép
export const emptyCount = () => { ensureSlots(); return S.slots.slice(0, nSlots()).filter((s) => !s.photo).length; };
export const hasPhotos = () => S.shots.length > 0;
export const shotsFull = () => S.shots.length >= MAX_SHOTS;

// Ảnh mới chụp: cất vào kho và đặt vào ô i. Ảnh cũ của ô vẫn còn trong kho
export function putPhoto(i, photo) {
  const shot = newSlot(photo);
  S.shots.push(shot);
  S.slots[i] = shot;
  return shot;
}
// Vừa đổi sang khung khác: lấy ảnh chưa dùng trong kho điền vào ô trống, theo thứ tự chụp. from: số ô của khung trước,
// ô mới lộ ra mà trùng ảnh với ô phía trước thì cũng coi là trống
export function fillFrame(from) {
  ensureSlots();
  const n = nSlots();
  for (let i = from; i < n; i++) if (S.slots[i].photo && S.slots.indexOf(S.slots[i]) < i) S.slots[i] = newSlot();
  const now = S.slots.slice(0, n), rest = S.shots.filter((s) => !now.includes(s));
  for (let i = 0; i < n && rest.length; i++) if (!S.slots[i].photo) S.slots[i] = rest.shift();
}
// Xoá hẳn một ảnh khỏi kho; ô nào đang dùng ảnh đó thì thành ô trống
export function dropShot(shot) {
  S.shots = S.shots.filter((s) => s !== shot);
  S.slots = S.slots.map((s) => (s === shot ? newSlot() : s));
  freePhoto(shot.photo);
}

// ô mà màn chụp sẽ mở
let camSlot = 0;
export const camTarget = (i) => { camSlot = i; }; // -1: đủ ảnh rồi, mở ra xem cả khung
export const getCamSlot = () => camSlot;

// Bỏ cả bộ ảnh đang làm (ảnh, chữ, clip) để bắt đầu lại
export function dropSet() {
  S.shots.forEach((s) => freePhoto(s.photo));
  S.shots = []; S.slots = []; S.texts = []; S.qr = null;
  ensureSlots(); camTarget(0);
}
