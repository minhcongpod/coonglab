// Khung in 10 × 15 cm = 1200 × 1800 px (khoảng 300dpi).
// Ảnh xuất ra đúng kích thước này để in lấy liền.

export const YELLOW = '#ffcc00';
const FONT = '"Space Grotesk", system-ui, sans-serif';

export function todayLabel() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

// Chữ "coong" lấy đúng vector logo của Coong Nợ (symbol i-logo), đường chân chữ ở y = 18.1
export const COONG_PATHS = [
  'M83.1309 26.4354C80.9229 26.4354 79.0669 26.0301 77.5629 25.2194C76.0589 24.4194 74.9656 23.2354 74.2829 21.6674L78.2829 19.7154C78.7309 20.4728 79.3922 21.0754 80.2669 21.5234C81.1416 21.9714 82.0909 22.1954 83.1149 22.1954C84.0429 22.1954 84.8589 22.0088 85.5629 21.6354C86.2669 21.2728 86.8162 20.7554 87.2109 20.0834C87.6056 19.4221 87.8029 18.6541 87.8029 17.7794V15.4754C87.0776 16.3181 86.2189 16.9741 85.2269 17.4434C84.2349 17.9128 83.1682 18.1474 82.0269 18.1474C80.5442 18.1474 79.1896 17.7794 77.9629 17.0434C76.7469 16.2968 75.7762 15.2674 75.0509 13.9554C74.3256 12.6434 73.9629 11.1394 73.9629 9.44343C73.9629 7.77943 74.3149 6.29677 75.0189 4.99543C75.7336 3.68343 76.7042 2.64877 77.9309 1.89143C79.1682 1.12344 80.5762 0.739435 82.1549 0.739435C83.3069 0.739435 84.3736 0.963435 85.3549 1.41143C86.3362 1.84877 87.1522 2.4621 87.8029 3.25143V0.735174H92.7149V18.0834C92.7149 19.6941 92.3629 21.1288 91.6589 22.3874C90.9656 23.6461 89.9096 24.6328 88.4909 25.3474C87.0722 26.0728 85.2856 26.4354 83.1309 26.4354ZM83.4989 13.9714C84.3629 13.9714 85.1256 13.7794 85.7869 13.3954C86.4589 13.0008 86.9816 12.4674 87.3549 11.7954C87.7282 11.1128 87.9149 10.3394 87.9149 9.47544C87.9149 8.5901 87.7229 7.8061 87.3389 7.12343C86.9656 6.44077 86.4482 5.9021 85.7869 5.50743C85.1256 5.11277 84.3736 4.91543 83.5309 4.91543C82.6882 4.91543 81.9362 5.11277 81.2749 5.50743C80.6136 5.9021 80.0909 6.4461 79.7069 7.13943C79.3229 7.8221 79.1309 8.60077 79.1309 9.47544C79.1309 10.3394 79.3176 11.1128 79.6909 11.7954C80.0642 12.4674 80.5816 13.0008 81.2429 13.3954C81.9042 13.7794 82.6562 13.9714 83.4989 13.9714Z',
  'M54.5977 18.1173L54.5987 0.775472H59.5107V3.0755C60.1401 2.3715 60.9241 1.80617 61.8627 1.3795C62.8121 0.952835 63.8574 0.739502 64.9987 0.739502C66.2574 0.739502 67.3614 1.01683 68.3107 1.5715C69.2707 2.1155 70.0227 2.87817 70.5667 3.8595C71.1107 4.83017 71.3827 5.96617 71.3827 7.2675L71.3817 18.1173H66.4697L66.4707 8.3075C66.4707 7.13417 66.1614 6.22217 65.5427 5.5715C64.9347 4.91017 64.0974 4.5795 63.0307 4.5795C62.3054 4.5795 61.6761 4.72883 61.1427 5.0275C60.6201 5.3155 60.2147 5.7155 59.9267 6.2275C59.6494 6.72883 59.5107 7.2995 59.5107 7.9395L59.5097 18.1173H54.5977Z',
  'M9.40591 18.1475C8.15791 18.1475 6.97924 17.9235 5.86991 17.4755C4.77124 17.0275 3.80057 16.4088 2.95791 15.6195C2.11524 14.8195 1.45391 13.8968 0.973906 12.8515C0.493906 11.7955 0.253906 10.6648 0.253906 9.4595C0.253906 8.29683 0.477906 7.19283 0.925906 6.1475C1.38457 5.10217 2.02457 4.17417 2.84591 3.3635C3.67791 2.55283 4.64857 1.91283 5.75791 1.4435C6.87791 0.974168 8.08857 0.739502 9.38991 0.739502C10.4459 0.739502 11.4592 0.888835 12.4299 1.1875C13.4112 1.48617 14.2006 1.87017 14.7979 2.3395L13.1179 5.6515C12.3179 5.06483 11.3259 4.7715 10.1419 4.7715C9.12857 4.7715 8.26991 4.9955 7.56591 5.4435C6.86191 5.8915 6.32324 6.47283 5.94991 7.1875C5.58724 7.90217 5.40591 8.65417 5.40591 9.4435C5.40591 10.3075 5.60324 11.0968 5.99791 11.8115C6.39257 12.5155 6.94724 13.0755 7.66191 13.4915C8.38724 13.9075 9.22457 14.1155 10.1739 14.1155C10.7606 14.1155 11.3099 14.0355 11.8219 13.8755C12.3339 13.7155 12.7659 13.5022 13.1179 13.2355L14.7979 16.5475C14.1899 17.0062 13.4059 17.3848 12.4459 17.6835C11.4859 17.9928 10.4726 18.1475 9.40591 18.1475Z',
  'M51.8395 9.42834C51.8395 4.63727 47.9418 0.739502 43.1507 0.739502C40.8298 0.739502 38.6479 1.64328 37.0068 3.28445L28.1664 12.1248C27.4462 12.845 26.4886 13.2416 25.47 13.2416C23.3673 13.2416 21.6567 11.531 21.6567 9.42834C21.6567 7.32567 23.3673 5.61507 25.47 5.61507C26.4886 5.61507 27.4462 6.01173 28.1664 6.73201L29.4103 7.97582L32.8579 4.52833L31.6139 3.28445C29.9728 1.64328 27.7909 0.739502 25.47 0.739502C20.679 0.739502 16.7812 4.63727 16.7812 9.42834C16.7812 14.2194 20.679 18.1172 25.4701 18.1172C27.791 18.1172 29.9729 17.2134 31.614 15.5722L40.4544 6.73187C41.1746 6.01167 42.1322 5.615 43.1508 5.615C45.2534 5.615 46.964 7.3256 46.964 9.42828C46.964 11.531 45.2534 13.2416 43.1508 13.2416C42.1321 13.2416 41.1745 12.8449 40.4544 12.1245L39.2105 10.8807L35.7629 14.3282L37.0068 15.5721C38.648 17.2132 40.8299 18.1171 43.1508 18.1171C47.9418 18.1172 51.8395 14.2194 51.8395 9.42834Z',
];
let coongPath2D = null;

