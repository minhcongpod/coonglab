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
    maxSide: 1920
  };

  // Các thông số. min/max dùng cho slider.
  var PARAMS = [
    { key: 'smooth', label: 'Mịn da',    min: 0,  max: 1, def: 0.5 },
    { key: 'white',  label: 'Sáng da',   min: 0,  max: 1, def: 0.2 },
    { key: 'slim',   label: 'Thon mặt',  min: 0,  max: 1, def: 0.2 },
    { key: 'cheek',  label: 'Gò má',     min: 0,  max: 1, def: 0 },
    { key: 'jaw',    label: 'Quai hàm',  min: 0,  max: 1, def: 0 },
    { key: 'chin',   label: 'Cằm',       min: -1, max: 1, def: 0 },
    { key: 'nose',   label: 'Mũi',       min: 0,  max: 1, def: 0 },
    { key: 'eye',    label: 'Mắt to',    min: 0,  max: 1, def: 0.15 }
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

  // Pass 2: mịn + sáng da
  var FS_SKIN = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uTex;',
    'uniform vec2 uRes;',
    'uniform float uSmooth;',
    'uniform float uWhite;',
    'uniform float uRadius;',       // bán kính lọc (px)
    'uniform vec4 uFace;',          // cx, cy, rx, ry (px)
    'uniform float uAngle;',        // góc nghiêng mặt
    'uniform vec4 uEyeL;',          // cx, cy, rx, ry
    'uniform vec4 uEyeR;',
    'uniform vec4 uMouth;',
    'uniform float uHasFace;',
    'vec3 tex(vec2 px){ vec2 uv = px / uRes; return texture2D(uTex, vec2(uv.x, 1.0 - uv.y)).rgb; }',
    'float ell(vec2 p, vec4 e, float soft){',
    '  vec2 d = p - e.xy; float c = cos(uAngle), s = sin(uAngle);',
    '  d = vec2(c*d.x + s*d.y, -s*d.x + c*d.y);',
    '  float v = length(d / max(e.zw, vec2(1.0)));',
    '  return 1.0 - smoothstep(1.0 - soft, 1.0, v);',
    '}',
    'float skinTone(vec3 c){',
    '  float y = dot(c, vec3(0.299,0.587,0.114));',
    '  float cb = (c.b - y) * 0.564 + 0.5;',
    '  float cr = (c.r - y) * 0.713 + 0.5;',
    '  float a = smoothstep(0.36, 0.42, cb) * (1.0 - smoothstep(0.54, 0.60, cb));',
    '  float b = smoothstep(0.50, 0.54, cr) * (1.0 - smoothstep(0.68, 0.74, cr));',
    '  return a * b * smoothstep(0.08, 0.2, y);',
    '}',
    'void main(){',
    '  vec2 p = vUv * uRes;',
    '  vec3 c = tex(p);',
    '  if (uHasFace < 0.5 || (uSmooth <= 0.0 && uWhite <= 0.0)) { gl_FragColor = vec4(c,1.0); return; }',
    '  float mask = ell(p, uFace, 0.25);',
    '  mask *= 1.0 - ell(p, uEyeL, 0.5);',
    '  mask *= 1.0 - ell(p, uEyeR, 0.5);',
    '  mask *= 1.0 - ell(p, uMouth, 0.4);',
    '  mask *= mix(0.35, 1.0, skinTone(c));',
    '  if (mask <= 0.001) { gl_FragColor = vec4(c,1.0); return; }',
    '  vec3 sum = c; float wsum = 1.0;',
    '  float sigma = 0.06 + 0.10 * uSmooth;',
    '  for (int ring = 1; ring <= 3; ring++) {',
    '    float rr = uRadius * float(ring) / 3.0;',
    '    float ws = exp(-float(ring*ring) / 4.5);',
    '    for (int k = 0; k < 8; k++) {',
    '      float a = 6.2831853 * (float(k) + 0.5 * float(ring)) / 8.0;',
    '      vec3 s = tex(p + vec2(cos(a), sin(a)) * rr);',
    '      vec3 dc = s - c;',
    '      float w = ws * exp(-dot(dc,dc) / (2.0 * sigma * sigma));',
    '      sum += s * w; wsum += w;',
    '    }',
    '  }',
    '  vec3 sm = sum / wsum;',
    '  vec3 outc = mix(c, sm, clamp(uSmooth * 1.1, 0.0, 1.0) * mask);',
    '  vec3 hp = c - tex(p + vec2(1.0, 0.0)) * 0.5 - tex(p - vec2(1.0, 0.0)) * 0.5;', // giữ lại chút kết cấu da
    '  outc += hp * 0.25 * mask * uSmooth;',
    '  float wAmt = uWhite * mask;',
    '  outc = mix(outc, 1.0 - (1.0 - outc) * (1.0 - outc), wAmt * 0.6);',
    '  outc = mix(outc, outc * vec3(1.0, 0.985, 0.975) + vec3(0.0, 0.005, 0.01), wAmt);',
    '  gl_FragColor = vec4(clamp(outc, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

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
  function program(gl, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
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
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.pWarp = program(gl, FS_WARP);
    this.pSkin = program(gl, FS_SKIN);
    this.texVideo = makeTex(gl);
    this.texMid = makeTex(gl);
    this.fbo = gl.createFramebuffer();
    this._w = 0; this._h = 0;
  };

  CoongBeauty.prototype._resize = function (w, h) {
    if (w === this._w && h === this._h) return;
    var gl = this.gl;
    this._w = w; this._h = h;
    this.canvas.width = w; this.canvas.height = h;
    gl.bindTexture(gl.TEXTURE_2D, this.texMid);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texMid, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  CoongBeauty.prototype.isActive = function () {
    for (var k in this.params) if (Math.abs(this.params[k]) > 0.005) return true;
    return false;
  };
  CoongBeauty.prototype.setParam = function (k, v) { this.params[k] = v; };
  CoongBeauty.prototype.setParams = function (o) { Object.assign(this.params, o); };
  CoongBeauty.prototype.reset = function () { for (var i = 0; i < PARAMS.length; i++) this.params[PARAMS[i].key] = 0; };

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

  CoongBeauty.prototype.renderFrame = function () {
    var v = this.video, gl = this.gl;
    if (!gl || !v.videoWidth || v.readyState < 2) return false;
    var vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(1, this.opts.maxSide / Math.max(vw, vh));
    var w = Math.round(vw * sc), h = Math.round(vh * sc);
    this._resize(w, h);
    if (this.ready) this._detect(w, h);

    gl.bindTexture(gl.TEXTURE_2D, this.texVideo);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);

    var lm = this.lm, pr = this.params, sh = this._shape();

    // Pass 1: warp → FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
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
    var eyeL = [0, 0, 0], eyeR = [0, 0, 0], eA = [0, 0, 0, 0], eB = [0, 0, 0, 0], mo = [0, 0, 0, 0], face = [0, 0, 0, 0], ang = 0;
    if (lm) {
      var ca = avg(lm, LM.eyeA), cb = avg(lm, LM.eyeB);
      var wa = dist(P(lm, 33), P(lm, 133)), wb = dist(P(lm, 362), P(lm, 263));
      eyeL = [ca[0], ca[1], wa * 1.1]; eyeR = [cb[0], cb[1], wb * 1.1];
      eA = [ca[0], ca[1], wa * 0.75, wa * 0.5]; eB = [cb[0], cb[1], wb * 0.75, wb * 0.5];
      var mc = avg(lm, LM.mouth), mw = dist(P(lm, 61), P(lm, 291));
      mo = [mc[0], mc[1], mw * 0.62, Math.max(mw * 0.32, dist(P(lm, 0), P(lm, 17)) * 0.7)];
      var t = P(lm, LM.top), c = P(lm, LM.chin), A = P(lm, LM.sideA), B = P(lm, LM.sideB);
      ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
      face = [(t[0] + c[0]) / 2, (t[1] + c[1]) / 2 + dist(t, c) * 0.02, dist(A, B) * 0.5, dist(t, c) * 0.52];
    }
    gl.uniform3fv(pw.u.uEyeL, eyeL); gl.uniform3fv(pw.u.uEyeR, eyeR);
    gl.uniform1f(pw.u.uEyeAmt, lm ? pr.eye * 0.18 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: da → màn hình
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    var ps = this.pSkin; gl.useProgram(ps.p);
    gl.bindTexture(gl.TEXTURE_2D, this.texMid);
    gl.uniform1i(ps.u.uTex, 0);
    gl.uniform2f(ps.u.uRes, w, h);
    gl.uniform1f(ps.u.uSmooth, pr.smooth);
    gl.uniform1f(ps.u.uWhite, pr.white);
    gl.uniform1f(ps.u.uRadius, Math.max(2, (sh.W || w * 0.3) * 0.022));
    gl.uniform4fv(ps.u.uFace, face);
    gl.uniform1f(ps.u.uAngle, ang);
    gl.uniform4fv(ps.u.uEyeL, eA); gl.uniform4fv(ps.u.uEyeR, eB); gl.uniform4fv(ps.u.uMouth, mo);
    gl.uniform1f(ps.u.uHasFace, lm ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  };

  window.CoongBeauty = CoongBeauty;
})();
