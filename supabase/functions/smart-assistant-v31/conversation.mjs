/* V3.1 native conversation: deterministic, read-only and fail-closed.
 * Never derives authorization or financial writes from conversation history. */
const correction=/^(?:non\b|corrige\b|rectifie\b|modifie\b|remplace\b|finalement\b|je voulais dire\b|plut[oô]t\b)/iu;
const normalize=s=>s.trim().replace(/’/g,"'").replace(/\s+/g," ").replace(/[.!?]$/,"");
const amount="(\\d{1,6}(?:[,.]\\d{1,2})?)\\s*(?:€|euros?)";
const date="(avant-hier|hier|aujourd'hui|\\d{4}-\\d{2}-\\d{2})";
const missing=/^j'ai (?:dépensé|payé|réglé) chez ([\p{L}][\p{L}\p{M}' &.-]{0,59})$/iu;
const short=new RegExp("^(?:"+amount+"|"+date+")$","iu");
const exactAmount=new RegExp("^"+amount+"$","iu");
const exactDate=new RegExp("^"+date+"$","iu");
const edit=new RegExp("^(?:"+amount+"(?:\\s*,?\\s*(?:et\\s+)?(?:c'était\\s+)?"+date+")?|"+date+")$","iu");
const cents=s=>{const [w,d=""]=s.replace(",",".").split(".");return Number(w)*100+Number(d.padEnd(2,"0"))};
function resolveDate(s,today){
 if(/^\d{4}-/.test(s))return s;
 const d=new Date(today+"T12:00:00Z");
 d.setUTCDate(d.getUTCDate()-(s==="hier"?1:s==="avant-hier"?2:0));
 return d.toISOString().slice(0,10);
}
export function localConversation(command,ctx,history,core){
 const t=normalize(core.normalizeLanguage(command)),last=history.at(-1),prior=history.slice().reverse().find(x=>x.result.kind==="draft");
 const say=message=>core.validateResult({kind:"clarify",message},ctx);
 const isCorrection=correction.test(t),isReply=last?.result.kind==="clarify"&&short.test(t);
 if(isCorrection||isReply){
  const payload=isCorrection?t.replace(correction,"").replace(/^[,:\s]+/,"").replace(/^(?:le montant (?:à|est de) |c'était )/iu,""):t;
  if(prior){
   if(prior.result.operations.length!==1)return say("Plusieurs opérations sont proposées. Précise la modification avec une demande complète ou utilise Modifier sur la carte concernée.");
   const m=payload.match(edit);
   if(!m)return say("Précise le nouveau montant en euros ou la date (hier, aujourd’hui ou AAAA-MM-JJ). La proposition précédente n’a pas été enregistrée.");
   const old=prior.result.operations[0],op={...old};
   if(m[1])op.amountCents=cents(m[1]);
   const when=m[2]||m[3];
   if(when){if(op.kind==="plan")return say("Pour changer le mois du budget, utilise Modifier ou formule une demande complète.");op.date=resolveDate(when.toLowerCase(),ctx.today)}
   const checked=core.validateReview({kind:"draft",operations:[op]},ctx);
   return checked.ok?checked:say("Cette correction n’est pas valide pour la catégorie, le montant ou la date. Précise ta demande.");
  }
  const unanswered=history.find(x=>x.result.kind==="clarify"&&missing.test(normalize(core.normalizeLanguage(x.command))));
  const m=payload.match(exactAmount);
  if(unanswered&&m){
   const store=normalize(core.normalizeLanguage(unanswered.command)).match(missing)[1];
   const reconstructed="J'ai dépensé "+m[1]+" euros chez "+store;
   return core.quickCommand(reconstructed,ctx)||say("Je ne peux pas identifier cette dépense. Indique le montant et le magasin dans la même demande.");
  }
  return say("Je n’ai pas de proposition modifiable pour cette précision. Reformule la demande complète.");
 }
 if(missing.test(t))return say("Quel montant as-tu dépensé ? Indique-le en euros.");
 return null;
}
