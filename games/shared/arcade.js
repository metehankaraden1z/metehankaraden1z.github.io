/* MK GAMES arcade skin: LED dot-matrix renderer.
   Every block becomes a grid of glowing LED dots; boards get a dim dot field and a glowing dotted frame.
   Only drawing changes: the games call these instead of filling flat squares. Colours are the games' own.
   Performance: anything with a glow (shadow blur) is drawn once into a cached canvas and then only copied,
   because blurring every frame is what made the arcade skin stutter on phones. */
const ARC_TINT = '#22e3e8';                       // the cabinet's cyan: frames and the dim dot field
const ARC = { sprites:new Map(), fields:new Map(), cache:new Map() };

function arcDots(size){ return Math.max(2, Math.min(5, Math.round(size/7))); }          // LEDs per side of one cell
function arcScale(g){ const m=g.getTransform(); return Math.hypot(m.a,m.b)||1; }         // device pixels per drawing unit
function arcLighten(hex,k){ const n=parseInt(hex.slice(1),16); const r=n>>16, gg=(n>>8)&255, b=n&255;
  return `rgb(${Math.round(r+(255-r)*k)},${Math.round(gg+(255-gg)*k)},${Math.round(b+(255-b)*k)})`; }
// small LRU so resizes and many sizes never pile up memory
function arcCached(key, make){
  let c=ARC.cache.get(key); if(c){ ARC.cache.delete(key); ARC.cache.set(key,c); return c; }
  c=make(); ARC.cache.set(key,c); if(ARC.cache.size>48) ARC.cache.delete(ARC.cache.keys().next().value); return c;
}
function arcCanvas(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); return c; }

// one cell of lit LEDs with a soft glow, cached per colour and pixel size
function arcSprite(color, px){
  const key=color+'|'+px; let s=ARC.sprites.get(key); if(s) return s;
  const pad=Math.ceil(px*.35), c=arcCanvas(px+pad*2,px+pad*2);
  const g=c.getContext('2d'), n=arcDots(px), step=px/n, d=step*.72, o=(step-d)/2;
  g.shadowColor=color; g.shadowBlur=px*.32; g.fillStyle=color;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) g.fillRect(pad+i*step+o, pad+j*step+o, d, d);
  g.shadowBlur=0; g.fillStyle=arcLighten(color,.35);                                       // brighter LED cores
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) g.fillRect(pad+i*step+o+d*.18, pad+j*step+o+d*.18, d*.64, d*.64);
  s={c,pad,px}; ARC.sprites.set(key,s); return s;
}
// a lit cell, scaled about its centre (scale) or squashed (sx, sy)
function arcadeCell(g, color, x, y, size, alpha=1, scale=1, sy){
  if(!(size>0)||alpha<=0) return;
  const k=arcScale(g), sp=arcSprite(color, Math.max(4,Math.round(size*k))), u=1/k;
  const sxv=scale, syv=sy===undefined?scale:sy, w=sp.c.width*u, cx=x+size/2, cy=y+size/2;
  g.globalAlpha=alpha; g.drawImage(sp.c, cx-w*sxv/2, cy-w*syv/2, w*sxv, w*syv); g.globalAlpha=1;
}
// an unlit cell: faint LEDs
function arcadeEmpty(g, x, y, size, tint=ARC_TINT){ arcadeCell(g, tint, x, y, size, .085); }

