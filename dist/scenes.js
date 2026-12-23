// Real-time engravings. The models come from blender/build.py; every surface is hatched in one ink by how dark it is.
import * as T from './vendor/three.min.js';

const TONE = {paper: 1, light: .9, mid: .62, dark: .3, ink: 0, leaf: .5, field: .93, sand: 1, window: 0, glow: 0, bulb: 1};
const LIT = {window: .5, '465a6e': .5, glow: 1, bulb: 1, ffe296: 1};   // lights up at night; .5 means only some do
const FLAT = {leaf: false, field: false, sand: false};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
// One unbroken curve through keyframes [when, ...values]: never overshoots, and never stops unless two neighbours are equal.
const slopes = new WeakMap();
function glide(keys, t) {
  let m = slopes.get(keys);
  if (!m) slopes.set(keys, m = keys.map((k, i) => k.slice(1).map((v, c) => {
    if (!i || i === keys.length - 1) return 0; const a = keys[i - 1], b = keys[i + 1], h = k[0] - a[0], g = b[0] - k[0], p = (v - a[c + 1]) / h, q = (b[c + 1] - v) / g; return p * q <= 0 ? 0 : 3 * (h + g) / ((2 * g + h) / p + (g + 2 * h) / q);
  })));
  const n = Math.max(0, Math.min(keys.length - 2, keys.findLastIndex(k => k[0] <= t))), a = keys[n], b = keys[n + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h), w = u * u, y = w * u;
  return a.slice(1).map((v, c) => v * (2 * y - 3 * w + 1) + b[c + 1] * (3 * w - 2 * y) + h * (m[n][c] * (y - 2 * w + u) + m[n + 1][c] * (y - w)));
}
const weather = {kind: 0, heavy: .6, wind: 10};   // Copenhagen right now: 1 rain, 2 snow, 3 fog, 0 anything dry. Wind in km/h
const shared = {uTime: {value: 0}, uPitch: {value: 5}, uDark: {value: 0}, uKind: {value: 0}, uWind: {value: 10}}, isBlack = () => document.documentElement.classList.contains('black');   // black ink in place of cobalt

const HATCH = `
uniform float uPitch, uTime;
float stroke(float x, float w, float cov){ float d = abs(fract(x) - .5) * 2.; float aa = w * 2.; return 1. - smoothstep(cov - aa, cov + aa, d); }
// Lines stay glued to the surface; spacing doubles in steps so they keep a constant size on screen.
float hatch(float c, float w, float cov, float pitch){
  float l = log2(max(w, 1e-6) * pitch), b = floor(l), p = exp2(b);
  return mix(stroke(c / p, w / p, cov), stroke(c / (2. * p), w / (2. * p), cov), l - b);
}`;

function engraved(name, soak = {value: new T.Vector3()}) {
  const [tone, hex = 'ffffff'] = name.split('-');
  const m = new T.MeshLambertMaterial({color: 0xffffff, side: T.DoubleSide, flatShading: FLAT[tone] ?? true});
  m.name = name;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, {uSoak: soak, uLit: {value: LIT[tone] || LIT[hex] || 0}, uTone: {value: TONE[tone] ?? 1}, uLeaf: {value: tone === 'leaf' ? 1 : 0}, uTint: {value: new T.Vector3(...hex.match(/../g).map(v => parseInt(v, 16) / 255))}});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nlayout(location = 1) out highp vec4 gShape;\nlayout(location = 2) out highp vec4 gTint;\nvarying vec3 vObj; uniform float uTone, uLeaf, uLit; uniform vec3 uTint, uSoak;${HATCH}`)
      .replace('#include <opaque_fragment>', `
        vec3 dx = dFdx(vObj), dy = dFdy(vObj), n = abs(normalize(cross(dx, dy)));
        float light = clamp(dot(outgoingLight, vec3(.3333)), 0., 1.);
        float dark = 1. - light * uTone;
        vec3 dir = n.y > .75 ? vec3(.12, 0., 1.) : vec3(0., 1., 0.);
        float c = dot(vObj, dir), w = length(vec2(dot(dx, dir), dot(dy, dir)));
        if (uLeaf > .5) c += .16 * sin(vObj.x * 7. + vObj.y * 3.) + .1 * sin(vObj.z * 11. - vObj.y * 5.);
        float ink = hatch(c, w, smoothstep(.13, 1., dark) * 1.12, uPitch);
        vec3 dir2 = normalize(vec3(.8, .75, -.6));
        ink = max(ink, hatch(dot(vObj, dir2), length(vec2(dot(dx, dir2), dot(dy, dir2))), smoothstep(.55, 1., dark) * .8, uPitch * 1.15));
        if (dark < .15) ink = 0.; if (uTone < .01) ink = 1.;
        vec3 room = floor(vObj * vec3(.75, .5, .4)); float home = fract(sin(dot(room, vec3(12.9, 78.2, 37.7))) * 43758.5);
        gl_FragColor = vec4(ink, 1., uLit > .75 || uLit > .25 && home > .38 ? 1. : 0., 1.);
        gShape = vec4(normalize(normal) * .5 + .5, vViewPosition.z);
        gTint = vec4(uTint * (.62 + .5 * light), uSoak.z > 0. ? 1. - smoothstep(uSoak.z * .85, uSoak.z, length(gl_FragCoord.xy - uSoak.xy)) : 0.);`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  };
  m.customProgramCacheKey = () => 'engraved';
  return m;
}
const materials = {};
const material = name => materials[name] ??= engraved(name);

function sea() {
  const mesh = new T.Mesh(new T.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms: shared,
    vertexShader: `out vec3 vP; out float vD; void main(){ vP = position; vec4 v = modelViewMatrix * vec4(position, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `precision highp float; in vec3 vP; in float vD; layout(location = 0) out vec4 o; layout(location = 1) out vec4 g; layout(location = 2) out vec4 t;${HATCH}
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float crests(float z, float p, float w){ float r = floor(z / p), a = vn(vec2(vP.x / p * .075 + uTime * .16 * (h(vec2(r, 3.)) - .5) + r * 7.3, r)); a *= .75 + .5 * vn(vec2(vP.x, vP.z) * .05 + uTime * .05); return stroke(z / p, w / p, clamp((a - .54) * 1.9, -.4, .5)) * step(.54, a); }
      void main(){ float z = vP.z + .12 * sin(vP.x * .7 + uTime * .8); float w = length(vec2(dFdx(vP.z), dFdy(vP.z)));
        float l = log2(max(w, 1e-6) * uPitch * 1.25), b = floor(l), p = exp2(b);
        float c = mix(crests(z, p, w), crests(z, 2. * p, w), l - b);
        o = vec4(1. - c, 1., 0., 1.); g = vec4(.5, 1., .5, vD); t = vec4(.56, .74, .70, 0.); }`
  }));
  return mesh;
}

