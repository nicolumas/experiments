/* Relighting a real room photograph, in the browser.
 * Baked offline from the photo (Depth Anything V2, fitted to the room's walls, floor and ceiling):
 *   al-room-depth.bin   metric depth, uint16 millimetres, half resolution
 *   al-room-normals.png surface normals (planes snapped for walls, floor, ceiling)
 *   al-room-masks.png   R window glass, G lamp shade and pendant globe, B window frame
 *   al-room.json        focal length, planes, window sample points, lamp and pendant positions
 * Per pixel: the photo's own light is modelled (daylight through the window), then replaced by the light we want
 * (sky through the window, sun through the glass with the mullions' shadows, table lamp, pendant, picture light), and
 * the photo is multiplied by the ratio. Shadows are traced through the depth map. The artwork stays a separate,
 * untouched image; only the shadow it casts is computed here.
 * API: ALRelight.create(roomEl, { base, work: { w, h, cx, bottom } }) -> Promise<{ set(state), place(rect) }>
 */
(function () {
  const VS = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = vec2(aPos.x * .5 + .5, .5 - aPos.y * .5); gl_Position = vec4(aPos, 0., 1.); }`;

  const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uPhoto, uNormal, uMask; uniform highp sampler2D uDepth;
uniform vec2 uPhotoSize, uGeoSize; uniform float uF; uniform vec4 uMap;
uniform vec3 uWin[24]; uniform vec3 uWinN, uWinC;
uniform vec3 uSky, uAmb, uSunDir, uSun, uLampP, uLamp, uPendP, uPend, uPicP, uPicD, uPic, uOutside, uEmit;
uniform float uExposure, uBackZ, uLamp0;
uniform vec4 uWinRect;   // window opening on its wall: z0, z1, y0, y1 (metres)
uniform float uMullion, uTransom;
uniform vec4 uWork;      // work rectangle on the wall in metres: x0, y0, x1, y1
uniform float uWorkZ;    // z of the work's front face

float depthAt(vec2 px) {
  vec2 g = px * (uGeoSize / uPhotoSize) - .5;
  ivec2 i = ivec2(floor(g)); vec2 t = fract(g); ivec2 m = ivec2(uGeoSize) - 1;
  float a = texelFetch(uDepth, clamp(i, ivec2(0), m), 0).r, b = texelFetch(uDepth, clamp(i + ivec2(1, 0), ivec2(0), m), 0).r;
  float c = texelFetch(uDepth, clamp(i + ivec2(0, 1), ivec2(0), m), 0).r, d = texelFetch(uDepth, clamp(i + ivec2(1), ivec2(0), m), 0).r;
  return mix(mix(a, b, t.x), mix(c, d, t.x), t.y);
}
float depthNear(vec2 px) { ivec2 g = ivec2(px * (uGeoSize / uPhotoSize)); return texelFetch(uDepth, clamp(g, ivec2(0), ivec2(uGeoSize) - 1), 0).r; }
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec2 proj(vec3 Q) { return Q.xy * uF / Q.z + uPhotoSize * .5; }
bool inside(vec2 q) { return all(greaterThanEqual(q, vec2(0.))) && all(lessThan(q, uPhotoSize)); }

// the artwork, a box on the back wall, casts a shadow on what is behind it
float workShadow(vec3 P, vec3 dir) {
  if (P.z < uWorkZ + .005 || dir.z > -1e-4) return 1.;
  float t = (uWorkZ - P.z) / dir.z; vec3 Q = P + dir * t;
  vec2 inR = smoothstep(uWork.xy - .012, uWork.xy + .012, Q.xy) * (1. - smoothstep(uWork.zw - .012, uWork.zw + .012, Q.xy));
  return 1. - inR.x * inR.y * .92;
}
float occlusion(vec3 P, vec3 L) {
  float d = length(L - P); float tmax = clamp(1. - .35 / d, 0., 1.); float hits = 0.;
  for (int k = 1; k < 22; k++) {
    float t = float(k) / 22. * tmax; vec3 Q = mix(P, L, t); vec2 q = proj(Q);
    if (!inside(q)) continue;
    if (texture(uMask, q / uPhotoSize).g > .5) continue;   // the glowing globe and shade don't block their own light
    float zs = depthNear(q);
    if (zs < Q.z - .08 && zs > Q.z - .45) hits += 1.;
  }
  return clamp(1. - hits / 3., 0., 1.);
}
vec3 point(vec3 P, vec3 N, vec3 L, vec3 col) {
  if (dot(col, col) < 1e-6) return vec3(0.);
  vec3 d = L - P; float r2 = dot(d, d); vec3 l = d * inversesqrt(r2);
  float ndl = max(dot(N, l), 0.);
  if (ndl <= 0.) return vec3(0.);
  return col * ndl / (r2 + .015) * occlusion(P, L) * workShadow(P, l);
}
vec3 sun(vec3 P, vec3 N) {
  float ndl = max(dot(N, uSunDir), 0.); float den = dot(uSunDir, uWinN);
  if (ndl <= 0. || den >= -1e-3 || dot(uSun, uSun) < 1e-6) return vec3(0.);
  float t = dot(uWinC - P, uWinN) / den; if (t <= 0.) return vec3(0.);
  vec3 Q = P + uSunDir * t;
  // the window is out of frame: its opening and glazing bars are modelled on the wall plane
  float soft = .008 + t * .006;
  vec2 w = vec2(Q.z, Q.y);
  vec2 inR = smoothstep(uWinRect.xz - soft, uWinRect.xz + soft, w) * (1. - smoothstep(uWinRect.yw - soft, uWinRect.yw + soft, w));
  float mz = abs(fract((w.x - uWinRect.x) / uMullion + .5) - .5) * uMullion;
  float glass = inR.x * inR.y * smoothstep(.022 - soft, .022 + soft, mz) * smoothstep(.025 - soft, .025 + soft, abs(w.y - uTransom));
  for (int k = 1; k < 16; k++) {
    vec3 Qk = P + uSunDir * (t * float(k) / 16.); vec2 qk = proj(Qk);
    if (!inside(qk)) continue;
    float zs = depthNear(qk);
    if (zs < Qk.z - .06 && zs > Qk.z - .6) { glass = 0.; break; }
  }
  return uSun * ndl * glass * workShadow(P, uSunDir);
}
void main() {
  vec2 px = uMap.xy + vUv * uMap.zw;
  vec2 uv = px / uPhotoSize;
  vec3 photo = toLin(texture(uPhoto, uv).rgb);
  vec4 mk = texture(uMask, uv);
  float z = depthAt(px);
  vec3 P = vec3((px - uPhotoSize * .5) / uF * z, z);
  vec3 N = normalize(texture(uNormal, uv).rgb * 2. - 1.);

  float sky = 0.;
  for (int i = 0; i < 24; i++) {
    vec3 d = uWin[i] - P; float r2 = dot(d, d); vec3 l = d * inversesqrt(r2);
    sky += max(dot(N, l), 0.) * max(-dot(l, uWinN), 0.) / (r2 + .3);
  }
  sky = sky / 24. * 10.;
  // the light the photograph was taken in: overcast daylight through the window, the table lamp just on
  vec3 l0 = uLampP - P; float r0 = dot(l0, l0);
  vec3 E0 = vec3(max(sky + .12, .25)) + vec3(1., .66, .35) * uLamp0 * max(dot(N, l0 * inversesqrt(r0)), 0.) / (r0 + .015);

  vec3 skyDir = normalize(uWinC - P);
  vec3 E = uSky * sky * workShadow(P, skyDir) + uAmb + sun(P, N) + point(P, N, uLampP, uLamp) + point(P, N, uPendP, uPend);
  // picture light: a narrow beam from above the work, aimed down the wall
  vec3 pd = uPicP - P; float pr2 = dot(pd, pd); vec3 pl = pd * inversesqrt(pr2);
  float cone = smoothstep(.80, .97, dot(-pl, uPicD));
  E += uPic * cone * max(dot(N, pl), 0.) / (pr2 + .02);

  vec3 R = clamp(E / E0, 0., 5.);
  R = mix(R, min(R, vec3(1.6)), mk.b);
  vec3 col = photo * R;
  col = mix(col, photo * uOutside, mk.r);
  col = mix(col, max(col, uEmit * (.55 + .45 * photo)), mk.g);
  col *= uExposure;
  col = mix(col, .62 + .38 * tanh((col - .62) / .38), step(.62, col));   // soft shoulder for the lamps
  col = mix(12.92 * col, 1.055 * pow(clamp(col, 0., 1.), vec3(1. / 2.4)) - .055, step(.0031308, col));
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4(col + (n - .5) / 255., 1.);
}`;

  const img = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });

  async function create(room, opt) {
    const canvas = document.createElement('canvas');
    canvas.className = 'al-yl-canvas';
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('no webgl2');
    const base = opt.base; const room0 = opt.room || 'al-room';
    const [meta, photo, normals, masks, depthBuf] = await Promise.all([
      fetch(base + room0 + '.json').then(r => r.json()), img(base + room0 + '.jpg'), img(base + room0 + '-normals.png'), img(base + room0 + '-masks.png'),
      fetch(base + room0 + '-depth.bin').then(r => r.arrayBuffer()),
    ]);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const tex = (unit, name, upload, filter) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      upload();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(prog, name), unit);
    };
    const rgba = i => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
    tex(0, 'uPhoto', rgba(photo), gl.LINEAR);
    tex(1, 'uNormal', rgba(normals), gl.LINEAR);
    tex(2, 'uMask', rgba(masks), gl.LINEAR);
    const mm = new Uint16Array(depthBuf); const zf = new Float32Array(mm.length); for (let i = 0; i < mm.length; i++) zf[i] = mm[i] / 1000;
    tex(3, 'uDepth', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, meta.gw, meta.gh, 0, gl.RED, gl.FLOAT, zf), gl.NEAREST);

    const U = n => gl.getUniformLocation(prog, n);
    const v3 = (n, a) => gl.uniform3fv(U(n), a);
    gl.uniform2f(U('uPhotoSize'), meta.w, meta.h); gl.uniform2f(U('uGeoSize'), meta.gw, meta.gh); gl.uniform1f(U('uF'), meta.f);
    gl.uniform3fv(U('uWin'), new Float32Array(meta.window.flat()));
    v3('uWinN', meta.winN); v3('uWinC', meta.winC);
    gl.uniform4fv(U('uWinRect'), meta.winRect); gl.uniform1f(U('uMullion'), meta.mullionZ); gl.uniform1f(U('uTransom'), meta.transomY);
    gl.uniform1f(U('uLamp0'), meta.lamp0);
    v3('uLampP', meta.lamp); v3('uPendP', meta.pendant || [0, 0, 1]);

    // the work on the back wall, in metres (same scale as the true-size placement)
    const zWall = meta.wall.z;
    const w = opt.work; const cm = meta.wall.cmPerPx;
    const toM = (px, py) => [(px - meta.w / 2) / meta.f * zWall, (py - meta.h / 2) / meta.f * zWall];
    const halfW = w.w / 1000 / 2; const hM = w.h / 1000;
    const [mx, my] = toM(meta.wall.cx, meta.wall.bottom);
    gl.uniform4f(U('uWork'), mx - halfW, my - hM, mx + halfW, my);
    gl.uniform1f(U('uWorkZ'), zWall - 0.025);
    v3('uPicP', [mx, my - hM - 0.12, zWall - 0.32]);
    const pdv = [0, 0.12 + hM / 2, 0.32]; const pl = Math.hypot(...pdv); v3('uPicD', pdv.map(x => x / pl));   // aimed at the work's centre
    void cm;

    room.appendChild(canvas);
    let state = null; let raf = 0;
    const draw = () => {
      raf = 0;
      const W = room.clientWidth; const H = room.clientHeight; if (!W || !H) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height);
      // object-fit: cover, centred
      const k = Math.max(W / meta.w, H / meta.h); const vw = W / k; const vh = H / k;
      gl.uniform4f(U('uMap'), (meta.w - vw) / 2, (meta.h - vh) / 2, vw, vh);
      const L = state;
      v3('uSky', L.sky); v3('uAmb', L.amb); v3('uSunDir', L.sunDir); v3('uSun', L.sun);
      v3('uLamp', L.lamp); v3('uPend', meta.pendant ? L.pend : [0, 0, 0]); v3('uPic', L.pic); v3('uOutside', L.outside); v3('uEmit', L.emit);
      gl.uniform1f(U('uExposure'), L.exposure);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const queue = () => { if (!raf && state) raf = requestAnimationFrame(draw); };
    new ResizeObserver(queue).observe(room);
    return {
      canvas,
      set(s) { state = s; if (document.hidden) draw(); else queue(); },
      drawNow() { if (state) draw(); },
      lost: () => gl.isContextLost(),
    };
  }

  /* Light for a moment in Berlin: NOAA solar position, a window facing south-west, today's weather. */
  const rad = Math.PI / 180;
  function solar(date, lat = 52.52, lon = 13.41) {
    const jd = date.getTime() / 86400000 + 2440587.5; const n = jd - 2451545.0;
    const L = (280.46 + 0.9856474 * n) % 360; const g = (357.528 + 0.9856003 * n) % 360;
    const lam = L + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad); const eps = 23.439 - 0.0000004 * n;
    const ra = Math.atan2(Math.cos(eps * rad) * Math.sin(lam * rad), Math.cos(lam * rad)); const dec = Math.asin(Math.sin(eps * rad) * Math.sin(lam * rad));
    const gmst = (18.697374558 + 24.06570982441908 * n) % 24; const ha = ((gmst * 15 + lon) * rad - ra);
    const alt = Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * rad) - Math.sin(lat * rad) * Math.cos(ha));
    return { alt: alt / rad, az: ((az / rad) + 360) % 360 };
  }
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const sat = x => Math.max(0, Math.min(1, x));
  const smooth = (e0, e1, x) => { const t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  const WINDOW_AZ = 230;
  function lightAt(date, weather) {
    const { alt, az } = solar(date);
    const day = smooth(-7, 5, alt);
    const W = { clear: { sky: 1, sun: 1 }, cloudy: { sky: 0.78, sun: 0.08 }, rain: { sky: 0.55, sun: 0 } }[weather] || { sky: 1, sun: 1 };
    const low = 1 - smooth(2, 18, alt);
    const skyCol = mix(mix([0.9, 0.95, 1.0], [1.0, 0.84, 0.68], low * (weather === 'clear' ? 1 : 0.3)), [0.42, 0.52, 0.9], 1 - smooth(-4, 3, alt));
    const skyI = day * (0.3 + 0.7 * smooth(0, 12, alt)) * W.sky;
    const d = (az - WINDOW_AZ) * rad; const h = Math.max(alt, 0) * rad;
    const sunDir = [-Math.cos(h) * Math.cos(d), -Math.sin(h), Math.cos(h) * Math.sin(d)];
    const sunI = 5.5 * smooth(0, 4, alt) * W.sun * (Math.cos(d) > 0 ? 1 : 0);
    const sunCol = mix([1.0, 0.9, 0.8], [1.0, 0.66, 0.38], low);
    const lamps = sat((0.62 - skyI) / 0.45);
    const lampCol = [1.0, 0.66, 0.35];
    const key = skyI + 0.33 * lamps + 0.03;
    return {
      alt, az, day, lamps,
      sky: skyCol.map(c => c * skyI),
      amb: skyCol.map((c, i) => c * 0.12 * skyI + lampCol[i] * 0.004 * lamps + 0.001),
      sunDir, sun: sunCol.map(c => c * sunI),
      lamp: lampCol.map(c => c * 0.55 * lamps), pend: [1.0, 0.74, 0.48].map(c => c * 0.45 * lamps),
      pic: [1.0, 0.86, 0.66].map(c => c * 0.9 * lamps),
      outside: mix([0.018, 0.026, 0.06], skyCol.map(c => c * (0.35 + 0.65 * skyI)), smooth(-8, 4, alt)),
      emit: [1.0, 0.78, 0.5].map(c => c * 0.95 * lamps),
      exposure: Math.min(1.35, Math.max(1, Math.pow(1.12 / key, 0.4))),
    };
  }

  window.ALRelight = { create, lightAt, solar };
})();
