
/* ================= ILLUSTRATION BRUSH COLLECTION =================
 Distinct brush behaviors (not re-skinned basics):
  • Grain brushes (colored pencil, graphite, textured pencil) use a fixed paper-grain field. Pressure sets a THRESHOLD in that field:
    light pressure only deposits pigment on the grain peaks, heavy pressure fills the valleys. Tilt turns the tip into an ellipse along the
    pen azimuth (side-of-the-lead shading), lighter and broader. Overlapping strokes layer naturally because the grain is anchored to the paper.
  • Hair brushes keep persistent strands per stroke (own lateral offset, length, width, wave phase), so strands are continuous curves that follow the path,
    start/end tapered at different places and are individually shaded.
  • Hatch brush lays parallel lines on a canvas-anchored lattice (consistent spacing between strokes), second direction fades in with pressure.
  • Skin/blush use multi-stop soft falloffs plus fine tooth; pores/stipple scatter irregular pits or deliberate dots; liner tapers in from the stroke start.
  • Blenders mix pigment (wet: smudge + gentle blur; stump: grain-modulated smudge).
 Everything still draws only into the scratch canvas, so strict region clipping applies unchanged. */
const NZK={};
CS.noise=kind=>{if(NZK[kind])return NZK[kind];const N=256,a=new Float32Array(N*N);let s=kind.length*7919+31;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 const lat=(cx,cy)=>{const g=new Float32Array(cx*cy);for(let i=0;i<g.length;i++)g[i]=r();return(x,y)=>{const u=x/N*cx,v=y/N*cy,i=Math.floor(u),j=Math.floor(v),fu=u-i,fv=v-j,su=fu*fu*(3-2*fu),sv=fv*fv*(3-2*fv),G=(a,b)=>g[((b%cy+cy)%cy)*cx+((a%cx+cx)%cx)];
   return G(i,j)*(1-su)*(1-sv)+G(i+1,j)*su*(1-sv)+G(i,j+1)*(1-su)*sv+G(i+1,j+1)*su*sv}};
 const cfg={wax:[[.2,0,0],[.45,100,100],[.35,40,40]],graphite:[[.25,0,0],[.4,40,170],[.35,12,70]],rough:[[.2,0,0],[.4,48,48],[.4,18,18]]}[kind]||[[1,0,0]];
 const fs=cfg.map(([w,cx,cy])=>[w,cx?lat(cx,cy):null]);for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const[w,f]of fs)v+=w*(f?f(x,y):r());a[y*N+x]=v}
 const idx=Uint32Array.from({length:N*N},(_,i)=>i).sort((i,j)=>a[i]-a[j]),out=new Float32Array(N*N);for(let k=0;k<idx.length;k++)out[idx[k]]=k/(idx.length-1); // rank-normalise: coverage == pressure level
 return NZK[kind]=out};
const PCACHE=new Map();
CS.grainPat=(col,level,kind,vf)=>{const lv=Math.round(clamp(level,0,1.15)*16),k=col+'|'+lv+'|'+kind+'|'+vf.toFixed(2);let p=PCACHE.get(k);if(p)return p;if(PCACHE.size>70)PCACHE.clear();
 const z=CS.noise(kind),c=mk(256,256),x=c.getContext('2d'),im=x.createImageData(256,256),[R,G,B]=rgbOf(col).map(v=>clamp(v*vf,0,255)),L=lv/16;
 for(let i=0;i<65536;i++){im.data[i*4]=R;im.data[i*4+1]=G;im.data[i*4+2]=B;im.data[i*4+3]=clamp(.5+(L-z[i])/.34,0,1)*255}x.putImageData(im,0,0);p=sctx.createPattern(c,'repeat');PCACHE.set(k,p);return p};
