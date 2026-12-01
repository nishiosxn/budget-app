import test from "node:test";
import assert from "node:assert/strict";
import {connected} from "./harness.mjs";
import {provision,setup,invite,rows} from "./financial-fixture.mjs";
import {visualRecorder} from "./visual.mjs";

const selectors={
 next:'[data-setup-action="next"]',
 title:".setup-builder-title h3",
 amount:key=>'[data-setup-amount="'+key+'"]',
 selected:key=>'[data-setup-select="'+key+'"]'
};

async function dismissInstall(page){
 const later=page.locator("[data-pwa-later]");
 if(await later.isVisible())await later.click();
}
async function waitText(page,selector,pattern){
 try{await page.locator(selector).filter({hasText:pattern}).waitFor({timeout:10000})}
 catch(error){
  const visible=await page.locator(selector).allTextContents();
  const gate=await page.locator("#cloudGateStatus,#pilotLoginStatus").allTextContents();
  throw Error("Expected "+pattern+" in "+selector+"; got "+JSON.stringify({visible,gate}),{cause:error});
 }
}

test("actual Smart Budget pages create, sync, undo and recover across two Chromium sessions",async t=>{
 const env=await connected(t);
 const visual=await visualRecorder(t);
 const [owner,partner]=await Promise.all(env.users.slice(0,2).map(user=>env.session(user)));
 const household=await provision(owner);
 // The production guard stays closed; opt in only inside the disposable fixture.
 await owner.context.addInitScript(()=>{globalThis.__SB_NATIVE_ATOMIC_FIXTURE__=true});
 const one=await owner.openApp(household);
 await waitText(one,selectors.title,/Votre foyer/);
 await dismissInstall(one);
 await visual.capture(one,"builder");
 await one.locator('[data-setup-mode="couple"]').click();
 await one.locator('[data-setup-household="personA"]').fill("Camille");
 await one.locator(selectors.next).click();
 await visual.capture(one,"builder-income");
 await one.locator(selectors.amount("income:salary-b")).fill("1456.01");
 await one.locator(selectors.next).click();
 await one.locator(selectors.amount("expense:rent")).fill("100.02");
 await one.locator(selectors.next).click();
 await one.locator(selectors.selected("subscription:netflix")).check();
 await one.locator('[data-setup-period="subscription:netflix"]').selectOption("annual");
 await one.locator('[data-setup-sub-amount="subscription:netflix"]').fill("99.99");
 await one.locator(selectors.next).click();
 await one.locator(selectors.next).click();
 await one.locator(selectors.selected("expense:groceries")).check();
 await one.locator(selectors.amount("expense:groceries")).fill("240");
 await one.locator(selectors.next).click();
 await waitText(one,selectors.title,/Votre budget de départ/);
 await waitText(one,".setup-builder-summary",/348,35/);
 await one.locator(selectors.next).click();
 await one.locator("#setupBuilderBackdrop").waitFor({state:"hidden",timeout:10000});
 assert.equal((await setup(owner,household,"status")).status,"complete");
 await invite(owner,partner,household);
 const categories=await rows(partner,"categories",household);
 const budgets=await rows(partner,"budgets",household);
 const byId=id=>Number(budgets.find(b=>b.category_id===categories.find(c=>c.legacy_id===id)?.id)?.planned_amount);
 assert.equal(byId("salary-b"),1456.01);
 assert.equal(byId("setup-sub-netflix"),8.33);
 assert.equal(byId("groceries"),240);

 const two=await partner.openApp(household);
 await waitText(two,"#cloudSyncStatus",/Synchronisé/);
 await two.waitForFunction(()=>cloudRealtimeChannel?.state==="joined",null,{timeout:10000});
 await dismissInstall(one);
 await dismissInstall(two);
 // The three overview values remain separate and missing openings are not invented.
 await one.locator("#overviewBudgetRemaining").waitFor({state:"visible"});
 assert.equal(await one.locator("#overviewBudgetRemaining").textContent(),await one.evaluate(()=>euro(metrics().plannedExpense-metrics().expense)));
 assert.equal(await one.locator("#overviewAccountTotal").textContent(),"—");
 assert.equal(await one.locator("#accountBalanceB").textContent(),"—");
 for(const tab of ["overview","categories","history","tracking"]){
  await two.locator(`[data-tab="${tab}"]`).click();
  await visual.capture(two,tab);
 }
 await two.locator('[data-tab="tracking"]').click();
 const yearMonthBefore=await two.evaluate(()=>state.selectedMonth);
 await two.locator("#trackingMonthChoice").selectOption({index:0});
 assert.equal(await two.locator("#trackingMonthDetail h3").textContent(),await two.evaluate(()=>annualMetrics(trackingYear).months[0].label));
 assert.equal(await two.evaluate(()=>state.selectedMonth),yearMonthBefore);
 await two.locator("#trackingMonthDetail").scrollIntoViewIfNeeded();
 await visual.shot(two,"ux6-selected-month");
 const beforeCalendar=await two.evaluate(()=>JSON.stringify(state.transactions));
 await two.locator("#trackingCalendar summary").click();
 assert.equal(await two.locator("#trackingCalendarMonth").textContent(),await two.locator("#trackingMonthDetail h3").textContent());
 assert.equal(await two.locator("[data-calendar-occurrence]").count(),await two.evaluate(()=>annualMetrics(trackingYear).months[0].tx.filter(t=>t.recurringOccurrence===true).length));
 assert.equal(await two.evaluate(()=>JSON.stringify(state.transactions)),beforeCalendar);
 await two.locator("#trackingCalendarMonth").scrollIntoViewIfNeeded();
 await visual.shot(two,"ux7-calendar");
 await two.locator("#financialGoalAdd").click();
 await two.locator("#financialGoalName").fill("Voyage fictif");
 await two.locator("#financialGoalTarget").fill("1200");
 await two.locator("#financialGoalSaved").fill("200");
 await two.locator("#financialGoalDue").fill("2027-06-01");
 await two.locator("#financialGoalSave").click();
 await waitText(two,"#financialGoalList",/Voyage fictif/);
 await one.locator('[data-tab="tracking"]').click();
 await one.locator("#trackingCalendar summary").click();
 await waitText(one,"#financialGoalList",/Voyage fictif/);
 await one.locator("#financialGoalList").getByRole("button",{name:"Modifier"}).click();
 await one.locator("#financialGoalSaved").fill("300");
 await one.locator("#financialGoalSave").click();
 await waitText(one,"#financialGoalList",/300,00/);
 await two.locator("#financialGoalRefresh").click();
 await waitText(two,"#financialGoalList",/300,00/);
 await two.locator("#financialGoalList").scrollIntoViewIfNeeded();
 await visual.shot(two,"ux7-goal-shared");
 assert.equal(await two.evaluate(()=>JSON.stringify(state.transactions)),beforeCalendar);
 await two.locator('[data-tab="overview"]').click();
 await two.waitForFunction(()=>document.getElementById("overviewBudgetRemaining").textContent===euro(Math.round((metrics().plannedExpense-metrics().expense)*100)/100));
 assert.equal(await two.locator("#overviewAccountTotal").textContent(),await two.evaluate(()=>{const m=metrics(),solo=householdIsSolo();return m.openingBDefined&&(solo||m.openingADefined)?euro(m.accountBalanceB+(solo?0:m.accountBalanceA)):"—"}));
 await two.locator("#settingsBtn").click();
 await two.locator('[data-settings-section="appearance"]').click();
 assert.equal(await two.locator('[data-settings-panel="account"]').isHidden(),true);
 await visual.capture(two,"settings");
 assert.equal(await two.locator(".app").evaluate(app=>app.inert),true);
 await two.locator("#closeSettings").focus();
 await two.keyboard.press("Shift+Tab");
 assert.equal(await two.evaluate(()=>document.getElementById("settingsBackdrop").contains(document.activeElement)),true);
 await two.keyboard.press("Escape");
 assert.equal(await two.evaluate(()=>document.activeElement.id),"settingsBtn");
 await two.locator('[data-add="expense"]').filter({visible:true}).first().click();
 await visual.capture(two,"transaction");
 await two.locator("#closeModal").click();
 const viewport=two.viewportSize();
 await two.setViewportSize({width:390,height:844});
 await two.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await two.waitForFunction(()=>document.documentElement.dataset.budgetTheme==="dark");
 await two.locator("#settingsBtn").click();
 assert.equal(await two.locator(".settings-rubrics").isVisible(),true);
 await two.locator('[data-settings-section="appearance"]').click();
 assert.equal(await two.locator(".settings-rubrics").isHidden(),true);
 await two.locator("#budgetTheme").selectOption("light");
 assert.equal(await two.locator("html").getAttribute("data-budget-theme"),"light");
 await two.locator("#budgetTheme").selectOption("system");
 assert.equal(await two.locator("html").getAttribute("data-budget-theme"),"dark");
 await visual.shot(two,"ux4-appearance-mobile");
 await two.locator("#settingsBack").click();
 assert.equal(await two.locator(".settings-rubrics").isVisible(),true);
 await visual.shot(two,"ux4-menu-mobile");
 await two.locator('[data-settings-section="data"]').click();
 assert.equal(await two.locator("#exportBtn").isVisible(),true);
 assert.equal(await two.locator("#resetBtn").isVisible(),true);
 await two.keyboard.press("Escape");
 await two.locator("#mobileAddButton").click();
 await two.locator('#mobileQuickAdd [data-add="expense"]').click();
 await two.locator("#amountInput").waitFor();
 assert.ok(await two.getByRole("spinbutton",{name:"Montant en euros"}).isVisible());
 await two.keyboard.press("Escape");
 assert.equal(await two.evaluate(()=>document.activeElement.id),"mobileAddButton");
 const appearance=await two.evaluate(()=>{
  const original=currentUserAppearance(),results=[];
  for(const customColor of ["#FFFF00","#36DDC8","#181129","#5C29D6"]){
   applyUserAppearance({color:"custom",customColor,font:"current"});
   const root=getComputedStyle(document.documentElement),ink=root.getPropertyValue("--accent").trim();
   results.push({
    base:root.getPropertyValue("--theme-color").trim(),
    contrast:(appearanceLuminance("#F4F5F1")+.05)/(appearanceLuminance(ink)+.05)
   });
  }
  applyUserAppearance(original);
  return results;
 });
 assert.deepEqual(appearance.map(item=>item.base),["#FFFF00","#36DDC8","#181129","#5C29D6"]);
 assert.ok(appearance.every(item=>item.contrast>=4.5),JSON.stringify(appearance));
 await two.locator('[data-mobile-tab="categories"]').click();
 const segment=two.locator(".bd-segment[data-bd-key]").first();
 await segment.scrollIntoViewIfNeeded();
 const box=await segment.boundingBox();
 const cdp=await two.context().newCDPSession(two);
 await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true});
 await cdp.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:2});
 assert.equal(await two.evaluate(()=>window.visualViewport.scale),2);
 await visual.shot(two,"categories-zoom-200");
 await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:1});
 const touch={x:box.x+box.width/2,y:box.y+box.height/2};
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[touch]});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:touch.x+14,y:touch.y}]});
 await two.locator(".sb-follow-tip.is-visible").waitFor();
 await visual.shot(two,"categories-touch-390-dark");
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:false});
 await cdp.send("Emulation.clearDeviceMetricsOverride");
 await cdp.detach();
 await two.setViewportSize(viewport);
 await two.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});
 await two.locator('[data-tab="overview"]').click();
 await one.locator('[data-tab="categories"]').click();
 await one.locator('details.sb-bulk-menu:has([data-demo-fill-all][data-section="Obligatoires"])>summary').click();
 await one.locator('[data-demo-fill-all][data-section="Obligatoires"]').click();
 try{await waitText(two,"#expenseTotal",/340,02/)}
 catch(error){
  const active=await rows(partner,"transactions",household,"&archived_at=is.null");
  const snapshots=await Promise.all([one,two].map(page=>page.evaluate(()=>({
   status:document.querySelector("#cloudSyncStatus").textContent,channel:cloudRealtimeChannel?.state,
   month:state.selectedMonth,expense:metrics().expense,count:state.transactions.length
  }))));
  throw Error("Fill diagnostics: "+JSON.stringify({persisted:active.map(t=>t.amount),snapshots}),{cause:error});
 }
 await one.locator("#undoToastBtn").click();
 await waitText(two,"#expenseTotal",/0,00/);
 assert.deepEqual(await rows(partner,"transactions",household,"&archived_at=is.null"),[]);

 await env.startAssistant(household,[owner.user.id,partner.user.id]);
 await one.locator(".nav-row [data-focus-native-assistant]").click();
 await one.waitForFunction(()=>globalThis.SmartBudgetNativeSession?.fixtureAtomic&&globalThis.SmartBudgetNativeController?.isReady());
 await one.locator("#pilotAssistant").waitFor({state:"visible",timeout:10000});
 await one.locator("#sbAssistantInput").fill("J’ai dépensé 28 € chez Lidl.");
 await one.locator("#send").click();
 await one.waitForFunction(()=>document.getElementById("pilotLastUsage").textContent.includes("0 token IA"));
 await waitText(one,".pilot-op",/Lidl/);
 await visual.capture(one,"assistant-review");
 owner.dropNextAssistantResponse("commit_atomic");
 await one.getByRole("button",{name:"Confirmer",exact:true}).click();
 await waitText(one,"#sbAssistantStatus",/Confirmation à vérifier/);
 one.once("dialog",dialog=>dialog.accept());
 await one.reload();
 await one.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 await dismissInstall(one);
 await one.locator("#sbAssistantInput").focus();
 await waitText(one,"#sbAssistantStatus",/Reçu vérifié/);
 await waitText(two,"#expenseTotal",/28,00/);
 const tx=await rows(partner,"transactions",household,"&archived_at=is.null");
 assert.equal(tx.length,1);
 assert.equal(Number(tx[0].amount),28);
 await visual.capture(one,"assistant-receipt");
 await two.locator('[data-tab="history"]').click();
 const historyTitle=two.locator("#historyList [data-history-open]").filter({hasText:/Lidl/i});
 await historyTitle.waitFor();
 assert.equal(await two.locator("#historyList .history-day-heading").count(),1);
 await historyTitle.click();
 await two.locator("#modalBackdrop").waitFor({state:"visible"});
 await two.locator("#closeModal").click();
 if(!await two.locator(".sb-history-filters").evaluate(e=>e.open))await two.locator(".sb-history-filters>summary").click();
 await two.locator("#historySortFilter").selectOption("amount-desc");
 assert.equal(await two.locator("#historyList .history-day-heading").count(),0);
 await two.locator("#historySortFilter").selectOption("newest");
 assert.equal(await two.locator("#historyList .history-day-heading").count(),1);
 await visual.capture(two,"ux5-history-populated");
 assert.deepEqual(await rows(partner,"transactions",household,"&archived_at=is.null"),tx);
 await two.goto(env.origin+"/__app/admin/");
 await two.locator("#adminDeniedView:not([hidden]),#adminLoginView:not([hidden])").first().waitFor();
 await visual.capture(two,"admin");
 for(const [name,path] of [["builder-reference","preview/builder/"],["categories-reference","preview/category-distribution/"]]){
  await partner.openApp(household,path);
  await visual.capture(two,name);
 }
 await two.evaluate(()=>localStorage.removeItem("sb-127-auth-token"));
 await partner.page.reload();
 await two.goto(new URL("../../",two.url()).href);
 await two.locator("#cloudSignupModeBtn").waitFor();
 await visual.capture(two,"login");
 await two.locator("#cloudSignupModeBtn").click();
 await visual.capture(two,"signup");
});
