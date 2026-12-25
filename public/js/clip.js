// Clip hậu trường: nối tiếp những giây ngay trước mỗi lần chụp của mọi ảnh trong kho, cuối cùng dừng ở tấm vừa chụp rồi lùi ra thành bản in.
// Hết mỗi cảnh thì đứng hình một nhịp ở tấm vừa chụp. Nhịp (mỗi cảnh, bản in dài bao lâu) do clip-plan.js tính. Mỗi cảnh tiến gần nhẹ (PUSH), các cảnh cắt thẳng, không hiệu ứng chuyển cảnh.
// Cách chính (H264Ring): nén H.264 bằng chip ngay khi chụp. Ở trang Xuất, makeClip giải nén, cắt phần cuối mỗi đoạn, nén lại
// thành một file. Lỗi ở bước này thì ghép thẳng các đoạn.
//   S.slots[i].clip = { w, h, desc, color, chunks }
// Dự phòng cho máy không có WebCodecs: giữ ảnh JPEG rồi quay lại canvas bằng MediaRecorder.
//   S.slots[i].clip = { frames: [Blob JPEG], fps }
import { muxMp4 } from './mp4.js';
import { clipPlan } from './clip-plan.js';
import { freeCanvas, newCanvas, sleep } from './util.js';

export const CLIP_MS = 2000; // giữ mấy giây trước lúc chụp. Cách chính giữ lâu hơn khi khung ít ảnh (keepSecs trong clip-plan.js)
export const CLIP_FPS = 20; // chỉ cho cách dự phòng
const BITRATE = 6_000_000;
const KEY_MS = 500; // khoảng cách khung khoá: clip chỉ bắt đầu được từ khung khoá

