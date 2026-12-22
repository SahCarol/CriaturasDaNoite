// ============================================================
// BATMAN: CRIATURAS DA NOITE — RPG
// Quiz individual: P1 responde Batman, P2 responde Pontuação
// Fluxo robusto: fila única de perguntas com jogador marcado
// ============================================================

// ============================================================
// 1. ESTADO
// ============================================================

function createDefaultGame() {
  return {
    turnMode: "both",
    score: 0,
    lives: 3,
    quizCorrect: 0,
    chaptersDone: 0,
    p1: {
      name: "Bruce", house: "Wayne",
      hp: 100, maxHp: 100, mana: 100, maxMana: 100,
      xp: 0, level: 1, bravery: 0, intelligence: 0, empathy: 0, quizCorrect: 0
    },
    p2: {
      name: "Selina", house: "Kyle",
      hp: 100, maxHp: 100, mana: 100, maxMana: 100,
      xp: 0, level: 1, bravery: 0, intelligence: 0, empathy: 0, quizCorrect: 0
    },
    relationship: { friendship: 0, trust: 0, rivalry: 0, affinity: 0 },
    log: []
  };
}

var game = createDefaultGame();

// Fila única de perguntas: cada item tem { q, player }
var quizState = {
  queue: [],
  index: 0,
  next: "",
  timer: null,
  timeLeft: 20,
  locked: false,
  correct: 0,
  active: false
};

var voteState = {
  choices: [],
  votes: [],
  currentPlayer: "p1",
  scene: null
};

// ============================================================
// 2. UTILIDADES
// ============================================================

function getElement(id) { return document.getElementById(id); }
function setText(id, text) { var el = getElement(id); if (el) el.textContent = text; }
function setWidth(id, value) {
  var el = getElement(id); if (!el) return;
  var n = Number(value); if (isNaN(n)) n = 0;
  el.style.width = Math.max(0, Math.min(100, n)) + "%";
}
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function addLog(text) {
  game.log.push(String(text));
  if (game.log.length > 100) game.log.shift();
  updateLog();
}

function updateLog() {
  var log = getElement("log"); if (!log) return;
  log.innerHTML = "";
  for (var i = 0; i < game.log.length; i++) {
    var p = document.createElement("p");
    p.textContent = game.log[i];
    log.appendChild(p);
  }
  log.scrollTop = log.scrollHeight;
}

function replaceNames(text) {
  return String(text)
    .replace(/\{P1\}/g, game.p1.name)
    .replace(/\{P2\}/g, game.p2.name);
}

function renderNarrative(title, text) {
  var scene = getElement("scene"); if (!scene) return;
  scene.innerHTML = "";
  var h2 = document.createElement("h2");
  h2.textContent = replaceNames(title);
  scene.appendChild(h2);
  var paragraphs = String(text).split(/\n\s*\n/);
  for (var i = 0; i < paragraphs.length; i++) {
    var content = paragraphs[i].trim();
    if (!content) continue;
    var p = document.createElement("p");
    p.textContent = replaceNames(content);
    scene.appendChild(p);
  }
}

// ============================================================
// 3. UI
// ============================================================

function updateCharacterUI() {
  setText("p1Name", game.p1.name);
  setText("p2Name", game.p2.name);
  setText("p1House", game.p1.house);
  setText("p2House", game.p2.house);

  setText("p1HpText", game.p1.hp + " / " + game.p1.maxHp);
  setText("p2HpText", game.p2.hp + " / " + game.p2.maxHp);
  setText("p1ManaText", game.p1.mana + " / " + game.p1.maxMana);
  setText("p2ManaText", game.p2.mana + " / " + game.p2.maxMana);
  setText("p1XpText", String(game.p1.xp));
  setText("p2XpText", String(game.p2.xp));

  setWidth("p1Hp", game.p1.hp / game.p1.maxHp * 100);
  setWidth("p2Hp", game.p2.hp / game.p2.maxHp * 100);
  setWidth("p1Mana", game.p1.mana / game.p1.maxMana * 100);
  setWidth("p2Mana", game.p2.mana / game.p2.maxMana * 100);
  setWidth("p1Xp", game.p1.xp);
  setWidth("p2Xp", game.p2.xp);

  setText("p1Bravery", String(game.p1.bravery));
  setText("p1Intelligence", String(game.p1.intelligence));
  setText("p1Empathy", String(game.p1.empathy));
  setText("p2Bravery", String(game.p2.bravery));
  setText("p2Intelligence", String(game.p2.intelligence));
  setText("p2Empathy", String(game.p2.empathy));

  setText("friendship", String(game.relationship.friendship));
  setText("trust", String(game.relationship.trust));
  setText("rivalry", String(game.relationship.rivalry));
  setText("affinity", String(game.relationship.affinity));
  setText("score", String(game.score));

  updateTurnIndicator();
  updateActiveCard();
}

function updateTurnIndicator() {
  var tag = getElement("playerTag"); if (!tag) return;
  if (game.turnMode === "p1") tag.textContent = "✦ Vez de " + game.p1.name;
  else if (game.turnMode === "p2") tag.textContent = "✦ Vez de " + game.p2.name;
  else tag.textContent = "✦ Decisão conjunta";
}

function updateActiveCard() {
  var c1 = getElement("cardP1"), c2 = getElement("cardP2");
  if (!c1 || !c2) return;
  c1.classList.remove("active-turn");
  c2.classList.remove("active-turn");
  if (game.turnMode === "p1") c1.classList.add("active-turn");
  else if (game.turnMode === "p2") c2.classList.add("active-turn");
}

// ============================================================
// 4. ATRIBUTOS
// ============================================================

function gainXp(character, amount) {
  if (!amount) return;
  character.xp += amount;
  while (character.xp >= 100) {
    character.xp -= 100;
    character.level += 1;
    character.maxMana += 5; character.mana = character.maxMana;
    character.maxHp += 5; character.hp = character.maxHp;
    addLog(character.name + " alcançou o nível " + character.level + ".");
  }
  updateCharacterUI();
}

