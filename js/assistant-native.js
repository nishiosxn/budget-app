/* UX 1C.2: native mounting, deliberately read-only until the confirmation and sync lots. */
(()=>{
"use strict";
const root=document.querySelector("[data-assistant-native]");if(!root)return;
const form=root.querySelector("form"),input=root.querySelector("textarea"),status=document.getElementById("pilotLoginStatus");
const identity=()=>cloudSyncReady&&cloudClient&&cloudSession?.user?.id&&activeHouseholdId?{userId:cloudSession.user.id,householdId:activeHouseholdId,month:monthKey(state.selectedMonth)}:null;
const scope=i=>i?JSON.stringify([i.userId,i.householdId,i.month]):"";
const same=i=>!!i&&scope(i)===scope(identity());
async function current(){
 const before=identity();if(!before)throw Error("Foyer indisponible.");
 const {data,error}=await cloudClient.auth.getSession(),auth=data?.session;
 if(error||!same(before)||auth?.user?.id!==before.userId||!auth.access_token)throw Error("Session modifiée.");
 return {...before,token:auth.access_token};
}
function onChange(fn){
 let previous=scope(identity());
 const verify=()=>{const next=scope(identity());if(next!==previous){previous=next;fn()}};
 setInterval(verify,200);window.addEventListener("storage",verify);window.addEventListener("pageshow",verify);
 cloudClient?.auth.onAuthStateChange(verify);
}
async function read(path,options,expected){
 const active=await current();if(expected&&!same(expected))throw Error("Session modifiée.");
 const url=new URL(path,SUPABASE_PROJECT_URL),method=options.method||"GET";
 let body;
 if(method==="POST"&&url.pathname==="/functions/v1/smart-assistant-v31"){
  body=JSON.parse(options.body);
  if(body.householdId!==active.householdId||!(body.action==="usage"&&Object.keys(body).length===2||!Object.hasOwn(body,"action")&&typeof body.command==="string"&&body.localOnly===true))throw Error("Écriture ou traitement externe interdit.");
 }else if(method==="GET"&&/^\/rest\/v1\/(categories|budgets|transactions|recurrences|smart_assistant_household_rules)$/.test(url.pathname)&&url.searchParams.get("household_id")==="eq."+active.householdId){
  // Read only within the current household.
 }else throw Error("Transport non autorisé.");
 if(url.origin!==new URL(SUPABASE_PROJECT_URL).origin||!same(active))throw Error("Session modifiée.");
 const r=await fetch(url.href,{method,headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+active.token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000)});
 let value;try{value=await r.json()}catch{value={}}
 if(!same(active))throw Error("Session modifiée.");
 return {ok:r.ok,status:r.status,body:value};
}
globalThis.SmartBudgetNativeSession=Object.freeze({current,same,onChange,read,publicKey:SUPABASE_PUBLISHABLE_KEY,context:()=>({selectedMonth:identity()?.month})});
const scripts=["js/assistant-core.js","preview/assistant/live/category-rules.js","js/assistant-voice.js","preview/assistant/live/review-editor.js","preview/assistant/live/interaction.js","assistant/shared-rules.js","preview/assistant/live/confirmation.js","preview/assistant/live/live-ui.js"];
const loaded=new Set();let pending=null;
function load(path){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=path+"?v=1c3";s.onload=()=>{loaded.add(path);resolve()};s.onerror=()=>{s.remove();reject(Error("Ressource indisponible"))};document.head.append(s)})}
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
 if(!command.trim())return;
 void prepare().then(ok=>{if(ok&&before&&before===scope(identity())&&input.value===command&&globalThis.SmartBudgetNativeController.isReady())form.requestSubmit()});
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
