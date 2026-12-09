import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID,createHash} from "node:crypto";
import {tables,manifest,planRecovery} from "./recovery.mjs";

const stack=JSON.parse(readFileSync(process.env.SB_T3_STACK,"utf8")),url=new URL(stack.DB_URL);
assert.deepEqual([url.protocol,url.host,url.pathname,url.username,url.password,url.search,url.hash],["postgresql:","127.0.0.1:54322","/postgres","postgres","postgres","",""]);
assert.equal(stack.API_URL,"http://127.0.0.1:54321");
const catalog=JSON.parse(readFileSync(new URL("../t2-security/catalog.json",import.meta.url),"utf8"));
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const migrations=["20261116025347_v2_9_private_rolling_snapshots.sql","20261116025548_v2_9_restore_preview.sql"].map(p=>read("../../supabase/migrations/"+p)).join("\n");
const schema=read("../t2-security/schema.sql");
const source=(input)=>execFileSync("psql",[stack.DB_URL,"-X","-q","-v","ON_ERROR_STOP=1","-At","-f","-"],{input,encoding:"utf8",maxBuffer:32*1024*1024}).trim();
const docker=(args,options={})=>execFileSync("docker",args,{maxBuffer:32*1024*1024,...options});
const containers=docker(["ps","--format","{{.Names}}"],{encoding:"utf8"}).trim().split("\n").filter(n=>n.startsWith("supabase_db_"));
assert.equal(containers.length,1,"Only one disposable source Supabase database expected");
const src=containers[0],dest="sb-t3-target-"+randomUUID().slice(0,8),dir=mkdtempSync(join(tmpdir(),"sb-t3-"));
const psql=(input)=>docker(["exec","-i","-e","PGPASSWORD=t3-fixture-only",dest,"psql","-h","127.0.0.1","-U","postgres","-d","postgres","-X","-q","-v","ON_ERROR_STOP=1","-At","-f","-"],{input,encoding:"utf8"}).trim();
const quote=s=>"'"+s.replaceAll("'","''")+"'";
const hash=b=>createHash("sha256").update(b).digest("hex");
const capture=(sql,reason)=>Number(sql("select smart_budget_backups.capture_snapshot("+quote(reason)+");"));
const saved=(sql,id)=>JSON.parse(sql("select jsonb_object_agg(source_table,rows) from smart_budget_backups.snapshot_tables where snapshot_id="+id+";"));
const live=sql=>JSON.parse(sql("select jsonb_build_object("+tables.map(t=>quote(t)+",(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public."+t+" x)").join(",")+");"));
const empty=Object.fromEntries(tables.map(t=>[t,[]]));
const compare=(actual,expected)=>assert.deepEqual(manifest(actual,catalog),manifest(expected,catalog));
const ids=read("./fixture.sql").split("insert into public.households")[0];
const meta=sql=>JSON.parse(sql("select jsonb_build_object('rls',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relrowsecurity and c.relname in ("+tables.map(quote).join(",")+")),'guards',(select count(*) from pg_trigger where tgname='incident_20261116_maintenance_lock' and tgenabled='O'),'revisions',(select count(*) from pg_trigger where tgname in ('households_updated_at','categories_updated_at','budgets_updated_at','transactions_updated_at','recurrences_updated_at') and tgenabled='O'));"));
let created=false;
try{
 source(schema);source(migrations);source(read("./fixture.sql"));
 const before=capture(source,"manual"),base=saved(source,before),baseManifest=manifest(base,catalog);
 compare(live(source),base);
 assert.equal(Object.keys(baseManifest).length,8);
 assert.ok(Object.values(baseManifest).every(v=>v.count>0));
 assert.equal(baseManifest.transactions.cents,4583);
 assert.equal(baseManifest.transactions.archives,1);
 assert.equal(baseManifest.recurrences.archives,1);
 for(const role of ["anon","authenticated","service_role"]){
  const access=source("select has_schema_privilege("+quote(role)+",'smart_budget_backups','USAGE')||':'||has_function_privilege("+quote(role)+",'smart_budget_backups.capture_snapshot(text)','EXECUTE')||':'||has_function_privilege("+quote(role)+",'smart_budget_backups.compare_snapshot(bigint)','EXECUTE');");
  assert.equal(access,"false:false:false");
 }
 // Retention preserves manual and pre_restore snapshots, removes only old completed scheduled copies.
 const scheduled=capture(source,"scheduled"),manual=capture(source,"manual"),pre=capture(source,"pre_restore");
 source("update smart_budget_backups.snapshots set captured_at=now()-interval '31 days' where id in ("+[scheduled,manual,pre].join(",")+");");
 capture(source,"scheduled");
 assert.equal(source("select count(*) from smart_budget_backups.snapshots where id="+scheduled+";"),"0");
 assert.equal(source("select count(*) from smart_budget_backups.snapshots where id in ("+manual+","+pre+");"),"2");
 assert.throws(()=>source("select smart_budget_backups.capture_snapshot('invalid');"),/Invalid backup reason/);
 const n=source("select count(*) from smart_budget_backups.snapshots;");
 assert.throws(()=>source("begin; select smart_budget_backups.capture_snapshot('manual'); select 1/0; commit;"),/division by zero/);
 assert.equal(source("select count(*) from smart_budget_backups.snapshots;"),n);
 console.log("PASS internal snapshot: all eight tables, archived rows, private ACL, retention, invalid reason, atomic failure");
 const age=process.env.SB_T3_AGE,ageKeygen=process.env.SB_T3_AGE_KEYGEN;
 assert.ok(age&&ageKeygen);
 const identity=join(dir,"identity"),wrong=join(dir,"wrong"),archive=join(dir,"fixture.dump.age");
 execFileSync(ageKeygen,["-o",identity],{stdio:["ignore","ignore","ignore"]});
 execFileSync(ageKeygen,["-o",wrong],{stdio:["ignore","ignore","ignore"]});
 const recipient=execFileSync(ageKeygen,["-y",identity],{encoding:"utf8"}).trim();
 // Same pg_dump selection/format as the repository offsite workflow; stream directly into age.
 execFileSync("bash",["-c",'set -euo pipefail; umask 077; docker exec "$1" pg_dump -U postgres -d postgres --format=custom --compress=9 --no-owner --no-acl --schema=public --schema=smart_budget_backups --schema=incident_backup_20261116 | "$2" --encrypt --recipient "$3" --output "$4"',"t3",src,age,recipient,archive],{stdio:["ignore","ignore","pipe"]});
 const ciphertext=readFileSync(archive);assert.ok(statSync(archive).size>=4096);
 assert.ok(ciphertext.subarray(0,21).toString().startsWith("age-encryption.org/v1"));
 assert.equal(ciphertext.includes(Buffer.from("Fictional incident marker")),false);
 const digest=hash(ciphertext);
 const clear=execFileSync(age,["--decrypt","-i",identity,archive],{maxBuffer:32*1024*1024});
 assert.equal(clear.subarray(0,5).toString(),"PGDMP");
 assert.throws(()=>execFileSync(age,["--decrypt","-i",wrong,archive],{stdio:["ignore","ignore","pipe"]}));
 const corrupted=join(dir,"corrupt.age");writeFileSync(corrupted,ciphertext.subarray(0,ciphertext.length-41),{mode:0o600});
 assert.throws(()=>execFileSync(age,["--decrypt","-i",identity,corrupted],{stdio:["ignore","ignore","pipe"]}));
 const failed=join(dir,"interrupted.age");
 assert.throws(()=>execFileSync("bash",["-c",'set -euo pipefail; (printf partial; exit 7) | "$1" --encrypt --recipient "$2" --output "$3"',"t3",age,recipient,failed],{stdio:["ignore","ignore","pipe"]}));
 rmSync(failed,{force:true});assert.equal(hash(readFileSync(archive)),digest);
 console.log("PASS encrypted export: authenticated decryption, wrong identity, truncated archive and failed pipeline rejected");
 // Source advances AFTER the backup. Include additions, edits, archives, deletion and a new composite key.
 source("update public.transactions set amount=30.03 where legacy_id='reference' and household_id='20000000-0000-4000-8000-000000000001'; insert into public.transactions(household_id,category_id,legacy_id,transaction_date,amount,owner_slot) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','later','2026-11-09',7.89,'A'); update public.recurrences set archived_at=now() where id='40000000-0000-4000-8000-000000000001'; update public.budgets set planned_amount=502.02 where category_id='30000000-0000-4000-8000-000000000001'; delete from public.household_invites where token_hash=repeat('b',64); update public.account_opening_balances set amount=125.01,updated_at=now() where household_id='20000000-0000-4000-8000-000000000001' and owner_slot='B'; insert into public.account_opening_balances(household_id,month,owner_slot,amount) values('20000000-0000-4000-8000-000000000001','2026-12-01','A',12.34);");
 const later=capture(source,"manual"),after=saved(source,later);
 const preview=JSON.parse(source("select jsonb_agg(to_jsonb(x)) from smart_budget_backups.compare_snapshot("+before+") x;"));
 assert.equal(preview.length,8);
 assert.equal(preview.reduce((s,x)=>s+Number(x.added_since),0),2);
 assert.equal(preview.reduce((s,x)=>s+Number(x.missing_since),0),1);
 assert.equal(preview.reduce((s,x)=>s+Number(x.changed_since),0),4);
 // Independent PostgreSQL process with no network; only fake Auth IDs and exact catalog.
 docker(["run","-d","--network","none","--name",dest,"-e","POSTGRES_PASSWORD=t3-fixture-only","postgres:17.6-alpine"],{encoding:"utf8"});created=true;
 for(let i=0;;i++){try{docker(["exec","-e","PGPASSWORD=t3-fixture-only",dest,"psql","-h","127.0.0.1","-U","postgres","-d","postgres","-X","-Atc","select 1"],{stdio:"ignore"});break}catch(e){if(i>=60)throw e;await new Promise(r=>setTimeout(r,500))}}
 psql("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth; create table auth.users(id uuid primary key,email text); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon; create schema extensions; create publication supabase_realtime;");
 psql(schema);psql(migrations);psql(ids);
 psql("create table incident_backup_20261116.t3_fixture_marker(id integer primary key,note text);");
 const expectedMeta=meta(source);assert.deepEqual(meta(psql),expectedMeta);
 const toc=docker(["exec","-i",dest,"pg_restore","--list"],{input:clear,encoding:"utf8"});
 for(const t of tables)assert.match(toc,new RegExp("TABLE DATA public "+t+"\\b"));
 assert.match(toc,/TABLE DATA smart_budget_backups snapshot_tables/);assert.match(toc,/TABLE DATA incident_backup_20261116 t3_fixture_marker/);
 // Restore data into exact precreated schema, in FK order. Auth identities are provisioned separately.
 const sqlParts=[];
 for(const [namespace,table] of [...tables.map(t=>["public",t]),["smart_budget_backups","snapshots"],["smart_budget_backups","snapshot_tables"],["incident_backup_20261116","t3_fixture_marker"]]){
  sqlParts.push(docker(["exec","-i",dest,"pg_restore","--file=-","--data-only","--no-owner","--no-acl","--schema="+namespace,"--table="+table],{input:clear,encoding:"utf8"}));
 }
 psql("BEGIN;\n"+sqlParts.join("\n")+"\nSELECT setval(pg_get_serial_sequence('smart_budget_backups.snapshots','id'),(select max(id) from smart_budget_backups.snapshots));\nCOMMIT;");
 compare(live(psql),base);compare(saved(psql,before),base);
 assert.equal(psql("select count(*) from incident_backup_20261116.t3_fixture_marker;"),"1");
 assert.deepEqual(meta(psql),expectedMeta);
 console.log("PASS offsite recovery: all eight tables, snapshot history and incident fixture restored in separate network-isolated instance");
 // Rebuild separately from the internal snapshot, then compare the exact same manifest.
 psql(planRecovery(base,empty,catalog));compare(live(psql),empty);
 psql(planRecovery(empty,base,catalog));compare(live(psql),base);
 const preRestore=capture(psql,"pre_restore");compare(saved(psql,preRestore),base);
 const invalid=structuredClone(after);delete invalid.budgets;
 assert.throws(()=>planRecovery(base,invalid,catalog));
 const duplicate=structuredClone(after);duplicate.transactions.push(duplicate.transactions[0]);
 assert.throws(()=>planRecovery(base,duplicate,catalog),/Duplicate key/);
 const badAmount=structuredClone(after);badAmount.transactions[0].amount=1.234;
 assert.throws(()=>planRecovery(base,badAmount,catalog),/Invalid cents/);
 const orphan=structuredClone(after);orphan.transactions[0].category_id="missing";
 assert.throws(()=>planRecovery(base,orphan,catalog),/Foreign category/);
 assert.throws(()=>psql(planRecovery(base,after,catalog,{interrupt:true})),/division by zero/);
 compare(live(psql),base);assert.deepEqual(meta(psql),expectedMeta);
 // Close the connection before COMMIT to test a real uncommitted transaction rollback.
 psql(planRecovery(base,after,catalog).replace(/COMMIT;\s*$/,""));
 compare(live(psql),base);assert.deepEqual(meta(psql),expectedMeta);
 // Concurrent edit on target must stop recovery before any write.
 psql("update public.transactions set label='Concurrent target edit' where id='50000000-0000-4000-8000-000000000001';");
 const divergent=live(psql);
 assert.throws(()=>psql(planRecovery(base,after,catalog)),/Recovery baseline changed/);
 compare(live(psql),divergent);
 psql(planRecovery(divergent,base,catalog));compare(live(psql),base);
 psql(planRecovery(base,after,catalog));compare(live(psql),after);
 psql(planRecovery(after,after,catalog));compare(live(psql),after);
 compare(live(source),after);assert.deepEqual(meta(psql),expectedMeta);
 assert.equal(psql("set role authenticated; set request.jwt.claim.sub='10000000-0000-4000-8000-000000000003'; select count(*) from public.transactions where household_id='20000000-0000-4000-8000-000000000001'; reset role;"),"0");
 console.log("PASS reconciliation: additions, edits, deletion, archives, centimes, no duplicate retry, pre_restore, rollback, stale baseline, RLS intact");
 // T5: qualify the atomic alternative to the unsafe application reset, only on the target.
 const target="20000000-0000-4000-8000-000000000001",resetAt="2026-12-07T18:00:00+00:00";
 const beforeReset=capture(psql,"pre_restore");compare(saved(psql,beforeReset),after);
 const reset=structuredClone(after);
 for(const table of ["categories","budgets","transactions","recurrences"]){
  for(const row of reset[table])if(row.household_id===target&&row.archived_at===null){row.archived_at=resetAt;row.updated_at=resetAt}
 }
 reset.account_opening_balances=reset.account_opening_balances.filter(row=>row.household_id!==target);
 assert.throws(()=>psql(planRecovery(after,reset,catalog,{interrupt:true})),/division by zero/);
 compare(live(psql),after);
 psql(planRecovery(after,reset,catalog));
 const resetActual=live(psql);
 compare(resetActual,reset);
 for(const table of tables){
  const foreign=rows=>rows.filter(r=>(table==="households"?r.id:r.household_id)!==target).map(r=>JSON.stringify(r)).sort();
  assert.deepEqual(foreign(resetActual[table]),foreign(after[table]),"Other household altered: "+table);
 }
 for(const table of ["households","household_members","household_invites"])assert.equal(manifest(resetActual,catalog)[table].sha256,manifest(after,catalog)[table].sha256);
 assert.equal(resetActual.account_opening_balances.filter(r=>r.household_id===target).length,0);
 assert.ok(["categories","budgets","transactions","recurrences"].every(t=>resetActual[t].filter(r=>r.household_id===target).every(r=>r.archived_at!==null)));
 psql(planRecovery(reset,after,catalog));compare(live(psql),after);compare(saved(psql,beforeReset),after);
 compare(live(source),after);assert.deepEqual(meta(psql),expectedMeta);
 console.log("PASS T5 atomic administrative reset: pre-reset backup, rollback, scoped archives, opening balances, identities, other household preserved and full recovery");
 console.log(JSON.stringify({restoredTables:8,initial:baseManifest,final:manifest(after,catalog),changes:{added:2,missing:1,changed:4},archiveBytes:ciphertext.length,sourceAndTargetExact:true,distinctInstance:true}));
}finally{
 if(created)docker(["rm","-f",dest],{stdio:"ignore"});
 rmSync(dir,{recursive:true,force:true});
}
