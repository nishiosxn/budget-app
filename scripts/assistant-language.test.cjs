const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../js/assistant-polish-engine.js");
const context={today:"2026-12-31",actor:"a"};
const core={
 normalizeLanguage:s=>s,
 validDate:s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,
 quickCommand:(s,c)=>{const m=s.match(/^j'ai (dépensé|reçu) (\d+) euros$/);return m?{ok:true,value:{kind:"draft",operations:[{kind:m[1]==="reçu"?"income":"expense",amountCents:Number(m[2])*100,date:c.today,frequency:"once",owner:c.actor}]}}:null},
 validateReview:v=>({ok:true,value:v})
};
const parse=(s,b=true)=>globalThis.SmartBudgetPolishAssistant.parse(s,context,core,b);
test("independent explicit dates",()=>{const r=parse("j'ai dépensé 20 euros le 20 décembre puis j'ai reçu 50 euros le 22 décembre");assert.equal(r.kind,"draft");assert.deepEqual(r.operations.map(o=>[o.amountCents,o.date]),[[2000,"2026-12-20"],[5000,"2026-12-22"]]);});
test("reject whole batch on future date",()=>assert.equal(parse("j'ai dépensé 20 euros le 20 décembre puis j'ai reçu 50 euros le 2 janvier 2027").kind,"clarify"));
test("batch disabled",()=>assert.equal(parse("j'ai dépensé 20 euros le 20 décembre puis j'ai reçu 50 euros le 22 décembre",false).kind,"clarify"));
test("polite request",()=>assert.equal(parse("peux-tu noter que j'ai reçu 50 euros s'il te plaît").operations[0].amountCents,5000));
test("negative amount rejected",()=>assert.equal(parse("j'ai reçu -50 euros").kind,"clarify"));
