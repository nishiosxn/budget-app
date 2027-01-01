// V2.9 — paramètres, sauvegarde complète et synchronisation cloud
const settingsBackdrop=document.getElementById("settingsBackdrop");
const settingsHouseholdName=document.getElementById("settingsHouseholdName");
const settingsPersonB=document.getElementById("settingsPersonB");
const settingsPersonA=document.getElementById("settingsPersonA");
const settingsPersonAField=document.getElementById("settingsPersonAField");
const settingsPersonBLabel=document.getElementById("settingsPersonBLabel");
const settingsModeButtons=[...document.querySelectorAll("[data-household-mode]")];
let settingsHouseholdMode="couple";
const settingsAppearancePicker=document.getElementById("settingsAppearancePicker");
const saveAppearanceBtn=document.getElementById("saveAppearanceBtn");
let settingsAppearanceDraft=null;
let settingsAppearanceOriginal=null;
let settingsAppearanceSaved=true;

function setSettingsHouseholdMode(mode){
 settingsHouseholdMode=mode==="solo"?"solo":"couple";
 settingsModeButtons.forEach(button=>{
  const active=button.dataset.householdMode===settingsHouseholdMode;
  button.classList.toggle("active",active);
  button.setAttribute("aria-pressed",String(active));
 });
 if(settingsPersonAField)settingsPersonAField.hidden=settingsHouseholdMode==="solo";
 if(settingsPersonBLabel)settingsPersonBLabel.textContent=settingsHouseholdMode==="solo"?"VOTRE NOM":"PERSONNE 1";
}
settingsModeButtons.forEach(button=>button.addEventListener("click",()=>setSettingsHouseholdMode(button.dataset.householdMode)));

function fillHouseholdSettings(){
 const household=normalizeHousehold(state.household);
 settingsHouseholdName.value=household.name;
 settingsPersonB.value=household.personB;
 settingsPersonA.value=household.personA;
 setSettingsHouseholdMode(household.mode);
}
function bindSettingsCustomPicker(){
 if(!settingsAppearancePicker||typeof bindAppearanceCustomPicker!=="function")return;
 bindAppearanceCustomPicker(
  settingsAppearancePicker,
  ()=>settingsAppearanceDraft||currentUserAppearance(),
  (next,options={})=>previewSettingsAppearance(next,options)
 );
}
function fillAppearanceSettings(){
 if(typeof currentUserAppearance!=="function"||!settingsAppearancePicker)return;
 settingsAppearanceDraft=currentUserAppearance();
 settingsAppearanceOriginal={...settingsAppearanceDraft};
 settingsAppearanceSaved=true;
 settingsAppearancePicker.innerHTML=appearancePickerMarkup("settings",settingsAppearanceDraft);
 bindSettingsCustomPicker();
}
function previewSettingsAppearance(next,{render=true,apply=true}={}){
 if(!settingsAppearanceDraft)return;
 settingsAppearanceDraft=normalizeUserAppearance(next);
 settingsAppearanceSaved=false;
 if(apply)applyUserAppearance(settingsAppearanceDraft);
 if(render&&settingsAppearancePicker){
  settingsAppearancePicker.innerHTML=appearancePickerMarkup("settings",settingsAppearanceDraft);
  bindSettingsCustomPicker();
 }
}
settingsAppearancePicker?.addEventListener("click",event=>{
 const button=event.target.closest("[data-appearance-color],[data-appearance-font],[data-appearance-custom-toggle]");
 if(!button||!settingsAppearanceDraft)return;
 const next=appearanceFromPickerEvent(button,settingsAppearanceDraft);
 previewSettingsAppearance(next,{render:false});
 if(typeof syncAppearancePickerUi==="function"){
  syncAppearancePickerUi(settingsAppearancePicker,next,{customOpen:!!button.closest("[data-appearance-custom-toggle]")||next.color==="custom"});
 }
});
saveAppearanceBtn?.addEventListener("click",async()=>{
 if(!settingsAppearanceDraft)return;
 saveAppearanceBtn.disabled=true;
 try{
  settingsAppearanceDraft=await saveUserAppearance(settingsAppearanceDraft);
  settingsAppearanceOriginal={...settingsAppearanceDraft};
  settingsAppearanceSaved=true;
  settingsAppearancePicker.innerHTML=appearancePickerMarkup("settings",settingsAppearanceDraft);
  bindSettingsCustomPicker();
  showUndoToast("Apparence enregistrée");
 }catch(error){
  console.error("Appearance save",error);
  alert("Impossible d’enregistrer l’apparence pour le moment.");
 }finally{saveAppearanceBtn.disabled=false}
});
function openSettings(){
 fillHouseholdSettings();
 fillAppearanceSettings();
 if(typeof updateCloudAccountUi==="function")updateCloudAccountUi();
 if(typeof updateCloudHouseholdUi==="function")updateCloudHouseholdUi();
 window.SmartBudgetPolish?.openSettings();
}
function closeSettings(){
 if(typeof cancelAppearanceCustomPicker==="function")cancelAppearanceCustomPicker(settingsAppearancePicker);
 if(!settingsAppearanceSaved&&settingsAppearanceOriginal)applyUserAppearance(settingsAppearanceOriginal);
 settingsAppearanceDraft=null;
 settingsAppearanceOriginal=null;
 settingsAppearanceSaved=true;
 window.SmartBudgetPolish?.closeSettings();
}
document.getElementById("settingsBtn").addEventListener("click",openSettings);
document.getElementById("closeSettings").addEventListener("click",closeSettings);


