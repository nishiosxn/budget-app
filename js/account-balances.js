// V2.6 — soldes d'ouverture mensuels, stockés séparément du budget et des transactions
let accountOpeningBalances=new Map();
let accountBalanceEditSlot=null;
let accountOpeningVersions=new Map();
let accountOpeningEdit=null;
let cloudOpeningWriteInProgress=false;
let cloudOpeningRevision=0;

function accountOpeningKey(label,slot){
 return `${monthKey(label)}|${slot}`;
}
function accountOpeningBalanceDefined(label,slot){
 return accountOpeningBalances.has(accountOpeningKey(label,slot));
}
function accountOpeningBalanceFor(label,slot){
 return Number(accountOpeningBalances.get(accountOpeningKey(label,slot))||0);
}
function loadAccountOpeningBalanceRows(rows){
 accountOpeningBalances=new Map();accountOpeningVersions=new Map();cloudOpeningRevision++;
 for(const row of rows||[]){
  const key=`${String(row.month||"").slice(0,7)}|${row.owner_slot}`;
  if(/^[0-9]{4}-[0-9]{2}\|[BA]$/.test(key)){accountOpeningBalances.set(key,Number(row.amount)||0);accountOpeningVersions.set(key,row.updated_at||null)}
 }
}
function serializeAccountOpeningBalances(){
 return [...accountOpeningBalances.entries()].map(([key,amount])=>{
  const [month,owner_slot]=key.split("|");
  return {month,owner_slot,amount:Number(amount)||0};
 }).filter(row=>/^\d{4}-\d{2}$/.test(row.month)&&["B","A"].includes(row.owner_slot)).sort((a,b)=>(a.month+a.owner_slot).localeCompare(b.month+b.owner_slot));
}
async function clearAccountOpeningBalances(){
 if(!activeHouseholdId){loadAccountOpeningBalanceRows([]);return}
 if(!cloudClient)throw new Error("Cloud indisponible.");
 cloudIgnoreRealtimeUntil=Date.now()+3000;
 const result=await cloudClient.from("account_opening_balances").delete().eq("household_id",activeHouseholdId);
 if(result.error)throw result.error;
 loadAccountOpeningBalanceRows([]);
}
async function replaceAccountOpeningBalancesFromBackup(rows){
 await clearAccountOpeningBalances();
 const normalized=(Array.isArray(rows)?rows:[]).map(row=>({
  month:String(row?.month||"").slice(0,7),
  owner_slot:row?.owner_slot,
  amount:Math.round((Number(row?.amount)||0)*100)/100
 })).filter(row=>/^\d{4}-\d{2}$/.test(row.month)&&["B","A"].includes(row.owner_slot));
 if(!normalized.length)return;
 const payload=normalized.map(row=>({household_id:activeHouseholdId,month:row.month+"-01",owner_slot:row.owner_slot,amount:row.amount}));
 cloudIgnoreRealtimeUntil=Date.now()+3000;
 const result=await cloudClient.from("account_opening_balances").insert(payload);
 if(result.error)throw result.error;
 loadAccountOpeningBalanceRows(normalized);
}
function accountBalancePersonName(slot){
 return slot==="B"?state.household.personB:state.household.personA;
}
function closeAccountBalanceEditor(){
 const backdrop=document.getElementById("accountBalanceBackdrop");
 if(!backdrop)return;
 backdrop.classList.remove("open");
 backdrop.setAttribute("aria-hidden","true");
 accountBalanceEditSlot=null;accountOpeningEdit=null;
}
function openAccountBalanceEditor(slot){
 if(!["B","A"].includes(slot)||cloudOpeningWriteInProgress)return;
 accountBalanceEditSlot=slot;
 const key=accountOpeningKey(state.selectedMonth,slot);
 accountOpeningEdit={ctx:cloudContext(),key,month:cloudMonthDate(monthKey(state.selectedMonth)),slot,exists:accountOpeningBalances.has(key),version:accountOpeningVersions.get(key)||null,amount:accountOpeningBalances.get(key)};
 const backdrop=document.getElementById("accountBalanceBackdrop");
 const title=document.getElementById("accountBalanceTitle");
 const kind=document.getElementById("accountBalanceKind");
 const input=document.getElementById("accountOpeningInput");
 if(!backdrop||!input)return;
 title.textContent="Solde de départ";
 kind.textContent=`${accountBalancePersonName(slot)} · ${state.selectedMonth}`;
 input.value=accountOpeningBalanceDefined(state.selectedMonth,slot)?accountOpeningBalanceFor(state.selectedMonth,slot).toFixed(2):"0.00";
 backdrop.classList.add("open");
 backdrop.setAttribute("aria-hidden","false");
 setTimeout(()=>{input.focus();input.select()},70);
}
async function writeAccountOpeningBalance(edit,amount){
 const {ctx,month,slot,version,exists}=edit;
 cloudAssertContext(ctx);
 const base=()=>cloudClient.from("account_opening_balances");
 const filter=query=>query.eq("household_id",ctx.household).eq("month",month).eq("owner_slot",slot);
 if(exists&&!version)throw new Error("Recharge le solde de départ avant de le modifier.");
 const nextVersion=new Date(Math.max(Date.now(),(Date.parse(version)||0)+1)).toISOString();
 try{
  const result=exists
   ?await filter(base().update({amount,updated_at:nextVersion})).eq("updated_at",version).eq("amount",edit.amount).select("*").maybeSingle()
   :await base().insert({household_id:ctx.household,month,owner_slot:slot,amount,updated_at:nextVersion}).select("*").single();
  cloudAssertContext(ctx);
  if(result.error)throw result.error;
  if(!result.data)throw new Error("Le solde a changé sur un autre appareil.");
  return result.data;
 }catch(error){
  cloudAssertContext(ctx);
  // A lost response can mean the commit succeeded. Read the stable key before retrying.
  const observed=await filter(base().select("*")).maybeSingle();
  cloudAssertContext(ctx);
  if(!observed.error&&observed.data&&Number(observed.data.amount)===amount)return observed.data;
  if(!observed.error&&observed.data&&(observed.data.updated_at!==version||Number(observed.data.amount)!==edit.amount)){
   const conflict=new Error("Solde modifié sur un autre appareil. Ferme et rouvre le formulaire après actualisation.");
   conflict.code="CLOUD_OPENING_CONFLICT";throw conflict;
  }
  throw error;
 }
}
async function saveAccountOpeningBalance(){
 const edit=accountOpeningEdit;
 const input=document.getElementById("accountOpeningInput");
 if(!edit||!input||!cloudClient||!cloudContextCurrent(edit.ctx)||cloudOpeningWriteInProgress||!edit.month)return;
 const raw=String(input.value||"").replace(",",".").trim();
 const amount=Math.round((Number(raw)||0)*100)/100;
 const button=document.getElementById("saveAccountOpening");
 if(button)button.disabled=true;
 cloudOpeningWriteInProgress=true;cloudOpeningRevision++;
 setCloudStatus("Synchronisation…","syncing");
 try{
  const row=await writeAccountOpeningBalance(edit,amount);
  cloudAssertContext(edit.ctx);
  if(row.household_id!==edit.ctx.household||String(row.month).slice(0,7)!==edit.key.slice(0,7)||row.owner_slot!==edit.slot)throw new Error("Réponse de solde incohérente.");
  accountOpeningBalances.set(edit.key,Number(row.amount)||0);
  accountOpeningVersions.set(edit.key,row.updated_at||null);
  closeAccountBalanceEditor();
  render();
  if(!cloudHasPendingChanges())setCloudStatus("Synchronisé","ok");else queueCloudSync();
  if(typeof showUndoToast==="function")showUndoToast(`Solde de départ enregistré : ${euro(amount)}`);
 }catch(error){
  if(cloudContextCurrent(edit.ctx)){
   console.error("Account opening balance",error);
   setCloudStatus(error.code==="CLOUD_OPENING_CONFLICT"?error.message:"Échec de synchronisation · réessayer","error");
  }
 }finally{
  cloudOpeningWriteInProgress=false;cloudOpeningRevision++;
  if(button)button.disabled=false;
  if(cloudContextCurrent(edit.ctx))scheduleCloudRealtimeReload();
 }
}

if(typeof document!=="undefined"){
 document.addEventListener("click",event=>{
  const trigger=event.target.closest("[data-edit-opening-balance]");
  if(trigger)openAccountBalanceEditor(trigger.dataset.editOpeningBalance);
 });
 document.getElementById("closeAccountBalance")?.addEventListener("click",closeAccountBalanceEditor);
 document.getElementById("cancelAccountBalance")?.addEventListener("click",closeAccountBalanceEditor);
 document.getElementById("saveAccountOpening")?.addEventListener("click",saveAccountOpeningBalance);
 document.getElementById("accountBalanceBackdrop")?.addEventListener("click",event=>{if(event.target.id==="accountBalanceBackdrop")closeAccountBalanceEditor()});
 document.getElementById("accountOpeningInput")?.addEventListener("keydown",event=>{if(event.key==="Escape")closeAccountBalanceEditor()});
}
