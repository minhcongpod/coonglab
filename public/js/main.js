// Coong Lab · luồng: Trang chủ → (Camera | Tải ảnh) → Editor → Xuất
import { TEMPLATES, CATEGORIES, RATIOS, resolveTemplate, todayLabel } from './templates.js';
import { PRESETS, ADJUSTMENTS, NEUTRAL, buildLook, applyLook, loadFile, makePhoto, scaleTo } from './imageproc.js';
import { renderComposite, newSlot, ensureFonts, exportBlob, FONTS, slotGeom } from './render.js';
import { openCamera, closeCamera } from './camera.js';
import { track } from './firebase.js';

const app = document.getElementById('app');
const fileInput = document.getElementById('file');
const ic = (id, cls = 'ic') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const S = {
  view: 'home',
  tpl: 'polaroid',
  ratio: '4x6',
  slots: [],
  sel: 0,
  preset: 'coong',
  intensity: 80,
  adj: { ...NEUTRAL },
  texts: [],
  selText: -1,
  tab: 'khung',
  adjTool: null,
  adjBefore: 0,
  date: todayLabel(),
  tplCat: 'all',
  tplReturn: 'home',
};

export const tplNow = () => resolveTemplate(S.tpl, S.ratio);

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), 2200);
}

// Không bao giờ cắt bớt S.slots: đổi sang khung ít ô hơn rồi đổi lại thì ảnh vẫn còn.
function ensureSlots() {
  const n = tplNow().slots.length;
  for (let i = 0; i < n; i++) if (!S.slots[i]) S.slots[i] = newSlot();
  if (S.sel >= n) S.sel = 0;
}
const nSlots = () => tplNow().slots.length;

export function firstEmpty(from = 0) {
  ensureSlots();
  const n = nSlots();
  for (let i = 0; i < n; i++) {
    const k = (from + i) % n;
    if (!S.slots[k].photo) return k;
  }
  return -1;
}
const hasPhotos = () => S.slots.slice(0, nSlots()).some((s) => s && s.photo);

