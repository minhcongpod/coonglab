// Xử lý màu ảnh bằng pixel (chạy được trên mọi trình duyệt, kể cả Safari iOS).

export const ADJUSTMENTS = [
  { id: 'exposure', label: 'Phơi sáng', group: 'Ánh sáng' },
  { id: 'contrast', label: 'Tương phản', group: 'Ánh sáng' },
  { id: 'highlights', label: 'Vùng sáng', group: 'Ánh sáng' },
  { id: 'shadows', label: 'Vùng tối', group: 'Ánh sáng' },
  { id: 'warmth', label: 'Nhiệt độ', group: 'Màu sắc' },
  { id: 'saturation', label: 'Bão hoà', group: 'Màu sắc' },
  { id: 'sharpen', label: 'Sắc nét', group: 'Chi tiết', min: 0 },
  { id: 'grain', label: 'Hạt phim', group: 'Chi tiết', min: 0 },
];

export const NEUTRAL = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, warmth: 0, saturation: 0,
  sharpen: 0, grain: 0, fade: 0, tintR: 0, tintG: 0, tintB: 0, bw: 0,
};

// Giá trị -100..100 (sharpen, grain, fade: 0..100; bw: 0/100)
export const PRESETS = [
  { id: 'none', name: 'Gốc', p: {} },
  { id: 'coong', name: 'Coong', p: { exposure: 6, contrast: 12, warmth: 22, saturation: 6, fade: 18, grain: 18, tintR: 10, tintB: -6, highlights: -10 } },
  { id: 'phim', name: 'Phim ấm', p: { contrast: 8, warmth: 30, saturation: -8, fade: 26, grain: 26, shadows: 10, tintR: 6, tintG: 4 } },
  { id: 'hoaico', name: 'Hoài cổ', p: { contrast: -6, warmth: 12, saturation: -28, fade: 40, grain: 30, tintG: 10, tintB: 8, highlights: -18 } },
  { id: 'sua', name: 'Sữa', p: { exposure: 18, contrast: -14, warmth: 6, saturation: -10, fade: 22, shadows: 24, highlights: -8 } },
  { id: 'nang', name: 'Nắng', p: { exposure: 8, contrast: 16, warmth: 38, saturation: 18, highlights: -14, tintR: 6 } },
  { id: 'dem', name: 'Đêm', p: { exposure: -6, contrast: 24, warmth: -26, saturation: -6, tintB: 14, tintG: 4, shadows: -6, grain: 14 } },
  { id: 'caphe', name: 'Cà phê', p: { contrast: 10, warmth: 30, saturation: -40, fade: 20, tintR: 14, tintG: 6, tintB: -10, grain: 20 } },
  { id: 'bw', name: 'Đen trắng', p: { contrast: 22, bw: 100, grain: 22, shadows: -4 } },
  { id: 'bwsoft', name: 'Mực tàu', p: { contrast: -8, bw: 100, fade: 30, grain: 30, highlights: -12 } },
];

export function buildLook(presetId, intensity, adj) {
  const preset = PRESETS.find((x) => x.id === presetId) || PRESETS[0];
  const k = intensity / 100;
  const look = { ...NEUTRAL };
  for (const key of Object.keys(NEUTRAL)) {
    look[key] = (preset.p[key] || 0) * k + (adj[key] || 0);
  }
  return look;
}

