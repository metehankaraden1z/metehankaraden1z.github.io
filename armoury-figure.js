/* Weapon crate figure, on the Hairline kernel. hairline (c) Lucas Marques, MIT License, see hairline-LICENSE.txt. https://github.com/lucasmarkes/hairline */
/* Uses the kernel (HL) that crate-figure.js loads first; load this file after it. */
/*
 * Mounts into #armoury the way the package mounts a figure, writes the read-out to #armoury-read,
 * and opens the game when a weapon is clicked.
 */
window.hairline = (figure) => {
  const stage = document.getElementById('armoury');
  const out = document.getElementById('armoury-read');
  if (!stage || !window.HL) return;
  const ARMS = { spear: 'Spear', sword: 'Sword', axe: 'Axe', mace: 'Mace' };
  stage.setAttribute('data-hairline', figure.name);
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'A crate of gladiator weapons; the one under the pointer is drawn out while the others lean away');
  const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
  const atRest = out.textContent;
  let picked = '';
  const read = {
    set textContent(v) { picked = ARMS[v] ? v : ''; out.textContent = picked ? ARMS[v] : atRest; stage.style.cursor = picked ? 'pointer' : ''; },
    get textContent() { return out.textContent; },
  };
  stage.addEventListener('click', () => { if (picked) location.href = 'dust-and-daggers/'; });
  figure.mount({ stage, svg, read }, figure.range[1]);
};
(() => {
/**
 * Armoury: four gladiators' weapons standing in a wooden crate, heads up. The
 * weapon under the pointer stands straight and is drawn up out of the crate; the
 * ones in front tip forward and the ones behind lean back, staggered outwards
 * from it. Each has what gives it away: a leaf-shaped point on the spear, a guard
 * and a groove on the sword, two flared blades on the axe, flanges on the mace.
 * A round shield with its boss hangs on the end of the crate. At rest the sword
 * is already half drawn. The slider is how far the chosen weapon rises.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rrect, run,
  tdone, tset, tval, tween, disposer, mk, pointer, register, unproj,
} = HL;

const N = 4, G = 25, TK = 3, PAD = 5;
const BACK = -15, FWD = 14;
// rest: the spear leans back, the sword stands half drawn, the two in front tip forward
const REST_A = [-10, 0, 7, 13], REST_Z = [0, 15, 0, 0], REST_MARK = 1;
const NAMES = ["spear", "sword", "axe", "mace"], TOP = [104, 90, 84, 82], HALF = [9, 13, 23, 16];
const X0 = -25, X1 = 25, Y0 = -13, Y1 = (N - 1) * G + 15, WH = 30, WR = 4, WT = 2.6;

const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());
const disc = (cu, cv, r, n = 28) => Array.from({ length: n }, (_, k) => [cu + r * Math.cos((k / n) * 2 * Math.PI), cv + r * Math.sin((k / n) * 2 * Math.PI)]);
const bar = (w, v0, v1, r = 1) => rrect(-w, v0, w, v1, r, 3).map((q) => [q.u, q.v]);
const round = (pts, r) => fillet(pts, pts.map(() => r), 3);
const mirror = (half) => half.concat(half.slice().reverse().map(([u, v]) => [-u, v]));
const arc = (cu, cv, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, k) => { const a = rad(a0 + ((a1 - a0) * k) / n); return [cu + r * Math.cos(a), cv + r * Math.sin(a)]; });

/** Each weapon in its own plane, [u, v]: the plates it is built from, back to front, and the lines on them. */
const KIT = [
  // spear: a long shaft, a collar, a leaf-shaped head with its midrib
  { plates: [bar(1.7, 0, 82), round([[0, 104], [4.6, 95], [6.6, 87], [2.6, 78], [-2.6, 78], [-6.6, 87], [-4.6, 95]], 1.2), bar(3, 75, 79)], lines: [[[0, 80], [0, 99]]] },
  // sword: grip, pommel, guard, a broad blade with a groove down it
  { plates: [bar(2.2, 8, 30), disc(0, 7, 4, 16), round([[0, 90], [5.6, 79], [5, 30], [-5, 30], [-5.6, 79]], 1.2), bar(12, 27, 31.5, 1.8)], lines: [[[0, 35], [0, 77]]] },
  // axe: a shaft through a double head, each blade flared to a curved edge
  { plates: [bar(2, 0, 84), mirror([[3, 57], [9, 56], ...arc(4, 63.5, 18, -48, 48), [9, 71], [3, 70]])], lines: [arc(4, 63.5, 14.6, -46, 46), arc(-4, 63.5, 14.6, 134, 226), [[-3, 57], [-3, 70]], [[3, 57], [3, 70]]] },
  // mace: a shaft, a collar and a head of seven flanges round a core
  { plates: [bar(2.1, 0, 60), round(Array.from({ length: 28 }, (_, k) => { const a = (k + 0.5) * (Math.PI / 14), r = k % 4 < 2 ? 15.5 : 11.4; return [r * Math.cos(a), 68 + r * Math.sin(a)]; }), 0.6), bar(4, 50, 54, 1.4)], lines: [disc(0, 68, 6.2, 20).concat([[6.2, 68]])] },
];

/** The crate, which never moves: `far` is painted before the weapons, `near` after them. */
function crate(P, front, outer, inner) {
  const far = [
    [poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, WH)))), "sil"],
    [poly(ringAt(P, inner, WH)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 3)), "nf lo"],
  ];
  const iF = LR(ringAt(P, run(inner, front), WH)), oT = LR(ringAt(P, run(outer, front), WH)), oB = LR(ringAt(P, run(outer, front), 0));
  const seams = [WH / 3, (2 * WH) / 3].map((z) => open(LR(ringAt(P, run(outer, front), z))));
  const onEnd = (pts, y) => pts.map(([u, v]) => P(u, y, v));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    ...seams.map((d) => [d, "nf lo"]),
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
    // the shield on the end wall: its thickness, its face, a rim line and the boss
    [poly(hull(onEnd(disc(0, 14.5, 12.5), Y1).concat(onEnd(disc(0, 14.5, 12.5), Y1 + 2.4)))), "sil"],
    [poly(onEnd(disc(0, 14.5, 10), Y1 + 2.4)), "nf lo"],
    [poly(onEnd(disc(0, 14.5, 3.6, 18), Y1 + 2.4)), ""],
  ];
  return { far, near };
}

