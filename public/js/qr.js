// Mã QR của link xem ảnh. Chỉ làm đúng một cỡ: phiên bản 2, mức L, kiểu chữ và số in hoa, tối đa 47 ký tự.
// Ít ô nhất có thể nên in nhỏ khoảng 1 cm vẫn quét được.
const N = 25, DATA = 34, EC = 10, QUIET = 3; // QUIET: viền trắng quanh mã, tính theo ô
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

function codewords(text) {
  let bits = '';
  const put = (v, n) => { bits += v.toString(2).padStart(n, '0'); };
  put(2, 4); put(text.length, 9);
  for (let i = 0; i < text.length; i += 2) {
    const a = ABC.indexOf(text[i]), b = i + 1 < text.length ? ABC.indexOf(text[i + 1]) : -1;
    if (a < 0 || (b < 0 && i + 1 < text.length)) throw new Error('qr');
    if (b < 0) put(a, 6); else put(a * 45 + b, 11);
  }
  if (bits.length > DATA * 8) throw new Error('qr');
  bits = bits.padEnd(Math.min(DATA * 8, bits.length + 4), '0');
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
  const d = bits.match(/.{8}/g).map((x) => parseInt(x, 2));
  for (let k = 0; d.length < DATA; k++) d.push(k % 2 ? 17 : 236);
  // Reed-Solomon
  const mul = (x, y) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 0x11d); if ((y >> i) & 1) r ^= x; } return r; };
  let gen = [1], root = 1;
  for (let i = 0; i < EC; i++) {
    const g = [...gen, 0];
    gen.forEach((c, k) => { g[k + 1] ^= mul(c, root); });
    gen = g; root = mul(root, 2);
  }
  const rem = [...d, ...Array(EC).fill(0)];
  for (let i = 0; i < DATA; i++) { const f = rem[i]; if (f) gen.forEach((c, k) => { rem[i + k] ^= mul(c, f); }); }
  return [...d, ...rem.slice(DATA)];
}

/** Trả về N hàng, mỗi hàng N ô 0 hoặc 1 (1 là đen) */
export function qrMatrix(text) {
  const m = Array.from({ length: N }, () => Array(N).fill(-1));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) m[r][c] = +v; };
  [[0, 0], [0, N - 7], [N - 7, 0]].forEach(([r0, c0]) => { // ba ô định vị
    for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
      const e = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      set(r0 + r, c0 + c, e !== 2 && e < 4);
    }
  });
  for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(18 + r, 18 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < N - 8; i++) { m[6][i] = m[i][6] = +(i % 2 === 0); }
  // thông tin định dạng: mức L, mặt nạ 0
  const fmt = 0b111011111000100, bit = (i) => (fmt >> i) & 1;
  for (let i = 0; i < 15; i++) {
    if (i < 6) m[i][8] = bit(i); else if (i < 8) m[i + 1][8] = bit(i); else m[N - 15 + i][8] = bit(i);
    if (i < 8) m[8][N - 1 - i] = bit(i); else if (i < 9) m[8][15 - i] = bit(i); else m[8][14 - i] = bit(i);
  }
  m[N - 8][8] = 1;
  const cw = codewords(text), bits = cw.map((x) => x.toString(2).padStart(8, '0')).join('');
  let k = 0, up = true;
  for (let c = N - 1; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < N; i++) {
      const r = up ? N - 1 - i : i;
      for (const x of [c, c - 1]) if (m[r][x] < 0) m[r][x] = (bits[k++] === '1') ^ ((r + x) % 2 === 0);
    }
  }
  return m;
}

export const qrSide = (cell) => (N + QUIET * 2) * cell;
// at: { x, y, cell, w?, color? }. w: bề rộng nền nếu cần rộng hơn mã (che gọn chữ bên dưới); color: màu phần nền rộng thêm
export function drawQr(ctx, matrix, { x, y, cell, w, color }) {
  const side = qrSide(cell), x0 = x + ((w || side) - side) / 2 + QUIET * cell, y0 = y + QUIET * cell;
  if (w) { ctx.fillStyle = color || '#fff'; ctx.fillRect(x, y, w, side); }
  ctx.fillStyle = '#fff'; ctx.fillRect(x0 - QUIET * cell, y, side, side);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  matrix.forEach((row, r) => { // gộp các ô liền nhau trong một hàng để không hở vạch khi thu nhỏ
    for (let c = 0; c < N; c++) if (row[c]) { let e = c; while (row[e + 1]) e++; ctx.rect(x0 + c * cell, y0 + r * cell, (e - c + 1) * cell, cell); c = e; }
  });
  ctx.fill();
}