/* feathered: outer rings get a lower pressure threshold than the core, so the edge of a mark fades out grain-by-grain instead of ending in a hard circle */
CS.grainDab=(c,x,y,rx,ry,rot,col,level,kind,vf,ga=1,feather=true,sh=null)=>{c.save();c.globalAlpha=ga;if(sh){c.translate(sh[0],sh[1]);x-=sh[0];y-=sh[1]} /* per-stroke micro shift of the grain: a second pass fills different tooth, so layers build up */for(const[s,m]of feather?[[1,.5],[.8,.8],[.6,1.05]]:[[1,1]]){c.fillStyle=CS.grainPat(col,level*m,kind,vf);c.beginPath();c.ellipse(x,y,Math.max(.5,rx*s),Math.max(.5,ry*s),rot,0,6.2832);c.fill()}c.restore()};
const hr=(k,j)=>{const v=Math.sin(k*12.9898+j*78.233)*43758.5453;return v-Math.floor(v)};
const vfOf=(o)=>[1,1+o.vary,1-o.vary][o.state.n%3],gsOf=o=>o.state.gs||(o.state.gs=[(Math.random()-.5)*12,(Math.random()-.5)*12]);
const softE=(c,x,y,r,az,sx,sy,stops)=>{c.save();c.translate(x,y);c.rotate(az);c.scale(sx,sy);const g=c.createRadialGradient(0,0,0,0,0,r);stops.forEach(s=>g.addColorStop(s[0],s[1]));c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()};
const ctl=['tex','vary','tilt','pcurve','flow','sp','smooth','ps','po'];
const I=(k,def)=>({group:'Illustration',kind:'paint',...def});
/* pencil family */
CS.brushes.cpencil=I('cpencil',{label:'Colored Pencil',ownTilt:true,reach:4.2,def:D({flow:.85,tex:.7,tilt:.75,sp:.14,ps:.45,po:.6,smooth:.25,vary:.12,pcurve:.55}),controls:ctl,
 dab:(c,x,y,r,col,o)=>{let L=o.flow*(.28+.82*o.press);L+=(1-o.tex)*(1-L)*.7;CS.grainDab(c,x,y,r*(1+o.tl*2.6),r*(1-.45*o.tl),o.az,col,L*(1-.32*o.tl),'wax',vfOf(o),1,true,gsOf(o))}});
CS.brushes.graphite=I('graphite',{label:'Graphite Pencil',ownTilt:true,reach:5.2,def:D({flow:.7,tex:.65,tilt:.85,sp:.12,ps:.35,po:.7,smooth:.2,vary:.08,pcurve:.6}),controls:ctl,
 dab:(c,x,y,r,col,o)=>{const p=Math.pow(o.press,1.15);let L=o.flow*(.18+.95*p);L+=(1-o.tex)*(1-L)*.6;const k=o.tl;CS.grainDab(c,x,y,r*(1+k*3.8),r*(1-.55*k),o.az,col,L*(1-.5*k),'graphite',vfOf(o),1,true,gsOf(o));
  if(p>.7&&k<.35)CS.grainDab(c,x,y,r*.55,r*.55,0,col,Math.min(1.1,L*1.15),'wax',1,.7,false)}}); // burnished core under firm pressure
CS.brushes.tpencil=I('tpencil',{label:'Textured Pencil',ownTilt:true,reach:4.5,def:D({flow:.8,tex:.85,tilt:.9,sp:.14,ps:.4,po:.65,smooth:.15,vary:.18,pcurve:.5}),controls:ctl,
 dab:(c,x,y,r,col,o)=>{let L=o.flow*(.25+.85*o.press);L+=(1-o.tex)*(1-L)*.6;const j=r*.12;CS.grainDab(c,x+(Math.random()-.5)*j,y+(Math.random()-.5)*j,r*(1+o.tl*3),r*(1-.5*o.tl),o.az,col,L*(1-.4*o.tl),'rough',vfOf(o),1,true,gsOf(o))}});
/* hair */
const newStrand=(s,o,r,first,single)=>single?{u:0,w:1,a:.9,ph:Math.random()*6.28,fq:.02+Math.random()*.02,sh:1,t0:0,len:1e9,lx:null,ly:null}
 :{u:(Math.random()*2-1)*.95,w:.55+Math.random()*.9,a:.45+Math.random()*.5,ph:Math.random()*6.28,fq:.012+Math.random()*.03,sh:1+(Math.random()-.5)*2*o.vary,t0:s.dist+(first?Math.random()*r*3:Math.random()*r*.8),len:r*(5+Math.random()*9)+40,lx:null,ly:null};
