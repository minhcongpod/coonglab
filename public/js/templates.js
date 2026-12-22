// Khung in 10 × 15 cm = 1200 × 1800 px (khoảng 300dpi).
// Ảnh xuất ra đúng kích thước này để in lấy liền.

export const YELLOW = '#ffcc00';

export function todayLabel() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'mine', label: 'Của tôi' }, // khung tự tải lên (custom.js), chỉ hiện khi có
  { id: '1', label: '1 ảnh' }, // lọc theo số ảnh trong khung
  { id: '2', label: '2 ảnh' },
  { id: '4', label: '4 ảnh' },
  { id: '6', label: '6 ảnh' },
];
export const inCategory = (t, cat) => cat === 'all' || (cat === 'mine' ? !!t.mine : t.slots.length === +cat);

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
  const slots = [];
  for (let r = 0; r < L.rows; r++) {
    for (let c = 0; c < L.cols; c++) slots.push({ x: colX(c), y: TOP + r * (L.h + GAP), w: L.w, h: L.h });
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
    size: L.W > L.H ? '15 × 10 cm' : '10 × 15 cm',
    w: L.W,
    h: L.H,
    slots: L.slots,
    bg(ctx, W, H) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); },
    fg() {},
  };
});

export function resolveTemplate(id) {
  return TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
}
