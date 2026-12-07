
/* ================= REGION DETECTION (pure functions; also run inside a Web Worker) =================
 1. Line mask by hysteresis: strong pixels (gray < seed) + weaker pixels (gray < weak) at most 2 px from a strong one.
 2. Optional despeckle (noise reduction) and manual boundary edits (add / remove line strokes) are applied to the line mask.
 3. Seeds: dilate lines by `gap` (closes small breaks) and label 4-connected non-line components.
 4. Growth: seeds expand back through the ORIGINAL non-line pixels, so a closed gap still acts as a boundary (regions meet mid-gap).
 5. Enclosed leftovers become regions; regions below the minimum area are dropped; remaining pixels near lines are absorbed so masks reach under the line art.
 6. Manual merge / recalculate edits are applied; `unc` flags regions whose boundary was bridged over a gap rather than drawn (low confidence).
 Output: Int32 label map (0 = unassigned). */
CS.otsu=g=>{const h=new Float64Array(256);for(let i=0;i<g.length;i++)h[g[i]]++;let sum=0,N=g.length;for(let i=0;i<256;i++)sum+=i*h[i];
 let wB=0,sB=0,best=-1,t=128;for(let i=0;i<256;i++){wB+=h[i];if(!wB)continue;const wF=N-wB;if(!wF)break;sB+=i*h[i];
 const d=sB/wB-(sum-sB)/wF,v=wB*wF*d*d;if(v>best){best=v;t=i}}return t};
CS.lineMask=(gray,W,H,seed,weak)=>{const N=W*H,L=new Uint8Array(N),q=new Int32Array(N),dist=new Uint8Array(N);let h=0,t=0;
 for(let p=0;p<N;p++)if(gray[p]<seed){L[p]=1;q[t++]=p}
 while(h<t){const p=q[h++],d=dist[p];if(d>=2)continue;const x=p%W,y=(p/W)|0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const n=yy*W+xx;
   if(!L[n]&&gray[n]<weak){L[n]=1;dist[n]=d+1;q[t++]=n}}}
 return L};
CS.dilate=(A,W,H,r)=>{if(!r)return A;const T=new Uint8Array(A.length),O=new Uint8Array(A.length);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(let k=-r;k<=r;k++){const xx=x+k;if(xx>=0&&xx<W&&A[y*W+xx]){v=1;break}}T[y*W+x]=v}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(let k=-r;k<=r;k++){const yy=y+k;if(yy>=0&&yy<H&&T[yy*W+x]){v=1;break}}O[y*W+x]=v}return O};
CS.despeckle=(L,W,H,min)=>{const N=W*H,seen=new Uint8Array(N),q=new Int32Array(N);
 for(let s=0;s<N;s++){if(!L[s]||seen[s])continue;let h=0,t=0;q[t++]=s;seen[s]=1;
  while(h<t){const p=q[h++],x=p%W,y=(p/W)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const n=yy*W+xx;if(L[n]&&!seen[n]){seen[n]=1;q[t++]=n}}}
  if(t<min)for(let i=0;i<t;i++)L[q[i]]=0}};
CS.stroke=(L,W,H,pts,w,v)=>{const r=Math.max(.6,w/2),stamp=(cx,cy)=>{const x0=Math.max(0,Math.floor(cx-r)),x1=Math.min(W-1,Math.ceil(cx+r)),y0=Math.max(0,Math.floor(cy-r)),y1=Math.min(H-1,Math.ceil(cy+r));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if((x-cx)*(x-cx)+(y-cy)*(y-cy)<=r*r+.25)L[y*W+x]=v};
 if(pts.length===1)stamp(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2));for(let k=0;k<=n;k++)stamp(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n)}};
CS.near=(lab,W,H,x,y,R)=>{x=Math.round(x);y=Math.round(y);for(let r=0;r<=R;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
 const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const l=lab[yy*W+xx];if(l)return l}return 0};
