/* Game cartridge rack figure, on the Hairline kernel. hairline (c) Lucas Marques, MIT License, see hairline-LICENSE.txt. https://github.com/lucasmarkes/hairline */
/* Uses the kernel (HL) that crate-figure.js loads first; load this file after it. */
/*
 * Mounts into #rack the way the package mounts a figure, writes the read-out to #rack-read,
 * and opens the game under the pointer when the rack is clicked.
 */
window.hairline = (figure) => {
  const stage = document.getElementById('rack');
  const out = document.getElementById('rack-read');
  if (!stage || !window.HL) return;
  const GAMES = { drop: 'Prism Drop', blocks: 'Prism Blocks', merge: 'Prism Merge', trail: 'Prism Trail' };
  stage.setAttribute('data-hairline', figure.name);
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'Four game cartridges in a rack; the one under the pointer rises out of its slot');
  const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
  const atRest = out.textContent;
  let picked = '';
  const read = {
    set textContent(v) { picked = GAMES[v] ? v : ''; out.textContent = picked ? GAMES[v] : atRest; stage.style.cursor = picked ? 'pointer' : ''; },
    get textContent() { return out.textContent; },
  };
  stage.addEventListener('click', () => { if (picked) location.href = 'games/prism-' + picked + '.html'; });
  figure.mount({ stage, svg, read }, figure.range[1]);
};
(() => {/**
 * Rack: four game cartridges standing in a low rack, one per game. The cartridge
 * under the pointer stands straight and rises out of its slot; the ones in front
 * tip forward and the ones behind lean back, staggered outwards from it. Each
 * cartridge has what a cartridge has: a thick body with a clipped top corner, a
 * recessed label, a band of grip ridges along the top, and label art in line that shows its game:
 * a snake for Trail, sliding tiles for Merge, a board with a piece on it for Blocks, falling blocks for Drop.
 * At rest the third one is already half out, so the rack reads as being picked from.
 * The slider is how far the chosen cartridge rises, in world units.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, register, unproj,
} = HL;

const N = 4, W = 46, H = 56, G = 22, TK = 12, CUT = 8, PAD = 6;
const BACK = -20, FWD = 18;
// rest: the back two lean back, the third stands half out of its slot, the front one tips forward
const REST_A = [-15, -10, 0, 13], REST_Z = [0, 0, 11, 0], REST_MARK = 2;
const NAMES = ["trail", "merge", "blocks", "drop"];
const X0 = -7, X1 = W + 7, Y0 = -TK - 7, Y1 = (N - 1) * G + 7, WH = 15, WR = 5, WT = 2.6;

const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());
const disc = (cu, cv, r, n = 12) => Array.from({ length: n }, (_, k) => [cu + r * Math.cos((k / n) * 2 * Math.PI), cv + r * Math.sin((k / n) * 2 * Math.PI)]);
/** A small square in the label, as [u, v] points: a cell of a game board. */
const cell = (u, v, s, r = 0.5) => rrect(u, v, u + s, v + s, r, 2).map((q) => [q.u, q.v]);
const SQ = (list, s, r) => list.map(([u, v]) => cell(u, v, s, r));
/** Each game's label art, kept above the rack's wall: closed shapes and open lines, in the label's [u, v]. */
const ART = [
  // trail: a snake turning back on itself, its head, and the food ahead of it
  { shut: [disc(30.5, 32, 1.7, 10), disc(34, 21, 1.2, 8)], lines: [[[11, 19], [25, 19], [25, 25.5], [15, 25.5], [15, 32], [28.8, 32]]] },
  // merge: four sliding tiles, one already holding a merged value
  { shut: [...SQ([[14, 17.5], [23, 17.5], [14, 26.5], [23, 26.5]], 7, 1.4), disc(26.5, 30, 1.6, 10)], lines: [] },
  // blocks: a board, and an L piece set into its corner
  {
    shut: SQ([[15.8, 17.8], [19.8, 17.8], [15.8, 21.8]], 2.4, 0.4),
    lines: [0, 1, 2, 3, 4].flatMap((k) => [[[15 + 4 * k, 17], [15 + 4 * k, 33]], [[15, 17 + 4 * k], [31, 17 + 4 * k]]]),
  },
  // drop: two rows with a gap, and a piece falling towards it
  { shut: SQ([[10, 17], [13.6, 17], [17.2, 17], [24.4, 17], [28, 17], [31.6, 17], [10, 20.6], [13.6, 20.6], [31.6, 20.6], [17.2, 30], [20.8, 30], [24.4, 30], [20.8, 26.4]], 3.2), lines: [] },
];

/** The rack, which never moves: `far` is painted before the cartridges, `near` after them. */
function rack(P, front, outer, inner) {
  const far = [
    [poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, WH)))), "sil"],
    [poly(ringAt(P, inner, WH)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 3)), "nf lo"],
  ];
  const iF = LR(ringAt(P, run(inner, front), WH)), oT = LR(ringAt(P, run(outer, front), WH)), oB = LR(ringAt(P, run(outer, front), 0));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    [open(LR(ringAt(P, run(outer, front), WH / 2))), "nf lo"],
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
  ];
  return { far, near };
}

