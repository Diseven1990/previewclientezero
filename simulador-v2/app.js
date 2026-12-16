const sessionStore = (() => {
  const memory = new Map();
  try {
    const storage = window.localStorage;
    storage.setItem("cliente-zero-storage-check", "1");
    storage.removeItem("cliente-zero-storage-check");
    return storage;
  } catch {
    return { volatile:true, getItem:key => memory.get(key) ?? null, setItem:(key,value) => memory.set(key,value), removeItem:key => memory.delete(key) };
  }
})();
const STORAGE_KEY = "cliente-zero-session-v1";
const CATALOG_HISTORY_KEY = "cliente-zero-recent-clients-v1";
const SESSION_TTL = 24 * 60 * 60 * 1000;
const TUTORIAL_KEY = "cliente-zero-tutorial-seen-v2";
const SOUND_KEY = "cliente-zero-sound";
const DIFFICULTY_KEY = "cliente-zero-difficulty";
let notificationsOpen = false;
let agendaOpen = false;
let projectScrollTop = 0;
let simpleWorkspaceTab = "conversation";
let fullscreenError = "";
let resetConfirmUntil = 0;
const IS_EMBEDDED = typeof window !== "undefined" && window.self !== window.top;
let visualTheme = "light";
let soundEnabled = typeof sessionStore !== "undefined" && sessionStore.getItem(SOUND_KEY) === "on";
let selectedDifficulty = typeof sessionStore !== "undefined" && ["guided", "professional", "challenge"].includes(sessionStore.getItem(DIFFICULTY_KEY)) ? sessionStore.getItem(DIFFICULTY_KEY) : "professional";

const difficultyProfiles = {
  guided: { label:"Orientado", eventChance:-.18, patience:8, negativeFactor:.72, cue:"Mais contexto e clientes mais pacientes." },
  professional: { label:"Profissional", eventChance:0, patience:0, negativeFactor:1, cue:"Equilíbrio entre autonomia e pressão real." },
  challenge: { label:"Desafiador", eventChance:.2, patience:-8, negativeFactor:1.25, cue:"Mais imprevistos e menor margem para erros." }
};

function playSystemSound(kind = "notification") {
  if (!soundEnabled || typeof window === "undefined") return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = kind === "success" ? 720 : 560;
    gain.gain.setValueAtTime(.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.05, audio.currentTime + .01);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .16);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + .18);
  } catch {}
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  sessionStore.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
  if (soundEnabled) playSystemSound("success");
  render();
}

const skillNames = {
  discovery: "Descoberta de necessidades",
  communication: "Comunicação",
  scope: "Limites do projeto",
  negotiation: "Negociação",
  planning: "Planeamento",
  boundaries: "Limites profissionais"
};

const feedbackLessons = {
  discovery: "Faça perguntas antes de avançar para uma solução.",
  communication: "Explique a sua decisão com clareza e confirme se o cliente ficou alinhado.",
  scope: "Registe exatamente o que está incluído antes de começar.",
  negotiation: "Apresente alternativas em vez de aceitar ou recusar sem contexto.",
  planning: "Confirme etapas, responsáveis, datas e aprovações antes de executar.",
  boundaries: "Proteja os limites acordados e explique o impacto de novos pedidos."
};

const clientTemplates = [
  {
    id: "restaurant", sector: "restauracao", initials: "MS", person: "Marta Silva", photo: "assets/marta-silva.webp", company: "Restaurante Pátio 21", channel: "whatsapp",
    logo: "P21", logoAsset: "assets/logos/patio-21.svg", brandColor: "#b64b2b", intro: "Olá! Sou a Marta, responsável pelo Restaurante Pátio 21. Encontrei o seu contacto através de uma recomendação e é a primeira vez que falamos.",
    subject: "Precisamos de ajuda com o Instagram", trust: 58, patience: 70,
    nodes: [
      { text: "Queremos melhorar o Instagram do restaurante. Precisávamos de publicações mais modernas e que chegassem a mais pessoas. Consegue ajudar?", choices: [
        c("Claro. Posso já preparar 12 publicações por 250 €.", "Ainda nem expliquei bem o que precisamos. Esse preço inclui o quê?", -10, -7, {negotiation:-1, discovery:-1}),
        c("Antes de apresentar uma proposta, gostava de perceber o objetivo, o público e os resultados que procuram.", "Sim, faz sentido. O nosso problema principal é termos poucas reservas durante a semana.", 10, 2, {discovery:2, communication:1}),
        c("Envie-me o logótipo e algumas páginas de que goste.", "Posso enviar, mas isso chega para fazer uma proposta?", -2, -1, {discovery:0}),
        c("Para crescer será necessário investir em anúncios. Qual é o orçamento?", "Ainda nem sei se queremos anúncios. Queria perceber primeiro o que recomenda.", -7, -5, {communication:-1})
      ]},
      { text: "Queremos chegar a toda a gente. O restaurante é para qualquer pessoa que goste de comer bem.", choices: [
        c("Perfeito, então definimos o público como toda a gente.", "Parece-me muito abrangente, mas se acha que funciona...", -6, 0, {discovery:-1}),
        c("Pode dizer-me quem reserva mais durante a semana e em que dias têm mais lugares disponíveis?", "Sobretudo casais dos 30 aos 50 e pequenos grupos. Terças e quartas são os dias mais fracos.", 11, 2, {discovery:2}),
        c("O público ideal são jovens, porque usam mais o Instagram.", "Mas muitos dos nossos clientes têm mais de 35 anos.", -10, -4, {communication:-1, discovery:-1}),
        c("Podemos decidir isso mais tarde. Para já, falemos das cores.", "Preferia que primeiro percebesse o negócio.", -8, -3, {discovery:-1})
      ]},
      { text: "Temos 300 € por mês. Queríamos publicações, vídeos, fotografias, anúncios e alguém a responder às mensagens.", choices: [
        c("Consigo incluir tudo nesse valor.", "Ótimo! Então fica tudo garantido, certo?", 2, 0, {scope:-2, boundaries:-2}),
        c("Com esse orçamento temos de definir prioridades. Posso apresentar opções com diferentes entregáveis.", "Prefiro isso. Mostre-me o que consegue fazer com os 300 € e uma opção mais completa.", 12, 3, {scope:2, negotiation:2}),
        c("Esse orçamento é demasiado baixo.", "Não esperava uma resposta tão direta. Talvez procure outra pessoa.", -16, -10, {communication:-2}),
        c("Podemos começar sem orçamento e acertamos no final.", "Não me sinto confortável sem saber quanto vou pagar.", -12, -5, {negotiation:-2})
      ]},
      { text: "Além do que já falámos, queríamos também quatro vídeos e a cobertura de um evento. Conseguimos incluir tudo no mesmo valor?", choices: [
        c("Sim, faço esse esforço para fecharmos o projeto.", "Perfeito. Provavelmente também vamos precisar de mais algumas coisas depois.", 3, -2, {boundaries:-2, scope:-2}),
        c("Posso acrescentar, mas teremos de rever o valor ou substituir alguns dos entregáveis atuais.", "Compreendo. Envie-me as duas alternativas.", 10, 2, {boundaries:2, negotiation:2}),
        c("Não. Isso não estava combinado.", "Podia ter explicado melhor as alternativas.", -9, -5, {communication:-1, boundaries:1}),
        c("Ignoro o pedido e envio a proposta original novamente.", "Recebeu a minha mensagem sobre os vídeos?", -12, -8, {communication:-2})
      ]},
      { text: "Para fecharmos o projeto, preferimos trocar duas publicações por dois vídeos e manter o valor. Como formalizamos o acordo?", choices: [
        c("Sim. Começo hoje.", "E não precisa de confirmar mais nada connosco?", -5, 0, {planning:-1}),
        c("Sim. Envio primeiro o resumo final, calendário, condições e responsáveis pela aprovação.", "Perfeito. Assim ficamos todos alinhados. Vamos avançar!", 14, 4, {planning:2, communication:1}, "won"),
        c("Antes disso, talvez seja melhor aumentar novamente o orçamento.", "Mas já tínhamos chegado a acordo.", -13, -9, {negotiation:-2}, "lost"),
        c("Envio os primeiros conteúdos e depois tratamos das condições.", "Preferimos não começar sem tudo definido.", -9, -5, {planning:-2})
      ]}
    ]
  },
  {
    id: "clinic", sector: "saude", initials: "MS", person: "Miguel Santos", photo: "assets/miguel-santos.webp", company: "Clínica Sorriso", channel: "email",
    logo: "CS", logoAsset: "assets/logos/clinica-sorriso.svg", brandColor: "#2386a8", intro: "Bom dia. O meu nome é Miguel Santos e estou a acompanhar o marketing da Clínica Sorriso. Vi alguns trabalhos seus e gostava de perceber se tem disponibilidade para uma campanha nova.",
    subject: "Campanha para captar novos pacientes", trust: 62, patience: 62,
    nodes: [
      { text: "Queremos atrair mais pacientes para os tratamentos de higiene oral. Eu acompanho a campanha, mas a diretora clínica aprova toda a comunicação.", choices: [
        c("Ótimo, basta dizer-me que tipo de anúncios prefere.", "Antes disso precisamos de alinhar os objetivos e as regras clínicas.", -7, -2, {discovery:-1}),
        c("Podemos reunir com os dois decisores para definir objetivo, público, limitações e processo de aprovação?", "Sim. Assim evitamos mensagens que a direção clínica não possa aprovar.", 12, 3, {discovery:2, planning:1}),
        c("É melhor ser apenas uma pessoa a decidir tudo.", "A diretora tem de validar a informação clínica.", -11, -6, {communication:-2}),
        c("Crio duas campanhas e cada um escolha a sua.", "Isso duplicaria trabalho sem resolver os critérios de decisão.", -7, -3, {scope:-1})
      ]},
      { text: "A diretora quer comunicar sobretudo com famílias. Eu acho que devíamos procurar jovens adultos porque interagem mais nas redes sociais.", choices: [
        c("Fazemos uma mensagem que tente falar com toda a gente.", "Receio que fique demasiado genérica.", -6, -3, {discovery:-1}),
        c("Vamos analisar quem procura este tratamento, a capacidade disponível e o valor de cada segmento antes de escolher.", "Temos muitas vagas ao final da tarde e a maioria das marcações vem de adultos entre os 30 e os 50 anos.", 12, 3, {discovery:2, communication:1}),
        c("Os jovens são melhores porque usam mais o Instagram.", "Usar uma rede social não significa precisar deste tratamento.", -11, -6, {discovery:-2}),
        c("Podemos decidir o público depois de lançar os anúncios.", "Não quero gastar orçamento sem saber com quem estamos a falar.", -9, -5, {planning:-1})
      ]},
      { text: "Queremos conteúdos para redes sociais, anúncios, e-mail marketing, uma página de campanha e resultados em duas semanas.", choices: [
        c("Aceito tudo e garanto resultados em duas semanas.", "Ótimo. Vou transmitir à direção que os resultados estão garantidos.", 1, -2, {planning:-2, boundaries:-2}),
        c("Proponho uma primeira fase com prioridades, datas realistas e indicadores que podemos acompanhar sem prometer resultados.", "Faz sentido começar pela página, anúncios e conteúdos essenciais.", 12, 4, {planning:2, scope:2}),
        c("Duas semanas é impossível. Não podemos trabalhar assim.", "Precisávamos de orientação, não de uma repreensão.", -13, -8, {communication:-2}),
        c("Retiro o e-mail marketing e a página sem explicar.", "A página é necessária para receber as marcações.", -10, -5, {discovery:-1})
      ]},
      { text: "A diretora pediu uma terceira ronda de alterações aos anúncios, mas a proposta inclui duas. Como fazemos?", choices: [
        c("Faço gratuitamente para manter uma boa relação.", "Obrigado. Talvez ainda surjam mais alguns ajustes.", 3, -2, {boundaries:-2}),
        c("Explico o limite acordado e apresento o custo e o impacto no calendário de uma ronda adicional.", "Está bem. Envie-nos essa opção para decidirmos.", 10, 2, {boundaries:2, negotiation:1}),
        c("Recuso qualquer alteração adicional.", "Esperava alguma flexibilidade ou pelo menos uma alternativa.", -10, -5, {communication:-1}),
        c("Digo que a culpa é da diretora por não ter decidido antes.", "Essa resposta é pouco profissional.", -20, -12, {communication:-2}, "lost")
      ]},
      { text: "Queremos avançar com a ronda adicional e com o plano por fases. Pode enviar as condições finais para aprovação?", choices: [
        c("Sim, com objetivos, canais, orçamento, entregáveis, indicadores, calendário e responsáveis pela aprovação.", "Perfeito. Podemos avançar.", 14, 4, {planning:2, scope:1}, "won"),
        c("Não é preciso formalizar, já está tudo nas mensagens.", "Preferimos ter um documento organizado.", -8, -3, {planning:-2}),
        c("Envio apenas o valor total.", "Falta esclarecer o que recebemos e quando.", -7, -2, {scope:-1}),
        c("Peço pagamento total sem enviar condições.", "Não avançamos dessa forma.", -17, -10, {negotiation:-2}, "lost")
      ]}
    ]
  },
  {
    id: "gym", sector: "fitness", initials: "RC", person: "Rui Costa", photo: "assets/rui-costa.webp", company: "Ginásio Norte", channel: "whatsapp",
    logo: "GN", logoAsset: "assets/logos/ginasio-norte.svg", brandColor: "#27724c", intro: "Olá! Sou o Rui, do Ginásio Norte. Deram-me o seu contacto porque estamos à procura de alguém para nos ajudar numa campanha. Ainda não falámos antes.",
    subject: "Campanha urgente para outubro", trust: 55, patience: 52,
    nodes: [
      { text: "Precisamos de uma campanha para lançar já na próxima semana. Ainda não temos fotografias, mas é urgente.", choices: [
        c("Sem problema, entrego tudo na próxima semana.", "Ótimo, vou anunciar internamente que está confirmado.", 3, -2, {planning:-2}),
        c("Antes de confirmar, preciso de validar entregáveis, materiais disponíveis e data exata.", "Certo. Precisamos de anúncios e três publicações até quinta-feira.", 9, 1, {planning:2, discovery:1}),
        c("Sem fotografias não posso ajudar.", "Esperava que apresentasse alguma alternativa.", -11, -7, {communication:-1}),
        c("Use fotografias gratuitas da internet.", "Podemos ter problemas com isso?", -8, -4, {planning:-1})
      ]},
      { text: "A campanha destina-se a todas as pessoas que querem ficar em forma.", choices: [
        c("Então usamos uma mensagem genérica para chegar a todos.", "Não vai ficar igual às campanhas dos outros ginásios?", -6, -3, {discovery:-1}),
        c("Qual é o horário com menos inscrições e quem teria disponibilidade nesse período?", "As manhãs são fracas. Queremos atrair trabalhadores por turnos e pessoas reformadas da zona.", 12, 3, {discovery:2}),
        c("Devemos focar apenas jovens universitários.", "Não temos nenhuma indiqueção de que sejam o melhor público.", -10, -5, {discovery:-2}),
        c("O público não é importante se a imagem for boa.", "Isso deixa-me pouco confiante na estratégia.", -15, -8, {communication:-2})
      ]},
      { text: "As fotografias só estarão prontas dois dias depois do combinado. Mantemos a entrega de quinta-feira?", choices: [
        c("Sim, trabalho durante a noite.", "Obrigado. Então não alteramos nada.", 3, -3, {boundaries:-2, planning:-1}),
        c("Apresento duas opções: adiar a entrega ou lançar primeiro as peças que não dependem das fotografias.", "Vamos fazer o lançamento faseado. É uma boa solução.", 12, 3, {planning:2, communication:1}),
        c("O atraso é vosso, por isso cancelo o projeto.", "Não esperávamos que desistisse imediatamente.", -18, -12, {communication:-2}, "lost"),
        c("Entrego imagens vazias e substituímos depois.", "Isso não parece profissional.", -12, -8, {planning:-2})
      ]},
      { text: "Um concorrente lançou hoje uma campanha parecida. Devemos mudar tudo?", choices: [
        c("Sim, recomeçamos do zero.", "Isso ainda fica pronto a tempo?", -8, -6, {planning:-2}),
        c("Analiso as semelhanças e ajusto apenas o que compromete a diferenciação.", "Ótimo. Não queremos reagir por impulso.", 11, 2, {planning:2}),
        c("Ignoro completamente o concorrente.", "Talvez devêssemos pelo menos analisar.", -5, -2, {discovery:-1}),
        c("Publicamos já, mesmo sem revisão.", "Não queremos arriscar erros.", -10, -6, {planning:-2})
      ]},
      { text: "Queremos avançar com o lançamento. Consegue confirmar as peças, as datas e como será feito o acompanhamento?", choices: [
        c("Confirmo por escrito as peças, datas, aprovações e acompanhamento dos resultados.", "Perfeito. Vamos avançar.", 15, 4, {planning:2, communication:1}, "won"),
        c("Confirmo apenas que fica pronto quinta-feira.", "Ainda tenho dúvidas sobre o que será entregue em cada fase.", -6, -3, {scope:-1}),
        c("Avançamos e vemos os detalhes durante o trabalho.", "Com este prazo, precisamos dos detalhes fechados agora.", -9, -5, {planning:-1}),
        c("Só confirmo depois de receber todas as fotografias.", "Mas tínhamos acordado um lançamento faseado.", -8, -4, {communication:-1})
      ]}
    ]
  },
  {
    id: "shop", sector: "retalho", initials: "IA", person: "Inês Almeida", photo: "assets/ines-almeida.webp", company: "Loja Aura", channel: "email",
    logo: "A", logoAsset: "assets/logos/loja-aura.svg", brandColor: "#9b6b21", intro: "Olá, sou a Inês Almeida, fundadora da Loja Aura. Encontrei o seu contacto através das redes sociais. Vamos lançar a nossa loja online e procuro alguém para planear a campanha de lançamento.",
    subject: "Campanha de lançamento da Loja Aura", trust: 60, patience: 74,
    nodes: [
      { text: "Queria algumas publicações bonitas para o Instagram e anúncios para vender logo no primeiro mês. Consegue enviar-me um orçamento?", choices: [
        c("Sim. Faço dez publicações e anúncios por 300 €.", "Mas ainda não sabe o que vendemos, para quem nem quais são os nossos objetivos.", -8, -3, {discovery:-1}),
        c("Antes do orçamento, preciso de perceber os produtos, o público, a proposta da marca e o objetivo do lançamento.", "Faz sentido. Vendemos acessórios produzidos em Portugal e queremos gerar as primeiras 100 encomendas.", 12, 3, {discovery:2, communication:1}),
        c("Para vender depressa, basta investir bastante em anúncios.", "Ainda não defini quanto posso investir nem sei se essa é a melhor solução.", -8, -4, {communication:-1}),
        c("Envie-me referências de páginas bonitas e faço algo parecido.", "Queria uma estratégia adequada à nossa marca, não apenas copiar outras páginas.", -9, -4, {discovery:-1})
      ]},
      { text: "O nosso público são todas as mulheres que gostam de acessórios. Dos 18 aos 65 anos.", choices: [
        c("Ótimo, fazemos uma campanha genérica para todas.", "Tenho receio de que a mensagem não seja relevante para ninguém em particular.", -7, -2, {discovery:-1}),
        c("Quem já demonstrou interesse, que problema resolve a marca e que segmento tem maior probabilidade de comprar primeiro?", "As primeiras clientes têm 25 a 40 anos, valorizam produção local e compram sobretudo para oferecer.", 12, 3, {discovery:2}),
        c("Devemos focar adolescentes porque passam mais tempo nas redes sociais.", "Os nossos produtos e preços não foram pensados para adolescentes.", -10, -5, {discovery:-2}),
        c("Definimos o público depois de criar os conteúdos.", "Preferia que os conteúdos fossem criados para pessoas concretas.", -8, -4, {planning:-1})
      ]},
      { text: "Tenho 350 € para estratégia, conteúdos, anúncios e resposta diária às mensagens durante um mês.", choices: [
        c("Consigo incluir tudo nesse valor.", "Ótimo. Então fica responsável por tudo durante o mês.", 2, -1, {scope:-2, boundaries:-2}),
        c("Com esse valor temos de escolher prioridades. Posso separar os meus honorários do investimento em anúncios e apresentar duas opções.", "Sim. Quero perceber o que é possível fazer e quanto fica reservado para os anúncios.", 12, 3, {scope:2, negotiation:2}),
        c("Esse orçamento é demasiado baixo para trabalhar comigo.", "Podia ter explicado o que seria realista antes de recusar.", -12, -7, {communication:-2}),
        c("Usamos os 350 € todos em anúncios e faço o resto quando tiver tempo.", "Preciso de saber exatamente o que será feito e acompanhado.", -10, -5, {planning:-2})
      ]},
      { text: "Entretanto pensei também em e-mail marketing e contacto com influenciadores. É possível acrescentar estas ações sem alterar o valor?", choices: [
        c("Sim, acrescento para fecharmos já.", "Perfeito. Se surgir mais alguma ideia, envio-lhe depois.", 3, -1, {scope:-2, boundaries:-2}),
        c("Podemos substituir entregáveis da opção base ou criar uma fase adicional com novo valor e prazo.", "Prefiro manter o plano base e deixar influenciadores para uma segunda fase.", 12, 3, {scope:2, negotiation:1}),
        c("Não. A proposta já está fechada.", "Esperava pelo menos perceber as alternativas.", -8, -4, {communication:-1}),
        c("Incluo tudo, mas retiro os anúncios sem mencionar na proposta.", "Os anúncios eram uma parte importante do lançamento.", -12, -7, {scope:-2})
      ]},
      { text: "Antes de fecharmos, pode confirmar o que fica incluído na campanha, o investimento em anúncios e o que precisa para começar?", choices: [
        c("Confirmo objetivos, público, entregáveis, calendário, orçamento de anúncios, acessos e processo de aprovação.", "Perfeito. Envie o documento e avançamos.", 15, 4, {planning:2, scope:1}, "won"),
        c("Começo já a publicar e vamos ajustando.", "Ainda nem definimos acessos, aprovações ou datas.", -7, -3, {planning:-2}),
        c("Basta transferir o valor total e depois envio ideias.", "Quero primeiro receber as condições e perceber o plano.", -11, -6, {communication:-1}),
        c("Antes de começar vou voltar a alterar o orçamento.", "Mas acabámos de aprovar a proposta.", -14, -8, {negotiation:-2}, "lost")
      ]}
    ]
  },
  {
    id: "games", sector: "tecnologia", initials: "TM", person: "Tomás Melo", photo: "assets/tomas-melo.webp", company: "IndieForge Studio", channel: "email",
    logo: "IF", logoAsset: "assets/logos/indieforge-studio.svg", brandColor: "#4458c7", intro: "Olá! Chamo-me Tomás e sou responsável pelo lançamento na IndieForge Studio. Um antigo formando da MasterD recomendou o seu trabalho de marketing.",
    subject: "Campanha para lançar um videojogo", trust: 57, patience: 58,
    nodes: [
      { text: "O jogo sai daqui a dois meses. Queremos criar entusiasmo nas redes sociais e conseguir muitas vendas no lançamento.", choices: [
        c("Começo já a publicar trailers todos os dias.", "Ainda não falámos do público, dos canais nem dos materiais disponíveis.", -7, -3, {planning:-1}),
        c("Qual é o público prioritário, em que plataformas será lançado e qual é o objetivo mensurável antes da estreia?", "É um jogo de aventura para PC. Queremos chegar às 8 000 adições à lista de desejos antes do lançamento.", 12, 3, {discovery:2}),
        c("Garantimos milhares de vendas com anúncios.", "Como consegue garantir esse resultado sem conhecer o orçamento?", -12, -7, {boundaries:-2}),
        c("O importante é o trailer ficar viral.", "Precisamos de um plano, não apenas de esperar por um vídeo viral.", -10, -6, {communication:-1})
      ]},
      { text: "Pensámos em TikTok, Instagram, YouTube, Discord, imprensa e influenciadores. Temos 1 500 € para tudo.", choices: [
        c("Estamos em todos os canais com esse valor.", "Ótimo. Então esperamos conteúdo e acompanhamento diário em todos.", 2, -1, {scope:-2, boundaries:-2}),
        c("Priorizo os canais onde está o público, separo ações orgânicas e pagas e proponho fases dentro do orçamento.", "Vamos focar YouTube, TikTok e contactos com criadores de jogos independentes.", 12, 3, {scope:2, negotiation:1}),
        c("Com esse orçamento não vale a pena fazer marketing.", "Esperava ajuda para usar melhor os recursos disponíveis.", -11, -6, {communication:-2}),
        c("Gastamos tudo em anúncios na semana do lançamento.", "Queremos construir interesse antes dessa semana.", -9, -5, {planning:-1})
      ]},
      { text: "Um fundador quer comunicar o jogo como uma aventura familiar. O outro quer uma campanha sombria para jogadores experientes.", choices: [
        c("Escolho a versão de que gosto mais.", "Isso não resolve a diferença de opinião entre nós.", -8, -4, {communication:-1}),
        c("Organizo uma decisão conjunta baseada no público, posicionamento do jogo e dados dos testes com jogadores.", "Boa. Os testes mostram maior interesse de jogadores adultos que procuram uma experiência descontraída.", 12, 3, {communication:2, discovery:1}),
        c("Faço duas campanhas completas.", "Não temos orçamento nem tempo para duplicar todo o trabalho.", -8, -4, {scope:-1}),
        c("Misturo os dois tons em todas as peças.", "Receio que a comunicação fique confusa.", -9, -5, {planning:-1})
      ]},
      { text: "A data de lançamento foi antecipada duas semanas. Conseguimos manter todas as ações planeadas?", choices: [
        c("Sim, mantemos tudo e acelero o trabalho.", "Ótimo. Vou assumir que todas as datas continuam garantidas.", 3, -2, {planning:-2, boundaries:-1}),
        c("Revejo dependências e proponho o que antecipar, reduzir ou passar para depois do lançamento.", "Vamos priorizar o trailer, as páginas das lojas e os contactos com criadores.", 12, 3, {planning:2, scope:1}),
        c("Não aceito qualquer mudança ao calendário.", "Precisávamos de perceber as opções possíveis.", -10, -6, {communication:-1}),
        c("Publico imediatamente tudo o que já estiver pronto.", "Ainda há conteúdos que não foram aprovados.", -11, -7, {planning:-2})
      ]},
      { text: "Antes de fecharmos o plano, como vamos saber se a campanha está a funcionar e que canais trazem melhores resultados?", choices: [
        c("Defino indicadores, ligações rastreáveis, momentos de análise e um relatório final com recomendações.", "Perfeito. Assim conseguimos acompanhar a lista de desejos e perceber o que resulta.", 15, 4, {planning:2, communication:1}, "won"),
        c("Vemos quantos gostos têm as publicações.", "Os gostos não nos dizem quantas pessoas adicionaram o jogo à lista de desejos.", -7, -3, {discovery:-1}),
        c("Só conseguimos avaliar depois do lançamento.", "Precisamos de corrigir a campanha enquanto ainda está a decorrer.", -8, -4, {planning:-1}),
        c("Se não chegarmos às 8 000 adições, a campanha falhou.", "Queremos perceber também o contributo de cada canal.", -6, -3, {communication:-1})
      ]}
    ]
  }
];

function c(label, reply, trust, patience, skills = {}, outcome = null) {
  return { label, reply, trust, patience, skills, outcome };
}

