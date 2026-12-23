// Điều hướng giữa 4 trang. Mỗi trang tự khai báo bằng definePage nên các trang không phải gọi lẫn nhau.
import { app } from './ui.js';
import { S } from './state.js';
import { STANDALONE } from './fit.js';
import { enterPage, resumePage } from './fx.js';

const pages = {};
// render(): vẽ trang vào #app. leave(next): dọn stream, observer, canvas tạm khi rời trang.
// stays(): lúc này nút Quay lại chỉ hỏi lại hoặc đóng bảng, chưa rời trang.
export const definePage = (name, page) => { pages[name] = page; };

export const backStays = () => !!pages[S.view].stays?.();

export function go(view) {
  pages[S.view].leave?.(view);
  S.view = view;
  // app ghim ra màn hình chính: không đổi địa chỉ, vì iPhone thu lại quyền camera mỗi khi địa chỉ đổi (WebKit 215884)
  if (!STANDALONE) try { history.replaceState(null, '', view === 'frames' ? '/khung' : '/'); } catch (e) { /* bỏ qua */ }
  pages[view].render();
  if (S.view === view) enterPage(view, app); // render có thể đã chuyển sang trang khác
}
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
