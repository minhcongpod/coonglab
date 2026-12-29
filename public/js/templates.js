// Khung in 10 × 15 cm = 1200 × 1800 px (khoảng 300dpi).
// Ảnh xuất ra đúng kích thước này để in lấy liền.

import { loadImage } from './util.js';

export const CATEGORIES = [
  { id: 'mine', label: 'Của bạn' }, // khung tự tải lên (custom.js), chỉ hiện khi có
  { id: 'new', label: 'New' }, // khung vừa ra mắt, POD chọn (29/12/2026)
  { id: 'newyear', label: 'New Year' }, // theo mùa: hết mùa thì xoá ở đây, trong THEMES và ART
  { id: 'retro', label: 'Retro' },
  { id: 'postcard', label: 'Bưu thiếp' },
  { id: 'dog', label: 'Yêu chó' },
  { id: '1', label: '1 ảnh' }, // lọc theo số ảnh trong khung
  { id: '2', label: '2 ảnh' },
  { id: '4', label: '4 ảnh' },
  { id: '6', label: '6 ảnh' },
];
export const THEMES = ['new', 'newyear', 'retro', 'postcard', 'dog']; // tab theo chủ đề, các tab còn lại theo số ảnh
export const inCategory = (t, cat) => (cat === 'mine' ? !!t.mine : THEMES.includes(cat) ? t.cat === cat : t.slots.length === +cat);

