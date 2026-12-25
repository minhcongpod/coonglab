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
  const set = { torch: on, ...(wideMin() < 1 ? { zoom: lens } : {}) }; // gửi kèm góc rộng, không thì máy có thể trả về 1x
  const full = { ...keep, advanced: [set] }, bare = { advanced: [set] };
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

// ----- góc rộng: nhỏ hơn 1 là dùng ống kính siêu rộng của máy (iPhone 11 trở lên, camera sau; một số máy Android) -----
let lens = 1, lensBusy = false;
const wideOf = (z) => (z && z.min < 1 && z.max >= 1 ? Math.max(0.5, z.min) : 1);
const capsOf = (x) => { try { return (x && x.getCapabilities && x.getCapabilities()) || {}; } catch (e) { return {}; } };
/** Thu nhỏ nhất được bao nhiêu; 1 là camera này không có góc rộng */
export const wideMin = () => wideOf(capsOf(videoTrack()).zoom);
/** v từ wideMin() tới 1. Gọi dồn dập thì chỉ gửi giá trị mới nhất, máy nhận lệnh khá chậm */
export async function setLens(v) {
  lens = Math.min(1, Math.max(v, wideMin()));
  if (lensBusy || wideMin() === 1) return;
  lensBusy = true;
  try {
    for (let sent = null; sent !== lens;) {
      sent = lens;
      const tr = videoTrack();
      if (!tr) break;
      await tr.applyConstraints({ ...(tr.getConstraints ? tr.getConstraints() : {}), advanced: [{ zoom: sent, ...(torchOn ? { torch: true } : {}) }] });
    }
  } catch (e) { console.warn('[camera] góc rộng', e); } finally { lensBusy = false; }
}
// Camera sau vừa mở không có góc rộng: tìm trong các camera sau của máy cái có (iPhone đặt tên theo ngôn ngữ máy nên xét khả năng, không xét tên)
let wideId; // undefined: chưa tìm, null: máy không có
async function preferWide(st) {
  if (wideId !== undefined || wideOf(capsOf(st.getVideoTracks()[0]).zoom) < 1) return st;
  wideId = null;
  const cam = (await navigator.mediaDevices.enumerateDevices()).find((d) => {
    if (d.kind !== 'videoinput') return false;
    const c = capsOf(d);
    return [].concat(c.facingMode || []).includes('environment') && wideOf(c.zoom) < 1;
  });
  if (!cam) return st;
  wideId = cam.deviceId;
  stopStream(st);
  return gum({ deviceId: { exact: wideId } }).catch(() => { wideId = null; return gum({ facingMode: { exact: 'environment' } }); });
}

// ----- mở camera trước / sau -----
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1920 } };
const SHARP = { width: { ideal: 2560 }, height: { ideal: 1440 } }; // camera ngoài nằm ngang, ô ảnh chỉ lấy khoảng giữa nên cần nét hơn
const gum = (video, size = SIZE) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...video, ...size, frameRate: { ideal: 30 } } });
const sideOf = (st) => {
  const tr = st.getVideoTracks()[0];
  const f = tr.getSettings ? tr.getSettings().facingMode : '';
  if (f === 'environment' || f === 'user') return f;
  return /back|rear|environment|sau/i.test(tr.label) ? 'environment' : 'user';
};
const isDenied = (e) => e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');

