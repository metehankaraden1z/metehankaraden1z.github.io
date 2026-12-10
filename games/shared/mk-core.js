/* MK GAMES shared core: settings, audio + music, vibration, particle splashes, dissolving background, adventure pictures.
   Extracted from Prism Drop so every game sounds, feels and looks the same. Plain script: everything is a global.
   Load at the end of <body>, after the canvases #bgCv, #splashBack and #splashFront exist. */
const $ = id => document.getElementById(id);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let dpr = Math.min(2, window.devicePixelRatio||1), flash = 0, shake = 0, sparks = [], rings = [];
const sb=$("splashBack"), sbx=sb.getContext("2d"), sf=$("splashFront"), sfc=sf.getContext("2d");
const store = {
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:v;}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(k,v);}catch(e){}},
  json(k,d){try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}}
};

let sfxOn = store.get("prism-sfx","1")==="1";

/* ---------- pictures ---------- */
const ART_W = 48, ART_H = 36, GW = 8, GH = 6;     // map grid: 8 x 6 squares, each 6 x 6 art pixels
function seeded(s){ return () => (s=(s*16807)%2147483647)/2147483647; }
function artCanvas(draw,seed){
  const c=document.createElement('canvas'); c.width=ART_W; c.height=ART_H; const g=c.getContext('2d');
  const px=(x,y,col)=>{ g.fillStyle=col; g.fillRect(x,y,1,1); };
  draw(g,px,seeded(seed)); return c;
}
function drawHarbor(g,px,rnd){
  const sky=['#2a1458','#4a1a72','#7a2275','#b72d6b','#e2445c','#ff6b3d','#ff9a3d','#ffc04a'];
  for(let y=0;y<20;y++){ const f=y/20*sky.length, i=Math.floor(f), fr=f-i;
    for(let x=0;x<ART_W;x++){ const dith = fr>.5 && ((x+y)%2===0) && i+1<sky.length; px(x,y,sky[dith?i+1:i]); } }
  for(let y=0;y<20;y++) for(let x=0;x<ART_W;x++){ const d=Math.hypot(x-31,y-19); if(d<6.5) px(x,y,d<5?'#ffe9a0':'#ffd36a'); }
  for(let y=20;y<ART_H;y++) for(let x=0;x<ART_W;x++){
    let col = (y%3===0 && (x+y*3)%7<3) ? '#1d5fa0' : (y>28?'#082a52':'#0b3a6b');
    const w = 6-(y-20)*.25 + Math.sin(y*1.7)*1.2;
    if(Math.abs(x-31)<w && (y%2===0 || Math.abs(x-31)<w*.5)) col = Math.abs(x-31)<w*.45 ? '#ffe9a0' : '#ff9a3d';
    px(x,y,col); }
  for(let x=0;x<ART_W;x++) px(x,20,'#ff9a3d');
  for(let x=14;x<=30;x++) px(x,28,'#160a26');
  for(let x=15;x<=29;x++) px(x,29,'#160a26');
  for(let x=17;x<=27;x++) px(x,30,'#160a26');
  for(let y=6;y<28;y++) px(22,y,'#160a26');
  for(let y=7;y<27;y++) for(let x=23;x<23+Math.floor((y-7)*.45)+1;x++) px(x,y,'#f4f4f6');
  for(let y=10;y<27;y++) for(let x=21-Math.floor((y-10)*.35);x<22;x++) px(x,y,'#ffd2c0');
  [[6,5],[9,4],[40,4],[43,6]].forEach(([x,y])=>{ px(x,y,'#1a0f2e'); px(x-1,y-1,'#1a0f2e'); px(x+1,y-1,'#1a0f2e'); });
}
function drawCity(g,px,rnd){
  const sky=['#05051a','#0a0a26','#120f38','#1c1450','#2b1a66','#3f1f78'];
  for(let y=0;y<ART_H;y++){ const i=Math.min(sky.length-1,Math.floor(y/ART_H*sky.length*1.2)); for(let x=0;x<ART_W;x++) px(x,y,sky[i]); }
  for(let i=0;i<60;i++) px(rnd()*ART_W|0,rnd()*18|0,rnd()<.3?'#ffd21f':'#c9c9ff');
  for(let y=0;y<14;y++) for(let x=16;x<32;x++){ const d=Math.hypot(x-24,y-6); if(d<5) px(x,y,(Math.hypot(x-22,y-5)<1.5||Math.hypot(x-26,y-8)<1)?'#d9d2a8':'#f4efce'); }
  let x=0; const lit=['#ffd21f','#ffd21f','#1fd4f2','#ff3b5c','#ff8a1f','#d946ef'];
  while(x<ART_W){ const w=4+(rnd()*5|0), h=10+(rnd()*20|0), top=ART_H-h, body=rnd()<.5?'#121228':'#191936';
    for(let yy=top;yy<ART_H;yy++) for(let xx=x;xx<Math.min(ART_W,x+w);xx++){
      let c=body; if(xx>x&&xx<x+w-1&&yy>top&&(yy-top)%2===1&&(xx-x)%2===1&&rnd()<.55) c=lit[rnd()*lit.length|0]; px(xx,yy,c); }
    if(rnd()<.35){ for(let yy=top-3;yy<top;yy++) px(x+(w>>1),yy,'#191936'); px(x+(w>>1),top-4,'#ff3b5c'); }
    x+=w+(rnd()<.3?1:0); }
}
function drawLake(g,px,rnd){
  const sky=['#3aa0f0','#56b4f5','#74c6fa','#94d6fc','#b6e4fd'];
  for(let y=0;y<24;y++){ const i=Math.min(4,Math.floor(y/24*5)); for(let x=0;x<ART_W;x++) px(x,y,sky[i]); }
  [[6,4,9],[38,3,10]].forEach(([cx,cy,w])=>{ for(let y=cy;y<cy+3;y++) for(let x=cx-(y===cy?w*.3:w*.5);x<cx+(y===cy?w*.3:w*.5);x++) px(x|0,y,'#ffffff'); });
  const peak=(x)=>Math.min(24, Math.min(4+Math.abs(x-24)*1.05, 12+Math.abs(x-10)*.9, 12+Math.abs(x-39)*.8));
  for(let x=0;x<ART_W;x++){ const top=Math.floor(peak(x)); for(let y=top;y<24;y++){ let c = (x<24?'#5b6b8c':'#6f7ea3'); if((x+y)%5===0) c='#4c5a79'; if(y<top+3&&top<15) c='#f4f6ff'; px(x,y,c); } }
  for(let i=0;i<14;i++){ const tx=1+i*3.4|0, h=4+(rnd()*4|0); for(let k=0;k<h;k++){ const w=Math.floor(k*.5); for(let dx=-w;dx<=w;dx++) px(tx+dx,24-h+k,k%2?'#0f5a36':'#1a7a4a'); } }
  for(let y=24;y<ART_H;y++) for(let x=0;x<ART_W;x++){ const my=24-(y-24)-1, top=Math.floor(peak(x)); let c=(y%2===0&&(x+y)%6<2)?'#3fb6e6':'#1f8fc4'; if(my>=top&&my<24&&y<31) c=(x+y)%2?'#3c5a7a':'#2a7aa8'; px(x,y,c); }
  for(let x=0;x<ART_W;x++){ px(x,24,'#2ee07a'); if(x%3) px(x,25,'#1a7a4a'); }
}
// each picture is revealed through a shape made of map squares; squares fill bottom row first, left to right
const CHAPTERS = [
  { name:'Sunset Harbor', art:artCanvas(drawHarbor,11), mask:[
    '...#....',
    '...##...',
    '..###...',
    '..####..',
    '########',
    '.######.' ] },
  { name:'Night City', art:artCanvas(drawCity,23), mask:[
    '.#....#.',
    '.#.#..##',
    '##.#.###',
    '########',
    '########',
    '########' ] },
  { name:'Alpine Lake', art:artCanvas(drawLake,37), mask:[
    '...##...',
    '..####..',
    '.######.',
    '########',
    '########',
    '########' ] }
];
/* ---------- 47 more pictures: 10 scene types × 5 moods, each revealed through its own shape ---------- */
const MOODS = {
  dawn: { key:'dawn',  name:'Dawn',  sky:['#2b2d6e','#5a3d8a','#a35a9e','#f08a9a','#ffc9a0'], sun:'#fff1c1', light:.85 },
  noon: { key:'noon',  name:'Noon',  sky:['#2f7fe0','#4d98ee','#6fb2f5','#94cbfa','#c2e4ff'], sun:'#fff6b0', light:1 },
  dusk: { key:'dusk',  name:'Dusk',  sky:['#1d0f3d','#4a1a6b','#a02d6e','#ea5a4e','#ffa24a'], sun:'#ffd36a', light:.75 },
  night:{ key:'night', name:'Night', sky:['#03030f','#070a22','#0e1236','#18194a','#24205a'], sun:'#f4efce', light:.45, stars:true, moon:true },
  storm:{ key:'storm', name:'Storm', sky:['#16181f','#232731','#313744','#434b5b','#586274'], sun:null, light:.6, rain:true }
};
function shade(hex,f){ const n=parseInt(hex.slice(1),16), r=Math.min(255,(n>>16)*f|0), g=Math.min(255,((n>>8)&255)*f|0), b=Math.min(255,(n&255)*f|0); return '#'+((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1); }
function skyPaint(px,M,h){ const s=M.sky; for(let y=0;y<h;y++){ const f=y/Math.max(1,h-1)*(s.length-1), i=Math.min(s.length-1,Math.floor(f)), fr=f-i;
  for(let x=0;x<ART_W;x++){ const d=fr>.5&&((x+y)&1)&&i+1<s.length; px(x,y,s[d?i+1:i]); } } }
function orb(px,M,cx,cy,r,maxY){ if(!M.sun) return;
  for(let y=Math.max(0,cy-r-1);y<=cy+r+1&&y<maxY;y++) for(let x=cx-r-1;x<=cx+r+1;x++){ const d=Math.hypot(x-cx,y-cy);
    if(d<r) px(x,y, M.moon&&(Math.hypot(x-cx+1.5,y-cy+1)<1.3||Math.hypot(x-cx-1.5,y-cy-1.5)<.9) ? shade(M.sun,.85) : M.sun);
    else if(d<r+1&&!M.moon) px(x,y,shade(M.sun,.93)); } }
function starsPaint(px,rnd,M,h){ if(!M.stars) return; for(let i=0;i<45;i++) px(rnd()*ART_W|0, rnd()*h*.85|0, rnd()<.25?'#ffd21f':'#d6d6ff'); }
function cloudsPaint(px,rnd,M,h){ const n=M.rain?7:M.key==='noon'?3:0, c=M.rain?'#3a4150':'#ffffff';
  for(let i=0;i<n;i++){ const cx=rnd()*ART_W|0, cy=1+(rnd()*Math.max(1,h*.35)|0), w=4+(rnd()*7|0);
    for(let y=0;y<3;y++) for(let x=-w+(y===0?3:0);x<w-(y===0?3:0);x++) px(cx+x,cy+y,c); } }
function rainPaint(px,rnd,M){ if(!M.rain) return; for(let i=0;i<70;i++){ const x=rnd()*ART_W|0, y=rnd()*ART_H|0; for(let k=0;k<3;k++) px(x-k,y+k,'rgba(190,205,235,.55)'); } }
const pine=(px,x,base,h,c,snow)=>{ for(let k=0;k<h;k++){ const w=Math.floor(k*.5); for(let d=-w;d<=w;d++) px(x+d,base-h+k,(snow&&k<2)?snow:c); } };

const SCENES = {
  sea(px,rnd,M){ const H=20; skyPaint(px,M,H); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,H); orb(px,M,31,M.moon?8:16,M.moon?4:5,H);
    for(let y=H;y<ART_H;y++) for(let x=0;x<ART_W;x++){ let c=(y%3===0&&(x+y*3)%7<3)?shade('#1d5fa0',M.light):shade(y>28?'#082a52':'#0b3a6b',M.light);
      if(M.sun){ const w=5-(y-H)*.22+Math.sin(y*1.7); if(Math.abs(x-31)<w&&y%2===0) c=M.moon?shade(M.sun,.7):M.sun; } px(x,y,c); }
    for(let x=6;x<=18;x++) px(x,27,'#120a20'); for(let x=7;x<=17;x++) px(x,28,'#120a20'); for(let y=13;y<27;y++) px(12,y,'#120a20');
    for(let y=14;y<26;y++) for(let x=13;x<13+Math.floor((y-14)*.5)+1;x++) px(x,y,shade('#f4f4f6',Math.max(.55,M.light)));
    rainPaint(px,rnd,M); },
  city(px,rnd,M){ skyPaint(px,M,ART_H); starsPaint(px,rnd,M,20); cloudsPaint(px,rnd,M,16); orb(px,M,10,7,4,ART_H);
    const litP={dawn:.2,noon:.12,dusk:.42,night:.55,storm:.3}[M.key], lit=M.key==='noon'?['#9fd3ff','#c9ecff']:['#ffd21f','#ffd21f','#1fd4f2','#ff3b5c','#ff8a1f','#d946ef'];
    let x=0; while(x<ART_W){ const w=4+(rnd()*5|0), h=9+(rnd()*20|0), top=ART_H-h;
      const body = M.key==='noon' ? (rnd()<.5?'#56607e':'#6a7392') : (rnd()<.5?shade('#24263c',.6+M.light*.5):shade('#2e2a48',.6+M.light*.5));
      for(let yy=top;yy<ART_H;yy++) for(let xx=x;xx<Math.min(ART_W,x+w);xx++){ let c=body; if(xx>x&&xx<x+w-1&&yy>top&&(yy-top)%2===1&&(xx-x)%2===1&&rnd()<litP) c=lit[rnd()*lit.length|0]; px(xx,yy,c); }
      if(rnd()<.3){ for(let yy=top-3;yy<top;yy++) px(x+(w>>1),yy,body); px(x+(w>>1),top-4,'#ff3b5c'); }
      x+=w+(rnd()<.3?1:0); }
    rainPaint(px,rnd,M); },
  peaks(px,rnd,M){ const H=24; skyPaint(px,M,H); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,10); orb(px,M,40,6,3,H);
    const peak=x=>Math.min(24,Math.min(4+Math.abs(x-24)*1.05,12+Math.abs(x-10)*.9,12+Math.abs(x-39)*.8)), L=M.light;
    for(let x=0;x<ART_W;x++){ const top=Math.floor(peak(x)); for(let y=top;y<H;y++){ let c=shade(x<24?'#5b6b8c':'#6f7ea3',L); if((x+y)%5===0) c=shade('#4c5a79',L); if(y<top+3&&top<15) c=shade('#f4f6ff',Math.max(L,.6)); px(x,y,c); } }
    for(let i=0;i<14;i++) pine(px,1+i*3.4|0,H,4+(rnd()*4|0),shade('#1a7a4a',L));
    for(let y=H;y<ART_H;y++) for(let x=0;x<ART_W;x++){ const my=2*H-y-1, top=Math.floor(peak(x)); let c=shade((y%2===0&&(x+y)%6<2)?'#3fb6e6':'#1f8fc4',L); if(my>=top&&my<H&&y<31) c=shade((x+y)%2?'#3c5a7a':'#2a7aa8',L); px(x,y,c); }
    for(let x=0;x<ART_W;x++) px(x,H,shade('#2ee07a',L)); rainPaint(px,rnd,M); },
  dunes(px,rnd,M){ const H=20; skyPaint(px,M,H); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,H); orb(px,M,34,11,6,H); const L=M.light;
    for(let y=16;y<H;y++) for(let x=0;x<ART_W;x++) px(x,y,M.sky[4]);
    const layers=[[18,3,.2,1,'#e0a458'],[23,3,.15,2,'#d08a3e'],[28,3,.12,0,'#b8702c']];
    for(const [b,a,f,o,c] of layers) for(let x=0;x<ART_W;x++){ const top=Math.round(b+a*Math.sin(x*f+o)); for(let y=top;y<ART_H;y++) px(x,y,shade((y-top)%4===1&&(x+y)%5<2?shade(c,.88):c,L)); }
    for(const cx of [8,39]){ const g=shade('#2f7d4a',L); for(let y=21;y<30;y++) px(cx,y,g); for(let y=23;y<26;y++){ px(cx-2,y,g); px(cx+2,y-1,g); } px(cx-1,25,g); px(cx+1,24,g); }
    rainPaint(px,rnd,M); },
  forest(px,rnd,M){ const H=24; skyPaint(px,M,H); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,10); orb(px,M,24,8,5,H); const L=M.light;
    for(let y=H-6;y<ART_H;y++) for(let x=0;x<ART_W;x++) if(y>=H) px(x,y,shade('#0f2a22',L));
    [[H-2,'#4f8f78',7,5],[H+4,'#2c6b56',9,4],[H+12,'#163f33',12,3]].forEach(([base,c,h,step],li)=>{ for(let x=(li*2)%step;x<ART_W+4;x+=step) pine(px,x,base,h+(rnd()*3|0),shade(c,L)); });
    rainPaint(px,rnd,M); },
  reef(px,rnd,M){ const water=['#0a3d6b','#0c5a8a','#1479a8','#1f95c0','#2fb3d1'].map(c=>shade(c,.55+M.light*.5)).reverse(); const L=M.light;
    for(let y=0;y<ART_H;y++){ const i=Math.min(4,Math.floor(y/ART_H*5)); for(let x=0;x<ART_W;x++) px(x,y,water[i]); }
    for(let r=0;r<4;r++){ const x0=6+r*12; for(let y=0;y<26;y++) for(let w=0;w<2;w++) if((y+r)%3) px(x0+w+(y>>2),y,'rgba(255,255,255,.12)'); }
    for(let x=0;x<ART_W;x++){ const top=30+Math.round(Math.sin(x*.3)); for(let y=top;y<ART_H;y++) px(x,y,shade((x+y)%4?'#e2c27a':'#cfae66',L)); }
    const corals=['#ff5a7a','#ff9a3d','#d946ef','#ffd21f','#2ee07a'];
    for(let i=0;i<7;i++){ const cx=3+i*7+(rnd()*3|0), h=4+(rnd()*6|0), c=shade(corals[i%5],Math.max(.6,L)); for(let k=0;k<h;k++){ px(cx,30-k,c); if(k%2&&k>1){ px(cx-1,30-k,c); px(cx+1,29-k,c); } } }
    for(let i=0;i<6;i++){ const fx=4+(rnd()*38|0), fy=6+(rnd()*18|0), c=corals[(i+2)%5]; px(fx,fy,c); px(fx+1,fy,c); px(fx+2,fy,c); px(fx+1,fy-1,c); px(fx-1,fy-1,c); px(fx-1,fy+1,c); px(fx+2,fy,'#000'); }
    for(let i=0;i<18;i++) px(rnd()*ART_W|0, rnd()*28|0, 'rgba(255,255,255,.7)'); },
  orbit(px,rnd,M){ for(let y=0;y<ART_H;y++) for(let x=0;x<ART_W;x++) px(x,y,'#05040f');
    for(let i=0;i<6;i++){ const cx=rnd()*ART_W, cy=rnd()*ART_H, r=6+rnd()*8, c=M.sky[2+(i%3)];
      for(let y=0;y<ART_H;y++) for(let x=0;x<ART_W;x++) if(Math.hypot(x-cx,(y-cy)*1.4)<r && (x+y)%2) px(x,y,shade(c,.35)); }
    for(let i=0;i<70;i++) px(rnd()*ART_W|0, rnd()*ART_H|0, rnd()<.2?'#ffd21f':'#e6e6ff');
    const bands=[M.sky[4],M.sky[3],M.sky[2],shade(M.sky[4],.8)], cx=30, cy=19, R=11;
    for(let y=cy-R;y<=cy+R;y++) for(let x=cx-R;x<=cx+R;x++) if(Math.hypot(x-cx,y-cy)<R) px(x,y, (x-cx)+(y-cy)>R*.7 ? shade(bands[((y-cy+R)>>2)%4],.6) : bands[((y-cy+R)>>2)%4]);
    for(let a=0;a<360;a+=2){ const t=a*Math.PI/180, x=Math.round(cx+Math.cos(t)*18), y=Math.round(cy+Math.sin(t)*4); if(Math.sin(t)>0||Math.hypot(x-cx,y-cy)>=R) px(x,y,'#e8d9b0'); }
    for(let y=4;y<11;y++) for(let x=4;x<11;x++) if(Math.hypot(x-7.5,y-7.5)<3.3) px(x,y,(x+y)%5?'#cfd3e0':'#a9aec0'); },
  meadow(px,rnd,M){ const H=18; skyPaint(px,M,H+4); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,H); orb(px,M,37,7,4,H+4); const L=M.light;
    for(let x=0;x<ART_W;x++){ const t1=Math.round(H+2*Math.sin(x*.18)); for(let y=t1;y<ART_H;y++) px(x,y,shade('#5cc46a',L)); }
    for(let x=0;x<ART_W;x++){ const t2=Math.round(H+7+3*Math.sin(x*.1+1)); for(let y=t2;y<ART_H;y++) px(x,y,shade('#3aa155',L)); }
    for(let i=0;i<40;i++){ const x=rnd()*ART_W|0, y=27+(rnd()*9|0); px(x,y,shade(['#ff7ab8','#ffd21f','#ffffff','#d946ef'][i%4],Math.max(.55,L))); }
    for(let y=15;y<22;y++) for(let x=9;x<17;x++) px(x,y,shade('#f4e3c3',L));
    for(let k=0;k<5;k++) for(let x=8+k;x<18-k;x++) px(x,14-k,shade('#d9463e',L));
    for(let y=18;y<22;y++){ px(12,y,shade('#7a4a2a',L)); px(13,y,shade('#7a4a2a',L)); } px(15,16,M.key==='night'?'#ffd21f':shade('#7ec8ff',L));
    for(let x=0;x<ART_W;x++){ if(x%3===0) for(let y=29;y<33;y++) px(x,y,shade('#c9a26b',L)); px(x,30,shade('#c9a26b',L)); }
    rainPaint(px,rnd,M); },
  volcano(px,rnd,M){ const H=24; skyPaint(px,M,H); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,8); orb(px,M,9,7,4,H); const L=M.light;
    for(let x=0;x<ART_W;x++){ const top=Math.round(Math.min(26,8+Math.abs(x-24)*1.1)); for(let y=top;y<27;y++) px(x,y,shade((x*3+y)%7<2?'#5e4a48':'#4a3a3a',L)); }
    for(let x=21;x<28;x++) px(x,8,'#ff5a1f');
    let lx=24; for(let y=9;y<27;y++){ lx+= (y%3===0)?1:0; px(lx,y,'#ff8a1f'); px(lx+1,y,y%2?'#ffd21f':'#ff5a1f'); }
    for(let i=0;i<5;i++){ const sx=24+i*2, sy=6-i, r=2+i*.4; for(let y=Math.floor(sy-r);y<=sy+r;y++) for(let x=Math.floor(sx-r);x<=sx+r;x++) if(Math.hypot(x-sx,y-sy)<r&&y>=0) px(x,y,shade('#8a8a95',Math.max(.5,L))); }
    for(let y=27;y<ART_H;y++) for(let x=0;x<ART_W;x++) px(x,y,shade((y%3===0&&(x+y)%6<2)?'#1d5fa0':'#0b3a6b',L));
    for(let x=lx-1;x<lx+4;x++) px(x,27,'#ff8a1f');
    rainPaint(px,rnd,M); },
  tundra(px,rnd,M){ const H=22; skyPaint(px,M,H); starsPaint(px,rnd,M,H); cloudsPaint(px,rnd,M,8); orb(px,M,38,6,3,H); const L=M.light;
    if(M.key!=='noon'&&M.key!=='storm') [['#2ee07a',0],['#d946ef',2.2],['#1fd4f2',4]].forEach(([c,o])=>{ for(let x=0;x<ART_W;x++){ const y=Math.round(6+3*Math.sin(x*.18+o)+o); for(let k=0;k<4;k++) if(y+k<H) px(x,y+k,k<2?c:shade(c,.6)); } });
    for(let x=0;x<ART_W;x++){ const t=Math.round(H+2*Math.sin(x*.15)); for(let y=t;y<ART_H;y++) px(x,y,shade('#eef3ff',Math.max(L,.55))); }
    for(let x=0;x<ART_W;x++){ const t=Math.round(29+2*Math.sin(x*.2+2)); for(let y=t;y<ART_H;y++) px(x,y,shade('#d7e2f5',Math.max(L,.5))); }
    for(let i=0;i<7;i++) pine(px,3+i*4+(i>3?14:0),H+3+(i%2),6,shade('#1d5a48',L),shade('#ffffff',Math.max(L,.6)));
    for(let y=26;y<31;y++) for(let x=30;x<40;x++) if(Math.hypot(x-35,(y-31)*1.1)<5) px(x,y,(x+y)%3?shade('#ffffff',Math.max(L,.6)):shade('#c8d4ea',Math.max(L,.6)));
    rainPaint(px,rnd,M); }
};
const SCENE_TYPES = [['sea','Harbor'],['city','City'],['peaks','Peaks'],['dunes','Dunes'],['forest','Pinewood'],['reef','Reef'],['orbit','Orbit'],['meadow','Meadow'],['volcano','Volcano'],['tundra','Tundra']];
const MOOD_ORDER = ['dawn','noon','dusk','night','storm'];
const MOOD_NAMES = { reef:{storm:'Deep'}, orbit:{storm:'Eclipse',noon:'Bright'} };
const SHAPE_FNS = [
  (X,Y)=>Math.abs(X)+Math.abs(Y)<=1.15,                                         // diamond
  (X,Y)=>X*X+Y*Y<=1.05,                                                         // circle
  (X,Y)=>{ const a=X*1.2, b=-(Y*1.25)+.3; return Math.pow(a*a+b*b-1,3)-a*a*b*b*b<=0; },   // heart
  (X,Y)=>Math.abs(X)<=(Y+1)/2+.1,                                               // pyramid
  (X,Y)=>Y>-.15 ? Math.abs(X)<.8 : Math.abs(X)<=(Y+1)*.95,                       // house
  (X,Y)=>Math.abs(X)<.38||Math.abs(Y)<.36,                                      // plus
  (X,Y)=>Math.abs(X)<=Math.abs(Y)*.85+.22,                                      // hourglass
  (X,Y)=>Math.abs(Y-.5*Math.sin(X*3))<.6,                                       // wave
  (X,Y)=>X<=Y+.35,                                                              // stairs
  (X,Y)=>{ const r=X*X+Y*Y; return r>=.2&&r<=1.08; },                            // ring
  (X,Y)=>Y>-.05 || Math.abs((((X+1)*1.5)%1)-.5)<(Y+1)*.55,                       // crown
  (X,Y)=>(Math.abs(X)<.2&&Y>.4) || (Y<=.45&&Math.abs(X)<=(Y+1)*.62),             // tree
  (X,Y)=>(Y<.1 && X*X+((Y+.05)/1.05)**2<=1) || (Math.abs(X)<.3&&Y>=.1),          // mushroom
  (X,Y)=>Math.abs(X)<=(1-Y)/2+.1,                                               // funnel
  (X,Y)=>!(Math.abs(X)>.7&&Math.abs(Y)>.55)                                     // rounded block
];
function makeMask(i){
  const f=SHAPE_FNS[i%SHAPE_FNS.length], flip=Math.floor(i/SHAPE_FNS.length)%2===1, rows=[]; let n=0;
  for(let y=0;y<GH;y++){ let r=''; for(let x=0;x<GW;x++){ let X=(x+.5)/GW*2-1; const Y=(y+.5)/GH*2-1; if(flip) X=-X; const on=f(X,Y); r+=on?'#':'.'; if(on) n++; } rows.push(r); }
  return n<14 ? makeMask(SHAPE_FNS.length-1) : rows;
}
(() => {
  const taken=new Set(['sea:dusk','city:night','peaks:noon']); let k=0;
  for(let j=0;j<50&&CHAPTERS.length<50;j++){
    const [type,label]=SCENE_TYPES[j%10], mood=MOOD_ORDER[(j%10+Math.floor(j/10))%5];
    if(taken.has(type+':'+mood)) continue;
    const M=MOODS[mood], mname=(MOOD_NAMES[type]&&MOOD_NAMES[type][mood])||M.name, seed=101+j*17;
    CHAPTERS.push({ name:label+' '+mname, mask:makeMask(k++), _a:null,
      get art(){ return this._a || (this._a = artCanvas((g,px,rnd)=>SCENES[type](px,rnd,M), seed)); } });
  }
})();

