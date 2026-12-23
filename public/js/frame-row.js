// Hàng khung + nút tải khung lên, dùng ở màn chụp và trang Xuất.
import { S, nSlots } from './state.js';
import { TEMPLATES, resolveTemplate } from './templates.js';
import { addFrame, removeFrame } from './custom.js';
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
const labelOf = (t) => (t.cat === 'basic' ? `Khung trắng ${t.slots.length} ảnh` : esc(t.name));

/**
 * @param {HTMLElement} root
 * @param {{pick: (id: string) => void, only?: boolean}} o only: chỉ nhận khung tải lên có đúng số ảnh đang lọc
 * @returns {(filter: {n?: number, cat?: string}) => void} vẽ hàng khung. n: số ảnh (0 = mọi khung), cat: nhóm khung
 */
export function frameRow(root, { pick, only = false }) {
  root.insertAdjacentHTML('beforeend', `<div class="xp-frames"></div>${FRAME_FILE}`);
  const row = root.querySelector('.xp-frames');
  let shown = '', items = [], count = 0, run = 0;

  function build(list) {
    row.innerHTML = list.map((t) => `<button class="xp-fr" data-id="${t.id}" aria-label="${labelOf(t)}"><img alt="" style="${sizeOf(t)}"></button>`).join('')
      + `<button class="xp-fr up" data-up aria-label="Tải khung lên">${mico('inbox')}</button>`;
    items = list.map((t, i) => ({ id: t.id, el: row.children[i], img: row.children[i].firstElementChild }));
    items.forEach(({ id, el }) => { el.onclick = () => { if (id !== S.tpl) pick(id); }; });
    frameUpload(row.lastElementChild, root.querySelector('input'), () => count || nSlots(), async (id) => {
      const k = resolveTemplate(id).slots.length;
      if (only && k !== count) { await removeFrame(id).catch(() => {}); toast(`Khung này có ${k} ảnh, cần khung ${count} ảnh`); } else pick(id);
    });
  }
  function mark() {
    items.forEach(({ id, el }) => { el.classList.toggle('on', id === S.tpl); el.setAttribute('aria-pressed', id === S.tpl); });
    const on = row.querySelector('.on');
    if (!on) return;
    const l = on.offsetLeft - row.offsetLeft;
    if (l < row.scrollLeft || l + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = l - 16;
  }
  // Hình khung: vẽ ngay những khung đang thấy, phần khuất vẽ dần để mở bảng không khựng
  function paint() {
    const mine = ++run;
    const from = Math.max(0, items.findIndex(({ el }) => el.offsetLeft - row.offsetLeft + el.offsetWidth > row.scrollLeft));
    const todo = [...items.slice(from), ...items.slice(0, from)];
    const some = (n) => todo.splice(0, n).forEach(({ id, img }) => { const url = mini(id, PX); if (img.src !== url) img.src = url; });
    const next = () => { if (mine !== run || !row.isConnected || !todo.length) return; some(STEP); requestAnimationFrame(next); };
    some(FIRST);
    requestAnimationFrame(next);
  }
  return ({ n = 0, cat = '' }) => {
    count = n;
    const list = TEMPLATES.filter((t) => (!n || t.slots.length === n) && (!cat || t.cat === cat)).sort((a, b) => !!a.mine - !!b.mine);
    const ids = list.map((t) => `${t.id}/${t.slots.length}`).join();
    if (ids !== shown) { shown = ids; build(list); }
    mark();
    paint();
  };
}
