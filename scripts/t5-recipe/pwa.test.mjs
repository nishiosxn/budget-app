import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {fileURLToPath} from "node:url";
import {chromium,webkit} from "playwright";
const root=fileURLToPath(new URL("../../",import.meta.url));
const files=new Set(["sw.js","js/pwa.js","manifest.webmanifest","icons/icon.svg","icons/icon-192.png","icons/icon-512.png","css/style.css","css/mobile-ui.css","css/polish.css","css/touch-inputs.css"]);
const types={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".png":"image/png",".css":"text/css; charset=utf-8"};
const fixture='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Smart Budget PWA fixture</title><link rel="manifest" href="manifest.webmanifest"><link rel="stylesheet" href="css/style.css"><link rel="stylesheet" href="css/mobile-ui.css"><link rel="stylesheet" href="css/polish.css"><link rel="stylesheet" href="css/touch-inputs.css"></head><body><main><button type="button" id="prior" autofocus>Foyer fictif</button></main><script src="js/pwa.js"></script></body></html>';
test("PWA manifest preserves identity and actual offline worker never caches financial responses", {timeout:90000},async t=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,"manifest.webmanifest"),"utf8"));
 assert.deepEqual([manifest.id,manifest.start_url,manifest.scope,manifest.display],["./","./","./","standalone"]);
 for(const n of [192,512]){
  const i=manifest.icons.find(x=>x.sizes===n+"x"+n&&x.type==="image/png");
  const b=fs.readFileSync(path.join(root,i.src));assert.equal(b.readUInt32BE(16),n);assert.equal(b.readUInt32BE(20),n);
 }
 let online=true,requests=[];
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://127.0.0.1");requests.push(u.pathname);
  res.setHeader("Cache-Control","no-store");
  if(u.pathname==="/seed"){res.writeHead(200,{"Content-Type":"text/html"});res.end("<!doctype html><title>Fixture</title>");return}
  if(u.pathname==="/pwa/"){res.writeHead(200,{"Content-Type":"text/html"});res.end(fixture);return}
  if(u.pathname==="/pwa/probe"){if(!online){res.destroy();return}res.writeHead(200,{"Content-Type":"application/json"});res.end('{"fictionalAmount":12.34}');return}
  const name=u.pathname.slice("/pwa/".length);
  if(!u.pathname.startsWith("/pwa/")||!files.has(name)){res.writeHead(404);res.end();return}
  res.writeHead(200,{"Content-Type":types[path.extname(name)]});res.end(fs.readFileSync(path.join(root,name)));
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));t.after(()=>server.close());
 const origin="http://127.0.0.1:"+server.address().port,engine=process.env.BROWSER==="webkit"?webkit:chromium,browser=await engine.launch();t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"});
 const page=await context.newPage(),external=[];
 await context.route("**/*",route=>{if(!route.request().url().startsWith(origin+"/")&&!route.request().url().startsWith("data:")){external.push(route.request().url());return route.abort()}return route.continue()});
 await page.goto(origin+"/seed");await page.evaluate(async()=>{await caches.open("budget-foyer-v25-pwa-legacy-fiction");await caches.open("unrelated-fiction")});
 await page.goto(origin+"/pwa/");
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});
 const ready=await page.evaluate(async()=>({scope:(await navigator.serviceWorker.ready).scope,keys:await caches.keys()}));
 assert.equal(ready.scope,origin+"/pwa/");assert.deepEqual(ready.keys,["unrelated-fiction"]);
 const dialog=page.getByRole("dialog",{name:"Installer Smart Budget"});
 await dialog.waitFor();
 assert.equal(await dialog.getAttribute("aria-modal"),"true");
 assert.match(await dialog.innerText(),/Partager/);
 const close=dialog.getByRole("button",{name:"Fermer"}),later=dialog.getByRole("button",{name:"Plus tard"});
 await close.focus();await page.keyboard.press("Shift+Tab");assert.equal(await later.evaluate(e=>document.activeElement===e),true);
 await page.keyboard.press("Tab");assert.equal(await close.evaluate(e=>document.activeElement===e),true);
 await page.keyboard.press("Escape");await dialog.waitFor({state:"detached"});
 assert.ok(await page.evaluate(()=>Number(localStorage.getItem("budget-foyer-v2.5-pwa-dismissed-at"))>0));
 await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.equal(await dialog.count(),0);
 assert.equal(await page.evaluate(async()=>Number((await(await fetch("/pwa/probe?first")).json()).fictionalAmount)),12.34);
 online=false;
 assert.equal(await page.evaluate(async()=>{try{await fetch("/pwa/probe?first",{cache:"no-store"});return false}catch{return true}}),true);
 online=true;
 // WebKit can take a short time to abandon a failed transport after socket loss.
 // Require a genuine fresh network success within a bounded interval, never accept a cache.
 await page.waitForFunction(async()=>{try{return Number((await(await fetch("/pwa/probe?reconnected="+Date.now(),{cache:"no-store"})).json()).fictionalAmount)===12.34}catch{return false}},{},{timeout:5000,polling:150});
 assert.deepEqual(await page.evaluate(()=>caches.keys()),["unrelated-fiction"]);
 assert.deepEqual(external,[]);assert.ok(requests.filter(p=>p==="/pwa/probe").length>=3);
 console.log("PASS real service worker, network-only/offline failure/recovery, manifest identity, install dialog keyboard and dismissal");
});
