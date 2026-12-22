/* =========================================================
   TELAS EXTRAS — momentos marcados, rede social, gráficos, replay,
   cartão de resultado, evolução em rede, modo história e salvar.
   Usa as variáveis de js/interface.js (game, M, P, R, $, num...).
========================================================= */

/* =========================
   MOMENTOS MARCADOS
========================== */
const filaMomentos = [];
let momentoAtivo = false;

function momento(chave, vars) {
  if (game.semMomentos || !P.MOMENTOS[chave]) return;
  const t = P.MOMENTOS[chave], troca = x => x.replace('{praga}', game.name).replace('{pais}', (vars && vars.pais) || '');
  filaMomentos.push({ titulo: troca(t[0]), sub: troca(t[1]) });
  if (!momentoAtivo) proximoMomento();
}

function proximoMomento() {
  const m = filaMomentos.shift();
  const el = $('momento');
  if (!m) { momentoAtivo = false; game.pausaMomento = false; game.lastRealTs = null; el.classList.remove('on'); return; }
  momentoAtivo = true; game.pausaMomento = true;
  $('momentoTitulo').textContent = m.titulo;
  $('momentoSub').textContent = m.sub;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  P.Som.tocar('momento');
  setTimeout(proximoMomento, 2600);
}

/* =========================
   REDE SOCIAL
========================== */
function postarNaRede(forcarNivel) {
  const s = game.sim;
  const nivel = forcarNivel !== undefined ? forcarNivel : s.nivel;
  const lista = P.REDE[Math.min(nivel, P.REDE.length - 1)];
  const [autor, texto] = lista[Math.floor(Math.random() * lista.length)];
  const infectados = s.lista.filter(c => c.infectados > 0 && c.pop > 5e6);
  const pais = infectados.length ? infectados[Math.floor(Math.random() * infectados.length)].nome : 'aqui';
  const pronto = texto.replace('{praga}', game.name).replace('{pais}', M.artigo(pais) + ' ' + pais);
  game.rede.unshift({ date: dataCurta(dataDoJogo()), autor, texto: pronto, nivel });
  if (game.rede.length > 120) game.rede.length = 120;
  if (Math.random() < 0.35) aviso(`<b>${esc(autor)}</b> ${esc(pronto)}`, 'post');
}

function renderNoticias() {
  const aba = game.abaNoticias || 'manchetes';
  const abas = `<div class="abas"><button class="${aba === 'manchetes' ? 'on' : ''}" onclick="game.abaNoticias='manchetes';renderNoticias()">MANCHETES</button><button class="${aba === 'rede' ? 'on' : ''}" onclick="game.abaNoticias='rede';renderNoticias()">REDE</button></div>`;
  let corpo;
  if (aba === 'manchetes') corpo = game.newsLog.length ? game.newsLog.map(e => `<div><b class="cor-blue">${e.date}</b> · ${esc(e.message)}</div>`).join('') : '<p class="nota">Nenhuma manchete ainda.</p>';
  else corpo = game.rede.length ? game.rede.map(e => `<div class="post"><b>${esc(e.autor)}</b> <small>${e.date}</small><br>${esc(e.texto)}</div>`).join('') : '<p class="nota">Ninguém está falando sobre isso. Ainda.</p>';
  $('newsEntries').innerHTML = abas + `<div class="lista-noticias">${corpo}</div>`;
}

/* =========================
   GRÁFICOS
   Um eixo por gráfico: pessoas num, porcentagem de pesquisa no outro.
   Cores validadas para fundo escuro (vermelho, violeta, verde / verde, azul).
========================== */
const COR_SERIE = { infectados: '#FF1744', mortos: '#8B7CF6', protegidos: '#2FB58A', cura: '#2FB58A', vacina: '#5B93EC' };

