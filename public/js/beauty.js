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
import { dropFinder, faceFinder } from './face.js';

(function () {
  'use strict';

  var DEFAULTS = {
    maxSide: 960, // khung ngắm và clip; lúc chụp vẫn dùng captureSide
    detectMs: 150, // tìm mặt ~7 lần/giây
    detectFastMs: 90, // mặt đang di chuyển: ~11 lần/giây để son bám kịp
    detectIdleMs: 500, // không thấy mặt nào thì tìm thưa hơn
    captureSide: 1920,
    lutBase: '/img/beauty/'
  };

  // Các thông số. min/max dùng cho slider. group: beauty | color
  var PARAMS = [
    { key: 'smooth',   group: 'beauty', label: 'Mịn da',     min: 0,  max: 1, def: 0.3 },
    { key: 'white',    group: 'beauty', label: 'Sáng da',    min: 0,  max: 1, def: 0 },
    { key: 'lipstick', group: 'beauty', label: 'Son',        min: 0,  max: 1, def: 0 },
    { key: 'eye',      group: 'beauty', label: 'Mắt',        min: 0,  max: 1, def: 0 },
    { key: 'exposure', group: 'color',  label: 'Phơi sáng',  min: -1, max: 1, def: 0 },
    { key: 'contrast', group: 'color',  label: 'Tương phản', min: -1, max: 1, def: 0 },
    { key: 'sat',      group: 'color',  label: 'Bão hòa',    min: -1, max: 1, def: 0 },
    { key: 'sharp',    group: 'color',  label: 'Sắc nét',    min: 0,  max: 1, def: 0 },
    { key: 'grain',    group: 'color',  label: 'Hạt phim',   min: 0,  max: 1, def: 0 }
  ];
  var FACE_KEYS = ['eye', 'lipstick']; // cần nhận diện khuôn mặt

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
    '  if (uEyeAmt != 0.0) { src = magnify(src, uEyeL, uEyeAmt); src = magnify(src, uEyeR, uEyeAmt); }',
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

  // Màu kiểu iPhone: Phơi sáng, Độ sáng, Tương phản, Bão hoà (GPUPixel),
  // Độ ấm (white balance của GPUPixel, có cả chiều lạnh), Độ nét (unsharp mask 3x3)
  var FS_COLOR = HEAD + [
    'uniform float uExposure, uBright, uContrast, uSat, uWarm, uSharp, uGrain, uSeed;',
    'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'void main(){',
    '  vec3 rgb = T(vUv).rgb;',
    '  if (uSharp > 0.0) {',
    '    vec2 d = PX();',
    '    vec3 bl = (T(vUv + vec2(-d.x, 0.0)).rgb + T(vUv + vec2(d.x, 0.0)).rgb + T(vUv + vec2(0.0, -d.y)).rgb + T(vUv + vec2(0.0, d.y)).rgb) * 0.125',
    '            + (T(vUv - d).rgb + T(vUv + d).rgb + T(vUv + vec2(-d.x, d.y)).rgb + T(vUv + vec2(d.x, -d.y)).rgb) * 0.0625 + rgb * 0.25;',
    '    rgb = rgb + (rgb - bl) * uSharp;',
    '  }',
    '  rgb = rgb * pow(2.0, uExposure);',
    '  rgb += vec3(uBright);',
    '  rgb = (rgb - 0.5) * uContrast + 0.5;',
    '  float lum = dot(rgb, vec3(0.2125, 0.7154, 0.0721));',
    '  rgb = mix(vec3(lum), rgb, uSat);',
    '  if (uWarm != 0.0) {',
    '    vec3 f = uWarm > 0.0 ? vec3(0.93, 0.54, 0.0) : vec3(0.0, 0.62, 0.93);',
    '    vec3 c = clamp(rgb, 0.0, 1.0);',
    '    vec3 ov = vec3(c.r < 0.5 ? 2.0 * c.r * f.r : 1.0 - 2.0 * (1.0 - c.r) * (1.0 - f.r),',
    '                   c.g < 0.5 ? 2.0 * c.g * f.g : 1.0 - 2.0 * (1.0 - c.g) * (1.0 - f.g),',
    '                   c.b < 0.5 ? 2.0 * c.b * f.b : 1.0 - 2.0 * (1.0 - c.b) * (1.0 - f.b));',
    '    rgb = mix(rgb, ov, abs(uWarm));',
    '  }',
    '  if (uGrain > 0.0) {', // hạt phim: nhiễu mịn, rõ hơn ở vùng tối-trung
    '    vec2 gp = floor(vUv * uRes / max(1.0, uPx));',
    '    float n = hash(gp + uSeed) + hash(gp * 1.7 + uSeed * 0.37) - 1.0;',
    '    float l = dot(clamp(rgb, 0.0, 1.0), vec3(0.2125, 0.7154, 0.0721));',
    '    rgb += n * uGrain * 0.16 * (1.0 - l * 0.6);',
    '  }',
    '  gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), 1.0);',
    '}'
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

  function CoongBeauty(video, opts) {
    this.video = video;
    this.opts = Object.assign({}, DEFAULTS, window.COONG_BEAUTY_CONFIG || {}, opts || {});
    this.params = {};
    for (var i = 0; i < PARAMS.length; i++) this.params[PARAMS[i].key] = PARAMS[i].def;
    this.lipColor = [0.78, 0.16, 0.25];
    this.blushColor = [1.0, 0.45, 0.5];
    CoongBeauty.instance = this;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'beauty-canvas';
    this.lm = null;       // điểm mốc đã làm mượt (px) của mặt chính
    this.faces = [];      // mọi mặt đang theo dõi: { lm, lost }; mặt chính đứng đầu
    this.running = false;
    this.ready = false;
    this._lastVideoTime = -1;
    this._loop = this._loop.bind(this);
  }

  CoongBeauty.PARAMS = PARAMS;
  CoongBeauty.isSupported = function () {
    try { var c = document.createElement('canvas'); return !!c.getContext('webgl'); } catch (e) { return false; }
  };

  CoongBeauty.prototype._status = function (s) { if (this.opts.onStatus) this.opts.onStatus(s); };

  CoongBeauty.prototype.init = function () {
    var self = this;
    if (this.ready) return Promise.resolve(this);
    this._initGL();
    this._status('loading');
    return faceFinder().then(function (f) {
      self.finder = f; self.ready = true; self._status('ready'); return self;
    }, function (err) { self._status('error'); throw err; });
  };

  CoongBeauty.prototype._initGL = function () {
    if (this.gl) return;
    var how = { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false };
    var gl = this.canvas.getContext('webgl2', how) || this.canvas.getContext('webgl', how); // webgl2 chỉ để dùng fenceSync, xem _behind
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
    for (var i = 0; i < PARAMS.length; i++) if (Math.abs(this.params[PARAMS[i].key] || 0) > 0.005) return true;
    return false;
  };
  // Có thông số cần nhận diện khuôn mặt không (để biết có cần tải MediaPipe)
  CoongBeauty.prototype.needsFace = function () {
    for (var i = 0; i < FACE_KEYS.length; i++) if (Math.abs(this.params[FACE_KEYS[i]] || 0) > 0.005) return true;
    return false;
  };
  CoongBeauty.prototype.setParam = function (k, v) { this.params[k] = v; };
  // Chỉ nhận các khoá đã biết (bỏ thông số cũ còn lưu trong máy)
  CoongBeauty.prototype.setParams = function (o) {
    for (var i = 0; i < PARAMS.length; i++) { var k = PARAMS[i].key; if (o && typeof o[k] === 'number') this.params[k] = o[k]; }
  };
  CoongBeauty.prototype.reset = function () { for (var i = 0; i < PARAMS.length; i++) this.params[PARAMS[i].key] = 0; };
  CoongBeauty.prototype.resetGroup = function (g) {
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

  // Danh sách các lượt hậu kỳ (màu)
  CoongBeauty.prototype._postSteps = function () {
    var pr = this.params, steps = [];
    var sc = Math.max(1, Math.min(this._w, this._h) / 1080);
    var on = false;
    for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].group === 'color' && Math.abs(pr[PARAMS[i].key] || 0) > 0.005) on = true;
    if (!on) return steps;
    steps.push({ prog: this._prog('color', FS_COLOR), set: function (u, gl) {
      gl.uniform1f(u.uExposure, pr.exposure || 0);
      gl.uniform1f(u.uBright, (pr.bright || 0) * 0.25);
      gl.uniform1f(u.uContrast, 1 + (pr.contrast || 0) * 0.5);
      gl.uniform1f(u.uSat, 1 + (pr.sat || 0));
      gl.uniform1f(u.uWarm, (pr.warmth || 0) * 0.3);
      gl.uniform1f(u.uSharp, (pr.sharp || 0) * 1.5);
      gl.uniform1f(u.uGrain, pr.grain || 0);
      gl.uniform1f(u.uSeed, Math.floor(performance.now() / 42) % 997);
      gl.uniform1f(u.uPx, sc);
    } });
    return steps;
  };

  CoongBeauty.prototype.start = function () {
    if (this.running) return;
    this._initGL();
    this.running = true;
    this._next();
  };
  // Chỉ vẽ khi camera có khung mới (30 lần/giây) thay vì mỗi nhịp màn hình (60-120): nhẹ máy, clip mượt hơn
  CoongBeauty.prototype._next = function () {
    var v = this.video, self = this, id = this._tick = (this._tick || 0) + 1;
    if (v && v.requestVideoFrameCallback) v.requestVideoFrameCallback(function () { if (id === self._tick) self._loop(); });
    else this._raf = requestAnimationFrame(this._loop);
  };
  CoongBeauty.prototype.stop = function () {
    this.running = false;
    this._tick = (this._tick || 0) + 1;
    this._turn = (this._turn || 0) + 1; // kết quả tìm mặt về muộn thì bỏ
    if (this._raf) cancelAnimationFrame(this._raf);
    this.lm = null;
    this.faces = [];
  };

  // Máy chưa vẽ xong khung trước thì bỏ khung này, đừng dồn việc: dồn lại là cả màn hình khựng theo
  CoongBeauty.prototype._behind = function () {
    var gl = this.gl, f = this._fence;
    if (!f) return false;
    if (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && ++this._skips < 4) return true;
    gl.deleteSync(f);
    this._fence = null;
    return false;
  };
  CoongBeauty.prototype._mark = function () {
    var gl = this.gl;
    if (!gl.fenceSync) return;
    this._fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this._skips = 0;
    gl.flush();
  };

  CoongBeauty.prototype._loop = function () {
    if (!this.running) return;
    this._next();
    // nghỉ (lâu không ai chạm): vẽ khoảng 15 hình/giây cho đỡ nóng máy
    var now = performance.now();
    if (this.lazy && now - (this._lastDraw || 0) < 60) return;
    if (this._behind()) return;
    this._lastDraw = now;
    try { this.renderFrame(); this._mark(); } catch (e) { if (window.console) console.warn('[beauty]', e); }
  };

  // Gọi mỗi khung hình: tới lượt thì gửi hình đi tìm mặt, kết quả về sau vài khung (chạy ở luồng riêng, xem face.js)
  CoongBeauty.prototype._detect = function () {
    var v = this.video, self = this, now = performance.now();
    if (!this.needsFace()) { if (this.faces.length) { this.faces = []; this.lm = null; } return; } // không dùng Son, Mắt thì khỏi tìm
    if (this._finding || v.currentTime === this._lastVideoTime) return;
    if (now - (this._lastDetect || 0) < (this.faces.length ? this._gap || this.opts.detectMs : this.opts.detectIdleMs) - 5) return;
    this._lastDetect = now;
    this._lastVideoTime = v.currentTime;
    this._finding = true;
    var turn = this._turn;
    this.finder.find(v).then(function (found) {
      self._fails = 0;
      if (turn === self._turn && self.needsFace()) self._track(found);
    }).catch(function (e) {
      if (window.console) console.warn('[beauty] nhận diện', e);
      if (turn === self._turn) { self.faces = []; self.lm = null; }
      if ((self._fails = (self._fails || 0) + 1) >= 5) self._reload(); // lỗi liên tiếp: dựng lại bộ nhận diện
    }).then(function () { self._finding = false; });
  };
  // found: điểm mốc (tỉ lệ 0..1) của từng mặt vừa thấy
  CoongBeauty.prototype._track = function (found) {
    var w = this._w, h = this._h, nt = LM.noseTip, keep = [], moved = 0;
    found = found.slice();
    // ghép mặt vừa thấy với mặt đang theo dõi theo đầu mũi gần nhất
    this.faces.forEach(function (f) {
      var best = -1, bd = w * 0.2, fx = f.lm[nt * 2], fy = f.lm[nt * 2 + 1];
      for (var k = 0; k < found.length; k++) {
        var d = Math.hypot(found[k][nt * 2] * w - fx, found[k][nt * 2 + 1] * h - fy);
        if (d < bd) { bd = d; best = k; }
      }
      if (best < 0) { if (++f.lost <= 3) keep.push(f); return; }
      var pts = found.splice(best, 1)[0], lm = f.lm;
      f.lost = 0;
      moved = Math.max(moved, bd);
      // Làm mượt (EMA) chống rung; di chuyển nhanh thì bám nhanh hơn
      var a = Math.min(0.9, 0.5 + bd / 40);
      for (var j = 0; j < pts.length; j += 2) {
        lm[j] += (pts[j] * w - lm[j]) * a;
        lm[j + 1] += (pts[j + 1] * h - lm[j + 1]) * a;
      }
      keep.push(f);
    });
    found.forEach(function (pts) {
      keep.push({ lm: toPx(pts, w, h), lost: 0 });
    });
    this.faces = keep;
    this.lm = keep.length ? keep[0].lm : null;
    this._gap = moved > w * 0.012 ? this.opts.detectFastMs : this.opts.detectMs;
  };

  CoongBeauty.prototype._reload = function () {
    this._fails = 0;
    this._reloads = (this._reloads || 0) + 1;
    this.ready = false; this.finder = null;
    dropFinder();
    if (this._reloads <= 2) this.init().catch(function () {}); // hỏng mãi thì thôi, dùng không nhận diện
  };

  function toPx(pts, w, h) { var a = new Float32Array(pts.length); for (var i = 0; i < pts.length; i += 2) { a[i] = pts[i] * w; a[i + 1] = pts[i + 1] * h; } return a; }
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
  // Ảnh chụp: vẽ đúng khung hình đã giữ lại (canvas cv), tìm mặt ngay trên khung đó để son không lệch khi khách đang cử động
  CoongBeauty.prototype.renderShot = function (cv, maxWait) {
    var self = this, need = this.ready && this.needsFace();
    var ask = need ? Promise.race([this.finder.find(cv), new Promise(function (ok) { setTimeout(ok, maxWait, null); })]).catch(function () { return null; }) : Promise.resolve(null);
    return ask.then(function (found) {
      if (found) { // tìm không kịp thì dùng vị trí mặt gần nhất
        self.faces = found.map(function (pts) { return { lm: toPx(pts, self._w, self._h), lost: 0 }; });
        self.lm = self.faces.length ? self.faces[0].lm : null;
      }
      cv.videoWidth = cv.width; cv.videoHeight = cv.height; cv.readyState = 4;
      return self.renderFrame(self.opts.captureSide, cv);
    });
  };

  // src: hình cần vẽ, không có thì lấy khung hiện tại của camera
  CoongBeauty.prototype.renderFrame = function (maxSide, src) {
    var v = src || this.video, gl = this.gl;
    if (!gl || !v.videoWidth || v.readyState < 2) return false;
    var vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(1, (maxSide || (src ? 0 : this.liveSide) || this.opts.maxSide) / Math.max(vw, vh));
    var w = Math.round(vw * sc), h = Math.round(vh * sc);
    var prevW = this._w;
    this._resize(w, h);
    if (prevW && prevW !== w && this.lm) { // đổi độ phân giải: đổi toạ độ điểm mốc theo
      var f = w / prevW;
      this.faces.forEach(function (t) { for (var i = 0; i < t.lm.length; i++) t.lm[i] *= f; });
    }
    if (this.ready && !src) this._detect();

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
    gl.uniform1f(pw.u.uEyeAmt, lm ? (pr.eye || 0) * 0.18 : 0);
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
      this.faces.forEach(function (t) { // son cho mọi người trong hình
        var fl = t.lm;
        for (var li = 0; li < LIP_OUT.length; li++) {
          var lj = (li + 1) % LIP_OUT.length;
          var o1 = P(fl, LIP_OUT[li]), o2 = P(fl, LIP_OUT[lj]), i1 = P(fl, LIP_IN[li]), i2 = P(fl, LIP_IN[lj]);
          tri.push(o1[0], o1[1], o2[0], o2[1], i1[0], i1[1], i1[0], i1[1], o2[0], o2[1], i2[0], i2[1]);
        }
      });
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

  // ===== Ảnh tĩnh (chỉnh lại ảnh đã chụp ở trang Xuất) =====
  // Tìm khuôn mặt trong canvas; trả về mảng điểm mốc theo tỉ lệ 0..1
  CoongBeauty.detectStill = function (cv) { return faceFinder().then(function (f) { return f.find(cv, 3); }); };
  // Vẽ một canvas với bộ thông số; kết quả nằm ở this.canvas
  CoongBeauty.prototype.renderStill = function (cv, params, faces) {
    this._initGL();
    var w = cv.width, h = cv.height;
    this.video = cv; cv.videoWidth = w; cv.videoHeight = h; cv.readyState = 4;
    this.ready = false; // không tự nhận diện, dùng faces truyền vào
    this.reset(); this.setParams(params);
    this._resize(w, h);
    this.faces = (faces || []).map(function (f) { return { lm: toPx(f, w, h), lost: 0 }; });
    this.lm = this.faces.length ? this.faces[0].lm : null;
    return this.renderFrame(1e6);
  };

  window.CoongBeauty = CoongBeauty;
})();
