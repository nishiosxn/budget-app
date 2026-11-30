/* Demo bootstrap: actual application renderers, fictitious session only. */
if(globalThis.SmartBudgetDemo){
 const demo=globalThis.SmartBudgetDemo;
 queueCloudSync=()=>setCloudStatus("Démo · mémoire uniquement","ok");
 cloudPushLocalState=async()=>true;
 cloudReconcileRemote=async()=> "synced";
 const disableUnavailable=()=>{
  for(const id of ["cloudCreateInviteBtn","cloudSignOutBtn","migrateLocalBtn","importBtn","exportBtn","resetBtn","financialGoalExport","financialGoalImport","mic"]){
   const el=document.getElementById(id);if(el){el.disabled=true;el.title="Indisponible dans la démonstration"}
  }
 };
 const updateHousehold=updateCloudHouseholdUi,updateAccount=updateCloudAccountUi;
 updateCloudHouseholdUi=()=>{updateHousehold();disableUnavailable()};
 updateCloudAccountUi=()=>{updateAccount();disableUnavailable()};
 globalThis.SmartBudgetDemoContext=()=>{
  const key=monthKey(state.selectedMonth),solo=householdIsSolo();
  return {today:key+"-20",firstMonth:"2026-09",lastMonth:"2028-09",selectedMonth:key,solo,actor:"B",members:solo?{B:state.household.personB}:{B:state.household.personB,A:state.household.personA,common:"À deux"},atomicReview:false,movementCommit:false,
   categories:[...visibleIncomeCategories().map(c=>({...c,kind:"income"})),...visibleExpenseCategories().map(c=>({...c,kind:"expense"})),...visibleSavingCategories().map(c=>({...c,kind:"saving"}))].map(c=>({id:c.id,name:c.name,kind:c.kind,owner:c.owner,plannedCents:Math.round(c.budget*100),version:"2026-11-30T00:00:00Z"}))};
 };
 globalThis.SmartBudgetDemoRows=table=>{
  if(table==="categories")return [...INCOME_CATEGORIES.map(c=>({id:c.id,legacy_id:c.id,name:c.name,type:"income",is_saving:false})),...EXPENSE_CATEGORIES.map(c=>({id:c.id,legacy_id:c.id,name:c.name,type:"expense",is_saving:!!c.saving}))];
  if(table==="budgets")return [...INCOME_CATEGORIES,...EXPENSE_CATEGORIES].map(c=>({category_id:c.id,month:"2026-09-01",planned_amount:c.budget,scope:"forward"}));
  if(table==="transactions")return state.transactions.filter(t=>t.scope!=="forward").map(t=>({category_id:t.category,transaction_date:t.date,amount:t.amount,metadata:{type:t.type}}));
  return [];
 };
 initCloudAuth=async()=>{
  state=seedState();state.household={name:"Foyer fictif",personB:"Alex",personA:"Camille",mode:"couple"};state.createdMonth="2026-09";state.selectedMonth="Novembre 2026";state.onboardingComplete=true;
  const income={"salary-b":1650,"salary-a":1450,benefits:100},expense={rent:650,electricity:90,groceries:360,internet:35,fuel:120,subscriptions:45,restaurants:100,"saving-b":150,"saving-a":100,health:0};
  state.baseIncomeCategories=state.baseIncomeCategories.filter(c=>c.id in income).map(c=>({...c,createdFrom:state.createdMonth,budget:income[c.id]}));
  state.baseExpenseCategories=state.baseExpenseCategories.filter(c=>c.id in expense).map(c=>({...c,createdFrom:state.createdMonth,budget:expense[c.id]}));
  let n=0;
  const add=(type,category,amount,owner,date,label,recurring=false)=>{
   const id="demo-"+(++n);state.transactions.push({id,type,category,amount,owner,date,label,...(recurring?{scope:"forward",seriesId:id,excludedMonths:[],overrides:{}}:{})});
  };
  add("income","salary-b",1650,"B","2026-09-03","Salaire Alex",true);add("income","salary-a",1450,"A","2026-09-06","Salaire Camille",true);
  add("expense","rent",650,"common","2026-09-05","Loyer",true);add("expense","internet",35,"common","2026-09-09","Internet",true);
  add("expense","subscriptions",45,"common","2026-09-15","Abonnements",true);
  add("expense","saving-b",125,"B","2026-10-12","Transfert interne vers Livret A");add("expense","saving-a",75,"A","2026-10-13","Épargne");
  add("expense","groceries",340,"common","2026-10-17","Courses du mois");add("expense","fuel",95,"common","2026-10-21","Carburant");
  add("expense","groceries",245.50,"common","2026-11-10","Courses Lidl");add("expense","groceries",156.25,"common","2026-11-20","Courses");
  add("expense","restaurants",68.50,"A","2026-11-20","Restaurant");add("expense","health",24.50,"B","2026-11-23","Pharmacie");
  add("expense","saving-b",100,"B","2026-11-22","Transfert interne vers Livret A");
  activeHouseholdId=demo.household;cloudSession=demo.session;activeMembership={household_id:demo.household,user_id:demo.session.user.id,role:"owner",slot:"B"};
  cloudHouseholds=[{id:demo.household,name:state.household.name}];cloudMemberships=[activeMembership];cloudSyncReady=true;
  loadAccountOpeningBalanceRows([{month:"2026-11",owner_slot:"B",amount:430},{month:"2026-11",owner_slot:"A",amount:615}]);
  reloadUiFromState();updateCloudAccountUi();updateCloudHouseholdUi();setCloudStatus("Démo · mémoire uniquement","ok");
  cloudGate.classList.remove("open");cloudGate.setAttribute("aria-hidden","true");document.getElementById("sbBootScreen")?.remove();
  disableUnavailable();
 };
}

