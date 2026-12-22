/* =========================================================
   CONFIGURAÇÃO DO SITE (não é equilíbrio de jogo)
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.CONFIG = {
    // Mapa de fundo "Dark Matter" da CARTO. Desde 2026 a CARTO exige uma chave gratuita:
    // peça em https://carto.com/basemaps/apikey e cole aqui entre as aspas.
    // Vazio = o jogo desenha o próprio mapa, sem depender de ninguém.
    chaveCarto: ''
  };
})(typeof window !== 'undefined' ? window : globalThis);