let total=0;
for(const ch of CHAPTERS){
  ch.cells=[]; for(let y=GH-1;y>=0;y--) for(let x=0;x<GW;x++) if(ch.mask[y][x]==='#') ch.cells.push([x,y]);
  ch.start=total; total+=ch.cells.length;
}


/* ---------- audio: sound effects ---------- */
let ac=null, sfxBus=null, master=null;
function audio(){
  if(!ac){ try{
    const AC=window.AudioContext||window.webkitAudioContext;
    try{ ac=new AC({latencyHint:'playback'}); }catch(_){ ac=new AC(); }     // bigger buffer = no dropouts on busy phones
    // everything goes through one limiter so music + effects can never clip
    master=ac.createDynamicsCompressor(); master.threshold.value=-8; master.knee.value=6; master.ratio.value=12; master.attack.value=.003; master.release.value=.25;
    const out=ac.createGain(); out.gain.value=.9; master.connect(out).connect(ac.destination);
    sfxBus=ac.createGain(); sfxBus.gain.value=1.3*MK.sfxVol; sfxBus.connect(master);
  }catch(e){ return; } }
  if(ac.state==='suspended') ac.resume();
}
function tone(f,d=.08,type='triangle',v=.05,delay=0,slide=0){
  if(!sfxOn||!ac) return;
  const t=ac.currentTime+.01+delay, o=ac.createOscillator(), g=ac.createGain();
  o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(f*slide,t+d);
  // short fade-in and fade-out: no instant on/off, so no clicks
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.006); g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(sfxBus); o.start(t); o.stop(t+d+.05);
}
let lastMoveSfx=0;
function duckMusic(sec){                        // lower the music while a jingle plays, then bring it back
  if(!music.bus||!music.playing||music.fading) return; const t=ac.currentTime;
  music.bus.gain.cancelScheduledValues(t); music.bus.gain.setTargetAtTime(MUSIC_VOL*.25,t,.08); music.bus.gain.setTargetAtTime(MUSIC_VOL,t+sec,.4);
}
function jingle(notes,chord,v){                 // bright arpeggio that lands on a held chord
  if(!sfxOn||!ac) return; const t0=ac.currentTime+.02;
  notes.forEach((f,i)=>{ const t=t0+i*.085, o=ac.createOscillator(), g=ac.createGain(); o.type='triangle'; o.frequency.value=f;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+.3); o.connect(g).connect(sfxBus); o.start(t); o.stop(t+.35); });
  const tc=t0+notes.length*.085+.02;
  chord.forEach(f=>{ const o=ac.createOscillator(), g=ac.createGain(); o.type='sine'; o.frequency.value=f;
    g.gain.setValueAtTime(0,tc); g.gain.linearRampToValueAtTime(v*.8,tc+.03); g.gain.setValueAtTime(v*.8,tc+.35); g.gain.exponentialRampToValueAtTime(.0001,tc+1.4); o.connect(g).connect(sfxBus); o.start(tc); o.stop(tc+1.45); });
  return tc+1.4-ac.currentTime;
}

