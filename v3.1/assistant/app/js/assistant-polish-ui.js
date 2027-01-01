/* Connect local proposals to the normal confirmation forms. */
(()=>{
 const form=document.getElementById("polishAssistantForm");
 if(!form)return;

 // C.1 presentation only: retain the original form, result and listeners.
 const floating=form.parentElement;
 floating.classList.add("assistant-floating");
 const launcher=document.createElement("button");
 launcher.type="button";launcher.className="assistant-launcher";
 launcher.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2z"/></svg><span>Smart Assistant</span>';
 launcher.setAttribute("aria-label","Ouvrir Smart Assistant");
 launcher.setAttribute("aria-expanded","false");
 floating.id="assistantFloatingPanel";launcher.setAttribute("aria-controls",floating.id);
 floating.before(launcher);
 const header=document.createElement("div");header.className="assistant-floating-header";
 const title=document.createElement("strong");title.textContent="Smart Assistant";
 const reduce=document.createElement("button");reduce.type="button";reduce.textContent="−";reduce.setAttribute("aria-label","Réduire Smart Assistant");
 header.append(title,reduce);floating.prepend(header);
 const shade=document.createElement("div");shade.className="assistant-mobile-shade";shade.hidden=true;floating.before(shade);
 shade.addEventListener("click",()=>setFloatingOpen(false));
 function setFloatingOpen(open){
  floating.classList.toggle("assistant-open",open);
  shade.hidden=!open;
  launcher.setAttribute("aria-expanded",String(open));
  if(open)reduce.focus();else launcher.focus();
 }
 launcher.addEventListener("click",()=>setFloatingOpen(true));
 reduce.addEventListener("click",()=>setFloatingOpen(false));
 floating.addEventListener("keydown",event=>{if(event.key==="Escape"){event.stopPropagation();setFloatingOpen(false)}});
 new MutationObserver(()=>{launcher.hidden=floating.hidden;if(floating.hidden){floating.classList.remove("assistant-open");shade.hidden=true;}if(floating.hidden)launcher.setAttribute("aria-expanded","false")}).observe(floating,{attributes:true,attributeFilter:["hidden"]});
 launcher.hidden=floating.hidden;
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
 const personalRules=new Map();
 const assets=new Map();
 const examples=document.createElement("details");examples.className="pilot-examples-inline";const examplesTitle=document.createElement("summary");examplesTitle.textContent="Exemples de demandes";examples.append(examplesTitle);for(const command of ["J’ai dépensé 20 € chez McDonald’s","J’ai reçu 50 €","Ajoute 10 € au budget courses"]){const button=document.createElement("button");button.type="button";button.className="btn btn-ghost";button.textContent=command;button.addEventListener("click",()=>{input.value=command;input.dispatchEvent(new Event("input",{bubbles:true}));examples.open=false;input.focus()});examples.append(button)}form.before(examples);
 function loadScript(name){
  if(!assets.has(name)){
   const script=document.createElement("script");script.src="js/"+name+".js?v=v31-atomic-2";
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
 function isolated(){
  return window.origin==="null"&&self!==top&&globalThis.SmartBudgetDemo?.household===activeHouseholdId&&((location.origin==="https://nishiosxn.github.io"&&(location.pathname.startsWith("/budget-app/v3.1/rc2/app/")||location.pathname.startsWith("/budget-app/v3.1/c1/app/")||location.pathname.startsWith("/budget-app/v3.1/assistant/app/")))||(/^http:\/\/127\.0\.0\.1:\d+$/.test(location.origin)&&location.pathname.startsWith("/demo/app/")))&&document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.includes("connect-src 'none'")&&!!document.querySelector(".demo-banner");
 }
 const iconPaths={cart:"M3 3h2l3 12h11l3-8H6M9 20h.01M18 20h.01",food:"M4 3v6a3 3 0 0 0 6 0V3M7 3v18M20 3c-3 0-5 3-5 6v4h5M20 3v18",home:"M3 10l9-7 9 7v10H3zM9 20v-6h6v6",game:"M7 7h10c3 0 5 3 5 7 0 2-1 3-3 3l-4-3H9l-4 3c-2 0-3-1-3-3 0-4 2-7 5-7zM7 9v4M5 11h4M16 10h.01M19 12h.01",transfer:"M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4",income:"M5 5l14 14M5 5v9M5 5h9",card:"M3 5h18v14H3zM3 10h18M6 15h4",fuel:"M4 21V3h10v18M4 11h10M14 13h2l2 3h2V7l-3-3",car:"M4 16l2-8h12l2 8v3H4zM4 16h16M7 19v2M17 19v2",health:"M12 3v18M3 12h18",shirt:"M8 3l4 3 4-3 5 4-4 4v10H7V11L3 7z",gift:"M3 9h18v12H3zM12 9v12M2 5h20v4H2zM12 5C5-3 2 6 12 5c10 1 7-8 0 0",saving:"M12 3l8 5v5c0 5-3 8-8 9-5-1-8-4-8-9V8zM9 13l2 2 4-4"};
 function icon(key){const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");path.setAttribute("d",iconPaths[key]||iconPaths.card);svg.append(path);return svg}
 function showCloudOutcome(outcome,household,scope=connectedAssistantScope()){
  const now=connectedAssistantScope();if(household!==activeHouseholdId||!scope||now?.epoch!==scope.epoch||now?.actor!==scope.actor)return;
  if(outcome.status==="saved"){
   input.value="";generation++;
   return message(outcome.count+" opération(s) enregistrée(s)."+(outcome.synced?"":" Enregistrées dans le cloud. Relance la synchronisation pour actualiser l’affichage."));
  }
  if(outcome.status==="unknown"){
   message("Le résultat de l’enregistrement est incertain. Vérifie la même demande sans créer de doublon.");
   const retry=document.createElement("button");retry.type="button";retry.className="btn btn-income";retry.textContent="Vérifier l’enregistrement";
   retry.onclick=async()=>{retry.disabled=true;const res=await cloudAssistantV31().retry();showCloudOutcome(res,household,scope)};result.append(retry);return;
  }
  message({conflict:"Doublon possible ou catégorie modifiée. Aucune nouvelle opération enregistrée.",invalid:"Lot invalide. Aucune opération enregistrée.",forbidden:"Accès ou version du client refusé. Recharge l’application.",stale:"Synchronisation ou contexte modifié. Relance l’analyse.",busy:"Un enregistrement est déjà en cours."}[outcome.status]||"Enregistrement indisponible.");
 }
 function reviewBatch(draft,household,ticket,command,cloud=null,snapshot=session()){
  const demo=isolated();
  if(!demo&&!cloud)return message("Les lots sont indisponibles sans connexion sécurisée.");
  const core=globalThis.SmartBudgetAssistantCore,current=context(),originalState=state;
  const expires=Date.now()+120000;
  const validSession=()=>Date.now()<=expires&&globalThis.SmartBudgetAssistantSafety.sessionOK(snapshot,session())&&(!demo||isolated());
  message(draft.operations.length===1?"Vérifie cette opération avant enregistrement.":"Vérifie les "+draft.operations.length+" opérations avant enregistrement.");
  const submitted=document.createElement("section");submitted.className="pilot-submitted";const submittedTitle=document.createElement("strong"),submittedText=document.createElement("p");submittedTitle.textContent="Ta demande";submittedText.textContent=command;submitted.append(submittedTitle,submittedText);result.prepend(submitted);
  const local=document.createElement("small");local.className="pilot-local-note";local.textContent=demo?"Simulation locale · 0 token IA":"Analyse locale · Enregistrement dans ton foyer · 0 token IA";result.append(local);
  const selections=[],cards=[];
  function revealMobileActions(element){
   if(!window.matchMedia("(max-width:40rem)").matches)return;
   requestAnimationFrame(()=>{
    if(!active()||!element.isConnected)return;
    const nav=document.querySelector(".mobile-bottom-nav"),bounds=element.getBoundingClientRect();
    const navTop=nav?.getClientRects().length?nav.getBoundingClientRect().top:innerHeight;
    if(bounds.bottom>navTop-8&&bounds.top<innerHeight*1.25)element.scrollIntoView({block:"end",behavior:"instant"});
   });
  }
  let ruleSnapshot=cloud,ruleBusy=false,commitBusy=false;
  const getRules=()=>demo?(personalRules.get(household)||Object.create(null)):ruleSnapshot.rules;
  async function changeRules(change,notice){
   if(!active()||ruleBusy||commitBusy)return false;
   const next=Object.assign(Object.create(null),getRules());change(next);
   if(Object.keys(next).length>200){notice.textContent="Limite de 200 associations atteinte.";return false;}
   if(demo){personalRules.set(household,next);return true;}
   ruleBusy=true;refresh();
   try{
    const reply=await cloudAssistantV31().writeRules(ruleSnapshot,next);
    if(!active())return false;
    ruleSnapshot=reply.snapshot;refreshRules();
    if(reply.status==="conflict"){notice.textContent="Les règles ont changé sur un autre appareil. Vérifie et réessaie.";return false;}
    return true;
   }catch{if(active())notice.textContent="Association non confirmée. Relance la demande pour vérifier les règles.";return false;}
   finally{ruleBusy=false;refresh();if(active())refreshRules();}
  }
  for(const op of draft.operations){
   const row=document.createElement("article"),top=document.createElement("div"),symbol=document.createElement("span"),info=document.createElement("div"),name=document.createElement("strong"),meta=document.createElement("small"),amount=document.createElement("strong"),select=document.createElement("select"),edit=document.createElement("button"),budget=document.createElement("div");
   row.className="pilot-op";top.className="pilot-op-top";symbol.className="pilot-op-icon";info.className="pilot-op-info";amount.className="pilot-op-money "+op.kind;budget.className="pilot-expense-budget";
   name.textContent=op.label;amount.textContent=(op.kind==="expense"?"−":"+")+euro(op.amountCents/100);
   symbol.append(icon(op.kind==="income"?"income":/mcdonald|restaurant|fast.food/i.test(op.label)?"food":/lidl|aldi|courses/i.test(op.label)?"cart":"card"));
   select.setAttribute("aria-label","Catégorie : "+op.label);select.add(new Option("Choisir une catégorie",""));
   for(const cat of core.availableCategories(op,current))select.add(new Option(cat.name,cat.id));
   const rules=getRules();
   const remembered=globalThis.SmartBudgetCategoryRules.match(op,core.availableCategories(op,current),rules);
   select.value=remembered||core.classifyCategory(op,current,{hint:core.contextualCategoryHint(command,op)}).categoryId||op.categoryId||"";
   edit.type="button";edit.className="btn btn-ghost pilot-compact-action";edit.textContent="Modifier";
   const editor=globalThis.SmartBudgetReviewEditor;
   const panel=document.createElement("div");panel.className="pilot-operation-editor";panel.hidden=true;
   const field=(label,type,value)=>{const wrap=document.createElement("label"),el=document.createElement("input");wrap.textContent=label;el.type=type;el.value=value;wrap.append(el);panel.append(wrap);return el};
   const label=field("Libellé","text",op.label),money=field("Montant (€)","text",editor.money(op.amountCents)),date=field("Date","date",op.date);
   money.inputMode="decimal";label.maxLength=120;
   const owner=document.createElement("select"),ownerWrap=document.createElement("label");ownerWrap.textContent="Propriétaire";
   for(const slot of ["A","B","common",op.owner].filter((v,i,a)=>a.indexOf(v)===i)){if(slot!==op.owner&&!current.categories.some(c=>c.owner===slot))continue;owner.add(new Option(ownerLabel(slot),slot))}
   owner.value=op.owner;ownerWrap.append(owner);panel.append(ownerWrap);
   const remember=document.createElement("input"),rememberLabel=document.createElement("label");remember.type="checkbox";rememberLabel.className="pilot-remember";rememberLabel.append(remember,document.createTextNode(demo?"Mémoriser cette association pour la session":"Mémoriser cette association pour ce foyer"));panel.append(rememberLabel);
   const notice=document.createElement("p");notice.setAttribute("role","status");
   const save=document.createElement("button"),back=document.createElement("button");save.type=back.type="button";save.className="btn btn-income";back.className="btn btn-ghost";save.textContent="Appliquer";back.textContent="Annuler les modifications";panel.append(notice,back,save);
   const fillCategories=()=>{const previous=select.value;select.replaceChildren(new Option("Choisir une catégorie",""));for(const cat of core.availableCategories({...op,date:date.value,owner:owner.value},current))select.add(new Option(cat.name,cat.id));select.value=previous};
   date.addEventListener("change",fillCategories);owner.addEventListener("change",fillCategories);
   let previousCategory=select.value;
   edit.addEventListener("click",()=>{previousCategory=select.value;label.value=op.label;money.value=editor.money(op.amountCents);date.value=op.date;owner.value=op.owner;panel.hidden=false;select.hidden=false;edit.hidden=true;refresh();label.focus();revealMobileActions(save)});
   const close=()=>{panel.hidden=true;select.hidden=!!select.value;edit.hidden=false;drawCards();refresh();edit.focus()};
   back.addEventListener("click",()=>{date.value=op.date;owner.value=op.owner;fillCategories();select.value=previousCategory;close()});
   save.addEventListener("click",async()=>{if(ruleBusy||commitBusy||!active())return;const checked=editor.fromFields({op,ruleKey:null},{name:label.value,detail:"",amount:money.value,date:date.value,owner:owner.value,category:"id:"+select.value,frequency:op.frequency},current);if(!checked.ok){notice.textContent=checked.error;return}const next=checked.entry.op;if(remember.checked){const key=core.normalizeCategory(next.label);if(key&&key.length<=80){save.disabled=true;const saved=await changeRules(rules=>{rules[key]="id:"+next.categoryId},notice);save.disabled=false;if(!saved||!active())return;}}Object.assign(op,next);remember.checked=false;name.textContent=op.label;amount.textContent=(op.kind==="expense"?"−":"+")+euro(op.amountCents/100);notice.textContent="";close()});
   select.hidden=!!select.value;
   info.append(name,meta);top.append(symbol,info,amount);row.append(top,budget,select,edit,panel);result.append(row);selections.push(select);cards.push({op,select,meta,budget,panel});
  }
  function drawCards(){
   for(const {op,select,meta,budget} of cards){
    const cat=current.categories.find(c=>c.id===select.value),month=op.date.slice(0,7);
    meta.textContent=[cat?.name||"Catégorie à choisir",new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(op.date+"T12:00:00Z")),ownerLabel(op.owner)].join(" · ");
    budget.replaceChildren();budget.hidden=true;
    if(op.kind!=="expense"||!cat)continue;
    const base=catById(cat.id,"expense");if(!base)continue;
    const planned=moneyToCents(planForCategoryAtKey(base,month,"expense").budget);
    const actual=transactionsForMonthKey(month).filter(t=>t.type==="expense"&&t.category===cat.id).reduce((sum,t)=>sum+moneyToCents(t.amount),0);
    const proposed=cards.filter(c=>c.op.kind==="expense"&&c.select.value===cat.id&&c.op.date.slice(0,7)===month).reduce((sum,c)=>sum+c.op.amountCents,0);
    if(!Number.isSafeInteger(planned)||planned<0)continue;
    const used=actual+proposed,head=document.createElement("div"),bar=document.createElement("progress"),foot=document.createElement("div");
    head.className="pilot-budget-line";foot.className="pilot-budget-line";head.textContent="Budget après ajout";const total=document.createElement("strong");total.textContent=euro(planned/100);head.append(total);
    bar.max=planned||1;bar.value=planned?Math.min(planned,used):used>0?1:0;bar.setAttribute("aria-label","Budget utilisé après ajout");
    foot.textContent="Utilisé : "+euro(used/100);const remaining=document.createElement("strong");remaining.className=used>planned?"expense":"income";remaining.textContent="Reste : "+euro((planned-used)/100);foot.append(remaining);budget.append(head,bar,foot);budget.hidden=false;
   }
  }
  drawCards();selections.forEach(select=>select.addEventListener("change",drawCards));
  const confirm=document.createElement("button"),cancel=document.createElement("button");
  confirm.type=cancel.type="button";confirm.className="btn btn-income";cancel.className="btn btn-ghost";
  confirm.textContent=selections.length===1?"Enregistrer l’opération":"Enregistrer les "+selections.length+" opérations";cancel.textContent="Annuler";
  const refresh=()=>{confirm.disabled=ruleBusy||commitBusy||selections.some(s=>!s.value)||cards.some(c=>!c.panel.hidden);cancel.disabled=commitBusy;};
  selections.forEach(s=>s.addEventListener("change",refresh));refresh();
  cancel.addEventListener("click",()=>{if(commitBusy)return;generation++;result.hidden=true;input.focus();});
  confirm.addEventListener("click",async()=>{
   if(confirm.disabled||!validSession()||(!demo&&!connectedAssistantScope())||ticket!==generation||household!==activeHouseholdId||state!==originalState||input.value.trim()!==command)return message("Le contexte a changé. Relance la demande.");
   const ops=cards.map(({op,select})=>({...op,categoryId:select.value}));
   const checked=core.validateResult({kind:"draft",operations:ops},context());
   if(!checked.ok||ops.some(op=>!op.categoryId||!["income","expense"].includes(op.kind)||op.frequency!=="once"))return message("Lot invalide. Aucune opération enregistrée.");
   const keys=new Set();
   for(const op of ops){
    const key=JSON.stringify([op.kind,op.categoryId,op.owner,op.amountCents,op.date]);
    if(keys.has(key)||transactionsForMonthKey(op.date.slice(0,7)).some(t=>t.type===op.kind&&t.category===op.categoryId&&transactionOwner(t)===op.owner&&moneyToCents(t.amount)===op.amountCents&&t.date===op.date))return message("Doublon possible. Aucune opération enregistrée.");
    keys.add(key);
   }
   if(!demo){
    commitBusy=true;refresh();input.disabled=true;
    try{const response=await cloudAssistantV31().submit(ops,ruleSnapshot);showCloudOutcome(response,household,ruleSnapshot.scope);}
    catch{if(active())message("Enregistrement indisponible. Relance l’analyse.");}
    finally{commitBusy=false;input.disabled=false;refresh();}
    return;
   }
   const rows=ops.map(op=>({id:uid(),type:op.kind,category:op.categoryId,owner:op.owner,amount:op.amountCents/100,date:op.date,label:op.label,seed:false}));
   confirm.disabled=true;generation++;
   state.transactions=[...state.transactions,...rows];
   input.value="";message(rows.length+" opérations enregistrées dans la démonstration.");render();
  });
  const actions=document.createElement("div");actions.className="pilot-review-actions";actions.append(cancel,confirm);result.append(actions);
  const rulesPanel=document.createElement("details");rulesPanel.className="pilot-rules-summary";
  const heading=document.createElement("summary");heading.textContent="Règles de catégorisation";
  const description=document.createElement("p");description.textContent=demo?"Associe une enseigne ou un mot-clé à une catégorie existante. Associations limitées à ce foyer et à cette session.":"Associe une enseigne ou un mot-clé à une catégorie existante. Les associations sont partagées et synchronisées dans ce foyer.";
  const editor=document.createElement("form");editor.className="pilot-rule-editor";
  const merchant=document.createElement("input");merchant.required=true;merchant.maxLength=80;merchant.placeholder="Enseigne ou mot-clé";merchant.setAttribute("aria-label","Enseigne ou mot-clé");
  const category=document.createElement("select");category.required=true;category.setAttribute("aria-label","Catégorie à associer");category.add(new Option("Choisir une catégorie",""));
  for(const cat of current.categories.filter(c=>["expense","income"].includes(c.kind)))category.add(new Option(cat.name+" · "+ownerLabel(cat.owner),"id:"+cat.id));
  const add=document.createElement("button");add.type="submit";add.className="btn btn-ghost";add.textContent="Associer";
  const status=document.createElement("p");status.setAttribute("role","status");
  const list=document.createElement("div"),clear=document.createElement("button");clear.type="button";clear.className="btn btn-ghost";clear.textContent="Tout effacer";
  const standard=document.createElement("details"),standardTitle=document.createElement("summary");standardTitle.textContent="Voir les règles automatiques";standard.append(standardTitle);
  for(const rule of core.categoryRules){const line=document.createElement("p");line.textContent=rule.name+" : "+rule.aliases.join(", ");standard.append(line)}
  const active=()=>validSession()&&(demo?isolated():connectedAssistantScope()?.epoch===ruleSnapshot.scope.epoch&&connectedAssistantScope()?.actor===ruleSnapshot.scope.actor)&&household===activeHouseholdId&&ticket===generation;
  const refreshRules=()=>{list.replaceChildren();const entries=Object.entries(getRules());clear.disabled=!entries.length||ruleBusy||commitBusy;for(const [key,value] of entries){const line=document.createElement("div"),label=document.createElement("span"),remove=document.createElement("button");line.className="pilot-rule-row";label.textContent=key+" → "+(current.categories.find(c=>"id:"+c.id===value)?.name||"Catégorie indisponible");remove.type="button";remove.className="btn btn-ghost";remove.textContent="Supprimer";remove.setAttribute("aria-label","Supprimer "+key);remove.onclick=async()=>{if(await changeRules(rules=>{delete rules[key]},status)){status.textContent="Association supprimée.";refreshRules()}};line.append(label,remove);list.append(line)}};
  editor.addEventListener("submit",async event=>{event.preventDefault();if(!active()||ruleBusy||commitBusy)return;const rawKey=core.normalizeCategory(merchant.value),key=/^(?:mcdo|mc do|mc donald s|mcdonalds|mcdonald|mcdonald s)$/.test(rawKey)?core.normalizeCategory("McDonald's"):rawKey,value=category.value;if(!key||key.length>80||!current.categories.some(c=>"id:"+c.id===value))return;add.disabled=true;const saved=await changeRules(rules=>{rules[key]=value},status);add.disabled=false;if(saved&&active()){merchant.value="";status.textContent="Association mémorisée pour les prochaines demandes.";refreshRules()}});
  clear.onclick=async()=>{if(active()&&!ruleBusy&&!commitBusy&&window.confirm(demo?"Effacer toutes les associations de cette session ?":"Effacer toutes les associations de ce foyer ?")){if(await changeRules(rules=>{for(const key of Object.keys(rules))delete rules[key]},status))refreshRules()}};
  editor.append(merchant,category,add);rulesPanel.append(heading,description,editor,status,list,clear,standard);rulesPanel.addEventListener("toggle",refreshRules);refreshRules();result.append(rulesPanel);
  // Keep the entire single-operation action row above the fixed mobile bar.
  // Do not jump past cards in multi-operation reviews or change desktop layout.
  if(cards.length===1)revealMobileActions(actions);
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
   // Both review modules capture the core at evaluation time.
   await Promise.all([loadScript("assistant-review-editor"),loadScript("assistant-category-rules")]);
   if(ticket!==generation||command!==input.value.trim())return;
   const demo=isolated(),connected=!!connectedAssistantScope(),adapter=connected?cloudAssistantV31():null;
   if(!current(snapshot)||(!demo&&!connected))return message("Ouvre un foyer synchronisé avant de préparer une opération.");
   if(gate?.has("transaction")||gate?.has("category"))return message("Ferme ou valide d’abord le formulaire en cours.");
   if(adapter?.isBusy())return message("Un enregistrement est déjà en cours.");
   if(adapter?.hasPending())return showCloudOutcome({status:"unknown"},snapshot.household);
   const currentContext=context(),core=globalThis.SmartBudgetAssistantCore;
   let draft=globalThis.SmartBudgetPolishAssistant.parse(command,currentContext,core,demo||connected);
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
   if(draft.kind==="answer")return message(draft.message);
   if(draft.kind==="query"){
    const checked=core.validateResult(draft,currentContext);
    if(!checked.ok||!current(snapshot)||ticket!==generation)return message("Consultation indisponible.");
    const q=checked.value;
    if(q.owner!==null||!["categories","comparison"].includes(q.query))return message("Cette consultation n’est pas encore disponible.");
    const total=(month,id=null)=>transactionsForMonthKey(month).filter(t=>t.type==="expense"&&(id===null||t.category===id)).reduce((sum,t)=>sum+moneyToCents(t.amount),0);
    if(q.query==="comparison"){
     const a=total(q.month),b=total(q.compareMonth);
     if(![a,b,a-b].every(Number.isSafeInteger))return message("Montants indisponibles.");
     return message("Dépenses · "+q.month+" : "+euro(a/100)+" · "+q.compareMonth+" : "+euro(b/100)+" · Variation : "+euro((a-b)/100)+" · Lecture seule");
    }
    const cat=core.availableCategories({kind:"expense",date:q.month+"-01"},currentContext).find(c=>c.id===q.categoryId),base=cat&&catById(cat.id,"expense");
    if(!base)return message("Catégorie indisponible pour ce mois.");
    const planned=moneyToCents(planForCategoryAtKey(base,q.month,"expense").budget),actual=total(q.month,cat.id);
    if(![planned,actual,planned-actual].every(Number.isSafeInteger))return message("Montants indisponibles.");
    return message(cat.name+" · "+q.month+" · Prévu : "+euro(planned/100)+" · Dépensé : "+euro(actual/100)+" · Restant : "+euro((planned-actual)/100)+" · Lecture seule");
   }
   if((demo||connected)&&draft.operations?.length&&draft.operations.every(op=>["expense","income"].includes(op.kind)&&op.frequency==="once")){
    if(demo)return reviewBatch(draft,snapshot.household,ticket,command,null,snapshot);
    let rules;
    try{rules=await adapter.readRules();}catch{
     if(ticket!==generation||!current(snapshot))return;
     return message("Enregistrement sécurisé indisponible. Réessaie après synchronisation. Les formulaires manuels restent accessibles.");
    }
    if(ticket!==generation||!current(snapshot)||command!==input.value.trim())return;
    return reviewBatch(draft,snapshot.household,ticket,command,rules,snapshot);
   }
   draft=safety().safeDraft(draft,currentContext,core);
   if(!draft)return message("Précise une seule opération valide.");
   const op=draft.operations?.[0],cat=op&&currentContext.categories.find(c=>c.id===op.categoryId);
   if(op?.kind==="plan"){
    const type=cat?.kind==="income"?"income":"expense",base=catById(op.categoryId,type);
    const amounts=base&&core.resolvePlanAmount(op,moneyToCents(planForCategoryAtKey(base,op.date.slice(0,7),type).budget));
    if(!amounts)return message("Précise la catégorie ou un budget valide.");
    message("");
    const card=document.createElement("section");card.className="pilot-plan-card";card.setAttribute("aria-label","Modification du budget");
    const title=document.createElement("strong");title.className="pilot-plan-title";title.textContent=cat.name;
    const caption=document.createElement("span");caption.className="pilot-plan-caption";caption.textContent="Budget prévisionnel · "+op.date.slice(0,7);
    const values=document.createElement("div");values.className="pilot-plan-values";
    for(const [label,cents] of [["Budget actuel",amounts.beforeCents],["Nouveau budget",amounts.afterCents]]){
     const item=document.createElement("div"),name=document.createElement("span"),value=document.createElement("strong");name.textContent=label;value.textContent=euro(cents/100);item.append(name,value);values.append(item);
    }
    const delta=document.createElement("span");delta.className="pilot-plan-delta";const change=amounts.afterCents-amounts.beforeCents;delta.textContent="Variation : "+(change>0?"+":"")+euro(change/100);
    card.append(title,caption,values,delta);result.append(card);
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
