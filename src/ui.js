
/* ================= UI WIRING ================= */
const ask=m=>CS.ask?CS.ask(m):confirm(m);
const mkb=(t,f)=>{const e=document.createElement('button');e.textContent=t;e.onclick=f;return e};
/* one popover at a time; panels never overlap */
const PANELS=['fm','lp','fp','cp','pp','rp','ip','vp','sp','bk','bp','op'];
CS.openPanel=id=>{const el=$('#'+id),was=el.classList.contains('show');PANELS.forEach(p=>$('#'+p).classList.remove('show'));if(!was){el.classList.add('show');if(id==='lp')CS.layersUI();if(id==='fp')CS.fxPanel();if(id==='cp')CS.colorUI();if(id==='bp')CS.bsUI();if(id==='op')CS.opUI();if(id==='pp')CS.projectsUI()}};
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>CS.openPanel(b.dataset.p));
CS.closePanels=()=>PANELS.forEach(p=>$('#'+p).classList.remove('show'));
/* ---- brush picker, quick tools, settings, presets ---- */
const tl=$('#tools'),LBL={flow:['Flow',.02,1,.01],hard:['Hardness',0,1,.01],sp:['Spacing',.03,.6,.01],dens:['Density',0,1,.01],tex:['Texture intensity',0,1,.01],smooth:['Stroke smoothing',0,1,.01],ps:['Pressure → size',0,1,.01],po:['Pressure → opacity',0,1,.01],tilt:['Tilt sensitivity',0,1,.01],amount:['Blur radius',1,24,1],pcurve:['Pressure curve',0,1,.01],ang:['Hatch angle',0,180,1],cross:['Cross-hatching',0,1,.01],strands:['Strand count',1,24,1],taper:['Taper',0,1,.01],wobble:['Waviness / looseness',0,1,.01],vary:['Pigment variation',0,.5,.01]};
let lastPaint='brush';const pk=mkb('',()=>CS.openPanel('bk'));pk.id='pk';tl.appendChild(pk);const quick={};
[['eraser','Eraser'],['blur','Blur'],['smudge','Smudge'],['fill','Fill'],['gradient','Gradient'],['eyedropper','Eyedropper']].forEach(([k,l])=>{quick[k]=mkb(l,()=>CS.selectTool(k));tl.appendChild(quick[k])});
tl.appendChild(mkb('Brush settings',()=>CS.openPanel('bp')));tl.appendChild(mkb('Tool options',()=>CS.openPanel('op')));
CS.selectTool=k=>{const B=CS.brushes[k];st.tool=k;CS.cropMode=false;if(B.kind==='paint'||B.group==='Blenders')lastPaint=k;st.opacity=B.opa||st.userOpa||1;$('#opa').value=Math.round(st.opacity*100);
 pk.textContent=CS.brushes[lastPaint].label+' ▾';pk.classList.toggle('on',B.kind==='paint'||B.group==='Blenders');Object.entries(quick).forEach(([n,e])=>e.classList.toggle('on',n===k));$('#bk').classList.remove('show');CS.bsUI();CS.colorUI&&CS.colorUI('op');CS.rtoolsUI&&CS.rtoolsUI()};