/** Cartridge i leaning th degrees (negative leans back) and lifted by `lift`: its paths. */
function pose(P, i, shape, th, lift) {
  const yb = i * G, s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const w = (u, v) => P(u, yb + v * s, v * c + lift);
  const wb = (u, v) => P(u, yb + v * s - TK * c, v * c + TK * s + lift);
  const at = (pts) => pts.map((p) => w(p[0], p[1]));
  return {
    sil: poly(hull(shape.map((p) => w(p[0], p[1])).concat(shape.map((p) => wb(p[0], p[1]))))),
    face: poly(at(shape)),
    label: poly(at(rrect(6, 8, W - 6, H - 18, 2.5, 4).map((q) => [q.u, q.v]))),
    // the grip: short upright ridges along the top, under the clipped corner
    ridges: Array.from({ length: 8 }, (_, k) => seg(w(8 + k * 3.6, H - 14), w(8 + k * 3.6, H - 5))).join(""),
    art: ART[i].shut.map((pts) => poly(at(pts))).join("") + ART[i].lines.map((pts) => open(at(pts))).join(""),
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let reach = value;

  // fitted to the rack with a cartridge raised to the slider's far end and the front one tipped forward
  const C = Cam(45, 0.5, 2.05);
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [X0, Y0, H + 36], [X1, Y0, H + 36], [X1, Y1 + H * 0.33, H]], 200, 166);
  const P = proj(C), front = facing(C);
  const outer = rrect(X0, Y0, X1, Y1, WR, 6), inner = rrect(X0 + WT, Y0 + WT, X1 - WT, Y1 - WT, WR - WT, 6);
  const paths = rack(P, front, outer, inner);

  const g = mk("g", {}, svg);
  for (const [d, cls] of paths.far) mk("path", { d, class: cls }, g);

  const shape = fillet([[0, 0], [W, 0], [W, H - CUT], [W - CUT, H], [0, H]], [1.4, 1.4, 1.4, 1.4, 1.8]);
  const carts = [];
  for (let i = 0; i < N; i++) {
    const grp = mk("g", {}, g);
    const sil = mk("path", { class: "sil" }, grp), face = mk("path", { class: "nf lo" }, grp);
    const label = mk("path", { class: "nf lo" }, grp), ridges = mk("path", { class: "nf lo" }, grp), art = mk("path", { class: "nf lo" }, grp);
    carts.push({ sil, face, label, ridges, art, a: tween(REST_A[i]), z: tween(REST_Z[i]), last: "" });
  }
  carts[REST_MARK].sil.classList.add("hi");

  for (const [d, cls] of paths.near) mk("path", { d, class: cls }, g);

  // Hit areas: each cartridge's face in its REST plane (or, for the one already chosen, its target plane),
  // padded; never the pose on screen. The frontmost face under the pointer wins, as the eye sees it.
  // Anywhere else over the rack picks the cartridge whose slot is nearest that point.
  const o = P(0, 0, 0), sub = (a) => [a[0] - o[0], a[1] - o[1]];
  const ex = sub(P(1, 0, 0)), ey = sub(P(0, 1, 0)), ez = sub(P(0, 0, 1));
  function onPlane([x, y], i, th, lift) {
    const s = Math.sin(rad(th)), c = Math.cos(rad(th));
    const b = P(0, i * G, lift), ev = [ey[0] * s + ez[0] * c, ey[1] * s + ez[1] * c];
    const qx = x - b[0], qy = y - b[1], det = ex[0] * ev[1] - ex[1] * ev[0];
    return [(qx * ev[1] - qy * ev[0]) / det, (ex[0] * qy - ex[1] * qx) / det];
  }
  const inside = ([u, v]) => u >= -PAD && u <= W + PAD && v >= -PAD && v <= H + PAD;

  /** The cartridge under the point; -1 outside the rack and every cartridge. */
  function hit(p) {
    if (act >= 0 && inside(onPlane(p, act, 0, reach))) return act;
    for (let i = N - 1; i >= 0; i--) if (inside(onPlane(p, i, REST_A[i], REST_Z[i]))) return i;
    const [wx, wy] = unproj(C, p[0], p[1], WH);
    if (wx < X0 - PAD || wx > X1 + PAD || wy < Y0 - PAD || wy > Y1 + PAD) return -1;
    return clamp(Math.round(wy / G), 0, N - 1);
  }

  function draw(i, th, lift) {
    const ct = carts[i], key = th.toFixed(2) + lift.toFixed(2);
    if (key === ct.last) return;
    ct.last = key;
    const q = pose(P, i, shape, th, lift);
    for (const k of ["sil", "face", "label", "ridges", "art"]) ct[k].setAttribute("d", q[k]);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    carts.forEach((ct, i) => {
      draw(i, tval(ct.a, now), tval(ct.z, now));
      if (!tdone(ct.a, now) || !tdone(ct.z, now)) moving = true;
    });
    return moving;
  });
  bag.add(B.unregister);

  let act = -1;
  /** Picks cartridge a (-1 puts the rack back at rest). The stagger spreads out from the one chosen, or the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : REST_MARK;
    act = a;
    carts.forEach((ct, i) => {
      const delay = Math.abs(i - from) * 45;
      tset(ct.a, a < 0 ? REST_A[i] : i < a ? BACK : i > a ? FWD : 0, now, delay);
      tset(ct.z, a < 0 ? REST_Z[i] : a === i ? reach : 0, now, delay);
      ct.sil.classList.toggle("hi", a < 0 ? i === REST_MARK : i === a);
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());
  read.textContent = "rest";

  return {
    set: (v) => { reach = v; if (act >= 0) setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "rack",
  means: "Four game cartridges in a rack: the one under the pointer rises out of its slot while the others lean away.",
  rules: [1, 2, 5, 9],
  range: [16, 26, 36],
  tour: [[170, 150], [215, 140], [250, 170], null],
  mount,
});
})();
