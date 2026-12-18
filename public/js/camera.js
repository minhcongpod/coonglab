// Camera trong app: khung ngắm theo ô của template, đổi camera trước/sau, flash, lật gương selfie.
import { S, go, tplNow, toast, getCamSlot, camTarget, firstEmpty, pickPhotos, makePhoto, newSlot, hasPhotos } from './main.js';
import { TEMPLATES } from './templates.js';

const app = document.getElementById('app');
const ic = (id) => `<svg class="ic"><use href="#i-${id}"/></svg>`;
const QUICK = ['polaroid', 'strip3', 'strip4', 'film', 'signature', 'single'];

let stream = null;
let facing = 'user';
let mirror = true;
let flash = false;
let snap = null; // canvas ảnh vừa chụp

// Làm đẹp trực tiếp (beauty.js + beauty-panel.js). Mặc định bật Mịn da 30%
const BEAUTY_KEY = 'coonglab.beauty.v2';
let beauty = null;
let beautyLib = null;
function beautySaved() {
  try {
    const raw = localStorage.getItem(BEAUTY_KEY);
    if (raw === null) return true; // chưa chỉnh bao giờ: bật mặc định (Mịn da 30%)
    const p = JSON.parse(raw);
    return !!p && Object.values(p).some((v) => typeof v === 'number' && Math.abs(v) > 0.005);
  } catch (e) { return false; }
}
function loadBeautyLib() {
  if (!beautyLib) {
    beautyLib = import('./beauty.js').then(() => import('./beauty-panel.js'));
    beautyLib.catch(() => { beautyLib = null; });
  }
  return beautyLib;
}

export function closeCamera() {
  if (beauty) beauty.stop();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  snap = null;
}

async function startStream(video, errBox) {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    errBox.hidden = false;
    errBox.querySelector('p').textContent = 'Trình duyệt này không mở được camera. Bạn có thể tải ảnh có sẵn lên.';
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
      ? 'Bạn chưa cho phép dùng camera. Bật quyền Camera cho trình duyệt rồi thử lại, hoặc tải ảnh lên.'
      : 'Không mở được camera trên máy này. Bạn có thể tải ảnh có sẵn lên.';
  }
}

function slotAspect() {
  const t = tplNow();
  const r = t.slots[getCamSlot()] || t.slots[0];
  return r.w / r.h;
}