// Rain and snow, repeating through a box that travels with the camera. lo and hi keep it out of doors.
function falling(count = 1500) {
  const at = new Float32Array(count * 12), uv = new Float32Array(count * 8), ix = new Uint16Array(count * 6);
  for (let i = 0; i < count; i++) { const p = [Math.random(), Math.random(), Math.random()]; for (let c = 0; c < 4; c++) { at.set(p, i * 12 + c * 3); uv.set([c & 1 ? 1 : -1, c >> 1], i * 8 + c * 2); } ix.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(at, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(ix, 1));
  const m = new T.Mesh(g, new T.ShaderMaterial({glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {...shared, uAt: {value: V(0, 0, 0)}, uBox: {value: V(1, 1, 1)}, uLo: {value: V(0, 0, 0)}, uHi: {value: V(0, 0, 0)}, uSize: {value: new T.Vector2(1, 1)}, uPx: {value: 1}, uPale: {value: 0}},
    vertexShader: `uniform vec3 uAt, uBox, uLo, uHi; uniform vec2 uSize; uniform float uTime, uKind, uWind, uPx; out vec2 vC;
      void main(){ vC = vec2(uv.x, uv.y * 2. - 1.); float own = .8 + .4 * fract(position.x * 37.), snow = step(1.5, uKind);
        vec3 v = mix(vec3(min(uWind, 45.) * .22, -20., 0.), vec3(min(uWind, 45.) * .05, -1.5, .3), snow) * own, p = position * uBox + v * uTime; p.x += snow * sin(uTime * own + position.z * 40.) * .5;
        p = uAt + mod(p - uAt, uBox) - .5 * uBox; vec4 a = modelViewMatrix * vec4(p, 1.), b = modelViewMatrix * vec4(p - v * mix(uBox.y * .0016, 0., snow), 1.);
        if (any(lessThan(p, uLo)) || any(greaterThan(p, uHi)) || a.z > -1.5 || b.z > -1.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
        if (snow > .5) { vec4 c = projectionMatrix * a; c.xy += vC * uPx * (1.7 + 1.5 * fract(position.y * 91.) + min(1.6, 14. / -a.z)) / uSize * 2. * c.w; gl_Position = c; return; }
        vec4 A = projectionMatrix * a, B = projectionMatrix * b; vec2 d = normalize((B.xy / B.w - A.xy / A.w) * uSize + 1e-5); vec4 c = mix(A, B, uv.y); c.xy += vec2(-d.y, d.x) * uv.x * uPx * .75 / uSize * 2. * c.w; gl_Position = c; }`,
    fragmentShader: `precision highp float; uniform float uKind, uDark, uPale; in vec2 vC; layout(location = 0) out vec4 o; layout(location = 1) out vec4 g; layout(location = 2) out vec4 t;
      void main(){ float pale = uPale < 0. ? 0. : uDark, d = length(vC); if (uKind > 1.5 && d > 1.) discard; o = uKind > 1.5 ? vec4(pale > .5 ? 0. : smoothstep(.5, .7, d), 1., 0., 1.) : vec4(1. - pale, 1., 0., .8 * smoothstep(1., -.4, vC.y)); g = t = vec4(0.); }`}));
  m.frustumCulled = false; return m;
}

const PRINT = `precision highp float; in vec2 uv_; out vec4 o; uniform sampler2D tInk, tShape, tTint; uniform vec3 uBloom; uniform vec2 uSize; uniform float uDpr, uFade; uniform vec4 uWipe; uniform float uOpaque, uRim, uEdge, uTinted; uniform vec2 uView;
uniform float uFog; uniform vec3 uPaper, uInk, uLamp; uniform float uNight; uniform vec4 uBeam;
#define PAPER uPaper
#define INK uInk
const vec3 WARM = vec3(1., .84, .5);
vec2 at(vec2 d){ return clamp(uv_ + d / uSize, vec2(0.), uView - 1. / uSize); }   // stay inside this picture's part of the buffer
vec4 S(vec2 d){ vec4 s = texture(tShape, at(d)); if (s.w < .001) s.w = 900.; return s; }
void main(){
  vec4 a = texture(tInk, uv_); float r = max(1., uDpr * .75);
  vec4 c = S(vec2(0)), e = S(vec2(r, 0)), w = S(vec2(-r, 0)), n = S(vec2(0, r)), s = S(vec2(0, -r));
  float dz = max(abs(e.w + w.w - 2. * c.w), abs(n.w + s.w - 2. * c.w)) / min(c.w, min(min(e.w, w.w), min(n.w, s.w))) * uEdge;
  float dn = length(e.xyz - w.xyz) + length(n.xyz - s.xyz);
  float edge = max(smoothstep(.012, .035, dz), smoothstep(.35, .8, dn) * .9);
  float far = smoothstep(mix(70., 18., uFog), mix(330., 120., uFog), c.w) * uFade;
  float ink = max(a.r, edge) * (1. - mix(.5, .86, uFog) * far);
  float cover = clamp(max(a.g, edge * step(.5, uFade)), 0., 1.);
  float inside = 1. - smoothstep(uWipe.z - 1., uWipe.z + 1., length(gl_FragCoord.xy - uWipe.xy));
  float night = mix(uWipe.w, 1. - uWipe.w, inside);
  float pool = uLamp.z > 0. ? (1. - smoothstep(.1, 1., length((gl_FragCoord.xy - uLamp.xy) / vec2(1.5, 1.)) / uLamp.z)) * step(c.w, 22.) : 0.;   // the desk lamp warms what is near it
  vec3 body = mix(mix(PAPER, vec3(1., .9, .7), pool), INK, clamp(ink, 0., 1.));
  body = mix(body, WARM, clamp(a.b, 0., 1.) * uNight * (1. - edge));
  vec4 dye = texture(tTint, uv_); vec3 dyed = mix(dye.rgb, dye.rgb * .42 + vec3(.0, .01, .07), clamp(ink, 0., 1.) * .62);
  if (uTinted > .5) body = mix(body, dyed, dye.a);
  if (uRim > 0.) {   // die-cut sticker border
    float rim = a.g; for (int i = 0; i < 24; i++) { float t = float(i) * .2618; vec2 d = vec2(cos(t), sin(t)) * uRim; rim = max(rim, max(texture(tInk, at(d)).g, texture(tInk, at(d * .5)).g)); }
    // Colour soaks outward from the cursor, with the engraving still showing through.
    float soak = 1. - smoothstep(uBloom.z * .82, uBloom.z + .001, length(uv_ * uSize - uBloom.xy) + 9. * sin(uv_.x * uSize.x * .05) * sin(uv_.y * uSize.y * .043));
    body = mix(body, dyed, uBloom.z > 0. ? soak : 0.);
    vec3 col = mix(PAPER, body, clamp(a.g, 0., 1.)); o = vec4(col * rim, rim); return; }
  if (uOpaque > .5) o = vec4(mix(mix(PAPER, INK, night), body, clamp(a.g, 0., 1.)), 1.);
  else {
    if (uBeam.z != 0.) {   // the lighthouse sweeps both ways
      vec2 d = uBeam.zw, q = gl_FragCoord.xy - uBeam.xy; float L = length(d), t = dot(q, d) / (L * L), side = abs(q.x * d.y - q.y * d.x) / L;
      float ray = (1. - smoothstep(.55, 1., side / (3. + abs(t) * L * .11))) * max(0., 1. - abs(t)) * .75; body = mix(body, WARM, ray); cover = max(cover, ray); }
    o = vec4(body * cover, cover); }
}`;

const isNight = () => document.documentElement.classList.contains('night');

class Stage {
  constructor(canvas, {opaque = false, fov = 30, shadow = 60, near = '60%', watch = canvas, rim = 0, tinted = false} = {}) {
    this.canvas = canvas; this.hfov = fov; this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(30, 1, 1, 1200);
    const r = this.renderer = new T.WebGLRenderer({canvas, alpha: !opaque, antialias: false, powerPreference: 'high-performance'});
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.target = new T.WebGLRenderTarget(4, 4, {count: 3, type: T.HalfFloatType, samples: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter});
    this.sun = new T.DirectionalLight(0xffffff, 2.75); this.sun.castShadow = true; this.sunAt = new T.Vector3(-34, 46, 38);
    const c = this.sun.shadow.camera; c.left = c.bottom = -shadow; c.right = c.top = shadow; c.near = 1; c.far = 260; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = shadow * .0016;
    this.scene.add(this.sun, this.sun.target, new T.AmbientLight(0xffffff, .72));
    this.print = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({glslVersion: T.GLSL3, depthTest: false, transparent: false,
      uniforms: {tInk: {value: this.target.textures[0]}, tShape: {value: this.target.textures[1]}, tTint: {value: this.target.textures[2]}, uBloom: {value: new T.Vector3()}, uSize: {value: new T.Vector2()}, uDpr: {value: 1}, uFade: {value: opaque || rim ? 0 : 1}, uWipe: {value: {x: 0, y: 0, z: 0, w: 0}}, uOpaque: {value: opaque ? 1 : 0}, uTinted: {value: tinted ? 1 : 0}, uRim: {value: rim}, uEdge: {value: rim ? 4 : 1}, uView: {value: new T.Vector2(1, 1)}, uPaper: {value: new T.Vector3()}, uInk: {value: new T.Vector3()}, uLamp: {value: new T.Vector3()}, uNight: {value: 0}, uFog: {value: 0}, uBeam: {value: {x: 0, y: 0, z: 0, w: 0}}},
      vertexShader: 'out vec2 uv_; uniform vec2 uView; void main(){ uv_ = uv * uView; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PRINT}));
    this.night(isNight()); this.print.frustumCulled = false; this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    new ResizeObserver(() => this.resize()).observe(watch); this.resize();
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (e.isIntersecting && !this.started) { this.started = true; this.load(); } wake(); }, {rootMargin: `${near} 0px`}).observe(watch);
  }
  night(on, moon = isBlack() ? [176, 170, 158] : [150, 170, 242]) {
    const u = this.print.material.uniforms, set = (k, c) => u[k].value.set(...c.map(v => v / 255));
    set('uPaper', on ? moon : isBlack() ? [243, 236, 223] : [247, 232, 207]); set('uInk', isBlack() ? on ? [18, 16, 14] : [29, 26, 23] : on ? [10, 21, 80] : [22, 62, 201]); u.uNight.value = shared.uDark.value = on ? 1 : 0; this.dirty = true;
  }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, dpr = Math.min(Math.max(devicePixelRatio, 1.5), 2);
    this.w = w; this.h = h; this.dpr = dpr; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.target.setSize(Math.round(w * dpr), Math.round(h * dpr)); this.print.material.uniforms.uSize.value.set(w * dpr, h * dpr); this.print.material.uniforms.uDpr.value = dpr;
    this.camera.aspect = w / h; this.dirty = true;
  }
  async fetch(name) {
    let scene; for (let go = 1; !scene; go++) try { ({scene} = await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).loadAsync(`models/${name}.glb`)); } catch (e) { if (go > 4) throw e; await new Promise(r => setTimeout(r, go * 700)); }   // a dropped connection should not leave an empty scene
    scene.traverse(o => { if (o.isMesh) { o.material = material(o.material.name); o.castShadow = o.receiveShadow = true; } });
    return scene;
  }
  look(at, to, zoom = 1) {
    const portrait = clamp(1.5 - this.camera.aspect, 0, 1);
    this.camera.fov = this.hfov * zoom * (1 + portrait * .55); this.camera.position.copy(at); this.camera.lookAt(to); this.camera.updateProjectionMatrix();
    this.sun.target.position.copy(to); this.sun.position.copy(to).add(this.sunAt);
  }
  frame(time, dt) {
    if (!this.ready || !this.visible || this.hidden?.()) return;
    if (!this.update(time, dt) && !this.dirty) return;
    this.draw();
  }
  // What is falling, around a point, between two corners.
  sky(at, box, lo, hi, show = true, pale = 0) {
    this.print.material.uniforms.uFog.value = weather.kind === 3 && show ? 1 : 0; const on = show && (weather.kind === 1 || weather.kind === 2);
    if (this.fall) this.fall.visible = on; if (!on) return; if (!this.fall) this.scene.add(this.fall = falling());
    const u = this.fall.material.uniforms; u.uAt.value.copy(at); u.uBox.value.copy(box); u.uLo.value.copy(lo); u.uHi.value.copy(hi); u.uSize.value.set(this.w * this.dpr, this.h * this.dpr); u.uPx.value = this.dpr; u.uPale.value = pale; this.fall.geometry.setDrawRange(0, Math.round(1500 * weather.heavy) * 6);
  }
  // Load, compile and upload ahead of time, so nothing has to happen on the frame it first appears.
  async warm() {
    if (!this.started) { this.started = true; await this.load(); } while (!this.ready) await new Promise(r => setTimeout(r, 80)); if (this.shown) return;
    const was = []; this.scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    this.renderer.setRenderTarget(this.target); await this.renderer.compileAsync(this.scene, this.camera).catch(() => {}); this.draw(); was.forEach(([o, v, c]) => { o.visible = v; o.frustumCulled = c; }); this.dirty = this.fresh = true;
  }
  // Point the sun, moving in whole shadow pixels so that edges do not crawl while the camera glides.
  aim(x, y, z) {
    const to = this.sunAt.clone().normalize(), side = V(0, 1, 0).cross(to).normalize(), up = to.clone().cross(side), at = V(x, y, z), step = this.sun.shadow.camera.right * 2 / 2048;
    for (const axis of [side, up]) { const d = at.dot(axis); at.addScaledVector(axis, Math.round(d / step) * step - d); } this.sun.target.position.copy(at); this.sun.position.copy(at).add(this.sunAt);
  }
  draw() {
    this.dirty = false; shared.uPitch.value = (this.w < 700 ? 4.2 : 5) * this.dpr;
    const r = this.renderer; r.setRenderTarget(this.target); r.clear(); r.render(this.scene, this.camera);
    r.setRenderTarget(null); r.render(this.print, this.flat);
    if (!this.shown) { this.shown = true; this.canvas.classList.add('is-ready'); }
  }
}

