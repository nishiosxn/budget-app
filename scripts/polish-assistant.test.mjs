import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const scope=vm.createContext({});
for(const file of ["assistant-core.js","assistant-polish-engine.js","assistant-category-rules.js","assistant-review-editor.js"]){
 vm.runInContext(fs.readFileSync(new URL("../js/"+file,import.meta.url),"utf8"),scope);
}
const context={"today":"2026-12-01","selectedMonth":"2026-11","firstMonth":"2026-09","lastMonth":"2027-12","solo":false,"actor":"B","members":{"A":"Camille","B":"Alex"},"categories":[{"id":"groceries","name":"Courses","owner":"B","kind":"expense","plannedCents":10000},{"id":"salary-b","name":"Salaire","owner":"B","kind":"income"},{"id":"saving-b","name":"Livret A","owner":"B","kind":"saving"}]};
const parse=text=>scope.SmartBudgetPolishAssistant.parse(text,context);
const operation=text=>parse(text).operations[0];

test("explicit dates and French decimals do not alter the money value",()=>{
 const value=operation("Le 12 novembre, j’ai dépensé 28 € chez Lidl");
 assert.equal(value.date,"2026-11-12");
 assert.equal(value.amountCents,2800);
 assert.equal(value.categoryId,"groceries");
 assert.equal(value.label,"Lidl");
 assert.equal(operation("J’ai dépensé 1 234,56 € chez Lidl").amountCents,123456);
 assert.equal(operation("Hier j’ai dépensé 28 € chez Lidl").date,"2026-11-30");
});

test("signed, ambiguous or calendar-invalid instructions cannot become a draft",()=>{
 for(const text of ["J’ai dépensé −5 €","J’ai dépensé -5 €","J’ai dépensé moins 5 euros",
 "Le 31 novembre, j’ai dépensé 28 € chez Lidl","J’ai dépensé 20 € chez Lidl et 15 € chez Aldi"]){
  assert.equal(parse(text).kind,"clarify",text);
 }
});

test("dates after the amount are removed from the label and kept on the operation",()=>{
 for(const [text,date] of [
  ["J’ai dépensé 28 € chez Lidl le 12 novembre","2026-11-12"],
  ["J'ai dépensé 28 € chez Lidl le 12/11/2026.","2026-11-12"],
  ["J'ai dépensé 28 € chez Lidl il y a 2 jours","2026-11-29"]
 ]){
  const op=operation(text);
  assert.equal(op.date,date);
  assert.equal(op.label,"Lidl");
  assert.equal(op.amountCents,2800);
 }
 const recurring=operation("Le 12 novembre, j’ai dépensé 28 € chez Lidl chaque mois");
 assert.equal(recurring.date,"2026-11-12");
 assert.equal(recurring.frequency,"monthly");
});

test("competing dates cannot be mistaken for part of a merchant name",()=>{
 for(const text of [
  "Hier j’ai dépensé 28 € chez Lidl le 12 novembre",
  "J'ai dépensé 28 € chez Lidl le 12 novembre ou le 13 novembre",
  "Le 12 novembre, j'ai dépensé 28 € chez Lidl il y a 2 jours",
  "J'ai dépensé 28 € chez Lidl le 12 novembre dernier",
  "J'ai dépensé 28 € chez Lidl le 12 novembre prochain",
  "J'ai dépensé 28 € chez Lidl le 13/13/2026"
 ])assert.equal(parse(text).kind,"clarify",text);
});

test("category creation, budgets, income and supported savings transfer retain their semantics",()=>{
 assert.equal(parse("Crée une catégorie Gundam avec un budget de 90 €").budgetCents,9000);
 assert.equal(operation("Augmente mon budget Courses de 10 €").planMode,"increase");
 assert.equal(operation("Mets mon budget Courses à zéro").amountCents,0);
 assert.equal(operation("J’ai reçu 100 €").kind,"income");
 assert.equal(operation("J’ai dépensé 10 € chez Lidl tous les mois").frequency,"monthly");
 assert.equal(operation("Ajoute un abonnement de 12 € par mois").frequency,"monthly");
 assert.equal(operation("J’ai transféré 25 € de mon compte courant vers mon livret A").kind,"saving");
 assert.equal(parse("Virement de 50 € vers mon autre compte courant").kind,"clarify");
});

test("isolated batch opt-in preserves both spoken amounts; default refuses",()=>{
 const command="Okay J'ai dépensé dix-huit euros chez Mcdo et j'ai reçu vingt-huit euros de Léna";
 assert.equal(parse(command).kind,"clarify");
 const draft=scope.SmartBudgetPolishAssistant.parse(command,context,scope.SmartBudgetAssistantCore,true);
 assert.equal(draft.kind,"draft");
 assert.equal(draft.operations.length,2);
 assert.equal(draft.operations[0].kind,"expense");
 assert.equal(draft.operations[0].amountCents,1800);
 assert.equal(draft.operations[1].kind,"income");
 assert.equal(draft.operations[1].amountCents,2800);
});
test("isolated batch refuses ambiguous dates and negative amounts",()=>{
 for(const command of ["Hier j'ai dépensé 18 euros chez Lidl et j'ai reçu 28 euros de Léna","J'ai dépensé -18 euros chez Lidl et j'ai reçu 28 euros de Léna"]){
  assert.equal(scope.SmartBudgetPolishAssistant.parse(command,context,scope.SmartBudgetAssistantCore,true).kind,"clarify");
 }
});

test("personal rules respect movement kind, availability and exact match",()=>{
 const rules=scope.SmartBudgetCategoryRules,op=operation("J'ai dépensé 28 euros chez Lidl");
 assert.equal(rules.match(op,context.categories,{"lidl":"id:groceries"}),"groceries");
 assert.equal(rules.match(op,context.categories,{"lidl":"id:salary-b"}),null);
 assert.equal(rules.match(op,[{...context.categories[0],hiddenMonths:[op.date.slice(0,7)]}],{"lidl":"id:groceries"}),null);
});