CS.segment=(gray,W,H,o)=>{
 const N=W*H,L=CS.lineMask(gray,W,H,o.seed,o.weak);if(o.speck>0)CS.despeckle(L,W,H,o.speck);const edits=o.edits||[];
 edits.forEach(e=>{if(e.t==='add')CS.stroke(L,W,H,e.pts,e.w,1);else if(e.t==='rem')CS.stroke(L,W,H,e.pts,e.w,0)});
 const D=CS.dilate(L,W,H,o.gap),lab=new Int32Array(N),q=new Int32Array(N);let n=0;
 const flood=(s,l,B)=>{let h=0,t=0;q[t++]=s;lab[s]=l;while(h<t){const p=q[h++],x=p%W;
  if(x>0&&!B[p-1]&&!lab[p-1]){lab[p-1]=l;q[t++]=p-1}if(x<W-1&&!B[p+1]&&!lab[p+1]){lab[p+1]=l;q[t++]=p+1}
  if(p>=W&&!B[p-W]&&!lab[p-W]){lab[p-W]=l;q[t++]=p-W}if(p<N-W&&!B[p+W]&&!lab[p+W]){lab[p+W]=l;q[t++]=p+W}}};
 for(let s=0;s<N;s++)if(!D[s]&&!lab[s])flood(s,++n,D);
 {let h=0,t=0;for(let p=0;p<N;p++)if(lab[p])q[t++]=p;
  while(h<t){const p=q[h++],l=lab[p],x=p%W;
   if(x>0&&!L[p-1]&&!lab[p-1]){lab[p-1]=l;q[t++]=p-1}if(x<W-1&&!L[p+1]&&!lab[p+1]){lab[p+1]=l;q[t++]=p+1}
   if(p>=W&&!L[p-W]&&!lab[p-W]){lab[p-W]=l;q[t++]=p-W}if(p<N-W&&!L[p+W]&&!lab[p+W]){lab[p+W]=l;q[t++]=p+W}}}
 for(let s=0;s<N;s++)if(!L[s]&&!lab[s])flood(s,++n,L);
 const area=new Int32Array(n+1);for(let p=0;p<N;p++)area[lab[p]]++;
 const map=new Int32Array(n+1);let m=0,dropped=0;for(let i=1;i<=n;i++){if(area[i]>=o.min)map[i]=++m;else dropped++}
 for(let p=0;p<N;p++)lab[p]=map[lab[p]];
 const absorb=(lim,only)=>{const dist=new Uint8Array(N);let h=0,t=0;for(let p=0;p<N;p++)if(lab[p])q[t++]=p;
  while(h<t){const p=q[h++],d=dist[p];if(d>=lim)continue;const l=lab[p],x=p%W,go=k=>{if(!lab[k]&&(!only||only[k])){lab[k]=l;dist[k]=d+1;q[t++]=k}};
   if(x>0)go(p-1);if(x<W-1)go(p+1);if(p>=W)go(p-W);if(p<N-W)go(p+W)}};
 absorb(o.gap+8);
 // ---- manual edits that act on labels ----
 let top=m;
 edits.forEach(e=>{
  if(e.t==='merge'){const a=CS.near(lab,W,H,e.a[0],e.a[1],8),b=CS.near(lab,W,H,e.b[0],e.b[1],8);if(a&&b&&a!==b)for(let p=0;p<N;p++)if(lab[p]===b)lab[p]=a}
  else if(e.t==='recalc'){const a=CS.near(lab,W,H,e.p[0],e.p[1],8);if(!a)return;
   // re-split this region with stronger gap closing (extra radius e.g)
   const reg=new Uint8Array(N);for(let p=0;p<N;p++)if(lab[p]===a)reg[p]=1;const D2=CS.dilate(L,W,H,(o.gap||0)+(e.g||4)),seen=new Uint8Array(N),comps=[];
   for(let s=0;s<N;s++){if(!reg[s]||D2[s]||seen[s])continue;let h=0,t=0;q[t++]=s;seen[s]=1;while(h<t){const p=q[h++],x=p%W,go=k=>{if(reg[k]&&!D2[k]&&!seen[k]){seen[k]=1;q[t++]=k}};if(x>0)go(p-1);if(x<W-1)go(p+1);if(p>=W)go(p-W);if(p<N-W)go(p+W)}comps.push(Array.from(q.subarray(0,t)))}
   const big=comps.filter(c=>c.length>=o.min);if(big.length<2)return;
   for(let p=0;p<N;p++)if(reg[p])lab[p]=0;big.forEach((c,i)=>{const l=i===0?a:++top;c.forEach(p=>lab[p]=l)});
   {let h=0,t=0;for(let p=0;p<N;p++)if(lab[p]&&(reg[p]))q[t++]=p;while(h<t){const p=q[h++],l=lab[p],x=p%W,go=k=>{if(reg[k]&&!lab[k]){lab[k]=l;q[t++]=k}};if(x>0)go(p-1);if(x<W-1)go(p+1);if(p>=W)go(p-W);if(p<N-W)go(p+W)}}}});
 // compact ids
 const used=new Int32Array(top+2);for(let p=0;p<N;p++)if(lab[p])used[lab[p]]=1;let c=0;for(let i=1;i<=top;i++)if(used[i])used[i]=++c;for(let p=0;p<N;p++)if(lab[p])lab[p]=used[lab[p]];
 // low-confidence flags: a region boundary that is NOT drawn by a line (bridged gap) or a very small region
 const cnt=new Int32Array(c+1),ar=new Int32Array(c+1);for(let p=0;p<N;p++){const l=lab[p];if(!l)continue;ar[l]++;if(L[p])continue;const x=p%W;
  if(x<W-1&&lab[p+1]&&lab[p+1]!==l&&!L[p+1]){cnt[l]++;cnt[lab[p+1]]++}if(p<N-W&&lab[p+W]&&lab[p+W]!==l&&!L[p+W]){cnt[l]++;cnt[lab[p+W]]++}}
 const unc=new Uint8Array(c+1);for(let l=1;l<=c;l++)unc[l]=cnt[l]>=3||ar[l]<o.min*2?1:0;
 return{lab,n:c,dropped,line:L,unc}};

