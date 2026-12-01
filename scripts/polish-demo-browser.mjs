import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import {chromium,webkit} from "playwright";
import {build} from "./prepare-polish-demo.mjs";
test("polish visual demo: isolate and navigate", {timeout:180000},async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"sb-polish-")),out=path.join(temp,"site");t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const types={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon"};
 const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/"){res.writeHead(200,{"Content-Type":"text/html"});res.end("<html><body>Parent</body></html>");return}if(!u.pathname.startsWith("/demo/")){res.writeHead(404);res.end();return}const file=path.resolve(out,decodeURIComponent(u.pathname.slice(6))||"index.html");if(!file.startsWith(out+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(fs.readFileSync(file))});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>server.close());const origin="http://127.0.0.1:"+server.address().port;build(out,origin+"/demo/app/");
 const browser=await (process.env.BROWSER==="webkit"?webkit:chromium).launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:"reduce"}),external=[],errors=[],messages=[];page.on("request",r=>{if(!r.url().startsWith(origin+"/")&&!r.url().startsWith("data:"))external.push(r.url())});page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")messages.push(m.text())});
 await page.goto(origin+"/");await page.evaluate(()=>localStorage.setItem("polish-sentinel","PARENT"));await page.goto(origin+"/demo/");
 const frame=page.frameLocator("iframe");
 try{await frame.locator("#householdTitle").filter({hasText:"Foyer fictif"}).waitFor({timeout:15000})}catch(e){throw Error("Boot: "+JSON.stringify({errors,messages,external}),{cause:e})}
 const inner=page.frames().find(f=>f.url().endsWith("/demo/app/index.html"));assert.equal(await inner.evaluate(()=>window.origin),"null");assert.equal(await inner.evaluate(()=>localStorage.getItem("polish-sentinel")),null);
 const dir=process.env.VISUAL_OUT;if(dir)fs.mkdirSync(dir,{recursive:true});const snap=async name=>{if(dir)await page.screenshot({path:path.join(dir,name+".png"),animations:"disabled"})};
 const selectTab=async id=>{const desktop=frame.locator('.tab[data-tab="'+id+'"]'),mobile=frame.locator('[data-mobile-tab="'+id+'"]');if(await desktop.isVisible())await desktop.click();else await mobile.click();await frame.locator("#"+id+".active").waitFor()};
 for(const theme of ["light","dark"])for(const width of [320,390,430,768,1024,1440,1920,2560]){
  await page.setViewportSize({width,height:width<600?844:960});await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  for(const id of ["overview","categories","history","tracking"]){await selectTab(id);if(id==="overview"){const pos=await inner.evaluate(()=>({assistant:document.querySelector(".polish-assistant").getBoundingClientRect().top,hero:document.querySelector(".hero-grid").getBoundingClientRect().top,people:document.querySelector(".people").getBoundingClientRect().top}));assert.ok(pos.assistant<pos.hero&&pos.hero<pos.people,JSON.stringify(pos))}await snap(theme+"-"+width+"-"+id);const measure=await inner.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,outside:[...document.querySelectorAll(".view.active *")].filter(el=>el instanceof HTMLElement&&el.getClientRects().length&&el.getBoundingClientRect().right>innerWidth+2&&getComputedStyle(el).visibility!=="hidden").slice(0,12).map(el=>({cls:el.className,right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)}))}));assert.ok(measure.scroll<=measure.w+2,JSON.stringify({id,width,theme,...measure}))}
  await frame.locator("#settingsBtn").click();await frame.locator("#settingsBackdrop.active").waitFor();await frame.locator('[data-polish-settings="appearance"]').click();await frame.locator("#budgetTheme").selectOption("system");await snap(theme+"-"+width+"-settings");
  if(width<=900)await frame.locator("#closeSettings").click();await frame.locator("#closeSettings").click();
 }
 await page.setViewportSize({width:1440,height:960});await selectTab("overview");await frame.locator('.month-wrap .custom-select-trigger').click();await frame.locator(".polish-month-grid").waitFor();assert.equal(await frame.locator(".polish-month-grid button").count(),12);await frame.locator('.polish-month-grid button[data-month="11"]').click();
 await selectTab("categories");await frame.locator("#categoryDistribution .bd-segment").first().waitFor();await frame.locator("#categoryDistribution .bd-segment").first().click();await frame.locator("#polishCategoryFilter button").waitFor();await frame.locator("#polishCategoryFilter button").click();
 await selectTab("history");await frame.locator(".polish-history-day").first().waitFor();await frame.locator("#polishFilterToggle").click();await frame.locator("#historySortFilter").selectOption("amount-desc");assert.equal(await frame.locator(".polish-history-day").count(),0);
 await selectTab("tracking");await frame.locator("#trackingChart svg").focus();await page.keyboard.press("ArrowLeft");await frame.locator(".polish-chart-tip").waitFor();
 await selectTab("overview");await frame.locator("#polishAssistantInput").fill("J’ai dépensé 28 € chez Lidl");await frame.locator("#polishAssistantForm button[type=submit]").click();await frame.locator("#polishAssistantResult").filter({hasText:"28,00"}).waitFor();await frame.locator("#polishAssistantResult button").first().click();await frame.locator("#modalBackdrop.open").waitFor();assert.equal(await frame.locator("#amountInput").inputValue(),"28");await frame.locator("#closeModal").click();
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.goto(origin+"/");assert.equal(await page.evaluate(()=>localStorage.getItem("polish-sentinel")),"PARENT");
});