const stages = []; let running = false, last = 0;
function wake() { if (!running && stages.some(s => s.visible)) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (!reduced.matches) shared.uTime.value += dt;
  stages.forEach(s => s.frame(shared.uTime.value, dt));
  if (stages.some(s => s.visible) && !document.hidden) requestAnimationFrame(tick); else running = false;
}
document.addEventListener('visibilitychange', wake);
const pointer = {x: 0, y: 0}, drift = {x: 0, y: 0};
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { pointer.x = e.clientX / innerWidth - .5; pointer.y = e.clientY / innerHeight - .5; } }, {passive: true});
const follow = (from, to, dt, rate = 5) => reduced.matches ? to : from + (to - from) * (1 - Math.exp(-dt * rate));
const V = (x, y, z) => new T.Vector3(x, y, z);

// ─── The crossing ───
const viewHalf = aspect => Math.max(Math.tan(Math.PI / 180 * 25), 3.1 / aspect / 9.1);   // how much the walking camera sees, as height over distance
const railHeight = x => 2.6 + 4.4 * Math.sin(Math.PI * clamp((x - 10) / 140)) ** 2;
//            progress, camera, looking at, train nose
const SHOTS = [
  [0,   V(-52, 11, 62),  V(-41, 16.6, -8), -58],
  [.17, V(-46, 9, 59),   V(-35, 16.2, -8),   -30],
  [.33, V(20, 5, 44),    V(44, 13, -4),     46],
  [.47, V(76, 8, 64),    V(80, 18, 0),     101],
  [.6,  V(128, 11, 54),  V(136, 14.5, -6), 140],
  [.76, V(196, 11, 60),  V(209, 16, -10),  206],
  [.88, V(207, 10, 56),  V(218, 15.5, -10), 232],
  [1,   V(226, 15, 58),  V(230, 17, -12),  262],
];
const TRACK = SHOTS.map(([p, at, to, nose]) => [p, ...at.toArray(), ...to.toArray(), nose]);
class Crossing extends Stage {
  hidden() { return this.canvas.closest('.voyage').style.visibility === 'hidden'; }
  draw() { super.draw(); if (this.pose == null && !this.push) window.scenes?.onRide?.(this.canvas, this.p); }
  async load() {
    const world = await this.fetch('crossing'); this.scene.add(world, sea());
    this.rotors = [...Array(8).keys()].map(i => world.getObjectByName(`rotor_${i}`));
    const cab = world.getObjectByName('cab'), coach = world.getObjectByName('coach'), car = world.getObjectByName('car');
    [cab, coach, car].forEach(o => o.removeFromParent()); const tail = cab.clone();
    this.train = [cab, coach, coach.clone(), tail]; this.cars = [0, 1, 2, 3, 4].map(() => car.clone()); this.scene.add(...this.train, ...this.cars);
    this.p = this.goal(); this.ready = true; wake();
  }
  goal() {
    const el = this.canvas.closest('.voyage'), r = el.getBoundingClientRect(), walk = document.querySelector('.walk.open'), length = walk ? walk.getBoundingClientRect().top - r.top : r.height - innerHeight;
    const p = clamp((-r.top - innerHeight * .35) / (length - innerHeight * .35));   // hold still while the hero dissolves
    return reduced.matches ? [0, .47, .82].reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a) : p;
  }
  update(time, dt) {
    const p = this.p = this.pose ?? follow(this.p, this.goal(), dt, 6);
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    const [ax, ay, az, tx, ty, tz, nose] = glide(TRACK, p);
    const wide = this.camera.aspect < 1 ? 1 : 0;
    const at = V(ax, ay, az).add(V(drift.x * 5, -drift.y * 2.5, wide * 8)), to = V(tx, ty, tz).add(V(0, wide * 9, 0));
    // Braking into the last stop, then up to a door that fills the picture exactly as the one inside does when Walk takes over.
    const push = this.push = this.pose != null || reduced.matches ? 0 : follow(this.push || 0, clamp(-(document.querySelector('.walk.open')?.getBoundingClientRect().top ?? 0) / this.h / .55), dt, 7);
    if (push > .001) {
      this.look(at, to); const door = V(237.8, 3.96, .88), far = 1.25 / 6.3 * viewHalf(this.camera.aspect) * 7.4 / Math.tan(this.camera.fov * Math.PI / 360), z0 = at.z - door.z, e = ease(push), k = (1 - (far / z0) ** e) / (1 - far / z0);
      at.lerp(door.clone().setZ(door.z + far), k); to.lerp(door.clone().setZ(-12), ease(clamp(push * 1.5)));
    }
    this.look(at, to);
    this.train.forEach((c, k) => { const x = nose - 4.7 - k * 9.75, s = (railHeight(x + 1) - railHeight(x - 1)) / 2; c.position.set(x, railHeight(x) + .06, 0); c.rotation.set(0, k === 3 ? Math.PI : 0, (k === 3 ? -1 : 1) * Math.atan(s)); });
    this.cars.forEach((c, k) => { const dir = k % 2 ? 1 : -1, x = 14 + ((dir * time * (2.6 + k * .2) + k * 27) % 132 + 132) % 132; c.position.set(x, railHeight(x) + 3.12, dir * .95); c.rotation.set(0, dir > 0 ? 0 : Math.PI, dir * Math.atan((railHeight(x + 1) - railHeight(x - 1)) / 2)); });
    this.rotors.forEach((o, k) => { o.rotation.z = -time * (.7 + k * .03) * (.35 + Math.min(weather.wind, 50) / 17) + k; });
    this.sky(V(at.x, 24, at.z - 48), V(120, 60, 100), V(-1e3, .2, -1e3), V(1e3, 1e3, 1e3));
    if (this.pose == null && Math.abs((this.told ?? -1) - p) > .0005) { this.told = p; this.canvas.closest('.voyage').style.setProperty('--p', p.toFixed(4)); }
    return true;
  }
}

// One frame of the ride at any point, for prints, postcards and the film.
async function rideAt(p, live = false) {
  const s = stages.find(s => s instanceof Crossing); if (!s) return null;
  if (!s.started) { s.started = true; s.load(); } while (!s.ready) await new Promise(r => setTimeout(r, 60));
  const was = s.p; s.pose = p; s.update(shared.uTime.value, 0); s.draw(); s.pose = null; if (!live) s.p = was; s.dirty = true; return s.canvas;
}

