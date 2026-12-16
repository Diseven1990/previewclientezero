/* Cliente Zero — inbox tools, local progress and optional Portuguese voice notes. */
let inboxFilter="all",inboxQuery="",inboxState=null;
function syncInboxSession(){if(inboxState!==state){inboxState=state;inboxFilter="all";inboxQuery="";}}
function inboxIncoming(client){return client.messages.filter(m=>m.who==="client").length;}
function inboxRead(client){if(client){client.readIncoming=inboxIncoming(client);client.unread=false;}}
function unreadMessages(client,selectedId){
 if(client.id===selectedId||!client.unread)return 0;
 const total=inboxIncoming(client);
 if(Number.isInteger(client.readIncoming))return Math.max(1,total-client.readIncoming);
 let count=0;for(let i=client.messages.length-1;i>=0;i--){const m=client.messages[i];if(m.who==="player")break;if(m.who==="client")count++;}
 return Math.max(1,count);
}
const engagementSelect=selectClient;
selectClient=function(id){const before=getClient();if(before&&!showList)inboxRead(before);inboxRead(getClient(id));return engagementSelect(id);};
function inboxActionNeeded(c){
 if(!c.visible)return false;
 if(state.currentEvent?.clientId===c.id||careerReady(c))return true;
 if(c.status==="active"&&!c.pending&&c.waitingSince)return true;
 if(c.status==="won"&&!c.pending){const d=c.contentDelivery;return d?.status==="ready"||(d?.status==="reviewed"&&d.score!=="strong");}
 return false;
}
function inboxMatches(c,id){
 const q=inboxQuery.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const hay=(c.person+" "+c.company).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 if(q&&!hay.includes(q))return false;
 if(inboxFilter==="unread")return unreadMessages(c,id)>0;
 if(inboxFilter==="pending")return inboxActionNeeded(c);
 if(inboxFilter==="won")return c.status==="won";
 if(inboxFilter==="lost")return ["lost","not-closed","declined"].includes(c.status);
 return true;
}
function inboxControls(contacts,id){
 const filters=[["all","Todos",contacts.length],["unread","Não lidas",contacts.filter(c=>unreadMessages(c,id)>0).length],["pending","Por responder",contacts.filter(inboxActionNeeded).length],["won","Fechados",contacts.filter(c=>c.status==="won").length],["lost","Perdidos",contacts.filter(c=>["lost","not-closed","declined"].includes(c.status)).length]];
 return `<div class="inbox-tools"><div class="inbox-search"><svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none" stroke-width="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/></svg><input id="inbox-search" type="search" aria-label="Pesquisar cliente" placeholder="Pesquisar cliente…" value="${esc(inboxQuery)}" autocomplete="off"></div><div class="inbox-filters" role="group" aria-label="Filtrar conversas">${filters.map(([key,label,count])=>action("inbox-filter",`${label} <span>${count}</span>`,`data-filter="${key}" class="inbox-filter ${inboxFilter===key?"active":""}" aria-pressed="${inboxFilter===key}"`)).join("")}</div></div>`;
}
function inboxRows(contacts,id){const list=contacts.filter(c=>inboxMatches(c,id));return list.length?list.map(c=>conversationRow(c,id)).join(""):'<div class="inbox-empty">Nenhuma conversa corresponde à pesquisa.</div>';}
function updateInboxRows(){
 const nav=root.querySelector('nav[aria-label="Clientes"]');
 if(nav)nav.innerHTML=inboxRows(visibleClients(),showList?null:state.selected);
}
const czPerformanceKey="cliente-zero-performance-v1";
function currentPerformance(){
 const h=state.decisionHistory||[],reviews=clientReviews(),s=commercialSummary();
 return {difficulty:state.difficulty,clients:state.clients.filter(c=>c.visible).length,won:state.clients.filter(c=>c.status==="won").length,conversion:s.conversion,aligned:h.length?Math.round(100*h.filter(x=>x.isBest).length/h.length):null,stars:reviews.length?Math.round(10*reviews.reduce((n,r)=>n+r.rating,0)/reviews.length)/10:null,value:s.closed};
}
function capturePerformance(){
 if(!state?.finished||state.performanceRecorded)return;
 let previous=null;try{previous=JSON.parse(sessionStore.getItem(czPerformanceKey)||"null");}catch{}
 state.previousPerformance=previous;state.performanceRecorded=true;
 try{sessionStore.setItem(czPerformanceKey,JSON.stringify(currentPerformance()));}catch{}
 save();
}
const engagementFinish=finishGame;
finishGame=function(){engagementFinish();capturePerformance();render();};
function performanceComparison(){
 capturePerformance();
 const previous=state.previousPerformance,curr=currentPerformance();
 if(!previous)return '<section class="progress-comparison"><h2>A sua evolução</h2><p>Esta sessão é o seu ponto de partida. Termine outra simulação neste navegador para comparar os resultados.</p></section>';
 const metrics=[["Taxa de conversão","conversion","%",0],["Decisões alinhadas","aligned","%",0],["Avaliação média","stars","/5",1]];
 const fmt=(v,f,s)=>v==null?"—":Number(v).toLocaleString("pt-PT",{minimumFractionDigits:f,maximumFractionDigits:f})+s;
 return `<section class="progress-comparison"><h2>A sua evolução</h2><p>${previous.difficulty!==curr.difficulty?"A sessão anterior teve outro nível de dificuldade; compare os indicadores com esse contexto.":"Comparação com a última simulação concluída neste navegador."}</p><div class="compare-grid">${metrics.map(([label,key,suffix,precision])=>{const a=previous[key],b=curr[key],delta=a==null||b==null?null:b-a;return `<div class="compare-metric"><small>${label}</small><div><span>${fmt(a,precision,suffix)}</span><span aria-hidden="true">→</span><b>${fmt(b,precision,suffix)}</b></div>${delta===null?"":`<em class="${delta>0?"up":delta<0?"down":"same"}">${delta>0?"+":""}${delta.toLocaleString("pt-PT",{maximumFractionDigits:1})}${key==="stars"?"": " p.p."}</em>`}</div>`;}).join("")}</div><small>Registo local, sem conta de utilizador.</small></section>`;
}
function achievementSection(){
 const won=state.clients.filter(c=>c.status==="won"),reviews=clientReviews();
 const achievements=[
 ["✓","Primeiro cliente","Fechar o primeiro negócio",won.length>0],
 ["★","Reputação de excelência","Receber uma avaliação de cinco estrelas",reviews.some(r=>r.rating===5)],
 ["↗","Boa recomendação","Receber um contacto por recomendação",state.clients.some(c=>c.referredBy&&c.visible)],
 ["◎","Cliente fiel","Conquistar um projeto recorrente",state.clients.some(c=>c.returnAccepted)],
 ["▥","Olhar analítico","Analisar corretamente uma campanha",state.clients.some(c=>c.campaignResult?.aligned)]
 ];
 return `<section class="achievement-section"><h2>Conquistas profissionais <small>${achievements.filter(x=>x[3]).length}/${achievements.length}</small></h2><div class="achievement-grid">${achievements.map(([mark,title,description,done])=>`<div class="achievement ${done?"unlocked":"locked"}"><span aria-hidden="true">${mark}</span><b>${title}</b><small>${description}</small><em>${done?"Conquistado":"Por conquistar"}</em></div>`).join("")}</div></section>`;
}
function clientVoiceGender(client){
 const first=client.person.split(" ")[0];return typeof czFemaleNames!=="undefined"&&czFemaleNames.has(first)||["Marta","Inês"].includes(first)?"female":"male";
}
const recordedClientNotes = {
 female: [
  { file:"ines.mp3", seconds:5.808, text:"Olá, bom dia! Antes de avançarmos, gostava de perceber o que está incluído na proposta." },
  { file:"ines-prioridades.mp3", seconds:7.056, text:"Olá! Ainda estamos a afinar algumas ideias cá dentro. Podemos começar por alinhar o que é mais importante?" }
 ],
 male: [
  { file:"cristiano-briefing.mp3", seconds:7.248, text:"Olá, tudo bem? Antes de avançarmos, queria perceber que informações precisa da nossa parte." },
  { file:"cristiano.mp3", seconds:7.512, afterProposal:true, text:"Olá! Estive a ver a proposta. Antes de decidir, gostava de saber quando é que podíamos começar." }
 ]
};
function sessionVoiceClients(model) {
 const initialClients=model.clients.slice(0,model.config.baseClientCount ?? model.config.clientCount);
 const seed=initialClients.map(client=>client.id).join(":");
 const limit=(stableHash(seed+":voice-count")>>>16)%4;
 return initialClients.map(client=>({client, score:stableHash(seed+":"+client.id+":voice-order")}))
  .sort((a,b)=>a.score-b.score).slice(0,limit).map(entry=>entry.client);
}
function recordedVoiceMessageIndex(note,client){
 const messages=client.messages;
 const proposalIndex=messages.findIndex(message=>message.who==="player"&&
  (message.commercialProposal||/^(Proposta comercial:|Após rever as condições, confirmo a proposta comercial:)/.test(message.text)));
 if(note.afterProposal){
  if(proposalIndex<0)return -1;
  return messages.findIndex((message,index)=>index>proposalIndex&&message.proposalRevision===true);
 }
 const firstReply=messages.findIndex(message=>message.who==="player");
 if(firstReply<0||firstReply===proposalIndex)return -1;
 return messages.findIndex((message,index)=>index>firstReply&&(proposalIndex<0||index<proposalIndex)&&
  message.who==="client"&&!message.dialogueReminder&&!message.materialUpdate&&!message.attachments?.length&&
  !message.event&&!message.careerCampaign&&!message.careerCompetition&&!message.careerReturn&&!message.referral&&
  (client.closedAt==null||stamp(message.day,message.minute)<client.closedAt)&&
  !/vou procurar outra pessoa|avancei com outra pessoa|não conseguimos avançar/i.test(message.text));
}

