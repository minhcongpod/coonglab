// Màn chụp ảnh (Figma 727:1273). Thanh trên: về, flash, đổi camera, hẹn giờ, Xuất; giữa: khung thật, camera nằm trong ô đang chụp
// (camera-board.js); dưới: thanh trượt + thẻ bộ lọc, rồi kho ảnh, nút chụp, đổi khung. Đủ ảnh thì thu ra cả khung, ẩn bộ lọc.
import { MAX_SHOTS, S, camTarget, dropSet, dropShot, emptyCount, ensureSlots, fillFrame, firstEmpty, getCamSlot, hasPhotos, putPhoto, shotsFull, tplNow } from './state.js';
import { definePage, go, toHome } from './nav.js';
import { adoptCamera, alive, cameras, currentCamera, external, facing, mirrored, opening, parkStream, pickCamera, setLens, setMirror, setTorch, startStream, stopCamera, torchLost, torchable, wideMin } from './camera-stream.js';
import { cameraBoard } from './camera-board.js';
import { beautyParams, live } from './live.js';
import { RULER, bindRuler, cardRow } from './adjust.js';
import { clipRecorder } from './recorder.js';
import { dropClip } from './clip-job.js';
import { dropDraft, saveDraft } from './draft.js';
import { framePicker } from './frame-row.js';
import { grab, grabFrame } from './view.js';
import { watchV } from './hand.js';
import { makePhoto } from './photo.js';
import { mini } from './previews.js';
import { askLeave, leaveSet } from './leave.js';
import { shotTray } from './tray.js';
import { lineIn, popIn } from './fx.js';
import { pinchValue } from './zoom.js';
import { isIOS, isWide, STANDALONE } from './fit.js';
import { BACK, LOGO_BTN, app, mico, sheet, toast } from './ui.js';
import { PANEL, TAB_BTN, dock } from './dock.js';
import { freeCanvas, sleep } from './util.js';

const ZOOM_MAX = 3; // phóng nữa thì ảnh in ra bị vỡ
const TIMERS = [[5, 'timer5'], [0, 'timerOff']]; // giây, icon; bấm thì đi theo thứ tự này
// Các icon của một nút nằm chồng sẵn lên nhau, đổi trạng thái là hiện ngay và nảy nhẹ. Không dựng lại icon nên không bị chớp
const swapIcons = (names, at) => `<span class="cx-swap">${names.map((n, i) => mico(n, isWide() ? 28 : 24).replace('class="mico"', `class="mico${i === at ? ' now' : ''}"`)).join('')}</span>`;
const showIcon = (btn, at) => btn.querySelectorAll('.mico').forEach((el, i) => el.classList.toggle('now', i === at));
const REST_MS = 20000; // không ai chạm: giảm nhịp vẽ
const DONE_MS = 800; // vừa đủ ảnh: bỏ qua cú bấm liền tay, không thì tấm cuối bị thay
const COARSE = matchMedia('(pointer:coarse)').matches;

// lựa chọn giữ lại giữa các lần mở màn chụp
let flash = false;
let timer = 5; // 0 | 5 giây
let curKey = 'smooth'; // bộ lọc đang chọn
// giơ chữ V để chụp: mỗi lần mở app, MacBook luôn bật sẵn, điện thoại luôn tắt sẵn (lần đầu bật phải tải thêm 8 MB). POD, 26/12/2026
let vPick = null;
// Tắt hẹn giờ thì chữ V cũng tắt; bật lại hẹn giờ thì chữ V về như trước đó
const vOn = () => timer > 0 && (vPick === null ? isWide() : vPick === '1');

let cleanup = null; // dọn màn chụp đang mở
let goHome = null;
function close() {
  if (cleanup) cleanup();
  cleanup = null;
}
function leave(next) {
  close();
  live.leave();
  if (next === 'export') stopCamera(); else parkStream();
}

