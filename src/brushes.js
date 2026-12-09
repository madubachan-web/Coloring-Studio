
/* ================= STAGE 3: BRUSH ENGINE =================
 Every brush is one registry entry: {label, group, kind, def (default settings), controls (settings it uses), blend, opa, sizeMul, dab(ctx,x,y,r,color,o)}.
 kind 'paint'  : dab() draws ONLY into scratch S; the Stage 1 pipeline cuts it by the region mask and merges it into the stroke layer.
 kind 'erase'  : dab() draws the erase shape into S; cut by the mask, then subtracted from the active layer.
 kind 'blur' / 'smudge' : pixel effects. They read the active layer, compute new pixels ONLY for positions inside the region mask
                 (and using ONLY colors that lie inside the mask), and replace exactly those pixels. Nothing else is written.
 `o` = {flow (already scaled by pressure), hard, dens, tex, dir (stroke angle), tilt, press}. A new brush = add an entry here. */
const rnd=Math.random,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rgbOf=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]};
const shade=(h,f,a)=>{const[r,g,b]=rgbOf(h);return`rgba(${clamp(r*f,0,255)|0},${clamp(g*f,0,255)|0},${clamp(b*f,0,255)|0},${a})`};
const soft=(c,x,y,r,col,a,h)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba(col,a));g.addColorStop(clamp(h,.01,.98),rgba(col,a*.85));g.addColorStop(1,rgba(col,0));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)};
const disc=(c,x,y,r,col,a)=>{c.fillStyle=rgba(col,a);c.beginPath();c.arc(x,y,r,0,7);c.fill()};
// Paper grain: fixed noise, colored per (color,texture) and anchored to canvas coordinates, so texture does not slide with the brush.
const GN=(()=>{const n=new Float32Array(65536);let s=4242;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<65536;i++)n[i]=r()*.6;
 for(let by=0;by<64;by++)for(let bx=0;bx<64;bx++){const v=r()*.4;for(let y=0;y<4;y++)for(let x=0;x<4;x++)n[(by*4+y)*256+bx*4+x]+=v}return n})();
const gcache=new Map();
CS.gpat=(col,tex)=>{const k=col+'|'+tex.toFixed(2);let p=gcache.get(k);if(p)return p;if(gcache.size>24)gcache.clear();const c=mk(256,256),x=c.getContext('2d'),im=x.createImageData(256,256),[R,G,B]=rgbOf(col);
 for(let i=0;i<65536;i++){im.data[i*4]=R;im.data[i*4+1]=G;im.data[i*4+2]=B;im.data[i*4+3]=clamp(1-tex*(1-GN[i])*1.7,0,1)*255}x.putImageData(im,0,0);p=sctx.createPattern(c,'repeat');gcache.set(k,p);return p};
const gdab=(c,x,y,r,col,a,tex,soften)=>{c.save();c.fillStyle=CS.gpat(col,tex);c.globalAlpha=clamp(a*(soften?.45:1),0,1);c.beginPath();c.arc(x,y,r,0,7);c.fill();
 if(soften){c.globalAlpha=clamp(a*.55,0,1);c.beginPath();c.arc(x,y,r*.7,0,7);c.fill()}c.restore()};
const gauss=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.2832*rnd());
const bristles=(c,x,y,r,col,o,n,jit,alpha,wid)=>{const ang=o.dir||0,ca=Math.cos(ang),sa=Math.sin(ang);
 for(let i=0;i<n;i++){const off=(rnd()*2-1)*r*.95,ox=x-sa*off,oy=y+ca*off,len=r*(.45+rnd()*.5),w=Math.max(.7,r*(wid+.08*rnd()));c.fillStyle=shade(col,1+(rnd()-.5)*jit,alpha);c.beginPath();c.ellipse(ox,oy,len,w,ang,0,7);c.fill()}};
