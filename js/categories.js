// V2.3 — gestion des catégories et budgets
const categoryGrid=document.getElementById("categoryGrid"),categoryEditBackdrop=document.getElementById("categoryEditBackdrop"),categoryEditTitle=document.getElementById("categoryEditTitle"),categoryEditKind=document.getElementById("categoryEditKind"),categoryNameField=document.getElementById("categoryNameField"),categoryNameInput=document.getElementById("categoryNameInput"),categorySectionField=document.getElementById("categorySectionField"),categorySectionButtons=[...document.querySelectorAll("[data-category-section]")],categoryOwnerField=document.getElementById("categoryOwnerField"),categoryOwnerLabel=document.getElementById("categoryOwnerLabel"),categoryOwnerButtons=[...document.querySelectorAll("[data-category-owner]")],categoryBudgetInput=document.getElementById("categoryBudgetInput"),categoryAmountLabel=document.getElementById("categoryAmountLabel"),categoryPlanScopeField=document.getElementById("categoryPlanScopeField"),categoryPlanScopeButtons=[...document.querySelectorAll("[data-plan-scope]")],categoryPlanScopeHint=document.getElementById("categoryPlanScopeHint"),saveCategoryEdit=document.getElementById("saveCategoryEdit");
let categoryEditMode="planned",categoryEditId=null,categoryEditSection=null,categoryEditType="expense",categoryEditOwner="common",categoryPlanScope="forward",categoryEditOrigin="categories",categoryEditSaving=false;
function setCategoryEditOwner(owner){if(householdIsSolo())owner="B";categoryEditOwner=owner;categoryOwnerButtons.forEach(b=>b.classList.toggle("active",b.dataset.categoryOwner===owner))}
function setCategoryEditSection(section){categoryEditSection=section;categorySectionButtons.forEach(b=>b.classList.toggle("active",b.dataset.categorySection===section))}
function setCategoryPlanScope(scope){categoryPlanScope=scope;categoryPlanScopeButtons.forEach(b=>b.classList.toggle("active",b.dataset.planScope===scope));categoryPlanScopeHint.textContent=scope==="month"?`Ce changement concerne uniquement ${state.selectedMonth}.`:`Le nouveau prévu s'appliquera à ${state.selectedMonth} et aux mois suivants.`}
categoryOwnerButtons.forEach(b=>b.addEventListener("click",()=>setCategoryEditOwner(b.dataset.categoryOwner)));categorySectionButtons.forEach(b=>b.addEventListener("click",()=>setCategoryEditSection(b.dataset.categorySection)));categoryPlanScopeButtons.forEach(b=>b.addEventListener("click",()=>setCategoryPlanScope(b.dataset.planScope)));
function categoriesForType(type){return type==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES}
function openCategoryEditor(id=null,section=null,mode="planned",type="expense",origin="categories"){
 globalThis.SmartBudgetAssistantEditor?.clear("category");
 closeCustomSelects();categoryEditId=id;categoryEditSaving=!id&&type==="expense"&&section==="__savings__";categoryEditSection=categoryEditSaving?"Obligatoires":section;categoryEditMode=id?mode:"add";categoryEditType=type;categoryEditOrigin=origin;const ownerEditable=categoryEditMode==="add"||categoryEditMode==="planned";categoryOwnerField.style.display=ownerEditable?"block":"none";categoryPlanScopeField.style.display=categoryEditMode==="planned"?"block":"none";categorySectionField.style.display=categoryEditMode==="add"&&type==="expense"&&origin==="transaction"&&!categoryEditSaving?"block":"none";categoryOwnerLabel.textContent=categoryEditSaving?"ATTRIBUTION DE L’ÉPARGNE":type==="income"?"ATTRIBUTION DU REVENU":"ATTRIBUTION DE LA DÉPENSE";
 if(id){const base=categoriesForType(type).find(x=>x.id===id);if(!base)return;const c=categoryView(base,type);categoryEditKind.textContent=c.name;categoryNameField.style.display=mode==="planned"?"block":"none";categoryNameInput.value=c.name;if(ownerEditable)setCategoryEditOwner(c.owner||"common");if(mode==="actual"){const m=metrics(),a=(type==="income"?m.incMap:m.expMap)[c.id]||0,isSaving=type==="expense"&&!!base.saving;categoryEditTitle.textContent=isSaving?"Modifier l’épargne":type==="income"?"Modifier le revenu réel":"Modifier le réel";categoryAmountLabel.textContent=isSaving?"MONTANT RÉEL ÉPARGNÉ":type==="income"?"MONTANT RÉEL REÇU":"MONTANT RÉEL DÉPENSÉ";categoryBudgetInput.value=Number(a).toFixed(2);saveCategoryEdit.textContent=isSaving?"Enregistrer l’épargne":"Enregistrer le réel";saveCategoryEdit.className=type==="income"||isSaving?"btn btn-income save":"btn btn-ghost save"}else{setCategoryPlanScope("forward");categoryEditTitle.textContent=base.saving?"Modifier l’épargne prévue":"Modifier le prévu";categoryAmountLabel.textContent=base.saving?"MONTANT D’ÉPARGNE PRÉVU":"MONTANT PRÉVU";categoryBudgetInput.value=Number(c.budget||0).toFixed(2);saveCategoryEdit.textContent="Enregistrer le prévu";saveCategoryEdit.className="btn btn-income save"}}
 else{setCategoryEditOwner("common");if(type==="expense"&&!categoryEditSaving)setCategoryEditSection(section||"Vie courante");categoryPlanScopeField.style.display="none";categoryEditTitle.textContent=categoryEditSaving?"Créer une épargne":type==="income"?"Créer un revenu":"Créer une dépense";categoryEditKind.textContent=categoryEditSaving?"Nouvel objectif d’épargne":origin==="transaction"?"Nouveau champ pour cette opération":section||"Catégorie";categoryNameField.style.display="block";categoryNameInput.value="";categoryAmountLabel.textContent=categoryEditSaving?"MONTANT D’ÉPARGNE PRÉVU":"MONTANT PRÉVU";categoryBudgetInput.value="";saveCategoryEdit.textContent=categoryEditSaving?"Créer l’épargne":"Créer le champ";saveCategoryEdit.className="btn btn-income save"}
 const actions=document.getElementById("rc2CategoryActions");actions.hidden=!(id&&mode==="planned");
 if(id&&mode==="planned"){
  const c=categoryView(catById(id,type),type),current=(type==="income"?metrics().incMap:metrics().expMap)[id]||0;
  categoryEditTitle.textContent="Modifier la catégorie";saveCategoryEdit.textContent="Enregistrer";
  const align=document.getElementById("rc2AlignActual");align.hidden=!(c.budget>.005&&Math.abs(c.budget-current)>.005);align.firstElementChild.textContent="Mettre le réel à "+euro(c.budget);
  if(type==="expense"&&!c.saving){categorySectionField.style.display="block";setCategoryEditSection(c.section)}
 }
 categoryEditBackdrop.classList.add("open");categoryEditBackdrop.setAttribute("aria-hidden","false");setTimeout(()=>{const target=id?categoryBudgetInput:categoryNameInput;target.focus();if(id&&typeof target.select==="function")target.select()},70);
}
document.getElementById("cancelCategoryEdit").addEventListener("click",()=>closeCategoryEditor());
document.getElementById("rc2CategoryActions").addEventListener("click",e=>{const action=e.target.closest("[data-rc2-category-action]")?.dataset.rc2CategoryAction;if(!action||!categoryEditId)return;const id=categoryEditId,type=categoryEditType;closeCategoryEditor();if(action==="actual")openCategoryEditor(id,null,"actual",type);else if(action==="align")quickCategoryAction(id,type);else if(action==="delete")openCategoryDelete(id,type)});
function closeCategoryEditor(){globalThis.SmartBudgetAssistantEditor?.clear("category");categoryEditBackdrop.classList.remove("open");categoryEditBackdrop.setAttribute("aria-hidden","true")}
function setCategoryActual(id,amount,type="expense",label="Ajustement manuel",meta={}){
 const current=totalsByCategory(type)[id]||0,target=Math.max(0,Math.round((Number(amount)||0)*100)/100),delta=Math.round((target-current)*100)/100;if(Math.abs(delta)<.005)return false;const c=catById(id,type),owner=c?planForCategory(c,state.selectedMonth,type).owner:"common";state.transactions.push({id:uid(),type,category:id,owner,amount:delta,date:transactionDateForSelectedMonth(),seed:false,adjustment:true,adjustmentLabel:label,...meta});return true
}
function categoryTransactionSnapshot(){return cloneData(state.transactions)}
function restoreCategoryTransactions(snapshot){state.transactions=cloneData(snapshot);saveState();render()}
function categoryCurrentView(id,type){
 const base=categoriesForType(type).find(x=>x.id===id);
 return base?categoryView(base,type):null;
}
function fillCategoryActualFromPlan(id,type="expense"){
 const c=categoryCurrentView(id,type);
 if(!c||Number(c.budget)<=.005)return;
 const snapshot=categoryTransactionSnapshot();
 if(!setCategoryActual(id,c.budget,type,"Réel aligné au prévu"))return;
 saveState();render();
 showUndoToast(`${c.name} renseigné à ${euro(c.budget)}`,()=>restoreCategoryTransactions(snapshot));
}

