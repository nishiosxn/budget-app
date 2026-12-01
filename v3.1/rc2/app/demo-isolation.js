/* Sandbox-only adapter. No real network, authentication, browser storage or bank data. */
(()=>{
 "use strict";

 function memory(){
  const m=new Map();return {get length(){return m.size},key(i){return [...m.keys()][i]??null},getItem(k){return m.get(String(k))??null},setItem(k,v){m.set(String(k),String(v))},removeItem(k){m.delete(String(k))},clear(){m.clear()}};
 }
 // An opaque-origin sandbox has no access to the parent origin storage.
 // Provide a private temporary shim, never read the real Storage object.
 for(const name of ["localStorage","sessionStorage"])Object.defineProperty(window,name,{value:memory(),configurable:false,writable:false});
 if(self===top||window.origin!=="null"){
  // A direct URL never runs the application on the production origin.
  document.open();document.write('<!doctype html><html lang="fr"><meta charset="utf-8"><title>Préversion isolée</title><p>Ouvrir la <a href="../">démonstration isolée</a>.</p></html>');document.close();return;
 }
 const user={id:"d0000000-0000-4000-8000-000000000001",email:"demo@example.test",user_metadata:{}},session={user,access_token:"fictional-session"};
 const goals=new Map([["d0000000-0000-4000-8000-000000000003",{id:"d0000000-0000-4000-8000-000000000003",name:"Voyage",target_cents:120000,saved_cents:30000,due_date:"2027-06-01",revision:1,archived_at:null}]]);
 const response=(data,error=null)=>({data,error});
 function query(table){
  let filters=[],pending=null,single=false;
  const q={select(){return q},eq(k,v){filters.push([k,v]);return q},is(k,v){filters.push([k,v]);return q},in(){return q},order(){return q},single(){single=true;return q},maybeSingle(){single=true;return q},upsert(value){pending=value;return q},
   then(resolve,reject){
    return Promise.resolve().then(()=>{
     if(table==="financial_goals"){const data=[...goals.values()].filter(g=>!g.archived_at);return response(single?data[0]??null:data.map(g=>({...g})))}
     if(table==="account_opening_balances"&&pending)return response(pending);
     return response(null,{message:"Action indisponible dans la démonstration"});
    }).then(resolve,reject);
   }};
  return q;
 }
 const client={auth:{getSession:async()=>response({session}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),updateUser:async({data})=>{user.user_metadata=data;return response({user})}},from:query,rpc:async(name,a)=>{
  if(name!=="edit_financial_goal"||a.p_household!=="d0000000-0000-4000-8000-000000000002")return response(null,{message:"Action indisponible"});
  const old=goals.get(a.p_id);
  if((old?.revision||0)!==a.p_revision||old?.archived_at)return response({status:"conflict"});
  if(a.p_action==="archive"&&old){old.archived_at="demo";old.revision++;return response({status:"ok",goal:{...old}})}
  if(a.p_action!=="save")return response(null,{message:"Action indisponible"});
  const g={id:a.p_id,name:a.p_name,target_cents:a.p_target,saved_cents:a.p_saved,due_date:a.p_due,revision:a.p_revision+1,archived_at:null};
  goals.set(g.id,g);return response({status:"ok",goal:{...g}});
 }};
 window.supabase={createClient:()=>client};
 window.SmartBudgetDemo=Object.freeze({session,goals,household:"d0000000-0000-4000-8000-000000000002"});

 window.fetch=async()=>{throw Error("Réseau interdit dans la démonstration")};
})();
