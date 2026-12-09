
/* ================= STAGE 2: LAYERS =================
 Paint layers are separate canvases stacked in the DOM; the protected line art (LC) always sits above all of them.
 The stroke preview canvas TC is inserted directly above the ACTIVE layer so what you see while painting matches the commit.
 All painting still goes through the Stage 1 mask pipeline; `pctx` simply points at the active layer's context. */
CS.mkLayer=(name,canvas)=>{const c=canvas||mk(E.W,E.H);return{id:LY.seq++,name,cv:c,ctx:c.getContext('2d',{willReadFrequently:true}),visible:true,locked:false,opacity:1,blend:'normal',fx:CS.defFx()}};
CS.syncLayers=()=>{[...world.children].forEach(c=>world.removeChild(c));
 LY.list.forEach(l=>{l.cv.style.display=l.visible?'':'none';l.cv.style.opacity=l.opacity;l.cv.style.mixBlendMode=l.blend||'normal';l.cv.style.filter=CS.cssFilter(l);world.appendChild(l.cv);if(l===LY.active)world.appendChild(TC)});
 [LC,UNC,OV,DBG].forEach(c=>c&&world.appendChild(c));CS.applyBg();PC=LY.active.cv;pctx=LY.active.ctx;CS.layersUI&&CS.layersUI();CS.fxUI&&CS.fxUI()};
CS.applyBg=()=>{world.style.background=E.bgT?'repeating-conic-gradient(#d9d9d9 0 25%,#fff 0 50%) 0 0/20px 20px':E.bg;world.style.isolation='isolate'};
CS.cmd=(redo,undo)=>{redo();hist.u.push({undo,redo});hist.r=[];hist.sync();CS.layersUI();CS.dirty()};
CS.addLayer=()=>{const l=CS.mkLayer('Layer '+LY.seq),i=LY.list.indexOf(LY.active),prev=LY.active;
 CS.cmd(()=>{LY.list.splice(i+1,0,l);LY.active=l;CS.syncLayers()},()=>{LY.list.splice(LY.list.indexOf(l),1);LY.active=prev;CS.syncLayers()})};
CS.deleteLayer=()=>{if(LY.list.length<2){status('A project needs at least one layer.');return}const l=LY.active,i=LY.list.indexOf(l);
 CS.cmd(()=>{LY.list.splice(i,1);LY.active=LY.list[Math.min(i,LY.list.length-1)];CS.syncLayers()},()=>{LY.list.splice(i,0,l);LY.active=l;CS.syncLayers()})};
CS.dupLayer=()=>{const l=LY.active,c=CS.mkLayer(l.name+' copy'),i=LY.list.indexOf(l);c.ctx.drawImage(l.cv,0,0);c.opacity=l.opacity;c.blend=l.blend;c.fx=JSON.parse(JSON.stringify(l.fx));
 CS.cmd(()=>{LY.list.splice(i+1,0,c);LY.active=c;CS.syncLayers()},()=>{LY.list.splice(LY.list.indexOf(c),1);LY.active=l;CS.syncLayers()})};