/* ---------- background: dark tinted colours that dissolve into the next one on every line clear ---------- */
const BG_COLORS=['#11142a','#1e1131','#0d2229','#2a1222','#10251b','#271a0d','#0f1b35','#24102c'];
const bgCv=document.getElementById('bgCv'), bgx=bgCv.getContext('2d');
let bgIdx=0, bgFrom=BG_COLORS[0], bgTo=BG_COLORS[0], bgT=1, bgNoise=null, bgW=1, bgH=1, bgDirty=true, boardFill='rgb(8,9,19)';
const hexRgb=hx=>{ const n=parseInt(hx.slice(1),16); return [n>>16,(n>>8)&255,n&255]; };
const mixRgb=(a,b,k)=>[a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k, a[2]+(b[2]-a[2])*k];
function perlinField(w,h,seed){                     // smooth 2-octave noise, normalised to 0..1
  const out=new Float32Array(w*h), rnd=seeded(seed);
  for(const [cells,wt] of [[5,.6],[13,.3],[29,.1]]){
    const gx=cells+2, gy=Math.ceil(cells*h/w)+2, g=new Float32Array(gx*gy); for(let i=0;i<g.length;i++) g[i]=rnd();
    for(let y=0;y<h;y++){ const fy=y/w*cells, iy=fy|0, ty=fy-iy, sy=ty*ty*(3-2*ty);
      for(let x=0;x<w;x++){ const fx=x/w*cells, ix=fx|0, tx=fx-ix, sx=tx*tx*(3-2*tx), o=iy*gx+ix;
        const top=g[o]+(g[o+1]-g[o])*sx, bot=g[o+gx]+(g[o+gx+1]-g[o+gx])*sx; out[y*w+x]+=wt*(top+(bot-top)*sy); } } }
  let mn=1e9,mx=-1e9; for(const v of out){ if(v<mn) mn=v; if(v>mx) mx=v; }
  for(let i=0;i<out.length;i++) out[i]=(out[i]-mn)/(mx-mn||1);
  return out;
}
function bgResize(){
  bgW=Math.max(8,Math.ceil(innerWidth/6)); bgH=Math.max(8,Math.ceil(innerHeight/6));
  bgCv.width=bgW; bgCv.height=bgH; bgCv.style.width=innerWidth+'px'; bgCv.style.height=innerHeight+'px';
  bgT=1; bgNoise=null; bgDirty=true;
}
function bgChange(){                                  // called on every line clear
  bgFrom=bgTo; bgIdx=(bgIdx+1)%BG_COLORS.length; bgTo=BG_COLORS[bgIdx];
  bgNoise=perlinField(bgW,bgH,(Math.random()*2e9)|0); bgT=0; bgDirty=true;
}
function setBase(rgb){
  const c='rgb('+rgb.map(v=>v|0).join(',')+')'; document.documentElement.style.setProperty('--base',c);
  boardFill='rgb('+rgb.map(v=>(v*.5)|0).join(',')+')';
}
function updateBg(dt){
  if(bgT<1){ bgT=Math.min(1,bgT+dt/(reduce?250:1300)); drawBg(); }
  else if(bgDirty) drawBg();
}
function drawBg(){
  bgDirty=false; const A=hexRgb(bgFrom), B=hexRgb(bgTo);
  if(bgT>=1||!bgNoise){ bgx.fillStyle=bgTo; bgx.fillRect(0,0,bgW,bgH); setBase(B); return; }
  const img=bgx.createImageData(bgW,bgH), d=img.data, e=1-Math.pow(1-bgT,2), th=e*1.3-.15, E=.09;
  const glow=B.map(v=>Math.min(255,v*2.6+34));
  for(let i=0,p=0;i<bgNoise.length;i++,p+=4){ const n=bgNoise[i]; let r,g,b;
    if(n<=th-E){ r=B[0]; g=B[1]; b=B[2]; }
    else if(n>=th){ r=A[0]; g=A[1]; b=A[2]; }
    else { const k=(n-(th-E))/E, c = k<.5 ? mixRgb(B,glow,k*2) : mixRgb(glow,A,(k-.5)*2); r=c[0]; g=c[1]; b=c[2]; }
    d[p]=r; d[p+1]=g; d[p+2]=b; d[p+3]=255; }
  bgx.putImageData(img,0,0); setBase(mixRgb(A,B,e));
}


