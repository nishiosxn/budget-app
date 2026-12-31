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
