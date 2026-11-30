import test from "node:test";
import assert from "node:assert/strict";
import {connected} from "./harness.mjs";
import {completeSetup,invite,rows} from "./financial-fixture.mjs";
import {visualRecorder} from "./visual.mjs";

test("native assistant through actual app and local Edge with disposable household", {timeout:120000},async t=>{
 const env=await connected(t),visual=await visualRecorder(t);
 const [owner,partner,outsider]=await Promise.all(env.users.map(u=>env.session(u)));
 const {h}=await completeSetup(owner,"couple");
 const {h:other}=await completeSetup(outsider,"solo");
 await invite(owner,partner,h);
 await env.startAssistant(h,[owner.user.id,partner.user.id],{releaseMode:true});
 env.setRelease("assistant",true);t.after(()=>env.setRelease("assistant",false));
 // The native write guard remains off by default, even on loopback.
 const one=await owner.openApp(h);
 const two=await partner.openApp(h);
 const three=await outsider.openApp(other);
 for(const p of [one,two,three]){
  await p.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
  const later=p.locator("[data-pwa-later]");if(await later.isVisible())await later.click();
 }
 assert.equal(await one.evaluate(()=>SmartBudgetNativeSession.fixtureAtomic),false);
 const proposal=async(p,command)=>{
  const input=p.locator("#sbAssistantInput");await input.fill(command);await p.locator("#send").click();
  await p.locator("#sbAssistantResult .pilot-op").first().waitFor({timeout:15000});
  await p.waitForFunction(()=>!document.getElementById("send").disabled);
 };
 const start=performance.now();
 await proposal(one,"J’ai dépensé 35 € chez Lidl.");
 console.log("NATIVE_CONNECTED_PROPOSAL_MS",Math.round(performance.now()-start));
 assert.equal(await one.getByRole("button",{name:"Confirmation indisponible"}).isDisabled(),true);
 assert.equal((await rows(owner,"transactions",h)).length,0);
 // Actual navigation, not a simulated tab handler.
 for(const tab of ["categories","history","tracking"]){
  await one.locator('[data-tab="'+tab+'"]').click();
  await one.locator("#"+tab+".active").waitFor();
  await one.locator(".nav-row [data-focus-native-assistant]").click();
  await one.locator("#overview.active").waitFor();
  await one.waitForFunction(()=>document.activeElement?.id==="sbAssistantInput");
  assert.match(await one.locator("#sbAssistantResult").textContent(),/Lidl/);
 }
 await one.setViewportSize({width:390,height:844});
 await one.locator('[data-mobile-tab="categories"]').click();
 await one.locator("#mobileAddButton").click();
 await one.locator("#mobileQuickAdd [data-focus-native-assistant]").click();
 await one.waitForFunction(()=>document.activeElement?.id==="sbAssistantInput"&&!document.getElementById("mobileQuickAdd").classList.contains("open"));
 for(const color of ["#FFFF00","#36DDC8","#181129","#5C29D6"]){
  await one.evaluate(customColor=>applyUserAppearance({color:"custom",customColor,font:"mono"}),color);
  assert.equal(await one.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--theme-color").trim()),color);
  assert.ok(await one.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await visual.shot(one,"native-connected-custom-mobile");
 const placeholder=await one.evaluate(()=>document.getElementById("sbAssistantInput").placeholder);assert.equal(placeholder,"Smart Assistant…");
 for(const width of [320,390])for(const font of ["current","compact","rounded","classic","mono"]){
  await one.setViewportSize({width,height:844});await one.evaluate(font=>applyUserAppearance({color:"purple",font}),font);
  const metrics=await one.locator("#sbAssistantInput").evaluate(el=>{
   const style=getComputedStyle(el),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");ctx.font=style.fontSize+" "+style.fontFamily;
   return {width:el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),text:ctx.measureText(el.placeholder).width,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.ok(metrics.text<=metrics.width+1&&!metrics.overflow,JSON.stringify({width,font,metrics}));
  console.log("NATIVE_CONNECTED_FONT",JSON.stringify({width,font,metrics}));
 }
 await one.setViewportSize({width:390,height:844});
 await one.evaluate(()=>applyUserAppearance({color:"purple",font:"mono"}));
 await visual.shot(one,"native-connected-mono-mobile");
 await one.locator("#cancel").click();
 await one.locator("#pilotDiscardDialog button[value=keep]").focus();
 await one.keyboard.press("Escape");await one.locator("#pilotDiscardDialog").waitFor({state:"hidden"});
 assert.match(await one.locator("#sbAssistantResult").textContent(),/Lidl/);
 // Shift+Enter stays in the composer; Enter submits without navigation.
 await one.locator("#sbAssistantInput").fill("Finalement 42 €");
 await one.locator("#sbAssistantInput").press("Shift+Enter");
 assert.match(await one.locator("#sbAssistantInput").inputValue(),/\n$/);
 await one.locator("#sbAssistantInput").press("Enter");
 await one.locator("#sbAssistantResult").filter({hasText:/42[,.]00/}).waitFor();
 assert.equal((await rows(owner,"transactions",h)).length,0);
 console.log("NATIVE_CONNECTED_KEYBOARD_OK");
 // Enable writes ONLY in the explicit local test fixture on a fresh page.
 await one.locator("#cancel").click();await one.locator("#pilotDiscardDialog button[value=discard]").click();await one.waitForFunction(()=>document.getElementById("cancel").hidden);
 await owner.context.addInitScript(()=>{globalThis.__SB_NATIVE_ATOMIC_FIXTURE__=true});
 await one.reload();
 await one.waitForFunction(()=>cloudSyncReady&&!!activeHouseholdId,null,{timeout:15000});
 const later=one.locator("[data-pwa-later]");if(await later.isVisible())await later.click();
 assert.equal(await one.evaluate(()=>SmartBudgetNativeSession.fixtureAtomic),true);
 await proposal(one,"J’ai dépensé 35 € chez Lidl.");
 // Schedule the same delayed installation invitation while a proposal is active.
 // It must not steal focus or block confirmation or the subsequent navigation.
 await one.evaluate(()=>window.dispatchEvent(new Event("beforeinstallprompt",{cancelable:true})));
 await one.waitForTimeout(1000);
 assert.equal(await one.locator("#pwaInstallBackdrop").count(),0);
 console.log("NATIVE_CONNECTED_PWA_NONINTERRUPTION_OK");
 await one.locator("#sbAssistantResult .pilot-review-actions .sb-assistant-send").click();
 await one.locator("#nativeReconcileStatus").filter({hasText:"budget actualisé"}).waitFor({timeout:20000});
 assert.equal((await rows(owner,"transactions",h)).length,1);
 assert.equal((await rows(partner,"transactions",h)).length,1);
 assert.equal((await rows(outsider,"transactions",other)).length,0);
 await two.waitForFunction(()=>state.transactions.some(x=>Number(x.amount)===35),null,{timeout:20000});
 await one.locator('[data-mobile-tab="history"]').click();
 await one.locator("#history.active").waitFor();
 await visual.shot(one,"native-connected-history-after-confirmation");
 assert.match(await one.locator("#history").textContent(),/Lidl/i);
 assert.ok(!(await three.evaluate(()=>state.transactions)).some(x=>Number(x.amount)===35));
 console.log("NATIVE_CONNECTED_APP_OK");
});
