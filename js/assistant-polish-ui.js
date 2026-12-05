/* Connect local proposals to the normal confirmation forms. */
(()=>{
 const form=document.getElementById("polishAssistantForm");
 if(!form)return;
 const input=document.getElementById("polishAssistantInput");
 const result=document.getElementById("polishAssistantResult");
 const mic=document.getElementById("polishMic");
 const voiceStatus=document.getElementById("polishVoiceStatus");
 let generation=0,voice=null;
 const assets=new Map();
 function loadScript(name){
  if(!assets.has(name)){
   const script=document.createElement("script");script.src="js/"+name+".js?v=polish-rc1";
   const load=new Promise((resolve,reject)=>{
    script.onload=resolve;
    script.onerror=()=>{assets.delete(name);script.remove();reject(Error("Script indisponible"));};
   });
   assets.set(name,load);document.head.append(script);
  }
  return assets.get(name);
 }
 function context(){
  const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const solo=householdIsSolo();
  const categories=[["expense",EXPENSE_CATEGORIES],["income",INCOME_CATEGORIES]].flatMap(([type,entries])=>entries.map(base=>{
   const c=categoryView(base,type,state.selectedMonth);
   return {id:c.id,name:c.name,kind:c.saving?"saving":type,owner:solo?"B":c.owner,
    createdFrom:categoryCreatedFrom(c.id,type),hiddenMonths:MONTHS.filter(label=>!isCategoryVisible(c.id,label,type)).map(monthKey),
    plannedCents:moneyToCents(c.budget)};
  }));
  return {today:date,selectedMonth:monthKey(state.selectedMonth),firstMonth:monthKey(MONTHS[0]),lastMonth:monthKey(MONTHS.at(-1)),solo,
   actor:solo?"B":activeMembership?.slot==="A"?"A":"B",members:{A:state.household.personA,B:state.household.personB},categories};
 }
 function message(value){
  const node=document.createElement("p");node.textContent=value;
  result.hidden=false;result.replaceChildren(node);
 }
 function focusMonth(month){
  const target=MONTHS.find(label=>monthKey(label)===month);
  if(!target)return false;
  if(target!==state.selectedMonth){
   monthSelect.value=target;
   monthSelect.dispatchEvent(new Event("change"));
   syncCustomSelect(monthSelect);
  }
  return true;
 }
 function prepare(draft,household){
  if(household!==activeHouseholdId)return message("Le foyer a changé. Relance la demande.");
  const current=context(),core=globalThis.SmartBudgetAssistantCore;
  if(draft.kind==="categoryDraft"){
   if(!core.validateCategoryDraft(draft,current).ok||current.categories.some(c=>core.normalizeCategory(c.name)===core.normalizeCategory(draft.name))||!focusMonth(draft.month)){
    return message("La catégorie ou le mois a changé. Relance la demande.");
   }
   openCategoryEditor(null,"Vie courante","planned","expense");
   categoryNameInput.value=draft.name;
   categoryBudgetInput.value=String((draft.budgetCents||0)/100);
   setCategoryEditOwner(draft.owner);
   return true;
  }
  const checked=core.validateReview(draft,current);
  if(!checked.ok)return message("Le contexte a changé. Relance la demande.");
  const op=checked.value.operations[0],month=op.date.slice(0,7);
  const cat=current.categories.find(c=>c.id===op.categoryId);
  if(op.kind==="plan"){
   if(!cat)return message("Précise la catégorie à modifier.");
   const type=cat.kind==="income"?"income":"expense",base=catById(cat.id,type);
   const amounts=core.resolvePlanAmount(op,moneyToCents(planForCategoryAtKey(base,month,type).budget));
   if(!amounts||!focusMonth(month))return message("Ce budget serait invalide pour le mois demandé.");
   openCategoryEditor(cat.id,null,"planned",type);
   categoryBudgetInput.value=String(amounts.afterCents/100);
   const scope=op.frequency==="monthly"?"forward":"month";
   categoryEditBackdrop.querySelector('[data-plan-scope="'+scope+'"]')?.click();
   return true;
  }
  const type=op.kind==="saving"?"expense":op.kind;
  if(transactionsForMonthKey(month).some(t=>t.type===type&&t.category===op.categoryId
    &&transactionOwner(t)===op.owner&&moneyToCents(t.amount)===op.amountCents&&t.date===op.date)){
   return message("Une opération identique existe déjà. Vérifie l’historique.");
  }
  if(!focusMonth(month))return message("Le mois demandé est indisponible.");
  openModal(op.kind);
  amountInput.value=String(op.amountCents/100);
  transactionLabelInput.value=op.label;
  transactionDateInput.value=op.date;
  if(cat){categorySelect.value=cat.id;syncCustomSelect(categorySelect);}
  setModalOwner(op.owner);
  setTransactionScope(op.frequency==="monthly"?"forward":"month");
  refreshAmountState();
  return true;
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  voice?.stop();
  const command=input.value.trim(),household=activeHouseholdId,ticket=++generation;
  if(!command)return;
  message("Analyse locale…");
  try{
   await Promise.all([loadScript("assistant-core"),loadScript("assistant-polish-engine")]);
   if(ticket!==generation||command!==input.value.trim()||household!==activeHouseholdId)return;
   if(!household)return message("Ouvre un foyer avant de préparer une opération.");
   const current=context(),core=globalThis.SmartBudgetAssistantCore;
   const draft=globalThis.SmartBudgetPolishAssistant.parse(command,current);
   if(draft.kind==="clarify")return message(draft.message);
   const op=draft.operations?.[0],cat=op&&current.categories.find(c=>c.id===op.categoryId);
   if(op?.kind==="plan"){
    const type=cat?.kind==="income"?"income":"expense",base=catById(op.categoryId,type);
    const amounts=base&&core.resolvePlanAmount(op,moneyToCents(planForCategoryAtKey(base,op.date.slice(0,7),type).budget));
    if(!amounts)return message("Précise la catégorie ou un budget valide.");
    message("Budget · "+cat.name+" · "+euro(amounts.beforeCents/100)+" → "+euro(amounts.afterCents/100)+" · "+op.date.slice(0,7));
   }else if(op){
    const type={expense:"Dépense",income:"Revenu",saving:"Épargne"}[op.kind];
    message([type,euro(op.amountCents/100),op.label,cat?.name||"Catégorie à choisir",op.date,ownerLabel(op.owner),op.frequency==="monthly"?"Chaque mois":""].filter(Boolean).join(" · "));
   }else message("Créer la catégorie « "+draft.name+" » · Budget "+euro((draft.budgetCents||0)/100)+" · "+draft.month);
   const review=document.createElement("button"),cancel=document.createElement("button");
   review.type=cancel.type="button";review.className="btn btn-income";cancel.className="btn btn-ghost";
   review.textContent="Vérifier et confirmer";cancel.textContent="Annuler";
   review.addEventListener("click",()=>{
    if(ticket!==generation||input.value.trim()!==command)return message("La demande a changé. Relance l’analyse.");
    review.disabled=true;
    if(prepare(draft,household)){generation++;result.hidden=true;input.value="";}
   });
   cancel.addEventListener("click",()=>{generation++;result.hidden=true;input.focus();});
   result.append(review,cancel);
  }catch{if(ticket===generation)message("Analyse locale indisponible. Les formulaires restent accessibles.");}
 });
 input.addEventListener("input",()=>{generation++;result.hidden=true;});
 if(window.origin==="null"||!(window.SpeechRecognition||window.webkitSpeechRecognition)){
  mic.disabled=true;mic.title="Utilise la saisie ou la dictée du clavier.";return;
 }
 mic.addEventListener("click",async()=>{
  mic.disabled=true;
  try{
   await loadScript("assistant-voice");
   voice=globalThis.SmartBudgetAssistantVoice.bind({
    input,button:mic,status:voiceStatus,
    authorize:()=>window.confirm("Autoriser la dictée ? Le service de reconnaissance du navigateur peut traiter l’audio."),
    onTextChange:()=>input.dispatchEvent(new Event("input"))
   });
   mic.disabled=false;mic.click();
  }catch{voiceStatus.textContent="Dictée indisponible. Tu peux saisir ta demande.";mic.disabled=false;}
 },{once:true});
})();
