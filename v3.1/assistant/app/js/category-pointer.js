/* PR49 31uq — one magnetic follow-tooltip for all financial bars.
 * Inertia is requestAnimationFrame-based; the tooltip never edits finances.
 * Touch pointer capture follows the finger beyond the bar in both axes.
 * The chart's click-to-filter action stays available for a stationary tap.
 * No external code, storage, timers in the background or network calls.
 */
"use strict";

function sbFollowPlace(pointerX,pointerY,width,height,viewport,kind="mouse"){
 const edge=9,offset=kind==="touch"?26:18;
 const left=viewport.left||0,top=viewport.top||0;
 const right=left+viewport.width,bottom=top+viewport.height;
 const maxX=Math.max(left+edge,right-width-edge);
 const maxY=Math.max(top+edge,bottom-height-edge);
 const desiredX=pointerX-width/2+(kind==="mouse"?8:0);
 let desiredY=pointerY-height-offset;
 if(desiredY<top+edge)desiredY=pointerY+offset;
 return {
  x:Math.min(maxX,Math.max(left+edge,desiredX)),
  y:Math.min(maxY,Math.max(top+edge,desiredY))
 };
}
function sbFollowEase(from,to,deltaMs=16,reduced=false){
 if(reduced)return to;
 const dt=Math.max(1,Math.min(64,deltaMs||16));
 const amount=1-Math.exp(-dt/68);
 return from+(to-from)*amount;
}
document.addEventListener("DOMContentLoaded",()=>{
 const grid=document.getElementById("categoryGrid");
 const chart=document.getElementById("categoryDistribution");
 if(!grid||!chart||!document.body)return;
 const root=document.documentElement;
 const float=document.createElement("div");
 float.className="sb-follow-tip";
 float.setAttribute("role","tooltip");
 float.setAttribute("aria-hidden","true");
 document.body.appendChild(float);
 root.classList.add("sb-follow-enabled");

 const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")||null;
 let active=null,pressed=null,frame=0,lastFrame=0,linger=0,suppressChartClick=false,suppressTimer=0;
 let current={x:0,y:0},target={x:0,y:0},tipSize={width:0,height:0};
 const chartApi=()=>window.SmartBudgetCategoryDistribution;
 const cancelLinger=()=>{if(linger){clearTimeout(linger);linger=0}};
 function viewport(){
  const vv=window.visualViewport;
  return vv?{left:vv.offsetLeft,top:vv.offsetTop,width:vv.width,height:vv.height}:
   {left:0,top:0,width:window.innerWidth,height:window.innerHeight};
 }
 function draw(ts){
  frame=0;
  const dt=lastFrame?ts-lastFrame:16;
  lastFrame=ts;
  const immediate=!!reduced?.matches;
  current.x=sbFollowEase(current.x,target.x,dt,immediate);
  current.y=sbFollowEase(current.y,target.y,dt,immediate);
  float.style.transform="translate3d("+current.x.toFixed(2)+"px,"+current.y.toFixed(2)+"px,0)";
  if(!immediate&&(Math.abs(current.x-target.x)>.35||Math.abs(current.y-target.y)>.35)){
   frame=requestAnimationFrame(draw);
  }
 }
 function schedule(){
  if(!frame)frame=requestAnimationFrame(draw);
 }
 function moveTo(x,y,kind,first=false){
  const desired=sbFollowPlace(x,y,tipSize.width,tipSize.height,viewport(),kind);
  target=desired;
  if(first||reduced?.matches){
   current={...desired};
   lastFrame=0;
   float.style.transform="translate3d("+current.x.toFixed(2)+"px,"+current.y.toFixed(2)+"px,0)";
   if(frame){cancelAnimationFrame(frame);frame=0}
  }else schedule();
 }
 function hideCategoryTooltip(){
  cancelLinger();
  if(frame){cancelAnimationFrame(frame);frame=0}
  lastFrame=0;
  if(active?.kind==="distribution")chartApi()?.preview?.(null);
  active=null;
  float.classList.remove("is-visible");
  float.setAttribute("aria-hidden","true");
 }
 function sourceInfo(element){
  if(!element?.isConnected)return null;
  if(element.matches("[data-progress-track]")){
   const node=element.closest(".cat-progress-row")?.querySelector(".cat-progress-tooltip");
   return node?.innerHTML?{kind:"category",html:node.innerHTML}:null;
  }
  if(element.matches(".bd-segment[data-bd-key],.bd-ring-segment[data-bd-key]")){
   chartApi()?.preview?.(element.dataset.bdKey);
   const node=chart.querySelector(".bd-tooltip");
   return node?.innerHTML?{kind:"distribution",html:node.innerHTML}:null;
  }
  return null;
 }
 function showCategoryTooltip(element,x,y,kind){
  if(!element?.isConnected)return;
  const same=active?.element===element;
  if(!same){
   const info=sourceInfo(element);
   if(!info)return;
   if(active?.kind==="distribution"&&info.kind!=="distribution")chartApi()?.preview?.(null);
   float.innerHTML=info.html;
   tipSize={width:0,height:0};
   active={element,kind:info.kind};
  }
  cancelLinger();
  if(!float.classList.contains("is-visible")){
   float.classList.add("is-visible");
   float.setAttribute("aria-hidden","false");
   const bounds=float.getBoundingClientRect();
   tipSize={width:bounds.width,height:bounds.height};
   moveTo(x,y,kind,true);
  }else{
   if(!same){
    const bounds=float.getBoundingClientRect();
    tipSize={width:bounds.width,height:bounds.height};
   }
   // Keep the floating panel's inertia when scrubbing to an adjacent segment.
   moveTo(x,y,kind,false);
  }
 }
 function hoverZone(element,x,y){
  if(!element?.isConnected)return false;
  const r=element.getBoundingClientRect();
  const padX=element.matches(".bd-segment,.bd-ring-segment")?12:18;
  return x>=r.left-padX&&x<=r.right+padX&&y>=r.top-40&&y<=r.bottom+40;
 }
 function nearestSegment(track,x){
  const segments=[...track.querySelectorAll(".bd-segment[data-bd-key]")];
  return segments.reduce((best,el)=>{
   const b=el.getBoundingClientRect(),distance=x<b.left?b.left-x:x>b.right?x-b.right:0;
   return distance<best.distance?{element:el,distance}:best;
  },{element:null,distance:Infinity}).element;
 }
 function ringAt(ring,x,y){
  const r=ring.getBoundingClientRect(),dx=(x-r.left-r.width/2)/r.width*200,dy=(y-r.top-r.height/2)/r.height*200;
  if(Math.hypot(dx,dy)<50||Math.hypot(dx,dy)>104)return null;
  let fraction=Math.atan2(-dx,-dy)/(2*Math.PI);if(fraction<0)fraction+=1;
  return [...ring.querySelectorAll(".bd-ring-segment")].find(s=>fraction>=Number(s.dataset.ringStart)&&fraction<Number(s.dataset.ringEnd))||null;
 }
 function barFromEvent(event){
  const targetElement=event.target;
  if(!targetElement?.closest)return null;
  const direct=targetElement.closest("[data-progress-track],.bd-segment[data-bd-key],.bd-ring-segment[data-bd-key]");
  if(direct&&(grid.contains(direct)||chart.contains(direct)))return direct;
  const ring=targetElement.closest(".bd-ring-chart");if(ring&&chart.contains(ring))return ringAt(ring,event.clientX,event.clientY);
  const track=targetElement.closest(".bd-track");
  if(track&&chart.contains(track))return nearestSegment(track,event.clientX);
  return null;
 }
 function desktopMove(event){
  if(pressed)return;
  const element=barFromEvent(event);
  if(element){
   showCategoryTooltip(element,event.clientX,event.clientY,"mouse");return;
  }
  if(active&&hoverZone(active.element,event.clientX,event.clientY)){
   moveTo(event.clientX,event.clientY,"mouse");return;
  }
  if(active)hideCategoryTooltip();
 }
 function touchStart(event){
  const element=barFromEvent(event);
  if(!element){if(active)hideCategoryTooltip();return}
  cancelLinger();
  pressed={id:event.pointerId,element,current:element,startX:event.clientX,startY:event.clientY,moved:false};
  clearTimeout(suppressTimer);suppressChartClick=false;
  try{element.setPointerCapture?.(event.pointerId)}catch{}
  showCategoryTooltip(element,event.clientX,event.clientY,"touch");
 }
 function touchMove(event){
  if(!pressed||event.pointerId!==pressed.id)return;
  if(!pressed.element.isConnected){pressed=null;hideCategoryTooltip();return}
  if(Math.hypot(event.clientX-pressed.startX,event.clientY-pressed.startY)>9){
   pressed.moved=true;
  }
  // Scrub neighbouring distribution segments horizontally, but keep following
  // the finger freely in both axes once it leaves the chart's proximity.
  if(pressed.element.matches(".bd-ring-segment")){
   const ring=pressed.element.closest(".bd-ring-chart");if(ring)pressed.current=ringAt(ring,event.clientX,event.clientY)||pressed.current;
  }else if(pressed.element.matches(".bd-segment[data-bd-key]")){
   const track=pressed.element.closest(".bd-track")||chart.querySelector(".bd-track");
   const rect=track?.getBoundingClientRect?.();
   if(rect&&event.clientX>=rect.left&&event.clientX<=rect.right&&
      event.clientY>=rect.top-36&&event.clientY<=rect.bottom+36){
    pressed.current=nearestSegment(track,event.clientX)||pressed.current;
   }
  }
  showCategoryTooltip(pressed.current,event.clientX,event.clientY,"touch");
 }
 function touchEnd(event){
  if(!pressed||event.pointerId!==pressed.id)return;
  const info=pressed;
  pressed=null;
  try{info.element.releasePointerCapture?.(event.pointerId)}catch{}
  if(info.moved&&info.element.matches(".bd-segment,.bd-ring-segment")){
   // A swipe is an inspection gesture, not a category-filter click.
   suppressChartClick=true;
   clearTimeout(suppressTimer);suppressTimer=setTimeout(()=>{suppressChartClick=false},650);
  }
  cancelLinger();
  linger=setTimeout(hideCategoryTooltip,info.moved?900:1800);
 }
 // Capture prevents only the synthetic click after a drag. A tap still filters.
 chart.addEventListener("click",event=>{
  if(!suppressChartClick)return;
  if(!event.target.closest?.(".bd-segment,.bd-ring-segment"))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  suppressChartClick=false;
 },true);
 document.addEventListener("pointerdown",event=>{
  if(event.pointerType==="touch"||event.pointerType==="pen")touchStart(event);
  else if(active&&!barFromEvent(event))hideCategoryTooltip();
 });
 document.addEventListener("pointermove",event=>{
  if(pressed&&event.pointerId===pressed.id){touchMove(event);return}
  if(event.pointerType==="mouse")desktopMove(event);
 });
 document.addEventListener("pointerover",event=>{
  if(event.pointerType==="mouse")desktopMove(event);
 });
 document.addEventListener("pointerup",touchEnd);
 document.addEventListener("pointercancel",event=>{
  if(pressed?.id===event.pointerId){pressed=null;hideCategoryTooltip()}
 });
 document.addEventListener("focusin",event=>{
  if(pressed)return;
  const el=event.target;
  if(!el?.matches?.("[data-progress-track],.bd-segment[data-bd-key],.bd-ring-segment[data-bd-key]"))return;
  const rect=el.getBoundingClientRect();
  showCategoryTooltip(el,rect.left+rect.width/2,rect.top+rect.height/2,"keyboard");
 });
 document.addEventListener("focusout",event=>{
  if(pressed||!active||active.element!==event.target)return;
  if(!event.relatedTarget?.matches?.("[data-progress-track],.bd-segment[data-bd-key],.bd-ring-segment[data-bd-key]"))hideCategoryTooltip();
 });
 document.addEventListener("keydown",event=>{
  if(event.key!=="Escape"||!active)return;
  event.preventDefault();
  hideCategoryTooltip();
 });
 document.addEventListener("click",event=>{
  if(!active||pressed)return;
  if(event.target.closest?.("[data-bd-scope],[data-bd-level],[data-bd-action],[data-bd-key],#demoMonth,#prevMonth,#nextMonth,#settingsBtn,.tab,[data-mobile-tab]")){
   hideCategoryTooltip();
  }
 });
 const observer=new MutationObserver(()=>{
  if(pressed&&!pressed.element.isConnected)pressed=null;
  if(active&&!active.element.isConnected)hideCategoryTooltip();
 });
 observer.observe(chart,{childList:true});
 observer.observe(grid,{childList:true});
 for(const slot of ["categoryIncomeSlot","categoryExpenseSlot","categorySavingSlot"]){
  const node=document.getElementById(slot);
  if(node)observer.observe(node,{childList:true});
 }
 document.addEventListener("pointerout",event=>{
  if(event.pointerType==="mouse"&&!event.relatedTarget&&!pressed)hideCategoryTooltip();
 });
 window.addEventListener("blur",hideCategoryTooltip);
 window.addEventListener("scroll",()=>{if(!pressed&&active)hideCategoryTooltip()},{passive:true});
 window.addEventListener("resize",()=>{if(active)hideCategoryTooltip()},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)hideCategoryTooltip()});
});