// ------- ảnh thu nhỏ của khung -------
const thumbCache = new Map();
function tplThumb(id, ratio = '3:4') {
  const key = `${id}|${ratio}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  const t = resolveTemplate(id, ratio);
  const c = document.createElement('canvas');
  const sc = 240 / Math.max(t.w, t.h);
  c.width = Math.round(t.w * sc);
  c.height = Math.round(t.h * sc);
  renderComposite(c.getContext('2d'), { ...S, tpl: id, ratio, slots: [], texts: [], preset: 'coong', intensity: 80, adj: NEUTRAL }, { scale: sc, sample: true, quality: 'thumb' });
  const url = c.toDataURL('image/jpeg', 0.85);
  thumbCache.set(key, url);
  return url;
}

// ------- điều hướng -------
export function go(view) {
  if (S.view === 'camera' && view !== 'camera') closeCamera();
  S.view = view;
  render();
}

export function render() {
  if (S.view === 'home') renderHome();
  else if (S.view === 'templates') renderTemplates();
  else if (S.view === 'camera') openCamera();
  else if (S.view === 'editor') renderEditor();
}

// ------- chọn ảnh từ máy -------
let pickTarget = 0;
let pickReturn = 'editor';
// back: 'editor' (mặc định) hoặc 'camera' (chọn ảnh cho ô ngay trong màn chụp)
export function pickPhotos(target = null, back = 'editor') {
  ensureSlots();
  pickReturn = back;
  pickTarget = target == null ? Math.max(0, firstEmpty()) : target;
  fileInput.multiple = tplNow().slots.length > 1;
  fileInput.value = '';
  fileInput.click();
}
fileInput.addEventListener('change', async () => {
  const files = [...fileInput.files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name));
  if (!files.length) return;
  showBusy('Đang mở ảnh…');
  try {
    ensureSlots();
    let idx = pickTarget;
    let used = 0;
    for (const f of files) {
      if (idx < 0 || idx >= nSlots()) break;
      const photo = await loadFile(f);
      S.slots[idx] = newSlot(photo);
      used++;
      const nx = S.slots.findIndex((s, i) => i > idx && i < nSlots() && !s.photo);
      idx = nx;
    }
    if (used < files.length && pickReturn !== 'camera') toast(`Khung này có ${nSlots()} ô, đã dùng ${used} ảnh`);
    S.sel = pickTarget;
    S.selText = -1;
    hideBusy();
    track('photo_upload', { count: used });
    if (pickReturn === 'camera' && S.view === 'camera') {
      const nx = firstEmpty();
      camTarget(nx >= 0 ? nx : pickTarget);
      go('camera');
      return;
    }
    go('editor');
  } catch (e) {
    hideBusy();
    if (pickReturn !== 'camera') toast('Không mở được ảnh này. Thử ảnh JPG hoặc PNG.');
  }
});

function showBusy(msg) {
  hideBusy();
  const d = document.createElement('div');
  d.className = 'busy';
  d.id = 'busy';
  d.textContent = msg;
  app.appendChild(d);
}
function hideBusy() {
  document.getElementById('busy')?.remove();
}

// ======== TRANG CHỦ ========
const FEATURED = ['signature', 'polaroid', 'strip3', 'film', 'grid4', 'postcard'];
function renderHome() {
  app.innerHTML = `
  <div class="screen home">
    <div class="hd"><svg class="logo" viewBox="0 0 152 27"><use href="#i-logo"/></svg></div>
    <h1>Chỉnh chuẩn màu,<br>in liền tay.</h1>
    <p class="sub">Chụp hoặc chọn ảnh, ghép khung nhà Coong, chỉnh màu rồi lưu hoặc in lấy liền.</p>
    <div class="src">
      <button class="y" data-act="camera"><span class="bubble">${ic('camera')}</span><span><b>Chụp ảnh</b><small>Camera có khung ngắm template</small></span></button>
      <button data-act="upload"><span class="bubble">${ic('image')}</span><span><b>Tải ảnh lên</b><small>Chọn 1 hoặc nhiều ảnh từ thư viện</small></span></button>
    </div>
    <div class="sec"><h2>Khung nổi bật</h2><button data-act="all">Xem tất cả</button></div>
    <div class="hscroll">
      ${FEATURED.map((id) => {
        const t = TEMPLATES.find((x) => x.id === id);
        return `<button class="tcard ${S.tpl === id ? 'on' : ''}" data-tpl="${id}"><div class="th"><img src="${tplThumb(id)}" alt=""></div><b>${t.name}</b><small>${t.size}</small></button>`;
      }).join('')}
    </div>
    <div class="banner"><span class="dot">${ic('print')}</span><span><b>Đang ngồi ở Coong Cafe?</b><small>Gửi ảnh in lấy liền tại quầy · sắp ra mắt</small></span></div>
  </div>`;
  app.querySelector('[data-act=camera]').onclick = () => {
    ensureSlots();
    camTarget(firstEmpty());
    go('camera');
  };
  app.querySelector('[data-act=upload]').onclick = () => pickPhotos();
  app.querySelector('[data-act=all]').onclick = () => {
    S.tplReturn = 'home';
    go('templates');
  };
  app.querySelectorAll('[data-tpl]').forEach((b) => {
    b.onclick = () => {
      S.tpl = b.dataset.tpl;
      ensureSlots();
      track('template_select', { id: S.tpl });
      renderHome();
      toast(`Đã chọn khung ${TEMPLATES.find((x) => x.id === S.tpl).name}`);
    };
  });
}

let camSlot = 0;
export function camTarget(i) {
  camSlot = i < 0 ? 0 : i;
}
export const getCamSlot = () => camSlot;

// ======== CHỌN KHUNG ========
function renderTemplates() {
  let pick = S.tpl;
  const draw = () => {
    const list = TEMPLATES.filter((t) => S.tplCat === 'all' || t.cat === S.tplCat);
    app.innerHTML = `
    <div class="screen">
      <div class="topbar"><button class="ib clear" data-act="back">${ic('back')}</button><div class="ttl">Chọn khung</div></div>
      <div class="tabs">${CATEGORIES.map((c) => `<button class="chip ${S.tplCat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
      <div class="tgrid">
        ${list.map((t) => `<button class="tcard ${pick === t.id ? 'on' : ''}" data-tpl="${t.id}"><div class="th"><img src="${tplThumb(t.id)}" alt=""></div><b>${t.name}</b><small>${t.size} · ${t.free ? 'tuỳ tỉ lệ' : t.slots.length + ' ảnh'}</small></button>`).join('')}
      </div>
      <div class="footer"><button class="btn y" data-act="use">Dùng khung này</button></div>
    </div>`;
    app.querySelector('[data-act=back]').onclick = () => go(S.tplReturn);
    app.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { S.tplCat = b.dataset.cat; draw(); }));
    app.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { pick = b.dataset.tpl; draw(); }));
    app.querySelector('[data-act=use]').onclick = () => {
      S.tpl = pick;
      ensureSlots();
      track('template_select', { id: S.tpl });
      if (S.tplReturn === 'camera') { camTarget(Math.max(0, firstEmpty())); go('camera'); return; }
      go(S.tplReturn === 'editor' || hasPhotos() ? 'editor' : S.tplReturn);
    };
  };
  draw();
}

