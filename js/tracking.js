// V2.3 — suivi annuel, comparaisons et graphique
let trackingYear=Number(monthKey(state.selectedMonth).slice(0,4));
let trackingSelectedKey=monthKey(state.selectedMonth);
function labelsForYear(year){return Array.from({length:12},(_,i)=>labelFromYM(year,i+1))}
function currentMonthKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`}
function monthStatus(m){
 const now=currentMonthKey();
 if(m.key>now)return"future";
 if(m.key===now)return"current";
 return"past"
}
function hasActualActivity(m){return monthStatus(m)!=="future"&&m.tx.length>0}
function annualMetrics(year){
 const months=labelsForYear(year).map(label=>metricsForMonth(label));
 const active=months.filter(hasActualActivity);
 const actualTotal=prop=>sum(active.map(m=>Number(m[prop])||0));
 const plannedTotal=prop=>sum(months.map(m=>Number(m[prop])||0));
 return {
  year,months,active,
  income:actualTotal("income"),expense:actualTotal("expense"),saving:actualTotal("saving"),balance:actualTotal("balance"),
  plannedIncome:plannedTotal("plannedIncome"),plannedExpense:plannedTotal("plannedExpense"),plannedSaving:plannedTotal("plannedSaving"),plannedBalance:plannedTotal("plannedBalance"),
  incomeB:actualTotal("incomeB"),incomeA:actualTotal("incomeA"),expenseB:actualTotal("expenseB"),expenseA:actualTotal("expenseA"),
  savingB:actualTotal("savingBShare"),savingA:actualTotal("savingAShare"),restB:actualTotal("restB"),restA:actualTotal("restA")
 }
}
function formatSignedEuro(v){return `${v>0.005?"+":""}${euro(v)}`}
function trendClass(v,positiveIsGood=true){if(Math.abs(v)<.005)return"neutral";const good=positiveIsGood?v>0:v<0;return good?"positive":"negative"}
function monthShort(label){return label.split(" ")[0].slice(0,4).replace("é","e").replace("û","u")}
function renderTrackingChart(months){
 const host=document.getElementById("trackingChart");if(!host)return;
 const actualMonths=months.filter(hasActualActivity),values=[...months.map(m=>m.plannedBalance),...actualMonths.map(m=>m.balance)],max=Math.max(1,...values.map(v=>Math.abs(Number(v)||0)));
 const W=900,H=270,pad={l:54,r:18,t:18,b:42},innerW=W-pad.l-pad.r,innerH=H-pad.t-pad.b,zeroY=pad.t+innerH/2,scale=(innerH/2-12)/max;
 const x=i=>pad.l+(innerW*(i/(months.length-1||1))),y=v=>zeroY-(Number(v)||0)*scale;
 // Horizontal-tangent cubic interpolation: every point is exact; no overshoot.
 const curve=points=>points.reduce((d,p,i)=>{if(!i)return "M "+p.join(" ");const prev=points[i-1],mid=(prev[0]+p[0])/2;return d+" C "+mid+" "+prev[1]+" "+mid+" "+p[1]+" "+p.join(" ")},"");
 const planned=curve(months.map((m,i)=>[x(i),y(m.plannedBalance)]));
 const realPoints=months.map((m,i)=>hasActualActivity(m)?{m,i}:null).filter(Boolean);
 const runs=[];for(const point of realPoints){const last=runs.at(-1);if(last&&last.at(-1).i===point.i-1)last.push(point);else runs.push([point])}
 const real=runs.filter(run=>run.length>1).map(run=>curve(run.map(({m,i})=>[x(i),y(m.balance)]))).join(" ");
 const grid=[-1,-.5,0,.5,1].map(f=>{const yy=zeroY-f*(innerH/2-12),val=f*max;return `<line class="${f===0?"chart-zero-line":"chart-grid-line"}" x1="${pad.l}" x2="${W-pad.r}" y1="${yy}" y2="${yy}"/><text class="chart-axis-label" x="${pad.l-8}" y="${yy+3}" text-anchor="end">${Math.round(val)} €</text>`}).join("");
 const labels=months.map((m,i)=>`<text class="chart-month-label" x="${x(i)}" y="${H-12}" text-anchor="middle">${monthShort(m.label)}</text>`).join("");
 const realPts=realPoints.map(({m,i})=>`<circle class="chart-real-point" data-month-index="${i}" cx="${x(i)}" cy="${y(m.balance)}" r="4"><title>${m.label} · Réel ${euro(m.balance)}</title></circle>`).join("");
 const plannedPts=months.map((m,i)=>`<circle class="chart-planned-point" data-month-index="${i}" cx="${x(i)}" cy="${y(m.plannedBalance)}" r="3"><title>${m.label} · Prévu ${euro(m.plannedBalance)}</title></circle>`).join("");
 host.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution du reste mensuel réel et prévu"><g>${grid}</g><path class="chart-planned-line" d="${planned}"/>${real?`<path class="chart-real-line" d="${real}"/>`:""}${plannedPts}${realPts}${labels}</svg>`;
 window.SmartBudgetMotion?.chartHover(host,months);
 host.onclick=event=>{const dot=event.target.closest("[data-month-index]");if(dot)selectTrackingMonth(months[Number(dot.dataset.monthIndex)]?.key,months)};
 host.onkeydown=event=>{const dot=event.target.closest("[data-month-index]");if(dot&&["Enter"," "].includes(event.key)){event.preventDefault();selectTrackingMonth(months[Number(dot.dataset.monthIndex)]?.key,months)}};
}
// This selection is local to the annual view; it never changes the household's selected month.
function selectTrackingMonth(key,months=annualMetrics(trackingYear).months){
 const m=months.find(item=>item.key===key);if(!m)return;
 trackingSelectedKey=key;
 const select=document.getElementById("trackingMonthChoice"),detail=document.getElementById("trackingMonthDetail");
 select.value=key;
 const actual=hasActualActivity(m),future=monthStatus(m)==="future";
 const values=[["Revenus",m.plannedIncome,m.income],["Dépenses",m.plannedExpense,m.expense],["Épargne",m.plannedSaving,m.saving],["Reste",m.plannedBalance,m.balance]];
 detail.innerHTML='<h3>'+escapeHtml(m.label)+'</h3><p class="tracking-detail-status">'+(future?"Prévisions uniquement":actual?"Réalisé et prévu":"Aucune opération enregistrée · prévisions disponibles")+'</p><div class="tracking-detail-grid"><span>Indicateur</span><span>Prévu</span><span>Réel</span><span>Écart</span>'+values.map(([label,planned,real])=>'<strong>'+label+'</strong><span>'+euro(planned)+'</span><span>'+(actual?euro(real):"—")+'</span><span>'+(actual?formatSignedEuro(real-planned):"—")+'</span>').join("")+'</div>';
 document.querySelectorAll("#trackingChart [data-month-index]").forEach(dot=>{
  const selected=months[Number(dot.dataset.monthIndex)]?.key===key;
  dot.classList.toggle("is-selected-month",selected);
 });
 document.querySelectorAll("#trackingMonths [data-tracking-month]").forEach(row=>row.classList.toggle("current-selected",row.dataset.trackingMonth===key));
 renderTrackingCalendar(m);
 globalThis.SmartBudgetFinancialGoals?.refreshScope();
}
function trackingSchedule(m,today){
 // Expand only the existing occurrences returned by the financial model (honors overrides, exclusions and termination).
 // No persistence, synthetic transaction, or additional summation into the monthly ledger.
 const entries=m.tx.filter(t=>t.recurringOccurrence===true).map(t=>{
  const c=catById(t.category,t.type),kind=t.type==="income"?"income":c?.saving?"saving":"expense";
  return {date:String(t.date),id:String(t.id),kind,name:transactionTitle(t),owner:ownerLabel(transactionOwner(t)),amount:Number(t.amount)||0,status:t.date>today?"À venir":t.date===today?"Aujourd’hui":"Échéance passée"};
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 return {entries,totals:Object.fromEntries(["income","expense","saving"].map(kind=>[kind,sum(entries.filter(e=>e.kind===kind).map(e=>e.amount))]))};
}
function renderTrackingCalendar(m){
 const host=document.getElementById("trackingCalendar");if(!host)return;
 const now=new Date(),today=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
 const schedule=trackingSchedule(m,today),labels={income:"Revenus prévus",expense:"Prélèvements prévus",saving:"Épargne prévue"};
 document.getElementById("trackingCalendarMonth").textContent=m.label;
 document.getElementById("trackingCalendarTotals").innerHTML=Object.entries(schedule.totals).map(([kind,amount])=>'<div><span>'+labels[kind]+'</span><strong>'+euro(amount)+'</strong></div>').join("");
 let previous="";
 document.getElementById("trackingCalendarDays").innerHTML=schedule.entries.length?schedule.entries.map(e=>{
  const date=new Date(e.date+"T12:00:00"),heading=e.date!==previous?'<h4>'+escapeHtml(date.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}))+'</h4>':"";
  previous=e.date;
  return heading+'<div class="tracking-calendar-entry" data-calendar-occurrence="'+escapeHtml(e.id)+'"><div><strong>'+escapeHtml(e.name)+'</strong><span>'+escapeHtml(e.owner)+' · '+escapeHtml(e.status)+'</span></div><div><span>'+labels[e.kind]+'</span><strong>'+euro(e.amount)+'</strong></div></div>';
 }).join(""):'<p class="empty">Aucune échéance récurrente ce mois-ci.</p>';
 const goals=visibleSavingCategories(m.label).filter(c=>c.budget>0);
 const future=m.key>today.slice(0,7);
 document.getElementById("trackingSavingGoals").innerHTML=goals.length?goals.map(c=>{
  const amount=future?0:sum(m.tx.filter(t=>t.type==="expense"&&t.category===c.id&&t.date<=today).map(t=>Number(t.amount)||0)),target=Number(c.budget)||0;
  const pct=Math.max(0,Math.min(100,Math.round(amount/target*100)));
  return '<div class="tracking-saving-goal"><div><strong>'+escapeHtml(c.name)+'</strong><span>Objectif '+euro(target)+'</span></div><progress max="100" value="'+pct+'" aria-label="'+escapeHtml(c.name)+'"></progress><p>'+(future?"Mois à venir":euro(amount)+" comptabilisés à date · reste "+euro(Math.max(0,target-amount)))+'</p></div>';
 }).join(""):'<p class="empty">Aucun objectif d’épargne prévu pour ce mois.</p>';
}
function renderTracking(){
 const yearEl=document.getElementById("trackingYear");if(!yearEl)return;
 const a=annualMetrics(trackingYear),activeCount=a.active.length;
 yearEl.textContent=String(trackingYear);
 document.getElementById("yearIncome").textContent=euro(a.income);
 document.getElementById("yearExpense").textContent=euro(a.expense);
 document.getElementById("yearSaving").textContent=euro(a.saving);
 document.getElementById("yearBalance").textContent=euro(a.balance);
 document.getElementById("yearIncomeDelta").textContent=`Prévu année ${euro(a.plannedIncome)}`;
 document.getElementById("yearExpenseDelta").textContent=`Prévu année ${euro(a.plannedExpense)}`;
 document.getElementById("yearSavingDelta").textContent=`Prévu année ${euro(a.plannedSaving)}`;
 document.getElementById("yearBalanceAverage").textContent=activeCount?`Moyenne ${euro(a.balance/activeCount)} / mois renseigné`:"Aucun mois renseigné";
 document.getElementById("yearRestB").textContent=euro(a.restB);
 document.getElementById("yearRestA").textContent=euro(a.restA);
 document.getElementById("yearPersonBDetail").textContent=`${euro(a.incomeB)} de revenus · ${euro(a.expenseB)} dépensés · ${euro(a.savingB)} épargnés`;
 document.getElementById("yearPersonADetail").textContent=`${euro(a.incomeA)} de revenus · ${euro(a.expenseA)} dépensés · ${euro(a.savingA)} épargnés`;
 const selectedKey=a.months.some(m=>m.key===trackingSelectedKey)?trackingSelectedKey:a.months.find(m=>m.key===monthKey(state.selectedMonth))?.key||a.months[0].key;
 let actualCumulative=0,forecastCumulative=0;
 document.getElementById("trackingMonths").innerHTML=a.months.map((m,i)=>{
   const status=monthStatus(m),future=status==="future",hasActual=hasActualActivity(m);
   if(hasActual)actualCumulative+=m.balance;
   forecastCumulative+=future?m.plannedBalance:(hasActual?m.balance:0);
   const prevActual=[...a.months.slice(0,i)].reverse().find(hasActualActivity);
   const delta=hasActual&&prevActual?m.balance-prevActual.balance:null,trend=delta==null?"neutral":trendClass(delta,true);
   const shownIncome=future?m.plannedIncome:m.income,shownExpense=future?m.plannedExpense:m.expense,shownSaving=future?m.plannedSaving:m.saving,shownBalance=future?m.plannedBalance:m.balance,shownCumulative=future?forecastCumulative:actualCumulative;
   const badge=future?'<span class="month-status future">À venir · prévu</span>':status==="current"?'<span class="month-status current">En cours</span>':hasActual?'<span class="month-status done">Réalisé</span>':'<span class="month-status empty">Non renseigné</span>';
   const trendText=future?"Prévision":delta==null?"—":Math.abs(delta)<.005?"0 €":formatSignedEuro(delta);
   return `<div data-tracking-month="${m.key}" class="tracking-month-row ${future?"future":""} ${!hasActual&&!future?"empty":""} ${m.key===selectedKey?"current-selected":""}">
     <span class="month-name"><span>${m.label}</span>${badge}</span>
     <span class="money ${future?"planned-value":""}">${euro(shownIncome)}</span>
     <span class="money ${future?"planned-value":""}">${euro(shownExpense)}</span>
     <span class="money ${future?"planned-value":""}">${euro(shownSaving)}</span>
     <span class="money ${future?"planned-value":""}">${euro(shownBalance)}</span>
     <span class="money ${future?"planned-value":""}">${euro(shownCumulative)}</span>
     <span class="trend ${future?"forecast":trend}">${trendText}</span>
     <div class="month-main" style="display:none"><span>${future?"Reste prévu":"Reste du mois"}</span><strong>${euro(shownBalance)}</strong></div>
     <div class="month-sub"><span>Revenus ${euro(shownIncome)}</span><span>Dépenses ${euro(shownExpense)}</span><span>Épargne ${euro(shownSaving)}</span><span>Cumul ${euro(shownCumulative)}</span></div>
   </div>`
 }).join("");
 renderTrackingChart(a.months);
 const choice=document.getElementById("trackingMonthChoice");
 choice.replaceChildren(...a.months.map(m=>{const option=document.createElement("option");option.value=m.key;option.textContent=m.label;return option}));
 choice.onchange=()=>selectTrackingMonth(choice.value,a.months);
 selectTrackingMonth(selectedKey,a.months);
}
document.getElementById("prevYear")?.addEventListener("click",()=>{trackingYear--;renderTracking()});
document.getElementById("nextYear")?.addEventListener("click",()=>{trackingYear++;renderTracking()});
