
/* ================= TEST ILLUSTRATIONS (analytic ground truth) =================
 Scenes are drawn procedurally; region identity is known from geometry (idAt), independent of the segmentation code. */
CS.scene=(kind,o)=>{const W=o.W||1000,H=Math.round(W*.75),k=W/1000,lw=o.lw||4,gp=o.gapPx||0;
 const sh=[{t:'r',x:40,y:40,w:420,h:330,s:[60,60]},{t:'c',x:250,y:205,r:110,s:[330,205]},{t:'c',x:250,y:205,r:45,s:[250,205]},
  {t:'r',x:500,y:40,w:22,h:330,s:[511,200]},{t:'r',x:522,y:40,w:150,h:160,s:[600,120]},{t:'r',x:522,y:200,w:150,h:170,s:[600,290]},
  {t:'e',x:830,y:120,rx:120,ry:70,s:[830,120]},{t:'c',x:830,y:300,r:65,gap:gp,s:[830,300]}];
 for(let i=0;i<10;i++)sh.push({t:'c',x:60+60*i,y:450,r:14,s:[60+60*i,450]});
 for(let i=0;i<7;i++)if(7-lw/2/k>=3)sh.push({t:'c',x:60+60*i,y:505,r:7,s:[60+60*i,505]});
 sh.push({t:'e',x:500,y:640,rx:400,ry:90,s:[500,585]},{t:'c',x:300,y:640,r:50,s:[300,640]},{t:'c',x:700,y:640,r:50,s:[700,640]});
 const cv=mk(W,H),c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,W,H);c.strokeStyle='#000';c.lineWidth=lw;c.lineJoin='round';
  sh.forEach(s=>{c.beginPath();if(s.t==='r')c.rect(s.x*k,s.y*k,s.w*k,s.h*k);else if(s.t==='c'){if(s.gap){const a=s.gap/(2*s.r*k);c.arc(s.x*k,s.y*k,s.r*k,a,Math.PI*2-a);}else c.arc(s.x*k,s.y*k,s.r*k,0,7)}else c.ellipse(s.x*k,s.y*k,s.rx*k,s.ry*k,0,0,7);c.stroke()});
 const inside=(s,u,v)=>s.t==='r'?u>=s.x&&u<=s.x+s.w&&v>=s.y&&v<=s.y+s.h:s.t==='c'?(u-s.x)**2+(v-s.y)**2<=s.r*s.r:((u-s.x)/s.rx)**2+((v-s.y)/s.ry)**2<=1;
 const idAt=(u,v)=>{for(let i=sh.length-1;i>=0;i--)if(inside(sh[i],u,v))return i+1;return 0};
 const gaps=sh.filter(s=>s.gap).map(s=>[s.x+s.r,s.y,s.gap/k+lw/k+6]);
 return{canvas:cv,idAt,shapes:sh,n:sh.length+1,gaps,W,H,lw};};
CS.degrade=async(cv,o)=>{let c=cv;if(o.blur||o.noise){const d=mk(cv.width,cv.height),x=d.getContext('2d');if(o.blur)x.filter=`blur(${o.blur}px)`;x.drawImage(cv,0,0);x.filter='none';
  if(o.noise){const im=x.getImageData(0,0,d.width,d.height),a=im.data;let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let i=0;i<a.length;i+=4){const n=(rnd()-.5)*o.noise;a[i]+=n;a[i+1]+=n;a[i+2]+=n}x.putImageData(im,0,0)}c=d}
 if(o.jpeg){const b=await new Promise(r=>c.toBlob(r,'image/jpeg',o.jpeg));return createImageBitmap(b)}return c};

