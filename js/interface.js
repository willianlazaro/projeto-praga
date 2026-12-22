/* =========================================================
   INTERFACE — menus, mapa, HUD, evolução, relatórios e fim de jogo.
   A simulação fica em js/motor.js; os números, em dados/.
========================================================= */
const P = window.PRAGA, M = P.Motor, R = P.REGRAS;
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const num = n => Math.round(n).toLocaleString('pt-BR');
// Em telas estreitas o HUD usa números curtos: 7,19 bi · 372 mi · 12,3 mil
const telaEstreita = () => window.innerWidth <= 760 || window.innerHeight <= 520;
function numCurto(n) {
  n = Math.round(n);
  const f = (v, suf) => v.toLocaleString('pt-BR', { maximumFractionDigits: v >= 100 ? 0 : v >= 10 ? 1 : 2 }) + ' ' + suf;
  if (n >= 1e9) return f(n / 1e9, 'bi');
  if (n >= 1e6) return f(n / 1e6, 'mi');
  if (n >= 1e4) return f(n / 1e3, 'mil');
  return n.toLocaleString('pt-BR');
}
const numHud = n => (window.innerWidth <= 1100 || window.innerHeight <= 520) ? numCurto(n) : num(n);
const pct = (f, casas) => (f * 100).toFixed(casas === undefined ? 0 : casas) + '%';

/* =========================
   ESTADO DA INTERFACE
========================== */
let game = {
  started: false, name: '', type: '', diff: '', perfil: 'independente', semanal: null,
  newsLog: [], sim: null,            // sim = estado do motor
  selectedCountry: null,             // código ISO do país selecionado
  vel: 1, pausaModal: false, tickHandle: null, lastRealTs: null, quadro: 0,
  dataInicio: new Date(), abaEvo: 'transmissao',
  rede: [], capitulo: null, evoModo: null, evoSel: null, pausaMomento: false, proxPost: 8, ultimoSalvo: 0, cliqueInicial: null
};
const DIAS_POR_SEGUNDO = 1;           // em velocidade normal; "rápido" multiplica por 3
const PASSO_MAX = 0.25;               // dias por passo do motor

/* =========================
   ÁUDIO (preservado)
========================== */
const audioSystem = {
  tracks: [$('bgMusic1'), $('bgMusic2')],
  currentTrackIndex: 0,
  isMuted: true,
  init() {
    this.tracks.forEach(t => t.volume = 0);
    this.tracks[0].addEventListener('ended', () => this.crossfadeTo(1));
    this.tracks[1].addEventListener('ended', () => this.crossfadeTo(0));
  },
  crossfadeTo(nextIndex) {
    this.tracks[this.currentTrackIndex].pause();
    this.tracks[this.currentTrackIndex].currentTime = 0;
    this.currentTrackIndex = nextIndex;
    if (!this.isMuted) this.fadeIn(this.currentTrackIndex, 300);
  },
  fadeIn(index, duration = 300) {
    const track = this.tracks[index];
    const tocando = track.play();
    if (tocando && tocando.catch) tocando.catch(() => {});
    let vol = 0;
    const fInt = setInterval(() => {
      vol = Math.min(1, vol + 0.1);
      track.volume = vol;
      if (vol >= 1) clearInterval(fInt);
    }, duration / 10);
  },
  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) this.tracks.forEach(t => { t.volume = 0; t.pause(); });
    else this.fadeIn(this.currentTrackIndex, 300);
    return this.isMuted;
  }
};
audioSystem.init();

function toggleSoundManual() {
  const muted = audioSystem.toggleMute();
  P.Som.definirMudo(muted);
  $('soundBtnIcon').innerHTML = muted ?
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51c.66-1.24 1.03-2.65 1.03-4.15 0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>' :
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
}

/* =========================
   WELCOME MODAL (preservado)
========================== */
let welcomePageIndex = 0;
function navWelcome(dir) {
  const pages = document.querySelectorAll('.w-page');
  pages[welcomePageIndex].style.display = 'none';
  welcomePageIndex += dir;
  pages[welcomePageIndex].style.display = 'block';
  $('btnWPrev').disabled = (welcomePageIndex === 0);
  $('btnWNext').disabled = (welcomePageIndex === pages.length - 1);
  $('wPageIndicator').innerText = `${welcomePageIndex + 1}/${pages.length}`;
  if (welcomePageIndex === pages.length - 1) {
    $('btnWClose').disabled = false;
    $('btnWOk').disabled = false;
  }
}

/* =========================
   NOTÍCIAS
========================== */
const preGameNewsSource = [
  "\"Cansamos de salvar um futuro que insiste em se destruir.\"",
  "\"Quando o fato vira opinião, a ciência vira ruína.\"",
  "\"O descrédito é o ácido que corrói as fundações do amanhã.\"",
  "\"A ciência não vai cair. Ela vai simplesmente se calar.\"",
  "\"Onde a crença vence a prova, o cientista se torna um fantasma.\"",
  "\"Não há como curar um mundo que ama a própria ferida.\"",
  "\"O laboratório está vazio porque a verdade se tornou indesejada.\"",
  "\"A razão se retirou da sala. O colapso agora é livre.\"",
  "\"Não somos mais guias, somos apenas testemunhas da queda.\""
];
let newsQueue = [];
let newsTimeout;
const ticker = { fila: [], inicio: 0, pri: 0 };

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function scheduleNextNews() {
  if (game.started) return;
  if (newsQueue.length === 0) { newsQueue = [...preGameNewsSource]; shuffleArray(newsQueue); }
  registerNews(newsQueue.pop());
  newsTimeout = setTimeout(scheduleNextNews, 20000 + Math.floor(Math.random() * 10001) + 10000);
}

function dataDoJogo() {
  const d = new Date(game.dataInicio.getTime());
  if (game.sim) d.setDate(d.getDate() + Math.floor(game.sim.dia));
  return d;
}
function dataCurta(d) { return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }); }

// pri: 1 rotina · 2 importante · 3 urgente. Notícias urgentes furam a fila do letreiro.
function registerNews(text, pri) {
  pri = pri || 1;
  if (game.started) game.newsLog.unshift({ date: dataCurta(dataDoJogo()), message: text });
  const agora = performance.now();
  if (agora - ticker.inicio > 7000 || pri > ticker.pri) mostrarNoLetreiro(text, pri);
  else {
    ticker.fila.push({ text, pri });
    ticker.fila.sort((a, b) => b.pri - a.pri);
    ticker.fila.length = Math.min(ticker.fila.length, 4);
  }
}

function mostrarNoLetreiro(text, pri) {
  const el = $('ticker');
  ticker.inicio = performance.now(); ticker.pri = pri;
  el.innerText = text.toUpperCase();
  el.style.transition = 'none';
  el.style.right = '-110%';
  setTimeout(() => { el.style.transition = 'right 20s linear'; el.style.right = '125%'; }, 100);
}

setInterval(() => {
  if (ticker.fila.length && performance.now() - ticker.inicio > 7000) {
    const n = ticker.fila.shift();
    mostrarNoLetreiro(n.text, n.pri);
  }
}, 1000);

window.onload = () => {
  if (lerPartidaSalva()) $('btnContinuar').style.display = '';
  if (location.hash === '#historia') { history.replaceState(null, '', location.pathname); abrirHistoria(); }
  registerNews("O descrédito à ciência tem levado muitos cientistas a se manifestarem contra essa tendência. Será que a ciência se revoltará em breve?");
  setTimeout(scheduleNextNews, 22000);
};

