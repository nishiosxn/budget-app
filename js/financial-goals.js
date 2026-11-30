// UX7 planning: separate from state.transactions, budgets, and their synchronization.
(()=>{
 const host=document.getElementById("financialGoals");if(!host)return;
 const list=document.getElementById("financialGoalList"),form=document.getElementById("financialGoalForm"),status=document.getElementById("financialGoalStatus"),add=document.getElementById("financialGoalAdd"),cancel=document.getElementById("financialGoalCancel"),submit=document.getElementById("financialGoalSave"),refresh=document.getElementById("financialGoalRefresh");
 const backupStatus=document.getElementById("financialGoalBackupStatus"),backupExport=document.getElementById("financialGoalExport"),backupImport=document.getElementById("financialGoalImport"),backupFile=document.getElementById("financialGoalImportFile");
 const fields={name:document.getElementById("financialGoalName"),target:document.getElementById("financialGoalTarget"),saved:document.getElementById("financialGoalSaved"),due:document.getElementById("financialGoalDue")};
 let scope=null,goals=[],ready=false,loading=false,saving=false,editing=null,generation=0;
 function current(){return typeof cloudReconcileScope==="function"?cloudReconcileScope():null}
 function visible(){return document.getElementById("tracking")?.classList.contains("active")&&document.getElementById("trackingCalendar")?.open&&!document.hidden}
 function updateControls(){add.disabled=!ready||saving;submit.disabled=!ready||saving;cancel.disabled=saving;refresh.disabled=loading||saving;for(const control of list.querySelectorAll("button"))control.disabled=saving||!ready}
 function clearEditor(){editing=null;form.hidden=true;form.reset();updateControls()}
 function reset(next){scope=next;generation++;goals=[];ready=false;loading=false;saving=false;clearEditor();list.replaceChildren();backupStatus.textContent="";status.textContent=next?"Chargement des objectifs…":"Connecte-toi pour consulter les objectifs du foyer.";updateControls()}
 function money(cents){return euro(Number(cents)/100)}
 function monthCount(due,now){const end=due.slice(0,7).split("-").map(Number);return Math.max(1,(end[0]-now.getFullYear())*12+end[1]-now.getMonth())}
 function render(){
  list.replaceChildren();
  if(!goals.length&&ready){const p=document.createElement("p");p.className="empty";p.textContent="Aucun objectif personnalisé.";list.append(p)}
  const now=new Date(),today=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
  for(const g of goals){
   const el=document.createElement("article");el.className="financial-goal-row";el.dataset.goalId=g.id;
   const title=document.createElement("h4");title.textContent=g.name;
   const info=document.createElement("p");info.textContent=money(g.saved_cents)+" déclarés / "+money(g.target_cents)+" · échéance "+new Date(g.due_date+"T12:00:00").toLocaleDateString("fr-FR");
   const bar=document.createElement("progress");bar.max=100;bar.value=Math.min(100,Math.max(0,100*g.saved_cents/g.target_cents));bar.setAttribute("aria-label","Progression : "+g.name);
   const remaining=Math.max(0,g.target_cents-g.saved_cents),projection=document.createElement("p");projection.textContent=remaining===0?"Objectif atteint":g.due_date<today?"Échéance passée · reste "+money(remaining):"Reste "+money(remaining)+" · environ "+money(Math.ceil(remaining/monthCount(g.due_date,now)))+" / mois à mettre de côté";
   const actions=document.createElement("div");actions.className="financial-goal-actions";
   for(const [label,action] of [["Modifier",()=>openEditor(g)],["Archiver",()=>{if(confirm("Archiver cet objectif ? Aucun mouvement financier ne sera modifié."))void save(g,"archive")}]]){
    const button=document.createElement("button");button.type="button";button.className="btn btn-ghost";button.textContent=label;button.addEventListener("click",action);actions.append(button);
   }
   el.append(title,info,bar,projection,actions);list.append(el);
  }
  updateControls();
 }
 async function load({force=false}={}){
  const next=current();if(next!==scope)reset(next);
  if(!next||(!force&&!visible())||loading||saving)return;
  loading=true;const ticket=++generation;updateControls();
  try{
   const r=await cloudClient.from("financial_goals").select("id,name,target_cents,saved_cents,due_date,revision").eq("household_id",activeHouseholdId).is("archived_at",null).order("due_date").order("id");
   if(ticket!==generation||current()!==next)return;
   if(r.error)throw r.error;
   goals=r.data||[];ready=true;status.textContent="Objectifs synchronisés avec le foyer.";render();
  }catch{
   if(ticket!==generation||current()!==next)return;
   ready=false;goals=[];clearEditor();render();status.textContent="Objectifs indisponibles. Réessaie lorsque la connexion et la version du serveur sont prêtes.";
  }finally{if(ticket===generation){loading=false;updateControls()}}
 }
 function openEditor(goal){
  if(!ready||saving||scope!==current())return;
  editing=goal||{id:crypto.randomUUID(),revision:0};form.hidden=false;fields.name.value=goal?.name||"";fields.target.value=goal?String(goal.target_cents/100):"";fields.saved.value=goal?String(goal.saved_cents/100):"0";fields.due.value=goal?.due_date||"";fields.name.focus();
 }
 async function save(goal,action){
  const next=current();if(!next||next!==scope||!ready||saving)return;
  saving=true;const ticket=++generation;loading=false;updateControls();
  const household=activeHouseholdId;
  try{
   const args={p_household:household,p_id:goal.id,p_revision:goal.revision,p_action:action};
   if(action==="save")Object.assign(args,{p_name:fields.name.value.trim(),p_target:Math.round(Number(fields.target.value)*100),p_saved:Math.round(Number(fields.saved.value)*100),p_due:fields.due.value});
   const r=await cloudClient.rpc("edit_financial_goal",args);
   if(ticket!==generation||current()!==next)return;
   if(r.error)throw r.error;
   if(r.data?.status==="conflict"){clearEditor();ready=false;status.textContent="Objectif modifié sur un autre appareil. Actualise avant de modifier." ;return;}
   if(r.data?.status!=="ok")throw Error("Unconfirmed goal");
   clearEditor();status.textContent="Objectif enregistré. Aucun mouvement financier créé.";
  }catch{
   if(ticket===generation&&current()===next)status.textContent="Enregistrement non confirmé. Actualise avant de réessayer.";
   return;
  }finally{
   if(ticket===generation){saving=false;updateControls()}
  }
  await load({force:true});
 }
 let backupBusy=false;
 async function exportGoals(){
  const next=current(),household=typeof activeHouseholdId!=="undefined"?activeHouseholdId:null;if(!next||backupBusy)return;
  backupBusy=true;backupExport.disabled=backupImport.disabled=true;
  try{
   const r=await cloudClient.from("financial_goals").select("id,name,target_cents,saved_cents,due_date").eq("household_id",household).is("archived_at",null).order("id");
   if(current()!==next)return;
   if(r.error)throw r.error;
   const blob=new Blob([JSON.stringify({app:"Smart Budget",kind:"financial-goals",version:1,householdId:household,goals:r.data},null,2)],{type:"application/json"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="smart-budget-objectifs.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   backupStatus.textContent="Objectifs actifs exportés.";
  }catch{if(current()===next)backupStatus.textContent="Export indisponible. Aucun fichier incomplet créé."}
  finally{backupBusy=false;backupExport.disabled=backupImport.disabled=false}
 }
 async function importGoals(file){
  const next=current(),household=typeof activeHouseholdId!=="undefined"?activeHouseholdId:null;if(!file||!next||backupBusy)return;
  backupBusy=true;backupExport.disabled=backupImport.disabled=true;
  try{
   if(file.size>100000)throw Error("File size");
   const payload=JSON.parse(await file.text());
   if(payload.app!=="Smart Budget"||payload.kind!=="financial-goals"||payload.version!==1||payload.householdId!==household||!Array.isArray(payload.goals)||payload.goals.length>50)throw Error("Invalid backup");
   if(current()!==next||!confirm("Restaurer uniquement les objectifs manquants de ce foyer ? Les objectifs actuels et archivés ne seront pas remplacés."))return;
   const r=await cloudClient.rpc("restore_financial_goals",{p_household:household,p_goals:payload.goals});
   if(current()!==next)return;
   if(r.error)throw r.error;
   backupStatus.textContent=r.data.restored+" restauré(s) · "+r.data.skipped+" conservé(s) sans modification.";
   void load({force:true});
  }catch{if(current()===next)backupStatus.textContent="Restauration refusée ou non confirmée. Réessaie avec un fichier du même foyer."}
  finally{backupBusy=false;backupExport.disabled=backupImport.disabled=false;backupFile.value=""}
 }
 backupExport.addEventListener("click",()=>void exportGoals());
 backupImport.addEventListener("click",()=>backupFile.click());
 backupFile.addEventListener("change",()=>void importGoals(backupFile.files?.[0]));
 globalThis.SmartBudgetFinancialGoals={refreshScope(){const next=current();if(scope!==next)reset(next);if(visible())void load()}};
 form.addEventListener("submit",event=>{event.preventDefault();if(editing&&form.reportValidity())void save(editing,"save")});
 add.addEventListener("click",()=>openEditor(null));cancel.addEventListener("click",clearEditor);refresh.addEventListener("click",()=>void load({force:true}));
 document.getElementById("trackingCalendar").addEventListener("toggle",()=>void load());
 window.addEventListener("smart-budget:reconcile",()=>void load());
 window.addEventListener("focus",()=>void load());
 document.addEventListener("visibilitychange",()=>void load());
 setInterval(()=>{if(scope!==current())reset(current());if(visible())void load()},15000);
 updateControls();
})();
