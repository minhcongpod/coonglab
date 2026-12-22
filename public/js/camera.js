// Màn chụp ảnh (theo thiết kế Figma "Home" 621:1365 / 621:1887):
// thanh trên (logo, hẹn giờ, lật camera, flash, Xuất), khung ngắm tràn màn hình kèm sơ đồ ô,
// thanh dưới 2 trạng thái: dải ô ảnh + nút chụp, hoặc dải chỉnh (làm đẹp + màu) + nút chụp.
import { S, go, tplNow, getCamSlot, camTarget, firstEmpty, pickPhotos, makePhoto, newSlot, hasPhotos, openExport } from './main.js';

import { CLIP_MS, CLIP_FPS } from './clip.js';

const app = document.getElementById('app');
// Chữ "coong" của logo (cùng đường nét với symbol i-logo)
export const COONG_SVG = `<path d="M83.1309 26.4354C80.9229 26.4354 79.0669 26.0301 77.5629 25.2194C76.0589 24.4194 74.9656 23.2354 74.2829 21.6674L78.2829 19.7154C78.7309 20.4728 79.3922 21.0754 80.2669 21.5234C81.1416 21.9714 82.0909 22.1954 83.1149 22.1954C84.0429 22.1954 84.8589 22.0088 85.5629 21.6354C86.2669 21.2728 86.8162 20.7554 87.2109 20.0834C87.6056 19.4221 87.8029 18.6541 87.8029 17.7794V15.4754C87.0776 16.3181 86.2189 16.9741 85.2269 17.4434C84.2349 17.9128 83.1682 18.1474 82.0269 18.1474C80.5442 18.1474 79.1896 17.7794 77.9629 17.0434C76.7469 16.2968 75.7762 15.2674 75.0509 13.9554C74.3256 12.6434 73.9629 11.1394 73.9629 9.44343C73.9629 7.77943 74.3149 6.29677 75.0189 4.99543C75.7336 3.68343 76.7042 2.64877 77.9309 1.89143C79.1682 1.12344 80.5762 0.739435 82.1549 0.739435C83.3069 0.739435 84.3736 0.963435 85.3549 1.41143C86.3362 1.84877 87.1522 2.4621 87.8029 3.25143V0.735174H92.7149V18.0834C92.7149 19.6941 92.3629 21.1288 91.6589 22.3874C90.9656 23.6461 89.9096 24.6328 88.4909 25.3474C87.0722 26.0728 85.2856 26.4354 83.1309 26.4354ZM83.4989 13.9714C84.3629 13.9714 85.1256 13.7794 85.7869 13.3954C86.4589 13.0008 86.9816 12.4674 87.3549 11.7954C87.7282 11.1128 87.9149 10.3394 87.9149 9.47544C87.9149 8.5901 87.7229 7.8061 87.3389 7.12343C86.9656 6.44077 86.4482 5.9021 85.7869 5.50743C85.1256 5.11277 84.3736 4.91543 83.5309 4.91543C82.6882 4.91543 81.9362 5.11277 81.2749 5.50743C80.6136 5.9021 80.0909 6.4461 79.7069 7.13943C79.3229 7.8221 79.1309 8.60077 79.1309 9.47544C79.1309 10.3394 79.3176 11.1128 79.6909 11.7954C80.0642 12.4674 80.5816 13.0008 81.2429 13.3954C81.9042 13.7794 82.6562 13.9714 83.4989 13.9714Z"/> <path d="M54.5977 18.1173L54.5987 0.775472H59.5107V3.0755C60.1401 2.3715 60.9241 1.80617 61.8627 1.3795C62.8121 0.952835 63.8574 0.739502 64.9987 0.739502C66.2574 0.739502 67.3614 1.01683 68.3107 1.5715C69.2707 2.1155 70.0227 2.87817 70.5667 3.8595C71.1107 4.83017 71.3827 5.96617 71.3827 7.2675L71.3817 18.1173H66.4697L66.4707 8.3075C66.4707 7.13417 66.1614 6.22217 65.5427 5.5715C64.9347 4.91017 64.0974 4.5795 63.0307 4.5795C62.3054 4.5795 61.6761 4.72883 61.1427 5.0275C60.6201 5.3155 60.2147 5.7155 59.9267 6.2275C59.6494 6.72883 59.5107 7.2995 59.5107 7.9395L59.5097 18.1173H54.5977Z"/> <path d="M9.40591 18.1475C8.15791 18.1475 6.97924 17.9235 5.86991 17.4755C4.77124 17.0275 3.80057 16.4088 2.95791 15.6195C2.11524 14.8195 1.45391 13.8968 0.973906 12.8515C0.493906 11.7955 0.253906 10.6648 0.253906 9.4595C0.253906 8.29683 0.477906 7.19283 0.925906 6.1475C1.38457 5.10217 2.02457 4.17417 2.84591 3.3635C3.67791 2.55283 4.64857 1.91283 5.75791 1.4435C6.87791 0.974168 8.08857 0.739502 9.38991 0.739502C10.4459 0.739502 11.4592 0.888835 12.4299 1.1875C13.4112 1.48617 14.2006 1.87017 14.7979 2.3395L13.1179 5.6515C12.3179 5.06483 11.3259 4.7715 10.1419 4.7715C9.12857 4.7715 8.26991 4.9955 7.56591 5.4435C6.86191 5.8915 6.32324 6.47283 5.94991 7.1875C5.58724 7.90217 5.40591 8.65417 5.40591 9.4435C5.40591 10.3075 5.60324 11.0968 5.99791 11.8115C6.39257 12.5155 6.94724 13.0755 7.66191 13.4915C8.38724 13.9075 9.22457 14.1155 10.1739 14.1155C10.7606 14.1155 11.3099 14.0355 11.8219 13.8755C12.3339 13.7155 12.7659 13.5022 13.1179 13.2355L14.7979 16.5475C14.1899 17.0062 13.4059 17.3848 12.4459 17.6835C11.4859 17.9928 10.4726 18.1475 9.40591 18.1475Z"/> <path d="M51.8395 9.42834C51.8395 4.63727 47.9418 0.739502 43.1507 0.739502C40.8298 0.739502 38.6479 1.64328 37.0068 3.28445L28.1664 12.1248C27.4462 12.845 26.4886 13.2416 25.47 13.2416C23.3673 13.2416 21.6567 11.531 21.6567 9.42834C21.6567 7.32567 23.3673 5.61507 25.47 5.61507C26.4886 5.61507 27.4462 6.01173 28.1664 6.73201L29.4103 7.97582L32.8579 4.52833L31.6139 3.28445C29.9728 1.64328 27.7909 0.739502 25.47 0.739502C20.679 0.739502 16.7812 4.63727 16.7812 9.42834C16.7812 14.2194 20.679 18.1172 25.4701 18.1172C27.791 18.1172 29.9729 17.2134 31.614 15.5722L40.4544 6.73187C41.1746 6.01167 42.1322 5.615 43.1508 5.615C45.2534 5.615 46.964 7.3256 46.964 9.42828C46.964 11.531 45.2534 13.2416 43.1508 13.2416C42.1321 13.2416 41.1745 12.8449 40.4544 12.1245L39.2105 10.8807L35.7629 14.3282L37.0068 15.5721C38.648 17.2132 40.8299 18.1171 43.1508 18.1171C47.9418 18.1172 51.8395 14.2194 51.8395 9.42834Z"/>`;
const img = (name, w, h, cls = '') => `<img class="${cls}" src="/img/cam/${name}.svg" width="${w}" height="${h}" alt="">`;
// Icon tô theo màu chữ (currentColor) để trạng thái bật chỉ đổi icon sang vàng
const mico = (name, s = 20) => `<span class="mico" style="width:${s}px;height:${s}px;-webkit-mask-image:url(/img/cam/${name}.svg);mask-image:url(/img/cam/${name}.svg)"></span>`;