CS.moveLayer=d=>{const l=LY.active,i=LY.list.indexOf(l),j=i+d;if(j<0||j>=LY.list.length)return;const sw=()=>{const a=LY.list.indexOf(l),b=a+d;[LY.list[a],LY.list[b]]=[LY.list[b],LY.list[a]];CS.syncLayers()},sw2=()=>{const a=LY.list.indexOf(l),b=a-d;[LY.list[a],LY.list[b]]=[LY.list[b],LY.list[a]];CS.syncLayers()};CS.cmd(sw,sw2)};
CS.setProp=(l,k,v)=>{const o=l[k];if(o===v)return;CS.cmd(()=>{l[k]=v;CS.syncLayers()},()=>{l[k]=o;CS.syncLayers()})};
CS.renameLayer=n=>{const l=LY.active;n=n??prompt('Layer name',l.name);if(n)CS.setProp(l,'name',n)};
CS.layersUI=()=>{const p=$('#lp');if(!p)return;p.innerHTML='';const rows=document.createElement('div');rows.style.cssText='display:flex;flex-direction:column;gap:6px';
 [...LY.list].reverse().forEach(l=>{const r=document.createElement('div');r.className='cs-row';r.style.cssText='gap:4px;'+(l===LY.active?'outline:2px solid var(--acc);border-radius:10px;':'');
  const b=(t,f,on)=>{const e=document.createElement('button');e.textContent=t;e.onclick=f;if(on)e.classList.add('on');e.style.padding='6px 9px';return e};
  r.appendChild(b(l.visible?'Hide':'Show',()=>CS.setProp(l,'visible',!l.visible)));
  const n=b(l.name,()=>{LY.active=l;CS.syncLayers()});n.style.flex='1';n.style.textAlign='left';r.appendChild(n);
  r.appendChild(b(l.locked?'Locked':'Lock',()=>CS.setProp(l,'locked',!l.locked),l.locked));
  const s=document.createElement('input');s.type='range';s.min=5;s.max=100;s.value=Math.round(l.opacity*100);s.style.width='70px';
  s.oninput=()=>{if(l._o0===undefined)l._o0=l.opacity;l.opacity=s.value/100;l.cv.style.opacity=l.opacity};
  s.onchange=()=>{const o=l._o0,v=l.opacity;delete l._o0;if(o!==undefined&&o!==v){hist.u.push({undo:()=>{l.opacity=o;CS.syncLayers()},redo:()=>{l.opacity=v;CS.syncLayers()}});hist.r=[];hist.sync();CS.dirty()}};
  r.appendChild(s);rows.appendChild(r)});p.appendChild(rows);
 const a=document.createElement('div');a.className='cs-row';a.style.marginTop='8px';
 [['+ New',CS.addLayer],['Duplicate',CS.dupLayer],['Up',()=>CS.moveLayer(1)],['Down',()=>CS.moveLayer(-1)],['Merge down',CS.mergeDown],['Rename',()=>CS.renameLayer()],['Effects & blend…',()=>CS.openPanel('fp')],['Delete',CS.deleteLayer]].forEach(([t,f])=>{const e=document.createElement('button');e.textContent=t;e.onclick=f;a.appendChild(e)});
 p.appendChild(a)};

/* ================= STAGE 2: FILL OPTIONS (solid / gradient / texture, tolerance) =================
 The fill is rendered into the scratch canvas S, cut by the region mask M like every other operation, and replaces the
 active layer's pixels inside the region (optionally only where the existing color is within the tolerance of the tapped pixel). */
CS.texture=k=>{const c=mk(k==='noise'?64:12,k==='noise'?64:12),x=c.getContext('2d');x.fillStyle=x.strokeStyle='rgba(0,0,0,.2)';
 if(k==='dots'){x.beginPath();x.arc(6,6,1.8,0,7);x.fill()}else if(k==='hatch'){x.lineWidth=1.6;x.beginPath();x.moveTo(0,12);x.lineTo(12,0);x.moveTo(-3,3);x.lineTo(3,-3);x.moveTo(9,15);x.lineTo(15,9);x.stroke()}
 else{let s=11;for(let i=0;i<c.width*c.height;i++){s=(s*16807)%2147483647;if(s%5===0){x.fillStyle=`rgba(0,0,0,${(s%100)/500})`;x.fillRect(i%64,(i/64)|0,1,1)}}}return sctx.createPattern(c,'repeat')};
