// Kích thước khung tính bằng pixel in ở 300dpi (vd 4x6 inch = 1200x1800).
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

export const RATIOS = [
  { id: '4x6', label: '4x6', w: 1200, h: 1800 },
  { id: '2x6', label: '2x6', w: 600, h: 1800 },
  { id: '1:1', label: '1:1', w: 1200, h: 1200 },
  { id: '3:4', label: '3:4', w: 1200, h: 1600 },
  { id: '4:3', label: '4:3', w: 1600, h: 1200 },
  { id: '9:16', label: '9:16', w: 1080, h: 1920 },
  { id: '6x4', label: '6x4', w: 1800, h: 1200 },
];

export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'xmas', label: 'Giáng sinh' },
  { id: 'basic', label: 'Cơ bản' }, // mọi khung không phải mùa lễ
];
export const inCategory = (t, cat) => cat === 'all' || (cat === 'basic' ? t.cat !== 'xmas' : t.cat === cat);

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
const XMAS = [
  (() => {
    const slots = [{ x: 84, y: 84, w: 1032, h: 1290 }];
    return {
      id: 'xmas-red', name: 'Noel đỏ', cat: 'xmas', size: '4 × 6 in', w: 1200, h: 1800, slots,
      bg(ctx, W, H) {
        const g = ctx.createRadialGradient(W / 2, H * 0.4, 100, W / 2, H * 0.5, H * 0.75);
        g.addColorStop(0, '#d11a2a'); g.addColorStop(1, '#8e0d18');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      },
      fg(ctx, W, H, o) {
        snowfield(ctx, W, H, { n: 26, seed: 11, color: 'rgba(255,255,255,.9)', rMin: 10, rMax: 26, avoid: slots, dots: 40 });
        text(ctx, 'Merry Christmas', W / 2, 1560, 124, '#fff', { weight: 400, align: 'center', family: HAND });
        text(ctx, o.date, 84, 1716, 34, 'rgba(255,255,255,.85)', { weight: 700 });
        drawLogo(ctx, W - 84, 1716, 40, { color: '#fff', accent: YELLOW, align: 'right' });
      },
    };
  })(),
  (() => {
    const P = 60, G = 24, cw = (1200 - 2 * P - G) / 2, ch = 600;
    const slots = [0, 1].flatMap((r) => [0, 1].map((c) => ({ x: P + c * (cw + G), y: P + r * (ch + G), w: cw, h: ch })));
    return {
      id: 'xmas-pine', name: 'Noel thông · 4 ảnh', cat: 'xmas', size: '4 × 6 in', w: 1200, h: 1800, slots,
      bg(ctx, W, H) { ctx.fillStyle = '#0e3b2c'; ctx.fillRect(0, 0, W, H); },
      fg(ctx, W, H, o) {
        snowfield(ctx, W, H, { n: 22, seed: 23, color: 'rgba(255,255,255,.85)', rMin: 9, rMax: 22, avoid: slots, dots: 50 });
        text(ctx, 'Merry Christmas', W / 2, 1490, 132, '#f2c75c', { weight: 400, align: 'center', family: HAND });
        text(ctx, `Giáng sinh an lành · ${o.date}`, W / 2, 1580, 34, 'rgba(255,255,255,.85)', { weight: 500, align: 'center' });
        drawLogo(ctx, W / 2, 1720, 48, { color: '#fff', accent: '#f2c75c', align: 'center' });
      },
    };
  })(),
  (() => {
    const slots = [0, 1, 2].map((i) => ({ x: 48, y: 48 + i * 444, w: 504, h: 420 }));
    return {
      id: 'xmas-strip', name: 'Photostrip Noel', cat: 'xmas', size: '2 × 6 in', w: 600, h: 1800, slots,
      bg(ctx, W, H) { ctx.fillStyle = '#c8102e'; ctx.fillRect(0, 0, W, H); },
      fg(ctx, W, H, o) {
        snowfield(ctx, W, H, { n: 10, seed: 37, color: 'rgba(255,255,255,.9)', rMin: 9, rMax: 20, avoid: slots, dots: 24 });
        text(ctx, 'Merry Xmas', W / 2, 1520, 96, '#fff', { weight: 400, align: 'center', family: HAND });
        text(ctx, o.date, W / 2, 1600, 30, 'rgba(255,255,255,.85)', { weight: 700, align: 'center' });
        drawLogo(ctx, W / 2, 1716, 52, { color: '#fff', accent: YELLOW, align: 'center' });
      },
    };
  })(),
  (() => {
    const slots = [{ x: 72, y: 72, w: 936, h: 936 }];
    return {
      id: 'xmas-polaroid', name: 'Polaroid tuyết', cat: 'xmas', size: '3.6 × 4.3 in', w: 1080, h: 1300, slots,
      bg(ctx, W, H) { ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, W, H); },
      fg(ctx, W, H, o) {
        snowfield(ctx, W, H, { n: 14, seed: 41, color: '#b9cbe0', rMin: 8, rMax: 18, avoid: [...slots, { x: 60, y: 1080, w: 960, h: 140 }], dots: 20 });
        text(ctx, 'Giáng sinh an lành', 84, 1160, 66, '#b3121f', { weight: 400, family: HAND });
        text(ctx, o.date, 86, 1220, 30, '#555', { weight: 500 });
        drawLogo(ctx, W - 84, 1210, 36, { color: '#222', align: 'right' });
      },
    };
  })(),
];