function changeAttribute(character, attribute, amount) {
  if (typeof character[attribute] !== "number") return;
  character[attribute] = Math.max(0, character[attribute] + amount);
  updateCharacterUI();
}

function changeRelationship(key, amount) {
  if (typeof game.relationship[key] !== "number") return;
  game.relationship[key] = Math.max(0, game.relationship[key] + amount);
  updateCharacterUI();
}

// ============================================================
// 5. CENAS (mesmas de antes — resumidas para não repetir)
// Cada cena tem quizAfter { set, next }
// ============================================================

var SCENES = {
  prologo: {
    chapter: "Prólogo", title: "A Fuga",
    art: "linear-gradient(135deg, #1a0a2e, #2d1b4e, #0a0a18)",
    text: "Gotham City. Noite. A mansão de sir Grant está silenciosa — exceto pelo sangue no chão.\n\nUma garota de cara de boneca, luvas baratas e olhos escuros acaba de matar o milionário. Ela pinta um símbolo vermelho na parede: o emblema dos Nightwalkers. A polícia cerca o quarteirão. Ela foge pelo porão, mas é capturada no gramado.\n\n\"Vocês me pegaram... por enquanto\", ela sorri por trás do cachecol.\n\n{P1} e {P2} testemunham tudo de longe. A gangue Nightwalkers acaba de fazer sua primeira vítima em Gotham.",
    quizAfter: { set: "simbolo", next: "telhados" },
    choices: [
      { text: "🦇 {P1}: Seguir a garota pelos telhados", next: "telhados", mode: "p1", effects: { xp: 10, attr: { character: "p1", name: "bravery", amount: 1 } } },
      { text: "🔍 {P2}: Investigar a cena do crime", next: "cena_crime", mode: "p2", effects: { xp: 10, attr: { character: "p2", name: "intelligence", amount: 1 } } },
      { text: "💬 Decidir juntos: qual caminho seguir?", next: "telhados", mode: "both" }
    ]
  },
  telhados: {
    chapter: "Prólogo", title: "Telhados de Gotham",
    art: "linear-gradient(135deg, #0a1a2e, #1a2a4e, #0a0a18)",
    text: "{P1} corre pelos telhados. A garota é rápida, mas {P1} conhece Gotham melhor que ninguém. Ela salta para um beco escuro.\n\nDescer agora pode ser uma armadilha, mas perder a pista pode custar vidas.",
    quizAfter: { set: "logica", next: "beco_confronto" },
    choices: [
      { text: "🦇 Saltar no beco e confrontar", next: "beco_confronto", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 2 } } },
      { text: "👁️ Observar de cima e anotar detalhes", next: "observar", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "intelligence", amount: 2 } } }
    ]
  },
  cena_crime: {
    chapter: "Prólogo", title: "A Cena do Crime",
    art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
    text: "{P2} desce até a mansão. O corpo de sir Grant está no chão, cercado por um círculo perfeito de sangue. Na parede, o símbolo dos Nightwalkers.\n\nNo bolso do corpo, um cartão: \"Gotham precisa de ___\". Uma frase incompleta. Um código de pontuação.",
    quizAfter: { set: "simbolo", next: "fotografar" },
    choices: [
      { text: "📸 Fotografar tudo", next: "fotografar", mode: "p2", effects: { xp: 10, attr: { character: "p2", name: "intelligence", amount: 1 } } },
      { text: "🔎 Procurar mais pistas no corpo", next: "pistas", mode: "p2", effects: { xp: 10, attr: { character: "p2", name: "empathy", amount: 1 } } }
    ]
  },
  beco_confronto: {
    chapter: "Prólogo", title: "Confronto no Beco",
    art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
    text: "{P1} salta no beco. A garota está encurralada. Ela ergue uma faca. \"Você não devia estar aqui, garoto rico.\"\n\nA voz é fria. Ela tem cara de boneca, mas os olhos são de quem já viu coisas demais.",
    quizAfter: { set: "estrategia", next: "mansao" },
    choices: [
      { text: "🥊 Lutar corpo a corpo", next: "luta", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 2 } } },
      { text: "💬 Tentar convencê-la a falar", next: "conversa", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "empathy", amount: 2 } } }
    ]
  },
  observar: {
    chapter: "Prólogo", title: "Observando de Cima",
    art: "linear-gradient(135deg, #1a1a0a, #2e2e1a, #0a0a18)",
    text: "{P1} se agacha no telhado. A garota tira o capuz por um instante. O rosto: jovem, talvez da mesma idade. Cabelo escuro, olhos grandes e cristalinos.\n\nEla olha para cima, como se sentisse a presença de {P1}. Depois desaparece na escuridão.",
    quizAfter: { set: "memoria", next: "desenhar" },
    choices: [
      { text: "📝 Voltar e desenhar o rosto", next: "desenhar", mode: "p1", effects: { xp: 10, attr: { character: "p1", name: "intelligence", amount: 1 } } },
      { text: "🦇 Seguir a direção que ela foi", next: "telhados", mode: "p1", effects: { xp: 10 } }
    ]
  },
  fotografar: {
    chapter: "Prólogo", title: "Fotografando a Cena",
    art: "linear-gradient(135deg, #1a0a1a, #3e1a3e, #0a0a18)",
    text: "{P2} tira fotos de cada ângulo. O símbolo na parede é estranho: uma mistura de letras e sinais de pontuação. \"Será que é um código?\"\n\nA polícia está chegando. {P2} precisa sair.",
    quizAfter: { set: "simbolo", next: "fuga_porao" },
    choices: [
      { text: "🏃 Fugir pela janela do porão", next: "fuga_porao", mode: "both", effects: { xp: 10 } },
      { text: "📞 Ligar para Alfred", next: "carro_fuga", mode: "p2", effects: { xp: 10, rel: { trust: 1 } } }
    ]
  },
  pistas: {
    chapter: "Prólogo", title: "Pistas no Corpo",
    art: "linear-gradient(135deg, #2e1a0a, #4e2e1a, #0a0a18)",
    text: "{P2} examina o corpo. Há uma marca estranha no pulso de sir Grant: um pequeno símbolo gravado, como um ponto de exclamação invertido.\n\nNo bolso, o cartão: \"Gotham precisa de ___\". {P2} guarda tudo.",
    quizAfter: { set: "memoria", next: "fuga_porao" },
    choices: [
      { text: "🏃 Sair antes que a polícia chegue", next: "fuga_porao", mode: "both", effects: { xp: 10 } },
      { text: "🔍 Procurar mais pistas", next: "cena_crime", mode: "p2", effects: { xp: 5 } }
    ]
  },
  fuga_porao: {
    chapter: "Prólogo", title: "Fuga pelo Porão",
    art: "linear-gradient(135deg, #0a1a0a, #1a2e1a, #0a0a18)",
    text: "Vocês descem até o porão e encontram a janela reprogramada que a Nightwalker usou. As travas estão destravadas.\n\nUm policial vê o movimento. \"Mãos ao alto!\"",
    quizAfter: { set: "logica", next: "rendicao" },
    choices: [
      { text: "🏃 Correr para o beco", next: "telhados", mode: "both", effects: { xp: 5 } },
      { text: "🙌 Se render e explicar", next: "rendicao", mode: "both", effects: { xp: 5, rel: { trust: 1 } } }
    ]
  },
  carro_fuga: {
    chapter: "Prólogo", title: "Fuga de Aston Martin",
    art: "linear-gradient(135deg, #0a0a0a, #1a1a1a, #2e2e2e)",
    text: "O Aston Martin preto-carvão surge na rua de trás. {P1} e {P2} pulam no banco. Alfred está ao volante.\n\n\"Patrão, o senhor está ferido?\" \"Só sujo, Alfred.\" O carro acelera e some na noite de Gotham.",
    quizAfter: { set: "estrategia", next: "mansao" },
    choices: [
      { text: "🏠 Voltar para a Mansão Wayne", next: "mansao", mode: "both", effects: { xp: 10 } },
      { text: "🕵️ Ir à Batcaverna", next: "batcaverna", mode: "both", effects: { xp: 10, attr: { character: "p1", name: "intelligence", amount: 1 } } }
    ]
  },
  rendicao: {
    chapter: "Prólogo", title: "Rendição",
    art: "linear-gradient(135deg, #1a1a1a, #2e2e2e, #0a0a18)",
    text: "Vocês erguem as mãos. \"Sou Bruce Wayne. Não sou o assassino.\" O policial reconhece o rosto. \"Sr. Wayne? O que está fazendo aqui?\"\n\nVocês explicam que ouviram gritos. Ele acredita. Por enquanto.",
    quizAfter: { set: "logica", next: "mansao" },
    choices: [
      { text: "🗣️ Contar o que viram", next: "contar_policia", mode: "both", effects: { xp: 10, rel: { trust: 2 } } },
      { text: "🏃 Pedir para sair e seguir investigando", next: "mansao", mode: "both", effects: { xp: 10 } }
    ]
  },
  mansao: {
    chapter: "Cap. 1", title: "Mansão Wayne — Aniversário",
    art: "linear-gradient(135deg, #1a1a2e, #2e2e4e, #0a0a18)",
    text: "É o aniversário de 18 anos de {P1}. Como sua mãe Martha fazia, {P1} organiza uma festa beneficente no Bellingham Hall. O dinheiro vai para o Fundo de Proteção Legal de Gotham.\n\nAlfred ajusta o colarinho de {P1}. \"O senhor é mesmo filho de Martha, organizando esse evento.\" {P1} fecha os olhos por um instante. \"Obrigado, Alfred.\"\n\nLucius Fox pediu que {P1} levasse o Aston Martin para a imprensa ver. A noite promete.",
    quizAfter: { set: "simbolo", next: "festa" },
    choices: [
      { text: "🚗 Dirigir o Aston Martin até a festa", next: "festa", mode: "p1", effects: { xp: 10, attr: { character: "p1", name: "bravery", amount: 1 } } },
      { text: "🧠 Estudar os arquivos da WayneTech antes", next: "hackear", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "intelligence", amount: 2 } } }
    ]
  },
  festa: {
    chapter: "Cap. 1", title: "A Festa Beneficente",
    art: "linear-gradient(135deg, #2e1a0a, #4e2e1a, #0a0a18)",
    text: "O Bellingham Hall está lotado. Paparazzi, empresários, políticos. {P1} sorri para as câmeras. {P2} observa de longe, encostada numa coluna.\n\nDe repente, um grito. Uma mulher aponta para a janela. Lá fora, um símbolo vermelho brilha no céu: o emblema dos Nightwalkers.\n\nA festa entra em pânico. {P1} e {P2} trocam um olhar. Eles estão aqui.",
    quizAfter: { set: "estrategia", next: "patrulha" },
    choices: [
      { text: "🦇 {P1}: Sair discretamente e investigar", next: "patrulha", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 2 } } },
      { text: "🔍 {P2}: Analisar o símbolo no céu", next: "simbolo_ceu", mode: "p2", effects: { xp: 15, attr: { character: "p2", name: "intelligence", amount: 2 } } }
    ]
  },
  simbolo_ceu: {
    chapter: "Cap. 1", title: "O Símbolo no Céu",
    art: "linear-gradient(135deg, #1a0a2e, #2e1a4e, #0a0a18)",
    text: "{P2} olha para o símbolo. Não é só um emblema: é uma sequência de sinais de pontuação. Ponto, vírgula, interrogação. Um código.\n\n\"Eles estão deixando mensagens\", {P2} sussurra. \"Cada assassinato é uma frase. E nós precisamos completar.\"",
    quizAfter: { set: "simbolo", next: "batcaverna" },
    choices: [
      { text: "🦇 Seguir para a Batcaverna", next: "batcaverna", mode: "both", effects: { xp: 10 } },
      { text: "🏃 Perseguir a figura no telhado", next: "patrulha", mode: "p2", effects: { xp: 10 } }
    ]
  },
  hackear: {
    chapter: "Cap. 2", title: "Hackeando a Polícia",
    art: "linear-gradient(135deg, #0a1a1a, #1a2e2e, #0a0a18)",
    text: "{P1} invade os registros do GCPD. Há três casos de assassinatos ligados aos Nightwalkers. Todos tinham algo em comum: as vítimas eram ricas, e todas receberam uma carta com uma frase incompleta antes de morrer.\n\n\"Gotham precisa de ___\", \"Você vai morrer ___\", \"Nós somos ___\". Cada lacuna é um sinal de pontuação.",
    quizAfter: { set: "deducao", next: "cartas" },
    choices: [
      { text: "📄 Ler as cartas", next: "cartas", mode: "both", effects: { xp: 10 } },
      { text: "🦇 Ir para a Batcaverna analisar", next: "batcaverna", mode: "both", effects: { xp: 10 } }
    ]
  },
  cartas: {
    chapter: "Cap. 2", title: "As Cartas",
    art: "linear-gradient(135deg, #1a0a0a, #2e1a1a, #0a0a18)",
    text: "As cartas têm frases incompletas. {P1} e {P2} percebem: cada lacuna é um sinal de pontuação. É um código que os Nightwalkers usam para se comunicar.\n\n\"Eles estão nos testando\", diz {P2}. \"Cada assassinato é uma pergunta. E nós precisamos responder.\"",
    quizAfter: { set: "simbolo", next: "lucius" },
    choices: [
      { text: "🦇 Ir para a Batcaverna", next: "batcaverna", mode: "both", effects: { xp: 10 } },
      { text: "📞 Chamar Lucius Fox", next: "lucius", mode: "both", effects: { xp: 10 } }
    ]
  },
  lucius: {
    chapter: "Cap. 3", title: "Lucius Fox",
    art: "linear-gradient(135deg, #1a1a0a, #2e2e1a, #0a0a18)",
    text: "Lucius Fox atende com sua voz calma. \"Bruce, são 3 da manhã.\" \"Lucius, preciso de acesso aos arquivos da WayneTech sobre os Nightwalkers.\"\n\nEle suspira. \"Você sabe que isso é ilegal, certo?\" \"Eu sei.\" \"Então vou fingir que não ouvi. Os arquivos estão no seu terminal.\"",
    quizAfter: { set: "estrategia", next: "arquivos" },
    choices: [
      { text: "💻 Pedir os arquivos", next: "arquivos", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "intelligence", amount: 1 } } },
      { text: "🦇 Pedir um upgrade no traje", next: "patrulha", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 1 } } }
    ]
  },
  arquivos: {
    chapter: "Cap. 3", title: "Arquivos da WayneTech",
    art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
    text: "Lucius envia os arquivos. Há um padrão: todos os Nightwalkers foram funcionários da WayneTech antes de serem demitidos.\n\nAlguém os recrutou por dentro. Alguém com acesso à empresa. {P1} sente um arrepio.",
    quizAfter: { set: "deducao", next: "dialogo_selina" },
    choices: [
      { text: "🦇 Investigar a WayneTech", next: "batcaverna", mode: "both", effects: { xp: 15 } },
      { text: "💬 Contar para {P2}", next: "dialogo_selina", mode: "p1", effects: { xp: 10, rel: { trust: 2 } } }
    ]
  },
  dialogo_selina: {
    chapter: "Cap. 3", title: "Conversa com {P2}",
    art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
    text: "\"Os Nightwalkers foram demitidos da WayneTech\", {P1} diz. {P2} franze a testa. \"Isso significa que alguém de dentro está por trás.\"\n\n\"Ou alguém que conhece a empresa por dentro.\" {P2} olha para {P1}. \"Você confia em mim?\" \"Estou começando a confiar.\"",
    quizAfter: { set: "memoria", next: "batcaverna" },
    choices: [
      { text: "🤝 Apertar a mão de {P2}", next: "batcaverna", mode: "both", effects: { xp: 10, rel: { friendship: 2, trust: 2, affinity: 1 } } },
      { text: "🦇 Continuar investigando sozinho", next: "batcaverna", mode: "p1", effects: { xp: 10, rel: { rivalry: 1 } } }
    ]
  },
  batcaverna: {
    chapter: "Cap. 6", title: "Batcaverna",
    art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
    text: "A Batcaverna é um labirinto de luzes azuis e telas. {P1} se senta na cadeira central. O supercomputador analisa os dados.\n\n\"Bruce, o símbolo é um código de pontuação. Cada sinal representa uma pista. Os Nightwalkers estão deixando mensagens para você.\"\n\n{P2} observa tudo, impressionada. \"Você realmente é o Batman.\"",
    quizAfter: { set: "simbolo", next: "patrulha" },
    choices: [
      { text: "🦇 Testar o traje e sair para patrulhar", next: "patrulha", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 2 } } },
      { text: "💬 Explicar tudo para {P2}", next: "explicar_selina", mode: "p1", effects: { xp: 10, rel: { trust: 2 } } }
    ]
  },
  explicar_selina: {
    chapter: "Cap. 6", title: "Explicando para {P2}",
    art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
    text: "\"Eu sou o Batman\", {P1} diz. {P2} não parece surpresa. \"Eu já sabia. O carro, a mansão, o jeito que você anda pelos telhados.\"\n\n\"E você? Quem é você?\" {P2} sorri. \"Selina Kyle. Ladra. Mas hoje, aliada.\"",
    quizAfter: { set: "estrategia", next: "patrulha" },
    choices: [
      { text: "🤝 Aceitar a aliança", next: "patrulha", mode: "both", effects: { xp: 15, rel: { friendship: 2, trust: 2, affinity: 2 } } },
      { text: "🦇 Sair sozinho para patrulhar", next: "patrulha", mode: "p1", effects: { xp: 10, rel: { rivalry: 2 } } }
    ]
  },
  patrulha: {
    chapter: "Cap. 11", title: "Patrulha Noturna",
    art: "linear-gradient(135deg, #0a0a2e, #1a1a4e, #0a0a18)",
    text: "{P1} veste o traje. A capa se abre como asas. Gotham está escura e úmida. Nos telhados, uma luz vermelha piscando: o símbolo dos Nightwalkers.\n\nÉ um convite. Ou uma armadilha. {P2} aparece ao lado. \"Vamos juntos?\"",
    quizAfter: { set: "estrategia", next: "armadilha" },
    choices: [
      { text: "🦇 Seguir o símbolo", next: "armadilha", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 2 } } },
      { text: "👁️ Observar de longe primeiro", next: "observar_patrulha", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "intelligence", amount: 2 } } }
    ]
  },
  observar_patrulha: {
    chapter: "Cap. 11", title: "Observando",
    art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
    text: "{P1} observa de longe. Há guardas armados. Não é uma armadilha simples. É uma emboscada.\n\n{P2} aponta para uma entrada lateral. \"Podemos entrar por ali.\" {P1} acena. \"Boa ideia.\"",
    quizAfter: { set: "memoria", next: "armadilha" },
    choices: [
      { text: "🦇 Atacar de surpresa", next: "armadilha", mode: "p1", effects: { xp: 15, attr: { character: "p1", name: "bravery", amount: 2 } } },
      { text: "🤝 Deixar {P2} liderar a entrada", next: "armadilha", mode: "p2", effects: { xp: 15, rel: { trust: 2, affinity: 1 } } }
    ]
  },
  armadilha: {
    chapter: "Cap. 16", title: "A Armadilha",
    art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
    text: "Vocês seguem o símbolo vermelho até uma fábrica abandonada. Lá dentro, dezenas de Nightwalkers estão reunidos. No centro, uma figura mascarada.\n\n\"Bruce Wayne. Que honra.\" A voz é familiar. \"Você não devia ter vindo sozinho.\"\n\nA figura tira a máscara. É alguém que {P1} conhece. Alguém da WayneTech.",
    quizAfter: { set: "final", next: "final_luta" },
    choices: [
      { text: "🦇 Lutar contra todos", next: "final_luta", mode: "p1", effects: { xp: 20, attr: { character: "p1", name: "bravery", amount: 3 } } },
      { text: "💬 Tentar negociar com o líder", next: "final_negociacao", mode: "both", effects: { xp: 20, rel: { trust: 2, affinity: 1 } } }
    ]
  },
  final_luta: {
    chapter: "Cap. 18", title: "Batalha Final",
    art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
    text: "{P1} luta como um demônio. Um a um, os Nightwalkers caem. O líder foge pela porta dos fundos.\n\n{P1} o persegue até o telhado. \"Você não pode vencer, Wayne. Gotham é nossa.\" \"Gotham é de todos\", {P1} responde. E salta.",
    choices: [
      { text: "🦇 Capturar o líder", next: "final_vitoria", mode: "both", effects: { xp: 25 } },
      { text: "💬 Deixá-lo falar e descobrir a verdade", next: "final_verdade", mode: "both", effects: { xp: 25, rel: { trust: 1 } } }
    ]
  },
  final_negociacao: {
    chapter: "Cap. 18", title: "Negociação",
    art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
    text: "\"Eu sei por que vocês fazem isso\", diz {P1}. \"Mas assassinato não é justiça. Deixem-me ajudar.\"\n\nO líder ri. \"Você é igual a eles, Wayne. Rico. Privilegiado.\" \"Não. Eu sou Bruce Wayne. E eu vou mudar Gotham.\"",
    choices: [
      { text: "🤝 Convencer o líder a se render", next: "final_vitoria", mode: "both", effects: { xp: 25, rel: { trust: 2 } } },
      { text: "🦇 Lutar quando ele recusar", next: "final_luta", mode: "both", effects: { xp: 20 } }
    ]
  },
  final_vitoria: {
    chapter: "Final", title: "Vitória",
    art: "linear-gradient(135deg, #0a2e0a, #1a4e1a, #0a0a18)",
    text: "Vocês derrotam o líder e entregam os Nightwalkers à polícia. Gotham está a salvo... por enquanto.\n\nAlfred sorri. \"Bem feito, patrão.\" {P1} olha para o céu. Os morcegos voam. \"Ainda há muito a fazer, Alfred.\"\n\n{P2} aparece ao lado. \"Então vamos fazer juntos.\"",
    isEnding: true, endingType: "win"
  },
  final_verdade: {
    chapter: "Final", title: "A Verdade",
    art: "linear-gradient(135deg, #1a1a2e, #2e2e4e, #0a0a18)",
    text: "O líder revela a verdade: os Nightwalkers são uma resposta à corrupção de Gotham. Vocês o deixam fugir, mas com uma promessa: \"Vou consertar Gotham. Sem assassinatos.\"\n\nEle desaparece. Vocês sabem que a luta continua.",
    isEnding: true, endingType: "neutral"
  },
  desenhar: {
    chapter: "Prólogo", title: "Desenhando o Rosto",
    art: "linear-gradient(135deg, #1a1a0a, #2e2e1a, #0a0a18)",
    text: "{P1} volta para a mansão e desenha o rosto da garota. Alfred olha por cima do ombro. \"Patrão, essa é a garota que a polícia procura.\"\n\n\"Ela não é a assassina. Eu sei.\"",
    quizAfter: { set: "memoria", next: "mansao" },
    choices: [
      { text: "🦇 Investigar mais", next: "mansao", mode: "both", effects: { xp: 10 } }
    ]
  },
  contar_policia: {
    chapter: "Prólogo", title: "Contando à Polícia",
    art: "linear-gradient(135deg, #1a1a2e, #2e2e4e, #0a0a18)",
    text: "Vocês contam o que viram. O policial anota. \"Sr. Wayne, isso é sério. Vamos investigar.\"\n\nVocês sabem que a polícia não vai longe. Precisam agir.",
    quizAfter: { set: "logica", next: "mansao" },
    choices: [
      { text: "🦇 Agir por conta própria", next: "mansao", mode: "both", effects: { xp: 10 } }
    ]
  },
  luta: {
    chapter: "Prólogo", title: "Luta no Beco",
    art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
    text: "{P1} bloqueia a facada com o antebraço. A garota é ágil, mas {P1} é treinado. Em três movimentos, ela está no chão.\n\n\"Quem é você?\" ela ri. \"Você vai descobrir. Todos vocês vão.\" Ela dispara uma granada de fumaça e some.",
    quizAfter: { set: "memoria", next: "pistas_beco" },
    choices: [
      { text: "🦇 Perseguir na fumaça", next: "telhados", mode: "p1", effects: { xp: 10 } },
      { text: "🔍 Procurar pistas no beco", next: "pistas_beco", mode: "both", effects: { xp: 10 } }
    ]
  },
  conversa: {
    chapter: "Prólogo", title: "Conversa no Beco",
    art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
    text: "\"Eu não sou seu inimigo\", diz {P1}. \"Os Nightwalkers matam ricos. Eu sou rico. Mas também sou de Gotham.\"\n\nEla hesita. \"Você não entende. Eles não matam por dinheiro. Eles matam por justiça.\" \"Justiça não é assassinato.\" Ela abaixa a faca.",
    quizAfter: { set: "estrategia", next: "dialogo" },
    choices: [
      { text: "💬 Continuar o diálogo", next: "dialogo", mode: "both", effects: { xp: 15, rel: { trust: 2, affinity: 1 } } },
      { text: "🦇 Deixá-la ir e seguir a pista", next: "telhados", mode: "both", effects: { xp: 10 } }
    ]
  },
  dialogo: {
    chapter: "Prólogo", title: "Diálogo",
    art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
    text: "Ela conta que os Nightwalkers são liderados por alguém que conhece Gotham por dentro. \"Ele tem acesso a tudo. Até à WayneTech.\"\n\nVocês sentem um arrepio. \"Quem é?\" \"Você vai descobrir.\" Ela some.",
    quizAfter: { set: "deducao", next: "batcaverna" },
    choices: [
      { text: "🦇 Investigar a WayneTech", next: "batcaverna", mode: "both", effects: { xp: 15 } }
    ]
  },
  pistas_beco: {
    chapter: "Prólogo", title: "Pistas no Beco",
    art: "linear-gradient(135deg, #1a0a1a, #2e1a2e, #0a0a18)",
    text: "No beco, vocês encontram um pedaço de papel amassado: \"O próximo será o prefeito. — N.\"\n\nA pressa é sua aliada.",
    quizAfter: { set: "deducao", next: "patrulha" },
    choices: [
      { text: "🏃 Correr para avisar o prefeito", next: "patrulha", mode: "both", effects: { xp: 10 } }
    ]
  }
};

