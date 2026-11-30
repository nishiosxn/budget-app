/* Browser-only fixture. No SDK, real credentials or network. */
(function(root){
"use strict";
const prefix="smart-budget-demo-311f4ba:";
const raw=root.sessionStorage;
const keys=()=>Array.from({length:raw.length},(_,i)=>raw.key(i)).filter(k=>k?.startsWith(prefix));
const storage={get length(){return keys().length},key:i=>keys()[i]?.slice(prefix.length)??null,getItem:k=>raw.getItem(prefix+k),setItem:(k,v)=>raw.setItem(prefix+k,String(v)),removeItem:k=>raw.removeItem(prefix+k),clear:()=>keys().forEach(k=>raw.removeItem(k))};
root.demoStorage=storage;
const uid=()=>crypto.randomUUID(),clone=x=>structuredClone(x),stamp=()=>new Date().toISOString();
const H="d3100000-0000-4000-8000-000000000001",U="d3100000-0000-4000-8000-000000000002";
const month=()=>new Date().toISOString().slice(0,7)+"-01";
const previousMonth=()=>{const d=new Date();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,10)};
function seed(empty=false){
 const h={id:H,name:empty?"Nouveau foyer fictif":"Foyer Martin · démo",person_b_label:"Alex",person_a_label:"Camille",household_mode:"couple",updated_at:stamp()};
 const db={households:[h],household_members:[{id:uid(),household_id:H,user_id:U,role:"owner",slot:"B",display_name:"Alex"}],categories:[],budgets:[],transactions:[],recurrences:[],account_opening_balances:[],smart_assistant_household_rules:[],setup:{status:empty?"pending":"complete"},reviews:{},user:{id:U,email:"alex@example.test",user_metadata:{display_name:"Alex"}}};
 const defs=[["salary-b","Salaire Alex","income",1850,"B"],["salary-a","Salaire Camille","income",1450,"A"],["rent","Loyer / logement","expense",760],["electricity","Électricité / énergie","expense",85],["groceries","Courses","expense",380],["fuel","Transport / carburant","expense",130],["internet","Internet","expense",30],["restaurants","Restaurants / sorties","expense",150],["subscriptions","Abonnements","expense",55],["home-products","Maison / produits ménagers","expense",80],["leisure-b","Loisirs Alex","expense",110,"B"],["health","Santé / pharmacie","expense",50],["saving-b","Épargne Alex","expense",250,"B",true],["vacations","Vacances / week-ends","expense",120]];
 if(!empty)for(const [id,name,type,amount,owner,saving] of defs){
  const c={id:uid(),household_id:H,legacy_id:id,name,type,group_name:type==="income"?null:["rent","electricity","groceries","fuel","internet","saving-b"].includes(id)?"Obligatoires":id==="subscriptions"?"Abonnements":"Vie courante",owner_slot:owner||null,is_saving:!!saving,created_from:previousMonth(),excluded_months:[],is_custom:false,sort_order:db.categories.length,archived_at:null,updated_at:stamp()};db.categories.push(c);
  db.budgets.push({id:uid(),household_id:H,category_id:c.id,month:previousMonth(),planned_amount:amount,scope:"forward",owner_slot:owner||null,archived_at:null,updated_at:stamp()});
  if(["salary-b","salary-a","rent","electricity","groceries","fuel","restaurants","saving-b"].includes(id)){const value={groceries:152.42,fuel:48,restaurants:39.5}[id]??amount;db.transactions.push({id:uid(),household_id:H,legacy_id:uid(),category_id:c.id,amount:value,owner_slot:owner||null,transaction_date:month(),label:name,metadata:{type:type==="income"?"income":"expense"},archived_at:null,updated_at:stamp()})}
  if(id==="groceries")db.transactions.push({id:uid(),household_id:H,legacy_id:uid(),category_id:c.id,amount:210.5,owner_slot:null,transaction_date:previousMonth(),label:"Courses fictives — mois précédent",metadata:{type:"expense"},archived_at:null,updated_at:stamp()});
  if(id==="subscriptions")db.recurrences.push({id:uid(),household_id:H,legacy_id:uid(),category_id:c.id,amount:12.99,owner_slot:null,start_month:month(),start_day:5,end_month:null,excluded_months:[],overrides:{},label:"Streaming fictif",metadata:{type:"expense"},archived_at:null,updated_at:stamp()});
 }
 return db;
}
function read(){const s=storage.getItem("db");if(s)return JSON.parse(s);const d=seed();save(d);return d}
function save(d){storage.setItem("db",JSON.stringify(d))}
const tables=["households","household_members","categories","budgets","transactions","recurrences","account_opening_balances","smart_assistant_household_rules"];
const ok=data=>({data:clone(data),error:null}),err=message=>({data:null,error:{message}});
function query(table){
 let mode="select",values,filters=[],sort=[],limit=Infinity,single=false,conflict=[];
 const q={select(){return q},eq(k,v){filters.push(r=>String(r[k])===String(v));return q},in(k,v){filters.push(r=>v.includes(r[k]));return q},is(k,v){filters.push(r=>r[k]===v);return q},lte(k,v){filters.push(r=>String(r[k])<=String(v));return q},gte(k,v){filters.push(r=>String(r[k])>=String(v));return q},lt(k,v){filters.push(r=>String(r[k])<String(v));return q},order(k,o={}){sort.push([k,o.ascending!==false]);return q},limit(n){limit=n;return q},single(){single=true;return q},maybeSingle(){single=true;return q},insert(v){mode="insert";values=v;return q},update(v){mode="update";values=v;return q},delete(){mode="delete";return q},upsert(v,o={}){mode="upsert";values=v;conflict=(o.onConflict||"id").split(",");return q},then(resolve,reject){return Promise.resolve().then(run).then(resolve,reject)}};
 function run(){if(!tables.includes(table))return err("Table non simulée");const d=read(),rows=d[table],match=r=>filters.every(f=>f(r));let result=rows.filter(match);
  if(mode==="insert"||mode==="upsert"){result=[];for(const value of Array.isArray(values)?values:[values]){let row=mode==="upsert"?rows.find(r=>conflict.every(k=>r[k]===value[k])):null;if(row)Object.assign(row,value,{updated_at:stamp()});else{row={id:uid(),archived_at:null,...value,updated_at:stamp()};rows.push(row)}result.push(row)}}
  if(mode==="update")for(const row of result)Object.assign(row,values,{updated_at:stamp()});
  if(mode==="delete")d[table]=rows.filter(r=>!match(r));
  if(mode!=="select")save(d);
  for(const [k,asc] of sort.reverse())result.sort((a,b)=>String(a[k]).localeCompare(String(b[k]),undefined,{numeric:true})*(asc?1:-1));
  result=result.slice(0,limit);return ok(single?result[0]??null:result)
 }return q
}
const session=()=>({access_token:"fictional-session-no-network",user:read().user});
const auth={getSession:async()=>ok({session:session()}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),updateUser:async({data})=>{const d=read();Object.assign(d.user.user_metadata,data);save(d);return ok({user:d.user})},signInWithPassword:async()=>err("Compte fictif uniquement"),signOut:async()=>err("Simulation uniquement"),signUp:async()=>err("Simulation uniquement"),resetPasswordForEmail:async()=>err("Aucun email envoyé"),signInWithOtp:async()=>err("Aucun email envoyé")};
function addCategory(d,c,created=month()){const row={id:uid(),household_id:H,legacy_id:c.id||uid(),name:c.name,type:c.type||"expense",group_name:c.section||"Vie courante",owner_slot:c.owner==="common"?null:c.owner||null,is_saving:!!c.saving,is_custom:!!c.custom,created_from:created,sort_order:d.categories.length,excluded_months:[],archived_at:null,updated_at:stamp()};d.categories.push(row);d.budgets.push({id:uid(),household_id:H,category_id:row.id,month:created,planned_amount:(c.amountCents||0)/100,scope:"forward",owner_slot:row.owner_slot,archived_at:null,updated_at:stamp()});return row}
async function rpc(name,p){const d=read();if(name==="budget_builder_setup"){const a=p.p_action,s=d.setup;if(a==="status")return ok(s);if(a==="checkpoint"&&s.status==="pending"){d.setup={status:"pending",checkpointId:p.p_request,checkpoint:p.p_draft};save(d);return ok({status:"checkpoint",checkpointId:p.p_request})}if(a==="stage"&&s.status==="pending"){d.setup={status:"staged",requestId:p.p_request,draft:p.p_draft};save(d);return ok({status:"staged",requestId:p.p_request})}if(a==="commit"&&s.status==="staged"&&s.requestId===p.p_request){const v=s.draft;Object.assign(d.households[0],{name:v.name,person_b_label:v.personB,person_a_label:v.personA,household_mode:v.mode,updated_at:stamp()});for(const c of v.categories)addCategory(d,c,v.month);d.setup={status:"complete",requestId:p.p_request};save(d);return ok(d.setup)}if(s.status==="complete")return ok(s);if(s.status==="staged")return ok(s);return err("Action Builder non simulée")}
 if(name==="edit_smart_assistant_rule"){let row=d.smart_assistant_household_rules[0];if(!row){row={household_id:H,revision:0,rules:{}};d.smart_assistant_household_rules.push(row)}if(row.revision!==p.p_revision)return ok({...row,status:"conflict"});if(p.p_operation==="clear")row.rules={};else if(p.p_operation==="delete"||p.p_operation==="remove")delete row.rules[p.p_term];else if(p.p_operation==="set"||p.p_operation==="upsert")row.rules[p.p_term]=p.p_target;else return err("Règle non simulée");row.revision++;save(d);return ok({...row,status:"ok"})}
 return err("Action non disponible dans la démonstration")}
const client={auth,from:query,rpc,channel(){const c={on(){return c},subscribe(fn){fn("SUBSCRIBED");return c}};return c},removeChannel(){},functions:{invoke:async()=>err("Administration non simulée")}};
function context(d,selected){const h=d.households[0],solo=h.household_mode==="solo",today=stamp().slice(0,10);return {movementCommit:true,atomicReview:true,today,firstMonth:d.categories.map(c=>c.created_from.slice(0,7)).sort()[0]||today.slice(0,7),lastMonth:String(Number(today.slice(0,4))+2)+"-12",selectedMonth:selected||today.slice(0,7),solo,actor:"B",members:{B:h.person_b_label,A:solo?null:h.person_a_label},categories:d.categories.filter(c=>!c.archived_at).map(c=>({id:c.legacy_id,name:c.name,kind:c.type==="income"?"income":c.is_saving?"saving":"expense",owner:solo?"B":c.owner_slot||"common",createdFrom:c.created_from.slice(0,7),hiddenMonths:c.excluded_months||[],version:c.updated_at}))}}
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
function apply(d,op){const core=root.SmartBudgetAssistantCore;const c=d.categories.find(c=>c.legacy_id===op.categoryId&&!c.archived_at);if(!c)throw Error("Catégorie absente");if(op.kind==="plan"){const m=op.date.slice(0,7)+"-01",rows=d.budgets.filter(b=>b.category_id===c.id&&!b.archived_at);const base=core.readBudgetBaseline(rows,m.slice(0,7));const result=core.resolvePlanAmount(op,base?.beforeCents||0);if(!result)throw Error("Budget invalide");let b=rows.find(b=>b.month===m);if(!b){b={id:uid(),household_id:H,category_id:c.id,month:m,archived_at:null};d.budgets.push(b)}Object.assign(b,{planned_amount:result.afterCents/100,scope:op.frequency==="monthly"?"forward":"month",owner_slot:c.owner_slot,updated_at:stamp()});return}
 if(!["expense","income","saving"].includes(op.kind))throw Error("Mouvement non simulé");const row={id:uid(),household_id:H,legacy_id:uid(),category_id:c.id,amount:op.amountCents/100,owner_slot:op.owner==="common"?null:op.owner,label:op.label||c.name,metadata:{type:op.kind==="income"?"income":"expense"},archived_at:null,updated_at:stamp()};if(op.frequency==="monthly")d.recurrences.push({...row,start_month:op.date.slice(0,7)+"-01",start_day:Number(op.date.slice(8,10))||1,excluded_months:[],overrides:{}});else d.transactions.push({...row,transaction_date:op.date})}
async function assistant(body){const d=read(),core=root.SmartBudgetAssistantCore;if(body.householdId!==H)return response({error:"household_not_authorized"},403);const ctx=context(d,body.context?.selectedMonth),metering={source:"local-rules",reservedNeurons:0,tokens:{input:0,output:0,total:0}};
 if(body.action==="usage")return response({quota:{utcDay:stamp().slice(0,10),units:0,requests:0,limit:8000,requestLimit:100}});
 if(body.action?.endsWith("_atomic")){const id=body.requestId;let review=d.reviews[id];if(body.action==="prepare_atomic"&&!review){const v=body.draft;const check=v?.kind==="categoryDraft"?core.validateCategoryDraft(v,ctx):v?.kind==="mixedDraft"?core.validateMixedDraft(v,ctx):core.validateReview(v,ctx);if(!check.ok)return response({error:"confirm_not_supported"},422);review=d.reviews[id]={draft:check.value};save(d)}if(!review)return response({confirmation:"missing",requestId:id});if(body.action==="commit_atomic"&&!review.receipt){const v=review.draft,creations=v.kind==="categoryDraft"?[v]:v.categories||[],ops=v.operations||[];try{for(const op of ops)apply(d,op);for(const cat of creations){const c=addCategory(d,{name:cat.name,owner:cat.owner,custom:true,amountCents:cat.budgetCents},cat.month.slice(0,7)+"-01");if(cat.expenseCents)apply(d,{kind:"expense",categoryId:c.legacy_id,owner:cat.owner,amountCents:cat.expenseCents,date:cat.date,frequency:"once"})}review.receipt={kind:"batch",requestId:id,count:ops.length+creations.length,categoriesCreated:creations.length};save(d)}catch{return response({error:"confirm_not_supported"},422)}}return response(review.receipt?{confirmation:"complete",commit:review.receipt}:{confirmation:"prepared",requestId:id})}
 if(body.action)return response({error:"confirm_not_supported"},422);
 const result=core.quickCommand(body.command,ctx);if(!result?.ok)return response({error:"local_only",metering},422);const v=result.value,planPreviews=(v.operations||[]).flatMap((op,index)=>{if(op.kind!=="plan")return [];const c=d.categories.find(c=>c.legacy_id===op.categoryId);const base=core.readBudgetBaseline(d.budgets.filter(b=>b.category_id===c?.id&&!b.archived_at),op.date.slice(0,7));const calc=core.resolvePlanAmount(op,base?.beforeCents||0);return calc?[{index,...calc,budgetVersion:base?.budgetVersion??null}]:[]});let categoryReport=null;if(v.kind==="query"&&v.categoryId){const c=d.categories.find(c=>c.legacy_id===v.categoryId);const totals=core.categoryReport({month:v.month,categoryId:v.categoryId,categoryUuid:c?.id,budgets:d.budgets,transactions:d.transactions,recurrences:d.recurrences});if(totals)categoryReport={name:c.name,month:v.month,...totals}}return response({context:ctx,result:v,metering,planPreviews,categoryReport,categorySuggestions:result.suggestions||[],missingCategory:result.missingCategory})}
async function demoFetch(url,options={}){const u=new URL(url,"https://demo.invalid");if(u.origin!=="https://demo.invalid")return response({error:"network_blocked"},403);const body=options.body?JSON.parse(options.body):{};if(u.pathname==="/functions/v1/smart-assistant-v31")return assistant(body);const p=u.pathname.split("/");if(p[1]==="rest"&&p[2]==="v1"){if(p[3]==="rpc"){const r=await rpc(p[4],body);return r.error?response({error:r.error.message},422):response(r.data)}const q=query(p[3]);for(const [k,v] of u.searchParams){if(k==="limit")q.limit(Number(v));else if(k==="order"){const [col,dir]=v.split(".");q.order(col,{ascending:dir!=="desc"})}else if(k!=="select"){const pos=v.indexOf("."),op=v.slice(0,pos),value=v.slice(pos+1);if(["eq","lte","lt","gte"].includes(op))q[op](k,value);if(op==="is"&&value==="null")q.is(k,null)}}const r=await q;return r.error?response({error:r.error.message},422):response(r.data)}return response({error:"not_simulated"},422)}
root.SmartBudgetDemo=Object.freeze({client,fetch:demoFetch,reset(empty){storage.clear();save(seed(empty));location.reload()}});
// The real frontend may re-enable account controls after simulated authentication.
// Enforce the fictional-only boundary at the element and event levels.
const unavailable="#cloudCreateInviteBtn,#cloudSignOutBtn,#migrateLocalBtn,#importBtn,#importFile,#onboardingImportBtn,#onboardingImportFile";
function lockUnavailable(){for(const el of document.querySelectorAll(unavailable)){if(!el.disabled)el.disabled=true;el.title="Non disponible en simulation locale"}}
new MutationObserver(lockUnavailable).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["disabled"]});
for(const event of ["click","change","input"])document.addEventListener(event,e=>{if(e.target instanceof Element&&e.target.closest(unavailable)){e.preventDefault();e.stopImmediatePropagation();if(e.target instanceof HTMLInputElement&&e.target.type==="file")e.target.value="";lockUnavailable()}},true);
root.addEventListener("DOMContentLoaded",lockUnavailable);
root.addEventListener("DOMContentLoaded",()=>{const bar=document.createElement("aside");bar.id="sb-demo-banner";bar.setAttribute("role","note");bar.innerHTML='<strong>Démo V3.1 · données fictives</strong> <span>Simulation locale, aucune connexion réelle.</span> <button type="button" data-demo-reset="filled">Budget exemple</button> <button type="button" data-demo-reset="empty">Nouveau Builder</button>';document.body.prepend(bar);bar.addEventListener("click",e=>{const mode=e.target.closest("[data-demo-reset]")?.dataset.demoReset;if(mode&&confirm("Réinitialiser uniquement les données fictives de cette démonstration ?")){storage.clear();save(seed(mode==="empty"));location.href=document.querySelector("a.brand")?.getAttribute("href")||location.pathname}});document.addEventListener("click",e=>{const a=e.target.closest("a[href]");if(a&&/^https?:/i.test(a.getAttribute("href"))){e.preventDefault();return}},true);for(const id of ["cloudCreateInviteBtn","cloudSignOutBtn","migrateLocalBtn","importBtn","importFile","onboardingImportBtn","onboardingImportFile","allowGemma","pilotLogout","cloudForgotPasswordBtn","cloudSendMagicLinkBtn","sbAssistantMic","mic"]){const el=document.getElementById(id);if(el){el.disabled=true;el.title="Non disponible en simulation locale";if(id==="allowGemma"){el.checked=false;const label=el.closest("label");if(label)label.append(" · désactivé dans la démo");}}}const admin=document.querySelector(".cloud-admin-link");if(admin){admin.removeAttribute("href");admin.setAttribute("aria-disabled","true");admin.textContent="Administration indisponible"}const note=document.querySelector("#settingsBackdrop .settings-copy");if(note)note.textContent="Les données de démonstration sont fictives et restent dans cet onglet. Aucun compte réel, aucune invitation ni synchronisation externe.";const migration=document.querySelector("#settingsBackdrop .settings-copy-note");if(migration)migration.textContent="L’import et la migration de données réelles sont désactivés dans cette démonstration.";const version=document.querySelector("#settingsBackdrop .settings-version");if(version)version.textContent="V3.1 · démonstration locale fictive";});