// Logo "coong lab": size ~ cỡ chữ; y là đường chân chữ.
export function drawLogo(ctx, x, y, size, { color = '#000', accent = YELLOW, align = 'left' } = {}) {
  if (!coongPath2D) coongPath2D = COONG_PATHS.map((d) => new Path2D(d));
  ctx.save();
  const k = (size * 0.52) / 17.4;
  ctx.font = `700 ${size}px ${FONT}`;
  const wLab = ctx.measureText('lab').width;
  const total = 102 * k + wLab;
  let sx = x;
  if (align === 'right') sx = x - total;
  if (align === 'center') sx = x - total / 2;
  ctx.save();
  ctx.translate(sx, y - 18.1 * k);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  coongPath2D.forEach((p) => ctx.fill(p));
  ctx.restore();
  ctx.fillStyle = accent;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('lab', sx + 102 * k, y);
  ctx.restore();
}

function text(ctx, str, x, y, size, color, { weight = 500, align = 'left', family = FONT, spacing = 0 } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'xmas', label: 'Giáng sinh' },
  { id: 'basic', label: 'Cơ bản' },
  { id: 'mine', label: 'Của tôi' }, // khung tự tải lên (custom.js), chỉ hiện khi có
];
export const inCategory = (t, cat) => cat === 'all' || t.cat === cat;