// ----- chọn đúng một camera: webcam, máy ảnh cắm qua USB (MacBook, iPad cổng USB-C). Nhớ cho lần sau -----
const KEY = 'lab-camera';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } } };
let saved = store.get(KEY);  // { id, label } khách đã chọn
let picked = null;           // { id, label } camera đang chỉ định; null: chọn theo trước / sau
const BUILTIN = /front|back|rear|trước|sau|facetime|built-?in|integrated|tích hợp|desk view|iphone|ipad/i;
const info = (d) => ({ id: d.deviceId, label: d.label, ext: !!d.label && !BUILTIN.test(d.label) && ![].concat(capsOf(d).facingMode || []).length });
/** Các camera của máy; ext: camera cắm ngoài. Chưa được cấp quyền thì tên trống nên không có trong danh sách */
export async function cameras() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.label).map(info); } catch (e) { return []; }
}
export const currentCamera = () => {
  const tr = videoTrack(), id = tr && tr.getSettings ? tr.getSettings().deviceId : '';
  return tr ? { id, label: tr.label, ext: !!tr.label && !BUILTIN.test(tr.label) } : null;
};
/** Camera nên dùng: cái đã chọn lần trước nếu còn cắm, không thì camera ngoài đầu tiên */
const best = (list) => (saved && (list.find((c) => c.id === saved.id) || list.find((c) => c.label === saved.label))) || list.find((c) => c.ext) || null;
export async function adoptCamera() {
  const c = best(await cameras()), now = currentCamera();
  if (!c || (now && (now.id ? now.id === c.id : now.label === c.label))) { if (c) picked = c; return null; }
  picked = c;
  return c;
}
export function pickCamera(c) { picked = c; saved = { id: c.id, label: c.label }; store.set(KEY, saved); }
// Lật gương: camera trước và camera ngoài mặc định có lật; đổi được cho từng camera
const mirrorKey = () => `lab-mirror:${(currentCamera() || {}).label || ''}`;
export const mirrored = () => (picked ? store.get(mirrorKey()) ?? facing === 'user' : facing === 'user');
export const setMirror = (on) => store.set(mirrorKey(), on);
export const external = () => !!(picked && picked.ext);

// Trả về luồng của đúng camera cần; không có camera đó thì ném lỗi 'no-side'
async function openSide(side) {
  let st = null;
  if (picked) {
    try { return await gum({ deviceId: { exact: picked.id } }, picked.ext ? SHARP : SIZE); } catch (e) { if (isDenied(e)) throw e; picked = null; } // đã rút dây: về camera của máy
  }
  if (side === 'environment' && wideId) {
    try { return await gum({ deviceId: { exact: wideId } }); } catch (e) { if (isDenied(e)) throw e; wideId = null; }
  }
  try { st = await gum({ facingMode: { exact: side } }); } catch (e) {
    if (isDenied(e)) throw e;
    if (side === 'user') st = await gum({ facingMode: { ideal: 'user' } }); // máy tính: webcam không báo trước hay sau
  }
  if (st && side === 'user') return st;
  if (st && sideOf(st) === side) return preferWide(st);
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
 * @param {boolean} again mở lại dù đang có hình (vừa chọn camera khác)
 * @returns {Promise<'ok'|'denied'|'none'|'gone'>} gone: đã rời màn chụp trong lúc chờ
 */
export async function startStream(video, side = facing, again = false) {
  while (opening) await opening;
  if (!video.isConnected) return 'gone';
  let done;
  opening = new Promise((ok) => { done = ok; });
  try { return await openInto(video, side, again); } catch (e) { return isDenied(e) ? 'denied' : 'none'; } finally { opening = null; done(); }
}
async function openInto(video, side, again) {
  clearTimeout(parkTimer);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'none';
  if (!alive()) await adoptCamera(); // có tên camera (đã cấp quyền) thì mở thẳng camera ngoài, không thì mở xong mới biết
  if (!alive() || side !== facing || again) await switchTo(side);
  if (!video.isConnected) { parkStream(); return 'gone'; }
  videoTrack().enabled = true;
  if (video.srcObject !== stream) video.srcObject = stream;
  await video.play().catch(() => {});
  return 'ok';
}
async function switchTo(side) {
  const old = stream;
  torchOn = false;
  lens = 1;
  // iPhone: mở camera mới rồi mới tắt camera cũ thì không bị hỏi quyền lại. Máy khác thường không mở được 2 camera cùng lúc.
  if (!isIOS) { stopStream(old); stream = null; }
  try {
    stream = await openSide(side);
    if (isIOS) stopStream(old);
    facing = picked ? sideOf(stream) : side;
  } catch (e) {
    if (side === facing || isDenied(e)) throw e;
    // không có camera kia: giữ camera đang dùng
    stream = isIOS && old && old.getVideoTracks()[0].readyState === 'live' ? old : await openSide(facing);
  }
}
// Máy ngắt đèn khi app xuống nền
export const torchLost = () => { torchOn = false; };
