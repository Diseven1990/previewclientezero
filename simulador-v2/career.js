/* Extensão de carreira: situações profissionais e análise de resultados. */
const careerPersonas=[
 {key:"exigente",label:"Exigente",skill:"discovery",intro:"Valorizamos propostas bem fundamentadas e detalhes claros.",patience:-6},
 {key:"indeciso",label:"Indeciso",skill:"communication",intro:"Gostávamos de comparar alternativas antes de tomar uma decisão.",patience:6},
 {key:"negociador",label:"Negociador",skill:"negotiation",intro:"É importante para nós perceber a relação entre preço e valor.",patience:0},
 {key:"desinformado",label:"Desinformado",skill:"boundaries",intro:"Ainda não conhecemos muito bem o marketing digital e precisamos de orientação.",patience:4},
 {key:"ausente",label:"Ausente",skill:"planning",intro:"Nem sempre conseguimos responder imediatamente; agradecemos uma boa organização.",patience:0},
 {key:"fiel",label:"Fiel",skill:"scope",intro:"Procuramos uma relação de trabalho a longo prazo, se tudo correr bem.",patience:8}
];
for(const p of careerPersonas)personalityGuides[p.key]={label:p.label,cue:p.intro,skill:p.skill};
const originalSessionClient=sessionClient;
sessionClient=function(template,index,seed,arrivalAt,difficulty){
 const client=originalSessionClient(template,index,seed,arrivalAt,difficulty);
 const p=careerPersonas[(index+seed)%careerPersonas.length];
 client.personality=p.key;client.intro+=" "+p.intro;client.patience=clamp(client.patience+p.patience);
 return client;
};
const originalChooseCareer=choose;
choose=function(i,id=state.selected){
 const client=getClient(id);
 if(client?.careerTask?.status==="ready")return;
 originalChooseCareer(i,id);
 if(client?.personality==="ausente"&&client.pending&&!state.finished&&!client.pending.personaDelay){
   let d=stampDay(client.pending.at),m=client.pending.at%1440+60;
   if(m>END_MINUTE){d++;m=START_MINUTE+(m-END_MINUTE);}
   client.pending.at=stamp(d,m);client.pending.personaDelay=true;save();render();
 }
};
function careerMessage(client,text,extra={}){
 client.messages.push({who:"client",text,day:state.day,minute:state.minute,...extra});
 client.unread=true;pushNotification(client,text.length>90?text.slice(0,87)+"…":text);
}
function careerChoices(client,type){
 if(type==="competition")return [
  c("Comparar o âmbito, os resultados esperados e o acompanhamento, explicando o valor da proposta.","Percebo a diferença. Vamos comparar o trabalho incluído e não apenas o preço.",12,3,{negotiation:2,scope:1}),
  c("Igualar imediatamente o preço mais baixo, sem alterar os serviços incluídos.","Agradeço a intenção, mas ainda não confirmámos um desconto. Gostaria de perceber se o preço é sustentável sem comprometer o trabalho.",-5,-2,{negotiation:-1,boundaries:-1}),
  c("Desvalorizar a outra proposta sem conhecer as condições.","Preferíamos uma comparação objetiva, não uma crítica ao outro profissional.",-9,-4,{communication:-2,negotiation:-1})];
 if(type==="campaign"){
  const scenario=client.careerTask.metrics.scenario;
  const correct={creative:["Rever o criativo e a mensagem, testando alternativas antes de aumentar o investimento.","Faz sentido. Vamos primeiro procurar melhorar a taxa de cliques."],landing:["Analisar a página de destino e o processo de conversão para identificar obstáculos.","Concordo. Os cliques existem; precisamos de perceber por que motivo não se transformam em resultados."],scale:["Manter o que está a funcionar e aumentar gradualmente o investimento, acompanhando o custo por resultado.","Excelente. Vamos escalar com controlo e continuar a acompanhar o custo por resultado."]}[scenario];
  const alternatives={
   creative:["Aumentar já o investimento, mantendo o mesmo anúncio.","Estamos a investir mais sem resolver o baixo interesse no anúncio."],
   landing:["Substituir imediatamente todos os criativos, sem analisar o percurso após o clique.","O problema parece estar depois do clique. Precisamos de investigar a conversão."],
   scale:["Alterar completamente a campanha, apesar de os indicadores estarem dentro da meta.","Preferia preservar aquilo que já apresenta bons resultados."]}[scenario];
  return [c(correct[0],correct[1],12,3,{discovery:2,planning:2}),c(alternatives[0],alternatives[1],-7,-3,{planning:-2,discovery:-1}),c("Concluir que a campanha correu bem apenas porque teve muitas impressões.","As impressões não demonstram, por si só, o cumprimento do objetivo.",-9,-3,{discovery:-2,communication:-1})];
 }
 return [
  c("Confirmar o novo objetivo, o âmbito, o prazo e o orçamento antes de aceitar o segundo projeto.","Perfeito. Vamos avançar com a fase adicional, dentro destas condições.",10,4,{scope:2,planning:1,negotiation:1}),
  c("Aceitar o novo trabalho imediatamente, incluindo-o gratuitamente no projeto anterior.","Agradeço, mas precisamos de definir o novo trabalho e as condições.",-6,-2,{scope:-2,boundaries:-2}),
  c("Recusar sem procurar perceber o novo pedido.","Compreendo. Vamos procurar outro profissional para esta fase.",-7,-3,{communication:-1,negotiation:-1})];
}
function careerMetrics(client){
 const hash=stableHash(client.id+":campaign"), scenario=["creative","landing","scale"][hash%3];
 const budget=120+(hash%5)*30,impressions=10000+(hash%7)*1000;
 const clicks=Math.round(impressions*(scenario==="creative" ? .006 : scenario==="landing" ? .024 : .031));
 const conversions=scenario==="creative"?Math.max(1,Math.round(clicks*.07)):scenario==="landing"?Math.max(1,Math.round(clicks*.008)):Math.ceil(budget/6)+2;
 const goal={restauracao:"Reservas",turismo:"Reservas",saude:"Marcações",beleza:"Marcações",fitness:"Inscrições",educacao:"Inscrições",retalho:"Encomendas",alimentar:"Encomendas",imobiliario:"Pedidos de visita",automovel:"Marcações",tecnologia:"Pedidos de demonstração",eventos:"Pedidos de orçamento"}[client.sector]||"Resultados";
 return {scenario,budget,impressions,clicks,conversions,goal,target:8};
}
function careerDue(client){return client.careerTask?.status==="scheduled"?client.careerTask.at:Infinity;}
function careerReady(client){return client.careerTask?.status==="ready";}
function scheduleCareerTask(client,type,at,extra={}){
 client.careerTask={type,status:"scheduled",at,...extra};
}
function deliverCareerTasks(){
 if(!state||state.finished)return;
 for(const client of state.clients){
  if(!client.visible||["lost","not-closed","declined","unfinished","unseen"].includes(client.status))continue;
  if(client.careerTask?.status==="scheduled"&&nowStamp()>=client.careerTask.at&&!client.pending&&state.currentEvent?.clientId!==client.id){
   const t=client.careerTask;t.status="ready";t.readyAt=nowStamp();
   if(t.type==="campaign")careerMessage(client,"Já temos os dados do teste de campanha. Pode analisar os indicadores e dizer-nos qual deve ser o próximo passo?",{careerCampaign:t.metrics});
   else if(t.type==="return")careerMessage(client,"Gostámos de trabalhar consigo. Temos um novo pedido de conteúdos e um orçamento de "+formatEuro(t.amount)+". Podemos definir as condições de um segundo projeto?",{careerReturn:true});
   else careerMessage(client,"Recebemos outra proposta cerca de 20% mais barata para o mesmo objetivo. O que diferencia o seu trabalho?",{careerCompetition:true});
  }
  if(client.careerTask)continue;
  if(client.status==="active"&&!client.pending&&client.waitingSince&&client.node>=2&&!client.competitionDone&&state.currentEvent?.clientId!==client.id&&(client.personality==="negociador"||stableHash(client.id)%3===0)){
   scheduleCareerTask(client,"competition",nowStamp());
   client.careerTask.status="ready";client.careerTask.readyAt=nowStamp();
   careerMessage(client,"Recebemos outra proposta cerca de 20% mais barata para o mesmo objetivo. O que diferencia o seu trabalho?",{careerCompetition:true});
  }else if(client.status==="won"&&!client.pending&&client.contentDelivery?.status==="reviewed"&&client.contentDelivery.score==="strong"&&!client.campaignDone&&!client.campaignScheduled){
   client.campaignScheduled=true;scheduleCareerTask(client,"campaign",Math.min(scheduleAfter(60),stamp(state.config.totalDays,END_MINUTE)),{metrics:careerMetrics(client)});
  }
 }
}
const coreDeliverTimeline=deliverTimeline;
deliverTimeline=function(){coreDeliverTimeline();deliverCareerTasks();};
const coreMaybeTrigger=maybeTriggerEvent;
maybeTriggerEvent=function(){if(state.clients.some(c=>careerReady(c)))return;coreMaybeTrigger();};
const corePendingCount=pendingActionCount;
pendingActionCount=function(){return corePendingCount()+state.clients.filter(c=>c.visible&&c.status==="won"&&careerReady(c)).length;};
function respondCareer(index,clientId=state.selected){
 const client=getClient(clientId),task=client?.careerTask;
 if(!task||task.status!=="ready"||client.pending||state.currentEvent?.clientId===client.id||state.finished)return;
 const choices=careerChoices(client,task.type),choice=choices[index];if(!choice)return;
 recordDecisionFeedback(client,choices,index,task.type==="campaign"?"Análise de resultados":task.type==="return"?"Fidelização":"Concorrência");
 client.messages.push({who:"player",text:choice.label,day:state.day,minute:state.minute});
 applyChoice(client,choice);const good=choiceScore(choice)===Math.max(...choices.map(choiceScore));
 client.careerTask=null;client.unread=false;
 careerMessage(client,choice.reply);
 if(task.type==="competition")client.competitionDone=true;
 if(task.type==="campaign"){
   client.campaignDone=true;client.campaignResult={...task.metrics,aligned:good};
   if(good&&client.trust>=70&&!state.returnAwarded&&state.day<state.config.totalDays){
    state.returnAwarded=true;scheduleCareerTask(client,"return",scheduleAfter(60),{amount:Math.max(150,Math.round((client.proposalAmount||300)*.6/50)*50)});
   }
 }
 if(task.type==="return"){client.returnDone=true;client.returnAccepted=good;client.returnAmount=good?task.amount:0;client.returnQuote=task.amount;}
 addMinutes(30);save();render();
}
const coreCommercialSummary=commercialSummary;
commercialSummary=function(){const s=coreCommercialSummary();const repeat=state.clients.filter(c=>c.returnAccepted);return {...s,closed:s.closed+repeat.reduce((n,c)=>n+c.returnAmount,0),lost:s.lost,returning:repeat.length};};
function careerProfile(){
 const history=state.decisionHistory||[];
 if(!history.length)return {name:"Perfil em construção",description:"São necessárias mais decisões para identificar um perfil predominante.",scores:[]};
 const accuracy=(skills)=>{const entries=history.filter(x=>skills.includes(x.skill));return entries.length?Math.round(100*entries.filter(x=>x.isBest).length/entries.length):null;};
 const approved=state.clients.filter(c=>c.contentDelivery?.status==="reviewed");
 const scores=[
  {name:"Estratega",label:"Estratégia",description:"Destaca-se na análise de necessidades, dados e prioridades.",score:accuracy(["discovery","planning"])},
  {name:"Negociador",label:"Negociação",description:"Defende o valor do trabalho e estabelece condições sustentáveis.",score:accuracy(["negotiation","scope","boundaries"])},
  {name:"Comunicador",label:"Comunicação",description:"Constrói relações de confiança e comunica os próximos passos.",score:accuracy(["communication"])},
  {name:"Criativo",label:"Criatividade",description:"Seleciona conteúdos coerentes com o briefing e o objetivo.",score:approved.length?Math.round(100*approved.reduce((n,c)=>n+(c.contentDelivery.score==="strong"?1:c.contentDelivery.score==="partial" ? .5 : 0),0)/approved.length):null},
  {name:"Gestor",label:"Organização",description:"Equilibra prazos, prioridades e limites do projeto.",score:accuracy(["planning","scope","boundaries"])}
 ];
 const observed=scores.filter(s=>s.score!==null);
 const best=observed.sort((a,b)=>b.score-a.score)[0];
 return best?{...best,scores}:{name:"Perfil em construção",description:"Ainda não existem decisões suficientes.",scores};
}
function careerCampaignCard(m){
 const pct=(a,b)=>b?(100*a/b).toLocaleString("pt-PT",{minimumFractionDigits:1,maximumFractionDigits:1})+"%":"—";
 const money=m.conversions?(m.budget/m.conversions).toLocaleString("pt-PT",{style:"currency",currency:"EUR"}):"—";
 return `<div class="campaign-card"><strong>Resultados do teste de campanha</strong><small>Indicadores fictícios · meta de custo por resultado: ${formatEuro(m.target)}</small><div class="campaign-grid">${[["Investimento",formatEuro(m.budget)],["Impressões",m.impressions.toLocaleString("pt-PT")],["Cliques",m.clicks.toLocaleString("pt-PT")+" · "+pct(m.clicks,m.impressions)], [m.goal,m.conversions],["Taxa de conversão",pct(m.conversions,m.clicks)],["Custo por resultado",money]].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join("")}</div></div>`;
}
function careerDecision(client){
 const task=client.careerTask;if(!task||task.status!=="ready")return "";
 const choices=careerChoices(client,task.type);
 const offset=stableHash(client.id+":"+task.type)%choices.length;
 return `<small class="eyebrow">${({campaign:"ANÁLISE DE RESULTADOS",competition:"PROPOSTA CONCORRENTE",return:"CLIENTE RECORRENTE"})[task.type]}</small>${Array.from({length:choices.length},(_,i)=>(i+offset)%choices.length).map(i=>action("career",esc(choices[i].label),`data-i="${i}"`)).join("")}`;
}
function careerReportSection(){
 const p=careerProfile(),campaigns=state.clients.filter(c=>c.campaignDone),returning=state.clients.filter(c=>c.returnAccepted).length;
 return `<section class="career-profile"><h2>Perfil profissional</h2><div class="career-profile-card"><small>PERFIL PREDOMINANTE</small><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>${p.scores.map(s=>`<div class="career-score"><span>${s.label}</span><b>${s.score===null?"Sem dados":s.score+"%"}</b><div><i style="width:${s.score??0}%"></i></div></div>`).join("")}<small>Indicadores de aprendizagem baseados nas decisões observadas.</small></div><div class="report-metrics"><div><b>${campaigns.length}</b><small>Campanhas analisadas</small></div><div><b>${returning}</b><small>Projetos de clientes recorrentes</small></div></div></section>`;
}
const coreReport=buildProfessionalReport;
buildProfessionalReport=function(){const base=coreReport();const p=careerProfile();const section=`<section class="panel" style="margin:12px 0"><h2>Perfil profissional — ${esc(p.name)}</h2><p>${esc(p.description)}</p>${p.scores.map(s=>`<p><b>${s.label}</b> · ${s.score===null?"Sem dados":s.score+"%"}</p>`).join("")}<p>Campanhas analisadas: ${state.clients.filter(c=>c.campaignDone).length} · Projetos recorrentes: ${commercialSummary().returning}</p></section>`;return base.replace("</main>",section+"</main>");};
