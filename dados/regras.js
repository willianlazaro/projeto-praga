/* =========================================================
   REGRAS — todos os números de equilíbrio moram aqui.
   O motor (js/motor.js) só sabe aplicar; para balancear, edite este arquivo.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.REGRAS = {
    dnaInicial: 8,
    // Arranque: nos primeiros dias crescimento e rotas são multiplicados, caindo aos poucos até 1
    arranque: { dias: 90, mult: 2.0 },
    // Origem sem fronteira terrestre: garante a primeira exportação até este dia
    ilha: { dia: 60 },
    incubacaoDias: 6,            // dias até uma característica atingir efeito total
    atrasoPadrao: 0.05,          // fração da pesquisa perdida a cada evolução
    reativarFracao: 0.25,
    // Notícias: só países acima desta população viram manchete individual
    noticiaPopMin: 1e7,        // custo de reativar = fração do custo base

    // Aptidão do agente por ambiente (multiplica o crescimento local)
    clima: { tropical: 1.0, temperado: 0.95, arido: 0.62, frio: 0.58 },
    renda: { alta: 0.68, media: 0.95, baixa: 1.1 },
    aptidaoMax: 1.25,

    // DNA por ordem de grandeza de infectados em cada país (10, 100, 1 mil...).
    // Os primeiros países pagam a cada ordem; depois o intervalo aumenta, para o total não explodir.
    dnaPorOrdem: [{ ate: 10, cada: 1 }, { ate: 40, cada: 2 }, { ate: 9999, cada: 3 }],

    // Rotas: chance de exportar cresce com (fração infectada)^expoente — expoente baixo = vaza mais cedo
    expoenteRota: 0.3,
    // Movimento de cada país nas rotas aéreas e marítimas (o piso garante que ilhas pequenas sejam alcançáveis)
    trafego: { min: 0.45, max: 2.5 },

    // Contágio: cada ponto soma 1/contagioDiv na taxa de crescimento
    contagioDiv: 12,

    // Letalidade: fração dos infectados que morre por dia = letalidade × mortePorPonto
    mortePorPonto: 0.0012,

    // Ameaça (0..4). alarme = infectados×(visBase + V/visDiv) + mortos×pesoMorte, sobre a população mundial
    niveis: ['MÍNIMO', 'BAIXO', 'MODERADO', 'ALTO', 'CRÍTICO'],
    alarme: { visBase: 0.01, visDiv: 80, pesoMorte: 6, limiares: [2e-7, 2e-5, 2e-3, 2e-2] },

    // Pesquisa: velocidade relativa por nível de ameaça; peso de cada renda na capacidade de laboratório
    pesquisaPorNivel: [0, 0.12, 0.4, 1.0, 1.8],
    pesoLab: { alta: 3, media: 1, baixa: 0.3 },
    labMinimo: 0.15,                              // capacidade mínima de pesquisa, mesmo com o mundo em colapso
    vacinaRelativa: 1.25,                         // a vacina sai antes da cura e ameaça os países ainda limpos
    distribuicao: { cura: 0.08, vacina: 0.05 },   // fração por dia depois de pronta

    // Reação local: fecha porto, aeroporto e fronteira quando o alarme local passa do limiar
    reacao: {
      visBase: 0.02, visDiv: 50, pesoMorte: 4,
      empurraoGlobal: [0, 0, 0.004, 0.02, 0.08],
      porRenda: { alta: 1.3, media: 1.0, baixa: 0.6 },
      limiar: { porto: 0.03, aeroporto: 0.05, fronteira: 0.10 },
      variacao: 0.3
    },
    vazamento: { fronteira: 0.03, porto: 0.03, aeroporto: 0.02 },  // fração que ainda passa com tudo fechado

    // País tomado: com mais da metade atingida, os saudáveis restantes são infectados a esta fração da taxa
    tomadoFator: 0.6,

    // Mutação forçada (ação repetível): custo cresce a cada uso
    mutacaoForcada: { custo: 15, atraso: 0.12 },

    // Colapso de país (fração de mortos). Só a extinção rende DNA; os outros degraus afetam mortes, cura e notícias
    colapso: [{ fracao: 0.25, dna: 0 }, { fracao: 0.5, dna: 0 }, { fracao: 1.0, dna: 1 }],

    // Cartão de decisão ao entrar em país novo
    carta: { intervaloDias: 25, validadeDias: 12, dnaAgora: 2, dnaSeExpirar: 1, focoMult: 1.6, focoDias: 40, discretoMult: 1.8, sabotagem: 0.04 },

    // Oferta do laboratório para quem ficou parado
    oferta: { diasParado: 25, descontoBase: 0.15, porDia: 0.015, porCura: 0.3, descontoMax: 0.7 },

    // Brasa: menos que 'limite' infectados no mundo por 'dias' seguidos, com mais da metade da humanidade já fora do jogo -> os focos se apagam
    brasa: { limite: 200, dias: 45 },

    // Bolsa de emergência: dias seguidos sem ganhar DNA -> um mínimo garantido
    bolsa: { dias: 20, dna: 2 },

    // Deriva espontânea dos atributos
    deriva: { intervaloDias: 15, limite: 5 },

    // morte: multiplicador da letalidade no nível (o Casual perdoa quem mata cedo demais)
    // vaza: fração mínima que passa por rotas fechadas no nível
    dificuldades: {
      Casual: { cresc: 0.13,  terra: 0.098, ar: 0.0245, mar: 0.0168, pesquisaDias: 420, reacao: 0.4, morte: 0.4, vaza: 0.2, pontos: 1.0 },
      Normal: { cresc: 0.115, terra: 0.084, ar: 0.021,  mar: 0.014,  pesquisaDias: 200, reacao: 1.0,  pontos: 1.5 },
      Brutal: { cresc: 0.10,  terra: 0.07,  ar: 0.0168, mar: 0.0112, pesquisaDias: 170, reacao: 1.3,  pontos: 2.2 }
    },

    /* Cada agente tem multiplicadores e UMA regra própria (campo "regra" explica ao jogador). */
    agentes: {
      'Bactéria':   { cresc: 1.00, terra: 1.00, ar: 1.00, mar: 1.00, capacidade: 34, deriva: 0.15, incubacao: 1.0, pesquisa: 1.0, vis: 1.0,
                      regra: 'Genoma amplo: começa com mais espaço para características.' },
      'Vírus':      { cresc: 1.08, terra: 1.00, ar: 1.10, mar: 0.95, capacidade: 26, deriva: 0.8, derivaVies: 0.75, derivaViesVis: 0.3, derivaAtraso: 0.015, incubacao: 0.5, pesquisa: 1.0, vis: 1.0,
                      regra: 'Instável: os atributos mudam sozinhos (o contágio tende a subir), cada mudança tira 1,5 ponto da pesquisa da cura, e as evoluções incubam na metade do tempo.' },
      'Fungo':      { cresc: 0.90, terra: 0.90, ar: 0.60, mar: 0.95, capacidade: 26, deriva: 0.1, incubacao: 1.0, pesquisa: 1.0, vis: 1.0, esporosDias: 40,
                      regra: 'Nuvem de esporos: a cada 40 dias, um país qualquer é semeado, mesmo com tudo fechado.' },
      'Parasita':   { cresc: 0.88, terra: 1.05, ar: 0.80, mar: 0.85, capacidade: 26, deriva: 0.1, incubacao: 1.0, pesquisa: 1.0, vis: 0.35, dnaOrdemExtra: 1,
                      regra: 'Hospedeiro oculto: quase invisível, mas rende menos DNA por infecção.' },
      'Príon':      { cresc: 0.80, terra: 0.85, ar: 0.70, mar: 0.70, capacidade: 26, deriva: 0.02, incubacao: 2.2, pesquisa: 0.55, vis: 1.0,
                      regra: 'Lento e sutil: tudo demora mais, inclusive a pesquisa da cura.' },
      'Nano-Vírus': { cresc: 1.06, terra: 1.00, ar: 1.18, mar: 1.05, capacidade: 26, deriva: 0.2, incubacao: 1.0, pesquisa: 1.0, vis: 1.0, pesquisaDesdeInicio: true, atraso: 1.6,
                      regra: 'Fora de controle: a cura começa no dia 1, mas cada evolução atrasa muito mais a pesquisa.' },
      'Bio-Arma':   { cresc: 1.10, terra: 1.00, ar: 1.05, mar: 1.05, capacidade: 26, deriva: 0.2, incubacao: 1.0, pesquisa: 1.0, vis: 1.0, custoLetal: 0.5, visMorte: 2,
                      regra: 'Criada para matar: características letais custam metade, mas cada morte alarma o mundo em dobro.' }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
