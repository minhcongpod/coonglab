// Clip hậu trường: luôn dài 12 giây = 10 giây hậu trường + 2 giây ảnh thành phẩm, các đoạn mờ chồng vào nhau.
// Cách chính (H264Ring): nén H.264 bằng chip ngay khi chụp, mỗi ô giữ vài giây trước lúc bấm (keepFor). Ở trang Xuất, makeClip giải nén,
// chia thời lượng cho từng đoạn (plan), nén lại thành 12 giây. Lỗi ở bước này thì ghép thẳng các đoạn như cũ.
//   S.slots[i].clip = { w, h, desc, color, chunks }
// Dự phòng cho máy không có WebCodecs: giữ ảnh JPEG rồi quay lại canvas bằng MediaRecorder.
//   S.slots[i].clip = { frames: [Blob JPEG], fps }
import { muxMp4 } from './mp4.js';
import { freeCanvas, newCanvas, sleep } from './util.js';

export const CLIP_MS = 2000; // cách dự phòng: mỗi ô giữ 2 giây
// Số giây giữ lại trước mỗi lần chụp theo số ảnh của khung: dư hơn phần cần dùng để bù cho đoạn khác bị ngắn
export const keepFor = (n) => (n <= 1 ? 10500 : n === 2 ? 8000 : n <= 4 ? 5000 : 4000);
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
  if (blob instanceof HTMLCanvasElement) { ctx.drawImage(blob, 0, 0, w, h); return; }
  const bm = await createImageBitmap(blob);
  // phủ kín khung (cover)
  const s = Math.max(w / bm.width, h / bm.height);
  const dw = bm.width * s, dh = bm.height * s;
  ctx.drawImage(bm, (w - dw) / 2, (h - dh) / 2, dw, dh);
  bm.close();
}

// ===== Dựng clip 12 giây =====
const FPS = 30, TOTAL = 360, XF = 10; // XF: số khung mờ chồng giữa hai đoạn (1/3 giây)
const END = 60 + XF; // ảnh thành phẩm: 2 giây + lúc mờ vào
const FOOT = TOTAL - END; // số khung hậu trường, chưa tính phần đuôi mờ sang ảnh thành phẩm
const SLOW = 1.5; // thiếu hình thì chiếu chậm tối đa 1,5 lần

const secs = (c) => c.chunks.reduce((a, x) => a + x.dur, 0) / 1e6;
// Chia thời lượng: chia đều, đoạn ngắn hụt bao nhiêu thì đoạn dài bù; vẫn thiếu thì chiếu chậm; vẫn thiếu nữa thì phát lại từ đầu.
// Trả về [{ i: đoạn thứ mấy, n: số khung ra, slow }]. Mỗi đoạn góp n - XF khung vì hai đầu chồng lên đoạn bên cạnh.
function plan(durs, foot = FOOT) {
  const ok = durs.map((d, i) => ({ i, d })).filter((x) => Math.floor(x.d * FPS * SLOW) > XF * 2);
  if (!ok.length) return [];
  const sum = ok.reduce((a, x) => a + x.d * FPS, 0), need = foot + XF * ok.length;
  const slow = Math.min(SLOW, Math.max(1, (need + ok.length) / sum));
  const cap = ok.map((x) => Math.floor(x.d * FPS * slow));
  const out = [];
  let left = need;
  // đoạn ngắn nhất nhận trước, phần còn lại chia đều cho các đoạn dài hơn
  const order = cap.map((c, k) => k).sort((a, b) => cap[a] - cap[b]), n = [];
  order.forEach((k, j) => { n[k] = Math.min(cap[k], Math.floor(left / (order.length - j))); left -= n[k]; });
  ok.forEach((x, k) => out.push({ i: x.i, n: n[k], slow }));
  let got = out.reduce((a, x) => a + x.n - XF, 0);
  for (let k = 0; got < foot; k++) { // phát lại
    const src = out[k % ok.length], miss = foot - got;
    if (miss <= XF * 2) { // còn thiếu vài khung: kéo dài đoạn cuối bằng cách giữ hình
      out[out.length - 1] = { ...out[out.length - 1], n: out[out.length - 1].n + miss };
      break;
    }
    const m = Math.min(src.n, miss + XF);
    out.push({ i: src.i, n: m, slow });
    got += m - XF;
  }
  return out;
}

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

// Phần hậu trường: trả về { seg, tail } với tail là các khung cuối, để dành mờ sang ảnh thành phẩm
async function composeFoot(clips, onProgress) {
  if (typeof VideoDecoder === 'undefined') throw new Error('no-decoder');
  const { w, h } = clips[0], durs = clips.map(secs), list = plan(durs);
  if (!list.length) throw new Error('short');
  const cv = newCanvas(w, h), cx = cv.getContext('2d', { alpha: false });
  const out = await writer(w, h);
  let tail = [], made = 0, src = null;
  try {
    for (const p of list) {
      const c = clips[p.i], start = Math.max(0, durs[p.i] - p.n / FPS / p.slow), next = [];
      src = reader(c, start);
      for (let j = 0; j < p.n; j++) {
        const f = await src.next(start + j / FPS / p.slow);
        if (!f) throw new Error('decode');
        const keep = j >= p.n - XF;
        const to = keep ? newCanvas(w, h) : cv, x = keep ? to.getContext('2d', { alpha: false }) : cx;
        x.drawImage(f, 0, 0, w, h);
        if (keep) { next.push(to); continue; }
        if (j < tail.length) { x.globalAlpha = 1 - (j + 1) / (XF + 1); x.drawImage(tail[j], 0, 0); x.globalAlpha = 1; }
        await out.add(cv);
        made++;
        if (onProgress) onProgress(made / FOOT);
      }
      src.close(); src = null;
      tail = next;
    }
    return { seg: await out.end(), tail };
  } catch (e) { if (src) src.close(); out.abort(); tail.forEach(freeCanvas); throw e; } finally { freeCanvas(cv); }
}

