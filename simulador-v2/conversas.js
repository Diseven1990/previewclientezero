const root = document.getElementById("app");
let showList = false;
let lastView = "";
let gallery = null;
let briefing = false;
let restarting = false;
let attachmentOpen = null;
let jumpMessage=null;
let replyTimer = null;
let previousClock=null,clockChange=null,clockFrame=null;
function updateClockState(){
 if(!state){previousClock=null;clockChange=null;return;}
 const current={state,day:state.day,minute:state.minute};
 if(previousClock?.state!==state){clockChange=null;}
 else if(previousClock.day!==current.day||previousClock.minute!==current.minute){
  const old=previousClock;
  const elapsed=Math.max(0,stamp(current.day,current.minute)-stamp(old.day,old.minute));
  const hours=Math.floor(elapsed/60),minutes=elapsed%60;
  clockChange={from:old.minute,fromDay:old.day,to:current.minute,toDay:current.day,elapsed,changedDay:current.day>old.day,label:current.day>old.day?`Novo dia · Dia ${current.day}`:`+ ${hours?hours+" h ":""}${minutes?minutes+" min":hours?"":"0 min"}`.trim()};
 }
 previousClock=current;
}
function simulationClock(compact=false){
 const pct=100*Math.max(0,Math.min(1,(state.minute-START_MINUTE)/(END_MINUTE-START_MINUTE)));
 const total=state.config.totalDays, day=state.day;
 const changed=clockChange?.toDay===day&&clockChange?.to===state.minute?clockChange:null;
 const label=changed?.label||"Tempo virtual";
 return `<div class="sim-clock ${compact?"compact":""}"><div class="clock-main"><span class="clock-day"><small>DIA</small><b>${String(day).padStart(2,"0")}</b><span>/ ${total}</span></span><span class="clock-divider"></span><div class="clock-time-block"><span class="clock-time" aria-label="Hora virtual ${formatClock()}" aria-live="off"><span data-clock-display aria-hidden="true">${formatClock()}</span></span><span class="clock-elapsed ${changed?.changedDay?"new-day":""}">${esc(label)}</span></div></div><div class="clock-track"><div class="clock-days" aria-label="Progresso: dia ${day} de ${total}">${Array.from({length:total},(_,i)=>`<span class="${i+1<day?"past":i+1===day?"current":""}" title="Dia ${i+1}">${i+1}</span>`).join("")}</div><div class="clock-hours" aria-label="Progresso do dia de trabalho"><span style="width:${pct}%"></span></div></div><span class="sr" role="status">${changed?esc(changed.label)+". ":""}Dia ${day}, ${formatClock()}.</span></div>`;
}
function animateClock(){
 if(clockFrame!==null&&typeof cancelAnimationFrame==="function")cancelAnimationFrame(clockFrame);
 clockFrame=null;
 if(!clockChange||typeof requestAnimationFrame!=="function"||typeof performance==="undefined"||typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const change=clockChange;
 if(change.played)return;
 const target=root.querySelector("[data-clock-display]");
 if(!target)return;
 change.played=true;
 if(change.changedDay){target.classList.add("clock-day-arrival");return;}
 if(change.to<=change.from)return;
 const start=performance.now(),duration=Math.min(600,280+change.elapsed);
 const tick=now=>{
  if(!target.isConnected)return;
  const fraction=Math.min(1,(now-start)/duration);
  target.textContent=formatClock(Math.round(change.from+(change.to-change.from)*fraction));
  if(fraction<1)clockFrame=requestAnimationFrame(tick);else{target.textContent=formatClock(change.to);clockFrame=null;}
 };
 target.textContent=formatClock(change.from);clockFrame=requestAnimationFrame(tick);
}

const action = (name, label, extra="") => `<button data-act="${name}" ${extra}>${label}</button>`;
const brand = '<b class="brand cz-brand cz-typographic" aria-label="Cliente Zero">Cliente Zero</b>';
const eyebrow = str => `<small class="eyebrow">${str}</small>`;
function welcome() {
  const levels=[
    {key:"guided",name:"Orientado",tag:"Aprender",description:"Mais contexto e clientes mais pacientes.",icon:'<path d="M3 5c3-2 6-2 9 0v15c-3-2-6-2-9 0zM21 5c-3-2-6-2-9 0v15c3-2 6-2 9 0z"/>'},
    {key:"professional",name:"Profissional",tag:"Recomendado",description:"Equilíbrio entre autonomia e pressão real.",icon:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2"/>'},
    {key:"challenge",name:"Desafiador",tag:"Avançado",description:"Propostas com compromissos entre valor, prazo e entregas.",icon:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>'}
  ];
  return `<div class="welcome"><header>${brand}${soundToggleButton()}</header><div class="launch modern-launch"><section><h1>Os seus primeiros clientes<span>.</span></h1><p>Converse com clientes, tome decisões e conquiste os seus primeiros projetos.</p><div class="mission" id="mission-count"><span><b>${sessionProfiles[selectedDifficulty].clientCount}</b> clientes</span><span><b>${sessionProfiles[selectedDifficulty].totalDays}</b> dias virtuais</span><span><b>1</b> missão</span></div><form id="setup"><fieldset class="levels"><legend>Escolha o nível de dificuldade</legend><div class="level-grid">${levels.map(l=>`<label class="level-option"><input type="radio" name="level" value="${l.key}" ${selectedDifficulty===l.key?"checked":""} required><span class="level-surface"><span class="level-top"><span class="level-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${l.icon}</svg></span><span class="level-check" aria-hidden="true"></span></span><strong>${l.name}</strong><span class="level-tag">${sessionProfiles[l.key].clientCount} clientes · ${sessionProfiles[l.key].totalDays} dias</span><span class="level-description">${l.description}</span></span></label>`).join("")}</div><small class="referral-hint">Um cliente satisfeito poderá recomendar uma oportunidade adicional.</small></fieldset><button type="submit" class="primary">Começar simulação</button></form><small>${sessionStore.volatile?"O progresso está disponível enquanto esta página estiver aberta.":"O progresso fica guardado neste navegador durante 24 horas."}</small></section></div></div>`;
}
function mood(c) {
  const score=(c.trust+c.patience)/2;
  if(c.status==="lost") return ["😞","Confiança perdida"];
  return score>=75?["😄","Confiante"]:score>=55?["🙂","Interessado"]:score>=35?["🤔","Com dúvidas"]:["😟","Preocupado"];
}
function portrait(c) {return `<div class="portrait">${clientAvatar(c)}<i aria-hidden="true">${mood(c)[0]}</i></div>`;}
function scenarioSets(c) {
  const opts=proposalOptionsFor(c);
  const sets=["Plano de campanha","Projeto à medida","Entrega expressa"].map((title,i)=>{
    const parts={};
    for(const group of ["scope","deadline","price","revisions"]) {
      const correct=i===0 || (i===1 && ["scope","revisions"].includes(group));
      parts[group]=opts[group].findIndex(p=>p.correct===correct);
    }
    return {title,parts,terms:Object.entries(parts).map(([k,v])=>opts[k][v].text)};
  });
  const n=stableHash(c.id)%3;
  return [...sets.slice(n),...sets.slice(0,n)];
}
function decision(c) {
  const event=state.currentEvent?.clientId===c.id?state.currentEvent:null;
  const opt=(items,act)=>items.map((o,i)=>action(act,esc(o.label),`data-i="${i}"`)).join("");
  if(event)return eyebrow("IMPREVISTO · A SUA RESPOSTA")+opt(event.choices||eventTemplates[event.eventIndex].choices,"event");
  if(c.pending)return "<small>A aguardar resposta do cliente.</small>";
  if(careerReady(c))return careerDecision(c);
  if(c.careerTask?.status==="scheduled"&&c.status==="won")return "<small>A aguardar os próximos dados do cliente.</small>";
  if(c.status==="active"&&c.waitingSince) {
    if(c.node===c.nodes.length-1)return action("open-deal","Preparar proposta →");
    return eyebrow("ESCOLHA A SUA RESPOSTA")+opt(c.nodes[c.node].choices,"choice");
  }
  if(c.status==="won"){
    const missing=clientDocuments(c).filter(x=>!x.ready);
    if(missing.length) return eyebrow("MATERIAL PARA A ENTREGA")+missing.map(x=>x.requestStatus==="waiting"?action("wait","Aguardar · "+x.title):action("material","Pedir "+x.title.toLowerCase(),`data-key="${x.key}"`)).join("");
    if(c.contentDelivery?.status==="waiting")return "<small>A aguardar aprovação do conteúdo.</small>";
    if(c.contentDelivery?.status==="reviewed") return c.contentDelivery.score==="strong"?"<strong>✓ Conteúdo aprovado</strong>":action("retry","Rever propostas de conteúdo");
    const ch=contentChallengeFor(c);
    return eyebrow(esc(ch.mode.format)) + `<strong>${esc(ch.brief.goal)}</strong><small>${esc(ch.brief.audience)} · ${esc(ch.brief.action)}</small>` +
      action("gallery", `<span class="filmstrip" aria-hidden="true">${ch.options.map(o=>contentImage(c,o)).join("")}</span><span>Ver as ${ch.options.length} propostas →</span>`, 'class="open-gallery"');
  }
  return `<strong>${esc(clientTone(c).label)}</strong>`;
}
function contentImage(client, option) {
  const pack = contentVisualPack(client).replace("pack-", "content-");
  return `<span class="content-image" role="img" aria-label="${esc(option.visual)}" style="background-image:url(assets/${pack}.webp);background-position:${option.imageSlot * 50}% center"></span>`;
}

function sentContent(client, message) {
  if (!Number.isInteger(message.contentOption)) return "";
  const option = contentChallengeFor(client).options[message.contentOption];
  return option ? `<div class="sent-content">${contentImage(client,option)}<b>${esc(option.title)}</b></div>` : "";
}

function contentGallery(client) {
  const {options, mode, brief} = contentChallengeFor(client);
  const option = options[gallery.index];
  return `<section class="gallery page" aria-label="Carrossel de propostas">
    ${action("gallery-back","‹ Voltar à conversa")}
    ${eyebrow(esc(mode.format))}<h1>${esc(brief.goal)}</h1>
    <div class="gallery-layout"><div class="gallery-photo">${contentImage(client,option)}</div>
    <div class="gallery-copy"><div class="pager">
    ${action("previous","‹",'aria-label="Proposta anterior" aria-describedby="slide-position slide-title"')}
    <span id="slide-position">Proposta ${gallery.index+1} de ${options.length}</span>
    ${action("next","›",'aria-label="Proposta seguinte" aria-describedby="slide-position slide-title"')}</div>
    <h2 id="slide-title">${esc(option.title)}</h2><p>${esc(option.caption)}</p>
    ${action("content","Escolher e enviar",'class="primary"')}</div></div></section>`;
}

function moveSlide(step) {
  if (!gallery) return;
  const count = contentChallengeFor(getClient(gallery.id)).options.length;
  gallery.index = (gallery.index + step + count) % count;
  render();
}

function outcomeScreen(outcome) {
  const client = getClient(outcome.id);
  const labels = {won:["Negócio fechado!","🤝"],lost:["Cliente perdido","😞"],"not-closed":["A proposta foi recusada","😕"],declined:["Oportunidade recusada","😔"]};
  const [label, emoji] = labels[outcome.status];
  const won = outcome.status === "won";
  const confetti = won ? `<div class="confetti" aria-hidden="true">${Array.from({length:16}, (_, index) => {
    const left = 4 + index * 6;
    const delay = index * 73 % 290;
    const tilt = index * 47 % 150 - 75;
    return `<span style="left:${left}%;--delay:${delay}ms;--tilt:${tilt}deg"></span>`;
  }).join("")}</div>` : "";
  return `<section class="page outcome${won ? " outcome-won" : ""}">${confetti}<div class="portrait">${clientAvatar(client)}<i aria-hidden="true">${emoji}</i></div>
    ${eyebrow(esc(client.company))}<h1>${label}</h1><strong>${esc(client.person)}</strong>
    <p class="bubble">${esc(outcome.text)}</p>${action("dismiss-outcome","Continuar →",'class="primary"')}</section>`;
}
function negotiation(c) {
  const reaction=state.dealReaction?.id===c.id?state.dealReaction:null;
  return `<section class="page detail">${portrait(c)}${eyebrow(esc(c.company))}<h1>${reaction?"Resposta de "+esc(c.person.split(" ")[0]):"Que proposta pretende enviar?"}</h1>${reaction?`<p class="bubble">${esc(reaction.text)}</p>${action("close-deal","Voltar à conversa →",'class="primary"')}`:`<p>${esc(c.nodes.at(-1).text)}</p><div class="scenarios">${scenarioSets(c).map((s,i)=>action("deal",`<b>${s.title}</b><span>${esc(s.terms[0])}</span><small>${esc(s.terms.slice(1).join(" · "))}</small>`,`data-i="${i}"`)).join("")}</div>${action("later","Voltar à conversa")}`}</section>`;
}
function typingIndicator(client) {
  if (!client) return "";
  const waitingForMaterial = Object.values(client.materialRequests || {})
    .some(request => request.status === "waiting");
  if (!client.pending && !waitingForMaterial) return "";
  if(!client.pending && waitingForMaterial)return '<div class="waiting-material" role="status">A aguardar o envio de materiais…</div>';
  if(client.pending && client.pending.at-nowStamp()>60)return '<div class="waiting-material" role="status">Mensagem enviada · a aguardar resposta</div>';
  return `<div class="bubble typing" role="status"><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(client.person.split(" ")[0])} está a escrever…</span></div>`;
}

function conversationOutcome(c) {
  const statuses={
    won:{label:"Negócio fechado",kind:"success",icon:"✓"},
    lost:{label:c.closedAt?"Negócio cancelado":"Negociação cancelada",kind:"danger",icon:"×"},
    "not-closed":{label:"Proposta recusada",kind:"danger",icon:"×"},
    declined:{label:"Oportunidade recusada",kind:"neutral",icon:"−"}
  };
  return statuses[c.status]||null;
}
function outcomeBadge(outcome,style="row") {
  if(!outcome)return "";
  return `<span class="conversation-outcome ${style} ${outcome.kind}"><span aria-hidden="true">${outcome.icon}</span> ${esc(outcome.label)}</span>`;
}
function conversationHistory(c,title) {
  const outcome=conversationOutcome(c);
  const closed={label:"Negócio fechado",kind:"success",icon:"✓"};
  let closeIndex=c.closedAt==null?-1:c.messages.findIndex(m=>m.who==="client"&&stamp(m.day,m.minute)===c.closedAt);
  if(closeIndex<0&&c.closedAt!=null)closeIndex=c.messages.findIndex(m=>stamp(m.day,m.minute)>=c.closedAt);
  const marker=(o)=>`<div class="outcome-marker">${outcomeBadge(o,"history")}</div>`;
  const recorded=recordedClientNote(c);
  let html=c.messages.map((m,i)=>`${i===0||m.day!==c.messages[i-1].day?`<span class="date">Dia ${m.day}</span>`:""}<article class="bubble ${m.who==="player"?"self":""}" data-message-index="${i}" tabindex="-1"><span class="sr">${m.who==="player"?"Você":m.who==="client"?title:"Sistema"}.</span>${esc(m.text)}${m.dialogueReminder?'<span class="dialogue-reminder-label">Lembrete</span>':""}${m.referral?`<span class="referral-note">Nova oportunidade por recomendação</span>`:""}${m.careerCampaign?careerCampaignCard(m.careerCampaign):""}${m.careerReturn?'<span class="referral-note">Nova oportunidade · Cliente recorrente</span>':""}${m.careerCompetition?'<span class="referral-note">Proposta concorrente</span>':""}${dialogueAttachmentCards(c,m)}${sentContent(c,m)}<time>${formatClock(m.minute)}</time></article>${i===recorded?.messageIndex?recorded.html:""}${i===closeIndex?marker(closed):""}`).join("");
  if(outcome&&(outcome.kind!=="success"||closeIndex<0))html+=marker(outcome);
  return html;
}
function conversationRow(client, selectedId) {
  const latest = client.messages.at(-1);
  const unread = unreadMessages(client,selectedId);
  const preview = latest ? (latest.who === "player" ? "Você: " : "") + latest.text : client.subject;
  const time = latest ? `<time>${formatClock(latest.minute)}</time>` : "";
  const dot = unread ? `<em class="unread-count" aria-label="${unread} ${unread===1?"mensagem por ler":"mensagens por ler"}">${unread>99?"99+":unread}</em>` : "";
  return action("select", `${clientAvatar(client)}<span class="row-copy"><b>${esc(client.person)}</b>
    <small class="row-company">${esc(client.company)}${client.referredBy?" · Recomendado":""}</small>${outcomeBadge(conversationOutcome(client))}<span class="snippet">${client.pending?"A aguardar resposta…":esc(preview)}</span></span>
    <span class="row-meta">${time}${dot}</span>`, `data-id="${client.id}" aria-current="${client.id===selectedId}"`);
}

function clientBrief(c) {
  const data=contentChallengeFor(c).brief;
  const stage=c.status==="won"?99:c.node;
  const clientMessages=c.messages.filter(m=>m.who==="client").map(m=>m.text);
  const seen=clientMessages.join(" ");
  const deadline=seen.match(/(?:daqui a|prazo de|temos|até daqui a)\s+((?:\d+|um|uma|dois|duas|três|quatro|cinco|seis|sete|dez|quinze)\s+(?:dias(?: úteis)?|semanas?|meses?))/i)?.[1];
  const knownBudget=clientMessages.find(m=>/(orçamento|temos|investir|investimento|valor)/i.test(m)&&/\d[\d ,.]*\s*€/.test(m))?.match(/\d[\d ,.]*\s*€/i)?.[0]?.trim();
  const sector=c.sectorLabel||generatedSectorProfiles.find(p=>p.key===c.sector)?.label||({fitness:"Fitness",retalho:"Retalho",jogos:"Videojogos"})[c.sector]||"Negócio";
  const status=c.status==="active"?"Em negociação":(conversationOutcome(c)?.label||clientTone(c).label);
  const statusClass=c.status==="won"||c.status==="active"?"good":c.status==="lost"||c.status==="not-closed"?"bad":"neutral";
  const goal=(c.subject||data.goal).split(" — ")[0];
  const row=(label,value,fallback)=>`<div class="brief-row"><span>${label}</span><b>${esc(String(value||fallback))}</b></div>`;
  return `<section class="brief-overlay" role="dialog" aria-modal="true" aria-labelledby="brief-title"><div class="brief-card"><header class="brief-header">${projectLogo(c,"brief-logo")}<div class="brief-identity"><h2 id="brief-title">${esc(c.company)}</h2><small>${esc(sector)}</small><span class="brief-status ${statusClass}">${esc(status)}</span></div>${action("brief-close","×",'class="brief-close" aria-label="Fechar detalhes do cliente"')}</header><div class="brief-fields">${row("Objetivo",goal,"Por descobrir")}${row("Prazo",deadline,"Por descobrir")}${row("Orçamento",knownBudget,"Por descobrir")} ${row("Público-alvo",stage>=2?data.audience:null,"Por definir")}</div>${clientCommitments(c).length?`<div class="brief-memory"><strong>Compromissos da conversa</strong>${clientCommitments(c).slice(-3).map(o=>`<p><small>Dia ${o.day} · ${esc(o.label)}</small>${esc(o.text)}</p>`).join("")}</div>`:""}</div></section>`;
}
function inbox(c) {
  const contacts=visibleClients();
  if(c&&!showList)inboxRead(c);
  for(const client of contacts)if(!client.unread)client.readIncoming=inboxIncoming(client);
  const title=c?esc(c.person):"Conversas";
  return `<div class="workspace ${showList?"listing":""}"><header class="bar">${brand}${simulationClock()}<div class="bar-actions">${soundToggleButton()}${action("restart","<span aria-hidden=\"true\">↻</span> Recomeçar",'class="restart-button"')}</div></header><aside class="rail"><h2>Conversas</h2><small>${difficultyProfiles[state.difficulty].label} · ${contacts.length} de ${state.config.clientCount} clientes</small>${inboxControls(contacts,showList?null:c?.id)}<nav aria-label="Clientes">${inboxRows(contacts,showList?null:c?.id)}</nav></aside><section class="chat"><header class="contact">${action("list","‹"+(contacts.filter(x=>x.unread&&x.id!==c?.id).length||""),'class="back" aria-label="Lista de clientes"')}${c?portrait(c):""}<div class="contact-identity"><h2>${title}</h2><small>${c?esc(c.company)+" · "+(conversationOutcome(c)?.label||mood(c)[1]):"A aguardar o primeiro contacto"}</small></div>${c?action("brief",projectLogo(c),'class="brief-button logo-details" aria-label="Ver detalhes de ' +esc(c.company)+'" title="Detalhes do cliente"'):""}</header><div class="scroll" id="thread" tabindex="0" aria-label="Histórico e respostas">${c?conversationHistory(c,title):""}${typingIndicator(c)}<div class="decisions" id="choices" tabindex="-1">${state.lastDecisionSignal?.clientId===c?.id&&state.lastDecisionSignal?`<p class="tip">${esc(state.lastDecisionSignal.detail)}</p>`:""}${c?decision(c):action("wait","Aguardar primeiro contacto →")}</div></div><footer><span>${pendingActionCount()} ${pendingActionCount()===1?"tarefa pendente":"tarefas pendentes"}</span>${action("advance","Continuar",'class="primary"')}</footer></section>${briefing&&c?clientBrief(c):""}</div>`;
}
function render() {
  clearTimeout(replyTimer);
  updateClockState();
  syncInboxSession();
  const c=state && (getClient()||visibleClients()[0]);
  if(c && state.selected!==c.id) state.selected=c.id;
  let view="chat", html;
  if(!state){view="welcome"; html=welcome();}
  else if(state.outcomes?.length){view="outcome-"+state.outcomes[0].id;html=outcomeScreen(state.outcomes[0]);}
  else if(state.finished&&focusPractice?.stateRef===state){view="practice";html=focusPracticeView();}
  else if(state.finished){view="results";const skills=reportSkillSummary(), won=state.clients.filter(c=>c.status==="won").length, evidence=professionalEvidence();const training=practiceTarget();html=`<section class="page report-page">${brand}<h1>Resultado da simulação</h1>${finalRecognition()}<h2>Resumo comercial</h2><div class="report-metrics commercial-metrics"><div><b>${formatEuro(commercialSummary().closed)}</b><small>Valor de negócios fechados</small></div><div><b>${formatEuro(commercialSummary().lost)}</b><small>Propostas perdidas</small></div><div><b>${commercialSummary().conversion}%</b><small>Taxa de conversão</small></div><div><b>${commercialSummary().referrals}</b><small>Contactos por recomendação</small></div></div><small>Valores simulados das propostas enviadas, não pagamentos reais.</small>${careerReportSection()}${achievementSection()}${performanceComparison()}${reviewSection()}<h2>Competências</h2>${skills.all.map(s=>`<div class="skill-result"><span>${esc(s.label)}</span><b>${s.score}/100</b><div><i style="width:${s.score}%"></i></div></div>`).join("")}<h2>O que melhorar</h2><p>${esc(feedbackLessons[training.key])}</p><p class="practice-reason">${esc(training.note)}</p>${practiceDecisionReview(training.key)}<h2>Clientes</h2>${state.clients.map(c=>`<p class="result-client">${esc(c.company)} <b>${esc(reportStatusLabel(c))}</b></p>`).join("")}<small>Indicadores de aprendizagem, não constituem uma nota.</small><div class="final-actions">${action("report","Guardar relatório",'class="primary"')}${action("reset","Nova simulação")}${action("practice","Treinar "+esc(training.label),'class="practice-launch"')}</div></section>`;}
  else if(state.dayReview){view="review";html=polishDailyReview();}
  else if(c && (state.dealReaction?.id===c.id || (c.status==="active" && !c.pending && c.waitingSince && c.node===c.nodes.length-1 && state.currentEvent?.clientId!==c.id && !careerReady(c) && !showList && state.deferredDeal!==c.id))){view=state.dealReaction?"reaction":"deal";html=negotiation(c);}
  else if(gallery && gallery.id===c?.id){view="gallery";html=contentGallery(c);}
  else html=inbox(c);
  const prior=document.activeElement?.dataset.act;
  if(restarting && state) html+=`<section class="restart-overlay" role="dialog" aria-modal="true" aria-labelledby="restart-title"><div class="restart-card"><h2 id="restart-title">Recomeçar a simulação?</h2><p>O progresso desta sessão será perdido. Poderá escolher um nível e iniciar uma nova simulação.</p><div class="restart-actions">${action("restart-cancel","Cancelar")}${action("restart-confirm","Recomeçar",'class="primary"')}</div></div></section>`;
  if(state&&(["deal","reaction","gallery","review"].includes(view)||view.startsWith("outcome-")))html=`<div class="secondary-clock">${simulationClock(true)}${soundToggleButton()}</div>`+html;
  if(view==="chat"&&!briefing&&!restarting&&!attachmentOpen)html+=polishToastMarkup();
  if(attachmentOpen&&c&&view==="chat")html+=attachmentDialog(c,attachmentOpen);
  if(view!=="chat")stopClientVoice();
  root.innerHTML=html;
  scheduleToastExpiry();
  animateClock();
  if(view==="chat"){
    const sc=document.getElementById("thread"), choices=document.getElementById("choices");
    sc.scrollTop=sc.scrollHeight;
    if(prior && !showList && !briefing) choices.focus({preventScroll:true});
    if(briefing)root.querySelector(".brief-close")?.focus({preventScroll:true});
    if(showList) root.querySelector('nav [aria-current="true"]')?.focus({preventScroll:true});
    if(jumpMessage&&jumpMessage.clientId===c?.id&&!showList){
      let index=c.messages.findIndex(m=>m.who==="client"&&m.day===jumpMessage.messageDay&&m.minute===jumpMessage.messageMinute&&m.text===jumpMessage.messageText);
      if(index<0)index=c.messages.findIndex(m=>m.who==="client"&&m.day===jumpMessage.messageDay&&m.minute===jumpMessage.messageMinute);
      if(index<0)index=c.messages.findLastIndex(m=>m.who==="client");
      const target=index>=0?root.querySelector(`[data-message-index="${index}"]`):null;
      if(target){target.classList?.add("message-highlight");target.scrollIntoView?.({block:"center",behavior:"smooth"});target.focus?.({preventScroll:true});}
      jumpMessage=null;
    }
  }else if(lastView!==view){const h=root.querySelector("h1");h.tabIndex=-1;h.focus({preventScroll:true});}
  if(view==="gallery" && lastView===view){
    root.querySelector(`[data-act="${["previous","next"].includes(prior)?prior:"next"}"]`).focus({preventScroll:true});
  }
  lastView=view;
  if(restarting)root.querySelector('[data-act="restart-cancel"]')?.focus({preventScroll:true});
  if(attachmentOpen)root.querySelector('[data-act="attachment-close"]')?.focus({preventScroll:true});
  if(view==="chat" && c?.pending && !showList && !briefing && !restarting && !attachmentOpen && !pendingActionCount() && c.pending.at <= stamp(state.day,END_MINUTE)) {
    replyTimer=setTimeout(()=>{if(!state?.finished && c.pending && !pendingActionCount())advanceTime();},850);
  }
}
root.addEventListener("input",e=>{if(e.target.id==="inbox-search"){inboxQuery=e.target.value;updateInboxRows();}});
root.addEventListener("change",e=>{
  if(e.target.name!=="level"||!Object.hasOwn(sessionProfiles,e.target.value))return;
  selectedDifficulty=e.target.value;
  const config=sessionProfiles[selectedDifficulty];
  const mission=document.getElementById("mission-count");
  if(mission)mission.innerHTML=`<span><b>${config.clientCount}</b> clientes</span><span><b>${config.totalDays}</b> dias virtuais</span><span><b>1</b> missão</span>`;
});
root.addEventListener("submit",e=>{
  e.preventDefault(); const form=new FormData(e.target);
  const level=form.get("level");
  selectedDifficulty=Object.hasOwn(difficultyProfiles,level)?level:"professional";sessionStore.setItem(DIFFICULTY_KEY,selectedDifficulty);
  newGame(selectedDifficulty==="guided"?"quick":"full",selectedDifficulty); advanceTime();
});
for(const event of ["loadedmetadata","timeupdate","play","pause","ended"]){
  root.addEventListener(event,e=>{
    if(e.target.matches?.("audio.recorded-voice"))refreshVoicePlayer(e.target);
  },true);
}
root.addEventListener("input",e=>{
  if(e.target.matches?.(".voice-seek"))seekRecordedVoice(e.target);
});
root.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]");if(!b)return;
  if(b.dataset.act==="sound"){toggleSound();return;}
  if(!state)return;
  const c=getClient(), i=Number(b.dataset.i);
  switch(b.dataset.act){
    case "voice-toggle":return toggleRecordedVoice(b);
    case "attachment-open":{const key=b.dataset.key;if(c?.messages.some(m=>dialogueAttachments(c,m).includes(key))){attachmentOpen=key;return render();}return;}
    case "attachment-close":attachmentOpen=null;return render();
    case "restart":attachmentOpen=null;restarting=true;return render();
    case "restart-cancel":restarting=false;return render();
    case "restart-confirm":stopClientVoice();restarting=false;showList=false;briefing=false;gallery=null;return resetGame();
    case "list":stopClientVoice();briefing=false;showList=true;return render();
    case "brief":briefing=true;return render();
    case "brief-close":briefing=false;return render();
    case "toast-open":{
      stopClientVoice();
      const item=polishToasts.find(t=>t.id===b.dataset.toastId);
      if(!item||!getClient(item.clientId))return;
      jumpMessage=item;polishToasts=polishToasts.filter(t=>t.id!==item.id);
      showList=false;briefing=false;attachmentOpen=null;gallery=null;state.deferredDeal=item.clientId;
      return selectClient(item.clientId);
    }
    case "inbox-filter":inboxFilter=b.dataset.filter;return render();
    case "select":stopClientVoice();jumpMessage=null;attachmentOpen=null;briefing=false;showList=false;return selectClient(b.dataset.id);
    case "choice":return choose(i);
    case "career":return respondCareer(i);
    case "event":return chooseEvent(i);
    case "wait":{
      const due=c?.pending?.at || Math.min(...Object.values(c?.materialRequests || {}).filter(m=>m.status==="waiting").map(m=>m.at),Infinity);
      do { advanceTime(); } while(Number.isFinite(due) && !state.finished && nowStamp()<due && !state.currentEvent && !state.dayReview);
      return;
    }
    case "advance":{
      const other=visibleClients().find(x=>x.id!==c?.id && x.unread && !x.pending && (x.status==="active" || x.status==="won"));
      if(other){showList=false;return selectClient(other.id);}
      if(!pendingActionCount()){
        const upcoming=state.clients.flatMap(x=>[x.status==="not-arrived"?x.arrivalAt:Infinity,x.pending?.at??Infinity,careerDue(x),...Object.values(x.materialRequests||{}).filter(m=>m.status==="waiting").map(m=>m.at)]).filter(at=>at>nowStamp());
        const due=Math.min(...upcoming);
        if(due>stamp(state.day,END_MINUTE))return endDay();
        addMinutes(Math.max(1,due-nowStamp()));save();return render();
      }
      return advanceTime();
    }
    case "end":return endDay();
    case "review":return closeDayReview();
    case "material":return requestClientMaterial(c.id,b.dataset.key);
    case "gallery":gallery={id:c.id,index:0};return render();
    case "previous":return moveSlide(-1);
    case "next":return moveSlide(1);
    case "gallery-back":gallery=null;return render();
    case "content":
      if(!gallery || gallery.id!==c.id)return;
      c.contentDelivery.selectedIndex=gallery.index;
      c.contentDelivery.contentDraft=null;
      gallery=null;
      return sendContent(c.id);
    case "dismiss-outcome":{
      const outcome=state.outcomes.shift();
      showList=false;
      if(state.dealReaction?.id===outcome.id)state.dealReaction=null;
      return selectClient(outcome.id);
    }
    case "retry":return retryContent(c.id);
    case "later":state.deferredDeal=c.id;save();return render();
    case "open-deal":state.deferredDeal=null;save();return render();
    case "deal":{
      Object.assign(commercialProposalDraft(c),scenarioSets(c)[i].parts);
      sendCommercialProposal(c.id);
      state.deferredDeal=c.id;
      save();return render();
    }
    case "close-deal":state.dealReaction=null;state.deferredDeal=c.id;save();return render();
    case "practice":return beginFocusPractice(practiceTarget().key);
    case "practice-choice":return chooseFocusPractice(i);
    case "practice-next":return advanceFocusPractice();
    case "practice-back":focusPractice=null;return render();
    case "practice-retry":return beginFocusPractice(focusPractice?.key||practiceTarget().key);
    case "report":return downloadProfessionalReport();
    case "reset":stopClientVoice();focusPractice=null;attachmentOpen=null;restarting=false;showList=false;briefing=false;gallery=null;return resetGame();
  }
});
let swipeStart=null;
root.addEventListener("pointerdown",e=>{
  swipeStart=gallery && e.target.closest(".gallery-photo") ? {x:e.clientX,y:e.clientY,id:e.pointerId} : null;
  if(swipeStart)e.target.setPointerCapture(e.pointerId);
});
root.addEventListener("pointercancel",()=>{swipeStart=null;});
root.addEventListener("pointerup",e=>{
  const start=swipeStart;
  swipeStart=null;
  if(!start || start.id!==e.pointerId || !gallery)return;
  const dx=e.clientX-start.x;
  if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(e.clientY-start.y))moveSlide(dx<0?1:-1);
});
root.addEventListener("keydown",e=>{
  if(attachmentOpen && e.key==="Escape"){attachmentOpen=null;render();return;}
  if(restarting && e.key==="Escape"){restarting=false;render();return;}
  if(briefing && e.key==="Escape"){briefing=false;render();return;}
  if(!gallery || !["ArrowLeft","ArrowRight","Escape"].includes(e.key))return;
  e.preventDefault();
  if(e.key==="Escape"){gallery=null;render();}
  else moveSlide(e.key==="ArrowLeft"?-1:1);
});
state=loadSaved();
if(state)deliverTimeline();
render();