// ===== Khung Giáng sinh =====
// Hoa tuyết 6 cánh, vị trí cố định theo seed (ảnh in ra lần nào cũng giống nhau)
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function snowflake(ctx, x, y, r, color, lw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.78);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}
// rải hoa tuyết, tránh các ô ảnh
function snowfield(ctx, W, H, { n, seed, color, rMin, rMax, avoid = [], dots = 0 }) {
  const rnd = rng(seed);
  const hit = (x, y, pad) => avoid.some((s) => x > s.x - pad && x < s.x + s.w + pad && y > s.y - pad && y < s.y + s.h + pad);
  let placed = 0;
  for (let k = 0; k < n * 20 && placed < n; k++) {
    const r = rMin + (rMax - rMin) * rnd();
    const x = rnd() * W, y = rnd() * H;
    if (hit(x, y, r + 6)) continue;
    snowflake(ctx, x, y, r, color, Math.max(2, r * 0.12));
    placed++;
  }
  ctx.save();
  ctx.fillStyle = color;
  for (let k = 0, d = 0; k < dots * 20 && d < dots; k++) {
    const x = rnd() * W, y = rnd() * H, r = 2 + rnd() * 5;
    if (hit(x, y, r + 4)) continue;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    d++;
  }
  ctx.restore();
}
const HAND = '"Patrick Hand", cursive';

// ===== 4 bố cục dùng chung, giấy 10 × 15 cm (1200 × 1800 px, 12 px = 1 mm) =====
// Mọi ô ảnh tỉ lệ 4:5. Khung 2, 4, 6 ảnh có khe trục giữa = 2 × lề bên: cắt đôi ở giữa thì mỗi nửa có 2 lề bên bằng nhau.
// foot = vùng chân (mỗi nửa một vùng) để đặt chữ và logo; khung 6 ảnh không có chân.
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
  const bottom = TOP + L.rows * L.h + (L.rows - 1) * GAP;
  const foot = n === 6 ? [] : Array.from({ length: L.cols }, (_, c) => ({ x: colX(c), y: bottom, w: L.w, h: L.H - bottom }));
  return { n, ...L, slots, foot };
}
export const COUNTS = [1, 2, 4, 6];
export const layoutSlots = (n) => { const L = layout(n); return { w: L.W, h: L.H, slots: L.slots }; };

