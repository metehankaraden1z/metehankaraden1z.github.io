/* Dust & Daggers: sound. No oscillators beeping: every sound is rendered from a physical model
   (struck bars and plates, drum heads, plucked strings, breath and voices) and played through one stone-arena reverb.
   The makers are plain functions returning samples, so they can be checked outside a browser. */
const RATE = 32000;
const Synth = (() => {
  const buf = s => new Float32Array(Math.round(s * RATE)), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), PI2 = Math.PI * 2;
  /* modes: [frequency, decay seconds, level]. Struck with a short burst, like a real hammer. */
  function modal(out, t0, modes, gain = 1, soft = 0) {
    const s0 = Math.floor(t0 * RATE);
    for (const [f, d, a] of modes) { if (f > RATE * .46) continue; const w = PI2 * f / RATE, r = Math.exp(-1 / (d * RATE)), n = Math.min(out.length, s0 + Math.floor(d * 7 * RATE)), k = 2 * Math.cos(w) * r, q = r * r; let y1 = 0, y2 = -Math.sin(w) * a * gain / r; const at = Math.max(1, soft * RATE); for (let i = s0; i < n; i++) { const y = k * y1 - q * y2; y2 = y1; y1 = y; out[i] += y * Math.min(1, (i - s0) / at); } }
  }
  /* noise through a state-variable filter whose centre and level follow curves of time 0..1 */
  function breath(out, t0, len, fc, q, env, gain = 1, kind = 'b') {
    let lo = 0, bd = 0; const s0 = Math.floor(t0 * RATE), n = Math.floor(len * RATE);
    for (let i = 0; i < n && s0 + i < out.length; i++) { const u = i / n, f = 2 * Math.sin(Math.PI * Math.min(.22, (typeof fc === 'function' ? fc(u) : fc) / RATE)), x = Math.random() * 2 - 1; lo += f * bd; const hi = x - lo - bd * Math.min(1 / q, 1.9 / f - f / 2); bd += f * hi; out[s0 + i] += (kind === 'l' ? lo : kind === 'h' ? hi : bd) * env(u) * gain; }
  }
  const hump = (a, b) => u => u < a ? (u / a) ** 1.5 : Math.exp(-(u - a) * b), decay = b => u => Math.exp(-u * b);
  function thud(out, t0, f0, f1, d, gain) { let ph = 0; const s0 = Math.floor(t0 * RATE), n = Math.floor(d * RATE); for (let i = 0; i < n && s0 + i < out.length; i++) { const u = i / n; ph += PI2 * (f1 + (f0 - f1) * Math.exp(-u * 9)) / RATE; out[s0 + i] += Math.tanh(Math.sin(ph) * 1.8) * Math.exp(-u * 5.5) * gain * Math.min(1, i / 40); } }
  const finish = (o, peak = .85, drive = 1) => { let m = 1e-6; for (const v of o) m = Math.max(m, Math.abs(v)); const fade = Math.min(o.length, 600); for (let i = 0; i < o.length; i++) { o[i] = Math.tanh(o[i] / m * drive) / Math.tanh(drive) * peak; if (i > o.length - fade) o[i] *= (o.length - i) / fade; } return o; };
  const plate = (f, n, d, bright = .75) => Array.from({ length: n }, (_, i) => { const r = [1, 1.52, 2.31, 2.76, 3.49, 4.18, 5.4, 6.63, 7.9, 9.38, 11.2, 13.3][i] || i * 1.3; return [f * r * rnd(.985, 1.015), d / (1 + i * .55) * rnd(.7, 1.2), bright ** i * rnd(.5, 1)]; });
  const drum = (f, d) => [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156].map((r, i) => [f * r, d / (1 + i * .8), .8 ** i]);
  function pluck(out, t0, f, d, g) { const N = Math.round(RATE / f), l = Float32Array.from({ length: N }, () => rnd(-1, 1)); for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) l[i] = (l[i] + l[(i + 1) % N]) / 2; const s0 = Math.floor(t0 * RATE), n = Math.floor(d * RATE), loss = Math.pow(.001, 1 / (d * f)); let p = 0; for (let i = 0; i < n && s0 + i < out.length; i++) { const v = l[p], q = (p + 1) % N; l[p] = (v * .52 + l[q] * .48) * loss; out[s0 + i] += v * g; p = q; } }
  /* bronze horn (cornu): harmonics that brighten as the breath builds, with a cracked attack */
  function horn(out, t0, f, d, g) { const s0 = Math.floor(t0 * RATE), n = Math.floor(d * RATE), ph = rnd(6); let drift = 0; for (let i = 0; i < n && s0 + i < out.length; i++) { const u = i / RATE, at = Math.min(1, u / .07), rel = Math.min(1, (n - i) / RATE / .16), amp = at * rel * (.85 + .15 * Math.min(1, u / .5)); drift += (Math.random() - .5) * .0009; drift *= .9995; const x = PI2 * f * (u + .0009 * Math.sin(u * 31) * Math.min(1, u) - .004 * Math.exp(-u * 30)) + ph + drift * 9; let y = 0; for (let h = 1; h < 11; h++) y += Math.sin(x * h) * Math.pow(amp, 1 + h * .34) * (h < 4 ? 1 : .8) / Math.pow(h, .82); out[s0 + i] += y * g * rel; } }
  /* one throat: a buzzing source shaped by two vowel formants */
  function voice(out, t0, d, f, vow, env, g, grit = .2) {
    const s0 = Math.floor(t0 * RATE), n = Math.floor(d * RATE), F = vow.map(([fr, bw, a]) => ({ k: 2 * Math.exp(-Math.PI * bw / RATE) * Math.cos(PI2 * fr / RATE), r: Math.exp(-2 * Math.PI * bw / RATE), a: a * bw / RATE * 8, y1: 0, y2: 0 })); let ph = rnd(1), jit = 0;
    for (let i = 0; i < n && s0 + i < out.length; i++) { const u = i / n; jit = jit * .998 + (Math.random() - .5) * .03; ph += (typeof f === 'function' ? f(u) : f) * (1 + jit * grit) / RATE; if (ph >= 1) ph -= 1; const x = (ph < .6 ? 1 - 3.3 * ph : ph * 2.45 - 2.45) * (1 - grit * .5) + (Math.random() - .5) * grit * 2; let y = 0; for (const q of F) { const v = x * q.a + q.k * q.y1 - q.r * q.y2; q.y2 = q.y1; q.y1 = v; y += v; } out[s0 + i] += y * env(u) * g; }
  }
  const AH = [[720, 110, 1], [1180, 130, .7], [2600, 220, .28], [3500, 300, .12]], OH = [[480, 90, 1], [850, 110, .6], [2450, 220, .15]], EH = [[560, 90, 1], [1750, 160, .6], [2550, 220, .3]];
  function mob(d, n, env, lo, hi, vow, noise) { const o = buf(d); for (let i = 0; i < n; i++) { const t = rnd(d * .35), l = rnd(.5, 1) * (d - t), f = rnd(lo, hi) * (Math.random() < .35 ? 1.7 : 1), b = rnd(.9, 1.15); voice(o, t, l, u => f * (1 + .16 * Math.sin(u * 3 * b)), rnd() < .6 ? vow : OH, u => Math.sin(Math.PI * Math.min(1, u)) ** .7 * env((t + u * l) / d), rnd(.4, 1), .5); } breath(o, 0, d, 950, .8, env, noise); return o; }
  const scale = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392];
  return {
    tap: () => { const o = buf(.12); modal(o, 0, [[410, .02, 1], [980, .014, .6], [2150, .008, .3]]); breath(o, 0, .012, 2600, 1, decay(5), .5); return finish(o, .5); },
    deny: () => { const o = buf(.2); modal(o, 0, [[150, .05, 1], [260, .03, .5]]); breath(o, 0, .05, 500, 1, decay(5), .6, 'l'); return finish(o, .5); },
    swing: () => { const o = buf(.34); breath(o, 0, .32, u => 380 + 1500 * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 2, 1.7, u => Math.sin(Math.PI * u) ** 2.4, 1); breath(o, .05, .22, u => 2000 + 1500 * u, 2.4, u => Math.sin(Math.PI * u) ** 3, .16); return finish(o, .5); },
    heavy: () => { const o = buf(.5); breath(o, 0, .48, u => 180 + 800 * Math.sin(Math.PI * u) ** 2, 1.4, u => Math.sin(Math.PI * u) ** 2.2, 1); return finish(o, .62); },
    flesh: () => { const o = buf(.4); thud(o, 0, 150, 52, .24, 1); breath(o, 0, .07, u => 1700 - 1100 * u, .9, decay(6), 1.2); breath(o, .012, .16, u => 900 - 500 * u, 2.2, hump(.12, 6), .8); for (let i = 0; i < 6; i++) breath(o, .02 + rnd(.09), .02, rnd(700, 2400), 4, hump(.2, 5), .5); return finish(o, .9, 1.8); },
    blunt: () => { const o = buf(.45); thud(o, 0, 120, 40, .32, 1.2); breath(o, 0, .05, 900, .8, decay(5), 1, 'l'); modal(o, .004, [[310, .03, .4], [540, .02, .3]]); for (let i = 0; i < 4; i++) breath(o, .015 + rnd(.05), .009, rnd(1800, 3600), 3, decay(4), .7); return finish(o, .92, 2); },
    clang: () => { const o = buf(1.3), f = rnd(620, 860); breath(o, 0, .02, 5200, .9, decay(5), 1.1, 'h'); modal(o, 0, plate(f, 11, .34, .86), .5); modal(o, .009, plate(f * 1.31, 9, .2, .8), .28); breath(o, .004, .13, u => 6200 - 2500 * u, 5, decay(7), .35); thud(o, 0, 190, 90, .1, .7); return finish(o, .78, 1.5); },
    armour: () => { const o = buf(.7), f = rnd(330, 430); modal(o, 0, plate(f, 10, .1, .84), .7); breath(o, 0, .035, 3000, .8, decay(5), 1); thud(o, 0, 170, 70, .16, 1); for (let i = 0; i < 5; i++) modal(o, .03 + rnd(.1), plate(rnd(1500, 2900), 4, .03, .7), .1); return finish(o, .85, 1.6); },
    shield: () => { const o = buf(.5); modal(o, 0, [[128, .09, 1], [246, .07, .8], [431, .05, .6], [702, .035, .5], [1130, .02, .35]]); breath(o, 0, .03, 1500, .8, decay(5), .9); thud(o, 0, 130, 64, .14, .8); modal(o, .003, plate(910, 6, .07, .7), .12); return finish(o, .85, 1.5); },
    step: () => { const o = buf(.2); thud(o, 0, 85, 50, .07, .5); for (let i = 0; i < 9; i++) breath(o, rnd(.1), .012 + rnd(.03), rnd(900, 3200), 1.3, hump(.3, 5), rnd(.2, .7)); return finish(o, .34); },
    fall: () => { const o = buf(.95); thud(o, 0, 95, 36, .4, 1.3); breath(o, 0, .2, 700, .8, decay(6), .9, 'l'); thud(o, .17, 80, 40, .25, .7); for (let i = 0; i < 6; i++) modal(o, .1 + rnd(.3), plate(rnd(700, 2100), 5, .05, .7), .13); for (let i = 0; i < 16; i++) breath(o, .02 + rnd(.4), .03, rnd(900, 2800), 1.4, hump(.3, 5), .25); return finish(o, .92, 1.6); },
    coin: () => { const o = buf(.95); for (const t of [0, .06, .1, .19, .3]) modal(o, t + rnd(.015), [[3150, .14, 1], [5210, .1, .7], [7420, .06, .5], [9830, .04, .3]].map(([f, d, a]) => [f * rnd(.9, 1.1), d, a]), .5 * (1 - t)); return finish(o, .42); },
    fire: () => { const o = buf(1.1); breath(o, 0, 1.1, u => 260 + 900 * Math.sin(Math.PI * Math.min(1, u * 1.6)), .9, hump(.16, 4), 1); breath(o, 0, 1, 90, 1.2, hump(.1, 4), 1.4, 'l'); for (let i = 0; i < 46; i++) breath(o, rnd(.95), .004 + rnd(.01), rnd(1200, 5200), 2, decay(4), rnd(.2, .8)); return finish(o, .8, 1.4); },
    ice: () => { const o = buf(1.3); for (let i = 0; i < 26; i++) modal(o, rnd(.3) ** 1.4, [[rnd(2300, 7800), .05 + rnd(.12), 1], [rnd(4000, 11000), .04, .6]], rnd(.1, .5)); breath(o, 0, .5, u => 6800 - 3800 * u, 1.2, decay(5), .4); thud(o, 0, 140, 70, .1, .5); return finish(o, .6); },
    bolt: () => { const o = buf(2.6); for (let i = 0; i < 7; i++) breath(o, i * .013 + rnd(.02), .05, rnd(1800, 7200), .7, decay(6), 1.4); breath(o, .03, 2.5, u => 340 * Math.exp(-u * 3) + 60, .8, u => Math.exp(-u * 4.2) * (.6 + .4 * Math.sin(u * 23 + Math.sin(u * 61))), 2.6, 'l'); thud(o, 0, 110, 28, .6, 1.4); return finish(o, .95, 2.2); },
    heal: () => { const o = buf(2.2); [196, 293.7, 392].forEach((f, i) => modal(o, i * .1, [[f, .6, 1], [f * 1.004, .6, .8], [f * 2.71, .32, .4], [f * 5.1, .14, .18]], .5, .05)); return finish(o, .45); },
    drink: () => { const o = buf(.7); for (const t of [0, .19, .37]) { thud(o, t, 210, 330, .07, .5); breath(o, t, .08, u => 500 + 500 * u, 5, hump(.4, 4), .7); } return finish(o, .45); },
    chop: () => { const o = buf(.6); breath(o, 0, .05, u => 3400 - 2200 * u, 1, decay(5), 1.4); thud(o, .008, 170, 46, .22, 1.2); for (let i = 0; i < 4; i++) breath(o, .02 + rnd(.04), .008, rnd(1600, 3400), 3, decay(4), .9); for (let i = 0; i < 18; i++) breath(o, .06 + rnd(.4), .03, rnd(500, 1700), 4, hump(.3, 5), rnd(.15, .5)); return finish(o, .95, 1.9); },
    grunt: () => { const o = buf(.4), f = rnd(92, 128); voice(o, 0, .3, u => f * (1.35 - .5 * u), EH, u => hump(.1, 4.5)(u), 1, .7); return finish(o, .5, 1.4); },
    die: () => { const o = buf(1.3), f = rnd(105, 135); voice(o, 0, 1.15, u => f * (1.7 - .95 * u), AH, u => hump(.08, 2.6)(u), 1, .8); breath(o, .35, .8, 900, 1.2, u => Math.sin(Math.PI * u) * .7, .25); return finish(o, .62, 1.6); },
    cry: () => { const o = buf(2), f = 142; for (const [k, g] of [[1, 1], [1.011, .7], [.5, .5]]) voice(o, 0, 1.55, u => f * k * (1.05 + .85 * Math.min(1, u * 4) - .55 * Math.max(0, u - .6) * 2) * (1 + .03 * Math.sin(u * 95)), AH, u => Math.min(1, u * 14) * Math.min(1, (1 - u) * 3.4), g, .95); breath(o, .02, 1.4, 1500, .9, u => Math.min(1, u * 12) * (1 - u), .5); return finish(o, .95, 3); },
    taunt: () => { const o = buf(.9), f = rnd(120, 150); [0, .17, .33, .49].forEach((t, i) => voice(o, t, .13, u => f * (1.35 - i * .1 - .2 * u), i % 2 ? AH : EH, u => Math.sin(Math.PI * u) ** .8, 1, .55)); return finish(o, .5, 1.3); },
    roar: () => finish(mob(3.2, 34, u => Math.min(1, u * 5) * (1 - u) ** 1.2, 130, 260, AH, .5), .8, 1.5),
    gasp: () => finish(mob(1.6, 22, u => Math.min(1, u * 8) * (1 - u) ** 1.6, 110, 190, OH, .35), .55, 1.2),
    murmur: () => { const d = 5, o = buf(d); for (let i = 0; i < 46; i++) { const l = rnd(.5, 1.4), f = rnd(95, 215), v = [AH, OH, EH][i % 3], t = rnd(d); const q = buf(l); voice(q, 0, l, u => f * (1 + .12 * Math.sin(u * 9 + i)), v, u => Math.sin(Math.PI * u) * (.5 + .5 * Math.sin(u * 21 + i) ** 2), rnd(.3, 1), .4); const s0 = Math.floor(t * RATE); for (let k = 0; k < q.length; k++) o[(s0 + k) % o.length] += q[k]; } const n = buf(d); breath(n, 0, d, 520, .7, () => 1, .3); const w = RATE / 2; for (let i = 0; i < n.length; i++) { const e = Math.min(1, i / w, (n.length - i) / w); o[i] += n[i] * e; } let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= .5 / m; return o; },
    drumLow: () => { const o = buf(1.1); modal(o, 0, drum(62, .26)); thud(o, 0, 105, 54, .28, .8); breath(o, 0, .025, 700, .8, decay(5), .5); return finish(o, .9, 1.5); },
    drumMid: () => { const o = buf(.6); modal(o, 0, drum(118, .13)); breath(o, 0, .018, 1300, .8, decay(5), .5); return finish(o, .62, 1.2); },
    drumRim: () => { const o = buf(.25); modal(o, 0, [[395, .03, 1], [870, .02, .7], [1620, .012, .4]]); breath(o, 0, .012, 3000, .9, decay(5), .4); return finish(o, .4); },
    hornCall: () => { const o = buf(3.2); horn(o, 0, 146.8, .5, 1); horn(o, .5, 146.8, .22, .9); horn(o, .74, 220, 1.9, 1); horn(o, .78, 146.8, 1.9, .6); return finish(o, .6, 1.3); },
    hornWin: () => { const o = buf(4); [[0, 146.8, .34], [.36, 220, .34], [.72, 293.7, .5], [1.24, 261.6, .3], [1.56, 293.7, 1.9]].forEach(([t, f, d]) => { horn(o, t, f, d, 1); horn(o, t + .012, f / 2, d, .7); }); horn(o, 1.57, 220, 1.9, .6); return finish(o, .68, 1.4); },
    hornLose: () => { const o = buf(4); horn(o, 0, 110, 1.1, 1); horn(o, 1.05, 98, 1, 1); horn(o, 2, 73.4, 1.9, 1.2); return finish(o, .6, 1.4); },
    lyre: () => { const o = buf(2.8); [0, 2, 3, 5, 7].forEach((n, i) => pluck(o, i * .115, scale[n], 2, .8)); pluck(o, .02, 73.4, 2.4, .8); return finish(o, .55); },
    drone: () => { const d = 6.4, o = buf(d); for (const [f, g] of [[73.4, 1], [110, .45], [73.7, .7]]) horn(o, 0, f, d, g); for (let i = 0; i < o.length; i++) o[i] *= Math.sin(Math.PI * i / o.length) ** .6; return finish(o, .3); },
    impulse: () => { const o = buf(1.9); for (const [t, g] of [[.013, .6], [.021, .5], [.034, .42], [.052, .34], [.071, .3]]) o[Math.floor(t * RATE)] = g; let lp = 0; for (let i = 600; i < o.length; i++) { const u = i / RATE, k = .18 + .6 * Math.exp(-u * 3.4); lp += k * ((Math.random() * 2 - 1) - lp); o[i] += lp * Math.exp(-u * 4.1) * .34; } return o; },
  };
})();

