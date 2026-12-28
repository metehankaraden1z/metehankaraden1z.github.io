/* Dust & Daggers: screens, battle playback and saving. */
{
const $ = s => document.querySelector(s), ui = $('#ui'), sheetEl = $('#sheet'), stage = $('#stage'), cx = stage.getContext('2d', { willReadFrequently: true });
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'dust-daggers-1', rnd = a => a[Math.floor(Math.random() * a.length)];
let S = { h: null, snd: 1, fast: 0, dead: [] }, scr = 'title', tab = 'sword', D = null, alloc = {}, preview = null, pit = null, B = null, T = 0;

/* ---------- Saving ---------- */
function cleanHero(h) { // anything read from storage or a pasted code goes through here
  if (!h || typeof h !== 'object' || !h.stats || !h.gear) return null;
  const n = (v, a, b, d = a) => Number.isFinite(+v) ? clamp(Math.floor(+v), a, b) : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d, L = h.look || {};
  const o = newHero(String(h.name || 'Nameless').slice(0, 14), { skin: hex(L.skin, SKINS[0]), hair: n(L.hair, 0, HAIRS - 1), hairCol: hex(L.hairCol, HAIRC[0]), eye: hex(L.eye, EYES[0]), beard: n(L.beard, 0, BEARDS - 1), paint: n(L.paint, 0, MARKS - 1), tunic: hex(L.tunic, TUNICS[0]), build: n(L.build, 0, 2, 1) }, {});
  for (const [k] of STATS) o.stats[k] = n(h.stats[k], 1, 999);
  o.level = n(h.level, 1, 999); if (!Number.isFinite(+h.stats.iq)) o.stats.iq = 1 + Math.round(o.level * .4); // fighters from before Battle IQ existed
  o.xp = n(h.xp, 0, 1e6); o.points = n(h.points, 0, 9999); o.coins = n(h.coins, 0, 1e9);
  o.arena = n(h.arena, 0, 6); o.rung = n(h.rung, 0, ARENA_FIGHTS - 1); o.wins = n(h.wins, 0, 1e6); o.losses = n(h.losses, 0, 1e6); o.endless = n(h.endless, 0, 1e4); o.bare = h.bare ? 1 : 0; o.won = !!h.won || o.arena > 5; o.home = n(h.home, 0, HOMES.length - 1); o.seen = n(h.seen, -1, 6, o.wins ? o.arena : -1); o.train = h.train === 1 ? 1 : 0; for (const k of REC) o.rec[k] = n(h.rec && h.rec[k], 0, 1e9); o.best = n(h.best, 0, 1e4); o.souls = n(h.souls, 0, 1e7);
  for (const k in BOONS) if (h.boons && h.boons[k]) o.boons[k] = n(h.boons[k], 0, BOONS[k].max || 9999);
  o.owned = [...new Set((Array.isArray(h.owned) ? h.owned : []).filter(i => Object.hasOwn(ITEMS, i)))]; o.gear = {};
  for (const s of ['weapon', ...Object.keys(SLOTS)]) if (o.owned.includes(h.gear[s]) && ITEMS[h.gear[s]].slot === s) o.gear[s] = h.gear[s];
  if (!o.gear.weapon) { if (!o.owned.includes('sword0')) o.owned.push('sword0'); o.gear.weapon = 'sword0'; }
  for (const i of o.owned) if (h.ench && Object.hasOwn(ENCH, h.ench[i])) o.ench[i] = h.ench[i];
  for (const i of o.owned) if (h.forge && h.forge[i]) o.forge[i] = n(h.forge[i], 0, 9999);
  for (const k in SPELLS) if (h.spells && h.spells[k]) o.spells[k] = n(h.spells[k], 1, 3);
  for (const k in POTIONS) o.potions[k] = n(h.potions && h.potions[k], 0, POTION_MAX);
  if (o.owned.includes(h.heir)) o.heir = h.heir;
  if (h.show && Object.hasOwn(SHOWS, h.show.r) && h.show.r !== 'grudge') o.show = { r: h.show.r, s: n(h.show.s, 1, 1e6), w: n(h.show.w, 0, 9) };
  o.riv = (Array.isArray(h.riv) ? h.riv : []).slice(0, 4).filter(r => r && r.look && Object.hasOwn(ARCH, r.a) && Object.hasOwn(WCLASS, r.c)).map(r => ({ n: String(r.n || 'Nobody').slice(0, 30), lv: n(r.lv, 1, 999), a: r.a, c: r.c, k: r.k === 'ally' ? 'ally' : 'grudge', w: n(r.w, 0, 9), look: { skin: hex(r.look.skin, SKINS[0]), hair: n(r.look.hair, 0, HAIRS - 1), hairCol: hex(r.look.hairCol, HAIRC[0]), eye: hex(r.look.eye, EYES[0]), beard: n(r.look.beard, 0, BEARDS - 1), paint: n(r.look.paint, 0, MARKS - 1), tunic: hex(r.look.tunic, TUNICS[0]), build: n(r.look.build, 0, 2, 1), scale: 1 } }));
  return o;
}
/* The daily challenge borrows the stage: your own captive waits in `away` and is what gets saved. */
let away = null;
const today = () => { const d = new Date(), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const day = () => { const d = today(); if (!S.daily || S.daily.d !== d) S.daily = { d, i: 0, done: 0, carry: null, best: S.daily ? S.daily.best : 0 }; return S.daily; };
function cleanDay(q) { if (!q || !/^\d{4}-\d\d-\d\d$/.test(q.d)) return null; const n = v => Number.isFinite(+v) ? clamp(Math.floor(+v), 0, 99999) : 0, c = q.carry; return { d: q.d, i: n(q.i), done: q.done ? 1 : 0, best: n(q.best), carry: c && c.pots ? { hp: Math.max(1, n(c.hp)), ar: n(c.ar), st: n(c.st), mp: n(c.mp), pots: { hp: n(c.pots.hp), st: n(c.pots.st), mp: n(c.pots.mp) } } : null }; }
const kept = () => away ? { ...S, h: away.h } : S;
function save() { try { localStorage.setItem(KEY, JSON.stringify(kept())); } catch (e) { /* private mode: play on without a save */ } }
function load(hot) {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* unreadable save */ }
  d = d || (hot && hot.S); if (d) S = { h: cleanHero(d.h), snd: d.snd ? 1 : 0, fast: d.fast ? 1 : 0, will: d.will ? 1 : 0, daily: cleanDay(d.daily), dead: (Array.isArray(d.dead) ? d.dead : []).slice(0, 20).map(q => { const h = cleanHero(q); return h && { ...h, by: String(q.by || 'the arena').slice(0, 40), at: String(q.at || '').slice(0, 40) }; }).filter(Boolean) };
  if (S.h) addXp(S.h, 0); // levels may cost less than when this was saved
}

/* ---------- Sound: moments to recordings ---------- */
const wake = () => { Sound.on = !!S.snd; Sound.wake(); };
const side = i => act2[i] && vw ? clamp((sx(act2[i].x) - vw / 2) / vw * 1.3, -.8, .8) : 0;
const SFX = {
  tap: () => Sound.play('tap', { v: .5, wet: .1 }), no: () => Sound.play('deny', { v: .5, wet: .1 }), swing: (i = 0, big) => Sound.play(big ? 'heavy' : 'swing', { v: .8, pan: side(i) }),
  hit: (i, big) => { Sound.play('flesh', { v: big ? 1.1 : .85, r: big ? .86 : 1, pan: side(i) }); if (Math.random() < .6) Sound.play('grunt', { v: .5, pan: side(i), r: .9 + Math.random() * .25 }); },
  clang: i => { Sound.play('armour', { v: .75, pan: side(i) }); Sound.play('clang', { v: .4, pan: side(i) }); }, blunt: i => Sound.play('blunt', { v: 1, pan: side(i) }), block: i => { Sound.play('shield', { v: 1, pan: side(i) }); Sound.play('clang', { v: .25, pan: side(i) }); },
  crit: () => cheer(.7), miss: () => {}, step: i => Sound.play('step', { v: .7, pan: side(i) }), fall: i => Sound.play('fall', { v: 1, pan: side(i) }), die: i => Sound.play('die', { v: .75, pan: side(i), r: .9 + Math.random() * .2 }),
  coin: () => Sound.play('coin', { v: .8, wet: .15 }), equip: () => Sound.play('armour', { v: .5, wet: .15 }), up: () => Sound.play('lyre', { v: .9 }), fire: i => Sound.play('fire', { pan: side(i || 0) }), ice: () => Sound.play('ice'), zap: () => Sound.play('bolt'), heal: () => Sound.play('heal'),
  taunt: i => Sound.play('taunt', { v: .9, pan: side(i || 0) }), cry: i => Sound.play('cry', { v: 1.1, pan: side(i), wet: .7 }), drink: () => Sound.play('drink'), lose: () => Sound.play('hornLose', { wet: .6 }), win: () => { Sound.play('hornWin', { wet: .6 }); cheer(.6); }, open: () => Sound.play('hornCall', { v: .9, wet: .6 }),
};
function cheer(v = .4) { Sound.play(v < .2 ? 'gasp' : 'roar', { v: Math.min(1, v * 1.5), wet: .5 }); }

/* ---------- Tweens and particles ---------- */
let stains = [], waves = [], gibs = [];
let tweens = [], parts = [], texts = [], shots = [], arcs = [], shake = 0, flash = 0, freeze = 0, slowT = 0, dusk = 0;
const ease = { out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, lin: t => t };
const tween = (ms, fn, e = 'io') => new Promise(res => tweens.push({ t: 0, ms: Math.max(1, ms), fn, e: ease[e], res }));
const wait = ms => tween(ms, () => {});
function puff(x, y, n, col, o = {}) { for (let i = 0; i < n; i++) { const a = o.dir !== undefined ? o.dir + (Math.random() - .5) * (o.arc ?? 1) : Math.random() * 6.3, v = (o.v || 160) * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 420, l: 0, m: (o.m || .6) * (.6 + Math.random() * .6), r: (o.r || 5) * (.5 + Math.random()), c: Array.isArray(col) ? rnd(col) : col }); } }
const floatText = (x, y, s, col, size = 30) => texts.push({ x: x + (Math.random() - .5) * 24, y, s, col, size, l: 0 });
function tick(dt) {
  if (freeze > 0) { freeze -= dt; dt = 0; } // a held frame at the moment a blow lands
  const k = dt * (B && S.fast ? 1.9 : 1) * (slowT > 0 ? .36 : 1); slowT -= dt; // a killing blow is watched slowly
  const live = tweens; tweens = [];
  for (const w of live) { w.t += k; const p = Math.min(1, w.t / w.ms); w.fn(w.e(p)); if (p < 1) tweens.push(w); else w.res(); }
  const s = k / 1000;
  for (const p of parts) { p.l += s; p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; if (p.y > 0 && p.g > 0) { p.y = 0; p.vy *= -.35; p.vx *= .6; } }
  parts = parts.filter(p => p.l < p.m); for (const x of texts) x.l += s; texts = texts.filter(x => x.l < 1.15);
  shake = Math.max(0, shake - dt * .045); dusk = Math.max(0, dusk - dt / 1300); flash = Math.max(0, flash - dt / 260);
}

/* ---------- Stage ---------- */
let vw = 0, vh = 0, dpr = 1;
function fit() { const r = $('#app').getBoundingClientRect(); dpr = 1 / PX; vw = r.width; vh = r.height; stage.width = Math.ceil(vw * dpr); stage.height = Math.ceil(vh * dpr); stage.style.width = stage.width * PX + 'px'; stage.style.height = stage.height * PX + 'px'; }
const ro = new ResizeObserver(fit); ro.observe($('#app'));
function gapBox() { const g = ui.querySelector('.gap'); if (!g) return { y: 0, h: vh * .6 }; const a = stage.getBoundingClientRect(), b = g.getBoundingClientRect(); return { y: b.top - a.top, h: b.height }; }
const layA = document.createElement('canvas'), layB = document.createElement('canvas'), la = layA.getContext('2d', { willReadFrequently: true }), lb = layB.getContext('2d', { willReadFrequently: true });
/* Paint the figure on its own sheet, light it for the arena, throw its real shadow on the sand, then place it. */
function put(f, x, gy, sc, face, pose, mood, o = {}) {
  const k = sc * (f.look.scale || 1), q = k * dpr, W = Math.ceil(460 * q), H = Math.ceil(400 * q), ox = W >> 1, oy = Math.round(320 * q), g = f.bare && f.gear.helmet ? { ...f, gear: { ...f.gear, helmet: null } } : f;
  if (layA.width < W || layA.height < H) { layA.width = layB.width = Math.max(W, layA.width); layA.height = layB.height = Math.max(H, layA.height); }
  la.setTransform(1, 0, 0, 1, 0, 0); la.clearRect(0, 0, W + 2, H + 2); la.setTransform(face * q, 0, 0, q, ox, oy); LX = -face; WOUND = o.wound || 0; CUT = o.cut || null; drawFighter(la, g, pose, T, mood); CUT = null; WOUND = 0; LX = -1;
  la.setTransform(1, 0, 0, 1, 0, 0); la.globalCompositeOperation = 'source-atop'; la.globalAlpha = .13; la.fillStyle = o.tint || '#c98a4a'; la.fillRect(0, 0, W, H);
  if (o.dim) { la.globalAlpha = o.dim; la.fillStyle = '#120b0a'; la.fillRect(0, 0, W, H); } if (o.white > 0) { la.globalAlpha = Math.min(.42, o.white * .5); la.fillStyle = '#fff0d8'; la.fillRect(0, 0, W, H); } la.globalAlpha = 1; la.globalCompositeOperation = 'source-over'; la.setTransform(1, 0, 0, 1, 0, 0); if (o.over) { la.globalCompositeOperation = 'source-atop'; la.globalAlpha = o.over[1]; la.fillStyle = o.over[0]; la.fillRect(0, 0, W, H); la.globalAlpha = 1; la.globalCompositeOperation = 'source-over'; } cutout(la, W, H); if (o.gone) crumble(la, W, H, o.gone); x = Math.round(x * dpr) / dpr; gy = Math.round(gy * dpr) / dpr; cx.imageSmoothingEnabled = false;
  lb.setTransform(1, 0, 0, 1, 0, 0); lb.clearRect(0, 0, W + 2, H + 2); lb.drawImage(layA, 0, 0, W, H, 0, 0, W, H); lb.globalCompositeOperation = 'source-in'; lb.fillStyle = '#140a08'; lb.fillRect(0, 0, W, H); lb.globalCompositeOperation = 'source-over';
  cx.save(); cx.translate(x, gy); cx.globalAlpha = .42;
  cx.save(); cx.transform(1, 0, -.9, .2, 0, -1); cx.drawImage(layB, 0, 0, W, H, -ox / dpr, -oy / dpr, W / dpr, H / dpr); cx.restore(); cx.globalAlpha = .3; cx.fillStyle = '#140a08'; cx.beginPath(); cx.ellipse(6 * k, 0, 40 * k, 5 * k, 0, 0, 7); cx.fill(); cx.globalAlpha = 1;
  cx.drawImage(layA, 0, 0, W, H, -ox / dpr, -oy / dpr, W / dpr, H / dpr); cx.restore(); cx.imageSmoothingEnabled = true;
}
/* a body coming apart: pixels drop out from the top down */
function crumble(c, w, h, k) { const im = c.getImageData(0, 0, w, h), u = new Uint32Array(im.data.buffer); let a = h, z = 0; for (let i = 0; i < u.length; i++) if (u[i]) { const y = i / w | 0; if (y < a) a = y; z = y; } for (let i = 0; i < u.length; i++) if (u[i] && ((i * 2654435761 >>> 0) % 997) / 997 < k * 2.2 - ((i / w | 0) - a) / Math.max(1, z - a)) u[i] = 0; c.putImageData(im, 0, 0); }
function closeUp(f, x, y, z, t) { const W = stage.width, H = stage.height; if (layA.width < W || layA.height < H) { layA.width = layB.width = Math.max(W, layA.width); layA.height = layB.height = Math.max(H, layA.height); } la.setTransform(1, 0, 0, 1, 0, 0); la.clearRect(0, 0, W, H); la.setTransform(z * dpr, 0, 0, z * dpr, x * dpr, y * dpr); const lw = LW; LW = 1.2; drawFighter(la, f, { ...POSES.stand, lean: 0, aU: -8, bU: 4 }, t, ''); LW = lw; la.setTransform(1, 0, 0, 1, 0, 0); cutout(la, W, H); cx.imageSmoothingEnabled = false; cx.drawImage(layA, 0, 0, W, H, 0, 0, W / dpr, H / dpr); cx.imageSmoothingEnabled = true; }
const demo = [makeFoe(16, { n: 'a', arch: 'duelist', w: 'sword', look: { skin: SKINS[4], hair: 1, hairCol: HAIRC[0], eye: EYES[0], beard: 9, paint: 4, tunic: TUNICS[0], build: 1, scale: 1 } }, () => .5), makeFoe(20, { ...ARENAS[0].boss, sp: null })];
demo[0].gear = { weapon: 'sword1', shield: 'shield3', chest: 'chest0', boots: 'boots1', gloves: 'gloves2' }; demo[1].gear = { weapon: 'axe3', chest: 'chest0', boots: 'boots0', gloves: 'gloves1' };
const curArena = () => S.h && S.h.arena > 5 ? 'under' : ARENAS[S.h ? S.h.arena : 0].id;
function draw() {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (scr === 'battle' && B) return drawBattle();
  const g = gapBox(), gy = g.y + g.h - Math.min(40, g.h * .13), t = calm ? 0 : T, id = scr === 'title' ? 'volcano' : scr === 'arena' ? (arenaView() > 5 ? 'under' : ARENAS[arenaView()].id) : scr === 'shrine' ? 'under' : curArena(), tint = THEMES[id].tint;
  const sway = p => ({ ...p, aF: p.aF + Math.sin(t / 620) * 2, w: p.w + Math.sin(t / 620) * 2.5 });
  if (scr === 'title') {
    const y = vh * .77, s = Math.min(vw / 300, vh / 760) * 1.12; drawArena(cx, vw, vh, id, t, { gy: y, z: 1.15 });
    put(demo[1], vw * .75, y, s * .98, -1, sway(POSES.windupBig), 'mad', { tint, wound: .4 }); put(demo[0], vw * .25, y + 4, s, 1, sway(POSES.draw), 'mad', { tint, wound: .5 }); return;
  }
  if (scr === 'story') {
    const q = tale.p[Math.min(tale.i, tale.p.length - 1)], y = Math.min(vh * .6, g.y + g.h - 6), s = clamp((g.h - 30) / 240, .5, 1.7), ti = THEMES[q.a].tint, me = S.h || demo[0]; drawArena(cx, vw, vh, q.a, t, { gy: y, z: 1.25 });
    const bo = i => ({ look: { ...ARENAS[i].boss.look, scale: 1 }, gear: bossGear(i), ench: {} });
    if (q.who === 'army') for (const [dx, k, f] of [[.86, .62, demo[1]], [.14, .62, demo[0]], [.64, .7, { ...demo[1], gear: { ...demo[1].gear, helmet: 'helmet1', weapon: 'spear1', shield: 'shield2' } }], [.36, 1, me]]) put(f, vw * dx, y - (1 - k) * 60 * s, s * k, 1, sway(POSES.block), 'mad', { tint: ti, dim: k < 1 ? .45 : .1, wound: .3 });
    if (q.who === 'boss') put(bo(q.b), vw * .52, y, s * 1.06, -1, sway(POSES.idle), 'mad', { tint: ti, dim: .12 });
    if (q.who === 'you') put(me, vw * .5, y, s, 1, sway(q.t === 'The collar' ? POSES.kneel : POSES.stand), '', { tint: ti, wound: .6 });
    if (q.who === 'back') put({ ...me, gear: {} }, vw * .6, y, s * .8, 1, sway(POSES.walk1), '', { tint: ti, dim: .25 });
    if (q.who === 'foe') { put(bo(q.a === 'under' ? 3 : 0), vw * .76, y - 20, s * .84, -1, sway(POSES.idle), 'mad', { tint: ti, dim: .72 }); put(me, vw * .3, y, s, 1, sway(POSES.idle), 'mad', { tint: ti }); }
    return;
  }
  if (scr === 'grave' && tomb) { const y = g.y + g.h - 24, s = clamp(g.h / 260, .5, 1.3); drawArena(cx, vw, vh, tomb.won ? 'under' : ARENAS[Math.min(5, tomb.arena)].id, t, { gy: y }); cx.fillStyle = 'rgba(8,5,5,.5)'; cx.fillRect(0, 0, vw, vh); cx.fillStyle = '#3c0a08'; cx.beginPath(); cx.ellipse(vw * .5, y + 2, 120 * s, 13 * s, 0, 0, 7); cx.fill(); put({ ...tomb, bare: 1 }, vw * .62, y, s, 1, POSES.ko, 'ko', { tint: '#8c1712', wound: 1 }); return; }
  if (scr === 'create') { // close on the face, the way a coin portrait is cut
    const z = g.h / 80, f = { look: D.look, gear: {}, ench: {} }, x = vw / 2 + 4 * z; drawArena(cx, vw, vh, id, t, { gy: gy + g.h * .5, z: 1.9 }); cx.fillStyle = 'rgba(12,7,6,.42)'; cx.fillRect(0, 0, vw, vh); closeUp(f, x, g.y + g.h + 119 * z, z, t); return;
  }
  drawArena(cx, vw, vh, id, t, { gy, z: 1 });
  const s = clamp((g.h - 50) / 235, .4, 1.8);
  if (scr === 'arena') { const v = arenaView(), n = Math.floor(S.h.endless / 5) % 6, e = v < 6 ? ARENAS[v].boss.look : { ...ARENAS[n].boss.look, shade: 1 }; put({ look: { ...e, scale: 1 }, gear: bossGear(v < 6 ? v : n), ench: {} }, vw / 2, gy, s, -1, sway(POSES.idle), 'mad', { tint }); return; }
  let f = scr === 'stats' || scr === 'origin' ? { look: D.look, gear: { weapon: 'sword0', chest: 'chest0' }, ench: {} } : S.h; if (f) {
    if (preview && scr === 'market') f = { ...f, bare: 0, gear: { ...f.gear, [ITEMS[preview].slot]: preview } };
    if (scr === 'home') { const e = nextFoe(), es = s * .8; const q = pitFoe(); for (const [o, x, d] of [[e, .19, 1], [q, .81, -1]]) put({ ...o, look: { ...o.look, scale: Math.min(1.15, o.look.scale || 1) } }, vw * x, gy - 14 * s, es, d, sway(POSES.idle), 'mad', { tint, dim: .22 }); put(f, vw * .5, gy + 4, s, 1, sway(POSES.stand), '', { tint }); }
    else put(f, vw / 2, gy, s, 1, sway(POSES.stand), '', { tint });
  }
}
const bossG = {}; const bossGear = a => bossG[a] || (bossG[a] = ladderFoe(a, 4).gear);