// Chỗ đặt mã trên từng khung: phần trang trí ít quan trọng nhất, không đè ảnh. [x, y, cỡ một ô, bề rộng nền, màu nền]
// Khung 2, 4, 6 ảnh in xong cắt đôi: mã luôn nằm trọn ở nửa bên phải, không đặt vào khe giữa.
const SPOT = {
  'basic-1': [997, 1536, 5], 'basic-2': [1628, 1064, 4], 'basic-4': [997, 1488, 5], 'basic-6': [1064, 1664, 4], 'basic-1n': [1628, 979, 5], 'basic-6n': [997, 1597, 5],
  'ny-1-1': [1021, 1621, 5], 'ny-1-2': [1562, 1064, 4, 176], 'ny-1-4': [1060, 1666, 4], 'ny-1-6': [750, 1636, 5, 300, '#0d1238'],
  'ny-8-1': [420, 1624, 4], 'ny-8-2': [1540, 1028, 5, 182], 'ny-8-4': [960, 1411, 5], 'ny-8-6': [742, 1658, 4, 316],
  'ny-2-1': [763, 1515, 5], 'ny-2-2': [1498, 1060, 4], 'ny-2-4': [710, 1640, 4], 'ny-2-6': [755, 1620, 4, 240, '#f8efde'],
  'ny-11-1': [842, 1636, 5], 'ny-11-2': [1548, 1070, 4], 'ny-11-4': [1024, 1620, 5], 'ny-11-6': [752, 1662, 4, 316, '#f0452b'],
  'cp-1-1': [523, 1632, 5], 'cp-1-2': [1648, 1064, 4], 'cp-1-4': [1062, 1346, 4], 'cp-1-6': [1040, 1644, 4],
  'cp-2-1': [742, 1608, 5], 'cp-2-2': [1640, 1068, 4], 'cp-2-4': [1056, 1362, 4], 'cp-2-6': [1036, 1644, 4],
  'fr-01': [1040, 1362, 4], 'fr-02': [1062, 1664, 4], 'fr-03': [524, 1620, 4], 'fr-06': [1130, 1068, 4], 'fr-09': [930, 1462, 4],
  'fr-14': [1553, 943, 4], 'fr-17': [930, 1480, 5], 'fr-21': [1345, 1040, 4], 'pc-04': [988, 1568, 4], 'pc-12': [1062, 1634, 4],
  'pc-14': [1520, 990, 4], 'pc-15': [1040, 1660, 4], 'pc-23': [1050, 1654, 4], 'bt-01': [1560, 962, 4], 'bt-05': [1002, 1612, 4],
  'bt-09': [900, 1012, 5], 'bt-11': [1000, 1424, 4], 'bt-13': [1000, 1610, 5], 'bt-20': [650, 1652, 4], 'bt-22': [1550, 898, 4],
  'bc-01': [952, 1557, 5], 'bc-05': [950, 1500, 5], 'bc-12': [1050, 1608, 4], 'bc-20': [1042, 1660, 4], 'bc-22': [992, 1644, 4],
};
// Khung khách tự tải lên: tìm từ góc dưới phải một chỗ không chạm ô ảnh và không nằm trên đường cắt giữa. Không có chỗ thì đặt sát góc dưới phải.
export function qrSpot(t) {
  const s = SPOT[t.id];
  if (s) return { x: s[0], y: s[1], cell: s[2], w: s[3], color: s[4] };
  for (const cell of [5, 4]) {
    const d = qrSide(cell), hit = (x, y) => t.slots.some((o) => x < o.x + o.w && x + d > o.x && y < o.y + o.h && y + d > o.y);
    for (let y = t.h - d - 24; y >= 24; y -= 8) for (let x = t.w - d - 24; x >= 24; x -= 8) {
      if (!hit(x, y) && (t.slots.length === 1 || x > t.w / 2 || x + d < t.w / 2)) return { x, y, cell };
    }
  }
  return { x: t.w - 136, y: t.h - 136, cell: 4 };
}