const choiceMessages = {
  "Esperar mais um dia sem contactar o cliente.": { who:"system", text:"Não enviou nenhuma mensagem e decidiu aguardar mais um dia." },
  "Enviar um lembrete claro, explicar o impacto e propor uma nova data-limite.": { who:"player", text:"Ainda estamos à espera dos materiais. Sem eles, o prazo inicial fica comprometido. Conseguem enviar até amanhã às 12h? Caso contrário, proponho ajustarmos a entrega." },
  "Avançar com informação inventada para não atrasar.": { who:"player", text:"Para não atrasar, avancei com algumas informações que ainda não estavam confirmadas. Depois podemos corrigir o que for necessário." },
  "Culpar o cliente e ameaçar cancelar imediatamente.": { who:"player", text:"O atraso dos materiais está a comprometer o trabalho. Se não os recebermos ainda hoje, vou cancelar o projeto." },
  "Aceitar imediatamente.": { who:"player", text:"Sim, consigo antecipar tudo dois dias e manter o que combinámos." },
  "Rever o trabalho e propor reduzir entregáveis, aumentar recursos ou manter a data.": { who:"player", text:"Posso rever o plano e enviar três alternativas: reduzir entregas, reforçar recursos ou manter a data inicial. Assim escolhemos a opção mais segura." },
  "Recusar sem explicar.": { who:"player", text:"Não, não é possível antecipar a entrega." },
  "Prometer tentar, sem assumir uma data.": { who:"player", text:"Vou tentar antecipar, mas não consigo confirmar uma nova data neste momento." },
  "Aceitar imediatamente todas as novas indicações.": { who:"player", text:"Claro. Vou aplicar já todas as novas indicações ao projeto." },
  "Pedir uma confirmação conjunta e registar quem tem a decisão final.": { who:"player", text:"Antes de alterar o trabalho, proponho confirmarmos as decisões em conjunto e identificarmos quem dará a aprovação final." },
  "Ignorar a nova pessoa.": { who:"player", text:"Vou manter apenas as decisões anteriores e não envolver a nova pessoa nesta fase." },
  "Enviar versões diferentes a cada decisor.": { who:"player", text:"Posso preparar uma versão diferente para cada pessoa e depois vemos qual preferem." },
  "Aproveitar para aumentar o preço sem alterar a proposta.": { who:"player", text:"Obrigado pela recomendação. Perante esta confiança adicional, vou aumentar o valor da proposta, mantendo o mesmo trabalho." },
  "Agradecer e manter o foco nas necessidades e condições já discutidas.": { who:"player", text:"Obrigado pela recomendação. Fico contente com a confiança e mantenho as necessidades e condições que já alinhámos." },
  "Pedir que a recomendação seja publicada antes de começar.": { who:"player", text:"Obrigado. Antes de começarmos, podem publicar essa recomendação nas vossas redes?" },
  "Garantir resultados acima do que foi discutido.": { who:"player", text:"Com esta confiança, garanto resultados acima dos objetivos que discutimos." },
  "Dizer que se resolve depois do lançamento.": { who:"player", text:"Podemos avançar com o lançamento e resolver o acesso ao Meta Business depois." },
  "Enviar um guia curto, marcar uma validação de 10 minutos e ajustar o arranque se o acesso falhar.": { who:"player", text:"Envio já um guia curto e marcamos uma validação de 10 minutos. Se o acesso continuar bloqueado, ajustamos a data de arranque." },
  "Pedir a palavra-passe da conta pessoal.": { who:"player", text:"Enviem-me a palavra-passe da conta pessoal para eu conseguir configurar a campanha." },
  "Criar outra conta sem avisar o cliente.": { who:"system", text:"Criou uma nova conta sem informar nem pedir autorização ao cliente." },
  "Apagar imediatamente todos os comentários críticos.": { who:"system", text:"Apagou todos os comentários críticos sem responder às pessoas." },
  "Confirmar o caso, responder com calma e encaminhar os detalhes para um canal privado.": { who:"player", text:"Vamos confirmar o que aconteceu, responder com calma e convidar a pessoa a enviar os detalhes por mensagem privada." },
  "Responder publicamente a culpar a pessoa.": { who:"player", text:"A responsabilidade é da pessoa que comentou, porque não seguiu corretamente as indicações publicadas." },
  "Ignorar durante vários dias para não dar visibilidade.": { who:"system", text:"Decidiu não responder ao comentário durante vários dias." },
  "Desligar tudo e começar uma campanha nova sem analisar dados.": { who:"system", text:"Desligou a campanha e começou outra sem analisar os resultados anteriores." },
  "Rever dados por público, criativo e ação antes de testar uma alteração de cada vez.": { who:"player", text:"Antes de mudarmos tudo, vou analisar os resultados por público, criativo e ação. Depois testamos uma alteração de cada vez." },
  "Aumentar imediatamente o investimento para duplicar o alcance.": { who:"player", text:"Sugiro duplicarmos já o investimento para aumentar o alcance da campanha." },
  "Garantir que os resultados vão recuperar sozinhos.": { who:"player", text:"Não precisamos de alterar nada. Garanto que os resultados vão recuperar nos próximos dias." },
  "Apresentar os pontos em falta como se já estivessem aprovados.": { who:"system", text:"Incluiu na apresentação pontos que ainda não tinham sido aprovados." },
  "Preparar um resumo do que está confirmado, riscos atuais e decisões necessárias na reunião.": { who:"player", text:"Vou preparar um resumo do que está confirmado, dos riscos atuais e das decisões que precisamos de tomar na reunião." },
  "Recusar a reunião porque foi marcada com pouca antecedência.": { who:"player", text:"Não vou participar na reunião porque foi marcada com pouca antecedência." },
  "Enviar todos os ficheiros sem contexto.": { who:"system", text:"Enviou todos os ficheiros para a direção sem explicar o estado do projeto." }
};

function choiceMessage(choice) {
  return choiceMessages[choice.label] || { who:"player", text:choice.label };
}

const generatedSectorProfiles = [
  { key:"restauracao", label:"Restauração", prefix:"", roots:["Mesa","Brasa","Tacho","Colher","Sabores"], suffixes:["do Bairro","Verde","Central","Atlântico"], offer:"reservas durante a semana", goal:"aumentar as reservas", audience:"pessoas que gostam de comer bem", scope:"conteúdos, vídeos e anúncios", extra:"fotografias dos pratos e divulgação de um evento" },
  { key:"saude", label:"Saúde e bem-estar", prefix:"Clínica", roots:["Vital","Lumina","Horizonte","Cuidar","Renova"], suffixes:["Saúde","Familiar","Mais","Prime"], offer:"marcações para um serviço prioritário", goal:"conseguir novas marcações", audience:"adultos preocupados com a saúde", scope:"campanha, página e anúncios", extra:"e-mail marketing e uma nova área de serviço" },
  { key:"fitness", label:"Fitness", prefix:"", roots:["Pulso","Força","Norte","Move","Impulso"], suffixes:["Fitness","Box","Studio","Club"], offer:"inscrições nos horários com menor procura", goal:"aumentar novas inscrições", audience:"todas as pessoas que querem ficar em forma", scope:"publicações, vídeos e campanha paga", extra:"cobertura de aulas e acompanhamento diário" },
  { key:"retalho", label:"Retalho e moda", prefix:"", roots:["Aura","Lume","Nativa","Íris","Mimo"], suffixes:["Store","Atelier","Concept","Market"], offer:"vendas da nova coleção", goal:"lançar uma coleção e gerar encomendas", audience:"mulheres e homens dos 18 aos 65 anos", scope:"lançamento, conteúdos e anúncios", extra:"influenciadores e e-mail marketing" },
  { key:"imobiliario", label:"Imobiliário", prefix:"", roots:["Habita","Chave","Domus","Raiz","Vértice"], suffixes:["Imóveis","Living","Casas","Properties"], offer:"pedidos de visita qualificados", goal:"captar compradores e proprietários", audience:"qualquer pessoa que procure casa", scope:"campanha, vídeos de imóveis e captação", extra:"um guia digital e contactos de seguimento" },
  { key:"turismo", label:"Turismo e hotelaria", prefix:"", roots:["Rota","Maré","Serra","Nómada","Farol"], suffixes:["Stay","Hotel","Tours","Retreats"], offer:"reservas fora da época alta", goal:"aumentar reservas diretas", audience:"turistas de todas as idades", scope:"conteúdos, anúncios e página de reservas", extra:"produção em três idiomas e parcerias locais" },
  { key:"beleza", label:"Beleza", prefix:"", roots:["Amora","Pura","Vitta","Glow","Essência"], suffixes:["Beauty","Studio","Lab","Care"], offer:"marcações para tratamentos", goal:"encher a agenda do próximo mês", audience:"todas as pessoas que cuidam da imagem", scope:"redes sociais, vídeos e anúncios", extra:"gestão de mensagens e campanha com criadores" },
  { key:"educacao", label:"Educação", prefix:"", roots:["Saber","Órbita","Nexo","Futuro","Ponto"], suffixes:["Academy","Formação","Escola","Cursos"], offer:"inscrições num novo curso", goal:"gerar inscrições qualificadas", audience:"pessoas que querem aprender", scope:"campanha, sessão online e e-mails", extra:"testemunhos, automação e um segundo curso" },
  { key:"tecnologia", label:"Tecnologia", prefix:"", roots:["Nuvem","Pixel","Nexo","Orbit","Flux"], suffixes:["Labs","Digital","Systems","Tech"], offer:"pedidos de demonstração do produto", goal:"lançar uma nova solução", audience:"empresas que precisam de tecnologia", scope:"lançamento, conteúdos e geração de leads", extra:"webinar, imprensa e contacto com parceiros" },
  { key:"eventos", label:"Eventos", prefix:"", roots:["Celebra","Palco","Momento","Viva","Luz"], suffixes:["Events","Produções","Fest","Experiências"], offer:"pedidos de orçamento para eventos", goal:"vender as próximas datas", audience:"qualquer pessoa que organize eventos", scope:"conteúdos, anúncios e cobertura", extra:"vídeo em direto e promoção de última hora" },
  { key:"alimentar", label:"Produtos locais", prefix:"", roots:["Colheita","Serra","Origem","Terra","Grão"], suffixes:["Gourmet","Natural","Artesanal","Local"], offer:"vendas online dos produtos", goal:"entrar em novos mercados", audience:"pessoas que valorizam qualidade", scope:"marca, conteúdos e campanha de vendas", extra:"embalagens, feira e contacto com lojas" },
  { key:"automovel", label:"Automóvel", prefix:"", roots:["Volante","Rota","Motor","Via","Torque"], suffixes:["Auto","Garage","Motors","Care"], offer:"marcações e pedidos de orçamento", goal:"atrair novos clientes locais", audience:"todas as pessoas que têm carro", scope:"conteúdos, anúncios locais e avaliações", extra:"vídeos, campanha sazonal e gestão de contactos" }
];

const generatedContacts = ["Ana Martins","Bruno Ferreira","Carla Rocha","Daniel Sousa","Eva Pereira","Fábio Lopes","Gabriela Matos","Hugo Neves","Iara Gomes","João Tavares","Leonor Ramos","Marco Faria","Nádia Correia","Óscar Nunes","Patrícia Reis","Ricardo Abreu","Sara Coelho","Tiago Cunha","Vera Monteiro","Xavier Pinto","Beatriz Mota","Duarte Leal","Filipa Simões","Gonçalo Vaz"];
const generatedBudgets = ["250 €","350 €","450 €","600 €","750 €","900 €","1 200 €","1 500 €"];
const generatedPersonalities = [
  { key:"apressado", patience:48, intro:"Precisamos de avançar depressa e gostava de perceber se tem disponibilidade." },
  { key:"indeciso", patience:66, intro:"Ainda estamos a organizar algumas ideias e precisamos de orientação para decidir." },
  { key:"exigente", patience:52, intro:"Já falámos com outras pessoas, mas procuramos alguém que faça perguntas e apresente um plano claro." },
  { key:"colaborativo", patience:76, intro:"Queremos trabalhar com alguém que nos ajude a estruturar o projeto desde o início." },
  { key:"direto", patience:60, intro:"Tenho um objetivo concreto e quero perceber o que consegue propor dentro do orçamento." }
];
const personalityGuides = {
  apressado:{ label:"Apressado", cue:"Valoriza síntese, datas e decisões rápidas.", skill:"planning" },
  indeciso:{ label:"Indeciso", cue:"Precisa de alternativas claras e segurança para decidir.", skill:"negotiation" },
  exigente:{ label:"Exigente", cue:"Repara em omissões, condições e promessas pouco sustentadas.", skill:"discovery" },
  colaborativo:{ label:"Colaborativo", cue:"Partilha informação quando sente que existe estrutura.", skill:"communication" },
  direto:{ label:"Direto", cue:"Prefere respostas objetivas, limites e próximos passos.", skill:"scope" }
};
const brandPalette = ["#d85b42","#2d8fa8","#327554","#a16a25","#5866ca","#b84b87","#3b7db8","#8a58b3","#65832d","#c44f63","#177e78","#75614d"];

function generatedCompanyName(profile, root, suffix) {
  return [profile.prefix, root, suffix].filter(Boolean).join(" ");
}

const generatedConversationVariants = [
  {
    opening: profile => `Queremos ajuda para ${profile.goal}, mas ainda não sabemos exatamente por onde começar. Consegue enviar uma proposta?`,
    discovery: "Antes da proposta, preciso de perceber o objetivo, a situação atual, o prazo e como vão medir o resultado.",
    audience: profile => `Pensamos que o público é ${profile.audience}. Queremos comunicar para o maior número de pessoas possível.`,
    audienceChoice: "Quem compra ou contacta mais, que necessidade tem e que grupo tem maior probabilidade de agir primeiro?",
    budget: (profile, budget) => `Temos ${budget} para ${profile.scope}. Queremos que o valor também inclua acompanhamento e alterações sempre que forem necessárias.`,
    budgetChoice: "Vou separar prioridades, horas, investimento e número de alterações, e apresentar uma opção base e outra completa.",
    change: profile => `Entretanto queríamos acrescentar ${profile.extra}, mantendo o mesmo valor e a mesma data. É possível?`,
    changeChoice: "Podemos substituir parte do plano atual ou criar uma fase adicional com novo valor e prazo.",
    closing: company => `Estamos inclinados a avançar com ${company}. Pode confirmar exatamente o plano, as datas, as aprovações e como será acompanhado?`,
    closeChoice: "Envio um resumo final com objetivos, público, materiais a entregar, orçamento, calendário, responsáveis, aprovações e indicadores."
  },
  {
    opening: profile => `Já tentámos divulgar o negócio internamente, mas não conseguimos ${profile.offer}. Precisamos de perceber o que está a falhar. Como começarias?`,
    discovery: "Antes de sugerir ações, quero analisar o que já fizeram, os resultados, o percurso do cliente e onde estão a perder oportunidades.",
    audience: profile => `Temos dois grupos muito diferentes e a equipa não chega a acordo. Neste momento falamos genericamente para ${profile.audience}.`,
    audienceChoice: "Vamos comparar os dois grupos através das necessidades, valor potencial, dados existentes e capacidade para os atender.",
    budget: (profile, budget) => `Conseguimos reservar ${budget}, mas ainda não sabemos quanto deve ficar para produção, anúncios e acompanhamento.`,
    budgetChoice: "Separamos custos por objetivo e apresento três níveis de investimento, indicando o que muda em cada um.",
    change: profile => `A direção viu a proposta e pediu também ${profile.extra}. Quer incluir tudo antes de aprovar.`,
    changeChoice: "Atualizo o âmbito e mostro o impacto no preço e no calendário, incluindo uma alternativa por fases.",
    closing: company => `A equipa de ${company} concorda com a abordagem, mas quer saber como vamos avaliar se está a funcionar antes de assinar.`,
    closeChoice: "Formalizo objetivos, indicadores, momentos de análise, entregas, responsabilidades, investimento e condições de alteração."
  },
  {
    opening: profile => `Temos uma data importante daqui a três semanas e queremos ${profile.goal}. Ainda não existe um plano fechado. Tem disponibilidade?`,
    discovery: "Antes de confirmar disponibilidade, preciso de conhecer a data, as prioridades, os materiais existentes, quem aprova e o resultado esperado.",
    audience: profile => `A direção quer chegar a ${profile.audience}, mas só temos três semanas e um orçamento limitado.`,
    audienceChoice: "Com este prazo, escolhemos primeiro o segmento com maior intenção e definimos uma mensagem e ação concretas para esse grupo.",
    budget: (profile, budget) => `O limite total é ${budget}. Precisamos de ${profile.scope} e de apresentar resultados logo na primeira semana.`,
    budgetChoice: "Defino um lançamento mínimo viável, separo o investimento em meios e explico o que podemos realmente medir na primeira semana.",
    change: profile => `Surgiu um pedido de última hora para incluir ${profile.extra}. A data não pode mudar.`,
    changeChoice: "Repriorizamos o plano: retiramos tarefas de menor impacto ou aprovamos recursos adicionais antes de aceitar o novo pedido.",
    closing: company => `${company} quer começar amanhã. O que precisa de receber e confirmar hoje para não bloquear o trabalho?`,
    closeChoice: "Envio uma lista final com acessos, materiais, responsáveis, aprovações, datas, pagamentos e limites do trabalho."
  },
  {
    opening: profile => `Estamos a renovar a imagem do negócio e queremos ${profile.goal}. Temos algumas ideias, mas receamos perder aquilo que os clientes já reconhecem.`,
    discovery: "Começaria por perceber o que deve ser preservado, o que já não funciona, quem queremos atrair e como vamos testar a nova abordagem.",
    audience: profile => `Os clientes atuais esperam uma comunicação tradicional, enquanto queremos começar a chegar a ${profile.audience}.`,
    audienceChoice: "Mapeamos o que é comum e o que é diferente entre os públicos e criamos uma transição, em vez de mudar toda a comunicação de uma vez.",
    budget: (profile, budget) => `Temos ${budget}. Recebemos outra proposta mais barata que promete incluir ${profile.scope} e alterações sem limite.`,
    budgetChoice: "Comparo as propostas por trabalho incluído, tempo, qualidade, acompanhamento e limites, para decidirem com critérios claros.",
    change: profile => `Antes de decidir, um dos sócios quer experimentar também ${profile.extra}, sem assumir um compromisso maior.`,
    changeChoice: "Podemos criar um teste pequeno com objetivo, duração e limite de investimento, e decidir a fase seguinte com base nos resultados.",
    closing: company => `Queremos avançar, mas há dois sócios a aprovar em ${company}. Como evitamos decisões contraditórias durante o projeto?`,
    closeChoice: "Registo o acordo, defino uma pessoa responsável pela decisão final e estabeleço momentos e prazos para as aprovações."
  }
];

function makeGeneratedNodes(profile, company, budget, personality, variant = 0) {
  const conversation = generatedConversationVariants[variant % generatedConversationVariants.length];
  return [
    { text:conversation.opening(profile), choices:[
      c(`Sim. Posso começar já com ${profile.scope} por ${budget}.`,"Ainda nem sabe o que precisamos em concreto. O que está incluído?",-9,-5,{discovery:-1,scope:-1}),
      c(conversation.discovery,`Faz sentido. O objetivo principal é conseguir ${profile.offer} e queremos começar ainda este mês.`,12,3,{discovery:2,communication:1}),
      c("Envie-me o logótipo e algumas referências e preparo qualquer coisa.","Preferia que a proposta estivesse ligada ao nosso negócio e não apenas ao aspeto visual.",-5,-2,{discovery:-1}),
      c("Para ter resultados, o melhor é investir todo o orçamento em anúncios.","Ainda não definimos o orçamento nem sabemos se os anúncios são a prioridade.",-10,-6,{communication:-1,planning:-1})
    ]},
    { text:conversation.audience(profile), choices:[
      c("Ótimo. Criamos uma mensagem geral que funcione para toda a gente.","Tenho receio de que a mensagem fique demasiado genérica.",-7,-3,{discovery:-1}),
      c(conversation.audienceChoice,`Os melhores contactos atuais procuram sobretudo ${profile.offer}. Podemos começar por esse grupo.`,12,3,{discovery:2,communication:1}),
      c("Escolhemos o público com mais seguidores nas redes sociais.","Ter seguidores não significa estar interessado no nosso serviço.",-10,-5,{discovery:-2}),
      c("O público pode ser decidido depois de criarmos os conteúdos.","Preferia que os conteúdos fossem pensados para pessoas concretas.",-8,-4,{planning:-1})
    ]},
    { text:conversation.budget(profile, budget), choices:[
      c("Consigo incluir tudo e fazemos as alterações que forem pedidas.","Ótimo. Então fica tudo garantido pelo mesmo valor?",2,-1,{scope:-2,boundaries:-2}),
      c(conversation.budgetChoice,"Assim conseguimos comparar e perceber claramente o que cabe no orçamento.",12,3,{scope:2,negotiation:2}),
      c("Esse orçamento é demasiado baixo. Não vale a pena avançar.","Esperava perceber o que seria realista antes de receber uma recusa.",-13,-8,{communication:-2}),
      c("Usamos tudo em anúncios e faço o restante quando houver tempo.","Precisamos de saber quando e o que será realmente entregue.",-10,-5,{planning:-2})
    ]},
    { text:conversation.change(profile), choices:[
      c("Sim, acrescento tudo para fecharmos já.","Perfeito. Se surgirem novas ideias, envio depois.",3,-2,{scope:-2,boundaries:-2}),
      c(conversation.changeChoice,"Mostra-nos as duas alternativas para decidirmos.",12,3,{scope:2,negotiation:2}),
      c("Não. Isso não estava combinado.","Podias explicar as alternativas e o impacto antes de recusar.",-9,-5,{communication:-1}),
      c("Faço tudo, mas sem atualizar a proposta.","Preferimos que o acordo final fique registado.",-10,-6,{planning:-2})
    ]},
    { text:conversation.closing(company), choices:[
      c("Sim. Começo hoje e vamos acertando os detalhes.","Ainda faltam condições importantes antes de começar.",-6,-3,{planning:-1}),
      c(conversation.closeChoice,"Perfeito. Com tudo registado, podemos avançar.",15,4,{planning:2,scope:1,communication:1},"won"),
      c("Basta fazer o pagamento e depois envio as primeiras ideias.","Queremos receber e aprovar as condições primeiro.",-12,-7,{communication:-1,negotiation:-1}),
      c("Antes de fechar vou alterar novamente o valor, sem rever o plano.","Estávamos a contar com as condições discutidas. Vamos procurar outra pessoa.",-16,-10,{negotiation:-2},"lost")
    ]}
  ];
}

function buildGeneratedCatalog() {
  const catalog = [];
  let index = 0;
  for (const profile of generatedSectorProfiles) {
    for (const root of profile.roots) {
      for (const suffix of profile.suffixes) {
        const company = generatedCompanyName(profile, root, suffix);
        const person = generatedContacts[index % generatedContacts.length];
        const initials = person.split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase();
        const personality = generatedPersonalities[index % generatedPersonalities.length];
        const budget = generatedBudgets[(index * 3 + profile.roots.indexOf(root)) % generatedBudgets.length];
        const id = `catalog-${profile.key}-${profile.roots.indexOf(root)}-${profile.suffixes.indexOf(suffix)}`;
        catalog.push({
          id, sector:profile.key, sectorLabel:profile.label, generated:true, logoVariant:index % 6,
          initials, person, company, email:businessEmail(person, company), channel:index % 3 === 0 ? "whatsapp" : "email",
          logo:company.split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase(),
          brandColor:brandPalette[index % brandPalette.length], brandColor2:brandPalette[(index + 4) % brandPalette.length],
          intro:`Olá! Sou ${person}, ${index % 2 ? "responsável pela comunicação" : "responsável pelo negócio"} de ${company}. ${personality.intro}`,
          subject:`${profile.goal.charAt(0).toUpperCase() + profile.goal.slice(1)} — ${company}`,
          trust:54 + index % 13, patience:personality.patience, personality:personality.key,
          conversationVariant:index % generatedConversationVariants.length, budget,
          nodes:makeGeneratedNodes(profile, company, budget, personality, index % generatedConversationVariants.length)
        });
        index++;
      }
    }
  }
  return catalog;
}

clientTemplates.push(...buildGeneratedCatalog());
clientTemplates.forEach(client => { client.email = client.email || businessEmail(client.person, client.company); });

const eventTemplates = [
  {
    title: "Materiais em falta",
    text: () => "Ainda não conseguimos enviar todos os materiais que prometemos e sabemos que o prazo começa a ficar apertado.",
    choices: [
      c("Esperar mais um dia sem contactar o cliente.", "Como não recebemos nenhum lembrete nem uma nova data, deixámos o pedido para depois. Agora já não conseguimos cumprir o prazo inicial.", -4, -5, {planning:-1}),
      c("Enviar um lembrete claro, explicar o impacto e propor uma nova data-limite.", "Percebemos o impacto. Enviamos hoje o que já temos e confirmamos até quando conseguimos entregar o restante.", 8, 2, {planning:2, communication:1}),
      c("Avançar com informação inventada para não atrasar.", "Vimos informação no trabalho que não corresponde ao nosso negócio. Porque avançou sem confirmar connosco?", -12, -8, {planning:-2}),
      c("Culpar o cliente e ameaçar cancelar imediatamente.", "Compreendemos que o atraso é nosso, mas esse tom deixa-nos desconfortáveis. Preferimos reconsiderar o projeto.", -16, -12, {communication:-2})
    ]
  },
  {
    title: "Pedido urgente",
    text: () => "Precisamos de antecipar a entrega em dois dias. Seria possível manter tudo o que combinámos?",
    choices: [
      c("Aceitar imediatamente.", "Ótimo, então ficamos a contar com tudo dois dias mais cedo.", 4, 0, {planning:-2, boundaries:-1}),
      c("Rever o trabalho e propor reduzir entregáveis, aumentar recursos ou manter a data.", "Faz sentido. Envie-nos as alternativas e escolhemos a que permite cumprir o mais importante.", 9, 2, {planning:2, negotiation:1}),
      c("Recusar sem explicar.", "Precisávamos de perceber o motivo e se existe alguma alternativa possível.", -9, -6, {communication:-1}),
      c("Prometer tentar, sem assumir uma data.", "Mas conseguimos contar com a nova data ou não? Precisamos de decidir hoje.", -6, -5, {communication:-1})
    ]
  },
  {
    title: "Novo decisor",
    text: () => "Entrou uma nova pessoa na nossa equipa e tem algumas opiniões diferentes sobre o projeto. Como devemos gerir estas alterações?",
    choices: [
      c("Aceitar imediatamente todas as novas indicações.", "Agora temos decisões diferentes das que já tinham sido aprovadas. Precisamos de voltar a alinhar tudo.", -5, -4, {scope:-1}),
      c("Pedir uma confirmação conjunta e registar quem tem a decisão final.", "Boa ideia. Vamos reunir as pessoas envolvidas e confirmar quem dá a aprovação final.", 9, 3, {communication:2, planning:1}),
      c("Ignorar a nova pessoa.", "Sem envolver esta pessoa, não vamos conseguir obter a aprovação do projeto.", -13, -8, {communication:-2}),
      c("Enviar versões diferentes a cada decisor.", "Recebemos versões diferentes e já não sabemos qual está realmente em confirmação.", -10, -6, {scope:-1})
    ]
  },
  {
    title: "Boa recomendação",
    text: () => "Recebemos uma recomendação muito positiva sobre o seu trabalho e ficámos com mais confiança para avançar.",
    choices: [
      c("Aproveitar para aumentar o preço sem alterar a proposta.", "Não estávamos à espera de uma alteração do preço sem qualquer mudança no trabalho.", -8, -4, {negotiation:-1}),
      c("Agradecer e manter o foco nas necessidades e condições já discutidas.", "Obrigado. Gostámos da sua consistência e queremos continuar a discutir as condições combinadas.", 10, 4, {communication:2}),
      c("Pedir que a recomendação seja publicada antes de começar.", "Ainda nem trabalhámos juntos.", -6, -3, {communication:-1}),
      c("Garantir resultados acima do que foi discutido.", "Ótimo. Então ficamos a contar com esses resultados adicionais.", 2, -2, {boundaries:-2})
    ]
  },
  {
    title: "Acesso ao Meta Business",
    text: () => "Tentámos dar-lhe acesso ao Meta Business, mas o acesso ainda não ficou ativo. A campanha devia começar amanhã.",
    choices: [
      c("Dizer que se resolve depois do lançamento.", "Sem acesso não conseguimos lançar nem validar a configuração. Precisamos de uma alternativa para o prazo.", -7, -5, {planning:-2}),
      c("Enviar um guia curto, marcar uma validação de 10 minutos e ajustar o arranque se o acesso falhar.", "Vamos seguir o guia e fazer a validação consigo. Se não ficar resolvido hoje, ajustamos a data de arranque.", 10, 3, {planning:2, communication:1}),
      c("Pedir a palavra-passe da conta pessoal.", "Não queremos partilhar palavras-passe pessoais. Deve existir uma forma segura de dar acesso.", -14, -8, {boundaries:-2}),
      c("Criar outra conta sem avisar o cliente.", "Apareceu uma conta que não reconhecemos. Preferimos parar até perceber o que aconteceu.", -15, -10, {communication:-2, planning:-1})
    ]
  },
  {
    title: "Comentário negativo",
    text: () => "Surgiu um comentário negativo numa publicação e a equipa quer apagá-lo já. Como sugere responder?",
    choices: [
      c("Apagar imediatamente todos os comentários críticos.", "O comentário desapareceu, mas a pessoa voltou a publicar e diz que estamos a esconder o problema.", -8, -6, {communication:-2}),
      c("Confirmar o caso, responder com calma e encaminhar os detalhes para um canal privado.", "A resposta ficou profissional e conseguimos falar com a pessoa em privado para resolver o caso.", 11, 3, {communication:2, planning:1}),
      c("Responder publicamente a culpar a pessoa.", "A conversa escalou e outras pessoas começaram a comentar. Precisávamos de uma resposta mais cuidada.", -15, -11, {communication:-2}),
      c("Ignorar durante vários dias para não dar visibilidade.", "A falta de resposta está a ser interpretada como desinteresse. Precisamos de agir.", -9, -7, {planning:-1})
    ]
  },
  {
    title: "Campanha abaixo do esperado",
    text: () => "A campanha está ativa há alguns dias, mas os resultados estão abaixo do esperado. A equipa quer mudar tudo hoje.",
    choices: [
      c("Desligar tudo e começar uma campanha nova sem analisar dados.", "Perdemos a aprendizagem da campanha e continuamos sem saber o que falhou.", -9, -6, {planning:-2}),
      c("Rever dados por público, criativo e ação antes de testar uma alteração de cada vez.", "Assim conseguimos perceber onde está o problema e comparar o próximo teste com dados reais.", 11, 3, {planning:2, discovery:1}),
      c("Aumentar imediatamente o investimento para duplicar o alcance.", "Gastámos mais, mas o problema de conversão manteve-se. Precisávamos de analisar primeiro.", -11, -7, {planning:-2, boundaries:-1}),
      c("Garantir que os resultados vão recuperar sozinhos.", "Precisamos de uma decisão baseada em dados, não de uma garantia sem fundamento.", -10, -7, {communication:-1})
    ]
  },
  {
    title: "Reunião inesperada",
    text: () => "A direção marcou uma reunião para daqui a uma hora e quer uma atualização do projeto. Ainda há pontos por confirmar.",
    choices: [
      c("Apresentar os pontos em falta como se já estivessem aprovados.", "A direção percebeu que algumas decisões ainda não estavam confirmadas e perdeu confiança na atualização.", -12, -8, {communication:-2}),
      c("Preparar um resumo do que está confirmado, riscos atuais e decisões necessárias na reunião.", "O resumo ajudou a reunião a focar-se nas decisões pendentes e saímos com próximos passos claros.", 10, 4, {planning:2, communication:1}),
      c("Recusar a reunião porque foi marcada com pouca antecedência.", "Precisávamos pelo menos de uma atualização breve e de saber o que continua pendente.", -7, -5, {communication:-1}),
      c("Enviar todos os ficheiros sem contexto.", "Recebemos muita informação, mas continuamos sem perceber o estado do projeto e o que temos de decidir.", -6, -4, {communication:-1})
    ]
  }
];

