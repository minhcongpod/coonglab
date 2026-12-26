// Clip hậu trường của bộ ảnh đang làm: dựng sẵn ở nền ngay khi mở trang Xuất để lúc bấm Lưu không phải chờ.
import { makeClip } from './clip.js';
import { outroParts } from './previews.js';
import { freeCanvas } from './util.js';

// { clips, kho: số ảnh trong kho, p: tiến độ 0..1, foot: phần hậu trường đã dựng, promise }. Đổi khung, chữ, bộ lọc: chỉ bỏ promise (ảnh cuối clip đổi), giữ foot
let job = null;
const free = () => { if (job && job.foot) job.foot.then((s) => freeCanvas(s.last)).catch(() => {}); };
const same = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);

export function clipFor(clips, kho) {
  if (!job || job.kho !== kho || !same(job.clips, clips)) { free(); job = { clips, kho, p: 0, foot: null, promise: null }; }
  if (!job.promise) {
    const j = job, mine = j.promise = makeClip(j, outroParts);
    mine.catch(() => { if (j.promise === mine) j.promise = null; });
  }
  return job;
}
export const clipStale = () => { if (job) job.promise = null; };
export const dropClip = () => { free(); job = null; };
