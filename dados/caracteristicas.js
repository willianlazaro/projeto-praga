/* =========================================================
   CARACTERÍSTICAS — a tela de evolução é montada a partir desta tabela.
   Campos:
     ramo      transmissao | sintomas | habilidades
     custo     DNA            tam   espaço ocupado no genoma
     requer    basta possuir UMA das listadas (vazio = livre)
     efeitos   c contágio · v visibilidade · l letalidade
               terra/ar/mar  soma no multiplicador da rota
               frio/arido/rica/tropical  soma na aptidão do ambiente
               cap  espaço extra no genoma
               atraso  fração da pesquisa perdida ao evoluir (padrão em regras.js)
               pesquisa/vacina  fração de lentidão permanente na pesquisa
               vazaFronteira/vazaPorto/vazaAeroporto  quanto passa com a rota fechada
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  P.CARACTERISTICAS = [
    // ---------- TRANSMISSÃO ----------
    { id: 't_superficie', ramo: 'transmissao', nome: 'Contato de superfície', custo: 4, tam: 2, requer: [],
      desc: 'Sobrevive em maçanetas, cédulas e corrimãos.', efeitos: { c: 2, terra: 0.45 } },
    { id: 't_carga', ramo: 'transmissao', nome: 'Carga rodoviária', custo: 9, tam: 3, requer: ['t_superficie'],
      desc: 'Viaja em caminhões e trens de mercadoria.', efeitos: { c: 1, terra: 1.2 } },
    { id: 't_clandestina', ramo: 'transmissao', nome: 'Travessia clandestina', custo: 16, tam: 3, requer: ['t_carga'],
      desc: 'Fronteiras fechadas deixam de ser barreira confiável.', efeitos: { terra: 0.6, vazaFronteira: 0.4 } },
    { id: 't_aerossol', ramo: 'transmissao', nome: 'Aerossol fino', custo: 5, tam: 2, requer: [],
      desc: 'Partículas leves ficam suspensas em ambientes fechados.', efeitos: { c: 3, v: 1 } },
    { id: 't_aerossol2', ramo: 'transmissao', nome: 'Aerossol persistente', custo: 11, tam: 3, requer: ['t_aerossol'],
      desc: 'Permanece viável no ar por horas.', efeitos: { c: 4, ar: 0.75, v: 1 } },
    { id: 't_cabine', ramo: 'transmissao', nome: 'Circulação de cabine', custo: 18, tam: 3, requer: ['t_aerossol2'],
      desc: 'Atravessa filtros de aeronaves e voos de repatriação.', efeitos: { ar: 1.8, vazaAeroporto: 0.25 } },
    { id: 't_agua', ramo: 'transmissao', nome: 'Água parada', custo: 5, tam: 2, requer: [],
      desc: 'Multiplica-se em reservatórios e poças.', efeitos: { c: 2, mar: 0.6, tropical: 0.1 } },
    { id: 't_lastro', ramo: 'transmissao', nome: 'Água de lastro', custo: 10, tam: 3, requer: ['t_agua'],
      desc: 'Cruza oceanos nos tanques dos cargueiros.', efeitos: { mar: 1.5 } },
    { id: 't_casco', ramo: 'transmissao', nome: 'Biofilme de casco', custo: 17, tam: 3, requer: ['t_lastro'],
      desc: 'Chega à costa mesmo com os portos fechados.', efeitos: { mar: 1.2, vazaPorto: 0.4 } },
    { id: 't_vetores', ramo: 'transmissao', nome: 'Vetores urbanos', custo: 8, tam: 3, requer: [],
      desc: 'Insetos e roedores levam o agente de casa em casa.', efeitos: { c: 4, v: 1 } },
    { id: 't_reservatorio', ramo: 'transmissao', nome: 'Reservatório animal', custo: 15, tam: 4, requer: ['t_vetores'],
      desc: 'Rebanhos e animais silvestres mantêm o agente circulando.', efeitos: { c: 5, v: 1 } },
    { id: 't_silencioso', ramo: 'transmissao', nome: 'Portador silencioso', custo: 14, tam: 3, requer: ['t_superficie', 't_aerossol', 't_agua'],
      desc: 'Infectados transmitem sem perceber que estão doentes.', efeitos: { c: 3, v: -3 } },
    { id: 't_superdispersao', ramo: 'transmissao', nome: 'Superdispersão', custo: 24, tam: 4, requer: ['t_aerossol2', 't_reservatorio'],
      desc: 'Um único hospedeiro contamina multidões.', efeitos: { c: 7, v: 2 } },

    // ---------- SINTOMAS ----------
    { id: 's_fadiga', ramo: 'sintomas', nome: 'Fadiga', custo: 3, tam: 1, requer: [],
      desc: 'Cansaço que ninguém leva a sério.', efeitos: { c: 1, v: 1 } },
    { id: 's_suores', ramo: 'sintomas', nome: 'Suores noturnos', custo: 3, tam: 1, requer: [],
      desc: 'Roupas de cama viram meio de contágio.', efeitos: { c: 1, v: 1 } },
    { id: 's_espirros', ramo: 'sintomas', nome: 'Espirros em salva', custo: 4, tam: 2, requer: [],
      desc: 'Cada crise espalha o agente pelo ambiente.', efeitos: { c: 3, v: 1 } },
    { id: 's_lesoes', ramo: 'sintomas', nome: 'Lesões cutâneas', custo: 5, tam: 2, requer: [],
      desc: 'Marcas visíveis e contagiosas na pele.', efeitos: { c: 2, v: 3 } },
    { id: 's_febre', ramo: 'sintomas', nome: 'Febre intermitente', custo: 6, tam: 2, requer: ['s_fadiga'],
      desc: 'Vai e volta, confundindo diagnósticos.', efeitos: { c: 2, v: 2, l: 1 } },
    { id: 's_secrecao', ramo: 'sintomas', nome: 'Secreção abundante', custo: 9, tam: 2, requer: ['s_espirros'],
      desc: 'Fluidos carregados do agente.', efeitos: { c: 4, v: 2 } },
    { id: 's_ulceras', ramo: 'sintomas', nome: 'Úlceras abertas', custo: 12, tam: 3, requer: ['s_lesoes'],
      desc: 'Feridas que não cicatrizam.', efeitos: { c: 4, v: 4, l: 2 } },
    { id: 's_desidratacao', ramo: 'sintomas', nome: 'Desidratação severa', custo: 12, tam: 3, requer: ['s_suores', 's_febre'],
      desc: 'O corpo perde mais do que consegue repor.', efeitos: { v: 3, l: 4 } },
    { id: 's_confusao', ramo: 'sintomas', nome: 'Confusão mental', custo: 13, tam: 3, requer: ['s_febre'],
      desc: 'Doentes vagam e ignoram o isolamento.', efeitos: { c: 2, v: 4, l: 2 } },
    { id: 's_imuno', ramo: 'sintomas', nome: 'Imunossupressão', custo: 18, tam: 3, requer: ['s_febre', 's_ulceras'],
      desc: 'As defesas do corpo se calam.', efeitos: { c: 3, v: 2, l: 5 } },
    { id: 's_cardiaco', ramo: 'sintomas', nome: 'Arritmia fatal', custo: 22, tam: 4, requer: ['s_desidratacao', 's_confusao'],
      desc: 'O coração perde o ritmo sem aviso.', efeitos: { v: 5, l: 9 } },
    { id: 's_hemorragia', ramo: 'sintomas', nome: 'Hemorragia interna', custo: 24, tam: 4, requer: ['s_ulceras', 's_desidratacao'],
      desc: 'Vasos se rompem por dentro.', efeitos: { v: 7, l: 10 } },
    { id: 's_pulmao', ramo: 'sintomas', nome: 'Insuficiência respiratória', custo: 24, tam: 4, requer: ['s_secrecao', 's_imuno'],
      desc: 'Os pulmões deixam de dar conta.', efeitos: { c: 2, v: 6, l: 9 } },
    { id: 's_sistemico', ramo: 'sintomas', nome: 'Colapso sistêmico', custo: 36, tam: 5, requer: ['s_hemorragia', 's_pulmao', 's_cardiaco'],
      desc: 'Órgãos falham em cascata.', efeitos: { v: 10, l: 20 } },

    // ---------- HABILIDADES ----------
    { id: 'h_frio1', ramo: 'habilidades', nome: 'Capa anticongelante', custo: 8, tam: 2, requer: [],
      desc: 'Suporta invernos rigorosos.', efeitos: { frio: 0.25 } },
    { id: 'h_frio2', ramo: 'habilidades', nome: 'Metabolismo polar', custo: 16, tam: 3, requer: ['h_frio1'],
      desc: 'Prospera abaixo de zero.', efeitos: { frio: 0.3 } },
    { id: 'h_arido1', ramo: 'habilidades', nome: 'Casca dessecada', custo: 8, tam: 2, requer: [],
      desc: 'Resiste à secura dos desertos.', efeitos: { arido: 0.25 } },
    { id: 'h_arido2', ramo: 'habilidades', nome: 'Dormência no pó', custo: 15, tam: 3, requer: ['h_arido1'],
      desc: 'Viaja nas tempestades de areia.', efeitos: { arido: 0.25 } },
    { id: 'h_rica1', ramo: 'habilidades', nome: 'Tolerância a antissépticos', custo: 9, tam: 2, requer: [],
      desc: 'Higiene de país rico deixa de bastar.', efeitos: { rica: 0.2 } },
    { id: 'h_rica2', ramo: 'habilidades', nome: 'Resistência a fármacos', custo: 18, tam: 3, requer: ['h_rica1'],
      desc: 'Tratamentos comuns param de funcionar.', efeitos: { rica: 0.25, pesquisa: 0.1 } },
    { id: 'h_genoma1', ramo: 'habilidades', nome: 'Genoma expandido', custo: 10, tam: 0, requer: [],
      desc: 'Abre espaço para mais características.', efeitos: { cap: 8 } },
    { id: 'h_genoma2', ramo: 'habilidades', nome: 'Genoma redundante', custo: 20, tam: 0, requer: ['h_genoma1'],
      desc: 'Ainda mais espaço, com cópias de segurança.', efeitos: { cap: 10 } },
    { id: 'h_camuflagem', ramo: 'habilidades', nome: 'Camuflagem proteica', custo: 12, tam: 3, requer: [],
      desc: 'Exames de rotina não detectam o agente.', efeitos: { v: -5 } },
    { id: 'h_embaralha1', ramo: 'habilidades', nome: 'Embaralhamento antigênico', custo: 16, tam: 3, requer: [],
      desc: 'Muda de aparência e invalida meses de pesquisa.', efeitos: { atraso: 0.25, pesquisa: 0.1 } },
    { id: 'h_embaralha2', ramo: 'habilidades', nome: 'Embaralhamento profundo', custo: 28, tam: 4, requer: ['h_embaralha1'],
      desc: 'Reescreve a própria assinatura genética.', efeitos: { atraso: 0.35, pesquisa: 0.15 } },
    { id: 'h_mimetismo', ramo: 'habilidades', nome: 'Mimetismo vacinal', custo: 18, tam: 3, requer: [],
      desc: 'Imita o que a vacina deveria ensinar o corpo a atacar.', efeitos: { atraso: 0.1, vacina: 0.4 } }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
