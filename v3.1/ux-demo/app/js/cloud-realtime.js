// V2.5.1 — Realtime cloud continu avec reprise explicite en cas d’erreur
let cloudRealtimeChannel=null;
let cloudRealtimeTimer=null;

function cloudReconcileScope(){
 return cloudSyncReady&&cloudSession?.user?.id&&activeHouseholdId?JSON.stringify([cloudSession.user.id,activeHouseholdId]):null;
}
const cloudReconciler=createSmartBudgetCloudReconciler({
 scope:cloudReconcileScope,online:()=>navigator.onLine,conflict:()=>!!cloudSyncConflict,
 busy:()=>cloudPushInProgress,dirty:()=>cloudUnsyncedSession||cloudSyncDigest()!==cloudLastSyncedDigest,
 digest:()=>cloudSyncDigest(),
 flush:()=>cloudFlushPendingSync({wait:true}),
 load:(digest,scope)=>cloudLoadState({expectedDigest:digest,expectedScope:scope})
});
function stopCloudRealtime(){
 clearTimeout(cloudRealtimeTimer);
 cloudRealtimeTimer=null;
 cloudReconciler.reset();
 if(cloudRealtimeChannel&&cloudClient)cloudClient.removeChannel(cloudRealtimeChannel);
 cloudRealtimeChannel=null;
}
function cloudScheduleReconcileRetry(){
 if(cloudRealtimeTimer!==null||!cloudReconcileScope()||!navigator.onLine)return;
 cloudRealtimeTimer=setTimeout(()=>{cloudRealtimeTimer=null;void cloudReconcileRemote(false)},350);
}
async function cloudReconcileRemote(request=true){
 const scope=cloudReconcileScope();
 if(!scope)return "inactive";
 const outcome=await (request?cloudReconciler.request():cloudReconciler.resume());
 if(scope!==cloudReconcileScope())return "inactive";
 if(outcome==="busy"||outcome==="pending")cloudScheduleReconcileRetry();
 if(outcome==="conflict")setCloudStatus("Conflit de synchronisation · action requise","error");
 if(outcome==="error")setCloudStatus("Erreur de synchronisation · réessayer","error");
 window.dispatchEvent(new CustomEvent("smart-budget:reconcile",{detail:{scope,outcome}}));
 return outcome;
}
function scheduleCloudRealtimeReload(){
 // Retain every event, including while a local push is underway.
 void cloudReconcileRemote(true);
}
function startCloudRealtime(){
 stopCloudRealtime();
 if(!cloudClient||!activeHouseholdId)return;
 const scope=JSON.stringify([cloudSession?.user?.id,activeHouseholdId]);
 const event=()=>{if(cloudReconcileScope()===scope)scheduleCloudRealtimeReload()};
 const householdFilter=`id=eq.${activeHouseholdId}`;
 const memberFilter=`household_id=eq.${activeHouseholdId}`;
 cloudRealtimeChannel=cloudClient.channel(`household-${activeHouseholdId}`)
  .on("postgres_changes",{event:"*",schema:"public",table:"households",filter:householdFilter},event)
  .on("postgres_changes",{event:"*",schema:"public",table:"household_members",filter:memberFilter},event)
  .on("postgres_changes",{event:"*",schema:"public",table:"categories",filter:memberFilter},event)
  .on("postgres_changes",{event:"*",schema:"public",table:"budgets",filter:memberFilter},event)
  .on("postgres_changes",{event:"*",schema:"public",table:"transactions",filter:memberFilter},event)
  .on("postgres_changes",{event:"*",schema:"public",table:"recurrences",filter:memberFilter},event)
  .on("postgres_changes",{event:"*",schema:"public",table:"account_opening_balances",filter:memberFilter},event)
  .subscribe(status=>{
   if(JSON.stringify([cloudSession?.user?.id,activeHouseholdId])!==scope)return;
   if(status==="SUBSCRIBED"){
    if(typeof cloudSyncConflict!=="undefined"&&cloudSyncConflict)setCloudStatus("Conflit de synchronisation · action requise","error");
    else if(cloudSyncReady)scheduleCloudRealtimeReload();
   }else if(["CHANNEL_ERROR","TIMED_OUT","CLOSED"].includes(status)){
    setCloudStatus("Realtime interrompu · réessayer","error");
   }
  });
}


window.addEventListener("focus",()=>{if(cloudReconcileScope()&&navigator.onLine)void cloudReconcileRemote(true)});
window.addEventListener("online",()=>{if(cloudReconcileScope())void cloudReconcileRemote(true)});
