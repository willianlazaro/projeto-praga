# Praga

Jogo de estratégia para navegador: você cria um agente patogênico e tenta extinguir a humanidade antes que a cura fique pronta.

Não precisa de build. Abra `index.html` num servidor estático qualquer (Vercel, GitHub Pages ou `python3 -m http.server`).

## Estrutura

| Caminho | O que é |
|---|---|
| `index.html` | Telas e painéis |
| `css/praga.css` | Estilos: tokens de cor, tipografia e espaçamento no topo; regras de telas pequenas no fim |
| `fontes/` | Inter e Outfit (as mesmas dos apps Pacer, Onboarding e Relaxe na Bica), servidas localmente |
| `js/motor.js` | Simulação (sem DOM; roda também no Node) |
| `js/interface.js` | Mapa, HUD, evolução, relatórios, fim de jogo |
| `js/efeitos.js` | Camada de desenho sobre o mapa: rotas animadas, focos dentro dos países, noite e luzes das cidades |
| `js/telas.js` | Momentos marcados, rede social, gráficos, replay, cartão de resultado, evolução em rede, modo história, salvar |
| `js/som.js` | Efeitos sonoros sintetizados e camada grave que acompanha a ameaça |
| `js/progresso.js` | Conquistas, desbloqueios e recordes (localStorage) |
| `dados/regras.js` | **Todos os números de equilíbrio**: dificuldades, agentes, ameaça, cura, DNA |
| `dados/caracteristicas.js` | Tabela de transmissões, sintomas e habilidades |
| `dados/perfis.js` · `cenarios.js` · `conquistas.js` | Perfis do cientista, Cenário da Semana, conquistas |
| `dados/mundovivo.js` | Medidas de governo, eventos mundiais, laboratórios e combinações de características |
| `dados/narrativa.js` | Capítulos do modo história, posts da rede social e textos dos momentos marcados |
| `dados/mundo.js` · `mundo.geo.js` | 175 países (população, clima, renda, fronteiras, portos, aeroportos) e polígonos do mapa. **Gerados**, não edite à mão |
| `ferramentas/gerar-mundo.mjs` | Gera os dois arquivos acima a partir do Natural Earth |
| `ferramentas/simular.mjs` | Joga partidas automáticas para conferir o equilíbrio |

## Balancear

Edite `dados/regras.js` ou `dados/caracteristicas.js` e rode:

```
node ferramentas/simular.mjs 12            # 12 partidas por agente e dificuldade
node ferramentas/simular.mjs 6 Normal Vírus --detalhe
```

O jogador automático é simples (espalha, adapta, depois mata), então trate as taxas de vitória como comparação entre versões, não como a dificuldade real para uma pessoa.

## Regenerar o mundo

Baixe `ne_110m_admin_0_countries.geojson` e `ne_110m_populated_places.geojson` de
https://github.com/nvkelso/natural-earth-vector/tree/master/geojson e rode:

```
node ferramentas/gerar-mundo.mjs caminho/countries.geojson caminho/places.geojson
```

Portos extras, nomes em pt-BR e listas de clima ficam no topo do script.

## Créditos de dados

Fronteiras, populações e capitais: Natural Earth (domínio público). Mapa de fundo: Esri World Dark Gray Canvas (Esri, HERE, Garmin, © OpenStreetMap), configurável em `dados/config.js`.
