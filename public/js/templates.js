// Khung in 10 × 15 cm = 1200 × 1800 px (khoảng 300dpi).
// Ảnh xuất ra đúng kích thước này để in lấy liền.

import { loadImage } from './util.js';

export const CATEGORIES = [
  { id: 'newyear', label: 'New Year' }, // theo mùa: hết mùa thì xoá ở đây, trong THEMES và ART
  { id: 'retro', label: 'Retro' },
  { id: 'postcard', label: 'Bưu thiếp' },
  { id: 'dog', label: 'Yêu chó' },
  { id: 'mine', label: 'Của tôi' }, // khung tự tải lên (custom.js), chỉ hiện khi có
  { id: '1', label: '1 ảnh' }, // lọc theo số ảnh trong khung
  { id: '2', label: '2 ảnh' },
  { id: '4', label: '4 ảnh' },
  { id: '6', label: '6 ảnh' },
];
export const THEMES = ['newyear', 'retro', 'postcard', 'dog']; // tab theo chủ đề, các tab còn lại theo số ảnh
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

// ===== Khung theo bộ: mỗi kiểu × 1, 2, 4, 6 ảnh =====
// File /img/khung/{pre}-{kiểu}-{số ảnh}.webp: ô ảnh trong suốt, vẽ đè lên ảnh. Bản "-nho" (rộng 500 px) tải ngay cho danh sách khung,
// bản đủ cỡ in chỉ tải khi khung được dùng (load). kinds: [số kiểu trong tên file, tên, màu nền].
// Thêm bộ mới: thêm vào ART, CATEGORIES, THEMES ở trên và chỗ đặt mã QR (SPOT trong qr.js).
const ART = {
  // New Year 2027, Figma section 747:632 (số thiếu là kiểu đã bỏ). Hết mùa thì xoá.
  newyear: { pre: 'ny', kinds: [[1, 'Pháo hoa nửa đêm', '#0d1238'], [8, 'Bill cuối năm', '#ff5630'], [2, 'Vang và champagne', '#f8efdf'], [11, 'Tranh cắt giấy', '#fff3de']], off: ['1-6', '2-1', '8-1'] }, // off: bản đã bỏ (kiểu-số ảnh)
};
// ===== Khung một kiểu: mỗi ý tưởng chỉ có một bố cục riêng (POD chọn, 25/12/2026) =====
// [mã, tab, tên, màu nền, ô ảnh [x, y, rộng, cao], giấy ngang]. Ô có thể tròn, vòm, nghiêng: hình khung che phần thừa quanh ô.
const ONES = [
  ['fr-01', 'retro', 'Hôm đó vui ghê', '#f2eee4', [[84, 84, 1032, 1270]]],
  ['fr-02', 'retro', 'Dây phơi ảnh', '#e6c6a3', [[100, 251, 444, 462], [658, 283, 440, 458], [102, 1053, 440, 458], [658, 1037, 440, 458]]],
  ['fr-06', 'retro', 'Tờ in thử', '#1b1917', [[66, 130, 536, 348], [632, 130, 536, 348], [1198, 130, 536, 348], [66, 610, 536, 348], [632, 610, 536, 348], [1198, 610, 536, 348]], 1],
  ['fr-09', 'retro', 'Băng cát-xét tặng bạn', '#f1deb6', [[80, 80, 1040, 860]]],
  ['fr-21', 'retro', 'Cháy sáng', '#f8f6f0', [[66, 66, 768, 930], [966, 66, 768, 930]], 1],
  ['pc-15', 'retro', 'Tấm sticker bóc dán', '#f3f6ff', [[80, 90, 500, 500], [640, 100, 480, 500], [80, 720, 480, 600], [640, 730, 480, 580]]],
  ['bt-11', 'postcard', 'Hộ chiếu dấu vui', '#e2dfd3', [[110, 1010, 470, 600]]],
  ['bt-13', 'postcard', 'Cảm ơn bạn', '#f6f2e9', [[250, 200, 700, 960]]],
  ['bt-20', 'postcard', 'Giấy tập dán băng keo', '#dae7f2', [[113, 188, 674, 544], [417, 843, 666, 534]]],
  ['bt-22', 'postcard', 'Mẫu vật ép khô', '#e8e0ce', [[120, 130, 560, 700], [1120, 130, 560, 700]], 1],
  ['bc-12', 'retro', 'In riso lệch màu', '#f4efe0', [[150, 270, 900, 1040]]],
  ['yc-01', 'dog', 'Cún ló đầu', '#ffcf4d', [[60, 60, 1680, 830]], 1],
  ['tc-02', 'dog', 'Mâm lá chuối', '#8cbf5a', [[190, 120, 1420, 800]], 1],
  ['tc-03', 'dog', 'Bia hơi vỉa hè', '#dcae35', [[70, 170, 1660, 760]], 1],
  // 14 khung POD chọn trong bộ 1000 khung (26/12/2026). 'pick': không có tab chủ đề, nằm ở tab theo số ảnh
  ['hd-1a', 'pick', 'Hoá đơn niềm vui', '#fdfcf7', [[110, 370, 980, 1130]]],
  ['hd-2e', 'pick', 'Hoá đơn niềm vui', '#fbfbff', [[80, 90, 640, 780], [480, 930, 640, 780]]],
  ['id-4c', 'pick', 'Ban tổ chức cuộc vui', '#ff7a45', [[60, 70, 480, 590], [60, 704, 480, 590], [660, 70, 480, 590], [660, 704, 480, 590]]],
  ['wt-4b', 'pick', 'Hôm nay trời đẹp ghê', '#c99a63', [[105, 103, 455, 586], [107, 1104, 451, 584], [639, 102, 457, 588], [640, 1103, 455, 586]]],
  ['wt-4e', 'pick', 'Nhật ký đi lung tung', '#f9c9cf', [[103, 94, 994, 724], [110, 897, 270, 358], [462, 895, 276, 362], [818, 895, 274, 362]]],
  ['wt-6b', 'pick', 'Góc nhỏ của tụi mình', '#25313e', [[557, 105, 331, 447], [558, 641, 329, 445], [958, 104, 334, 449], [959, 640, 332, 447], [1364, 106, 327, 445], [1360, 639, 335, 449]], 1],
  ['zn-1a', 'pick', 'Ồn ào có chủ đích', '#ffffff', [[112, 375, 976, 1120]]],
  ['zn-4a', 'pick', 'Tự làm, tự chịu', '#d9d6cd', [[100, 341, 465, 548], [99, 961, 467, 548], [637, 343, 461, 544], [637, 963, 461, 544]]],
  ['ct-1b', 'pick', 'Duyệt in', '#f3f1ea', [[90, 114, 1020, 1122]]],
  ['ct-4c', 'pick', 'Tấm nào cũng thương', '#1c0f0b', [[60, 94, 480, 542], [60, 728, 480, 542], [660, 94, 480, 542], [660, 728, 480, 542]]],
  ['mb-1a', 'pick', 'Bay là phải đông đủ', '#ffffff', [[110, 370, 980, 1130]]],
  ['mb-2e', 'pick', 'Bay là phải đông đủ', '#fffafa', [[80, 90, 640, 780], [480, 930, 640, 780]]],
  ['vu-1c', 'pick', 'Bay khỏi deadline', '#f4f1ea', [[90, 580, 1020, 930]]],
  ['vu-2a', 'pick', 'Phi hành đoàn tụi mình', '#f4f1ea', [[110, 310, 765, 690], [925, 310, 765, 690]], 1],
];
// Khung có hình: file nhỏ cho danh sách, file đủ cỡ in tải khi khung được dùng
function artFrame({ id, name, cat, color, w, h, slots }) {
  const base = `/img/khung/${id}`;
  let small = null, full = null, job = null, jobS = null;
  return {
    id, name, cat, w, h, slots,
    loadSmall: () => jobS || (jobS = loadImage(`${base}-nho.webp?v=2`).then((im) => { small = im; }).catch((e) => { jobS = null; throw e; })),
    // tải bản đủ cỡ in; lỗi mạng thì lần gọi sau tải lại
    load: () => job || (job = loadImage(`${base}.webp`).then((im) => { full = im; }).catch((e) => { job = null; throw e; })),
    art: () => (full ? 2 : small ? 1 : 0),
    bg(ctx, W, H) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); },
    fg(ctx, W, H) { const im = full || small; if (im) ctx.drawImage(im, 0, 0, W, H); },
  };
}
const artTemplate = (cat, [no, name, color], n) => {
  const L = layout(n);
  return artFrame({ id: `${ART[cat].pre}-${no}-${n}`, name: `${name}, ${n} ảnh`, cat, color, w: L.W, h: L.H, slots: L.slots });
};
const oneTemplate = ([id, cat, name, color, slots, side]) => artFrame({ id, name, cat, color, w: side ? 1800 : 1200, h: side ? 1200 : 1800, slots: slots.map(([x, y, w, h]) => ({ x, y, w, h })) });
// khung 4 ảnh đứng đầu vì là khung chọn sẵn khi mở app (DEFAULT_TPL)
TEMPLATES.unshift(...Object.keys(ART).flatMap((cat) => [4, 1, 2, 6].flatMap((n) => ART[cat].kinds.filter(([no]) => !(ART[cat].off || []).includes(`${no}-${n}`)).map((k) => artTemplate(cat, k, n)))), ...ONES.map(oneTemplate)); // khung mới lên trước, khung cơ bản xuống cuối
export const DEFAULT_TPL = TEMPLATES[0].id;
// ảnh nhỏ của mọi khung có hình, cho danh sách khung
export const loadArt = () => Promise.allSettled(TEMPLATES.filter((t) => t.loadSmall).map((t) => t.loadSmall()));

// Thứ tự ở tường ảnh trang chủ: trộn khung 4, 2, 1, 6 ảnh và các kiểu cho lưới so le, khung cơ bản vẫn ở cuối
export function wallOrder(list) {
  const mix = {};
  Object.keys(ART).forEach((cat) => {
    const { pre, kinds } = ART[cat], ids = [];
    kinds.forEach((_, r) => [[4, 0], [2, 2], [1, 5], [6, 3]].forEach(([n, off]) => ids.push(`${pre}-${kinds[(r + off) % kinds.length][0]}-${n}`)));
    mix[cat] = ids.map((id) => list.find((t) => t.id === id)).filter(Boolean);
  });
  return list.map((t) => (mix[t.cat] ? mix[t.cat].shift() : t));
}

export function resolveTemplate(id) {
  return TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
}