// Khung tối giản: nền trắng/đen, không chữ. Hai cột, trục giữa rộng gấp đôi lề để cắt đôi chia 2 người
// (mỗi nửa sau khi cắt có lề trái/phải bằng nhau). Lề trái = trên = phải, lề dưới lớn hơn.
function minimalFrame(n, dark) {
  const land = n === 2; // 2 ảnh: khổ ngang 6x4 để ảnh không quá dài
  const W = land ? 1800 : 1200;
  const H = land ? 1200 : 1800;
  const P = 48; // lề trái, trên, phải
  const PB = 192; // lề dưới
  const G = 24; // khe giữa các ảnh
  const MID = 2 * P; // khe trục giữa (đường cắt)
  const rows = n / 2;
  const cw = (W - 2 * P - MID) / 2;
  const ch = Math.floor((H - P - PB - (rows - 1) * G) / rows);
  const slots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) slots.push({ x: P + c * (cw + MID), y: P + r * (ch + G), w: cw, h: ch });
  }
  return {
    id: `min-${dark ? 'b' : 'w'}-${n}`,
    name: `Tối giản ${dark ? 'đen' : 'trắng'} · ${n} ảnh`,
    cat: 'minimal',
    size: land ? '6 × 4 in' : '4 × 6 in',
    w: W,
    h: H,
    slots,
    bg(ctx, w, h) {
      ctx.fillStyle = dark ? '#000' : '#fff';
      ctx.fillRect(0, 0, w, h);
    },
    fg() {},
  };
}
const MINIMAL = [false, true].flatMap((dark) => [2, 4, 6, 8].map((n) => minimalFrame(n, dark)));