/* ---------- vibration: one short buzz per cleared row count, a rumble for a Quad ---------- */
let vibOn = store.get('prism-vib','1')==='1';
function buzz(n){
  if(!vibOn||!n) return;
  const ms=[0,30,55,85][Math.min(n,3)], amp=[0,70,140,210][Math.min(n,3)];
  try{
    if(window.PrismNative&&window.PrismNative.vibrate){
      if(n>=4) window.PrismNative.pattern('0,70,45,90,40,170','0,200,0,230,0,255'); else window.PrismNative.vibrate(ms,amp);
    } else if(navigator.vibrate) navigator.vibrate(n>=4?[70,45,90,40,170]:ms);
  }catch(e){}
}


/* ---------- audio: music (three original upbeat-cozy tracks that play one after another) ---------- */
const mid = m => 440*Math.pow(2,(m-69)/12);
const MUSIC_BASE = .5; let MUSIC_VOL = MUSIC_BASE*MK.musicVol;
const music = { on: store.get('prism-music','1')==='1', playing:false, song:0, step:0, next:0, loop:0, fading:false, timer:0, bus:null, noise:null };
function musicBus(){
  if(music.bus) return;
  music.bus=ac.createGain(); music.bus.gain.value=0;
  const warm=ac.createBiquadFilter(); warm.type='lowpass'; warm.frequency.value=5200;
  const comp=ac.createDynamicsCompressor(); comp.threshold.value=-16; comp.ratio.value=3;
  music.bus.connect(warm).connect(comp).connect(master);
  const len=ac.sampleRate*.5, buf=ac.createBuffer(1,len,ac.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=Math.random()*2-1; music.noise=buf;
}

/* ----- instruments ----- */
function env(g,t,a,peak,d,sus){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(Math.max(.0001,peak*(sus||.0001)),t+d); }
function osc(type,f,t,end,dest,detune){ const o=ac.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t); if(detune) o.detune.value=detune; o.connect(dest); o.start(t); o.stop(end); return o; }
function keys(m,t,d,v){                       // soft electric piano
  const g=ac.createGain(), lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1900; g.connect(lp).connect(music.bus);
  env(g,t,.012,v,d,.25); g.gain.exponentialRampToValueAtTime(.0001,t+d+.35);
  const f=mid(m); osc('triangle',f,t,t+d+.4,g);
  const b=ac.createGain(); b.connect(lp); env(b,t,.004,v*.35,.18); osc('sine',f*4,t,t+.25,b);
}
function marimba(m,t,v){
  const g=ac.createGain(); g.connect(music.bus); env(g,t,.003,v,.55); osc('sine',mid(m),t,t+.6,g);
  const k=ac.createGain(); k.connect(music.bus); env(k,t,.002,v*.45,.06); osc('sine',mid(m)*4,t,t+.08,k);
}
function whistle(m,t,d,v){                    // airy flute / whistle
  const g=ac.createGain(); g.connect(music.bus); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.05); g.gain.setTargetAtTime(0,t+d*.8,.08);
  const o=osc('sine',mid(m),t,t+d+.4,g); const lfo=ac.createOscillator(), lg=ac.createGain(); lfo.frequency.value=5.2; lg.gain.value=4; lfo.connect(lg).connect(o.frequency); lfo.start(t+.1); lfo.stop(t+d+.4);
}
function bell(m,t,v){                         // music box
  const f=mid(m), g=ac.createGain(); g.connect(music.bus); env(g,t,.002,v,1.3); osc('sine',f,t,t+1.4,g);
  const h=ac.createGain(); h.connect(music.bus); env(h,t,.002,v*.3,.35); osc('sine',f*3,t,t+.4,h);
  const s=ac.createGain(); s.connect(music.bus); env(s,t,.002,v*.12,.12); osc('sine',f*5.4,t,t+.15,s);
}
function vibes(m,t,v){                        // vibraphone with motor tremolo
  // tremolo sits before the volume envelope, so it can never keep sounding after the note has faded
  const f=mid(m), g=ac.createGain(), trem=ac.createGain(); trem.gain.value=.8; trem.connect(g); g.connect(music.bus);
  env(g,t,.004,v,1.5); osc('sine',f,t,t+1.6,trem); osc('sine',f*4,t,t+.2,trem);
  const lfo=ac.createOscillator(), lg=ac.createGain(); lfo.frequency.value=5.5; lg.gain.value=.2; lfo.connect(lg).connect(trem.gain); lfo.start(t); lfo.stop(t+1.6);
}
function bassNote(m,t,d,v){
  const g=ac.createGain(), lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=650; g.connect(lp).connect(music.bus);
  env(g,t,.008,v,d,.3); g.gain.exponentialRampToValueAtTime(.0001,t+d+.08);
  osc('triangle',mid(m),t,t+d+.1,g); osc('sine',mid(m),t,t+d+.1,g);
}
function noiseHit(t,d,v,type,freq,q){
  const s=ac.createBufferSource(); s.buffer=music.noise; const f=ac.createBiquadFilter(); f.type=type; f.frequency.value=freq; if(q) f.Q.value=q;
  const g=ac.createGain(); g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.0001,t+d);
  s.connect(f).connect(g).connect(music.bus); s.start(t,Math.random()*.3); s.stop(t+d+.02);
}
function snare(t,v){ noiseHit(t,.13,v,'bandpass',1900,.9); const g=ac.createGain(); g.connect(music.bus); env(g,t,.002,v*.9,.08); osc('triangle',190,t,t+.1,g); }
function softKick(t,v){ const g=ac.createGain(); g.connect(music.bus); env(g,t,.004,v,.22); const o=osc('sine',110,t,t+.25,g); o.frequency.exponentialRampToValueAtTime(45,t+.18); }
const noteLen=(mel,i,steps,max)=>{ let n=1; while(i+n<steps&&!mel[i+n]&&n<max) n++; return n; };

