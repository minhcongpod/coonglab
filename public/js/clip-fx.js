// Hình ảnh thêm vào clip hậu trường: đèn flash lúc bấm chụp và đoạn kết (POD, 26/12/2026).
import { freeCanvas, newCanvas } from './util.js';

// ----- đèn flash: chớp mồi nhẹ rồi chớp chính, tắt dần như đèn studio -----
// Độ sáng (0..1) tại giây dt tính từ lúc chớp chính. Mỗi lần chỉ 2 chớp, các lần cách nhau từ 2 giây: nháy dồn hơn 3 lần một giây dễ gây khó chịu
const PRE = 0.13;
const flashAt = (dt) => {
  const v = dt >= -1e-6 ? Math.exp(-Math.max(0, dt) / 0.13) : dt >= -PRE ? 0.32 * Math.exp(-(dt + PRE) / 0.045) : 0;
  return v < 0.02 ? 0 : v;
};
export const flashOf = (pops, t) => pops.reduce((m, p) => Math.max(m, flashAt(t - p)), 0);
// Chỗ sáng trong hình loé trước (quầng sáng mờ), rồi một lớp trắng ấm đậm ở giữa. Không phủ trắng bệt cả hình
let glow = null;
export function drawFlash(x, w, h, v) {
  if (v <= 0) return;
  const gw = Math.round(w / 24), gh = Math.round(h / 24);
  if (!glow || glow.width !== gw || glow.height !== gh) glow = newCanvas(gw, gh);
  const g = glow.getContext('2d', { alpha: false });
  g.imageSmoothingQuality = 'high';
  g.drawImage(x.canvas, 0, 0, gw, gh);
  x.save();
  x.globalCompositeOperation = 'lighter';
  x.globalAlpha = 0.6 * v;
  x.drawImage(glow, 0, 0, w, h);
  x.globalCompositeOperation = 'source-over';
  const r = x.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.hypot(w, h) * 0.62);
  r.addColorStop(0, 'rgba(255,253,248,.86)');
  r.addColorStop(1, 'rgba(255,246,232,.5)');
  x.globalAlpha = v;
  x.fillStyle = r;
  x.fillRect(0, 0, w, h);
  x.restore();
}

// ----- đoạn kết: các ảnh trong khung rơi nhanh chồng lên nhau, cùng bay về đúng ô thành bản in, giữ bản in tới hết clip -----
// { cv, pics }: xem outroParts (previews.js). back: hình cuối của hậu trường, tối dần làm nền. at(giây) vẽ khung hình tại giây đó rồi trả về canvas
const TILT = [-7, 5, -3, 8, -5, 4], SHIFT = [[0, 0], [0.05, 0.03], [-0.05, 0.04], [0.04, -0.04], [-0.03, -0.03], [0.02, 0.05]];
const DROP = 0.2; // một ảnh rơi xuống trong mấy giây
export function outro({ cv, pics }, w, h, { stack, fly }, back) {
  const c = newCanvas(w, h), x = c.getContext('2d', { alpha: false }), n = pics.length;
  x.imageSmoothingQuality = 'high';
  const z = Math.min(w / cv.width, h / cv.height) * 0.94, X = (w - cv.width * z) / 2, Y = (h - cv.height * z) / 2;
  const step = n > 1 ? (stack - DROP - 0.05) / (n - 1) : 0;
  const land = stack + fly * 0.8; // các ảnh gần vào ô: chớp nhẹ một cái
  const lim = (v) => Math.max(0, Math.min(1, v)), mid = (a, b, e) => a + (b - a) * e;
  let done = false;
  return {
    at(sec) {
      if (done) return c;
      const e = (1 - Math.cos(Math.PI * lim((sec - stack) / fly))) / 2;
      x.globalAlpha = 1;
      x.fillStyle = '#000';
      x.fillRect(0, 0, w, h);
      if (back && e < 1) { x.globalAlpha = mid(1, 0.3, lim(sec / 0.3)) * (1 - e); x.drawImage(back, 0, 0, w, h); }
      if (e < 1) pics.forEach((p, i) => {
        const d = lim((sec - i * step) / DROP), k = 1 - (1 - d) ** 3; // rơi nhanh, dừng êm
        if (!d) return;
        const s0 = Math.min((w * 0.66) / p.w, (h * 0.52) / p.h), s = mid(s0 * mid(1.35, 1, k), z, e), [dx, dy] = SHIFT[i % 6];
        const pw = p.w * s, ph = p.h * s, b = Math.min(w, h) * 0.022 * (1 - e);
        x.save();
        x.globalAlpha = Math.min(1, d * 2.5);
        x.translate(mid(w * (0.5 + dx), X + (p.x + p.w / 2) * z, e), mid(h * (0.5 + dy), Y + (p.y + p.h / 2) * z, e));
        x.rotate((TILT[i % 6] * Math.PI / 180) * (1 - e));
        x.shadowColor = `rgba(0,0,0,${0.45 * (1 - e)})`;
        x.shadowBlur = w * 0.04;
        x.fillStyle = '#fff';
        x.fillRect(-pw / 2 - b, -ph / 2 - b, pw + b * 2, ph + b * 2);
        x.shadowColor = 'transparent';
        x.drawImage(p.cv, -pw / 2, -ph / 2, pw, ph);
        x.restore();
      });
      if (e > 0) { x.globalAlpha = e; x.drawImage(cv, X, Y, cv.width * z, cv.height * z); } // khung hiện dần quanh các ảnh
      x.globalAlpha = 1;
      const v = Math.max(flashAt(Math.max(0, sec)), sec >= land - 1e-6 ? 0.45 * flashAt(sec - land) : 0); // cú chớp của tấm cuối còn đang tắt dần
      drawFlash(x, w, h, v);
      done = e === 1 && v === 0;
      return c;
    },
    free() { [c, cv, ...pics.map((p) => p.cv)].forEach(freeCanvas); },
  };
}
