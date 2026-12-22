/* Cloud adapter for the 31ao assistant. All financial writes go through one RPC.
 * No local transaction mutation, offline queue, or automatic fallback. */
(function(root){
 "use strict";
 function create(env){
  let pending=null,busy=false;
  const same=scope=>scope&&env.scope()?.household===scope.household&&env.scope()?.actor===scope.actor&&env.scope()?.epoch===scope.epoch;
  const requireScope=scope=>{if(!same(scope))throw Error("Le foyer ou la session a changé.")};
  const rulesToLocal=(rules,ids)=>{
   const reverse=new Map([...ids].map(([local,id])=>[id,local])),local=Object.create(null);
   for(const [key,id] of Object.entries(rules||{}))if(reverse.has(id))local[key]="id:"+reverse.get(id);
   return local;
  };
  function rulesToRemote(rules,ids){
   const remote=Object.create(null);
   for(const [key,value] of Object.entries(rules)){
    const id=typeof value==="string"&&value.startsWith("id:")&&ids.get(value.slice(3));
    if(!id)throw Error("Une catégorie n’est plus disponible.");
    remote[key]=id;
   }
   return remote;
  }
  async function readRules(scope=env.scope()){
   requireScope(scope);
   const [ids,res]=await Promise.all([env.categories(scope),env.rpc("smart_assistant_read_rules_v31",{p_household_id:scope.household})]);
   requireScope(scope);
   if(res?.status!=="ok"||!res.rules||typeof res.rules!=="object")throw Error("Règles de catégorisation indisponibles.");
   return {scope,ids,revision:res.revision,rules:rulesToLocal(res.rules,ids)};
  }
  async function writeRules(snapshot,rules){
   requireScope(snapshot.scope);
   const res=await env.rpc("smart_assistant_write_rules_v31",{p_household_id:snapshot.scope.household,p_revision:snapshot.revision,p_rules:rulesToRemote(rules,snapshot.ids)});
   requireScope(snapshot.scope);
   if(res?.status==="conflict")return {status:"conflict",snapshot:await readRules(snapshot.scope)};
   if(res?.status!=="ok")throw Error("Association non enregistrée.");
   return {status:"ok",snapshot:{...snapshot,revision:res.revision,rules:rulesToLocal(res.rules,snapshot.ids)}};
  }
  function payload(ops,ids){
   if(!Array.isArray(ops)||ops.length<1||ops.length>12)throw Error("Lot invalide.");
   return ops.map(op=>{
    const categoryId=ids.get(op.categoryId);
    if(!categoryId||!["expense","income"].includes(op.kind)||op.frequency!=="once"||!Number.isSafeInteger(op.amountCents)||op.amountCents<1||op.amountCents>100000000||!["A","B","common"].includes(op.owner))throw Error("Opération invalide.");
    return {kind:op.kind,categoryId,owner:op.owner,amountCents:op.amountCents,date:op.date,label:op.label};
   });
  }
  function pendingForScope(){if(pending&&!same(pending.scope))pending=null;return !!pending}
  async function submit(ops,snapshot){
   if(busy)return {status:"busy"};
   if(pendingForScope())return {status:"unknown"};
   requireScope(snapshot.scope);
   const request={scope:snapshot.scope,id:env.uuid(),actions:payload(ops,snapshot.ids)};
   return send(request,false);
  }
  async function retry(){
   if(busy)return {status:"busy"};
   if(!pendingForScope())return {status:"stale"};
   return send(pending,true);
  }
  async function send(request,retrying){
   busy=true;
   let release=null,res;
   try{
   try{
    requireScope(request.scope);
    // Freeze the normal sync lane. Pending local changes are flushed first;
    // if anything changed, the customer must review a new proposal.
    release=await env.acquire(request.scope,retrying);
    if(!release)return {status:retrying?"unknown":"stale"};
    requireScope(request.scope);
    pending=request;
    try{res=await env.rpc("smart_assistant_commit_batch_v31",{p_household_id:request.scope.household,p_request_id:request.id,p_actions:request.actions});}
    catch{return {status:"unknown"}}
    if(!same(request.scope)){pending=null;return {status:"stale"}}
    if(!["created","same","conflict","invalid","forbidden"].includes(res?.status))return {status:"unknown"};
    if(["created","same"].includes(res.status)&&res.count!==request.actions.length)return {status:"unknown"};
    pending=null;
   }catch{return {status:retrying||pending?"unknown":"stale"}}
   finally{release?.();}
   if(["created","same"].includes(res.status)){
    // Use the ordinary baseline-aware three-way merge, never replace local
    // edits with an unconditional remote snapshot. No second financial write.
    try{await env.reconcile(request.scope);return {status:"saved",count:res.count,synced:true};}
    catch{return {status:"saved",count:res.count,synced:false};}
   }
   return {status:res.status};
   }finally{busy=false;}
  }
  return Object.freeze({readRules,writeRules,submit,retry,hasPending:pendingForScope,isBusy:()=>busy});
 }
 root.SmartBudgetAssistantCloudFactory=Object.freeze({create});
})(globalThis);

