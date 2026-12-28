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

/* Hair. Each cut has a real hairline: a temple, a sideburn in front of the ear and a nape behind it.
   b hangs behind the head (it still shows under a helmet), f sits on the skull, ln and hi are the dark and lit locks. */
const EAR = 'M-8,-6 C-14,-10 -18,0 -14,8 C-12,15 -5,17 -4,10 C-2,6 -2,-4 -8,-6Z';
const CROP = 'M35,-33 C39,-40 36,-50 28,-55 C14,-63 -12,-65 -32,-57 C-48,-50 -57,-32 -56,-10 C-55,4 -50,18 -37,32 C-33,28 -28,26 -25,22 C-21,14 -21,4 -20,-3 C-18,-11 -8,-14 -3,-9 C-1,-3 -1,4 2,10 C5,4 5,-6 7,-12 C11,-20 18,-26 26,-30 C29,-31 32,-32 35,-33Z';
const SLICK = 'M35,-33 C38,-40 35,-48 27,-53 C14,-60 -12,-62 -30,-54 C-45,-47 -53,-31 -52,-10 C-51,2 -47,12 -41,20 C-36,16 -30,12 -24,6 C-21,0 -20,-6 -17,-10 C-12,-14 -6,-13 -3,-9 C-1,-4 0,2 2,8 C4,2 5,-6 7,-12 C11,-20 18,-26 26,-30 C29,-31 32,-32 35,-33Z';
const SLICK_LN = 'M30,-38 C14,-48 -10,-50 -32,-38 M24,-29 C8,-38 -14,-38 -40,-22 M6,-14 C-6,-24 -26,-22 -46,-6', SLICK_HI = 'M18,-52 C2,-58 -18,-56 -32,-48';
const HANG = 'M-40,-10 C-58,-6 -60,20 -60,44 C-60,60 -62,70 -68,80 C-56,86 -44,84 -34,80 C-30,60 -32,30 -30,6Z';
const arcPts = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (n - 1)) * RAD; return [cx + rx * Math.cos(a), cy - ry * Math.sin(a)]; });
const lumps = (pts, r) => (c, k) => { pts.forEach(([x, y], i) => form(c, circ(x, y, r * (i % 2 ? 1 : .86)), k, 3, .8)); };
const ringlets = (clip, n, seed) => (c, k) => { const R = rng0(seed); c.save(); c.clip(P(clip)); c.lineWidth = 1.8; for (let i = 0; i < n; i++) { const x = -84 + R() * 128, y = -96 + R() * 130; c.strokeStyle = R() < .4 ? k.l : k.d; c.globalAlpha = .42; c.beginPath(); c.arc(x, y, 3.4, R() * 6, R() * 6 + 4.2); c.stroke(); } c.restore(); };
const bun = (x, y, r, tie) => (c, k) => { form(c, circ(x, y, r), k, 4, .9); stroke(c, circ(x, y, r * .5), k.d, 1.4, .45); if (tie) form(c, tie, cloth('#7a2a1c'), 1.5, .7); };
const braid = (x0, y0, x1, y1, n, w) => (c, k) => plait(c, x0, y0, x1, y1, k, n, w);
const ropes = (c, k) => { for (let i = 0; i < 7; i++) { const x = -56 + i * 7.5, e = 86 - (i % 3) * 10 - (i > 4 ? 14 : 0); form(c, tube([[x + 10, -40 + i * 2, 3.4, 3.4], [x - 1, 0, 4.4, 4.4], [x - 5 + i, 40, 4.2, 4.2], [x - 7 + i * 1.3, e, 3, 3]]), k, 2, .8); for (let y = -18; y < e - 8; y += 13) stroke(c, `M${x - 6 + i * .4},${y} l8,2`, k.d, 1.3, .5); } };
const CREST = 'M33,-34 L41,-52 L31,-50 L33,-69 L21,-61 L17,-81 L7,-67 L-1,-85 L-9,-69 L-21,-83 L-25,-67 L-39,-75 L-39,-59 L-53,-59 L-47,-45 L-59,-35 L-49,-27 L-57,-13 L-47,-9 C-49,-22 -45,-36 -35,-44 C-21,-54 3,-54 19,-46 C27,-42 30,-38 33,-34Z';
const LONG = 'M35,-33 C39,-41 36,-51 28,-56 C14,-64 -14,-66 -34,-57 C-52,-48 -60,-28 -60,-6 C-60,20 -58,46 -68,78 C-60,84 -53,79 -46,86 C-38,79 -30,85 -22,78 C-16,60 -14,40 -12,20 C-10,6 -4,-6 4,-14 C10,-22 18,-27 26,-30 C29,-31 32,-32 35,-33Z';
const AFRO = 'M35,-32 C46,-50 36,-76 12,-84 C-20,-94 -58,-80 -70,-48 C-80,-22 -72,8 -54,24 C-44,30 -32,28 -24,22 C-18,12 -16,2 -8,-8 C0,-14 8,-18 14,-24 C20,-30 28,-32 35,-32Z';
const BOB = 'M38,-23 C40,-38 38,-48 28,-56 C14,-64 -14,-66 -34,-57 C-52,-48 -61,-28 -61,-6 L-63,44 L-17,45 C-15,26 -12,8 -4,-6 C2,-14 10,-19 16,-22 L16,-25 Z';
const SWEPT = 'M35,-33 C40,-48 34,-64 14,-70 C-14,-78 -48,-66 -60,-40 C-68,-20 -66,4 -74,22 C-66,24 -62,20 -58,26 C-50,24 -46,30 -40,34 C-30,30 -24,20 -21,8 C-20,-2 -18,-10 -12,-12 C-6,-13 -3,-8 -2,-2 C2,-8 6,-14 12,-20 C18,-26 26,-30 35,-33Z';
const BALD = 'M-22,-50 C-40,-48 -54,-32 -54,-10 C-53,4 -48,18 -37,32 C-33,28 -28,26 -25,22 C-21,14 -21,4 -20,-3 C-18,-11 -8,-14 -3,-9 C-1,-3 -1,4 2,10 C5,4 6,-6 6,-12 C2,-24 -8,-40 -22,-50Z';
const MANE = 'M35,-33 C44,-50 34,-70 12,-76 C-18,-84 -52,-72 -64,-44 C-72,-24 -66,-4 -74,14 L-66,16 C-72,34 -70,52 -82,66 L-68,64 C-70,76 -66,84 -72,94 L-54,84 L-48,96 L-38,82 L-28,90 L-22,74 C-14,56 -16,36 -12,18 C-10,6 -4,-6 4,-14 C10,-22 18,-27 26,-30 L35,-33Z';
const RIDGE = 'M33,-35 C37,-47 31,-58 18,-63 C-6,-71 -38,-65 -52,-46 C-59,-35 -59,-22 -54,-11 L-43,-16 C-46,-28 -42,-38 -32,-44 C-14,-54 8,-52 22,-44 C28,-40 31,-37 33,-35Z';
const WAVES = 'M35,-33 C40,-46 34,-60 16,-66 C-12,-74 -46,-64 -58,-40 C-66,-22 -58,-4 -64,10 C-70,24 -62,34 -68,46 C-60,54 -48,52 -40,46 C-30,50 -22,44 -18,34 C-14,22 -16,10 -10,0 C-4,-8 4,-14 10,-20 C16,-26 26,-30 35,-33Z';
const HAIR = [null,
  { f: [CROP], ln: 'M22,-50 C26,-44 29,-40 31,-35 M6,-58 C12,-48 13,-36 11,-22 M-14,-60 C-12,-46 -11,-32 -14,-18 M-34,-53 C-35,-36 -33,-20 -29,-4 M-49,-32 C-48,-14 -44,4 -36,22', hi: 'M12,-57 C-4,-61 -22,-58 -36,-48' },
  { stub: 1, f: [CREST], ln: 'M24,-46 L27,-62 M10,-52 L12,-72 M-6,-54 L-5,-76 M-22,-52 L-23,-74 M-36,-46 L-40,-66 M-45,-34 L-52,-50 M-47,-20 L-54,-24', hi: 'M19,-50 L20,-70 M-14,-54 L-15,-74' },
  { f: [LONG], u: [HANG], ear: 0, ln: 'M-30,-52 C-46,-30 -50,10 -56,72 M-10,-57 C-34,-34 -36,20 -40,78 M12,-53 C-10,-38 -22,0 -27,72 M27,-40 C8,-34 -6,-14 -13,12', hi: 'M14,-57 C-8,-63 -30,-57 -44,-43 M-46,-10 C-49,14 -50,36 -53,56' },
  { f: [bun(-22, -66, 16, 'M-37,-55 L-8,-58 L-7,-51 L-36,-48Z'), SLICK], ln: 'M30,-38 C16,-47 -4,-52 -20,-54 M23,-29 C5,-40 -14,-46 -27,-52 M-45,-10 C-47,-30 -41,-44 -31,-52 M-23,0 C-35,-16 -37,-34 -29,-50', hi: SLICK_HI },
  { f: [CROP, lumps(arcPts(-10, -22, 44, 37, 22, 212, 11), 9), ringlets(CROP, 80, 11)] },
  { b: ['M-44,-38 C-66,-46 -86,-24 -82,6 C-80,30 -86,52 -94,70 C-74,76 -62,56 -62,30 C-62,8 -60,-8 -44,-14Z'], f: [SLICK, 'M-52,-38 L-43,-41 L-41,-13 L-50,-11Z'], ln: SLICK_LN + ' M-60,-30 C-74,-14 -72,20 -82,62 M-54,-20 C-66,0 -64,30 -72,60', hi: SLICK_HI },
  { f: [AFRO, lumps(arcPts(-16, -30, 54, 52, 14, 236, 13), 11), ringlets(AFRO, 130, 7)] },
  { f: [SLICK, ropes], u: [HANG], ear: 0, hi: SLICK_HI },
  { f: [BOB], u: [HANG], ear: 0, ln: 'M-48,-40 L-50,42 M-34,-51 L-37,43 M-20,-53 L-25,43 M29,-48 L29,-27 M21,-51 L21,-27 M10,-53 C6,-36 -4,-14 -11,12', hi: 'M14,-57 C-8,-63 -30,-57 -44,-43 M-60,30 L-20,31' },
  { b: [bun(-52, 14, 13, 'M-45,2 L-40,6 L-44,26 L-49,22Z')], f: [SLICK], ln: SLICK_LN, hi: SLICK_HI },
  { f: [CROP, 'M6,-55 C24,-60 41,-49 42,-31 L37,-21 L34,-30 L30,-19 L26,-30 L21,-20 L17,-31 L9,-25Z'], ln: 'M-14,-60 C-12,-46 -11,-32 -14,-18 M-34,-53 C-35,-36 -33,-20 -29,-4 M-49,-32 C-48,-14 -44,4 -36,22 M30,-50 L32,-32 M20,-54 L23,-33 M12,-55 L14,-32', hi: 'M10,-58 C-4,-62 -22,-58 -36,-48' },
  { f: [SWEPT], ln: 'M30,-44 C10,-62 -30,-60 -56,-30 M26,-32 C6,-48 -30,-44 -60,-8 M10,-20 C-8,-32 -36,-24 -64,14 M-20,-4 C-30,-8 -42,4 -48,26', hi: 'M20,-61 C0,-71 -28,-67 -46,-51' },
  { b: [braid(-48, -4, -62, 96, 9, 9)], f: [SLICK], ln: SLICK_LN, hi: SLICK_HI },
  { f: [BALD], ln: 'M-26,-44 C-36,-30 -38,-14 -34,2 M-44,-30 C-46,-14 -42,4 -36,20 M-6,-24 C-10,-18 -14,-16 -18,-12', hi: 'M-30,-46 C-42,-40 -50,-28 -51,-14' },
  { f: [MANE], u: [HANG], ear: 0, ln: 'M24,-52 C0,-66 -36,-58 -56,-30 M-30,-62 C-56,-36 -52,10 -66,58 M-6,-66 C-36,-40 -38,20 -46,84 M14,-58 C-12,-40 -24,0 -30,80 M27,-40 C8,-34 -6,-14 -14,14', hi: 'M14,-68 C-10,-76 -36,-68 -52,-50 M-60,0 C-64,20 -64,40 -70,56' },
  { stub: 1, b: [braid(-52, -16, -70, 84, 9, 10)], f: [RIDGE], ln: 'M21,-60 L23,-45 M7,-65 L7,-51 M-8,-67 L-8,-53 M-22,-66 L-20,-51 M-36,-60 L-31,-46 M-48,-49 L-40,-40 M-56,-32 L-45,-28' },
  { f: [WAVES], u: [HANG], ear: 0, ln: 'M-30,-60 C-50,-40 -40,-20 -52,0 C-58,16 -50,28 -56,44 M-6,-64 C-30,-44 -22,-20 -34,0 C-40,16 -30,30 -34,44 M20,-54 C0,-44 -6,-24 -14,-8 C-20,6 -14,20 -20,34', hi: 'M16,-60 C-6,-68 -32,-62 -48,-46 M-58,-6 C-64,8 -58,20 -62,36' }];
