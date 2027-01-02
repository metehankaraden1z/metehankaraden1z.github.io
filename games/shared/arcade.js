/* MK GAMES arcade mode: five styles (candy, neon, ice, wood, gold) on the same shapes and layout.
   A big moment in any game moves to the next style with a dissolve; the style is saved and stays in every game.
   Only drawing changes here. Rules, scores and saves are untouched. */
const ARCADE = (() => {
const ORDER=['candy','neon','ice','wood','gold'], KEY='mk-arcade-style';
// one shade per piece type, in the order I J L O S T Z G; lip is the darker bottom edge
const STYLE={
  candy:{ base:'#2b3a8c', well:'#1d2766', slot:'#27337a', frame:'#151d55', glow:'#9aa8ff', ink:'#141b4d', num:'#8b95d8',
    pal:['#4fd1ff','#6d8bff','#ff9a3d','#ffc83d','#63e08a','#c98bff','#ff5d73','#8b95d8'] },
  neon:{ base:'#030208', well:'#07050f', slot:'#0e0b1e', frame:'#17c6e0', glow:'#17c6e0', ink:'#0a0618', num:'#8b87b8',
    pal:['#17c6e0','#4a74f0','#f28a22','#e8bc18','#7cdc2a','#e62ac0','#ee3a5c','#5a5874'] },
  ice:{ base:'#123b54', well:'#0d3850', slot:'#14465f', frame:'#c6efff', glow:'#dff8ff', ink:'#06304a', num:'#a9d8ea',
    pal:['#9ee4fa','#7fb0f5','#b9dcf2','#d9f8ff','#a9f0dd','#c9c2fa','#f2c6e4','#7fa9bd'] },
  wood:{ base:'#3d2417', well:'#2a170b', slot:'#35200f', frame:'#b67a3e', glow:'#ffd9a0', ink:'#2b1505', num:'#c9a27a',
    pal:['#dfa55f','#8a5a36','#c9793f','#f0cc92','#b99a4e','#a2533a','#b4603c','#6f5c4c'] },
  gold:{ base:'#1f0816', well:'#220a1b', slot:'#2e1225', frame:'#e8b93a', glow:'#fff0a8', ink:'#3d2200', num:'#c9a35a',
    pal:['#e4e8f2','#b9a36a','#e6902c','#ffcf3f','#c9cf62','#f2a889','#e07a5f','#8d8070'] }
};
const on=!!(window.MK&&MK.arcade), root=document.documentElement;
const read=()=>{ try{ const s=localStorage.getItem(KEY); return STYLE[s]?s:'candy'; }catch(e){ return 'candy'; } };
let name=read(), st=STYLE[name];
const sprites=new Map();

const hex=c=>{ const n=parseInt(c.slice(1),16); return [n>>16,(n>>8)&255,n&255]; };
const mix=(c,to,k)=>{ const a=hex(c), b=to?255:0; return '#'+a.map(v=>Math.round(v+(b-v)*k).toString(16).padStart(2,'0')).join(''); };
const seeded=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const canvas=(w,h)=>{ const c=document.createElement('canvas'); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); return c; };
function box(g,x,y,w,h,r){ g.beginPath(); if(g.roundRect) g.roundRect(x,y,w,h,r); else g.rect(x,y,w,h); }
const fill=(g,x,y,w,h,r,c)=>{ g.fillStyle=c; box(g,x,y,w,h,r); g.fill(); };
const poly=(g,p,c)=>{ g.fillStyle=c; g.beginPath(); p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.fill(); };
const linear=(g,x0,y0,x1,y1,stops)=>{ const q=g.createLinearGradient(x0,y0,x1,y1); stops.forEach((c,i)=>q.addColorStop(i/(stops.length-1),c)); return q; };
function bevel(g,x,y,w,h,b,top,left,right,bot){
  poly(g,[[x,y],[x+w,y],[x+w-b,y+b],[x+b,y+b]],top); poly(g,[[x,y],[x+b,y+b],[x+b,y+h-b],[x,y+h]],left);
  poly(g,[[x+w,y],[x+w,y+h],[x+w-b,y+h-b],[x+w-b,y+b]],right); poly(g,[[x,y+h],[x+b,y+h-b],[x+w-b,y+h-b],[x+w,y+h]],bot); }

const PAINT={
  candy(g,c,w,h){ const u=Math.min(w,h), r=u*.2, lip=u*.15;
    fill(g,0,0,w,h,r,mix(c,0,.3)); fill(g,0,0,w,h-lip,r,c); fill(g,w*.18,h*.11,w*.46,h*.11,h*.05,'rgba(255,255,255,.5)'); },
  neon(g,c,w,h){ const u=Math.min(w,h), r=u*.14;
    g.shadowColor=c; g.shadowBlur=u*.1; fill(g,0,0,w,h,r,c); g.shadowBlur=0;
    bevel(g,0,0,w,h,u*.16,'rgba(255,255,255,.45)','rgba(255,255,255,.2)','rgba(0,0,0,.22)','rgba(0,0,0,.45)'); },
  ice(g,c,w,h,rnd){ const u=Math.min(w,h), r=u*.2, lip=u*.13, fh=h-lip;
    fill(g,0,0,w,h,r,mix(c,0,.42)); g.fillStyle=linear(g,0,0,w,fh,[mix(c,1,.85),c,mix(c,0,.22)]); box(g,0,0,w,fh,r); g.fill();
    g.save(); box(g,0,0,w,fh,r); g.clip();
    poly(g,[[0,h*.5],[w*.5,0],[w*.72,0],[0,h*.72]],'rgba(255,255,255,.4)');
    g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=Math.max(1,u*.028); g.beginPath();
    let px=w*(.45+rnd()*.45), py=h*.18; g.moveTo(px,py); for(let i=0;i<3;i++){ px-=w*rnd()*.2; py+=h*.17; g.lineTo(px,py); g.lineTo(px+w*.12,py+h*.03); g.moveTo(px,py); } g.stroke();
    g.fillStyle='rgba(255,255,255,.75)'; for(let i=0;i<12;i++) g.fillRect(rnd()*w,h*.55+rnd()*h*.3,u*.035,u*.035);
    g.restore(); g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=Math.max(1,u*.035); box(g,1,1,w-2,fh-2,r); g.stroke(); },
  wood(g,c,w,h,rnd){ const u=Math.min(w,h), r=u*.12, lip=u*.14, fh=h-lip, d=mix(c,0,.42);
    fill(g,0,0,w,h,r,d); fill(g,0,0,w,fh,r,c);
    g.save(); box(g,0,0,w,fh,r); g.clip(); g.strokeStyle=d; const ph=rnd()*6, cy=fh*(rnd()*1.4-.2);
    for(let k=-5;k<7;k++){ g.globalAlpha=.25+rnd()*.45; g.lineWidth=u*(.012+rnd()*.032); g.beginPath();
      for(let i=0;i<=10;i++){ const t=w*i/10, y=cy+k*fh*.16+Math.sin(i/10*3+ph)*fh*.07; i?g.lineTo(t,y):g.moveTo(t,y); } g.stroke(); }
    if(rnd()<.35) for(let q=3;q;q--){ g.globalAlpha=.5; g.beginPath(); g.ellipse(w*.65,fh*.55,q*u*.055,q*u*.032,0,0,7); g.stroke(); }
    g.restore(); g.globalAlpha=1;
    bevel(g,0,0,w,fh,u*.07,'rgba(255,240,210,.55)','rgba(255,240,210,.22)','rgba(40,15,0,.2)','rgba(40,15,0,.35)'); },
  gold(g,c,w,h,rnd){ const u=Math.min(w,h), r=u*.1, lip=u*.12, fh=h-lip, d=mix(c,0,.45), hi=mix(c,1,.8), b=u*.15;
    fill(g,0,0,w,h,r,d); g.fillStyle=linear(g,0,0,w,fh,[d,c,hi,c,d,c]); box(g,0,0,w,fh,r); g.fill();
    bevel(g,0,0,w,fh,b,'rgba(255,255,255,.6)','rgba(255,255,255,.28)','rgba(70,35,0,.28)','rgba(70,35,0,.45)');
    g.fillStyle=linear(g,0,fh,w,0,[d,c,c,hi]); g.fillRect(b,b,w-2*b,fh-2*b);
    if(rnd()<.34){ g.fillStyle='#fff'; g.beginPath(); for(let i=0;i<8;i++){ const a=i*Math.PI/4, q=u*(i%2?.04:i%4?.13:.2); g.lineTo(w*.74+Math.cos(a)*q,h*.22+Math.sin(a)*q); } g.fill(); } }
};

// a block in the current style, painted once per colour, size and grain variant, then only copied
function brick(g,c,x,y,w,h){
  const m=g.getTransform(), k=Math.hypot(m.a,m.b)||1, W=Math.max(2,Math.round(w*k)), H=Math.max(2,Math.round(h*k));
  const v=(Math.abs(Math.round(x/Math.max(1,w))*7+Math.round(y/Math.max(1,h))*13))%4, id=name+c+'|'+W+'|'+H+'|'+v;
  let s=sprites.get(id);
  if(!s){ const pad=Math.ceil(Math.min(W,H)*.14); s={c:canvas(W+pad*2,H+pad*2),pad};
    const q=s.c.getContext('2d'); q.translate(pad,pad); PAINT[name](q,c,W,H,seeded(1000+v*977+hex(c)[0]*31+hex(c)[1]));
    sprites.set(id,s); if(sprites.size>500) sprites.delete(sprites.keys().next().value); }
  g.drawImage(s.c,x-s.pad/k,y-s.pad/k,s.c.width/k,s.c.height/k);
}
function slot(g,x,y,s,r){ fill(g,x,y,s,s,r,st.slot); }
function drawBoard(g,x,y,w,h,hot){
  if(name==='neon'){ g.save(); g.shadowColor=st.frame; g.shadowBlur=8; g.strokeStyle=st.frame; g.lineWidth=2.5; box(g,x,y,w,h,12); g.stroke(); g.restore(); fill(g,x,y,w,h,12,st.well); return; }
  fill(g,x-3,y-1,w+6,h+8,14,mix(st.frame,0,.45)); fill(g,x-3,y-3,w+6,h+6,14,name==='gold'?linear(g,x,y,x+w,y+h,['#8a5a06','#ffe58a','#a06c0a','#fff0b0','#7a4c04']):st.frame);
  fill(g,x,y,w,h,11,st.well);
  if(hot>0){ g.globalAlpha=hot; g.strokeStyle=st.glow; g.lineWidth=3; box(g,x,y,w,h,11); g.stroke(); g.globalAlpha=1; }
}

// the backdrop of each style, painted at screen size
function texture(){
  const W=Math.max(320,innerWidth), H=Math.max(480,innerHeight), c=canvas(W,H), g=c.getContext('2d'), rnd=seeded(77);
  g.fillStyle=st.base; g.fillRect(0,0,W,H);
  if(name==='neon'){ g.fillStyle=linear(g,0,0,0,H,['#0c0722','#020106']); g.fillRect(0,0,W,H); }
  if(name==='ice'){ g.fillStyle=linear(g,0,0,0,H,['#1d5a7a','#0a2438']); g.fillRect(0,0,W,H);
    for(let i=0;i<W*H/900;i++){ g.fillStyle=`rgba(255,255,255,${rnd()*.28})`; g.beginPath(); g.arc(rnd()*W,rnd()*H,rnd()*1.8,0,7); g.fill(); } }
  if(name==='wood') for(let x=0,p=0;x<W;x+=72,p++){ g.fillStyle=p%2?'#45291a':'#382015'; g.fillRect(x,0,71,H); g.strokeStyle='rgba(20,8,2,.35)';
    for(let k=0;k<7;k++){ g.beginPath(); const bx=x+rnd()*71, f=rnd()*9; for(let y=0;y<=H+12;y+=12) g.lineTo(bx+Math.sin(y/80+f)*5,y); g.stroke(); } }
  if(name==='gold'){ const q=g.createRadialGradient(W/2,H*.42,20,W/2,H*.42,Math.max(W,H)*.75); q.addColorStop(0,'#4a1030'); q.addColorStop(1,'#14030d'); g.fillStyle=q; g.fillRect(0,0,W,H); }
  return c.toDataURL('image/jpeg',.86);
}
function skin(){
  root.dataset.arc=name; root.style.setProperty('--base',st.base);
  let t=document.querySelector('.arctex');
  if(name==='candy'){ root.style.removeProperty('--arctex'); if(t) t.remove(); return; }   // candy keeps the shifting blue backdrop
  root.style.setProperty('--arctex','url('+texture()+')');
  if(!t){ t=document.createElement('div'); t.className='arctex'; t.setAttribute('aria-hidden','true');
    const after=document.getElementById('splashBack')||document.getElementById('bgCv');
    if(after&&after.parentNode) after.parentNode.insertBefore(t,after.nextSibling); else document.body.prepend(t); }
}
function apply(next){ name=next; st=STYLE[name]; sprites.clear(); skin(); dispatchEvent(new Event('arcstyle')); dispatchEvent(new Event('resize')); }

/* the dissolve: the old picture wears away along smooth noise, with a lit edge, showing the new style underneath */
function noise(w,h){
  const out=new Float32Array(w*h), rnd=seeded(1+(Math.random()*2e9|0));
  for(const [cells,wt] of [[5,.6],[13,.3],[29,.1]]){ const gx=cells+2, gy=Math.ceil(cells*h/w)+2, q=new Float32Array(gx*gy).map(rnd);
    for(let y=0;y<h;y++){ const fy=y/w*cells, iy=fy|0, ty=fy-iy, sy=ty*ty*(3-2*ty);
      for(let x=0;x<w;x++){ const fx=x/w*cells, ix=fx|0, tx=fx-ix, sx=tx*tx*(3-2*tx), o=iy*gx+ix, a=q[o]+(q[o+1]-q[o])*sx, b=q[o+gx]+(q[o+gx+1]-q[o+gx])*sx; out[y*w+x]+=wt*(a+(b-a)*sy); } } }
  let mn=9, mx=-9; for(const v of out){ if(v<mn) mn=v; if(v>mx) mx=v; }
  return out.map(v=>(v-mn)/(mx-mn||1));
}
let busy=false;
function next(){
  if(!on||busy) return;
  const to=ORDER[(ORDER.indexOf(name)+1)%ORDER.length];
  try{ localStorage.setItem(KEY,to); }catch(e){}
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(calm||!document.startViewTransition){ apply(to); return; }
  busy=true;
  const W=Math.ceil(innerWidth/5), H=Math.ceil(innerHeight/5), n=noise(W,H);
  const mask=canvas(W,H), mg=mask.getContext('2d'), mi=mg.createImageData(W,H);
  const edge=canvas(W,H), eg=edge.getContext('2d'), ei=eg.createImageData(W,H), glow=hex(STYLE[to].glow);
  edge.className='arcedge'; const css=document.createElement('style'); document.head.appendChild(css);
  const frame=k=>{ const th=(1-(1-k)*(1-k))*1.3-.15, E=.07;
    for(let i=0,p=0;i<n.length;i++,p+=4){ const v=n[i]; mi.data[p+3]=v<=th?0:255;
      const a=v<=th&&v>th-E?255*(1-(th-v)/E):0; ei.data[p]=glow[0]; ei.data[p+1]=glow[1]; ei.data[p+2]=glow[2]; ei.data[p+3]=a; }
    mg.putImageData(mi,0,0); eg.putImageData(ei,0,0);
    css.textContent='::view-transition-old(root){-webkit-mask:url('+mask.toDataURL()+') 0 0/100% 100%;mask:url('+mask.toDataURL()+') 0 0/100% 100%}'; };
  frame(0);
  const vt=document.startViewTransition(()=>{ apply(to); document.body.appendChild(edge); });
  const done=()=>{ busy=false; edge.remove(); css.remove(); };
  vt.ready.then(()=>{ const t0=performance.now();
    // a blank animation keeps the transition alive for as long as the dissolve runs
    root.animate({opacity:[1,1]},{duration:1400,pseudoElement:'::view-transition-old(root)'});
    const step=now=>{ const k=Math.min(1,(now-t0)/1300); frame(k); if(k<1) requestAnimationFrame(step); else vt.skipTransition(); };
    requestAnimationFrame(step); }).catch(()=>{});
  vt.finished.then(done,done);
  setTimeout(()=>vt.skipTransition(),2500);      // never leave the screen covered, even if frames stall
}
if(on){ skin(); addEventListener('pageshow',e=>{ if(e.persisted&&read()!==name) apply(read()); }); }

return { on, next, brick, slot, drawBoard, get style(){ return st; }, get name(){ return name; },
  // the colour a piece type has in this style
  col:i=>st.pal[i] };
})();
