import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../../js/settings.js",import.meta.url),"utf8");
const b=readFileSync(new URL("../../js/account-balances.js",import.meta.url),"utf8");
const extract=(source,a,z)=>source.slice(source.indexOf(a),source.indexOf(z,source.indexOf(a)));
function harness({connected=false}={}){
 const imports=extract(s,"function backupCloudConnected","function legacyCreatedMonth");
 const rest=extract(s,"function validateBackupBalances","async function readStateFile");
 const balance=extract(b,"async function clearAccountOpeningBalances","function accountBalancePersonName");
 return new Function("connected",[
  'let state={sentinel:true},writes=0,loads=0,activeHouseholdId=connected?"fixture":null,cloudClient=connected?{}:null,cloudSession=connected?{}:null;',
  'const cloneData=v=>structuredClone(v),normalizeState=v=>v,monthKey=v=>v,saveState=()=>writes++,reloadUiFromState=()=>{},loadAccountOpeningBalanceRows=()=>loads++;',
  imports,rest,balance,
  'async function prepareImportedState(candidate){if(!validateV5State(candidate))throw Error("format");return candidate}',
  'return {readBackupFile,installPreparedState,clearAccountOpeningBalances,replaceAccountOpeningBalancesFromBackup,validateBackupBalances,get writes(){return writes},get loads(){return loads},get state(){return state}};'
 ].join("\n"))(connected)
}
const sample=()=>({state:{schemaVersion:5,selectedMonth:"2026-11",baseIncomeCategories:[],baseExpenseCategories:[{id:"food"}],transactions:[{id:"one",type:"expense",category:"food",amount:12.34,date:"2026-11-08"}]},accountOpeningBalances:[{month:"2026-11",owner_slot:"B",amount:0}]});
const file=v=>({size:JSON.stringify(v).length,text:async()=>JSON.stringify(v)});
test("valid backup is previewable; absence of balances differs from zero",async()=>{
 const api=harness(),v=sample();
 assert.equal((await api.readBackupFile(file(v))).accountOpeningBalances[0].amount,0);
 delete v.accountOpeningBalances;assert.equal((await api.readBackupFile(file(v))).accountOpeningBalances,null);
 await api.replaceAccountOpeningBalancesFromBackup(null);assert.equal(api.loads,0);
});
test("invalid backups never install state or touch balances",async()=>{
 const api=harness();
 for(const modify of [v=>v.state.transactions.push(v.state.transactions[0]),v=>v.state.transactions[0].date="2026-02-31",v=>v.state.transactions[0].amount=1.234,v=>v.state.transactions[0].category="missing",v=>v.accountOpeningBalances.push(v.accountOpeningBalances[0]),v=>v.accountOpeningBalances[0].month="2026-13",v=>v.accountOpeningBalances[0].amount=null,v=>v.accountOpeningBalances={} ]){
  const v=sample();modify(v);await assert.rejects(api.readBackupFile(file(v)));
 }
 await assert.rejects(api.readBackupFile({size:1,text:async()=>"{invalid"}));
 await assert.rejects(api.readBackupFile({size:33554433,text:async()=>""}));
 await assert.rejects(api.readBackupFile({size:100,text:async()=>'{"__proto__":{}}'}));
 assert.equal(api.writes,0);assert.equal(api.loads,0);assert.deepEqual(api.state,{sentinel:true});
});
test("cloud import and opening replacement are fail-closed, including onboarding path",async()=>{
 const api=harness({connected:true}),backup=await api.readBackupFile(file(sample()));
 assert.throws(()=>api.installPreparedState(backup.state),/Restauration cloud/);
 await assert.rejects(api.replaceAccountOpeningBalancesFromBackup(backup.accountOpeningBalances),/cloud interdite/);
 assert.equal(api.writes,0);assert.equal(api.loads,0);assert.deepEqual(api.state,{sentinel:true});
});

test("cloud reset refuses before deleting any balances; local reset remains available",async()=>{
 const cloud=harness({connected:true});await assert.rejects(cloud.clearAccountOpeningBalances(),/cloud suspendue/);assert.equal(cloud.loads,0);assert.equal(cloud.writes,0);
 const local=harness();await local.clearAccountOpeningBalances();assert.equal(local.loads,1);
});
