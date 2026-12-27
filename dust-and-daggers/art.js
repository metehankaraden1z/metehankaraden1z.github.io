/* Dust & Daggers: figure painting. Fresco manner: flat pigment, two passes of shade, one light from screen left. */
const INK = '#181411', RAD = Math.PI / 180, cache = {};
const P = s => cache[s] || (cache[s] = new Path2D(s));
function mix(a, b, t) {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = n(a), y = n(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const memo = {}, tone = (k, f) => memo[k] || (memo[k] = f());
const flesh = s => tone('f' + s, () => ({ b: s, l: mix(s, '#ffe6bd', .42), s: mix(s, '#3d1017', .5), d: mix(s, '#1c080c', .72) }));
const cloth = s => tone('c' + s, () => ({ b: s, l: mix(s, '#fff0d2', .3), s: mix(s, '#1a0d12', .5), d: mix(s, '#0e0709', .72) }));
const metal = s => tone('m' + s, () => ({ b: s, l: mix(s, '#fff8e6', .68), s: mix(s, '#15110f', .55), d: mix(s, '#0b0908', .78), m: 1 }));
const rng0 = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let LW = 1.9; // contour weight: bold enough to read as a drawing, not a photograph
let CUT = null; // which part is missing, or the only part to draw: head | arm | lower | upper | armonly
let WOUND = 0; // 0 clean, 1 near death
let LX = -1; // light direction in the figure's own space; flips with the figure so the sun stays put

/* One painted form: ground colour, two shade passes, a lit edge, a thin contour in its own dark. */
function form(c, p, k, d = 4, line = .9) {
  if (typeof p === 'string') p = P(p);
  c.fillStyle = k.b; c.fill(p);
  if (d) {
    c.save(); c.clip(p);
    const cut = (x, y, col, a) => { const q = new Path2D(); q.rect(-600, -600, 1200, 1200); q.addPath(p, new DOMMatrix([1, 0, 0, 1, x, y])); c.globalAlpha *= a; c.fillStyle = col; c.fill(q, 'evenodd'); c.globalAlpha /= a; };
    cut(LX * d * 1.35, -d * .6, k.s, .6);
    cut(-LX * d * .5, d * .3, k.l, k.m ? .85 : .45);
    c.restore();
  }
  if (line) { c.strokeStyle = k.d; c.globalAlpha *= .92; c.lineWidth = line * LW; c.lineJoin = c.lineCap = 'round'; c.stroke(p); c.globalAlpha /= .92; }
}
function stroke(c, d, col, w, a = 1) { c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(typeof d === 'string' ? P(d) : d); c.restore(); }
function wash(c, d, col, a = 1) { c.save(); c.globalAlpha *= a; c.fillStyle = col; c.fill(typeof d === 'string' ? P(d) : d); c.restore(); }
const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };
const oval = (x, y, a, b, r = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, r, 0, 7); return p; };
const at = (x, y, a, l) => [x + Math.sin(a * RAD) * l, y + Math.cos(a * RAD) * l];
/* Closed Catmull-Rom curve through points. */
function smooth(pts) {
  const p = new Path2D(), n = pts.length, g = i => pts[(i + n) % n]; p.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) { const [a, b, e, f] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; p.bezierCurveTo(b[0] + (e[0] - a[0]) / 6, b[1] + (e[1] - a[1]) / 6, e[0] - (f[0] - b[0]) / 6, e[1] - (f[1] - b[1]) / 6, e[0], e[1]); }
  p.closePath(); return p;
}
/* A limb: spine points with separate back and front widths, so muscle sits where it should. */
function tube(sp) {
  const L = [], R = [];
  sp.forEach(([x, y, wb, wf], i) => { const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1; L.push([x - dy / q * wb, y + dx / q * wb]); R.push([x + dy / q * wf, y - dx / q * wf]); });
  return smooth([...L, ...R.reverse()]);
}
const bone = (a, ang, len, prof, W = 1) => prof.map(([t, wb, wf]) => [...at(...a, ang, len * t), wb * W, wf * W]);

/* Angles in degrees: 0 hangs down, 90 points forward, 180 points up. */
const pz = (lean, head, aU, aF, w, bU, bF, f1, f2, b1, b2, y = 0, rot = 0) => ({ lean, head, aU, aF, w, bU, bF, f1, f2, b1, b2, y, rot });
const POSES = {
  idle: pz(9, -4, -26, 58, 118, 34, 92, 34, -6, -10, -48), stand: pz(1, 0, -14, 14, 78, 10, 44, 12, 2, -8, -16),
  walk1: pz(13, -6, -30, 48, 112, 36, 88, 40, 14, -22, -56), walk2: pz(13, -6, -14, 56, 116, 28, 84, -6, -58, 32, 6, 3),
  windup: pz(-12, 4, 166, 214, 262, 52, 100, 38, 4, -10, -46), windupBig: pz(-22, 8, 186, 240, 296, 70, 118, 50, 0, -4, -56),
  slash: pz(30, -10, 74, 64, 52, -24, 24, 56, 2, -36, -58), draw: pz(-6, 2, -70, 34, 90, 48, 96, 30, 0, -12, -46),
  shove0: pz(-10, -4, -40, 70, 120, -30, 90, 30, 0, -18, -40), shove: pz(30, -10, 84, 92, 100, 78, 90, 60, -4, -40, -60),
  thrust: pz(27, -8, 80, 89, 90, -34, 14, 58, 0, -40, -58), leap: pz(18, -8, 172, 214, 250, 74, 112, 82, -16, -32, -92, 46, 6),
  hurt: pz(-22, -16, -44, 4, 84, -12, 34, 34, 6, -4, -34), dodge: pz(-32, 14, 6, 66, 140, 62, 112, 44, -8, -4, -62),
  block: pz(-4, -4, -28, 36, 112, 74, 120, 38, -4, -18, -52), taunt: pz(8, -6, -46, 16, 62, 92, 98, 26, 0, -14, -34),
  cast: pz(12, -4, -40, 8, 52, 98, 102, 38, 0, -20, -48), chant: pz(-10, -14, 150, 168, 176, 140, 166, 20, 0, -14, -26),
  rest: pz(34, 8, 28, 8, 4, 44, 20, 44, -18, -4, -54), drink: pz(-10, -18, -24, 16, 82, 94, 166, 20, 0, -12, -28),
  win: pz(-5, -10, 166, 176, 180, -30, 58, 18, 0, -16, -24), kneel: pz(24, 22, 18, 26, 92, 8, 14, 80, 0, 2, -86),
  ko: pz(-8, -10, 120, 150, 200, 100, 140, 20, 6, -4, -12, -14, -84),
};
const lerpPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };

/* ---------- Arms and armour, after real gladiatorial gear ---------- */
const wood = t => cloth(t > 3 ? '#3a2620' : '#7a5232'), leather = cloth('#6b3f26'), gold = metal('#c99a34'), bronze = metal('#a86f36'), bonec = metal('#d8caa6');
const BLADES = ['M-3,-9 L-4.500,-34 L0,-44 L4.500,-34 L3,-9Z', 'M-5,-9 C-6,-24 -3.800,-36 -5.500,-48 L0,-64 L5.500,-48 C3.800,-36 6,-24 5,-9Z', 'M-4,-9 L-5,-36 C-6,-50 4,-60 18,-70 C16,-56 8,-46 5,-34 L4,-9Z', 'M-4.600,-9 L-4,-76 L0,-86 L4,-76 L4.600,-9Z', 'M-4,-9 C-3,-40 -10,-62 -2,-92 C8,-72 10,-40 5,-9Z', 'M-4,-9 L-5,-48 C-6,-72 6,-88 26,-86 C16,-76 10,-66 8,-50 L5,-9Z', 'M-6,-9 C-12,-36 -10,-68 6,-98 C5,-84 12,-78 7,-68 C13,-60 9,-50 7,-44 C11,-32 7,-20 6,-9Z'];
function drawWeapon(c, it, ench, t) {
  const m = metal(it.id === 'cinderblade' ? '#b5452a' : it.id === 'salthook' ? '#56696b' : MATS[it.t].c), s = 1 + it.t * .025, w = wood(it.t), trim = it.t > 3 ? gold : bronze;
  c.save(); c.scale(s, s);
  if (it.cls === 'sword') {
    form(c, BLADES[it.t], m, 2.2, .7); stroke(c, it.t === 2 || it.t === 5 ? 'M0,-12 L0,-40' : 'M.4,-12 L.4,-52', m.d, 1, .6); stroke(c, 'M-1,-12 L-1.400,-40', m.l, .7, .8);
    form(c, 'M-10,-10 C-6,-13 6,-13 10,-10 L9,-6 C4,-5 -4,-5 -9,-6Z', trim, 1.6, .7); form(c, 'M-2.800,-6 L2.800,-6 L3.200,8 L-3.200,8Z', leather, 1.4, .6); stroke(c, 'M-3,-2 L3,-1 M-3,2 L3,3', leather.d, .8); form(c, circ(0, 11, 4.4), trim, 1.5, .7);
  } else if (it.cls === 'axe') {
    form(c, 'M-2.600,20 C-3.200,-10 -2,-40 -2.600,-80 L2.600,-80 C2,-40 3.200,-10 2.600,20Z', w, 1.4, .7);
    if (it.id === 'salthook') form(c, 'M-4,-88 L4,-88 L4,-56 C16,-56 24,-62 26,-74 L34,-60 C28,-44 14,-40 0,-40 C-14,-40 -28,-44 -34,-60 L-26,-74 C-24,-62 -16,-56 -4,-56Z', m, 3, .8);
    else {
      const big = it.t > 2, h = big ? 'M2,-74 C10,-76 20,-84 27,-94 C36,-74 36,-52 27,-34 C20,-46 10,-54 2,-56Z' : 'M2,-73 C10,-74 16,-78 21,-84 C27,-70 27,-58 21,-46 C16,-52 10,-56 2,-57Z';
      form(c, h, m, 3, .8); stroke(c, big ? 'M25,-88 C32,-72 32,-54 25,-40' : 'M19,-79 C24,-68 24,-60 19,-51', m.l, 1.6, .9);
      if (it.t > 2) { c.save(); c.scale(-1, 1); LX *= -1; if (it.t === 3) form(c, 'M2,-70 L18,-64 L2,-60Z', m, 2, .7); else { form(c, h, m, 3, .8); stroke(c, 'M25,-88 C32,-72 32,-54 25,-40', m.l, 1.6, .5); } LX *= -1; c.restore(); }
      form(c, 'M-4,-77 L4,-77 L4,-53 L-4,-53Z', trim, 1.5, .6);
    }
    stroke(c, 'M-3,4 L3,6 M-3,9 L3,11 M-3,14 L3,16', leather.d, 1.4);
  } else if (it.cls === 'mace') {
    form(c, 'M-2.800,20 L-2.800,-58 L2.800,-58 L2.800,20Z', w, 1.4, .7);
    if (it.id === 'mudmaul' || it.t === 3 || it.t === 4) { form(c, 'M-20,-56 C-22,-64 -22,-72 -20,-80 L20,-80 C22,-72 22,-64 20,-56Z', it.id === 'mudmaul' ? cloth('#7c7266') : m, 4, .8); form(c, 'M-6,-54 L-6,-82 L6,-82 L6,-54Z', trim, 2, .7); }
    else if (it.t < 2) { form(c, 'M-4,-30 C-12,-52 -11,-74 -3,-82 C5,-86 13,-74 11,-58 C10,-46 6,-36 4,-30Z', it.t ? wood(0) : w, 4, .8); if (it.t) for (const [x, y] of [[-5, -60], [4, -70], [6, -54], [-1, -46]]) form(c, circ(x, y, 2.3), m, 1, .5); }
    else { for (const r of [-54, -27, 0, 27, 54]) { c.save(); c.translate(0, -66); c.rotate(r * RAD); form(c, 'M-3,6 L-4.500,-15 L0,-20 L4.500,-15 L3,6Z', m, 1.6, .7); c.restore(); } form(c, 'M-7,-54 C-11,-64 -8,-78 0,-80 C8,-78 11,-64 7,-54Z', m, 3, .8); }
  } else {
    form(c, 'M-2,56 L-1.800,-88 L1.800,-88 L2,56Z', w, 1.1, .7);
    form(c, it.t === 2 ? 'M-2.500,-82 C-14,-82 -15,-94 -14,-112 L-10,-98 C-8,-92 -5,-91 -2.500,-91 L0,-122 L2.500,-91 C5,-91 8,-92 10,-98 L14,-112 C15,-94 14,-82 2.500,-82Z' : !it.t ? 'M-2,-86 L0,-104 L2,-86Z' : it.t === 3 ? 'M-3,-82 C-8,-92 -6,-106 0,-124 C6,-106 8,-92 3,-82Z M-3,-84 L-14,-92 L-12,-84Z M3,-84 L14,-92 L12,-84Z' : 'M-3,-80 C-11,-92 -8,-108 0,-128 C8,-108 11,-92 3,-80Z', it.t ? m : w, 2.2, .7);
    if (it.t > 0 && it.t !== 2) stroke(c, 'M0,-86 L0,-116', m.l, .9, .8); form(c, 'M-3,-78 L3,-78 L3,-88 L-3,-88Z', trim, 1.2, .6); stroke(c, 'M-2.500,-6 L2.500,-4 M-2.500,-1 L2.500,1 M-2.500,4 L2.500,6', leather.d, 1.2);
  }
  if (ench) { const col = ENCH[ench].col, q = it.cls === 'sword' ? [-14, -52] : [-58, -88]; c.globalAlpha *= .55 + .3 * Math.sin(t / 260); c.globalCompositeOperation = 'screen'; c.strokeStyle = col; c.lineCap = 'round'; for (const lw of [9, 4]) { c.lineWidth = lw; c.beginPath(); c.moveTo(0, q[0]); c.lineTo(0, q[1]); c.stroke(); } }
  c.restore();
}
function drawShield(c, it) { // seen three-quarter on
  const m = metal(MATS[it.t].c), field = cloth(['#7a5232', '#8c2f22', '#23577f', '#8c2f22', '#6d1f1c', '#22242a', '#4d3a2c'][it.t]);
  if (it.t < 3) { const r = 19 + it.t * 3; c.save(); c.scale(.72, 1); form(c, circ(0, 0, r), it.t ? m : leather, 4, .9); form(c, circ(0, 0, r - 4), field, 5, .7); if (it.t) for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); wash(c, `M0,${-r + 7} C3,${-r + 11} 3,${-r + 14} 0,-8 C-3,${-r + 14} -3,${-r + 11} 0,${-r + 7}Z`, '#e8d6ae', .85); c.restore(); } form(c, circ(0, 0, 6.500), m, 2.500, .8); c.restore(); return; }
  const h = 40, b = it.t === 5 ? `M-16,${-h} C-4,${-h - 6} 14,${-h - 4} 20,${-h + 4} C23,-10 21,14 6,${h + 8} C-10,${h - 8} -20,8 -16,${-h}Z` : it.t === 6 ? `M-15,${-h - 6} C0,${-h + 2} 10,${-h - 2} 22,${-h - 10} C20,-16 24,10 8,${h + 10} C-6,${h - 6} -20,4 -15,${-h - 6}Z` : `M-16,${-h} C-4,${-h - 5} 12,${-h - 4} 20,${-h + 2} C23,-14 23,14 20,${h - 2} C12,${h + 4} -4,${h + 5} -16,${h} C-19,14 -19,-14 -16,${-h}Z`;
  form(c, b, m, 5, 1); c.save(); c.translate(2, 0); c.scale(.84, .9); form(c, b, field, 6, .6); c.restore();
  if (it.t < 5) { for (const s of [1, -1]) { c.save(); c.translate(2, 0); c.scale(1, s); wash(c, 'M0,-12 C-4,-20 -12,-24 -12,-33 C-6,-30 -2,-27 0,-22 L2,-36 L4,-22 C7,-27 11,-29 15,-31 C15,-23 8,-19 4,-12Z', it.t === 4 ? '#e3b64c' : '#ead9b2', .92); c.restore(); } wash(c, 'M-12,-3 L-5,-6 L-6,-1 L-1,-2 L-9,4 L-8,0Z M16,3 L9,6 L10,1 L6,2 L13,-4 L12,0Z', '#e3b64c', .9); }
  else stroke(c, `M4,${-h + 6} C6,-10 6,14 6,${h - 6}`, m.l, 2, .5);
  form(c, 'M-6,-9 C-2,-13 7,-13 10,-9 C12,-3 12,3 10,9 C7,13 -2,13 -6,9 C-8,3 -8,-3 -6,-9Z', m, 3, .8);
}
/* Heads are painted in profile on a 100-unit skull, facing right. */
const GRILLE = 'M2,-12 L46,-12 C48,14 41,40 26,53 C12,48 1,38 -4,22Z';
function grille(c, m) { form(c, GRILLE, m, 4, 1); c.save(); c.clip(P(GRILLE)); c.fillStyle = '#0d0a09'; for (let y = -6; y < 50; y += 6.5) for (let x = 6; x < 46; x += 6) c.fillRect(x + (y % 13 ? 0 : 1), y, 3.4, 4); c.restore(); stroke(c, 'M22,-12 L22,51', m.d, 2.4); }
function plume(c, d, col, n = 18) { const k = cloth(col); form(c, d, k, 6, 1); c.save(); c.clip(P(d)); c.strokeStyle = k.d; c.globalAlpha *= .5; c.lineWidth = 1.2; for (let i = 0; i < n; i++) { const a = -2.9 + i / n * 2.7; c.beginPath(); c.moveTo(-8 + Math.cos(a) * 40, -8 + Math.sin(a) * 40); c.lineTo(-8 + Math.cos(a) * 104, -8 + Math.sin(a) * 104); c.stroke(); } c.restore(); }
function drawHelmet(c, it) {
  const v = it.id === 'viperhelm', m = metal(v ? '#5f7f5b' : MATS[it.t].c), t = v ? 1 : it.t;
  if (it.crown) return laurel(c);
  if (t === 0) { form(c, 'M-47,2 C-56,-34 -34,-64 2,-64 C30,-62 41,-40 39,-19 C16,-25 -16,-20 -47,2Z', leather, 6, 1); form(c, 'M-48,4 C-24,-16 14,-22 40,-17 L40,-10 C16,-15 -20,-8 -46,12Z', cloth('#4e2c1b'), 2.5, .8); stroke(c, 'M-6,-8 C-2,20 6,44 20,52', leather.d, 3.4); stroke(c, 'M0,-62 C-8,-46 -10,-32 -8,-18', leather.d, 1.4, .7); return; }
  if (t === 2) plume(c, 'M34,-44 C34,-76 -4,-92 -36,-78 C-66,-64 -76,-26 -66,10 C-58,-2 -52,-14 -47,-26 C-36,-52 6,-66 34,-44Z', '#8c2f22');
  if (t === 4) { plume(c, 'M46,-44 C54,-84 10,-112 -30,-98 C-72,-82 -86,-36 -74,14 C-64,0 -56,-14 -50,-28 C-36,-58 14,-70 46,-44Z', '#a8321f', 24); form(c, 'M40,-42 C36,-68 0,-80 -28,-68 C-48,-58 -58,-34 -54,-14 L-46,-18 C-38,-52 14,-64 40,-42Z', m, 4, 1); }
  if (t === 5) { form(c, 'M50,-52 C58,-66 52,-84 36,-88 C38,-80 34,-76 28,-76 C-10,-84 -58,-66 -60,-8 L-48,-14 C-40,-48 0,-62 26,-52 C36,-48 44,-46 50,-52Z', m, 5, 1); wash(c, circ(40, -72, 3), '#e3b64c'); }
  if (t === 6) { form(c, 'M-14,-56 C-44,-66 -70,-90 -76,-118 C-50,-104 -20,-90 6,-62Z', bonec, 6, 1); stroke(c, 'M-60,-98 L-54,-104 M-46,-84 L-38,-92 M-32,-74 L-24,-82', bonec.d, 1.6); }
  if (t < 3) {
    form(c, 'M-44,6 C-54,16 -62,26 -66,34 C-52,38 -38,32 -30,22Z', m, 3, 1);
    form(c, 'M-48,14 C-58,-30 -36,-64 2,-64 C30,-62 43,-40 41,-20 L15,-17 C5,-16 1,-10 0,0 L-6,20 C-20,16 -34,16 -48,14Z', m, 7, 1);
    form(c, 'M-4,-6 L15,-5 C16,10 24,24 27,44 C14,48 0,36 -7,19Z', m, 4, 1); form(c, 'M42,-28 C16,-36 -20,-34 -50,-14 L-50,-6 C-20,-26 14,-28 42,-18Z', v ? gold : metal(mix(MATS[it.t].c, '#d9a93a', .4)), 2.5, .8);
    if (v) { form(c, 'M38,-24 C46,-40 60,-44 58,-60 C56,-72 42,-72 40,-62 C46,-64 50,-60 47,-54 C42,-46 32,-42 28,-28Z', gold, 3, 1); wash(c, circ(50, -64, 2), '#8c2f22'); }
    return;
  }
  if (t === 3) form(c, 'M40,-40 C26,-84 -40,-86 -60,-18 L-49,-16 C-38,-56 10,-68 40,-40Z', m, 4, 1);
  form(c, 'M-44,14 C-56,22 -64,32 -68,40 C-50,46 -30,38 -20,28Z', m, 3, 1);
  if (t === 3) { form(c, 'M-49,20 C-60,-34 -32,-66 4,-65 C38,-62 52,-30 47,0 C46,24 40,45 27,55 C11,51 -5,44 -12,30 C-24,24 -38,24 -49,20Z', m, 8, 1.1); wash(c, oval(33, -6, 6, 4.5), '#0d0a09'); stroke(c, oval(33, -6, 8, 6.4), m.d, 1.6); stroke(c, 'M-2,-20 C-10,0 -8,16 -12,30', m.d, 1.6, .7); return; }
  form(c, 'M-49,18 C-60,-32 -34,-65 3,-64 C36,-62 48,-34 47,-12 L2,-12 L-6,24 C-22,20 -36,20 -49,18Z', m, 8, 1.1); grille(c, t === 6 ? metal('#4a3c30') : m);
  form(c, t === 6 ? 'M-54,-4 C-30,-20 20,-26 58,-14 C50,-8 20,-10 -10,-6 C-30,-2 -44,4 -54,-4Z' : 'M-68,6 C-40,-18 28,-26 68,-10 C62,-2 44,-8 10,-10 C-24,-8 -48,4 -68,6Z', t === 5 ? metal('#8a6a30') : m, 3, 1);
  if (t === 6) { form(c, 'M46,-14 C56,-10 62,2 58,12 C54,8 50,4 44,2Z', bonec, 2, 1); wash(c, oval(26, -26, 8, 5, -.3), '#0d0a09', .85); }
}
function laurel(c) { for (const [x, y, r] of [[-44, 0, -1.9], [-46, -12, -1.4], [-40, -24, -.95], [-30, -34, -.65], [-18, -40, -.4], [-5, -43, -.2], [8, -43, .05], [20, -40, .3], [31, -34, .6]]) for (const s of [-1, 1]) { c.save(); c.translate(x, y); c.rotate(r + s * .55); form(c, 'M-3,0 C2,-5.500 11,-5 16,0 C11,4 2,4.500 -3,0Z', gold, 1.8, .7); c.restore(); } }