// ======== EDITOR ========
let cv = null;
let lastBoxes = [];
let rafId = 0;
export function redraw() {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    paint();
  });
}
function paint() {
  if (!cv || !cv.isConnected) return;
  const t = tplNow();
  const stage = cv.parentElement;
  const aw = stage.clientWidth - 32;
  const ah = stage.clientHeight - 16;
  const s = Math.min(aw / t.w, ah / t.h);
  const cw = Math.max(1, Math.floor(t.w * s));
  const ch = Math.max(1, Math.floor(t.h * s));
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
  }
  const res = renderComposite(cv.getContext('2d'), S, { scale: cv.width / t.w, guides: true, quality: 'preview' });
  lastBoxes = res.boxes;
}

function renderEditor() {
  ensureSlots();
  const t = tplNow();
  app.innerHTML = `
  <div class="screen editor">
    <div class="topbar">
      <button class="ib clear" data-act="back" aria-label="Quay lại">${ic('back')}</button>
      <button class="ib" data-act="tpl" aria-label="Đổi khung">${ic('grid')}</button>
      <div class="ttl mid">${esc(t.name)}<small>${t.size}</small></div>
      <button class="pill" data-act="export">Xuất</button>
    </div>
    <div class="stage"><canvas class="main"></canvas></div>
    <div class="panel" id="panel"></div>
    <div class="dock">
      ${[['khung', 'frame', 'Khung'], ['mau', 'color', 'Màu'], ['chinh', 'sliders', 'Chỉnh'], ['cat', 'crop', 'Cắt'], ['chu', 'text', 'Chữ']]
        .map(([id, icon, label]) => `<button data-tab="${id}" class="${S.tab === id ? 'on' : ''}">${ic(icon)}${label}</button>`).join('')}
    </div>
  </div>`;
  cv = app.querySelector('canvas.main');
  app.querySelector('[data-act=back]').onclick = () => {
    if (hasPhotos() && !confirm('Bỏ ảnh đang chỉnh và quay về trang chủ?')) return;
    resetWork();
    go('home');
  };
  app.querySelector('[data-act=tpl]').onclick = () => {
    S.tplReturn = 'editor';
    go('templates');
  };
  app.querySelector('[data-act=export]').onclick = openExport;
  app.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => {
      if (S.adjTool) S.adjTool = null;
      S.tab = b.dataset.tab;
      if (S.tab !== 'chu') S.selText = -1;
      app.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
      renderPanel();
      redraw();
    };
  });
  bindGestures(cv);
  renderPanel();
  ensureFonts().then(() => redraw());
  requestAnimationFrame(paint);
}

function resetWork() {
  S.slots = [];
  S.texts = [];
  S.selText = -1;
  S.sel = 0;
  S.adj = { ...NEUTRAL };
  S.preset = 'coong';
  S.intensity = 80;
  S.tab = 'khung';
}

window.addEventListener('resize', () => S.view === 'editor' && redraw());

const panel = () => document.getElementById('panel');
function renderPanel() {
  const p = panel();
  if (!p) return;
  ({ khung: panelKhung, mau: panelMau, chinh: panelChinh, cat: panelCat, chu: panelChu })[S.tab](p);
}

function sliderHTML(id, label, min, max, val) {
  return `<div class="slider"><span class="lab">${label}</span><input type="range" id="${id}" min="${min}" max="${max}" value="${val}" step="1"><span class="val" id="${id}-v">${val > 0 && min < 0 ? '+' : ''}${val}</span></div>`;
}
function bindSlider(id, fn, signed = true) {
  const el = document.getElementById(id);
  const v = document.getElementById(id + '-v');
  el.oninput = () => {
    const n = +el.value;
    if (v) v.textContent = (signed && n > 0 ? '+' : '') + n;
    fn(n);
    redraw();
  };
  return el;
}

