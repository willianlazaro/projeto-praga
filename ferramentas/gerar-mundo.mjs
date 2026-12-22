// Gera dados/mundo.js e dados/mundo.geo.js a partir do Natural Earth (domínio público).
// Uso: node ferramentas/gerar-mundo.mjs <ne_110m_admin_0_countries.geojson> <ne_110m_populated_places.geojson>
// Fontes: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const paisesNE = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const lugaresNE = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));

const EXCLUIR = new Set(['ATA', 'ATF']);

// Nomes em pt-BR onde a fonte vem em pt-PT ou longa demais
const NOMES = {
  KEN: 'Quênia', IRN: 'Irã', VNM: 'Vietnã', POL: 'Polônia', ROU: 'Romênia', MDG: 'Madagascar',
  LVA: 'Letônia', EST: 'Estônia', ARM: 'Armênia', YEM: 'Iêmen', SVN: 'Eslovênia', NCL: 'Nova Caledônia',
  MKD: 'Macedônia do Norte', BEN: 'Benin', SAH: 'Saara Ocidental', IRL: 'Irlanda', CZE: 'Tchéquia',
  CYN: 'Chipre do Norte', DJI: 'Djibuti', TKM: 'Turcomenistão', MWI: 'Malaui', MMR: 'Mianmar',
  COG: 'Congo', COD: 'RD Congo', USA: 'EUA', BLR: 'Belarus', FLK: 'Ilhas Malvinas', TTO: 'Trinidad e Tobago'
};

const FRIO = new Set('CAN RUS GRL NOR SWE FIN ISL MNG KAZ EST LVA LTU BLR FLK KGZ TJK'.split(' '));
const ARIDO = new Set('SAH MRT MLI NER TCD SDN DZA LBY EGY TUN MAR SAU YEM OMN ARE QAT KWT IRQ JOR PSX SYR IRN AFG PAK TKM UZB NAM BWA AUS SOM SOL DJI ERI'.split(' '));

