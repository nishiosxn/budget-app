import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const modules=["storage","auth","cloud-household","account-balances","cloud-state-core","cloud-load","cloud-save","cloud-sync-v25","cloud-realtime","assistant-cloud-v31"];
const source=modules.map(name=>readFileSync(new URL("../js/"+name+".js",import.meta.url),"utf8")).join("\n");
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const pending=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const txn=(id,amount=10,label="Courses",household_id="h1")=>({id:"row-"+household_id+"-"+id,household_id,legacy_id:id,category_id:"cat-"+household_id,amount,transaction_date:"2026-11-01",label,owner_slot:"B",metadata:{type:"expense"},archived_at:null,updated_at:"2026-11-01T10:00:00.000Z"});
const local=(id,amount=10)=>({id,type:"expense",category:"food",owner:"B",amount,date:"2026-11-01",label:"Courses"});

function fixture({many=0,shared=null}={}){
 const db=shared?.db||{households:[],categories:[],budgets:[],transactions:[],recurrences:[],account_opening_balances:[]};
 const counter=shared?.counter||{serial:0};
 if(!shared)for(const h of ["h1","h2"]){
  const updated_at="2026-11-01T10:00:00.000Z";
  db.households.push({id:h,name:h,person_b_label:"Alex",person_a_label:"Camille",household_mode:"couple",updated_at});
  db.categories.push({id:"cat-"+h,household_id:h,legacy_id:"food",name:"Courses",type:"expense",group_name:"Vie courante",owner_slot:"B",is_saving:false,is_custom:false,sort_order:0,created_from:"2026-11-01",excluded_months:[],archived_at:null,updated_at});
  db.budgets.push({id:"budget-"+h,household_id:h,category_id:"cat-"+h,month:"2026-11-01",scope:"forward",planned_amount:500,owner_slot:"B",archived_at:null,updated_at});
  db.transactions.push(txn("original",10,"Courses",h));
  db.account_opening_balances.push({household_id:h,month:"2026-11-01",owner_slot:"B",amount:100,updated_at});
 }
 if(!shared)for(let i=0;i<many;i++)db.transactions.push(txn("extra-"+i,1));
 const hooks={},writes=[],reads=[],listeners={},timers=new Map(),storage=new Map(),env={db,hooks,writes,reads,listeners,online:{onLine:true},reloads:0,status:null,signouts:0};
 let timerId=0;
 const version=()=>new Date(Date.UTC(2026,11,7,0,0,++counter.serial)).toISOString();
 const matching=(row,filters)=>filters.every(([k,v])=>row[k]===v);
 class Query{
  constructor(table){this.table=table;this.op="read";this.filters=[];this.orders=[];this.offset=0;this.limit=Infinity;this.shape="list"}
  select(_fields,opts={}){this.count=opts.count==="exact";return this}
  eq(k,v){this.filters.push([k,v]);return this}
  order(k){this.orders.push(k);return this}
  range(a,b){this.offset=a;this.limit=b-a+1;return this}
  single(){this.shape="single";return this}
  maybeSingle(){this.shape="single";return this}
  update(values){this.op="update";this.values=values;return this}
  insert(values){this.op="insert";this.values=values;return this}
  then(ok,err){return this.execute().then(ok,err)}
  async execute(){
   if(!env.online.onLine)throw Error("offline");
   const table=this.table,rows=db[table];if(!rows)throw Error("unexpected table "+table);
   if(this.op==="read"){
    const all=rows.filter(row=>matching(row,this.filters)).slice().sort((a,b)=>{for(const k of this.orders){const n=String(a[k]).localeCompare(String(b[k]));if(n)return n}return 0});
    const result={data:copy(this.shape==="single"?all[0]||null:all.slice(this.offset,this.offset+Math.min(500,this.limit))),count:this.count?all.length:null,error:null};
    reads.push({table,offset:this.offset,count:result.count,filters:copy(this.filters)});
    await hooks.afterRead?.(this,result);
    return result;
   }
   await hooks.beforeWrite?.(this);
   if(!env.online.onLine)throw Error("offline");
   let changed=[];
   if(this.op==="update"){
    for(const row of rows.filter(row=>matching(row,this.filters))){Object.assign(row,copy(this.values));if(table!=="account_opening_balances")row.updated_at=version();changed.push(row)}
   }else{
    const v=copy(this.values);
    const duplicate=rows.some(row=>row.household_id===v.household_id&&(table==="account_opening_balances"?row.month===v.month&&row.owner_slot===v.owner_slot:table==="budgets"?row.category_id===v.category_id&&row.month===v.month:row.legacy_id===v.legacy_id));
    if(duplicate)return {error:{code:"23505"},data:null};
    if(table!=="account_opening_balances"){v.id="insert-"+(++counter.serial);v.updated_at=version()}
    rows.push(v);changed=[v];
   }
   writes.push({table,op:this.op,values:copy(this.values),filters:copy(this.filters),changed:copy(changed)});
   await hooks.afterWrite?.(this,changed);
   return {error:null,data:copy(this.shape==="single"?changed[0]||null:changed)};
  }
 }
 env.cloudClient={from:table=>new Query(table),rpc:async(name,body)=>hooks.rpc?.(name,body),auth:{signOut:async()=>{env.signouts++;return {error:null}}},removeChannel(){}};
 env.document={getElementById:()=>null,addEventListener:(name,fn)=>{listeners["document:"+name]=fn}};
 env.window={addEventListener:(name,fn)=>{listeners[name]=fn}};
 env.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i],getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 env.setTimeout=(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id};
 env.clearTimeout=id=>timers.delete(id);
 env.runTimer=async(ms)=>{const next=[...timers].find(([,v])=>v.ms===ms);if(!next)throw Error("Missing timer "+ms);timers.delete(next[0]);await next[1].fn()};
 env.clearTimers=()=>timers.clear();
 const api=new Function("env","copy",[
  'const {cloudClient,document,window,localStorage,setTimeout,clearTimeout}=env,navigator=env.online;',
  'const console={error(){},warn(){},log(){}};',
  'const cloneData=copy,monthKey=x=>x,currentMonthLabel=()=>"2026-11",uid=()=>"fixture";',
  'const DEFAULT_HOUSEHOLD={name:"Fixture",personB:"Alex",personA:"Camille",mode:"couple"},NEUTRAL_INCOME_TEMPLATE=[],NEUTRAL_EXPENSE_TEMPLATE=[],INCOME_CATEGORIES=[],EXPENSE_CATEGORIES=[],STORAGE_KEY="fixture",ACTIVE_HOUSEHOLD_KEY="active",PREVIOUS_STORAGE_KEYS=[],PREVIOUS_ACTIVE_HOUSEHOLD_KEYS=[];',
  'function reloadUiFromState(){applyCategoryState();env.reloads++}',
  source,
  'setCloudStatus=(message,status)=>{env.status={message,status}};setCloudGateView=()=>{};setCloudGateStatus=()=>{};hideCloudGate=()=>{};',
  'function bind(h="h1",u="u1"){cloudInvalidateContext();cloudSession={user:{id:u}};activeHouseholdId=h;activeMembership={household_id:h,role:"owner"};cloudBoundUserId=u;state=seedState();applyCategoryState();loadAccountOpeningBalanceRows([])}',
  'bind();',
  'return {get state(){return state},get pending(){return cloudHasPendingChanges()},get conflict(){return cloudSyncConflict},get baseline(){return cloudReadSyncBaseline()},get ready(){return cloudSyncReady},bind,context:cloudContext,async boot(){const result=await cloudLoadState({initial:true});if(!result)throw Error("Boot failed");cloudSyncReady=true;return result},load:cloudLoadState,push:cloudPushLocalStateV25,edit(fn){fn(state);saveState()},signOut:cloudSignOut,opening:writeAccountOpeningBalance,openingEdit(){return {ctx:cloudContext(),key:"2026-11|B",month:"2026-11-01",slot:"B",exists:accountOpeningBalances.has("2026-11|B"),version:accountOpeningVersions.get("2026-11|B"),amount:accountOpeningBalances.get("2026-11|B")}},refresh:scheduleCloudRealtimeReload,async selectSame(){cloudMemberships=[activeMembership];localStorage.setItem(ACTIVE_HOUSEHOLD_KEY,activeHouseholdId);selectActiveMembership();await requestCloudBootstrap()},guard:cloudGuardedUpdate,plan:cloudBuildSyncPlan,merge:cloudMergeKnownPayload,snapshot:cloudBuildLocalSnapshot,assistant:cloudAssistantV31};'
 ].join("\n"))(env,copy);
 return {api,env,db,hooks,writes,reads,counter};
}
const find=(db,id,h="h1")=>db.transactions.find(t=>t.legacy_id===id&&t.household_id===h);
const active=(db,id,h="h1")=>db.transactions.filter(t=>t.legacy_id===id&&t.household_id===h&&!t.archived_at);
function gateRead(hooks,table){
 const entered=pending(),release=pending();
 hooks.afterRead=async q=>{if(q.table!==table)return;delete hooks.afterRead;entered.resolve();await release.promise};
 return {entered:entered.promise,release:release.resolve};
}

