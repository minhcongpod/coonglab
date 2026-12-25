// Trang Xuất (Figma 662:1520, 682:1481): xem to một thứ, dải chọn gồm ảnh ghép, clip hậu trường, từng ảnh lẻ;
// bên dưới là đổi khung, chữ, bộ lọc và lưu.
import { S, camTarget, emptyCount, fillFrame, firstEmpty, hasPhotos, tplNow } from './state.js';
import { definePage, go } from './nav.js';
import { allTexts, drawText, ensureFonts, exportBlob, renderComposite } from './render.js';
import { askText, boxOf, place, wordLayer, wrap } from './words.js';
import { TEXT_PANEL, textPanel } from './export-text.js';
import { filterPanel, filterSession } from './filter.js';
import { framePicker } from './frame-row.js';
import { photoThumb, withFull } from './photo.js';
import { sheetCanvas, sheetMini } from './previews.js';
import { canEncode, collectClips, playPreview } from './clip.js';
import { clipFor, clipStale } from './clip-job.js';
import { saveDraft } from './draft.js';
import { photoBlob, saveFile } from './save.js';
import { clearPrint, printFile } from './print.js';
import { askLeave, leaveSet } from './leave.js';
import { SHARE, publish, qrText } from './share.js';
import { qrMatrix } from './qr.js';
import { SHARE_BTN, copyLink, sendLink } from './shared.js';
import { canvasDpr, isWide } from './fit.js';
import { slideSheet } from './fx.js';
import { track } from './firebase.js';
import { BACK, LOGO_BTN, app, donePop, hideBusy, mico, sayBusy, sheet, showBusy, stripFade, stripHtml, toast } from './ui.js';
import { freeCanvas, newCanvas, onFrame, sleep } from './util.js';
import { pinchZoom } from './zoom.js';

const SHARP = 2400; // px, cạnh dài nhất của hình xem trước khi phóng to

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
// Ảnh nhỏ của một ảnh lẻ, kèm chữ riêng của ảnh đó
function slotThumb({ photo, texts }) {
  if (!texts || !texts.length) return photoThumb(photo);
  const { width: w, height: h } = photo.thumb, c = newCanvas(w, h), x = c.getContext('2d');
  x.drawImage(photo.thumb, 0, 0);
  texts.forEach((t) => drawText(x, t, { w, h }));
  const url = c.toDataURL('image/jpeg', 0.8);
  freeCanvas(c);
  return url;
}
// Vùng b (px) của ảnh sáng hay tối, để chọn màu chữ
function isLight(cv, b) {
  try {
    const d = cv.getContext('2d').getImageData(Math.max(0, b.x), Math.max(0, b.y), Math.max(1, b.w), Math.max(1, b.h)).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 64) { sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; }
    return sum / n > 140;
  } catch (e) { return true; }
}
const copy = (a) => a.map((x) => ({ ...x }));
const stamp = () => Date.now().toString(36);