export const TEMPLATES = [
  ...XMAS,
  ...MINIMAL,
  {
    id: 'polaroid',
    name: 'Polaroid trắng',
    cat: 'film',
    size: '3.6 × 4.3 in',
    w: 1080,
    h: 1300,
    slots: [{ x: 72, y: 72, w: 936, h: 936 }],
    bg(ctx, W, H) {
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      text(ctx, `Coong Cafe · ${o.date}`, 84, 1150, 40, '#222', { weight: 500 });
      drawLogo(ctx, W - 84, 1150, 36, { color: '#222', align: 'right' });
    },
  },
  {
    id: 'signature',
    name: 'Coong Signature',
    cat: 'signature',
    size: '4 × 6 in',
    w: 1200,
    h: 1800,
    slots: [{ x: 84, y: 84, w: 1032, h: 1376 }],
    bg(ctx, W, H) {
      ctx.fillStyle = YELLOW;
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      drawLogo(ctx, 84, 1610, 120, { color: '#000', accent: '#fff' });
      text(ctx, 'Chỉnh chuẩn màu, in liền tay.', 88, 1680, 36, '#000', { weight: 500 });
      text(ctx, o.date, W - 84, 1610, 44, '#000', { weight: 700, align: 'right' });
      text(ctx, 'COONG CAFE · COONG NỢ', W - 84, 1680, 26, '#000', { weight: 700, align: 'right', spacing: 3 });
    },
  },
  {
    id: 'signature-dark',
    name: 'Coong Đêm',
    cat: 'signature',
    size: '4 × 6 in',
    w: 1200,
    h: 1800,
    slots: [
      { x: 72, y: 72, w: 1056, h: 780 },
      { x: 72, y: 876, w: 1056, h: 780 },
    ],
    bg(ctx, W, H) {
      ctx.fillStyle = '#0b0b0b';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      drawLogo(ctx, 72, 1750, 64, { color: '#fff' });
      text(ctx, o.date, W - 72, 1750, 36, YELLOW, { weight: 700, align: 'right' });
    },
  },
  {
    id: 'strip3',
    name: 'Photostrip 3 ô',
    cat: 'booth',
    size: '2 × 6 in',
    w: 600,
    h: 1800,
    slots: [
      { x: 48, y: 48, w: 504, h: 468 },
      { x: 48, y: 540, w: 504, h: 468 },
      { x: 48, y: 1032, w: 504, h: 468 },
    ],
    bg(ctx, W, H) {
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      drawLogo(ctx, W / 2, 1630, 72, { color: '#fff', align: 'center' });
      text(ctx, o.date, W / 2, 1700, 30, 'rgba(255,255,255,.6)', { align: 'center' });
    },
  },
  {
    id: 'strip4',
    name: 'Photostrip 4 ô',
    cat: 'booth',
    size: '2 × 6 in',
    w: 600,
    h: 1800,
    slots: [
      { x: 40, y: 40, w: 520, h: 360 },
      { x: 40, y: 420, w: 520, h: 360 },
      { x: 40, y: 800, w: 520, h: 360 },
      { x: 40, y: 1180, w: 520, h: 360 },
    ],
    bg(ctx, W, H) {
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      drawLogo(ctx, W / 2, 1655, 64, { color: '#111', align: 'center' });
      text(ctx, `Coong Cafe · ${o.date}`, W / 2, 1720, 28, '#555', { align: 'center' });
    },
  },
  {
    id: 'grid4',
    name: 'Photobooth 2×2',
    cat: 'booth',
    size: '4 × 6 in',
    w: 1200,
    h: 1800,
    slots: [
      { x: 60, y: 60, w: 528, h: 704 },
      { x: 612, y: 60, w: 528, h: 704 },
      { x: 60, y: 788, w: 528, h: 704 },
      { x: 612, y: 788, w: 528, h: 704 },
    ],
    bg(ctx, W, H) {
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      drawLogo(ctx, 64, 1650, 96, { color: '#111' });
      text(ctx, o.date, W - 64, 1650, 40, '#111', { weight: 700, align: 'right' });
      text(ctx, 'Nơi khoảnh khắc hoá thành bản in.', 66, 1720, 32, '#555');
    },
  },
  {
    id: 'film',
    name: 'Film 35mm',
    cat: 'film',
    size: '6 × 4 in',
    w: 1800,
    h: 1200,
    slots: [{ x: 120, y: 170, w: 1560, h: 860 }],
    bg(ctx, W, H) {
      ctx.fillStyle = '#121110';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      ctx.save();
      ctx.fillStyle = '#e9e4da';
      for (let x = 40; x < W - 40; x += 92) {
        roundRect(ctx, x, 50, 52, 70, 10);
        ctx.fill();
        roundRect(ctx, x, H - 120, 52, 70, 10);
        ctx.fill();
      }
      ctx.restore();
      text(ctx, 'COONG 400', 130, 155, 30, '#ff9d2e', { weight: 700, spacing: 6 });
      text(ctx, `▸ 24   ${o.date}`, W - 130, 155, 30, '#ff9d2e', { weight: 700, align: 'right', spacing: 4 });
      text(ctx, 'coong lab', 130, H - 140 + 0, 26, '#ff9d2e', { weight: 700, spacing: 4 });
      text(ctx, '24A', W - 130, H - 140, 26, '#ff9d2e', { weight: 700, align: 'right', spacing: 4 });
    },
  },
  {
    id: 'postcard',
    name: 'Postcard Coong',
    cat: 'postcard',
    size: '6 × 4 in',
    w: 1800,
    h: 1200,
    slots: [{ x: 60, y: 60, w: 1000, h: 1080 }],
    bg(ctx, W, H) {
      ctx.fillStyle = '#f6f1e7';
      ctx.fillRect(0, 0, W, H);
    },
    fg(ctx, W, H, o) {
      const x0 = 1120;
      text(ctx, 'POSTCARD', x0, 150, 64, '#1a1a1a', { weight: 700, spacing: 6 });
      text(ctx, 'Gửi từ Coong Cafe', x0, 210, 34, '#555');
      // tem
      ctx.save();
      ctx.fillStyle = YELLOW;
      ctx.fillRect(W - 260, 80, 180, 220);
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 3;
      ctx.strokeRect(W - 250, 90, 160, 200);
      ctx.restore();
      drawLogo(ctx, W - 170, 205, 30, { color: '#000', accent: '#fff', align: 'center' });
      text(ctx, o.date, W - 170, 260, 24, '#000', { weight: 700, align: 'center' });
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = 480 + i * 110;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(W - 80, y);
        ctx.stroke();
      }
      ctx.restore();
      drawLogo(ctx, W - 80, H - 70, 36, { color: '#1a1a1a', align: 'right' });
    },
  },
  {
    id: 'single',
    name: 'Ảnh đơn',
    cat: 'free',
    size: 'Tuỳ tỉ lệ',
    free: true,
    w: 1200,
    h: 1800,
    slots: [{ x: 0, y: 0, w: 1200, h: 1800 }],
    bg(ctx, W, H) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
    },
    fg() {},
  },
];

// Trả về khung đã áp tỉ lệ (với khung "Ảnh đơn").
export function resolveTemplate(id, ratioId) {
  const t = TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
  if (!t.free) return t;
  const r = RATIOS.find((x) => x.id === ratioId) || RATIOS[0];
  return { ...t, w: r.w, h: r.h, size: r.label, slots: [{ x: 0, y: 0, w: r.w, h: r.h }] };
}
