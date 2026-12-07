/* Coloring Studio service worker: caches the app shell so it works fully offline after the first visit.
   Bump CACHE when you ship a new coloring-studio.html so users receive the update. */
const CACHE='coloring-studio-v4';
const SHELL=['./','coloring-studio.html','coloring-studio.webmanifest','coloring-icon.svg','coloring-icon-192.png','coloring-icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('coloring-studio-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{const net=fetch(r).then(res=>{if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}return res}).catch(()=>hit);return hit||net}))});
