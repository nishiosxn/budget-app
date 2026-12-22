import test from "node:test";
import assert from "node:assert/strict";
import {localInventory,compareLedger} from "./migration-ledger.mjs";
const local=localInventory();
test("T6 ledger reconciliation mirrors the observed count pattern using fictional metadata",()=>{
 assert.equal(local.length,15);
 const ledger=local.slice(0,-1).map((x,i)=>({name:x.name,version:i<4?"2030010100000"+i:x.version}));
 for(let i=0;i<10;i++)ledger.push({name:"fixture_hosted_only_"+i,version:"2030010200000"+i});
 const report=compareLedger(local,ledger);
 assert.equal(report.hostedCount,24);assert.equal(report.exact.length,10);
 assert.equal(report.timestampMismatch.length,4);assert.equal(report.hostedOnly.length,10);
 assert.equal(report.localOnly.length,1);assert.equal(report.automaticApplyAllowed,false);
});
test("T6 ledger refuses unsanitized fields, duplicate versions and invalid metadata",()=>{
 for(const data of [[],[{name:"x",version:"abc"}],[{name:"x",version:local[0].version,statements:["secret"]}],[{name:"a",version:local[0].version},{name:"b",version:local[0].version}]])assert.throws(()=>compareLedger(local,data));
 const report=compareLedger(local,[{name:"different",version:local[0].version},{name:local[1].name,version:"20300101000001"},{name:local[1].name,version:"20300101000002"}]);
 assert.equal(report.collisions.length,1);assert.equal(report.ambiguous.length,1);
 assert.equal(report.automaticApplyAllowed,false);
});
test("Even exact ledger equality does not authorize applying migrations",()=>{
 const report=compareLedger(local,local.map(({name,version})=>({name,version})));
 assert.equal(report.exact.length,15);assert.equal(report.automaticApplyAllowed,false);assert.equal(report.requiresOperatorReview,true);
});