const SCALP = 'M34,-34 C30,-46 26,-51 14,-57 C-10,-65 -40,-57 -50,-31 C-57,-10 -51,12 -39,33 C-31,31 -25,22 -21,12 C-15,10 -13,0 -8,-8 C0,-11 6,-9 8,-15 C12,-27 21,-34 34,-34Z';
const HAIR = [null, [SCALP], ['M37,-35 C43,-68 14,-86 -16,-82 C-50,-76 -66,-44 -57,0 C-51,-8 -49,-24 -42,-36 C-30,-55 5,-59 37,-35Z'],
  ['M33,-34 C29,-49 25,-55 14,-58 C-20,-67 -57,-53 -59,-14 C-61,20 -56,46 -66,80 C-46,86 -24,76 -17,56 C-13,40 -21,18 -10,-4 C0,-10 6,-9 8,-15 C12,-27 21,-34 33,-34Z'],
  ['M-28,-58 C-46,-66 -44,-90 -24,-90 C-4,-90 -4,-66 -14,-58Z', SCALP], [SCALP, 'curl'],
  ['M-44,-22 C-66,-28 -82,-6 -76,22 C-72,46 -82,60 -90,72 C-66,76 -54,50 -56,26 C-58,8 -52,0 -40,6Z', SCALP],
  ['M35,-30 C49,-62 20,-95 -18,-91 C-68,-87 -88,-40 -75,0 C-66,28 -40,40 -24,29 C-14,16 -12,2 -6,-8 C4,-11 8,-19 12,-27 C20,-34 28,-34 35,-30Z', 'curl'],
  ['rope', SCALP], ['M34,-33 C29,-52 20,-62 -4,-64 C-42,-66 -62,-40 -60,-6 C-60,16 -58,32 -52,46 C-34,51 -14,48 -3,41 C3,24 -7,8 2,-10 C8,-22 19,-32 34,-33Z'],
  ['M-46,4 C-66,-2 -78,14 -70,30 C-60,44 -40,38 -38,22Z', SCALP], [SCALP, 'M10,-52 C28,-54 39,-42 38,-25 C35,-28 33,-29 31,-24 C28,-29 25,-28 23,-22 C20,-26 17,-24 14,-17 L2,-20Z'],
  ['M34,-36 C32,-62 8,-76 -18,-72 C-52,-66 -68,-40 -62,-10 C-60,8 -64,16 -72,24 C-54,32 -34,31 -24,14 C-16,6 -12,-4 -6,-10 C4,-14 13,-30 34,-36Z'], ['braid', SCALP]];