test("complete pagination beyond 1000 rows and fail closed on changed count",async()=>{
 const {api,reads,hooks}=fixture({many:1201});await api.boot();
 assert.equal(api.state.transactions.length,1202);
 assert.deepEqual(reads.filter(r=>r.table==="transactions").map(r=>r.offset),[0,500,1000]);
 const before=JSON.stringify(api.state);
 hooks.afterRead=(q,result)=>{if(q.table==="transactions"&&q.offset===500)result.count++};
 await assert.rejects(api.load(),/incomplète|modifiée/);assert.equal(JSON.stringify(api.state),before);
});

test("local edit during a delayed refresh is never replaced",async()=>{
 const {api,hooks}=fixture();await api.boot();
 const gate=gateRead(hooks,"transactions"),load=api.load();await gate.entered;
 api.edit(s=>s.transactions.push(local("local-edit",23.45)));
 gate.release();assert.equal(await load,null);
 assert.equal(api.state.transactions.find(t=>t.id==="local-edit").amount,23.45);assert.equal(api.pending,true);
});

test("an older overlapping refresh cannot replace a newer snapshot",async()=>{
 const {api,hooks,db}=fixture();await api.boot();
 const gate=gateRead(hooks,"transactions"),old=api.load();await gate.entered;
 find(db,"original").amount=31;find(db,"original").updated_at="2026-12-07T01:00:00Z";
 await api.load();gate.release();assert.equal(await old,null);
 assert.equal(api.state.transactions.find(t=>t.id==="original").amount,31);
});

