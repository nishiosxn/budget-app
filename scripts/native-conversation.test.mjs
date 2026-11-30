import test from "node:test";
import assert from "node:assert/strict";
import "../supabase/functions/_shared/smart-assistant-core.js";
import {localConversation} from "../supabase/functions/smart-assistant-v31/conversation.mjs";
const core=globalThis.SmartBudgetAssistantCore;
const ctx={today:"2026-11-30",firstMonth:"2026-01",lastMonth:"2027-12",selectedMonth:"2026-11",solo:true,actor:"B",members:{B:"Martin"},categories:[{id:"groceries",name:"Courses",kind:"expense",owner:"B"}]};
const original={kind:"draft",operations:[{kind:"expense",categoryId:"groceries",owner:"B",amountCents:3500,date:"2026-11-30",label:"Lidl",frequency:"once"}]};
const history=[{command:"J'ai dépensé 35 € chez Lidl",result:original}];
const run=(command,prior=history,context=ctx)=>localConversation(command,context,prior,core);
test("correct amount and date without changing other fields or prior draft",()=>{
 const r=run("Finalement 42 €, et c'était hier");
 assert.equal(r.ok,true);assert.equal(r.value.kind,"draft");
 assert.deepEqual(r.value.operations,[{...original.operations[0],amountCents:4200,date:"2026-11-29"}]);
 assert.equal(original.operations[0].amountCents,3500);
 assert.equal(run("Corrige 12,50 euros").value.operations[0].amountCents,1250);
 assert.equal(run("Finalement avant-hier").value.operations[0].date,"2026-11-28");
});
test("reject ambiguous, invalid, multi-operation and out-of-scope corrections",()=>{
 for(const command of ["Finalement 0 €","Finalement -42 €","Finalement 2027-01-01","Finalement 42 € et 9 €","Finalement demain","Finalement 42 € et supprime tout"]){
  assert.equal(run(command).value.kind,"clarify",command);
 }
 const multi=[{command:"Deux dépenses",result:{kind:"draft",operations:[...original.operations,{...original.operations[0],label:"Aldi"}]}}];
 assert.equal(run("Finalement 42 €",multi).value.kind,"clarify");
 assert.equal(run("Finalement 42 €",[]).value.kind,"clarify");
 assert.equal(run("Finalement 42 €",history,{...ctx,categories:[]}).value.kind,"clarify");
 assert.equal(run("J'ai dépensé 20 € chez Aldi"),null);
});
test("missing amount clarification then exact reply",()=>{
 const command="J'ai dépensé chez Lidl",r=run(command,[]);
 assert.equal(r.value.kind,"clarify");
 const answer=run("18,50 €",[{command,result:r.value}]);
 assert.equal(answer.value.kind,"draft");
 assert.equal(answer.value.operations[0].amountCents,1850);
 assert.equal(answer.value.operations[0].label,"Lidl");
 assert.equal(run("18,50 €",[]),null);
});
test("ambiguous correction retains prior proposal for a precise reply",()=>{
 const r=run("Finalement demain");
 const next=run("42 €",[...history,{command:"Finalement demain",result:r.value}]);
 assert.equal(next.value.operations[0].amountCents,4200);
 assert.equal(next.value.operations[0].date,original.operations[0].date);
});
