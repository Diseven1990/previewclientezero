/* Cliente Zero — client memory and simulated customer feedback.
   All feedback is derived from the current session, never a real review service. */
function clientCommitments(client) {
  const messages=(client.messages||[]).filter(m=>m.who==="player"&&!m.commercialProposal);
  const rules=[
    {key:"unlimited",test:/alterações (?:ilimitadas|sem limite|que forem pedidas)|revisões ilimitadas|fazemos todas as alterações/i, label:"Alterações sem limite"},
    {key:"scope",test:/consigo incluir tudo|acrescento tudo|faço tudo, mas sem atualizar|incluir tudo sem|aceito tudo|faço tudo pelo mesmo/i,label:"Inclusão de todos os pedidos"},
    {key:"guarantee",test:/garanto resultados|garantir resultados acima|garanto que os resultados/i,label:"Garantia de resultados"},
    {key:"price",test:/posso começar já com .+ por\s+[\d .]+\s*€/i,label:"Valor inicialmente indicado"},
    {key:"rush",test:/consigo antecipar tudo dois dias|trabalho durante a noite|começo hoje e vamos acertando/i,label:"Prazo antecipado"}
  ];
  return rules.flatMap(rule=>{
    const msg=[...messages].reverse().find(m=>rule.test.test(m.text));
    if(!msg)return [];
    const later=messages.slice(messages.indexOf(msg)+1);
    if(later.some(m=>/atualizo o âmbito|atualizar a proposta|registo o acordo|propor reduzir entregáveis|aprovamos recursos adicionais|explico o impacto|separar prioridades|ajustamos a data|aprovar.*(?:preço|prazo)|rever o trabalho/i.test(m.text)))return [];
    return [{key:rule.key,label:rule.label,text:msg.text,day:msg.day,minute:msg.minute}];
  });
}
function proposalMemoryConflict(client,selected) {
  const old=clientCommitments(client);
  const price=old.find(x=>x.key==="price");
  const amount=price?.text.match(/por\s+([\d .]+)\s*€/i)?.[1];
  const conflicts=[
    old.find(x=>x.key==="unlimited"&&selected.revisions.count!==99&&selected.revisions.correct),
    old.find(x=>x.key==="scope"&&selected.scope.correct),
    price&&amount&&Number(amount.replace(/[^0-9]/g,""))!==selected.price.amount?price:null,
    old.find(x=>x.key==="rush"&&selected.deadline.days>2),
    old.find(x=>x.key==="guarantee")
  ].filter(Boolean);
  return conflicts.find(x=>!(client.memoryChecks||[]).some(m=>m.key===x.key&&m.text===x.text))||null;
}
function recordClientMemoryCheck(client,commitment,context) {
  client.memoryChecks??=[];
  if(client.memoryChecks.some(x=>x.key===commitment.key&&x.text===commitment.text))return;
  client.memoryChecks.push({...commitment,context,checkedDay:state.day,checkedMinute:state.minute});
  client.trust=clamp(client.trust-4);
  state.dailyFeedback.push({day:state.day,clientId:client.id,context:"Coerência com o cliente",chosen:commitment.text,recommended:"Clarifique o que mudou, justifique a alteração e confirme as novas condições antes de avançar.",lesson:"O cliente recorda as promessas anteriores. Uma proposta profissional deve ser coerente ou renegociada de forma transparente."});
}
function experienceProposalReply(commitment) {
  const notes={
    unlimited:"Antes tinha indicado que faria as alterações que fossem pedidas. Agora existem limites. Podemos confirmar quantas revisões estão realmente incluídas?",
    scope:"Tinha indicado que conseguiria incluir todos os pedidos. Esta proposta parece ter um âmbito mais delimitado. Pode esclarecer o que fica de fora?",
    price:"Já me tinha indicado outro valor no início da conversa. Antes de avançarmos, gostaria de perceber por que razão este preço mudou.",
    rush:"Tinha-nos dado a entender que conseguiria antecipar o trabalho. Este calendário é diferente. Pode confirmar qual é o prazo realista?",
    guarantee:"Tinha garantido resultados antes de conhecer todas as condições. Prefiro que fiquem claros os objetivos a trabalhar, sem garantias que não consegue controlar."
  };
  return notes[commitment.key]||"Pode esclarecer a diferença relativamente ao que combinámos?";
}
function experienceEventMemory(client,choice) {
  const last=(client.agreements||[]).filter(x=>x.context==="Proposta comercial").at(-1);
  if(!last||client.status!=="won")return null;
  const label=choice.label||"";
  let key=null;
  if(/aumentar o preço sem alterar/i.test(label))key="contract-price";
  if(/aceitar imediatamente todas as novas indicações/i.test(label))key="contract-scope";
  if(/aceitar imediatamente\.$/i.test(label))key="contract-time";
  if(!key||(client.memoryChecks||[]).some(x=>x.key===key))return null;
  const reminder={key,label:"Condições aceites",text:last.text,day:last.day,minute:last.minute};
  recordClientMemoryCheck(client,reminder,"Imprevisto");
  if(key==="contract-price")return "Recordo que já tínhamos aceite o valor da proposta. Uma mudança de preço precisa de uma justificação.";
  if(key==="contract-scope")return "Recordo que tínhamos aprovado um âmbito. Precisamos de confirmar o que muda antes de aceitar todos os novos pedidos.";
  return "Já tínhamos acordado um calendário. Antes de alterar a data, confirme se as entregas continuam a ser exequíveis.";
}
function clientReview(c) {
  const history=(state.decisionHistory||[]).filter(x=>x.clientId===c.id);
  const replies=(c.messages||[]).filter(m=>m.who==="player");
  const aligned=history.filter(x=>x.isBest).length;
  const rate=history.length?aligned/history.length:0;
  const delivered=c.contentDelivery?.status==="reviewed"&&c.contentDelivery.score==="strong";
  let rating=Math.round(1+2*(clamp(c.trust)/100)+1.5*rate+(delivered ? .5 : 0));
  if(!replies.length)rating=1;
  else if(c.status==="lost")rating=Math.min(2,rating);
  else if(c.status==="not-closed")rating=Math.min(3,rating);
  else if(c.status==="declined")rating=Math.min(3,rating);
  else if(c.status!=="won"||!delivered)rating=Math.min(4,rating);
  rating=Math.min(5,Math.max(1,rating));
  const memories=c.memoryChecks||[];
  const feedback=(state.dailyFeedback||[]).filter(x=>x.clientId===c.id);
  const strongest=history.filter(x=>x.isBest).reduce((acc,x)=>(acc[x.skill]=(acc[x.skill]||0)+1,acc),{});
  const top=Object.entries(strongest).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const praise={discovery:"Fez perguntas que ajudaram a compreender o nosso negócio e as nossas necessidades.",communication:"A comunicação foi clara e ajudou-nos a perceber os próximos passos.",scope:"Delimitou o trabalho de forma clara e protegeu as condições acordadas.",negotiation:"Conseguiu negociar as condições e explicar o valor do trabalho.",planning:"Organizou bem os prazos e os próximos passos.",boundaries:"Soube gerir os limites do projeto e os pedidos adicionais."}[top];
  const issues={
    "contract-price":"Houve uma alteração ao preço que já tínhamos aceite.",
    "contract-scope":"Alguns pedidos novos alteravam o âmbito anteriormente aprovado.",
    "contract-time":"A alteração do prazo não foi devidamente enquadrada.",
    unlimited:"Tivemos de esclarecer o número de revisões que estava incluído.",
    scope:"Tivemos de esclarecer o que estava incluído na proposta.",
    price:"O preço apresentado inicialmente precisou de ser revisto.",
    rush:"Precisámos de confirmar o prazo, porque as condições mudaram.",
    guarantee:"Foi necessário clarificar as expectativas sobre os resultados."
  };
  const lesson=memories.length?issues[memories.at(-1).key]:null;
  let title,body;
  if(!replies.length){title="Ficámos sem resposta";body="Contactámos este profissional, mas não recebemos uma resposta durante a simulação.";}
  else if(c.status==="won"&&delivered){title=rating>=5?"Excelente acompanhamento":"Projeto concluído";body=[praise||"A proposta foi aceite e o conteúdo final correspondeu ao briefing.",c.contentDelivery.attempts>1?"Foi necessário rever a primeira entrega, mas o conteúdo final foi aprovado.":"O conteúdo final foi aprovado.",lesson].filter(Boolean).join(" ");}
  else if(c.status==="won"){title="Boa proposta, entrega por concluir";body=[praise||"Conseguimos chegar a um acordo comercial.","A proposta foi aceite, mas a entrega ainda não ficou aprovada no final da sessão.",lesson].filter(Boolean).join(" ");}
  else if(c.status==="lost"){title="Não conseguimos avançar";body=[c.lossReason==="timeout"?"O tempo de resposta foi demasiado longo e acabámos por procurar outra solução.":"A negociação terminou sem conseguirmos manter a confiança necessária.",lesson||((feedback.at(-1)?.recommended)? "Gostaríamos de ter recebido uma resposta mais clara e adequada ao que pedimos.":null)].filter(Boolean).join(" ");}
  else if(c.status==="not-closed"||c.status==="declined"){title="A proposta não avançou";body=[praise,"Não conseguimos chegar a um acordo nas condições apresentadas.",lesson].filter(Boolean).join(" ");}
  else {title="Processo por concluir";body=[praise||"O contacto foi iniciado, mas a negociação não ficou concluída.",lesson].filter(Boolean).join(" ");}
  return {client:c,rating,title,body};
}
function clientReviews(){return state.clients.filter(c=>c.visible&&c.messages?.some(m=>m.who==="client")).map(clientReview);}
function reviewStars(rating){return `<span class="review-stars" role="img" aria-label="${rating} de 5 estrelas">${Array.from({length:5},(_,i)=>`<span aria-hidden="true" class="${i<rating?"filled":"empty"}">★</span>`).join("")}</span>`;}
function reviewSection(){
  const reviews=clientReviews();
  if(!reviews.length)return '<section class="review-section"><h2>Avaliações dos clientes</h2><p>Sem contactos recebidos nesta sessão.</p></section>';
  const average=reviews.reduce((n,r)=>n+r.rating,0)/reviews.length;
  return `<section class="review-section"><h2>Avaliações dos clientes</h2><div class="review-overview"><div><div class="review-average">${average.toLocaleString("pt-PT",{minimumFractionDigits:1,maximumFractionDigits:1})}<small>/5</small></div>${reviewStars(Math.round(average))}<small>${reviews.length} avaliações simuladas</small></div><div class="review-breakdown">${[5,4,3,2,1].map(n=>{const count=reviews.filter(r=>r.rating===n).length;return `<div class="review-bar"><span>${n} ★</span><span class="review-track"><i style="width:${100*count/reviews.length}%"></i></span><b>${count}</b></div>`}).join("")}</div></div><div class="review-list">${reviews.map(r=>`<article class="review-card"><header>${clientAvatar(r.client)}<div><b>${esc(r.client.person)}</b><small>${esc(r.client.company)}</small></div><span class="review-simulated">Simulada</span></header>${reviewStars(r.rating)}<h3>${esc(r.title)}</h3><p>${esc(r.body)}</p></article>`).join("")}</div><small>Feedback fictício baseado exclusivamente nas decisões da simulação. Não representa avaliações reais.</small></section>`;
}