/* ================= IMAGE IMPORT & ADJUSTMENT PIPELINE =================
 The original image (E.orig / E.origBlob) is never modified. The working canvas is derived from it each time:
 rotate (90° steps) → crop → scale to the working resolution → brightness/contrast → improve lines → remove noise. */
CS.defAdj=()=>({rot:0,crop:null,bright:0,contrast:0,gray:true,lines:0,denoise:0});
E.edits=[];E.adj=CS.defAdj();E.maxRes=1800;E.bg='#ffffff';E.unc=null;
CS.geom=()=>{const A=E.adj,iw=E.orig.naturalWidth||E.orig.width,ih=E.orig.naturalHeight||E.orig.height,rw=A.rot%2?ih:iw,rh=A.rot%2?iw:ih,c=A.crop||{x:0,y:0,w:1,h:1};
 const cw=rw*c.w,ch=rh*c.h,long=Math.max(cw,ch),target=Math.max(1000,Math.min(E.maxRes,long)),sc=Math.min(target/long,3);return{iw,ih,rw,rh,c,sc,W:Math.max(8,Math.round(cw*sc)),H:Math.max(8,Math.round(ch*sc))}};
CS.rebuild=(o={})=>{const A=E.adj,G=CS.geom(),{W,H,sc,c,rw,rh,iw,ih}=G,same=!o.fresh&&E.W===W&&E.H===H&&LY.list.length;
 const src=mk(W,H),cx=src.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,W,H);cx.imageSmoothingQuality='high';cx.save();cx.scale(sc,sc);cx.translate(-c.x*rw,-c.y*rh);
 if(A.rot===1){cx.translate(rw,0);cx.rotate(Math.PI/2)}else if(A.rot===2){cx.translate(rw,rh);cx.rotate(Math.PI)}else if(A.rot===3){cx.translate(0,rh);cx.rotate(Math.PI*1.5)}
 cx.drawImage(E.orig,0,0,iw,ih);cx.restore();
 const px=cx.getImageData(0,0,W,H).data,g=new Uint8Array(W*H),bf=1+A.contrast/100,bo=A.bright*1.28;
 for(let i=0;i<g.length;i++){let v=.299*px[i*4]+.587*px[i*4+1]+.114*px[i*4+2];if(A.bright||A.contrast)v=(v-128)*bf+128+bo;g[i]=v<0?0:v>255?255:v}
 if(A.denoise>0){const T=255-70*A.denoise;for(let i=0;i<g.length;i++)if(g[i]>=T)g[i]=255;
  if(A.denoise>=.5){const c2=g.slice();for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const p=y*W+x;if(c2[p]<128&&c2[p-1]>=128&&c2[p+1]>=128&&c2[p-W]>=128&&c2[p+W]>=128&&c2[p-W-1]>=128&&c2[p-W+1]>=128&&c2[p+W-1]>=128&&c2[p+W+1]>=128)g[p]=255}}}
 if(A.lines>0){const c2=g.slice();for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const p=y*W+x;let m=c2[p];for(let k of[-W-1,-W,-W+1,-1,1,W-1,W,W+1])if(c2[p+k]<m)m=c2[p+k];g[p]=c2[p]+(m-c2[p])*A.lines}}
 E.W=W;E.H=H;E.gray=g;E.rgb=px;E.otsu=CS.otsu(g);E.src=src;
 if(!same){TC=mk(W,H);LC=mk(W,H);OV=mk(W,H);DBG=mk(W,H);UNC=mk(W,H);OV.className='cs-ov';OV.style.opacity=0;S=mk(W,H);S2=mk(W,H);M=mk(W,H);
  tctx=TC.getContext('2d');sctx=S.getContext('2d');s2ctx=S2.getContext('2d');mctx=M.getContext('2d');octx=OV.getContext('2d');maskData=mctx.createImageData(W,H);dbg.mod=new Uint8Array(W*H);
  world.style.width=W+'px';world.style.height=H+'px';LY.list=[CS.mkLayer('Colors')];LY.active=LY.list[0];cs=null;hist.u=[];hist.r=[];hist.sync();E.lab=null}
 const li=new ImageData(W,H);for(let i=0;i<g.length;i++){li.data[i*4+3]=Math.max(0,Math.min(255,(235-g[i])/165*255));if(A.gray){li.data[i*4]=li.data[i*4+1]=li.data[i*4+2]=25}else{li.data[i*4]=px[i*4];li.data[i*4+1]=px[i*4+1];li.data[i*4+2]=px[i*4+2]}}
 LC.getContext('2d').putImageData(li,0,0);DBG.style.display=dbg.on?'':'none';CS.syncLayers();cur.id=0;$('#empty').style.display='none';
 if(!same||o.fit)CS.fit();if(o.sync)return CS.runDetect();CS.detect()};