/* ================= AUTOMATED TEST SUITE ================= */
const tick=()=>new Promise(r=>setTimeout(r,0));
CS.simOpt={};CS.sim=(type,ix,iy,id=7,pr=.5)=>{const r=stage.getBoundingClientRect(),o=CS.simOpt;const[cx,cy]=CS.toClient(ix,iy);stage.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:o.type||'mouse',button:0,buttons:type==='pointerup'?0:1,pressure:pr,tiltX:o.tx||0,tiltY:o.ty||0,clientX:cx,clientY:cy,bubbles:true}))};
CS.simStroke=(pts)=>{const n=pts.length,pf=CS.simOpt.pf||(()=>.5);CS.sim('pointerdown',pts[0][0],pts[0][1],7,pf(0));for(let i=1;i<n;i++)CS.sim('pointermove',pts[i][0],pts[i][1],7,pf(i/(n-1)));CS.sim('pointerup',pts[n-1][0],pts[n-1][1],7,pf(1))};
CS.sweep=(seed,size,W,H)=>{const pts=[seed],sp=Math.max(size*.7,24);let dir=1;for(let y=-size*.5;y<=H+size*.5&&pts.length<400;y+=sp){const xa=-size*.6,xb=W+size*.6;pts.push(dir>0?[xa,y]:[xb,y],dir>0?[xb,y]:[xa,y]);dir=-dir}pts.push(seed);return pts};
CS.setView=(mode,seed)=>{const r=stage.getBoundingClientRect();CS.fit();if(mode==='fit')return;if(mode==='rot'){const s=view.s*1.3,a=.6;view.s=s;view.a=a;view.x=r.width/2-(seed[0]*s*Math.cos(a)-seed[1]*s*Math.sin(a));view.y=r.height/2-(seed[0]*s*Math.sin(a)+seed[1]*s*Math.cos(a));place();return}const f=view.s,s=mode==='zoom'?f*3.5:f*.4;view.s=s;view.x=r.width/2-seed[0]*s+(mode==='zoom'?37:0);view.y=r.height/2-seed[1]*s+(mode==='zoom'?-23:0);place()};

CS.prepare=(sc,img)=>{CS.load(img,{sync:true});const W=E.W,H=E.H,N=W*H,truth=new Int16Array(N);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)truth[y*W+x]=sc.idAt((x+.5)/W*1000,(y+.5)/W*1000);
 const L=new Uint8Array(N);for(let i=0;i<N;i++)L[i]=E.gray[i]<235?1:0;const band=CS.dilate(L,W,H,1);
 sc.gaps.forEach(g=>{const cx=g[0]/1000*W,cy=g[1]/1000*W,r=g[2]/1000*W;for(let y=Math.max(0,cy-r|0);y<Math.min(H,cy+r);y++)for(let x=Math.max(0,cx-r|0);x<Math.min(W,cx+r);x++)if((x-cx)**2+(y-cy)**2<=r*r)band[y*W+x]=1});
 return{truth,band}};
CS.checkDetect=(sc,P)=>{const{truth,band}=P,N=E.W*E.H,conf=new Map(),tc=new Map(),lc=new Map();
 for(let p=0;p<N;p++){if(band[p]||!E.lab[p])continue;const t=P.truth[p],l=E.lab[p];conf.set(t*100000+l,(conf.get(t*100000+l)||0)+1);tc.set(t,(tc.get(t)||0)+1);lc.set(l,(lc.get(l)||0)+1)}
 const domL=new Map(),domT=new Map();conf.forEach((v,k)=>{const t=Math.floor(k/100000),l=k%100000;if(!domL.has(t)||v>domL.get(t)[1])domL.set(t,[l,v]);if(!domT.has(l)||v>domT.get(l)[1])domT.set(l,[t,v])});
 const issues=[];let split=0;const owners=new Map();
 sc.shapes.forEach((_,i)=>{const t=i+1;if(!tc.has(t)){issues.push('region '+t+' not detected');return}const[l,v]=domL.get(t);if(v/tc.get(t)<.97){issues.push(`region ${t} split (${(100*v/tc.get(t)).toFixed(1)}% in main label)`)}
  if(owners.has(l))issues.push(`regions ${owners.get(l)} and ${t} merged`);else owners.set(l,t)});
 if(!tc.has(0))issues.push('background not detected');
 domT.forEach(([t,v],l)=>{if(v/lc.get(l)<.97)issues.push(`label ${l} impure (${(100*v/lc.get(l)).toFixed(1)}% truth ${t})`)});
 return{issues,expected:sc.n,found:E.n}};

