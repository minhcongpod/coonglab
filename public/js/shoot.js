// Vào màn chụp từ trang chủ hoặc trang khung.
import { camTarget, ensureSlots, firstEmpty, tplNow } from './state.js';
import { askReal } from './inapp.js';
import { go } from './nav.js';

export async function startShoot() {
  if (await askReal()) return;
  ensureSlots();
  tplNow().load?.().catch(() => {}); // tải sẵn khung đủ cỡ trong lúc chụp
  camTarget(firstEmpty());
  go('camera');
}