CS.load=(img,opt={})=>{E.orig=img;E.origBlob=opt.blob||null;E.adj=opt.adj?{...CS.defAdj(),...opt.adj}:CS.defAdj();E.edits=opt.edits||[];E.bg=opt.bg&&opt.bg!=='transparent'?opt.bg:'#ffffff';E.bgT=opt.bg==='transparent';E.maxRes=opt.maxRes||E.maxRes;
 world.innerHTML='';const r=CS.rebuild({fresh:true,sync:opt.sync});if(!opt.keep)CS.newProject(opt.name);return r};
/* ---- detection settings → segmentation parameters ---- */
CS.params=()=>{const off=+$('#off').value,seed=Math.max(60,Math.min(200,E.otsu+off));return{seed,weak:Math.min(245,seed+(+$('#edge').value)),gap:+$('#gap').value,min:+$('#min').value,speck:+$('#noise').value,edits:E.edits}};
CS.applyResult=(r,ms)=>{E.lab=r.lab;E.n=r.n;E.unc=r.unc;cur.id=0;octx&&octx.clearRect(0,0,E.W,E.H);const nu=r.unc?r.unc.reduce((a,b)=>a+b,0):0;
 status(`${r.n} regions${nu?` (${nu} uncertain)`:''} · ${E.W}×${E.H} · ${ms} ms. Tap a region and paint.`);CS.drawUncertain&&CS.drawUncertain()};
