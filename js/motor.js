/* =========================================================
   MOTOR DE SIMULAÇÃO — sem DOM. Roda no navegador e no Node
   (ver ferramentas/simular.mjs). Todos os números vêm de dados/.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

  // Gerador pseudoaleatório com semente (mulberry32). O estado fica em s.rngA, para a partida poder ser salva.
  function ligarRng(s) {
    s.rng = function () {
      s.rngA = (s.rngA + 0x6D2B79F5) >>> 0;
      let t = s.rngA;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Probabilidade "por dia" -> probabilidade no intervalo dt (preservado da v71)
  function probDia(pDia, dt) {
    return 1 - Math.pow(1 - limitar(pDia, 0, 1), Math.max(0, dt));
  }

  function artigo(nome) {
    const plural = ['EUA', 'Países Baixos', 'Emirados Árabes Unidos', 'Filipinas', 'Bahamas', 'Ilhas Malvinas', 'Ilhas Salomão'];
    const semArtigo = ['Portugal', 'Cuba', 'Israel', 'Angola', 'Moçambique', 'Madagascar', 'Taiwan', 'Porto Rico', 'Chipre', 'Chipre do Norte',
      'Omã', 'Fiji', 'Vanuatu', 'Belize', 'Honduras', 'El Salvador', 'Trinidad e Tobago', 'Timor-Leste', 'Brunei', 'Belarus', 'Mianmar',
      'Bangladesh', 'Sri Lanka', 'Singapura', 'Marrocos', 'Montenegro', 'Kosovo', 'Luxemburgo', 'Djibuti', 'Burkina Faso', 'Ruanda', 'Burundi',
      'Uganda', 'Gana', 'Serra Leoa', 'Camarões', 'Cabo Verde', 'São Tomé', 'Andorra', 'Mônaco'];
    if (plural.includes(nome)) return /^(Filipinas|Bahamas|Ilhas)/.test(nome) ? 'nas' : 'nos';
    if (semArtigo.includes(nome)) return 'em';
    if (/a$|ia$|ândia$/.test(nome) || ['RD Congo', 'Guiné-Bissau', 'Guiné Equatorial', 'Nova Zelândia', 'Costa do Marfim', 'Coreia do Norte', 'Coreia do Sul',
      'África do Sul', 'Arábia Saudita', 'Papua-Nova Guiné', 'Macedônia do Norte', 'República Dominicana', 'República Centro-Africana', 'Bósnia e Herzegovina',
      'Suíça', 'Guiné', 'Palestina', 'Nova Caledônia'].includes(nome)) {
      if (['Canadá', 'Panamá', 'Nepal', 'Catar', 'Paquistão', 'Japão', 'Butão', 'Gabão', 'Sudão', 'Iêmen', 'Malaui', 'Quênia', 'Saara Ocidental'].includes(nome)) return 'no';
      return 'na';
    }
    return 'no';
  }

  /* ---------- CRIAÇÃO ---------- */
  function criar(opc) {
    const R = P.REGRAS;
    const agente = R.agentes[opc.agente];
    const dif = R.dificuldades[opc.dificuldade];
    if (!agente || !dif) throw new Error('agente ou dificuldade inválidos');

    // Modificadores combinados: perfil + cenário
    const mod = { cresc: 1, terra: 1, ar: 1, mar: 1, pesquisa: 1, vacina: 1, ameaca: 1, reacao: 1, incubacao: 1, custo: 1, capacidade: 0, dnaInicial: 0 };
    const fontes = [];
    if (opc.perfil) fontes.push(opc.perfil);
    if (opc.cenario) opc.cenario.mods.forEach(m => fontes.push(m));
    fontes.forEach(f => {
      Object.entries(f.mult || {}).forEach(([k, v]) => { mod[k] *= v; });
      Object.entries(f.soma || {}).forEach(([k, v]) => { mod[k] += v; });
    });

    const semente = (opc.semente !== undefined ? opc.semente : Math.floor(Math.random() * 4294967296)) >>> 0;
    const base = { rngA: semente }; ligarRng(base); const rng = base.rng;

    const paises = {};
    let popTotal = 0;
    Object.entries(P.MUNDO).forEach(([iso, d]) => {
      const j = () => 1 + (rng() * 2 - 1) * R.reacao.variacao;
      const pesoRenda = { alta: 1.5, media: 1.0, baixa: 0.6 }[d.renda];
      paises[iso] = {
        iso, nome: d.nome, pop: d.pop, clima: d.clima, renda: d.renda, vizinhos: d.vizinhos,
        temAeroporto: d.hubs.some(h => h.tipo === 'aeroporto'),
        temPorto: d.hubs.some(h => h.tipo === 'porto'),
        trafego: limitar(Math.pow(d.pop / 5e7, 0.3) * pesoRenda, R.trafego.min, R.trafego.max),
        infectados: 0, mortos: 0, curados: 0, vacinados: 0,
        ordem: 0, passoDna: 1, colapso: 0, jaInfectado: false, diaInfeccao: null, via: null,
        aeroportoAberto: true, portoAberto: true, fronteiraAberta: true,
        limiar: { porto: R.reacao.limiar.porto * j(), aeroporto: R.reacao.limiar.aeroporto * j(), fronteira: R.reacao.limiar.fronteira * j() },
        focoAte: -1, discreto: 1, medidas: [], entradaDe: null, jit: 0.8 + rng() * 0.4
      };
      popTotal += d.pop;
    });

    const s = {
      semente, rngA: 0,
      nome: opc.nome || 'Agente', agenteNome: opc.agente, dificuldadeNome: opc.dificuldade,
      agente, dif, mod, perfil: opc.perfil || null, cenario: opc.cenario || null,
      paises, lista: Object.values(paises), popTotal,
      iniciada: false, fim: null, dia: 0, diaInt: 0, origem: null,
      dna: R.dnaInicial + mod.dnaInicial,
      possui: {},            // id -> { desde, dormente }
      deriva: { c: 0, v: 0, l: 0 },
      attr: null, alvo: null,
      cura: 0, vacina: 0, curaPronta: false, vacinaPronta: false, pesquisaIniciada: false, marcoCura: 0,
      nivel: 0, alarme: 0,
      tot: { infectados: 0, mortos: 0, curados: 0, vacinados: 0, saudaveis: popTotal, vivos: popTotal },
      diasParado: 0, oferta: null, mutacoes: 0, diasBrasa: 0, diasSemDna: 0, dnaOntem: 0,
      carta: null, ultimaCarta: -999,
      eventos: [],
      evento: null, proxEvento: 0, ev: {}, evPais: {}, lider: null,
      combos: {}, hist: [], marcos: [], replay: [],
      est: { paisesInfectados: 0, viaTerra: 0, viaAr: 0, viaMar: 0, viaEsporos: 0, evolucoes: 0, dormencias: 0, paisesExtintos: 0,
             picoNivel: 0, primeiraMorte: null, combos: 0, medidas: 0, trocasLider: 0, infectadosAteModerado: 0, paisesAteModerado: 0, paisesAteBaixo: 0, derrubouCuraAlta: false, cartas: 0, ofertasAceitas: 0, dnaGanho: 0 }
    };
    s.rngA = base.rngA; ligarRng(s);
    s.proxEvento = P.EVENTOS_RITMO.primeiroMin + Math.floor(s.rng() * (P.EVENTOS_RITMO.primeiroMax - P.EVENTOS_RITMO.primeiroMin));
    recalcular(s);
    return s;
  }

  function noticia(s, texto, pri) { s.eventos.push({ tipo: 'noticia', texto, pri: pri || 1 }); }
  function ganharDna(s, n) { s.dna += n; s.est.dnaGanho += n; }

  /* ---------- CARACTERÍSTICAS ---------- */
  function tabela() {
    if (!P._idx) { P._idx = {}; P.CARACTERISTICAS.forEach(c => { P._idx[c.id] = c; }); }
    return P._idx;
  }

  function incubacao(s) { return P.REGRAS.incubacaoDias * s.agente.incubacao * s.mod.incubacao; }

  // Recalcula atributos efetivos (attr) e os de destino depois da incubação (alvo)
  function recalcular(s) {
    const R = P.REGRAS, T = tabela(), inc = incubacao(s);
    const base = () => ({ c: s.deriva.c, v: s.deriva.v, l: s.deriva.l, terra: 0, ar: 0, mar: 0, frio: 0, arido: 0, rica: 0, tropical: 0,
      cap: s.agente.capacidade + s.mod.capacidade, usado: 0, pesquisa: 1, vacina: 1,
      vazaFronteira: R.vazamento.fronteira, vazaPorto: R.vazamento.porto, vazaAeroporto: R.vazamento.aeroporto });
    const a = base(), alvo = base();
    Object.entries(s.possui).forEach(([id, estado]) => {
      const c = T[id], e = c.efeitos;
      if (e.cap) { a.cap += e.cap; alvo.cap += e.cap; }
      let rampa;
      if (estado.dormente) {
        // dormência: o espaço é liberado na hora, mas o efeito some aos poucos
        rampa = inc <= 0 ? 0 : (estado.nivelAoDormir || 0) * limitar(1 - (s.dia - estado.dormeDesde) / inc, 0, 1);
        if (rampa <= 0) return;
        ['c', 'v', 'l', 'terra', 'ar', 'mar', 'frio', 'arido', 'rica', 'tropical'].forEach(k => { if (e[k]) a[k] += e[k] * rampa; });
        return;
      }
      a.usado += c.tam; alvo.usado += c.tam;
      rampa = inc <= 0 ? 1 : limitar((s.dia - estado.desde) / inc, 0, 1);
      ['c', 'v', 'l', 'terra', 'ar', 'mar', 'frio', 'arido', 'rica', 'tropical'].forEach(k => {
        if (e[k]) { a[k] += e[k] * rampa; alvo[k] += e[k]; }
      });
      ['vazaFronteira', 'vazaPorto', 'vazaAeroporto'].forEach(k => {
        if (e[k]) { a[k] = Math.max(a[k], e[k] * rampa); alvo[k] = Math.max(alvo[k], e[k]); }
      });
      if (e.pesquisa) { a.pesquisa *= 1 - e.pesquisa * rampa; alvo.pesquisa *= 1 - e.pesquisa; }
      if (e.vacina) { a.vacina *= 1 - e.vacina * rampa; alvo.vacina *= 1 - e.vacina; }
    });
    // Combinações: as duas características ativas ao mesmo tempo
    (P.COMBINACOES || []).forEach(cb => {
      const est = cb.de.map(id => s.possui[id]);
      if (est.some(e => !e || e.dormente)) return;
      const rampa = inc <= 0 ? 1 : Math.min(...est.map(e => limitar((s.dia - e.desde) / inc, 0, 1)));
      if (!s.combos[cb.id]) { s.combos[cb.id] = s.dia; s.est.combos++; s.eventos.push({ tipo: 'combo', id: cb.id, nome: cb.nome });
        noticia(s, `${s.nome.toUpperCase()} SURPREENDE PESQUISADORES: EFEITO "${cb.nome.toUpperCase()}" OBSERVADO.`, 2); }
      Object.entries(cb.efeitos).forEach(([k, v]) => {
        if (k === 'pesquisa') { a.pesquisa *= 1 - v * rampa; alvo.pesquisa *= 1 - v; }
        else { a[k] += v * rampa; alvo[k] += v; }
      });
    });
    [a, alvo].forEach(o => { o.c = Math.max(0, o.c); o.v = Math.max(0, o.v); o.l = Math.max(0, o.l); });
    s.attr = a; s.alvo = alvo;
  }

  function descontoOferta(s) {
    const O = P.REGRAS.oferta;
    if (!s.oferta) return 0;
    return limitar(O.descontoBase + O.porDia * Math.max(0, s.diasParado - O.diasParado) + O.porCura * s.cura, 0, O.descontoMax);
  }

  function custo(s, id) {
    const c = tabela()[id];
    let v = c.custo * s.mod.custo;
    if (s.agente.custoLetal && c.efeitos.l > 0) v *= s.agente.custoLetal;
    if (s.oferta && s.oferta.id === id) v *= 1 - descontoOferta(s);
    return Math.max(1, Math.round(v));
  }

  function custoReativar(s, id) {
    return Math.max(1, Math.ceil(tabela()[id].custo * P.REGRAS.reativarFracao));
  }

  // estado: 'ativa' | 'incubando' | 'dormente' | 'disponivel' | 'bloqueada'
  function situacao(s, id) {
    const c = tabela()[id], e = s.possui[id];
    if (e) {
      if (e.dormente) return 'dormente';
      return (s.dia - e.desde) < incubacao(s) ? 'incubando' : 'ativa';
    }
    if (c.requer.length && !c.requer.some(r => s.possui[r])) return 'bloqueada';
    return 'disponivel';
  }

  // dias que faltam para o efeito de uma característica dormente sumir (0 = já sumiu)
  function diasAteSumir(s, id) {
    const e = s.possui[id];
    if (!e || !e.dormente || !(e.nivelAoDormir > 0)) return 0;
    return Math.max(0, incubacao(s) - (s.dia - e.dormeDesde));
  }

  function podeEvoluir(s, id) {
    if (s.fim || !s.iniciada) return { ok: false, motivo: 'Libere o agente primeiro.' };
    const c = tabela()[id], sit = situacao(s, id);
    if (sit === 'bloqueada') return { ok: false, motivo: 'Requer: ' + c.requer.map(r => tabela()[r].nome).join(' ou ') };
    if (sit !== 'disponivel') return { ok: false, motivo: 'Já adquirida.' };
    if (s.dna < custo(s, id)) return { ok: false, motivo: 'DNA insuficiente.' };
    if (s.attr.usado + c.tam > s.attr.cap) return { ok: false, motivo: 'Sem espaço no genoma. Ponha algo em dormência.' };
    return { ok: true };
  }

  function evoluir(s, id) {
    const p = podeEvoluir(s, id);
    if (!p.ok) return p;
    const R = P.REGRAS, c = tabela()[id];
    const eraOferta = s.oferta && s.oferta.id === id;
    s.dna -= custo(s, id);
    s.possui[id] = { desde: s.dia, dormente: false };
    s.est.evolucoes++;
    s.marcos.push({ d: s.dia, nome: c.nome });
    if (eraOferta) s.est.ofertasAceitas++;
    s.oferta = null; s.diasParado = 0;

    // Evoluir obriga os cientistas a refazer parte da pesquisa
    aplicarAtraso(s, limitar((c.efeitos.atraso || R.atrasoPadrao) * (s.agente.atraso || 1), 0, 0.9));
    recalcular(s);
    return { ok: true };
  }

  // Mutação forçada: ação repetível que gasta DNA para invalidar parte da pesquisa. Cada uso encarece o próximo.
  function custoMutacao(s) { return Math.round(P.REGRAS.mutacaoForcada.custo * (1 + s.mutacoes) * s.mod.custo); }

  function podeMutar(s) {
    if (s.fim || !s.iniciada) return { ok: false, motivo: 'Libere o agente primeiro.' };
    if (s.cura <= 0 && s.vacina <= 0) return { ok: false, motivo: 'Ainda não há pesquisa para atrasar.' };
    if (s.dna < custoMutacao(s)) return { ok: false, motivo: 'DNA insuficiente.' };
    return { ok: true };
  }

  function mutar(s) {
    const p = podeMutar(s);
    if (!p.ok) return p;
    s.dna -= custoMutacao(s);
    s.mutacoes++;
    aplicarAtraso(s, limitar(P.REGRAS.mutacaoForcada.atraso * (s.agente.atraso || 1), 0, 0.9));
    s.diasParado = 0;
    return { ok: true };
  }

  function aplicarAtraso(s, atraso) {
    if (s.cura <= 0 && s.vacina <= 0) return;
    if (s.cura >= 0.8 && atraso >= 0.1) s.est.derrubouCuraAlta = true;
    s.cura *= 1 - atraso; s.vacina *= 1 - atraso;
    if (s.curaPronta && s.cura < 1) { s.curaPronta = false; noticia(s, `${s.nome.toUpperCase()} MUDOU. A CURA EM DISTRIBUIÇÃO DEIXOU DE FUNCIONAR.`, 3); }
    if (s.vacinaPronta && s.vacina < 1) { s.vacinaPronta = false; noticia(s, `VACINA CONTRA ${s.nome.toUpperCase()} PERDE EFICÁCIA. CAMPANHAS SUSPENSAS.`, 3); }
    s.marcoCura = Math.min(s.marcoCura, Math.floor(s.cura * 4));
  }

  function podeDormir(s, id) {
    const e = s.possui[id], c = tabela()[id];
    if (!e || e.dormente) return { ok: false, motivo: 'Não está ativa.' };
    if (c.efeitos.cap) return { ok: false, motivo: 'Expansões do genoma não podem dormir.' };
    return { ok: true };
  }

  function dormir(s, id) {
    const p = podeDormir(s, id);
    if (!p.ok) return p;
    const inc = incubacao(s), e = s.possui[id];
    e.nivelAoDormir = inc <= 0 ? 1 : limitar((s.dia - e.desde) / inc, 0, 1);
    e.dormeDesde = s.dia;
    e.dormente = true;
    s.est.dormencias++;
    recalcular(s);
    return { ok: true };
  }

  function podeReativar(s, id) {
    const e = s.possui[id], c = tabela()[id];
    if (!e || !e.dormente) return { ok: false, motivo: 'Não está dormente.' };
    if (s.dna < custoReativar(s, id)) return { ok: false, motivo: 'DNA insuficiente.' };
    if (s.attr.usado + c.tam > s.attr.cap) return { ok: false, motivo: 'Sem espaço no genoma.' };
    return { ok: true };
  }

  function reativar(s, id) {
    const p = podeReativar(s, id);
    if (!p.ok) return p;
    s.dna -= custoReativar(s, id);
    // retoma do ponto em que o efeito estava, em vez de recomeçar do zero
    const inc = incubacao(s), ant = s.possui[id];
    const nivel = inc <= 0 ? 0 : (ant.nivelAoDormir || 0) * limitar(1 - (s.dia - ant.dormeDesde) / inc, 0, 1);
    s.possui[id] = { desde: s.dia - nivel * inc, dormente: false };
    recalcular(s);
    return { ok: true };
  }

  /* ---------- PROPAGAÇÃO ---------- */
  function saudaveis(c) { return Math.max(0, c.pop - c.infectados - c.mortos - c.curados - c.vacinados); }

  function aptidao(s, c) {
    const R = P.REGRAS, a = s.attr;
    let clima = R.clima[c.clima];
    if (c.clima === 'frio') clima += a.frio;
    else if (c.clima === 'arido') clima += a.arido;
    else if (c.clima === 'tropical') clima += a.tropical;
    let renda = R.renda[c.renda];
    if (c.renda === 'alta') renda += a.rica;
    return Math.min(R.aptidaoMax, clima) * Math.min(R.aptidaoMax, renda);
  }

  function semear(s, c, via, de) {
    if (saudaveis(c) < 1) return false;
    const R = P.REGRAS;
    if (!c.jaInfectado) {
      c.jaInfectado = true; c.diaInfeccao = s.dia; c.via = via; c.entradaDe = de || null;
      s.est.paisesInfectados++;
      // rendimento decrescente: os primeiros países rendem DNA a cada ordem de grandeza; os seguintes, mais espaçado
      const faixa = R.dnaPorOrdem.find(f => s.est.paisesInfectados <= f.ate) || R.dnaPorOrdem[R.dnaPorOrdem.length - 1];
      c.passoDna = faixa.cada + (s.agente.dnaOrdemExtra || 0);
      if (via === 'terra') s.est.viaTerra++;
      else if (via === 'ar') s.est.viaAr++;
      else if (via === 'mar') s.est.viaMar++;
      else if (via === 'esporos') s.est.viaEsporos++;
      const rotulo = { inicial: 'INICIAL', terra: 'TERRESTRE', ar: 'AÉREA', mar: 'MARÍTIMA', esporos: 'POR ESPOROS', salto: 'TERRESTRE' }[via] || via.toUpperCase();
      if (via !== 'inicial' && (c.pop >= R.noticiaPopMin || s.est.paisesInfectados <= 5)) noticia(s, `VETOR CONFIRMADO ${artigo(c.nome).toUpperCase()} ${c.nome.toUpperCase()}. PROPAGAÇÃO ${rotulo} DETECTADA.`, c.pop > 3e7 ? 2 : 1);
      s.eventos.push({ tipo: 'pais', iso: c.iso, via, de: de || null });

      // Cartão de decisão (não no paciente zero, com intervalo mínimo)
      if (via !== 'inicial' && !s.carta && s.dia - s.ultimaCarta >= R.carta.intervaloDias) criarCarta(s, c);
    }
    c.infectados += 1;
    s.tot.infectados += 1; s.tot.saudaveis = Math.max(0, s.tot.saudaveis - 1);
    return true;
  }

  function criarCarta(s, c) {
    const R = P.REGRAS.carta;
    const extras = [
      { id: 'foco', titulo: 'Surto concentrado', texto: `Crescimento +${Math.round((R.focoMult - 1) * 100)}% ${artigo(c.nome)} ${c.nome} por ${R.focoDias} dias.` },
      { id: 'discreto', titulo: 'Entrada discreta', texto: `${c.nome} demora bem mais para fechar suas rotas.` }
    ];
    if (c.vizinhos.some(v => !s.paises[v].jaInfectado && s.paises[v].fronteiraAberta)) {
      extras.push({ id: 'salto', titulo: 'Cruzar a fronteira', texto: 'Um vizinho ainda limpo recebe o agente agora.' });
    }
    if (s.cura > 0.1) extras.push({ id: 'sabotagem', titulo: 'Amostras trocadas', texto: `A cura perde ${Math.round(R.sabotagem * 100)} pontos percentuais.` });
    const outra = extras[Math.floor(s.rng() * extras.length)];
    s.carta = {
      iso: c.iso, pais: c.nome, expira: s.dia + R.validadeDias,
      opcoes: [{ id: 'dna', titulo: 'Sequenciar amostras', texto: `+${R.dnaAgora} de DNA agora.` }, outra]
    };
    s.ultimaCarta = s.dia;
    s.eventos.push({ tipo: 'carta' });
  }

  function resolverCarta(s, indice) {
    if (!s.carta) return false;
    const R = P.REGRAS.carta, c = s.paises[s.carta.iso], op = s.carta.opcoes[indice];
    if (!op) return false;
    if (op.id === 'dna') ganharDna(s, R.dnaAgora);
    else if (op.id === 'foco') c.focoAte = s.dia + R.focoDias;
    else if (op.id === 'discreto') c.discreto = R.discretoMult;
    else if (op.id === 'sabotagem') {
      s.cura = Math.max(0, s.cura - R.sabotagem);
      s.marcoCura = Math.min(s.marcoCura, Math.floor(s.cura * 4));
      if (s.curaPronta && s.cura < 1) { s.curaPronta = false; noticia(s, `LOTES DA CURA CONTAMINADOS. DISTRIBUIÇÃO INTERROMPIDA.`, 3); }
    }
    else if (op.id === 'salto') {
      const livres = c.vizinhos.map(v => s.paises[v]).filter(v => !v.jaInfectado);
      if (livres.length) semear(s, livres[Math.floor(s.rng() * livres.length)], 'salto', c.iso);
    }
    s.est.cartas++;
    s.carta = null;
    return true;
  }

  function sortearDestino(s, origem, campoTem, campoAberto, vaza) {
    let total = 0;
    const cand = [];
    for (const d of s.lista) {
      if (d === origem || !d[campoTem]) continue;
      const peso = d.trafego * (d[campoAberto] ? 1 : vaza);
      if (peso <= 0) continue;
      cand.push(d); total += peso; d._peso = peso;
    }
    let x = s.rng() * total;
    for (const d of cand) { x -= d._peso; if (x <= 0) return d; }
    return cand[cand.length - 1] || null;
  }

  /* ---------- PASSO ---------- */
  function passo(s, dt) {
    if (!s.iniciada || s.fim || dt <= 0) return;
    const R = P.REGRAS, ag = s.agente, dif = s.dif;
    s.dia += dt;
    recalcular(s);
    const a = s.attr;

    const arranque = 1 + (R.arranque.mult - 1) * Math.max(0, 1 - s.dia / R.arranque.dias);
    const taxaBase = dif.cresc * ag.cresc * s.mod.cresc * (1 + a.c / R.contagioDiv) * arranque;
    const morteDia = a.l * R.mortePorPonto * (dif.morte || 1);
    const ev = s.ev;
    const multTerra = dif.terra * ag.terra * s.mod.terra * (1 + a.terra) * arranque * (ev.terra || 1);
    const multAr = dif.ar * ag.ar * s.mod.ar * (1 + a.ar) * arranque * (ev.ar || 1);
    const multMar = dif.mar * ag.mar * s.mod.mar * (1 + a.mar) * arranque * (ev.mar || 1);
    const pesoMorte = ag.visMorte || 1;
    const forcaMedidas = (P.MEDIDAS_FORCA || {})[s.dificuldadeNome] || 1;
    // no Casual, rotas fechadas ainda deixam passar bastante coisa
    if (dif.vaza) { a.vazaFronteira = Math.max(a.vazaFronteira, dif.vaza); a.vazaPorto = Math.max(a.vazaPorto, dif.vaza); a.vazaAeroporto = Math.max(a.vazaAeroporto, dif.vaza); }

    let tI = 0, tM = 0, tC = 0, tV = 0, lab = 0, labMax = 0;

    for (const c of s.lista) {
      const piso = 0.002 * c.pop;
      // freio = medidas do governo (se ele ainda funciona) × evento em curso no país
      const evP = s.evPais[c.iso];
      let terraLocal = evP && evP.terra ? evP.terra : 1;
      c.freio = evP && evP.cresc ? evP.cresc : 1;
      if (c.medidas.length && c.colapso < 2) {
        for (const id of c.medidas) { const m = medidaPorId(id); if (m.cresc) c.freio *= Math.pow(m.cresc, forcaMedidas); if (m.terra) terraLocal *= Math.pow(m.terra, forcaMedidas); }
      }

      if (c.infectados > 0) {
        // 1) crescimento logístico sobre quem ainda está saudável
        let S = saudaveis(c);
        if (S > 0) {
          let taxa = taxaBase * aptidao(s, c) * c.freio;
          if (s.dia < c.focoAte) taxa *= R.carta.focoMult;
          let novos = taxa * c.infectados * (S / c.pop) * dt;
          // país tomado (mais da metade atingida): quem sobrou saudável é alcançado rápido, sem cauda infinita
          if (c.infectados + c.mortos > 0.5 * c.pop) novos = Math.max(novos, R.tomadoFator * taxa * Math.max(S, piso) * dt);
          c.infectados += Math.min(S, novos);
        }

        // 2) mortes (aceleram com o colapso do país)
        if (morteDia > 0) {
          const m = morteDia * (1 + 2 * (c.mortos / c.pop));
          // na reta final do país (mais da metade morta) a contagem termina de forma linear, sem cauda infinita
          const baseMorte = c.mortos > 0.5 * c.pop ? Math.max(c.infectados, piso) : c.infectados;
          const d = Math.min(c.infectados, baseMorte * m * dt);
          c.infectados -= d; c.mortos += d;
          if (s.est.primeiraMorte === null && c.mortos >= 1) { s.est.primeiraMorte = s.dia; s.eventos.push({ tipo: 'primeiraMorte', iso: c.iso }); }
        }

        // 3) cura em distribuição
        if (s.curaPronta && c.infectados > 0) {
          const ef = (c.colapso >= 2 ? 0.3 : 1) * R.distribuicao.cura;
          const d = Math.min(c.infectados, Math.max(c.infectados, piso) * ef * dt);
          c.infectados -= d; c.curados += d;
        }
        if (c.infectados < 1e-6) c.infectados = 0;

        // 4) DNA por ordem de grandeza
        if (c.infectados >= 1) {
          const ordem = Math.floor(Math.log10(c.infectados) + 1e-9) + 1;
          while (c.ordem < ordem) { c.ordem++; if (c.ordem % c.passoDna === 0) ganharDna(s, 1); }
        }

        // 5) rotas para fora
        const fr = Math.pow(c.infectados / c.pop, R.expoenteRota);
        if (fr > 0) {
          for (const iso of c.vizinhos) {
            const n = s.paises[iso];
            if (n.jaInfectado && n.infectados > 0) continue;
            const aberta = c.fronteiraAberta && n.fronteiraAberta;
            if (s.rng() < probDia(multTerra * terraLocal * fr * (aberta ? 1 : a.vazaFronteira), dt)) {
              if (semear(s, n, 'terra', c.iso)) s.eventos.push({ tipo: 'viagem', via: 'terra', de: c.iso, para: n.iso, infectou: true });
            }
          }
          if (c.temAeroporto) {
            const saida = c.aeroportoAberto ? 1 : a.vazaAeroporto;
            if (s.rng() < probDia(multAr * c.trafego * fr * saida, dt)) {
              const d = sortearDestino(s, c, 'temAeroporto', 'aeroportoAberto', a.vazaAeroporto);
              if (d) { const novo = d.infectados <= 0 && semear(s, d, 'ar', c.iso); s.eventos.push({ tipo: 'viagem', via: 'ar', de: c.iso, para: d.iso, infectou: !!novo }); }
            }
          }
          if (c.temPorto) {
            const saida = c.portoAberto ? 1 : a.vazaPorto;
            if (s.rng() < probDia(multMar * c.trafego * fr * saida, dt)) {
              const d = sortearDestino(s, c, 'temPorto', 'portoAberto', a.vazaPorto);
              if (d) { const novo = d.infectados <= 0 && semear(s, d, 'mar', c.iso); s.eventos.push({ tipo: 'viagem', via: 'mar', de: c.iso, para: d.iso, infectou: !!novo }); }
            }
          }
        }
      }

      // 6) vacina em distribuição
      if (s.vacinaPronta) {
        const S = saudaveis(c);
        if (S > 0) {
          const ef = (c.colapso >= 2 ? 0.3 : 1) * R.distribuicao.vacina;
          c.vacinados += Math.min(S, Math.max(S, piso) * ef * dt);
        }
      }

      // 7) colapso
      const frM = c.mortos / c.pop;
      while (c.colapso < R.colapso.length) {
        const prox = R.colapso[c.colapso];
        const atingiu = prox.fracao >= 1 ? (c.pop - c.mortos) < 1 : frM >= prox.fracao;
        if (!atingiu) break;
        c.colapso++;
        if (prox.dna) ganharDna(s, prox.dna);
        if (c.colapso === R.colapso.length) {
          c.mortos = c.pop; c.infectados = 0; c.curados = 0; c.vacinados = 0;
          s.est.paisesExtintos++;
          if (c.pop >= R.noticiaPopMin) noticia(s, `${c.nome.toUpperCase()} NÃO RESPONDE. NENHUM SOBREVIVENTE CONFIRMADO.`, c.pop > 3e7 ? 3 : 2);
          s.eventos.push({ tipo: 'extinto', iso: c.iso });
        } else if (c.pop > 2e7) {
          noticia(s, c.colapso === 1 ? `SISTEMA DE SAÚDE ${artigo(c.nome).toUpperCase()} ${c.nome.toUpperCase()} ENTRA EM COLAPSO.` : `GOVERNO ${artigo(c.nome).toUpperCase()} ${c.nome.toUpperCase()} DEIXA DE FUNCIONAR.`, 2);
        }
      }

      tI += c.infectados; tM += c.mortos; tC += c.curados; tV += c.vacinados;
      const pl = R.pesoLab[c.renda] * c.pop;
      labMax += pl;
      lab += pl * (1 - frM) * (c.colapso >= 2 ? 0.3 : 1) * (evP && evP.semLab ? 0 : 1);
    }

    s.tot = { infectados: tI, mortos: tM, curados: tC, vacinados: tV, vivos: s.popTotal - tM, saudaveis: Math.max(0, s.popTotal - tI - tM - tC - tV) };

    // Ameaça global
    const A = R.alarme;
    s.alarme = (tI * (A.visBase + a.v / A.visDiv) * ag.vis + tM * A.pesoMorte * pesoMorte) / s.popTotal * s.mod.ameaca * (ev.ameaca || 1);
    let nivel = 0;
    while (nivel < A.limiares.length && s.alarme >= A.limiares[nivel]) nivel++;
    if (nivel !== s.nivel) {
      if (nivel > s.nivel) {
        const txt = ['', `OMS REGISTRA CASOS ATÍPICOS E ABRE INVESTIGAÇÃO SOBRE ${s.nome.toUpperCase()}.`, `${s.nome.toUpperCase()} DECLARADA EMERGÊNCIA DE SAÚDE INTERNACIONAL.`,
          `PANDEMIA: ${s.nome.toUpperCase()} MOBILIZA LABORATÓRIOS DO MUNDO INTEIRO.`, `AMEAÇA EXISTENCIAL. TODOS OS RECURSOS DO PLANETA VOLTADOS CONTRA ${s.nome.toUpperCase()}.`][nivel];
        if (nivel > s.est.picoNivel) noticia(s, txt, 3);
      }
      s.eventos.push({ tipo: 'nivel', nivel, subiu: nivel > s.nivel });
      s.nivel = nivel;
      s.est.picoNivel = Math.max(s.est.picoNivel, nivel);
    }
    if (s.est.picoNivel <= 1) s.est.paisesAteBaixo = s.est.paisesInfectados;
    if (s.est.picoNivel <= 2) { s.est.infectadosAteModerado = Math.max(s.est.infectadosAteModerado, tI); s.est.paisesAteModerado = s.est.paisesInfectados; }

    // Pesquisa
    let fator = R.pesquisaPorNivel[s.nivel];
    if (ag.pesquisaDesdeInicio) fator = Math.max(fator, R.pesquisaPorNivel[1]);
    if (fator > 0) {
      if (!s.pesquisaIniciada) { s.pesquisaIniciada = true; s.eventos.push({ tipo: 'descoberta' }); noticia(s, `LABORATÓRIOS COMEÇAM A BUSCAR UMA CURA PARA ${s.nome.toUpperCase()}.`, 2); }
      // piso: mesmo com o mundo em colapso sobram laboratórios de emergência, então a pesquisa nunca para de vez
      const cap = Math.max(R.labMinimo, labMax > 0 ? lab / labMax : 0);
      const porDia = fator * cap * ag.pesquisa * s.mod.pesquisa * a.pesquisa * (ev.pesquisa || 1) * (s.lider ? 1 : P.LABS.semLider) / dif.pesquisaDias;
      if (!s.curaPronta) {
        s.cura = Math.min(1, s.cura + porDia * dt);
        const marco = Math.floor(s.cura * 4);
        if (marco > s.marcoCura && marco < 4) { s.marcoCura = marco; noticia(s, `PESQUISA DA CURA ATINGE ${marco * 25}%.`, 2); s.eventos.push({ tipo: 'marcoCura', marco }); }
        if (s.cura >= 1) { s.curaPronta = true; s.marcoCura = 4; s.eventos.push({ tipo: 'curaPronta' }); noticia(s, `CURA PARA ${s.nome.toUpperCase()} APROVADA. DISTRIBUIÇÃO MUNDIAL COMEÇA.`, 3); }
      }
      if (!s.vacinaPronta) {
        s.vacina = Math.min(1, s.vacina + porDia * R.vacinaRelativa * s.mod.vacina * a.vacina * dt);
        if (s.vacina >= 1) { s.vacinaPronta = true; s.eventos.push({ tipo: 'vacinaPronta' }); noticia(s, `VACINA CONTRA ${s.nome.toUpperCase()} LIBERADA. FILAS EM TODO O MUNDO.`, 3); }
      }
    }

    // Eventos de dia inteiro
    while (Math.floor(s.dia) > s.diaInt) { s.diaInt++; diaInteiro(s); }

    verificarFim(s);
  }

  function diaInteiro(s) {
    const R = P.REGRAS, ag = s.agente, a = s.attr;

    // Reação dos países: fecham porto, aeroporto e fronteira um a um
    const visLocal = (R.reacao.visBase + a.v / R.reacao.visDiv) * ag.vis;
    const empurrao = R.reacao.empurraoGlobal[s.nivel];
    s._fechamentos = [];
    for (const c of s.lista) {
      if (c.colapso >= 3) continue;
      const local = (c.infectados / c.pop) * visLocal + (c.mortos / c.pop) * R.reacao.pesoMorte * (ag.visMorte || 1);
      let x = (local + empurrao) * s.dif.reacao * s.mod.reacao * (s.ev.reacao || 1) * R.reacao.porRenda[c.renda] / c.discreto;
      if (c.medidas.includes('testes')) x *= medidaPorId('testes').alerta;
      // medidas de governo (enquanto o governo funciona)
      if (c.colapso < 2 && c.jaInfectado) {
        for (const m of P.MEDIDAS) {
          if (c.medidas.includes(m.id)) continue;
          if (m.rendaMin === 'media' && c.renda === 'baixa') continue;
          const bateu = m.gatilhoMortos ? (c.mortos / c.pop) >= m.gatilhoMortos * c.jit : x >= m.limiar * c.jit;
          if (bateu) { c.medidas.push(m.id); s.est.medidas++; s.eventos.push({ tipo: 'medida', iso: c.iso, id: m.id });
            if (c.pop > 8e7) noticia(s, `${c.nome.toUpperCase()} ${m.manchete}.`, 1); }
        }
      }
      if (c.temPorto && c.portoAberto && x >= c.limiar.porto) fechar(s, c, 'porto');
      if (c.temAeroporto && c.aeroportoAberto && x >= c.limiar.aeroporto) fechar(s, c, 'aeroporto');
      if (c.fronteiraAberta && c.vizinhos.length && x >= c.limiar.fronteira) fechar(s, c, 'fronteira');
    }

    // Manchetes de fechamento: até dois países saem pelo nome; acima disso, um resumo do dia
    {
      const f = s._fechamentos, grandes = f.filter(x => x.c.pop > 3e7);
      const txt = { porto: 'FECHA SEUS PORTOS', aeroporto: 'SUSPENDE TODOS OS VOOS', fronteira: 'FECHA AS FRONTEIRAS TERRESTRES' };
      if (f.length >= 3) {
        const n = new Set(f.map(x => x.c.iso)).size;
        noticia(s, `${n} PAÍSES RESTRINGEM PORTOS, VOOS OU FRONTEIRAS NUM ÚNICO DIA${grandes.length ? ', ENTRE ELES ' + grandes[0].c.nome.toUpperCase() : ''}.`, 2);
      } else grandes.forEach(x => noticia(s, `${x.c.nome.toUpperCase()} ${txt[x.qual]}.`, 1));
    }

    eventoMundial(s);
    liderDaCura(s);

    // Brasa: um punhado de infectados que não cresce há semanas acaba se apagando, para a partida não ficar presa
    if (s.tot.infectados < R.brasa.limite && s.tot.mortos + s.tot.curados + s.tot.vacinados > 0.5 * s.popTotal) {
      if (++s.diasBrasa >= R.brasa.dias) for (const c of s.lista) { if (c.infectados > 0) { c.mortos = Math.min(c.pop, c.mortos + c.infectados); c.infectados = 0; } }
    } else s.diasBrasa = 0;

    // Histórico para os gráficos (1 ponto por dia) e quadros do replay (1 a cada 4 dias)
    s.hist.push([s.diaInt, Math.round(s.tot.infectados), Math.round(s.tot.mortos), Math.round(s.tot.curados + s.tot.vacinados), +s.cura.toFixed(4), +s.vacina.toFixed(4)]);
    if (s.diaInt % 4 === 0) {
      let q = '';
      for (const c of s.lista) q += String.fromCharCode(32 + Math.round(90 * Math.sqrt(c.infectados / c.pop)), 32 + Math.round(90 * (c.mortos / c.pop)));
      s.replay.push([s.diaInt, q]);
    }

    // Origem em ilha: garante a primeira exportação, para a partida não ficar parada
    if (s.diaInt === R.ilha.dia && s.est.paisesInfectados === 1) {
      const o = s.paises[s.origem];
      if (o.vizinhos.length === 0 && o.infectados > 0) {
        const porMar = o.temPorto;
        const d = sortearDestino(s, o, porMar ? 'temPorto' : 'temAeroporto', porMar ? 'portoAberto' : 'aeroportoAberto', 0);
        if (d && semear(s, d, porMar ? 'mar' : 'ar', o.iso)) s.eventos.push({ tipo: 'viagem', via: porMar ? 'mar' : 'ar', de: o.iso, para: d.iso, infectou: true });
      }
    }

    // Deriva espontânea
    if (s.diaInt % R.deriva.intervaloDias === 0 && s.rng() < ag.deriva) {
      let k = ['c', 'c', 'c', 'v', 'v', 'l'][Math.floor(s.rng() * 6)];
      if (k === 'l' && s.alvo.l - s.deriva.l <= 0) k = 'c'; // só mexe na letalidade se a praga já for letal
      const sobe = s.rng() < (k === 'c' ? (ag.derivaVies || 0.5) : k === 'v' ? (ag.derivaViesVis || 0.5) : 0.5);
      let q = (s.rng() < 0.3 ? 2 : 1) * (sobe ? 1 : -1);
      const lim = R.deriva.limite;
      q = limitar(s.deriva[k] + q, -lim, lim) - s.deriva[k];
      if (q === 0) return;
      s.deriva[k] += q;
      const nomeAttr = { c: 'CONTÁGIO', v: 'VISIBILIDADE', l: 'LETALIDADE' }[k];
      noticia(s, `DERIVA ESPONTÂNEA: ${nomeAttr} DE ${s.nome.toUpperCase()} ${q > 0 ? 'SUBIU' : 'CAIU'} ${Math.abs(q)}.`, 2);
      s.eventos.push({ tipo: 'deriva', attr: k, delta: q });
      // Vírus: cada deriva custa alguns pontos percentuais à pesquisa em andamento (não desfaz cura pronta)
      // Nunca tira mais que metade do que a pesquisa avançou desde a última deriva, para a cura não empacar para sempre.
      if (ag.derivaAtraso && !s.curaPronta) {
        const perda = Math.min(ag.derivaAtraso, Math.max(0, s.cura - (s.curaNaDeriva || 0)) * 0.5);
        s.cura = Math.max(0, s.cura - perda);
        if (!s.vacinaPronta) s.vacina = Math.max(0, s.vacina - perda);
        s.marcoCura = Math.min(s.marcoCura, Math.floor(s.cura * 4));
        s.curaNaDeriva = s.cura;
      }
    }

    // Fungo: nuvem de esporos
    if (ag.esporosDias && s.diaInt % ag.esporosDias === 0) {
      const livres = s.lista.filter(c => !c.jaInfectado);
      if (livres.length) semear(s, livres[Math.floor(s.rng() * livres.length)], 'esporos');
    }

    // Oferta do laboratório para quem está parado
    s.diasParado++;
    if (!s.oferta && s.diasParado >= R.oferta.diasParado) {
      const T = tabela();
      const cand = P.CARACTERISTICAS.filter(c => situacao(s, c.id) === 'disponivel' && s.attr.usado + c.tam <= s.attr.cap);
      if (cand.length) {
        s.oferta = { id: cand[Math.floor(s.rng() * cand.length)].id, desde: s.diaInt };
        s.eventos.push({ tipo: 'oferta', id: s.oferta.id, nome: T[s.oferta.id].nome });
      }
    }

    // Bolsa de emergência: muito tempo sem ganhar DNA nenhum rende um mínimo, para ninguém ficar sem saída
    if (s.est.dnaGanho === s.dnaOntem) {
      if (++s.diasSemDna >= R.bolsa.dias) { s.diasSemDna = 0; ganharDna(s, R.bolsa.dna); s.eventos.push({ tipo: 'bolsa', dna: R.bolsa.dna }); }
    } else s.diasSemDna = 0;
    s.dnaOntem = s.est.dnaGanho;

    // Cartão vencido: fica com a recompensa menor
    if (s.carta && s.dia >= s.carta.expira) {
      ganharDna(s, R.carta.dnaSeExpirar);
      s.carta = null;
      s.eventos.push({ tipo: 'cartaExpirou' });
    }
  }

  function medidaPorId(id) {
    if (!P._med) { P._med = {}; P.MEDIDAS.forEach(m => { P._med[m.id] = m; }); }
    return P._med[id];
  }

  // Eventos mundiais: um por vez, com efeitos temporários
  function eventoMundial(s) {
    const ritmo = P.EVENTOS_RITMO;
    if (s.evento && s.diaInt >= s.evento.ate) {
      s.eventos.push({ tipo: 'eventoFim', id: s.evento.id, nome: s.evento.nome });
      s.evento = null; s.ev = {}; s.evPais = {};
    }
    if (s.evento || s.diaInt < s.proxEvento) return;
    const def = P.EVENTOS[Math.floor(s.rng() * P.EVENTOS.length)];
    const vivos = s.lista.filter(c => c.colapso < 2);
    let alvos = [];
    if (def.alvo === 'rico') { const l = vivos.filter(c => c.renda === 'alta' && c.pop > 5e6); if (l.length) alvos = [l[Math.floor(s.rng() * l.length)]]; }
    else if (def.alvo === 'tropical') { const l = vivos.filter(c => c.clima === 'tropical' && c.pop > 5e6); if (l.length) alvos = [l[Math.floor(s.rng() * l.length)]]; }
    else if (def.alvo === 'vizinhos') { const l = vivos.filter(c => c.vizinhos.length && c.pop > 5e6); if (l.length) { const a = l[Math.floor(s.rng() * l.length)]; alvos = [a, s.paises[a.vizinhos[Math.floor(s.rng() * a.vizinhos.length)]]]; } }
    s.proxEvento = s.diaInt + def.dias + ritmo.intervaloMin + Math.floor(s.rng() * (ritmo.intervaloMax - ritmo.intervaloMin));
    if (def.alvo && !alvos.length) return;
    s.evento = { id: def.id, nome: def.nome, ate: s.diaInt + def.dias, alvos: alvos.map(c => c.iso) };
    s.ev = Object.assign({}, def.mult || {});
    s.evPais = {};
    if (def.pais) alvos.forEach(c => { s.evPais[c.iso] = def.pais; });
    const onde = alvos.length === 2 ? `ENTRE ${alvos[0].nome.toUpperCase()} E ${alvos[1].nome.toUpperCase()}` : alvos.length ? `${artigo(alvos[0].nome).toUpperCase()} ${alvos[0].nome.toUpperCase()}` : '';
    noticia(s, def.texto(onde), 3);
    s.eventos.push({ tipo: 'eventoMundial', id: def.id, nome: def.nome, dias: def.dias, alvos: s.evento.alvos });
  }

  // Líder da pesquisa: o laboratório mais forte ainda de pé. Se ele cai, a liderança muda e parte do trabalho se perde.
  function liderDaCura(s) {
    if (!s.pesquisaIniciada) return;
    const R = P.REGRAS;
    let melhor = null, peso = 0;
    for (const iso of P.LABS.paises) {
      const c = s.paises[iso];
      if (!c || c.colapso >= 2) continue;
      const w = R.pesoLab[c.renda] * c.pop * (1 - c.mortos / c.pop) * (s.evPais[iso] && s.evPais[iso].semLab ? 0.01 : 1);
      if (w > peso) { peso = w; melhor = iso; }
    }
    const atual = s.lider && s.paises[s.lider];
    if (!s.lider) {
      if (melhor) { s.lider = melhor; s.eventos.push({ tipo: 'lider', iso: melhor, primeiro: true }); noticia(s, `${s.paises[melhor].nome.toUpperCase()} ASSUME A COORDENAÇÃO MUNDIAL DA PESQUISA.`, 2); }
      return;
    }
    // só troca quando o líder atual cai (não a cada oscilação de peso)
    if (atual.colapso >= 2) {
      s.est.trocasLider++;
      aplicarAtraso(s, P.LABS.perdaAoTrocar);
      s.lider = melhor;
      if (melhor) { noticia(s, `LABORATÓRIOS ${artigo(atual.nome).toUpperCase()} ${atual.nome.toUpperCase()} CAEM. ${s.paises[melhor].nome.toUpperCase()} HERDA A PESQUISA, COM PERDAS.`, 3); s.eventos.push({ tipo: 'lider', iso: melhor, caiu: atual.iso }); }
      else { noticia(s, `ÚLTIMO GRANDE LABORATÓRIO DO MUNDO DEIXA DE OPERAR. A PESQUISA SEGUE EM ABRIGOS IMPROVISADOS.`, 3); s.eventos.push({ tipo: 'lider', iso: null, caiu: atual.iso }); }
    }
  }

  // Encerra a partida por fora (modo história)
  function encerrar(s, motivo, vitoria) {
    if (s.fim) return;
    s.fim = { vitoria: !!vitoria, motivo, dia: s.dia };
    s.fim.pontos = pontuar(s);
    s.eventos.push({ tipo: 'fim' });
  }

  // Salvar / carregar: tudo o que não é função nem referência a dados fixos
  function exportar(s) {
    const o = {};
    for (const k of Object.keys(s)) {
      if (k === 'rng' || k === 'agente' || k === 'dif' || k === 'lista' || k === 'eventos' || k === 'attr' || k === 'alvo' || k === '_fechamentos') continue;
      o[k] = s[k];
    }
    return JSON.parse(JSON.stringify(o, (k, v) => (k === '_peso' ? undefined : v)));
  }

  function importar(o) {
    const s = o;
    s.agente = P.REGRAS.agentes[s.agenteNome];
    s.dif = P.REGRAS.dificuldades[s.dificuldadeNome];
    if (!s.agente || !s.dif) throw new Error('partida salva inválida');
    s.lista = Object.values(s.paises);
    s.eventos = [];
    if (s.perfil) s.perfil = (P.PERFIS || []).find(p => p.id === s.perfil.id) || s.perfil;
    ligarRng(s);
    recalcular(s);
    return s;
  }

  function fechar(s, c, qual) {
    if (qual === 'porto') c.portoAberto = false;
    else if (qual === 'aeroporto') c.aeroportoAberto = false;
    else c.fronteiraAberta = false;
    s.eventos.push({ tipo: 'fechou', iso: c.iso, qual });
    s._fechamentos.push({ c, qual });
  }

  function verificarFim(s) {
    if (s.fim) return;
    if (s.tot.vivos < 1) {
      s.fim = { vitoria: true, motivo: 'extincao' };
    } else if (s.tot.infectados < 0.5 && s.dia > 0) {
      s.fim = { vitoria: false, motivo: (s.curaPronta || s.tot.curados > 0) ? 'cura' : (s.tot.mortos > 0 ? 'queimou' : 'sumiu') };
    }
    if (s.fim) {
      s.fim.dia = s.dia;
      s.fim.pontos = pontuar(s);
      s.eventos.push({ tipo: 'fim' });
    }
  }

  function pontuar(s) {
    const m = s.dif.pontos;
    if (s.fim.motivo === 'capitulo') return Math.round(Math.max(1000, 12000 - 10 * s.dia) * m);
    if (s.fim.vitoria) return Math.round(Math.max(1000, 20000 - 15 * s.dia) * m);
    return Math.round(5000 * (s.tot.mortos / s.popTotal) * m);
  }

  function liberar(s, iso) {
    if (s.iniciada) return false;
    const c = s.paises[iso];
    if (!c) return false;
    s.iniciada = true; s.origem = iso; s.dia = 0; s.diaInt = 0;
    semear(s, c, 'inicial');
    noticia(s, `SURTO INICIADO. PACIENTE ZERO IDENTIFICADO ${artigo(c.nome).toUpperCase()} ${c.nome.toUpperCase()}.`, 3);
    return true;
  }

  // Resumo usado pelas conquistas e pela tela final
  function resumo(s) {
    return Object.assign({}, s.est, {
      vitoria: !!(s.fim && s.fim.vitoria), motivo: s.fim ? s.fim.motivo : null, pontos: s.fim ? s.fim.pontos : 0,
      dia: s.dia, dificuldade: s.dificuldadeNome, agente: s.agenteNome, perfil: s.perfil ? s.perfil.id : null,
      cenario: s.cenario ? s.cenario.chave : null, totalPaises: s.lista.length,
      mortos: s.tot.mortos, curados: s.tot.curados, vacinados: s.tot.vacinados, popTotal: s.popTotal
    });
  }

  P.Motor = { criar, liberar, passo, evoluir, podeEvoluir, mutar, podeMutar, custoMutacao, dormir, podeDormir, reativar, podeReativar, custo, custoReativar, situacao,
    descontoOferta, diasAteSumir, encerrar, exportar, importar, medidaPorId, resolverCarta, aptidao, saudaveis, resumo, artigo, incubacao, tabela };
})(typeof window !== 'undefined' ? window : globalThis);
