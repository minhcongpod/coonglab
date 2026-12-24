// Vào màn chụp từ trang chủ hoặc trang khung.
import { camTarget, ensureSlots, firstEmpty, tplNow } from './state.js';
import { go } from './nav.js';

export function startShoot() {
  ensureSlots();
  tplNow().load?.().catch(() => {}); // tải sẵn khung đủ cỡ trong lúc chụp
  camTarget(firstEmpty());
  go('camera');
}