function openNewsLog() {
  renderNoticias();
  openModal('newsLogModal');
}

/* =========================
   MENUS E PREPARAÇÃO
========================== */
function iniciarLivre() { game.semanal = null; game.capitulo = null; goToOptimization(); }

function iniciarSemanal() {
  game.semanal = P.cenarioDaSemana(new Date()); game.capitulo = null;
  game.diff = 'Normal'; game.perfil = 'independente';
  goToOptimization();
}

function goToOptimization() {
  $('startMenu').classList.remove('active');
  // o aviso de tela pequena só faz sentido em tela pequena
  if (telaEstreita()) $('optiScreen').classList.add('active');
  else initSetup();
}

function initSetup() {
  $('optiScreen').classList.remove('active');
  $('selectionFlow').classList.add('active');
  montarAgentes();
  montarPerfis();
  const faixa = $('cenarioFaixa');
  if (game.semanal) {
    const rec = P.Progresso.carregar().semanas[game.semanal.chave];
    faixa.style.display = 'block';
    faixa.innerHTML = `<b class="rotulo">CENÁRIO DA SEMANA · ${game.semanal.chave}</b><br>` +
      game.semanal.mods.map(m => `• <b>${m.nome}:</b> ${m.desc}`).join('<br>') +
      `<br><small style="color:var(--soft)">Nível Normal, sem perfil, mesmos sorteios para todos.${rec ? ' Seu recorde nesta semana: ' + num(rec) + ' pontos.' : ''}</small>`;
  } else faixa.style.display = 'none';
}

const ICONES_AGENTE = { 'Bactéria': '🦠', 'Vírus': '🧬', 'Fungo': '🍄', 'Parasita': '🐛', 'Príon': '💎', 'Nano-Vírus': '🤖', 'Bio-Arma': '☢️' };
const LEMAS_AGENTE = { 'Bactéria': 'Potencial versátil e ilimitado', 'Vírus': 'Agente de mutação rápida', 'Fungo': 'Esporos persistentes', 'Parasita': 'Hospedeiro oculto',
  'Príon': 'Complexo e sutil', 'Nano-Vírus': 'Máquina fora de controle', 'Bio-Arma': 'Criado para matar' };

function montarAgentes() {
  $('gradeAgentes').innerHTML = Object.entries(R.agentes).map(([nome, ag]) => {
    const livre = P.Progresso.agenteLiberado(nome);
    if (!livre) {
      const c = P.CONQUISTAS.find(x => x.id === P.AGENTES_BLOQUEADOS[nome]);
      return `<div class="opt-box travado"><b>🔒 ${nome.toUpperCase()}</b><small>${LEMAS_AGENTE[nome]}</small><small class="regra">Libere com a conquista “${c.nome}”: ${c.desc}</small></div>`;
    }
    return `<div class="opt-box" onclick="setVar('type', '${nome}', this)"><b>${ICONES_AGENTE[nome]} ${nome.toUpperCase()}</b><small>${LEMAS_AGENTE[nome]}</small><small class="regra">${ag.regra}</small></div>`;
  }).join('');
  game.type = '';
}

function montarPerfis() {
  $('gradePerfis').innerHTML = P.PERFIS.map(p => {
    if (!P.Progresso.perfilLiberado(p)) {
      const c = P.CONQUISTAS.find(x => x.id === p.desbloqueio);
      return `<div class="opt-box travado"><b>🔒 ${p.nome.toUpperCase()}</b><small class="regra">Libere com a conquista “${c.nome}”: ${c.desc}</small></div>`;
    }
    return `<div class="opt-box ${p.id === 'independente' ? 'selected' : ''}" onclick="setVar('perfil', '${p.id}', this)"><b>${p.icone} ${p.nome.toUpperCase()}</b><small class="pro">${p.pro}</small><small class="contra">${p.contra}</small></div>`;
  }).join('');
  game.perfil = 'independente';
}

function setVar(key, val, el) {
  game[key] = val;
  el.parentElement.querySelectorAll('.opt-box').forEach(i => i.classList.remove('selected'));
  el.classList.add('selected');
}

function runNextStep(btn, id, currentKey, errorDivId, message) {
  const errorDiv = $(errorDivId);
  if (!game[currentKey]) {
    errorDiv.innerText = message;
    errorDiv.style.opacity = '1';
    setTimeout(() => errorDiv.style.opacity = '0', 3000);
    return;
  }
  btn.closest('.setup-card').classList.remove('active');
  $(id).classList.add('active');
}

function confirmarAgente(btn) {
  // no Cenário da Semana, nível e perfil são fixos
  runNextStep(btn, game.semanal ? 'setupName' : 'setupDiff', 'type', 'errorType', 'Você precisa selecionar um agente para avançar');
}

function startGame() {
  game.name = $('nameIn').value.trim();
  const errorDiv = $('errorName');
  if (!game.name) {
    errorDiv.innerText = "Você precisa nomear sua criação para avançar";
    errorDiv.style.opacity = '1';
    setTimeout(() => errorDiv.style.opacity = '0', 3000);
    return;
  }

  game.sim = M.criar({
    agente: game.type, dificuldade: game.diff, nome: game.name,
    perfil: P.PERFIS.find(p => p.id === game.perfil) || null,
    cenario: game.semanal, semente: game.semanal ? game.semanal.semente : undefined
  });
  game.dataInicio = new Date();
  game.started = true;
  game.rede = []; game.objetivoFalhou = false; game.objetivoCumprido = false;
  apagarPartidaSalva();
  clearTimeout(newsTimeout);

  $('bgOverlay').style.opacity = '0';
  $('selectionFlow').classList.remove('active');
  $('mainGame').style.display = 'block';
  $('unifiedTopBar').classList.replace('glass-bar', 'highlight-bar');

  const vMap = { 'Bactéria': 'BACTERIANO', 'Vírus': 'VIRAL', 'Fungo': 'FÚNGICO', 'Parasita': 'PARASITÁRIO', 'Príon': 'PRIÔNICO', 'Nano-Vírus': 'NANOTECNOLÓGICO', 'Bio-Arma': 'BIOLÓGICO' };
  registerNews(`SISTEMA DE ANIQUILAÇÃO BIO-TÁTICA ONLINE. VETOR ${vMap[game.type]} PRONTO. AGUARDANDO DISPERSÃO.`, 3);
  updateHUD();

  setTimeout(() => {
    if (!map) initMap();
    map.invalidateSize();
    openModal('welcomeGameModal');
  }, 100);
}

/* =========================
   MAPA
========================== */
let map;
let comFundo = false;
let blipMarker;
const hubLayer = L.layerGroup();
const camadaPais = {};   // iso -> camada do polígono
const marcasHub = {};    // "ISO:tipo" -> [marcadores]