export function lookKey(look) {
  return Object.keys(NEUTRAL).map((k) => Math.round(look[k] * 10)).join(',');
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function buildLUTs(L) {
  const e = Math.pow(2, (L.exposure / 100) * 1.3);
  const c = L.contrast / 100;
  const cf = c >= 0 ? 1 + c * 0.9 : 1 + c * 0.6;
  const hl = L.highlights / 100;
  const sh = L.shadows / 100;
  const w = L.warmth / 100;
  const fade = (L.fade / 100) * 0.2;
  const tint = [L.tintR / 100, L.tintG / 100, L.tintB / 100];
  const chMul = [1 + w * 0.14, 1 + w * 0.02, 1 - w * 0.16];
  const luts = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
  for (let ch = 0; ch < 3; ch++) {
    for (let i = 0; i < 256; i++) {
      let v = i / 255;
      v = v * chMul[ch];
      v = 1 - Math.pow(1 - clamp01(v), e); // phơi sáng mềm, không cháy
      v = v + sh * 1.4 * v * (1 - v) * (1 - v);
      v = v + hl * 1.4 * v * v * (1 - v);
      v = (v - 0.5) * cf + 0.5;
      v = clamp01(v);
      v = v + tint[ch] * 0.14 * (1 - v);
      v = fade + v * (1 - fade * 1.15);
      luts[ch][i] = Math.round(clamp01(v) * 255);
    }
  }
  return luts;
}

// Nhận canvas nguồn, trả về canvas mới đã áp màu.
export function applyLook(src, look, { seed = 1 } = {}) {
  const W = src.width;
  const H = src.height;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);
  const isNeutral = Object.keys(NEUTRAL).every((k) => Math.abs(look[k]) < 0.01);
  if (isNeutral) return out;

  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const [lr, lg, lb] = buildLUTs(look);
  const sat = look.bw >= 50 ? -1 : look.saturation / 100;
  const sf = 1 + sat;
  for (let i = 0; i < d.length; i += 4) {
    let r = lr[d[i]];
    let g = lg[d[i + 1]];
    let b = lb[d[i + 2]];
    if (sf !== 1) {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l + (r - l) * sf;
      g = l + (g - l) * sf;
      b = l + (b - l) * sf;
    }
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }

  if (look.sharpen > 0.5) sharpen(d, W, H, look.sharpen / 100);

  if (look.grain > 0.5) {
    const amt = (look.grain / 100) * 46;
    let s = seed * 9301 + 49297;
    // hạt to hơn một chút với ảnh lớn
    const cell = Math.max(1, Math.round(Math.max(W, H) / 1400));
    for (let y = 0; y < H; y += cell) {
      for (let x = 0; x < W; x += cell) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const n = ((s / 0x7fffffff) - 0.5) * amt;
        for (let yy = y; yy < Math.min(y + cell, H); yy++) {
          for (let xx = x; xx < Math.min(x + cell, W); xx++) {
            const i = (yy * W + xx) * 4;
            d[i] += n;
            d[i + 1] += n;
            d[i + 2] += n;
          }
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function sharpen(d, W, H, amount) {
  const src = new Uint8ClampedArray(d);
  const k = amount * 1.2;
  const row = W * 4;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * row + x * 4;
      for (let c = 0; c < 3; c++) {
        const p = i + c;
        const blur = (src[p - 4] + src[p + 4] + src[p - row] + src[p + row]) * 0.25;
        d[p] = src[p] + (src[p] - blur) * k;
      }
    }
  }
}

// Thu nhỏ ảnh về cạnh dài tối đa maxDim.
export function scaleTo(src, maxDim) {
  const sw = src.width || src.videoWidth;
  const sh = src.height || src.videoHeight;
  const s = Math.min(1, maxDim / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * s));
  c.height = Math.max(1, Math.round(sh * s));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

let nextId = 1;
export async function loadFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
    return makePhoto(scaleTo(img, 3000));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function makePhoto(canvas) {
  return { id: nextId++, full: canvas, preview: scaleTo(canvas, 1400), thumb: scaleTo(canvas, 200) };
}

// Bộ nhớ đệm ảnh đã áp màu
const cache = new Map();
export function getLooked(photo, which, look) {
  const key = `${photo.id}|${which}|${lookKey(look)}`;
  let c = cache.get(key);
  if (!c) {
    c = applyLook(photo[which], look, { seed: photo.id });
    cache.set(key, c);
    if (cache.size > 40) cache.delete(cache.keys().next().value);
  }
  return c;
}
