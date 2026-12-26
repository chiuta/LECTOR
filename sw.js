/* Service worker: învelișul aplicației + cache la rulare pentru bibliotecile externe (funcționare offline după prima folosire). */
const V='v25';const SHELL='shell-'+V+'.ua9bb072c',RT='rt-'+V;
const SHELL_FILES=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./vendor/pdfjs@4.10.38/pdf.min.mjs','./vendor/pdfjs@4.10.38/pdf.worker.min.mjs'];
const RT_HOSTS=['cdn.jsdelivr.net','tessdata.projectnaptha.com','huggingface.co','cdn-lfs.huggingface.co','cdn-lfs.hf.co','cas-bridge.xethub.hf.co','unpkg.com'];
/*fff-upd*/self.addEventListener('message',function(e){if(e.data&&(e.data==='SKIP_WAITING'||e.data.type==='SKIP_WAITING'))self.skipWaiting();});
self.addEventListener('fetch',function(e){var u=new URL(e.request.url);if(e.request.method==='GET'&&u.origin===self.location.origin&&u.pathname.endsWith('/version.json')){e.stopImmediatePropagation();e.respondWith(fetch(e.request,{cache:'no-store'}));}});
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(SHELL_FILES.map(function(u){return new Request(u,{cache:'reload'})}))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^(shell|rt)-v\d/.test(k)&&k!==SHELL&&k!==RT).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin){ // aplicația: rețea întâi (ca să primești versiuni noi), cache la căderea rețelei
  e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(SHELL).then(ch=>ch.put(r,c))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match('./index.html'))));return}
 if(RT_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))){ // biblioteci/modele: cache întâi
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&res.status===200&&!r.headers.get('range')){const c=res.clone();caches.open(RT).then(ch=>ch.put(r,c).catch(()=>{}))}return res})))}});