const D=o=>Object.assign({flow:1,hard:.5,dens:.5,tex:.4,smooth:0,ps:.65,po:0,tilt:0,amount:6,sp:.12,pcurve:.5,ang:45,cross:0,strands:8,taper:.5,wobble:.3,vary:.15},o);
const common=['flow','sp','smooth','ps','po'];
CS.brushes={
 brush:{label:'Basic Brush',group:'Basic',kind:'paint',def:D({flow:.5,hard:.3}),controls:['flow','hard',...common.slice(1)],dab:(c,x,y,r,col,o)=>soft(c,x,y,r,col,.6*o.flow,o.hard)},
 finepen:{label:'Fine Pen',group:'Basic',kind:'paint',def:D({sp:.05,smooth:.5,ps:1}),controls:['flow',...common.slice(1)],dab:(c,x,y,r,col,o)=>disc(c,x,y,r,col,o.flow)},
 softbrush:{label:'Soft Brush',group:'Basic',kind:'paint',def:D({flow:.5,hard:.05,sp:.1}),controls:['flow','hard',...common.slice(1)],dab:(c,x,y,r,col,o)=>soft(c,x,y,r,col,.5*o.flow,o.hard)},
 hardbrush:{label:'Hard Brush',group:'Basic',kind:'paint',def:D({flow:.85,hard:.9}),controls:['flow',...common.slice(1)],dab:(c,x,y,r,col,o)=>{disc(c,x,y,r,col,o.flow*.9);disc(c,x,y,Math.max(.5,r-1),col,o.flow*.1)}},
 pencil:{label:'Pencil',group:'Basic',kind:'paint',def:D({flow:.7,dens:.5,tilt:.6,sp:.2}),controls:['flow','dens','tilt',...common.slice(1)],
  dab:(c,x,y,r,col,o)=>{c.fillStyle=rgba(col,.35*o.flow+.1);const n=Math.min(500,Math.round(r*r*.35*(.4+o.dens*1.2))+7),gr=clamp(r*.14,.6,1.6);for(let i=0;i<n;i++){const a=rnd()*6.3,d=Math.sqrt(rnd())*r;c.beginPath();c.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,gr,0,7);c.fill()}}},
 mechpencil:{label:'Mech. Pencil',group:'Basic',kind:'paint',sizeMul:.35,def:D({flow:.9,tex:.2,sp:.1,smooth:.3,ps:.3}),controls:['flow','tex',...common.slice(1)],dab:(c,x,y,r,col,o)=>gdab(c,x,y,r,col,.9*o.flow,o.tex,false)},
 marker:{label:'Marker',group:'Basic',kind:'paint',def:D({sp:.1}),controls:['flow',...common.slice(1)],dab:(c,x,y,r,col,o)=>disc(c,x,y,r,col,o.flow)},
 highlighter:{label:'Highlighter',group:'Basic',kind:'paint',blend:'multiply',opa:.5,def:D({sp:.06,ps:0}),controls:['flow','sp','smooth'],dab:(c,x,y,r,col,o)=>{c.fillStyle=rgba(col,o.flow);c.fillRect(x-r,y-r*.45,2*r,r*.9)}},
 watercolor:{label:'Watercolor',group:'Artistic',kind:'paint',blend:'multiply',opa:.6,def:D({flow:.4,hard:.5,tex:.45,sp:.07,smooth:.4,ps:.4,po:.4}),controls:['flow','hard','tex',...common.slice(1)],
  dab:(c,x,y,r,col,o)=>{const a=.3*o.flow,e=1+o.hard*1.3,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba(col,a*.55));g.addColorStop(.7,rgba(col,a*.8));g.addColorStop(.93,rgba(col,clamp(a*e,0,1)));g.addColorStop(1,rgba(col,0));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
   if(o.tex>0)gdab(c,x,y,r*.95,col,.35*o.flow*o.tex+.02,.85,true)}},
 oil:{label:'Oil Paint',group:'Artistic',kind:'paint',def:D({flow:.85,dens:.6,sp:.1,smooth:.3}),controls:['flow','dens',...common.slice(1)],dab:(c,x,y,r,col,o)=>bristles(c,x,y,r,col,o,Math.round(5+o.dens*18),.32,.6*o.flow,.05)},
 acrylic:{label:'Acrylic',group:'Artistic',kind:'paint',def:D({flow:.95,dens:.4,sp:.1,smooth:.25}),controls:['flow','dens',...common.slice(1)],dab:(c,x,y,r,col,o)=>bristles(c,x,y,r,col,o,Math.round(3+o.dens*9),.1,.8*o.flow,.1)},
 charcoal:{label:'Charcoal',group:'Artistic',kind:'paint',def:D({flow:.8,tex:.75,tilt:.8,sp:.15}),controls:['flow','tex','tilt',...common.slice(1)],dab:(c,x,y,r,col,o)=>gdab(c,x,y,r,col,.7*o.flow,o.tex,true)},
 chalk:{label:'Chalk',group:'Artistic',kind:'paint',def:D({flow:.9,tex:.6,tilt:.5,sp:.14}),controls:['flow','tex','tilt',...common.slice(1)],dab:(c,x,y,r,col,o)=>gdab(c,x,y,r,col,.85*o.flow,o.tex,false)},
 pastel:{label:'Pastel',group:'Artistic',kind:'paint',def:D({flow:.7,tex:.35,tilt:.4,sp:.12}),controls:['flow','tex','tilt',...common.slice(1)],dab:(c,x,y,r,col,o)=>gdab(c,x,y,r,col,.6*o.flow,o.tex,true)},
 crayon:{label:'Crayon',group:'Artistic',kind:'paint',def:D({flow:.9,tex:.55,sp:.2}),controls:['flow','tex',...common.slice(1)],dab:(c,x,y,r,col,o)=>gdab(c,x,y,r,col,.8*o.flow,o.tex,false)},
 ink:{label:'Ink',group:'Artistic',kind:'paint',def:D({sp:.05,smooth:.65,ps:1}),controls:['flow',...common.slice(1)],dab:(c,x,y,r,col,o)=>disc(c,x,y,r,col,o.flow)},
 airbrush:{label:'Airbrush',group:'Artistic',kind:'paint',def:D({flow:.6,dens:.6,sp:.1}),controls:['flow','dens',...common.slice(1)],
  dab:(c,x,y,r,col,o)=>{const n=Math.min(400,Math.round(r*r*.05*(.3+o.dens*1.4))+6);for(let i=0;i<n;i++){let dx=gauss()*r*.42,dy=gauss()*r*.42;const d=Math.hypot(dx,dy);if(d>r){dx*=r/d;dy*=r/d}c.fillStyle=rgba(col,(.25+rnd()*.35)*o.flow);c.beginPath();c.arc(x+dx,y+dy,.5+rnd()*.7,0,7);c.fill()}}},
 softair:{label:'Soft Airbrush',group:'Artistic',kind:'paint',def:D({flow:.5,hard:0,sp:.05}),controls:['flow',...common.slice(1)],dab:(c,x,y,r,col,o)=>soft(c,x,y,r,col,.18*o.flow,0)},
 eraser:{label:'Eraser',group:'Effects',kind:'erase',def:D({flow:1,hard:.8,sp:.1}),controls:['flow','hard',...common.slice(1)],dab:(c,x,y,r,col,o)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(0,0,0,${o.flow})`);g.addColorStop(clamp(o.hard,.01,.98),`rgba(0,0,0,${o.flow})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}},
 blur:{label:'Blur',group:'Effects',kind:'blur',def:D({flow:.5,hard:.3,amount:6,sp:.2,ps:0,po:.6}),controls:['flow','amount','hard','sp','po']},
 smudge:{label:'Smudge',group:'Effects',kind:'smudge',def:D({flow:.55,hard:.4,sp:.12,ps:0,po:.4}),controls:['flow','hard','sp','po']},
 fill:{label:'Fill',group:'Effects',kind:'fill',def:D({}),controls:[]}};