test("late response from another household is discarded",async()=>{
 const {api,hooks}=fixture();await api.boot();
 const gate=gateRead(hooks,"transactions"),old=api.load();await gate.entered;
 api.bind("h2","u2");await api.boot();
 gate.release();await assert.rejects(old,e=>e.code==="CLOUD_CONTEXT_CHANGED");
 assert.equal(api.state.household.name,"h2");assert.equal(api.pending,false);
});

test("different fields merge; conflicting edits require a fresh review",async()=>{
 const {api,db,writes}=fixture();await api.boot();
 api.edit(s=>s.transactions.find(t=>t.id==="original").amount=21.03);
 const row=find(db,"original");row.label="Remote";row.updated_at="2026-12-07T01:00:00Z";
 await api.push();assert.equal(row.amount,21.03);assert.equal(row.label,"Remote");assert.equal(api.pending,false);
 api.edit(s=>s.transactions.find(t=>t.id==="original").amount=25);
 row.amount=30;row.updated_at="2026-12-07T02:00:00Z";
 const n=writes.length;await assert.rejects(api.push(),e=>e.code==="CLOUD_SYNC_CONFLICT");
 assert.equal(writes.length,n);assert.equal(api.state.transactions[0].amount,25);
 row.amount=35;row.updated_at="2026-12-07T03:00:00Z";
 await assert.rejects(api.push({force:true,conflictPreference:"local"}),e=>e.code==="CLOUD_SYNC_CONFLICT");
 assert.equal(writes.length,n);assert.equal(row.amount,35);
 await api.push({force:true,conflictPreference:"local"});assert.equal(row.amount,25);assert.equal(api.pending,false);
});

