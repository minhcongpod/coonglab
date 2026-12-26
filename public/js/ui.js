// Mảnh giao diện dùng chung ở mọi trang: icon, logo, thông báo, màn chờ, bảng hỏi.
export const app = document.getElementById('app');

// Logo coong LAB (Figma 682:5814)
export const LOGO = `<svg viewBox="0 8.58 153.6 27.42" width="140" height="25" fill="#fff" role="img" aria-label="Coong Lab"><path d="M88.4018 35.9996C86.0466 35.9996 84.0668 35.5673 82.4626 34.7026C80.8583 33.8492 79.6921 32.5863 78.9639 30.9138L83.2306 28.8316C83.7084 29.6394 84.4138 30.2823 85.3468 30.7602C86.2798 31.238 87.2924 31.477 88.3847 31.477C89.3746 31.477 90.245 31.2778 90.9959 30.8796C91.7468 30.4928 92.3328 29.941 92.7538 29.2242C93.1747 28.5187 93.3852 27.6995 93.3852 26.7666V24.309C92.6115 25.2078 91.6956 25.9075 90.6375 26.4082C89.5794 26.9088 88.4416 27.1591 87.2242 27.1591C85.6427 27.1591 84.1977 26.7666 82.8892 25.9815C81.5922 25.185 80.5568 24.0871 79.7831 22.6876C79.0094 21.2882 78.6226 19.6839 78.6226 17.8748C78.6226 16.0999 78.998 14.5184 79.749 13.1303C80.5113 11.7308 81.5467 10.6272 82.8551 9.81935C84.1749 9.00015 85.6768 8.59055 87.3607 8.59055C88.5895 8.59055 89.7273 8.82949 90.774 9.30735C91.8208 9.77384 92.6912 10.4281 93.3852 11.27V8.58601H98.6247V27.0908C98.6247 28.8089 98.2492 30.3392 97.4983 31.6818C96.7587 33.0243 95.6323 34.0768 94.1191 34.8391C92.6058 35.6128 90.7001 35.9996 88.4018 35.9996ZM88.7943 22.7047C89.7159 22.7047 90.5294 22.4999 91.2348 22.0903C91.9516 21.6693 92.5091 21.1004 92.9074 20.3836C93.3056 19.6554 93.5047 18.8306 93.5047 17.909C93.5047 16.9646 93.2999 16.1283 92.8903 15.4002C92.4921 14.672 91.9403 14.0974 91.2348 13.6764C90.5294 13.2554 89.7273 13.045 88.8284 13.045C87.9296 13.045 87.1275 13.2554 86.422 13.6764C85.7166 14.0974 85.1591 14.6777 84.7495 15.4172C84.3399 16.1454 84.1351 16.976 84.1351 17.909C84.1351 18.8306 84.3342 19.6554 84.7324 20.3836C85.1307 21.1004 85.6825 21.6693 86.3879 22.0903C87.0933 22.4999 87.8955 22.7047 88.7943 22.7047Z"/><path d="M57.9661 27.1271L57.9672 8.62919H63.2067V11.0826C63.878 10.3316 64.7142 9.7286 65.7155 9.27349C66.7281 8.81838 67.8431 8.59082 69.0606 8.59082C70.4031 8.59082 71.5807 8.88664 72.5934 9.47829C73.6174 10.0586 74.4195 10.8721 74.9998 11.9188C75.58 12.9542 75.8702 14.1659 75.8702 15.554L75.869 27.1271H70.6295L70.6307 16.6634C70.6307 15.4118 70.3007 14.439 69.6408 13.745C68.9923 13.0395 68.0991 12.6868 66.9614 12.6868C66.1877 12.6868 65.5164 12.8461 64.9475 13.1647C64.39 13.4719 63.9576 13.8986 63.6504 14.4447C63.3546 14.9794 63.2067 15.5882 63.2067 16.2708L63.2055 27.1271H57.9661Z"/><path d="M9.76213 27.1594C8.43093 27.1594 7.17369 26.9204 5.9904 26.4426C4.81849 25.9647 3.78311 25.3048 2.88427 24.4628C1.98542 23.6095 1.28 22.6253 0.768 21.5103C0.256 20.3839 0 19.1778 0 17.8922C0 16.652 0.238933 15.4744 0.7168 14.3594C1.20604 13.2443 1.88871 12.2545 2.7648 11.3898C3.65227 10.525 4.68764 9.84237 5.87093 9.34175C7.0656 8.84113 8.35698 8.59082 9.74507 8.59082C10.8715 8.59082 11.9524 8.75011 12.9877 9.06869C14.0345 9.38726 14.8764 9.79686 15.5136 10.2975L13.7216 13.8303C12.8683 13.2045 11.8101 12.8916 10.5472 12.8916C9.46631 12.8916 8.5504 13.1306 7.79947 13.6084C7.04853 14.0863 6.47396 14.7064 6.07573 15.4687C5.68889 16.231 5.49547 17.0331 5.49547 17.8751C5.49547 18.7967 5.70596 19.6386 6.12693 20.401C6.54791 21.1519 7.13956 21.7492 7.90187 22.193C8.67556 22.6367 9.56871 22.8586 10.5813 22.8586C11.2071 22.8586 11.7931 22.7732 12.3392 22.6026C12.8853 22.4319 13.3461 22.2043 13.7216 21.9199L15.5136 25.4527C14.8651 25.9419 14.0288 26.3458 13.0048 26.6644C11.9808 26.9944 10.8999 27.1594 9.76213 27.1594Z"/><path d="M55.0261 17.8589C55.0261 12.7484 50.8685 8.59082 45.758 8.59082C43.2824 8.59082 40.955 9.55485 39.2045 11.3054L29.7747 20.7351C29.0066 21.5033 27.9852 21.9264 26.8986 21.9264C24.6558 21.9264 22.8311 20.1018 22.8311 17.8589C22.8311 15.6161 24.6558 13.7914 26.8986 13.7914C27.9852 13.7914 29.0066 14.2145 29.7748 14.9828L31.1016 16.3096L34.779 12.6322L33.4521 11.3054C31.7016 9.55485 29.3743 8.59082 26.8986 8.59082C21.7882 8.59082 17.6306 12.7484 17.6306 17.8589C17.6306 22.9694 21.7882 27.127 26.8987 27.127C29.3743 27.127 31.7017 26.163 33.4522 24.4124L42.882 14.9827C43.6502 14.2145 44.6716 13.7914 45.7581 13.7914C48.001 13.7914 49.8256 15.616 49.8256 17.8588C49.8256 20.1017 48.001 21.9263 45.7581 21.9263C44.6715 21.9263 43.6501 21.5032 42.8819 20.7349L41.5551 19.4081L37.8777 23.0855L39.2045 24.4123C40.9551 26.1628 43.2825 27.1269 45.7581 27.1269C50.8685 27.127 55.0261 22.9694 55.0261 17.8589Z"/><g fill="#fc0"><path d="M138.386 27.0949V24.0319H140.815V11.6743H138.386V8.61133H147.892C149.019 8.61133 149.996 8.80497 150.823 9.19224C151.668 9.56191 152.319 10.0988 152.777 10.803C153.252 11.4895 153.49 12.3168 153.49 13.285V13.5491C153.49 14.3941 153.331 15.0894 153.015 15.6351C152.698 16.1632 152.319 16.5769 151.879 16.8761C151.457 17.1578 151.052 17.3602 150.664 17.4835V17.9587C151.052 18.0644 151.474 18.2668 151.932 18.5661C152.39 18.8477 152.777 19.2614 153.094 19.8071C153.428 20.3528 153.595 21.0658 153.595 21.9459V22.21C153.595 23.231 153.358 24.1111 152.883 24.8505C152.407 25.5722 151.747 26.1267 150.902 26.514C150.075 26.9013 149.107 27.0949 147.998 27.0949H138.386ZM144.301 23.9263H147.575C148.332 23.9263 148.939 23.7415 149.397 23.3718C149.872 23.0021 150.11 22.474 150.11 21.7875V21.5234C150.11 20.8369 149.881 20.3088 149.423 19.9391C148.966 19.5695 148.35 19.3846 147.575 19.3846H144.301V23.9263ZM144.301 16.216H147.522C148.244 16.216 148.834 16.0312 149.291 15.6615C149.767 15.2918 150.004 14.7813 150.004 14.13V13.8659C150.004 13.197 149.776 12.6865 149.318 12.3345C148.86 11.9648 148.262 11.7799 147.522 11.7799H144.301V16.216Z"/><path d="M121.44 27.0949L126.298 8.61133H132.371L137.23 27.0949H133.639L132.635 23.0285H126.034L125.031 27.0949H121.44ZM126.853 19.8071H131.817L129.572 10.803H129.097L126.853 19.8071Z"/><path d="M108.187 27.0949V8.61133H111.672V23.9263H120.122V27.0949H108.187Z"/></g></svg>`;