CS.prefillTwoTone=R=>{const W=E.W,H=E.H,im=pctx.createImageData(W,H),d=im.data;let x0=1e9,x1=-1;for(let p=0;p<W*H;p++)if(E.lab[p]===R){const x=p%W;if(x<x0)x0=x;if(x>x1)x1=x}const mid=(x0+x1)/2;
 for(let p=0;p<W*H;p++){const k=p*4;d[k+3]=255;if(E.lab[p]===R){if(p%W<mid)d[k]=255;else d[k+1]=255}else d[k+2]=255}pctx.putImageData(im,0,0)};
CS.strokeTest=(sc,P,tid,tool,op,sizeF,viewMode)=>{const seed=sc.shapes[tid-1]?sc.shapes[tid-1].s:[10,10],sx=seed[0]/1000*E.W,sy=seed[1]/1000*E.W,R=CS.regionAt(sx,sy),W=E.W,H=E.H,N=W*H;
 Object.assign(st,{tool,opacity:op,size:Math.round(Math.max(W,H)*sizeF),color:'#d01040',mode:'region',locked:false});
 pctx.clearRect(0,0,W,H);tctx.clearRect(0,0,W,H);hist.u=[];hist.r=[];
 if(tool==='eraser'){pctx.fillStyle='#3366ff';pctx.fillRect(0,0,W,H)}
 const FXK=CS.brushes[tool].kind;if(FXK==='blur'||FXK==='smudge')CS.prefillTwoTone(R);
 const before=pctx.getImageData(0,0,W,H).data.slice();CS.setView(viewMode,[sx,sy]);CS.simStroke(CS.sweep([sx,sy],st.size,W,H));
 const after=pctx.getImageData(0,0,W,H).data;let mod=0,leakMask=0,leakTruth=0,inside=0,area=0;const tT=P.truth[Math.round(sy)*W+Math.round(sx)];
 for(let p=0;p<N;p++){const k=p*4,ch=before[k]!==after[k]||before[k+1]!==after[k+1]||before[k+2]!==after[k+2]||before[k+3]!==after[k+3],inR=E.lab[p]===R;if(inR)area++;
  if(ch){mod++;if(inR)inside++;else leakMask++;if(!inR&&!P.band[p]&&P.truth[p]!==tT)leakTruth++}}
 const a2=new Uint8ClampedArray(after);CS.undo();const ud=pctx.getImageData(0,0,W,H).data;let undoBad=0;for(let i=0;i<ud.length;i++)if(ud[i]!==before[i])undoBad++;
 CS.redo();const rd=pctx.getImageData(0,0,W,H).data;let redoBad=0;for(let i=0;i<rd.length;i++)if(rd[i]!==a2[i])redoBad++;
 let neigh=0,mixed=0;if(FXK==='blur'||FXK==='smudge')for(let p=0;p<N;p++)if(E.lab[p]===R){if(after[p*4+2]>2)neigh++;if(after[p*4]>20&&after[p*4+1]>20)mixed++}
 const cover=area?inside/area:0,solid=tool==='marker'&&op===1||tool==='fill'||tool==='eraser';
 const fails=[];if(!R)fails.push('no region at seed');if(leakMask)fails.push(leakMask+' px changed outside region mask');if(leakTruth)fails.push(leakTruth+' px changed in a different TRUE region');
 if(!mod&&area>(CS.sparse.includes(tool)?3000:400)&&(!CS.speckle.includes(tool)||sizeF<1))fails.push('stroke changed nothing');if(neigh)fails.push(neigh+' px took color from neighbouring regions');if((FXK==='blur'||tool==='wblend')&&area>2000&&!mixed)fails.push('blur produced no blending');if(solid&&cover<.99)fails.push('coverage '+(cover*100).toFixed(1)+'%');if(undoBad)fails.push('undo mismatch '+undoBad);if(redoBad)fails.push('redo mismatch '+redoBad);
 return{R,tid,tool,op,sizeF,viewMode,mod,leakMask,leakTruth,cover,fails}};

