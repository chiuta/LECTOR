/* Profiluri de browser comune testelor */
const {chromium,firefox,webkit,devices}=require('playwright');
const DESK={viewport:{width:1280,height:800}};
const CHR=['--autoplay-policy=no-user-gesture-required'];
const P={
 chromium:{b:chromium,opt:{args:CHR},ctx:DESK,offline:true},
 msedge:{b:chromium,opt:{channel:'msedge',args:CHR},ctx:DESK,offline:true},
 firefox:{b:firefox,opt:{firefoxUserPrefs:{'media.autoplay.default':0,'media.autoplay.blocking_policy':0}},ctx:DESK},
 webkit:{b:webkit,opt:{},ctx:DESK,https:true},
 iphone:{b:webkit,opt:{},ctx:devices['iPhone 13'],mobile:true,https:true},
 ipad:{b:webkit,opt:{},ctx:devices['iPad (gen 7)'],mobile:true,https:true},
 pixel:{b:chromium,opt:{args:CHR},ctx:devices['Pixel 7'],mobile:true,offline:true},
 galaxy:{b:chromium,opt:{args:CHR},ctx:devices['Galaxy S9+'],mobile:true}
};
/* https:true: motoarele WebKit rescriu http://127.0.0.1 în https (upgrade-insecure-requests). Forțare locală: LECTOR_HTTPS=1 (sau 0 = http). */
const useHttps=cfg=>process.env.LECTOR_HTTPS?process.env.LECTOR_HTTPS==='1':!!cfg.https;
module.exports={P,useHttps};
