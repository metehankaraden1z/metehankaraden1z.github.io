/* MK GAMES drawing layer. Classic look, "Melt": flat colour on warm graphite. Arcade look: hands over to arcade.js.
   Load in <head> after mk-settings.js. The look is picked once, as the page loads.
   - Touching blocks of one colour join into a single shape, with a faint line where the blocks meet.
   - The snake is one continuous body: square turns, no lines, colours that flow into each other.
   Only drawing and colour live here. Rules, scores and saves are the plain edition's own. */
const LOOK = (() => {
const colors={ I:'#6cc7d9', J:'#5b7cf0', L:'#ff8f4f', O:'#ffcf56', S:'#5ecb8c', T:'#f59ac0', Z:'#f5594e', G:'#77737d' };
const bg=['#29282c','#2d2a26','#262b2a','#2f282a','#272a30','#2d282f'];
const board='#201f23', INK='#1b1a1e', FONT='Gabarito', root=document.documentElement;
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

/* ---------- blocks ---------- */
const FILL=.9, R=.15;                                  // block size inside its cell, corner radius
let batch=null, later=[];
function gem(g,x,y,s,c){ const q=s*.4, i=s*.17, m=s/2; g.fillStyle='#fff'; g.beginPath(); rr(g,x+m-q/2,y+m-q/2,q,q,s*.09); g.fill(); g.fillStyle=c; g.beginPath(); rr(g,x+m-i/2,y+m-i/2,i,i,s*.04); g.fill(); }
function single(g,c,x,y,size,alpha,sx,sy,opt){
  if(!(size>0)||alpha<=0||sx<=0||sy<=0) return; const w=size*FILL*sx, h=size*FILL*sy;
  g.globalAlpha=alpha; g.fillStyle=c; g.beginPath(); rr(g,x+(size-w)/2,y+(size-h)/2,w,h,R*Math.min(w,h)); g.fill();
  if(opt==='gem') gem(g,x+size*(1-sx)/2,y+size*(1-sy)/2,size*Math.min(sx,sy),c); g.globalAlpha=1;
}
// between begin and end, whole blocks are collected; end joins the touching ones and draws them
function begin(){ batch=[]; later=[]; }
function after(fn){ batch?later.push(fn):fn(); }
function cell(g,color,x,y,size,alpha=1,sx=1,sy=sx,opt=''){
  const c=tint(color);
  if(batch&&sx===1&&sy===1){ if(alpha>0) batch.push({c,x,y,size,alpha,gem:opt==='gem'}); } else single(g,c,x,y,size,alpha,sx,sy,opt);
}
function end(g){
  if(!batch) return; const groups=[];
  for(const b of batch){ let hit=null;
    for(const q of groups){ if(q.c!==b.c||q.alpha!==b.alpha||Math.abs(q.s-b.size)>.01) continue; const i=(b.x-q.x)/q.s, j=(b.y-q.y)/q.s, I=Math.round(i), J=Math.round(j); if(Math.abs(i-I)<.02&&Math.abs(j-J)<.02){ hit=[q,I,J]; break; } }
    if(!hit){ const q={c:b.c,alpha:b.alpha,s:b.size,x:b.x,y:b.y,cells:new Map()}; groups.push(q); hit=[q,0,0]; }
    hit[0].cells.set(hit[1]+','+hit[2],[hit[1],hit[2],b.gem]); }
  batch=null;
  for(const q of groups) joined(g,q);
  const run=later; later=[]; run.forEach(f=>f());
}
function flush(g){ end(g); begin(); }
function joined(g,{c,alpha,s,x:x0,y:y0,cells}){
  const has=(i,j)=>cells.has(i+','+j), a=(1-FILL)/2*s, q=FILL*s, r=R*q, e=.5;
  g.globalAlpha=alpha; g.fillStyle=c; g.beginPath();
  for(const [i,j] of cells.values()){ const X=x0+i*s, Y=y0+j*s, u=has(i,j-1), d=has(i,j+1), l=has(i-1,j), t=has(i+1,j);
    rr(g,X+a,Y+a,q,q,[u||l?0:r,u||t?0:r,d||t?0:r,d||l?0:r]);
    if(t) g.rect(X+a+q-e,Y+a,2*a+2*e,q); if(d) g.rect(X+a,Y+a+q-e,q,2*a+2*e);
    if(t&&d&&has(i+1,j+1)) g.rect(X+a+q-e,Y+a+q-e,2*a+2*e,2*a+2*e); }
  g.fill();
  const w=Math.max(1,s*.045); g.globalAlpha=alpha*.2; g.fillStyle='#000'; g.beginPath();
  for(const [i,j] of cells.values()){ const X=x0+i*s, Y=y0+j*s; if(has(i+1,j)) g.rect(X+s-w/2,Y+a,w,q); if(has(i,j+1)) g.rect(X+a,Y+s-w/2,q,w);
    if(has(i+1,j)&&has(i,j+1)&&has(i+1,j+1)){ g.rect(X+s-w/2,Y+a+q,w,2*a); g.rect(X+a+q,Y+s-w/2,2*a,w); } }
  g.fill(); g.globalAlpha=alpha;
  for(const [i,j,m] of cells.values()) if(m) gem(g,x0+i*s,y0+j*s,s,c);
  g.globalAlpha=1;
}

/* ---------- boards ---------- */
function empty(g,x,y,size){ // every second cell is a touch lighter
  if((Math.floor(x/size+.27)+Math.floor(y/size+.27))&1){ g.fillStyle='rgba(255,255,255,.05)'; g.fillRect(x,y,size,size); } }
function field(g,x,y,cols,rows,s){ g.fillStyle='rgba(255,255,255,.05)'; for(let j=0;j<rows;j++) for(let i=(j+1)&1;i<cols;i+=2) g.fillRect(x+i*s,y+j*s,s,s); }
function slot(g,x,y,size){ g.fillStyle='rgba(255,255,255,.055)'; g.beginPath(); rr(g,x,y,size,size,size*.13); g.fill(); }
function drawBoard(g,x,y,w,h,hot){ g.fillStyle=boardFill; g.beginPath(); rr(g,x,y,w,h,12); g.fill();
  if(hot){ g.globalAlpha=hot; g.strokeStyle=colors.I; g.lineWidth=3; g.stroke(); g.globalAlpha=1; } }

/* ---------- number tiles ---------- */
const TILES={ 2:['#47454d','#f6f3ee'], 4:['#625f69','#ffffff'], 8:[colors.I,INK], 16:[colors.J,INK], 32:[colors.S,INK], 64:[colors.O,INK], 128:[colors.L,INK], 256:[colors.Z,INK], 512:[colors.T,INK], 1024:['#b99df2',INK], 2048:['#fff4dc',INK] };
const tileCol=v=>TILES[v]||TILES[2048];
function tile(g,v,x,y,size,sx=1,sy=1,alpha=1){
  const [b,f]=tileCol(v), w=size*sx, h=size*sy, n=String(v).length, fs=size*(n<=2?.48:n===3?.38:n===4?.3:.24)*Math.min(sx,sy);
  if(w<=0||h<=0) return;
  g.globalAlpha=alpha; g.fillStyle=b; g.beginPath(); rr(g,x+(size-w)/2,y+(size-h)/2,w,h,Math.min(w,h)*.13); g.fill();
  g.fillStyle=f; g.font=`900 ${fs}px ${FONT}, system-ui, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(v),x+size/2,y+size/2+fs*.05); g.globalAlpha=1;
}

/* ---------- the snake ----------
   P: cell positions from head to tail (the ends may lie between cells). cols: one colour per cell of length.
   Colour and width depend on the distance from the head, so they travel with the body instead of jumping cell to cell. */
function snake(g,P,cols,s,ox,oy,o={}){
  const D=[0]; for(let i=1;i<P.length;i++){ const d=Math.abs(P[i][0]-P[i-1][0])+Math.abs(P[i][1]-P[i-1][1]); D.push(D[i-1]+(d>1.01?1:d)); }
  const L=D[D.length-1], size=o.size===undefined?1:o.size, fade=o.fade||0, dark=[32,31,35], warn=o.warn||0;   // warn: 0 to 1, how far the body flashes to white
  if(size<=0) return;
  const pick=i=>rgb(cols[Math.max(0,Math.min(cols.length-1,i))]);
  const colAt=d=>{ const x=d+.5, i=Math.floor(x), f=x-i, Z=.4;     // hold the colour in mid-cell, blend around the border
    let a=pick(i), b=a, k=0; if(f>1-Z){ b=pick(i+1); k=(f-1+Z)/(2*Z); } else if(f<Z){ a=pick(i-1); b=pick(i); k=(f+Z)/(2*Z); }
    k=k*k*(3-2*k); const m=[0,1,2].map(q=>a[q]+(b[q]-a[q])*k); return mixCss(m.map((v,q)=>v+(dark[q]-v)*fade),[255,255,255],warn); };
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

return { colors, tint, dark:.78, field, list:[...'IJLOSTZ'].map(k=>colors[k]), bg, board, emptyColor:'#343338', num:'#99959f', glow:'#5a5762', clear:'255,255,255', font:FONT,
  cell, begin, end, flush, after, empty, slot, drawBoard, tile, tileCol, snake, snakePath, bit, ring, fontsReady };
})();