let state = null;
let tasksOpen = false;
const START_MINUTE = 9 * 60;
const END_MINUTE = 18 * 60;
const TWO_DAYS = 2 * 24 * 60;
const WINDOW_DEFAULTS = {
  email: { x: 38, y: 24, z: 1 },
  whatsapp: { x: 170, y: 58, z: 2 },
  projects: { x: 104, y: 42, z: 3 }
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function shuffle(items) { return [...items].sort(() => Math.random() - .5); }
function placeBestChoiceAt(choices, targetIndex) {
  if (!Array.isArray(choices) || choices.length < 2) return choices;
  const bestIndex = choices.reduce((best, choice, index) => choiceScore(choice) > choiceScore(choices[best]) ? index : best, 0);
  const ordered = [...choices];
  ordered.forEach(choice => { delete choice.preferred; });
  const [best] = ordered.splice(bestIndex, 1);
  best.preferred = true;
  ordered.splice(Math.max(0, Math.min(targetIndex, ordered.length)), 0, best);
  return ordered;
}
function balanceClientChoices(client, clientIndex, seed) {
  client.nodes.forEach((node, nodeIndex) => {
    const target = (seed + clientIndex * client.nodes.length + nodeIndex) % node.choices.length;
    node.choices = placeBestChoiceAt(node.choices, target);
  });
}
function clamp(n) { return Math.max(0, Math.min(100, n)); }
function stamp(day, minute) { return (day - 1) * 1440 + minute; }
function stampDay(value) { return Math.floor(value / 1440) + 1; }
function nowStamp() { return stamp(state.day, state.minute); }
function formatClock(minute = state.minute) {
  const hours = String(Math.floor(minute / 60)).padStart(2, "0");
  const mins = String(minute % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}
function simple(text) {
  return String(text)
    .replace(/Antes de confirmar, preciso de validar entregáveis, materiais disponíveis e data exata\./gi, "Antes de dizer que sim, preciso de saber o que querem, que materiais têm e qual é a data certa.")
    .replace(/gostava de perceber/gi, "preciso de perceber")
    .replace(/entregáveis/gi, "materiais a entregar")
    .replace(/validar/gi, "confirmar")
    .replace(/validação/gi, "confirmação")
    .replace(/posicionamento/gi, "imagem da marca")
    .replace(/critérios/gi, "pontos")
    .replace(/âmbito/gi, "limites do projeto");
}
function esc(text) {
  return simple(text).replace(/[&<>'"]/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[ch]);
}

function webSlug(text) {
  return String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "e").replace(/[^a-z0-9]+/g, "").replace(/^(clinica|restaurante|loja)/, "");
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function businessEmail(person, company) {
  const firstName = webSlug(String(person).split(" ")[0]) || "geral";
  const domain = webSlug(company) || "clientezero";
  return `${firstName}@${domain}.pt`;
}

function textHash(text) {
  return [...String(text)].reduce((hash, char) => ((hash << 5) - hash + char.charCodeAt(0)) | 0, 0) >>> 0;
}

function generatedAvatarPhoto(client) {
  const hash = textHash(client.id);
  const femaleNames = new Set(["Ana","Carla","Eva","Gabriela","Iara","Leonor","Nádia","Patrícia","Sara","Vera","Beatriz","Filipa"]);
  const femalePortraits = [0,2,4,6,8,10,12,14,15,17,19,21,23,25,27,29,31,33,35,37,39,41,43,45,47,49];
  const malePortraits = [1,3,5,7,9,11,13,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48];
  const pool = femaleNames.has(client.person.split(" ")[0]) ? femalePortraits : malePortraits;
  const portrait = pool[hash % pool.length];
  const sheet = portrait < 25 ? "01" : "02";
  const cell = portrait % 25;
  const column = cell % 5;
  const row = Math.floor(cell / 5);
  return `<span class="generated-photo" role="img" aria-label="Fotografia de ${esc(client.person)}" style="--portrait-url:url('assets/client-portraits-${sheet}.webp');--portrait-x:${column * 25}%;--portrait-y:${row * 25}%"></span>`;
}

function clientAvatar(client, className = "") {
  return `<span class="avatar photo-avatar ${className}"><span class="avatar-fallback">${esc(client.initials)}</span>${client.photo ? `<img src="${client.photo}" alt="Fotografia de ${esc(client.person)}" onerror="this.remove();this.parentElement.classList.add('image-failed')" />` : generatedAvatarPhoto(client)}</span>`;
}

function generatedBrandLogo(client) {
  const safeId = `brand-${String(client.id).replace(/[^a-z0-9]/gi, "-")}`;
  const marks = [
    `<circle cx="32" cy="32" r="13"/><path d="M32 12v7M32 45v7M12 32h7M45 32h7"/>`,
    `<path d="m32 15 16 17-16 17-16-17 16-17Z"/><circle cx="32" cy="32" r="5" class="cut"/>`,
    `<path d="M17 42c8-18 22-18 30 0M20 25c8 5 16 5 24 0"/>`,
    `<rect x="18" y="18" width="28" height="28" rx="8"/><path d="M24 32h16M32 24v16" class="cut-line"/>`,
    `<path d="M18 43 32 17l14 26H18Z"/><path d="m26 37 6-11 6 11" class="cut-line"/>`,
    `<path d="M17 34c4-14 26-18 31-3-5 17-26 18-31 3Z"/><circle cx="34" cy="32" r="5" class="cut"/>`
  ];
  return `<svg class="brand-logo-svg" viewBox="0 0 64 64" role="img" aria-label="Logótipo de ${esc(client.company)}"><defs><linearGradient id="${safeId}" x1="7" y1="6" x2="58" y2="59" gradientUnits="userSpaceOnUse"><stop stop-color="${client.brandColor2 || client.brandColor}"/><stop offset="1" stop-color="${client.brandColor}"/></linearGradient></defs><rect width="64" height="64" rx="18" fill="url(#${safeId})"/><g fill="none" stroke="#fff" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">${marks[client.logoVariant % marks.length]}</g><text x="32" y="57" text-anchor="middle" fill="rgba(255,255,255,.82)" font-family="Arial,sans-serif" font-size="7" font-weight="800">${esc(client.logo)}</text></svg>`;
}

function projectLogo(client, className = "") {
  return `<span class="project-logo ${className}" style="--brand:${client.brandColor}">${client.logoAsset ? `<img src="${client.logoAsset}" alt="Logótipo de ${esc(client.company)}" onerror="this.remove();this.parentElement.classList.add('logo-failed')" />` : generatedBrandLogo(client)}<span class="project-logo-fallback">${esc(client.logo)}</span></span>`;
}

function appIcon(channel, className = "") {
  if (channel === "email") return `<span class="app-symbol dmail-symbol ${className}" aria-hidden="true"><svg viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="14" fill="#fff"/><path d="M13 19v29" stroke="#34a853" stroke-width="6" stroke-linecap="round"/><path d="M51 19v29" stroke="#4285f4" stroke-width="6" stroke-linecap="round"/><path d="M13 20 32 35 51 20" fill="none" stroke="#ea4335" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 47h38" stroke="#fbbc04" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="49" r="9" fill="#202124" stroke="#fff" stroke-width="2"/><text x="50" y="53" text-anchor="middle" font-size="11" font-family="Arial,sans-serif" font-weight="900" fill="#fff">D</text></svg></span>`;
  return `<span class="app-symbol dsap-symbol ${className}" aria-hidden="true"><svg viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="15" fill="#24d366"/><path d="M17 49l3-9a19 19 0 1 1 8 7l-11 2Z" fill="#fff"/><path d="M27 23c1-2 3-2 4 0l2 5c.5 1 0 2-1 3l-2 1c2 4 5 7 9 9l1-2c1-1 2-1 3-.5l5 2c2 1 2 3 0 5-2 2-5 3-8 2-9-3-16-10-19-19-1-3 0-6 2-8 1-1 3-1 4 0Z" fill="#22a956"/><circle cx="50" cy="49" r="9" fill="#075e54" stroke="#fff" stroke-width="2"/><text x="50" y="53" text-anchor="middle" font-size="11" font-family="Arial,sans-serif" font-weight="900" fill="#fff">D</text></svg></span>`;
}

const contentBriefs = {
  restauracao: { goal:"Aumentar reservas nos dias mais fracos", audience:"Casais e pequenos grupos dos 30 aos 50 anos", offer:"Jantar de terça e quarta-feira" },
  saude: { goal:"Gerar pedidos de marcação", audience:"Adultos dos 30 aos 50 anos", offer:"Avaliação e higiene oral" },
  fitness: { goal:"Preencher horários com pouca procura", audience:"Trabalhadores por turnos e pessoas reformadas", offer:"Treinos durante a manhã" },
  retalho: { goal:"Gerar as primeiras encomendas", audience:"Pessoas dos 25 aos 40 que valorizam produção local", offer:"Coleção produzida em Portugal" },
  tecnologia: { goal:"Conseguir pedidos de demonstração", audience:"Responsáveis de pequenas e médias empresas", offer:"Demonstração da solução" },
  educacao: { goal:"Aumentar inscrições", audience:"Pessoas que procuram desenvolver novas competências", offer:"Sessão de apresentação" },
  beleza: { goal:"Gerar marcações", audience:"Clientes da zona com interesse no serviço", offer:"Primeira marcação" },
  turismo: { goal:"Aumentar reservas", audience:"Casais que procuram uma experiência local", offer:"Experiência de fim de semana" },
  imobiliario: { goal:"Gerar contactos qualificados", audience:"Pessoas a procurar uma solução concreta", offer:"Pedido de informação" },
  servicos: { goal:"Gerar pedidos de orçamento", audience:"Pequenas empresas que precisam do serviço", offer:"Diagnóstico inicial" },
  cultura: { goal:"Aumentar a participação", audience:"Pessoas interessadas em experiências culturais", offer:"Próxima iniciativa" },
  ambiente: { goal:"Dar a conhecer a solução", audience:"Pessoas que valorizam escolhas sustentáveis", offer:"Produto ou serviço sustentável" },
  eventos: { goal:"Gerar pedidos de orçamento", audience:"Pessoas e empresas a organizar um evento", offer:"Próximas datas disponíveis" },
  alimentar: { goal:"Gerar encomendas online", audience:"Pessoas que valorizam produtos locais e de qualidade", offer:"Seleção de produtos artesanais" },
  automovel: { goal:"Gerar marcações e pedidos de orçamento", audience:"Condutores da zona com uma necessidade concreta", offer:"Diagnóstico ou marcação" }
};

const contentActions = {
  restauracao:"Reservar mesa", saude:"Pedir marcação", fitness:"Experimentar um treino", retalho:"Comprar a coleção",
  tecnologia:"Pedir demonstração", educacao:"Inscrever-se na sessão", beleza:"Marcar o serviço", turismo:"Consultar disponibilidade",
  imobiliario:"Pedir informação", servicos:"Pedir diagnóstico", cultura:"Consultar o programa", ambiente:"Conhecer a solução",
  eventos:"Pedir orçamento", alimentar:"Comprar online", automovel:"Pedir marcação"
};

const contentCriteria = [
  { key:"audience", label:"Precisão do público", guidance:"A mensagem deve fazer o público reconhecer-se imediatamente.", line:(brief) => `Para ${brief.audience.toLowerCase()}: ${brief.offer}.` },
  { key:"action", label:"Chamada para ação", guidance:"A publicação deve indicar um próximo passo simples e concreto.", line:(brief) => `${brief.offer}. ${brief.action}.` },
  { key:"offer", label:"Clareza da oferta", guidance:"A pessoa deve perceber exatamente o que está a ser apresentado.", line:(brief) => `${brief.offer}, com informação clara para decidires sem dúvidas. ${brief.action}.` },
  { key:"benefit", label:"Benefício principal", guidance:"O conteúdo deve explicar o ganho para o cliente, além de mostrar o produto.", line:(brief) => `${brief.offer} para ajudar a ${brief.goal.toLowerCase()}. ${brief.action}.` },
  { key:"trust", label:"Confiança e credibilidade", guidance:"A promessa deve ser específica, realista e fácil de confirmar.", line:(brief) => `${brief.offer}, apresentada com condições claras e acompanhamento próximo. ${brief.action}.` },
  { key:"objection", label:"Redução de dúvidas", guidance:"A peça deve responder à principal hesitação antes de pedir uma ação.", line:(brief) => `Conheça ${brief.offer.toLowerCase()}, consulte as condições e esclareça as suas dúvidas. ${brief.action}.` },
  { key:"timing", label:"Momento da comunicação", guidance:"A urgência só funciona quando resulta de uma data ou disponibilidade real.", line:(brief) => `${brief.offer}. Consulte a disponibilidade e ${brief.action.toLowerCase()}.` },
  { key:"tone", label:"Tom adequado ao canal", guidance:"A mensagem deve ser simples, humana e natural para redes sociais.", line:(brief) => `${brief.offer}. Falamos consigo de forma simples para encontrar a opção certa. ${brief.action}.` },
  { key:"relevance", label:"Relevância para a necessidade", guidance:"A publicação deve ligar a oferta ao problema que levou o público a procurar ajuda.", line:(brief) => `Se procura uma solução para ${brief.goal.toLowerCase()}, conheça ${brief.offer.toLowerCase()}. ${brief.action}.` },
  { key:"intent", label:"Intenção e qualificação", guidance:"O conteúdo deve atrair pessoas com probabilidade real de avançar.", line:(brief) => `${brief.offer} para ${brief.audience.toLowerCase()} que querem avançar agora. ${brief.action}.` }
];

const contentAngles = [
  { key:"direct", label:"Proposta direta", lead:(_client, brief) => `${brief.offer}, sem complicações e com tudo o que precisa de saber.` },
  { key:"problem", label:"Necessidade real", lead:(_client, brief) => `Se procura ${brief.goal.toLowerCase()}, este pode ser o momento certo para começar.` },
  { key:"human", label:"Momento do cliente", lead:() => "Há decisões que começam com uma necessidade simples e uma escolha bem informada." },
  { key:"practical", label:"Informação útil", lead:() => "Condições claras, informação simples e um próximo passo fácil de dar." },
  { key:"discovery", label:"Descoberta", lead:(client) => `Na ${client.company}, preparámos uma forma simples de avançar.` }
];

const weakContentVariants = [
  { title:"Uma oportunidade para começar", visual:"Uma condição especial", caption:"Descubra uma condição especial pensada para começar agora. Fale connosco para saber mais.", rationale:"Introduz uma vantagem comercial que não ficou confirmada e deixa a oferta pouco concreta.", reply:"A peça está cuidada, mas fala numa condição especial que ainda não aprovámos. Preferia usar apenas o que ficou acordado." },
  { title:"Confiança para avançar", visual:"Uma solução que acompanha", caption:"Uma solução completa para simplificar a decisão e ajudar cada pessoa a chegar ao resultado que procura.", rationale:"A promessa é ampla e não explica qual é a oferta concreta nem para quem foi pensada.", reply:"O tom funciona, mas a promessa ficou mais abrangente do que aquilo que conseguimos assegurar." },
  { title:"Há sempre uma forma de avançar", visual:"Pensado para diferentes momentos", caption:"Cada pessoa tem uma necessidade diferente. Conheça uma proposta flexível e encontre a opção certa para si.", rationale:"Parece inclusiva, mas dilui o público prioritário definido no briefing.", reply:"A publicação parece profissional, mas voltámos a falar com vários públicos ao mesmo tempo." },
  { title:"O momento certo", visual:"Disponível por tempo limitado", caption:"Uma oportunidade para quem quer dar o próximo passo. Consulte a disponibilidade e descubra as condições.", rationale:"Sugere uma limitação temporal que o cliente não confirmou.", reply:"Gosto da estrutura, mas não existe uma duração limitada aprovada. Essa ideia pode criar expectativas erradas." },
  { title:"Tudo o que precisa", visual:"Uma experiência mais completa", caption:"Qualidade, proximidade e acompanhamento numa proposta criada para tornar todo o processo mais simples.", rationale:"É credível e bem escrita, mas troca o benefício específico por uma descrição genérica da marca.", reply:"A apresentação é consistente, mas não percebo a ligação ao objetivo concreto desta campanha." }
];

const partialContentVariants = [
  { title:"Conheça-nos melhor", visual:"A nossa marca", caption:(client) => `Uma nova forma de descobrir ${client.company}. Acompanhe as novidades.`, rationale:"A apresentação é consistente, mas falta uma ação concreta.", reply:"Visualmente está bem conseguido, mas ainda não percebo o que esperamos que as pessoas façam." },
  { title:"Uma proposta para descobrir", visual:"Em destaque", caption:(_client, brief) => `${brief.offer}. Veja todas as novidades.`, rationale:"Mostra a oferta, mas não estabelece ligação com o público escolhido.", reply:"A oferta aparece, mas a mensagem podia mostrar melhor para quem foi pensada." },
  { title:"Pensado para si", visual:"Feito para si", caption:(_client, brief) => `Uma publicação para ${brief.audience.toLowerCase()}. Saiba mais.`, rationale:"Identifica o público, mas não explica o benefício nem a oferta.", reply:"Reconheço o público, mas ainda falta explicar o que ganha e o que estamos a oferecer." },
  { title:"Uma escolha mais simples", visual:"Uma escolha melhor", caption:(_client, brief) => `Uma forma mais simples de ${brief.goal.toLowerCase()}.`, rationale:"Apresenta um benefício, mas não indica como avançar.", reply:"O benefício percebe-se, mas falta dizer qual é o próximo passo." },
  { title:"O próximo passo", visual:"Saiba mais", caption:(_client, brief) => `${brief.action} hoje. Estamos à sua espera.`, rationale:"Tem uma chamada para ação, mas não dá informação suficiente para decidir.", reply:"A ação está visível, mas a pessoa ainda não sabe exatamente o que vai encontrar." }
];

const strongContentTitles = {
  restauracao:"A meio da semana sabe ainda melhor", saude:"Cuidar começa com uma conversa", fitness:"A sua manhã ganha outro ritmo",
  retalho:"Feito cá. Escolhido por si.", tecnologia:"Veja a solução em ação", educacao:"O próximo passo começa aqui",
  beleza:"Reserve um momento para si", turismo:"Um fim de semana com outra história", imobiliario:"Encontre o lugar certo",
  servicos:"Comece por um diagnóstico claro", cultura:"Há uma experiência à sua espera", ambiente:"Uma escolha com futuro",
  eventos:"A próxima data pode ser a sua", alimentar:"Da nossa terra para a sua mesa", automovel:"Volte à estrada com confiança"
};

const campaignModes = [
  { key:"organic", label:"Conteúdo orgânico", previewLabel:"Publicação", format:"Instagram · Feed", deliverable:"Publicação para redes sociais" },
  { key:"meta", label:"Publicidade Meta", previewLabel:"Patrocinado", format:"Meta Ads · Feed", deliverable:"Campanha de anúncios Meta" },
  { key:"email", label:"E-mail marketing", previewLabel:"E-mail", format:"Campanha de e-mail", deliverable:"E-mail de ativação" },
  { key:"influencer", label:"Parceria com criadores", previewLabel:"Parceria paga", format:"Creator campaign", deliverable:"Ativação com influenciadores" },
  { key:"strategy", label:"Plano de campanha", previewLabel:"Estratégia", format:"Plano multicanal", deliverable:"Estratégia de lançamento" },
  { key:"carousel", label:"Carrossel educativo", previewLabel:"Carrossel", format:"Instagram · Carrossel", deliverable:"Carrossel para redes sociais" },
  { key:"story", label:"Sequência de stories", previewLabel:"Stories", format:"Instagram · Stories", deliverable:"Sequência de stories" },
  { key:"reel", label:"Guião de vídeo curto", previewLabel:"Reel", format:"Instagram · Reel", deliverable:"Guião para Reel" },
  { key:"landing", label:"Página de campanha", previewLabel:"Landing page", format:"Landing page", deliverable:"Página de conversão" },
  { key:"calendar", label:"Calendário editorial", previewLabel:"Planeamento", format:"Calendário · 2 semanas", deliverable:"Calendário editorial" }
];

function campaignCopy(mode, client, brief, angle, criterion, weak, partial) {
  const strongTitle = strongContentTitles[client.sector] || `Um novo capítulo na ${client.company}`;
  const sharedStrong = `${angle.lead(client, brief)} ${criterion.line(brief)}`;
  if (mode.key === "meta") return [
    { title:`${client.company} · Agora`, visual:"Uma oportunidade para aproveitar", caption:weak.caption, format:"Meta Ads · Feed", reply:`${weak.reply} O anúncio também precisa de corresponder ao objetivo e à oferta que definimos.` },
    { title:`${client.company} · Descoberta`, visual:partial.visual, caption:partial.caption(client, brief), format:"Meta Ads · Feed", reply:`${partial.reply} No anúncio precisamos de perceber melhor a razão para clicar.` },
    { title:strongTitle, visual:brief.offer, caption:sharedStrong, format:"Meta Ads · Feed", reply:"A mensagem, o público e a ação estão alinhados. Podemos avançar para teste com esta campanha." }
  ];
  if (mode.key === "email") return [
    { title:`Uma novidade da ${client.company}`, visual:"Temos novidades para si", caption:weak.caption, format:"E-mail · Campanha", reply:`${weak.reply} O assunto e a promessa também precisam de ser mais rigorosos.` },
    { title:`Descubra o que preparámos`, visual:partial.visual, caption:partial.caption(client, brief), format:"E-mail · Campanha", reply:`${partial.reply} O e-mail está cuidado, mas ainda não orienta bem a decisão.` },
    { title:`${brief.offer}: o próximo passo`, visual:strongTitle, caption:sharedStrong, format:"E-mail · Campanha", reply:"Este e-mail fale com as pessoas certas e conduz naturalmente ao próximo passo. É esta a linha." }
  ];
  if (mode.key === "influencer") return [
    { title:"Roteiro Pulso", visual:"Uma experiência para todos", caption:weak.caption, format:"Parceria com criadores", reply:`${weak.reply} A escolha dos criadores e a mensagem têm de partir do público real.` },
    { title:"Roteiro Norte", visual:partial.visual, caption:partial.caption(client, brief), format:"Parceria com criadores", reply:`${partial.reply} Falta explicar melhor como esta parceria leva à ação.` },
    { title:"Roteiro Ponto de Encontro", visual:brief.offer, caption:sharedStrong, format:"Parceria com criadores", reply:"Os perfis, a história e a chamada para ação fazem sentido para o público. Podemos contactar estes criadores." }
  ];
  if (mode.key === "landing") return [
    { title:"Uma solução para avançar", visual:"Descubra a proposta", caption:`Página com apresentação geral, formulário extenso e vários caminhos de navegação.`, format:mode.format, reply:`${weak.reply} A página parece credível, mas dispersa a ação principal.` },
    { title:`Conheça ${client.company}`, visual:partial.visual, caption:`Página de apresentação com benefícios, contexto da marca e ligação para saber mais.`, format:mode.format, reply:`${partial.reply} A página explica a marca, mas o percurso até à conversão ainda não é direto.` },
    { title:`${brief.offer}: comece aqui`, visual:brief.action, caption:`Página focada em ${brief.audience.toLowerCase()}, com prova, resposta às dúvidas e um único passo: ${brief.action.toLowerCase()}.`, format:mode.format, reply:"O percurso está claro, responde às dúvidas e conduz à ação definida. Podemos avançar." }
  ];
  if (mode.key === "calendar") return [
    { title:"Plano Presença", visual:"Publicar com regularidade", caption:"Duas semanas com conteúdos institucionais distribuídos pelos dias de maior alcance.", format:mode.format, reply:`${weak.reply} Existe consistência, mas o calendário não acompanha o objetivo comercial.` },
    { title:"Plano Comunidade", visual:"Marca, bastidores e proximidade", caption:"Duas semanas de bastidores, equipa, produto e interação com a comunidade.", format:mode.format, reply:`${partial.reply} Há variedade, mas falta ligar melhor cada peça ao resultado esperado.` },
    { title:"Plano Percurso", visual:brief.goal, caption:`Descoberta, prova, resposta a objeções e conversão para ${brief.audience.toLowerCase()}, terminando em ${brief.action.toLowerCase()}.`, format:mode.format, reply:"A sequência cria um percurso coerente até à ação e permite perceber o papel de cada conteúdo." }
  ];
  if (mode.key === "strategy") return [
    { title:"Plano Ímpeto", visual:"Alcance rápido em vários canais", caption:"Meta Ads 70% · conteúdos 20% · e-mail 10%. Mensagem ampla e lançamento imediato.", format:"Plano de campanha", reply:"O plano distribui esforço, mas parte depressa demais e não respeita as condições que discutimos." },
    { title:"Plano Horizonte", visual:"Presença contínua da marca", caption:"Conteúdo orgânico 50% · Meta Ads 30% · e-mail 20%. Foco em notoriedade e consistência.", format:"Plano de campanha", reply:"A estrutura é interessante, mas o objetivo principal ainda fica diluído entre demasiadas ações." },
    { title:"Plano Tração", visual:brief.goal, caption:`Meta Ads para ${brief.audience.toLowerCase()}, conteúdo de prova e seguimento por e-mail. Medição pela ação: ${brief.action.toLowerCase()}.`, format:"Plano de campanha", reply:"Este plano liga canais, público, objetivo e medição. Faz sentido começar com este teste e otimizar." }
  ];
  return [
    { title:`${client.company} · Em destaque`, visual:weak.visual, caption:weak.caption, format:"Instagram · Feed", reply:weak.reply },
    { title:`Histórias da ${client.company}`, visual:partial.visual, caption:partial.caption(client, brief), format:"Instagram · Feed", reply:partial.reply },
    { title:strongTitle, visual:brief.offer, caption:sharedStrong, format:"Instagram · Feed", reply:"É isto. A oferta e o próximo passo ficam claros sem perder o tom da marca." }
  ];
}

function contentChallengeFor(client) {
  const source = contentBriefs[client.sector] || { goal:"Gerar contactos", audience:"Pessoas com interesse no negócio", offer:"Pedido de informação" };
  const hash = stableHash(`${client.id}:${client.company}`);
  const criterion = contentCriteria[hash % contentCriteria.length];
  const angle = contentAngles[Math.floor(hash / contentCriteria.length) % contentAngles.length];
  const weak = weakContentVariants[Math.floor(hash / 7) % weakContentVariants.length];
  const partial = partialContentVariants[Math.floor(hash / 13) % partialContentVariants.length];
  const mode = campaignModes[Math.floor(hash / 31) % campaignModes.length];
  const brief = { ...source, action:contentActions[client.sector] || "Pedir informação", constraint:"Usar apenas condições, datas e promessas confirmadas com o cliente.", focus:mode.deliverable, budget:mode.key === "meta" ? "120 € para um teste de 10 dias com dois públicos" : null, guidance:"Compara cada proposta com o objetivo, o público, a oferta e a ação esperada." };
  const copies = campaignCopy(mode, client, brief, angle, criterion, weak, partial);
  copies.forEach(copy => { copy.format = mode.format; });
  const semanticOptions = [
    { legacyIndex:0, imageSlot:0, kind:"weak", ...copies[0], rationale:weak.rationale, trust:-7, patience:-2, skills:{discovery:-1, communication:-1}, level:"Fraco", style:"promo" },
    { legacyIndex:1, imageSlot:1, kind:"strong", ...copies[2], rationale:`A proposta liga o objetivo, o público, a oferta e a ação sem inventar condições.`, trust:12, patience:3, skills:{discovery:2, communication:1, planning:1}, level:"Mais adequado", style:"targeted" },
    { legacyIndex:2, imageSlot:2, kind:"partial", ...copies[1], rationale:partial.rationale, trust:2, patience:0, skills:{communication:1, discovery:0}, level:"Parcial", style:"brand" }
  ];
  const desiredStrongPosition = Number.isInteger(client.contentStrongPosition) ? client.contentStrongPosition : null;
  const rotation = desiredStrongPosition == null ? Math.floor(hash / 97) % semanticOptions.length : (1 - desiredStrongPosition + semanticOptions.length) % semanticOptions.length;
  const options = [...semanticOptions.slice(rotation), ...semanticOptions.slice(0, rotation)];
  const visualStyles = ["promo", "targeted", "brand"];
  options.forEach((option, index) => { option.style = visualStyles[(index + hash) % visualStyles.length]; });
  return { brief, criterion, angle, mode, scenarioKey:`${mode.key}:${criterion.key}:${angle.key}`, options };
}

function contentVisualPack(client) {
  const variant = stableHash(client.id) % 2 ? "v3" : "v2";
  if (["restauracao", "turismo", "eventos"].includes(client.sector)) return `pack-hospitality-${variant}`;
  if (["saude", "fitness", "beleza"].includes(client.sector)) return `pack-wellness-${variant}`;
  if (["retalho", "ambiente", "alimentar"].includes(client.sector)) return `pack-retail-${variant}`;
  return `pack-services-${variant}`;
}

function clienteZeroLogo() {
 return `<span class="cliente-zero-logo current-brand" role="img" aria-label="Cliente Zero por Master D"><span class="brand-name">CLIENTE ZERO</span><span class="brand-credit"><span>por</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 225.765 24.576" role="img" aria-label="Master D">
    <g id="logo-masterd" transform="translate(-70.059 20)">
      <g id="Grupo_3" transform="translate(70.059 -20)">
        <path
          id="Trazado_33"
          d="M86.863,74.575H79.49V57.3a2.435,2.435,0,0,0-2.384-2.384H72.118v19.66H64.745V54.915H59.781a2.332,2.332,0,0,0-1.7.7,2.28,2.28,0,0,0-.713,1.679V74.575H50V57.127a6.8,6.8,0,0,1,2.163-4.972A6.876,6.876,0,0,1,57.151,50H79.736a7.307,7.307,0,0,1,7.127,7.127Z"
          transform="translate(-50 -50)"
        ></path>
        <path
          id="Trazado_34"
          d="M569.575,74.575H552.2a7.377,7.377,0,0,1-7.2-7.184V67a6.846,6.846,0,0,1,2.154-5.038,6.928,6.928,0,0,1,5.054-2.138H562.2V57.291a2.435,2.435,0,0,0-2.384-2.384H545V50h17.448a7.307,7.307,0,0,1,7.127,7.127ZM562.2,69.66V64.745h-7.422a2.28,2.28,0,0,0-1.7.729,2.463,2.463,0,0,0,.016,3.449,2.279,2.279,0,0,0,1.7.737Z"
          transform="translate(-504.451 -50)"
        ></path>
        <path
          id="Trazado_35"
          d="M929.575,67.4a7.3,7.3,0,0,1-7.176,7.176H905V69.66h14.819a2.248,2.248,0,0,0,1.688-.737,2.494,2.494,0,0,0,.008-3.449,2.249,2.249,0,0,0-1.7-.729H912.2a6.907,6.907,0,0,1-5.038-2.163A7.368,7.368,0,0,1,912.151,50h17.424v4.915H914.781a2.255,2.255,0,0,0-1.72.737,2.5,2.5,0,0,0-.688,1.769,2.283,2.283,0,0,0,.721,1.679,2.323,2.323,0,0,0,1.688.729H922.4a6.855,6.855,0,0,1,5.046,2.154A7.385,7.385,0,0,1,929.575,67.4Z"
          transform="translate(-834.961 -50)"
        ></path>
        <path
          id="Trazado_36"
          d="M1293.12,54.915h-7.373v19.66h-7.373V54.915H1271V50h22.118Z"
          transform="translate(-1170.979 -50)"
        ></path>
        <path
          id="Trazado_37"
          d="M1640.57,74.575h-17.424A7.366,7.366,0,0,1,1616,67.424V57.176a6.846,6.846,0,0,1,2.154-5.038A6.928,6.928,0,0,1,1623.21,50h10.2a7.3,7.3,0,0,1,7.176,7.176v.393a7.289,7.289,0,0,1-7.176,7.176h-10.035v2.507a2.282,2.282,0,0,0,.721,1.679,2.323,2.323,0,0,0,1.688.729h14.794Zm-7.373-17.2a2.452,2.452,0,0,0-.688-1.737,2.241,2.241,0,0,0-1.7-.721h-5.038a2.331,2.331,0,0,0-1.7.7,2.279,2.279,0,0,0-.713,1.679V59.83h7.446a2.22,2.22,0,0,0,1.7-.729,2.4,2.4,0,0,0,.7-1.728Z"
          transform="translate(-1487.718 -50)"
        ></path>
        <path
          id="Trazado_38"
          d="M1995.66,54.915h-9.879a2.332,2.332,0,0,0-1.7.7,2.28,2.28,0,0,0-.713,1.679V74.575H1976V57.127a6.8,6.8,0,0,1,2.163-4.972A6.876,6.876,0,0,1,1983.15,50h12.509Z"
          transform="translate(-1818.227 -50)"
        ></path>
        <path
          id="Trazado_39"
          d="M2530.57,67.424a7.336,7.336,0,0,1-7.151,7.151H2506V50h17.4a7.379,7.379,0,0,1,7.176,7.176Zm-7.373-.172V57.3a2.435,2.435,0,0,0-2.384-2.384h-7.446V69.66h7.446a2.243,2.243,0,0,0,1.671-.729,2.306,2.306,0,0,0,.716-1.679Z"
          transform="translate(-2304.811 -50)"
        ></path>
        <rect
          id="Rectángulo_32"
          width="7.168"
          height="7.168"
          transform="translate(183.7 17.309)"
        ></rect>
      </g>
    </g>
  </svg></span></span>`;
}

function fullscreenButton(className = "") {
  const active = typeof document !== "undefined" && Boolean(document.fullscreenElement);
  const label = active ? "Sair do ecrã inteiro" : "Ver em ecrã inteiro";
  return `<button class="fullscreen-toggle ${className}" data-action="fullscreen" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${active ? `<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>` : `<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>`}</svg><span>${active ? "Sair" : "Ecrã inteiro"}</span></button>`;
}

async function toggleFullscreen() {
  fullscreenError = "";
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement?.requestFullscreen) await document.documentElement.requestFullscreen();
    else throw new Error("unsupported");
  } catch {
    fullscreenError = IS_EMBEDDED ? "O iframe da MasterD precisa de permitir ecrã inteiro." : "O navegador não permitiu abrir o ecrã inteiro.";
    render();
  }
}

function save() {
  if (!state) return;
  state.savedAt = Date.now();
  state.expiresAt = Date.now() + SESSION_TTL;
  sessionStore.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadSaved() {
  try {
    const parsed = JSON.parse(sessionStore.getItem(STORAGE_KEY));
    if (!parsed || ![9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].includes(parsed.version) || parsed.expiresAt < Date.now()) {
      sessionStore.removeItem(STORAGE_KEY);
      return null;
    }
    const savedVersion = parsed.version;
    parsed.clients = parsed.clients.map(client => {
      const template = clientTemplates.find(item => item.id === client.id);
      if (!template) return client;
      const migratedStatus = client.status === "pending" && client.node >= template.nodes.length ? "not-closed" : client.status;
      return { ...client, status: migratedStatus, email: template.email || businessEmail(template.person, template.company), logo: template.logo, logoAsset: template.logoAsset, brandColor: template.brandColor };
    });
    if (savedVersion < 19) {
      parsed.clients.forEach(client => {
        client.messages = (client.messages || []).map(message => {
          if (message.who !== "player" || !choiceMessages[message.text]) return message;
          const migrated = choiceMessages[message.text];
          return { ...message, who:migrated.who, text:migrated.text, decisionLabel:message.text };
        });
        const relationshipEnded = client.messages.some(message => /preferimos reconsiderar o projeto|preferimos parar até perceber|conversa escalou/i.test(message.text));
        if (client.status === "won" && relationshipEnded) {
          client.status = "lost";
          client.lossReason = "professional-breakdown";
          client.pending = null;
        }
      });
    }
    if (savedVersion < 13) {
      const optionSeed = stableHash(parsed.clients.map(item => item.id).join(":")) % 12;
      parsed.clients.forEach((client, index) => balanceClientChoices(client, index, optionSeed));
      if (parsed.currentEvent && !parsed.currentEvent.choices) {
        const template = eventTemplates[parsed.currentEvent.eventIndex];
        if (template) parsed.currentEvent.choices = placeBestChoiceAt(template.choices, (parsed.day + parsed.eventsResolved + parsed.currentEvent.eventIndex) % template.choices.length);
      }
    }
    if (typeof parsed.tutorialStep !== "number") parsed.tutorialStep = -1;
    if (!Object.prototype.hasOwnProperty.call(parsed, "contentPreview")) parsed.contentPreview = null;
    if (savedVersion < 12) {
      const remapIndex = (client, oldIndex) => {
        if (!Number.isInteger(oldIndex)) return oldIndex;
        const mapped = contentChallengeFor(client).options.findIndex(option => option.legacyIndex === oldIndex);
        return mapped >= 0 ? mapped : oldIndex;
      };
      parsed.clients.forEach(client => {
        if (client.contentDelivery) client.contentDelivery.selectedIndex = remapIndex(client, client.contentDelivery.selectedIndex);
        if (client.pending?.contentOnly) client.pending.selectedIndex = remapIndex(client, client.pending.selectedIndex);
      });
      if (parsed.contentPreview) {
        const previewClient = parsed.clients.find(client => client.id === parsed.contentPreview.clientId);
        if (previewClient) parsed.contentPreview.index = remapIndex(previewClient, parsed.contentPreview.index);
      }
    }
    parsed.version = 20;
    parsed.difficulty = difficultyProfiles[parsed.difficulty] ? parsed.difficulty : "professional";
    if (!Array.isArray(parsed.decisionHistory)) parsed.decisionHistory = [];
    if (!Object.prototype.hasOwnProperty.call(parsed, "lastDecisionSignal")) parsed.lastDecisionSignal = null;
    if (!Object.prototype.hasOwnProperty.call(parsed, "practiceFocus")) parsed.practiceFocus = null;
    if (!Object.prototype.hasOwnProperty.call(parsed, "contentPilotClientId")) parsed.contentPilotClientId = parsed.clients.find(client => client.status === "won")?.id || null;
    if (parsed.contentPilotClientId) {
      const pilot = parsed.clients.find(client => client.id === parsed.contentPilotClientId);
      if (pilot && !pilot.contentDelivery) pilot.contentDelivery = { status:"ready", selectedIndex:null };
    }
    parsed.clients.filter(client => client.status === "won").forEach(client => {
      if (!client.contentDelivery) client.contentDelivery = { status:"ready", selectedIndex:null, attempts:0 };
    });
    parsed.clients.forEach(client => {
      if (!Array.isArray(client.agreements)) client.agreements = [];
      if (!client.commercialProposal) client.commercialProposal = { scope:null, deadline:null, price:null, revisions:null, attempts:0 };
      if (!Number.isFinite(client.workloadUnits)) client.workloadUnits = client.status === "won" ? 3 : 0;
    });
    const maximizedWindows = Object.entries(parsed.windows || {}).filter(([, item]) => item?.open && !item.minimized && item.maximized);
    if (maximizedWindows.length > 1) {
      const keep = maximizedWindows.sort((a, b) => (b[1].z || 0) - (a[1].z || 0))[0][0];
      Object.entries(parsed.windows).forEach(([name, item]) => { item.maximized = name === keep; });
      parsed.activeApp = keep;
      parsed.selected = parsed.selectedByApp?.[keep] || parsed.selected;
    }
    validateNarrativeState(parsed);
    return parsed;
  } catch { return null; }
}

function pickClientTemplates(count) {
  let recent = [];
  try { recent = JSON.parse(sessionStore.getItem(CATALOG_HISTORY_KEY)) || []; } catch { recent = []; }
  const recentIds = new Set(recent);
  const fresh = shuffle(clientTemplates.filter(client => !recentIds.has(client.id)));
  const fallback = shuffle(clientTemplates.filter(client => recentIds.has(client.id)));
  const pool = [...fresh, ...fallback];
  const selected = [];
  const sectors = new Set();
  for (const client of pool) {
    if (selected.length >= count) break;
    if (!sectors.has(client.sector) && !selected.some(item => item.person===client.person)) {
      selected.push(client);
      sectors.add(client.sector);
    }
  }
  for (const client of pool) {
    if (selected.length >= count) break;
    if (!selected.some(item => item.id === client.id || item.person === client.person)) selected.push(client);
  }
  const updatedHistory = [...selected.map(client => client.id), ...recent.filter(id => !selected.some(client => client.id === id))].slice(0, 30);
  sessionStore.setItem(CATALOG_HISTORY_KEY, JSON.stringify(updatedHistory));
  return selected;
}

function setDifficulty(difficulty) {
  if (!difficultyProfiles[difficulty]) return;
  selectedDifficulty = difficulty;
  sessionStore.setItem(DIFFICULTY_KEY, difficulty);
  render();
}

const sessionProfiles = {
  guided:{totalDays:5,clientCount:3,eventChance:.38,slots:[[1,570],[2,630],[3,840]],capacity:8},
  professional:{totalDays:7,clientCount:5,eventChance:.48,slots:[[1,570],[1,810],[2,630],[3,840],[4,585]],capacity:10},
  challenge:{totalDays:10,clientCount:10,eventChance:.60,slots:[[1,570],[1,735],[2,585],[2,810],[3,630],[3,870],[4,600],[5,555],[5,810],[6,690]],capacity:14}
};
const challengeNegotiations = [
  {
    priority:"orçamento",
    message:"O orçamento tem pouca margem. Posso aceitar uma primeira entrega mais curta, desde que fique claro quanto custa e o que teremos de adiar.",
    fit:{lean:2, phased:1, full:0},
    tradeoffs:{
      lean:"Assim consigo aprovar a despesa. Fica para uma segunda decisão o que não estiver incluído.",
      phased:"Posso aprovar a primeira fase. A segunda terá de ser decidida separadamente, depois de percebermos o valor do que foi entregue.",
      full:"O acompanhamento interessa-nos, mas este compromisso ocupa praticamente todo o orçamento. Vou precisar de justificar essa despesa."
    }
  },
  {
    priority:"rapidez",
    message:"Temos uma data próxima e precisamos de mostrar algo utilizável rapidamente. O restante trabalho ainda pode ficar para depois.",
    fit:{lean:2, phased:1, full:0},
    tradeoffs:{
      lean:"Uma peça utilizável mais cedo ajuda-nos a chegar à data. Confirmemos bem o que fica de fora.",
      phased:"Quatro dias ainda podem funcionar. Preciso de reservar tempo para aprovar a primeira fase.",
      full:"Prefiro uma entrega completa, mas sete dias deixam-nos com pouca margem. Vou ter de confirmar internamente se conseguimos esperar."
    }
  },
  {
    priority:"âmbito",
    message:"A equipa quer perceber como as entregas se ligam umas às outras. Temos alguma margem no calendário, mas uma peça isolada pode não chegar.",
    fit:{lean:0, phased:1, full:2},
    tradeoffs:{
      lean:"Percebo a vantagem de começar mais depressa, mas ainda me preocupa ficar com uma peça sem acompanhamento. Vou ter de confirmar se nos chega.",
      phased:"Conseguimos avaliar o trabalho por fases. Preciso de ficar com uma ideia clara do que acontece depois da primeira entrega.",
      full:"O acompanhamento e as revisões ajudam-nos a manter o trabalho coerente. Conseguimos acomodar o calendário."
    }
  },
  {
    priority:"validar antes de investir mais",
    message:"Já investimos num projeto semelhante sem conseguir perceber o que funcionou. Desta vez quero uma primeira entrega com um momento de avaliação previsto, antes de decidir o resto.",
    fit:{lean:1, phased:2, full:0},
    tradeoffs:{
      lean:"Aceito começar por uma peça, mas vou precisar de combinar como avaliamos o resultado antes de autorizar outro trabalho.",
      phased:"Assim temos uma entrega e um momento para rever o resultado. Faz sentido decidir o investimento seguinte nessa altura.",
      full:"A proposta é completa, mas compromete-nos com mais trabalho antes de sabermos o que funciona. Posso pedir validação interna, embora seja difícil obter aprovação já."
    }
  }
];

function challengeNegotiationNode(client, index, seed) {
  const scenario=challengeNegotiations[(index+seed)%challengeNegotiations.length];
  const budget=Number(String(client.budget||"").replace(/[^0-9]/g,"")) || 750;
  const plans=[
    {key:"lean",scope:"Uma peça prioritária, com validação",units:1,days:2,price:Math.round(budget*.55),revisions:1,
     label:"Entregar primeiro uma peça prioritária e deixar o acompanhamento para outro orçamento."},
    {key:"phased",scope:"Planeamento e primeira entrega, com ponto de revisão",units:2,days:4,price:Math.round(budget*.78),revisions:1,
     label:"Dividir o trabalho em fases e decidir sobre a fase seguinte após rever a primeira entrega."},
    {key:"full",scope:"Planeamento, produção e acompanhamento inicial",units:3,days:7,price:budget,revisions:2,
     label:"Propor o trabalho completo, com calendário mais folgado e duas rondas de revisão."}
  ];
  const choices=plans.map(plan=>{
    const fit=scenario.fit[plan.key];
    return {
      label:`${plan.label} ${plan.price} € · ${plan.days} dias úteis.`, reply:scenario.tradeoffs[plan.key],
      trust:fit===2?5:fit===1?2:-5, patience:fit===0?-5:1,
      skills:{negotiation:fit===2?2:fit===1?1:-1},
      tradeoff:{...plan,fit,priority:scenario.priority}
    };
  });
  const rotation=(index+Math.floor(seed/3))%choices.length;
  return {text:scenario.message,choices:[...choices.slice(rotation),...choices.slice(0,rotation)]};
}

function sessionClient(template,index,seed,arrivalAt,difficulty) {
  const item=clone(template);
  balanceClientChoices(item,index,seed);
  if(difficulty==="challenge")item.nodes.splice(item.nodes.length-1,0,challengeNegotiationNode(item,index,seed));
  item.contentStrongPosition=(seed+index)%3;
  item.channel=index%2===0?"email":"whatsapp";
  item.email=item.email||businessEmail(item.person,item.company);
  Object.assign(item,{node:0,status:"not-arrived",visible:false,unread:false,messages:[],waitingSince:null,pending:null,agreements:[],closedAt:null,commercialProposal:{scope:null,deadline:null,price:null,revisions:null,attempts:0},workloadUnits:0,arrivalAt,proposalAmount:null});
  item.patience=clamp(item.patience+difficultyProfiles[difficulty].patience);
  return item;
}
function newGame(mode, difficulty = selectedDifficulty) {
  notificationsOpen=false;tasksOpen=false;agendaOpen=false;
  difficulty=difficultyProfiles[difficulty]?difficulty:"professional";
  const difficultyProfile=difficultyProfiles[difficulty];
  const config=clone(sessionProfiles[difficulty]);
  config.baseClientCount=config.clientCount;
  config.eventChance=Math.max(.2,Math.min(.85,config.eventChance+difficultyProfile.eventChance));
  const pickedTemplates=pickClientTemplates(config.clientCount);
  const optionSeed=stableHash(pickedTemplates.map(item=>item.id).join(":"))%12;
  const clients=pickedTemplates.map((template,index)=>sessionClient(template,index,optionSeed,stamp(config.slots[index][0],config.slots[index][1]),difficulty));
  state = {
    version: 20, mode, difficulty, config, day: 1, minute: START_MINUTE, clients,
    selected: null, selectedByApp: { email: null, whatsapp: null, projects: null }, activeApp: "desktop", currentEvent: null, usedEvents: [], eventDays: [],
    notifications: [], skills: Object.fromEntries(Object.keys(skillNames).map(k => [k, 0])), dailyFeedback: [], dayReview: null,
    decisions: 0, eventsResolved: 0, finished: false, contentPilotClientId: null, contentPreview: null,
    decisionHistory: [], lastDecisionSignal: null, practiceFocus: null,
    tutorialStep: sessionStore.getItem(TUTORIAL_KEY) === "yes" ? -1 : 0,
    windows: Object.fromEntries(Object.entries(WINDOW_DEFAULTS).map(([app, position]) => [app, { ...position, open: false, minimized: false, maximized: false }])),
    nextWindowZ: 4
  };
  save(); render();
}

function getClient(id = state.selected) { return state.clients.find(client => client.id === id); }
function visibleClients(channel) { return state.clients.filter(client => client.visible && (!channel || client.channel === channel)); }
function activeClients() { return state.clients.filter(client => client.visible && client.status === "active"); }

function validateNarrativeState(model = state) {
  if (!model?.clients) return;
  for (const client of model.clients) {
    client.messages = (client.messages || []).map(message => {
      const mapped = message.decisionLabel && choiceMessages[message.decisionLabel];
      if (!mapped || message.who === "client") return message;
      return { ...message, who:mapped.who, text:mapped.text };
    });
    const relationshipEnded = client.messages.filter(message => message.who === "client").at(-1)?.text.match(/vou procurar outra pessoa|avancei com outra pessoa/i);
    if (client.status === "won" && relationshipEnded) {
      client.status = "lost";
      client.lossReason = client.lossReason || "professional-breakdown";
    }
    const terminal = ["lost", "not-closed", "declined", "unfinished", "unseen"].includes(client.status);
    if (terminal) {
      client.pending = null;
      client.waitingSince = null;
      client.workloadUnits = 0;
      if (model.currentEvent?.clientId === client.id) model.currentEvent = null;
    }
    if (client.status === "won" && !client.contentDelivery) client.contentDelivery = { status:"ready", selectedIndex:null, attempts:0 };
    if (client.contentDelivery?.status === "reviewed" && client.contentDelivery.score === "strong") client.contentDelivery.approved = true;
  }
}

function pushNotification(client, text, target = null) {
  state.notifications.unshift({ clientId: client.id, channel: client.channel, text, target, day: state.day, minute: state.minute, seen: false });
  state.notifications = state.notifications.slice(0, 6);
  playSystemSound(target === "projects" && /aprovou|fechado/i.test(text) ? "success" : "notification");
}

function clearClientNotifications(clientId) {
  state.notifications = state.notifications.filter(note => note.clientId !== clientId);
}

function unreadNotificationCount() {
  return state.notifications.filter(note => !note.seen).length;
}

function taskList() {
  if (!state) return [];
  const tasks = [];
  for (const client of state.clients) {
    if (!client.visible) continue;
    if (state.currentEvent?.clientId === client.id) tasks.push({ client, priority:"urgent", title:"Resolver imprevisto", detail:"O cliente aguarda uma decisão", action:"select" });
    else if (client.status === "active" && !client.pending && client.waitingSince) {
      const elapsed = Math.max(0, nowStamp() - client.waitingSince);
      const proposalStage = client.node === client.nodes.length - 1;
      tasks.push({ client, priority:elapsed >= 1440 ? "urgent" : "today", title:proposalStage ? "Preparar proposta comercial" : "Responder ao cliente", detail:elapsed >= 1440 ? "Sem resposta há mais de um dia" : proposalStage ? "Definir âmbito, prazo, valor e revisões" : `Mensagem por responder · ${client.channel === "email" ? "Dmail" : "Dsap"}`, action:"select" });
    }
    if (client.status !== "won") continue;
    const missingMaterials = clientDocuments(client).filter(item => !item.ready);
    const materialsWaiting = missingMaterials.length && missingMaterials.every(item => item.requestStatus === "waiting");
    if (missingMaterials.length) tasks.push({ client, priority:materialsWaiting ? "waiting" : "today", title:materialsWaiting ? "Aguardar materiais" : "Pedir materiais em falta", detail:materialsWaiting ? "O cliente responde dentro de cerca de 1 hora" : missingMaterials.map(item => item.title).join(" · "), action:"project" });
    const delivery = client.contentDelivery;
    if (delivery?.status === "ready" && !missingMaterials.length) tasks.push({ client, priority:delivery.attempts ? "urgent" : "today", title:delivery.attempts ? "Preparar revisão" : "Preparar primeira entrega", detail:contentChallengeFor(client).mode.label, action:"project" });
    if (delivery?.status === "reviewed" && delivery.score !== "strong") tasks.push({ client, priority:"urgent", title:"Aplicar alterações pedidas", detail:"O cliente deixou feedback", action:"project" });
    if (delivery?.status === "waiting") tasks.push({ client, priority:"waiting", title:"Aguardar aprovação", detail:"Proposta enviada ao cliente", action:"project" });
  }
  const rank = { urgent:0, today:1, waiting:2 };
  return tasks.sort((a, b) => rank[a.priority] - rank[b.priority]);
}

function workloadSummary(extraUnits = 0) {
  const capacity = state?.config?.capacity || (state?.mode === "full" ? 10 : 8);
  const active = state ? state.clients.reduce((total, client) => {
    if (!client.visible || ["lost", "not-closed", "declined"].includes(client.status)) return total;
    if (client.status === "won") {
      if (client.contentDelivery?.status === "reviewed" && client.contentDelivery.score === "strong") return total;
      if (client.contentDelivery?.status === "waiting") return total + 1;
      return total + Math.max(2, client.workloadUnits || 3);
    }
    return total + (client.pending ? 1 : 2);
  }, 0) : 0;
  const used = Math.min(capacity + 4, active + extraUnits);
  const ratio = used / capacity;
  const tone = ratio > 1 ? "over" : ratio >= .75 ? "busy" : "good";
  const label = ratio > 1 ? "Sobrecarga" : ratio >= .75 ? "Quase no limite" : "Capacidade disponível";
  return { capacity, used, ratio, tone, label, remaining:Math.max(0, capacity - used) };
}

function nextActionGuide() {
  const tasks = taskList();
  const actionable = tasks.find(task => task.priority !== "waiting");
  if (actionable) return { ...actionable, eyebrow:actionable.priority === "urgent" ? "PRIORIDADE AGORA" : "PRÓXIMO PASSO" };
  const waiting = tasks.find(task => task.priority === "waiting");
  if (waiting) return { client:waiting.client, eyebrow:"À ESPERA DO CLIENTE", title:waiting.title, detail:`${waiting.client.company} · avance o tempo para receber novidades`, action:"advance", priority:"waiting" };
  const pendingClient = state.clients.find(client => client.visible && client.pending);
  if (pendingClient) return { client:pendingClient, eyebrow:"À ESPERA DO CLIENTE", title:"Resposta prevista", detail:`${pendingClient.company} · continue o dia enquanto aguarda`, action:"advance", priority:"waiting" };
  return { client:null, eyebrow:"TRABALHO EM DIA", title:"Pode avançar o tempo", detail:"Não existem ações pendentes neste momento.", action:"advance", priority:"clear" };
}

function toggleTasks() {
  tasksOpen = !tasksOpen;
  if (tasksOpen) { notificationsOpen = false; agendaOpen = false; }
  render();
}

function renderTaskCenter() {
  if (!tasksOpen) return "";
  const tasks = taskList();
  const actionable = tasks.filter(task => task.priority !== "waiting").length;
  return `<aside class="task-center" aria-label="Centro de tarefas"><header><div><strong>Hoje</strong><small>${actionable ? `${actionable} ${actionable === 1 ? "ação" : "ações"} para tratar` : "Trabalho organizado"}</small></div><button data-action="tasks" aria-label="Fechar tarefas">×</button></header><div class="task-list">${tasks.length ? tasks.map(task => `<button class="task-item ${task.priority}" data-action="${task.action}" data-id="${task.client.id}">${projectLogo(task.client, "task-logo")}<span><b>${esc(task.title)}</b><small>${esc(task.client.company)} · ${esc(task.detail)}</small></span><i>${task.priority === "waiting" ? "…" : "→"}</i></button>`).join("") : `<div class="task-empty"><span>✓</span><b>Tudo tratado</b><small>Novos contactos, revisões e entregas aparecem aqui.</small></div>`}</div></aside>`;
}

function agendaItems() {
  const items = taskList().filter(task => task.priority !== "waiting").map(task => ({
    time:formatClock(), sort:nowStamp(), title:task.title, detail:task.client.company, action:task.action, id:task.client.id, tone:task.priority
  }));
  for (const client of state.clients) {
    if (!client.visible || !client.pending) continue;
    items.push({ time:formatClock(client.pending.at % 1440), sort:client.pending.at, title:"Resposta prevista", detail:client.company, tone:"waiting" });
  }
  items.push({ time:"18:00", sort:stamp(state.day, END_MINUTE), title:"Fecho do dia", detail:"Rever tarefas antes de terminar", tone:"deadline" });
  return items.sort((a, b) => a.sort - b.sort).slice(0, 8);
}

function toggleAgenda() {
  agendaOpen = !agendaOpen;
  if (agendaOpen) { notificationsOpen = false; tasksOpen = false; }
  render();
}

function renderAgendaCenter() {
  if (!agendaOpen) return "";
  const items = agendaItems();
  return `<aside class="agenda-center" aria-label="Agenda do dia"><header><div><strong>Agenda · Dia ${state.day}</strong><small>${formatClock()} · visão do trabalho</small></div><button data-action="agenda" aria-label="Fechar agenda">×</button></header><div class="agenda-list">${items.map(item => `<${item.action ? "button" : "div"} class="agenda-item ${item.tone}" ${item.action ? `data-action="${item.action}" data-id="${item.id}"` : ""}><time>${item.time}</time><span><b>${esc(item.title)}</b><small>${esc(item.detail)}</small></span><i>${item.action ? "→" : ""}</i></${item.action ? "button" : "div"}>`).join("")}</div></aside>`;
}

function toggleNotifications() {
  notificationsOpen = !notificationsOpen;
  if (notificationsOpen) { tasksOpen = false; agendaOpen = false; }
  if (notificationsOpen) state.notifications.forEach(note => { note.seen = true; });
  save(); render();
}

function markFocusedConversationSeen() {
  if (state.activeApp === "projects") {
    const project = getClient(state.selectedByApp.projects);
    if (!project) return;
    project.unread = false;
    clearClientNotifications(project.id);
    return;
  }
  if (state.activeApp !== "email" && state.activeApp !== "whatsapp") return;
  const clientId = state.selectedByApp[state.activeApp];
  const client = getClient(clientId);
  if (!client) return;
  client.unread = false;
  clearClientNotifications(client.id);
}

function queueClientOutcome(client) {
  state.outcomes ??= [];
  state.outcomes.push({
    id: client.id,
    status: client.status,
    text: client.messages.filter(message => message.who === "client").at(-1)?.text || ""
  });
}

function maybeReferClient() {
  if(!state?.config?.baseClientCount || state.referralAwarded || state.finished || state.day>state.config.totalDays-2)return;
  const source=state.clients.find(x=>x.status==="won"&&x.contentDelivery?.status==="reviewed"&&x.contentDelivery.score==="strong"&&x.trust>=70);
  if(!source)return;
  const available=clientTemplates.filter(t=>!state.clients.some(c=>c.id===t.id||c.person===t.person||c.company===t.company));
  if(!available.length)return;
  const template=available[stableHash(source.id+":"+state.day)%available.length];
  const at=scheduleAfter(60);
  if(stampDay(at)>state.config.totalDays-1)return;
  const newClient=sessionClient(template,state.clients.length,stableHash(source.id)%12,at,state.difficulty);
  newClient.referredBy=source.company;
  newClient.intro=`Olá! Sou ${template.person}, de ${template.company}. ${source.person} recomendou-me o seu trabalho. Gostaria de falar consigo sobre um projeto.`;
  state.referralAwarded=true;
  state.config.clientCount++;
  state.clients.push(newClient);
  source.messages.push({who:"client",text:`Gostámos muito do resultado. Recomendei os seus serviços a ${template.person}, de ${template.company}. Deve entrar em contacto consigo em breve!`,day:state.day,minute:state.minute,referral:true});
  source.unread=true;
  pushNotification(source,"Nova oportunidade por recomendação");
}
function commercialSummary() {
  const visible=state.clients.filter(c=>c.visible);
  const amount=c=>{
    if(Number.isFinite(c.proposalAmount))return Math.max(0,c.proposalAmount);
    const previous=c.messages.filter(m=>m.commercialProposal).at(-1)?.text||"";
    const quoted=previous.match(/·\s*([\d .]+)\s*€\s*·/);
    return quoted?Number(quoted[1].replace(/[^0-9]/g,""))||0:0;
  };
  const closed=visible.filter(c=>c.status==="won");
  const lost=visible.filter(c=>["lost","not-closed","declined"].includes(c.status));
  return {closed:closed.reduce((sum,c)=>sum+amount(c),0),lost:lost.reduce((sum,c)=>sum+amount(c),0),conversion:visible.length?Math.round(100*closed.length/visible.length):0,referrals:state.clients.filter(c=>c.referredBy&&c.visible).length};
}
function formatEuro(value){return new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(value);}
function deliverTimeline() {
  const before = new Map(state.clients.map(client => [client.id, client.status]));
  validateNarrativeState();
  const current = nowStamp();
  for (const client of state.clients) {
    if (client.status === "not-arrived" && current >= client.arrivalAt) {
      client.status = "active";
      client.visible = true;
      client.unread = true;
      client.waitingSince = client.arrivalAt;
      client.messages.push({ who: "client", text: `${client.intro}\n\n${client.nodes[0].text}`, day: stampDay(client.arrivalAt), minute: client.arrivalAt % 1440 });
      pushNotification(client, `Novo contacto de ${client.company}`);
    }

    for (const [materialKey, request] of Object.entries(client.materialRequests || {})) {
      if (request.status !== "waiting" || current < request.at) continue;
      request.status = "received";
      const replies = {
        photos:"Já enviei as fotografias para utilizar no projeto. Diga-me se precisar de mais algum formato.",
        access:"O acesso às contas já foi partilhado. Confirme, por favor, se consegue entrar."
      };
      client.messages.push({ who:"client", text:replies[materialKey] || "Já enviei o material que pediu.", day:stampDay(request.at), minute:request.at % 1440, materialUpdate:true });
      client.unread = true;
      pushNotification(client, `${client.person} enviou ${materialKey === "photos" ? "as fotografias" : "o acesso"}`, "projects");
    }

    if (client.pending && current >= client.pending.at) {
      const pending = client.pending;
      const firstReplyIndex = client.messages.length;
      client.pending = null;
      if (state.lastDecisionSignal?.clientId === client.id) state.lastDecisionSignal = null;
      if (pending.contentOnly) {
        client.messages.push({ who: "client", text: pending.reply, day: stampDay(pending.at), minute: pending.at % 1440, contentFeedback: true });
        client.contentDelivery = { status:"reviewed", selectedIndex:pending.selectedIndex, score:pending.contentScore, attempts:pending.attempts || 1, contentDraft:pending.contentDraft || null };
        client.unread = true;
        const needsRevision = pending.contentScore !== "strong";
        pushNotification(client, needsRevision ? `${client.person} pediu alterações · rever conteúdo` : `${client.person} aprovou o conteúdo`, "projects");
      } else if (pending.outcome) {
        const cancelledProject = pending.cancelledProject;
        client.status = pending.outcome;
        if (pending.lossReason) client.lossReason = pending.lossReason;
        if (pending.outcome === "won") {
          client.closedAt = pending.at;
          if (!Number.isFinite(client.workloadUnits) || client.workloadUnits < 1) client.workloadUnits = 3;
          client.contentDelivery = client.contentDelivery || { status:"ready", selectedIndex:null, attempts:0 };
          if (!state.contentPilotClientId) state.contentPilotClientId = client.id;
        }
        client.messages.push({ who: "client", text: pending.reply, day: stampDay(pending.at), minute: pending.at % 1440 });
        pushNotification(client, pending.outcome === "won" ? "Projeto fechado · prepare a primeira entrega" : cancelledProject ? "O cliente cancelou o projeto" : "Negociação terminada", pending.outcome === "won" ? "projects" : null);
      } else if (client.trust <= 5 || client.patience <= 5) {
        client.status = "lost";
        client.lossReason = "confidence";
        client.messages.push({ who: "client", text: "Acho que não estamos a conseguir entender-nos. Vou procurar outra pessoa.", day: stampDay(pending.at), minute: pending.at % 1440 });
        pushNotification(client, "O cliente terminou a conversa");
      } else if (pending.eventOnly) {
        client.messages.push({ who: "client", text: pending.reply, day: stampDay(pending.at), minute: pending.at % 1440 });
        client.waitingSince = client.status === "active" ? (pending.resumeWaitingSince || pending.at) : null;
        client.unread = true;
        pushNotification(client, `${client.person} respondeu ao imprevisto`);
      } else if (pending.detourOnly) {
        client.messages.push({ who: "client", text: pending.reply, day: stampDay(pending.at), minute: pending.at % 1440, ...(pending.proposal ? {proposalRevision:true} : {}) });
        client.waitingSince = pending.at;
        client.unread = true;
        pushNotification(client, `${client.person} pediu mais clareza`);
      } else if (client.node >= client.nodes.length) {
        client.status = "not-closed";
        client.messages.push({ who: "client", text: pending.reply, day: stampDay(pending.at), minute: pending.at % 1440 });
        pushNotification(client, "O projeto não avançou");
      } else {
        const nextQuestion = client.nodes[client.node].text;
        const replyAt = pending.at - 10;
        const followUpAt = pending.at;
        client.messages.push({ who: "client", text: pending.reply, day: stampDay(replyAt), minute: replyAt % 1440 });
        client.messages.push({ who: "client", text: nextQuestion, day: stampDay(followUpAt), minute: followUpAt % 1440 });
        client.waitingSince = followUpAt;
        client.unread = true;
        pushNotification(client, `${client.person} respondeu`);
      }
      const decision = state.decisionHistory?.[pending.reviewIndex];
      const reply = client.messages[firstReplyIndex];
      if (decision?.clientId === client.id && reply?.who === "client") decision.clientReply = reply.text;
    }

    if (client.status === "active" && client.waitingSince && current - client.waitingSince >= TWO_DAYS) {
      client.status = "lost";
      client.lossReason = "timeout";
      client.unread = true;
      if (state.currentEvent?.clientId === client.id) state.currentEvent = null;
      client.messages.push({ who: "client", text: "Olá. Como já passaram dois dias e não tive resposta, entretanto avancei com outra pessoa. Obrigado na mesma.", day: state.day, minute: state.minute });
      pushNotification(client, "Cliente desistiu da negociação");
    }
  }
  validateNarrativeState();
  maybeReferClient();
  for (const client of state.clients) {
    if (client.status !== before.get(client.id) && ["won", "not-closed", "lost"].includes(client.status)) {
      queueClientOutcome(client);
    }
  }
}

function addMinutes(minutes) {
  let changedDay = false;
  state.minute += minutes;
  if (state.minute > END_MINUTE) {
    if (state.day >= state.config.totalDays) { state.minute = END_MINUTE; deliverTimeline(); return finishGame(); }
    state.day++;
    state.minute = START_MINUTE + (state.minute - END_MINUTE);
    changedDay = true;
  }
  deliverTimeline();
  if (changedDay) maybeTriggerEvent();
}

function scheduleAfter(minutes) {
  let day = state.day;
  let minute = state.minute + minutes;
  while (minute > END_MINUTE) {
    day++;
    minute = START_MINUTE + (minute - END_MINUTE);
  }
  return stamp(day, minute);
}

function advanceTime() {
  addMinutes(30);
  maybeTriggerEvent();
  markFocusedConversationSeen();
  save(); render();
}

function recordEndOfDayFeedback(completedDay) {
  const recorded = new Set(state.dailyFeedback.filter(item => item.day === completedDay && item.type === "unanswered").map(item => item.clientId));
  for (const client of state.clients) {
    if (client.status !== "active" || !client.waitingSince || client.pending || recorded.has(client.id)) continue;
    const isEvent = state.currentEvent?.clientId === client.id;
    state.dailyFeedback.push({
      day: completedDay,
      clientId: client.id,
      type: "unanswered",
      context: isEvent ? "Imprevisto por responder" : `Resposta pendente · ${client.channel === "email" ? "Dmail" : "Dsap"}`,
      chosen: isEvent ? "Terminou o dia sem responder ao imprevisto do cliente." : "Terminou o dia com uma mensagem do cliente por responder.",
      recommended: isEvent ? "Resolva ou enquadre o imprevisto antes de fechar o dia, mesmo que ainda não tenha a solução final." : "Responda antes de fechar o dia ou indique quando vai dar seguimento.",
      lesson: "Gerir expectativas e tempos de resposta também faz parte da relação profissional."
    });
  }
  const contentRecorded = new Set(state.dailyFeedback.filter(item => item.day === completedDay && item.type === "content-pending").map(item => item.clientId));
  for (const client of state.clients) {
    const delivery = client.contentDelivery;
    const needsAction = client.status === "won" && (delivery?.status === "ready" || (delivery?.status === "reviewed" && delivery.score !== "strong"));
    if (!needsAction || contentRecorded.has(client.id)) continue;
    const isRevision = (delivery.attempts || 0) > 0;
    const missingMaterials = clientDocuments(client).filter(item => !item.ready);
    const materialsNotRequested = missingMaterials.filter(item => item.requestStatus !== "waiting");
    state.dailyFeedback.push({
      day: completedDay,
      clientId: client.id,
      type: "content-pending",
      context: `${materialsNotRequested.length ? "Materiais por pedir" : isRevision ? "Revisão" : "Primeira entrega"} pendente · ${client.company}`,
      chosen: materialsNotRequested.length ? `Terminou o dia sem pedir ${materialsNotRequested.map(item => item.title.toLowerCase()).join(" e ")}.` : isRevision ? "Terminou o dia sem responder às alterações pedidas pelo cliente." : "Terminou o dia sem preparar a primeira entrega do projeto aceite.",
      recommended: materialsNotRequested.length ? "Peça os materiais assim que o projeto for confirmado e explique para que são necessários." : isRevision ? "Reveja o feedback, corrija a proposta e indique ao cliente quando será reenviada." : "Depois de fechar o acordo, planeie a primeira entrega e confirme o próximo momento de aprovação.",
      lesson: materialsNotRequested.length ? "Uma entrega começa pela recolha atempada dos materiais necessários." : "Fechar o negócio inicia o trabalho: entregas e pedidos de alteração também precisam de acompanhamento."
    });
  }
}

function endDay() {
  const completedDay = state.day;
  recordEndOfDayFeedback(completedDay);
  const activityCount = state.clients.reduce((total, client) => total + client.messages.filter(message => message.who === "player" && message.day === completedDay).length, 0);
  if (state.day >= state.config.totalDays) {
    state.dayReview = { day: completedDay, items: state.dailyFeedback.filter(item => item.day === completedDay), activityCount, finishAfter: true };
    save(); render();
    return;
  }
  state.day++;
  state.minute = START_MINUTE;
  deliverTimeline();
  maybeTriggerEvent();
  state.dayReview = { day: completedDay, items: state.dailyFeedback.filter(item => item.day === completedDay), activityCount, finishAfter: false };
  save(); render();
}

function closeDayReview() {
  if (!state.dayReview) return;
  const finishAfter = state.dayReview.finishAfter;
  state.dayReview = null;
  if (finishAfter) return finishGame();
  save(); render();
}

function openApp(app) {
  const windowState = state.windows[app];
  if (!windowState) return;
  windowState.open = true;
  windowState.minimized = false;
  windowState.z = state.nextWindowZ++;
  state.activeApp = app;
  if (app === "email" || app === "whatsapp") {
    const candidates = visibleClients(app);
    const remembered = candidates.find(client => client.id === state.selectedByApp[app]);
    const target = candidates.find(client => client.unread) || remembered || candidates[0];
    state.selected = target?.id || null;
    state.selectedByApp[app] = target?.id || null;
    if (target) {
      target.unread = false;
      clearClientNotifications(target.id);
    }
  }
  if (app === "projects") {
    const projects = state.clients.filter(client => client.status === "won");
    const remembered = projects.find(client => client.id === state.selectedByApp.projects);
    const deliveryTask = projects.find(client => client.contentDelivery?.status === "reviewed" && client.contentDelivery?.score !== "strong")
      || projects.find(client => client.contentDelivery?.status === "ready");
    state.selected = deliveryTask?.id || remembered?.id || projects[0]?.id || null;
    state.selectedByApp.projects = state.selected;
  }
  save(); render();
}

function selectClient(id) {
  const client = getClient(id);
  if (!client) return;
  state.selected = id;
  state.activeApp = client.channel;
  state.selectedByApp[client.channel] = id;
  state.windows[client.channel].open = true;
  state.windows[client.channel].minimized = false;
  state.windows[client.channel].z = state.nextWindowZ++;
  client.unread = false;
  clearClientNotifications(client.id);
  tasksOpen = false;
  agendaOpen = false;
  save(); render();
}

function openProject(id) {
  const client = getClient(id);
  if (!client || client.status !== "won") return;
  state.selected = id;
  state.activeApp = "projects";
  state.selectedByApp.projects = id;
  state.windows.projects.open = true;
  state.windows.projects.minimized = false;
  state.windows.projects.z = state.nextWindowZ++;
  projectScrollTop = 0;
  client.unread = false;
  clearClientNotifications(client.id);
  tasksOpen = false;
  agendaOpen = false;
  save(); render();
}

function declineClient(clientId = state.selected) {
  const client = getClient(clientId);
  if (!client || client.status !== "active" || client.pending) return;
  client.messages.push({ who: "player", text: "Obrigado pelo contacto. Neste momento não consigo aceitar este projeto.", day: state.day, minute: state.minute });
  client.messages.push({ who: "client", text: "Obrigado pela resposta e pela sinceridade. Fico com o seu contacto para outra oportunidade.", day: state.day, minute: Math.min(state.minute + 5, END_MINUTE) });
  client.status = "declined";
  queueClientOutcome(client);
  client.waitingSince = null;
  client.unread = false;
  state.decisions++;
  pushNotification(client, "Oportunidade recusada por si");
  save(); render();
}

function closeWindow(appName = state.activeApp, minimize = false) {
  const windowState = state.windows[appName];
  if (!windowState) return;
  windowState.minimized = minimize;
  windowState.open = minimize;
  windowState.maximized = false;
  const visible = Object.entries(state.windows).filter(([, item]) => item.open && !item.minimized).sort((a, b) => b[1].z - a[1].z);
  state.activeApp = visible[0]?.[0] || "desktop";
  if (state.activeApp !== "desktop") state.selected = state.selectedByApp[state.activeApp];
  save(); render();
}

function toggleWindowSize(appName = state.activeApp) {
  const windowState = state.windows[appName];
  if (!windowState) return;
  const willMaximize = !windowState.maximized;
  if (willMaximize) Object.entries(state.windows).forEach(([name, item]) => { if (name !== appName) item.maximized = false; });
  windowState.maximized = willMaximize;
  windowState.z = state.nextWindowZ++;
  state.activeApp = appName;
  save(); render();
}

function applyChoice(client, choice, isEvent = false) {
  const profile = personalityProfile(client);
  const difficulty = difficultyProfiles[state.difficulty] || difficultyProfiles.professional;
  const affinity = Number(choice.skills?.[profile.skill] || 0);
  const personalityEffect = affinity > 0 ? 2 : affinity < 0 ? -2 : 0;
  const trustDelta = choice.trust < 0 ? choice.trust * difficulty.negativeFactor : choice.trust;
  const patienceDelta = choice.patience < 0 ? choice.patience * difficulty.negativeFactor : choice.patience;
  client.trust = clamp(client.trust + trustDelta + personalityEffect);
  client.patience = clamp(client.patience + patienceDelta + (personalityEffect > 0 ? 1 : personalityEffect));
  for (const [skill, points] of Object.entries(choice.skills || {})) state.skills[skill] += points;
  state.decisions++;
  if (isEvent) state.eventsResolved++;
  const score = choiceScore(choice) + personalityEffect;
  state.lastDecisionSignal = {
    clientId: client.id,
    tone: score >= 9 ? "positive" : score < 1 ? "warning" : "neutral",
    title: choice.tradeoff ? "Condições discutidas" : score >= 9 ? "A conversa ganhou clareza" : score < 1 ? "O cliente ficou com reservas" : "A decisão teve um efeito misto",
    detail: choice.tradeoff ? "A proposta terá de refletir a abordagem escolhida." : score >= 9 ? `${client.person} sentiu que existe um próximo passo claro.` : score < 1 ? `${client.person} precisa de mais segurança antes de avançar.` : "A resposta ajudou, mas ainda ficaram pontos por confirmar."
  };
}

function personalityProfile(client) {
  return personalityGuides[client?.personality] || { label:"Pragmático", cue:"Valoriza informação concreta e próximos passos claros.", skill:"communication" };
}

function choiceScore(choice) {
  return choice.trust + choice.patience + Object.values(choice.skills || {}).reduce((total, value) => total + value * 4, 0) + (choice.outcome === "won" ? 12 : choice.outcome === "lost" ? -12 : 0) + (choice.preferred ? .01 : 0);
}

function recordDecisionFeedback(client, choices, selectedIndex, context) {
  const bestIndex = choices.reduce((best, choice, index) => choiceScore(choice) > choiceScore(choices[best]) ? index : best, 0);
  const bestChoice = choices[bestIndex];
  const tradeoff = choices[selectedIndex].tradeoff;
  const aligned = tradeoff ? tradeoff.fit > 0 : selectedIndex === bestIndex;
  const skill = Object.entries(bestChoice.skills || {}).sort((a, b) => b[1] - a[1]).find(([, value]) => value > 0)?.[0] || "communication";
  state.decisionHistory = state.decisionHistory || [];
  state.decisionHistory.push({ day:state.day, clientId:client.id, context, selectedIndex, bestIndex, isBest:aligned, skill, sentText:choiceMessage(choices[selectedIndex]).text, suggestedText:choiceMessage(bestChoice).text });
  if (aligned) return;
  state.dailyFeedback.push({
    day: state.day,
    clientId: client.id,
    context,
    chosen: choices[selectedIndex].label,
    recommended: bestChoice.label,
    lesson: tradeoff ? `O cliente deu prioridade a ${tradeoff.priority}. Compare o que ganha e o que cede antes de escolher uma abordagem.` : feedbackLessons[skill]
  });
}

function rotateProposalOptions(items, position) {
  const correctIndex = items.findIndex(item => item.correct);
  if (correctIndex < 0) return items;
  const shift = (correctIndex - position + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function negotiatedProposalOptions(client, plan, hash) {
  const pressure=workloadSummary(plan.units);
  const scope=[
    {text:plan.scope,detail:"Condições discutidas com o cliente",units:plan.units,correct:true},
    {text:"Uma peça avulsa, sem validação",detail:"Entrega única",units:1,correct:false},
    {text:"Produção e acompanhamento mensal",detail:"Inclui apoio após a entrega",units:4,correct:false}
  ];
  const deadline=[2,4,7].map(days=>({
    text:`${days} dias úteis`,
    detail:pressure.ratio>1&&days===7?"Prazo alternativo para acomodar a carga de trabalho":"Prazo da primeira entrega",
    days,correct:days===plan.days||(pressure.ratio>1&&days===7)
  }));
  const price=[Math.round(plan.price*.8),plan.price,Math.round(plan.price*1.25)]
    .map(amount=>({text:`${amount} €`,detail:"Valor para o âmbito apresentado",amount,correct:amount===plan.price}));
  const revisions=[0,1,2].map(count=>({
    text:count===0?"Sem revisões":count===1?"1 ronda":"2 rondas",
    detail:"Alterações incluídas na entrega",count,correct:count===plan.revisions
  }));
  return {
    scope:rotateProposalOptions(scope,hash%3),
    deadline:rotateProposalOptions(deadline,(hash+1)%3),
    price:rotateProposalOptions(price,(hash+2)%3),
    revisions:rotateProposalOptions(revisions,hash%3),
    pressure
  };
}

function proposalOptionsFor(client) {
  const challenge = contentChallengeFor(client);
  const hash = stableHash(`${client.id}:proposal`);
  if(client.negotiatedPlan)return negotiatedProposalOptions(client,client.negotiatedPlan,hash);
  const pressure = workloadSummary(3);
  const recommendedDays = pressure.ratio >= .75 ? 7 : 4;
  const knownBudget = Number(String(client.budget || "").replace(/[^0-9]/g, ""));
  const basePrice = knownBudget || 650 + (hash % 6) * 100;
  const scope = rotateProposalOptions([
    { text:`${challenge.mode.label} com planeamento, produção e entrega final`, detail:`Objetivo: ${challenge.brief.goal}`, units:3, correct:true },
    { text:`Uma peça isolada de ${challenge.mode.label.toLowerCase()}`, detail:"Sem acompanhamento nem análise", units:1, correct:false },
    { text:"Acompanhamento total sem limite de pedidos", detail:"Âmbito aberto e difícil de controlar", units:5, correct:false }
  ], hash % 3);
  const deadline = rotateProposalOptions([
    { text:"2 dias úteis", detail:"Arranque imediato", days:2, correct:recommendedDays === 2 },
    { text:"4 dias úteis", detail:"Planeamento e primeira entrega", days:4, correct:recommendedDays === 4 },
    { text:"7 dias úteis", detail:pressure.ratio >= .75 ? "Protege a carga de trabalho atual" : "Calendário mais folgado", days:7, correct:recommendedDays === 7 }
  ], (hash + 1) % 3);
  const price = rotateProposalOptions([
    { text:`${Math.round(basePrice * .55 / 50) * 50} €`, detail:"Valor reduzido para fechar depressa", amount:Math.round(basePrice * .55 / 50) * 50, correct:false },
    { text:`${basePrice} €`, detail:"Valor proporcional ao âmbito definido", amount:basePrice, correct:true },
    { text:`${Math.round(basePrice * 1.7 / 50) * 50} €`, detail:"Margem elevada sem contrapartida adicional", amount:Math.round(basePrice * 1.7 / 50) * 50, correct:false }
  ], (hash + 2) % 3);
  const revisions = rotateProposalOptions([
    { text:"Sem revisões", detail:"A entrega fica fechada à primeira", count:0, correct:false },
    { text:"2 rondas", detail:"Alterações agrupadas e confirmadas", count:2, correct:true },
    { text:"Revisões ilimitadas", detail:"Sem limite de tempo ou pedidos", count:99, correct:false }
  ], (hash + 3) % 3);
  return { scope, deadline, price, revisions, pressure };
}

function commercialProposalDraft(client) {
  if (!client.commercialProposal) client.commercialProposal = { scope:null, deadline:null, price:null, revisions:null, attempts:0 };
  return client.commercialProposal;
}

function selectedCommercialProposal(client) {
  const options = proposalOptionsFor(client);
  const draft = commercialProposalDraft(client);
  const selected = {};
  for (const group of ["scope", "deadline", "price", "revisions"]) selected[group] = Number.isInteger(draft[group]) ? options[group][draft[group]] : null;
  const complete = Object.values(selected).every(Boolean);
  const score = Object.values(selected).filter(item => item?.correct).length;
  return { options, draft, selected, complete, score };
}

function selectProposalPart(group, index, clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "active" || client.pending || client.node !== client.nodes.length - 1 || !["scope", "deadline", "price", "revisions"].includes(group)) return;
  const options = proposalOptionsFor(client)[group];
  if (!options?.[index]) return;
  commercialProposalDraft(client)[group] = index;
  save(); render();
}

function proposalRevisionIssues(selected, overloadedPromise) {
  const issues = [];
  if (!selected.scope.correct) issues.push("detalhar as entregas e os limites do serviço");
  if (overloadedPromise) issues.push("propor uma data que consiga cumprir com os trabalhos já em curso");
  else if (!selected.deadline.correct) issues.push("explicar como o prazo de " + selected.deadline.text + " se encaixa no calendário");
  if (!selected.price.correct) issues.push("explicar o que está incluído nos " + selected.price.text);
  if (!selected.revisions.correct) issues.push("indicar quantas rondas de alterações estão incluídas");
  return issues;
}

function sendCommercialProposal(clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "active" || client.pending || client.node !== client.nodes.length - 1 || !client.waitingSince) return;
  const proposal = selectedCommercialProposal(client);
  if (!proposal.complete) return;
  const { selected, draft, score } = proposal;
  const projected = workloadSummary(selected.scope.units);
  const overloadedPromise = projected.ratio > 1 && selected.deadline.days < 7;
  const relationshipHealthy = client.trust >= 35 && client.patience >= 25;
  const requiredScore=client.negotiatedPlan?4:3;
  const balanced = score >= requiredScore && selected.scope.correct && selected.price.correct && !overloadedPromise && relationshipHealthy;
  const memoryConflict = balanced && (draft.attempts || 0) === 0 ? proposalMemoryConflict(client,selected) : null;
  if(memoryConflict)recordClientMemoryCheck(client,memoryConflict,"Proposta comercial");
  const canAdvance = balanced && !memoryConflict;
  const canRevise = Boolean(memoryConflict) || (!canAdvance && score >= 2 && (draft.attempts || 0) < 2 && client.trust > 10 && client.patience > 10);
  const summary = `${selected.scope.text} · ${selected.deadline.text} · ${selected.price.text} · ${selected.revisions.text}`;
  client.messages.push({ who:"player", text:`${draft.attempts&&client.memoryChecks?.some(x=>x.context==="Proposta comercial")?"Após rever as condições, confirmo a proposta comercial: ":"Proposta comercial: "}${summary}`, day:state.day, minute:state.minute, commercialProposal:true });
  client.agreements = client.agreements || [];
  client.agreements.push({ day:state.day, minute:state.minute, step:client.node + 1, context:"Proposta comercial", text:summary, aligned:canAdvance });
  draft.attempts = (draft.attempts || 0) + 1;
  client.workloadUnits = selected.scope.units;
  client.proposalAmount = selected.price.amount;
  client.waitingSince = null;
  client.unread = false;
  state.decisions++;
  state.decisionHistory = state.decisionHistory || [];
  state.decisionHistory.push({ day:state.day, clientId:client.id, context:"Proposta comercial", isBest:canAdvance, skill:"scope", proposalScore:score, sentText:summary });
  if (!canAdvance) state.dailyFeedback.push({
    day:state.day, clientId:client.id, context:"Proposta comercial", chosen:summary,
    recommended:memoryConflict ? "Clarificar as condições prometidas anteriormente e confirmar o novo âmbito." : overloadedPromise ? "Ajustar o prazo à carga de trabalho antes de prometer a entrega." : "Equilibrar âmbito, valor, prazo e revisões antes de enviar.",
    lesson:"Uma proposta profissional protege o resultado e a capacidade de cumprir."
  });
  state.skills.scope += canAdvance ? 2 : -1;
  state.skills.planning += selected.deadline.correct ? 2 : -1;
  state.skills.negotiation += selected.price.correct ? 2 : -1;
  state.lastDecisionSignal = {
    clientId:client.id,
    tone:canAdvance ? "positive" : "warning",
    title:canAdvance ? "A proposta protege o projeto" : canRevise ? "O cliente quer rever a proposta" : "A proposta perdeu equilíbrio",
    detail:canAdvance ? "Âmbito, valor, prazo e revisões ficaram claros." : overloadedPromise ? "O prazo não é realista para a carga de trabalho atual." : "Ainda existem condições pouco claras ou desajustadas."
  };
  const issues = proposalRevisionIssues(selected, overloadedPromise);
  const review = issues.slice(0, 2).join(" e ");
  const revisions = selected.revisions.count === 0 ? "sem revisões"
    : selected.revisions.count === 99 ? "com revisões ilimitadas"
    : `com ${selected.revisions.count} rondas de revisão`;
  const adjustedDeadline=client.negotiatedPlan&&selected.deadline.days!==client.negotiatedPlan.days;
  const confirmation = `${adjustedDeadline?"Revimos a nova data e conseguimos ajustar o nosso calendário. ":""}Podemos avançar com o que está na proposta por ${selected.price.text}, com um prazo de ${selected.deadline.text} e ${revisions}. Pode confirmar o próximo passo?`;
  const revision = memoryConflict ? experienceProposalReply(memoryConflict)
    : !relationshipHealthy ? "Antes de avançarmos, preciso de recuperar a confiança no que combinámos. Pode resumir o que vai entregar e quando?"
    : review ? `Antes de aprovar, pode ${review}?`
    : "Pode confirmar por escrito o que está incluído e quando começamos?";
  const refusal = review ? `Vamos deixar a proposta por aqui. Para avançarmos, precisávamos de ${review}.`
    : "Vamos deixar a proposta por aqui. Ainda ficaram por esclarecer pontos importantes para conseguirmos avançar.";
  client.pending = canAdvance
    ? { at:scheduleAfter(90), reply:confirmation, outcome:"won", proposal:true }
    : canRevise
      ? { at:scheduleAfter(60), reply:revision, detourOnly:true, proposal:true }
      : { at:scheduleAfter(60), reply:refusal, outcome:"not-closed", proposal:true };
  client.pending.reviewIndex = state.decisionHistory.length - 1;
  addMinutes(60);
  save(); render();
}

function renderCommercialProposal(client) {
  const proposal = selectedCommercialProposal(client);
  const labels = { scope:"Âmbito", deadline:"Prazo", price:"Valor", revisions:"Revisões" };
  const descriptions = { scope:"O que vai entregar?", deadline:"Quando consegue cumprir?", price:"Quanto vale este trabalho?", revisions:"Quantas alterações estão incluídas?" };
  const selected = proposal.selected;
  const projected = selected.scope ? workloadSummary(selected.scope.units) : proposal.options.pressure;
  return `<section class="commercial-proposal"><header><div><small>PROPOSTA COMERCIAL</small><h3>Defina as condições antes de fechar</h3><p>O cliente precisa de saber exatamente o que recebe, quando, por quanto e com quantas alterações.</p></div><span class="proposal-pressure ${projected.tone}"><b>${projected.used}/${projected.capacity}</b><small>carga prevista</small></span></header><div class="proposal-groups">${Object.entries(labels).map(([group,label]) => `<section class="proposal-group"><div><b>${label}</b><small>${descriptions[group]}</small></div><div>${proposal.options[group].map((option,index) => `<button class="${proposal.draft[group] === index ? "selected" : ""}" data-action="proposal-part" data-id="${client.id}" data-group="${group}" data-index="${index}"><span>${esc(option.text)}</span><small>${esc(option.detail)}</small><i>${proposal.draft[group] === index ? "✓" : ""}</i></button>`).join("")}</div></section>`).join("")}</div><footer><div><small>RESUMO</small><b>${proposal.complete ? `${esc(selected.scope.text)} · ${esc(selected.deadline.text)} · ${esc(selected.price.text)} · ${esc(selected.revisions.text)}` : "Escolha uma opção em cada bloco."}</b></div><button class="btn proposal-send" data-action="proposal-send" data-id="${client.id}" ${proposal.complete ? "" : "disabled"}>Enviar proposta <span>→</span></button></footer></section>`;
}

function choose(index, clientId = state.selected) {
  const client = getClient(clientId);
  if (!client || client.status !== "active" || client.pending || !client.waitingSince) return;
  if (state.currentEvent?.clientId === client.id) return;
  const node = client.nodes[client.node];
  const choice = node?.choices[index];
  if (!choice) return;
  if(choice.tradeoff)client.negotiatedPlan=choice.tradeoff;
  recordDecisionFeedback(client, node.choices, index, choice.tradeoff?"Condições da negociação":client.subject);
  const outbound = choiceMessage(choice);
  client.messages.push({ who: outbound.who, text: outbound.text, day: state.day, minute: state.minute, decisionLabel:choice.label });
  client.agreements = client.agreements || [];
  client.agreements.push({ day:state.day, minute:state.minute, step:client.node + 1, context:client.subject, text:choice.label, aligned:choice.tradeoff ? choice.tradeoff.fit>0 : choiceScore(choice) === Math.max(...node.choices.map(choiceScore)) });
  applyChoice(client, choice);
  client.waitingSince = null;
  client.unread = false;
  client.detourNodes = client.detourNodes || [];
  const needsClarification = !choice.tradeoff && client.node < client.nodes.length - 1 && choiceScore(choice) < 1 && !choice.outcome && !client.detourNodes.includes(client.node);
  if (needsClarification) client.detourNodes.push(client.node);
  else client.node++;
  const clarification = {
    apressado:"Consegue resumir isso numa decisão concreta e numa data?",
    indeciso:"Pode mostrar-me duas alternativas e explicar a diferença entre elas?",
    exigente:"Antes de avançar, preciso que confirme exatamente o que fica incluído.",
    colaborativo:"Ajude-me a perceber o que precisa de nós para conseguir avançar.",
    direto:"O que propõe, concretamente, como próximo passo?"
  }[client.personality] || "Pode tornar a proposta um pouco mais concreta?";
  client.pending = { at: scheduleAfter(60 + Math.floor(Math.random() * 3) * 30), reply: needsClarification ? `${choice.reply}\n\n${clarification}` : choice.reply, outcome: choice.outcome, detourOnly:needsClarification, reviewIndex:state.decisionHistory.length-1 };
  addMinutes(30);
  save(); render();
}

function selectContent(index, clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "won" || client.contentDelivery?.status !== "ready") return;
  const challenge = contentChallengeFor(client);
  if (!challenge.options[index]) return;
  const components = contentComponentsFor(client);
  const visual = components.visual.findIndex(item => item.sourceIndex === index);
  const copy = components.copy.findIndex(item => item.sourceIndex === index);
  client.contentDelivery.selectedIndex = index;
  client.contentDelivery.contentDraft = { ...contentDraftFor(client), visual, copy, activeGroup:"cta" };
  state.contentPreview = null;
  save(); render();
}

function rotateContentParts(items, position) {
  const correctIndex = items.findIndex(item => item.correct);
  if (correctIndex < 0) return items;
  const shift = (correctIndex - position + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function contentComponentsFor(client) {
  const challenge = contentChallengeFor(client);
  const hash = stableHash(`${client.id}:composer`);
  const fromOptions = key => challenge.options.map((option, index) => ({
    text:option[key], title:option.title, correct:option.kind === "strong", sourceIndex:index,
    style:option.style, imageSlot:option.imageSlot
  }));
  const visuals = fromOptions("visual");
  const copies = fromOptions("caption");
  const ctas = rotateContentParts([
    { text:challenge.brief.action, correct:true },
    { text:"Saber mais", correct:false },
    { text:client.channel === "whatsapp" ? "Enviar mensagem" : "Visitar o site", correct:false }
  ], (hash + 1) % 3);
  const audiences = rotateContentParts([
    { text:challenge.brief.audience, correct:true },
    { text:"Público amplo dos 18 aos 65 anos", correct:false },
    { text:"Seguidores atuais e pessoas semelhantes", correct:false }
  ], (hash + 2) % 3);
  const formatPool = ["Publicação estática", "Carrossel", "Vídeo curto", "Sequência de stories", "E-mail", "Anúncio Meta", "Página de campanha"];
  const requestedFormat = challenge.mode.label;
  const alternatives = formatPool.filter(item => item !== requestedFormat).sort((a, b) => stableHash(`${client.id}:${a}`) - stableHash(`${client.id}:${b}`)).slice(0, 2);
  const formats = rotateContentParts([
    { text:requestedFormat, correct:true },
    { text:alternatives[0], correct:false },
    { text:alternatives[1], correct:false }
  ], (hash + 3) % 3);
  const budgets = rotateContentParts([
    { text:"60 € · 6 €/dia · público amplo", correct:false },
    { text:"120 € · 12 €/dia · dois públicos em teste", correct:true },
    { text:"240 € · 40 €/dia · alcance concentrado", correct:false }
  ], (hash + 4) % 3);
  return { visual:visuals, copy:copies, cta:ctas, audience:audiences, format:formats, ...(challenge.mode.key === "meta" ? { budget:budgets } : {}) };
}

function contentDraftFor(client) {
  return client.contentDelivery?.contentDraft || { visual:null, copy:null, cta:null, audience:null, format:null, budget:null, activeGroup:"visual" };
}

function contentGroupsFor(client) {
  return ["visual","copy","cta","audience","format", ...(contentChallengeFor(client).mode.key === "meta" ? ["budget"] : [])];
}

function setContentGroup(group, clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "won" || client.contentDelivery?.status !== "ready" || !contentGroupsFor(client).includes(group)) return;
  client.contentDelivery.contentDraft = { ...contentDraftFor(client), activeGroup:group };
  save(); render();
}

function selectContentPart(group, index, clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "won" || client.contentDelivery?.status !== "ready") return;
  const components = contentComponentsFor(client);
  if (!components[group]?.[index]) return;
  const draft = { ...contentDraftFor(client), [group]:index };
  const groups = contentGroupsFor(client);
  draft.activeGroup = groups.find(key => draft[key] == null) || group;
  client.contentDelivery.contentDraft = draft;
  state.contentPreview = null;
  save(); render();
}

function assembledContent(client) {
  const challenge = contentChallengeFor(client);
  const components = contentComponentsFor(client);
  const draft = contentDraftFor(client);
  const selected = Object.fromEntries(contentGroupsFor(client).map(group => [group, Number.isInteger(draft[group]) ? components[group][draft[group]] : null]));
  const complete = Object.values(selected).every(Boolean);
  const score = Object.values(selected).filter(item => item?.correct).length;
  return { challenge, components, draft, selected, complete, score };
}

function contentCoherence(assembled) {
  const selected = assembled.selected;
  const chosen = Object.values(selected).filter(Boolean).length;
  const total = Object.keys(selected).length;
  if (!chosen) return { tone:"is-empty", label:"Comece pelo briefing", detail:"Escolha um elemento para construir a proposta.", value:0 };
  const sameNarrative = selected.visual && selected.copy && selected.visual.sourceIndex === selected.copy.sourceIndex;
  const value = Math.round((chosen / total) * 75 + (sameNarrative ? 25 : 0));
  if (!assembled.complete) return { tone:"building", label:"Composição em curso", detail:`Faltam ${total - chosen} ${total - chosen === 1 ? "escolha" : "escolhas"}.`, value };
  if (!sameNarrative) return { tone:"review", label:"Reveja a ligação visual", detail:"A imagem e o texto parecem contar histórias diferentes.", value };
  return { tone:"ready", label:"Narrativa consistente", detail:"A proposta está completa e pronta para a sua revisão.", value };
}

function previewContent(index, clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "won" || !contentChallengeFor(client).options[index]) return;
  state.contentPreview = { clientId, index };
  save(); render();
}

function closeContentPreview() {
  state.contentPreview = null;
  save(); render();
}

function retryContent(clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "won" || client.contentDelivery?.status !== "reviewed" || client.contentDelivery.score === "strong") return;
  client.contentDelivery = { status:"ready", selectedIndex:null, attempts:client.contentDelivery.attempts || 1, contentDraft:{ visual:null, copy:null, cta:null, audience:null, format:null, budget:null, activeGroup:"visual" } };
  state.contentPreview = null;
  save(); render();
}