/* Validated desktop feedback: demo-only presentation over the real renderers. */
if(globalThis.SmartBudgetDemo){
 const overview=document.getElementById("overview"),hero=overview.querySelector(".hero-grid"),ledger=overview.querySelector(".overview-ledger");
 hero.after(ledger);
 // Align names with their avatars on the right, and keep the opening balance editable on the left.
 for(const top of overview.querySelectorAll(".people .person-top")){
  const name=top.querySelector(".person-name"),avatar=top.querySelector(".avatar"),opening=top.querySelector(".person-opening");
  const identity=document.createElement("div");identity.className="demo-account-identity";identity.append(name,avatar);
  top.replaceChildren(opening,identity);
 }
 document.getElementById("budgetAlerts").hidden=true;
 document.getElementById("pilotExamples").hidden=true;
 document.querySelector(".nav-row [data-focus-native-assistant]")?.setAttribute("hidden","");
 const oldAlerts=renderBudgetAlerts;
 renderBudgetAlerts=()=>{document.getElementById("budgetAlerts").hidden=true};
 renderTop=function(m){
  const host=document.getElementById("topCategories"),items=visibleExpenseCategories().map(c=>({...c,actual:Number(m.expMap[c.id]||0)})).filter(c=>c.actual>0&&(c.budget<=0||c.actual/c.budget>=.75)).sort((a,b)=>(b.budget<=0?Infinity:b.actual/b.budget)-(a.budget<=0?Infinity:a.actual/a.budget)).slice(0,6);
  host.innerHTML=items.map(c=>{
   const plan=Number(c.budget)||0,real=c.actual,pct=plan?real/plan*100:0,over=plan>0&&real>plan+.005,full=plan>0&&Math.abs(real-plan)<.005,kind=plan<=0?"is-unbudgeted":over?"over":full?"full":"normal";
   const status=plan<=0?"Aucun budget prévu":over?"Dépassé de "+euro(real-plan):"Il reste "+euro(Math.max(0,plan-real));
   return '<div class="row"><button type="button" class="demo-watch-row" data-watch-category="'+escapeHtml(c.id)+'"><div class="demo-watch-name"><strong>'+escapeHtml(c.name)+'</strong><span>'+euro(real)+' / '+euro(plan)+'</span></div><div class="demo-watch-progress"><div class="demo-watch-percent">'+(plan?Math.round(pct)+" %":"—")+'</div><div class="demo-watch-track '+kind+'" role="progressbar" aria-label="'+escapeHtml(c.name)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,Math.max(0,pct))+'"><i style="width:'+Math.min(100,Math.max(0,pct))+'%"></i></div></div><span class="demo-watch-status '+(over?"is-over":full?"is-full":!plan?"is-unbudgeted":"is-near")+'">'+escapeHtml(status)+'</span></button></div>';
  }).join("")||'<div class="empty">Tout est dans les budgets ce mois-ci.</div>';
  const unknown=m.tx.filter(t=>t.type==="expense"&&!catById(t.category,t.type)).length;
  if(unknown){const b=document.createElement("button");b.type="button";b.className="demo-uncategorized";b.textContent=unknown+" dépense(s) à catégoriser";b.onclick=()=>document.querySelector('.tab[data-tab="history"]').click();host.append(b)}
 };
 document.getElementById("topCategories").addEventListener("click",event=>{const b=event.target.closest("[data-watch-category]");if(b)openCategorySettings(b.dataset.watchCategory,"expense")});
 // Keep the existing category details, editor, direct amount editing and guarded actions.
 const originalRow=categoryRow;
 categoryRow=function(c,actual,type,m){
  const template=document.createElement("template");template.innerHTML=originalRow(c,actual,type,m);
  const row=template.content.firstElementChild,head=row.querySelector(".cat-tile-head"),fin=row.querySelector(".cat-tile-finances"),actions=row.querySelector(".cat-tile-actions"),progress=row.querySelector(".cat-progress-row");
  const actualButton=fin.querySelector("[data-edit-actual]"),planButton=fin.querySelector("[data-edit-planned]");
  actualButton.classList.add("demo-real");planButton.classList.add("demo-plan");
  head.append(actualButton);
  progress.append(actions);
  const caption=progress.querySelector(".cat-progress-caption");caption.classList.add("sr-only");
  progress.insertBefore(planButton,caption);
  fin.remove();
  actualButton.classList.add("demo-real-end");
  for(const b of actions.querySelectorAll(".cat-tile-fill,.cat-tile-delete"))b.hidden=true;
  row.classList.add("demo-category-row");
  return row.outerHTML;
 };
 const originalSettings=openCategorySettings;
 openCategorySettings=function(id,type="expense",focusField="name"){
  originalSettings(id,type,focusField);
  const modal=document.getElementById("categorySettingsBackdrop"),form=document.getElementById("categorySettingsForm");
  if(!modal||!form)return;
  modal.querySelector(".demo-category-extra")?.remove();
  const row=[...document.querySelectorAll("[data-category-row]")].find(r=>r.dataset.categoryRow===id&&r.querySelector("[data-demo-settings]")?.dataset.categoryType===type);
  if(!row)return;
  const group=document.createElement("div");group.className="demo-category-extra";
  for(const [selector,label] of [["[data-demo-fill-category]","Aligner le réel sur le prévu"],["[data-delete-category]","Supprimer la catégorie"]]){
   const original=row.querySelector(selector);if(!original)continue;
   const b=document.createElement("button");b.type="button";b.className="btn btn-ghost";b.textContent=label;b.disabled=original.disabled;
   b.onclick=()=>{closeCategorySettings();original.click();if(original.dataset.demoArmed==="true"&&confirm("Confirmer l’alignement du montant réel sur le prévu ?"))original.click()};
   group.append(b);
  }
  form.append(group);
 };
 const distribution=document.getElementById("categoryDistribution"),oldDistribution=globalThis.SmartBudgetCategoryDistribution;
 let selected=null,lookup=new Map();
 const colors={"Obligatoires":"#7959ce","Abonnements":"#9d87d7","Vie courante":"#b9add7","Autres":"#8991a2"},incomeColors=["#668f7a","#86ac97","#adc8b9"],savingColors=["#7794b7","#9cabc7","#b0b8d0"];
 const cents=n=>Math.round((Number(n)||0)*100),eu=n=>euro(n/100),total=(a,k)=>a.reduce((s,x)=>s+x[k],0);
 const item=(key,name,type,cats,planned,used,color)=>({key,name,type,ids:cats.map(c=>c.id),planned,used,color});
 function bar(items,planned,used,label,type){
  // The axis is the planned amount. Actual positive amounts occupy the left;
  // negative adjustments are included in the net total and proportionally allocated.
  const positive=items.reduce((s,x)=>s+Math.max(0,x.used),0),draw=Math.max(0,Math.min(planned,used)),ratio=positive?draw/positive:0;
  let pieces=items.filter(x=>x.used>0&&planned>0).map(x=>{
   lookup.set(x.key,x);
   return '<button type="button" class="bd-segment demo-real-segment'+(selected?.key===x.key?' is-active':'')+'" data-bd-key="'+escapeHtml(x.key)+'" style="--bd-segment-color:'+x.color+';flex:0 0 '+(Math.max(0,x.used)*ratio/planned*100)+'%" aria-label="'+escapeHtml(x.name+" · "+eu(x.used)+" / "+eu(x.planned))+'"></button>';
  }).join("");
  const rest=Math.max(0,planned-used);
  const grayWidth=planned>0?100*(1-draw/planned):100;
  if(grayWidth>0){const x=items.length===1?items[0]:item("remaining:"+type,label,type,[],planned,used,"transparent");lookup.set(x.key,x);pieces+='<button type="button" class="bd-segment demo-remaining-segment" data-bd-key="'+escapeHtml(x.key)+'" style="--bd-segment-color:transparent;flex:0 0 '+grayWidth+'%" aria-label="'+escapeHtml(label+" · reste "+eu(rest))+'"></button>'}
  return '<div class="demo-dist-bar"><div class="demo-dist-heading"><strong>'+escapeHtml(label)+'</strong><span><b>'+eu(used)+'</b> / '+eu(planned)+'</span></div><div class="bd-track demo-budget-track" aria-label="'+escapeHtml(label+" · "+eu(used)+" sur "+eu(planned))+'">'+pieces+'</div><div class="demo-dist-foot"><span>'+(planned>0?Math.round(used/planned*100)+" %":"Aucun budget prévu")+'</span><span class="'+(used>planned&&type==="expense"?"demo-over":"")+'">'+(used>planned?(type==="expense"?"Dépassé de ":"Au-dessus du prévu de ")+eu(used-planned):eu(rest)+(type==="income"?" attendus":type==="saving"?" à épargner":" restants"))+'</span></div></div>';
 }
 function renderDistribution(){
  const m=metrics(),inc=visibleIncomeCategories(),exp=visibleExpenseCategories(),sav=visibleSavingCategories();lookup=new Map();
  const incomes=inc.map((c,i)=>item("income:"+c.id,c.name,"income",[c],cents(c.budget),cents(m.incMap[c.id]),incomeColors[i%incomeColors.length]));
  const families=["Obligatoires","Abonnements","Vie courante","Autres"].map(n=>{
   const cats=exp.filter(c=>categorySectionOf(c)===n);
   const actual=[...EXPENSE_CATEGORIES,...Object.values(LEGACY_CATEGORY_DEFS)].filter(c=>!c.saving&&(!c.type||c.type==="expense")&&categorySectionOf(c)===n).map(c=>cents(m.expMap[c.id])).reduce((a,b)=>a+b,0);
   return item("expense:"+n,n,"expense",cats,cats.reduce((s,c)=>s+cents(c.budget),0),actual,colors[n]);
  }).filter(x=>x.planned||x.used);
  const diff=cents(m.expense)-total(families,"used");
  if(diff)families.push(item("expense:other","Autres mouvements","expense",[],0,diff,colors.Autres));
  const owners=householdIsSolo()?["B"]:["B","A","common"];
  const savings=owners.map((owner,i)=>{const cats=sav.filter(c=>(c.owner||"common")===owner);return item("saving:"+owner,"Épargne "+ownerLabel(owner),"saving",cats,cats.reduce((s,c)=>s+cents(c.budget),0),cats.reduce((s,c)=>s+cents(m.expMap[c.id]),0),savingColors[i])}).filter(x=>x.ids.length||x.used);
  const savingsHtml=savings.map(x=>bar([x],x.planned,x.used,x.name,"saving")).join("")||'<small>Aucun objectif d’épargne prévu.</small>';
  distribution.innerHTML='<div class="demo-dist-title"><h2>Répartition des budgets</h2><span><i class="demo-dist-real-key"></i> Réel <i class="demo-dist-rest-key"></i> Restant</span></div><div class="demo-dist-grid"><div class="demo-dist-left">'+bar(incomes,cents(m.plannedIncome),cents(m.income),"Revenus","income")+'<div class="demo-dist-savings"><h3>Épargne par personne</h3>'+savingsHtml+'</div></div><div class="demo-dist-right">'+bar(families,cents(m.plannedExpense),cents(m.expense),"Dépenses","expense")+'<div class="demo-dist-legend">'+families.map(x=>'<span><i style="background:'+x.color+'"></i>'+escapeHtml(x.name)+'</span>').join("")+'</div><div class="demo-dist-families">'+families.map(x=>bar([x],x.planned,x.used,x.name,"expense")).join("")+'</div></div></div><div class="bd-tooltip" hidden role="tooltip"></div>';
  if(selected){const next=lookup.get(selected.key);selected=next?.ids.length?next:null}
 }
 function preview(key){const tip=distribution.querySelector(".bd-tooltip"),x=lookup.get(key);if(!tip)return;if(!x){tip.innerHTML="";return}const rest=x.planned-x.used;tip.innerHTML='<strong>'+escapeHtml(x.name)+'</strong><dl><div class="sb-tip-main"><dt>'+(x.type==="income"?"Reçu":x.type==="saving"?"Épargné":"Utilisé")+'</dt><dd>'+eu(x.used)+'</dd></div><div><dt>Budget prévu</dt><dd>'+eu(x.planned)+'</dd></div><div><dt>'+(rest<0?"Dépassement":"Reste")+'</dt><dd>'+(x.planned?eu(Math.abs(rest)):"Sans budget")+'</dd></div></dl>'}
 globalThis.SmartBudgetCategoryDistribution=Object.freeze({buildModel:oldDistribution.buildModel,render:renderDistribution,filter:()=>selected?{type:selected.type,ids:[...selected.ids],label:selected.name}:null,preview,clear(){selected=null;renderDistribution();renderCategories(metrics())}});
 distribution.addEventListener("click",event=>{
  const b=event.target.closest("[data-bd-key]");if(!b)return;
  event.preventDefault();event.stopImmediatePropagation();
  const x=lookup.get(b.dataset.bdKey);if(!x?.ids.length)return;
  selected=selected?.key===x.key?null:x;renderDistribution();renderCategories(metrics());
 },true);
 // Old pointer controller still supplies the floating tooltip; only the layout and data source change.
 const settings=document.getElementById("settingsBackdrop"),settingsPanel=settings.querySelector(".modal"),settingsBtn=document.getElementById("settingsBtn"),closeBtn=document.getElementById("closeSettings");
 const settingsView=document.createElement("section");settingsView.id="demoSettingsView";settingsView.className="view";settingsView.setAttribute("aria-label","Paramètres");
 settings.classList.remove("modal-backdrop");settingsPanel.removeAttribute("role");settingsPanel.removeAttribute("aria-modal");settingsPanel.classList.add("demo-settings-panel");
 document.querySelector("main.shell").append(settingsView);settingsView.append(settings);
 let previous=null;
 const oldOpen=openSettings,oldClose=closeSettings;
 function showSettings(){
  previous=document.querySelector(".view.active");
  oldOpen();document.querySelectorAll(".view.active").forEach(v=>v.classList.remove("active"));settingsView.classList.add("active");settingsBtn.setAttribute("aria-current","page");window.scrollTo(0,0);
 }
 function leaveSettings(){
  if(!settingsView.classList.contains("active"))return;
  oldClose();settingsView.classList.remove("active");(previous||overview).classList.add("active");settingsBtn.removeAttribute("aria-current");
 }
 settingsBtn.addEventListener("click",e=>{e.stopImmediatePropagation();if(settingsView.classList.contains("active"))leaveSettings();else showSettings()},true);
 closeBtn.addEventListener("click",e=>{e.stopImmediatePropagation();leaveSettings();settingsBtn.focus()},true);
 document.addEventListener("click",e=>{if(settingsView.classList.contains("active")&&e.target.closest(".tab,[data-mobile-tab]"))leaveSettings()},true);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&settingsView.classList.contains("active")&&!document.querySelector('.modal-backdrop.open')){leaveSettings();settingsBtn.focus()}});
}