/* ----- the playlist: three original cozy pieces ----- */
const SONGS = [
  { name:'Sunny Shop', bpm:118, steps:8, swing:.12, loops:4,        // F major bossa
    bars:[
      { ch:[[53,57,60,64]], root:[41], mel:[72,0,69,0,72,74,76,0] },
      { ch:[[50,53,57,60]], root:[38], mel:[74,0,0,72,69,0,65,0] },
      { ch:[[55,58,62,65]], root:[43], mel:[67,0,70,0,74,0,72,70] },
      { ch:[[52,55,58,62]], root:[36], mel:[69,0,67,0,64,0,0,0] },
      { ch:[[53,57,60,64]], root:[41], mel:[72,0,69,0,72,74,76,0] },
      { ch:[[52,55,57,60],[54,57,60,64]], root:[45,38], mel:[76,0,79,0,78,0,74,0] },
      { ch:[[55,58,62,65]], root:[43], mel:[77,0,74,0,70,72,74,0] },
      { ch:[[52,55,58,62]], root:[36], mel:[72,0,0,0,0,0,67,69] },
      { ch:[[53,57,58,62]], root:[46], mel:[70,0,74,0,77,0,76,74] },
      { ch:[[53,55,58,61]], root:[46], mel:[73,0,0,70,67,0,65,0] },
      { ch:[[52,55,57,60]], root:[45], mel:[72,0,69,0,64,67,69,72] },
      { ch:[[54,57,60,64]], root:[38], mel:[78,0,76,0,74,0,72,0] },
      { ch:[[55,58,62,65]], root:[43], mel:[74,0,70,0,74,77,79,0] },
      { ch:[[52,55,58,62]], root:[36], mel:[76,0,72,0,70,0,67,0] },
      { ch:[[53,57,60,64]], root:[41], mel:[69,0,72,0,76,0,77,76] },
      { ch:[[53,57,60,64]], root:[41], mel:[72,0,0,0,0,0,0,0] } ],
    play(i,t,sd,pass,B,chord,root,nextRoot,half,bar){
      if(i===0||i===4) softKick(t,.45); if(i===7) softKick(t,.22);
      if(i===2||i===6) snare(t,.11);
      if(i===3) noiseHit(t,.035,.07,'bandpass',2600,6);
      noiseHit(t,.05,i%2?.03:.045,'highpass',7000);
      if(i===0) chord.forEach(m=>keys(m,t,sd*3.2,.035));
      if(i===3||(half&&i===4)) chord.forEach(m=>keys(m,t,sd*1.1,.026));
      if(i===6&&!half) chord.forEach(m=>keys(m,t,sd*.9,.02));
      if(i===0) bassNote(root,t,sd*1.6,.16);
      if(i===3) bassNote(root+7,t,sd*.9,.11);
      if(i===4) bassNote(half?root:root+12,t,sd*1.4,.13);
      if(i===7) bassNote(nextRoot+(nextRoot>root?-1:1),t,sd*.8,.1);
      const m=B.mel[i];
      if(m&&pass===0) marimba(m,t,.11);
      if(m&&pass===1){ whistle(m+12,t,sd*noteLen(B.mel,i,8,4),.045); marimba(m+12,t+sd*.5,.03); }
      if(pass===2&&i%2===0) marimba(chord[(i/2+bar)%chord.length]+12,t,.05);
    } },

  { name:'Meadow Waltz', bpm:150, steps:6, swing:0, loops:7,         // G major waltz in 3/4
    bars:[
      { ch:[[55,59,62,66]], root:[43], mel:[71,0,74,0,79,0] },
      { ch:[[52,55,59,62]], root:[40], mel:[78,0,76,0,74,0] },
      { ch:[[52,55,59,60]], root:[36], mel:[72,0,76,0,79,0] },
      { ch:[[54,57,60,62]], root:[38], mel:[78,0,0,0,74,0] },
      { ch:[[55,59,62,66]], root:[43], mel:[71,0,74,0,79,0] },
      { ch:[[54,57,59,62]], root:[47], mel:[81,0,78,0,74,0] },
      { ch:[[52,55,59,60]], root:[36], mel:[76,0,72,0,67,0] },
      { ch:[[54,57,60,62]], root:[38], mel:[69,0,0,0,0,0] },
      { ch:[[52,55,59,62]], root:[40], mel:[71,0,72,71,67,0] },
      { ch:[[54,57,59,62]], root:[47], mel:[74,0,71,0,66,0] },
      { ch:[[52,55,59,60]], root:[36], mel:[72,0,76,0,74,72] },
      { ch:[[55,59,62,66]], root:[43], mel:[71,0,0,0,67,0] },
      { ch:[[52,55,57,60]], root:[45], mel:[72,0,69,0,72,76] },
      { ch:[[54,57,60,62]], root:[38], mel:[78,0,74,0,72,69] },
      { ch:[[55,59,62,66]], root:[43], mel:[67,0,71,0,74,0] },
      { ch:[[55,59,62,66]], root:[43], mel:[79,0,0,0,0,0] } ],
    play(i,t,sd,pass,B,chord,root,nextRoot,half,bar){
      if(i===0) softKick(t,.38);
      if(i===2) snare(t,.07);
      noiseHit(t,.045,i%2?.018:.032,'highpass',7500);
      if(i===0) bassNote(root,t,sd*1.8,.15);                                   // oom
      if(i===2||i===4) chord.slice(1).forEach(m=>keys(m,t,sd*.9,.022));        // pah, pah
      if(i===5&&bar%4===3) bassNote(nextRoot+(nextRoot>root?-2:2),t,sd*.8,.08);
      const m=B.mel[i];
      if(m&&pass===0) bell(m+12,t,.07);
      if(m&&pass===1){ whistle(m,t,sd*noteLen(B.mel,i,6,4),.05); bell(m+12,t+sd,.025); }
      if(pass===2&&i%2===0) bell(chord[(i/2+bar)%chord.length]+24,t,.04);
    } },

  { name:'Café Bounce', bpm:108, steps:8, swing:.14, loops:4,           // E-flat major slow jazz
    bars:[
      { ch:[[51,55,58,62]], root:[39], mel:[70,0,0,67,70,0,72,0] },
      { ch:[[51,55,58,60]], root:[36], mel:[75,0,0,72,70,0,67,0] },
      { ch:[[53,56,60,63]], root:[41], mel:[68,0,72,0,75,0,72,0] },
      { ch:[[50,53,56,60]], root:[46], mel:[74,0,0,0,70,0,0,0] },
      { ch:[[51,55,58,62]], root:[39], mel:[70,0,0,67,70,0,72,74] },
      { ch:[[51,55,56,60]], root:[44], mel:[75,0,72,0,68,0,72,0] },
      { ch:[[53,55,58,62],[51,55,58,60]], root:[43,36], mel:[74,0,70,0,75,0,72,0] },
      { ch:[[53,56,60,63],[50,53,56,60]], root:[41,46], mel:[72,0,68,0,74,0,70,0] },
      { ch:[[51,55,56,60]], root:[44], mel:[72,0,0,75,79,0,77,75] },
      { ch:[[53,56,59,63]], root:[44], mel:[77,0,0,75,71,0,68,0] },
      { ch:[[53,55,58,62]], root:[43], mel:[74,0,70,0,67,0,70,0] },
      { ch:[[51,55,58,60]], root:[36], mel:[72,0,0,0,67,0,70,72] },
      { ch:[[53,56,60,63]], root:[41], mel:[75,0,72,0,68,0,72,0] },
      { ch:[[50,53,56,60]], root:[46], mel:[74,0,77,0,74,0,70,0] },
      { ch:[[51,55,58,62]], root:[39], mel:[67,0,70,0,74,0,75,0] },
      { ch:[[51,55,58,62]], root:[39], mel:[75,0,0,0,0,0,0,0] } ],
    play(i,t,sd,pass,B,chord,root,nextRoot,half,bar){
      if(i===0||i===3||i===5) softKick(t,i===3?.22:.42);
      if(i===2||i===6) snare(t,.1);
      noiseHit(t,.05,i%2?.025:.04,'highpass',8000);
      if(i===0||(half&&i===4)) chord.forEach(m=>keys(m,t,sd*3.6,.03));
      if(i===3&&!half) chord.forEach(m=>keys(m,t,sd*1.2,.02));
      if(i===0) bassNote(root,t,sd*1.8,.15);
      if(i===4) bassNote(half?root:root+7,t,sd*1.6,.12);
      if(i===7) bassNote(nextRoot+(nextRoot>root?-1:1),t,sd*.8,.09);
      const m=B.mel[i];
      if(m&&pass===0) vibes(m,t,.07);
      if(m&&pass===1) keys(m+12,t,sd*noteLen(B.mel,i,8,4),.05);
      if(pass===2&&i%2===0) vibes(chord[(i/2+bar)%chord.length]+12,t,.045);
    } }
];

