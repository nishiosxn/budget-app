// Build only. No deployment, network access or real credentials.
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {buildPreview,allowedPath} from "./prepare-v31-preview.mjs";
import {execFileSync} from "node:child_process";
const pin="773b30c02afe9e45a4cf9512688700f1e26249ea";
const lock=JSON.parse(fs.readFileSync(new URL("../demo/candidate-lock.json",import.meta.url),"utf8"));
if(lock.candidate!==pin)throw Error("Unexpected candidate lock");
const extras=new Set(["supabase/functions/smart-assistant-v31/conversation.mjs","supabase/functions/smart-assistant/atomic-review.mjs"]);
const tracked=execFileSync("git",["ls-tree","-rz","--full-tree","HEAD"],{encoding:"utf8",maxBuffer:32*1024*1024}).split("\0").filter(Boolean);
const actual=Object.fromEntries(tracked.map(line=>{const m=line.match(/^\d+ blob ([0-9a-f]{40})\t(.+)$/s);return m?[m[2],m[1]]:["",""]}).filter(([p])=>allowedPath(p)||extras.has(p)));
const canonical=files=>JSON.stringify(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)));
if(canonical(actual)!==canonical(lock.files))throw Error("The demo must use the exact candidate frontend and validators");
const out=path.resolve(process.argv[2]||"");
if(!process.argv[2])throw Error("New output directory required");
const source=buildPreview({output:out});
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const policy="default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; worker-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
for(const f of walk(out)){
 if(!/\.(?:js|html|css)$/.test(f))continue;
 let s=fs.readFileSync(f,"utf8");
 if(f.endsWith(".js"))s=s.replace(/\blocalStorage\b/g,"demoStorage").replace(/\bsessionStorage\b/g,"demoStorage");
 if(f.endsWith("/js/supabase-client.js"))s='const SUPABASE_PUBLISHABLE_KEY="demo-only"; const cloudClient=globalThis.SmartBudgetDemo.client;\n';
 if(f.endsWith("/js/supabase-config.js"))s='const SUPABASE_PROJECT_URL="https://demo.invalid";\n';
 if(f.endsWith("/preview/assistant/live/config.js"))s='const PILOT_URL="https://demo.invalid"; const PILOT_PUBLIC_KEY="demo-only";\n';
 if(f.endsWith("/preview/assistant/live/live-ui.js")||f.endsWith("/js/auth.js")||f.endsWith("/js/assistant-native.js"))s=s.replace(/\bfetch\(/g,"globalThis.SmartBudgetDemo.fetch(");
 if(f.endsWith("/js/assistant-native.js")){
  const guard='globalThis.__SB_NATIVE_ATOMIC_FIXTURE__===true&&location.hostname==="127.0.0.1"&&new URL(SUPABASE_PROJECT_URL).origin===location.origin';
  if(!s.includes(guard))throw Error("Native fixture guard changed");
  s=s.replace(guard,'globalThis.SmartBudgetDemo?.client===cloudClient&&SUPABASE_PROJECT_URL==="https://demo.invalid"').replace('new URL("/functions/v1/smart-assistant-v31",location.origin)','new URL("/functions/v1/smart-assistant-v31",SUPABASE_PROJECT_URL)');
 }
 if(f.endsWith("/js/pwa.js")){s=s.replace(/navigator\.serviceWorker\.register\([^;\n]+/g,"Promise.resolve()");s=s.replace("function schedulePrompt(){","function schedulePrompt(){return;");}
 if(f.endsWith("/js/assistant-voice.js"))s=s.replace("root.SpeechRecognition||root.webkitSpeechRecognition","null");
 if(f.endsWith(".html")){
  const rel=path.relative(path.dirname(f),out).split(path.sep).join("/")||".";
  s=s.replace(/<script\b[^>]*src=["']https?:[^"']+["'][^>]*>\s*<\/script>/gi,"").replace(/<link\b[^>]*href=["']https?:[^"']+["'][^>]*>/gi,"");
  s=s.replace(/<(button|input)\b[^>]*\bid=["'](?:cloudCreateInviteBtn|cloudSignOutBtn|migrateLocalBtn|importBtn|importFile|onboardingImportBtn|onboardingImportFile)["'][^>]*>/gi,m=>/\bdisabled\b/.test(m)?m:m.replace(/>$/," disabled>"));
  s=s.replace(/<head[^>]*>/i,m=>m+'\n<meta http-equiv="Content-Security-Policy" content="'+policy+'"><script src="'+rel+'/demo/backend.js"></script><link rel="stylesheet" href="'+rel+'/demo/demo.css">');
  s=s.replace(/V3\.1[^<]*?(?=<\/div>)/g,m=>m.includes("synchronisation")?"V3.1 · démonstration fictive":m);
 }
 if(/https?:\/\/[a-z0-9.-]+\.supabase\.co\b/i.test(s))throw Error("Hosted URL in "+f);
 fs.writeFileSync(f,s);
}
fs.mkdirSync(path.join(out,"demo"));for(const name of ["backend.js","demo.css"])fs.copyFileSync(path.join("demo",name),path.join(out,"demo",name));
fs.rmSync(path.join(out,"sw.js"));fs.rmSync(path.join(out,"manifest.webmanifest"));
// Remove manifest link, admin page, and worker registration. The demo is not installable.
fs.rmSync(path.join(out,"admin"),{recursive:true});
fs.rmSync(path.join(out,"assistant","index.html"));
for(const [source,name] of [["supabase/functions/smart-assistant-v31/conversation.mjs","conversation.mjs"],["supabase/functions/smart-assistant/atomic-review.mjs","atomic-review.mjs"]])fs.writeFileSync(path.join(out,"demo",name),execFileSync("git",["show","HEAD:"+source]));
const index=path.join(out,"index.html");
fs.writeFileSync(index,fs.readFileSync(index,"utf8").replace(/<link\b[^>]*rel=["']manifest["'][^>]*>/gi,"").replace(/href=["']admin\/["']/g,'href="#"'));
const hashes=Object.fromEntries(walk(out).filter(f=>!f.endsWith("preview-source.json")).sort().map(f=>[path.relative(out,f),createHash("sha256").update(fs.readFileSync(f)).digest("hex")]));
fs.writeFileSync(path.join(out,"preview-source.json"),JSON.stringify({kind:"fictional-browser-demo",sourceSha:source.sourceSha,baseCandidate:"773b30c02afe9e45a4cf9512688700f1e26249ea",deploy:false,network:false,files:hashes,packageSha256:createHash("sha256").update(JSON.stringify(hashes)).digest("hex")},null,2));
console.log("FICTIONAL_DEMO_PACKAGE",Object.keys(hashes).length);
