// V2.3 — rendu général, historique, menus et navigation
function render(){
 syncHouseholdUi();
 const m=metrics();
 document.getElementById("balanceValue").innerHTML=`${euro(m.balance).replace("€","")}<small>€</small>`;
 document.getElementById("balanceSummary").textContent=`Revenus reçus : ${euro(m.income)}`;
 document.getElementById("balanceRestB").textContent=euro(m.restB);
 document.getElementById("balanceRestA").textContent=euro(m.restA);
 document.getElementById("incomeTotal").textContent=euro(m.income);document.getElementById("incomePlanned").textContent=`Prévu ${euro(m.plannedIncome)}`;
 document.getElementById("expenseTotal").textContent=euro(m.expense);document.getElementById("expensePlanned").textContent=`Budget ${euro(m.plannedExpense)}`;
 document.getElementById("saveB").textContent=euro(m.savingsBMonth);document.getElementById("saveA").textContent=euro(m.savingsAMonth);document.getElementById("saveBCumulative").textContent=euro(m.savingsB);document.getElementById("saveACumulative").textContent=euro(m.savingsA);
 document.getElementById("openingBValue").textContent=m.openingBDefined?euro(m.openingB):"À renseigner";document.getElementById("openingAValue").textContent=m.openingADefined?euro(m.openingA):"À renseigner";
 document.getElementById("accountBalanceB").textContent=m.openingBDefined?euro(m.accountBalanceB):"—";document.getElementById("accountBalanceA").textContent=m.openingADefined?euro(m.accountBalanceA):"—";
 document.getElementById("personBDetail").textContent=!m.openingBDefined?"Renseigne le solde initial pour calculer ce montant.":`Départ ${euro(m.openingB)} · +${euro(m.incomeB)} · −${euro(m.expenseB+m.savingBShare)}`;
 document.getElementById("personADetail").textContent=!m.openingADefined?"Renseigne le solde initial pour calculer ce montant.":`Départ ${euro(m.openingA)} · +${euro(m.incomeA)} · −${euro(m.expenseA+m.savingAShare)}`;
 renderOverviewIndicators(m);
 const entries=historyEntries(m);
 renderSections(m);renderTop(m);renderRecent(entries);globalThis.SmartBudgetCategoryDistribution?.render();renderCategories(m);if(typeof renderSubscriptionsOverview==="function")renderSubscriptionsOverview(m);renderHistory(m,entries);renderTracking();
 fitOverviewAmounts();
 window.SmartBudgetMotion?.afterRender();
 document.getElementById("transactionCount").textContent=`${m.tx.length} opération${m.tx.length>1?"s":""}`;
}

/* Overview only: all segment widths are derived from recorded monthly cents,
   never from planned amounts. Negative adjustments and deficits are explicit. */