// Icon từ Figma (img/cam), tô theo màu chữ (currentColor) nên trạng thái bật chỉ cần đổi màu
// đổi hình icon thì tăng số v để máy khách bỏ bản cũ đã lưu
export const mico = (name, s = 24) => `<span class="mico" style="width:${s}px;height:${s}px;-webkit-mask-image:url(/img/cam/${name}.svg?v=4);mask-image:url(/img/cam/${name}.svg?v=4)"></span>`;
export const LOGO_BTN = `<button class="hm-logo" data-home aria-label="Coong Lab, về trang chủ">${LOGO}</button>`;
export const BACK = '<svg class="ic"><use href="#i-back"/></svg>';
// Icon đổi theo trạng thái chỉ được tải khi hiện ra lần đầu nên bấm vào bị trễ: tải sẵn hết ngay khi mở app, giữ trong một lớp ẩn
const WARM = ['timer5', 'timerOff', 'bolt', 'boltSlash', 'camSwitch', 'webcam', 'camExt', 'check', 'khung', 'text', 'filter', 'inboxDown', 'print', 'link', 'xoa', 'bgNone', 'bgSolid', 'bgSoft', 'scale', 'times', 'play', 'pause', 'chuv', 'chuvOff'];
export const warmIcons = () => document.body.insertAdjacentHTML('beforeend', `<div aria-hidden="true" style="position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none">${WARM.map((k) => mico(k)).join('')}</div>`);

