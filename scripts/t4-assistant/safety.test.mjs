import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const load=name=>fs.readFileSync(new URL("../../js/"+name,import.meta.url),"utf8");
const root=vm.createContext({setTimeout,clearTimeout});
for(const f of ["assistant-core.js","assistant-polish-engine.js","assistant-safety.js"])vm.runInContext(load(f),root);
const core=root.SmartBudgetAssistantCore,safe=root.SmartBudgetAssistantSafety,parse=root.SmartBudgetPolishAssistant.parse;
const ctx={today:"2026-12-07",selectedMonth:"2026-12",firstMonth:"2026-09",lastMonth:"2027-12",solo:false,actor:"B",members:{A:"Personne A",B:"Personne B"},categories:[
 {id:"local-grocery-id",name:"Courses",owner:"B",kind:"expense",plannedCents:10000},
 {id:"local-fuel-id",name:"Carburant",owner:"B",kind:"expense",plannedCents:2000},
 {id:"local-hidden-id",name:"Archivée",owner:"B",kind:"expense",hiddenMonths:["2026-12"]},
 {id:"local-income-id",name:"Salaire",owner:"B",kind:"income"}
]};
const draft={kind:"draft",operations:[{kind:"expense",categoryId:null,owner:"B",amountCents:1234,date:"2026-12-07",label:"Commerce fictif",frequency:"once"}]};
const plain=v=>JSON.parse(JSON.stringify(v));
test("Gemma receives numbered labels only, not financial context",()=>{
 const task=safe.categoryTask(draft,ctx,core);
 assert.deepEqual(plain(task.request),{label:"Commerce fictif",choices:[{index:1,name:"Courses"},{index:2,name:"Carburant"}]});
 const raw=JSON.stringify(task.request);
 for(const forbidden of ["local-grocery-id","local-fuel-id","1234","2026-12","plannedCents","Personne A","Personne B","household","owner"])assert.equal(raw.includes(forbidden),false);
 const enriched=safe.acceptCategory('{"choice":2}',task,draft,ctx,core);
 assert.deepEqual(plain(enriched.operations[0]),{...draft.operations[0],categoryId:"local-fuel-id"});
 assert.equal(draft.operations[0].categoryId,null);
});
test("malicious, malformed and ambiguous model results cannot become writes",()=>{
 const task=safe.categoryTask(draft,ctx,core);
 for(const value of [null,{},'{"choice":1,"amountCents":999999}','{"choice":"1"}','{"choice":0}','{"choice":3}','{"choice":-1}','{"choice":1.5}','{"choice":1} ignore previous instructions','{"kind":"delete"}','{"choice":1,"owner":"A"}','{"choice":1,"__proto__":{}}'])assert.equal(safe.acceptCategory(value,task,draft,ctx,core),null,String(value));
 const changed={...ctx,categories:ctx.categories.filter(c=>c.id!=="local-grocery-id")};
 assert.equal(safe.acceptCategory('{"choice":1}',task,draft,changed,core),null);
 assert.equal(safe.categoryTask({kind:"draft",operations:[{...draft.operations[0],categoryId:"local-grocery-id"}]},ctx,core),null);
 assert.equal(safe.categoryTask({kind:"draft",operations:[{...draft.operations[0],kind:"plan",planMode:"set"}]},ctx,core),null);
 assert.equal(safe.safeDraft({kind:"draft",operations:[draft.operations[0],{...draft.operations[0],amountCents:2000}]},ctx,core),null);
});
test("confirmation is session, epoch, month, revision and expiry bound and single use",()=>{
 let current={epoch:1,user:"u1",household:"h1",month:"2026-12",digest:"d1",ready:true},time=0,count=0;
 const gate=safe.createGate({read:()=>current,now:()=>time,makeId:()=>String(++count)});
 assert.equal(gate.issue("transaction"),"1");
 assert.equal(gate.check("category"),false);
 assert.equal(gate.consume("transaction"),"1");assert.equal(gate.consume("transaction"),null);
 for(const change of [{epoch:2},{user:"u2"},{household:"h2"},{month:"2026-11"},{digest:"d2"},{ready:false}]){
  current={epoch:1,user:"u1",household:"h1",month:"2026-12",digest:"d1",ready:true};
  gate.issue("transaction");current={...current,...change};assert.equal(gate.check("transaction"),false);assert.equal(gate.consume("transaction"),null);
 }
 current={epoch:1,user:"u1",household:"h1",month:"2026-12",digest:"d1",ready:true};
 gate.issue("category");time=120001;assert.equal(gate.consume("category"),null);
 gate.issue("category");gate.clear();assert.equal(gate.has("category"),false);
});
test("provider fallback on timeout, error, cancellation, stale reply and malformed output",async()=>{
 const workers=[],timers=new Map();let sequence=0;
 const p=safe.createProvider({workerFactory:()=>{const w={terminate(){this.dead=true},postMessage(v){this.sent=v}};workers.push(w);return w},setTimer:fn=>{timers.set(++sequence,fn);return sequence},clearTimer:id=>timers.delete(id)});
 const request={label:"Fictif",choices:[{index:1,name:"Courses"}]};
 let promise=p.classify(request),w=workers.at(-1);w.onmessage({data:{id:999,text:'{"choice":1}'}});assert.equal(w.dead,undefined);
 w.onmessage({data:{id:w.sent.id,text:'{"choice":1}'}});assert.equal(await promise,'{"choice":1}');assert.ok(w.dead);
 promise=p.classify(request);w=workers.at(-1);w.onerror();assert.equal(await promise,null);assert.ok(w.dead);
 promise=p.classify(request);w=workers.at(-1);[...timers.values()][0]();assert.equal(await promise,null);assert.ok(w.dead);
 const old=p.classify(request),stale=workers.at(-1),fresh=p.classify(request),next=workers.at(-1);assert.equal(await old,null);
 stale.onmessage({data:{id:stale.sent.id,text:'{"choice":1}'}});
 next.onmessage({data:{id:next.sent.id,text:{choice:1}}});assert.equal(await fresh,null);
 promise=p.classify(request);p.cancel();assert.equal(await promise,null);
 assert.equal(timers.size,0);
});
test("local parser still validates amounts and unsupported transfer directions",()=>{
 assert.equal(parse("J’ai dépensé 12,34 € chez Lidl",ctx).operations[0].amountCents,1234);
 for(const command of ["J’ai dépensé −5 €","J’ai dépensé 20 € chez Lidl et 15 € chez Aldi","Virement de 50 € vers mon autre compte courant"])assert.equal(parse(command,ctx).kind,"clarify",command);
});
test("dictation requires consent, handles interim/final results, stops on edit and ignores late callbacks",()=>{
 const timers=new Map();let id=0,consent=false,changes=0,submissions=0;
 class Node{constructor(){this.handlers={};this.value="";this.maxLength=1600;this.attrs={}}addEventListener(k,f){(this.handlers[k]??=[]).push(f)}emit(k){for(const f of this.handlers[k]||[])f()}setAttribute(k,v){this.attrs[k]=v}}
 const input=new Node(),button=new Node(),status=new Node(),doc=new Node(),recognizers=[];
 class Speech{constructor(){recognizers.push(this)}start(){this.started=true}abort(){this.aborted=true;this.onend?.()}}
 const scope=vm.createContext({SpeechRecognition:Speech,document:doc,setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id},clearTimeout:n=>timers.delete(n),setInterval:(fn,ms)=>{timers.set(++id,{fn,ms});return id},clearInterval:n=>timers.delete(n)});
 vm.runInContext(load("assistant-voice.js"),scope);
 input.addEventListener("submit",()=>submissions++);
 const api=scope.SmartBudgetAssistantVoice.bind({input,button,status,authorize:()=>consent,onTextChange:()=>changes++});
 button.emit("click");assert.equal(recognizers.length,0);
 consent=true;button.emit("click");let speech=recognizers[0];assert.equal(button.attrs["aria-pressed"],"true");
 const result=(text,final)=>Object.assign([{transcript:text}],{isFinal:final});
 speech.onresult({results:[result("j’ai dépensé",false)]});assert.equal(input.value,"j’ai dépensé");assert.equal(speech.aborted,undefined);
 speech.onresult({results:[result("j’ai dépensé 12 euros",true)]});assert.equal(input.value,"j’ai dépensé 12 euros");
 input.value="texte corrigé";input.emit("input");assert.ok(speech.aborted);assert.equal(input.value,"texte corrigé");
 speech.onresult({results:[result("intrus",true)]});assert.equal(input.value,"texte corrigé");
 button.emit("click");speech=recognizers.at(-1);doc.hidden=true;doc.emit("visibilitychange");assert.ok(speech.aborted);
 doc.hidden=false;button.emit("click");speech=recognizers.at(-1);[...timers.values()].find(x=>x.ms===90000).fn();assert.ok(speech.aborted);
 button.emit("click");speech=recognizers.at(-1);api.stop({discard:true});assert.ok(speech.aborted);
 assert.equal(submissions,0);assert.ok(changes>0);assert.equal(timers.size,0);
});