function overviewActualAllocation(m){
 const income=moneyToCents(m.income),expense=moneyToCents(m.expense),saving=moneyToCents(m.saving),rest=income-expense-saving;
 const valid=income>0&&expense>=0&&saving>=0&&rest>=0;
 return {income,expense,saving,rest,valid,segments:valid?[expense,saving,rest].map(v=>({cents:v,share:v/income*100})):[]};
}
function overviewProgress(actual,planned,kind){
 const a=moneyToCents(actual),p=moneyToCents(planned);
 const ratio=p>0?a/p*100:null;
 const width=ratio===null?0:Math.min(100,Math.max(0,ratio));
 const tone=kind==="expense"&&a>p?"over":kind;
 return '<div class="sb-kpi-gauge"><div class="sb-kpi-rail" aria-hidden="true"><i class="'+tone+'" style="width:'+width+'%"></i></div><span class="sb-kpi-percent">'+(ratio===null?"—":Math.round(ratio)+" %")+'</span></div>';
}
function overviewSavingPlan(slot){
 return savingCategoryGroups().find(g=>g.slot===slot)?.planned||0;
}
function renderOverviewIndicators(m){
 const a=overviewActualAllocation(m);
 document.getElementById("sbBalancePlan").textContent="Reste prévu : "+euro(m.plannedBalance);
 const labels=["Dépenses","Épargne","Reste"],tones=["expense","saving","rest"];
 const host=document.getElementById("sbActualAllocation");
 const amounts=[a.expense,a.saving,a.rest];
 // The proportional rail stays exact. Round the displayed shares by largest
 // remainders so the three whole percentages add to 100.
 const shares=a.valid?a.segments.map(v=>Math.floor(v.share)):[];
 if(a.valid){
  const ranked=a.segments.map((v,i)=>({i,fraction:v.share-shares[i]})).sort((x,y)=>y.fraction-x.fraction||x.i-y.i);
  const missing=100-shares.reduce((s,v)=>s+v,0);
  for(let i=0;i<missing;i++)shares[ranked[i].i]++;
 }
 const rail=a.valid?'<div class="sb-allocation-rail sb-segmented-track" aria-hidden="true">'+a.segments.map((v,i)=>'<i class="sb-segmented-piece '+tones[i]+'" style="width:'+v.share+'%"'+(v.cents===0?' hidden':'')+'></i>').join("")+'</div>':'<p class="sb-allocation-empty">'+(a.income<=0?"Aucun revenu positif reçu : répartition indisponible.":a.rest<0?"Les sorties dépassent les revenus reçus.":"Ajustements négatifs : répartition indisponible.")+'</p>';
 host.innerHTML=rail+'<div class="sb-allocation-legend">'+amounts.map((v,i)=>'<div class="sb-allocation-item"><span class="sb-allocation-name"><i class="'+tones[i]+'" aria-hidden="true"></i>'+labels[i]+'</span><strong class="sb-allocation-percent">'+(a.valid?shares[i]+' %':'—')+'</strong><span class="sb-allocation-amount">'+euro(v/100)+'</span></div>').join("")+'</div>';
 const shared=m.savingGroups?.find(g=>g.slot==="common");
 const sharedCumulative=m.savingCumulative?.common||0;
 const sharedNote=document.getElementById("sbSharedSavingNote");
 if(sharedNote){
  sharedNote.hidden=!shared&&!sharedCumulative;
  sharedNote.textContent="Épargne commune : "+euro(shared?.actual||0)+" · objectif "+euro(shared?.planned||0)+" · cumul enregistré "+euro(sharedCumulative);
 }
 const set=(id,actual,planned,kind,foot)=>{document.getElementById(id).innerHTML=overviewProgress(actual,planned,kind)+(foot?'<div class="sb-kpi-foot">'+escapeHtml(foot)+'</div>':"")};
 set("sbKpiIncome",m.income,m.plannedIncome,"income",m.plannedIncome<=0?"Aucun revenu prévu":m.income<=m.plannedIncome?euro(m.plannedIncome-m.income)+" à recevoir":euro(m.income-m.plannedIncome)+" au-dessus du prévu");
 set("sbKpiExpense",m.expense,m.plannedExpense,"expense",m.plannedExpense<=0?"Aucun budget prévu":m.expense<=m.plannedExpense?euro(m.plannedExpense-m.expense)+" restants":euro(m.expense-m.plannedExpense)+" dépassés");
 for(const slot of ["B","A"]){const plan=overviewSavingPlan(slot),actual=slot==="B"?m.savingsBMonth:m.savingsAMonth;
  document.getElementById("sbKpiSaving"+slot).innerHTML='<div class="kpi-sub">'+(plan>0?"Objectif "+euro(plan):"Aucun objectif prévu")+'</div>'+overviewProgress(actual,plan,"saving");
 }
}
function financialCategoryIconKey(c,type="expense"){
 const id=c?.id||"";
 return type==="income"||c?.saving?"wallet":/rent|housing/.test(id)?"house":/restaurant/.test(id)?"restaurant":/grocer|home-products/.test(id)?"basket":/internet|phone|subscription/.test(id)?"wifi":/health|pharm/.test(id)?"health":/fuel|car|transport/.test(id)?"fuel":"wallet";
}
function overviewIcon(c,type="expense"){
 const kind=financialCategoryIconKey(c,type);
 return '<span class="sb-overview-icon '+kind+'" aria-hidden="true">'+categorySvg(kind)+'</span>';
}
function overviewNavigate(tab,match){
 if(tab==="categories")globalThis.SmartBudgetCategoryDistribution?.clear();
 if(tab==="history"&&match)document.getElementById("historyResetFilters")?.click();
 const target=document.querySelector('.tab[data-tab="'+tab+'"]');
 if(!target)return;
 target.click();
 if(!match)return;
 let frames=0;
 const reveal=()=>{
  const view=document.getElementById(tab);
  if(!view?.classList.contains("active")&&frames++<60){requestAnimationFrame(reveal);return}
  const el=match();
  if(el){el.setAttribute("tabindex","-1");el.focus({preventScroll:true});el.scrollIntoView({block:"start",behavior:"auto"})}
 };
 requestAnimationFrame(reveal);
}
document.getElementById("overview").addEventListener("click",event=>{
 const button=event.target.closest("[data-sb-overview-tab],[data-sb-overview-group],[data-sb-overview-category],[data-sb-overview-recent]");
 if(!button)return;
 if(button.dataset.sbOverviewTab){overviewNavigate(button.dataset.sbOverviewTab);return}
 if(button.dataset.sbOverviewGroup){overviewNavigate("categories",()=>[...document.querySelectorAll('#categoryGrid [data-add-category]')].find(e=>e.dataset.addCategory===button.dataset.sbOverviewGroup)?.closest(".cat-section"));return}
 if(button.dataset.sbOverviewCategory){overviewNavigate("categories",()=>[...document.querySelectorAll('#categoryGrid [data-category-row]')].find(e=>e.dataset.categoryRow===button.dataset.sbOverviewCategory));return}
 if(button.dataset.sbOverviewRecent!==undefined){overviewNavigate("history",()=>[...document.querySelectorAll('#history [data-edit-transaction],#history [data-edit-recurring],#history [data-history-group]')].find(e=>[e.dataset.editTransaction,e.dataset.editRecurring,e.dataset.historyGroup].includes(button.dataset.sbOverviewRecent))?.closest(".history-row,.history-group"))}
});

