
/* ================= STAGE 4 TOOLS: eyedropper, gradient, manual region correction, brush presets ================= */
CS.brushes.eyedropper={label:'Eyedropper',group:'Effects',kind:'pick',def:D({}),controls:[]};
CS.brushes.gradient={label:'Gradient',group:'Effects',kind:'gradient',def:D({}),controls:[]};
CS.brushes.redit={label:'Edit regions',group:'Effects',kind:'redit',def:D({}),controls:[]};
CS.registerBrush=(key,def)=>{if(CS.brushes[key])throw Error('brush exists: '+key);if(!def.label||!def.kind||!def.def||!def.controls)throw Error('incomplete brush definition');if((def.kind==='paint'||def.kind==='erase')&&typeof def.dab!=='function')throw Error('brush needs dab()');
 def.group=def.group||'Artistic';CS.brushes[key]=def;CS.refreshPicker&&CS.refreshPicker();return key};

/* ---- eyedropper: samples visible artwork (all layers, with blend modes and opacity), the active layer only, or artwork + line art ---- */
CS.samplePx=(x,y,mode)=>{x=Math.max(0,Math.min(E.W-1,Math.round(x)));y=Math.max(0,Math.min(E.H-1,Math.round(y)));
 if(mode==='layer'){const d=LY.active.ctx.getImageData(x,y,1,1).data;return d[3]?[d[0],d[1],d[2]]:null}
 const c=mk(1,1),k=c.getContext('2d');k.fillStyle=E.bgT?'#ffffff':E.bg;k.fillRect(0,0,1,1);
 LY.list.forEach(l=>{if(!l.visible)return;k.globalAlpha=l.opacity;k.globalCompositeOperation=CS.blendOp(l);k.drawImage(l.cv,x,y,1,1,0,0,1,1)});k.globalAlpha=1;k.globalCompositeOperation='source-over';
 if(mode==='lines')k.drawImage(LC,x,y,1,1,0,0,1,1);const d=k.getImageData(0,0,1,1).data;return[d[0],d[1],d[2]]};
CS.pick=p=>{const c=CS.samplePx(p.x,p.y,st.pickFrom||'all');if(!c){status('That spot is empty on the active layer.');return}CS.setColor('#'+c.map(v=>v.toString(16).padStart(2,'0')).join(''),'pick')};

/* ---- gradient tool: drag to set direction/length; applied through the region mask like every other operation ---- */
CS.grad={type:'linear',stops:[{c:'#e8576b',p:0},{c:'#ffd166',p:.5},{c:'#4a90d9',p:1}]};
CS.gradGuide=(a,b)=>{if(!octx)return;octx.globalCompositeOperation='source-over';octx.clearRect(0,0,E.W,E.H);if(!a){OV.style.opacity=st.highlight&&cur.id?1:0;if(st.highlight&&cur.id)CS.select(cur.id);return}
 OV.style.opacity=1;octx.lineCap='round';[['#000',7],['#fff',3]].forEach(([c,w])=>{octx.strokeStyle=c;octx.lineWidth=w/view.s*1.4;octx.beginPath();octx.moveTo(a.x,a.y);octx.lineTo(b.x,b.y);octx.stroke()});
 octx.fillStyle='#fff';octx.strokeStyle='#000';octx.lineWidth=2/view.s;octx.beginPath();octx.arc(a.x,a.y,6/view.s,0,7);octx.fill();octx.stroke()};
CS.doGradient=()=>{const c=CS.clipRect({x0:cur.x0,y0:cur.y0,x1:cur.x1,y1:cur.y1});if(!c)return;const{x,y,w,h}=c;let a=cs.g0,b=cs.g1;saveTiles(x,y,w,h);
 if(Math.hypot(b.x-a.x,b.y-a.y)<3){a={x:x+w/2,y};b={x:x+w/2,y:y+h}}
 sctx.globalCompositeOperation='source-over';sctx.clearRect(x,y,w,h);
 const g=CS.grad.type==='radial'?sctx.createRadialGradient(a.x,a.y,0,a.x,a.y,Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))):sctx.createLinearGradient(a.x,a.y,b.x,b.y);
 [...CS.grad.stops].sort((m,n)=>m.p-n.p).forEach(s=>g.addColorStop(Math.max(0,Math.min(1,s.p)),s.c));sctx.fillStyle=g;sctx.fillRect(x,y,w,h);cut(x,y,w,h);
 cs.ctx.save();cs.ctx.globalAlpha=cs.op;cs.ctx.drawImage(S,x,y,w,h,x,y,w,h);cs.ctx.restore()};

/* ---- manual region correction: edits are stored as data and replayed by the segmentation (also inside the worker) ---- */
CS.rtool='add';
CS.editGuide=(pts,rem)=>{if(!octx)return;octx.globalCompositeOperation='source-over';octx.clearRect(0,0,E.W,E.H);OV.style.opacity=1;if(!pts)return;octx.lineCap='round';octx.lineJoin='round';
 [['#000',6],[rem?'#ff4d4d':'#00e5ff',3]].forEach(([c,w])=>{octx.strokeStyle=c;octx.lineWidth=w/view.s*1.4;octx.beginPath();pts.forEach((p,i)=>i?octx.lineTo(p.x,p.y):octx.moveTo(p.x,p.y));octx.stroke()})};
