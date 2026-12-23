// Vuốt sang phải để quay lại, bằng ngón tay hoặc kéo chuột. Chỉ bấm hộ nút Quay lại của trang đang mở,
// nên mọi câu hỏi lại (Bỏ bộ ảnh này?) và việc đóng bảng công cụ giữ nguyên như khi bấm nút.
import { spring } from './fx.js';

const START = 10; // px: đi quá mức này mới biết là vuốt ngang hay cuộn dọc
const FAR = 80, FLICK = 30, SPEED = 0.3; // kéo xa 80px, hoặc hất nhanh (px/ms) ít nhất 30px
const EDGE = 28; // sát mép trái: Safari có thao tác quay lại riêng, sẽ thoát khỏi app
// những chỗ kéo ngang đã có việc khác
const BUSY = '.cx-slider, .cx-adjrow, .cx-ftabs, .xp-frames, .xp-strip, .xp-fonts, .xp-colors, .hm-tabs, .tx, .tx-layer.edit, .tx-in, .scrim, .busy, input, textarea';

export function swipeBack(root) {
  let s = null; // { x, y, t, on, dx, back, page }
  const begin = ({ target, timeStamp }, x, y) => {
    s = null;
    const back = root.querySelector('[data-a=back]');
    if (!target.closest || target.closest(BUSY) || root.querySelector('.scrim, .busy, .tx-in')) return false;
    s = { x, y, t: timeStamp, on: false, dx: 0, back, page: root.querySelector('.screen') };
    return true;
  };
  // trả về true khi đang vuốt quay lại
  const move = (x, y) => {
    if (!s) return false;
    const dx = x - s.x, dy = y - s.y;
    if (!s.on) {
      if (Math.abs(dx) < START && Math.abs(dy) < START) return false;
      if (dx < START || Math.abs(dy) > dx * 0.7) { s = null; return false; }
      s.on = true;
    }
    s.dx = Math.max(0, dx);
    // trang chủ không có nút Quay lại: vẫn giữ cú vuốt lại, để trình duyệt không thoát khỏi app
    if (s.back) s.page.style.transform = `translateX(${Math.min(s.dx * 0.35, 64)}px)`; // trang nhích theo tay
    return true;
  };
  // at: giờ của sự kiện, để máy đang bận vẽ camera vẫn đo đúng tốc độ tay
  const end = (ok, at = 0) => {
    const g = s;
    s = null;
    if (!g || !g.on) return false;
    if (!g.back) return true;
    const from = g.page.style.transform;
    g.page.style.transform = '';
    const go = ok && (g.dx > FAR || (g.dx > FLICK && g.dx / (at - g.t) > SPEED));
    if (g.page.animate) g.page.animate({ transform: [from, 'none'] }, { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' });
    if (go && g.back.isConnected) { spring(g.back); g.back.click(); }
    return true;
  };

  root.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { end(false); return; } // hai ngón: phóng chữ
    const p = e.touches[0];
    if (begin(e, p.clientX, p.clientY) && p.clientX < EDGE && !e.target.closest('button, a')) e.preventDefault();
  }, { passive: false });
  root.addEventListener('touchmove', (e) => {
    if (move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
  }, { passive: false });
  root.addEventListener('touchend', (e) => { if (end(true, e.timeStamp) && e.cancelable) e.preventDefault(); }); // vuốt xong không tính là bấm
  root.addEventListener('touchcancel', () => end(false));

  // máy tính: kéo chuột
  root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) begin(e, e.clientX, e.clientY); });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && s) move(e.clientX, e.clientY); });
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse' || !s || !s.on) { if (e.pointerType === 'mouse') s = null; return; }
    // chặn cú click sinh ra khi thả chuột, rồi mới quay lại
    const stop = (c) => { if (c.isTrusted) { c.stopPropagation(); c.preventDefault(); } };
    addEventListener('click', stop, { capture: true });
    setTimeout(() => removeEventListener('click', stop, { capture: true }), 50);
    end(true, e.timeStamp);
  });
}