test("partial insert and lost acknowledgement retry once by stable identity",async()=>{
 const {api,db,hooks,writes}=fixture();await api.boot();
 api.edit(s=>s.transactions.push(local("new-a",12.34),local("new-b",56.78)));
 hooks.afterWrite=(q)=>{if(q.table==="transactions"&&q.op==="insert"){delete hooks.afterWrite;throw Error("lost acknowledgement")}};
 await assert.rejects(api.push(),/lost acknowledgement/);
 assert.equal(active(db,"new-a").length,1);assert.equal(active(db,"new-b").length,0);assert.equal(api.pending,true);
 await api.push();
 assert.equal(active(db,"new-a").length,1);assert.equal(active(db,"new-b").length,1);
 assert.equal(writes.filter(w=>w.table==="transactions"&&w.op==="insert"&&w.values.legacy_id==="new-a").length,1);assert.equal(api.pending,false);
});

test("remote-only insert survives a local edit during the first push",async()=>{
 const {api,db,hooks,writes}=fixture();await api.boot();
 api.edit(s=>s.transactions.push(local("first",11)));
 hooks.afterWrite=(q)=>{if(q.table==="transactions"&&q.op==="insert"){delete hooks.afterWrite;db.transactions.push(txn("remote-only",40));api.edit(s=>s.transactions.push(local("second",22)))}};
 await api.push();assert.equal(api.pending,true);
 await api.push();
 assert.equal(active(db,"remote-only").length,1);assert.equal(active(db,"second").length,1);
 assert.equal(api.state.transactions.some(t=>t.id==="remote-only"),true);
 assert.equal(writes.some(w=>w.values.archived_at&&w.filters.some(([,v])=>v==="row-h1-remote-only")),false);assert.equal(api.pending,false);
});

test("local edit while post-write reload is pending remains queued",async()=>{
 const {api,db,hooks}=fixture();await api.boot();
 api.edit(s=>s.transactions.push(local("first",11)));
 const entered=pending(),release=pending();
 hooks.afterWrite=q=>{if(q.table==="transactions"){delete hooks.afterWrite;hooks.afterRead=async read=>{if(read.table!=="transactions")return;delete hooks.afterRead;entered.resolve();await release.promise}}};
 const push=api.push();await entered.promise;
 api.edit(s=>s.transactions.push(local("later",19)));
 release.resolve();await push;
 assert.equal(api.state.transactions.some(t=>t.id==="later"),true);assert.equal(api.pending,true);
 await api.push();assert.equal(active(db,"later").length,1);
});

test("compare-and-swap prevents a write after another device changes the row",async()=>{
 const {api,db,hooks}=fixture();await api.boot();api.edit(s=>s.transactions[0].amount=20);
 hooks.beforeWrite=q=>{if(q.table==="transactions"&&q.op==="update"){delete hooks.beforeWrite;const row=find(db,"original");row.amount=99;row.updated_at="2026-12-07T02:00:00Z"}};
 await assert.rejects(api.push(),e=>e.code==="CLOUD_SYNC_CONFLICT");
 assert.equal(find(db,"original").amount,99);assert.equal(api.state.transactions[0].amount,20);assert.equal(api.pending,true);
});

test("a household change during a plan stops every subsequent write",async()=>{
 const {api,db,hooks}=fixture();await api.boot();
 api.edit(s=>s.transactions.push(local("a",10),local("b",20)));
 hooks.afterWrite=q=>{if(q.table==="transactions"&&q.op==="insert"){delete hooks.afterWrite;api.bind("h2","u2")}};
 await assert.rejects(api.push(),e=>e.code==="CLOUD_CONTEXT_CHANGED");
 assert.equal(active(db,"a").length,1);assert.equal(active(db,"b").length,0);
 assert.equal(active(db,"b","h2").length,0);await api.boot();assert.equal(api.state.household.name,"h2");
});

test("archive vs concurrent edit is a conflict, not a destructive write",async()=>{
 const {api,db,writes}=fixture();await api.boot();api.edit(s=>s.transactions=[]);
 find(db,"original").amount=99;find(db,"original").updated_at="2026-12-07T02:00:00Z";
 const n=writes.length;await assert.rejects(api.push(),e=>e.code==="CLOUD_SYNC_CONFLICT");
 assert.equal(writes.length,n);assert.equal(active(db,"original").length,1);
});

test("duplicate local operation IDs are blocked before writes",async()=>{
 const {api,writes}=fixture();await api.boot();api.edit(s=>s.transactions.push(local("original",88)));
 await assert.rejects(api.push(),e=>e.code==="CLOUD_SYNC_SAFETY_GUARD");assert.equal(writes.length,0);
});