// ============================================================
// 6. QUIZ — 1 BATMAN + 2 PONTUAÇÃO
// ============================================================

var QUIZ_SETS = {
  logica: [
    { type: "batman", q: "Qual é o nome verdadeiro do Batman?", options: ["Bruce Wayne", "Clark Kent", "Dick Grayson", "Barry Allen"], answer: "Bruce Wayne" },
    { type: "pontuacao", q: "Qual sinal completa: 'Você vai à escola hoje ___'", options: [".", "?", "!", ","], answer: "?" },
    { type: "pontuacao", q: "Qual sinal completa: 'Que dia lindo ___'", options: ["?", "!", ",", ":"], answer: "!" }
  ],
  simbolo: [
    { type: "batman", q: "Qual é o nome da gangue do livro?", options: ["Nightwalkers", "Jokers", "Penguins", "Riddlers"], answer: "Nightwalkers" },
    { type: "pontuacao", q: "Qual sinal indica pergunta?", options: ["?", "!", ".", ","], answer: "?" },
    { type: "pontuacao", q: "Qual sinal introduz uma explicação?", options: [":", ";", ",", "?"], answer: ":" }
  ],
  estrategia: [
    { type: "batman", q: "Qual é a cidade do Batman?", options: ["Gotham", "Metrópolis", "Central City", "Star City"], answer: "Gotham" },
    { type: "pontuacao", q: "Em 'Comprei maçãs ___ peras e uvas', qual sinal usar?", options: [",", ".", "!", ";"], answer: "," },
    { type: "pontuacao", q: "Qual sinal completa 'Cuidado ___'?", options: ["!", "?", ".", ","], answer: "!" }
  ],
  memoria: [
    { type: "batman", q: "Quem é a autora do livro 'Criaturas da Noite'?", options: ["Marie Lu", "J.K. Rowling", "Suzanne Collins", "Veronica Roth"], answer: "Marie Lu" },
    { type: "pontuacao", q: "Qual sinal completa 'Ela perguntou ___ \"Você vem?\"'", options: [":", ",", ";", "."], answer: ":" },
    { type: "pontuacao", q: "Qual sinal completa 'Não sei se vou ___ talvez fique'", options: [";", ":", ".", "!"], answer: ";" }
  ],
  deducao: [
    { type: "batman", q: "Quem é o mordomo de Bruce Wayne?", options: ["Alfred Pennyworth", "Lucius Fox", "James Gordon", "Harvey Dent"], answer: "Alfred Pennyworth" },
    { type: "pontuacao", q: "Qual sinal completa 'O resultado foi ___ 10 pontos'", options: [":", ";", ",", "?"], answer: ":" },
    { type: "pontuacao", q: "Qual sinal completa 'Fiquei em silêncio ___ pensando'", options: [",", ".", "!", ":"], answer: "," }
  ],
  final: [
    { type: "batman", q: "Qual é o nome do carro de Bruce Wayne no livro?", options: ["Aston Martin", "Batmóvel", "Ferrari", "Lamborghini"], answer: "Aston Martin" },
    { type: "pontuacao", q: "Qual sinal completa 'Você não devia ter vindo ___'", options: ["!", "?", ",", "."], answer: "!" },
    { type: "pontuacao", q: "Qual sinal completa 'Gotham é nossa ___'", options: [".", "?", "!", ","], answer: "." }
  ]
};

