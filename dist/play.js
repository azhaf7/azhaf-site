// The parts of the page you can play with: the lamp, postcards, the four hobbies and the ticket.
(() => {
const $ = (s, el = document) => el.querySelector(s), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const ride = async (p, live) => window.scenes ? scenes.rideAt(p, live) : null;
const inkOf = () => { const c = getComputedStyle($('.voyage')); return ['--cream', '--cobalt', '--tint'].map(v => c.getPropertyValue(v).trim()); };
const placeAt = p => p < .33 ? 'Copenhagen' : p < .68 ? 'Øresund' : 'Kristianstad';
// A press that was not a drag.
const onTap = (el, fn) => { let at = null; el.addEventListener('pointerdown', e => { at = [e.clientX, e.clientY]; }); el.addEventListener('click', e => { if (e.detail && at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 6) return; fn(e); }); };

// ─── Day and night, cobalt or black ink. Each spreads over the page from the thing you pressed ───
const spread = (from, x, y, flip) => {
  const r = from.getBoundingClientRect(); root.style.setProperty('--lx', `${r.left + r.width * x}px`); root.style.setProperty('--ly', `${r.top + r.height * y}px`);
  if (calm.matches || !document.startViewTransition) return flip();
  root.classList.add('lamp-switch'); document.startViewTransition(flip).finished.finally(() => root.classList.remove('lamp-switch'));
};
const lamp = $('.thing[data-thing=lamp]');
const label = () => { if (lamp) { const on = root.classList.contains('night'); lamp.firstElementChild.textContent = on ? 'Back to day' : 'Switch to night'; $('meta[name=theme-color]').content = root.classList.contains('black') ? on ? '#12100e' : '#1d1a17' : on ? '#0a1550' : '#163ec9'; } };
label();
lamp?.addEventListener('click', () => {
  const on = !root.classList.contains('night'), flip = () => { root.classList.toggle('night', on); label(); window.scenes?.night(on); };
  try { sessionStorage.night = on ? 1 : 0; } catch {}
  spread(lamp, .72, .3, flip);
});
const inkwell = $('.thing[data-thing=ink]'), penLabel = () => { if (inkwell) inkwell.firstElementChild.textContent = root.classList.contains('black') ? 'Blue ink' : 'Black ink'; };
penLabel();
inkwell?.addEventListener('click', () => {
  const on = !root.classList.contains('black'); try { sessionStorage.black = on ? 1 : 0; } catch {}
  spread(inkwell, .5, .3, () => { root.classList.toggle('black', on); label(); penLabel(); window.scenes?.ink(); });
});

// ─── Skills: the suitcase tags and the map share one selection ───
const PAGES = ['NP Nilsson', 'Pineapple Planner', 'Hotel Aurora', 'Internship Tracker'];   // in the order of the Work section
const USED = {JavaScript: ['NP Nilsson', 'Hotel Aurora', 'Internship Tracker'], SQL: ['NP Nilsson', 'Service Marketplace'], 'C#': ['Pineapple Planner'], 'HTML & CSS': ['Hotel Aurora', 'Internship Tracker'], 'React Native': ['Service Marketplace'], Expo: ['Service Marketplace'], Blazor: ['Pineapple Planner'], Firebase: ['Pineapple Planner'], Supabase: ['Hotel Aurora', 'Service Marketplace'], 'REST APIs': ['NP Nilsson', 'Internship Tracker'], Git: ['NP Nilsson', 'Pineapple Planner', 'Internship Tracker']};
const CASES = [['Java', 'Python', 'C#', 'JavaScript', 'SQL'], ['HTML & CSS', 'React Native', 'Expo', 'Blazor', 'ASP.NET'], ['Firebase', 'Supabase', 'MySQL', 'REST APIs', 'Git']];
const metro = $('.metro');
if (metro) {
  const used = $('.used'), hint = used.textContent;
  const light = (skills, projects) => { metro.classList.toggle('picking', !!skills); metro.querySelectorAll('.stop').forEach(s => s.classList.toggle('lit', !!skills?.includes(s.dataset.skill))); metro.querySelectorAll('.station').forEach(s => s.classList.toggle('lit', !!projects?.includes(s.dataset.project))); };
  const rest = () => skills.now ? light([skills.now], USED[skills.now] || []) : light();
  const skills = window.skills = {now: null, used: USED, cases: CASES, pick(name) {
    skills.now = name = name === skills.now ? null : name; const list = USED[name] || []; rest();
    document.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === name));
    if (!name) { used.textContent = hint; return; }
    used.replaceChildren(`${name}: `, ...(list.length ? list.flatMap((p, i) => { const n = PAGES.indexOf(p), a = document.createElement(n < 0 ? 'span' : 'a'); a.textContent = p; if (n >= 0) a.href = `#work-${n + 1}`; return i ? [', ', a] : [a]; }) : ['not in a project on this page']));
  }};
  metro.querySelectorAll('.stop').forEach(s => { const name = s.dataset.skill; s.dataset.pick = name; s.setAttribute('role', 'button'); s.setAttribute('tabindex', 0); s.setAttribute('aria-pressed', false); s.addEventListener('click', () => skills.pick(name)); s.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skills.pick(name); } }); s.addEventListener('pointerenter', () => light([name], USED[name] || [])); s.addEventListener('pointerleave', rest); });
  metro.querySelectorAll('.station').forEach(s => { const p = s.dataset.project, on = () => light(Object.keys(USED).filter(k => USED[k].includes(p)), [p]); s.addEventListener('pointerenter', on); s.addEventListener('focus', on); s.addEventListener('pointerleave', rest); s.addEventListener('blur', rest); });
}