/* Playback */
const ORDER = ['tap', 'impulse', 'step', 'swing', 'heavy', 'flesh', 'clang', 'armour', 'shield', 'blunt', 'chop', 'grunt', 'hornCall', 'murmur', 'drumLow', 'drumMid', 'drumRim', 'roar', 'taunt', 'cry', 'fall', 'die', 'gasp', 'coin', 'drink', 'hornWin', 'hornLose', 'lyre', 'heal', 'fire', 'ice', 'bolt', 'drone', 'deny'], TAKES = n => ['step', 'swing', 'flesh', 'clang', 'armour', 'blunt', 'grunt', 'shield'].includes(n) ? 3 : 1;
const Sound = { on: true, ctx: null, bufs: {}, queue: [], bed: null, next: 0, beat: 0, heat: 0, fight: false,
  wake() {
    if (!this.on) return; if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { const x = this.ctx = new AudioContext({ sampleRate: RATE }), comp = x.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .18; const master = this.master = x.createGain(); master.gain.value = .9; master.connect(comp).connect(x.destination); this.wet = x.createGain(); this.wet.gain.value = .5; } catch (e) { this.ctx = null; return; }
    this.queue = [...ORDER];
    try { const wk = this.worker = new Worker('sound.js'); wk.onmessage = e => { const [n, list] = e.data; this.store(n, list); }; wk.onerror = () => { this.worker = null; this.local(); }; wk.postMessage(this.queue); this.queue = []; } catch (e) { this.worker = null; this.local(); }
  },
  local() {
    if (!this.queue.length) this.queue = ORDER.filter(n => !this.bufs[n]); const work = () => { const n = this.queue.shift(); if (!n) return; this.make(n); setTimeout(work, 12); }; work();
  },
  make(n) { if (!this.bufs[n]) this.store(n, Array.from({ length: TAKES(n) }, () => Synth[n]())); return this.bufs[n]; }, // three takes of the common hits so none repeats exactly
  store(n, list) {
    const x = this.ctx; if (this.bufs[n]) return; this.bufs[n] = list.map(d => { const b = x.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; });
    if (n === 'impulse') { const c = x.createConvolver(); c.buffer = this.bufs[n][0]; this.wet.connect(c).connect(this.master); }
    if (n === 'murmur' && this.fight) this.setFight(true);
  },
  play(n, { v = 1, r = 1, pan = 0, wet = .3, at = 0, loop = false } = {}) {
    if (!this.on || !this.ctx) return null; const x = this.ctx, bs = this.bufs[n]; if (!bs) return null; const s = x.createBufferSource(), g = x.createGain(); s.buffer = bs[Math.floor(Math.random() * bs.length)]; s.playbackRate.value = r * (loop ? 1 : .96 + Math.random() * .08); s.loop = loop; g.gain.value = v; s.connect(g); let out = g; if (x.createStereoPanner) { out = x.createStereoPanner(); out.pan.value = pan; g.connect(out); } out.connect(this.master); const w = x.createGain(); w.gain.value = wet; out.connect(w).connect(this.wet); s.start(at || x.currentTime); return { s, g };
  },
  setFight(on) { this.fight = on; if (!this.ctx) return; if (this.bed) { this.bed.g.gain.linearRampToValueAtTime(.0001, this.ctx.currentTime + .8); this.bed.s.stop(this.ctx.currentTime + 1); this.bed = null; } if (on && this.on) this.bed = this.play('murmur', { v: .22, loop: true, wet: .5 }); this.next = 0; this.beat = 0; },
  /* Frame drums under the fight. heat 0..1 adds strokes as the fight gets desperate. */
  tick(heat, favour) {
    if (!this.ctx || !this.on || !this.fight || document.hidden) return; const x = this.ctx; if (this.bed) this.bed.g.gain.setTargetAtTime(.14 + favour * .3, x.currentTime, .6); if (this.next < x.currentTime) this.next = x.currentTime + .06; if (this.next > x.currentTime + .25) return;
    const i = this.beat++ % 16, q = .235 - heat * .045, h = heat; if ([0, 6, 10].includes(i)) this.play('drumLow', { v: i ? .3 : .44, at: this.next, wet: .4 }); if ([4, 12].includes(i) || (h > .35 && i === 14)) this.play('drumMid', { v: .26, at: this.next, wet: .4 }); if (h > .25 && [3, 7, 11, 15].includes(i)) this.play('drumRim', { v: .12, at: this.next }); if (h > .6 && [2, 8, 9].includes(i)) this.play('drumMid', { v: .17, r: .8, at: this.next }); if (this.beat % 64 === 1) this.play('drone', { v: .22, at: this.next, wet: .7 }); this.next += q;
  },
};
if (typeof window === 'undefined' && typeof importScripts === 'function') onmessage = e => { for (const n of e.data) { const list = Array.from({ length: TAKES(n) }, () => Synth[n]()); postMessage([n, list], list.map(d => d.buffer)); } };
if (typeof module !== 'undefined') module.exports = { Synth, RATE };
