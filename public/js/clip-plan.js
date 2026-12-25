// Nhịp của clip hậu trường, dài 8 đến 10 giây. Chỉ tính số, không đụng tới hình.
// Mỗi cảnh = đoạn quay ngay trước lúc bấm chụp + đứng hình ở đúng tấm vừa chụp (still). Cảnh sau ngắn hơn cảnh trước để dồn về bản in.
// 6 ảnh chia hai cụm 3: cụm sau lấy lại nhịp rồi mới dồn tiếp. Cảnh cuối không đứng hình riêng vì bản in mở đầu bằng chính tấm đó.
const PACE = {
  1: { shots: [4.6], still: 0, end: 3.9 },                                // 8,5 giây
  2: { shots: [2.4, 2.1], still: 0.4, end: 3.6 },                         // 8,5
  3: { shots: [1.7, 1.5, 1.3], still: 0.4, end: 3.5 },                    // 8,8 (khung còn ô trống)
  4: { shots: [1.4, 1.25, 1.1, 1], still: 0.35, end: 3.4 },               // 9,2
  5: { shots: [1.15, 1.05, 0.95, 0.9, 0.8], still: 0.3, end: 3.4 },       // 9,5
  6: { shots: [0.95, 0.85, 0.75, 0.95, 0.85, 0.7], still: 0.25, end: 3.4 }, // 9,7
};
const paceOf = (n) => PACE[n] || { shots: Array(n).fill(Math.max(0.35, Math.min(0.7, 5 / n))), still: 0.2, end: 3.4 };
const MIN = 8;      // clip không bao giờ ngắn hơn
const STRETCH = 1.3; // cảnh dài nhất khi phải bù giờ cho cảnh khác
const SLOW = 0.7;   // vẫn thiếu hình thì chiếu chậm, không chậm hơn mức này
const HOLD = 0.5, MOVE = 2; // bản in: đứng ở tấm cuối tới giây HOLD, lùi ra tới giây MOVE, rồi đứng yên cho khách xem
const sum = (a) => a.reduce((x, y) => x + y, 0);

// Cần giữ mấy giây trước mỗi lần chụp với khung n ảnh
export const keepSecs = (n) => Math.min(5, Math.max(2, paceOf(n).shots[0] * STRETCH));

/**
 * @param {number[]} have  số giây quay được trước mỗi lần chụp, theo thứ tự cảnh
 * @param {number} fps     làm tròn theo khung hình để cắt đúng
 * @returns {{shots: {src: number, play: number, still: number}[], end: number, hold: number, move: number, total: number}}
 *   giây. src: lấy mấy giây cuối của đoạn quay · play: chiếu trong mấy giây · still: đứng hình
 */
export function clipPlan(have, fps = 30) {
  const n = have.length, p = paceOf(n);
  const src = p.shots.map((s, i) => Math.min(s, have[i])), want = sum(p.shots);
  // Khách bấm liền tay thì cảnh đó không đủ giây: lấy thêm ở các cảnh còn dư hình, rồi chiếu chậm lại, cuối cùng để bản in đứng lâu hơn
  let miss = want - sum(src);
  for (let i = 0; i < n && miss > 1e-6; i++) {
    const add = Math.min(miss, Math.max(0, Math.min(p.shots[i] * STRETCH, have[i]) - src[i]));
    src[i] += add; miss -= add;
  }
  const rate = Math.min(1, Math.max(SLOW, sum(src) / want));
  const frame = (s) => Math.floor(s * fps + 1e-6) / fps;
  const shots = src.map((s, i) => ({ src: frame(s), play: frame(s / rate), still: i < n - 1 ? frame(p.still) : 0 }));
  const foot = sum(shots.map((s) => s.play + s.still));
  const end = Math.ceil(Math.max(p.end, MIN - foot) * fps - 1e-6) / fps;
  return { shots, end, hold: HOLD, move: MOVE, total: foot + end };
}
