/* =========================================================
   PROGRESSO — conquistas, desbloqueios e recordes, gravados no navegador.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};
  const CHAVE = 'praga.progresso.v1';
  let memoria = null;

  function carregar() {
    if (memoria) return memoria;
    let d = null;
    try { d = JSON.parse(raiz.localStorage.getItem(CHAVE)); } catch (e) { d = null; }
    memoria = Object.assign({ conquistas: {}, partidas: 0, vitorias: 0, recorde: 0, semanas: {}, historia: 0, tudoLiberado: false }, d || {});
    return memoria;
  }

  function salvar() {
    try { raiz.localStorage.setItem(CHAVE, JSON.stringify(memoria)); } catch (e) { /* sem armazenamento: vale só nesta sessão */ }
  }

  function tem(id) { const d = carregar(); return d.tudoLiberado || !!d.conquistas[id]; }

  function agenteLiberado(nome) {
    const req = P.AGENTES_BLOQUEADOS[nome];
    return !req || tem(req);
  }

  function perfilLiberado(perfil) { return !perfil.desbloqueio || tem(perfil.desbloqueio); }

  // Registra o fim de uma partida. Devolve as conquistas novas e se houve recorde.
  function registrar(r) {
    const d = carregar();
    d.partidas++;
    if (r.vitoria) d.vitorias++;
    const novas = [];
    P.CONQUISTAS.forEach(c => {
      if (!d.conquistas[c.id] && c.teste(r)) { d.conquistas[c.id] = new Date().toISOString().slice(0, 10); novas.push(c); }
    });
    let recorde = false;
    if (r.cenario) {
      if (r.pontos > (d.semanas[r.cenario] || 0)) { d.semanas[r.cenario] = r.pontos; recorde = true; }
    } else if (r.pontos > d.recorde) { d.recorde = r.pontos; recorde = true; }
    salvar();
    return { novas, recorde };
  }

  // O que cada conquista libera (texto)
  function oQueLibera(id) {
    const itens = [];
    Object.entries(P.AGENTES_BLOQUEADOS).forEach(([ag, req]) => { if (req === id) itens.push('agente ' + ag); });
    P.PERFIS.forEach(p => { if (p.desbloqueio === id) itens.push('perfil ' + p.nome); });
    return itens.join(' e ');
  }

  function avancarHistoria(n) { const d = carregar(); if (n > (d.historia || 0)) { d.historia = n; salvar(); } }

  function liberarTudo(v) { carregar().tudoLiberado = v; salvar(); }
  function apagar() { memoria = null; try { raiz.localStorage.removeItem(CHAVE); } catch (e) { /* nada a apagar */ } }

  P.Progresso = { carregar, tem, agenteLiberado, perfilLiberado, registrar, oQueLibera, avancarHistoria, liberarTudo, apagar };
})(typeof window !== 'undefined' ? window : globalThis);