// --- Tab Khung ---
function panelKhung(p) {
  const s = S.slots[S.sel];
  const multi = nSlots() > 1;
  p.innerHTML = `
    <div class="row">${TEMPLATES.map((t) => `<button class="mini ${S.tpl === t.id ? 'on' : ''}" data-tpl="${t.id}"><div class="th"><img src="${tplThumb(t.id)}" alt=""></div>${t.name.replace('Photostrip', 'Strip')}</button>`).join('')}</div>
    <div class="row c">
      <button class="tool" data-a="replace"><span class="tb">${ic('image')}</span>${s && s.photo ? 'Thay ảnh' : 'Thêm ảnh'}</button>
      <button class="tool" data-a="shoot"><span class="tb">${ic('camera')}</span>Chụp ô này</button>
      ${multi ? `<button class="tool" data-a="swap"><span class="tb">${ic('swap')}</span>Đổi chỗ</button>` : ''}
      <button class="tool" data-a="fit"><span class="tb">${ic('reset')}</span>Căn lại</button>
      ${s && s.photo ? `<button class="tool" data-a="del"><span class="tb">${ic('trash')}</span>Xoá ảnh</button>` : ''}
    </div>
    <div class="note">${multi ? `Đang chọn ô ${S.sel + 1}/${nSlots()} · ` : ''}Kéo để di chuyển, chụm hai ngón để phóng to và xoay ảnh</div>`;
  p.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => {
    S.tpl = b.dataset.tpl;
    ensureSlots();
    track('template_select', { id: S.tpl });
    renderEditor();
  }));
  p.querySelector('[data-a=replace]').onclick = () => pickPhotos(S.sel);
  p.querySelector('[data-a=shoot]').onclick = () => { camTarget(S.sel); go('camera'); };
  p.querySelector('[data-a=fit]').onclick = () => {
    const c = S.slots[S.sel];
    if (c) Object.assign(c, { x: 0, y: 0, scale: 1, rot: 0 });
    redraw();
  };
  const sw = p.querySelector('[data-a=swap]');
  if (sw) sw.onclick = () => {
    const j = (S.sel + 1) % nSlots();
    [S.slots[S.sel], S.slots[j]] = [S.slots[j], S.slots[S.sel]];
    S.sel = j;
    redraw();
    renderPanel();
    toast(`Đã đổi ô ${S.sel === 0 ? nSlots() : S.sel} với ô ${S.sel + 1}`);
  };
  const del = p.querySelector('[data-a=del]');
  if (del) del.onclick = () => { S.slots[S.sel] = newSlot(); redraw(); renderPanel(); };
}

// --- Tab Màu ---
let presetThumbKey = '';
let presetThumbs = {};
function panelMau(p) {
  const src = (S.slots[S.sel] && S.slots[S.sel].photo) || S.slots.slice(0, nSlots()).find((s) => s.photo)?.photo;
  const key = src ? src.id : 'none';
  if (key !== presetThumbKey) {
    presetThumbs = {};
    presetThumbKey = key;
  }
  const base = src ? src.thumb : null;
  p.innerHTML = `
    <div class="row" id="presets">${PRESETS.map((pr) => {
      if (base && !presetThumbs[pr.id]) {
        const sq = squareCrop(base, 128);
        presetThumbs[pr.id] = applyLook(sq, buildLook(pr.id, 100, NEUTRAL), { seed: 3 }).toDataURL('image/jpeg', 0.8);
      }
      return `<button class="preset ${S.preset === pr.id ? 'on' : ''}" data-p="${pr.id}"><img ${presetThumbs[pr.id] ? `src="${presetThumbs[pr.id]}"` : ''} alt="">${pr.name}</button>`;
    }).join('')}</div>
    ${S.preset !== 'none' ? sliderHTML('inten', 'Cường độ', 0, 100, S.intensity) : '<div class="note">Chọn một công thức màu nhà Coong</div>'}`;
  p.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => {
    S.preset = b.dataset.p;
    if (S.preset !== 'none' && S.intensity < 10) S.intensity = 80;
    const sc = p.querySelector('#presets').scrollLeft;
    renderPanel();
    panel().querySelector('#presets').scrollLeft = sc;
    redraw();
  }));
  if (S.preset !== 'none') bindSlider('inten', (n) => (S.intensity = n), false);
}
function squareCrop(src, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const m = Math.min(src.width, src.height);
  c.getContext('2d').drawImage(src, (src.width - m) / 2, (src.height - m) / 2, m, m, 0, 0, size, size);
  return c;
}