// Fit the hero monetary values to their own available inline width. Never
// change the amount, and allow wrapping rather than clipping extreme values.
let overviewAmountFitObserver,overviewAmountFitFrame=0;
function fitOverviewAmounts(){
 const elements=[...document.querySelectorAll("#overview .balance-card .balance,#overview .balance-person strong,#overview .kpi-value")];
 if(!elements.length||!document.createRange)return;
 const root=document.documentElement;
 const minFont=parseFloat(getComputedStyle(root).fontSize)||16;
 for(const el of elements){
  if(!el.getClientRects().length||el.clientWidth<=0)continue;
  el.style.removeProperty("font-size");
  el.classList.add("sb-amount-nowrap");
  const size=parseFloat(getComputedStyle(el).fontSize);
  const range=document.createRange();range.selectNodeContents(el);
  const width=range.getBoundingClientRect().width,available=el.clientWidth-1;
  if(width>available&&size>0){
   const fitted=Math.min(size,size*available/width);
   if(fitted>=Math.min(size,minFont)){
    el.style.fontSize=Math.floor(fitted*100)/100+"px";
   }else{
    el.style.fontSize=Math.min(size,minFont)+"px";
    el.classList.remove("sb-amount-nowrap");
   }
  }
  if(el.classList.contains("sb-amount-nowrap")&&range.getBoundingClientRect().width>el.clientWidth+.1){
   el.classList.remove("sb-amount-nowrap");
  }
 }
 if(!overviewAmountFitObserver&&typeof ResizeObserver==="function"){
  const schedule=()=>{if(!overviewAmountFitFrame)overviewAmountFitFrame=requestAnimationFrame(()=>{overviewAmountFitFrame=0;fitOverviewAmounts()})};
  const widths=new WeakMap();
  overviewAmountFitObserver=new ResizeObserver(entries=>{
   let changed=false;
   for(const entry of entries){const width=entry.contentRect.width;if(widths.get(entry.target)!==width){widths.set(entry.target,width);changed=true}}
   if(changed)schedule();
  });
  document.querySelectorAll("#overview .balance-main,#overview .balance-person,#overview .kpi").forEach(el=>overviewAmountFitObserver.observe(el));
  window.addEventListener("resize",schedule,{passive:true});
  if(typeof MutationObserver==="function")new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:["data-appearance-font"]});
  document.fonts?.ready?.then(schedule);
 }
}
function renderSections(m){
 const sections=["Obligatoires","Abonnements","Vie courante"],icons=["house","wifi","basket"];
 document.getElementById("sectionCards").innerHTML=sections.map((s,i)=>{
  const cats=visibleExpenseCategories().filter(c=>c.section===s),planned=sum(cats.map(c=>c.budget)),actual=sum(EXPENSE_CATEGORIES.filter(c=>!c.saving&&c.section===s).map(c=>m.expMap[c.id]||0))+sum(Object.values(LEGACY_CATEGORY_DEFS).filter(c=>c.type==="expense"&&c.section===s).map(c=>m.expMap[c.id]||0)),pct=planned>0?actual/planned*100:null,over=actual>planned;
  return `<button type="button" class="card budget-card sb-overview-group" data-sb-overview-group="${s}"><div class="budget-card-head"><h3><span class="sb-overview-icon" aria-hidden="true">${categorySvg(icons[i])}</span>${s}</h3><span class="${over?'row-value exp':'row-sub'}">${pct===null?"—":Math.round(pct)+"%"}</span></div><div class="nums"><strong>${euro(actual)}</strong> / ${euro(planned)}</div><div class="progress ${over?'over':''}"><span style="width:${Math.min(100,Math.max(0,pct||0))}%"></span></div><div class="budget-foot">${over?`Dépassement de ${euro(actual-planned)}`:`Il reste ${euro(Math.max(planned-actual,0))}`}</div></button>`;
 }).join("");
}
function overviewWatchItems(m){
 const all=visibleExpenseCategories().map(c=>{const actual=m.expMap[c.id]||0,pct=c.budget>0?actual/c.budget*100:actual>0?999:0;return {...c,actual,pct}});
 const alerts=all.filter(c=>c.actual>0&&(c.pct>=75||c.budget===0)).sort((a,b)=>b.pct-a.pct);
 return (alerts.length?alerts:all.filter(c=>c.actual>0).sort((a,b)=>b.pct-a.pct)).slice(0,6);
}
function renderTop(m){
 const items=overviewWatchItems(m);
 document.getElementById("topCategories").innerHTML=items.length?items.map(c=>{
  const planned=c.budget>0,over=planned&&c.actual>c.budget,remaining=c.budget-c.actual,status=!planned?"Sans budget":over?"Dépassement":"restant",tone=over?"over":"";
  return `<button type="button" class="polish-alert-row sb-watch-button" data-sb-overview-category="${escapeHtml(c.id)}"><div class="polish-alert-title"><strong>${overviewIcon(c)}${escapeHtml(c.name)}</strong><span class="polish-alert-actual">${euro(c.actual)}</span></div><div class="polish-progress-track" aria-hidden="true"><i class="${over?"over":""}" style="width:${planned?Math.min(100,Math.max(0,c.pct)):0}%"></i></div><div class="polish-alert-meta"><span>${planned?"Prévu "+euro(c.budget):"Aucun budget prévu"}</span><span class="polish-alert-status ${tone}">${planned?(over?"+":"")+euro(Math.abs(remaining))+(over?" · ":" "):""}${status}</span></div></button>`;
 }).join(""):`<div class="empty">Aucun budget renseigné ce mois-ci.</div>`;
}
function sortedTransactions(m){return [...m.tx].sort((a,b)=>(b.date||"").localeCompare(a.date||"")||String(b.id).localeCompare(String(a.id)))}
function transactionPresentation(t){const c=catById(t.category,t.type),amount=Number(t.amount)||0,saving=t.type==="expense"&&!!c?.saving;let cls,icon,prefix;if(saving){cls="saving";icon="↗";prefix=amount>=0?"+":"−"}else if(t.type==="income"){cls=amount>=0?"inc":"exp";icon=amount>=0?"+":"−";prefix=amount>=0?"+":"−"}else{cls=amount>=0?"exp":"inc";icon=amount>=0?"−":"+";prefix=amount>=0?"−":"+"}return {c,amount,saving,cls,icon,prefix}}
function transactionTitle(t){const c=catById(t.category,t.type),label=String(t.label||"").trim();return label||c?.name||"Catégorie"}
const historyShortDate=new Intl.DateTimeFormat("fr-FR",{day:"2-digit",month:"short"});
const historyLongDate=new Intl.DateTimeFormat("fr-FR",{day:"2-digit",month:"long",year:"numeric"});
function formatHistoryDate(value,short=false){
 const date=new Date((value||transactionDateForSelectedMonth())+"T12:00:00");
 return Number.isNaN(date.getTime())?date.toLocaleDateString("fr-FR"):(short?historyShortDate:historyLongDate).format(date);
}
function transactionContext(t,short=false){const who=ownerLabel(transactionOwner(t)),date=formatHistoryDate(t.date,short),c=catById(t.category,t.type),categoryPrefix=String(t.label||"").trim()&&c?.name?`${escapeHtml(c.name)} · `:"";if(t.adjustment)return `${categoryPrefix}${escapeHtml(t.adjustmentLabel||"Ajustement manuel")} · ${date} · ${who}`;if(t.seed)return `${categoryPrefix}Import du tableur · ${who}`;if(t.recurringOccurrence||t.scope==="forward")return `${categoryPrefix}Récurrent · ${date} · ${who}`;return `${categoryPrefix}${date} · ${who}`}
function historyEntries(m){
 const groups=new Map(),entries=[];
 for(const t of sortedTransactions(m)){
  if(!t.bulkGroupId){
   entries.push({group:false,tx:t,date:t.date});
   continue;
  }
  const existing=groups.get(t.bulkGroupId);
  if(existing){
   existing.tx.push(t);
   continue;
  }
  const entry={group:true,id:t.bulkGroupId,label:t.bulkLabel||t.adjustmentLabel||"Mise à jour groupée",tx:[t],date:t.date};
  groups.set(t.bulkGroupId,entry);
  entries.push(entry);
 }
 return entries;
}
function groupPresentation(entry){const amount=sum(entry.tx.map(t=>Number(t.amount)||0)),type=entry.tx.every(t=>t.type==="income")?"income":entry.tx.every(t=>catById(t.category,t.type)?.saving)?"saving":"expense",cls=type==="income"?(amount>=0?"inc":"exp"):type==="saving"?"saving":(amount>=0?"exp":"inc"),prefix=type==="expense"?(amount>=0?"−":"+"):(amount>=0?"+":"−"),icon=type==="income"?"+":type==="saving"?"↗":"−";return {amount,type,cls,prefix,icon}}
function renderRecent(history){
 const entries=history.slice(0,6);
 document.getElementById("recentTransactions").innerHTML=entries.length?entries.map(entry=>{
  if(entry.group){const p=groupPresentation(entry);return `<button type="button" class="row sb-recent-button" data-sb-overview-recent="${escapeHtml(entry.id)}"><div class="row-main">${overviewIcon(null,p.type)}<div><div class="row-title">${escapeHtml(entry.label)}</div><div class="row-sub">${entry.tx.length} opérations · ${formatHistoryDate(entry.date,true)}</div></div></div><div class="row-value ${p.cls}">${p.prefix}${euro(Math.abs(p.amount))}</div></button>`}
  const t=entry.tx,p=transactionPresentation(t);
  return `<button type="button" class="row sb-recent-button" data-sb-overview-recent="${escapeHtml(t.sourceId||t.id)}"><div class="row-main">${overviewIcon(p.c,t.type)}<div><div class="row-title">${escapeHtml(transactionTitle(t))}</div><div class="row-sub">${transactionContext(t,true)}</div></div></div><div class="row-value ${p.cls}">${p.prefix}${euro(Math.abs(p.amount))}</div></button>`;
 }).join(""):`<div class="empty">Aucun mouvement pour ce mois.</div>`;
}
const expandedCategoryDetails=new Set();
function categoryDetailsKey(id,type){return `${type}:${id}`}
function categoryDetailsOpen(id,type){return expandedCategoryDetails.has(categoryDetailsKey(id,type))}
function toggleCategoryDetails(id,type){
 const key=categoryDetailsKey(id,type);
 if(expandedCategoryDetails.has(key))expandedCategoryDetails.delete(key);else expandedCategoryDetails.add(key);
 render();
}
function categoryDetailDate(t){
 const raw=String(t.date||transactionDateForSelectedMonth());
 const date=new Date(raw+"T12:00:00");
 return Number.isNaN(date.getTime())?"":date.toLocaleDateString("fr-FR",{day:"2-digit",month:"short"});
}
function categoryDetailOwner(t,type){
 const owner=transactionOwner(t),name=ownerLabel(owner);
 if(owner==="common")return "À deux";
 if(type==="income")return `Reçu par ${name}`;
 const category=catById(t.category,type);
 if(category?.saving)return `Épargné par ${name}`;
 return `Payé par ${name}`;
}
function categoryDetailLabel(t){
 const label=String(t.label||"").trim();
 if(label)return label;
 if(t.adjustment)return t.adjustmentLabel||"Ajustement";
 if(t.recurringOccurrence||t.scope==="forward")return "Opération récurrente";
 return "Opération";
}
function categoryDetailAmount(t,type){
 const amount=Number(t.amount)||0;
 if(amount<0)return `−${euro(Math.abs(amount))}`;
 return euro(amount);
}
const rc2CategoryIcons={restaurant:'<path d="M5 3v7m4-7v7M5 10h4m-2 0v11M17 3c-3 3-3 7 0 9v9"/>',fuel:'<path d="M4 21V4h10v17M6 7h6v5H6m8 1h3v5a2 2 0 0 0 4 0v-7l-4-4M2 21h14"/>',
house:'<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3z"/>',basket:'<path d="M3 10h18l-2 10H5zM7 10l5-7 5 7"/>',wifi:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r=".7"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m5 9v-3a6 6 0 0 0-4-5"/>',pencil:'<path d="m15 5 4 4M4 20l5-1L20 8a2.8 2.8 0 0 0-4-4L5 15z"/>',wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M16 11h5m-4 3h1"/>',health:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',check:'<path d="m5 12 4 4L19 6"/>',reset:'<path d="M3 11a9 9 0 1 1 2.5 7M3 4v7h7"/>',equal:'<path d="M5 9h14M5 15h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'};
function categorySvg(key){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+rc2CategoryIcons[key]+'</svg>'}
function categoryOperationIcon(c,type){const kind=financialCategoryIconKey(c,type);return '<span class="rc2-tx-icon '+kind+'">'+categorySvg(kind)+'</span>'}
function categoryDetailsMarkup(c,type,m){
 const all=(m?.tx||[]).filter(t=>t.type===type&&t.category===c.id);
 const transactions=all.filter(t=>!t.adjustment).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||String(b.id).localeCompare(String(a.id)));
 const adjustments=all.filter(t=>t.adjustment),adjustmentTotal=Math.round(sum(adjustments.map(t=>Number(t.amount)||0))*100)/100;

 const open=categoryDetailsOpen(c.id,type);
 let rows=transactions.map(t=>`<div class="cat-detail-row" data-rc2-operation="${escapeHtml(t.id)}">
   ${categoryOperationIcon(c,type)}<div class="cat-detail-main">
    <div class="cat-detail-label">${escapeHtml(categoryDetailLabel(t))}</div>
    <div class="cat-detail-meta">${escapeHtml(categoryDetailDate(t))} · ${escapeHtml(categoryDetailOwner(t,type))}</div>
   </div>
   <button class="cat-detail-amount rc2-tx-amount" type="button" data-inline-transaction="${escapeHtml(t.id)}" aria-label="Modifier le montant de ${escapeHtml(categoryDetailLabel(t))} : ${categoryDetailAmount(t,type)}" title="Modifier ce montant">${categoryDetailAmount(t,type)}</button>
  </div>`).join("");
 if(Math.abs(adjustmentTotal)>=.005){
  rows+=`<div class="cat-detail-row cat-detail-adjustment">
   ${categoryOperationIcon(c,type)}<div class="cat-detail-main">
    <div class="cat-detail-label">Ajustement du total</div>
    <div class="cat-detail-meta">Correction manuelle · non liée à un achat précis</div>
   </div>
   <strong class="cat-detail-amount">${adjustmentTotal<0?"−":""}${euro(Math.abs(adjustmentTotal))}</strong>
  </div>`;
 }
 const count=transactions.length+(Math.abs(adjustmentTotal)>=.005?1:0);
 const current=moneyToCents(sum(all.map(t=>Number(t.amount)||0))),planned=moneyToCents(c.budget),matched=planned>0&&current===planned,exceeded=planned>0&&current>planned;
 const hasQuickFill=all.some(t=>t.adjustment&&t.rc2QuickFill===true&&!t.recurringOccurrence&&t.scope!=="forward");
 const quickLabel=planned<=0?"Aucun budget prévu":matched?(hasQuickFill?"Réinitialiser le remplissage automatique":"Budget atteint · aucun remplissage automatique à annuler"):exceeded?"Aligner le réel sur le prévu : "+euro(planned/100):"Mettre le réel à "+euro(planned/100);
 return {count,open,html:`<div class="cat-details" data-category-details="${escapeHtml(c.id)}" ${open?"":"hidden"}><div class="rc2-detail-head"><span>${count} opération${count!==1?"s":""}</span><div class="rc2-detail-tools"><button type="button" class="rc2-quick ${matched?(hasQuickFill?"is-reset":"is-done"):planned>0?"is-fill":""}" data-fill-category="${escapeHtml(c.id)}" data-category-type="${type}" aria-label="${escapeHtml(quickLabel)}" title="${escapeHtml(quickLabel)}" ${planned<=0||(matched&&!hasQuickFill)?"disabled":""}>${categorySvg(matched?(hasQuickFill?"reset":"check"):exceeded?"equal":"check")}</button><button type="button" class="rc2-pencil" data-edit-planned="${escapeHtml(c.id)}" data-category-type="${type}" aria-label="Modifier ${escapeHtml(c.name)}" title="Modifier la catégorie">${categorySvg("pencil")}</button></div></div>${rows||'<p class="rc2-empty-operations">Aucune opération enregistrée.</p>'}</div>`};
}
function categoryRow(c,actual,type,m){
 const isSaving=type==="expense"&&!!c.saving,current=Number(actual)||0,planned=Number(c.budget)||0,hasPlanned=planned>.005,isEmpty=Math.abs(current)<.005,isMatched=hasPlanned&&Math.abs(current-planned)<.005;
 const stateClass=isMatched?"is-matched":isEmpty?"is-empty":"is-different";
 const details=categoryDetailsMarkup(c,type,m),open=!!details.open;
 const ratio=hasPlanned?Math.max(0,Math.min(100,current/planned*100)):0,pct=hasPlanned?Math.round(current/planned*100):null,over=type==="expense"&&!isSaving&&current>planned&&hasPlanned;
 const label=type==="income"?"Reçu":isSaving?"Épargné":"Dépensé",remaining=planned-current;
 const status=!hasPlanned?"Sans budget":remaining<0?"+"+euro(Math.abs(remaining))+(over?" · Dépassé":" · Au-dessus du prévu"):euro(remaining)+(type==="income"?" à recevoir":isSaving?" à épargner":" restant");
 return `<div class="cat-item rc2-category ${stateClass} ${open?"details-open":""}" data-category-row="${escapeHtml(c.id)}" data-rc2-type="${type}">
 <button class="rc2-cat-head" type="button" data-category-details-toggle="${escapeHtml(c.id)}" data-category-type="${type}" aria-expanded="${open}" aria-label="${open?"Masquer":"Afficher"} les détails et actions de ${escapeHtml(c.name)}">
 <span class="rc2-cat-row"><span class="cat-name">${escapeHtml(c.name)}</span><strong class="cat-amount">${euro(current)}</strong></span>
 <span class="rc2-cat-row rc2-cat-sub"><span>Prévu ${euro(planned)}</span><span class="${over?"is-over":""}">${hasPlanned?pct+" %":"Sans budget"}</span></span>
 </button>
 <div class="cat-progress-row"><div class="polish-progress-hit" data-progress-track tabindex="0" role="img" aria-label="${escapeHtml(c.name)} : ${label} ${euro(current)}, prévu ${euro(planned)}${hasPlanned?", "+pct+" %":", sans budget"}"><div class="polish-progress-track"><i class="${over?"over":""}" style="width:${ratio}%"></i></div></div>
   <div class="cat-progress-tooltip" hidden><strong>${escapeHtml(c.name)}</strong><dl><div class="sb-tip-main"><dt>${label}</dt><dd>${euro(current)}</dd></div></dl><div class="sb-tip-gauge ${over?"is-over":""}"><span style="width:${ratio}%"></span></div><dl><div><dt>Prévu</dt><dd>${euro(planned)}</dd></div><div><dt>${remaining<0?(type==="expense"&&!isSaving?"Dépassement":"Au-dessus du prévu"):type==="income"?"À recevoir":isSaving?"À épargner":"Reste"}</dt><dd>${hasPlanned?euro(Math.abs(remaining)):"Sans budget"}</dd></div></dl></div>

 </div>
 <button class="rc2-cat-bottom" type="button" data-category-details-toggle="${escapeHtml(c.id)}" data-category-type="${type}" aria-expanded="${open}" aria-label="${open?"Masquer":"Afficher"} les opérations de ${escapeHtml(c.name)}"><span class="rc2-cat-row rc2-cat-sub"><span class="rc2-owner">${categorySvg("users")}${escapeHtml(ownerLabel(c.owner))}</span><span class="rc2-cat-status ${over?"is-over":""}">${escapeHtml(status)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${open?"m6 15 6-6 6 6":"m6 9 6 6 6-6"}"/></svg></span></span></button>
 ${details.html}
 </div>`;
}
function archivedCategoryRow(c,actual,type){return `<div class="cat-item archived"><div class="cat-line"><div class="cat-name">${escapeHtml(c.name)} <span class="archive-badge">Archivée</span></div><div class="cat-amount">${euro(actual)}</div></div><div class="cat-meta"><span>Mouvements conservés pour expliquer le total</span><span>${ownerLabel(transactionOwner({category:c.id,type,date:`${monthKey(state.selectedMonth)}-01`}))}</span></div></div>`}
function archivedCategoriesFor(type,section,m){const base=type==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES,legacy=Object.values(LEGACY_CATEGORY_DEFS).filter(c=>c.type===type),list=[...base,...legacy],totals=type==="income"?m.incMap:m.expMap;return list.filter(c=>{if(type==="expense"){if(section==="__savings__"&&!c.saving)return false;if(section!=="__savings__"&&(c.saving||c.section!==section))return false}const hidden=c.legacy||!isCategoryVisible(c.id,state.selectedMonth,type);return hidden&&Math.abs(totals[c.id]||0)>.005}).map(c=>c.legacy?c:categoryView(c,type))}
function archivedBlock(cats,totals,type){return cats.length?`<div class="archived-wrap"><div class="archived-label">Archivées ce mois</div>${cats.map(c=>archivedCategoryRow(c,totals[c.id]||0,type)).join("")}</div>`:""}
function restorableCategoriesFor(type,section){
 const source=type==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES,key=monthKey(state.selectedMonth);
 return source.filter(c=>{
  if(key<categoryCreatedFrom(c.id,type)||isCategoryVisible(c.id,state.selectedMonth,type))return false;
  if(type==="income")return true;
  if(section==="__savings__")return !!c.saving;
  return !c.saving&&c.section===section;
 }).map(c=>categoryView(c,type));
}
function restorableBlock(cats,type){
 if(!cats.length)return "";
 return `<details class="restorable-categories"><summary>Catégories masquées <span>${cats.length}</span></summary><div class="restorable-list">${cats.map(c=>`<div class="restorable-row"><span>${escapeHtml(c.name)}</span><button type="button" data-restore-category="${escapeHtml(c.id)}" data-category-type="${type}">Réactiver</button></div>`).join("")}</div></details>`;
}
function categoryBulkButtons(type,section,label){
 return `<div class="cat-section-actions">

  <div class="cat-section-menu-wrap">
   <button class="cat-section-menu-trigger" type="button" data-section-menu-trigger aria-haspopup="menu" aria-expanded="false" aria-label="Plus d’actions pour ${escapeHtml(label)}" title="Plus d’actions">⋯</button>
   <div class="cat-section-menu" data-section-menu role="menu" hidden>
  <button class="cat-bulk fill" role="menuitem" type="button" data-bulk-action="fill-empty" data-category-type="${type}" data-section="${escapeHtml(section||"")}" title="Renseigner seulement les montants encore à 0 € avec leur prévu" aria-label="Remplir les montants vides dans ${escapeHtml(label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4 4L19 6.5"/></svg><span>Remplir les vides</span></button>
    <button class="danger" type="button" role="menuitem" data-bulk-clear data-category-type="${type}" data-section="${escapeHtml(section||"")}" data-label="${escapeHtml(label)}">Tout vider…</button>
   </div>
  </div>
 </div>`;
}
function renderCategories(m){
 const incomeCats=visibleIncomeCategories(),incomeActual=m.income,incomePlanned=sum(incomeCats.map(c=>c.budget));
 const incomeArchived=archivedCategoriesFor("income","",m),incomeCard=`<article class="card cat-section income-card"><div class="cat-section-head"><div class="cat-section-title">Revenus<div class="cat-section-total">${euro(incomeActual)} réel · ${euro(incomePlanned)} prévu</div></div>${categoryBulkButtons("income","","Revenus")}</div><div class="income-list">${incomeCats.map(c=>categoryRow(c,m.incMap[c.id]||0,"income",m)).join("")}</div>${archivedBlock(incomeArchived,m.incMap,"income")}${restorableBlock(restorableCategoriesFor("income",""),"income")}<button class="add-category" type="button" data-add-category="Revenus" data-category-type="income">＋ Ajouter un champ</button></article>`;
 const sections=["Obligatoires","Abonnements","Vie courante"];
 const expenseCards=sections.map(section=>{const cats=visibleExpenseCategories().filter(c=>c.section===section),archived=archivedCategoriesFor("expense",section,m),actual=sum(EXPENSE_CATEGORIES.filter(c=>!c.saving&&c.section===section).map(c=>m.expMap[c.id]||0))+sum(Object.values(LEGACY_CATEGORY_DEFS).filter(c=>c.type==="expense"&&c.section===section).map(c=>m.expMap[c.id]||0)),planned=sum(cats.map(c=>c.budget));return `<article class="card cat-section"><div class="cat-section-head"><div class="cat-section-title">${section}<div class="cat-section-total">${euro(actual)} réel · ${euro(planned)} prévu</div></div>${categoryBulkButtons("expense",section,section)}</div>${cats.map(c=>categoryRow(c,m.expMap[c.id]||0,"expense",m)).join("")}${archivedBlock(archived,m.expMap,"expense")}${restorableBlock(restorableCategoriesFor("expense",section),"expense")}<button class="add-category" type="button" data-add-category="${section}" data-category-type="expense">＋ Ajouter un champ</button></article>`}).join("");
 const savingCats=visibleSavingCategories(),savingArchived=archivedCategoriesFor("expense","__savings__",m),savingActual=m.saving,savingPlanned=sum(savingCats.map(c=>c.budget));
 const savingCard=`<article class="card cat-section saving-card"><div class="cat-section-head"><div class="cat-section-title">Épargne<div class="cat-section-total">${euro(savingActual)} réel · ${euro(savingPlanned)} prévu</div></div>${categoryBulkButtons("expense","__savings__","Épargne")}</div><div class="income-list">${savingCats.map(c=>categoryRow(c,m.expMap[c.id]||0,"expense",m)).join("")}</div>${archivedBlock(savingArchived,m.expMap,"expense")}${restorableBlock(restorableCategoriesFor("expense","__savings__"),"expense")}<button class="add-category saving-add" type="button" data-add-saving="1">＋ Ajouter une épargne</button></article>`;
 document.getElementById("categoryGrid").innerHTML=`<section class="category-group"><div class="category-cards income-cards">${incomeCard}</div></section><section class="category-group"><div class="category-group-head"><h2>Dépenses</h2></div><div class="category-cards">${expenseCards}</div></section><section class="category-group saving-group"><div class="category-cards income-cards">${savingCard}</div></section>`;
 window.SmartBudgetPolish?.filterCategoryCards();
}
function personName(owner){return owner==="B"?(state.household?.personB||"Personne 1"):owner==="A"?(state.household?.personA||"Personne 2"):"À deux"}
function ownerLabel(o){return o==="common"?(householdIsSolo()?personName("B"):"À deux"):personName(o)}
function syncHouseholdUi(){
 const household=normalizeHousehold(state.household);state.household=household;
 document.documentElement.classList.toggle("household-solo",household.mode==="solo");
 document.querySelectorAll("[data-person-label]").forEach(el=>{const owner=el.dataset.personLabel;el.textContent=personName(owner)});
 document.querySelectorAll("[data-person-avatar]").forEach(el=>{const name=personName(el.dataset.personAvatar);el.textContent=(name.trim()[0]||"?").toUpperCase()});
 const title=document.getElementById("householdTitle");if(title)title.textContent=household.name||"Budget foyer";
}
function renderHistory(m,original=historyEntries(m)){const entries=typeof filterHistoryEntries==='function'?filterHistoryEntries(original,m):original;document.getElementById("historyList").innerHTML=entries.length?entries.map((entry,index)=>{const heading=window.SmartBudgetPolish?.historyHeading(entries,index)||"";if(entry.group){const p=groupPresentation(entry),date=formatHistoryDate(entry.date);return heading+`<div class="history-group" data-history-group="${entry.id}"><div class="history-row"><div class="history-icon ${p.type}">${p.icon}</div><div><div class="history-title">${escapeHtml(entry.label)}</div><div class="history-date">${entry.tx.length} opérations · ${date} <button class="history-toggle" type="button" data-toggle-group="${entry.id}">Voir le détail</button></div></div><div class="history-amount row-value ${p.cls}">${p.prefix}${euro(Math.abs(p.amount))}</div><div class="history-actions"><button class="history-delete" title="${entry.filteredGroup?'Effacer les filtres avant suppression':'Supprimer ce groupe'}" ${entry.filteredGroup?'disabled':'data-delete-group="'+escapeHtml(entry.id)+'"'} aria-label="Supprimer ce groupe">×</button></div></div><div class="history-group-details">${entry.tx.map(t=>{const tp=transactionPresentation(t);return `<div class="history-detail-row"><span>${escapeHtml(transactionTitle(t))}</span><strong>${tp.prefix}${euro(Math.abs(tp.amount))}</strong></div>`}).join("")}</div></div>`}const t=entry.tx,p=transactionPresentation(t),recurring=!!t.recurringOccurrence||t.scope==="forward",actions=recurring?`<div class="history-actions"><button class="history-edit" type="button" title="Modifier la récurrence" aria-label="Modifier la récurrence" data-edit-recurring="${t.sourceId||t.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button class="history-delete" title="Supprimer la récurrence" aria-label="Supprimer la récurrence" data-delete-recurring="${t.sourceId||t.id}">×</button></div>`:`<div class="history-actions"><button class="history-edit" type="button" title="Modifier l’opération" aria-label="Modifier l’opération" data-edit-transaction="${t.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button><button class="history-delete" title="Supprimer" aria-label="Supprimer l’opération" data-delete="${t.id}">×</button></div>`;return heading+`<div class="history-row"><div class="history-icon ${p.saving?'saving':t.type}">${window.SmartBudgetPolish?.historyIcon(t)||p.icon}</div><div><div class="history-title">${escapeHtml(transactionTitle(t))}</div><div class="history-date">${window.SmartBudgetPolish?.historyContext(t)||transactionContext(t,false)}</div></div><div class="history-amount row-value ${p.cls}">${p.prefix}${euro(Math.abs(p.amount))}</div>${actions}</div>`}).join(""):`<div class="empty">Aucune opération pour ce mois ou ces filtres.</div>`}


