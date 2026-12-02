/* Demo bootstrap: actual application renderers, fictitious session only. */
if(globalThis.SmartBudgetDemo){
 const demo=globalThis.SmartBudgetDemo;
 document.documentElement.dataset.polishDemo="true";
 setCloudStatus=()=>{const n=document.getElementById("cloudSyncStatus");if(n){n.textContent="Démo · mémoire";n.dataset.state="ok"}const retry=document.getElementById("cloudForceSyncBtn");if(retry)retry.hidden=true};
 queueCloudSync=()=>setCloudStatus("Démo · mémoire uniquement","ok");
 cloudPushLocalState=async()=>true;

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
  window.SmartBudgetMotion?.begin();window.SmartBudgetMotion?.stage("session");
  state=seedState();state.household={name:"Foyer fictif",personB:"Alex",personA:"Camille",mode:"couple"};state.createdMonth="2026-09";state.selectedMonth="Novembre 2026";state.onboardingComplete=true;applyUserAppearance({color:"purple",font:"current",customColor:"#5C29D6"});
  const income={"salary-b":1650,"salary-a":1450,benefits:100},expense={rent:650,electricity:90,groceries:360,internet:35,fuel:120,subscriptions:45,restaurants:100,"saving-b":150,"saving-a":100,health:0};
  state.baseIncomeCategories=state.baseIncomeCategories.filter(c=>c.id in income).map(c=>({...c,createdFrom:state.createdMonth,budget:income[c.id]}));
  state.baseExpenseCategories=state.baseExpenseCategories.filter(c=>c.id in expense).map(c=>({...c,createdFrom:state.createdMonth,budget:expense[c.id]}));
  state.baseIncomeCategories=state.baseIncomeCategories.map(c=>({...c,name:c.id==="salary-b"?"Salaire Alex":c.id==="salary-a"?"Salaire Camille":c.name}));state.baseExpenseCategories=state.baseExpenseCategories.map(c=>({...c,name:c.id==="saving-b"?"Épargne Alex":c.id==="saving-a"?"Épargne Camille":c.name}));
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
  add("expense","saving-b",100,"B","2026-11-22","Épargne Alex");add("expense","saving-a",75,"A","2026-11-22","Épargne Camille");
  add("expense","groceries",42.80,"B","2026-11-23","Lidl");add("expense","restaurants",18.50,"A","2026-11-23","McDonald’s");
  activeHouseholdId=demo.household;cloudSession=demo.session;activeMembership={household_id:demo.household,user_id:demo.session.user.id,role:"owner",slot:"B"};
  cloudHouseholds=[{id:demo.household,name:state.household.name}];cloudMemberships=[activeMembership];cloudSyncReady=true;
  loadAccountOpeningBalanceRows([{month:"2026-11",owner_slot:"B",amount:430},{month:"2026-11",owner_slot:"A",amount:615}]);
  window.SmartBudgetMotion?.stage("household");window.SmartBudgetMotion?.stage("data");
  reloadUiFromState();updateCloudAccountUi();updateCloudHouseholdUi();setCloudStatus("Démo · mémoire uniquement","ok");
  cloudGate.classList.remove("open");cloudGate.setAttribute("aria-hidden","true");window.SmartBudgetMotion?.finish();
  disableUnavailable();
 };
}
