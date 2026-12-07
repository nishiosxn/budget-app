/* Connect local proposals to the normal confirmation forms. */
(()=>{
 const form=document.getElementById("polishAssistantForm");
 if(!form)return;
 const input=document.getElementById("polishAssistantInput");
 const result=document.getElementById("polishAssistantResult");
 const mic=document.getElementById("polishMic");
 const voiceStatus=document.getElementById("polishVoiceStatus");
 let generation=0,voice=null,provider=null,gate=null;
 const gemma=document.getElementById("polishGemmaEnabled");
 const enabled=document.getElementById("polishAssistantEnabled");
 const session=()=>({...cloudContext(),ready:cloudSyncReady&&!cloudSyncConflict,digest:cloudSyncDigest(),month:monthKey(state.selectedMonth)});
 const invalidate=()=>{generation++;provider?.cancel();result.hidden=true;result.replaceChildren()};
 function current(snapshot){return globalThis.SmartBudgetAssistantSafety?.sessionOK(snapshot,session())===true}
 function safety(){return globalThis.SmartBudgetAssistantSafety}
 function ensureGate(){return gate??=safety().createGate({read:session,makeId:()=>globalThis.crypto?.randomUUID?.()||uid()})}
 function rejectEditor(kind){gate?.clear();if(kind==="transaction")closeModal();else closeCategoryEditor();message("Le foyer ou les données ont changé. Relance la demande.");}
 globalThis.SmartBudgetAssistantEditor=Object.freeze({
  clear(kind){if(gate?.has(kind))gate.clear()},
  reset(){
   invalidate();
   if(gate?.has("transaction"))closeModal();
   if(gate?.has("category"))closeCategoryEditor();
   gate?.clear();voice?.stop({discard:true});input.value="";if(gemma)gemma.checked=false;voiceStatus.textContent="";
  },
  authorize(kind,values){
   if(!gate?.has(kind))return true;
   if(!gate.check(kind)){rejectEditor(kind);return false}
   const core=globalThis.SmartBudgetAssistantCore,ctx=context();
   if(kind==="transaction"){
    const op=values,checked=core.validateResult({kind:"draft",operations:[op]},ctx);
    if(!checked.ok){message("Vérifie les champs du formulaire avant d’enregistrer.");return false}
    const type=op.kind==="saving"?"expense":op.kind;
    if(transactionsForMonthKey(op.date.slice(0,7)).some(t=>t.type===type&&t.category===op.categoryId&&transactionOwner(t)===op.owner&&moneyToCents(t.amount)===op.amountCents&&t.date===op.date)){
     message("Une opération identique existe déjà. Vérifie l’historique.");return false;
    }
   }else{
    if(!Number.isSafeInteger(values.amountCents)||values.amountCents<0||values.amountCents>100000000||!["A","B","common"].includes(values.owner)||ctx.solo&&values.owner!=="B"||!values.name.trim()||values.name.length>100||/[\u0000-\u001f\u007f]/.test(values.name)){
     message("Vérifie le nom, l’attribution et le budget.");return false;
    }
    const selected=ctx.categories.find(c=>c.id===values.id);
    if(values.mode==="planned"&&(!selected||!core.availableCategories({kind:"plan",date:ctx.selectedMonth+"-01"},ctx).some(c=>c.id===selected.id))){
     message("La catégorie n’est plus disponible.");return false;
    }
    if(ctx.categories.some(c=>c.id!==values.id&&core.normalizeCategory(c.name)===core.normalizeCategory(values.name))){
     message("Cette catégorie existe déjà.");return false;
    }
   }
   return true
  },
  consume(kind){if(!gate?.has(kind))return null;const id=gate.consume(kind);if(!id)rejectEditor(kind);return id||false}
 });
 gemma?.addEventListener("change",()=>{invalidate();if(gemma.checked&&!window.confirm("Activer la suggestion Gemma locale ? Le modèle doit être installé sur cet appareil. Aucun texte n’est envoyé à un service IA."))gemma.checked=false});
 enabled?.addEventListener("change",()=>{if(!enabled.checked){invalidate();voice?.stop();}});
 const assets=new Map();
 function loadScript(name){
  if(!assets.has(name)){
   const script=document.createElement("script");script.src="js/"+name+".js?v=v31-t4-1";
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
 function prepare(draft,snapshot){
  if(gate?.has("transaction")||gate?.has("category"))return message("Ferme ou valide d’abord le formulaire en cours.");
  if(!current(snapshot))return message("Le foyer ou les données ont changé. Relance la demande.");
  const currentContext=context(),core=globalThis.SmartBudgetAssistantCore;
  const validated=safety().safeDraft(draft,currentContext,core);
  if(!validated)return message("La proposition n’est plus valide.");
  draft=validated;
  if(draft.kind==="categoryDraft"){
   if(!core.validateCategoryDraft(draft,currentContext).ok||currentContext.categories.some(c=>core.normalizeCategory(c.name)===core.normalizeCategory(draft.name))||!focusMonth(draft.month)){
    return message("La catégorie ou le mois a changé. Relance la demande.");
   }
   openCategoryEditor(null,"Vie courante","planned","expense");
   categoryNameInput.value=draft.name;
   categoryBudgetInput.value=String((draft.budgetCents||0)/100);
   setCategoryEditOwner(draft.owner);
   return !!ensureGate().issue("category");
  }
  const checked=core.validateReview(draft,currentContext);
  if(!checked.ok)return message("Le contexte a changé. Relance la demande.");
  const op=checked.value.operations[0],month=op.date.slice(0,7);
  const cat=currentContext.categories.find(c=>c.id===op.categoryId);
  if(op.kind==="plan"){
   if(!cat)return message("Précise la catégorie à modifier.");
   const type=cat.kind==="income"?"income":"expense",base=catById(cat.id,type);
   const amounts=core.resolvePlanAmount(op,moneyToCents(planForCategoryAtKey(base,month,type).budget));
   if(!amounts||!focusMonth(month))return message("Ce budget serait invalide pour le mois demandé.");
   openCategoryEditor(cat.id,null,"planned",type);
   categoryBudgetInput.value=String(amounts.afterCents/100);
   const scope=op.frequency==="monthly"?"forward":"month";
   categoryEditBackdrop.querySelector('[data-plan-scope="'+scope+'"]')?.click();
   return !!ensureGate().issue("category");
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
  categorySelect.value=cat?.id||"";syncCustomSelect(categorySelect);
  setModalOwner(op.owner);
  setTransactionScope(op.frequency==="monthly"?"forward":"month");
  refreshAmountState();
  return !!ensureGate().issue("transaction");
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  voice?.stop();
  provider?.cancel();
  const command=input.value.trim(),snapshot=session(),ticket=++generation;
  if(!command)return;
  message("Analyse locale…");
  try{
   await Promise.all([loadScript("assistant-core"),loadScript("assistant-polish-engine"),loadScript("assistant-safety")]);
   if(ticket!==generation||command!==input.value.trim())return;
   if(!current(snapshot))return message("Ouvre un foyer synchronisé avant de préparer une opération.");
   const currentContext=context(),core=globalThis.SmartBudgetAssistantCore;
   let draft=globalThis.SmartBudgetPolishAssistant.parse(command,currentContext);
   let gemmaUsed=false;
   const task=gemma?.checked&&window.origin!=="null"?safety().categoryTask(draft,currentContext,core):null;
   if(task){
    message("Suggestion locale Gemma…");
    provider??=safety().createProvider({workerFactory:()=>new Worker(new URL("js/assistant-gemma-worker.mjs?v=v31-t4-1",document.baseURI),{type:"module"})});
    const response=await provider.classify(task.request);
    if(ticket!==generation||command!==input.value.trim())return;
    if(!current(snapshot))return message("Les données ont changé. Relance la demande.");
    const enriched=safety().acceptCategory(response,task,draft,currentContext,core);
    if(enriched){draft=enriched;gemmaUsed=true}
   }
   if(draft.kind==="clarify")return message(draft.message);
   draft=safety().safeDraft(draft,currentContext,core);
   if(!draft)return message("Précise une seule opération valide.");
   const op=draft.operations?.[0],cat=op&&currentContext.categories.find(c=>c.id===op.categoryId);
   if(op?.kind==="plan"){
    const type=cat?.kind==="income"?"income":"expense",base=catById(op.categoryId,type);
    const amounts=base&&core.resolvePlanAmount(op,moneyToCents(planForCategoryAtKey(base,op.date.slice(0,7),type).budget));
    if(!amounts)return message("Précise la catégorie ou un budget valide.");
    message("Budget · "+cat.name+" · "+euro(amounts.beforeCents/100)+" → "+euro(amounts.afterCents/100)+" · "+op.date.slice(0,7));
   }else if(op){
    const type={expense:"Dépense",income:"Revenu",saving:"Épargne"}[op.kind];
    message([type,euro(op.amountCents/100),op.label,(cat?.name||"Catégorie à choisir")+(gemmaUsed?" (suggestion Gemma)":task?" (moteur local)":"") ,op.date,ownerLabel(op.owner),op.frequency==="monthly"?"Chaque mois":""].filter(Boolean).join(" · "));
   }else message("Créer la catégorie « "+draft.name+" » · Budget "+euro((draft.budgetCents||0)/100)+" · "+draft.month);
   const review=document.createElement("button"),cancel=document.createElement("button");
   review.type=cancel.type="button";review.className="btn btn-income";cancel.className="btn btn-ghost";
   review.textContent="Vérifier et confirmer";cancel.textContent="Annuler";
   review.addEventListener("click",()=>{
    if(ticket!==generation||input.value.trim()!==command)return message("La demande a changé. Relance l’analyse.");
    review.disabled=true;
    if(prepare(draft,snapshot)){invalidate();input.value="";}
   });
   cancel.addEventListener("click",()=>{invalidate();input.focus();});
   result.append(review,cancel);
  }catch{if(ticket===generation)message("Analyse locale indisponible. Les formulaires restent accessibles.");}
 });
 input.addEventListener("input",invalidate);
 if(window.origin==="null"||!(window.SpeechRecognition||window.webkitSpeechRecognition)){
  mic.disabled=true;mic.title="Utilise la saisie ou la dictée du clavier.";return;
 }
 async function initializeVoice(){
  const snapshot=session();
  if(!snapshot.ready||!snapshot.household)return message("Ouvre un foyer avant de dicter.");
  mic.disabled=true;
  try{
   await loadScript("assistant-voice");
   const after=session();
   if(snapshot.epoch!==after.epoch||snapshot.user!==after.user||snapshot.household!==after.household||!after.ready){mic.disabled=false;return}
   voice=globalThis.SmartBudgetAssistantVoice.bind({
    input,button:mic,status:voiceStatus,
    authorize:()=>session().ready&&!!activeHouseholdId&&window.confirm("Autoriser la dictée ? Le service de reconnaissance du navigateur peut traiter l’audio."),
    onTextChange:invalidate
   });
   mic.removeEventListener("click",initializeVoice);mic.disabled=false;mic.click();
  }catch{voiceStatus.textContent="Dictée indisponible. Tu peux saisir ta demande.";mic.disabled=false;}
 }
 mic.addEventListener("click",initializeVoice);
})();
