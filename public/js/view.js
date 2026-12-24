// Lấy hình từ khung ngắm: nguồn là video hoặc canvas làm đẹp, hiển thị phủ kín khung (object-fit: cover).

// Vùng của nguồn đang nằm trong khung ngắm cỡ W × H, zoom: mức phóng camera, phóng từ giữa
function seen(src, { W, H, zoom = 1 }) {
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height;
  const k = Math.max(W / sw, H / sh) * zoom;
  return { x: (sw - W / k) / 2, y: (sh - H / k) / 2, w: W / k, h: H / k };
}

// Vẽ phần giữa khung ngắm theo tỉ lệ w : h lên ctx
export function drawView(ctx, src, view, flip, w, h) {
  const r = seen(src, view), a = w / h;
  const cw = Math.min(r.w, r.h * a), ch = Math.min(r.h, r.w / a);
  ctx.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? w : 0, 0);
  ctx.drawImage(src, r.x + (r.w - cw) / 2, r.y + (r.h - ch) / 2, cw, ch, 0, 0, w, h);
}

// Chép nguyên khung hình hiện tại của camera
export function grabFrame(video) {
  const c = document.createElement('canvas');
  c.width = video.videoWidth; c.height = video.videoHeight;
  c.getContext('2d', { alpha: false }).drawImage(video, 0, 0);
  return c;
}

// Chụp đúng những gì khung ngắm đang hiện. max: giới hạn cạnh dài; out: canvas dùng lại
export function grab(src, view, flip, max = 0, out = document.createElement('canvas')) {
  const r = seen(src, view), k = max ? Math.min(1, max / Math.max(r.w, r.h)) : 1;
  out.width = Math.round(r.w * k);
  out.height = Math.round(r.h * k);
  const ctx = out.getContext('2d');
  if (flip) { ctx.translate(out.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height);
  return out;
}