CS.doFill=p=>{const c=CS.clipRect({x0:cur.x0,y0:cur.y0,x1:cur.x1,y1:cur.y1});if(!c)return;const{x,y,w,h}=c,ft=$('#ftype').value,tol=+$('#tol').value;saveTiles(x,y,w,h);
 sctx.globalCompositeOperation='source-over';sctx.clearRect(x,y,w,h);
 if(ft==='linear'){const a=+$('#fang').value*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),hl=(Math.abs(w*dx)+Math.abs(h*dy))/2,cx=x+w/2,cy=y+h/2,g=sctx.createLinearGradient(cx-dx*hl,cy-dy*hl,cx+dx*hl,cy+dy*hl);g.addColorStop(0,st.color);g.addColorStop(1,$('#color2').value);sctx.fillStyle=g}
 else sctx.fillStyle=st.color;sctx.fillRect(x,y,w,h);
 if(ft==='texture'){sctx.fillStyle=CS.texture($('#ftex').value);sctx.fillRect(x,y,w,h)}
 if(tol>0){const d=cs.ctx.getImageData(x,y,w,h).data,px=Math.max(0,Math.min(w-1,Math.round(p.x)-x)),py=Math.max(0,Math.min(h-1,Math.round(p.y)-y)),k=(py*w+px)*4,X=new ImageData(w,h),t=tol*2.55;
  for(let i=0;i<w*h;i++){const j=i*4;if(Math.max(Math.abs(d[j]-d[k]),Math.abs(d[j+1]-d[k+1]),Math.abs(d[j+2]-d[k+2]),Math.abs(d[j+3]-d[k+3]))<=t)X.data[j+3]=255}
  const xc=mk(w,h);xc.getContext('2d').putImageData(X,0,0);sctx.globalCompositeOperation='destination-in';sctx.drawImage(xc,x,y);sctx.globalCompositeOperation='source-over'}
 cut(x,y,w,h);cs.ctx.save();cs.ctx.globalCompositeOperation='destination-out';cs.ctx.drawImage(S,x,y,w,h,x,y,w,h);if(ft!=='erase'){cs.ctx.globalCompositeOperation='source-over';cs.ctx.globalAlpha=cs.op;cs.ctx.drawImage(S,x,y,w,h,x,y,w,h)}cs.ctx.restore()};

/* ================= STAGE 2: PROJECTS (IndexedDB) =================
 DB "cs_coloring_studio" is private to this module; it never touches planner databases or localStorage.
 `projects` holds the full record (original image, layer PNGs, detection settings); `meta` holds the light list entries.
 Region masks are NOT stored: segmentation is deterministic, so the saved original + detection settings regenerate the identical label map. */