// four glowing dots in a diamond (gem marker in white, food in its colour) — cached per colour and size
function arcDiamond(color, px, dotK, rK, blurK){
  return arcCached('dia|'+color+'|'+px+'|'+dotK, ()=>{
    const pad=Math.ceil(px*.5), c=arcCanvas(px+pad*2,px+pad*2), g=c.getContext('2d'), cx=pad+px/2, cy=pad+px/2, d=px*dotK, r=px*rK;
    const pts=[[0,-r],[r,0],[0,r],[-r,0]];
    g.shadowColor=color; g.shadowBlur=px*blurK; g.fillStyle=color; pts.forEach(([ox,oy])=>g.fillRect(cx+ox-d/2,cy+oy-d/2,d,d));
    g.shadowBlur=0; g.fillStyle=arcLighten(color,.4); pts.forEach(([ox,oy])=>g.fillRect(cx+ox-d*.3,cy+oy-d*.3,d*.6,d*.6));
    return {c,pad};
  });
}
function arcadeGem(g, x, y, size, alpha=1){
  const k=arcScale(g), px=Math.max(4,Math.round(size*k)), s=arcDiamond('#ffffff',px,.16,.17,.25), u=1/k;
  g.globalAlpha=alpha; g.drawImage(s.c, x-s.pad*u, y-s.pad*u, s.c.width*u, s.c.height*u); g.globalAlpha=1;
}
function arcadeFood(g, cx, cy, size, color, alpha=1){
  const k=arcScale(g), px=Math.max(4,Math.round(size*k)), s=arcDiamond(color,px,.2,.2,.4), u=1/k, w=s.c.width*u;
  g.globalAlpha=alpha; g.drawImage(s.c, cx-w/2, cy-w/2, w, w); g.globalAlpha=1;
}

// the board's dim LED field, brighter toward the bottom like a backlit cabinet — rendered once per size, then copied
function arcadeField(g, x, y, w, h, cs, tint=ARC_TINT){
  const k=arcScale(g), W=Math.round(w*k), H=Math.round(h*k), px=Math.max(3,Math.round(cs*k));
  const c=arcCached('field|'+tint+'|'+W+'|'+H+'|'+px, ()=>{
    const out=arcCanvas(W,H), q=out.getContext('2d');
    const tile=arcCanvas(px,px), t=tile.getContext('2d'), n=arcDots(px), step=px/n, d=step*.62, o=(step-d)/2;
    t.fillStyle=tint; t.globalAlpha=.11; for(let j=0;j<n;j++) for(let i=0;i<n;i++) t.fillRect(i*step+o,j*step+o,d,d);
    q.fillStyle=q.createPattern(tile,'repeat'); q.fillRect(0,0,W,H);
    const gr=q.createLinearGradient(0,0,0,H); gr.addColorStop(0,'rgba(34,227,232,0)'); gr.addColorStop(1,'rgba(34,227,232,.10)');
    q.fillStyle=gr; q.fillRect(0,0,W,H); return out;
  });
  g.drawImage(c, x, y, w, h);
}
// a glowing dotted frame around a board — the blur happens once per size, every frame only copies it
function arcadeFrame(g, x, y, w, h, color=ARC_TINT, alpha=1){
  const k=arcScale(g), pad=12, W=Math.round((w+pad*2)*k), H=Math.round((h+pad*2)*k);
  const c=arcCached('frame|'+color+'|'+W+'|'+H, ()=>{
    const out=arcCanvas(W,H), q=out.getContext('2d'); q.setTransform(k,0,0,k,0,0);
    const step=4, d=2.2, X=pad, Y=pad; q.beginPath();
    for(let i=0;i<=w;i+=step){ q.rect(X+i-d/2,Y-d/2,d,d); q.rect(X+i-d/2,Y+h-d/2,d,d); }
    for(let j=step;j<h;j+=step){ q.rect(X-d/2,Y+j-d/2,d,d); q.rect(X+w-d/2,Y+j-d/2,d,d); }
    q.shadowColor=color; q.shadowBlur=8*k; q.fillStyle=color; q.fill(); return out;
  });
  g.globalAlpha=alpha; g.drawImage(c, x-pad, y-pad, w+pad*2, h+pad*2); g.globalAlpha=1;
}
// screen overlay: one LED mask (with the vignette baked in) over the dissolving background, under the game; only in the arcade skin
function arcMask(){
  let m=document.querySelector('.ledmask');
  if(MK.arcade&&!m){ m=document.createElement('div'); m.className='ledmask'; m.setAttribute('aria-hidden','true');
    const after=document.getElementById('splashBack')||document.getElementById('bgCv');
    if(after&&after.parentNode) after.parentNode.insertBefore(m, after.nextSibling); else document.body.prepend(m); }
  else if(!MK.arcade&&m) m.remove();
}
arcMask();
MK.on(w=>{ if(w==='skin'){ arcMask(); ARC.sprites.clear(); ARC.cache.clear(); } });
