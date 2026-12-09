
/* ================= ILLUSTRATION BRUSH TESTS ================= */
CS.ILL=['cpencil','graphite','tpencil','hair','hair1','liner','skin','blush','pores','stipple','hatch'];
CS.stage5Tests=async log=>{const r={pass:0,fail:0},chk=(n,ok,i)=>{if(ok)r.pass++;else{r.fail++;log('FAIL stage5: '+n+(i!==undefined?' '+i:''))}};
 const tick2=()=>new Promise(z=>setTimeout(z,0));
 const blank=()=>{const c=mk(1000,700),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1000,700);x.strokeStyle='#000';x.lineWidth=4;x.strokeRect(6,6,988,688);CS.load(c,{sync:true});CS.setView('fit',[0,0])};
 const run=(tool,o={})=>{blank();CS.selectTool(tool);st.bs[tool]={...CS.brushes[tool].def,...(o.over||{})};st.size=o.size||40;st.color=o.col||'#2a3f5f';st.opacity=1;CS.setView('fit',[0,0]);
  const x0=o.x0??150,x1=o.x1??850,y=o.y??350,pts=[];for(let k=0;k<=30;k++)pts.push(o.vert?[y,x0+(x1-x0)*k/30*.6]:[x0+(x1-x0)*k/30,y+(o.wave||0)*Math.sin(k/4)]);
  CS.simOpt={type:'pen',pf:o.pf||(()=>.8),tx:o.tx||0,ty:o.ty||0};const t0=performance.now();CS.simStroke(pts);CS.simOpt={};const ms=performance.now()-t0;
  const d=pctx.getImageData(0,0,E.W,E.H).data,W=E.W,H=E.H;let sumA=0,cnt=0,part=0,minY=1e9,maxY=-1,vx=0,vy=0,mr=0,mg=0,mb=0;
  for(let p=0;p<W*H;p++){const a=d[p*4+3];if(!a)continue;sumA+=a/255;cnt++;if(a<250)part++;const y2=(p/W)|0,x2=p%W;if(y2<minY)minY=y2;if(y2>maxY)maxY=y2;mr+=d[p*4];mg+=d[p*4+1];mb+=d[p*4+2]}
  for(let y2=1;y2<H-1;y2++)for(let x2=1;x2<W-1;x2++){const p=y2*W+x2,a=d[p*4+3];if(!a&&!d[(p+1)*4+3]&&!d[(p+W)*4+3])continue;vx+=Math.abs(d[(p+1)*4+3]-a);vy+=Math.abs(d[(p+W)*4+3]-a)}
  let vr=0;if(cnt){mr/=cnt;mg/=cnt;mb/=cnt;for(let p=0;p<W*H;p+=3){if(!d[p*4+3])continue;vr+=Math.abs(d[p*4]-mr)+Math.abs(d[p*4+1]-mg)+Math.abs(d[p*4+2]-mb)}vr/=cnt/3}
  return{sumA,cnt,part:cnt?part/cnt:0,h:maxY-minY+1,vx,vy,vr,ms,per:ms/31,mean:cnt?sumA/cnt:0}};
 // ---- registry & UI ----
 chk('illustration collection registered with controls and defaults',CS.ILL.every(k=>CS.brushes[k]&&CS.brushes[k].group==='Illustration'&&CS.brushes[k].controls.every(c=>c in CS.brushes[k].def)));
 const labels=[...$('#bk').querySelectorAll('button')].map(b=>b.textContent);chk('all illustration brushes + blenders appear in the picker',CS.ILL.every(k=>labels.includes(CS.brushes[k].label))&&labels.includes('Wet Blender')&&labels.includes('Paper Stump'));
 chk('every brush has its own rendering code (no renamed copies)',new Set(CS.ILL.map(k=>String(CS.brushes[k].dab))).size===CS.ILL.length&&CS.ILL.every(k=>!['marker','pencil','crayon','airbrush','brush'].some(b=>String(CS.brushes[b].dab)===String(CS.brushes[k].dab))));
 CS.selectTool('hatch');chk('settings show only relevant controls (hatch angle yes, strand count no)',/Hatch angle/.test($('#bp').textContent)&&!/Strand count/.test($('#bp').textContent));CS.selectTool('hair');chk('hair shows strand/waviness controls',/Strand count/.test($('#bp').textContent)&&/Waviness/.test($('#bp').textContent)&&!/Hatch angle/.test($('#bp').textContent));
 // ---- distinct behaviour: measurable features differ pairwise ----
 const F={};for(const k of[...CS.ILL,'pencil','crayon','airbrush','charcoal']){const m=run(k,{size:k==='hair1'||k==='liner'?6:k==='hatch'?36:40,wave:20,col:'#2a3f5f'});F[k]=[m.mean,m.part,m.vy/Math.max(1,m.cnt),m.vx/Math.max(1,m.cnt),m.cnt/1e4,m.vr/50];await tick2()}
 let minD=9,pair='';const ks=Object.keys(F);for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){const d=F[ks[i]].reduce((s,v,n)=>s+Math.abs(v-F[ks[j]][n]),0);if(CS.ILL.includes(ks[i])&&d<minD){minD=d;pair=ks[i]+'/'+ks[j]}if(CS.ILL.includes(ks[j])&&d<minD){minD=d;pair=ks[i]+'/'+ks[j]}}
 chk('illustration brushes are measurably different from each other and from the basics',minD>.12,minD.toFixed(3)+' '+pair);
 // ---- pressure response: light -> heavy ----
 for(const k of['cpencil','graphite','tpencil','skin','blush','pores','stipple','hatch','liner','hair','hair1']){const sz=k==='liner'||k==='hair1'?8:k==='hatch'?36:50;const lo=run(k,{size:sz,pf:()=>.18}),hi=run(k,{size:sz,pf:()=>1});chk(`pressure: ${k} heavier pressure lays down more pigment`,hi.sumA>lo.sumA*1.25,Math.round(lo.sumA)+'→'+Math.round(hi.sumA));await tick2()}
 {const a=run('cpencil',{size:30,pf:()=>.7,over:{pcurve:0}}).sumA,b2=run('cpencil',{size:30,pf:()=>.7,over:{pcurve:1}}).sumA;chk('pressure curve setting changes the response',a>b2*1.15,Math.round(a)+' vs '+Math.round(b2))}
 {const m=run('cpencil',{size:34,pf:t=>t,over:{ps:.7}});blank();CS.selectTool('cpencil');st.bs.cpencil={...CS.brushes.cpencil.def,ps:.7};st.size=34;st.color='#2a3f5f';CS.setView('fit',[0,0]);const pts=[];for(let k=0;k<=40;k++)pts.push([150+700*k/40,350]);CS.simOpt={type:'pen',pf:t=>.1+.9*t};CS.simStroke(pts);CS.simOpt={};
  const d=pctx.getImageData(0,0,E.W,E.H).data,col=x0=>{let s=0;for(let y=250;y<450;y++)for(let x=x0;x<x0+80;x++)s+=d[(y*E.W+x)*4+3]/255;return s};const a1=col(160),a2=col(480),a3=col(770);chk('light-to-heavy transition is smooth and monotonic',a1<a2&&a2<a3&&a3>a1*1.8,[a1,a2,a3].map(Math.round).join('<'))}
 // ---- tilt (Apple Pencil): broader, lighter, oriented ----
 for(const k of['cpencil','graphite','tpencil','skin']){const up=run(k,{size:24,pf:()=>.7,tx:0,ty:0,over:{tilt:1}}),tl=run(k,{size:24,pf:()=>.7,tx:0,ty:62,over:{tilt:1}});chk(`tilt: ${k} side-of-tip mark is broader and lighter`,tl.h>up.h*1.5&&tl.mean<up.mean*1.02,`${up.h}px→${tl.h}px mean ${up.mean.toFixed(2)}→${tl.mean.toFixed(2)}`);await tick2()}
 {const a=run('graphite',{size:24,pf:()=>.7,tx:70,ty:0,over:{tilt:1},y:350,wave:0}),b2=run('graphite',{size:24,pf:()=>.7,tx:0,ty:70,over:{tilt:1},y:350,wave:0});chk('tilt direction follows the pen azimuth (x-tilt widens horizontally, y-tilt vertically)',b2.h>a.h*1.3,a.h+' vs '+b2.h)}
 // ---- directional strokes ----
 {const h=run('hair',{size:70,wave:0,col:'#4a2e1b'}),hv=run('hair',{size:70,wave:0,vert:true,col:'#4a2e1b'});chk('hair strands run along the stroke (horizontal stroke: smooth along x, edges across y)',h.vy>h.vx*2.5,h.vx+' / '+h.vy);chk('hair strands follow a vertical stroke too',hv.vx>hv.vy*2.5,hv.vx+' / '+hv.vy)}
 {const hs=run('hatch',{size:60,over:{ang:0,cross:0,wobble:0}}),hv=run('hatch',{size:60,over:{ang:90,cross:0,wobble:0}});chk('hatch angle setting rotates the lines',hs.vy>hs.vx*2&&hv.vx>hv.vy*2,`ang0 ${hs.vx}/${hs.vy}  ang90 ${hv.vx}/${hv.vy}`)}
 {const a=run('hatch',{size:50,pf:()=>1,over:{ang:45,cross:0}}),c2=run('hatch',{size:50,pf:()=>1,over:{ang:45,cross:1}});chk('cross-hatch adds a second direction',c2.sumA>a.sumA*1.5,Math.round(a.sumA)+'→'+Math.round(c2.sumA));const lp=run('hatch',{size:50,pf:()=>.3,over:{ang:45,cross:.5}}),hp=run('hatch',{size:50,pf:()=>1,over:{ang:45,cross:.5}});chk('cross-hatch layer appears only under firmer pressure',hp.sumA>lp.sumA*2.2,Math.round(lp.sumA)+'→'+Math.round(hp.sumA))}
 {const s1=run('hair',{size:70,over:{strands:3}}),s2=run('hair',{size:70,over:{strands:16}});chk('strand count controls hair density',s2.sumA>s1.sumA*1.8,Math.round(s1.sumA)+'→'+Math.round(s2.sumA))}
 {const win=(x0)=>{const d=pctx.getImageData(0,0,E.W,E.H).data;let s=0;for(let y=300;y<400;y++)for(let x=x0;x<x0+40;x++)s+=d[(y*E.W+x)*4+3]/255;return s};run('liner',{size:6,pf:()=>.8,over:{taper:1}});const s1=win(152),m1=win(480);run('liner',{size:6,pf:()=>.8,over:{taper:0}});const s0=win(152),m0=win(480);chk('liner taper thins the start of the line (and only when asked)',s1<m1*.75&&s0>m0*.9,`taper1 ${Math.round(s1)}/${Math.round(m1)}  taper0 ${Math.round(s0)}/${Math.round(m0)}`)}
 // ---- grain, pigment variation, texture control ----
 {const lo=run('cpencil',{size:40,pf:()=>.7,over:{tex:.1}}),hi=run('cpencil',{size:40,pf:()=>.7,over:{tex:.95}});chk('texture intensity: grain (partial/missing coverage) increases',hi.sumA<lo.sumA*.9&&hi.part>=lo.part-.02,Math.round(lo.sumA)+'→'+Math.round(hi.sumA));
  const g=run('graphite',{size:40,pf:()=>.5,over:{tex:.9}});chk('graphite has visible grain (not a flat fill)',g.part>.35,g.part.toFixed(2))}
 {const a=run('cpencil',{size:40,pf:()=>.9,over:{vary:0},col:'#c0392b'}),b2=run('cpencil',{size:40,pf:()=>.9,over:{vary:.4},col:'#c0392b'});chk('pigment variation setting varies color across the stroke',b2.vr>a.vr*3&&b2.vr>1,a.vr.toFixed(2)+'→'+b2.vr.toFixed(2))}
 {const a=run('pores',{size:60,over:{dens:.1}}),b2=run('pores',{size:60,over:{dens:.9}});chk('pore density control',b2.cnt>a.cnt*1.8,a.cnt+'→'+b2.cnt)}
 // ---- natural layering of pigments ----
 {blank();CS.selectTool('cpencil');st.bs.cpencil={...CS.brushes.cpencil.def,tex:.8};st.size=36;st.opacity=1;st.color='#c0392b';CS.setView('fit',[0,0]);CS.simOpt={type:'pen',pf:()=>.55};const mk1=()=>{const p=[];for(let k=0;k<=24;k++)p.push([200+600*k/24,350]);return p};
  const tot=()=>{const d=pctx.getImageData(0,0,E.W,E.H).data;let s=0,red=0,blue=0;for(let i=0;i<d.length;i+=4){if(d[i+3]){s+=d[i+3]/255;if(d[i]>d[i+2]+40)red++;else if(d[i+2]>d[i]+40)blue++}}return[s,red,blue]};
  CS.simStroke(mk1());const a=tot();CS.simStroke(mk1());const b2=tot();st.color='#2471a3';CS.simStroke(mk1());const c2=tot();CS.simOpt={};
  chk('repeat strokes build up pigment (layering)',b2[0]>a[0]*1.12,Math.round(a[0])+'→'+Math.round(b2[0]));chk('a second color layers over the first (both colors present)',c2[2]>200&&c2[1]>200,c2[1]+' red / '+c2[2]+' blue')}
 // ---- blenders mix pigment inside the region only ----
 {blank();CS.selectTool('marker');st.size=70;st.opacity=1;st.color='#e74c3c';CS.setView('fit',[0,0]);CS.simOpt={};CS.simStroke([[300,300],[500,300]]);st.color='#3498db';CS.simStroke([[500,300],[700,300]]);
  const mix=()=>{const d=pctx.getImageData(0,0,E.W,E.H).data;let m=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>200&&d[i]>60&&d[i+2]>60&&d[i]<220&&d[i+2]<220)m++;return m};const before=mix();
  CS.selectTool('wblend');st.size=80;CS.simStroke([[300,300],[700,300],[300,310],[700,310]]);const after=mix();chk('wet blender creates smooth color transitions',after>before+300,before+'→'+after);
  CS.selectTool('stump');st.size=60;const a2=mix();CS.simStroke([[320,300],[680,300]]);chk('paper stump smudges pigment',mix()!==a2)}
 // ---- strict clipping for every new brush and every preset (pen input with pressure + tilt) ----
 const sc=CS.scene('mix',{W:1000,lw:4,gapPx:3}),P=CS.prepare(sc,sc.canvas);
 CS.simOpt={type:'pen',pf:q=>.15+.85*q,tx:55,ty:35};for(const k of[...CS.ILL,'wblend','stump'])for(const t of[2,9,4,0]){const x=CS.strokeTest(sc,P,t,k,.85,k==='wblend'||k==='stump'?.25:.5,'fit');chk(`pen clipping: ${k} region ${t}`,x.leakMask===0&&x.leakTruth===0&&!x.fails.some(f=>/undo|redo/.test(f)),x.fails.join(','))}CS.simOpt={};
 const presets=CS.presets.filter(p=>p.id.startsWith('i-'));chk('professional preset collection',presets.length>=30&&presets.every(p=>CS.brushes[p.tool]&&Object.keys(p.settings).every(k=>k in CS.brushes[p.tool].def)));
 CS.simOpt={type:'pen',pf:q=>.2+.8*q,tx:30,ty:20};for(const p of presets){CS.applyPreset(p);const x=CS.strokeTest(sc,P,[2,9,4][presets.indexOf(p)%3],p.tool,p.opacity||.9,Math.min(.4,p.size/1000*3),'fit');chk('preset clipping: '+p.name,x.leakMask===0&&x.leakTruth===0&&!x.fails.some(f=>/undo|redo/.test(f)),x.fails.join(','));await tick2()}CS.simOpt={};
 // layers + zoom/rotation with a new brush
 CS.addLayer();for(const v of['zoom','tiny','rot']){const x=CS.strokeTest(sc,P,4,'hair',1,.5,v);chk('hair on layer 2, view '+v,x.leakMask===0&&x.leakTruth===0,x.fails.join(','))}LY.list[0].locked=true;LY.active=LY.list[0];CS.syncLayers();hist.u=[];st.tool='cpencil';CS.setView('fit',[0,0]);CS.simStroke([[300,300],[500,300]]);chk('new brushes respect locked layers',hist.u.length===0);LY.list[0].locked=false;
 // preset user flow + persistence of new settings
 CS.selectTool('graphite');CS.bset('graphite').pcurve=.2;CS.bset('hatch').ang=123;CS.bset('hair').strands=17;const pid=CS.proj.id;CS.testing=false;await CS.save();CS.testing=true;st.bs={};await CS.openProject(pid);
 chk('new brush settings persist with the project',CS.bset('graphite').pcurve===.2&&CS.bset('hatch').ang===123&&CS.bset('hair').strands===17);await CS.delProject(pid);
 const up=await CS.savePreset('Mine');CS.bset('graphite').pcurve=.9;CS.applyPreset(up);chk('user preset for an illustration brush',CS.bset('graphite').pcurve===.2);await CS.deletePreset(up.id);
 // performance: average time per pointer move for a 30-move stroke
 {const slow=[];for(const k of CS.ILL){const m=run(k,{size:k==='hair1'||k==='liner'?8:60,pf:()=>.7,wave:20});if(m.per>45)slow.push(k+' '+m.per.toFixed(0)+'ms')}chk('brush performance (headless): every illustration brush < 45 ms per pointer move',!slow.length,slow.join(', '))}
 log(`STAGE 5: ${r.pass} pass / ${r.fail} fail`);return r};
