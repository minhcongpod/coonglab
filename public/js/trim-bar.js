// Thanh cắt clip ở trang Xuất (POD, 26/12/2026), kiểu cắt phim của iPhone: nút phát, dải hình, hai tay nắm và vạch đang phát.
// Chưa cắt thì tay nắm xám, cắt rồi thì vàng. Chỉ hiện khi đang chọn clip, nằm trên dải chọn (MacBook: trên nút lưu).
import { mico } from './ui.js';

const MIN = 1; // giây ngắn nhất còn lại
export const TRIM = `<div class="cut wait"><button class="cut-play" aria-label="Phát">${mico('play', 20)}</button><div class="cut-bar"><div class="cut-in"><canvas></canvas><i class="cut-dim l"></i><i class="cut-dim r"></i><div class="cut-box"><b class="cut-h l" role="slider" tabindex="0" aria-label="Điểm bắt đầu"></b><b class="cut-h r" role="slider" tabindex="0" aria-label="Điểm kết thúc"></b></div><i class="cut-now"></i><span class="cut-t"></span></div></div></div>`;
const say = (t) => `${(Math.round(t * 10) / 10).toFixed(1).replace('.', ',')} giây`;

// o.job(): clip đang xem (đọc và ghi job.range) · o.player(): bộ phát của playPreview
// Trả về { ready(giây, hình nhỏ), tick(giây, đang chạy), wait() }
export function trimBar(el, o) {
  const q = (s) => el.querySelector(s), area = q('.cut-in'), cv = q('canvas'), play = q('.cut-play'), box = q('.cut-box'), tip = q('.cut-t');
  const hs = [q('.cut-h.l'), q('.cut-h.r')];
  let dur = 0, icon = '', drag = null, film = null;
  const range = () => o.job().range || { a: 0, b: dur }, pct = (t) => (dur ? (t / dur) * 100 : 0);
  const draw = () => {
    const { a, b } = range();
    el.style.setProperty('--a', `${pct(a)}%`);
    el.style.setProperty('--b', `${100 - pct(b)}%`);
    el.classList.toggle('on', !!o.job().range);
    hs.forEach((h, i) => { const v = i ? b : a; h.setAttribute('aria-valuemin', 0); h.setAttribute('aria-valuemax', dur.toFixed(1)); h.setAttribute('aria-valuenow', v.toFixed(1)); h.setAttribute('aria-valuetext', say(v)); });
  };
  const set = (a, b) => { o.job().range = a <= 0.03 && b >= dur - 0.03 ? null : { a, b }; draw(); };
  // hình nhỏ rải đều theo thời gian
  const paint = () => {
    const w = cv.offsetWidth, h = cv.offsetHeight, k = Math.min(3, devicePixelRatio || 1);
    if (!w || !h) return;
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    if (!film || !film.length) return;
    const x = cv.getContext('2d'), n = Math.max(1, Math.round(cv.width / (cv.height * Math.max(0.6, film[0].width / film[0].height)))), tw = cv.width / n;
    for (let i = 0; i < n; i++) {
      const f = film[Math.min(film.length - 1, Math.floor(((i + 0.5) / n) * film.length))];
      if (!f.width) continue;
      const s = Math.max(tw / f.width, cv.height / f.height), sw = tw / s, sh = cv.height / s;
      x.drawImage(f, (f.width - sw) / 2, (f.height - sh) / 2, sw, sh, i * tw, 0, Math.ceil(tw), cv.height);
    }
  };
  const head = (t) => el.style.setProperty('--t', `${pct(t)}%`);
  // dời một đầu tới giây t, luôn còn ít nhất MIN giây, và cho xem đúng hình ở đầu đó
  const move = (side, t) => {
    let { a, b } = range();
    if (side) b = Math.min(dur, Math.max(a + Math.min(MIN, dur), t)); else a = Math.max(0, Math.min(b - Math.min(MIN, dur), t));
    set(a, b);
    const v = side ? b : a;
    o.player().seek(side ? v - 0.04 : v);
    head(v);
    tip.textContent = say(b - a);
    tip.style.left = `${pct(v)}%`;
  };
  area.addEventListener('pointerdown', (e) => {
    if (!dur || drag || e.button) return;
    const r = area.getBoundingClientRect(), { a, b } = range(), t = ((e.clientX - r.left) / r.width) * dur;
    // chạm gần tay nắm nào thì kéo tay nắm đó, chạm giữa dải hình thì tua
    const px = r.width / dur, near = [t - a, b - t].map((v) => v * px), grab = near[0] < 14 && near[0] <= near[1] ? 0 : near[1] < 14 ? 1 : -1;
    drag = { side: grab, off: grab < 0 ? 0 : t - (grab ? b : a), was: o.player().isPlaying(), left: r.left, w: r.width };
    try { area.setPointerCapture(e.pointerId); } catch (x) { /* con trỏ vừa rời màn hình */ }
    o.player().pause();
    if (grab >= 0) { hs[grab].focus({ preventScroll: true }); el.classList.add('drag'); move(grab, grab ? b : a); } else go(e);
    e.preventDefault();
  });
  const go = (e) => {
    const t = ((e.clientX - drag.left) / drag.w) * dur - drag.off;
    if (drag.side >= 0) { move(drag.side, t); return; }
    const { a, b } = range(), v = Math.max(a, Math.min(b - 0.04, t));
    o.player().seek(v); head(v);
  };
  area.addEventListener('pointermove', (e) => { if (drag) go(e); });
  const end = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    el.classList.remove('drag');
    if (d.side >= 0) { o.player().seek(range().a); if (d.was) o.player().play(); o.changed(); } else if (d.was) o.player().play();
  };
  area.addEventListener('pointerup', end);
  area.addEventListener('pointercancel', end);
  hs.forEach((h, i) => { h.onkeydown = (e) => {
    const d = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1 }[e.key];
    if (!d || !dur) return;
    e.preventDefault();
    o.player().pause();
    move(i, (i ? range().b : range().a) + d * (e.shiftKey ? 10 : 1));
    o.changed();
  }; });
  play.onclick = () => { if (dur) o.player().toggle(); };
  new ResizeObserver(paint).observe(cv);
  return {
    wait() { dur = 0; film = null; el.classList.add('wait'); paint(); head(0); },
    ready(d, f) {
      dur = d; film = f;
      const r = o.job().range;
      if (r) set(Math.min(r.a, Math.max(0, d - MIN)), Math.min(r.b, d)); else draw();
      el.classList.remove('wait');
      paint();
    },
    tick(t, playing) {
      if (!drag) head(t);
      const k = playing || (drag && drag.was) ? 'pause' : 'play';
      if (k === icon) return;
      icon = k;
      play.innerHTML = mico(k, 20);
      play.setAttribute('aria-label', k === 'play' ? 'Phát' : 'Dừng');
    },
  };
}
