import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
test("independent Edge uses no legacy configuration and cannot call Gemma",()=>{
 const current=read("supabase/functions/smart-assistant-v31/index.ts");
 assert.doesNotMatch(current,/env\("SMART_ASSISTANT_(?!V31_)/);
 assert.match(current,/providerEnabled:false/);
 assert.match(current,/account:"",token:""/);
 assert.match(current,/env\("SMART_ASSISTANT_V31_ENABLED"\)/);
 const ui=read("preview/assistant/live/live-ui.js");
 assert.doesNotMatch(ui,/\/functions\/v1\/smart-assistant"/);
 assert.match(ui,/\/functions\/v1\/smart-assistant-v31"/);
 assert.match(read("supabase/functions/smart-assistant/index.ts"),/env\("SMART_ASSISTANT_ENABLED"\)/);
});
test("backup candidate is inactive and shared primitive preserves ACL and ownership",()=>{
 const flow=read("docs/ops/offsite-backup-v31.yml");
 assert.match(flow,/environment: smart-budget-backup-approved/);
 assert.match(flow,/Not authorized for a real export"; exit 1/);
 assert.doesNotMatch(flow,/^\s+pull_request(_target)?:/m);
 const script=read("scripts/backup-encrypted-app.sh");
 for(const schema of ["public","private","smart_assistant_private","smart_budget_backups","incident_backup_20261116"])assert.ok(script.includes("--schema="+schema));
 assert.doesNotMatch(script,/--no-acl|--no-owner|--file=/);
 assert.match(script,/age --encrypt --recipient/);
 assert.match(read("scripts/connected-test/backup-drill.sh"),/sb_encrypt_app_dump/);
 assert.match(read(".github/workflows/offsite-backup.yml"),/--no-owner --no-acl/);
});
