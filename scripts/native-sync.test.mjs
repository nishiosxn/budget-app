import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";
const scripts=await Promise.all(["cloud-state-core","cloud-load","cloud-save","cloud-sync-v25","cloud-reconcile","cloud-realtime"].map(name=>readFile("js/"+name+".js","utf8")));
const clone=x=>JSON.parse(JSON.stringify(x));
const H="foyer-a",OTHER="foyer-b",CAT="cat-a",NOW="2026-11-30T12:00:00Z";
function database(){
 const tables={
 households:[{id:H,name:"Martin",person_b_label:"Martin",person_a_label:"Camille",household_mode:"couple"},{id:OTHER,name:"Autre",person_b_label:"Lou",person_a_label:"",household_mode:"solo"}],
 categories:[{id:CAT,legacy_id:"courses",household_id:H,name:"Courses",type:"expense",group_name:"Vie courante",owner_slot:"B",created_from:"2026-11-01",excluded_months:[],is_custom:false,sort_order:0,updated_at:NOW},{id:"cat-other",household_id:OTHER,legacy_id:"other",name:"Privé",type:"expense",group_name:"Vie courante",owner_slot:"B",created_from:"2026-11-01",excluded_months:[],sort_order:0,updated_at:NOW}],
 budgets:[{id:"budget-a",household_id:H,category_id:CAT,month:"2026-11-01",planned_amount:200,scope:"forward",owner_slot:"B",updated_at:NOW}],
 transactions:[],recurrences:[],account_opening_balances:[]
 };
 let n=0;
 const writes=[];
 function add(id,amount,household=H){
  tables.transactions.push({id,legacy_id:id,household_id:household,category_id:household===H?CAT:"cat-other",amount,transaction_date:"2026-11-30",label:id,owner_slot:"B",metadata:{type:"expense"},updated_at:NOW});
 }
 return {tables,writes,add,next:()=>String(++n),version:()=>new Date(Date.parse(NOW)+ ++n*1000).toISOString()};
}
function device(db,user,household=H){
 let barrier=null,reads=0,reloads=0;
 const windows=new EventTarget();
 const timers=new Set();
 const timer=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);fn()},ms);timers.add(id);return id};
 function client(){
  return {from(table){
   let filters=[],mode="read",payload,single=false;
   const q={select(){return q},eq(k,v){filters.push([k,v]);return q},order(){return q},single(){single=true;return q},insert(v){mode="insert";payload=v;return q},update(v){mode="update";payload=v;return q},
    then(resolve,reject){
     const result=async()=>{
      const scoped=table==="households"?"id":"household_id",allowed=ctx.activeHouseholdId;
      const rows=db.tables[table].filter(r=>r[scoped]===allowed&&filters.every(([k,v])=>r[k]===v));
      if(mode==="read"){
       reads++;const snapshot=clone(single?rows[0]:rows);
       if(barrier&&table===barrier.table){const b=barrier;barrier=null;b.started();await b.wait}
       return {data:snapshot,error:null};
      }
      if(mode==="insert"){
       if(payload.household_id!==allowed)throw Error("Cross-household write");
       const r={...clone(payload),id:"insert-"+db.next(),updated_at:db.version()};
       db.tables[table].push(r);db.writes.push({table,mode,row:clone(r),user});return {data:[r],error:null};
      }
      for(const row of rows){Object.assign(row,clone(payload),{updated_at:db.version()});db.writes.push({table,mode,row:clone(row),user})}
      return {data:clone(rows),error:null};
     };return result().then(resolve,reject);
    }};return q;
  },removeChannel(){}};
 }
 const empty=()=>({selectedMonth:"2026-11",household:{},deletedIncomeCategoriesGlobal:[],deletedCategoriesGlobal:[],deletedIncomeCategoryMonths:{},deletedCategoryMonths:{},baseIncomeCategories:[],customIncomeCategories:[],baseExpenseCategories:[],customExpenseCategories:[],incomeBudgets:{},categoryBudgets:{},incomeCategoryOwners:{},categoryOwners:{},incomePlanChanges:{},expensePlanChanges:{},transactions:[]});
 const ctx=vm.createContext({
  console,Date,JSON,Map,Set,Promise,Error,EventTarget,CustomEvent,window:windows,document:{getElementById:()=>null,addEventListener(){}},
  navigator:{onLine:true},setTimeout:timer,clearTimeout:id=>{clearTimeout(id);timers.delete(id)},
  cloudSession:{user:{id:user}},activeHouseholdId:household,activeMembership:{role:"owner"},cloudSyncReady:true,cloudApplyingRemote:false,cloudPushInProgress:false,cloudPushTimer:null,cloudIgnoreRealtimeUntil:0,cloudHouseholds:[],
  state:empty(),seedState:empty,normalizeState:x=>x,normalizeHousehold:x=>x,cloneData:clone,currentMonthLabel:()=>"2026-11",monthKey:x=>x,
  ownerToSlot:x=>x==="A"||x==="B"?x:null,slotToOwner:x=>x==="A"||x==="B"?x:"common",cloudMonthDate:x=>x+"-01",
  saveState(){},reloadUiFromState(){reloads++},updateCloudHouseholdUi(){},setCloudStatus(){},
 });
 ctx.cloudClient=client();
 for(const script of scripts)vm.runInContext(script,ctx);
 const run=code=>vm.runInContext(code,ctx);
 const pause=table=>{let release,started;const began=new Promise(r=>started=r);const wait=new Promise(r=>release=r);barrier={table,wait,started};return {began,release}};
 const local=(id,amount)=>ctx.state.transactions.push({id,type:"expense",category:"courses",owner:"B",amount,date:"2026-11-30",label:id});
 return {ctx,run,pause,local,ids:()=>ctx.state.transactions.map(t=>t.id).sort(),reads:()=>reads,reloads:()=>reloads,close(){for(const id of timers)clearTimeout(id)}};
}
test("two authenticated sessions converge through actual V2.5 merge without losing local edits; third household isolated",async()=>{
 const db=database(),a=device(db,"alice"),b=device(db,"bob"),c=device(db,"charlie",OTHER);
 try{
  db.add("private",99,OTHER);
  await Promise.all([a.run("cloudLoadState()"),b.run("cloudLoadState()"),c.run("cloudLoadState()")]);
  db.add("receipt-1",35); // one verified atomic insertion in the fictitious database
  b.local("local-b",12);
  assert.equal(await b.run("cloudReconciler.request()"),"synced");
  assert.equal(await a.run("cloudReconciler.request()"),"synced");
  assert.deepEqual(Array.from(a.ids()),["local-b","receipt-1"]);
  assert.deepEqual(Array.from(b.ids()),["local-b","receipt-1"]);
  assert.deepEqual(Array.from(c.ids()),["private"]);
  assert.equal(db.tables.transactions.filter(t=>t.id==="receipt-1").length,1);
  assert.equal(db.writes.length,1);assert.equal(db.writes[0].row.legacy_id,"local-b");
  assert.ok(!db.tables.transactions.some(t=>t.archived_at));
  console.log("NATIVE_SYNC_MULTI_SESSION_OK");
 }finally{a.close();b.close();c.close()}
});
test("local edit during guarded read is not overwritten; deferred event is merged on resume",async()=>{
 const db=database(),a=device(db,"alice");
 try{
  await a.run("cloudLoadState()");db.add("remote",20);
  const p=a.pause("transactions"),job=a.run("cloudReconciler.request()");
  await p.began;a.local("local",8);p.release();
  assert.equal(await job,"pending");assert.deepEqual(Array.from(a.ids()),["local"]);
  assert.equal(a.run("cloudReconciler.pending()"),true);
  assert.equal(await a.run("cloudReconciler.resume()"),"synced");
  assert.deepEqual(Array.from(a.ids()),["local","remote"]);
  console.log("NATIVE_SYNC_CONCURRENT_LOCAL_OK");
 }finally{a.close()}
});
test("conflicting budget values remain unresolved; reconnect retains event and never forces preference",async()=>{
 const db=database(),a=device(db,"alice");
 try{
  await a.run("cloudLoadState()");a.ctx.state.expensePlanChanges.courses.forward["2026-11"].budget=220;
  db.tables.budgets[0].planned_amount=240;db.tables.budgets[0].updated_at=db.version();
  a.ctx.navigator.onLine=false;
  assert.equal(await a.run("cloudReconciler.request()"),"offline");
  a.ctx.navigator.onLine=true;
  assert.equal(await a.run("cloudReconciler.resume()"),"conflict");
  assert.equal(a.ctx.state.expensePlanChanges.courses.forward["2026-11"].budget,220);
  assert.equal(db.tables.budgets[0].planned_amount,240);
  assert.equal(db.writes.length,0);
  assert.ok(a.run("cloudSyncConflict.conflicts.length")>0);
  console.log("NATIVE_SYNC_CONFLICT_OFFLINE_OK");
 }finally{a.close()}
});
test("push busy and remote event during load are retained; changed household rejects old read",async()=>{
 const db=database(),a=device(db,"alice");
 try{
  await a.run("cloudLoadState()");a.ctx.cloudPushInProgress=true;db.add("first",10);
  assert.equal(await a.run("cloudReconciler.request()"),"busy");a.ctx.cloudPushInProgress=false;
  const p=a.pause("transactions"),job=a.run("cloudReconciler.resume()");await p.began;
  db.add("second",11);const next=a.run("cloudReconciler.request()");p.release();
  assert.equal(await job,"pending");assert.equal(await next,"pending");
  assert.equal(await a.run("cloudReconciler.resume()"),"synced");assert.deepEqual(Array.from(a.ids()),["first","second"]);
  const old=a.pause("transactions"),loading=a.run("cloudReconciler.request()");await old.began;
  a.ctx.activeHouseholdId=OTHER;db.add("private",99,OTHER);await a.run("cloudLoadState()");old.release();
  assert.equal(await loading,"inactive");assert.deepEqual(Array.from(a.ids()),["private"]);
  assert.equal(db.writes.length,0);
  console.log("NATIVE_SYNC_DEFERRED_SCOPE_OK");
 }finally{a.close()}
});

