import assert from "node:assert/strict";
import {createHash} from "node:crypto";

export const tables=["households","household_members","categories","recurrences","budgets","transactions","account_opening_balances","household_invites"];
const primary={household_members:["household_id","user_id"],account_opening_balances:["household_id","month","owner_slot"]};
const columns=t=>primary[t]||["id"];
const key=(t,row)=>JSON.stringify(columns(t).map(k=>row[k]));
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
const json=v=>quote(JSON.stringify(v))+"::jsonb";
const block=body=>{let tag="$sb_recovery$";while(body.includes(tag))tag=tag.slice(0,-1)+"x$";return "DO "+tag+" "+body+" "+tag};
const ident=v=>'"'+v.replaceAll('"','""')+'"';
const amountColumns={budgets:"planned_amount",transactions:"amount",recurrences:"amount",account_opening_balances:"amount"};

export function validate(snapshot,catalog){
 assert.deepEqual(Object.keys(snapshot).sort(),tables.slice().sort(),"Exactly eight tables required");
 const maps={};
 for(const t of tables){
  const meta=catalog.tables.find(x=>x.name===t);
  assert.ok(meta&&Array.isArray(snapshot[t]),t);
  const fields=meta.columns.map(c=>c.name).sort(),m=new Map();
  for(const row of snapshot[t]){
   assert.ok(row&&typeof row==="object"&&!Array.isArray(row),t);
   assert.deepEqual(Object.keys(row).sort(),fields,"Incomplete row: "+t);
   for(const k of columns(t))assert.ok(typeof row[k]==="string"&&row[k].length,t+" invalid key");
   const k=key(t,row);assert.ok(!m.has(k),"Duplicate key: "+t);m.set(k,row);
   if(amountColumns[t]){
    const value=row[amountColumns[t]],n=Number(value);
    assert.ok((typeof value==="number"||typeof value==="string"&&/^-?\d+(?:\.\d{1,2})?$/.test(value))&&Number.isFinite(n)&&Math.abs(n)<=9999999999.99&&Math.abs(n*100-Math.round(n*100))<.001,"Invalid cents: "+t);
   }
  }
  maps[t]=m;
 }
 const has=(t,id)=>maps[t].has(JSON.stringify([id]));
 for(const t of tables.filter(t=>t!=="households"))for(const row of snapshot[t]){
  assert.ok(has("households",row.household_id),"Orphan household: "+t);
  if(["budgets","transactions","recurrences"].includes(t)){
   const cat=maps.categories.get(JSON.stringify([row.category_id]));
   assert.ok(cat&&cat.household_id===row.household_id,"Foreign category: "+t);
  }
  if(t==="transactions"&&row.recurrence_id!==null){
   const rec=maps.recurrences.get(JSON.stringify([row.recurrence_id]));
   assert.ok(rec&&rec.household_id===row.household_id,"Foreign recurrence");
  }
 }
 return maps;
}

export function manifest(snapshot,catalog){
 validate(snapshot,catalog);
 return Object.fromEntries(tables.map(t=>{
  const rows=snapshot[t].slice().sort((a,b)=>key(t,a).localeCompare(key(t,b)));
  const cents=amountColumns[t]?rows.reduce((n,r)=>n+Math.round(Number(r[amountColumns[t]])*100),0):null;
  assert.ok(cents===null||Number.isSafeInteger(cents),"Unsafe amount sum");
  return [t,{count:rows.length,sha256:createHash("sha256").update(JSON.stringify(canonical(rows))).digest("hex"),cents,archives:rows.filter(r=>r.archived_at!=null).length}];
 }));
}

// A recovery target must match its explicitly reviewed baseline. Never overwrite an
// independently changed target. Only run generated SQL on the disposable target.
export function planRecovery(before,after,catalog,{interrupt=false}={}){
 const b=validate(before,catalog),a=validate(after,catalog);
 let statements=["BEGIN","SET LOCAL standard_conforming_strings=on","SET LOCAL lock_timeout='5s'","SET LOCAL statement_timeout='60s'",
  "LOCK TABLE "+tables.map(t=>"public."+ident(t)).join(",")+" IN ACCESS EXCLUSIVE MODE"];
 for(const t of tables){
  // Exact set equality under the locks, including archived rows, fields and revisions.
  statements.push(block("BEGIN IF EXISTS ((SELECT to_jsonb(x) FROM public."+ident(t)+" x EXCEPT ALL SELECT value FROM jsonb_array_elements("+json(before[t])+")) UNION ALL (SELECT value FROM jsonb_array_elements("+json(before[t])+") EXCEPT ALL SELECT to_jsonb(x) FROM public."+ident(t)+" x)) THEN RAISE EXCEPTION 'Recovery baseline changed: "+t+"'; END IF; END"));
 }
 // Only revision triggers are suspended, and only inside the isolated transaction.
 // Foreign keys, membership limit, RLS policies and historical guards are preserved.
 for(const t of ["households","categories","budgets","transactions","recurrences"])statements.push("ALTER TABLE public."+ident(t)+" DISABLE TRIGGER "+ident(t+"_updated_at"));
 const predicate=(t,alias)=>columns(t).map(k=>"x."+ident(k)+"="+alias+"."+ident(k)).join(" AND ");
 for(const t of tables){
  const changed=[],added=[];
  for(const [k,row] of a[t]){
   if(!b[t].has(k))added.push(row);else if(!equal(row,b[t].get(k)))changed.push(row);
  }
  const rel="public."+ident(t),meta=catalog.tables.find(x=>x.name===t),nonKeys=meta.columns.map(c=>c.name).filter(k=>!columns(t).includes(k));
  if(changed.length)statements.push("UPDATE "+rel+" x SET "+nonKeys.map(k=>ident(k)+"=r."+ident(k)).join(",")+" FROM jsonb_populate_recordset(NULL::"+rel+","+json(changed)+") r WHERE "+predicate(t,"r"));
  if(added.length)statements.push("INSERT INTO "+rel+" SELECT * FROM jsonb_populate_recordset(NULL::"+rel+","+json(added)+")");
  if(interrupt&&t==="budgets")statements.push("SELECT 1/0");
 }
 for(const t of tables.slice().reverse()){
  const gone=[...b[t]].filter(([k])=>!a[t].has(k)).map(([,v])=>v),rel="public."+ident(t);
  if(gone.length)statements.push("DELETE FROM "+rel+" x USING jsonb_populate_recordset(NULL::"+rel+","+json(gone)+") r WHERE "+predicate(t,"r"));
 }
 for(const t of ["households","categories","budgets","transactions","recurrences"])statements.push("ALTER TABLE public."+ident(t)+" ENABLE TRIGGER "+ident(t+"_updated_at"));
 // Check exact after-image before committing, including every identity and revision.
 for(const t of tables)statements.push(block("BEGIN IF EXISTS ((SELECT to_jsonb(x) FROM public."+ident(t)+" x EXCEPT ALL SELECT value FROM jsonb_array_elements("+json(after[t])+")) UNION ALL (SELECT value FROM jsonb_array_elements("+json(after[t])+") EXCEPT ALL SELECT to_jsonb(x) FROM public."+ident(t)+" x)) THEN RAISE EXCEPTION 'Recovery after-image mismatch: "+t+"'; END IF; END"));
 statements.push("COMMIT");
 return statements.join(";\n")+";\n";
}
