// Coong Lab · Trang chủ (chọn khung) → Chụp ảnh → Xuất (ảnh + clip hậu trường). Trang phụ /khung (đang cất, xem UPLOAD trong custom.js): tải khung lên, lấy khung mẫu.
// File này chỉ khởi động app; mỗi trang nằm ở một file riêng và tự khai báo với nav.js.
import './home.js';
import './frames.js';
import './camera.js';
import './export.js';
import './shared.js';
import { S, ensureSlots, firstEmpty } from './state.js';
import { go, refresh, start, toHome } from './nav.js';
import { loadArt } from './templates.js';
import { UPLOAD, loadMyFrames, myFrames } from './custom.js';
import { idFromPath } from './share.js';
import { draftSize, dropDraft, loadDraft } from './draft.js';
import { bouncy } from './fx.js';
import { swipeBack } from './swipe.js';
import { app, sheet, toast, warmIcons } from './ui.js';

document.addEventListener('touchstart', () => {}, { passive: true }); // iPhone cần dòng này mới hiện trạng thái đang bấm (:active)
warmIcons();
ensureSlots();
start(idFromPath(location.pathname) !== null ? 'shared' : UPLOAD && location.pathname.replace(/\/$/, '') === '/khung' ? 'frames' : 'home');
app.addEventListener('click', (e) => { if (e.target.closest('[data-home]')) toHome(); });
bouncy(app);
swipeBack(app);
loadArt();
loadMyFrames().then(() => { if (myFrames().length && (S.view === 'home' || S.view === 'frames')) refresh(); });

// lần trước đang dở mà trang bị đóng hoặc tải lại: hỏi làm tiếp
draftSize().then(async (n) => {
  if (!n || S.view !== 'home' || S.shots.length || app.querySelector('.scrim')) return;
  const v = await sheet(`<div class="fr-ask"><b>Làm tiếp bộ ảnh đang dở?</b><p>${n} ảnh chụp lúc nãy vẫn còn trong máy.</p><div class="fr-n"><button class="btn" data-v="drop">Bỏ đi</button><button class="btn y" data-v="go">Làm tiếp</button></div></div>`, true);
  if (v === 'drop') dropDraft();
  if (v !== 'go') return;
  try { if (await loadDraft()) go(firstEmpty() < 0 ? 'export' : 'camera'); } catch (e) { console.warn('[lưu tạm]', e); toast('Không mở lại được bộ ảnh cũ'); dropDraft(); }
});
