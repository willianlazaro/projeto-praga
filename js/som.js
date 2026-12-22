/* =========================================================
   SOM — efeitos sintetizados (sem arquivos) e uma camada grave
   que acompanha o nível de ameaça. Obedece ao botão de som.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};
  let ctx = null, saida = null, drone = null, mudo = true, ultimo = {}, batida = null, nivelAtual = 0;

  function iniciar() {
    if (ctx) return;
    const AC = raiz.AudioContext || raiz.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    saida = ctx.createGain(); saida.gain.value = 0.5; saida.connect(ctx.destination);
    // camada grave: duas ondas levemente desafinadas por um filtro que abre com a ameaça
    const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 120; filtro.Q.value = 6;
    const ganho = ctx.createGain(); ganho.gain.value = 0;
    [55, 55.6, 82.4].forEach(f => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(filtro); o.start(); });
    filtro.connect(ganho); ganho.connect(saida);
    drone = { filtro, ganho };
  }

  function nota(freq, dur, opc) {
    if (!ctx || mudo) return;
    opc = opc || {};
    const t = ctx.currentTime + (opc.atraso || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opc.tipo || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opc.ate) o.frequency.exponentialRampToValueAtTime(opc.ate, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opc.vol || 0.18, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + 0.05);
  }

  function ruido(dur, vol, corte) {
    if (!ctx || mudo) return;
    const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = corte || 600; g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(saida); src.start();
  }

  const EFEITOS = {
    infecta: () => nota(620, 0.09, { ate: 880, vol: 0.08 }),
    viagem: () => nota(1320, 0.05, { vol: 0.025 }),
    fecha: () => nota(150, 0.2, { tipo: 'square', ate: 85, vol: 0.07 }),
    medida: () => { nota(330, 0.08, { tipo: 'triangle', vol: 0.06 }); nota(247, 0.12, { tipo: 'triangle', vol: 0.06, atraso: 0.09 }); },
    evolui: () => [392, 523, 659].forEach((f, i) => nota(f, 0.16, { tipo: 'triangle', vol: 0.13, atraso: i * 0.07 })),
    dorme: () => nota(440, 0.25, { ate: 220, tipo: 'triangle', vol: 0.09 }),
    carta: () => { nota(988, 0.1, { vol: 0.1 }); nota(1319, 0.18, { vol: 0.08, atraso: 0.08 }); },
    morte: () => nota(70, 0.5, { ate: 38, vol: 0.3 }),
    colapso: () => { ruido(0.7, 0.22, 420); nota(64, 0.9, { ate: 30, vol: 0.3 }); },
    nivel: () => [0, 0.22].forEach(a => { nota(740, 0.16, { tipo: 'square', vol: 0.06, atraso: a }); nota(554, 0.16, { tipo: 'square', vol: 0.06, atraso: a + 0.11 }); }),
    evento: () => [523, 494, 440].forEach((f, i) => nota(f, 0.2, { tipo: 'triangle', vol: 0.1, atraso: i * 0.12 })),
    momento: () => { nota(55, 1.6, { ate: 41, vol: 0.4 }); ruido(1.2, 0.12, 900); nota(880, 1.2, { vol: 0.03, atraso: 0.1 }); },
    cura: () => [659, 784, 988, 1319].forEach((f, i) => nota(f, 0.22, { vol: 0.09, atraso: i * 0.09 })),
    vitoria: () => { nota(49, 2.5, { vol: 0.4 }); ruido(2, 0.1, 300); },
    clique: () => nota(520, 0.04, { vol: 0.05 })
  };

  function tocar(nome) {
    if (mudo || !ctx) return;
    const agora = performance.now(), min = { infecta: 140, viagem: 220, fecha: 250, medida: 300 }[nome] || 0;
    if (min && agora - (ultimo[nome] || 0) < min) return;
    ultimo[nome] = agora;
    if (EFEITOS[nome]) EFEITOS[nome]();
  }

  // a camada grave abre e sobe de volume com a ameaça; no nível crítico entra uma batida lenta
  function nivel(n) {
    nivelAtual = n;
    if (!ctx || !drone) return;
    const t = ctx.currentTime;
    drone.ganho.gain.linearRampToValueAtTime(mudo ? 0 : [0.015, 0.03, 0.05, 0.075, 0.1][n] || 0, t + 2);
    drone.filtro.frequency.linearRampToValueAtTime([110, 160, 260, 420, 700][n] || 110, t + 2);
    if (n >= 4 && !batida) batida = setInterval(() => { nota(52, 0.16, { vol: 0.22 }); nota(52, 0.14, { vol: 0.16, atraso: 0.26 }); }, 1400);
    if (n < 4 && batida) { clearInterval(batida); batida = null; }
  }

  function definirMudo(m) {
    mudo = m;
    if (!m) { iniciar(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
    nivel(nivelAtual);
  }

  function parar() { if (batida) { clearInterval(batida); batida = null; } if (drone && ctx) drone.ganho.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5); }

  P.Som = { tocar, nivel, definirMudo, parar };
})(typeof window !== 'undefined' ? window : globalThis);
