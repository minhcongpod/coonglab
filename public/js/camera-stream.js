// Luồng camera: mở, đổi trước / sau, tạm tắt, tắt hẳn và đèn flash. Không đụng tới giao diện.
import { S } from './state.js';
import { isIOS, STANDALONE } from './fit.js';

let stream = null;
export let facing = 'user'; // 'user' | 'environment'
export let opening = null; // đang mở camera: Promise, xong thì null

// iPhone, app ghim ra màn hình chính: hệ thống không nhớ quyền camera, xin lại là hỏi lại.
// Nên chỉ mở camera một lần cho mỗi lần mở app: rời màn chụp thì tạm tắt hình chứ không đóng hẳn.
const KEEP = isIOS && STANDALONE;
const videoTrack = () => (stream ? stream.getVideoTracks()[0] : null);
export const alive = () => !!videoTrack() && videoTrack().readyState === 'live';
function stopStream(st) { if (st) st.getTracks().forEach((t) => t.stop()); }
const PARK_MS = 90000; // rời màn chụp quá lâu thì tắt hẳn camera cho đỡ nóng máy, lần sau iPhone hỏi quyền lại
let parkTimer = 0;
export function parkStream() {
  setTorch(false);
  if (KEEP && alive() && S.view !== 'export') {
    videoTrack().enabled = false;
    clearTimeout(parkTimer);
    parkTimer = setTimeout(() => { stopStream(stream); stream = null; }, PARK_MS);
    return;
  }
  stopStream(stream);
  stream = null;
}

// Tắt hẳn camera (trang Xuất): đồng hồ iPhone hết đỏ. Quay lại chụp thì mở lại, app ghim có thể bị hỏi quyền lần nữa.
export function stopCamera() {
  clearTimeout(parkTimer);
  setTorch(false);
  stopStream(stream);
  stream = null;
}

// ----- đèn flash (torch) của camera sau: chỉ lóe lúc chụp -----
let torchOn = false;
export function torchable() {
  const tr = videoTrack();
  if (!tr || !tr.getCapabilities) return false;
  const c = tr.getCapabilities().torch;
  return c === true || (Array.isArray(c) && c.includes(true));
}
let torchRun = 0;
// iPhone có lúc nhận lệnh mà đèn không sáng (camera vừa mở, khai báo thiếu) nên gửi lại vài lần, theo 2 cách
export async function setTorch(on) {
  const run = ++torchRun, tr = videoTrack();
  if (!tr || (!on && !torchOn)) return torchOn;
  const send = async (c) => { try { await tr.applyConstraints(c); return true; } catch (e) { return false; } };
  const keep = tr.getConstraints ? tr.getConstraints() : {};
  const full = { ...keep, advanced: [{ torch: on }] }, bare = { advanced: [{ torch: on }] };
  torchOn = on;
  const a = await send(full), b = a || await send(bare);
  if (run !== torchRun) return torchOn;
  if (!b) torchOn = false;
  [300, 1000].forEach((ms, i) => setTimeout(() => {
    if (run !== torchRun || tr !== videoTrack() || tr.readyState !== 'live') return;
    send(i ? bare : full).then((ok) => { if (ok && run === torchRun) torchOn = on; });
  }, ms));
  return torchOn;
}

// ----- mở camera trước / sau -----
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1920 } };
const gum = (video) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...video, ...SIZE, frameRate: { ideal: 30 } } });
const sideOf = (st) => {
  const tr = st.getVideoTracks()[0];
  const f = tr.getSettings ? tr.getSettings().facingMode : '';
  if (f === 'environment' || f === 'user') return f;
  return /back|rear|environment|sau/i.test(tr.label) ? 'environment' : 'user';
};
const isDenied = (e) => e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
// Trả về luồng của đúng camera cần; không có camera đó thì ném lỗi 'no-side'
async function openSide(side) {
  let st = null;
  try { st = await gum({ facingMode: { exact: side } }); } catch (e) {
    if (isDenied(e)) throw e;
    if (side === 'user') st = await gum({ facingMode: { ideal: 'user' } }); // máy tính: webcam không báo trước hay sau
  }
  if (st && (side === 'user' || sideOf(st) === side)) return st;
  stopStream(st);
  // máy không hiểu facingMode: tìm camera sau theo tên
  const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  const back = cams.filter((d) => /back|rear|environment|sau/i.test(d.label));
  if (!back.length) throw new Error('no-side');
  return gum({ deviceId: { exact: back[0].deviceId } });
}

/**
 * Gắn camera vào khung ngắm.
 * @param {HTMLVideoElement} video
 * @param {'user'|'environment'} side
 * @returns {Promise<'ok'|'denied'|'none'|'gone'>} gone: đã rời màn chụp trong lúc chờ
 */
export async function startStream(video, side = facing) {
  while (opening) await opening;
  if (!video.isConnected) return 'gone';
  let done;
  opening = new Promise((ok) => { done = ok; });
  try { return await openInto(video, side); } catch (e) { return isDenied(e) ? 'denied' : 'none'; } finally { opening = null; done(); }
}
async function openInto(video, side) {
  clearTimeout(parkTimer);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'none';
  if (!alive() || side !== facing) await switchTo(side);
  if (!video.isConnected) { parkStream(); return 'gone'; }
  videoTrack().enabled = true;
  if (video.srcObject !== stream) video.srcObject = stream;
  await video.play().catch(() => {});
  return 'ok';
}
async function switchTo(side) {
  const old = stream;
  torchOn = false;
  // iPhone: mở camera mới rồi mới tắt camera cũ thì không bị hỏi quyền lại. Máy khác thường không mở được 2 camera cùng lúc.
  if (!isIOS) { stopStream(old); stream = null; }
  try {
    stream = await openSide(side);
    if (isIOS) stopStream(old);
    facing = side;
  } catch (e) {
    if (side === facing || isDenied(e)) throw e;
    // không có camera kia: giữ camera đang dùng
    stream = isIOS && old && old.getVideoTracks()[0].readyState === 'live' ? old : await openSide(facing);
  }
}
// Máy ngắt đèn khi app xuống nền
export const torchLost = () => { torchOn = false; };