// ===== Các bố cục dùng chung, giấy 10 × 15 cm (1200 × 1800 px, 12 px = 1 mm) =====
// Ô ảnh dọc tỉ lệ 4:5, ô ngang ('1n', '6n') tỉ lệ 4:3 (POD, 25/12/2026, Figma 829:1173).
// Vùng an toàn khi in: máy in 4 × 6 inch xén quanh mép, nên ảnh và chữ cách mép giấy ít nhất 60 px (0,5 cm); chỉ nền được tràn ra mép (POD, 28/12/2026).
// side: lề ngoài, mid: lề phía đường cắt đôi ở giữa tờ
function layout(n) {
  const L = {
    1: { W: 1200, H: 1800, side: 72, w: 1056, h: 1320, cols: 1, rows: 1 },
    2: { W: 1800, H: 1200, side: 72, mid: 48, w: 780, h: 975, cols: 2, rows: 1 }, // giấy ngang, cắt ra 2 tấm 7,5 × 10
    4: { W: 1200, H: 1800, side: 72, mid: 48, w: 480, h: 600, cols: 2, rows: 2 }, // cắt ra 2 dải 5 × 15
    6: { W: 1200, H: 1800, side: 85, mid: 86, w: 429, h: 536, cols: 2, rows: 3 }, // lề trên = dưới = 6 mm
    '1n': { W: 1800, H: 1200, side: 188, w: 1424, h: 1068, cols: 1, rows: 1, top: 66 }, // giấy ngang, ảnh ngang ở giữa
    '6n': { W: 1200, H: 1800, side: 72, mid: 48, w: 480, h: 360, cols: 2, rows: 3, top: 144 }, // cắt ra 2 dải 5 × 15; trên để tên, ngày, dưới còn 3,8 cm cho hình vẽ
  }[n];
  const TOP = L.top || 72;
  const GAP = 24;
  const colX = (c) => (c ? L.W / 2 + L.mid : L.side);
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
// Ô ảnh của từng khung theo bộ, đã lùi vào vùng an toàn khi in: chữ và ảnh cách mép giấy ít nhất 0,5 cm (POD, 28/12/2026)
const ART_SLOTS = {
  'ny-1-4': [[65, 78, 487, 608], [65, 709, 487, 608], [648, 78, 486, 608], [648, 709, 486, 608]],
  'ny-1-1': [[66, 75, 1068, 1336]],
  'ny-1-2': [[77, 66, 764, 953], [959, 66, 764, 953]],
  'ny-11-1': [[66, 75, 1068, 1336]],
  'ny-11-2': [[80, 65, 758, 948], [962, 65, 758, 948]],
  'ny-11-4': [[66, 101, 473, 591], [66, 714, 473, 591], [648, 101, 473, 591], [648, 714, 473, 591]],
  'ny-2-2': [[77, 77, 764, 955], [959, 77, 764, 955]],
  'ny-11-6': [[95, 66, 428, 534], [95, 622, 428, 534], [95, 1178, 428, 535], [677, 66, 428, 534], [677, 622, 428, 534], [677, 1178, 428, 535]],
  'ny-2-4': [[77, 115, 464, 581], [77, 717, 464, 581], [659, 115, 464, 581], [659, 717, 464, 581]],
  'ny-2-6': [[78, 77, 428, 534], [78, 633, 428, 534], [78, 1189, 428, 534], [694, 77, 428, 534], [694, 633, 428, 534], [694, 1189, 428, 534]],
  'ny-8-2': [[85, 66, 748, 935], [967, 66, 748, 935]],
  'ny-8-4': [[68, 65, 482, 603], [68, 690, 482, 603], [650, 65, 482, 603], [650, 690, 482, 603]],
  'ny-8-6': [[69, 65, 421, 526], [69, 613, 421, 525], [69, 1160, 421, 525], [709, 65, 420, 526], [709, 613, 420, 525], [709, 1160, 420, 525]],
};
// ===== Khung một kiểu: mỗi ý tưởng chỉ có một bố cục riêng (POD chọn, 25/12/2026) =====
// [mã, tab, tên, màu nền, ô ảnh [x, y, rộng, cao], giấy ngang]. Ô có thể tròn, vòm, nghiêng: hình khung che phần thừa quanh ô.
const ONES = [
  // 10 khung theo mẫu POD gửi (29/12/2026), 6 ảnh, cắt đôi được
  ['mk-01', 'new', 'Insert Coin', '#061a24', [[109, 273, 407, 343], [109, 635, 407, 343], [109, 997, 407, 343], [685, 273, 407, 343], [685, 635, 407, 343], [685, 997, 407, 343]]],
  ['mk-02', 'new', 'Zest Day Ever', '#ffb00f', [[89, 229, 447, 331], [89, 613, 447, 331], [89, 997, 447, 331], [665, 297, 447, 331], [665, 665, 447, 331], [665, 1033, 447, 331]]],
  ['mk-03', 'new', 'Whale Hello', '#cfe5fb', [[93, 333, 439, 307], [93, 677, 439, 307], [93, 1021, 439, 307], [669, 333, 439, 307], [669, 677, 439, 307], [669, 1021, 439, 307]]],
  ['mk-05', 'new', 'Good Day', '#d5ebf2', [[95, 386, 435, 333], [96, 754, 433, 329], [96, 1119, 433, 331], [671, 386, 435, 333], [672, 754, 433, 329], [672, 1119, 433, 331]]],
  ['mk-06', 'new', 'Happy On Purpose', '#1b335f', [[89, 177, 447, 391], [89, 589, 447, 383], [89, 1001, 447, 391], [665, 327, 447, 391], [665, 731, 447, 383], [665, 1135, 447, 391]]],
  ['mk-07', 'new', 'Smile Big', '#b9c7e6', [[73, 557, 479, 367], [73, 949, 479, 367], [73, 1341, 479, 367], [649, 87, 479, 367], [649, 479, 479, 367], [649, 871, 479, 367]]],
  ['mk-08', 'new', 'Born To Shine', '#2b2f8f', [[95, 319, 435, 329], [95, 693, 435, 329], [95, 1067, 435, 329], [671, 319, 435, 329], [671, 693, 435, 329], [671, 1067, 435, 329]]],
  ['mk-09', 'new', 'Good Vibes', '#16408f', [[79, 93, 467, 343], [79, 497, 467, 343], [79, 901, 467, 343], [655, 93, 467, 343], [655, 497, 467, 343], [655, 901, 467, 343]]],
  ['mk-11', 'new', 'Life Is Delicious', '#fffdf8', [[85, 297, 455, 337], [85, 663, 455, 337], [85, 1029, 455, 337], [661, 93, 455, 357], [661, 489, 455, 357], [661, 885, 455, 357]]],
  ['mk-12', 'new', 'Feeling Hoppy', '#2f5a34', [[85, 297, 455, 333], [85, 663, 455, 333], [85, 1029, 455, 333], [661, 313, 455, 333], [661, 679, 455, 333], [661, 1045, 455, 333]]],
  ['fr-01', 'retro', 'Hôm đó vui ghê', '#f2eee4', [[84, 82, 1032, 1270]]],
  ['fr-02', 'retro', 'Dây phơi ảnh', '#e6c6a3', [[115, 249, 431, 450], [656, 280, 428, 446], [116, 1027, 428, 446], [656, 1012, 428, 445]]],
  ['fr-06', 'retro', 'Tờ in thử', '#1b1917', [[66, 133, 533, 346], [628, 133, 533, 346], [1190, 133, 534, 346], [66, 609, 533, 347], [628, 609, 533, 347], [1190, 609, 534, 347]], 1],
  ['fr-21', 'retro', 'Cháy sáng', '#f8f6f0', [[69, 66, 766, 926], [965, 66, 766, 926]], 1],
  ['pc-15', 'retro', 'Tấm sticker bóc dán', '#f3f6ff', [[106, 130, 475, 476], [638, 140, 456, 475], [106, 729, 456, 570], [638, 738, 456, 552]]],
  ['bt-11', 'postcard', 'Hộ chiếu dấu vui', '#e2dfd3', [[119, 1010, 462, 590]]],
  ['bt-13', 'postcard', 'Cảm ơn bạn', '#f6f2e9', [[250, 200, 700, 960]]],
  ['bt-20', 'postcard', 'Giấy tập dán băng keo', '#dae7f2', [[127, 209, 655, 529], [422, 844, 647, 519]]],
  ['bt-22', 'postcard', 'Mẫu vật ép khô', '#e8e0ce', [[143, 127, 544, 680], [1113, 127, 544, 680]], 1],
  ['yc-01', 'dog', 'Cún ló đầu', '#ffcf4d', [[91, 66, 1618, 800]], 1],
  ['tc-02', 'dog', 'Mâm lá chuối', '#8cbf5a', [[232, 148, 1336, 753]], 1],
  ['tc-03', 'dog', 'Bia hơi vỉa hè', '#dcae35', [[94, 179, 1612, 738]], 1],
  // 14 khung POD chọn trong bộ 1000 khung (26/12/2026). 'pick': không có tab chủ đề, nằm ở tab theo số ảnh
  ['hd-1a', 'pick', 'Hoá đơn niềm vui', '#fdfcf7', [[134, 396, 932, 1074]]],
  ['hd-2e', 'pick', 'Hoá đơn niềm vui', '#fbfbff', [[106, 130, 608, 742], [486, 928, 608, 742]]],
  ['id-4c', 'pick', 'Ban tổ chức cuộc vui', '#ff7a45', [[81, 111, 456, 561], [81, 713, 456, 562], [663, 111, 456, 561], [663, 713, 456, 562]]],
  ['wt-4b', 'pick', 'Hôm nay trời đẹp ghê', '#c99a63', [[105, 103, 455, 586], [107, 1104, 451, 584], [639, 102, 457, 588], [640, 1103, 455, 586]]],
  ['wt-4e', 'pick', 'Nhật ký đi lung tung', '#f9c9cf', [[103, 94, 994, 724], [110, 897, 270, 358], [462, 895, 276, 362], [818, 895, 274, 362]]],
  ['wt-6b', 'pick', 'Góc nhỏ của tụi mình', '#25313e', [[557, 105, 331, 447], [558, 641, 329, 445], [958, 104, 334, 449], [959, 640, 332, 447], [1364, 106, 327, 445], [1360, 639, 335, 449]], 1],
  ['zn-1a', 'pick', 'Ồn ào có chủ đích', '#ffffff', [[112, 375, 976, 1120]]],
  ['zn-4a', 'pick', 'Tự làm, tự chịu', '#d9d6cd', [[100, 341, 465, 548], [99, 961, 467, 548], [637, 343, 461, 544], [637, 963, 461, 544]]],
  ['ct-1b', 'pick', 'Duyệt in', '#f3f1ea', [[90, 114, 1020, 1122]]],
  ['ct-4c', 'pick', 'Tấm nào cũng thương', '#1c0f0b', [[69, 103, 476, 537], [69, 730, 476, 536], [653, 103, 476, 537], [653, 730, 476, 536]]],
  ['mb-1a', 'pick', 'Bay là phải đông đủ', '#ffffff', [[134, 396, 932, 1074]]],
  ['mb-2e', 'pick', 'Bay là phải đông đủ', '#fffafa', [[106, 130, 608, 742], [486, 928, 608, 742]]],
  ['vu-1c', 'pick', 'Bay khỏi deadline', '#f4f1ea', [[90, 580, 1020, 930]]],
  ['vu-2a', 'pick', 'Phi hành đoàn tụi mình', '#f4f1ea', [[133, 318, 743, 670], [924, 318, 743, 670]], 1],
];
// Khung có hình: file nhỏ cho danh sách, file đủ cỡ in tải khi khung được dùng
function artFrame({ id, name, cat, color, w, h, slots }) {
  const base = `/img/khung/${id}`;
  let small = null, full = null, job = null, jobS = null;
  return {
    id, name, cat, w, h, slots,
    loadSmall: () => jobS || (jobS = loadImage(`${base}-nho.webp?v=3`).then((im) => { small = im; }).catch((e) => { jobS = null; throw e; })),
    // tải bản đủ cỡ in; lỗi mạng thì lần gọi sau tải lại
    load: () => job || (job = loadImage(`${base}.webp?v=3`).then((im) => { full = im; }).catch((e) => { job = null; throw e; })),
    art: () => (full ? 2 : small ? 1 : 0),
    bg(ctx, W, H) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); },
    fg(ctx, W, H) { const im = full || small; if (im) ctx.drawImage(im, 0, 0, W, H); },
  };
}
const toSlots = (list) => list.map(([x, y, w, h]) => ({ x, y, w, h }));
const artTemplate = (cat, [no, name, color], n) => {
  const L = layout(n);
  return artFrame({ id: `${ART[cat].pre}-${no}-${n}`, name: `${name}, ${n} ảnh`, cat, color, w: L.W, h: L.H, slots: toSlots(ART_SLOTS[`${ART[cat].pre}-${no}-${n}`]) });
};
const oneTemplate = ([id, cat, name, color, slots, side]) => artFrame({ id, name, cat, color, w: side ? 1800 : 1200, h: side ? 1200 : 1800, slots: toSlots(slots) });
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
