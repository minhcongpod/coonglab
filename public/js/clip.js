// Clip hậu trường: mỗi ô ảnh chụp bằng camera giữ ~2 giây trước lúc bấm chụp.
// Cách chính (H264Ring): nén H.264 bằng chip ngay khi chụp, giữ đủ mọi khung của camera; lúc xuất chỉ ghép file nên có ngay.
//   S.slots[i].clip = { w, h, desc, color, chunks }
// Dự phòng cho máy không có WebCodecs: giữ ảnh JPEG rồi quay lại canvas bằng MediaRecorder.
//   S.slots[i].clip = { frames: [Blob JPEG], fps }
import { muxMp4 } from './mp4.js';

export const CLIP_MS = 2000;
export const CLIP_FPS = 20; // chỉ cho cách dự phòng
const BITRATE = 8_000_000;
const KEY_MS = 500; // khoảng cách khung khoá: clip chỉ bắt đầu được từ khung khoá

const enough = (c) => (c.chunks ? c.chunks.length > 5 : c.frames.length > 2);
export function collectClips(slots) {
  return slots.filter((s) => s && s.photo && s.clip && (s.clip.pending || enough(s.clip))).map((s) => s.clip);
}
// Đợi các đoạn đang nén xong (thường < 1 giây)
export async function clipsReady(clips) {
  for (let i = 0; i < 100 && clips.some((c) => c.pending); i++) await sleep(50);
  const ok = clips.filter(enough);
  // một file chỉ chứa được một kiểu và một cỡ hình
  return ok.filter((c) => !!c.chunks === !!ok[0].chunks && c.w === ok[0].w && c.h === ok[0].h);
}

// Cỡ video theo tỉ lệ ô ảnh: cạnh ngắn 720, cạnh dài tối đa 1280, số chẵn
export function clipSize(ratio) {
  const k = Math.min(720 / Math.min(ratio, 1), 1280 / Math.max(ratio, 1));
  const even = (v) => Math.round(v / 2) * 2;
  return { w: even(ratio * k), h: even(k) };
}

export async function h264Config(w, h) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined' || !HTMLVideoElement.prototype.requestVideoFrameCallback) return null;
  for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42e02a', 'avc1.42e01f']) {
    const cfg = { codec, width: w, height: h, bitrate: BITRATE, framerate: 30, latencyMode: 'realtime', avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) { /* thử loại khác */ }
  }
  return null;
}

// Nén liên tục, chỉ giữ ~2 giây gần nhất
export class H264Ring {
  constructor(cfg) { this.cfg = cfg; this.list = []; this.t0 = performance.now(); this.open(); }
  open() {
    this.list = [];
    this.lastKey = -1e9;
    this.enc = new VideoEncoder({
      output: (c, meta) => {
        const dc = meta && meta.decoderConfig;
        if (dc && dc.description) {
          const d = dc.description;
          this.desc = d.buffer ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
          this.color = dc.colorSpace;
        }
        const data = new Uint8Array(c.byteLength);
        c.copyTo(data);
        this.list.push({ data, ts: c.timestamp, key: c.type === 'key', desc: this.desc, color: this.color });
        this.trim();
      },
      error: () => {},
    });
    this.enc.configure(this.cfg);
  }
  trim() {
    const from = this.list[this.list.length - 1].ts - (CLIP_MS + 300) * 1000;
    let k = 0;
    this.list.forEach((c, i) => { if (c.key && c.ts <= from) k = i; });
    if (k) this.list.splice(0, k);
  }
  // t: performance.now()
  add(canvas, t) {
    if (this.enc.state === 'closed') this.open(); // iPhone thu lại bộ nén khi app xuống nền
    if (this.enc.encodeQueueSize > 4) return; // máy chưa kịp: bỏ khung này
    const f = new VideoFrame(canvas, { timestamp: Math.round((t - this.t0) * 1000) });
    const key = t - this.lastKey >= KEY_MS;
    if (key) this.lastKey = t;
    try { this.enc.encode(f, { keyFrame: key }); } finally { f.close(); }
  }
  // Lấy đoạn trước thời điểm t (lúc bấm chụp) rồi bắt đầu lại từ đầu
  async take(t) {
    const enc = this.enc;
    this.lastKey = -1e9;
    try { await enc.flush(); } catch (e) { /* lấy những khung đã có */ }
    const end = (t - this.t0) * 1000;
    const all = this.list.filter((c) => c.ts <= end);
    this.list = this.list.filter((c) => c.ts > end);
    while (this.list.length && !this.list[0].key) this.list.shift();
    const from = end - CLIP_MS * 1000;
    let k = all.findIndex((c) => c.key);
    all.forEach((c, i) => { if (c.key && c.ts <= from) k = i; });
    const use = k < 0 ? [] : all.slice(k);
    if (!use.length || !use[0].desc) return null;
    const gap = (use[use.length - 1].ts - use[0].ts) / Math.max(1, use.length - 1);
    return {
      w: this.cfg.width, h: this.cfg.height, desc: use[0].desc, color: use[0].color,
      chunks: use.map((c, i) => ({ data: c.data, key: c.key, dur: Math.min(200000, i + 1 < use.length ? use[i + 1].ts - c.ts : gap) })),
    };
  }
  close() { if (this.enc.state !== 'closed') this.enc.close(); this.list = []; }
}