function sendContent(clientId) {
  const client = getClient(clientId);
  if (!client || client.status !== "won" || client.contentDelivery?.status !== "ready") return;
  if (clientDocuments(client).some(item => !item.ready)) return;
  let assembled = assembledContent(client);
  if (!assembled.complete && Number.isInteger(client.contentDelivery.selectedIndex)) {
    const legacyIndex = client.contentDelivery.selectedIndex;
    const legacyKind = assembled.challenge.options[legacyIndex]?.kind;
    const pick = (group, matcher) => assembled.components[group].findIndex(matcher);
    client.contentDelivery.contentDraft = {
      visual:pick("visual", item => item.sourceIndex === legacyIndex),
      copy:pick("copy", item => item.sourceIndex === legacyIndex),
      cta:pick("cta", item => legacyKind === "strong" ? item.correct : !item.correct),
      audience:pick("audience", item => legacyKind !== "weak" ? item.correct : !item.correct),
      format:pick("format", item => legacyKind !== "weak" ? item.correct : !item.correct),
      ...(assembled.components.budget ? { budget:pick("budget", item => legacyKind === "strong" ? item.correct : !item.correct) } : {}),
      activeGroup:"visual"
    };
    assembled = assembledContent(client);
  }
  if (!assembled.complete) return;
  const { challenge, selected, score, draft } = assembled;
  const totalCriteria = Object.keys(selected).length;
  const contentScore = score === totalCriteria ? "strong" : score >= Math.ceil(totalCriteria / 2) ? "partial" : "weak";
  const labels = { visual:"imagem", copy:"texto", cta:"CTA", audience:"público", format:"formato", budget:"investimento" };
  const missing = Object.entries(selected).filter(([, item]) => !item.correct).map(([key]) => labels[key]);
  const memoryNotes = [];
  if (!selected.audience?.correct) memoryNotes.push(`tínhamos definido o público como ${challenge.brief.audience.toLowerCase()}`);
  if (!selected.format?.correct) memoryNotes.push(`o formato acordado era ${challenge.mode.label.toLowerCase()}`);
  if (!selected.cta?.correct) memoryNotes.push(`a ação principal era “${challenge.brief.action}”`);
  if (selected.budget && !selected.budget.correct) memoryNotes.push("o investimento devia permitir comparar dois públicos antes de escalar");
  const memoryReminder = memoryNotes.length ? ` Recordo que ${memoryNotes.join(" e ")}.` : "";
  const reply = contentScore === "strong"
    ? `É esta a direção. A imagem, a mensagem, o público, a ação e o formato trabalham em conjunto${selected.budget ? ", e o investimento está bem enquadrado" : ""}. Podemos aprovar.`
    : contentScore === "partial"
      ? `A proposta está bem encaminhada, mas ainda precisamos de rever: ${missing.join(", ")}.${memoryReminder} Pode ajustar?`
      : `Os elementos parecem profissionais isoladamente, mas a combinação não responde ao que tínhamos acordado. Precisamos de rever: ${missing.join(", ")}.${memoryReminder}`;
  if (contentScore !== "strong") state.dailyFeedback.push({ day:state.day, clientId:client.id, context:`${challenge.mode.label} · conteúdo montado`, chosen:`A combinação deixou ${missing.join(", ")} por alinhar.`, recommended:"Reveja cada elemento em separado e confirme se todos conduzem ao mesmo objetivo do briefing.", lesson:"Uma boa proposta resulta da coerência entre imagem, mensagem, público, formato e ação." });
  client.messages.push({ who:"player", text:`Enviei uma proposta de ${challenge.mode.label.toLowerCase()} para aprovação.`, contentOption:selected.copy?.sourceIndex, day:state.day, minute:state.minute });
  const syntheticChoice = { trust:contentScore === "strong" ? 12 : contentScore === "partial" ? 2 : -7, patience:contentScore === "strong" ? 3 : contentScore === "partial" ? 0 : -2, skills:{ discovery:contentScore === "strong" ? 2 : contentScore === "weak" ? -1 : 0, communication:contentScore === "strong" ? 1 : contentScore === "weak" ? -1 : 0, planning:contentScore === "strong" ? 1 : 0 } };
  applyChoice(client, syntheticChoice);
  const attempts = (client.contentDelivery.attempts || 0) + 1;
  client.contentDelivery = { status:"waiting", selectedIndex:selected.copy?.sourceIndex ?? null, attempts, contentDraft:draft };
  const approvalDelay = [60, 90, 120][stableHash(`${client.id}:${attempts}:${challenge.mode.key}`) % 3];
  client.pending = { at:scheduleAfter(approvalDelay), reply, outcome:null, contentOnly:true, selectedIndex:selected.copy?.sourceIndex ?? null, attempts, contentScore, contentDraft:draft };
  addMinutes(30);
  save(); render();
}

