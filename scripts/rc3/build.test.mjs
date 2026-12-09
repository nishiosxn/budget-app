import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import {buildRC3} from "./build.mjs";
const args={projectRef:"abcdefghijklmnopqrst",key:"sb_publishable_fictional_rc3_fixture",origin:"https://sb-rc3-test.example.test"};
test("RC3 packages only the app and refuses all production connectivity",t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sb-rc3-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const out=path.join(dir,"site");buildRC3({...args,out});
 assert.equal(fs.existsSync(path.join(out,"admin")),false);assert.equal(fs.existsSync(path.join(out,"supabase")),false);
 const html=fs.readFileSync(path.join(out,"index.html"),"utf8");
 assert.match(html,/RC3 — environnement fictif/);assert.match(html,/connect-src https:\/\/abcdefghijklmnopqrst\.supabase\.co wss:\/\/abcdefghijklmnopqrst\.supabase\.co/);
 assert.match(html,/id="polishGemmaEnabled" type="checkbox" disabled/);
 const source=fs.readFileSync(path.join(out,"js/supabase-config.js"),"utf8")+fs.readFileSync(path.join(out,"js/supabase-client.js"),"utf8")+"\ncloudClient";
 for(const origin of [args.origin,"https://nishiosxn.github.io","https://wrong.example.test"]){
  const calls=[],scope={location:{origin},window:{supabase:{createClient:(...a)=>{calls.push(a);return {ok:true}}}}};
  vm.runInNewContext(source,scope);
  assert.equal(calls.length,origin===args.origin?1:0);
  if(calls.length){assert.equal(calls[0][0],"https://abcdefghijklmnopqrst.supabase.co");assert.equal(calls[0][1],args.key)}
 }
});
test("RC3 fails closed for production ref, wrong origin, server secret and existing output",t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sb-rc3-denied-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const out=path.join(dir,"site");
 for(const bad of [{projectRef:"bqbemjxwdctyovtlpxpm"},{origin:"https://nishiosxn.github.io"},{key:"sb_secret_not_a_public_key"},{origin:"http://localhost:3000"}]){assert.throws(()=>buildRC3({...args,out,...bad}));assert.equal(fs.existsSync(out),false)}
 assert.throws(()=>buildRC3({...args,out:dir}));
});