// Hubs originais do projeto (mantidos) + portos adicionais
const HUBS_FIXOS = [
  ['BRA','aeroporto','Brasília',-15.8697,-47.9208], ['BRA','porto','Salvador',-12.9228,-38.5122], ['BRA','porto','Santos',-23.98,-46.30],
  ['MEX','aeroporto','Cidade do México',19.4326,-99.1332], ['MEX','porto','Veracruz',19.1738,-96.1342],
  ['CAN','aeroporto','Ottawa',45.4215,-75.6972], ['CAN','porto','Vancouver',49.2827,-123.1207],
  ['ARG','aeroporto','Buenos Aires',-34.6037,-58.3816], ['ARG','porto','Mar del Plata',-38.0055,-57.5426],
  ['PER','aeroporto','Lima',-12.0464,-77.0428], ['PER','porto','Callao',-12.0566,-77.1491],
  ['COL','aeroporto','Bogotá',4.7110,-74.0721], ['COL','porto','Cartagena',10.3910,-75.4794],
  ['ZAF','aeroporto','Joanesburgo',-26.1367,28.2411], ['ZAF','porto','Cidade do Cabo',-33.9189,18.4233],
  ['MAR','aeroporto','Rabat',33.9716,-6.8498], ['MAR','porto','Casablanca',33.5731,-7.5898],
  ['EGY','aeroporto','Cairo',30.1219,31.4056], ['EGY','porto','Alexandria',31.2001,29.9187],
  ['ESP','aeroporto','Madri',40.4839,-3.5680], ['ESP','porto','Barcelona',41.3851,2.1734],
  ['FRA','aeroporto','Paris',49.0097,2.5479], ['FRA','porto','Marselha',43.2965,5.3698],
  ['SAU','aeroporto','Riad',24.9576,46.6988], ['SAU','porto','Jidá',21.4858,39.1925],
  ['IND','aeroporto','Nova Déli',28.5562,77.1000], ['IND','porto','Mumbai',18.9220,72.8347],
  ['FIN','aeroporto','Helsinque',60.3172,24.9633], ['FIN','porto','Helsinque',60.1600,24.9600],
  ['JPN','aeroporto','Tóquio',35.5494,139.7798], ['JPN','porto','Yokohama',35.4437,139.6380],
  ['AUS','aeroporto','Camberra',-35.3050,149.1934], ['AUS','porto','Sydney',-33.8688,151.2093],
  ['NZL','aeroporto','Wellington',-41.3276,174.8076], ['NZL','porto','Auckland',-36.8485,174.7633],
  ['TUR','aeroporto','Ancara',40.1281,32.9951], ['TUR','porto','Istambul',41.0082,28.9784],
  ['GBR','aeroporto','Londres',51.4700,-0.4543], ['GBR','porto','Southampton',50.90,-1.40],
  ['RUS','aeroporto','Moscou',55.7558,37.6173], ['RUS','porto','São Petersburgo',59.93,30.25], ['RUS','porto','Vladivostok',43.11,131.88],
  ['USA','aeroporto','Washington',38.8512,-77.0402], ['USA','porto','Nova York',40.67,-74.04], ['USA','porto','Los Angeles',33.74,-118.26],
  ['GRL','porto','Nuuk',64.1750,-51.7389], ['MDG','porto','Toamasina',-18.1492,49.4023],
  ['CHE','aeroporto','Berna',46.9128,7.4984],
  ['CHN','porto','Xangai',31.23,121.47], ['CHN','porto','Shenzhen',22.50,113.90], ['NLD','porto','Roterdã',51.95,4.14],
  ['DEU','porto','Hamburgo',53.54,9.98], ['NGA','porto','Lagos',6.44,3.39], ['KEN','porto','Mombaça',-4.05,39.67],
  ['ARE','porto','Dubai',25.01,55.06], ['PAK','porto','Karachi',24.84,66.98], ['LKA','porto','Colombo',6.95,79.85],
  ['KOR','porto','Busan',35.10,129.04], ['PHL','porto','Manila',14.59,120.96], ['IDN','porto','Jacarta',-6.10,106.88],
  ['THA','porto','Laem Chabang',13.08,100.88], ['VNM','porto','Ho Chi Minh',10.77,106.71], ['ITA','porto','Gênova',44.41,8.93],
  ['GRC','porto','Pireu',37.94,23.64], ['PRT','porto','Lisboa',38.70,-9.16], ['CHL','porto','Valparaíso',-33.03,-71.63],
  ['ECU','porto','Guayaquil',-2.28,-79.91], ['PAN','porto','Colón',9.36,-79.90], ['CUB','porto','Havana',23.13,-82.35],
  ['SEN','porto','Dacar',14.68,-17.43], ['CIV','porto','Abidjã',5.29,-4.02], ['AGO','porto','Luanda',-8.80,13.24],
  ['TZA','porto','Dar es Salaam',-6.82,39.29], ['MOZ','porto','Maputo',-25.97,32.57], ['PNG','porto','Port Moresby',-9.48,147.15],
  ['ISL','porto','Reykjavík',64.15,-21.94], ['NOR','porto','Oslo',59.90,10.74], ['SWE','porto','Gotemburgo',57.69,11.90],
  ['POL','porto','Gdansk',54.40,18.67], ['UKR','porto','Odessa',46.49,30.74], ['BGD','porto','Chittagong',22.31,91.80],
  ['MMR','porto','Yangon',16.77,96.17], ['TWN','porto','Kaohsiung',22.61,120.28], ['MYS','porto','Port Klang',3.00,101.39],
  ['IRN','porto','Bandar Abbas',27.14,56.21], ['VEN','porto','La Guaira',10.60,-66.93], ['URY','porto','Montevidéu',-34.90,-56.21],
  ['DZA','porto','Argel',36.77,3.07], ['GHA','porto','Tema',5.63,0.01], ['DNK','porto','Copenhague',55.69,12.60],
  ['BEL','porto','Antuérpia',51.27,4.34], ['IRL','porto','Dublin',53.35,-6.20], ['JAM','porto','Kingston',17.97,-76.80],
  ['DOM','porto','Santo Domingo',18.46,-69.88], ['SOM','porto','Mogadíscio',2.03,45.35], ['YEM','porto','Áden',12.79,45.02],
  ['OMN','porto','Mascate',23.63,58.57], ['ISR','porto','Haifa',32.82,35.00], ['LBY','porto','Trípoli',32.90,13.19],
  ['TUN','porto','Túnis',36.81,10.30], ['CYP','porto','Limassol',34.67,33.04]
];
const SEM_AEROPORTO_AUTO = new Set(['GRL', 'MDG']); // escolha original do projeto: só porto
const SEM_FRONTEIRA = [['BRA','FRA'], ['SUR','FRA']]; // Guiana Francesa não conta como fronteira com a França

