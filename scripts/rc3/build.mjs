// RC3 packaging only. Does not connect to a backend or publish anything.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../../",import.meta.url));
const productionRef="bqbemjxwdctyovtlpxpm";
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
export function buildRC3({out,projectRef,key,origin}){
 assert.match(projectRef,/^[a-z0-9]{20}$/);
 assert.notEqual(projectRef,productionRef,"Production backend forbidden");
 assert.match(key,/^sb_publishable_[A-Za-z0-9_-]{10,}$/,"Only a publishable key is accepted");
 const oldKey=read("js/supabase-client.js").match(/const SUPABASE_PUBLISHABLE_KEY="([^"]+)"/)?.[1];
 assert.ok(oldKey&&key!==oldKey,"Production key forbidden");
 const u=new URL(origin);
 assert.ok(u.protocol==="https:"&&u.origin===origin&&!u.username&&!u.password&&u.hostname!=="nishiosxn.github.io"&&!u.hostname.endsWith(".github.io"),"Use a distinct HTTPS origin, not the existing Pages site");
 const dest=path.resolve(out);
 assert.ok(!fs.existsSync(dest)&&!dest.startsWith(path.resolve(root)+path.sep)&&dest!==path.resolve(root),"Output must be a new directory outside the checkout");
 const backend="https://"+projectRef+".supabase.co";
 const csp=["default-src 'self'","script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.min.js","style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","font-src 'self' data:","connect-src "+backend+" wss://"+projectRef+".supabase.co","worker-src 'self'","object-src 'none'","base-uri 'self'","form-action 'self'"].join("; ");
 const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,"Missing or ambiguous source anchor: "+a);return s.replace(a,b)};
 try{
  fs.mkdirSync(dest,{recursive:true});
  for(const p of ["index.html","manifest.webmanifest","sw.js","js","css","icons"])fs.cpSync(path.join(root,p),path.join(dest,p),{recursive:true});
  const put=(p,s)=>fs.writeFileSync(path.join(dest,p),s);
  put("js/supabase-config.js",'// RC3 only. Never fall back to the production backend.\nconst SUPABASE_PROJECT_URL = location.origin === '+JSON.stringify(origin)+' ? '+JSON.stringify(backend)+' : null;\n');
  let client=read("js/supabase-client.js");
  client=replace(client,'const SUPABASE_PUBLISHABLE_KEY="'+oldKey+'";','const SUPABASE_PUBLISHABLE_KEY='+JSON.stringify(key)+';');
  client=replace(client,"const cloudClient=window.supabase?.createClient?","const cloudClient=SUPABASE_PROJECT_URL&&window.supabase?.createClient?");
  put("js/supabase-client.js",client);
  let html=read("index.html");
  html=replace(html,'<meta charset="utf-8" />','<meta charset="utf-8" />\n  <meta http-equiv="Content-Security-Policy" content="'+csp+'" />');
  html=replace(html,"<title>Smart Budget</title>","<title>Smart Budget RC3 — TEST</title>");
  html=replace(html,'name="apple-mobile-web-app-title" content="Smart Budget"','name="apple-mobile-web-app-title" content="Smart Budget RC3"');
  html=replace(html,"RC2 · Synchronisation cloud directe","RC3 · Données fictives");
  html=replace(html,'<div id="cloudLoginView" class="cloud-gate-view" hidden>','<p role="note">RC3 — environnement fictif. Utilise uniquement les identifiants de test fournis ; aucune donnée réelle.</p>\n    <div id="cloudLoginView" class="cloud-gate-view" hidden>');
  html=replace(html,'id="polishGemmaEnabled" type="checkbox"','id="polishGemmaEnabled" type="checkbox" disabled');
  put("index.html",html);
  const manifest=JSON.parse(read("manifest.webmanifest"));manifest.name="Smart Budget RC3 — TEST";manifest.short_name="Budget RC3";put("manifest.webmanifest",JSON.stringify(manifest,null,2)+"\n");
  for(const file of fs.readdirSync(path.join(dest,"js"))){
   const code=fs.readFileSync(path.join(dest,"js",file),"utf8");
   assert.ok(!code.includes(productionRef)&&!code.includes(oldKey),"Production reference in "+file);
  }
  for(const file of ["index.html","sw.js","manifest.webmanifest"])assert.ok(!fs.readFileSync(path.join(dest,file),"utf8").includes(productionRef));
  put("rc3-source.json",JSON.stringify({source:"aa25619dc33bf916ac92a6a6d9597250e2832f47",backend,origin,mode:"fictional-connected-test",gemma:false},null,2)+"\n");
  return {out:dest,backend,origin};
 }catch(e){fs.rmSync(dest,{recursive:true,force:true});throw e}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 assert.equal(process.argv.length,3,"Usage: node scripts/rc3/build.mjs /new/output");
 console.log(buildRC3({out:process.argv[2],projectRef:process.env.RC3_PROJECT_REF||"",key:process.env.RC3_PUBLISHABLE_KEY||"",origin:process.env.RC3_ORIGIN||""}));
}