CS.runDetect=()=>{CS._did=(CS._did||0)+1;const t0=performance.now(),r=CS.segment(E.gray,E.W,E.H,CS.params());CS.applyResult(r,Math.round(performance.now()-t0));return r};
CS.workerSrc=()=>`const CS={};CS.lineMask=${CS.lineMask};CS.dilate=${CS.dilate};CS.despeckle=${CS.despeckle};CS.stroke=${CS.stroke};CS.near=${CS.near};CS.segment=${CS.segment};
onmessage=e=>{const d=e.data,r=CS.segment(d.gray,d.W,d.H,d.o);postMessage({id:d.id,lab:r.lab,n:r.n,dropped:r.dropped,unc:r.unc},[r.lab.buffer])}`;
CS.detect=()=>{status('Detecting regions…');const id=CS._did=(CS._did||0)+1;E.lab=null;
 try{if(CS.worker===undefined){CS.worker=new Worker(URL.createObjectURL(new Blob([CS.workerSrc()],{type:'text/javascript'})));CS.worker.onmessage=e=>{if(e.data.id!==CS._did)return;CS.applyResult({lab:e.data.lab,n:e.data.n,unc:e.data.unc},Math.round(performance.now()-CS._t0));CS.onDetected&&CS.onDetected()};
   CS.worker.onerror=()=>{CS.worker=null;CS.workerFailed=true;CS.runDetect();CS.onDetected&&CS.onDetected()}}
  if(CS.worker){CS._t0=performance.now();CS.worker.postMessage({id,gray:E.gray,W:E.W,H:E.H,o:CS.params()});return}}catch(_){CS.worker=null;CS.workerFailed=true}
 setTimeout(()=>{if(id===CS._did){CS.runDetect();CS.onDetected&&CS.onDetected()}},20)};
CS.detectDone=()=>new Promise(r=>{const t=()=>E.lab?r():setTimeout(t,15);t()});
CS.openFile=f=>{if(!f)return;if(!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)&&!/\.(svg|png|jpe?g|webp)$/i.test(f.name)){status('Unsupported file type: '+(f.type||f.name)+'. Use PNG, JPG, WebP or SVG.');return}
 const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{CS.load(im,{blob:f,name:f.name.replace(/\.[^.]+$/,'')});URL.revokeObjectURL(u)};im.onerror=()=>status('Could not decode that image (is the file corrupt?).');im.src=u};
CS.sample=()=>{const c=CS.scene('mix',{W:900,lw:5,gapPx:4}).canvas;CS.load(c,{name:'Sample'})};
/* ---- low-confidence regions: only drawn when the user turns "Show uncertain regions" on ---- */
CS.drawUncertain=()=>{if(!UNC)return;UNC.style.display=st.uncertain&&E.unc?'':'none';if(!st.uncertain||!E.unc||!E.lab)return;const W=E.W,H=E.H,im=new ImageData(W,H),d=im.data;
 for(let p=0;p<W*H;p++){const l=E.lab[p];if(l&&E.unc[l]){d[p*4]=255;d[p*4+1]=140;d[p*4+2]=0;d[p*4+3]=120}}UNC.getContext('2d').putImageData(im,0,0)};
