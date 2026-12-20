import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import {chromium,firefox,webkit} from "playwright";
import {build} from "./prepare-polish-demo.mjs";
test("31ao targeted assistant review", {timeout:420000},async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"sb-polish-")),out=path.join(temp,"site");t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const types={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon"};
 const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/"){res.writeHead(200,{"Content-Type":"text/html"});res.end("<html><body>Parent</body></html>");return}if(!u.pathname.startsWith("/demo/")){res.writeHead(404);res.end();return}const file=path.resolve(out,decodeURIComponent(u.pathname.slice(6))||"index.html");if(!file.startsWith(out+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(fs.readFileSync(file))});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>server.close());const origin="http://127.0.0.1:"+server.address().port;build(out,origin+"/demo/app/");
 const engines={chromium,firefox,webkit},engine=engines[process.env.BROWSER||"chromium"];
 assert.ok(engine,"Expected chromium, firefox or webkit");
 const browser=await engine.launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:"reduce"}),external=[],errors=[],messages=[];page.on("request",r=>{if(!r.url().startsWith(origin+"/")&&!r.url().startsWith("data:"))external.push(r.url())});page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")messages.push(m.text())});
 await page.goto(origin+"/");await page.evaluate(()=>localStorage.setItem("polish-sentinel","PARENT"));await page.goto(origin+"/demo/");
 const frame=page.frameLocator("iframe");
 try{await frame.locator("#householdTitle").filter({hasText:"Foyer fictif"}).waitFor({timeout:15000})}catch(e){throw Error("Boot: "+JSON.stringify({errors,messages,external}),{cause:e})}
 const inner=page.frames().find(f=>f.url().endsWith("/demo/app/index.html"));assert.equal(await inner.evaluate(()=>window.origin),"null");assert.equal(await inner.evaluate(()=>localStorage.getItem("polish-sentinel")),null);
 const dir=process.env.VISUAL_OUT;if(dir)fs.mkdirSync(dir,{recursive:true});const snap=async name=>{if(dir)await page.screenshot({path:path.join(dir,name+".png"),animations:"disabled"})};
 const selectTab=async id=>{const desktop=frame.locator('.tab[data-tab="'+id+'"]'),mobile=frame.locator('[data-mobile-tab="'+id+'"]');if(await desktop.isVisible())await desktop.click();else await mobile.click();await frame.locator("#"+id+".active").waitFor();await inner.waitForFunction(id=>document.querySelector(".dashboard-toolbar").dataset.view===id,id)};

 await selectTab("overview");
 const input=frame.locator("#polishAssistantInput"),result=frame.locator("#polishAssistantResult");
 const submit=async command=>{await input.fill(command);await frame.locator("#polishAssistantForm button[type=submit]").click();await result.locator(".pilot-op").first().waitFor()};
 const before=await inner.evaluate(()=>cloneData(state.transactions));
 for(const theme of ["light","dark"])for(const width of [390,1440]){
  await page.setViewportSize({width,height:width===390?844:960});await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await inner.waitForFunction(theme=>document.documentElement.dataset.budgetTheme===theme,theme);
  await submit("J'ai dépensé 20 euros chez Mcdo");
  assert.equal(await result.locator("select[aria-label]").inputValue(),"restaurants");
  await result.locator(".pilot-expense-budget").waitFor();
  assert.match(await result.locator(".pilot-expense-budget").innerText(),/Budget après ajout/);
  await result.scrollIntoViewIfNeeded();await snap("assistant-"+theme+"-"+width);
  await result.getByRole("button",{name:"Modifier"}).click();
  await result.locator(".pilot-operation-editor").waitFor();
  await result.locator(".pilot-operation-editor").scrollIntoViewIfNeeded();await snap("assistant-editor-"+theme+"-"+width);
  assert.ok(await inner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await result.getByRole("button",{name:"Annuler les modifications"}).click();
  await result.getByRole("button",{name:"Annuler",exact:true}).click();
 }
 await submit("J'ai dépensé 20 euros chez Mcdo");
 await result.getByRole("button",{name:"Modifier"}).click();
 const category=result.locator("select[aria-label]"),chosen=await category.locator("option[value=groceries]").getAttribute("value");
 assert.notEqual(await category.inputValue(),chosen);
 assert.ok(chosen);await category.selectOption(chosen);
 await result.getByRole("checkbox",{name:"Mémoriser cette association pour la session"}).check();
 await result.getByRole("button",{name:"Appliquer",exact:true}).click();
 await result.getByRole("button",{name:"Annuler",exact:true}).click();
 await submit("J'ai dépensé 21 euros chez Mcdo");
 assert.equal(await category.inputValue(),chosen);
 await result.getByRole("button",{name:"Annuler",exact:true}).click();
 assert.deepEqual(await inner.evaluate(()=>state.transactions),before);
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
});
