// Bảng chọn khung: tab theo số ảnh, hàng khung, nút tải khung lên, dùng ở màn chụp và trang Xuất.
import { S, nSlots, tplNow } from './state.js';
import { CATEGORIES, TEMPLATES, THEMES } from './templates.js';
import { UPLOAD, addFrame } from './custom.js';
import { mini } from './previews.js';
import { hideBusy, mico, showBusy, toast } from './ui.js';
import { esc } from './util.js';

export const FRAME_FILE = '<input type="file" accept="image/png,image/jpeg,image/webp" hidden>';
const FRAME_ERR = {
  decode: 'Không mở được ảnh này. Hãy dùng file PNG.',
  ratio: 'Khung phải đúng tỉ lệ 10 × 15 cm',
  empty: 'File này trong suốt hoàn toàn, chưa có khung',
  store: 'Máy không cho lưu khung. Thử tắt chế độ ẩn danh.',
};
// Nối nút với ô chọn file; đọc xong khung thì gọi done(id)
export function frameUpload(button, input, count, done) {
  button.onclick = () => { input.value = ''; input.click(); };
  input.onchange = async () => {
    const f = input.files[0];
    if (!f) return;
    showBusy('Đang đọc khung…');
    try { await done(await addFrame(f, count())); } catch (e) { toast(FRAME_ERR[e.message] || 'Không thêm được khung này'); } finally { hideBusy(); }
  };
}

const PX = 160, SIDE = 49; // cạnh dài: ảnh vẽ ra (px) và chỗ hiện trên màn hình
const FIRST = 9, STEP = 3; // số khung vẽ ngay (kín bề ngang màn hình) và mỗi nhịp sau đó
const sizeOf = (t) => {
  const k = PX / Math.max(t.w, t.h), w = Math.round(t.w * k), h = Math.round(t.h * k);
  return `width:${w * SIDE / PX}px;height:${h * SIDE / PX}px`;
};
const labelOf = (t) => (t.cat === 'basic' ? `${t.name} ${t.slots.length} ảnh` : esc(t.name));

/**
 * @param {HTMLElement} root
 * @param {(id: string) => void} pick
 * @returns {(filter: {n?: number, cat?: string}) => void} vẽ hàng khung. n: số ảnh (0 = mọi khung), cat: nhóm khung
 */
function frameRow(root, pick) {
  root.insertAdjacentHTML('beforeend', `<div class="xp-frames"></div>${UPLOAD ? FRAME_FILE : ''}`);
  const row = root.querySelector('.xp-frames');
  let shown = '', items = [], count = 0, run = 0;

  function build(list) {
    row.innerHTML = list.map((t) => `<button class="xp-fr" data-id="${t.id}" aria-label="${labelOf(t)}"><img alt="" style="${sizeOf(t)}"></button>`).join('')
      + (UPLOAD ? `<button class="xp-fr up" data-up aria-label="Tải khung lên">${mico('inbox')}</button>` : '');
    items = list.map((t, i) => ({ id: t.id, el: row.children[i], img: row.children[i].firstElementChild }));
    items.forEach(({ id, el }) => { el.onclick = () => { if (id !== S.tpl) pick(id); }; });
    if (UPLOAD) frameUpload(row.lastElementChild, root.querySelector('input'), () => count || nSlots(), pick);
  }
  function mark() {
    items.forEach(({ id, el }) => { el.classList.toggle('on', id === S.tpl); el.setAttribute('aria-pressed', id === S.tpl); });
    const on = row.querySelector('.on');
    if (!on) return;
    const l = on.offsetLeft - row.offsetLeft;
    if (l < row.scrollLeft || l + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = l - 16;
  }
  // Hình khung: vẽ ngay những khung đang thấy, phần khuất vẽ dần để mở bảng không khựng
  function paint(wait) {
    const mine = ++run;
    const from = Math.max(0, items.findIndex(({ el }) => el.offsetLeft - row.offsetLeft + el.offsetWidth > row.scrollLeft));
    const todo = [...items.slice(from), ...items.slice(0, from)];
    const some = (n) => todo.splice(0, n).forEach(({ id, img }) => { const url = mini(id, PX, { bare: true }); if (img.src !== url) img.src = url; });
    const next = () => { if (mine !== run || !row.isConnected || !todo.length) return; some(STEP); requestAnimationFrame(next); };
    some(FIRST);
    if (wait) setTimeout(next, 700); else requestAnimationFrame(next); // vừa mở bảng: đợi thẻ hiện xong mới vẽ phần khuất
  }
  return ({ n = 0, cat = '', wait = false }) => {
    count = n;
    const list = TEMPLATES.filter((t) => (!n || t.slots.length === n) && (!cat || t.cat === cat)).sort((a, b) => !!a.mine - !!b.mine);
    const ids = list.map((t) => `${t.id}/${t.slots.length}`).join();
    if (ids !== shown) { shown = ids; build(list); }
    mark();
    paint(wait);
  };
}

const TABS = [...THEMES, 1, 2, 4, 6]; // số: khung có bấy nhiêu ảnh
// tab có khung đang dùng; 0: không tab nào có (khung tải lên có số ảnh lạ), khi đó hiện mọi khung
const tabOf = (t) => (TABS.includes(t.cat) ? t.cat : TABS.includes(t.slots.length) ? t.slots.length : 0);
/** Bảng chọn khung đầy đủ, dùng chung cho màn chụp và trang Xuất. */
export function framePicker(root, pick) {
  root.insertAdjacentHTML('beforeend', `<div class="cx-ftabs">${TABS.map((k) => `<button data-n="${k}">${CATEGORIES.find((c) => c.id === `${k}`).label}</button>`).join('')}</div>`);
  const tabs = [...root.querySelector('.cx-ftabs').children], drawRow = frameRow(root, pick);
  const bar = root.querySelector('.cx-ftabs');
  let tab = tabOf(tplNow());
  const draw = (wait = false) => {
    tabs.forEach((b, i) => b.classList.toggle('on', TABS[i] === tab));
    const on = tabs[TABS.indexOf(tab)];
    if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; // tab đang mở luôn nằm trong tầm nhìn
    drawRow(THEMES.includes(tab) ? { cat: tab, wait } : { n: tab, wait });
  };
  tabs.forEach((b, i) => { b.onclick = () => { tab = TABS[i]; draw(); }; });
  return {
    draw: () => draw(),
    open() { tab = tabOf(tplNow()); draw(true); },
    // vừa đổi khung: khung mới không thuộc tab đang mở (khung tải lên) thì chuyển sang tab có nó
    follow() {
      const t = tplNow();
      if (THEMES.includes(tab) ? t.cat !== tab : tab !== t.slots.length) tab = tabOf(t);
      draw();
    },
  };
}
