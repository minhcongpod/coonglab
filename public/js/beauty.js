/*
 * CoongLab · Beauty (làm đẹp trực tiếp trên camera)
 * - Nhận diện 478 điểm khuôn mặt bằng MediaPipe Face Landmarker (chạy trong trình duyệt, GPU).
 * - Pass 1 (WebGL): chỉnh dáng mặt bằng warp cục bộ quanh các điểm mốc (gò má, quai hàm, thon mặt, cằm, mũi, mắt to).
 * - Pass 2 (WebGL): mịn da bằng bộ lọc bilateral chỉ trong vùng da của khuôn mặt (tránh mắt, miệng), kèm sáng da.
 *
 * Dùng:
 *   const beauty = new CoongBeauty(videoEl, { onStatus });
 *   await beauty.init();            // tải MediaPipe + model (chỉ lần đầu)
 *   container.appendChild(beauty.canvas);
 *   beauty.setParam('smooth', 0.6); // 0..1 (riêng 'chin' là -1..1)
 *   beauty.start(); beauty.stop();
 *   const frame = beauty.canvas;    // dùng làm nguồn khi chụp (drawImage)
 */
(function () {
  'use strict';

  var MP_VERSION = '0.10.14';
  var DEFAULTS = {
    visionModule: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VERSION + '/vision_bundle.mjs',
    wasmRoot: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VERSION + '/wasm',
    modelUrl: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    maxSide: 1280,
    captureSide: 1920,
    lutBase: '/img/beauty/'
  };

  // Các thông số. min/max dùng cho slider. group: beauty | color
  var PARAMS = [
    { key: 'smooth', group: 'beauty', label: 'Mịn da',    min: 0,  max: 1, def: 0.5 },
    { key: 'white',  group: 'beauty', label: 'Sáng da',   min: 0,  max: 1, def: 0.2 },
    { key: 'slim',   group: 'beauty', label: 'Thon mặt',  min: 0,  max: 1, def: 0.2 },
    { key: 'cheek',  group: 'beauty', label: 'Gò má',     min: 0,  max: 1, def: 0 },
    { key: 'jaw',    group: 'beauty', label: 'Quai hàm',  min: 0,  max: 1, def: 0 },
    { key: 'chin',   group: 'beauty', label: 'Cằm',       min: -1, max: 1, def: 0 },
    { key: 'nose',   group: 'beauty', label: 'Mũi',       min: 0,  max: 1, def: 0 },
    { key: 'eye',    group: 'beauty', label: 'Mắt to',    min: 0,  max: 1, def: 0.15 },
    { key: 'lipstick', group: 'beauty', label: 'Son môi', min: 0,  max: 1, def: 0 },
    { key: 'blush',  group: 'beauty', label: 'Má hồng',   min: 0,  max: 1, def: 0 },
    { key: 'exposure', group: 'color', label: 'Phơi sáng', min: -1, max: 1, def: 0 },
    { key: 'bright', group: 'color', label: 'Độ sáng',    min: -1, max: 1, def: 0 },
    { key: 'contrast', group: 'color', label: 'Tương phản', min: -1, max: 1, def: 0 },
    { key: 'sat',    group: 'color', label: 'Bão hoà',    min: -1, max: 1, def: 0 },
    { key: 'hue',    group: 'color', label: 'Sắc độ',     min: -1, max: 1, def: 0 },
    { key: 'temp',   group: 'color', label: 'Nhiệt độ',   min: -1, max: 1, def: 0 },
    { key: 'tint',   group: 'color', label: 'Tông màu',   min: -1, max: 1, def: 0 },
    { key: 'red',    group: 'color', label: 'Đỏ',         min: -1, max: 1, def: 0 },
    { key: 'green',  group: 'color', label: 'Xanh lá',    min: -1, max: 1, def: 0 },
    { key: 'blue',   group: 'color', label: 'Xanh dương', min: -1, max: 1, def: 0 },
    { key: 'lumRange', group: 'color', label: 'Dải sáng', min: 0,  max: 1, def: 0 }
  ];

  // Hiệu ứng (chọn 1). amt: cường độ mặc định 0..1
  var EFFECTS = [
    { id: 'none',       label: 'Không',        amt: 0 },
    { id: 'gray',       label: 'Đen trắng',    amt: 1 },
    { id: 'invert',     label: 'Âm bản',       amt: 1 },
    { id: 'sketch',     label: 'Phác hoạ',     amt: 0.4 },
    { id: 'toon',       label: 'Hoạt hình',    amt: 0.5 },
    { id: 'smoothtoon', label: 'Hoạt hình mịn', amt: 0.5 },
    { id: 'crosshatch', label: 'Gạch chéo',    amt: 0.4 },
    { id: 'emboss',     label: 'Chạm nổi',     amt: 0.3 },
    { id: 'halftone',   label: 'Chấm in',      amt: 0.3 },
    { id: 'pixel',      label: 'Pixel',        amt: 0.3 },
    { id: 'posterize',  label: 'Áp phích',     amt: 0.6 },
    { id: 'glass',      label: 'Cầu kính',     amt: 0.5 },
    { id: 'sphere',     label: 'Khúc xạ cầu',  amt: 0.5 },
    { id: 'sobel',      label: 'Viền sáng',    amt: 0.4 },
    { id: 'canny',      label: 'Nét vẽ',       amt: 0.5 },
    { id: 'blur',       label: 'Làm mờ',       amt: 0.4 },
    { id: 'iosblur',    label: 'Kính mờ',      amt: 0.6 },
    { id: 'bilateral',  label: 'Mịn ảnh',      amt: 0.5 }
  ];

  var MAX_PTS = 24;

  var VS = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main(){',
    '  vUv = vec2(aPos.x*0.5+0.5, 0.5-aPos.y*0.5);', // vUv (0,0) = góc trên-trái ảnh
    '  gl_Position = vec4(aPos,0.0,1.0);',
    '}'
  ].join('\n');

  // Pass 1: warp
  var FS_WARP = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uTex;',
    'uniform vec2 uRes;',
    'uniform int uCount;',
    'uniform vec2 uC[' + MAX_PTS + '];',
    'uniform vec2 uD[' + MAX_PTS + '];',
    'uniform float uR[' + MAX_PTS + '];',
    'uniform vec3 uEyeL;', // x,y,r (px)
    'uniform vec3 uEyeR;',
    'uniform float uEyeAmt;',
    'vec2 magnify(vec2 p, vec3 e, float a){',
    '  vec2 d = p - e.xy; float dist = length(d);',
    '  if (dist < e.z && e.z > 0.0) {',
    '    float t = dist / e.z;',
    '    float k = 1.0 - a * (1.0 - t*t);',
    '    return e.xy + d * k;',
    '  }',
    '  return p;',
    '}',
    'void main(){',
    '  vec2 p = vUv * uRes;',
    '  vec2 src = p;',
    '  for (int i = 0; i < ' + MAX_PTS + '; i++) {',
    '    if (i >= uCount) break;',
    '    vec2 d = p - uC[i];',
    '    float r = uR[i];',
    '    float dist = length(d);',
    '    if (dist < r) {',
    '      float t = 1.0 - dist / r;',
    '      float w = t * t * (3.0 - 2.0 * t);',
    '      src -= uD[i] * w;',
    '    }',
    '  }',
    '  if (uEyeAmt > 0.0) { src = magnify(src, uEyeL, uEyeAmt); src = magnify(src, uEyeR, uEyeAmt); }',
    '  gl_FragColor = texture2D(uTex, clamp(src / uRes, 0.0, 1.0));',
    '}'
  ].join('\n');

  // Pass 2–3: làm mờ trung bình (box blur tách ngang/dọc, nửa độ phân giải)
  var FS_BLUR = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uTex;',
    'uniform vec2 uStep;',
    'vec3 T(vec2 uv){ return texture2D(uTex, vec2(uv.x, 1.0 - uv.y)).rgb; }',
    'void main(){',
    '  vec3 s = vec3(0.0);',
    '  for (int i = -4; i <= 4; i++) s += T(vUv + uStep * float(i));',
    '  gl_FragColor = vec4(s / 9.0, 1.0);',
    '}'
  ].join('\n');

  // Pass 4: mịn da + trắng da. Thuật toán và bảng màu (LUT) chuyển từ GPUPixel
  // (https://github.com/pixpark/gpupixel, Apache License 2.0, © PixPark): beauty_face_unit_filter.cc
  var FS_BEAUTY = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uTex;',
    'uniform sampler2D uMean;',
    'uniform sampler2D uGray;',
    'uniform sampler2D uOrigin;',
    'uniform sampler2D uSkin;',
    'uniform sampler2D uCustom;',
    'uniform vec2 uRes;',
    'uniform float uSmooth;',
    'uniform float uWhite;',
    'uniform float uSharpen;',
    'uniform float uLut;',
    'uniform vec4 uFace;',
    'uniform float uAngle;',
    'uniform float uHasFace;',
    'uniform sampler2D uLip;',
    'uniform float uLipAmt;',
    'uniform vec3 uLipColor;',
    'uniform vec3 uBlushA;',
    'uniform vec3 uBlushB;',
    'uniform float uBlushAmt;',
    'uniform vec3 uBlushColor;',
    'vec3 T(sampler2D s, vec2 uv){ return texture2D(s, vec2(uv.x, 1.0 - uv.y)).rgb; }',
    'float ell(vec2 p, vec4 e, float soft){',
    '  vec2 d = p - e.xy; float c = cos(uAngle), s = sin(uAngle);',
    '  d = vec2(c*d.x + s*d.y, -s*d.x + c*d.y);',
    '  float v = length(d / max(e.zw, vec2(1.0)));',
    '  return 1.0 - smoothstep(1.0 - soft, 1.0, v);',
    '}',
    'vec3 lut64(sampler2D t, vec3 c){',
    '  c = clamp(c, 0.0, 1.0);',
    '  float b = c.b * 15.0;',
    '  vec2 q1; q1.y = floor(floor(b) * 0.25); q1.x = floor(b) - q1.y * 4.0;',
    '  vec2 q2; q2.y = floor(ceil(b) * 0.25); q2.x = ceil(b) - q2.y * 4.0;',
    '  vec2 tp = c.rg * 0.234375 + 0.0078125;',
    '  return mix(texture2D(t, q1 * 0.25 + tp).rgb, texture2D(t, q2 * 0.25 + tp).rgb, fract(b));',
    '}',
    'vec3 lut512(sampler2D t, vec3 c){',
    '  float b = c.b * 63.0;',
    '  vec2 q1; q1.y = floor(floor(b) / 8.0); q1.x = floor(b) - q1.y * 8.0;',
    '  vec2 q2; q2.y = floor(ceil(b) / 8.0); q2.x = ceil(b) - q2.y * 8.0;',
    '  vec2 off = 0.5 / 512.0 + (1.0 / 8.0 - 1.0 / 512.0) * c.rg;',
    '  return mix(texture2D(t, q1 / 8.0 + off).rgb, texture2D(t, q2 / 8.0 + off).rgb, fract(b));',
    '}',
    'void main(){',
    '  vec2 p = vUv * uRes;',
    '  vec3 iColor = T(uTex, vUv);',
    '  vec3 color = iColor;',
    '  float fm = uHasFace > 0.5 ? mix(0.3, 1.0, ell(p, uFace, 0.35)) : 1.0;',
    '  if (uSmooth > 0.0) {',
    '    vec3 meanColor = T(uMean, vUv);',
    '    vec3 dc = (iColor - meanColor) * 7.07;',
    '    vec3 varColor = min(dc * dc, 1.0);',
    '    float pm = clamp((min(iColor.r, meanColor.r - 0.1) - 0.2) * 4.0, 0.0, 1.0);',
    '    float meanVar = (varColor.r + varColor.g + varColor.b) / 3.0;',
    '    float kMin = clamp((1.0 - meanVar / (meanVar + 0.1)) * pm * uSmooth * fm, 0.0, 1.0);',
    '    vec3 resultColor = mix(iColor, meanColor, kMin);',
    '    vec2 px = 1.0 / uRes;',
    '    vec3 sum = 0.25 * iColor;',
    '    sum += 0.125 * (T(uTex, vUv + vec2(-px.x, 0.0)) + T(uTex, vUv + vec2(px.x, 0.0)) + T(uTex, vUv + vec2(0.0, -px.y)) + T(uTex, vUv + vec2(0.0, px.y)));',
    '    sum += 0.0625 * (T(uTex, vUv + px) + T(uTex, vUv - px) + T(uTex, vUv + vec2(-px.x, px.y)) + T(uTex, vUv + vec2(px.x, -px.y)));',
    '    color = resultColor + uSharpen * (iColor - sum) * 2.0;',
    '  }',
    '  if (uWhite > 0.0 && uLut > 0.5) {',
    '    vec3 colorEPM = color;',
    '    color = clamp((colorEPM - vec3(0.025882)) * 1.02657, 0.0, 1.0);',
    '    vec3 texel = vec3(texture2D(uGray, vec2(color.r, 0.5)).r, texture2D(uGray, vec2(color.g, 0.5)).g, texture2D(uGray, vec2(color.b, 0.5)).b);',
    '    texel = mix(color, texel, 0.5);',
    '    texel = mix(colorEPM, texel, 0.7);',
    '    texel = mix(lut64(uOrigin, texel), color, 0.7);',
    '    color = clamp(lut64(uSkin, texel), 0.0, 1.0);',
    '    color = mix(color, lut512(uCustom, color), uWhite);',
    '    color = mix(colorEPM, color, mix(0.45, 1.0, fm));',
    '  }',
    '  if (uBlushAmt > 0.0) {',
    '    float ba = 1.0 - smoothstep(0.0, 1.0, distance(p, uBlushA.xy) / max(uBlushA.z, 1.0));',
    '    float bb = 1.0 - smoothstep(0.0, 1.0, distance(p, uBlushB.xy) / max(uBlushB.z, 1.0));',
    '    float bm = max(ba * ba, bb * bb) * uBlushAmt * 0.55;',
    '    vec3 sl = mix(2.0 * color * uBlushColor + color * color * (1.0 - 2.0 * uBlushColor), sqrt(color) * (2.0 * uBlushColor - 1.0) + 2.0 * color * (1.0 - uBlushColor), step(0.5, uBlushColor));',
    '    color = mix(color, mix(sl, color * uBlushColor, 0.35), bm);',
    '  }',
    '  if (uLipAmt > 0.0) {',
    '    float lm = T(uLip, vUv).r * uLipAmt;',
    '    vec3 ov = mix(2.0 * color * uLipColor, 1.0 - 2.0 * (1.0 - color) * (1.0 - uLipColor), step(0.5, color));',
    '    color = mix(color, mix(ov, color * uLipColor * 1.25, 0.35), lm * 0.75);',
    '  }',
    '  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  // ===== Màu + hiệu ứng (chuyển từ các filter của GPUPixel, Apache-2.0) =====
  var HEAD = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uTex;',
    'uniform vec2 uRes;',
    'uniform float uAmt;',
    'uniform float uPx;', // bước lấy mẫu (px)
    'vec4 T(vec2 uv){ return texture2D(uTex, vec2(uv.x, 1.0 - uv.y)); }',
    'float L(vec2 uv){ return dot(T(uv).rgb, vec3(0.2125, 0.7154, 0.0721)); }',
    'vec2 PX(){ return uPx / uRes; }'
  ].join('\n') + '\n';

  // Lấy 8 điểm lân cận (L) cho các bộ lọc 3x3
  var N3 = [
    'void n3(out float tl, out float t, out float tr, out float l, out float r, out float bl, out float b, out float br){',
    '  vec2 d = PX();',
    '  tl = L(vUv + vec2(-d.x, -d.y)); t = L(vUv + vec2(0.0, -d.y)); tr = L(vUv + vec2(d.x, -d.y));',
    '  l = L(vUv + vec2(-d.x, 0.0)); r = L(vUv + vec2(d.x, 0.0));',
    '  bl = L(vUv + vec2(-d.x, d.y)); b = L(vUv + vec2(0.0, d.y)); br = L(vUv + vec2(d.x, d.y));',
    '}'
  ].join('\n') + '\n';

  var FS_COLOR = HEAD + [
    'uniform float uExposure, uBright, uContrast, uSat, uHue, uTemp, uTint, uLumRange;',
    'uniform vec3 uRGB;',
    'void main(){',
    '  vec4 c = T(vUv);',
    '  vec3 rgb = c.rgb * pow(2.0, uExposure);',
    '  rgb += vec3(uBright);',
    '  rgb = (rgb - 0.5) * uContrast + 0.5;',
    '  float lum = dot(rgb, vec3(0.2125, 0.7154, 0.0721));',
    '  rgb = mix(vec3(lum), rgb, uSat);',
    '  if (uHue != 0.0) {',
    '    vec4 col = vec4(rgb, 0.0);',
    '    float Y = dot(col, vec4(0.299, 0.587, 0.114, 0.0));',
    '    float I = dot(col, vec4(0.595716, -0.274453, -0.321263, 0.0));',
    '    float Q = dot(col, vec4(0.211456, -0.522591, 0.31135, 0.0));',
    '    float hue = atan(Q, I) - uHue; float chroma = sqrt(I * I + Q * Q);',
    '    vec4 yiq = vec4(Y, chroma * cos(hue), chroma * sin(hue), 0.0);',
    '    rgb = vec3(dot(yiq, vec4(1.0, 0.9563, 0.6210, 0.0)), dot(yiq, vec4(1.0, -0.2721, -0.6474, 0.0)), dot(yiq, vec4(1.0, -1.1070, 1.7046, 0.0)));',
    '  }',
    '  if (uTemp != 0.0 || uTint != 0.0) {',
    '    mat3 toYIQ = mat3(0.299, 0.587, 0.114, 0.596, -0.274, -0.322, 0.212, -0.523, 0.311);',
    '    mat3 toRGB = mat3(1.0, 0.956, 0.621, 1.0, -0.272, -0.647, 1.0, -1.105, 1.702);',
    '    vec3 yiq = toYIQ * rgb;',
    '    yiq.b = clamp(yiq.b + uTint * 0.5226 * 0.1, -0.5226, 0.5226);',
    '    vec3 r2 = toRGB * yiq;',
    '    vec3 w = vec3(0.93, 0.54, 0.0);',
    '    vec3 pr = vec3(r2.r < 0.5 ? 2.0 * r2.r * w.r : 1.0 - 2.0 * (1.0 - r2.r) * (1.0 - w.r),',
    '                   r2.g < 0.5 ? 2.0 * r2.g * w.g : 1.0 - 2.0 * (1.0 - r2.g) * (1.0 - w.g),',
    '                   r2.b < 0.5 ? 2.0 * r2.b * w.b : 1.0 - 2.0 * (1.0 - r2.b) * (1.0 - w.b));',
    '    rgb = mix(r2, pr, uTemp);',
    '  }',
    '  rgb *= uRGB;',
    '  float lr = dot(rgb, vec3(0.2125, 0.7154, 0.0721));',
    '  rgb += (0.5 - lr) * uLumRange;',
    '  gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  var FX = {};
  FX.gray = HEAD + 'void main(){ vec4 c = T(vUv); float g = dot(c.rgb, vec3(0.2125, 0.7154, 0.0721)); gl_FragColor = vec4(mix(c.rgb, vec3(g), uAmt), 1.0); }';
  FX.invert = HEAD + 'void main(){ vec4 c = T(vUv); gl_FragColor = vec4(mix(c.rgb, 1.0 - c.rgb, uAmt), 1.0); }';
  FX.sketch = HEAD + N3 + [
    'void main(){ float tl,t,tr,l,r,bl,b,br; n3(tl,t,tr,l,r,bl,b,br);',
    '  float h = -tl - 2.0*t - tr + bl + 2.0*b + br; float v = -bl - 2.0*l - tl + br + 2.0*r + tr;',
    '  float mag = 1.0 - length(vec2(h, v)) * (0.5 + 2.5 * uAmt);',
    '  gl_FragColor = vec4(vec3(clamp(mag, 0.0, 1.0)), 1.0); }'
  ].join('\n');
  FX.toon = HEAD + N3 + [
    'void main(){ float tl,t,tr,l,r,bl,b,br; n3(tl,t,tr,l,r,bl,b,br);',
    '  float h = -tl - 2.0*t - tr + bl + 2.0*b + br; float v = -bl - 2.0*l - tl + br + 2.0*r + tr;',
    '  float mag = length(vec2(h, v)); vec4 c = T(vUv);',
    '  float q = mix(14.0, 5.0, uAmt);',
    '  vec3 post = (floor(c.rgb * q) + 0.5) / q;',
    '  float th = mix(0.35, 0.15, uAmt);',
    '  gl_FragColor = vec4(post * (1.0 - step(th, mag)), 1.0); }'
  ].join('\n');
  FX.crosshatch = HEAD + [
    'void main(){ float sp = mix(0.012, 0.05, uAmt); float lw = sp * 0.12;',
    '  vec2 tc = vec2(vUv.x, vUv.y * uRes.y / uRes.x);',
    '  float lum = L(vUv); vec3 col = vec3(1.0);',
    '  if (lum < 1.0 && mod(tc.x + tc.y, sp) <= lw) col = vec3(0.0);',
    '  if (lum < 0.75 && mod(tc.x - tc.y, sp) <= lw) col = vec3(0.0);',
    '  if (lum < 0.5 && mod(tc.x + tc.y - sp / 2.0, sp) <= lw) col = vec3(0.0);',
    '  if (lum < 0.3 && mod(tc.x - tc.y - sp / 2.0, sp) <= lw) col = vec3(0.0);',
    '  gl_FragColor = vec4(col, 1.0); }'
  ].join('\n');
  FX.emboss = HEAD + [
    'void main(){ vec2 d = PX(); float i = uAmt * 4.0;',
    '  vec3 s = T(vUv + vec2(-d.x, -d.y)).rgb * (-2.0 * i) + T(vUv + vec2(0.0, -d.y)).rgb * (-i)',
    '         + T(vUv + vec2(-d.x, 0.0)).rgb * (-i) + T(vUv).rgb + T(vUv + vec2(d.x, 0.0)).rgb * i',
    '         + T(vUv + vec2(0.0, d.y)).rgb * i + T(vUv + vec2(d.x, d.y)).rgb * (2.0 * i);',
    '  gl_FragColor = vec4(clamp(s, 0.0, 1.0), 1.0); }'
  ].join('\n');
  FX.halftone = HEAD + [
    'void main(){ float ps = mix(0.006, 0.03, uAmt); float ar = uRes.y / uRes.x;',
    '  vec2 psv = vec2(ps, ps / ar);',
    '  vec2 sp = floor(vUv / psv) * psv + 0.5 * psv;',
    '  vec2 tc = vec2(vUv.x, vUv.y * ar + 0.5 - 0.5 * ar);',
    '  vec2 asp = vec2(sp.x, sp.y * ar + 0.5 - 0.5 * ar);',
    '  float dd = distance(asp, tc);',
    '  float dotScale = 1.0 - dot(T(sp).rgb, vec3(0.2125, 0.7154, 0.0721));',
    '  float inside = 1.0 - step(dd, ps * 0.5 * dotScale);',
    '  gl_FragColor = vec4(vec3(inside), 1.0); }'
  ].join('\n');
  FX.pixel = HEAD + [
    'void main(){ float ps = mix(0.006, 0.06, uAmt); float ar = uRes.y / uRes.x;',
    '  vec2 psv = vec2(ps, ps / ar);',
    '  gl_FragColor = vec4(T(floor(vUv / psv) * psv + 0.5 * psv).rgb, 1.0); }'
  ].join('\n');
  FX.posterize = HEAD + 'void main(){ float lv = floor(mix(20.0, 3.0, uAmt)); vec4 c = T(vUv); gl_FragColor = vec4(floor(c.rgb * lv + 0.5) / lv, 1.0); }';
  var SPHERE_HEAD = [
    'vec3 sphereN(out float inside, out vec2 ctr, out float rad){',
    '  float ar = uRes.y / uRes.x; ctr = vec2(0.5); rad = mix(0.2, 0.48, uAmt);',
    '  vec2 tc = vec2(vUv.x, vUv.y * ar + 0.5 - 0.5 * ar);',
    '  float dc = distance(ctr, tc); inside = step(dc, rad); dc = dc / rad;',
    '  float depth = rad * sqrt(max(0.0, 1.0 - dc * dc));',
    '  return normalize(vec3(tc - ctr, depth));',
    '}'
  ].join('\n') + '\n';
  FX.glass = HEAD + SPHERE_HEAD + [
    'void main(){ float inside; vec2 ctr; float rad; vec3 n = sphereN(inside, ctr, rad);',
    '  vec3 rv = 2.0 * refract(vec3(0.0, 0.0, -1.0), n, 0.71); rv.xy = -rv.xy;',
    '  vec3 col = T((rv.xy + 1.0) * 0.5 + ctr - vec2(0.5)).rgb;',
    '  col += 2.5 * (1.0 - pow(clamp(dot(vec3(0.0, 0.0, 1.0), n), 0.0, 1.0), 0.25));',
    '  gl_FragColor = vec4(col * inside, 1.0); }'
  ].join('\n');
  FX.sphere = HEAD + SPHERE_HEAD + [
    'void main(){ float inside; vec2 ctr; float rad; vec3 n = sphereN(inside, ctr, rad);',
    '  vec3 rv = refract(vec3(0.0, 0.0, -1.0), n, 0.71);',
    '  gl_FragColor = vec4(T((rv.xy + 1.0) * 0.5).rgb * inside, 1.0); }'
  ].join('\n');
  FX.sobel = HEAD + N3 + [
    'void main(){ float tl,t,tr,l,r,bl,b,br; n3(tl,t,tr,l,r,bl,b,br);',
    '  float h = -tl - 2.0*t - tr + bl + 2.0*b + br; float v = -bl - 2.0*l - tl + br + 2.0*r + tr;',
    '  gl_FragColor = vec4(vec3(clamp(length(vec2(h, v)) * (0.5 + 3.0 * uAmt), 0.0, 1.0)), 1.0); }'
  ].join('\n');
  // Canny: 3 bước sau khi làm mờ
  FX.canny1 = HEAD + N3 + [ // hướng gradient
    'void main(){ float tl,t,tr,l,r,bl,b,br; n3(tl,t,tr,l,r,bl,b,br);',
    '  vec2 g; g.x = -bl - 2.0*l - tl + br + 2.0*r + tr; g.y = -tl - 2.0*t - tr + bl + 2.0*b + br;',
    '  float mag = length(g); vec2 nd = mag > 0.0 ? g / mag : vec2(0.0);',
    '  nd = sign(nd) * floor(abs(nd) + 0.617316); nd = (nd + 1.0) * 0.5;',
    '  gl_FragColor = vec4(mag, nd.x, nd.y, 1.0); }'
  ].join('\n');
  FX.canny2 = HEAD + [ // triệt tiêu không cực đại
    'void main(){ vec3 cur = T(vUv).rgb; vec2 gd = ((cur.gb * 2.0) - 1.0) * PX();',
    '  float m = step(T(vUv + gd).r, cur.r) * step(T(vUv - gd).r, cur.r);',
    '  float lo = mix(0.25, 0.05, uAmt), hi = lo * 4.0;',
    '  m *= smoothstep(lo, hi, cur.r);',
    '  gl_FragColor = vec4(vec3(m), 1.0); }'
  ].join('\n');
  FX.canny3 = HEAD + N3 + [ // giữ điểm yếu nối với điểm mạnh
    'void main(){ float tl,t,tr,l,r,bl,b,br; n3(tl,t,tr,l,r,bl,b,br); float c = T(vUv).r;',
    '  float sum = tl + t + tr + l + r + bl + b + br + c;',
    '  gl_FragColor = vec4(vec3(step(1.5, sum) * step(0.01, c)), 1.0); }'
  ].join('\n');
  FX.iosfinish = HEAD + [ // bão hoà 0.8 + thu hẹp dải sáng 0.6 (sau khi làm mờ)
    'void main(){ vec3 c = T(vUv).rgb; float g = dot(c, vec3(0.2125, 0.7154, 0.0721));',
    '  c = mix(vec3(g), c, 0.8); float l2 = dot(c, vec3(0.2125, 0.7154, 0.0721));',
    '  c += (0.5 - l2) * 0.6; gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }'
  ].join('\n');
  // Bilateral tách 2 chiều (GPUImage/GPUPixel bilateral_filter), uDir = hướng
  FX.bilateral = HEAD + [
    'uniform vec2 uDir;',
    'void main(){ vec4 c = T(vUv); vec2 st = uDir * PX();',
    '  float wts[5]; wts[0] = 0.18; wts[1] = 0.15; wts[2] = 0.12; wts[3] = 0.09; wts[4] = 0.05;',
    '  vec3 sum = c.rgb * wts[0]; float ws = wts[0];',
    '  for (int i = 1; i <= 4; i++) {',
    '    vec3 a = T(vUv + st * float(i)).rgb; vec3 b = T(vUv - st * float(i)).rgb;',
    '    float wa = (1.0 - min(distance(c.rgb, a) * 6.0, 1.0)) * wts[i];',
    '    float wb = (1.0 - min(distance(c.rgb, b) * 6.0, 1.0)) * wts[i];',
    '    sum += a * wa + b * wb; ws += wa + wb;',
    '  }',
    '  gl_FragColor = vec4(sum / ws, 1.0); }'
  ].join('\n');

  // Vẽ vùng môi (mặt nạ) từ các tam giác giữa viền ngoài và viền trong
  var VS_MASK = 'attribute vec2 aPos; uniform vec2 uRes; void main(){ gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0); }';
  var FS_MASK = 'precision mediump float; void main(){ gl_FragColor = vec4(1.0); }';
  var LIP_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
  var LIP_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];

  // Chỉ số điểm mốc MediaPipe (478 điểm). "A" = phía trái ảnh, "B" = phía phải ảnh.
  var LM = {
    top: 10, chin: 152, noseTip: 4, sideA: 234, sideB: 454,
    cheekA: [234, 93], cheekB: [454, 323],
    jawA: [172, 136], jawB: [397, 365],
    slimA: [132, 58, 150], slimB: [361, 288, 379],
    noseA: [129, 102], noseB: [358, 331],
    eyeA: [33, 133, 159, 145], eyeB: [362, 263, 386, 374],
    mouth: [61, 291, 0, 17]
  };

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, fs, vs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs || VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }
  function makeTex(gl) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  var landmarkerPromise = null;
  function loadLandmarker(opts) {
    if (landmarkerPromise) return landmarkerPromise;
    landmarkerPromise = import(opts.visionModule).then(function (vision) {
      return vision.FilesetResolver.forVisionTasks(opts.wasmRoot).then(function (fs) {
        var make = function (delegate) {
          return vision.FaceLandmarker.createFromOptions(fs, {
            baseOptions: { modelAssetPath: opts.modelUrl, delegate: delegate },
            runningMode: 'VIDEO', numFaces: 1
          });
        };
        return make('GPU').catch(function () { return make('CPU'); });
      });
    });
    landmarkerPromise.catch(function () { landmarkerPromise = null; });
    return landmarkerPromise;
  }

  function CoongBeauty(video, opts) {
    this.video = video;
    this.opts = Object.assign({}, DEFAULTS, window.COONG_BEAUTY_CONFIG || {}, opts || {});
    this.params = {};
    for (var i = 0; i < PARAMS.length; i++) this.params[PARAMS[i].key] = PARAMS[i].def;
    this.params.fx = 'none';
    this.params.fxAmt = 0;
    this.lipColor = [0.78, 0.16, 0.25];
    this.blushColor = [1.0, 0.45, 0.5];
    CoongBeauty.instance = this;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'beauty-canvas';
    this.lm = null;       // điểm mốc đã làm mượt (px)
    this.lostFrames = 0;
    this.running = false;
    this.ready = false;
    this._lastVideoTime = -1;
    this._loop = this._loop.bind(this);
  }

  CoongBeauty.PARAMS = PARAMS;
  CoongBeauty.EFFECTS = EFFECTS;
  CoongBeauty.isSupported = function () {
    try { var c = document.createElement('canvas'); return !!c.getContext('webgl'); } catch (e) { return false; }
  };
  CoongBeauty.preload = function (opts) { return loadLandmarker(Object.assign({}, DEFAULTS, window.COONG_BEAUTY_CONFIG || {}, opts || {})); };

  CoongBeauty.prototype._status = function (s) { if (this.opts.onStatus) this.opts.onStatus(s); };

  CoongBeauty.prototype.init = function () {
    var self = this;
    if (this.ready) return Promise.resolve(this);
    this._initGL();
    this._status('loading');
    return loadLandmarker(this.opts).then(function (lmk) {
      self.landmarker = lmk; self.ready = true; self._status('ready'); return self;
    }, function (err) {
      // Không tải được model: vẫn chạy mịn da? Không — mịn da cần vùng mặt. Báo lỗi để UI ẩn tính năng.
      self._status('error'); throw err;
    });
  };

  CoongBeauty.prototype._initGL = function () {
    if (this.gl) return;
    var gl = this.canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
    if (!gl) throw new Error('WebGL không khả dụng');
    this.gl = gl;
    var buf = this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.pWarp = program(gl, FS_WARP);
    this.pBlur = program(gl, FS_BLUR);
    this.pBeauty = program(gl, FS_BEAUTY);
    this.texVideo = makeTex(gl);
    this.rtWarp = { tex: makeTex(gl), fbo: gl.createFramebuffer() };
    this.rtH = { tex: makeTex(gl), fbo: gl.createFramebuffer() };
    this.rtV = { tex: makeTex(gl), fbo: gl.createFramebuffer() };
    this.rtA = { tex: makeTex(gl), fbo: gl.createFramebuffer() };
    this.rtB = { tex: makeTex(gl), fbo: gl.createFramebuffer() };
    this.rtLip = { tex: makeTex(gl), fbo: gl.createFramebuffer() };
    this.lipBuf = gl.createBuffer();
    this._progs = {};
    this._w = 0; this._h = 0;
    this._loadLuts();
  };

  CoongBeauty.prototype._loadLuts = function () {
    var self = this, gl = this.gl, base = this.opts.lutBase || '/img/beauty/';
    var names = ['lookup_gray', 'lookup_origin', 'lookup_skin', 'lookup_light'], left = names.length;
    this.luts = [];
    this.lutReady = false;
    names.forEach(function (n, i) {
      var tex = makeTex(gl), img = new Image();
      self.luts[i] = tex;
      img.onload = function () {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
        if (--left === 0) self.lutReady = true;
      };
      img.src = base + n + '.png';
    });
  };

  function sizeRT(gl, rt, w, h) {
    gl.bindTexture(gl.TEXTURE_2D, rt.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.tex, 0);
    rt.w = w; rt.h = h;
  }

  CoongBeauty.prototype._resize = function (w, h) {
    if (w === this._w && h === this._h) return;
    var gl = this.gl;
    this._w = w; this._h = h;
    this.canvas.width = w; this.canvas.height = h;
    sizeRT(gl, this.rtWarp, w, h);
    var hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    sizeRT(gl, this.rtH, hw, hh);
    sizeRT(gl, this.rtV, hw, hh);
    sizeRT(gl, this.rtA, w, h);
    sizeRT(gl, this.rtB, w, h);
    sizeRT(gl, this.rtLip, hw, hh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  CoongBeauty.prototype.isActive = function () {
    if (this.params.fx && this.params.fx !== 'none') return true;
    for (var i = 0; i < PARAMS.length; i++) if (Math.abs(this.params[PARAMS[i].key]) > 0.005) return true;
    return false;
  };
  // Có thông số cần nhận diện khuôn mặt không (để biết có cần tải MediaPipe)
  CoongBeauty.prototype.needsFace = function () {
    for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].group === 'beauty' && Math.abs(this.params[PARAMS[i].key]) > 0.005) return true;
    return false;
  };
  CoongBeauty.prototype.setParam = function (k, v) { this.params[k] = v; };
  CoongBeauty.prototype.setParams = function (o) { Object.assign(this.params, o); };
  CoongBeauty.prototype.reset = function () {
    for (var i = 0; i < PARAMS.length; i++) this.params[PARAMS[i].key] = 0;
    this.params.fx = 'none'; this.params.fxAmt = 0;
  };
  CoongBeauty.prototype.resetGroup = function (g) {
    if (g === 'fx') { this.params.fx = 'none'; this.params.fxAmt = 0; return; }
    for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].group === g) this.params[PARAMS[i].key] = 0;
  };
  CoongBeauty.prototype._prog = function (name, src, vs) {
    if (!this._progs[name]) this._progs[name] = program(this.gl, src, vs);
    return this._progs[name];
  };

  // Một lượt vẽ toàn khung: src (texture) → dst (render target, null = màn hình)
  CoongBeauty.prototype._pass = function (prog, srcTex, dst, set) {
    var gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fbo : null);
    gl.viewport(0, 0, dst ? dst.w : this._w, dst ? dst.h : this._h);
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(prog.u.uTex, 0);
    if (prog.u.uRes) gl.uniform2f(prog.u.uRes, this._w, this._h);
    if (set) set(prog.u, gl);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // Danh sách các lượt hậu kỳ (màu + hiệu ứng)
  CoongBeauty.prototype._postSteps = function () {
    var pr = this.params, steps = [], self = this;
    var sc = Math.min(this._w, this._h) / 720;
    var colorOn = false;
    for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].group === 'color' && Math.abs(pr[PARAMS[i].key]) > 0.005) colorOn = true;
    if (colorOn) {
      steps.push({ prog: this._prog('color', FS_COLOR), set: function (u, gl) {
        gl.uniform1f(u.uExposure, pr.exposure);
        gl.uniform1f(u.uBright, pr.bright * 0.25);
        gl.uniform1f(u.uContrast, 1 + pr.contrast * 0.5);
        gl.uniform1f(u.uSat, 1 + pr.sat);
        gl.uniform1f(u.uHue, pr.hue * Math.PI);
        gl.uniform1f(u.uTemp, pr.temp * 0.35);
        gl.uniform1f(u.uTint, pr.tint * 2);
        gl.uniform3f(u.uRGB, 1 + pr.red * 0.5, 1 + pr.green * 0.5, 1 + pr.blue * 0.5);
        gl.uniform1f(u.uLumRange, pr.lumRange * 0.6);
      } });
    }
    var fx = pr.fx, amt = pr.fxAmt;
    if (!fx || fx === 'none') return steps;
    function add(name, px, extra) {
      steps.push({ prog: self._prog(name, FX[name] || FS_BLUR), set: function (u, gl) {
        if (u.uAmt) gl.uniform1f(u.uAmt, amt);
        if (u.uPx) gl.uniform1f(u.uPx, px || Math.max(1, sc));
        if (extra) extra(u, gl);
      } });
    }
    function blur(spacing) { // box blur 2 chiều (FS_BLUR)
      var w = self._w, h = self._h;
      steps.push({ prog: self._prog('blur', FS_BLUR), set: function (u, gl) { gl.uniform2f(u.uStep, spacing / w, 0); } });
      steps.push({ prog: self._prog('blur', FS_BLUR), set: function (u, gl) { gl.uniform2f(u.uStep, 0, spacing / h); } });
    }
    if (fx === 'smoothtoon') { blur(Math.max(0.6, sc * 0.6)); add('toon'); }
    else if (fx === 'canny') { blur(Math.max(0.6, sc * 0.6)); add('canny1'); add('canny2'); add('canny3'); }
    else if (fx === 'blur') { var sp = (0.6 + amt * 4) * sc; blur(sp); blur(sp * 0.5); blur(sp * 0.25); }
    else if (fx === 'iosblur') { var s2 = (1.5 + amt * 5) * sc; blur(s2); blur(s2 * 0.5); blur(s2 * 0.25); add('iosfinish'); }
    else if (fx === 'bilateral') {
      var bp = Math.max(1, (0.8 + amt * 2.5) * sc);
      add('bilateral', bp, function (u, gl) { gl.uniform2f(u.uDir, 1, 0); });
      add('bilateral', bp, function (u, gl) { gl.uniform2f(u.uDir, 0, 1); });
    }
    else if (FX[fx]) add(fx);
    return steps;
  };

  CoongBeauty.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    this._raf = requestAnimationFrame(this._loop);
  };
  CoongBeauty.prototype.stop = function () {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this.lm = null;
  };

  CoongBeauty.prototype._loop = function () {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._loop);
    try { this.renderFrame(); } catch (e) { if (window.console) console.warn('[beauty]', e); }
  };

  CoongBeauty.prototype._detect = function (w, h) {
    var v = this.video;
    if (!this.landmarker || v.currentTime === this._lastVideoTime) return;
    this._lastVideoTime = v.currentTime;
    var res = this.landmarker.detectForVideo(v, performance.now());
    var pts = res && res.faceLandmarks && res.faceLandmarks[0];
    if (!pts) {
      if (++this.lostFrames > 6) this.lm = null;
      return;
    }
    this.lostFrames = 0;
    var n = pts.length;
    if (!this.lm || this.lm.length !== n * 2) {
      this.lm = new Float32Array(n * 2);
      for (var i = 0; i < n; i++) { this.lm[i * 2] = pts[i].x * w; this.lm[i * 2 + 1] = pts[i].y * h; }
      return;
    }
    // Làm mượt (EMA) chống rung; di chuyển nhanh thì bám nhanh hơn
    var dx = pts[LM.noseTip].x * w - this.lm[LM.noseTip * 2];
    var dy = pts[LM.noseTip].y * h - this.lm[LM.noseTip * 2 + 1];
    var a = Math.min(0.85, 0.35 + Math.sqrt(dx * dx + dy * dy) / 40);
    for (var j = 0; j < n; j++) {
      this.lm[j * 2] += (pts[j].x * w - this.lm[j * 2]) * a;
      this.lm[j * 2 + 1] += (pts[j].y * h - this.lm[j * 2 + 1]) * a;
    }
  };

  function P(lm, i) { return [lm[i * 2], lm[i * 2 + 1]]; }
  function avg(lm, ids) { var x = 0, y = 0; for (var i = 0; i < ids.length; i++) { x += lm[ids[i] * 2]; y += lm[ids[i] * 2 + 1]; } return [x / ids.length, y / ids.length]; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  // Hướng "vào trong" (về trục giữa mặt) cho điểm q
  function inward(q, top, chin) {
    var ax = chin[0] - top[0], ay = chin[1] - top[1];
    var L2 = ax * ax + ay * ay || 1;
    var t = ((q[0] - top[0]) * ax + (q[1] - top[1]) * ay) / L2;
    var px = top[0] + ax * t, py = top[1] + ay * t;
    var dx = px - q[0], dy = py - q[1], L = Math.hypot(dx, dy) || 1;
    return [dx / L, dy / L];
  }

  CoongBeauty.prototype._shape = function () {
    var lm = this.lm, pr = this.params;
    var C = [], D = [], R = [];
    if (!lm) return { C: C, D: D, R: R };
    var top = P(lm, LM.top), chin = P(lm, LM.chin);
    var W = dist(P(lm, LM.sideA), P(lm, LM.sideB));
    function push(ids, amt, rad, strength) {
      if (!amt) return;
      for (var i = 0; i < ids.length; i++) {
        var q = P(lm, ids[i]), dir = inward(q, top, chin), m = W * strength * amt;
        C.push(q[0], q[1]); D.push(dir[0] * m, dir[1] * m); R.push(W * rad);
      }
    }
    push(LM.cheekA, pr.cheek, 0.22, 0.04); push(LM.cheekB, pr.cheek, 0.22, 0.04);
    push(LM.jawA, pr.jaw, 0.20, 0.045); push(LM.jawB, pr.jaw, 0.20, 0.045);
    push(LM.slimA, pr.slim, 0.26, 0.04); push(LM.slimB, pr.slim, 0.26, 0.04);
    if (pr.nose) {
      var nc = P(lm, LM.noseTip);
      var nids = LM.noseA.concat(LM.noseB);
      for (var k = 0; k < nids.length; k++) {
        var q = P(lm, nids[k]), dx = nc[0] - q[0], dy = nc[1] - q[1], L = Math.hypot(dx, dy) || 1, m = W * 0.03 * pr.nose;
        C.push(q[0], q[1]); D.push(dx / L * m, dy / L * m); R.push(W * 0.09);
      }
    }
    if (pr.chin) {
      var ax = chin[0] - top[0], ay = chin[1] - top[1], L3 = Math.hypot(ax, ay) || 1, mc = W * 0.06 * pr.chin;
      C.push(chin[0], chin[1]); D.push(ax / L3 * mc, ay / L3 * mc); R.push(W * 0.28);
    }
    return { C: C, D: D, R: R, W: W };
  };

  // maxSide: tuỳ chọn, dùng độ phân giải cao hơn cho lúc chụp
  CoongBeauty.prototype.renderFrame = function (maxSide) {
    var v = this.video, gl = this.gl;
    if (!gl || !v.videoWidth || v.readyState < 2) return false;
    var vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(1, (maxSide || this.opts.maxSide) / Math.max(vw, vh));
    var w = Math.round(vw * sc), h = Math.round(vh * sc);
    var prevW = this._w;
    this._resize(w, h);
    if (prevW && prevW !== w && this.lm) { // đổi độ phân giải: đổi toạ độ điểm mốc theo
      var f = w / prevW;
      for (var i = 0; i < this.lm.length; i++) this.lm[i] *= f;
    }
    if (this.ready) this._detect(w, h);

    gl.bindTexture(gl.TEXTURE_2D, this.texVideo);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);

    var lm = this.lm, pr = this.params, sh = this._shape();

    // Pass 1: chỉnh dáng mặt → rtWarp
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtWarp.fbo);
    gl.viewport(0, 0, w, h);
    var pw = this.pWarp; gl.useProgram(pw.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texVideo);
    gl.uniform1i(pw.u.uTex, 0);
    gl.uniform2f(pw.u.uRes, w, h);
    var cnt = Math.min(MAX_PTS, sh.R.length);
    gl.uniform1i(pw.u.uCount, cnt);
    if (cnt) {
      gl.uniform2fv(pw.u.uC, new Float32Array(sh.C.slice(0, cnt * 2)));
      gl.uniform2fv(pw.u.uD, new Float32Array(sh.D.slice(0, cnt * 2)));
      gl.uniform1fv(pw.u.uR, new Float32Array(sh.R.slice(0, cnt)));
    }
    var eyeL = [0, 0, 0], eyeR = [0, 0, 0], face = [0, 0, 0, 0], ang = 0;
    if (lm) {
      var ca = avg(lm, LM.eyeA), cb = avg(lm, LM.eyeB);
      var wa = dist(P(lm, 33), P(lm, 133)), wb = dist(P(lm, 362), P(lm, 263));
      eyeL = [ca[0], ca[1], wa * 1.1]; eyeR = [cb[0], cb[1], wb * 1.1];
      var t = P(lm, LM.top), c = P(lm, LM.chin), A = P(lm, LM.sideA), B = P(lm, LM.sideB);
      ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
      face = [(t[0] + c[0]) / 2, (t[1] + c[1]) / 2 + dist(t, c) * 0.02, dist(A, B) * 0.55, dist(t, c) * 0.56];
    }
    gl.uniform3fv(pw.u.uEyeL, eyeL); gl.uniform3fv(pw.u.uEyeR, eyeR);
    gl.uniform1f(pw.u.uEyeAmt, lm ? pr.eye * 0.18 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2–3: ảnh trung bình (box blur), bước lấy mẫu theo cỡ mặt
    if (pr.smooth > 0) {
      var spacing = Math.max(1.5, (sh.W || Math.min(w, h) * 0.45) * 0.0115);
      var pb = this.pBlur; gl.useProgram(pb.p);
      gl.uniform1i(pb.u.uTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtH.fbo);
      gl.viewport(0, 0, this.rtH.w, this.rtH.h);
      gl.bindTexture(gl.TEXTURE_2D, this.rtWarp.tex);
      gl.uniform2f(pb.u.uStep, spacing / w, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtV.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.rtH.tex);
      gl.uniform2f(pb.u.uStep, 0, spacing / h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Mặt nạ môi (cho son môi)
    var lipOn = lm && pr.lipstick > 0.005;
    if (lipOn) {
      var tri = [];
      for (var li = 0; li < LIP_OUT.length; li++) {
        var lj = (li + 1) % LIP_OUT.length;
        var o1 = P(lm, LIP_OUT[li]), o2 = P(lm, LIP_OUT[lj]), i1 = P(lm, LIP_IN[li]), i2 = P(lm, LIP_IN[lj]);
        tri.push(o1[0], o1[1], o2[0], o2[1], i1[0], i1[1], i1[0], i1[1], o2[0], o2[1], i2[0], i2[1]);
      }
      var pm = this._prog('mask', FS_MASK, VS_MASK);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtLip.fbo);
      gl.viewport(0, 0, this.rtLip.w, this.rtLip.h);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(pm.p);
      gl.uniform2f(pm.u.uRes, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lipBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tri), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, tri.length / 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      // làm mềm mép môi: rtLip → rtH → rtLip
      var lsp = Math.max(1, (sh.W || w * 0.3) * 0.006);
      var pbl = this.pBlur; gl.useProgram(pbl.p);
      gl.uniform1i(pbl.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtH.fbo);
      gl.viewport(0, 0, this.rtH.w, this.rtH.h);
      gl.bindTexture(gl.TEXTURE_2D, this.rtLip.tex);
      gl.uniform2f(pbl.u.uStep, lsp / w, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtLip.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.rtH.tex);
      gl.uniform2f(pbl.u.uStep, 0, lsp / h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Pass 4: mịn + trắng da + son + má hồng → rtA (nếu còn hậu kỳ) hoặc màn hình
    var steps = this._postSteps();
    gl.bindFramebuffer(gl.FRAMEBUFFER, steps.length ? this.rtA.fbo : null);
    gl.viewport(0, 0, w, h);
    var pq = this.pBeauty; gl.useProgram(pq.p);
    var units = [this.rtWarp.tex, this.rtV.tex].concat(this.luts, [this.rtLip.tex]);
    var names = ['uTex', 'uMean', 'uGray', 'uOrigin', 'uSkin', 'uCustom', 'uLip'];
    for (var k = 0; k < names.length; k++) {
      gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, units[k]);
      gl.uniform1i(pq.u[names[k]], k);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(pq.u.uRes, w, h);
    gl.uniform1f(pq.u.uSmooth, pr.smooth);
    gl.uniform1f(pq.u.uWhite, pr.white * 0.5);
    gl.uniform1f(pq.u.uSharpen, pr.smooth > 0 ? 0.12 : 0);
    gl.uniform1f(pq.u.uLut, this.lutReady ? 1 : 0);
    gl.uniform4fv(pq.u.uFace, face);
    gl.uniform1f(pq.u.uAngle, ang);
    gl.uniform1f(pq.u.uHasFace, lm ? 1 : 0);
    gl.uniform1f(pq.u.uLipAmt, lipOn ? pr.lipstick : 0);
    gl.uniform3fv(pq.u.uLipColor, this.lipColor);
    var blushOn = lm && pr.blush > 0.005, bA = [0, 0, 0], bB = [0, 0, 0];
    if (blushOn) {
      var ca2 = avg(lm, [205, 50, 117]), cb2 = avg(lm, [425, 280, 346]), br = (sh.W || 1) * 0.17;
      bA = [ca2[0], ca2[1], br]; bB = [cb2[0], cb2[1], br];
    }
    gl.uniform3fv(pq.u.uBlushA, bA); gl.uniform3fv(pq.u.uBlushB, bB);
    gl.uniform1f(pq.u.uBlushAmt, blushOn ? pr.blush : 0);
    gl.uniform3fv(pq.u.uBlushColor, this.blushColor);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Hậu kỳ: ping-pong rtA ↔ rtB, lượt cuối vẽ ra màn hình
    var cur = this.rtA;
    for (var si = 0; si < steps.length; si++) {
      var last = si === steps.length - 1;
      var dst = last ? null : (cur === this.rtA ? this.rtB : this.rtA);
      this._pass(steps[si].prog, cur.tex, dst, steps[si].set);
      if (dst) cur = dst;
    }
    return true;
  };

  window.CoongBeauty = CoongBeauty;
})();
