// Public demonstration only. The regular CI package and release path remain unchanged.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {fileURLToPath} from "node:url";
import {buildPreview} from "./prepare-v31-preview.mjs";
const scriptDir=path.dirname(fileURLToPath(import.meta.url));
export function buildUxDemo(output,{assetBase="https://nishiosxn.github.io/budget-app/v3.1/ux-demo/app/"}={}){
 // An opaque-origin sandbox does not resolve CSP 'self' consistently in WebKit.
 // Explicitly permit ONLY the static assets of this preview, never the main app.
 if(!/^(?:https:\/\/nishiosxn\.github\.io\/budget-app\/v3\.1\/ux-demo\/app\/|http:\/\/127\.0\.0\.1:[0-9]+\/demo\/app\/)$/.test(assetBase))throw Error("Invalid demo asset base");
 const out=path.resolve(output),root=fs.realpathSync(process.cwd());
 if(out===root||out.startsWith(root+path.sep)||fs.existsSync(out))throw Error("New output directory outside repository required");
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"sb-demo-"));
 try{
  const app=path.join(temp,"app");
  const report=buildPreview({output:app});
  let html=fs.readFileSync(path.join(app,"index.html"),"utf8");
  const replace=(a,b)=>{if(html.split(a).length!==2)throw Error("Unexpected demo entry: "+a);html=html.replace(a,()=>b)};
  replace('<meta charset="utf-8" />','<meta charset="utf-8" />\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; font-src \'self\' data:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">\n<script src="demo-isolation.js"></script>');
  html=html.replace(/(script-src|style-src|img-src|font-src) 'self'/g,(_,directive)=>directive+" "+assetBase);
  replace('<link rel="manifest" href="manifest.webmanifest" />',"");
  replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.min.js" defer></script>',"");
  html=html.replace(/<script src="js\/pwa\.js[^"]*" defer><\/script>/,"");
  html=html.replace(/<script src="js\/app\.js[^"]*" defer><\/script>/,m=>'<script src="demo-bootstrap.js" defer></script>\n'+m);
  replace('<a class="btn btn-ghost cloud-admin-link" href="admin/">Administration</a>','<button class="btn btn-ghost" disabled type="button">Administration · hors démo</button>');
  replace('<p>Simple, partagé, sans prise de tête.</p>','<p>Foyer fictif · session de démonstration</p>');
  replace('<div class="app">','<div class="demo-banner" role="note">Démonstration UX 1–8 · données fictives, modifications en mémoire uniquement · Assistant en lecture seule.</div>\n<div class="app">');
  replace('</head>','<link rel="stylesheet" href="demo.css"></head>');
  fs.writeFileSync(path.join(app,"index.html"),html);
  for(const name of ["demo-isolation.js","demo-bootstrap.js","demo.css"])fs.copyFileSync(path.join(scriptDir,"ux-demo",name),path.join(app,name));
  // No installable PWA, administrative page or standalone Assistant in the hosted demo.
  for(const name of ["sw.js","manifest.webmanifest","admin","assistant/index.html"])fs.rmSync(path.join(app,name),{recursive:true,force:true});
  // Assets still include the actual shared rule/session scripts, never hosted endpoints.
  fs.writeFileSync(path.join(app,"preview-source.json"),JSON.stringify({sourceSha:report.sourceSha,kind:"sandboxed-fictitious-demo",network:"blocked",production:false,storage:"memory-only"},null,2));
  fs.writeFileSync(path.join(temp,"index.html"),'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; frame-src \'self\'; style-src \'unsafe-inline\'; connect-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>Smart Budget · Démonstration UX</title><style>html,body{height:100%;margin:0}iframe{display:block;width:100%;height:100%;border:0}</style></head><body><iframe title="Smart Budget V3.1 — démonstration sur données fictives" sandbox="allow-scripts allow-modals allow-forms" src="app/index.html"></iframe></body></html>');
  fs.cpSync(temp,out,{recursive:true});
  return {sourceSha:report.sourceSha,output:out};
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error("Expected output path");
 console.log(JSON.stringify(buildUxDemo(process.argv[2])));
}
