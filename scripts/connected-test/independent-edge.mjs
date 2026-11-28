import test from "node:test";
import assert from "node:assert/strict";
import {connected} from "./harness.mjs";
import {completeSetup,verified,rows} from "./financial-fixture.mjs";

test("v30 and the separate V3.1 endpoint coexist with disjoint pilot rosters",async t=>{
 const env=await connected(t);
 const old=await env.session(env.users[0]),next=await env.session(env.users[1]),outsider=await env.session(env.users[2]);
 const {h:a}=await completeSetup(old,"solo");
 const {h:b}=await completeSetup(next,"solo");
 await env.startAssistant(a,[old.user.id],{legacy:true});
 await env.startAssistant(b,[next.user.id],{port:8001});
 const call=(session,slug,h,body)=>session.call("/functions/v1/"+slug,{method:"POST",body:{householdId:h,...body}});
 const legacy="smart-assistant",current="smart-assistant-v31";
 for(const [session,slug,h] of [[old,legacy,a],[next,current,b]]){
  // v30 rejects unknown keys. Only V3.1 supports localOnly; both use the same deterministic command.
  const request={command:"J’ai dépensé 28 € chez Lidl.",context:{},...(slug===current?{localOnly:true}:{})};
  const response=await verified(call(session,slug,h,request),slug+" deterministic proposal");
  assert.equal(response.metering.tokens.total,0);
  assert.equal(response.result.kind,"draft");
  assert.deepEqual(await rows(session,"transactions",h),[]);
 }
 for(const [session,slug,h] of [[old,current,a],[next,legacy,b],[old,current,b],[next,legacy,a],[outsider,current,b],[outsider,legacy,a]]){
  assert.equal((await call(session,slug,h,{action:"usage"})).status,403);
 }
});
test("old variables alone cannot enable the new endpoint",async t=>{
 const env=await connected(t);
 const owner=await env.session(env.users[0]);
 const {h}=await completeSetup(owner,"solo");
 await env.startAssistant(h,[owner.user.id],{legacyVariablesOnly:true});
 const result=await owner.call("/functions/v1/smart-assistant-v31",{method:"POST",body:{householdId:h,action:"usage"}});
 assert.equal(result.ok,false);
 assert.ok([403,503].includes(result.status),String(result.status));
});