const FULLB = 'M-7,6 C-8,28 -3,47 12,59 C26,68 41,61 43,46 C43,38 41,34 38,31 C35,35 27,33 27,26 C29,21 36,21 40,18 C35,12 24,13 16,18 C8,20 1,14 -7,6Z';
const TASH = 'M41,15 C34,12 26,15 19,30 C26,29 33,26 41,22Z';
const BEARD = [null, null, [FULLB], ['M-7,6 C-8,34 1,56 9,76 C15,98 25,112 33,118 C44,96 53,68 43,44 C43,36 41,34 38,31 C35,35 27,33 27,26 C29,21 36,21 40,18 C35,12 24,13 16,18 C8,20 1,14 -7,6Z'], [TASH],
  ['M27,33 C24,48 30,66 39,73 C46,61 46,46 41,38 C39,32 36,32 27,33Z', TASH], ['M-8,2 C-9,24 -2,41 10,50 C19,52 23,41 21,30 C12,26 6,16 3,2Z'], [FULLB, 'chinbraid'],
  ['M42,14 C32,11 24,18 18,24 C12,28 8,24 10,17 C2,26 9,37 20,33 C29,30 35,25 42,21Z'], ['M-7,4 C-5,26 2,43 14,53 C26,59 39,57 41,46 C41,40 39,38 37,36 C30,43 16,42 8,28 C4,20 2,12 -2,2Z', TASH]];