// --- Tab Chỉnh ---
function panelChinh(p) {
  if (!S.adjTool) {
    p.innerHTML = `
      <div class="note">${ADJUSTMENTS.some((a) => S.adj[a.id]) ? 'Chấm vàng là thông số đã chỉnh' : 'Chọn thông số để tinh chỉnh'}</div>
      <div class="row">${ADJUSTMENTS.map((a) => `<button class="tool" data-t="${a.id}"><span class="tb">${ic(a.id)}${S.adj[a.id] ? '<i></i>' : ''}</span>${a.label}</button>`).join('')}</div>
      <div class="row c"><button class="chip" data-a="resetall">${ic('reset')} Đặt lại tất cả</button></div>`;
    p.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => {
      S.adjTool = b.dataset.t;
      S.adjBefore = S.adj[S.adjTool];
      renderPanel();
    }));
    p.querySelector('[data-a=resetall]').onclick = () => {
      ADJUSTMENTS.forEach((a) => (S.adj[a.id] = 0));
      renderPanel();
      redraw();
    };
    return;
  }
  const a = ADJUSTMENTS.find((x) => x.id === S.adjTool);
  const min = a.min ?? -100;
  const v = S.adj[a.id];
  p.innerHTML = `
    <div class="bigval" id="adjv">${v > 0 && min < 0 ? '+' : ''}${v}</div>
    <div class="slider"><input type="range" id="adj" min="${min}" max="100" value="${v}"></div>
    <div class="confirm"><button class="ib" data-a="cancel">${ic('x')}</button><span class="name">${a.label}</span><button class="ib on" data-a="ok">${ic('check')}</button></div>`;
  const el = p.querySelector('#adj');
  el.oninput = () => {
    S.adj[a.id] = +el.value;
    p.querySelector('#adjv').textContent = (+el.value > 0 && min < 0 ? '+' : '') + el.value;
    redraw();
  };
  el.ondblclick = () => { el.value = 0; el.oninput(); };
  p.querySelector('[data-a=cancel]').onclick = () => {
    S.adj[a.id] = S.adjBefore;
    S.adjTool = null;
    renderPanel();
    redraw();
  };
  p.querySelector('[data-a=ok]').onclick = () => {
    S.adjTool = null;
    renderPanel();
  };
}

// --- Tab Cắt ---
function panelCat(p) {
  const t = tplNow();
  const s = S.slots[S.sel];
  const free = TEMPLATES.find((x) => x.id === S.tpl).free;
  p.innerHTML = `
    <div class="row c">${free
      ? RATIOS.map((r) => `<button class="chip ${S.ratio === r.id ? 'on' : ''}" data-r="${r.id}">${r.label}</button>`).join('')
      : `<span class="note">Khung ${esc(t.name)} cắt sẵn theo ô · đổi tỉ lệ ở khung "Ảnh đơn"</span>`}</div>
    ${sliderHTML('str', 'Xoay nghiêng', -45, 45, s ? Math.round(s.straighten) : 0)}
    <div class="row c">
      <button class="tool" data-a="r90"><span class="tb">${ic('rotate')}</span>Xoay 90°</button>
      <button class="tool" data-a="fh"><span class="tb">${ic('fliph')}</span>Lật ngang</button>
      <button class="tool" data-a="fv"><span class="tb">${ic('flipv')}</span>Lật dọc</button>
      <button class="tool" data-a="rs"><span class="tb">${ic('reset')}</span>Đặt lại</button>
    </div>`;
  p.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => {
    S.ratio = b.dataset.r;
    renderEditor();
  }));
  const need = () => {
    const c = S.slots[S.sel];
    if (!c || !c.photo) toast('Ô này chưa có ảnh');
    return c && c.photo ? c : null;
  };
  bindSlider('str', (n) => { const c = S.slots[S.sel]; if (c) { c.straighten = n; clampSlot(c, tplNow().slots[S.sel]); } });
  p.querySelector('[data-a=r90]').onclick = () => { const c = need(); if (c) { c.rot90 = (c.rot90 + 1) % 4; redraw(); } };
  p.querySelector('[data-a=fh]').onclick = () => { const c = need(); if (c) { c.flipH = !c.flipH; redraw(); } };
  p.querySelector('[data-a=fv]').onclick = () => { const c = need(); if (c) { c.flipV = !c.flipV; redraw(); } };
  p.querySelector('[data-a=rs]').onclick = () => {
    const c = need();
    if (c) { Object.assign(c, { x: 0, y: 0, scale: 1, rot: 0, straighten: 0, rot90: 0, flipH: false, flipV: false }); renderPanel(); redraw(); }
  };
}