function maybeTriggerEvent() {
  if (state.day < 2 || state.currentEvent || state.eventDays.includes(state.day) || Math.random() > state.config.eventChance) return;
  const candidates = state.clients.filter(client => client.visible && ["active", "won"].includes(client.status) && !client.pending && client.messages.some(message => message.who === "player") && ((client.status === "won" && !(client.contentDelivery?.status === "reviewed" && client.contentDelivery.score === "strong")) || (client.status === "active" && client.waitingSince && client.node > 0)));
  const available = eventTemplates.map((_, index) => index).filter(index => !state.usedEvents.includes(index));
  if (!candidates.length || !available.length) return;
  const eventIndex = available[Math.floor(Math.random() * available.length)];
  const client = candidates[Math.floor(Math.random() * candidates.length)];
  state.usedEvents.push(eventIndex);
  state.eventDays.push(state.day);
  const target = (state.day + state.eventsResolved + eventIndex) % eventTemplates[eventIndex].choices.length;
  state.currentEvent = { eventIndex, clientId: client.id, resumeWaitingSince: client.waitingSince, choices:placeBestChoiceAt(eventTemplates[eventIndex].choices, target) };
  client.unread = true;
  client.waitingSince = nowStamp();
  client.messages.push({ who: "client", text: eventTemplates[eventIndex].text(client.company), day: state.day, minute: state.minute, event: true });
  pushNotification(client, `Imprevisto em ${client.company}`);
}

