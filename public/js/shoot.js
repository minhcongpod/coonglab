// Vào màn chụp, và chọn ảnh có sẵn trong máy cho một ô.
import { camTarget, ensureSlots, firstEmpty, nSlots, putPhoto, tplNow } from './state.js';
import { openPhoto } from './photo.js';
import { go } from './nav.js';
import { hideBusy, showBusy } from './ui.js';
import { track } from './firebase.js';

export function startShoot() {
  ensureSlots();
  tplNow().load?.().catch(() => {}); // tải sẵn khung đủ cỡ trong lúc chụp
  camTarget(firstEmpty());
  go('camera');
}

const fileInput = document.getElementById('file');
let target = 0;
export function pickPhoto(slot) {
  target = slot;
  fileInput.value = '';
  fileInput.click();
}
const isPhoto = (f) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name);
fileInput.addEventListener('change', async () => {
  const f = [...fileInput.files].find(isPhoto);
  if (!f || target >= nSlots()) return;
  showBusy('Đang mở ảnh…');
  try {
    putPhoto(target, await openPhoto(f));
    track('photo_upload', { count: 1 });
    const next = firstEmpty();
    camTarget(next >= 0 ? next : target); // còn ô trống thì nhảy sang ô đó
    hideBusy();
    go('camera');
  } catch (e) { console.warn('[chọn ảnh]', e); hideBusy(); }
});
