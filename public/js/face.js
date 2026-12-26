// Tìm khuôn mặt cho Son và Mắt. Chạy ở luồng riêng (face-worker.js); máy cũ không chạy được thì tìm ngay trên luồng chính như trước.
const VER = '0.10.14', CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
const WASM = `${CDN}/wasm`, MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'; // 7,8 MB, chỉ tải khi bật nhận chữ V (hand.js)
const SIDE = 640; // px, cạnh dài hình gửi đi tìm: đủ cho nhóm 4 người đứng xa
const OPEN_MS = 30000, FIND_MS = 3000; // quá lâu là coi như hỏng

// Bản nhỏ của hình hiện tại, gửi sang luồng riêng không phải chép
let small = null;
async function shrink(src) {
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height, k = Math.min(1, SIDE / Math.max(sw, sh));
  const w = Math.round(sw * k), h = Math.round(sh * k), off = typeof OffscreenCanvas !== 'undefined';
  if (!small) small = off ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
  small.getContext('2d', { alpha: false }).drawImage(src, 0, 0, w, h);
  return off ? small.transferToImageBitmap() : createImageBitmap(small);
}

async function inWorker(model = MODEL, hand = false) {
  if (typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined') throw new Error('no-worker');
  const w = new Worker('/js/face-worker.js'), wait = new Map();
  let n = 0;
  w.onmessage = ({ data }) => {
    const p = wait.get(data.id);
    if (!p) return;
    wait.delete(data.id);
    clearTimeout(p.timer);
    if (data.error) p.no(new Error(data.error)); else p.ok(data.faces);
  };
  const failAll = () => { wait.forEach((p) => { clearTimeout(p.timer); p.no(new Error('worker')); }); wait.clear(); };
  w.onerror = failAll;
  const ask = (msg, ms, give) => new Promise((ok, no) => {
    const id = ++n;
    wait.set(id, { ok, no, timer: setTimeout(() => { wait.delete(id); no(new Error('timeout')); }, ms) });
    w.postMessage({ id, ...msg }, give);
  });
  const close = () => { w.terminate(); failAll(); };
  try { await ask({ open: { lib: `${CDN}/vision_bundle.cjs`, wasm: WASM, model, hand } }, OPEN_MS); } catch (e) { close(); throw e; }
  return {
    own: true, close,
    async find(src, times = 1) { const bitmap = await shrink(src); return ask({ bitmap, times }, FIND_MS, [bitmap]); },
  };
}

async function onMain() {
  const { FilesetResolver, FaceLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
  const fs = await FilesetResolver.forVisionTasks(WASM);
  const make = (delegate) => FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numFaces: 4 });
  const lmk = await make('GPU').catch(() => make('CPU'));
  let last = 0;
  return {
    own: false, close() { try { lmk.close(); } catch (e) { /* đã đóng */ } },
    async find(src, times = 1) {
      let res = null;
      for (let i = 0; i < times; i++) { last = Math.max(last + 1, performance.now()); res = lmk.detectForVideo(src, last); }
      return ((res && res.faceLandmarks) || []).map((pts) => Float32Array.from(pts.flatMap((p) => [p.x, p.y])));
    },
  };
}

let job = null, tryWorker = true;
/** @returns {Promise<{own: boolean, close: () => void, find: (src: CanvasImageSource, times?: number) => Promise<Float32Array[]>}>} find: điểm mốc theo tỉ lệ 0..1 */
export function faceFinder() {
  if (!job) {
    job = (tryWorker ? inWorker().catch((e) => { console.warn('[mặt] luồng riêng', e); tryWorker = false; return onMain(); }) : onMain());
    job.catch(() => { job = null; });
  }
  return job;
}
// Tìm bàn tay, mỗi lần gọi là một bộ riêng; máy không có luồng riêng thì thôi, không làm trên luồng chính để khỏi khựng
export const handFinder = () => inWorker(HAND, true);
// Hỏng liên tiếp: bỏ bộ đang dùng, lần sau dựng lại trên luồng chính
export function dropFinder() {
  if (job) job.then((f) => f.close(), () => {});
  job = null;
  tryWorker = false;
}