// --- Tab Chữ ---
const COLORS = ['#ffffff', '#111111', '#ffcc00', '#ff383c', '#ff2d92', '#00c0e8', '#34c759', '#8a5a34'];
const BGS = [null, '#ffffff', '#111111', '#ffcc00'];
function quickTexts() {
  return [`Coong Cafe · ${S.date.slice(0, 5)}`, 'Bạc xỉu', 'Cà phê muối', 'Hôm nay vui ghê', S.date];
}
function addText(str) {
  const light = ['polaroid', 'strip4', 'grid4', 'postcard'].includes(S.tpl);
  S.texts.push({ text: str, font: 'sans', color: '#ffffff', bg: light ? '#111111' : null, align: 'center', x: 0.5, y: 0.5, size: 0.06 });
  S.selText = S.texts.length - 1;
  renderPanel();
  redraw();
}
function panelChu(p) {
  const t = S.texts[S.selText];
  if (!t) {
    p.innerHTML = `
      <div class="row c"><button class="btn y sm" data-a="add">${ic('plus')} Thêm chữ</button></div>
      <div class="row">${quickTexts().map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <div class="note">${S.texts.length ? 'Chạm vào chữ trên ảnh để sửa, kéo để di chuyển' : 'Thêm lời nhắn, ngày check-in hoặc tên đồ uống'}</div>`;
    p.querySelector('[data-a=add]').onclick = () => {
      addText('Coong Cafe');
      setTimeout(() => panel().querySelector('#txt')?.select(), 50);
    };
    p.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => addText(b.dataset.q)));
    return;
  }
  p.innerHTML = `
    <textarea class="txtin" id="txt" rows="1" placeholder="Nhập chữ">${esc(t.text)}</textarea>
    <div class="row">
      ${Object.entries(FONTS).map(([k, f]) => `<button class="chip ${t.font === k ? 'on' : ''}" data-f="${k}" style="font-family:${f.css.replace(/"/g, "'")};font-weight:${f.weight}">${f.label}</button>`).join('')}
      <span class="sep"></span>
      ${['left', 'center', 'right'].map((a) => `<button class="chip ${t.align === a ? 'on' : ''}" data-al="${a}">${ic('a' + a)}</button>`).join('')}
    </div>
    <div class="row">${COLORS.map((c) => `<button class="sw ${t.color === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}
      <span class="sep"></span>
      ${BGS.map((c) => `<button class="sw ${t.bg === c ? 'on' : ''} ${c ? '' : 'none'}" data-bg="${c || ''}" style="${c ? `background:${c}` : ''}" title="Nền nhãn"></button>`).join('')}
    </div>
    ${sliderHTML('tsize', 'Cỡ chữ', 2, 20, Math.round(t.size * 100))}
    <div class="row c"><button class="chip" data-a="done">${ic('check')} Xong</button><button class="chip" data-a="del">${ic('trash')} Xoá chữ</button></div>`;
  const ta = p.querySelector('#txt');
  ta.oninput = () => { t.text = ta.value; redraw(); };
  p.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { t.font = b.dataset.f; renderPanel(); redraw(); }));
  p.querySelectorAll('[data-al]').forEach((b) => (b.onclick = () => { t.align = b.dataset.al; renderPanel(); redraw(); }));
  p.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { t.color = b.dataset.c; renderPanel(); redraw(); }));
  p.querySelectorAll('[data-bg]').forEach((b) => (b.onclick = () => { t.bg = b.dataset.bg || null; renderPanel(); redraw(); }));
  bindSlider('tsize', (n) => (t.size = n / 100), false);
  p.querySelector('[data-a=done]').onclick = () => { S.selText = -1; renderPanel(); redraw(); };
  p.querySelector('[data-a=del]').onclick = () => { S.texts.splice(S.selText, 1); S.selText = -1; renderPanel(); redraw(); };
}