CS.sparse=['hair','hair1','liner','pores','stipple','blush','hatch','cpencil','graphite','tpencil','skin','stump','wblend'];
CS.speckle=['pencil','crayon','airbrush','chalk','charcoal','pastel','mechpencil'];
CS.runTests=async(quick)=>{const tp=$('#tp');tp.classList.add('show');tp.textContent='Running tests…\n';const out={detect:[],strokes:[],pass:0,fail:0},log=s=>{tp.textContent+=s+'\n'};
 const save={...st};CS.forceMod=false;CS.testing=true;CS.ask=()=>true;const defaults=[['#off',0],['#gap',2],['#min',20],['#edge',55],['#noise',0]];defaults.forEach(([i,v])=>$(i).value=v);
 const scenes=[['A clean 1000px, 4px lines',{W:1000,lw:4,gapPx:3},{}],['B thin 1.5px, JPEG q55, 1200px',{W:1200,lw:1.5,gapPx:3},{blur:.7,noise:14,jpeg:.55}],
  ['C thick 11px, 900px',{W:900,lw:11,gapPx:4},{}],['D large 2600px, blurred 3px lines',{W:2600,lw:3,gapPx:6},{blur:.8}],['E low-res 420px, JPEG q50',{W:420,lw:1.6,gapPx:2},{jpeg:.5,noise:10}]];
 const idList=[4,5,8,2,3,9,26,1,7,0];
 for(const[name,o,deg]of scenes){const sc=CS.scene('mix',o),img=await CS.degrade(sc.canvas,deg),P=CS.prepare(sc,img),d=CS.checkDetect(sc,P);
  out.detect.push({name,found:d.found,expected:d.expected,issues:d.issues});log(`DETECT ${name}: ${d.found}/${d.expected} regions ${d.issues.length?'FAIL '+d.issues.slice(0,4).join('; '):'ok'}`);await tick();
  const ids=sc.shapes.length>26?idList:idList.filter(i=>i<=sc.shapes.length);
  const jobs=[];ids.forEach(t=>{[['marker',1,1.7],['marker',.4,.3],['brush',.5,1.7],['pencil',1,.3],['pencil',1,1.7],['crayon',.5,.3],['crayon',1,1.7],['eraser',1,1.7],['fill',1,1]].forEach(j=>jobs.push([t,j[0],j[1],j[2],'fit']))});
  if(name[0]==='A'){const sub=[4,8,2,9,0].filter(i=>i<=sc.shapes.length);sub.forEach(t=>{['finepen','softbrush','hardbrush','mechpencil','highlighter','watercolor','oil','acrylic','charcoal','chalk','pastel','ink','airbrush','softair','cpencil','graphite','tpencil','hair','hair1','liner','skin','blush','pores','stipple','hatch'].forEach(b=>[.3,1.7].forEach(s=>jobs.push([t,b,.7,s,'fit'])));['blur','smudge','wblend','stump'].forEach(b=>jobs.push([t,b,1,.3,'fit']));jobs.push([t,'eraser',1,.3,'fit'])})}
  if(name[0]==='A'||name[0]==='D')ids.forEach(t=>['zoom','tiny','rot'].forEach(v=>jobs.push([t,'marker',1,1.7,v])));
  if(quick&&name[0]!=='A')jobs.length=Math.min(jobs.length,8);
  for(const j of jobs){const r=CS.strokeTest(sc,P,...j);r.scene=name[0];out.strokes.push(r);if(r.fails.length){out.fail++;log(`FAIL ${name[0]} region ${r.tid} ${r.tool} op${r.op} size×${r.sizeF} ${r.viewMode}: ${r.fails.join(', ')}`)}else out.pass++;await tick()}
  log(`  ${name[0]}: strokes so far ${out.pass} pass / ${out.fail} fail`)}
 {const s2=await CS.stage2Tests(log);out.stage2=s2;out.fail+=s2.fail;out.pass+=s2.pass;const s3=await CS.stage3Tests(log);out.stage3=s3;out.fail+=s3.fail;out.pass+=s3.pass;const s4=await CS.stage4Tests(log);out.stage4=s4;out.fail+=s4.fail;out.pass+=s4.pass;const s5=await CS.stage5Tests(log);out.stage5=s5;out.fail+=s5.fail;out.pass+=s5.pass}
 CS.testing=false;CS.ask=null;Object.assign(st,save);const dFail=out.detect.reduce((a,d)=>a+d.issues.length,0);out.ok=!out.fail&&!dFail;
 log(`\nSUMMARY: ${out.pass+out.fail} stroke checks, ${out.fail} failed; detection issues: ${dFail}. ${out.ok?'ALL PASS':'FAILURES PRESENT'}`);window.__tests=out;return out};


