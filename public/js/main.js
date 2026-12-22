// Coong Lab · Trang chủ (chọn khung) → Chụp ảnh → Xuất (ảnh + clip hậu trường). Trang phụ /khung: tải khung lên, lấy khung mẫu
import { canvasDpr, isIOS, STANDALONE } from './fit.js';
import { TEMPLATES, CATEGORIES, COUNTS, inCategory, resolveTemplate, todayLabel } from './templates.js';
import { NEUTRAL, loadFile, makePhoto, scaleTo } from './imageproc.js';
import { renderComposite, newSlot, ensureFonts, exportBlob, loadSample } from './render.js';
import { openCamera, closeCamera, COONG_SVG } from './camera.js';
import { track } from './firebase.js';
import { addFrame, removeFrame, loadMyFrames, myFrames, setFrameCount } from './custom.js';
import { collectClips, playPreview, encodeClip, canEncode } from './clip.js';

const app = document.getElementById('app');
const fileInput = document.getElementById('file');
document.addEventListener('touchstart', () => {}, { passive: true }); // iPhone cần dòng này mới hiện trạng thái đang bấm (:active)
const ic = (id, cls = 'ic') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
// Icon từ Figma (img/cam), tô theo màu chữ
const mico = (name, s = 24) => `<span class="mico" style="width:${s}px;height:${s}px;-webkit-mask-image:url(/img/cam/${name}.svg);mask-image:url(/img/cam/${name}.svg)"></span>`;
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
  const sc = 435 / Math.max(t.w, t.h); // đủ nét cho màn hình 3x
  c.width = Math.round(t.w * sc);
  c.height = Math.round(t.h * sc);
  renderComposite(c.getContext('2d'), { ...S, tpl: id, ratio, slots: [], texts: [], preset: 'coong', intensity: 80, adj: NEUTRAL }, { scale: sc, gray: true, quality: 'thumb' });
  const url = c.toDataURL('image/jpeg', 0.85);
  thumbCache.set(key, url);
  return url;
}

