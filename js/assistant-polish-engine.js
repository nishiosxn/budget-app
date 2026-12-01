/* Adapt the validated local parser to the Polish editors. */
(function(root){
 const months=["janvier","fevrier","mars","avril","mai","juin","juillet","aout","septembre","octobre","novembre","decembre"];
 const clarify=message=>({kind:"clarify",message});
 function parse(command,context,core=root.SmartBudgetAssistantCore){
  if(typeof command!=="string"||!core)return clarify("Le moteur local est indisponible.");
  let text=core.normalizeLanguage(command);
  if(!text||text.length>1600)return clarify("Saisis une demande courte.");
  if(/(?:[-−]\s*|\bmoins\s+)\d+(?:[,.]\d+)?\s*(?:€|euros?\b)/iu.test(text)){
   return clarify("Précise s’il s’agit d’un remboursement ou d’un ajustement. Ta demande contient un montant négatif.");
  }
  text=text.replace(/\d{1,3}(?: \d{3})+(?=(?:[,.]\d{1,2})?\s*(?:€|euros?\b))/giu,amount=>amount.replace(/ /g,""));
  const prefix=text.match(/^le (\d{1,2}) ([\p{L}]+)(?: (\d{4}))?,?\s+/iu);
  let date;
  if(prefix){
   const month=months.indexOf(prefix[2].toLowerCase().normalize("NFD").replace(/\p{M}/gu,""))+1;
   date=(prefix[3]||context.today.slice(0,4))+"-"+String(month).padStart(2,"0")+"-"+prefix[1].padStart(2,"0");
   text=text.slice(prefix[0].length);
   if(!month||!core.validDate(date)||date>context.today||/\b(?:hier|aujourd'hui)\b/iu.test(text)){
    return clarify("Indique une seule date passée ou celle d’aujourd’hui.");
   }
  }
  if(/\bvirement\b|\btransf[eé]r/i.test(text)&&!/\b(?:livret|compte [eé]pargne)\b/i.test(text)){
   return clarify("Les transferts entre comptes courants sont indisponibles. Un transfert vers un livret peut être préparé comme épargne.");
  }
  let parsed=core.quickCommand(text,context);
  const simpleIncome=text.match(/^j'ai reçu (\d{1,6}(?:[,.]\d{1,2})?)\s*(?:€|euros?)[.!?]?$/iu);
  if(!parsed&&simpleIncome){
   const [whole,fraction=""]=simpleIncome[1].split(/[,.]/);
   parsed=core.validateReview({kind:"draft",operations:[{
    kind:"income",categoryId:null,owner:context.actor,amountCents:Number(whole)*100+Number(fraction.padEnd(2,"0")),
    date:context.today,label:"Revenu",frequency:"once"
   }]},context);
  }
  const repeat=text.match(/\s+(?:chaque mois|tous les mois|par mois)[.!?]?$/iu);
  if(!parsed&&repeat&&!date){
   const single=core.quickCommand(text.slice(0,repeat.index),context);
   const op=single?.value?.operations?.[0];
   if(single?.ok&&single.value.operations.length===1&&["expense","income"].includes(op?.kind)){
    parsed=core.validateReview({kind:"draft",operations:[{...op,frequency:"monthly"}]},context);
   }
  }
  if(parsed?.ok&&parsed.value.kind==="clarify")return parsed.value;
  if(parsed?.ok&&parsed.value.kind==="categoryDraft"&&parsed.value.expenseCents==null&&!date){
   const result=core.validateCategoryDraft(parsed.value,context);
   if(result.ok)return result.value;
  }
  if(!parsed?.ok||parsed.value.kind!=="draft"||parsed.value.operations.length!==1){
   return clarify("Précise une seule opération, son montant en euros et sa catégorie si tu la connais.");
  }
  const op={...parsed.value.operations[0]};
  if(date){
   if(op.kind==="plan"||op.frequency!=="once")return clarify("Précise le mois du budget ou le départ de la récurrence.");
   op.date=date;
  }
  const result=core.validateReview({kind:"draft",operations:[op]},context);
  return result.ok?result.value:clarify("Vérifie le montant, la date et la catégorie proposée.");
 }
 root.SmartBudgetPolishAssistant=Object.freeze({parse});
})(globalThis);
