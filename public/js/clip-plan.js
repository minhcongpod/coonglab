// Nhịp của clip hậu trường (POD, 26/12/2026). Chỉ tính số, không đụng tới hình.
// Mỗi cảnh = những giây ngay trước lúc bấm chụp, chiếu đúng tốc độ thật. Hai cảnh liền nhau hoà vào nhau trong FADE giây.
const FADE = 0.3;
export const KEEP = 5; // giây: máy ghi luôn giữ mức dài nhất, vì lúc chụp chưa biết cuối cùng kho có mấy ảnh
// Mỗi cảnh lấy mấy giây, theo số ảnh đang có trong kho (kể cả ảnh không có clip)
export const shotSecs = (kho) => (kho <= 2 ? 5 : kho <= 4 ? 3 : 2);
// Đoạn kết: các ảnh trong khung rơi nhanh chồng lên nhau, bay về đúng ô thành bản in, rồi giữ bản in
const STACK = 0.5, FLY = 0.5, HOLD = 2;
const sum = (a) => a.reduce((x, y) => x + y, 0);

/**
 * @param {number[]} have số giây quay được trước mỗi lần chụp, theo thứ tự cảnh. Ngắn hơn mốc thì lấy hết phần có
 * @param {number} kho    số ảnh trong kho
 * @param {number} fps    làm tròn theo khung hình để cắt đúng
 * @returns {{shots: number[], fade: number, stack: number, fly: number, end: number, total: number}}
 *   giây. shots: mỗi cảnh lấy mấy giây cuối · fade: hai cảnh chồng lên nhau · end: cả đoạn kết
 */
export function clipPlan(have, kho, fps = 30) {
  const max = shotSecs(kho), frame = (s) => Math.max(1, Math.floor(s * fps + 1e-6)) / fps;
  const shots = have.map((s) => frame(Math.min(max, s)));
  const fade = shots.length > 1 ? Math.floor(Math.min(FADE, Math.min(...shots) / 2) * fps + 1e-6) / fps : 0;
  const end = Math.round((STACK + FLY + HOLD) * fps) / fps;
  return { shots, fade, stack: STACK, fly: FLY, end, total: sum(shots) - fade * (shots.length - 1) + end };
}