// RC2: precise month-scoped alignment and non-destructive reset.
// Automatic corrections have explicit metadata and retain their existing accounting label.
const rc2QuickBackdrop=document.getElementById("rc2QuickBackdrop");
let rc2QuickJob=null;
function quickCategoryContext(id,type){
 const c=categoryCurrentView(id,type);if(!c)return null;
 const key=monthKey(state.selectedMonth),household=activeHouseholdId;
 const rows=transactionsForMonthKey(key).filter(t=>t.type===type&&t.category===id);
 const planned=moneyToCents(c.budget),current=moneyToCents(sum(rows.map(t=>Number(t.amount)||0)));
 const fills=rows.filter(t=>t.adjustment&&t.rc2QuickFill===true&&!t.recurringOccurrence&&t.scope!=="forward");
 const fill=fills.at(-1)||null;
 return {id,type,key,household,c,planned,current,fills,fill,signature:JSON.stringify(rows)};
}
function closeQuickCategory(){
 rc2QuickJob=null;rc2QuickBackdrop.classList.remove("open");rc2QuickBackdrop.setAttribute("aria-hidden","true");
}
function showQuickCategory(ctx,mode){
 rc2QuickJob={...ctx,mode};const reset=mode==="reset";
 document.getElementById("rc2QuickTitle").textContent=reset?"Réinitialiser le réel ?":"Aligner le réel sur le prévu ?";
 document.getElementById("rc2QuickKind").textContent=ctx.c.name+" · "+state.selectedMonth;
 document.getElementById("rc2QuickCopy").textContent=reset?"Le remplissage automatique de "+euro(ctx.fill.amount)+" sera retiré de cette catégorie pour ce mois uniquement. Nouveau réel : "+euro((ctx.current-moneyToCents(ctx.fill.amount))/100)+". Le prévu et les autres opérations restent inchangés.":"Réel : "+euro(ctx.current/100)+" · Prévu : "+euro(ctx.planned/100)+". Un ajustement de "+euro((ctx.planned-ctx.current)/100)+" sera enregistré sans supprimer les opérations existantes.";
 document.getElementById("rc2QuickRemoveFill").hidden=!reset;
 document.getElementById("rc2QuickAlign").hidden=reset;
 rc2QuickBackdrop.classList.add("open");rc2QuickBackdrop.setAttribute("aria-hidden","false");document.getElementById("rc2QuickCancel").focus();
}
function quickCategoryAction(id,type){
 const ctx=quickCategoryContext(id,type);if(!ctx||ctx.planned<=0)return;
 if(ctx.current===ctx.planned){if(ctx.fill)showQuickCategory(ctx,"reset");return}
 else if(ctx.current>ctx.planned)showQuickCategory(ctx,"align");
 else commitQuickCategory(ctx,"align");
}
function commitQuickCategory(job,action){
 const ctx=quickCategoryContext(job.id,job.type);
 if(!ctx||ctx.household!==job.household||ctx.key!==job.key||ctx.planned!==job.planned||ctx.signature!==job.signature){closeQuickCategory();showUndoToast("Le budget a changé. Réessaie.");return false}
 if(action==="remove"&&ctx.fill){
  const removed=[cloneData(ctx.fill)],ids=new Set(removed.map(t=>t.id));
  state.transactions=state.transactions.filter(t=>!ids.has(t.id));
  saveState();render();
  showUndoToast("Remplissage automatique annulé",()=>{if(activeHouseholdId!==ctx.household)return;const existing=new Set(state.transactions.map(t=>t.id));for(const t of removed)if(!existing.has(t.id))state.transactions.push(cloneData(t));saveState();render()});
 }else if(action==="align"){
  const target=ctx.planned/100;
  const before=new Set(state.transactions.map(t=>t.id));
  if(!setCategoryActual(ctx.id,target,ctx.type,"Réel aligné au prévu",{rc2QuickFill:true})){closeQuickCategory();return false}
  const added=state.transactions.find(t=>!before.has(t.id));const signature=JSON.stringify(added);
  saveState();render();
  showUndoToast(ctx.c.name+" renseigné à "+euro(target),()=>{if(activeHouseholdId!==ctx.household)return;const current=state.transactions.find(t=>t.id===added.id);if(JSON.stringify(current)!==signature){showUndoToast("L’opération a changé ; annulation impossible");return}state.transactions=state.transactions.filter(t=>t.id!==added.id);saveState();render()});
 }else{return false}
 closeQuickCategory();[...categoryGrid.querySelectorAll(".rc2-quick")].find(b=>b.dataset.fillCategory===ctx.id&&b.dataset.categoryType===ctx.type)?.focus({preventScroll:true});return true;
}
document.getElementById("rc2QuickClose").addEventListener("click",closeQuickCategory);
document.getElementById("rc2QuickCancel").addEventListener("click",closeQuickCategory);
rc2QuickBackdrop.addEventListener("click",e=>{if(e.target===rc2QuickBackdrop)closeQuickCategory()});
for(const [id,action] of [["rc2QuickRemoveFill","remove"],["rc2QuickAlign","align"]])document.getElementById(id).addEventListener("click",()=>{if(rc2QuickJob)commitQuickCategory(rc2QuickJob,action)});