let stream = null;
let facing = 'user';
const mirror = true; // selfie luôn lật gương để chữ trên ảnh không bị ngược
let flash = false;
let timer = 0; // 0 | 3 | 5 giây
let mode = 'slots'; // 'slots' | 'adjust'
let curKey = 'smooth';
let countdown = null; // { id, cancel }
let clipTimer = null; // vòng ghi 2 giây gần nhất cho clip hậu trường
let ring = [];

// ===== Làm đẹp + màu (beauty.js) =====
const STORE = 'coonglab.beauty.v3';
// Tự động = Mịn da 30% + Sáng da 20%. Mỗi lần mở camera đều bật Tự động.
const AUTO = { smooth: 0.3, white: 0.2 };
let freshOpen = true; // vừa vào màn chụp từ màn khác
let keepAdjust = false; // đi đổi khung rồi quay lại: giữ nguyên chỉnh
let beauty = null;
let beautyLib = null;
let autoOn = false;
let autoPrev = null;
function loadBeautyLib() {
  if (!beautyLib) {
    beautyLib = import('./beauty.js');
    beautyLib.catch(() => { beautyLib = null; });
  }
  return beautyLib;
}
function loadStore() {
  try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; }
}
function saveStore() {
  if (!beauty) return;
  try { localStorage.setItem(STORE, JSON.stringify({ params: beauty.params, auto: autoOn, prev: autoPrev })); } catch (e) { /* bỏ qua */ }
}

