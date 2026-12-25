// Bảng chữ ở trang Xuất: nút nền chữ và 8 màu chung một hàng, dưới là dải font.
import { FONTS, ensureFonts } from './render.js';
import { COLORS, shrink } from './words.js';
import { mico } from './ui.js';

export const TEXT_PANEL = '<div class="xp-colors"><button class="xp-bg" aria-label="Nền chữ"></button></div><div class="xp-txrow"><div class="xp-fonts"></div></div>';

/**
 * @param {HTMLElement} root bảng chứa TEXT_PANEL
 * @param {{word: () => Object|undefined, area: () => Object, changed: () => void}} o
 *   word: chữ đang chọn · area: khung chứa chữ · changed: vẽ lại chữ trên ảnh
 * @returns {(show?: boolean) => void} vẽ lại bảng theo chữ đang chọn. show: cuộn tới font đang dùng
 */
export function textPanel(root, { word, area, changed }) {
  const colors = root.querySelector('.xp-colors'), bg = root.querySelector('.xp-bg'), fonts = root.querySelector('.xp-fonts');
  colors.insertAdjacentHTML('beforeend', COLORS.map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Màu ${c}"></button>`).join(''));
  fonts.innerHTML = Object.entries(FONTS).map(([k, f]) => `<button data-f="${k}" style="font-family:${f.css.replace(/"/g, "'")};font-weight:${f.weight}">Coong</button>`).join('');

  // Mép dải font mờ dần ở phía còn font bị khuất (giống dải ô ảnh ở màn chụp)
  const fade = () => {
    const rest = fonts.scrollWidth - fonts.clientWidth - fonts.scrollLeft;
    fonts.style.setProperty('--fl', Math.max(0, Math.min(40, fonts.scrollLeft)) + 'px');
    fonts.style.setProperty('--fr', Math.max(0, Math.min(40, rest)) + 'px');
  };
  fonts.addEventListener('scroll', fade, { passive: true });

  function draw(show) {
    const x = word();
    if (!x) return;
    colors.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === x.color));
    bg.innerHTML = mico(['bgNone', 'bgSolid', 'bgSoft'][x.bg || 0]);
    bg.classList.toggle('on', !!x.bg);
    [...fonts.children].forEach((b) => {
      const on = b.dataset.f === x.font;
      b.classList.toggle('on', on);
      if (on && show) fonts.scrollLeft = Math.max(0, b.offsetLeft - fonts.offsetLeft + b.offsetWidth + 16 - fonts.clientWidth);
    });
    fade();
    document.fonts.ready.then(fade); // font tải xong thì dải dài ngắn khác đi
  }
  const tap = (el, key, fn) => el.addEventListener('click', (e) => { const b = e.target.closest(`[data-${key}]`); if (b && word()) fn(word(), b.dataset[key]); });
  tap(colors, 'c', (x, c) => { x.color = c; draw(); changed(); });
  tap(fonts, 'f', async (x, f) => {
    x.font = f;
    draw();
    await ensureFonts([x]);
    shrink(x, area()); changed();
  });
  bg.onclick = () => {
    const x = word();
    if (!x) return;
    x.bg = ((x.bg || 0) + 1) % 3;
    shrink(x, area()); draw(); changed();
  };
  return draw;
}