const hairDab=(c,x,y,r,col,o)=>{const s=o.state,single=o.n<=1;if(!s.h){s.h=[];for(let i=0;i<Math.max(1,o.n);i++)s.h.push(newStrand(s,o,r,true,single))}
 const nx=-Math.sin(o.dir),ny=Math.cos(o.dir);c.lineCap='butt'; // butt caps: consecutive segments meet exactly, so translucent strands do not bead at the joints
 for(const h of s.h){if(!single&&s.dist>h.t0+h.len)Object.assign(h,newStrand(s,o,r,false,false));if(s.dist<h.t0){h.lx=null;continue}
  const t=single?.5:(s.dist-h.t0)/h.len,ramp=single?Math.min(1,s.dist/(r*3+10)):Math.min(1,t*5,(1-t)*5),tp=1-o.taper*(1-ramp),u=h.u+o.wobble*Math.sin(h.ph+s.dist*h.fq)*(single?.9:.45),
   px=x+nx*u*r,py=y+ny*u*r,wd=Math.max(.35,r*(single?.12:.06)*h.w*tp*(.45+.55*o.press));
  if(h.lx!==null){c.strokeStyle=shade(col,h.sh,clamp(h.a*o.flow*(.45+.55*tp),0,1));c.lineWidth=wd;c.beginPath();c.moveTo(h.lx,h.ly);c.lineTo(px,py);c.stroke()}h.lx=px;h.ly=py}};
CS.brushes.hair=I('hair',{label:'Hair Strands',reach:1.8,def:D({flow:.9,sp:.05,ps:.3,po:.3,smooth:.55,strands:10,taper:.7,wobble:.4,vary:.14,pcurve:.5}),controls:['flow','strands','taper','wobble','vary','pcurve','sp','smooth','ps','po'],dab:hairDab});
CS.brushes.hair1=I('hair1',{label:'Single Hair / Fine Strand',reach:2.2,def:D({flow:1,sp:.04,ps:.7,po:.4,smooth:.7,strands:1,taper:.85,wobble:.5,vary:0,pcurve:.45}),controls:['flow','taper','wobble','pcurve','sp','smooth','ps','po'],dab:(c,x,y,r,col,o)=>hairDab(c,x,y,r,col,{...o,n:1})});
/* fine line */
CS.brushes.liner=I('liner',{label:'Fine Liner',reach:1,def:D({flow:1,sp:.04,ps:1,po:.2,smooth:.7,taper:.6,pcurve:.45}),controls:['flow','taper','pcurve','sp','smooth','ps','po'],
 dab:(c,x,y,r,col,o)=>{const ramp=Math.min(1,o.state.dist/(r*6+8)),f=1-o.taper*(1-ramp);disc(c,x,y,Math.max(.4,r*f),col,clamp(o.flow*(.88+.12*Math.random()),0,1))}});
/* skin */
CS.brushes.skin=I('skin',{label:'Skin Shader',ownTilt:true,reach:3,def:D({flow:.35,hard:.25,tex:.3,tilt:.6,sp:.07,ps:.3,po:.85,smooth:.35,pcurve:.6}),controls:['flow','hard','tex','tilt','pcurve','sp','smooth','ps','po'],
 dab:(c,x,y,r,col,o)=>{const a=.17*o.flow,h=o.hard,sx=1+o.tl*1.7,sy=1-.4*o.tl;softE(c,x,y,r,o.az,sx,sy,[[0,rgba(col,a)],[.28+.3*h,rgba(col,a*.8)],[.58+.2*h,rgba(col,a*.38)],[.84,rgba(col,a*.1)],[1,rgba(col,0)]]);
  if(o.tex>0)CS.grainDab(c,x,y,r*.85*sx,r*.85*sy,o.az,col,.5,'wax',1,clamp(a*1.6*o.tex,0,1),false)}});