// Icon chỉnh (24px, nét 1.5, tự vẽ theo phong cách bộ icon trong file Figma)
const ADJ_ICONS = {
  auto: '<path d="M12 3.9c.28 0 .52.18.6.45l.65 2.27c.58 2.02 2.13 3.57 4.15 4.15l2.27.65a.63.63 0 0 1 0 1.2l-2.27.65c-2.02.58-3.57 2.13-4.15 4.15l-.65 2.27a.63.63 0 0 1-1.2 0l-.65-2.27c-.58-2.02-2.13-3.57-4.15-4.15l-2.27-.65a.63.63 0 0 1 0-1.2l2.27-.65c2.02-.58 3.57-2.13 4.15-4.15l.65-2.27c.08-.27.32-.45.6-.45z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  smooth: '<circle cx="12" cy="12" r="8.25"/><path d="M8.9 14c1.7 1.6 4.5 1.6 6.2 0"/><path d="M9.4 9.9h.01M14.6 9.9h.01" stroke-width="2"/>',
  eye: '<path d="M2.75 12S6.2 6.25 12 6.25 21.25 12 21.25 12 17.8 17.75 12 17.75 2.75 12 2.75 12z"/><circle cx="12" cy="12" r="2.75"/>',
  white: '<circle cx="12" cy="12" r="4"/><path d="M12 2.75v1.6M12 19.65v1.6M2.75 12h1.6M19.65 12h1.6M5.46 5.46l1.13 1.13M17.41 17.41l1.13 1.13M5.46 18.54l1.13-1.13M17.41 6.59l1.13-1.13"/>',
  lipstick: '<path d="M2.75 12.1c1.9-2.6 4.1-4 5.6-4 1.25 0 2.15.75 3.65.75s2.4-.75 3.65-.75c1.5 0 3.7 1.4 5.6 4-1.9 3.3-5 5.15-9.25 5.15S4.65 15.4 2.75 12.1z"/><path d="M2.75 12.1c3 .9 6 1.2 9.25 1.2s6.25-.3 9.25-1.2"/>',
  exposure: '<rect x="3.75" y="3.75" width="16.5" height="16.5" rx="2.5"/><path d="M4.5 19.5l15-15"/><path d="M7 8.25h3.5M8.75 6.5V10M13.5 15.75H17"/>',
  contrast: '<circle cx="12" cy="12" r="8.25"/><path d="M12 3.75a8.25 8.25 0 0 1 0 16.5z" fill="currentColor"/>',
  sat: '<path d="M12 3.5s6.25 6.6 6.25 11.1a6.25 6.25 0 0 1-12.5 0C5.75 10.1 12 3.5 12 3.5z"/>',
  sharp: '<path d="M12 4.25l8.25 14.5H3.75z"/>',
  grain: '<circle cx="12" cy="12" r="8.25"/><g fill="currentColor" stroke="none"><circle cx="9" cy="8.6" r=".95"/><circle cx="14.4" cy="9.2" r=".95"/><circle cx="11.6" cy="12.2" r=".95"/><circle cx="8.2" cy="13.9" r=".95"/><circle cx="15.6" cy="13.4" r=".95"/><circle cx="12.4" cy="16" r=".95"/></g>',
};
const adjSvg = (k) => `<svg class="adj-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ADJ_ICONS[k]}</svg>`;
// Vòng tròn 40px, cung thể hiện mức chỉnh (âm thì vẽ ngược chiều)
const RING_C = 2 * Math.PI * 19.25;
function ringSvg(v) {
  const f = Math.min(1, Math.abs(v));
  const flip = v < 0 ? ' transform="translate(40 0) scale(-1 1)"' : '';
  return `<svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19.6" fill="none" stroke="rgba(255,255,255,.16)" stroke-width=".77"/>${f > 0.005 ? `<g${flip}><circle cx="20" cy="20" r="19.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="${(f * RING_C).toFixed(2)} ${RING_C.toFixed(2)}" transform="rotate(-90 20 20)"/></g>` : ''}</svg>`;
}