// ============================================================
// 7. FLUXO
// ============================================================

function showScreen(id) {
  var screens = document.querySelectorAll(".screen");
  for (var i = 0; i < screens.length; i++) screens[i].classList.remove("active");
  var el = getElement(id);
  if (el) el.classList.add("active");
}

function startGame() {
  var n1 = getElement("inputP1").value.trim() || "Bruce";
  var n2 = getElement("inputP2").value.trim() || "Selina";

  game = createDefaultGame();
  game.p1.name = n1;
  game.p2.name = n2;

  addLog("História iniciada. " + n1 + " e " + n2 + " entram em Gotham.");
  showScreen("story-screen");
  renderScene("prologo");
}

function renderScene(sceneId) {
  var scene = SCENES[sceneId];
  if (!scene) { addLog("Cena não encontrada: " + sceneId); return; }

  if (scene.isEnding) return endGame(scene.endingType);

  setText("chapterTag", scene.chapter || "História");
  var art = getElement("scene-art");
  if (art) art.style.background = scene.art || "linear-gradient(135deg, #1a0a2e, #2d1b4e, #0a0a18)";

  renderNarrative(scene.title, scene.text);

  var choicesEl = getElement("choices");
  choicesEl.innerHTML = "";

  scene.choices.forEach(function (choice) {
    var btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.textContent = replaceNames(choice.text);
    btn.addEventListener("click", function () {
      if (choice.mode === "both" && scene.choices.length > 1) {
        startVoting(scene, choice);
      } else {
        applyChoice(choice, scene);
      }
    });
    choicesEl.appendChild(btn);
  });

  updateCharacterUI();
}

