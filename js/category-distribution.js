/* Smart Budget — répartition des budgets prévus (lecture seule).
 * Aucune écriture de données : les filtres restent locaux à l'interface.
 */
(function exposeCategoryDistribution(root){
 "use strict";
 const ui={scope:"expense",level:"family",sort:"amount",selected:null,hovered:null,showChanges:false,items:[],month:"",household:null,usage:null,actualTotal:0,plotTotal:0};
 const sectionOrder=["Obligatoires","Abonnements","Vie courante","Autres"];
 const familyColors={"Obligatoires":"var(--bd-series-1)","Abonnements":"var(--bd-series-2)","Vie courante":"var(--bd-series-3)","Autres":"var(--bd-series-4)"};
 const incomeColors=Array.from({length:7},(_,i)=>"var(--bd-series-"+(i+1)+")");
 const categoryColors=incomeColors;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const cents=value=>{const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.round(n*100)):0};
 const money=value=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(value/100);
 const pct=(n,total)=>total>0?n/total*100:0;
 const percent=(n,total)=>{const p=pct(n,total);return p>0&&p<1?"< 1 %":new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(p)+" %"};
 const monthName=key=>new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(key+"-01T12:00:00Z"));
 const hash=s=>[...String(s)].reduce((v,c)=>(v*31+c.codePointAt(0))>>>0,7);
 const normalize=(items,type)=>{const seen=new Set();return (items||[]).filter(c=>{
  if(!c||typeof c.id!=="string"||!c.id||seen.has(c.id)||type==="expense"&&c.saving)return false;
  seen.add(c.id);return true;
 }).map((c,index)=>({id:c.id,name:String(c.name||"Catégorie"),type,section:type==="income"?"Revenus":sectionOrder.includes(c.section)?c.section:"Autres",
  amount:cents(c.budget),order:index}))};
 function groupItems(entries){
  const grouped=new Map();
  for(const c of entries){
   const g=grouped.get(c.section)||{key:"family:"+c.section,name:c.section,color:familyColors[c.section]||familyColors.Autres,
    amount:0,ids:[],order:sectionOrder.indexOf(c.section),type:"expense"};
   g.amount+=c.amount;g.ids.push(c.id);grouped.set(c.section,g);
  }
  return [...grouped.values()].filter(g=>g.amount>0);
 }
 function categoryItems(entries,type){
  return entries.filter(c=>c.amount>0).map(c=>({key:type+":"+c.id,name:c.name,amount:c.amount,
   color:type==="income"?incomeColors[hash(c.id)%incomeColors.length]:categoryColors[hash(c.id)%categoryColors.length],
   ids:[c.id],order:c.order,type}));
 }
 function arrange(items,sort){
  return [...items].sort(sort==="order"?(a,b)=>a.order-b.order:(a,b)=>b.amount-a.amount||a.order-b.order);
 }
 function limitSegments(items,type){
  if(items.length<=7)return items;
  const visible=items.slice(0,6),rest=items.slice(6);
  const sum=rest.reduce((n,c)=>n+c.amount,0);
  return [...visible,{key:"other:"+type,name:"Autres catégories",amount:sum,ids:rest.flatMap(c=>c.ids),
   color:"var(--bd-series-4)",order:999,type}];
 }
 function changesFor(current,previous){
  if(!previous)return [];
  const old=new Map(previous.map(c=>[c.id,c]));
  const now=new Map(current.map(c=>[c.id,c]));
  const changed=[];
  for(const id of new Set([...old.keys(),...now.keys()])){
   const before=old.get(id)?.amount||0,after=now.get(id)?.amount||0;
   if(before!==after)changed.push({id,name:now.get(id)?.name||old.get(id)?.name||"Catégorie",before,after,delta:after-before});
  }
  return changed.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.name.localeCompare(b.name,"fr"));
 }
 function buildModel({expenses=[],incomes=[],savings=[],previousExpenses=null,previousIncomes=null,previousSavings=null,scope="expense",level="family",sort="amount"}={}){
  const expense=normalize(expenses,"expense"),income=normalize(incomes,"income");
  const saving=normalize(savings,"saving");
  const base=scope==="income"?income:scope==="saving"?saving:expense;
  const prev=scope==="income"?(previousIncomes?normalize(previousIncomes,"income"):null):scope==="saving"?(previousSavings?normalize(previousSavings,"saving"):null):(previousExpenses?normalize(previousExpenses,"expense"):null);
  const total=base.reduce((n,c)=>n+c.amount,0);
  const byCategory=categoryItems(base,scope);
  const all=scope!=="expense"?byCategory:level==="family"?groupItems(expense):byCategory;
  const items=limitSegments(arrange(all,sort),scope);
  const changes=changesFor(base,prev);
  const previousTotal=prev?.reduce((n,c)=>n+c.amount,0)??null;
  const sum=entries=>entries.reduce((n,c)=>n+c.amount,0);
  const allocation={income:sum(income),expense:sum(expense),saving:sum(saving)};
  allocation.remaining=allocation.income-allocation.expense-allocation.saving;
  const zeros=base.filter(c=>c.amount===0);
  const unbudgeted=zeros.length?{key:"zero:"+scope,name:"Sans budget prévu",amount:0,ids:zeros.map(c=>c.id),color:"var(--bd-series-4)",type:scope}:null;
  return {items,total,allocation,unbudgeted,count:base.filter(c=>c.amount>0).length,changes,previousTotal,
   delta:previousTotal===null?null:total-previousTotal,scope,level,sort};
 }
 function modelFromApp(){
  if(typeof visibleExpenseCategories!=="function"||typeof visibleIncomeCategories!=="function"||
   typeof previousMonthKey!=="function"||typeof monthKey!=="function"||typeof state==="undefined")return null;
  const month=monthKey(state.selectedMonth),previous=previousMonthKey(month);
  const [year,monthNumber]=previous.split("-").map(Number);
  const previousLabel=labelFromYM(year,monthNumber);
  const baseline=typeof state.createdMonth==="string"?state.createdMonth:"";
  return {month,model:buildModel({expenses:visibleExpenseCategories(),incomes:visibleIncomeCategories(),
   savings:typeof visibleSavingCategories==="function"?visibleSavingCategories():[],
   previousSavings:previous>=baseline&&typeof visibleSavingCategories==="function"?visibleSavingCategories(previousLabel):null,
   previousExpenses:previous>=baseline?visibleExpenseCategories(previousLabel):null,
   previousIncomes:previous>=baseline?visibleIncomeCategories(previousLabel):null,
   scope:ui.scope,level:ui.level,sort:ui.sort})};
 }
 function selection(){return ui.items.find(item=>item.key===ui.selected)||null}
 function usageFor(item){
  const data=ui.usage;
  const totals=ui.scope==="income"?data?.incMap:data?.expMap;
  const used=(item.ids||[]).reduce((sum,id)=>sum+Math.round(Number(totals?.[id]||0)*100),0);
  const planned=Number(item.amount)||0;
  const remaining=planned-used;
  return {used,planned,remaining,
   label:ui.scope==="income"?"Reçu":ui.scope==="saving"?"Épargné":"Utilisé",
   remainingLabel:remaining<-.005?(ui.scope==="expense"?"Dépassement":"Au-dessus du prévu"):
    ui.scope==="income"?"À recevoir":ui.scope==="saving"?"À épargner":"Reste"};
 }
 function breakdownMarkup(item){
  const b=usageFor(item),rest=b.planned<=.005?"Sans budget":money(Math.abs(b.remaining));
  return '<dl class="bd-finance-breakdown">'+
   '<div><dt>'+b.label+'</dt><dd>'+esc(money(b.used))+'</dd></div>'+
   '<div><dt>Budget prévu</dt><dd>'+esc(money(b.planned))+'</dd></div>'+
   '<div><dt>'+b.remainingLabel+'</dt><dd>'+esc(rest)+'</dd></div></dl>';
 }
 function filter(){
  const selected=selection();
  return selected&&!selected.remaining?{type:ui.scope,ids:[...selected.ids],label:selected.name}:null;
 }
 function itemMarkup(item,total,plotTotal=null){
  const info=usageFor(item);
  const remainingText=info.planned<=.005?"Sans budget":money(Math.abs(info.remaining));
  const title=item.name+" · "+info.label+" : "+money(info.used)+" · Budget prévu : "+money(info.planned)+" · "+info.remainingLabel+" : "+remainingText+" · "+(plotTotal===null?percent(item.amount,total)+" du prévu":percent(Math.max(0,info.used),plotTotal)+" de la barre");
  const selected=ui.selected===item.key?" is-active":"";
  return '<button type="button" class="bd-segment sb-segmented-piece'+selected+'" data-bd-key="'+esc(item.key)+'"'+
   ' aria-label="'+esc(title)+'" aria-pressed="'+String(ui.selected===item.key)+'"'+
   ' style="--bd-segment-color:'+item.color+';--bd-used:'+Math.max(0,Math.min(100,info.planned>0?info.used/info.planned*100:0))+'%;flex-grow:'+item.amount+'"></button>';
 }
 // Mobile presentation, same data; 0 = 12 o'clock, increasing counter-clockwise.
 function ringPoint(f){const a=f*2*Math.PI;return [(100-76*Math.sin(a)).toFixed(4),(100-76*Math.cos(a)).toFixed(4)]}
 function ringArc(start,end){
  const first=ringPoint(start),last=ringPoint(end),span=end-start;
  if(span<=0)return "";
  if(span>=.999999)return "M"+first.join(" ")+" A76 76 0 0 0 "+ringPoint(start+.5).join(" ")+" A76 76 0 0 0 "+last.join(" ");
  return "M"+first.join(" ")+" A76 76 0 "+(span>.5?1:0)+" 0 "+last.join(" ");
 }
 function mobileRing({segments,used,planned,remaining,over=0,saving=false,label=""}){
  const total=segments.reduce((n,s)=>n+s.value,0),count=segments.filter(s=>s.value>0).length;let cursor=0,marks="",seen=new Set();
  for(const s of segments){if(s.value<=0||total<=0)continue;const start=cursor;cursor=Math.min(1,cursor+s.value/total);const item=s.item,b=item.remaining?null:usageFor(item);
   const title=item.remaining?item.name+" : "+money(item.amount):item.name+" · "+b.label+" "+money(b.used)+" · prévu "+money(b.planned);
   const trim=count>1?Math.min((cursor-start)*.2,1.5/(2*Math.PI*76)):0;
   marks+='<g class="bd-ring-segment'+(s.remainder?' bd-ring-remainder':'')+(ui.selected===item.key?' is-active':'')+'" data-bd-key="'+esc(item.key)+'" data-ring-start="'+start+'" data-ring-end="'+cursor+'" role="button" tabindex="'+(seen.has(item.key)?-1:0)+'" aria-label="'+esc(title)+'" aria-pressed="'+(ui.selected===item.key)+'"><path d="'+ringArc(start+trim,cursor-trim)+'" stroke="'+(s.remainder?'var(--bd-ring-rail)':item.color)+'" /></g>';seen.add(item.key);
  }
  const center=planned>0?percent(used,planned):"—",caption=saving?"Épargné":ui.scope==="income"?"Reçu":"Utilisé";
  const note=over>0?(ui.scope==="expense"?"Hors budget":"Au-dessus du prévu"):ui.scope==="income"?"À recevoir":"Budget restant";
  return '<div class="bd-mobile-ring'+(saving?' bd-mobile-ring-saving':'')+'"><div class="bd-ring-face"><svg class="bd-ring-chart" viewBox="0 0 200 200" role="group" aria-label="'+esc((label||caption)+' : '+money(used)+' sur '+money(planned))+'"><circle class="bd-ring-rail" cx="100" cy="100" r="76" />'+marks+'</svg><div class="bd-ring-center" aria-hidden="true"><strong>'+esc(center)+'</strong><span>'+caption+'</span></div></div>'+
   (saving?'':'<div class="bd-ring-result"><span>'+esc(planned<=0&&used>0?"Sans budget prévu":note)+'</span><strong>'+esc(money(over||remaining))+'</strong></div>')+'</div>';
 }
 function actualTrack(model){
  const items=[...model.items];
  const known=new Set(items.flatMap(item=>item.ids));
  // Family segments can already contain zero-budget categories: never count them twice.
  const zeros=(model.unbudgeted?.ids||[]).filter(id=>!known.has(id));
  if(zeros.length){const item={...model.unbudgeted,key:"actual-zero:"+ui.scope,ids:zeros};items.push(item);ui.items.push(item);zeros.forEach(id=>known.add(id))}
  const map=ui.scope==="income"?ui.usage?.incMap:ui.usage?.expMap;
  const extra=Object.keys(map||{}).filter(id=>!known.has(id)&&Number(map[id])!==0&&(ui.scope==="income"||!catById(id,"expense")?.saving));
  if(extra.length){const item={key:"historical:"+ui.scope,name:"Autres opérations",amount:0,ids:extra,color:"var(--bd-series-4)",type:ui.scope};items.push(item);ui.items.push(item)}
  const positive=items.map(item=>({item,used:usageFor(item).used})).filter(x=>x.used>0);
  const net=items.reduce((n,item)=>n+usageFor(item).used,0),gross=positive.reduce((n,x)=>n+x.used,0),remaining=Math.max(0,model.total-net),over=Math.max(0,net-model.total);
  const total=gross+remaining;
  const restItem={key:"remaining:"+ui.scope,name:ui.scope==="income"?"À recevoir":"Budget restant",amount:remaining,ids:[],type:ui.scope,color:"transparent",remaining:true};
  if(remaining>0)ui.items.push(restItem);
  const track=total>0?'<div class="bd-track-wrap"><div class="bd-track bd-track-actual sb-segmented-track" role="group" aria-label="Réel puis reste du budget">'+
   positive.map(({item,used})=>itemMarkup(item,model.total,total).replace(/flex-grow:[^"]+/, "flex-grow:"+used).replace(/--bd-used:[^;]+/,"--bd-used:100%")).join("")+
   (remaining>0?'<button type="button" class="bd-segment bd-remainder sb-segmented-piece" data-bd-key="'+restItem.key+'" aria-label="'+esc(restItem.name+" : "+money(remaining))+'" style="flex-grow:'+remaining+'"></button>':"")+
   '</div><div class="bd-tooltip" role="tooltip" hidden></div></div>':'<div class="bd-empty">Aucun montant renseigné.</div><div class="bd-tooltip" role="tooltip" hidden></div>';
  const ring=mobileRing({segments:[...positive.map(({item,used})=>({item,value:used})),...(remaining>0?[{item:restItem,value:remaining,remainder:true}]:[])],used:net,planned:model.total,remaining,over});
  return {track:track+ring,net,remaining,over,plotTotal:total,adjustment:net-gross};
 }
 function savingsTrack(){
  const groups=savingCategoryGroups().map((g,index)=>({key:g.slot==="common"?"saving-shared":"saving-person:"+g.slot,name:g.slot==="common"?"Épargne commune":ownerLabel(g.slot),ids:g.ids,amount:cents(g.planned),color:"var(--bd-series-1)",type:"saving",order:index}));
  ui.items=groups;
  return '<div class="bd-saving-grid" data-count="'+groups.length+'">'+groups.map(item=>{
   const b=usageFor(item),ratio=b.planned>0?Math.max(0,Math.min(100,b.used/b.planned*100)):b.used>0?100:0;
   return '<div class="bd-saving-person"><div class="bd-saving-heading"><strong>'+esc(item.name)+'</strong><span>'+esc(b.planned>0?percent(b.used,b.planned):"—")+'</span></div>'+
   '<div class="bd-saving-money"><strong>'+esc(money(b.used))+'</strong><span> / '+esc(money(b.planned))+'</span></div>'+
   '<div class="bd-track-wrap"><div class="bd-track bd-saving-track sb-segmented-track" role="group" aria-label="'+esc(item.name)+'">'+
   (ratio>0?'<button type="button" class="bd-segment sb-segmented-piece" data-bd-key="'+esc(item.key)+'" aria-label="'+esc(item.name+" · Épargné "+money(b.used)+" sur "+money(b.planned))+'" aria-pressed="'+(ui.selected===item.key)+'" style="--bd-segment-color:'+item.color+';--bd-used:100%;flex-grow:'+ratio+'" '+(!item.ids.length?"disabled":"")+'></button>':"")+
   (ratio<100?'<button type="button" class="bd-segment bd-saving-remainder sb-segmented-piece" data-bd-key="'+esc(item.key)+'" aria-label="'+esc(item.name+" · "+(b.planned>0?money(Math.max(0,b.remaining))+" à épargner":"Aucun objectif prévu"))+'" aria-pressed="'+(ui.selected===item.key)+'" style="flex-grow:'+(100-ratio)+'" '+(ratio>0?'tabindex="-1" ':'')+(!item.ids.length?"disabled":"")+'></button>':"")+'</div></div>'+
   mobileRing({segments:[{item,value:Math.max(0,b.used)},{item,value:Math.max(0,b.remaining),remainder:true}],used:b.used,planned:b.planned,remaining:Math.max(0,b.remaining),over:Math.max(0,-b.remaining),saving:true,label:item.name})+
   '<span class="bd-saving-foot">'+esc(b.planned<=0?"Aucun objectif prévu":b.remaining<0?money(-b.remaining)+" au-dessus du prévu":money(b.remaining)+" à épargner")+'</span></div>';
  }).join("")+'<div class="bd-tooltip" role="tooltip" hidden></div></div>';
 }
 function shareOfPlot(item){const used=usageFor(item).used;return ui.plotTotal>0&&used>=0?percent(used,ui.plotTotal):"—"}
 const familyIcons={"Obligatoires":'<path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/>',"Abonnements":'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m4 5h4"/>',"Vie courante":'<path d="M4 10h16l-2 10H6L4 10zm4 0 4-6 4 6"/>',"Autres":'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'};
 function legendMark(item){
  const icon=item.key.startsWith("family:")?familyIcons[item.name]:null;
  return icon?'<span class="bd-family-icon" aria-hidden="true" style="color:'+item.color+'"><svg viewBox="0 0 24 24">'+icon+'</svg></span>':'<span class="bd-color" aria-hidden="true" style="background:'+item.color+'"></span>';
 }
 function legendMarkup(item,total){
  const selected=ui.selected===item.key?" is-active":"";
  return '<button type="button" class="bd-legend-row'+selected+'" data-bd-key="'+esc(item.key)+'"'+
   ' aria-label="Afficher '+esc(item.name)+' dans les catégories" aria-pressed="'+String(ui.selected===item.key)+'">'+
   legendMark(item)+'<span class="bd-legend-name">'+esc(item.name)+'</span>'+
   '<strong class="bd-legend-amount">'+esc(money(ui.scope==="saving"?item.amount:usageFor(item).used))+'</strong><span class="bd-legend-percent" title="Part de la barre, restant inclus">'+esc(ui.scope==="saving"?percent(item.amount,total):shareOfPlot(item))+'</span>'+
   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>';
 }
 function summaryMarkup(item,model){
  if(!item)return "";
  const single=item.ids.length===1,kind=ui.scope==="income"?"revenu":ui.scope==="saving"?"épargne":"dépense";
  return '<div class="bd-selection" role="status"><div class="bd-selection-heading"><strong>'+esc(item.name)+'</strong>'+
   '<button type="button" class="bd-clear" data-bd-action="clear" aria-label="Retirer le filtre">Effacer le filtre ×</button></div>'+
   '<p>'+(ui.scope==="saving"?esc(money(usageFor(item).used))+" · "+(item.amount>0?esc(percent(usageFor(item).used,item.amount))+" de l’objectif":"aucun objectif prévu"):esc(money(usageFor(item).used))+' · '+esc(shareOfPlot(item))+" de la répartition (réel + restant)")+
   (single?"":" · "+item.ids.length+" catégories")+'</p>'+breakdownMarkup(item)+
   (single?'<div class="bd-selection-actions"><button type="button" class="bd-action bd-action-secondary" data-bd-action="edit">Modifier le budget</button></div>':"")+
   '<span class="sr-only">Filtre appliqué à la liste des catégories de '+kind+'.</span></div>';
 }
 function changesMarkup(model,month){
  if(!model.changes.length)return "";
  const sign=model.delta>0?"+":model.delta<0?"−":"";
  const delta=Math.abs(model.delta);
  const deltaLabel=model.delta===0?"Total inchangé":sign+money(delta);
  const visible=ui.showChanges;
  return '<div class="bd-changes"><button type="button" class="bd-changes-trigger" data-bd-action="changes" aria-expanded="'+visible+'">'+
   '<span><strong>'+model.changes.length+' enveloppe'+(model.changes.length>1?"s":"")+' modifiée'+(model.changes.length>1?"s":"")+'</strong>'+
   '<small>Par rapport à '+esc(monthName(previousMonthKey(month)))+'</small></span><span class="bd-changes-delta">'+esc(deltaLabel)+
   '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>'+
   (visible?'<div class="bd-changes-list">'+model.changes.map(c=>'<div class="bd-change">'+
    '<span>'+esc(c.name)+'</span><span>'+esc(money(c.before))+' → <strong>'+esc(money(c.after))+'</strong></span>'+
    '</div>').join("")+'</div>':"")+'</div>';
 }
 function renderBudgetCard(){
  if(typeof document==="undefined")return;
  const host=document.getElementById("categoryDistribution");if(!host)return;
  const resolved=modelFromApp();if(!resolved)return;
  const {month,model}=resolved;
  const household=typeof activeHouseholdId==="undefined"?null:activeHouseholdId;
  if(ui.household!==household){ui.selected=null;ui.hovered=null;ui.showChanges=false;ui.household=household}
  ui.items=model.unbudgeted?[...model.items,model.unbudgeted]:model.items;ui.month=month;
  ui.usage=typeof metrics==="function"?metrics():null;
  const income=ui.scope==="income",saving=ui.scope==="saving",a=model.allocation;
  const actual=saving?null:actualTrack(model);
  ui.actualTotal=actual?.net??0;ui.plotTotal=actual?.plotTotal??0;host.dataset.distributionScope=ui.scope;host.dataset.plotTotal=String(ui.plotTotal);
  const savings=saving?savingsTrack():null;
  if(ui.selected&&!selection())ui.selected=null;
  const active=selection();
  const focus=host.contains?.(document.activeElement)?document.activeElement?.dataset:null;
  const focusClass=document.activeElement?.className;
  host.innerHTML='<div class="bd-heading"><h2>Répartition des budgets</h2></div>'+
   '<div class="bd-allocation" aria-label="Bilan des budgets prévus"><div><span>Revenus prévus</span><strong>'+esc(money(a.income))+'</strong></div>'+
   '<div><span>Dépenses prévues</span><strong>'+esc(money(a.expense))+'</strong></div>'+
   '<div><span>Épargne prévue</span><strong>'+esc(money(a.saving))+'</strong></div>'+
   '<div class="'+(a.remaining<0?"is-over":"")+'"><span>'+(a.remaining<0?"Suraffecté":"Non affecté")+'</span><strong>'+esc(money(Math.abs(a.remaining)))+'</strong></div></div>'+
   '<div class="bd-toolbar" role="group" aria-label="Afficher les budgets de dépenses, revenus ou épargne">'+
   '<button type="button" data-bd-scope="expense" aria-pressed="'+(!income&&!saving)+'" class="'+(!income&&!saving?"is-active":"")+'">Dépenses</button>'+
   '<button type="button" data-bd-scope="income" aria-pressed="'+income+'" class="'+(income?"is-active":"")+'">Revenus</button>'+
   '<button type="button" data-bd-scope="saving" aria-pressed="'+saving+'" class="'+(saving?"is-active":"")+'">Épargne</button></div>'+
   (actual?'<div class="bd-total bd-real-total"><div><strong>'+esc(money(actual.net))+'</strong><span>Réel · prévu '+esc(money(model.total))+'</span></div><div class="bd-total-rest"><strong>'+esc(money(actual.over||actual.remaining))+'</strong><span>'+(actual.over?(income?"Au-dessus du prévu":"Hors budget"):income?"À recevoir":"Restant")+'</span></div></div>':'<div class="bd-total"><div><strong>'+esc(money(model.total))+'</strong><span>Budget prévu · Épargne</span></div></div>')+
   (saving?savings:actual?actual.track+(actual.adjustment<0?'<p class="bd-adjustment">Ajustements négatifs : '+esc(money(actual.adjustment))+' · les segments représentent les montants positifs, le reste tient compte du net.</p>':""):model.total>0?'<div class="bd-track-wrap"><div class="bd-track" role="group" aria-label="Répartition interactive des budgets">'+
    model.items.map(item=>itemMarkup(item,model.total)).join("")+'</div><div class="bd-tooltip" role="tooltip" hidden></div></div>':
    '<div class="bd-empty"><strong>Aucun budget prévu.</strong>'+
    '<button type="button" class="bd-action" data-bd-action="view">Voir les catégories</button></div>')+
   '<div class="bd-subtoolbar">'+
   (!income&&!saving?'<div class="bd-level" role="group" aria-label="Niveau de détail">'+
   '<button type="button" data-bd-level="family" aria-pressed="'+(ui.level==="family")+'" class="'+(ui.level==="family"?"is-active":"")+'">Par famille</button>'+
   '<button type="button" data-bd-level="category" aria-pressed="'+(ui.level==="category")+'" class="'+(ui.level==="category"?"is-active":"")+'">Par catégorie</button></div>':income?'<span class="bd-scope-detail">Par catégorie</span>':'<span class="bd-scope-detail">Par personne</span>')+
   '<div class="bd-sort"><span>Trier</span><div class="bd-sort-picker">'+
   '<button type="button" class="bd-sort-trigger" data-bd-sort-trigger aria-haspopup="listbox" aria-expanded="false">'+
   '<span>'+(ui.sort==="amount"?"Par montant":"Ordre des catégories")+'</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>'+
   '<div class="bd-sort-menu" data-bd-sort-menu role="listbox" aria-label="Trier les budgets" hidden>'+
   '<button type="button" role="option" data-bd-sort-option="amount" aria-selected="'+(ui.sort==="amount")+'">Par montant</button>'+
   '<button type="button" role="option" data-bd-sort-option="order" aria-selected="'+(ui.sort==="order")+'">Ordre des catégories</button>'+
   '</div></div></div></div>'+
   (!saving&&ui.items.some(item=>!item.remaining)?'<div class="bd-legend" aria-label="'+"Part de la barre (réel et restant)"+'">'+ui.items.filter(item=>!item.remaining&&item!==model.unbudgeted).map(item=>legendMarkup(item,model.total)).join("")+'</div>':"")+
   (!saving&&model.unbudgeted?'<button type="button" class="bd-zero-filter" data-bd-key="'+esc(model.unbudgeted.key)+'" aria-pressed="'+String(ui.selected===model.unbudgeted.key)+'">Sans budget prévu · '+model.unbudgeted.ids.length+'</button>':"")+
   summaryMarkup(active,model)+changesMarkup(model,month);
  if(focus&&host.querySelectorAll){
   const fields=["bdScope","bdLevel","bdKey","bdAction","bdSortTrigger"];
   const key=fields.find(k=>focus[k]!==undefined);
   if(key){const controls=[...host.querySelectorAll("button,.bd-ring-segment")].filter(b=>b.getClientRects().length);const next=controls.find(b=>b.dataset[key]===focus[key]&&b.getAttribute("class")===String(focusClass?.baseVal??focusClass))||controls.find(b=>b.dataset[key]===focus[key]);next?.focus({preventScroll:true})}
  }
 }
 function updateGrid(){if(typeof renderCategories==="function"&&typeof metrics==="function")renderCategories(metrics())}
 function chooseBudgetSegment(key){
  if(!ui.items.some(item=>item.key===key&&!item.remaining&&item.ids.length))return;
  ui.selected=ui.selected===key?null:key;ui.hovered=null;renderBudgetCard();updateGrid();
 }
 function tooltipFor(key){
  if(typeof document==="undefined")return;
  const host=document.getElementById("categoryDistribution");
  if(!host)return;
  host.querySelectorAll("[data-bd-key]").forEach(node=>{
   node.classList.toggle("is-previewed",node.dataset.bdKey===key);
   node.classList.toggle("is-dimmed",!!key&&node.dataset.bdKey!==key);
  });
  const tip=host.querySelector(".bd-tooltip"),segMatch=[...host.querySelectorAll(".bd-segment,.bd-ring-segment")].find(el=>el.dataset.bdKey===key&&el.getClientRects().length),track=segMatch?.closest(".bd-track,.bd-ring-chart")||host.querySelector(".bd-track");
  if(!tip||!track)return;
  const item=ui.items.find(v=>v.key===key);
  if(!item){tip.hidden=true;return}
  if(item.remaining){tip.innerHTML="<strong>"+esc(item.name)+"</strong><dl><div class=\"sb-tip-main\"><dt>Restant</dt><dd>"+esc(money(item.amount))+"</dd></div><div><dt>Part de la barre</dt><dd>"+esc(percent(item.amount,ui.plotTotal))+"</dd></div></dl>";tip.hidden=false;return}
  const total=ui.plotTotal;
  const b=usageFor(item),ratio=b.planned>0?Math.max(0,Math.min(100,b.used/b.planned*100)):0;
  tip.innerHTML='<strong>'+esc(item.name)+'</strong><dl><div class="sb-tip-main"><dt>'+b.label+'</dt><dd>'+esc(money(b.used))+'</dd></div></dl>'+
   (b.planned>0?'<div class="sb-tip-gauge'+(ui.scope==="expense"&&b.remaining<0?' is-over':'')+'" aria-hidden="true"><span style="width:'+ratio+'%"></span></div>':'')+
   '<dl><div><dt>Budget prévu</dt><dd>'+esc(money(b.planned))+'</dd></div><div><dt>'+b.remainingLabel+'</dt><dd>'+esc(b.planned>0?money(Math.abs(b.remaining)):"Sans budget")+'</dd></div></dl>';
  const seg=[...track.querySelectorAll("[data-bd-key]")].find(el=>el.dataset.bdKey===key);
  const wrap=host.querySelector(".bd-track-wrap");
  if(seg&&wrap){
   const rect=seg.getBoundingClientRect(),container=wrap.getBoundingClientRect();
   tip.style.left=Math.max(80,Math.min(container.width-80,rect.left-container.left+rect.width/2))+"px";
  }
  tip.hidden=false;
 }
 function scrollToCategories(){
  const target=document.getElementById("categoryGrid");
  if(!target)return;
  const selected=selection(),id=selected?.ids.length===1?selected.ids[0]:null;
  const row=id?[...target.querySelectorAll("[data-category-row]")].find(el=>el.dataset.categoryRow===id):null;
  const el=row||target.querySelector(".category-group")||target;
  el.setAttribute("tabindex","-1");el.focus({preventScroll:true});
  el.scrollIntoView({behavior:root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?"auto":"smooth",block:"start"});
 }
 function closeSort(host,focus=false){
  const menu=host.querySelector("[data-bd-sort-menu]"),trigger=host.querySelector("[data-bd-sort-trigger]");
  if(!menu||!trigger)return;
  menu.hidden=true;trigger.setAttribute("aria-expanded","false");
  if(focus)trigger.focus();
 }
 function openSort(host){
  const menu=host.querySelector("[data-bd-sort-menu]"),trigger=host.querySelector("[data-bd-sort-trigger]");
  if(!menu||!trigger)return;
  menu.hidden=false;trigger.setAttribute("aria-expanded","true");
  (menu.querySelector('[aria-selected="true"]')||menu.querySelector("button"))?.focus();
 }
 function attach(){
  if(typeof document==="undefined")return;
  const host=document.getElementById("categoryDistribution");
  if(!host||host.dataset.bound==="1")return;
  host.dataset.bound="1";
  host.addEventListener("click",event=>{
   const b=event.target.closest("button,.bd-ring-segment[data-bd-key]");if(!b||!host.contains(b))return;
   if(b.dataset.bdSortTrigger!==undefined){
    const menu=host.querySelector("[data-bd-sort-menu]");
    if(menu?.hidden)openSort(host);else closeSort(host,true);
    return;
   }
   if(b.dataset.bdSortOption!==undefined){
    ui.sort=b.dataset.bdSortOption==="order"?"order":"amount";
    renderBudgetCard();updateGrid();
    host.querySelector("[data-bd-sort-trigger]")?.focus();
    return;
   }
   if(b.dataset.bdScope){if(!["expense","income","saving"].includes(b.dataset.bdScope))return;ui.scope=b.dataset.bdScope;ui.selected=null;ui.showChanges=false;renderBudgetCard();updateGrid();return}
   if(b.dataset.bdLevel){ui.level=b.dataset.bdLevel;ui.selected=null;renderBudgetCard();updateGrid();return}
   if(b.dataset.bdKey){chooseBudgetSegment(b.dataset.bdKey);return}
   const action=b.dataset.bdAction;
   if(action==="clear"){ui.selected=null;renderBudgetCard();updateGrid()}
   else if(action==="changes"){ui.showChanges=!ui.showChanges;renderBudgetCard()}
   else if(action==="view"){scrollToCategories()}
   else if(action==="edit"){
    const selected=selection(),id=selected?.ids.length===1?selected.ids[0]:null;
    if(id&&typeof openCategoryEditor==="function")openCategoryEditor(id,null,"planned",ui.scope==="saving"?"expense":ui.scope);
   }
  });
  document.addEventListener?.("pointerdown",event=>{
   if(!host.contains(event.target)||!event.target.closest(".bd-sort-picker"))closeSort(host);
  });
  host.addEventListener("pointerover",event=>{
   if(event.pointerType==="touch")return;
   const node=event.target.closest("[data-bd-key]");
   if(node&&host.contains(node)&&ui.hovered!==node.dataset.bdKey){ui.hovered=node.dataset.bdKey;tooltipFor(ui.hovered)}
  });
  host.addEventListener("pointerout",event=>{
   if(event.pointerType==="touch")return;
   const from=event.target.closest("[data-bd-key]");
   const to=event.relatedTarget?.closest?.("[data-bd-key]");
   if(from&&!to){ui.hovered=null;tooltipFor(null)}
  });
  host.addEventListener("focusin",event=>{
   const key=event.target.closest("[data-bd-key]")?.dataset.bdKey;
   if(key){ui.hovered=key;tooltipFor(key)}
  });
  host.addEventListener("focusout",event=>{
   if(event.relatedTarget?.closest?.("[data-bd-key]"))return;
   ui.hovered=null;tooltipFor(null);
  });
  host.addEventListener("keydown",event=>{
   const ring=event.target.closest?.(".bd-ring-segment[data-bd-key]");
   if(ring&&["Enter"," "].includes(event.key)){event.preventDefault();chooseBudgetSegment(ring.dataset.bdKey);return}
   const menu=host.querySelector("[data-bd-sort-menu]");
   const inSort=event.target.closest(".bd-sort-picker");
   if(inSort&&event.key==="Escape"&&menu&&!menu.hidden){event.preventDefault();closeSort(host,true);return}
   if(inSort&&(event.key==="ArrowDown"||event.key==="ArrowUp")){
    event.preventDefault();
    if(menu?.hidden){openSort(host);return}
    const options=[...menu.querySelectorAll("button")],index=options.indexOf(document.activeElement);
    if(!options.length)return;
    const next=index<0?(event.key==="ArrowDown"?0:options.length-1):
     (index+(event.key==="ArrowDown"?1:options.length-1))%options.length;
    options[next]?.focus();
    return;
   }
   if(event.key==="Escape"&&ui.hovered){ui.hovered=null;tooltipFor(null)}
  });
 }
 root.SmartBudgetCategoryDistribution=Object.freeze({
  buildModel,
  render(){attach();renderBudgetCard()},
  filter,
  // Purely visual: gives the shared follow-tooltip controller the current
  // segment's formatted details, without selecting or modifying any budget.
  preview(key){tooltipFor(key||null)},
  clear(){ui.selected=null;renderBudgetCard();updateGrid()}
 });
 attach();
})(globalThis);
