// Lưu tạm bộ ảnh đang làm trong máy khách (IndexedDB), để lỡ tải lại trang hoặc iPhone tự đóng trang thì làm tiếp được.
// Không gửi đi đâu. Xoá khi khách bỏ bộ ảnh, chụp bộ mới, hoặc quá HOURS giờ. MacBook dùng chung ở quán nên không lưu.
import { S, camTarget, ensureSlots, firstEmpty } from './state.js';
import { TEMPLATES } from './templates.js';
import { makePhoto, openRaw, packed } from './photo.js';
import { newSlot } from './render.js';
import { isWide } from './fit.js';
import { sleep } from './util.js';

const HOURS = 6, WAIT = 1500;
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('coonglab-tam', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('anh', { keyPath: 'id' }); r.result.createObjectStore('bo', { keyPath: 'k' }); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function tx(mode, fn) {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const t = d.transaction(['anh', 'bo'], mode), rq = fn(t.objectStore('anh'), t.objectStore('bo'));
      t.oncomplete = () => ok(rq && rq.map((r) => r.result));
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally { d.close(); }
}

const plainColor = (c) => (c && c.toJSON ? c.toJSON() : c || null);
async function record({ photo, clip }) {
  for (let i = 0; i < 60 && clip && clip.pending; i++) await sleep(50);
  const buf = async (b) => (b ? (await b).arrayBuffer() : null);
  return {
    id: photo.id, jpg: await buf(packed(photo)), raw: await buf(photo.raw), params: photo.params || null, auto: !!photo.auto,
    clip: clip && clip.chunks && clip.chunks.length ? { w: clip.w, h: clip.h, desc: clip.desc, color: plainColor(clip.color), chunks: clip.chunks } : null, // bản JPEG dự phòng quá nặng, bỏ
  };
}

let wrote = new Set(); // ảnh đã nằm trong máy
let timer = 0, queue = Promise.resolve(), run = 0;
async function write() {
  const mine = run, shots = S.shots.slice(), keep = shots.map((s) => s.photo.id), fresh = [];
  if (!shots.length) return;
  for (const s of shots) if (!wrote.has(s.photo.id)) fresh.push(await record(s));
  if (mine !== run) return; // khách vừa bỏ bộ ảnh
  const set = { k: 'bo', t: Date.now(), tpl: S.tpl, keep, slots: S.slots.map((s) => shots.indexOf(s)), texts: S.texts, own: shots.map((s) => s.texts || null) };
  await tx('readwrite', (anh, bo) => {
    fresh.forEach((r) => anh.put(r));
    bo.put(JSON.parse(JSON.stringify(set)));
    const all = anh.getAllKeys();
    all.onsuccess = () => all.result.forEach((id) => { if (!keep.includes(id)) anh.delete(id); });
  });
  if (mine === run) wrote = new Set(keep);
}
/** Gọi sau mỗi thay đổi; gộp nhiều lần gọi thành một */
export function saveDraft() {
  if (isWide()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { queue = queue.then(write).catch((e) => console.warn('[lưu tạm]', e)); }, WAIT);
}
export function dropDraft() {
  clearTimeout(timer);
  run++;
  wrote = new Set();
  queue = queue.then(() => tx('readwrite', (anh, bo) => { anh.clear(); bo.clear(); })).catch(() => {});
}
/** Số ảnh của bộ đang dở, 0 là không có */
export async function draftSize() {
  if (isWide()) return 0;
  try {
    const [set, n] = await tx('readonly', (anh, bo) => [bo.get('bo'), anh.count()]);
    if (!set) return 0;
    if (Date.now() - set.t > HOURS * 36e5 || !n) { dropDraft(); return 0; }
    return set.keep.length;
  } catch (e) { return 0; }
}
/** Dựng lại bộ ảnh. Trả về true nếu xong */
export async function loadDraft() {
  const [set, list] = await tx('readonly', (anh, bo) => [bo.get('bo'), anh.getAll()]);
  const shots = [];
  for (const [i, id] of set.keep.entries()) {
    const r = list.find((x) => x.id === id);
    if (!r) { shots.push(null); continue; }
    const jpg = new Blob([r.jpg], { type: 'image/jpeg' }), s = newSlot(makePhoto(await openRaw(jpg), jpg));
    if (r.raw) Object.assign(s.photo, { raw: Promise.resolve(new Blob([r.raw], { type: 'image/jpeg' })), params: r.params || {}, auto: r.auto });
    if (r.clip) s.clip = r.clip;
    if (set.own[i]) s.texts = set.own[i];
    shots.push(s);
  }
  if (!shots.some(Boolean)) return false;
  if (TEMPLATES.some((t) => t.id === set.tpl)) S.tpl = set.tpl;
  S.shots = shots.filter(Boolean);
  S.slots = set.slots.map((k) => shots[k] || newSlot());
  S.texts = set.texts;
  ensureSlots();
  camTarget(firstEmpty());
  wrote = new Set(); // ảnh vừa được đánh số lại: ghi lại cả bộ
  saveDraft();
  return true;
}