function setSectionActual(type,section,mode){
 const cats=type==="income"?visibleIncomeCategories():section==="__savings__"?visibleSavingCategories():visibleExpenseCategories().filter(c=>c.section===section);
 const totals=totalsByCategory(type),snapshot=categoryTransactionSnapshot(),groupName=type==="income"?"Revenus":section==="__savings__"?"Épargne":section,groupId=`bulk-${uid()}`;
 const isFillEmpty=mode==="fill-empty",action=isFillEmpty?"Remplissage des vides":"Remise à zéro",bulkLabel=`${groupName} · ${isFillEmpty?"remplissage des vides":"tout vider"}`;
 let changed=0;
 cats.forEach(c=>{
  const current=Number(totals[c.id]||0),planned=Number(c.budget)||0;
  if(isFillEmpty){
   if(Math.abs(current)>=.005||planned<=.005)return;
   if(setCategoryActual(c.id,planned,type,action,{bulkGroupId:groupId,bulkLabel}))changed++;
  }else{
   if(Math.abs(current)<.005)return;
   if(setCategoryActual(c.id,0,type,action,{bulkGroupId:groupId,bulkLabel}))changed++;
  }
 });
 if(!changed){
  showUndoToast(isFillEmpty?"Aucun montant vide à renseigner":"Tous les montants sont déjà à zéro");
  return;
 }
 saveState();render();
 showUndoToast(isFillEmpty?`${changed} montant${changed>1?"s":""} renseigné${changed>1?"s":""}`:`${changed} montant${changed>1?"s":""} remis à zéro`,()=>restoreCategoryTransactions(snapshot));
}
function categoryMenuRoot(menu){return menu?.closest(".cat-item,.cat-section-menu-wrap")||null}
function setCategoryMenuOpen(menu,open){
 if(!menu)return;
 const root=categoryMenuRoot(menu),trigger=root?.querySelector("[data-category-menu-trigger],[data-section-menu-trigger]");
 menu.hidden=!open;
 root?.classList.toggle("menu-open",open);
 trigger?.setAttribute("aria-expanded",open?"true":"false");
}
function resetBulkClearButtons(scope=categoryGrid){
 scope.querySelectorAll("[data-bulk-clear][data-confirm-clear='1']").forEach(button=>{
  button.dataset.confirmClear="0";
  button.textContent="Tout vider…";
  button.classList.remove("armed");
 });
}
function closeCategoryMenus(except=null){
 categoryGrid.querySelectorAll("[data-category-menu],[data-section-menu]").forEach(menu=>{
  if(menu===except)return;
  setCategoryMenuOpen(menu,false);
  resetBulkClearButtons(menu);
 });
 if(!except)resetBulkClearButtons();
}
function toggleCategoryMenu(menu){
 const open=menu.hidden;
 closeCategoryMenus(menu);
 setCategoryMenuOpen(menu,open);
}
function armBulkClear(button){
 if(button.dataset.confirmClear==="1"){
  const type=button.dataset.categoryType||"expense",section=button.dataset.section||"";
  closeCategoryMenus();
  setSectionActual(type,section,"clear");
  return;
 }
 button.dataset.confirmClear="1";
 button.textContent="Confirmer tout vider";
 button.classList.add("armed");
 setTimeout(()=>{
  if(!button.isConnected||button.dataset.confirmClear!=="1")return;
  button.dataset.confirmClear="0";
  button.textContent="Tout vider…";
  button.classList.remove("armed");
 },4000);
}