CS.brushes.blush=I('blush',{label:'Blush',opa:.6,reach:1.2,def:D({flow:.5,tex:.4,dens:.5,sp:.06,ps:.2,po:.7,smooth:.4,vary:.2,pcurve:.55}),controls:['flow','tex','dens','vary','pcurve','sp','smooth','ps','po'],
 dab:(c,x,y,r,col,o)=>{const a=.12*o.flow;softE(c,x,y,r,0,1,1,[[0,rgba(col,a)],[.35,rgba(col,a*.72)],[.7,rgba(col,a*.28)],[1,rgba(col,0)]]);
  const n=Math.round(r*.25*o.tex*(.5+o.dens));for(let i=0;i<n;i++){const t=Math.random()*6.28,d=Math.sqrt(Math.random())*r*.92;c.fillStyle=shade(col,1+(Math.random()-.5)*o.vary*2,a*(.8+2*Math.random()));c.beginPath();c.arc(x+Math.cos(t)*d,y+Math.sin(t)*d,.5+Math.random()*1.1,0,7);c.fill()}}});
CS.brushes.pores=I('pores',{label:'Skin Texture / Pores',reach:1.3,def:D({flow:.6,dens:.45,tex:.4,sp:.12,ps:.25,po:.3,vary:.22,pcurve:.5}),controls:['flow','dens','tex','vary','sp','ps','po'],
 dab:(c,x,y,r,col,o)=>{const n=Math.min(140,Math.round(r*r*.012*(.4+o.dens*1.6))+2),sg=r*.46,sz=.5+o.tex*1.6;for(let i=0;i<n;i++){let dx=gauss()*sg,dy=gauss()*sg;const d=Math.hypot(dx,dy);if(d>r){dx*=r/d;dy*=r/d}
   const dark=Math.random()<.65;c.fillStyle=shade(col,dark?1-o.vary*(.6+Math.random()):1+o.vary*(.6+Math.random()),clamp((.1+Math.random()*.42)*o.flow*(dark?1:.7),0,1));
   c.beginPath();c.ellipse(x+dx,y+dy,sz*(.6+Math.random()),sz*(.4+Math.random()*.7),Math.random()*3.14,0,7);c.fill()}}});
CS.brushes.stipple=I('stipple',{label:'Stipple Shader',reach:1.1,def:D({flow:.85,dens:.55,sp:.1,ps:.3,po:0,pcurve:.6,vary:.1}),controls:['flow','dens','vary','pcurve','sp','ps'],
 dab:(c,x,y,r,col,o)=>{const n=Math.min(220,Math.round(r*r*.03*o.dens*(.25+1.4*o.press*o.press))+1),dr=Math.max(.7,.7+r*.012);for(let i=0;i<n;i++){const t=Math.random()*6.28,d=Math.sqrt(Math.random())*r;
   c.fillStyle=shade(col,1+(Math.random()-.5)*o.vary*2,clamp(o.flow*(.55+.45*Math.random()),0,1));c.beginPath();c.arc(x+Math.cos(t)*d,y+Math.sin(t)*d,dr*(.75+.5*Math.random()),0,7);c.fill()}}});
/* hatching */
CS.brushes.hatch=I('hatch',{label:'Hatch / Cross-hatch',reach:1,def:D({flow:.85,dens:.55,ang:45,cross:0,wobble:.35,sp:.1,ps:.3,po:.3,smooth:.2,pcurve:.5}),controls:['flow','dens','ang','cross','wobble','pcurve','sp','smooth','ps','po'],
 dab:(c,x,y,r,col,o)=>{const th=o.ang*Math.PI/180,gap=Math.max(2.5,3+(1-o.dens)*16),layers=[th];if(o.cross>0&&o.press>=1-o.cross*.75)layers.push(th+Math.PI*.36);c.lineCap='round';
  layers.forEach((a,li)=>{const dx=Math.cos(a),dy=Math.sin(a),nx=-dy,ny=dx,pc=x*nx+y*ny,t0=x*dx+y*dy,k0=Math.floor((pc-r)/gap),k1=Math.ceil((pc+r)/gap);c.strokeStyle=rgba(col,clamp(o.flow*(.45+.55*o.press),0,1));c.lineWidth=Math.max(.5,.7+o.press*1.1);
   for(let k=k0;k<=k1;k++){const off=k*gap,dd=off-pc;if(Math.abs(dd)>=r)continue;const h=Math.sqrt(r*r-dd*dd)*(.8+.2*hr(k,li)),j=o.wobble*1.4*(hr(k+7,li)-.5);
    c.beginPath();c.moveTo(nx*off+dx*(t0-h),ny*off+dy*(t0-h)+j);c.lineTo(nx*off+dx*(t0+h),ny*off+dy*(t0+h)-j);c.stroke()}})}});
