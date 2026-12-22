/* =========================================================
   CONQUISTAS — avaliadas no fim de cada partida.
   teste(r): r = resumo da partida (ver PRAGA.Motor.resumo).
   "libera": texto mostrado ao jogador; os desbloqueios em si
   estão em AGENTES_BLOQUEADOS (abaixo) e no campo desbloqueio de perfis.js.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.CONQUISTAS = [
    { id: 'primeira_partida', nome: 'Primeiro ensaio', desc: 'Conclua uma partida, com vitória ou derrota.',
      teste: r => true },
    { id: 'vinte_paises', nome: 'Sem fronteiras', desc: 'Infecte 20 países numa partida.',
      teste: r => r.paisesInfectados >= 20 },
    { id: 'marinheiro', nome: 'Maré vermelha', desc: 'Chegue a 8 países por via marítima numa partida.',
      teste: r => r.viaMar >= 8 },
    { id: 'colecionador', nome: 'Colecionador(a)', desc: 'Evolua 12 características numa partida.',
      teste: r => r.evolucoes >= 12 },
    { id: 'sombra', nome: 'Na sombra', desc: 'Alcance 500 milhões de infectados sem passar de ameaça MODERADO.',
      teste: r => r.infectadosAteModerado >= 5e8 },
    { id: 'trinta_colapsos', nome: 'Efeito dominó', desc: 'Leve 30 países ao colapso total numa partida.',
      teste: r => r.paisesExtintos >= 30 },
    { id: 'mundo_todo', nome: 'Onipresente', desc: 'Infecte todos os países do mapa.',
      teste: r => r.paisesInfectados >= r.totalPaises },
    { id: 'vitoria', nome: 'Silêncio', desc: 'Vença uma partida em qualquer nível.',
      teste: r => r.vitoria },
    { id: 'vitoria_normal', nome: 'Tese defendida', desc: 'Vença no nível Normal ou Brutal.',
      teste: r => r.vitoria && r.dificuldade !== 'Casual' },
    { id: 'vitoria_brutal', nome: 'Irrefutável', desc: 'Vença no nível Brutal.',
      teste: r => r.vitoria && r.dificuldade === 'Brutal' },
    { id: 'sabotador', nome: 'De volta à prancheta', desc: 'Derrube a cura depois de ela passar de 80%.',
      teste: r => r.derrubouCuraAlta },
    { id: 'semanal', nome: 'Compromisso semanal', desc: 'Conclua um Cenário da Semana.',
      teste: r => !!r.cenario }
  ];

  // Agentes que começam bloqueados -> conquista que libera
  P.AGENTES_BLOQUEADOS = {
    'Fungo': 'vinte_paises',
    'Parasita': 'sombra',
    'Príon': 'vitoria',
    'Nano-Vírus': 'vitoria_normal',
    'Bio-Arma': 'trinta_colapsos'
  };
})(typeof window !== 'undefined' ? window : globalThis);