// ─── A framed view of the ride: sky, place name, then the scene in front of it ───
async function view(ctx, x, y, w, h, p, live) {
  const scene = await ride(p, live), [sky, ink, tint] = inkOf(); ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  const name = placeAt(p); ctx.fillStyle = tint; ctx.textAlign = 'center'; ctx.font = '700 100px "Familjen Grotesk", sans-serif'; const size = Math.min(h * .42, w * .92 / ctx.measureText(name).width * 100); ctx.font = `700 ${size}px "Familjen Grotesk", sans-serif`; ctx.fillText(name, x + w / 2, y + h * .46);
  if (scene) { const k = Math.max(w / scene.width, h / scene.height), sw = scene.width * k, sh = scene.height * k; ctx.drawImage(scene, x + (w - sw) / 2, y + h - sh, sw, sh); }
  ctx.restore(); return {ink, sky, name};
}
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ─── Postcards from the train ───
const snap = $('.snap'), card = $('#postcard');
if (snap) {   // the stamp always shows what the train is passing
  const c = $('canvas', snap), g = c.getContext('2d'), name = $('b', snap); let last = 0;
  addEventListener('load', () => { if (window.scenes) scenes.onRide = (ride, p) => { const now = performance.now(); if (now - last < 160) return; last = now; const h = ride.height * .8, w = h * c.width / c.height; g.fillStyle = inkOf()[0]; g.fillRect(0, 0, c.width, c.height); g.drawImage(ride, (ride.width - w) / 2, ride.height - h, w, h, 0, 0, c.width, c.height); if (name.textContent !== placeAt(p)) name.textContent = placeAt(p); }; });
}
snap?.addEventListener('click', async () => {
  if (!calm.matches) { snap.classList.add('posted'); await new Promise(r => setTimeout(r, 620)); snap.classList.remove('posted'); }
  const p = +getComputedStyle($('.voyage')).getPropertyValue('--p') || 0, [c, g] = paper(1500, 1050); await document.fonts.ready;
  g.fillStyle = '#f7e8cf'; g.fillRect(0, 0, 1500, 1050); const {name} = await view(g, 50, 50, 1400, 800, p);
  g.fillStyle = g.strokeStyle = (root.classList.contains('black') ? '#1d1a17' : '#163ec9'); g.textAlign = 'left'; g.font = '600 76px "Familjen Grotesk", sans-serif'; g.fillText(`Greetings from ${name}`, 50, 958);
  g.font = '500 32px "Familjen Grotesk", sans-serif'; g.fillText('Azhaf Khan, www.azhaf.com', 52, 1008);
  g.translate(1330, 912); g.rotate(-.14); g.lineWidth = 4; for (const r of [84, 62]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.textAlign = 'center'; g.font = '600 25px "Familjen Grotesk", sans-serif';
  g.fillText(new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}), 0, 0); g.fillText(new Date().getFullYear(), 0, 28); for (let i = 0; i < 4; i++) { g.beginPath(); for (let x = -250; x <= -92; x += 6) g.lineTo(x, -36 + i * 24 + Math.sin(x * .07) * 6); g.stroke(); }
  const url = c.toDataURL('image/jpeg', .92), img = $('img', card); img.src = url; img.alt = `Postcard: greetings from ${name}`; const a = $('a', card); a.href = url; a.download = `azhaf-${name.toLowerCase().replace('ø', 'o')}.jpg`; card.showModal();
});
card?.addEventListener('click', e => { if (e.target === card || e.target.closest('.postcard-close')) card.close(); });

