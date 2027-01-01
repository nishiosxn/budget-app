const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../js/assistant-polish-engine.js");
require("../js/assistant-core.js");
const context={today:"2026-12-31",actor:"B",solo:false,firstMonth:"2026-01",lastMonth:"2027-12",categories:[{id:"food",name:"Courses",kind:"expense",owner:"B"}]};
const core=globalThis.SmartBudgetAssistantCore;
const parse=(s,b=true)=>globalThis.SmartBudgetPolishAssistant.parse(s,context,core,b);
test("independent explicit dates",()=>{const r=parse("j'ai dépensé 20 euros chez Lidl le 20 décembre puis j'ai reçu 50 euros le 22 décembre");assert.equal(r.kind,"draft");assert.deepEqual(r.operations.map(o=>[o.amountCents,o.date]),[[2000,"2026-12-20"],[5000,"2026-12-22"]]);});
test("reject whole batch on future date",()=>assert.equal(parse("j'ai dépensé 20 euros chez Lidl le 20 décembre puis j'ai reçu 50 euros le 2 janvier 2027").kind,"clarify"));
test("batch disabled",()=>assert.equal(parse("j'ai dépensé 20 euros chez Lidl le 20 décembre puis j'ai reçu 50 euros le 22 décembre",false).kind,"clarify"));
test("polite request",()=>assert.equal(parse("peux-tu noter que j'ai reçu 50 euros s'il te plaît").operations[0].amountCents,5000));
test("negative amount rejected",()=>assert.equal(parse("j'ai reçu -50 euros").kind,"clarify"));

test("omitted subject and decimal cents",()=>{const r=parse("j'ai dépensé 20,50 euros chez Lidl le 20 décembre puis reçu 50 euros le 22 décembre");assert.equal(r.kind,"draft");assert.deepEqual(r.operations.map(o=>o.amountCents),[2050,5000]);});
test("duplicate batch rejected",()=>assert.equal(parse("j'ai reçu 50 euros le 20 décembre puis j'ai reçu 50 euros le 20 décembre").kind,"clarify"));

test("remaining budget is read only",()=>{const r=parse("Combien me reste-t-il pour les courses ce mois-ci ?");assert.equal(r.kind,"query");assert.equal(r.categoryId,"food");assert.equal(r.month,"2026-12");});
test("monthly comparison is read only",()=>{const r=parse("Compare mes dépenses de ce mois-ci avec le mois dernier");assert.equal(r.kind,"query");assert.equal(r.compareMonth,"2026-11");});
test("category report exact cents and month filtering",()=>{const r=core.categoryReport({month:"2026-12",categoryId:"food",categoryUuid:"fiction-food",budgets:[{month:"2026-12",scope:"month",planned_amount:250}],transactions:[{category_id:"fiction-food",transaction_date:"2026-12-10",amount:164.50},{category_id:"other",transaction_date:"2026-12-10",amount:99}],recurrences:[]});assert.deepEqual(r,{plannedCents:25000,actualCents:16450,remainingCents:8550,recurringCents:0});});

test("leading explicit date with euro symbol",()=>{const r=globalThis.SmartBudgetPolishAssistant.parse("Le 12 novembre 2026, j’ai dépensé 28 € chez Lidl",{...context,today:"2027-01-01"},core,true);assert.equal(r.kind,"draft",JSON.stringify(r));assert.equal(r.operations[0].date,"2026-11-12");assert.equal(r.operations[0].amountCents,2800);});
