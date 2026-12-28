// Trang chủ: tường ảnh chọn khung (Figma 704:836).
import { S, ensureSlots, tplNow } from './state.js';
import { CATEGORIES, DEFAULT_TPL, TEMPLATES, inCategory, resolveTemplate, wallOrder } from './templates.js';
import { addFrame, myFrames, removeFrame } from './custom.js';
import { isWide } from './fit.js';
import { mini, trimWall, wallReady, wallThumb } from './previews.js';
import { definePage } from './nav.js';
import { startShoot } from './shoot.js';
import { popIn } from './fx.js';
import { track } from './firebase.js';
import { LOGO_BTN, app, hideBusy, mico, sheet, showBusy } from './ui.js';
import { esc } from './util.js';

const CAM321 = `<svg width="51" height="44" viewBox="0 0 51 44" aria-hidden="true"><path d="M45.48 8.06h-5.03a2 2 0 0 1-1.62-.92L37.2 3.74C36.75 2.91 35.9 1.23 35.04.74A5.9 5.9 0 0 0 32.17 0h-13.7c-1.01 0-2 .25-2.87.74-.86.49-1.41 2.17-1.86 3l-1.64 3.4a1.9 1.9 0 0 1-1.61.92H5.46C2.44 8.06 0 10.3 0 13.05v25.5c0 2.75 2.44 4.99 5.46 4.99h40.02c3.02 0 5.46-2.24 5.46-4.99v-25.5c0-2.75-2.44-4.99-5.46-4.99Z" fill="#000"/><circle cx="43.66" cy="14.7" r="1.75" fill="#fc0"/><path d="M36.28 24.4a5.36 5.36 0 0 0-9.15-3.78l-5.45 5.45a2.35 2.35 0 1 1 0-3.33l.77.77 2.13-2.13-.77-.77a5.36 5.36 0 1 0 0 7.58l5.45-5.45a2.35 2.35 0 1 1 0 3.33l-.77-.77-2.12 2.13.76.76a5.36 5.36 0 0 0 9.15-3.79Z" fill="#fc0"/><rect x="19.2" y="5.3" width="25" height="2.76" rx="1.38" fill="#fc0"/></svg>`;
const UP = `<button class="cbtn" data-act="up" aria-label="Tải khung của bạn lên">${mico('inbox')}</button>`;
const CARDS = '.hm-my, .hm-wall > div > .hm-it';
const wallCols = () => {
  const c = document.documentElement.classList;
  if (c.contains('wide')) return Math.max(3, Math.round((app.clientWidth - 440) / 200)); // bên trái là bảng 440
  return c.contains('land') ? 4 : 2;
};
// tên và dòng phụ của khung ở thanh đang chọn
function tplLabel(t) {
  const n = `${t.slots.length} ảnh`;
  if (t.mine) return [t.name, `Của bạn · ${n}`];
  if (t.cat === 'basic') return [t.name, `Cơ bản · ${n}`];
  return [t.name.replace(/, \d ảnh$/, ''), `${CATEGORIES.find((c) => c.id === t.cat)?.label || ''} · ${n}`];
}
// ----- khung của khách: tải lên nhiều file một lúc, xoá từng khung -----
function upload() {
  const f = document.createElement('input');
  f.type = 'file'; f.accept = 'image/png,image/webp'; f.multiple = true;
  f.onchange = () => { if (f.files.length) addFrames([...f.files]); };
  f.click();
}
async function addFrames(files) {
  showBusy('Đang đọc khung…');
  let last = '', bad = 0;
  for (const f of files) try { last = await addFrame(f); } catch (e) { bad++; console.warn('[khung]', f.name, e.message); }
  hideBusy();
  if (S.view !== 'home') return;
  if (last) {
    S.tpl = last; S.tplCat = 'mine';
    ensureSlots();
    track('frame_upload', { count: files.length - bad });
    render();
    popIn(app.querySelectorAll(CARDS), 0);
  }
  if (!bad) return;
  const v = await sheet(`<div class="fr-ask xl"><b>${files.length > 1 ? `${bad} khung chưa dùng được` : 'Chưa dùng được khung này'}</b><p>Cần PNG 10 × 15 cm, ô ảnh trong suốt.</p><div class="fr-n"><button class="btn" data-v="">Đóng</button><button class="btn y" data-v="1">Chọn file khác</button></div></div>`, true);
  if (v) upload();
}
async function dropFrame(t) {
  if (!await sheet(`<div class="fr-ask xl"><b>Xoá khung này?</b><p>${esc(t.name)} · ${t.slots.length} ảnh</p><div class="fr-n"><button class="btn" data-v="">Giữ lại</button><button class="btn red" data-v="1">Xoá</button></div></div>`, true)) return;
  await removeFrame(t.id);
  if (S.tpl === t.id) { S.tpl = (myFrames()[0] || resolveTemplate(DEFAULT_TPL)).id; ensureSlots(); }
  render();
}
function render() {
  trimWall();
  const cats = CATEGORIES.filter((c) => c.id !== 'mine' || myFrames().length);
  if (!cats.some((c) => c.id === S.tplCat)) S.tplCat = cats[0].id;
  const list = wallOrder(TEMPLATES.filter((t) => inCategory(t, S.tplCat)));
  // tường ảnh: khung sau luôn xếp vào cột đang ngắn nhất
  const cols = Array.from({ length: wallCols() }, () => ({ h: 0, l: [] }));
  list.forEach((t) => {
    const c = cols.reduce((a, b) => (b.h < a.h - 0.001 ? b : a));
    c.l.push(t); c.h += t.h / t.w + (t.mine ? 59 : 12) / 165; // khung của khách có thêm dải tên
  });
  const card = (t) => {
    const it = `<button class="hm-it" data-tpl="${t.id}" style="aspect-ratio:${t.w}/${t.h}" aria-label="${esc(tplLabel(t).join(', '))}"><img alt=""></button>`;
    return t.mine ? `<div class="hm-my">${it}<div><b>${esc(t.name)}</b><button data-del="${t.id}" aria-label="Xoá khung ${esc(t.name)}">${mico('trash', 18)}</button></div></div>` : it; // Figma 965:2378
  };
  app.innerHTML = `
  <div class="screen hm">
    <div class="hm-sc">
      <div class="hm-top">${LOGO_BTN}${UP}</div>
      <div class="hm-321"><i aria-hidden="true">3</i><i aria-hidden="true">2</i><i aria-hidden="true">1</i><button data-act="cam" aria-label="Lên hình">${CAM321}</button></div>
      <div class="hm-tabs">${cats.map((c) => `<button class="hm-tab ${S.tplCat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
      <div class="hm-wall">${cols.map((c) => `<div>${c.l.map(card).join('')}</div>`).join('')}</div>
    </div>
    <div class="hm-bar"><img alt=""><div><b></b><small></small></div><button class="btn lg y" data-act="use">${mico('camExt', 20)}Lên hình</button></div>
    <div class="hm-side">
      <div class="hm-top">${LOGO_BTN}${UP}</div>
      <div class="hm-321"><i aria-hidden="true">3</i><i aria-hidden="true">2</i><i aria-hidden="true">1</i><button data-act="cam" aria-label="Lên hình">${CAM321}</button></div>
      <div class="hm-big"><img alt=""></div>
      <div class="hm-name"><b></b><small></small></div>
      <button class="btn lg y" data-act="use">${mico('camExt')}Lên hình</button>
    </div>
  </div>`;
  const q = (s) => app.querySelector(s), items = [...app.querySelectorAll('.hm-it')], sc = q('.hm-sc'), tabs = q('.hm-tabs'), bars = [q('.hm-bar'), q('.hm-side')];
  // tab đang chọn luôn nằm trong tầm nhìn
  const on = tabs.querySelector('.on');
  tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  // ảnh từng khung hiện dần khi vẽ xong
  const put = (im, t) => {
    const set = (u) => { if (im.dataset.t === t.id) { im.src = u; im.classList.add('ok'); } };
    im.dataset.t = t.id;
    const url = wallReady(t);
    if (url) set(url); else { im.classList.remove('ok'); wallThumb(t).then(set).catch(() => {}); }
  };
  // đổi khung đang chọn: chỉ đổi viền, dấu tích và thanh dưới, không vẽ lại cả trang
  const pick = () => {
    const t = tplNow(), [name, sub] = tplLabel(t);
    items.forEach((b) => {
      const y = b.dataset.tpl === S.tpl;
      b.classList.toggle('on', y); b.setAttribute('aria-pressed', y);
      if (b.parentElement.className.startsWith('hm-my')) { b.parentElement.classList.toggle('on', y); return; } // khung của khách: cả thẻ đổi màu vàng, không có dấu tích
      const ck = b.querySelector('.hm-ck');
      if (y && !ck) b.insertAdjacentHTML('beforeend', `<span class="hm-ck">${mico('check', 16)}</span>`);
      if (!y && ck) ck.remove();
    });
    bars.forEach((bar) => {
      put(bar.querySelector('img'), t);
      bar.querySelector('b').textContent = name;
      bar.querySelector('small').textContent = sub;
    });
    if (!isWide()) return;
    // màn lớn: khung đang chọn xem to bên phải, có bản đủ nét thì thay
    const im = q('.hm-big img');
    im.style.aspectRatio = `${t.w}/${t.h}`;
    Promise.resolve(t.load && t.load()).then(() => { if (S.tpl === t.id && im.isConnected) im.src = mini(t.id, 1000, { empty: '#000' }); }, () => {});
  };
  pick();
  items.forEach((b) => put(b.firstElementChild, resolveTemplate(b.dataset.tpl)));
  tabs.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => {
    S.tplCat = b.dataset.cat;
    // khung đang chọn không có trong tab này thì chọn khung đầu tiên của tab
    const inTab = wallOrder(TEMPLATES.filter((t) => inCategory(t, S.tplCat)));
    if (inTab.length && !inTab.some((t) => t.id === S.tpl)) { S.tpl = inTab[0].id; ensureSlots(); }
    const y = Math.min(sc.scrollTop, q('.hm-wall').offsetTop - sc.offsetTop - tabs.offsetHeight - (parseFloat(getComputedStyle(tabs).top) || 0));
    render();
    q('.hm-sc').scrollTop = y;
    popIn(app.querySelectorAll(CARDS), 0);
  }));
  items.forEach((b) => (b.onclick = () => {
    S.tpl = b.dataset.tpl;
    ensureSlots();
    track('template_select', { id: S.tpl });
    pick();
  }));
  app.querySelectorAll('[data-act=up]').forEach((b) => { b.onclick = upload; });
  app.querySelectorAll('.hm-my b').forEach((b) => { b.onclick = () => b.closest('.hm-my').querySelector('.hm-it').click(); });
  app.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => dropFrame(resolveTemplate(b.dataset.del)); });
  app.querySelectorAll('[data-act=use], [data-act=cam]').forEach((b) => { b.onclick = startShoot; });
}
// xoay máy: đổi số cột của tường ảnh
addEventListener('resize', () => {
  const w = S.view === 'home' && app.querySelector('.hm-wall');
  if (w && w.children.length !== wallCols()) render();
});

definePage('home', { render });
