// Real-time engravings. The models come from blender/build.py; every surface is hatched in one ink by how dark it is.
import * as T from './vendor/three.min.js';

const TONE = {paper: 1, light: .9, mid: .62, dark: .3, ink: 0, leaf: .5, field: .93, sand: 1};
const FLAT = {leaf: false, field: false, sand: false};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const shared = {uTime: {value: 0}, uPitch: {value: 5}};

const HATCH = `
uniform float uPitch, uTime;
float stroke(float x, float w, float cov){ float d = abs(fract(x) - .5) * 2.; float aa = w * 2.; return 1. - smoothstep(cov - aa, cov + aa, d); }
// Lines stay glued to the surface; spacing doubles in steps so they keep a constant size on screen.
float hatch(float c, float w, float cov, float pitch){
  float l = log2(max(w, 1e-6) * pitch), b = floor(l), p = exp2(b);
  return mix(stroke(c / p, w / p, cov), stroke(c / (2. * p), w / (2. * p), cov), l - b);
}`;

function engraved(name) {
  const m = new T.MeshLambertMaterial({color: 0xffffff, side: T.DoubleSide, flatShading: FLAT[name] ?? true});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, {uTone: {value: TONE[name] ?? 1}, uLeaf: {value: name === 'leaf' ? 1 : 0}, uGround: {value: name === 'field' || name === 'sand' ? 1 : 0}});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nlayout(location = 1) out highp vec4 gShape;\nvarying vec3 vObj; uniform float uTone, uLeaf, uGround;${HATCH}`)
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
        gl_FragColor = vec4(ink, 1., 0., 1.);
        gShape = vec4(normalize(normal) * .5 + .5, vViewPosition.z);`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  };
  m.customProgramCacheKey = () => name;
  return m;
}
const materials = {};
const material = name => materials[name] ??= engraved(name);

