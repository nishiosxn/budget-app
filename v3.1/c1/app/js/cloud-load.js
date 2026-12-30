// V2.5.1 — chargement Supabase vers l'état de session + baseline en mémoire
async function cloudLoadState({initial=false,afterPush=false,expectedDigest=null}={}){
 const ctx=cloudContext();
 cloudAssertContext(ctx);
 const startDigest=cloudSyncDigest();
 if(expectedDigest!==null&&startDigest!==expectedDigest)return null;
 if(!afterPush&&cloudHasPendingChanges()){queueCloudSync();return null}
 if(!afterPush&&cloudPushInProgress)return null;
 if(typeof cloudOpeningWriteInProgress!=="undefined"&&cloudOpeningWriteInProgress)return null;
 const openingRevision=typeof cloudOpeningRevision==="undefined"?0:cloudOpeningRevision;
 const request=++cloudLoadSequence;
 setCloudStatus("Chargement du cloud…","syncing");
 const householdRequest=cloudClient.from("households").select("*").eq("id",ctx.household).single();
 const [householdRes,categoryRowsRaw,budgetRowsRaw,transactionRowsRaw,recurrenceRowsRaw,openingRows]=await Promise.all([
  householdRequest,...["categories","budgets","transactions","recurrences","account_opening_balances"].map(table=>cloudReadAllRows(table,ctx))
 ]);
 cloudAssertContext(ctx);
 if(householdRes.error)throw householdRes.error;
 if(householdRes.data?.id!==ctx.household)throw new Error("Foyer cloud incohérent.");
 // A read is only allowed to replace a still-current, unchanged session.
 // In particular, never overwrite edits made while a network request was pending.
 const openingChanged=typeof cloudOpeningRevision!=="undefined"&&(cloudOpeningWriteInProgress||cloudOpeningRevision!==openingRevision);
 if(request!==cloudLoadSequence||cloudSyncDigest()!==startDigest||openingChanged||!afterPush&&cloudPushInProgress){
  if(cloudSyncReady&&cloudSyncDigest()!==cloudLastSyncedDigest)queueCloudSync();
  return null;
 }
 if(!initial&&!afterPush&&cloudHasPendingChanges()){queueCloudSync();return null}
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
 const categoryRows=categoryRowsRaw.slice().sort((a,b)=>(Number(a.sort_order)||0)-(Number(b.sort_order)||0)||String(a.id).localeCompare(String(b.id)));
 const createdMonths=categoryRows.map(row=>String(row.created_from||"").slice(0,7)).filter(key=>/^\d{4}-\d{2}$/.test(key)).sort();
 next.createdMonth=createdMonths[0]||monthKey(selectedMonth);
 const idMap=cloudCategoriesToLocal(categoryRows,next);
 const allBudgetRows=budgetRowsRaw.slice().sort((a,b)=>String(a.month).localeCompare(String(b.month)));
 const allTransactionRows=transactionRowsRaw.slice().sort((a,b)=>String(a.transaction_date).localeCompare(String(b.transaction_date)));
 const allRecurrenceRows=recurrenceRowsRaw.slice().sort((a,b)=>String(a.start_month).localeCompare(String(b.start_month)));
 const remoteSnapshot=cloudBuildRemoteSnapshot({household,categories:categoryRows,budgets:allBudgetRows,transactions:allTransactionRows,recurrences:allRecurrenceRows});
 applyCloudBudgets(allBudgetRows.filter(row=>!row.archived_at),idMap,next);
 next.transactions=[
  ...cloudTransactionsToLocal(allTransactionRows.filter(row=>!row.archived_at),idMap),
  ...cloudRecurrencesToLocal(allRecurrenceRows.filter(row=>!row.archived_at),idMap)
 ];

 const ids=next.transactions.map(t=>t.id);
 if(new Set(ids).size!==ids.length)throw new Error("Identifiants d’opérations distantes dupliqués.");
 cloudApplyingRemote=true;
 try{
  if(typeof loadAccountOpeningBalanceRows==="function")loadAccountOpeningBalanceRows(openingRows);
  state=normalizeState(next);
  saveState();
  reloadUiFromState();
 }finally{cloudApplyingRemote=false}
 const index=cloudHouseholds.findIndex(item=>item.id===household.id);
 if(index>=0)cloudHouseholds[index]=household;else cloudHouseholds.push(household);
 updateCloudHouseholdUi();
 if(typeof cloudCaptureRemoteBaseline==="function")cloudCaptureRemoteBaseline(remoteSnapshot);
 if(typeof setCloudSyncedBaseline==="function")setCloudSyncedBaseline();
 if(typeof clearCurrentCloudDataCache==="function")clearCurrentCloudDataCache();
 if(typeof cloudClearConflict==="function")cloudClearConflict();
 setCloudStatus("Synchronisé","ok");
 return state;
}
