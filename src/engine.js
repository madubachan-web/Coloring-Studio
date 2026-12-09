"use strict";
/* Coloring Studio, Stage 1 (core-engine revision). Sections mirror the planned modules; all state lives under CS. */
const CS={};const $=s=>document.querySelector(s);

/* ================= STATE & CANVASES ================= */
const E={W:0,H:0,gray:null,lab:null,n:0,otsu:128,line:null},st={bs:{},highlight:false,uncertain:false,rotate2:false,tool:'brush',mode:'region',locked:false,pencilOnly:false,size:28,opacity:1,color:'#e8576b'};
const world=$('#world'),stage=$('#stage'),status=t=>$('#status').textContent=t;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
let PC,TC,LC,OV,DBG,UNC,S,S2,M,pctx,tctx,sctx,s2ctx,mctx,octx,maskData;
const cur={id:0,x0:0,y0:0,x1:0,y1:0};let cs=null,maskOn=false,fadeT;
const view={x:0,y:0,s:1,a:0};
const LY={list:[],active:null,seq:1};
const dbg={on:false,mod:null,lastId:0};

/* ================= REGION MASK ================= */
CS.regionAt=(x,y)=>{if(!E.lab)return 0;x=Math.round(x);y=Math.round(y);for(let r=0;r<=6;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
 const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=E.W||yy>=E.H)continue;const l=E.lab[yy*E.W+xx];if(l)return l}return 0};
/* The mask canvas M is built straight from the label map: alpha 255 where label===id, 0 elsewhere (binary, no smoothing).
   Every paint operation passes through it with destination-in, at identical integer rectangles (1:1 pixels). */