export function openCamera() {
  const t = tplNow();
  const n = t.slots.length;
  const idx = getCamSlot();
  const tname = TEMPLATES.find((x) => x.id === S.tpl).name;
  app.innerHTML = `
  <div class="screen cam">
    <div class="topbar">
      <button class="ib clear" data-a="close">${ic('x')}</button>
      <div class="ttl mid">${tname}<small>${n > 1 ? `Ảnh ${idx + 1}/${n}` : t.size}</small></div>
      <button class="ib clear ${flash ? 'on' : ''}" data-a="flash" aria-label="Flash">${ic(flash ? 'flash' : 'flashoff')}</button>
      <button class="ib clear ${mirror ? 'on' : ''}" data-a="mirror" aria-label="Lật gương">${ic('mirror')}</button>
      <button class="ib clear" data-a="beauty" aria-label="Làm đẹp">${ic('beauty')}</button>
    </div>
    <div class="vf-wrap"><div class="vf">
      <video playsinline muted autoplay></video>
      <canvas class="snap" hidden></canvas>
      <div class="ghost"></div>
      <div class="hint">Căn khoảnh khắc vào khung</div>
      <div class="err" hidden><p></p><button class="btn y sm" data-a="upload2">${ic('image')} Tải ảnh lên</button></div>
    </div></div>
    <div id="camctl">
      <div class="tabs">${QUICK.map((id) => `<button class="chip ${S.tpl === id ? 'on' : ''}" data-tpl="${id}">${TEMPLATES.find((x) => x.id === id).name.replace('Photostrip ', 'Strip ').replace(' trắng', '')}</button>`).join('')}</div>
      <div class="shutter-row">
        <button class="galbtn" data-a="upload">${ic('image')}</button>
        <button class="shutter" data-a="shoot" aria-label="Chụp"><span></span></button>
        <button class="ib" data-a="switch" aria-label="Đổi camera">${ic('switch')}</button>
      </div>
    </div>
    <div id="revctl" hidden>
      <div class="review-bar"><button class="btn" data-a="retake">Chụp lại</button><button class="btn y" data-a="use">Dùng ảnh</button></div>
    </div>
    <div class="flashfx"></div>
  </div>`;
  const vf = app.querySelector('.vf');
  const wrap = app.querySelector('.vf-wrap');
  const video = vf.querySelector('video');
  const snapCv = vf.querySelector('canvas.snap');
  const errBox = vf.querySelector('.err');
  const fit = () => {
    const a = slotAspect();
    const W = wrap.clientWidth - 32;
    const H = wrap.clientHeight - 16;
    let w = W;
    let h = w / a;
    if (h > H) { h = H; w = h * a; }
    vf.style.width = w + 'px';
    vf.style.height = h + 'px';
  };
  fit();
  const applyMirror = () => {
    const tf = facing === 'user' && mirror ? 'scaleX(-1)' : 'none';
    video.style.transform = tf;
    if (beauty) beauty.canvas.style.transform = tf;
  };

  // --- Làm đẹp ---
  const screenEl = app.querySelector('.screen.cam');
  let panel = null;
  const beautyOn = () => !!beauty && beauty.isActive();
  const syncBeauty = () => {
    const on = beautyOn();
    vf.classList.toggle('bty-on', on);
    app.querySelector('[data-a=beauty]').classList.toggle('on', on || (panel && panel.isOpen()));
    if (!beauty) return;
    if (on) {
      beauty.start();
      if (!beauty.ready && beauty.needsFace()) {
        beauty.init().catch(() => {
          if (panel) panel.setStatus('Không tải được bộ làm đẹp. Kiểm tra mạng rồi mở lại camera.');
          toast('Không tải được bộ làm đẹp');
        });
      }
    } else beauty.stop();
  };
  const setupBeauty = async () => {
    await loadBeautyLib();
    const CB = window.CoongBeauty;
    if (!CB.isSupported()) { toast('Máy này chưa hỗ trợ làm đẹp'); return false; }
    if (S.view !== 'camera' || !vf.isConnected) return false;
    if (!beauty) {
      beauty = new CB(video);
    }
    beauty.stop();
    beauty.video = video;
    beauty._lastVideoTime = -1;
    beauty.opts.onStatus = (st) => {
      if (!panel) return;
      panel.setStatus(st === 'loading' ? 'Đang tải bộ nhận diện khuôn mặt…' : st === 'error' ? 'Không tải được bộ làm đẹp. Kiểm tra mạng rồi mở lại camera.' : '');
    };
    beauty.canvas.classList.add('beauty');
    vf.insertBefore(beauty.canvas, snapCv);
    panel = window.CoongBeautyPanel.mount(screenEl, beauty, { onChange: syncBeauty, onClose: syncBeauty });
    if (beauty.ready) panel.setStatus('');
    applyMirror();
    syncBeauty();
    return true;
  };
  if (beautySaved()) setupBeauty().catch(() => {});
  applyMirror();
  startStream(video, errBox).then(applyMirror);

  const q = (s) => app.querySelector(`[data-a=${s}]`);
  q('close').onclick = () => go(hasPhotos() ? 'editor' : 'home');
  q('upload').onclick = () => pickPhotos(getCamSlot());
  q('upload2').onclick = () => pickPhotos(getCamSlot());
  q('mirror').onclick = () => {
    mirror = !mirror;
    q('mirror').classList.toggle('on', mirror);
    applyMirror();
    toast(mirror ? 'Bật lật gương: chữ trên ảnh selfie không bị ngược' : 'Tắt lật gương');
  };
  q('flash').onclick = async () => {
    flash = !flash;
    const b = q('flash');
    b.classList.toggle('on', flash);
    b.innerHTML = ic(flash ? 'flash' : 'flashoff');
  };
  q('switch').onclick = () => {
    facing = facing === 'user' ? 'environment' : 'user';
    applyMirror();
    startStream(video, errBox).then(applyMirror);
  };
  app.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => {
    S.tpl = b.dataset.tpl;
    camTarget(Math.max(0, firstEmpty()));
    openCamera();
  }));

  q('beauty').onclick = async () => {
    if (!panel) {
      const b = q('beauty');
      b.classList.add('on');
      const ok = await setupBeauty().catch(() => false);
      if (!ok) { b.classList.remove('on'); toast('Không tải được bộ làm đẹp'); return; }
    }
    panel.toggle();
    syncBeauty();
  };

  q('shoot').onclick = async () => {
    if (!stream || !video.videoWidth) { toast('Camera chưa sẵn sàng'); return; }
    const fx = app.querySelector('.flashfx');
    const track = stream.getVideoTracks()[0];
    let torch = false;
    if (flash) {
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      if (caps.torch) {
        try { await track.applyConstraints({ advanced: [{ torch: true }] }); torch = true; await wait(350); } catch (e) { /* bỏ qua */ }
      }
      if (!torch) { fx.classList.add('on'); await wait(260); }
    }
    let src = video;
    if (beautyOn() && beauty.renderFrame(beauty.opts.captureSide)) src = beauty.canvas;
    snap = grab(src, slotAspect(), facing === 'user' && mirror);
    if (torch) track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
    fx.classList.remove('on');
    if (!flash) { fx.classList.add('on'); requestAnimationFrame(() => fx.classList.remove('on')); }
    snapCv.width = snap.width;
    snapCv.height = snap.height;
    snapCv.getContext('2d').drawImage(snap, 0, 0);
    snapCv.hidden = false;
    video.style.visibility = 'hidden';
    app.querySelector('#camctl').hidden = true;
    app.querySelector('#revctl').hidden = false;
    if (panel) panel.close();
    if (beauty) beauty.stop();
    app.querySelector('.hint').textContent = 'Xem lại';
  };
  q('retake').onclick = () => {
    snap = null;
    snapCv.hidden = true;
    video.style.visibility = '';
    app.querySelector('#camctl').hidden = false;
    app.querySelector('#revctl').hidden = true;
    app.querySelector('.hint').textContent = 'Căn khoảnh khắc vào khung';
    syncBeauty();
  };
  q('use').onclick = () => {
    const i = getCamSlot();
    S.slots[i] = newSlot(makePhoto(snap));
    S.sel = i;
    snap = null;
    const anyEmpty = firstEmpty(i + 1);
    if (anyEmpty >= 0) {
      camTarget(anyEmpty);
      toast(`Xong ảnh ${i + 1}, chụp tiếp ảnh ${anyEmpty + 1}`);
      openCamera();
    } else {
      go('editor');
    }
  };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Cắt khung hình video theo đúng tỉ lệ khung ngắm (object-fit: cover)
function grab(video, aspect, mirrored) {
  const vw = video.videoWidth || video.width;
  const vh = video.videoHeight || video.height;
  let sw = vw;
  let sh = vw / aspect;
  if (sh > vh) { sh = vh; sw = vh * aspect; }
  const sx = (vw - sw) / 2;
  const sy = (vh - sh) / 2;
  const c = document.createElement('canvas');
  c.width = Math.round(sw);
  c.height = Math.round(sh);
  const ctx = c.getContext('2d');
  if (mirrored) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
