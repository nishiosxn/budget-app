import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
const sandbox=vm.createContext({});
vm.runInContext(fs.readFileSync("js/assistant-cloud-v31.js","utf8"),sandbox);
const create=sandbox.SmartBudgetAssistantCloudFactory.create;
const plain=value=>JSON.parse(JSON.stringify(value));
function fixture(){
 let scope={household:"household-fake",actor:"actor-fake",epoch:1},lock=false,index=0;
 let revision=null,rules={},lastResult=null,requests=[],mergeCount=0,mode="normal";
 const ids=new Map([["groceries","00000000-0000-4000-8000-000000000001"],["salary","00000000-0000-4000-8000-000000000002"]]);
 const api=create({scope:()=>scope,uuid:()=>"request-"+(++index),categories:async()=>ids,
  acquire:async()=>{if(mode==="stale")return null;assert.equal(lock,false);lock=true;return ()=>{lock=false}},
  reconcile:async()=>{assert.equal(lock,false);mergeCount++;if(mode==="reload-fail")throw Error("reload failed")},
  rpc:async(name,body)=>{
   assert.equal(body.p_household_id,scope.household);
   if(name==="smart_assistant_read_rules_v31")return {status:"ok",revision,rules};
   if(name==="smart_assistant_write_rules_v31"){
    if(body.p_revision!==revision)return {status:"conflict"};
    revision="revision-"+(++index);rules=plain(body.p_rules);return {status:"ok",revision,rules};
   }
   assert.equal(name,"smart_assistant_commit_batch_v31");assert.equal(lock,true);requests.push(plain(body));
   if(mode==="conflict")return {status:"conflict"};
   if(mode==="lost-response"){lastResult=body.p_request_id;mode="normal";throw Error("lost response")}
   return {status:lastResult===body.p_request_id?"same":"created",count:body.p_actions.length};
  }});
 return {api,ids,requests,setMode:value=>mode=value,mergeCount:()=>mergeCount,changeScope:()=>scope={household:"different-fake",actor:"actor-two",epoch:2},changeEpoch:()=>scope={...scope,epoch:scope.epoch+1}};
}
const op={kind:"expense",categoryId:"groceries",owner:"common",amountCents:1234,date:"2026-12-01",label:"Courses fictives",frequency:"once"};
test("atomic adapter sends one UUID-mapped batch, then uses ordinary reconciliation",async()=>{
 const f=fixture(),snapshot=await f.api.readRules();
 const result=await f.api.submit([op,{...op,kind:"income",categoryId:"salary",owner:"A"}],snapshot);
 assert.deepEqual(plain(result),{status:"saved",count:2,synced:true});
 assert.equal(f.requests.length,1);assert.equal(f.requests[0].p_actions[0].categoryId,f.ids.get("groceries"));assert.equal(f.requests[0].p_actions[0].owner,"common");assert.equal(f.mergeCount(),1);
});
test("lost transport response retries the exact same request without creating a second ID",async()=>{
 const f=fixture(),snapshot=await f.api.readRules();f.setMode("lost-response");
 assert.equal((await f.api.submit([op],snapshot)).status,"unknown");assert.equal(f.api.hasPending(),true);
 assert.equal((await f.api.submit([{...op,amountCents:999}],snapshot)).status,"unknown");assert.equal(f.requests.length,1);
 assert.equal((await f.api.retry()).status,"saved");assert.deepEqual(f.requests[0],f.requests[1]);assert.equal(f.api.hasPending(),false);assert.equal(f.mergeCount(),1);
});
test("committed operation remains committed when read-back fails",async()=>{
 const f=fixture(),snapshot=await f.api.readRules();f.setMode("reload-fail");
 assert.deepEqual(plain(await f.api.submit([op],snapshot)),{status:"saved",count:1,synced:false});assert.equal(f.api.hasPending(),false);assert.equal(f.requests.length,1);
});
test("stale local baseline and invalid category do not send a write",async()=>{
 const f=fixture(),snapshot=await f.api.readRules();f.setMode("stale");assert.equal((await f.api.submit([op],snapshot)).status,"stale");
 await assert.rejects(f.api.submit([{...op,categoryId:"missing"}],snapshot));assert.equal(f.requests.length,0);
});
test("shared rules round-trip through category UUIDs; stale edits surface current revision",async()=>{
 const f=fixture(),a=await f.api.readRules(),b=await f.api.readRules();
 const reply=await f.api.writeRules(a,{merchant:"id:groceries"});assert.equal(reply.status,"ok");assert.deepEqual(plain(reply.snapshot.rules),{merchant:"id:groceries"});
 const conflict=await f.api.writeRules(b,{merchant:"id:salary"});assert.equal(conflict.status,"conflict");assert.deepEqual(plain(conflict.snapshot.rules),{merchant:"id:groceries"});
 const cleared=await f.api.writeRules(conflict.snapshot,{});assert.deepEqual(plain(cleared.snapshot.rules),{});
 f.changeScope();await assert.rejects(f.api.writeRules(cleared.snapshot,{merchant:"id:groceries"}));
});
test("unknown requests cannot cross household or session boundaries",async()=>{
 const f=fixture(),snapshot=await f.api.readRules();f.setMode("lost-response");await f.api.submit([op],snapshot);f.changeScope();assert.equal(f.api.hasPending(),false);assert.equal((await f.api.retry()).status,"stale");assert.equal(f.requests.length,1);
});
test("cloud pagination returns all 1,118 rows and refuses a changing snapshot",async()=>{
 let mismatch=false,reads=0;const rows=Array.from({length:1118},(_,i)=>({id:String(i).padStart(4,"0"),household_id:"fake"}));
 const ctx=vm.createContext({document:{getElementById:()=>null},cloudSession:{user:{id:"fake-user"}},cloudClient:{from(table){assert.equal(table,"transactions");return {select(){return this},eq(k,v){assert.equal(v,"fake");return this},order(){return this},async range(start,end){reads++;return {data:rows.slice(start,end+1),count:mismatch&&start>0?1119:1118}}}}}});
 vm.runInContext(fs.readFileSync("js/cloud-household.js","utf8"),ctx);
 const res=await vm.runInContext('(activeHouseholdId="fake",cloudReadAllRows("transactions",cloudContext()))',ctx);assert.equal(res.length,1118);assert.equal(reads,3);
 mismatch=true;await assert.rejects(vm.runInContext('(activeHouseholdId="fake",cloudReadAllRows("transactions",cloudContext()))',ctx),/incomplète ou modifiée/);
});

test("a new session epoch invalidates approvals even for the same actor and household",async()=>{const f=fixture(),snapshot=await f.api.readRules();f.changeEpoch();await assert.rejects(f.api.submit([op],snapshot));await assert.rejects(f.api.writeRules(snapshot,{}));assert.equal(f.requests.length,0);});