test("opening balance uses CAS and verifies a lost acknowledgement",async()=>{
 const {api,db,hooks}=fixture();await api.boot();
 const edit=api.openingEdit(),row=db.account_opening_balances[0];
 row.amount=200;row.updated_at="2026-12-07T02:00:00Z";
 await assert.rejects(api.opening(edit,150),e=>e.code==="CLOUD_OPENING_CONFLICT");assert.equal(row.amount,200);
 await api.load();const fresh=api.openingEdit();
 hooks.afterWrite=q=>{if(q.table==="account_opening_balances"){delete hooks.afterWrite;throw Error("lost acknowledgement")}};
 const result=await api.opening(fresh,300.01);assert.equal(Number(result.amount),300.01);assert.equal(row.amount,300.01);
});

test("offline edits block logout and warn on page close, then recover online",async()=>{
 const {api,db,env}=fixture();await api.boot();env.online.onLine=false;api.edit(s=>s.transactions.push(local("offline",47.21)));
 await api.signOut();assert.equal(env.signouts,0);assert.equal(api.pending,true);
 let prevented=false;env.listeners.beforeunload({preventDefault(){prevented=true},returnValue:null});assert.equal(prevented,true);
 env.online.onLine=true;env.listeners.online();for(let i=0;i<2000&&api.pending;i++)await Promise.resolve();
 assert.equal(active(db,"offline").length,1);assert.equal(api.pending,false);
});

test("clean focus refreshes, dirty focus preserves local edits and schedules a push",async()=>{
 const {api,db,env}=fixture();await api.boot();
 find(db,"original").amount=32;find(db,"original").updated_at="2026-12-07T01:00:00Z";
 env.listeners.focus();await env.runTimer(350);assert.equal(api.state.transactions[0].amount,32);
 api.edit(s=>s.transactions.push(local("focus-edit",13)));
 env.listeners.focus();await env.runTimer(350);assert.equal(api.state.transactions.some(t=>t.id==="focus-edit"),true);assert.equal(api.pending,true);
});


test("two independent device sessions preserve distinct additions",async()=>{
 const a=fixture(),b=fixture({shared:a});b.api.bind("h1","u2");
 await Promise.all([a.api.boot(),b.api.boot()]);
 a.api.edit(s=>s.transactions.push(local("pc-entry",23.11)));
 b.api.edit(s=>s.transactions.push(local("phone-entry",51.02)));
 await a.api.push();await b.api.push();await a.api.load();
 for(const device of [a,b])assert.deepEqual(device.api.state.transactions.map(t=>t.id).sort(),["original","pc-entry","phone-entry"]);
 assert.equal(active(a.db,"pc-entry").length,1);assert.equal(active(a.db,"phone-entry").length,1);
});

test("two device sessions interleaving writes cannot silently overwrite a newer amount",async()=>{
 const a=fixture(),b=fixture({shared:a});b.api.bind("h1","u2");
 await Promise.all([a.api.boot(),b.api.boot()]);
 a.api.edit(s=>s.transactions[0].amount=21);b.api.edit(s=>s.transactions[0].amount=32);
 const entered=pending(),release=pending();
 a.hooks.beforeWrite=async q=>{if(q.table==="transactions"&&q.op==="update"){delete a.hooks.beforeWrite;entered.resolve();await release.promise}};
 const pushA=a.api.push();await entered.promise;await b.api.push();release.resolve();
 await assert.rejects(pushA,e=>e.code==="CLOUD_SYNC_CONFLICT");
 assert.equal(find(a.db,"original").amount,32);assert.equal(a.api.state.transactions[0].amount,21);
});

test("archive acknowledgement loss does not repeat the deletion",async()=>{
 const {api,db,hooks,writes}=fixture();await api.boot();api.edit(s=>s.transactions=[]);
 hooks.afterWrite=q=>{if(q.table==="transactions"&&q.values.archived_at){delete hooks.afterWrite;throw Error("lost acknowledgement")}};
 await assert.rejects(api.push(),/lost acknowledgement/);assert.equal(active(db,"original").length,0);
 await api.push();assert.equal(writes.filter(w=>w.table==="transactions"&&w.values.archived_at).length,1);
 assert.equal(api.state.transactions.length,0);assert.equal(api.pending,false);
});

