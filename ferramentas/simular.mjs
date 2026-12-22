// Partidas automáticas para balancear. Uso: node ferramentas/simular.mjs [partidas] [dificuldade] [agente]
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['dados/mundo.js', 'dados/regras.js', 'dados/caracteristicas.js', 'dados/perfis.js', 'dados/cenarios.js', 'dados/conquistas.js', 'dados/mundovivo.js', 'js/motor.js']) {
  await import(pathToFileURL(path.join(raiz, f)).href);
}
const P = globalThis.PRAGA, M = P.Motor;

const N = +(process.argv[2] || 10);
const difs = process.argv[3] ? [process.argv[3]] : ['Casual', 'Normal', 'Brutal'];
const agentes = process.argv[4] ? [process.argv[4]] : Object.keys(P.REGRAS.agentes);
const detalhe = process.argv.includes('--detalhe');

// Jogador automático "razoável": espalha primeiro, adapta-se, mata depois.
function jogar(s) {
  const T = P.CARACTERISTICAS;
  const infectTodos = s.est.paisesInfectados >= s.lista.length;
  const frInf = (s.tot.infectados + s.tot.mortos) / s.popTotal;
  const faseLetal = infectTodos && frInf > 0.85 || s.cura > 0.9 && frInf > 0.8;
  if (s.cura > 0.6 && M.podeMutar(s).ok && s.dna - M.custoMutacao(s) > 30) M.mutar(s);

  if (s.carta) M.resolverCarta(s, s.rng() < 0.5 ? 0 : 1);

  const valor = c => {
    const e = c.efeitos;
    if (faseLetal) return (e.l || 0) * 3 + (e.atraso || 0) * 40 + (e.cap || 0) * 0.5 + (c.requer.length ? 0 : 0.1);
    let v = (e.c || 0) * 1.2 + (e.terra || 0) * 6 + (e.ar || 0) * 7 + (e.mar || 0) * 7 + (e.frio || 0) * 22 + (e.arido || 0) * 22 + (e.rica || 0) * 26
      + (e.cap || 0) * 1.0 + (e.vazaFronteira || 0) * 10 + (e.vazaPorto || 0) * 12 + (e.vazaAeroporto || 0) * 10 - (e.v || 0) * 1.0 - (e.l || 0) * 2;
    if (s.cura > 0.3) v += (e.atraso || 0) * 50 + (e.pesquisa || 0) * 30;
    return v;
  };

  // na fase letal, põe transmissão para dormir se faltar espaço
  for (let rodada = 0; rodada < 6; rodada++) {
    const disp = T.filter(c => M.situacao(s, c.id) === 'disponivel' && valor(c) > 0)
      .map(c => ({ c, r: valor(c) / (M.custo(s, c.id) + 2 * c.tam) })).sort((a, b) => b.r - a.r);
    if (!disp.length) break;
    const alvo = disp[0].c;
    if (s.dna < M.custo(s, alvo.id)) break;
    if (!faseLetal && s.est.paisesInfectados > 0.8 * s.lista.length && s.dna - M.custo(s, alvo.id) < 80) break; // guarda DNA para a fase letal
    if (s.attr.usado + alvo.tam > s.attr.cap) {
      if (!faseLetal) {
        // tenta o próximo que caiba
        const cabe = disp.find(d => s.attr.usado + d.c.tam <= s.attr.cap && s.dna >= M.custo(s, d.c.id));
        if (cabe) { M.evoluir(s, cabe.c.id); continue; }
        break;
      }
      const dormiveis = Object.keys(s.possui).filter(id => !s.possui[id].dormente && M.podeDormir(s, id).ok)
        .map(id => M.tabela()[id]).filter(c => !(c.efeitos.l > 0) && !c.efeitos.atraso && !(c.efeitos.c > 0)).sort((a, b) => b.tam - a.tam);
      if (!dormiveis.length) break;
      M.dormir(s, dormiveis[0].id); continue;
    }
    M.evoluir(s, alvo.id);
  }
}

const origens = ['BRA', 'IND', 'CHN', 'USA', 'NGA', 'DEU', 'EGY', 'IDN', 'ZAF', 'MEX'];
for (const dif of difs) for (const ag of agentes) {
  let vit = 0; const dias = [], linhas = [];
  for (let i = 0; i < N; i++) {
    const s = M.criar({ agente: ag, dificuldade: dif, nome: 'Teste', semente: 1000 + i * 7919 });
    M.liberar(s, origens[i % origens.length]);
    let prox = 0;
    const marcos = {};
    while (!s.fim && s.dia < 4000) {
      M.passo(s, 0.5);
      s.eventos.length = 0;
      if (s.dia >= prox) { jogar(s); prox = s.dia + 3; }
      const n = s.est.paisesInfectados;
      if (n >= 10 && !marcos.p10) { marcos.p10 = s.dia; marcos.d10 = s.est.dnaGanho; }
      if (n >= 88 && !marcos.p50) { marcos.p50 = s.dia; marcos.d50 = s.est.dnaGanho; }
      if (n >= s.lista.length && !marcos.todos) { marcos.todos = s.dia; marcos.dT = s.est.dnaGanho; }
      if (s.pesquisaIniciada && !marcos.pesq) marcos.pesq = s.dia;
      if (s.curaPronta && !marcos.cura) marcos.cura = s.dia;
    }
    if (s.fim && s.fim.vitoria) vit++;
    dias.push(s.dia);
    linhas.push(`  ${origens[i % origens.length]} ${s.fim ? (s.fim.vitoria ? 'VIT' : 'DER:' + s.fim.motivo) : 'TEMPO'} dia ${s.dia.toFixed(0)} | países ${s.est.paisesInfectados}/${s.lista.length} (10:${(marcos.p10 || 0).toFixed(0)} 88:${(marcos.p50 || 0).toFixed(0)} todos:${(marcos.todos || 0).toFixed(0)}) | pesq ${(marcos.pesq || 0).toFixed(0)} cura ${(marcos.cura || 0).toFixed(0)} (${(s.cura * 100).toFixed(0)}%) | mortos ${(s.tot.mortos / s.popTotal * 100).toFixed(0)}% | DNA @10:${marcos.d10||0} @88:${marcos.d50||0} @todos:${marcos.dT||0} fim:${s.est.dnaGanho} sobra ${s.dna} | evol ${s.est.evolucoes} | T/A/M ${s.est.viaTerra}/${s.est.viaAr}/${s.est.viaMar} | L=${s.attr.l.toFixed(0)} C=${s.attr.c.toFixed(0)} V=${s.attr.v.toFixed(0)} | limpos: ${s.lista.filter(c=>!c.jaInfectado).map(c=>c.iso).join(',')} | vivos: ${s.lista.filter(c=>c.jaInfectado&&c.pop-c.mortos>=1).slice(0,6).map(c=>c.iso+':'+Math.round(c.pop-c.mortos-c.infectados)).join(',')}`);
  }
  const media = dias.reduce((a, b) => a + b, 0) / N;
  console.log(`${dif.padEnd(7)} ${ag.padEnd(11)} vitórias ${vit}/${N} | duração média ${media.toFixed(0)} dias`);
  if (detalhe) console.log(linhas.join('\n'));
}