let last = 0, drawn = 0;
function frame(now) {
  const dt = Math.min(100, now - last || 16); last = now; T += dt;
  tick(dt); if (B && scr === 'battle') Sound.tick(B.over !== null ? 0 : clamp(1 - Math.min(B.s[0].hp / B.s[0].d.hp, B.s[1].hp / B.s[1].d.hp), 0, 1), B.favour / 100); if (vw && now - drawn > 30) { drawn = now; draw(); }
  requestAnimationFrame(frame);
}

/* ---------- Shared pieces ---------- */
const SIGN = { show: 'star', showGo: 'strike', bout: 'strike', daily: 'sun', dayGo: 'strike', dayCopy: 'copy', fight: 'strike', pit: 'axe', train: 'strike', untrain: 'fast', reroll: 'dice', new: 'hero', fresh: 'hero', begin: 'fist', toStats: 'fist', toHome: 'next', saveLook: 'check', confirm: 'check', bare: 'hero', mirror: 'mirror', close: 'close', settings: 'menu', pause: 'pause', rand: 'dice', 'av:-1': 'prev', 'av:1': 'next', 'end:mercy': 'spare', 'end:finish': 'skull', code: 'scroll', copy: 'copy', loadCode: 'load', flee: 'flag', next: 'next', read: 'scroll', roll: 'grave', grave: 'grave',
  'go:title': 'prev', 'go:create': 'prev', 'go:origin': 'prev', 'go:hero': 'prev', 'go:home': 'home', 'go:shrine': 'shrine', 'leave:title': 'door', 'leave:home': 'home', 'leave:hero': 'fist', 'leave:market': 'market', 'leave:freed': 'broke', shop: 'market' };
