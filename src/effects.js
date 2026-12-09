
/* ================= STAGE 4: BLEND MODES & LAYER EFFECTS =================
 Per layer: blend mode, drop shadow, glow, color adjustment. Effects are non-destructive properties (saved with the project).
 On screen they use CSS (mix-blend-mode, filter); exports / merges / thumbnails use canvas equivalents, so both agree.
 "Bake" turns the effects into pixels, optionally only inside the selected region (through the region mask M). */
CS.BLENDS=['normal','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'];
CS.blendOp=l=>!l.blend||l.blend==='normal'?'source-over':l.blend;
CS.defFx=()=>({shadow:{on:false,x:6,y:6,blur:8,color:'#000000',op:.5},glow:{on:false,blur:10,color:'#ffe066',op:.8},adj:{hue:0,sat:100,bright:100,contrast:100}});
CS.mergeFx=f=>{const d=CS.defFx();return{shadow:{...d.shadow,...(f&&f.shadow)},glow:{...d.glow,...(f&&f.glow)},adj:{...d.adj,...(f&&f.adj)}}};
CS.adjOn=a=>a.hue!==0||a.sat!==100||a.bright!==100||a.contrast!==100;
CS.hasFx=l=>l.fx&&(l.fx.shadow.on||l.fx.glow.on||CS.adjOn(l.fx.adj));
const rgbaStr=(hex,a)=>{const[r,g,b]=hex2rgb(hex);return`rgba(${r},${g},${b},${a})`};
CS.cssFilter=l=>{if(!CS.hasFx(l))return'';const f=l.fx,p=[];if(CS.adjOn(f.adj))p.push(`hue-rotate(${f.adj.hue}deg) saturate(${f.adj.sat/100}) brightness(${f.adj.bright/100}) contrast(${f.adj.contrast/100})`);
 if(f.glow.on)p.push(`drop-shadow(0px 0px ${f.glow.blur}px ${rgbaStr(f.glow.color,f.glow.op)})`);if(f.shadow.on)p.push(`drop-shadow(${f.shadow.x}px ${f.shadow.y}px ${f.shadow.blur}px ${rgbaStr(f.shadow.color,f.shadow.op)})`);return p.join(' ')};
/* pixel version of the CSS filter functions hue-rotate / saturate / brightness / contrast (same matrices as the Filter Effects spec) */
CS.adjustPixels=(cv,a)=>{const x=cv.getContext('2d'),im=x.getImageData(0,0,cv.width,cv.height),d=im.data,th=a.hue*Math.PI/180,c=Math.cos(th),s=Math.sin(th),sa=a.sat/100,br=a.bright/100,ct=a.contrast/100;
 const hm=[.213+c*.787-s*.213,.715-c*.715-s*.715,.072-c*.072+s*.928,.213-c*.213+s*.143,.715+c*.285+s*.140,.072-c*.072-s*.283,.213-c*.213-s*.787,.715-c*.715+s*.715,.072+c*.928+s*.072];
 const sm=[.213+.787*sa,.715-.715*sa,.072-.072*sa,.213-.213*sa,.715+.285*sa,.072-.072*sa,.213-.213*sa,.715-.715*sa,.072+.928*sa],cl=v=>v<0?0:v>255?255:v;
 for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;let r=d[i],g=d[i+1],b=d[i+2],r1,g1,b1;
  r1=hm[0]*r+hm[1]*g+hm[2]*b;g1=hm[3]*r+hm[4]*g+hm[5]*b;b1=hm[6]*r+hm[7]*g+hm[8]*b;r=cl(r1);g=cl(g1);b=cl(b1);
  r1=sm[0]*r+sm[1]*g+sm[2]*b;g1=sm[3]*r+sm[4]*g+sm[5]*b;b1=sm[6]*r+sm[7]*g+sm[8]*b;r=cl(r1)*br;g=cl(g1)*br;b=cl(b1)*br;
  d[i]=cl(ct*r+(1-ct)*127.5);d[i+1]=cl(ct*g+(1-ct)*127.5);d[i+2]=cl(ct*b+(1-ct)*127.5)}
 x.putImageData(im,0,0)};