CS.bset=k=>st.bs[k]||(st.bs[k]={...CS.brushes[k].def});

/* ---- pixel effects: blur / smudge ---- */
const inM=(x,y)=>!maskOn||maskData.data[(y*E.W+x)*4+3]>0;
const fall=(t,h)=>t<=h?1:Math.max(0,(1-t)/(1-h+1e-6));
CS.fxWrite=(c,out,cov)=>{const{x,y,w,h}=c;sctx.globalCompositeOperation='source-over';sctx.putImageData(new ImageData(out,w,h),x,y);s2ctx.putImageData(new ImageData(cov,w,h),x,y);
 if(maskOn){[sctx,s2ctx].forEach(k=>{k.globalCompositeOperation='destination-in';k.drawImage(M,x,y,w,h,x,y,w,h);k.globalCompositeOperation='source-over'})} // defense in depth: second cut by the mask canvas
 cs.ctx.save();cs.ctx.globalCompositeOperation='destination-out';cs.ctx.drawImage(S2,x,y,w,h,x,y,w,h);cs.ctx.globalCompositeOperation='source-over';cs.ctx.drawImage(S,x,y,w,h,x,y,w,h);cs.ctx.restore()};
const boxBlur=(a,w,h,C,k)=>{const t=new Float32Array(Math.max(w,h)*C),acc=new Float32Array(C);
 for(let y=0;y<h;y++){const o=y*w*C;acc.fill(0);for(let i=0;i<=Math.min(k,w-1);i++)for(let c=0;c<C;c++)acc[c]+=a[o+i*C+c];
  for(let x=0;x<w;x++){for(let c=0;c<C;c++)t[x*C+c]=acc[c];const ad=x+k+1,rm=x-k;if(ad<w)for(let c=0;c<C;c++)acc[c]+=a[o+ad*C+c];if(rm>=0)for(let c=0;c<C;c++)acc[c]-=a[o+rm*C+c]}
  for(let i=0;i<w*C;i++)a[o+i]=t[i]}
 for(let x=0;x<w;x++){acc.fill(0);const s=w*C;for(let i=0;i<=Math.min(k,h-1);i++)for(let c=0;c<C;c++)acc[c]+=a[i*s+x*C+c];
  for(let y=0;y<h;y++){for(let c=0;c<C;c++)t[y*C+c]=acc[c];const ad=y+k+1,rm=y-k;if(ad<h)for(let c=0;c<C;c++)acc[c]+=a[ad*s+x*C+c];if(rm>=0)for(let c=0;c<C;c++)acc[c]-=a[rm*s+x*C+c]}
  for(let y=0;y<h;y++)for(let c=0;c<C;c++)a[y*s+x*C+c]=t[y*C+c]}};
