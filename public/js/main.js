// Coong Lab · Trang chủ (chọn khung) → Chụp ảnh → Xuất (ảnh + clip hậu trường). Trang phụ /khung: tải khung lên, lấy khung mẫu.
// File này chỉ khởi động app; mỗi trang nằm ở một file riêng và tự khai báo với nav.js.
import './home.js';
import './frames.js';
import './camera.js';
import './export.js';
import './shared.js';
import { S, ensureSlots } from './state.js';
import { refresh, start } from './nav.js';
import { loadArt } from './templates.js';
import { loadMyFrames, myFrames } from './custom.js';
import { idFromPath } from './share.js';
import { bouncy } from './fx.js';
import { swipeBack } from './swipe.js';
import { app, warmIcons } from './ui.js';

document.addEventListener('touchstart', () => {}, { passive: true }); // iPhone cần dòng này mới hiện trạng thái đang bấm (:active)
warmIcons();
ensureSlots();
start(idFromPath(location.pathname) !== null ? 'shared' : location.pathname.replace(/\/$/, '') === '/khung' ? 'frames' : 'home');
bouncy(app);
swipeBack(app);
loadArt();
loadMyFrames().then(() => { if (myFrames().length && (S.view === 'home' || S.view === 'frames')) refresh(); });
