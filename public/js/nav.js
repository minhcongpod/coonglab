// Điều hướng giữa 4 trang. Mỗi trang tự khai báo bằng definePage nên các trang không phải gọi lẫn nhau.
import { app } from './ui.js';
import { S } from './state.js';
import { STANDALONE, isIOS } from './fit.js';
import { enterPage, resumePage } from './fx.js';

const pages = {};
// render(): vẽ trang vào #app. leave(next): dọn stream, observer, canvas tạm khi rời trang.
// stays(): lúc này nút Quay lại chỉ hỏi lại hoặc đóng bảng, chưa rời trang.
export const definePage = (name, page) => { pages[name] = page; };

export const backStays = () => !!pages[S.view].stays?.();

export function go(view) {
  pages[S.view].leave?.(view);
  S.view = view;
  const home = HOME.includes(view);
  if (!home) guard(); // đặt mốc trước khi đổi địa chỉ, để mốc trang chủ giữ địa chỉ cũ
  // app ghim ra màn hình chính: không đổi địa chỉ, vì iPhone thu lại quyền camera mỗi khi địa chỉ đổi (WebKit 215884)
  if (!STANDALONE) try { history.replaceState(history.state, '', view === 'frames' ? '/khung' : '/'); } catch (e) { /* bỏ qua */ }
  if (home) guard();
  pages[view].render();
  if (S.view === view) enterPage(view, app); // render có thể đã chuyển sang trang khác
}
// Bấm logo ở bất cứ trang nào: về trang chủ. Trang có ảnh đang làm tự khai báo home() để hỏi lại trước
export const toHome = () => (pages[S.view].home ? pages[S.view].home() : go('home'));
export function start(view) {
  S.view = view;
  pages[view].render();
  enterPage(view, app);
}
// Vẽ lại trang đang mở, hiệu ứng vào trang chạy tiếp chứ không giật về đầu
export function refresh() {
  pages[S.view].render();
  resumePage(S.view, app);
}

// ----- nút Back của Android, vuốt mép của Safari: chạy như nút Quay lại trong app, không thoát trang làm mất ảnh -----
// Rời trang chủ thì thêm một mốc vào lịch sử; bấm Back chỉ mất mốc đó. App ghim trên iPhone không có Back nên không cần.
const GUARD = !(isIOS && STANDALONE);
const HOME = ['home', 'shared'];
let armed = false, skip = 0; // skip: số lần popstate do chính app gọi history.back()
function guard() {
  if (!GUARD) return;
  if (HOME.includes(S.view)) { if (armed) { armed = false; skip++; history.back(); } } else if (!armed) { armed = true; history.pushState({ lab: 1 }, ''); }
}
if (GUARD) {
  if (history.state && history.state.lab) { skip++; history.back(); } // tải lại trang lúc đang ở trong app: bỏ mốc cũ
  addEventListener('popstate', () => {
    if (skip) { skip--; if (armed && !(history.state && history.state.lab)) { armed = false; guard(); } return; }
    armed = false;
    const ask = app.querySelector('.scrim'), typing = app.querySelector('.tx-in');
    if (ask || typing) (ask || typing).click(); // đang mở bảng hỏi hoặc ô gõ chữ: đóng lại
    else if (!app.querySelector('.busy') && !HOME.includes(S.view)) app.querySelector('[data-a=back]')?.click();
    guard(); // vẫn chưa về trang chủ thì đặt lại mốc
  });
}