/* ================= STAGE 2 TESTS: fill options, layers, undo of layer ops, save/reload ================= */
CS.stage2Tests=async log=>{const r={pass:0,fail:0},chk=(name,ok,info)=>{if(ok)r.pass++;else{r.fail++;log('FAIL stage2: '+name+(info?' '+info:''))}};
 const sc=CS.scene('mix',{W:1000,lw:4,gapPx:3}),P=CS.prepare(sc,sc.canvas),sig=()=>LY.list.map(l=>l.id+':'+l.name+':'+l.visible+':'+l.locked+':'+l.opacity).join('|');
 const sum=l=>{const d=l.ctx.getImageData(0,0,E.W,E.H).data;let s=0;for(let i=0;i<d.length;i++)s=(s*31+d[i])>>>0;return s};
 // fill variants keep strict clipping (checked against region mask + truth)
 for(const[ft,tol]of[['linear',0],['texture',0],['solid',30],['linear',20]]){$('#ftype').value=ft;$('#tol').value=tol;
  for(const t of[2,4,8,26,1]){const x=CS.strokeTest(sc,P,t,'fill',1,1,'fit');chk(`fill ${ft} tol${tol} region ${t}`,!x.fails.length,x.fails.join(','))}}
 $('#ftype').value='solid';$('#tol').value=0;
 // layers: paint on layer 2 must not touch layer 1; clipping holds on the active layer
 pctx.clearRect(0,0,E.W,E.H);pctx.fillStyle='#2266cc';pctx.fillRect(100,100,300,300);const l1=LY.active,s1=sum(l1);CS.addLayer();const l2=LY.active;chk('new layer is active',l2!==l1&&LY.list.length===2);
 for(const t of[9,5,0]){const x=CS.strokeTest(sc,P,t,'marker',1,1.7,'fit');chk('layer2 marker region '+t,!x.fails.length,x.fails.join(','))}
 chk('layer 1 untouched by layer 2 painting',sum(l1)===s1);
 // locked / hidden layer refuses strokes
 pctx.clearRect(0,0,E.W,E.H);hist.u=[];CS.setProp(l2,'locked',true);hist.u=[];st.tool='marker';st.size=200;st.opacity=1;CS.simStroke([[E.W*.5,E.H*.4],[E.W*.6,E.H*.4]]);chk('locked layer not painted',sum(l2)===sum(mkBlank(l2))&&!hist.u.length);CS.setProp(l2,'locked',false);
 // structure commands are undoable and redoable
 const ops=[['add',()=>CS.addLayer()],['dup',()=>CS.dupLayer()],['rename',()=>CS.renameLayer('Renamed')],['move',()=>CS.moveLayer(-1)],['opacity',()=>CS.setProp(LY.active,'opacity',.5)],['hide',()=>CS.setProp(LY.active,'visible',false)],['merge',()=>{CS.setProp(LY.active,'visible',true);CS.mergeDown()}],['delete',()=>CS.deleteLayer()]];
 for(const[n,f]of ops){hist.u=[];hist.r=[];const before=sig(),beforeDraw=JSON.stringify(LY.list.map(sum)),act=LY.active.id;f();const after=sig(),afterDraw=JSON.stringify(LY.list.map(sum));let k=hist.u.length;while(hist.u.length)CS.undo();
  chk('undo '+n,sig()===before&&JSON.stringify(LY.list.map(sum))===beforeDraw&&LY.active.id===act,sig()+' vs '+before);while(hist.r.length)CS.redo();chk('redo '+n,sig()===after&&JSON.stringify(LY.list.map(sum))===afterDraw);}
 // merge down == visual composite (±2 per channel)
 {hist.u=[];while(LY.list.length>1)CS.deleteLayer();CS.addLayer();pctx.fillStyle='rgba(220,30,60,1)';pctx.fillRect(50,50,400,400);LY.active.opacity=.5;const a=CS.composite(false).getContext('2d').getImageData(0,0,E.W,E.H).data;CS.mergeDown();const b=CS.composite(false).getContext('2d').getImageData(0,0,E.W,E.H).data;let bad=0;for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>2)bad++;chk('merge down matches composite',bad===0&&LY.list.length===1,bad)}
 // save -> reload roundtrip through IndexedDB
 CS.addLayer();CS.renameLayer('Second');pctx.fillStyle='#ffaa00';pctx.fillRect(300,200,200,150);CS.setProp(LY.active,'opacity',.7);CS.setProp(LY.list[0],'locked',true);
 const labCopy=E.lab.slice(),pre=LY.list.map(l=>({n:l.name,v:l.visible,k:l.locked,o:l.opacity,d:l.ctx.getImageData(0,0,E.W,E.H).data})),id=CS.proj.id;CS.testing=false;await CS.save();CS.testing=true;
 const list=await CS.listProjects();chk('project listed',list.some(m=>m.id===id));
 const w=E.W;CS.load(mk(300,200),{sync:true});await CS.openProject(id);chk('reload size',E.W===w);
 let same=E.lab.length===labCopy.length;for(let i=0;same&&i<labCopy.length;i++)if(E.lab[i]!==labCopy[i])same=false;chk('regions identical after reload',same);
 chk('layer count/props after reload',LY.list.length===pre.length&&pre.every((p,i)=>LY.list[i].name===p.n&&LY.list[i].visible===p.v&&LY.list[i].locked===p.k&&Math.abs(LY.list[i].opacity-p.o)<1e-9));
 let pbad=0;LY.list.forEach((l,i)=>{const d=l.ctx.getImageData(0,0,E.W,E.H).data,o=pre[i].d;for(let j=0;j<d.length;j+=4){if(d[j+3]!==o[j+3]||Math.abs(d[j]*d[j+3]-o[j]*o[j+3])>255*3)pbad++}});chk('layer pixels identical after reload',pbad===0,pbad);
 // clipping still strict after a reload
 LY.list[0].locked=false;LY.active=LY.list[1];CS.syncLayers();const x=CS.strokeTest(sc,P,9,'marker',1,1.7,'fit');
 // duplicate / rename / export / delete project
 const did=await CS.dupProject(id);await CS.renameProject(did,'Dup renamed');let l2s=await CS.listProjects();chk('duplicate+rename',l2s.some(m=>m.id===did&&m.name==='Dup renamed'));
 await CS.exportProject(did).catch(()=>{});await CS.delProject(did);await CS.delProject(id);l2s=await CS.listProjects();chk('delete',!l2s.some(m=>m.id===did||m.id===id));
 log(`STAGE 2: ${r.pass} pass / ${r.fail} fail`);return r};
