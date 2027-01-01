import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
const engine=process.env.BROWSER==="webkit"?webkit:chromium;
const out=path.resolve(process.env.SB_GEMMA_LOCAL||"");
assert.ok(process.env.SB_GEMMA_LOCAL&&fs.existsSync(path.join(out,"vendor/gemma/provisioning-receipt.json")));
fs.mkdirSync(path.join(out,"js"));
for(const name of ["assistant-gemma-worker.mjs","assistant-safety.js","assistant-core.js"])fs.copyFileSync(new URL("../../js/"+name,import.meta.url),path.join(out,"js",name));
const types={".mjs":"application/javascript",".js":"application/javascript",".wasm":"application/wasm",".json":"application/json"};
const requests=[];let missingModel=false;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");requests.push({path:u.pathname,method:req.method,query:u.search});
 const headers={"Content-Security-Policy":"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; object-src 'none'","Cross-Origin-Opener-Policy":"same-origin","Cross-Origin-Embedder-Policy":"require-corp"};
 if(u.pathname==="/"){res.writeHead(200,{...headers,"Content-Type":"text/html"});res.end('<!doctype html><meta charset="utf-8"><script src="/js/assistant-safety.js"></script><script src="/js/assistant-core.js"></script>');return}
 if(missingModel&&u.pathname.includes('/models/')){res.writeHead(404,headers);res.end();return}
 const file=path.resolve(out,decodeURIComponent(u.pathname.slice(1)));
 if(!file.startsWith(out+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404,headers);res.end();return}
 res.writeHead(200,{...headers,"Content-Type":types[path.extname(file)]||"application/octet-stream","Content-Length":fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port,browser=await engine.launch();
try{
 const page=await browser.newPage(),external=[];
 await page.context().route("**/*",route=>{if(!route.request().url().startsWith(origin+"/")){external.push(route.request().url());return route.abort()}return route.continue()});
 page.on("console",m=>{if(["error","warning"].includes(m.type()))console.log("Browser:",m.text().slice(0,200))});
 await page.goto(origin+"/");
 const result=await page.evaluate(async()=>{
  const safety=globalThis.SmartBudgetAssistantSafety,core=globalThis.SmartBudgetAssistantCore;
  const p=safety.createProvider({timeout:180000,workerFactory:()=>{const worker=new Worker("/js/assistant-gemma-worker.mjs",{type:"module"});const post=worker.postMessage.bind(worker);worker.postMessage=data=>post({...data,diagnostic:true});worker.addEventListener("message",e=>{if(e.data.errorStage)console.warn("Gemma failure stage: "+e.data.errorStage)});worker.addEventListener("error",e=>console.warn("Gemma worker error: "+e.message));return worker}});
  const context={today:"2026-12-07",firstMonth:"2026-11",lastMonth:"2027-12",solo:false,categories:[{id:"g",name:"Groceries / Courses",kind:"expense",owner:"B"},{id:"f",name:"Fuel / Carburant",kind:"expense",owner:"B"}]};
  const draft={kind:"draft",operations:[{kind:"expense",categoryId:null,owner:"B",amountCents:1234,date:"2026-12-07",label:"Supermarket groceries / courses",frequency:"once"}]};
  const task=safety.categoryTask(draft,context,core),started=performance.now(),raw=await p.classify(task.request),accepted=safety.acceptCategory(raw,task,draft,context,core);
  return {generated:typeof raw==="string"&&raw.trim().length>0,raw,accepted:accepted?.operations[0]??null,elapsedMs:Math.round(performance.now()-started)};
 });
 console.log("Local asset requests: "+JSON.stringify(requests));
 assert.deepEqual(external,[]);
 assert.ok(requests.every(x=>x.method==="GET"&&!x.query));
 assert.ok(requests.some(x=>x.path.endsWith("model_q4.onnx_data")),"Real weights not loaded");
 assert.ok(result.generated,"Gemma did not produce text");
 if(result.accepted){assert.equal(result.accepted.amountCents,1234);assert.equal(result.accepted.date,"2026-12-07")}
 console.log(JSON.stringify({actualLocalInference:true,validCategoryChoice:!!result.accepted,choice:result.accepted?.categoryId??null,elapsedMs:result.elapsedMs,externalRequests:external.length,raw:result.raw}));
 // Exercise the real unavailable-model path after the successful inference, without stubs.
 missingModel=true;
 const fallback=await page.evaluate(async()=>{
  const safety=globalThis.SmartBudgetAssistantSafety,core=globalThis.SmartBudgetAssistantCore;
  const context={today:"2026-12-07",firstMonth:"2026-11",lastMonth:"2027-12",solo:false,categories:[{id:"g",name:"Courses",kind:"expense",owner:"B"}]};
  const draft={kind:"draft",operations:[{kind:"expense",categoryId:null,owner:"B",amountCents:1234,date:"2026-12-07",label:"Commerce fictif",frequency:"once"}]};
  const task=safety.categoryTask(draft,context,core),before=JSON.stringify(draft);
  const provider=safety.createProvider({timeout:20000,workerFactory:()=>new Worker("/js/assistant-gemma-worker.mjs",{type:"module"})});
  const raw=await provider.classify(task.request);
  return {unavailable:raw===null,rejected:safety.acceptCategory(raw,task,draft,context,core)===null,unchanged:JSON.stringify(draft)===before};
 });
 assert.deepEqual(fallback,{unavailable:true,rejected:true,unchanged:true});
 assert.deepEqual(external,[]);assert.ok(requests.every(x=>x.method==="GET"&&!x.query));
 console.log("PASS real missing-model fallback: local draft unchanged; zero external requests");
}finally{await browser.close();await new Promise(r=>server.close(r))}
