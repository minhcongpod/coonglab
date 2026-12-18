// Clip hậu trường: mỗi ô ảnh chụp bằng camera giữ ~2 giây khung hình trước lúc bấm chụp
// (S.slots[i].clip = { frames: [Blob JPEG], fps }). Ở bảng Xuất, ghép các đoạn theo thứ tự ô
// thành một video: xem trước ngay trên canvas, khi Lưu/Chia sẻ thì quay lại canvas bằng MediaRecorder.

export const CLIP_MS = 2000;
export const CLIP_FPS = 12;

export function collectClips(slots) {
  return slots.filter((s) => s && s.photo && s.clip && (s.clip.pending || s.clip.frames.length > 2)).map((s) => s.clip);
}
// Đợi các đoạn đang nén xong (thường < 1 giây)
export async function clipsReady(clips) {
  for (let i = 0; i < 100 && clips.some((c) => c.pending); i++) await sleep(50);
  return clips.filter((c) => c.frames.length > 2);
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

// Xem trước lặp lại trên canvas; trả về hàm dừng
export function playPreview(canvas, clips0) {
  let stop = false;
  (async () => {
    const clips = await clipsReady(clips0);
    if (!clips.length) return;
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
  return () => { stop = true; };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  const list = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}
export const canEncode = () => !!pickMime() && !!HTMLCanvasElement.prototype.captureStream;

// Quay lại clip thành file video (thời gian thực: 4 đoạn ≈ 8 giây). onProgress(0..1)
export async function encodeClip(clips0, onProgress) {
  const clips = await clipsReady(clips0);
  if (!clips.length) throw new Error('empty');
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
