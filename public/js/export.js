// Trang Xuất (Figma 796:4893, POD rút gọn 26/12/2026): xem to một thứ, dải chọn gồm ảnh ghép, clip hậu trường, từng ảnh lẻ, và nút lưu.
// Chọn clip thì có thêm thanh cắt ở trên dải chọn. Khung, bộ lọc chỉ chọn ở màn chụp; không có thêm chữ.
import { S, camTarget, emptyCount, firstEmpty, hasPhotos, tplNow } from './state.js';
import { definePage, go } from './nav.js';
import { exportBlob, renderComposite } from './render.js';
import { packed, photoThumb, withFull } from './photo.js';
import { outroParts, sheetMini } from './previews.js';
import { canEncode, collectClips, playPreview } from './clip.js';
import { clipFor, clipOut, clipStale } from './clip-job.js';
import { TRIM, trimBar } from './trim-bar.js';
import { saveDraft } from './draft.js';
import { saveFile } from './save.js';
import { clearPrint, printFile } from './print.js';
import { askLeave, leaveSet } from './leave.js';
import { PRINT_QR, SHARE, publish, qrText } from './share.js';
import { qrMatrix } from './qr.js';
import { closeQr, openQr } from './qr-pop.js';
import { canvasDpr, isWide } from './fit.js';
import { track } from './firebase.js';
import { BACK, LOGO_BTN, app, donePop, hideBusy, mico, sayBusy, sheet, showBusy, stripFade, stripHtml, toast } from './ui.js';
import { freeCanvas, sleep } from './util.js';
import { pinchZoom } from './zoom.js';

const SHARP = 2400; // px, cạnh dài nhất của hình xem trước khi phóng to
const CUT = 56; // thanh cắt clip 40 và khoảng cách 16 phía trên nó

let cleanup = null; // dọn trang đang mở
let goHome = null;
function leave() {
  if (cleanup) cleanup();
  cleanup = null;
}

// ----- các phần không phụ thuộc trang đang mở -----
// Những thứ xem và lưu được: ảnh ghép, clip, mọi ảnh trong kho
function listItems(shots, clips) {
  const items = [{ kind: 'sheet', label: 'Ảnh ghép' }];
  if (clips.length && canEncode(clips)) items.push({ kind: 'clip', label: 'Clip hậu trường' });
  shots.forEach((s, i) => items.push({ kind: 'one', i, label: `Ảnh ${i + 1}` }));
  return items;
}
const stamp = () => Date.now().toString(36);