function chooseEvent(index, clientId = state.selected) {
  const active = state.currentEvent;
  if (!active) return;
  const client = getClient(active.clientId);
  if (!client || client.id !== clientId) return;
  const choices = active.choices || eventTemplates[active.eventIndex].choices;
  const choice = choices[index];
  if (!choice || client.pending) return;
  recordDecisionFeedback(client, choices, index, eventTemplates[active.eventIndex].title);
  const outbound = choiceMessage(choice);
  client.messages.push({ who: outbound.who, text: outbound.text, day: state.day, minute: state.minute, decisionLabel:choice.label });
  const cancelledProject = client.status === "won";
  const relationshipBreakdown = choiceScore(choice) <= -20;
  const remembered=experienceEventMemory(client,choice);
  applyChoice(client, choice, true);
  client.waitingSince = null;
  client.pending = { at: scheduleAfter(60), reply: remembered ? choice.reply+" "+remembered : choice.reply, outcome:relationshipBreakdown ? "lost" : null, eventOnly:!relationshipBreakdown, resumeWaitingSince: active.resumeWaitingSince, lossReason:relationshipBreakdown ? "professional-breakdown" : null, cancelledProject:relationshipBreakdown && cancelledProject, reviewIndex:state.decisionHistory.length-1 };
  state.currentEvent = null;
  addMinutes(30);
  save(); render();
}

function finishGame() {
  state.finished = true;
  for (const client of state.clients) {
    if (client.status === "active") client.status = client.pending ? "pending" : "unfinished";
    client.pending = null;
    client.waitingSince = null;
    if (client.status === "not-arrived") client.status = "unseen";
  }
  save(); render();
}

function resetGame() {
  notificationsOpen = false;
  sessionStore.removeItem(STORAGE_KEY);
  state = null;
  render();
}

function clientTone(client) {
  const score = Math.round((client.trust + client.patience) / 2);
  if (client.status === "won") return { label: "Projeto fechado", color: "#2f9e65" };
  if (client.status === "lost") return { label: "Desistiu", color: "#c92d37" };
  if (client.status === "not-closed") return { label: "Não avançou", color: "#a36711" };
  if (client.status === "declined") return { label: "Recusado por si", color: "#687489" };
  if (client.status === "pending") return { label: "Com dúvidas", color: "#d08a19" };
  if (score >= 75) return { label: "Confiante", color: "#2f9e65" };
  if (score >= 55) return { label: "Interessado", color: "#70a941" };
  if (score >= 35) return { label: "Com dúvidas", color: "#d8a51e" };
  if (score >= 18) return { label: "Chateado", color: "#e16d2f" };
  return { label: "Quase a desistir", color: "#c92d37" };
}

function skillScore(value) { return clamp(50 + value * 8); }
function unreadCount(channel) { return visibleClients(channel).filter(client => client.unread).length; }

function renderLanding() {
  const saved = loadSaved();
  return `<main class="launch-screen minimal-launch theme-${visualTheme}">${fullscreenButton("standalone-fullscreen")}
    <header class="minimal-launch-header"><div class="minimal-brand">${clienteZeroLogo()}</div></header>
    <section class="launch-card minimal-launch-card">
      <div class="eyebrow">SIMULADOR PROFISSIONAL</div><h1>Escolha a experiência.</h1><p class="minimal-intro">Treine briefing, negociação e gestão de clientes de marketing.</p>
      ${saved ? `<div class="resume launch-resume minimal-resume"><div><span class="resume-icon">↻</span><div><strong>Continuar sessão</strong><small>Dia ${saved.day} · ${formatClock(saved.minute)}</small></div></div><button class="btn btn-primary" data-action="resume">Continuar <span>→</span></button></div>` : ""}
      <div class="difficulty-picker" aria-label="Nível de dificuldade"><span>Nível</span>${Object.entries(difficultyProfiles).map(([key, profile]) => `<button class="${selectedDifficulty === key ? "active" : ""}" data-action="difficulty" data-difficulty="${key}"><b>${profile.label}</b><small>${profile.cue}</small></button>`).join("")}</div>
      <div class="mode-grid launch-modes minimal-modes">
        <button class="mode mode-quick" data-action="new" data-mode="quick"><span class="mode-number">01</span><strong>Rápida</strong><p>3 clientes · 5 dias · cerca de 25 min</p><span class="mode-action">Começar <b>→</b></span></button>
        <button class="mode mode-full" data-action="new" data-mode="full"><span class="mode-number">02</span><strong>Completa</strong><p>5 clientes · 10 dias · cerca de 60 min</p><span class="mode-action">Começar <b>→</b></span></button>
      </div>
      <footer class="minimal-launch-footer">O progresso fica guardado durante 24 horas.</footer>
    </section>
  </main>`;
}

function renderDesktop() {
  const projects = state.clients.filter(client => client.visible && ["active", "won"].includes(client.status));
  const openProjects = projects.filter(client => client.status !== "won").length;
  const closedProjects = projects.length - openProjects;
  const projectSummary = [openProjects ? `${openProjects} em curso` : "", closedProjects ? `${closedProjects} ${closedProjects === 1 ? "fechado" : "fechados"}` : ""].filter(Boolean).join(" · ");
  const projectState = client => {
    if (client.status === "won" && client.contentDelivery?.status === "ready") return { className: "is-new", label: client.contentDelivery.attempts ? "Rever conteúdo" : "Preparar conteúdo", action: "project" };
    if (client.status === "won" && client.contentDelivery?.status === "waiting") return { className: "is-waiting", label: "Em aprovação", action: "project" };
    if (client.status === "won" && client.contentDelivery?.status === "reviewed" && client.contentDelivery?.score !== "strong") return { className: "has-event", label: "Alterações pedidas", action: "project" };
    if (client.status === "won" && client.contentDelivery?.status === "reviewed") return { className: "is-won", label: "Conteúdo aprovado", action: "project" };
    if (client.status === "won") return { className: "is-won", label: "Fechado", action: "project" };
    if (state.currentEvent?.clientId === client.id) return { className: "has-event", label: "Imprevisto", action: "select" };
    if (client.unread) return { className: "is-new", label: "Novo pedido", action: "select" };
    if (client.pending) return { className: "is-waiting", label: "A aguardar", action: "select" };
    return { className: "is-active", label: "Em negociação", action: "select" };
  };
  const revisionTask = projects.find(client => client.contentDelivery?.status === "reviewed" && client.contentDelivery?.score !== "strong");
  const deliveryTask = revisionTask || projects.find(client => client.contentDelivery?.status === "ready");
  const deliveryTaskTitle = revisionTask ? "Rever conteúdo pedido" : "Preparar primeira entrega";
  const nextAction = nextActionGuide();
  const workload = workloadSummary();
  return `<section class="desktop-home">
    <div class="desktop-date"><span>Dia ${state.day}</span><strong>${formatClock()}</strong></div>
    <div class="desktop-icons">
      <button data-action="app" data-app="email" class="desktop-shortcut">${appIcon("email", "shortcut-icon")}<b>Dmail</b>${unreadCount("email") ? `<i>${unreadCount("email")}</i>` : ""}</button>
      <button data-action="app" data-app="whatsapp" class="desktop-shortcut">${appIcon("whatsapp", "shortcut-icon")}<b>Dsap</b>${unreadCount("whatsapp") ? `<i>${unreadCount("whatsapp")}</i>` : ""}</button>
    </div>
    <section class="workday-overview"><button class="next-action-card ${nextAction.priority}" data-action="${nextAction.action}" ${nextAction.client ? `data-id="${nextAction.client.id}"` : ""}>${nextAction.client ? projectLogo(nextAction.client,"next-action-logo") : `<span class="next-action-check">✓</span>`}<span><small>${esc(nextAction.eyebrow)}</small><b>${esc(nextAction.title)}</b><em>${esc(nextAction.detail)}</em></span><i>→</i></button><div class="workload-card ${workload.tone}"><header><span><small>CARGA DE TRABALHO</small><b>${workload.label}</b></span><strong>${workload.used}/${workload.capacity}</strong></header><div class="workload-track"><i style="width:${Math.min(100,Math.round(workload.ratio*100))}%"></i></div><footer><span>${projects.filter(client=>client.status === "won").length} projetos</span><span>${workload.remaining} blocos livres</span></footer></div></section>
    ${projects.length ? `<div class="desktop-projects"><header><span>Projetos</span><small>${projectSummary}</small></header><div class="project-status-list">${projects.map(client => { const view = projectState(client); return `<button class="project-status-item ${view.className}" data-action="${view.action}" data-id="${client.id}" aria-label="Abrir ${esc(client.company)}: ${view.label}"><span class="project-story-ring"><span class="project-story-core">${projectLogo(client, "desktop-project-logo")}${clientAvatar(client, "project-person-photo")}</span><i></i></span><b>${esc(client.company)}</b><small>${view.label}</small></button>`; }).join("")}</div></div>` : ""}
  </section>`;
}

function renderNotificationCenter() {
  if (!notificationsOpen) return "";
  const signal = state.lastDecisionSignal;
  const signalClient = signal ? getClient(signal.clientId) : null;
  const signalItem = signal ? `<article class="activity-feedback ${signal.tone}">${signalClient ? clientAvatar(signalClient, "notice-photo") : `<span class="activity-feedback-icon">i</span>`}<span><small>EFEITO DA ÚLTIMA DECISÃO</small><b>${esc(signal.title)}</b><em>${esc(signal.detail)}</em></span><button data-action="signal-close" aria-label="Remover este aviso">×</button></article>` : "";
  const hasActivity = Boolean(signal || state.notifications.length);
  return `<aside class="notification-center bottom-center" aria-label="Centro de atividade"><header><div><strong>Atividade</strong><small>${hasActivity ? "Atualizações da sessão" : "Tudo em dia"}</small></div><button data-action="notifications" aria-label="Fechar atividade">×</button></header><div class="notification-list">${signalItem}${state.notifications.length ? state.notifications.map(note => { const noteClient = getClient(note.clientId); const target = note.target === "projects" ? "project" : "select"; return `<button data-action="${target}" data-id="${note.clientId}" class="notification ${note.seen ? "is-seen" : ""}">${noteClient ? clientAvatar(noteClient, "notice-photo") : appIcon(note.channel, "notice-app")}<span><b>${esc(note.text)}</b><small>${note.target === "projects" ? "Projetos" : note.channel === "email" ? "Dmail" : "Dsap"} · Dia ${note.day} · ${formatClock(note.minute)}</small></span><i></i></button>`; }).join("") : signal ? "" : `<div class="notification-empty"><span>✓</span><b>Não tem novidades</b><small>Novos contactos, respostas e efeitos das decisões aparecem aqui.</small></div>`}</div></aside>`;
}

function conversationStage(client, event = false) {
  if (event) return { label:"Imprevisto", step:Math.min(client.node + 1, 5), hint:"Decida sem perder de vista o acordo" };
  const stages = [
    { label:"Primeiro contacto", hint:"Perceba o pedido antes de propor" },
    { label:"Objetivo e público", hint:"Clarifique para quem e para quê" },
    { label:"Orçamento e condições", hint:"Confirme o que cabe no projeto" },
    { label:"Alterações ao pedido", hint:"Proteja o âmbito e apresente opções" },
    { label:"Confirmação final", hint:"Registe materiais, datas e responsáveis" }
  ];
  const index = Math.max(0, Math.min(client.node || 0, stages.length - 1));
  return { ...stages[index], step:index + 1 };
}

function renderDecisionArea(client) {
  const tone = clientTone(client);
  const event = state.currentEvent?.clientId === client.id ? eventTemplates[state.currentEvent.eventIndex] : null;
  const eventChoices = event ? (state.currentEvent.choices || event.choices) : [];
  const currentNode = client.status === "active" && !client.pending && client.waitingSince && !event ? client.nodes[client.node] : null;
  const stage = conversationStage(client, Boolean(event));
  const delivery = client.contentDelivery;
  const deliveryMessage = delivery?.status === "ready" && delivery.attempts ? { text:"O cliente pediu alterações ao conteúdo.", button:"Rever conteúdo nos Projetos →" }
    : delivery?.status === "ready" ? { text:"Projeto fechado. A primeira entrega está por preparar.", button:"Preparar conteúdo nos Projetos →" }
    : delivery?.status === "waiting" ? { text:"Projeto fechado. O conteúdo está em aprovação.", button:"Ver entrega nos Projetos →" }
    : delivery?.status === "reviewed" && delivery.score !== "strong" ? { text:"O cliente pediu alterações ao conteúdo.", button:"Rever feedback nos Projetos →" }
    : delivery?.status === "reviewed" ? { text:"Projeto fechado e conteúdo aprovado.", button:"Ver projeto →" }
    : { text:"Projeto fechado.", button:"Abrir Projeto →" };
  const progress = event || currentNode ? `<div class="conversation-progress ${event ? "is-event" : ""}"><div><span>${event ? "DECISÃO URGENTE" : `CONVERSA · PASSO ${stage.step} DE 5`}</span><b>${stage.label}</b><small>${stage.hint}</small></div><i style="--conversation-progress:${Math.max(20, stage.step * 20)}%"><em></em></i></div>` : "";
  return `<div class="decision">${progress}${event ? `<div class="decision-title">Como respondes a este imprevisto?</div><div class="choices">${eventChoices.map((choice, index) => `<button class="choice" data-action="event" data-id="${client.id}" data-index="${index}"><b>${"ABCD"[index]}.</b><span>${esc(choice.label)}</span></button>`).join("")}</div>`
    : currentNode ? client.node === client.nodes.length - 1
      ? `${renderCommercialProposal(client)}<button class="decline-link proposal-decline" data-action="decline" data-id="${client.id}">Recusar oportunidade</button>`
      : `<div class="decision-head"><div class="decision-title">Qual seria a sua resposta?</div><span class="decision-duration">30 min</span><button class="decline-link" data-action="decline" data-id="${client.id}">Recusar oportunidade</button></div><div class="choices">${currentNode.choices.map((choice, index) => `<button class="choice" data-action="choice" data-id="${client.id}" data-index="${index}"><b>${"ABCD"[index]}.</b><span>${esc(choice.label)}</span></button>`).join("")}</div>`
    : client.pending ? `<div class="waiting">A aguardar resposta do cliente…</div>`
    : client.status === "won" ? `<div class="waiting success project-handoff ${delivery?.status === "reviewed" && delivery.score !== "strong" ? "needs-revision" : ""}"><span>${delivery?.status === "reviewed" && delivery.score !== "strong" ? "↗" : "✓"} ${deliveryMessage.text}</span><button class="btn" data-action="project" data-id="${client.id}">${deliveryMessage.button}</button></div>`
    : client.status === "not-closed" ? `<div class="waiting caution"><strong>O projeto não avançou.</strong><span>Faltou confirmar as condições, as responsabilidades e os próximos passos.</span></div>`
    : client.status === "lost" ? `<div class="waiting danger"><strong>${client.lossReason === "professional-breakdown" ? "O cliente cancelou o projeto." : "Cliente desistiu da negociação."}</strong><span>${client.lossReason === "professional-breakdown" ? "A forma como a situação foi gerida quebrou a confiança profissional." : client.lossReason === "confidence" ? "As respostas não deram ao cliente segurança suficiente para continuar." : "Passaram dois dias sem resposta e o contacto avançou com outra pessoa."}</span></div>`
    : `<div class="waiting">Não há nada para responder agora.</div>`}</div>`;
}

function renderWindowChrome(title, appClass) {
  return `<header class="window-chrome ${appClass}"><div class="traffic"><button class="traffic-close" data-action="close" aria-label="Fechar janela"></button><button class="traffic-minimize" data-action="minimize" aria-label="Minimizar janela"></button><button class="traffic-zoom" data-action="zoom" aria-label="Aumentar janela"></button></div><b>${title}</b><div class="window-tools"><span>⌕</span><span>⌄</span></div></header>`;
}