function render() {
  leave();
  if (!hasPhotos()) { go('home'); return; }
  clipStale(); // khung hoặc ảnh có thể đã đổi từ lần mở trước
  let t = tplNow();
  const shots = S.shots.slice(); // cả những ảnh không nằm trong khung
  const used = () => [...new Set(S.slots.filter((s) => s && s.photo))]; // ảnh đang ở trong khung
  // Clip: hậu trường của mọi ảnh trong kho theo thứ tự chụp. Tấm mới nhất đang nằm trong khung xếp cuối, vì từ tấm đó máy quay lùi ra thành bản in
  const clipList = () => {
    const now = S.slots.slice(0, tplNow().slots.length), list = S.shots.filter((s) => collectClips([s]).length);
    const last = list.filter((s) => now.includes(s)).pop();
    return collectClips(last ? [...list.filter((s) => s !== last), last] : list);
  };
  let clips = clipList();
  const clipSlot = Math.max(0, shots.findIndex((s) => s.clip && s.clip === clips[0]));
  const clipRatio = clips[0] && clips[0].w ? clips[0].w / clips[0].h : t.slots[0].w / t.slots[0].h;
  const items = listItems(shots, clips), hasClip = items.some((it) => it.kind === 'clip');
  let cur = items[0]; // thứ đang xem
  let mode = ''; // '' (xem) | 'frame' (đổi khung) | 'text' (chữ) | 'filter' (bộ lọc)
  let sel = -1, undo = null; // chữ đang chọn; trạng thái trước khi mở bảng
  let filter = null; // phiên chỉnh bộ lọc
  let stopPreview = null;

  const thumbOf = (it) => (it.kind === 'sheet' ? sheetMini() : it.kind === 'clip' ? photoThumb(shots[clipSlot].photo) : slotThumb(shots[it.i]));
  app.innerHTML = `
  <div class="screen xp">
    <div class="xp-top"><button class="cbtn clear" data-a="back" aria-label="Quay lại">${BACK}</button>${LOGO_BTN}${SHARE_BTN}<button class="cbtn y xp-ok" data-a="ok" aria-label="Xong">${mico('check')}</button></div>
    <div class="xp-main">
      <div class="xp-view"><canvas></canvas></div>
      ${stripHtml(items, (it) => it.kind === 'one', (it, k) => `<button class="xp-it k-${it.kind}" data-k="${k}" aria-label="${it.label}"><img src="${thumbOf(it)}" alt="">${it.kind === 'clip' ? `<i>${mico('play', 12)}</i>` : ''}</button>`)}
    </div>
    <div class="xp-act"><button class="rbtn" data-a="frame" aria-label="Đổi khung">${mico('khung')}</button><button class="rbtn" data-a="text" aria-label="Thêm chữ">${mico('text')}</button><button class="rbtn" data-a="filter" aria-label="Bộ lọc">${mico('filter')}</button><button class="rbtn" data-a="link" aria-label="Chép link" hidden>${mico('link')}</button><div class="xp-go"><button class="btn lg xp-print" data-a="print">${mico('print')}In</button><button class="btn lg y" data-a="save">${mico('inboxDown')}<span></span></button></div></div>
    <div class="xp-panel p-frame"></div>
    <div class="xp-panel p-filter"></div>
    <div class="xp-panel p-text">${TEXT_PANEL}</div>
    <button class="btn lg y xp-apply" data-a="apply">Áp dụng</button>
  </div>`;
  const q = (s) => app.querySelector(`[data-a=${s}]`);
  const scr = app.querySelector('.xp'), view = app.querySelector('.xp-view'), main = app.querySelector('.xp-main');
  const thumbs = [...app.querySelectorAll('.xp-it')], strip = app.querySelector('.xp-strip');
  stripFade(app);

  // ----- xem trước thứ đang chọn -----
  // chữ thuộc về ảnh ghép hoặc riêng một ảnh lẻ, tuỳ thứ đang chọn
  const texts = () => (cur.kind === 'one' ? (shots[cur.i].texts = shots[cur.i].texts || []) : S.texts);
  // khung chứa chữ: khung ghép, hoặc chính ảnh lẻ
  const area = () => {
    if (cur.kind !== 'one') return t;
    const { w, h } = shots[cur.i].photo;
    return { w, h, photo: true, slots: [{ x: 0, y: 0, w, h }] };
  };
  const ratioOf = (it) => {
    if (it.kind === 'sheet') return t.w / t.h;
    if (it.kind === 'clip') return clipRatio;
    return shots[it.i].photo.w / shots[it.i].photo.h;
  };
  const base = document.createElement('canvas'); // hình chưa có chữ, để kéo chữ cho mượt
  const paint = () => {
    const cv = view.firstElementChild;
    if (cur.kind === 'clip' || !cv || !base.width) return;
    const a = area(), ctx = cv.getContext('2d'), k = cv.width / a.w;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    texts().forEach((x) => drawText(ctx, x, a));
  };
  const drawBase = (quality = 'preview') => {
    const cv = view.firstElementChild, ctx = base.getContext('2d');
    if (base.width !== cv.width || base.height !== cv.height) { base.width = cv.width; base.height = cv.height; } // cùng cỡ thì khỏi cấp lại bộ nhớ
    if (cur.kind === 'sheet') renderComposite(ctx, { ...S, texts: [] }, { scale: cv.width / t.w, quality });
    else { ctx.imageSmoothingQuality = 'high'; const p = shots[cur.i].photo; ctx.drawImage((quality === 'full' && p.hd.cv) || p.preview, 0, 0, base.width, base.height); }
    paint();
  };
  let words = null; // lớp chạm của chữ
  // Phóng to để xem: ảnh ghép và ảnh lẻ; clip và lúc sửa chữ thì không
  const zoom = pinchZoom(view, {
    els: () => [...view.children],
    box() { const c = view.firstElementChild; return { x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }; },
    on: () => cur.kind !== 'clip' && mode !== 'text',
    // thả tay thì vẽ lại cho nét; đang chỉnh bộ lọc thì thôi để thanh trượt vẫn mượt
    done(k) {
      const cv = view.firstElementChild, a = area();
      if (mode || cur.kind === 'clip' || k === 1) return;
      const w = Math.round(Math.min(cv.offsetWidth * canvasDpr() * k, a.w, SHARP * Math.min(1, a.w / a.h)));
      if (w <= cv.width * 1.1) return;
      const of = cur;
      withFull((of.kind === 'one' ? [shots[of.i]] : used()).map((s) => s.photo), () => {
        if (!cv.isConnected || cur !== of || mode) return; // khách đã xem thứ khác
        cv.width = w; cv.height = Math.round(w * a.h / a.w);
        drawBase('full');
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
    const W = main.clientWidth - 32 - (side && !isWide() ? 52 + 16 : 0), H = main.clientHeight - (side ? 32 : main.querySelector('.xp-strip').offsetHeight + 16);
    if (!cv || W <= 0 || H <= 0) return;
    const hOf = (it) => Math.min(H, W / ratioOf(it));
    // chiều cao theo thứ cao nhất để dải chọn đứng yên khi đổi. Mở bảng khung / chữ / bộ lọc cũng tính y như vậy để ảnh không đổi cỡ
    view.style.height = Math.max(...items.map(hOf)) + 'px';
    const h = hOf(cur), w = h * ratioOf(cur);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    if (cur.kind === 'clip') return; // playPreview tự vẽ
    const dpr = canvasDpr();
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    drawBase();
    const layer = view.querySelector('.tx-layer');
    layer.style.width = w + 'px'; layer.style.height = h + 'px';
    words.draw();
  };
  const refit = () => { if (fitted !== `${main.clientWidth}x${main.clientHeight}`) fit(); };
  const clearView = () => {
    if (stopPreview) stopPreview();
    stopPreview = null;
    view.querySelectorAll('canvas').forEach(freeCanvas);
  };
  const select = (it) => {
    cur = it;
    zoom.reset();
    clearView();
    view.innerHTML = `<canvas class="k-${it.kind}"></canvas>${it.kind !== 'clip' ? '<div class="tx-layer"></div>' : ''}`;
    thumbs.forEach((b, k) => {
      const on = items[k] === it;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (on) { const st = b.parentNode, l = b.offsetLeft - st.offsetLeft; if (l < st.scrollLeft + 32 || l + b.offsetWidth > st.scrollLeft + st.clientWidth) st.scrollLeft = l - 40; /* chừa lớp mờ */ }
    });
    q('save').lastElementChild.textContent = it.kind === 'clip' ? 'Lưu clip' : 'Lưu ảnh';
    q('frame').disabled = it.kind !== 'sheet'; // ảnh lẻ không có khung
    q('text').disabled = q('filter').disabled = q('print').disabled = it.kind === 'clip';
    if (it.kind !== 'clip') {
      words = wordLayer(view.querySelector('.tx-layer'), {
        texts, tpl: area, sel: () => sel, editing: () => mode === 'text',
        icons: { x: mico('times', 14), scale: mico('scale', 18) },
        select: (i) => { sel = i; words.draw(); drawWordPanel(); },
        change: onFrame(() => { if (view.isConnected) { words.move(); paint(); } }),
        edit: editText,
        open: (i) => { sel = i; setMode('text'); },
        remove: removeText,
      });
      view.querySelector('canvas').onclick = openSlotAt;
    }
    fit();
    if (it.kind === 'clip') stopPreview = playPreview(view, clipFor(clips), sheetCanvas);
  };
  // chạm vào một ô của ảnh ghép để xem ảnh lẻ đó
  function openSlotAt(e) {
    if (mode || cur.kind !== 'sheet') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * t.w, y = (e.clientY - r.top) / r.height * t.h;
    const i = t.slots.findIndex((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
    const one = items.find((k) => k.kind === 'one' && shots[k.i] === S.slots[i]);
    if (one) select(one); else if (i >= 0) { camTarget(i); go('camera'); } // ô còn trống: đi chụp thêm
  }

  // ----- mở / đóng bảng khung, chữ, bộ lọc -----
  const snapshot = () => ({ tpl: S.tpl, slots: S.slots.slice(), texts: copy(S.texts), own: shots.map((s) => s.texts && copy(s.texts)) });
  let settle = () => {}; // cho bảng đang trượt dở tới đích ngay
  const panelOf = (m) => app.querySelector(`.p-${m}`);
  // MacBook: tấm đang chọn không nằm khuất sau bảng chỉnh
  const showOn = () => {
    const b = strip.querySelector('.on');
    if (!isWide() || !b || !mode || mode === 'frame') return;
    const room = strip.clientHeight - panelOf(mode).offsetHeight - 32, y = b.offsetTop, h = b.offsetHeight;
    if (y - 8 < strip.scrollTop) strip.scrollTo({ top: y - 8, behavior: 'smooth' });
    else if (y + h > strip.scrollTop + room) strip.scrollTo({ top: y + h - room, behavior: 'smooth' });
  };
  const rethumb = () => thumbs.forEach((b, k) => {
    if (items[k].kind === 'clip') return;
    const im = b.querySelector('img'), url = thumbOf(items[k]);
    if (im.getAttribute('src') !== url) im.src = url;
  });
  const setMode = (m, before = snapshot()) => {
    settle();
    const opened = mode !== m;
    undo = before;
    mode = m;
    if (m === 'frame' && cur.kind !== 'sheet') select(items[0]);
    ['frame', 'text', 'filter'].forEach((k) => scr.classList.toggle(`m-${k}`, m === k));
    scr.classList.add('edit');
    if (m === 'frame') frames.open();
    if (m === 'text') drawWordPanel(true);
    fit();
    // bảng công cụ trượt lên, ảnh phía trên đứng yên
    if (opened) { settle = slideSheet([panelOf(m), q('apply')], panelOf(m).offsetHeight, false); showOn(); }
  };
  const closeFilter = async (keep) => {
    const f = filter;
    filter = null;
    if (!keep || !f.changed()) { f.cancel(); return; }
    scr.inert = true; // đang áp lên ảnh cỡ in: chưa cho bấm gì thêm, lâu mới hiện chữ báo
    const wait = setTimeout(() => showBusy('Đang áp bộ lọc…'), 700);
    try { await f.apply(); } catch (e) { f.cancel(); toast('Áp bộ lọc lỗi, thử lại nhé'); } finally { clearTimeout(wait); hideBusy(); scr.inert = false; }
    track('export_filter', { kind: cur.kind });
  };
  // keep: nút ✓ giữ thay đổi, nút quay lại thì trả về như trước
  const closeMode = async (keep) => {
    if (!mode || scr.classList.contains('bye')) return;
    const changed = keep && undo.tpl !== S.tpl, m = mode;
    // đóng bảng chỉ là trượt xuống, ảnh và dải chọn đứng yên
    const shut = () => { scr.classList.remove('m-frame', 'm-text', 'm-filter', 'edit', 'bye'); settle = () => {}; };
    settle();
    scr.classList.add('bye');
    settle = slideSheet([panelOf(m), q('apply')], panelOf(m).offsetHeight, true, shut);
    if (filter) {
      await closeFilter(keep);
      if (!view.isConnected) return;
    }
    if (keep) {
      saveDraft();
      if (changed) { const c = clipList(); if (c.length) clips = c; } // khung mới có thể kết ở tấm khác
      clipStale();
      if (hasClip) setTimeout(() => { if (view.isConnected && !mode) clipFor(clips); }, 300);
    } else {
      S.tpl = undo.tpl; S.slots = undo.slots; S.texts = undo.texts;
      shots.forEach((x, i) => { x.texts = undo.own[i]; });
      t = tplNow();
    }
    mode = ''; sel = -1; undo = null;
    rethumb();
    fit();
    share();
    const left = emptyCount();
    if (changed && left) toast(`Còn ${left} ô trống, chạm vào ô để chụp thêm`);
  };

  // ----- link xem ảnh 24 giờ: MacBook tạo ngay kèm mã QR trên ảnh ghép, điện thoại chờ khách bấm nút chia sẻ -----
  const shareKey = () => JSON.stringify([S.tpl, S.texts, S.slots.map((s) => shots.indexOf(s)), shots.map((s) => [s.photo.id, s.photo.params, s.photo.auto, s.texts])]);
  const qrOf = (id) => ({ id, m: qrMatrix(qrText(id)) });
  function upload(key, qr) {
    // giữ nguyên bộ ảnh lúc này: khách sửa tiếp trong khi file đang được tạo thì link vẫn đúng với mã
    const twin = (s) => (s ? { ...s, texts: s.texts && copy(s.texts) } : s);
    const st = { tpl: S.tpl, texts: copy(S.texts), slots: S.slots.map(twin), shots: shots.map(twin) };
    return publish(key, (id) => items.map((it) => ({
      k: it.kind,
      key: it.kind === 'one' ? JSON.stringify([st.shots[it.i].photo.id, st.shots[it.i].photo.params, st.shots[it.i].photo.auto, st.shots[it.i].texts]) : '',
      blob: async () => (it.kind === 'sheet' ? exportBlob({ ...st, qr: qr ? qrOf(id) : null }) : it.kind === 'one' ? photoBlob(st.shots[it.i]) : (await clipFor(clips).promise).blob),
    })));
  }
  let sharing = Promise.resolve();
  function share() {
    if (!SHARE || !isWide() || emptyCount()) { S.qr = null; q('link').hidden = true; return; } // khung còn ô trống thì chưa có gì để chia sẻ
    const key = shareKey();
    S.qr = null;
    sharing = upload(key, true).ready.then((id) => {
      if (!view.isConnected || key !== shareKey()) return;
      S.qr = qrOf(id);
      q('link').hidden = false;
      if (cur.kind === 'sheet') drawBase();
    }).catch(() => { if (view.isConnected) q('link').hidden = true; });
  }
  q('link').onclick = () => { if (S.qr) copyLink(S.qr.id); };
  // Chờ mọi file lên hết rồi mới đưa link: khách chuyển sang Zalo là iPhone ngừng tải
  if (SHARE) q('share').onclick = async () => {
    if (mode) await closeMode(true); // MacBook: đang sửa thì áp dụng luôn, chia sẻ đúng hình đang thấy
    if (await askEmpty('chia sẻ')) return;
    let timer = 0;
    try {
      const up = upload(shareKey(), isWide());
      if (up.done < up.total) {
        showBusy('Đang tạo link…');
        timer = setInterval(() => sayBusy(`Đang tạo link… ${up.done}/${up.total}`), 200);
      }
      await up.all;
      clearInterval(timer); hideBusy();
      if (!view.isConnected) return;
      track('export_share');
      await sendLink(up.id);
    } catch (e) {
      clearInterval(timer); hideBusy();
      console.warn('[chia sẻ]', e);
      toast('Chưa tạo được link, thử lại nhé');
    }
  };

  // ----- khung: mọi khung. Ít ô hơn thì ảnh dư vẫn còn ở dải chọn, nhiều ô hơn thì ô thiếu để trống -----
  // khung có hình: tải bản đủ cỡ rồi vẽ lại cho nét
  const sharpen = () => {
    const x = t;
    if (!x.load || x.art() === 2) return; // hình đang xem đã dùng bản đủ cỡ
    x.load().then(() => { if (view.isConnected && t === x && cur.kind === 'sheet') drawBase(); }).catch(() => {});
  };
  const frames = framePicker(app.querySelector('.p-frame'), (id) => {
    const from = t.slots.length;
    S.tpl = id;
    t = tplNow();
    fillFrame(from);
    S.texts.forEach((x, i) => { if (!x.moved) place(x, t, i); });
    frames.follow();
    fit();
    sharpen();
    track('export_frame', { id: t.mine ? 'mine' : id });
  });

  // ----- chữ -----
  const drawWordPanel = textPanel(app.querySelector('.p-text'), { word: () => texts()[sel], area, changed: () => { words.move(); paint(); } });
  function removeText(i) {
    texts().splice(i, 1);
    sel = texts().length - 1;
    if (sel < 0) { closeMode(true); return; }
    words.draw(); paint(); drawWordPanel();
  }
  async function editText(i) {
    const x = texts()[i], v = await askText(app, { ...x, text: x.src || x.text }, mico('check'));
    if (!view.isConnected) return;
    if (!v) { removeText(i); return; }
    x.text = x.src = v;
    await ensureFonts([x]);
    if (!x.moved) place(x, area(), i); else wrap(x, area());
    words.draw(); paint(); drawWordPanel();
  }
  // true: đã thêm một chữ
  async function addText() {
    const last = texts()[texts().length - 1];
    const x = { text: '', font: last ? last.font : 'pac', color: '#ffffff', x: 0.5, y: 0.5, size: 0.1, rot: 0, bg: last ? last.bg : 0 };
    const v = await askText(app, x, mico('check')); // gọi trước mọi việc khác để bật được bàn phím
    if (!v || !view.isConnected) return false;
    const before = snapshot(), a = area(), k = base.width / a.w;
    x.text = x.src = v;
    await ensureFonts([x]);
    place(x, a, texts().length);
    const b = boxOf(x, a);
    x.color = isLight(base, { x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k }) ? '#000000' : '#ffffff';
    texts().push(x);
    sel = texts().length - 1;
    if (mode === 'text') { words.draw(); paint(); drawWordPanel(true); } else setMode('text', before);
    track('export_text');
    return true;
  }
  q('text').onclick = () => { settle(); addText(); };

  // ----- bộ lọc: ảnh lẻ thì chỉnh ảnh đó, ảnh ghép thì chỉnh mọi ảnh -----
  async function openFilter() {
    const again = mode === 'filter'; // đang mở sẵn, chỉ đổi sang tấm khác
    const one = cur.kind === 'one';
    scr.inert = true;
    const wait = setTimeout(() => showBusy('Đang mở bộ lọc…'), again ? 500 : 0);
    try {
      const f = await filterSession(one ? [shots[cur.i]] : used(), one ? 1280 : 720, () => { if (view.isConnected && mode === 'filter') drawBase(); });
      if (!view.isConnected || (mode && !again)) { f.cancel(); return true; }
      filter = f;
      filterPanel(app.querySelector('.p-filter'), f);
      if (!again) setMode('filter');
      return true;
    } catch (e) { toast('Máy này không dùng được bộ lọc'); return false; } finally { clearTimeout(wait); hideBusy(); scr.inert = false; }
  }
  q('filter').onclick = () => { if (filter || mode) return; settle(); openFilter(); };

  // ----- nút trên và dải chọn -----
  q('frame').onclick = () => setMode('frame');
  q('ok').onclick = q('apply').onclick = () => closeMode(true); // Áp dụng ở đáy bảng; điện thoại xoay ngang hết chỗ nên dùng nút ✓ ở trên
  // MacBook: đang chỉnh vẫn chọn được tấm khác trong lưới, bảng chỉnh giữ nguyên và chuyển sang tấm đó
  const swap = async (it) => {
    if (it === cur || scr.classList.contains('bye')) return;
    if (it.kind === 'clip') { await closeMode(true); if (view.isConnected) select(it); return; } // clip không có chữ, bộ lọc
    if (mode === 'text') {
      select(it);
      sel = texts().length - 1;
      words.draw(); showOn();
      if (sel >= 0) drawWordPanel(true); else if (!await addText()) closeMode(true); // tấm chưa có chữ: gõ luôn
      return;
    }
    if (!filter) return;
    await closeFilter(true); // giữ phần đã chỉnh ở tấm trước
    if (!view.isConnected) return;
    rethumb(); clipStale(); saveDraft();
    select(it); showOn();
    if (!await openFilter()) closeMode(true);
  };
  thumbs.forEach((b, k) => { b.onclick = () => (mode ? swap(items[k]) : select(items[k])); });
  // quay lại màn chụp để chụp lại (đang mở bảng thì bỏ thay đổi, đóng bảng)
  q('back').onclick = () => {
    if (mode) { closeMode(false); return; }
    const at = cur.kind === 'one' ? S.slots.indexOf(shots[cur.i]) : -1; // đang xem ảnh lẻ có trong khung: về đúng ô đó
    camTarget(at >= 0 && at < t.slots.length ? at : firstEmpty());
    go('camera');
  };

  // ----- lưu thứ đang chọn -----
  const clipFile = async () => {
    const job = clipFor(clips);
    showBusy('Đang tạo clip…');
    const timer = setInterval(() => sayBusy(`Đang tạo clip… ${Math.round(job.p * 100)}%`), 200);
    try {
      const m = await job.promise;
      return new File([m.blob], `CoongLab-hautruong-${stamp()}.${m.ext}`, { type: m.type });
    } finally { clearInterval(timer); hideBusy(); }
  };
  const photoFile = async (it) => {
    showBusy('Đang xuất ảnh…');
    try {
      if (it.kind === 'sheet') await Promise.race([sharing, sleep(3000)]); // chờ mã QR
      const [blob, name] = it.kind === 'sheet' ? [await exportBlob(S), t.id] : [await photoBlob(shots[it.i]), `anh${it.i + 1}`];
      return new File([blob], `CoongLab-${name}-${stamp()}.jpg`, { type: 'image/jpeg' });
    } finally { hideBusy(); }
  };
  // khung còn ô trống thì hỏi chụp thêm hay đổi khung; true: chưa làm tiếp được
  async function askEmpty(act) {
    const left = emptyCount();
    if (!left) return false;
    const v = await sheet(`<div class="fr-ask"><b>Còn ${left} ô trống</b><p>Chụp thêm cho đủ, hoặc đổi sang khung ít ô hơn thì mới ${act} được.</p><div class="fr-n"><button class="btn" data-v="frame">Đổi khung</button><button class="btn y" data-v="shoot">Chụp thêm</button></div></div>`, true);
    if (v === 'shoot') { camTarget(firstEmpty()); go('camera'); }
    if (v === 'frame') setMode('frame');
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
    if (mode) await closeMode(false);
    await leaveSet();
  };

  // ----- mở trang -----
  const watch = new ResizeObserver(refit);
  watch.observe(main);
  cleanup = () => {
    watch.disconnect();
    if (filter) { filter.cancel(); filter = null; }
    clearView();
    freeCanvas(base);
    clearPrint();
  };
  select(cur);
  saveDraft();
  sharpen();
  share();
  const all = allTexts({ texts: S.texts, slots: shots });
  if (all.length) ensureFonts(all).then(() => { if (view.isConnected && cur.kind !== 'clip') { drawBase(); words.draw(); } });
  if (hasClip) setTimeout(() => { if (view.isConnected) clipFor(clips); }, 600);
}

definePage('export', { render, leave, stays: () => app.querySelector('.xp.edit'), home: () => goHome() });
