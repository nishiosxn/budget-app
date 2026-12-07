// Deliberate local-only asset provisioning. Never run against a deployed site.
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {Readable,Transform} from "node:stream";
import {pipeline} from "node:stream/promises";
import assert from "node:assert/strict";
const out=path.resolve(process.argv[2]||"");
assert.ok(process.argv[2]&&!fs.existsSync(out),"Choose a new directory outside the checkout");
const cwd=fs.realpathSync(process.cwd());assert.ok(out!==cwd&&!out.startsWith(cwd+path.sep));
const version="3.8.1",model="onnx-community/gemma-3-270m-it-ONNX",revision="ff514563629157e078313ce819b8e85545da6f8f";
const root=path.join(out,"vendor","gemma"),modelDir=path.join(root,"models",model),npmDir=path.join(out,"npm");
fs.mkdirSync(modelDir,{recursive:true});fs.mkdirSync(npmDir,{recursive:true});
try{
 const packed=JSON.parse(execFileSync("npm",["pack","--ignore-scripts","--json","--pack-destination",npmDir,"@huggingface/transformers@"+version],{encoding:"utf8"}))[0];
 assert.equal(packed.version,version);assert.ok(packed.integrity.startsWith("sha512-"));
 const tar=path.join(npmDir,packed.filename);
 assert.equal("sha512-"+createHash("sha512").update(fs.readFileSync(tar)).digest("base64"),packed.integrity);
 execFileSync("tar",["-xzf",tar,"-C",npmDir]);
 for(const file of fs.readdirSync(path.join(npmDir,"package","dist"))){
  if(/\.(?:js|mjs|wasm)$/.test(file))fs.copyFileSync(path.join(npmDir,"package","dist",file),path.join(root,file));
 }
 assert.ok(fs.existsSync(path.join(root,"transformers.web.js")));
 // Immutable commit tree. Check every LFS SHA-256 or Git blob OID as applicable.
 const metadata=await fetch("https://huggingface.co/api/models/"+model+"/tree/"+revision+"?recursive=true&expand=true",{signal:AbortSignal.timeout(60000)});
 assert.ok(metadata.ok,"Model metadata unavailable");
 const files=await metadata.json();
 const required=["config.json","generation_config.json","tokenizer.json","tokenizer_config.json","special_tokens_map.json","added_tokens.json","chat_template.jinja","onnx/model_q4.onnx","onnx/model_q4.onnx_data"];
 const receipts=[];
 for(const file of required){
  const meta=files.find(x=>x.path===file);assert.ok(meta&&meta.type==="file"&&Number.isSafeInteger(meta.size),file);
  const target=path.join(modelDir,file);fs.mkdirSync(path.dirname(target),{recursive:true});
  const response=await fetch("https://huggingface.co/"+model+"/resolve/"+revision+"/"+file,{signal:AbortSignal.timeout(240000)});
  assert.ok(response.ok,file+" status "+response.status);
  const sha=createHash("sha256"),git=createHash("sha1");git.update("blob "+meta.size+"\0");let size=0;
  await pipeline(Readable.fromWeb(response.body),new Transform({transform(chunk,_,cb){size+=chunk.length;sha.update(chunk);git.update(chunk);cb(null,chunk)}}),fs.createWriteStream(target,{mode:0o600}));
  const digest=sha.digest("hex");assert.equal(size,meta.size,file+" size");
  if(meta.lfs){assert.equal(digest,meta.lfs.oid,file+" LFS hash")}else assert.equal(git.digest("hex"),meta.oid,file+" Git blob hash");
  receipts.push({file,size,sha256:digest});console.log("Verified asset "+file+" ("+size+" bytes)");
 }
 fs.writeFileSync(path.join(root,"provisioning-receipt.json"),JSON.stringify({model,revision,version,packageIntegrity:packed.integrity,files:receipts},null,2));
 fs.rmSync(npmDir,{recursive:true,force:true});
 console.log("Local assets prepared; no prompts or user data sent.");
}catch(error){fs.rmSync(out,{recursive:true,force:true});throw error}