// RC2: edit only the selected occurrence; never create another transaction.
function parseInlineCents(value){
 const normalized=String(value).trim().replace(/[\s\u00a0\u202f]/g,"").replace(",",".");
 if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(normalized))return null;
 const [whole,fraction=""]=normalized.split(".");const cents=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 return cents>0&&Number.isSafeInteger(cents)?cents:null;
}
function applyInlineAmount(id,key,cents,expected){
 if(!Number.isSafeInteger(cents)||cents<=0)return false;
 const occurrence=transactionsForMonthKey(key).find(t=>String(t.id)===id&&!t.adjustment);
 if(!occurrence||JSON.stringify(occurrence)!==expected)return false;
 if(occurrence.recurringOccurrence||occurrence.scope==="forward"){
  const root=recurringRoot(occurrence.sourceId||occurrence.id);if(!root)return false;
  root.overrides={...(root.overrides||{}),[key]:{...(root.overrides?.[key]||{}),amount:cents/100}};
 }else{
  const original=state.transactions.find(t=>String(t.id)===id);if(!original||original.adjustment)return false;
  original.amount=cents/100;
 }
 return true;
}
let rc2Inline=null;
function cancelInlineAmount(restore=true){
 const job=rc2Inline;rc2Inline=null;
 if(!job)return;
 if(restore&&job.row.isConnected){job.row.replaceWith(job.original);job.original.querySelector("[data-inline-transaction]")?.focus({preventScroll:true})}
}
function startInlineAmount(button){
 const id=button.dataset.inlineTransaction,key=monthKey(state.selectedMonth),t=transactionsForMonthKey(key).find(t=>String(t.id)===id&&!t.adjustment);
 if(!t)return;
 cancelInlineAmount();const row=button.closest(".cat-detail-row");if(!row?.isConnected)return;
 rc2Inline={id,key,household:activeHouseholdId,expected:JSON.stringify(t),row,original:row.cloneNode(true)};
 row.classList.add("rc2-tx-editing");
 button.outerHTML='<div class="rc2-inline-field"><input inputmode="decimal" aria-label="Nouveau montant" value="'+escapeHtml(Number(t.amount).toFixed(2).replace(".",","))+'"><span>€</span></div>';
 row.insertAdjacentHTML("beforeend",'<div class="rc2-inline-actions"><span>Modifier le montant</span><button type="button" data-inline-cancel aria-label="Annuler">'+categorySvg("close")+'</button><button type="button" data-inline-save aria-label="Enregistrer le montant">'+categorySvg("check")+'</button></div><div class="rc2-inline-error" role="alert" hidden></div>');
 const input=row.querySelector("input");input.focus();input.select();
}
function saveInlineAmount(){
 const job=rc2Inline;if(!job?.row.isConnected){rc2Inline=null;return}
 const error=job.row.querySelector(".rc2-inline-error"),cents=parseInlineCents(job.row.querySelector("input").value);
 if(cents===null){error.textContent="Saisis un montant positif avec deux décimales maximum.";error.hidden=false;return}
 if(job.household!==activeHouseholdId||job.key!==monthKey(state.selectedMonth)||!applyInlineAmount(job.id,job.key,cents,job.expected)){error.textContent="L’opération a changé. Annule et réessaie.";error.hidden=false;return}
 rc2Inline=null;saveState();render();
 [...categoryGrid.querySelectorAll("[data-inline-transaction]")].find(b=>b.dataset.inlineTransaction===job.id)?.focus({preventScroll:true});
 showUndoToast("Montant mis à jour");
}
categoryGrid.addEventListener("keydown",e=>{if(!e.target.matches(".rc2-inline-field input"))return;if(e.key==="Enter"||e.key==="Escape"){e.preventDefault();e.stopPropagation();if(e.key==="Enter")saveInlineAmount();else cancelInlineAmount()}});
categoryGrid.addEventListener("click",e=>{
 if(e.target.closest("[data-inline-save]")){saveInlineAmount();return}
 if(e.target.closest("[data-inline-cancel]")){cancelInlineAmount();return}
 const inlineButton=e.target.closest("[data-inline-transaction]");if(inlineButton){startInlineAmount(inlineButton);return}
 const detailsToggle=e.target.closest("[data-category-details-toggle]");
 if(detailsToggle){closeCategoryMenus();toggleCategoryDetails(detailsToggle.dataset.categoryDetailsToggle,detailsToggle.dataset.categoryType||"expense");return}
 const rowMenuTrigger=e.target.closest("[data-category-menu-trigger]");
 if(rowMenuTrigger){toggleCategoryMenu(rowMenuTrigger.closest(".cat-item")?.querySelector("[data-category-menu]"));return}
 const sectionMenuTrigger=e.target.closest("[data-section-menu-trigger]");
 if(sectionMenuTrigger){toggleCategoryMenu(sectionMenuTrigger.closest(".cat-section-menu-wrap")?.querySelector("[data-section-menu]"));return}
 const bulkClear=e.target.closest("[data-bulk-clear]");
 if(bulkClear){armBulkClear(bulkClear);return}
 const bulk=e.target.closest("[data-bulk-action]");
 if(bulk){closeCategoryMenus();setSectionActual(bulk.dataset.categoryType||"expense",bulk.dataset.section||"",bulk.dataset.bulkAction);return}
 const fill=e.target.closest("[data-fill-category]");
 if(fill){closeCategoryMenus();quickCategoryAction(fill.dataset.fillCategory,fill.dataset.categoryType||"expense");return}
 const actual=e.target.closest("[data-edit-actual]");
 if(actual){closeCategoryMenus();openCategoryEditor(actual.dataset.editActual,null,"actual",actual.dataset.categoryType||"expense");return}
 const planned=e.target.closest("[data-edit-planned]");
 if(planned){closeCategoryMenus();openCategoryEditor(planned.dataset.editPlanned,null,"planned",planned.dataset.categoryType||"expense");return}
 const restore=e.target.closest("[data-restore-category]");
 if(restore){closeCategoryMenus();restoreCategory(restore.dataset.restoreCategory,restore.dataset.categoryType||"expense");return}
 const del=e.target.closest("[data-delete-category]");
 if(del){closeCategoryMenus();openCategoryDelete(del.dataset.deleteCategory,del.dataset.categoryType||"expense");return}
 const add=e.target.closest("[data-add-category]");
 if(add){closeCategoryMenus();openCategoryEditor(null,add.dataset.addCategory,"planned",add.dataset.categoryType||"expense");return}
 const addSaving=e.target.closest("[data-add-saving]");
 if(addSaving){closeCategoryMenus();openCategoryEditor(null,"__savings__","planned","expense","categories")}
});
document.addEventListener("click",e=>{
 if(e.target.closest("[data-category-menu-trigger],[data-section-menu-trigger],[data-category-menu],[data-section-menu]"))return;
 closeCategoryMenus();
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeCategoryMenus()});
function restoreCategory(id,type="expense"){
 const globalKey=type==="income"?"deletedIncomeCategoriesGlobal":"deletedCategoriesGlobal",monthKeyName=type==="income"?"deletedIncomeCategoryMonths":"deletedCategoryMonths",key=monthKey(state.selectedMonth);
 state[globalKey]=(state[globalKey]||[]).filter(value=>value!==id);
 if(state[monthKeyName]?.[key]){
  state[monthKeyName][key]=(state[monthKeyName][key]||[]).filter(value=>value!==id);
  if(!state[monthKeyName][key].length)delete state[monthKeyName][key];
 }
 const category=catById(id,type);
 saveState();render();
 showUndoToast(category?`${category.name} réactivée`:"Catégorie réactivée");
}
function renameCategory(id,type,name){name=String(name||"").trim();if(!name)return;const map=type==="income"?(state.incomeCategoryNames=state.incomeCategoryNames||{}):(state.categoryNames=state.categoryNames||{});map[id]=name;const custom=type==="income"?state.customIncomeCategories:state.customExpenseCategories,found=custom.find(c=>c.id===id);if(found)found.name=name;const c=catById(id,type);if(c)c.name=name}
document.getElementById("closeCategoryEdit").addEventListener("click",closeCategoryEditor);categoryEditBackdrop.addEventListener("click",e=>{if(e.target===categoryEditBackdrop)closeCategoryEditor()});
saveCategoryEdit.addEventListener("click",()=>{if(!categoryEditBackdrop.classList.contains("open"))return;const amount=Math.max(0,Math.round((Number(categoryBudgetInput.value)||0)*100)/100);let createdId=null;const assistant=globalThis.SmartBudgetAssistantEditor;
 if(assistant&&!assistant.authorize("category",{id:categoryEditId,mode:categoryEditMode,name:categoryNameInput.value.trim(),owner:categoryEditOwner,amountCents:Math.round(Number(categoryBudgetInput.value)*100)}))return;
 const confirmationId=assistant?.consume("category");if(confirmationId===false)return;
 if(categoryEditMode==="planned"){const c=categoriesForType(categoryEditType).find(x=>x.id===categoryEditId);if(!c)return;const newName=categoryNameInput.value.trim();if(newName)renameCategory(c.id,categoryEditType,newName);setCategoryPlan(c.id,categoryEditType,amount,categoryEditOwner,categoryPlanScope);if(categoryEditType==="expense"&&!c.saving&&["Obligatoires","Abonnements","Vie courante"].includes(categoryEditSection)){c.section=categoryEditSection;for(const list of [state.baseExpenseCategories,state.customExpenseCategories]){const stored=list?.find(x=>x.id===c.id);if(stored)stored.section=categoryEditSection}}}else if(categoryEditMode==="actual"){const c=catById(categoryEditId,categoryEditType),label=c?.saving?"Ajustement épargne":"Ajustement manuel";setCategoryActual(categoryEditId,amount,categoryEditType,label)}else{const name=categoryNameInput.value.trim();if(!name)return categoryNameInput.focus();const createdFrom=monthKey(state.selectedMonth);if(categoryEditType==="income"){const c={id:`custom-income-${confirmationId||uid()}`,name,budget:amount,owner:categoryEditOwner,custom:true,createdFrom};createdId=c.id;INCOME_CATEGORIES.push(c);state.customIncomeCategories.push({...c});state.incomeBudgets[c.id]=amount;state.incomeCategoryOwners[c.id]=categoryEditOwner}else{const c={id:`custom-${confirmationId||uid()}`,name,budget:amount,section:categoryEditSaving?"Obligatoires":categoryEditSection||"Vie courante",owner:categoryEditOwner,custom:true,createdFrom,...(categoryEditSaving?{saving:true}:{})};createdId=c.id;EXPENSE_CATEGORIES.push(c);state.customExpenseCategories.push({...c});state.categoryBudgets[c.id]=amount;state.categoryOwners[c.id]=categoryEditOwner}}saveState();closeCategoryEditor();render();if(createdId&&categoryEditOrigin==="transaction")selectCreatedTransactionCategory(createdId)});