const customSelects=new Map();
function closeCustomSelects(except=null){
  customSelects.forEach((ui)=>{if(ui.root!==except){ui.root.classList.remove("open");ui.trigger.setAttribute("aria-expanded","false")}})
}
function buildCustomSelect(select){
  const root=document.querySelector(`.custom-select[data-select="${select.id}"]`);if(!root)return null;
  const trigger=root.querySelector(".custom-select-trigger"),valueEl=root.querySelector(".custom-select-value"),menu=root.querySelector(".custom-select-menu"),scroller=menu.querySelector(".custom-select-scroll");
  const check=`<span class="custom-select-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4L18 8"/></svg></span>`;
  function options(){return [...scroller.querySelectorAll(".custom-select-option")]}
  function close(returnFocus=false){root.classList.remove("open");trigger.setAttribute("aria-expanded","false");if(returnFocus)trigger.focus()}
  function focusOption(index){
    const list=options();if(!list.length)return;
    const next=Math.max(0,Math.min(index,list.length-1));
    list.forEach((o,i)=>o.classList.toggle("focused",i===next));
    list[next].focus();list[next].scrollIntoView({block:"nearest"})
  }
  function open(prefer="selected"){
    closeCustomSelects(root);root.classList.add("open");trigger.setAttribute("aria-expanded","true");
    const list=options();if(!list.length)return;
    let index=prefer==="last"?list.length-1:0;
    if(prefer==="selected"){const selectedIndex=list.findIndex(o=>o.dataset.value===select.value);index=selectedIndex>=0?selectedIndex:0}
    requestAnimationFrame(()=>focusOption(index))
  }
  function choose(option){
    if(!option)return;select.value=option.dataset.value;select.dispatchEvent(new Event("change",{bubbles:true}));close(true)
  }
  function rebuild(){
    const parts=[];
    [...select.children].forEach(node=>{
      if(node.tagName==="OPTGROUP"){
        parts.push(`<div class="custom-select-group">${escapeHtml(node.label)}</div>`);
        [...node.children].forEach(opt=>{if(opt.disabled&&opt.value==="")return;const create=opt.value==="__create__"?" create-option":"";parts.push(`<button type="button" class="custom-select-option${create}" role="option" data-value="${escapeHtml(opt.value)}">${check}<span style="flex:1">${escapeHtml(opt.textContent)}</span></button>`)});
      }else if(node.tagName==="OPTION"){
        if(node.disabled&&node.value==="")return;const create=node.value==="__create__"?" create-option":"";
        parts.push(`<button type="button" class="custom-select-option${create}" role="option" data-value="${escapeHtml(node.value)}">${check}<span style="flex:1">${escapeHtml(node.textContent)}</span></button>`)
      }
    });
    scroller.innerHTML=parts.join("");sync()
  }
  function sync(){
    const selected=select.options[select.selectedIndex];
    valueEl.textContent=selected?selected.textContent:"Choisir";
    options().forEach(o=>{const active=o.dataset.value===select.value;o.classList.toggle("selected",active);o.classList.remove("focused");o.setAttribute("aria-selected",active?"true":"false")})
  }
  trigger.addEventListener("click",e=>{e.stopPropagation();root.classList.contains("open")?close():open("selected")});
  menu.addEventListener("click",e=>{const option=e.target.closest(".custom-select-option");if(option)choose(option)});
  trigger.addEventListener("keydown",e=>{
    if(e.key==="ArrowDown"){e.preventDefault();open("selected")}
    else if(e.key==="ArrowUp"){e.preventDefault();open("last")}
    else if(e.key==="Enter"||e.key===" "){e.preventDefault();root.classList.contains("open")?close():open("selected")}
    else if(e.key==="Escape"){e.preventDefault();close()}
  });
  menu.addEventListener("keydown",e=>{
    const list=options(),current=list.indexOf(document.activeElement);if(current<0)return;
    if(e.key==="ArrowDown"){e.preventDefault();focusOption((current+1)%list.length)}
    else if(e.key==="ArrowUp"){e.preventDefault();focusOption((current-1+list.length)%list.length)}
    else if(e.key==="Home"){e.preventDefault();focusOption(0)}
    else if(e.key==="End"){e.preventDefault();focusOption(list.length-1)}
    else if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(list[current])}
    else if(e.key==="Escape"){e.preventDefault();close(true)}
    else if(e.key==="Tab"){close(false)}
  });
  select.addEventListener("change",sync);
  const api={root,trigger,menu,rebuild,sync,close,open};customSelects.set(select,api);rebuild();return api;
}
function rebuildCustomSelect(select){customSelects.get(select)?.rebuild()}
function syncCustomSelect(select){customSelects.get(select)?.sync()}
document.addEventListener("click",()=>closeCustomSelects());