/* Masked (normalized) blur: color and mask are blurred together and divided, so only colors INSIDE the region contribute. */
CS.fxBlur=(d,S_)=>{const cx=Math.round(d[0]),cy=Math.round(d[1]),r=Math.max(2,Math.round(d[2])),k=Math.max(1,Math.round(S_.amount)),c=CS.clipRect({x0:cx-r,y0:cy-r,x1:cx+r+1,y1:cy+r+1});if(!c)return;
 const e=CS.clipRect({x0:c.x-k,y0:c.y-k,x1:c.x+c.w+k,y1:c.y+c.h+k}),w=e.w,h=e.h;saveTiles(c.x,c.y,c.w,c.h);const src=cs.ctx.getImageData(e.x,e.y,w,h).data,P=new Float32Array(w*h*5);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i;if(!inM(e.x+i,e.y+j))continue;const a=src[q*4+3],f=a/255;P[q*5]=src[q*4]*f;P[q*5+1]=src[q*4+1]*f;P[q*5+2]=src[q*4+2]*f;P[q*5+3]=a;P[q*5+4]=1}
 boxBlur(P,w,h,5,k);boxBlur(P,w,h,5,Math.max(1,Math.round(k*.6)));
 const out=new Uint8ClampedArray(c.w*c.h*4),cov=new Uint8ClampedArray(c.w*c.h*4),wt0=clamp(S_.flow*d[3],0,1);
 for(let j=0;j<c.h;j++)for(let i=0;i<c.w;i++){const px=c.x+i,py=c.y+j,dist=Math.hypot(px-cx,py-cy);if(dist>r||!inM(px,py))continue;const wt=wt0*fall(dist/r,S_.hard);if(wt<=0)continue;
  const q=((py-e.y)*w+(px-e.x))*5,den=P[q+4];if(den<1e-4)continue;const a0=src[((py-e.y)*w+(px-e.x))*4+3],f0=a0/255,s4=((py-e.y)*w+(px-e.x))*4;
  const o=[src[s4]*f0,src[s4+1]*f0,src[s4+2]*f0,a0],res=[0,0,0,0];for(let m=0;m<4;m++)res[m]=o[m]*(1-wt)+(P[q+m]/den)*wt;
  const a=res[3],k4=(j*c.w+i)*4;if(a>0){out[k4]=res[0]*255/a;out[k4+1]=res[1]*255/a;out[k4+2]=res[2]*255/a;out[k4+3]=a}cov[k4+3]=255}
 CS.fxWrite(c,out,cov)};
