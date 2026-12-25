// Nhịp của clip hậu trường: mỗi cảnh dài bao lâu, bản in ở cuối đứng bao lâu. Chỉ tính số, không đụng tới hình.
// Càng nhiều ảnh cắt càng nhanh, cảnh sau ngắn hơn cảnh trước để dồn về bản in. 6 ảnh chia hai cụm 3: cụm sau lấy lại nhịp rồi mới dồn tiếp.
// shots: giây từng cảnh · end: giây bản in · max: cảnh dài nhất khi phải bù giờ, bản in dài nhất khi phải bù giờ
const PACE = {
  1: { shots: [1.5], end: 3.2, max: [1.8, 3.5] },                              // 4,7 giây
  2: { shots: [1.3, 1.1], end: 2.8, max: [1.5, 3] },                           // 5,2
  3: { shots: [1.1, 0.9, 0.8], end: 2.8, max: [1.3, 3] },                      // 5,6 (khung còn ô trống)
  4: { shots: [1, 0.8, 0.7, 0.6], end: 2.9, max: [1.2, 3] },                   // 6,0
  5: { shots: [0.9, 0.75, 0.65, 0.6, 0.5], end: 3, max: [1, 3.2] },            // 6,4
  6: { shots: [0.7, 0.65, 0.55, 0.7, 0.6, 0.5], end: 3, max: [0.9, 3.2] },     // 6,7
};
const MOVE = 0.6;  // phần đầu của bản in là phóng to và xoay về thẳng, phần còn lại đứng yên cho khách xem
const sum = (a) => a.reduce((x, y) => x + y, 0);

/**
 * @param {number[]} have  số giây quay được trước mỗi lần chụp, theo thứ tự cảnh
 * @param {number} fps     làm tròn theo khung hình để cắt đúng
 * @returns {{shots: number[], end: number, move: number, total: number}} giây
 */
export function clipPlan(have, fps = 30) {
  const n = have.length;
  // trên 6 cảnh: nhịp đều, tổng phần hậu trường không quá 4,5 giây
  const p = PACE[n] || { shots: have.map(() => Math.max(0.3, Math.min(0.5, 4.5 / n))), end: 3.2, max: [0.6, 3.2] };
  const shots = p.shots.map((s, i) => Math.min(s, have[i]));
  // Khách bấm liền tay thì cảnh đó không đủ giây: chia phần thiếu cho các cảnh còn dư hình, dư nữa thì để bản in đứng lâu hơn
  let miss = sum(p.shots) - sum(shots);
  for (let i = 0; i < n && miss > 1e-6; i++) {
    const add = Math.min(miss, Math.max(0, Math.min(p.max[0], have[i]) - shots[i]));
    shots[i] += add; miss -= add;
  }
  const frame = (s) => Math.floor(s * fps + 1e-6) / fps;
  const cut = shots.map(frame), end = frame(Math.min(p.max[1], p.end + Math.max(0, miss)));
  return { shots: cut, end, move: end * MOVE, total: sum(cut) + end };
}
