// Khung in 10 × 15 cm = 1200 × 1800 px (khoảng 300dpi).
// Ảnh xuất ra đúng kích thước này để in lấy liền.

import { loadImage } from './util.js';

export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'newyear', label: 'New Year' }, // theo mùa: hết mùa thì xoá cùng NEW_YEAR
  { id: 'mine', label: 'Của tôi' }, // khung tự tải lên (custom.js), chỉ hiện khi có
  { id: '1', label: '1 ảnh' }, // lọc theo số ảnh trong khung
  { id: '2', label: '2 ảnh' },
  { id: '4', label: '4 ảnh' },
  { id: '6', label: '6 ảnh' },
];
export const inCategory = (t, cat) => cat === 'all' || (cat === 'mine' ? !!t.mine : cat === 'newyear' ? t.cat === cat : t.slots.length === +cat);

// ===== 4 bố cục dùng chung, giấy 10 × 15 cm (1200 × 1800 px, 12 px = 1 mm) =====
// Mọi ô ảnh tỉ lệ 4:5. Khung 2, 4, 6 ảnh có khe trục giữa = 2 × lề bên: cắt đôi ở giữa thì mỗi nửa có 2 lề bên bằng nhau.
function layout(n) {
  const L = {
    1: { W: 1200, H: 1800, side: 48, w: 1104, h: 1380, cols: 1, rows: 1 },
    2: { W: 1800, H: 1200, side: 48, w: 804, h: 1005, cols: 2, rows: 1 }, // giấy ngang, cắt ra 2 tấm 7,5 × 10
    4: { W: 1200, H: 1800, side: 48, w: 504, h: 630, cols: 2, rows: 2 }, // cắt ra 2 dải 5 × 15
    6: { W: 1200, H: 1800, side: 79, w: 442, h: 552, cols: 2, rows: 3 }, // lề trên = dưới = 4 mm
  }[n];
  const TOP = 48;
  const GAP = 24;
  const colX = (c) => L.side + c * (L.w + 2 * L.side);
  const slots = []; // thứ tự chụp: hết một cột từ trên xuống rồi mới sang cột bên phải
  for (let c = 0; c < L.cols; c++) {
    for (let r = 0; r < L.rows; r++) slots.push({ x: colX(c), y: TOP + r * (L.h + GAP), w: L.w, h: L.h });
  }
  return { ...L, slots };
}
export const COUNTS = [1, 2, 4, 6];
export const layoutSlots = (n) => { const L = layout(n); return { w: L.W, h: L.H, slots: L.slots }; };

// ===== Khung cơ bản: nền trắng, không chữ, không logo =====
export const TEMPLATES = COUNTS.map((n) => {
  const L = layout(n);
  return {
    id: `basic-${n}`,
    name: `${n} ảnh`,
    cat: 'basic',
    w: L.W,
    h: L.H,
    slots: L.slots,
    bg(ctx, W, H) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); },
    fg() {},
  };
});

// ===== Khung New Year 2027: 7 kiểu × 1, 2, 4, 6 ảnh. Thiết kế trên Figma section 682:1779 =====
// File /img/khung/ny-{kiểu}-{số ảnh}.webp: ô ảnh trong suốt, vẽ đè lên ảnh. Bản "-nho" (rộng 500 px) tải ngay cho danh sách khung,
// bản đủ cỡ in chỉ tải khi khung được dùng (load). Hết mùa thì xoá ...NEW_YEAR bên dưới.
// Số đầu là số kiểu trên Figma và trong tên file (kiểu 04, 05, 06, 07 không dùng).
const NY = [
  [1, 'Pháo hoa nửa đêm', '#0d1238'],
  [8, 'Bill cuối năm', '#ff5630'],
  [3, 'Disco party', '#ff5fa8'],
  [9, 'Quán bar neon', '#120b26'],
  [2, 'Vang và champagne', '#f8efdf'],
  [10, 'Đang tải 2027', '#ffb3e1'],
  [11, 'Tranh cắt giấy', '#fff3de'],
];
function artTemplate(k, n) {
  const L = layout(n), [no, name, color] = NY[k], base = `/img/khung/ny-${no}-${n}`;
  let small = null, full = null, job = null, jobS = null;
  return {
    id: `ny-${no}-${n}`,
    name: `${name}, ${n} ảnh`,
    cat: 'newyear',
    w: L.W,
    h: L.H,
    slots: L.slots,
    loadSmall: () => jobS || (jobS = loadImage(`${base}-nho.webp?v=2`).then((im) => { small = im; }).catch((e) => { jobS = null; throw e; })),
    // tải bản đủ cỡ in; lỗi mạng thì lần gọi sau tải lại
    load: () => job || (job = loadImage(`${base}.webp`).then((im) => { full = im; }).catch((e) => { job = null; throw e; })),
    art: () => (full ? 2 : small ? 1 : 0),
    bg(ctx, W, H) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); },
    fg(ctx, W, H) { const im = full || small; if (im) ctx.drawImage(im, 0, 0, W, H); },
  };
}
// khung 4 ảnh đứng đầu vì là khung chọn sẵn khi mở app (DEFAULT_TPL)
const NEW_YEAR = [4, 1, 2, 6].flatMap((n) => NY.map((_, k) => artTemplate(k, n)));
TEMPLATES.unshift(...NEW_YEAR); // khung mới lên trước, khung cơ bản xuống cuối
export const DEFAULT_TPL = TEMPLATES[0].id;
// ảnh nhỏ của mọi khung có hình, cho danh sách khung
export const loadArt = () => Promise.allSettled(TEMPLATES.filter((t) => t.loadSmall).map((t) => t.loadSmall()));

// Thứ tự ở tường ảnh trang chủ: trộn khung 4, 2, 1, 6 ảnh và các kiểu cho lưới so le, khung cơ bản vẫn ở cuối
export function wallOrder(list) {
  const ny = list.filter((t) => t.cat === 'newyear'), mix = [];
  for (let r = 0; r < NY.length; r++) [[4, 0], [2, 2], [1, 5], [6, 3]].forEach(([n, off]) => {
    const t = ny.find((x) => x.id === `ny-${NY[(r + off) % NY.length][0]}-${n}`);
    if (t) mix.push(t);
  });
  return list.map((t) => (t.cat === 'newyear' ? mix.shift() : t));
}

export function resolveTemplate(id) {
  return TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
}