CS.bsUI=()=>{const p=$('#bp'),B=CS.brushes[st.tool],S_=CS.bset(st.tool);p.innerHTML='';const h=document.createElement('div');h.textContent=B.label+' settings';h.style.cssText='font-weight:600;margin-bottom:4px';p.appendChild(h);
 if(!B.controls.length)p.appendChild(Object.assign(document.createElement('div'),{textContent:'This tool has no brush settings. See Tool options.',style:'color:var(--dim)'}));
 B.controls.forEach(k=>{const[n,mn,mx,sp]=LBL[k],l=document.createElement('label'),v=document.createElement('span'),i=document.createElement('input');i.type='range';i.min=mn;i.max=mx;i.step=sp;i.value=S_[k];
  v.textContent=(+S_[k]).toFixed(sp<1?2:0);v.style.minWidth='36px';i.oninput=()=>{S_[k]=+i.value;v.textContent=(+i.value).toFixed(sp<1?2:0);CS.dirty()};const w=document.createElement('span');w.style.cssText='display:flex;gap:6px;align-items:center';w.append(i,v);l.append(n,w);p.appendChild(l)});
 if(B.controls.length){const pr=[...CS.presets,...CS.userPresets].filter(x=>x.tool===st.tool);const hd=document.createElement('div');hd.className='cs-lbl';hd.textContent='Presets';p.appendChild(hd);
  const row=document.createElement('div');row.className='cs-sws';pr.forEach(x=>{const b=mkb(x.name,()=>CS.applyPreset(x));row.appendChild(b);if(!x.builtin){const d=mkb('×',()=>CS.deletePreset(x.id));d.style.padding='9px 8px';row.appendChild(d)}});p.appendChild(row);
  const r2=document.createElement('div');r2.className='cs-row';r2.append(mkb('Save as preset…',()=>{const n=prompt('Preset name',B.label+' custom');if(n)CS.savePreset(n)}),mkb('Reset this brush',()=>{st.bs[st.tool]={...B.def};CS.bsUI();CS.dirty()}));p.appendChild(r2)}};
CS.refreshPicker=()=>{const bk=$('#bk');bk.innerHTML='';[...new Set(Object.values(CS.brushes).filter(b=>b.kind==='paint'||b.group==='Blenders').map(b=>b.group))].forEach(g=>{const hd=document.createElement('div');hd.className='cs-lbl';hd.textContent=g;bk.appendChild(hd);const row=document.createElement('div');row.className='cs-sws';
  Object.entries(CS.brushes).filter(([k,b])=>b.group===g&&(b.kind==='paint'||g==='Blenders')).forEach(([k,b])=>row.appendChild(mkb(b.label,()=>CS.selectTool(k))));bk.appendChild(row)})};
/* ---- tool options: fill, gradient stops, eyedropper ---- */
CS.opUI=()=>{const box=$('#gstops');box.innerHTML='';$('#gtype').value=CS.grad.type;const S=CS.grad.stops;
 S.forEach((s,i)=>{const r=document.createElement('div');r.className='cs-row';r.style.margin='3px 0';const c=document.createElement('input');c.type='color';c.value=s.c;c.oninput=()=>s.c=c.value;const p=document.createElement('input');p.type='range';p.min=0;p.max=100;p.value=Math.round(s.p*100);p.oninput=()=>s.p=p.value/100;
  r.append(c,p,mkb('×',()=>{if(S.length>2){S.splice(i,1);CS.opUI()}else status('A gradient needs at least two colors.')}));box.appendChild(r)})};
$('#gtype').onchange=e=>CS.grad.type=e.target.value;$('#gadd').onclick=()=>{if(CS.grad.stops.length>=8){status('Up to 8 color stops.');return}CS.grad.stops.push({c:st.color,p:1});CS.opUI()};
$('#grev').onclick=()=>{CS.grad.stops.forEach(s=>s.p=1-s.p);CS.opUI()};$('#pickfrom').onchange=e=>st.pickFrom=e.target.value;
/* ---- region tools ---- */
const RT=[['add','Add boundary','Drag along the line you want to add (freehand).'],['rem','Remove boundary','Drag over a boundary that should not separate regions.'],['gap','Close gap','Drag straight across a gap in a line.'],['merge','Merge regions','Tap the first region, then the region to merge it into.'],['split','Split region','Drag a straight cut across a region.'],['recalc','Recalculate region','Tap a region to re-detect it with stronger gap closing.']];
CS.rtoolsUI=()=>{['#rtools','#rbar'].forEach(sel=>{const b=$(sel);b.innerHTML='';RT.forEach(([k,l,h])=>{const e=mkb(l,()=>{CS.rtool=k;CS._mergeA=null;CS.selectTool('redit');$('#rhint').textContent=h;status(h)});e.classList.toggle('on',st.tool==='redit'&&CS.rtool===k);b.appendChild(e)});
  b.appendChild(mkb('Done (back to painting)',()=>CS.selectTool(lastPaint)))});$('#rbar').classList.toggle('show',st.tool==='redit')};
