// V2.5.1 — foyer partagé et synchronisation cloud obligatoire
let activeHouseholdId=null;
let activeMembership=null;
let cloudMemberships=[];
let cloudHouseholds=[];
let cloudSyncReady=false;
let cloudApplyingRemote=false;
let cloudPushInProgress=false;
let cloudPushTimer=null;
let cloudIgnoreRealtimeUntil=0;
let cloudBootstrapPromise=null;
let cloudBootstrapUser=null;
let cloudContextEpoch=0;
let cloudBoundUserId=null;
let cloudLoadSequence=0;
function cloudContext(){
 return {epoch:cloudContextEpoch,user:cloudSession?.user?.id||null,household:activeHouseholdId};
}
function cloudContextCurrent(ctx){
 return !!ctx?.user&&!!ctx.household&&ctx.epoch===cloudContextEpoch&&ctx.user===cloudSession?.user?.id&&ctx.household===activeHouseholdId;
}
function cloudAssertContext(ctx){
 if(!cloudContextCurrent(ctx)){const error=new Error("La session ou le foyer a changé.");error.code="CLOUD_CONTEXT_CHANGED";throw error}
}
function cloudHasPendingChanges(){
 return cloudSyncReady&&(cloudPushInProgress||cloudUnsyncedSession||cloudSyncDigest()!==cloudLastSyncedDigest||!!cloudSyncConflict);
}
function cloudInvalidateContext(){
 globalThis.SmartBudgetAssistantEditor?.reset();
 cloudContextEpoch++;cloudLoadSequence++;cloudBoundUserId=null;
 cloudSyncReady=false;
 stopCloudRealtime();clearCloudSyncSchedule();
 cloudPushRequested=false;cloudUnsyncedSession=false;cloudLastSyncedDigest="";
 cloudSyncBaselineMemory=null;cloudClearConflict();
}
async function cloudReadAllRows(table,ctx){
 const rows=[],keys=new Set();let offset=0,expected=null;
 while(true){
  cloudAssertContext(ctx);
  let query=cloudClient.from(table).select("*",{count:"exact"}).eq("household_id",ctx.household);
  query=table==="account_opening_balances"?query.order("month").order("owner_slot"):query.order("id");
  const result=await query.range(offset,offset+499);
  cloudAssertContext(ctx);
  if(result.error)throw result.error;
  const count=result.count,chunk=result.data;
  if(!Number.isSafeInteger(count)||count<0||!Array.isArray(chunk)||expected!==null&&expected!==count)throw new Error("Lecture cloud incomplète ou modifiée : "+table);
  expected=count;
  for(const row of chunk){
   const key=table==="account_opening_balances"?row.month+"|"+row.owner_slot:row.id;
   if(!key||keys.has(key)||row.household_id!==ctx.household)throw new Error("Lecture cloud incohérente : "+table);
   keys.add(key);rows.push(row);
  }
  if(rows.length===expected)return rows;
  if(!chunk.length||rows.length>expected)throw new Error("Lecture cloud tronquée : "+table);
  offset+=chunk.length;
 }
}

function ownerToSlot(owner){return owner==="A"||owner==="B"?owner:null}
function slotToOwner(slot){return slot==="A"||slot==="B"?slot:"common"}
function cloudMonthDate(key){return /^\d{4}-\d{2}$/.test(String(key||""))?key+"-01":null}