/* Beards. The moustache is its own piece on top, so the mouth still reads. */
const TASH = 'M41,15 C34,11 25,14 20,22 C18,26 18,30 21,32 C26,28 33,25 41,21Z';
const FULLB = 'M-5,2 C-7,20 -3,40 8,52 C18,62 34,64 42,54 C47,47 45,39 41,34 C36,37 29,36 26,31 C24,27 22,24 18,21 C10,18 2,10 -5,2Z';
const FULL_LN = 'M2,16 C2,30 6,42 14,52 M12,24 C12,36 16,46 24,57 M25,37 C27,45 30,52 35,58', TASH_LN = 'M35,15 C29,17 25,22 22,29';
const CHEEK = 'C46,44 44,38 41,34 C36,37 29,36 26,31 C24,27 22,24 18,21 C10,18 2,10 -5,2Z';
const BEARD = [null, null,
  { f: [FULLB, TASH], ln: FULL_LN + ' ' + TASH_LN, hi: 'M30,44 C34,48 38,50 41,48' },
  { f: ['M-5,2 C-8,26 -2,50 6,70 C10,86 16,100 21,112 L26,101 L32,117 C40,98 50,72 44,50 ' + CHEEK, TASH], ln: FULL_LN + ' M16,60 C18,78 22,92 26,100 M30,60 C32,76 32,92 31,108 ' + TASH_LN, hi: 'M36,52 C40,66 38,84 34,100' },
  { f: ['M43,14 C35,9 24,12 18,21 C14,27 13,32 16,36 C24,32 34,27 43,22Z'], ln: 'M37,14 C30,16 24,22 19,31' },
  { f: ['M28,34 C31,32 36,33 40,36 C46,46 44,58 38,70 C31,62 25,50 27,40Z'], ln: 'M33,38 C33,50 35,58 37,64' },
  { f: ['M-5,2 C-7,18 -3,34 6,44 C13,49 21,45 24,36 C24,30 22,25 18,21 C10,18 2,10 -5,2Z'], ln: 'M2,14 C2,26 6,36 12,42 M12,22 C12,30 15,36 19,40' },
  { f: [FULLB, braid(30, 60, 37, 110, 6, 7.5), TASH], ln: FULL_LN + ' ' + TASH_LN },
  { f: ['M41,15 C33,11 24,14 20,22 C17,30 17,42 20,56 L28,56 C25,46 25,37 27,31 C31,27 36,24 41,21Z'], ln: 'M35,15 C28,18 24,26 23,40' },
  { f: ['M-5,2 C-5,20 0,38 10,48 C20,57 34,58 41,50 C43,46 42,42 40,40 C34,48 22,46 14,38 C6,30 2,16 1,4Z', TASH], ln: TASH_LN },
  { f: ['M41,15 C33,11 24,14 20,22 C16,30 17,44 24,54 C30,60 38,60 42,52 C46,46 44,38 41,34 C36,37 29,36 26,31 C27,27 33,24 41,21Z'], ln: 'M35,15 C28,18 23,26 22,38 M30,40 C31,48 34,53 37,56' },
  { f: ['M-5,2 C-8,26 -2,48 6,64 C8,78 6,92 3,106 C14,97 20,84 24,70 C26,84 30,98 39,110 C46,90 50,70 44,50 ' + CHEEK, TASH], ln: FULL_LN + ' M12,62 C13,78 10,90 7,98 M32,62 C34,78 36,92 38,102 ' + TASH_LN },
  { f: ['M-7,0 C-16,20 -16,44 -6,62 L-2,56 L2,75 L10,66 L16,85 L24,72 L32,87 L38,70 L46,77 C54,62 54,46 46,34 C44,24 46,18 42,14 C34,10 24,14 18,20 C10,16 0,8 -7,0Z', 'M43,13 C34,8 22,12 16,22 C13,28 13,33 16,37 C24,33 34,28 43,23Z'], ln: 'M-4,20 C-8,36 -4,50 0,62 M8,26 C4,42 8,56 14,72 M22,38 C20,50 24,62 28,76 M36,36 C38,48 40,58 40,66 M37,14 C30,16 23,22 19,32', hi: 'M44,40 C48,50 48,60 44,68' },
  { f: ['M-5,2 C-8,26 -4,48 4,64 L6,102 L41,102 L46,52 ' + CHEEK, (c, k) => { for (const y of [70, 86]) form(c, `M5,${y} L43,${y} L42.500,${y + 6} L5.500,${y + 6}Z`, gold, 1.5, .7); }, TASH], ln: FULL_LN + ' M14,62 L15,100 M24,62 L24,100 M34,60 L33,100 ' + TASH_LN }];