const REDO = 'Chưa ưng? Chạm từng ô để chụp lại'; // chỉ hiện khi đã đủ ảnh và khung có từ 2 ảnh (Figma 734:4070, 862:1237)
const page = () => `
  <div class="screen camx">
    ${PANEL}
    <div class="cx-top">
      <div class="cx-logo">${LOGO_BTN}</div>
      <button class="cbtn clear" data-a="back" aria-label="Về trang chủ">${BACK}</button>
      <div class="cx-acts">
        <button class="cx-cb ${isWide() ? 'on' : ''}" data-a="switch" aria-label="Đổi camera trước/sau">${swapIcons(['camSwitch', 'webcam', 'camExt'], isWide() ? 1 : 0)}</button>
        <button class="cx-cb" data-a="flash" aria-label="Flash">${swapIcons(['boltSlash', 'bolt'], +flash)}</button>
        <button class="cx-cb" data-a="v">${swapIcons(['chuvOff', 'chuv'], +vOn())}</button>
        <button class="cx-cb" data-a="timer">${swapIcons(TIMERS.map((x) => x[1]), TIMERS.findIndex((x) => x[0] === timer))}</button>
      </div>
      <button class="cx-export" data-a="export">Xuất</button>
    </div>
    <div class="cx-main">
      <div class="cx-board">
        <div class="cx-vf wait">
          <video playsinline muted autoplay></video>
          <div class="cx-blink"></div>
          <div class="cx-count" hidden></div>
          <div class="err" hidden>${mico('cameraSlash', 32)}<p></p><button class="cx-pick" data-a="allow"></button></div>
        </div>
        <canvas class="cx-art" aria-hidden="true"></canvas>
        <i class="cx-ring"></i>
      </div>
      <i class="cx-shade"></i>
      <p class="cx-again">${REDO}</p>
      <div class="cx-v">${mico('chuv', 28)}<span></span></div>
    </div>
    <div class="cx-big"><img alt=""><div></div><p class="cx-again">${REDO}</p></div>
    <div class="cx-tools">
      ${RULER}
      <div class="cx-adjrow"></div>
    </div>
    <div class="cx-pickf"></div>
    <div class="cx-khow">
      <div class="cx-kh"><b></b><button data-a="delall">Xoá tất cả</button></div>
      <div class="cx-kho"></div>
      <div class="cx-kn"><button class="btn y" data-a="khok" aria-label="Xong">${mico('check', 22)}<span class="kx">Xong</span><span class="kn"></span></button><button class="btn cx-del" data-a="del">${mico('xoa', 22)}Xoá</button></div>
    </div>
    <div class="cx-row2">
      <div class="cx-side"><button class="cx-left none" data-a="kho" aria-label="Kho ảnh"><span></span></button></div>
      <button class="cx-shutter" data-a="shoot" aria-label="Chụp"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="38" pathLength="1"/></svg><i></i></button>
      <div class="cx-side end"><button class="cx-frm" data-a="frame" aria-label="Đổi khung"><img alt=""></button></div>
    </div>
    ${TAB_BTN}
    <div class="flashfx"></div>
  </div>`;

// Trang web không tự mở được phần Cài đặt của máy, nên chỉ đường cho đúng loại máy
function permissionHelp() {
  const steps = isIOS && STANDALONE ? ['Vuốt đóng hẳn app Coong Lab', 'Mở lại từ màn hình chính', 'Bấm Cho phép khi được hỏi quyền camera']
    : isIOS ? ['Bấm nút bên cạnh địa chỉ trang web', 'Chọn Cài đặt trang web', 'Camera: chọn Cho phép, rồi tải lại trang']
      : ['Bấm biểu tượng bên trái địa chỉ trang web', 'Mở phần Quyền', 'Camera: chọn Cho phép, rồi tải lại trang'];
  return sheet(`<div class="fr-ask"><b>Bật quyền camera</b><ol class="cx-help">${steps.map((x) => `<li>${x}</li>`).join('')}</ol><div class="fr-n"><button class="btn" data-v="">Đóng</button><button class="btn y" data-v="reload">Tải lại trang</button></div></div>`);
}

