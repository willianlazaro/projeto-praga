/* =========================================================
   MUNDO VIVO — medidas de governo, eventos mundiais, laboratórios
   e combinações de características. Só dados; quem aplica é o motor.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  /* Medidas que cada governo toma quando o alarme local passa do limiar (o mesmo alarme que fecha rotas).
     cresc: multiplica o crescimento local · terra: multiplica a saída por terra · alerta: multiplica o alarme local.
     gatilhoMortos: em vez do alarme, usa a fração de mortos. Tudo é suspenso quando o governo colapsa. */
  P.MEDIDAS = [
    { id: 'mascaras',   nome: 'Máscaras obrigatórias', icone: '😷', limiar: 0.012, cresc: 0.92, manchete: 'TORNA MÁSCARAS OBRIGATÓRIAS' },
    { id: 'testes',     nome: 'Testagem em massa',     icone: '🧪', limiar: 0.022, alerta: 1.25, rendaMin: 'media', manchete: 'COMEÇA A TESTAR A POPULAÇÃO EM MASSA' },
    { id: 'quarentena', nome: 'Quarentena nacional',   icone: '🏠', limiar: 0.045, cresc: 0.80, manchete: 'DECRETA QUARENTENA NACIONAL' },
    { id: 'toque',      nome: 'Toque de recolher',     icone: '🌙', limiar: 0.07,  cresc: 0.92, terra: 0.6, manchete: 'IMPÕE TOQUE DE RECOLHER' },
    { id: 'marcial',    nome: 'Lei marcial',           icone: '🪖', limiar: 0.13,  cresc: 0.88, terra: 0.4, manchete: 'DECLARA LEI MARCIAL' },
    { id: 'cremacao',   nome: 'Cremação obrigatória',  icone: '🔥', gatilhoMortos: 0.04, cresc: 0.93, manchete: 'ORDENA A CREMAÇÃO DE TODAS AS VÍTIMAS' }
  ];
  // Força das medidas por nível (expoente aplicado aos multiplicadores)
  P.MEDIDAS_FORCA = { Casual: 0.5, Normal: 1, Brutal: 1.25 };

  /* Eventos mundiais: um de cada vez, sorteado a cada intervalo.
     mult: multiplicadores globais temporários (ar, mar, terra, pesquisa, ameaca, reacao).
     pais: efeitos no(s) país(es) sorteado(s): cresc, semLab, terra. alvo: como sortear o país. */
  P.EVENTOS = [
    { id: 'jogos',    nome: 'Jogos mundiais',        dias: 25, mult: { ar: 1.6 }, alvo: 'rico',
      texto: p => `JOGOS MUNDIAIS COMEÇAM ${p}. AEROPORTOS DO PLANETA OPERAM NO LIMITE.` },
    { id: 'greve',    nome: 'Greve portuária',       dias: 30, mult: { mar: 0.4 },
      texto: () => 'ESTIVADORES CRUZAM OS BRAÇOS EM TODOS OS OCEANOS. CARGUEIROS FICAM AO LARGO.' },
    { id: 'festival', nome: 'Temporada de festivais', dias: 15, mult: { terra: 1.5, ar: 1.2 },
      texto: () => 'TEMPORADA DE FESTIVAIS LEVA MULTIDÕES ÀS ESTRADAS E AEROPORTOS.' },
    { id: 'cortes',   nome: 'Corte de verbas',       dias: 45, mult: { pesquisa: 0.7 },
      texto: () => 'CRISE FISCAL: GOVERNOS CORTAM VERBAS DE PESQUISA EM SAÚDE.' },
    { id: 'cupula',   nome: 'Cúpula de saúde',       dias: 30, mult: { pesquisa: 1.3 },
      texto: () => 'CÚPULA EMERGENCIAL UNE LABORATÓRIOS RIVAIS. PESQUISA ACELERA.' },
    { id: 'guerra',   nome: 'Conflito regional',     dias: 80, pais: { cresc: 1.3, semLab: true, terra: 1.5 }, alvo: 'vizinhos',
      texto: p => `CONFLITO ARMADO ESTOURA ${p}. REFUGIADOS CRUZAM FRONTEIRAS SEM CONTROLE.` },
    { id: 'enchente', nome: 'Enchentes',             dias: 40, pais: { cresc: 1.4 }, alvo: 'tropical',
      texto: p => `ENCHENTES HISTÓRICAS ${p}. ÁGUA CONTAMINADA INVADE BAIRROS INTEIROS.` },
    { id: 'apagao',   nome: 'Mundo distraído',       dias: 30, mult: { ameaca: 0.75 },
      texto: () => 'ESCÂNDALO POLÍTICO DOMINA OS NOTICIÁRIOS. SAÚDE SOME DAS MANCHETES.' },
    { id: 'oms',      nome: 'Crise na OMS',          dias: 60, mult: { reacao: 0.7 },
      texto: () => 'DIREÇÃO DA OMS RENUNCIA EM MEIO A DENÚNCIAS. PAÍSES FICAM SEM ORIENTAÇÃO.' },
    { id: 'panico',   nome: 'Pânico coletivo',       dias: 30, mult: { reacao: 1.35, terra: 1.2 },
      texto: () => 'BOATOS PROVOCAM FUGA EM MASSA DAS CAPITAIS. GOVERNOS REAGEM COM BLOQUEIOS.' }
  ];
  P.EVENTOS_RITMO = { primeiroMin: 70, primeiroMax: 130, intervaloMin: 80, intervaloMax: 150 };

  /* Laboratórios: países que podem liderar a pesquisa. Quando o líder colapsa, a liderança muda e parte do trabalho se perde. */
  P.LABS = { paises: ['USA', 'CHN', 'DEU', 'GBR', 'JPN', 'FRA', 'CHE', 'KOR', 'IND', 'BRA', 'CAN', 'AUS', 'ISR', 'SWE', 'NLD'], perdaAoTrocar: 0.06, semLider: 0.5 };

  /* Combinações: duas características ativas ao mesmo tempo liberam um efeito extra (mesmas chaves de efeitos das características). */
  P.COMBINACOES = [
    { id: 'nuvem',     nome: 'Nuvem viva',        de: ['t_aerossol2', 's_espirros'],     efeitos: { c: 3 },            desc: 'Espirros lançam aerossol que não se dissipa.' },
    { id: 'porao',     nome: 'Ratos de porão',    de: ['t_lastro', 't_vetores'],         efeitos: { mar: 0.6 },        desc: 'Roedores infectados viajam escondidos nos navios.' },
    { id: 'fantasma',  nome: 'Fantasma',          de: ['t_silencioso', 'h_camuflagem'],  efeitos: { v: -3 },           desc: 'Nem sintomas nem exames denunciam o agente.' },
    { id: 'exodo',     nome: 'Êxodo',             de: ['s_confusao', 't_clandestina'],   efeitos: { terra: 0.8 },      desc: 'Doentes desorientados atravessam fronteiras a pé.' },
    { id: 'sangue',    nome: 'Sangue aberto',     de: ['s_hemorragia', 's_ulceras'],     efeitos: { c: 3, l: 3 },      desc: 'Feridas e sangramento espalham o agente pelo contato.' },
    { id: 'semdefesa', nome: 'Sem defesa',        de: ['s_imuno', 'h_rica2'],            efeitos: { pesquisa: 0.1 },   desc: 'Pacientes de teste morrem antes de qualquer tratamento agir.' },
    { id: 'extremo',   nome: 'Extremófilo',       de: ['h_frio2', 'h_arido2'],           efeitos: { rica: 0.1, tropical: 0.1 }, desc: 'Quem sobrevive ao gelo e ao deserto sobrevive a tudo.' },
    { id: 'cabinefria',nome: 'Carga refrigerada', de: ['t_cabine', 'h_frio1'],           efeitos: { ar: 0.6 },         desc: 'Porões de carga gelados conservam o agente por dias.' },
    { id: 'febrealta', nome: 'Febre que anda',    de: ['s_febre', 't_carga'],            efeitos: { c: 2, terra: 0.3 },desc: 'Motoristas febris seguem viagem de cidade em cidade.' },
    { id: 'colapso2',  nome: 'Cascata',           de: ['s_cardiaco', 's_pulmao'],        efeitos: { l: 6 },            desc: 'Coração e pulmões falham juntos.' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
