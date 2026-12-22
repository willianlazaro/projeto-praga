/* =========================================================
   EFEITOS DO MAPA — uma tela de desenho sobre o Leaflet:
   rotas animadas, focos de infecção dentro de cada país,
   faixa de noite com as luzes das cidades.
   Não decide nada do jogo: só desenha o estado do motor.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};
  let mapa = null, tela = null, ctx = null, obterEstado = null, ativo = false, quadro = 0;
  const arcos = [];              // viagens em andamento
  const pulsos = [];             // anéis de chegada
  const focos = {};              // iso -> { pontos: [[lat,lng]...], entrada: [lat,lng] }
  const MAX_ARCOS = 36;
  let ultimoAmbiente = 0;
  const opcoes = { replay: null }; // replay: { iso: [fracInfectada, fracMorta] }

  /* ---------- geometria ---------- */
  function semente(txt) { let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rngDe(a) { return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function dentro(anel, x, y) {
    let d = false;
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const xi = anel[i][0], yi = anel[i][1], xj = anel[j][0], yj = anel[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
    }
    return d;
  }

  function geometria(iso) {
    if (!P._geoIdx) { P._geoIdx = {}; P.GEO.features.forEach(f => { P._geoIdx[f.id] = f.geometry.coordinates; }); }
    return P._geoIdx[iso] || [];
  }

  // Pontos espalhados dentro do país, ordenados pela distância até o ponto de entrada do agente
  function criarFocos(iso, entrada) {
    const pols = geometria(iso), rnd = rngDe(semente(iso));
    const caixas = pols.map(pol => { let x0 = 999, x1 = -999, y0 = 999, y1 = -999; pol[0].forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); return { x0, x1, y0, y1, area: (x1 - x0) * (y1 - y0), pol }; });
    const areaTotal = caixas.reduce((a, c) => a + c.area, 0) || 1;
    const n = Math.max(5, Math.min(70, Math.round(Math.sqrt(areaTotal) * 3)));
    const pontos = [];
    let tentativas = 0;
    while (pontos.length < n && tentativas++ < n * 60) {
      let r = rnd() * areaTotal, cx = caixas[0];
      for (const c of caixas) { r -= c.area; if (r <= 0) { cx = c; break; } }
      const x = cx.x0 + rnd() * (cx.x1 - cx.x0), y = cx.y0 + rnd() * (cx.y1 - cx.y0);
      if (dentro(cx.pol[0], x, y)) pontos.push([y, x]);
    }
    if (!pontos.length) pontos.push([P.MUNDO[iso].lat, P.MUNDO[iso].lng]);
    const e = entrada || [P.MUNDO[iso].lat, P.MUNDO[iso].lng];
    pontos.sort((a, b) => ((a[0] - e[0]) ** 2 + (a[1] - e[1]) ** 2) - ((b[0] - e[0]) ** 2 + (b[1] - e[1]) ** 2));
    focos[iso] = { pontos, entrada: e };
    return focos[iso];
  }

  function hubDe(iso, tipo) {
    const d = P.MUNDO[iso];
    const h = d.hubs.find(x => x.tipo === tipo) || d.hubs[0];
    return h ? [h.lat, h.lng] : [d.lat, d.lng];
  }

  // Onde o agente entrou no país, conforme a via
  function pontoDeEntrada(iso, via, de, clique) {
    if (via === 'inicial' && clique) return [clique.lat, clique.lng];
    if (via === 'ar') return hubDe(iso, 'aeroporto');
    if (via === 'mar') return hubDe(iso, 'porto');
    if ((via === 'terra' || via === 'salto') && de && P.MUNDO[de]) return [P.MUNDO[de].lat, P.MUNDO[de].lng];   // o lado do país voltado para o vizinho
    return null;
  }

  /* ---------- eventos vindos do jogo ---------- */
  function paisInfectado(iso, via, de, clique) { criarFocos(iso, pontoDeEntrada(iso, via, de, clique)); }

  function viagem(ev) {
    if (arcos.length >= MAX_ARCOS && !ev.infectou) return;
    const tipo = ev.via === 'ar' ? 'aeroporto' : 'porto';
    const a = ev.via === 'terra' ? [P.MUNDO[ev.de].lat, P.MUNDO[ev.de].lng] : hubDe(ev.de, tipo);
    const b = ev.via === 'terra' ? [P.MUNDO[ev.para].lat, P.MUNDO[ev.para].lng] : hubDe(ev.para, tipo);
    arcos.push({ a, b, via: ev.via, t0: performance.now(), dur: ev.via === 'ar' ? 1900 : ev.via === 'mar' ? 3200 : 1100, cor: ev.infectou ? 2 : (ev.neutro ? 0 : 1), chegou: false });
    if (arcos.length > MAX_ARCOS + 10) arcos.splice(0, arcos.length - MAX_ARCOS);
  }

  // tráfego de fundo: voos e navios comuns, para o mapa parecer vivo
  function ambiente(s) {
    const agora = performance.now();
    if (agora - ultimoAmbiente < 520 || arcos.length > MAX_ARCOS - 8) return;
    ultimoAmbiente = agora;
    const tipo = Math.random() < 0.62 ? 'aeroporto' : 'porto', campo = tipo === 'aeroporto' ? 'aeroportoAberto' : 'portoAberto', tem = tipo === 'aeroporto' ? 'temAeroporto' : 'temPorto';
    const abertos = s.lista.filter(c => c[tem] && c[campo] && c.colapso < 2);
    if (abertos.length < 2) return;
    const o = abertos[Math.floor(Math.random() * abertos.length)], d = abertos[Math.floor(Math.random() * abertos.length)];
    if (o === d) return;
    viagem({ via: tipo === 'aeroporto' ? 'ar' : 'mar', de: o.iso, para: d.iso, infectou: false, neutro: !(o.infectados > o.pop * 0.01) });
  }

  /* ---------- desenho ---------- */
  function px(lat, lng) { const p = mapa.latLngToContainerPoint([lat, lng]); return [p.x, p.y]; }

  // traz a longitude de destino para a cópia do mundo mais próxima da origem (caminho curto sobre o Pacífico)
  function lngPerto(lngA, lngB) { let d = lngB - lngA; if (d > 180) lngB -= 360; else if (d < -180) lngB += 360; return lngB; }

  function desenharNoite(s, W, H) {
    const dia = s.dia;
    const decl = 23.44 * Math.sin(2 * Math.PI * ((dia % 365) - 81) / 365) * Math.PI / 180;
    const d = Math.abs(decl) < 0.02 ? 0.02 * (decl < 0 ? -1 : 1) : decl;
    const lonSol = 180 - ((dia * 6) % 360);                  // uma volta a cada 60 dias de jogo: lenta o bastante para acompanhar
    const meio = mapa.containerPointToLatLng([W / 2, H / 2]).lat;
    const pontos = [];
    for (let x = -20; x <= W + 20; x += 14) {
      const lng = mapa.containerPointToLatLng([x, H / 2]).lng;
      const lat = Math.atan(-Math.cos((lng - lonSol) * Math.PI / 180) / Math.tan(d)) * 180 / Math.PI;
      pontos.push([x, mapa.latLngToContainerPoint([Math.max(-85, Math.min(85, lat)), lng]).y]);
    }
    const borda = d > 0 ? H + 40 : -40;                      // declinação positiva: a noite fica ao sul da curva
    for (const [desl, alfa] of [[0, 0.22], [26, 0.16]]) {
      ctx.beginPath();
      ctx.moveTo(pontos[0][0], borda);
      pontos.forEach(p => ctx.lineTo(p[0], p[1] + (d > 0 ? desl : -desl)));
      ctx.lineTo(pontos[pontos.length - 1][0], borda);
      ctx.closePath();
      ctx.fillStyle = `rgba(2,4,14,${alfa})`;
      ctx.fill();
    }
    return { d, lonSol, meio };
  }

  function ehNoite(lat, lng, sol) {
    const f = lat * Math.PI / 180;
    return Math.sin(f) * Math.sin(sol.d) + Math.cos(f) * Math.cos(sol.d) * Math.cos((lng - sol.lonSol) * Math.PI / 180) < -0.05;
  }

  function desenhar() {
    if (!ativo) return;
    raiz.requestAnimationFrame(desenhar);
    if (document.hidden || !mapa) return;
    if (++quadro % 2) return;                                 // ~30 quadros por segundo
    const s = obterEstado();
    const tam = mapa.getSize(), W = tam.x, H = tam.y, dpr = Math.min(2, raiz.devicePixelRatio || 1);
    if (tela.width !== W * dpr || tela.height !== H * dpr) { tela.width = W * dpr; tela.height = H * dpr; tela.style.width = W + 'px'; tela.style.height = H + 'px'; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!s) return;
    const zoom = mapa.getZoom(), agora = performance.now();
    const centro = mapa.getCenter().lng;

    // 1) noite e luzes das cidades
    const sol = desenharNoite(s, W, H);
    ctx.fillStyle = 'rgba(255,214,140,0.85)';
    for (const c of s.lista) {
      if (c.colapso >= 2) continue;                           // país em colapso: cidades às escuras
      for (const h of P.MUNDO[c.iso].hubs) {
        if (!ehNoite(h.lat, h.lng, sol)) continue;
        const [x, y] = px(h.lat, lngPerto(centro, h.lng));
        if (x < -5 || y < -5 || x > W + 5 || y > H + 5) continue;
        ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.3); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x, y, 1.1, 0, 6.3); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 2) focos dentro dos países
    const raio = Math.max(1.3, 0.9 + zoom * 0.42);
    for (const c of s.lista) {
      if (!c.jaInfectado) continue;
      const f = focos[c.iso] || criarFocos(c.iso, null);
      let fI, fM, fC;
      if (opcoes.replay) { const q = opcoes.replay[c.iso] || [0, 0]; fI = q[0]; fM = q[1]; fC = 0; }
      else { fI = c.infectados / c.pop; fM = c.mortos / c.pop; fC = (c.curados + c.vacinados) / c.pop; }
      const atingido = Math.min(1, fI + fM + (c.infectados > 0 || c.mortos > 0 ? 0 : 0));
      if (atingido <= 0 && fC <= 0) continue;
      const n = f.pontos.length;
      const k = Math.max(atingido > 0 ? 1 : 0, Math.ceil(n * Math.pow(atingido, 0.3)));
      const mortosK = Math.floor(k * (fM / Math.max(1e-9, fI + fM)));
      for (let i = 0; i < k; i++) {
        const p = f.pontos[i];
        const [x, y] = px(p[0], lngPerto(centro, p[1]));
        if (x < -6 || y < -6 || x > W + 6 || y > H + 6) continue;
        const morto = i < mortosK;
        ctx.globalAlpha = morto ? 0.55 : 0.28;
        ctx.fillStyle = morto ? '#9aa0aa' : '#ff1744';
        ctx.beginPath(); ctx.arc(x, y, raio * 2.1, 0, 6.3); ctx.fill();
        ctx.globalAlpha = morto ? 0.9 : 0.95;
        ctx.fillStyle = morto ? '#c9cdd4' : '#ff4d6d';
        ctx.beginPath(); ctx.arc(x, y, raio * 0.8, 0, 6.3); ctx.fill();
      }
      // o foco mais novo pulsa
      if (!opcoes.replay && k > 0 && k < n && c.infectados > 0) {
        const p = f.pontos[k - 1]; const [x, y] = px(p[0], lngPerto(centro, p[1]));
        const fase = (agora / 900 + (semente(c.iso) % 100) / 100) % 1;
        ctx.globalAlpha = 0.7 * (1 - fase); ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, raio + fase * 9, 0, 6.3); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 3) rotas
    if (!opcoes.replay) ambiente(s);
    for (let i = arcos.length - 1; i >= 0; i--) {
      const r = arcos[i], t = (agora - r.t0) / r.dur;
      if (t >= 1.25) { arcos.splice(i, 1); continue; }
      const lngA = lngPerto(centro, r.a[1]), lngB = lngPerto(lngA, r.b[1]);
      const [x0, y0] = px(r.a[0], lngA), [x1, y1] = px(r.b[0], lngB);
      const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy);
      if (dist < 2) continue;
      // ponto de controle: arco para cima (voo) ou quase reto (navio/terra)
      const curva = r.via === 'ar' ? 0.22 : r.via === 'mar' ? 0.08 : 0;
      const cxp = (x0 + x1) / 2 - dy * curva * (dx > 0 ? 1 : -1), cyp = (y0 + y1) / 2 - Math.abs(dx) * curva;
      const cor = r.cor === 2 ? '255,23,68' : r.cor === 1 ? '255,90,110' : '220,226,236';
      const alfaBase = r.cor === 2 ? 0.95 : r.cor === 1 ? 0.5 : 0.22;
      const cab = Math.min(1, t), cauda = Math.max(0, cab - 0.3);
      const some = t > 1 ? 1 - (t - 1) / 0.25 : 1;
      ctx.lineWidth = r.cor === 2 ? 1.8 : 1.1;
      ctx.lineCap = 'round';
      const passos = 14;
      for (let j = 0; j < passos; j++) {
        const ta = cauda + (cab - cauda) * (j / passos), tb = cauda + (cab - cauda) * ((j + 1) / passos);
        const pa = bez(x0, y0, cxp, cyp, x1, y1, ta), pb = bez(x0, y0, cxp, cyp, x1, y1, tb);
        ctx.strokeStyle = `rgba(${cor},${alfaBase * some * ((j + 1) / passos)})`;
        ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
      }
      const ponta = bez(x0, y0, cxp, cyp, x1, y1, cab);
      ctx.fillStyle = `rgba(${cor},${Math.min(1, alfaBase * 1.6) * some})`;
      ctx.beginPath(); ctx.arc(ponta[0], ponta[1], r.cor === 2 ? 2.6 : 1.7, 0, 6.3); ctx.fill();
      if (t >= 1 && !r.chegou) { r.chegou = true; if (r.cor === 2) pulsos.push({ p: r.b, t0: agora }); }
    }
    for (let i = pulsos.length - 1; i >= 0; i--) {
      const u = pulsos[i], t = (agora - u.t0) / 1400;
      if (t >= 1) { pulsos.splice(i, 1); continue; }
      const [x, y] = px(u.p[0], lngPerto(centro, u.p[1]));
      ctx.strokeStyle = `rgba(255,23,68,${0.9 * (1 - t)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 4 + t * 26, 0, 6.3); ctx.stroke();
    }
  }

  function bez(x0, y0, cx, cy, x1, y1, t) { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; }

  /* ---------- ligar ---------- */
  function iniciar(m, estadoFn) {
    mapa = m; obterEstado = estadoFn;
    tela = document.createElement('canvas');
    tela.className = 'efeitos-mapa';
    mapa.getContainer().appendChild(tela);
    ctx = tela.getContext('2d');
    // durante a animação de zoom o Leaflet estica as camadas; esconder evita o desencontro
    mapa.on('zoomstart', () => { tela.style.opacity = 0; });
    mapa.on('zoomend', () => { tela.style.opacity = 1; });
    ativo = true;
    raiz.requestAnimationFrame(desenhar);
  }

  // reconstrói os focos ao carregar uma partida salva
  function reconstruir(s) {
    for (const c of s.lista) if (c.jaInfectado) criarFocos(c.iso, pontoDeEntrada(c.iso, c.via, c.entradaDe, null));
  }

  function entradaDe(iso) { return focos[iso] ? focos[iso].entrada : null; }

  P.Efeitos = { iniciar, paisInfectado, viagem, reconstruir, entradaDe, opcoes };
})(typeof window !== 'undefined' ? window : globalThis);