// Adapter is constructed lazily: the isolated demo never calls Supabase.
let cloudAssistantV31Instance=null;
function connectedAssistantScope(){
 if(typeof window==="undefined"||window.origin==="null"||!cloudClient||!cloudSession?.user?.id||!activeHouseholdId||!cloudSyncReady)return null;
 const ctx=cloudContext();if(!cloudContextCurrent(ctx))return null;
 return {household:ctx.household,actor:ctx.user,epoch:ctx.epoch};
}
function cloudAssistantV31(){
 return cloudAssistantV31Instance||(cloudAssistantV31Instance=SmartBudgetAssistantCloudFactory.create({
  scope:connectedAssistantScope,
  uuid:()=>crypto.randomUUID(),
  categories:scope=>cloudFetchCategoryUuidMap({household:scope.household,user:scope.actor,epoch:scope.epoch}),
  rpc:async(name,body)=>{const {data,error}=await cloudClient.rpc(name,body);if(error)throw error;return data;},
  acquire:async(scope,retrying)=>{
   const same=()=>connectedAssistantScope()?.household===scope.household&&connectedAssistantScope()?.actor===scope.actor&&connectedAssistantScope()?.epoch===scope.epoch;
   if(!same()||!navigator.onLine||cloudSyncConflict||cloudOpeningWriteInProgress)return null;
   const before=state,digest=cloudSyncDigest();
   await cloudFlushPendingSync({wait:true});
   if(!same()||!navigator.onLine||cloudSyncConflict||cloudOpeningWriteInProgress||cloudHasPendingChanges()||(!retrying&&(before!==state||digest!==cloudSyncDigest())))return null;
   clearCloudSyncSchedule();clearTimeout(cloudRealtimeTimer);
   cloudPushInProgress=true;
   return ()=>{cloudPushInProgress=false;if(cloudPushRequested||cloudUnsyncedSession){cloudPushRequested=false;queueCloudSync();}};
  },
  reconcile:async scope=>{
   if(connectedAssistantScope()?.household!==scope.household||connectedAssistantScope()?.actor!==scope.actor||connectedAssistantScope()?.epoch!==scope.epoch)throw Error("Foyer changé");
   await waitForCloudPush();
   if(cloudPushInProgress||cloudOpeningWriteInProgress)throw Error("Synchronisation en cours");
   await cloudFlushPendingSync({force:true,wait:true});
   if(connectedAssistantScope()?.household!==scope.household||connectedAssistantScope()?.actor!==scope.actor||connectedAssistantScope()?.epoch!==scope.epoch||cloudSyncConflict||cloudUnsyncedSession||cloudSyncDigest()!==cloudLastSyncedDigest)throw Error("Synchronisation à reprendre");
  }
 }));
}
