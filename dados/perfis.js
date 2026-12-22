/* =========================================================
   PERFIS DO CIENTISTA — modificador escolhido antes da partida.
   Toda vantagem tem um preço. "mult" multiplica, "soma" adiciona.
   Chaves de mult: cresc terra ar mar pesquisa vacina ameaca reacao incubacao custo
   Chaves de soma: capacidade dnaInicial
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.PERFIS = [
    { id: 'independente', nome: 'Independente', icone: '🧪', desbloqueio: null,
      pro: 'Sem vantagens.', contra: 'Sem desvantagens.', mult: {}, soma: {} },
    { id: 'vacinas', nome: 'Ex-pesquisador(a) de vacinas', icone: '💉', desbloqueio: 'primeira_partida',
      pro: 'Vacina 40% mais lenta.', contra: 'Ameaça sobe 30% mais rápido.', mult: { vacina: 0.6, ameaca: 1.3 }, soma: {} },
    { id: 'genetica', nome: 'Engenheiro(a) genético(a)', icone: '🧬', desbloqueio: 'colecionador',
      pro: '+6 de espaço no genoma.', contra: 'Incubação 25% mais longa.', mult: { incubacao: 1.25 }, soma: { capacidade: 6 } },
    { id: 'portuario', nome: 'Fiscal portuário(a)', icone: '⚓', desbloqueio: 'marinheiro',
      pro: 'Rotas marítimas +50%.', contra: 'Rotas aéreas −30%.', mult: { mar: 1.5, ar: 0.7 }, soma: {} },
    { id: 'campo', nome: 'Epidemiologista de campo', icone: '🥾', desbloqueio: 'vinte_paises',
      pro: 'Rotas terrestres +40%.', contra: 'Características custam 15% a mais.', mult: { terra: 1.4, custo: 1.15 }, soma: {} },
    { id: 'infiltrado', nome: 'Infiltrado(a) na saúde global', icone: '🕴️', desbloqueio: 'vitoria',
      pro: 'Pesquisa da cura 20% mais lenta.', contra: 'Países fecham rotas 30% mais cedo.', mult: { pesquisa: 0.8, reacao: 1.3 }, soma: {} }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