function strands(c, d, k, ox, oy, n = 26, seed = 5) { // hair direction, combed out from the crown
  const R = rng0(seed); c.save(); c.clip(P(d)); c.lineWidth = 1.5; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R() * .2, r0 = 14 + R() * 26, r1 = 70 + R() * 40, b = a + .35; c.strokeStyle = R() < .32 ? k.l : k.d; c.globalAlpha = .16 + R() * .3; c.beginPath(); c.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0); c.quadraticCurveTo(ox + Math.cos(b) * r1 * .5, oy + Math.sin(b) * r1 * .5, ox + Math.cos(a) * r1, oy + Math.sin(a) * r1); c.stroke(); }
  c.restore();
}
function plait(c, x0, y0, x1, y1, k, n = 6, w = 8) { for (let i = 0; i < n; i++) { const t = i / (n - 1), s = w * (1 - t * .45); form(c, oval(x0 + (x1 - x0) * t + (i % 2 ? 2 : -2), y0 + (y1 - y0) * t, s, s * 1.05, i % 2 ? .5 : -.5), k, 2.5, .8); } form(c, circ(x1, y1 + w * .5, w * .42), gold, 1.4, .6); }
function hairMass(c, list, col, cap) {
  const k = cloth(col), R = rng0(11);
  for (const d of list) {
    if (cap && d === SCALP) continue;
    if (d === 'curl') { c.save(); c.clip(P(list[0])); for (let i = 0; i < 90; i++) { const x = -80 + R() * 120, y = -92 + R() * 124; c.strokeStyle = R() < .35 ? k.l : k.d; c.globalAlpha = .34; c.lineWidth = 1.7; c.beginPath(); c.arc(x, y, 3, R() * 6, R() * 6 + 4); c.stroke(); } c.restore(); }
    else if (d === 'rope') for (let i = 0; i < 8; i++) { const x = -50 + i * 5.2; form(c, tube([[x + 8, -30 + i, 3, 3], [x - 4, 6, 4, 4], [x - 7 + i, 44, 3.6, 3.6], [x - 9 + i * 1.4, 84 - (i % 3) * 9, 2.4, 2.4]]), k, 2, .8); }
    else if (d === 'braid') plait(c, -46, 18, -60, 104, k, 8, 9); else if (d === 'chinbraid') plait(c, 32, 62, 38, 110, k, 6, 7.5);
    else { form(c, d, k, 6, .9); strands(c, d, k, list === BEARD ? 10 : -16, -30); }
  }
}
const FACE = 'M12,72 C13,60 11,53 15,48 C21,52 31,54 36,48 C40,43 37,37 34,34 C37,33 40,31 39,28 C38,26 36,26 35,25 C38,24 42,22 40,18 C39,16 37,15 37,13 C42,14 50,13 50,9 C49,4 40,-6 38,-13 C41,-17 39,-30 33,-38 C22,-52 -8,-57 -28,-45 C-47,-32 -51,-8 -43,10 C-39,20 -34,26 -33,36 C-32,48 -38,60 -42,74Z';
function drawHead(c, f, mood, t) {
  const L = f.look, sk = L.shade ? mix(L.skin, '#a9d8c4', .6) : L.skin, k = flesh(sk), helm = ITEMS[f.gear.helmet], X = L.extra, hc = L.hairCol || '#2a1b1a', shut = t % 4200 < 110 || mood === 'ko' || mood === 'hurt';
  const hood = X === 'tusks' || X === 'ice', cap = (helm && !helm.crown) || hood || X === 'horns';
  const longHair = [3, 6, 8, 9, 13].includes(L.hair);
  if (longHair && cap && HAIR[L.hair]) hairMass(c, HAIR[L.hair], hc, 1);
  form(c, FACE, k, 7, 1.2);
  c.save(); c.clip(P(FACE)); // modelling: neck, cheek hollow, socket
  wash(c, 'M-42,78 C-34,54 -30,40 -14,40 C0,44 8,50 15,48 C20,52 14,60 14,78Z', k.s, .5); wash(c, 'M18,14 C10,22 8,36 14,47 C2,42 -4,26 0,10Z', k.s, .28); wash(c, 'M38,-14 C30,-15 20,-12 16,-4 C24,1 34,-1 38,-6Z', k.s, .42); wash(c, 'M22,6 C28,4 34,8 34,12 C28,14 22,12 22,6Z', k.l, .3); wash(c, 'M30,-34 C20,-44 2,-46 -8,-40 C6,-36 22,-30 34,-20Z', k.l, .28);
  if (L.paint === 1) wash(c, 'M-2,-14 L52,-12 L52,1 L-4,3Z', '#9b2c20', .85); if (L.paint === 2) wash(c, 'M10,4 L14,4 L12,24 L8,24Z M17,5 L21,5 L19,25 L15,25Z M24,7 L28,7 L26,24 L22,24Z', '#efe6d2', .9);
  if (L.paint === 3) wash(c, 'M20,-52 L30,-46 L34,60 L22,56Z', '#23577f', .75); if (L.paint === 5) { for (const [x, y] of [[20, 7], [24, 10], [28, 7], [17, 11], [32, 11], [22, 13], [27, 12]]) wash(c, circ(x, y, 1.2), k.s, .8); }
  if (L.paint === 6) wash(c, 'M-10,-16 L52,-20 L52,2 C38,6 14,4 -8,-2Z', '#17120f', .88); if (L.paint === 7) stroke(c, 'M4,-28 L18,26 M12,-32 L27,22 M20,-36 L36,16', '#9b2c20', 3, .85); if (L.paint === 8) stroke(c, 'M6,16 C6,6 18,6 18,14 C18,20 11,20 11,15 M2,26 C10,32 20,30 24,22 M18,-24 C24,-32 32,-30 36,-24', '#23577f', 2.4, .9);
  if (L.paint === 4) { stroke(c, 'M26,-34 C22,-18 24,0 16,18', k.l, 3, .9); stroke(c, 'M27,-34 C23,-18 25,0 17,18', k.d, 1.2, .8); }
  if (WOUND > .45) { stroke(c, 'M14,-30 L22,-20 M17,-27 C16,-12 20,0 17,14 M20,-22 L22,-8', '#7a120e', 2.6, .9); wash(c, 'M34,16 C38,20 38,30 34,40 L30,38 C32,30 32,22 34,16Z', '#7a120e', .8); }
  c.restore();
  form(c, 'M-8,-6 C-14,-10 -18,0 -14,8 C-12,15 -5,17 -4,10 C-2,6 -2,-4 -8,-6Z', k, 2, 1); stroke(c, 'M-8,-1 C-12,1 -11,7 -8,9', k.d, 1.2, .8);
  if (X === 'patch') { stroke(c, 'M-44,-18 C-20,-24 14,-24 38,-14', INK, 2.6); wash(c, 'M18,-14 L38,-13 C39,-2 32,6 26,5 C20,3 17,-6 18,-14Z', INK); }
  else if (shut) stroke(c, 'M20,-4 C25,-1 30,-2 35,-5', k.d, 2);
  else { wash(c, 'M20,-4 C24,-11 31,-11 35,-6 C31,-1 25,-1 20,-4Z', X === 'horns' ? '#e7b04a' : '#efe6d6'); wash(c, circ(30.5, -6, 3.1), L.eye || '#3a2418'); wash(c, circ(31, -6, 1.5), '#0d0908'); stroke(c, 'M19,-4 C24,-12 31,-12 36,-6', k.d, 1.8); }
  stroke(c, mood === 'mad' ? 'M16,-19 C24,-18 32,-14 38,-11' : 'M15,-15 C22,-21 31,-20 38,-16', mix(hc, '#17100e', .45), 3.4); stroke(c, 'M37,13 C34,14 32,12 32,9', k.d, 1.3, .8);
  if (L.beard === 1) wash(c, FULLB, hc, .3); else if (BEARD[L.beard]) hairMass(c, BEARD[L.beard], X === 'ice' ? '#d3dadb' : hc);
  if (mood === 'mad' || mood === 'ko' || mood === 'hurt') { wash(c, 'M38,22 C33,21 27,23 24,27 C28,33 34,33 38,30Z', '#3a0d0f'); if (mood === 'mad') stroke(c, 'M28,24.500 L37,23.500', '#efe6d6', 1.8); } else stroke(c, 'M38,25 C34,25 29,26 26,28', k.d, 1.6);
  if (!cap) { if (!L.hair || L.hair === 2) wash(c, SCALP, hc, .2); if (HAIR[L.hair]) hairMass(c, HAIR[L.hair], hc); }
  if (X === 'snake') { form(c, 'M40,-30 C14,-42 -22,-40 -50,-14 L-49,-7 C-22,-32 14,-34 40,-22Z', gold, 2.5, .8); form(c, 'M36,-26 C44,-42 60,-46 57,-62 C54,-74 40,-72 39,-62 C46,-64 49,-60 46,-54 C40,-46 30,-42 27,-30Z', gold, 3, 1); }
  if (hood) { const fur = cloth(X === 'ice' ? '#8e979c' : '#4a3428'); form(c, 'M44,-26 C62,-30 76,-36 78,-46 C66,-60 40,-68 14,-72 C-24,-78 -60,-58 -62,-14 C-64,16 -70,40 -84,64 C-60,70 -34,60 -26,40 C-20,22 -16,6 -8,-6 C8,-16 28,-20 44,-26Z', fur, 8, 1.2); strands(c, 'M44,-26 C62,-30 76,-36 78,-46 C66,-60 40,-68 14,-72 C-24,-78 -60,-58 -62,-14 C-64,16 -70,40 -84,64 C-60,70 -34,60 -26,40 C-20,22 -16,6 -8,-6 C8,-16 28,-20 44,-26Z', fur, 30, -50, 60, 9); form(c, 'M-6,-72 C-12,-90 -2,-98 8,-94 C10,-84 10,-78 8,-72Z', fur, 3, 1); wash(c, circ(40, -52, 3), '#0d0908'); for (const x of [52, 62]) form(c, X === 'ice' ? `M${x},-30 L${x + 2},-20 L${x + 5},-32Z` : `M${x},-32 C${x + 2},-44 ${x + 10},-48 ${x + 12},-56 C${x + 16},-44 ${x + 10},-32 ${x + 6},-28Z`, bonec, 1.6, .8); }
  if (X === 'horns') { const m = metal('#8a4a2a'); form(c, 'M-20,-50 C-52,-58 -62,-84 -52,-112 C-46,-88 -28,-78 -2,-66Z', bonec, 6, 1); form(c, 'M-49,20 C-60,-34 -32,-64 4,-62 C34,-60 46,-36 45,-16 C54,-8 66,6 64,20 C56,30 40,28 30,26 C16,24 4,16 -4,14 C-18,20 -36,22 -49,20Z', m, 8, 1.1); wash(c, oval(26, -12, 7, 4.5, .3), '#0d0908'); wash(c, circ(27, -12, 2), '#ffb03c'); wash(c, oval(57, 16, 3.4, 2.4, .5), '#0d0908'); stroke(c, circ(58, 24, 6), '#c99a34', 2.4); }
  if (helm) drawHelmet(c, helm);
  if (X === 'crown') laurel(c);
}

