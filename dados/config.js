/* =========================================================
   CONFIGURAÇÃO DO SITE (não é equilíbrio de jogo)
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.CONFIG = {
    // Mapa de fundo:
    //   'auto'    usa a CARTO se houver chave abaixo; senão, o Dark Gray Canvas da Esri (não pede chave).
    //             Se o fornecedor falhar, o jogo desenha os países por conta própria.
    //   'nenhum'  nunca carrega mapa de terceiros.
    fundo: 'auto',

    // Opcional: chave gratuita da CARTO (https://carto.com/basemaps/apikey) para o estilo "Dark Matter" original.
    chaveCarto: ''
  };
})(typeof window !== 'undefined' ? window : globalThis);
