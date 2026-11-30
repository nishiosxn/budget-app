/* UX 1C.5 — serialize remote reconciliation, preserve local edits.
 * No financial writes here: dirty state uses the existing V2.5 three-way merge.
 */
(function(root){
"use strict";
function createCloudReconciler(io){
 let job=null,dirty=0,done=0,scope=null,generation=0;
 function syncScope(){
  const next=io.scope();
  if(next!==scope){scope=next;dirty=done=0;generation++}
  return scope;
 }
 async function drain(){
  const identity=syncScope();
  if(!identity)return "inactive";
  if(job&&job.scope===identity&&job.generation===generation)return job.promise;
  const entry={scope:identity,generation,promise:null},at=generation;
  const active=()=>io.scope()===identity&&at===generation;
  entry.promise=Promise.resolve().then(async()=>{
   if(!active())return "inactive";
   if(dirty===done)return "synced";
   if(!io.online())return "offline";
   if(io.conflict())return "conflict";
   if(io.busy())return "busy";
   const target=dirty;
   try{
    if(io.dirty())await io.flush();
    if(!active())return "inactive";
    if(io.conflict())return "conflict";
    if(io.busy()||io.dirty())return "pending";
    const digest=io.digest();
    await io.load(digest,identity);
    if(!active())return "inactive";
    if(io.conflict()||io.busy()||io.dirty())return "pending";
    done=target;
    return dirty===done?"synced":"pending";
   }catch(error){
    if(!active())return "inactive";
    if(io.conflict()||error?.code==="CLOUD_SYNC_CONFLICT")return "conflict";
    if(error?.code==="CLOUD_SYNC_LOCAL_CHANGED")return "pending";
    return io.online()?"error":"offline";
   }
  }).finally(()=>{if(job===entry)job=null});
  job=entry;return entry.promise;
 }
 return Object.freeze({
  request(){if(!syncScope())return Promise.resolve("inactive");dirty++;return drain()},
  resume:drain,
  pending(){syncScope();return dirty!==done},
  reset(){scope=null;dirty=done=0;job=null;generation++}
 });
}
root.createSmartBudgetCloudReconciler=createCloudReconciler;
})(globalThis);
