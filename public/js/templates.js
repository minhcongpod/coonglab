// Khung in 10 × 15 cm = 1200 × 1800 px (khoảng 300dpi).
// Ảnh xuất ra đúng kích thước này để in lấy liền.

import { loadImage } from './util.js';

export const CATEGORIES = [
  { id: 'newyear', label: 'New Year' }, // theo mùa: hết mùa thì xoá ở đây, trong THEMES và ART
  { id: 'couple', label: 'Couple' },
  { id: 'mine', label: 'Của tôi' }, // khung tự tải lên (custom.js), chỉ hiện khi có
  { id: '1', label: '1 ảnh' }, // lọc theo số ảnh trong khung
  { id: '2', label: '2 ảnh' },
  { id: '4', label: '4 ảnh' },
  { id: '6', label: '6 ảnh' },
];
export const THEMES = ['newyear', 'couple']; // tab theo chủ đề, các tab còn lại theo số ảnh
export const inCategory = (t, cat) => (cat === 'mine' ? !!t.mine : THEMES.includes(cat) ? t.cat === cat : t.slots.length === +cat);

// ===== Các bố cục dùng chung, giấy 10 × 15 cm (1200 × 1800 px, 12 px = 1 mm) =====
// Ô ảnh dọc tỉ lệ 4:5, ô ngang ('1n', '6n') tỉ lệ 4:3 (POD, 25/12/2026, Figma 829:1173). Khung 2, 4, 6 ảnh có khe trục giữa = 2 × lề bên: cắt đôi ở giữa thì mỗi nửa có 2 lề bên bằng nhau.
function layout(n) {
  const L = {
    1: { W: 1200, H: 1800, side: 48, w: 1104, h: 1380, cols: 1, rows: 1 },
    2: { W: 1800, H: 1200, side: 48, w: 804, h: 1005, cols: 2, rows: 1 }, // giấy ngang, cắt ra 2 tấm 7,5 × 10
    4: { W: 1200, H: 1800, side: 48, w: 504, h: 630, cols: 2, rows: 2 }, // cắt ra 2 dải 5 × 15
    6: { W: 1200, H: 1800, side: 79, w: 442, h: 552, cols: 2, rows: 3 }, // lề trên = dưới = 4 mm
    '1n': { W: 1800, H: 1200, side: 188, w: 1424, h: 1068, cols: 1, rows: 1, top: 66 }, // giấy ngang, ảnh ngang ở giữa
    '6n': { W: 1200, H: 1800, side: 48, w: 504, h: 378, cols: 2, rows: 3, top: 144 }, // cắt ra 2 dải 5 × 15; trên để tên, ngày, dưới còn 3,4 cm cho hình vẽ
  }[n];
  const TOP = L.top || 48;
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
export const TEMPLATES = [1, '1n', 2, 4, 6, '6n'].map((n) => {
  const L = layout(n), side = `${n}`.endsWith('n');
  return {
    id: `basic-${n}`,
    name: `Khung trắng${side ? ' ngang' : ''}`,
    cat: 'basic',
    w: L.W,
    h: L.H,
    slots: L.slots,
    bg(ctx, W, H) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); },
    fg() {},
  };
});

// ===== Khung có hình: mỗi kiểu × 1, 2, 4, 6 ảnh =====
// File /img/khung/{pre}-{kiểu}-{số ảnh}.webp: ô ảnh trong suốt, vẽ đè lên ảnh. Bản "-nho" (rộng 500 px) tải ngay cho danh sách khung,
// bản đủ cỡ in chỉ tải khi khung được dùng (load). kinds: [số kiểu trong tên file, tên, màu nền].
// Thêm bộ mới: thêm vào ART, CATEGORIES, THEMES ở trên và chỗ đặt mã QR (SPOT trong qr.js).
const ART = {
  // New Year 2027, Figma section 747:632 (số thiếu là kiểu đã bỏ). Hết mùa thì xoá.
  newyear: { pre: 'ny', kinds: [[1, 'Pháo hoa nửa đêm', '#0d1238'], [8, 'Bill cuối năm', '#ff5630'], [2, 'Vang và champagne', '#f8efdf'], [11, 'Tranh cắt giấy', '#fff3de']] },
  // Couple, Figma section 796:4977: cắt đôi thì mỗi người một nửa khác nhau
  couple: { pre: 'cp', kinds: [[1, 'Trứng và bánh mì', '#fff3cf'], [2, 'Trăng và mặt trời', '#232e6b']] },
};
function artTemplate(cat, [no, name, color], n) {
  const L = layout(n), id = `${ART[cat].pre}-${no}-${n}`, base = `/img/khung/${id}`;
  let small = null, full = null, job = null, jobS = null;
  return {
    id,
    name: `${name}, ${n} ảnh`,
    cat,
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
TEMPLATES.unshift(...THEMES.flatMap((cat) => [4, 1, 2, 6].flatMap((n) => ART[cat].kinds.map((k) => artTemplate(cat, k, n))))); // khung mới lên trước, khung cơ bản xuống cuối
export const DEFAULT_TPL = TEMPLATES[0].id;
// ảnh nhỏ của mọi khung có hình, cho danh sách khung
export const loadArt = () => Promise.allSettled(TEMPLATES.filter((t) => t.loadSmall).map((t) => t.loadSmall()));

// Thứ tự ở tường ảnh trang chủ: trộn khung 4, 2, 1, 6 ảnh và các kiểu cho lưới so le, khung cơ bản vẫn ở cuối
export function wallOrder(list) {
  const mix = {};
  THEMES.forEach((cat) => {
    const { pre, kinds } = ART[cat], ids = [];
    kinds.forEach((_, r) => [[4, 0], [2, 2], [1, 5], [6, 3]].forEach(([n, off]) => ids.push(`${pre}-${kinds[(r + off) % kinds.length][0]}-${n}`)));
    mix[cat] = ids.map((id) => list.find((t) => t.id === id)).filter(Boolean);
  });
  return list.map((t) => (mix[t.cat] ? mix[t.cat].shift() : t));
}

export function resolveTemplate(id) {
  return TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
}
