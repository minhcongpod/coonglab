// Link xem ảnh 24 giờ: tải bộ ảnh lên Firebase Storage. MacBook tải ngay để có mã QR trên ảnh ghép; điện thoại chỉ tải khi khách bấm nút chia sẻ.
// Mỗi lần nội dung đổi là một link mới; file đã lên thì không sửa, không liệt kê được (storage.rules). Máy không giữ lịch sử link.
//   x/{ID}/m   JSON { t: giờ tạo, list: [{ k: 'sheet' | 'clip' | 'one', p: đường dẫn file }] }, lên đầu tiên
//   x/{ID}/s, c, 0..n   ảnh ghép, clip, ảnh lẻ, lên dần sau đó
// Storage chưa bật hoặc mất mạng: file m không lên được, khi đó ảnh không có mã QR và mọi thứ chạy như cũ.
import { sleep } from './util.js';

// Tắt cả phần link và mã QR, vì cần gói Blaze (POD, 25/12/2026). Muốn dùng lại: bật Storage theo mục 4d trong docs/BAN-GIAO.md rồi đổi thành true.
export const SHARE = false;
const API = 'https://firebasestorage.googleapis.com/v0/b/coonglab.firebasestorage.app/o';
const HOST = 'https://coonglab.web.app/x/';
export const HOURS = 24;
const FRESH = 36e5; // link và file tải lên trong vòng 1 giờ thì dùng lại, cũ hơn thì tải bản mới để đủ hạn
const ID = /^[A-Z2-7]{16}$/;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((v) => ABC[v & 31]).join(''); // 80 bit, không đoán được
export const linkOf = (id) => HOST + id.toLowerCase();
export const qrText = (id) => (HOST + id).toUpperCase(); // in hoa để mã QR ít ô hơn
// ID trong địa chỉ trang, '' nếu là /x/ mà sai dạng, null nếu là trang khác
export function idFromPath(path) {
  const m = /^\/x(?:\/([^/]*))?\/?$/i.exec(path);
  if (!m) return null;
  const id = (m[1] || '').toUpperCase();
  return ID.test(id) ? id : '';
}

async function put(path, blob, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(`${API}?uploadType=media&name=${encodeURIComponent(path)}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
      if (r.ok) return;
      throw new Error(`upload ${r.status}`);
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}

const upped = new Map(); // khoá nội dung ảnh lẻ -> { p: đường dẫn, t: lúc tải } trong lần mở app này
let last = null; // lần tải gần nhất

/**
 * @param {string} key  mô tả nội dung; giống lần trước thì dùng lại link cũ
 * @param {(id: string) => {k: string, key?: string, blob: () => Promise<Blob>}[]} list
 * @returns ready: Promise<id>, link đã mở được. all: Promise, mọi file đã lên. done / total: tiến độ
 */
export function publish(key, list) {
  const now = Date.now();
  if (last && last.key === key && now - last.t < FRESH) return last;
  const id = newId(), me = { key, id, t: now, ready: null, made: null, all: null, done: 0, total: 0 };
  let t = now, bad = false; // file dùng lại hết hạn sớm hơn thì link cũng hết hạn theo
  const jobs = list(id).map((x, i) => {
    const had = x.key && upped.get(x.key), old = had && now - had.t < FRESH ? had.p : '';
    if (old) t = Math.min(t, had.t);
    return { ...x, old: !!old, p: old || `${id}/${x.k === 'one' ? i : x.k[0]}` };
  });
  me.total = jobs.length;
  me.done = jobs.filter((j) => j.old).length;
  const forget = () => { if (last === me) last = null; }, ups = [];
  last = me;
  const meta = new Blob([JSON.stringify({ t, list: jobs.map(({ k, p }) => ({ k, p })) })], { type: 'application/json' });
  me.ready = put(`x/${id}/m`, meta, 1).then(() => id);
  me.ready.catch(forget);
  // Tạo file lần lượt cho nhẹ máy, tải lên song song. Có file trong tay rồi thì khách bấm "Mới" cũng không mất.
  me.made = me.ready.then(async () => {
    await sleep(50); // để trang vẽ mã QR lên trước
    for (const j of jobs) {
      if (j.old) continue;
      try {
        const blob = await j.blob(), at = Date.now();
        ups.push(put(`x/${j.p}`, blob).then(() => { me.done++; if (j.key) upped.set(j.key, { p: j.p, t: at }); }).catch((e) => { console.warn('[share]', e); bad = true; forget(); }));
      } catch (e) { console.warn('[share]', e); if (j.k !== 'clip') bad = true; forget(); } // clip hỏng thì vẫn chia sẻ được ảnh
    }
  }).catch(() => {});
  me.all = me.ready.then(() => me.made).then(() => Promise.all(ups)).then(() => { if (bad) throw new Error('share: thiếu file'); });
  me.all.catch(() => {});
  return me;
}
// Chờ các file của bộ ảnh được tạo xong, trước khi xoá bộ ảnh khỏi bộ nhớ
export const sharesMade = (ms) => (last ? Promise.race([last.made, sleep(ms)]) : Promise.resolve());

// ----- phía người quét mã -----
const get = (path) => fetch(`${API}/${encodeURIComponent(`x/${path}`)}?alt=media`, { cache: 'no-store' });
// null: hết hạn hoặc không có. Lỗi mạng thì ném ra.
export async function openShare(id) {
  if (!id) return null;
  const r = await get(`${id}/m`);
  if (r.status === 403 || r.status === 404) return null;
  if (!r.ok) throw new Error(`share ${r.status}`);
  const m = await r.json();
  const end = m.t + HOURS * 36e5;
  if (!(end > Date.now()) || !Array.isArray(m.list)) return null;
  const ok = /^[A-Z2-7]{16}\/\w{1,2}$/;
  return { end, list: m.list.filter((x) => ok.test(x.p) && ['sheet', 'clip', 'one'].includes(x.k)) };
}
// File có thể còn đang được tải lên: thử lại mỗi 3 giây, tối đa 2 phút
export async function shareFile(p, alive) {
  for (let i = 0; i < 40 && alive(); i++) {
    const r = await get(p).catch(() => null);
    if (r && r.ok) return r.blob();
    await sleep(3000);
  }
  throw new Error('share file');
}
