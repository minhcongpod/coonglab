// Màn mã QR ở trang Xuất (Figma 943:3028 điện thoại, 943:3214 MacBook, POD chốt phương án C, 28/12/2026).
// Mã hiện ngay khi link có chỗ; nút chép và mở chỉ sáng khi mọi file đã lên hết, vì chuyển sang tab hay app khác là iPhone ngừng tải.
import { app, mico, toast } from './ui.js';
import { linkOf, qrText } from './share.js';
import { copyLink } from './shared.js';
import { qrMatrix, qrSvg } from './qr.js';
import { track } from './firebase.js';

let shut = null;
export const closeQr = () => { if (shut) shut(); };

/** @param {() => ReturnType<import('./share.js').publish>} start  bắt đầu tải lên, hoặc trả lại lần tải đang có */
export function openQr(start) {
  closeQr();
  const d = document.createElement('div');
  d.className = 'scrim qrp'; // .scrim: nút Back của máy, phím tắt và vuốt để quay lại biết là đang mở một lớp che
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-label', 'Mã QR lấy ảnh');
  d.innerHTML = `
    <div class="qrp-t"><b>Quét để lấy ảnh</b><p></p></div>
    <div class="qrp-m"></div>
    <div class="qrp-l"><a target="_blank" rel="noopener"></a><div>
      <a class="btn" data-a="qr-open" target="_blank" rel="noopener">${mico('open', 22)}Mở link</a>
      <button class="btn" data-a="qr-copy">${mico('copy', 22)}Chép link</button></div></div>
    <button class="cbtn" data-a="qr-close" aria-label="Đóng">${mico('close', 22)}</button>`;
  const q = (s) => d.querySelector(s), say = (t) => { q('p').textContent = t; };
  let timer = 0, id = '';
  const key = (e) => { if (e.key === 'Escape') closeQr(); };
  shut = () => { clearInterval(timer); removeEventListener('keydown', key); d.remove(); shut = null; };
  addEventListener('keydown', key);
  d.onclick = (e) => { if (e.target === d) closeQr(); };
  q('[data-a=qr-close]').onclick = closeQr;
  q('[data-a=qr-copy]').onclick = async () => { track('qr_copy'); if (!await copyLink(id)) toast('Chưa chép được, nhấn giữ link để chép'); };
  q('[data-a=qr-open]').onclick = () => track('qr_open');

  async function run() {
    clearInterval(timer);
    d.classList.remove('ok', 'loi');
    q('.qrp-m').textContent = 'Đang tạo mã…';
    say('Đang tải ảnh lên…');
    const up = start();
    try {
      id = await up.ready;
      if (!d.isConnected) return;
      q('.qrp-m').innerHTML = qrSvg(qrMatrix(qrText(id)));
      const link = linkOf(id);
      q('.qrp-l>a').textContent = link.replace('https://', '');
      d.querySelectorAll('a').forEach((a) => { a.href = link; });
      if (up.done < up.total) timer = setInterval(() => say(`Đang tải ảnh lên… ${up.done}/${up.total}`), 200);
      await up.all;
      clearInterval(timer);
      say('Ảnh và clip mở được trong 24 giờ');
      d.classList.add('ok');
    } catch (e) {
      clearInterval(timer);
      console.warn('[mã QR]', e);
      if (!d.isConnected) return;
      d.classList.add('loi');
      say('Kiểm tra mạng rồi thử lại nhé');
      q('.qrp-m').innerHTML = '<div><b>Chưa tạo được mã</b><button class="btn">Thử lại</button></div>';
      q('.qrp-m .btn').onclick = run;
    }
  }
  app.appendChild(d);
  run();
}
