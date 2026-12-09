import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import test from "node:test";

const stack=JSON.parse(readFileSync(process.env.SB_T2_STACK,"utf8"));
const origin="http://127.0.0.1:54321";
assert.equal(stack.API_URL,origin);
const dbUrl=new URL(stack.DB_URL);
sameLoopback(dbUrl);
function sameLoopback(url){assert.deepEqual([url.protocol,url.host,url.pathname,url.username,url.password,url.search,url.hash],["postgresql:","127.0.0.1:54322","/postgres","postgres","postgres","",""])}

assert.ok(stack.ANON_KEY&&stack.SERVICE_ROLE_KEY&&stack.ANON_KEY!==stack.SERVICE_ROLE_KEY);
const fixture=JSON.parse(readFileSync(new URL("./catalog.json",import.meta.url),"utf8"));
const stable="e2072063b30712ffcd1a27dc1f6adffce0d27965";
const sql=statement=>execFileSync("psql",[stack.DB_URL,"-X","-q","-v","ON_ERROR_STOP=1","-Atc","set search_path=public,pg_catalog; "+statement],{encoding:"utf8"}).trim();
const get=statement=>JSON.parse(sql(statement));
const lit=s=>"'"+s.replaceAll("'","''")+"'";
const list=fixture.tables.map(t=>lit(t.name)).join(",");
const same=(a,b)=>assert.deepEqual(a,b);
const fields=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const sorted=(items,keys)=>items.slice().sort((a,b)=>keys.map(k=>String(a[k])).join("|").localeCompare(keys.map(k=>String(b[k])).join("|")));
const json=(q)=>"select coalesce(jsonb_agg(to_jsonb(x)),'[]') from ("+q+") x";
const tables=fixture.tables.map(t=>t.name);

