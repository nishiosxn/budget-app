import {test} from "node:test";
import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
test("native static fictional demo",async t=>{
 const dir=path.resolve(process.env.DEMO_ROOT||".");
 let server,origin=process.env.DEMO_PUBLIC_URL;
 if(!origin){
 server=http.createServer(async(req,res)=>{try{let p=path.resolve(dir,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));if(!p.startsWith(dir+path.sep)&&p!==dir)throw Error();if((await fs.stat(p)).isDirectory())p=path.join(p,"index.html");res.setHeader("Content-Type",({".html":"text/html",".js":"application/javascript",".mjs":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png"})[path.extname(p)]||"application/octet-stream");res.end(await fs.readFile(p))}catch{res.statusCode=404;res.end()}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));t.after(()=>server.close());origin="http://127.0.0.1:"+server.address().port;
 }
 const browser=await (process.env.DEMO_BROWSER==="webkit"?webkit:chromium).launch();t.after(()=>browser.close());
 const context=await browser.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),external=[],errors=[];
 await context.route("**/*",route=>{if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort()}return route.continue()});
 const page=await context.newPage();page.on("pageerror",e=>{errors.push(e.message);console.log("DEMO_PAGE_ERROR",e.stack||e.message)});page.on("console",m=>{if(m.type()==="error"||m.type()==="warning")console.log("DEMO_CONSOLE",m.type(),m.text())});page.on("response",r=>{if(r.status()>=400)console.log("DEMO_HTTP",r.status(),r.url())});
 await page.addInitScript(()=>localStorage.setItem("budget-foyer-v2.5","PRODUCTION_SENTINEL"));
 await page.goto(origin+"/");try{await page.waitForFunction(()=>typeof cloudSyncReady!=="undefined"&&cloudSyncReady,null,{timeout:10000})}catch(e){console.log("DEMO_BOOT",await page.evaluate(()=>({status:document.body.innerText.slice(0,2000),sdk:typeof SmartBudgetDemo,storage:typeof demoStorage,ready:typeof cloudSyncReady==="undefined"?null:cloudSyncReady})));throw e}
 const db=()=>page.evaluate(()=>JSON.parse(demoStorage.getItem("db")));
 const snapshot=()=>page.evaluate(()=>{const d=JSON.parse(demoStorage.getItem("db"));return JSON.stringify([d.categories,d.budgets,d.transactions,d.recurrences])});
 const snap=async name=>{if(process.env.DEMO_VISUAL){await fs.mkdir(process.env.DEMO_VISUAL,{recursive:true});await page.screenshot({path:path.join(process.env.DEMO_VISUAL,name+".png"),animations:"disabled"})}};
 assert.equal((await db()).households[0].name,"Foyer Martin · démo");
 assert.equal(await page.evaluate(()=>SmartBudgetNativeSession.fixtureAtomic),true);
 assert.equal(await page.evaluate(()=>document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes("connect-src 'none'")),true);
 const submit=async command=>{await page.locator("#sbAssistantInput").fill(command);await page.locator("#send").click();await page.waitForFunction(()=>!document.getElementById("send").disabled&&document.getElementById("sbAssistantResult").childElementCount>0);};
 const confirm=()=>page.locator("#sbAssistantResult .pilot-review-actions .sb-assistant-send");
 const save=async()=>{await confirm().click();await page.getByText("Reçu vérifié · budget actualisé.",{exact:true}).waitFor();await page.waitForFunction(()=>!document.getElementById("send").disabled);};
 const before=await snapshot();
 await submit("J'ai dépensé 35 € chez Lidl");assert.equal(await snapshot(),before);
 await submit("Finalement 42 €, et c'était hier");assert.match(await page.locator("#sbAssistantResult").textContent(),/42[,.]00/);assert.equal(await snapshot(),before);
 await save();assert.ok((await db()).transactions.some(t=>t.amount===42&&t.label==="Lidl"));
 await snap("receipt-desktop");
 const cases=["J'ai reçu 100 € de salaire","J'ai mis 20 euros de côté","J'ai transféré 15 € de mon compte courant vers mon livret A","Ajoute un abonnement de 10 € par mois","Ajoute un salaire de 100 € par mois","Ajoute 10 € au budget Courses","Diminue le budget Courses de 5 €","Mets le budget Courses à 0 €","Crée une catégorie Lego avec un budget de 60 €","Ajoute 10 € au budget Courses et crée une catégorie Gundam avec un budget de 90 €","J'ai dépensé 35 € chez Lidl et j'ai dépensé 20 € chez Aldi","Ajoute 10 € au budget Courses et j'ai dépensé 20 € chez Lidl"];
 for(const command of cases){const before=await snapshot();await submit(command);assert.equal(await snapshot(),before);assert.equal(await confirm().isEnabled(),true,command);await save();assert.notEqual(await snapshot(),before,command);console.log("DEMO_NATIVE_FINANCIAL_OK",command)}
 await submit("J'ai dépensé chez Lidl");assert.match(await page.locator("#sbAssistantResult").textContent(),/Quel montant/);await submit("18,50 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/18[,.]50/);
 for(const width of [320,390,768,1440,1920])for(const theme of ["light","dark"]){await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});await page.waitForFunction(t=>document.documentElement.dataset.budgetTheme===t,theme);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.waitForTimeout(100);const m=await page.evaluate(()=>({theme:document.documentElement.dataset.budgetTheme,body:getComputedStyle(document.body).backgroundColor,root:getComputedStyle(document.documentElement).backgroundColor,ink:getComputedStyle(document.querySelector("#nativeAssistant")).color,w:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll(".sb-assistant-composer button")].every(b=>b.getBoundingClientRect().height>=44)}));assert.ok(m.w<=width+1&&m.buttons,JSON.stringify({width,theme,m}));await snap(width+"-"+theme);console.log("DEMO_NATIVE_RESPONSIVE",width,theme,JSON.stringify(m))}
 const cancelBefore=await snapshot();await page.locator("#cancel").click();await page.locator("#pilotDiscardDialog button[value=discard]").click();await page.waitForFunction(()=>document.getElementById("cancel").hidden);assert.equal(await snapshot(),cancelBefore);
 await page.reload();await page.waitForFunction(()=>cloudSyncReady);assert.equal(await snapshot(),cancelBefore);
 await page.locator('[data-tab="history"]').click();await page.locator("#history.active").waitFor();assert.match(await page.locator("#history").textContent(),/Lidl/);await snap("history");
 const other=await browser.newContext();const otherPage=await other.newPage();await otherPage.goto(origin+"/");await otherPage.waitForFunction(()=>typeof cloudSyncReady!=="undefined"&&cloudSyncReady);assert.equal(await otherPage.evaluate(()=>JSON.parse(demoStorage.getItem("db")).categories.some(c=>c.name==="Lego")),false);await other.close();
 const rejected=await page.evaluate(async()=>{const r=await SmartBudgetDemo.fetch("https://demo.invalid/functions/v1/smart-assistant-v31",{body:JSON.stringify({householdId:"other",action:"usage"})});return r.status});assert.equal(rejected,403);
 assert.equal(await page.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),"PRODUCTION_SENTINEL");assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log("DEMO_NATIVE_ISOLATION_OK");
});
