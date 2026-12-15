/* Treino focado: percurso independente que nunca altera o relatório original. */
const practiceLabels={discovery:"diagnóstico",communication:"comunicação",scope:"definição do âmbito",negotiation:"negociação",planning:"planeamento",boundaries:"limites profissionais"};
const practiceCases={
 discovery:[
  ["Cafetaria Aurora","Gostávamos de aumentar as vendas. Pode dizer-nos já que campanha deve ser feita?",["Perguntar quais os produtos prioritários, os clientes atuais e o resultado pretendido.","Propor anúncios para todas as pessoas da cidade.","Enviar imediatamente uma proposta de publicações."],"Um diagnóstico identifica o objetivo, o público e o ponto de partida antes de propor uma solução."],
  ["Estúdio Forma","O nosso Instagram não tem resultado. Será que devemos mudar para outra rede social?",["Solicitar os dados atuais, os conteúdos publicados e os objetivos da presença digital.","Mudar imediatamente para TikTok.","Aumentar a frequência de publicação sem analisar os dados."],"A escolha de canais deve resultar dos dados e dos objetivos, não de tendências isoladas."],
  ["Loja Nativa","Precisamos de chegar a mais pessoas e vender online. O público é toda a gente.",["Identificar quem compra atualmente, os problemas que resolve e os segmentos prioritários.","Criar uma mensagem genérica para todos.","Investir primeiro em alcance sem estabelecer critérios."],"Um público bem definido orienta a mensagem, os canais e a medição."]
 ],
 communication:[
  ["Clínica Horizonte","Já enviei os materiais. Não percebi o que acontece agora.",["Agradecer, confirmar o que recebeu e indicar o próximo passo e a data.","Responder apenas «Recebido».","Enviar várias ideias sem explicar qual será o passo seguinte."],"Uma resposta clara reduz a incerteza e estabelece expectativas."],
  ["Casa Atlântica","Não gostámos da primeira proposta. Não era bem isto que imaginávamos.",["Pedir exemplos concretos do que não funciona, resumir o pedido e acordar uma revisão.","Defender imediatamente o trabalho realizado.","Aceitar todas as alterações sem confirmar o que pretendem."],"Ouvir, clarificar e combinar um próximo passo permite responder ao feedback sem conflito."],
  ["Vitta Studio","A equipa tem dúvidas sobre o que vai ser publicado e quem aprova.",["Explicar a proposta, identificar o responsável pela aprovação e confirmar a data de validação.","Publicar e esclarecer a equipa depois.","Enviar ficheiros sem indicar o que precisa de aprovação."],"Comunique com clareza as responsabilidades e momentos de decisão."]
 ],
 scope:[
  ["Estúdio Horizonte","Queremos acrescentar uma newsletter e dois vídeos ao serviço que já foi aprovado.",["Identificar o que foi contratado, propor a inclusão adicional e apresentar o impacto no valor e no prazo.","Acrescentar tudo ao mesmo serviço e decidir o preço posteriormente.","Recusar o pedido sem explicar alternativas."],"Uma alteração exige clarificação do âmbito e das condições, antes de assumir novos compromissos."],
  ["Ponto Academia","Quantas alterações podemos pedir aos conteúdos?",["Definir rondas de revisão, prazos e condições para pedidos fora do âmbito.","Dizer que podem pedir alterações ilimitadas.","Evitar responder até à primeira entrega."],"Os limites devem ser claros antes do início do trabalho."],
  ["Mercado Raiz","A proposta diz que inclui gestão de redes sociais. Inclui também responder a mensagens todos os dias?",["Precisar os serviços, a frequência e os horários e confirmar se a resposta a mensagens é adicional.","Confirmar que inclui tudo, para facilitar a negociação.","Enviar a mesma proposta sem responder à pergunta."],"Descrever as entregas concretas evita expectativas diferentes das acordadas."]
 ],
 negotiation:[
  ["Impulso Fitness","Outro profissional apresentou um orçamento 20% mais baixo. Consegue igualar?",["Comparar os serviços incluídos e explicar o valor; se necessário, propor uma opção de âmbito reduzido.","Igualar o preço mantendo todas as entregas.","Desvalorizar o outro profissional sem conhecer a proposta."],"Negocie condições e valor, em vez de baixar o preço sem contrapartidas."],
  ["Brasa do Bairro","Só temos 350 €, mas querem manter todas as ações e revisões.",["Apresentar uma opção ajustada ao orçamento e explicar o que fica de fora.","Aceitar as mesmas tarefas sem calcular recursos.","Recusar sem explorar as prioridades."],"Uma negociação sustentável combina investimento, prioridades e capacidade de execução."],
  ["Órbita Digital","Se pagar tudo já, oferece uma campanha adicional?",["Avaliar o custo e apresentar uma alternativa ou um desconto limitado e fundamentado.","Oferecer a campanha sem estimar o trabalho.","Aumentar o preço inicialmente acordado sem explicar."],"Qualquer vantagem comercial deve ter condições transparentes e sustentáveis."]
 ],
 planning:[
  ["Farol Tours","As fotografias ainda não chegaram, mas a campanha tem de arrancar amanhã.",["Identificar o que depende dos materiais, preparar tarefas possíveis e acordar um plano de contingência.","Esperar sem comunicar até ao momento de lançamento.","Garantir a entrega completa sem os materiais."],"Planeie dependências e informe o cliente dos riscos antes do prazo."],
  ["Nova Escola","A coordenação só poderá aprovar na sexta-feira. A publicação está prevista para quinta.",["Rever o calendário com o responsável e ajustar a publicação após aprovação.","Publicar antes de receber a aprovação.","Manter o calendário sem informar ninguém."],"O calendário deve incluir as aprovações e os responsáveis."],
  ["Viva Eventos","Tenho três pedidos urgentes para o mesmo dia. Pode assumir todos?",["Verificar a capacidade, estabelecer prioridades e confirmar prazos realistas.","Prometer todos os pedidos para o mesmo dia.","Adiar todos os pedidos sem consultar o cliente."],"Gerir prioridades e capacidade protege os compromissos assumidos."]
 ],
 boundaries:[
  ["Clínica Viva","Pode garantir que teremos 100 marcações com esta campanha?",["Explicar as variáveis, definir uma meta realista e propor indicadores de acompanhamento.","Garantir 100 marcações para conquistar o cliente.","Evitar falar de resultados."],"Não prometa resultados que dependem de fatores fora do seu controlo."],
  ["Lume Atelier","Para ser mais rápido, envio-lhe a palavra-passe pessoal da minha conta.",["Explicar como partilhar permissões de trabalho sem divulgar palavras-passe pessoais.","Pedir a palavra-passe e guardá-la para futuras campanhas.","Criar uma conta nova sem autorização."],"Proteja as credenciais pessoais e use permissões próprias para colaboração."],
  ["Nexos Studio","Queremos uma alteração nova depois de consumir todas as rondas acordadas.",["Explicar o limite já acordado e apresentar as condições de uma ronda adicional.","Fazer a alteração gratuitamente sem definir limites.","Interromper a comunicação com o cliente."],"É possível manter uma boa relação e proteger os limites profissionais simultaneamente."]
 ]
};
let focusPractice=null;
function practiceTarget(){
 const key=reportSkillSummary().improvements[0]?.key||"discovery";
 return {key,label:practiceLabels[key]||practiceLabels.discovery};
}
function beginFocusPractice(skill){
 if(!state?.finished)return;
 const key=Object.hasOwn(practiceCases,skill)?skill:practiceTarget().key;
 const cases=practiceCases[key].map((row,index)=>{
  const offset=(stableHash(key+":"+index+":"+Date.now())%3);const options=row[2].map((label,i)=>({label,correct:i===0}));
  return {company:row[0],question:row[1],options:[...options.slice(offset),...options.slice(0,offset)],feedback:row[3]};
 });
 focusPractice={stateRef:state,key,cases,index:0,answers:[]};render();
}
function chooseFocusPractice(i){
 const p=focusPractice,q=p?.cases[p.index];
 if(!p||p.answers.length!==p.index||!q||!q.options[i])return;
 p.answers.push({choice:i,correct:q.options[i].correct});render();
}
function advanceFocusPractice(){
 const p=focusPractice;if(!p||p.answers.length!==p.index+1)return;
 p.index++;render();
}
function focusPracticeView(){
 const p=focusPractice,label=practiceLabels[p.key],count=p.cases.length;
 const done=p.index>=count,correct=p.answers.filter(a=>a.correct).length;
 if(done)return `<section class="page practice-page">${brand}<small class="eyebrow">TREINO CONCLUÍDO</small><h1>Treino de ${esc(label)}</h1><div class="practice-score"><b>${correct}/${count}</b><small>Decisões alinhadas com a boa prática</small></div><p>${correct===count?"Excelente! Identificou a melhor abordagem em todas as situações.":"Reveja as sugestões e pratique novamente para consolidar esta competência."}</p><small>O resultado da simulação original não foi alterado.</small><div class="practice-actions">${action("practice-back","Voltar ao relatório",'class="primary"')}${action("practice-retry","Repetir treino")}</div></section>`;
 const q=p.cases[p.index],answered=p.answers[p.index],correctAnswer=q.options.find(o=>o.correct);
 return `<section class="page practice-page">${brand}<small class="eyebrow">TREINO PERSONALIZADO</small><h1>Treinar ${esc(label)}</h1><div class="practice-progress"><span>Situação ${p.index+1} de ${count}</span><div>${p.cases.map((_,i)=>`<i class="${i<=p.index?"active":""}"></i>`).join("")}</div></div><div class="practice-client"><small>${esc(q.company)}</small><p>${esc(q.question)}</p></div><div class="practice-options">${q.options.map((o,i)=>action("practice-choice",esc(o.label),`data-i="${i}" class="practice-option ${answered?(o.correct?"correct":answered.choice===i?"incorrect":""):""}" ${answered?"disabled":""}`)).join("")}</div>${answered?`<div class="practice-feedback ${answered.correct?"good":"revise"}" role="status"><b>${answered.correct?"Boa decisão":"Há uma abordagem mais adequada"}</b><p>${esc(q.feedback)}</p>${!answered.correct?`<small>Resposta recomendada: ${esc(correctAnswer.label)}</small>`:""}</div>`:""}<div class="practice-actions">${answered?action("practice-next",p.index===count-1?"Ver resultado do treino":"Próxima situação",'class="primary"'):""}${action("practice-back","Voltar ao relatório")}</div></section>`;
}
