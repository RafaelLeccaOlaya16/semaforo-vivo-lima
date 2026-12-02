// Escena animada del acceso: un cruce cuyo semáforo se adapta a la cola de autos (no al reloj).
(()=>{
const cv=document.getElementById('escena'), cx=cv.getContext('2d');
const COLORES=['#4f9cf9','#f5b50b','#a78bfa','#fb7185','#34d399','#e5e7eb','#fb923c'];
const FLUJOS=[{ax:'h',dir:1,off:20},{ax:'h',dir:-1,off:-20},{ax:'v',dir:1,off:-20},{ax:'v',dir:-1,off:20}];
const ROAD=84;
let W,H,autos=[],luz={fase:'h',t:0,amarillo:0},spawn=0,ultimo=0;

function ajustar(){
  const r=cv.parentElement.getBoundingClientRect(), d=devicePixelRatio||1;
  W=r.width; H=r.height; cv.width=W*d; cv.height=H*d; cx.setTransform(d,0,0,d,0,0);
}
addEventListener('resize',ajustar); ajustar();

const C=()=>({x:W*.5,y:H*.36});
const largo=f=>f.ax==='h'?W:H;
const parada=f=>{const c=C(),m=f.ax==='h'?c.x:c.y; return f.dir===1?m-ROAD/2-14:largo(f)-(m+ROAD/2+14);};
const pos=(f,s)=>{const c=C(),p=f.dir===1?s:largo(f)-s; return f.ax==='h'?{x:p,y:c.y+f.off}:{x:c.x+f.off,y:p};};
const cola=fase=>autos.filter(a=>{const f=FLUJOS[a.f]; return f.ax===fase && a.s<parada(f) && parada(f)-a.s<200;}).length;

function paso(dt){
  luz.t+=dt;
  const act=luz.fase, otra=act==='h'?'v':'h';
  if(luz.amarillo>0){ luz.amarillo-=dt; if(luz.amarillo<=0){luz.fase=otra;luz.t=0;} }
  else if((luz.t>4 && cola(otra)>cola(act)+1) || luz.t>12) luz.amarillo=1.1;

  spawn-=dt;
  if(spawn<=0){
    spawn=.35+Math.random()*.7;
    const f=Math.random()*4|0;
    if(!autos.some(a=>a.f===f && a.s<40)) autos.push({f,s:-30,v:0,col:COLORES[Math.random()*COLORES.length|0],grande:Math.random()<.2});
  }
  for(let fi=0;fi<4;fi++){
    const f=FLUJOS[fi], lista=autos.filter(a=>a.f===fi).sort((a,b)=>b.s-a.s);
    const verde=f.ax===luz.fase && luz.amarillo<=0, ss=parada(f);
    lista.forEach((a,i)=>{
      let max=Infinity;
      if(!verde && a.s<ss) max=ss-4;
      if(i>0) max=Math.min(max,lista[i-1].s-(lista[i-1].grande?30:24)-(a.grande?6:0));
      a.v+=((a.s+110*dt<=max)?110-a.v:-a.v)*Math.min(1,dt*5);
      a.s=Math.min(a.s+a.v*dt,Math.max(max,a.s));
    });
  }
  autos=autos.filter(a=>a.s<largo(FLUJOS[a.f])+40);
}
function lampara(x,y,vertical,estado){
  cx.fillStyle='#05080c'; cx.beginPath();
  cx.roundRect(x-(vertical?6:17),y-(vertical?17:6),vertical?12:34,vertical?34:12,5); cx.fill();
  ['r','y','g'].forEach((k,i)=>{
    const px=vertical?x:x-11+i*11, py=vertical?y-11+i*11:y, on=estado===k;
    cx.fillStyle=on?{r:'#ef4444',y:'#f5b50b',g:'#22c55e'}[k]:'#1b2530';
    if(on){cx.shadowColor=cx.fillStyle;cx.shadowBlur=14;}
    cx.beginPath(); cx.arc(px,py,3.6,0,7); cx.fill(); cx.shadowBlur=0;
  });
}
function dibujar(){
  const c=C();
  const g=cx.createLinearGradient(0,0,W,H); g.addColorStop(0,'#0b121a'); g.addColorStop(1,'#101c2a');
  cx.fillStyle=g; cx.fillRect(0,0,W,H);
  cx.fillStyle='#1a2735'; cx.fillRect(0,c.y-ROAD/2,W,ROAD); cx.fillRect(c.x-ROAD/2,0,ROAD,H);
  cx.strokeStyle='#e5a00d99'; cx.lineWidth=2; cx.setLineDash([16,14]); cx.beginPath();
  cx.moveTo(0,c.y); cx.lineTo(c.x-ROAD/2,c.y); cx.moveTo(c.x+ROAD/2,c.y); cx.lineTo(W,c.y);
  cx.moveTo(c.x,0); cx.lineTo(c.x,c.y-ROAD/2); cx.moveTo(c.x,c.y+ROAD/2); cx.lineTo(c.x,H); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle='#ffffff30';
  for(let i=0;i<6;i++){ const o=-ROAD/2+6+i*13;
    cx.fillRect(c.x+o,c.y-ROAD/2-14,8,10); cx.fillRect(c.x+o,c.y+ROAD/2+4,8,10);
    cx.fillRect(c.x-ROAD/2-14,c.y+o,10,8); cx.fillRect(c.x+ROAD/2+4,c.y+o,10,8); }
  const eh=luz.fase==='h'?(luz.amarillo>0?'y':'g'):'r', ev=luz.fase==='v'?(luz.amarillo>0?'y':'g'):'r';
  lampara(c.x-ROAD/2-26,c.y-ROAD/2-24,false,eh); lampara(c.x+ROAD/2+26,c.y+ROAD/2+24,false,eh);
  lampara(c.x+ROAD/2+24,c.y-ROAD/2-26,true,ev); lampara(c.x-ROAD/2-24,c.y+ROAD/2+26,true,ev);
  autos.forEach(a=>{
    const f=FLUJOS[a.f], p=pos(f,a.s), L=a.grande?30:20, A=11;
    const ang=f.ax==='h'?(f.dir===1?0:Math.PI):(f.dir===1?Math.PI/2:-Math.PI/2);
    cx.save(); cx.translate(p.x,p.y); cx.rotate(ang);
    const haz=cx.createLinearGradient(L/2,0,L/2+70,0); haz.addColorStop(0,'#ffffff26'); haz.addColorStop(1,'#ffffff00');
    cx.fillStyle=haz; cx.beginPath(); cx.moveTo(L/2,-3); cx.lineTo(L/2+70,-17); cx.lineTo(L/2+70,17); cx.lineTo(L/2,3); cx.fill();
    cx.fillStyle=a.col; cx.beginPath(); cx.roundRect(-L/2,-A/2,L,A,4); cx.fill();
    cx.fillStyle='#0006'; cx.fillRect(-L/6,-A/2+2,L/3,A-4);
    if(a.v<12){cx.fillStyle='#ff3b3b'; cx.fillRect(-L/2,-A/2+1,2,3); cx.fillRect(-L/2,A/2-4,2,3);}
    cx.restore();
  });
  document.getElementById('hud').innerHTML=`<span>● Fase activa: ${luz.fase==='h'?'Este–Oeste':'Norte–Sur'}</span><span>Cola E–O: ${cola('h')}</span><span>Cola N–S: ${cola('v')}</span>`;
}
function bucle(t){ const dt=Math.min(.05,(t-ultimo)/1000||0); ultimo=t; paso(dt); dibujar(); requestAnimationFrame(bucle); }
requestAnimationFrame(bucle);
})();