// Chữ tự thu nhỏ để không vượt quá maxW
function fitText(ctx, str, x, y, size, color, maxW, opt = {}) {
  ctx.save();
  ctx.font = `${opt.weight || 500} ${size}px ${opt.family || FONT}`;
  if (opt.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${opt.spacing}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  text(ctx, str, x, y, w > maxW ? Math.floor((size * maxW) / w) : size, color, opt);
}

// Khung 6 ảnh: logo + ngày xoay dọc ở lề ngoài của mỗi nửa
function sideMark(ctx, L, o, { color, accent }) {
  [{ x: L.side / 2, a: -Math.PI / 2 }, { x: L.W - L.side / 2, a: Math.PI / 2 }].forEach(({ x, a }) => {
    ctx.save();
    ctx.translate(x, L.H / 2);
    ctx.rotate(a);
    drawLogo(ctx, -14, 11, 34, { color, accent, align: 'right' });
    text(ctx, o.date, 14, 11, 26, color, { weight: 500 });
    ctx.restore();
  });
}

// Chân khung kiểu Coong: logo, ngày, một dòng phụ
function brandFoot(ctx, L, o, { color, accent, soft, sub }) {
  if (L.n === 6) { sideMark(ctx, L, o, { color, accent }); return; }
  L.foot.forEach((f) => {
    const cx = f.x + f.w / 2;
    const r = f.x + f.w;
    if (L.n === 1) {
      drawLogo(ctx, f.x + 8, f.y + 190, 116, { color, accent });
      text(ctx, o.date, r - 8, f.y + 190, 44, color, { weight: 700, align: 'right' });
      text(ctx, sub, f.x + 12, f.y + 268, 36, soft);
    } else if (L.n === 2) {
      drawLogo(ctx, f.x + 4, f.y + 90, 60, { color, accent });
      text(ctx, o.date, r - 4, f.y + 90, 32, color, { weight: 700, align: 'right' });
    } else {
      drawLogo(ctx, cx, f.y + 220, 92, { color, accent, align: 'center' });
      text(ctx, o.date, cx, f.y + 296, 36, color, { weight: 700, align: 'center' });
      fitText(ctx, sub, cx, f.y + 350, 28, soft, f.w - 16, { align: 'center' });
    }
  });
}

// Chân khung Giáng sinh: lời chúc viết tay, ngày, logo
function xmasFoot(ctx, L, o, { title, color, ink, accent, soft }) {
  if (L.n === 6) { sideMark(ctx, L, o, { color: ink, accent }); return; }
  L.foot.forEach((f) => {
    const cx = f.x + f.w / 2;
    const r = f.x + f.w;
    if (L.n === 1) {
      fitText(ctx, title, cx, f.y + 176, 148, color, f.w - 80, { weight: 400, align: 'center', family: HAND });
      text(ctx, o.date, f.x + 8, f.y + 292, 36, soft, { weight: 700 });
      drawLogo(ctx, r - 8, f.y + 292, 48, { color: ink, accent, align: 'right' });
    } else if (L.n === 2) {
      fitText(ctx, title, f.x + 4, f.y + 94, 80, color, f.w * 0.62, { weight: 400, family: HAND });
      drawLogo(ctx, r - 4, f.y + 90, 44, { color: ink, accent, align: 'right' });
    } else {
      fitText(ctx, title, cx, f.y + 190, 104, color, f.w - 24, { weight: 400, align: 'center', family: HAND });
      text(ctx, o.date, cx, f.y + 262, 32, soft, { weight: 700, align: 'center' });
      drawLogo(ctx, cx, f.y + 370, 52, { color: ink, accent, align: 'center' });
    }
  });
}
// Vùng chữ để hoa tuyết không đè lên
function textZones(L) {
  if (L.n === 6) return [{ x: 0, y: 700, w: L.side, h: 400 }, { x: L.W - L.side, y: 700, w: L.side, h: 400 }];
  if (L.n === 2) return L.foot;
  return L.foot.map((f) => ({ x: f.x, y: f.y + 70, w: f.w, h: L.n === 1 ? 240 : 320 }));
}
function snow(ctx, L, seed, color, k = 1) {
  const big = L.n === 1 || L.n === 4;
  snowfield(ctx, L.W, L.H, { n: Math.round((big ? 26 : 20) * k), seed: seed + L.n, color, rMin: 9, rMax: big ? 24 : 18, avoid: [...L.slots, ...textZones(L)], dots: Math.round(50 * k) });
}

// Lỗ phim chạy dọc hai mép của mỗi nửa
function filmHoles(ctx, L) {
  const xs = [L.side / 2, L.W - L.side / 2];
  if (L.cols === 2) xs.push(L.W / 2 - L.side / 2, L.W / 2 + L.side / 2);
  const w = 22, h = 32, pitch = 60, cnt = Math.floor(L.H / pitch);
  const y0 = (L.H - (cnt - 1) * pitch) / 2;
  ctx.save();
  ctx.fillStyle = '#e9e4da';
  xs.forEach((x) => {
    for (let i = 0; i < cnt; i++) {
      roundRect(ctx, x - w / 2, y0 + i * pitch - h / 2, w, h, 6);
      ctx.fill();
    }
  });
  ctx.restore();
}
function filmFoot(ctx, L, o) {
  const c = '#ff9d2e';
  L.foot.forEach((f, i) => {
    const r = f.x + f.w;
    const no = `${24 + i}A`;
    if (L.n === 2) {
      text(ctx, 'COONG 400', f.x + 8, f.y + 86, 32, c, { weight: 700, spacing: 5 });
      text(ctx, `${no}  ${o.date}`, r - 8, f.y + 86, 32, c, { weight: 700, align: 'right', spacing: 2 });
      return;
    }
    const s = L.n === 1 ? 44 : 34;
    text(ctx, 'COONG 400', f.x + 8, f.y + 90, s, c, { weight: 700, spacing: 6 });
    text(ctx, no, r - 8, f.y + 90, s, c, { weight: 700, align: 'right' });
    text(ctx, o.date, f.x + 8, L.H - 100, s, c, { weight: 700, spacing: 2 });
    drawLogo(ctx, r - 8, L.H - 100, s + 6, { color: c, accent: c, align: 'right' });
  });
}

function postcardFoot(ctx, L, o) {
  const ink = '#1a1a1a';
  if (L.n === 6) { sideMark(ctx, L, o, { color: ink, accent: '#d9a400' }); return; }
  L.foot.forEach((f) => {
    const r = f.x + f.w;
    if (L.n === 2) {
      text(ctx, 'POSTCARD', f.x + 4, f.y + 90, 48, ink, { weight: 700, spacing: 5 });
      text(ctx, `Coong Cafe · ${o.date}`, r - 4, f.y + 88, 28, '#555', { align: 'right' });
      return;
    }
    const one = L.n === 1;
    const sw = one ? 180 : 130, sh = one ? 220 : 160; // tem
    const sx = r - sw - 8, sy = f.y + (one ? 64 : 80);
    ctx.save();
    ctx.fillStyle = YELLOW;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(sx + 10, sy + 10, sw - 20, sh - 20);
    ctx.restore();
    drawLogo(ctx, sx + sw / 2, sy + sh * 0.56, one ? 32 : 22, { color: '#000', accent: '#fff', align: 'center' });
    text(ctx, 'POSTCARD', f.x + 8, f.y + (one ? 134 : 130), one ? 76 : 48, ink, { weight: 700, spacing: one ? 6 : 3 });
    text(ctx, 'Gửi từ Coong Cafe', f.x + 10, f.y + (one ? 196 : 180), one ? 36 : 28, '#555');
    text(ctx, o.date, f.x + 10, f.y + (one ? 284 : 236), one ? 36 : 28, ink, { weight: 700 });
    if (!one) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.lineWidth = 2;
      [310, 372].forEach((dy) => { ctx.beginPath(); ctx.moveTo(f.x + 8, f.y + dy); ctx.lineTo(r - 8, f.y + dy); ctx.stroke(); });
      ctx.restore();
    }
  });
}

