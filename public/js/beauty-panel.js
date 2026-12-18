/*
 * CoongLab · Bảng chỉnh làm đẹp (kiểu BeautyCam): thanh trượt + dải nút + Đặt lại.
 * Cần beauty.js (window.CoongBeauty).
 *   const panel = CoongBeautyPanel.mount(hostEl, beauty, { onClose });
 *   panel.open(); panel.close(); panel.toggle();
 */
(function () {
  'use strict';
  var STORE_KEY = 'coonglab.beauty.v1';

  var ICONS = {
    smooth: '<circle cx="12" cy="12" r="8"/><path d="M8.5 14.5c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/><path d="M17.5 4.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
    white: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    slim: '<path d="M12 3c-4 0-6.5 3-6.5 7 0 4.5 3 9 6.5 11 3.5-2 6.5-6.5 6.5-11 0-4-2.5-7-6.5-7z"/><path d="M3 12h2.5M21 12h-2.5"/><path d="M4.5 10.5L6 12l-1.5 1.5M19.5 10.5L18 12l1.5 1.5"/>',
    cheek: '<path d="M12 3c-4 0-6.5 3-6.5 7 0 4.5 3 9 6.5 11 3.5-2 6.5-6.5 6.5-11 0-4-2.5-7-6.5-7z"/><circle cx="8.5" cy="13" r="1.2"/><circle cx="15.5" cy="13" r="1.2"/>',
    jaw: '<path d="M5.5 9c0 4.5 3 9 6.5 12 3.5-3 6.5-7.5 6.5-12"/><path d="M2.5 15l2.5 1-1 2.5M21.5 15L19 16l1 2.5"/>',
    chin: '<path d="M5.5 6c0 6 3 11 6.5 13 3.5-2 6.5-7 6.5-13"/><path d="M12 19v3M10.5 20.5L12 22l1.5-1.5"/>',
    nose: '<path d="M12 4v9"/><path d="M9 13c-1.5.5-2 2-1 3s2.5.5 4 .5 3 .5 4-.5.5-2.5-1-3"/><path d="M3.5 15h2M4.5 14l1 1-1 1M20.5 15h-2M19.5 14l-1 1 1 1"/>',
    eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="3"/><path d="M2 3.5l2.5 2.5M22 3.5L19.5 6M2 20.5L4.5 18M22 20.5L19.5 18"/>',
    lipstick: '<path d="M3 12c2-3 4.5-4.5 6-4.5 1.2 0 2 .8 3 .8s1.8-.8 3-.8c1.5 0 4 1.5 6 4.5-2 3.5-5 5.5-9 5.5s-7-2-9-5.5z"/><path d="M3 12h18"/>',
    blush: '<path d="M12 3c-4 0-6.5 3-6.5 7 0 4.5 3 9 6.5 11 3.5-2 6.5-6.5 6.5-11 0-4-2.5-7-6.5-7z"/><circle cx="8.3" cy="13.5" r="1.8" fill="currentColor" opacity=".45"/><circle cx="15.7" cy="13.5" r="1.8" fill="currentColor" opacity=".45"/>',
    exposure: '<path d="M4 4h16v16H4z"/><path d="M4 20L20 4"/><path d="M7 8h3M8.5 6.5v3M14 16h3"/>',
    bright: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    contrast: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
    sat: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    hue: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18" opacity=".5"/>',
    temp: '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
    tint: '<circle cx="9" cy="10" r="5"/><circle cx="15" cy="14" r="5"/>',
    red: '<circle cx="12" cy="12" r="7"/><text x="12" y="15.5" font-size="9" text-anchor="middle" fill="currentColor" stroke="none" font-weight="700">R</text>',
    green: '<circle cx="12" cy="12" r="7"/><text x="12" y="15.5" font-size="9" text-anchor="middle" fill="currentColor" stroke="none" font-weight="700">G</text>',
    blue: '<circle cx="12" cy="12" r="7"/><text x="12" y="15.5" font-size="9" text-anchor="middle" fill="currentColor" stroke="none" font-weight="700">B</text>',
    lumRange: '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 8v8M11 8v8M15 8v8"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
    close: '<path d="M6 9l6 6 6-6"/>',
    compare: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M12 5v14" stroke-dasharray="2 2"/>'
  };
  function svg(name, size) {
    return '<svg width="' + (size || 28) + '" height="' + (size || 28) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
  }

  var CSS = [
    '.bty-panel{position:absolute;max-width:430px;margin:0 auto;left:0;right:0;bottom:0;z-index:40;background:var(--surface-1,#1c1c1e);color:#fff;border-radius:22px 22px 0 0;',
    'padding:18px 0 calc(14px + env(safe-area-inset-bottom));transform:translateY(105%);transition:transform .28s ease;font-family:inherit;-webkit-user-select:none;user-select:none}',
    '.bty-panel.open{transform:none}',
    '.bty-top{display:flex;align-items:center;gap:14px;padding:0 20px 14px}',
    '.bty-slider{position:relative;flex:1;height:36px;display:flex;align-items:center}',
    '.bty-slider input{-webkit-appearance:none;appearance:none;width:100%;height:4px;border-radius:4px;background:linear-gradient(to right,var(--yellow,#fc0) var(--fill,0%),rgba(255,255,255,.28) var(--fill,0%));outline:none;margin:0}',
    '.bty-slider input::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.35);border:0}',
    '.bty-slider input::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:#fff;border:0}',
    '.bty-val{position:absolute;top:-16px;font-size:12px;font-weight:600;transform:translateX(-50%);pointer-events:none;opacity:0;transition:opacity .15s}',
    '.bty-slider.dragging .bty-val{opacity:1}',
    '.bty-mid{position:absolute;left:50%;top:50%;width:2px;height:10px;margin:-5px 0 0 -1px;background:rgba(255,255,255,.5);pointer-events:none;display:none}',
    '.bty-slider.bi .bty-mid{display:block}',
    '.bty-cmp{width:48px;height:48px;border-radius:50%;border:0;background:rgba(0,0,0,.35);color:#fff;display:flex;align-items:center;justify-content:center;flex:none}',
    '.bty-cmp.on{background:var(--yellow,#fc0);color:#000}',
    '.bty-items{display:flex;gap:4px;overflow-x:auto;padding:4px 12px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch}',
    '.bty-items::-webkit-scrollbar{display:none}',
    '.bty-item{flex:none;width:76px;display:flex;flex-direction:column;align-items:center;gap:8px;background:none;border:0;color:#f3ede6;font:inherit;font-size:13px;padding:6px 0;position:relative}',
    '.bty-item.active{color:var(--yellow,#fc0)}',
    '.bty-item.set::after{content:"";position:absolute;top:2px;right:16px;width:6px;height:6px;border-radius:50%;background:var(--yellow,#fc0)}',
    '.bty-bottom{display:flex;justify-content:space-between;align-items:center;padding:6px 22px 0}',
    '.bty-btn{display:flex;align-items:center;gap:8px;background:none;border:0;color:#f3ede6;font:inherit;font-size:15px;padding:8px 4px}',
    '.bty-tabs{display:flex;justify-content:center;gap:6px;padding:0 16px 12px}',
    '.bty-tab{background:none;border:0;color:rgba(255,255,255,.6);font:inherit;font-size:14px;font-weight:600;padding:6px 12px;border-radius:999px}',
    '.bty-tab.on{color:#000;background:var(--yellow,#fc0)}',
    '.bty-fx{flex:none;min-width:76px;height:56px;padding:0 12px;border-radius:14px;border:1.5px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;font:inherit;font-size:13px;margin:10px 3px;white-space:nowrap}',
    '.bty-fx.on{border-color:var(--yellow,#fc0);color:var(--yellow,#fc0)}',
    '.bty-top.hide{visibility:hidden}',
    '.bty-status{font-size:12px;opacity:.7;padding:0 20px 8px;display:none}',
    '.bty-status.show{display:block}'
  ].join('');

  function injectCss() {
    if (document.getElementById('bty-css')) return;
    var s = document.createElement('style'); s.id = 'bty-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  function load() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || null; } catch (e) { return null; } }
  function save(p) { try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) {} }

  function mount(host, beauty, opts) {
    opts = opts || {};
    injectCss();
    var PARAMS = window.CoongBeauty.PARAMS;
    var saved = load(); if (saved) beauty.setParams(saved);

    var EFFECTS = window.CoongBeauty.EFFECTS;
    var GROUPS = [{ id: 'beauty', label: 'Làm đẹp' }, { id: 'fx', label: 'Hiệu ứng' }, { id: 'color', label: 'Màu' }];
    var el = document.createElement('div');
    el.className = 'bty-panel';
    el.innerHTML =
      '<div class="bty-status"></div>' +
      '<div class="bty-tabs">' + GROUPS.map(function (g) { return '<button class="bty-tab" type="button" data-g="' + g.id + '">' + g.label + '</button>'; }).join('') + '</div>' +
      '<div class="bty-top"><div class="bty-slider"><div class="bty-mid"></div><span class="bty-val"></span><input type="range" min="0" max="100" step="1"></div>' +
      '<button class="bty-cmp" type="button" aria-label="Giữ để so sánh">' + svg('compare', 26) + '</button></div>' +
      '<div class="bty-items"></div>' +
      '<div class="bty-bottom"><button class="bty-btn bty-reset" type="button">' + svg('reset', 26) + 'Đặt lại</button>' +
      '<button class="bty-btn bty-close" type="button" aria-label="Đóng">' + svg('close', 30) + '</button></div>';
    host.appendChild(el);

    var slider = el.querySelector('.bty-slider'), input = slider.querySelector('input'), val = slider.querySelector('.bty-val');
    var status = el.querySelector('.bty-status'), items = el.querySelector('.bty-items'), top = el.querySelector('.bty-top');
    var group = 'beauty';
    var current = { beauty: 'smooth', color: 'exposure' };
    var stash = null;
    function changed() { if (opts.onChange) opts.onChange(); }

    function meta(k) { for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].key === k) return PARAMS[i]; return { key: 'fxAmt', min: 0, max: 1 }; }
    function curKey() { return group === 'fx' ? 'fxAmt' : current[group]; }
    function buildItems() {
      if (group === 'fx') {
        items.innerHTML = EFFECTS.map(function (f) { return '<button class="bty-fx" type="button" data-fx="' + f.id + '">' + f.label + '</button>'; }).join('');
      } else {
        items.innerHTML = PARAMS.filter(function (p) { return p.group === group; }).map(function (p) {
          return '<button class="bty-item" type="button" data-k="' + p.key + '">' + svg(ICONS[p.key] ? p.key : 'smooth') + '<span>' + p.label + '</span></button>';
        }).join('');
      }
    }
    function paint() {
      el.querySelectorAll('.bty-tab').forEach(function (t) { t.classList.toggle('on', t.dataset.g === group); });
      var k = curKey(), m = meta(k), v = beauty.params[k] || 0;
      var pct = (v - m.min) / (m.max - m.min) * 100;
      input.value = Math.round(pct);
      input.style.setProperty('--fill', pct + '%');
      slider.classList.toggle('bi', m.min < 0);
      val.textContent = Math.round(v * 100);
      val.style.left = 'calc(13px + (100% - 26px) * ' + pct / 100 + ')';
      top.classList.toggle('hide', group === 'fx' && (!beauty.params.fx || beauty.params.fx === 'none'));
      if (group === 'fx') {
        items.querySelectorAll('.bty-fx').forEach(function (b) { b.classList.toggle('on', b.dataset.fx === (beauty.params.fx || 'none')); });
      } else {
        items.querySelectorAll('.bty-item').forEach(function (b) {
          b.classList.toggle('active', b.dataset.k === current[group]);
          b.classList.toggle('set', Math.abs(beauty.params[b.dataset.k]) > 0.005);
        });
      }
    }
    input.addEventListener('input', function () {
      var k = curKey(), m = meta(k), v = m.min + (m.max - m.min) * input.value / 100;
      if (m.min < 0 && Math.abs(v) < 0.04) v = 0; // hút về giữa
      beauty.setParam(k, v); paint(); save(beauty.params); changed();
    });
    ['pointerdown', 'touchstart'].forEach(function (e) { input.addEventListener(e, function () { slider.classList.add('dragging'); }, { passive: true }); });
    ['pointerup', 'touchend', 'pointercancel'].forEach(function (e) { input.addEventListener(e, function () { slider.classList.remove('dragging'); }, { passive: true }); });

    el.querySelector('.bty-tabs').addEventListener('click', function (e) {
      var t = e.target.closest('.bty-tab'); if (!t) return;
      group = t.dataset.g; buildItems(); paint();
    });
    items.addEventListener('click', function (e) {
      var f = e.target.closest('.bty-fx');
      if (f) {
        var fx = EFFECTS.filter(function (x) { return x.id === f.dataset.fx; })[0];
        beauty.setParam('fx', fx.id);
        beauty.setParam('fxAmt', fx.amt);
        save(beauty.params); paint(); changed();
        return;
      }
      var b = e.target.closest('.bty-item'); if (!b) return;
      current[group] = b.dataset.k; paint();
    });
    el.querySelector('.bty-reset').addEventListener('click', function () { beauty.resetGroup(group); save(beauty.params); paint(); changed(); });
    el.querySelector('.bty-close').addEventListener('click', function () { api.close(); if (opts.onClose) opts.onClose(); });

    // Giữ nút để so sánh với ảnh gốc
    var cmp = el.querySelector('.bty-cmp');
    function down(e) { e.preventDefault(); stash = Object.assign({}, beauty.params); beauty.reset(); cmp.classList.add('on'); changed(); }
    function up() { if (stash) { beauty.setParams(stash); stash = null; changed(); } cmp.classList.remove('on'); }
    cmp.addEventListener('pointerdown', down); cmp.addEventListener('pointerup', up);
    cmp.addEventListener('pointerleave', up); cmp.addEventListener('pointercancel', up);
    buildItems();

    var api = {
      el: el,
      open: function () { el.classList.add('open'); save(beauty.params); paint(); changed(); },
      close: function () { el.classList.remove('open'); },
      toggle: function () { el.classList.contains('open') ? api.close() : api.open(); },
      isOpen: function () { return el.classList.contains('open'); },
      setStatus: function (text) { status.textContent = text || ''; status.classList.toggle('show', !!text); },
      refresh: paint
    };
    paint();
    return api;
  }

  window.CoongBeautyPanel = { mount: mount, icon: svg };
})();
