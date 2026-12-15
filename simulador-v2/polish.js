/* Cliente Zero — final presentation and daily review, no external services. */
let polishToasts=[],polishToastSession=null,polishSoundContext=null,lastSoundAt=0;
simple=function(text){
 return String(text)
  .replace(/Antes de confirmar, preciso de validar entregáveis, materiais disponíveis e data exata\./gi,"Antes de confirmar, preciso de perceber os materiais disponíveis, as entregas e a data.")
  .replace(/entregáveis/gi,"materiais a entregar")
  .replace(/Como começarias\?/g,"Como começaria?")
  .replace(/Como gostarias de avançar\?/g,"Como gostaria de avançar?")
  .replace(/Podias explicar/g,"Pode explicar")
  .replace(/Podias esclarecer/g,"Pode esclarecer");
};
function polishSound(kind="notification"){
 if(!soundEnabled||typeof window==="undefined")return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  const now=Date.now();if(now-lastSoundAt<140)return;lastSoundAt=now;
  polishSoundContext??=new Audio();const audio=polishSoundContext;
  if(audio.state==="suspended")audio.resume().catch(()=>{});
  const tones=kind==="success"?[660,880]:[540];
  tones.forEach((freq,i)=>{const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+i*.10;
   o.type="sine";o.frequency.value=freq;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.035,at+.018);g.gain.exponentialRampToValueAtTime(.0001,at+.14);o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+.16);});
 }catch{}
}
playSystemSound=polishSound;
function soundToggleButton(){
 return action("sound",`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/>${soundEnabled?'<path d="M16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12"/>':'<path d="m16 10 5 5m0-5-5 5"/>'}</svg><span class="sound-label">${soundEnabled?"Som ligado":"Sem som"}</span>`,`class="sound-toggle" aria-pressed="${soundEnabled}" aria-label="${soundEnabled?"Desativar":"Ativar"} sons" title="${soundEnabled?"Desativar":"Ativar"} sons"`);
}
const polishCoreNotification=pushNotification;
pushNotification=function(client,text,target=null){
 polishCoreNotification(client,text,target);
 if(!state||state.finished)return;
 if(polishToastSession!==state){polishToastSession=state;polishToasts=[];}
 const key=/projeto fechado|aprovou o conteúdo|nova oportunidade|novo contacto|cancelou|desistiu|negociação terminada|imprevisto|lembrete|respondeu|enviou as fotografias|enviou o acesso/i;
 const last=client.messages?.at(-1);
 const hasMessage=last?.who==="client";
 if(!hasMessage&&!key.test(text))return;
 const good=/fechado|aprovou|nova oportunidade/i.test(text),bad=/cancelou|desistiu|negociação terminada/i.test(text);
 const title=good?(/fechado/i.test(text)?"Negócio fechado":/aprovou/i.test(text)?"Conteúdo aprovado":"Nova oportunidade"):bad?"Negociação terminada":/novo contacto/i.test(text)?"Novo contacto":/imprevisto/i.test(text)?"Novo imprevisto":/lembrete/i.test(text)?"Lembrete":"Nova mensagem";
 const preview=String(hasMessage?last.text:text).replace(/\s+/g," ").trim();
 const fingerprint=client.id+":"+title+":"+preview;
 if(polishToasts.some(t=>t.fingerprint===fingerprint&&t.expires>Date.now()))return;
 // Replace an older banner from the same conversation instead of stacking duplicates.
 polishToasts=polishToasts.filter(t=>t.clientId!==client.id);
 polishToasts.unshift({id:String(Date.now())+"-"+client.id,clientId:client.id,title,preview,messageDay:hasMessage?last.day:null,messageMinute:hasMessage?last.minute:null,messageText:hasMessage?last.text:null,fingerprint,kind:good?"success":bad?"danger":"info",expires:Date.now()+4200});
 polishToasts=polishToasts.slice(0,2);
 if(good)polishSound("success");
};
function polishToastMarkup(){
 if(polishToastSession!==state||!state||state.finished)return "";
 polishToasts=polishToasts.filter(t=>t.expires>Date.now());
 if(!polishToasts.length)return "";
 return `<aside class="polish-toasts" role="status" aria-live="polite">${polishToasts.map(t=>{const client=getClient(t.clientId);if(!client)return "";return `<button type="button" class="polish-toast message-banner ${t.kind}" data-act="toast-open" data-toast-id="${esc(t.id)}" aria-label="Abrir mensagem de ${esc(client.person)}"><span class="toast-avatar">${clientAvatar(client)}<span class="toast-avatar-mark" aria-hidden="true">${t.kind==="success"?"✓":t.kind==="danger"?"!":"●"}</span></span><span class="toast-content"><span class="toast-top"><small>CLIENTE ZERO · ${esc(t.title)}</small><span>agora</span></span><b>${esc(client.person)}</b><small class="toast-company">${esc(client.company)}</small><span class="toast-preview">${esc(t.preview.length>145?t.preview.slice(0,142)+"…":t.preview)}</span></span></button>`;}).join("")}</aside>`;

}
function scheduleToastExpiry(){
 if(!polishToasts.length||typeof root.querySelectorAll!=="function")return;
 for(const t of polishToasts){
  const element=[...root.querySelectorAll('[data-toast-id]')].find(x=>x.dataset.toastId===t.id);
  if(element)setTimeout(()=>{if(element.isConnected)element.remove();},Math.max(0,t.expires-Date.now()));
 }
}
function outstandingAtDayEnd(){
 return state.clients.filter(c=>c.visible&&!["lost","not-closed","declined","unseen","unfinished"].includes(c.status)&&((c.status==="active"&&c.waitingSince&&!c.pending)||careerReady(c)||state.currentEvent?.clientId===c.id||(c.status==="won"&&c.contentDelivery?.status==="ready")||(c.status==="won"&&c.contentDelivery?.status==="reviewed"&&c.contentDelivery.score!=="strong"))).length;
}
function dailyFigures(day,tasks){
 const list=state.clients;
 const closed=list.filter(c=>Number.isFinite(c.closedAt)&&stampDay(c.closedAt)===day);
 const repeat=list.filter(c=>c.returnAccepted&&c.returnAcceptedDay===day);
 return {messages:list.reduce((n,c)=>n+c.messages.filter(m=>m.who==="player"&&m.day===day).length,0),closed:closed.length+repeat.length,amount:closed.reduce((n,c)=>n+(Number.isFinite(c.proposalAmount)?c.proposalAmount:0),0)+repeat.reduce((n,c)=>n+(c.returnAmount||0),0),tasks:tasks??outstandingAtDayEnd()};
}
const polishCareerResponse=respondCareer;
respondCareer=function(index,id=state.selected){
 const client=getClient(id),day=state.day,wasReturn=client?.careerTask?.type==="return";
 const old=client?.returnAccepted;polishCareerResponse(index,id);
 if(wasReturn&&!old&&client.returnAccepted){client.returnAcceptedDay=day;if(state.dayReview?.day===day&&state.dayReview.summary)state.dayReview.summary=dailyFigures(day,state.dayReview.summary.tasks);save();render();}
};
const polishEndDay=endDay;
endDay=function(){
 if(!state||state.finished||state.dayReview)return;
 const day=state.day,tasks=outstandingAtDayEnd();
 polishEndDay();
 if(state.dayReview?.day===day){state.dayReview.summary=dailyFigures(day,tasks);save();render();}
};
const polishAddMinutes=addMinutes;
addMinutes=function(minutes){
 if(!state||state.finished||state.dayReview)return;
 const day=state.day,crosses=state.minute+minutes>END_MINUTE;
 if(crosses&&day===state.config.totalDays){state.minute=END_MINUTE;deliverTimeline();return endDay();}
 const willReview=crosses&&day<state.config.totalDays;
 const tasks=willReview?outstandingAtDayEnd():0;
 if(willReview)recordEndOfDayFeedback(day);
 polishAddMinutes(minutes);
 if(willReview&&!state.finished&&state.day>day){
  state.dayReview={day,items:state.dailyFeedback.filter(f=>f.day===day),activityCount:0,finishAfter:false,summary:dailyFigures(day,tasks)};
  state.dayReview.activityCount=state.dayReview.summary.messages;save();
 }
};
function polishDailyReview(){
 const r=state.dayReview,f=r.summary||dailyFigures(r.day);
 const next=state.day>r.day;
 const note=r.items[0]?.lesson||(f.messages?"As suas decisões contribuíram para o desenvolvimento das oportunidades.":"Não foram enviadas respostas nesta jornada.");
 return `<section class="page day-review final-day-card"><small class="eyebrow">FECHO DO DIA ${r.day}</small><h1>O seu dia em números</h1><p class="daily-lead">Dia ${r.day} de ${state.config.totalDays} · Balanço da jornada</p><div class="daily-grid">${[["Mensagens enviadas",f.messages,"neutral"],["Negócios fechados",f.closed,"good"],["Valor contratado",formatEuro(f.amount),"good"],["Tarefas por responder",f.tasks,"warn"]].map(([label,value,tone])=>`<div class="daily-stat ${tone}"><b>${value}</b><small>${label}</small></div>`).join("")}</div><div class="day-reflection"><small>REFLEXÃO DO DIA</small><p>${esc(note)}</p></div>${next?`<div class="day-transition"><span>Dia ${r.day} concluído</span><b>Dia ${state.day} · ${formatClock()}</b><small>Começa uma nova jornada de trabalho</small></div>`:""}${action("review",r.finishAfter?"Ver resultado final":`Avançar para o dia ${state.day}`,'class="primary daily-continue"')}</section>`;
}
function finalRecognition(){
 const p=careerProfile(),s=commercialSummary(),clients=state.clients.filter(c=>c.status==="won").length,reviews=clientReviews();
 const evaluated=state.decisionHistory||[],aligned=evaluated.length?Math.round(100*evaluated.filter(x=>x.isBest).length/evaluated.length)+"%":"—";
 const average=reviews.length?(reviews.reduce((n,r)=>n+r.rating,0)/reviews.length).toLocaleString("pt-PT",{minimumFractionDigits:1,maximumFractionDigits:1}):"—";
 return `<div class="recognition"><div class="recognition-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5h8v6a4 4 0 0 1-8 0ZM8 7H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v4m-4 0h8"/></svg></div><small>SIMULAÇÃO CONCLUÍDA</small><h2>${esc(p.name==="Perfil em construção"?"A sua experiência profissional":p.name)}</h2><p>${esc(p.description)}</p><div class="recognition-stats"><div><b>${clients}/${state.clients.length}</b><small>Clientes conquistados</small></div><div><b>${average}${reviews.length?"/5":""}</b><small>Avaliação média</small></div><div><b>${formatEuro(s.closed)}</b><small>Valor contratado</small></div><div><b>${aligned}</b><small>Decisões alinhadas</small></div></div></div>`;
}