function desenharGrafico(alvo, cfg) {
  // cfg: { xs:[dias], series:[{nome, cor, valores}], fmt, marcos:[{d,nome}], altura }
  const W = Math.max(280, alvo.clientWidth), H = cfg.altura, mE = 48, mD = 86, mT = 8, mB = 22;
  const n = cfg.xs.length, x0 = cfg.xs[0] || 0, x1 = cfg.xs[n - 1] || 1;
  let max = 0; cfg.series.forEach(se => se.valores.forEach(v => { if (v > max) max = v; }));
  if (cfg.maxFixo) max = cfg.maxFixo;
  if (max <= 0) max = 1;
  const X = d => mE + (W - mE - mD) * (x1 === x0 ? 0 : (d - x0) / (x1 - x0)), Y = v => mT + (H - mT - mB) * (1 - v / max);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('class', 'grafico'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', cfg.titulo);
  const novo = (tag, attrs, txt) => { const e = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); if (txt !== undefined) e.textContent = txt; svg.appendChild(e); return e; };
  // grade e eixos discretos
  for (let i = 0; i <= 4; i++) { const v = max * i / 4, y = Y(v); novo('line', { x1: mE, x2: W - mD, y1: y, y2: y, class: 'gr-grade' }); novo('text', { x: mE - 6, y: y + 3, class: 'gr-eixo', 'text-anchor': 'end' }, cfg.fmt(v)); }
  const passoX = Math.max(1, Math.round((x1 - x0) / 5 / 50) * 50) || 50;
  for (let d = Math.ceil(x0 / passoX) * passoX; d <= x1; d += passoX) novo('text', { x: X(d), y: H - 6, class: 'gr-eixo', 'text-anchor': 'middle' }, 'dia ' + d);
  // marcos de evolução: tracinhos na base
  (cfg.marcos || []).forEach(m => { if (m.d < x0 || m.d > x1) return; const t = novo('line', { x1: X(m.d), x2: X(m.d), y1: H - mB - 5, y2: H - mB, class: 'gr-marco' }); const ti = document.createElementNS(ns, 'title'); ti.textContent = `Dia ${Math.floor(m.d)}: ${m.nome}`; t.appendChild(ti); });
  // linhas
  const passo = Math.max(1, Math.floor(n / 400));
  const fins = [];
  cfg.series.forEach(se => {
    let d = '';
    for (let i = 0; i < n; i += passo) d += (d ? 'L' : 'M') + X(cfg.xs[i]).toFixed(1) + ' ' + Y(se.valores[i]).toFixed(1);
    d += 'L' + X(x1).toFixed(1) + ' ' + Y(se.valores[n - 1]).toFixed(1);
    novo('path', { d, fill: 'none', stroke: se.cor, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    fins.push({ se, y: Y(se.valores[n - 1]) });
  });
  // rótulos diretos na ponta, afastados entre si
  fins.sort((a, b) => a.y - b.y);
  for (let i = 1; i < fins.length; i++) if (fins[i].y - fins[i - 1].y < 13) fins[i].y = fins[i - 1].y + 13;
  fins.forEach(f => { novo('circle', { cx: X(x1), cy: Y(f.se.valores[n - 1]), r: 3.5, fill: f.se.cor, stroke: '#17191E', 'stroke-width': 2 }); novo('text', { x: W - mD + 9, y: f.y + 4, class: 'gr-rotulo' }, f.se.nome); });
  // mira e leitura
  const mira = novo('line', { y1: mT, y2: H - mB, class: 'gr-mira', visibility: 'hidden' });
  const caixa = document.createElement('div'); caixa.className = 'gr-dica';
  const area = novo('rect', { x: mE, y: mT, width: W - mE - mD, height: H - mT - mB, fill: 'transparent', tabindex: 0 });
  const mostrar = px => {
    const d = x0 + (x1 - x0) * Math.max(0, Math.min(1, (px - mE) / (W - mE - mD)));
    let i = Math.round((d - x0) / (x1 - x0 || 1) * (n - 1)); i = Math.max(0, Math.min(n - 1, i));
    const x = X(cfg.xs[i]);
    mira.setAttribute('x1', x); mira.setAttribute('x2', x); mira.setAttribute('visibility', 'visible');
    caixa.textContent = '';
    const cab = document.createElement('small'); cab.textContent = 'Dia ' + cfg.xs[i]; caixa.appendChild(cab);
    cfg.series.forEach(se => { const l = document.createElement('div'); const k = document.createElement('i'); k.style.background = se.cor; const v = document.createElement('b'); v.textContent = cfg.fmtCheio(se.valores[i]); const nm = document.createElement('span'); nm.textContent = se.nome; l.append(k, v, nm); caixa.appendChild(l); });
    caixa.style.display = 'block';
    caixa.style.left = Math.min(W - 170, Math.max(0, x + 10)) + 'px';
  };
  area.addEventListener('pointermove', e => mostrar(e.clientX - svg.getBoundingClientRect().left));
  area.addEventListener('pointerleave', () => { mira.setAttribute('visibility', 'hidden'); caixa.style.display = 'none'; });
  area.addEventListener('focus', () => mostrar(W - mD));
  alvo.textContent = '';
  const leg = document.createElement('div'); leg.className = 'gr-legenda';
  cfg.series.forEach(se => { const it = document.createElement('span'); const k = document.createElement('i'); k.style.background = se.cor; it.append(k, document.createTextNode(se.nome)); leg.appendChild(it); });
  alvo.append(leg, svg, caixa);
}

function dadosDosGraficos() {
  const h = game.sim.hist;
  return { xs: h.map(p => p[0]), inf: h.map(p => p[1]), mor: h.map(p => p[2]), pro: h.map(p => p[3]), cura: h.map(p => p[4] * 100), vac: h.map(p => p[5] * 100) };
}

function montarGraficos(idPessoas, idPesquisa, altura) {
  const d = dadosDosGraficos();
  if (d.xs.length < 2) { $(idPessoas).innerHTML = '<p class="nota">Ainda não há dias suficientes para um gráfico.</p>'; $(idPesquisa).innerHTML = ''; return; }
  desenharGrafico($(idPessoas), { titulo: 'Pessoas ao longo do tempo', xs: d.xs, altura, fmt: numCurto, fmtCheio: num, marcos: game.sim.marcos,
    series: [{ nome: 'Infectados', cor: COR_SERIE.infectados, valores: d.inf }, { nome: 'Mortos', cor: COR_SERIE.mortos, valores: d.mor }, { nome: 'Protegidos', cor: COR_SERIE.protegidos, valores: d.pro }] });
  desenharGrafico($(idPesquisa), { titulo: 'Pesquisa ao longo do tempo', xs: d.xs, altura, maxFixo: 100, fmt: v => Math.round(v) + '%', fmtCheio: v => v.toFixed(1) + '%', marcos: game.sim.marcos,
    series: [{ nome: 'Cura', cor: COR_SERIE.cura, valores: d.cura }, { nome: 'Vacina', cor: COR_SERIE.vacina, valores: d.vac }] });
}

function abrirGraficos() {
  if (!game.sim) return;
  const alt = telaEstreita() ? 200 : Math.max(180, Math.min(320, window.innerHeight - 330));
  $('graficosConteudo').innerHTML = `<h2 class="titulo cor-blue">A PARTIDA EM NÚMEROS</h2>
    <div class="sub">Passe o mouse (ou toque) para ler cada dia. Os tracinhos na base marcam suas evoluções. <button class="link" onclick="alternarTabelaGraficos()">Ver como tabela</button></div>
    <div class="graficos-grade" id="grGrade"><div><h4>PESSOAS</h4><div class="gr-caixa" id="grPessoas"></div></div><div><h4>PESQUISA</h4><div class="gr-caixa" id="grPesquisa"></div></div></div>
    <div id="grTabela" style="display:none"></div>`;
  openModal('graficosModal');
  montarGraficos('grPessoas', 'grPesquisa', alt);
}

function alternarTabelaGraficos() {
  const t = $('grTabela'), g = $('grGrade');
  if (t.style.display === 'none') {
    const d = dadosDosGraficos(), passo = Math.max(1, Math.ceil(d.xs.length / 12));
    let linhas = '';
    for (let i = 0; i < d.xs.length; i += passo) linhas += `<tr><td>Dia ${d.xs[i]}</td><td>${num(d.inf[i])}</td><td>${num(d.mor[i])}</td><td>${num(d.pro[i])}</td><td>${d.cura[i].toFixed(0)}%</td><td>${d.vac[i].toFixed(0)}%</td></tr>`;
    t.innerHTML = `<table class="tabela"><tr><th>DIA</th><th>INFECTADOS</th><th>MORTOS</th><th>PROTEGIDOS</th><th>CURA</th><th>VACINA</th></tr>${linhas}</table>`;
    t.style.display = 'block'; g.style.display = 'none';
  } else { t.style.display = 'none'; g.style.display = ''; }
}

/* =========================
   REPLAY
========================== */
function reverPartida() {
  const s = game.sim, quadros = s.replay;
  if (!quadros || quadros.length < 3) return;
  document.querySelectorAll('.overlay').forEach(o => o.style.display = 'none');
  selecionarPais(null);
  const el = $('replayBarra'); el.style.display = 'flex';
  const total = 20000, t0 = performance.now();
  game.emReplay = true;
  (function passo() {
    if (!game.emReplay) return;
    const t = Math.min(1, (performance.now() - t0) / total);
    const q = quadros[Math.min(quadros.length - 1, Math.floor(t * quadros.length))];
    const mapaQ = {};
    s.lista.forEach((c, i) => { const a = (q[1].charCodeAt(i * 2) - 32) / 90, b = (q[1].charCodeAt(i * 2 + 1) - 32) / 90; mapaQ[c.iso] = [a * a, b]; });
    game.replayQuadro = mapaQ; P.Efeitos.opcoes.replay = mapaQ;
    pintarMapa();
    $('replayDia').textContent = 'DIA ' + q[0];
    $('replayFio').style.width = (t * 100) + '%';
    if (t < 1) requestAnimationFrame(passo); else setTimeout(pararReplay, 900);
  })();
}

function pararReplay() {
  if (!game.emReplay) return;
  game.emReplay = false; game.replayQuadro = null; P.Efeitos.opcoes.replay = null;
  $('replayBarra').style.display = 'none';
  pintarMapa();
  openModal('fimModal');
}

/* =========================
   CARTÃO DE RESULTADO
========================== */
function gerarCartao() {
  const s = game.sim, r = M.resumo(s), W = 1200, H = 630;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#0E1014'; c.fillRect(0, 0, W, H);
  // mapa: projeção simples, só para a ilustração
  const X = lng => 40 + (lng + 180) / 360 * (W - 80), Y = lat => 150 + (84 - lat) / 142 * 360;
  P.GEO.features.forEach(f => {
    const p = s.paises[f.id]; if (!p) return;
    const fI = p.infectados / p.pop, fM = p.mortos / p.pop;
    let forca = 0; if (fI > 0) forca = 0.2 + 0.6 * Math.sqrt(fI); if (fM > 0) forca = Math.max(forca, 0.3 + 0.6 * fM); if (!forca && p.jaInfectado) forca = 0.08;
    c.fillStyle = misturar('#1c2330', misturar('#ff1744', '#8a8a8a', Math.min(1, fM)), Math.min(0.9, forca));
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 0.6;
    f.geometry.coordinates.forEach(pol => { c.beginPath(); pol[0].forEach((pt, i) => { const x = X(pt[0]), y = Y(pt[1]); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke(); });
  });
  const grad = c.createLinearGradient(0, 0, 0, 190); grad.addColorStop(0, '#0E1014'); grad.addColorStop(1, 'rgba(14,16,20,0)'); c.fillStyle = grad; c.fillRect(0, 0, W, 190);
  const grad2 = c.createLinearGradient(0, 470, 0, H); grad2.addColorStop(0, 'rgba(14,16,20,0)'); grad2.addColorStop(0.5, '#0E1014'); c.fillStyle = grad2; c.fillRect(0, 470, W, 160);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#FF1744'; c.font = '900 26px Outfit, sans-serif'; c.fillText('P R A G A', 48, 62);
  c.fillStyle = '#E4E6EB'; c.font = '800 62px Outfit, sans-serif'; c.fillText(game.name.slice(0, 18), 46, 128);
  const fimTxt = { extincao: 'EXTINÇÃO', cura: 'ERRADICADA', queimou: 'SEM HOSPEDEIROS', sumiu: 'DESAPARECEU', capitulo: 'CAPÍTULO CONCLUÍDO' }[r.motivo] || '';
  c.textAlign = 'right'; c.fillStyle = r.vitoria ? '#FF1744' : '#E2B45A'; c.font = '900 40px Outfit, sans-serif'; c.fillText(fimTxt, W - 48, 70);
  c.fillStyle = '#9BA1AC'; c.font = '600 22px Inter, sans-serif'; c.fillText(`${r.agente} · ${r.dificuldade}`, W - 48, 104);
  c.textAlign = 'left';
  const itens = [['PONTOS', num(r.pontos)], ['DIAS', String(Math.floor(r.dia))], ['MORTOS', ((r.mortos / r.popTotal) * 100).toFixed(1) + '%'], ['PAÍSES', `${r.paisesInfectados}/${r.totalPaises}`]];
  itens.forEach(([rot, val], i) => { const x = 48 + i * 285; c.fillStyle = '#9BA1AC'; c.font = '600 18px Inter, sans-serif'; c.fillText(rot, x, 556); c.fillStyle = '#E4E6EB'; c.font = '800 44px Outfit, sans-serif'; c.fillText(val, x, 602); });
  return cv;
}

function abrirCartao() {
  const cv = gerarCartao();
  const url = cv.toDataURL('image/png');
  const podeCompartilhar = !!(navigator.canShare && window.File);
  $('cartaoConteudo').innerHTML = `<h2 class="titulo cor-gold">CARTÃO DA PARTIDA</h2>
    <img class="cartao-img" src="${url}" alt="Cartão com o mapa final, o nome da praga e a pontuação">
    <div class="fim-botoes">
      <a class="btn-main" download="praga-${Date.now()}.png" href="${url}">Baixar imagem</a>
      ${podeCompartilhar ? '<button class="btn-main sec" onclick="compartilharCartao()">Compartilhar</button>' : ''}
      <button class="btn-main sec" onclick="openModal('fimModal')">Voltar</button>
    </div>`;
  game.cartao = cv;
  openModal('cartaoModal');
}

function compartilharCartao() {
  game.cartao.toBlob(async blob => {
    const arq = new File([blob], 'praga.png', { type: 'image/png' });
    try { if (navigator.canShare({ files: [arq] })) await navigator.share({ files: [arq], title: 'Praga', text: `${game.name}: ${num(game.sim.fim.pontos)} pontos` }); else aviso('Este navegador não compartilha imagens. Use "Baixar imagem".'); }
    catch (e) { /* a pessoa cancelou */ }
  });
}

/* =========================
   EVOLUÇÃO EM REDE
   O agente no centro muda de forma com os atributos; as características ficam em três setores.
========================== */
function posicoesDaRede() {
  if (P._rede) return P._rede;
  const T = M.tabela(), pos = {};
  const setores = { transmissao: [-146, -34], sintomas: [-22, 86], habilidades: [98, 206] };   // graus; três fatias que não se sobrepõem
  Object.entries(setores).forEach(([ramo, [a0, a1]]) => {
    const itens = P.CARACTERISTICAS.filter(c => c.ramo === ramo);
    const prof = id => { const c = T[id]; return c.requer.length ? 1 + Math.min(...c.requer.map(prof)) : 0; };
    const filhos = {}; itens.forEach(c => { if (c.requer.length) (filhos[c.requer[0]] = filhos[c.requer[0]] || []).push(c.id); });
    const folhas = []; const visitar = id => { const f = filhos[id] || []; if (!f.length) folhas.push(id); else f.forEach(visitar); };
    const raizes = itens.filter(c => !c.requer.length).map(c => c.id); raizes.forEach(visitar);
    const angFolha = {}; folhas.forEach((id, i) => { angFolha[id] = a0 + (a1 - a0) * (folhas.length === 1 ? 0.5 : i / (folhas.length - 1)); });
    const ang = id => { const f = filhos[id] || []; return f.length ? f.map(ang).reduce((x, y) => x + y, 0) / f.length : angFolha[id]; };
    // raízes alternam o raio para os nomes não se atropelarem
    itens.forEach(c => { const p = prof(c.id), a = ang(c.id) * Math.PI / 180, alterna = p === 0 ? (raizes.indexOf(c.id) % 2 ? 20 : -6) : 0, r = 142 + alterna + p * 50; pos[c.id] = { x: 450 + Math.cos(a) * r * 1.4, y: 262 + Math.sin(a) * r * 0.84, prof: p }; });
  });
  return (P._rede = pos);
}

// O corpo do agente: forma por tipo, espinhos pelo contágio, núcleo pela letalidade, halo pela visibilidade
function corpoDoAgente(s) {
  const a = s.attr, cx = 450, cy = 262;
  const espinhos = Math.min(26, 6 + Math.round(a.c / 2.5)), comp = 8 + Math.min(30, a.c * 0.9);
  const lados = { 'Príon': 6, 'Nano-Vírus': 4, 'Bio-Arma': 3 }[s.agenteNome] || 0;
  const rx = s.agenteNome === 'Bactéria' ? 50 : s.agenteNome === 'Parasita' ? 46 : 38, ry = s.agenteNome === 'Bactéria' ? 30 : s.agenteNome === 'Parasita' ? 24 : 38;
  let g = `<circle cx="${cx}" cy="${cy}" r="${62 + a.v * 1.6}" fill="url(#halo)" opacity="${Math.min(0.85, 0.12 + a.v / 30)}"/>`;
  for (let i = 0; i < espinhos; i++) {
    const t = i / espinhos * Math.PI * 2 + (s.agenteNome === 'Fungo' ? Math.sin(i * 7) * 0.2 : 0), l = comp * (s.agenteNome === 'Fungo' ? 1.5 + (i % 3) * 0.3 : 1);
    const x0 = cx + Math.cos(t) * rx * 0.92, y0 = cy + Math.sin(t) * ry * 0.92, x1 = cx + Math.cos(t) * (rx + l), y1 = cy + Math.sin(t) * (ry + l);
    g += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#ff1744" stroke-width="${s.agenteNome === 'Fungo' ? 1.5 : 2.5}" stroke-linecap="round"/><circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="${s.agenteNome === 'Fungo' ? 2 : 3.2}" fill="#ff4d6d"/>`;
  }
  if (lados) { let pts = ''; for (let i = 0; i < lados; i++) { const t = i / lados * Math.PI * 2 - Math.PI / 2; pts += `${(cx + Math.cos(t) * 42).toFixed(1)},${(cy + Math.sin(t) * 42).toFixed(1)} `; } g += `<polygon points="${pts}" fill="url(#corpo)" stroke="#ff1744" stroke-width="2" stroke-linejoin="round"/>`; }
  else if (s.agenteNome === 'Parasita') g += `<path d="M ${cx - 50} ${cy + 6} q 22 -38 50 -6 t 50 -6" fill="none" stroke="url(#corpo)" stroke-width="26" stroke-linecap="round"/>`;
  else g += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#corpo)" stroke="#ff1744" stroke-width="2"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${Math.min(26, 5 + a.l * 0.45)}" fill="#12060a" stroke="#7a0a1f" stroke-width="1.5" opacity="${a.l > 0 ? 0.95 : 0.35}"/>`;
  return g;
}

function renderRede(s) {
  const T = M.tabela(), pos = posicoesDaRede();
  let linhas = '', nos = '';
  P.CARACTERISTICAS.forEach(c => {
    const p = pos[c.id];
    if (!c.requer.length) linhas += `<line x1="450" y1="262" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" class="rd-raiz"/>`;
    c.requer.forEach((r, i) => { const q = pos[r]; if (q) linhas += `<line x1="${q.x.toFixed(1)}" y1="${q.y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" class="rd-linha ${s.possui[r] && s.possui[c.id] ? 'viva' : ''} ${i ? 'alt' : ''}"/>`; });
  });
  P.CARACTERISTICAS.forEach(c => {
    const p = pos[c.id], sit = M.situacao(s, c.id), pode = sit === 'disponivel' && M.podeEvoluir(s, c.id).ok;
    const oferta = s.oferta && s.oferta.id === c.id, sel = game.evoSel === c.id;
    const nome = c.nome.length > 19 ? c.nome.slice(0, 18) + '…' : c.nome;
    nos += `<g class="rd-no ${sit} ${pode ? 'pode' : ''} ${oferta ? 'oferta' : ''} ${sel ? 'sel' : ''}" onclick="selecionarCarac('${c.id}')" tabindex="0" role="button" aria-label="${c.nome}">
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="20" class="rd-toque"/>
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${c.custo > 20 ? 12 : 10}" class="rd-bola"/>
      <text x="${p.x.toFixed(1)}" y="${(p.y + 25).toFixed(1)}" class="rd-nome">${nome}</text></g>`;
  });
  const rot = (x, y, t) => `<text x="${x}" y="${y}" class="rd-setor">${t}</text>`;
  return `<svg class="rede" viewBox="0 0 900 524" preserveAspectRatio="xMidYMid meet">
    <defs><radialGradient id="corpo"><stop offset="0" stop-color="#ff4d6d"/><stop offset="1" stop-color="#8f0d27"/></radialGradient>
    <radialGradient id="halo"><stop offset="0.5" stop-color="#E2B45A" stop-opacity="0.55"/><stop offset="1" stop-color="#E2B45A" stop-opacity="0"/></radialGradient></defs>
    ${rot(450, 22, 'TRANSMISSÃO')}${rot(820, 500, 'SINTOMAS')}${rot(80, 500, 'HABILIDADES')}
    ${linhas}${corpoDoAgente(s)}${nos}</svg>`;
}

function selecionarCarac(id) { game.evoSel = id; P.Som.tocar('clique'); renderEvolucao(); }

// Painel da característica selecionada na rede
function detalheCarac(s) {
  const T = M.tabela(), c = T[game.evoSel];
  if (!c) return `<div class="detalhe vazio">Toque em um ponto da rede para ver a característica.<br><small>Verde: ativa · azul: incubando · tracejado: dormente · vermelho: você pode pagar · dourado: oferta.</small></div>`;
  const sit = M.situacao(s, c.id);
  let estado = '', botoes = '';
  if (sit === 'disponivel') { const p = M.podeEvoluir(s, c.id); estado = p.ok ? '' : p.motivo; botoes = `<button class="btn-acao" ${p.ok ? '' : 'disabled'} onclick="evo('evoluir','${c.id}')">Evoluir · ${M.custo(s, c.id)} DNA</button>`; }
  else if (sit === 'bloqueada') estado = 'Requer: ' + c.requer.map(r => T[r].nome).join(' ou ');
  else if (sit === 'dormente') { const p = M.podeReativar(s, c.id), resto = M.diasAteSumir(s, c.id); estado = resto > 0 ? `Adormecendo: efeito some em ${Math.ceil(resto)} dias` : (p.ok ? 'Dormente' : 'Dormente · ' + p.motivo); botoes = `<button class="btn-acao" ${p.ok ? '' : 'disabled'} onclick="evo('reativar','${c.id}')">Reativar · ${M.custoReativar(s, c.id)} DNA</button>`; }
  else { const falta = M.incubacao(s) - (s.dia - s.possui[c.id].desde); estado = sit === 'incubando' ? `Incubando: ${Math.ceil(falta)} dias` : 'Ativa'; if (M.podeDormir(s, c.id).ok) botoes = `<button class="btn-acao sec" onclick="evo('dormir','${c.id}')">Pôr para dormir</button>`; }
  return `<div class="detalhe"><div class="cab"><b>${c.nome}</b><span>${c.tam ? 'ESPAÇO ' + c.tam : 'SEM ESPAÇO'}</span></div>
    <p>${c.desc}</p><div class="chips">${chipsDe(c.efeitos)}</div>
    <div class="rodape"><span class="estado">${estado}</span>${botoes}</div></div>`;
}

function combinacoesHtml(s) {
  const T = M.tabela();
  const itens = P.COMBINACOES.map(cb => {
    const tem = !!s.combos[cb.id], ativa = cb.de.every(id => s.possui[id] && !s.possui[id].dormente);
    return tem ? `<span class="combo ${ativa ? 'on' : ''}" title="${cb.de.map(id => T[id].nome).join(' + ')}: ${cb.desc}">${cb.nome}</span>` : '';
  }).join('');
  const faltam = P.COMBINACOES.length - Object.keys(s.combos).length;
  return `<div class="combos"><span class="rotulo-mini">COMBINAÇÕES ${Object.keys(s.combos).length}/${P.COMBINACOES.length}</span>${itens}${faltam ? `<span class="combo oculto" title="Certas duplas de características ativas ao mesmo tempo formam uma combinação">${faltam} por descobrir</span>` : ''}</div>`;
}

/* =========================
   MODO HISTÓRIA
========================== */
function abrirHistoria() {
  const feitos = P.Progresso.carregar().historia || 0;
  const itens = P.HISTORIA.map((cap, i) => {
    const estado = i < feitos ? 'feito' : i === feitos ? 'aberto' : 'fechado';
    return `<div class="capitulo ${estado}"><div><b>${estado === 'fechado' ? '🔒 ' : estado === 'feito' ? '✅ ' : ''}${cap.titulo}</b><small>${estado === 'fechado' ? 'Conclua o capítulo anterior.' : cap.objetivo.desc + ' · ' + cap.agente + ', ' + cap.dificuldade}</small></div>
      ${estado !== 'fechado' ? `<button class="btn-acao ${estado === 'feito' ? 'sec' : ''}" onclick="prepararCapitulo(${i})">${estado === 'feito' ? 'Rejogar' : 'Jogar'}</button>` : ''}</div>`;
  }).join('');
  $('historiaConteudo').innerHTML = `<h2 class="titulo cor-red">HISTÓRIA</h2><div class="sub">Cinco capítulos sobre um cientista que cansou de ter razão sozinho.</div>${itens}`;
  openModal('historiaModal');
}

function prepararCapitulo(i) {
  const cap = P.HISTORIA[i];
  $('historiaConteudo').innerHTML = `<h2 class="titulo cor-red">${cap.titulo}</h2>
    <div class="texto narrativa">${cap.intro.map(p => `<p>${p}</p>`).join('')}</div>
    <div class="objetivo-caixa"><span class="rotulo-mini">OBJETIVO</span><b>${cap.objetivo.desc}</b><small>${cap.agente} · nível ${cap.dificuldade}</small></div>
    <div class="fim-botoes"><button class="btn-main" onclick="iniciarCapitulo(${i})">Começar</button><button class="btn-main sec" onclick="abrirHistoria()">Voltar</button></div>`;
}

function iniciarCapitulo(i) {
  const cap = P.HISTORIA[i];
  game.capitulo = i; game.semanal = null;
  game.type = cap.agente; game.diff = cap.dificuldade; game.perfil = 'independente';
  closeModal();
  $('startMenu').classList.remove('active');
  $('selectionFlow').classList.add('active');
  document.querySelectorAll('.setup-card').forEach(c => c.classList.remove('active'));
  $('setupName').classList.add('active');
}

// chamado a cada dia de jogo
function conferirObjetivo() {
  const s = game.sim;
  if (game.capitulo === null || game.capitulo === undefined || s.fim) return;
  const cap = P.HISTORIA[game.capitulo];
  const chip = $('chipObjetivo');
  chip.style.display = 'flex';
  chip.innerHTML = `<b>OBJETIVO</b> ${cap.objetivo.desc} <span>${cap.objetivo.progresso(s)}</span>`;
  if (cap.objetivo.falhou && cap.objetivo.falhou(s) && !game.objetivoFalhou) { game.objetivoFalhou = true; chip.classList.add('falhou'); aviso('Objetivo do capítulo perdido. Você pode continuar a partida ou voltar ao menu.', 'ouro'); }
  if (!cap.vencer && cap.objetivo.teste(s)) { game.objetivoCumprido = true; momento('objetivo', { pais: cap.objetivo.desc }); M.encerrar(s, 'capitulo', true); }
}

/* =========================
   SALVAR E CONTINUAR
========================== */
const CHAVE_PARTIDA = 'praga.partida.v1';

function salvarPartida() {
  const s = game.sim;
  if (!s || !s.iniciada || s.fim) return;
  try {
    localStorage.setItem(CHAVE_PARTIDA, JSON.stringify({ motor: M.exportar(s),
      ui: { name: game.name, type: game.type, diff: game.diff, perfil: game.perfil, semanal: game.semanal, capitulo: game.capitulo === undefined ? null : game.capitulo,
        dataInicio: game.dataInicio.getTime(), newsLog: game.newsLog.slice(0, 80), rede: game.rede.slice(0, 60), objetivoFalhou: !!game.objetivoFalhou } }));
  } catch (e) { /* sem espaço ou sem armazenamento: segue sem salvar */ }
}

function apagarPartidaSalva() { try { localStorage.removeItem(CHAVE_PARTIDA); } catch (e) { /* nada */ } }

function lerPartidaSalva() {
  try { const d = JSON.parse(localStorage.getItem(CHAVE_PARTIDA)); return d && d.motor && d.ui ? d : null; } catch (e) { return null; }
}

function continuarPartida() {
  const d = lerPartidaSalva();
  if (!d) return;
  try { game.sim = M.importar(d.motor); } catch (e) { apagarPartidaSalva(); aviso('A partida salva não pôde ser lida e foi descartada.'); $('btnContinuar').style.display = 'none'; return; }
  Object.assign(game, { name: d.ui.name, type: d.ui.type, diff: d.ui.diff, perfil: d.ui.perfil, semanal: d.ui.semanal, capitulo: d.ui.capitulo, newsLog: d.ui.newsLog || [], rede: d.ui.rede || [], objetivoFalhou: d.ui.objetivoFalhou });
  game.dataInicio = new Date(d.ui.dataInicio);
  game.started = true;
  clearTimeout(newsTimeout);
  $('startMenu').classList.remove('active');
  $('bgOverlay').style.opacity = '0';
  $('mainGame').style.display = 'block';
  $('unifiedTopBar').classList.replace('glass-bar', 'highlight-bar');
  document.body.classList.add('jogando');
  setTimeout(() => {
    if (!map) initMap();
    map.invalidateSize();
    const s = game.sim;
    P.Efeitos.reconstruir(s);
    s.lista.forEach(c => { if (c.temAeroporto && !c.aeroportoAberto) apagarHub(c.iso, 'aeroporto'); if (c.temPorto && !c.portoAberto) apagarHub(c.iso, 'porto'); if (c.jaInfectado) marcarEntrada(c.iso); });
    atualizarLabs();
    pintarMapa(); updateHUD(); mostrarCarta(); atualizarChips();
    P.Som.nivel(s.nivel);
    registerNews(`PARTIDA RETOMADA NO DIA ${Math.floor(s.dia)}.`, 3);
    definirVelocidade(0);
    aviso('Partida retomada em pausa. Use ▶ para continuar.');
    startTickLoop();
  }, 100);
}

// salva ao sair da aba
document.addEventListener('visibilitychange', () => { if (document.hidden) salvarPartida(); });

/* =========================
   MAPA: laboratórios, entradas e chips
========================== */
const marcasLab = {};
const marcasEntrada = {};

function atualizarLabs() {
  const s = game.sim;
  if (!map || !s) return;
  P.LABS.paises.forEach(iso => {
    const c = s.paises[iso]; if (!c) return;
    if (!marcasLab[iso]) {
      const d = P.MUNDO[iso], h = d.hubs.find(x => x.tipo === 'aeroporto') || d.hubs[0] || d;
      marcasLab[iso] = L.marker([h.lat - 1.1, h.lng - 1.1], { icon: L.divIcon({ className: 'lab-icone', html: '<span>⚗</span>', iconSize: [22, 22] }), interactive: true, keyboard: false }).addTo(hubLayer);
      marcasLab[iso].on('click', e => { L.DomEvent.stopPropagation(e); selecionarPais(iso); });
    }
    const el = marcasLab[iso].getElement();
    if (el) { el.classList.toggle('lider', s.lider === iso); el.classList.toggle('caido', c.colapso >= 2); el.title = c.colapso >= 2 ? `Laboratório ${M.artigo(c.nome)} ${c.nome}: fora de operação` : s.lider === iso ? `${c.nome} coordena a pesquisa da cura` : `Laboratório de pesquisa: ${c.nome}`; }
  });
}

function marcarEntrada(iso) {
  const s = game.sim, c = s.paises[iso], p = P.Efeitos.entradaDe(iso);
  if (!p || marcasEntrada[iso] || !map) return;
  const de = c.entradaDe && s.paises[c.entradaDe] ? ` vindo ${M.artigo(s.paises[c.entradaDe].nome).replace(/^n/, 'd')} ${s.paises[c.entradaDe].nome}` : '';
  marcasEntrada[iso] = L.marker(p, { icon: L.divIcon({ className: 'entrada-icone', html: '<span></span>', iconSize: [14, 14] }), interactive: false, keyboard: false })
    .bindTooltip(`Dia ${Math.floor(c.diaInfeccao)}: entrou ${VIA[c.via] || ''}${de}`, { permanent: true, direction: 'right', className: 'rotulo-entrada', offset: [8, 0] }).addTo(hubLayer);
}

function atualizarChips() {
  const s = game.sim, ev = $('chipEvento');
  if (!s) return;
  if (s.evento) { ev.style.display = 'flex'; ev.innerHTML = `<b>EVENTO</b> ${s.evento.nome} <span>${Math.max(0, s.evento.ate - s.diaInt)} dias</span>`; }
  else ev.style.display = 'none';
}