CS.openDB=()=>CS._db||(CS._db=new Promise((res,rej)=>{const r=indexedDB.open('cs_coloring_studio',2);r.onupgradeneeded=()=>{const d=r.result;['projects','meta','palettes','presets'].forEach(n=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:'id'})});if(!d.objectStoreNames.contains('prefs'))d.createObjectStore('prefs',{keyPath:'k'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const txn=async(stores,mode,fn)=>{const db=await CS.openDB();return new Promise((res,rej)=>{const t=db.transaction(stores,mode);const r=fn(t);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})};
const toBlob=(c,t='image/png',q)=>new Promise(r=>c.toBlob(r,t,q));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
CS.newProject=name=>{CS.proj={id:uid(),name:name||'Untitled coloring',created:Date.now()};CS.nameUI()};
CS.nameUI=()=>{const e=$('#pname');if(e)e.textContent=CS.proj?CS.proj.name:''};
CS.dirty=()=>{if(CS.testing||!CS.proj||!E.W)return;clearTimeout(CS._t);CS._t=setTimeout(()=>CS.save().catch(e=>status('Autosave failed: '+e.message)),1500)};
CS.save=()=>CS._q=(CS._q||Promise.resolve()).then(async()=>{if(!E.W||!CS.proj)return;const th=mk(160,Math.round(160*E.H/E.W)),tx=th.getContext('2d');tx.drawImage(CS.composite(),0,0,th.width,th.height);
 const layers=[];for(const l of LY.list)layers.push({name:l.name,visible:l.visible,locked:l.locked,opacity:l.opacity,blend:l.blend,fx:l.fx,blob:await toBlob(l.cv)});
 const P=CS.proj,now=Date.now(),thumb=th.toDataURL('image/jpeg',.7),rec={id:P.id,name:P.name,created:P.created,updated:now,w:E.W,h:E.H,params:{off:+$('#off').value,gap:+$('#gap').value,min:+$('#min').value},
  original:E.origBlob||(E.origBlob=await CS.origToBlob()),adj:E.adj,edits:E.edits,bg:E.bgT?'transparent':E.bg,maxRes:E.maxRes,paletteSnap:{name:CS.curPal().name,colors:[...CS.curPal().colors]},layers,activeIndex:LY.list.indexOf(LY.active),brushSettings:JSON.parse(JSON.stringify(st.bs))};
 await txn(['projects','meta'],'readwrite',t=>{t.objectStore('meta').put({id:P.id,name:P.name,created:P.created,updated:now,thumb});return t.objectStore('projects').put(rec)});status('Saved “'+P.name+'”')});
CS.origToBlob=()=>{const c=mk(E.orig.naturalWidth||E.orig.width,E.orig.naturalHeight||E.orig.height);c.getContext('2d').drawImage(E.orig,0,0);return toBlob(c)};
CS.loadRecord=async rec=>{clearTimeout(CS._t);const wasT=CS.testing;CS.testing=true;const p=rec.params||{off:0,gap:2,min:20};$('#off').value=p.off;$('#gap').value=p.gap;$('#min').value=p.min;
 CS.load(await createImageBitmap(rec.original),{sync:true,keep:true,blob:rec.original,adj:rec.adj,edits:rec.edits,bg:rec.bg,maxRes:rec.maxRes});CS.proj={id:rec.id,name:rec.name,created:rec.created};
 LY.list=[];for(const L of rec.layers){const l=CS.mkLayer(L.name);l.ctx.drawImage(await createImageBitmap(L.blob),0,0);Object.assign(l,{visible:L.visible,locked:L.locked,opacity:L.opacity,blend:L.blend||'normal',fx:CS.mergeFx(L.fx)});LY.list.push(l)}
 st.bs={};Object.keys(rec.brushSettings||{}).forEach(k=>{if(CS.brushes[k])st.bs[k]={...CS.brushes[k].def,...rec.brushSettings[k]}});LY.active=LY.list[rec.activeIndex]||LY.list[0];hist.u=[];hist.r=[];hist.sync();CS.syncLayers();CS.nameUI();CS.testing=wasT;if(rec.paletteSnap&&!CS.allPal().some(p=>JSON.stringify(p.colors)===JSON.stringify(rec.paletteSnap.colors))){const q=await CS.palNew(rec.paletteSnap.name+' (project)');q.colors=[...rec.paletteSnap.colors];await CS.palSave(q);CS.paletteUI()}CS.adjUI&&CS.adjUI();status(`Opened “${rec.name}” · ${E.n} regions`)};
CS.getProject=id=>txn(['projects'],'readonly',t=>t.objectStore('projects').get(id));
CS.openProject=async id=>{const r=await CS.getProject(id);if(r){await CS.loadRecord(r);$('#pp').classList.remove('show')}};
CS.listProjects=async()=>(await txn(['meta'],'readonly',t=>t.objectStore('meta').getAll())||[]).sort((a,b)=>b.updated-a.updated);
CS.putRecord=async rec=>txn(['projects','meta'],'readwrite',t=>{t.objectStore('meta').put({id:rec.id,name:rec.name,created:rec.created,updated:rec.updated,thumb:rec.thumb||''});return t.objectStore('projects').put(rec)});
CS.renameProject=async(id,name)=>{const r=await CS.getProject(id),m=(await CS.listProjects()).find(x=>x.id===id);r.name=name;r.updated=Date.now();r.thumb=m&&m.thumb;await CS.putRecord(r);if(CS.proj&&CS.proj.id===id){CS.proj.name=name;CS.nameUI()}};
CS.dupProject=async id=>{const r=await CS.getProject(id),m=(await CS.listProjects()).find(x=>x.id===id);const n={...r,id:uid(),name:r.name+' copy',created:Date.now(),updated:Date.now(),thumb:m&&m.thumb};await CS.putRecord(n);return n.id};
CS.delProject=id=>txn(['projects','meta'],'readwrite',t=>{t.objectStore('projects').delete(id);t.objectStore('meta').delete(id)});
const dataURL=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
CS.projectJSON=async id=>{const r=await CS.getProject(id);return{format:'coloring-studio-project',version:2,name:r.name,params:r.params,activeIndex:r.activeIndex,brushSettings:r.brushSettings,adj:r.adj,edits:r.edits,bg:r.bg,maxRes:r.maxRes,paletteSnap:r.paletteSnap,original:await dataURL(r.original),
 layers:await Promise.all(r.layers.map(async l=>({...l,blob:undefined,png:await dataURL(l.blob)})))}};
CS.exportProject=async id=>{const j=await CS.projectJSON(id);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(j)],{type:'application/json'}));a.download=j.name.replace(/[^\w-]+/g,'_')+'.csproj.json';a.click()};
CS.importProject=async f=>{try{const j=JSON.parse(await f.text());if(j.format!=='coloring-studio-project')throw Error('not a Coloring Studio project');const b=async u=>(await fetch(u)).blob();
 const rec={id:uid(),name:j.name+' (imported)',created:Date.now(),updated:Date.now(),params:j.params,activeIndex:j.activeIndex,brushSettings:j.brushSettings,adj:j.adj,edits:j.edits,bg:j.bg,maxRes:j.maxRes,paletteSnap:j.paletteSnap,original:await b(j.original),layers:await Promise.all(j.layers.map(async l=>({name:l.name,visible:l.visible,locked:l.locked,opacity:l.opacity,blend:l.blend,fx:l.fx,blob:await b(l.png)})))};
 await CS.putRecord(rec);await CS.openProject(rec.id)}catch(e){status('Import failed: '+e.message)}};
