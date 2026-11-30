import test from "node:test";
import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright";
import "../supabase/functions/_shared/smart-assistant-core.js";
import {localConversation} from "../supabase/functions/smart-assistant-v31/conversation.mjs";
const core=globalThis.SmartBudgetAssistantCore;

const origin="http://127.0.0.1:4173",root=process.cwd();
const H="11111111-1111-4111-8111-111111111111",U="22222222-2222-4222-8222-222222222222",H2="33333333-3333-4333-8333-333333333333";
const ctx={today:"2026-11-30",firstMonth:"2026-01",lastMonth:"2027-12",selectedMonth:"2026-11",solo:true,actor:"B",members:{B:"Martin"},categories:[{id:"groceries",name:"Courses",kind:"expense",owner:"B"}],atomicReview:true,movementCommit:true};
const fixture=`
var cloudSyncReady=true,activeHouseholdId="${H}",cloudSession={user:{id:"${U}"}},state={selectedMonth:"2026-11"};
const SUPABASE_PROJECT_URL=location.origin,SUPABASE_PUBLISHABLE_KEY="fictional";
const cloudClient={auth:{getSession:async()=>({data:{session:{user:cloudSession.user,access_token:"fixture"}}}),onAuthStateChange:()=>({})}};
const monthKey=x=>x;
document.getElementById("sbBootScreen")?.remove();
document.querySelectorAll(".cloud-gate.open").forEach(el=>el.classList.remove("open"));
document.querySelectorAll(".nav-row [data-tab]").forEach(b=>b.onclick=()=>document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===b.dataset.tab)));
`;
test("native assistant mounts inline, validates read-only drafts and rejects stale scopes", {timeout:90000}, async()=>{
 const html=await readFile("index.html","utf8");
 assert.ok(!html.includes('src="js/assistant-lab.js'));
 assert.ok(!html.includes("data-open-assistant"));
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 const errors=[],requests=[],external=[];let failNext=false;
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",async route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin){external.push(u.origin);return route.abort()}
  if(u.pathname==="/"){
   const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace("</body>","<script>"+fixture+"</script><script src='js/assistant-native.js?v=1c2'></script></body>");
   return route.fulfill({contentType:"text/html",body:markup});
  }
  if(u.pathname==="/functions/v1/smart-assistant-v31"){
   const b=route.request().postDataJSON();requests.push(b);
   if(b.action==="usage")return route.fulfill({json:{quota:{units:0,requests:0}}});
   assert.equal(b.localOnly,true);assert.equal(b.action,undefined);
   if(b.command==="panne"&&failNext){failNext=false;return route.fulfill({status:503,json:{error:"model_unavailable"}})}
   if(b.command==="annulation"){await new Promise(r=>setTimeout(r,700));return route.fulfill({json:{context:ctx,result:{kind:"answer",message:"Réponse annulée à ne pas afficher"},metering:{source:"local-rules"}}}).catch(()=>{})}
   if(b.command==="retard"){await new Promise(r=>setTimeout(r,650));return route.fulfill({json:{context:ctx,result:{kind:"answer",message:"Ancienne réponse confidentielle"},metering:{source:"local-rules"}}})}
   const follow=localConversation(b.command,ctx,b.history||[],core);if(follow?.ok)return route.fulfill({json:{context:ctx,result:follow.value,planPreviews:[],categorySuggestions:[],metering:{source:"local-rules"}}});
   return route.fulfill({json:{context:ctx,result:{kind:"draft",operations:[{kind:"expense",categoryId:"groceries",owner:"B",amountCents:3500,date:"2026-11-30",label:"Lidl",frequency:"once"}]},planPreviews:[],categorySuggestions:[],metering:{source:"local-rules"}}});
  }
  if(u.pathname.startsWith("/rest/v1/")){
   assert.equal(route.request().method(),"GET");
   assert.ok(["eq."+H,"eq."+H2].includes(u.searchParams.get("household_id")),"Unexpected mock household: "+u.searchParams.get("household_id"));
   return route.fulfill({json:[]});
  }
  const file=path.resolve(root,"."+u.pathname);
  if(!file.startsWith(root+path.sep))return route.abort();
  try{const body=await readFile(file);return route.fulfill({body,contentType:file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":file.endsWith(".svg")?"image/svg+xml":"application/octet-stream"})}catch{return route.fulfill({status:404,body:"not found"})}
 });
 try{
  await page.goto(origin+"/");
  assert.equal(await page.evaluate(()=>typeof SmartBudgetNativeController),"undefined");
  assert.equal(requests.length,0);
  assert.equal(await page.locator("#nativeAssistant #sbAssistantResult").count(),1);
  assert.ok(await page.evaluate(()=>document.querySelector("#nativeAssistant").compareDocumentPosition(document.querySelector(".hero-grid"))&Node.DOCUMENT_POSITION_FOLLOWING));
  const input=page.locator("#sbAssistantInput"),send=page.locator("#send");
  await input.fill("J’ai dépensé 35 € chez Lidl");await send.click();
  await page.getByText("Lidl",{exact:true}).first().waitFor({timeout:15000});
  assert.equal(page.url(),origin+"/");
  assert.equal(await page.getByRole("button",{name:"Confirmation indisponible"}).isDisabled(),true);
  assert.equal(requests.filter(b=>b.command).length,1);
  assert.equal(requests.find(b=>b.command).context.selectedMonth,"2026-11");
  const submit=async command=>{await input.fill(command);const request=page.waitForRequest(r=>r.url().endsWith("/functions/v1/smart-assistant-v31")&&r.postDataJSON()?.command===command);await send.click();await request;await page.waitForFunction(()=>!document.getElementById("send").disabled&&!document.getElementById("sbAssistantInput").readOnly);console.log("NATIVE_STEP",command)};
  const reset=async()=>{await page.locator("#cancel").click();await page.locator("#pilotDiscardDialog button[value=discard]").click();await page.waitForFunction(()=>!document.getElementById("pilotDiscardDialog").open&&!document.getElementById("sbAssistantResult").textContent&&!document.getElementById("sbAssistantInput").value&&document.getElementById("cancel").hidden);};
  await submit("Finalement 42 €, et c’était hier");
  assert.match(await page.locator("#sbAssistantResult").textContent(),/42[,.]00/);
  assert.equal(requests.filter(b=>b.command).at(-1).history.length,1);
  await submit("Finalement demain");assert.match(await page.locator("#sbAssistantResult").textContent(),/Précise/);
  await submit("43 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/43[,.]00/);
  assert.equal(requests.filter(b=>b.command).at(-1).history.length,2);
  await submit("Finalement 44 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/44[,.]00/);
  assert.ok(requests.filter(b=>b.command).every(b=>(b.history||[]).length<=2));
  await reset();
  await submit("J’ai dépensé chez Lidl");assert.match(await page.locator("#sbAssistantResult").textContent(),/Quel montant/);
  await submit("18,50 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/18[,.]50/);
  await reset();
  failNext=true;await submit("panne");assert.equal(await input.inputValue(),"panne");assert.match(await page.locator("#sbAssistantStatus").textContent(),/conservée/);
  await submit("panne");assert.match(await page.locator("#sbAssistantResult").textContent(),/Lidl/);
  await reset();
  await input.fill("annulation");const cancelling=page.waitForRequest(r=>r.url().endsWith("/functions/v1/smart-assistant-v31")&&r.postDataJSON()?.command==="annulation");await send.click();await cancelling;await page.locator("#cancel").click();await page.waitForTimeout(800);
  assert.match(await page.locator("#sbAssistantStatus").textContent(),/annulée/);assert.equal(await input.inputValue(),"annulation");assert.ok(!(await page.locator("#sbAssistantResult").textContent()).includes("Réponse annulée"));
  await input.fill("");await submit("J’ai dépensé 35 € chez Lidl");assert.equal(requests.filter(b=>b.command).at(-1).history,undefined);
  console.log("NATIVE_CONVERSATION_OK bounded correction clarification retry cancellation");
  const blocked=await page.evaluate(async()=>{try{await SmartBudgetNativeSession.read("/functions/v1/smart-assistant-v31",{method:"POST",body:JSON.stringify({householdId:activeHouseholdId,action:"commit_atomic"})},null);return false}catch{return true}});
  assert.equal(blocked,true);assert.ok(!requests.some(b=>b.action&&b.action!=="usage"));
  await page.evaluate(id=>{activeHouseholdId=id},H2);
  await page.waitForFunction(()=>!document.getElementById("sbAssistantResult").textContent);
  await input.fill("retard");const delayedRequest=page.waitForRequest(r=>r.url().endsWith("/functions/v1/smart-assistant-v31")&&r.postDataJSON()?.command==="retard");await send.click();await delayedRequest;assert.equal(requests.filter(b=>b.command).at(-1).history,undefined);
  await page.waitForFunction(()=>document.getElementById("sbAssistantStatus").textContent.includes("Analyse"));
  await page.evaluate(()=>{state.selectedMonth="2026-10"});
  await page.waitForFunction(()=>!document.getElementById("sbAssistantResult").textContent);
  await page.waitForTimeout(800);
  assert.ok(!(await page.locator("#sbAssistantResult").textContent()).includes("Ancienne réponse"));
  await page.waitForFunction(()=>!document.getElementById("send").disabled);
  assert.equal(page.url(),origin+"/");
  for(const width of [320,390,768,1440,1920])for(const theme of ["light","dark"]){
   await page.setViewportSize({width,height:900});
   await page.evaluate(theme=>document.documentElement.dataset.budgetTheme=theme,theme);
   await input.fill("J’ai dépensé 35 € chez Lidl");await send.click();await page.getByText("Lidl",{exact:true}).first().waitFor({timeout:15000});
   const m=await page.locator("#nativeAssistant .sb-assistant-composer").evaluate(el=>{
    const rect=x=>x.getBoundingClientRect(),a=rect(el.querySelector("textarea")),b=rect(el.querySelector(".sb-assistant-actions")),s=rect(el.querySelector(".sb-assistant-symbol"));
    const root=document.querySelector("#nativeAssistant"),hero=document.querySelector(".hero-grid");
    const overflow=[...document.querySelectorAll("body *")].filter(x=>{const r=rect(x),style=getComputedStyle(x);return r.width>0&&(r.right>innerWidth+1||r.left< -1)&&style.display!=="none"}).map(x=>({tag:x.tagName,id:x.id,cls:String(x.className).slice(0,100),right:Math.round(rect(x).right),width:Math.round(rect(x).width),scroll:x.scrollWidth,visibility:getComputedStyle(x).visibility,position:getComputedStyle(x).position})).slice(0,20);
    return {width:document.documentElement.scrollWidth,placement:rect(root).bottom<=rect(hero).top+1,gap:Math.round(rect(hero).top-rect(root).bottom),responseVisible:rect(root.querySelector("#sbAssistantResult")).height>0,overflow,buttons:[...el.querySelectorAll("button")].every(x=>rect(x).width>=44&&rect(x).height>=44),aligned:Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<5&&s.right<=a.left+2&&a.right<=b.left+2};
   });
   if(process.env.NATIVE_VISUAL){await mkdir(process.env.NATIVE_VISUAL,{recursive:true});await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,width+"-"+theme+".png")})}
   console.log("NATIVE_GEOMETRY",JSON.stringify({width,theme,m}));assert.ok(m.buttons&&m.aligned&&m.placement&&m.responseVisible&&m.gap<=32&&m.width<=width+1,JSON.stringify({width,theme,m}));
   await reset();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await browser.close()}
});
