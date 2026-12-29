/* MK GAMES drawing layer. Classic look, "Candy bricks": chunky blocks on deep blue. Arcade look: hands over to arcade.js.
   Load in <head> after mk-settings.js. The look is picked once, as the page loads.
   - Touching blocks of one colour join into a single shape, with a faint line where the blocks meet.
   - The snake is one continuous body: square turns, no lines, colours that flow into each other.
   Only drawing and colour live here. Rules, scores and saves are the plain edition's own. */
const LOOK = (() => {
const colors={ I:'#4fd1ff', J:'#6d8bff', L:'#ff9a3d', O:'#ffc83d', S:'#63e08a', T:'#c98bff', Z:'#ff5d73', G:'#8b95d8' };
const bg=['#2b3a8c','#33378c','#28468a','#3a348a','#27418f','#34308a'];
const board='#1d2766', HOLE='#27337a', EDGE='#151d55', INK='#141b4d', FONT='Gabarito', root=document.documentElement;
const arcadeOn=!!(window.MK&&MK.arcade);
if(arcadeOn){ const l=document.getElementById('meltCss'); if(l) l.disabled=true; }
else for(const k of 'IJLOSTZ') root.style.setProperty('--c-'+k.toLowerCase(),colors[k]);
if(!arcadeOn) root.style.setProperty('--base',bg[0]);
root.dataset.game=(location.pathname.match(/prism-(\w+)/)||[,'home'])[1];

/* saved games can hold the plain edition's neon colours; show them in this palette */
const KEY={'#1fd4f2':'I','#3b6cff':'J','#ff8a1f':'L','#ffd21f':'O','#2ee07a':'S','#d946ef':'T','#ff3b5c':'Z'};
const tint=c=>KEY[c]?colors[KEY[c]]:c;

const rgbCache=new Map();
function rgb(c){ let v=rgbCache.get(c); if(!v){ const n=parseInt(tint(c).slice(1),16); v=[n>>16,(n>>8)&255,n&255]; rgbCache.set(c,v); } return v; }
const mixCss=(a,b,k)=>`rgb(${Math.round(a[0]+(b[0]-a[0])*k)},${Math.round(a[1]+(b[1]-a[1])*k)},${Math.round(a[2]+(b[2]-a[2])*k)})`;
function rr(g,x,y,w,h,r){ if(g.roundRect) g.roundRect(x,y,w,h,r); else g.rect(x,y,w,h); }

/* ---------- blocks: candy bricks, a bright face over a darker bottom edge ---------- */
let later=null;
const shadeCache=new Map();
function shade(c){ let v=shadeCache.get(c); if(!v){ v=mixCss(rgb(c),[0,0,0],.3); shadeCache.set(c,v); } return v; }
function gem(g,x,y,s,c){ const q=s*.4, i=s*.17, m=s/2; g.fillStyle='#fff'; g.beginPath(); rr(g,x+m-q/2,y+m-q/2-s*.06,q,q,s*.09); g.fill(); g.fillStyle=c; g.beginPath(); rr(g,x+m-i/2,y+m-i/2-s*.06,i,i,s*.04); g.fill(); }
function brick(g,c,x,y,w,h){
  const u=Math.min(w,h), r=u*.2, lip=u*.15;
  g.fillStyle=shade(c); g.beginPath(); rr(g,x,y,w,h,r); g.fill();
  g.fillStyle=c; g.beginPath(); rr(g,x,y,w,h-lip,r); g.fill();
  g.fillStyle='rgba(255,255,255,.5)'; g.beginPath(); rr(g,x+w*.18,y+h*.11,w*.46,h*.11,h*.05); g.fill();
}
function single(g,c,x,y,size,alpha,sx,sy,opt){
  if(!(size>0)||alpha<=0||sx<=0||sy<=0) return; const w=size*.94*sx, h=size*.94*sy;
  g.globalAlpha=alpha; brick(g,c,x+(size-w)/2,y+(size-h)/2,w,h);
  if(opt==='gem') gem(g,x+size*(1-sx)/2,y+size*(1-sy)/2,size*Math.min(sx,sy),c); g.globalAlpha=1;
}
// between begin and end, work queued with after() waits until every block is down
function begin(){ later=[]; }
function after(fn){ later?later.push(fn):fn(); }
function cell(g,color,x,y,size,alpha=1,sx=1,sy=sx,opt=''){ single(g,tint(color),x,y,size,alpha,sx,sy,opt); }
function end(g){ if(!later) return; const run=later; later=null; run.forEach(f=>f()); }
function flush(g){ end(g); begin(); }

/* ---------- boards ---------- */
function empty(g,x,y,size){ const a=size*.04; g.fillStyle=HOLE; g.beginPath(); rr(g,x+a,y+a,size-2*a,size-2*a,size*.14); g.fill(); }
function field(g,x,y,cols,rows,s){ for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) empty(g,x+i*s,y+j*s,s); }
function slot(g,x,y,size){ g.fillStyle=HOLE; g.beginPath(); rr(g,x,y,size,size,size*.15); g.fill(); }
function drawBoard(g,x,y,w,h,hot){ g.fillStyle=EDGE; g.beginPath(); rr(g,x,y+5,w,h,12); g.fill();
  g.fillStyle=boardFill; g.beginPath(); rr(g,x,y,w,h,12); g.fill();
  if(hot>0){ g.globalAlpha=hot; g.strokeStyle=colors.I; g.lineWidth=3; g.stroke(); g.globalAlpha=1; } }

/* ---------- number tiles ---------- */
const TILES={ 2:['#e8ebff',INK], 4:[colors.I,INK], 8:[colors.S,INK], 16:[colors.O,INK], 32:[colors.L,INK], 64:[colors.Z,INK], 128:[colors.T,INK], 256:[colors.J,INK], 512:['#ff8fd0',INK], 1024:['#7ff0d8',INK], 2048:['#fff3b0',INK] };
const tileCol=v=>TILES[v]||TILES[2048];
function tile(g,v,x,y,size,sx=1,sy=1,alpha=1){
  const [b,f]=tileCol(v), w=size*sx, h=size*sy, n=String(v).length, fs=size*(n<=2?.48:n===3?.38:n===4?.3:.24)*Math.min(sx,sy);
  if(w<=0||h<=0) return;
  g.globalAlpha=alpha; brick(g,b,x+(size-w)/2,y+(size-h)/2,w,h);
  g.fillStyle=f; g.font=`900 ${fs}px ${FONT}, system-ui, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(v),x+size/2,y+size/2-size*.05); g.globalAlpha=1;
}

/* ---------- the snake ----------
   P: cell positions from head to tail (the ends may lie between cells). cols: one colour per cell of length.
   Colour and width depend on the distance from the head, so they travel with the body instead of jumping cell to cell. */
function snake(g,P,cols,s,ox,oy,o={}){
  body(g,P,cols,s,ox,oy+s*.14,{...o,shade:.32});
  body(g,P,cols,s,ox,oy,o);
}
function body(g,P,cols,s,ox,oy,o){
  const D=[0]; for(let i=1;i<P.length;i++){ const d=Math.abs(P[i][0]-P[i-1][0])+Math.abs(P[i][1]-P[i-1][1]); D.push(D[i-1]+(d>1.01?1:d)); }
  const L=D[D.length-1], size=o.size===undefined?1:o.size, fade=o.fade||0, dark=[32,31,35], warn=o.warn||0;   // warn: 0 to 1, how far the body flashes to white
  if(size<=0) return;
  const pick=i=>rgb(cols[Math.max(0,Math.min(cols.length-1,i))]);
  const colAt=d=>{ const x=d+.5, i=Math.floor(x), f=x-i, Z=.4;     // hold the colour in mid-cell, blend around the border
    let a=pick(i), b=a, k=0; if(f>1-Z){ b=pick(i+1); k=(f-1+Z)/(2*Z); } else if(f<Z){ a=pick(i-1); b=pick(i); k=(f+Z)/(2*Z); }
    k=k*k*(3-2*k); const m=[0,1,2].map(q=>(a[q]+(b[q]-a[q])*k)*(1-(o.shade||0))); return mixCss(m.map((v,q)=>v+(dark[q]-v)*fade),[255,255,255],warn); };
  const wide=d=>s*.88*size*(1+(o.bulge?o.bulge(d):0));
  const X=p=>ox+(p[0]+.5)*s, Y=p=>oy+(p[1]+.5)*s, n=P.length, E=.6;   // E: hidden overlap, so no gap shows between parts
  const ramp=(gr,d0,d1,lo,hi)=>{ const m=Math.max(2,Math.ceil(Math.abs(d1-d0)*8)); for(let i=0;i<=m;i++) gr.addColorStop(lo+(hi-lo)*i/m,colAt(d0+(d1-d0)*i/m)); return gr; };
  // chains of points in pixels; a trip through a wall ends one chain at the wall and starts the next on the far side
  const chains=[[]]; let ch=chains[0]; const put=(x,y,d)=>ch.push({x,y,d});
  P.forEach((p,i)=>{ const a=P[i-1]; if(a){ const dx=p[0]-a[0], dy=p[1]-a[1];
      if(Math.abs(dx)+Math.abs(dy)>1.01){ const vx=Math.abs(dx)>1?-Math.sign(dx)*s*.6:0, vy=Math.abs(dy)>1?-Math.sign(dy)*s*.6:0, m=(D[i-1]+D[i])/2; put(X(a)+vx,Y(a)+vy,m); chains.push(ch=[]); put(X(p)-vx,Y(p)-vy,m); } }
    put(X(p),Y(p),D[i]); });
  // tail end: full width, small corners like the turns
  { const w=wide(L); g.fillStyle=colAt(L); g.beginPath(); rr(g,X(P[n-1])-w/2,Y(P[n-1])-w/2,w,w,w*.21); g.fill(); }
  const way=(a,b)=>{ const x=b.x-a.x, y=b.y-a.y; return Math.abs(x)>Math.abs(y)?[Math.sign(x),0]:[0,Math.sign(y)]; };
  for(const c of chains){ const q=c.filter((p,i)=>!i||Math.hypot(p.x-c[i-1].x,p.y-c[i-1].y)>.05); if(q.length<2) continue;
    const knots=[{...q[0],h:0}];
    for(let i=1;i<q.length-1;i++){ const p=q[i], u=way(p,q[i-1]), v=way(p,q[i+1]); if(u[0]*v[0]+u[1]*v[1]) continue;
      // a square turn: straight sides, one small outer radius, colour sweeping round the inner corner
      const h=Math.min(s*.5,wide(p.d)/2), k=h/s, a=wide(p.d-k)/2, b=wide(p.d+k)/2, r=Math.min(a,b)*.42, at=(i,j)=>[p.x+u[0]*i+v[0]*j,p.y+u[1]*i+v[1]*j];
      if(g.createConicGradient){ const A=Math.atan2(-v[1],-v[0]), B=Math.atan2(-u[1],-u[0]), cw=Math.sin(B-A)>0, [cx,cy]=at(h,h);
        g.fillStyle=ramp(g.createConicGradient((cw?A:B)-Math.PI/4,cx,cy),cw?p.d-k:p.d+k,cw?p.d+k:p.d-k,.125,.375); } else g.fillStyle=colAt(p.d);
      g.beginPath(); g.moveTo(...at(h+E,a)); g.lineTo(...at(h+E,-a)); g.arcTo(...at(-b,-a),...at(-b,h),r); g.lineTo(...at(-b,h+E)); g.lineTo(...at(b,h+E)); g.lineTo(...at(b,a)); g.closePath(); g.fill();
      knots.push({...p,h}); }
    knots.push({...q[q.length-1],h:0});
    // each straight stretch between turns is one shape
    for(let i=0;i<knots.length-1;i++){ const a=knots[i], b=knots[i+1], len=Math.hypot(b.x-a.x,b.y-a.y), t=len-a.h-b.h; if(t<=0) continue;
      const [ux,uy]=way(a,b), x0=a.x+ux*a.h, y0=a.y+uy*a.h, d0=a.d+a.h/s, d1=b.d-b.h/s, m=Math.max(1,Math.ceil(t/s*6)), side=[];
      g.fillStyle=ramp(g.createLinearGradient(x0,y0,x0+ux*t,y0+uy*t),d0,d1,0,1);
      for(let j=0;j<=m;j++) side.push([t*j/m+(j===0?-E:j===m?E:0),wide(d0+(d1-d0)*j/m)/2]);
      g.beginPath(); for(const [l,w] of side) g.lineTo(x0+ux*l-uy*w,y0+uy*l+ux*w); for(const [l,w] of side.reverse()) g.lineTo(x0+ux*l+uy*w,y0+uy*l-ux*w); g.closePath(); g.fill(); } }
  // head
  const dir=o.dir||[Math.sign(P[0][0]-P[1][0]),Math.sign(P[0][1]-P[1][1])], h=s*size*(1+(o.bulge?o.bulge(0)*.6:0)), k=o.squash||0;
  g.save(); g.translate(X(P[0]),Y(P[0])); g.rotate(Math.atan2(dir[1],dir[0])); g.scale(1+k,1-k*.6);
  g.fillStyle=colAt(0); g.beginPath(); rr(g,-h/2,-h/2,h,h,h*.22); g.fill();
  for(const m of [-1,1]){ g.fillStyle='#fff'; g.beginPath(); rr(g,-h*.03,m*h*.235-h*.155,h*.34,h*.31,h*.09); g.fill(); g.fillStyle=INK; g.beginPath(); rr(g,h*.12,m*h*.235-h*.09,h*.18,h*.18,h*.05); g.fill(); }
  g.restore();
}
// the game's own state to a gliding body: only the two ends move between cells, so corners never get cut
function snakePath(S,prev,f){
  const near=(a,b)=>a&&b&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1, n=S.length, P=S.map(c=>[c.x,c.y]);
  if(prev&&near(prev[0],S[0])) P[0]=[prev[0].x+(S[0].x-prev[0].x)*f,prev[0].y+(S[0].y-prev[0].y)*f];
  const t=prev&&prev[n-1], e=S[n-1]; if(t&&f<1&&near(t,e)) P.push([t.x+(e.x-t.x)*f,t.y+(e.y-t.y)*f]);
  return P;
}

function bit(g,s){ g.beginPath(); rr(g,-s/2,-s/2,s,s,s*.2); g.fill(); }
function ring(g,R){ g.beginPath(); rr(g,-R,-R*.6,R*2,R*1.2,R*.15); g.stroke(); }
function fontsReady(cb){ if(document.fonts) document.fonts.load(`900 40px ${FONT}`,'0123456789').catch(()=>{}).then(()=>cb&&cb()); }

/* ---------- Arcade: the same calls, drawn as LEDs by arcade.js ---------- */
const neon={ I:'#1fd4f2', J:'#3b6cff', L:'#ff8a1f', O:'#ffd21f', S:'#2ee07a', T:'#d946ef', Z:'#ff3b5c', G:'#2c2c36' };
const BACK={}; for(const k in colors) BACK[colors[k]]=neon[k];
const NTILE={ 2:['#2b3150','#f4f4f6'], 4:['#3a4270','#f4f4f6'], 8:['#1fd4f2','#06121a'], 16:['#3b6cff','#f4f4f6'], 32:['#2ee07a','#06140c'], 64:['#ffd21f','#1a1400'], 128:['#ff8a1f','#1a0b00'], 256:['#ff3b5c','#f4f4f6'], 512:['#d946ef','#f4f4f6'], 1024:['#8b5cf6','#f4f4f6'], 2048:['#f6f7ff','#0e1230'] };
const none=()=>{};
if(arcadeOn) return { colors:neon, list:[...'IJLOSTZ'].map(k=>neon[k]), bg:['#11142a','#1e1131','#0d2229','#2a1222','#10251b','#271a0d','#0f1b35','#24102c'],
  board:'#05060c', dark:.5, emptyColor:'#10121c', num:'#3a3e52', glow:'', clear:'255,255,255', font:'Silkscreen', tint:c=>BACK[c]||c,
  cell(g,c,x,y,s,a=1,sx=1,sy=sx,opt=''){ arcadeCell(g,c,x,y,s,a,sx,sy); if(opt==='gem') arcadeGem(g,x,y,s,a*Math.min(sx,sy)); },
  begin:none, end:none, flush:none, after:fn=>fn(), empty:(g,x,y,s)=>arcadeEmpty(g,x,y,s), slot:(g,x,y,s)=>arcadeEmpty(g,x,y,s),
  field:(g,x,y,cols,rows,s)=>arcadeField(g,x,y,cols*s,rows*s,s),
  drawBoard(g,x,y,w,h,hot){ g.fillStyle=boardFill; g.fillRect(x,y,w,h); arcadeFrame(g,x,y,w,h,hot?neon.I:ARC_TINT,hot||1); },
  tileCol:v=>NTILE[v]||NTILE[2048],
  bit:(g,s)=>g.fillRect(-s/2,-s/2,s,s), ring:(g,R)=>g.strokeRect(-R,-R*.55,R*2,R*1.1),
  fontsReady(cb){ if(document.fonts) document.fonts.ready.then(cb); } };

return { colors, tint, dark:.78, field, list:[...'IJLOSTZ'].map(k=>colors[k]), bg, board, emptyColor:HOLE, num:'#8b95d8', glow:'#5563c8', clear:'255,255,255', font:FONT,
  cell, begin, end, flush, after, empty, slot, drawBoard, tile, tileCol, snake, snakePath, bit, ring, fontsReady };
})();

/* ---------- in-game feedback, both looks ---------- */
const FEEL = (() => {
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // points that rise from where they were earned (x, y in window pixels)
  function rise(x,y,text,color){
    if(still||!document.body.animate) return;
    const el=document.createElement('span'); el.className='rise'; el.textContent=text;
    el.style.cssText='position:fixed;z-index:8;pointer-events:none;white-space:nowrap;font:900 26px/1 var(--f-display);text-shadow:0 3px 0 #000';
    el.style.left=x+'px'; el.style.top=y+'px'; el.style.color=color; document.body.appendChild(el);
    el.animate([{opacity:0,transform:'translate(-50%,-30%) scale(.6)'},{opacity:1,transform:'translate(-50%,-70%) scale(1.15)',offset:.2},{opacity:1,transform:'translate(-50%,-110%) scale(1)',offset:.7},{opacity:0,transform:'translate(-50%,-170%)'}],{duration:850,easing:'ease-out'}).onfinish=()=>el.remove();
  }
  // true once, at the moment a run passes the old best
  const beat=(before,now,best)=>best>0&&before<=best&&now>best;
  // the score jumps a little whenever it goes up
  document.addEventListener('DOMContentLoaded',()=>{
    const el=document.getElementById('score'); if(!el||still||!el.animate) return;
    if(getComputedStyle(el).display==='inline') el.style.display='inline-block';
    let last=0, anim=null;
    new MutationObserver(()=>{ const n=+el.textContent.replace(/\D/g,''); const up=n>last; last=n;
      if(up&&!(anim&&anim.playState==='running')) anim=el.animate([{transform:'scale(1)'},{transform:'scale(1.22)'},{transform:'scale(1)'}],{duration:240,easing:'ease-out'}); }).observe(el,{childList:true,characterData:true,subtree:true});
  });
  return { rise, beat };
})();