test("a concurrent local edit during actual V2.5 push keeps the old baseline until the next merge",async()=>{
 const db=database(),a=device(db,"alice"),b=device(db,"bob");
 try{
  await Promise.all([a.run("cloudLoadState()"),b.run("cloudLoadState()")]);
  a.local("before-push",10);
  const p=a.pause("transactions"),push=a.run("cloudPushLocalStateV25()");
  await p.began;
  // A remote assistant confirmation and a local edit both arrive during the push.
  db.add("atomic-remote",35);a.local("during-push",15);
  assert.equal(await a.run("cloudReconciler.request()"),"busy");
  p.release();await push;
  assert.ok(a.ids().includes("during-push"));
  assert.equal(a.run("cloudReadSyncBaseline().tables.transactions['atomic-remote']"),undefined);
  assert.equal(await a.run("cloudReconciler.resume()"),"synced");
  assert.equal(await b.run("cloudReconciler.request()"),"synced");
  assert.deepEqual(Array.from(a.ids()),["atomic-remote","before-push","during-push"]);
  assert.deepEqual(Array.from(b.ids()),Array.from(a.ids()));
  assert.equal(db.tables.transactions.filter(t=>t.id==="atomic-remote").length,1);
  assert.ok(!db.writes.some(w=>w.row.archived_at));
  console.log("NATIVE_SYNC_PUSH_RACE_OK");
 }finally{a.close();b.close()}
});
