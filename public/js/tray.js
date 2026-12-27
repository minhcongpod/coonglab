// Kho ảnh ở màn chụp (Figma 755:1062, 755:1268): mọi ảnh đã chụp, tối đa MAX_SHOTS.
// Chồng ảnh cạnh nút chụp: chưa có ảnh thì trống, 1 ảnh là một tấm, từ 2 ảnh xoè ra kèm số đếm. Mở ra là một hàng vuốt ngang.
import { S, nSlots } from './state.js';
import { mico } from './ui.js';
import { photoThumb, scaleTo } from './photo.js';
import { freeCanvas } from './util.js';
import { flyTo } from './fx.js';

/**
 * @param {HTMLElement} row     hàng ảnh khi mở kho
 * @param {HTMLElement} button  nút chồng ảnh cạnh nút chụp
 * @param {(shot: import('./state.js').Slot) => void} pick
 */
export function shotTray(row, button, pick) {
  const pile = button.querySelector('span');
  let flying = 0;
  const stack = () => {
    const n = S.shots.length - flying;
    pile.innerHTML = S.shots.slice(Math.max(0, n - 3), Math.max(0, n)).map((s) => `<img src="${photoThumb(s.photo)}" alt="">`).join('') + (n > 1 ? `<em>${n}</em>` : '');
    button.classList.toggle('none', n < 1);
    button.disabled = !S.shots.length;
    button.setAttribute('aria-label', `Kho ảnh, ${S.shots.length} ảnh`);
  };
  return {
    stack,
    draw(sel) {
      const left = row.scrollLeft, n = nSlots();
      row.innerHTML = S.shots.map((s, k) => {
        const at = S.slots.slice(0, n).flatMap((x, i) => (x === s ? [i + 1] : [])).join('·');
        return `<button class="${s === sel ? 'on' : ''}" aria-pressed="${s === sel}" aria-label="Ảnh ${k + 1}${at ? `, đang ở ô ${at}` : ''}"><img src="${photoThumb(s.photo)}" alt="">${at ? `<em>${at}</em>` : ''}</button>`;
      }).join('') + `<button class="cx-het" data-a="delhet">${mico('xoa', 22)}Xoá hết</button>`; // chỉ có ở điện thoại, MacBook dùng nút Xoá tất cả phía trên
      S.shots.forEach((s, k) => { row.children[k].onclick = () => pick(S.shots[k]); });
      row.scrollLeft = left;
      const on = row.querySelector('.on');
      if (!on) return;
      const l = on.offsetLeft - row.offsetLeft;
      if (l - 16 < left || l + on.offsetWidth + 16 > left + row.clientWidth) row.scrollLeft = l - (row.clientWidth - on.offsetWidth) / 2;
    },
    // Ảnh vừa chụp bay từ ô chụp vào kho, tới nơi thì chồng ảnh nảy nhẹ và số đếm mới tăng
    async fly(shot, from, layer) {
      flying++;
      const cv = scaleTo(shot.photo.preview, 480);
      cv.className = 'cx-fly';
      await flyTo(cv, from, button, layer);
      freeCanvas(cv);
      flying--;
      if (!button.isConnected) return;
      stack();
      pile.classList.remove('in'); void pile.offsetWidth; pile.classList.add('in');
    },
  };
}
