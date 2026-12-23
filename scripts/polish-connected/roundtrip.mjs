import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import test from "node:test";

test("disposable Supabase: Auth, invitation, household isolation and snapshot reconciliation",async()=>{
 const stack=JSON.parse(readFileSync(process.env.SB_POLISH_STACK,"utf8"));
 const origin="http://127.0.0.1:54321";
 assert.equal(stack.API_URL,origin);
 assert.match(stack.DB_URL,/^postgresql:\/\/postgres:postgres@127\.0\.0\.1:54322\/postgres$/);
 assert.ok(stack.ANON_KEY&&stack.SERVICE_ROLE_KEY&&stack.ANON_KEY!==stack.SERVICE_ROLE_KEY);

 async function request(path,{method="GET",token=stack.ANON_KEY,key=stack.ANON_KEY,body,
  syncVersion="20261116-hf1",generation="v31-t1"}={}){
  const headers={apikey:key,Authorization:"Bearer "+token,
   "Content-Type":"application/json",Prefer:"return=representation"};
  if(syncVersion)headers["x-smart-budget-sync-version"]=syncVersion;
  if(generation)headers["x-smart-budget-client-generation"]=generation;
  const response=await fetch(origin+path,{
   method,redirect:"error",headers,
   body:body===undefined?undefined:JSON.stringify(body)
  });
  const content=await response.text();
  return {status:response.status,ok:response.ok,data:content?JSON.parse(content):null};
 }

 async function verified(response,label){
  const result=await response;
  assert.ok(result.ok,label+" returned "+result.status+(result.data?.code?" ("+result.data.code+")":""));
  return result.data;
 }
 async function createSession(name){
  const credentials={email:name+"-"+randomUUID()+"@example.test",password:randomUUID()+"Sb!7"};
  const account=await verified(request("/auth/v1/admin/users",{
   method:"POST",key:stack.SERVICE_ROLE_KEY,token:stack.SERVICE_ROLE_KEY,body:{...credentials,email_confirm:true}
  }),"create Auth user");
  async function login(){
   const session=await verified(request("/auth/v1/token?grant_type=password",{method:"POST",body:credentials}),"login");
   assert.equal(session.user.id,account.id);
   const call=(path,options)=>request(path,{...options,token:session.access_token});
   const rpc=(name,body)=>verified(call("/rest/v1/rpc/"+name,{method:"POST",body}),name);
   return {call,rpc,login,id:account.id};
  }
  return login();
 }
 const [owner,partner,outsider]=await Promise.all(["owner","partner","outsider"].map(createSession));
 const household=session=>session.rpc("create_household",{p_name:"Foyer fictif",p_display_name:"Compte fictif"});
 const [first,second]=await Promise.all([household(owner),household(outsider)]);
 assert.notEqual(first,second);
 const invite=await owner.rpc("create_household_invite",{p_household_id:first,p_slot:"A"});
 assert.equal(await partner.rpc("accept_household_invite",{p_token:invite,p_display_name:"Partenaire fictif"}),first);

 const table=(session,name,query="",options)=>session.call("/rest/v1/"+name+query,options);
 const filter=id=>"?household_id=eq."+id;
 async function category(session,id){
  const [row]=await verified(table(session,"categories","",{
   method:"POST",body:{household_id:id,legacy_id:"courses-fictives",name:"Courses",type:"expense",
    group_name:"Vie courante",created_from:"2026-11-01",owner_slot:"B"}
  }),"insert category");
  return row.id;
 }
 const [categoryFirst,categorySecond]=await Promise.all([category(owner,first),category(outsider,second)]);
 const tx=(h,cat,legacy,amount)=>({household_id:h,category_id:cat,legacy_id:legacy,amount,
  transaction_date:"2026-11-08",owner_slot:"B",label:"Écriture fictive"});
 const insert=(session,body)=>table(session,"transactions","",{method:"POST",body});
 await verified(insert(owner,tx(first,categoryFirst,"reference",28.01)),"insert first household");
 await verified(insert(outsider,tx(second,categorySecond,"reference",19.05)),"insert second household");
 for(const syncVersion of [null,"legacy"]){
  const rejected=await table(owner,"transactions","",{
   method:"POST",body:tx(first,categoryFirst,"old-client",1),syncVersion
  });
  assert.equal(rejected.ok,false);
  assert.equal(rejected.data?.code,"P0001");
 }

 const [memberRows,outsiderRows]=await Promise.all([
  verified(table(partner,"transactions",filter(first)),"member read"),
  verified(table(outsider,"transactions",filter(first)),"outsider read")
 ]);
 assert.deepEqual(memberRows.map(row=>Number(row.amount)),[28.01]);
 assert.deepEqual(outsiderRows,[]);
 const denied=await insert(outsider,tx(first,categoryFirst,"outside",1));
 assert.equal(denied.status,403);
 assert.equal(denied.data?.code,"42501");
 assert.deepEqual(await verified(table(outsider,"transactions",filter(first),{
  method:"PATCH",body:{amount:1}
 }),"outsider update with RLS"),[]);

 const sql=statement=>execFileSync("psql",[stack.DB_URL,"-X","-q","-v","ON_ERROR_STOP=1","-Atc",statement],
  {encoding:"utf8"}).trim();
 const snapshot=sql("select smart_budget_backups.capture_snapshot('manual')");
 assert.match(snapshot,/^[0-9]+$/);
 await verified(insert(partner,tx(first,categoryFirst,"later",8.03)),"insert after snapshot");
 const backup=JSON.parse(sql("select json_build_object('tables',count(*),'added',sum(added_since),'changed',sum(changed_since),'missing',sum(missing_since)) from smart_budget_backups.compare_snapshot("+snapshot+")"));
 assert.deepEqual(backup,{tables:8,added:1,changed:0,missing:0});
 const [savedRows,savedCents]=sql("select row_count||':'||(select sum((item->>'amount')::numeric*100)::integer from jsonb_array_elements(rows) item) from smart_budget_backups.snapshot_tables where source_table='transactions' and snapshot_id="+snapshot).split(":");
 assert.deepEqual([savedRows,savedCents],["2","4706"]);

 const restored=JSON.parse(sql(`
  begin;
  create temporary table recovered_transactions (like public.transactions including indexes);
  insert into recovered_transactions
   select item.* from smart_budget_backups.snapshot_tables snapshot_table
   cross join lateral jsonb_populate_recordset(null::public.transactions,snapshot_table.rows) item
   where snapshot_id=${snapshot} and source_table='transactions';
  insert into recovered_transactions select * from public.transactions
   where household_id='${first}'::uuid and legacy_id='later'
   on conflict (id) do nothing;
  select json_build_object('count',count(*),'ids',count(distinct id),'cents',sum((amount*100)::integer))
   from recovered_transactions;
  rollback;
 `));
 assert.deepEqual(restored,{count:3,ids:3,cents:5509});

 const otherDevice=await owner.login();
 await verified(owner.call("/auth/v1/logout?scope=local",{method:"POST"}),"logout");
 assert.equal((await verified(otherDevice.call("/auth/v1/user"),"independent Auth session")).id,owner.id);
 const rows=await verified(table(otherDevice,"transactions",filter(first)),"second session re-read");
 assert.deepEqual(rows.map(row=>Number(row.amount)).sort((a,b)=>a-b),[8.03,28.01]);
 const row=rows.find(item=>item.legacy_id==="reference");
 assert.ok(row.id&&row.updated_at);
 const staleRevision="?id=eq."+row.id+"&updated_at=eq."+encodeURIComponent(row.updated_at);
 const update=(session,amount)=>verified(table(session,"transactions",staleRevision,{
  method:"PATCH",body:{amount}
 }),"write with optimistic revision");
 const updates=await Promise.all([update(otherDevice,28.02),update(partner,28.03)]);
 assert.deepEqual(updates.map(items=>items.length).sort(),[0,1]);
 const [latest]=await verified(table(partner,"transactions","?id=eq."+row.id),"read winning revision");
 assert.equal(latest.amount,updates.flat()[0].amount);

 // Real PostgREST/JWT calls from two authenticated clients on the disposable stack.
 const action=(amountCents,owner="common")=>({kind:"expense",categoryId:categoryFirst,owner,amountCents,date:"2026-11-09",label:"Assistant fictif"});
 const batch=(session,request,actions,household=first)=>session.rpc("smart_assistant_commit_batch_v31",{p_household_id:household,p_request_id:request,p_actions:actions});
 const requestId=randomUUID();
 const same=await Promise.all([batch(otherDevice,requestId,[action(1234)]),batch(otherDevice,requestId,[action(1234)])]);
 assert.deepEqual(same.map(x=>x.status).sort(),["created","same"]);
 const racing=await Promise.all([batch(otherDevice,randomUUID(),[action(5678,"A")]),batch(partner,randomUUID(),[action(5678,"A")])]);
 assert.deepEqual(racing.map(x=>x.status).sort(),["conflict","created"]);
 assert.equal((await batch(partner,randomUUID(),[action(5679),action(5679)])).status,"conflict");
 assert.equal((await batch(outsider,randomUUID(),[action(5677)])).status,"forbidden");
 const rules=await otherDevice.rpc("smart_assistant_write_rules_v31",{p_household_id:first,p_revision:null,p_rules:{courses:categoryFirst}});
 assert.equal(rules.status,"ok");
 assert.deepEqual(await partner.rpc("smart_assistant_read_rules_v31",{p_household_id:first}),rules);
 assert.equal((await outsider.rpc("smart_assistant_read_rules_v31",{p_household_id:first})).status,"forbidden");
 const [editA,editB]=await Promise.all([otherDevice,partner].map((session,i)=>session.rpc("smart_assistant_write_rules_v31",{p_household_id:first,p_revision:rules.revision,p_rules:{["enseigne "+i]:categoryFirst}})));
 assert.deepEqual([editA.status,editB.status].sort(),["conflict","ok"]);
 const afterBatch=await verified(table(partner,"transactions",filter(first)),"assistant rows on other device");
 assert.deepEqual(afterBatch.filter(row=>row.metadata?.origin==="smart-assistant-v31").map(row=>Number(row.amount)).sort((a,b)=>a-b),[12.34,56.78]);
 const noReceiptAccess=await table(partner,"smart_assistant_v31_receipts",filter(first));
 assert.equal(noReceiptAccess.ok,false);

});