CS.select=id=>{if(cur.id!==id){const d=maskData.data,lab=E.lab,W=E.W;d.fill(0);let x0=1e9,y0=1e9,x1=-1,y1=-1;
  for(let p=0;p<lab.length;p++)if(lab[p]===id){d[p*4+3]=255;const x=p%W,y=(p/W)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  mctx.putImageData(maskData,0,0);Object.assign(cur,{id,x0,y0,x1:x1+1,y1:y1+1})}
 if(!st.highlight){OV.style.opacity=0;return}
 octx.globalCompositeOperation='source-over';octx.clearRect(0,0,E.W,E.H);octx.drawImage(M,0,0);octx.globalCompositeOperation='source-in';octx.fillStyle='rgba(127,224,195,.5)';octx.fillRect(0,0,E.W,E.H);octx.globalCompositeOperation='source-over';
 OV.style.opacity=1;clearTimeout(fadeT);if(!st.locked)fadeT=setTimeout(()=>OV.style.opacity=0,700)};

/* ================= HISTORY: tile before-images, swapped on undo/redo ================= */
const T=256,hist={u:[],r:[],max:60,sync(){$('#undo').disabled=!this.u.length;$('#redo').disabled=!this.r.length}};
const saveTiles=(x,y,w,h)=>{for(let ty=Math.floor(y/T);ty<=Math.floor((y+h-1)/T);ty++)for(let tx=Math.floor(x/T);tx<=Math.floor((x+w-1)/T);tx++){const k=tx+','+ty;if(cs.tiles.has(k))continue;
 const x0=tx*T,y0=ty*T,t={x:x0,y:y0,w:Math.min(T,E.W-x0),h:Math.min(T,E.H-y0)};t.d=cs.ctx.getImageData(x0,y0,t.w,t.h);cs.tiles.set(k,t)}};
const swap=e=>{e.tiles.forEach(t=>{const c=e.ctx.getImageData(t.x,t.y,t.w,t.h);e.ctx.putImageData(t.d,t.x,t.y);t.d=c})};
CS.undo=()=>{const e=hist.u.pop();if(!e)return;e.undo();hist.r.push(e);hist.sync();CS.layersUI&&CS.layersUI();CS.dirty()};
CS.redo=()=>{const e=hist.r.pop();if(!e)return;e.redo();hist.u.push(e);hist.sync();CS.layersUI&&CS.layersUI();CS.dirty()};

const rgba=(h,a)=>{const n=parseInt(h.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`};
/* ================= PAINT PIPELINE =================
 Every brush (including future ones) draws only into the scratch canvas S. S is then cut by the region mask M
 (destination-in, same integer rect, 1:1) and only the cut result is merged into the stroke layer TC (or, for erasing,
 subtracted from the paint layer). On pointer-up TC is cut by M a second time and merged into the paint layer at the
 stroke opacity. The brush itself never has access to PC, so a brush cannot bypass the mask. Stroke-level opacity means
 overlapping dabs inside one stroke do not stack beyond the chosen opacity. */
CS.clipRect=r=>{let x0=r.x0,y0=r.y0,x1=r.x1,y1=r.y1;if(maskOn){x0=Math.max(x0,cur.x0);y0=Math.max(y0,cur.y0);x1=Math.min(x1,cur.x1);y1=Math.min(y1,cur.y1)}
 x0=Math.max(0,Math.floor(x0));y0=Math.max(0,Math.floor(y0));x1=Math.min(E.W,Math.ceil(x1));y1=Math.min(E.H,Math.ceil(y1));return x1>x0&&y1>y0?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null};
const cut=(x,y,w,h)=>{if(maskOn){sctx.globalCompositeOperation='destination-in';sctx.drawImage(M,x,y,w,h,x,y,w,h);sctx.globalCompositeOperation='source-over'}};
CS.stamp=(rect,fn)=>{const c=CS.clipRect(rect);if(!c)return;const{x,y,w,h}=c;
 sctx.globalCompositeOperation='source-over';sctx.clearRect(x,y,w,h);fn(sctx);cut(x,y,w,h);
 if(cs.erase){saveTiles(x,y,w,h);pctx.save();pctx.globalCompositeOperation='destination-out';pctx.drawImage(S,x,y,w,h,x,y,w,h);pctx.restore()}
 else{tctx.drawImage(S,x,y,w,h,x,y,w,h);const b=cs.bb;cs.bb=b?{x:Math.min(b.x,x),y:Math.min(b.y,y),x1:Math.max(b.x1,x+w),y1:Math.max(b.y1,y+h)}:{x,y,x1:x+w,y1:y+h}}};
CS.commit=()=>{const b=cs.bb;if(!b)return;const x=b.x,y=b.y,w=b.x1-b.x,h=b.y1-b.y;saveTiles(x,y,w,h);
 sctx.globalCompositeOperation='source-over';sctx.clearRect(x,y,w,h);sctx.drawImage(TC,x,y,w,h,x,y,w,h);cut(x,y,w,h);
 pctx.save();pctx.globalAlpha=cs.op;pctx.globalCompositeOperation=cs.blend;pctx.drawImage(S,x,y,w,h,x,y,w,h);pctx.restore();tctx.clearRect(x,y,w,h);cs.bb=null};
/* Stroke path: smoothed (quadratic midpoint curve), interpolated, then turned into evenly spaced dabs. Pressure scales size and opacity,
   tilt (pen only) widens and lightens the mark, each by the amounts in the brush's own settings. */
CS.seg=(a,b,pa,pb,acc)=>{const B=CS.brushes[st.tool],S_=CS.bset(st.tool),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),dabs=acc||[],dir=len>.01?Math.atan2(dy,dx):(cs.dir||0);if(len>.01)cs.dir=dir;let pos=cs.rest;
 const ex=Math.pow(2,((S_.pcurve??.5)-.5)*2),tw=B.ownTilt?0:cs.tilt*S_.tilt; // pressure curve: <0.5 = light touch reaches full strength sooner, >0.5 = needs more pressure
 while(pos<=len){const t=len?pos/len:0,p=Math.pow(Math.max(0,pa+(pb-pa)*t),ex),x=a.x+dx*t,y=a.y+dy*t;
  let r=st.size*(B.sizeMul||1)*(1-S_.ps+S_.ps*p)*(1+tw)/2;r=Math.max(.6,r);const am=clamp((1-S_.po+S_.po*p)*(1-tw*.4),0,1);
  dabs.push([x,y,r,am,p,dir]);pos+=Math.max(1,r*2*S_.sp)}
 cs.rest=pos-len;if(!acc)CS.flush(dabs)};
CS.flush=dabs=>{if(!dabs.length)return;const B=CS.brushes[st.tool],S_=CS.bset(st.tool);
 if(B.kind==='blur'){dabs.forEach(d=>CS.fxBlur(d,S_));return}if(B.kind==='smudge'){dabs.forEach(d=>{CS.fxSmudge(d,S_);if(B.alsoBlur)CS.fxBlur(d,{...S_,flow:S_.flow*.6})});return}
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const reach=B.reach||1,sp=S_.sp,P0=cs.pd;dabs.forEach(d=>{const pad=d[2]*reach+d[2]*2*sp*2+6;x0=Math.min(x0,d[0]-pad);y0=Math.min(y0,d[1]-pad);x1=Math.max(x1,d[0]+pad);y1=Math.max(y1,d[1]+pad)});if(P0){x0=Math.min(x0,P0[0]-8);y0=Math.min(y0,P0[1]-8);x1=Math.max(x1,P0[0]+8);y1=Math.max(y1,P0[1]+8)}
 const stt=cs.bstate;CS.stamp({x0,y0,x1,y1},c=>dabs.forEach(d=>{const prev=cs.pd||[d[0],d[1]];stt.dist+=Math.hypot(d[0]-prev[0],d[1]-prev[1]);
  B.dab(c,d[0],d[1],d[2],st.color,{flow:S_.flow*d[3],hard:S_.hard,dens:S_.dens,tex:S_.tex,dir:d[5],tilt:cs.tilt,tl:cs.tilt*S_.tilt,az:cs.az,press:d[4],prev,state:stt,n:Math.round(S_.strands),taper:S_.taper,wobble:S_.wobble,vary:S_.vary,ang:S_.ang,cross:S_.cross});stt.n++;cs.pd=[d[0],d[1]]}))};
CS.toImg=e=>{const r=stage.getBoundingClientRect(),px=e.clientX-r.left-view.x,py=e.clientY-r.top-view.y,c=Math.cos(view.a),s=Math.sin(view.a);return{x:(px*c+py*s)/view.s,y:(-px*s+py*c)/view.s}};
CS.toClient=(ix,iy)=>{const r=stage.getBoundingClientRect(),ux=ix*view.s,uy=iy*view.s,c=Math.cos(view.a),s=Math.sin(view.a);return[r.left+view.x+ux*c-uy*s,r.top+view.y+ux*s+uy*c]};
CS.rotate=(da,cx,cy)=>{const r=stage.getBoundingClientRect();cx=cx??r.width/2;cy=cy??r.height/2;const vx=view.x-cx,vy=view.y-cy,c=Math.cos(da),s=Math.sin(da);view.x=cx+vx*c-vy*s;view.y=cy+vx*s+vy*c;view.a+=da;place()};
const pressOf=e=>e.pointerType==='pen'?(e.pressure||.5):1,tiltOf=e=>e.pointerType==='pen'?Math.min(1,Math.hypot(e.tiltX||0,e.tiltY||0)/75):0,azOf=e=>e.pointerType==='pen'&&(e.tiltX||e.tiltY)?Math.atan2(e.tiltY||0,e.tiltX||0):0;
CS.begin=e=>{const p=CS.toImg(e),B=CS.brushes[st.tool];maskOn=false;
 if(CS.cropMode){cs={crop:true,pid:e.pointerId,tiles:new Map(),start:p,last:p,raw:p};return}
 if(B.kind==='pick'){CS.pick(p);cs={pick:true,pid:e.pointerId,tiles:new Map(),raw:p,last:p};return}
 if(B.kind==='redit'){CS.editBegin(e,p);return}
 if(!E.lab){status('Still detecting regions…');return}
 if(LY.active.locked||!LY.active.visible){status(LY.active.locked?'This layer is locked.':'This layer is hidden.');return}
 if(st.mode==='region'||st.tool==='fill'||st.tool==='gradient'){const id=st.locked&&cur.id?cur.id:CS.regionAt(p.x,p.y);if(!id)return;CS.select(id);maskOn=true}
 const pr=pressOf(e);
 cs={tiles:new Map(),pid:e.pointerId,last:p,rest:0,pr,tilt:tiltOf(e),az:azOf(e),bstate:{dist:0,n:0},pd:null,bb:null,erase:B.kind==='erase',effect:B.kind==='blur'||B.kind==='smudge',blend:B.blend||'source-over',op:st.opacity,fill:st.tool==='fill',gradient:st.tool==='gradient',ctx:pctx,layer:LY.active,s:p,m:p,raw:p,sm:null};
 TC.style.opacity=cs.op*LY.active.opacity;TC.style.mixBlendMode=cs.blend==='multiply'?'multiply':'normal';
 if(cs.fill){CS.doFill(p);CS.end();return}
 if(cs.gradient){cs.g0=p;cs.g1=p;return}
 CS.seg(p,p,pr,pr)};
CS.move=e=>{const p=CS.toImg(e),pr=pressOf(e),sm=CS.bset(st.tool).smooth;if(cs.crop){CS.cropMove(p);return}if(cs.pick){CS.pick(p);return}if(cs.redit){CS.editMove(p);return}if(cs.gradient){cs.g1=p;CS.gradGuide(cs.g0,p);return}cs.tilt=tiltOf(e);cs.az=azOf(e);
 if(!sm||cs.fill){CS.seg(cs.last,p,cs.pr,pr);cs.last=p}
 else{const k=1-.85*sm,s=cs.s,ns={x:s.x+(p.x-s.x)*k,y:s.y+(p.y-s.y)*k},mid={x:(s.x+ns.x)/2,y:(s.y+ns.y)/2},m0=cs.m,n=Math.max(1,Math.ceil(Math.hypot(mid.x-m0.x,mid.y-m0.y)/3));let prev=cs.last;const acc=[];
  for(let i=1;i<=n;i++){const t=i/n,q={x:(1-t)*(1-t)*m0.x+2*t*(1-t)*s.x+t*t*mid.x,y:(1-t)*(1-t)*m0.y+2*t*(1-t)*s.y+t*t*mid.y};CS.seg(prev,q,cs.pr+(pr-cs.pr)*(i-1)/n,cs.pr+(pr-cs.pr)*i/n,acc);prev=q}
  CS.flush(acc);cs.last=prev;cs.m=mid;cs.s=ns}
 cs.pr=pr;cs.raw=p};
CS.end=()=>{if(!cs)return;if(cs.crop){CS.cropEnd();cs=null;return}if(cs.pick){cs=null;return}if(cs.redit){CS.editEnd();return}if(cs.gradient){CS.doGradient();CS.gradGuide();cs.fill=true}
 if(!cs.fill&&cs.raw&&(cs.last.x!==cs.raw.x||cs.last.y!==cs.raw.y)){CS.seg(cs.last,cs.raw,cs.pr,cs.pr);cs.last=cs.raw} // flush the smoothing lag to the final pointer position
 if(!cs.fill&&!cs.erase&&!cs.effect)CS.commit();
 if(dbg.on||CS.forceMod){dbg.mod.fill(0);dbg.lastId=cur.id;cs.tiles.forEach(t=>{const n=pctx.getImageData(t.x,t.y,t.w,t.h).data,o=t.d.data;for(let j=0;j<t.h;j++)for(let i=0;i<t.w;i++){const k=(j*t.w+i)*4;if(n[k]!==o[k]||n[k+1]!==o[k+1]||n[k+2]!==o[k+2]||n[k+3]!==o[k+3])dbg.mod[(t.y+j)*E.W+t.x+i]=1}});if(dbg.on)CS.debugDraw()}
 if(cs.tiles.size){const en=cs;en.undo=en.redo=()=>swap(en);hist.u.push(en);while(hist.u.length>hist.max)hist.u.shift();hist.r=[];hist.sync();CS.dirty();CS.onPaint&&CS.onPaint()}cs=null;maskOn=false;TC.style.opacity=1;TC.style.mixBlendMode='normal'};
CS.cancel=()=>{if(!cs)return;if(cs.pick||cs.redit||cs.crop){cs=null;return}if(cs.gradient){CS.gradGuide();cs=null;maskOn=false;return}if(cs.erase||cs.effect||cs.fill)swap(cs);else if(cs.bb){tctx.clearRect(cs.bb.x,cs.bb.y,cs.bb.x1-cs.bb.x,cs.bb.y1-cs.bb.y)}cs=null;maskOn=false;TC.style.mixBlendMode='normal'};

/* ================= DEBUG VIEW =================
 blue = selected region (label map) · yellow = region and actual clip mask M disagree · green = pixels the last stroke changed
 inside the region · RED = pixels the last stroke changed OUTSIDE the region or outside the clip mask (a leak). */
CS.debugDraw=()=>{const W=E.W,H=E.H,id=dbg.lastId||cur.id,m=mctx.getImageData(0,0,W,H).data,im=new ImageData(W,H),d=im.data;let leaks=0,mod=0;
 for(let p=0;p<W*H;p++){const reg=E.lab[p]===id&&id>0,clip=m[p*4+3]>0,md=dbg.mod[p];let r=0,g=0,b=0,a=0;
  if(md){mod++;if(reg&&clip){g=220;b=90;a=210}else{r=255;b=60;a=255;leaks++}}else if(reg!==clip){r=255;g=220;a=200}else if(reg){r=60;g=120;b=255;a=90}
  d[p*4]=r;d[p*4+1]=g;d[p*4+2]=b;d[p*4+3]=a}
 DBG.getContext('2d').putImageData(im,0,0);DBG.style.display='';return{leaks,mod}};

/* ================= VIEW & INPUT ================= */
const place=()=>world.style.transform=`translate(${view.x}px,${view.y}px) rotate(${view.a}rad) scale(${view.s})`;
CS.fit=()=>{if(!E.W)return;const r=stage.getBoundingClientRect();view.a=0;view.s=Math.min(r.width/E.W,r.height/E.H)*.95;view.x=(r.width-E.W*view.s)/2;view.y=(r.height-E.H*view.s)/2;place()};
CS.zoom=(f,cx,cy)=>{const r=stage.getBoundingClientRect();cx=cx??r.width/2;cy=cy??r.height/2;const s=Math.max(.05,Math.min(20,view.s*f));view.x=cx-(cx-view.x)*s/view.s;view.y=cy-(cy-view.y)*s/view.s;view.s=s;place()};
const ptr=new Map();let nav=null,space=false;
const grp=()=>{const r=stage.getBoundingClientRect(),a=[...ptr.values()].filter(p=>nav.ids.has(p.id));if(!a.length)return null;
 return{cx:a.reduce((s,p)=>s+p.x,0)/a.length-r.left,cy:a.reduce((s,p)=>s+p.y,0)/a.length-r.top,d:a.length>1?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0,ang:a.length>1?Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x):0}};
const startNav=()=>{nav={ids:new Set([...ptr.keys()].filter(k=>ptr.get(k).t==='touch'||ptr.get(k).t==='mouse'))};nav.g=grp()};
stage.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.cs-pn,.cs-modebar,#unfocus'))return; // UI panels live inside the stage: never treat their taps as canvas input
 try{stage.setPointerCapture(e.pointerId)}catch(_){}ptr.set(e.pointerId,{id:e.pointerId,x:e.clientX,y:e.clientY,t:e.pointerType});
 const touches=[...ptr.values()].filter(p=>p.t==='touch').length;
 if(e.pointerType==='touch'&&touches>=2){CS.cancel();startNav();return}
 if((e.pointerType==='touch'&&st.pencilOnly)||e.button===1||e.button===2||space){startNav();return}
 if(E.W&&e.button<=0)CS.begin(e)});
stage.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;
 if(nav&&nav.ids.has(e.pointerId)){const g=grp(),o=nav.g;if(g&&o){view.x+=g.cx-o.cx;view.y+=g.cy-o.cy;if(g.d&&o.d){CS.zoom(g.d/o.d,g.cx,g.cy);if(st.rotate2)CS.rotate(g.ang-o.ang,g.cx,g.cy)}else place();nav.g=g}return}
 if(cs&&cs.pid===e.pointerId){const l=e.getCoalescedEvents?e.getCoalescedEvents():[];(l.length?l:[e]).forEach(CS.move)}});
const up=e=>{ptr.delete(e.pointerId);if(cs&&cs.pid===e.pointerId)CS.end();if(nav){nav.ids.delete(e.pointerId);if(nav.ids.size)nav.g=grp();else nav=null}};
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',e=>{if(cs&&cs.pid===e.pointerId)CS.cancel();up(e)});
stage.addEventListener('contextmenu',e=>e.preventDefault());
stage.addEventListener('wheel',e=>{e.preventDefault();const r=stage.getBoundingClientRect();CS.zoom(e.deltaY<0?1.12:1/1.12,e.clientX-r.left,e.clientY-r.top)},{passive:false});
addEventListener('keydown',e=>{if(e.code==='Space')space=true;if((e.metaKey||e.ctrlKey)&&e.key==='z'){e.preventDefault();e.shiftKey?CS.redo():CS.undo()}});
addEventListener('keyup',e=>{if(e.code==='Space')space=false});
addEventListener('resize',CS.fit);