async function req(path,{method="GET",token=stack.ANON_KEY,key=stack.ANON_KEY,body,version="20261116-hf1",headers={}}={}){
 assert.ok(path.startsWith("/rest/v1/")||path.startsWith("/auth/v1/"));
 const response=await fetch(origin+path,{method,redirect:"error",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Prefer:"return=representation",...(version?{"x-smart-budget-sync-version":version}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const text=await response.text();
 return {ok:response.ok,status:response.status,data:text?JSON.parse(text):null,count:Number(response.headers.get("content-range")?.split("/")[1]||NaN)};
}
const ok=async(p,label="request")=>{const r=await p;assert.ok(r.ok,label+" status "+r.status+" "+JSON.stringify(r.data));return r.data};
const denied=async(p,code)=>{const r=await p;assert.equal(r.ok,false,JSON.stringify(r));if(code)assert.equal(r.data?.code,code);return r};
async function user(){
 const credentials={email:randomUUID()+"@example.test",password:randomUUID()+"Sb!7"};
 const account=await ok(req("/auth/v1/admin/users",{method:"POST",token:stack.SERVICE_ROLE_KEY,key:stack.SERVICE_ROLE_KEY,body:{...credentials,email_confirm:true}}),"create fixture account");
 async function login(){
  const session=await ok(req("/auth/v1/token?grant_type=password",{method:"POST",body:credentials}),"login");
  assert.equal(session.user.id,account.id);
  const call=(path,options)=>req(path,{...options,token:session.access_token});
  return {id:account.id,accessToken:session.access_token,login,call,table:(t,query="",options)=>call("/rest/v1/"+t+query,options),rpc:(n,body)=>call("/rest/v1/rpc/"+n,{method:"POST",body})};
 }
 return login();
}
const f=(k,v)=>k+"=eq."+encodeURIComponent(v);
const filter=(...pairs)=>"?"+pairs.map(([k,v])=>f(k,v)).join("&");
const insert=(u,t,body,version)=>u.table(t,"",{method:"POST",body,version});
const patch=(u,t,q,body,version)=>u.table(t,q,{method:"PATCH",body,version});
const remove=(u,t,q,version)=>u.table(t,q,{method:"DELETE",version});
const byH=h=>filter(["household_id",h]);
const byId=id=>filter(["id",id]);
const provision=u=>ok(u.rpc("ensure_personal_household",{p_household_name:"Foyer fictif",p_display_name:"Compte fictif"}));
const payload=(h,cat,legacy,amount=28.01)=>({household_id:h,category_id:cat,legacy_id:legacy,amount,transaction_date:"2026-11-08",owner_slot:"B",label:"Écriture fictive",metadata:{type:"expense"}});
const category=(h,id)=>({household_id:h,legacy_id:id,name:"Courses",type:"expense",group_name:"Vie courante",created_from:"2026-11-01",owner_slot:"B"});
const recurrence=(h,cat,id)=>({household_id:h,category_id:cat,legacy_id:id,amount:12.34,start_month:"2026-11-01",start_day:8,owner_slot:"B",metadata:{type:"expense",seriesId:id},excluded_months:["2026-12"],overrides:{"2027-01":{amount:20.01}}});
const budget=(h,cat)=>({household_id:h,category_id:cat,month:"2026-11-01",planned_amount:500,scope:"forward",owner_slot:"B"});
const opening=(h,slot="B",amount=123.45)=>({household_id:h,month:"2026-11-01",owner_slot:slot,amount,updated_at:new Date().toISOString()});

test("T2 catalog parity: tables, columns, RLS, constraints, indexes, policies, privileges, triggers, RPCs and realtime",()=>{
 const actual=get(json("select c.relname name,c.relrowsecurity rls,c.relforcerowsecurity force,(select jsonb_agg(jsonb_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'notnull',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,'default',pg_get_expr(d.adbin,d.adrelid)) order by a.attnum) from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) columns from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ("+list+")"));
 same(sorted(actual,["name"]),sorted(fixture.tables,["name"]));
 const rel=" join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ("+list+")";
 same(sorted(get(json("select c.relname as table,k.conname name,k.contype type,pg_get_constraintdef(k.oid) definition from pg_constraint k"+rel)),["table","name"]),sorted(fixture.constraints,["table","name"]));
 const indexes=get(json("select c.relname as table,i.relname name,pg_get_indexdef(i.oid) definition from pg_index x join pg_class c on c.oid=x.indrelid join pg_namespace n on n.oid=c.relnamespace join pg_class i on i.oid=x.indexrelid where n.nspname='public' and c.relname in ("+list+") and not exists(select 1 from pg_constraint k where k.conindid=i.oid and k.contype in ('p','u','x'))"));
 same(sorted(indexes,["table","name"]),sorted(fixture.indexes,["table","name"]));
 same(sorted(get(json("select * from pg_policies where schemaname='public' and tablename in ("+list+")")),["tablename","policyname"]),sorted(fixture.policies,["tablename","policyname"]));
 const tableGrants=get(json("select table_name,grantee,privilege_type from information_schema.table_privileges where table_schema='public' and table_name in ("+list+") and grantee in ('PUBLIC','anon','authenticated','service_role')"));
 same(sorted(tableGrants,["table_name","grantee","privilege_type"]),sorted(fixture.table_grants,["table_name","grantee","privilege_type"]));
 const columnGrants=get(json("select column_name,table_name,grantee,privilege_type from information_schema.column_privileges cp where table_schema='public' and table_name in ("+list+") and grantee in ('PUBLIC','anon','authenticated','service_role') and not exists(select 1 from information_schema.table_privileges tp where tp.table_schema=cp.table_schema and tp.table_name=cp.table_name and tp.grantee=cp.grantee and tp.privilege_type=cp.privilege_type)"));
 same(sorted(columnGrants,["table_name","grantee","privilege_type","column_name"]),sorted(fixture.column_grants,["table_name","grantee","privilege_type","column_name"]));
 const triggers=get(json("select c.relname as table,t.tgname name,pg_get_triggerdef(t.oid) definition,t.tgenabled enabled from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ("+list+") and not t.tgisinternal"));
 same(sorted(triggers,["table","name"]),sorted(fixture.triggers,["table","name"]));
 assert.equal(triggers.filter(t=>t.name==="incident_20261116_maintenance_lock"&&t.enabled==="O").length,6);
 const pub=get(json("select tablename from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ("+list+")")).map(t=>t.tablename).sort();
 same(pub,fixture.publication.slice().sort());
 const functions=fixture.functions.filter(f=>f.definition);
 for(const fn of functions){
  const [a]=get(json("select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) args,p.prosecdef definer,p.proconfig config,has_function_privilege('anon',p.oid,'execute') anon,has_function_privilege('authenticated',p.oid,'execute') authenticated,has_function_privilege('service_role',p.oid,'execute') service_role,has_function_privilege('public',p.oid,'execute') public,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname="+lit(fn.schema)+" and p.proname="+lit(fn.name)));
  assert.ok(a,fn.name);
  same({...a,definition:a.definition.replaceAll("\r","").trim()},{...fn,definition:fn.definition.replaceAll("\r","").trim()});
 }
 for(const fn of fixture.functions.filter(f=>!f.definition)){assert.equal(fn.anon,false,fn.name);assert.equal(fn.authenticated,false,fn.name);assert.equal(fn.public,false,fn.name)}
 for(const grant of fixture.schema_grants)assert.equal(sql("select has_schema_privilege("+lit(grant.role)+","+lit(grant.schema)+",'USAGE')"),grant.usage?"t":"f");
});

test("T2 real REST: roles, invitations, isolation, version guards and uniqueness",async()=>{
 const [owner,partner,outsider,guest]=await Promise.all([user(),user(),user(),user()]);
 const [h1,h2]=await Promise.all([provision(owner),provision(outsider)]);
 same(await Promise.all([provision(owner),provision(owner)]),[h1,h1]);
 const invite=await ok(owner.rpc("create_household_invite",{p_household_id:h1,p_slot:"A"}));
 assert.equal(await ok(partner.rpc("accept_household_invite",{p_token:invite,p_display_name:"Partenaire"})),h1);
 await denied(guest.rpc("accept_household_invite",{p_token:invite,p_display_name:"Invité"}));
 await denied(partner.rpc("create_household_invite",{p_household_id:h1,p_slot:"A"}));
 await denied(owner.rpc("create_household_invite",{p_household_id:h1,p_slot:"A"}));
 await denied(outsider.rpc("create_household_invite",{p_household_id:h1,p_slot:"A"}));
 await denied(req("/rest/v1/rpc/ensure_personal_household",{method:"POST",body:{p_household_name:"Interdit",p_display_name:"Anonyme"}}));
 await denied(owner.rpc("create_household",{p_name:"Interdit",p_display_name:"Ancien RPC"}));
 await denied(owner.table("household_members",byH(h1),{method:"PATCH",body:{role:"owner"}}),"42501");
 await denied(guest.table("household_members","",{method:"POST",body:{household_id:h1,user_id:guest.id,role:"member",display_name:"Intrus",slot:"A"}}),"42501");
 await denied(owner.table("households","",{method:"POST",body:{name:"Interdit",created_by:owner.id}}),"42501");
 for(const u of [owner,partner,outsider,guest])for(const t of ["app_admins","admin_audit_log","smart_assistant_pilot_batch_receipts"])await denied(u.table(t));
 same(await ok(partner.table("household_invites",byH(h1))),[]);
 same(await ok(guest.table("household_members",byH(h1))),[]);
 const [c1]=await ok(insert(owner,"categories",category(h1,"cat")));
 const [c2]=await ok(insert(outsider,"categories",category(h2,"cat")));
 const [tx1]=await ok(insert(owner,"transactions",payload(h1,c1.id,"reference")));
 await ok(insert(outsider,"transactions",payload(h2,c2.id,"reference",19.05)));
 const [rec1]=await ok(insert(owner,"recurrences",recurrence(h1,c1.id,"monthly")));
 const [rec2]=await ok(insert(outsider,"recurrences",recurrence(h2,c2.id,"monthly")));
 const [b1]=await ok(insert(owner,"budgets",budget(h1,c1.id)));
 await ok(insert(outsider,"budgets",budget(h2,c2.id)));
 await ok(insert(owner,"account_opening_balances",opening(h1)));
 await ok(insert(outsider,"account_opening_balances",opening(h2)));
 for(const t of ["households","household_members","categories","budgets","transactions","recurrences","account_opening_balances"]){
  const q=t==="households"?byId(h1):byH(h1);
  assert.ok((await ok(partner.table(t,q))).length>0,t);
  for(const u of [outsider,guest])same(await ok(u.table(t,q)),[]);
  await denied(req("/rest/v1/"+t+q));
 }
 for(const [t,row,q,edit] of [
  ["categories",category(h1,"outside"),byId(c1.id),{name:"intrus"}],
  ["budgets",{...budget(h1,c1.id),month:"2027-01-01"},byId(b1.id),{planned_amount:1}],
  ["transactions",payload(h1,c1.id,"outside"),byId(tx1.id),{amount:1}],
  ["recurrences",recurrence(h1,c1.id,"outside"),byId(rec1.id),{amount:1}],
  ["account_opening_balances",opening(h1,"A"),byH(h1),{amount:1}]
 ]){
  await denied(insert(outsider,t,row),"42501");
  same(await ok(patch(outsider,t,q,edit)),[]);
  same(await ok(remove(outsider,t,q)),[]);
 }
 same(await ok(patch(partner,"households",byId(h1),{name:"Intrus"})),[]);
 await denied(patch(owner,"categories",byId(c1.id),{type:"income"}),"42501");
 await denied(patch(owner,"budgets",byId(b1.id),{month:"2027-01-01"}),"42501");
 await denied(patch(owner,"transactions",byId(tx1.id),{legacy_id:"changed"}),"42501");
 await denied(patch(owner,"transactions",byId(tx1.id),{household_id:h2}),"42501");
 await denied(insert(owner,"transactions",payload(h1,c2.id,"foreign-cat")),"23503");
 await denied(insert(owner,"transactions",{...payload(h1,c1.id,"foreign-owner"),owner_user_id:outsider.id}),"42501");
 // The actual stable recurrence FK does not include household_id: record the gap,
 // and test a NOT VALID composite FK candidate separately on the disposable database.
 const probe=await insert(owner,"transactions",{...payload(h1,c1.id,"foreign-recurrence"),recurrence_id:rec2.id});
 assert.ok(probe.ok,"Stable cross-household recurrence FK differs from the captured contract");
 await ok(remove(owner,"transactions",byId(probe.data[0].id)));
 sql("alter table public.transactions add constraint t2_candidate_recurrence_household_fk foreign key(recurrence_id,household_id) references public.recurrences(id,household_id) on delete set null (recurrence_id) not valid");
 try{
  await denied(insert(owner,"transactions",{...payload(h1,c1.id,"foreign-recurrence"),recurrence_id:rec2.id}),"23503");
  const [linked]=await ok(insert(owner,"transactions",{...payload(h1,c1.id,"same-recurrence"),recurrence_id:rec1.id}));
  await ok(remove(owner,"recurrences",byId(rec1.id)));
  const [after]=await ok(owner.table("transactions",byId(linked.id)));assert.equal(after.recurrence_id,null);assert.equal(after.household_id,h1);
 }finally{sql("alter table public.transactions drop constraint t2_candidate_recurrence_household_fk")}
 // Check all six historical triggers with an actual own-row write.
 const changes=[
  ["households",byId(h1),{name:"Foyer fictif"}],["categories",byId(c1.id),{name:"Courses"}],
  ["budgets",byId(b1.id),{planned_amount:501.01}],["transactions",byId(tx1.id),{amount:29.01}],
  ["recurrences",byId(rec2.id),{amount:14.01},outsider],["account_opening_balances",byH(h1),{amount:120.01}]
 ];
 for(const [t,q,edit,u=owner] of changes){
  for(const v of [null,"legacy"])await denied(patch(u,t,q,edit,v),"P0001");
  assert.equal((await ok(patch(u,t,q,edit))).length,1,t);
 }
 for(const [t,body] of [["categories",category(h1,"duplicate")],["transactions",payload(h1,c1.id,"duplicate",1.01)],["recurrences",recurrence(h1,c1.id,"duplicate")],["budgets",{...budget(h1,c1.id),month:"2027-01-01"}],["account_opening_balances",opening(h1,"A")]]){
  const results=await Promise.all([insert(owner,t,body),insert(partner,t,body)]);
  same(results.map(x=>x.ok).sort(),[false,true]);
  assert.equal(results.find(x=>!x.ok).data.code,"23505",t);
 }
 const [row]=await ok(owner.table("transactions",byId(tx1.id)));
 const rev=filter(["id",row.id],["household_id",h1],["updated_at",row.updated_at]);
 const writes=await Promise.all([patch(owner,"transactions",rev,{amount:28.02}),patch(partner,"transactions",rev,{amount:28.03})]);
 const winning=await Promise.all(writes.map(r=>ok(r)));same(winning.map(r=>r.length).sort(),[0,1]);
 const [latest]=await ok(owner.table("transactions",byId(row.id)));assert.notEqual(latest.updated_at,row.updated_at);assert.equal(Number(latest.amount),Number(winning.flat()[0].amount));
 const [o]=await ok(owner.table("account_opening_balances",byH(h1)+"&owner_slot=eq.B"));
 const oq=byH(h1)+"&month=eq.2026-11-01&owner_slot=eq.B&"+f("updated_at",o.updated_at)+"&"+f("amount",o.amount);
 const results=await Promise.all([patch(owner,"account_opening_balances",oq,{amount:1.02,updated_at:new Date(Date.now()+1).toISOString()}),patch(partner,"account_opening_balances",oq,{amount:2.03,updated_at:new Date(Date.now()+2).toISOString()})]);
 same((await Promise.all(results.map(r=>ok(r)))).map(r=>r.length).sort(),[0,1]);
 console.log("T2 finding reproduced: stable recurrence FK admits foreign recurrence reference; candidate rejects it. No hosted change.");
});

test("T2 candidate hardening: least privilege and immutable opening-balance identity",async()=>{
 const owner=await user(),h=await provision(owner),other=await user(),h2=await provision(other);
 const [row]=await ok(insert(owner,"account_opening_balances",opening(h)));
 const before=sql("select count(*) from public.account_opening_balances");
 assert.equal(sql("select has_table_privilege('authenticated','public.account_opening_balances','TRUNCATE')"),"t");
 // The real catalog grants TRUNCATE; confirm the SQL role can use it in a rollback.
 assert.equal(sql("begin; set local role authenticated; truncate public.account_opening_balances; reset role; select count(*) from public.account_opening_balances; rollback"),"0");
 assert.equal(sql("select count(*) from public.account_opening_balances"),before);
 const invite=await ok(other.rpc("create_household_invite",{p_household_id:h2,p_slot:"A"}));
 assert.equal(await ok(owner.rpc("accept_household_invite",{p_token:invite,p_display_name:"Membre de deux foyers"})),h2);
 const query=byH(h)+"&month=eq.2026-11-01&owner_slot=eq.B";
 // Baseline allows the member of both households to relocate a balance.
 const [moved]=await ok(patch(owner,"account_opening_balances",query,{household_id:h2}));
 assert.equal(moved.household_id,h2);
 await ok(patch(owner,"account_opening_balances",byH(h2)+"&month=eq.2026-11-01&owner_slot=eq.B",{household_id:h}));
 execFileSync("psql",[stack.DB_URL,"-X","-v","ON_ERROR_STOP=1","-f",new URL("./candidate-hardening.sql",import.meta.url).pathname],{encoding:"utf8"});
 for(const privilege of ["TRUNCATE","REFERENCES","TRIGGER"])assert.equal(sql("select has_table_privilege('authenticated','public.account_opening_balances',"+lit(privilege)+")"),"f");
 assert.throws(()=>sql("begin; set local role authenticated; truncate public.account_opening_balances; rollback"),/permission denied/i);
 await denied(patch(owner,"account_opening_balances",query,{household_id:h2}),"23514");
 await denied(patch(owner,"account_opening_balances",query,{month:"2026-12-01"}),"23514");
 assert.equal((await ok(patch(owner,"account_opening_balances",query,{amount:row.amount+1}))).length,1);
 const [c1]=await ok(insert(owner,"categories",category(h,"candidate")));
 const [c2]=await ok(insert(other,"categories",category(h2,"candidate")));
 const [foreign]=await ok(insert(other,"recurrences",recurrence(h2,c2.id,"candidate")));
 await denied(insert(owner,"transactions",{...payload(h,c1.id,"candidate-foreign"),recurrence_id:foreign.id}),"23503");
 console.log("T2 hardening candidate: validated FK, restricted SQL grants and unchanged opening key; disposable only.");
});

function clientSource(ref,name){
 return ref?execFileSync("git",["show",ref+":js/"+name+".js"],{encoding:"utf8"}):readFileSync(new URL("../../js/"+name+".js",import.meta.url),"utf8");
}
function actualClient(ref,session,household){
 const names=["storage","auth","cloud-household","account-balances","cloud-state-core","cloud-load","cloud-save","cloud-sync-v25","cloud-realtime"];
 const src=names.map(n=>clientSource(ref,n)).join("\n");
 const cfg=clientSource(ref,"supabase-client"),header=cfg.match(/"x-smart-budget-sync-version":"([^"]+)"/)?.[1];
 assert.equal(header,"20261116-hf1");
 const generation=cfg.match(/"x-smart-budget-client-generation":"([^"]+)"/)?.[1];
 const env={online:{onLine:true},loss:null,requests:[],writes:[],status:null,storage:new Map(),listeners:{}};
 class Query{
  constructor(t){this.t=t;this.params=new URLSearchParams();this.method="GET";this.headers={};this.shape="list"}
  select(fields,opts={}){this.params.set("select",fields);if(opts.count==="exact")this.headers.Prefer="return=representation,count=exact";return this}
  eq(k,v){this.params.set(k,"eq."+v);return this}
  order(k){this.params.set("order",[this.params.get("order"),k+".asc"].filter(Boolean).join(","));return this}
  range(a,b){this.params.set("offset",String(a));this.params.set("limit",String(b-a+1));return this}
  single(){this.shape="single";return this}
  maybeSingle(){this.shape="maybe";return this}
  update(body){this.method="PATCH";this.body=body;return this}
  insert(body){this.method="POST";this.body=body;return this}
  upsert(body,{onConflict}){this.method="POST";this.body=body;this.params.set("on_conflict",onConflict);this.headers.Prefer="return=representation,resolution=merge-duplicates";return this}
  then(ok,err){return this.run().then(ok,err)}
  async run(){
   if(!env.online.onLine)throw Error("offline fixture");
   const q=this.params.toString(),r=await session.table(this.t,q?"?"+q:"",{method:this.method,body:this.body,headers:{...this.headers,...(generation?{"x-smart-budget-client-generation":generation}:{})},version:header});
   env.requests.push({table:this.t,method:this.method,q});
   if(this.method!=="GET")env.writes.push({table:this.t,method:this.method,body:this.body,ok:r.ok});
   if(r.ok&&env.loss&&env.loss(this)){env.loss=null;throw Error("lost acknowledgement fixture")}
   if(!r.ok)return {data:null,error:r.data,count:r.count};
   if(this.shape==="single"&&r.data.length!==1||this.shape==="maybe"&&r.data.length>1)return {data:null,error:{code:"PGRST116"}};
   return {data:this.shape==="list"?r.data:r.data[0]||null,error:null,count:r.count};
  }
 }
 env.cloudClient={from:t=>new Query(t),removeChannel(){}};
 env.document={getElementById:()=>null,addEventListener(){}};
 env.window={addEventListener:(k,v)=>env.listeners[k]=v};
 env.localStorage={get length(){return env.storage.size},key:i=>[...env.storage.keys()][i],getItem:k=>env.storage.get(k)||null,setItem:(k,v)=>env.storage.set(k,v),removeItem:k=>env.storage.delete(k)};
 const api=new Function("env","session","household",[
  'const {cloudClient,document,window,localStorage}=env,navigator=env.online;',
  'const setTimeout=()=>1,clearTimeout=()=>{},console={error(){},warn(){},log(){}};',
  'const cloneData=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),monthKey=x=>x,currentMonthLabel=()=>"2026-11",uid=()=>"fixture";',
  'const DEFAULT_HOUSEHOLD={name:"Fixture",personB:"Alex",personA:"Camille",mode:"couple"},NEUTRAL_INCOME_TEMPLATE=[],NEUTRAL_EXPENSE_TEMPLATE=[],INCOME_CATEGORIES=[],EXPENSE_CATEGORIES=[],STORAGE_KEY="fixture",ACTIVE_HOUSEHOLD_KEY="active",PREVIOUS_STORAGE_KEYS=[],PREVIOUS_ACTIVE_HOUSEHOLD_KEYS=[];',
  'function reloadUiFromState(){applyCategoryState()}',
  src,
  'setCloudStatus=(message,status)=>env.status={message,status};cloudSession={user:{id:session.id}};activeHouseholdId=household;activeMembership={household_id:household,role:"owner"};if(typeof cloudBoundUserId!=="undefined")cloudBoundUserId=session.id;',
  'return {get state(){return state},get pending(){return cloudUnsyncedSession},get conflict(){return cloudSyncConflict},async boot(){await cloudLoadState({initial:true});cloudSyncReady=true},load:cloudLoadState,push:cloudPushLocalStateV25,edit(fn){fn(state);saveState()},async opening(amount){const key="2026-11|B";if(typeof writeAccountOpeningBalance==="function"){const row=await writeAccountOpeningBalance({ctx:cloudContext(),key,month:"2026-11-01",slot:"B",exists:accountOpeningBalances.has(key),version:accountOpeningVersions.get(key),amount:accountOpeningBalances.get(key)},amount);return row}const result=await cloudClient.from("account_opening_balances").upsert({household_id:household,month:"2026-11-01",owner_slot:"B",amount,updated_at:new Date().toISOString()},{onConflict:"household_id,month,owner_slot"}).select("*").single();if(result.error)throw result.error;return result.data}};'
 ].join("\n"))(env,session,household);
 return {api,env};
}
const operation=(id,amount)=>({id,type:"expense",category:"food",owner:"B",amount,date:"2026-11-08",label:"Fictif"});

test("T2 coexistence: pinned V3.0.2 and candidate V3.1 actual sync engines over disposable PostgREST with hardening candidate",async()=>{
 const owner=await user(),h=await provision(owner),other=await owner.login();
 const [cat]=await ok(insert(owner,"categories",category(h,"food")));await ok(insert(owner,"budgets",budget(h,cat.id)));
 const a=actualClient(stable,owner,h),b=actualClient(null,other,h);
 await Promise.all([a.api.boot(),b.api.boot()]);
 a.api.edit(s=>s.transactions.push(operation("stable",12.34)));
 b.api.edit(s=>s.transactions.push(operation("candidate",23.45)));
 await a.api.push();await b.api.push();await a.api.load();
 const ids=c=>c.api.state.transactions.map(t=>t.id).sort();
 same(ids(a),["candidate","stable"]);same(ids(b),["candidate","stable"]);
 b.api.edit(s=>s.transactions.push(operation("lost-response",34.56),{...operation("series",4.56),scope:"forward",seriesId:"series",excludedMonths:["2026-12"],overrides:{"2027-01":{amount:5.67}}}));
 b.env.loss=q=>q.t==="transactions"&&q.method==="POST";
 await assert.rejects(b.api.push(),/lost acknowledgement/);
 await b.api.push();await a.api.load();
 const rows=await ok(owner.table("transactions",byH(h)));
 same(rows.map(t=>t.legacy_id).sort(),["candidate","lost-response","stable"]);
 assert.equal(rows.reduce((sum,t)=>sum+Math.round(Number(t.amount)*100),0),7035);
 const recs=await ok(owner.table("recurrences",byH(h)));assert.equal(recs.length,1);same(recs[0].excluded_months,["2026-12"]);
 assert.equal(a.api.state.transactions.find(t=>t.id==="series").overrides["2027-01"].amount,5.67);
 await a.api.opening(100.01);await b.api.load();await b.api.opening(200.02);
 const balances=await ok(owner.table("account_opening_balances",byH(h)));assert.equal(balances.length,1);assert.equal(Number(balances[0].amount),200.02);
 // Candidate archives a row, stable can subsequently read and write new data.
 await b.api.load();b.api.edit(s=>s.transactions=s.transactions.filter(t=>t.id!=="candidate"));await b.api.push();
 await a.api.load();assert.equal(ids(a).includes("candidate"),false);
 a.api.edit(s=>s.transactions.push(operation("after-candidate",7.89)));await a.api.push();await b.api.load();
 same(ids(a),ids(b));assert.equal(ids(b).includes("after-candidate"),true);
 // Confirm actual PostgREST pagination rather than the T1 in-memory simulator.
 for(let start=0;start<1202;start+=400){
  const body=Array.from({length:Math.min(400,1202-start)},(_,i)=>payload(h,cat.id,"bulk-"+(start+i),1.01));
  await ok(owner.table("transactions","",{method:"POST",body,headers:{Prefer:"return=minimal"}}));
 }
 const exact=await owner.table("transactions",byH(h)+"&archived_at=is.null",{headers:{Prefer:"count=exact",Range:"0-0"}});
 assert.ok(exact.ok&&Number.isSafeInteger(exact.count));
 await b.api.load();const tx=b.api.state.transactions.filter(t=>t.scope!=="forward");
 assert.equal(tx.length,exact.count);assert.equal(new Set(tx.map(t=>t.id)).size,tx.length);
 assert.equal(tx.filter(t=>t.id.startsWith("bulk-")).length,1202);
 await a.api.load();
 console.log("T2 large-household read: stable active transactions "+a.api.state.transactions.filter(t=>t.scope!=="forward").length+"; candidate "+tx.length+"; expected "+exact.count+". No stable writes attempted after large read.");
});


test("T2 realtime: independent household subscriptions receive only their own rows", {timeout:30000}, async()=>{
 const [a,b]=await Promise.all([user(),user()]);
 const [h1,h2]=await Promise.all([provision(a),provision(b)]);
 const [[c1],[c2]]=await Promise.all([ok(insert(a,"categories",category(h1,"realtime"))),ok(insert(b,"categories",category(h2,"realtime")))]);
 const connect=session=>new Promise((resolve,reject)=>{
  const ws=new WebSocket("ws://127.0.0.1:54321/realtime/v1/websocket?apikey="+encodeURIComponent(stack.ANON_KEY)+"&vsn=1.0.0");
  const topic="realtime:t2-"+randomUUID(),events=[];
  const timer=setTimeout(()=>{ws.close();reject(Error("Realtime subscription timeout"))},12000);
  ws.addEventListener("open",()=>ws.send(JSON.stringify({topic,event:"phx_join",ref:"1",payload:{config:{broadcast:{self:false,ack:false},presence:{key:""},postgres_changes:[{event:"INSERT",schema:"public",table:"transactions"}]},access_token:session.accessToken}})));
  ws.addEventListener("error",()=>{clearTimeout(timer);ws.close();reject(Error("Realtime connection failed"))});
  ws.addEventListener("message",e=>{
   const m=JSON.parse(e.data);
   if(m.event==="phx_reply"&&m.ref==="1"&&m.payload?.status!=="ok"){clearTimeout(timer);ws.close();reject(Error("Realtime join denied"))}
   if(m.event==="system"&&m.payload?.extension==="postgres_changes"&&m.payload?.status==="ok"){clearTimeout(timer);resolve({ws,events})}
   if(m.event==="postgres_changes"){const row=m.payload?.data?.record;if(row)events.push(row)}
  });
 });
 const connected=await Promise.all([connect(a),connect(b)]);
 try{
  for(const [u,h,c,id] of [[a,h1,c1,"a-1"],[b,h2,c2,"b-1"],[a,h1,c1,"a-end"],[b,h2,c2,"b-end"]])await ok(insert(u,"transactions",payload(h,c.id,id)));
  const until=Date.now()+10000;
  while(Date.now()<until&&!connected.every((s,i)=>s.events.some(row=>row.legacy_id===(i?"b-end":"a-end"))))await new Promise(r=>setTimeout(r,50));
  same(connected[0].events.map(r=>r.legacy_id).sort(),["a-1","a-end"]);
  same(connected[1].events.map(r=>r.legacy_id).sort(),["b-1","b-end"]);
  assert.ok(connected[0].events.every(r=>r.household_id===h1)&&connected[1].events.every(r=>r.household_id===h2));
 }finally{for(const s of connected)s.ws.close()}
});


test("T5 transition: old clients remain readable but cannot write after controlled generation gate",async()=>{
 const owner=await user(),h=await provision(owner),other=await owner.login();
 const [cat]=await ok(insert(owner,"categories",category(h,"food")));await ok(insert(owner,"budgets",budget(h,cat.id)));
 const [row]=await ok(insert(owner,"transactions",payload(h,cat.id,"reference",12.34)));
 await ok(insert(owner,"account_opening_balances",opening(h)));
 for(let start=0;start<1202;start+=400){
  await ok(owner.table("transactions","",{method:"POST",body:Array.from({length:Math.min(400,1202-start)},(_,i)=>payload(h,cat.id,"transition-"+(start+i),1.01)),headers:{Prefer:"return=minimal"}}));
 }
 const old=actualClient(stable,owner,h),next=actualClient(null,other,h);
 await Promise.all([old.api.boot(),next.api.boot()]);
 assert.equal(next.api.state.transactions.length,1203);
 assert.ok(old.api.state.transactions.length<1203);
 const snapshot=()=>sql("select jsonb_build_object('tx',(select jsonb_agg(to_jsonb(t) order by id) from public.transactions t where household_id="+lit(h)+"),'opening',(select jsonb_agg(to_jsonb(t) order by month,owner_slot) from public.account_opening_balances t where household_id="+lit(h)+"))");
 const before=snapshot();
 execFileSync("psql",[stack.DB_URL,"-X","-v","ON_ERROR_STOP=1","-f",new URL("../t5-recipe/transition-candidate.sql",import.meta.url).pathname],{encoding:"utf8"});
 assert.equal(sql("select count(*) from pg_trigger where tgname='incident_20261116_maintenance_lock' and tgenabled='O'"),"6");
 await denied(patch(owner,"transactions",byId(row.id),{amount:99}),"P0001");
 await denied(remove(owner,"transactions",byId(row.id)),"P0001");
 await denied(insert(owner,"transactions",payload(h,cat.id,"blocked",8)),"P0001");
 await assert.rejects(old.api.opening(999),e=>e.code==="P0001");
 old.api.edit(s=>s.transactions.push(operation("legacy-after-transition",45.67)));
 await assert.rejects(old.api.push());
 assert.equal(snapshot(),before,"Legacy attempts must not mutate source");
 const currentHeaders={"x-smart-budget-client-generation":"v31-t1"};
 await denied(owner.table("transactions",byId(row.id),{method:"PATCH",body:{amount:50},version:"legacy",headers:currentHeaders}),"P0001");
 await denied(owner.table("transactions",byId(row.id),{method:"PATCH",body:{amount:50},headers:{"x-smart-budget-client-generation":"unknown"}}),"P0001");
 next.api.edit(s=>s.transactions.push(operation("v31-after-transition",23.45)));
 await next.api.push();await next.api.load();
 assert.equal(next.api.state.transactions.length,1204);
 assert.equal((await ok(owner.table("transactions",byH(h)+"&legacy_id=eq.v31-after-transition"))).length,1);
 await next.api.opening(321.09);
 const [balance]=await ok(owner.table("account_opening_balances",byH(h)));
 assert.equal(Number(balance.amount),321.09);
 // Read-only compatibility does not grant authorization or prove client identity.
 assert.ok((await ok(owner.table("transactions",byId(row.id)))).length===1);
 console.log("PASS transition: 1203 complete rows, legacy write and upsert blocked, candidate writes, six historical triggers retained.");
 // T6 rollback exercise: preserve every committed row, fail closed for stale and current clients.
 const tablesToProtect=["households","household_members","household_invites","categories","budgets","transactions","recurrences","account_opening_balances"];
 // Compare every row and column in canonical JSON order without exporting large test payloads.
 const allRows=()=>sql("select jsonb_build_object("+tablesToProtect.map(t=>lit(t)+",(select jsonb_build_object('count',count(*),'sha256',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]'::jsonb)::text,'UTF8')),'hex')) from public."+t+" x)").join(",")+")");
 const candidateSQL=new URL("../t5-recipe/transition-candidate.sql",import.meta.url).pathname;
 const freezeSQL=new URL("../t6-release/freeze-candidate.sql",import.meta.url).pathname;
 const apply=file=>execFileSync("psql",[stack.DB_URL,"-X","-v","ON_ERROR_STOP=1","-f",file],{encoding:"utf8"});
 const [rec]=await ok(owner.table("recurrences","",{method:"POST",body:recurrence(h,cat.id,"rollback-series"),headers:currentHeaders}));
 // The adapter invokes the low-level writer, unlike saveAccountOpeningBalance which
 // refreshes the UI's stored amount and CAS version on acknowledgement.
 // Reload the authoritative row so this tests maintenance rather than a stale edit.
 await next.api.load();
 const committed=allRows(),started=Date.now();
 apply(freezeSQL);
 assert.equal(sql("select count(*) from pg_trigger where tgname='incident_20261116_maintenance_lock' and tgenabled='O'"),"6");
 for(const [table,query,body] of [
  ["households",byId(h),{name:"Blocked household edit"}],
  ["categories",byId(cat.id),{name:"Blocked category edit"}],
  ["budgets",byH(h),{planned_amount:654.32}],
  ["transactions",byId(row.id),{amount:777.77}],
  ["recurrences",byId(rec.id),{amount:77.77}],
  ["account_opening_balances",byH(h),{amount:888.88}]
 ]){
  await denied(owner.table(table,query,{method:"PATCH",body,headers:currentHeaders}),"P0001");
 }
 await denied(owner.table("transactions","",{method:"POST",body:payload(h,cat.id,"new-during-maintenance"),headers:currentHeaders}),"P0001");
 await denied(remove(owner,"transactions",byId(row.id)),"P0001");
 // service_role lacks UPDATE on transactions in the catalog: the existing ACL rejects before the trigger.
 await denied(req("/rest/v1/transactions"+byId(row.id),{method:"PATCH",body:{amount:333.33},token:stack.SERVICE_ROLE_KEY,key:stack.SERVICE_ROLE_KEY,headers:currentHeaders}),"42501");
 await assert.rejects(next.api.opening(999),e=>e.code==="P0001");
 assert.throws(()=>sql("update public.transactions set amount=987.65 where id="+lit(row.id)),/maintenance des écritures/);
 assert.equal(allRows(),committed,"Freeze and rejected attempts must preserve all eight tables");
 const readDuring=await ok(owner.table("transactions",byId(row.id)));assert.equal(Number(readDuring[0].amount),12.34);
 // Rolling back web assets must NOT restore the old write gate or an old data snapshot.
 // Resume the tested compatible generation only; repeat to prove the gate is idempotent.
 apply(candidateSQL);apply(candidateSQL);
 assert.equal(allRows(),committed);
 assert.equal(sql("select count(*) from pg_trigger where tgname='incident_20261116_maintenance_lock' and tgenabled='O'"),"6");
 await denied(patch(owner,"transactions",byId(row.id),{amount:99}),"P0001");
 await assert.rejects(old.api.opening(999),e=>e.code==="P0001");
 await next.api.load();
 assert.equal(next.api.state.transactions.filter(t=>t.scope!=="forward").length,1204);
 assert.equal(next.api.state.transactions.filter(t=>t.id==="v31-after-transition").length,1);
 next.api.edit(s=>s.transactions.push(operation("after-safe-resume",7.89)));
 await next.api.push();await next.api.load();
 assert.equal(next.api.state.transactions.filter(t=>t.id==="after-safe-resume").length,1);
 const resumed=await ok(owner.table("transactions",byH(h)+"&legacy_id=eq.after-safe-resume"));
 assert.equal(resumed.length,1);assert.equal(Number(resumed[0].amount),7.89);
 console.log("PASS T6 financial freeze/rollback/resume: six guards, all eight tables identical through freeze, legacy blocked, privileged writes rejected, compatible client resumes with 1205 active transactions; rehearsal "+(Date.now()-started)+" ms.");

});