// ============================================================
// 8. VOTAÇÃO + DESEMPATE
// ============================================================

function startVoting(scene, firstChoice) {
  voteState.choices = scene.choices.filter(function (c) { return c.mode === "both"; });
  if (voteState.choices.length <= 1) {
    return applyChoice(firstChoice, scene);
  }

  voteState.choices = voteState.choices.slice().sort(function () { return Math.random() - 0.5; });
  voteState.votes = [];
  voteState.currentPlayer = "p1";
  voteState.scene = scene;

  showScreen("vote-screen");
  renderVote();
}

function renderVote() {
  setText("vote-title", "Decisão conjunta — " + game[voteState.currentPlayer].name + " vota");
  setText("vote-text", "Escolha uma opção. Depois será a vez de " +
    game[voteState.currentPlayer === "p1" ? "p2" : "p1"].name + ".");

  var optsEl = getElement("vote-options");
  optsEl.innerHTML = "";
  var fb = getElement("vote-feedback");
  fb.textContent = "";
  fb.className = "vote-feedback";

  voteState.choices.forEach(function (choice, idx) {
    var btn = document.createElement("button");
    btn.className = "vote-btn";
    btn.textContent = replaceNames(choice.text);
    btn.addEventListener("click", function () {
      voteState.votes.push({ player: voteState.currentPlayer, choiceIndex: idx });
      if (voteState.currentPlayer === "p1") {
        voteState.currentPlayer = "p2";
        renderVote();
      } else {
        resolveVotes();
      }
    });
    optsEl.appendChild(btn);
  });
}