function strands(c, d, k, ox, oy, n = 26, seed = 5) { // hair direction, combed out from the crown
  const R = rng0(seed); c.save(); c.clip(P(d)); c.lineWidth = 1.5; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R() * .2, r0 = 14 + R() * 26, r1 = 70 + R() * 40, b = a + .35; c.strokeStyle = R() < .32 ? k.l : k.d; c.globalAlpha = .16 + R() * .3; c.beginPath(); c.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0); c.quadraticCurveTo(ox + Math.cos(b) * r1 * .5, oy + Math.sin(b) * r1 * .5, ox + Math.cos(a) * r1, oy + Math.sin(a) * r1); c.stroke(); }
  c.restore();
}
function plait(c, x0, y0, x1, y1, k, n = 6, w = 8) { for (let i = 0; i < n; i++) { const t = i / (n - 1), s = w * (1 - t * .45); form(c, oval(x0 + (x1 - x0) * t + (i % 2 ? 2 : -2), y0 + (y1 - y0) * t, s, s * 1.05, i % 2 ? .5 : -.5), k, 2.5, .8); } form(c, circ(x1, y1 + w * .5, w * .42), gold, 1.4, .6); }
function hairMass(c, s, col, part) { // part: b behind the head, u what a helmet leaves showing, f the cut itself
  const k = cloth(col), list = s[part]; if (!list) return;
  for (const d of list) if (typeof d === 'function') d(c, k); else form(c, d, k, 5, .9);
  if (part === 'f') { if (s.ln) stroke(c, s.ln, k.d, 1.7, .5); if (s.hi) stroke(c, s.hi, k.l, 2.2, .5); }
}
const FACE = 'M12,72 C13,60 11,53 15,48 C21,52 31,54 36,48 C40,43 37,37 34,34 C37,33 40,31 39,28 C38,26 36,26 35,25 C38,24 42,22 40,18 C39,16 37,15 37,13 C42,14 50,13 50,9 C49,4 40,-6 38,-13 C41,-17 39,-30 33,-38 C22,-52 -8,-57 -28,-45 C-47,-32 -51,-8 -43,10 C-39,20 -34,26 -33,36 C-32,48 -38,60 -42,74Z';
function drawHead(c, f, mood, t) {
  const L = f.look, sk = L.shade ? mix(L.skin, '#a9d8c4', .6) : L.skin, k = flesh(sk), helm = ITEMS[f.gear.helmet], X = L.extra, hc = L.hairCol || '#2a1b1a', shut = t % 4200 < 110 || mood === 'ko' || mood === 'hurt';
  const hood = X === 'tusks' || X === 'ice', cap = (helm && !helm.crown) || hood || X === 'horns';
  const hs = HAIR[L.hair]; if (hs) { hairMass(c, hs, hc, 'b'); if (cap) hairMass(c, hs, hc, 'u'); }
  form(c, FACE, k, 7, 1.2);
  c.save(); c.clip(P(FACE)); // modelling: neck, cheek hollow, socket
  wash(c, 'M-42,78 C-34,54 -30,40 -14,40 C0,44 8,50 15,48 C20,52 14,60 14,78Z', k.s, .5); wash(c, 'M18,14 C10,22 8,36 14,47 C2,42 -4,26 0,10Z', k.s, .28); wash(c, 'M38,-14 C30,-15 20,-12 16,-4 C24,1 34,-1 38,-6Z', k.s, .42); wash(c, 'M22,6 C28,4 34,8 34,12 C28,14 22,12 22,6Z', k.l, .3); wash(c, 'M30,-34 C20,-44 2,-46 -8,-40 C6,-36 22,-30 34,-20Z', k.l, .28);
  if (L.paint === 1) wash(c, 'M-2,-14 L52,-12 L52,1 L-4,3Z', '#9b2c20', .85); if (L.paint === 2) wash(c, 'M10,4 L14,4 L12,24 L8,24Z M17,5 L21,5 L19,25 L15,25Z M24,7 L28,7 L26,24 L22,24Z', '#efe6d2', .9);
  if (L.paint === 3) wash(c, 'M20,-52 L30,-46 L34,60 L22,56Z', '#23577f', .75); if (L.paint === 5) { for (const [x, y] of [[20, 7], [24, 10], [28, 7], [17, 11], [32, 11], [22, 13], [27, 12]]) wash(c, circ(x, y, 1.2), k.s, .8); }
  if (L.paint === 6) wash(c, 'M-10,-16 L52,-20 L52,2 C38,6 14,4 -8,-2Z', '#17120f', .88); if (L.paint === 7) stroke(c, 'M4,-28 L18,26 M12,-32 L27,22 M20,-36 L36,16', '#9b2c20', 3, .85); if (L.paint === 8) stroke(c, 'M6,16 C6,6 18,6 18,14 C18,20 11,20 11,15 M2,26 C10,32 20,30 24,22 M18,-24 C24,-32 32,-30 36,-24', '#23577f', 2.4, .9);
  if (L.paint === 4) { stroke(c, 'M26,-34 C22,-18 24,0 16,18', k.l, 3, .9); stroke(c, 'M27,-34 C23,-18 25,0 17,18', k.d, 1.2, .8); }
  if (WOUND > .45) { stroke(c, 'M14,-30 L22,-20 M17,-27 C16,-12 20,0 17,14 M20,-22 L22,-8', '#7a120e', 2.6, .9); wash(c, 'M34,16 C38,20 38,30 34,40 L30,38 C32,30 32,22 34,16Z', '#7a120e', .8); }
  c.restore();
  const ear = () => { form(c, EAR, k, 2, 1); stroke(c, 'M-8,-1 C-12,1 -11,7 -8,9', k.d, 1.2, .8); }; ear();
  if (X === 'patch') { stroke(c, 'M-44,-18 C-20,-24 14,-24 38,-14', INK, 2.6); wash(c, 'M18,-14 L38,-13 C39,-2 32,6 26,5 C20,3 17,-6 18,-14Z', INK); }
  else if (shut) stroke(c, 'M20,-4 C25,-1 30,-2 35,-5', k.d, 2);
  else { wash(c, 'M20,-4 C24,-11 31,-11 35,-6 C31,-1 25,-1 20,-4Z', X === 'horns' ? '#e7b04a' : '#efe6d6'); wash(c, circ(30.5, -6, 3.1), L.eye || '#3a2418'); wash(c, circ(31, -6, 1.5), '#0d0908'); stroke(c, 'M19,-4 C24,-12 31,-12 36,-6', k.d, 1.8); }
  stroke(c, mood === 'mad' ? 'M16,-19 C24,-18 32,-14 38,-11' : 'M15,-15 C22,-21 31,-20 38,-16', mix(hc, '#17100e', .45), 3.4); stroke(c, 'M37,13 C34,14 32,12 32,9', k.d, 1.3, .8);
  if (L.beard === 1) { wash(c, FULLB, hc, .3); wash(c, TASH, hc, .3); } else if (BEARD[L.beard]) hairMass(c, BEARD[L.beard], X === 'ice' ? '#d3dadb' : hc, 'f');
  if (mood === 'mad' || mood === 'ko' || mood === 'hurt') { wash(c, 'M38,22 C33,21 27,23 24,27 C28,33 34,33 38,30Z', '#3a0d0f'); if (mood === 'mad') stroke(c, 'M28,24.500 L37,23.500', '#efe6d6', 1.8); } else stroke(c, 'M38,25 C34,25 29,26 26,28', k.d, 1.6);
  if (!cap) { if (!hs || hs.stub) wash(c, CROP, hc, .2); if (hs) hairMass(c, hs, hc, 'f'); if (!hs || hs.ear !== 0) ear(); }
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