const attrs = (a, v) => `data-a="${a}"${v !== '' ? ` data-v="${v}"` : ''}`, signOf = (a, v) => SIGN[a + ':' + v] || SIGN[a];
/* btn: a tablet with its sign first and a short word under or beside it. link: a bare sign with a small word. */
const btn = (a, label, cls = '', off = 0, v = '', sg = signOf(a, v)) => `<button class="btn ${cls}${sg ? ' has' : ''}" ${attrs(a, v)}${off ? ` aria-disabled="true" data-off="${esc(off)}"` : ''}>${sg ? ic(sg, /tall/.test(cls) ? 24 : 16) : ''}<span>${label}</span></button>`;
const link = (a, label, v = '', sg = signOf(a, v)) => `<button class="lk" ${attrs(a, v)}>${sg ? ic(sg) : ''}<span>${label}</span></button>`, bare = (a, label, v = '', sg = signOf(a, v)) => `<button class="ib" ${attrs(a, v)} aria-label="${label}">${ic(sg)}</button>`;
const num = n => n.toLocaleString('en'), price = (n, short) => `${ic('coin')}${short ? n.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 }) : num(n)}<i class="sr"> coins</i>`, soulP = n => `${ic('soul')}${n}<i class="sr"> souls</i>`;
const STATIC = { str: 'fist', att: 'target', def: 'shield', agi: 'wing', vit: 'hp', sta: 'rest', cha: 'cry', mag: 'magic', iq: 'eye' }, SLOTIC = { sword: 'strike', axe: 'axe', mace: 'mace', spear: 'spear', helmet: 'hero', chest: 'chest', gloves: 'fist', boots: 'boots', shield: 'shield', magic: 'magic', runes: 'rune', potions: 'potion' };
const collar = h => `<div class="collar" role="img" aria-label="${Math.min(6, h.arena)} of 6 links broken">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${i < h.arena ? 'off' : ''}">${ic(i < h.arena ? 'broke' : 'link')}</i>`).join('')}</div>`;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const top = () => { const h = S.h; return `<header><div class="who"><b>${esc(h.name)}</b><span>Level ${h.level}</span><i class="xp" style="--w:${h.xp / xpNeed(h.level) * 100}%"></i></div><div class="purse"><b>${price(h.coins, h.coins > 999999)}</b>${h.won ? `<b class="soul">${soulP(num(h.souls))}</b>` : ''}</div>${scr === 'home' ? bare('daily', 'Daily challenge') : ''}${bare('settings', 'Menu')}</header>`; };
const nav = () => `<nav>${[['home', 'Barracks'], ['arena', S.h.won ? 'Depths' : 'Arenas'], ...(S.h.won ? [['shrine', 'Shrine']] : []), ['market', 'Market'], ['hero', 'Fighter']].map(([k, n]) => `<button data-a="go" data-v="${k}"${scr === k ? ' aria-current="page"' : ''}>${ic(k === 'arena' && S.h.won ? 'depths' : k)}<span>${n}</span>${k === 'hero' && S.h.points ? `<sup>${S.h.points}</sup>` : ''}</button>`).join('')}</nav>`;
function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1900); }
function sheet(html, keep) { sheetEl.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; sheetEl.hidden = false; sheetEl.dataset.keep = keep ? 1 : ''; paintThumbs(sheetEl); }
const shut = () => { sheetEl.hidden = true; sheetEl.innerHTML = ''; };
const thumb = it => `<canvas class="th" width="37" height="37" data-it="${it.id}" aria-hidden="true"></canvas>`, sign = id => `<canvas class="th" width="37" height="37" data-sign="${id}" aria-hidden="true"></canvas>`;
function paintThumbs(root) { for (const k of root.querySelectorAll('canvas.th')) { const c = k.getContext('2d', { willReadFrequently: true }); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 37, 37); c.translate(18.5, 18.5); if (k.dataset.sign) { c.scale(.3, .3); drawSign(c, k.dataset.sign); } else { c.scale(.34, .34); drawItem(c, ITEMS[k.dataset.it], S.h && S.h.ench[k.dataset.it]); } c.setTransform(1, 0, 0, 1, 0, 0); cutout(c, 37, 37); } }
const row = (art, name, text, act, cls = '', at = '') => `<div class="item ${cls}"${at}>${art}<div><b>${name}</b><small>${text}</small></div>${act}</div>`;

/* ---------- Screens ---------- */
const HAIRN = ['Shaved', 'Cropped', 'Crest', 'Long', 'Topknot', 'Curls', 'Horsetail', 'Full curls', 'Ropes', 'Squared', 'Knotted', 'Fringed', 'Swept back', 'Plait', 'Receding', 'Mane', 'War braid', 'Waves'], BEARDN = ['None', 'Stubble', 'Full', 'Long', 'Moustache', 'Chin', 'Side whiskers', 'Plaited', 'Horseshoe', 'Trimmed', 'Goatee', 'Forked', 'Bushy', 'Ringed'], PAINTN = ['None', 'Red band', 'Tally bars', 'Blue stripe', 'Scar', 'Freckles', 'Black band', 'Claw paint', 'Woad spirals'], BUILDN = ['Lean', 'Athletic', 'Heavy'];
const NAMES = ['Maximo', 'Tindra', 'Orsa', 'Drusk', 'Kallia', 'Bront', 'Vesna', 'Rook', 'Sabina', 'Talos', 'Juno', 'Hark'];
const randLook = () => ({ skin: rnd(Math.random() < .25 ? ODD_SKINS : SKINS), hair: Math.floor(Math.random() * HAIRS), hairCol: rnd(HAIRC.slice(0, 9)), eye: rnd(EYES), beard: Math.floor(Math.random() * BEARDS), paint: Math.floor(Math.random() * MARKS), tunic: rnd(TUNICS), build: Math.floor(Math.random() * 3), scale: 1 });
const PRESET = { Bruiser: 'brute', Duelist: 'duelist', Guardian: 'tank', Sorcerer: 'mage' };
const left = () => (scr === 'stats' ? START_POINTS : S.h.points) - Object.values(alloc).reduce((a, b) => a + b, 0);
const SITE = '<a class="site" href="https://metehankaradeniz.com/" target="_blank" rel="noopener"><svg viewBox="186 218 708 644" aria-hidden="true"><path d="M186.375 562 L186.375 218 L340.375 218 L371.875 339 C373.208 343.333 375.125 350.5 377.625 360.5 C380.125 370.5 382.792 381.333 385.625 393 C388.458 404.667 391.042 415.5 393.375 425.5 L397.375 425.5 C399.042 418.167 401.125 409.417 403.625 399.25 C406.125 389.083 408.708 378.667 411.375 368 C414.042 357.333 416.375 347.667 418.375 339 L449.875 218 L598.375 218 L598.375 562 L492.875 562 L492.875 438 C492.875 424.667 492.958 410.917 493.125 396.75 C493.292 382.583 493.458 369.167 493.625 356.5 C493.792 343.833 493.875 333.333 493.875 325 L489.875 325 C488.875 331.667 487.458 339.5 485.625 348.5 C483.792 357.5 481.875 366.417 479.875 375.25 C477.875 384.083 475.875 391.833 473.875 398.5 L429.375 562 L346.875 562 L301.875 398.5 C300.208 391.833 298.292 384.083 296.125 375.25 C293.958 366.417 292.042 357.5 290.375 348.5 C288.708 339.5 287.208 331.833 285.875 325.5 L281.875 325.5 C282.208 333.833 282.542 344.333 282.875 357 C283.208 369.667 283.458 383 283.625 397 C283.792 411 283.875 424.667 283.875 438 L283.875 562 Z"/><polygon points="521.125,862 521.125,518 631.625,518 631.625,665 754.125,518 891.125,518 767.625,659.5 893.625,862 763.125,862 690.125,733.5 631.625,790 631.625,862"/></svg>metehankaradeniz.com</a>';
/* The captive named lacksea1 starts with the best of everything. */
function maxOut(h) {
  const top = MATS.length - 1; h.level = 999; h.points = 0; h.coins = 999999999; h.souls = 9999999;
  for (const [k] of STATS) h.stats[k] = 999;
  h.owned = Object.values(ITEMS).filter(i => !i.trophy).map(i => i.id); h.gear = { weapon: 'sword' + top }; for (const k in SLOTS) h.gear[k] = k + top;
  h.ench = { [h.gear.weapon]: 'leech' }; for (const k in SPELLS) h.spells[k] = k === 'rage' ? 1 : 3; for (const k in POTIONS) h.potions[k] = POTION_MAX;
}
const statRows = base => STATS.map(([k, n, d]) => { const a = alloc[k] || 0; return `<div class="stat">${ic(STATIC[k])}<div><b>${n}</b><small>${d}</small></div><button class="pm" data-a="minus" data-v="${k}" aria-label="Less ${n}" aria-disabled="${!a}">−</button><span class="v ${a ? 'gain' : ''}">${(base[k] || 1) + a}</span><button class="pm" data-a="plus" data-v="${k}" aria-label="More ${n}" aria-disabled="${left() < 1}">+</button></div>`; }).join('');
const arenaView = () => clamp(arenaView.v ?? S.h.arena, 0, S.h.won ? 6 : 5);
const nextFoe = () => S.h.arena < 6 ? ladderFoe(S.h.arena, S.h.rung) : endlessFoe(), endlessFoe = () => underFoe(S.h.endless);
const pitFoe = () => pit && Math.abs(pit.level - S.h.level) < 2 ? pit : (pit = makeFoe(Math.max(1, S.h.level - (Math.random() < .6 ? 1 : 0))));
const curses = f => f.curses && f.curses.length ? `<p class="dimmer">${f.curses.map(k => `<b class="soul">${CURSES[k].n}.</b> ${CURSES[k].d}.`).join('<br>')}</p>` : '';
/* Arena clash and pit fight, side by side. Numbers are theirs, coloured by whether they beat yours. */
const ODDS = o => o < .35 ? ['Poor', 'loss'] : o < .6 ? ['Even', 'gold'] : ['Good', 'gain'];
const ready = (f, rule = '') => { const h = S.h, f0 = [].concat(f)[0], k = JSON.stringify([rule, f0.name, f0.level, h.level, h.stats, h.gear, h.spells, h.ench, h.potions, h.boons, h.forge]); let c = ready.c.get(k); if (!c) { if (ready.c.size > 20) ready.c.clear(); c = { o: odds(h, f, rule), why: shortfall(h, f0) }; if (readOdds(h, f0) < .4) c.why.push('Battle IQ'); ready.c.set(k, c); } return c; }; ready.c = new Map();
const better = () => { const h = S.h, v = i => i ? i.ar || (i.lo + i.hi) / 2 : 0; return Object.values(ITEMS).some(i => !i.trophy && i.lv <= h.level && priceFor(h, i.cost) <= h.coins && !h.owned.includes(i.id) && (i.slot !== 'weapon' || h.stats.str >= h.stats.mag) && v(i) > v(ITEMS[h.gear[i.slot]]) * 1.1); };
const pitWins = () => Math.max(1, Math.ceil((xpNeed(S.h.level) - S.h.xp) / (xpGain(Math.max(1, S.h.level - 1)) * .5)));
const listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
function plight(f) { // what is wrong, in one sentence
  const { why } = ready(f); return why.length ? `Your ${listed(why)} ${why.length > 1 || why[0] === 'spells' ? 'are' : 'is'} too low for this fight.` : 'They are simply the stronger fighter today.';
}
const advice = () => { const n = pitWins(); return `Win ${n === 1 ? 'one pit fight' : `about ${n} pit fights`} to reach level ${S.h.level + 1}.`; };
function warning(f) {
  const { o } = ready(f), h = S.h, p = h.points ? `<button class="note" data-a="go" data-v="hero"><b>Spend ${h.points} points</b></button>` : '', m = o < .6 && better() ? `<button class="note" data-a="go" data-v="market"><b>Buy better gear</b></button>` : '';
  if (o >= .6) return p;
  return `<div class="warn">${ic('warn')}<div><b>${o < .35 ? `You are not ready for ${esc(f.name)}` : `${esc(f.name)} is an even match`}</b><p>${plight(f)} ${advice()}</p>${p || m ? `<div class="row">${p}${m}</div>` : ''}</div></div>`;
}
function half(title, f, pitf, extra = '') {
  const a = derive(S.h), b = derive(f), B2 = makeBattle(S.h, f), pc = n => Math.round(n * 100) + '%', [w, c] = ODDS(ready(f).o), hit = hitChance(B2, 0, 'strike'), hits = hitChance(B2, 1, 'strike'), m = mercy(S.h, f, { pit: pitf, lad: !pitf }), pay = Math.round(coinGain(f.level) * (pitf ? .5 : 1) * (f.boss ? 1.6 : 1) * (1 + .1 * (S.h.boons.greed || 0)));
  const r = (n, v, good) => `<div><dt>${n}</dt><dd class="${good === 0 ? '' : good > 0 ? 'gain' : 'loss'}">${v}</dd></div>`, cmp = (x, y) => Math.sign(x - y);
  return `<section class="half"><div class="hh"><h2>${title}</h2>${extra}</div><b>${esc(f.name)}</b><p class="dimmer">Level ${f.level}, ${TEMPER[f.temper || 0].toLowerCase()}</p><p class="odds">Chances <b class="${c}">${w}</b></p>
    <dl>${r('Fight', pitf ? 'Any time' : S.h.arena > 5 ? `Floor ${S.h.endless + 1}` : `${S.h.rung + 1} of ${ARENA_FIGHTS}`, 0)}${r('Health', b.hp, cmp(a.hp, b.hp))}${r('Armour', b.ar, cmp(a.ar, b.ar))}${r('Damage', `${b.lo}–${b.hi}`, cmp(a.lo + a.hi, b.lo + b.hi))}${r('You hit', pc(hit), hit < .65 ? -1 : 0)}${r('Hits you', pc(hits), hits > .8 ? -1 : 0)}${r('You read', pc(readOdds(S.h, f)), readOdds(S.h, f) < .42 ? -1 : 0)}${r('Mercy', pc(m), m < .85 ? -1 : 0)}${r('Purse', num(pay), 0)}</dl></section>`;
}
const rung = (mark, name, text, done, now) => `<li class="${done ? 'done' : now ? 'now' : ''}"><span class="mark">${mark}</span><div><b>${name}</b><p class="dimmer">${text}</p></div>${now ? btn('fight', 'Fight', 'lime') : `<span class="dimmer">${done ? 'Beaten' : ''}${done ? '' : ic('lock')}</span>`}</li>`;

let tale = { p: [], i: 0 }, tomb = null;
/* pages of story, then whatever comes after them */
function tell(p, end, sg, then) { tale = { p, i: 0, end, sg, then }; B = null; go('story'); }
const chapter = h => h.arena < 6 ? [{ a: ARENAS[h.arena].id, who: 'boss', b: h.arena, t: ARENAS[h.arena].n, p: CHAPTERS[h.arena] }] : [];
const offerTraining = () => sheet(`<h2>Tutorial match</h2><p>Old Hask has lived eleven years in the pit. Before they throw you in, he will show you every move. It takes about a minute, and nobody gets hurt badly.</p>${btn('train', 'Start the tutorial', 'lime big')}${link('untrain', 'Skip the tutorial')}`, 1);
/* What the last captive left behind. One thing only. */
function offerWill() {
  const d = S.dead[0], L = legacy(d), g = ['weapon', ...Object.keys(SLOTS)].map(s => ITEMS[d.gear[s]]).filter(i => i && i.t > 0);
  sheet(`<h2>${esc(d.name)} left something</h2><p>The one before you died at level ${d.level}. The guards let you keep one thing.</p><div class="list">${g.map(i => { const lv = Math.max(1, Math.round(MATS[i.t].lv * .6)); return row(thumb(i), esc(i.n), (i.hi ? `${i.lo}–${i.hi} damage` : `${i.ar} armour`) + (lv > 1 ? `. Needs level ${lv}` : ''), btn('will', 'Take', 'dark', 0, i.id, SLOTIC[i.cls || i.slot])); }).join('')}${row(`<span class="th sg">${ic('coin', 24)}</span>`, `${L.coins} coins`, 'Sewn into a coat', btn('will', 'Take', 'dark', 0, 'coins', 'coin'))}${row(`<span class="th sg">${ic('fist', 24)}</span>`, `${L.points} strength point${L.points > 1 ? 's' : ''}`, 'What they learned, told to you at night', btn('will', 'Take', 'dark', 0, 'points', 'fist'))}</div>`, 1);
}
const pays = (c, x) => `<dl class="sum"><div><dt>Coins</dt><dd class="gold">${num(c)}</dd></div><div><dt>Experience</dt><dd>${num(x)}</dd></div>`;
function showSheet() {
  const h = S.h, q = showNow(h), W = SHOWS[q.r], f = q.foes[0], [w, c] = ODDS(ready(q.foes, q.r).o), m = mercy(h, f), g = 1 + .1 * (h.boons.greed || 0), pl = Math.max(1, h.level - 1);
  sheet(`<h2>${W.n}</h2><p>${W.d}</p><div class="list">${q.foes.map(e => `<div class="item tip">${ic(q.r === 'grudge' ? 'skull' : SLOTIC[ITEMS[e.gear.weapon].cls], 24)}<div><b>${esc(e.name)}</b><small>Level ${e.level}, ${TEMPER[e.temper || 0].toLowerCase()}</small></div></div>`).join('')}</div>
    ${pays(Math.round(coinGain(f.level) * W.c * g), Math.round(xpGain(f.level) * W.x))}<div><dt>Chances</dt><dd class="${c}">${w}</dd></div></dl><p class="dimmer">${q.stake ? `Your stake is ${num(q.stake)} coins. ` : ''}${q.r === 'blood' ? 'You cannot die here.' : `If you fall, ${Math.round(m * 100)}% chance of mercy.`} A pit fight pays ${num(Math.round(coinGain(pl) * .5 * g))} coins and ${num(Math.round(xpGain(pl) * .5))} experience.</p>
    ${btn('showGo', q.stake ? `Bet ${num(q.stake)} and fight` : 'Fight', 'lime big')}${link('close', 'Not now')}`);
}
const dayText = q => q.i === 1 ? '1 opponent' : `${q.i} opponents`;
function daySheet() {
  const q = day(), f = dailyHero(q.d), e = dailyFoe(q.d, q.i);
  sheet(`<h2>Daily challenge</h2>${q.done ? `<p>You beat <b class="gold">${dayText(q)}</b> today. A new fighter and new opponents arrive tomorrow.</p>` : `<p>Today everyone fights as ${esc(f.name)}, level ${f.level}, against the same opponents in the same order. You get one attempt. Between fights you recover some health.</p><p class="dimmer">${q.i ? `You have beaten ${dayText(q)}. ` : ''}Next is ${esc(e.name)}, level ${e.level}. Your own captive is not at risk.</p>`}${q.best ? `<p class="dimmer">Your best day: ${q.best} beaten.</p>` : ''}${q.done ? btn('dayCopy', 'Copy result', 'dark') : btn('dayGo', q.i ? 'Continue' : 'Begin', 'lime big')}${link('close', 'Close')}`);
}
const dayRow = () => { const q = day(); return `<button class="strip" data-a="daily">${ic('sun')}<span><b>Daily challenge</b><small>${q.done ? `Done. You beat ${dayText(q)}` : q.i ? `${dayText(q)} beaten so far` : 'Not played today'}</small></span>${ic('next')}</button>`; };
const word = w => w.map(r => `<p class="news">${ic(r.k === 'ally' ? 'spare' : 'skull')}<span><b>${esc(r.n)}</b>, whom you spared, ${r.k === 'ally' ? 'will speak for you when you fall.' : 'wants to fight you again. See the special fight.'}</span></p>`).join('');
const spared = h => h.riv.length ? `<h2>People you spared</h2><div class="list">${h.riv.map(r => `<div class="item tip">${ic(r.w ? 'rest' : r.k === 'ally' ? 'spare' : 'skull', 24)}<div><b>${esc(r.n)}</b><small>${r.w ? 'Nobody has heard from them yet' : r.k === 'ally' ? 'Will speak for you when you fall' : 'Is training to beat you'}</small></div></div>`).join('')}</div>` : '';
function camp() { const h = S.h; if (h && h.train && S.will && S.dead[0]) return offerWill(); if (h && h.train) return offerTraining(); if (h && h.arena < 6 && h.seen < h.arena) { h.seen = h.arena; save(); return tell(chapter(h), 'To the barracks', 'home', () => go('home')); } go('home'); }
const span = m => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
function record(h) {
  const r = h.rec, rows = [['strike', 'Fights won', num(h.wins)], ['flag', 'Fights lost', num(h.losses) + (r.yield ? `, ${r.yield} by yielding` : '')], ['skull', 'Killed', num(r.kill)], ['spare', 'Spared', num(r.spare)], ['cry', 'Died of your war cry', num(r.terror)], ['power', 'Hardest blow', num(r.big)], ['target', 'Critical hits', num(r.crit)], ['axe', 'Damage dealt', num(r.dealt)], ['shield', 'Damage taken', num(r.taken)], ['taunt', 'Taunts landed', num(r.taunt)], ['coin', 'Coins earned', num(r.earned)], ['market', 'Coins spent', num(r.spent)], ...(h.won ? [['depths', 'Deepest floor', num(h.best)]] : []), ['rest', 'Time in the arena', span(r.mins)]];
  return `<dl class="rec">${rows.map(([i, n, v]) => `<div>${ic(i)}<dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function graveScreen(h) {
  const top3 = STATS.map(([k, n]) => [k, n, h.stats[k]]);
  return `<header>${bare('go', 'Back', 'title')}<i class="grow"></i>${S.dead.length > 1 ? link('roll', 'The dead') : ''}</header><div class="gap" style="flex:.62 1 0"></div><div class="panel scroll"><div><h2 class="dead">${esc(h.name)}</h2><p>Soldier of ${HOMES[h.home].n}. Level ${h.level}. ${h.won ? 'Died free.' : `Died with ${6 - h.arena} link${h.arena === 5 ? '' : 's'} left on the collar.`}</p><p class="dimmer">Killed by ${esc(h.by)}${h.at ? ' in ' + esc(h.at) : ''}.</p></div>${collar(h)}${record(h)}
    <h2>Strengths</h2><div class="eight">${top3.map(([k, n, v]) => `<div>${ic(STATIC[k])}<b>${v}</b><small>${n}</small></div>`).join('')}</div>
    <h2>Carried</h2><div class="kit">${['weapon', ...Object.keys(SLOTS)].map(s => ITEMS[h.gear[s]]).filter(Boolean).map(i => `<div>${thumb(i)}<small>${esc(i.n)}</small></div>`).join('')}</div></div><div class="foot">${S.will && h === S.dead[0] ? `<p class="dimmer">Your next captive may keep one thing ${esc(h.name)} left behind.</p>` : ''}${btn('new', 'New captive', 'lime big')}</div>`;
}

const SCREENS = {
  title: () => `<h1 class="logo">Dust &amp;<br>Daggers</h1><div class="gap"></div><div class="start">${S.h ? btn('go', esc(S.h.name), 'lime big', 0, 'home', 'strike') : btn('new', 'Enter the arena', 'lime big', 0, '', 'strike')}<div class="links">${S.h ? link('new', 'New captive') : ''}${S.dead.length ? link('roll', 'The dead') : ''}${link('daily', 'Daily challenge')}</div>${SITE}</div>`,
  origin: () => `<header>${bare('go', 'Back', 'create')}<h2 class="grow">Where were you taken from?</h2></header><div class="gap" style="flex:.5 1 0"></div><div class="panel scroll"><div class="homes" role="radiogroup" aria-label="Homeland">${HOMES.map((q, i) => `<button role="radio" aria-checked="${D.home === i}" data-a="home" data-v="${i}">${ic(STATIC[q.k])}<span><b>${q.n}</b><small>${q.d}</small></span><em>+${HOME_BONUS} ${STATS.find(s => s[0] === q.k)[1]}</em></button>`).join('')}</div></div><div class="foot">${btn('toStats', 'Choose strengths', 'lime big')}</div>`,
  story: () => { const q = tale.p[tale.i], last = tale.i === tale.p.length - 1; return `<header>${tale.i ? bare('back', 'Previous page', '', 'prev') : '<i></i>'}<i class="grow"></i>${last ? '' : link('skip', 'Skip', '', 'fast')}</header><div class="gap"></div><div class="tale"><h2>${esc(q.t)}</h2><p>${esc(q.p)}</p>${btn('next', last ? tale.end : 'Go on', 'lime big', 0, '', last ? tale.sg : 'next')}</div>`; },
  grave: () => graveScreen(tomb),
  create: () => { const L = D.look, sw = (k, a) => `<div class="sw">${a.map((c, i) => `<button style="--c:${c}" data-a="look" data-k="${k}" data-v="${c}" aria-label="Colour ${i + 1}" aria-pressed="${L[k] === c}"></button>`).join('')}</div>`, st = (k, a) => `<div class="step"><button data-a="cyc" data-k="${k}" data-v="-1" data-n="${a.length}" aria-label="Previous">‹</button><span>${a[L[k]]}</span><button data-a="cyc" data-k="${k}" data-v="1" data-n="${a.length}" aria-label="Next">›</button></div>`, opt = (n, h) => `<div class="opt"><span>${n}</span>${h}</div>`;
    return `<header>${bare('go', 'Back', D.edit ? 'hero' : 'title', 'prev')}<div class="grow"></div>${bare('rand', 'Random face')}</header><div class="gap" style="flex:.95 1 0"></div>
    <div class="panel scroll"><div class="opt"><label for="heroName">Name</label><input id="heroName" maxlength="14" autocomplete="off" value="${esc(D.name)}"></div>${opt('Skin', sw('skin', [...SKINS, ...ODD_SKINS, ...(S.h && S.h.won ? SOUL_SKINS : [])]))}${opt('Hair', st('hair', HAIRN))}${opt('Hair colour', sw('hairCol', HAIRC))}${opt('Beard', st('beard', BEARDN))}${opt('Eyes', sw('eye', EYES))}${opt('Marks', st('paint', PAINTN))}${opt('Build', st('build', BUILDN))}${opt('Cloth', sw('tunic', TUNICS))}</div>
    <div class="foot">${D.edit ? btn('saveLook', 'Keep this face', 'lime big') : btn('go', 'Choose homeland', 'lime big', 0, 'origin', 'next')}</div>`; },
  stats: () => `<header>${bare('go', 'Back', 'origin')}</header><div class="gap" style="flex:.6 1 0"></div><div class="panel scroll"><div class="row"><h2 class="grow">Strengths</h2><span class="pts"><b>${left()}</b> points left</span></div><div class="tabs">${Object.keys(PRESET).map(k => `<button data-a="preset" data-v="${k}">${ic({ Bruiser: 'power', Duelist: 'strike', Guardian: 'shield', Sorcerer: 'magic' }[k])}<span>${k}</span></button>`).join('')}</div><div>${statRows({ [HOMES[D.home].k]: 1 + HOME_BONUS })}</div></div>
    <div class="foot">${btn('begin', 'Take the collar', 'lime big', left() ? `Spend all ${START_POINTS} points first` : 0)}</div>`,
  home: () => { const f = nextFoe(), q = pitFoe(), h = S.h, d = derive(h), sp = showNow(h), me = (i, n, v) => `<div>${ic(i)}<dt class="sr">${n}</dt><dd>${v}</dd></div>`;
    return top() + `<div class="gap"></div><div class="panel">${h.arena > 5 ? '' : collar(h)}${warning(f)}<dl class="mine" aria-label="Your strength">${me('hp', 'Health', d.hp)}${me('shield', 'Armour', d.ar)}${me('strike', 'Damage', `${d.lo}–${d.hi}`)}</dl>
    <div class="halves">${half('Arena clash', f, 0)}${half('Pit fight', q, 1, bare('reroll', 'Another pit opponent'))}</div>
    ${f.tip && h.arena < 6 ? `<p class="dimmer">${f.tip}</p>` : ''}${curses(f)}${sp.ready ? '' : `<p class="dimmer center">Special fight after ${h.show.w} more fight${h.show.w > 1 ? 's' : ''}</p>`}${dayRow()}</div><div class="foot halves">${sp.ready ? `<button class="special" data-a="show">${ic(sp.r === 'grudge' ? 'skull' : 'star')}<span>Special fight: ${SHOWS[sp.r].n}</span></button>` : ''}${btn('fight', 'Arena clash', 'lime')}${btn('pit', 'Pit fight', 'lime')}</div>` + nav(); },
  arena: () => { if (arenaView() > 5) return underScreen(); const v = arenaView(), A = ARENAS[v], h = S.h; return top() + `<div class="gap" style="flex:.75 1 0"></div><div class="panel scroll">
    <div class="turn">${v ? bare('av', 'Previous arena', '-1') : '<i></i>'}<div><h2>${A.n}</h2><p class="dimmer">${A.d}</p></div>${v < (h.won ? 6 : 5) ? bare('av', 'Next arena', '1') : '<i></i>'}</div>
    <ol class="ladder">${[...A.foes, A.boss.n].map((n, i) => rung(ROMAN[i], n, `${i === A.foes.length ? A.boss.title + ', level' : 'Level'} ${ladderLevel(v, i)}`, v < h.arena || (v === h.arena && i < h.rung), v === h.arena && i === h.rung)).join('')}</ol>
    ${v <= h.arena ? '' : `<p class="dimmer">Closed until you beat ${ARENAS[v - 1].boss.n}.</p>`}</div>` + nav(); },
  market: () => { const h = S.h, tabs = [['sword', 'Weapons'], ['chest', 'Armour'], ['magic', 'Spells'], ['runes', 'Runes'], ['potions', 'Potions']], isW = !!WCLASS[tab], isA = !!SLOTS[tab], main = isW ? 'sword' : isA ? 'chest' : tab;
    const sub = isW ? Object.entries(WCLASS).map(([k, c]) => [k, c.n]) : isA ? Object.entries(SLOTS).map(([k, c]) => [k, k === 'chest' ? 'Body' : c.n]) : null, poor = c => h.coins < c ? `You need ${num(c - h.coins)} more coins` : 0; let body = '';
    if (isW || isA) { const cur = ITEMS[h.gear[isW ? 'weapon' : tab]], tr = h.owned.map(i => ITEMS[i]).filter(i => i.trophy && (isW ? i.cls === tab : i.slot === tab)), base = MATS.map((m, t) => ITEMS[tab + t]).filter(i => i.lv <= h.level || i.t <= tierFor(h.level) + 1 || h.owned.includes(i.id));
      body = (isW ? `<p class="dimmer">${WCLASS[tab].trait}. Tap to try on.</p>` : '<p class="dimmer">Tap to try on.</p>') + [...tr, ...base.reverse()].map(i => itemRow(i, cur)).join(''); }
    else if (tab === 'magic') body = Object.entries(SPELLS).map(([id, s]) => { const r = h.spells[id] || 0, c = r < 3 && priceFor(h, spellCost(id, r)); return row(sign(id), s.n + (r ? ` ${ROMAN[r - 1]}` : ''), `${s.d}${id === 'rage' ? '' : `. Power ${spellPower({ ...h, spells: { [id]: Math.max(1, r) } }, id)}`}, ${manaCost(h, id)} mana, ${SPELL_WAIT[id]} turn${SPELL_WAIT[id] > 1 ? 's' : ''} to recover`, h.level < s.lv ? `<span class="dimmer lv">${ic('lock')}Level ${s.lv}</span>` : r > 2 || (id === 'rage' && r) ? '<span class="dimmer">Mastered</span>' : btn('spell', price(c), 'dark', poor(c), id), h.level < s.lv ? 'lock' : ''); }).join('');
    else if (tab === 'runes') { const w = ITEMS[h.gear.weapon], c = priceFor(h, enchCost(w)); body = `<p class="dimmer">Cut a rune into your ${esc(w.n)}. A new rune replaces the old one.</p>` + Object.entries(ENCH).map(([id, e]) => row(sign(id), e.n, e.d, h.ench[w.id] === id ? '<span class="dimmer">Cut</span>' : btn('rune', price(c), 'dark', poor(c), id))).join(''); }
    else body = Object.entries(POTIONS).map(([id, p]) => { const c = priceFor(h, p.cost + h.level * 4), n = h.potions[id]; return row(sign(id), p.n, `${p.d}. You carry ${n} of ${POTION_MAX}`, btn('potion', price(c), 'dark', n >= POTION_MAX ? 'You cannot carry more' : poor(c), id)); }).join('');
    return top() + `<div class="gap" style="flex:.66 1 0"></div><div class="panel scroll"><div class="tabs main">${tabs.map(([k, n]) => `<button data-a="tab" data-v="${k}" aria-pressed="${main === k}">${ic(SLOTIC[k])}<span>${n}</span></button>`).join('')}</div>${sub ? `<div class="tabs">${sub.map(([k, n]) => `<button data-a="tab" data-v="${k}" aria-pressed="${tab === k}" aria-label="${n}">${ic(SLOTIC[k])}</button>`).join('')}</div>` : ''}<div class="list">${body}</div></div>` + nav(); },
  hero: () => { const h = S.h, f = { ...h, stats: Object.fromEntries(STATS.map(([k]) => [k, h.stats[k] + (alloc[k] || 0)])) }, d = derive(f), was = derive(h), cell = (n, a, b, s = '') => `<div><dt>${n}</dt><dd class="${a > b ? 'gain' : ''}">${a}${s}</dd></div>`, cha = f.stats.cha;
    return top() + `<div class="gap" style="flex:.6 1 0"></div><div class="panel scroll"><div class="row"><h2 class="grow">Strengths</h2><span class="pts"><b>${left()}</b> points left</span></div><div>${statRows(h.stats)}</div>${Object.keys(alloc).some(k => alloc[k]) ? btn('confirm', 'Confirm', 'lime big') : h.points ? '' : `<p class="dimmer">${num(xpNeed(h.level) - h.xp)} experience to level ${h.level + 1}, which gives ${LEVEL_POINTS} points.</p>`}
    <dl class="sum">${cell('Health', d.hp, was.hp)}${cell('Armour', d.ar, was.ar)}<div><dt>Damage</dt><dd class="${d.lo > was.lo ? 'gain' : ''}">${d.lo}–${d.hi}</dd></div>${cell('Stamina', d.st, was.st)}${cell('Mana', d.mp, was.mp)}${cell('Critical', Math.round(d.crit * 100), Math.round(was.crit * 100), '%')}</dl>
    <p class="dimmer">${cha >= CRY_CHA ? `War cry: about ${cryPower({ f })} damage through armour, and it kills outright below ${Math.round(cryKill({ f }) * 100)}% health.` : `War cry unlocks at ${CRY_CHA} charisma. It wounds through armour and can kill outright.`}</p>
    <h2>Gear</h2><div class="list">${['weapon', ...Object.keys(SLOTS)].map(s => { const i = ITEMS[h.gear[s]]; return row(i ? thumb(i) : '<span class="th"></span>', i ? itemName(i) : `No ${SLOTS[s].n.toLowerCase()}`, i ? itemStat(i) + (h.ench[i.id] ? `, ${ENCH[h.ench[i.id]].n.toLowerCase()}` : '') : 'Bare', bare('shop', 'Change', i && i.cls || (s === 'weapon' ? 'sword' : s), 'market')); }).join('')}</div>
    <div class="row wrap">${btn('mirror', 'Face', 'dark')}${h.gear.helmet ? btn('bare', h.bare ? 'Show helmet' : 'Hide helmet', 'dark') : ''}${btn('read', 'Your story', 'dark')}${btn('train', 'Tutorial', 'dark')}</div>${spared(h)}<h2>Record</h2>${record(h)}</div>` + nav(); },
  battle: () => '',
};
function underScreen() {
  const h = S.h, base = h.endless - h.endless % 5;
  return top() + `<div class="gap" style="flex:.75 1 0"></div><div class="panel scroll"><div class="turn">${bare('av', 'Previous arena', '-1')}<div><h2>The Underworld</h2><p class="dimmer">Deepest floor beaten: ${h.best}</p></div><i></i></div>
    <ol class="ladder">${[0, 1, 2, 3, 4].map(i => { const fl = base + i, q = underFoe(fl); return rung(fl + 1, esc(q.name), `${q.boss ? 'Shade of a champion, level' : 'Level'} ${q.level}, ${soulGain(fl)} souls${q.curses.length ? '. ' + q.curses.map(k => CURSES[k].n).join(', ') : ''}`, fl < h.endless, fl === h.endless); }).join('')}</ol>
    <p class="dimmer">Beat the shade on floor ${base + 5} to keep your ground. Die before that and you wake on floor ${base + 1}.</p>${btn('go', 'Spend souls at the shrine', 'dark', 0, 'shrine')}</div>` + nav();
}
SCREENS.shrine = () => {
  const h = S.h, soul = soulP, poor = c => h.souls < c ? `You need ${c - h.souls} more souls` : 0;
  return top() + `<div class="gap" style="flex:.55 1 0"></div><div class="panel scroll"><div><h2>Soul shrine</h2><p class="dimmer">Paid for in the dead. Everything here is permanent and can be raised again.</p></div>
    <div class="list">${Object.entries(BOONS).map(([k, b]) => { const r = h.boons[k] || 0, c = boonCost(h, k); return row(sign(k), b.n + (r ? ` ${r}` : ''), b.d, b.max && r >= b.max ? '<span class="dimmer">Mastered</span>' : btn('boon', soul(c), 'dark', poor(c), k)); }).join('')}</div>
    <div><h2>Soulforge</h2><p class="dimmer">Each reinforcement makes a piece 7% stronger.</p></div><div class="list">${['weapon', ...Object.keys(SLOTS)].map(s => ITEMS[h.gear[s]]).filter(Boolean).map(i => { const c = forgeCost(h, i.id); return row(thumb(i), itemName(i), `${itemStat(i)}. Also costs ${num(c.coins)} coins`, btn('forge', soul(c.souls), 'dark', poor(c.souls) || (h.coins < c.coins ? `You need ${num(c.coins - h.coins)} more coins` : 0), i.id)); }).join('')}</div></div>` + nav();
};
const itemName = i => esc(i.n) + (S.h.forge[i.id] ? ` +${S.h.forge[i.id]}` : ''), eff = i => { const m = forgeMul(S.h, i.id); return i.hi ? { lo: Math.round(i.lo * m), hi: Math.round(i.hi * m) } : { ar: Math.round(i.ar * m) }; };
const itemStat = i => { const e = eff(i); return i.hi ? `${e.lo}–${e.hi} damage` : `${e.ar} armour`; };
function itemRow(i, cur) {
  const h = S.h, own = h.owned.includes(i.id), on = cur && cur.id === i.id, c = priceFor(h, i.cost), val = q => { const e = eff(q); return e.ar ?? (e.lo + e.hi) / 2; }, df = Math.round(val(i) - (cur ? val(cur) : 0)), need = heirLevel(h, i), lock = own ? h.level < need : h.level < i.lv;
  const act = on ? '<span class="dimmer">In use</span>' : own && lock ? `<span class="dimmer lv">${ic('lock')}Level ${need}</span>` : own ? `<span class="pair">${btn('equip', 'Equip', 'lime', 0, i.id, SLOTIC[i.cls || i.slot])}${h.heir === i.id ? '' : link('sell', `Sell ${num(Math.floor(i.cost * .5))}`, i.id, 'coin')}</span>` : lock ? `<span class="dimmer lv">${ic('lock')}Level ${i.lv}</span>` : btn('buy', price(c), 'dark', h.coins < c ? `You need ${num(c - h.coins)} more coins` : 0, i.id);
  return row(thumb(i), itemName(i), `${itemStat(i)}${i.block ? `, ${Math.round(i.block * 100)}% block` : ''}${on || !df ? '' : ` <span class="${df > 0 ? 'gain' : 'loss'}">${df > 0 ? '+' : '−'}${Math.abs(df)}</span>`}${h.heir === i.id ? '<br>Left by the last captive' : i.trophy ? '<br>Taken from a champion' : ''}`, act, `${on ? 'on' : ''} ${lock ? 'lock' : ''}`, ` data-a="try" data-v="${i.id}"`);
}
function render(keep) {
  const sc = ui.querySelector('.scroll'), y = keep && sc ? sc.scrollTop : 0, tb = keep ? [...ui.querySelectorAll('.tabs')].map(e => e.scrollLeft) : [];
  const fk = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset : {}, sel = fk.a && ui.contains(document.activeElement) ? `[data-a="${fk.a}"]${fk.v ? `[data-v="${fk.v}"]` : ''}${fk.k ? `[data-k="${fk.k}"]` : ''}` : '';
  ui.innerHTML = SCREENS[scr](); ui.dataset.s = scr; paintThumbs(ui);
  const now = !keep && ui.querySelector('.ladder .now'), bx = now && now.closest('.scroll'); if (bx) { const n = now.getBoundingClientRect(); bx.scrollTop += n.top - bx.getBoundingClientRect().top - n.height * 1.7; } // the ladder opens on your next fight
  if (keep) { const n = ui.querySelector('.scroll'); if (n) n.scrollTop = y; ui.querySelectorAll('.tabs').forEach((e, i) => e.scrollLeft = tb[i] || 0); if (sel) { const e = ui.querySelector(sel); if (e) e.focus({ preventScroll: true }); } }
}
function go(s) { scr = s; alloc = {}; preview = null; arenaView.v = undefined; shut(); render(); }

/* ---------- Battle ---------- */
const U = 86; let act2 = [], cam = { x: 6, z: .8 }, pickRes = null;
const LINES = ['On your knees, dog!', 'I have buried better than you.', 'Your mother will not know the body.', 'Who sent me a corpse to fight?', 'Bleed quietly.', 'They will sell your teeth tonight.', 'Look at me. I am the last thing you see.', 'Come and die!'];
/* Taunts are danced, not spoken politely. Each is a loop of poses with its beat in milliseconds. */
const DANCES = [
  [[pz(-14, -10, -70, -100, 200, 70, 100, 30, -14, -20, -30), 170], [pz(16, 6, -50, -20, 150, 60, 20, 24, -20, -26, -40), 150], [pz(-16, -12, -70, -100, 200, 70, 100, 30, -14, -20, -30), 170], [pz(18, 6, -50, -20, 150, 60, 20, 24, -20, -26, -40), 150], [pz(-16, -14, -80, -110, 210, 80, 110, 28, -10, -20, -30), 260]], // hips
  [[pz(-4, -8, 150, 190, 230, 160, 200, 60, -30, -6, -10), 210], [pz(6, 4, 170, 150, 160, 130, 160, 8, 0, -44, -100), 210], [pz(-4, -8, 150, 200, 240, 165, 205, 64, -34, -6, -10), 210], [pz(6, 4, 175, 150, 160, 130, 155, 8, 0, -48, -106), 210], [pz(-6, -14, 165, 175, 180, 150, 175, 16, 0, -16, -22), 240]], // stamping reel
  [[pz(24, -20, 30, 10, 60, 50, 20, 58, -26, -52, -8), 230], [pz(8, -14, -30, 110, 160, 70, 140, 58, -26, -52, -8), 150], [pz(26, -22, 30, 10, 60, 50, 20, 60, -28, -54, -8), 170], [pz(8, -14, -30, 110, 160, 70, 140, 58, -26, -52, -8), 150], [pz(-6, -20, 140, 100, 90, 120, 90, 50, -16, -44, -14), 330]], // low war dance
  [[pz(-6, -8, -26, 50, 120, 92, 96, 22, 0, -14, -26), 240], [pz(-6, -4, -26, 50, 120, 96, 170, 22, 0, -14, -26), 160], [pz(-6, -8, -26, 50, 120, 92, 96, 22, 0, -14, -26), 160], [pz(-6, -4, -26, 50, 120, 96, 170, 22, 0, -14, -26), 160], [pz(-12, -14, -70, -30, 40, 100, 80, 22, 0, -14, -26), 340]], // beckon, then arms wide
];
function startFight(foe, mode, opt = {}) {
  const h = S.h; B = makeBattle(h, foe, mode === 'train' ? () => .3 : Math.random, opt); B.mode = mode; B.queue = opt.queue || []; B.stake = opt.stake || 0; B.step = 0; const t0 = Date.now(); B.mins = () => Math.max(1, Math.min(30, Math.round((Date.now() - t0) / 60000))); B.arena = mode === 'daily' ? ARENAS[day().i % 6].id : mode === 'pit' ? ARENAS[h.arena > 5 ? h.wins % 6 : h.arena].id : curArena(); B.before = h.level;
  act2 = B.s.map((s, i) => ({ pose: { ...POSES.idle }, name: 'idle', x: s.x + (i ? 5 : -5), mood: '', white: 0, tint: '', b: { hp: s.hp, ar: s.ar, st: s.st, mp: s.mp } }));
  parts = []; texts = []; shots = []; arcs = []; freeze = 0; slowT = 0; dusk = 0; tweens = []; stains = []; waves = []; gibs = []; cam = { x: 6, z: .7 }; scr = 'battle'; ui.dataset.s = 'battle'; shut();
  const sd = (s, i) => `<div class="side s${i}"><div class="nm"><b>${esc(s.f.name)}</b></div><div class="bar hp"><i id="hp${i}"></i><em id="hpt${i}"></em></div><div class="bar ar"><i id="ar${i}"></i><em id="art${i}"></em></div><div class="bar st"><i id="st${i}"></i></div>${Object.keys(s.f.spells).length ? `<div class="bar mp"><i id="mp${i}"></i></div>` : ''}<div class="fxs" id="fx${i}"></div></div>`;
  ui.innerHTML = `<div class="hud">${sd(B.s[0], 0)}${sd(B.s[1], 1)}</div><div class="mob"><span id="favt"></span><div class="bar"><i id="fav"></i></div>${bare('pause', 'Pause')}</div><div class="gap"></div><div class="acts wait" id="acts"></div>`;
  bars(); actions(); Sound.setFight(true); fightLoop(B);
}
const FXN = { burn: 'Burning', venom: 'Poisoned', stun: 'Helpless', rattle: 'Shaken', rage: 'Enraged', guard: 'On guard', open: 'Off balance' };
const PLAN = { quick: 'a Quick blow', strike: 'a Strike', power: 'a Power blow', charge: 'a Charge', fwd: 'them to step closer', back: 'them to fall back', rest: 'them to rest', guard: 'them to guard', taunt: 'a taunt', cry: 'a war cry', push: 'a push', spell: 'magic', potion: 'them to drink' }, PLANIC = { spell: 'magic', special: 'crown', guard: 'shield' };
const telling = r => `<p class="read">${ic(PLANIC[r.k] || r.k)}<span>You expect ${r.k === 'special' ? esc(B.s[1].f.spn) : PLAN[r.k]}</span><em>${Math.round(r.p * 100)}% sure</em></p>`;
const MOOD = n => n >= 80 ? 'The crowd roars' : n >= 55 ? 'The crowd is with you' : n >= 25 ? 'The crowd watches' : 'The crowd is bored';
function bars(sn, fav) {
  B.s.forEach((s, i) => {
    const v = sn ? sn[i] : s; for (const k of ['hp', 'ar', 'st', 'mp']) { const e = document.getElementById(k + i); if (e) e.parentNode.style.setProperty('--w', e.style.width = clamp(v[k] / Math.max(1, k === 'ar' ? Math.max(s.d.ar, 40) : s.d[k]) * 100, 0, 100) + '%'); const n = document.getElementById(k + 't' + i); if (n) n.textContent = v[k]; }
    const x = document.getElementById('fx' + i); if (x) x.textContent = Object.keys(v.fx || {}).filter(k => FXN[k]).map(k => FXN[k]).join(', ');
  });
  const f = document.getElementById('fav'); if (f) { f.style.width = (fav ?? B.favour) + '%'; document.getElementById('favt').textContent = MOOD(fav ?? B.favour); }
}
function hintFor(o) {
  const me = B.s[0], foe = B.s[1], D = dist(B);
  if (B.surge) return 'The crowd is roaring. Your next hit will be a critical.';
  if (foe.fx.stun) return `${esc(foe.f.name)} is helpless. Strike.`;
  if (o.cry && foe.hp <= foe.d.hp * cryKill(me) * (foe.f.boss ? .5 : 1)) return 'They are breaking. A war cry could stop their heart.';
  if (dist(B) <= me.d.reach + 5 && (o.power || o.charge) && foe.ar + foe.hp <= me.d.lo * 1.1) return 'One full-force blow would kill them outright. A lighter one leaves them alive.';
  if (me.st < 13) return 'You are worn out. Rest to get stamina back.';
  if (foe.fx.open) return 'They are off balance. Your next hit does far more.';
  if (me.hp < me.d.hp * .3) return 'You are badly hurt. Heal, or finish it fast.';
  const rk = B.read && B.read.k; if (['power', 'charge', 'special'].includes(rk)) return 'If you are right, Guard softens it' + (rk === 'special' ? '.' : ' and throws them off balance.'); if (rk === 'guard' && o.push) return 'If you are right, a Push breaks their guard.'; if (['rest', 'potion', 'taunt'].includes(rk) && o.power) return 'If you are right, this is the moment to hit hard.';
  if (D > me.d.reach + .01) return o.charge ? 'Out of reach. Step closer, or charge in for a big hit.' : 'Too far to hit. Step closer.';
  if (o.push && nearWall(B, 1)) return 'Their back is to the wall. A push would slam them into it.';
  return foe.ar > 0 ? 'Their armour soaks up most damage until it breaks.' : 'Their armour is gone. Every hit draws blood.';
}
function actions(on) {
  const o = options(B, 0), L = B.mode === 'train' ? LESSONS[B.step] : null, me = B.s[0], pc = k => Math.round(hitChance(B, 0, k) * 100) + '%', near = dist(B) <= me.d.reach + .01, el = $('#acts'); if (!el) return;
  if (L) for (const k in o) o[k] = k === L.k;
  const a = (k, n, cls, sub, why, cost) => `<button class="act ${cls}${on && L && L.k === k ? ' teach' : ''}" data-a="act" data-v="${k}"${o[k] ? '' : ` aria-disabled="true" data-off="${L ? 'Hask shakes his head. Do as he says first.' : why}"`} aria-label="${n}${sub ? ', ' + sub : ''}">${ic(k === 'guard' ? 'shield' : k, cls ? 24 : 16)}<b>${n}</b>${sub ? `<small>${sub}</small>` : ''}${cost ? `<i style="--c:${cost / me.d.st * 100}%"></i>` : ''}</button>`, tired = 'Not enough stamina';
  el.className = 'acts' + (on ? '' : ' wait');
  el.innerHTML = `${on && B.read ? telling(B.read) : '<p class="read"></p>'}<p class="hint">${on ? L ? L.t : hintFor(o) : ''}</p><div class="r a">${near ? a('quick', 'Quick', 'atk', pc('quick') , tired, 8) + a('strike', 'Strike', 'atk', pc('strike') , tired, 13) + a('power', 'Power', 'atk', pc('power') , tired, 22) : a('fwd', 'Advance', 'atk', '', me.st < 4 ? tired : 'You are face to face', 4) + a('charge', 'Charge', 'atk', pc('charge') , me.st < 20 ? tired : 'Too far to charge', 20)}</div>
    <div class="r b">${a('back', 'Fall back', '', '', me.st < 4 ? tired : 'Your back is to the wall')}${a('rest', 'Rest', '')}${a('taunt', 'Taunt', '', Math.round(tauntChance(B, 0) * 100) + '%', tired)}${a('cry', 'War cry', '', S.h.stats.cha < CRY_CHA ? `${CRY_CHA} charisma` : me.cry ? `In ${me.cry} turn${me.cry > 1 ? 's' : ''}` : Math.round(cryChance(B, 0) * 100) + '%', S.h.stats.cha < CRY_CHA ? `Needs ${CRY_CHA} charisma. You have ${S.h.stats.cha}` : me.cry ? 'You are still hoarse' : tired)}</div>
    <div class="r c">${a('guard', 'Guard', '')}${a('push', 'Push', '', me.push ? `In ${me.push} turn${me.push > 1 ? 's' : ''}` : dist(B) <= PUSH.reach ? Math.round(pushChance(B, 0) * 100) + '%' : '', me.push ? 'Get your footing back first' : dist(B) > PUSH.reach ? 'Get close to push' : tired)}${a('magic', 'Magic', '', Object.keys(S.h.spells).length ? `${me.mp} mana` : '', Object.keys(S.h.spells).length ? Object.keys(S.h.spells).some(k => me.mp >= manaCost(S.h, k)) ? 'Your spells are still recovering' : 'Not enough mana' : 'Learn spells at the market')}${a('potion', 'Potions', '', `${Object.values(me.pots).reduce((x, y) => x + y, 0)} left`, 'No potions left')}</div>`;
}
const pick = () => new Promise(r => { pickRes = r; actions(true); });
function choose(a) { if (!pickRes) return; const r = pickRes; pickRes = null; shut(); actions(false); r(a); }

const sx = x => vw / 2 + (x - cam.x) * U * cam.z;
function fightBox() { const g = gapBox(); if (!sheetEl.hidden && sheetEl.firstChild) { const top = sheetEl.firstChild.getBoundingClientRect().top - stage.getBoundingClientRect().top; if (top < g.y + g.h) g.h = Math.max(90, top - g.y); } return g; } // a sheet never hides the fighters
function drawBattle() {
  const g = fightBox();
  const gy = g.y + g.h - Math.max(26, g.h * .1), d = Math.abs(act2[1].x - act2[0].x), sc = B.s[1].f.look.scale || 1;
  const wide = B.wide ? 1 : 0, tz = clamp(vw / (d * U + 160 + wide * 190 + (sc - 1) * 120), .42, Math.min(1.5, (g.h + 22) / (226 * sc))), k = calm ? 1 : .07;
  cam.x += ((act2[0].x + act2[1].x) / 2 + (B.wide || 0) * 1.3 - cam.x) * k; cam.z += (tz * (slowT > 0 ? 1.12 : 1) * (B.close || 1) - cam.z) * k;
  cx.save(); if (shake && !calm) cx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawArena(cx, vw, vh, B.arena, calm ? 0 : T, { gy, z: cam.z, x: cam.x / 12, excite: B.favour / 100 });
  const tint = THEMES[B.arena].tint; cx.save(); cx.translate(sx(6), gy); cx.scale(cam.z, cam.z); for (const s of stains) { cx.globalAlpha = .55; cx.fillStyle = '#4a0c0a'; cx.beginPath(); cx.ellipse(s.x, 4 + s.y, s.r * clamp((T - s.t) / s.g, 0, 1), s.r * .24 * clamp((T - s.t) / s.g, 0, 1), 0, 0, 7); cx.fill(); } cx.globalAlpha = 1; cx.restore();
  if (dusk > 0) { cx.fillStyle = `rgba(38,5,5,${Math.min(.8, dusk * .85)})`; cx.fillRect(0, 0, vw, vh); } // the arena goes dark behind a killing blow
  const order = B.over === 0 ? [1, 0] : [0, 1];
  for (const i of order) {
    const a = act2[i], f = B.s[i].f, x = sx(a.x + (a.dx || 0)), q = Math.sin(T / 520 + i * 2), walk = a.name === 'idle' && B.s[i].fx.guard ? POSES.block : calm ? a.pose : a.name === 'idle' ? { ...a.pose, aF: a.pose.aF + q * 3, w: a.pose.w + q * 3.5, f1: a.pose.f1 + q * 1.4, f2: a.pose.f2 - q * 1.6, b1: a.pose.b1 + q * 1.4, lean: a.pose.lean + q * .8, head: a.pose.head - q * 1.2 } : a.name === 'win' ? { ...a.pose, aU: a.pose.aU + Math.sin(T / 150) * 9, aF: a.pose.aF + Math.sin(T / 150) * 12, w: a.pose.w + Math.sin(T / 150) * 14, y: Math.abs(Math.sin(T / 300)) * 7, head: a.pose.head - 4 } : a.name === 'kneel' ? { ...a.pose, lean: a.pose.lean + Math.sin(T / 380) * 2.4, head: a.pose.head + Math.sin(T / 380 + .6) * 3 } : a.pose;
    const mood = a.mood || (B.s[i].fx.rage ? 'mad' : '');
    const hpf = act2[i].b.hp / B.s[i].d.hp; put(f, x, gy, cam.z, i ? -1 : 1, walk, mood, { tint, white: a.white, wound: clamp(1.1 - hpf, 0, 1), cut: a.cut, over: a.over, gone: a.gone }); a.white = Math.max(0, a.white - .12); if (a.dx && !freeze) a.dx = Math.abs(a.dx) < .01 ? 0 : a.dx * .78;
    const st = B.s[i].fx, H = 200 * cam.z * (f.look.scale || 1);
    
    if (a.ice) { cx.globalAlpha = .55; cx.fillStyle = '#c9f4ff'; cx.strokeStyle = '#fff'; cx.lineWidth = 3; const p = new Path2D(`M${x - H * .32},${gy + 4} L${x - H * .38},${gy - H * .5} L${x - H * .16},${gy - H * 1.08} L${x + H * .2},${gy - H * 1.02} L${x + H * .38},${gy - H * .45} L${x + H * .3},${gy + 4}Z`); cx.fill(p); cx.globalAlpha = .9; cx.stroke(p); cx.globalAlpha = 1; }
    if (a.net) { cx.strokeStyle = '#f3e3c0'; cx.lineWidth = 2.5; for (let n = -3; n <= 3; n++) { cx.beginPath(); cx.moveTo(x + n * H * .11, gy); cx.quadraticCurveTo(x + n * H * .15, gy - H * .7, x, gy - H * 1.08); cx.stroke(); if (n > -3) { cx.beginPath(); cx.ellipse(x, gy - H * (.12 + (n + 2) * .16), H * .4 * (1 - (n + 2) * .1), H * .06, 0, 0, Math.PI); cx.stroke(); } } }
    if (st.burn && Math.random() < .35) puff((a.x - 6) * U + (Math.random() - .5) * 50, -40 - Math.random() * 90, 1, ['#ff7a2e', '#ffce6b'], { g: -260, v: 30, r: 7 });
    if (st.venom && Math.random() < .12) puff((a.x - 6) * U + (Math.random() - .5) * 50, -60 - Math.random() * 90, 1, '#a5e36b', { g: -120, v: 20, r: 6, m: .9 });
  }
  // world-space effects: x relative to the field centre, y up from the ground
  cx.save(); cx.translate(sx(6), gy); cx.scale(cam.z, cam.z);
  for (const q of gibs) { const f = B.s[q.i].f, k = f.look.scale || 1, d = q.i ? -1 : 1; cx.save(); cx.translate(q.x, q.y); cx.rotate(q.r); cx.scale(d * k, k); LX = -d; if (q.kind === 'skull') { wash(cx, 'M-11,-4 C-13,-18 13,-18 12,-3 L9,3 L9,9 L-5,9 L-6,3Z', '#d8caa6'); wash(cx, 'M1,-6 h7 v6 h-7Z M-8,-6 h6 v6 h-6Z M-3,5 h2 v4 h-2Z M2,5 h2 v4 h-2Z', '#2a1712'); } else if (q.kind === 'head') { cx.scale(.47, .47); wash(cx, oval(-10, 46, 22, 8), '#7a120e'); drawHead(cx, f.bare ? { ...f, gear: { ...f.gear, helmet: null } } : f, 'ko', T); } else { CUT = q.kind; drawFighter(cx, f, q.pose, T, 'ko'); CUT = null; } LX = -1; cx.restore(); }
  for (const s of shots) s.draw(cx);
  arcs = arcs.filter(q => T - q.t < q.ms); for (const q of arcs) { const u = (T - q.t) / q.ms; cx.save(); cx.translate(q.x, q.y); cx.scale(q.d, 1); cx.fillStyle = q.col || '#fbf3dc';
    if (q.kind === 'slash') { const r = q.big ? 104 : 84, a0 = -2.1 + u * 1.5, a1 = -1.3 + Math.min(1, u * 1.6) * 2.1; cx.globalAlpha = u < .45 ? 1 : 1 - (u - .45) / .55; cx.beginPath(); cx.arc(0, 0, r, a0, a1); cx.arc(-r * .2, r * .05, r * .84, a1, a0, true); cx.fill(); }
    else if (q.kind === 'stab') { cx.globalAlpha = 1 - u; const x0 = 10 + u * 46, l = q.big ? 128 : 100; cx.beginPath(); cx.moveTo(x0, -5); cx.lineTo(x0 + l, 0); cx.lineTo(x0, 5); cx.fill(); }
    else if (q.kind === 'cut') { cx.rotate(q.ang); const l = q.len * Math.min(1, u * 5), wd = 8 * (1 - u); cx.beginPath(); cx.moveTo(-l, 0); cx.lineTo(0, -wd); cx.lineTo(l, 0); cx.lineTo(0, wd); cx.fill(); }
    else { cx.globalAlpha = 1 - u * u; for (let k = 0; k < 8; k++) { cx.save(); cx.rotate(k * .785 + q.t % 1); const l = (k % 2 ? 16 : 30) * (q.big ? 1.5 : 1); cx.fillRect(8 + u * l, -2.5, l * (1 - u * .6), 5); cx.restore(); } }
    cx.restore(); } cx.globalAlpha = 1;
  waves = waves.filter(w => T - w.t < 620); for (const w of waves) { const u = (T - w.t) / 620; cx.strokeStyle = '#efe6d2'; for (let q = 0; q < 4; q++) { const r = 20 + u * 330 - q * 34; if (r < 12) continue; cx.globalAlpha = .4 * (1 - u); cx.lineWidth = 7 - q; cx.beginPath(); cx.arc(w.x, w.y, r, (w.d < 0 ? Math.PI : 0) - .5, (w.d < 0 ? Math.PI : 0) + .5); cx.stroke(); } } cx.globalAlpha = 1;
  cx.restore(); for (const p of parts) { const r = Math.max(1, Math.round(p.r * (1 - p.l / p.m) * cam.z * 1.7 * dpr)) * PX, q = v => Math.round(v * dpr) * PX; cx.fillStyle = p.c; cx.fillRect(q(sx(6) + p.x * cam.z - r / 2), q(gy + p.y * cam.z - r / 2), r, r); }
  crush(cx, stage.width, stage.height);
  for (const t of texts) { const x = clamp(sx(6) + t.x * cam.z, 60, vw - 60), y = Math.max(g.y + 26, gy + t.y * cam.z - 34 * ease.out(Math.min(1, t.l))); if (t.l > 1.08 && Math.floor(t.l * 30) % 2) continue; const big = t.size > 33; print(String(t.s), x, y, big ? 40 : 20, t.col); }
  if (B.bubble) bubble(B.bubble, gy);
  cx.restore();
  if (flash) { cx.fillStyle = `rgba(255,255,255,${flash * .6})`; cx.fillRect(0, 0, vw, vh); }
}
function print(s, x, y, size, col) { const q = v => Math.round(v * dpr) / dpr; cx.font = `${size}px "Jersey ${size / 2}",monospace`; cx.textAlign = 'left'; const w = cx.measureText(s).width; x = q(clamp(x - w / 2, 6, vw - w - 6)); y = q(y); cx.fillStyle = '#0b0809'; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2]]) cx.fillText(s, x + a * PX, y + b * PX); cx.fillStyle = col; cx.fillText(s, x, y); }
function bubble({ i, s }, gy) { // the words, spoken straight onto the wall
  cx.font = '20px "Jersey 10",monospace'; const lines = ['']; for (const w of s.split(' ')) { const l = lines.at(-1); if (cx.measureText(l + ' ' + w).width > vw * .62) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w; }
  const x = clamp(sx(act2[i].x), vw * .34, vw * .66), y = Math.max(gapBox().y + 28, gy - 222 * cam.z * (B.s[i].f.look.scale || 1) - lines.length * 24); lines.forEach((l, n) => { const w = cx.measureText(l).width, q = v => Math.round(v / PX) * PX, X = clamp(x - w / 2, 6, vw - w - 6); cx.fillStyle = '#0b0809'; cx.fillRect(q(X - 8), q(y + n * 22 - 18), q(w + 16), 24); cx.fillStyle = '#fbf3dc'; cx.textAlign = 'left'; cx.fillText(l, q(X), q(y + n * 22)); });
}
function pose(i, name, ms, e = 'out') { const a = act2[i], from = { ...a.pose }, to = typeof name === 'string' ? POSES[name] : name; a.name = ''; return tween(ms, t => { a.pose = lerpPose(from, to, t); if (t >= 1) a.name = typeof name === 'string' ? name : ''; }, e); }
const wx = i => (act2[i].x - 6) * U, HH = i => 190 * (B.s[i].f.look.scale || 1);
function bleed(i, n) { const x = wx(i); for (let k = 0; k < n; k++) stains.push({ x: x + (Math.random() - .5) * 110, y: Math.random() * 26 - 4, r: 4 + Math.random() * 15, t: T + 260, g: 500 }); if (stains.length > 70) stains.splice(0, stains.length - 70); }
function impact(i, e, big) {
  const x = wx(i), y = -HH(i) * .6, dir = i ? 1 : -1, cls = B.s[1 - i].d.cls; act2[i].white = .8; act2[i].mood = 'hurt'; act2[i].dx = dir * (big ? .3 : .15); arcs.push({ x: x - dir * 14, y, d: 1, t: T, ms: big ? 190 : 130, kind: 'star', big, col: e.hp ? '#fbf3dc' : '#fae7a4' }); if (!calm) { freeze = big ? 105 : 50; if (big) cam.z *= 1.06; }
  if (e.ar) { puff(x - dir * 18, y, big ? 16 : 9, ['#ffe9b8', '#d9a93a'], { dir: i ? Math.PI : 0, arc: 2.6, v: 380, r: 1.8, m: .35 }); floatText(x, y - 74, e.ar, '#a9bcc6', big ? 32 : 26); }
  if (e.hp) { puff(x - dir * 12, y, big ? 34 : 16, ['#6b0f0c', '#8c1712', '#4a0a08'], { dir: i ? -.45 : Math.PI + .45, arc: 1.5, v: big ? 330 : 240, r: 3.4, g: 620, m: .7 }); bleed(i, big ? 6 : 2); setTimeout(() => B && floatText(x, y - 40, e.hp, '#e2553f', big ? 44 : 34), e.ar ? 90 : 0); }
  if (e.block) SFX.block(i); else if (e.ar) SFX.clang(i); if (cls === 'mace' && (e.ar || e.hp)) SFX.blunt(i); if (e.hp) SFX.hit(i, big); shake = big ? 15 : 6; try { navigator.vibrate && navigator.vibrate(big ? 45 : 18); } catch (x) { /* not on this device */ }
}
async function settle(...is) { await Promise.all(is.map(i => pose(i, 'idle', 170, 'io'))); is.forEach(i => act2[i].mood = ''); }
async function shot(from, col, r, trail) { const x0 = wx(from) + (from ? -40 : 40), x1 = wx(1 - from), y0 = -HH(from) * .62, y1 = -HH(1 - from) * .55, s = { x: x0, y: y0, draw(c) { c.fillStyle = col; c.globalAlpha = .35; c.fill(circ(this.x, this.y, r * 1.7)); c.globalAlpha = 1; c.fill(circ(this.x, this.y, r)); c.fillStyle = '#fff'; c.fill(circ(this.x, this.y, r * .45)); } }; shots.push(s); await tween(260 + Math.abs(x1 - x0) * .5, t => { s.x = x0 + (x1 - x0) * t; s.y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 30; puff(s.x, s.y, 1, trail, { g: 0, v: 40, r: r * .5, m: .4 }); }, 'lin'); shots = shots.filter(q => q !== s); }
async function strikeSky(i) { const x = wx(i), pts = [[x, -720]]; for (let k = 1; k < 9; k++) pts.push([x + (k < 8 ? (Math.random() - .5) * 90 : 0), -720 + k * 78]); const s = { draw(c) { for (const [w, col] of [[18, '#fff06b'], [7, '#fff']]) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } } }; if (!calm) flash = 1; shots.push(s); SFX.zap(); shake = 18; await wait(170); shots = shots.filter(q => q !== s); }
async function cone(from, cols, ms = 520) { const d = from ? Math.PI : 0, x = wx(from) + (from ? -26 : 26), y = -HH(from) * .84; await tween(ms, () => puff(x, y, 4, cols, { dir: d + (from ? -.12 : .12), arc: .5, v: 620, g: 0, r: 11, m: .55 }), 'lin'); }
const aura = (i, cols) => puff(wx(i), -70, 26, cols, { g: -260, v: 130, r: 6, m: .9 });

async function play(ev) {
  for (const e of ev) {
    if (e.snap) setTimeout(() => act2.forEach((q, k) => { q.b = e.snap[k]; }), 160);
    const i = e.i, a = act2[i], o = 1 - i, upd = () => { bars(e.snap, e.favour); };
    if (e.t === 'move') { const x0 = a.x, x1 = e.snap[i].x, n = Math.max(1, Math.round(Math.abs(x1 - x0) / .9)); a.name = ''; let k = 0; await tween(170 + Math.abs(x1 - x0) * 170, t => { a.x = x0 + (x1 - x0) * t; const ph = t * n * Math.PI; a.pose = lerpPose(POSES.walk1, POSES.walk2, .5 - .5 * Math.cos(ph)); if (Math.floor(t * n) > k) { k++; SFX.step(i); puff(wx(i), 0, 3, '#fff1cf', { v: 50, g: -20, r: 5, m: .4 }); } }, 'lin'); upd(); await settle(i); }
    else if (e.t === 'dash') { const x0 = a.x, x1 = e.snap[i].x; SFX.swing(i, 1); Sound.play('grunt', { v: .6 }); await Promise.all([pose(i, 'leap', 190), tween(380, t => { a.x = x0 + (x1 - x0) * t; }, 'io')]); puff(wx(i), 0, 8, '#fff1cf', { v: 120, g: -20, r: 7, m: .5 }); }
    else if (e.t === 'atk') {
      const cls = B.s[i].d.cls, stab = cls === 'spear' || (cls === 'sword' && e.k === 'quick'), big = e.crit || e.k === 'power'; a.mood = 'mad';
      if (e.k !== 'charge') await pose(i, stab ? 'draw' : e.k === 'power' ? 'windupBig' : 'windup', e.k === 'power' ? 330 : e.k === 'quick' ? 130 : 210);
      if (e.k === 'power') await wait(90);
      SFX.swing(i, big); const dir = i ? -1 : 1, sw = pose(i, stab ? 'thrust' : 'slash', 100, 'in'); tween(100, t => { a.dx = dir * (stab ? .34 : .24) * t; }, 'in'); setTimeout(() => B && arcs.push({ x: wx(i) + dir * (stab ? 30 : 22), y: -HH(i) * (stab ? .66 : .6), d: dir, t: T, ms: stab ? 150 : 190, kind: stab ? 'stab' : 'slash', big, col: e.crit ? '#fae7a4' : '' }), 40); if (!e.hit) pose(o, 'dodge', 110); if (e.block) pose(o, 'block', 90); await sw;
      if (e.hit) {
        if (e.block || e.guard) floatText(wx(o), -HH(o) - 6, e.guard ? 'Guarded' : 'Blocked', '#b9dcf5', 26); if (e.turned) floatText(wx(i), -HH(i) - 6, 'Off balance', '#ffd34d', 28); if (e.guard && !e.block) SFX.block(o);
        if (e.crit) { floatText(wx(o), -HH(o) - 14, 'Critical!', '#ffd34d', 36); SFX.crit(); if (!calm) flash = .5; }
        impact(o, e, big); if (!e.block) pose(o, 'hurt', 80); upd(); const kx = act2[o].x, nx = e.snap[o].x; if (nx !== kx) tween(220, t => { act2[o].x = kx + (nx - kx) * t; }, 'out'); if (e.crit && !calm) await wait(60); await wait(big ? 300 : 210);
      } else { floatText(wx(o), -HH(o) - 4, 'Miss', '#fff3da', 28); SFX.miss(); upd(); await wait(230); }
      if (e.hit && ev.some(q => q.slain)) { await slay(o, cls); await settle(i); } else await settle(i, o);
    }
    else if (e.t === 'guard') { await pose(i, 'block', 160); Sound.play('shield', { v: .5, pan: side(i) }); floatText(wx(i), -HH(i), 'On guard', '#b9dcf5', 26); upd(); await wait(260); a.name = 'idle'; }
    else if (e.t === 'push') {
      a.mood = 'mad'; await pose(i, 'shove0', 190); Sound.play('grunt', { v: .7, pan: side(i) }); if (!e.ok) pose(o, 'block', 100); await pose(i, 'shove', 90, 'in');
      if (!e.ok) { floatText(wx(o), -HH(o) - 4, 'Holds firm', '#cdbfa8', 28); SFX.block(o); upd(); await wait(280); await settle(i, o); continue; }
      SFX.blunt(o); shake = 8; pose(o, 'hurt', 90); puff(wx(o), 0, 10, ['#b89a70', '#8c7250'], { dir: i ? Math.PI : 0, arc: .8, v: 260, g: -10, r: 6, m: .5 }); const x0 = act2[o].x, x1 = e.snap[o].x; await tween(300, t => { act2[o].x = x0 + (x1 - x0) * t; }, 'out');
      if (e.wall) { shake = 18; SFX.fall(o); floatText(wx(o), -HH(o) - 12, 'Slammed!', '#ffd34d', 36); cheer(.4); } else if (e.broke) floatText(wx(o), -HH(o) - 12, 'Guard broken!', '#ffd34d', 30); impact(o, e, e.wall); upd(); await wait(e.wall ? 380 : 240); await settle(i, o);
    }
    else if (e.t === 'rest') { await pose(i, 'rest', 220); aura(i, ['#ffc93c', '#fff1a8']); SFX.heal(); upd(); floatText(wx(i), -HH(i), 'Catches breath', '#ffd34d', 24); await wait(420); await settle(i); }
    else if (e.t === 'taunt') { a.mood = 'mad'; B.bubble = { i, s: rnd(LINES) }; SFX.taunt(i); const d = rnd(DANCES); for (const [q, ms] of d) { await pose(i, q, ms, 'io'); if (ms > 160) SFX.step(i); } await wait(260); B.bubble = null; upd(); if (e.ok) { pose(o, 'hurt', 140); floatText(wx(o), -HH(o), 'Shaken', '#e3b64c', 30); cheer(.3); } else { floatText(wx(o), -HH(o), 'Unmoved', '#cdbfa8', 26); cheer(.1); } await wait(320); await settle(i, o); }
    else if (e.t === 'cry') {
      a.mood = ''; await pose(i, pz(-20, -22, -60, -20, 90, -30, -10, 26, -2, -14, -34), 420, 'io'); a.mood = 'mad'; SFX.cry(i); pose(i, pz(30, -26, -70, -40, 120, -50, -30, 52, 0, -36, -52), 110, 'in');
      for (let q = 0; q < 5; q++) { waves.push({ x: wx(i) + (i ? -20 : 20), y: -HH(i) * .84, d: i ? -1 : 1, t: T }); shake = 13; puff(wx(i) + (i ? -40 : 40), 0, 7, ['#b89a70', '#8c7250'], { dir: i ? Math.PI : 0, arc: .5, v: 420, g: 60, r: 7, m: .6 }); if (q === 1) { if (e.ok) { pose(o, 'hurt', 120); impact(o, e, true); const x0 = act2[o].x, x1 = e.snap[o].x; tween(300, t => { act2[o].x = x0 + (x1 - x0) * t; }, 'out'); } else floatText(wx(o), -HH(o), 'Stands firm', '#cdbfa8', 28); upd(); } await wait(150); }
      if (e.kill) { B.terror = i === 0; floatText(wx(o), -HH(o) - 8, i ? 'Your nerve breaks' : 'Dies of terror', '#e2553f', i ? 28 : 36); cheer(.7); await wait(500); } else await settle(i, o); if (e.kill) await settle(i);
    }
    else if (e.t === 'spell') {
      const col = SPELLS[e.id].col; a.mood = 'mad';
      if (SPELLS[e.id].range) {
        await pose(i, e.id === 'bolt' ? 'chant' : 'cast', 240); if (!e.hit) setTimeout(() => B && pose(o, 'dodge', 140), e.id === 'bolt' ? 0 : 220); puff(wx(i) + (i ? -40 : 40), -HH(i) * .62, 12, col, { g: 0, v: 90, r: 5, m: .4 });
        if (e.id === 'bolt') await strikeSky(o); else { SFX[e.id === 'fire' ? 'fire' : 'ice'](); await shot(i, col, e.id === 'fire' ? 17 : 13, e.id === 'fire' ? ['#ff7a2e', '#ffce6b'] : ['#8fe6ff', '#fff']); }
        if (!e.hit) { floatText(wx(o), -HH(o) - 4, 'Miss', '#fff3da', 28); puff(wx(o) + (i ? -70 : 70), -20, 12, col, { v: 160, r: 5 }); upd(); await wait(260); await settle(i, o); continue; }
        if (e.block) { pose(o, 'block', 80); floatText(wx(o), -HH(o) - 6, 'Blocked', '#b9dcf5', 26); }
        impact(o, e, !e.block); puff(wx(o), -90, 20, col, { v: 220, r: 7 }); if (ev.some(q => q.slain)) { upd(); await slay(o, e.id); await settle(i); continue; } if (!e.block) pose(o, 'hurt', 80); upd(); await wait(320); await settle(i, o);
      } else { await pose(i, 'chant', 240); aura(i, [col, '#fff']); SFX.heal(); floatText(wx(i), -HH(i), e.id === 'mend' ? '+' + e.heal : e.id === 'stone' ? `+${e.armour} armour` : 'Bloodrage!', col, 34); upd(); await wait(380); await settle(i); }
    }
    else if (e.t === 'special') {
      a.mood = 'mad'; floatText(wx(i), -HH(i) - 10, B.s[i].f.spn + '!', '#ffd34d', 34); SFX.taunt(); cheer(.2);
      if (e.sp === 'slam') { await pose(i, 'windupBig', 380); await pose(i, 'leap', 200); await pose(i, 'slash', 110, 'in'); shake = 28; SFX.hit(); for (const d of [0, Math.PI]) puff(wx(i), -4, 26, ['#fff1cf', '#d8a85a'], { dir: d, arc: .7, v: 460, r: 9, g: 200 }); }
      else if (e.sp === 'net') { await pose(i, 'windup', 260); pose(i, 'cast', 120); SFX.swing(); await shot(i, '#f3e3c0', 15, ['#f3e3c0']); }
      else if (e.sp === 'venom') { await pose(i, 'chant', 260); pose(i, 'cast', 120); SFX.fire(); await shot(i, '#7ed44a', 15, ['#a5e36b', '#4f9a3b']); }
      else if (e.sp === 'freeze') { await pose(i, 'chant', 300); pose(i, 'cast', 120); SFX.ice(); await cone(i, ['#c9f4ff', '#fff', '#8fe6ff']); }
      else if (e.sp === 'breath') { await pose(i, 'chant', 300); pose(i, 'cast', 120); SFX.fire(); await cone(i, ['#ff7a2e', '#ffce6b', '#e8394a']); }
      else { await pose(i, 'chant', 320); await strikeSky(o); await strikeSky(o); }
      if (e.hit === false) { pose(o, 'dodge', 110); floatText(wx(o), -HH(o) - 4, 'Miss', '#fff3da', 28); upd(); await wait(340); await settle(i, o); continue; } if (e.block) floatText(wx(o), -HH(o) - 6, 'Blocked', '#b9dcf5', 26);
      impact(o, e, !e.block); pose(o, e.block ? 'block' : 'hurt', 80); upd(); const x0 = act2[o].x, x1 = e.snap[o].x; if (x0 !== x1) await tween(340, t => { act2[o].x = x0 + (x1 - x0) * t; }, 'out'); await wait(340); await settle(i, o);
    }
    else if (e.t === 'potion') { await pose(i, 'drink', 200); SFX.drink(); await wait(330); aura(i, [POTIONS[e.id].col, '#fff']); upd(); await wait(260); await settle(i); }
    else if (e.t === 'heal') { upd(); floatText(wx(i), -HH(i), '+' + e.hp, '#a5e36b', 28); aura(i, ['#e8394a']); await wait(200); }
    else if (e.t === 'fx') { a.ice = e.k === 'ice'; a.net = e.k === 'net'; floatText(wx(i), -HH(i) - 8, { burn: 'Burning', ice: 'Frozen!', net: 'Netted!', venom: 'Poisoned' }[e.k], { burn: '#ff9a4a', ice: '#8fe6ff', net: '#f3e3c0', venom: '#a5e36b' }[e.k], 30); if (e.k === 'ice') SFX.ice(); upd(); await wait(320); }
    else if (e.t === 'dot') { act2[i].white = .7; floatText(wx(i), -HH(i) * .7, (e.hp || 0) + (e.ar || 0), e.k === 'burn' ? '#ff9a4a' : e.k === 'thorn' ? '#9dffcf' : '#a5e36b', 30); SFX.hit(); upd(); await wait(330); }
    else if (e.t === 'skip') { shake = 5; floatText(wx(i), -HH(i) - 8, 'Loses a turn', '#8fe6ff', 28); await wait(520); a.ice = a.net = false; puff(wx(i), -80, 16, e.k === 'ice' ? ['#c9f4ff', '#fff'] : ['#f3e3c0'], { v: 220 }); upd(); }
    else if (e.t === 'surge') { cheer(.5); SFX.up(); upd(); puff(0, -330, 50, ['#ff9ad0', '#ffc93c', '#fff', '#8fe6ff'], { v: 380, g: 260, r: 6, m: 1.7 }); floatText(wx(0), -HH(0) - 10, 'The crowd roars!', '#ffd34d', 34); await wait(700); }
    else if (e.t === 'second') { shake = 22; if (!calm) flash = 1; await pose(i, 'chant', 300); aura(i, ['#f7c531', '#fff']); SFX.zap(); upd(); floatText(wx(i), -HH(i) - 8, 'Second wind!', '#ffd34d', 38); await wait(700); await settle(i); }
    else if (e.t === 'ko') { upd(); if (e.slain) continue; a.mood = 'ko'; a.ice = a.net = false; shake = 20; if (!B.terror) { cheer(.6); Sound.play('fall', { v: .5 }); await pose(i, 'kneel', 520); } else await fall(i); }
  }
}
/* Killing blows. The weapon decides which are possible, chance decides which one it is. */
const DEATHS = { sword: ['head', 'arm', 'waist', 'run'], axe: ['head', 'arm', 'waist'], mace: ['crush', 'fling', 'head'], spear: ['run', 'fling', 'arm'], fist: ['fling'], fire: ['ash'], frost: ['ice'], bolt: ['zap'] };
const gush = (x, y, ms, d = -Math.PI / 2, arc = .7) => tween(ms, t => { if (Math.random() < .8) puff(x(), y(), 3, ['#6b0f0c', '#8c1712', '#a82015'], { dir: d, arc, v: 300 * (1 - t * .7), g: 680, r: 3.4, m: .8 }); }, 'lin');
const RED = ['#6b0f0c', '#8c1712', '#a82015'], DUST = ['#b89a70', '#8c7250'];
/* a heart still beating: blood comes in pulses, each weaker than the last */
async function spurt(x, y, n, d = -Math.PI / 2, arc = .6) { const b = B; for (let q = 0; q < n && B === b; q++) { await tween(120, () => puff(x(), y(), 4, RED, { dir: d, arc, v: 400 - q * 55, g: 720, r: 3.6, m: .9 }), 'lin'); await wait(190 + q * 45); } }
const cutLine = (x, y, ang, len = 150, ms = 280) => arcs.push({ x, y, d: 1, t: T, ms, kind: 'cut', ang, len });
function toss(i, kind, x, y, vx, vy, vr, rest, pose) { const q = { i, kind, x, y, r: 0, pose }; gibs.push(q); let hops = 0; return tween(1500, t => { const s = 1500 / 90 / 1000; if (q.done) return; vy += 1500 * s; q.x += vx * s; q.y += vy * s; q.r += vr * s; if (q.y > -rest && vy > 0) { q.y = -rest; SFX.step(i); puff(q.x, 0, 5, ['#b89a70', '#6b0f0c'], { v: 110, g: -10, r: 5, m: .5 }); stains.push({ x: q.x, y: 4, r: 24, t: T, g: 900 }); vy *= -.32; vx *= .45; vr *= .4; if (++hops > 2) q.done = 1; } }, 'lin'); }
async function slay(v, cls, down) {
  if (!calm) { slowT = 620; dusk = 1; freeze = 140; }
  const a = act2[v], dir = v ? 1 : -1, k = B.s[v].f.look.scale || 1, set = SPELLS[cls] ? DEATHS[cls] : down ? (cls === 'mace' ? ['crush'] : cls === 'spear' ? ['run'] : ['head', 'head', 'run']) : DEATHS[cls] || DEATHS.fist, how = B.last = rnd(set), top = down ? 118 : 172, X = () => wx(v), at = n => () => -n * k;
  const step = (dx, ms) => { const x0 = a.x, x1 = clamp(x0 + dir * dx, -.6, 12.6); return tween(ms, t => { a.x = x0 + (x1 - x0) * t; }, 'out'); }, thud = () => { shake = 9; SFX.step(v); puff(X(), 0, 8, DUST, { v: 120, g: -10, r: 6, m: .5 }); };
  a.mood = 'ko'; B.wide = dir; shake = 18; if (!calm) flash = .35; if (!SPELLS[cls] && how !== 'run' && how !== 'fling') Sound.play('chop', { v: 1.1, pan: side(v) });
  if (how === 'ash') { // they burn standing, and what is left falls as ash
    a.ice = a.net = false; const fl = () => puff(X() + (Math.random() - .5) * 60 * k, -Math.random() * top * k, 4, ['#ff7a2e', '#ffce6b', '#d8653c', '#6f1912'], { g: -420, v: 70, r: 10, m: .7 }), A = pz(-20, -26, 150, 190, 60, 165, 205, 40, -10, -26, -40), Z = pz(18, 20, 60, 120, 60, 80, 130, 20, 0, -30, -50);
    SFX.fire(v); SFX.die(v); cheer(.8); const go = tween(1700, t => { a.over = t < .28 ? ['#d8653c', t * 1.7] : ['#1a1210', Math.min(.93, .32 + (t - .28) * 1.05)]; fl(); if (t > .2) fl(); }, 'lin'); if (!down) for (const [q, ms] of [[A, 260], [Z, 300], [A, 260], [Z, 300]]) await pose(v, q, ms, 'io'); await pose(v, 'kneel', 420, 'in'); await go; SFX.fire(v);
    await tween(1100, t => { a.gone = t; if (Math.random() < .8) puff(X() + (Math.random() - .5) * 50 * k, -90 * k * (1 - t), 3, ['#39434d', '#5c4233', '#15100f', '#d8653c'], { g: -60, v: 80, r: 6, m: 1.1 }); }, 'lin'); a.gone = 2;
    await toss(v, 'skull', X(), -50 * k, dir * 40, -120, dir * 3, 8, null); stains.push({ x: X(), y: 4, r: 70, t: T, g: 700 }); await tween(700, () => { if (Math.random() < .6) puff(X() + (Math.random() - .5) * 70 * k, -4, 1, ['#ff8a3a', '#ffc45e', '#b8402a'], { g: -200, v: 40, r: 4, m: 1.3 }); }, 'lin'); return;
  } else if (how === 'ice') { // frozen through, one breath of silence, then pieces
    a.ice = a.net = false; SFX.ice(); a.name = ''; await tween(620, t => { a.over = ['#8cbccb', t * .86]; if (Math.random() < .6) puff(X() + (Math.random() - .5) * 70 * k, -Math.random() * top * k, 2, ['#c9f4ff', '#fff'], { g: 40, v: 40, r: 5, m: .6 }); }, 'lin'); await wait(360); for (const [h, g] of [[.62, .9], [.34, -.7]]) { cutLine(X(), -top * k * h, g, 70 * k, 520); Sound.play('clang', { v: .35, r: 2.2 }); shake = 4; await wait(250); } await wait(140); SFX.blunt(v); SFX.ice(); Sound.play('clang', { v: .9, r: 1.5 }); shake = 26; if (!calm) flash = .5; a.gone = 2;
    for (let q = 0; q < 9; q++) puff(X() + (Math.random() - .5) * 30 * k, -(q + .5) / 9 * top * k, 12, ['#cfd9d9', '#8cbccb', '#4584a6', '#a5d2bd', '#8c1712'], { v: 430, g: 900, r: 9, m: 1.5 }); cheer(.8); bleed(v, 7); await wait(1500); return;
  } else if (how === 'zap') { // the sky takes them
    SFX.die(v); cheer(.8); for (let q = 0; q < 3; q++) { a.over = ['#fbf3dc', .9]; pose(v, pz(-26 + q * 14, -26, 100 + q * 20, 140, 60, 120, 150, 40, -6, -26, -40), 80); await strikeSky(v); a.over = ['#0b0809', .92]; await wait(130); }
    a.over = ['#15100f', .84]; for (let q = 0; q < 8; q++) puff(X(), -q * 20 * k, 3, ['#ffe9b8', '#edc766', '#55626d'], { v: 240, g: 200, r: 5, m: .8 }); await pose(v, 'kneel', 460, 'in'); await wait(280); await pose(v, 'ko', 380, 'in'); shake = 12; SFX.fall(v); await tween(1100, () => { if (Math.random() < .5) puff(X() + dir * (Math.random() * 120), -14, 2, ['#55626d', '#39434d'], { g: -160, v: 30, r: 8, m: 1.2 }); }, 'lin'); return;
  } else if (how === 'head' || how === 'crush') {
    a.cut = 'head'; cheer(.8);
    if (how === 'head') { // the body does not know yet: it stands, takes one step back, and only then goes down
      cutLine(X(), -(top - 16) * k, -dir * .2, 120 * k); toss(v, 'head', X() - dir * 4, -top * k, dir * (150 + Math.random() * 120), -650, dir * (8 + Math.random() * 5), 16 * k); spurt(X, at(top - 22), 5);
      if (!down) { await pose(v, pz(-8, 0, -8, 8, 78, 6, 30, 12, 2, -8, -16), 220, 'io'); await wait(420); await Promise.all([step(.34, 380), pose(v, pz(-15, 0, 12, 30, 90, 22, 52, 30, 10, -22, -32), 380, 'io')]); SFX.step(v); await wait(220); await pose(v, 'kneel', 380, 'in'); thud(); await wait(430); } else await wait(700);
    } else { // hammered straight down into the sand
      SFX.blunt(v); shake = 28; puff(X(), -top * k, 60, ['#8c1712', '#6b0f0c', '#d8caa6', '#4a0a08'], { v: 460, g: 760, r: 5, m: 1 }); puff(X(), -top * k, 10, ['#eedcb4', '#d6b98a'], { v: 520, g: 900, r: 4, m: 1.3 });
      if (!down) await pose(v, 'kneel', 120, 'in'); puff(X(), 0, 18, DUST, { v: 240, g: -10, r: 8, m: .6 }); for (const d of [0, Math.PI]) puff(X(), -2, 10, DUST, { dir: d, arc: .4, v: 380, g: 40, r: 7, m: .5 }); gush(X, at(98), 900); await wait(820);
    }
  } else if (how === 'arm') {
    a.cut = 'arm'; toss(v, 'armonly', X(), -138 * k, dir * 150, -470, dir * 9, 8, { ...POSES.stand, aU: 84, aF: 96, w: 60 }); cutLine(X(), -140 * k, dir * .95, 100 * k); cheer(.8); await pose(v, pz(-26, -26, 0, 0, 0, 40, 120, 38, 0, -10, -40), 130); SFX.die(v); spurt(X, at(136), 6, v ? -2.4 : -.7, .5);
    if (!down) { await wait(260); for (let q = 0; q < 2; q++) { await Promise.all([step(.3, 310), pose(v, pz(-20 + q * 14, -8 + q * 26, 0, 0, 0, 72, 128, 30 - q * 12, 6, -14 - q * 10, -32), 310, 'io')]); SFX.step(v); stains.push({ x: X(), y: 4, r: 28, t: T, g: 500 }); } await wait(240); } else await wait(520);
    await pose(v, 'kneel', 420, 'in'); thud(); await wait(420);
  } else if (how === 'waist') {
    const h = 92 * k, q = { i: v, kind: 'upper', x: X(), y: -h, r: 0, pose: { ...a.pose, rot: 0, aU: 130, aF: 150, bU: 60, bF: 90 } }; cutLine(X(), -92 * k, -dir * .12, 170 * k, 420); pose(v, 'hurt', 90); if (!calm) { puff(X(), -92 * k, 6, RED, { v: 90, g: 300, r: 3, m: .5 }); await wait(380); } a.cut = 'lower'; q.pose = { ...a.pose, rot: 0, aU: 130, aF: 150, bU: 60, bF: 90 }; gibs.push(q); cheer(.8); SFX.die(v); gush(X, at(92), 1300); const x0 = q.x; await tween(760, t => { t = t * t * (1.6 - .6 * t); q.x = x0 + dir * 78 * t; q.y = -h - Math.sin(t * Math.PI) * 30 + (h - 14 * k) * t * t; q.r = dir * 1.5 * t; }, 'lin'); shake = 10; SFX.fall(v); stains.push({ x: q.x, y: 4, r: 60, t: T, g: 1800 }); puff(q.x, 0, 10, DUST, { v: 140, g: -10, r: 7, m: .5 }); await wait(420); await pose(v, 'kneel', 380, 'in'); thud(); await wait(200);
  } else if (how === 'run') {
    const o = 1 - v; Sound.play('flesh', { v: 1.1 }); pose(o, 'thrust', 80); pose(v, pz(20, 30, 40, 70, 60, 50, 90, 30, 0, -8, -30), 160); gush(() => X() + dir * 14, at(down ? 74 : 122), 700, v ? 0 : Math.PI, .4); cheer(.6); const ao = act2[o], ox = ao.x;
    if (!down) { await Promise.all([step(.5, 430), tween(430, t => { ao.x = ox + dir * .5 * t; }, 'out')]); thud(); await wait(430); shake = 13; Sound.play('flesh', { v: .8 }); puff(X() + dir * 14, -122 * k, 10, RED, { dir: v ? 0 : Math.PI, arc: .5, v: 260, g: 620, r: 3.4, m: .7 }); await wait(330); } else await wait(850);
    SFX.die(v); Sound.play('chop', { v: .7 }); gush(() => X() - dir * 12, at(down ? 74 : 122), 800, v ? Math.PI : 0, .6); const bx = ao.x; await Promise.all([pose(o, 'draw', 220), tween(260, t => { ao.x = bx + (ox - bx) * t; }, 'out')]);
    if (!down) { await pose(v, pz(-12, 18, 20, 44, 70, 30, 62, 24, 4, -10, -30), 320, 'io'); await wait(260); await pose(v, 'kneel', 380, 'in'); thud(); await wait(320); } else await wait(240);
  } else { SFX.blunt(v); SFX.die(v); cheer(.8); const x0 = a.x, x1 = clamp(x0 + dir * 2.3, -.6, 12.6), x2 = clamp(x1 + dir * .7, -.6, 12.6), p0 = { ...a.pose }; a.name = ''; puff(X(), -HH(v) * .5, 14, RED, { dir: v ? 0 : Math.PI, arc: 1, v: 300, g: 600, r: 3.4, m: .7 });
    await tween(700, t => { a.x = x0 + (x1 - x0) * t; a.pose = lerpPose(p0, POSES.ko, Math.min(1, t * 1.2)); a.pose.y = POSES.ko.y * t + Math.sin(t * Math.PI) * 115; a.pose.rot = POSES.ko.rot * t - 360 * t; }, 'lin');
    shake = 18; SFX.fall(v); puff(X() + dir * 40, 0, 16, DUST, { v: 200, g: -10, r: 8, m: .6 }); bleed(v, 4);
    await tween(330, t => { a.x = x1 + (x2 - x1) * t; a.pose = { ...POSES.ko, y: POSES.ko.y + Math.sin(t * Math.PI) * 26 }; if (Math.random() < .6) puff(X() + dir * 30, 0, 1, DUST, { v: 60, g: -20, r: 6, m: .5 }); }, 'out'); a.pose = { ...POSES.ko }; }
  if (how !== 'fling') await pose(v, 'ko', 380, 'in'); shake = 12; if (how !== 'waist') SFX.fall(v); puff(X() + dir * 60, 0, 18, ['#b89a70', '#8c7250'], { v: 170, g: -10, r: 8, m: .8 }); stains.push({ x: X() + dir * (how === 'head' || how === 'crush' ? 130 : 60), y: 4, r: 86, t: T, g: 2600 }); await wait(300);
}
/* Walk up to the one on their knees. Never backs away. */
async function approach(i, gap = 1.6) { const a = act2[i], o = act2[1 - i], d = Math.sign(o.x - a.x) || 1, x0 = a.x, x1 = o.x - d * gap; if ((x1 - x0) * d < .15) return; const n = Math.max(1, Math.round(Math.abs(x1 - x0) / .9)); let k = 0; a.name = ''; await tween(300 + Math.abs(x1 - x0) * 260, t => { a.x = x0 + (x1 - x0) * t; a.pose = lerpPose(POSES.walk1, POSES.walk2, .5 - .5 * Math.cos(t * n * Math.PI)); if (Math.floor(t * n) > k) { k++; SFX.step(i); puff(wx(i), 0, 3, '#fff1cf', { v: 50, g: -20, r: 5, m: .4 }); } }, 'lin'); }
/* While a life is being weighed the stands shout for it or against it, in about the proportion they feel. */
const CALLS = { k: ['Kill!', 'Blood!', 'Finish it!'], m: ['Mercy!', 'Spare!', 'Let them live!'] };
async function clamour(b, p, on) { while (B === b && on()) { const m = Math.random() < p, g = fightBox(), gy = g.y + g.h - Math.max(26, g.h * .1), X = 50 + Math.random() * (vw - 100), Y = g.y + 70 + Math.random() * g.h * .4; floatText((X - sx(6)) / cam.z, (Y - gy) / cam.z, rnd(CALLS[m ? 'm' : 'k']), m ? '#c3d69a' : '#e2553f', 24); if (Math.random() < .3) cheer(.12); await wait(190 + Math.random() * 240); } }
/* Mercy: the weapon comes down, a hand goes out, and the beaten one is pulled to their feet. */
async function spare(w, b) {
  const l = 1 - w, a = act2[w], q = act2[l]; a.mood = ''; await approach(w, 1.35); if (B !== b) return;
  await pose(w, 'stand', 380, 'io'); await wait(180); await pose(w, { ...POSES.cast, lean: 20, head: 6 }, 320, 'io'); if (B !== b) return; await wait(220);
  q.mood = ''; Sound.play('grunt', { v: .4, pan: side(l) }); await Promise.all([pose(l, { ...POSES.stand, lean: 17, head: 16, bU: 70, bF: 96 }, 640, 'io'), pose(w, { ...POSES.cast, lean: 0, head: 0 }, 640, 'io')]); if (B !== b) return;
  cheer(.5); floatText(wx(l), -HH(l) - 10, 'Spared', '#c3d69a', 30); puff((wx(0) + wx(1)) / 2, -400, 44, ['#fbf3dc', '#e0a3c4', '#edc766', '#c06f9e'], { v: 320, g: 170, r: 5, m: 2 });
  await Promise.all([pose(w, 'stand', 340, 'io'), pose(l, { ...POSES.stand, lean: 12, head: 22 }, 340, 'io')]); await wait(520);
}
/* The last blow on someone already down: with the spell that felled them, or with the weapon in hand. */
async function execute(i, spell) {
  const o = 1 - i;
  if (!spell) { // they walk up, the head goes down, the weapon hangs in the air for a breath
    const b = B, cls = b.s[i].d.cls, stab = cls === 'spear', dir = i ? -1 : 1; await approach(i, stab ? 1.9 : 1.45); if (B !== b) return;
    b.close = 1.12; act2[i].mood = 'mad'; pose(o, { ...POSES.kneel, lean: 33, head: 36 }, 520, 'io');
    await pose(i, stab ? 'draw' : 'windup', 320, 'io'); if (!stab) await pose(i, 'windupBig', i ? 640 : 440, 'io'); Sound.play('drumLow', { v: 1, wet: .6 }); await wait(i ? 460 : 260); if (B !== b) return;
    SFX.swing(i, 1); arcs.push({ x: wx(i) + dir * 22, y: -HH(i) * .6, d: dir, t: T, ms: 210, kind: stab ? 'stab' : 'slash', big: 1 }); await pose(i, stab ? 'thrust' : 'slash', 90, 'in'); b.close = 1; impact(o, { hp: 0, ar: 0 }, true); bleed(o, 10); return slay(o, cls, 1);
  }
  await pose(i, spell === 'bolt' ? 'chant' : 'cast', 320, 'io'); if (spell !== 'bolt') { SFX[spell === 'fire' ? 'fire' : 'ice'](i); await shot(i, SPELLS[spell].col, 17, spell === 'fire' ? ['#ff7a2e', '#ffce6b'] : ['#8fe6ff', '#fff']); } return slay(o, spell, 1);
}
async function fall(i) { SFX.die(i); await pose(i, 'ko', 520, 'in'); shake = 12; SFX.fall(i); puff(wx(i) + (i ? 60 : -60), 0, 20, ['#b89a70', '#8c7250'], { v: 170, g: -10, r: 8, m: .8 }); stains.push({ x: wx(i) + (i ? 70 : -70), y: 4, r: 74, t: T, g: 2600 }); }
function note(ev) { // the running tally that ends up on the gravestone
  const r = S.h.rec; for (const e of ev) { if (e.i === 0 && e.hit && e.t === 'spell') B.mag = e.id; if (e.i === 0 && e.hit && e.t === 'atk' || e.t === 'push' && !e.i) B.mag = null; if (e.t === 'dot' && e.i && e.k === 'burn') B.mag = 'fire'; const d = (e.hp || 0) + (e.ar || 0); if (['atk', 'spell', 'special', 'cry', 'push'].includes(e.t) && d) { if (e.i === 0) { r.dealt += d; r.big = Math.max(r.big, d); if (e.crit) r.crit++; } else r.taken += d; } if (e.t === 'dot') r[e.i ? 'dealt' : 'taken'] += d; if (e.t === 'taunt' && e.ok && !e.i) r.taunt++; if (e.t === 'cry' && !e.i) { r.cry++; if (e.kill) r.terror++; } } return ev;
}
async function fightLoop(b) {
  await Promise.all([0, 1].map(async i => { const a = act2[i], x0 = a.x, x1 = b.s[i].x; a.name = ''; await tween(900, t => { a.x = x0 + (x1 - x0) * t; a.pose = lerpPose(POSES.walk1, POSES.walk2, .5 - .5 * Math.cos(t * 16)); }, 'lin'); await pose(i, 'idle', 150); }));
  if (B !== b) return; SFX.open(); await wait(900); cheer(.3); await wait(250); if (B !== b) return;
  if (b.mode === 'ladder' && b.s[1].f.boss && S.h.arena < 6) { b.bubble = { i: 1, s: BOSS_LINES[S.h.arena] }; pose(1, 'taunt', 260); await wait(2300); if (B !== b) return; b.bubble = null; await settle(1); }
  if (b.mode === 'train') { b.bubble = { i: 1, s: 'Up, soldier. Better you bleed here with me than out there.' }; await wait(2000); if (B !== b) return; b.bubble = null; return drill(b); }
  for (let i = 0; b.over === null; i = 1 - i) {
    const s = beginTurn(b, i); await play(note(s.ev)); if (B !== b) return; if (s.skip) { if (!i) b.plan = b.read = b.sense = null; continue; }
    if (i === 0) { think(b); bars(); }
    const a = i ? follow(b) : await pick(); if (B !== b) return; if (i) { if (b.read) floatText(wx(0), -HH(0) - 26, b.sense ? 'You read it' : 'Fooled', b.sense ? '#c3d69a' : '#ffb9a4', 24); await wait(230); }
    await play(note(act(b, i, a))); if (B !== b) return; bars();
  }
  Sound.setFight(false); await wait(450); if (B !== b) return;
  if (b.mode === 'daily') return dayEnd(b); if (b.over === 0 && b.queue.length) return nextIn(b);
  if (b.over === 0) { pose(0, 'win', 260); SFX.win(); b.limit ? finish('blood') : b.terror ? finish('terror') : b.slain ? finish('slain') : victory(b); } else judge(b);
}
function nextIn(b) { const [f, ...queue] = b.queue; pose(0, 'win', 260); SFX.win(); note([]); S.h.rec.mins += b.mins(); if (b.slain || b.terror) S.h.rec.kill++; b.paid = 1; ACT.bout = () => startFight(f, b.mode, { rule: b.rule, queue, carry: carryOn(b.s[0], '') }); sheet(`<h2>One down</h2><p>${esc(f.name)}, level ${f.level}, is already walking in.</p>${btn('bout', 'Face them', 'lime big')}`, 1); }
async function dayEnd(b) {
  if (b.paid) return; b.paid = 1; const q = day(), won = b.over === 0; if (won) { q.i++; q.carry = carryOn(b.s[0], 'daily'); q.best = Math.max(q.best, q.i); pose(0, 'win', 260); SFX.win(); } else { q.done = 1; SFX.lose(); } save(); Sound.setFight(false); await wait(won ? 300 : 700); if (B !== b) return;
  if (!won) return sheet(`<h2>${q.i ? `You beat ${dayText(q)}` : 'Beaten in the first fight'}</h2><p>${esc(b.s[1].f.name)} ended today’s challenge.${q.i && q.i === q.best ? ' That is your best day.' : q.best ? ` Your best day is ${q.best}.` : ''} A new one starts tomorrow.</p>${btn('dayCopy', 'Copy result', 'dark')}${btn('leave', 'Done', 'lime big', 0, 'home')}`, 1);
  const e = dailyFoe(q.d, q.i); sheet(`<h2>${dayText(q)} beaten</h2><p>You catch your breath. ${esc(e.name)}, level ${e.level}, is next.</p><dl class="sum"><div><dt>Health</dt><dd>${q.carry.hp}</dd></div><div><dt>Armour</dt><dd>${q.carry.ar}</dd></div><div><dt>Potions</dt><dd>${Object.values(q.carry.pots).reduce((x, y) => x + y, 0)}</dd></div></dl>${btn('dayGo', 'Next fight', 'lime big')}${link('leave', 'Continue later', 'home')}`, 1);
}
async function drill(b) { // training: the same rules and the same animations, with nothing at stake
  while (b.step < LESSONS.length) {
    const L = LESSONS[b.step]; b.read = L.read ? { k: L.foe, p: .8 } : null; b.sense = null; await play(beginTurn(b, 0).ev); if (B !== b) return; bars();
    const a = await pick(); if (B !== b) return; await play(act(b, 0, a)); if (B !== b) return; bars();
    if (L.k !== 'fwd' || options(b, 0).strike) b.step++; else continue;
    beginTurn(b, 1); if (L.foe) { await wait(300); await play(act(b, 1, { k: L.foe })); if (B !== b) return; bars(); }
  }
  Sound.setFight(false); b.paid = 1; b.bubble = { i: 1, s: 'You will do. Try not to die.' }; await wait(1700); if (B !== b) return; b.bubble = null; S.h.train = 0; save();
  const q = (i, n, t) => `<div class="item tip">${ic(i, 24)}<div><b>${n}</b><small>${t}</small></div></div>`;
  sheet(`<h2>You are ready to be thrown in</h2><div class="list">${q('axe', 'Pit fights', 'Find these at the barracks. Easy coins and experience, any time you need to grow stronger.')}${q('strike', 'Arena clashes', 'Nine in every arena, the last against its champion. Each champion breaks a link of your collar, and champions rarely show mercy.')}${q('market', 'Market', 'Coins buy weapons, armour, spells and potions.')}${q('skull', 'Losing', 'The winner decides whether you live, and mercy is rarer in the arena than in the pit. If they kill you, that captive is gone for good.')}</div>${btn('leave', 'To the barracks', 'lime big', 0, 'home')}`, 1);
}
function victory(b) { const e = b.s[1].f; clamour(b, .4, () => !b.paid); sheet(`<h2>${esc(e.name)} is on their knees</h2><p class="dimmer">The arena goes quiet. They are waiting for your answer. The mercy you show is remembered when you fall.</p><div class="two">${btn('end', 'Spare<small>25% more experience</small>', 'dark tall', 0, 'mercy')}${btn('end', 'Kill<small>25% more coins</small>', 'lime tall', 0, 'finish')}</div>`, 1); }
async function finish(how) {
  const b = B, h = S.h, e = b.s[1].f; if (!b || b.paid) return; b.paid = 1; shut();
  const pitf = b.mode === 'pit', lad = b.mode === 'ladder', W = SHOWS[b.rule], m = (pitf ? .5 : W ? W.c : 1) * (e.boss ? 1.6 : 1);
  const gr = 1 + .1 * (h.boons.greed || 0), souls = lad && h.arena > 5 ? Math.round(soulGain(h.endless) * gr) : 0, c = Math.round(coinGain(e.level) * gr * m * (1 + b.favour / 200) * (how === 'finish' || how === 'slain' ? 1.25 : 1)), x = Math.round(xpGain(e.level) * (pitf ? .5 : W ? W.x : 1) * (e.boss ? 1.3 : 1) * (how === 'mercy' ? 1.25 : 1)), boss = e.boss && lad && h.arena < 6;
  h.potions = { ...b.s[0].pots }; h.coins += c + b.stake * 2; h.wins++; h.rec.earned += c + b.stake; if (how !== 'blood') h.rec[how === 'mercy' ? 'spare' : 'kill']++; h.rec.mins += b.mins(); const at = h.arena; const ups = addXp(h, x); let drop = null, opened = null, crowned = false;
  let ally = null; if (b.rule === 'grudge') { ally = how === 'mercy' ? h.riv.find(r => r.n === e.name) : null; h.riv = h.riv.filter(r => r.n !== e.name); if (ally) h.riv.push({ ...ally, k: 'ally', w: 0, lv: e.level }); }
  const news = afterFight(h, b.mode); if (how === 'mercy' && !ally) remember(h, e);
  if (lad) { if (h.arena > 5) { h.souls += souls; h.endless++; h.best = Math.max(h.best, h.endless); } else if (++h.rung >= ARENA_FIGHTS) { const d = ARENAS[h.arena].boss.drop; if (!h.owned.includes(d)) { h.owned.push(d); drop = ITEMS[d]; } h.rung = 0; h.arena++; opened = ARENAS[h.arena]; if (h.arena > 5) crowned = h.won = true; } } else if (pitf) pit = null;
  save();
  if (how === 'finish') { act2[0].name = ''; await execute(0, b.mag); if (B !== b) return; pose(0, 'win', 260); } else if (how === 'mercy') await spare(0, b);
  if (B !== b) return; await wait(300); SFX.coin(); if (ups) SFX.up();
  sheet(`<h2>${crowned ? 'The Emperor is beaten' : how === 'blood' ? 'You drew first blood' : how === 'terror' ? 'They died of fear' : how === 'finish' || how === 'slain' ? { head: 'Beheaded', crush: 'Skull crushed', arm: 'Cut down', waist: 'Cut in two', run: 'Run through', fling: 'Broken', ash: 'Burned to ash', ice: 'Shattered', zap: 'Struck by lightning' }[b.last] : 'You let them live'}</h2>${boss && !crowned ? `<p>${BOSS_BEATEN[at]}</p>` : ''}${opened || crowned ? collar(h) : ''}${crowned ? '<p>The last link is broken.</p>' : ''}
    <dl class="sum loot"><div><dt>Coins</dt><dd class="gold">${num(c)}</dd></div><div><dt>Experience</dt><dd>${num(x)}</dd></div>${b.stake ? `<div><dt>Wager</dt><dd class="gold">+${num(b.stake)}</dd></div>` : ''}${souls ? `<div><dt>Souls</dt><dd class="soul">${souls}</dd></div>` : ''}</dl>
    ${ally ? `<p class="news">${ic('spare')}<span><b>${esc(e.name)}</b> owes you twice now, and will speak for you when you fall.</span></p>` : ''}${word(news)}${ups ? `<p><b>You are now level ${h.level}</b>, with ${ups * LEVEL_POINTS} new points to spend.</p>` : ''}${drop ? row(thumb(drop), esc(drop.n), `${drop.hi ? `${drop.lo}–${drop.hi} damage` : `${drop.ar} armour`}, now yours`, btn('trophy', 'Equip', 'dark', 0, drop.id, SLOTIC[drop.cls || drop.slot])) : ''}${opened ? `<p class="dimmer">${opened.n} is next.</p>` : ''}
    ${crowned ? btn('leave', 'Take your freedom', 'lime big', 0, 'freed') : ups ? btn('leave', 'Spend points', 'lime big', 0, 'hero') + link('leave', 'Barracks', 'home') : btn('leave', 'Continue', 'lime big', 0, 'home')}`, 1);
}
/* You are on your knees and it is their decision. The outcome is settled and saved before it is shown. */
async function judge(b, fled) {
  if (b.mode === 'daily') return dayEnd(b);
  if (b.paid) return; b.paid = 1; const h = S.h, e = b.s[1].f, pit0 = b.mode === 'pit', lad = b.mode === 'ladder', p = mercy(h, e, { pit: pit0, lad, favour: b.favour, yielded: fled }), al = friends(h)[0]; let live = !!b.limit || Math.random() < p, voice = null; if (!live && al) { voice = al; h.riv = h.riv.filter(r => r !== al); live = Math.random() < .6; }
  const at = pit0 ? 'a pit fight' : b.mode === 'show' ? 'a special fight' : h.arena > 5 ? `the Underworld, floor ${h.endless + 1}` : ARENAS[h.arena].n, x = fled ? 0 : Math.round(xpGain(e.level) * .25), c = b.stake ? 0 : Math.floor(h.coins * (lad && h.arena < 6 ? .3 : .15)), fell = live && lad && h.arena > 5 && h.endless % 5; let ups = 0;
  h.losses++; h.rec.mins += b.mins(); if (fled) h.rec.yield++; if (pit0) pit = null; if (b.rule === 'grudge') h.riv = h.riv.filter(r => r.n !== e.name); const news = afterFight(h, b.mode);
  if (live) { if (fell) h.endless -= fell; h.potions = { ...b.s[0].pots }; h.coins -= c; ups = addXp(h, x); } else { tomb = { ...h, by: e.name, at }; S.dead.unshift(tomb); S.dead.length = Math.min(20, S.dead.length); S.h = null; S.will = 1; }
  save(); if (b.limit) { Sound.setFight(false); SFX.lose(); await wait(500); if (B === b) defeat({ e, c, x, ups, fell, fled, news }); return; }
  const say2 = s => { const el = $('#acts'); if (el) el.innerHTML = s; }, name = esc(e.name); $('#acts').className = 'acts verdict';
  say2(`<div class="two judge">${ic('spare', 24)}${ic('skull', 24)}</div><p>${name} ${rnd(VERDICT.ask)}</p>`); act2[1].mood = 'mad'; act2[0].mood = 'hurt'; if (act2[0].name !== 'kneel') await pose(0, 'kneel', 420);
  await approach(1, 1.7);
  if (B !== b) return; await pose(1, 'stand', 260); Sound.setFight(false); let calling = 1; b.close = 1.08; clamour(b, clamp(p, .15, .85), () => calling); if (voice) { say2(`<div class="two judge">${ic('spare', 24)}${ic('skull', 24)}</div><p>${esc(voice.n)}, whom you once spared, shouts from the stands: “This one let me live!”</p>`); cheer(.5); await wait(2600); if (B !== b) return; } for (let i = 0; i < 3; i++) { Sound.play('drumLow', { v: .9, wet: .6 }); shake = 4 + i * 2; pose(1, { ...POSES.stand, lean: -4 - i * 3, head: -8 - i * 7, aU: 20 + i * 52, aF: 40 + i * 58, w: 100 + i * 40 }, 420, 'io'); await wait(i < 2 ? 700 : 900); if (B !== b) return; } calling = 0; b.close = 1; // the weapon climbs with every drum
  b.bubble = { i: 1, s: rnd(live ? VERDICT.spare : VERDICT.kill) }; say2(`<div class="two judge ${live ? 'l' : 'k'}">${ic('spare', 24)}${ic('skull', 24)}</div><p>${live ? `${name} lets you live.` : `${name} takes your life.`}</p>`);
  if (live) { cheer(.4); await wait(1100); if (B !== b) return; b.bubble = null; await spare(1, b); if (B !== b) return; return defeat({ e, c, x, ups, fell, fled, news, stake: b.stake }); }
  await wait(1200); b.bubble = null; await execute(1, e.arch === 'mage' ? ['bolt', 'frost', 'fire'].find(k => e.spells[k]) : null); act2[0].mood = 'ko'; pose(1, 'win', 400); SFX.lose(); await wait(1700); if (B !== b) return; B = null; tweens = []; go('grave');
}
function defeat({ c, x, ups, fell, fled, news = [], stake = 0 }) {
  const h = S.h, tips = ['An early yield is judged more kindly than a beating.', 'New armour stretches a fight further than anything else.', 'A taunt that lands spoils their aim for two turns.', 'Rest when they are far away, never when they are next to you.', 'Being fooled costs you twice: their blows land harder and yours land softer. Battle IQ fixes that.', 'Guard against a Power blow, and your next hit does far more.', 'A mace breaks heavy armour fastest.', 'The same spell needs time to recover. Learn a second one, or keep a weapon ready.', 'Champions rarely let anyone live. Grow in the pit before you face one.', 'Fighters who spare others are spared more often.', `At ${CRY_CHA} charisma you can use a war cry, which ignores armour.`];
  sheet(`<h2>${fled ? 'You yielded' : 'You fell, and lived'}</h2><p>${stake ? `Your stake of ${num(stake)} coins is gone` : c ? `Corvane takes ${num(c)} coins for the surgeon` : 'Corvane pays the surgeon and says he will remember it'}${x ? `. You learned ${num(x)} experience` : ''}.${fell ? ` You wake on floor ${h.endless + 1}.` : ''}</p>${ups ? `<p><b>You are now level ${h.level}.</b></p>` : ''}${word(news)}<p class="dimmer">${rnd(tips)}</p>${btn('leave', 'Barracks', 'lime big', 0, 'home')}${link('leave', 'Market', 'market')}`, 1);
}

/* ---------- Input ---------- */
function buy(cost, ok) { const h = S.h; if (h.coins < cost) return toast('Not enough coins'); h.coins -= cost; h.rec.spent += cost; ok(h); SFX.coin(); save(); render(1); }
const ACT = {
  show: showSheet, showGo: () => { const q = showNow(S.h); if (!q.ready) return go('home'); if (q.stake) { S.h.coins -= q.stake; save(); } startFight(q.foes[0], 'show', { rule: q.r, queue: q.foes.slice(1), stake: q.stake }); },
  daily: daySheet, dayGo: () => { const q = day(); if (q.done) return daySheet(); if (!away) away = { h: S.h }; S.h = dailyHero(q.d); save(); startFight(dailyFoe(q.d, q.i), 'daily', { rule: 'daily', carry: q.carry }); },
  dayCopy: async () => { const q = day(), t = `Dust & Daggers daily challenge, ${q.d}: ${dayText(q)} beaten`; try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast(t); } },
  will: v => { const h = S.h, L = legacy(S.dead[0]); if (v === 'coins') h.coins += L.coins; else if (v === 'points') h.points += L.points; else { h.heir = v; if (!h.owned.includes(v)) h.owned.push(v); if (h.level >= heirLevel(h, ITEMS[v])) h.gear[ITEMS[v].slot] = v; } S.will = 0; save(); SFX.equip(); camp(); },
  go: v => { if (v === 'home') return S.h && camp(); go(v); }, new: () => { if (S.h) return sheet(`<h2>Bury ${esc(S.h.name)}?</h2><p>${esc(S.h.name)}, level ${S.h.level}, is lost once a new captive takes the collar.</p>${btn('close', `Keep ${esc(S.h.name)}`, 'lime big', 0, '', 'spare')}${link('fresh', 'New captive')}`); ACT.fresh(); },
  home: v => { D.home = +v; render(1); }, next: () => { if (++tale.i < tale.p.length) return render(); const f = tale.then; f(); }, back: () => { tale.i--; render(); }, skip: () => { tale.i = tale.p.length; tale.then(); },
  read: () => { const h = S.h; tell([...PROLOGUE(h), ...CHAPTERS.slice(0, h.arena + 1).map((p, i) => ({ a: ARENAS[i].id, who: 'boss', b: i, t: ARENAS[i].n, p })), ...(h.won ? FREEDOM(h) : [])], 'Close', 'check', () => go('hero')); },
  roll: () => sheet(`<h2>The dead</h2><div class="list">${S.dead.map((h, i) => `<button class="tomb" data-a="grave" data-v="${i}">${ic(h.won ? 'crown' : 'grave')}<span><b>${esc(h.name)}</b><small>${HOMES[h.home].n}, level ${h.level}, ${h.wins} wins. Killed by ${esc(h.by)}</small></span></button>`).join('')}</div>${link('close', 'Close')}`), grave: v => { tomb = S.dead[v]; go('grave'); },
  fresh: () => { D = { home: 0, name: rnd(NAMES), look: { skin: SKINS[2], hair: 1, hairCol: HAIRC[2], eye: EYES[0], beard: 0, paint: 0, tunic: TUNICS[0], build: 1, scale: 1 } }; go('create'); },
  look: (v, d) => { D.look[d.k] = v; render(1); }, cyc: (v, d) => { D.look[d.k] = (D.look[d.k] + +v + +d.n) % +d.n; render(1); }, rand: () => { D = { home: D.home, name: D.edit ? D.name : rnd(NAMES), look: randLook(), edit: D.edit }; render(1); },
  bare: () => { S.h.bare = S.h.bare ? 0 : 1; save(); render(1); }, mirror: () => { D = { name: S.h.name, look: { ...S.h.look }, edit: 1 }; go('create'); }, saveLook: () => { if (!D.name.trim()) return toast('Your gladiator needs a name'); S.h.name = D.name.trim(); S.h.look = D.look; save(); go('hero'); },
  toStats: () => { if (!D.name.trim()) return toast('Your gladiator needs a name'); go('stats'); },
  preset: v => { const s = spread(PRESET[v], START_POINTS, Math.random); alloc = {}; for (const k in s) alloc[k] = s[k] - 1; render(1); },
  plus: v => { if (left() > 0) { alloc[v] = (alloc[v] || 0) + 1; render(1); } }, minus: v => { if (alloc[v]) { alloc[v]--; render(1); } },
  begin: () => { const s = {}; for (const [k] of STATS) s[k] = 1 + (alloc[k] || 0); S.h = newHero(D.name.trim(), D.look, s); S.h.home = D.home; S.h.stats[HOMES[D.home].k] += HOME_BONUS; pit = null; S.h.seen = -1; S.h.train = 1; if (S.h.name.toLowerCase() === 'lacksea1') { maxOut(S.h); toast('Welcome, lacksea1. Everything is yours'); } save(); tell(PROLOGUE(S.h), 'Take up the sword', 'strike', camp); Sound.play('hornLose', { v: .6, wet: .7 }); },
  confirm: () => { const h = S.h; for (const k in alloc) { h.stats[k] += alloc[k]; h.points -= alloc[k]; } alloc = {}; save(); SFX.up(); render(1); toast('Your strengths are set'); },
  fight: v => { const f = nextFoe(), k = [S.h.arena, S.h.rung, S.h.endless, S.h.level, S.h.losses].join(); if (v !== 'go' && ACT.told !== k && ready(f).o < .35) { ACT.told = k; return sheet(`<h2>You are not ready</h2><p>${plight(f)} As you are, you would lose to ${esc(f.name)} most of the time, and losing can be the end of you.</p><p class="dimmer">${advice()}${S.h.points ? ` You also have ${S.h.points} points to spend.` : better() ? ' You can also afford better gear.' : ''}</p>${btn('pit', 'Pit fight', 'lime big')}${link('fight', 'Fight anyway', 'go', 'strike')}`); } startFight(f, 'ladder'); }, pit: () => startFight(pitFoe(), 'pit'), reroll: () => { pit = null; render(1); }, av: v => { arenaView.v = arenaView() + +v; render(1); },
  tab: v => { tab = v; preview = null; render(1); ui.querySelector('.scroll').scrollTop = 0; }, shop: v => { go('market'); tab = v; render(); }, try: v => { preview = preview === v ? null : v; },
  buy: v => buy(priceFor(S.h, ITEMS[v].cost), h => { h.owned.push(v); h.gear[ITEMS[v].slot] = v; preview = null; toast(`${ITEMS[v].n} equipped`); }),
  equip: v => { S.h.gear[ITEMS[v].slot] = v; preview = null; save(); SFX.equip(); render(1); }, sell: v => { const h = S.h; h.owned = h.owned.filter(i => i !== v); delete h.ench[v]; delete h.forge[v]; preview = null; h.coins += Math.floor(ITEMS[v].cost * .5); SFX.coin(); save(); render(1); },
  spell: v => buy(priceFor(S.h, spellCost(v, S.h.spells[v] || 0)), h => { h.spells[v] = (h.spells[v] || 0) + 1; toast(`${SPELLS[v].n} ${h.spells[v] > 1 ? 'grows stronger' : 'learned'}`); }),
  rune: v => buy(priceFor(S.h, enchCost(ITEMS[S.h.gear.weapon])), h => { h.ench[h.gear.weapon] = v; toast(`${ENCH[v].n} carved`); }),
  boon: v => { const h = S.h, c = boonCost(h, v); h.souls -= c; h.boons[v] = (h.boons[v] || 0) + 1; SFX.up(); save(); render(1); }, forge: v => { const h = S.h, c = forgeCost(h, v); h.souls -= c.souls; h.coins -= c.coins; h.forge[v] = (h.forge[v] || 0) + 1; SFX.equip(); save(); render(1); },
  potion: v => buy(priceFor(S.h, POTIONS[v].cost + S.h.level * 4), h => { h.potions[v]++; }),
  act: v => {
    if (!pickRes) return; const me = B.s[0];
    if (v === 'magic') return sheet(`<div class="row"><h2 class="grow">Magic</h2><span class="pts"><b>${me.mp}</b> of ${me.d.mp} mana</span></div>${Object.keys(S.h.spells).map(id => { const s = SPELLS[id], c = manaCost(S.h, id), p = spellPower(S.h, id), cd = (me.cd || {})[id] || 0; return row(sign(id), s.n, s.d + (p ? `. Power ${p}` : '') + (s.range ? `, ${Math.round(spellChance(B, 0, id) * 100)}% to hit` : ''), btn('cast', cd ? `${cd} turn${cd > 1 ? 's' : ''}` : c, 'dark', cd ? 'You cast that too recently' : me.mp < c ? 'Not enough mana' : 0, id, cd ? 'rest' : 'magic')); }).join('')}${link('close', 'Back')}`);
    if (v === 'potion') return sheet(`<h2>Potions</h2>${Object.entries(POTIONS).map(([id, p]) => row(sign(id), p.n, `${p.d}. You have ${me.pots[id]}`, btn('drink', me.pots[id], 'dark', me.pots[id] ? 0 : 'None left', id, 'potion'))).join('')}${link('close', 'Back')}`);
    choose({ k: v });
  },
  cast: v => choose({ k: 'spell', id: v }), drink: v => choose({ k: 'potion', id: v }), end: v => finish(v), trophy: (v, d, el) => { S.h.gear[ITEMS[v].slot] = v; save(); SFX.equip(); el.outerHTML = '<span class="dimmer">In use</span>'; },
  leave: v => { if (away) { S.h = away.h; away = null; save(); if (!S.h) v = 'title'; } B = null; Sound.setFight(false); pickRes = null; tweens = []; if (v === 'freed') { SFX.win(); return tell(FREEDOM(S.h), 'Go down', 'depths', () => go('home')); } if (v === 'home') return camp(); go(v); }, close: shut,
  pause: () => { if (B && B.mode === 'train' && !B.paid) return sheet(`<h2>Paused</h2>${toggles()}${btn('close', 'Keep going', 'lime big', 0, '', 'strike')}${link('untrain', 'Skip the tutorial')}`); if (B && B.mode === 'daily' && !B.paid && B.over === null && sheetEl.hidden) return sheet(`<h2>Paused</h2>${toggles()}<p class="dimmer">If you yield, today’s challenge is over.</p>${btn('close', 'Keep fighting', 'lime big', 0, '', 'strike')}${link('flee', 'Yield')}`); if (B && !B.paid && B.over === null && sheetEl.hidden) sheet(`<h2>Paused</h2>${toggles()}<p class="dimmer">If you yield, you lose the fight and ${esc(B.s[1].f.name)} decides if you live: ${Math.round(mercy(S.h, B.s[1].f, { pit: B.mode === 'pit', lad: B.mode === 'ladder', favour: B.favour, yielded: 1 }) * 100)}% chance.</p>${btn('close', 'Keep fighting', 'lime big', 0, '', 'strike')}${link('flee', 'Yield')}`); },
  flee: () => { const b = B; shut(); if (b.over !== null) return; if (!pickRes) return toast('Wait for your turn'); b.over = 1; pickRes = null; B.bubble = null; judge(b, 1); },
  snd: () => { S.snd = S.snd ? 0 : 1; Sound.on = !!S.snd; if (S.snd) wake(); Sound.setFight(!!(S.snd && B && B.over === null)); if (Sound.ctx) Sound.master.gain.value = S.snd ? .9 : 0; save(); $('#tg').innerHTML = toggles(1); }, fast: () => { S.fast = S.fast ? 0 : 1; save(); $('#tg').innerHTML = toggles(1); },
  train: () => { const f = makeFoe(1, HASK, seeded(7)); f.gear = { weapon: 'mace0', chest: 'chest0', gloves: 'gloves0', boots: 'boots0' }; f.stats = { ...f.stats, vit: 14, str: 1, def: 1, agi: 1, cha: 1 }; startFight(f, 'train'); }, untrain: () => { S.h.train = 0; save(); B = null; Sound.setFight(false); pickRes = null; tweens = []; shut(); camp(); },
  settings: () => sheet(`<h2>Menu</h2>${toggles()}${btn('code', 'Move this save', 'dark')}${btn('leave', 'Title screen', 'dark', 0, 'title')}${link('close', 'Close')}`),
  code: () => { sheet(`<h2>Save code</h2><p class="dimmer">Copy this code, paste it here on your other device, then load it.</p><textarea id="saveCode" rows="4" spellcheck="false" aria-label="Save code"></textarea><div class="two">${btn('copy', 'Copy', 'dark')}${btn('loadCode', 'Load', 'dark')}</div>${link('close', 'Close')}`); $('#saveCode').value = btoa(unescape(encodeURIComponent(JSON.stringify(S.h)))); },
  copy: async () => { try { await navigator.clipboard.writeText($('#saveCode').value); toast('Copied'); } catch (e) { $('#saveCode').select(); toast('Select the code and copy it'); } },
  loadCode: () => { let h = null; try { h = cleanHero(JSON.parse(decodeURIComponent(escape(atob($('#saveCode').value.trim()))))); } catch (e) { /* not a code */ } if (!h) return toast('That code does not work. Copy all of it and try again.'); S.h = h; pit = null; save(); camp(); toast(`Welcome back, ${h.name}`); },
};
const toggles = inner => { const q = (k, n, on) => `<button class="sw2" role="switch" aria-checked="${!!on}" data-a="${k}">${ic(k === 'snd' ? 'sound' : 'fast')}<span>${n}</span><b>${on ? 'On' : 'Off'}</b></button>`, x = q('snd', 'Sound', S.snd) + q('fast', 'Fast fights', S.fast); return inner ? x : `<div id="tg">${x}</div>`; };
$('#app').addEventListener('click', ev => {
  wake(); if (ev.target === sheetEl && !sheetEl.dataset.keep) return shut();
  const el = ev.target.closest('[data-a]'); if (!el) return;
  if (el.getAttribute('aria-disabled') === 'true') { SFX.no(); if (el.dataset.off) toast(el.dataset.off); return; }
  SFX.tap(); ACT[el.dataset.a](el.dataset.v, el.dataset, el);
});
/* Holding a plus or minus keeps it going, faster the longer it is held. */
let hold = 0;
const letGo = () => { clearTimeout(hold); hold = 0; };
ui.addEventListener('pointerdown', ev => {
  const b = ev.target.closest('.pm'); letGo(); if (!b || ev.button) return;
  const { a, v } = b.dataset, was = scr; let n = 0;
  const again = () => { if (scr !== was) return letGo(); ACT[a](v); hold = setTimeout(again, ++n > 12 ? 30 : 90); };
  hold = setTimeout(again, 420);
});
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, letGo);
ui.addEventListener('contextmenu', ev => { if (ev.target.closest('.pm')) ev.preventDefault(); });
ui.addEventListener('input', e => { if (e.target.id === 'heroName') D.name = e.target.value; });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheetEl.hidden && !sheetEl.dataset.keep) shut(); });

const start = hot => {
  load(hot); if (hot && hot.D && (hot.scr === 'create' || hot.scr === 'stats')) { D = hot.D; scr = hot.scr; alloc = hot.alloc || {}; }
  $('#app').style.setProperty('--plaster', `url(${grit().toDataURL()})`); fit(); render(); requestAnimationFrame(frame); for (const n of [10, 15, 20, 25]) document.fonts.load(`${n * 2}px "Jersey ${n}"`).catch(() => {});
};
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ S: kept(), D, scr, alloc }));
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
}