function recordedClientNote(client) {
 const gender=clientVoiceGender(client);
 const selected=sessionVoiceClients(state).filter(candidate=>clientVoiceGender(candidate)===gender);
 const slot=selected.findIndex(candidate=>candidate.id===client.id);
 if(slot<0)return null;
 const notes=recordedClientNotes[gender];
 const offset=(stableHash(selected.map(candidate=>candidate.id).join(":")+":voice-clip")>>>16)%notes.length;
 const note=notes[(slot+offset)%notes.length];
 const messages=client.messages;
 const messageIndex=recordedVoiceMessageIndex(note,client);
 if(messageIndex<0)return null;
 const name=esc(client.person);
 const contour=[4,6,9,16,23,14,9,12,25,19,12,6,14,22,17,7,10,19,24,16,8,11,21,15,7,4];
 const bars=contour.map(height=>`<i style="--height:${height}px"></i>`).join("");
 const html=`<article class="bubble voice-bubble" aria-label="Mensagem de voz de ${name}">
  <div class="voice-note">
   <div class="voice-player">
    ${action("voice-toggle",'<span aria-hidden="true"></span>',`class="voice-play" aria-label="Reproduzir mensagem de ${name}"`)}
    <div class="voice-body">
     <div class="voice-track">
      <div class="voice-wave" aria-hidden="true">${bars}</div>
      <input class="voice-seek" type="range" min="0" max="${note.seconds}" value="0" step="0.05" aria-label="Posição da mensagem de voz">
     </div>
     <small class="voice-duration">${voiceTime(note.seconds)}</small>
    </div>
    <div class="voice-avatar" aria-hidden="true">${clientAvatar(client,"voice-photo")}</div>
   </div>
   <audio class="recorded-voice" hidden preload="none" src="assets/voice/${note.file}"></audio>
   <div class="voice-status" role="status"></div>
   <details class="voice-transcript"><summary>Ver transcrição</summary><p>${esc(note.text)}</p></details>
  </div>
  <time>${formatClock(messages[messageIndex].minute)}</time>
 </article>`;
 return {messageIndex,html};
}
function stopClientVoice(){
 document.querySelectorAll?.("audio.recorded-voice").forEach(audio=>audio.pause());
}


