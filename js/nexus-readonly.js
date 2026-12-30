// Session-only, explicit consent; no credentials or transaction rows cross origins.
(()=> {
 const allowed=new Set(['https://nexus-art.pages.dev','http://localhost:4180','http://127.0.0.1:4180']);
 if(window.parent===window)return;
 let origin=null;try{origin=new URL(document.referrer).origin}catch{}
 // Referrer may be suppressed: validate the actual message origin instead.
 const valid=e=>allowed.has(e.origin)&&e.source===window.parent;
 let grant=null;
 const box=document.createElement('section');box.style.cssText='position:fixed;bottom:80px;left:12px;right:12px;z-index:99999;background:Canvas;color:CanvasText;border:1px solid GrayText;border-radius:12px;padding:12px;display:none';
 const label=document.createElement('p'),allow=document.createElement('button'),deny=document.createElement('button');
 label.textContent='Nexus demande le résumé mensuel du foyer (revenus, dépenses, épargne et reste). Aucun détail de transaction ne sera transmis.';
 allow.textContent='Autoriser pour cette session';deny.textContent='Refuser / Révoquer';
 box.append(label,allow,deny);document.body.append(box);
 let pending=null;
 const ready=()=>cloudSyncReady&&!!cloudSession?.user?.id&&!!activeHouseholdId&&!cloudHasPendingChanges();
 const reply=(e,summary)=>e.source.postMessage({type:'nexus.budget.response.v2',nonce:e.data.nonce,summary},e.origin);
 allow.onclick=()=>{if(!pending||!ready())return;grant={origin:pending.origin,ctx:cloudContext()};label.textContent='Partage Nexus actif pour ce foyer.';allow.hidden=true;pending=null};
 deny.onclick=()=>{grant=null;pending=null;box.style.display='none';window.parent.postMessage({type:'nexus.budget.revoked.v2'},origin&&allowed.has(origin)?origin:'https://nexus-art.pages.dev')};
 window.addEventListener('message',e=>{
 if(!valid(e)||!e.data||typeof e.data.nonce!=='string'||!/^[a-f0-9-]{36}$/i.test(e.data.nonce))return;
 if(e.data.type==='nexus.budget.revoke.v2'){grant=null;pending=null;box.style.display='none';reply(e,null);return}
 if(e.data.type!=='nexus.budget.request.v2')return;
 origin=e.origin;
 if(grant&&(!ready()||!cloudContextCurrent(grant.ctx)||grant.origin!==e.origin)){grant=null;allow.hidden=false;box.style.display='none'}
 if(!grant){reply(e,null);if(e.data.consent===true&&ready()){pending=e;allow.hidden=false;label.textContent='Autoriser Nexus à lire les totaux mensuels de ce foyer ?';box.style.display='block'}return}
 try{const m=metricsForMonth(currentMonthLabel());const summary={month:m.key,balance:m.balance,income:m.income,expense:m.expense,saving:m.saving};reply(e,Object.values(summary).slice(1).every(Number.isFinite)?summary:null)}catch{reply(e,null)}
 });
 window.addEventListener('pagehide',()=>{grant=null;pending=null});
})();