/* UX 1B — polish the isolated demo without opting into external AI. */
root.addEventListener("DOMContentLoaded",()=>{
 const overview=document.querySelector("#overview .assistant-local"),pilot=document.getElementById("pilotAssistant");
 const panel=overview?.querySelector(".sb-assistant")||pilot;
 if(!panel)return;
 const composer=panel.querySelector(".sb-assistant-composer"),input=panel.querySelector("#sbAssistantInput"),form=panel.querySelector("#sbAssistantForm"),hero=panel.querySelector(".sb-assistant-hero");
 if(!composer||!input||!form||!hero)return;
 const symbol=hero.querySelector(".sb-assistant-symbol")||document.createElement("span");
 symbol.className="sb-assistant-symbol demo-assistant-symbol";symbol.setAttribute("aria-hidden","true");
 if(!symbol.firstChild)symbol.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2z"/></svg>';
 composer.prepend(symbol);hero.classList.add("demo-assistant-title");hero.querySelector("p")?.remove();
 input.rows=1;
 const narrow=matchMedia("(max-width: 32rem)");
 const placeholder=()=>{input.placeholder=narrow.matches?"Smart Assistant…":"Smart Assistant · Que souhaites-tu faire aujourd’hui ?"};
 placeholder();narrow.addEventListener("change",placeholder);
 const draftKey="assistant-entry-draft";
 if(overview){
  const wrapper=document.createElement("div");wrapper.className=overview.className;
  const compact=document.createElement("section");compact.className="sb-assistant demo-compact-assistant";compact.setAttribute("aria-labelledby","sbAssistantTitle");
  while(panel.firstChild)compact.append(panel.firstChild);
  overview.replaceWith(wrapper);wrapper.append(compact);
  const suggestions=compact.querySelector(".sb-assistant-suggestions");if(suggestions)form.after(suggestions);
  const consent=compact.querySelector("#sbAssistantConsent");if(consent){consent.checked=false;consent.disabled=true;consent.closest("label").hidden=true;}
  const status=compact.querySelector("#sbAssistantStatus");
  const clearLegacy=()=>{if(status&&(/laboratoire/i.test(status.textContent)||/aucune écriture financière par l’IA/i.test(status.textContent)))status.textContent=""};
  clearLegacy();if(status)new MutationObserver(clearLegacy).observe(status,{childList:true,subtree:true,characterData:true});
  // The retired details-based loader used inert until its toggle loaded the laboratory.
  // This independent entry form only navigates to the already isolated full assistant.
  form.inert=false;
  const fit=()=>{input.style.height="auto";input.style.height=Math.min(112,Math.max(44,input.scrollHeight))+"px"};
  input.addEventListener("input",fit);
  for(const button of compact.querySelectorAll("[data-assistant-suggestion]")){
   button.inert=false;
   button.addEventListener("click",()=>{input.value=button.dataset.assistantSuggestion;fit();input.focus()});
  }
  input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit()}});

  form.addEventListener("submit",e=>{
   e.preventDefault();e.stopImmediatePropagation();const command=input.value.trim();if(!command)return;
   try{storage.setItem(draftKey,JSON.stringify({command,at:Date.now()}));const link=document.querySelector("[data-open-assistant]");location.assign(link?.href||new URL("assistant/",location.href));}
   catch{storage.removeItem(draftKey);if(status)status.textContent="Impossible d’ouvrir Smart Assistant. Réessaie."}
  },true);
 }else{
  const consent=panel.querySelector("#allowGemma");if(consent){consent.checked=false;consent.disabled=true;consent.closest("label").hidden=true;}
  let draft=null;try{draft=JSON.parse(storage.getItem(draftKey)||"null")}catch{}finally{storage.removeItem(draftKey)}
  if(!draft||typeof draft.command!=="string"||!draft.command.trim()||draft.command.length>1600||!Number.isFinite(draft.at)||Date.now()-draft.at>60000)return;
  const send=panel.querySelector("#send");
  const deliver=()=>{
   if(panel.hidden||send?.disabled)return;
   observer.disconnect();
   if(input.value.trim())return;
   input.value=draft.command;input.dispatchEvent(new Event("input",{bubbles:true}));
   if(panel.dataset.state==="initial")form.requestSubmit();
  };
  const observer=new MutationObserver(deliver);observer.observe(panel,{attributes:true,attributeFilter:["hidden","data-state"]});if(send)observer.observe(send,{attributes:true,attributeFilter:["disabled"]});deliver();
 }
});

})(globalThis);
