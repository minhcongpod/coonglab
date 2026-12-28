// Màn chụp (Figma 727:1273): khung thật của khách được phóng to, camera nằm ngay trong ô đang chụp.
// Chụp xong thì khung trượt sang ô kế tiếp; đủ ảnh thì thu ra cả khung, chạm vào ảnh nào để chụp lại ảnh đó.
import { S } from './state.js';
import { scaleTo } from './photo.js';
import { freeCanvas } from './util.js';
import { pinchZoom } from './zoom.js';
import { slideEdge } from './fx.js';
import { isWide } from './fit.js';

const WIDE = 0.83;   // ô đang chụp chiếm 83% bề ngang
const TOP = 32;      // khoảng trống phía trên ô đang chụp
const PAD = 8;       // lề quanh khung khi thu ra xem cả khung
const HINT = 16;     // dòng nhắc chụp lại nằm dưới khung chừng này
const SIDE = 212, SIDE_S = 120; // đã thu gọn bảng mà xem cả khung: chừa hai bên cho các nút nổi (MacBook, điện thoại)
const CELL = 640;    // px, cạnh dài của ảnh hiện trong ô
const SHARP = 1600;  // khi khách phóng to xem cả khung
const photoAt = (i) => (S.slots[i] && S.slots[i].photo) || null;

/**
 * @param {HTMLElement} main vùng nhìn, giữa thanh trên và bảng dưới
 * @param {{pick: (i: number) => void, toggle: () => void, floor: () => number, view: () => {l: number, r: number, full: boolean}}} o pick: chạm vào một ô · toggle: chạm vào phần khung ngoài các ô · floor: mép trên của kho ảnh, tính từ đầu vùng nhìn · view: bảng điều khiển đang che bao nhiêu ở bên trái (l), bên phải (r), full: đã thu gọn bảng (dock.js)
 */