// ------- cử chỉ trên canvas -------
function bindGestures(el) {
  const pts = new Map();
  let g = null;
  const toTpl = (e) => {
    const r = el.getBoundingClientRect();
    const t = tplNow();
    return { x: ((e.clientX - r.left) / r.width) * t.w, y: ((e.clientY - r.top) / r.height) * t.h, sx: e.clientX, sy: e.clientY };
  };
  const hit = (p) => {
    const t = tplNow();
    for (let i = lastBoxes.length - 1; i >= 0; i--) {
      const b = lastBoxes[i];
      const m = t.w * 0.02;
      if (p.x >= b.x - m && p.x <= b.x + b.w + m && p.y >= b.y - m && p.y <= b.y + b.h + m) return { kind: 'text', i };
    }
    const si = t.slots.findIndex((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (si >= 0) return { kind: 'slot', i: si };
    return { kind: 'none' };
  };
  const startGesture = () => {
    const arr = [...pts.values()];
    const t = tplNow();
    if (!g) return;
    if (g.kind === 'slot') {
      const s = S.slots[g.i];
      g.base = { x: s.x, y: s.y, scale: s.scale, rot: s.rot };
    } else if (g.kind === 'text') {
      const tx = S.texts[g.i];
      g.base = { x: tx.x, y: tx.y, size: tx.size };
    }
    g.p0 = arr.map((p) => ({ ...p }));
    g.rect = g.kind === 'slot' ? t.slots[g.i] : null;
  };
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    const p = toTpl(e);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      const h = hit(p);
      g = { ...h, moved: false, t0: Date.now(), start: p };
    }
    startGesture();
  });
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !g) return;
    pts.set(e.pointerId, toTpl(e));
    const arr = [...pts.values()];
    const a0 = g.p0[0];
    const a1 = arr[0];
    if (Math.hypot(a1.sx - a0.sx, a1.sy - a0.sy) > 6) g.moved = true;
    if (!g.moved) return;
    const t = tplNow();
    if (g.kind === 'slot') {
      const s = S.slots[g.i];
      if (!s.photo) return;
      if (S.sel !== g.i) { S.sel = g.i; S.selText = -1; }
      if (arr.length >= 2 && g.p0.length >= 2) {
        const d0 = Math.hypot(g.p0[1].x - g.p0[0].x, g.p0[1].y - g.p0[0].y);
        const d1 = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y);
        const an0 = Math.atan2(g.p0[1].y - g.p0[0].y, g.p0[1].x - g.p0[0].x);
        const an1 = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
        s.scale = Math.min(8, Math.max(1, g.base.scale * (d1 / (d0 || 1))));
        s.rot = g.base.rot + ((an1 - an0) * 180) / Math.PI;
        const c0 = { x: (g.p0[0].x + g.p0[1].x) / 2, y: (g.p0[0].y + g.p0[1].y) / 2 };
        const c1 = { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 };
        s.x = g.base.x + (c1.x - c0.x) / g.rect.w;
        s.y = g.base.y + (c1.y - c0.y) / g.rect.h;
      } else {
        s.x = g.base.x + (a1.x - a0.x) / g.rect.w;
        s.y = g.base.y + (a1.y - a0.y) / g.rect.h;
      }
      clampSlot(s, g.rect);
      redraw();
    } else if (g.kind === 'text') {
      const tx = S.texts[g.i];
      if (S.selText !== g.i) { S.selText = g.i; if (S.tab !== 'chu') switchTab('chu'); else renderPanel(); }
      if (arr.length >= 2 && g.p0.length >= 2) {
        const d0 = Math.hypot(g.p0[1].x - g.p0[0].x, g.p0[1].y - g.p0[0].y);
        const d1 = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y);
        tx.size = Math.min(0.3, Math.max(0.015, g.base.size * (d1 / (d0 || 1))));
      } else {
        tx.x = Math.max(0, Math.min(1, g.base.x + (a1.x - a0.x) / t.w));
        tx.y = Math.max(0, Math.min(1, g.base.y + (a1.y - a0.y) / t.h));
      }
      redraw();
    }
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size > 0) { startGesture(); return; }
    if (g && !g.moved && Date.now() - g.t0 < 500) onTap(g);
    g = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const s = S.slots[S.sel];
    if (!s || !s.photo) return;
    s.scale = Math.min(8, Math.max(1, s.scale * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
    clampSlot(s, tplNow().slots[S.sel]);
    redraw();
  }, { passive: false });
}

// Giữ ảnh luôn phủ kín ô (không lộ nền khi kéo)
export function clampSlot(s, r) {
  if (!s.photo || !r) return;
  const g = slotGeom(r, s, s.photo.full);
  s.x = g.x;
  s.y = g.y;
}

