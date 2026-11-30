import {test} from "node:test";
import assert from "node:assert/strict";
import {chromium} from "playwright";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
const dir=path.resolve(process.env.DEMO_ROOT);
test("fictional demo actual frontend, no network or production storage",async t=>{
 const server=http.createServer(async(req,res)=>{try{let p=path.resolve(dir,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));if(!p.startsWith(dir+path.sep)&&p!==dir)throw Error();if((await fs.stat(p)).isDirectory())p=path.join(p,"index.html");const b=await fs.readFile(p);res.setHeader("Content-Type",({".html":"text/html",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png"})[path.extname(p)]||"application/octet-stream");res.end(b)}catch{res.statusCode=404;res.end()}});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>server.close());const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch();t.after(()=>browser.close());const ctx=await browser.newContext({serviceWorkers:"block"});const external=[];await ctx.route("**/*",route=>{if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort()}return route.continue()});
 const page=await ctx.newPage();
 await page.addInitScript(()=>{if(!localStorage.getItem("budget-foyer-v2.5"))localStorage.setItem("budget-foyer-v2.5","PRODUCTION_SENTINEL")});
 await page.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});
 const capture=async(name,expected)=>{
  await page.waitForFunction(()=>!document.querySelector("#sbBootScreen.sb-open")&&!document.querySelector(".view.sb-enter,.view.sb-exit"),null,{timeout:10000});
  if(expected)await page.locator(expected).waitFor({state:"visible",timeout:10000});
  await page.evaluate(()=>window.scrollTo(0,0));
  const result=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,theme:document.documentElement.dataset.budgetTheme||document.documentElement.dataset.assistantTheme}));
  console.log("DEMO_VISUAL",name,JSON.stringify(result));assert.ok(result.document<=result.viewport+2,"Horizontal overflow: "+name+" "+JSON.stringify(result));
  if(process.env.DEMO_VISUAL)await page.screenshot({path:path.join(process.env.DEMO_VISUAL,name+".png"),animations:"disabled"})
 };
 await page.goto(origin+"/");await page.waitForFunction(()=>typeof cloudSyncReady!=="undefined"&&cloudSyncReady,{},{timeout:20000});assert.equal(await page.evaluate(()=>state.household.name),"Foyer Martin · démo");assert.ok(await page.evaluate(()=>state.transactions.length>4));assert.equal(await page.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),"PRODUCTION_SENTINEL");
 const fixture=await page.evaluate(async()=>{const d=JSON.parse(demoStorage.getItem("db"));const cat=d.categories.find(c=>c.legacy_id==="groceries");await SmartBudgetDemo.client.from("transactions").insert({household_id:d.households[0].id,category_id:cat.id,legacy_id:"smoke-test",transaction_date:new Date().toISOString().slice(0,10),amount:17,metadata:{type:"expense"}});return JSON.parse(demoStorage.getItem("db")).transactions.some(t=>t.legacy_id==="smoke-test")});assert.equal(fixture,true);
 await page.setViewportSize({width:1440,height:900});await capture("desktop-overview","#overview.view.active");
 await page.locator('[data-tab="categories"]').click();await capture("desktop-categories","#categories.view.active");
 await page.locator('[data-tab="overview"]').click();await page.locator("#overview .sb-assistant-composer .demo-assistant-symbol").waitFor({state:"visible"});assert.equal(await page.locator("#overview .sb-assistant-consent").isVisible(),false);await page.locator("#sbAssistantInput").fill("J’ai dépensé 28 € chez Lidl.");await page.waitForFunction(()=>!document.querySelector(".view.sb-enter,.view.sb-exit"));await page.locator("#sbAssistantSend").scrollIntoViewIfNeeded();console.log("DEMO_COMPOSER_HIT",JSON.stringify(await page.locator("#sbAssistantSend").evaluate(b=>{const box=x=>{const r=x.getBoundingClientRect(),s=getComputedStyle(x);return {tag:x.tagName,id:x.id,className:String(x.className),rect:r.toJSON(),pointer:s.pointerEvents,position:s.position,z:s.zIndex,overflow:s.overflow,display:s.display}};const r=b.getBoundingClientRect();return {viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],button:box(b),hit:document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).slice(0,8).map(box),ancestors:[b.parentElement,b.parentElement.parentElement,b.closest("form"),b.closest("section")].map(box)}})));if(process.env.DEMO_VISUAL)await page.screenshot({path:path.join(process.env.DEMO_VISUAL,"desktop-composer-filled.png"),animations:"disabled"});await page.locator("#sbAssistantSend").click();await page.waitForURL(origin+"/assistant/");await page.locator("#pilotAssistant").waitFor({state:"visible",timeout:20000});assert.equal(await page.evaluate(()=>JSON.parse(demoStorage.getItem("db")).transactions.some(r=>r.amount===28)),false);await page.getByRole("button",{name:"Confirmer",exact:true}).waitFor({timeout:15000});await page.getByRole("button",{name:"Confirmer",exact:true}).click();await page.waitForFunction(()=>JSON.parse(demoStorage.getItem("db")).transactions.some(r=>r.amount===28),{},{timeout:15000});
 await capture("desktop-assistant-receipt");
 await page.goto(origin+"/assistant/");await page.locator("#pilotAssistant").waitFor({state:"visible"});
 await page.locator("#sbAssistantInput").fill("Crée une catégorie Gundam avec un budget de 90 € et ajoute une dépense de 40 €.");await page.locator("#send").click();
 await page.getByRole("button",{name:"Confirmer",exact:true}).waitFor({timeout:15000});
 assert.equal(await page.evaluate(()=>JSON.parse(demoStorage.getItem("db")).categories.some(c=>c.name==="Gundam")),false);
 await page.getByRole("button",{name:"Confirmer",exact:true}).click();
 await page.waitForFunction(()=>{const d=JSON.parse(demoStorage.getItem("db"));const c=d.categories.find(c=>c.name==="Gundam");return c&&d.budgets.some(b=>b.category_id===c.id&&Number(b.planned_amount)===90)&&d.transactions.some(t=>t.category_id===c.id&&Number(t.amount)===40)},null,{timeout:15000});
 await page.goto(origin+"/");await page.evaluate(()=>SmartBudgetDemo.reset(true));await page.waitForFunction(()=>typeof cloudSyncReady!=="undefined"&&cloudSyncReady,{},{timeout:20000});await page.locator(".setup-builder-title h3").filter({hasText:"Votre foyer"}).waitFor({timeout:15000});assert.equal(await page.evaluate(()=>JSON.parse(demoStorage.getItem("db")).transactions.length),0);
 const next=page.locator('[data-setup-action="next"]');
 await capture("desktop-builder","#setupBuilderBackdrop.open");await page.locator('[data-setup-mode="couple"]').click();
 await page.locator('[data-setup-household="name"]').fill("Foyer démonstration complet");
 await page.locator('[data-setup-household="personA"]').fill("Camille");
 await next.click();await page.locator('[data-setup-amount="income:salary-b"]').fill("1456.01");await next.click();
 await page.locator('[data-setup-amount="expense:rent"]').fill("100.02");
 await page.reload();await page.locator('[data-setup-amount="expense:rent"]').waitFor({timeout:15000});
 assert.equal(await page.evaluate(()=>setupBuilderController.draft.income["salary-b"].amount),"1456.01");
 await page.locator('[data-setup-amount="expense:rent"]').fill("100.02");await next.click();
 await page.locator('[data-setup-select="subscription:netflix"]').check();await page.locator('[data-setup-period="subscription:netflix"]').selectOption("annual");await page.locator('[data-setup-sub-amount="subscription:netflix"]').fill("99.99");await next.click();await next.click();
 await page.locator('[data-setup-select="expense:groceries"]').check();await page.locator('[data-setup-amount="expense:groceries"]').fill("240");await next.click();
 await page.locator(".setup-builder-title h3").filter({hasText:"Votre budget de départ"}).waitFor();await capture("desktop-builder-summary","#setupBuilderBackdrop.open");await next.click();await page.locator("#setupBuilderBackdrop").waitFor({state:"hidden",timeout:15000});
 const result=await page.evaluate(()=>{const d=JSON.parse(demoStorage.getItem("db")),byId=k=>Number(d.budgets.find(b=>b.category_id===d.categories.find(c=>c.legacy_id===k)?.id)?.planned_amount);return {status:d.setup.status,salary:byId("salary-b"),rent:byId("rent"),netflix:byId("setup-sub-netflix"),groceries:byId("groceries")}});
 assert.deepEqual(result,{status:"complete",salary:1456.01,rent:100.02,netflix:8.33,groceries:240});
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.waitForFunction(()=>document.documentElement.dataset.budgetTheme==="dark");await capture("mobile-overview-dark","#overview.view.active");
 await page.locator("#settingsBtn").click();await page.locator("#budgetTheme").selectOption("light");assert.equal(await page.locator("html").getAttribute("data-budget-theme"),"light");await capture("mobile-settings-light");await page.keyboard.press("Escape");
 await page.locator('[data-mobile-tab="categories"]').click();await capture("mobile-categories-light","#categories.view.active");
 // Additional screens in all four combinations, with the original fictional budget.
 await page.evaluate(()=>SmartBudgetDemo.reset(false));await page.waitForFunction(()=>cloudSyncReady);
 const db=()=>page.evaluate(()=>JSON.parse(demoStorage.getItem("db")));
 const sync=()=>page.waitForFunction(()=>cloudSyncReady&&!cloudPushInProgress&&cloudLastSyncedDigest===cloudSyncDigest(),null,{timeout:20000});
 const tab=async name=>{const sel=page.viewportSize().width<=820?"data-mobile-tab":"data-tab";await page.locator("["+sel+'="'+name+'"]').click();await page.locator("#"+name+".view.active").waitFor()};
 for(const [width,height,device] of [[1440,900,"desktop"],[390,844,"mobile"]]){
  await page.setViewportSize({width,height});
  for(const theme of ["light","dark"]){
   await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
   await page.waitForFunction(theme=>document.documentElement.dataset.budgetTheme===theme,theme);
   for(const name of ["overview","categories","history","tracking"]){await tab(name);await capture(device+"-"+theme+"-"+name,"#"+name+".view.active")}
   await tab("overview");await page.locator("#settingsBtn").click();await capture(device+"-"+theme+"-settings","#settingsBackdrop.open");
   assert.ok(await page.locator("#importBtn").isDisabled());assert.ok(await page.locator("#migrateLocalBtn").isDisabled());assert.equal(await page.locator(".cloud-admin-link").getAttribute("aria-disabled"),"true");
   if(theme==="dark"){const contrast=await page.evaluate(()=>{const l=rgb=>{const a=rgb.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};return [["#cloudActiveHousehold",".cloud-account-card"],["#settingsTitle","#settingsBackdrop>.modal>.modal-head"],[".cloud-account-card span",".cloud-account-card"]].map(([fg,bg])=>{const a=l(getComputedStyle(document.querySelector(fg)).color),b=l(getComputedStyle(document.querySelector(bg)).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})});assert.ok(contrast.every(x=>x>=4.5),JSON.stringify(contrast));console.log("DEMO_DARK_SETTINGS_CONTRAST",device,contrast)}await page.keyboard.press("Escape");
  }
 }
 // Targeted UX feedback checks, separate from the already-tested financial engine.
 for(const [width,height,device] of [[1440,900,"desktop"],[768,1024,"tablet"],[390,844,"mobile"],[320,700,"narrow"]]){
  await page.setViewportSize({width,height});await tab("overview");await page.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});
  // Wait for the OS preference change to reach the application before toggling.
  await page.waitForFunction(()=>{const choice=document.querySelector("#budgetTheme").value;return document.documentElement.dataset.budgetTheme===(choice==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):choice)&&!matchMedia("(prefers-color-scheme: dark)").matches});
  const setTheme=async theme=>{if(await page.locator("html").getAttribute("data-budget-theme")!==theme)await page.locator("#quickThemeBtn").click();await page.waitForFunction(theme=>document.documentElement.dataset.budgetTheme===theme,theme);assert.equal(await page.locator("html").getAttribute("data-budget-theme"),theme)};
  for(const theme of ["light","dark"]){
   await setTheme(theme);
   await tab("overview");await capture(device+"-"+theme+"-compact-assistant","#overview .sb-assistant-composer");
   const composer=await page.locator("#overview .sb-assistant-composer").evaluate(el=>{const box=x=>x.getBoundingClientRect(),i=box(el.querySelector("textarea")),a=box(el.querySelector(".sb-assistant-actions")),s=box(el.querySelector(".demo-assistant-symbol")),buttons=[...el.querySelectorAll("button")].map(box);return {aligned:Math.abs((i.top+i.bottom-a.top-a.bottom)/2)<5&&s.right<=i.left+2&&i.right<=a.left+2,buttons:buttons.every(b=>b.width>=43&&b.height>=43),height:box(el).height}});
   assert.ok(composer.aligned&&composer.buttons&&composer.height<=72,JSON.stringify(composer));
   assert.equal(await page.locator("#overview .sb-assistant-consent").isVisible(),false);

   await page.locator("#settingsBtn").click();
   assert.equal(await page.locator("#budgetThemeValue").textContent(),await page.locator("#budgetTheme").evaluate(el=>el.selectedOptions[0].textContent));
   const surfaces=await page.evaluate(()=>{const bg=s=>getComputedStyle(document.querySelector(s)).backgroundColor;return {modal:bg("#settingsBackdrop>.modal"),head:bg("#settingsBackdrop>.modal>.modal-head"),body:bg("#settingsBackdrop .settings-modal-body"),fontSize:parseFloat(getComputedStyle(document.querySelector("#settingsBackdrop .appearance-font span")).fontSize),colorSize:parseFloat(getComputedStyle(document.querySelector("#settingsBackdrop .appearance-color span")).fontSize)}});
   assert.equal(surfaces.modal,surfaces.head);assert.equal(surfaces.modal,surfaces.body);assert.ok(surfaces.fontSize>=12&&surfaces.colorSize>=12,JSON.stringify(surfaces));
   const themeTrigger=page.locator('[data-select="budgetTheme"] .custom-select-trigger');
   await themeTrigger.scrollIntoViewIfNeeded();await themeTrigger.click();const option=page.locator('[data-select="budgetTheme"] .custom-select-option[data-value="'+(theme==="dark"?"light":"dark")+'"]');await option.waitFor({state:"visible"});await capture(device+"-"+theme+"-theme-dropdown","#settingsBackdrop.open");await option.click();assert.equal(await page.locator("html").getAttribute("data-budget-theme"),theme==="dark"?"light":"dark");
   await themeTrigger.click();await page.locator('[data-select="budgetTheme"] .custom-select-option[data-value="'+theme+'"]').click();assert.equal(await page.locator("html").getAttribute("data-budget-theme"),theme);
   await page.locator("#settingsBackdrop [data-appearance-custom-toggle]").scrollIntoViewIfNeeded();await page.locator("#settingsBackdrop [data-appearance-custom-toggle]").click();await page.locator("#settingsBackdrop .appearance-custom-panel").waitFor({state:"visible"});await capture(device+"-"+theme+"-palette","#settingsBackdrop.open");await page.keyboard.press("Escape");
   const month=page.locator('[data-select="monthSelect"] .custom-select-trigger');await month.click();const nowrap=await page.locator('[data-select="monthSelect"] .custom-select-option').first().locator("span").last().evaluate(el=>getComputedStyle(el).whiteSpace);assert.equal(nowrap,"nowrap");await capture(device+"-"+theme+"-month",'[data-select="monthSelect"].open');await page.keyboard.press("Escape");
   await tab("categories");const rows=await page.locator("#categoryIncomeSlot .cat-tile-head").evaluateAll(els=>els.map(el=>{const a=el.getBoundingClientRect(),b=el.querySelector(".cat-tile-identity").getBoundingClientRect(),c=el.querySelector(".cat-tile-actions").getBoundingClientRect();return b.right<=c.left+2&&c.right<=a.right+2&&c.top>=a.top-1&&c.bottom<=a.bottom+2}));assert.ok(rows.length&&rows.every(Boolean),JSON.stringify(rows));await capture(device+"-"+theme+"-income","#categories.view.active");
   await tab("tracking");const point=page.locator("#trackingChart .chart-planned-point").nth(4);await point.scrollIntoViewIfNeeded();await point.hover({force:true});await page.waitForFunction(()=>document.querySelector("#trackingChart .sb-chart-tip")?.classList.contains("is-visible"));assert.equal(await page.locator("#trackingChart .chart-planned-point.is-inspected").getAttribute("data-month-index"),"4");assert.ok((await page.locator("#trackingChart .chart-planned-line").getAttribute("d")).includes(" C "));await capture(device+"-"+theme+"-chart","#tracking.view.active");
   await tab("overview");
   // Mobile uses the bottom quick-add menu; direct openModal uses the exact same UI.
   for(const type of ["income","expense"]){await page.evaluate(type=>openModal(type),type);await page.locator("#modalBackdrop.open").waitFor({state:"visible"});await page.locator('[data-select="categorySelect"] .custom-select-trigger').click();await capture(device+"-"+theme+"-"+type+"-modal","#modalBackdrop.open");await page.locator("#closeModal").click()}
  }
 }
 console.log("DEMO_UX_FEEDBACK_CHECKS_OK");
 // Reset only the theme preference, not the fictional transactions.
 await page.evaluate(()=>{demoStorage.removeItem("smart-budget:assistant-theme")});await page.reload();await sync();
 await page.setViewportSize({width:1440,height:900});await page.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});await tab("overview");
 async function add(type,cat,amount,label,recurring=false){
  await page.locator('[data-add="'+type+'"]').filter({visible:true}).first().click();
  await page.locator("#amountInput").fill(String(amount));await page.locator("#transactionLabel").fill(label);
  await page.locator("#categorySelect").evaluate((el,cat)=>{el.value=cat;el.dispatchEvent(new Event("change",{bubbles:true}))},cat);
  if(recurring)await page.locator('[data-transaction-scope="forward"]').click();
  await page.locator("#saveTransaction").click();await sync();
 }
 await add("expense","groceries",22.13,"Démo courses");
 await add("income","salary-b",31.24,"Démo revenu");
 await add("expense","subscriptions",9.87,"Démo abonnement",true);
 const stored=await db();assert.ok(stored.transactions.some(r=>r.label==="Démo courses"&&Number(r.amount)===22.13&&!r.archived_at));assert.ok(stored.transactions.some(r=>r.label==="Démo revenu"&&Number(r.amount)===31.24&&!r.archived_at));assert.ok(stored.recurrences.some(r=>r.label==="Démo abonnement"&&Number(r.amount)===9.87&&!r.archived_at));
 await tab("history");const txid=await page.evaluate(()=>state.transactions.find(r=>r.label==="Démo courses").id);
 await page.locator('[data-edit-transaction="'+txid+'"]').click();await page.locator("#amountInput").fill("23.14");await page.locator("#saveTransaction").click();await sync();
 assert.ok((await db()).transactions.some(r=>r.legacy_id===txid&&Number(r.amount)===23.14&&!r.archived_at));
 await page.locator('[data-delete="'+txid+'"]').click();await sync();assert.ok(!(await db()).transactions.some(r=>r.legacy_id===txid&&!r.archived_at));await page.locator("#undoToastBtn").click();await sync();assert.ok((await db()).transactions.some(r=>r.legacy_id===txid&&!r.archived_at));
 await tab("categories");const before=await page.evaluate(()=>state.transactions.length);await page.locator('[data-demo-fill-all][data-section="Obligatoires"]').click();await sync();assert.ok(await page.evaluate(()=>state.transactions.length)>before);await page.locator("#undoToastBtn").click();await sync();assert.equal(await page.evaluate(()=>state.transactions.length),before);
 await page.reload();await sync();assert.ok(await page.evaluate(()=>state.transactions.some(r=>r.label==="Démo revenu")));
 console.log("DEMO_FINANCIAL_PATHS_OK");
 await page.goto(origin+"/assistant/");await page.locator("#pilotAssistant").waitFor({state:"visible",timeout:20000});
 for(const [width,height,device] of [[1440,900,"desktop"],[390,844,"mobile"]]){
  await page.setViewportSize({width,height});for(const theme of ["light","dark"]){await page.locator("#pilotTheme").selectOption(theme);assert.equal(await page.locator("html").getAttribute("data-assistant-theme"),theme);await capture(device+"-"+theme+"-assistant","#pilotAssistant");const aligned=await page.locator("#pilotAssistant .sb-assistant-composer").evaluate(el=>{const input=el.querySelector("textarea").getBoundingClientRect(),actions=el.querySelector(".sb-assistant-actions").getBoundingClientRect();return input.right<=actions.left+2&&Math.abs((input.top+input.bottom)/2-(actions.top+actions.bottom)/2)<5});assert.ok(aligned,"Assistant composer alignment")}
 }
 await page.goto(origin+"/");await page.evaluate(()=>SmartBudgetDemo.reset(true));await page.waitForFunction(()=>cloudSyncReady);
 await page.locator(".setup-builder-title h3").filter({hasText:"Votre foyer"}).waitFor();
 for(const [width,height,device] of [[1440,900,"desktop"],[390,844,"mobile"]]){
  await page.setViewportSize({width,height});for(const theme of ["light","dark"]){await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});await capture(device+"-"+theme+"-builder","#setupBuilderBackdrop.open")}
 }
 await page.locator('[data-setup-mode="solo"]').click();await page.locator('[data-setup-household="name"]').fill("Foyer solo fictif");
 await next.click();await page.locator('[data-setup-amount="income:salary-b"]').fill("1650");await next.click();await page.locator('[data-setup-amount="expense:rent"]').fill("520");await next.click();await next.click();await next.click();await next.click();
 await page.locator(".setup-builder-title h3").filter({hasText:"Votre budget de départ"}).waitFor();await capture("mobile-dark-solo-summary","#setupBuilderBackdrop.open");await next.click();await page.locator("#setupBuilderBackdrop").waitFor({state:"hidden",timeout:15000});
 const solo=await db();assert.equal(solo.setup.status,"complete");assert.equal(solo.households[0].household_mode,"solo");assert.ok(solo.categories.every(c=>c.owner_slot==="B"));assert.equal(solo.transactions.length,0);assert.equal(Number(solo.budgets.find(b=>b.category_id===solo.categories.find(c=>c.legacy_id==="salary-b")?.id)?.planned_amount),1650);
 console.log("DEMO_SOLO_BUILDER_OK");
 assert.deepEqual(external,[]);assert.equal(await page.evaluate(()=>localStorage.getItem("budget-foyer-v2.5")),"PRODUCTION_SENTINEL");
});
