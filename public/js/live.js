// Bộ lọc trực tiếp trên khung ngắm: một bộ vẽ (beauty.js) dùng chung cho mọi lần mở camera.
// Mỗi lần mở camera, và khi bấm Reset, thông số về mức mặc định DEF. Không để sẵn Son, Mắt: hai cái đó phải tải bộ nhận diện khuôn mặt 13 MB, khách bấm mới tải.
import { isWide } from './fit.js';

const DEF = { smooth: 0.25, white: 0.25, sharp: 1 }; // POD, 26/12/2026

let lib = null;
export function loadBeautyLib() {
  if (!lib) {
    lib = import('./beauty.js');
    lib.catch(() => { lib = null; });
  }
  return lib;
}
export const beautyParams = () => (window.CoongBeauty ? window.CoongBeauty.PARAMS : []);

let beauty = null;
let fresh = true; // vừa vào màn chụp từ trang khác: về mức mặc định
let keep = false; // về trang chủ đổi khung rồi quay lại: giữ nguyên chỉnh

const load = () => { beauty.reset(); beauty.setParams(DEF); };

export const live = {
  get ready() { return !!beauty; },
  get canvas() { return beauty && beauty.canvas; },
  get: (k) => (beauty && beauty.params[k]) || 0,
  active: () => !!beauty && beauty.isActive(),
  set(k, v) { beauty.setParam(k, v); },
  reset() { load(); },
  // lâu không ai chạm: giảm nhịp vẽ
  rest(on) { if (beauty) beauty.lazy = on; },
  // chạy hay dừng theo thông số; tải bộ nhận diện mặt khi cần
  sync() {
    if (!beauty) return;
    if (!beauty.isActive()) { beauty.stop(); return; }
    beauty.start();
    if (!beauty.ready && beauty.needsFace()) beauty.init().catch(() => {});
  },
  pause() { if (beauty) beauty.stop(); },
  // Vẽ khung hình đã giữ lại (canvas) ở cỡ chụp; trả về canvas kết quả hoặc null nếu không làm đẹp được
  shoot: async (frame) => (live.active() && await beauty.renderShot(frame, 400) ? beauty.canvas : null),
  // Gắn vào khung ngắm mới. put(canvas): đặt canvas vào trang; trả về false nếu đã rời trang hoặc máy không chạy được
  async attach(video, put) {
    try { await loadBeautyLib(); } catch (e) { return false; }
    const CB = window.CoongBeauty;
    if (!CB || !CB.isSupported() || !video.isConnected) return false;
    if (!beauty) beauty = new CB(video);
    beauty.liveSide = isWide() ? 1600 : 0; // màn lớn: khung ngắm to, camera nằm ngang chỉ lấy khoảng giữa nên vẽ nét hơn
    if (fresh && !keep) load();
    fresh = keep = false;
    beauty.stop();
    beauty.video = video;
    beauty._lastVideoTime = -1;
    beauty.canvas.classList.add('beauty');
    put(beauty.canvas);
    return true;
  },
  keepNext() { keep = true; },
  // rời màn chụp
  leave() { fresh = true; if (beauty) beauty.stop(); },
};
