import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import {chromium,firefox,webkit} from "playwright";
import {build} from "./prepare-polish-demo.mjs";
test("polish visual demo: isolate and navigate", {timeout:420000},async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"sb-polish-")),out=path.join(temp,"site");t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const types={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon"};
 const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1");if(u.pathname==="/"){res.writeHead(200,{"Content-Type":"text/html"});res.end("<html><body>Parent</body></html>");return}if(!u.pathname.startsWith("/demo/")){res.writeHead(404);res.end();return}const file=path.resolve(out,decodeURIComponent(u.pathname.slice(6))||"index.html");if(!file.startsWith(out+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(fs.readFileSync(file))});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>server.close());const origin="http://127.0.0.1:"+server.address().port;build(out,origin+"/demo/app/");
 const engines={chromium,firefox,webkit},engine=engines[process.env.BROWSER||"chromium"];
 assert.ok(engine,"Expected chromium, firefox or webkit");
 const browser=await engine.launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:"reduce"}),external=[],errors=[],messages=[];page.on("request",r=>{if(!r.url().startsWith(origin+"/")&&!r.url().startsWith("data:"))external.push(r.url())});page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")messages.push(m.text())});
 await page.goto(origin+"/");await page.evaluate(()=>localStorage.setItem("polish-sentinel","PARENT"));await page.goto(origin+"/demo/");
 const frame=page.frameLocator("iframe");
 try{await frame.locator("#householdTitle").filter({hasText:"Foyer fictif"}).waitFor({timeout:15000})}catch(e){throw Error("Boot: "+JSON.stringify({errors,messages,external}),{cause:e})}
 const inner=page.frames().find(f=>f.url().endsWith("/demo/app/index.html"));assert.equal(await inner.evaluate(()=>window.origin),"null");assert.equal(await inner.evaluate(()=>localStorage.getItem("polish-sentinel")),null);
 const dir=process.env.VISUAL_OUT;if(dir)fs.mkdirSync(dir,{recursive:true});const snap=async name=>{if(dir)await page.screenshot({path:path.join(dir,name+".png"),animations:"disabled"})};
 const selectTab=async id=>{const desktop=frame.locator('.tab[data-tab="'+id+'"]'),mobile=frame.locator('[data-mobile-tab="'+id+'"]');if(await desktop.isVisible())await desktop.click();else await mobile.click();await frame.locator("#"+id+".active").waitFor();await inner.waitForFunction(id=>document.querySelector(".dashboard-toolbar").dataset.view===id,id)};
 for(const theme of ["light","dark"])for(const [width,height] of [[320,568],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[600,960],[768,1024],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440],[3440,1440],[639,844],[640,844],[641,844],[900,850],[901,850],[960,850],[959,850],[353,844],[351,844],[844,390]]){
  await page.setViewportSize({width,height});await inner.waitForFunction(width=>window.innerWidth===width,width);await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  for(const id of ["overview","categories","history","tracking"]){await selectTab(id);
 // RC2 visual depth: check the actual rendered styles in both themes and at mobile/desktop sizes.
 if([390,1440].includes(width)){
  const depth=await inner.evaluate(id=>{
   const visible=s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length);
   // Monthly desktop columns are intentionally hidden on mobile; their computed style
   // remains testable without overriding the responsive layout.
   const styles=(selector,property)=>(selector.includes(".tracking-month-row .money")?[...document.querySelectorAll(selector)]:visible(selector)).map(e=>getComputedStyle(e)[property]);
   const cardSelectors={
    overview:["#overview .balance-card","#overview .kpi","#overview .person","#overview .budget-card","#overview .list-card"],
    categories:["#categoryDistribution","#categoryGrid .cat-section"],
    history:["#history"],
    tracking:["#tracking .tracking-kpi","#tracking .tracking-person","#tracking .tracking-chart-card","#tracking .tracking-table-card"]
   };
   const actualSelectors={
    overview:["#overview .balance-person strong","#overview .kpi-value","#overview .person-rest","#overview .budget-card .nums strong"],
    categories:["#categoryGrid .rc2-cat-row .cat-amount"],
    history:["#history .history-amount"],
    tracking:["#tracking .tracking-kpi>strong","#tracking .tracking-person strong","#tracking .tracking-month-row .money:not(.planned-value)"]
   };
   const plannedSelectors={
    overview:["#overview .kpi-sub","#overview .budget-card .nums"],
    categories:["#categoryGrid .rc2-cat-sub"],
    history:[],
    tracking:["#tracking .tracking-month-row .money.planned-value"]
   };
   const bySelector=(list,property)=>Object.fromEntries(list.map(s=>[s,styles(s,property)]));
   const heroes=id==="overview"?"#overview .balance-card":id==="tracking"?"#tracking .tracking-kpi.tracking-balance":null;
   const gradient=heroes?styles(heroes,"backgroundImage"):null;
   const heroColors=heroes?styles(heroes,"color"):null;
   const people=id==="overview"?visible("#overview .balance-person").map(e=>{const s=getComputedStyle(e);return {background:s.backgroundColor,borders:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth].map(parseFloat),radius:parseFloat(s.borderTopLeftRadius),shadow:s.boxShadow}}):null;
   const actual=bySelector(actualSelectors[id],"fontWeight"),planned=bySelector(plannedSelectors[id],"fontWeight");
   if(id==="tracking"){
    // December has no future months in the selected year. Render a future year on
    // the fictitious demo, then restore the selected year even if inspection fails.
    const selector="#tracking .tracking-month-row .money.planned-value";
    const originalYear=trackingYear;
    try{
     if(!planned[selector].length){trackingYear=new Date().getFullYear()+1;renderTracking();planned[selector]=styles(selector,"fontWeight")}
    }finally{if(trackingYear!==originalYear){trackingYear=originalYear;renderTracking()}}
   }
   return {theme:document.documentElement.dataset.budgetTheme,shadows:bySelector(cardSelectors[id],"boxShadow"),actual,planned,gradient,heroColors,people,heroWeight:id==="overview"?styles("#overview .balance-card .balance","fontWeight"):null};
  },id);
  const context=JSON.stringify({width,theme,id,depth});
  assert.equal(depth.theme,theme,context);
  for(const [selector,values] of Object.entries(depth.shadows))assert.ok(values.length>0&&values.every(v=>v!=="none"),"Card depth "+selector+" "+context);
  for(const [selector,values] of Object.entries(depth.actual))assert.ok(values.length>0&&values.every(v=>Number(v)===700),"Actual weight "+selector+" "+context);
  for(const [selector,values] of Object.entries(depth.planned))assert.ok(values.length>0&&values.every(v=>Number(v)===400),"Planned weight "+selector+" "+context);
  if(depth.gradient){
   assert.ok(depth.gradient.length===1&&depth.gradient.every(v=>/^linear-gradient\(/.test(v)),"Hero gradient "+context);
   const colors=depth.gradient[0].match(/rgba?\([^)]+\)/g)||[];
   assert.ok(colors.length>=2&&colors[0]!==colors.at(-1),"Distinct gradient stops "+context);
   const luminance=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   const foreground=luminance(depth.heroColors[0]);
   assert.ok(colors.every(c=>{const bg=luminance(c);return (Math.max(bg,foreground)+.05)/(Math.min(bg,foreground)+.05)>=4.5}),"Hero contrast at both stops "+context);
  }
  if(id==="overview"){
   const overview=await inner.evaluate(()=>{
    const m=metrics(),cents=v=>Math.round(v*100),income=cents(m.income),expense=cents(m.expense),saving=cents(m.saving),rest=income-expense-saving;
    const valid=income>0&&expense>=0&&saving>=0&&rest>=0;
    const host=document.getElementById("sbActualAllocation"),widths=[...host.querySelectorAll(".sb-allocation-rail i")].map(e=>parseFloat(e.style.width));
    const expected=valid?[expense,saving,rest].map(v=>v/income*100):[];
    const gauges=[["sbKpiIncome",m.income,m.plannedIncome],["sbKpiExpense",m.expense,m.plannedExpense],...["B","A"].filter(slot=>document.getElementById("sbKpiSaving"+slot).getClientRects().length).map(slot=>["sbKpiSaving"+slot,slot==="B"?m.savingsBMonth:m.savingsAMonth,overviewSavingPlan(slot)])].map(([id,a,p])=>{
     const root=document.getElementById(id),label=root.querySelector(".sb-kpi-percent"),fill=root.querySelector(".sb-kpi-rail i"),ratio=p>0?cents(a)/cents(p)*100:null;
     return label.textContent===(ratio===null?"—":Math.round(ratio)+" %")&&Math.abs(parseFloat(fill.style.width)-(ratio===null?0:Math.min(100,Math.max(0,ratio))))<.0001;
    });
    const rgb=c=>c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
    const contrast=(a,b)=>{const x=rgb(a),y=rgb(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
    const heads=[...document.querySelectorAll("#overview .sb-list-head")].map(h=>{
     const title=h.querySelector("h2"),icon=title.querySelector("svg"),link=h.querySelector("button"),cy=e=>{const r=e.getBoundingClientRect();return (r.top+r.bottom)/2},bg=getComputedStyle(h.closest(".card")).backgroundColor;
     return {aligned:Math.abs(cy(title)-cy(icon))<1&&Math.abs(cy(title)-cy(link))<1,contrast:contrast(getComputedStyle(title).color,bg)>=4.5&&contrast(getComputedStyle(link).color,bg)>=4.5,touch:link.getBoundingClientRect().height>=43.99};
    });
    const kpiContrast=[...document.querySelectorAll("#overview .kpi-value,#overview .kpi-sub,#overview .sb-kpi-percent,#overview .sb-kpi-foot")].filter(e=>e.getClientRects().length).every(e=>contrast(getComputedStyle(e).color,getComputedStyle(e.closest(".kpi")).backgroundColor)>=4.5);
    const edgeCases=[
     [3000,1320,360,true],[0,20,0,false],[100,120,0,false],[100,-20,0,false],[100,0,0,true]
    ].every(([income,expense,saving,valid])=>{const a=overviewActualAllocation({income,expense,saving,plannedIncome:1,plannedExpense:999999});return a.valid===valid&&a.rest===cents(income-expense-saving)&&(!valid||Math.abs(a.segments.reduce((s,v)=>s+v.share,0)-100)<.00001)});
    const raw=overviewActualAllocation({...m,plannedIncome:1,plannedExpense:1,plannedSaving:1,plannedBalance:1});
    const items=[...host.querySelectorAll(".sb-allocation-item")],actualAmounts=[expense,saving,rest],names=["Dépenses","Épargne","Reste"];
    const displayed=items.map(e=>parseInt(e.querySelector(".sb-allocation-percent").textContent,10));
    const fit=e=>e.scrollWidth<=e.clientWidth+1;
    const gradientColors=getComputedStyle(document.querySelector(".balance-card")).backgroundImage.match(/rgba?\([^)]+\)/g)||[];
    const legendOK=items.length===3&&items.every((e,i)=>{
     const name=e.querySelector(".sb-allocation-name"),percent=e.querySelector(".sb-allocation-percent"),amount=e.querySelector(".sb-allocation-amount"),nr=name.getBoundingClientRect(),pr=percent.getBoundingClientRect(),ar=amount.getBoundingClientRect();
     return name.textContent===names[i]&&!!name.querySelector("i."+["expense","saving","rest"][i])&&amount.textContent===euro(actualAmounts[i]/100)&&nr.bottom<=pr.top+1&&pr.bottom<=ar.top+1&&parseFloat(getComputedStyle(percent).fontSize)>parseFloat(getComputedStyle(amount).fontSize)&&[name,percent,amount].every(n=>gradientColors.every(bg=>contrast(getComputedStyle(n).color,bg)>=4.5))&&fit(e)&&fit(amount);
    })&&(valid?displayed.reduce((a,b)=>a+b,0)===100&&displayed.every((v,i)=>Math.abs(v-expected[i])<1.001):items.every(e=>e.querySelector(".sb-allocation-percent").textContent==="—"));
    const avatars=[...document.querySelectorAll(".balance-person .sb-balance-avatar")].filter(e=>e.getClientRects().length);
    const avatarsOK=avatars.length===2&&avatars.every(e=>e.textContent===(personName(e.dataset.personAvatar).trim()[0]||"?").toUpperCase()&&gradientColors.every(bg=>contrast(getComputedStyle(e).color,bg)>=4.5));
    const rail=host.querySelector(".sb-allocation-rail"),railOK=!valid||parseFloat(getComputedStyle(rail).columnGap)>0&&fit(rail);

    const eligible=visibleExpenseCategories().find(c=>c.budget>=.04);
    const fallback=eligible?overviewWatchItems({...m,expMap:{[eligible.id]:.01}}):[];
    const fallbackOK=!!eligible&&fallback.length===1&&fallback[0].id===eligible.id&&overviewWatchItems({...m,expMap:{}}).length===0;
    return {legendOK,avatarsOK,railOK,allocation:widths.length===expected.length&&widths.every((v,i)=>Math.abs(v-expected[i])<.0001)&&raw.segments.every((v,i)=>Math.abs(v.share-expected[i])<.0001),gauges,heads,kpiContrast,edgeCases,fallbackOK,recent:document.querySelectorAll("#recentTransactions .row").length};
   });
   assert.ok(overview.legendOK&&overview.avatarsOK&&overview.railOK&&overview.allocation&&overview.gauges.every(Boolean)&&overview.heads.length===2&&overview.heads.every(h=>h.aligned&&h.contrast&&h.touch)&&overview.kpiContrast&&overview.edgeCases&&overview.fallbackOK&&overview.recent<=6,JSON.stringify({width,theme,overview}));
  }
  if(id==="tracking"){
   const consistent=await inner.evaluate(()=>{
    const a=annualMetrics(trackingYear);
    const entries=[["yearIncomeDelta","plannedIncome","comparableIncome"],["yearExpenseDelta","plannedExpense","comparableExpense"],["yearSavingDelta","plannedSaving","comparableSaving"]];
    return entries.every(([id,field,comparison])=>{
     const node=document.getElementById(id),samePeriod=sumMoney(a.active.map(m=>m[field])),allYear=sumMoney(a.months.map(m=>m[field]));
     return samePeriod===a[comparison]&&allYear===a[field]&&node.textContent.includes(euro(allYear))&&(!a.active.length||node.textContent.includes(euro(samePeriod)));
    })&&[...document.querySelectorAll(".tracking-month-row")].every((r,i)=>{
     const m=a.months[i],previous=a.months[i-1];
     const t=r.querySelector(".trend").textContent;
     return monthStatus(m)==="current"?t==="En cours":monthStatus(m)==="future"?t==="Prévision":!hasActualActivity(m)||!previous||!hasActualActivity(previous)?t==="—":t===formatSignedEuro(sumMoney([m.balance,-previous.balance]))||t==="0 €"&&m.balance===previous.balance;
    });
   });
   assert.ok(consistent,"Tracking comparable months and no misleading trend "+context);
  }
  if(depth.people){
   assert.ok(depth.people.length===2&&depth.people.every(p=>p.borders.every(v=>v>0)&&p.radius>0&&p.shadow!=="none"&&p.background!=="rgba(0, 0, 0, 0)"),"Individual account frames "+context);
   assert.deepEqual(depth.heroWeight,["800"],"Main balance hierarchy "+context);
  }
 }

 const header=await inner.evaluate(()=>{const h=document.querySelector(".dashboard-header"),b=h.querySelector(".brand"),n=h.querySelector(".tabs"),tools=h.querySelector(".topbar-cloud-tools"),toolbar=document.querySelector(".dashboard-toolbar"),title=document.querySelector("#dashboardPageTitle"),month=toolbar.querySelector(".month-nav"),add=[...toolbar.querySelectorAll("[data-add]")],fab=document.getElementById("mobileAddButton"),rect=e=>e.getBoundingClientRect(),visible=e=>e.getClientRects().length>0,inside=e=>{const r=rect(e);return r.left>=-1&&r.right<=innerWidth+1};
 return {title:title.textContent,headerFits:[b,tools,toolbar,title,month].every(inside),navInHeader:h.contains(n),navVisible:visible(n),actionsVisible:add.every(visible),actionsHidden:add.every(e=>!visible(e)),fabVisible:visible(fab),fabSize:[rect(fab).width,rect(fab).height],active:n.querySelector('[aria-current="page"]')?.dataset.tab,below:rect(toolbar).top>=rect(h).bottom-1};});
 assert.ok(header.headerFits&&header.navInHeader&&header.below&&header.active===id&&header.title===({overview:"Vue d’ensemble",categories:"Catégories",history:"Historique",tracking:"Suivi"})[id],JSON.stringify({width,theme,id,header}));
 assert.ok(width<=900?!header.navVisible&&header.actionsHidden&&header.fabVisible&&Math.min(...header.fabSize)>=43.99:header.navVisible&&header.actionsVisible&&!header.fabVisible,JSON.stringify({width,theme,id,header}));
 if(id==="categories"){
  const verifyDistribution=async(scope)=>{
   const check=await inner.evaluate(scope=>{
    const host=document.getElementById("categoryDistribution"),r=host.getBoundingClientRect();
    const controls=[...host.querySelectorAll(".bd-toolbar button,.bd-level button")].map(b=>{const box=b.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(b);const text=range.getBoundingClientRect();return {text:b.textContent,fit:box.left>=r.left-1&&box.right<=r.right+1&&text.left>=box.left-1&&text.right<=box.right+1&&range.getClientRects().length===1,height:box.height}});
    const parse=s=>Number(s.replace(/[^\d,−-]/g,"").replace("−","-").replace(",","."));
    const total=Number(host.dataset.plotTotal)/100;
    const track=host.querySelector(".bd-track-actual"),pieces=track?[...track.querySelectorAll(".bd-segment")]:[];
    const plotSum=pieces.reduce((s,p)=>s+Number(p.style.flexGrow),0)/100;
    const rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
    const geometryDetails=[...host.querySelectorAll(".sb-segmented-track")].map(t=>{const s=getComputedStyle(t),hero=getComputedStyle(document.querySelector("#overview .sb-allocation-rail")||t);return {gap:parseFloat(s.columnGap),height:parseFloat(s.height),heroGap:parseFloat(hero.columnGap),heroHeight:parseFloat(hero.height)}});
    const geometry=geometryDetails.length>0&&geometryDetails.every(g=>Math.abs(g.gap-rem*.1875)<.025&&Math.abs(g.height-rem*.75)<.025&&Math.abs(g.gap-g.heroGap)<.025&&Math.abs(g.height-g.heroHeight)<.025);
    const plotOK=scope==="saving"||Math.abs(total-plotSum)<.00001;
    const groups=metrics().savingGroups;
    const savingsOK=scope!=="saving"||host.querySelectorAll(".bd-saving-person").length===groups.length&&[...host.querySelectorAll(".bd-saving-person")].every((e,i)=>{
     const g=groups[i],t=e.querySelector(".bd-saving-track"),parts=[...t.querySelectorAll(".bd-segment")],real=parts.find(p=>!p.classList.contains("bd-saving-remainder")),expected=g.planned>0?Math.max(0,Math.min(100,g.actual/g.planned*100)):g.actual>0?100:0;
     return !!g&&Math.abs(Number(real?.style.flexGrow||0)-expected)<.0001&&Math.abs(parts.reduce((s,p)=>s+Number(p.style.flexGrow),0)-100)<.0001&&e.querySelector(".bd-saving-money strong").textContent===euro(g.actual);
    });
    const shares=[...host.querySelectorAll(".bd-legend-row")].map(row=>{const a=parse(row.querySelector(".bd-legend-amount").textContent),label=row.querySelector(".bd-legend-percent").textContent,p=total>0?a/total*100:0;return {label,expected:p,ok:total<=0||a<0?label==="—":p>0&&p<1?label==="< 1 %":Math.abs(parse(label)-p)<.051}});
    const title=host.querySelector(".bd-heading h2");
    const lum=s=>{const rgb=s.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4});return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};
    const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
    const active=[...host.querySelectorAll(".bd-toolbar button.is-active,.bd-level button.is-active")];
    return {controls,shares,geometry,geometryDetails,rem,plotOK,savingsOK,scope:host.dataset.distributionScope,titleContrast:ratio(getComputedStyle(title).color,getComputedStyle(host).backgroundColor),activeContrast:active.map(b=>ratio(getComputedStyle(b).color,getComputedStyle(b).backgroundColor)),familyIcons:host.querySelectorAll(".bd-family-icon svg").length,overflow:host.scrollWidth>host.clientWidth+1};
   },scope);
   assert.ok(check.scope===scope&&check.controls.every(c=>c.fit&&c.height>=43.99)&&check.shares.every(s=>s.ok)&&check.geometry&&check.plotOK&&check.savingsOK&&check.titleContrast>=4.5&&check.activeContrast.every(x=>x>=4.5)&&!check.overflow,JSON.stringify({width,theme,scope,check}));
   return check;
  };
  await frame.locator('[data-bd-scope="expense"]').click();await frame.locator('[data-bd-level="family"]').click();assert.ok((await verifyDistribution("expense")).familyIcons>0);
  await frame.locator('[data-bd-level="category"]').click();await verifyDistribution("expense");
  await frame.locator('[data-bd-scope="income"]').click();await verifyDistribution("income");
  await frame.locator('[data-bd-scope="saving"]').click();await verifyDistribution("saving");
  await frame.locator('[data-bd-scope="expense"]').click();await frame.locator('[data-bd-level="family"]').click();
 }if(id==="overview"){
 const amountFit=await inner.evaluate(({stress})=>{
  const elements=[...document.querySelectorAll("#overview .balance-card .balance,#overview .balance-person strong,#overview .kpi-value")].filter(e=>e.getClientRects().length);
  const check=()=>elements.map(e=>{
   const range=document.createRange();range.selectNodeContents(e);
   const r=e.getBoundingClientRect(),rects=[...range.getClientRects()].filter(b=>b.width>0);
   return {id:e.id,fit:rects.every(b=>b.left>=r.left-1&&b.right<=r.right+1)&&e.scrollWidth<=e.clientWidth+1};
  });
  fitOverviewAmounts();
  const actual=check(),saved=elements.map(e=>e.innerHTML);
  let large=[];
  if(stress){
   elements.forEach(e=>{e.textContent="−12\u202f345\u202f678,90 €"});
   fitOverviewAmounts();large=check();
   elements.forEach((e,i)=>{e.innerHTML=saved[i]});fitOverviewAmounts();
  }
  const main=document.querySelector(".balance-main").getBoundingClientRect(),people=document.querySelector(".balance-people").getBoundingClientRect();
  const separated=main.right<=people.left+1||main.bottom<=people.top+1;
  return {actual,large,separated};
 },{stress:[320,390,430,640,641,768,900,901,1024,1440].includes(width)});
 assert.ok(amountFit.separated&&amountFit.actual.length>0&&[...amountFit.actual,...amountFit.large].every(r=>r.fit),JSON.stringify({width,theme,amountFit}));
 if([320,390,430,768,901,1440].includes(width)&&dir)await frame.locator("#overview .hero-grid").screenshot({path:path.join(dir,theme+"-"+width+"-hero-fit.png"),animations:"disabled"});
 const accountLayout=await inner.evaluate(()=>[...document.querySelectorAll(".people .person")].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,scroll:e.scrollWidth,client:e.clientWidth}}));
 assert.ok(accountLayout.every(r=>r.left>=0&&r.right<=width+1&&r.scroll<=r.client+1),"Account card content fits at "+width);
 if(width<=640&&accountLayout.length===2)assert.ok(accountLayout[1].top>=accountLayout[0].bottom,"Accounts stack on narrow mobile");
 const headers=await inner.evaluate(()=>[...document.querySelectorAll("#overview .person-top")].filter(e=>e.getClientRects().length).map(e=>{
  const label=e.querySelector(".person-balance-label").getBoundingClientRect(),person=e.querySelector(".polish-person").getBoundingClientRect(),name=e.querySelector(".person-name").getBoundingClientRect(),avatar=e.querySelector(".avatar").getBoundingClientRect(),header=e.getBoundingClientRect();
  const cy=r=>r.top+r.height/2;
  return {aligned:Math.abs(cy(label)-cy(person))<1&&Math.abs(cy(name)-cy(avatar))<1,ordered:label.right<=person.left+.5&&person.right<=header.right+.5,compact:header.height<=Math.max(label.height,person.height)+1,height:header.height};
 }));
 assert.ok(headers.length>0&&headers.every(h=>h.aligned&&h.ordered&&h.compact),JSON.stringify({width,theme,headers}));
 if([320,390,430,768,1440].includes(width)&&dir)await frame.locator("#overview .people").screenshot({path:path.join(dir,theme+"-"+width+"-account-headers.png"),animations:"disabled"});
 const watch=await inner.evaluate(()=>{
  const all=visibleExpenseCategories().map(c=>{const actual=metrics().expMap[c.id]||0;return {...c,actual,pct:c.budget>0?actual/c.budget*100:actual>0?999:0}});const alerts=all.filter(c=>c.actual>0&&(c.pct>=75||c.budget===0));const expected=(alerts.length?alerts:all.filter(c=>c.actual>0)).sort((a,b)=>b.pct-a.pct).slice(0,6);
  const card=document.querySelector("#topCategories"),rows=[...card.querySelectorAll(".polish-alert-row")];
  const info=rows.map((r,i)=>{
   const c=expected[i],title=r.querySelector(".polish-alert-title"),label=title.querySelector("strong"),actual=title.querySelector(".polish-alert-actual"),meta=r.querySelector(".polish-alert-meta"),track=r.querySelector(".polish-progress-track"),fill=track?.querySelector("i");
   const rb=r.getBoundingClientRect(),tb=track?.getBoundingClientRect(),lb=label.getBoundingClientRect(),ab=actual.getBoundingClientRect(),mb=meta.getBoundingClientRect();
   const planned=c?.budget>0,over=planned&&c.actual>c.budget,rest=c?.budget-c?.actual,expectedWidth=planned?Math.min(100,Math.max(0,c.pct)):0;
   const expectedStatus=!planned?"Sans budget":over?"+"+euro(Math.abs(rest))+" · Dépassement":euro(rest)+" restant";
   const correct=!!c&&label.textContent===c.name&&actual.textContent===euro(c.actual)&&meta.firstElementChild.textContent===(planned?"Prévu "+euro(c.budget):"Aucun budget prévu")&&meta.lastElementChild.textContent===expectedStatus&&!!fill&&Math.abs(parseFloat(fill.style.width)-expectedWidth)<.00001&&fill.classList.contains("over")===over;
   return {correct,aligned:Math.abs(lb.left-rb.left)<1&&Math.abs(ab.right-rb.right)<1&&lb.right<=ab.left+1&&!!tb&&Math.abs(tb.left-rb.left)<1&&Math.abs(tb.right-rb.right)<1&&Math.max(lb.bottom,ab.bottom)<=tb.top+1&&tb.bottom<=mb.top+1&&!!label.querySelector(".sb-overview-icon svg"),fit:r.scrollWidth<=r.clientWidth+1,dot:!!r.querySelector(".polish-alert-dot")};
  });
  return {count:rows.length,expected:expected.length,info};
 });
 assert.ok(watch.count===watch.expected&&watch.count<=6&&watch.info.every(r=>r.correct&&r.aligned&&r.fit&&!r.dot),JSON.stringify({width,theme,watch}));
 if([320,390,430,768,1440].includes(width)&&dir)await frame.locator("#topCategories").screenshot({path:path.join(dir,theme+"-"+width+"-watch-list.png"),animations:"disabled"});
 if(width<=900){
  const nav=await inner.evaluate(()=>{const active=document.querySelector(".mobile-nav-item.is-active"),icon=active.querySelector(".mobile-nav-icon");return {color:getComputedStyle(icon).color,background:getComputedStyle(icon).backgroundColor}});
  assert.equal(nav.color,"rgb(255, 255, 255)");
  assert.equal(nav.background,"rgb(92, 41, 214)");
 }
 assert.equal(await frame.locator(".polish-assistant-mark path").getAttribute("d"),"M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2z");
 const launcher=frame.locator(".assistant-launcher"),panel=frame.locator("#assistantFloatingPanel");
 assert.ok(await launcher.isVisible());assert.ok(!(await panel.isVisible()));
 if([390,1440].includes(width)){
  const hero=frame.locator(".hero-grid"),before=await hero.boundingBox();
  await launcher.click();await panel.waitFor();
  const after=await hero.boundingBox();assert.equal(after.y,before.y,"Assistant must not shift dashboard");
  const bounds=await panel.boundingBox();assert.ok(bounds.width<=width&&bounds.height<=height);
  assert.equal(await frame.locator(".assistant-mobile-shade").isVisible(),width<=640);
  await frame.locator("#polishAssistantInput").fill("20 € chez McDonald’s");
  await snap(theme+"-"+width+"-assistant-open");
  await frame.getByRole("button",{name:"Réduire Smart Assistant"}).click();
  await launcher.click();assert.equal(await frame.locator("#polishAssistantInput").inputValue(),"20 € chez McDonald’s");
  await frame.locator("#polishAssistantInput").fill("");
  await frame.getByRole("button",{name:"Réduire Smart Assistant"}).click();
 }
 }if([320,390,430,768,1440].includes(width))await snap(theme+"-"+width+"-"+id);if(id==="history")assert.ok(await inner.evaluate(()=>[...document.querySelectorAll(".history-edit,.history-delete")].filter(e=>e.getClientRects().length).every(e=>{const box=e.getBoundingClientRect();return Math.min(box.width,box.height)>=43.99})), "44px history hit areas at "+width);if(id==="categories"&&width<=640){const rings=frame.locator(".bd-mobile-ring:visible");assert.equal(await rings.count(),1);assert.equal(await frame.locator(".bd-track:visible").count(),0);assert.equal(await inner.evaluate(()=>{const ring=document.querySelector(".bd-ring-chart"),segments=[...ring.querySelectorAll("[data-ring-start]")];return segments.length>0&&Math.abs(Number(segments[0].dataset.ringStart))<1e-8&&Math.abs(Number(segments.at(-1).dataset.ringEnd)-1)<1e-8&&segments.every((s,i)=>!i||Math.abs(Number(s.dataset.ringStart)-Number(segments[i-1].dataset.ringEnd))<1e-8)&&segments.every(s=>{const start=Number(s.dataset.ringStart),end=Number(s.dataset.ringEnd),trim=segments.length>1?Math.min((end-start)*.2,1.5/(2*Math.PI*76)):0;const [x,y]=s.querySelector("path").getAttribute("d").slice(1).split(" ").map(Number);return Math.abs(x-(100-76*Math.sin((start+trim)*2*Math.PI)))<.001&&Math.abs(y-(100-76*Math.cos((start+trim)*2*Math.PI)))<.001})}),true,"Ring keeps its logical start at 12, exact proportions and approved visual gaps");assert.ok(await inner.evaluate(()=>{const cards=[...document.querySelectorAll(".category-cards:not(.income-cards)>.cat-section")];return cards.length===3&&cards.slice(1).every((c,i)=>c.getBoundingClientRect().top-cards[i].getBoundingClientRect().bottom>=11)}),"Expense cards have regular gaps");await frame.locator('[data-bd-scope="income"]').click();assert.equal(await rings.count(),1);await snap(theme+"-"+width+"-income-ring");await frame.locator('[data-bd-scope="saving"]').click();assert.equal(await rings.count(),2);await snap(theme+"-"+width+"-saving-rings");await frame.locator('[data-bd-scope="expense"]').click();if(width===390){const seg=frame.locator(".bd-ring-segment:not(.bd-ring-remainder)").first();await seg.focus();await frame.locator(".sb-follow-tip.is-visible").waitFor();await page.keyboard.press("Enter");await frame.locator("#polishCategoryFilter button").waitFor();await frame.locator("#polishCategoryFilter button").click()}}if(id==="history"&&width<=640){const geometry=await inner.evaluate(()=>[...document.querySelectorAll("#history .history-row")].map(row=>{const icon=row.querySelector(".history-icon"),amount=row.querySelector(".history-amount"),actions=row.querySelector(".history-actions"),cy=e=>{const r=e.getBoundingClientRect();return r.top+r.height/2};return {title:row.querySelector(".history-title").textContent,icon:cy(icon),amount:cy(amount),actions:cy(actions),buttons:[...actions.querySelectorAll("button")].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]})}}));assert.ok(geometry.every(g=>Math.abs(g.icon-g.amount)<2&&Math.abs(g.icon-g.actions)<2&&g.buttons.every(([w,h])=>w>=43.99&&h>=43.99)),JSON.stringify({width,geometry}))}const measure=await inner.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,outside:[...document.querySelectorAll(".topbar *, .nav-row *, .view.active *")].filter(el=>el instanceof HTMLElement&&el.getClientRects().length&&el.getBoundingClientRect().right>innerWidth+2&&getComputedStyle(el).visibility!=="hidden").slice(0,12).map(el=>({cls:el.className,right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)}))}));assert.ok(measure.scroll<=measure.w+2,JSON.stringify({id,width,theme,...measure}))}
  await selectTab("overview");
  const layoutGeometry=()=>inner.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.right,r.top,r.width,r.height]};return {header:rect(".dashboard-header"),shell:rect(".shell").slice(0,4),brand:rect(".dashboard-header .brand"),tools:rect(".topbar-cloud-tools"),viewport:document.documentElement.clientWidth}});
  const before=await layoutGeometry();
  await frame.locator("#settingsBtn").click();await frame.locator("#settingsBackdrop.active").waitFor();
  assert.equal(await inner.evaluate(()=>document.activeElement?.id),"dashboardPageTitle");
  assert.equal(await frame.locator("#dashboardPageTitle").textContent(),"Paramètres");
  assert.equal(await frame.locator("#settingsBackdrop h2").count(),0);
  const after=await layoutGeometry();
  const stable=(a,b)=>a.viewport===b.viewport&&["header","shell","brand","tools"].every(key=>a[key].every((v,i)=>Math.abs(v-b[key][i])<1));
  assert.ok(stable(before,after),JSON.stringify({width,theme,before,after}));
  assert.equal(await frame.locator("#closeSettings").isVisible(),false);await frame.locator('[data-polish-settings="appearance"]').click();await frame.locator("#budgetTheme").selectOption("system");if([320,390,1440].includes(width))await snap(theme+"-"+width+"-settings");
  await selectTab("overview");const back=await layoutGeometry();assert.ok(stable(before,back),JSON.stringify({width,theme,before,back}));
  await selectTab("overview");
 }

 // The approved overview links are navigation only: they must not alter amounts.
 await page.setViewportSize({width:1440,height:900});await selectTab("overview");
 const beforeOverviewNavigation=await inner.evaluate(()=>JSON.stringify(metrics()));
 await frame.locator('.sb-list-link[data-sb-overview-tab="categories"]').click();
 await frame.locator("#categories.active").waitFor();
 await selectTab("overview");
 await frame.locator('.sb-list-link[data-sb-overview-tab="history"]').click();
 await frame.locator("#history.active").waitFor();
 await selectTab("overview");
 assert.equal(await inner.evaluate(()=>JSON.stringify(metrics())),beforeOverviewNavigation);
 await page.setViewportSize({width:390,height:844});await selectTab("overview");
 await frame.locator("#mobileAddButton").click();await frame.locator("#mobileQuickAdd.open").waitFor();
 assert.equal(await frame.locator("#mobileAddButton").getAttribute("aria-expanded"),"true");
 await page.keyboard.press("Escape");assert.equal(await frame.locator("#mobileAddButton").getAttribute("aria-expanded"),"false");
 for(const type of ["expense","income"]){
  await frame.locator("#mobileAddButton").click();
  await frame.locator('#mobileQuickAdd [data-add="'+type+'"]').click();
  await frame.locator("#modalBackdrop.open").waitFor();
  await frame.locator("#closeModal").click();
 }
 if(dir)await frame.locator(".dashboard-header").screenshot({path:path.join(dir,"mobile-dashboard-header.png"),animations:"disabled"});
 for(const calendarWidth of [320,390,430,641,768,900,901,1440]){
  await page.setViewportSize({width:calendarWidth,height:960});await selectTab("overview");
  await frame.locator('.month-wrap .custom-select-trigger').click();await frame.locator(".polish-month-grid").waitFor();
  assert.equal(await frame.locator(".polish-month-grid button").count(),12);
  const calendarBounds=await inner.evaluate(()=>{const r=document.getElementById('polishMonthCalendar').getBoundingClientRect();return {left:r.left,right:r.right,width:document.documentElement.clientWidth}});
  assert.ok(calendarBounds.left>=-1&&calendarBounds.right<=calendarBounds.width+1,JSON.stringify({calendarWidth,calendarBounds}));
  const controls=await inner.evaluate(()=>[...document.querySelectorAll(".polish-year button[data-year]")].map(b=>{const r=b.getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,right:r.right,font:parseFloat(getComputedStyle(b).fontSize)}}));
  assert.ok(controls.length===2&&controls.every(b=>b.width>=43.99&&b.height>=43.99&&b.left>=-1&&b.right<=calendarWidth+1&&b.font>=20),JSON.stringify({calendarWidth,controls}));
  const year=Number(await frame.locator(".polish-year strong").textContent());
  await frame.locator('.polish-year button[data-year="1"]').click();
  assert.equal(Number(await frame.locator(".polish-year strong").textContent()),year+1);
  await frame.locator('.polish-year button[data-year="-1"]').click();
  assert.equal(Number(await frame.locator(".polish-year strong").textContent()),year);
  if(dir)await frame.locator("#polishMonthCalendar").screenshot({path:path.join(dir,"calendar-"+calendarWidth+".png"),animations:"disabled"});
  if(calendarWidth===1440)await frame.locator('.polish-month-grid button[data-month="11"]').click();else await page.keyboard.press("Escape");
 }
 await selectTab("categories");await frame.locator("#categoryDistribution .bd-track-actual .bd-segment:not(.bd-remainder)").first().waitFor();assert.equal(await inner.evaluate(()=>{const t=document.querySelector(".bd-track-actual"),r=t.querySelector(".bd-remainder");return (!r||r===t.lastElementChild)&&Math.abs(parseFloat(getComputedStyle(t).columnGap)-parseFloat(getComputedStyle(document.documentElement).fontSize)*.1875)<.025}),true);assert.equal(await inner.evaluate(()=>{const actual=document.querySelector(".bd-real-total strong").textContent;const parse=s=>Number(s.replace(/[^\d,−-]/g,"").replace(",","."));return Math.abs(parse(actual)-metrics().expense)<.011}),true,"Actual expense total matches production metrics without double counting");await frame.locator("#categoryDistribution .bd-segment").first().hover();await frame.locator(".sb-follow-tip.is-visible").waitFor();await frame.locator("#categoryDistribution .bd-segment").first().click();await frame.locator("#polishCategoryFilter button").waitFor();await frame.locator("#polishCategoryFilter button").click();await frame.locator('[data-bd-scope="income"]').click();assert.equal(await frame.locator(".bd-level-placeholder").count(),0);await frame.locator(".bd-track-actual").waitFor();await frame.locator('[data-bd-scope="saving"]').click();assert.equal(await frame.locator(".bd-saving-person").count(),2);assert.equal(await frame.locator(".bd-level-placeholder").count(),0);await frame.locator(".bd-saving-person .bd-segment").first().hover();await frame.locator(".sb-follow-tip.is-visible").waitFor();await snap("dark-1440-saving");await frame.locator('[data-bd-scope="expense"]').click();await frame.locator("[data-progress-track]").first().hover();await frame.locator(".sb-follow-tip.is-visible").waitFor();assert.equal(await frame.locator("#subscriptionsOverview").count(),0);await frame.locator(".cat-section-menu-trigger").first().click();await frame.locator("[data-section-menu]:visible [data-bulk-action]").waitFor();await page.keyboard.press("Escape");
 await selectTab("history");await frame.locator(".polish-history-day").first().waitFor();await frame.locator(".history-edit").first().waitFor();await frame.locator(".history-delete").first().waitFor();assert.equal(await frame.locator(".history-actions summary").count(),0);await frame.locator("#polishFilterToggle").click();await frame.locator("#historySortFilter").selectOption("amount-desc");assert.equal(await frame.locator(".polish-history-day").count(),0);
 await selectTab("tracking");assert.equal(await inner.evaluate(()=>{const rows=[...document.querySelectorAll(".tracking-month-row")];const first=[...rows[0].querySelectorAll(".money")].map(e=>e.getBoundingClientRect().right);return rows.every(r=>[...r.querySelectorAll(".money")].every((e,i)=>Math.abs(e.getBoundingClientRect().right-first[i])<1))}),true);const chart=frame.locator("#trackingChart svg"),tip=frame.locator(".polish-chart-tip");
 const chartBox=await chart.boundingBox();
 const chartPoint=n=>({x:(54+828*n/11)/900*chartBox.width,y:chartBox.height/2});
 await chart.hover({position:chartPoint(0)});
 await tip.filter({hasText:"Janvier"}).filter({hasText:"Réel —"}).waitFor();
 await chart.hover({position:chartPoint(9)});
 await tip.filter({hasText:"Octobre"}).waitFor();
 await chart.evaluate((svg,x)=>svg.dispatchEvent(new PointerEvent("pointerdown",{clientX:svg.getBoundingClientRect().left+x,pointerType:"touch",buttons:1})),chartPoint(10).x);
 await tip.filter({hasText:"Novembre"}).filter({hasText:/1\s?638,95/}).waitFor();
 await chart.press("ArrowRight");
 await tip.filter({hasText:"Décembre"}).waitFor();
 assert.equal(await frame.locator(".tracking-month-row").count(),12);
 await frame.locator("#nextYear").click();
 await tip.filter({hasText:"Réel —"}).waitFor();
 await frame.locator("#prevYear").click();
 await page.setViewportSize({width:390,height:844});await selectTab("categories");
 await frame.locator('[data-category-details-toggle="rent"]').first().click();
 const rent=frame.locator('[data-category-row="rent"]');
 const tx=rent.locator("[data-inline-transaction]").first();
 const txid=await tx.getAttribute("data-inline-transaction");
 const beforeInline=await inner.evaluate(id=>({count:state.transactions.length,key:monthKey(state.selectedMonth),tx:transactionsForMonthKey(monthKey(state.selectedMonth)).find(t=>t.id===id),all:JSON.stringify(state.transactions)}),txid);
 await tx.click();await rent.locator(".rc2-inline-field input").fill("600,01");await rent.locator("[data-inline-save]").click();
 const afterInline=await inner.evaluate(({id,key})=>({count:state.transactions.length,tx:transactionsForMonthKey(key).find(t=>t.id===id),history:document.getElementById("historyList").textContent}),{id:txid,key:beforeInline.key});
 assert.equal(afterInline.count,beforeInline.count);assert.equal(afterInline.tx.amount,600.01);assert.equal(afterInline.tx.id,beforeInline.tx.id);for(const field of ["date","label","owner","category","type"])assert.equal(afterInline.tx[field],beforeInline.tx[field]);assert.ok(afterInline.history.includes("600,01"));
 await rent.locator(".rc2-pencil").click();await frame.locator("#categoryEditBackdrop.open").waitFor();assert.equal(await frame.locator("#categoryEditTitle").textContent(),"Modifier la catégorie");await frame.locator("#cancelCategoryEdit").click();
 await inner.evaluate(s=>{state.transactions=JSON.parse(s);saveState();render()},beforeInline.all);
 await inner.evaluate(()=>{
 const key=monthKey(state.selectedMonth),saved=cloneData(state.transactions),ctx=quickCategoryContext("rent","expense");
 if(ctx.planned<=0)throw Error("Missing rent budget");
 // Synthetic fixture: 40% actual, with unrelated category/month sentinels.
 state.transactions=state.transactions.filter(t=>!(t.type==="expense"&&t.category==="rent"));
 const manual={id:"rc2-quick-manual",type:"expense",category:"rent",amount:Math.round(ctx.planned*.4)/100,owner:"common",date:key+"-01"};
 state.transactions.push(manual);const before=JSON.stringify(manual);
 const other=[{id:"rc2-other-month",type:"expense",category:"rent",amount:19,owner:"common",date:"2099-01-01",adjustment:true,rc2QuickFill:true},{id:"rc2-other-category",type:"expense",category:"groceries",amount:17,owner:"common",date:key+"-01",adjustment:true,rc2QuickFill:true}];state.transactions.push(...other);const otherBefore=JSON.stringify(other);
 const partial=quickCategoryContext("rent","expense");
 if(!commitQuickCategory(partial,"align"))throw Error("Quick fill failed");
 const matched=quickCategoryContext("rent","expense");
 if(matched.current!==matched.planned||matched.fills.length!==1||JSON.stringify(state.transactions.find(t=>t.id===manual.id))!==before)throw Error("Quick fill altered manual entry");
 if(!commitQuickCategory(matched,"remove")||quickCategoryContext("rent","expense").current!==partial.current)throw Error("Reset removed manual entry");
 if(!commitQuickCategory(quickCategoryContext("rent","expense"),"align"))throw Error("Second quick fill failed");
 if(!commitQuickCategory(quickCategoryContext("rent","expense"),"remove")||quickCategoryContext("rent","expense").current!==partial.current||JSON.stringify(state.transactions.find(t=>t.id===manual.id))!==before)throw Error("Local reset failed");
 // Multiple fills: undo only the newest one; never erase earlier adjustments.
 if(!commitQuickCategory(quickCategoryContext("rent","expense"),"align"))throw Error("Third fill failed");
 const earlier=quickCategoryContext("rent","expense").fill,earlierBefore=JSON.stringify(earlier);
 manual.amount=Math.max(.01,Math.round(manual.amount*50)/100);
 if(!commitQuickCategory(quickCategoryContext("rent","expense"),"align"))throw Error("Fourth fill failed");
 const latest=quickCategoryContext("rent","expense").fill;
 if(latest.id===earlier.id||!commitQuickCategory(quickCategoryContext("rent","expense"),"remove"))throw Error("Latest fill reset failed");
 if(state.transactions.some(t=>t.id===latest.id)||JSON.stringify(state.transactions.find(t=>t.id===earlier.id))!==earlierBefore||JSON.stringify(other.map(x=>state.transactions.find(t=>t.id===x.id)))!==otherBefore)throw Error("Reset altered unrelated operations");
 state.transactions=saved;saveState();render();
 });
 await inner.evaluate(()=>{
 const key=monthKey(state.selectedMonth),root={id:"rc2-test-series",type:"expense",category:"rent",amount:50,date:key+"-01",owner:"common",scope:"forward",seriesId:"rc2-test-series",overrides:{},excludedMonths:[]};state.transactions.push(root);
 const t=transactionsForMonthKey(key).find(x=>x.sourceId===root.id);
 if(!applyInlineAmount(t.id,key,4501,JSON.stringify(t))||root.amount!==50||root.overrides[key].amount!==45.01||root.id!=="rc2-test-series")throw Error("Recurring amount isolation failed");
 state.transactions=state.transactions.filter(t=>t.id!==root.id);render();
 });
 for(const theme of ["light","dark"])for(const width of [390,1440]){
  await page.setViewportSize({width,height:width===390?844:960});await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await inner.waitForFunction(({width,theme})=>innerWidth===width&&document.documentElement.dataset.budgetTheme===theme,{width,theme});
  if(!(await rent.locator(".rc2-pencil").isVisible()))await rent.locator(".rc2-cat-head").click();
  assert.equal(await rent.locator(".rc2-pencil:visible").count(),1);assert.equal(await rent.locator(".rc2-quick:visible").count(),1);
  assert.ok(await rent.locator(".rc2-detail-tools").evaluate(el=>[...el.children].every(b=>{const r=b.getBoundingClientRect(),p=el.closest(".cat-details").getBoundingClientRect();return r.width>=43.99&&r.height>=43.99&&r.right<=p.right+1&&r.left>=p.left-1})));
  if(dir)await rent.screenshot({path:path.join(dir,theme+"-"+width+"-rc2-category-expanded.png"),animations:"disabled"});
  await rent.locator(".rc2-pencil").click();await frame.locator("#categoryEditBackdrop.open").waitFor();
  // Resolve the actual theme token on a visible element, not an amount button in a hidden dialog.
  const primary=await inner.evaluate(()=>{
   const save=document.getElementById("saveCategoryEdit"),probe=document.createElement("span");
   probe.style.color="var(--accent)";save.appendChild(probe);
   const result={expected:getComputedStyle(probe).color,background:getComputedStyle(save).backgroundColor,text:getComputedStyle(save).color,toast:getComputedStyle(document.getElementById("undoToast")).display};
   probe.remove();return result;
  });
  assert.equal(primary.background,primary.expected,"Primary action background: "+JSON.stringify(primary));
  assert.equal(primary.text,"rgb(255, 255, 255)","Primary action foreground: "+JSON.stringify(primary));
  assert.equal(primary.toast,"none","Toast must not overlap any open dialog: "+JSON.stringify(primary));
  if(dir)await snap(theme+"-"+width+"-rc2-category-editor");
  await frame.locator("#cancelCategoryEdit").click();
 }
 const originalQuick=await inner.evaluate(()=>cloneData(state.transactions));
 for(const theme of ["light","dark"])for(const width of [390,1440]){
  await page.setViewportSize({width,height:width===390?844:960});await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await inner.waitForFunction(({width,theme})=>innerWidth===width&&document.documentElement.dataset.budgetTheme===theme,{width,theme});
  await inner.evaluate(()=>{state.transactions=state.transactions.filter(t=>!(t.type==="expense"&&t.category==="rent"));render()});
  const quickBefore=await inner.evaluate(()=>quickCategoryContext("rent","expense"));
  assert.equal(quickBefore.current,0);assert.ok(quickBefore.planned>0);
  await rent.locator(".rc2-quick").click();assert.ok(await rent.locator(".rc2-quick").evaluate(b=>b.classList.contains("is-reset")));
  const filled=await inner.evaluate(()=>quickCategoryContext("rent","expense"));
  await rent.locator(".rc2-quick").click();await frame.locator("#rc2QuickBackdrop.open").waitFor();
  assert.equal(await frame.locator("#rc2QuickBackdrop .rc2-quick-choices button:visible").count(),2);
  assert.equal(await frame.locator("#rc2QuickRemoveFill").textContent(),"Réinitialiser");
  assert.equal(await frame.locator("#rc2QuickCancel").textContent(),"Annuler");
  // A mobile viewport is not a physical touch device. Test the invariant (contrast)
  // at all sizes, and the actual hover state on desktop with a freshly moved pointer.
  const close=frame.locator("#rc2QuickClose");
  const readClose=()=>close.evaluate(b=>{
   const style=getComputedStyle(b);
   const luma=s=>s.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   const lum=[luma(style.color),luma(style.backgroundColor)].sort((a,b)=>a-b);
   return {hover:b.matches(":hover"),focus:b.matches(":focus-visible"),text:style.color,background:style.backgroundColor,contrast:(lum[1]+.05)/(lum[0]+.05)};
  });
  assert.ok((await readClose()).contrast>=4.5,"Close contrast at rest "+theme+" "+width);
  if(dir)await snap(theme+"-"+width+"-rc2-quick-reset");
  await page.mouse.move(1,1);await close.hover();
  if(width===1440){
   await inner.waitForFunction(()=>document.getElementById("rc2QuickClose").matches(":hover"),null,{timeout:5000});
   await inner.waitForFunction(()=>{const s=getComputedStyle(document.getElementById("rc2QuickClose"));return s.color==="rgb(32, 33, 36)"&&s.backgroundColor==="rgb(244, 245, 241)"},null,{timeout:5000});
  }
  const hover=await readClose();
  assert.ok(hover.contrast>=4.5,"Close contrast under pointer "+JSON.stringify({theme,width,...hover}));
  if(hover.hover)assert.equal(hover.text,"rgb(32, 33, 36)","Dark glyph on hovered close");
  if(dir)await snap(theme+"-"+width+"-rc2-quick-reset-hover");
  await page.mouse.move(1,1);await page.keyboard.press("Tab");
  // Move focus explicitly via keyboard from Cancel (the opening focus target).
  await frame.locator("#rc2QuickCancel").focus();await page.keyboard.press("Shift+Tab");
  const focus=await readClose();assert.ok(focus.contrast>=4.5,"Close keyboard contrast "+JSON.stringify({theme,width,...focus}));
  await frame.locator("#rc2QuickCancel").click();assert.equal(await inner.evaluate(()=>quickCategoryContext("rent","expense").signature),filled.signature);
  await rent.locator(".rc2-quick").click();await frame.locator("#rc2QuickRemoveFill").click();
  assert.equal(await inner.evaluate(()=>quickCategoryContext("rent","expense").current),quickBefore.current);
  await inner.evaluate(s=>{state.transactions=cloneData(s);saveState();render()},originalQuick);
 }
 if(dir)await rent.screenshot({path:path.join(dir,"rc2-category-expanded.png"),animations:"disabled"});
 await selectTab("overview");assert.equal(await frame.locator("#quickThemeBtn svg").count(),1);assert.equal(await frame.locator(".polish-assistant-mark svg").count(),1);assert.match(await inner.evaluate(()=>getComputedStyle(document.querySelector(".balance-card")).backgroundImage),/^linear-gradient\(/,"Approved RC2 hero gradient");await frame.locator(".assistant-launcher").click();await frame.locator("#polishAssistantInput").fill("Le 12 novembre 2026, j’ai dépensé 28 € chez Lidl");await frame.locator("#polishAssistantForm button[type=submit]").click();await frame.locator("#polishAssistantResult").filter({hasText:"28,00"}).waitFor().catch(async error=>{console.log("Assistant historical expense result:",await frame.locator("#polishAssistantResult").textContent());throw error});await frame.locator("#polishAssistantResult").getByRole("button",{name:"Modifier"}).click();assert.equal(await frame.locator("#polishAssistantResult input[inputmode=decimal]").inputValue(),"28,00");assert.equal(await frame.locator("#polishAssistantResult input[type=date]").inputValue(),"2026-11-12");await frame.locator("#polishAssistantResult").getByRole("button",{name:"Annuler les modifications"}).click();await frame.locator("#polishAssistantResult").getByRole("button",{name:"Annuler",exact:true}).click();
 await frame.locator("#polishAssistantInput").fill("J’ai dépensé −5 €");await frame.locator("#polishAssistantForm button[type=submit]").click();await frame.locator("#polishAssistantResult").filter({hasText:"montant négatif"}).waitFor();assert.equal(await frame.locator("#polishAssistantResult button").count(),0);
 const batchInput=frame.locator("#polishAssistantInput"),batchResult=frame.locator("#polishAssistantResult");
 const batchBefore=await inner.evaluate(()=>cloneData(state.transactions));
 const batchCommand="J'ai dépensé 18,37 euros chez Lidl et j'ai reçu 28,43 euros de Léna";
 const proposeBatch=async()=>{await batchInput.fill(batchCommand);await frame.locator("#polishAssistantForm button[type=submit]").click();await batchResult.locator(".pilot-op").nth(1).waitFor();};
 const chooseBatch=async()=>{for(const card of await batchResult.locator(".pilot-op").all()){const select=card.locator("select[aria-label]");await card.getByRole("button",{name:"Modifier"}).click();const value=await select.locator("option").nth(1).getAttribute("value");assert.ok(value);await select.selectOption(value);await card.getByRole("button",{name:"Appliquer",exact:true}).click();}};
 await proposeBatch();
 assert.equal(await batchResult.locator(".pilot-op select[aria-label]").count(),2);
 const confirmBatch=batchResult.getByRole("button",{name:"Enregistrer les 2 opérations"});
 await chooseBatch();
 await batchResult.getByRole("button",{name:"Annuler",exact:true}).click();
 assert.deepEqual(await inner.evaluate(()=>state.transactions),batchBefore);
 await proposeBatch();await chooseBatch();await confirmBatch.click();
 await batchResult.filter({hasText:"2 opérations enregistrées"}).waitFor();
 const batchAfter=await inner.evaluate(()=>state.transactions);
 assert.equal(batchAfter.length,batchBefore.length+2);
 assert.deepEqual(batchAfter.slice(-2).map(t=>[t.type,t.amount]),[["expense",18.37],["income",28.43]]);
 await proposeBatch();await chooseBatch();await confirmBatch.click();
 await batchResult.filter({hasText:"Doublon possible"}).waitFor();
 assert.deepEqual(await inner.evaluate(()=>state.transactions),batchAfter);
 await inner.evaluate(s=>{state.transactions=s;render()},batchBefore);
 const contrast=colors=>{
  const luma=color=>color.match(/[\d.]+/g).slice(0,3).map(Number)
   .map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
   .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
  const [low,high]=colors.map(luma).sort((a,b)=>a-b);
  return (high+.05)/(low+.05);
 };
 for(const [theme,customColor] of [["dark","#000000"],["light","#FFFFFF"]]){
  await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await inner.waitForFunction(theme=>document.documentElement.dataset.budgetTheme===theme,theme);
  await inner.evaluate(customColor=>applyUserAppearance({color:"custom",font:"current",customColor}),customColor);
  await selectTab("tracking");
  const chartRatio=contrast(await inner.evaluate(()=>{
   const stroke=document.querySelector(".chart-real-line");
   const surface=stroke.closest(".card")||document.querySelector("#trackingChart");
   return [getComputedStyle(stroke).stroke,getComputedStyle(surface).backgroundColor];
  }));
  assert.ok(chartRatio>=3,theme+" tracking contrast: "+chartRatio);
  await selectTab("categories");
  const seriesRatio=contrast(await inner.evaluate(()=>{
   const stroke=document.querySelector(".bd-track-actual .bd-segment:not(.bd-remainder)");
   const track=stroke.closest(".bd-track-actual");
   return [getComputedStyle(stroke,"::before").backgroundColor,getComputedStyle(track).backgroundColor];
  }));
  assert.ok(seriesRatio>=3,theme+" category contrast: "+seriesRatio);
 }
 if(engine===chromium){
  await page.setViewportSize({width:390,height:844});
  await inner.waitForFunction(()=>innerWidth===390);
  await selectTab("history");
  const stress=await inner.evaluate(async()=>{
   historyFilterState.sort="newest";
   state.transactions=Array.from({length:5000},(_,i)=>({
    id:"test-"+i,bulkGroupId:"group-"+Math.floor(i/2),
    date:"2026-11-"+String(1+i%28).padStart(2,"0"),type:"expense",
    category:"groceries",owner:"common",amount:i%20===0?-.03:12.41,
    label:"Mouvement fictif très long ".repeat(6)+i
   }));
   const m=metrics(),entries=historyEntries(m);
   renderHistory(m,entries);
   const invalid=["{",JSON.stringify({state:{version:5,transactions:[null]}})];
   const imports=await Promise.allSettled(invalid.map(content=>readBackupFile(new File([content],"fixture.json"))));
   return {groups:entries.length,rows:document.querySelectorAll(".history-group").length,
    missing:entries.filter(e=>e.tx.length!==2||e.tx[0].date<e.tx[1].date).length,
    width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,imports:imports.map(r=>r.status)};
  });
  assert.ok(stress.scroll<=stress.client+1,JSON.stringify(stress));const {scroll,client,...result}=stress;assert.deepEqual(result,{groups:2500,rows:2500,missing:0,width:390,imports:["rejected","rejected"]});
 }
 const motionPage=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"no-preference"});t.after(()=>motionPage.close());
 const motionErrors=[];motionPage.on("pageerror",e=>motionErrors.push(e.message));
 await motionPage.goto(origin+"/demo/");
 const motionFrame=motionPage.frameLocator("iframe");
 await motionFrame.locator(".sb-logo-reveal").waitFor({state:"attached"});
 assert.equal(await motionFrame.locator(".sb-skeletons").count(),1);
 await motionFrame.locator("#sbBootScreen.sb-open").waitFor({state:"hidden",timeout:5000});
 const motionInner=motionPage.frames().find(f=>f.url().endsWith("/demo/app/index.html"));
 const amount=()=>motionInner.evaluate(()=>({shown:document.getElementById("balanceValue").textContent.replace(/[\s\u00a0\u202f€]/g,""),expected:metrics().balance.toFixed(2).replace(".",",")}));
 await motionInner.waitForFunction(()=>document.getElementById("balanceValue").textContent.replace(/[\s\u00a0\u202f€]/g,"")===metrics().balance.toFixed(2).replace(".",","),null,{timeout:3000});
 assert.equal((await amount()).shown,(await amount()).expected);
 await motionFrame.locator("#overview #recentTransactions").scrollIntoViewIfNeeded();
 await motionFrame.locator('[data-mobile-tab="categories"]').click();
 await motionFrame.locator("#categories.active").waitFor();
 await motionFrame.locator('[data-mobile-tab="tracking"]').click();await motionFrame.locator('[data-mobile-tab="overview"]').click();
 await motionFrame.locator("#overview.active").waitFor();
 await motionPage.emulateMedia({reducedMotion:"reduce"});
 assert.deepEqual(motionErrors,[]);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.goto(origin+"/");assert.equal(await page.evaluate(()=>localStorage.getItem("polish-sentinel")),"PARENT");
});
