// V2.5.1 — Realtime cloud continu avec reprise explicite en cas d’erreur
let cloudRealtimeChannel=null;
let cloudRealtimeTimer=null;

function stopCloudRealtime(){
 clearTimeout(cloudRealtimeTimer);
 cloudRealtimeTimer=null;
 if(cloudRealtimeChannel&&cloudClient)cloudClient.removeChannel(cloudRealtimeChannel);
 cloudRealtimeChannel=null;
}
function scheduleCloudRealtimeReload(){
 const ctx=cloudContext();
 if(!cloudContextCurrent(ctx))return;
 clearTimeout(cloudRealtimeTimer);
 cloudRealtimeTimer=setTimeout(async()=>{
  cloudRealtimeTimer=null;
  if(!cloudContextCurrent(ctx)||!cloudSyncReady||!navigator.onLine)return;
  if(!cloudReadSyncBaseline()&&typeof setupBuilderNeedsRun==="function"&&setupBuilderNeedsRun(ctx.household))return;
  if(cloudPushInProgress||typeof cloudOpeningWriteInProgress!=="undefined"&&cloudOpeningWriteInProgress){scheduleCloudRealtimeReload();return}
  if(cloudSyncConflict){setCloudStatus("Conflit de synchronisation · action requise","error");return}
  if(cloudHasPendingChanges()){
   setCloudStatus("Modification locale prioritaire…","syncing");
   queueCloudSync();
   return;
  }
  try{
   setCloudStatus("Mise à jour reçue…","syncing");
   await cloudLoadState();
  }catch(error){
   if(!cloudContextCurrent(ctx))return;
   console.error("Cloud realtime reload",error);
   setCloudStatus("Erreur Realtime · réessayer","error");
  }
 },350);
}
function startCloudRealtime(){
 stopCloudRealtime();
 if(!cloudClient||!activeHouseholdId)return;
 const ctx=cloudContext();
 const reload=()=>{if(cloudContextCurrent(ctx))scheduleCloudRealtimeReload()};
 const householdFilter=`id=eq.${activeHouseholdId}`;
 const memberFilter=`household_id=eq.${activeHouseholdId}`;
 cloudRealtimeChannel=cloudClient.channel(`household-${activeHouseholdId}`)
  .on("postgres_changes",{event:"*",schema:"public",table:"households",filter:householdFilter},reload)
  .on("postgres_changes",{event:"*",schema:"public",table:"household_members",filter:memberFilter},reload)
  .on("postgres_changes",{event:"*",schema:"public",table:"categories",filter:memberFilter},reload)
  .on("postgres_changes",{event:"*",schema:"public",table:"budgets",filter:memberFilter},reload)
  .on("postgres_changes",{event:"*",schema:"public",table:"transactions",filter:memberFilter},reload)
  .on("postgres_changes",{event:"*",schema:"public",table:"recurrences",filter:memberFilter},reload)
  .on("postgres_changes",{event:"*",schema:"public",table:"account_opening_balances",filter:memberFilter},reload)
  .subscribe(status=>{
   if(!cloudContextCurrent(ctx))return;
   if(status==="SUBSCRIBED"){
    if(typeof cloudSyncConflict!=="undefined"&&cloudSyncConflict)setCloudStatus("Conflit de synchronisation · action requise","error");
    else if(cloudSyncReady)scheduleCloudRealtimeReload();
   }else if(["CHANNEL_ERROR","TIMED_OUT","CLOSED"].includes(status)){
    setCloudStatus("Realtime interrompu · réessayer","error");
   }
  });
}


window.addEventListener("focus",()=>{
 if(!cloudSession||!activeHouseholdId||!cloudSyncReady||!navigator.onLine)return;
 scheduleCloudRealtimeReload();
});
