/* Dust & Daggers: the pixel stage. Scenes are painted small, forced onto one fixed palette, and scaled up whole. */
const PX = 2; // CSS pixels per art pixel; type and icons are cut to the same grid
const PALETTE = ('0b0809 15100f 211816 30221d 443027 5c4233 78583f 98744f b9946a d6b98a eedcb4 fbf3dc ' + // earth to lime
  '2b1712 452419 623522 824a2f a3643f c08256 d9a277 edc49e ' + // skin
  '2a0a0a 4a0f0d 6f1912 942a1b b8402a d8653c ' + // madder
  '4a3212 75511a a3752a cf9d3c edc766 fae7a4 ' + // ochre and gold
  '14181d 242b33 39434d 55626d 788791 a3b1b7 cfd9d9 ' + // iron and steel
  '10202c 193a52 27597c 4584a6 8cbccb ' + // egyptian blue
  '141d17 26352a 3f5238 66784a 98a566 183230 2f5c54 5f9484 a5d2bd 2c1626 4c2440 744060 4a3270 7a55a3 a888c8 cbb6dd 8e4a72 c06f9e e0a3c4 ff8a3a ffc45e').split(' ').map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)]);
const LUT = (() => { const t = new Uint32Array(32768); for (let i = 0; i < 32768; i++) { const r = (i >> 10) * 8 + 4, g = (i >> 5 & 31) * 8 + 4, b = (i & 31) * 8 + 4; let m = 1e9, k = 0; PALETTE.forEach((p, j) => { const dr = p[0] - r, dg = p[1] - g, db = p[2] - b, rm = (p[0] + r) / 512, d = (2 + rm) * dr * dr + 4 * dg * dg + (3 - rm) * db * db; if (d < m) { m = d; k = j; } }); const p = PALETTE[k]; t[i] = (255 << 24 | p[2] << 16 | p[1] << 8 | p[0]) >>> 0; } return t; })();
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], INKPX = (255 << 24 | 9 << 16 | 8 << 8 | 11) >>> 0;
/* opaque picture to palette; dither gives the backdrops their woven skies */
function crush(c, w, h, dither = 0) {
  const im = c.getImageData(0, 0, w, h), d = im.data, u = new Uint32Array(d.buffer);
  for (let y = 0, i = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, i++, j += 4) { const o = dither ? (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) * dither : 0, q = v => { v += o; return v < 0 ? 0 : v > 255 ? 31 : v >> 3; }; u[i] = LUT[q(d[j]) << 10 | q(d[j + 1]) << 5 | q(d[j + 2])]; }
  c.putImageData(im, 0, 0);
}
/* every palette colour knows the colour one step into the light and one step into the shade */
const TONE = (() => { const m = new Map(); for (const p of PALETTE) { const f = (k, a) => { const q = v => Math.max(0, Math.min(255, v * k + a)) >> 3; return LUT[q(p[0]) << 10 | q(p[1]) << 5 | q(p[2])]; }; m.set((255 << 24 | p[2] << 16 | p[1] << 8 | p[0]) >>> 0, [f(1.2, 16), f(.68, -4)]); } return m; })();
/* cut-out sprite: hard edge, palette colours, one dark pixel all the way round, and the sun on its upper left */
function cutout(c, w, h, edge = 1, sun = 1) {
  const im = c.getImageData(0, 0, w, h), d = im.data, u = new Uint32Array(d.buffer), n = w * h, on = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) if (d[j + 3] > 118) { on[i] = 1; u[i] = LUT[d[j] >> 3 << 10 | d[j + 1] >> 3 << 5 | d[j + 2] >> 3]; } else u[i] = 0;
  if (sun) for (let i = w; i < n - w; i++) if (on[i]) { const lit = !on[i - w] || !on[i - 1], dark = !on[i + w] || !on[i + 1]; if (lit !== dark) { const q = TONE.get(u[i]); if (q) u[i] = q[lit ? 0 : 1]; } }
  if (edge) for (let i = w; i < n - w; i++) if (!on[i] && (on[i - 1] || on[i + 1] || on[i - w] || on[i + w])) u[i] = INKPX;
  c.putImageData(im, 0, 0);
}
/* button signs, rasterised once to a small grid and written back as square cells */
const icCache = {};
function pixIcon(n, g = 16) {
  const id = n + g; if (icCache[id]) return icCache[id];
  const k = document.createElement('canvas'), M = 4; k.width = k.height = g * M; const c = k.getContext('2d', { willReadFrequently: true }), box = document.createElement('div'); c.scale(g * M / 48, g * M / 48); box.innerHTML = `<svg>${ICON[n]}</svg>`;
  for (const e of box.querySelectorAll('path,circle,rect')) {
    let p; if (e.tagName === 'path') p = new Path2D(e.getAttribute('d')); else if (e.tagName === 'circle') { p = new Path2D(); p.arc(+e.getAttribute('cx'), +e.getAttribute('cy'), +e.getAttribute('r'), 0, 7); } else { p = new Path2D(); p.roundRect(+e.getAttribute('x'), +e.getAttribute('y'), +e.getAttribute('width'), +e.getAttribute('height'), +e.getAttribute('rx')); }
    if (e.classList.contains('s')) { c.lineWidth = Math.max(4.6, parseFloat(e.style.strokeWidth) || 4); c.lineJoin = 'miter'; c.stroke(p); } else c.fill(p, e.getAttribute('fill-rule') || 'nonzero');
  }
  const d = c.getImageData(0, 0, g * M, g * M).data; let out = '';
  for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) { let a = 0; for (let q = 0; q < M * M; q++) a += d[(((y * M + (q >> 2)) * g * M) + x * M + (q & 3)) * 4 + 3]; if (a > 255 * M * M * .46) { let w = 1; const at = X => { let b = 0; for (let q = 0; q < M * M; q++) b += d[(((y * M + (q >> 2)) * g * M) + X * M + (q & 3)) * 4 + 3]; return b > 255 * M * M * .46; }; while (x + w < g && at(x + w)) w++; out += `M${x} ${y}h${w}v1h-${w}z`; x += w; } }
  return icCache[id] = `<svg class="ic g${g}" viewBox="0 0 ${g} ${g}" shape-rendering="crispEdges" aria-hidden="true"><path d="${out}"/></svg>`;
}
const ic = (n, g) => pixIcon(n, g);
/* worn stone tile for the panels */
function grit() {
  const k = document.createElement('canvas'), S = k.width = k.height = 96, c = k.getContext('2d', { willReadFrequently: true }), R = rng0(77);
  for (let i = 0; i < 210; i++) { c.fillStyle = R() < .62 ? 'rgba(12,6,6,.2)' : 'rgba(255,214,170,.06)'; const x = R() * S | 0, y = R() * S | 0, w = 1 + (R() * 4 | 0); c.fillRect(x, y, w, 1); if (R() < .4) c.fillRect(x + 1, y + 1, Math.max(1, w - 2), 1); }
  return k;
}
