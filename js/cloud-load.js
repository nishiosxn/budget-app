// V2.5.1 — chargement Supabase vers l'état de session + baseline en mémoire
// Use bounded, ordered pages rather than silently truncating at the API row cap.
async function cloudReadAllRows(table,household,columns="*"){
 const pageSize=500,rows=[],seen=new Set();let total=null;
 const keys=table==="account_opening_balances"?["month","owner_slot"]:["id"];
 for(let offset=0;;){
  let query=cloudClient.from(table).select(columns,{count:"exact"}).eq("household_id",household);
  for(const key of keys)query=query.order(key);
  const res=await query.range(offset,offset+pageSize-1);
  if(res.error)throw res.error;
  if(!Array.isArray(res.data)||!Number.isSafeInteger(res.count)||res.count<0||(total!==null&&res.count!==total))throw Error("Lecture cloud instable, réessaie.");
  total=res.count;
  for(const row of res.data){const key=JSON.stringify(keys.map(k=>row[k]));if(seen.has(key))throw Error("Page cloud dupliquée, réessaie.");seen.add(key);rows.push(row);}
  offset+=res.data.length;
  if(offset===total)return {data:rows,error:null};
  if(offset>total||!res.data.length)throw Error("Lecture cloud incomplète, réessaie.");
 }
}
async function cloudLoadState(){
 if(!activeHouseholdId)throw new Error("Aucun foyer actif.");
 const householdId=activeHouseholdId,actor=cloudSession?.user?.id,initialState=state,digest=cloudSyncDigest();
 setCloudStatus("Chargement du cloud…","syncing");
 const [householdRes,categoriesRes,budgetsRes,transactionsRes,recurrencesRes,openingBalancesRes]=await Promise.all([
  cloudClient.from("households").select("*").eq("id",householdId).single(),
  ...["categories","budgets","transactions","recurrences"].map(table=>cloudReadAllRows(table,householdId)),
  cloudReadAllRows("account_opening_balances",householdId)
 ]);
 if(householdRes.error)throw householdRes.error;
 // A refresh begun before a local edit, logout or household switch cannot
 // replace that newer session state. The sync engine will retry via its merge.
 if(householdId!==activeHouseholdId||actor!==cloudSession?.user?.id||initialState!==state||digest!==cloudSyncDigest()){
  const error=new Error("Le contexte cloud a changé pendant la lecture.");error.code="CLOUD_LOAD_STALE";throw error;
 }
 const household=householdRes.data;
 const selectedMonth=state.selectedMonth||currentMonthLabel();
 const next=seedState();
 next.onboardingComplete=true;
 next.selectedMonth=selectedMonth;
 next.household=normalizeHousehold({
  name:household.name,
  personB:household.person_b_label,
  personA:household.person_a_label,
  mode:household.household_mode
 });
 const categoryRows=(categoriesRes.data||[]).slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const createdMonths=categoryRows.map(row=>String(row.created_from||"").slice(0,7)).filter(key=>/^\d{4}-\d{2}$/.test(key)).sort();
 next.createdMonth=createdMonths[0]||monthKey(selectedMonth);
 const idMap=cloudCategoriesToLocal(categoryRows,next);
 const allBudgetRows=budgetsRes.data||[];
 const allTransactionRows=(transactionsRes.data||[]).slice().sort((a,b)=>String(a.transaction_date).localeCompare(String(b.transaction_date)));
 const allRecurrenceRows=(recurrencesRes.data||[]).slice().sort((a,b)=>String(a.start_month).localeCompare(String(b.start_month)));
 if(typeof loadAccountOpeningBalanceRows==="function")loadAccountOpeningBalanceRows(openingBalancesRes.data||[]);
 applyCloudBudgets(allBudgetRows.filter(row=>!row.archived_at),idMap,next);
 next.transactions=[
  ...cloudTransactionsToLocal(allTransactionRows.filter(row=>!row.archived_at),idMap),
  ...cloudRecurrencesToLocal(allRecurrenceRows.filter(row=>!row.archived_at),idMap)
 ];

 cloudApplyingRemote=true;
 try{
  state=normalizeState(next);
  saveState();
  reloadUiFromState();
 }finally{cloudApplyingRemote=false}
 const index=cloudHouseholds.findIndex(item=>item.id===household.id);
 if(index>=0)cloudHouseholds[index]=household;else cloudHouseholds.push(household);
 updateCloudHouseholdUi();
 if(typeof cloudCaptureRemoteBaseline==="function")cloudCaptureRemoteBaseline({
  household,
  categories:categoryRows,
  budgets:allBudgetRows,
  transactions:allTransactionRows,
  recurrences:allRecurrenceRows
 });
 if(typeof setCloudSyncedBaseline==="function")setCloudSyncedBaseline();
 if(typeof clearCurrentCloudDataCache==="function")clearCurrentCloudDataCache();
 if(typeof cloudClearConflict==="function")cloudClearConflict();
 setCloudStatus("Synchronisé","ok");
 return state;
}