const arred = (n, c) => Math.round(n * 10 ** c) / 10 ** c;

const paises = {};
const feicoes = [];
const vertices = new Map(); // "x,y" -> Set(iso)

function aneis(geom) {
  return geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
}

for (const f of paisesNE.features) {
  const p = f.properties;
  const iso = p.ADM0_A3;
  if (EXCLUIR.has(iso)) continue;

  const lat = p.LABEL_Y, lng = p.LABEL_X;
  let clima = 'temperado';
  if (FRIO.has(iso)) clima = 'frio';
  else if (ARIDO.has(iso)) clima = 'arido';
  else if (Math.abs(lat) < 23.5) clima = 'tropical';

  const renda = p.INCOME_GRP[0] <= '2' ? 'alta' : (p.INCOME_GRP[0] <= '4' ? 'media' : 'baixa');

  paises[iso] = {
    nome: NOMES[iso] || p.NAME_PT,
    pop: Math.max(1000, Math.round(p.POP_EST)),
    clima, renda,
    lat: arred(lat, 2), lng: arred(lng, 2),
    vizinhos: [], hubs: []
  };

  // geometria simplificada (2 casas) + índice de vértices para achar fronteiras
  const poligonos = aneis(f.geometry).map(pol => pol.map(anel => {
    const saida = [];
    for (const [x, y] of anel) {
      const chave = arred(x, 3) + ',' + arred(y, 3);
      if (!vertices.has(chave)) vertices.set(chave, new Set());
      vertices.get(chave).add(iso);
      const pt = [arred(x, 2), arred(y, 2)];
      const ult = saida[saida.length - 1];
      if (!ult || ult[0] !== pt[0] || ult[1] !== pt[1]) saida.push(pt);
    }
    return saida;
  }).filter(a => a.length >= 4));
  feicoes.push({ type: 'Feature', id: iso, properties: {}, geometry: { type: 'MultiPolygon', coordinates: poligonos.filter(pl => pl.length) } });
}

// Fronteiras: países que compartilham pelo menos 2 vértices
const compart = new Map();
for (const conj of vertices.values()) {
  if (conj.size < 2) continue;
  const l = [...conj];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const k = [l[i], l[j]].sort().join('-');
    compart.set(k, (compart.get(k) || 0) + 1);
  }
}
const proibidas = new Set(SEM_FRONTEIRA.map(par => par.slice().sort().join('-')));
for (const [k, n] of compart) {
  if (n < 2 || proibidas.has(k)) continue;
  const [a, b] = k.split('-');
  paises[a].vizinhos.push(b); paises[b].vizinhos.push(a);
}