function render() {
  close();
  ensureSlots();
  let t = tplNow();
  let idx = Math.max(0, Math.min(getCamSlot(), t.slots.length - 1)); // ô đang chụp
  let whole = getCamSlot() < 0; // đang thu ra xem cả khung
  const off = new AbortController(); // gỡ mọi listener gắn ngoài trang khi rời đi

  app.innerHTML = page();
  const q = (s) => app.querySelector(`[data-a=${s}]`);
  const camx = app.querySelector('.camx'), main = app.querySelector('.cx-main');
  const vf = app.querySelector('.cx-vf'), video = vf.querySelector('video'), errBox = vf.querySelector('.err');
  const countEl = vf.querySelector('.cx-count'), flashFx = app.querySelector('.flashfx'), shutter = q('shoot');
  const open = () => video.isConnected; // còn đang ở màn chụp này

  // ----- khung ngắm -----
  // hai ngón phóng camera; ảnh và clip lấy đúng phần đang thấy (view.js). Dưới 1 là góc rộng, do ống kính của máy làm
  let zoom = 1;
  const crop = () => Math.max(1, zoom);
  const viewSize = () => ({ W: vf.clientWidth, H: vf.clientHeight, zoom: crop() });
  const flip = mirrored; // selfie luôn lật gương; camera ngoài thì tuỳ khách chọn

  // ----- khung và các ô ảnh -----
  const aim = (i) => { idx = i; whole = false; camTarget(i); };
  // chạm vào một ô: đưa camera vào ô đó, chờ khách bấm chụp hoặc giơ chữ V mới chụp (POD, 26/12/2026)
  const pick = (i) => {
    if (running || shooting) return;
    if (inKho()) { idx = i; sel = shotAt(i); drawKho(); return; }
    if (!emptyCount() && (performance.now() - doneAt < DONE_MS || kho9())) return;
    if (i !== idx || whole) { aim(i); drawBoard(); }
  };
  // kho đã đủ ảnh thì mở kho và nhắc xoá bớt
  const kho9 = () => { if (!shotsFull()) return false; openKho(); toast(`Kho đã đủ ${MAX_SHOTS} ảnh, xoá bớt để chụp tiếp`); return true; };
  const khow = app.querySelector('.cx-khow');
  const board = cameraBoard(main, {
    pick,
    view: () => side.view(),
    floor: () => (getComputedStyle(khow).position === 'absolute' ? khow.offsetTop - main.offsetTop : Infinity), // xoay ngang, MacBook: kho nằm cột khác, không chạm khung
    // chạm vào phần khung ngoài các ô: thu ra xem cả bộ, chạm lần nữa thì quay về ô đang chụp. Đủ ảnh thì chỉ thu ra
    toggle() { if (running || shooting || inKho() || !hasPhotos()) return; if (!emptyCount()) { if (!whole) seeAll(); return; } whole = !whole; drawBoard(); },
  });
  // ----- bảng điều khiển thu gọn được, ở MacBook và điện thoại xoay ngang -----
  const side = dock(camx, {
    signal: off.signal,
    busy: () => camx.matches('.khom, .pickf'),
    picking: () => camx.classList.contains('pickf'),
    closeBusy() { if (inKho()) closeKho(); else q('frame').onclick(); },
    onMove() { board.refit(); drawCurrentFrame(); placeBig(); },
  });
  // ----- kho ảnh -----
  // Mở kho: khung thu nhỏ, ô đang chọn có viền vàng. Chạm ô rồi chạm ảnh để đặt ảnh vào ô.
  const khoName = app.querySelector('.cx-kh b');
  const inKho = () => camx.classList.contains('khom');
  const shotAt = (i) => (S.slots[i] && S.slots[i].photo ? S.slots[i] : null);
  let sel = null, undo = null; // ảnh đang chọn; lần đặt gần nhất { at, old, shot }
  const tray = shotTray(app.querySelector('.cx-kho'), q('kho'), (shot) => {
    if (shotAt(idx) !== shot) {
      undo = { at: idx, old: shotAt(idx), shot };
      S.slots[idx] = shot;
      const e = firstEmpty(idx + 1);
      if (e >= 0) idx = e; // còn ô trống thì chuyển sang ô đó để chọn tiếp
    }
    sel = shot;
    drawKho();
    saveDraft();
  });
  const drawKho = () => { tray.draw(sel); q('delhet').onclick = clearAll; khoName.textContent = `Kho ảnh ${S.shots.length}/${MAX_SHOTS}`; q('khok').querySelector('.kn').textContent = `${S.shots.length}/${MAX_SHOTS}`; q('del').disabled = !sel; drawBoard(); };
  // nút Xuất mờ tới khi đủ ảnh, bấm vào thì nói còn thiếu mấy ô. Đang mở kho hoặc chọn khung thì mờ và khoá hẳn (POD, 26/12/2026)
  const drawExport = () => { const b = q('export'), lock = inKho() || picking(), n = lock || emptyCount() > 0; b.classList.toggle('mo', n); b.setAttribute('aria-disabled', n); b.disabled = lock; };
  const drawFull = () => { drawExport(); shutter.classList.toggle('full', shotsFull()); shutter.setAttribute('aria-label', shotsFull() ? 'Kho đã đủ ảnh, mở kho để xoá bớt' : 'Chụp'); };
  function openKho() {
    if (running || shooting || inKho() || !S.shots.length) return;
    if (picking()) q('frame').click();
    camx.classList.add('khom');
    whole = true; undo = null; sel = shotAt(idx);
    drawKho();
    if (shotsFull()) { const row = app.querySelector('.cx-kho'); row.scrollLeft = row.scrollWidth; } // kho đầy: cho thấy ngay ảnh mới nhất và ô Xoá hết (Figma 901:2317)
    lineIn(app.querySelectorAll('.cx-kho button'), 'x', 0);
  }
  // at: về chụp ô đó; không có thì về ô còn trống, đủ ảnh thì xem cả khung
  function closeKho(at = firstEmpty()) {
    camx.classList.remove('khom');
    if (at >= 0) aim(at); else { whole = true; camTarget(-1); }
    drawBoard();
  }
  let fullLater = 0; // chờ mở kho khi vừa chụp đầy
  let later = 0; // vừa chụp xong: để yên một nhịp cho khách thấy, rồi mới trượt sang ô kế tiếp
  const drawBoard = () => {
    clearTimeout(later);
    later = 0;
    side.sync();
    const was = camx.classList.contains('whole');
    camx.classList.toggle('du', whole && !emptyCount()); // hiện dòng nhắc chụp lại
    camx.classList.toggle('mot', t.slots.length === 1); // khung 1 ảnh: không cần dòng nhắc
    camx.classList.toggle('whole', whole); // ẩn bộ lọc, nhường chỗ cho cả khung
    board.draw(t, idx, whole);
    drawExport();
    drawCurrentFrame();
    if (whole) live.pause(); else syncBeauty();
    if (was && !whole && !picking() && !isWide()) lineIn(tools.querySelectorAll('.cx-adj'), 'x', 0);
  };

  // ----- bộ lọc: thẻ và thanh trượt -----
  const tools = app.querySelector('.cx-tools'), ruleEl = tools.querySelector('.cx-rule');
  const range = () => beautyParams().find((p) => p.key === curKey);
  const ruler = bindRuler(ruleEl, () => (live.ready ? range() : undefined), (v) => { live.set(curKey, v); applyAdjust(); });
  let cards = null;
  // Bộ làm đẹp tải xong mới biết có những thẻ nào
  const buildCards = () => {
    cards = cardRow(tools.querySelector('.cx-adjrow'), [...beautyParams(), { key: 'reset', label: 'Reset' }], (k) => {
      ruler.stop();
      if (k === 'reset') {
        if (!live.ready) return;
        live.reset();
        applyAdjust();
        return;
      }
      curKey = k;
      cards.reveal(k);
      drawAdjust();
    }, true);
  };
  const drawAdjust = () => {
    cards.mark(curKey, (k) => !!live.get(k), live.get);
    const on = live.ready && !!range();
    ruleEl.classList.toggle('off', !on);
    if (on) ruler.paint(live.get(curKey));
  };
  const syncBeauty = () => { vf.classList.toggle('bty-on', live.active()); if (whole) live.pause(); else live.sync(); };
  const applyAdjust = () => { syncBeauty(); drawAdjust(); };
  const mirror = () => {
    const tf = `scale(${flip() ? -crop() : crop()},${crop()})`;
    video.style.transform = tf;
    if (live.canvas) live.canvas.style.transform = tf;
  };
  pinchValue(main, {
    min: wideMin, max: ZOOM_MAX, on: () => !whole && !shooting && alive(), get: () => zoom,
    set(v) {
      if (Math.min(1, v) !== Math.min(1, zoom)) setLens(Math.min(1, v));
      zoom = v;
      mirror();
    },
    start() { showOrig(false); touched = performance.now(); live.rest(false); },
  });
  // giữ trên khung ngắm để xem ảnh gốc (giống iPhone)
  const showOrig = (on) => vf.classList.toggle('orig', on);
  vf.addEventListener('pointerdown', (e) => { if (!e.target.closest('.err')) showOrig(true); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => vf.addEventListener(ev, () => showOrig(false)));
  vf.addEventListener('contextmenu', (e) => e.preventDefault());

  // ----- chọn lại khung ngay trên màn chụp (Figma 668:6663, 682:1751) -----
  const panel = app.querySelector('.cx-pickf'), picking = () => camx.classList.contains('pickf');
  const frames = framePicker(panel, useFrame);
  panel.insertAdjacentHTML('beforeend', '<button class="btn y cx-apply" data-a="framok">Áp dụng</button>'); // chọn khung nào là đổi ngay, nút này đóng bảng
  q('framok').onclick = () => q('frame').onclick();
  q('kho').onclick = openKho;
  q('khok').onclick = () => closeKho();
  // xoá cả kho rồi chụp lại từ ô 1 (Figma 901:2189, 901:2771)
  const clearAll = async () => {
    if (await sheet(`<div class="fr-ask xl"><b>Xoá hết ${S.shots.length} ảnh?</b><p>Ảnh và clip sẽ mất hẳn, không lấy lại được.</p><div class="fr-n"><button class="btn" data-v="">Giữ lại</button><button class="btn red" data-v="1">Xoá hết</button></div></div>`, true) !== '1' || !open()) return;
    dropSet(); dropClip(); dropDraft();
    undo = null; sel = null;
    tray.stack(); drawFull(); closeKho(0);
  };
  q('delall').onclick = clearAll;
  q('del').onclick = async () => {
    const shot = sel;
    if (!shot || await sheet('<div class="fr-ask"><b>Xoá ảnh này?</b><p>Ảnh đã xoá không lấy lại được</p><div class="fr-n"><button class="btn" data-v="">Giữ lại</button><button class="btn red" data-v="1">Xoá</button></div></div>', true) !== '1' || !open()) return;
    const back = undo && undo.shot === shot && S.shots.includes(undo.old) ? undo : null; // ảnh vừa đặt nhầm để xoá: ô đó lấy lại ảnh trước
    dropShot(shot);
    if (back) { S.slots[back.at] = back.old; idx = back.at; }
    undo = null; sel = shotAt(idx);
    if (hasPhotos()) saveDraft(); else dropDraft();
    tray.stack(); drawFull();
    if (S.shots.length) drawKho(); else closeKho();
  };
  // khung to ở bảng trái (MacBook): mỗi ô ảnh là một nút, bấm để chụp lại ô đó. Đổi khung thì bấm hình khung nhỏ cạnh nút chụp
  const bigImg = app.querySelector('.cx-big img'), bigCells = bigImg.nextElementSibling;
  const drawBig = () => {
    bigCells.innerHTML = t.slots.map((r, i) => `<button data-cell="${i}" aria-label="${shotAt(i) ? 'Chụp lại' : 'Chụp'} ảnh ${i + 1}" style="left:${r.x / t.w * 100}%;top:${r.y / t.h * 100}%;width:${r.w / t.w * 100}%;height:${r.h / t.h * 100}%"></button>`).join('');
  };
  bigCells.onclick = (e) => { const b = e.target.closest('[data-cell]'); if (b) pick(+b.dataset.cell); };
  const placeBig = () => { bigCells.style.cssText = `left:${bigImg.offsetLeft}px;top:${bigImg.offsetTop}px;width:${bigImg.offsetWidth}px;height:${bigImg.offsetHeight}px`; };
  bigImg.onload = placeBig;
  // hình khung đang dùng ở bên phải nút chụp: ảnh đã chụp nằm trong ô, ô đang chụp màu vàng, ô còn trống màu đen
  const drawCurrentFrame = () => {
    const im = q('frame').querySelector('img'), now = t;
    const set = () => {
      if (now !== t || !open()) return;
      im.src = mini(now.id, 240, { empty: '#000', mark: whole ? -1 : idx });
      im.style.cssText = now.w > now.h ? 'width:55px' : 'height:55px';
      if (isWide()) { bigImg.src = mini(now.id, 800, { empty: '#000', mark: whole ? -1 : idx }); drawBig(); } // màn lớn: khung xem to ở bảng bên trái
    };
    if (now.loadSmall) now.loadSmall().then(set, set); else set();
  };
  function useFrame(id) {
    const from = t.slots.length;
    S.tpl = id;
    t = tplNow();
    fillFrame(from); // ảnh đang ở ô nào vẫn ở ô đó, ô trống lấy ảnh còn dư trong kho
    const n = t.slots.length;
    const e = firstEmpty();
    aim(e >= 0 ? e : Math.min(idx, n - 1));
    if (e < 0) { whole = true; camTarget(-1); }
    frames.follow(); drawBoard();
    if (hasPhotos()) saveDraft();
  }
  q('frame').onclick = () => {
    if (!picking() && (running || shooting)) return; // mở bảng là mất nút chụp, đang đếm thì không dừng được nữa
    camx.classList.toggle('pickf');
    side.sync();
    drawExport();
    if (picking()) frames.open(); else drawAdjust();
    board.refit(); // bảng đã đủ chiều cao mới tính lại chỗ cho khung
    if (picking()) { popIn(panel.querySelectorAll('.cx-ftabs'), 0); lineIn(panel.querySelectorAll('.xp-fr'), 'x', 0); } else { popIn(tools.querySelectorAll('.cx-rule'), 0); lineIn(tools.querySelectorAll('.cx-adj'), 'x', 0); }
  };

  // Đang mở kho hoặc chọn khung: chạm chỗ trống là đóng, như bấm Xong, Áp dụng. Ở kho thì chạm vào khung vẫn là chọn ô (POD, 27/12/2026)
  camx.addEventListener('click', (e) => {
    const kho = inKho(), t = e.target;
    if (!kho && !picking()) return;
    if (t.closest('button, input, .cx-khow, .cx-pickf, .cx-panel') || (kho && t.closest('.cx-board'))) return;
    if (document.documentElement.classList.contains('land') && !t.closest('.cx-main')) return; // xoay ngang, MacBook: chỗ trống trong bảng bên trái không tính
    e.stopPropagation();
    if (kho) closeKho(); else q('frame').onclick();
  }, true);

  // ----- camera -----
  // Vài khung đầu sau khi mở, iPhone hay trả hình nằm ngang rồi mới xoay dọc: hình bị phóng to một thoáng.
  // Nên che hình (.wait) tới khi cỡ hình đứng yên và đúng chiều màn hình, chờ tối đa 1 giây.
  let settling = 0;
  const settle = async () => {
    const run = ++settling, t0 = performance.now();
    let size = '', since = t0;
    while (open() && run === settling) {
      const now = performance.now(), w = video.videoWidth, h = video.videoHeight;
      if (`${w}x${h}` !== size) { size = `${w}x${h}`; since = now; }
      const right = !COARSE || external() || w === h || (h > w) === (innerHeight > innerWidth);
      if (w && ((video.readyState >= 2 && right && now - since >= 200) || now - t0 > 1000)) break;
      await sleep(30);
    }
    if (run === settling) vf.classList.remove('wait');
  };
  // Mở camera (đang chạy sẵn thì chỉ gắn lại vào khung ngắm). Trả về true nếu có hình
  const connect = async (side, again) => {
    const got = await startStream(video, side, again);
    if (got === 'gone') return false;
    errBox.hidden = got === 'ok';
    if (got !== 'ok') {
      errBox.querySelector('p').textContent = got === 'denied' ? 'Vui lòng cấp quyền camera trong trình duyệt và thử lại.' : 'Không mở được camera trên máy này. Kiểm tra camera rồi thử lại.';
      q('allow').textContent = got === 'denied' ? 'Cấp quyền' : 'Thử lại';
      return false;
    }
    onVideo();
    // lần đầu cấp quyền, mở xong mới đọc được tên camera: có camera ngoài thì chuyển sang
    if (isWide() && !again && open() && await adoptCamera() && open()) return connect(undefined, true);
    return open();
  };
  const onVideo = () => {
    if (zoom < wideMin()) zoom = 1;
    setLens(Math.min(1, zoom));
    if (!open()) return;
    mirror();
    drawSwitch();
    if (vf.classList.contains('wait')) settle();
    drawFlash();
  };
  // MacBook: nút hiện đúng loại camera đang dùng, webcam của máy hay máy ảnh cắm ngoài, luôn vàng vì đang dùng. Điện thoại: icon đổi trước / sau
  const drawSwitch = () => {
    const b = q('switch'), ext = isWide() && !!(currentCamera() || {}).ext;
    showIcon(b, !isWide() ? 0 : ext ? 2 : 1);
    b.classList.toggle('on', isWide());
    b.setAttribute('aria-label', isWide() ? 'Chọn camera' : 'Đổi camera trước/sau');
  };
  const useCamera = async (c) => {
    pickCamera(c);
    vf.classList.add('wait');
    zoom = 1;
    if (!await connect(undefined, true) && open()) toast('Không mở được camera này');
  };
  // Màn lớn có nhiều camera: hiện danh sách để chọn. Điện thoại, iPad không cắm gì: đổi trước / sau như cũ
  async function cameraList() {
    const list = await cameras(), now = currentCamera() || {};
    if (!list.length || (COARSE && !list.some((c) => c.ext))) return false;
    const on = (c) => (now.id ? c.id === now.id : c.label === now.label), esc = (x) => x.replace(/[<&"]/g, (m) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[m]);
    const v = await sheet(`<div class="cx-cams"><b>Camera</b>${list.map((c, i) => `<button class="${on(c) ? 'on' : ''}" data-v="${i}">${mico(c.ext ? 'camExt' : 'webcam')}<span class="nm">${esc(c.label)}</span>${on(c) ? mico('check') : ''}</button>`).join('')}<button class="flip" data-v="flip"><span>Lật gương</span><i class="${mirrored() ? 'on' : ''}"></i></button></div>`, true);
    if (v === 'flip') { pickCamera(list.find(on) || list[0]); setMirror(!mirrored()); mirror(); } else if (v && !on(list[v])) await useCamera(list[v]);
    return true;
  }
  // cắm thêm hoặc rút camera ngoài
  if (isWide() && navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    let known = null, wait = 0;
    cameras().then((l) => { known = l; });
    navigator.mediaDevices.addEventListener('devicechange', () => {
      clearTimeout(wait);
      wait = setTimeout(async () => {
        const list = await cameras(), fresh = known && list.find((c) => c.ext && !known.some((k) => k.id === c.id));
        known = list;
        if (!open() || opening) return;
        if (fresh && !running && !shooting) { await useCamera(fresh); toast(`Đang dùng ${fresh.label}`); } else if (!alive()) { vf.classList.add('wait'); await connect(undefined, true); toast('Camera vừa bị rút, đã về camera của máy'); }
      }, 500);
    }, { signal: off.signal });
  }
  q('switch').onclick = async () => {
    if (opening) return;
    if (isWide() && await cameraList()) return;
    // chỉ đổi khi camera kia đã mở xong; máy chỉ có một camera thì giữ nguyên, không lật hình
    vf.classList.add('wait');
    if (await connect(facing === 'user' ? 'environment' : 'user')) { zoom = 1; mirror(); } else onVideo();
  };
  q('allow').onclick = async () => {
    const denied = q('allow').textContent === 'Cấp quyền';
    if (await connect()) return;
    if (denied && open() && await permissionHelp() === 'reload') location.reload();
  };
  // quay lại app sau khi khoá máy / mở app khác: hình có thể đã đứng
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stopRun(); torchLost(); if (redo() && !shooting) seeAll(); } else connect(); }, { signal: off.signal });

  // ----- flash, hẹn giờ -----
  // Bật flash: chỉ lóe lúc chụp. Camera sau dùng đèn máy, camera trước dùng màn hình trắng.
  const drawFlash = async () => {
    const b = q('flash');
    showIcon(b, +flash);
    b.setAttribute('aria-pressed', flash);
    if (facing === 'environment' && !torchable()) await sleep(600); // Android báo khả năng đèn chậm hơn hình một chút
    b.classList.toggle('off', facing === 'environment' && alive() && !torchable()); // máy không có đèn
  };
  q('flash').onclick = () => { flash = !flash; drawFlash(); };
  const timerAt = () => TIMERS.findIndex((x) => x[0] === timer);
  const drawTimer = () => {
    const b = q('timer');
    showIcon(b, timerAt());
    b.classList.toggle('on', timer > 0);
    b.setAttribute('aria-label', timer ? `Hẹn giờ ${timer} giây` : 'Hẹn giờ đang tắt');
  };
  q('timer').onclick = () => { timer = TIMERS[(timerAt() + 1) % TIMERS.length][0]; drawTimer(); drawV(); };

  // ----- chụp -----
  // Tắt hẹn giờ = chụp thủ công (bấm là chụp 1 ảnh).
  // 5s = chụp tự động: bấm 1 lần, cứ 5s chụp 1 ảnh cho đến khi kín các ô; bấm lần nữa để dừng.
  let running = false, turn = 0; // turn: mỗi lượt đếm một số, bấm dừng là lượt đó hết hiệu lực ngay
  const stopRun = () => { running = false; turn++; shutter.classList.remove('run'); countEl.hidden = true; };
  const startRun = () => { running = true; shutter.classList.add('run'); return ++turn; };
  const redo = () => !emptyCount() && !whole; // đang chụp lại một ô của bộ đã đủ ảnh
  const seeAll = () => { whole = true; camTarget(-1); drawBoard(); };
  async function countDown(sec) {
    const me = turn;
    countEl.hidden = false;
    for (let s = sec; s > 0 && me === turn; s--) {
      countEl.textContent = s;
      countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
      await sleep(1000);
    }
    if (me === turn) countEl.hidden = true;
  }
  // bàn phím, nút bấm từ xa Bluetooth: phím cách hoặc Enter là chụp. Đang đi bằng phím Tab thì để phím bấm nút đang chọn
  let tabbing = false;
  addEventListener('pointerdown', () => { tabbing = false; }, { signal: off.signal });
  addEventListener('keydown', (e) => {
    if (e.key === 'Tab') tabbing = true;
    if ((e.key !== ' ' && e.key !== 'Enter') || tabbing || app.querySelector('.scrim, .busy')) return;
    e.preventDefault();
    if (!e.repeat) (inKho() ? q('khok') : picking() ? q('framok') : shutter).click(); // kho và bảng khung: như bấm nút vàng
  }, { signal: off.signal });
  shutter.onclick = async () => {
    if (running) { stopRun(); if (redo()) seeAll(); return; }
    if (performance.now() - doneAt < DONE_MS) { doneAt = performance.now(); return; }
    if (kho9()) return;
    if (!emptyCount()) { if (inKho()) closeKho(-1); if (timer || !backToCell()) again(idx); return; } // tắt hẹn giờ mà đang xem cả khung: mở camera ra trước, bấm lần nữa mới chụp
    if (inKho()) { closeKho(idx); return; }
    if (backToCell()) return;
    if (!video.srcObject || !video.videoWidth) return;
    if (!timer) { await capture(); return; }
    await runAll(timer);
  };
  // chụp tự động: cứ sec giây chụp 1 ảnh cho đến khi kín các ô
  async function runAll(sec) {
    const me = startRun();
    while (me === turn) {
      await countDown(sec);
      if (me !== turn || !open() || !await capture()) break;
    }
    if (me === turn) stopRun();
  }
  // Đủ ảnh rồi, bấm chụp hoặc giơ chữ V: chụp lại ô i, đang bật hẹn giờ thì đếm trước. Dừng giữa chừng thì giữ ảnh cũ
  async function again(i) {
    if (running || shooting || performance.now() - doneAt < DONE_MS || kho9()) return;
    const me = startRun();
    aim(i); drawBoard();
    if (timer) await countDown(timer);
    if (me !== turn || !open()) return;
    if (video.srcObject && video.videoWidth) await capture();
    if (me === turn) stopRun();
    if (open() && !whole) seeAll(); // chụp không được: về lại cả khung, ảnh cũ còn nguyên
  }
  // đang xem cả khung: về ô gần nhất cho khách thấy sẽ thay ảnh nào, bấm lần nữa mới chụp
  const backToCell = () => { if (!whole) return false; aim(idx); drawBoard(); return true; };
  let doneAt = -1e9; // lúc chụp xong tấm cuối
  let shooting = null; // đang chờ flash thì bấm thêm không chụp chồng
  const capture = () => shooting || (shooting = takeShot().catch((e) => {
    // không bao giờ im lặng: báo lỗi để khách bấm lại
    console.error('[chụp]', e);
    setTorch(false);
    flashFx.classList.remove('on');
    toast('Chụp chưa được, bấm lại nhé');
    return false;
  }).finally(() => { shooting = null; }));
  // Chụp vào ô đang chọn; trả về true nếu còn ô trống và kho còn chỗ
  async function takeShot() {
    if (flash && facing === 'environment') {
      await setTorch(true);
      await sleep(700); // đèn sáng hẳn và camera cân lại sáng
    } else if (flash) { flashFx.classList.add('on'); await sleep(500); } // chờ camera bắt sáng theo màn hình trắng
    if (!open()) { setTorch(false); return false; }
    if (later) drawBoard(); // chụp liền tay: đưa khung ngắm về đúng ô trước
    if (!alive()) { // máy đã ngắt camera (khoá máy, chuyển app): mở lại rồi báo
      setTorch(false);
      flashFx.classList.remove('on');
      if (await connect()) toast('Camera vừa bị ngắt, bấm chụp lại nhé');
      return false;
    }
    // giữ lại đúng khung hình lúc bấm: ảnh gốc, ảnh đã lọc và khuôn mặt đều lấy từ đây
    const at = idx, timed = running && timer > 0, shotAt = performance.now(), size = viewSize(), side = flip(), frame = grabFrame(video);
    setTorch(false);
    flashFx.classList.remove('on');
    // khung ngắm tối lại một nhịp = đã chụp
    const blink = vf.querySelector('.cx-blink');
    blink.classList.remove('on'); void blink.offsetWidth; blink.classList.add('on');
    const slot = putPhoto(at, await takePhoto(frame, size, side)); // có ảnh là ghi vào ô ngay, trước mọi việc khác
    freeCanvas(frame);
    drawFull();
    if (open()) tray.fly(slot, vf, camx);
    if (timed) try { recorder.take(slot, shotAt); } catch (e) { console.warn('[chụp] clip', e); }
    saveDraft();
    if (!open()) return false;
    const next = firstEmpty(at + 1);
    if (next >= 0) aim(next); else { whole = true; camTarget(-1); doneAt = performance.now(); }
    if (picking()) frames.draw();
    drawCurrentFrame();
    board.fill(); // vẽ sẵn ảnh vừa chụp vào ô, lúc trượt máy chỉ còn việc trượt
    later = setTimeout(drawBoard, 280);
    // tấm vừa rồi làm kho đầy: chờ khung thu lại, ảnh bay vào kho xong thì mở kho cho khách chọn (POD, 27/12/2026)
    if (shotsFull()) { clearTimeout(fullLater); fullLater = setTimeout(() => { if (open() && shotsFull() && !running && !shooting && !inKho() && !picking() && !app.querySelector('.scrim, .busy')) openKho(); }, 1300); }
    return next >= 0 && !shotsFull();
  }
  // Làm đẹp lỗi thì vẫn lấy ảnh gốc của camera, không để mất tấm ảnh
  async function takePhoto(frame, size, side) {
    let pretty = null;
    try { const cv = await live.shoot(frame); if (cv) pretty = grab(cv, size, side); } catch (e) { console.warn('[chụp] làm đẹp', e); }
    return makePhoto(pretty || grab(frame, size, side));
  }

  // ----- clip hậu trường: chỉ ghi lúc đang đếm 5 giây, chụp tay thì không có clip (POD, 26/12/2026). Chạm vào màn hình là hết nghỉ -----
  let touched = performance.now();
  camx.addEventListener('pointerdown', () => { touched = performance.now(); live.rest(false); }, true);
  const recorder = clipRecorder({
    video, flip, view: viewSize,
    source: () => (live.active() && live.canvas.width > 300 ? live.canvas : video),
    idle() {
      if (whole) return true;
      const busy = running || shooting, quiet = performance.now() - touched;
      live.rest(!busy && quiet > REST_MS);
      return !running;
    },
  });

  // ----- giơ chữ V (hand.js; POD, 26/12/2026) -----
  // Còn ô trống: giơ một lần là chụp cả lượt tới khi kín khung. Đủ ảnh rồi: mỗi lần giơ chụp thêm 1 ảnh, lần lượt từ ô 1, tới khi kho đầy; ảnh cũ vẫn ở trong kho
  const vHint = app.querySelector('.cx-v');
  const waitV = () => open() && !document.hidden && !running && !shooting && !later && (!whole || !emptyCount()) && !inKho() && !picking() && alive() && !shotsFull() && !app.querySelector('.scrim, .busy');
  let stopV = () => {};
  const drawV = () => {
    const b = q('v'), on = vOn();
    showIcon(b, +on);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', 'Giơ chữ V để chụp');
    stopV();
    camx.classList.toggle('chuv', on);
    if (whole) board.refit(); // đủ ảnh: chừa chỗ cho dòng nhắc chữ V
    vHint.className = 'cx-v';
    vHint.style.setProperty('--p', 0);
    if (!on) { stopV = () => {}; return; }
    let ready = false;
    const say = (x) => { const el = vHint.lastElementChild; if (el.textContent !== x) el.textContent = x; };
    say('Đang mở nhận chữ V');
    vHint.classList.add('co');
    stopV = watchV(video, {
      view: viewSize,
      on() { const ok = waitV(); if (ready && ok) say(whole ? 'Giơ chữ V để chụp thêm' : 'Giơ chữ V để chụp'); vHint.classList.toggle('nghi', !ok); return ok; },
      ready() { ready = true; },
      hold(k) { vHint.classList.toggle('giu', k > 0); vHint.style.setProperty('--p', k); if (k) { touched = performance.now(); live.rest(false); } },
      fire() { vHint.classList.add('nghi'); if (emptyCount()) runAll(timer); else again(whole ? S.shots.length % t.slots.length : idx); },
      fail() { const asked = vPick === '1'; vPick = '0'; drawV(); if (asked) toast('Chưa mở được nhận chữ V, kiểm tra mạng rồi bật lại nhé'); },
    });
  };
  q('v').onclick = () => { vPick = vOn() ? '0' : '1'; if (vPick === '1' && !timer) { timer = TIMERS[0][0]; drawTimer(); } drawV(); };

  // ----- rời màn chụp -----
  q('export').onclick = async () => {
    if (shooting) await shooting; // tấm đang chụp dở cũng tính
    if (!open()) return;
    const n = emptyCount();
    if (n) { toast(n === t.slots.length ? 'Chụp ảnh trước đã nhé' : `Còn ${n} ô trống. Chụp thêm hoặc đổi khung ít ô hơn`); return; }
    go('export');
  };
  // về trang chủ: đã có ảnh thì hỏi lại vì cả bộ sẽ mất; chưa có ảnh nào thì về luôn
  let leaving = false;
  q('back').onclick = () => { if (inKho()) closeKho(); else toHome(); };
  goHome = async () => {
    if (leaving) return;
    leaving = true;
    stopRun();
    if (shooting) await shooting; // tấm đang chụp dở cũng tính
    if (!hasPhotos()) { live.keepNext(); go('home'); return; }
    if (await askLeave()) await leaveSet();
    leaving = false;
  };

  // ----- mở trang -----
  const watch = new ResizeObserver(() => { side.sync(); board.resize(); placeBig(); });
  cleanup = () => {
    stopRun();
    clearTimeout(later); clearTimeout(fullLater);
    board.free();
    off.abort();
    watch.disconnect();
    recorder.stop();
    stopV();
    video.srcObject = null;
  };
  buildCards(); drawAdjust(); drawTimer(); drawV(); tray.stack(); drawFull(); drawBoard(); mirror();
  watch.observe(main); watch.observe(bigImg.parentNode);
  connect();
  const first = t.slots[0];
  recorder.start(S.shots.map((x) => x.clip).find((c) => c && c.chunks), first.w / first.h);
  live.attach(video, (cv) => vf.insertBefore(cv, vf.querySelector('.cx-blink'))).then((ok) => {
    if (!ok) { if (open()) tools.classList.add('none'); return; } // máy không chạy được bộ lọc
    mirror(); syncBeauty();
    if (!tools.querySelector('[data-k=smooth]')) { buildCards(); lineIn(tools.querySelectorAll('.cx-adj'), 'x', 0); }
    drawAdjust();
  }).catch(() => {});
}

definePage('camera', { render, leave, stays: hasPhotos, home: () => goHome() });