function setCloudStatus(message,stateName="idle"){
 const node=document.getElementById("cloudSyncStatus");
 if(node){node.textContent=message;node.dataset.state=stateName}
 const retry=document.getElementById("cloudForceSyncBtn");
 if(retry){
  retry.hidden=!["error","offline"].includes(stateName);
  retry.disabled=!cloudSession||!activeHouseholdId;
 }
}
function updateCloudHouseholdUi(){
 const household=cloudHouseholds.find(h=>h.id===activeHouseholdId);
 const householdNode=document.getElementById("cloudActiveHousehold");
 if(householdNode)householdNode.textContent=household?.name||"Aucun foyer";
 const inviteBtn=document.getElementById("cloudCreateInviteBtn");
 if(inviteBtn)inviteBtn.disabled=!activeMembership||activeMembership.role!=="owner";
 const canEditHousehold=!activeMembership||activeMembership.role==="owner";
 for(const id of ["settingsHouseholdName","settingsPersonB","settingsPersonA","saveHouseholdBtn","migrateLocalBtn","importBtn","resetBtn"]){
  const control=document.getElementById(id);if(control)control.disabled=!canEditHousehold;
 }
 const saveHousehold=document.getElementById("saveHouseholdBtn");
 if(saveHousehold)saveHousehold.title=canEditHousehold?"":"Seul le propriétaire peut modifier les noms du foyer.";
}
async function loadCloudMemberships(){
 const userId=cloudSession?.user?.id;
 if(!userId)return[];
 const {data,error}=await cloudClient.from("household_members").select("*").eq("user_id",userId);
 if(error)throw error;
 if(cloudSession?.user?.id!==userId)throw new Error("Session modifiée pendant le chargement des foyers.");
 const memberships=data||[];
 const ids=memberships.map(x=>x.household_id);
 if(ids.length){
  const res=await cloudClient.from("households").select("*").in("id",ids);
  if(res.error)throw res.error;
  if(cloudSession?.user?.id!==userId)throw new Error("Session modifiée pendant le chargement des foyers.");
  cloudHouseholds=res.data||[];
 }else cloudHouseholds=[];
 cloudMemberships=memberships;
 return cloudMemberships;
}
function requestCloudBootstrap(){
 const user=cloudSession?.user?.id;
 if(cloudBootstrapPromise)return cloudBootstrapUser===user?cloudBootstrapPromise:cloudBootstrapPromise.then(()=>requestCloudBootstrap());
 cloudBootstrapUser=user;
 cloudBootstrapPromise=cloudBootstrap().finally(()=>{cloudBootstrapPromise=null;cloudBootstrapUser=null});
 return cloudBootstrapPromise;
}
function selectActiveMembership(){
 let saved=localStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
 if(!saved)for(const key of PREVIOUS_ACTIVE_HOUSEHOLD_KEYS||[]){
  saved=localStorage.getItem(key);
  if(saved){localStorage.setItem(ACTIVE_HOUSEHOLD_KEY,saved);break}
 }
 const membership=cloudMemberships.find(m=>m.household_id===saved)||cloudMemberships[0]||null;
 const nextId=membership?.household_id||null,userId=cloudSession?.user?.id||null;
 const same=nextId===activeHouseholdId&&userId===cloudBoundUserId;
 if(!same){cloudInvalidateContext();cloudBoundUserId=userId;loadAccountOpeningBalanceRows([])}
 activeMembership=membership;
 activeHouseholdId=nextId;
 if(activeHouseholdId){
  localStorage.setItem(ACTIVE_HOUSEHOLD_KEY,activeHouseholdId);
  if(!same)switchHouseholdCache(activeHouseholdId);
 }
 updateCloudHouseholdUi();
}
async function provisionPersonalHousehold(){
 const userId=cloudSession?.user?.id;
 const profile=pendingPersonalProfile();
 const householdName=String(profile.householdName||"Mon foyer").trim()||"Mon foyer";
 const displayName=String(profile.displayName||cloudSession?.user?.user_metadata?.display_name||"Personne 1").trim()||"Personne 1";
 setCloudGateStatus("Création de ton foyer personnel…");
 const {data,error}=await cloudClient.rpc("ensure_personal_household",{
  p_household_name:householdName,
  p_display_name:displayName
 });
 if(error)throw error;
 if(cloudSession?.user?.id!==userId)throw new Error("Session modifiée pendant la création du foyer.");

 localStorage.setItem(ACTIVE_HOUSEHOLD_KEY,data);
 if(typeof markSetupBuilderPending==="function")markSetupBuilderPending(data);

 await loadCloudMemberships();
 selectActiveMembership();

 // Nouveau foyer : on prépare l'état local immédiatement.
 // Le premier push cloud est fait une seule fois après le builder (ou en arrière-plan si ignoré).
 state=seedState();
 state.onboardingComplete=true;
 state.household=normalizeHousehold({name:householdName,personB:displayName,personA:"Personne 2",mode:"couple"});
 cloudApplyingRemote=true;
 saveState();
 cloudApplyingRemote=false;

 clearPendingPersonalProfile();
 return true;
}
async function cloudBootstrap(){
 if(!cloudSession)return;
 if(cloudSyncReady&&cloudBoundUserId===cloudSession.user?.id&&!pendingInviteToken)return;
 const bootstrapUser=cloudSession.user?.id;
 window.SmartBudgetMotion?.beginIfNeeded();
 setCloudGateView("loading");
 setCloudGateStatus("Chargement du foyer partagé…");
 try{
  if(pendingInviteToken){
   setCloudGateView("invite");
   setCloudGateStatus("Cette invitation est prête à être acceptée.");
   if(!cloudInviteName.value)cloudInviteName.value=cloudSession.user?.user_metadata?.display_name||"";
   return;
  }
  await loadCloudMemberships();
  if(cloudSession?.user?.id!==bootstrapUser)return;
  window.SmartBudgetMotion?.stage("household");
  let provisionedNow=false;
  if(!cloudMemberships.length){
   provisionedNow=await provisionPersonalHousehold();
  }else{
   selectActiveMembership();
  }

  // Un foyer tout juste créé n'a encore aucune donnée distante à relire.
  // Évite un push complet suivi immédiatement d'un reload complet avant l'ouverture du builder.
  if(cloudSession?.user?.id!==bootstrapUser)return;
  if(!provisionedNow&&!await cloudLoadState({initial:true}))throw new Error("Chargement interrompu, réessaie.");
  window.SmartBudgetMotion?.stage("data");
  startCloudRealtime();
  cloudSyncReady=true;
  setCloudStatus(provisionedNow?"Configuration du budget…":"Synchronisé",provisionedNow?"syncing":"ok");
  hideCloudGate();
  if(typeof setupBuilderNeedsRun==="function"&&setupBuilderNeedsRun(activeHouseholdId)&&typeof openSetupBuilder==="function")openSetupBuilder();
 }catch(error){
  if(cloudSession?.user?.id!==bootstrapUser)return;
  console.error("Cloud bootstrap",error);
  cloudSyncReady=false;
  setCloudGateView("loading");
  setCloudGateStatus(
   navigator.onLine
    ?(error?.message||"Impossible de charger le foyer. Réessaie la synchronisation.")
    :"Connexion internet requise pour ouvrir le budget.",
   "error"
  );
  setCloudStatus(navigator.onLine?"Erreur de synchronisation":"Connexion requise","error");
  if(typeof cloudRenderConflictUi==="function")cloudRenderConflictUi();
   window.SmartBudgetMotion?.cancel();
 }
}
async function acceptCloudInvite(){
 const name=cloudInviteName.value.trim();
 const button=document.getElementById("cloudAcceptInviteBtn");
 if(!pendingInviteToken||!name){
  setCloudGateStatus("Entre ton nom pour rejoindre le foyer.","error");
  return;
 }
 button.disabled=true;
 setCloudGateStatus("Ajout au foyer…");
 try{
  if(cloudOpeningWriteInProgress)throw new Error("Attends la confirmation du solde avant de changer de foyer.");
  if(cloudHasPendingChanges()){await cloudFlushPendingSync({wait:true});if(cloudHasPendingChanges())throw new Error("Synchronise les modifications en attente avant de changer de foyer.")}
  const userId=cloudSession?.user?.id;
  const {data,error}=await cloudClient.rpc("accept_household_invite",{p_token:pendingInviteToken,p_display_name:name});
  if(error)throw error;
  if(cloudSession?.user?.id!==userId)throw new Error("Session modifiée.");
  clearPendingInvite();
  clearPendingPersonalProfile();
  localStorage.setItem(ACTIVE_HOUSEHOLD_KEY,data);
  await loadCloudMemberships();
  selectActiveMembership();
  if(!await cloudLoadState({initial:true}))throw new Error("Chargement interrompu, réessaie.");
  startCloudRealtime();
  cloudSyncReady=true;
  setCloudStatus("Synchronisé","ok");
  hideCloudGate();
 }catch(error){
  console.error("Accept invite",error);
  setCloudGateStatus(error?.message||"Invitation invalide ou expirée.","error");
 }finally{button.disabled=false}
}
async function createCloudInvite(){
 if(!activeHouseholdId||activeMembership?.role!=="owner")return;
 const button=document.getElementById("cloudCreateInviteBtn");
 button.disabled=true;
 setCloudStatus("Création de l’invitation…","syncing");
 try{
  const target=activeMembership.slot==="A"?"B":"A";
  const {data,error}=await cloudClient.rpc("create_household_invite",{p_household_id:activeHouseholdId,p_slot:target});
  if(error)throw error;
  const url=new URL(cloudBaseUrl());
  url.searchParams.set("invite",data);
  await navigator.clipboard.writeText(url.toString());
  setCloudStatus("Lien d’invitation copié","ok");
  showUndoToast("Lien d’invitation copié");
 }catch(error){
  console.error("Invite",error);
  setCloudStatus(error?.message||"Impossible de créer l’invitation","error");
 }finally{button.disabled=false}
}

document.getElementById("cloudAcceptInviteBtn")?.addEventListener("click",acceptCloudInvite);
document.getElementById("cloudCreateInviteBtn")?.addEventListener("click",createCloudInvite);