export function closeCamera() {
  freshOpen = true;
  if (clipTimer) clearInterval(clipTimer);
  clipTimer = null;
  ring.forEach((f) => f.bm && f.bm.close());
  ring = [];
  if (countdown) countdown.cancel();
  if (beauty) beauty.stop();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}

async function startStream(video, errBox) {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    errBox.hidden = false;
    errBox.querySelector('p').textContent = 'Trình duyệt này không mở được camera. Bạn có thể chọn ảnh có sẵn.';
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1920 } },
    });
    if (S.view !== 'camera') { closeCamera(); return; }
    video.srcObject = stream;
    await video.play().catch(() => {});
    errBox.hidden = true;
  } catch (e) {
    errBox.hidden = false;
    errBox.querySelector('p').textContent = e && e.name === 'NotAllowedError'
      ? 'Bạn chưa cho phép dùng camera. Bật quyền Camera cho trình duyệt rồi thử lại, hoặc chọn ảnh có sẵn.'
      : 'Không mở được camera trên máy này. Bạn có thể chọn ảnh có sẵn.';
  }
}

const thumbUrl = new Map();
function photoThumb(photo) {
  if (!photo) return '';
  if (!thumbUrl.has(photo.id)) thumbUrl.set(photo.id, photo.thumb.toDataURL('image/jpeg', 0.8));
  return thumbUrl.get(photo.id);
}

