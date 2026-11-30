import test from "node:test";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {connected} from "./harness.mjs";
import {completeSetup,rows,insert,verified,invite} from "./financial-fixture.mjs";

test("UX3–8 actual populated household: layouts, goals, settings, history and financial invariants", {timeout:180000}, async t=>{
 const browserName=process.env.SB_UX2_BROWSER||"chromium",env=await connected(t,{browserName});
 const [owner,partner,outsider]=await Promise.all(env.users.map(u=>env.session(u)));
 const {h}=await completeSetup(owner,"couple");await invite(owner,partner,h);
 await owner.context.addInitScript(()=>{localStorage.setItem("budget-foyer-v2.5-pwa-dismissed-at",String(Date.now()));localStorage.removeItem("smart-budget:assistant-theme")});
 const page=await owner.openApp(h);
 await page.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 const month=await page.evaluate(()=>monthKey(state.selectedMonth)),cats=await rows(owner,"categories",h);
 const id=key=>cats.find(c=>c.legacy_id===key&&!c.archived_at)?.id;
 for(const [key,amount,type,day,label] of [["salary",900,"income","01","Salaire fictif"],["groceries",125,"expense","02","Courses fictives"],["fuel",45,"expense","02","Carburant"],["saving",50,"expense","03","Transfert interne vers Livret A"]]){
  await insert(owner,"transactions",{household_id:h,category_id:id(key),legacy_id:"ux38-"+key,owner_slot:"B",transaction_date:month+"-"+day,amount,label,metadata:{type}});
 }
 await insert(owner,"recurrences",{household_id:h,category_id:id("sub"),legacy_id:"ux38-sub",owner_slot:"A",start_month:month+"-01",start_day:5,amount:12.01,label:"Abonnement fictif",metadata:{type:"expense",seriesId:"ux38-sub"}});
 const goalId=randomUUID();
 const goalArgs={p_household:h,p_id:goalId,p_revision:0,p_action:"save",p_name:"Voyage fictif",p_target:120000,p_saved:30000,p_due:"2027-06-01"};
 assert.equal((await verified(owner.rpc("edit_financial_goal",goalArgs))).status,"ok");
 assert.equal((await rows(partner,"financial_goals",h))[0].id,goalId);
 assert.deepEqual(await rows(outsider,"financial_goals",h),[]);
 await page.reload();await page.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 const snapshot=async()=>JSON.stringify(await Promise.all(["categories","budgets","transactions","recurrences","account_opening_balances","financial_goals"].map(async table=>(await rows(owner,table,h)).sort((a,b)=>a.id.localeCompare(b.id)))));
 const before=await snapshot(),output=process.env.SB_VISUAL_OUTPUT,results=[];
 if(output)await mkdir(output,{recursive:true});
 const shot=async name=>{if(output)await page.screenshot({path:join(output,name+".png"),animations:"disabled"})};
 const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 async function view(name){
  const desk=page.locator('.tab[data-tab="'+name+'"]'),mobile=page.locator('[data-mobile-tab="'+name+'"]');
  await (await desk.isVisible()?desk:mobile).click();
  await page.locator("#"+name+".active").waitFor();
  await settle();
 }
 async function measure(name,width,theme,font,selector){
  const result=await page.evaluate(selector=>{
   const el=document.querySelector(selector),root=document.documentElement;
   const canvas=document.createElement("canvas");canvas.width=canvas.height=1;const ctx=canvas.getContext("2d",{willReadFrequently:true});
   const rgba=value=>{ctx.clearRect(0,0,1,1);ctx.fillStyle="#000";ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
   const luminance=rgb=>rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   let background="#fff";for(let n=el;n;n=n.parentElement){const bg=getComputedStyle(n).backgroundColor;if(rgba(bg)[3]===255){background=bg;break}}
   const a=luminance(rgba(getComputedStyle(el).color)),b=luminance(rgba(background));
   return {scrollWidth:root.scrollWidth,viewport:root.clientWidth,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),font:root.dataset.appearanceFont,theme:root.dataset.budgetTheme};
  },selector);
  results.push({name,width,theme,font,...result});
  assert.ok(result.scrollWidth<=result.viewport+1,JSON.stringify({name,width,theme,result}));
  assert.ok(result.contrast>=4.5,JSON.stringify({name,width,theme,result}));
  assert.equal(result.font,font);assert.equal(result.theme,theme);
 }
 const widths=[320,390,768,1440,1920],fonts=["current","compact","rounded","classic","mono"],colors=["#5C29D6","#FFFFFF","#000000","#FFFF00","#00FFFF"];
 for(const theme of ["light","dark"])for(let i=0;i<widths.length;i++){
  const width=widths[i],j=(i+(theme==="dark"?2:0))%fonts.length,font=fonts[j],color=colors[j],tag=width+"-"+theme+"-"+font;
  await page.setViewportSize({width,height:width<600?844:960});await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await page.waitForFunction(t=>document.documentElement.dataset.budgetTheme===t,theme);
  await page.evaluate(({font,color})=>applyUserAppearance({font,color:"custom",customColor:color},{persistLocal:false}),{font,color});await settle();
  await view("overview");
  await measure("overview",width,theme,font,"#overviewBudgetRemaining");
  assert.equal(await page.locator("#overviewAccountTotal").textContent(),"—");
  assert.equal(await page.locator("#overviewBudgetRemaining").textContent(),await page.evaluate(()=>euro(Math.round((metrics().plannedExpense-metrics().expense)*100)/100)));
  await shot("ux3-"+tag);
  await view("history");
  assert.ok(await page.locator(".history-day-heading").count()>=3);
  assert.ok(await page.locator(".history-internal").count()===1);
  await measure("history",width,theme,font,"#history .history-open");
  await page.evaluate(()=>document.querySelector("#historyList").scrollIntoView({block:"start"}));await shot("ux5-"+tag);
  await view("tracking");
  await page.locator("#trackingMonthChoice").selectOption(month);
  await measure("tracking",width,theme,font,"#trackingMonthDetail h3");
  await page.evaluate(()=>document.querySelector("#trackingChart").scrollIntoView({block:"start"}));await shot("ux6-"+tag);
  if(!await page.locator("#trackingCalendar").evaluate(e=>e.open))await page.locator("#trackingCalendar summary").click();
  await page.locator("#financialGoalList").filter({hasText:"Voyage fictif"}).waitFor({timeout:10000});
  assert.equal(await page.locator("[data-calendar-occurrence]").count(),1);
  await measure("calendar",width,theme,font,"#financialGoalsTitle");
  await page.evaluate(()=>document.querySelector("#financialGoals").scrollIntoView({block:"start"}));await shot("ux7-"+tag);
  await page.locator("#settingsBtn").click();await page.locator('[data-settings-section="appearance"]').click();
  await measure("settings",width,theme,font,"#settingsAppearanceHeading");
  assert.ok(await page.locator("#settingsBackdrop .settings-rubrics button").first().evaluate(e=>getComputedStyle(e).minHeight==="44px"||parseFloat(getComputedStyle(e).minHeight)>=44));
  // A real keyboard step activates :focus-visible (programmatic focus after a click may not).
  await page.locator("#closeSettings").focus();
  await page.keyboard.press("Tab");await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(()=>document.activeElement.id),"closeSettings");
  assert.ok(await page.locator("#closeSettings").evaluate(e=>e.matches(":focus-visible")&&getComputedStyle(e).outlineStyle!=="none"&&parseFloat(getComputedStyle(e).outlineWidth)>=2));
  await shot("ux4-"+tag);
  await page.keyboard.press("Escape");assert.equal(await page.evaluate(()=>document.activeElement.id),"settingsBtn");
 }
 assert.equal(await snapshot(),before);
 if(output)await writeFile(join(output,"ux3-8-measurements.json"),JSON.stringify(results,null,2));
 console.log("UX38_POPULATED_LAYOUTS_OK",browserName,results.length);
});