CS.editBegin=(e,p)=>{cs={redit:true,pid:e.pointerId,tiles:new Map(),pts:[p],start:p,raw:p,last:p};if(['add','rem'].includes(CS.rtool))CS.editGuide(cs.pts,CS.rtool==='rem')};
CS.editMove=p=>{const t=CS.rtool;if(t==='add'||t==='rem'){const l=cs.pts[cs.pts.length-1];if(Math.hypot(p.x-l.x,p.y-l.y)>=2)cs.pts.push(p);CS.editGuide(cs.pts,t==='rem')}else if(t==='gap'||t==='split'){cs.pts=[cs.start,p];CS.editGuide(cs.pts)}cs.raw=p};
CS.editApply=op=>{E.edits.push(op);CS.runDetect();hist.u.push({undo:()=>{E.edits.pop();CS.runDetect();CS.drawUncertain()},redo:()=>{E.edits.push(op);CS.runDetect()}});hist.r=[];hist.sync();CS.dirty();CS.layersUI&&CS.layersUI()};
CS.editEnd=()=>{const t=CS.rtool,pts=cs.pts,p=cs.raw,st0=cs.start;cs=null;CS.editGuide(null);OV.style.opacity=0;if(!E.lab)return;const q=pts.map(a=>[Math.round(a.x*10)/10,Math.round(a.y*10)/10]),len=pts.reduce((s,a,i)=>i?s+Math.hypot(a.x-pts[i-1].x,a.y-pts[i-1].y):0,0);
 if(t==='add'||t==='rem'){if(len<3){status('Drag along the boundary you want to '+(t==='add'?'add.':'remove.'));return}CS.editApply({t,pts:q,w:t==='add'?3:9});status(t==='add'?'Boundary added.':'Boundary removed.')}
 else if(t==='gap'||t==='split'){if(len<3){status('Drag from one side to the other.');return}CS.editApply({t:'add',pts:[q[0],q[q.length-1]],w:3});status(t==='gap'?'Gap closed.':'Region split along your line.')}
 else if(t==='merge'){const id=CS.regionAt(p.x,p.y);if(!id){status('Tap inside a region.');return}if(!CS._mergeA){CS._mergeA=[p.x,p.y];status('Now tap the region to merge it into.');return}
  const a=CS._mergeA;CS._mergeA=null;CS.editApply({t:'merge',a:[a[0],a[1]],b:[p.x,p.y]});status('Regions merged.')}
 else if(t==='recalc'){if(!CS.regionAt(p.x,p.y)){status('Tap inside a region.');return}const before=E.n;CS.editApply({t:'recalc',p:[p.x,p.y],g:4});status(E.n>before?'Region recalculated and split.':'Region recalculated (no further split found).')}};

/* ---- brush presets (built-in + user presets stored in IndexedDB) ---- */
CS.presets=[
 {id:'b-pencil-hb',name:'Soft HB',tool:'pencil',settings:{flow:.5,dens:.35,tilt:.8},size:14},{id:'b-pencil-4b',name:'Dark 4B',tool:'pencil',settings:{flow:.95,dens:.9,tilt:.8},size:22},
 {id:'b-wc-wet',name:'Wet wash',tool:'watercolor',settings:{flow:.55,tex:.3,smooth:.6},size:80},{id:'b-wc-dry',name:'Dry brush',tool:'watercolor',settings:{flow:.25,tex:.85,smooth:.2},size:50},
 {id:'b-oil-thick',name:'Thick impasto',tool:'oil',settings:{flow:1,dens:.95},size:60},{id:'b-oil-dry',name:'Dry bristle',tool:'oil',settings:{flow:.7,dens:.3},size:50},
 {id:'b-air-mist',name:'Fine mist',tool:'airbrush',settings:{flow:.4,dens:.3},size:80},{id:'b-air-heavy',name:'Heavy spray',tool:'airbrush',settings:{flow:.9,dens:1},size:100},
 {id:'b-ink-cal',name:'Calligraphy',tool:'ink',settings:{ps:1,smooth:.8,sp:.04},size:16},{id:'b-char-soft',name:'Soft smudge charcoal',tool:'charcoal',settings:{flow:.6,tex:.5},size:50},
 {id:'b-blur-soft',name:'Gentle blur',tool:'blur',settings:{flow:.3,amount:4,hard:.1},size:80},{id:'b-smudge-heavy',name:'Heavy smudge',tool:'smudge',settings:{flow:.85,hard:.6},size:60}].map(p=>({...p,builtin:true}));
CS.userPresets=[];
CS.applyPreset=p=>{const B=CS.brushes[p.tool];if(!B)return;st.bs[p.tool]={...B.def,...p.settings};if(p.size)st.size=p.size;$('#size').value=Math.min(600,st.size);CS.selectTool(p.tool);if(p.opacity){st.opacity=p.opacity;$('#opa').value=Math.round(p.opacity*100)}CS.dirty()};
CS.savePreset=async name=>{if(!name)return;const t=st.tool,p={id:'u'+uid(),name,tool:t,settings:{...CS.bset(t)},size:st.size,opacity:st.opacity};CS.userPresets.push(p);await CS.kvPutStore('presets',p);CS.bsUI();return p};
CS.deletePreset=async id=>{CS.userPresets=CS.userPresets.filter(p=>p.id!==id);await CS.kvDelStore('presets',id);CS.bsUI()};