// ─── Hobbies: photography ───
// Your own shots go here, for example {src: 'photos/harbour.webp', title: 'Harbour, 7 am'}. Until then the camera photographs the train ride.
const PHOTOS = [];
const prints = $('.prints'); let shot = 0, busy = false;
async function takePrint(pressed) {   // only a real press sets off the camera flash
  if (busy) return; busy = true; const n = shot++, own = PHOTOS[n % PHOTOS.length], fig = document.createElement('figure'), cap = document.createElement('figcaption'); let pic;
  if (own) { pic = new Image(); pic.src = own.src; pic.alt = own.title; pic.className = 'own'; cap.textContent = own.title; }
  else { const p = [.12, .47, .9, .3, .62, .8, .02][n % 7]; let g; [pic, g] = paper(520, 520); await document.fonts.ready; cap.textContent = (await view(g, 0, 0, 520, 520, p)).name; }
  const frame = document.createElement('div'); frame.append(pic); fig.append(frame, cap); const spots = [[4, 6, -7], [40, 0, 5], [20, 30, -3], [52, 32, 8]][n % 4]; fig.style.cssText = `left:${spots[0]}%;top:${spots[1]}%;--tilt:${spots[2]}deg`;
  prints.append(fig); if (prints.children.length > 4) prints.firstElementChild.remove(); if (pressed) { prints.closest('.corner').classList.remove('flash'); void prints.offsetWidth; prints.closest('.corner').classList.add('flash'); } setTimeout(() => { busy = false; }, 350);
}
if (prints) { onTap($('.c-photo .sticker'), takePrint); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); takePrint().then(() => setTimeout(takePrint, 700)); } }, {threshold: .4}).observe(prints); }

// ─── Hobbies: sketching ───
const pad = $('.pad');
if (pad) {
  const g = pad.getContext('2d'), corner = pad.closest('.corner'); let last = null, drawn = false;
  const ink = () => getComputedStyle(corner).getPropertyValue('--cobalt');
  const line = (a, b, width, alpha) => { g.globalAlpha = alpha; g.lineWidth = width; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
  const pencil = (a, b, w = 2.2) => { for (let i = 0; i < 3; i++) { const j = () => (Math.random() - .5) * w * .9; line([a[0] + j(), a[1] + j()], [b[0] + j(), b[1] + j()], w * (.4 + Math.random() * .5), .75); } };
  // A faint skyline to trace, or to ignore.
  const guide = () => { const w = pad.clientWidth, h = pad.clientHeight, base = h * .8, u = Math.min(w * .13, 90); g.strokeStyle = ink(); g.setLineDash([2, 7]); g.lineCap = 'round'; g.globalAlpha = .55; g.lineWidth = 2; g.beginPath(); let x = w * .5 - u * 2.6; g.moveTo(x - u * .6, base);
    for (const [k, t, r] of [[1, 1.5, .5], [1.1, 1.9, .4], [.5, 2.1, 1.7], [1.1, 1.6, .5], [1, 1.95, .45]]) { g.lineTo(x, base); g.lineTo(x, base - t * u); g.lineTo(x + k * u / 2, base - (t + r) * u); g.lineTo(x + k * u, base - t * u); g.lineTo(x + k * u, base); x += k * u; } g.lineTo(x + u * .6, base); g.stroke(); g.setLineDash([]); };
  const clear = () => { const d = Math.min(devicePixelRatio, 2); pad.width = pad.clientWidth * d; pad.height = pad.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); drawn = false; guide(); };
  let width = 0; new ResizeObserver(() => { if (pad.clientWidth !== width) { width = pad.clientWidth; clear(); } }).observe(pad);
  const spot = e => { const r = pad.getBoundingClientRect(), k = pad.clientWidth / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const toggle = $('.pad-touch'); toggle.addEventListener('click', () => { const on = pad.classList.toggle('drawing'); toggle.textContent = on ? 'Done drawing' : 'Draw with your finger'; });
  pad.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !pad.classList.contains('drawing')) return; pad.setPointerCapture(e.pointerId); last = spot(e); g.strokeStyle = ink(); drawn = true; pencil(last, last); });
  pad.addEventListener('pointermove', e => { if (!last) return; for (const q of e.getCoalescedEvents?.() || [e]) { const b = spot(q); pencil(last, b, 1.8 + (q.pressure || .5) * 1.6); last = b; } });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { last = null; });
  $('.pad-clear').addEventListener('click', clear); new MutationObserver(() => { if (!drawn) clear(); }).observe(root, {attributes: true, attributeFilter: ['class']});
}

