// Bỏ bộ ảnh đang làm để về trang chủ: hỏi lại, rồi xoá ảnh, clip, bản lưu tạm.
import { dropSet, hasPhotos } from './state.js';
import { dropClip } from './clip-job.js';
import { dropDraft } from './draft.js';
import { SHARE, sharesMade } from './share.js';
import { go } from './nav.js';
import { hideBusy, sheet, showBusy } from './ui.js';

// true: được phép rời đi
export async function askLeave() {
  if (!hasPhotos()) return true;
  return await sheet('<div class="fr-ask"><b>Bỏ bộ ảnh này?</b><p>Rời đi là ảnh sẽ không được lưu đâu nhé!</p><div class="fr-n"><button class="btn" data-v="">Ở lại</button><button class="btn y" data-v="leave">Rời đi</button></div></div>', true) === 'leave';
}
export async function leaveSet() {
  if (SHARE) { // file cho link QR chưa tạo xong thì chờ, vì sắp xoá bộ ảnh
    showBusy('Đang hoàn tất link ảnh…');
    await sharesMade(20000);
    hideBusy();
  }
  dropSet(); dropClip(); dropDraft(); go('home');
}