const shadowPass=(src,dx,dy,blur,col,op)=>{const o=mk(src.width,src.height),x=o.getContext('2d');x.shadowColor=rgbaStr(col,op);x.shadowBlur=blur;x.shadowOffsetX=dx;x.shadowOffsetY=dy;x.drawImage(src,0,0);return o};
CS.renderLayer=l=>{if(!CS.hasFx(l))return l.cv;let r=mk(l.cv.width,l.cv.height);r.getContext('2d').drawImage(l.cv,0,0);const f=l.fx;
 if(CS.adjOn(f.adj))CS.adjustPixels(r,f.adj);if(f.glow.on)r=shadowPass(r,0,0,f.glow.blur,f.glow.color,f.glow.op);if(f.shadow.on)r=shadowPass(r,f.shadow.x,f.shadow.y,f.shadow.blur,f.shadow.color,f.shadow.op);return r};
CS.composite=(lines=true,opt={})=>{const c=mk(E.W,E.H),x=c.getContext('2d');if(!(opt.transparent||E.bgT)){x.fillStyle=E.bg;x.fillRect(0,0,E.W,E.H)}
 LY.list.forEach(l=>{if(!l.visible)return;x.globalAlpha=l.opacity;x.globalCompositeOperation=CS.blendOp(l);x.drawImage(CS.renderLayer(l),0,0)});x.globalAlpha=1;x.globalCompositeOperation='source-over';if(lines)x.drawImage(LC,0,0);return c};
CS.mergeDown=()=>{const l=LY.active,i=LY.list.indexOf(l);if(i<1){status('Nothing below to merge into.');return}const low=LY.list[i-1],bk=mk(E.W,E.H);bk.getContext('2d').drawImage(low.cv,0,0);
 CS.cmd(()=>{low.ctx.save();low.ctx.globalAlpha=l.visible?l.opacity:0;low.ctx.globalCompositeOperation=CS.blendOp(l);low.ctx.drawImage(CS.renderLayer(l),0,0);low.ctx.restore();LY.list.splice(LY.list.indexOf(l),1);LY.active=low;CS.syncLayers()},
  ()=>{low.ctx.clearRect(0,0,E.W,E.H);low.ctx.drawImage(bk,0,0);LY.list.splice(i,0,l);LY.active=l;CS.syncLayers()})};
/* live editing with one undo step per drag */
CS.fxSnap=l=>JSON.stringify({blend:l.blend,fx:l.fx});CS.fxRestore=(l,s)=>{const o=JSON.parse(s);l.blend=o.blend;l.fx=CS.mergeFx(o.fx);CS.syncLayers();CS.fxUI&&CS.fxUI()};
CS.fxLive=(l,fn)=>{if(l._fx0===undefined)l._fx0=CS.fxSnap(l);fn();CS.syncLayers()};
CS.fxCommit=l=>{const a=l._fx0,b=CS.fxSnap(l);delete l._fx0;if(a===undefined||a===b)return;hist.u.push({undo:()=>CS.fxRestore(l,a),redo:()=>CS.fxRestore(l,b)});hist.r=[];hist.sync();CS.dirty()};
CS.fxSet=(l,fn)=>{CS.fxLive(l,fn);CS.fxCommit(l)};
/* bake effects into pixels; with regionOnly the result replaces pixels strictly inside the selected region's mask */
CS.bakeFx=regionOnly=>{const l=LY.active;if(l.locked){status('This layer is locked.');return false}if(!CS.hasFx(l)){status('This layer has no effects to bake.');return false}
 const before=mk(E.W,E.H);before.getContext('2d').drawImage(l.cv,0,0);const fx0=CS.fxSnap(l),useR=regionOnly&&cur.id&&E.lab,rendered=CS.renderLayer(l);const after=mk(E.W,E.H),ax=after.getContext('2d');
 if(useR){ax.drawImage(before,0,0);ax.globalCompositeOperation='destination-out';ax.drawImage(M,0,0);const t=mk(E.W,E.H),tx=t.getContext('2d');tx.drawImage(rendered,0,0);tx.globalCompositeOperation='destination-in';tx.drawImage(M,0,0);ax.globalCompositeOperation='source-over';ax.drawImage(t,0,0)}
 else ax.drawImage(rendered,0,0);
 const reset=()=>{l.fx=CS.defFx()};CS.cmd(()=>{l.ctx.clearRect(0,0,E.W,E.H);l.ctx.drawImage(after,0,0);reset();CS.syncLayers();CS.fxUI&&CS.fxUI()},()=>{l.ctx.clearRect(0,0,E.W,E.H);l.ctx.drawImage(before,0,0);CS.fxRestore(l,fx0)});return true};
