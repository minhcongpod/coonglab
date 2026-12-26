// Clip hậu trường: nối tiếp những giây ngay trước mỗi lần chụp hẹn giờ 5 giây của các ảnh trong kho, cuối cùng các ảnh chồng lên nhau rồi thành bản in.
// Nhịp (mỗi cảnh, đoạn kết dài bao lâu) do clip-plan.js tính, đèn flash và đoạn kết do clip-fx.js vẽ.
// Mỗi cảnh tiến gần nhẹ (PUSH), cảnh trước hoà vào cảnh sau trong 0,3 giây dưới ánh flash.
// Cách chính (H264Ring): nén H.264 bằng chip ngay khi chụp. Ở trang Xuất, makeClip giải nén, cắt phần cuối mỗi đoạn, nén lại
// thành một file. Lỗi ở bước này thì ghép thẳng các đoạn.
//   S.slots[i].clip = { w, h, desc, color, chunks }
// Dự phòng cho máy không có WebCodecs: giữ ảnh JPEG rồi quay lại canvas bằng MediaRecorder.
//   S.slots[i].clip = { frames: [Blob JPEG], fps }
import { muxMp4 } from './mp4.js';
import { KEEP, clipPlan, shotSecs } from './clip-plan.js';
import { drawFlash, flashOf, outro } from './clip-fx.js';
import { freeCanvas, newCanvas, sleep } from './util.js';

export const CLIP_MS = KEEP * 1000; // giữ mấy giây trước lúc chụp
export const CLIP_FPS = 15; // chỉ cho cách dự phòng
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

async function drawFrame(ctx, { img: blob, zoom = 1, flash = 0 }, w, h) {
  if (typeof blob === 'function') { ctx.drawImage(blob(), 0, 0, w, h); return; } // đoạn kết, xem outro
  const bm = await createImageBitmap(blob);
  // phủ kín khung (cover)
  const s = Math.max(w / bm.width, h / bm.height) * zoom;
  const dw = bm.width * s, dh = bm.height * s;
  ctx.drawImage(bm, (w - dw) / 2, (h - dh) / 2, dw, dh);
  bm.close();
  drawFlash(ctx, w, h, flash);
}

// ===== Dựng clip =====
const FPS = 30;
const PUSH = 0.12; // mỗi cảnh tiến gần thêm 12% (POD thấy 6% còn ít, 26/12/2026)
const secs = (c) => (c.chunks ? c.chunks.reduce((a, x) => a + x.dur, 0) / 1e6 : c.frames.length / (c.fps || CLIP_FPS));
const planOf = (clips, kho) => clipPlan(clips.map(secs), kho, clips[0].chunks ? FPS : CLIP_FPS);

// Giờ của từng khung hình (µs). Giờ ghi lúc quay lệch vài ms theo nhịp màn hình, chiếu lại thành khung lặp, khung mất:
// tìm nhịp đều của camera rồi xếp từng khung vào đúng nhịp đó. Chỗ máy bỏ khung thì vẫn chừa trống.
export function evenTimes(durs) {
  const raw = [];
  durs.reduce((t, d) => { raw.push(t); return t + d; }, 0);
  if (raw.length < 6) return { ts: raw, step: durs[0] || 33333 };
  const mid = [...durs].sort((a, b) => a - b)[durs.length >> 1], near = durs.filter((d) => d > mid * 0.4 && d < mid * 1.6);
  let step = near.reduce((a, b) => a + b, 0) / near.length;
  const std = [1e6 / 60, 1e6 / 30, 1e6 / 25, 1e6 / 24].find((s) => Math.abs(step / s - 1) < 0.05);
  if (std) step = std;
  const off = raw.map((t) => ((t / step + 0.5) % 1) - 0.5).sort((a, b) => a - b)[raw.length >> 1]; // lệch pha thường gặp nhất
  let at = -1;
  return { ts: raw.map((t) => { at = Math.max(at + 1, Math.round(t / step - off)); return at * step; }), step };
}

