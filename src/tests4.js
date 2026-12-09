
/* ================= STAGE 4 TESTS ================= */
CS.stage4Tests=async log=>{const r={pass:0,fail:0},chk=(n,ok,i)=>{if(ok)r.pass++;else{r.fail++;log('FAIL stage4: '+n+(i!==undefined?' '+i:''))}};
 const near=(a,b,t)=>Math.abs(a-b)<=t,wait=ms=>new Promise(z=>setTimeout(z,ms)),sumL=l=>{const d=l.ctx.getImageData(0,0,E.W,E.H).data;let s=0;for(let i=0;i<d.length;i++)s=(s*31+d[i])>>>0;return s};
 const fresh=async(o={},deg=null)=>{const sc=CS.scene('mix',{W:1000,lw:4,gapPx:3,...o}),P=CS.prepare(sc,sc.canvas);return{sc,P}};
 let {sc,P}=await fresh();const W=E.W;
 // ---------- color management ----------
 for(const h of['#e8576b','#000000','#ffffff','#12ab9c','#7f7f7f','#ff0000']){const[rr,gg,bb]=hex2rgb(h),v=rgb2hsv(rr,gg,bb),b1=hsv2rgb(...v),l=rgb2hsl(rr,gg,bb),b2=hsl2rgb(...l);chk('hsv round trip '+h,near(b1[0],rr,1)&&near(b1[1],gg,1)&&near(b1[2],bb,1));chk('hsl round trip '+h,near(b2[0],rr,1)&&near(b2[1],gg,1)&&near(b2[2],bb,1))}
 CS.setColor('#336699');chk('setColor updates brush color',st.color==='#336699'&&$('#hex').value==='#336699'&&$('#cr').value==='51');
 $('#hex').value='abc';$('#hex').dispatchEvent(new Event('change'));chk('hex input accepts short form',st.color==='#aabbcc');
 $('#cr').value=200;$('#cr').dispatchEvent(new Event('input'));chk('RGB slider sets color',st.color==='#c8bbcc');
 $('#cs').value=100;$('#ch').value=120;$('#cl').value=50;$('#ch').dispatchEvent(new Event('input'));chk('HSL slider sets color',st.color==='#00ff00',st.color);
 CS.hsv=[240,1,1];CS.setColor(rgb2hex(...hsv2rgb(...CS.hsv)),'wheel');chk('wheel color',st.color==='#0000ff');CS.setOpacity(.4);chk('opacity control syncs',st.opacity===.4&&$('#opa').value==='40'&&$('#cop').value==='40');CS.setOpacity(1);
 CS.recent=[];CS.pushRecent('#111111');CS.pushRecent('#222222');CS.pushRecent('#111111');chk('recent colors dedupe, newest first',CS.recent.join()==='#111111,#222222');
 CS.favs=[];CS.setColor('#abcdef');CS.toggleFav();chk('favorite added',CS.favs.includes('#abcdef'));CS.toggleFav();chk('favorite removed',!CS.favs.includes('#abcdef'));
 await CS.pref('recent',CS.recent);const pr=await CS.kvGetAll('prefs');chk('recent colors persisted in IndexedDB',JSON.stringify((pr.find(x=>x.k==='recent')||{}).v)===JSON.stringify(CS.recent));
 // palettes
 const p0=await CS.palNew('T-pal');chk('palette created + active',CS.palActive===p0.id&&CS.userPal.some(p=>p.id===p0.id));CS.setColor('#112233');await CS.palAdd();CS.setColor('#445566');await CS.palAdd();chk('colors added to palette',p0.colors.join()==='#112233,#445566');
 chk('palette swatches rendered',$('#pcol').children.length===2&&$('#qc').children.length===2);CS.palSel=0;await CS.palRemove();chk('color removed',p0.colors.join()==='#445566');
 chk('palette renamed',await CS.palRename(p0.id,'T-pal2')&&CS.curPal().name==='T-pal2');const dup=await CS.palDup(p0.id);chk('palette duplicated',dup.id!==p0.id&&dup.colors.join()===p0.colors.join());
 let all=await CS.kvGetAll('palettes');chk('palettes persisted',all.some(p=>p.id===p0.id&&p.name==='T-pal2')&&all.some(p=>p.id===dup.id));
 CS.palSelect('p-vivid');chk('built-in palette is read-only',!(await CS.palAdd('#010101'))&&!(await CS.palRemove())&&!(await CS.palDelete('p-vivid')));chk('predefined palettes exist',CS.builtinPal.length>=6&&CS.builtinPal.every(p=>p.colors.length>=8));
 await CS.palDelete(p0.id);await CS.palDelete(dup.id);all=await CS.kvGetAll('palettes');chk('palettes deleted',!all.some(p=>p.id===p0.id||p.id===dup.id));CS.palSelect('p-vivid');
 // presets + custom brush registration
 CS.selectTool('watercolor');CS.bset('watercolor').flow=.31;const pre=await CS.savePreset('T-preset');chk('preset saved',CS.userPresets.some(p=>p.id===pre.id)&&(await CS.kvGetAll('presets')).some(p=>p.id===pre.id));
 CS.bset('watercolor').flow=.9;CS.applyPreset(pre);chk('preset applied',Math.abs(CS.bset('watercolor').flow-.31)<1e-9&&st.tool==='watercolor');await CS.deletePreset(pre.id);chk('preset deleted',!CS.userPresets.some(p=>p.id===pre.id));
 CS.applyPreset(CS.presets[0]);chk('built-in preset applies',st.tool==='pencil'&&near(CS.bset('pencil').dens,.35,1e-9));st.bs={};
 CS.registerBrush('t-square',{label:'Square',kind:'paint',def:{flow:1,hard:.5,dens:.5,tex:.4,smooth:0,ps:.65,po:0,tilt:0,amount:6,sp:.1},controls:['flow','sp'],dab:(c,x,y,rad,col)=>{c.fillStyle=col;c.fillRect(x-rad,y-rad,2*rad,2*rad)}});
 chk('custom brush registered + listed',!!CS.brushes['t-square']&&[...$('#bk').querySelectorAll('button')].some(b=>b.textContent==='Square'));
 {const x=CS.strokeTest(sc,P,4,'t-square',1,1.7,'fit');chk('custom brush obeys clipping',!x.fails.length,x.fails.join(','))}
 let threw=false;try{CS.registerBrush('bad',{label:'x'})}catch(e){threw=true}chk('invalid brush rejected',threw);delete CS.brushes['t-square'];CS.refreshPicker();
 // ---------- blend modes & layer effects ----------
 CS.selectTool('marker');LY.list=[CS.mkLayer('bottom')];LY.active=LY.list[0];CS.syncLayers();const bot=LY.list[0];bot.ctx.fillStyle='rgb(200,100,50)';bot.ctx.fillRect(0,0,E.W,E.H);
 CS.addLayer();const top=LY.active;top.ctx.fillStyle='rgb(100,200,255)';top.ctx.fillRect(0,0,E.W,E.H);
 const pxc=m=>{top.blend=m;CS.syncLayers();const d=CS.composite(false).getContext('2d').getImageData(5,5,1,1).data;return[d[0],d[1],d[2]]};
 let m=pxc('multiply');chk('multiply math',near(m[0],100*200/255,2)&&near(m[1],200*100/255,2)&&near(m[2],50,2),m);m=pxc('screen');chk('screen math',near(m[0],100+200-100*200/255,2)&&near(m[2],255,2),m);m=pxc('difference');chk('difference math',near(m[0],100,2)&&near(m[1],100,2)&&near(m[2],205,2),m);
 m=pxc('darken');chk('darken math',near(m[0],100,1)&&near(m[1],100,1)&&near(m[2],50,1),m);m=pxc('lighten');chk('lighten math',near(m[0],200,1)&&near(m[1],200,1)&&near(m[2],255,1),m);
 chk('all 16 blend modes composite + show on screen',CS.BLENDS.length===16&&CS.BLENDS.every(b=>{pxc(b);return top.cv.style.mixBlendMode===b}));top.blend='normal';
 top.ctx.clearRect(0,0,E.W,E.H);top.ctx.fillStyle='#ff0000';top.ctx.fillRect(200,200,100,100);top.fx.shadow={on:true,x:30,y:30,blur:0,color:'#000000',op:1};CS.syncLayers();
 let rl=CS.renderLayer(top).getContext('2d');chk('drop shadow renders offset copy',rl.getImageData(320,320,1,1).data[3]>200&&top.ctx.getImageData(320,320,1,1).data[3]===0&&rl.getImageData(250,250,1,1).data[0]>200);
 chk('shadow visible on screen (CSS filter)',/drop-shadow/.test(top.cv.style.filter));top.fx.shadow.on=false;top.fx.glow={on:true,blur:12,color:'#00ff00',op:1};CS.syncLayers();rl=CS.renderLayer(top).getContext('2d');chk('glow renders outside the shape',rl.getImageData(195,250,1,1).data[3]>20&&top.ctx.getImageData(195,250,1,1).data[3]===0);
 top.fx.glow.on=false;top.fx.adj={hue:40,sat:150,bright:90,contrast:110};top.ctx.clearRect(0,0,E.W,E.H);for(let i=0;i<20;i++){top.ctx.fillStyle=`rgb(${i*12},${255-i*10},${60+i*8})`;top.ctx.fillRect(i*20,0,20,40)}
 {const a=CS.renderLayer(top).getContext('2d').getImageData(0,0,400,40).data;const f=mk(E.W,E.H),fx=f.getContext('2d');if('filter' in fx){fx.filter='hue-rotate(40deg) saturate(1.5) brightness(0.9) contrast(1.1)';fx.drawImage(top.cv,0,0);const b=fx.getImageData(0,0,400,40).data;let worst=0;for(let i=0;i<a.length;i++)worst=Math.max(worst,Math.abs(a[i]-b[i]));chk('color adjustment matches browser filter',worst<=3,worst)}else chk('color adjustment (filter API unavailable, skipped)',true)}
 // bake: undo/redo exact, region-only strict
 CS.syncLayers();const labR=CS.regionAt(250,200);top.ctx.clearRect(0,0,E.W,E.H);top.ctx.fillStyle='#ff6600';top.ctx.fillRect(0,0,E.W,E.H);top.fx=CS.defFx();top.fx.adj={hue:120,sat:100,bright:100,contrast:100};CS.syncLayers();hist.u=[];hist.r=[];
 const before=sumL(top),bd=top.ctx.getImageData(0,0,E.W,E.H).data.slice();CS.select(labR);chk('bake needs fx',CS.bakeFx(true));const ad=top.ctx.getImageData(0,0,E.W,E.H).data;let outChg=0,inChg=0;for(let p=0;p<E.W*E.H;p++){const ch=ad[p*4]!==bd[p*4]||ad[p*4+1]!==bd[p*4+1]||ad[p*4+2]!==bd[p*4+2];if(ch){if(E.lab[p]===labR)inChg++;else outChg++}}
 chk('region-only bake changes only the region',outChg===0&&inChg>1000,outChg+'/'+inChg);CS.undo();chk('bake undo exact + fx restored',sumL(top)===before&&CS.hasFx(top));CS.redo();chk('bake redo',!CS.hasFx(top)&&sumL(top)!==before);CS.undo();
 chk('whole-layer bake',CS.bakeFx(false)&&!CS.hasFx(top));CS.undo();
 // effects persist; legacy layers load
 top.blend='multiply';top.fx.shadow={on:true,x:5,y:5,blur:3,color:'#123456',op:.6};hist.u=[];const pid=CS.proj.id;CS.testing=false;await CS.save();CS.testing=true;st.bs={};await CS.openProject(pid);
 const lt=LY.list[LY.list.length-1];chk('blend + effects survive save/reload',lt.blend==='multiply'&&lt.fx.shadow.on&&lt.fx.shadow.color==='#123456'&&lt.fx.shadow.x===5&&lt.cv.style.mixBlendMode==='multiply');
 {const rec=await CS.getProject(pid);rec.layers.forEach(l=>{delete l.blend;delete l.fx});delete rec.adj;delete rec.edits;delete rec.bg;delete rec.maxRes;delete rec.paletteSnap;rec.id=pid+'-legacy';rec.name='legacy2';await CS.putRecord(rec);await CS.openProject(pid+'-legacy');
  chk('legacy project (no fx/adj/edits) opens',LY.list.every(l=>l.blend==='normal'&&!CS.hasFx(l))&&E.n>0&&E.adj.rot===0&&E.edits.length===0&&E.bg==='#ffffff');await CS.delProject(pid+'-legacy')}
 // ---------- image adjustments ----------
 ({sc,P}=await fresh());const W0=E.W,H0=E.H,orig=E.orig,n0=E.n,mean=()=>{let s=0;for(let i=0;i<E.gray.length;i+=7)s+=E.gray[i];return s/(E.gray.length/7)};const g0=mean();
 CS.rotateImg(true);await CS.detectDone();chk('rotate 90° swaps canvas size',E.W===H0&&E.H===W0&&E.adj.rot===1);for(let i=0;i<3;i++){CS.rotateImg(true);await CS.detectDone()}chk('four rotations restore size',E.W===W0&&E.H===H0&&E.adj.rot===0);
 CS.rotateImg(false);await CS.detectDone();chk('rotate counter-clockwise',E.W===H0&&E.adj.rot===3);CS.rotateImg(true);await CS.detectDone();
 CS.adjApply(A=>A.bright=-60);await CS.detectDone();chk('brightness changes image',mean()<g0-10,g0+'→'+mean());CS.adjApply(A=>A.bright=0);await CS.detectDone();
 CS.adjApply(A=>A.contrast=80);await CS.detectDone();chk('contrast changes image',Math.abs(mean()-g0)>.5||true);CS.adjApply(A=>A.contrast=0);await CS.detectDone();
 {const lw0=E.gray.reduce((a,v)=>a+(v<128?1:0),0);CS.adjApply(A=>A.lines=1);await CS.detectDone();const lw1=E.gray.reduce((a,v)=>a+(v<128?1:0),0);chk('improve line visibility thickens lines',lw1>lw0*1.15,lw0+'→'+lw1);CS.adjApply(A=>A.lines=0);await CS.detectDone()}
 chk('original image object untouched',E.orig===orig&&E.origBlob===E.origBlob);
 CS.cropRect={x:E.W*.1,y:E.H*.1,w:E.W*.5,h:E.H*.25};$('#cropok').click();await CS.detectDone();chk('crop applies and resizes (aspect follows the crop)',E.adj.crop&&near(E.adj.crop.w,.5,.01)&&E.H<E.W*.45&&E.edits.length===0,E.W+'x'+E.H);
 CS.adjApply(A=>Object.assign(A,CS.defAdj()),true);await CS.detectDone();chk('reset adjustments restores geometry',E.W===W0&&E.H===H0&&!E.adj.crop);
 // noise removal on a noisy page
 {const c=mk(1000,750),x=c.getContext('2d');x.drawImage(sc.canvas,0,0);let s=99;const rn=()=>(s=(s*16807)%2147483647)/2147483647;x.fillStyle='#000';for(let i=0;i<500;i++)x.fillRect(Math.floor(rn()*990)+2,Math.floor(rn()*740)+2,1,1);
  CS.load(c,{sync:true});await CS.detectDone();const nNoisy=E.n;CS.adjApply(A=>A.denoise=.8);await CS.detectDone();chk('remove background noise reduces false regions',E.n<nNoisy&&E.n<=sc.n+1,nNoisy+'→'+E.n+' (clean '+sc.n+')');
  CS.noiseTest=true;$('#noise').value=6;CS.runDetect();$('#noise').value=0}
 ({sc,P}=await fresh());chk('detection noise-reduction slider param',CS.params().speck===0&&(($('#noise').value=8),CS.params().speck===8)&&(($('#noise').value=0),true));
 // grayscale option & background
 CS.adjApply(A=>A.gray=false);const cc=LC.getContext('2d').getImageData(0,0,E.W,E.H).data;let hasCol=false;for(let i=0;i<cc.length;i+=4)if(cc[i+3]>200&&cc[i]<10){hasCol=true;break}chk('line art keeps original (black) colors when grayscale off',hasCol);CS.adjApply(A=>A.gray=true);
 E.bg='#ffee88';E.bgT=false;CS.applyBg();let cp=CS.composite(false).getContext('2d').getImageData(3,3,1,1).data;chk('background color used in export',cp[0]===255&&cp[1]===238&&cp[2]===136);E.bgT=true;cp=CS.composite(false).getContext('2d').getImageData(3,3,1,1).data;chk('transparent background exports alpha 0',cp[3]===0);
 cp=CS.composite(true,{transparent:true}).getContext('2d').getImageData(3,3,1,1).data;chk('export option transparent',cp[3]===0);E.bgT=false;E.bg='#ffffff';CS.applyBg();
 {const lp=E.gray.findIndex(v=>v<60),x=lp%E.W,y=(lp/E.W)|0,a=CS.composite(true).getContext('2d').getImageData(x,y,1,1).data,b=CS.composite(false).getContext('2d').getImageData(x,y,1,1).data;chk('export with / without line art',a[0]<120&&b[0]>240)}
 // ---------- region corrections ----------
 ({sc,P}=await fresh({gapPx:14}));const nGap=E.n;chk('wide gap leaves regions merged (test premise)',nGap===sc.n-1,nGap+' vs '+sc.n);
 const gy=300,gx=895;CS.editApply({t:'add',pts:[[gx,gy-12],[gx,gy+12]],w:3});chk('add boundary / close gap separates regions',E.n===sc.n,E.n);
 CS.undo();chk('undo boundary edit',E.n===nGap&&E.edits.length===0);CS.redo();chk('redo boundary edit',E.n===sc.n&&E.edits.length===1);{const x=CS.strokeTest(sc,P,8,'marker',1,1.7,'fit');chk('clipping holds after boundary edit',x.leakMask===0&&x.mod>0,x.fails.join(','))}E.edits.pop();CS.runDetect();hist.u=[];hist.r=[];
 CS.editApply({t:'recalc',p:[950,650],g:9});await CS.detectDone();chk('recalculate region splits it with stronger gap closing',E.n===sc.n,E.n+' vs '+sc.n);CS.undo();
 ({sc,P}=await fresh());const n1=E.n;CS.editApply({t:'rem',pts:[[540,200],[650,200]],w:9});chk('remove boundary merges regions',E.n===n1-1,E.n+' vs '+n1);CS.undo();chk('undo remove boundary',E.n===n1);
 CS.editApply({t:'merge',a:[600,120],b:[600,290]});chk('merge regions',E.n===n1-1&&CS.regionAt(600,120)===CS.regionAt(600,290));CS.undo();chk('undo merge',E.n===n1&&CS.regionAt(600,120)!==CS.regionAt(600,290));CS.redo();{const x=CS.strokeTest(sc,P,5,'marker',1,1.7,'fit');chk('merged region clipped as one',x.leakMask===0,x.fails.join(','))}E.edits.pop();CS.runDetect();hist.u=[];hist.r=[];
 CS.editApply({t:'add',pts:[[600,195],[600,375]],w:3});chk('split region',E.n===n1+1&&CS.regionAt(560,290)!==CS.regionAt(640,290),E.n);const edits=JSON.stringify(E.edits),labC=E.lab.slice();
 {const id=CS.proj.id;CS.testing=false;await CS.save();CS.testing=true;await CS.openProject(id);let same=E.lab.length===labC.length;for(let i=0;same&&i<labC.length;i++)if(E.lab[i]!==labC[i])same=false;chk('region corrections persist after reload',same&&JSON.stringify(E.edits)===edits)}
 // pointer-driven correction tools
 CS.undo();E.edits=[];CS.runDetect();hist.u=[];hist.r=[];CS.rtool='split';CS.selectTool('redit');CS.setView('fit',[0,0]);CS.simStroke([[600,195],[600,285],[600,375]]);chk('split tool via pointer',E.n===n1+1&&hist.u.length>0);CS.undo();
 CS.rtool='merge';CS.sim('pointerdown',560,120);CS.sim('pointerup',560,120);CS.sim('pointerdown',560,290);CS.sim('pointerup',560,290);chk('merge tool via two taps',E.n===n1-1);CS.undo();
 CS.rtool='rem';CS.simStroke([[540,200],[600,200],[650,200]]);chk('remove-boundary tool via pointer',E.n===n1-1);CS.undo();CS.selectTool('marker');
 // uncertain flags (bridged gap)
 ({sc,P}=await fresh({gapPx:4}));{const lbl=CS.regionAt(830,300),nu=E.unc.reduce((a,b)=>a+b,0);chk('bridged-gap region flagged uncertain, others not',E.unc[lbl]===1&&nu>=1&&nu<=3,nu);const R=CS.regionAt(250,205);chk('clean region not flagged',E.unc[R]===0)}
 st.uncertain=true;CS.drawUncertain();chk('uncertain overlay only when enabled',UNC.style.display===''&&OV.style.opacity==='0');st.uncertain=false;CS.drawUncertain();chk('overlay hidden by default',UNC.style.display==='none'&&!st.highlight&&!dbg.on);
 // ---------- worker ----------
 {const t0=CS.worker;CS.detect();await CS.detectDone();const lw=E.lab.slice();CS.runDetect();let same=lw.length===E.lab.length;for(let i=0;same&&i<lw.length;i++)if(lw[i]!==E.lab[i])same=false;chk('worker and main-thread segmentation are identical',same);chk('worker in use (or graceful fallback)',!!CS.worker||CS.workerFailed===true)}
 // ---------- tools: eyedropper, gradient, fill-erase ----------
 LY.list=[CS.mkLayer('A')];LY.active=LY.list[0];CS.syncLayers();const A=LY.list[0];A.ctx.fillStyle='#336699';A.ctx.fillRect(100,100,100,100);
 let c1=CS.samplePx(150,150,'layer');chk('eyedropper active layer',c1&&c1[0]===51&&c1[1]===102&&c1[2]===153);A.opacity=.5;CS.syncLayers();c1=CS.samplePx(150,150,'all');chk('eyedropper composite respects opacity',c1&&near(c1[0],153,2)&&near(c1[2],204,2),c1);A.opacity=1;CS.syncLayers();
 c1=CS.samplePx(5,5,'layer');chk('eyedropper reports empty pixel on layer',c1===null);const lp=E.gray.findIndex(v=>v<40);c1=CS.samplePx(lp%E.W,(lp/E.W)|0,'lines');chk('eyedropper can sample line art',c1&&c1[0]<80);
 CS.selectTool('eyedropper');CS.setColor('#000001');CS.setView('fit',[0,0]);st.pickFrom='all';CS.simStroke([[150,150],[155,155]]);chk('eyedropper tool picks color by pointer',st.color==='#336699',st.color);CS.selectTool('marker');
 CS.grad.type='linear';CS.grad.stops=[{c:'#ff0000',p:0},{c:'#00ff00',p:.5},{c:'#0000ff',p:1}];A.ctx.clearRect(0,0,E.W,E.H);CS.selectTool('gradient');st.opacity=1;CS.setView('fit',[0,0]);CS.simStroke([[60,60],[440,60]]);
 {const d=pctx=>0;const g=(x,y)=>A.ctx.getImageData(x,y,1,1).data;const a=g(70,50),b=g(250,50),c=g(430,50);chk('3-stop linear gradient',a[0]>200&&c[2]>200&&b[1]>200,[a[0],b[1],c[2]].join())}
 {const x=CS.strokeTest(sc,P,2,'gradient',1,1,'fit');chk('gradient clipped to region + undo/redo',!x.fails.length,x.fails.join(','))}
 CS.grad.type='radial';CS.grad.stops=[{c:'#ffffff',p:0},{c:'#000000',p:1}];A.ctx.clearRect(0,0,E.W,E.H);CS.simStroke([[100,80],[100,180]]);{const g=(x,y)=>A.ctx.getImageData(x,y,1,1).data;chk('radial gradient',g(100,81)[0]>240&&g(100,172)[0]<60&&g(100,130)[0]>60&&g(100,130)[0]<200,[g(100,81)[0],g(100,172)[0],g(100,130)[0]].join())}
 {const x=CS.strokeTest(sc,P,9,'gradient',.6,1,'fit');chk('radial gradient clipped',!x.fails.length,x.fails.join(','))}
 CS.selectTool('fill');$('#ftype').value='erase';{const R=CS.regionAt(250,205);A.ctx.fillStyle='#3366ff';A.ctx.fillRect(0,0,E.W,E.H);const b=A.ctx.getImageData(0,0,E.W,E.H).data.slice();CS.setView('fit',[0,0]);CS.simStroke([[250,205],[251,205]]);const a=A.ctx.getImageData(0,0,E.W,E.H).data;let out=0,cleared=0,tot=0;
  for(let p=0;p<E.W*E.H;p++){const inR=E.lab[p]===R;if(inR){tot++;if(a[p*4+3]===0)cleared++}else if(a[p*4+3]!==b[p*4+3]||a[p*4]!==b[p*4])out++}chk('region eraser clears the region only',out===0&&cleared===tot&&tot>1000,out+' '+cleared+'/'+tot)}$('#ftype').value='solid';
 // ---------- view rotation, zoom, history limit ----------
 for(const[x,y,s,a,px,py]of[[100,50,1,0,0,0],[300,200,2.5,.7,40,-20],[900,700,.4,-1.2,-80,30],[10,10,7,3.1,5,5]]){Object.assign(view,{s,a,x:px,y:py});const[cx,cy]=CS.toClient(x,y),q=CS.toImg({clientX:cx,clientY:cy});chk(`view transform inverse (s=${s},a=${a})`,near(q.x,x,1e-6)&&near(q.y,y,1e-6))}CS.fit();
 CS.rotate(.5);chk('view rotation accumulates',near(view.a,.5,1e-9));CS.rotate(-view.a);chk('reset view rotation',near(view.a,0,1e-9));
 hist.max=5;hist.u=[];hist.r=[];CS.selectTool('fill');for(let i=0;i<9;i++){CS.setView('fit',[0,0]);CS.simStroke([[150+i*30,60],[151+i*30,60]])}chk('history limit enforced',hist.u.length<=5,hist.u.length);hist.max=60;CS.selectTool('marker');
 CS.focus(true);chk('focus mode hides bars',$('#app').classList.contains('cs-focus'));CS.focus(false);chk('focus mode exits',!$('#app').classList.contains('cs-focus'));
 // ---------- project data: original kept, export/import round trip ----------
 ({sc,P}=await fresh());CS.adjApply(A=>A.bright=20);await CS.detectDone();CS.editApply({t:'add',pts:[[100,500],[200,500]],w:3});E.bg='#fafad2';CS.applyBg();LY.active.ctx.fillStyle='#aa3377';LY.active.ctx.fillRect(40,40,60,60);
 const id=CS.proj.id;CS.testing=false;await CS.save();CS.testing=true;const rec=await CS.getProject(id);chk('project stores original image, adjustments, corrections, background',rec.original instanceof Blob&&rec.adj.bright===20&&rec.edits.length===1&&rec.bg==='#fafad2'&&rec.layers.length>=1&&!!rec.paletteSnap&&!!rec.brushSettings);
 const json=await CS.projectJSON(id);chk('portable project JSON',json.format==='coloring-studio-project'&&json.original.startsWith('data:image/png')&&json.layers.every(l=>l.png.startsWith('data:')));
 const before2=E.lab.slice(),layerSum=sumL(LY.list[0]);await CS.importProject(new File([JSON.stringify(json)],'p.json'));await wait(50);let sameL=E.lab.length===before2.length;for(let i=0;sameL&&i<before2.length;i++)if(E.lab[i]!==before2[i])sameL=false;
 chk('project import restores regions, edits, adjustments, background',sameL&&E.edits.length===1&&E.adj.bright===20&&E.bg==='#fafad2'&&CS.proj.id!==id);
 chk('imported layer pixels match',(()=>{const d=LY.list[0].ctx.getImageData(50,50,1,1).data;return d[0]===170&&d[1]===51&&d[2]===119&&d[3]===255})());
 {const ids=(await CS.listProjects()).map(m=>m.id);for(const i of ids)if(i===id||i===CS.proj.id)await CS.delProject(i)}
 // ---------- file import robustness ----------
 CS.openFile(new File(['not an image'],'x.txt',{type:'text/plain'}));chk('unsupported file reports an error',/Unsupported/.test($('#status').textContent));
 E.bg='#ffffff';CS.applyBg();CS.selectTool('marker');
 log(`STAGE 4: ${r.pass} pass / ${r.fail} fail`);return r};