// Ảnh thành phẩm nằm gọn trong khung hình, nền là chính ảnh đó làm mờ
function endCard(sheet, w, h) {
  const c = newCanvas(w, h), x = c.getContext('2d', { alpha: false });
  const s = newCanvas(18, Math.max(2, Math.round((18 * h) / w))), sx = s.getContext('2d');
  const k = Math.max(s.width / sheet.width, s.height / sheet.height);
  sx.imageSmoothingQuality = 'high';
  sx.drawImage(sheet, (s.width - sheet.width * k) / 2, (s.height - sheet.height * k) / 2, sheet.width * k, sheet.height * k);
  x.imageSmoothingQuality = 'high';
  x.drawImage(s, 0, 0, w, h);
  freeCanvas(s);
  x.fillStyle = 'rgba(0,0,0,.45)';
  x.fillRect(0, 0, w, h);
  const f = Math.min(w / sheet.width, h / sheet.height) * 0.94, fw = sheet.width * f, fh = sheet.height * f;
  x.drawImage(sheet, (w - fw) / 2, (h - fh) / 2, fw, fh);
  return c;
}
// Phần cuối: ảnh thành phẩm hiện ra. sheet dùng xong là trả bộ nhớ
async function composeEnd({ seg, tail }, sheet) {
  const { w, h } = seg, card = endCard(sheet, w, h), cv = newCanvas(w, h), x = cv.getContext('2d', { alpha: false });
  const out = await writer(w, h);
  try {
    for (let j = 0; j < END; j++) {
      x.drawImage(card, 0, 0);
      if (j < tail.length) { x.globalAlpha = 1 - (j + 1) / (XF + 1); x.drawImage(tail[j], 0, 0); x.globalAlpha = 1; }
      await out.add(cv);
    }
    return await out.end();
  } catch (e) { out.abort(); throw e; } finally { [card, cv, sheet].forEach(freeCanvas); }
}

// Tạo clip. job: { clips, p: tiến độ 0..1, foot: phần hậu trường đã dựng, dùng lại khi chỉ đổi khung / chữ / bộ lọc }
// sheet(): canvas ảnh ghép hiện tại
export async function makeClip(job, sheet) {
  const clips = await clipsReady(job.clips);
  if (!clips.length) throw new Error('empty');
  if (!clips[0].chunks) return recordClip(clips, await sheet(), (p) => { job.p = p; });
  const mp4 = (list) => ({ blob: muxMp4(list), ext: 'mp4', type: 'video/mp4' });
  try {
    if (!job.foot) job.foot = composeFoot(clips, (p) => { job.p = p * 0.9; });
    const foot = await job.foot;
    const end = await composeEnd(foot, await sheet());
    job.p = 1;
    return mp4([foot.seg, end]);
  } catch (e) {
    console.warn('[clip]', e);
    job.foot = null;
    return mp4(clips); // ghép thẳng như cũ
  }
}

// Dự phòng: danh sách hình theo thời gian, cũng đủ 12 giây (không mờ chồng)
function timeline(clips, sheet) {
  const base = [], room = 10000;
  clips.forEach((c) => {
    const d = 1000 / (c.fps || CLIP_FPS), n = Math.max(3, Math.ceil(room / clips.length / d));
    c.frames.slice(-n).forEach((f) => base.push({ img: f, dur: d }));
  });
  const slow = Math.min(SLOW, Math.max(1, room / base.reduce((a, f) => a + f.dur, 0))), out = [];
  for (let t = 0, i = 0; t < room; i++) { const f = base[i % base.length], dur = f.dur * slow; out.push({ img: f.img, dur }); t += dur; }
  if (sheet) for (let i = 0; i < 40; i++) out.push({ img: sheet, dur: 50 });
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
    const { w, h } = await outSize(clips), tl = timeline(clips, endCard(await sheet(), w, h));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    while (!stop && canvas.isConnected) {
      for (const f of tl) {
        if (stop || !canvas.isConnected) return;
        const t0 = performance.now();
        await drawFrame(ctx, f.img, w, h);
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

// Dự phòng cho máy không có WebCodecs: quay lại canvas theo thời gian thực (12 giây)
async function recordClip(clips, sheet, onProgress) {
  const mime = pickMime();
  if (!mime) throw new Error('no-recorder');
  const { w, h } = await outSize(clips);
  const cv = newCanvas(w, h);
  const ctx = cv.getContext('2d');
  const tl = timeline(clips, endCard(sheet, w, h));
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
    await drawFrame(ctx, f.img, w, h);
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
