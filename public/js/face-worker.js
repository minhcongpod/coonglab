// Luồng riêng tìm khuôn mặt hoặc bàn tay (MediaPipe Face Landmarker, Hand Landmarker), để nút bấm và hiệu ứng không phải chờ. Chỉ face.js dùng.
// Đây là worker kiểu cũ (không phải module): MediaPipe nạp phần wasm bằng importScripts, module worker không có hàm này.
let finder = null, last = 0;

async function open({ lib, wasm, model, hand }) {
  const res = await fetch(lib);
  if (!res.ok) throw new Error(`lib ${res.status}`);
  self.exports = {};
  const url = URL.createObjectURL(new Blob([await res.text()], { type: 'text/javascript' })); // jsDelivr trả .cjs với kiểu file mà importScripts không nhận
  importScripts(url);
  URL.revokeObjectURL(url);
  const { FilesetResolver, FaceLandmarker, HandLandmarker } = self.exports, Kind = hand ? HandLandmarker : FaceLandmarker;
  const fs = await FilesetResolver.forVisionTasks(wasm);
  const make = (delegate) => Kind.createFromOptions(fs, { baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', ...(hand ? { numHands: 4 } : { numFaces: 4 }) });
  finder = await make('GPU').catch(() => make('CPU'));
}
// times: chế độ VIDEO bám theo hình trước đó, ảnh lẻ phải chạy vài lượt mới nhận đúng mặt trong ảnh
function find(bitmap, times) {
  let res = null;
  try {
    for (let i = 0; i < times; i++) { last = Math.max(last + 1, performance.now()); res = finder.detectForVideo(bitmap, last); }
  } finally { bitmap.close(); }
  return ((res && (res.faceLandmarks || res.landmarks)) || []).map((pts) => {
    const a = new Float32Array(pts.length * 2);
    pts.forEach((p, k) => { a[k * 2] = p.x; a[k * 2 + 1] = p.y; });
    return a;
  });
}

onmessage = async ({ data }) => {
  const { id } = data;
  try {
    if (data.open) { await open(data.open); postMessage({ id }); return; }
    const faces = find(data.bitmap, data.times);
    postMessage({ id, faces }, faces.map((f) => f.buffer));
  } catch (e) { postMessage({ id, error: String((e && e.message) || e) }); }
};
