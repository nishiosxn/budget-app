/* Smart Budget V3.0: all presentation, no cloud writes. */
(()=>{
"use strict";
const noMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ids=["balanceValue","balanceRestB","balanceRestA","incomeTotal","expenseTotal","saveB","saveA","accountBalanceB","accountBalanceA","yearIncome","yearExpense","yearSaving","yearBalance","yearRestB","yearRestA"];
const format=new Intl.NumberFormat("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2});
const values=new WeakMap(),frames=new Map(),seenCards=new Set(),pendingCards=new Map(),runningCards=new Map();
const motionPreference=window.matchMedia("(prefers-reduced-motion: reduce)");
const entranceEase="cubic-bezier(.16,1,.3,1)";
let revealObserver=null,activeView=null,refreshFrame=0;
const reduced=()=>motionPreference.matches;
let boot=null,loading=false,ready=false,percent=0,tabTimer=0;
let goal=0,frameId=0,lastFrame=0,finishing=false,finishFrom=0,finishAt=0,hideTimer=0;
const steps={start:[23,"Préparation"],session:[49,"Session vérifiée"],household:[79,"Foyer identifié"],data:[96,"Données chargées"],ready:[100,"Budget prêt"]};
function makeBoot(){
 if(boot)return boot;
 boot=document.getElementById("sbBootScreen")||document.createElement("div");
 boot.id="sbBootScreen";boot.classList.add("sb-boot");boot.setAttribute("role","status");boot.setAttribute("aria-live","polite");
 boot.innerHTML='<div class="sb-skeletons" aria-hidden="true"><i class="sb-wide"></i><div class="sb-sk-grid"><i class="sb-feature"></i><div class="sb-sk-four"><i></i><i></i><i></i><i></i></div></div><div class="sb-sk-three"><i></i><i></i><i></i></div><div class="sb-sk-two"><i></i><i></i></div></div><div class="sb-boot-card"><div class="sb-boot-mark"><svg class="sb-logo-svg" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="16" fill="#5C29D6"/><defs><mask id="sb-logo-reveal-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><path class="sb-logo-reveal" pathLength="100" d="M32 16 A16 16 0 1 0 48 32 H38 A6 6 0 1 1 32 26 Z" fill="none" stroke="white" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/></mask></defs><path d="M32 16 A16 16 0 1 0 48 32 H38 A6 6 0 1 1 32 26 Z" fill="#F4F5F1" mask="url(#sb-logo-reveal-mask)"/><path class="sb-logo-glint" pathLength="100" d="M32 16 A16 16 0 1 0 48 32 H38 A6 6 0 1 1 32 26 Z" fill="none" stroke="#D6C7FA" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="9 91" mask="url(#sb-logo-reveal-mask)"/></svg></div><strong>Smart Budget</strong><span class="sb-loading-label">Préparation</span><small class="sb-loading-percent">0 %</small></div>';
 if(!boot.isConnected)document.body.append(boot);
 return boot;
}
function paintProgress(){
 const el=makeBoot();
 el.querySelector(".sb-logo-reveal").style.strokeDashoffset=String(Math.max(0,100-percent));
 el.querySelector(".sb-loading-percent").textContent=Math.floor(percent)+" %";
}
function tick(now){
 if(!loading)return;
 const delta=lastFrame?Math.min(70,Math.max(0,now-lastFrame)):16;
 lastFrame=now;
 if(finishing){
  const t=Math.min(1,(now-finishAt)/500);
  percent=finishFrom+(100-finishFrom)*(1-Math.pow(1-t,3));
 }else{
  // Valeur visuelle estimée, jamais 100 % tant que Supabase n'a pas terminé.
  // Avancée par petites étapes à chaque frame; le reflet continue de bouger en cas d'attente.
  percent+=(goal-percent)*(1-Math.exp(-delta/1850));
  percent=Math.min(percent,96);
 }
 paintProgress();
 if(finishing&&now-finishAt>=500){
  percent=100;paintProgress();makeBoot().classList.add("sb-done");
  frameId=0;clearTimeout(hideTimer);hideTimer=setTimeout(cancel,180);
  return;
 }
 frameId=requestAnimationFrame(tick);
}
function stage(s){
 if(!loading||!steps[s])return;
 const d=steps[s],el=makeBoot();
 goal=Math.max(goal,d[0]);
 el.querySelector(".sb-loading-label").textContent=d[1];
 if(s==="household"||s==="data")el.classList.add("sb-show-skeletons");
 if(noMotion()&&!finishing){percent=goal;paintProgress()}
}
function begin(){
 clearTimeout(hideTimer);
 if(frameId)cancelAnimationFrame(frameId);
 loading=true;ready=false;percent=0;goal=0;finishing=false;lastFrame=0;
 const el=makeBoot();el.classList.remove("sb-show-skeletons","sb-done");el.classList.add("sb-open");
 paintProgress();stage("start");
 if(!noMotion())frameId=requestAnimationFrame(tick);
}
function beginIfNeeded(){if(!loading){begin();stage("session")}}
function isLoading(){return loading}
function cancel(){
 loading=false;finishing=false;
 if(frameId)cancelAnimationFrame(frameId);
 frameId=0;clearTimeout(hideTimer);
 boot?.classList.remove("sb-open");
 if(ready)queueReveal();
}
function num(s){const v=String(s||"").replace(/[\s\u00a0\u202f€]/g,"").replace("−","-").replace(",",".");return /^[+-]?\d+(\.\d+)?$/.test(v)?Number(v):null}
function counterText(el,n){
 const value=format.format(n);
 if(el.id==="balanceValue"){const node=el.firstChild;if(node?.nodeType===3)node.textContent=value+" ";}
 else el.textContent=value+"\u00a0€";
}
function settleCounter(el,job){
 cancelAnimationFrame(job.frame);
 if(el.isConnected&&el.textContent===job.last){if(el.id==="balanceValue")el.innerHTML=job.final;else el.textContent=job.final}
 frames.delete(el);
}
function animateOne(el,delay=0){
 const existing=frames.get(el);
 // A render may have written a new final amount while a counter was running.
 if(existing&&el.textContent===existing.last)return;
 if(existing){cancelAnimationFrame(existing.frame);frames.delete(el)}
 const target=num(el.textContent);if(target===null)return;
 const old=values.get(el);values.set(el,target);
 if(reduced()||target===old||Math.abs(target-(old??0))<.005)return;
 const final=el.id==="balanceValue"?el.innerHTML:el.textContent;
 const job={frame:0,last:el.textContent,final};
 frames.set(el,job);
 const from=old??0,start=performance.now()+delay,duration=old===undefined?680:360;
 const step=now=>{
  if(!el.isConnected||el.textContent!==job.last){frames.delete(el);return}
  if(reduced()||now>=start+duration){settleCounter(el,job);if(typeof fitOverviewAmounts==="function"&&el.closest("#overview"))fitOverviewAmounts();return}
  const p=Math.max(0,Math.min(1,(now-start)/duration));
  const eased=p===0?0:1-Math.pow(2,-10*p);
  counterText(el,from+(target-from)*eased);job.last=el.textContent;
  job.frame=requestAnimationFrame(step);
 };
 job.frame=requestAnimationFrame(step);
}
function counters(root,delay=0){
 if(!ready||loading)return;
 for(const id of ids){const el=document.getElementById(id);if(el&&root.contains(el)&&el.getClientRects().length)animateOne(el,delay)}
}
function visible(el){return el.isConnected&&el.getClientRects().length&&getComputedStyle(el).visibility!=="hidden"}
function cardCandidates(view){
 // Only top-level meaningful surfaces; never animate every history transaction.
 const selector=view.id==="overview"?".polish-assistant,.balance-card,.kpi,.person,.budget-card,.list-card":view.id==="categories"?"#categoryDistribution,.category-group,.cat-section.card":view.id==="tracking"?".tracking-kpi,.tracking-person,.tracking-chart-card,.tracking-table-card":view.id==="history"?".history-toolbar,.history-card":".polish-settings-nav,.polish-setting-panel";
 const nodes=[...view.querySelectorAll(selector)].filter(visible);
 return nodes.filter(el=>!nodes.some(parent=>parent!==el&&parent.contains(el))).map((el,i)=>({el,key:view.id+":"+(el.id||i+":"+el.className)}));
}
function revealCards(entries){
 const batch=entries.filter(({el,key})=>visible(el)&&!seenCards.has(key)).map(item=>({...item,rect:item.el.getBoundingClientRect()}));
 batch.sort((a,b)=>Math.abs(a.rect.top-b.rect.top)>12?a.rect.top-b.rect.top:a.rect.left-b.rect.left);
 batch.forEach(({el,key},i)=>{
  seenCards.add(key);pendingCards.delete(el);revealObserver?.unobserve(el);
  const delay=Math.min(i*55,220);
  if(!reduced()&&typeof el.animate==="function"&&!el.contains(document.activeElement)){
   const anim=el.animate([{opacity:.15,transform:"translateY(9px)"},{opacity:1,transform:"translateY(0)"}],{duration:320,delay,easing:entranceEase,fill:"backwards"});
   runningCards.set(el,anim);anim.onfinish=anim.oncancel=()=>{if(runningCards.get(el)===anim)runningCards.delete(el)};
  }
  counters(el,delay);
  if(el.classList.contains("tracking-chart-card"))animateChart(document.getElementById("trackingChart"));
 });
}
function refreshReveal(){
 if(!ready||loading)return;
 const view=document.querySelector(".view.active");if(!view)return;
 if(activeView!==view){revealObserver?.disconnect();pendingCards.clear();activeView=view}
 if(!revealObserver&&typeof IntersectionObserver==="function"){
  revealObserver=new IntersectionObserver(entries=>{
   revealCards(entries.filter(e=>e.isIntersecting).map(e=>({el:e.target,key:pendingCards.get(e.target)})).filter(e=>e.key));
  },{threshold:0});
 }
 for(const el of pendingCards.keys())if(!el.isConnected||!view.contains(el)){revealObserver?.unobserve(el);pendingCards.delete(el)}
 const immediately=[];
 for(const item of cardCandidates(view)){
  if(seenCards.has(item.key)){counters(item.el);continue}
  const r=item.el.getBoundingClientRect();
  if(reduced()||!revealObserver||r.bottom>0&&r.top<innerHeight)immediately.push(item);
  else if(!pendingCards.has(item.el)){pendingCards.set(item.el,item.key);revealObserver.observe(item.el)}
 }
 revealCards(immediately);
}
function queueReveal(){if(!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;refreshReveal()})}
document.addEventListener("focusin",event=>{
 const target=event.target;
 for(const [el,anim] of runningCards)if(el.contains(target))anim.cancel();
});
motionPreference.addEventListener("change",()=>{
 if(!reduced())return;
 for(const [el,job] of frames)settleCounter(el,job);
 for(const anim of runningCards.values())anim.cancel();
 if(loading&&finishing){percent=100;paintProgress();cancel()}
 queueReveal();
});
const viewObserver=new MutationObserver(queueReveal);
document.querySelectorAll(".view").forEach(view=>viewObserver.observe(view,{attributes:true,attributeFilter:["class"]}));
function finish(){
 if(!loading)return;
 stage("ready");ready=true;
 if(noMotion()){percent=100;paintProgress();makeBoot().classList.add("sb-done");cancel();return}
 finishing=true;finishFrom=percent;finishAt=performance.now();
 // Finish only after the actual data is available; never insert a simulated network delay.
 hideTimer=setTimeout(cancel,1150);
}
function afterRender(){if(ready)queueReveal()}
function animateChart(host){
 const svg=host?.querySelector("svg");if(!svg||!host.closest(".view.active")||noMotion()||svg.dataset.sbDrawn)return;
 svg.dataset.sbDrawn="1";
 svg.querySelectorAll(".chart-real-line").forEach(line=>{const n=line.getTotalLength();if(!n)return;line.style.strokeDasharray=String(n);line.style.strokeDashoffset=String(n);requestAnimationFrame(()=>{line.style.transition="stroke-dashoffset 800ms cubic-bezier(.16,1,.3,1)";line.style.strokeDashoffset="0";})});
 svg.querySelectorAll(".chart-planned-line,.chart-real-point,.chart-planned-point").forEach(el=>el.animate([{opacity:0},{opacity:1}],{duration:520,easing:"ease-out"}));
}
function chartHover(host,months){
 const svg=host.querySelector("svg");if(!svg)return;
 const tip=document.createElement("div");tip.className="sb-chart-tip";tip.setAttribute("role","status");host.append(tip);
 const guide=document.createElementNS("http://www.w3.org/2000/svg","line");guide.setAttribute("y1","18");guide.setAttribute("y2","228");guide.classList.add("sb-chart-guide");svg.append(guide);
 const d=new Date(),current=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"),x=i=>54+828*i/Math.max(1,months.length-1);
 function show(i){
  i=Math.max(0,Math.min(months.length-1,i));const m=months[i],px=x(i);
  tip.replaceChildren();const title=document.createElement("strong");title.textContent=m.label;tip.append(title);
  const planned=document.createElement("span");planned.textContent="Prévu : "+euro(m.plannedBalance);tip.append(planned);
  if(m.key<=current&&m.tx?.length){const actual=document.createElement("span");actual.textContent="Réel : "+euro(m.balance);tip.append(actual)}
  const r=svg.getBoundingClientRect(),h=host.getBoundingClientRect();
  tip.style.left=Math.max(68,Math.min(host.clientWidth-68,r.left-h.left+px/900*r.width))+"px";
  guide.setAttribute("x1",px);guide.setAttribute("x2",px);tip.classList.add("is-visible");guide.classList.add("is-visible");
 }
 function hide(){tip.classList.remove("is-visible");guide.classList.remove("is-visible")}
 const at=e=>{const r=svg.getBoundingClientRect();show(Math.round((((e.clientX-r.left)/r.width*900)-54)/828*(months.length-1)))};
 svg.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"||e.buttons)at(e)});svg.addEventListener("pointerdown",at);svg.addEventListener("pointerleave",hide);
 svg.querySelectorAll(".chart-real-point,.chart-planned-point").forEach(dot=>{dot.setAttribute("tabindex","0");dot.addEventListener("focus",()=>show(Number(dot.dataset.monthIndex)));dot.addEventListener("blur",hide)});
 animateChart(host);
}
function changeView(btn){
 const next=document.getElementById(btn?.dataset.tab||""),current=document.querySelector(".view.active");if(!next)return;if(next===current){clearTimeout(tabTimer);document.querySelectorAll(".view").forEach(v=>v.classList.remove("sb-enter","sb-exit"));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));return;}
 document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));
 clearTimeout(tabTimer);document.querySelectorAll(".view").forEach(x=>x.classList.remove("sb-enter","sb-exit"));
 const swap=()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x===next));
  next.classList.add("sb-enter");setTimeout(()=>next.classList.remove("sb-enter"),noMotion()?0:380);
  queueReveal();
 };
 if(current&&!noMotion()){current.classList.add("sb-exit");tabTimer=setTimeout(swap,100)}else swap();
}
window.SmartBudgetMotion={begin,beginIfNeeded,isLoading,stage,finish,cancel,afterRender,changeView,chartHover,animateChart};
})();