function render() {
  leave();
  if (!hasPhotos()) { go('home'); return; }
  clipStale(); // khung hoặc ảnh có thể đã đổi từ lần mở trước
  const t = tplNow();
  const shots = S.shots.slice(); // cả những ảnh không nằm trong khung
  const used = () => [...new Set(S.slots.filter((s) => s && s.photo))]; // ảnh đang ở trong khung
  // Clip: hậu trường của mọi ảnh chụp hẹn giờ trong kho, theo thứ tự chụp. Không có tấm nào thì không có clip
  const clips = collectClips(shots), clipNow = () => clipFor(clips, shots.length);
  const clipSlot = Math.max(0, shots.findIndex((s) => s.clip && s.clip === clips[0]));
  const clipRatio = clips[0] && clips[0].w ? clips[0].w / clips[0].h : t.slots[0].w / t.slots[0].h;
  const items = listItems(shots, clips), hasClip = items.some((it) => it.kind === 'clip');
  let cur = items[0]; // thứ đang xem
  let player = null; // bộ phát của clip đang xem

  const thumbOf = (it) => (it.kind === 'sheet' ? sheetMini() : photoThumb(shots[it.kind === 'clip' ? clipSlot : it.i].photo));
  app.innerHTML = `
  <div class="screen xp">
    <div class="xp-top"><button class="cbtn clear" data-a="back" aria-label="Quay lại">${BACK}</button>${LOGO_BTN}${SHARE ? `<button class="cbtn clear xp-share" data-a="qr" aria-label="Mã QR lấy ảnh">${mico('qr')}</button>` : ''}</div>
    <div class="xp-main">
      <div class="xp-view"><canvas></canvas></div>
      ${stripHtml(items, (it) => it.kind === 'one', (it, k) => `<button class="xp-it k-${it.kind}" data-k="${k}" aria-label="${it.label}"><img src="${thumbOf(it)}" alt="">${it.kind === 'clip' ? `<i>${mico('play', 12)}</i>` : ''}</button>`)}
    </div>
    <div class="xp-act">${hasClip ? TRIM : ''}<div class="xp-go"><button class="btn lg xp-print" data-a="print">${mico('print')}In</button><button class="btn lg y" data-a="save">${mico('inboxDown')}<span></span></button></div></div>
  </div>`;
  const q = (s) => app.querySelector(`[data-a=${s}]`);
  const scr = app.querySelector('.xp'), view = app.querySelector('.xp-view'), main = app.querySelector('.xp-main');
  const thumbs = [...app.querySelectorAll('.xp-it')];
  stripFade(app);

  // ----- xem trước thứ đang chọn -----
  // cỡ thật của thứ đang xem
  const area = () => (cur.kind === 'one' ? shots[cur.i].photo : t);
  const ratioOf = (it) => {
    if (it.kind === 'sheet') return t.w / t.h;
    if (it.kind === 'clip') return clipRatio;
    return shots[it.i].photo.w / shots[it.i].photo.h;
  };
  const paint = (quality = 'preview') => {
    const cv = view.firstElementChild, ctx = cv.getContext('2d');
    if (cur.kind === 'sheet') { renderComposite(ctx, S, { scale: cv.width / t.w, quality }); return; }
    const p = shots[cur.i].photo;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage((quality === 'full' && p.hd.cv) || p.preview, 0, 0, cv.width, cv.height);
  };
  // Phóng to để xem: ảnh ghép và ảnh lẻ; clip thì không
  const zoom = pinchZoom(view, {
    els: () => [...view.children],
    box() { const c = view.firstElementChild; return { x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }; },
    on: () => cur.kind !== 'clip',
    // thả tay thì vẽ lại cho nét
    done(k) {
      const cv = view.firstElementChild, a = area();
      if (cur.kind === 'clip' || k === 1) return;
      const w = Math.round(Math.min(cv.offsetWidth * canvasDpr() * k, a.w, SHARP * Math.min(1, a.w / a.h)));
      if (w <= cv.width * 1.1) return;
      const of = cur;
      withFull((of.kind === 'one' ? [shots[of.i]] : used()).map((s) => s.photo), () => {
        if (!cv.isConnected || cur !== of) return; // khách đã xem thứ khác
        cv.width = w; cv.height = Math.round(w * a.h / a.w);
        paint('full');
      }).catch(() => {});
    },
  });
  let fitted = ''; // cỡ chỗ xem của lần đo gần nhất
  const fit = () => {
    const cv = view.firstElementChild;
    fitted = `${main.clientWidth}x${main.clientHeight}`;
    zoom.reset();
    // xoay ngang: dải chọn nằm dọc bên cạnh hình
    const side = getComputedStyle(main).flexDirection === 'row';
    const W = main.clientWidth - 32, R = main.clientHeight - (side ? 32 : main.querySelector('.xp-strip').offsetHeight);
    if (!cv || W <= 0 || R <= 0) return;
    const clip = cur.kind === 'clip', H = side ? R : R - (clip ? CUT + 24 : 16), h = Math.min(H, W / ratioOf(cur)), w = h * ratioOf(cur);
    view.style.height = side ? h + 'px' : R + 'px';
    // điện thoại: mọi thứ nằm giữa khoảng phía trên thanh cắt nên đổi qua lại không nhảy; hình cao quá thì lấn xuống chỗ thanh cắt (Figma 734:4723)
    view.style.paddingTop = side ? '' : Math.max(clip ? 8 : 16, (R - CUT - h) / 2) + 'px';
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    if (cur.kind === 'clip') return; // playPreview tự vẽ
    const dpr = canvasDpr();
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    paint();
  };
  const refit = () => { if (fitted !== `${main.clientWidth}x${main.clientHeight}`) fit(); };
  const clearView = () => {
    if (player) player.stop();
    player = null;
    view.querySelectorAll('canvas').forEach(freeCanvas);
  };
  const select = (it) => {
    closeQr(); // MacBook: chọn tấm khác trong lúc mã đang che hình lớn
    cur = it;
    zoom.reset();
    clearView();
    view.innerHTML = `<canvas class="k-${it.kind}"></canvas>`;
    thumbs.forEach((b, k) => {
      const on = items[k] === it;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (on) { const st = b.parentNode, l = b.offsetLeft - st.offsetLeft; if (l < st.scrollLeft + 32 || l + b.offsetWidth > st.scrollLeft + st.clientWidth) st.scrollLeft = l - 40; /* chừa lớp mờ */ }
    });
    q('save').lastElementChild.textContent = it.kind === 'clip' ? 'Lưu clip' : 'Lưu ảnh';
    q('print').disabled = it.kind === 'clip';
    if (it.kind === 'sheet') view.querySelector('canvas').onclick = openSlotAt;
    scr.classList.toggle('k-clip', it.kind === 'clip'); // clip: hiện thanh cắt
    fit();
    if (it.kind === 'clip') { trim.wait(); player = playPreview(view, clipNow(), outroParts, trim); }
  };
  const trim = hasClip && trimBar(app.querySelector('.cut'), { job: clipNow, player: () => player, changed: () => track('export_trim') });
  // chạm vào một ô của ảnh ghép để xem ảnh lẻ đó
  function openSlotAt(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * t.w, y = (e.clientY - r.top) / r.height * t.h;
    const i = t.slots.findIndex((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
    const one = items.find((k) => k.kind === 'one' && shots[k.i] === S.slots[i]);
    if (one) select(one); else if (i >= 0) { camTarget(i); go('camera'); } // ô còn trống: đi chụp thêm
  }

  // ----- link xem ảnh 24 giờ: bấm nút QR mới tải lên -----
  // Chỉ đưa lên ảnh ghép, clip và ảnh lẻ đang nằm trong khung, không đưa cả kho (POD, 28/12/2026)
  const inFrame = () => S.slots.slice(0, t.slots.length);
  const shareItems = () => items.filter((it) => it.kind !== 'one' || inFrame().includes(shots[it.i]));
  const shareKey = () => JSON.stringify([S.tpl, inFrame().map((s) => s && s.photo && s.photo.id), hasClip && [shots.map((s) => s.photo.id), clipNow().range]]); // clip lấy từ cả kho
  const qrOf = (id) => ({ id, m: qrMatrix(qrText(id)) });
  function upload(key, qr) {
    return publish(key, (id) => shareItems().map((it) => ({
      k: it.kind,
      key: it.kind === 'one' ? `${shots[it.i].photo.id}` : '',
      blob: async () => (it.kind === 'sheet' ? exportBlob({ ...S, qr: qr ? qrOf(id) : null }) : it.kind === 'one' ? packed(shots[it.i].photo) : (await clipOut(clipNow())).blob),
    })));
  }
  let sharing = Promise.resolve();
  function share() {
    if (!SHARE || !PRINT_QR || !isWide() || emptyCount()) { S.qr = null; return; } // khung còn ô trống thì chưa có gì để chia sẻ
    const key = shareKey();
    S.qr = null;
    sharing = upload(key, true).ready.then((id) => {
      if (!view.isConnected || key !== shareKey()) return;
      S.qr = qrOf(id);
      if (cur.kind === 'sheet') paint();
    }).catch(() => {});
  }
  if (SHARE) q('qr').onclick = async () => {
    if (app.querySelector('.qrp')) { closeQr(); return; } // MacBook: bấm lần nữa thì đóng
    if (await askEmpty('lấy mã QR')) return;
    track('export_qr');
    openQr(() => upload(shareKey(), PRINT_QR && isWide()));
  };

  // khung có hình: tải bản đủ cỡ rồi vẽ lại cho nét
  if (t.load && t.art() !== 2) t.load().then(() => { if (view.isConnected && cur.kind === 'sheet') paint(); }).catch(() => {});

  // ----- nút trên và dải chọn -----
  thumbs.forEach((b, k) => { b.onclick = () => select(items[k]); });
  // quay lại màn chụp để chụp lại, đổi khung
  q('back').onclick = () => {
    const at = cur.kind === 'one' ? S.slots.indexOf(shots[cur.i]) : -1; // đang xem ảnh lẻ có trong khung: về đúng ô đó
    camTarget(at >= 0 && at < t.slots.length ? at : firstEmpty());
    go('camera');
  };

  // ----- lưu thứ đang chọn -----
  const clipFile = async () => {
    const job = clipNow();
    showBusy('Đang tạo clip…');
    const timer = setInterval(() => sayBusy(`Đang tạo clip… ${Math.round(job.p * 100)}%`), 200);
    try {
      const m = await clipOut(job);
      return new File([m.blob], `CoongLab-hautruong-${stamp()}.${m.ext}`, { type: m.type });
    } finally { clearInterval(timer); hideBusy(); }
  };
  const photoFile = async (it) => {
    showBusy('Đang xuất ảnh…');
    try {
      if (it.kind === 'sheet') await Promise.race([sharing, sleep(3000)]); // chờ mã QR
      const [blob, name] = it.kind === 'sheet' ? [await exportBlob(S), t.id] : [await packed(shots[it.i].photo), `anh${it.i + 1}`];
      return new File([blob], `CoongLab-${name}-${stamp()}.jpg`, { type: 'image/jpeg' });
    } finally { hideBusy(); }
  };
  // khung còn ô trống thì mời chụp thêm; true: chưa làm tiếp được
  async function askEmpty(act) {
    const left = emptyCount();
    if (!left) return false;
    const v = await sheet(`<div class="fr-ask"><b>Còn ${left} ô trống</b><p>Chụp thêm cho đủ thì mới ${act} được.</p><div class="fr-n"><button class="btn" data-v="">Để sau</button><button class="btn y" data-v="shoot">Chụp thêm</button></div></div>`, true);
    if (v === 'shoot') { camTarget(firstEmpty()); go('camera'); }
    return true;
  }
  q('save').onclick = async () => {
    const it = cur, clip = it.kind === 'clip';
    if (it.kind === 'sheet' && await askEmpty('lưu')) return;
    try {
      if (!await saveFile(await (clip ? clipFile() : photoFile(it)))) return;
      donePop(clip ? 'Đã lưu clip' : 'Đã lưu ảnh');
      track(clip ? 'export_clip_save' : 'export_save', { tpl: t.id, kind: it.kind });
    } catch (e) { console.warn('[lưu]', e); toast(clip ? 'Tạo clip lỗi, thử lại nhé' : 'Xuất ảnh lỗi, thử lại nhé'); }
  };

  // MacBook: in tấm đang xem
  q('print').onclick = async () => {
    const it = cur;
    if (it.kind === 'sheet' && await askEmpty('in')) return;
    try {
      await printFile(await photoFile(it));
      track('export_print', { tpl: t.id, kind: it.kind });
    } catch (e) { console.warn('[in]', e); toast('Chưa in được, thử lại nhé'); }
  };
  // bấm logo: hỏi lại rồi về trang chủ
  goHome = async () => {
    if (!await askLeave()) return;
    await leaveSet();
  };

  // ----- mở trang -----
  const watch = new ResizeObserver(refit);
  watch.observe(main);
  cleanup = () => {
    watch.disconnect();
    closeQr();
    clearView();
    clearPrint();
  };
  select(cur);
  saveDraft();
  share();
  if (hasClip) setTimeout(() => { if (view.isConnected) clipNow(); }, 600);
}

definePage('export', { render, leave, home: () => goHome() });
