// LECTOR: pauze între propoziții/paragrafe/capitole, viteză pe capitol, Media Session, lista vocilor românești.
// Folosește o sinteză vocală simulată (speechSynthesis înlocuit în pagină), deci nu depinde de vocile sistemului.
// Rulare: node tests/pauze-voci.test.mjs   (cere playwright; CHROMIUM_PATH și PW_ROOT opționale)
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
const require = createRequire(process.env.PW_ROOT || import.meta.url);
const {chromium} = require("playwright");
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = "file://" + path.join(DIR, "index.html");
let ok = 0, bad = 0;
const check = (n, c, x) => { if (c) { ok++; console.log("  ok   " + n); } else { bad++; console.log("  FAIL " + n + (x !== undefined ? "  -> " + JSON.stringify(x) : "")); } };
const b = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"]});
const errs = [];
async function open(voices) {
  const ctx = await b.newContext({viewport: {width: 1100, height: 900}, serviceWorkers: "block", locale: "ro-RO"});
  await ctx.route(/^https?:/, (r) => r.abort());
  await ctx.addInitScript((vs) => {
    const V = vs.map((v) => ({name: v.name, lang: v.lang, localService: v.local, default: false, voiceURI: v.name}));
    window.__spoken = [];
    const syn = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => V,
      cancel() { clearTimeout(syn._t); syn.speaking = false; },
      speak(u) { syn.speaking = true; window.__spoken.push({t: Date.now(), text: u.text, rate: u.rate});
        syn._t = setTimeout(() => { try { u.onstart && u.onstart({}); } catch (e) {} syn._t = setTimeout(() => { syn.speaking = false; u.onend && u.onend({}); }, 30); }, 5); },
      pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
    };
    window.SpeechSynthesisUtterance = function (t) { this.text = t; this.rate = 1; this.pitch = 1; this.voice = null; this.lang = ""; };
    Object.defineProperty(window, "speechSynthesis", {value: syn, configurable: true});
  }, voices);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss());
  await p.goto(FILE); await p.waitForTimeout(700);
  return {ctx, p};
}
const VOICES = [
  {name: "Ioana", lang: "ro-RO", local: true}, {name: "Andrei Online", lang: "ro_RO", local: false}, {name: "Alex", lang: "en-US", local: true},
];
{
  const {ctx, p} = await open(VOICES);
  await p.evaluate(() => { document.getElementById("setc").open = true; });
  const li = await p.$$eval("#rovl li", (a) => a.map((x) => x.textContent));
  check("lista vocilor românești: doar vocile ro (2 din 3)", li.length === 2 && !li.some((t) => /Alex/.test(t)), li);
  check("prima voce din listă e cea locală", /Ioana/.test(li[0]) && /offline/.test(li[0]), li);
  await p.click('#rovl li:nth-child(2) button');
  check("butonul Folosește alege vocea", (await p.$eval("#voice", (s) => s.value)) === "Andrei Online");
  check("alegerea se salvează", (await p.evaluate(() => localStorage.getItem("lector.voice"))) === "Andrei Online");
  await ctx.close();
}
{
  const {ctx, p} = await open([{name: "Alex", lang: "en-US", local: true}]);
  await p.evaluate(() => { document.getElementById("setc").open = true; });
  check("fără voce românească: mesaj clar, nicio listă", (await p.$$eval("#rovl li", (a) => a.length)) === 0 && /Nicio voce rom/.test(await p.$eval("#rovn", (e) => e.textContent)));
  await ctx.close();
}
{
  const {ctx, p} = await open(VOICES);
  await p.evaluate(() => { document.getElementById("setc").open = true; });
  const text = "Capitolul 1\nPrima propoziție. A doua propoziție. A treia propoziție. A patra propoziție. A cincea propoziție. A șasea propoziție. A șaptea propoziție. A opta propoziție.\n\nCapitolul 2\nAltă propoziție aici. Încă una.";
  await p.fill("#paste", text); await p.click("#load"); await p.waitForTimeout(500);
  check("două capitole încărcate", (await p.$$eval("#chs option", (a) => a.length)) === 2);
  // fără pauză: cele 3 propoziții se citesc repede
  await p.click("#play"); await p.waitForTimeout(250);
  const fast = await p.evaluate(() => window.__spoken.length);
  check("fără pauză: citește mai multe propoziții în <1 s", fast >= 3, fast);
  const ms = await p.evaluate(() => ({state: navigator.mediaSession.playbackState, title: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title, artist: navigator.mediaSession.metadata && navigator.mediaSession.metadata.artist}));
  check("Media Session: metadate cu titlul capitolului", /Capitolul/.test(ms.title || ""), ms);
  await p.click("#play"); await p.waitForTimeout(100);
  check("Media Session: playbackState devine paused la oprire", (await p.evaluate(() => navigator.mediaSession.playbackState)) === "paused");
  // pauză de 1 s după propoziție
  await p.selectOption("#pauseS", "1000");
  check("pauza se salvează", (await p.evaluate(() => localStorage.getItem("lector.pauseS"))) === "1000");
  await p.selectOption("#chs", "0"); await p.waitForTimeout(100);
  await p.evaluate(() => { window.__spoken.length = 0; });
  await p.click("#play"); await p.waitForTimeout(2600);
  const sp = (await p.evaluate(() => window.__spoken.map((x) => x.t))).slice(1); // primul enunț = titlul capitolului
  const gaps = sp.slice(1).map((t, i) => t - sp[i]);
  check("pauză după propoziție ≥ 900 ms între enunțuri (după titlu)", sp.length >= 2 && gaps.every((g) => g >= 900), gaps);
  check("pauza nu depășește mult valoarea aleasă (<1,6 s)", gaps.every((g) => g < 1600), gaps);
  // oprirea în timpul pauzei anulează citirea următoare
  await p.click("#play"); const n1 = await p.evaluate(() => window.__spoken.length); await p.waitForTimeout(1500);
  check("oprirea în timpul pauzei nu mai pornește enunțuri", (await p.evaluate(() => window.__spoken.length)) === n1);
  // viteză pe capitol
  await p.selectOption("#pauseS", "0");
  await p.check("#crate");
  await p.evaluate(() => { const r = document.getElementById("rate"); r.value = "1.5"; r.dispatchEvent(new Event("change")); });
  await p.selectOption("#chs", "1"); await p.waitForTimeout(150);
  await p.evaluate(() => { const r = document.getElementById("rate"); r.value = "0.8"; r.dispatchEvent(new Event("change")); });
  await p.selectOption("#chs", "0"); await p.waitForTimeout(150);
  check("capitolul 1 revine la viteza 1,5", (await p.$eval("#rate", (r) => r.value)) === "1.5");
  await p.selectOption("#chs", "1"); await p.waitForTimeout(150);
  check("capitolul 2 are viteza 0,8", (await p.$eval("#rate", (r) => r.value)) === "0.8");
  const st = await p.evaluate(() => Object.keys(localStorage).filter((k) => /^lector\.(crate|pause)/.test(k)));
  check("chei de stocare cu prefix lector.", st.length >= 3 && st.every((k) => k.startsWith("lector.")), st);
  // pauză între capitole
  await p.uncheck("#crate");
  await p.selectOption("#pauseC", "2000"); await p.selectOption("#chs", "0"); await p.waitForTimeout(100);
  await p.evaluate(() => { const r = document.getElementById("rate"); r.value = "2"; r.dispatchEvent(new Event("change")); window.__spoken.length = 0; });
  await p.click("#play"); await p.waitForTimeout(4200);
  const t2 = await p.evaluate(() => window.__spoken.map((x) => [x.t, x.text]));
  const idx = t2.findIndex((x) => /^Capitolul 2/.test(x[1]));
  check("pauză între capitole ≥ 1,8 s", idx > 0 && t2[idx][0] - t2[idx - 1][0] >= 1800, t2.map((x) => x[0] - t2[0][0]));
  await ctx.close();
}
{
  // limbă: textele noi sunt traduse în toate cele 7 limbi
  const {ctx, p} = await open(VOICES);
  for (const l of ["en", "fr", "it", "es", "pt", "de", "hu"]) {
    await p.evaluate((x) => { const s = document.getElementById("langsel"); s.value = x; s.dispatchEvent(new Event("change")); }, l);
    const t = await p.evaluate(() => document.getElementById("setc").textContent);
    check("limba " + l + ": setările noi traduse", !/Pauze și viteză pe capitol|Reîncarcă lista|Memorează viteza/.test(t));
  }
  await ctx.close();
}
check("fără erori JS", errs.length === 0, errs);
await b.close();
console.log(ok + " ok, " + bad + " FAIL");
process.exit(bad ? 1 : 0);