// Giải nén một đoạn từ giây start: next(t) trả về khung hình tại giây t (VideoFrame, không được đóng).
// Camera chậm hơn clip (thiếu sáng, máy yếu) thì mix() cho biết khung kế tiếp và phần trộn vào, để chuyển động vẫn liền
function reader(c, start) {
  const { ts, step } = evenTimes(c.chunks.map((x) => x.dur));
  let k = 0;
  c.chunks.forEach((x, i) => { if (x.key && ts[i] <= start * 1e6 + 1) k = i; });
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
    async mix(sec) {
      if (step < 1e6 / 27 || !cur || (!got.length && !(await fill()))) return null;
      const gap = got[0].timestamp - cur.timestamp, p = (sec * 1e6 - cur.timestamp) / gap;
      return gap < step * 2.5 && p > 0.1 ? { f: got[0], p: Math.min(1, p) } : null;
    },
    close() { if (cur) cur.close(); got.forEach((f) => f.close()); got.length = 0; if (dec.state !== 'closed') dec.close(); },
  };
}

// Bộ nén 30 hình/giây đều nhau, gom thành một đoạn cho muxMp4. film: hình nhỏ mỗi FILM khung, cho thanh cắt clip
const FILM = 10;
async function writer(w, h) {
  const cfg = await h264Config(w, h);
  if (!cfg) throw new Error('no-encoder');
  const seg = { w, h, desc: null, color: null, chunks: [], film: [] };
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
    // cv: canvas hoặc VideoFrame. film: hình để làm hình nhỏ, không đưa thì thôi
    async add(cv, film) {
      while (enc.encodeQueueSize > 6 && !err) await sleep(4);
      if (err) throw err;
      const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      try { enc.encode(f, { keyFrame: i % FPS === 0 }); } finally { f.close(); }
      if (film && i % FILM === 0) {
        const c = newCanvas(Math.round(144 * w / h), 144);
        c.getContext('2d', { alpha: false }).drawImage(film, 0, 0, c.width, c.height);
        seg.film.push(c);
      }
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

// Lúc bấm chụp của từng cảnh trên clip (giây): flash chớp ở giữa chỗ hai cảnh hoà vào nhau, tấm cuối thì đúng lúc hết hậu trường
function popsOf({ shots, fade }) {
  let t = 0;
  return shots.map((s, k) => { t += s - (k < shots.length - 1 ? fade : 0); return k < shots.length - 1 ? t + fade / 2 : t; });
}

// Phần hậu trường: những giây cuối của từng đoạn theo plan, hoà vào nhau
async function composeFoot(clips, plan, onProgress) {
  if (typeof VideoDecoder === 'undefined') throw new Error('no-decoder');
  const { w, h } = clips[0], cv = newCanvas(w, h), cx = cv.getContext('2d', { alpha: false });
  const lit = newCanvas(w, h), lx = lit.getContext('2d', { alpha: false }), pops = popsOf(plan); // lit: hình có flash, giữ cv sạch
  const out = await writer(w, h);
  const lens = plan.shots.map((s) => Math.round(s * FPS)), F = Math.round(plan.fade * FPS);
  const all = lens.reduce((a, n) => a + n, 0) - F * (clips.length - 1);
  const open = (k) => { const start = Math.max(0, secs(clips[k]) - plan.shots[k]); return { k, start, r: reader(clips[k], start) }; };
  // vẽ khung thứ j của một cảnh, đè lên hình đang có với độ đậm a
  const paint = async ({ k, start, r }, j, a) => {
    const t = start + j / FPS;
    const f = await r.next(t);
    if (!f) throw new Error('decode');
    const z = 1 + (PUSH * j) / lens[k], box = [(w - w * z) / 2, (h - h * z) / 2, w * z, h * z];
    cx.globalAlpha = a;
    cx.drawImage(f, ...box);
    const m = a === 1 && await r.mix(t);
    if (m) { cx.globalAlpha = m.p; cx.drawImage(m.f, ...box); }
    cx.globalAlpha = 1;
  };
  let made = 0, cur = null, prev = null;
  try {
    for (let k = 0; k < clips.length; k++) {
      cur = open(k);
      const n = lens[k] - (k < clips.length - 1 ? F : 0); // phần cuối cảnh nằm chung với đầu cảnh sau
      for (let j = 0; j < n; j++) {
        if (prev && j < F) {
          await paint(prev, lens[k - 1] - F + j, 1);
          const p = (j + 1) / (F + 1);
          await paint(cur, j, p * p * (3 - 2 * p));
        } else {
          if (prev) { prev.r.close(); prev = null; }
          await paint(cur, j, 1);
        }
        const v = flashOf(pops, made / FPS);
        if (v) { lx.drawImage(cv, 0, 0); drawFlash(lx, w, h, v); }
        await out.add(v ? lit : cv, cv);
        if (onProgress) onProgress(++made / all);
      }
      if (prev) prev.r.close();
      prev = cur; cur = null;
    }
    prev.r.close(); prev = null;
    const seg = await out.end();
    seg.last = cv; // hình cuối: làm nền cho đoạn kết
    return seg;
  } catch (e) { [cur, prev].forEach((x) => x && x.r.close()); out.abort(); freeCanvas(cv); throw e; } finally { freeCanvas(lit); }
}

async function composeEnd({ w, h, last }, plan, parts) {
  const card = outro(parts, w, h, plan, last), out = await writer(w, h);
  try {
    for (let j = 0; j < Math.round(plan.end * FPS); j++) { const cv = card.at(j / FPS); await out.add(cv, cv); }
    return await out.end();
  } catch (e) { out.abort(); throw e; } finally { card.free(); }
}
// Chỉ giữ khoảng sec giây cuối, bắt đầu từ khung khoá
function cut(c, sec) {
  let left = secs(c), k = 0;
  c.chunks.forEach((x, i) => { if (x.key && left >= sec - 0.02) k = i; left -= x.dur / 1e6; });
  return { ...c, chunks: c.chunks.slice(k) };
}

const mp4 = (segs) => ({ blob: muxMp4(segs), ext: 'mp4', type: 'video/mp4', segs });
// Tạo clip. job: { clips, kho: số ảnh trong kho, p: tiến độ 0..1, foot: phần hậu trường đã dựng, dùng lại khi chỉ đổi khung / chữ / bộ lọc }
// parts(): bản in và từng ảnh trong khung lúc này (outroParts)
export async function makeClip(job, parts) {
  const clips = await clipsReady(job.clips);
  if (!clips.length) throw new Error('empty');
  if (!clips[0].chunks) return recordClip(clips, job.kho, await parts(), (p) => { job.p = p; });
  try {
    if (!job.foot) job.foot = composeFoot(clips, planOf(clips, job.kho), (p) => { job.p = p * 0.9; });
    const foot = await job.foot, now = await parts();
    const end = await composeEnd(foot, planOf(clips, job.kho), now);
    job.p = 1;
    return mp4([foot, end]);
  } catch (e) {
    console.warn('[clip]', e);
    job.foot = null;
    return mp4(clips.map((c) => cut(c, shotSecs(job.kho)))); // ghép thẳng các đoạn đã ghi
  }
}

// ----- cắt clip (thanh cắt ở trang Xuất) -----
// Lấy giây s tới giây e của một đoạn. Video chỉ bắt đầu được từ khung khoá: đầu đoạn rơi vào giữa hai khung khoá thì nén lại
// đúng khúc lẻ đó (dưới 1 giây), phần sau giữ nguyên nên cắt xong ngay và không giảm nét
async function slice(seg, s, e) {
  const at = [];
  seg.chunks.reduce((t, c) => { at.push(t); return t + c.dur / 1e6; }, 0);
  const from = (v) => { const i = at.findIndex((t) => t >= v - 0.01); return i < 0 ? at.length : i; };
  const i0 = from(s), i1 = from(e), all = seg.chunks;
  if (i0 >= i1) return [];
  if (all[i0].key) return [{ ...seg, chunks: all.slice(i0, i1) }];
  let k = i0;
  while (k < i1 && !all[k].key) k++;
  let r = null, out = null;
  try {
    out = await writer(seg.w, seg.h);
    r = reader(seg, at[i0]);
    for (let i = i0; i < k; i++) await out.add(await r.next(at[i]));
    const head = await out.end();
    head.chunks.forEach((c, i) => { c.dur = all[i0 + i].dur; });
    return k < i1 ? [head, { ...seg, chunks: all.slice(k, i1) }] : [head];
  } catch (err) { // máy không nén lại được: lùi về khung khoá trước đó
    if (out) out.abort();
    let b = i0;
    while (b && !all[b].key) b--;
    return [{ ...seg, chunks: all.slice(b, i1) }];
  } finally { if (r) r.close(); }
}
// Clip để lưu, đã cắt theo job.range ({ a, b }: giây; không có thì cả clip)
export async function cutClip(job, parts) {
  const r = await job.promise, cutTo = job.range;
  if (!cutTo) return r;
  if (!r.segs) { const clips = await clipsReady(job.clips); return recordClip(clips, job.kho, await parts(), (p) => { job.p = p; }, cutTo); }
  const list = [];
  let t = 0;
  for (const seg of r.segs) {
    const len = secs(seg), s = Math.max(0, cutTo.a - t), e = Math.min(len, cutTo.b - t);
    if (e > s) list.push(...await slice(seg, s, e));
    t += len;
  }
  return mp4(list);
}

// Dự phòng: danh sách hình theo thời gian, cùng nhịp với cách chính
function timeline(clips, kho, parts, w, h) {
  const plan = planOf(clips, kho), card = () => outro(parts, w, h, plan);
  let end = card(), last = -1;
  const out = clips.flatMap((c, k) => {
    const dur = 1000 / (c.fps || CLIP_FPS), use = c.frames.slice(-Math.max(1, Math.round((plan.shots[k] * 1000) / dur)));
    return use.map((img, j) => ({ img, dur, zoom: 1 + (PUSH * j) / use.length, flash: k ? flashOf([0], (j * dur) / 1000) : 0 }));
  });
  for (let i = 0; i < Math.round(plan.end * 20); i++) out.push({ img: () => { if (i < last) end = card(); last = i; return end.at(i / 20); }, dur: 50 }); // xem trước chạy lặp lại, hoặc khách kéo ngược: vẽ lại từ đầu
  return out;
}

// Xem trước lặp lại trong khung view. job.promise: clip hoàn chỉnh; chưa xong thì phát tạm đoạn đầu, kèm phần trăm.
// on.ready(giây, hình nhỏ): xem và cắt được rồi · on.tick(giây, đang chạy): mỗi khung hình
// Trả về { stop, toggle, pause, play, seek(giây) }. Chỉ phát trong khoảng job.range
export function playPreview(view, job, parts, on) {
  const canvas = view.querySelector('canvas');
  let stop = false, now = canvas, final = false, raf = 0;
  let dur = 0, playing = true, want = -1; // want: giây đang chờ tua tới
  const urls = [], range = () => job.range || { a: 0, b: dur };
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
      v.onloadeddata = null;
      if (stop || !now.isConnected || mine !== final) return;
      v.style.cssText = now.style.cssText;
      now.replaceWith(v);
      now = v;
      if (mine) ready(); else v.play().catch(() => {});
    };
    v.load();
  };
  // iPhone tua chậm: xong lần trước mới tua lần sau, luôn tới chỗ mới nhất
  const jump = () => { if (want >= 0 && !now.seeking) { now.currentTime = want; want = -1; } };
  let film = null;
  function ready() {
    const v = now;
    v.addEventListener('seeked', jump);
    on.ready(dur, film);
    if (job.range) v.currentTime = range().a;
    if (playing) v.play().catch(() => { playing = false; }); // máy đang tiết kiệm pin không cho tự phát
    const loop = () => {
      if (stop) return;
      const { a, b } = range();
      v.loop = !job.range;
      if (playing && want < 0 && !v.seeking && (v.currentTime >= b - 0.02 || v.currentTime < a - 0.1 || v.ended)) { v.currentTime = a; v.play().catch(() => {}); }
      on.tick(want >= 0 ? want : v.currentTime, playing);
      raf = requestAnimationFrame(loop);
    };
    loop();
  }
  // dự phòng: tự vẽ từng hình lên canvas
  async function draw(clips) {
    const { w, h } = await outSize(clips), tl = timeline(clips, job.kho, await parts(), w, h), at = [];
    dur = tl.reduce((t, f) => { at.push(t); return t + f.dur / 1000; }, 0);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (stop) return;
    on.ready(dur, null);
    let i = 0;
    while (!stop && canvas.isConnected) {
      const t0 = performance.now(), { a, b } = range(), idx = (t) => Math.max(0, at.filter((x) => x <= t + 0.001).length - 1);
      if (want >= 0) { i = idx(want); want = -1; } else if (!playing) { on.tick(at[i], false); await sleep(40); continue; } else if (i >= tl.length || at[i] >= b - 0.01 || at[i] < a - 0.1) i = idx(a);
      await drawFrame(ctx, tl[i], w, h);
      on.tick(at[i], playing);
      await sleep(Math.max(0, tl[i].dur - (performance.now() - t0)));
      if (playing && want < 0) i++;
    }
  }
  (async () => {
    const clips = await clipsReady(job.clips);
    if (!clips.length || stop) return;
    if (!clips[0].chunks) { await draw(clips); return; }
    const note = document.createElement('div'), say = () => { note.textContent = `Đang ghép clip ${Math.round(job.p * 100)}%`; };
    note.className = 'xp-wait';
    const tick = setInterval(say, 200);
    const done = job.promise.then((r) => {
      final = true;
      dur = r.segs.reduce((t, s) => t + secs(s), 0);
      film = r.segs.flatMap((s) => s.film || []);
      if (!stop) show(r.blob);
    }).catch(() => {}).finally(() => { clearInterval(tick); note.remove(); });
    await Promise.race([done, sleep(150)]);
    if (!final && !stop) { say(); view.append(note); show(muxMp4(clips.slice(0, 1))); }
  })().catch(() => {});
  const video = () => now !== canvas && final;
  const ctl = {
    play() { playing = true; if (video()) { const { a, b } = range(); if (now.currentTime >= b - 0.05 || now.currentTime < a) now.currentTime = a; now.play().catch(() => { playing = false; }); } },
    pause() { playing = false; if (video()) now.pause(); },
    toggle() { if (playing) ctl.pause(); else ctl.play(); },
    seek(t) { want = Math.max(0, Math.min(dur - 0.04, t)); if (video()) jump(); },
    isPlaying: () => playing,
    stop() {
      stop = true;
      cancelAnimationFrame(raf);
      if (now !== canvas) { now.pause(); now.removeAttribute('src'); now.load(); } // trả bộ giải mã video
      urls.forEach((u) => URL.revokeObjectURL(u));
    },
  };
  return ctl;
}

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  const list = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}
export const canEncode = (clips) => clips.some((c) => c.chunks) || !!pickMime() && !!HTMLCanvasElement.prototype.captureStream;

// Dự phòng cho máy không có WebCodecs: quay lại canvas theo thời gian thực
async function recordClip(clips, kho, parts, onProgress, range) {
  const mime = pickMime();
  if (!mime) throw new Error('no-recorder');
  const { w, h } = await outSize(clips);
  const cv = newCanvas(w, h);
  const ctx = cv.getContext('2d');
  let tl = timeline(clips, kho, parts, w, h), sum = 0;
  if (range) tl = tl.filter((f) => { const x = sum + 0.001; sum += f.dur / 1000; return x >= range.a && x < range.b; });
  await drawFrame(ctx, tl[0], w, h);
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
    await drawFrame(ctx, f, w, h);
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
