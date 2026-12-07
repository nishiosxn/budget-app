import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
const stable="e2072063b30712ffcd1a27dc1f6adffce0d27965";
const pagesBackup="13ff65f0f3f9b9d341c30a7e3c6bf540f9bce5a4";
const pagesAtStart="7aeb4161d9e06867d8e757f3737c90621f6407cd";
const candidate="92f56bc17d72cc9c5bde064ddca4ea66fd9a91b1";
const git=(args,opts={})=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024,...opts});
const entries=ref=>new Map(git(["ls-tree","-r","-z",ref]).split("\0").filter(Boolean).map(line=>{
 const [meta,name]=line.split("\t"),[mode,type,sha]=meta.split(" ");assert.equal(type,"blob");assert.match(mode,/^100(?:644|755)$/);return [name,{mode,sha}];
}));
const sorted=m=>[...m].sort(([a],[b])=>a.localeCompare(b,"en"));
const digest=m=>createHash("sha256").update(JSON.stringify(sorted(m))).digest("hex");
const rootPaths=new Set(["index.html","manifest.webmanifest","sw.js","legacy-profile.html","README.md","CHANGELOG.md","workstate.md"]);
const isRoot=p=>rootPaths.has(p)||/^(js|css|icons|admin)\//.test(p);
const select=(map,predicate)=>new Map([...map].filter(([p])=>predicate(p)));
const overlay=(base,files)=>new Map([...select(base,p=>!isRoot(p)),...select(files,isRoot)]);
test("T6 rehearsal: exact root promotion and rollback with every preview and archive preserved",()=>{
 const before=entries(pagesAtStart),backup=entries(pagesBackup),source=entries(stable),next=entries(candidate);
 assert.deepEqual(sorted(select(before,isRoot)),sorted(select(backup,isRoot)),"Stable Pages root differs from backup");
 assert.deepEqual(sorted(select(before,isRoot)),sorted(select(source,isRoot)),"Stable source differs from published root");
 const candidateRoot=select(next,isRoot),previews=select(before,p=>!isRoot(p));
 assert.ok(candidateRoot.has("js/assistant-safety.js"));
 assert.ok(previews.has("v3.1/rc2/app/preview-source.json"));
 assert.ok([...previews.keys()].some(p=>p.startsWith("v3.0/")));
 assert.ok([...previews.keys()].some(p=>p.startsWith("v2.9/")));
 const refsBefore=git(["show-ref"]);
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"sb-t6-tree-"));
 try{
  // Write only temporary Git indexes/objects inside the disposable checkout, never refs or remotes.
  function writeTree(map,label){
   const env={...process.env,GIT_INDEX_FILE:path.join(temp,label+".index")};
   git(["read-tree","--empty"],{env});
   const data=[...map].map(([p,{mode,sha}])=>mode+" "+sha+"\t"+p+"\0").join("");
   git(["update-index","-z","--index-info"],{env,input:data});
   const tree=git(["write-tree"],{env}).trim();
   assert.deepEqual(sorted(entries(tree)),sorted(map));return tree;
  }
  const promoted=overlay(before,next),promotedTree=writeTree(promoted,"promotion");
  assert.notEqual(digest(promoted),digest(before));
  assert.deepEqual(sorted(select(promoted,p=>!isRoot(p))),sorted(previews));
  // Include a preview published after the hypothetical promotion, and preserve it on rollback.
  const newer=new Map(promoted);
  newer.set("v3.1/rehearsal-later/fixture.txt",previews.get("v3.1/rc2/app/preview-source.json"));
  const restored=overlay(newer,backup),restoredTree=writeTree(restored,"rollback");
  assert.deepEqual(sorted(select(restored,isRoot)),sorted(select(before,isRoot)));
  assert.deepEqual(sorted(select(restored,p=>!isRoot(p))),sorted(select(newer,p=>!isRoot(p))));
  assert.equal(restored.has("js/assistant-safety.js"),false,"Candidate-only scripts must be removed");
  assert.equal(git(["show-ref"]),refsBefore);
  assert.equal(git(["status","--porcelain"]),"");
  console.log(JSON.stringify({proof:"T6 exact root-only Git rollback",stableRootFiles:select(before,isRoot).size,candidateRootFiles:candidateRoot.size,untouchedPreviewFiles:previews.size,stableRootSha256:digest(select(before,isRoot)),restoredRootSha256:digest(select(restored,isRoot)),promotedTree,restoredTree,refsUnchanged:true}));
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
});
test("T6 migration inventory: no new automatic hosted migration and all historical migration bytes retained",()=>{
 const old=select(entries(stable),p=>p.startsWith("supabase/migrations/"));
 const next=select(entries(candidate),p=>p.startsWith("supabase/migrations/"));
 assert.equal(old.size,14);assert.deepEqual(sorted(old),sorted(next));
 const receipt=sorted(next).map(([file,{sha}])=>({file,gitBlobSha:sha}));
 console.log(JSON.stringify({proof:"T6 versioned migration inventory",count:receipt.length,migrations:receipt,hostedLedgerVerified:false}));
});