const monthSelect=document.getElementById("monthSelect"),prevMonthBtn=document.getElementById("prevMonth"),nextMonthBtn=document.getElementById("nextMonth");ensureMonthAvailable(state.selectedMonth);MONTHS.forEach(x=>{const o=document.createElement("option");o.value=x;o.textContent=x;monthSelect.appendChild(o)});monthSelect.value=state.selectedMonth;buildCustomSelect(monthSelect);
function updateMonthNav(){const i=MONTHS.indexOf(state.selectedMonth);prevMonthBtn.disabled=i<=0;nextMonthBtn.disabled=false}
function moveMonth(step){let i=MONTHS.indexOf(state.selectedMonth),next=i+step;if(next<0)return;if(next>=MONTHS.length){const label=appendNextMonth(),o=document.createElement("option");o.value=label;o.textContent=label;monthSelect.appendChild(o);rebuildCustomSelect(monthSelect)}state.selectedMonth=MONTHS[next];monthSelect.value=state.selectedMonth;syncCustomSelect(monthSelect);saveState();updateMonthNav();render()}
monthSelect.addEventListener("change",e=>{state.selectedMonth=e.target.value;saveState();updateMonthNav();render()});
prevMonthBtn.addEventListener("click",()=>moveMonth(-1));nextMonthBtn.addEventListener("click",()=>moveMonth(1));
updateMonthNav();
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{if(window.SmartBudgetMotion?.changeView){window.SmartBudgetMotion.changeView(btn);return;}document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));document.querySelectorAll(".view").forEach(x=>x.classList.remove("active"));btn.classList.add("active");document.getElementById(btn.dataset.tab).classList.add("active")}));
