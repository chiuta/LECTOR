/* Server static de test: aplicația la /, fixturi la /assets, biblioteci la /vendor, rezultate la POST /__report */
const http=require('http'),https=require('https'),fs=require('fs'),path=require('path');
const T=__dirname,ROOT=path.resolve(T,'..');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.wasm':'application/wasm','.gz':'application/octet-stream','.mp4':'video/mp4','.m4a':'audio/mp4','.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.epub':'application/epub+zip','.css':'text/css','.svg':'image/svg+xml','.txt':'text/plain'};
const ALLOW=new Set(['index.html','sw.js','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png','CNAME','README.md']);
/* scen.js nu folosește eval (CSP-ul aplicației nu are 'unsafe-eval'): conținutul din common.js (const → var, ca să rămână în scopul funcției async) se inserează în locul markerului */
function scenSource(){
  const common=fs.readFileSync(path.join(T,'common.js'),'utf8').replace(/\bconst /g,'var ');
  const s=fs.readFileSync(path.join(T,'scen.js'),'utf8');
  if(!s.includes('/*@COMMON*/'))throw new Error('scen.js: lipsește markerul /*@COMMON*/');
  return s.replace('/*@COMMON*/',()=>common)}
function resolve(u){
  if(u==='/'||u==='')u='/index.html';
  if(u==='/__runner.html')return path.join(T,'runner.html');
  if(u==='/__app.json')return path.join(T,'app.json');
  if(u==='/common.js')return path.join(T,'common.js');
  if(u.startsWith('/assets/'))return path.join(T,u);
  // /vendor/: bibliotecile de test din .vendor, altfel cele ale aplicației (vendor/ din rădăcină, precache-uite de sw.js)
  if(u.startsWith('/vendor/')){const t=path.join(T,'.vendor',u.slice(8));return fs.existsSync(t)?t:path.join(ROOT,path.normalize(u))}
  const n=u.slice(1);return ALLOW.has(n)?path.join(ROOT,n):null}
function tlsPair(){
  const d=process.env.LECTOR_CERT_DIR,f=n=>path.join(d||'',n);
  if(d&&fs.existsSync(f('server.pem')))return{key:fs.readFileSync(f('server-key.pem'),'utf8'),cert:fs.readFileSync(f('server.pem'),'utf8')};
  return require('./tls').pki()}
/* {https:true}: TLS cu certificat semnat de o autoritate de test (tls.js). CSP-ul are upgrade-insecure-requests, iar WebKit îl aplică și pe http://127.0.0.1 (bug 250776). */
function start(port,opts){
  const secure=!!(opts&&opts.https);
  const handle=(req,res)=>{
    const url=new URL(req.url,'http://x');
    if(req.method==='POST'&&url.pathname==='/__report'){
      const name=(url.searchParams.get('name')||'device').replace(/[^\w.-]/g,'_');let body=[];
      req.on('data',c=>body.push(c));req.on('end',()=>{fs.mkdirSync(path.join(T,'results'),{recursive:true});fs.writeFileSync(path.join(T,'results',name+'.json'),Buffer.concat(body));res.writeHead(204);res.end()});return}
    if(url.pathname==='/__ping'){res.writeHead(200);res.end('ok');return}
    if(url.pathname==='/__scen.js'){const b=Buffer.from(scenSource());res.writeHead(200,{'Content-Type':MIME['.js'],'Cache-Control':'no-store','Content-Length':b.length});res.end(b);return}
    let f;try{f=resolve(decodeURIComponent(url.pathname))}catch(e){f=null}
    if(!f||f.includes('\0')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end('not found');return}
    const st=fs.statSync(f),h={'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
    const rg=req.headers.range&&/bytes=(\d*)-(\d*)/.exec(req.headers.range);
    if(rg){const a=rg[1]?+rg[1]:0,b=rg[2]?Math.min(+rg[2],st.size-1):st.size-1;res.writeHead(206,{...h,'Content-Range':`bytes ${a}-${b}/${st.size}`,'Content-Length':b-a+1});fs.createReadStream(f,{start:a,end:b}).pipe(res);return}
    res.writeHead(200,{...h,'Content-Length':st.size});fs.createReadStream(f).pipe(res)};
  const pair=secure?tlsPair():null;
  const srv=secure?https.createServer({key:pair.key,cert:pair.cert},handle):http.createServer(handle);
  return new Promise(ok=>srv.listen(port,'0.0.0.0',()=>{srv.base=(secure?'https':'http')+'://127.0.0.1:'+srv.address().port+'/';ok(srv)}))}
module.exports={start,scenSource};
if(require.main===module){const https_=process.env.LECTOR_HTTPS==='1';start(+process.argv[2]||8765,{https:https_}).then(s=>console.log('server la '+(https_?'https':'http')+'://localhost:'+s.address().port+'/'))}
