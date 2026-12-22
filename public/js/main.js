// Coong Lab · Trang chủ (chọn khung) → Chụp ảnh → Xuất (ảnh + clip hậu trường). Trang phụ /khung: tải khung lên, lấy khung mẫu
import { TEMPLATES, CATEGORIES, inCategory, resolveTemplate, todayLabel } from './templates.js';
import { NEUTRAL, loadFile, makePhoto, scaleTo } from './imageproc.js';
import { renderComposite, newSlot, ensureFonts, exportBlob } from './render.js';
import { openCamera, closeCamera, COONG_SVG } from './camera.js';
import { track } from './firebase.js';
import { addFrame, removeFrame, loadMyFrames, myFrames } from './custom.js';
import { collectClips, playPreview, encodeClip, canEncode } from './clip.js';

const app = document.getElementById('app');
const fileInput = document.getElementById('file');
const ic = (id, cls = 'ic') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const S = {
  view: 'home',
  tpl: 'basic-4',
  ratio: '4x6',
  slots: [],
  sel: 0,
  // Màu và làm đẹp đã chỉnh ngay trên camera, ảnh ghép không áp thêm màu
  preset: 'none',
  intensity: 100,
  adj: { ...NEUTRAL },
  texts: [],
  selText: -1,
  date: todayLabel(),
  tplCat: 'all',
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
  try { history.replaceState(null, '', view === 'frames' ? '/khung' : '/'); } catch (e) { /* bỏ qua */ }
  render();
}

export function render() {
  if (S.view === 'camera') openCamera();
  else if (S.view === 'export') renderExport();
  else if (S.view === 'frames') renderFrames();
  else renderHome();
}

// ------- chọn ảnh từ máy -------
let pickTarget = 0;
let pickReturn = 'export';
// back: 'export' (Ghép ảnh ở trang chủ) hoặc 'camera' (chọn ảnh cho ô ngay trong màn chụp)
export function pickPhotos(target = null, back = 'export') {
  ensureSlots();
  pickReturn = back;
  pickTarget = target == null ? Math.max(0, firstEmpty()) : target;
  fileInput.multiple = back !== 'camera' && tplNow().slots.length > 1;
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
      idx = S.slots.findIndex((s, i) => i > idx && i < nSlots() && !s.photo);
    }
    S.sel = pickTarget;
    hideBusy();
    track('photo_upload', { count: used });
    const nx = firstEmpty();
    if (pickReturn === 'camera' || nx >= 0) {
      // còn ô trống: sang màn chụp để chụp hoặc chọn tiếp
      camTarget(nx >= 0 ? nx : pickTarget);
      go('camera');
      return;
    }
    go('export');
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

let camSlot = 0;
export function camTarget(i) {
  camSlot = i < 0 ? 0 : i;
}
export const getCamSlot = () => camSlot;

