// Trang chủ: tường ảnh chọn khung (Figma 704:836).
import { S, ensureSlots, tplNow } from './state.js';
import { CATEGORIES, TEMPLATES, inCategory, resolveTemplate, wallOrder } from './templates.js';
import { myFrames } from './custom.js';
import { isWide } from './fit.js';
import { mini, trimWall, wallReady, wallThumb } from './previews.js';
import { definePage } from './nav.js';
import { openFrame } from './frames.js';
import { startShoot } from './shoot.js';
import { popIn } from './fx.js';
import { track } from './firebase.js';
import { LOGO, app, mico } from './ui.js';
import { esc } from './util.js';

const CAM321 = `<svg width="51" height="44" viewBox="0 0 51 44" aria-hidden="true"><path d="M45.48 8.06h-5.03a2 2 0 0 1-1.62-.92L37.2 3.74C36.75 2.91 35.9 1.23 35.04.74A5.9 5.9 0 0 0 32.17 0h-13.7c-1.01 0-2 .25-2.87.74-.86.49-1.41 2.17-1.86 3l-1.64 3.4a1.9 1.9 0 0 1-1.61.92H5.46C2.44 8.06 0 10.3 0 13.05v25.5c0 2.75 2.44 4.99 5.46 4.99h40.02c3.02 0 5.46-2.24 5.46-4.99v-25.5c0-2.75-2.44-4.99-5.46-4.99Z" fill="#000"/><circle cx="43.66" cy="14.7" r="1.75" fill="#fc0"/><path d="M36.28 24.4a5.36 5.36 0 0 0-9.15-3.78l-5.45 5.45a2.35 2.35 0 1 1 0-3.33l.77.77 2.13-2.13-.77-.77a5.36 5.36 0 1 0 0 7.58l5.45-5.45a2.35 2.35 0 1 1 0 3.33l-.77-.77-2.12 2.13.76.76a5.36 5.36 0 0 0 9.15-3.79Z" fill="#fc0"/><rect x="19.2" y="5.3" width="25" height="2.76" rx="1.38" fill="#fc0"/></svg>`;
const wallCols = () => {
  const c = document.documentElement.classList;
  if (c.contains('wide')) return Math.max(3, Math.round((app.clientWidth - 390) / 200)); // bên phải là bảng 390
  return c.contains('land') ? 4 : 2;
};
// tên và dòng phụ của khung ở thanh đang chọn
function tplLabel(t) {
  const n = `${t.slots.length} ảnh`;
  if (t.mine) return [t.name, `Của tôi · ${n}`];
  if (t.cat === 'basic') return ['Khung trắng', `Cơ bản · ${n}`];
  return [t.name.replace(/, \d ảnh$/, ''), `${CATEGORIES.find((c) => c.id === t.cat)?.label || ''} · ${n}`];
}
function render() {
  trimWall();
  const cats = CATEGORIES.filter((c) => c.id !== 'mine' || myFrames().length);
  if (!cats.some((c) => c.id === S.tplCat)) S.tplCat = 'all';
  const list = wallOrder(TEMPLATES.filter((t) => inCategory(t, S.tplCat)));
  // tường ảnh: khung sau luôn xếp vào cột đang ngắn nhất
  const cols = Array.from({ length: wallCols() }, () => ({ h: 0, l: [] }));
  list.forEach((t) => {
    const c = cols.reduce((a, b) => (b.h < a.h - 0.001 ? b : a));
    c.l.push(t); c.h += t.h / t.w + 12 / 165;
  });
  const card = (t) => `<button class="hm-it" data-tpl="${t.id}" style="aspect-ratio:${t.w}/${t.h}" aria-label="${esc(tplLabel(t).join(', '))}"><img alt=""></button>`;
  app.innerHTML = `
  <div class="screen hm">
    <div class="hm-sc">
      <div class="hm-top"><span class="hm-logo">${LOGO}</span><button class="cbtn" data-act="frames" aria-label="Tải khung của bạn lên">${mico('inbox')}</button></div>
      <div class="hm-321"><i aria-hidden="true">3</i><i aria-hidden="true">2</i><i aria-hidden="true">1</i><button data-act="cam" aria-label="Lên hình">${CAM321}</button></div>
      <div class="hm-tabs ${myFrames().length ? 'tight' : ''}">${cats.map((c) => `<button class="hm-tab ${S.tplCat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
      <div class="hm-wall">${cols.map((c) => `<div>${c.l.map(card).join('')}</div>`).join('')}</div>
    </div>
    <div class="hm-bar"><img alt=""><div><b></b><small></small></div><button class="btn lg y" data-act="use">Lên hình</button></div>
    <div class="hm-side">
      <div class="hm-top"><span class="hm-logo">${LOGO}</span><button class="cbtn" data-act="frames" aria-label="Tải khung của bạn lên">${mico('inbox')}</button></div>
      <div class="hm-321"><i aria-hidden="true">3</i><i aria-hidden="true">2</i><i aria-hidden="true">1</i><button data-act="cam" aria-label="Lên hình">${CAM321}</button></div>
      <div class="hm-big"><img alt=""></div>
      <div class="hm-name"><b></b><small></small></div>
      <button class="btn lg y" data-act="use">Lên hình</button>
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
    popIn(app.querySelectorAll('.hm-it'), 0);
  }));
  items.forEach((b) => (b.onclick = () => {
    // chạm lại vào khung của mình đang chọn: mở trang khung để xem to, xoá
    if (S.tpl === b.dataset.tpl && tplNow().mine) { openFrame(S.tpl); return; }
    S.tpl = b.dataset.tpl;
    ensureSlots();
    track('template_select', { id: S.tpl });
    pick();
  }));
  app.querySelectorAll('[data-act=frames]').forEach((b) => { b.onclick = () => openFrame(); });
  app.querySelectorAll('[data-act=use], [data-act=cam]').forEach((b) => { b.onclick = startShoot; });
}
// xoay máy: đổi số cột của tường ảnh
addEventListener('resize', () => {
  const w = S.view === 'home' && app.querySelector('.hm-wall');
  if (w && w.children.length !== wallCols()) render();
});

definePage('home', { render });
