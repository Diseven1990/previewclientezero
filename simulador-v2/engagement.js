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
/* Voice notes: use only identifiable local pt-PT voices, never send transcript to a service. */
let playingVoice=null,voiceUtterance=null;
const voiceFemaleNames=/\b(joana|catarina|raquel|in[eê]s|am[aá]lia|maria|filipa|francisca|female|feminina|helena|teresa|sofia)\b/i;
const voiceMaleNames=/\b(duarte|afonso|cristiano|gon[cç]alo|jo[aã]o|miguel|tiago|pedro|male|masculin[oa]|ricardo|bruno|luis|lu[ií]s)\b/i;
function clientVoiceGender(client){
 const first=client.person.split(" ")[0];return typeof czFemaleNames!=="undefined"&&czFemaleNames.has(first)||["Marta","Inês"].includes(first)?"female":"male";
}
const recordedClientNotes = {
 female: { file:"ines.mp3", text:"Olá, bom dia! Antes de avançarmos, gostava de perceber o que está incluído na proposta." },
 male: { file:"cristiano.mp3", text:"Olá! Estive a ver a proposta. Antes de decidir, gostava de saber quando é que podíamos começar." }
};
function recordedClientNote(client) {
 const gender=clientVoiceGender(client);
 const messages=client.messages;
 const proposalIndex=messages.findIndex(m=>m.who==="player"&&/^(Proposta comercial:|Após rever as condições, confirmo a proposta comercial:)/.test(m.text));
 const messageIndex=gender==="female"
  ? messages.findIndex(m=>m.who==="client")
  : proposalIndex<0 ? -1 : messages.findIndex((m,i)=>i>proposalIndex&&m.who==="client");
 if(messageIndex<0)return null;
 const note=recordedClientNotes[gender];
 const html=`<article class="bubble" aria-label="Mensagem de voz de ${esc(client.person)}"><div class="voice-note"><small class="voice-meta">Mensagem de voz</small><audio class="recorded-voice" controls preload="none" src="assets/voice/${note.file}" aria-label="Ouvir mensagem de ${esc(client.person)}"></audio><details class="voice-transcript"><summary>Ver transcrição</summary><p>${esc(note.text)}</p></details></div><time>${formatClock(messages[messageIndex].minute)}</time></article>`;
 return {messageIndex,html};
}
function chooseClientVoice(client,voices){
 const gender=clientVoiceGender(client),pattern=gender==="female"?voiceFemaleNames:voiceMaleNames;
 const pool=voices.filter(v=>v.localService!==false&&String(v.lang).toLowerCase().replace("_","-")==="pt-pt"&&pattern.test(v.name)).sort((a,b)=>a.name.localeCompare(b.name));
 return pool.length?pool[stableHash(client.id)%pool.length]:null;
}
function voiceEligible(client,m,i){
 if(m.who!=="client"||m.materialUpdate||m.attachments?.length||m.careerCampaign||m.referral||m.dialogueReminder||m.text.length<42||m.text.length>650)return false;
 const h=stableHash(client.id);
 return (i===0&&h%2===0)||(i>0&&(i+h)%5===0);
}
function voiceMessageMarkup(client,m,i){
 if(!voiceEligible(client,m,i))return esc(m.text);
 const duration=Math.max(3,Math.round(m.text.trim().split(/\s+/).length/2.5));
 return `<div class="voice-note"><div class="voice-note-head">${action("voice-play",'<span aria-hidden="true">▶</span>',`class="voice-play" data-i="${i}" aria-label="Ouvir mensagem de ${esc(client.person)}"`)}<div class="voice-wave" aria-hidden="true">${Array.from({length:22},(_,j)=>`<i style="height:${5+(stableHash(client.id+":"+i+":"+j)%23)}px"></i>`).join("")}</div><small>~${Math.floor(duration/60)}:${String(duration%60).padStart(2,"0")}</small></div><small class="voice-meta">Mensagem de voz · áudio sintético</small><div class="voice-status" aria-live="polite"></div><details class="voice-transcript"><summary>Ver transcrição</summary><p>${esc(m.text)}</p></details></div>`;
}
function stopClientVoice(){
 if(typeof window!=="undefined"&&window.speechSynthesis&&playingVoice){window.speechSynthesis.cancel();playingVoice=null;voiceUtterance=null;}
}
function playClientVoice(index,button){
 const client=getClient(),message=client?.messages[index];if(!client||!message||!voiceEligible(client,message,index))return;
 const note=button?.closest?.(".voice-note"),status=note?.querySelector(".voice-status"),transcript=note?.querySelector("details");
 const fail=msg=>{if(status)status.textContent=msg;if(transcript)transcript.open=true;};
 const engine=typeof window!=="undefined"?window.speechSynthesis:null;
 if(!engine||typeof window.SpeechSynthesisUtterance!=="function"){fail("A reprodução não está disponível neste dispositivo.");return;}
 const key=client.id+":"+index;
 if(playingVoice===key){stopClientVoice();if(button)button.textContent="▶";return;}
 stopClientVoice();
 const voice=chooseClientVoice(client,engine.getVoices());
 if(!voice){fail("Sem voz local de português de Portugal adequada a este cliente. Pode ler a transcrição.");return;}
 const utterance=new window.SpeechSynthesisUtterance(message.text);
 utterance.voice=voice;utterance.lang="pt-PT";
 utterance.rate=.92+(stableHash(client.id)%7)/100;
 utterance.pitch=.96+(stableHash(client.id+":pitch")%9)/100;
 playingVoice=key;voiceUtterance=utterance;
 if(status)status.textContent="A reproduzir…";if(button)button.textContent="■";
 const finish=()=>{if(voiceUtterance===utterance){playingVoice=null;voiceUtterance=null;}if(button?.isConnected)button.textContent="▶";if(status?.isConnected)status.textContent="";};
 utterance.onend=finish;utterance.onerror=()=>{finish();fail("Não foi possível reproduzir. Consulte a transcrição.");};
 try{engine.speak(utterance);}catch{finish();fail("Não foi possível reproduzir. Consulte a transcrição.");}
}