function resolveVotes() {
  var v1 = voteState.votes.find(function (v) { return v.player === "p1"; });
  var v2 = voteState.votes.find(function (v) { return v.player === "p2"; });

  if (v1.choiceIndex === v2.choiceIndex) {
    var chosen = voteState.choices[v1.choiceIndex];
    addLog("Votação conjunta: unânime — " + replaceNames(chosen.text));
    applyChoice(chosen, voteState.scene);
  } else {
    addLog("Votação conjunta: empate! Entrando no desempate.");
    startTieBreak();
  }
}

function startTieBreak() {
  showScreen("tie-screen");
  setText("tie-title", "⚖️ Empate!");
  setText("tie-text", "Vocês votaram em opções diferentes. Para desempatar, escolham juntos:");

  var optsEl = getElement("tie-options");
  optsEl.innerHTML = "";

  voteState.votes.forEach(function (vote) {
    var choice = voteState.choices[vote.choiceIndex];
    var btn = document.createElement("button");
    btn.className = "tie-btn";
    btn.textContent = "🗳️ " + replaceNames(choice.text) + " (voto de " + game[vote.player].name + ")";
    btn.addEventListener("click", function () {
      addLog("Desempate manual: " + replaceNames(choice.text));
      applyChoice(choice, voteState.scene);
    });
    optsEl.appendChild(btn);
  });

  var randomBtn = document.createElement("button");
  randomBtn.className = "tie-btn";
  randomBtn.textContent = "🎲 Deixar o destino decidir (aleatório)";
  randomBtn.addEventListener("click", function () {
    var pick = voteState.choices[Math.floor(Math.random() * voteState.choices.length)];
    addLog("Desempate aleatório: " + replaceNames(pick.text));
    applyChoice(pick, voteState.scene);
  });
  optsEl.appendChild(randomBtn);
}