function renderEmailApp() {
  const clients = visibleClients("email");
  const client = getClient(state.selectedByApp.email) || clients[0];
  if (!clients.length) return `<section class="app-window empty-window">${renderWindowChrome("Dmail", "mail-chrome")}<div class="empty-app">${appIcon("email", "app-empty-symbol")}<h2>Sem e-mails</h2><p>Os novos pedidos vão aparecer aqui.</p></div></section>`;
  if (!client || client.channel !== "email") return "";
  const tone = clientTone(client);
  return `<section class="app-window email-window">
    ${renderWindowChrome("Dmail", "mail-chrome")}
    <div class="email-layout">
      <aside class="mail-folders"><div class="mail-account"><span class="self-avatar">DZ</span><span><b>Diogo</b><small>Trabalho</small></span></div><h3>Favoritos</h3><button class="selected"><span>▣</span> Entrada <b>${unreadCount("email") || ""}</b></button><button><span>★</span> VIP</button><button><span>▤</span> Rascunhos</button><button><span>➤</span> Enviados</button><h3>Caixas de correio</h3><button><span>▧</span> Arquivo</button><button><span>⌫</span> Lixo</button></aside>
      <aside class="email-list"><div class="mail-search">⌕ Pesquisar</div><div class="list-toolbar"><b>Entrada</b><span>${clients.length} mensagens</span></div>${clients.map(item => `<button class="email-row ${item.id === state.selectedByApp.email ? "active" : ""}" data-action="select" data-id="${item.id}">${clientAvatar(item, "email-list-photo")}<span class="email-copy"><b>${esc(item.person)}</b><strong>${esc(item.subject)}</strong><small>${esc(item.messages.at(-1)?.text || "")}</small></span><time>Dia ${item.messages.at(-1)?.day || state.day}</time><span class="email-unread ${item.unread ? "show" : ""}"></span></button>`).join("")}</aside>
      <main class="email-reader"><header class="email-subject"><div><h2>${esc(client.subject)}</h2><p>De: ${esc(client.person)} &lt;${esc(client.email || businessEmail(client.person, client.company))}&gt;</p></div><div class="client-meta-tags"><span class="personality-chip" title="${esc(personalityProfile(client).cue)}">${esc(personalityProfile(client).label)}</span><span class="client-state" style="--tone:${tone.color}">${tone.label}</span></div></header>
        <div class="email-thread" id="messages">${client.messages.map(message => `<article class="email-message ${message.who}"><header>${message.who === "player" || message.who === "system" ? `<span class="avatar small">${message.who === "player" ? "EU" : "i"}</span>` : clientAvatar(client, "small")}<div><b>${message.who === "player" ? "Você" : message.who === "system" ? "Sistema" : client.person}</b><small>Dia ${message.day}, ${formatClock(message.minute)}</small></div></header><p>${esc(message.text)}</p></article>`).join("")}</div>
        ${renderDecisionArea(client)}
      </main>
    </div>
  </section>`;
}

function renderWhatsAppApp() {
  const clients = visibleClients("whatsapp");
  const client = getClient(state.selectedByApp.whatsapp) || clients[0];
  if (!clients.length) return `<section class="app-window empty-window whatsapp-window">${renderWindowChrome("Dsap", "wa-chrome")}<div class="empty-app">${appIcon("whatsapp", "app-empty-symbol")}<h2>Sem conversas</h2><p>Os novos contactos vão aparecer aqui.</p></div></section>`;
  if (!client || client.channel !== "whatsapp") return "";
  const tone = clientTone(client);
  return `<section class="app-window whatsapp-window">
    ${renderWindowChrome("Dsap", "wa-chrome")}
    <div class="whatsapp-layout">
      <aside class="wa-sidebar"><header><span class="self-avatar">DZ</span><b>Conversas</b><span class="wa-actions">◌　＋</span></header><div class="wa-search">⌕ Pesquisar ou iniciar conversa</div>${clients.map(item => `<button class="wa-row ${item.id === state.selectedByApp.whatsapp ? "active" : ""}" data-action="select" data-id="${item.id}">${clientAvatar(item, "wa-avatar")}<span><b>${esc(item.company)}</b><small>${esc(item.messages.at(-1)?.text || item.subject)}</small></span><time>${formatClock(item.messages.at(-1)?.minute || state.minute)}</time>${item.unread ? `<i>${item.messages.filter(message => message.who === "client").length}</i>` : ""}</button>`).join("")}</aside>
      <main class="wa-chat"><header class="wa-chat-head">${clientAvatar(client, "wa-avatar")}<div><b>${esc(client.company)}</b><small>${esc(client.person)} · online · ${tone.label} · ${esc(personalityProfile(client).label)}</small></div><span>⌕　⋮</span></header>
        <div class="wa-messages" id="messages"><div class="wa-day">Dia ${client.messages[0]?.day || state.day}</div>${client.messages.map(message => `<div class="wa-bubble ${message.who}">${esc(message.text)}<small>${formatClock(message.minute)} ${message.who === "player" ? "✓✓" : ""}</small></div>`).join("")}</div>
        ${renderDecisionArea(client)}
      </main>
    </div>
  </section>`;
}

function projectPipeline(client) {
  const delivery = client.contentDelivery || { status:"ready" };
  const approved = delivery.status === "reviewed" && delivery.score === "strong";
  const revision = delivery.status === "reviewed" && delivery.score !== "strong";
  return [
    { label:"Briefing", state:"done" },
    { label:"Acordo", state:"done" },
    { label:"Produção", state:delivery.status === "ready" || revision ? "current" : "done" },
    { label:"Aprovação", state:delivery.status === "waiting" ? "current" : approved ? "done" : "upcoming" },
    { label:"Entrega", state:approved ? "done" : "upcoming" }
  ];
}

function renderProjectPipeline(client) {
  return `<div class="project-pipeline" aria-label="Etapas do projeto">${projectPipeline(client).map((step, index) => `<div class="${step.state}"><i>${step.state === "done" ? "✓" : index + 1}</i><span>${step.label}</span></div>`).join("")}</div>`;
}

function clientDocuments(client) {
  const seed = stableHash(client.id);
  const completed = client.contentDelivery?.status === "reviewed" && client.contentDelivery.score === "strong";
  const material = (key, fallback) => {
    const request = client.materialRequests?.[key];
    return { ready:completed || request?.status === "received" || fallback, requestStatus:request?.status || null };
  };
  const photos = material("photos", client.materialAvailability?.photos ?? Boolean(seed % 3));
  const access = material("access", client.materialAvailability?.access ?? Boolean(seed % 2));
  return [
    { key:"logo", icon:"L", title:"Logótipo", detail:"Ficheiro recebido", ready:true },
    { key:"photos", icon:"F", title:"Fotografias", detail:photos.ready ? "8 fotografias recebidas" : photos.requestStatus === "waiting" ? "Pedido enviado ao cliente" : "Ainda não foram enviadas", ...photos },
    { key:"brief", icon:"B", title:"Briefing", detail:"Informação confirmada", ready:true },
    { key:"access", icon:"A", title:"Acesso às contas", detail:access.ready ? "Acesso recebido" : access.requestStatus === "waiting" ? "Pedido enviado ao cliente" : "Ainda não foi partilhado", ...access }
  ];
}

function requestClientMaterial(clientId, materialKey) {
  const client = getClient(clientId);
  if (!client || client.status !== "won") return;
  const item = clientDocuments(client).find(document => document.key === materialKey);
  if (!item || item.ready || item.requestStatus === "waiting") return;
  const requests = {
    photos:"Para preparar a primeira entrega, pode enviar as fotografias da marca e dos produtos em boa resolução?",
    access:"Para configurar e publicar o trabalho, pode partilhar o acesso às contas necessárias?"
  };
  client.materialRequests = client.materialRequests || {};
  client.materialRequests[materialKey] = { status:"waiting", at:scheduleAfter(60) };
  client.messages.push({ who:"player", text:requests[materialKey] || `Pode enviar ${item.title.toLowerCase()}, por favor?`, day:state.day, minute:state.minute });
  save(); render();
}

function renderClientAssets(client) {
  const documents = clientDocuments(client);
  const missing = documents.filter(item => !item.ready).length;
  return `<section class="client-assets"><header><div><small>ANTES DE COMEÇAR</small><h3>O que já recebeu do cliente</h3><p>Se algo estiver em falta, peça-o aqui e aguarde a resposta.</p></div><span class="${missing ? "missing" : "complete"}">${missing ? `${missing} por receber` : "Tudo pronto"}</span></header><div>${documents.map(item => `<article class="${item.ready ? "ready" : "pending"}"><i>${item.icon}</i><span><b>${item.title}</b><small>${item.detail}</small></span>${item.ready ? `<em>Recebido</em>` : item.requestStatus === "waiting" ? `<em class="waiting">A aguardar</em>` : `<button data-action="request-material" data-id="${client.id}" data-material="${item.key}">Pedir ao cliente</button>`}</article>`).join("")}</div></section>`;
}

function renderProjectBrief(client) {
  const challenge = contentChallengeFor(client);
  const brief = challenge.brief;
  return `<section class="project-brief-card"><header><div><small>BRIEFING DE TRABALHO</small><h3>O que ficou alinhado</h3></div><span>${esc(challenge.mode.label)}</span></header><div class="project-brief-grid"><article><b>Objetivo</b><p>${esc(brief.goal)}</p></article><article><b>Público</b><p>${esc(brief.audience)}</p></article><article><b>Oferta</b><p>${esc(brief.offer)}</p></article><article><b>Ação esperada</b><p>${esc(brief.action)}</p></article>${brief.budget ? `<article><b>Investimento</b><p>${esc(brief.budget)}</p></article>` : ""}</div><footer><b>Aprovação</b><span>${esc(client.person)}</span><i></i><b>Condição</b><span>${esc(brief.constraint)}</span></footer></section>`;
}

function renderProjectCommercialTerms(client) {
  const proposal = selectedCommercialProposal(client);
  if (!proposal.complete) return "";
  const { selected } = proposal;
  return `<section class="project-commercial-terms"><header><div><small>PROPOSTA ACEITE</small><h3>Condições comerciais</h3></div><span>Registado</span></header><div><article><small>ÂMBITO</small><b>${esc(selected.scope.text)}</b></article><article><small>PRAZO</small><b>${esc(selected.deadline.text)}</b></article><article><small>VALOR</small><b>${esc(selected.price.text)}</b></article><article><small>REVISÕES</small><b>${esc(selected.revisions.text)}</b></article></div></section>`;
}

function renderProjectOperations(client) {
  const delivery = client.contentDelivery || { status:"ready", attempts:0 };
  const deadline = Math.min(state.config.totalDays, (client.closedAt ? stampDay(client.closedAt) : state.day) + 2);
  const approval = delivery.status === "reviewed" && delivery.score === "strong" ? "Aprovado" : delivery.status === "waiting" ? "Em aprovação" : delivery.attempts ? "Revisão em curso" : "Primeira entrega";
  return `<section class="project-operations simplified"><header><div><small>ACOMPANHAMENTO</small><h3>O essencial do projeto</h3></div><span>${esc(approval)}</span></header><div class="project-facts"><article><small>PRÓXIMO PRAZO</small><b>Dia ${deadline}</b><span>Entrega ou revisão</span></article><article><small>VERSÃO</small><b>V${Math.max(1, delivery.attempts || 1)}</b><span>${delivery.attempts ? `${delivery.attempts} envio${delivery.attempts === 1 ? "" : "s"}` : "Ainda sem envio"}</span></article><article><small>QUEM APROVA</small><b>${esc(client.person)}</b><span>${esc(approval)}</span></article></div></section>`;
}

function renderProjectsApp() {
  const projects = state.clients.filter(client => client.status === "won");
  const client = projects.find(item => item.id === state.selectedByApp.projects) || projects[0];
  if (!client) return `<section class="app-window empty-window projects-window">${renderWindowChrome("Projetos", "projects-chrome")}<div class="empty-app"><div class="app-empty-icon folder-empty">▰</div><h2>Ainda não tem projetos aceites</h2><p>Quando fechar um acordo, o projeto aparece aqui e no ambiente de trabalho.</p></div></section>`;
  const contentPilot = renderContentStudio(client);
  const completedProjects = projects.filter(item => item.contentDelivery?.status === "reviewed" && item.contentDelivery.score === "strong");
  const activeProjects = projects.filter(item => !completedProjects.includes(item));
  const projectStage = item => clientDocuments(item).some(material => !material.ready) ? (clientDocuments(item).some(material => material.requestStatus === "waiting") ? "A aguardar materiais" : "Materiais em falta")
    : item.contentDelivery?.status === "ready" ? item.contentDelivery.attempts ? "Rever conteúdo" : "Primeira entrega pronta"
    : item.contentDelivery?.status === "waiting" ? "A aguardar aprovação"
    : item.contentDelivery?.status === "reviewed" && item.contentDelivery.score !== "strong" ? "Alterações pedidas"
    : item.contentDelivery?.status === "reviewed" ? "Conteúdo aprovado"
    : "Projeto aceite";
  return `<section class="app-window projects-window">
    ${renderWindowChrome("Projetos", "projects-chrome")}
    <div class="projects-layout">
      <aside class="projects-sidebar"><header><b>Projetos</b><span>${projects.length}</span></header>${activeProjects.length ? `<section><small>EM CURSO · ${activeProjects.length}</small>${activeProjects.map(item => `<button class="project-row ${item.id === client.id ? "active" : ""}" data-action="project" data-id="${item.id}">${projectLogo(item, "project-list-logo")}<span><b>${esc(item.company)}</b><small class="project-row-status"><i></i>${projectStage(item)}</small></span></button>`).join("")}</section>` : ""}${completedProjects.length ? `<section class="completed-projects"><small>CONCLUÍDOS · ${completedProjects.length}</small>${completedProjects.map(item => `<button class="project-row ${item.id === client.id ? "active" : ""}" data-action="project" data-id="${item.id}">${projectLogo(item, "project-list-logo")}<span><b>${esc(item.company)}</b><small class="project-row-status"><i></i>Conteúdo aprovado</small></span></button>`).join("")}</section>` : ""}</aside>
      <main class="project-detail"><div class="project-hero">${projectLogo(client, "project-hero-logo")}<div><span class="project-status">${projectStage(client)}</span><h2>${esc(client.company)}</h2><p>${esc(client.subject)}</p><div class="project-hero-meta">${clientAvatar(client, "project-client-photo")}<span><b>${esc(client.person)}</b><small>${client.channel === "email" ? "Contacto por Dmail" : "Contacto por Dsap"} · Acordo no Dia ${client.closedAt ? stampDay(client.closedAt) : state.day}</small></span></div></div></div>
        ${renderProjectPipeline(client)}
        ${renderProjectBrief(client)}
        ${renderClientAssets(client)}
        ${renderProjectCommercialTerms(client)}
        ${renderProjectOperations(client)}
        ${contentPilot}
        <button class="btn btn-secondary open-conversation" data-action="select" data-id="${client.id}">Abrir conversa com o cliente</button>
      </main>
    </div>
  </section>`;
}

function renderContentCardVisual(client, challenge, option, index) {
  const mode = challenge.mode.key;
  const brand = `<span class="content-brand-name">${esc(client.company)}</span>`;
  const common = `<i>${esc(option.format)}</i>`;
  if (mode === "meta") return `${common}<span class="content-sponsored">Patrocinado</span><div class="content-ad-copy"><small>${esc(client.company)}</small><strong>${esc(option.visual)}</strong><span class="content-fake-button">${esc(challenge.brief.action)}</span></div>`;
  if (mode === "email") return `${common}<div class="content-email-frame"><small>DE · ${esc(client.company)}</small><b>${esc(option.title)}</b><strong>${esc(option.visual)}</strong><span class="content-fake-button">${esc(challenge.brief.action)}</span></div>`;
  if (mode === "influencer") return `${common}<div class="content-creator-frame"><span class="creator-avatar">${clientAvatar(client, "creator-photo")}</span><small>Parceria paga com ${esc(client.company)}</small><strong>${esc(option.visual)}</strong></div>`;
  if (mode === "strategy") return `${common}<div class="content-plan-frame"><small>ROTA ${String(index + 1).padStart(2, "0")}</small><strong>${esc(option.title)}</strong><span>${esc(option.visual)}</span><em>Objetivo · Público · Canais · Medição</em></div>`;
  if (mode === "carousel") return `${common}<div class="content-carousel-frame"><small>${index + 1}/4 · DESLIZA</small><strong>${esc(option.visual)}</strong><span>‹　● ○ ○ ○　›</span></div>`;
  if (mode === "story") return `${common}<div class="content-story-frame"><span>━━━━　━━━━　━━━━</span>${brand}<strong>${esc(option.visual)}</strong><small>${esc(challenge.brief.action)} ↑</small></div>`;
  if (mode === "reel") return `${common}<div class="content-reel-frame"><button>▶</button><strong>${esc(option.visual)}</strong><small>00:15 · ${esc(client.company)}</small></div>`;
  if (mode === "landing") return `${common}<div class="content-landing-frame"><span>● ● ●　 cliente.pt</span><strong>${esc(option.visual)}</strong><button>${esc(challenge.brief.action)}</button></div>`;
  if (mode === "calendar") return `${common}<div class="content-calendar-frame"><small>SEG　TER　QUA　QUI　SEX</small><div><i></i><i></i><i></i><i></i><i></i></div><strong>${esc(option.title)}</strong></div>`;
  return `${common}<div class="content-organic-frame">${brand}<strong>${esc(option.visual)}</strong><small>${esc(challenge.brief.action)}</small></div>`;
}

function renderComposerPreview(client, assembled) {
  const { challenge, selected } = assembled;
  const visual = selected.visual;
  const copy = selected.copy;
  const cta = selected.cta;
  const audience = selected.audience;
  const format = selected.format;
  const budget = selected.budget;
  return `<div class="composer-preview"><div class="composer-platform"><span>${format ? esc(format.text) : challenge.mode.previewLabel}</span><small>Pré-visualização em direto</small></div><article><header>${projectLogo(client, "composer-logo")}<div><b>${esc(client.company)}</b><small>${format ? esc(format.text) : "Formato por escolher"}</small></div><i>•••</i></header><div class="composer-image content-photo ${visual?.style || "brand"} ${contentVisualPack(client)} option-${visual?.imageSlot ?? 0}"><span>${visual ? esc(client.company) : "Escolha uma imagem"}</span></div><div class="composer-actions"><span>♡　◯　⌁</span><i>▱</i></div><p><b>${esc(webSlug(client.company).replace(/\./g, ""))}</b> ${copy ? esc(copy.text) : "Escolha o texto da publicação."}</p><button class="composer-cta ${cta ? "selected" : ""}">${cta ? esc(cta.text) : "Escolher ação"}</button><footer><span>Público</span><b>${audience ? esc(audience.text) : "Por definir"}</b>${budget ? `<span>Investimento</span><b>${esc(budget.text)}</b>` : ""}</footer></article></div>`;
}

function renderComposerChoices(client, assembled) {
  const labels = { visual:"Imagem", copy:"Texto", cta:"CTA", audience:"Público", format:"Formato", budget:"Investimento" };
  const descriptions = { visual:"Qual imagem representa melhor a mensagem?", copy:"Que texto liga a oferta ao objetivo?", cta:"O que deve fazer a pessoa a seguir?", audience:"Quem deve receber este conteúdo?", format:"Em que formato deve aparecer esta ideia?", budget:"Como deve distribuir o investimento da campanha?" };
  const groups = contentGroupsFor(client);
  const group = assembled.draft.activeGroup || "visual";
  const options = assembled.components[group];
  return `<div class="composer-controls"><nav>${groups.map((key, position) => `<button class="${group === key ? "active" : ""} ${assembled.selected[key] ? "done" : ""}" data-action="content-group" data-group="${key}" data-id="${client.id}"><i>${assembled.selected[key] ? "✓" : position + 1}</i><span>${labels[key]}</span></button>`).join("")}</nav><section><header><small>PASSO ${groups.indexOf(group) + 1} DE ${groups.length}</small><h4>${labels[group]}</h4><p>${descriptions[group]}</p></header><div class="composer-options ${group === "visual" ? "visual-options" : ""}">${options.map((option, index) => `<button class="composer-option ${assembled.draft[group] === index ? "selected" : ""}" data-action="content-part" data-group="${group}" data-index="${index}" data-id="${client.id}">${group === "visual" ? `<span class="composer-thumb content-photo ${option.style} ${contentVisualPack(client)} option-${option.imageSlot}"></span>` : ""}<span><b>${"ABC"[index]}</b><em>${esc(group === "visual" ? option.title : option.text)}</em></span></button>`).join("")}</div></section></div>`;
}

function renderContentStudio(client) {
  const delivery = client.contentDelivery || { status:"ready", selectedIndex:null };
  const challenge = contentChallengeFor(client);
  if (delivery.status === "waiting") return `<section class="content-studio content-waiting"><header><span>${delivery.attempts > 1 ? "REVISÃO ENVIADA" : "PRIMEIRA ENTREGA"}</span><b>Conteúdo enviado para aprovação</b></header><div class="content-sent-preview"><span>✓</span><div><strong>Proposta montada e enviada</strong><small>O cliente responde dentro de cerca de 1 hora.</small></div></div></section>`;
  if (delivery.status === "reviewed") {
    const labels = { strong:"Conteúdo aprovado", partial:"Precisa de ajustes", weak:"Combinação pouco adequada" };
    return `<section class="content-studio content-reviewed ${delivery.score || "partial"}"><header><span>${delivery.attempts > 1 ? "REVISÃO DE CONTEÚDO" : "PRIMEIRA ENTREGA"}</span><b>Feedback recebido</b></header><div class="content-result"><span>${delivery.score === "strong" ? "✓" : "↗"}</span><div><strong>${labels[delivery.score] || labels.partial}</strong><p>${esc([...client.messages].reverse().find(message => message.contentFeedback)?.text || "O cliente respondeu à proposta.")}</p><small><b>Leitura profissional:</b> Imagem, texto, CTA, público, formato${contentChallengeFor(client).mode.key === "meta" ? " e investimento" : ""} devem responder ao mesmo briefing.</small>${delivery.score !== "strong" ? `<button class="btn content-retry" data-action="content-retry" data-id="${client.id}">Ajustar a composição</button>` : ""}</div></div></section>`;
  }
  const missingMaterials = clientDocuments(client).filter(item => !item.ready);
  if (missingMaterials.length) {
    const waiting = missingMaterials.every(item => item.requestStatus === "waiting");
    return `<section class="content-studio content-material-blocker"><header><div><span>ANTES DA PRODUÇÃO</span><b>${waiting ? "A aguardar o cliente" : "Faltam materiais para começar"}</b></div><small>${missingMaterials.map(item => esc(item.title)).join(" · ")}</small></header><div><span>${waiting ? "…" : "!"}</span><div><strong>${waiting ? "Pedido enviado" : "Peça o que está em falta"}</strong><p>${waiting ? "O cliente deverá responder dentro de cerca de 1 hora. Pode avançar o tempo enquanto aguarda." : "Utilize o botão “Pedir ao cliente” na lista acima. Assim, o pedido fica registado na conversa."}</p></div></div></section>`;
  }
  const previousFeedback = delivery.attempts ? [...client.messages].reverse().find(message => message.contentFeedback)?.text : "";
  const assembled = assembledContent(client);
  const coherence = contentCoherence(assembled);
  const total = contentGroupsFor(client).length;
  const chosen = Object.values(assembled.selected).filter(Boolean).length;
  return `<section class="content-studio content-composer mode-${challenge.mode.key}"><header><div><span>${delivery.attempts ? "REVISÃO DE CONTEÚDO" : "ESTÚDIO DE CONTEÚDOS"}</span><b>${delivery.attempts ? "Reveja a combinação" : "Construa a proposta"}</b></div><small>${esc(challenge.brief.goal)}</small></header><div class="content-brief"><span><b>Objetivo</b>${esc(challenge.brief.goal)}</span><span><b>Público</b>${esc(challenge.brief.audience)}</span><span><b>Ação</b>${esc(challenge.brief.action)}</span>${challenge.brief.budget ? `<span><b>Investimento</b>${esc(challenge.brief.budget)}</span>` : ""}</div>${previousFeedback ? `<div class="studio-feedback-note"><b>O cliente pediu:</b><span>${esc(previousFeedback)}</span></div>` : ""}<div class="studio-coherence ${coherence.tone}"><div><small>COERÊNCIA DA PROPOSTA</small><b>${coherence.label}</b><span>${coherence.detail}</span></div><i><b style="width:${coherence.value}%"></b></i></div><div class="composer-workspace">${renderComposerPreview(client, assembled)}${renderComposerChoices(client, assembled)}</div><footer><span>${assembled.complete ? `<b>Combinação completa.</b> Confirme se todas as escolhas trabalham para o mesmo objetivo.` : `${chosen} de ${total} escolhas concluídas.`}</span><button class="btn content-send" data-action="content-send" data-id="${client.id}" ${assembled.complete ? "" : "disabled"}>${delivery.attempts ? "Reenviar ao cliente" : "Enviar ao cliente"}</button></footer></section>`;
}

function renderContentPreview() {
  const preview = state.contentPreview;
  if (!preview) return "";
  const client = getClient(preview.clientId);
  if (!client) return "";
  const option = contentChallengeFor(client).options[preview.index];
  if (!option) return "";
  const challenge = contentChallengeFor(client);
  const username = webSlug(client.company).replace(/\./g, "");
  const strategy = challenge.mode.key === "strategy";
  const email = challenge.mode.key === "email";
  const landing = challenge.mode.key === "landing";
  const calendar = challenge.mode.key === "calendar";
  const specialPreview = landing ? `<div class="landing-page-preview"><nav>${projectLogo(client, "instagram-brand")}<b>${esc(client.company)}</b><span>Sobre　Soluções　Contacto</span></nav><main><small>${esc(challenge.brief.offer)}</small><h3>${esc(option.visual)}</h3><p>${esc(option.caption)}</p><button>${esc(challenge.brief.action)}</button></main></div>` : calendar ? `<div class="calendar-plan-preview"><small>PLANO EDITORIAL · 2 SEMANAS</small><h3>${esc(option.title)}</h3><div>${["Seg","Ter","Qua","Qui","Sex"].map((day, idx) => `<article><b>${day}</b><span>${idx % 2 ? esc(challenge.brief.offer) : esc(option.visual)}</span><small>${idx % 3 ? "Orgânico" : "Campanha"}</small></article>`).join("")}</div><p>${esc(option.caption)}</p></div>` : "";
  return `<div class="instagram-preview-backdrop" role="dialog" aria-modal="true" aria-label="Pré-visualização da proposta"><section class="instagram-preview preview-${challenge.mode.key}"><button class="instagram-close" data-action="content-preview-close" aria-label="Fechar pré-visualização">×</button><header>${projectLogo(client, "instagram-avatar")}<div><b>${esc(strategy ? option.title : email ? `De: ${client.company}` : username)}</b><small>${esc(challenge.mode.previewLabel)}</small></div><span>•••</span></header>${specialPreview || (strategy ? `<div class="strategy-preview"><small>PROPOSTA DE CAMPANHA</small><h3>${esc(option.title)}</h3><strong>${esc(option.visual)}</strong><p>${esc(option.caption)}</p><div><span>Objetivo<br><b>${esc(challenge.brief.goal)}</b></span><span>Público<br><b>${esc(challenge.brief.audience)}</b></span></div></div>` : email ? `<div class="email-campaign-preview"><small>ASSUNTO</small><h3>${esc(option.title)}</h3><div class="instagram-media content-photo ${option.style} ${contentVisualPack(client)} option-${option.imageSlot}"><i>${esc(option.format)}</i><div>${projectLogo(client, "instagram-brand")}<strong>${esc(option.visual)}</strong></div></div><p>${esc(option.caption)}</p><button>${esc(challenge.brief.action)}</button></div>` : `<div class="instagram-media content-photo ${option.style} ${contentVisualPack(client)} option-${option.imageSlot}"><i>${esc(option.format)}</i><div>${projectLogo(client, "instagram-brand")}<strong>${esc(option.visual)}</strong></div></div><div class="instagram-actions"><span>♡　◯　⌁</span><span>▱</span></div><div class="instagram-caption"><b>${esc(username)}</b> ${esc(option.caption)}</div><div class="instagram-meta">${challenge.mode.key === "meta" ? "Patrocinado · Saber mais" : challenge.mode.key === "influencer" ? "Parceria paga" : challenge.mode.key === "reel" ? "Vídeo curto · 15 s" : challenge.mode.key === "story" ? "Story · 24 h" : "Ver tradução · há 2 minutos"}</div>`)}<footer><button class="btn content-preview-back" data-action="content-preview-close">Ver outras opções</button><button class="btn content-preview-select" data-action="content-select" data-id="${client.id}" data-index="${preview.index}">Usar imagem e texto</button></footer></section></div>`;
}

function renderWindowLayer(appName) {
  const windowState = state.windows[appName];
  if (!windowState?.open || windowState.minimized) return "";
  const content = appName === "email" ? renderEmailApp() : appName === "whatsapp" ? renderWhatsAppApp() : renderProjectsApp();
  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1280;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 800;
  const compactWorkspace = IS_EMBEDDED || viewportWidth < 960 || viewportHeight < 720;
  const estimatedWidth = compactWorkspace ? Math.max(0, viewportWidth - 16) : Math.min(1100, Math.max(760, viewportWidth - 80));
  const estimatedHeight = compactWorkspace ? Math.max(0, viewportHeight - 120) : Math.max(500, viewportHeight - 164);
  const safeX = Math.max(8, Math.min(windowState.x, viewportWidth - estimatedWidth - 8));
  const safeY = Math.max(8, Math.min(windowState.y, viewportHeight - estimatedHeight - 104));
  return `<div class="window-layer ${windowState.maximized || compactWorkspace ? "is-maximized" : ""} ${compactWorkspace ? "is-compact-window" : ""} ${state.activeApp === appName ? "is-focused" : ""}" data-window="${appName}" style="--window-x:${safeX}px;--window-y:${safeY}px;z-index:${windowState.z}">${content}</div>`;
}

