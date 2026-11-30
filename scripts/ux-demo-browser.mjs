import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import {chromium,webkit} from "playwright";
import {buildUxDemo} from "./prepare-ux-demo.mjs";
test("isolated UX demo uses actual renderers and never accesses parent storage or production network",{timeout:90000},async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"sb-ux-demo-test-")),out=path.join(temp,"site");
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const types={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon"};
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1"),relative=decodeURIComponent(url.pathname.replace(/^\/demo\//,""));
  if(url.pathname==="/"){res.writeHead(200,{"Content-Type":"text/html"});res.end("<html><body>Parent</body></html>");return}
  if(!url.pathname.startsWith("/demo/")){res.writeHead(404);res.end();return}
  const file=path.resolve(out,relative||"index.html");if(!file.startsWith(out+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>server.close());
 const origin="http://127.0.0.1:"+server.address().port;
 buildUxDemo(out,{assetBase:origin+"/demo/app/"});
 const browser=await (process.env.SB_NATIVE_BROWSER==="webkit"?webkit:chromium).launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:"reduce"}),external=[],errors=[],messages=[];
 page.on("console",m=>{if(m.type()==="error"||m.type()==="warning")messages.push(m.text())});
 page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(!r.url().startsWith(origin+"/"))external.push(r.url())});
 await page.goto(origin+"/");await page.evaluate(()=>localStorage.setItem("budget-foyer-v2.5","PARENT-SENTINEL"));
 await page.goto(origin+"/demo/");
 const frame=page.frameLocator("iframe");
 try{await frame.locator("#householdTitle").filter({hasText:"Foyer fictif"}).waitFor({timeout:10000})}catch(error){
  const candidate=page.frames().find(f=>f.url().endsWith("/demo/app/index.html"));
  const state=candidate?await candidate.evaluate(()=>({origin:window.origin,demo:!!window.SmartBudgetDemo,body:document.body?.innerText.slice(0,600),storage:typeof Object.getOwnPropertyDescriptor(window,"localStorage")?.value})).catch(e=>String(e)):null;
  throw Error("Demo boot diagnostics "+JSON.stringify({errors,messages,external,state}),{cause:error});
 }
 const inner=page.frames().find(f=>f.url().endsWith("/demo/app/index.html"));assert.ok(inner);
 assert.equal(await inner.evaluate(()=>window.origin),"null");
 assert.equal(await inner.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),null);
 assert.equal(await page.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),"PARENT-SENTINEL");
 assert.match(await frame.locator("#overviewAccountTotal").textContent(),/€/);
 assert.equal(await frame.locator("#budgetAlerts").isVisible(),false);assert.equal(await frame.locator("#pilotExamples").isVisible(),false);
 assert.equal(await inner.evaluate(()=>document.querySelector(".hero-grid").nextElementSibling.classList.contains("overview-ledger")),true);
 assert.ok(await frame.locator(".demo-watch-track").count()>=3);
 assert.equal(await frame.locator(".demo-watch-track.over").count(),1);
 assert.ok(await frame.locator(".demo-watch-track.full").count()>=2);
 if(process.env.NATIVE_VISUAL){await fs.promises.mkdir(process.env.NATIVE_VISUAL,{recursive:true});await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,"feedback-overview.png"),fullPage:true,animations:"disabled"})}
 await frame.locator('[data-tab="categories"]').click();await frame.locator("#categoryDistribution .bd-segment").first().waitFor();
 assert.ok(await frame.locator(".demo-dist-savings .demo-dist-bar").count()>=2);
 assert.ok(await frame.locator(".demo-dist-right .demo-budget-track").count()>=4);
 const widths=await inner.evaluate(()=>{const track=document.querySelector(".demo-dist-right .demo-budget-track"),m=metrics();return {used:[...track.querySelectorAll(".demo-real-segment")].reduce((s,x)=>s+parseFloat(x.style.flexBasis),0),expected:Math.min(100,Math.max(0,m.expense/m.plannedExpense*100)),rest:[...track.querySelectorAll(".demo-remaining-segment")].reduce((s,x)=>s+parseFloat(x.style.flexBasis),0)}});
 assert.ok(Math.abs(widths.used-widths.expected)<.01,JSON.stringify(widths));
 assert.ok(Math.abs(widths.used+widths.rest-100)<.01,JSON.stringify(widths));
 if(process.env.NATIVE_VISUAL)await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,"feedback-categories.png"),animations:"disabled"});
 await frame.locator('[data-tab="history"]').click();await frame.locator(".history-day-heading").first().waitFor();
 await frame.locator('[data-tab="tracking"]').click();await frame.locator("#trackingMonthChoice").selectOption("2026-11");
 await frame.locator("#trackingCalendar summary").click();await frame.locator("#financialGoalList").filter({hasText:"Voyage"}).waitFor();
 await frame.locator("#financialGoalAdd").click();await frame.locator("#financialGoalName").fill("Projet démo");await frame.locator("#financialGoalTarget").fill("500");await frame.locator("#financialGoalSaved").fill("50");await frame.locator("#financialGoalDue").fill("2027-05-01");await frame.locator("#financialGoalSave").click();
 try{await frame.locator("#financialGoalList").filter({hasText:"Projet démo"}).waitFor({timeout:8000})}catch(error){throw Error("Demo goal diagnostics "+JSON.stringify({status:await frame.locator("#financialGoalStatus").textContent(),errors,goals:await inner.evaluate(()=>[...SmartBudgetDemo.goals.values()]),valid:await inner.evaluate(()=>document.getElementById("financialGoalForm").checkValidity())}),{cause:error})}
 await frame.locator("#settingsBtn").click();await frame.locator("#demoSettingsView.active").waitFor();await frame.locator('[data-settings-section="appearance"]').click();await frame.locator("#settingsAppearancePicker").waitFor({state:"visible"});assert.equal(await inner.evaluate(()=>document.getElementById("settingsBackdrop").closest(".modal-backdrop")===null),true);if(process.env.NATIVE_VISUAL)await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,"feedback-settings.png"),animations:"disabled"});await frame.locator("#closeSettings").click();
 await page.setViewportSize({width:390,height:844});await frame.locator('[data-mobile-tab="overview"]').click();await frame.locator("#quickThemeBtn").click();
 await frame.locator("#sbAssistantInput").fill("J’ai dépensé 28 € chez Lidl.");await frame.locator("#send").click();await frame.locator("#sbAssistantResult").filter({hasText:/Lidl/i}).waitFor();
 assert.equal(await frame.locator("#sbAssistantResult button").filter({hasText:/^Confirmer$/}).filter({visible:true}).count()===0||await frame.locator("#sbAssistantResult button").filter({hasText:/^Confirmer$/}).first().isDisabled(),true);
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 if(process.env.NATIVE_VISUAL){await fs.promises.mkdir(process.env.NATIVE_VISUAL,{recursive:true});await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,"ux-demo-mobile.png"),animations:"disabled"})}
 await page.goto(origin+"/demo/app/index.html");await page.getByText("démonstration isolée").waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),null);
 await page.goto(origin+"/");
 assert.equal(await page.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),"PARENT-SENTINEL");
 console.log("UX_DEMO_ISOLATION_OK",process.env.SB_NATIVE_BROWSER||"chromium");
});
