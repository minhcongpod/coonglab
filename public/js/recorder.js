// Ghi hậu trường trên màn chụp: liên tục giữ mấy giây khung hình gần nhất, đúng như khung ngắm (đã làm đẹp).
// Bấm chụp thì cắt đoạn đó gắn vào ô ảnh. Trang Xuất dựng các đoạn thành clip (clip.js).
import { CLIP_MS, CLIP_FPS, H264Ring, h264Config, clipSize, keepFor } from './clip.js';
import { drawView, grab } from './view.js';
import { freeCanvas, newCanvas, toBlob } from './util.js';

/**
 * @param {Object} o
 * @param {HTMLVideoElement} o.video
 * @param {() => HTMLVideoElement|HTMLCanvasElement} o.source hình đang hiện: video hoặc canvas làm đẹp
 * @param {() => {W: number, H: number}} o.view cỡ khung ngắm
 * @param {() => boolean} o.flip lật gương
 * @param {() => number} o.count số ảnh của khung
 * @param {() => boolean} o.idle lâu không ai chạm: ngừng ghi
 */
export function clipRecorder(o) {
  const { video } = o;
  let stopped = false;
  let h264 = null, taking = Promise.resolve(); // cách chính: nén H.264 bằng chip
  let ring = [], timer = 0; // dự phòng: ảnh JPEG
  const off = () => stopped || document.hidden || !video.videoWidth;

  function startH264(cfg, w, h) {
    h264 = new H264Ring(cfg);
    const cv = newCanvas(w, h), ctx = cv.getContext('2d', { alpha: false });
    // mỗi khung mới của camera = một khung của clip, nên không giật
    const tick = (now) => {
      if (stopped) { freeCanvas(cv); return; }
      video.requestVideoFrameCallback(tick);
      h264.keep = keepFor(o.count()); // khách có thể đổi khung ngay trên màn chụp
      if (off() || o.idle()) return;
      try {
        drawView(ctx, o.source(), o.view(), o.flip(), w, h);
        h264.add(cv, now);
      } catch (e) { /* bỏ qua khung lỗi */ }
    };
    video.requestVideoFrameCallback(tick);
  }
  // Dự phòng: máy không có WebCodecs
  function startJpeg() {
    const cv = document.createElement('canvas');
    let busy = false;
    timer = setInterval(async () => {
      if (busy || off()) return;
      busy = true;
      try {
        grab(o.source(), o.view(), o.flip(), 640, cv);
        const bm = await createImageBitmap(cv), t = performance.now();
        if (stopped) bm.close(); else ring.push({ t, bm });
        while (ring.length && ring[0].t < t - CLIP_MS - 300) ring.shift().bm.close();
      } catch (e) { /* bỏ qua khung lỗi */ }
      busy = false;
    }, 1000 / CLIP_FPS);
  }
  // Nén JPEG ở nền các khung hình đã lấy ra
  async function pack(clip, take) {
    const c = newCanvas(take[0].bm.width, take[0].bm.height), ctx = c.getContext('2d');
    for (const f of take) {
      ctx.drawImage(f.bm, 0, 0, c.width, c.height);
      f.bm.close();
      const b = await toBlob(c, 'image/jpeg', 0.75).catch(() => null);
      if (b) clip.frames.push(b);
    }
    freeCanvas(c);
    clip.pending = false;
  }

  return {
    // like: clip đã có trong bộ ảnh, ghi cùng cỡ để ghép được. ratio: tỉ lệ ô ảnh
    async start(like, ratio) {
      const size = like ? { w: like.w, h: like.h } : clipSize(ratio);
      const cfg = await h264Config(size.w, size.h);
      if (stopped) return;
      if (cfg) startH264(cfg, size.w, size.h); else startJpeg();
    },
    // Gắn mấy giây trước thời điểm now vào ô ảnh
    take(slot, now) {
      if (h264) {
        const clip = slot.clip = { chunks: [], pending: true };
        taking = h264.take(now).then((r) => { if (r) Object.assign(clip, r); }).catch(() => {}).then(() => { clip.pending = false; });
        return;
      }
      const take = ring.filter((f) => f.t >= now - CLIP_MS);
      ring = ring.filter((f) => f.t < now - CLIP_MS);
      if (take.length < 3) { take.forEach((f) => f.bm.close()); return; }
      slot.clip = { frames: [], fps: Math.max(5, (take.length - 1) * 1000 / (take[take.length - 1].t - take[0].t)), pending: true };
      pack(slot.clip, take);
    },
    stop() {
      stopped = true;
      clearInterval(timer);
      ring.forEach((f) => f.bm.close());
      ring = [];
      if (h264) taking.finally(() => h264.close()); // chờ clip của ảnh vừa chụp nén xong
    },
  };
}