// Hubs
for (const [iso, tipo, cidade, lat, lng] of HUBS_FIXOS) {
  if (!paises[iso]) throw new Error('hub em país inexistente: ' + iso);
  paises[iso].hubs.push({ tipo, cidade, lat, lng });
}
const capitais = {};
for (const f of lugaresNE.features) {
  const p = f.properties;
  if (!/^Admin-0 capital/.test(p.FEATURECLA)) continue;
  if (capitais[p.ADM0_A3] && p.FEATURECLA !== 'Admin-0 capital') continue;
  capitais[p.ADM0_A3] = { cidade: p.NAME_PT || p.NAME, lat: arred(p.LATITUDE, 3), lng: arred(p.LONGITUDE, 3) };
}
for (const [iso, c] of Object.entries(paises)) {
  const temAero = c.hubs.some(h => h.tipo === 'aeroporto');
  const cap = capitais[iso];
  const ilha = c.vizinhos.length === 0;
  if (!temAero && cap && !SEM_AEROPORTO_AUTO.has(iso) && (c.pop >= 4e6 || c.renda === 'alta') && !ilha) {
    c.hubs.push({ tipo: 'aeroporto', ...cap });
  }
  // ilhas sem nenhum hub ganham um porto na capital (ou no centro) para não ficarem inalcançáveis
  if (ilha && c.hubs.length === 0) {
    c.hubs.push({ tipo: 'porto', ...(cap || { cidade: c.nome, lat: c.lat, lng: c.lng }) });
  }
  // ilhas grandes ou ricas também recebem aeroporto
  if (ilha && cap && !SEM_AEROPORTO_AUTO.has(iso) && !c.hubs.some(h => h.tipo === 'aeroporto') && (c.pop >= 4e6 || c.renda === 'alta')) {
    c.hubs.push({ tipo: 'aeroporto', cidade: cap.cidade, lat: cap.lat + 0.25, lng: cap.lng + 0.25 });
  }
  c.vizinhos.sort();
}

// Confere se todo bloco de terra isolado tem pelo menos um porto ou aeroporto
{
  const visto = new Set();
  for (const iso of Object.keys(paises)) {
    if (visto.has(iso)) continue;
    const bloco = []; const fila = [iso]; visto.add(iso);
    while (fila.length) { const x = fila.pop(); bloco.push(x); for (const v of paises[x].vizinhos) if (!visto.has(v)) { visto.add(v); fila.push(v); } }
    const temPorto = bloco.some(x => paises[x].hubs.some(h => h.tipo === 'porto'));
    if (!temPorto && bloco.length < 20) console.log('AVISO: bloco sem porto:', bloco.join(','));
  }
}

const cab = '// ARQUIVO GERADO por ferramentas/gerar-mundo.mjs — não edite à mão.\n// Base: Natural Earth 1:110m (domínio público).\n';
const envolve = (chave, obj) => `${cab}(function (raiz) { (raiz.PRAGA = raiz.PRAGA || {}).${chave} = ${JSON.stringify(obj)}; })(typeof window !== 'undefined' ? window : globalThis);\n`;
fs.writeFileSync(path.join(raiz, 'dados/mundo.js'), envolve('MUNDO', paises));
fs.writeFileSync(path.join(raiz, 'dados/mundo.geo.js'), envolve('GEO', { type: 'FeatureCollection', features: feicoes }));

// Relatório
const lista = Object.entries(paises);
const total = lista.reduce((s, [, c]) => s + c.pop, 0);
console.log('países:', lista.length, '| população:', total.toLocaleString('pt-BR'));
console.log('aeroportos:', lista.filter(([, c]) => c.hubs.some(h => h.tipo === 'aeroporto')).length, '| portos:', lista.filter(([, c]) => c.hubs.some(h => h.tipo === 'porto')).length);
console.log('sem hub e sem vizinho:', lista.filter(([, c]) => !c.hubs.length && !c.vizinhos.length).map(([i]) => i).join(',') || 'nenhum');
for (const i of ['BRA', 'FRA', 'USA', 'RUS', 'GBR', 'IND', 'ZAF', 'CYP', 'IDN']) console.log(i, paises[i].nome, paises[i].clima, paises[i].renda, '→', paises[i].vizinhos.join(' '), '|', paises[i].hubs.map(h => h.tipo[0] + ':' + h.cidade).join(', '));
const cont = {}; lista.forEach(([, c]) => { cont[c.clima + '/' + c.renda] = (cont[c.clima + '/' + c.renda] || 0) + 1; }); console.log(cont);
