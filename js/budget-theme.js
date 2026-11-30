(()=>{
 const picker=document.getElementById("budgetTheme"),quick=document.getElementById("quickThemeBtn");
 const system=matchMedia("(prefers-color-scheme: dark)");
 const key="smart-budget:assistant-theme";
 function apply(){
  let choice="system";
  try{const saved=localStorage.getItem(key);if(["dark","light"].includes(saved))choice=saved}catch{}
  if(picker)picker.value=choice;
  const theme=choice==="system"?(system.matches?"dark":"light"):choice;
  document.documentElement.dataset.budgetTheme=theme;
  if(quick){const label=theme==="dark"?"Activer le thème clair":"Activer le thème sombre";quick.setAttribute("aria-label",label);quick.title=label;quick.setAttribute("aria-pressed",String(theme==="dark"));}
  if(picker&&typeof syncCustomSelect==="function")syncCustomSelect(picker);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme==="dark"?"#141414":"#f4f5f1");
 }
 picker?.addEventListener("change",()=>{try{localStorage.setItem(key,picker.value)}catch{}apply()});
 quick?.addEventListener("click",()=>{if(!picker)return;picker.value=document.documentElement.dataset.budgetTheme==="dark"?"light":"dark";picker.dispatchEvent(new Event("change",{bubbles:true}));});
 window.addEventListener("storage",e=>{if(e.key===key)apply()});
 system.addEventListener("change",apply);
 apply();
})();