function initMap() {
  // em tela estreita o mundo precisa de menos zoom para caber
  const zoomBase = window.innerWidth <= 480 ? 1 : window.innerWidth <= 900 ? 1.5 : 2.5;
  map = L.map('map', { center: [20, 0], zoom: zoomBase, minZoom: Math.min(zoomBase, 2.5), zoomSnap: 0.5, zoomControl: false, attributionControl: false, worldCopyJump: true });
  window.addEventListener('resize', () => { map.invalidateSize(); updateHUD(); ajustarDensidade(); });
  // Mapa de fundo escuro. Ordem: CARTO (se houver chave) -> Esri Dark Gray (sem chave) -> só os polígonos do jogo.
  const cfg = P.CONFIG || {};
  comFundo = cfg.fundo !== 'nenhum';
  if (comFundo) {
    const camadas = [];
    if (cfg.chaveCarto) {
      camadas.push(L.tileLayer('https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(cfg.chaveCarto)));
      $('creditoMapa').innerHTML = '© OpenStreetMap · © CARTO';
    } else {
      const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
      camadas.push(L.tileLayer(esri + 'World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 16 }));
      camadas.push(L.tileLayer(esri + 'World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 16, pane: 'rotulos' }));
      $('creditoMapa').innerHTML = 'Mapa: Esri, HERE, Garmin, © OpenStreetMap';
    }
    // nomes de países e cidades ficam por cima da pintura dos países, sem capturar cliques
    map.createPane('rotulos');
    map.getPane('rotulos').style.zIndex = 450;
    map.getPane('rotulos').style.pointerEvents = 'none';

    // se o fornecedor falhar, o jogo cai para o próprio desenho em vez de ficar com buracos
    let ok = 0, falhas = 0;
    camadas[0].on('tileload', () => { ok++; });
    camadas[0].on('tileerror', () => {
      if (++falhas >= 6 && ok === 0 && comFundo) {
        comFundo = false;
        camadas.forEach(c => map.removeLayer(c));
        $('creditoMapa').innerHTML = '';
        pintarMapa();
      }
    });
    camadas.forEach(c => c.addTo(map));
  }

  L.geoJSON(P.GEO, {
    style: f => estiloPais(f.id),
    onEachFeature: (f, camada) => {
      camadaPais[f.id] = camada;
      camada.on('click', e => { L.DomEvent.stopPropagation(e); selecionarPais(f.id, e.latlng); });
      if (window.matchMedia('(hover: hover)').matches) camada.bindTooltip(P.MUNDO[f.id].nome, { sticky: true, direction: 'top', className: 'rotulo-pais', opacity: 1 });
    }
  }).addTo(map);

  hubLayer.addTo(map);
  renderHubs();
  const aoZoom = () => {
    if (map.getZoom() < 3) map.removeLayer(hubLayer); else { hubLayer.addTo(map); reaplicarHubs(); atualizarLabs(); }
    map.getContainer().classList.toggle('zoom-perto', map.getZoom() >= 4.5);   // de perto aparecem cidades e pontos de entrada
  };
  map.on('zoomend', aoZoom);
  P.Efeitos.iniciar(map, () => game.sim);
  if (map.getZoom() < 3) map.removeLayer(hubLayer);
  map.on('click', () => selecionarPais(null));
}

function misturar(c1, c2, t) {
  const h = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const a = h(c1), b = h(c2);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

const COR_TERRA = '#1c2330';

function estiloPais(iso) {
  const c = game.sim && game.sim.paises[iso];
  const sel = game.selectedCountry === iso;
  const borda = comFundo ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.28)';
  if (!c) return { color: borda, weight: 0.6, fillColor: COR_TERRA, fillOpacity: comFundo ? 0 : 1 };
  let fI = c.infectados / c.pop, fM = c.mortos / c.pop, ja = c.jaInfectado;
  if (game.replayQuadro) { const q = game.replayQuadro[iso] || [0, 0]; fI = q[0]; fM = q[1]; ja = fI > 0 || fM > 0; }
  // intensidade 0..1 do vermelho (infecção) e do cinza (mortes)
  let forca = 0;
  if (fI > 0) forca = 0.12 + 0.5 * Math.sqrt(fI);
  else if (ja) forca = 0.06;
  if (fM > 0) forca = Math.max(forca, 0.3 + 0.6 * fM);
  forca = Math.min(0.9, forca);
  const tinta = misturar('#ff1744', '#8a8a8a', Math.min(1, fM));
  const base = {
    color: sel ? '#FFFFFF' : (c.fronteiraAberta ? borda : '#ffd700'),
    weight: sel ? 2 : (c.fronteiraAberta ? 0.6 : 1.1),
    dashArray: (!sel && !c.fronteiraAberta) ? '4 3' : null
  };
  // com mapa de fundo: película translúcida; sem fundo: a própria cor do país
  if (comFundo) return Object.assign(base, { fillColor: tinta, fillOpacity: forca * 0.85 });
  return Object.assign(base, { fillColor: misturar(COR_TERRA, tinta, forca), fillOpacity: 1 });
}

function pintarPais(iso) { if (camadaPais[iso]) camadaPais[iso].setStyle(estiloPais(iso)); }
function pintarMapa() { Object.keys(camadaPais).forEach(pintarPais); }

function renderHubs() {
  Object.entries(P.MUNDO).forEach(([iso, d]) => {
    d.hubs.forEach(hub => {
      const aero = hub.tipo === 'aeroporto';
      // se porto e aeroporto caem no mesmo ponto, desloca o avião para não sobrepor
      const colado = aero && d.hubs.some(o => o.tipo === 'porto' && Math.abs(o.lat - hub.lat) < 0.4 && Math.abs(o.lng - hub.lng) < 0.4);
      const icon = L.divIcon({ className: 'hub-icon', html: `<img src="${aero ? 'plane.svg' : 'anchor.svg'}" class="hub-icon-img" width="22" height="22" alt="">`, iconSize: [24, 24] });
      const marker = L.marker([hub.lat + (colado ? 0.7 : 0), hub.lng + (colado ? 0.7 : 0)], { icon, title: `${aero ? 'Aeroporto' : 'Porto'}: ${hub.cidade}` }).addTo(hubLayer);
      if (!colado) marker.bindTooltip(hub.cidade, { permanent: true, direction: 'bottom', className: 'rotulo-cidade', offset: [0, 8] });
      marker.on('click', e => { L.DomEvent.stopPropagation(e); selecionarPais(iso, { lat: hub.lat, lng: hub.lng }); });
      (marcasHub[iso + ':' + hub.tipo] = marcasHub[iso + ':' + hub.tipo] || []).push(marker);
    });
  });
}

function apagarHub(iso, tipo) {
  (marcasHub[iso + ':' + tipo] || []).forEach(m => { const el = m.getElement(); if (el) el.classList.add('fechado'); m._fechado = true; });
}
// marcadores recriados pelo Leaflet ao voltar o zoom perdem a classe: reaplica
function reaplicarHubs() {
  Object.values(marcasHub).forEach(l => l.forEach(m => { if (m._fechado) { const el = m.getElement(); if (el) el.classList.add('fechado'); } }));
}

/* =========================
   SELEÇÃO DE PAÍS / DISPERSÃO
========================== */
function selecionarPais(iso, latlng) {
  const anterior = game.selectedCountry;
  game.selectedCountry = iso;
  if (anterior) pintarPais(anterior);
  const btn = $('btnWorld');

  if (!iso) {
    btn.innerText = 'MUNDO';
    if (blipMarker) { map.removeLayer(blipMarker); blipMarker = null; }
    map.closePopup();
    return;
  }

  const c = game.sim.paises[iso];
  btn.innerText = c.nome.toUpperCase();
  pintarPais(iso);

  if (!game.sim.iniciada) {
    const ponto = latlng || { lat: P.MUNDO[iso].lat, lng: P.MUNDO[iso].lng };
    game.cliqueInicial = ponto;
    if (blipMarker) map.removeLayer(blipMarker);
    blipMarker = L.marker(ponto, { icon: L.divIcon({ className: 'bio-blip', iconSize: [15, 15] }), interactive: false }).addTo(map);
    const popupContent = `
      <div class="dispersal-box">
        <p>Deseja iniciar a dispersão do agente ${M.artigo(c.nome)} <b>${c.nome}</b>?<br><small>${rotuloClima(c.clima)} · renda ${rotuloRenda(c.renda)} · ${num(c.pop)} hab.</small></p>
        <div class="dispersal-actions">
          <button class="btn-mini" onclick="confirmInfection()">SIM</button>
          <button class="btn-mini" onclick="map.closePopup()">NÃO</button>
        </div>
      </div>`;
    L.popup({ closeButton: false, offset: [0, -10] }).setLatLng(ponto).setContent(popupContent).openOn(map);
  }
}

function confirmInfection() {
  const iso = game.selectedCountry;
  if (!iso || game.sim.iniciada) return;
  M.liberar(game.sim, iso);
  map.closePopup();
  if (blipMarker) { map.removeLayer(blipMarker); blipMarker = null; }

  const c = game.sim.paises[iso];
  $('dispersedText').innerHTML =
    `O agente <b>${esc(game.name)}</b> foi liberado ${M.artigo(c.nome)} <b>${c.nome}</b> e já contaminou sua primeira vítima.<br><br>
     <b>Tempo e ritmo:</b> o começo é lento. O DNA chega quando os infectados de um país sobem uma ordem de grandeza (10, 100, 1 mil...). Use o botão <b>EVOLUIR</b> para gastá-lo, e os controles no canto superior direito para pausar ou acelerar.`;
  openModal('dispersedModal');

  document.body.classList.add('jogando');
  atualizarLabs();
  processarEventos();
  pintarMapa();
  updateHUD();
  startTickLoop();
}

/* =========================
   LAÇO DO JOGO
========================== */
function startTickLoop() {
  if (game.tickHandle) clearInterval(game.tickHandle);
  game.lastRealTs = null;
  game.tickHandle = setInterval(gameTick, 200);
}

function definirVelocidade(v) {
  game.vel = v;
  document.querySelectorAll('#velocidade button').forEach(b => b.classList.toggle('on', +b.dataset.vel === v));
}

function gameTick() {
  const s = game.sim;
  if (!s || !s.iniciada || s.fim) return;
  const now = performance.now();
  if (game.lastRealTs === null) game.lastRealTs = now;
  // dt real em segundos (limitado para não explodir se a aba travar)
  const dtSec = Math.max(0, Math.min(0.5, (now - game.lastRealTs) / 1000));
  game.lastRealTs = now;
  if (game.pausaModal || game.pausaMomento || game.emReplay || game.vel === 0) return;

  let dias = dtSec * DIAS_POR_SEGUNDO * game.vel;
  while (dias > 1e-9 && !s.fim) {
    const passo = Math.min(PASSO_MAX, dias);
    M.passo(s, passo);
    dias -= passo;
  }
  processarEventos();
  updateHUD();
  if (++game.quadro % 5 === 0) { pintarMapa(); atualizarChips(); conferirObjetivo(); }
  // tarefas espaçadas: post na rede e salvamento automático
  if (!s.fim && s.dia >= game.proxPost) { postarNaRede(); game.proxPost = s.dia + 7 + Math.random() * 9; }
  if (!s.fim && s.dia - game.ultimoSalvo >= 10) { game.ultimoSalvo = s.dia; salvarPartida(); }
}

function processarEventos() {
  const s = game.sim;
  const eventos = s.eventos.splice(0);
  eventos.forEach(e => {
    if (e.tipo === 'noticia') registerNews(e.texto, e.pri);
    else if (e.tipo === 'pais') {
      P.Efeitos.paisInfectado(e.iso, e.via, e.de, e.via === 'inicial' ? game.cliqueInicial : null);
      marcarEntrada(e.iso); pintarPais(e.iso); P.Som.tocar('infecta');
      if (s.est.paisesInfectados === 2) momento('segundoPais', { pais: s.paises[e.iso].nome });
      if (s.est.paisesInfectados === s.lista.length) momento('todosPaises');
    }
    else if (e.tipo === 'viagem') { P.Efeitos.viagem(e); if (e.infectou && e.via !== 'terra') P.Som.tocar('viagem'); }
    else if (e.tipo === 'extinto') { pintarPais(e.iso); P.Som.tocar('colapso'); atualizarLabs(); }
    else if (e.tipo === 'fechou') { if (e.qual === 'fronteira') pintarPais(e.iso); else apagarHub(e.iso, e.qual); P.Som.tocar('fecha'); }
    else if (e.tipo === 'medida') P.Som.tocar('medida');
    else if (e.tipo === 'primeiraMorte') { P.Som.tocar('morte'); momento('primeiraMorte', { pais: s.paises[e.iso].nome }); postarNaRede(Math.max(2, s.nivel)); }
    else if (e.tipo === 'descoberta') momento('descoberta');
    else if (e.tipo === 'marcoCura') { if (e.marco === 2) momento('cura50'); }
    else if (e.tipo === 'curaPronta') { P.Som.tocar('cura'); momento('curaPronta'); }
    else if (e.tipo === 'vacinaPronta') { P.Som.tocar('cura'); momento('vacina'); }
    else if (e.tipo === 'nivel') { P.Som.nivel(e.nivel); if (e.subiu) { P.Som.tocar('nivel'); if (e.nivel === 4) momento('critico'); } }
    else if (e.tipo === 'eventoMundial') { P.Som.tocar('evento'); aviso(`<b>Evento mundial: ${e.nome}</b> (${e.dias} dias). Veja as manchetes.`, 'ouro'); atualizarChips(); }
    else if (e.tipo === 'eventoFim') { aviso(`Fim do evento: ${e.nome}.`); atualizarChips(); }
    else if (e.tipo === 'lider') { atualizarLabs(); if (e.caiu) momento('liderCaiu'); }
    else if (e.tipo === 'combo') { P.Som.tocar('evolui'); momento('combo', { pais: e.nome }); }
    else if (e.tipo === 'carta') { mostrarCarta(); P.Som.tocar('carta'); }
    else if (e.tipo === 'cartaExpirou') { mostrarCarta(); aviso(`Decisão expirada: +${R.carta.dnaSeExpirar} de DNA.`); }
    else if (e.tipo === 'oferta') aviso(`Oferta do laboratório: <b>${e.nome}</b> com desconto. Abra EVOLUIR.`, 'ouro');
    else if (e.tipo === 'bolsa') aviso(`Bolsa de emergência: +${e.dna} de DNA por falta de progresso.`);
    else if (e.tipo === 'deriva') aviso(`Deriva espontânea: ${{ c: 'Contágio', v: 'Visibilidade', l: 'Letalidade' }[e.attr]} ${e.delta > 0 ? '+' : ''}${e.delta}.`);
    else if (e.tipo === 'fim') fimDeJogo();
  });
  if (s.carta) atualizarPrazoCarta();
}

/* =========================
   HUD
========================== */
function updateHUD() {
  const s = game.sim;
  if (!s) return;
  const inf = s.tot.infectados;
  $('valInfected').innerText = numHud(inf > 0 && inf < 1 ? 1 : inf);
  $('valCured').innerText = numHud(s.tot.curados);
  $('valDead').innerText = numHud(s.tot.mortos);
  $('valVax').innerText = numHud(s.tot.vacinados);
  $('valDNA').innerText = num(s.dna);
  const el = $('valThreat');
  el.innerText = R.niveis[s.nivel];
  el.style.color = ['var(--ink)', 'var(--green)', 'var(--gold)', 'var(--orange)', 'var(--red)'][s.nivel];
  $('valCura').innerText = s.curaPronta ? 'PRONTA' : pct(s.cura);
  $('barCura').style.width = pct(s.cura);
  $('valVacina').innerText = s.vacinaPronta ? 'PRONTA' : pct(s.vacina);
  $('barVacina').style.width = pct(s.vacina);
  $('relogioData').innerText = dataCurta(dataDoJogo());
  $('relogioDia').innerText = 'DIA ' + Math.floor(s.dia);
  $('btnEvo').classList.toggle('tem-oferta', !!s.oferta);
}

function aviso(html, classe) {
  const el = document.createElement('div');
  el.className = 'aviso ' + (classe || '');
  el.innerHTML = html;
  const caixa = $('avisos');
  caixa.appendChild(el);
  while (caixa.children.length > (telaEstreita() ? 2 : 4)) caixa.firstChild.remove();   // no máximo 4 avisos na tela
  setTimeout(() => el.remove(), 7000);
}

/* =========================
   CARTÃO DE DECISÃO
========================== */
function mostrarCarta() {
  const s = game.sim, cx = $('cartaDecisao');
  if (!s.carta) { cx.style.display = 'none'; return; }
  cx.innerHTML = `<h4>AGENTE CHEGOU: ${esc(s.carta.pais.toUpperCase())}</h4><div class="prazo" id="cartaPrazo"></div>` +
    s.carta.opcoes.map((o, i) => `<button onclick="escolherCarta(${i})"><b>${o.titulo}</b>${o.texto}</button>`).join('');
  cx.style.display = 'block';
  atualizarPrazoCarta();
}

function atualizarPrazoCarta() {
  const s = game.sim, el = $('cartaPrazo');
  if (el && s.carta) el.innerText = `Escolha em ${Math.max(0, Math.ceil(s.carta.expira - s.dia))} dias. Sem escolha: +${R.carta.dnaSeExpirar} de DNA.`;
}

function escolherCarta(i) {
  M.resolverCarta(game.sim, i); P.Som.tocar('clique');
  mostrarCarta();
  processarEventos();
  updateHUD();
}

/* =========================
   EVOLUÇÃO
========================== */
const NOME_RAMO = { transmissao: 'TRANSMISSÃO', sintomas: 'SINTOMAS', habilidades: 'HABILIDADES' };

function chipsDe(e) {
  const out = [];
  const add = (txt, tipo) => out.push(`<span class="chip ${tipo}">${txt}</span>`);
  const sinal = v => (v > 0 ? '+' : '−') + Math.abs(v);
  if (e.c) add('Contágio ' + sinal(e.c), 'bom');
  if (e.l) add('Letalidade ' + sinal(e.l), 'bom');
  if (e.v) add('Visibilidade ' + sinal(e.v), e.v > 0 ? 'ruim' : 'bom');
  if (e.terra) add('Terra +' + Math.round(e.terra * 100) + '%', 'neutro');
  if (e.ar) add('Ar +' + Math.round(e.ar * 100) + '%', 'neutro');
  if (e.mar) add('Mar +' + Math.round(e.mar * 100) + '%', 'neutro');
  if (e.frio) add('Clima frio +' + Math.round(e.frio * 100) + '%', 'neutro');
  if (e.arido) add('Clima árido +' + Math.round(e.arido * 100) + '%', 'neutro');
  if (e.tropical) add('Clima tropical +' + Math.round(e.tropical * 100) + '%', 'neutro');
  if (e.rica) add('Países ricos +' + Math.round(e.rica * 100) + '%', 'neutro');
  if (e.cap) add('Genoma +' + e.cap, 'bom');
  if (e.atraso) add('Derruba ' + Math.round(e.atraso * (game.sim.agente.atraso || 1) * 100) + '% da pesquisa', 'bom');
  if (e.pesquisa) add('Cura ' + Math.round(e.pesquisa * 100) + '% mais lenta', 'bom');
  if (e.vacina) add('Vacina ' + Math.round(e.vacina * 100) + '% mais lenta', 'bom');
  if (e.vazaFronteira) add('Fura fronteira fechada', 'neutro');
  if (e.vazaPorto) add('Fura porto fechado', 'neutro');
  if (e.vazaAeroporto) add('Fura aeroporto fechado', 'neutro');
  return out.join('');
}

function abrirEvolucao() {
  if (!game.sim || !game.sim.iniciada) { aviso('Libere o agente em um país primeiro.'); return; }
  openModal('evolucaoModal');   // abre antes: a densidade dos cartões depende do tamanho real do painel
  renderEvolucao();
}

function barraAttr(rotulo, atual, alvo, max, cor) {
  const a = Math.min(100, atual / max * 100), b = Math.min(100, alvo / max * 100);
  const seta = Math.abs(alvo - atual) > 0.05 ? ` <small>→ ${alvo.toFixed(0)}</small>` : '';
  return `<div class="attr-linha"><span>${rotulo}</span><div class="barra"><em style="width:${b}%;background:${cor}"></em><i style="width:${a}%;background:${cor}"></i></div><b>${atual.toFixed(1)}${seta}</b></div>`;
}

function renderEvolucao() {
  const s = game.sim, a = s.attr, alvo = s.alvo;
  const T = M.tabela();
  const livre = a.cap - a.usado;
  const pm = M.podeMutar(s);

  let lado = `<h2 class="titulo cor-blue">EVOLUÇÃO · ${esc(s.nome.toUpperCase())}</h2>
    <div class="sub">${ICONES_AGENTE[s.agenteNome]} ${s.agenteNome} — ${s.agente.regra}</div>
    ${barraAttr('CONTÁGIO', a.c, alvo.c, 40, 'var(--red)')}
    ${barraAttr('VISIBILIDADE', a.v, alvo.v, 40, 'var(--gold)')}
    ${barraAttr('LETALIDADE', a.l, alvo.l, 60, 'var(--ink)')}
    <span class="nota">Barra clara: valor depois da incubação (${M.incubacao(s).toFixed(0)} dias).</span>
    <div class="genoma-caixa">
      <div class="linha"><span>DNA</span><b class="cor-blue">${num(s.dna)}</b></div>
      <div class="linha"><span>GENOMA</span><b>${a.usado} / ${a.cap} <small>(${livre} livre)</small></b></div>
      <div class="barra"><i style="width:${Math.min(100, a.usado / a.cap * 100)}%;background:var(--green)"></i></div>
      <div class="mutacao">
        <small><b>Mutação forçada.</b> <span class="so-alto">Derruba ${Math.round(R.mutacaoForcada.atraso * (s.agente.atraso || 1) * 100)}% da cura e da vacina. Encarece a cada uso.</span></small>
        <button class="btn-acao" ${pm.ok ? '' : 'disabled'} title="${pm.ok ? 'Derruba parte da cura e da vacina. Encarece a cada uso.' : pm.motivo}" onclick="evo('mutar')">${M.custoMutacao(s)} DNA</button>
      </div>
    </div>`;

  if (s.oferta) {
    const o = T[s.oferta.id], po = M.podeEvoluir(s, o.id);
    lado += `<div class="oferta-faixa"><div><b class="rotulo">OFERTA</b> ${o.nome} <b class="cor-gold">−${Math.round(M.descontoOferta(s) * 100)}%</b>
      <small>Há ${s.diasParado} dias sem evoluir. O desconto cresce com o tempo parado e com a cura, e some quando você evoluir qualquer coisa.</small></div>
      <button class="btn-acao" ${po.ok ? '' : 'disabled'} title="${po.ok ? '' : po.motivo}" onclick="evo('evoluir','${o.id}')">${M.custo(s, o.id)} DNA</button></div>`;
  }

  if (!game.evoModo) game.evoModo = telaEstreita() ? 'lista' : 'rede';
  const alternar = `<div class="evo-modo"><button class="${game.evoModo === 'rede' ? 'on' : ''}" onclick="game.evoModo='rede';renderEvolucao()">REDE</button><button class="${game.evoModo === 'lista' ? 'on' : ''}" onclick="game.evoModo='lista';renderEvolucao()">LISTA</button></div>`;
  lado += combinacoesHtml(s);

  if (game.evoModo === 'rede') {
    $('evoConteudo').innerHTML = `<div class="evo-lado">${lado}${detalheCarac(s)}</div><div class="evo-main rede-modo">${alternar}${renderRede(s)}</div>`;
    return;
  }

  let html = `<div class="evo-lado">${lado}</div><div class="evo-main">${alternar}
    <div class="abas">${Object.keys(NOME_RAMO).map(r => `<button class="${game.abaEvo === r ? 'on' : ''}" onclick="trocarAba('${r}')">${NOME_RAMO[r]}</button>`).join('')}</div>
    <div class="modal-scroll"><div class="grade-carac" id="gradeCarac">`;

  const ordemSit = { ativa: 0, incubando: 0, dormente: 1, disponivel: 2, bloqueada: 3 };
  P.CARACTERISTICAS.filter(c => c.ramo === game.abaEvo)
    .map(c => ({ c, sit: M.situacao(s, c.id) }))
    .sort((x, y) => ordemSit[x.sit] - ordemSit[y.sit] || x.c.custo - y.c.custo)
    .forEach(({ c, sit }) => {
      const ofertada = s.oferta && s.oferta.id === c.id;
      let estado = '', botoes = '';
      if (sit === 'disponivel') {
        const p = M.podeEvoluir(s, c.id);
        estado = p.ok ? '' : p.motivo;
        botoes = `<button class="btn-acao" ${p.ok ? '' : 'disabled'} onclick="evo('evoluir','${c.id}')">Evoluir · ${M.custo(s, c.id)} DNA</button>`;
      } else if (sit === 'bloqueada') {
        estado = 'Requer: ' + c.requer.map(r => T[r].nome).join(' ou ');
      } else if (sit === 'dormente') {
        const p = M.podeReativar(s, c.id);
        const resto = M.diasAteSumir(s, c.id);
        estado = resto > 0 ? `ADORMECENDO · efeito some em ${Math.ceil(resto)} dias` : (p.ok ? 'DORMENTE' : 'DORMENTE · ' + p.motivo);
        botoes = `<button class="btn-acao" ${p.ok ? '' : 'disabled'} onclick="evo('reativar','${c.id}')">Reativar · ${M.custoReativar(s, c.id)} DNA</button>`;
      } else {
        const falta = M.incubacao(s) - (s.dia - s.possui[c.id].desde);
        estado = sit === 'incubando' ? `INCUBANDO · ${Math.ceil(falta)} dias` : 'ATIVA';
        if (M.podeDormir(s, c.id).ok) botoes = `<button class="btn-acao sec" onclick="evo('dormir','${c.id}')" title="Libera ${c.tam} de espaço na hora; os efeitos somem em alguns dias. Não devolve DNA.">Pôr para dormir</button>`;
      }
      html += `<div class="carac ${sit} ${ofertada ? 'ofertada' : ''}" title="${c.desc}">
        <div class="cab"><b>${c.nome}</b><span>${c.tam ? 'ESPAÇO ' + c.tam : 'SEM ESPAÇO'}</span></div>
        <p>${c.desc}</p>
        <div class="chips">${chipsDe(c.efeitos)}</div>
        <div class="rodape"><span class="estado">${estado}</span>${botoes}</div>
      </div>`;
    });

  html += '</div></div></div>';
  $('evoConteudo').innerHTML = html;
  ajustarDensidade();
}

// Em telas com mouse, as características têm de caber sem rolagem: aperta o desenho dos cartões
// aos poucos (d1 tira a descrição, que continua no passar do mouse; d2 e d3 compactam mais).
function ajustarDensidade() {
  const grade = $('gradeCarac');
  if (!grade) return;
  const rolo = grade.parentElement;
  grade.className = 'grade-carac';
  if (telaEstreita()) return;
  for (const d of ['', 'd1', 'd2', 'd3', 'd3 d4']) {
    grade.className = 'grade-carac ' + d;
    if (rolo.scrollHeight <= rolo.clientHeight + 1) break;
  }
}

function trocarAba(r) { game.abaEvo = r; renderEvolucao(); }

function evo(acao, id) {
  const s = game.sim;
  const res = acao === 'evoluir' ? M.evoluir(s, id) : acao === 'dormir' ? M.dormir(s, id) : acao === 'reativar' ? M.reativar(s, id) : M.mutar(s);
  if (!res.ok) aviso(res.motivo); else P.Som.tocar(acao === 'dormir' ? 'dorme' : 'evolui');
  processarEventos();
  updateHUD();
  renderEvolucao();
}

/* =========================
   RELATÓRIOS (botão MUNDO)
========================== */
const rotuloClima = c => ({ tropical: 'Tropical', temperado: 'Temperado', arido: 'Árido', frio: 'Frio' }[c]);
const rotuloRenda = r => ({ alta: 'alta', media: 'média', baixa: 'baixa' }[r]);
const VIA = { inicial: 'paciente zero', terra: 'por terra', ar: 'pelo ar', mar: 'pelo mar', esporos: 'por esporos', salto: 'por terra' };

function handleWorldClick() {
  if (!game.sim) return;
  $('relatorioConteudo').innerHTML = game.selectedCountry ? relatorioPais(game.selectedCountry) : relatorioMundo();
  openModal('relatorioModal');
}

function situacaoRota(tem, aberto) {
  if (!tem) return '<b class="apagado">não tem</b>';
  return aberto ? '<b class="aberto">aberto</b>' : '<b class="fechado-txt">fechado</b>';
}

function relatorioPais(iso) {
  const s = game.sim, c = s.paises[iso];
  const apt = M.aptidao(s, c);
  const vizinhos = c.vizinhos.map(v => {
    const n = s.paises[v];
    const cor = n.colapso >= 3 ? 'var(--mute)' : n.infectados > 0 ? 'var(--red)' : n.jaInfectado ? 'var(--gold)' : 'var(--ink)';
    return `<a href="#" style="color:${cor}" onclick="verPais('${v}');return false;">${n.nome}</a>`;
  }).join(', ') || 'nenhum (ilha)';
  const status = c.colapso >= 3 ? 'Sem sobreviventes' : c.colapso === 2 ? 'Governo em colapso' : c.colapso === 1 ? 'Saúde em colapso' : c.infectados > 0 ? 'Surto ativo' : c.jaInfectado ? 'Surto encerrado' : 'Sem casos';
  return `<h2 class="titulo" style="color:var(--red)">RELATÓRIO TÁTICO · ${c.nome.toUpperCase()}</h2>
    <div class="sub">${status}${c.jaInfectado ? ` · agente chegou no dia ${Math.floor(c.diaInfeccao)} (${VIA[c.via] || c.via})` : ''}</div>
    <div class="ficha">
      <div><span>POPULAÇÃO</span><b>${num(c.pop)}</b></div>
      <div><span>INFECTADOS</span><b style="color:var(--red)">${num(c.infectados)} <small>(${pct(c.infectados / c.pop, 1)})</small></b></div>
      <div><span>MORTOS</span><b>${num(c.mortos)} <small>(${pct(c.mortos / c.pop, 1)})</small></b></div>
      <div><span>SAUDÁVEIS</span><b>${num(M.saudaveis(c))}</b></div>
      <div><span>CURADOS</span><b style="color:var(--green)">${num(c.curados)}</b></div>
      <div><span>VACINADOS</span><b style="color:var(--blue)">${num(c.vacinados)}</b></div>
    </div>
    <div class="ficha">
      <div><span>CLIMA</span><b>${rotuloClima(c.clima)}</b></div>
      <div><span>RENDA</span><b>${rotuloRenda(c.renda)}</b></div>
      <div><span>APTIDÃO DO AGENTE AQUI</span><b style="color:${apt >= 0.9 ? 'var(--green)' : apt >= 0.6 ? 'var(--gold)' : 'var(--red)'}">${pct(apt)}</b></div>
      <div><span>AEROPORTO</span>${situacaoRota(c.temAeroporto, c.aeroportoAberto)}</div>
      <div><span>PORTO</span>${situacaoRota(c.temPorto, c.portoAberto)}</div>
      <div><span>FRONTEIRA TERRESTRE</span>${situacaoRota(c.vizinhos.length > 0, c.fronteiraAberta)}</div>
    </div>
    <p class="linha-info"><b>Medidas do governo:</b> ${c.medidas.length ? c.medidas.map(id => { const m = M.medidaPorId(id); return `<span class="medida ${c.colapso >= 2 ? 'suspensa' : ''}">${m.icone} ${m.nome}</span>`; }).join(' ') + (c.colapso >= 2 ? ' <small>(suspensas: o governo não funciona mais)</small>' : '') : 'nenhuma até agora'}</p>
    ${P.LABS.paises.includes(iso) ? `<p class="linha-info"><b>Pesquisa:</b> ${c.colapso >= 2 ? 'laboratório fora de operação' : s.lider === iso ? '<span class="cor-green">coordena a busca pela cura</span>' : 'tem um dos grandes laboratórios do mundo'}${s.evPais[iso] && s.evPais[iso].semLab ? ' (parado pelo conflito)' : ''}</p>` : ''}
    <p class="linha-info"><b>Vizinhos:</b> ${vizinhos}</p>
    <p class="nota" style="margin-top:var(--sp-3)">Aptidão: quanto do crescimento normal o agente consegue neste clima e nível de renda. Habilidades de adaptação aumentam esse valor.</p>`;
}

function verPais(iso) {
  selecionarPais(iso);
  $('relatorioConteudo').innerHTML = relatorioPais(iso);
}

function linhasPorPagina() {
  if (telaEstreita()) return 40;                       // no celular a lista rola naturalmente
  return Math.max(5, Math.min(18, Math.floor((window.innerHeight - 300) / 34)));
}

function relatorioMundo() {
  const s = game.sim;
  const ativos = s.lista.filter(c => c.jaInfectado).sort((a, b) => b.infectados - a.infectados || b.mortos - a.mortos);
  const limpos = s.lista.length - ativos.length;
  const fechA = s.lista.filter(c => c.temAeroporto && !c.aeroportoAberto).length, totA = s.lista.filter(c => c.temAeroporto).length;
  const fechP = s.lista.filter(c => c.temPorto && !c.portoAberto).length, totP = s.lista.filter(c => c.temPorto).length;
  const porPag = linhasPorPagina(), paginas = Math.max(1, Math.ceil(ativos.length / porPag));
  game.pagMundo = Math.max(0, Math.min(game.pagMundo || 0, paginas - 1));
  const ini = game.pagMundo * porPag;
  const linhas = ativos.slice(ini, ini + porPag).map(c => `<tr class="clicavel" onclick="verPais('${c.iso}')"><td>${c.nome}</td><td class="cor-red">${numCurto(c.infectados)}</td><td>${pct(c.infectados / c.pop)}</td><td>${numCurto(c.mortos)}</td><td class="col-extra">${c.aeroportoAberto || !c.temAeroporto ? '' : '✈️✕ '}${c.portoAberto || !c.temPorto ? '' : '⚓✕ '}${c.fronteiraAberta ? '' : '🚧'}</td></tr>`).join('');
  const paginador = paginas > 1 ? `<div class="paginador"><button class="btn-acao sec" ${game.pagMundo === 0 ? 'disabled' : ''} onclick="pagMundo(-1)">‹ Anterior</button>
      <span>${ini + 1}–${Math.min(ini + porPag, ativos.length)} de ${ativos.length}</span>
      <button class="btn-acao sec" ${game.pagMundo >= paginas - 1 ? 'disabled' : ''} onclick="pagMundo(1)">Próxima ›</button></div>` : '';
  return `<h2 class="titulo cor-red">PANORAMA GLOBAL</h2>
    <div class="sub">Dia ${Math.floor(s.dia)} · ${dataCurta(dataDoJogo())}${s.cenario ? ' · Cenário ' + s.cenario.chave : ''}${s.lider ? ' · Pesquisa coordenada por ' + s.paises[s.lider].nome : ''}${s.evento ? ' · Evento: ' + s.evento.nome : ''}
      <button class="btn-acao sec" style="margin-left:8px" onclick="abrirGraficos()">Gráficos</button></div>
    <div class="mundo-grade">
      <div class="ficha">
        <div><span>PAÍSES ATINGIDOS</span><b>${ativos.length} / ${s.lista.length}</b></div>
        <div><span>PAÍSES LIMPOS</span><b>${limpos}</b></div>
        <div><span>SEM SOBREVIVENTES</span><b>${s.est.paisesExtintos}</b></div>
        <div><span>SAUDÁVEIS NO MUNDO</span><b>${numCurto(s.tot.saudaveis)}</b></div>
        <div><span>AEROPORTOS FECHADOS</span><b>${fechA} / ${totA}</b></div>
        <div><span>PORTOS FECHADOS</span><b>${fechP} / ${totP}</b></div>
        <div><span>CURA</span><b class="cor-green">${s.curaPronta ? 'em distribuição' : pct(s.cura, 1)}</b></div>
        <div><span>VACINA</span><b class="cor-blue">${s.vacinaPronta ? 'em distribuição' : pct(s.vacina, 1)}</b></div>
      </div>
      <div>
        ${ativos.length ? `<table class="tabela"><tr><th>PAÍS</th><th>INFECTADOS</th><th>%</th><th>MORTOS</th><th class="col-extra">ROTAS</th></tr>${linhas}</table>${paginador}` : '<p class="nota">Nenhum país atingido ainda. Toque em um país no mapa para começar.</p>'}
      </div>
    </div>`;
}

function pagMundo(d) { game.pagMundo = (game.pagMundo || 0) + d; $('relatorioConteudo').innerHTML = relatorioMundo(); }

/* =========================
   CONQUISTAS
========================== */
function abrirConquistas() {
  const d = P.Progresso.carregar();
  const lista = P.CONQUISTAS.map(c => {
    const feita = !!d.conquistas[c.id], lib = P.Progresso.oQueLibera(c.id);
    return `<div class="conq ${feita ? 'feita' : ''}"><span class="marca">${feita ? '✅' : '⬜'}</span><b>${c.nome}</b>
      <small>${c.desc}${lib ? ` <span class="libera">Libera ${lib}.</span>` : ''}${feita ? ` <span style="color:var(--mute)">(${d.conquistas[c.id]})</span>` : ''}</small></div>`;
  }).join('');
  const feitas = Object.keys(d.conquistas).length;
  $('conquistasConteudo').innerHTML = `<h2 class="titulo cor-gold">CONQUISTAS</h2>
    <div class="sub">${feitas} de ${P.CONQUISTAS.length} · ${d.partidas} partidas · ${d.vitorias} vitórias · recorde ${num(d.recorde)} pontos</div>
    <div class="conq-grade">${lista}</div>
    <div style="text-align:center">
      <button class="link" onclick="P.Progresso.liberarTudo(${!d.tudoLiberado}); abrirConquistas();">${d.tudoLiberado ? 'Voltar a bloquear o que não foi conquistado' : 'Liberar tudo (modo teste)'}</button>
      <button class="link" onclick="if (confirm('Apagar conquistas e recordes deste navegador?')) { P.Progresso.apagar(); abrirConquistas(); }">Apagar progresso</button>
    </div>`;
  openModal('conquistasModal');
}

/* =========================
   FIM DE JOGO
========================== */
function fimDeJogo() {
  const s = game.sim;
  clearInterval(game.tickHandle);
  pintarMapa(); updateHUD();
  $('cartaDecisao').style.display = 'none';
  $('chipObjetivo').style.display = 'none'; $('chipEvento').style.display = 'none';
  apagarPartidaSalva();
  P.Som.parar(); P.Som.tocar(s.fim.vitoria ? 'vitoria' : 'cura');
  const r = M.resumo(s);
  const { novas, recorde } = P.Progresso.registrar(r);

  // modo história: capítulo cumprido (pelo objetivo ou, no último, pela vitória)
  let historiaHtml = '', botaoHistoria = '';
  if (game.capitulo !== null && game.capitulo !== undefined) {
    const cap = P.HISTORIA[game.capitulo];
    const cumpriu = r.motivo === 'capitulo' || (cap.vencer && r.motivo === 'extincao');
    if (cumpriu) {
      P.Progresso.avancarHistoria(game.capitulo + 1);
      historiaHtml = `<div class="objetivo-caixa"><span class="rotulo-mini">${cap.titulo.toUpperCase()} · CONCLUÍDO</span><p class="narrativa">${cap.epilogo}</p></div>`;
      botaoHistoria = game.capitulo + 1 < P.HISTORIA.length ? `<button class="btn-main" onclick="location.hash='historia';location.reload()">Próximo capítulo</button>` : '';
    } else {
      historiaHtml = `<div class="objetivo-caixa falhou"><span class="rotulo-mini">${cap.titulo.toUpperCase()}</span><p>Objetivo não cumprido: ${cap.objetivo.desc}</p></div>`;
      botaoHistoria = `<button class="btn-main" onclick="location.hash='historia';location.reload()">Tentar de novo</button>`;
    }
  }

  const textos = {
    extincao: ['EXTINÇÃO', 'var(--red)', `Não restou ninguém. <b>${esc(s.nome)}</b> silenciou a humanidade em ${Math.floor(s.dia)} dias.`],
    cura: ['ERRADICADA', 'var(--green)', `A cura chegou antes do fim. <b>${esc(s.nome)}</b> virou nota de rodapé nos livros de medicina.`],
    queimou: ['SEM HOSPEDEIROS', 'var(--gold)', `<b>${esc(s.nome)}</b> matou mais rápido do que conseguiu se espalhar. Os sobreviventes nunca foram infectados.`],
    sumiu: ['DESAPARECEU', 'var(--gold)', `<b>${esc(s.nome)}</b> sumiu sem deixar rastro.`],
    capitulo: ['CAPÍTULO CONCLUÍDO', 'var(--red)', `<b>${esc(s.nome)}</b> fez o que tinha de fazer em ${Math.floor(s.dia)} dias.`]
  }[r.motivo];

  $('fimConteudo').innerHTML = `<div class="fim-titulo" style="color:${textos[1]}">${textos[0]}</div>
    <p class="texto">${textos[2]}</p>
    ${historiaHtml}
    <div class="ficha">
      <div><span>PONTOS</span><b style="color:var(--gold)">${num(r.pontos)}${recorde ? ' · RECORDE' : ''}</b></div>
      <div><span>DURAÇÃO</span><b>${Math.floor(r.dia)} dias</b></div>
      <div><span>MORTOS</span><b>${num(r.mortos)} <small>(${pct(r.mortos / r.popTotal, 1)})</small></b></div>
      <div><span>PAÍSES ATINGIDOS</span><b>${r.paisesInfectados} / ${r.totalPaises}</b></div>
      <div><span>TERRA · AR · MAR</span><b>${r.viaTerra} · ${r.viaAr} · ${r.viaMar}</b></div>
      <div><span>EVOLUÇÕES</span><b>${r.evolucoes}</b></div>
      <div><span>CURADOS</span><b>${num(r.curados)}</b></div>
      <div><span>VACINADOS</span><b>${num(r.vacinados)}</b></div>
    </div>
    ${novas.length ? `<div><b class="secao-rotulo">NOVAS CONQUISTAS</b><div class="conq-grade">${novas.map(c => {
      const lib = P.Progresso.oQueLibera(c.id);
      return `<div class="conq feita"><span class="marca">✅</span><b>${c.nome}</b><small>${c.desc}${lib ? ` <span class="libera">Liberou ${lib}.</span>` : ''}</small></div>`;
    }).join('')}</div></div>` : ''}
    <div class="fim-botoes">
      ${botaoHistoria || '<button class="btn-main" onclick="location.reload()">Jogar de novo</button>'}
      <button class="btn-main sec" onclick="reverPartida()">Rever a partida</button>
      <button class="btn-main sec" onclick="abrirGraficos()">Gráficos</button>
      <button class="btn-main sec" onclick="abrirCartao()">Cartão</button>
      ${botaoHistoria ? '<button class="btn-main sec" onclick="location.reload()">Menu</button>' : ''}
    </div>`;
  openModal('fimModal');
}

/* =========================
   BOTÃO MUNDO / MODAIS
========================== */
function openModal(id) {
  document.querySelectorAll('.overlay').forEach(o => o.style.display = 'none');
  $(id).style.display = 'flex';
  game.pausaModal = true;   // o tempo para enquanto um painel está aberto
}

function closeModal() {
  const voltarAoFim = game.sim && game.sim.fim && ($('graficosModal').style.display === 'flex' || $('cartaoModal').style.display === 'flex');
  document.querySelectorAll('.overlay').forEach(o => o.style.display = 'none');
  if (voltarAoFim) { $('fimModal').style.display = 'flex'; return; }
  game.pausaModal = false;
  game.lastRealTs = null;
}

// Tecla de espaço pausa/retoma; Esc fecha painéis
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space' && game.sim && game.sim.iniciada) { e.preventDefault(); definirVelocidade(game.vel === 0 ? 1 : 0); }
  if (e.code === 'Escape' && !$('welcomeGameModal').style.display.includes('flex')) closeModal();
});