// ─── Hobbies: padel ───
const court = $('.court');
if (court) {
  const g = court.getContext('2d'), corner = court.closest('.corner'), start = $('.court-start'), say = $('.court-score'); let on = false, score = 0, best = 0, keys = 0, W, H, then, bat, ball; try { best = +localStorage.padel || 0; } catch {}
  const tell = () => { say.textContent = on ? `Rally ${score}` : best ? `Best rally ${best}` : ''; };
  const fit = () => { const d = Math.min(devicePixelRatio, 2); W = court.clientWidth; H = court.clientHeight; court.width = W * d; court.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); if (!on) paint(); };
  function paint() {
    const c = getComputedStyle(corner), ink = c.getPropertyValue('--cobalt'), page = c.getPropertyValue('--cream'), floor = H * .86; g.clearRect(0, 0, W, H); g.strokeStyle = g.fillStyle = ink; g.lineWidth = 2;
    g.globalAlpha = .16; for (let x = W * .04; x < W; x += 46) { g.beginPath(); g.moveTo(x, H * .3); g.lineTo(x, floor); g.stroke(); } for (let y = H * .3; y < floor; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1; g.beginPath(); g.moveTo(0, floor); g.lineTo(W, floor); g.stroke(); for (let i = 1; i < 9; i++) { g.globalAlpha = 1 - i * .1; g.beginPath(); g.moveTo(0, floor + i * i * 1.3); g.lineTo(W, floor + i * i * 1.3); g.stroke(); } g.globalAlpha = 1;
    if (!on) return;
    g.globalAlpha = .3; g.beginPath(); g.ellipse(ball.x, floor + 5, 20 * (.5 + ball.y / H * .6), 4, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    g.save(); g.translate(bat.x, bat.y); g.rotate(bat.lean); g.fillStyle = ink; g.beginPath(); g.roundRect(-7, bat.r * .9, 14, 62, 6); g.fill(); g.beginPath(); g.ellipse(0, 0, bat.r, bat.r * 1.08, 0, 0, 7); g.fill(); g.strokeStyle = page; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, bat.r - 6, bat.r * 1.08 - 6, 0, 0, 7); g.stroke();
    g.fillStyle = page; for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) if (Math.hypot(x, y) < 3.4) { g.beginPath(); g.arc(x * bat.r * .22 + (y & 1 ? bat.r * .11 : 0), y * bat.r * .22, 2.6, 0, 7); g.fill(); } g.restore();
    g.save(); g.translate(ball.x, ball.y); g.rotate(ball.spin); g.fillStyle = '#d9ea3f'; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, ball.r, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(-ball.r * 1.1, 0, ball.r, -.9, .9); g.stroke(); g.restore();
  }
  function step(now) {
    if (!on) return; const dt = Math.min(.03, (now - then) / 1000); then = now; const wx = clampTo(bat.tx + 0, 0, W), px = bat.x, py = bat.y; if (keys) bat.tx = clampTo(bat.tx + keys * 620 * dt, 0, W); bat.x += (wx - bat.x) * Math.min(1, dt * 22); bat.y += (clampTo(bat.ty, H * .45, H * .8) - bat.y) * Math.min(1, dt * 22); bat.lean += (clampTo((bat.x - px) * .03, -.5, .5) - bat.lean) * .2;
    const speed = 1 + Math.min(score, 30) * .022; ball.vy += 1150 * speed * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.spin += ball.vx * dt * .02;
    if (ball.x < ball.r || ball.x > W - ball.r) { ball.x = clampTo(ball.x, ball.r, W - ball.r); ball.vx *= -.9; }
    if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy) * .5; }
    const dx = ball.x - bat.x, dy = ball.y - bat.y; if (ball.vy > 0 && Math.hypot(dx, dy) < bat.r + ball.r) { ball.vy = -Math.sqrt(2 * 1150 * speed * H * .5) * (1 + clampTo((py - bat.y) * .012, 0, .12)); ball.vx = ball.vx * .4 + dx * 5.5 + (bat.x - px) * 5 + (Math.random() - .5) * 90; ball.y = Math.min(ball.y, bat.y - bat.r * .4); score++; tell(); }
    if (ball.y > H * .86 - ball.r) return stop(); paint(); requestAnimationFrame(step);
  }
  const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
  function stop() { on = false; keys = 0; if (score > best) { best = score; try { localStorage.padel = best; } catch {} } corner.classList.remove('playing'); start.textContent = 'Play again'; const n = score; tell(); say.textContent = `Rally ${n}. ${say.textContent}`; paint(); }
  start.addEventListener('click', () => { const r = Math.min(46, W * .1); score = 0; on = true; bat = {x: W / 2, y: H * .7, tx: W / 2, ty: H * .7, lean: 0, r}; ball = {x: W / 2, y: H * .12, vx: 30, vy: 0, r: 13, spin: 0}; corner.classList.add('playing'); court.focus({preventScroll: true}); tell(); then = performance.now(); requestAnimationFrame(step); });
  corner.addEventListener('pointermove', e => { if (!on) return; const r = court.getBoundingClientRect(), k = W / r.width; bat.tx = (e.clientX - r.left) * k; bat.ty = (e.clientY - r.top) * k - (e.pointerType === 'touch' ? 60 : 0); });
  court.addEventListener('keydown', e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) { e.preventDefault(); keys = d; } if (e.key === 'Escape' && on) stop(); }); court.addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) keys = 0; });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && on) stop(); }).observe(court); new ResizeObserver(fit).observe(court); tell();
}

