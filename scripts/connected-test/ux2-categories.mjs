import test from "node:test";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {connected} from "./harness.mjs";
import {completeSetup,rows,insert,verified} from "./financial-fixture.mjs";

test("UX2 baseline: actual category page, read-only interactions and local household", {timeout:120000},async t=>{
 const browserName=process.env.SB_UX2_BROWSER||"chromium";
 const env=await connected(t,{browserName}),owner=await env.session(env.users[0]);
 const {h}=await completeSetup(owner,"couple");
 await owner.context.addInitScript(()=>{localStorage.setItem("budget-foyer-v2.5-pwa-dismissed-at",String(Date.now()));localStorage.removeItem("smart-budget:assistant-theme")});
 const page=await owner.openApp(h);
 await page.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 const month=await page.evaluate(()=>monthKey(state.selectedMonth));
 const cats=await rows(owner,"categories",h);
 const id=key=>cats.find(c=>c.legacy_id===key&&!c.archived_at)?.id;
 const plan=await rows(owner,"budgets",h,"&category_id=eq."+id("transport"));
 assert.ok(plan.length);
 await verified(owner.call("/rest/v1/budgets?id=eq."+plan[0].id,{method:"PATCH",body:{planned_amount:0}}));
 for(const [key,amount,type] of [["groceries",125,"expense"],["fuel",45,"expense"],["transport",18,"expense"],["saving",12,"expense"],["salary",900,"income"]]){
  assert.ok(id(key),key);
  await insert(owner,"transactions",{household_id:h,category_id:id(key),legacy_id:"ux2-"+key,owner_slot:"B",transaction_date:month+"-01",amount,label:"Recette "+key,metadata:{type}});
 }
 await page.reload();await page.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 await page.setViewportSize({width:1440,height:960});
 await page.locator('[data-tab="categories"]').click();
 await page.locator("#categories.active").waitFor();
 const grid=page.locator("#categoryGrid"),row=k=>grid.locator('[data-category-row="'+k+'"]');
 assert.equal(await grid.locator(".category-group").count(),3);
 assert.match(await row("groceries").innerText(),/125,00/);
 assert.match(await row("fuel").locator(".cat-progress-caption").innerText(),/15,00.*dépassés.*150\s*%/);
 assert.match(await row("transport").locator(".cat-progress-caption").innerText(),/Sans budget prévu/);
 assert.equal(await row("saving").locator("[data-progress-track]").getAttribute("role"),"progressbar");
 assert.ok(await grid.locator(".is-empty-family").count()>0);
 for(const family of await grid.locator(".is-empty-family").all()){assert.equal(await family.locator(".cat-bulk").count(),0);assert.equal(await family.locator(".add-category").count(),1);assert.match(await family.innerText(),/Aucune catégorie active/)}
 assert.ok(await grid.locator("[data-demo-fill-all]").count()>=3);
 assert.ok(await grid.locator("[data-demo-clear-all]").count()>=3);
 const snapshot=async()=>JSON.stringify((await rows(owner,"transactions",h)).map(x=>[x.id,x.amount,x.archived_at]).sort());
 const before=await snapshot(),modelBefore=await page.evaluate(()=>JSON.stringify({metrics:metrics(),state:state.transactions}));
 const output=process.env.SB_VISUAL_OUTPUT,measurements=[];
 if(output)await mkdir(output,{recursive:true});
 const shot=async name=>{if(output)await page.screenshot({path:join(output,name+".png"),fullPage:true,animations:"disabled"})};
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const bar=row("groceries").locator("[data-progress-track]");
 const openBudget=async()=>{if(!await bar.isVisible()){const menu=row("groceries").locator(".sb-row-menu");if(!await menu.evaluate(e=>e.open))await menu.locator("summary").click()}};
 assert.equal(await row("salary").locator("[data-progress-track]").isVisible(),false,"Ordinary income has no persistent gauge");
 // Realtime can replace the rendered row immediately after loading the fixture.
 // Re-acquire the real DOM target and perform a fresh pointer gesture, never call the tooltip directly.
 await shot("ux22-desktop-before-hover");
 let shown=false;
 for(let attempt=0;attempt<3&&!shown;attempt++){
  await openBudget();await page.mouse.move(0,0);await bar.scrollIntoViewIfNeeded();await settle();
  await bar.hover();
  try{await page.locator(".sb-follow-tip.is-visible").waitFor({timeout:2000});shown=true}
  catch{
   console.log("UX22_HOVER_DIAGNOSTIC",await bar.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {rect:[r.x,r.y,r.width,r.height],hit:hit?.className,contains:e.contains(hit),enabled:document.documentElement.classList.contains("sb-follow-enabled"),tip:document.querySelector(".sb-follow-tip")?.className}}));
   await shot("ux22-hover-diagnostic-"+attempt);
  }
 }
 assert.ok(shown,"Real pointer hover must show the category tooltip");
 assert.match(await page.locator(".sb-follow-tip").innerText(),/125,00/);
 await page.mouse.move(0,0);await bar.focus();await page.locator(".sb-follow-tip.is-visible").waitFor();
 await shot("ux2-reference-keyboard-tooltip");await page.keyboard.press("Escape");
 await page.locator(".sb-follow-tip.is-visible").waitFor({state:"hidden"});
 const segment=grid.locator(".bd-segment[data-bd-key]").first();
 const key=await segment.getAttribute("data-bd-key");assert.ok(key);
 await segment.click();
 await grid.locator(".category-filter-banner").waitFor();
 assert.ok(await page.evaluate(()=>SmartBudgetCategoryDistribution.filter()?.ids.length>0));
 await grid.locator("[data-clear-category-filter]").click();
 await grid.locator(".category-filter-banner").waitFor({state:"hidden"});
 assert.equal(await grid.locator(".category-group").count(),3);
 console.log("UX2_BASELINE_HOVER_KEYBOARD_FILTER_OK");
 const chart=page.locator("#categoryDistribution");
 await chart.locator('[data-bd-scope="saving"]').click();
 assert.match(await chart.locator(".bd-total").innerText(),/20,00/);
 await chart.locator(".bd-legend-row").first().click();
 assert.equal(await grid.locator(".category-group").count(),1);
 assert.equal(await row("saving").isVisible(),true);
 assert.equal(await row("groceries").count(),0);
 await chart.locator('[data-bd-action="clear"]').click();
 await chart.locator('[data-bd-scope="expense"]').click();
 await chart.locator(".bd-zero-filter").click();
 assert.equal(await row("transport").isVisible(),true);
 assert.equal(await row("groceries").count(),0);
 await grid.locator("[data-clear-category-filter]").click();
 await chart.locator('[data-bd-level="category"]').click();
 await chart.locator("[data-bd-sort-trigger]").click();
 await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
 assert.match(await chart.locator("[data-bd-sort-trigger]").innerText(),/Ordre des catégories/);
 await chart.locator('[data-bd-level="family"]').click();
 console.log("UX24_SCOPE_ZERO_SORT_OK");
 const toggle=id=>page.locator('[aria-labelledby="'+id+'"] .cg-disclosure');
 const checkDesktop=async()=>{
  // Measure all four boxes in one layout snapshot after resize/disclosure settles.
  const geometry=()=>{
   const [c,i,e,s]=["#categoryDistribution","#categoryIncomeSlot","#categoryExpenseSlot","#categorySavingSlot"].map(x=>document.querySelector(x).getBoundingClientRect());
   return {chartBottom:c.bottom,incomeTop:i.top,expenseTop:e.top,savingTop:s.top,incomeLeft:i.left,savingLeft:s.left,incomeRight:i.right,expenseLeft:e.left,expenseWidth:e.width,incomeWidth:i.width};
  };
  await page.waitForFunction(()=>{
   const [c,i,e,s]=["#categoryDistribution","#categoryIncomeSlot","#categoryExpenseSlot","#categorySavingSlot"].map(x=>document.querySelector(x).getBoundingClientRect());
   return c.bottom<=i.top+1&&i.top<=s.top+1&&Math.abs(e.top-i.top)<=1&&Math.abs(i.left-s.left)<=1&&e.left>i.right&&e.width>i.width;
  },null,{timeout:5000});
  const g=await page.evaluate(geometry);
  assert.ok(g.chartBottom<=g.incomeTop+1&&g.incomeTop<=g.savingTop+1&&Math.abs(g.expenseTop-g.incomeTop)<=1,JSON.stringify(g));
  assert.ok(Math.abs(g.incomeLeft-g.savingLeft)<=1&&g.expenseLeft>g.incomeRight&&g.expenseWidth>g.incomeWidth,JSON.stringify(g));
  assert.ok(await toggle("cg-revenues").isHidden());
 };
 await checkDesktop();
 await page.setViewportSize({width:390,height:844});await settle();
 assert.equal(await toggle("cg-revenues").getAttribute("aria-expanded"),"false");
 assert.equal(await toggle("cg-expenses").getAttribute("aria-expanded"),"true");
 assert.equal(await toggle("cg-savings").getAttribute("aria-expanded"),"false");
 assert.equal(await row("salary").isHidden(),true);
 assert.equal(await row("saving").isHidden(),true);
 await toggle("cg-revenues").focus();await page.keyboard.press("Enter");
 assert.equal(await row("salary").isVisible(),true);
 await page.evaluate(()=>renderCategories(metrics()));
 assert.equal(await toggle("cg-revenues").getAttribute("aria-expanded"),"true");
 await toggle("cg-revenues").click();
 await toggle("cg-expenses").click();
 assert.equal(await row("groceries").isHidden(),true);
 await chart.locator('.bd-segment[data-bd-key]').first().click();
 await grid.locator(".category-filter-banner").waitFor();
 assert.equal(await grid.locator(".category-group").first().getAttribute("data-collapsed"),"false");
 assert.ok(await grid.locator(".cat-budget-tile:visible").count()>0);
 await grid.locator("[data-clear-category-filter]").click();
 assert.equal(await toggle("cg-expenses").getAttribute("aria-expanded"),"false");
 await toggle("cg-expenses").click();
 await page.setViewportSize({width:1440,height:960});await settle();await checkDesktop();
 console.log("UX2_DISCLOSURE_FILTER_DESKTOP_OK");
 for(const theme of ["light","dark"])for(const width of [320,390,768,1440,1920]){
  await page.setViewportSize({width,height:width<600?844:960});await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await page.waitForFunction(t=>document.documentElement.dataset.budgetTheme===t,theme);
  await page.evaluate(()=>window.scrollTo(0,0));await settle();
  if(width<=1120){
   await shot("ux24-collapsed-"+width+"-"+theme);
   for(const id of ["cg-revenues","cg-savings"]){const b=toggle(id);if(await b.getAttribute("aria-expanded")==="false")await b.click()}
   await page.evaluate(()=>window.scrollTo(0,0));await settle();
  }else await checkDesktop();
  const data=await page.evaluate(()=>{
   const root=document.documentElement,rect=e=>e.getBoundingClientRect();
   const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==="visible";
   const tiles=[...document.querySelectorAll("#categories .cat-budget-tile")].filter(visible);
   const actions=[...document.querySelectorAll("#categories .cat-tile-icon,#categories .cat-bulk,#categories .cat-tile-money-button,#categories button.cat-tile-name,#categories .add-category,#categories .cg-disclosure,#categories [data-progress-track]")].filter(visible);
   const groups=[...document.querySelectorAll("#categories .category-group")].filter(visible);
   const tokens=getComputedStyle(document.getElementById("categoryGrid"));
   return {viewport:innerWidth,scrollWidth:root.scrollWidth,pageHeight:root.scrollHeight,tileCount:tiles.length,
    minActionHeight:Math.min(...actions.map(e=>rect(e).height)),minActionWidth:Math.min(...actions.map(e=>rect(e).width)),
    outside:tiles.filter(e=>rect(e).right>innerWidth+1||rect(e).left< -1).map(e=>e.dataset.categoryRow),
    overflowing:[...document.querySelectorAll('#categoryGrid *')].filter(e=>e instanceof HTMLElement&&visible(e)&&rect(e).right>innerWidth+1).slice(0,12).map(e=>({class:e.className,right:Math.round(rect(e).right)})),
    groupWidths:groups.map(e=>Math.round(rect(e).width)),
    groupHeights:groups.map(e=>Math.round(rect(e).height)),
    warning:tokens.getPropertyValue("--sb-warning").trim(),danger:tokens.getPropertyValue("--sb-danger").trim()};
  });
  assert.equal(data.tileCount,9);assert.ok(data.scrollWidth<=width+1&&data.outside.length===0,JSON.stringify(data));
  assert.ok(data.minActionHeight>=43.9&&data.minActionWidth>=43.9,JSON.stringify(data));
  measurements.push({theme,width,...data});
  console.log("UX23_LAYOUT",JSON.stringify({browserName,theme,width,...data}));
  await shot("ux24-expanded-"+width+"-"+theme);
  if(width<=1120)for(const id of ["cg-revenues","cg-savings"])await toggle(id).click();
 }
 await page.setViewportSize({width:390,height:844});await settle();
 if(browserName==="chromium"){
 const cdp=await page.context().newCDPSession(page);
 await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true});
 await openBudget();await bar.scrollIntoViewIfNeeded();
 const box=await bar.boundingBox();assert.ok(box);
 const point={x:box.x+box.width/2,y:box.y+box.height/2};
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
 await page.locator(".sb-follow-tip.is-visible").waitFor();
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:point.x+14,y:point.y}]});
 await settle();
 assert.match(await page.locator(".sb-follow-tip").innerText(),/125,00/);
 await shot("ux2-reference-touch-390-dark");
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await page.keyboard.press("Escape");
 await chart.locator(".bd-segment").first().scrollIntoViewIfNeeded();
 const segbox=await chart.locator(".bd-segment").first().boundingBox();assert.ok(segbox);
 const start={x:segbox.x+segbox.width/2,y:segbox.y+segbox.height/2};
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[start]});
 await page.locator(".sb-follow-tip.is-visible").waitFor();
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:start.x+20,y:start.y+25}]});
 await settle();await shot("ux24-chart-touch");
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 assert.equal(await page.evaluate(()=>SmartBudgetCategoryDistribution.filter()),null);
 await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:false});await cdp.detach();
 }else{
  // WebKit does not expose Chromium CDP touch injection. Check real mouse and keyboard at mobile width.
  await openBudget();await bar.scrollIntoViewIfNeeded();await page.mouse.move(0,0);await bar.hover();
  await page.locator(".sb-follow-tip.is-visible").waitFor();
  assert.match(await page.locator(".sb-follow-tip").innerText(),/125,00/);
  await shot("ux23-webkit-mobile-hover");await page.keyboard.press("Escape");
 }
 console.log("UX23_BROWSER_GAUGE_OK",browserName);
 assert.equal(await snapshot(),before);
 assert.equal(await page.evaluate(()=>JSON.stringify({metrics:metrics(),state:state.transactions})),modelBefore);
 console.log("UX2_BASELINE_TOUCH_READ_ONLY_OK");
 if(output)await writeFile(join(output,"measurements.json"),JSON.stringify(measurements,null,2));
});