test("recurrence retry preserves overrides and exclusions with a stable series ID",async()=>{
 const {api,db,hooks,writes}=fixture();await api.boot();
 api.edit(s=>s.transactions.push({...local("monthly",41.23),scope:"forward",seriesId:"monthly",excludedMonths:["2026-12"],overrides:{"2027-01":{amount:22.15}}}));
 hooks.afterWrite=q=>{if(q.table==="recurrences"){delete hooks.afterWrite;throw Error("lost acknowledgement")}};
 await assert.rejects(api.push(),/lost acknowledgement/);await api.push();
 const rows=db.recurrences.filter(t=>t.household_id==="h1"&&t.legacy_id==="monthly");
 assert.equal(rows.length,1);assert.equal(rows[0].metadata.seriesId,"monthly");
 const entry=api.state.transactions.find(t=>t.id==="monthly");assert.deepEqual(entry.excludedMonths,["2026-12"]);assert.equal(entry.overrides["2027-01"].amount,22.15);
 assert.equal(writes.filter(w=>w.table==="recurrences"&&w.op==="insert").length,1);
});

test("reselecting the same authenticated membership does not reset pending edits",async()=>{
 const {api}=fixture();await api.boot();api.edit(s=>s.transactions.push(local("pending",13.23)));
 await api.selectSame();assert.equal(api.ready,true);assert.equal(api.pending,true);assert.equal(api.state.transactions.some(t=>t.id==="pending"),true);
});

test("duplicate or dangling remote keys are rejected before replacing the UI",async()=>{
 const {api,db}=fixture();await api.boot();const before=JSON.stringify(api.state);
 db.transactions.push({...txn("original",99),id:"duplicate-physical-id"});
 await assert.rejects(api.load(),/dupliqué/);assert.equal(JSON.stringify(api.state),before);
 db.transactions.pop();db.transactions.push({...txn("orphan"),category_id:"unknown"});
 await assert.rejects(api.load(),/manquante/);assert.equal(JSON.stringify(api.state),before);
});

test("a fresh opening-balance insert conflicts with another device's insert",async()=>{
 const a=fixture(),b=fixture({shared:a});a.db.account_opening_balances=a.db.account_opening_balances.filter(row=>row.household_id!=="h1");b.api.bind("h1","u2");
 await Promise.all([a.api.boot(),b.api.boot()]);
 const editA=a.api.openingEdit(),editB=b.api.openingEdit();
 await a.api.opening(editA,123.45);
 await assert.rejects(b.api.opening(editB,222.22),e=>e.code==="CLOUD_OPENING_CONFLICT");
 const rows=a.db.account_opening_balances.filter(row=>row.household_id==="h1");
 assert.equal(rows.length,1);assert.equal(rows[0].amount,123.45);
});


test("atomic Assistant reconciles the actual production sync engine without re-inserting remote rows",async()=>{
 const {api,db,hooks,writes}=fixture();await api.boot();
 let calls=0;
 hooks.rpc=async(name,body)=>{
  assert.equal(body.p_household_id,"h1");
  if(name==="smart_assistant_read_rules_v31")return {data:{status:"ok",revision:null,rules:{}}};
  assert.equal(name,"smart_assistant_commit_batch_v31");calls++;
  assert.equal(body.p_actions[0].categoryId,"cat-h1");
  db.transactions.push(txn("atomic",body.p_actions[0].amountCents/100,"Fictif"));
  // A separate device writes another movement between the RPC and read-back.
  db.transactions.push(txn("other-device",12.34));
  return {data:{status:"created",count:1}};
 };
 const assistant=api.assistant(),snapshot=await assistant.readRules();
 const reply=await assistant.submit([{kind:"expense",categoryId:"food",owner:"B",amountCents:4321,date:"2026-11-02",label:"Fictif",frequency:"once"}],snapshot);
 assert.deepEqual(reply,{status:"saved",count:1,synced:true});
 assert.equal(calls,1);
 assert.equal(api.state.transactions.find(t=>t.id==="atomic").amount,43.21);
 assert.equal(api.state.transactions.find(t=>t.id==="other-device").amount,12.34);
 assert.equal(writes.length,0);
 assert.equal(api.pending,false);
});