$('#redetect').onclick=()=>E.W&&CS.detect();
$('#unc').onclick=e=>{st.uncertain=!st.uncertain;e.target.classList.toggle('on',st.uncertain);e.target.textContent=st.uncertain?'Hide uncertain regions':'Show uncertain regions';CS.drawUncertain()};
$('#hl').onclick=e=>{st.highlight=!st.highlight;e.target.classList.toggle('on',st.highlight);e.target.textContent=st.highlight?'Hide region highlight':'Show region highlight';if(!st.highlight&&OV)OV.style.opacity=0};
$('#dbg').onclick=e=>{dbg.on=!dbg.on;e.target.classList.toggle('on',dbg.on);if(DBG)DBG.style.display=dbg.on?'':'none';if(dbg.on)status('Debug: blue region · yellow mask mismatch · green changed inside · RED leaked pixels (last stroke).')};
const PRE={'Automatic':[0,2,20,55,0],'Fine Lines':[30,1,10,70,0],'Thick Lines':[0,3,40,50,0],'Low Quality Image':[15,4,60,60,12],'Complex Illustration':[10,2,12,55,0]};
$('#preset').onchange=e=>{const p=PRE[e.target.value];$('#off').value=p[0];$('#gap').value=p[1];$('#min').value=p[2];$('#edge').value=p[3];$('#noise').value=p[4];if(E.W)CS.detect()};
['off','edge','noise','gap','min'].forEach(i=>$('#'+i).onchange=()=>{if(E.W)CS.detect()});
/* ---- image adjustments (rotate / crop / contrast / lines / noise / background / resolution) ---- */
CS.hasPaint=()=>LY.list.some(l=>{const d=l.ctx.getImageData(0,0,E.W,E.H).data;for(let i=3;i<d.length;i+=4)if(d[i])return true;return false});
CS.adjApply=(fn,geometric)=>{if(!E.orig)return false;if(geometric&&(CS.hasPaint()||E.edits.length)&&!ask('This changes the canvas size and will clear your colors and region corrections. Continue?'))return false;
 const prev=JSON.stringify(E.adj);fn(E.adj);if(geometric){E.edits=[];CS.rebuild({fresh:true,fit:true})}else{CS.rebuild({});const nx=JSON.stringify(E.adj);hist.u.push({undo:()=>{E.adj=JSON.parse(prev);CS.rebuild({});CS.adjUI()},redo:()=>{E.adj=JSON.parse(nx);CS.rebuild({});CS.adjUI()}});hist.r=[];hist.sync()}CS.dirty();CS.adjUI();return true};
CS.rotateImg=cw=>CS.adjApply(A=>{const c=A.crop;if(c)A.crop=cw?{x:1-c.y-c.h,y:c.x,w:c.h,h:c.w}:{x:c.y,y:1-c.x-c.w,w:c.h,h:c.w};A.rot=(A.rot+(cw?1:3))%4},true);
CS.cropMove=p=>{const a=cs.start,x0=Math.max(0,Math.min(a.x,p.x)),y0=Math.max(0,Math.min(a.y,p.y)),x1=Math.min(E.W,Math.max(a.x,p.x)),y1=Math.min(E.H,Math.max(a.y,p.y));CS.cropRect={x:x0,y:y0,w:x1-x0,h:y1-y0};
 octx.globalCompositeOperation='source-over';octx.clearRect(0,0,E.W,E.H);OV.style.opacity=1;octx.fillStyle='rgba(0,0,0,.45)';octx.fillRect(0,0,E.W,E.H);octx.clearRect(x0,y0,x1-x0,y1-y0);octx.strokeStyle='#00e5ff';octx.lineWidth=3/view.s;octx.strokeRect(x0,y0,x1-x0,y1-y0)};