/** Weapon i leaning th degrees (negative leans back) and lifted by `lift`: back, sides and face of each plate, then its lines. */
function pose(P, i, th, lift) {
  const yb = i * G, s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const w = ([u, v]) => P(u, yb + v * s, v * c + lift), wb = ([u, v]) => P(u, yb + v * s - TK * c, v * c + TK * s + lift);
  const out = KIT[i].plates.map((pts) => {
    const f = pts.map(w), b = pts.map(wb);
    return { back: poly(b), side: f.map((p, k) => { const m = (k + 1) % f.length; return poly(hull([p, f[m], b[m], b[k]])); }).join(""), face: poly(f) };
  });
  return { out, lines: KIT[i].lines.map((pts) => open(pts.map(w))).join("") };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let reach = value;

  // fitted to the crate with the spear raised to the slider's far end and the mace tipped forward
  const C = Cam(45, 0.5, 1.72);
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [0, 0, 104 + 24], [0, 3 * G + 82 * 0.24, 80]], 200, 166);
  const P = proj(C), front = facing(C);
  const paths = crate(P, front, rrect(X0, Y0, X1, Y1, WR, 6), rrect(X0 + WT, Y0 + WT, X1 - WT, Y1 - WT, WR - WT, 6));

  const g = mk("g", {}, svg);
  for (const [d, cls] of paths.far) mk("path", { d, class: cls }, g);
  const arms = KIT.map((kit, i) => {
    const grp = mk("g", {}, g);
    const plates = kit.plates.map(() => ({ side: mk("path", { class: "fo" }, grp), back: mk("path", { class: "nf sil" }, grp), face: mk("path", { class: "sil" }, grp) }));
    return { plates, lines: mk("path", { class: "nf lo" }, grp), a: tween(REST_A[i]), z: tween(REST_Z[i]), last: "" };
  });
  const light = (i, on) => arms[i].plates.forEach((p) => p.face.classList.toggle("hi", on));
  light(REST_MARK, true);
  for (const [d, cls] of paths.near) mk("path", { d, class: cls }, g);

  // Hit areas: each weapon in its REST plane (or, for the one already chosen, its target plane), padded; never
  // the pose on screen. The frontmost wins. Anywhere else over the crate picks the nearest slot.
  const o = P(0, 0, 0), sub = (a) => [a[0] - o[0], a[1] - o[1]];
  const ex = sub(P(1, 0, 0)), ey = sub(P(0, 1, 0)), ez = sub(P(0, 0, 1));
  function over([x, y], i, th, lift) {
    const s = Math.sin(rad(th)), c = Math.cos(rad(th));
    const b = P(0, i * G, lift), ev = [ey[0] * s + ez[0] * c, ey[1] * s + ez[1] * c];
    const qx = x - b[0], qy = y - b[1], det = ex[0] * ev[1] - ex[1] * ev[0];
    const u = (qx * ev[1] - qy * ev[0]) / det, v = (ex[0] * qy - ex[1] * qx) / det;
    return Math.abs(u) <= HALF[i] + PAD && v >= WH && v <= TOP[i] + PAD;
  }

  /** The weapon under the point; -1 outside the crate and every weapon. */
  function hit(p) {
    if (act >= 0 && over(p, act, 0, reach)) return act;
    for (let i = N - 1; i >= 0; i--) if (over(p, i, REST_A[i], REST_Z[i])) return i;
    const [wx, wy] = unproj(C, p[0], p[1], WH / 2);
    if (wx < X0 - 14 || wx > X1 + 14 || wy < Y0 - 14 || wy > Y1 + 14) return -1;
    return clamp(Math.round(wy / G), 0, N - 1);
  }

  function draw(i, th, lift) {
    const arm = arms[i], key = th.toFixed(2) + "/" + lift.toFixed(2);
    if (key === arm.last) return;
    arm.last = key;
    const q = pose(P, i, th, lift);
    arm.plates.forEach((p, k) => { for (const part of ["back", "side", "face"]) p[part].setAttribute("d", q.out[k][part]); });
    arm.lines.setAttribute("d", q.lines);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    arms.forEach((arm, i) => {
      draw(i, tval(arm.a, now), tval(arm.z, now));
      if (!tdone(arm.a, now) || !tdone(arm.z, now)) moving = true;
    });
    return moving;
  });
  bag.add(B.unregister);

  let act = -1;
  /** Draws weapon a (-1 puts the crate back at rest). The stagger spreads out from the one chosen, or the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : REST_MARK;
    act = a;
    arms.forEach((arm, i) => {
      const delay = Math.abs(i - from) * 45;
      tset(arm.a, a < 0 ? REST_A[i] : i < a ? BACK : i > a ? FWD : 0, now, delay);
      tset(arm.z, a < 0 ? REST_Z[i] : a === i ? reach : 0, now, delay);
      light(i, a < 0 ? i === REST_MARK : i === a);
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
  name: "armoury",
  means: "Four gladiators' weapons in a crate: the one under the pointer is drawn out while the others lean away.",
  rules: [1, 2, 5, 9],
  range: [12, 18, 24],
  tour: [[235, 90], [160, 130], [205, 110], null],
  mount,
});
})();
