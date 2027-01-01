/* Adapt the validated local parser to the Polish editors. */
(function(root){
 const months=["janvier","fevrier","mars","avril","mai","juin","juillet","aout","septembre","octobre","novembre","decembre"];
 const clarify=message=>({kind:"clarify",message});
 function parse(command,context,core=root.SmartBudgetAssistantCore,allowBatch=false){
  if(typeof command!=="string"||!core)return clarify("Le moteur local est indisponible.");
  let text=core.normalizeLanguage(command).replace(/^(?:ok(?:ay)?|d'accord)[,.:!]?\s+(?=j'ai\s)/iu, "");
  text=text.replace(/^\s*(?:(?:peux-tu|pourrais-tu|tu peux)\s+)?(?:noter|enregistrer)\s+(?:que\s+)?(?=j'ai\s)/iu,"").replace(/\s*,?\s+s'il te plaît[.!?]?$/iu,"");
  if(!text||text.length>1600)return clarify("Saisis une demande courte.");
  if(/(?:[-−]\s*|\bmoins\s+)\d+(?:[,.]\d+)?\s*(?:€|euros?\b)/iu.test(text)){
   return clarify("Précise s’il s’agit d’un remboursement ou d’un ajustement. Ta demande contient un montant négatif.");
  }
  text=text.replace(/\d{1,3}(?: \d{3})+(?=(?:[,.]\d{1,2})?\s*(?:€|euros?\b))/giu,amount=>amount.replace(/ /g,""));
  const normalized=core.normalizeCategory(text);
  const period=normalized.match(/^(?:combien (?:me )?reste t il (?:pour |en |dans )|quel est le budget restant (?:pour |de ))(.+?) (ce mois ci|le mois dernier)$/);
  if(period)text="combien ai-je dépensé en "+period[1].replace(/^(?:les|des|la|le)\s+/,"")+" "+period[2];
  const comparison=normalized.match(/^compare (?:mes |les )?depenses (?:de )?ce mois ci (?:avec|et) (?:celles du |le )mois dernier$/);
  if(comparison){
   const month=context.today.slice(0,7),d=new Date(month+"-01T00:00:00Z");d.setUTCMonth(d.getUTCMonth()-1);
   const checked=core.validateResult({kind:"query",query:"comparison",month,compareMonth:d.toISOString().slice(0,7),categoryId:null,owner:null},context);
   return checked.ok?checked.value:clarify("Période indisponible.");
  }
  const explicitDate=/\ble\s+(?:(\d{1,2})\s+(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)(?:\s+(\d{4}))?|(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?)(?![\p{L}\d/])/giu;
  const relativeDate=/\b(?:avant-hier|hier|aujourd'hui|il y a (\d{1,4}) jours?)\b/giu;
  // Split only explicit independent movements; never guess a shared date.
  if(allowBatch){
   const parts=text.split(/(?:[,;]\s*|[.!?]\s+|\s+(?:et puis|puis|ensuite|et)\s+)(?=(?:j['’]ai\s+|(?:payé|paye|dépensé|depense|reçu|recu|acheté|achete)\s+))/iu);
   if(parts.length>1 && parts.every(part=>/\d+(?:[,.]\d+)?\s*(?:€|euros?\b)/iu.test(part)) && parts.some(part=>[...part.matchAll(explicitDate),...part.matchAll(relativeDate)].length)){
    // A leading date can scope the entire sentence; never assign it only to the first movement.
    if(/^(?:avant-hier|hier|aujourd'hui|il y a \d{1,4} jours?|le \d{1,2}(?:\/|\s+))/iu.test(text)&&parts.some(part=>![...part.matchAll(explicitDate),...part.matchAll(relativeDate)].length))return clarify("Précise la date de chaque opération séparément.");
    if(parts.length>8)return clarify("Limite la demande à huit opérations.");
    const operations=[];
    for(const part of parts){
     const clause=part.replace(/^(?=(?:payé|paye|dépensé|depense|reçu|recu|acheté|achete)\s+)/iu,"J'ai ");
     const result=parse(clause,context,core,false);
     const op=result.kind==="draft"&&result.operations.length===1?result.operations[0]:null;
     if(!op||!["expense","income"].includes(op.kind)||op.frequency!=="once")return clarify("Précise chaque opération et sa date séparément. Aucune opération proposée.");
     operations.push(op);
    }
    const batch=core.validateReview({kind:"draft",operations},context);
    return batch.ok?batch.value:clarify("Lot invalide.");
   }
  }
  const dates=[...text.matchAll(explicitDate)];
  const relatives=[...text.matchAll(relativeDate)];
  if(dates.length+relatives.length>1)return clarify("Indique une seule date pour cette opération.");
  if(dates.some(match=>/^\s+(?:dernier|dernière|prochain|prochaine)\b/iu.test(text.slice(match.index+match[0].length)))){
   return clarify("Précise l'année de la date pour cette opération.");
  }
  let date;
  const explicit=dates[0];
  const relative=relatives[0];
  if(explicit){
   const [,day,month,year,numericDay,numericMonth,numericYear]=explicit;
   const monthNumber=month
    ?months.indexOf(month.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase())+1
    :Number(numericMonth);
   date=(year||numericYear||context.today.slice(0,4))+"-"+String(monthNumber).padStart(2,"0")+"-"+(day||numericDay).padStart(2,"0");
  }else if(relative?.[1]){
   const target=new Date(context.today+"T00:00:00Z");
   target.setUTCDate(target.getUTCDate()-Number(relative[1]));
   date=target.toISOString().slice(0,10);
  }
  if(date){
   if(!core.validDate(date)||date>context.today)return clarify("Indique une date passée ou celle d'aujourd'hui.");
   const match=explicit||relative;
   const before=text.slice(0,match.index).trimEnd().replace(/[,;:]$/u,"");
   const after=text.slice(match.index+match[0].length).trimStart().replace(/^[,;:]\s*/u,"");
   text=[before,after].filter(Boolean).join(" ").replace(/\s+([.!?]$)/u,"$1");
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
  if(!parsed&&repeat){
   const single=core.quickCommand(text.slice(0,repeat.index),context);
   const op=single?.value?.operations?.[0];
   if(single?.ok&&single.value.operations.length===1&&["expense","income"].includes(op?.kind)){
    parsed=core.validateReview({kind:"draft",operations:[{...op,frequency:"monthly"}]},context);
   }
  }
  if(allowBatch&&parsed?.ok&&parsed.value.kind==="draft"&&parsed.value.operations.length>1){
   if(dates.length||relatives.length||parsed.value.operations.some(op=>!["expense","income"].includes(op.kind)||op.frequency!=="once"))return clarify("Précise séparément les dates, budgets et récurrences.");
   const batch=core.validateReview(parsed.value,context);
   return batch.ok?batch.value:clarify("Lot invalide.");
  }
  if(parsed?.ok&&["clarify","answer","query"].includes(parsed.value.kind)){
   if(date)return clarify("Précise le mois à consulter.");
   if(parsed.value.kind!=="query")return parsed.value;
   const checked=core.validateResult(parsed.value,context);
   return checked.ok?checked.value:clarify("Consultation invalide.");
  }
  if(parsed?.ok&&parsed.value.kind==="categoryDraft"&&parsed.value.expenseCents==null&&!date){
   const result=core.validateCategoryDraft(parsed.value,context);
   if(result.ok)return result.value;
  }
  if(!parsed?.ok||parsed.value.kind!=="draft"||parsed.value.operations.length!==1){
   return clarify("Précise une seule opération, son montant en euros et sa catégorie si tu la connais.");
  }
  const op={...parsed.value.operations[0]};
  if(date){
   if(op.kind==="plan")return clarify("Précise le mois du budget.");
   op.date=date;
  }
  const result=core.validateReview({kind:"draft",operations:[op]},context);
  return result.ok?result.value:clarify("Vérifie le montant, la date et la catégorie proposée.");
 }
 root.SmartBudgetPolishAssistant=Object.freeze({parse});
})(globalThis);
