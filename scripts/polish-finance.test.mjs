import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code=fs.readFileSync(new URL("../js/calculations.js",import.meta.url),"utf8");
const ctx=vm.createContext({
  state:{household:{mode:"couple"},selectedMonth:"2026-11",createdMonth:"2026-10",transactions:[]},
  normalizeHousehold:value=>value,householdIsSolo:()=>ctx.state.household.mode==="solo",
  monthKey:value=>value,MONTHS:["2026-10","2026-11","2026-12"],
  INCOME_CATEGORIES:[{id:"salary",budget:3200}],
  EXPENSE_CATEGORIES:[{id:"food",budget:1400},{id:"saving-b",saving:true,budget:250}],
  accountOpeningBalanceFor:(_,slot)=>slot==="A"?615:430,
  accountOpeningBalanceDefined:()=>true
});
vm.runInContext(code,ctx);
const value=expr=>vm.runInContext(expr,ctx);
const cents=n=>Math.round(n*100);

test("signed odd cents reconcile for both slots, reversals, solo and personal spending",()=>{
  for(const amount of [0,1,-1,283,-283,100000000,-100000000]){
    for(const solo of [false,true])for(const owner of ["A","B","common"]){
      const parts=ctx.splitHouseholdCents(owner,amount,solo);
      assert.equal(parts.A+parts.B,amount);
      assert.ok(Number.isInteger(parts.A)&&Number.isInteger(parts.B));
    }
  }
  assert.equal(ctx.splitHouseholdCents("common",1,false).A,1);
  assert.equal(ctx.splitHouseholdCents("common",-1,false).A,-1);
  assert.equal(ctx.splitHouseholdCents("common",1,true).B,1);
});

test("monthly metrics match an independent ledger and preserve archived transactions",()=>{
  ctx.state.deletedCategoriesGlobal=["food"];
  ctx.state.transactions=[
    {id:"salary",type:"income",category:"salary",owner:"B",date:"2026-11-20",amount:3100},
    {id:"food",type:"expense",category:"food",owner:"common",date:"2026-11-30",amount:1286.05},
    {id:"saving",type:"expense",category:"saving-b",owner:"B",date:"2026-11-30",amount:175},
    {id:"rent",type:"expense",category:"food",owner:"A",date:"2026-10-31",amount:.03,scope:"forward",excludedMonths:["2026-11"]},
    {id:"refund",type:"expense",category:"food",owner:"common",date:"2026-12-01",amount:-.03},
  ];
  const before=JSON.stringify(ctx.state.transactions),nov=value('metricsForMonth("2026-11")'),dec=value('metricsForMonth("2026-12")');
  assert.equal(nov.balance,1638.95);
  assert.equal(nov.expense,1286.05);
  assert.equal(nov.saving,175);
  assert.equal(nov.plannedExpense,0);
  assert.equal(cents(nov.restA)+cents(nov.restB),163895);
  assert.equal(cents(nov.accountBalanceA)+cents(nov.accountBalanceB),268395);
  assert.equal(dec.balance,0);
  assert.equal(cents(dec.restA)+cents(dec.restB),0);
  assert.equal(value('actualForCategoryAtMonth("food","2026-11")'),1286.05);
  assert.equal(ctx.sumMoney([.1,.2]),.3);
  assert.equal(JSON.stringify(ctx.state.transactions),before);
});


test("custom, shared and archived saving goals reconcile in cents without changing the ledger",()=>{
 const before=JSON.stringify(ctx.state),cats=[...ctx.EXPENSE_CATEGORIES];
 try{
  ctx.state.deletedCategoriesGlobal=["archived-saving"];
  ctx.EXPENSE_CATEGORIES.push({id:"saving-a",saving:true,budget:100,owner:"A"},{id:"trip-saving",saving:true,budget:75,owner:"B"},{id:"shared-saving",saving:true,budget:50,owner:"common"},{id:"archived-saving",saving:true,budget:90,owner:"A"});
  ctx.state.transactions=[
   {id:"b",type:"expense",category:"saving-b",owner:"B",date:"2026-11-01",amount:175},
   {id:"a",type:"expense",category:"saving-a",owner:"A",date:"2026-11-02",amount:100},
   {id:"trip",type:"expense",category:"trip-saving",owner:"A",date:"2026-11-03",amount:25.01},
   {id:"shared",type:"expense",category:"shared-saving",owner:"common",date:"2026-11-04",amount:30.03},
   {id:"archived",type:"expense",category:"archived-saving",owner:"A",date:"2026-11-05",amount:12.01},
   {id:"old",type:"expense",category:"trip-saving",owner:"B",date:"2026-10-01",amount:15.02},
   {id:"reversal",type:"expense",category:"trip-saving",owner:"B",date:"2026-11-06",amount:-.01}
  ];
  const tx=JSON.stringify(ctx.state.transactions),m=value('metricsForMonth("2026-11")'),g=Object.fromEntries(m.savingGroups.map(x=>[x.slot,x]));
  assert.equal(g.B.actual,200);
  assert.equal(g.B.planned,325);
  assert.equal(g.A.actual,112.01);
  assert.equal(g.A.planned,100);
  assert.equal(g.common.actual,30.03);
  assert.equal(g.common.planned,50);
  assert.equal(cents(m.saving),m.savingGroups.reduce((s,x)=>s+cents(x.actual),0));
  assert.equal(m.savingsB,215.02);
  assert.equal(m.savingsBMonth,200);
  assert.equal(m.savingCumulative.common,30.03);
  assert.equal(JSON.stringify(ctx.state.transactions),tx);
  ctx.state.household.mode="solo";
  const solo=value('metricsForMonth("2026-11")');
  assert.equal(solo.savingGroups.length,1);
  assert.equal(cents(solo.savingGroups[0].actual),cents(solo.saving));
 }finally{ctx.state=JSON.parse(before);ctx.EXPENSE_CATEGORIES.splice(0,ctx.EXPENSE_CATEGORIES.length,...cats)}
});