function renderDayReview() {
  const review = state.dayReview;
  if (!review) return "";
  const hasFeedback = review.items.length > 0;
  const hadActivity = review.activityCount > 0;
  const reviewTitle = hasFeedback ? "Antes de avançar…" : hadActivity ? "Dia concluído com sucesso" : "Dia encerrado sem atividade";
  const reviewDescription = hasFeedback ? "Reveja rapidamente as decisões e tarefas pendentes que podiam ter sido melhor geridas." : hadActivity ? "As suas decisões estiveram alinhadas com as melhores práticas." : "Não havia pontos negativos, mas também não registou respostas ou decisões neste dia.";
  return `<div class="day-review-backdrop"><section class="day-review-card">
    <header class="day-review-head"><div><span>FECHO DO DIA ${review.day}</span><h2>${reviewTitle}</h2><p>${reviewDescription}</p></div><div class="review-score ${hasFeedback ? "has-notes" : hadActivity ? "clean" : "neutral"}"><strong>${hasFeedback ? review.items.length : hadActivity ? "✓" : "—"}</strong><span>${hasFeedback ? review.items.length === 1 ? "ponto a rever" : "pontos a rever" : hadActivity ? "bom trabalho" : "sem atividade"}</span></div></header>
    <div class="day-review-items">${hasFeedback ? review.items.slice(0, 3).map(item => { const client = getClient(item.clientId); const unanswered = item.type === "unanswered"; return `<article class="review-item ${unanswered ? "review-unanswered" : ""}">${client ? clientAvatar(client, "review-avatar") : ""}<div class="review-copy"><div><strong>${esc(client?.company || "Decisão")}</strong><span>${esc(item.context)}</span></div><p class="review-choice"><b>${unanswered ? "O que aconteceu" : "A sua resposta"}</b>${unanswered ? esc(item.chosen) : `“${esc(item.chosen)}”`}</p><p class="review-tip"><b>${unanswered ? "Para a próxima" : "Experimente antes"}</b> ${esc(item.recommended)}</p><small>💡 ${esc(item.lesson)}</small></div></article>`; }).join("") : hadActivity ? `<div class="review-empty"><div>✓</div><strong>Boa gestão profissional</strong><p>Fez perguntas, protegeu o âmbito e deixou os próximos passos claros.</p></div>` : `<div class="review-empty review-neutral"><div>—</div><strong>Sem decisões para analisar</strong><p>Avançou o dia sem responder ou tomar decisões. Quando houver contactos, confirme se ficou algo pendente.</p></div>`}</div>
    ${review.items.length > 3 ? `<p class="review-more">+ ${review.items.length - 3} decisões ficam registadas no seu barómetro final.</p>` : ""}
    <footer><span>Este resumo orienta a aprendizagem e não atribui uma nota.</span><button class="btn review-continue" data-action="close-review">${review.finishAfter ? "Ver o meu barómetro" : `Continuar para o Dia ${state.day}`} <b>→</b></button></footer>
  </section></div>`;
}

function renderTutorial() {
  if (!state || state.tutorialStep < 0) return "";
  const steps = [
    { title:"Bem-vindo ao seu primeiro dia", text:"Vai gerir contactos de marketing, negociar projetos e acompanhar entregas. Tudo acontece neste ambiente de trabalho.", cue:"welcome", visual:`<div class="tutorial-desktop"><i></i><span>Dmail</span><i></i><span>Dsap</span><i></i><span>Projetos</span></div>` },
    { title:"Os clientes chegam por dois canais", text:"Abra o Dmail ou o Dsap quando surgir um aviso. Leia o pedido completo antes de escolher uma resposta.", cue:"apps", visual:`<div class="tutorial-apps"><span>✉<b>Dmail</b><small>Pedidos mais detalhados</small></span><span>●<b>Dsap</b><small>Conversas rápidas</small></span></div>` },
    { title:"Escolha a decisão profissional", text:"As opções descrevem a ação que vai tomar. O sistema transforma-a numa mensagem natural para o cliente. Responder ocupa 30 minutos.", cue:"decisions", visual:`<div class="tutorial-choice"><small>PEDIDO DO CLIENTE</small><p>Podemos acrescentar mais trabalho pelo mesmo valor?</p><button>Rever âmbito, prazo e valor</button></div>` },
    { title:"Use Tarefas antes de avançar", text:"Tarefas reúne respostas, materiais, revisões e entregas. Quando não existir trabalho pendente, o botão “Avançar tempo” fica em destaque.", cue:"task-center", visual:`<div class="tutorial-tasks"><b>Hoje</b><span><i>1</i> Responder ao cliente</span><span><i>2</i> Pedir fotografias</span><em>Depois, avance o tempo</em></div>` },
    { title:"Um acordo passa para Projetos", text:"Depois de fechar uma oportunidade, abra Projetos. Confirme o briefing, peça materiais em falta e acompanhe a próxima entrega.", cue:"projects", visual:`<div class="tutorial-pipeline"><span class="done">Acordo</span><span class="active">Materiais</span><span>Conteúdo</span><span>Aprovação</span></div>` },
    { title:"Monte conteúdos no estúdio", text:"Escolha separadamente imagem, texto, ação, público e formato. A pré-visualização muda em direto; todas as escolhas devem responder ao mesmo objetivo.", cue:"studio", visual:`<div class="tutorial-studio"><div><small>PUBLICAÇÃO</small><strong>A sua ideia ganha forma aqui</strong></div><ol><li>Imagem</li><li>Texto</li><li>CTA</li><li>Público</li></ol></div>` },
    { title:"Aprenda com cada dia", text:"O resumo diário mostra tarefas esquecidas e decisões a melhorar. No final, o Barómetro apresenta exemplos concretos e recomenda o que deve praticar.", cue:"barometer", visual:`<div class="tutorial-bars"><span><b style="width:82%"></b><em>Comunicação</em></span><span><b style="width:64%"></b><em>Planeamento</em></span><span><b style="width:73%"></b><em>Negociação</em></span></div>` }
  ];
  const step = steps[Math.min(state.tutorialStep, steps.length - 1)];
  return `<div class="tutorial-backdrop"><section class="tutorial-card tutorial-${step.cue}" role="dialog" aria-modal="true" aria-label="Tutorial do Cliente Zero"><header><div class="tutorial-progress">${steps.map((_, index) => `<i class="${index <= state.tutorialStep ? "active" : ""}"></i>`).join("")}</div><span class="tutorial-number">${String(state.tutorialStep + 1).padStart(2,"0")} / ${String(steps.length).padStart(2,"0")}</span></header><div class="tutorial-visual">${step.visual}</div><h2>${step.title}</h2><p>${step.text}</p><footer><button class="tutorial-skip" data-action="tutorial-skip">Ignorar tutorial</button><div>${state.tutorialStep > 0 ? `<button class="tutorial-back" data-action="tutorial-back">← Anterior</button>` : ""}<button class="tutorial-next" data-action="tutorial-next">${state.tutorialStep === steps.length - 1 ? "Começar a trabalhar" : "Seguinte"} <b>→</b></button></div></footer></section></div>`;
}

function closeTutorial() {
  state.tutorialStep = -1;
  sessionStore.setItem(TUTORIAL_KEY, "yes");
  save(); render();
}

function nextTutorialStep() {
  if (state.tutorialStep >= 6) return closeTutorial();
  state.tutorialStep++;
  save(); render();
}

function previousTutorialStep() {
  state.tutorialStep = Math.max(0, state.tutorialStep - 1);
  save(); render();
}

function openTutorial() {
  notificationsOpen = false;
  tasksOpen = false;
  agendaOpen = false;
  state.tutorialStep = 0;
  save(); render();
}

function pendingActionCount() {
  return state.clients.filter(client => {
    if (!client.visible) return false;
    if (state.currentEvent?.clientId === client.id) return true;
    if (client.status === "active" && !client.pending && client.waitingSince) return true;
    const delivery = client.contentDelivery;
    if (client.status !== "won") return false;
    const missingMaterials = clientDocuments(client).filter(item => !item.ready);
    if (missingMaterials.length) return missingMaterials.some(item => item.requestStatus !== "waiting");
    return delivery?.status === "ready" || (delivery?.status === "reviewed" && delivery.score !== "strong");
  }).length;
}

function renderDecisionSignal() {
  const signal = state.lastDecisionSignal;
  if (!signal) return "";
  const client = getClient(signal.clientId);
  return `<aside class="decision-signal ${signal.tone}" aria-live="polite">${client ? clientAvatar(client, "signal-avatar") : ""}<div><small>EFEITO DA DECISÃO</small><b>${esc(signal.title)}</b><span>${esc(signal.detail)}</span></div><button data-action="signal-close" aria-label="Fechar">×</button></aside>`;
}

function simpleClientStatus(client) {
  if (client.status === "won") {
    const delivery = client.contentDelivery;
    if (delivery?.status === "reviewed" && delivery.score === "strong") return "Conteúdo aprovado";
    if (delivery?.status === "waiting") return "Em aprovação";
    if (delivery?.attempts) return "Revisão pedida";
    return "Projeto fechado";
  }
  if (client.pending) return "A aguardar resposta";
  if (client.status === "lost") return "Oportunidade perdida";
  if (client.status === "declined") return "Oportunidade recusada";
  return client.waitingSince ? "Resposta necessária" : "Conversa em curso";
}

function renderSimpleMessages(client) {
  return `<div class="simple-thread" id="messages">${client.messages.map(message => `<article class="simple-message ${message.who}">${message.who === "client" ? clientAvatar(client, "simple-message-avatar") : `<span class="simple-message-avatar self">Você</span>`}<div><header><b>${message.who === "client" ? esc(client.person) : message.who === "system" ? "Sistema" : "Você"}</b><time>Dia ${message.day} · ${formatClock(message.minute)}</time></header><p>${esc(message.text)}</p></div></article>`).join("")}</div>`;
}

function renderSimpleConversation(client) {
  const tone = clientTone(client);
  return `<section class="simple-panel simple-conversation"><header class="simple-client-head">${clientAvatar(client, "simple-client-avatar")}<div><small>${client.channel === "email" ? "E-mail" : "Mensagem"} · ${esc(client.company)}</small><h2>${esc(client.person)}</h2><p>${esc(client.subject)}</p></div><span class="simple-client-status" style="--status-color:${tone.color}">${simpleClientStatus(client)}</span></header>${renderSimpleMessages(client)}${renderDecisionArea(client)}</section>`;
}

function renderSimpleBriefing(client) {
  const stage = conversationStage(client, Boolean(state.currentEvent?.clientId === client.id));
  if (client.status === "won") return `<section class="simple-panel simple-briefing"><div class="simple-section-title"><span>PROJETO</span><h2>${esc(client.company)}</h2><p>Tudo o que precisa para preparar a primeira entrega.</p></div>${renderProjectBrief(client)}${renderClientAssets(client)}${renderProjectCommercialTerms(client)}${renderProjectOperations(client)}<button class="btn simple-primary-action" data-action="simple-tab" data-tab="content">Preparar conteúdo →</button></section>`;
  return `<section class="simple-panel simple-briefing"><div class="simple-section-title"><span>BRIEFING EM CONSTRUÇÃO</span><h2>${esc(client.company)}</h2><p>O resumo ganha detalhe à medida que a conversa avança.</p></div><div class="simple-brief-grid"><article><small>PEDIDO</small><b>${esc(client.subject)}</b></article><article><small>CONTACTO</small><b>${esc(client.person)}</b><span>${client.channel === "email" ? "E-mail" : "Mensagem"}</span></article><article><small>ETAPA ATUAL</small><b>${esc(stage.label)}</b><span>${esc(stage.hint)}</span></article><article><small>ESTADO</small><b>${simpleClientStatus(client)}</b><span>Continue a conversa para confirmar objetivo, público e condições.</span></article></div><button class="btn simple-primary-action" data-action="simple-tab" data-tab="conversation">Continuar conversa →</button></section>`;
}

function renderSimpleContent(client) {
  if (client.status !== "won") return `<section class="simple-panel simple-empty-content"><span>03</span><h2>O conteúdo começa depois do acordo</h2><p>Conclua a conversa e confirme as condições do projeto. O briefing aprovado ficará disponível aqui.</p><button class="btn simple-primary-action" data-action="simple-tab" data-tab="conversation">Voltar à conversa</button></section>`;
  const missingMaterials = clientDocuments(client).some(item => !item.ready);
  return `<section class="simple-panel simple-content"><div class="simple-section-title"><span>CONTEÚDO</span><h2>Primeira entrega para ${esc(client.company)}</h2><p>Monte uma proposta coerente com o briefing. Cada imagem representa uma situação real da marca.</p></div>${missingMaterials ? renderClientAssets(client) : ""}${renderContentStudio(client)}</section>`;
}

function renderGame() {
  const clients = visibleClients();
  const selected = getClient(state.selected);
  const client = selected?.visible ? selected : clients[0];
  const actionCount = pendingActionCount();
  const resetArmed = Date.now() < resetConfirmUntil;
  if (!client) return `<div class="simple-workstation theme-${visualTheme} ${IS_EMBEDDED ? "is-embedded" : ""}"><header class="simple-topbar"><a class="simple-brand">${clienteZeroLogo()}</a><div class="simple-session"><span>Dia ${state.day}</span><b>${formatClock()}</b>${fullscreenButton("simple-fullscreen")}<button class="simple-reset ${resetArmed ? "armed" : ""}" data-action="reset-request">${resetArmed ? "Confirmar" : "Recomeçar"}</button></div></header><main class="simple-welcome"><span>PRIMEIRO CONTACTO</span><h1>Comece o dia de trabalho</h1><p>Avance 30 minutos para receber o primeiro pedido de um cliente.</p><button class="btn simple-continue" data-action="advance"><span>+30</span>Começar</button></main>${renderTutorial()}${fullscreenError ? `<div class="fullscreen-error">${esc(fullscreenError)}</div>` : ""}</div>`;
  const tabs = [
    { key:"conversation", label:"Conversa", number:"01" },
    { key:"briefing", label:"Briefing", number:"02" },
    { key:"content", label:"Conteúdo", number:"03" }
  ];
  const content = simpleWorkspaceTab === "briefing" ? renderSimpleBriefing(client) : simpleWorkspaceTab === "content" ? renderSimpleContent(client) : renderSimpleConversation(client);
  return `<div class="simple-workstation theme-${visualTheme} ${IS_EMBEDDED ? "is-embedded" : ""}">
    <header class="simple-topbar"><a class="simple-brand" aria-label="Cliente Zero">${clienteZeroLogo()}</a><div class="simple-session"><span>Dia ${state.day}</span><b>${formatClock()}</b>${fullscreenButton("simple-fullscreen")}<button class="simple-reset ${resetArmed ? "armed" : ""}" data-action="reset-request">${resetArmed ? "Confirmar" : "Recomeçar"}</button></div></header>
    <div class="simple-shell">
      <div class="mobile-client-picker"><label for="mobile-client">Clientes <span>${clients.length}</span></label><select id="mobile-client" aria-label="Escolher cliente">${clients.map(item => `<option value="${esc(item.id)}" ${item.id === client.id ? "selected" : ""}>${item.unread ? "● " : ""}${esc(item.company)} · ${simpleClientStatus(item)}</option>`).join("")}</select><small>Toque para ver todos os clientes</small></div><aside class="simple-clients"><header><span>CLIENTES</span><b>${clients.length}</b></header><div>${clients.map(item => `<button class="${item.id === client.id ? "active" : ""}" data-action="select" data-id="${item.id}">${clientAvatar(item, "simple-list-avatar")}<span><b>${esc(item.company)}</b><small>${simpleClientStatus(item)}</small></span>${item.unread ? `<i></i>` : ""}</button>`).join("")}</div></aside>
      <main class="simple-main"><nav class="simple-tabs" aria-label="Área de trabalho">${tabs.map(tab => `<button class="${simpleWorkspaceTab === tab.key ? "active" : ""}" data-action="simple-tab" data-tab="${tab.key}"><i>${tab.number}</i><span>${tab.label}</span>${tab.key === "content" && client.status !== "won" ? `<small>Bloqueado</small>` : ""}</button>`).join("")}</nav><div class="simple-stage">${content}</div></main>
    </div>
    <footer class="simple-controls ${actionCount ? "has-work" : "ready"}"><div><small>${actionCount ? `${actionCount} ${actionCount === 1 ? "tarefa pendente" : "tarefas pendentes"}` : "Tudo em dia"}</small><b>${actionCount ? "Veja o que precisa de resposta" : "Pode avançar a simulação"}</b></div><button class="btn simple-continue" data-action="advance"><span>+30</span>Avançar 30 minutos</button><button class="btn simple-end" data-action="end-day">${state.day >= state.config.totalDays ? "Ver resultados" : "Terminar dia"} →</button></footer>
    ${renderDayReview()}${renderTutorial()}${renderContentPreview()}${fullscreenError ? `<div class="fullscreen-error">${esc(fullscreenError)}</div>` : ""}
  </div>`;
}

function reportSkillSummary() {
  const ranked = Object.entries(skillNames).map(([key, label]) => ({ key, label, score:skillScore(state.skills[key]) })).sort((a, b) => b.score - a.score);
  return { strengths:ranked.slice(0, 3), improvements:[...ranked].sort((a, b) => a.score - b.score).slice(0, 3), all:ranked };
}

function reportStatusLabel(client) {
  if (client.status === "won") return "Projeto fechado";
  if (client.status === "lost") return "Oportunidade perdida";
  if (client.status === "not-closed") return "Não avançou";
  if (client.status === "declined") return "Recusado pelo formando";
  return "Por concluir";
}

function professionalEvidence() {
  const history = state.decisionHistory || [];
  const aligned = history.filter(item => item.isBest).length;
  const proposals = history.filter(item => item.context === "Proposta comercial");
  const alignedProposals = proposals.filter(item => item.isBest).length;
  const unanswered = state.dailyFeedback.filter(item => item.type === "unanswered").length;
  const revisions = state.clients.reduce((total, client) => total + Math.max(0, (client.contentDelivery?.attempts || 0) - 1), 0);
  return [
    { value:history.length ? `${aligned}/${history.length}` : "—", label:"decisões alinhadas", detail:history.length ? "Comparadas com a melhor prática de cada situação." : "Ainda sem decisões suficientes." },
    { value:proposals.length ? `${alignedProposals}/${proposals.length}` : "—", label:"propostas equilibradas", detail:proposals.length ? "Âmbito, prazo, valor e revisões avaliados em conjunto." : "Ainda sem propostas comerciais enviadas." },
    { value:String(unanswered), label:"respostas em falta", detail:unanswered ? "Dias terminados com clientes à espera." : "Os contactos receberam acompanhamento." },
    { value:String(revisions), label:"revisões de conteúdo", detail:revisions ? "Propostas corrigidas depois do feedback." : "Nenhuma revisão adicional registada." }
  ];
}

function skillPracticeAction(skill) {
  return ({
    discovery:"Faça duas perguntas concretas antes de apresentar uma solução.",
    communication:"Resuma o pedido e confirme o próximo passo numa frase.",
    scope:"Registe o que está incluído e o que exige uma nova proposta.",
    negotiation:"Troque prazo, âmbito ou recursos; não aceite tudo sem contrapartida.",
    planning:"Confirme materiais, responsável e data antes de começar.",
    boundaries:"Explique o impacto e proponha uma alternativa profissional."
  })[skill] || "Confirme o objetivo, as condições e o próximo passo antes de avançar.";
}

function barometerReviewCases() {
  const grouped = new Map();
  [...state.dailyFeedback].reverse().forEach(item => {
    const key = `${item.clientId || "general"}:${item.recommended || item.lesson || item.context}`;
    if (!grouped.has(key)) grouped.set(key, { ...item, repeats:1, days:[item.day] });
    else {
      const saved = grouped.get(key);
      saved.repeats += 1;
      if (!saved.days.includes(item.day)) saved.days.push(item.day);
    }
  });
  return [...grouped.values()].slice(0, 4).map(item => ({
    ...item,
    client:getClient(item.clientId),
    action:skillPracticeAction((state.decisionHistory || []).find(history => history.clientId === item.clientId && history.context === item.context)?.skill || "communication")
  }));
}

function renderBarometerCases(cases) {
  if (!cases.length) return `<article class="positive-insight"><b>Gestão consistente</b><p>Não ficaram decisões críticas por rever nesta sessão.</p><small>Experimente a experiência completa para enfrentar mais situações.</small></article>`;
  return cases.map(item => `<article class="barometer-case"><header><b>${esc(item.client?.company || item.context)}</b><span>${item.repeats > 1 ? `${item.repeats} ocorrências · dias ${item.days.slice().sort((a, b) => a - b).join(", ")}` : `Dia ${item.day}`}</span></header><p><small>O QUE ACONTECEU</small>${esc(item.chosen)}</p><p><small>UMA OPÇÃO MAIS SEGURA</small>${esc(item.recommended)}</p><footer><b>Próxima vez:</b> ${esc(item.action)}</footer></article>`).join("");
}

function startPractice(skill) {
  newGame("quick");
  state.practiceFocus = skillNames[skill] ? skill : null;
  state.tutorialStep = -1;
  save(); render();
}

function buildProfessionalReport() {
  const skills = reportSkillSummary();
  const won = state.clients.filter(client => client.status === "won").length;
  const projectCases = state.clients.filter(client => client.status === "won").map(client => {
    const challenge = contentChallengeFor(client);
    const assembled = assembledContent(client);
    const chosen = Object.values(assembled.selected).filter(Boolean).map(item => item.text);
    const lastLesson = [...state.dailyFeedback].reverse().find(item => item.clientId === client.id)?.lesson;
    return { client, challenge, chosen, lastLesson, status:client.contentDelivery?.score === "strong" ? "Conteúdo aprovado" : client.contentDelivery?.status === "waiting" ? "Em aprovação" : "Projeto em desenvolvimento" };
  });
  const lessons = [...new Set(state.dailyFeedback.map(item => item.lesson).filter(Boolean))].slice(0, 4);
  const date = new Date().toLocaleDateString("pt-PT", { day:"2-digit", month:"long", year:"numeric" });
  const caseStudies = projectCases.length ? `<div class="eyebrow">CASOS DE PROJETO</div>${projectCases.map(item => `<section class="panel" style="margin-top:12px"><h2>${esc(item.client.company)}</h2><p class="muted">${esc(item.status)}</p><p><b>Objetivo:</b> ${esc(item.challenge.brief.goal)}</p><p><b>Público:</b> ${esc(item.challenge.brief.audience)}</p><p><b>Entrega:</b> ${esc(item.challenge.mode.label)}</p><p><b>Composição:</b> ${item.chosen.length ? item.chosen.map(esc).join(" · ") : "Ainda sem conteúdo enviado"}</p><p><b>Aprendizagem:</b> ${esc(item.lastLesson || "Confirmar decisões, materiais e próximos passos antes de executar.")}</p></section>`).join("")}` : "";
  return `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório Cliente Zero</title><style>*{box-sizing:border-box}body{margin:0;background:#eee;color:#111;font:15px/1.55 Arial,sans-serif}.page{width:min(900px,calc(100% - 32px));margin:32px auto;padding:48px;background:#fff;border:1px solid #ddd;border-radius:24px}.brand{font-weight:900;letter-spacing:.12em}.eyebrow{margin-top:46px;color:#666;font-size:11px;font-weight:800;letter-spacing:.14em}h1{margin:8px 0 10px;font-size:48px;line-height:1}.lead{max-width:660px;color:#555;font-size:18px}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:30px 0}.metric,.panel{padding:18px;border:1px solid #ddd;border-radius:14px}.metric strong{display:block;font-size:28px}.metric span,.muted{color:#666;font-size:12px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.panel h2{margin:0 0 14px;font-size:17px}.skill{margin:12px 0}.skill header{display:flex;justify-content:space-between;font-size:12px}.bar{height:7px;margin-top:5px;overflow:hidden;border-radius:99px;background:#e6e6e2}.bar i{display:block;height:100%;background:#111}.client{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #eee}.client:last-child{border:0}.lessons li{margin:8px 0}.footer{margin-top:30px;padding-top:16px;border-top:1px solid #ddd;color:#666;font-size:11px}@media(max-width:650px){.page{margin:0;width:100%;padding:28px 20px;border:0;border-radius:0}.metrics,.grid{grid-template-columns:1fr}h1{font-size:38px}}@media print{body{background:#fff}.page{width:100%;margin:0;padding:24px;border:0;box-shadow:none}.no-print{display:none}}</style></head><body><main class="page"><div class="brand">C₀ &nbsp; CLIENTE ZERO</div><div class="eyebrow">BARÓMETRO PROFISSIONAL · ${date.toUpperCase()}</div><h1>Relatório da simulação</h1><p class="lead">Este relatório resume as decisões tomadas na experiência Cliente Zero. Serve como orientação para a entrada no mercado de trabalho e não atribui uma nota.</p><section class="metrics"><div class="metric"><strong>${won}/${state.clients.length}</strong><span>projetos fechados</span></div><div class="metric"><strong>${state.decisions}</strong><span>decisões tomadas</span></div><div class="metric"><strong>${state.eventsResolved}</strong><span>imprevistos resolvidos</span></div></section><section class="panel"><h2>Resumo comercial simulado</h2><p><b>Valor de negócios fechados:</b> ${formatEuro(commercialSummary().closed)} · <b>Propostas perdidas:</b> ${formatEuro(commercialSummary().lost)}</p><p><b>Taxa de conversão:</b> ${commercialSummary().conversion}% · <b>Contactos por recomendação:</b> ${commercialSummary().referrals}</p><small class="muted">Os valores correspondem às propostas comerciais enviadas, não a pagamentos reais. Oportunidades sem proposta não têm valor atribuído.</small></section><section class="panel" style="margin:12px 0"><h2>Avaliações dos clientes</h2><p class="muted">Feedback fictício baseado nas decisões da simulação.</p>${clientReviews().map(r=>`<article style="border-top:1px solid #eee;padding:12px 0"><b>${esc(r.client.person)} · ${esc(r.client.company)}</b><p style="color:#17623f;font-size:18px">${"★".repeat(r.rating)}${"☆".repeat(5-r.rating)} · ${r.rating}/5</p><b>${esc(r.title)}</b><p>${esc(r.body)}</p></article>`).join("")||"<p>Sem avaliações nesta sessão.</p>"}</section><section class="grid"><div class="panel"><h2>Oportunidades</h2>${state.clients.map(client => `<div class="client"><span><b>${esc(client.company)}</b><br><small class="muted">${esc(client.person)}</small></span><strong>${reportStatusLabel(client)}</strong></div>`).join("")}</div><div class="panel"><h2>Competências</h2>${skills.all.map(skill => `<div class="skill"><header><span>${skill.label}</span><b>${skill.score}%</b></header><div class="bar"><i style="width:${skill.score}%"></i></div></div>`).join("")}</div><div class="panel"><h2>Pontos fortes</h2><ul>${skills.strengths.map(skill => `<li><b>${skill.label}</b> · ${skill.score}%</li>`).join("")}</ul></div><div class="panel"><h2>Prioridades de melhoria</h2><ul>${skills.improvements.map(skill => `<li><b>${skill.label}</b> · ${skill.score}%</li>`).join("")}</ul></div></section>${caseStudies}${lessons.length ? `<section class="panel lessons" style="margin-top:12px"><h2>Recomendações para o próximo projeto</h2><ul>${lessons.map(lesson => `<li>${esc(lesson)}</li>`).join("")}</ul></section>` : ""}<p class="footer">MasterD Starter Kit · Cliente Zero · Experiência ${state.mode === "full" ? "completa" : "rápida"}</p><button class="no-print" onclick="window.print()">Imprimir ou guardar como PDF</button></main></body></html>`;
}

function downloadProfessionalReport() {
  const blob = new Blob([buildProfessionalReport()], { type:"text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cliente-zero-relatorio-${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderResults() {
  const won = state.clients.filter(client => client.status === "won").length;
  const lost = state.clients.filter(client => client.status === "lost").length;
  const notClosed = state.clients.filter(client => client.status === "not-closed").length;
  const declined = state.clients.filter(client => client.status === "declined").length;
  const pending = state.clients.length - won - lost - notClosed - declined;
  const skills = reportSkillSummary();
  const priority = skills.improvements[0];
  const reviewCases = barometerReviewCases();
  const proof = professionalEvidence();
  return `<div class="shell"><section class="results card"><div class="results-titlebar"><span><i></i><i></i><i></i></span><b>Cliente Zero · relatório da sessão</b></div><div class="eyebrow">Fim da simulação</div><h1>Barómetro Profissional</h1><p class="lead">Fechou ${won} de ${state.clients.length} oportunidades. O resultado combina decisões, organização do trabalho, tempo de resposta e capacidade de proteger o projeto.</p><div class="result-metrics"><article><strong>${won}/${state.clients.length}</strong><span>projetos fechados</span></article><article><strong>${state.decisions}</strong><span>decisões tomadas</span></article><article><strong>${state.eventsResolved}</strong><span>imprevistos resolvidos</span></article></div><section class="evidence-strip">${proof.map(item => `<article><strong>${item.value}</strong><span>${item.label}</span><small>${item.detail}</small></article>`).join("")}</section><div class="results-grid"><div class="result-panel"><h3>Clientes</h3>${state.clients.map(client => { const tone = clientTone(client); return `<div class="result-row result-client">${clientAvatar(client, "result-photo")}<span><b>${esc(client.person)}</b><small>${esc(client.company)}</small></span><strong style="color:${tone.color}">${tone.label}</strong></div>`; }).join("")}<div class="result-row"><span>Resumo</span><strong>${won} fechados · ${lost} perdidos · ${notClosed} não avançaram · ${declined} recusados${pending ? ` · ${pending} por fechar` : ""}</strong></div></div><div class="result-panel"><h3>Competências</h3>${skills.all.map(({ key, label, score }) => { const level = score >= 75 ? "Preparado" : score >= 55 ? "Bem encaminhado" : "Precisa de prática"; const color = score >= 75 ? "#2f9e65" : score >= 55 ? "#d8a51e" : "#df5a3c"; return `<div class="skillbar"><header><span>${label}</span><strong>${level}</strong></header><div class="track"><div class="fill" style="width:${score}%;background:${color}"></div></div></div>`; }).join("")}</div></div><section class="result-insights"><div><span>DECISÕES A REVER</span><h3>O que mais influenciou o resultado</h3>${renderBarometerCases(reviewCases)}</div><aside><span>PRATICAR A SEGUIR</span><strong>${esc(priority.label)}</strong><p>${esc(feedbackLessons[priority.key])}</p><small class="practice-action"><b>Na próxima conversa:</b> ${esc(skillPracticeAction(priority.key))}</small><button class="btn practice-button" data-action="practice" data-skill="${priority.key}">Treinar esta competência →</button></aside></section><div class="results-actions"><p class="notice">Este barómetro orienta a aprendizagem e não atribui uma nota.</p><div><button class="btn report-download" data-action="download-report">↓ Guardar relatório e casos</button><button class="btn btn-primary" data-action="reset">Jogar novamente</button></div></div></section></div>`;
}
