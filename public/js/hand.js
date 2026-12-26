// Giơ hai ngón chữ V để bắt đầu chụp (POD, 26/12/2026). MacBook bật sẵn vì khách đứng xa máy, điện thoại khách tự bật bằng nút chữ V ở thanh trên.
// Hình camera chỉ được xem ngay trên máy (face-worker.js), không gửi đi đâu.
import { handFinder } from './face.js';

const GAP = 160;    // ms giữa hai lần nhìn
const HOLD = 700;   // giữ chữ V chừng này mới tính, để tay vung qua hoặc hình nhoè không bị nhận nhầm
const TIMES = 3;    // và phải thấy ít nhất 3 lần, cho máy chậm mỗi lần nhìn đã mất gần nửa giây
const MISS = 350;   // đang giữ mà mất dấu ngắn hơn chừng này thì vẫn tính tiếp
const REST = 800;   // vừa chụp hoặc vừa dừng: phải hạ tay chừng này rồi giơ lại mới tính
const SIDE = 480;   // px, cạnh dài hình đem đi nhìn
// Người đứng xa thì tay quá nhỏ: xen kẽ nhìn cả hình với từng vùng phóng to [trái, trên, cỡ] theo tỉ lệ. Thấy ở vùng nào thì nhìn tiếp vùng đó
const ALL = [0, 0, 1], ZONES = [ALL, [0.225, 0.12, 0.55], ALL, [0, 0.12, 0.55], ALL, [0.45, 0.12, 0.55]];
const SMALL = 0.04; // bàn tay nhỏ hơn 4% cạnh dài hình là người ở xa phía sau, bỏ qua

// p: 21 điểm của một bàn tay [x, y, x, y...] theo tỉ lệ 0..1 · w, h: cỡ hình
export function isV(p, w, h) {
  const at = (i) => [p[i * 2] * w, p[i * 2 + 1] * h], far = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
  const open = (tip, mid) => far(tip, 0) > far(mid, 0) * 1.15, shut = (tip, mid) => far(tip, 0) < far(mid, 0) * 1.05;
  const dir = (tip, root) => Math.atan2(at(tip)[1] - at(root)[1], at(tip)[0] - at(root)[0]);
  if (far(0, 9) < SMALL * Math.max(w, h)) return false;
  if (!open(8, 6) || !open(12, 10) || !shut(16, 14) || !shut(20, 18)) return false; // trỏ và giữa duỗi, áp út và út gập
  if (at(8)[1] > at(5)[1] || at(12)[1] > at(9)[1]) return false; // ngón chỉ lên trên
  let a = Math.abs(dir(8, 5) - dir(12, 9));
  if (a > Math.PI) a = Math.PI * 2 - a;
  return a > 0.17 && a < 1.3; // hai ngón xoè ra, từ 10 tới 75 độ
}

/**
 * @param {HTMLVideoElement} video
 * @param {object} o
 * @param {() => boolean} o.on       lúc này có nhận chữ V không
 * @param {() => {W: number, H: number, zoom: number}} o.view phần hình khách đang thấy: người đứng ngoài khung thì không tính
 * @param {() => void} o.ready       nhìn được rồi
 * @param {(k: number) => void} o.hold đang giữ được bao nhiêu phần, 0..1
 * @param {() => void} o.fire        giữ đủ lâu
 * @returns {() => void} dừng hẳn
 */
export function watchV(video, o) {
  let stop = false, finder = null, since = 0, hits = 0, seen = -1e9, armed = true, bad = 0, turn = 0;
  const cv = document.createElement('canvas'), x = cv.getContext('2d', { alpha: false });
  const clear = () => { if (since) { since = 0; hits = 0; o.hold(0); } };
  const look = async () => {
    const vw = video.videoWidth, vh = video.videoHeight, { W, H, zoom } = o.view();
    if (!vw || !vh || !W || !H) return false;
    const s = Math.max(W / vw, H / vh) * zoom, [zx, zy, zk] = ZONES[turn % ZONES.length], vis = [W / s, H / s], cw = vis[0] * zk, ch = vis[1] * zk, k = SIDE / Math.max(cw, ch);
    const w = Math.round(cw * k), h = Math.round(ch * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    x.drawImage(video, (vw - vis[0]) / 2 + vis[0] * zx, (vh - vis[1]) / 2 + vis[1] * zy, cw, ch, 0, 0, w, h);
    return (await finder.find(cv)).some((p) => isV(p, w, h));
  };
  (async () => {
    finder = await handFinder();
    if (stop) { finder.close(); return; }
    o.ready();
    while (!stop) {
      if (!o.on()) { clear(); armed = false; seen = performance.now(); await new Promise((r) => setTimeout(r, 250)); continue; }
      const t0 = performance.now();
      let v = false;
      try { v = await look(); bad = 0; } catch (e) { if (++bad > 5) throw e; }
      if (stop) return;
      const now = performance.now();
      if (!o.on()) continue;
      if (v) seen = now; else if (!since) turn++;
      if (!armed) armed = now - seen > REST;
      else if (v) {
        if (!since) since = now;
        hits++;
        const k = Math.min(1, (now - since) / HOLD, hits / TIMES);
        o.hold(Math.max(0.15, k)); // thấy tay là thanh nhắc nhích lên ngay
        if (k === 1) { clear(); armed = false; o.fire(); }
      } else if (since && now - seen > Math.max(MISS, (now - t0) * 1.5)) clear();
      await new Promise((r) => setTimeout(r, Math.max(30, GAP - (now - t0))));
    }
  })().catch((e) => { console.warn('[chữ V]', e); clear(); if (!stop && o.fail) o.fail(); });
  return () => { stop = true; if (finder) finder.close(); };
}
