// Real-time engravings. The models come from blender/build.py; every surface is hatched in one ink by how dark it is.
import * as T from './vendor/three.min.js';

const TONE = {paper: 1, light: .9, mid: .62, dark: .3, ink: 0, leaf: .5, field: .93, sand: 1, window: 0, glow: 0, bulb: 1};
const LIT = {window: .5, '465a6e': .5, glow: 1, bulb: 1, ffe296: 1};   // lights up at night; .5 means only some do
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

function engraved(name, soak = {value: new T.Vector3()}) {
  const [tone, hex] = name.split('-');   // the collage also carries each part's real colour
  const m = new T.MeshLambertMaterial({color: 0xffffff, side: T.DoubleSide, flatShading: FLAT[tone] ?? true});
  m.name = name;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, {uSoak: soak, uLit: {value: LIT[tone] || LIT[hex] || 0}, uTone: {value: TONE[tone] ?? 1}, uLeaf: {value: tone === 'leaf' ? 1 : 0}, uTint: {value: new T.Vector3(...(hex || 'ffffff').match(/../g).map(v => parseInt(v, 16) / 255))}});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nlayout(location = 1) out highp vec4 gShape;${hex ? '\nlayout(location = 2) out highp vec4 gTint;' : ''}\nvarying vec3 vObj; uniform float uTone, uLeaf, uLit; uniform vec3 uTint, uSoak;${HATCH}`)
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
        gShape = vec4(normalize(normal) * .5 + .5, vViewPosition.z);${hex ? 'gTint = vec4(uTint * (.62 + .5 * light), uSoak.z > 0. ? 1. - smoothstep(uSoak.z * .85, uSoak.z, length(gl_FragCoord.xy - uSoak.xy)) : 0.);' : ''}`)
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

