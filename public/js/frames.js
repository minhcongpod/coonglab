// Trang khung của bạn (/khung): Figma 663:1893 (khung mẫu: tải PSD/SVG, tải khung lên) và 644:3354 (xem khung vừa tải: chụp, chọn file khác, xoá).
import { S, ensureSlots, nSlots } from './state.js';
import { COUNTS, DEFAULT_TPL, resolveTemplate } from './templates.js';
import { myFrames, removeFrame, setFrameCount } from './custom.js';
import { FRAME_FILE, frameUpload } from './frame-row.js';
import { loadSample, renderComposite } from './render.js';
import { definePage, go } from './nav.js';
import { startShoot } from './shoot.js';
import { track } from './firebase.js';
import { canvasDpr } from './fit.js';
import { BACK, app, mico, sheet, toast } from './ui.js';

let fr = { n: 4, id: null, fresh: false }; // fresh: vừa tải lên, "Chọn file khác" sẽ thay luôn khung này
let watch = null; // vẽ lại khi khung xem đổi cỡ
const leave = () => { if (watch) watch.disconnect(); watch = null; };

// Mở trang; id: khung của khách cần xem, bỏ trống thì mở khung mẫu 4 ảnh
export function openFrame(id = null) {
  fr = { n: id ? resolveTemplate(id).slots.length : 4, id, fresh: false };
  go('frames');
}

function render() {
  const mine = fr.id && myFrames().find((t) => t.id === fr.id);
  const n = mine ? mine.slots.length : fr.n;
  app.innerHTML = `
  <div class="screen fr">
    <div class="fr-top"><button class="cbtn clear" data-a="back" aria-label="Về trang chủ">${BACK}</button><b>Khung của bạn</b><button class="cbtn" data-a="del" aria-label="Xoá khung" ${mine ? '' : 'hidden'}>${mico('trash')}</button></div>
    <div class="fr-tabs">${COUNTS.map((k) => `<button class="hm-tab ${k === n ? 'on' : ''}" data-n="${k}">${k} ảnh</button>`).join('')}</div>
    <div class="fr-main"><div class="fr-box"><canvas></canvas></div></div>
    <div class="fr-act">
      ${mine
    ? `<button class="btn lg" data-a="up">${mico('inbox')}Chọn file khác</button><button class="btn lg y" data-a="use">${mico('camera')}Lên hình thôi!</button>`
    : `<div class="fr-two"><a class="btn lg" href="/khung-mau/coonglab-${n}-anh.psd" download>${mico('download')}Mẫu PSD</a><a class="btn lg" href="/khung-mau/coonglab-${n}-anh.svg" download>${mico('download')}Mẫu SVG</a></div><button class="btn lg y" data-a="up">${mico('inbox')}Tải khung lên</button>`}
    </div>
    ${FRAME_FILE}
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
    renderComposite(cv.getContext('2d'), { tpl: t.id, slots: [], texts: [] }, { scale: cv.width / t.w, empty: '#8e8e8e', sample: !!mine });
  };
  leave();
  watch = new ResizeObserver(draw);
  watch.observe(box);
  draw();
  if (mine) loadSample().then(() => { if (box.isConnected) draw(); }); // khung vừa tải lên thì lồng ảnh mẫu

  q('back').onclick = () => { if (mine) S.tplCat = 'mine'; go('home'); };
  app.querySelectorAll('[data-n]').forEach((b) => (b.onclick = async () => {
    const k = +b.dataset.n;
    if (k === n) return;
    // khung không có ô trong suốt: tab đổi số ảnh; còn lại tab mở khung mẫu tương ứng
    let changed = false;
    if (mine) { try { changed = await setFrameCount(mine.id, k); } catch (e) { /* mở khung mẫu */ } }
    if (changed) ensureSlots(); else fr = { n: k, id: null, fresh: false };
    render();
  }));
  frameUpload(q('up'), app.querySelector('.fr input'), () => n, async (id) => {
    if (fr.fresh) await removeFrame(fr.id).catch(() => {});
    S.tpl = id;
    S.tplCat = 'mine';
    ensureSlots();
    fr = { n: nSlots(), id, fresh: true };
    track('frame_upload', { slots: nSlots() });
    render();
  });
  if (!mine) return;
  q('use').onclick = () => { S.tpl = mine.id; startShoot(); };
  q('del').onclick = async () => {
    const v = await sheet('<div class="fr-ask"><b>Xoá khung này khỏi máy?</b><div class="fr-n"><button class="btn" data-v="">Giữ lại</button><button class="btn y" data-v="1">Xoá</button></div></div>');
    if (!v) return;
    try { await removeFrame(mine.id); } catch (e) { toast('Chưa xoá được, thử lại nhé'); return; }
    if (S.tpl === mine.id) { S.tpl = DEFAULT_TPL; ensureSlots(); }
    fr = { n: COUNTS.includes(n) ? n : 4, id: null, fresh: false };
    render();
  };
}

definePage('frames', { render, leave });
