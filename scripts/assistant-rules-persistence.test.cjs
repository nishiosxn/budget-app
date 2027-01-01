const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../js/assistant-cloud-v31.js");
const factory=globalThis.SmartBudgetAssistantCloudFactory;
test("persist across adapters, isolate households and reject stale revisions",async()=>{
 const store=new Map();
 const make=(household)=>{
  let scope={household,actor:"fictional",epoch:1};
  const adapter=factory.create({scope:()=>scope,categories:async()=>new Map([["food",household+"-food"]]),rpc:async(name,p)=>{
   assert.equal(p.p_household_id,household);
   const current=store.get(household)||{revision:0,rules:{}};
   if(name==="smart_assistant_read_rules_v31")return {status:"ok",...current};
   assert.equal(name,"smart_assistant_write_rules_v31");
   if(p.p_revision!==current.revision)return {status:"conflict"};
   const next={revision:current.revision+1,rules:{...p.p_rules}};store.set(household,next);return {status:"ok",...next};
  }});
  return {adapter,change:()=>{scope={...scope,epoch:2}}};
 };
 const a=make("fiction-a"),b=make("fiction-a"),other=make("fiction-b");
 const first=await a.adapter.readRules(),stale=await b.adapter.readRules();
 assert.equal((await a.adapter.writeRules(first,{lidl:"id:food"})).status,"ok");
 assert.equal((await b.adapter.readRules()).rules.lidl,"id:food");
 assert.equal((await other.adapter.readRules()).rules.lidl,undefined);
 assert.equal((await b.adapter.writeRules(stale,{})).status,"conflict");
 a.change();await assert.rejects(a.adapter.writeRules(first,{}));
});