// Dải chọn ở trang Xuất và trang quét QR (Figma 758:908): ảnh ghép và clip đứng yên bên trái, vách ngăn, ảnh lẻ vuốt ngang bên phải.
// items xếp sẵn: ảnh ghép, clip, rồi ảnh lẻ. html(item, vị trí): nút của từng thứ
export function stripHtml(items, isOne, html) {
  const all = items.map(html), n = items.findIndex(isOne), k = n < 0 ? all.length : n;
  return `<div class="xp-strip"><div class="xp-fix">${all.slice(0, k).join('')}</div>${k < all.length ? `<div class="xp-ones">${all.slice(k).join('')}</div>` : ''}</div>`;
}
// Ảnh lẻ trượt vào sau vách ngăn thì mờ dần thành đen; chưa vuốt thì tấm đầu vẫn rõ
export function stripFade(root) {
  const el = root.querySelector('.xp-ones');
  if (el) el.addEventListener('scroll', () => el.style.setProperty('--mo', Math.max(0, Math.min(1, Math.max(el.scrollLeft, el.scrollTop) / 24))), { passive: true });
}

let toastTimer = 0;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}

// ----- màn chờ -----
export function showBusy(msg) {
  hideBusy();
  const d = document.createElement('div');
  d.className = 'busy';
  d.id = 'busy';
  d.textContent = msg;
  app.appendChild(d);
}
export function sayBusy(msg) {
  const d = document.getElementById('busy');
  if (d) d.textContent = msg;
}
export function hideBusy() {
  document.getElementById('busy')?.remove();
}

// ----- báo đã lưu ở giữa màn hình (Figma 758:827, 758:1012): tự tắt sau 1,8 giây, không chặn thao tác -----
let doneTimer = 0;
export function donePop(msg) {
  document.getElementById('done')?.remove();
  clearTimeout(doneTimer);
  const d = document.createElement('div');
  d.id = 'done';
  d.setAttribute('role', 'status');
  d.innerHTML = `<div>${mico('check')}<b>${msg}</b></div>`;
  app.appendChild(d);
  doneTimer = setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 200); }, 1800);
}

// ----- bảng hỏi: trả về data-v của nút được bấm, chạm ra ngoài thì trả về '' -----
// mid: hiện thành popup giữa màn hình thay vì trượt lên từ dưới
export function sheet(html, mid = false) {
  const d = document.createElement('div');
  d.className = mid ? 'scrim mid' : 'scrim';
  d.innerHTML = `<div class="sheet"${mid ? ' role="alertdialog" aria-modal="true"' : ''}>${mid ? '' : '<div class="grab"></div>'}${html}</div>`;
  app.appendChild(d);
  return new Promise((ok) => {
    d.onclick = (e) => {
      const b = e.target.closest('[data-v]');
      if (!b && e.target !== d) return;
      d.remove();
      ok(b ? b.dataset.v : '');
    };
  });
}
