
/* ================= STAGE 4: COLOR MANAGEMENT =================
 Wheel (hue ring + saturation/value square), RGB / HSL sliders, HEX input, opacity, recent colors, favorites, built-in and custom palettes.
 Custom palettes, favorites, recent colors and brush presets live in the module's own IndexedDB (stores: palettes, prefs, presets). */
const hex2rgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]};
const rgb2hex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const rgb2hsv=(r,g,b)=>{r/=255;g/=255;b/=255;const m=Math.max(r,g,b),n=Math.min(r,g,b),d=m-n;let h=0;if(d){h=m===r?((g-b)/d+6)%6:m===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,m?d/m:0,m]};
const hsv2rgb=(h,s,v)=>{const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r,g,b;[r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return[(r+m)*255,(g+m)*255,(b+m)*255]};
const rgb2hsl=(r,g,b)=>{r/=255;g/=255;b/=255;const m=Math.max(r,g,b),n=Math.min(r,g,b),l=(m+n)/2,d=m-n;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=m===r?((g-b)/d+6)%6:m===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s,l]};
const hsl2rgb=(h,s,l)=>{const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;let r,g,b;[r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return[(r+m)*255,(g+m)*255,(b+m)*255]};
CS.colorMath={hex2rgb,rgb2hex,rgb2hsv,hsv2rgb,rgb2hsl,hsl2rgb};
CS.hsv=[0,.8,.9];CS.recent=[];CS.favs=[];CS.userPal=[];
CS.builtinPal=[
 {id:'p-pastel',name:'Pastel',colors:['#ffd1dc','#ffe5b4','#fdfd96','#c1f0c1','#b5ead7','#c7ceea','#e2c6f0','#f8c8dc','#ffdac1','#d4f0f0','#e6e6fa','#fff0f5']},
 {id:'p-vivid',name:'Vivid',colors:['#e63946','#f77f00','#fcbf49','#2a9d8f','#06d6a0','#118ab2','#3a86ff','#8338ec','#ff006e','#ffbe0b','#fb5607','#7209b7']},
 {id:'p-earth',name:'Earth',colors:['#3d2c1e','#6f4e37','#a47148','#c9a66b','#e0c9a6','#7a8450','#4a5d23','#8b5a2b','#b5651d','#d2b48c','#556b2f','#8a7968']},
 {id:'p-skin',name:'Skin tones',colors:['#ffe0bd','#f5cba7','#e8b88a','#d2a074','#c68642','#a9713c','#8d5524','#6b4423','#4a2f1b','#f1c27d','#e0ac69','#3b2219']},
 {id:'p-ocean',name:'Ocean',colors:['#03045e','#023e8a','#0077b6','#0096c7','#00b4d8','#48cae4','#90e0ef','#ade8f4','#caf0f8','#2a9d8f','#264653','#e9f5f9']},
 {id:'p-candy',name:'Candy',colors:['#ff5e78','#ff9ecd','#ffc2e2','#b28dff','#aff8d8','#fff5ba','#ffabab','#85e3ff','#6eb5ff','#ffcbc1','#d5aaff','#97a2ff']},
 {id:'p-forest',name:'Forest',colors:['#081c15','#1b4332','#2d6a4f','#40916c','#52b788','#74c69d','#95d5b2','#b7e4c7','#d8f3dc','#6b705c','#a5a58d','#ddbea9']},
 {id:'p-grey',name:'Greys',colors:['#000000','#1a1a1a','#333333','#4d4d4d','#666666','#808080','#999999','#b3b3b3','#cccccc','#e6e6e6','#f2f2f2','#ffffff']}];
CS.palActive='p-vivid';CS.palSel=-1;
CS.allPal=()=>[...CS.builtinPal.map(p=>({...p,builtin:true})),...CS.userPal];
CS.curPal=()=>CS.allPal().find(p=>p.id===CS.palActive)||CS.builtinPal[0];
/* ---- IndexedDB key/value helpers (stores created in the shared DB upgrade) ---- */
CS.kvPutStore=(s,v)=>txn([s],'readwrite',t=>t.objectStore(s).put(v));
CS.kvDelStore=(s,k)=>txn([s],'readwrite',t=>t.objectStore(s).delete(k));
CS.kvGetAll=s=>txn([s],'readonly',t=>t.objectStore(s).getAll());
CS.pref=(k,v)=>CS.kvPutStore('prefs',{k,v});
CS.initPrefs=async()=>{try{const all=await CS.kvGetAll('prefs'),g=k=>(all.find(x=>x.k===k)||{}).v;CS.recent=g('recent')||[];CS.favs=g('favs')||[];CS.palActive=g('palActive')||CS.palActive;
  const s=g('settings')||{};if(s.historyLimit){hist.max=s.historyLimit}if(s.rotate2)st.rotate2=true;CS.settings=s;
  CS.userPal=(await CS.kvGetAll('palettes')).sort((a,b)=>a.created-b.created);CS.userPresets=await CS.kvGetAll('presets')}catch(e){CS.prefsError=e.message}
 CS.paletteUI&&CS.paletteUI();CS.quickUI&&CS.quickUI()};
CS.saveSetting=(k,v)=>{CS.settings=CS.settings||{};CS.settings[k]=v;return CS.pref('settings',CS.settings).catch(()=>{})};
/* ---- current color ---- */
CS.setColor=(hex,from)=>{hex=hex.toLowerCase();st.color=hex;const[r,g,b]=hex2rgb(hex),h=rgb2hsv(r,g,b);if(from!=='wheel'){CS.hsv=[h[1]>0&&h[2]>0?h[0]:CS.hsv[0],h[1],h[2]]}
 const sw=$('#sw');if(sw)sw.style.background=hex;CS.colorUI&&CS.colorUI(from)};
CS.setOpacity=v=>{st.opacity=st.userOpa=v;$('#opa').value=Math.round(v*100);CS.colorUI&&CS.colorUI('op')};
CS.pushRecent=hex=>{hex=hex.toLowerCase();CS.recent=[hex,...CS.recent.filter(c=>c!==hex)].slice(0,20);clearTimeout(CS._rt);CS._rt=setTimeout(()=>CS.pref('recent',CS.recent).catch(()=>{}),800);CS.recentUI&&CS.recentUI()};
CS.onPaint=()=>{if(CS.testing)return;const B=CS.brushes[st.tool];if(B.kind==='paint'||B.kind==='fill'||B.kind==='gradient')CS.pushRecent(st.color)};
CS.toggleFav=()=>{const h=st.color.toLowerCase();CS.favs=CS.favs.includes(h)?CS.favs.filter(c=>c!==h):[h,...CS.favs].slice(0,40);CS.pref('favs',CS.favs).catch(()=>{});CS.colorUI('fav');CS.favUI&&CS.favUI()};
/* ---- palettes ---- */
CS.palSave=p=>CS.kvPutStore('palettes',{id:p.id,name:p.name,colors:p.colors,created:p.created||Date.now()});
CS.palNew=async name=>{const p={id:'pal'+uid(),name:name||'My palette',colors:[],created:Date.now()};CS.userPal.push(p);await CS.palSave(p);CS.palActive=p.id;CS.pref('palActive',p.id).catch(()=>{});CS.paletteUI();return p};
CS.palRename=async(id,name)=>{const p=CS.userPal.find(x=>x.id===id);if(!p||!name)return false;p.name=name;await CS.palSave(p);CS.paletteUI();return true};
CS.palDup=async id=>{const s=CS.allPal().find(x=>x.id===id);if(!s)return;const p={id:'pal'+uid(),name:s.name+' copy',colors:[...s.colors],created:Date.now()};CS.userPal.push(p);await CS.palSave(p);CS.palActive=p.id;CS.paletteUI();return p};
CS.palDelete=async id=>{if(!CS.userPal.some(p=>p.id===id))return false;CS.userPal=CS.userPal.filter(p=>p.id!==id);await CS.kvDelStore('palettes',id);if(CS.palActive===id)CS.palActive='p-vivid';CS.palSel=-1;CS.paletteUI();return true};
CS.palAdd=async(hex)=>{const p=CS.userPal.find(x=>x.id===CS.palActive);if(!p){status('Built-in palettes are read-only: press Duplicate to make an editable copy.');return false}hex=(hex||st.color).toLowerCase();if(!p.colors.includes(hex))p.colors.push(hex);await CS.palSave(p);CS.paletteUI();return true};
CS.palRemove=async()=>{const p=CS.userPal.find(x=>x.id===CS.palActive);if(!p){status('Built-in palettes are read-only: press Duplicate to make an editable copy.');return false}if(CS.palSel<0||CS.palSel>=p.colors.length){status('Tap a swatch in the palette first.');return false}p.colors.splice(CS.palSel,1);CS.palSel=-1;await CS.palSave(p);CS.paletteUI();return true};
CS.palSelect=id=>{CS.palActive=id;CS.palSel=-1;CS.pref('palActive',id).catch(()=>{});CS.paletteUI()};
/* ---- UI ---- */
CS.wheelDraw=()=>{const c=$('#wheel');if(!c)return;const x=c.getContext('2d'),S=c.width,cx=S/2,R=S/2-2,r0=R-22;x.clearRect(0,0,S,S);
 for(let a=0;a<360;a+=1.5){x.beginPath();x.strokeStyle=`hsl(${a},100%,50%)`;x.lineWidth=22;x.arc(cx,cx,(R+r0)/2,(a-1)*Math.PI/180,(a+1)*Math.PI/180);x.stroke()}
 const q=(r0-6)*Math.SQRT1_2*2,x0=cx-q/2;let g=x.createLinearGradient(x0,0,x0+q,0);g.addColorStop(0,'#fff');g.addColorStop(1,`hsl(${CS.hsv[0]},100%,50%)`);x.fillStyle=g;x.fillRect(x0,x0,q,q);
 g=x.createLinearGradient(0,x0,0,x0+q);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(x0,x0,q,q);
 const ha=CS.hsv[0]*Math.PI/180,hr=(R+r0)/2;x.lineWidth=3;x.strokeStyle='#fff';x.beginPath();x.arc(cx+Math.cos(ha)*hr,cx+Math.sin(ha)*hr,10,0,7);x.stroke();x.strokeStyle='#000';x.lineWidth=1;x.stroke();
 const sx=x0+CS.hsv[1]*q,sy=x0+(1-CS.hsv[2])*q;x.lineWidth=3;x.strokeStyle='#fff';x.beginPath();x.arc(sx,sy,8,0,7);x.stroke();x.strokeStyle='#000';x.lineWidth=1;x.stroke()};
CS.wheelPick=(ev,drag)=>{const c=$('#wheel'),b=c.getBoundingClientRect(),S=c.width,k=S/b.width,px=(ev.clientX-b.left)*k,py=(ev.clientY-b.top)*k,cx=S/2,R=S/2-2,r0=R-22,d=Math.hypot(px-cx,py-cx),q=(r0-6)*Math.SQRT1_2*2,x0=cx-q/2;
 let mode=drag.mode;if(!mode)mode=d>r0-4?'hue':'sv';drag.mode=mode;
 if(mode==='hue'){CS.hsv[0]=((Math.atan2(py-cx,px-cx)*180/Math.PI)+360)%360}else{CS.hsv[1]=Math.max(0,Math.min(1,(px-x0)/q));CS.hsv[2]=1-Math.max(0,Math.min(1,(py-x0)/q))}
 CS.setColor(rgb2hex(...hsv2rgb(...CS.hsv)),'wheel')};
CS.colorUI=from=>{const h=st.color,[r,g,b]=hex2rgb(h),[H,Sx,L]=rgb2hsl(r,g,b),set=(id,v)=>{const e=$(id);if(e&&e!==document.activeElement||from==='wheel'&&e)e.value=v},lab=(id,v)=>{const e=$(id);if(e)e.textContent=v};
 if(!$('#wheel'))return;CS.wheelDraw();set('#hex',h);set('#cr',r);set('#cg',g);set('#cb',b);set('#ch',Math.round(H));set('#cs',Math.round(Sx*100));set('#cl',Math.round(L*100));$('#cop').value=Math.round(st.opacity*100);
 lab('#vr',r);lab('#vg',g);lab('#vb',b);lab('#vh',Math.round(H)+'°');lab('#vs',Math.round(Sx*100)+'%');lab('#vl',Math.round(L*100)+'%');lab('#vo',Math.round(st.opacity*100)+'%');
 $('#cprev').style.background=h;$('#cfav').textContent=CS.favs.includes(h.toLowerCase())?'★ Favorite':'☆ Favorite'};
CS.swatches=(el,colors,onTap,sel,onLong)=>{el.innerHTML='';colors.forEach((c,i)=>{const b=document.createElement('button');b.className='cs-sw'+(i===sel?' sel':'');b.style.background=c;b.title=c;b.onclick=()=>onTap(c,i);el.appendChild(b)})};
CS.recentUI=()=>{const e=$('#crec');if(e)CS.swatches(e,CS.recent,c=>CS.setColor(c))};
CS.favUI=()=>{const e=$('#cfavs');if(e)CS.swatches(e,CS.favs,c=>CS.setColor(c))};
CS.quickUI=()=>{const e=$('#qc');if(e)CS.swatches(e,CS.curPal().colors.slice(0,16),c=>CS.setColor(c))};
CS.paletteUI=()=>{const s=$('#psel');if(!s)return;s.innerHTML='';CS.allPal().forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name+(p.builtin?'':' ★');s.appendChild(o)});s.value=CS.palActive;
 const p=CS.curPal();CS.swatches($('#pcol'),p.colors,(c,i)=>{CS.palSel=i;CS.setColor(c);CS.paletteUI()},CS.palSel);$('#pnote').textContent=p.builtin?'Built-in palette (read-only). Duplicate it to edit.':'Custom palette: tap a swatch, then Remove; Add stores the current color.';CS.quickUI();CS.recentUI();CS.favUI()};
