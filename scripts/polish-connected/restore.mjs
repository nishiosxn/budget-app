import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
const stack=JSON.parse(readFileSync(process.env.SB_POLISH_STACK,"utf8"));
assert.equal(stack.API_URL,"http://127.0.0.1:54321");
const names=execFileSync("docker",["ps","--format","{{.Names}}"],{encoding:"utf8"}).trim().split("\n");
const container=names.find(name=>name.startsWith("supabase_db_"));
assert.ok(container,"Expected a disposable Supabase database");
const run=args=>execFileSync("docker",["exec","-e","PGPASSWORD="+new URL(stack.DB_URL).password,container,...args],{encoding:"utf8"});
const database="polish_rc2_restore";
run(["pg_dump","-U","postgres","-d","postgres","--schema=public","--schema=auth","--schema=private","--schema=smart_budget_backups","--format=custom","--file=/tmp/polish-restore.dump"]);
run(["createdb","-U","postgres","--template=template0",database]);
try{
 run(["psql","-U","supabase_admin","-d",database,"-X","-v","ON_ERROR_STOP=1","-c",'drop schema public; create schema extensions; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions;']);
 run(["pg_restore","-U","supabase_admin","--dbname="+database,"--no-owner","--exit-on-error","/tmp/polish-restore.dump"]);
 const tables=["households","household_members","household_invites","categories","budgets","transactions","recurrences","account_opening_balances","smart_assistant_v31_receipts","smart_assistant_v31_rules"];
 const query=t=>"select json_build_object('count',count(*),'hash',md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),''))) from public."+t+" t";
 for(const table of tables){
  const read=db=>JSON.parse(run(["psql","-U","postgres","-d",db,"-X","-Atc",query(table)]));
  assert.deepEqual(read(database),read("postgres"),"Restored rows differ in "+table);
 }
 console.log(JSON.stringify({restoredTables:tables.length,exactRows:true,target:"separate disposable database"}));
}finally{
 run(["dropdb","-U","postgres",database]);
}