CS.projectsUI=async()=>{const p=$('#pp');p.classList.add('show');p.innerHTML='Loading…';const list=await CS.listProjects();p.innerHTML='';
 const top=document.createElement('div');top.className='cs-row';const bt=(t,f)=>{const e=document.createElement('button');e.textContent=t;e.onclick=f;return e};
 top.append(bt('Save now',()=>CS.save()),bt('Close',()=>p.classList.remove('show')));const imp=document.createElement('label');imp.className='cs-btn';imp.textContent='Import project file';const fi=document.createElement('input');fi.type='file';fi.accept='.json';fi.hidden=true;fi.onchange=()=>CS.importProject(fi.files[0]);imp.appendChild(fi);top.appendChild(imp);p.appendChild(top);
 if(!list.length)p.appendChild(Object.assign(document.createElement('div'),{textContent:'No saved projects yet. Open an image; it autosaves.',style:'color:var(--dim);padding:8px'}));
 list.forEach(m=>{const r=document.createElement('div');r.className='cs-row';r.style.cssText='gap:8px;padding:6px 0;border-top:1px solid #3a4260;flex-wrap:wrap';
  const im=new Image();im.src=m.thumb;im.style.cssText='width:64px;height:48px;object-fit:cover;border-radius:6px;background:#fff';const nm=document.createElement('div');nm.style.cssText='flex:1;min-width:110px';nm.textContent=m.name+(CS.proj&&CS.proj.id===m.id?' (open)':'');
  r.append(im,nm,bt('Open',()=>CS.openProject(m.id)),bt('Rename',async()=>{const n=prompt('Project name',m.name);if(n){await CS.renameProject(m.id,n);CS.projectsUI()}}),bt('Duplicate',async()=>{await CS.dupProject(m.id);CS.projectsUI()}),
   bt('Export',()=>CS.exportProject(m.id)),bt('Delete',async()=>{if(confirm('Delete “'+m.name+'”?')){await CS.delProject(m.id);CS.projectsUI()}}));p.appendChild(r)})};