const PRINT = `precision highp float; in vec2 uv_; out vec4 o; uniform sampler2D tInk, tShape, tTint; uniform vec3 uBloom; uniform vec2 uSize; uniform float uDpr, uFade; uniform vec4 uWipe; uniform float uOpaque, uRim, uEdge, uTinted; uniform vec2 uView;
uniform vec3 uPaper, uInk, uLamp; uniform float uNight; uniform vec4 uBeam;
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
  float far = smoothstep(70., 330., c.w) * uFade;
  float ink = max(a.r, edge) * (1. - .5 * far);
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
  constructor(canvas, {opaque = false, fov = 30, shadow = 60, near = '60%', watch = canvas, rim = 0, tinted = rim > 0} = {}) {
    this.canvas = canvas; this.hfov = fov; this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(30, 1, 1, 1200);
    const r = this.renderer = new T.WebGLRenderer({canvas, alpha: !opaque, antialias: false, powerPreference: 'high-performance'});
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.target = new T.WebGLRenderTarget(4, 4, {count: tinted ? 3 : 2, type: T.HalfFloatType, samples: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter});
    this.sun = new T.DirectionalLight(0xffffff, 2.75); this.sun.castShadow = true; this.sunAt = new T.Vector3(-34, 46, 38);
    const c = this.sun.shadow.camera; c.left = c.bottom = -shadow; c.right = c.top = shadow; c.near = 1; c.far = 260; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = shadow * .0016;
    this.scene.add(this.sun, this.sun.target, new T.AmbientLight(0xffffff, .72));
    this.print = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({glslVersion: T.GLSL3, depthTest: false, transparent: false,
      uniforms: {tInk: {value: this.target.textures[0]}, tShape: {value: this.target.textures[1]}, tTint: {value: this.target.textures[2] ?? null}, uBloom: {value: new T.Vector3()}, uSize: {value: new T.Vector2()}, uDpr: {value: 1}, uFade: {value: opaque || rim ? 0 : 1}, uWipe: {value: {x: 0, y: 0, z: 0, w: 0}}, uOpaque: {value: opaque ? 1 : 0}, uTinted: {value: tinted && !rim ? 1 : 0}, uRim: {value: rim}, uEdge: {value: rim ? 4 : 1}, uView: {value: new T.Vector2(1, 1)}, uPaper: {value: new T.Vector3()}, uInk: {value: new T.Vector3()}, uLamp: {value: new T.Vector3()}, uNight: {value: 0}, uBeam: {value: {x: 0, y: 0, z: 0, w: 0}}},
      vertexShader: 'out vec2 uv_; uniform vec2 uView; void main(){ uv_ = uv * uView; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PRINT}));
    this.night(isNight()); this.print.frustumCulled = false; this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    new ResizeObserver(() => this.resize()).observe(watch); this.resize();
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (e.isIntersecting && !this.started) { this.started = true; this.load(); } wake(); }, {rootMargin: `${near} 0px`}).observe(watch);
  }
  night(on, moon = [150, 170, 242]) {
    const u = this.print.material.uniforms, set = (k, c) => u[k].value.set(...c.map(v => v / 255));
    set('uPaper', on ? moon : [247, 232, 207]); set('uInk', on ? [10, 21, 80] : [22, 62, 201]); u.uNight.value = on ? 1 : 0; this.dirty = true;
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
    this.draw();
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
  draw() { super.draw(); if (this.pose == null) window.scenes?.onRide?.(this.canvas, this.p); }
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
    const p = clamp((-r.top - innerHeight * .35) / (r.height - innerHeight * 1.35));   // hold still while the hero dissolves
    return reduced.matches ? [0, .47, .82].reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a) : p;
  }
  update(time, dt) {
    const p = this.p = this.pose ?? follow(this.p, this.goal(), dt, 6);
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    let i = SHOTS.findIndex(s => s[0] >= p); i = Math.max(1, i); const a = SHOTS[i - 1], b = SHOTS[i], t = ease(clamp((p - a[0]) / (b[0] - a[0]))), l = (p - a[0]) / (b[0] - a[0]);
    const wide = this.camera.aspect < 1 ? 1 : 0;
    const at = a[1].clone().lerp(b[1], t).add(V(drift.x * 5, -drift.y * 2.5, wide * 8)), to = a[2].clone().lerp(b[2], t).add(V(0, wide * 9, 0));
    this.look(at, to);
    const nose = a[3] + (b[3] - a[3]) * l;
    this.train.forEach((c, k) => { const x = nose - 4.7 - k * 9.75, s = (railHeight(x + 1) - railHeight(x - 1)) / 2; c.position.set(x, railHeight(x) + .06, 0); c.rotation.set(0, k === 3 ? Math.PI : 0, (k === 3 ? -1 : 1) * Math.atan(s)); });
    this.cars.forEach((c, k) => { const dir = k % 2 ? 1 : -1, x = 14 + ((dir * time * (2.6 + k * .2) + k * 27) % 132 + 132) % 132; c.position.set(x, railHeight(x) + 3.12, dir * .95); c.rotation.set(0, dir > 0 ? 0 : Math.PI, dir * Math.atan((railHeight(x + 1) - railHeight(x - 1)) / 2)); });
    this.rotors.forEach((o, k) => { o.rotation.z = -time * (.7 + k * .03) + k; });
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

// ─── One turning object per project ───
// Each stop: the train pulls in, the project steps out, waits while you read, boards again, and the train leaves through the tunnel.
const STEP = {in: [-.1, .05], out: [.04, .17], back: [.63, .75], leave: [.78, .9]}, RUN = 42, CAR = 2.2;
const part = (f, [a, b]) => clamp((f - a) / (b - a));
class Projects extends Stage {
  async load() {
    const [s, st] = await Promise.all([this.fetch('objects'), this.fetch('station')]); this.items = ['nilsson', 'pineapple', 'aurora', 'tracker'].map(n => { const g = new T.Group(), o = s.getObjectByName(n); g.add(o); g.o = o; this.scene.add(g); return g; });
    this.scene.add(st.getObjectByName('platform'), st.getObjectByName('tunnel')); this.renderer.localClippingEnabled = true;
    const mouth = [new T.Plane(V(1, 0, 0), 4)], own = {}, get = n => st.getObjectByName(n), coach = get('coach'), front = get('cab'), rear = front.clone(); this.leaves = [get('leaf_l'), get('leaf_r')];
    this.train = new T.Group(); this.train.scale.setScalar(CAR); front.position.set(-9.9, 0, 0); front.rotation.y = Math.PI; rear.position.set(9.9, 0, 0); this.train.add(front, coach, rear, ...this.leaves); this.scene.add(this.train);
    this.train.traverse(o => { if (o.isMesh) { o.material = own[o.material.name] ??= Object.assign(engraved(o.material.name), {clippingPlanes: mouth}); } });
    this.p = this.goal(); this.ready = true; wake();
  }
  goal() { const r = this.canvas.closest('.work').getBoundingClientRect(); return r.top > 0 ? -r.top / innerHeight * .2 : clamp(-r.top / (r.height - innerHeight)) * 4; }
  update(time, dt) {
    const p = this.p = follow(this.p, this.goal(), dt, 7), n = clamp(Math.floor(p), 0, 3), f = p - n, small = this.w < 800, still = reduced.matches;
    drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.look(V(0, 4.6, 17.5), V(0, 2.2, 0), small ? 1.3 : 1.12); this.sunAt.set(-9, 14, 11);
    const sx = small ? 0 : this.w * .235, sy = small ? this.h * .185 : 0; this.camera.setViewOffset(this.w, this.h, -sx, sy, this.w, this.h);
    const next = n < 3 && f > (STEP.leave[1] + .9) / 2, g = next ? f - 1 : f, last = n === 3, come = 1 - (1 - part(g, STEP.in)) ** 2, gone = last || next ? 0 : part(f, STEP.leave) ** 2;
    const x = still ? 0 : (1 - come) * RUN - gone * RUN, off = still ? 1 : last ? part(g, STEP.out) : Math.min(part(g, STEP.out), 1 - part(g, STEP.back)), open = still ? 0 : Math.min(1, off < 1 && off > 0 ? 1 : 0);
    this.open = follow(this.open ?? 0, open, dt, 12); this.leaves.forEach((o, i) => { o.position.x = (i ? 1 : -1) * this.open * .4; }); this.train.position.set(x, -1.27 + (x && !still ? Math.sin(time * 19) * .012 : 0), -3.5);
    this.items.forEach((o, i) => {
      const here = i === (next ? n + 1 : n), k = here ? ease(off) : 0; o.visible = here && k > .004; if (!o.visible) return;
      const s = (.2 + .8 * k) * (i === 1 ? .84 : 1); o.scale.setScalar(s); o.position.set(0, 0, -1.7 * (1 - k)); o.rotation.y = still ? -.35 : (-.45 + (g - .4) * .95 + drift.x * 1.1 + Math.sin(time * .5) * .05) * k;
    });
    // The page flips between paper and ink through a circle that opens from the platform.
    const R = Math.hypot(this.w, this.h) * 1.1 * this.dpr, u = this.print.material.uniforms.uWipe.value;
    u.x = (this.w / 2 + sx) * this.dpr; u.y = (this.h * .5 + sy) * this.dpr; u.w = n % 2 ? 0 : 1; u.z = n < 3 ? ease(part(f, [.83, .97])) * R : 0;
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
    this.lantern = V(27, 11, -46);
    this.track = new T.CatmullRomCurve3([...Array(70).keys()].map(i => bayRail(-24 + i * 1.3))); this.len = this.track.getLength(); this.p = this.goal(); this.ready = true; wake();
  }
  goal() { const r = this.canvas.closest('.contact').getBoundingClientRect(); return clamp(1 - (r.bottom - innerHeight) / r.height); }
  update(time, dt) {
    const p = this.p = follow(this.p, this.goal(), dt, 5), e = 1 - ease(p); drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.look(V(1 + drift.x * 3, 10.5 + e * 8 - drift.y * 2, 33 + e * 8), V(3 + drift.x, 11.5 - e * 3, -14));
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
  sketchbook: [V(4.1, 0, 1.4),  V(1.3, 0, 3.6),  -.2,  .8,   V(0, 3.4, 1.2)],
  flaps:      [V(5.25, 0, -1.8), V(1.5, 0, .9),   -.26, .82,  V(-.7, .2, 2.4)],
  padel:      [V(1.4, 0, 2.55), V(-1.6, 0, 3.05), .12, .44, V(0, 2.6, .9)],
  letter:     [V(-1.4, 0, 2.7), V(-1.4, 0, 4.75), .16,  .78,  V(0, 2.6, .9)],
};
// The framed picture: a two-ink print so the face still reads when small, with the photograph itself underneath.
function picture(soak, photo, w, h) {
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({glslVersion: T.GLSL3, uniforms: {...shared, uSoak: soak, tPhoto: {value: photo}},
    vertexShader: 'out vec2 vU; out vec3 vN; out float vD; void main(){ vU = uv; vN = normalMatrix * normal; vec4 v = modelViewMatrix * vec4(position, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `precision highp float; in vec2 vU; in vec3 vN; in float vD; uniform sampler2D tPhoto; uniform vec3 uSoak; layout(location = 0) out vec4 o; layout(location = 1) out vec4 g; layout(location = 2) out vec4 t;${HATCH}
      void main(){ vec3 c = texture(tPhoto, vU).rgb; float dark = 1. - smoothstep(.03, .86, dot(c, vec3(.3, .59, .11))), y = vU.y * 1.25 + vU.x * .12, w = length(vec2(dFdx(y), dFdy(y)));
        o = vec4(mix(hatch(y, w, dark * 1.1, uPitch * .5), dark, .8), 1., 0., 1.); g = vec4(normalize(vN) * .5 + .5, vD); t = vec4(c, uSoak.z > 0. ? 1. - smoothstep(uSoak.z * .85, uSoak.z, length(gl_FragCoord.xy - uSoak.xy)) : 0.); }`}));
}
// What is on the laptop: the four projects, read from the page, each with a sketch of its screen.
function slides() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = 1024, H = c.height = 640, map = new T.CanvasTexture(c), CREAM = '#f7e8cf', NAVY = '#0b1238';
  const box = (x, y, w, h, fill, r = 12) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const art = [
    a => { box(690, 130, 220, 420, CREAM, 30); box(706, 160, 188, 160, a); box(706, 340, 188, 26, NAVY, 6); box(706, 380, 130, 18, '#8a94c4', 6); box(706, 480, 188, 46, a, 23); },
    a => { for (let i = 0; i < 20; i++) box(630 + i % 5 * 68, 190 + (i / 5 | 0) * 84, 58, 72, [3, 9, 12, 16].includes(i) ? a : i % 4 === 1 ? '#8a94c4' : CREAM, 8); },
    a => { for (let i = 0; i < 3; i++) { box(630, 160 + i * 132, 340, 112, CREAM); box(642, 172 + i * 132, 112, 88, i === 1 ? a : '#8a94c4', 8); box(772, 180 + i * 132, 150, 18, NAVY, 6); box(772, 228 + i * 132, 84, 30, a, 15); } },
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
    this.screen.tick(time);
    // Picking an object leans into it; scrolling flies over the desk and out of the window.
    const centre = target ? target.g.position.clone() : V(this.town.position.x, 3.1 + tall, -8.2), end = target ? centre.clone().add(target.from) : V(centre.x, centre.y + .2, -4.4); if (target) centre.y += (target.b.max.y + target.b.min.y) / 2, end.y = centre.y + target.from.y;
    const at = V(drift.x * 1.6, 6 + tall * 3.4 - drift.y * .8, 15.5 + tall * 1.4).lerp(end, k), to = V(0, 1.75 + tall * .5, 0).lerp(centre, Math.min(1, k * 1.5));
    this.camera.fov = 31 + tall * 11; this.camera.position.copy(at); this.camera.lookAt(to); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(); this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.sunAt);
    const corner = V(0, 0, 0), px = (pointer.x + .5) * innerWidth, py = (pointer.y + .5) * innerHeight, top = this.hero.getBoundingClientRect().top;
    for (const t of this.things) {
      // They land on the desk one after another, blush once, then wait to be picked.
      const age = time - this.born - .25 - t.i * .13, land = reduced.matches ? 1 : clamp(age / .55), drop = (1 - land) ** 2 * 5 + (land < 1 || reduced.matches ? 0 : Math.max(0, Math.sin((age - .55) * 9)) * .16 * Math.exp(-(age - .55) * 5));
      const held = into === t.name || !into && t.el.matches(':hover, :focus-visible'), hello = !reduced.matches && age > .7 && age < 1.5;
      t.lift = follow(t.lift, held && !into ? 1 : 0, dt, 9); t.glow = follow(t.glow, held || hello ? 1 : 0, dt, held ? 5 : 4); if (t.glow < .004) t.glow = 0;
      t.g.visible = land > 0; t.g.position.lerpVectors(t.wide, t.tall, tall); t.g.position.y = drop + t.lift * .28; t.g.rotation.y = t.turn * (1 - tall * .3) + t.lift * drift.x * .5;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; t.g.updateMatrixWorld();
      if (land > 0) for (let c = 0; c < 8; c++) { corner.set(c & 1 ? t.b.max.x : t.b.min.x, (c & 2 ? t.b.max.y : t.b.min.y), c & 4 ? t.b.max.z : t.b.min.z).applyMatrix4(t.g.matrixWorld).project(this.camera); const x = (corner.x + 1) / 2 * this.w, y = (1 - corner.y) / 2 * this.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      x0 = Math.max(0, x0); x1 = Math.min(this.w, x1); const spot = [x0, y0, x1 - x0, y1 - y0].map(v => Math.round(v)), key = spot.join(); if (land === 1 && key !== t.key && !into) { t.key = key; ['--x', '--y', '--w', '--h'].forEach((n, j) => t.el.style.setProperty(n, spot[j] + 'px')); }
      const grow = Math.hypot(x1 - x0, y1 - y0) * 1.15, hover = t.el.matches(':hover'); if (t.glow < .02) t.from2d = held && hover ? [px, py - top] : [(x0 + x1) / 2, (y0 + y1) / 2];
      t.soak.value.set(t.from2d[0] * this.dpr, (this.h - t.from2d[1]) * this.dpr, into === t.name ? 1e5 : t.glow * grow * this.dpr);
    }
    if (time - this.born > 1.4 || reduced.matches) this.hero.classList.add('is-live');
    return true;
  }
}

// ─── Three suitcases, one tag per skill ───
function label(lines, big) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 896; c.height = 384; g.fillStyle = '#fff'; g.fillRect(0, 0, 896, 384); g.fillStyle = '#0b1238'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = big ? 170 : lines.length > 2 ? 104 : 118; const font = () => { g.font = `600 ${size}px "Familjen Grotesk", sans-serif`; g.letterSpacing = `${-size * .035}px`; }; font(); while (lines.some(l => g.measureText(l).width > 850)) { size -= 4; font(); }
  lines.forEach((l, i) => g.fillText(l, 448, 200 + (i - (lines.length - 1) / 2) * size * 1.08)); return new T.CanvasTexture(c);
}
const SLOTS = [[-1.16, 2.86, .06], [1.2, 2.7, -.05], [-1.2, 1.78, -.04], [1.14, 1.64, .05], [-.05, .66, -.03]];
class Cases extends Stage {
  async load() {
    const [s] = await Promise.all([this.fetch('cases'), document.fonts.ready]); this.sunAt.set(-7, 9, 13); this.camera.near = 1; const cord = material('ink-2a2320'), box = o => new T.Box3().setFromObject(o);
    this.shelf = new T.Mesh(new T.PlaneGeometry(1, 1), material('mid-a8926a')); this.tags = [];
    this.cases = window.skills.cases.map((names, i) => {
      const g = new T.Group(), o = s.getObjectByName(`case${i}`); o.position.set(0, 0, 0); o.position.y = -box(o).min.y; g.add(o); const shelf = this.shelf.clone(); shelf.scale.set(40, .3, 1); shelf.position.set(0, -.15, .75); g.add(shelf); this.scene.add(g); g.rotation.y = (i - 1) * -.1;
      names.forEach((name, k) => {
        const soak = {value: new T.Vector3()}, t = new T.Group(), m = s.getObjectByName('tag').clone(), used = window.skills.used[name]; m.position.set(0, 0, 0); m.traverse(x => { if (x.isMesh) x.material = engraved(x.material.name, soak); });
        const front = picture(soak, label([name], true), 1.72, .737), back = picture(soak, label(used || ['Not in a project', 'on this page']), 1.72, .737); front.position.set(.14, 0, .045); back.position.set(.14, 0, -.045); back.rotation.y = Math.PI; t.add(m, front, back); g.add(t);
        const string = new T.Mesh(new T.PlaneGeometry(.045, 1), cord); g.add(string); const el = document.createElement('button'); el.type = 'button'; el.className = 'tag'; el.dataset.pick = name; el.setAttribute('aria-label', name); el.setAttribute('aria-pressed', window.skills.now === name); el.addEventListener('click', () => window.skills.pick(name)); this.canvas.parentElement.append(el);
        this.tags.push({name, t, string, soak, el, slot: SLOTS[k], out: 0, lift: 0, seed: i * 5 + k});
      });
      return g;
    });
    this.ready = true; wake();
  }
  update(time, dt) {
    const tall = this.w < 800; drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    this.cases.forEach((g, i) => g.position.set(tall ? 0 : (i - 1) * 6.3, tall ? (1 - i) * 5.6 : 0, 0));
    const W = tall ? 6.1 : 19.4, H = tall ? 17 : 5.6, k = Math.tan(Math.PI / 18), d = Math.max(H / 2 / k, W / 2 / k / this.camera.aspect), mid = 2.05;
    this.camera.fov = 20; this.camera.position.set(drift.x * 2.4, mid + 1.2 - drift.y * 1.2, d); this.camera.lookAt(0, mid, 0); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(); this.sun.target.position.set(0, mid, 0); this.sun.position.copy(this.sunAt).add(this.sun.target.position);
    const p = V(0, 0, 0);
    for (const q of this.tags) {
      const on = window.skills.now === q.name, hover = q.el.matches(':hover, :focus-visible'); q.out = follow(q.out, on ? 1 : 0, dt, 5); q.lift = follow(q.lift, hover && !on ? 1 : 0, dt, 10);
      const e = ease(clamp(q.out)), sway = reduced.matches ? 0 : Math.sin(time * 1.3 + q.seed * 1.7) * .018, [x, y, turn] = q.slot; q.t.position.set(x * (1 - e), y + (2 - y) * e, .82 + q.lift * .4 + e * 2.6); q.t.rotation.set(0, e * Math.PI, turn * (1 - e) + sway); q.t.scale.setScalar(1 + q.lift * .06 + e * .85);
      const hole = V(-.87, 0, 0).applyEuler(q.t.rotation).multiplyScalar(q.t.scale.x).add(q.t.position), dx = hole.x, dy = hole.y - 4.12; q.string.position.set(dx / 2, 4.12 + dy / 2, .74 + e * 1.2); q.string.rotation.z = Math.atan2(dy, dx) + Math.PI / 2; q.string.scale.y = Math.hypot(dx, dy);
      q.t.updateWorldMatrix(true, false); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b] of [[-1.07, .43], [1.07, .43], [1.07, -.43], [-1.07, -.43]]) { p.set(a, b, 0).applyMatrix4(q.t.matrixWorld).project(this.camera); const X = (p.x + 1) / 2 * this.w, Y = (1 - p.y) / 2 * this.h; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      q.el.style.cssText = `left:${x0.toFixed(1)}px;top:${y0.toFixed(1)}px;width:${(x1 - x0).toFixed(1)}px;height:${(y1 - y0).toFixed(1)}px;z-index:${on ? 2 : 1}`;
    }
    return true;
  }
}

// ─── The corner shop: scrolling walks in through the door and stops at each stand, where the page's own panel takes over its screen ───
const BAYS = {   // where to stand (x, z, how far to stay to one side on wide screens), the sign and the panel: x, y, width, height, z
  'c-photo': {stop: [-3.5, 4, 1.7], sign: [-3.5, 6.69, 4.86, 1.28, -4.76], panel: [-3.5, 4.17, 5.7, 3.44, -5.82]}, 'c-sketch': {stop: [4, -5, -1.7], sign: [4, 6.69, 4.86, 1.28, -13.76], panel: [4, 3.98, 5.65, 3.9, -14.81]},
  'c-padel': {stop: [-4, -12.6, 1.7], sign: [-4, 6.7, 4.9, 1.06, -21.68], panel: [-4, 3.86, 4.7, 4.2, -21.93]}, 'c-film': {stop: [2, -23, -1.4], sign: [2, 6.69, 4.86, 1.28, -31.76], panel: [2, 4.22, 5.9, 3.32, -32.64]}};
function lettering(name, line, dark) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1216; c.height = dark ? 272 : 320; g.fillStyle = dark ? '#000' : '#fff'; g.fillRect(0, 0, 1216, 320); g.fillStyle = dark ? '#fff' : '#000'; g.textAlign = 'center';
  g.font = `600 ${dark ? 250 : 178}px "Familjen Grotesk", sans-serif`; g.letterSpacing = dark ? '-10px' : '-8px'; g.fillText(name, 608, dark ? 212 : 178); if (line) { g.font = '500 56px "Familjen Grotesk", sans-serif'; g.letterSpacing = '0px'; g.fillText(line, 608, 268); }
  const map = new T.CanvasTexture(c); map.anisotropy = 8; return map;
}
class Store extends Stage {
  async load() {
    const [s] = await Promise.all([this.fetch('store'), document.fonts.ready]); s.getObjectByName('shell').traverse(o => { o.castShadow = false; }); this.scene.add(s); this.camera.near = .3; this.sunAt.set(-7, 15, 13); this.doors = [s.getObjectByName('door_l'), s.getObjectByName('door_r')];
    const hang = ([x, y, w, h, z], map) => { const m = picture({value: new T.Vector3()}, map, w, h); m.position.set(x, y, z + .02); this.scene.add(m); }, root = this.root = this.canvas.closest('.hobbies');
    hang([0, 7.12, 9.4, 2.1, 8.72], lettering(root.querySelector('h2').textContent.trim(), '', true));
    this.hung = Object.entries(BAYS).map(([name, bay], i) => { const el = root.querySelector(`.${name}`); hang(bay.sign, lettering(el.querySelector('h3').textContent, el.querySelector('.sign p').textContent)); return {i, el, panel: el.querySelector('.panel'), stop: bay.stop, box: bay.panel}; });
    // Tabbing to something further in walks you there.
    root.addEventListener('focusin', e => { const b = this.hung.find(b => b.el.contains(e.target)); if (b && e.target.matches(':focus-visible')) scrollTo({top: root.offsetTop + (b.i + 1) / 4 * (root.offsetHeight - innerHeight), behavior: 'instant'}); });
    this.p = this.goal(); this.ready = true; this.key = null; wake();
  }
  resize() { super.resize(); this.key = null; this.half = Math.max(Math.tan(Math.PI / 180 * 25), 3.1 / this.camera.aspect / 9.1); }
  goal() { const r = this.canvas.closest('.hobbies').getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) * 4; }
  at(q) {   // the walk: outside, then the four stops, lingering at each
    const wide = clamp((this.camera.aspect - .8) / .5), stops = [[0, 24], ...Object.values(BAYS).map(({stop: [x, z, side]}) => [x + side * wide, z])], n = Math.min(3, Math.floor(q)), k = ease(clamp((q - n - .12) / .76)), [a, b] = [stops[n], stops[n + 1]];
    const turn = n ? k : clamp((k - .55) / .45);   // straight through the door before turning to the first stand
    return [a[0] + (b[0] - a[0]) * turn, a[1] + (b[1] - a[1]) * k];
  }
  update(time, dt) {
    this.p = follow(this.p, this.goal(), dt, 6); drift.x = follow(drift.x, pointer.x, dt, 3); drift.y = follow(drift.y, pointer.y, dt, 3);
    const [px, pz] = this.at(this.p), x = px + drift.x * .5, y = 4 - drift.y * .3, z = pz, c = this.camera, t = this.h / 2 / this.half, key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (key === this.key) return false; const fresh = !this.key; this.key = key;
    c.fov = Math.atan(this.half) * 360 / Math.PI; c.position.set(x, y, z); c.rotation.set(0, 0, 0); c.updateProjectionMatrix(); this.sun.target.position.set(x, 3, z - 9); this.sun.position.copy(this.sunAt).add(this.sun.target.position);
    const open = ease(clamp((this.p - .14) / .3)); this.doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * open * 2.7; });
    // The camera always looks straight ahead, so a panel facing it stays a plain rectangle and only needs moving and scaling.
    for (const {i, el, panel, stop, box: [bx, by, w, h, bz]} of this.hung) {
      const near = Math.abs(this.p - i - 1) < .3, s = t / (z - bz), s0 = t / (stop[1] - bz); el.classList.toggle('near', near); if (!near && !fresh) continue;
      if (fresh) { panel.style.width = `${w * s0}px`; panel.style.height = `${h * s0}px`; }
      panel.style.transform = `translate(${(this.w / 2 + (bx - w / 2 - x) * s).toFixed(1)}px,${(this.h / 2 - (by + h / 2 - y) * s).toFixed(1)}px) scale(${(s / s0).toFixed(4)})`;
    }
    return true;
  }
}

const make = (sel, C, o) => { const c = document.querySelector(sel); if (!c) return; try { stages.push(new C(c, o)); if (C === Store) c.closest('.hobbies').classList.add('open'); } catch { document.documentElement.classList.add('no-3d'); document.documentElement.classList.remove('night'); } };
// The still images finish landing before the live models take over.
make('.desk canvas', Desk, {fov: 31, shadow: 11, near: '0%', tinted: true});
make('.hobbies', Collage, {models: 'hobbies', shadow: 2.4, near: '60%', rim: 1});
if (document.querySelector('.hero .sticker')) setTimeout(() => make('.hero', Collage, {models: 'props', shadow: 2.4, near: '0%', rim: 1}), reduced.matches ? 0 : 1500);
make('.voyage-stage canvas', Crossing, {fov: 30, shadow: 70, near: '100%'});
make('.cases canvas', Cases, {fov: 20, shadow: 13, near: '80%', tinted: true});
make('.store', Store, {fov: 50, shadow: 19, near: '100%'});
make('.work-stage canvas', Projects, {opaque: true, fov: 30, shadow: 11, near: '120%'});
make('.contact canvas', Bay, {fov: 30, shadow: 62, near: '120%'});
wake();

// Shared with play.js: the light switch, and pictures of the ride.
window.scenes = {rideAt, night(on) { stages.forEach(s => { s.night(on); if (s.ready && s.visible) { if (s.update) { s.update(shared.uTime.value, 0); s.draw(); } else s.frame(shared.uTime.value, 0); } }); }};
