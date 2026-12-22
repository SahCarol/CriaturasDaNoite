// ============================================================
// BATMAN: CRIATURAS DA NOITE — RPG
// Versão blindada: sem timers, sem votação, quiz 100% manual
// ============================================================
(function () {
  "use strict";

  // ---------- DEBUG VISÍVEL ----------
  function showError(msg) {
    var panel = document.getElementById("debug-panel");
    var text = document.getElementById("debug-text");
    if (panel) panel.style.display = "block";
    if (text) text.textContent = msg;
  }

  window.onerror = function (msg, url, line) {
    showError(msg + " (linha " + line + ")");
  };

  // ---------- ESTADO ----------
  function createDefaultGame() {
    return {
      turnMode: "both",
      score: 0,
      lives: 3,
      quizCorrect: 0,
      chaptersDone: 0,
      p1: { name: "Bruce", house: "Wayne", hp: 100, maxHp: 100, mana: 100, maxMana: 100, xp: 0, level: 1, bravery: 0, intelligence: 0, empathy: 0 },
      p2: { name: "Selina", house: "Kyle", hp: 100, maxHp: 100, mana: 100, maxMana: 100, xp: 0, level: 1, bravery: 0, intelligence: 0, empathy: 0 },
      relationship: { friendship: 0, trust: 0, rivalry: 0, affinity: 0 },
      log: []
    };
  }

  var game = createDefaultGame();
  var quizState = { queue: [], index: 0, next: "", correct: 0, locked: false };

  function $(id) { return document.getElementById(id); }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function setWidth(id, val) { var el = $(id); if (el) el.style.width = Math.max(0, Math.min(100, Number(val) || 0)) + "%"; }
  function replaceNames(t) {
    return String(t).replace(/\{P1\}/g, game.p1.name).replace(/\{P2\}/g, game.p2.name);
  }

  function addLog(t) {
    game.log.push(String(t));
    if (game.log.length > 100) game.log.shift();
    var log = $("log");
    if (!log) return;
    log.innerHTML = "";
    for (var i = 0; i < game.log.length; i++) {
      var p = document.createElement("p");
      p.textContent = game.log[i];
      log.appendChild(p);
    }
    log.scrollTop = log.scrollHeight;
  }

  // ---------- UI ----------
  function updateUI() {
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

    var tag = $("playerTag");
    if (tag) {
      if (game.turnMode === "p1") tag.textContent = "✦ Vez de " + game.p1.name;
      else if (game.turnMode === "p2") tag.textContent = "✦ Vez de " + game.p2.name;
      else tag.textContent = "✦ Decisão conjunta";
    }

    var c1 = $("cardP1"), c2 = $("cardP2");
    if (c1 && c2) {
      c1.classList.remove("active-turn");
      c2.classList.remove("active-turn");
      if (game.turnMode === "p1") c1.classList.add("active-turn");
      else if (game.turnMode === "p2") c2.classList.add("active-turn");
    }
  }

  function showScreen(id) {
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) screens[i].classList.remove("active");
    var el = $(id);
    if (el) el.classList.add("active");
  }

  function gainXp(ch, amt) {
    if (!amt) return;
    ch.xp += amt;
    while (ch.xp >= 100) {
      ch.xp -= 100;
      ch.level++;
      ch.maxMana += 5;
      ch.mana = ch.maxMana;
      ch.maxHp += 5;
      ch.hp = ch.maxHp;
      addLog(ch.name + " subiu para o nível " + ch.level + "!");
    }
    updateUI();
  }

  // ---------- CENAS ----------
  var SCENES = {
    prologo: {
      chapter: "Prólogo", title: "A Fuga", art: "linear-gradient(135deg, #1a0a2e, #2d1b4e, #0a0a18)",
      text: "Gotham City. Noite. A mansão de sir Grant está silenciosa — exceto pelo sangue no chão.\n\nUma garota de cara de boneca acaba de matar o milionário e pinta o símbolo dos Nightwalkers na parede.\n\n{P1} e {P2} testemunham tudo de longe.",
      quizAfter: { set: "simbolo", next: "telhados" },
      choices: [
        { text: "🦇 {P1}: Seguir a garota pelos telhados", next: "telhados", mode: "p1", effects: { xp: 10, attr: { c: "p1", n: "bravery", v: 1 } } },
        { text: "🔍 {P2}: Investigar a cena do crime", next: "cena_crime", mode: "p2", effects: { xp: 10, attr: { c: "p2", n: "intelligence", v: 1 } } },
        { text: "💬 Decidir juntos: qual caminho seguir?", next: "telhados", mode: "both" }
      ]
    },
    telhados: {
      chapter: "Prólogo", title: "Telhados de Gotham", art: "linear-gradient(135deg, #0a1a2e, #1a2a4e, #0a0a18)",
      text: "{P1} corre pelos telhados. A garota salta para um beco escuro.\n\nDescer agora pode ser uma armadilha.",
      quizAfter: { set: "logica", next: "beco_confronto" },
      choices: [
        { text: "🦇 Saltar no beco e confrontar", next: "beco_confronto", mode: "p1", effects: { xp: 15, attr: { c: "p1", n: "bravery", v: 2 } } },
        { text: "👁️ Observar de cima", next: "observar", mode: "p1", effects: { xp: 15, attr: { c: "p1", n: "intelligence", v: 2 } } }
      ]
    },
    cena_crime: {
      chapter: "Prólogo", title: "A Cena do Crime", art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
      text: "{P2} desce até a mansão. No bolso do corpo, um cartão: \"Gotham precisa de ___\". Um código de pontuação.",
      quizAfter: { set: "simbolo", next: "fotografar" },
      choices: [
        { text: "📸 Fotografar tudo", next: "fotografar", mode: "p2", effects: { xp: 10, attr: { c: "p2", n: "intelligence", v: 1 } } },
        { text: "🔎 Procurar mais pistas", next: "pistas", mode: "p2", effects: { xp: 10, attr: { c: "p2", n: "empathy", v: 1 } } }
      ]
    },
    beco_confronto: {
      chapter: "Prólogo", title: "Confronto no Beco", art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
      text: "{P1} salta no beco. A garota ergue uma faca. \"Você não devia estar aqui, garoto rico.\"",
      quizAfter: { set: "estrategia", next: "mansao" },
      choices: [
        { text: "🥊 Lutar corpo a corpo", next: "luta", mode: "p1", effects: { xp: 15, attr: { c: "p1", n: "bravery", v: 2 } } },
        { text: "💬 Tentar convencê-la", next: "conversa", mode: "p1", effects: { xp: 15, attr: { c: "p1", n: "empathy", v: 2 } } }
      ]
    },
    observar: {
      chapter: "Prólogo", title: "Observando de Cima", art: "linear-gradient(135deg, #1a1a0a, #2e2e1a, #0a0a18)",
      text: "{P1} vê o rosto da garota: jovem, talvez da mesma idade. Ela desaparece na escuridão.",
      quizAfter: { set: "memoria", next: "desenhar" },
      choices: [
        { text: "📝 Voltar e desenhar o rosto", next: "desenhar", mode: "p1", effects: { xp: 10 } }
      ]
    },
    fotografar: {
      chapter: "Prólogo", title: "Fotografando a Cena", art: "linear-gradient(135deg, #1a0a1a, #3e1a3e, #0a0a18)",
      text: "{P2} tira fotos. O símbolo na parede é um código de pontuação. A polícia está chegando.",
      quizAfter: { set: "simbolo", next: "fuga_porao" },
      choices: [
        { text: "🏃 Fugir pela janela do porão", next: "fuga_porao", mode: "both", effects: { xp: 10 } }
      ]
    },
    pistas: {
      chapter: "Prólogo", title: "Pistas no Corpo", art: "linear-gradient(135deg, #2e1a0a, #4e2e1a, #0a0a18)",
      text: "{P2} encontra uma marca no pulso da vítima e o cartão incompleto.",
      quizAfter: { set: "memoria", next: "fuga_porao" },
      choices: [
        { text: "🏃 Sair antes que a polícia chegue", next: "fuga_porao", mode: "both", effects: { xp: 10 } }
      ]
    },
    fuga_porao: {
      chapter: "Prólogo", title: "Fuga pelo Porão", art: "linear-gradient(135deg, #0a1a0a, #1a2e1a, #0a0a18)",
      text: "Vocês encontram a janela reprogramada. Um policial vê o movimento: \"Mãos ao alto!\"",
      quizAfter: { set: "logica", next: "rendicao" },
      choices: [
        { text: "🏃 Correr para o beco", next: "telhados", mode: "both", effects: { xp: 5 } },
        { text: "🙌 Se render e explicar", next: "rendicao", mode: "both", effects: { xp: 5, rel: { trust: 1 } } }
      ]
    },
    rendicao: {
      chapter: "Prólogo", title: "Rendição", art: "linear-gradient(135deg, #1a1a1a, #2e2e2e, #0a0a18)",
      text: "Vocês erguem as mãos: \"Sou Bruce Wayne.\" O policial acredita. Por enquanto.",
      quizAfter: { set: "logica", next: "mansao" },
      choices: [
        { text: "🗣️ Contar o que viram", next: "contar_policia", mode: "both", effects: { xp: 10, rel: { trust: 2 } } }
      ]
    },
    contar_policia: {
      chapter: "Prólogo", title: "Contando à Polícia", art: "linear-gradient(135deg, #1a1a2e, #2e2e4e, #0a0a18)",
      text: "O policial anota. Vocês sabem que a polícia não vai longe.",
      quizAfter: { set: "logica", next: "mansao" },
      choices: [
        { text: "🦇 Agir por conta própria", next: "mansao", mode: "both", effects: { xp: 10 } }
      ]
    },
    mansao: {
      chapter: "Cap. 1", title: "Mansão Wayne — Aniversário", art: "linear-gradient(135deg, #1a1a2e, #2e2e4e, #0a0a18)",
      text: "É o aniversário de 18 anos de {P1}. Alfred ajusta o colarinho: \"O senhor é mesmo filho de Martha.\"\n\nA festa beneficente no Bellingham Hall vai começar.",
      quizAfter: { set: "simbolo", next: "festa" },
      choices: [
        { text: "🚗 Dirigir o Aston Martin até a festa", next: "festa", mode: "p1", effects: { xp: 10 } },
        { text: "🧠 Estudar arquivos da WayneTech", next: "hackear", mode: "p1", effects: { xp: 15 } }
      ]
    },
    festa: {
      chapter: "Cap. 1", title: "A Festa Beneficente", art: "linear-gradient(135deg, #2e1a0a, #4e2e1a, #0a0a18)",
      text: "O Bellingham Hall está lotado. De repente, um símbolo vermelho brilha no céu: os Nightwalkers estão aqui.",
      quizAfter: { set: "estrategia", next: "patrulha" },
      choices: [
        { text: "🦇 {P1}: Sair discretamente e investigar", next: "patrulha", mode: "p1", effects: { xp: 15 } },
        { text: "🔍 {P2}: Analisar o símbolo no céu", next: "simbolo_ceu", mode: "p2", effects: { xp: 15 } }
      ]
    },
    simbolo_ceu: {
      chapter: "Cap. 1", title: "O Símbolo no Céu", art: "linear-gradient(135deg, #1a0a2e, #2e1a4e, #0a0a18)",
      text: "{P2} percebe: é uma sequência de sinais de pontuação. Um código.",
      quizAfter: { set: "simbolo", next: "batcaverna" },
      choices: [
        { text: "🦇 Seguir para a Batcaverna", next: "batcaverna", mode: "both", effects: { xp: 10 } }
      ]
    },
    hackear: {
      chapter: "Cap. 2", title: "Hackeando a Polícia", art: "linear-gradient(135deg, #0a1a1a, #1a2e2e, #0a0a18)",
      text: "{P1} invade os registros do GCPD. Três vítimas receberam cartas com frases incompletas.",
      quizAfter: { set: "deducao", next: "cartas" },
      choices: [
        { text: "📄 Ler as cartas", next: "cartas", mode: "both", effects: { xp: 10 } }
      ]
    },
    cartas: {
      chapter: "Cap. 2", title: "As Cartas", art: "linear-gradient(135deg, #1a0a0a, #2e1a1a, #0a0a18)",
      text: "Cada lacuna é um sinal de pontuação. \"Eles estão nos testando\", diz {P2}.",
      quizAfter: { set: "simbolo", next: "lucius" },
      choices: [
        { text: "📞 Chamar Lucius Fox", next: "lucius", mode: "both", effects: { xp: 10 } }
      ]
    },
    lucius: {
      chapter: "Cap. 3", title: "Lucius Fox", art: "linear-gradient(135deg, #1a1a0a, #2e2e1a, #0a0a18)",
      text: "Lucius atende: \"Bruce, são 3 da manhã.\" Ele libera os arquivos da WayneTech.",
      quizAfter: { set: "estrategia", next: "arquivos" },
      choices: [
        { text: "💻 Pedir os arquivos", next: "arquivos", mode: "p1", effects: { xp: 15 } }
      ]
    },
    arquivos: {
      chapter: "Cap. 3", title: "Arquivos da WayneTech", art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
      text: "Todos os Nightwalkers foram demitidos da WayneTech. Alguém os recrutou por dentro.",
      quizAfter: { set: "deducao", next: "dialogo_selina" },
      choices: [
        { text: "💬 Contar para {P2}", next: "dialogo_selina", mode: "p1", effects: { xp: 10, rel: { trust: 2 } } }
      ]
    },
    dialogo_selina: {
      chapter: "Cap. 3", title: "Conversa com {P2}", art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
      text: "{P2} pergunta: \"Você confia em mim?\" \"Estou começando a confiar.\"",
      quizAfter: { set: "memoria", next: "batcaverna" },
      choices: [
        { text: "🤝 Apertar a mão de {P2}", next: "batcaverna", mode: "both", effects: { xp: 10, rel: { friendship: 2, trust: 2, affinity: 1 } } }
      ]
    },
    batcaverna: {
      chapter: "Cap. 6", title: "Batcaverna", art: "linear-gradient(135deg, #0a0a1e, #1e1e3e, #0a0a18)",
      text: "A Batcaverna é um labirinto de telas. {P2} impressionada: \"Você realmente é o Batman.\"",
      quizAfter: { set: "simbolo", next: "patrulha" },
      choices: [
        { text: "🦇 Testar o traje e patrulhar", next: "patrulha", mode: "p1", effects: { xp: 15 } }
      ]
    },
    patrulha: {
      chapter: "Cap. 11", title: "Patrulha Noturna", art: "linear-gradient(135deg, #0a0a2e, #1a1a4e, #0a0a18)",
      text: "{P1} veste o traje. Nos telhados, o símbolo vermelho dos Nightwalkers pisca. {P2} aparece: \"Vamos juntos?\"",
      quizAfter: { set: "estrategia", next: "armadilha" },
      choices: [
        { text: "🦇 Seguir o símbolo", next: "armadilha", mode: "p1", effects: { xp: 15 } }
      ]
    },
    armadilha: {
      chapter: "Cap. 16", title: "A Armadilha", art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
      text: "Numa fábrica abandonada, dezenas de Nightwalkers. O líder tira a máscara: alguém da WayneTech.",
      quizAfter: { set: "final", next: "final_luta" },
      choices: [
        { text: "🦇 Lutar contra todos", next: "final_luta", mode: "p1", effects: { xp: 20 } },
        { text: "💬 Tentar negociar", next: "final_negociacao", mode: "both", effects: { xp: 20 } }
      ]
    },
    final_luta: {
      chapter: "Cap. 18", title: "Batalha Final", art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
      text: "{P1} persegue o líder até o telhado. \"Gotham é de todos\", {P1} responde. E salta.",
      choices: [
        { text: "🦇 Capturar o líder", next: "final_vitoria", mode: "both", effects: { xp: 25 } }
      ]
    },
    final_negociacao: {
      chapter: "Cap. 18", title: "Negociação", art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
      text: "\"Eu vou mudar Gotham\", diz {P1}. O líder ri, mas hesita.",
      choices: [
        { text: "🤝 Convencer o líder a se render", next: "final_vitoria", mode: "both", effects: { xp: 25 } }
      ]
    },
    final_vitoria: {
      chapter: "Final", title: "Vitória", art: "linear-gradient(135deg, #0a2e0a, #1a4e1a, #0a0a18)",
      text: "Vocês derrotam o líder e entregam os Nightwalkers à polícia. Gotham está a salvo... por enquanto.\n\n{P2}: \"Então vamos fazer juntos.\"",
      isEnding: true, endingType: "win"
    },
    desenhar: {
      chapter: "Prólogo", title: "Desenhando o Rosto", art: "linear-gradient(135deg, #1a1a0a, #2e2e1a, #0a0a18)",
      text: "{P1} desenha o rosto da garota. Alfred: \"Essa é a garota que a polícia procura.\"",
      quizAfter: { set: "memoria", next: "mansao" },
      choices: [
        { text: "🦇 Investigar mais", next: "mansao", mode: "both", effects: { xp: 10 } }
      ]
    },
    luta: {
      chapter: "Prólogo", title: "Luta no Beco", art: "linear-gradient(135deg, #2e0a0a, #4e1a1a, #0a0a18)",
      text: "{P1} derruba a garota em três movimentos. Ela dispara uma granada de fumaça e some.",
      quizAfter: { set: "memoria", next: "pistas_beco" },
      choices: [
        { text: "🔍 Procurar pistas no beco", next: "pistas_beco", mode: "both", effects: { xp: 10 } }
      ]
    },
    conversa: {
      chapter: "Prólogo", title: "Conversa no Beco", art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
      text: "\"Justiça não é assassinato\", diz {P1}. Ela hesita e abaixa a faca.",
      quizAfter: { set: "estrategia", next: "dialogo" },
      choices: [
        { text: "💬 Continuar o diálogo", next: "dialogo", mode: "both", effects: { xp: 15 } }
      ]
    },
    dialogo: {
      chapter: "Prólogo", title: "Diálogo", art: "linear-gradient(135deg, #0a1a2e, #1a2e4e, #0a0a18)",
      text: "Ela revela: \"Ele tem acesso a tudo. Até à WayneTech.\" E desaparece.",
      quizAfter: { set: "deducao", next: "batcaverna" },
      choices: [
        { text: "🦇 Investigar a WayneTech", next: "batcaverna", mode: "both", effects: { xp: 15 } }
      ]
    },
    pistas_beco: {
      chapter: "Prólogo", title: "Pistas no Beco", art: "linear-gradient(135deg, #1a0a1a, #2e1a2e, #0a0a18)",
      text: "Um papel amassado: \"O próximo será o prefeito. — N.\"",
      quizAfter: { set: "deducao", next: "patrulha" },
      choices: [
        { text: "🏃 Correr para avisar o prefeito", next: "patrulha", mode: "both", effects: { xp: 10 } }
      ]
    }
  };

  // ---------- QUIZ SETS ----------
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

  // ---------- FLUXO ----------
  function startGame() {
    game = createDefaultGame();
    var n1 = $("inputP1"), n2 = $("inputP2");
    game.p1.name = (n1 && n1.value.trim()) || "Bruce";
    game.p2.name = (n2 && n2.value.trim()) || "Selina";
    addLog("História iniciada.");
    updateUI();
    showScreen("story-screen");
    renderScene("prologo");
  }

  function renderScene(id) {
    var sc = SCENES[id];
    if (!sc) {
      addLog("ERRO: cena não encontrada (" + id + ")");
      showError("Cena não encontrada: " + id);
      return;
    }
    if (sc.isEnding) return endGame(sc.endingType);

    setText("chapterTag", sc.chapter || "História");
    var art = $("scene-art");
    if (art) art.style.background = sc.art || "linear-gradient(135deg, #1a0a2e, #2d1b4e, #0a0a18)";

    var sceneDiv = $("scene");
    if (!sceneDiv) return;
    sceneDiv.innerHTML = "";
    var h2 = document.createElement("h2");
    h2.textContent = replaceNames(sc.title);
    sceneDiv.appendChild(h2);

    var paragraphs = String(sc.text).split(/\n\s*\n/);
    for (var i = 0; i < paragraphs.length; i++) {
      var content = paragraphs[i].trim();
      if (!content) continue;
      var p = document.createElement("p");
      p.textContent = replaceNames(content);
      sceneDiv.appendChild(p);
    }

    var choicesDiv = $("choices");
    if (!choicesDiv) return;
    choicesDiv.innerHTML = "";

    for (var j = 0; j < sc.choices.length; j++) {
      (function (ch) {
        var btn = document.createElement("button");
        btn.className = "choice-btn";
        btn.textContent = replaceNames(ch.text);
        btn.onclick = function () { applyChoice(ch, sc); };
        choicesDiv.appendChild(btn);
      })(sc.choices[j]);
    }

    updateUI();
  }

  function applyChoice(choice, scene) {
    game.chaptersDone++;
    game.score += 5;
    if (choice.mode) game.turnMode = choice.mode;

    if (choice.effects) {
      var fx = choice.effects;
      if (fx.xp) { gainXp(game.p1, fx.xp); gainXp(game.p2, fx.xp); }
      if (fx.attr) {
        var c = game[fx.attr.c];
        if (c) c[fx.attr.n] += fx.attr.v;
      }
      if (fx.rel) {
        for (var k in fx.rel) {
          if (game.relationship.hasOwnProperty(k)) game.relationship[k] += fx.rel[k];
        }
      }
    }

    addLog("Escolha: " + replaceNames(choice.text));
    updateUI();

    if (scene && scene.quizAfter) {
      startQuiz(scene.quizAfter.set, scene.quizAfter.next);
    } else {
      renderScene(choice.next);
    }
  }

  // ---------- QUIZ MANUAL ----------
  function startQuiz(setName, nextScene) {
    var set = QUIZ_SETS[setName];
    if (!set) {
      renderScene(nextScene);
      return;
    }

    quizState.queue = set.map(function (q) {
      return { q: q, player: q.type === "batman" ? "p1" : "p2" };
    });
    quizState.index = 0;
    quizState.next = nextScene;
    quizState.correct = 0;
    quizState.locked = false;

    showScreen("quiz-screen");
    renderQuiz();
  }

  function renderQuiz() {
    quizState.locked = false;

    var nextArea = $("quiz-next-area");
    if (nextArea) nextArea.innerHTML = "";

    var fb = $("quiz-feedback");
    if (fb) {
      fb.textContent = "";
      fb.className = "quiz-feedback";
    }

    if (quizState.index >= quizState.queue.length) {
      finishQuiz();
      return;
    }

    var item = quizState.queue[quizState.index];
    var q = item.q;
    var player = game[item.player];

    setText("quiz-player", "🎮 Vez de " + player.name + " — " + (q.type === "batman" ? "🦇 Batman" : "✍️ Pontuação"));
    setText("quiz-progress", "Pergunta " + (quizState.index + 1) + " de " + quizState.queue.length);
    setText("quiz-question", replaceNames(q.q));

    var optsDiv = $("quiz-options");
    if (!optsDiv) return;
    optsDiv.innerHTML = "";

    var shuffled = q.options.slice().sort(function () { return Math.random() - 0.5; });
    for (var i = 0; i < shuffled.length; i++) {
      (function (opt) {
        var btn = document.createElement("button");
        btn.className = "quiz-opt";
        btn.textContent = opt;
        btn.onclick = function () { answerQuiz(btn, opt, q, item.player); };
        optsDiv.appendChild(btn);
      })(shuffled[i]);
    }
  }

  function answerQuiz(btn, choice, q, playerId) {
    if (quizState.locked) return;
    quizState.locked = true;

    var player = game[playerId];
    var ok = (choice === q.answer);

    var optsDiv = $("quiz-options");
    if (optsDiv) {
      var children = optsDiv.children;
      for (var i = 0; i < children.length; i++) {
        children[i].disabled = true;
        if (children[i].textContent === q.answer) {
          children[i].classList.add("correct");
        }
      }
    }

    var fb = $("quiz-feedback");
    if (ok) {
      game.score += 15;
      game.quizCorrect++;
      quizState.correct++;
      btn.classList.add("correct");
      if (fb) {
        fb.textContent = "✅ Correto! +15 pontos para " + player.name;
        fb.className = "quiz-feedback ok";
      }
      gainXp(player, 10);
    } else {
      game.lives--;
      btn.classList.add("wrong");
      if (fb) {
        fb.textContent = "❌ Errado! A resposta era \"" + q.answer + "\"";
        fb.className = "quiz-feedback err";
      }
    }

    updateUI();

    if (game.lives <= 0) {
      endGame("lose");
      return;
    }

    var nextArea = $("quiz-next-area");
    if (nextArea) {
      nextArea.innerHTML = "";
      var nextBtn = document.createElement("button");
      nextBtn.className = "btn-primary";
      nextBtn.textContent = "▶ PRÓXIMA PERGUNTA";
      nextBtn.onclick = function () {
        quizState.index++;
        renderQuiz();
      };
      nextArea.appendChild(nextBtn);
    }
  }

  function finishQuiz() {
    addLog("Quiz concluído: " + quizState.correct + " acerto(s).");
    game.score += quizState.correct * 5;
    updateUI();

    var next = quizState.next;
    quizState.next = "";
    if (next) {
      renderScene(next);
    } else {
      endGame("win");
    }
  }

  // ---------- FIM ----------
  function endGame(type) {
    showScreen("end-screen");
    setText("final-score", String(game.score));
    setText("final-chapters", String(game.chaptersDone));
    setText("final-quiz", String(game.quizCorrect));
    setText("final-lives", String(Math.max(0, game.lives)));

    if (type === "lose") {
      setText("end-title", "💀 GOTHAM PERDIDA");
      setText("end-text", "As Nightwalkers venceram. Mas Bruce Wayne nunca desiste. Tente novamente!");
    } else if (type === "win") {
      setText("end-title", "🦇 VITÓRIA EM GOTHAM");
      setText("end-text", "Vocês derrotaram os Nightwalkers e salvaram Gotham. Parabéns!");
    } else {
      setText("end-title", "🌃 A VERDADE REVELADA");
      setText("end-text", "Vocês descobriram a verdade. Gotham ainda precisa de vocês.");
    }
  }

  // ---------- INIT ----------
  function init() {
    updateUI();

    var startBtn = $("start-btn");
    if (startBtn) startBtn.onclick = startGame;

    var restartBtn = $("restart-btn");
    if (restartBtn) restartBtn.onclick = startGame;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