// ─── Hobbies: movies. The whole train ride as a very short film ───
const screen = $('.screen');
if (screen) {
  const g = screen.getContext('2d'), W = screen.width, H = screen.height, go = $('.film-start'), corner = screen.closest('.corner'), CREAM = '#f7e8cf', INK = () => root.classList.contains('black') ? '#12100e' : '#0a1550'; let run = 0;
  const words = (t, y, size, fill = CREAM) => { g.fillStyle = fill; g.textAlign = 'center'; g.font = `600 ${size}px "Familjen Grotesk", sans-serif`; g.letterSpacing = `${-size * .045}px`; g.fillText(t, W / 2, y); g.letterSpacing = '0px'; };
  const card = (a, b) => { g.fillStyle = INK(); g.fillRect(0, 0, W, H); words(a, H * .54, 104); if (b) words(b, H * .68, 32); };
  const grain = () => { g.fillStyle = CREAM; g.globalAlpha = .5; for (let i = 0; i < 4; i++) if (Math.random() < .4) g.fillRect(Math.random() * W, 0, 1.2, H * Math.random()); for (let i = 0; i < 14; i++) g.fillRect(Math.random() * W, Math.random() * H, 2, 2); g.globalAlpha = 1; };
  const leader = t => { const n = 3 - Math.floor(t), f = t % 1; g.fillStyle = CREAM; g.fillRect(0, 0, W, H); g.fillStyle = INK(); g.globalAlpha = .2; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, W, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.fill(); g.globalAlpha = 1; g.strokeStyle = INK(); g.lineWidth = 4; for (const r of [180, 205]) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); words(n, H / 2 + 88, 250, INK()); };
  const rest = () => document.fonts.ready.then(() => { if (!run) card('The Crossing', 'A very short film'); }); rest();
  async function play() {
    if (run) { run = 0; return; } const me = run = performance.now(); corner.classList.add('rolling'); go.textContent = 'Stop'; await ride(0, true); const t0 = performance.now();
    while (run === me) { const t = (performance.now() - t0) / 1000; if (t < 3) leader(t); else if (t < 5) card('The Crossing', 'Copenhagen to Kristianstad'); else if (t < 16) { const p = (t - 5) / 11; await view(g, 0, 0, W, H, calm.matches ? [.08, .47, .9][Math.floor(p * 3)] : p, true); } else if (t < 18) card('The end'); else break; if (!calm.matches) grain(); await new Promise(requestAnimationFrame); }
    if (run === me || !run) { run = 0; corner.classList.remove('rolling'); go.textContent = 'Play the film'; rest(); }
  }
  go.addEventListener('click', play); onTap($('.c-film .sticker'), play); new IntersectionObserver(([e]) => { if (!e.isIntersecting) run = 0; }).observe(screen);
}