function voiceTime(seconds){
 const whole=Math.floor(seconds);
 return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,"0")}`;
}
function refreshVoicePlayer(audio){
 const note=audio.closest(".voice-note");
 if(!note)return;
 const player=note.querySelector(".voice-player");
 const button=note.querySelector(".voice-play");
 const seek=note.querySelector(".voice-seek");
 const duration=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:Number(seek.max);
 const position=Math.min(audio.currentTime,duration);
 const playing=!audio.paused&&!audio.ended;
 seek.max=duration;
 seek.value=position;
 seek.setAttribute("aria-valuetext",`${voiceTime(position)} de ${voiceTime(duration)}`);
 button.setAttribute("aria-label",playing?"Pausar mensagem de voz":"Reproduzir mensagem de voz");
 player.classList.toggle("playing",playing);
 note.querySelector(".voice-duration").textContent=voiceTime(position>0&&!audio.ended?position:duration);
 const bars=note.querySelectorAll(".voice-wave i");
 bars.forEach((bar,index)=>bar.classList.toggle("played",!audio.ended&&position/duration>(index+.5)/bars.length));
}
function toggleRecordedVoice(button){
 const note=button.closest(".voice-note");
 const audio=note?.querySelector("audio");
 if(!audio)return;
 if(!audio.paused){audio.pause();return;}
 stopClientVoice();
 note.querySelector(".voice-status").textContent="";
 if(audio.ended)audio.currentTime=0;
 audio.play().catch(error=>{
  if(error.name==="AbortError"||!audio.paused||!audio.isConnected)return;
  note.querySelector(".voice-status").textContent="Não foi possível reproduzir. Pode ler a transcrição.";
  refreshVoicePlayer(audio);
 });
}
function seekRecordedVoice(seek){
 const audio=seek.closest(".voice-note")?.querySelector("audio");
 if(!audio)return;
 audio.currentTime=Number(seek.value);
 refreshVoicePlayer(audio);
}