// ============================================================
// 9. APLICAR ESCOLHA + QUIZ
// ============================================================

function applyChoice(choice, scene) {
  game.chaptersDone++;
  game.score += 5;

  if (choice.mode) game.turnMode = choice.mode;

  if (choice.effects) {
    var fx = choice.effects;
    if (fx.xp) { gainXp(game.p1, fx.xp); gainXp(game.p2, fx.xp); }
    if (fx.attr) {
      var c = game[fx.attr.character];
      if (c) changeAttribute(c, fx.attr.name, fx.attr.amount);
    }
    if (fx.rel) {
      Object.keys(fx.rel).forEach(function (k) { changeRelationship(k, fx.rel[k]); });
    }
  }

  addLog("Escolha: " + replaceNames(choice.text));
  updateCharacterUI();

  if (scene && scene.quizAfter) {
    startQuiz(scene.quizAfter.set, scene.quizAfter.next);
  } else {
    renderScene(choice.next);
  }
}

// ============================================================
// 10. QUIZ INDIVIDUAL — fila única com jogador marcado
// P1 responde Batman, P2 responde Pontuação
// ============================================================

function startQuiz(setName, nextScene) {
  var set = QUIZ_SETS[setName];
  if (!set) return renderScene(nextScene);

  var batmanQs = set.filter(function (q) { return q.type === "batman"; });
  var pontuacaoQs = set.filter(function (q) { return q.type === "pontuacao"; });

  // Monta fila: primeiro Batman (P1), depois Pontuação (P2)
  var queue = [];
  batmanQs.forEach(function (q) { queue.push({ q: q, player: "p1" }); });
  pontuacaoQs.forEach(function (q) { queue.push({ q: q, player: "p2" }); });

  quizState.queue = queue;
  quizState.index = 0;
  quizState.next = nextScene;
  quizState.correct = 0;
  quizState.active = true;

  showScreen("quiz-screen");
  renderQuizQuestion();
}