// ─── The ticket ───
const stub = $('.ticket-stub');
stub?.addEventListener('click', async () => {
  const ticket = stub.closest('.ticket'), text = `Azhaf Khan, software student\nAzhafkhan97@gmail.com\nhttps://github.com/azhaf7\nhttps://linkedin.com/in/azhafkhan\nhttps://www.azhaf.com`, note = $('.ticket-note');
  try { await navigator.clipboard.writeText(text); note.textContent = 'My details are on your clipboard.'; } catch { note.textContent = 'Your browser blocked copying. The links on the ticket still work.'; return; }
  ticket.classList.add('torn'); setTimeout(() => { ticket.classList.remove('torn'); }, 2600);
});

// ─── Copenhagen's weather, on the ride, the street, the bay and outside the window. ?weather=rain, snow or fog previews one ───
let wet = false;
{
  const show = (code, temp, wind) => {
    const kind = code === 45 || code === 48 ? 3 : code >= 71 && code <= 77 || code === 85 || code === 86 ? 2 : code >= 51 ? 1 : 0, heavy = code < 60 ? .4 : /^(61|71|80|85)$/.test(code) ? .65 : 1; wet = kind === 1; root.classList.toggle('falling', kind === 1 || kind === 2);
    const word = kind === 3 ? 'foggy' : kind === 2 ? 'snowing' : kind === 1 ? code < 60 ? 'drizzling' : code >= 95 ? 'stormy' : 'raining' : code === 3 ? 'cloudy' : code ? 'partly cloudy' : 'clear';
    const el = $('.weather'); if (el) el.textContent = `, ${Math.round(temp)}° and ${word}`; const tell = () => window.scenes?.weather({kind, heavy, wind}); window.scenes ? tell() : addEventListener('load', tell);
  };
  const ask = async () => { try { const {current: c} = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=55.68&longitude=12.57&current=temperature_2m,weather_code,wind_speed_10m', {signal: AbortSignal.timeout(8000)})).json(); show(c.weather_code, c.temperature_2m, c.wind_speed_10m); } catch {} };   // no answer: it stays dry
  const trial = {rain: [63, 9, 22], snow: [73, -1, 12], fog: [45, 4, 3]}[new URLSearchParams(location.search).get('weather')];
  if (trial) show(...trial); else { ask(); setInterval(ask, 9e5); }
}

// ─── Sound, made on the spot rather than downloaded. Off until the radio is pressed ───
const radio = $('.thing[data-thing=radio]');
if (radio && window.AudioContext) {
  const mute = document.createElement('button'); mute.type = 'button'; mute.className = 'mute'; mute.textContent = 'Mute'; mute.hidden = true; document.body.append(mute);
  let ctx, out, beds, on = false, was = {}, beat = 0;
  const top = s => { const el = $(s); return el ? -el.getBoundingClientRect().top / innerHeight : -99; }, ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const ring = (notes, vol = .16, gap = .24, long = 1.4) => notes.forEach((f, i) => [[1, 1], [2.76, .22]].forEach(([k, a]) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + .03 + i * gap; o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long); }));
  const build = () => {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); const n = ctx.sampleRate * 5;
    const noise = brown => { const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = brown ? (v = (v + .02 * w) / 1.02) * 3.5 : w; } for (let i = 0; i < 4000; i++) d[n - 4000 + i] = d[n - 4000 + i] * (1 - i / 4000) + d[i] * i / 4000 * (i / 4000); return b; }, soft = noise(true), hiss = noise(false);
    const bed = (buffer, type, freq, swell = 0, rate = .2) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), w = ctx.createGain(), g = ctx.createGain(); s.buffer = buffer; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0; s.connect(f).connect(w).connect(g).connect(out); s.start(0, Math.random() * 4); if (swell) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = rate; d.gain.value = swell; l.connect(d).connect(w.gain); l.start(); } return g; };
    beds = {train: bed(soft, 'lowpass', 260), canal: bed(soft, 'bandpass', 700, .5, .33), sea: bed(soft, 'lowpass', 900, .6, .11), rain: bed(hiss, 'highpass', 2600)};
    // Rails under the train, a slow tune from the radio.
    setInterval(() => { if (!on || document.hidden) return; beat++; if (was.train > .1 && beat % 4 < 2) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = soft; f.type = 'bandpass'; f.frequency.value = beat % 4 ? 190 : 240; g.gain.setValueAtTime(.9 * was.train, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 4, .14); } if (was.desk > .3 && beat % 2 && Math.random() < .75) ring([[262, 330, 392, 440, 523, 659][Math.random() * 6 | 0]], .07 * was.desk, 0, 1.8); }, 230);
  };
  const listen = () => {
    if (!on) return; const inside = document.body.classList.contains('in-shop'), hall = top('#skills'), shop = top('#hobbies'), shore = top('.shore'), now = {inside, hall, shop, desk: 1 - ramp(scrollY / innerHeight, .3, 1)};
    now.train = ramp(top('.voyage'), -.4, .3) * (1 - ramp(hall, -.2, .5)); const street = ramp(top('#work'), -1.2, -.2) * (1 - ramp(shop, .3, .8)) * (inside ? .25 : 1), bay = ramp(shore, .2, .9);
    if (was.hall < .6 && hall >= .6 && hall < 2) ring([659, 523, 784]); if (was.shop < .45 && shop >= .45 && shop < 2 || was.inside === false && inside) ring([1319, 1047], .1, .3, 1.1);
    const set = (k, v) => beds[k].gain.setTargetAtTime(v, ctx.currentTime, .35); set('train', .55 * now.train); set('canal', .5 * street); set('sea', .6 * bay); set('rain', wet ? .05 * Math.max(now.desk * .4, now.train, street, bay) : 0); was = now;
  };
  const turn = v => { if (!ctx) build(); on = v; was = {}; ctx.resume(); out.gain.setTargetAtTime(v ? .8 : 0, ctx.currentTime, .15); mute.hidden = !v; radio.setAttribute('aria-pressed', v); radio.firstElementChild.textContent = v ? 'Sound off' : 'Sound on'; if (v) { ring([523, 784], .1); listen(); } else setTimeout(() => { if (!on) ctx.suspend(); }, 900); };
  radio.addEventListener('click', () => turn(!on)); mute.addEventListener('click', () => { turn(false); });
  let queued = false; addEventListener('scroll', () => { if (on && !queued) { queued = true; requestAnimationFrame(() => { queued = false; listen(); }); } }, {passive: true});
  new MutationObserver(listen).observe(document.body, {attributes: true, attributeFilter: ['class']});
  document.addEventListener('visibilitychange', () => { if (on) document.hidden ? ctx.suspend() : ctx.resume(); });
} else if (radio) radio.hidden = true;
})();
