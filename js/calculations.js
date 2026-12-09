// V2.3 — règles métier et calculs mensuels
function planStoreForType(type){return type==="income"?(state.incomePlanChanges=state.incomePlanChanges||{}):(state.expensePlanChanges=state.expensePlanChanges||{})}
function planForCategoryAtKey(c,key,type="expense"){
 const record=planStoreForType(type)[c.id]||{},forward=record.forward||{},month=record.month||{};let budget=Number(c.budget)||0,owner=c.owner||"common";
 const latest=Object.keys(forward).filter(k=>k<=key).sort().pop();if(latest){const v=forward[latest]||{};if(Number.isFinite(Number(v.budget)))budget=Number(v.budget);if(v.owner)owner=v.owner}
 const exact=month[key];if(exact){if(Number.isFinite(Number(exact.budget)))budget=Number(exact.budget);if(exact.owner)owner=exact.owner}
 return {budget,owner}
}
function planForCategory(c,label=state.selectedMonth,type="expense"){return planForCategoryAtKey(c,monthKey(label),type)}
function categoryView(c,type="expense",label=state.selectedMonth){return {...c,...planForCategory(c,label,type)}}
function setCategoryPlan(id,type,budget,owner,scope="forward"){
 const c=(type==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES).find(x=>x.id===id);if(!c)return;const key=monthKey(state.selectedMonth),store=planStoreForType(type),record=store[id]||(store[id]={forward:{},month:{}});record.forward=record.forward||{};record.month=record.month||{};
 const value={budget:Math.max(0,moneyToCents(budget)/100),owner:owner||"common"};
 if(scope==="month")record.month[key]=value;else{record.forward[key]=value;delete record.month[key]}
}
function categoryCreatedFrom(id,type="expense"){const c=(type==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES).find(x=>x.id===id);return c?.createdFrom||state.createdMonth||monthKey(state.selectedMonth)}
function isCategoryVisible(id,label=state.selectedMonth,type="expense"){const key=monthKey(label),globalDeleted=type==="income"?(state.deletedIncomeCategoriesGlobal||[]):(state.deletedCategoriesGlobal||[]),monthDeleted=type==="income"?(state.deletedIncomeCategoryMonths?.[key]||[]):(state.deletedCategoryMonths?.[key]||[]);return key>=categoryCreatedFrom(id,type)&&!globalDeleted.includes(id)&&!monthDeleted.includes(id)}
function householdCategoryVisible(c){return !householdIsSolo()||c.owner!=="A"}
function visibleExpenseCategories(label=state.selectedMonth){return EXPENSE_CATEGORIES.filter(c=>!c.saving&&isCategoryVisible(c.id,label,"expense")).map(c=>categoryView(c,"expense",label)).filter(householdCategoryVisible)}
function visibleSavingCategories(label=state.selectedMonth){return EXPENSE_CATEGORIES.filter(c=>c.saving&&isCategoryVisible(c.id,label,"expense")).map(c=>categoryView(c,"expense",label)).filter(householdCategoryVisible)}
function visibleIncomeCategories(label=state.selectedMonth){return INCOME_CATEGORIES.filter(c=>isCategoryVisible(c.id,label,"income")).map(c=>categoryView(c,"income",label)).filter(householdCategoryVisible)}
function recurringOccurrenceDate(t,key){const raw=String(t.date||"");const day=Math.max(1,Math.min(31,Number(raw.slice(8,10))||1)),[y,m]=key.split("-").map(Number),last=new Date(y,m,0).getDate();return `${key}-${String(Math.min(day,last)).padStart(2,"0")}`}
function previousMonthKey(key){const [y,m]=key.split("-").map(Number),d=new Date(y,m-2,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`}
function recurringSeriesId(t){return t?.seriesId||t?.id||""}
function recurringRoot(sourceId){return state.transactions.find(t=>t.id===sourceId&&t.scope==="forward")||null}
function recurringSeriesRootsFromSource(sourceId){const root=recurringRoot(sourceId);if(!root)return[];const seriesId=recurringSeriesId(root);return state.transactions.filter(t=>t.scope==="forward"&&recurringSeriesId(t)===seriesId)}
function transactionsForMonthKey(key){return state.transactions.flatMap(t=>{const start=String(t.date||"").slice(0,7);if(t.scope==="forward"){if(!start||start>key||(t.endMonth&&key>t.endMonth)||(t.excludedMonths||[]).includes(key))return[];const override=t.overrides?.[key]||{};return[{...t,...override,id:`${t.id}@${key}`,sourceId:t.id,seriesId:recurringSeriesId(t),date:recurringOccurrenceDate(t,key),recurringOccurrence:true}]}return start===key?[t]:[]})}
function getMonthTransactions(){return transactionsForMonthKey(monthKey(state.selectedMonth))}
const LEGACY_CATEGORY_DEFS={"extra-1":{id:"extra-1",name:"Revenu supplémentaire 1",owner:"common",legacy:true,type:"income"},"extra-2":{id:"extra-2",name:"Revenu supplémentaire 2",owner:"common",legacy:true,type:"income"},"expense-1":{id:"expense-1",name:"Dépense 1",owner:"common",section:"Vie courante",legacy:true,type:"expense"},"expense-2":{id:"expense-2",name:"Dépense 2",owner:"common",section:"Vie courante",legacy:true,type:"expense"},"expense-3":{id:"expense-3",name:"Dépense 3",owner:"common",section:"Vie courante",legacy:true,type:"expense"},"expense-4":{id:"expense-4",name:"Dépense 4",owner:"common",section:"Vie courante",legacy:true,type:"expense"}};
function catById(id,type){return (type==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES).find(c=>c.id===id)||(LEGACY_CATEGORY_DEFS[id]?.type===type?LEGACY_CATEGORY_DEFS[id]:null)}
// State, imports and Supabase keep euro amounts. Calculation boundaries use cents.
function moneyToCents(value){
 const amount=Number(value)||0;
 const cents=Math.round((Math.abs(amount)+Number.EPSILON)*100);
 return Number.isSafeInteger(cents)?Math.sign(amount)*cents:0;
}
function sum(list){return list.reduce((total,value)=>total+value,0)}
function sumMoney(list){return sum(list.map(moneyToCents))/100}
function totalsByCategoryAtKey(type,key){
 const cents=new Map();
 for(const t of transactionsForMonthKey(key)){
  if(t.type===type)cents.set(t.category,(cents.get(t.category)||0)+moneyToCents(t.amount));
 }
 return Object.fromEntries([...cents].map(([id,value])=>[id,value/100]));
}
function totalsByCategory(type){return totalsByCategoryAtKey(type,monthKey(state.selectedMonth))}
function splitHouseholdCents(owner,cents,solo){
 if(owner==="A")return {A:cents,B:0};
 if(owner==="B"||solo)return {A:0,B:cents};
 // A and B are persisted household-member slot IDs. For equal weights, A
 // wins the tie. Reversals mirror the positive allocation exactly.
 const half=Math.trunc(cents/2);
 return {A:cents-half,B:half};
}
function shareAmount(owner,amount,person){
 return splitHouseholdCents(owner,moneyToCents(amount),normalizeHousehold(state.household).mode==="solo")[person]/100;
}
function transactionOwner(t){if(t.owner)return t.owner;const c=catById(t.category,t.type);if(!c)return "common";return planForCategoryAtKey(c,String(t.date||"").slice(0,7)||monthKey(state.selectedMonth),t.type).owner||"common"}
function actualForCategoryAtMonth(id,key,type="expense"){
 return sumMoney(transactionsForMonthKey(key).filter(t=>t.type===type&&t.category===id).map(t=>t.amount));
}
function cumulativeCategoryActual(id,type="expense",throughLabel=state.selectedMonth){
 const key=monthKey(throughLabel);
 return sumMoney(MONTHS.map(monthKey).filter(month=>month<=key).map(month=>actualForCategoryAtMonth(id,month,type)));
}
// Group saving categories by beneficiary, not by the payer of each operation.
// Archived categories with recorded amounts remain included; shared goals stay separate.
function savingCategoryGroups(label=state.selectedMonth,expMap=totalsByCategoryAtKey("expense",monthKey(label))){
 const solo=householdIsSolo(),visible=visibleSavingCategories(label),plans=new Map(visible.map(c=>[c.id,c]));
 const groups=["B",...(solo?[]:["A","common"])].map(slot=>({slot,ids:[],planned:0,actual:0}));
 for(const c of EXPENSE_CATEGORIES.filter(c=>c.saving)){
  const plan=plans.get(c.id),actual=moneyToCents(expMap[c.id]||0);
  if(!plan&&!actual)continue;
  const owner=c.id==="saving-b"?"B":c.id==="saving-a"?"A":(plan||categoryView(c,"expense",label)).owner;
  const slot=solo?"B":owner==="A"||owner==="B"?owner:"common";
  const group=groups.find(g=>g.slot===slot);
  group.ids.push(c.id);group.planned+=moneyToCents(plan?.budget||0);group.actual+=actual;
 }
 return groups.filter(g=>g.slot!=="common"||g.ids.length).map(g=>({...g,planned:g.planned/100,actual:g.actual/100}));
}
function cumulativeSavingGroups(label=state.selectedMonth){
 const key=monthKey(label),totals={A:0,B:0,common:0};
 for(const month of MONTHS.filter(m=>monthKey(m)<=key)){
  for(const g of savingCategoryGroups(month))totals[g.slot]+=moneyToCents(g.actual);
 }
 return Object.fromEntries(Object.entries(totals).map(([slot,cents])=>[slot,cents/100]));
}
function metricsForMonth(label=state.selectedMonth){
 const key=monthKey(label),tx=transactionsForMonthKey(key);
 const solo=normalizeHousehold(state.household).mode==="solo";
 const incomeMap=new Map(),expenseMap=new Map();
 const income={A:0,B:0},expense={A:0,B:0},saving={A:0,B:0};
 for(const t of tx){
  const cents=moneyToCents(t.amount),parts=splitHouseholdCents(transactionOwner(t),cents,solo);
  const isIncome=t.type==="income",map=isIncome?incomeMap:expenseMap;
  const total=isIncome?income:catById(t.category,"expense")?.saving?saving:expense;
  map.set(t.category,(map.get(t.category)||0)+cents);
  total.A+=parts.A;
  total.B+=parts.B;
 }
 const incMap=Object.fromEntries([...incomeMap].map(([id,cents])=>[id,cents/100]));
 const expMap=Object.fromEntries([...expenseMap].map(([id,cents])=>[id,cents/100]));
 const restA=income.A-expense.A-saving.A,restB=income.B-expense.B-saving.B;
 const plannedIncome=sum(visibleIncomeCategories(label).map(c=>moneyToCents(c.budget)));
 const plannedExpense=sum(visibleExpenseCategories(label).map(c=>moneyToCents(c.budget)));
 const plannedSaving=sum(visibleSavingCategories(label).map(c=>moneyToCents(c.budget)));
 const openingA=moneyToCents(typeof accountOpeningBalanceFor==="function"?accountOpeningBalanceFor(label,"A"):0);
 const openingB=moneyToCents(typeof accountOpeningBalanceFor==="function"?accountOpeningBalanceFor(label,"B"):0);
 const savingGroups=savingCategoryGroups(label,expMap);
 const savingCumulative=cumulativeSavingGroups(label);
 const openingADefined=typeof accountOpeningBalanceDefined==="function"&&accountOpeningBalanceDefined(label,"A");
 const openingBDefined=typeof accountOpeningBalanceDefined==="function"&&accountOpeningBalanceDefined(label,"B");
 return {
  label,key,tx,incMap,expMap,
  income:(income.A+income.B)/100,expense:(expense.A+expense.B)/100,saving:(saving.A+saving.B)/100,
  balance:(restA+restB)/100,plannedIncome:plannedIncome/100,plannedExpense:plannedExpense/100,
  plannedSaving:plannedSaving/100,plannedBalance:(plannedIncome-plannedExpense-plannedSaving)/100,
  incomeB:income.B/100,incomeA:income.A/100,expenseB:expense.B/100,expenseA:expense.A/100,
  savingBShare:saving.B/100,savingAShare:saving.A/100,restB:restB/100,restA:restA/100,
  openingB:openingB/100,openingA:openingA/100,openingBDefined,openingADefined,
  accountBalanceB:(openingB+restB)/100,accountBalanceA:(openingA+restA)/100,
  savingGroups,savingCumulative,
  savingsB:savingCumulative.B,savingsA:savingCumulative.A,
  savingsBMonth:savingGroups.find(g=>g.slot==="B")?.actual||0,savingsAMonth:savingGroups.find(g=>g.slot==="A")?.actual||0
 };
}
function metrics(){return metricsForMonth(state.selectedMonth)}