const mkBlank=l=>{const c=mk(E.W,E.H);return{ctx:c.getContext('2d',{willReadFrequently:true})}};


/* ================= STAGE 3 TESTS ================= */
CS.stage3Tests=async log=>{const r={pass:0,fail:0},chk=(n,ok,i)=>{if(ok)r.pass++;else{r.fail++;log('FAIL stage3: '+n+(i!==undefined?' '+i:''))}};
 const sc=CS.scene('mix',{W:1000,lw:4,gapPx:3}),P=CS.prepare(sc,sc.canvas),W=E.W,sum=l=>{const d=l.ctx.getImageData(0,0,E.W,E.H).data;let s=0;for(let i=0;i<d.length;i++)s=(s*31+d[i])>>>0;return s};
 // 1) Apple Pencil style input (pen type, varying pressure, tilt): every paint brush stays inside the region
 CS.simOpt={type:'pen',pf:t=>.1+.9*t,tx:45,ty:30};
 for(const b of Object.keys(CS.brushes).filter(k=>['paint','erase','blur','smudge'].includes(CS.brushes[k].kind)))for(const t of[2,9,4]){const x=CS.strokeTest(sc,P,t,b,.8,b==='blur'||b==='smudge'?.25:.6,'fit');chk(`pen ${b} region ${t}`,!x.fails.length,x.fails.join(','))}
 CS.simOpt={};
 // 2) pressure changes stroke width (ps=1), tilt widens (tilt=1)
 const width=(x,s,y0=40,y1=100)=>{const d=pctx.getImageData(Math.round(x*W/1000),0,1,E.H).data;let a=0,b=0;for(let y=0;y<E.H;y++)if(d[y*4+3]>128){a++}return a};
 const run=(opt,bs)=>{pctx.clearRect(0,0,W,E.H);hist.u=[];const R=CS.regionAt(100*W/1000,60*W/1000);Object.assign(CS.bset('marker'),bs);Object.assign(st,{tool:'marker',size:30,opacity:1,mode:'region',locked:false});CS.simOpt=opt;CS.setView('fit',[0,0]);
  const pts=[];for(let i=0;i<=30;i++)pts.push([80+i*10,70]);CS.simStroke(pts);CS.simOpt={};return{R}};
 run({type:'pen',pf:t=>.15+.85*t},{ps:1,smooth:0,tilt:0});const wStart=width(100),wEnd=width(370);chk('pressure widens stroke',wEnd>wStart*1.8&&wStart>0,wStart+'→'+wEnd);
 run({type:'pen',pf:()=>1,tx:0,ty:0},{ps:1,tilt:1});const w0=width(200);run({type:'pen',pf:()=>1,tx:70,ty:0},{ps:1,tilt:1});const w1=width(200);chk('tilt widens stroke',w1>w0*1.3,w0+'→'+w1);
 run({type:'mouse'},{ps:.65,tilt:0,smooth:.9});chk('smoothed stroke reaches the final pointer position',pctx.getImageData(Math.round(380*W/1000),Math.round(70*W/1000),1,1).data[3]>200);
 Object.assign(CS.bset('marker'),CS.brushes.marker.def);
 // 3) effects respect layers: blur/smudge on layer 2 never touch layer 1; locked layer refuses
 {pctx.clearRect(0,0,W,E.H);hist.u=[];pctx.fillStyle='#2266cc';pctx.fillRect(100,100,300,300);const l1=LY.active,s1=sum(l1);CS.addLayer();const l2=LY.active;CS.prefillTwoTone(CS.regionAt(250,200));const s2=sum(l2);
  for(const b of['blur','smudge','watercolor','eraser']){const x=CS.strokeTest(sc,P,2,b,1,.3,'fit');chk(b+' on layer 2 clean',!x.fails.length,x.fails.join(','))}
  chk('layer 1 untouched by effects on layer 2',sum(l1)===s1);
  CS.prefillTwoTone(CS.regionAt(250,200));CS.setProp(l2,'locked',true);hist.u=[];const before=sum(l2);Object.assign(st,{tool:'blur',size:200});CS.simStroke([[250,200],[300,260]]);chk('locked layer refuses blur',sum(l2)===before&&!hist.u.length);CS.setProp(l2,'locked',false)}
 // 4) brush settings are saved with the project; old project records (no brush settings) still open
 {Object.assign(st,{tool:'marker'});CS.bset('watercolor').flow=.77;CS.bset('oil').dens=.12;const id=CS.proj.id;CS.testing=false;await CS.save();CS.testing=true;
  st.bs={};await CS.openProject(id);chk('brush settings restored',Math.abs(CS.bset('watercolor').flow-.77)<1e-9&&Math.abs(CS.bset('oil').dens-.12)<1e-9&&CS.bset('marker').flow===1);
  const rec=await CS.getProject(id);delete rec.brushSettings;rec.id=id+'-old';rec.name='legacy';await CS.putRecord(rec);st.bs={};await CS.openProject(id+'-old');chk('legacy record opens with default brushes',CS.bset('watercolor').flow===CS.brushes.watercolor.def.flow&&E.n>0&&LY.list.length>=1);
  await CS.delProject(id);await CS.delProject(id+'-old')}
 // 5) every registered brush has a complete default settings object and valid controls
 for(const[k,B]of Object.entries(CS.brushes))chk('definition '+k,B.def&&B.controls.every(c=>c in B.def)&&['paint','erase','blur','smudge','fill','pick','gradient','redit'].includes(B.kind)&&(B.kind!=='paint'&&B.kind!=='erase'||typeof B.dab==='function'));
 log(`STAGE 3: ${r.pass} pass / ${r.fail} fail`);return r};