// ------- điều hướng -------
let xpWatch = null; // ResizeObserver của trang đang mở
export function go(view) {
  if (S.view === 'camera' && view !== 'camera') closeCamera();
  S.view = view;
  // app ghim ra màn hình chính: không đổi địa chỉ, vì iPhone thu lại quyền camera mỗi khi địa chỉ đổi (WebKit 215884)
  if (!STANDALONE) try { history.replaceState(null, '', view === 'frames' ? '/khung' : '/'); } catch (e) { /* bỏ qua */ }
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

function startShoot() {
  ensureSlots();
  camTarget(Math.max(0, firstEmpty()));
  go('camera');
}

// ======== TRANG CHỦ (Figma 653:885, 653:963) ========
function renderHome() {
  const cats = CATEGORIES.filter((c) => c.id !== 'mine' || myFrames().length);
  if (!cats.some((c) => c.id === S.tplCat)) S.tplCat = 'all';
  const list = TEMPLATES.filter((t) => inCategory(t, S.tplCat));
  app.innerHTML = `
  <div class="screen hm">
    <div class="hm-top"><span class="hm-logo"><svg viewBox="0 0.7 93 25.75" width="89" height="26" fill="#fff">${COONG_SVG}</svg><b>lab</b></span><button class="cbtn" data-act="frames" aria-label="Tải khung của bạn lên">${mico('inbox')}</button></div>
    <div class="hm-tabs ${myFrames().length ? 'tight' : ''}">${cats.map((c) => `<button class="hm-tab ${S.tplCat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
    <div class="hm-grid">
      ${list.map((t) => `<button class="hm-card ${S.tpl === t.id ? 'on' : ''}" data-tpl="${t.id}" aria-pressed="${S.tpl === t.id}" aria-label="Khung ${t.slots.length} ảnh${t.mine ? `, ${esc(t.name)}` : ''}">
        <span class="hm-pv"><img src="${tplThumb(t.id)}" alt=""></span>
      </button>`).join('')}
    </div>
    <button class="btn lg y" data-act="use">${mico('camera')}Chụp với khung này</button>
  </div>`;
  // tab đang chọn luôn nằm trong tầm nhìn
  const tabs = app.querySelector('.hm-tabs');
  const on = tabs.querySelector('.on');
  tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  const grid = app.querySelector('.hm-grid');
  const keep = (fn) => { const sc = grid.scrollTop; fn(); const g = app.querySelector('.hm-grid'); if (g) g.scrollTop = sc; };
  app.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => {
    S.tplCat = b.dataset.cat;
    // khung đang chọn không có trong tab này thì chọn khung đầu tiên của tab
    const inTab = TEMPLATES.filter((t) => inCategory(t, S.tplCat));
    if (inTab.length && !inTab.some((t) => t.id === S.tpl)) { S.tpl = inTab[0].id; ensureSlots(); }
    renderHome();
  }));
  app.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => keep(() => {
    // chạm lại vào khung của mình đang chọn: mở trang khung để xem to, xoá
    if (S.tpl === b.dataset.tpl && tplNow().mine) { fr = { n: tplNow().slots.length, id: S.tpl, fresh: false }; go('frames'); return; }
    S.tpl = b.dataset.tpl;
    ensureSlots();
    track('template_select', { id: S.tpl });
    renderHome();
  })));
  app.querySelector('[data-act=frames]').onclick = () => { fr = { n: 4, id: null, fresh: false }; go('frames'); };
  app.querySelector('[data-act=use]').onclick = startShoot;
}

// ======== TRANG KHUNG CỦA BẠN (/khung) ========
// Figma 663:1893 (khung mẫu: tải PNG/SVG, tải khung lên) và 644:3354 (xem khung vừa tải: chụp, chọn file khác, xoá)
let fr = { n: 4, id: null, fresh: false }; // fresh: vừa tải lên, "Chọn file khác" sẽ thay luôn khung này
const FRAME_ERR = {
  decode: 'Không mở được ảnh này. Hãy dùng file PNG.',
  ratio: 'Khung phải đúng tỉ lệ 10 × 15 cm',
  empty: 'File này trong suốt hoàn toàn, chưa có khung',
  store: 'Máy không cho lưu khung. Thử tắt chế độ ẩn danh.',
};
export function sheet(html) {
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
function renderFrames() {
  const mine = fr.id && myFrames().find((t) => t.id === fr.id);
  const n = mine ? mine.slots.length : fr.n;
  app.innerHTML = `
  <div class="screen fr">
    <div class="fr-top"><button class="cbtn clear" data-a="back" aria-label="Về trang chủ"><svg class="ic"><use href="#i-back"/></svg></button><b>Khung của bạn</b><button class="cbtn" data-a="del" aria-label="Xoá khung" ${mine ? '' : 'hidden'}>${mico('trash')}</button></div>
    <div class="fr-tabs">${COUNTS.map((k) => `<button class="hm-tab ${k === n ? 'on' : ''}" data-n="${k}">${k} ảnh</button>`).join('')}</div>
    <div class="fr-main"><div class="fr-box"><canvas></canvas></div></div>
    <div class="fr-act">
      ${mine
    ? `<button class="btn lg" data-a="up">${mico('inbox')}Chọn file khác</button><button class="btn lg y" data-a="use">${mico('camera')}Chụp với khung này</button>`
    : `<div class="fr-two"><a class="btn lg" href="/khung-mau/coonglab-${n}-anh.png" download>${mico('download')}Mẫu PNG</a><a class="btn lg" href="/khung-mau/coonglab-${n}-anh.svg" download>${mico('download')}Mẫu SVG</a></div><button class="btn lg y" data-a="up">${mico('inbox')}Tải khung lên</button>`}
    </div>
    <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
  </div>`;
  const q = (s) => app.querySelector(`[data-a=${s}]`);
  // khung xem to: khung mẫu với ô xám, hoặc khung của khách ghép ảnh mẫu
  const t = mine || resolveTemplate(`basic-${n}`);
  const box = app.querySelector('.fr-box'), cv = box.querySelector('canvas');
  const draw = () => {
    const w0 = box.clientWidth - 62, h0 = box.clientHeight - 64;
    const k = Math.min(w0 / t.w, h0 / t.h);
    if (k <= 0) return;
    const dpr = canvasDpr();
    cv.style.width = t.w * k + 'px'; cv.style.height = t.h * k + 'px';
    cv.width = Math.round(t.w * k * dpr); cv.height = Math.round(t.h * k * dpr);
    const ctx = cv.getContext('2d'), sc = cv.width / t.w;
    renderComposite(ctx, { ...S, tpl: t.id, slots: [], texts: [] }, { scale: sc, gray: !mine, sample: true, quality: 'preview' });
  };
  if (xpWatch) xpWatch.disconnect();
  xpWatch = new ResizeObserver(draw);
  xpWatch.observe(box);
  draw();

  q('back').onclick = () => { if (mine) S.tplCat = 'mine'; go('home'); };
  app.querySelectorAll('[data-n]').forEach((b) => (b.onclick = async () => {
    const k = +b.dataset.n;
    if (k === n) return;
    // khung không có ô trong suốt: tab đổi số ảnh; còn lại tab mở khung mẫu tương ứng
    let changed = false;
    if (mine) { try { changed = await setFrameCount(mine.id, k); } catch (e) { /* mở khung mẫu */ } }
    if (changed) { thumbCache.clear(); ensureSlots(); } else fr = { n: k, id: null, fresh: false };
    renderFrames();
  }));
  const inp = app.querySelector('.fr input');
  q('up').onclick = () => { inp.value = ''; inp.click(); };
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    showBusy('Đang đọc khung…');
    try {
      const old = fr.fresh ? fr.id : null;
      const id = await addFrame(f, n);
      if (old) await removeFrame(old).catch(() => {});
      hideBusy();
      S.tpl = id;
      S.tplCat = 'mine';
      ensureSlots();
      fr = { n: nSlots(), id, fresh: true };
      track('frame_upload', { slots: nSlots() });
      renderFrames();
    } catch (e) {
      hideBusy();
      toast(FRAME_ERR[e.message] || 'Không thêm được khung này');
    }
  };
  if (!mine) return;
  q('use').onclick = () => { S.tpl = mine.id; startShoot(); };
  q('del').onclick = async () => {
    const v = await sheet('<div class="fr-ask"><b>Xoá khung này khỏi máy?</b><div class="fr-n"><button class="btn" data-v="">Giữ lại</button><button class="btn y" data-v="1">Xoá</button></div></div>');
    if (!v) return;
    try { await removeFrame(mine.id); } catch (e) { toast('Chưa xoá được, thử lại nhé'); return; }
    if (S.tpl === mine.id) { S.tpl = 'basic-4'; ensureSlots(); }
    fr = { n: COUNTS.includes(n) ? n : 4, id: null, fresh: false };
    renderFrames();
  };
}

// ======== TRANG XUẤT (Figma 662:1520): xem to một thứ, dải chọn gồm ảnh ghép, clip hậu trường, từng ảnh lẻ ========
const canShareFile = (f) => !!(navigator.canShare && navigator.canShare({ files: [f] }));

// Mở bảng chia sẻ của máy. Nếu tạo file lâu quá, trình duyệt đòi chạm lại thì hỏi thêm một lần chạm.
async function nativeShare(data) {
  try { await navigator.share(data); return true; } catch (e) {
    if (e && e.name === 'AbortError') return false; // người dùng tự đóng
    if (e && e.name === 'NotAllowedError') {
      const v = await sheet('<div class="fr-ask"><b>File đã sẵn sàng</b><div class="fr-n"><button class="btn y" data-v="1">Mở để lưu hoặc chia sẻ</button></div></div>');
      if (!v) return false;
      try { await navigator.share(data); return true; } catch (e2) { if (e2 && e2.name === 'AbortError') return false; throw e2; }
    }
    throw e;
  }
}
async function saveFile(file) {
  // iPhone: bảng chia sẻ có nút "Lưu hình ảnh / Lưu video" vào app Ảnh
  if (isIOS && canShareFile(file)) return nativeShare({ files: [file] });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast('Đã lưu');
  return true;
}
async function shareFile(file, text) {
  if (canShareFile(file)) return nativeShare({ files: [file], title: 'Coong Lab', text });
  toast('Trình duyệt này chưa hỗ trợ chia sẻ, hãy dùng nút Lưu');
  return false;
}

// Clip được quay sẵn ở nền ngay khi mở trang (mất đúng bằng độ dài clip) để lúc bấm Lưu không phải chờ
let clipJob = null; // { clips, promise, p }
function clipFor(clips) {
  if (clipJob && clipJob.clips.length === clips.length && clipJob.clips.every((c, i) => c === clips[i])) return clipJob;
  const job = { clips, p: 0 };
  job.promise = encodeClip(clips, (p) => { job.p = p; });
  job.promise.catch(() => { if (clipJob === job) clipJob = null; });
  clipJob = job;
  return job;
}

let stopPreview = null;
function renderExport() {
  if (stopPreview) { stopPreview(); stopPreview = null; }
  if (xpWatch) { xpWatch.disconnect(); xpWatch = null; }
  if (!hasPhotos()) { go('home'); return; }
  const t = tplNow();
  const slots = S.slots.slice(0, t.slots.length);
  const clips = collectClips(slots);
  const clipSlot = slots.findIndex((s) => s && s.clip && s.clip === clips[0]);
  const items = [{ kind: 'sheet', label: 'Ảnh ghép' }];
  if (clips.length && canEncode(clips)) items.push({ kind: 'clip', label: 'Clip hậu trường' });
  slots.forEach((s, i) => { if (s && s.photo) items.push({ kind: 'one', i, label: `Ảnh ${i + 1}` }); });
  let cur = items[0];

  const small = document.createElement('canvas');
  const ks = 120 / Math.max(t.w, t.h);
  small.width = Math.round(t.w * ks); small.height = Math.round(t.h * ks);
  renderComposite(small.getContext('2d'), { ...S, selText: -1 }, { scale: ks, quality: 'thumb' });
  const thumbSrc = (i) => slots[i].photo.thumb.toDataURL('image/jpeg', 0.8);

  app.innerHTML = `
  <div class="screen xp">
    <div class="xp-top"><button class="cbtn clear" data-a="close" aria-label="Quay lại"><svg class="ic"><use href="#i-back"/></svg></button><span class="hm-logo"><svg viewBox="0 0.7 93 25.75" width="89" height="26" fill="#fff">${COONG_SVG}</svg><b>lab</b></span></div>
    <div class="xp-main">
      <div class="xp-view"><canvas></canvas></div>
      <div class="xp-strip">${items.map((it, k) => `<button class="xp-it k-${it.kind}" data-k="${k}" aria-label="${it.label}">${it.kind === 'sheet' ? `<img src="${small.toDataURL('image/jpeg', 0.85)}" alt="">` : `<img src="${thumbSrc(it.kind === 'clip' ? clipSlot : it.i)}" alt="">${it.kind === 'clip' ? `<i>${mico('play', 12)}</i>` : ''}`}</button>`).join('')}</div>
    </div>
    <div class="xp-act"><button class="btn lg" data-a="save">${mico('download')}<span></span></button><button class="btn lg y" data-a="share">${mico('share')}<span>Chia sẻ</span></button></div>
  </div>`;
  const q = (s) => app.querySelector(`[data-a=${s}]`);
  const view = app.querySelector('.xp-view');

  // ----- xem trước thứ đang chọn -----
  const ratioOf = (it) => {
    if (it.kind === 'sheet') return t.w / t.h;
    if (it.kind === 'clip') return t.slots[clipSlot].w / t.slots[clipSlot].h;
    const f = slots[it.i].photo.full;
    return f.width / f.height;
  };
  const main = app.querySelector('.xp-main');
  const fit = () => {
    const cv = view.firstElementChild;
    // xoay ngang: dải chọn nằm dọc bên cạnh hình
    const side = getComputedStyle(main).flexDirection === 'row';
    const W = main.clientWidth - 32 - (side ? 52 + 16 : 0), H = main.clientHeight - 32 - (side ? 0 : 24 + 52);
    if (!cv || W <= 0 || H <= 0) return;
    const hOf = (it) => Math.min(H, W / ratioOf(it));
    // chiều cao theo thứ cao nhất để dải chọn đứng yên khi đổi
    view.style.height = Math.max(...items.map(hOf)) + 'px';
    const h = hOf(cur), w = h * ratioOf(cur);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    if (cur.kind === 'clip') return; // playPreview tự vẽ
    const dpr = canvasDpr();
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    if (cur.kind === 'sheet') renderComposite(ctx, { ...S, selText: -1 }, { scale: cv.width / t.w, quality: 'preview' });
    else { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(slots[cur.i].photo.preview, 0, 0, cv.width, cv.height); }
  };
  const select = (it) => {
    cur = it;
    if (stopPreview) { stopPreview(); stopPreview = null; }
    view.innerHTML = `<canvas class="k-${it.kind}"></canvas>`;
    const cv = view.querySelector('canvas');
    app.querySelectorAll('.xp-it').forEach((b) => {
      const on = items[+b.dataset.k] === it;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (on) { const st = b.parentNode; const l = b.offsetLeft - st.offsetLeft; if (l < st.scrollLeft || l + b.offsetWidth > st.scrollLeft + st.clientWidth) st.scrollLeft = l - 16; }
    });
    q('save').querySelector('span:last-child').textContent = it.kind === 'clip' ? 'Lưu clip' : 'Lưu ảnh';
    fit();
    if (it.kind === 'clip') stopPreview = playPreview(view, clips);
    if (it.kind === 'sheet') cv.onclick = (e) => { // chạm vào một ô để xem ảnh lẻ đó
      const r = cv.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * t.w, y = (e.clientY - r.top) / r.height * t.h;
      const i = t.slots.findIndex((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
      const one = items.find((k) => k.kind === 'one' && k.i === i);
      if (one) select(one);
    };
  };
  app.querySelectorAll('.xp-it').forEach((b) => (b.onclick = () => select(items[+b.dataset.k])));
  xpWatch = new ResizeObserver(fit);
  xpWatch.observe(main);
  select(cur);
  ensureFonts().then(() => { if (view.isConnected && cur.kind === 'sheet') fit(); });
  if (items.some((it) => it.kind === 'clip')) setTimeout(() => { if (view.isConnected) clipFor(clips); }, 600);

  // ----- đóng: chụp lại hoặc bắt đầu bộ mới -----
  q('close').onclick = async () => {
    const v = await sheet(`<div class="fr-ask"><b>Bạn muốn làm gì tiếp?</b><p>Chụp bộ mới sẽ xoá các ảnh vừa chụp trên app.</p><div class="fr-n"><button class="btn" data-v="again">Chụp lại</button><button class="btn y" data-v="new">Chụp bộ mới</button></div></div>`);
    if (v === 'again') { camTarget(cur.kind === 'one' ? cur.i : Math.max(0, firstEmpty())); go('camera'); }
    if (v === 'new') { S.slots = []; clipJob = null; ensureSlots(); camTarget(0); go('home'); }
  };

  // ----- file của thứ đang chọn -----
  const stamp = () => Date.now().toString(36);
  const makeFile = async (it) => {
    if (it.kind === 'clip') {
      const job = clipFor(clips);
      const say = () => { const b = document.getElementById('busy'); if (b) b.textContent = `Đang tạo clip… ${Math.round(job.p * 100)}%`; };
      showBusy('Đang tạo clip…');
      const iv = setInterval(say, 200);
      try {
        const m = await job.promise;
        return new File([m.blob], `CoongLab-hautruong-${stamp()}.${m.ext}`, { type: m.type });
      } finally { clearInterval(iv); hideBusy(); }
    }
    showBusy('Đang xuất ảnh…');
    try {
      const blob = it.kind === 'sheet'
        ? (await exportBlob(S)).blob
        : await new Promise((ok, no) => slots[it.i].photo.full.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.95));
      return new File([blob], it.kind === 'sheet' ? `CoongLab-${t.id}-${stamp()}.jpg` : `CoongLab-anh${it.i + 1}-${stamp()}.jpg`, { type: 'image/jpeg' });
    } finally { hideBusy(); }
  };
  const run = async (how) => {
    const it = cur;
    try {
      const f = await makeFile(it);
      const ok = how === 'save' ? await saveFile(f) : await shareFile(f, 'Chỉnh chuẩn màu, in liền tay · coonglab.web.app');
      if (ok) track(it.kind === 'clip' ? `export_clip_${how}` : `export_${how}`, { tpl: t.id, kind: it.kind });
    } catch (e) { toast(it.kind === 'clip' ? 'Tạo clip lỗi, thử lại nhé' : 'Xuất ảnh lỗi, thử lại nhé'); }
  };
  q('save').onclick = () => run('save');
  q('share').onclick = () => run('share');
}
export const openExport = () => go('export');

// ------- khởi động -------
if (location.pathname.replace(/\/$/, '') === '/khung') S.view = 'frames';
ensureSlots();
render();
const refresh = () => { if (S.view === 'home' || S.view === 'frames') render(); };
loadMyFrames().then(() => { if (myFrames().length) refresh(); });
loadSample().then(() => { if (S.view === 'frames') render(); });
// dùng cho camera.js
export { makePhoto, scaleTo, newSlot, hasPhotos };