CS.colorPanel=()=>{const p=$('#cp');p.innerHTML=`<canvas id="wheel" width="220" height="220" style="width:200px;height:200px;touch-action:none;align-self:center"></canvas>
 <div class="cs-row" style="gap:8px"><div id="cprev" style="width:46px;height:34px;border-radius:8px;border:2px solid #fff3"></div><input id="hex" maxlength="7" style="width:84px;background:#3a4260;color:#eef1f8;border:0;border-radius:8px;padding:7px"><button id="cfav">☆ Favorite</button></div>
 <div class="cs-grid">${[['cr','R',255],['cg','G',255],['cb','B',255],['ch','H',360],['cs','S',100],['cl','L',100]].map(([i,n,m])=>`<label>${n}<input id="${i}" type="range" min="0" max="${m}"><span id="v${i[1]}"></span></label>`).join('')}<label>Opacity<input id="cop" type="range" min="5" max="100"><span id="vo"></span></label></div>
 <div class="cs-lbl">Recent</div><div id="crec" class="cs-sws"></div><div class="cs-lbl">Favorites</div><div id="cfavs" class="cs-sws"></div>
 <div class="cs-lbl">Palettes</div><div class="cs-row"><select id="psel" style="flex:1"></select></div><div id="pcol" class="cs-sws"></div><div id="pnote" style="color:var(--dim);font-size:12px"></div>
 <div class="cs-row"><button id="pnew">New</button><button id="pren">Rename</button><button id="pdup">Duplicate</button><button id="pdel">Delete</button><button id="padd">+ Add color</button><button id="prem">− Remove</button></div>`;
 const w=$('#wheel');let drag=null;w.onpointerdown=e=>{w.setPointerCapture(e.pointerId);drag={};CS.wheelPick(e,drag)};w.onpointermove=e=>{if(drag)CS.wheelPick(e,drag)};w.onpointerup=w.onpointercancel=()=>drag=null;
 const rgbIn=()=>CS.setColor(rgb2hex(+$('#cr').value,+$('#cg').value,+$('#cb').value));const hslIn=()=>{const h=+$('#ch').value;CS.hsv[0]=h;CS.setColor(rgb2hex(...hsl2rgb(h,+$('#cs').value/100,+$('#cl').value/100)),'wheel');CS.hsv[0]=h};
 ['cr','cg','cb'].forEach(i=>$('#'+i).oninput=rgbIn);['ch','cs','cl'].forEach(i=>$('#'+i).oninput=hslIn);
 $('#hex').onchange=e=>{let v=e.target.value.trim();if(!v.startsWith('#'))v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v))CS.setColor(v);else if(/^#[0-9a-f]{3}$/i.test(v))CS.setColor('#'+v.slice(1).split('').map(c=>c+c).join(''));else{status('Enter a color like #e8576b');CS.colorUI()}};
 $('#cop').oninput=e=>CS.setOpacity(e.target.value/100);$('#cfav').onclick=CS.toggleFav;
 $('#psel').onchange=e=>CS.palSelect(e.target.value);$('#pnew').onclick=()=>{const n=prompt('Palette name','My palette');if(n)CS.palNew(n)};
 $('#pren').onclick=()=>{const p=CS.userPal.find(x=>x.id===CS.palActive);if(!p){status('Built-in palettes cannot be renamed. Duplicate it first.');return}const n=prompt('Palette name',p.name);if(n)CS.palRename(p.id,n)};
 $('#pdup').onclick=()=>CS.palDup(CS.palActive);$('#pdel').onclick=()=>{const p=CS.userPal.find(x=>x.id===CS.palActive);if(!p){status('Built-in palettes cannot be deleted.');return}if(confirm('Delete palette “'+p.name+'”?'))CS.palDelete(p.id)};
 $('#padd').onclick=()=>CS.palAdd();$('#prem').onclick=()=>CS.palRemove();CS.paletteUI();CS.colorUI()};