function playStep(S,s,t,sd,pass){
  const bar=Math.floor(s/S.steps), i=s%S.steps, B=S.bars[bar];
  const half = B.ch.length>1 && i>=S.steps/2 ? 1 : 0, chord=B.ch[half], root=B.root[Math.min(half,B.root.length-1)];
  const nextRoot=S.bars[(bar+1)%S.bars.length].root[0];
  S.play(i,t,sd,pass,B,chord,root,nextRoot,half,bar);
}
function schedule(){
  let S=SONGS[music.song];
  while(music.next < ac.currentTime+.15){
    const sd=60/S.bpm/2, len=S.bars.length*S.steps;
    // start a slow fade about 6 seconds before the song's last loop ends
    if(!music.fading && music.loop===S.loops-1 && music.step===Math.max(0,len-Math.round(6/sd))){
      music.fading=true; music.bus.gain.setTargetAtTime(.0001,music.next,1.5);
    }
    playStep(S,music.step,music.next+((music.step%2)?sd*S.swing:0),sd,music.loop%3);
    music.next+=sd;
    if(++music.step>=len){ music.step=0;
      if(++music.loop>=S.loops){                                   // next song, fading in after a short breath
        music.song=(music.song+1)%SONGS.length; music.loop=0; music.fading=false; music.next+=1.2;
        music.bus.gain.cancelScheduledValues(music.next-.1); music.bus.gain.setTargetAtTime(MUSIC_VOL,music.next,.6);
        S=SONGS[music.song];
      } }
  }
}
function musicStart(){
  audio(); if(!ac||!music.on||music.playing) return;
  musicBus(); music.playing=true; music.fading=false;
  music.bus.gain.cancelScheduledValues(ac.currentTime); music.bus.gain.setTargetAtTime(MUSIC_VOL,ac.currentTime,.4);
  music.next=ac.currentTime+.08; music.timer=setInterval(schedule,25); schedule();
}
MK.on(w=>{                                          // volume sliders: change the level live
  if(w==='music'){ MUSIC_VOL=MUSIC_BASE*MK.musicVol; if(ac&&music.bus&&music.playing&&!music.fading){ music.bus.gain.cancelScheduledValues(ac.currentTime); music.bus.gain.setTargetAtTime(MUSIC_VOL,ac.currentTime,.05); } }
  if(w==='sfx'&&ac&&sfxBus){ sfxBus.gain.setTargetAtTime(1.3*MK.sfxVol,ac.currentTime,.02); const n=performance.now(); if(n-(MK.tick||0)>110){ MK.tick=n; tone(660,.06,'sine',.05); } }
});
function musicStop(){
  if(!music.playing) return; music.playing=false; clearInterval(music.timer);
  music.bus.gain.cancelScheduledValues(ac.currentTime); music.bus.gain.setTargetAtTime(0,ac.currentTime,.15);
  music.step=0; music.loop=0;
}