// ===== Các kiểu khung: mỗi kiểu có đủ 4 bố cục 1, 2, 4, 6 ảnh =====
const fill = (color) => (ctx, W, H) => { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); };
const STYLES = [
  {
    id: 'xmas-red', name: 'Noel đỏ', cat: 'xmas',
    bg(ctx, W, H) {
      const g = ctx.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, '#d11a2a');
      g.addColorStop(1, '#8e0d18');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, L, o) {
      snow(ctx, L, 11, 'rgba(255,255,255,.9)');
      xmasFoot(ctx, L, o, { title: 'Merry Christmas', color: '#fff', ink: '#fff', accent: YELLOW, soft: 'rgba(255,255,255,.85)' });
    },
  },
  {
    id: 'xmas-pine', name: 'Noel thông', cat: 'xmas', bg: fill('#0e3b2c'),
    fg(ctx, L, o) {
      snow(ctx, L, 23, 'rgba(255,255,255,.85)');
      xmasFoot(ctx, L, o, { title: 'Merry Christmas', color: '#f2c75c', ink: '#fff', accent: '#f2c75c', soft: 'rgba(255,255,255,.85)' });
    },
  },
  {
    id: 'xmas-snow', name: 'Noel tuyết', cat: 'xmas', bg: fill('#fbfaf6'),
    fg(ctx, L, o) {
      snow(ctx, L, 41, '#b9cbe0', 0.8);
      xmasFoot(ctx, L, o, { title: 'Giáng sinh an lành', color: '#b3121f', ink: '#222', accent: '#b3121f', soft: '#555' });
    },
  },
  { id: 'white', name: 'Tối giản trắng', cat: 'basic', bg: fill('#fff'), fg() {} },
  { id: 'black', name: 'Tối giản đen', cat: 'basic', bg: fill('#000'), fg() {} },
  {
    id: 'polaroid', name: 'Polaroid', cat: 'basic', bg: fill('#fbfaf6'),
    fg(ctx, L, o) { brandFoot(ctx, L, o, { color: '#111', accent: YELLOW, soft: '#555', sub: 'Nơi khoảnh khắc hoá thành bản in.' }); },
  },
  {
    id: 'signature', name: 'Coong Signature', cat: 'basic', bg: fill(YELLOW),
    fg(ctx, L, o) { brandFoot(ctx, L, o, { color: '#000', accent: '#fff', soft: '#000', sub: 'Chỉnh chuẩn màu, in liền tay.' }); },
  },
  {
    id: 'night', name: 'Coong Đêm', cat: 'basic', bg: fill('#0b0b0b'),
    fg(ctx, L, o) { brandFoot(ctx, L, o, { color: '#fff', accent: YELLOW, soft: 'rgba(255,255,255,.6)', sub: 'Coong Cafe · Coong Nợ' }); },
  },
  {
    id: 'film', name: 'Film 35mm', cat: 'basic', bg: fill('#121110'),
    fg(ctx, L, o) { filmHoles(ctx, L); filmFoot(ctx, L, o); },
  },
  { id: 'postcard', name: 'Postcard', cat: 'basic', bg: fill('#f6f1e7'), fg: postcardFoot },
];

export const TEMPLATES = STYLES.flatMap((st) => COUNTS.map((n) => {
  const L = layout(n);
  return {
    id: `${st.id}-${n}`,
    name: st.name,
    cat: st.cat,
    size: L.W > L.H ? '15 × 10 cm' : '10 × 15 cm',
    w: L.W,
    h: L.H,
    slots: L.slots,
    bg: st.bg,
    fg: (ctx, W, H, o) => st.fg(ctx, L, o),
  };
}));

export function resolveTemplate(id) {
  return TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
}
