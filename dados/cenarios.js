/* =========================================================
   CENÁRIO DA SEMANA — dois modificadores sorteados pela semana do ano.
   A semente é a mesma para todo mundo naquela semana.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.CENARIOS = [
    { id: 'ceus_vigiados', nome: 'Céus vigiados', desc: 'Rotas aéreas rendem 40% menos.', mult: { ar: 0.6 }, soma: {} },
    { id: 'mundo_conectado', nome: 'Mundo conectado', desc: 'Rotas aéreas e marítimas +40%.', mult: { ar: 1.4, mar: 1.4 }, soma: {} },
    { id: 'pesquisa_unificada', nome: 'Pesquisa unificada', desc: 'Cura e vacina avançam 25% mais rápido.', mult: { pesquisa: 1.25 }, soma: {} },
    { id: 'genoma_compacto', nome: 'Genoma compacto', desc: '−6 de espaço no genoma.', mult: {}, soma: { capacidade: -6 } },
    { id: 'verba_curta', nome: 'Verba curta', desc: 'Características custam 20% a mais.', mult: { custo: 1.2 }, soma: {} },
    { id: 'mundo_distraido', nome: 'Mundo distraído', desc: 'Ameaça sobe 30% mais devagar.', mult: { ameaca: 0.7 }, soma: {} },
    { id: 'fronteiras_tensas', nome: 'Fronteiras tensas', desc: 'Países fecham rotas 40% mais cedo.', mult: { reacao: 1.4 }, soma: {} },
    { id: 'estoque_inicial', nome: 'Estoque inicial', desc: '+6 de DNA no começo.', mult: {}, soma: { dnaInicial: 6 } },
    { id: 'estradas_abertas', nome: 'Estradas abertas', desc: 'Rotas terrestres +50%.', mult: { terra: 1.5 }, soma: {} },
    { id: 'incubacao_longa', nome: 'Incubação longa', desc: 'Características demoram o dobro para fazer efeito.', mult: { incubacao: 2 }, soma: {} }
  ];

  // Semana ISO: "2026-S52"
  P.semanaAtual = function (data) {
    const d = new Date(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()));
    const diaSem = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - diaSem);
    const inicioAno = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const semana = Math.ceil(((d - inicioAno) / 86400000 + 1) / 7);
    return d.getUTCFullYear() + '-S' + String(semana).padStart(2, '0');
  };

  P.cenarioDaSemana = function (data) {
    const chave = P.semanaAtual(data || new Date());
    let h = 2166136261;
    for (let i = 0; i < chave.length; i++) { h ^= chave.charCodeAt(i); h = Math.imul(h, 16777619); }
    const semente = h >>> 0;
    const a = semente % P.CENARIOS.length;
    let b = (semente >>> 8) % (P.CENARIOS.length - 1);
    if (b >= a) b++;
    return { chave, semente, mods: [P.CENARIOS[a], P.CENARIOS[b]] };
  };
})(typeof window !== 'undefined' ? window : globalThis);