export function openCamera() {
  const t = tplNow();
  const n = t.slots.length;
  for (let i = 0; i < n; i++) if (!S.slots[i]) S.slots[i] = newSlot();
  let idx = Math.min(getCamSlot(), n - 1);

  app.innerHTML = `
  <div class="screen camx">
    <div class="cx-top">
      <div class="cx-lead"><button class="cx-back" data-a="back" aria-label="Quay lại"><svg class="ic"><use href="#i-back"/></svg></button>
      <button class="cx-logo" data-a="home" aria-label="Trang chủ"><svg viewBox="0 0.7 93 25.75" width="89.4" height="26.1" fill="#fff">${COONG_SVG}</svg><span>lab</span></button></div>
      <button class="cx-export" data-a="export">Xuất</button>
    </div>
    <div class="cx-main">
      <div class="cx-row">
        <div class="cx-lcol">
          <div class="cx-lgrp">
            <button class="cx-ib cx-cb" data-a="tpl" aria-label="Đổi khung">${img('polaroid', 32, 32)}</button>
            <button class="cx-ib cx-cb ${flash ? 'on' : ''}" data-a="flash" aria-label="Flash">${mico('bolt')}</button>
            <button class="cx-ib cx-cb ${facing === 'environment' ? 'on' : ''}" data-a="switch" aria-label="Đổi camera trước/sau">${mico('camSwitch')}</button>
            <button class="cx-ib cx-cb" data-a="timer" aria-label="Hẹn giờ"></button>
          </div>
          <button class="cx-cb cx-reset" data-a="reset" aria-label="Đưa chỉnh về 0">${img('resetFlip', 20, 21)}</button>
        </div>
        <div class="cx-vf">
          <video playsinline muted autoplay></video>
          <div class="cx-guide full"></div>
          <div class="cx-count" hidden></div>
          <div class="cx-slider" hidden><div class="cx-track"><i class="cx-fill"></i><i class="cx-mid"></i><i class="cx-thumb"></i></div></div>
          <div class="err" hidden><p></p><button class="btn y sm" data-a="pick2">Chọn ảnh</button></div>
        </div>
        <div class="cx-rcol">${n > 1 ? '<div class="cx-map"></div>' : ''}<div class="cx-strip"></div></div>
      </div>
    </div>
    <div class="cx-adjrow" hidden></div>
    <div class="cx-row2">
      <div class="cx-side"><button class="cx-left photo" data-a="left" aria-label="Chọn ảnh từ máy"></button></div>
      <button class="cx-shutter" data-a="shoot" aria-label="Chụp">${img('shutter', 72, 73)}</button>
      <div class="cx-side end"><button class="cx-right" data-a="right"></button></div>
    </div>
    <div class="flashfx"></div>
  </div>`;

  const q = (s) => app.querySelector(`[data-a=${s}]`);
  const vf = app.querySelector('.cx-vf');
  const video = vf.querySelector('video');
  const guide = vf.querySelector('.cx-guide');
  const errBox = vf.querySelector('.err');
  const strip = app.querySelector('.cx-strip');
  const adjRow = app.querySelector('.cx-adjrow');
  const sliderEl = vf.querySelector('.cx-slider');
  const mid = app.querySelector('.cx-main');
  const rowEl = app.querySelector('.cx-row');

  // ---- khung ngắm có đúng tỉ lệ ô, nằm giữa 2 cột nút ----
  const slotAspect = () => { const r = t.slots[idx] || t.slots[0]; return r.w / r.h; };
  const guideRect = () => {
    const W = vf.clientWidth, H = vf.clientHeight;
    return { x: 0, y: 0, w: W, h: H, W, H };
  };
  const layoutGuide = () => {
    const availW = mid.clientWidth - 32 - 40 * 2 - 20;
    const availH = mid.clientHeight - 32;
    if (availW <= 0 || availH <= 0) return;
    const a = slotAspect();
    let w = availW, h = w / a;
    if (h > availH) { h = availH; w = h * a; }
    vf.style.width = Math.floor(w) + 'px';
    vf.style.height = Math.floor(h) + 'px';
    rowEl.style.height = Math.min(availH, Math.max(Math.floor(h), 232)) + 'px';
  };

  // ---- sơ đồ các ô của khung (cột phải) ----
  const drawMap = () => {
    const m = app.querySelector('.cx-map');
    if (!m) return;
    const xs = t.slots.map((r) => r.x), ys = t.slots.map((r) => r.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    const x1 = Math.max(...t.slots.map((r) => r.x + r.w)), y1 = Math.max(...t.slots.map((r) => r.y + r.h));
    const k = Math.min(40 / (x1 - x0), 64 / (y1 - y0));
    m.style.width = (x1 - x0) * k + 'px';
    m.style.height = (y1 - y0) * k + 'px';
    m.innerHTML = t.slots.map((r, i) => {
      const ph = S.slots[i] && S.slots[i].photo;
      return `<i class="${i === idx ? 'cur' : ''}" style="left:${(r.x - x0) * k}px;top:${(r.y - y0) * k}px;width:${r.w * k}px;height:${r.h * k}px">${ph ? `<img src="${photoThumb(ph)}" alt="">` : ''}</i>`;
    }).join('');
  };

  // ---- dải ô ảnh dọc (cột phải) ----
  const drawSlots = () => {
    strip.innerHTML = t.slots.map((_, i) => {
      const ph = S.slots[i] && S.slots[i].photo;
      return `<button class="cx-slot ${i === idx ? 'cur' : ''}" data-slot="${i}">${ph ? `<img src="${photoThumb(ph)}" alt="">` : `<span>${i + 1}</span>`}</button>`;
    }).join('');
    strip.querySelectorAll('[data-slot]').forEach((b) => (b.onclick = () => {
      idx = +b.dataset.slot;
      camTarget(idx);
      drawSlots(); drawMap(); layoutGuide();
    }));
    const cur = strip.querySelector('.cx-slot.cur');
    if (cur) { // chỉ cuộn trong dải ô (scrollIntoView sẽ cuộn cả khung app)
      const top = cur.offsetTop - strip.offsetTop, bot = top + cur.offsetHeight;
      if (top < strip.scrollTop) strip.scrollTop = top;
      else if (bot > strip.scrollTop + strip.clientHeight) strip.scrollTop = bot - strip.clientHeight;
    }
  };
  q('tpl').onclick = () => { keepAdjust = true; go('home'); };
  q('reset').onclick = () => {
    if (!beauty) return;
    beauty.reset();
    autoOn = false; autoPrev = null;
    if (mode === 'adjust' && !curKey) curKey = 'smooth';
    afterChange();
  };

  const PARAMS = () => (window.CoongBeauty ? window.CoongBeauty.PARAMS : []);
  const drawAdjust = () => {
    const items = [{ key: 'auto', label: 'Tự động' }].concat(PARAMS().map((p) => ({ key: p.key, label: p.label })));
    adjRow.innerHTML = items.map((it) => {
      const v = it.key === 'auto' ? 0 : (beauty ? beauty.params[it.key] || 0 : 0);
      const on = it.key === 'auto' ? autoOn : it.key === curKey;
      return `<button class="cx-adj ${on ? 'on' : ''}" data-k="${it.key}"><span class="cx-ring">${ringSvg(v)}${adjSvg(it.key)}</span><b>${it.label}</b></button>`;
    }).join('');
    adjRow.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'auto') { toggleAuto(); if (autoOn) curKey = null; else if (!curKey) curKey = 'smooth'; drawAdjust(); drawSlider(); return; }
      curKey = k;
      drawAdjust(); drawSlider();
    }));
  };
  const drawBar = () => {
    const left = q('left'), right = q('right');
    const lp = [...S.slots.slice(0, n)].reverse().find((x) => x && x.photo);
    left.innerHTML = lp ? `<img src="${photoThumb(lp.photo)}" alt="">` : '<svg class="ic"><use href="#i-image"/></svg>';
    if (mode === 'slots') {
      adjRow.hidden = true;
      right.innerHTML = img('sliders24', 24, 24);
      right.setAttribute('aria-label', 'Chỉnh ảnh');
      sliderEl.hidden = true;
    } else {
      adjRow.hidden = false;
      drawAdjust();
      right.innerHTML = img('collapseY', 24, 24);
      right.setAttribute('aria-label', 'Thu gọn');
      drawSlider();
    }
    drawSlots();
    requestAnimationFrame(layoutGuide);
  };
  q('left').onclick = () => pickPhotos(idx, 'camera');
  q('right').onclick = async () => {
    if (mode === 'slots') {
      const ok = await ensureBeauty();
      if (!ok) return;
      mode = 'adjust';
      if (autoOn) curKey = null;
    } else mode = 'slots';
    drawBar();
  };

  // ---- thanh trượt trên khung ngắm ----
  const meta = (k) => PARAMS().find((p) => p.key === k);
  function drawSlider() {
    const m = meta(curKey);
    if (!beauty || !m || mode !== 'adjust') { sliderEl.hidden = true; return; }
    sliderEl.hidden = false;
    const v = beauty.params[curKey] || 0;
    const pos = (v - m.min) / (m.max - m.min);
    const base = m.min < 0 ? 0.5 : 0;
    const fill = sliderEl.querySelector('.cx-fill');
    fill.style.left = Math.min(pos, base) * 100 + '%';
    fill.style.width = Math.abs(pos - base) * 100 + '%';
    sliderEl.querySelector('.cx-mid').hidden = m.min >= 0;
    sliderEl.querySelector('.cx-thumb').style.left = pos * 100 + '%';
  }
  const track = sliderEl.querySelector('.cx-track');
  const setFromX = (clientX) => {
    const m = meta(curKey);
    if (!m || !beauty) return;
    const r = track.getBoundingClientRect();
    let pos = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    let v = m.min + (m.max - m.min) * pos;
    if (m.min < 0 && Math.abs(v) < 0.05) v = 0; // hút về giữa
    beauty.setParam(curKey, Math.round(v * 100) / 100);
    if (autoOn) { autoOn = false; autoPrev = null; }
    afterChange();
  };
  sliderEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sliderEl.setPointerCapture(e.pointerId);
    sliderEl.classList.add('drag');
    setFromX(e.clientX);
  });
  sliderEl.addEventListener('pointermove', (e) => { if (sliderEl.classList.contains('drag')) setFromX(e.clientX); });
  const endDrag = () => sliderEl.classList.remove('drag');
  sliderEl.addEventListener('pointerup', endDrag);
  sliderEl.addEventListener('pointercancel', endDrag);

  function applyAutoDefault() {
    beauty.reset();
    beauty.setParams(AUTO);
    autoOn = true; autoPrev = null;
    if (mode === 'adjust') curKey = null;
  }
  function toggleAuto() {
    if (!beauty) return;
    if (!autoOn) {
      autoPrev = { ...beauty.params };
      beauty.reset();
      beauty.setParams(AUTO);
      autoOn = true;
    } else {
      beauty.reset();
      beauty.setParams(autoPrev || {});
      autoOn = false; autoPrev = null;
    }
    afterChange();
  }
  function afterChange() {
    saveStore();
    syncBeauty();
    if (mode === 'adjust') { drawAdjust(); drawSlider(); }
  }

  // ---- làm đẹp trên khung ngắm ----
  const beautyOn = () => !!beauty && beauty.isActive();
  const applyMirror = () => {
    const tf = facing === 'user' && mirror ? 'scaleX(-1)' : 'none';
    video.style.transform = tf;
    if (beauty) beauty.canvas.style.transform = tf;
  };
  function syncBeauty() {
    const on = beautyOn();
    vf.classList.toggle('bty-on', on);
    if (!beauty) return;
    if (on) {
      beauty.start();
      if (!beauty.ready && beauty.needsFace()) beauty.init().catch(() => {});
    } else beauty.stop();
  }
  async function ensureBeauty() {
    if (beauty && beauty.canvas.isConnected) return true;
    try { await loadBeautyLib(); } catch (e) { return false; }
    const CB = window.CoongBeauty;
    if (!CB || !CB.isSupported()) return false;
    if (S.view !== 'camera' || !vf.isConnected) return false;
    if (!beauty) {
      beauty = new CB(video);
    }
    if (freshOpen && !keepAdjust) applyAutoDefault();
    freshOpen = false; keepAdjust = false;
    beauty.stop();
    beauty.video = video;
    beauty._lastVideoTime = -1;
    beauty.canvas.classList.add('beauty');
    vf.insertBefore(beauty.canvas, guide);
    applyMirror();
    syncBeauty();
    return true;
  }

  // ---- giữ trên khung ngắm để xem ảnh gốc (giống iPhone) ----
  const showOrig = (on) => vf.classList.toggle('orig', on);
  vf.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.cx-slider, .err')) return;
    showOrig(true);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => vf.addEventListener(ev, () => showOrig(false)));
  vf.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- nút trên ----
  const drawTimer = () => { q('timer').innerHTML = mico(timer === 3 ? 'timer3' : timer === 5 ? 'timer5' : 'timerOff'); q('timer').classList.toggle('on', timer > 0); };
  drawTimer();
  q('timer').onclick = () => {
    timer = timer === 0 ? 3 : timer === 3 ? 5 : 0;
    drawTimer();
  };
  q('flash').onclick = () => { flash = !flash; q('flash').classList.toggle('on', flash); };
  q('switch').onclick = () => {
    facing = facing === 'user' ? 'environment' : 'user';
    q('switch').classList.toggle('on', facing === 'environment');
    applyMirror();
    startStream(video, errBox).then(applyMirror);
  };
  q('home').onclick = () => { keepAdjust = true; go('home'); };
  q('back').onclick = () => { keepAdjust = true; go('home'); };
  q('export').onclick = () => {
    if (!hasPhotos()) return;
    openExport();
  };
  q('pick2').onclick = () => pickPhotos(idx, 'camera');

  // ---- chụp ----
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const countEl = vf.querySelector('.cx-count');
  async function runCountdown(sec) {
    let cancelled = false;
    countdown = { cancel: () => { cancelled = true; } };
    countEl.hidden = false;
    for (let s = sec; s > 0; s--) {
      if (cancelled) break;
      countEl.textContent = s;
      countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
      await wait(1000);
    }
    countEl.hidden = true;
    countdown = null;
    return !cancelled && S.view === 'camera';
  }
  // Tắt hẹn giờ = chụp thủ công (bấm là chụp 1 ảnh).
  // 3s / 5s = chụp tự động: bấm 1 lần, cứ 3s (5s) chụp 1 ảnh cho đến khi kín các ô; bấm lần nữa để dừng.
  let running = false;
  const shutterBtn = q('shoot');
  const stopRun = () => { running = false; shutterBtn.classList.remove('run'); if (countdown) countdown.cancel(); };
  shutterBtn.onclick = async () => {
    if (running || countdown) { stopRun(); return; }
    if (!stream || !video.videoWidth) return;
    if (!timer) { await capture(); return; }
    running = true;
    shutterBtn.classList.add('run');
    while (running) {
      if (!(await runCountdown(timer)) || !running) break;
      const more = await capture();
      if (!more) break;
    }
    stopRun();
  };
  async function capture() {
    const fx = app.querySelector('.flashfx');
    const trackV = stream && stream.getVideoTracks()[0];
    let torch = false;
    if (flash && trackV) {
      const caps = trackV.getCapabilities ? trackV.getCapabilities() : {};
      if (caps.torch) {
        try { await trackV.applyConstraints({ advanced: [{ torch: true }] }); torch = true; await wait(350); } catch (e) { /* bỏ qua */ }
      }
      if (!torch) { fx.classList.add('on'); await wait(260); }
    }
    let src = video;
    if (beautyOn() && beauty.renderFrame(beauty.opts.captureSide)) src = beauty.canvas;
    const shot = grab(src, video, guideRect(), facing === 'user' && mirror);
    if (torch) trackV.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
    fx.classList.remove('on');
    if (!flash) { fx.classList.add('on'); requestAnimationFrame(() => fx.classList.remove('on')); }
    S.slots[idx] = newSlot(makePhoto(shot));
    takeClip(S.slots[idx]);
    S.sel = idx;
    const nx = firstEmpty(idx + 1);
    if (nx >= 0) {
      idx = nx;
      camTarget(idx);
    }
    refreshLast();
    drawSlots();
    drawMap(); layoutGuide();
    return nx >= 0;
  }
  function refreshLast() {
    const lp = [...S.slots.slice(0, n)].reverse().find((s) => s && s.photo);
    if (lp) q('left').innerHTML = `<img src="${photoThumb(lp.photo)}" alt="">`;
  }

  // ---- clip hậu trường: liên tục giữ ~2 giây khung hình gần nhất (đúng như khung ngắm, đã làm đẹp) ----
  function startClipRing() {
    if (clipTimer) clearInterval(clipTimer);
    ring.forEach((f) => f.bm && f.bm.close());
    ring = [];
    const cv = document.createElement('canvas');
    let busy = false;
    clipTimer = setInterval(async () => {
      if (busy || document.hidden || !video.videoWidth || !vf.isConnected) return;
      const src = beautyOn() && beauty.canvas.width > 300 ? beauty.canvas : video;
      busy = true;
      try {
        grab(src, video, guideRect(), facing === 'user' && mirror, 640, cv);
        const bm = await createImageBitmap(cv);
        const t = performance.now();
        ring.push({ t, bm });
        while (ring.length && ring[0].t < t - CLIP_MS - 300) ring.shift().bm.close();
      } catch (e) { /* bỏ qua khung lỗi */ }
      busy = false;
    }, 1000 / CLIP_FPS);
  }
  // Lấy 2 giây gần nhất ra khỏi vòng ghi rồi nén JPEG ở nền, gắn vào ô
  function takeClip(slot) {
    const now = performance.now();
    const take = ring.filter((f) => f.t >= now - CLIP_MS);
    ring = ring.filter((f) => f.t < now - CLIP_MS);
    if (take.length < 3) { take.forEach((f) => f.bm.close()); return; }
    const clip = { frames: [], fps: CLIP_FPS, pending: true };
    slot.clip = clip;
    (async () => {
      const c = document.createElement('canvas');
      c.width = take[0].bm.width; c.height = take[0].bm.height;
      const ctx = c.getContext('2d');
      for (const f of take) {
        ctx.drawImage(f.bm, 0, 0, c.width, c.height);
        f.bm.close();
        const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.75));
        if (b) clip.frames.push(b);
      }
      clip.pending = false;
    })();
  }

  drawBar();
  drawMap();
  requestAnimationFrame(layoutGuide);
  window.addEventListener('resize', layoutGuide);
  applyMirror();
  startStream(video, errBox).then(applyMirror);
  startClipRing();
  // Làm đẹp bật sẵn (Mịn da 30% mặc định); chỉ tắt khi người dùng đã chỉnh hết về 0
  ensureBeauty().then((ok) => { if (ok && mode === 'adjust') drawBar(); }).catch(() => {});
}

// Cắt đúng vùng khung (toạ độ trên khung ngắm) từ nguồn (video hoặc canvas làm đẹp cùng tỉ lệ video)
function grab(src, video, g, mirrored, maxSide = 0, out = null) {
  const sw0 = src.videoWidth || src.width;
  const sh0 = src.videoHeight || src.height;
  // khung ngắm hiển thị video kiểu object-fit: cover
  const sc = Math.max(g.W / sw0, g.H / sh0);
  const ox = (g.W - sw0 * sc) / 2;
  const oy = (g.H - sh0 * sc) / 2;
  let gx = g.x;
  if (mirrored) gx = g.W - g.x - g.w; // ảnh hiển thị đã lật
  const sx = (gx - ox) / sc, sy = (g.y - oy) / sc, sw = g.w / sc, sh = g.h / sc;
  const k = maxSide ? Math.min(1, maxSide / Math.max(sw, sh)) : 1;
  const c = out || document.createElement('canvas');
  c.width = Math.round(sw * k);
  c.height = Math.round(sh * k);
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (mirrored) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