function switchTab(tab) {
  S.tab = tab;
  app.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab));
  renderPanel();
}

function onTap(h) {
  if (h.kind === 'text') {
    S.selText = h.i;
    switchTab('chu');
    redraw();
    return;
  }
  if (S.selText >= 0) {
    S.selText = -1;
    if (S.tab === 'chu') renderPanel();
  }
  if (h.kind === 'slot') {
    const s = S.slots[h.i];
    S.sel = h.i;
    if (!s.photo) {
      pickPhotos(h.i);
    } else if (S.tab === 'khung' || S.tab === 'cat' || S.tab === 'mau') renderPanel();
  }
  redraw();
}

// ======== XUẤT ========
async function openExport() {
  if (!hasPhotos()) {
    toast('Thêm ít nhất một ảnh trước khi xuất');
    return;
  }
  const t = tplNow();
  const pv = document.createElement('canvas');
  const sc = 200 / Math.max(t.w, t.h);
  pv.width = Math.round(t.w * sc);
  pv.height = Math.round(t.h * sc);
  renderComposite(pv.getContext('2d'), { ...S, selText: -1 }, { scale: sc, quality: 'thumb' });
  const scr = document.createElement('div');
  scr.className = 'scrim';
  scr.innerHTML = `
    <div class="sheet">
      <div class="grab"></div>
      <div class="head"><img src="${pv.toDataURL('image/jpeg', 0.85)}" alt=""><div><b>Xuất thành phẩm</b><small>${esc(t.name)} · ${t.size} · ${t.w}×${t.h}px · 300dpi</small></div></div>
      <button class="opt y" data-a="save"><span class="oi">${ic('download')}</span><span class="grow"><b>Lưu về máy</b><small>Ảnh JPG chất lượng cao, đúng khổ in</small></span>${ic('chev')}</button>
      <button class="opt" data-a="share"><span class="oi">${ic('share')}</span><span class="grow"><b>Chia sẻ</b><small>Tin nhắn, AirDrop, Facebook, Instagram, TikTok…</small></span>${ic('chev')}</button>
      <button class="opt" disabled><span class="oi">${ic('print')}</span><span class="grow"><b>In lấy liền tại quầy</b><small>Gửi lệnh in sang máy in Coong Cafe</small></span><span class="badge">Sắp có</span></button>
    </div>`;
  app.appendChild(scr);
  scr.onclick = (e) => { if (e.target === scr) scr.remove(); };
  const fname = () => `CoongLab-${t.id}-${Date.now().toString(36)}.jpg`;
  scr.querySelector('[data-a=save]').onclick = async () => {
    showBusy('Đang xuất ảnh…');
    try {
      const { blob } = await exportBlob(S);
      const name = fname();
      const file = new File([blob], name, { type: 'image/jpeg' });
      const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      hideBusy();
      if (ios && navigator.canShare && navigator.canShare({ files: [file] })) {
        // iPhone: bảng chia sẻ có nút "Lưu hình ảnh" vào app Ảnh
        try { await navigator.share({ files: [file] }); } catch (e) { /* đóng bảng */ }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        toast('Đã lưu ảnh');
      }
      track('export_save', { tpl: t.id, preset: S.preset });
    } catch (e) {
      hideBusy();
      toast('Xuất ảnh lỗi, thử lại nhé');
    }
  };
  scr.querySelector('[data-a=share]').onclick = async () => {
    showBusy('Đang chuẩn bị…');
    try {
      const { blob } = await exportBlob(S);
      const file = new File([blob], fname(), { type: 'image/jpeg' });
      hideBusy();
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Coong Lab', text: 'Chỉnh chuẩn màu, in liền tay · coonglab.web.app' }); } catch (e) { /* đóng bảng */ }
        track('export_share', { tpl: t.id });
      } else {
        toast('Trình duyệt này chưa hỗ trợ chia sẻ ảnh, hãy dùng Lưu về máy');
      }
    } catch (e) {
      hideBusy();
      toast('Không chia sẻ được, thử lại nhé');
    }
  };
}

// ------- khởi động -------
ensureSlots();
render();
ensureFonts().then(() => { thumbCache.clear(); if (S.view === 'home') renderHome(); });
// dùng cho camera.js
export { makePhoto, scaleTo, newSlot, hasPhotos, renderEditor, openExport };
