/* T4: assistant proposals are untrusted; only the ordinary editors write. */
(function(root){
 "use strict";
 const equal=(a,b)=>a===b;
 const exact=(v,ks)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
 const key=s=>JSON.stringify([s.epoch,s.user,s.household]);
 function sessionOK(snapshot,current){
  return !!snapshot?.user&&!!snapshot.household&&!!current?.ready&&equal(key(snapshot),key(current))&&snapshot.digest===current.digest&&snapshot.month===current.month;
 }
 function createGate({read,now=()=>Date.now(),makeId}){
  let active=null;
  function issue(kind){
   const snapshot=read();
   if(!snapshot.ready||!snapshot.user||!snapshot.household)return null;
   active={kind,snapshot:{...snapshot},expires:now()+120000,id:makeId()};
   return active.id;
  }
  function check(kind){
   return !!active&&active.kind===kind&&!active.used&&now()<=active.expires&&sessionOK(active.snapshot,read());
  }
  function consume(kind){
   const accepted=check(kind)?active.id:null;
   if(active)active.used=true;return accepted;
  }
  return Object.freeze({issue,check,consume,clear(){active=null},has(kind){return active?.kind===kind}});
 }
 function safeDraft(draft,context,core){
  if(draft?.kind==="categoryDraft"){
   const valid=core.validateCategoryDraft(draft,context);
   return valid.ok&&valid.value.expenseCents==null?valid.value:null;
  }
  if(draft?.kind!=="draft")return null;
  const valid=core.validateReview(draft,context);
  return valid.ok&&valid.value.operations.length===1?valid.value:null;
 }
 // Only a missing category of a locally parsed single movement may be enriched.
 // Send no user IDs, category IDs, household names, amounts, dates or history.
 function categoryTask(draft,context,core){
  const valid=safeDraft(draft,context,core),op=valid?.operations?.[0];
  if(!op||op.kind==="plan"||op.categoryId!==null)return null;
  const candidates=core.availableCategories(op,context).filter(c=>c.kind===op.kind&&typeof c.name==="string"&&c.name.length<=100).slice(0,40);
  if(!candidates.length)return null;
  // Names may contain user-defined text; the model sees them only on-device.
  const label=op.label.slice(0,120),choices=candidates.map((c,index)=>({index:index+1,name:c.name}));
  return {request:{label,choices},ids:candidates.map(c=>c.id)};
 }
 function acceptCategory(raw,task,draft,context,core){
  if(typeof raw!=="string"||raw.length>80||!task)return null;
  let output;try{output=JSON.parse(raw.trim())}catch{return null}
  if(!exact(output,["choice"])||!Number.isInteger(output.choice)||output.choice<1||output.choice>task.ids.length)return null;
  const candidate=task.ids[output.choice-1],op=draft.operations[0];
  return safeDraft({kind:"draft",operations:[{...op,categoryId:candidate}]},context,core);
 }
 function createProvider({workerFactory,timeout=20000,setTimer=setTimeout,clearTimer=clearTimeout}={}){
  let worker=null,pending=null,next=0;
  function cancelGemmaRequest(){
   if(pending){clearTimer(pending.timer);const resolve=pending.resolve;pending=null;resolve(null)}
   worker?.terminate();worker=null;
  }
  function classify(request){
   cancelGemmaRequest();
   return new Promise(resolve=>{
    try{
     const w=workerFactory(),id=++next;worker=w;
     const finish=value=>{if(worker!==w||pending?.id!==id)return;clearTimer(pending.timer);pending=null;worker=null;w.terminate();resolve(value)};
     pending={id,resolve,timer:setTimer(()=>finish(null),timeout)};
     w.onmessage=e=>{if(e.data?.id!==id)return;finish(typeof e.data.text==="string"?e.data.text:null)};
     w.onerror=()=>finish(null);w.onmessageerror=()=>finish(null);
     w.postMessage({id,request});
    }catch{cancelGemmaRequest();resolve(null)}
   });
  }
  return Object.freeze({classify,cancel:cancelGemmaRequest});
 }
 root.SmartBudgetAssistantSafety=Object.freeze({sessionOK,createGate,safeDraft,categoryTask,acceptCategory,createProvider});
})(globalThis);
