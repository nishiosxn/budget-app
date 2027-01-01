import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const dir=path.dirname(fileURLToPath(import.meta.url));
export function build(output,assetBase="https://nishiosxn.github.io/budget-app/v3.1/polish/app/"){
 if(!/^(https:\/\/nishiosxn\.github\.io\/budget-app\/v3\.1\/(?:polish|rc2|c1)\/app\/|http:\/\/127\.0\.0\.1:\d+\/demo\/app\/)$/.test(assetBase))throw Error("Invalid asset base");
 const out=path.resolve(output),cwd=fs.realpathSync(process.cwd());if(out===cwd||out.startsWith(cwd+path.sep)||fs.existsSync(out))throw Error("New output directory outside checkout required");
 const sourceSha=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();const listing=execFileSync("git",["ls-tree","-r","--name-only",sourceSha],{encoding:"utf8"}).trim().split("\n");
 const paths=listing.filter(p=>p==="index.html"||/^(js\/[a-zA-Z0-9_-]+\.js|css\/[a-zA-Z0-9_-]+\.css|icons\/[a-zA-Z0-9_.-]+\.(svg|png|ico|webp))$/.test(p)).filter(p=>p!=="js/pwa.js");
 fs.mkdirSync(path.join(out,"app"),{recursive:true});for(const p of paths){
  let bytes=execFileSync("git",["show",sourceSha+":"+p],{maxBuffer:10*1024*1024});
  if(/\.(html|js|css|svg)$/.test(p)){
   let s=bytes.toString("utf8");if(p==="js/supabase-config.js")s=s.replace(/const SUPABASE_PROJECT_URL\s*=\s*["'][^"']+["']/,'const SUPABASE_PROJECT_URL = "http://127.0.0.1:54321"');
   if(p==="js/supabase-client.js")s=s.replace(/const SUPABASE_PUBLISHABLE_KEY\s*=\s*["'][^"']+["']/,'const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_preview_fixture_only"');
   if(/https?:\/\/[a-z0-9.-]+\.supabase\.co\b/i.test(s))throw Error("Hosted project URL remains: "+p);
   if(p==="index.html"){
    const replace=(a,b)=>{if(s.split(a).length!==2)throw Error("Unexpected HTML anchor: "+a);s=s.replace(a,()=>b)};
    replace('<meta charset="utf-8" />','<meta charset="utf-8" />\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src '+assetBase+'; style-src '+assetBase+' \'unsafe-inline\'; img-src '+assetBase+' data:; font-src '+assetBase+' data:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">\n<script src="demo-isolation.js"></script>');
    replace('<link rel="manifest" href="manifest.webmanifest" />',"");
    replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.min.js" defer></script>',"");
    replace('<script src="js/pwa.js" defer></script>',"");
    replace('<script src="js/app.js" defer></script>','<script src="demo-bootstrap.js" defer></script>\n<script src="js/app.js" defer></script>');
    replace('<a class="btn btn-ghost cloud-admin-link" href="admin/">Administration</a>','<button class="btn btn-ghost" disabled type="button">Administration · hors démo</button>');
    replace('<div class="app">','<div class="demo-banner" role="note">Smart Budget V3.1 · Maquette interactive · Données fictives en mémoire uniquement</div>\n<div class="app">');
    replace('</head>','<link rel="stylesheet" href="demo.css"></head>');
   }
   bytes=Buffer.from(s);
  }
  const dest=path.join(out,"app",p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);
 }
 for(const name of ["demo-isolation.js","demo-bootstrap.js","demo.css"])fs.copyFileSync(path.join(dir,"polish-demo",name),path.join(out,"app",name));
 fs.writeFileSync(path.join(out,"app","preview-source.json"),JSON.stringify({sourceSha,production:false,storage:"memory-only",network:"blocked",kind:"sandboxed-fictitious-polish-demo"},null,2));
 fs.writeFileSync(path.join(out,"index.html"),'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; frame-src \'self\'; style-src \'unsafe-inline\'; connect-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>Smart Budget · V3.1 Polish</title><style>html,body{height:100%;margin:0}iframe{display:block;width:100%;height:100%;border:0}</style></head><body><iframe title="Smart Budget V3.1 — maquette interactive fictive" sandbox="allow-scripts allow-modals allow-forms" src="app/index.html"></iframe></body></html>');
 return sourceSha;
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(build(process.argv[2]));