function renderQuizQuestion() {
  if (quizState.index >= quizState.queue.length) return finishQuiz();

  var item = quizState.queue[quizState.index];
  var q = item.q;
  var playerId = item.player;
  var player = game[playerId];

  quizState.locked = false;
  quizState.timeLeft = 20;

  setText("quiz-player", "🎮 Vez de " + player.name + " — " + (q.type === "batman" ? "🦇 Batman" : "✍️ Pontuação"));
  setText("quiz-progress", "Pergunta " + (quizState.index + 1) + " de " + quizState.queue.length);
  setText("quiz-question", replaceNames(q.q));

  var fb = getElement("quiz-feedback");
  fb.textContent = "";
  fb.className = "quiz-feedback";
  setText("quiz-timer", quizState.timeLeft);

  var opts = getElement("quiz-options");
  opts.innerHTML = "";

  var shuffled = q.options.slice().sort(function () { return Math.random() - 0.5; });

  shuffled.forEach(function (opt) {
    var btn = document.createElement("button");
    btn.className = "quiz-opt";
    btn.textContent = opt;
    btn.addEventListener("click", function () { handleQuizAnswer(btn, opt, q, playerId); });
    opts.appendChild(btn);
  });

  clearInterval(quizState.timer);
  quizState.timer = setInterval(function () {
    quizState.timeLeft--;
    setText("quiz-timer", quizState.timeLeft);
    if (quizState.timeLeft <= 0) {
      clearInterval(quizState.timer);
      handleQuizTimeout(q, playerId);
    }
  }, 1000);
}

function handleQuizAnswer(btn, choice, q, playerId) {
  if (quizState.locked) return;
  quizState.locked = true;
  clearInterval(quizState.timer);

  var player = game[playerId];
  var isCorrect = choice === q.answer;
  var fb = getElement("quiz-feedback");

  if (isCorrect) {
    game.score += 15;
    game.quizCorrect++;
    quizState.correct++;
    player.quizCorrect++;
    btn.classList.add("correct");
    fb.textContent = "✅ Correto! +15 pontos para " + player.name;
    fb.className = "quiz-feedback ok";
    gainXp(player, 10);
  } else {
    game.lives--;
    btn.classList.add("wrong");
    Array.prototype.forEach.call(getElement("quiz-options").children, function (b) {
      if (b.textContent === q.answer) b.classList.add("correct");
    });
    fb.textContent = "❌ Errado! A resposta era \"" + q.answer + "\"";
    fb.className = "quiz-feedback err";
  }

  updateCharacterUI();

  if (game.lives <= 0) {
    setTimeout(function () { endGame("lose"); }, 1200);
    return;
  }

  setTimeout(function () {
    quizState.index++;
    renderQuizQuestion();
  }, 1400);
}

function handleQuizTimeout(q, playerId) {
  if (quizState.locked) return;
  quizState.locked = true;
  game.lives--;
  updateCharacterUI();

  Array.prototype.forEach.call(getElement("quiz-options").children, function (b) {
    if (b.textContent === q.answer) b.classList.add("correct");
  });

  var fb = getElement("quiz-feedback");
  fb.textContent = "⏰ Tempo esgotado! A resposta era \"" + q.answer + "\"";
  fb.className = "quiz-feedback err";

  if (game.lives <= 0) {
    setTimeout(function () { endGame("lose"); }, 1200);
    return;
  }

  setTimeout(function () {
    quizState.index++;
    renderQuizQuestion();
  }, 1400);
}

function finishQuiz() {
  clearInterval(quizState.timer);
  quizState.active = false;

  addLog("Quiz concluído: " + quizState.correct + " acerto(s).");
  game.score += quizState.correct * 5;
  updateCharacterUI();

  // Próxima cena
  var next = quizState.next;
  quizState.next = "";
  renderScene(next);
}

// ============================================================
// 11. FIM DE JOGO
// ============================================================

function endGame(type) {
  clearInterval(quizState.timer);
  quizState.active = false;
  showScreen("end-screen");

  setText("final-score", String(game.score));
  setText("final-chapters", String(game.chaptersDone));
  setText("final-quiz", String(game.quizCorrect));
  setText("final-lives", String(Math.max(0, game.lives)));

  if (type === "lose") {
    setText("end-title", "💀 GOTHAM PERDIDA");
    setText("end-text", "As Nightwalkers venceram. Mas Bruce Wayne nunca desiste. Tente novamente e mude o destino de Gotham.");
  } else if (type === "win") {
    setText("end-title", "🦇 VITÓRIA EM GOTHAM");
    setText("end-text", "Vocês derrotaram os Nightwalkers e salvaram Gotham. Bruce Wayne provou que a mente é a maior arma. Parabéns!");
  } else {
    setText("end-title", "🌃 A VERDADE REVELADA");
    setText("end-text", "Vocês descobriram a verdade por trás dos Nightwalkers. Gotham ainda precisa de vocês. A luta continua.");
  }
}

// ============================================================
// 12. INIT
// ============================================================

function init() {
  updateCharacterUI();
  updateLog();

  var startBtn = getElement("start-btn");
  if (startBtn) startBtn.addEventListener("click", startGame);

  var restartBtn = getElement("restart-btn");
  if (restartBtn) restartBtn.addEventListener("click", startGame);
}

init();