const enough = (c) => (c.chunks ? c.chunks.length > 5 : c.frames.length > 2);
export function collectClips(slots) {
  return slots.filter((s) => s && s.photo && s.clip && (s.clip.pending || enough(s.clip))).map((s) => s.clip);
}
// Đợi các đoạn đang nén xong (thường < 1 giây)
async function clipsReady(clips) {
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

// Nén liên tục, chỉ giữ mấy giây gần nhất (keep, tính bằng ms)
export class H264Ring {
  constructor(cfg) { this.cfg = cfg; this.keep = CLIP_MS; this.list = []; this.t0 = performance.now(); this.open(); }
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
    const from = this.list[this.list.length - 1].ts - (this.keep + 300) * 1000;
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
    const from = end - this.keep * 1000;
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
  clear() { this.list = []; this.lastKey = -1e9; }
  close() { if (this.enc.state !== 'closed') this.enc.close(); this.list = []; }
}

// Kích thước video theo đoạn đầu (số chẵn để encoder H.264 nhận)
async function outSize(clips) {
  const bm = await createImageBitmap(clips[0].frames[0]);
  const w = Math.round(bm.width / 2) * 2, h = Math.round(bm.height / 2) * 2;
  bm.close();
  return { w, h };
}

async function drawFrame(ctx, blob, w, h, zoom = 1) {
  if (typeof blob === 'function') { ctx.drawImage(blob(), 0, 0, w, h); return; } // bản in, xem endCard
  const bm = await createImageBitmap(blob);
  // phủ kín khung (cover)
  const s = Math.max(w / bm.width, h / bm.height) * zoom;
  const dw = bm.width * s, dh = bm.height * s;
  ctx.drawImage(bm, (w - dw) / 2, (h - dh) / 2, dw, dh);
  bm.close();
}

// ===== Dựng clip =====
const FPS = 30;
const PUSH = 0.06; // mỗi cảnh tiến gần thêm 6%
const secs = (c) => (c.chunks ? c.chunks.reduce((a, x) => a + x.dur, 0) / 1e6 : c.frames.length / (c.fps || CLIP_FPS));
const tail = (clips) => clips[clips.length - 1]; // đoạn cuối: bản in lùi ra từ tấm này
const planOf = (clips) => clipPlan(clips.map(secs), clips[0].chunks ? FPS : CLIP_FPS);

// Giải nén một đoạn từ giây start: next(t) trả về khung hình tại giây t (VideoFrame, không được đóng)
function reader(c, start) {
  const ts = [];
  let t = 0, k = 0;
  c.chunks.forEach((x, i) => { ts.push(t); if (x.key && t <= start * 1e6 + 1) k = i; t += x.dur; });
  const got = [];
  let fed = k, recv = 0, err = null, wake = null, ended = false, cur = null;
  const ping = () => { if (wake) { const w = wake; wake = null; w(); } };
  const dec = new VideoDecoder({
    output: (f) => { recv++; got.push(f); ping(); },
    error: (e) => { err = e; ping(); },
  });
  const hex = [...c.desc.slice(1, 4)].map((v) => v.toString(16).padStart(2, '0')).join('');
  dec.configure({ codec: `avc1.${hex}`, description: c.desc, codedWidth: c.w, codedHeight: c.h, optimizeForLatency: true, ...(c.color ? { colorSpace: c.color } : {}) });
  const fill = async () => { // có thêm ít nhất một khung, hoặc hết đoạn
    while (!got.length && !err) {
      if (fed < c.chunks.length && fed - k - recv < 10) {
        const x = c.chunks[fed];
        dec.decode(new EncodedVideoChunk({ type: x.key ? 'key' : 'delta', timestamp: Math.round(ts[fed]), duration: Math.round(x.dur), data: x.data }));
        fed++;
        await Promise.race([new Promise((r) => { wake = r; }), sleep(0)]);
      } else if (fed >= c.chunks.length) {
        if (ended) return false;
        ended = true;
        await dec.flush();
      } else await Promise.race([new Promise((r) => { wake = r; }), sleep(200)]);
    }
    if (err) throw err;
    return true;
  };
  return {
    async next(sec) {
      const us = sec * 1e6 + 500;
      while (true) {
        if (!got.length && !(await fill())) break;
        if (cur && got[0].timestamp > us) break;
        if (cur) cur.close();
        cur = got.shift();
        if (cur.timestamp > us) break;
      }
      return cur;
    },
    close() { if (cur) cur.close(); got.forEach((f) => f.close()); got.length = 0; if (dec.state !== 'closed') dec.close(); },
  };
}

// Bộ nén 30 hình/giây đều nhau, gom thành một đoạn cho muxMp4
async function writer(w, h) {
  const cfg = await h264Config(w, h);
  if (!cfg) throw new Error('no-encoder');
  const seg = { w, h, desc: null, color: null, chunks: [] };
  let err = null, i = 0;
  const enc = new VideoEncoder({
    output: (c, meta) => {
      const dc = meta && meta.decoderConfig;
      if (dc && dc.description && !seg.desc) {
        const d = dc.description;
        seg.desc = d.buffer ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
        seg.color = dc.colorSpace;
      }
      const data = new Uint8Array(c.byteLength);
      c.copyTo(data);
      seg.chunks.push({ data, key: c.type === 'key', dur: 1e6 / FPS });
    },
    error: (e) => { err = e; },
  });
  enc.configure(cfg);
  return {
    async add(cv) {
      while (enc.encodeQueueSize > 6 && !err) await sleep(4);
      if (err) throw err;
      const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      try { enc.encode(f, { keyFrame: i % FPS === 0 }); } finally { f.close(); }
      i++;
    },
    async end() {
      await enc.flush();
      enc.close();
      if (err) throw err;
      if (!seg.desc || seg.chunks.length !== i) throw new Error('lost-frames');
      return seg;
    },
    abort() { if (enc.state !== 'closed') enc.close(); },
  };
}

// Phần hậu trường: những giây cuối của từng đoạn theo plan, nối thẳng vào nhau
async function composeFoot(clips, plan, onProgress) {
  if (typeof VideoDecoder === 'undefined') throw new Error('no-decoder');
  const { w, h } = clips[0], cv = newCanvas(w, h), cx = cv.getContext('2d', { alpha: false });
  const out = await writer(w, h);
  const all = plan.shots.reduce((a, s) => a + s.play + s.still, 0) * FPS;
  let made = 0, src = null;
  try {
    for (const [k, c] of clips.entries()) {
      const { src: use, play, still } = plan.shots[k], n = Math.round((play + still) * FPS), start = Math.max(0, secs(c) - use);
      src = reader(c, start);
      for (let j = 0; j < n; j++) {
        const f = await src.next(start + Math.min(use, (j / FPS) * (use / play))); // hết đoạn thì đứng ở khung cuối
        if (!f) throw new Error('decode');
        const z = 1 + (PUSH * j) / n;
        cx.drawImage(f, (w - w * z) / 2, (h - h * z) / 2, w * z, h * z);
        await out.add(cv);
        if (onProgress) onProgress(++made / all);
      }
      src.close(); src = null;
    }
    return await out.end();
  } catch (e) { if (src) src.close(); out.abort(); throw e; } finally { freeCanvas(cv); }
}

// Bản in: mở đầu đúng tấm vừa chụp (khớp khung hình cuối của hậu trường), rồi máy quay lùi ra tới khi thấy cả bản in trên nền đen, đứng thẳng.
// { cv, spot, near }: xem sheetCanvas. at(giây) vẽ khung hình tại giây đó rồi trả về canvas
function endCard({ cv, spot, near }, w, h, { hold, move }) {
  const c = newCanvas(w, h), x = c.getContext('2d', { alpha: false });
  x.imageSmoothingQuality = 'high';
  const z0 = Math.max(w / spot.w, h / spot.h) * (1 + PUSH), z1 = Math.min(w / cv.width, h / cv.height) * 0.94;
  const x0 = w / 2 - (spot.x + spot.w / 2) * z0, y0 = h / 2 - (spot.y + spot.h / 2) * z0;
  const x1 = (w - cv.width * z1) / 2, y1 = (h - cv.height * z1) / 2;
  let last = -1;
  return {
    at(sec) {
      const p = Math.max(0, Math.min(1, (sec - hold) / (move - hold)));
      const e = (1 - Math.cos(Math.PI * p ** 0.75)) / 2; // vào nhanh, dừng êm
      if (e === last) return c;
      last = e;
      const z = z0 * (z1 / z0) ** e, u = (z0 - z) / (z0 - z1); // lùi đều theo tỉ lệ, quanh một điểm cố định
      const X = x0 + (x1 - x0) * u, Y = y0 + (y1 - y0) * u;
      x.fillStyle = '#000';
      x.fillRect(0, 0, w, h);
      x.drawImage(cv, X, Y, cv.width * z, cv.height * z);
      if (z > 1) x.drawImage(near, X + spot.x * z, Y + spot.y * z, spot.w * z, spot.h * z); // đang phóng to: ô này lấy bản nét
      return c;
    },
    free() { [c, cv, near].forEach(freeCanvas); },
  };
}
// Phần cuối của clip. sheet dùng xong là trả bộ nhớ
async function composeEnd({ w, h }, plan, sheet) {
  const card = endCard(sheet, w, h, plan), out = await writer(w, h);
  try {
    for (let j = 0; j < Math.round(plan.end * FPS); j++) await out.add(card.at(j / FPS));
    return await out.end();
  } catch (e) { out.abort(); throw e; } finally { card.free(); }
}

// Tạo clip. job: { clips, p: tiến độ 0..1, foot: phần hậu trường đã dựng, dùng lại khi chỉ đổi khung / chữ / bộ lọc }
// sheet(clip): bản in hiện tại và chỗ của tấm có đoạn clip đó (sheetCanvas)
export async function makeClip(job, sheet) {
  const clips = await clipsReady(job.clips);
  if (!clips.length) throw new Error('empty');
  if (!clips[0].chunks) return recordClip(clips, await sheet(tail(clips)), (p) => { job.p = p; });
  const mp4 = (list) => ({ blob: muxMp4(list), ext: 'mp4', type: 'video/mp4' });
  const plan = planOf(clips);
  try {
    if (!job.foot) job.foot = composeFoot(clips, plan, (p) => { job.p = p * 0.9; });
    const foot = await job.foot;
    const end = await composeEnd(foot, plan, await sheet(tail(clips)));
    job.p = 1;
    return mp4([foot, end]);
  } catch (e) {
    console.warn('[clip]', e);
    job.foot = null;
    return mp4(clips); // ghép thẳng các đoạn đã ghi
  }
}

// Dự phòng: danh sách hình theo thời gian, cùng nhịp với cách chính
function timeline(clips, plan, sheet, w, h) {
  const card = endCard(sheet, w, h, plan);
  const out = clips.flatMap((c, k) => {
    const dur = 1000 / (c.fps || CLIP_FPS), { src, play, still } = plan.shots[k];
    const use = c.frames.slice(-Math.max(1, Math.round((src * 1000) / dur)));
    return use.map((img, j) => ({ img, dur: (play * 1000) / use.length + (j === use.length - 1 ? still * 1000 : 0), zoom: 1 + (PUSH * j) / use.length }));
  });
  for (let i = 0; i < Math.round(plan.end * 20); i++) out.push({ img: () => card.at(i / 20), dur: 50 });
  return out;
}

// Xem trước lặp lại trong khung view; trả về hàm dừng. job.promise: clip hoàn chỉnh; chưa xong thì phát tạm các đoạn ghép thẳng
export function playPreview(view, job, sheet) {
  const canvas = view.querySelector('canvas');
  let stop = false, now = canvas, final = false;
  const urls = [];
  const show = (blob) => {
    const v = document.createElement('video');
    v.muted = v.loop = v.playsInline = v.autoplay = true;
    v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.className = canvas.className;
    const url = URL.createObjectURL(blob);
    urls.push(url);
    v.src = url;
    const mine = final;
    v.onloadeddata = () => {
      if (stop || !now.isConnected || mine !== final) return;
      v.style.cssText = now.style.cssText;
      now.replaceWith(v);
      now = v;
      v.play().catch(() => {});
    };
    v.load();
  };
  (async () => {
    const clips = await clipsReady(job.clips);
    if (!clips.length || stop) return;
    if (clips[0].chunks) {
      const done = job.promise.then((r) => { final = true; if (!stop) show(r.blob); }).catch(() => {});
      await Promise.race([done, sleep(150)]);
      if (!final && !stop) show(muxMp4(clips));
      return;
    }
    const { w, h } = await outSize(clips), tl = timeline(clips, planOf(clips), await sheet(tail(clips)), w, h);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    while (!stop && canvas.isConnected) {
      for (const f of tl) {
        if (stop || !canvas.isConnected) return;
        const t0 = performance.now();
        await drawFrame(ctx, f.img, w, h, f.zoom);
        await sleep(Math.max(0, f.dur - (performance.now() - t0)));
      }
    }
  })().catch(() => {});
  return () => {
    stop = true;
    if (now !== canvas) { now.pause(); now.removeAttribute('src'); now.load(); } // trả bộ giải mã video
    urls.forEach((u) => URL.revokeObjectURL(u));
  };
}

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  const list = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}
export const canEncode = (clips) => clips.some((c) => c.chunks) || !!pickMime() && !!HTMLCanvasElement.prototype.captureStream;

// Dự phòng cho máy không có WebCodecs: quay lại canvas theo thời gian thực
async function recordClip(clips, sheet, onProgress) {
  const mime = pickMime();
  if (!mime) throw new Error('no-recorder');
  const { w, h } = await outSize(clips);
  const cv = newCanvas(w, h);
  const ctx = cv.getContext('2d');
  const tl = timeline(clips, planOf(clips), sheet, w, h);
  await drawFrame(ctx, tl[0].img, w, h);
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
    await drawFrame(ctx, f.img, w, h, f.zoom);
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