// ======== TRANG CHỦ (Figma 644:1968): logo, tab lọc, lưới khung, nút "Dùng khung này" ========
const sizeShort = (t) => t.size.replace(/\s*cm$/, '').replace(/\s*×\s*/, 'x');
function renderHome() {
  const cats = CATEGORIES.filter((c) => c.id !== 'mine' || myFrames().length);
  if (!cats.some((c) => c.id === S.tplCat)) S.tplCat = 'all';
  const list = TEMPLATES.filter((t) => inCategory(t, S.tplCat));
  app.innerHTML = `
  <div class="screen hm">
    <div class="hm-top"><span class="hm-logo"><svg viewBox="0 0.7 93 25.75" width="89" height="26" fill="#fff">${COONG_SVG}</svg><b>lab</b></span><button class="hm-up" data-act="frames" aria-label="Tải khung của bạn lên">${ic('share')}</button></div>
    <div class="hm-tabs">${cats.map((c) => `<button class="hm-tab ${S.tplCat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
    <div class="hm-grid">
      ${list.map((t) => `<button class="hm-card ${S.tpl === t.id ? 'on' : ''}" data-tpl="${t.id}">
        <span class="hm-pv"><img src="${tplThumb(t.id)}" alt=""></span>
        <span class="hm-name"><b>${esc(t.name)}</b>${S.tpl === t.id ? ic('check', 'hm-ck') : ''}</span>
        <small>${t.mine ? `${t.slots.length} ảnh · ` : ''}${sizeShort(t)} cm</small>
      </button>`).join('')}
    </div>
    <button class="hm-use" data-act="use">Dùng khung này</button>
  </div>`;
  // tab đang chọn luôn nằm trong tầm nhìn
  const tabs = app.querySelector('.hm-tabs');
  const on = tabs.querySelector('.on');
  tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  const grid = app.querySelector('.hm-grid');
  const keep = (fn) => { const sc = grid.scrollTop; fn(); app.querySelector('.hm-grid').scrollTop = sc; };
  app.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => {
    S.tplCat = b.dataset.cat;
    // khung đang chọn không có trong tab này thì chọn khung đầu tiên của tab
    const inTab = TEMPLATES.filter((t) => inCategory(t, S.tplCat));
    if (inTab.length && !inTab.some((t) => t.id === S.tpl)) { S.tpl = inTab[0].id; ensureSlots(); }
    renderHome();
  }));
  app.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => keep(() => {
    S.tpl = b.dataset.tpl;
    ensureSlots();
    track('template_select', { id: S.tpl });
    renderHome();
  })));
  app.querySelector('[data-act=frames]').onclick = () => go('frames');
  app.querySelector('[data-act=use]').onclick = () => {
    ensureSlots();
    camTarget(Math.max(0, firstEmpty()));
    go('camera');
  };
}

// ======== TRANG KHUNG CỦA BẠN (/khung): tải khung lên máy, lấy khung mẫu để thiết kế ========
const SAMPLES = [
  { n: 1, note: 'Giấy dọc, không cắt' },
  { n: 2, note: 'Giấy ngang, cắt đôi thành 2 tấm 7,5 × 10 cm' },
  { n: 4, note: 'Giấy dọc, cắt đôi thành 2 dải 5 × 15 cm' },
  { n: 6, note: 'Giấy dọc, cắt đôi thành 2 dải 5 × 15 cm' },
];
const FRAME_ERR = {
  decode: 'Không mở được ảnh này. Hãy dùng file PNG.',
  ratio: 'Khung phải đúng tỉ lệ 10 × 15 cm',
  empty: 'File này trong suốt hoàn toàn, chưa có khung',
  store: 'Máy không cho lưu khung. Thử tắt chế độ ẩn danh.',
};
function sheet(html) {
  const d = document.createElement('div');
  d.className = 'scrim';
  d.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  app.appendChild(d);
  return new Promise((ok) => {
    d.onclick = (e) => {
      const b = e.target.closest('[data-v]');
      if (!b && e.target !== d) return;
      d.remove();
      ok(b ? b.dataset.v : '');
    };
  });
}
const askCount = async () => {
  hideBusy();
  return +(await sheet(`<div class="fr-ask"><b>Khung này có mấy ảnh?</b><p>File không có ô trong suốt nên ảnh sẽ được đặt lên trên, đúng vị trí của khung mẫu.</p><div class="fr-n">${[1, 4, 6].map((n) => `<button class="btn" data-v="${n}">${n} ảnh</button>`).join('')}</div></div>`));
};
function renderFrames() {
  const mine = myFrames();
  app.innerHTML = `
  <div class="screen fr">
    <div class="topbar"><button class="ib clear" data-a="back" aria-label="Về trang chủ">${ic('back')}</button><div class="ttl">Khung của bạn</div></div>
    <div class="fr-body">
      <button class="btn y fr-up" data-a="up">${ic('share')} Tải khung lên</button>
      <p class="fr-note">Khung chỉ lưu trong trình duyệt trên máy này, không gửi lên hệ thống. Xoá dữ liệu trình duyệt thì khung mất, nhớ giữ file gốc.</p>
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
      ${mine.length ? `<div class="fr-list">${mine.map((t) => `<div class="fr-row"><span class="fr-th"><img src="${tplThumb(t.id)}" alt=""></span><span class="grow"><b>${esc(t.name)}</b><small>${t.slots.length} ảnh · ${t.size}</small></span><button class="ib clear" data-del="${t.id}" aria-label="Xoá khung ${esc(t.name)}">${ic('trash')}</button></div>`).join('')}</div>` : ''}
      <h2>Khung mẫu để thiết kế</h2>
      <ol class="fr-how">
        <li>Tải khung mẫu: PNG cho Canva, Photoshop; SVG cho Figma, Illustrator.</li>
        <li>Trang trí phần nền, giữ các ô ảnh trong suốt.</li>
        <li>Xuất PNG nền trong suốt, đúng 1200 × 1800 px (khung 2 ảnh: 1800 × 1200 px).</li>
        <li>Gửi vào điện thoại dạng file, đừng gửi dạng ảnh qua Zalo hay Messenger vì sẽ mất nền trong suốt. Rồi bấm Tải khung lên.</li>
      </ol>
      <div class="fr-list">${SAMPLES.map(({ n, note }) => `<div class="fr-row"><span class="fr-th fr-chk"><img src="/khung-mau/coonglab-${n}-anh.png" alt=""></span><span class="grow"><b>${n} ảnh</b><small>${note}</small><span class="fr-dl"><a class="btn sm" href="/khung-mau/coonglab-${n}-anh.png" download>PNG</a><a class="btn sm" href="/khung-mau/coonglab-${n}-anh.svg" download>SVG</a></span></span></div>`).join('')}</div>
    </div>
  </div>`;
  app.querySelector('[data-a=back]').onclick = () => go('home');
  const inp = app.querySelector('.fr input');
  app.querySelector('[data-a=up]').onclick = () => { inp.value = ''; inp.click(); };
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    showBusy('Đang đọc khung…');
    try {
      S.tpl = await addFrame(f, askCount);
      hideBusy();
      ensureSlots();
      S.tplCat = 'mine';
      track('frame_upload', { slots: nSlots() });
      go('home');
    } catch (e) {
      hideBusy();
      if (e.message !== 'cancel') toast(FRAME_ERR[e.message] || 'Không thêm được khung này');
    }
  };
  app.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.del;
    const v = await sheet(`<div class="fr-ask"><b>Xoá khung này khỏi máy?</b><div class="fr-n"><button class="btn" data-v="">Giữ lại</button><button class="btn y" data-v="1">Xoá</button></div></div>`);
    if (!v) return;
    try { await removeFrame(id); } catch (e) { toast('Chưa xoá được, thử lại nhé'); return; }
    if (S.tpl === id) { S.tpl = 'basic-4'; ensureSlots(); }
    renderFrames();
  }));
}

// ======== TRANG XUẤT: ảnh vừa tạo + clip hậu trường ========
let stopPreview = null;
function renderExport() {
  if (stopPreview) { stopPreview(); stopPreview = null; }
  if (!hasPhotos()) { go('home'); return; }
  const t = tplNow();
  const clips = collectClips(S.slots.slice(0, t.slots.length));
  app.innerHTML = `
  <div class="screen xp">
    <div class="topbar"><button class="ib clear" data-a="back" aria-label="Quay lại chụp">${ic('back')}</button><div class="ttl">Xuất ảnh<small>${esc(t.name)} · ${t.size}</small></div></div>
    <div class="xp-body">
      <div class="xp-pv"><canvas></canvas></div>
      <p class="xp-hint">Chạm vào ảnh cần chụp lại</p>
      <div class="xp-row"><button class="btn" data-a="save">${ic('download')} Lưu ảnh</button><button class="btn y" data-a="share">${ic('share')} Chia sẻ</button></div>
      ${clips.length ? `<div class="clipbox">
        <div class="clip-hd"><b>Clip hậu trường</b><small>${clips.length} đoạn · 2 giây trước mỗi lần chụp</small></div>
        <div class="clip-pv"><canvas></canvas></div>
        <div class="clip-act"><button class="btn" data-a="clipsave">${ic('download')} Lưu clip</button><button class="btn y" data-a="clipshare">${ic('share')} Chia sẻ clip</button></div>
      </div>` : ''}
      <button class="opt" disabled><span class="oi">${ic('print')}</span><span class="grow"><b>In lấy liền tại quầy</b><small>Gửi lệnh in sang máy in Coong Cafe</small></span><span class="badge">Sắp có</span></button>
      <button class="btn xp-new" data-a="new">${ic('camera')} Chụp bộ mới</button>
    </div>
  </div>`;
  const q = (s) => app.querySelector(`[data-a=${s}]`);

  // ảnh ghép
  const cv = app.querySelector('.xp-pv canvas');
  const drawPv = () => {
    const box = app.querySelector('.xp-pv');
    const maxW = box.clientWidth, maxH = Math.min(window.innerHeight * 0.52, 560);
    const s = Math.min(maxW / t.w, maxH / t.h);
    const cw = Math.floor(t.w * s), ch = Math.floor(t.h * s);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    renderComposite(cv.getContext('2d'), { ...S, selText: -1 }, { scale: cv.width / t.w, quality: 'preview' });
  };
  drawPv();
  ensureFonts().then(drawPv);
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * t.w, y = (e.clientY - r.top) / r.height * t.h;
    const i = t.slots.findIndex((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
    if (i < 0) return;
    camTarget(i);
    go('camera');
  };

  q('back').onclick = () => { camTarget(Math.max(0, firstEmpty())); go('camera'); };
  q('new').onclick = () => { S.slots = []; ensureSlots(); camTarget(0); go('camera'); };

  const fname = () => `CoongLab-${t.id}-${Date.now().toString(36)}.jpg`;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const saveFile = async (file) => {
    if (ios && navigator.canShare && navigator.canShare({ files: [file] })) {
      // iPhone: bảng chia sẻ có nút "Lưu hình ảnh / Lưu video" vào app Ảnh
      try { await navigator.share({ files: [file] }); } catch (e) { /* đóng bảng */ }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast('Đã lưu');
    }
  };
  const shareFile = async (file, text) => {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Coong Lab', text }); } catch (e) { /* đóng bảng */ }
      return true;
    }
    toast('Trình duyệt này chưa hỗ trợ chia sẻ, hãy dùng nút Lưu');
    return false;
  };
  const photoFile = async () => {
    showBusy('Đang xuất ảnh…');
    try {
      const { blob } = await exportBlob(S);
      return new File([blob], fname(), { type: 'image/jpeg' });
    } finally { hideBusy(); }
  };
  q('save').onclick = async () => {
    try { await saveFile(await photoFile()); track('export_save', { tpl: t.id }); } catch (e) { toast('Xuất ảnh lỗi, thử lại nhé'); }
  };
  q('share').onclick = async () => {
    try { if (await shareFile(await photoFile(), 'Chỉnh chuẩn màu, in liền tay · coonglab.web.app')) track('export_share', { tpl: t.id }); } catch (e) { toast('Không chia sẻ được, thử lại nhé'); }
  };

  // clip hậu trường
  if (clips.length) {
    stopPreview = playPreview(app.querySelector('.clip-pv canvas'), clips);
    let made = null;
    const make = async () => {
      if (made) return made;
      if (!canEncode()) throw new Error('no-recorder');
      showBusy('Đang tạo clip… 0%');
      try {
        made = await encodeClip(clips, (p) => {
          const b = document.getElementById('busy');
          if (b) b.textContent = `Đang tạo clip… ${Math.round(p * 100)}%`;
        });
      } finally { hideBusy(); }
      return made;
    };
    const clipFile = async () => { const m = await make(); return new File([m.blob], `CoongLab-hautruong-${t.id}-${Date.now().toString(36)}.${m.ext}`, { type: m.type }); };
    const clipErr = (e) => toast(e.message === 'no-recorder' ? 'Trình duyệt này chưa tạo được video' : 'Tạo clip lỗi, thử lại nhé');
    q('clipsave').onclick = async () => {
      try { await saveFile(await clipFile()); track('export_clip_save', { tpl: t.id, n: clips.length }); } catch (e) { clipErr(e); }
    };
    q('clipshare').onclick = async () => {
      try { if (await shareFile(await clipFile(), 'Hậu trường · coonglab.web.app')) track('export_clip_share', { tpl: t.id }); } catch (e) { clipErr(e); }
    };
  }
}
export const openExport = () => go('export');

// ------- khởi động -------
if (location.pathname.replace(/\/$/, '') === '/khung') S.view = 'frames';
ensureSlots();
render();
const refresh = () => { if (S.view === 'home' || S.view === 'frames') render(); };
loadMyFrames().then(() => { if (myFrames().length) refresh(); });
ensureFonts().then(() => { thumbCache.clear(); refresh(); });
// dùng cho camera.js
export { makePhoto, scaleTo, newSlot, hasPhotos };