let categoryDeleteId=null,categoryDeleteType="expense";const categoryDeleteBackdrop=document.getElementById("categoryDeleteBackdrop"),categoryDeleteName=document.getElementById("categoryDeleteName"),categoryDeleteKind=document.getElementById("categoryDeleteKind");
function openCategoryDelete(id,type="expense"){const c=categoriesForType(type).find(x=>x.id===id);if(!c)return;categoryDeleteId=id;categoryDeleteType=type;categoryDeleteName.textContent=c.name;categoryDeleteKind.textContent=state.selectedMonth;categoryDeleteBackdrop.classList.add("open");categoryDeleteBackdrop.setAttribute("aria-hidden","false")}
function closeCategoryDelete(){categoryDeleteBackdrop.classList.remove("open");categoryDeleteBackdrop.setAttribute("aria-hidden","true");categoryDeleteId=null;categoryDeleteType="expense"}
function deleteCategoryForMonth(){if(!categoryDeleteId)return;const key=monthKey(state.selectedMonth),store=categoryDeleteType==="income"?(state.deletedIncomeCategoryMonths=state.deletedIncomeCategoryMonths||{}):(state.deletedCategoryMonths=state.deletedCategoryMonths||{});const list=new Set(store[key]||[]);list.add(categoryDeleteId);store[key]=[...list];saveState();closeCategoryDelete();render()}
function deleteCategoryForAllMonths(){if(!categoryDeleteId)return;const globalKey=categoryDeleteType==="income"?"deletedIncomeCategoriesGlobal":"deletedCategoriesGlobal",monthKeyName=categoryDeleteType==="income"?"deletedIncomeCategoryMonths":"deletedCategoryMonths";state[globalKey]=Array.isArray(state[globalKey])?state[globalKey]:[];if(!state[globalKey].includes(categoryDeleteId))state[globalKey].push(categoryDeleteId);Object.keys(state[monthKeyName]||{}).forEach(key=>{state[monthKeyName][key]=(state[monthKeyName][key]||[]).filter(id=>id!==categoryDeleteId);if(!state[monthKeyName][key].length)delete state[monthKeyName][key]});saveState();closeCategoryDelete();render()}
document.getElementById("closeCategoryDelete").addEventListener("click",closeCategoryDelete);document.getElementById("cancelCategoryDelete").addEventListener("click",closeCategoryDelete);document.getElementById("deleteCategoryMonth").addEventListener("click",deleteCategoryForMonth);document.getElementById("deleteCategoryAll").addEventListener("click",deleteCategoryForAllMonths);categoryDeleteBackdrop.addEventListener("click",e=>{if(e.target===categoryDeleteBackdrop)closeCategoryDelete()});