function reloadUiFromState(){
 applyCategoryState();ensureMonthAvailable(state.selectedMonth);
 MONTHS.forEach(label=>{if(![...monthSelect.options].some(o=>o.value===label)){const o=document.createElement("option");o.value=label;o.textContent=label;monthSelect.appendChild(o)}});
 rebuildCustomSelect(monthSelect);monthSelect.value=state.selectedMonth;syncCustomSelect(monthSelect);
 trackingYear=Number(monthKey(state.selectedMonth).slice(0,4));syncHouseholdUi();updateMonthNav();render()
}
function backupCloudConnected(){return !!(typeof cloudClient!=="undefined"&&cloudClient&&typeof cloudSession!=="undefined"&&cloudSession)}
function installPreparedState(next){
 if(backupCloudConnected())throw new Error("Restauration cloud : procédure isolée requise. Aucune donnée remplacée.");
 state=normalizeState(cloneData(next));state.onboardingComplete=true;saveState();reloadUiFromState();
}
function isPlainObject(v){return !!v&&typeof v==="object"&&!Array.isArray(v)}
function backupDateValid(value,monthOnly=false){
 if(typeof value!=="string"||!(monthOnly?/^\d{4}-(0[1-9]|1[0-2])$/:/^\d{4}-\d{2}-\d{2}$/).test(value))return false;
 const iso=monthOnly?value+"-01":value,date=new Date(iso+"T00:00:00Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso;
}
function backupAmountValid(value){
 if(typeof value!=="number"&&typeof value!=="string"||typeof value==="string"&&!/^-?\d+(?:\.\d{1,2})?$/.test(value))return false;
 const n=Number(value);
 return Number.isFinite(n)&&Math.abs(n)<=9999999999.99&&Math.abs(n*100-Math.round(n*100))<.001;
}
function backupSafeKeys(value,depth=0){
 if(depth>40)throw new Error("Sauvegarde trop imbriquée.");
 if(value&&typeof value==="object")for(const [key,item] of Object.entries(value)){
  if(["__proto__","prototype","constructor"].includes(key))throw new Error("Clé de sauvegarde interdite.");
  backupSafeKeys(item,depth+1);
 }
}
function validateTransactions(list){
 if(!Array.isArray(list))return false;
 const ownerOk=o=>o==null||["common","B","A"].includes(o);
 const ids=new Set();
 return list.every(t=>{
  if(!isPlainObject(t)||typeof t.id!=="string"||!t.id.trim()||ids.has(t.id)||!["income","expense"].includes(t.type)||typeof t.category!=="string"||!t.category.trim()||!backupAmountValid(t.amount)||!backupDateValid(t.date)||!ownerOk(t.owner)||t.scope!=null&&t.scope!=="forward")return false;
  ids.add(t.id);
  if(t.excludedMonths!=null&&(!Array.isArray(t.excludedMonths)||!t.excludedMonths.every(m=>backupDateValid(monthKey(m),true))))return false;
  if(t.overrides!=null&&(!isPlainObject(t.overrides)||!Object.entries(t.overrides).every(([m,v])=>backupDateValid(monthKey(m),true)&&isPlainObject(v)&&(v.amount==null||backupAmountValid(v.amount)))))return false;
  return true;
 })
}
function validateV5State(candidate){
 return isPlainObject(candidate)&&Number(candidate.schemaVersion)>=5&&typeof candidate.selectedMonth==="string"&&validateTransactions(candidate.transactions)&&Array.isArray(candidate.baseIncomeCategories)&&Array.isArray(candidate.baseExpenseCategories)
}
function validateLegacyState(candidate){
 if(!isPlainObject(candidate)||!Array.isArray(candidate.transactions)||typeof candidate.selectedMonth!=="string"||!validateTransactions(candidate.transactions))return false;
 for(const key of ["customExpenseCategories","customIncomeCategories","deletedCategoriesGlobal","deletedIncomeCategoriesGlobal"]){if(candidate[key]!=null&&!Array.isArray(candidate[key]))return false}
 for(const key of ["categoryBudgets","incomeBudgets","categoryOwners","incomeCategoryOwners","categoryNames","incomeCategoryNames","expensePlanChanges","incomePlanChanges","deletedCategoryMonths","deletedIncomeCategoryMonths"]){if(candidate[key]!=null&&!isPlainObject(candidate[key]))return false}
 return true
}
function legacyCreatedMonth(candidate){
 const months=(candidate.transactions||[]).map(t=>String(t.date||"").slice(0,7)).filter(value=>/^\d{4}-\d{2}$/.test(value)).sort();
 return months[0]||monthKey(candidate.selectedMonth||currentMonthLabel())
}
function inferLegacyPerson(candidate,profile,owner,fallback){
 const list=Array.isArray(profile?.incomeCategories)?profile.incomeCategories:[];
 const item=list.find(c=>c.owner===owner&&/salaire/i.test(String(c.name||"")))||list.find(c=>c.owner===owner);
 if(!item)return fallback;
 const effective=(candidate.incomeCategoryNames?.[item.id]||item.name||"").trim();
 const stripped=effective.replace(/^salaire\s+/i,"").replace(/^revenu supplémentaire\s+/i,"").trim();
 return stripped&&stripped.length<=40?stripped:fallback
}
function buildLegacyV5State(candidate,profile){
 if(!validateLegacyState(candidate)||!Array.isArray(profile?.incomeCategories)||!Array.isArray(profile?.expenseCategories))throw new Error("legacy-format");
 const createdMonth=legacyCreatedMonth(candidate),next=cloneData(candidate);
 next.schemaVersion=5;next.onboardingComplete=true;next.createdMonth=createdMonth;
 next.baseIncomeCategories=profile.incomeCategories.map(c=>({...cloneData(c),createdFrom:c.createdFrom||createdMonth}));
 next.baseExpenseCategories=profile.expenseCategories.map(c=>({...cloneData(c),createdFrom:c.createdFrom||createdMonth}));
 next.household={
  name:"Mon foyer",
  personB:inferLegacyPerson(candidate,profile,"B","Personne 1"),
  personA:inferLegacyPerson(candidate,profile,"A","Personne 2")
 };
 return normalizeState(next)
}
let legacyProfilePromise=null;
function loadLegacyProfile(){
 if(legacyProfilePromise)return legacyProfilePromise;
 legacyProfilePromise=new Promise((resolve,reject)=>{
  const iframe=document.createElement("iframe");iframe.hidden=true;iframe.setAttribute("aria-hidden","true");
  const cleanup=()=>{window.removeEventListener("message",onMessage);iframe.remove()};
  const timer=setTimeout(()=>{cleanup();legacyProfilePromise=null;reject(new Error("legacy-timeout"))},5000);
  function onMessage(event){
   if(event.origin!==location.origin||event.data?.type!=="budget-legacy-profile-v2.2")return;
   clearTimeout(timer);cleanup();resolve(event.data.profile)
  }
  window.addEventListener("message",onMessage);iframe.src=`legacy-profile.html?v=${Date.now()}`;document.body.appendChild(iframe)
 });
 return legacyProfilePromise
}
async function prepareImportedState(candidate){
 if(validateV5State(candidate))return normalizeState(cloneData(candidate));
 if(validateLegacyState(candidate)){const profile=await loadLegacyProfile();return buildLegacyV5State(candidate,profile)}
 throw new Error("format")
}
function validateBackupBalances(rows){
 if(rows===undefined)return null; // Legacy export: absence is not a request to erase balances.
 if(!Array.isArray(rows))throw new Error("Soldes de départ invalides.");
 const keys=new Set();
 return rows.map(row=>{
  if(!isPlainObject(row)||!backupDateValid(row.month,true)||!["A","B"].includes(row.owner_slot)||!backupAmountValid(row.amount))throw new Error("Solde de départ invalide.");
  const key=row.month+"|"+row.owner_slot;
  if(keys.has(key))throw new Error("Solde de départ dupliqué.");
  keys.add(key);return {month:row.month,owner_slot:row.owner_slot,amount:Number(row.amount)};
 });
}
async function readBackupFile(file){
 if(Number(file.size)>32*1024*1024)throw new Error("Sauvegarde trop volumineuse.");
 const parsed=JSON.parse(await file.text());
 backupSafeKeys(parsed);
 const candidate=parsed?.state||parsed;
 const balances=validateBackupBalances(parsed?.accountOpeningBalances);
 const prepared=await prepareImportedState(candidate);
 // Never silently normalize away operations or leave a missing category reference.
 const categories=new Set(["baseIncomeCategories","baseExpenseCategories","customIncomeCategories","customExpenseCategories"].flatMap(k=>(prepared[k]||[]).map(c=>c.id)));
 if(prepared.transactions.length!==candidate.transactions.length||prepared.transactions.some(t=>!categories.has(t.category)))throw new Error("Références de catégories incohérentes.");
 return {state:prepared,accountOpeningBalances:balances};
}
async function readStateFile(file){
 return (await readBackupFile(file)).state
}
async function migrateLegacySource(source){
 const raw=localStorage.getItem(source.key);if(!raw)throw new Error("missing");
 const candidate=JSON.parse(raw),profile=await loadLegacyProfile();
 const next=buildLegacyV5State(candidate,profile);installPreparedState(next);return next
}
function availableLegacySources(){
 return LEGACY_STORAGE_SOURCES.filter(source=>{try{return !!localStorage.getItem(source.key)}catch{return false}})
}

document.getElementById("saveHouseholdBtn").addEventListener("click",()=>{
 const previousMode=normalizeHousehold(state.household).mode;
 state.household=normalizeHousehold({
  name:settingsHouseholdName.value,
  personB:settingsPersonB.value,
  personA:settingsPersonA.value,
  mode:settingsHouseholdMode
 });
 saveState();syncHouseholdUi();render();fillHouseholdSettings();
 showUndoToast(previousMode===state.household.mode?"Foyer enregistré":state.household.mode==="solo"?"Mode seul activé":"Mode à deux activé")
});
document.getElementById("migrateLocalBtn").addEventListener("click",()=>{closeSettings();openOnboarding(true)});

document.getElementById("exportBtn").addEventListener("click",()=>{
 const payload={app:"Budget foyer",version:7,exportedAt:new Date().toISOString(),state,accountOpeningBalances:typeof serializeAccountOpeningBalances==="function"?serializeAccountOpeningBalances():[]};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),a=document.createElement("a");
 a.href=URL.createObjectURL(blob);a.download=`budget-foyer-v2.7-${monthKey(state.selectedMonth)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
});

const importFile=document.getElementById("importFile");
document.getElementById("importBtn").addEventListener("click",()=>importFile.click());
importFile.addEventListener("change",async()=>{
 const file=importFile.files?.[0];if(!file)return;
 try{
  const backup=await readBackupFile(file);
  if(backupCloudConnected()){
   alert("Sauvegarde lisible : "+backup.state.transactions.length+" opérations et "+(backup.accountOpeningBalances?.length??"soldes non inclus")+" soldes de départ. Le foyer cloud n’a pas été modifié. Une restauration isolée et un rapprochement sont nécessaires.");
   return;
  }
  if(!confirm("Importer cette sauvegarde dans la session locale ?"))return;
  installPreparedState(backup.state);
  if(backup.accountOpeningBalances!==null&&typeof replaceAccountOpeningBalancesFromBackup==="function")await replaceAccountOpeningBalancesFromBackup(backup.accountOpeningBalances);
  render();showUndoToast("Sauvegarde importée dans la session locale")
 }catch(error){console.error("Backup import",error);alert("Import refusé : sauvegarde incompatible ou restauration cloud non autorisée.")}
 finally{importFile.value=""}
});

document.getElementById("resetBtn").addEventListener("click",async()=>{
 if(backupCloudConnected()||activeHouseholdId){alert("Réinitialisation du foyer suspendue : une sauvegarde et une procédure de restauration atomique sont nécessaires. Aucune donnée modifiée.");return}
 if(!confirm("Réinitialiser toutes les données budgétaires du foyer V2.9 ? Les comptes, les membres du foyer et ton apparence seront conservés."))return;
 const button=document.getElementById("resetBtn"),household=normalizeHousehold(state.household),selectedMonth=state.selectedMonth;
 button.disabled=true;
 try{
  if(typeof clearAccountOpeningBalances==="function")await clearAccountOpeningBalances();
  const next=seedState();
  next.household=household;
  next.selectedMonth=selectedMonth;
  next.onboardingComplete=true;
  next.deletedIncomeCategoriesGlobal=(next.baseIncomeCategories||[]).map(c=>c.id);
  next.deletedCategoriesGlobal=(next.baseExpenseCategories||[]).map(c=>c.id);
  state=normalizeState(next);
  cloudApplyingRemote=true;
  try{saveState()}finally{cloudApplyingRemote=false}
  reloadUiFromState();
  if(typeof markSetupBuilderPending==="function")markSetupBuilderPending(activeHouseholdId);
  if(typeof cloudPushLocalState==="function")await cloudPushLocalState({force:true});
  closeSettings();
  if(typeof openSetupBuilder==="function")openSetupBuilder();
 }catch(error){
  console.error("Reset V2.9",error);
  alert("La réinitialisation n’a pas pu être terminée. Aucune nouvelle configuration n’a été lancée.");
 }finally{button.disabled=false}
});
