// Hàm nhỏ dùng chung, không phụ thuộc module nào khác.
export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ----- canvas -----
export const newCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// iPhone giới hạn tổng bộ nhớ canvas: dùng xong thì trả lại ngay, không chờ trình duyệt tự dọn
export const freeCanvas = (cv) => { if (cv) cv.width = cv.height = 0; };
export const toBlob = (cv, type = 'image/jpeg', quality = 0.95) => new Promise((ok, no) => {
  cv.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), type, quality);
});

// ----- ảnh -----
export const loadImage = (src) => new Promise((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = () => no(new Error('decode'));
  im.src = src;
});
// Mở một file ảnh, đưa cho use() rồi trả lại địa chỉ tạm
export async function withImage(blob, use) {
  const url = URL.createObjectURL(blob);
  try { return await use(await loadImage(url)); } finally { URL.revokeObjectURL(url); }
}

// Gộp nhiều lần gọi trong một khung hình thành một (kéo thanh trượt, kéo chữ): chỉ chạy với giá trị mới nhất.
// flush(): chạy ngay phần đang chờ. cancel(): bỏ phần đang chờ.
export function onFrame(fn) {
  let id = 0, args = [];
  const run = () => { id = 0; fn(...args); };
  const call = (...a) => { args = a; if (!id) id = requestAnimationFrame(run); };
  call.flush = () => { if (id) { cancelAnimationFrame(id); run(); } };
  call.cancel = () => { cancelAnimationFrame(id); id = 0; };
  return call;
}