// ─── The bay ───
const bayShore = y => -9 + .028 * (y - 14) ** 2;
const bayRail = y => { const s = .056 * (y - 14), n = Math.hypot(1, s); return V(bayShore(y) - 10.2 / n, 1.3, -(y + 10.2 * s / n)); };
class Bay extends Stage {
  async load() {
    const world = await this.fetch('bay'); this.scene.add(world, sea());
    const cab = world.getObjectByName('cab'), coach = world.getObjectByName('coach'); [cab, coach].forEach(o => o.removeFromParent()); this.train = [cab, coach, coach.clone(), cab.clone()];
    this.train.forEach(c => { const g = new T.Group(); g.add(c); c.position.set(0, 0, 0); this.scene.add(g); }); this.train = this.train.map(c => c.parent); this.train[3].children[0].rotation.y = Math.PI;
    this.boats = [[8, 12, .2], [22, 24, -.3], [33, 4, .5]].map(([x, y, r], i) => { const b = world.getObjectByName(`boat_${i}`); b.position.set(x, 0, -y); b.rotation.y = r; return b; });
    this.lantern = V(27, 11, -46);
    this.track = new T.CatmullRomCurve3([...Array(70).keys()].map(i => bayRail(-24 + i * 1.3))); this.len = this.track.getLength(); this.p = this.goal(); this.ready = true; wake();
  }
  goal() { const shore = document.querySelector('.walk.open + .shore'), r = this.canvas.closest('.contact').getBoundingClientRect(); return shore ? clamp((-shore.getBoundingClientRect().top / innerHeight - .2) / .8) : clamp(1 - (r.bottom - innerHeight) / r.height); }
  hidden() { return this.goal() === 0 && !!document.querySelector('.walk.open'); }
  update(time, dt) {
    const p = this.p = follow(this.p, this.goal(), dt, 5), e = 1 - ease(p); drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.look(V(1 + drift.x * 3, 10.5 + e * 8 - drift.y * 2, 33 + e * 8), V(3 + drift.x, 11.5 - e * 3, -14));
    this.sky(V(2, 20, -14), V(110, 60, 100), V(-1e3, .2, -1e3), V(1e3, 1e3, 1e3));
    const beam = this.print.material.uniforms.uBeam.value;
    if (isNight()) { const a = reduced.matches ? .5 : time * .55, at = p => { const v = p.project(this.camera); return [(v.x + 1) / 2 * this.w * this.dpr, (v.y + 1) / 2 * this.h * this.dpr]; }, [x, y] = at(this.lantern.clone()), [X, Y] = at(this.lantern.clone().add(V(Math.cos(a) * 13, 0, Math.sin(a) * 13))); beam.x = x; beam.y = y; beam.z = (X - x) * 2.6 || 1; beam.w = (Y - y) * 2.6; } else beam.z = 0;
    const head = reduced.matches ? .5 * this.len : (time * 3.2 + 40) % (this.len + 60);
    this.train.forEach((c, k) => { const d = (head - k * 9.75) / this.len; c.visible = d > .01 && d < .99; if (!c.visible) return; const a = this.track.getPointAt(d), t = this.track.getTangentAt(d); c.position.copy(a); c.rotation.y = Math.atan2(-t.z, t.x); });
    this.boats.forEach((b, i) => { b.position.y = Math.sin(time * .9 + i * 2) * .08; b.rotation.z = Math.sin(time * .7 + i) * .04; });
    return true;
  }
}

// ─── The collage: every sticker but the portrait is a model that turns to face the cursor ───
const POSES = {camera: [.45, .32], film: [.5, .15], laptop: [-.5, .45], padel: [.12, .08], sketchbook: [.2, .9], copenhagen: [-.3, .16], mountains: [0, .24]};
class Collage extends Stage {
  constructor(hero, o) { super(document.createElement('canvas'), {...o, watch: hero}); this.sunAt.set(-3, 4.4, 5); this.models = o.models; this.pinned = hero.matches('.hero'); }
  resize() { this.stale = true; }
  night(on) { super.night(on, [247, 232, 207]); this.stale = true; }
  async load() {
    const props = await this.fetch(this.models);
    this.stickers = Object.entries(POSES).filter(([name]) => props.getObjectByName(name)).map(([name, [yaw, pitch]]) => {
      const el = document.querySelector(`.sticker.${name}`), model = props.getObjectByName(name), pts = []; model.position.set(0, 0, 0);
      model.traverse(m => { if (m.isMesh) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 5) pts.push(new T.Vector3().fromBufferAttribute(p, i)); } });
      const pivot = new T.Group(); pivot.add(model); pivot.visible = false; this.scene.add(pivot);
      const out = document.createElement('canvas'); out.setAttribute('aria-hidden', 'true'); out.className = 'live';
      return {el, pivot, pts, yaw, pitch, out, ctx: out.getContext('2d'), ry: 0, rx: 0, spin: 0, dx: 0, bloom: 0, bx: .5, by: .5, tilt: parseFloat(getComputedStyle(el).getPropertyValue('--rotate')) * Math.PI / 180 || 0};
    });
    addEventListener('pointermove', () => { this.awake = true; }, {once: true, passive: true});
    this.ready = true; wake();
  }
  fit() {
    this.stale = false; this.dpr = Math.min(Math.max(devicePixelRatio, 1.5), 2); let B = 0;
    for (const s of this.stickers) {
      s.w = Math.round(s.el.clientWidth * this.dpr); s.h = Math.round(s.el.clientHeight * this.dpr); B = Math.max(B, s.w, s.h); s.drawn = null;
      const box = turn => { const e = new T.Vector3(), b = [9, -9, 9, -9]; s.pivot.rotation.set(s.pitch, -s.yaw + turn, 0); s.pivot.scale.setScalar(1); s.pivot.updateMatrix(); const m = s.pivot.matrix.clone().setPosition(0, 0, 0); for (const p of s.pts) { e.copy(p).applyMatrix4(m); b[0] = Math.min(b[0], e.x); b[1] = Math.max(b[1], e.x); b[2] = Math.min(b[2], e.y); b[3] = Math.max(b[3], e.y); } return b; };
      const b = box(0), cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2, all = [b, box(.3), box(-.3)]; let X = 0, Y = 0; for (const q of all) { X = Math.max(X, q[1] - cx, cx - q[0]); Y = Math.max(Y, q[3] - cy, cy - q[2]); }
      s.scale = Math.min(s.w / s.h * .92 / X, .92 / Y); s.cx = cx; s.cy = cy;
      s.out.width = s.w; s.out.height = s.h;
    }
    this.B = B; this.renderer.setPixelRatio(1); this.renderer.setSize(B, B, false); this.target.setSize(B, B);
    const u = this.print.material.uniforms; u.uSize.value.set(B, B); u.uDpr.value = this.dpr; u.uRim.value = (innerWidth < 700 ? 2.2 : 3.6) * this.dpr;
  }
  frame(time, dt) {
    if (!this.ready || !this.visible || this.pinned && scrollY > innerHeight * .8) return;
    if (this.stale || this.stickers.some(s => Math.round(s.el.clientWidth * this.dpr) !== s.w)) this.fit();
    for (const [i, s] of this.stickers.entries()) {
      if (!s.w || !s.h) continue;   // the shop has not hung its panel yet
      const r = s.el.getBoundingClientRect(), roll = this.pinned || reduced.matches ? 0 : clamp((r.top + r.height / 2) / innerHeight - .5, -.6, .6) * .7,   // turns as it scrolls past
        dragging = s.el.classList.contains('dragging'), x = parseFloat(s.el.style.getPropertyValue('--dx')) || 0;
      s.spin = reduced.matches ? 0 : clamp((s.spin + (dragging ? (x - s.dx) * .006 : 0)) * Math.exp(-dt * 3.2), -1, 1); s.dx = x;
      const look = this.awake && !reduced.matches, ty = look ? clamp(((pointer.x + .5) * innerWidth - r.left - r.width / 2) / innerWidth * .75, -.3, .3) : 0, tx = look ? clamp(((pointer.y + .5) * innerHeight - r.top - r.height / 2) / innerHeight * .4, -.16, .16) : 0;
      s.ry = follow(s.ry, clamp(ty + roll, -.42, .42) + s.spin, dt, 6); if (r.top < innerHeight * .7) s.born ??= time; s.rx = follow(s.rx, tx, dt, 6);
      const touched = s.el.matches(':hover, :focus-visible, .active, .dragging'), age = time - s.born - .5 - i * .16, hello = !reduced.matches && age > 0 && age < .75;   // each one blushes once on arrival
      if (touched && s.bloom < .02 && s.el.matches(':hover')) { const a = -s.tilt, px = (pointer.x + .5) * innerWidth - r.left - r.width / 2, py = (pointer.y + .5) * innerHeight - r.top - r.height / 2; s.bx = .5 + (px * Math.cos(a) - py * Math.sin(a)) / s.el.clientWidth; s.by = .5 - (px * Math.sin(a) + py * Math.cos(a)) / s.el.clientHeight; }
      s.bloom = follow(s.bloom, touched || hello ? 1 : 0, dt, touched ? 5 : 4); if (s.bloom < .004) s.bloom = 0;
      if (s.drawn && Math.abs(s.drawn[0] - s.ry) + Math.abs(s.drawn[1] - s.rx) + Math.abs(s.drawn[2] - s.bloom) < .0015) continue;
      s.drawn = [s.ry, s.rx, s.bloom]; this.ink(s);
    }
  }
  ink(s) {
    const {w, h, B} = {...s, B: this.B}, r = this.renderer, t = this.target;
    s.pivot.visible = true; s.pivot.rotation.set(s.pitch + s.rx, -s.yaw + s.ry, 0); s.pivot.scale.setScalar(s.scale); s.pivot.position.set(-s.cx * s.scale, -s.cy * s.scale, 0);
    this.camera.aspect = w / h; this.camera.fov = 14.25; this.camera.position.set(0, 0, 8); this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.sunAt);
    shared.uPitch.value = (innerWidth < 700 ? 3 : 4) * this.dpr; this.print.material.uniforms.uView.value.set(w / B, h / B); this.print.material.uniforms.uBloom.value.set(s.bx * w, s.by * h, s.bloom * Math.hypot(w, h) * 1.25);
    t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = true; r.setRenderTarget(t); r.clear(); r.render(this.scene, this.camera);
    r.setRenderTarget(null); r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); r.clear(); r.render(this.print, this.flat);
    s.ctx.clearRect(0, 0, w, h); s.ctx.drawImage(this.canvas, 0, B - h, w, h, 0, 0, w, h); s.pivot.visible = false;
    if (!s.out.parentNode) { s.el.append(s.out); s.el.classList.add('is-live'); }
  }
}