test("UX2.5: five fonts, custom accents, real category dialogs and reduced motion",{timeout:120000},async t=>{
 const browserName=process.env.SB_UX2_BROWSER||"chromium";
 const env=await connected(t,{browserName}),owner=await env.session(env.users[0]);
 const {h}=await completeSetup(owner,"couple");
 await owner.context.addInitScript(()=>{localStorage.setItem("budget-foyer-v2.5-pwa-dismissed-at",String(Date.now()));localStorage.removeItem("smart-budget:assistant-theme")});
 const page=await owner.openApp(h);
 await page.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 await page.setViewportSize({width:1440,height:960});
 await page.locator('[data-tab="categories"]').click();
 const grid=page.locator("#categoryGrid"),row=grid.locator('[data-category-row="groceries"]');
 const opener=row.locator('[data-demo-settings="groceries"]');
 const openActions=async()=>{const menu=row.locator(".sb-row-menu");if(!await menu.evaluate(e=>e.open))await menu.locator("summary").click()};
 const dialog=page.locator("#categorySettingsBackdrop");
 const output=process.env.SB_VISUAL_OUTPUT,measurements=[];
 if(output)await mkdir(output,{recursive:true});
 const shot=async name=>{if(output)await page.screenshot({path:join(output,"ux25-"+name+".png"),animations:"disabled"})};
 const snapshot=async()=>JSON.stringify(await Promise.all(["categories","budgets","transactions","recurrences"].map(async table=>(await rows(owner,table,h)).sort((a,b)=>a.id.localeCompare(b.id)))));
 const before=await snapshot(),modelBefore=await page.evaluate(()=>JSON.stringify({metrics:metrics(),transactions:state.transactions}));
 const original=await page.evaluate(()=>currentUserAppearance());
 const fonts=["current","compact","rounded","classic","mono"];
 const colors=["#5C29D6","#FFFFFF","#000000","#FFFF00","#00FFFF"];
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 for(const theme of ["light","dark"])for(let i=0;i<fonts.length;i++){
  const font=fonts[i],customColor=colors[i],width=(i+(theme==="dark"?1:0))%2===0?320:1440;
  await page.setViewportSize({width,height:width===320?844:960});
  await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await page.waitForFunction(t=>document.documentElement.dataset.budgetTheme===t,theme);
  // Apply the application's own appearance function without persisting user preferences.
  await page.evaluate(({font,customColor})=>applyUserAppearance({font,color:"custom",customColor},{persistLocal:false}),{font,customColor});
  await settle();
  // Resolve the current node inside one synchronous DOM task: a Realtime render can replace rows between locator stability frames.
  await page.waitForFunction(()=>!!document.querySelector('[data-category-row="groceries"] [data-demo-settings="groceries"]'));
  await page.evaluate(()=>document.querySelector('[data-category-row="groceries"] [data-demo-settings="groceries"]')?.scrollIntoView({block:"center"}));
  await shot(theme+"-"+font+"-categories-"+width);
  await openActions();await opener.click();
  await dialog.waitFor({state:"visible"});
  await page.waitForFunction(()=>document.querySelector("#categorySettingsBackdrop [role=dialog]").contains(document.activeElement));
  await page.locator("#categorySettingsName").focus();
  await page.keyboard.press("Shift+Tab");
  await shot(theme+"-"+font+"-dialog-"+width);
  const data=await page.evaluate(()=>{
   const root=document.documentElement,panel=document.querySelector("#categorySettingsBackdrop .sb-settings-modal");
   const cs=e=>getComputedStyle(e),rect=e=>e.getBoundingClientRect();
   const canvas=document.createElement("canvas");canvas.width=canvas.height=1;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   const rgba=color=>{ctx.clearRect(0,0,1,1);ctx.fillStyle="#000";ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
   const luminance=rgb=>rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   const ratio=(a,b)=>{const x=luminance(rgba(a)),y=luminance(rgba(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
   const background=e=>{for(let n=e;n;n=n.parentElement){const bg=cs(n).backgroundColor;if(rgba(bg)[3]===255)return bg}return "#fff"};
   const contrast=e=>ratio(cs(e).color,background(e));
   const visible=e=>e.getClientRects().length&&cs(e).visibility==="visible"&&!e.closest("[hidden]");
   const controls=[...panel.querySelectorAll("button,input,select")].filter(visible);
   const fields=[...panel.querySelectorAll("label,input,select,button")].filter(e=>visible(e)&&!e.disabled);
   const ledger=[...document.querySelectorAll("#categories .cat-tile-owner,#categories .cat-tile-kicker,#categories .cat-tile-money-button,#categories .cat-progress-caption,#categories .bd-allocation span,#categories .bd-allocation strong")].filter(visible);
   const focused=document.activeElement,focusStyle=cs(focused);
   const target=panel.querySelector(".sb-settings-submit");
   const zero=dur=>dur.split(",").every(v=>parseFloat(v)===0);
   return {font:root.dataset.appearanceFont,theme:root.dataset.budgetTheme,color:root.style.getPropertyValue("--theme-color"),
    fontFamily:cs(document.body).fontFamily,modalFont:cs(panel.querySelector("input")).fontFamily,ledgerFont:cs(document.querySelector("#categories .cat-tile-name")).fontFamily,
    ledgerContrast:ledger.map(e=>({label:e.textContent.trim(),ratio:contrast(e)})),
    width:innerWidth,scrollWidth:root.scrollWidth,panelWidth:rect(panel).width,
    minHeight:Math.min(...controls.map(e=>rect(e).height)),minWidth:Math.min(...controls.map(e=>rect(e).width)),
    contrast:fields.map(e=>({label:e.id||e.textContent.trim(),ratio:contrast(e)})),
    panelContrast:contrast(panel),focus:{id:focused.id,style:focusStyle.outlineStyle,width:parseFloat(focusStyle.outlineWidth),ratio:ratio(focusStyle.outlineColor,background(panel))},
    reduced:zero(cs(target).transitionDuration)&&zero(cs(target).animationDuration)&&zero(cs(document.querySelector(".sb-follow-tip")).transitionDuration),
    inert:document.querySelector(".app").inert};
  });
  assert.equal(data.font,font);assert.equal(data.theme,theme);assert.equal(data.color,customColor);
  assert.equal(data.modalFont,data.fontFamily,JSON.stringify(data));
  assert.equal(data.ledgerFont,data.fontFamily,JSON.stringify(data));
  assert.ok(data.scrollWidth<=width+1&&data.panelWidth<=width+1,JSON.stringify(data));
  assert.ok(data.minHeight>=43.9&&data.minWidth>=43.9,JSON.stringify(data));
  assert.ok(data.panelContrast>=4.5&&data.contrast.every(x=>x.ratio>=4.5),JSON.stringify(data));
  assert.ok(data.ledgerContrast.length>0&&data.ledgerContrast.every(x=>x.ratio>=4.5),JSON.stringify(data));
  assert.equal(data.focus.id,"categorySettingsClose");
  assert.ok(data.focus.style!=="none"&&data.focus.width>=2&&data.focus.ratio>=3,JSON.stringify(data));
  assert.ok(data.reduced&&data.inert,JSON.stringify(data));
  await dialog.locator(".sb-settings-submit").focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(()=>document.activeElement.id),"categorySettingsClose");
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"hidden"});
  await page.waitForFunction(()=>!document.querySelector(".app").inert);
  assert.equal(await opener.evaluate(e=>document.activeElement===e),true,"Focus returns to the category trigger");
  measurements.push(data);
  console.log("UX25_APPEARANCE",JSON.stringify({browserName,...data}));
 }
 await page.evaluate(value=>applyUserAppearance(value,{persistLocal:false}),original);
 await page.setViewportSize({width:390,height:844});await settle();
 await openActions();await row.locator('[data-delete-category="groceries"]').click();
 const deletion=page.locator("#categoryDeleteBackdrop");
 await deletion.waitFor({state:"visible"});
 await shot("delete-confirmation");
 await deletion.locator("#cancelCategoryDelete").click();
 await deletion.waitFor({state:"hidden"});
 assert.equal(await snapshot(),before);
 assert.equal(await page.evaluate(()=>JSON.stringify({metrics:metrics(),transactions:state.transactions})),modelBefore);
 if(output)await writeFile(join(output,"ux25-measurements.json"),JSON.stringify(measurements,null,2));
 console.log("UX25_APPEARANCE_DIALOG_READ_ONLY_OK",browserName,measurements.length);
});