/* Smudge: a brush-sized buffer of premultiplied color is carried along the stroke. Only pixels inside the mask are ever picked up or written. */
CS.fxSmudge=(d,S_)=>{const B=CS.brushes[st.tool],gz=B.grainy?CS.noise('wax'):null,sm=cs.sm||(cs.sm={R:Math.max(2,Math.round(d[2]))}),R=sm.R,Dm=2*R+1;if(!sm.cp){sm.cp=new Float32Array(Dm*Dm*4);sm.cv=new Uint8Array(Dm*Dm)}
 const cx=Math.round(d[0]),cy=Math.round(d[1]),c=CS.clipRect({x0:cx-R,y0:cy-R,x1:cx+R+1,y1:cy+R+1});if(!c)return;saveTiles(c.x,c.y,c.w,c.h);
 const src=cs.ctx.getImageData(c.x,c.y,c.w,c.h).data,out=new Uint8ClampedArray(c.w*c.h*4),cov=new Uint8ClampedArray(c.w*c.h*4),s=clamp(S_.flow*d[3],0,.98),cp=sm.cp,cv=sm.cv;
 for(let j=0;j<c.h;j++)for(let i=0;i<c.w;i++){const px=c.x+i,py=c.y+j,dx=px-cx,dy=py-cy,dist=Math.hypot(dx,dy);if(dist>R||!inM(px,py))continue;
  const q=((dy+R)*Dm+(dx+R)),q4=q*4,k4=(j*c.w+i)*4,a=src[k4+3],f=a/255,o0=src[k4]*f,o1=src[k4+1]*f,o2=src[k4+2]*f;
  if(!cv[q]){cp[q4]=o0;cp[q4+1]=o1;cp[q4+2]=o2;cp[q4+3]=a;cv[q]=1;continue}
  const wt=s*fall(dist/R,S_.hard)*(gz?(1-S_.tex)+S_.tex*Math.min(1.6,gz[((py&255)<<8)|(px&255)]*1.8):1),r0=o0*(1-wt)+cp[q4]*wt,r1=o1*(1-wt)+cp[q4+1]*wt,r2=o2*(1-wt)+cp[q4+2]*wt,r3=a*(1-wt)+cp[q4+3]*wt;
  if(r3>0){out[k4]=r0*255/r3;out[k4+1]=r1*255/r3;out[k4+2]=r2*255/r3;out[k4+3]=r3}cov[k4+3]=255;
  cp[q4]=o0*(1-s)+cp[q4]*s;cp[q4+1]=o1*(1-s)+cp[q4+1]*s;cp[q4+2]=o2*(1-s)+cp[q4+2]*s;cp[q4+3]=a*(1-s)+cp[q4+3]*s}
 CS.fxWrite(c,out,cov)};