// Kích thước video theo đoạn đầu (số chẵn để encoder H.264 nhận)
async function outSize(clips) {
  const bm = await createImageBitmap(clips[0].frames[0]);
  const w = Math.round(bm.width / 2) * 2, h = Math.round(bm.height / 2) * 2;
  bm.close();
  return { w, h };
}

async function drawFrame(ctx, blob, w, h) {
  const bm = await createImageBitmap(blob);
  // phủ kín khung (cover)
  const s = Math.max(w / bm.width, h / bm.height);
  const dw = bm.width * s, dh = bm.height * s;
  ctx.drawImage(bm, (w - dw) / 2, (h - dh) / 2, dw, dh);
  bm.close();
}

// Danh sách khung hình theo thời gian của cả clip
function timeline(clips) {
  const out = [];
  clips.forEach((c) => c.frames.forEach((f) => out.push({ blob: f, dur: 1000 / (c.fps || CLIP_FPS) })));
  return out;
}

// Xem trước lặp lại trong khung view; trả về hàm dừng
export function playPreview(view, clips0) {
  const canvas = view.querySelector('canvas');
  let stop = false, url = '';
  (async () => {
    const clips = await clipsReady(clips0);
    if (!clips.length) return;
    if (stop) return;
    if (clips[0].chunks) { // phát đúng file sẽ lưu
      const v = document.createElement('video');
      v.muted = v.loop = v.playsInline = v.autoplay = true;
      v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
      v.className = canvas.className;
      v.style.cssText = canvas.style.cssText;
      url = URL.createObjectURL(muxMp4(clips));
      v.src = url;
      v.onloadeddata = () => { if (!stop && canvas.isConnected) canvas.replaceWith(v); v.play().catch(() => {}); };
      v.load();
      return;
    }
    const tl = timeline(clips);
    const { w, h } = await outSize(clips);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    while (!stop && canvas.isConnected) {
      for (const f of tl) {
        if (stop || !canvas.isConnected) return;
        const t0 = performance.now();
        await drawFrame(ctx, f.blob, w, h);
        await sleep(Math.max(0, f.dur - (performance.now() - t0)));
      }
    }
  })().catch(() => {});
  return () => { stop = true; if (url) URL.revokeObjectURL(url); };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  const list = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}
export const canEncode = (clips) => clips.some((c) => c.chunks) || !!pickMime() && !!HTMLCanvasElement.prototype.captureStream;

// Tạo file video. Cách dự phòng phải quay lại theo thời gian thực (4 đoạn ≈ 8 giây). onProgress(0..1)
export async function encodeClip(clips0, onProgress) {
  const clips = await clipsReady(clips0);
  if (!clips.length) throw new Error('empty');
  if (clips[0].chunks) return { blob: muxMp4(clips), ext: 'mp4', type: 'video/mp4' };
  const mime = pickMime();
  if (!mime) throw new Error('no-recorder');
  const { w, h } = await outSize(clips);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  const tl = timeline(clips);
  await drawFrame(ctx, tl[0].blob, w, h);
  const stream = cv.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const done = new Promise((r) => { rec.onstop = r; });
  rec.start(250);
  const total = tl.reduce((a, f) => a + f.dur, 0);
  let t = 0;
  for (const f of tl) {
    const t0 = performance.now();
    await drawFrame(ctx, f.blob, w, h);
    t += f.dur;
    if (onProgress) onProgress(t / total);
    await sleep(Math.max(0, f.dur - (performance.now() - t0)));
  }
  await sleep(120);
  rec.stop();
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  const type = mime.split(';')[0];
  return { blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm', type };
}