CS.cropEnd=()=>{const r=CS.cropRect;if(r&&r.w>20&&r.h>20){$('#cropok').style.display='';status('Crop area set. Press “Apply crop” in the Image panel (or drag again).')}else CS.cropRect=null};
CS.cropStop=()=>{CS.cropMode=false;CS.cropRect=null;octx&&octx.clearRect(0,0,E.W,E.H);OV&&(OV.style.opacity=0);$('#cropok').style.display='none';$('#cbar').classList.remove('show');$('#cropb').classList.remove('on')};
$('#cropb').onclick=()=>{if(!E.orig)return;CS.cropMode=true;$('#cbar').classList.add('show');$('#cropok').style.display='none';$('#cropb').classList.add('on');CS.closePanels();status('Drag a rectangle on the image to choose the crop.')};
$('#cropx').onclick=CS.cropStop;
$('#cropok').onclick=()=>{const r=CS.cropRect;if(!r)return;const f={x:r.x/E.W,y:r.y/E.H,w:r.w/E.W,h:r.h/E.H};CS.cropStop();CS.adjApply(A=>{const o=A.crop||{x:0,y:0,w:1,h:1};A.crop={x:o.x+f.x*o.w,y:o.y+f.y*o.h,w:f.w*o.w,h:f.h*o.h}},true)};
$('#rotl').onclick=()=>CS.rotateImg(false);$('#rotr').onclick=()=>CS.rotateImg(true);
$('#abr').onchange=e=>CS.adjApply(A=>A.bright=+e.target.value);$('#acn').onchange=e=>CS.adjApply(A=>A.contrast=+e.target.value);
$('#aln').onchange=e=>CS.adjApply(A=>A.lines=e.target.value/10);$('#adn').onchange=e=>CS.adjApply(A=>A.denoise=e.target.value/10);$('#agr').onchange=e=>CS.adjApply(A=>A.gray=!e.target.checked);
$('#abg').oninput=e=>{E.bg=e.target.value;E.bgT=false;$('#abt').checked=false;CS.applyBg();CS.dirty()};$('#abt').onchange=e=>{E.bgT=e.target.checked;CS.applyBg();CS.dirty()};
$('#ares').onchange=e=>{const prev=E.maxRes;E.maxRes=+e.target.value;if(!E.orig)return;if(!CS.adjApply(()=>{},true)){E.maxRes=prev;e.target.value=prev}};
$('#aReset').onclick=()=>{if(!E.orig)return;const g=E.adj.rot!==0||E.adj.crop;if(g){CS.adjApply(A=>Object.assign(A,CS.defAdj()),true)}else CS.adjApply(A=>Object.assign(A,CS.defAdj()))};
CS.adjUI=()=>{const A=E.adj;$('#abr').value=A.bright;$('#acn').value=A.contrast;$('#aln').value=A.lines*10;$('#adn').value=A.denoise*10;$('#agr').checked=!A.gray;$('#abg').value=E.bg;$('#abt').checked=!!E.bgT;$('#ares').value=E.maxRes};
/* ---- view ---- */
$('#zin').onclick=()=>CS.zoom(1.3);$('#zout').onclick=()=>CS.zoom(1/1.3);$('#fit').onclick=CS.fit;$('#z100').onclick=()=>{const r=stage.getBoundingClientRect();CS.zoom(1/view.s,r.width/2,r.height/2)};
$('#vrl').onclick=()=>CS.rotate(-Math.PI/12);$('#vrr').onclick=()=>CS.rotate(Math.PI/12);$('#vr0').onclick=()=>{const r=stage.getBoundingClientRect();CS.rotate(-view.a)};
$('#rot2').onchange=e=>{st.rotate2=e.target.checked;CS.saveSetting&&CS.saveSetting('rotate2',st.rotate2)};
CS.focus=on=>{$('#app').classList.toggle('cs-focus',on);CS.closePanels();setTimeout(CS.fit,50)};
$('#focus').onclick=()=>CS.focus(true);$('#unfocus').onclick=()=>CS.focus(false);
$('#fs').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(_){CS.focus(true);status('Browser full screen is not available here, so focus mode was used.')}};
/* ---- file / project / export ---- */
$('#file').onchange=e=>{CS.openFile(e.target.files[0]);CS.closePanels()};$('#impfile').onchange=e=>{CS.importProject(e.target.files[0]);CS.closePanels()};
['dragover','drop'].forEach(n=>addEventListener(n,e=>{e.preventDefault();if(n==='drop')CS.openFile(e.dataTransfer.files[0])}));
$('#sample').onclick=()=>{CS.sample();CS.closePanels()};$('#undo').onclick=CS.undo;$('#redo').onclick=CS.redo;$('#proj').onclick=()=>CS.openPanel('pp');$('#savenow').onclick=()=>CS.save();$('#save').onclick=()=>CS.save();
$('#export').onclick=()=>{if(!E.W)return;const c=CS.composite($('#xl').checked,{transparent:$('#xt').checked});c.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(CS.proj?CS.proj.name:'coloring').replace(/[^\w-]+/g,'_')+'.png';a.click()})};
$('#exproj').onclick=async()=>{if(!E.W)return;await CS.save();CS.exportProject(CS.proj.id)};
$('#back').onclick=async()=>{try{await CS.save()}catch(_){}if(window.parent!==window)parent.postMessage({type:'coloring-studio:back'},'*');else if(history.length>1)history.back();else status('“Back” returns to your planner when the studio is embedded in it.')};
$('#pname').onclick=()=>{if(!CS.proj)return;const n=prompt('Project name',CS.proj.name);if(n){CS.proj.name=n;CS.nameUI();CS.dirty()}};
/* ---- dock controls ---- */
$('#sw').onclick=()=>CS.openPanel('cp');$('#size').oninput=e=>st.size=+e.target.value;$('#opa').oninput=e=>CS.setOpacity(e.target.value/100);
$('#mode').onclick=e=>{st.mode=st.mode==='region'?'free':'region';e.target.textContent=st.mode==='region'?'Region mode':'Free mode';e.target.classList.toggle('on',st.mode==='region')};
$('#lock').onclick=e=>{st.locked=!st.locked;e.target.classList.toggle('on',st.locked);e.target.textContent=st.locked?'Region locked':'Lock region';if(!st.locked&&OV)OV.style.opacity=0};
$('#pen').onclick=e=>{st.pencilOnly=!st.pencilOnly;e.target.classList.toggle('on',st.pencilOnly)};
$('#hmax').oninput=e=>{hist.max=+e.target.value;$('#hmv').textContent=e.target.value;while(hist.u.length>hist.max)hist.u.shift();hist.sync();CS.saveSetting&&CS.saveSetting('historyLimit',hist.max)};
$('#test').onclick=()=>{CS.closePanels();CS.runTests()};$('#tp').onclick=()=>$('#tp').classList.remove('show');
$('#stage').addEventListener('pointerdown',e=>{if(!e.target.closest('.cs-pn,.cs-modebar')&&!cs)CS.closePanels()},true);
/* ---- init ---- */
CS.refreshPicker();CS.colorPanel();CS.selectTool('brush');CS.setColor('#e8576b');CS.adjUI();CS.rtoolsUI();
CS.initPrefs().then(()=>{$('#hmax').value=hist.max;$('#hmv').textContent=hist.max;$('#rot2').checked=!!st.rotate2;CS.bsUI()});
window.ColoringStudio=CS;
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('coloring-sw.js').catch(()=>{});