/* ---------- splash particles ---------- */
function burst(x,y,cols,count,power,opts={}){
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2, sp=(1.5+Math.random()*6.5)*power;
    sparks.push({x,y,lx:x,ly:y,vx:Math.cos(a)*sp*1.5+(opts.drift||0)*power,vy:Math.sin(a)*sp-2.2*power,
      life:0,max:650+Math.random()*650*power,c:cols[Math.random()*cols.length|0],s:(opts.size||8)*(.6+Math.random()*.9)*(.8+power*.18),
      rot:Math.random()*6,vr:(Math.random()-.5)*.3,stain:Math.random()<(opts.stain??.4)});
  }
}
function ring(x,y,R,c,delay,max){ if(!reduce) rings.push({x,y,t:-delay,max,R,c}); }
let stainLife=0, frontDirty=false;   // ms of fading left on the stain layer; whether the effect layer has pixels
function stain(p){
  stainLife=3500;
  const k=p.s*(1.4+Math.random()*1.6);
  sbx.globalAlpha=.55; sbx.fillStyle=p.c; sbx.fillRect((p.x-k/2)*dpr,(p.y-k/2)*dpr,k*dpr,k*dpr);
  for(let j=0;j<3;j++){ const d=k*.35; sbx.fillRect((p.x+(Math.random()-.5)*k*2.2-d/2)*dpr,(p.y+(Math.random()-.5)*k*2.2-d/2)*dpr,d*dpr,d*dpr); }
  sbx.globalAlpha=1;
}
function updateSplash(dt){
  const k=dt/16, H=innerHeight, W=innerWidth;
  for(const p of sparks){
    p.lx=p.x; p.ly=p.y; p.life+=dt; p.vy+=.24*k; p.vx*=Math.pow(.985,k); p.vy*=Math.pow(.992,k);
    p.x+=p.vx*k; p.y+=p.vy*k; p.rot+=p.vr*k;
    if(p.life>=p.max||p.y>H+20||p.x<-20||p.x>W+20){ if(p.stain&&p.y<H&&p.x>0&&p.x<W) stain(p); p.dead=true; }
  }
  sparks=sparks.filter(p=>!p.dead);
  for(const r of rings) r.t+=dt; rings=rings.filter(r=>r.t<r.max);
  if(stainLife>0){ stainLife-=dt;   // fade stains only while some are still visible, then wipe once
    if(stainLife>0){ sbx.globalCompositeOperation='destination-out'; sbx.fillStyle='rgba(0,0,0,'+Math.min(1,.022*k)+')';
      sbx.fillRect(0,0,sb.width,sb.height); sbx.globalCompositeOperation='source-over'; }
    else sbx.clearRect(0,0,sb.width,sb.height); }
}
function renderSplash(){
  const busy=sparks.length||rings.length||flash>0; if(!busy&&!frontDirty) return; frontDirty=busy;
  sfc.clearRect(0,0,sf.width,sf.height);
  if(flash>0){ sfc.fillStyle='rgba(255,255,255,'+(flash*.22)+')'; sfc.fillRect(0,0,sf.width,sf.height); }
  sfc.save(); sfc.scale(dpr,dpr);
  for(const r of rings){ if(r.t<0) continue; const p=r.t/r.max, e=1-Math.pow(1-p,3), R=r.R*e;
    sfc.globalAlpha=(1-p)*.9; sfc.strokeStyle=r.c; sfc.lineWidth=Math.max(1,10*(1-p));
    sfc.save(); sfc.translate(r.x,r.y); sfc.rotate(Math.PI/4*e*.5); sfc.strokeRect(-R,-R*.55,R*2,R*1.1); sfc.restore(); }
  for(const p of sparks){ const a=1-p.life/p.max;
    sfc.globalAlpha=a*.45; sfc.strokeStyle=p.c; sfc.lineWidth=p.s*.5; sfc.beginPath(); sfc.moveTo(p.lx-(p.x-p.lx)*1.5,p.ly-(p.y-p.ly)*1.5); sfc.lineTo(p.x,p.y); sfc.stroke();
    sfc.globalAlpha=Math.min(1,a*1.4); sfc.fillStyle=p.c; sfc.save(); sfc.translate(p.x,p.y); sfc.rotate(p.rot); const s=p.s*(.55+a*.45); sfc.fillRect(-s/2,-s/2,s,s); sfc.restore(); }
  sfc.restore(); sfc.globalAlpha=1;
}


