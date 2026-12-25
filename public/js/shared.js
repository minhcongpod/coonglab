// Trang người quét mã QR mở ra (/x/{ID}): xem và lưu ảnh ghép, clip, ảnh lẻ. Không sửa, không quay lại; hết 24 giờ thì link đóng.
import { definePage, go } from './nav.js';
import { idFromPath, linkOf, openShare, shareFile } from './share.js';
import { saveFile } from './save.js';
import { track } from './firebase.js';
import { LOGO, app, donePop, mico, sheet, stripFade, stripHtml, toast } from './ui.js';

const LABEL = { sheet: 'Ảnh ghép', clip: 'Clip hậu trường', one: 'Ảnh' };
export async function copyLink(id) {
  try { await navigator.clipboard.writeText(linkOf(id)); toast('Đã chép link, mở được trong 24 giờ'); return true; } catch (e) { return false; }
}
// Mở bảng chia sẻ của máy với link. Tạo link lâu quá, trình duyệt đòi chạm lại (hoặc app không có bảng chia sẻ) thì hiện popup.
export async function sendLink(id) {
  const data = { title: 'Coong Lab', url: linkOf(id) }, can = !!navigator.share;
  const send = async () => { try { await navigator.share(data); return true; } catch (e) { return e.name === 'AbortError'; } }; // khách tự đóng thì thôi
  if (can ? await send() : await copyLink(id)) return;
  const v = await sheet(`<div class="fr-ask"><b>Link đã sẵn sàng</b><p>Mở được trong 24 giờ, sau đó ảnh và clip tự xoá.</p><div class="fr-n"><button class="btn${can ? '' : ' y'}" data-v="copy">Chép link</button>${can ? '<button class="btn y" data-v="send">Gửi link</button>' : ''}</div></div>`, true);
  if (v === 'send' && await send()) return;
  if (v && !await copyLink(id)) toast(data.url);
}
export const SHARE_BTN = `<button class="cbtn clear xp-share" data-a="share" aria-label="Chia sẻ link">${mico('share')}</button>`;

let open = null; // { urls } của lần mở này
function leave() {
  if (open) open.urls.forEach((u) => URL.revokeObjectURL(u));
  open = null;
}

const top = `<div class="xp-top"><span class="hm-logo">${LOGO}</span>${SHARE_BTN}</div>`;
function message(title, text, btn, act) {
  app.innerHTML = `<div class="screen xp sh sh-msg"><span class="hm-logo">${LOGO}</span><div><b>${title}</b><p>${text}</p></div><button class="btn lg y">${btn}</button></div>`;
  app.querySelector('.btn').onclick = act;
}

async function render() {
  leave();
  const me = open = { urls: [] }, alive = () => open === me, id = idFromPath(location.pathname);
  app.innerHTML = '<div class="screen xp sh"><div class="busy">Đang mở ảnh…</div></div>';
  let s;
  try { s = await openShare(id); } catch (e) {
    if (alive()) message('Chưa tải được ảnh', 'Kiểm tra mạng rồi thử lại nhé.', 'Thử lại', render);
    return;
  }
  if (!alive()) return;
  if (!s || !s.list.length) {
    message('Link đã hết hạn', 'Ảnh chỉ được giữ trong 24 giờ rồi tự xoá.', 'Tạo bộ mới', () => go('home'));
    return;
  }
  track('share_open');
  const items = s.list.map((x) => ({ ...x, file: null, url: '', bad: false }));
  let cur = items[0];
  app.innerHTML = `
  <div class="screen xp sh">
    ${top}
    <div class="xp-main">
      <div class="xp-view"></div>
      ${stripHtml(items, (it) => it.k === 'one', (it, i) => `<button class="xp-it k-${it.k}" data-k="${i}" aria-label="${LABEL[it.k]}">${it.k === 'clip' ? `<i>${mico('play', 12)}</i>` : ''}</button>`)}
    </div>
    <div class="xp-act"><button class="btn lg y" data-a="save">${mico('inboxDown')}<span></span></button></div>
  </div>`;
  const q = (a) => app.querySelector(`[data-a=${a}]`), view = app.querySelector('.xp-view'), thumbs = [...app.querySelectorAll('.xp-it')];
  stripFade(app);
  const show = () => {
    thumbs.forEach((b, i) => { b.classList.toggle('on', items[i] === cur); b.setAttribute('aria-pressed', items[i] === cur); });
    const clip = cur.k === 'clip';
    view.innerHTML = cur.url ? (clip ? `<video src="${cur.url}" autoplay loop muted playsinline></video>` : `<img src="${cur.url}" alt="${LABEL[cur.k]}">`)
      : `<p>${cur.bad ? 'Phần này chưa tải lên được' : 'Đang tải…'}</p>`;
    q('save').lastElementChild.textContent = clip ? 'Lưu clip' : 'Lưu ảnh';
    q('save').disabled = !cur.file;
  };
  thumbs.forEach((b, i) => { b.onclick = () => { cur = items[i]; show(); }; });
  q('share').onclick = () => { track('share_forward'); sendLink(id); };
  q('save').onclick = async () => {
    const { k, file } = cur;
    try {
      if (!await saveFile(file)) return;
      donePop(k === 'clip' ? 'Đã lưu clip' : 'Đã lưu ảnh');
      track('share_save', { kind: k });
    } catch (e) { toast('Lưu lỗi, thử lại nhé'); }
  };
  show();
  // tải cả bộ về máy khách: bấm Lưu trên iPhone phải có sẵn file mới mở được bảng chia sẻ
  items.forEach(async (it, i) => {
    try {
      const blob = await shareFile(it.p, alive);
      if (!alive()) return;
      const ext = it.k !== 'clip' ? 'jpg' : /webm/.test(blob.type) ? 'webm' : 'mp4';
      it.file = new File([blob], `CoongLab-${it.k === 'one' ? `anh${i}` : it.k === 'clip' ? 'hautruong' : 'anhghep'}-${id.slice(0, 5).toLowerCase()}.${ext}`, { type: blob.type });
      it.url = URL.createObjectURL(blob);
      me.urls.push(it.url);
      if (it.k !== 'clip') thumbs[i].insertAdjacentHTML('afterbegin', `<img src="${it.url}" alt="">`);
    } catch (e) { it.bad = true; }
    if (alive() && it === cur) show();
  });
}

definePage('shared', { render, leave });