/* ---------- Body ---------- */
const TORSO = 'M-18,-61 C-25,-48 -20,-28 -15,-14 L-15,5 L14,5 L14,-13 C19,-27 25,-44 20,-59 C10,-66 -10,-67 -18,-61Z';
function cuirass(c, ch, tunic) {
  const t = ch.t, m = metal(ch.id === 'hrimplate' ? '#9db6c2' : MATS[t].c);
  if (t === 0) { form(c, 'M-20,-58 L-10,-64 L20,-14 L15,-3 L8,-6Z', leather, 2.5, .8); for (const [x, y] of [[-10, -52], [-2, -39], [6, -26], [13, -14]]) wash(c, circ(x, y, 1.7), '#b98a45'); return; }
  form(c, TORSO, t === 1 ? cloth(mix(tunic, '#d9c79e', .72)) : m, 6, .9); c.save(); c.clip(P(TORSO));
  if (t === 1) { stroke(c, 'M-14,-58 L-12,4 M-5,-60 L-4,4 M5,-60 L4,4 M14,-58 L11,4', '#5b4630', 1, .5); form(c, 'M-9,-54 L15,-54 L14,-34 L-8,-34Z', bronze, 3, .9); stroke(c, 'M-9,-54 L-18,-64 M15,-54 L18,-64 M-8,-34 L-18,-22 M14,-34 L20,-24', leather.b, 3); }
  if (t === 2) { c.strokeStyle = m.d; c.globalAlpha *= .75; c.lineWidth = .8; for (let y = -64; y < 8; y += 3.6) { c.beginPath(); for (let x = -26; x < 28; x += 3.6) { c.moveTo(x + (Math.round(y / 3.6) & 1) * 1.8 + 1.5, y); c.arc(x + (Math.round(y / 3.6) & 1) * 1.8, y, 1.5, 0, 3.2); } c.stroke(); } }
  if (t === 3) { for (let i = 0; i < 6; i++) { const y = -42 + i * 8; stroke(c, `M-24,${y} C-8,${y + 5} 10,${y + 5} 24,${y - 1}`, m.d, 1.8); stroke(c, `M-24,${y + 1.6} C-8,${y + 6.6} 10,${y + 6.6} 24,${y + .6}`, m.l, .9, .8); } for (let i = 0; i < 5; i++) wash(c, `M2,${-38 + i * 8} h5 v4 h-5Z`, '#b98a45'); }
  if (t === 4) { stroke(c, 'M-16,-40 C-10,-31 0,-31 4,-38 C9,-31 18,-32 22,-41 M4,-56 L4,-4 M-9,-22 C-4,-19 0,-19 4,-21 C8,-19 12,-19 15,-22 M-8,-11 C-3,-8 0,-8 4,-10 C8,-8 11,-8 13,-11', m.d, 1.5, .8); form(c, 'M-2,-52 C1,-55 7,-55 10,-52 C10,-46 7,-43 4,-41 C1,-43 -2,-46 -2,-52Z', metal('#8c2f22'), 1.5, .7); }
  if (t === 5) for (let r = 0; r < 9; r++) for (let x = -24; x < 26; x += 7) form(c, oval(x + (r % 2) * 3.5, -58 + r * 7.6, 4, 5.4), m, 1.6, .6);
  if (t === 6) { for (let i = 0; i < 6; i++) { const y = -52 + i * 8; stroke(c, `M4,${y} C-6,${y - 3} -18,${y + 2} -24,${y + 9} M4,${y} C12,${y - 3} 20,${y + 1} 26,${y + 7}`, m.d, 3.6); stroke(c, `M4,${y - 1} C-6,${y - 4} -18,${y + 1} -24,${y + 8} M4,${y - 1} C12,${y - 4} 20,${y} 26,${y + 6}`, m.l, 1.6); } wash(c, circ(4, -40, 4), '#a8321f'); }
  c.restore();
}
/* Draws a fighter with feet at 0,0, facing right. */
function drawFighter(c, f, pose, t = 0, mood = '') {
  const L = f.look, g = f.gear, W = [.98, 1.13, 1.3][L.build ?? 1], p = pose, sk = L.shade ? mix(L.skin, '#a9d8c4', .6) : L.skin, K = flesh(sk), Kf = flesh(mix(sk, '#2a0d12', .3)), X = L.extra;
  const boots = ITEMS[g.boots], gl = ITEMS[g.gloves], ch = ITEMS[g.chest], sh = ITEMS[g.shield], wp = ITEMS[g.weapon], far = m => metal(mix(m, '#17100e', .3)), T = cloth(L.tunic);
  c.save(); c.rotate(p.rot * RAD);
  const br = Math.sin(t / 620) * .9, l1 = 41, l2 = 38, sole = 9, foot = (a, b) => Math.cos(a * RAD) * l1 + Math.cos(b * RAD) * l2;
  const hy = -Math.max(foot(p.f1, p.f2), foot(p.b1, p.b2)) - sole - p.y, hipB = [-6 * W, hy], hipF = [5 * W, hy], ln = p.lean * RAD;
  const up = (x, y) => [x * Math.cos(ln) - y * Math.sin(ln), hy + x * Math.sin(ln) + y * Math.cos(ln)];
  const shB = up(15 * W, -53 + br), shF = up(-14 * W, -54 + br), neck = up(1, -60 + br);
  const leg = (h, a, b, fr) => {
    const k = fr ? Kf : K, kn = at(...h, a, l1), an = at(...kn, b, l2);
    form(c, tube([...bone(h, a, l1, [[-.06, 11, 11], [.3, 12, 12], [.65, 9.5, 10], [.9, 7.4, 8]], W), ...bone(kn, b, l2, [[.04, 7, 8], [.28, 10.4, 6.6], [.56, 8, 5.6], [.88, 4.4, 4.6], [1.04, 5, 4.6]], W)]), k, 4.2);
    c.save(); c.translate(...an); c.rotate(Math.max(-40, Math.min(30, -b * .62 - (b < -30 ? 0 : b * .3))) * RAD); c.scale(1.22, 1.15);
    form(c, 'M-6,-6 C-10,0 -10,5 -8,8 L18,8 C21,7 19,3 13,1 C8,-1 6,-4 5,-7Z', k, 2.4); wash(c, 'M-10,5.500 L20,5.500 L20,8.600 L-10,8.600Z', fr ? '#2c1810' : '#3a2115'); stroke(c, 'M-8,0 L6,-3 M-8,4 L11,1 M3,-5 L12,6 M9,0 L16,7', fr ? '#3a2115' : '#54301c', 1.9); c.restore();
    if (boots) { const m = fr ? far(MATS[boots.t].c) : metal(MATS[boots.t].c); if (!boots.t) { for (const u of [.4, .55, .7, .85]) stroke(c, tube(bone(kn, b, l2, [[u, 8, 6], [u + .05, 8, 6]], W)), leather.b, 2.2); } else { form(c, tube(bone(kn, b, l2, [[-.1, 5, 9], [.06, 6.500, 10], [.3, 9, 8.6], [.6, 7.500, 7.600], [.9, 5, 6.6]], W)), m, 3.4); if (boots.t > 1) stroke(c, `M${at(...kn, b, 6).map((v, i) => v + (i ? 0 : 3)).join()} L${at(...kn, b, 38).map((v, i) => v + (i ? 0 : 2)).join()}`, m.l, 1.4, .8); if (boots.t > 3) form(c, circ(kn[0] + 4, kn[1], 5 * W), gold, 2, .7); } }
  };
  const arm = (s, a, b, fr) => {
    const k = fr ? Kf : K, e = at(...s, a, 33), h = at(...e, b, 29);
    form(c, tube([...bone(s, a, 33, [[-.16, 8, 8], [.1, 10.6, 10], [.42, 8.6, 9.4], [.75, 7, 7.2]], W), ...bone(e, b, 29, [[-.02, 6.2, 6], [.24, 7.4, 7], [.6, 5.600, 5.200], [1, 3.800, 3.800]], W)]), k, 3.6);
    if (gl) { const m = gl.t ? (fr ? far(MATS[gl.t].c) : metal(MATS[gl.t].c)) : fr ? cloth('#4e2c1b') : cloth('#a89468'); const n = gl.t > 1 ? 9 : 4; if (gl.t > 1) for (let i = 0; i < 4; i++) form(c, tube(bone(s, a, 33, [[.42 + i * .14, 9, 9], [.52 + i * .14, 8.6, 8.6], [.6 + i * .14, 8, 8]], W)), m, 2, .7); for (let i = 0; i < n; i++) { const u = .08 + i * (.86 / n); form(c, tube(bone(e, b, 29, [[u, 7.8 - i * .3, 7.8 - i * .3], [u + .07, 7.6 - i * .3, 7.6 - i * .3], [u + .15, 7 - i * .3, 7 - i * .3]], W)), m, 2, .7); } }
    if (ch && ch.t > 2) { const m = fr ? far(MATS[ch.t].c) : metal(MATS[ch.t].c); for (let i = 2; i >= 0; i--) form(c, tube(bone(s, a, 33, [[-.24 + i * .16, 9, 9], [-.05 + i * .16, 12.4 - i * .8, 12 - i * .8], [.14 + i * .16, 11 - i * .8, 11 - i * .8]], W)), m, 2.6, .8); if (ch.t > 5) form(c, `M${s[0] - 7},${s[1] - 9} L${s[0] - 13},${s[1] - 27} L${s[0] + 3},${s[1] - 12}Z`, bonec, 2, .8); }
    return h;
  };
  const only = CUT === 'armonly', low = CUT === 'lower', upr = CUT === 'upper', gore = (x, y, w, h, r = 0) => { wash(c, oval(x, y, w, h, r), '#5a0c0a'); wash(c, oval(x, y, w * .7, h * .7, r), '#9c1d14'); wash(c, oval(x, y, w * .24, h * .3, r), '#e6d6b4'); };
  if (only) c.translate(-shF[0], -shF[1]); if (upr) c.translate(0, -hy);
  const cape = only || low ? null : X === 'crown' ? '#4f1836' : ch && ch.t > 3 ? L.tunic : null;
  if (cape) { const s = Math.sin(t / 700) * 5, k = cloth(mix(cape, '#120a0c', .12)), a = up(-20 * W, -58), b = up(4, -62), q = new Path2D(`M${b} C${a[0] - 6},${a[1] - 4} ${a[0] - 14},${a[1] + 20} ${a[0] - 16 + s * .4},${hy - 6} C${a[0] - 20 + s},${hy + 24} ${a[0] - 34 + s * 1.6},${hy + 46} ${a[0] - 38 + s * 2},${hy + 70} C${a[0] - 20 + s},${hy + 76} ${a[0] + 4},${hy + 70} ${a[0] + 16},${hy + 60} Z`); form(c, q, k, 8, 1); for (const u of [0, 9, 18]) stroke(c, `M${a[0] - 4 + u * .5},${a[1] + 14} C${a[0] - 10 + u},${hy} ${a[0] - 20 + u + s},${hy + 36} ${a[0] - 26 + u * 1.5 + s * 1.6},${hy + 66}`, k.d, 1.8, .55); }
  const hb = only || low ? shB : arm(shB, p.bU, p.bF, true); if (!only && !upr) { leg(hipB, p.b1, p.b2, true); leg(hipF, p.f1, p.f2, false); }
  if (!only) {
  c.save(); c.translate(0, hy); c.rotate(ln); c.save(); c.scale(W, 1 - br * .004);
  if (!low) {
  form(c, 'M-11,-56 C-10,-64 -8,-70 -6,-74 L9,-74 C10,-68 12,-62 14,-56Z', K, 3, 0);
  form(c, TORSO, K, 6);
  if (!ch || ch.t === 0) { stroke(c, 'M-15,-40 C-10,-33 -1,-32 4,-39 C8,-33 16,-33 20,-41 M4,-28 L4,-12', K.d, 1.6, .5); wash(c, 'M-15,-52 C-9,-57 0,-56 2,-50 C0,-41 -10,-38 -15,-44Z', K.l, .26); }
  if (ch) cuirass(c, ch, L.tunic);
  if (WOUND > .3) { c.save(); c.clip(P(TORSO)); stroke(c, 'M-12,-46 L8,-34 M-9,-43 L-10,-26 M0,-39 L-1,-22', '#6b0f0c', 2.2, .85); if (WOUND > .6) { stroke(c, 'M14,-30 L-6,-16 M9,-27 L9,-8 M2,-22 L1,-4 M-2,-20 L-3,-6', '#7a120e', 2.6, .9); wash(c, 'M-12,-20 C-4,-26 8,-20 6,-12 C2,-4 -10,-6 -12,-20Z', '#5a0c0a', .55); } c.restore(); }
  if (CUT === 'head') gore(1.5, -73, 8.4, 3.4); if (upr) gore(0, -8, 17, 5);
  }
  if (!upr) { // subligaculum, pteryges and belt
  const sw = Math.sin(t / 620) * 1.4 + (p.f1 - 20) * .05;
  form(c, `M-17,-6 C-19,8 -21,20 ${-22 + sw},31 C-12,35 -5,30 ${1 + sw},36 C7,30 13,33 ${21 + sw},28 C19,16 17,6 15,-6Z`, T, 6, .9); stroke(c, `M-11,2 C-13,14 -14,24 ${-14 + sw},31 M-4,2 C-5,14 -5,24 ${-4 + sw},31 M4,2 C5,14 5,24 ${5 + sw},32 M10,2 C12,12 13,22 ${13 + sw},29`, T.d, 1.4, .5);
  if (ch && ch.t > 1) for (let i = 0; i < 6; i++) { const x = -16 + i * 5.5; form(c, `M${x},-2 L${x + 5},-2 L${x + 5.4 + sw * .6},19 L${x + 2.6 + sw * .6},22 L${x - .4 + sw * .6},19Z`, leather, 1.6, .7); wash(c, circ(x + 2.5 + sw * .5, 16, 1.3), '#c99a34'); }
  form(c, 'M-17,-9 L15,-9 L16,1 L-18,1Z', ch && ch.t > 3 ? gold : leather, 2.4, .8); form(c, 'M3,-10 L12,-10 L12,2 L3,2Z', bronze, 2, .7); if (low) gore(-1, -10, 17, 5);
  }
  c.restore(); c.restore(); }
  if (only || low) { /* nothing on that side */ } else if (sh) { c.save(); c.translate(hb[0] + 5, hb[1] + 2); c.rotate((p.bF - 95) * .35 * RAD); drawShield(c, sh); c.restore(); }
  else form(c, oval(hb[0], hb[1], 7, 7.6, p.bF * RAD), Kf, 2);
  if (!only && !low && CUT !== 'head') { c.save(); c.translate(...neck); c.rotate((p.lean * .35 + p.head) * RAD); c.scale(.47, .47); c.translate(8, -52); const lw = LW; LW = lw * 1.9; drawHead(c, f, mood, t); LW = lw; c.restore(); }
  if (low) { c.restore(); return; } if (CUT === 'arm') { gore(shF[0], shF[1] + 5, 9, 8); c.restore(); return; }
  const e = at(...shF, p.aU, 33), hf = at(...e, p.aF, 32);
  if (wp) { c.save(); c.translate(...hf); c.rotate((180 - p.w) * RAD); c.scale(1.1, 1.1); drawWeapon(c, wp, f.ench && f.ench[g.weapon], t); c.restore(); }
  arm(shF, p.aU, p.aF, false);
  c.save(); c.translate(...hf); c.rotate((180 - p.w) * RAD); c.scale(1.25, 1.2); form(c, 'M-5,-6 C-1,-8 6,-7 7,-3 C8,2 7,6 3,7 C-2,8 -6,5 -6,0Z', K, 2.2); stroke(c, 'M-1,-3 L7,-2.500 M-1,.5 L7.500,.8 M-1,4 L6.500,4', K.d, .9, .7); c.restore(); if (only) gore(shF[0], shF[1] - 3, 9, 6);
  c.restore();
}