/* blenders (pixel effects) */
CS.brushes.wblend={group:'Illustration',label:'Wet Blender',kind:'smudge',alsoBlur:true,def:D({flow:.5,hard:.3,amount:3,sp:.1,ps:0,po:.4}),controls:['flow','hard','amount','sp','po']};
CS.brushes.stump={group:'Illustration',label:'Paper Stump',kind:'smudge',grainy:true,def:D({flow:.7,hard:.35,tex:.55,sp:.1,ps:0,po:.4}),controls:['flow','hard','tex','sp','po']};
CS.brushes.wblend.group=CS.brushes.stump.group='Blenders';
/* professionally configured presets */
const PS=(tool,name,settings,size,opacity)=>({id:'i-'+tool+'-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,tool,settings,size,opacity,builtin:true});
CS.presets.push(
 PS('cpencil','Light layering',{flow:.55,tex:.85,po:.8},12),PS('cpencil','Medium coverage',{flow:.8,tex:.7},12),PS('cpencil','Burnish (heavy)',{flow:1,tex:.25,pcurve:.35},14),PS('cpencil','Soft side shading',{tilt:1,flow:.6,tex:.8},22),
 PS('graphite','2H hard',{flow:.4,tex:.9,tilt:.5},8),PS('graphite','HB',{flow:.65,tex:.75},10),PS('graphite','6B soft',{flow:.95,tex:.55,tilt:.9},16),PS('graphite','Smooth shading',{flow:.5,tex:.3,tilt:1},26),
 PS('tpencil','Charcoal pencil',{tex:.95,flow:.9},14),PS('tpencil','Toothy shading',{tex:.8,tilt:1,flow:.7},28),
 PS('hair','Long wavy hair',{strands:10,wobble:.65,taper:.8},60),PS('hair','Straight silky hair',{strands:14,wobble:.1,taper:.7},52),PS('hair','Short fur',{strands:8,wobble:.35,taper:.9,sp:.04},24),PS('hair','Fine highlights',{strands:4,flow:.6,wobble:.3},40),
 PS('hair1','Flyaway strand',{wobble:.8,taper:.9},10),PS('hair1','Eyelash',{wobble:.15,taper:.95},6),PS('hair1','Eyebrow hair',{wobble:.1,taper:.8},6),
 PS('liner','Delicate 0.3',{taper:.7,smooth:.7},3),PS('liner','Contour line',{taper:.5,smooth:.6},6),PS('liner','Detail ink',{taper:.8,smooth:.8,ps:1},4),
 PS('skin','Soft contour',{flow:.3},70),PS('skin','Cheek warmth',{flow:.22,hard:.1},95),PS('skin','Deep shadow',{flow:.6,hard:.4},60),
 PS('blush','Light blush',{flow:.4},100,.5),PS('blush','Rosy blush',{flow:.75,tex:.6},130,.6),
 PS('pores','Fine pores',{dens:.4,tex:.25},40),PS('pores','Freckles',{dens:.12,tex:.9},46),
 PS('stipple','Fine stipple',{dens:.7},20),PS('stipple','Bold stipple',{dens:.4},34),
 PS('hatch','Light hatching',{ang:45,dens:.45,cross:0},28),PS('hatch','Cross-hatching',{ang:45,dens:.6,cross:1},34),PS('hatch','Dense shading',{ang:60,dens:.95,cross:.6},38),PS('hatch','Contour hatch',{ang:80,dens:.5,wobble:.7},26),
 PS('wblend','Soft color blend',{flow:.5},70),PS('wblend','Skin blend',{flow:.35,hard:.2},56),PS('stump','Paper stump',{tex:.6},30),PS('stump','Graphite smear',{flow:.85,tex:.4},38));