function sea() {
  const mesh = new T.Mesh(new T.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms: shared,
    vertexShader: `out vec3 vP; out float vD; void main(){ vP = position; vec4 v = modelViewMatrix * vec4(position, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `precision highp float; in vec3 vP; in float vD; layout(location = 0) out vec4 o; layout(location = 1) out vec4 g;${HATCH}
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float crests(float z, float p, float w){ float r = floor(z / p), a = vn(vec2(vP.x / p * .075 + uTime * .16 * (h(vec2(r, 3.)) - .5) + r * 7.3, r)); a *= .75 + .5 * vn(vec2(vP.x, vP.z) * .05 + uTime * .05); return stroke(z / p, w / p, clamp((a - .54) * 1.9, -.4, .5)) * step(.54, a); }
      void main(){ float z = vP.z + .12 * sin(vP.x * .7 + uTime * .8); float w = length(vec2(dFdx(vP.z), dFdy(vP.z)));
        float l = log2(max(w, 1e-6) * uPitch * 1.25), b = floor(l), p = exp2(b);
        float c = mix(crests(z, p, w), crests(z, 2. * p, w), l - b);
        o = vec4(1. - c, 1., 0., 1.); g = vec4(.5, 1., .5, vD); }`
  }));
  return mesh;
}

const PRINT = `precision highp float; in vec2 uv_; out vec4 o; uniform sampler2D tInk, tShape; uniform vec2 uSize; uniform float uDpr, uFade; uniform vec4 uWipe; uniform float uOpaque, uRim, uEdge; uniform vec2 uView;
const vec3 PAPER = vec3(247., 232., 207.) / 255., INK = vec3(22., 62., 201.) / 255.;
vec2 at(vec2 d){ return clamp(uv_ + d / uSize, vec2(0.), uView - 1. / uSize); }   // stay inside this picture's part of the buffer
vec4 S(vec2 d){ vec4 s = texture(tShape, at(d)); if (s.w < .001) s.w = 900.; return s; }
void main(){
  vec4 a = texture(tInk, uv_); float r = max(1., uDpr * .75);
  vec4 c = S(vec2(0)), e = S(vec2(r, 0)), w = S(vec2(-r, 0)), n = S(vec2(0, r)), s = S(vec2(0, -r));
  float dz = max(abs(e.w + w.w - 2. * c.w), abs(n.w + s.w - 2. * c.w)) / min(c.w, min(min(e.w, w.w), min(n.w, s.w))) * uEdge;
  float dn = length(e.xyz - w.xyz) + length(n.xyz - s.xyz);
  float edge = max(smoothstep(.012, .035, dz), smoothstep(.35, .8, dn) * .9);
  float far = smoothstep(70., 330., c.w) * uFade;
  float ink = max(a.r, edge) * (1. - .5 * far);
  float cover = clamp(max(a.g, edge * step(.5, uFade)), 0., 1.);
  float inside = 1. - smoothstep(uWipe.z - 1., uWipe.z + 1., length(gl_FragCoord.xy - uWipe.xy));
  float night = mix(uWipe.w, 1. - uWipe.w, inside);
  vec3 body = mix(PAPER, INK, clamp(ink, 0., 1.));
  if (uRim > 0.) {   // die-cut sticker border
    float rim = a.g; for (int i = 0; i < 24; i++) { float t = float(i) * .2618; vec2 d = vec2(cos(t), sin(t)) * uRim; rim = max(rim, max(texture(tInk, at(d)).g, texture(tInk, at(d * .5)).g)); }
    vec3 col = mix(PAPER, body, clamp(a.g, 0., 1.)); o = vec4(col * rim, rim); return; }
  if (uOpaque > .5) o = vec4(mix(mix(PAPER, INK, night), body, clamp(a.g, 0., 1.)), 1.);
  else o = vec4(body * cover, cover);
}`;

class Stage {
  constructor(canvas, {opaque = false, fov = 30, shadow = 60, near = '60%', watch = canvas, rim = 0} = {}) {
    this.canvas = canvas; this.hfov = fov; this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(30, 1, 1, 1200);
    const r = this.renderer = new T.WebGLRenderer({canvas, alpha: !opaque, antialias: false, powerPreference: 'high-performance'});
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.target = new T.WebGLRenderTarget(4, 4, {count: 2, type: T.HalfFloatType, samples: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter});
    this.sun = new T.DirectionalLight(0xffffff, 2.75); this.sun.castShadow = true; this.sunAt = new T.Vector3(-34, 46, 38);
    const c = this.sun.shadow.camera; c.left = c.bottom = -shadow; c.right = c.top = shadow; c.near = 1; c.far = 260; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = shadow * .0016;
    this.scene.add(this.sun, this.sun.target, new T.AmbientLight(0xffffff, .72));
    this.print = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({glslVersion: T.GLSL3, depthTest: false, transparent: false,
      uniforms: {tInk: {value: this.target.textures[0]}, tShape: {value: this.target.textures[1]}, uSize: {value: new T.Vector2()}, uDpr: {value: 1}, uFade: {value: opaque || rim ? 0 : 1}, uWipe: {value: {x: 0, y: 0, z: 0, w: 0}}, uOpaque: {value: opaque ? 1 : 0}, uRim: {value: rim}, uEdge: {value: rim ? 4 : 1}, uView: {value: new T.Vector2(1, 1)}},
      vertexShader: 'out vec2 uv_; uniform vec2 uView; void main(){ uv_ = uv * uView; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PRINT}));
    this.print.frustumCulled = false; this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    new ResizeObserver(() => this.resize()).observe(watch); this.resize();
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (e.isIntersecting && !this.started) { this.started = true; this.load(); } wake(); }, {rootMargin: `${near} 0px`}).observe(watch);
  }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, dpr = Math.min(Math.max(devicePixelRatio, 1.5), 2);
    this.w = w; this.h = h; this.dpr = dpr; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.target.setSize(Math.round(w * dpr), Math.round(h * dpr)); this.print.material.uniforms.uSize.value.set(w * dpr, h * dpr); this.print.material.uniforms.uDpr.value = dpr;
    this.camera.aspect = w / h; this.dirty = true;
  }
  async fetch(name) {
    const {scene} = await new T.GLTFLoader().loadAsync(`models/${name}.glb`);
    scene.traverse(o => { if (o.isMesh) { o.material = material(o.material.name); o.castShadow = o.receiveShadow = true; } });
    return scene;
  }
  look(at, to, zoom = 1) {
    const portrait = clamp(1.5 - this.camera.aspect, 0, 1);
    this.camera.fov = this.hfov * zoom * (1 + portrait * .55); this.camera.position.copy(at); this.camera.lookAt(to); this.camera.updateProjectionMatrix();
    this.sun.target.position.copy(to); this.sun.position.copy(to).add(this.sunAt);
  }
  frame(time, dt) {
    if (!this.ready || !this.visible) return;
    if (!this.update(time, dt) && !this.dirty) return;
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
class Crossing extends Stage {
  async load() {
    const world = await this.fetch('crossing'); this.scene.add(world, sea());
    this.rotors = [...Array(8).keys()].map(i => world.getObjectByName(`rotor_${i}`));
    const cab = world.getObjectByName('cab'), coach = world.getObjectByName('coach'), car = world.getObjectByName('car');
    [cab, coach, car].forEach(o => o.removeFromParent()); const tail = cab.clone();
    this.train = [cab, coach, coach.clone(), tail]; this.cars = [0, 1, 2, 3, 4].map(() => car.clone()); this.scene.add(...this.train, ...this.cars);
    this.p = this.goal(); this.ready = true; wake();
  }
  goal() {
    const r = this.canvas.closest('.voyage').getBoundingClientRect();
    const p = clamp(-(r.top) / (r.height - innerHeight));
    return reduced.matches ? [0, .47, .82].reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a) : p;
  }
  update(time, dt) {
    const p = this.p = follow(this.p, this.goal(), dt, 6);
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    let i = SHOTS.findIndex(s => s[0] >= p); i = Math.max(1, i); const a = SHOTS[i - 1], b = SHOTS[i], t = ease(clamp((p - a[0]) / (b[0] - a[0]))), l = (p - a[0]) / (b[0] - a[0]);
    const wide = this.camera.aspect < 1 ? 1 : 0;
    const at = a[1].clone().lerp(b[1], t).add(V(drift.x * 5, -drift.y * 2.5, wide * 8)), to = a[2].clone().lerp(b[2], t).add(V(0, wide * 9, 0));
    this.look(at, to);
    const nose = a[3] + (b[3] - a[3]) * l;
    this.train.forEach((c, k) => { const x = nose - 4.7 - k * 9.75, s = (railHeight(x + 1) - railHeight(x - 1)) / 2; c.position.set(x, railHeight(x) + .06, 0); c.rotation.set(0, k === 3 ? Math.PI : 0, (k === 3 ? -1 : 1) * Math.atan(s)); });
    this.cars.forEach((c, k) => { const dir = k % 2 ? 1 : -1, x = 14 + ((dir * time * (2.6 + k * .2) + k * 27) % 132 + 132) % 132; c.position.set(x, railHeight(x) + 3.12, dir * .95); c.rotation.set(0, dir > 0 ? 0 : Math.PI, dir * Math.atan((railHeight(x + 1) - railHeight(x - 1)) / 2)); });
    this.rotors.forEach((o, k) => { o.rotation.z = -time * (.7 + k * .03) + k; });
    if (Math.abs((this.told ?? -1) - p) > .0005) { this.told = p; this.canvas.closest('.voyage').style.setProperty('--p', p.toFixed(4)); }
    return true;
  }
}

// ─── One turning object per project ───
class Projects extends Stage {
  async load() {
    const s = await this.fetch('objects'); this.items = ['nilsson', 'pineapple', 'aurora', 'tracker'].map(n => { const g = new T.Group(), o = s.getObjectByName(n); g.add(o); g.o = o; this.scene.add(g); return g; });
    this.plate = new T.Mesh(new T.CircleGeometry(3.9, 72).rotateX(-Math.PI / 2), material('paper')); this.plate.receiveShadow = true; this.plate.position.y = -.17; this.scene.add(this.plate);
    this.p = this.goal(); this.turn = 0; this.ready = true; wake();
  }
  goal() { const r = this.canvas.closest('.work').getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) * 4; }
  update(time, dt) {
    const p = this.p = follow(this.p, this.goal(), dt, 7), n = Math.min(3, Math.floor(p)), f = p - n, small = this.w < 800;
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.look(V(0, 4.6, 17.5), V(0, 2.35, 0), small ? 1.22 : 1); this.sunAt.set(-9, 14, 9);
    const sx = small ? 0 : this.w * .235, sy = small ? this.h * .155 : 0; this.camera.setViewOffset(this.w, this.h, -sx, sy, this.w, this.h);
    // Hand-over happens in the last fifth of each project's scroll.
    const out = n < 3 ? clamp((f - .8) / .2) : 0;
    this.items.forEach((g, i) => {
      const leaving = i === n ? ease(out) : 0, arriving = i === n + 1 ? ease(out) : 0; g.visible = i === n ? leaving < .5 : i === n + 1 && arriving >= .5;
      const k = i === n ? 1 - leaving * 2 : arriving * 2 - 1, s = reduced.matches ? 1 : Math.max(.001, k); const S = s * (i === 1 ? .84 : 1); g.scale.set(S, S, S); g.position.y = (1 - s) * 1.4;
      g.rotation.y = reduced.matches ? -.35 : -.45 + (p - i - .4) * .95 + (1 - s) * (i === n ? 2.4 : -2.4) + drift.x * 1.1 + Math.sin(time * .5) * .05;
    });
    // The page flips between paper and ink through a circle that opens from the object.
    const R = Math.hypot(this.w, this.h) * 1.1 * this.dpr, u = this.print.material.uniforms.uWipe.value;
    u.x = (this.w / 2 + sx) * this.dpr; u.y = (this.h * .5 + sy) * this.dpr; u.w = n % 2 ? 0 : 1; u.z = ease(clamp((out - .35) / .65)) * R;
    return true;
  }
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
    this.track = new T.CatmullRomCurve3([...Array(70).keys()].map(i => bayRail(-24 + i * 1.3))); this.len = this.track.getLength(); this.p = this.goal(); this.ready = true; wake();
  }
  goal() { const r = this.canvas.closest('.contact').getBoundingClientRect(); return clamp(1 - (r.bottom - innerHeight) / r.height); }
  update(time, dt) {
    const p = this.p = follow(this.p, this.goal(), dt, 5), e = 1 - ease(p); drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.look(V(1 + drift.x * 3, 10.5 + e * 8 - drift.y * 2, 33 + e * 8), V(3 + drift.x, 11.5 - e * 3, -14));
    const head = reduced.matches ? .5 * this.len : (time * 3.2 + 40) % (this.len + 60);
    this.train.forEach((c, k) => { const d = (head - k * 9.75) / this.len; c.visible = d > .01 && d < .99; if (!c.visible) return; const a = this.track.getPointAt(d), t = this.track.getTangentAt(d); c.position.copy(a); c.rotation.y = Math.atan2(-t.z, t.x); });
    this.boats.forEach((b, i) => { b.position.y = Math.sin(time * .9 + i * 2) * .08; b.rotation.z = Math.sin(time * .7 + i) * .04; });
    return true;
  }
}

// ─── The collage: every sticker but the portrait is a model that turns to face the cursor ───
const POSES = {camera: [.45, .32], film: [.5, .15], laptop: [-.5, .45], padel: [.12, .08], sketchbook: [.2, .9], copenhagen: [-.3, .16], mountains: [0, .24]};
class Collage extends Stage {
  constructor(hero, o) { super(document.createElement('canvas'), {...o, watch: hero}); this.sunAt.set(-3, 4.4, 5); }
  resize() { this.stale = true; }
  async load() {
    const props = await this.fetch('props');
    this.stickers = Object.entries(POSES).map(([name, [yaw, pitch]]) => {
      const el = document.querySelector(`.sticker.${name}`), model = props.getObjectByName(name), pts = []; model.position.set(0, 0, 0);
      model.traverse(m => { if (m.isMesh) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 5) pts.push(new T.Vector3().fromBufferAttribute(p, i)); } });
      const pivot = new T.Group(); pivot.add(model); pivot.visible = false; this.scene.add(pivot);
      const out = document.createElement('canvas'); out.setAttribute('aria-hidden', 'true'); out.className = 'live';
      return {el, pivot, pts, yaw, pitch, out, ctx: out.getContext('2d'), ry: 0, rx: 0, spin: 0, dx: 0};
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
    if (!this.ready || !this.visible || scrollY > innerHeight * 1.2) return;
    if (this.stale) this.fit();
    for (const s of this.stickers) {
      const r = s.el.getBoundingClientRect(), dragging = s.el.classList.contains('dragging'), x = parseFloat(s.el.style.getPropertyValue('--dx')) || 0;
      s.spin = reduced.matches ? 0 : clamp((s.spin + (dragging ? (x - s.dx) * .006 : 0)) * Math.exp(-dt * 3.2), -1, 1); s.dx = x;
      const look = this.awake && !reduced.matches, ty = look ? clamp(((pointer.x + .5) * innerWidth - r.left - r.width / 2) / innerWidth * .75, -.3, .3) : 0, tx = look ? clamp(((pointer.y + .5) * innerHeight - r.top - r.height / 2) / innerHeight * .4, -.16, .16) : 0;
      s.ry = follow(s.ry, ty + s.spin, dt, 6); s.rx = follow(s.rx, tx, dt, 6);
      if (s.drawn && Math.abs(s.drawn[0] - s.ry) + Math.abs(s.drawn[1] - s.rx) < .0015) continue;
      s.drawn = [s.ry, s.rx]; this.ink(s);
    }
  }
  ink(s) {
    const {w, h, B} = {...s, B: this.B}, r = this.renderer, t = this.target;
    s.pivot.visible = true; s.pivot.rotation.set(s.pitch + s.rx, -s.yaw + s.ry, 0); s.pivot.scale.setScalar(s.scale); s.pivot.position.set(-s.cx * s.scale, -s.cy * s.scale, 0);
    this.camera.aspect = w / h; this.camera.fov = 14.25; this.camera.position.set(0, 0, 8); this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.sunAt);
    shared.uPitch.value = (innerWidth < 700 ? 3 : 4) * this.dpr; this.print.material.uniforms.uView.value.set(w / B, h / B);
    t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = true; r.setRenderTarget(t); r.clear(); r.render(this.scene, this.camera);
    r.setRenderTarget(null); r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); r.clear(); r.render(this.print, this.flat);
    s.ctx.clearRect(0, 0, w, h); s.ctx.drawImage(this.canvas, 0, B - h, w, h, 0, 0, w, h); s.pivot.visible = false;
    if (!s.out.parentNode) { s.el.append(s.out); s.el.classList.add('is-live'); }
  }
}

const make = (sel, C, o) => { const c = document.querySelector(sel); if (!c) return; try { stages.push(new C(c, o)); } catch { document.documentElement.classList.add('no-3d'); } };
// The still images finish landing before the live models take over.
setTimeout(() => make('.hero', Collage, {shadow: 2.4, near: '0%', rim: 1}), reduced.matches ? 0 : 1500);
make('.voyage-stage canvas', Crossing, {fov: 30, shadow: 70, near: '100%'});
make('.work-stage canvas', Projects, {opaque: true, fov: 30, shadow: 7, near: '120%'});
make('.contact canvas', Bay, {fov: 30, shadow: 62, near: '120%'});
wake();