/* ---------- shared settings UI: any [data-tog=music|sfx|vib] button anywhere toggles the shared setting ---------- */
function syncToggles(){ document.querySelectorAll("[data-tog]").forEach(b=>b.setAttribute("aria-pressed", b.dataset.tog==="music"?music.on:b.dataset.tog==="vib"?vibOn:sfxOn)); }
function toggleMusic(){ music.on=!music.on; store.set("prism-music",music.on?"1":"0"); syncToggles(); if(music.on) musicStart(); else musicStop(); }
function toggleSfx(){ sfxOn=!sfxOn; store.set("prism-sfx",sfxOn?"1":"0"); syncToggles(); if(sfxOn){ audio(); tone(660,.1,"sine",.04); } }
function toggleVib(){ vibOn=!vibOn; store.set("prism-vib",vibOn?"1":"0"); syncToggles(); if(vibOn) buzz(2); }
function wireToggles(){ document.querySelectorAll("[data-tog]").forEach(b=>b.onclick=()=>{ audio(); b.dataset.tog==="music"?toggleMusic():b.dataset.tog==="vib"?toggleVib():toggleSfx(); }); syncToggles(); }
// settings changed in another page (launcher or another game) take effect when this page is shown again
addEventListener("pageshow",()=>{ sfxOn=store.get("prism-sfx","1")==="1"; vibOn=store.get("prism-vib","1")==="1"; const m=store.get("prism-music","1")==="1"; if(m!==music.on){ music.on=m; if(!m) musicStop(); } syncToggles(); });
// music starts with the first touch or key, pauses while the page is hidden
const wakeMusic=()=>{ audio(); if(music.on) musicStart(); };
addEventListener("pointerdown",wakeMusic,true); addEventListener("keydown",wakeMusic,true);
document.addEventListener("visibilitychange",()=>{ if(!ac) return; if(document.hidden) ac.suspend(); else ac.resume(); });
function sizeFxCanvases(){ dpr=Math.min(2,window.devicePixelRatio||1); for(const c of [sb,sf]){ c.width=Math.round(innerWidth*dpr); c.height=Math.round(innerHeight*dpr); c.style.width=innerWidth+"px"; c.style.height=innerHeight+"px"; } bgResize(); }
