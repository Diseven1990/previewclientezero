/* Cliente Zero — mensagens naturais e anexos simulados, sem serviços externos. */
const dialogueCoreChoose=choose;
choose=function(index,id=state.selected){
 const client=getClient(id),before=client?.pending;
 dialogueCoreChoose(index,id);
 if(!client||state.finished||!client.pending||client.pending===before)return;
 const p=client.pending,seed=stableHash(client.id+":"+client.node+":"+client.messages.length);
 const delay={exigente:90,indeciso:120,negociador:60,desinformado:90,ausente:180,fiel:45}[client.personality]||75;
 p.at=scheduleAfter(delay+(seed%3)*15);
 // Preserve substantive feedback and original decision consequences; vary greeting only.
 const leads=client.personality==="fiel"?["Obrigado pela resposta! ","Agradeço a atenção. ",""]:client.personality==="exigente"?["Certo. ","Agradeço o esclarecimento. ",""]:client.personality==="indeciso"?["Deixe-me pensar. ","Percebo. ",""]:["Obrigado pela informação. ","Percebo. ",""];
 const lead=leads[seed%leads.length];
 if(lead&&!p.outcome&&!/^(Obrigado|Percebo|Certo|Agradeço)/i.test(p.reply))p.reply=lead+p.reply;
 save();render();
};
const dialogueCoreMaterials=requestClientMaterial;
requestClientMaterial=function(id,key){
 const cl=getClient(id),before=cl?.materialRequests?.[key];
 dialogueCoreMaterials(id,key);
 const req=cl?.materialRequests?.[key];
 if(req&&req!==before&&req.status==="waiting"){
   const delay=cl.personality==="ausente"?150:cl.personality==="fiel"?45:60+(stableHash(cl.id+key)%3)*15;
   req.at=scheduleAfter(delay);save();render();
 }
};
function dialogueAttachments(client,m){
 if(Array.isArray(m.attachments))return m.attachments;
 if(m.materialUpdate){
  if(/fotografias/i.test(m.text))return ["references"];
  if(/acesso/i.test(m.text))return ["access"];
 }
 return [];
}
const dialogueCoreTimeline=deliverTimeline;
deliverTimeline=function(){
 dialogueCoreTimeline();
 if(!state||state.finished)return;
 // Batched deliveries can arrive after a time jump. Display the actual virtual chronology.
 for(const cl of state.clients)cl.messages.sort((a,b)=>stamp(a.day,a.minute)-stamp(b.day,b.minute));
 for(const cl of state.clients){
  if(!cl.visible)continue;
  if(cl.status==="won"&&!cl.initialAttachments){
   cl.initialAttachments=true;
   const autoPhotos=clientDocuments(cl).some(d=>d.key==="photos"&&d.ready);
   const autoAccess=clientDocuments(cl).some(d=>d.key==="access"&&d.ready);
   const attachments=["logo","brief",...(autoPhotos?["references"]:[]),...(autoAccess?["access"]:[])];
   const text="Para facilitar o arranque, deixo aqui o logótipo e o briefing"+(autoPhotos?", juntamente com referências visuais":"")+(autoAccess?" e a confirmação de acesso":"")+".";
   cl.messages.push({who:"client",text,attachments,day:state.day,minute:state.minute});
   cl.unread=true;
  }
  for(const m of cl.messages)if(m.materialUpdate&&!m.attachments){
   m.attachments=/fotografias/i.test(m.text)?["references"]:/acesso/i.test(m.text)?["access"]:[];
   if(m.attachments.includes("references"))m.text="Já partilhei referências visuais para orientar o trabalho. Pode consultar o anexo.";
   if(m.attachments.includes("access"))m.text="O acesso de trabalho foi disponibilizado na simulação. Confirme a informação no anexo.";
  }
  if(cl.status!=="active"||!cl.waitingSince||cl.pending||state.currentEvent?.clientId===cl.id||careerReady(cl))continue;
  const threshold=cl.personality==="exigente"||cl.personality==="negociador"?150:cl.personality==="fiel"?300:210;
  if(nowStamp()-cl.waitingSince<threshold||cl.reminderFor===cl.waitingSince)continue;
  cl.reminderFor=cl.waitingSince;
  const texts={exigente:"Pode confirmar o ponto que ficou em aberto? Precisamos de fechar as condições para avançar.",negociador:"Ainda não recebi resposta sobre este ponto. Consegue dar-me uma atualização?",indeciso:"Só para confirmar: teremos oportunidade de esclarecer este assunto hoje?",ausente:"Voltei agora a estar disponível. Quando puder, dê-me uma atualização.",fiel:"Olá de novo! Quando tiver disponibilidade, agradeço uma atualização sobre o pedido."};
  cl.messages.push({who:"client",text:texts[cl.personality]||"Olá! Gostaria de saber se já tem uma atualização sobre o nosso pedido.",dialogueReminder:true,day:state.day,minute:state.minute});
  cl.unread=true;pushNotification(cl,"Lembrete de "+cl.person+" · "+cl.company);
 }
};
const dialogueAttachmentMeta={
 logo:{name:"Logótipo da marca",detail:"Identidade visual · SVG",icon:"logo"},
 brief:{name:"Briefing do projeto",detail:"Documento de trabalho",icon:"brief"},
 references:{name:"Referências visuais",detail:"Imagem de exemplo · WebP",icon:"references"},
 access:{name:"Acesso às contas",detail:"Confirmação de acesso simulado",icon:"access"}
};
function attachmentGraphic(client,key){
 if(key==="logo")return projectLogo(client,"brief-logo");
 if(key==="references")return `<img src="assets/${contentVisualPack(client).replace("pack-","content-")}.webp" alt="Referências visuais de campanha para o setor" loading="lazy">`;
 const icons={brief:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h6"/>',access:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 4v3"/>'};
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]||icons.brief}</svg>`;
}
function dialogueAttachmentCards(client,m){
 const items=dialogueAttachments(client,m).filter(k=>dialogueAttachmentMeta[k]);
 if(!items.length)return "";
 return `<div class="chat-attachments">${items.map(k=>{const a=dialogueAttachmentMeta[k];return action("attachment-open",`<span class="attachment-thumb">${attachmentGraphic(client,k)}</span><span class="attachment-copy"><b>${a.name}</b><small>${a.detail}</small></span><span class="attachment-view">Ver</span>`,`class="chat-attachment" data-key="${k}" aria-label="Pré-visualizar ${a.name}"`)}).join("")}</div>`;
}
function attachmentDialog(client,key){
 const meta=dialogueAttachmentMeta[key];if(!meta||!client)return "";
 let body="";
 if(key==="logo")body=`<div class="attachment-logo-large">${projectLogo(client,"brief-logo")}</div><strong>${esc(client.company)}</strong><p>Identidade visual fictícia da empresa.</p>`;
 if(key==="references")body=`<div class="attachment-image-large">${attachmentGraphic(client,key)}</div><p>Exemplo visual do setor, disponibilizado para consulta no contexto da atividade. Não representa fotografias reais da empresa.</p>`;
 if(key==="brief"){const d=contentChallengeFor(client).brief;body=`<div class="attachment-document"><small>${esc(client.company)}</small><h3>Briefing de trabalho</h3>${[["Objetivo",d.goal],["Público-alvo",d.audience],["Oferta",d.offer],["Ação esperada",d.action]].map(([k,v])=>`<div><b>${k}</b><p>${esc(v||"A confirmar")}</p></div>`).join("")}</div>`;}
 if(key==="access")body=`<div class="attachment-access">${attachmentGraphic(client,key)}<strong>Acesso simulado disponibilizado</strong><p>Este recurso representa a confirmação de permissões de trabalho. Não inclui credenciais, palavras-passe ou acesso a contas reais.</p></div>`;
 return `<section class="attachment-overlay" role="dialog" aria-modal="true" aria-labelledby="attachment-heading"><div class="attachment-dialog"><header><div><small>ANEXO SIMULADO</small><h2 id="attachment-heading">${meta.name}</h2></div>${action("attachment-close","×",'class="attachment-close" aria-label="Fechar anexo"')}</header><div class="attachment-preview">${body}</div></div></section>`;
}
