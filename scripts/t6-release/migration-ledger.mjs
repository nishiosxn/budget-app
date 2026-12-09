// Compare a sanitized ledger export offline. Never connects, repairs or executes migrations.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
export function localInventory(dir=fileURLToPath(new URL("../../supabase/migrations/",import.meta.url))){
 return fs.readdirSync(dir).filter(p=>p.endsWith(".sql")).sort().map(file=>{
  const match=file.match(/^(\d{14})_([a-z0-9_]+)\.sql$/);
  assert.ok(match,"Unrecognized migration filename");
  return {version:match[1],name:match[2],file,sha256:createHash("sha256").update(fs.readFileSync(path.join(dir,file))).digest("hex")};
 });
}
export function compareLedger(local,ledger){
 assert.ok(Array.isArray(ledger)&&ledger.length>0&&ledger.length<=10000,"Expected nonempty metadata array");
 const validate=(rows,remote)=>{
  const versions=new Set();
  for(const row of rows){
   assert.ok(row&&typeof row==="object"&&!Array.isArray(row));
   if(remote)assert.deepEqual(Object.keys(row).sort(),["name","version"],"Only sanitized version/name metadata permitted");
   assert.match(row.version,/^\d{14}$/);
   assert.ok(typeof row.name==="string"&&/^[a-zA-Z0-9_-]{1,160}$/.test(row.name),"Unknown migration name");
   assert.ok(!versions.has(row.version),"Duplicate migration version");versions.add(row.version);
  }
 };
 validate(local,false);validate(ledger,true);
 const byName=rows=>{const map=new Map();for(const row of rows)map.set(row.name,[...(map.get(row.name)||[]),row]);return map};
 const a=byName(local),b=byName(ledger),exact=[],timestampMismatch=[],localOnly=[],hostedOnly=[],ambiguous=[];
 for(const name of new Set([...a.keys(),...b.keys()])){
  const l=a.get(name)||[],h=b.get(name)||[];
  if(l.length>1||h.length>1){ambiguous.push({name,local:l.map(x=>x.version),hosted:h.map(x=>x.version)});continue}
  if(!l.length){hostedOnly.push(h[0]);continue}
  if(!h.length){localOnly.push(l[0]);continue}
  const item={name,localVersion:l[0].version,hostedVersion:h[0].version,localSha256:l[0].sha256};
  (l[0].version===h[0].version?exact:timestampMismatch).push(item);
 }
 const collisions=local.flatMap(l=>ledger.filter(h=>h.version===l.version&&h.name!==l.name).map(h=>({version:l.version,local:l.name,hosted:h.name})));
 return {localCount:local.length,hostedCount:ledger.length,exact,timestampMismatch,localOnly,hostedOnly,ambiguous,collisions,
  automaticApplyAllowed:false,requiresOperatorReview:true,
  reason:"Ledger names/timestamps do not prove applied SQL or catalog parity. No migrations may be replayed automatically."};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 assert.equal(process.argv.length,3,"Usage: node scripts/t6-release/migration-ledger.mjs <sanitized-json>");
 const input=fs.readFileSync(process.argv[2],"utf8");assert.ok(input.length<=2_000_000);
 console.log(JSON.stringify(compareLedger(localInventory(),JSON.parse(input)),null,2));
}
