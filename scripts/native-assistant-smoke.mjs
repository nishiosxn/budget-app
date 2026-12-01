import test from "node:test";
import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import path from "node:path";
import {chromium,webkit} from "playwright";
const engine=process.env.SB_NATIVE_BROWSER==="webkit"?webkit:chromium;
import "../supabase/functions/_shared/smart-assistant-core.js";
import {localConversation} from "../supabase/functions/smart-assistant-v31/conversation.mjs";
import {createAtomicReview} from "../supabase/functions/smart-assistant/atomic-review.mjs";
const core=globalThis.SmartBudgetAssistantCore;

const origin="http://127.0.0.1:4173",root=process.cwd();
const H="11111111-1111-4111-8111-111111111111",U="22222222-2222-4222-8222-222222222222",H2="33333333-3333-4333-8333-333333333333";
const ctx={today:"2026-11-30",firstMonth:"2026-01",lastMonth:"2027-12",selectedMonth:"2026-11",solo:true,actor:"B",members:{B:"Martin"},categories:[{id:"groceries",name:"Courses",kind:"expense",owner:"B"}],atomicReview:false,movementCommit:true};
const fixture=`
globalThis.__SB_NATIVE_ATOMIC_FIXTURE__=true;
var cloudSyncReady=true,activeHouseholdId="${H}",cloudSession={user:{id:"${U}"}},state={selectedMonth:"2026-11"};
const SUPABASE_PROJECT_URL=location.origin,SUPABASE_PUBLISHABLE_KEY="fictional";
const cloudClient={auth:{getSession:async()=>({data:{session:{user:cloudSession.user,access_token:"fixture"}}}),onAuthStateChange:()=>({})}};
const monthKey=x=>x;
// Isolated adapter for browser receipt lifecycle; actual V2.5 pipeline is tested in native-sync.test.mjs.
var fixtureSyncOutcome=sessionStorage.getItem("fixtureSyncOutcome")||"synced",fixtureSyncReads=0;
async function cloudReconcileRemote(){fixtureSyncReads++;return fixtureSyncOutcome;}
document.getElementById("sbBootScreen")?.remove();
document.querySelectorAll(".cloud-gate.open").forEach(el=>el.classList.remove("open"));
document.querySelectorAll(".nav-row [data-tab]").forEach(b=>b.onclick=()=>document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===b.dataset.tab)));
`;
test("native assistant mounts inline, validates read-only drafts and rejects stale scopes", {timeout:90000}, async()=>{
 const html=await readFile("index.html","utf8");
 assert.ok(!html.includes('src="js/assistant-lab.js'));
 assert.ok(!html.includes("data-open-assistant"));
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 const browser=await engine.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 const errors=[],requests=[],external=[];let failNext=false;
 const records=new Map(),written=[],atomicCalls=[];let loseReceipt=false;
 const version="2026-11-30T00:00:00Z";
 const atomic=createAtomicReview({validateReview:core.validateReview,validateMixedDraft:core.validateMixedDraft,validateCategoryDraft:core.validateCategoryDraft,recognize:core.quickCommand,normalizeCategory:core.normalizeCategory,write:async({action,householdId,userId,requestId,actions})=>{
  const key=householdId+":"+userId+":"+requestId;
  let record=records.get(key);
  if(action==="prepare"){if(!record){record={status:"prepared",actions};records.set(key,record)}return {status:record.status,...(record.receipt||{})}}
  if(!record)return {status:"missing"};
  if(action==="commit"&&record.status==="prepared"){record.status="complete";record.receipt={count:record.actions.length,categoriesCreated:record.actions.filter(a=>a.kind==="create_category").length};written.push(...record.actions)}
  if(action==="commit"&&loseReceipt){loseReceipt=false;throw Error("fixture response lost")}
  return {status:record.status,...(record.receipt||{})};
 }});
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
   if(["prepare_atomic","commit_atomic","status_atomic"].includes(b.action)){
    atomicCalls.push(b);assert.equal(b.householdId,H2);
    const r=await atomic({action:b.action.replace("_atomic",""),householdId:b.householdId,userId:U,requestId:b.requestId,command:b.command,draft:b.draft,expectedPlans:b.expectedPlans,categoryVersions:b.categoryVersions,context:ctx});
    return route.fulfill({status:r.status,json:r.body});
   }
   assert.equal(b.localOnly,true);assert.equal(b.action,undefined);
   if(b.command==="panne"&&failNext){failNext=false;return route.fulfill({status:503,json:{error:"model_unavailable"}})}
   if(b.command==="annulation"){await new Promise(r=>setTimeout(r,700));return route.fulfill({json:{context:ctx,result:{kind:"answer",message:"Réponse annulée à ne pas afficher"},metering:{source:"local-rules"}}}).catch(()=>{})}
   if(b.command==="retard"){await new Promise(r=>setTimeout(r,650));return route.fulfill({json:{context:ctx,result:{kind:"answer",message:"Ancienne réponse confidentielle"},metering:{source:"local-rules"}}})}
   if(ctx.atomicReview){const parsed=core.quickCommand(b.command,ctx);if(parsed?.ok)return route.fulfill({json:{context:ctx,result:parsed.value,planPreviews:(parsed.value.operations||[]).flatMap((op,index)=>op.kind==="plan"?[{index,beforeCents:20000,budgetVersion:version}]:[]),categorySuggestions:parsed.suggestions||[],...(parsed.missingCategory?{missingCategory:parsed.missingCategory}:{}),metering:{source:"local-rules"}}});}
   const follow=localConversation(b.command,ctx,b.history||[],core);if(follow?.ok)return route.fulfill({json:{context:ctx,result:follow.value,planPreviews:[],categorySuggestions:[],metering:{source:"local-rules"}}});
   return route.fulfill({json:{context:ctx,result:{kind:"draft",operations:[{kind:"expense",categoryId:"groceries",owner:"B",amountCents:3500,date:"2026-11-30",label:"Lidl",frequency:"once"}]},planPreviews:[],categorySuggestions:[],metering:{source:"local-rules"}}});
  }
  if(u.pathname.startsWith("/rest/v1/")){
   assert.equal(route.request().method(),"GET");
   assert.ok(["eq."+H,"eq."+H2].includes(u.searchParams.get("household_id")),"Unexpected mock household: "+u.searchParams.get("household_id"));
   // Fixture only: actual expense projection uses a real category and budget shape.
   const select=u.searchParams.get("select");
   if(u.pathname.endsWith("/categories")&&select==="id,legacy_id,type,is_saving")return route.fulfill({json:[{id:"fixture-groceries",legacy_id:"groceries",type:"expense",is_saving:false}]});
   if(u.pathname.endsWith("/budgets")&&u.searchParams.get("category_id")==="eq.fixture-groceries")return route.fulfill({json:[{month:"2026-01-01",planned_amount:200,scope:"forward"}]});
   if(u.pathname.endsWith("/transactions")&&u.searchParams.get("category_id")==="eq.fixture-groceries")return route.fulfill({json:[{category_id:"fixture-groceries",transaction_date:"2026-11-15",amount:65,metadata:{type:"expense"}}]});
   return route.fulfill({json:[]});
  }
  const file=path.resolve(root,"."+u.pathname);
  if(!file.startsWith(root+path.sep))return route.abort();
  try{const body=await readFile(file);return route.fulfill({body,contentType:file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":file.endsWith(".svg")?"image/svg+xml":"application/octet-stream"})}catch{return route.fulfill({status:404,body:"not found"})}
 });
 try{
  const snap=async name=>{if(process.env.NATIVE_VISUAL){await mkdir(process.env.NATIVE_VISUAL,{recursive:true});await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,name+".png")})}};
  const startup=performance.now();await page.goto(origin+"/");
  console.log("NATIVE_STARTUP_MS",Math.round(performance.now()-startup));
  await snap("unslop-initial-desktop");
  assert.equal(await page.locator("#pilotExamples button:visible").count(),0);
  await page.locator("#pilotExamples>summary").click();
  assert.equal(await page.locator("#pilotExamples button:visible").count(),3);
  await page.locator("#pilotExamples>summary").click();
  assert.equal(await page.evaluate(()=>typeof SmartBudgetNativeController),"undefined");
  assert.equal(requests.length,0);
  assert.equal(await page.locator("#nativeAssistant #sbAssistantResult").count(),1);
  assert.ok(await page.evaluate(()=>document.querySelector("#nativeAssistant").compareDocumentPosition(document.querySelector(".hero-grid"))&Node.DOCUMENT_POSITION_FOLLOWING));
  const input=page.locator("#sbAssistantInput"),send=page.locator("#send");
  const firstStart=performance.now();await input.fill("J’ai dépensé 35 € chez Lidl");await send.click();
  await page.getByText("Lidl",{exact:true}).first().waitFor({timeout:15000});
  console.log("NATIVE_FIRST_PROPOSAL_MS",Math.round(performance.now()-firstStart));
  assert.equal(page.url(),origin+"/");
  assert.equal(await page.getByRole("button",{name:"Confirmation indisponible"}).isDisabled(),true);
  assert.equal(requests.filter(b=>b.command).length,1);
  assert.equal(requests.find(b=>b.command).context.selectedMonth,"2026-11");
  const submit=async command=>{await input.fill(command);const request=page.waitForRequest(r=>r.url().endsWith("/functions/v1/smart-assistant-v31")&&r.postDataJSON()?.command===command);await send.click();await request;await page.waitForFunction(()=>!document.getElementById("send").disabled&&!document.getElementById("sbAssistantInput").readOnly);console.log("NATIVE_STEP",command)};
  const reset=async()=>{await page.locator("#cancel").click();await page.locator("#pilotDiscardDialog button[value=discard]").click();await page.waitForFunction(()=>!document.getElementById("pilotDiscardDialog").open&&!document.getElementById("sbAssistantResult").textContent&&!document.getElementById("sbAssistantInput").value&&document.getElementById("cancel").hidden);};
  await submit("Finalement 42 €, et c’était hier");
  await page.locator(".pilot-expense-budget[aria-busy=true]").waitFor({state:"detached"});
  await snap("unslop-conversation-desktop");
  assert.match(await page.locator("#sbAssistantResult").textContent(),/42[,.]00/);
  assert.equal(requests.filter(b=>b.command).at(-1).history.length,1);
  await submit("Finalement demain");assert.match(await page.locator("#sbAssistantResult").textContent(),/Précise/);
  await submit("43 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/43[,.]00/);
  assert.equal(requests.filter(b=>b.command).at(-1).history.length,2);
  await submit("Finalement 44 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/44[,.]00/);
  assert.ok(requests.filter(b=>b.command).every(b=>(b.history||[]).length<=2));
  await reset();
  await submit("J’ai dépensé chez Lidl");assert.match(await page.locator("#sbAssistantResult").textContent(),/Quel montant/);await snap("unslop-clarification");
  await submit("18,50 €");assert.match(await page.locator("#sbAssistantResult").textContent(),/18[,.]50/);
  await reset();
  failNext=true;await submit("panne");assert.equal(await input.inputValue(),"panne");assert.match(await page.locator("#sbAssistantStatus").textContent(),/conservée/);await snap("unslop-error");
  await submit("panne");assert.match(await page.locator("#sbAssistantResult").textContent(),/Lidl/);
  await reset();
  await input.fill("annulation");const cancelling=page.waitForRequest(r=>r.url().endsWith("/functions/v1/smart-assistant-v31")&&r.postDataJSON()?.command==="annulation");await send.click();await cancelling;await snap("unslop-analysis");await page.locator("#cancel").click();await page.waitForTimeout(800);
  assert.match(await page.locator("#sbAssistantStatus").textContent(),/annulée/);assert.equal(await input.inputValue(),"annulation");assert.ok(!(await page.locator("#sbAssistantResult").textContent()).includes("Réponse annulée"));
  await input.fill("");await submit("J’ai dépensé 35 € chez Lidl");assert.equal(requests.filter(b=>b.command).at(-1).history,undefined);
  console.log("NATIVE_CONVERSATION_OK bounded correction clarification retry cancellation");
  const blocked=await page.evaluate(async()=>{try{await SmartBudgetNativeSession.read("/functions/v1/smart-assistant-v31",{method:"POST",body:JSON.stringify({householdId:activeHouseholdId,action:"commit_atomic"})},null);return false}catch{return true}});
  assert.equal(blocked,true);assert.ok(!requests.some(b=>b.action&&b.action!=="usage"));
  const rejectCount=await page.evaluate(async()=>{
   const api=SmartBudgetNativeSession,id=await api.current(),path="/functions/v1/smart-assistant-v31",base={householdId:id.householdId,command:"test",localOnly:true};
   const read=(body)=>api.read(path,{method:"POST",body:JSON.stringify(body)},id);
   const probes=[()=>read({...base,localOnly:false}),()=>read({...base,command:"x".repeat(1601)}),()=>read({...base,history:[{},{},{}]}),()=>read({...base,householdId:"other"}),()=>read({...base,action:"confirm"}),()=>read({...base,provider:"external"}),()=>api.read("/rest/v1/categories?household_id=eq."+id.householdId+"&household_id=eq.other",{method:"GET"},id),()=>api.read("https://example.test/functions/v1/smart-assistant-v31",{method:"POST",body:JSON.stringify(base)},id),()=>api.confirm({action:"commit_atomic",householdId:"other",requestId:crypto.randomUUID()},id)];
   let n=0;for(const probe of probes)try{await probe()}catch{n++}return n;
  });assert.equal(rejectCount,9);console.log("NATIVE_TRANSPORT_REJECTIONS",rejectCount);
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
  const settleTheme=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  for(const width of [320,390,768,1440,1920])for(const theme of ["light","dark"]){
   await page.setViewportSize({width,height:900});
   await page.evaluate(theme=>document.documentElement.dataset.budgetTheme=theme,theme);
   await input.fill("J’ai dépensé 35 € chez Lidl");await send.click();await page.getByText("Lidl",{exact:true}).first().waitFor({timeout:15000});
   await page.locator(".pilot-expense-budget[aria-busy=true]").waitFor({state:"detached"});
   await settleTheme();
   const m=await page.locator("#nativeAssistant .sb-assistant-composer").evaluate(el=>{
    const rect=x=>x.getBoundingClientRect(),a=rect(el.querySelector("textarea")),b=rect(el.querySelector(".sb-assistant-actions")),s=rect(el.querySelector(".sb-assistant-symbol"));
    const root=document.querySelector("#nativeAssistant"),hero=document.querySelector(".hero-grid");
    const overflow=[...document.querySelectorAll("body *")].filter(x=>{const r=rect(x),style=getComputedStyle(x);return r.width>0&&(r.right>innerWidth+1||r.left< -1)&&style.display!=="none"}).map(x=>({tag:x.tagName,id:x.id,cls:String(x.className).slice(0,100),right:Math.round(rect(x).right),width:Math.round(rect(x).width),scroll:x.scrollWidth,visibility:getComputedStyle(x).visibility,position:getComputedStyle(x).position})).slice(0,20);
    return {width:document.documentElement.scrollWidth,placement:rect(root).bottom<=rect(hero).top+1,gap:Math.round(rect(hero).top-rect(root).bottom),responseVisible:rect(root.querySelector("#sbAssistantResult")).height>0,overflow,buttons:[...el.querySelectorAll("button")].every(x=>rect(x).width>=44&&rect(x).height>=44),aligned:Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<5&&s.right<=a.left+2&&a.right<=b.left+2};
   });
   if(process.env.NATIVE_VISUAL){await mkdir(process.env.NATIVE_VISUAL,{recursive:true});await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,width+"-"+theme+".png")})}
   const a11y=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");canvas.width=canvas.height=1;
    const c=canvas.getContext("2d",{willReadFrequently:true});
    function rgba(value){c.clearRect(0,0,1,1);c.fillStyle="#000";c.fillStyle=value;c.fillRect(0,0,1,1);return Array.from(c.getImageData(0,0,1,1).data)}
    function luminance(rgb){return rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
    function bg(el){for(let n=el;n;n=n.parentElement){const v=rgba(getComputedStyle(n).backgroundColor);if(v[3]===255)return v}return [255,255,255,255]}
    function ratio(el,pseudo){const a=luminance(rgba(getComputedStyle(el,pseudo||null).color)),b=luminance(bg(el));return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100}
    const root=document.getElementById("nativeAssistant"),field=root.querySelector("textarea"),button=root.querySelector("#send"),meta=root.querySelector(".pilot-op-meta"),money=root.querySelector(".pilot-op-money");
    return {title:ratio(document.querySelector(".brand h1")),prompt:ratio(root.querySelector("#pilotSubmittedText")),label:ratio(root.querySelector(".pilot-op-info>strong")),placeholder:ratio(field,"::placeholder"),meta:ratio(meta),amount:ratio(money),send:ratio(button),font:parseFloat(getComputedStyle(field).fontSize),motion:getComputedStyle(root.querySelector(".pilot-review")).animationName,targets:[...root.querySelectorAll(".pilot-review-actions button,.pilot-compact-action")].filter(x=>x.getBoundingClientRect().width>0).every(x=>x.getBoundingClientRect().height>=44)};
   });
   assert.ok(a11y.title>=4.5&&a11y.prompt>=4.5&&a11y.label>=4.5&&a11y.placeholder>=4.5&&a11y.meta>=4.5&&a11y.amount>=4.5&&a11y.send>=4.5&&a11y.font>=16&&a11y.motion==="none"&&a11y.targets,JSON.stringify({width,theme,a11y}));
   console.log("NATIVE_UNSLOP_ACCESSIBILITY",JSON.stringify({width,theme,a11y}));
   console.log("NATIVE_GEOMETRY",JSON.stringify({width,theme,m}));assert.ok(m.buttons&&m.aligned&&m.placement&&m.responseVisible&&m.gap<=32&&m.width<=width+1,JSON.stringify({width,theme,m}));
   await reset();
  }
  // Atomic fixture only, after the entire read-only UX 1C.3 regression suite.
  ctx.atomicReview=true;ctx.selectedMonth="2026-10";
  ctx.categories=[
   {...ctx.categories[0],version},
   {id:"salary",name:"Salaire",kind:"income",owner:"B",version},
   {id:"extra",name:"Revenus supplémentaires",kind:"income",owner:"B",version},
   {id:"subscriptions",name:"Abonnements",kind:"expense",owner:"B",version},
   {id:"savings",name:"Épargne",kind:"saving",owner:"B",version}
  ];
  await page.setViewportSize({width:1440,height:900});
  const confirm=()=>page.locator("#sbAssistantResult .pilot-review-actions .sb-assistant-send");
  const cases=[
   "J'ai dépensé 35 € chez Lidl",
   "J'ai reçu 100 € de salaire",
   "J'ai mis 20 euros de côté",
   "J'ai transféré 15 € de mon compte courant vers mon livret A",
   "Ajoute un abonnement de 10 € par mois",
   "Ajoute un salaire de 100 € par mois",
   "Ajoute 10 € au budget Courses",
   "Diminue le budget Courses de 5 €",
   "Mets le budget Courses à 0 €",
   "Crée une catégorie Lego avec un budget de 60 €",
   "Ajoute 10 € au budget Courses et crée une catégorie Gundam avec un budget de 90 €",
   "J'ai dépensé 35 € chez Lidl et j'ai dépensé 20 € chez Aldi",
   "Ajoute 10 € au budget Courses et j'ai dépensé 20 € chez Lidl"
  ];
  for(const command of cases){
   const parsed=core.quickCommand(command,ctx);assert.ok(parsed?.ok&&["draft","categoryDraft","mixedDraft"].includes(parsed.value.kind),"Fixture parser: "+command);
   const before=written.length,calls=atomicCalls.length;
   await submit(command);assert.equal(atomicCalls.length,calls,"no write before confirmation");
   await confirm().click();await page.waitForFunction(()=>!document.getElementById("send").disabled);
   assert.ok(written.length>before,"receipt for "+command);
   assert.equal(atomicCalls[calls].action,"prepare_atomic");assert.equal(atomicCalls[calls+1].action,"commit_atomic");
   assert.equal(atomicCalls[calls].requestId,atomicCalls[calls+1].requestId);
   console.log("NATIVE_ATOMIC_OK",command);
  }
  await submit("J'ai dépensé 35 € chez Lidl");
  const before=written.length,calls=atomicCalls.length;loseReceipt=true;
  await confirm().click();await page.getByText("Confirmation à vérifier.",{exact:true}).waitFor();
  assert.equal(written.length,before+1);
  await confirm().click();await page.waitForFunction(()=>!document.getElementById("send").disabled);
  assert.equal(written.length,before+1);
  assert.equal(atomicCalls[calls+2].action,"status_atomic");assert.equal(atomicCalls[calls].requestId,atomicCalls[calls+2].requestId);
  console.log("NATIVE_ATOMIC_RECOVERY_OK");
  // Manual edition is a draft operation; the accepted value must be in the actual prepare request.
  await submit("J'ai dépensé 35 € chez Lidl");
  const editBefore=written.length,editCalls=atomicCalls.length;
  await page.getByRole("button",{name:"Modifier",exact:true}).click();
  await page.getByLabel("Montant (€)",{exact:true}).fill("42,50");
  await snap("unslop-editor-desktop");
  assert.ok(await confirm().isDisabled());
  await page.getByRole("button",{name:"Appliquer",exact:true}).click();
  await page.locator(".pilot-operation-editor").waitFor({state:"detached"});
  assert.match(await page.locator("#sbAssistantResult").textContent(),/42[,.]50/);
  assert.equal(atomicCalls.length,editCalls);
  await confirm().click();await page.waitForFunction(()=>!document.getElementById("send").disabled);
  assert.equal(written.length,editBefore+1);assert.equal(written.at(-1).amountCents,4250);
  assert.equal(atomicCalls[editCalls].draft.operations[0].amountCents,4250);
  console.log("NATIVE_ATOMIC_EDIT_OK");
  await submit("Ajoute 10 € au budget Courses");
  const projection=await page.locator(".pilot-op-money").textContent();
  assert.match(projection,/200[,.]00/);assert.match(projection,/210[,.]00/);
  const cancelCalls=atomicCalls.length,cancelWrites=written.length;
  for(const [width,theme] of [[1440,"dark"],[390,"light"],[320,"dark"]]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.budgetTheme=t,theme);await settleTheme();
   const layout=await page.locator(".pilot-op-money").evaluate(el=>{
    const a=el.querySelector(".pilot-old-amount"),b=a.nextElementSibling,d=el.querySelector(".pilot-budget-delta"),r=x=>x.getBoundingClientRect();
    return {gap:r(b).left-r(a).right,separate:r(d).top>=Math.max(r(a).bottom,r(b).bottom)-1,strike:getComputedStyle(a).textDecorationLine.includes("line-through"),overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.ok(layout.gap>=3&&layout.separate&&layout.strike&&!layout.overflow,JSON.stringify({width,theme,layout}));
   console.log("NATIVE_ATOMIC_PROJECTION_LAYOUT",JSON.stringify({width,theme,layout}));
   if(process.env.NATIVE_VISUAL)await page.screenshot({path:path.join(process.env.NATIVE_VISUAL,"atomic-budget-"+width+"-"+theme+".png")});
  }
  await page.setViewportSize({width:1440,height:900});
  await reset();assert.equal(atomicCalls.length,cancelCalls);assert.equal(written.length,cancelWrites);
  console.log("NATIVE_ATOMIC_PROJECTION_CANCEL_OK");
  await submit("J'ai dépensé 35 € chez Lidl");
  const staleCalls=atomicCalls.length,staleWrites=written.length;
  ctx.categories=ctx.categories.map(c=>c.id==="groceries"?{...c,version:"2026-11-30T01:00:00Z"}:c);
  await confirm().click();await page.waitForFunction(()=>!document.getElementById("send").disabled);
  assert.equal(written.length,staleWrites);assert.equal(atomicCalls.length,staleCalls+1);assert.equal(atomicCalls.at(-1).action,"prepare_atomic");
  assert.match(await page.locator("#sbAssistantStatus").textContent(),/périmée|refusée/);
  console.log("NATIVE_ATOMIC_STALE_OK");
  // A verified receipt is not a second write when the budget refresh fails.
  await page.evaluate(()=>{fixtureSyncOutcome="offline"});
  await submit("J'ai dépensé 35 € chez Lidl");
  const syncCalls=atomicCalls.length,syncWrites=written.length;
  await confirm().click();await page.waitForFunction(()=>!document.getElementById("send").disabled);
  await page.getByText("Reçu vérifié · actualisation à la reconnexion.",{exact:true}).waitFor();
  assert.equal(await page.locator("#nativeReconcileStatus").getAttribute("data-state"),"offline");
  await snap("unslop-receipt-offline");
  const marker=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith("smart-budget:assistant-reconcile:")));
  assert.equal(marker.length,1);assert.ok(marker[0].includes(H2));assert.equal(written.length,syncWrites+1);
  assert.equal(atomicCalls.length,syncCalls+2);
  await page.evaluate(()=>sessionStorage.setItem("fixtureSyncOutcome","offline"));
  await page.reload(); // new runtime; starts in H, not the receipt household H2
  await page.waitForFunction(()=>document.getElementById("nativeReconcileStatus").hidden);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),marker[0]),"1");
  await page.evaluate(id=>{activeHouseholdId=id},H2);
  await page.getByText("Reçu vérifié · actualisation à la reconnexion.",{exact:true}).waitFor();
  await page.evaluate(()=>{fixtureSyncOutcome="synced";sessionStorage.removeItem("fixtureSyncOutcome");window.dispatchEvent(new Event("online"))});
  await page.getByText("Reçu vérifié · budget actualisé.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),marker[0]),null);
  assert.equal(await page.locator("#nativeReconcileStatus").getAttribute("data-state"),"synced");
  await snap("unslop-receipt-synced");
  assert.equal(atomicCalls.length,syncCalls+2);assert.equal(written.length,syncWrites+1);
  console.log("NATIVE_SYNC_RECEIPT_SCOPE_RETRY_OK");
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await browser.close()}
});