export function cameraBoard(main, { pick, toggle, floor, view }) {
  const board = main.querySelector('.cx-board'), vf = board.querySelector('.cx-vf'), ringEl = board.querySelector('.cx-ring');
  const shade = main.querySelector('.cx-shade'), hint = main.querySelector('.cx-again');
  const art = board.querySelector('.cx-art'), circle = main.parentNode.querySelector('.cx-shutter circle');
  let t = null, base = 1; // base: px trên khung in -> px của board, đổi khi đổi khung hoặc đổi cỡ màn hình
  let cells = [];         // { el, photo, cv }
  let idx = 0, all = false, seen = '', high = 0; // seen, high: cỡ vùng nhìn của lần vẽ gần nhất

  board.addEventListener('click', (e) => {
    const c = e.target.closest('[data-slot]');
    if (c) pick(+c.dataset.slot); else if (!e.target.closest('.cx-vf')) toggle();
  });
  main.addEventListener('click', (e) => { if (e.target === main) toggle(); });

  // đang xem cả khung: hai ngón để phóng, một ngón để kéo; thả tay thì thay ảnh nét hơn
  let box = { x: 0, y: 0, w: 1, h: 1 };
  const zoom = pinchZoom(main, {
    els: () => [board], box: () => box, on: () => all,
    done(k) {
      if (k > 1.3) cells.forEach((c) => { if (c.photo && !c.sharp) { show(c, SHARP); c.sharp = true; } });
    },
  });

  // bề ngang còn lại cho hình, sau khi trừ bảng điều khiển
  const room = () => { const v = view(); return { ...v, W: main.clientWidth - v.l - v.r, H: main.clientHeight }; };
  const size = () => { const { l, W, H, full } = room(); return `${l}+${W}x${H}${full ? 'f' : ''}`; };
  // Mức phóng để ô r vừa vùng nhìn. Đã thu gọn bảng thì ô cao kín màn hình (Figma 907:4286)
  const zoomOf = (r) => { const { W, H, full } = room(); return full ? Math.min(W / r.w, H / r.h) : Math.min((WIDE * W) / r.w, (H - TOP - 16) / r.h); };
  const place = (el, r) => { el.style.cssText = `left:${r.x * base}px;top:${r.y * base}px;width:${r.w * base}px;height:${r.h * base}px`; };

  function measure() {
    base = Math.max(0.01, zoomOf(t.slots[0]));
    board.style.width = t.w * base + 'px';
    board.style.height = t.h * base + 'px';
    cells.forEach((c, i) => place(c.el, t.slots[i]));
  }
  // Đưa ô đang chụp (hoặc cả khung) vào giữa vùng nhìn. smooth: trượt mượt. fit: chỉ co giãn theo vùng nhìn nên nhanh hơn
  function aim(smooth, fit = false) {
    const { l, full, W, H } = room(), r = t.slots[idx];
    seen = size();
    main.style.setProperty('--il', `${l}px`);
    if (smooth && high) slideEdge(shade, high - H); // đủ ảnh thì bảng dưới thấp xuống, mở kho hay chọn khung thì cao lại
    high = H;
    let k, x, y;
    if (all) {
      const say = hint.offsetHeight && hint.offsetHeight + HINT; // có dòng nhắc thì chừa chỗ dưới khung
      const tall = Math.min(H - PAD * 2 - say, floor() - PAD); // kho mở ra không đè lên khung, nên mở hay đóng kho khung vẫn cùng cỡ, cùng chỗ (POD, 26/12/2026)
      k = Math.min((full ? W - (isWide() ? SIDE : SIDE_S) * 2 : W - PAD * 2 - 2) / t.w, tall / t.h);
      x = l + (W - t.w * k) / 2;
      y = full || t.w > t.h ? PAD + (tall - t.h * k) / 2 : PAD;
      hint.style.top = `${y + t.h * k + HINT}px`;
    } else {
      k = zoomOf(r);
      const w = t.w * k;
      x = W / 2 - (r.x + r.w / 2) * k;
      if (!isWide() && !full) x = w >= W ? Math.min(0, Math.max(W - w, x)) : (W - w) / 2; // điện thoại: khung luôn phủ kín bề ngang; màn lớn: ô luôn ở chính giữa
      const mid = (H - r.h * k) / 2;
      x += l;
      y = (full || r.w > r.h ? mid : Math.min(TOP, mid)) - r.y * k; // ô ngang thấp nên nằm giữa vùng nhìn
    }
    box = { x, y, w: t.w * k, h: t.h * k };
    zoom.reset();
    board.classList.toggle('go', smooth);
    board.classList.toggle('fit', smooth && fit);
    board.style.transform = `translate(${x}px,${y}px) scale(${k / base})`;
    place(vf, r); place(ringEl, r);
    ringEl.style.borderWidth = 3.7 * base / k + 'px';
  }

  // Hình khung: nền + hoạ tiết, ô ảnh để trống cho camera và ảnh phía dưới lộ ra
  function drawArt() {
    const x = art.getContext('2d');
    art.width = t.w; art.height = t.h;
    t.bg(x, t.w, t.h);
    t.slots.forEach((r) => x.clearRect(r.x, r.y, r.w, r.h));
    t.fg(x, t.w, t.h);
  }
  function setFrame(next) {
    t = next;
    cells.forEach((c) => { freeCanvas(c.cv); c.el.remove(); });
    cells = t.slots.map((_, i) => {
      const el = document.createElement('div');
      el.className = 'cx-cell';
      el.dataset.slot = i;
      board.insertBefore(el, vf);
      return { el, photo: null, cv: null };
    });
    measure(); drawArt();
    const now = t, again = () => { if (t === now && board.isConnected) drawArt(); };
    if (t.load && t.art() < 2) { // hiện bản nhỏ trước, có bản đủ nét thì thay
      if (!t.art()) t.loadSmall().then(() => { if (now.art() < 2) again(); }, () => {});
      t.load().then(again, () => {});
    }
  }
  function fill() {
    cells.forEach((c, i) => {
      const p = photoAt(i);
      if (p === c.photo) return;
      c.photo = p;
      c.sharp = false;
      if (p) show(c, CELL); else { freeCanvas(c.cv); c.cv = null; c.el.replaceChildren(`${i + 1}`); }
    });
  }
  function show(c, side) {
    freeCanvas(c.cv);
    c.cv = scaleTo((side > CELL && c.photo.hd.cv) || c.photo.preview, side);
    c.el.replaceChildren(c.cv);
  }
  // viền nút chụp đầy dần: khung 4 ảnh thì mỗi ảnh đi 1/4 vòng (Figma 682:5954)
  function drawRing() {
    const done = t.slots.filter((_, i) => photoAt(i)).length;
    circle.style.strokeDashoffset = 1 - done / t.slots.length;
    circle.style.opacity = done ? 1 : 0;
  }
  return {
    fill,
    // i: ô đang chụp · whole: thu ra cả khung
    draw(tpl, i, whole) {
      const same = tpl === t && tpl.slots.length === cells.length;
      if (!same) setFrame(tpl);
      idx = i; all = whole;
      fill(); drawRing(); aim(same);
    },
    // vừa mở hoặc đóng bảng chọn khung: khung thu nhỏ hoặc to ra theo chỗ còn lại, không nhảy
    refit() { if (t) aim(true, true); },
    // ẩn hiện bộ lọc cũng làm vùng nhìn đổi cỡ, nhưng lúc đó draw() đã tính rồi: bỏ qua để không cắt ngang cú trượt
    resize() { if (t && seen !== size()) { measure(); aim(false); } },
    free() { cells.forEach((c) => freeCanvas(c.cv)); freeCanvas(art); },
  };
}
