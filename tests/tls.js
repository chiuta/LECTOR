/* Infrastructură TLS pentru serverul de test (serve.js): o autoritate de certificare de test și un certificat de server semnat de ea,
   generate la rulare, fără OpenSSL și fără dependențe noi (doar `crypto` din Node).
   De ce există: CSP-ul aplicației are `upgrade-insecure-requests`, iar WebKit/Safari îl aplică și pe http://127.0.0.1 (bug WebKit 250776), deci motoarele
   WebKit trebuie să vadă aplicația pe https (vezi projects.js). Cu un certificat doar ignorat (ignoreHTTPSErrors) service worker-ul din WebKit se activează
   intermitent; cu autoritatea de test instalată ca rădăcină de încredere (workflow-ul CI) se comportă ca în producție.
   Utilizare:  node tls.js <director>  scrie ca.pem (public), server.pem (certificat) și server-key.pem (cheie privată), ca încrederea să poată fi instalată
   înainte de pornirea browserului; serve.js le citește din LECTOR_CERT_DIR, iar fără director generează unele efemere (cheile rămân doar în memorie).
   Certificatele sunt valabile 2 zile, pentru mașini de test efemere: nu se comit (tests/.gitignore) și nu se instalează pe calculatoare personale. */
const crypto=require('crypto');
const len=n=>n<128?Buffer.from([n]):n<256?Buffer.from([0x81,n]):Buffer.from([0x82,n>>8,n&255]);
const der=(tag,...parts)=>{const body=Buffer.concat(parts);return Buffer.concat([Buffer.from([tag]),len(body.length),body])};
const seq=(...p)=>der(0x30,...p),set=(...p)=>der(0x31,...p);
const oid=s=>{const a=s.split('.').map(Number),b=[a[0]*40+a[1]];for(const n of a.slice(2)){const t=[n&127];let v=n>>7;while(v){t.unshift((v&127)|128);v>>=7}b.push(...t)}return der(0x06,Buffer.from(b))};
const int=buf=>{let b=Buffer.from(buf);while(b.length>1&&b[0]===0&&!(b[1]&128))b=b.subarray(1);if(b[0]&128)b=Buffer.concat([Buffer.from([0]),b]);return der(0x02,b)};
const utf8=s=>der(0x0c,Buffer.from(s,'utf8'));
const utc=d=>der(0x17,Buffer.from(d.toISOString().replace(/[-:T]/g,'').slice(2,14)+'Z','ascii'));
const bits=b=>der(0x03,Buffer.concat([Buffer.from([0]),b]));
const octet=b=>der(0x04,b);
const bool=()=>der(0x01,Buffer.from([0xff]));
const pem=(label,buf)=>`-----BEGIN ${label}-----\n${buf.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END ${label}-----\n`;
const ECDSA_SHA256=seq(oid('1.2.840.10045.4.3.2')); // AlgorithmIdentifier: ecdsa-with-SHA256 (fără parametri)
const name=cn=>seq(set(seq(oid('2.5.4.3'),utf8(cn))));
const ext=(id,crit,val)=>seq(oid(id),...(crit?[bool()]:[]),octet(val));
const keyId=pub=>crypto.createHash('sha1').update(pub).digest();
/* certificat X.509 v3: `signer` = cheia privată a emitentului, `issuerKeyId` = identificatorul cheii publice a emitentului */
function cert({subject,issuer,pub,signer,exts,issuerKeyId}){
  const now=Date.now(),serial=crypto.randomBytes(16);serial[0]&=0x7f;
  const all=[...exts,ext('2.5.29.14',false,octet(keyId(pub))),ext('2.5.29.35',false,seq(der(0x80,issuerKeyId)))]; // subjectKeyIdentifier, authorityKeyIdentifier
  const tbs=seq(der(0xa0,int(Buffer.from([2]))),int(serial),ECDSA_SHA256,issuer,seq(utc(new Date(now-3600e3)),utc(new Date(now+48*3600e3))),subject,pub,der(0xa3,seq(...all)));
  return seq(tbs,ECDSA_SHA256,bits(crypto.sign('sha256',tbs,signer)));
}
function pki(host='127.0.0.1'){
  const ec=()=>crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const ca=ec(),srv=ec(),caPub=ca.publicKey.export({type:'spki',format:'der'}),srvPub=srv.publicKey.export({type:'spki',format:'der'});
  const caName=name('LECTOR test CA');
  const caDer=cert({subject:caName,issuer:caName,pub:caPub,signer:ca.privateKey,issuerKeyId:keyId(caPub),exts:[
    ext('2.5.29.19',true,seq(bool())),                           // basicConstraints: CA:TRUE
    ext('2.5.29.15',true,der(0x03,Buffer.from([0x01,0x06])))]}); // keyUsage: keyCertSign, cRLSign
  const srvDer=cert({subject:name(host),issuer:caName,pub:srvPub,signer:ca.privateKey,issuerKeyId:keyId(caPub),exts:[
    ext('2.5.29.17',false,seq(der(0x82,Buffer.from('localhost','ascii')),der(0x87,Buffer.from(host.split('.').map(Number))))), // SAN: localhost + IP
    ext('2.5.29.19',true,seq()),                                // basicConstraints: CA:FALSE
    ext('2.5.29.15',true,der(0x03,Buffer.from([0x07,0x80]))),   // keyUsage: digitalSignature
    ext('2.5.29.37',false,seq(oid('1.3.6.1.5.5.7.3.1')))]});    // extKeyUsage: serverAuth
  return{caCert:pem('CERTIFICATE',caDer),cert:pem('CERTIFICATE',srvDer),key:srv.privateKey.export({type:'pkcs8',format:'pem'})};
}
module.exports={pki};
if(require.main===module){
  const fs=require('fs'),path=require('path'),dir=process.argv[2];
  if(!dir){console.error('folosire: node tls.js <director>');process.exit(2)}
  const p=pki();fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'ca.pem'),p.caCert);fs.writeFileSync(path.join(dir,'server.pem'),p.cert);fs.writeFileSync(path.join(dir,'server-key.pem'),p.key,{mode:0o600});
  console.log('scris în '+dir+': ca.pem, server.pem, server-key.pem');
}
