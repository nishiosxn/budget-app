/* UX 1C.2: native mounting, deliberately read-only until the confirmation and sync lots. */
(()=>{
"use strict";
const root=document.querySelector("[data-assistant-native]");if(!root)return;
const form=root.querySelector("form"),input=root.querySelector("textarea"),status=document.getElementById("pilotLoginStatus");
const identity=()=>cloudSyncReady&&cloudClient&&cloudSession?.user?.id&&activeHouseholdId?{userId:cloudSession.user.id,householdId:activeHouseholdId,month:monthKey(state.selectedMonth)}:null;
const scope=i=>i?JSON.stringify([i.userId,i.householdId,i.month]):"";
const same=i=>!!i&&scope(i)===scope(identity());
// A request cannot cross an observed identity transition, even if the user switches back.
let scopeGeneration=0,lastScope=scope(identity());
function observeScope(){const next=scope(identity());if(next!==lastScope){lastScope=next;scopeGeneration++}return scopeGeneration}
async function current(){
 const generation=observeScope(),before=identity();if(!before)throw Error("Foyer indisponible.");
 const {data,error}=await cloudClient.auth.getSession(),auth=data?.session;
 if(error||generation!==observeScope()||!same(before)||auth?.user?.id!==before.userId||!auth.access_token)throw Error("Session modifiée.");
 return {...before,token:auth.access_token,generation};
}
function onChange(fn){
 let previous=scope(identity());
 const verify=()=>{observeScope();const next=scope(identity());if(next!==previous){previous=next;fn()}};
 setInterval(verify,200);window.addEventListener("storage",verify);window.addEventListener("pageshow",verify);
 cloudClient?.auth.onAuthStateChange(verify);
}
async function read(path,options,expected){
 const active=await current();if(expected&&(!same(expected)||expected.generation!==active.generation))throw Error("Session modifiée.");
 const url=new URL(path,SUPABASE_PROJECT_URL),method=options.method||"GET";
 let body;
 if(method==="POST"&&url.pathname==="/functions/v1/smart-assistant-v31"){
  body=JSON.parse(options.body);
  if(body.householdId!==active.householdId||!(body.action==="usage"&&Object.keys(body).length===2||!Object.hasOwn(body,"action")&&typeof body.command==="string"&&body.command.trim().length>0&&body.command.length<=1600&&body.localOnly===true&&Object.keys(body).every(k=>["householdId","command","context","localOnly","history"].includes(k))&&(!Object.hasOwn(body,"history")||Array.isArray(body.history)&&body.history.length<=2)))throw Error("Écriture ou traitement externe interdit.");
 }else if(method==="GET"&&/^\/rest\/v1\/(categories|budgets|transactions|recurrences|smart_assistant_household_rules)$/.test(url.pathname)&&url.searchParams.getAll("household_id").length===1&&url.searchParams.get("household_id")==="eq."+active.householdId){
  // Read only within the current household.
 }else throw Error("Transport non autorisé.");
 if(url.origin!==new URL(SUPABASE_PROJECT_URL).origin||!same(active))throw Error("Session modifiée.");
 const r=await fetch(url.href,{method,headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+active.token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000)});
 let value;try{value=await r.json()}catch{value={}}
 if(!same(active)||active.generation!==observeScope())throw Error("Session modifiée.");
 return {ok:r.ok,status:r.status,body:value};
}
// Native confirmation uses only the atomic protocol. The Edge verifies the private release gate and roster.
// A loopback opt-in remains separate; preview paths never gain hosted native write access.
const fixtureAtomic=globalThis.__SB_NATIVE_ATOMIC_FIXTURE__===true&&location.hostname==="127.0.0.1"&&new URL(SUPABASE_PROJECT_URL).origin===location.origin;
const hostedAtomic=location.origin==="https://nishiosxn.github.io"&&["/budget-app/","/budget-app/index.html"].includes(location.pathname)&&new URL(SUPABASE_PROJECT_URL).protocol==="https:"&&new URL(SUPABASE_PROJECT_URL).hostname==="bqbemjxwdctyovtlpxpm.supabase.co";
const atomicTransport=fixtureAtomic||hostedAtomic;
async function confirm(body,expected){
 if(!atomicTransport||!expected||!same(expected))throw Error("Confirmation native indisponible.");
 const active=await current();
 const validId=v=>typeof v==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
 if(!same(expected)||expected.generation!==active.generation||body.householdId!==active.householdId||!validId(body.requestId))throw Error("Confirmation hors foyer.");
 const keys=Object.keys(body).sort().join(",");
 if(body.action==="prepare_atomic"){
  if(keys!=="action,categoryVersions,command,draft,expectedPlans,householdId,requestId"||typeof body.command!=="string"||!body.command.trim()||body.command.length>1600||!body.draft||!Array.isArray(body.expectedPlans)||!Array.isArray(body.categoryVersions))throw Error("Préparation invalide.");
 }else if(!["commit_atomic","status_atomic"].includes(body.action)||keys!=="action,householdId,requestId")throw Error("Action non autorisée.");
 const r=await fetch(new URL("/functions/v1/smart-assistant-v31",SUPABASE_PROJECT_URL),{method:"POST",headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+active.token,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000)});
 let value;try{value=await r.json()}catch{value={}}
 if(!same(expected)||active.generation!==observeScope())throw Error("Session modifiée.");
 return {ok:r.ok,status:r.status,body:value};
}
// Only receipt IDs, never prompts or amounts, survive reload for the current household.
const reconcilePrefix=i=>"smart-budget:assistant-reconcile:"+i.userId+":"+i.householdId+":";
function reconcileIds(i){
 const prefix=reconcilePrefix(i);
 return Array.from({length:localStorage.length},(_,n)=>localStorage.key(n)).filter(k=>k?.startsWith(prefix));
}
let reconcileJob=null;
const syncNode=document.getElementById("nativeReconcileStatus");
function showReconcile(message,state="pending"){syncNode.hidden=!message;document.getElementById("nativeReconcileReceipt").hidden=!message;syncNode.dataset.state=message?state:"";syncNode.textContent=message}
function receiptVerified(receipt,expected){
 if(!same(expected))throw Error("Session modifiée.");
 localStorage.setItem(reconcilePrefix(expected)+receipt.requestId,"1");
}
function reconcile(expected=identity(),force=false){
 if(!expected||!same(expected))return Promise.resolve("inactive");
 let keys;try{keys=reconcileIds(expected)}catch{showReconcile("Reçu à vérifier : stockage indisponible.","error");return Promise.resolve("error")}
 if(!keys.length&&!force)return Promise.resolve("synced");
 if(reconcileJob?.scope===scope(expected)){if(force)reconcileJob.again=true;return reconcileJob.promise}
 const entry={scope:scope(expected),promise:null,again:false,finished:false};
 showReconcile("Reçu vérifié · actualisation du budget en attente.");
 entry.promise=Promise.resolve().then(async()=>{
  const outcome=typeof cloudReconcileRemote==="function"?await cloudReconcileRemote(true):"error";
  if(!same(expected))return "inactive";
  if(outcome==="synced"){
   for(const key of keys)localStorage.removeItem(key);
   const remaining=reconcileIds(expected).length;showReconcile(remaining?"Reçu vérifié · actualisation en attente.":"Reçu vérifié · budget actualisé.",remaining?"pending":"synced");entry.finished=true;
  }else if(outcome==="conflict")showReconcile("Reçu vérifié · résous le conflit de synchronisation avant l’actualisation.","conflict");
  else if(outcome==="offline")showReconcile("Reçu vérifié · actualisation à la reconnexion.","offline");
  else showReconcile("Reçu vérifié · actualisation du budget en attente.");
  return outcome;
 }).catch(()=>{if(same(expected))showReconcile("Reçu vérifié · actualisation à vérifier.","error");return "error"}).finally(()=>{if(reconcileJob===entry){reconcileJob=null;try{if(entry.finished&&same(expected)&&(entry.again||reconcileIds(expected).length))queueMicrotask(()=>void reconcile(expected,entry.again))}catch{if(same(expected))showReconcile("Reçu vérifié · actualisation à vérifier.","error")}}});
 reconcileJob=entry;return entry.promise;
}
onChange(()=>{reconcileJob=null;showReconcile("");const active=identity();if(active)void reconcile(active)});
window.addEventListener("online",()=>void reconcile());
window.addEventListener("focus",()=>void reconcile());
window.addEventListener("storage",e=>{const active=identity();if(active&&e.newValue&&e.key?.startsWith(reconcilePrefix(active)))void reconcile(active,true)});
window.addEventListener("smart-budget:reconcile",e=>{
 const active=identity();if(active&&e.detail?.scope===JSON.stringify([active.userId,active.householdId])&&e.detail.outcome==="synced"&&!reconcileJob)void reconcile(active);
});
globalThis.SmartBudgetNativeSession=Object.freeze({current,same,onChange,read,confirm,fixtureAtomic,atomicTransport,receiptVerified,reconcile,publicKey:SUPABASE_PUBLISHABLE_KEY,context:()=>({selectedMonth:identity()?.month})});
const scripts=["js/assistant-core.js","preview/assistant/live/category-rules.js","js/assistant-voice.js","preview/assistant/live/review-editor.js","preview/assistant/live/interaction.js","assistant/shared-rules.js","preview/assistant/live/confirmation.js","preview/assistant/live/live-ui.js"];
const loaded=new Set();let pending=null,queuedSubmit=false;
function load(path){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=path+"?v=31-release1";s.onload=()=>{loaded.add(path);resolve()};s.onerror=()=>{s.remove();reject(Error("Ressource indisponible"))};document.head.append(s)})}
function prepare(){
 if(pending)return pending;
 const job=(async()=>{try{for(const path of scripts)if(!loaded.has(path))await load(path);
  return await globalThis.SmartBudgetNativeController.ready();
 }catch{document.getElementById("pilotLogin").hidden=false;status.textContent="Chargement indisponible. Réessaie.";return false}})();
 pending=job;void job.finally(()=>{if(pending===job)pending=null});return job;
}
root.addEventListener("focusin",()=>{if(!globalThis.SmartBudgetNativeController?.isReady())void prepare()});
form.addEventListener("submit",e=>{
 if(globalThis.SmartBudgetNativeController?.isReady())return;
 e.preventDefault();e.stopImmediatePropagation();
 const before=scope(identity()),command=input.value;
 if(!command.trim()||queuedSubmit)return;
 queuedSubmit=true;const generation=observeScope();
 void prepare().then(ok=>{if(ok&&generation===observeScope()&&before&&before===scope(identity())&&input.value===command&&globalThis.SmartBudgetNativeController.isReady())form.requestSubmit()}).finally(()=>{queuedSubmit=false});
},true);
root.addEventListener("click",e=>{
 if(globalThis.SmartBudgetNativeController?.isReady())return;
 const suggestion=e.target.closest("[data-assistant-suggestion]"),mic=e.target.closest("#mic");
 if(!suggestion&&!mic)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(suggestion){if(!input.value.trim())input.value=suggestion.dataset.assistantSuggestion;input.focus();}
 void prepare().then(ok=>{if(ok&&mic)document.getElementById("sbAssistantStatus").textContent="Appuie sur le micro pour dicter."});
},true);
document.querySelectorAll("[data-focus-native-assistant]").forEach(button=>button.addEventListener("click",()=>{
 if(!document.getElementById("overview").classList.contains("active"))document.querySelector('.nav-row .tab[data-tab="overview"]')?.click();
 const menu=document.getElementById("mobileQuickAdd");if(menu?.classList.contains("open"))document.getElementById("mobileAddButton")?.click();
 const focus=()=>{if(document.getElementById("overview").classList.contains("active"))input.focus();else setTimeout(()=>input.focus(),180)};
 requestAnimationFrame(focus);void prepare();
}));
})();