/* Painted signs for spells, potions, runes and boons. Drawn in a 100-unit square around 0,0. */
const SIGIL = {
  flame: (c, k) => { form(c, 'M2,-44 C10,-22 32,-12 30,14 C28,34 14,42 0,42 C-16,42 -30,32 -29,12 C-28,-4 -16,-8 -14,-24 C-8,-18 -5,-12 -5,-4 C4,-14 6,-28 2,-44Z', k, 9, 1.4); wash(c, 'M2,-4 C6,8 15,12 13,24 C11,34 5,37 0,37 C-7,37 -13,31 -11,22 C-10,14 0,8 2,-4Z', '#ffe2a0', .9); },
  laurel: (c, k) => { stroke(c, 'M0,44 C-4,14 -2,-14 6,-42', k.d, 3); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { c.save(); c.translate(-2 + i, 32 - i * 13); c.scale(s, 1); c.rotate(-.65); form(c, 'M0,0 C6,-10 20,-11 30,-3 C20,6 8,7 0,0Z', k, 3, 1); c.restore(); } },
  ice: (c, k) => { for (const [x, h, r] of [[-18, 52, -.35], [18, 48, .38], [0, 78, 0]]) { c.save(); c.translate(x, 40); c.rotate(r); form(c, `M-9,0 L-12,${-h * .7} L0,${-h} L12,${-h * .72} L9,0Z`, k, 7, 1.2); stroke(c, `M0,${-h} L-2,0`, k.d, 1.4, .6); c.restore(); } },
  stone: (c, k) => { form(c, 'M-34,-26 C-14,-38 18,-38 34,-26 C36,6 24,30 0,44 C-24,30 -36,6 -34,-26Z', k, 9, 1.4); stroke(c, 'M-8,-34 L-14,-8 L4,2 L-4,24 M4,2 L22,-6 M-14,-8 L-30,0', k.d, 2.4, .8); },
  eye: (c, k) => { form(c, 'M-42,4 C-24,-24 22,-26 42,2 C22,26 -22,28 -42,4Z', cloth('#e8dcc4'), 6, 1.4); form(c, circ(2, 1, 15), k, 5, 1.2); wash(c, circ(3, 1, 7), '#120c0a'); stroke(c, 'M-40,-16 C-18,-38 24,-36 42,-10', k.d, 6); stroke(c, 'M-12,24 C-14,34 -10,38 -14,46 M8,25 C8,32 12,36 10,42', k.b, 4); },
  fulmen: (c, k) => { for (const s of [1, -1]) { c.save(); c.scale(s, s); for (const x of [-13, 0, 13]) form(c, `M-3,-6 L${x - 4},-22 L${x + 3},-24 L${x * 1.3},-46 L${x + 8},-27 L${x + 1},-24 L4,-6Z`, k, 2.6, 1); c.restore(); } form(c, 'M-15,-7 L15,-7 L15,7 L-15,7Z', bronze, 4, 1.2); },
  amphora: (c, k) => { stroke(c, 'M-9,-32 C-28,-32 -28,-12 -20,-6 M9,-32 C28,-32 28,-12 20,-6', bronze.b, 4.6); form(c, 'M-10,-42 L10,-42 L8,-24 C26,-16 28,4 18,22 C12,34 6,38 5,46 L-5,46 C-6,38 -12,34 -18,22 C-28,4 -26,-16 -8,-24Z', cloth('#a8623a'), 9, 1.4); c.save(); c.clip(P('M-10,-42 L10,-42 L8,-24 C26,-16 28,4 18,22 C12,34 6,38 5,46 L-5,46 C-6,38 -12,34 -18,22 C-28,4 -26,-16 -8,-24Z')); wash(c, 'M-30,-8 L30,-8 L30,12 L-30,12Z', k.b); stroke(c, 'M-30,-10 L30,-10 M-30,14 L30,14', '#17100e', 1.8); c.restore(); },
  cup: (c, k) => { form(c, 'M-34,-26 L34,-26 C32,2 18,14 5,16 L6,34 L18,42 L-18,42 L-6,34 L-5,16 C-18,14 -32,2 -34,-26Z', gold, 8, 1.4); wash(c, oval(0, -26, 32, 7), k.b); stroke(c, oval(0, -26, 33, 7.500), gold.d, 2); },
  coin: (c, k) => { form(c, circ(0, 0, 38), k, 6, 1.6); stroke(c, circ(0, 0, 31), k.d, 1.6, .7); c.save(); c.translate(-3, 6); c.scale(.5, .5); wash(c, FACE, k.d, .7); c.restore(); },
  sword: (c, k) => { c.save(); c.rotate(.7); c.translate(0, 34); c.scale(1.15, 1.15); drawWeapon(c, ITEMS.sword3, null, 0); c.restore(); },
};
const SIGNS = { fire: ['flame', '#c4481f'], mend: ['laurel', '#6f8a45'], frost: ['ice', '#8fb4c4'], stone: ['stone', '#8d8271'], rage: ['eye', '#a8321f'], bolt: ['fulmen', '#d9a93a'], hp: ['amphora', '#a8321f'], st: ['amphora', '#d9a93a'], mp: ['amphora', '#23577f'], leech: ['cup', '#8c1f1c'], blood: ['laurel', '#a8321f'], edge: ['sword', '#fff'], mail: ['stone', '#7b98a5'], thirst: ['cup', '#8c1f1c'], greed: ['coin', '#c99a34'], phoenix: ['flame', '#d98a2b'] };
function drawSign(c, id) { const [k, col] = SIGNS[id]; SIGIL[k](c, k === 'coin' || k === 'fulmen' || k === 'ice' ? metal(col) : cloth(col)); }
/* A piece of gear on its own, for shop rows. */
function drawItem(c, it, ench) {
  LX = -1;
  if (it.slot === 'weapon') { c.rotate(.62); const s = { sword: .98, axe: .86, mace: .92, spear: .56 }[it.cls]; c.scale(s, s); c.translate(0, { sword: 38, axe: 32, mace: 32, spear: 34 }[it.cls]); drawWeapon(c, it, ench, 400); }
  else if (it.slot === 'shield') { c.scale(1.05, 1.05); drawShield(c, it); }
  else if (it.slot === 'helmet') { const s = it.t === 4 || it.t === 6 ? .6 : .74; c.scale(s, s); c.translate(it.t === 6 ? 8 : 6, it.t === 4 ? 26 : it.t === 6 ? 32 : 10); wash(c, FACE, '#0d0a09', it.crown ? .25 : .55); drawHelmet(c, it); }
  else if (it.slot === 'chest') { c.scale(1.3, 1.3); c.translate(-1, 29); if (!it.t) wash(c, TORSO, '#0d0a09', .5); cuirass(c, it, '#8c2f22'); }
  else { c.scale(1.7, 1.7); const m = it.t ? metal(MATS[it.t].c) : it.slot === 'gloves' ? cloth('#a89468') : leather; if (it.slot === 'boots') { for (const [x, k] of [[-9, 1], [9, 0]]) { form(c, tube(bone([x, -22], 0, 46, [[-.1, 5, 8], [.06, 6.5, 9], [.3, 8.6, 7.6], [.6, 7, 6.8], [.92, 5, 6]])), m, 3.4); if (it.t > 1) stroke(c, `M${x + 3},-18 L${x + 2},18`, m.l, 1.2, .8); if (it.t > 3) form(c, circ(x + 3, -21, 4.6), gold, 2, .7); if (!it.t) stroke(c, `M${x - 7},-6 L${x + 7},-4 M${x - 7},4 L${x + 7},6 M${x - 6},13 L${x + 6},15`, leather.d, 2); } } else { c.rotate(-.5); for (let i = 0; i < 9; i++) form(c, tube(bone([0, -24], 0, 50, [[i * .1, 11 - i * .55, 11 - i * .55], [i * .1 + .07, 10.8 - i * .55, 10.8 - i * .55], [i * .1 + .15, 10 - i * .55, 10 - i * .55]])), m, 2.4, .7); } }
}