CS.fxPanel=()=>{const p=$('#fp');p.innerHTML='<div id="fxbody"></div>';CS.fxUI()};
CS.fxUI=()=>{const b=$('#fxbody');if(!b)return;const l=LY.active,f=l.fx;b.innerHTML='';
 const row=(label,el)=>{const d=document.createElement('label');d.append(label+' ',el);d.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;margin:3px 0';b.appendChild(d);return d};
 const hd=t=>{const h=document.createElement('div');h.className='cs-lbl';h.textContent=t;b.appendChild(h)};
 const sl=(o,key,mn,mx,step,fmt=v=>v)=>{const i=document.createElement('input');i.type='range';i.min=mn;i.max=mx;i.step=step;i.value=o[key];const v=document.createElement('span');v.textContent=fmt(o[key]);v.style.minWidth='42px';
  i.oninput=()=>{CS.fxLive(l,()=>{o[key]=+i.value});v.textContent=fmt(+i.value)};i.onchange=()=>CS.fxCommit(l);const w=document.createElement('span');w.style.cssText='display:flex;gap:6px;align-items:center';w.append(i,v);return w};
 const col=(o,key)=>{const i=document.createElement('input');i.type='color';i.value=o[key];i.oninput=()=>CS.fxLive(l,()=>{o[key]=i.value});i.onchange=()=>CS.fxCommit(l);return i};
 const tog=(o,t)=>{const k=document.createElement('button');k.textContent=o.on?t+': on':t+': off';k.classList.toggle('on',o.on);k.onclick=()=>{CS.fxSet(l,()=>{o.on=!o.on});CS.fxUI()};b.appendChild(k)};
 const h0=document.createElement('div');h0.textContent='Layer “'+l.name+'”';h0.style.fontWeight='600';b.appendChild(h0);
 const sel=document.createElement('select');CS.BLENDS.forEach(m=>{const o=document.createElement('option');o.value=m;o.textContent=m.replace('-',' ');sel.appendChild(o)});sel.value=l.blend||'normal';sel.onchange=()=>CS.fxSet(l,()=>{l.blend=sel.value});row('Blend mode',sel);
 hd('Drop shadow');tog(f.shadow,'Shadow');row('Offset X',sl(f.shadow,'x',-60,60,1));row('Offset Y',sl(f.shadow,'y',-60,60,1));row('Blur',sl(f.shadow,'blur',0,40,1));row('Color',col(f.shadow,'color'));row('Opacity',sl(f.shadow,'op',0,1,.05));
 hd('Glow');tog(f.glow,'Glow');row('Blur',sl(f.glow,'blur',0,60,1));row('Color',col(f.glow,'color'));row('Opacity',sl(f.glow,'op',0,1,.05));
 hd('Color adjustment');row('Hue',sl(f.adj,'hue',-180,180,1,v=>v+'°'));row('Saturation',sl(f.adj,'sat',0,300,1,v=>v+'%'));row('Brightness',sl(f.adj,'bright',0,200,1,v=>v+'%'));row('Contrast',sl(f.adj,'contrast',0,200,1,v=>v+'%'));
 const r=document.createElement('div');r.className='cs-row';r.style.marginTop='8px';const mb=(t,fn)=>{const e=document.createElement('button');e.textContent=t;e.onclick=fn;r.appendChild(e)};
 mb('Reset effects',()=>{CS.fxSet(l,()=>{l.fx=CS.defFx();l.blend='normal'});CS.fxUI()});mb('Bake into layer',()=>{CS.bakeFx(false)});mb('Bake in selected region',()=>{if(!cur.id){status('Select a region first (tap it with a brush).');return}CS.bakeFx(true)});b.appendChild(r)};