// ─── The desk: each object is a link to its section ───
//              wide place, tall place, turn, size, where the camera stands to look into it
const DESK = {
  lamp:       [V(-5.7, 0, -2.2), V(-3.1, 0, -3.8), 0,   1,    V(0, 0, 3)],
  photo:      [V(2.75, 0, -2.1), V(1.7, 0, -1.9), -.16, .84, V(-.45, .5, 3)],
  laptop:     [V(-.7, 0, -1.2), V(-.75, 0, -2.4),  .1,   1.22, V(.3, .9, 3.4)],
  camera:     [V(-4.2, 0, 1.5), V(-1.75, 0, 1.2), .42,  .66,  V(1.15, .25, 2.5)],
  sketchbook: [V(4.1, 0, 1.4),  V(1.3, 0, 2.95),  -.2,  .8,   V(0, 3.4, 1.2)],
  flaps:      [V(5.25, 0, -1.8), V(1.5, 0, .9),   -.26, .82,  V(-.7, .2, 2.4)],
  padel:      [V(1.4, 0, 2.55), V(-1.6, 0, 3.05), .12, .44, V(0, 2.6, .9)],
  ink:        [V(-3.75, 0, -2.3), V(-2.2, 0, -1.3), .3, .8, V(0, 0, 3)],
  clipboard:  [V(-4.5, 0, 3.3), V(-1.5, 0, 4.85), .22, .56, V(.05, 1.15, .22)],
  radio:      [V(3.95, .85, -4.75), V(1.95, .8, -4.75), -.12, .74, V(0, 0, 3)],   // on the windowsill
  letter:     [V(-1.4, 0, 2.7), V(1.55, 0, 4.85), .16,  .78,  V(0, 2.6, .9)],
};
// The framed picture: a two-ink print so the face still reads when small, with the photograph itself underneath.
function picture(soak, photo, w, h, dyes = ['000000', 'ffffff']) {   // dyes: what black and white become in colour
  const [low, high] = dyes.map(d => `vec3(${d.match(/../g).map(v => (parseInt(v, 16) / 255).toFixed(3))})`);
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({glslVersion: T.GLSL3, uniforms: {...shared, uSoak: soak, tPhoto: {value: photo}},
    vertexShader: 'out vec2 vU; out vec3 vN; out float vD; void main(){ vU = uv; vN = normalMatrix * normal; vec4 v = modelViewMatrix * vec4(position, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `precision highp float; in vec2 vU; in vec3 vN; in float vD; uniform sampler2D tPhoto; uniform vec3 uSoak; layout(location = 0) out vec4 o; layout(location = 1) out vec4 g; layout(location = 2) out vec4 t;${HATCH}
      void main(){ vec3 c = texture(tPhoto, vU).rgb; float dark = 1. - smoothstep(.03, .86, dot(c, vec3(.3, .59, .11))), y = vU.y * 1.25 + vU.x * .12, w = length(vec2(dFdx(y), dFdy(y)));
        o = vec4(mix(hatch(y, w, dark * 1.1, uPitch * .5), dark, .8), 1., 0., 1.); g = vec4(normalize(vN) * .5 + .5, vD); t = vec4(mix(${low}, ${high}, c), uSoak.z > 0. ? 1. - smoothstep(uSoak.z * .85, uSoak.z, length(gl_FragCoord.xy - uSoak.xy)) : 0.); }`}));
}
// What is on the laptop: the four projects, read from the page, each with a sketch of its screen.
function slides() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = 1024, H = c.height = 640, map = new T.CanvasTexture(c), CREAM = '#f7e8cf', NAVY = '#14161a';
  const box = (x, y, w, h, fill, r = 12) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const art = [
    a => { box(690, 130, 220, 420, CREAM, 30); box(706, 160, 188, 160, a); box(706, 340, 188, 26, NAVY, 6); box(706, 380, 130, 18, '#9b9a92', 6); box(706, 480, 188, 46, a, 23); },
    a => { for (let i = 0; i < 20; i++) box(630 + i % 5 * 68, 190 + (i / 5 | 0) * 84, 58, 72, [3, 9, 12, 16].includes(i) ? a : i % 4 === 1 ? '#9b9a92' : CREAM, 8); },
    a => { for (let i = 0; i < 3; i++) { box(630, 160 + i * 132, 340, 112, CREAM); box(642, 172 + i * 132, 112, 88, i === 1 ? a : '#9b9a92', 8); box(772, 180 + i * 132, 150, 18, NAVY, 6); box(772, 228 + i * 132, 84, 30, a, 15); } },
    a => { for (let i = 0; i < 3; i++) { box(630 + i * 116, 150, 104, 400, '#2a3570'); for (let k = 0; k < 4 - i; k++) box(638 + i * 116, 162 + k * 92, 88, 78, i === 2 ? a : CREAM, 8); } },
  ], tint = ['#e8643c', '#f0b43c', '#5fb8a0', '#6fa8ff'];
  const list = [...document.querySelectorAll('.project')].map(p => ['h3', '.project-kind', '.project-line'].map(q => p.querySelector(q).textContent)); let shown = -1;
  const wrap = (t, x, y, w, lh) => { let line = ''; for (const word of t.split(' ')) { if (line && g.measureText(line + word).width > w) { g.fillText(line, x, y); y += lh; line = ''; } line += word + ' '; } g.fillText(line, x, y); return y + lh; };
  return {map, tick(time) {
    const i = reduced.matches ? 0 : Math.floor(time / 3.4) % list.length; if (i === shown) return; shown = i; const [name, kind, line] = list[i];
    box(0, 0, W, H, NAVY, 0); art[i](tint[i]); g.fillStyle = CREAM; g.font = '600 92px "Familjen Grotesk", sans-serif'; g.letterSpacing = '-4px'; let y = wrap(name, 56, 230, 540, 88);
    g.letterSpacing = '0px'; g.font = '600 34px "Familjen Grotesk", sans-serif'; g.fillStyle = tint[i]; g.fillText(kind, 58, y - 14); g.fillStyle = CREAM; g.font = '500 32px "Familjen Grotesk", sans-serif'; wrap(line, 58, y + 34, 480, 40);
    list.forEach((_, k) => box(58 + k * 54, 560, 42, 8, k === i ? CREAM : '#46528f', 4)); map.needsUpdate = true;
  }};
}
class Desk extends Stage {
  async load() {
    const s = await this.fetch('desk'), get = n => s.getObjectByName(n), box = o => new T.Box3().setFromObject(o); this.camera.near = .2; this.sunAt.set(-7, 12, 9);
    const desk = get('desk'), room = get('window'), town = get('copenhagen'); this.scene.add(desk, room, town);
    desk.position.y = -box(desk).max.y; this.desk = desk; this.town = town; this.room = room; room.traverse(o => { o.castShadow = false; }); town.traverse(o => { o.receiveShadow = false; });   // it is daylight outside
    this.things = Object.entries(DESK).map(([name, [wide, tall, turn, size, from]], i) => {
      const o = get(name), g = new T.Group(), soak = {value: new T.Vector3()}; o.position.set(0, 0, 0); o.scale.setScalar(size); if (name === 'photo') o.rotation.x = -.2; if (name === 'padel') o.rotation.x = -Math.PI / 2; g.add(o); const b = box(o); o.position.y = -b.min.y; b.translate(V(0, -b.min.y, 0)); g.rotation.y = turn; this.scene.add(g);
      o.traverse(m => { if (m.isMesh) m.material = engraved(m.material.name, soak); });
      if (name === 'photo') { const p = picture(soak, new T.TextureLoader().load('assets/azhaf-photo.webp'), 2.04, 2.55); p.position.z = .02; o.add(p); }
      if (name === 'laptop') {   // real projects in place of the modelled code
        o.traverse(m => { if (/56aaff|78dcc8|f0b46e|c8d2e6|162244/.test(m.name)) m.visible = false; if (/0a1228/.test(m.name)) { m.geometry.computeBoundingBox(); this.glass = m.geometry.boundingBox.getCenter(V(0, 0, 0)); } });
        this.screen = slides(); const p = picture(soak, this.screen.map, 3.3, 2.06); p.position.copy(this.glass).add(V(0, .309, .951).multiplyScalar(.03)); p.rotation.x = -Math.PI / 10; o.add(p);
      }
      return {name, g, wide, tall, turn, from, soak, b, i, glow: 0, lift: 0, el: document.querySelector(`.thing[data-thing=${name}]`)};
    });
    this.hero = this.canvas.closest('.hero'); this.zoom = 0; this.born = shared.uTime.value; this.ready = true; wake();
  }
  update(time, dt) {
    const into = this.hero.dataset.into, scrolled = reduced.matches ? 0 : clamp(scrollY / innerHeight / 1.3);
    if (!into && scrolled >= 1) return false;
    this.zoom = into ? Math.min(1, this.zoom + dt / .95) : 0;
    const tall = clamp((1.35 - this.camera.aspect) / .6), k = into ? ease(this.zoom) : ease(scrolled), target = this.things.find(t => t.name === into);
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.desk.scale.z = 1 + tall * .32;   // a deeper desk on phones, where things stack
    const high = .64 + tall * .36; this.room.scale.set(.86, high, 1); this.room.position.set(0, .95 + 5 * high, -5.2 - 4.05); this.town.scale.setScalar(1.02 + tall * .42); this.town.position.set(-1.9 + tall * 1.9, 2.35 + tall * .8, -8.2);   // the window stops short of the menu
    const pool = this.print.material.uniforms.uLamp.value, lit = this.things.find(t => t.name === 'lamp').g.position, spot = V(lit.x + 3.4, 0, lit.z + 2.6).project(this.camera);
    pool.set((spot.x + 1) / 2 * this.w * this.dpr, (spot.y + 1) / 2 * this.h * this.dpr, isNight() ? this.h * this.dpr * (.62 - tall * .2) * (1 - k) : 0);
    this.screen.tick(time); this.sky(V(0, 5, -6.4), V(12, 9, 2.4), V(-4.6, 1, -7.4), V(4.6, .95 + 6.1 * high, -5.4), true, -1);   // between the window and the houses, in ink because the sky there is a pale board
    // Picking an object leans into it; scrolling flies over the desk and out of the window.
    const centre = target ? target.g.position.clone() : V(this.town.position.x, 3.1 + tall, -8.2), end = target ? centre.clone().add(target.from) : V(centre.x, centre.y + .2, -4.4); if (target) centre.y += (target.b.max.y + target.b.min.y) / 2, end.y = centre.y + target.from.y;
    const at = V(drift.x * 1.6, 6 + tall * 3.4 - drift.y * .8, 15.5 + tall * 1.4).lerp(end, k), to = V(0, 1.75 + tall * .5, 0).lerp(centre, Math.min(1, k * 1.5));
    this.camera.fov = 31 + tall * 11; this.camera.position.copy(at); this.camera.lookAt(to); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(); this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.sunAt);
    const corner = V(0, 0, 0), px = (pointer.x + .5) * innerWidth, py = (pointer.y + .5) * innerHeight, top = this.hero.getBoundingClientRect().top;
    for (const t of this.things) {
      // They land on the desk one after another, blush once, then wait to be picked.
      const age = time - this.born - .25 - t.i * .055, land = reduced.matches ? 1 : clamp(age / .55), drop = (1 - land) ** 2 * 5 + (land < 1 || reduced.matches ? 0 : Math.max(0, Math.sin((age - .55) * 9)) * .16 * Math.exp(-(age - .55) * 5));
      // The clipboard keeps the page's own ink, so it can dissolve into Quick view without a flash.
      const dive = into === t.name && t.name !== 'clipboard', held = dive || !into && t.el.matches(':hover, :focus-visible'), hello = !reduced.matches && age > .7 && age < 1.5;
      t.lift = follow(t.lift, held && !into ? 1 : 0, dt, 9); t.glow = follow(t.glow, held || hello ? 1 : 0, dt, held ? 5 : 4); if (t.glow < .004) t.glow = 0;
      t.g.visible = land > 0; t.g.position.lerpVectors(t.wide, t.tall, tall); t.g.position.y += drop + t.lift * .28; t.g.rotation.y = t.turn * (1 - tall * .3) + t.lift * drift.x * .5;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; t.g.updateMatrixWorld();
      if (land > 0) for (let c = 0; c < 8; c++) { corner.set(c & 1 ? t.b.max.x : t.b.min.x, (c & 2 ? t.b.max.y : t.b.min.y), c & 4 ? t.b.max.z : t.b.min.z).applyMatrix4(t.g.matrixWorld).project(this.camera); const x = (corner.x + 1) / 2 * this.w, y = (1 - corner.y) / 2 * this.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      x0 = Math.max(0, x0); x1 = Math.min(this.w, x1); const spot = [x0, y0, x1 - x0, y1 - y0].map(v => Math.round(v)), key = spot.join(); if (land === 1 && key !== t.key && !into) { t.key = key; ['--x', '--y', '--w', '--h'].forEach((n, j) => t.el.style.setProperty(n, spot[j] + 'px')); }
      const grow = Math.hypot(x1 - x0, y1 - y0) * 1.15, hover = t.el.matches(':hover'); if (t.glow < .02) t.from2d = held && hover ? [px, py - top] : [(x0 + x1) / 2, (y0 + y1) / 2];
      t.soak.value.set(t.from2d[0] * this.dpr, (this.h - t.from2d[1]) * this.dpr, dive ? 1e5 : t.glow * grow * this.dpr);
    }
    if (time - this.born > 1.4 || reduced.matches) this.hero.classList.add('is-live');
    return true;
  }
}

// ─── Three suitcases, one tag per skill ───
function label(lines, big) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 896; c.height = 384; g.fillStyle = '#fff'; g.fillRect(0, 0, 896, 384); g.fillStyle = '#1b1714'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = big ? 170 : lines.length > 2 ? 104 : 118; const font = () => { g.font = `600 ${size}px "Familjen Grotesk", sans-serif`; g.letterSpacing = `${-size * .035}px`; }; font(); while (lines.some(l => g.measureText(l).width > 850)) { size -= 4; font(); }
  lines.forEach((l, i) => g.fillText(l, 448, 200 + (i - (lines.length - 1) / 2) * size * 1.08)); return new T.CanvasTexture(c);
}
const SLOTS = [[-1.16, 2.86, .06], [1.2, 2.7, -.05], [-1.2, 1.78, -.04], [1.14, 1.64, .05], [-.05, .66, -.03]];
// ─── The corner shop: scrolling walks in through the door and stops at each stand, where the page's own panel takes over its screen ───
const BAYS = {   // where to stand (x, z, how far to stay to one side on wide screens), the sign and the panel: x, y, width, height, z
  'c-photo': {stop: [-3.5, 4, 1.7], sign: [-3.5, 6.69, 4.86, 1.28, -4.76], panel: [-3.5, 4.17, 5.7, 3.44, -5.82]}, 'c-sketch': {stop: [4, -5, -1.7], sign: [4, 6.69, 4.86, 1.28, -13.76], panel: [4, 3.98, 5.65, 3.9, -14.81]},
  'c-padel': {stop: [-4, -12.6, 1.7], sign: [-4, 6.7, 4.9, 1.06, -21.68], panel: [-4, 3.86, 4.7, 4.2, -21.93]}, 'c-film': {stop: [2, -23, -1.4], sign: [2, 6.69, 4.86, 1.28, -31.76], panel: [2, 4.22, 5.9, 3.32, -32.64]}};
function lettering(name, line, dark, W = 1216) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = dark ? 272 : 320; g.fillStyle = dark ? '#000' : '#fff'; g.fillRect(0, 0, W, 320); g.fillStyle = dark ? '#fff' : '#000'; g.textAlign = 'center';
  let size = dark ? 250 : 178; const font = () => { g.font = `600 ${size}px "Familjen Grotesk", sans-serif`; g.letterSpacing = `${-size * .042}px`; }; font(); while (g.measureText(name).width > W - 60) { size -= 4; font(); }
  g.fillText(name, W / 2, dark ? 136 + size * .3 : 178); if (line) { g.font = '500 56px "Familjen Grotesk", sans-serif'; g.letterSpacing = '0px'; g.fillText(line, W / 2, 268); }
  const map = new T.CanvasTexture(c); map.anisotropy = 8; return map;
}
// ─── The walk: off the train, past baggage claim and the map, along the canal, into the shop. Distances match street() in blender/build.py ───
const part = (f, [a, b]) => clamp((f - a) / (b - a)), BELT = 137.5, BOARD = 116.25, DOCK = 66, CINEMA = [2, 4.22, 5.9, 3.32, -32.64];
const HOLD = {belt: [1.45, 2.3], board: [3.55, 4.4]}, QUAY = [1.15, 2.1];   // in screens of scrolling; QUAY counts from the top of Work
class Walk extends Stage {
  async load() {
    const [st, store, objects, cases] = await Promise.all([this.fetch('street'), this.fetch('store'), this.fetch('objects'), this.fetch('cases'), document.fonts.ready]), get = n => st.getObjectByName(n);
    this.camera.near = .3; this.sunAt.set(9, 14, 13); ['shell', 'carriage', 'hall'].forEach(n => get(n).traverse(o => { o.castShadow = false; })); store.getObjectByName('shell').traverse(o => { o.castShadow = false; });
    this.leaves = [get('leaf_l'), get('leaf_r')]; this.exits = [get('exit_l'), get('exit_r')]; this.belt = get('belt'); this.doors = [store.getObjectByName('door_l'), store.getObjectByName('door_r')];
    this.hall = new T.Group(); this.hall.add(...['carriage', 'leaf_l', 'leaf_r', 'shell', 'hall', 'belt', 'exit_l', 'exit_r'].map(get)); this.street = new T.Group(); const canal = sea(); canal.scale.setScalar(.3); canal.position.y = -1; this.street.add(get('street'), canal); this.store = store; this.scene.add(this.hall, this.street, store);
    const hang = (into, [x, y, w, h, z], map, dyes, turn = 0) => { const m = picture({value: new T.Vector3()}, map, w, h, dyes); m.position.set(x, y, z); m.rotation.y = turn; into.add(m); return m; }, root = this.root, text = q => root.querySelector(q).textContent.trim();
    this.claim = hang(this.hall, [0, 7.55, 14, 2.33, 135.78], lettering(text('.skills h2'), '', true, 1632), ['1d2b23', 'ffd680']);
    hang(this.street, [-1.6, 9.4, 11.6, 1.93, 101], lettering(text('.work-title'), '', true, 1632), ['b5452f', 'fff4dc']); const rope = material('ink'); for (const e of [-1, 1]) { const r = new T.Mesh(new T.PlaneGeometry(4, .08), rope); r.position.set(-1.6 + e * 7.8, 10.2, 101); this.street.add(r); }
    this.skiff = get('skiff'); this.scene.add(this.skiff);
    // Every project has a boat, with its model turning on the roof and another below deck. More projects than boats? The same boats come round again.
    this.boats = [...root.querySelectorAll('.project')].map((el, i, all) => {
      const g = new T.Group(), b = new T.Group(), o = objects.getObjectByName(el.dataset.model).clone(), own = p => { const m = get(`${p}_${i % 4}`), c = i < 4 ? m : m.clone(); b.add(c); return c; }, at = (x, y, z, w, h, item) => { const spin = new T.Group(), box = new T.Box3().setFromObject(item), size = box.getSize(V(0, 0, 0)), mid = box.getCenter(V(0, 0, 0)); item.position.set(-mid.x, -box.min.y, -mid.z); spin.add(item); spin.scale.setScalar(Math.min(h / size.y, w / size.x)); spin.position.set(x, y, z); b.add(spin); return spin; };
      o.position.set(0, 0, 0); const boat = own('boat'), cabin = own('cabin'), gate = own('gate'), sign = at(-2.2, 7.7, -3.8, 5, 4.2, o.clone()), item = at(-1.7, 1.7, -5.6, 2.4, 2.6, o);
      hang(b, [0, 7.05, 7.4, 1.23, .62], lettering(el.querySelector('h3').textContent.trim(), '', true, 1632), ['2f4a5a', 'fff4dc']); [cabin, item].forEach(p => p.traverse(m => { m.receiveShadow = m.castShadow = false; }));
      b.position.z = 3.8; g.add(b); this.scene.add(g); return {g, gate, sign, item};
    });
    hang(store, [0, 7.12, 9.4, 2.1, 8.74], lettering(text('.hobbies h2'), '', true), ['30b474', 'fff4dc']);
    this.hung = Object.entries(BAYS).map(([name, bay], i) => { const el = root.querySelector(`.${name}`), [x, y, w, h, z] = bay.sign; hang(store, [x, y, w, h, z + .02], lettering(el.querySelector('h3').textContent, el.querySelector('.sign p').textContent), ['c03a28', 'fff4dc']); const panel = el.querySelector('.panel'); panel.style.zIndex = 4 - i; return {i, el, panel, stop: bay.stop, box: bay.panel}; });
    this.pack(cases); this.p = this.goal(); this.ready = true; this.fresh = true; wake();
  }
  pack(s) {   // the suitcases, with a tag for every skill
    const cord = material('ink-2a2320'), stage = this.root.querySelector('.cases-stage'); this.tags = [];
    this.cases = window.skills.cases.map((names, i) => {
      const g = new T.Group(), o = s.getObjectByName(`case${i}`); o.position.set(0, 0, 0); o.position.y = -new T.Box3().setFromObject(o).min.y; g.add(o); this.hall.add(g); g.rotation.y = (i - 1) * -.1;
      names.forEach((name, k) => {
        const soak = {value: new T.Vector3()}, t = new T.Group(), m = s.getObjectByName('tag').clone(), used = window.skills.used[name]; m.position.set(0, 0, 0); m.traverse(x => { if (x.isMesh) x.material = engraved(x.material.name, soak); });
        const front = picture(soak, label([name], true), 1.72, .737), back = picture(soak, label(used || ['Not in a project', 'on this page']), 1.72, .737); front.position.set(.14, 0, .045); back.position.set(.14, 0, -.045); back.rotation.y = Math.PI; t.add(m, front, back); g.add(t);
        const string = new T.Mesh(new T.PlaneGeometry(.045, 1), cord); g.add(string); const el = document.createElement('button'); el.type = 'button'; el.className = 'tag'; el.dataset.pick = name; el.dataset.case = i; el.setAttribute('aria-label', name); el.setAttribute('aria-pressed', window.skills.now === name); el.addEventListener('click', () => window.skills.pick(name)); stage.append(el);
        this.tags.push({name, t, string, el, slot: SLOTS[k], out: 0, lift: 0, seed: i * 5 + k});
      });
      return g;
    });
  }
  hidden() { const u = this.goal(); if (this.shown && u < .38) { this.p = u; return true; } return this.root.style.visibility === 'hidden'; }
  get root() { return this.canvas.closest('.walk'); }
  resize() {
    super.resize(); const root = this.root, H = this.h, top = root.offsetTop, at = q => root.querySelector(q).offsetTop / H; this.fresh = true; this.half = viewHalf(this.camera.aspect); this.narrow = this.camera.aspect < .9;
    this.U1 = at('.work'); this.U2 = at('.hobbies'); this.length = (root.querySelector('.hobbies').offsetHeight / H) - 2; this.end = this.U2 + this.length;
    const k = 2 * this.half, w = k * this.camera.aspect, belt = Math.max(11, (this.narrow ? 6.9 : 19.6) / w), board = this.narrow ? 7 / k / .5 : Math.max(16.9 / w, 7 / k / .74); this.reach = {belt, board};
    HOLD.belt[1] = this.narrow ? 2.6 : 2.3;   // three cases come past one at a time on a phone
    const [b0, b1] = HOLD.belt, [m0, m1] = HOLD.board, lift = -4.15 / board / k;   //  scroll, x, z, turn, picture shift x and y
    this.path = [[0, 0, 173.4, 0, 0, 0], [.4, 0, 173.4, 0, 0, 0], [b0, 0, BELT + belt + 4.5, 0, 0, 0], [b1, 0, BELT + belt, 0, 0, 0], [m0, 0, BOARD + board + 3, 0, 0, lift * .87], [m1, 0, BOARD + board, 0, 0, lift], [m1 + .5, 0, BOARD + 2.8, 0, 0, lift * .3], [this.U1, 0, 112.5, 0, 0, 0]];
    // A straight line along the canal: the camera turns once towards the water, where the boats come to it, and then walks on.
    const stand = this.narrow ? [6.4, 84.5, .8, .03, .12, 3.4] : [5.2, 84.5, .8, -.1, .05, 3.2]; this.path.push([this.U1 + QUAY[0], ...stand], [this.U1 + QUAY[1], stand[0], stand[1] - 1, ...stand.slice(2)], [this.U2, 0, 24, 0, 0, 0]);
    // On through the shop door and round the four stands, always edging forward, and clear of one stand before closing in on the next.
    const wide = clamp((this.camera.aspect - .8) / .5), stands = Object.values(BAYS).map(({stop: [x, z, side]}) => [x + side * wide, z]), step = (q, x, z) => this.path.push([this.U2 + q / 4 * this.length, x, z, 0, 0, 0]);
    step(.5, 0, 10); stands.forEach(([x, z], i) => { step(i + .84, x, z + 1.5); const next = stands[i + 1]; if (!next) return step(4, x, z); step(i + 1.16, x, z); step(i + 1.5, x + (next[0] - x) * .62, z + (next[1] + 1.5 - z) * .47); });
    this.cabin = [1, -9.75, DOCK + (this.narrow ? 1.7 : 0), Math.PI / 2, 0, this.narrow ? .37 : .04, 0];   // the last number lifts the camera
    this.path = this.path.map(k => [...k, k[6] || 0].slice(0, 7));
    if (!this.listening) { this.listening = true; root.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; const u = this.stopOf(e.target); if (u !== undefined && Math.abs(u - this.goal()) > .3) scrollTo({top: root.getBoundingClientRect().top + scrollY + u * this.h, behavior: 'instant'}); }); }
  }
  stopOf(el) {   // tabbing to something further along walks you there
    if (el.matches('.tag')) return HOLD.belt[0] + (this.narrow ? .15 + el.dataset.case * .42 : .6); if (el.closest('.metro')) return 4.2; if (el.closest('.work-copy')) return this.U1 + 1.6; const i = this.hung ? this.hung.findIndex(b => b.el.contains(el)) : -1; if (i >= 0) return this.U2 + (i + 1) / 4 * this.length;
  }
  goal() { return Math.max(0, -this.root.getBoundingClientRect().top / this.h); }
  at(u) { return glide(this.path, u); }
  // Aboard the moored boat (1) and back to the quay (0). Resolves on arrival.
  visit(to, now = reduced.matches) {
    const from = this.v || 0; this.trip?.done(); return new Promise(done => { this.trip = {from, to, t: 0, long: now ? .001 : .5 + .95 * Math.abs(to - from), done}; wake(); });
  }
  update(time, dt) {
    const goal = this.goal(), u = this.p = Math.abs(goal - this.p) > 1.6 ? goal : follow(this.p, goal, dt, 6), w = u - this.U1, q = clamp((u - this.U2) / this.length) * 4, fresh = this.fresh; this.fresh = false;
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    const to = window.berth || 0; if (to !== this.to) { this.sail = this.to === undefined || reduced.matches ? null : {from: this.pos, to, t: 0, long: 2 + .7 * Math.min(3, Math.abs(to - this.pos))}; if (!this.sail) this.pos = to; this.to = to; }
    if (this.sail) { const s = this.sail; s.t += dt; const k = clamp(s.t / s.long); this.pos = s.from + (s.to - s.from) * k * k * k * (k * (6 * k - 15) + 10); if (k === 1) this.sail = null; }
    if (this.trip && !this.sail) { const t = this.trip; t.t += dt; const k = clamp(t.t / t.long); this.v = t.from + (t.to - t.from) * k * k * k * (k * (6 * k - 15) + 10); if (k === 1) { this.trip = null; t.done(); } }
    const v = this.v || 0; let pose = this.at(u); if (v) pose = glide([[0, ...pose], this.cabin], v);
    const into = ease(clamp((u - this.end) / .7)), sway = 1 - into, [px, z0, turn, ox, oy, lift] = pose, near = Math.min(CINEMA[3] / this.half, CINEMA[2] / this.half / this.camera.aspect) / 2 * .96, z = z0 + (CINEMA[4] + near - z0) * into;
    const x = px + (CINEMA[0] - px) * into + drift.x * .5 * Math.cos(turn) * sway, y = 4 + lift + .22 * into - drift.y * .3 * sway, c = this.camera, t = this.h / 2 / this.half, atBelt = u > HOLD.belt[0] - 1 && u < HOLD.belt[1] + .9, lively = v > 0 || !reduced.matches && (this.sail || w > -1 && w < 3.4 || weather.kind && this.street.visible), key = [x, y, z, turn].map(v => v.toFixed(3)).join();
    if (key === this.key && !fresh && !atBelt && !lively && !this.dirty) return false; this.key = key;
    c.fov = Math.atan(this.half) * 360 / Math.PI; c.position.set(x, y, z); c.rotation.set(0, turn, 0); if (ox || oy) c.setViewOffset(this.w, this.h, ox * this.w, oy * this.h, this.w, this.h); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.aim(x - Math.sin(turn) * 9, 3, z - Math.cos(turn) * 9);
    const deep = v > .8; this.hall.visible = !deep && z > 90; this.street.visible = z < 136 && z > 7; this.store.visible = !deep && z < 112;
    this.sky(V(x, 7, z - 26), V(26, 16, 56), V(-60, .1, 11), V(4.4, 40, 107), this.street.visible && z > 9 && v < .5);   // the street only: not the station, the shop, nor below deck
    const slide = (pair, k, by) => pair.forEach((d, i) => { d.position.x = (i ? 1 : -1) * k * by; }); slide(this.leaves, ease(part(u, [.7, 1.15])), 2.2); slide(this.exits, ease(part(z, [124, 114])), 3); slide(this.doors, ease(clamp((q - .14) / .3)), 2.7);
    if (this.skiff.visible = v > .05) this.skiff.position.set(-19.5, 0, DOCK + (reduced.matches ? 3.4 : 15 - time * 1.1 % 30));   // someone sails past the windows
    this.boats.forEach(({g, gate, sign, item}, i) => {   // s counts from the mooring: 0 is moored, 1 waits its turn, 1 to 2 comes out of the side canal, below 0 has left
      const n = this.boats.length, s = (((i - this.pos + 1) % n) + n) % n - 1; g.visible = this.street.visible && s > -.999 && s < 1.999; if (!g.visible) return;
      const a = Math.max(0, s - 1), aboard = Math.abs(s) < .5 ? v : 0, calm = reduced.matches ? 0 : 1 - aboard, moving = this.sail ? Math.abs(Math.sin(Math.PI * this.pos)) : 0;
      g.position.set(-13.2 - 35 * a ** 1.2, Math.sin(time * .9 + i * 2) * .07 * calm, DOCK - Math.min(s, 1) * (s > 0 ? 25 : 34)); g.rotation.set(0, Math.PI / 2 * (1 + ease(clamp(a / .7))), 0); g.children[0].rotation.x = Math.sin(time * .7 + i) * .012 * calm; g.children[0].rotation.z = moving * -.012 * calm;
      gate.position.x = 4.75 * ease(part(aboard, [.15, .7])); sign.rotation.y = reduced.matches ? -.3 : Math.sin(time * .5 + i) * .75; if (aboard) this.twist = follow(this.twist || 0, this.turnTo || 0, dt, 9); item.rotation.y = (reduced.matches ? -.4 : Math.sin(time * .4 + i) * .5) + (aboard ? this.twist : 0);
    });
    if (atBelt || fresh) this.carousel(u, time, dt); (this.bags ??= this.root.querySelector('.cases')).classList.toggle('near', u > HOLD.belt[0] - .1 && u < HOLD.belt[1] + .08);
    // Looking straight ahead, so a panel facing the camera stays a plain rectangle and only needs moving and scaling.
    // It moves with its stand for as long as it shows, and fades with the walk, not on a timer.
    const place = (el, panel, [bx, by, bw, bh, bz], from, near, show) => {
      el.classList.toggle('near', near); const s = t / Math.max(.5, z - bz), s0 = t / (from - bz), mid = this.w / 2 + (bx - x) * s - ox * this.w, o = z - bz > .5 && Math.abs(mid - this.w / 2) < (this.w + bw * s) / 2 ? clamp(show) : 0, was = panel.shown; if (o !== was) panel.style.opacity = panel.shown = o; if (!o && !was && !fresh) return; if (fresh) { panel.style.width = `${bw * s0}px`; panel.style.height = `${bh * s0}px`; }
      panel.style.transform = `translate(${(this.w / 2 + (bx - bw / 2 - x) * s - ox * this.w).toFixed(1)}px,${(this.h / 2 - (by + bh / 2 - y) * s - oy * this.h).toFixed(1)}px) scale(${(s / s0).toFixed(4)})`;
    };
    const from = BOARD + this.reach.board, map = this.metro ??= this.root.querySelector('.metro'), seen = 2 * this.half * c.aspect * this.reach.board; place(map, map, [0, 8.35, Math.min(15.6, seen - .3), 6.4, BOARD], from, z < BELT + 5 && u < HOLD.board[1] + .5, (BELT + 5 - z) / 2.5);
    for (const {i, el, panel, stop, box} of this.hung) place(el, panel, box, stop[1], Math.abs(q - i - 1) < .36 && into < .97, Math.min((q - i - .5) / .22, (i + 1.36 - q) / .2, (1 - into) / .1));
    return true;
  }
  carousel(u, time, dt) {
    const [b0, b1] = HOLD.belt, gap = this.narrow ? 6.9 : 6.3, away = 27 * ((1 - ease(part(u, [b0 - .75, b0]))) - part(u, [b1 - .15, b1 + .75]) ** 2), browse = this.narrow ? gap * (1 - 2 * part(u, [b0 + .15, b1 - .15]) ) : .7 - 1.4 * part(u, [b0 - .3, b1]), x = away + browse, p = this.corner ??= V(0, 0, 0);
    this.belt.position.x = ((x % .8) + .8) % .8; this.cases.forEach((g, i) => g.position.set((i - 1) * gap + x, .76, BELT)); this.claim.scale.setScalar(Math.min(1, 2 * this.half * this.camera.aspect * this.reach.belt / 14.6)); 
    for (const q of this.tags) {
      const on = window.skills.now === q.name, hover = q.el.matches(':hover, :focus-visible'); q.out = follow(q.out, on ? 1 : 0, dt, 5); q.lift = follow(q.lift, hover && !on ? 1 : 0, dt, 10);
      const e = ease(clamp(q.out)), sway = reduced.matches ? 0 : Math.sin(time * 1.3 + q.seed * 1.7) * .018, [sx, sy, turn] = q.slot; q.t.position.set(sx * (1 - e) - q.t.parent.position.x * .45 * e, sy + (2 - sy) * e, .82 + q.lift * .4 + e * 2.6); q.t.rotation.set(0, e * Math.PI, turn * (1 - e) + sway); q.t.scale.setScalar(1 + q.lift * .06 + e * .85);
      const hole = V(-.87, 0, 0).applyEuler(q.t.rotation).multiplyScalar(q.t.scale.x).add(q.t.position), dx = hole.x, dy = hole.y - 4.12; q.string.position.set(dx / 2, 4.12 + dy / 2, .74 + e * 1.2); q.string.rotation.z = Math.atan2(dy, dx) + Math.PI / 2; q.string.scale.y = Math.hypot(dx, dy);
      q.t.updateWorldMatrix(true, false); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b] of [[-1.07, .43], [1.07, .43], [1.07, -.43], [-1.07, -.43]]) { p.set(a, b, 0).applyMatrix4(q.t.matrixWorld).project(this.camera); const X = (p.x + 1) / 2 * this.w, Y = (1 - p.y) / 2 * this.h; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      q.el.style.cssText = `left:${x0.toFixed(1)}px;top:${y0.toFixed(1)}px;width:${(x1 - x0).toFixed(1)}px;height:${(y1 - y0).toFixed(1)}px;z-index:${on ? 2 : 1}`;
    }
  }
}

const make = (sel, C, o) => { const c = document.querySelector(sel); if (!c) return; if (C === Walk) c.closest('.walk').classList.add('open'); try { stages.push(new C(c, o)); } catch { document.querySelector('.walk')?.classList.remove('open'); document.documentElement.classList.add('no-3d'); document.documentElement.classList.remove('night'); } };
// The still images finish landing before the live models take over.
make('.desk canvas', Desk, {fov: 31, shadow: 11, near: '0%', tinted: true});
make('.hobbies', Collage, {models: 'hobbies', shadow: 2.4, near: '60%', rim: 1});
if (document.querySelector('.hero .sticker')) setTimeout(() => make('.hero', Collage, {models: 'props', shadow: 2.4, near: '0%', rim: 1}), reduced.matches ? 0 : 1500);
make('.voyage-stage canvas', Crossing, {fov: 30, shadow: 70, near: '100%'});
make('.walk-stage canvas', Walk, {fov: 50, shadow: 19, near: '100%'});
make('.contact canvas', Bay, {fov: 30, shadow: 62, near: '120%'});
window.land?.(); wake();
// One scene at a time, while nothing else is going on. shortcut: fetches all 3D (about 5 MB) up front unless data saving is on; fetch per section if the models grow again.
if (!navigator.connection?.saveData) addEventListener('load', () => setTimeout(async () => { for (const s of stages.filter(s => s instanceof Crossing || s instanceof Walk || s instanceof Bay)) { await s.warm(); await new Promise(r => setTimeout(r, 120)); } }, 1200));

// Shared with play.js: the light switch, and pictures of the ride.
const redraw = () => stages.forEach(s => { s.dirty = s.stale = true; if (s.ready && s.visible) { if (s.update) { s.update(shared.uTime.value, 0); s.draw(); } else s.frame(shared.uTime.value, 0); } });
const walk = () => stages.find(s => s instanceof Walk && s.ready);
window.scenes = {rideAt, settled: () => stages.every(s => !s.visible || s.ready), visit: (...a) => walk()?.visit(...a), spin(dx) { const s = walk(); if (s) s.turnTo = (s.turnTo || 0) + dx; }, night(on) { stages.forEach(s => s.night(on)); redraw(); }, ink() { stages.forEach(s => s.night(isNight())); redraw(); }, weather(w) { Object.assign(weather, w); shared.uKind.value = weather.kind; shared.uWind.value = weather.wind; redraw(); wake(); }};
