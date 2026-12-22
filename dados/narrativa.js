/* =========================================================
   NARRATIVA — modo história, rede social e momentos marcados.
   Só textos e condições; a interface é quem mostra.
========================================================= */
(function (raiz) {
  const P = raiz.PRAGA = raiz.PRAGA || {};

  /* MODO HISTÓRIA. objetivo.teste(s) recebe o estado do motor a cada dia; quando devolve true, o capítulo termina.
     Se "vencer" for true, o objetivo é a própria vitória (extinção). */
  P.HISTORIA = [
    { id: 'c1', titulo: 'I. O ensaio', agente: 'Bactéria', dificuldade: 'Casual',
      intro: ['O parecer chegou numa sexta-feira: “alarmista, sem base”. Seu modelo de pandemia, dez anos de trabalho, virou piada num programa de auditório antes do fim de semana.',
              'Na segunda, o laboratório estava vazio. Verba cortada. Ninguém pediu as chaves do freezer.',
              'Você só quer saber uma coisa: o modelo estava certo?'],
      objetivo: { desc: 'Leve o agente a 25 países.', teste: s => s.est.paisesInfectados >= 25, progresso: s => `${s.est.paisesInfectados} / 25 países` },
      epilogo: 'Vinte e cinco países em silêncio. O modelo estava certo, e ninguém leu.' },
    { id: 'c2', titulo: 'II. Abaixo do radar', agente: 'Bactéria', dificuldade: 'Casual',
      intro: ['Eles só olham para o que mata. Foi isso que os relatórios sempre disseram, e foi isso que sempre ignoraram.',
              'Um agente que não mata não existe para as planilhas da saúde pública. Pode estar em todo lugar.',
              'Prove.'],
      objetivo: { desc: 'Chegue a 500 milhões de infectados antes da primeira morte.', teste: s => s.tot.infectados >= 5e8 && s.est.primeiraMorte === null,
        falhou: s => s.est.primeiraMorte !== null, progresso: s => `${Math.round(s.tot.infectados / 1e6)} / 500 milhões, ${s.est.primeiraMorte === null ? 'nenhuma morte' : 'houve morte'}` },
      epilogo: 'Meio bilhão de pessoas carregam sua criação e nenhuma manchete falou disso. Eles realmente só olham para o que mata.' },
    { id: 'c3', titulo: 'III. Nenhum porto seguro', agente: 'Vírus', dificuldade: 'Normal',
      intro: ['“Fechem as fronteiras e esperem passar.” O ministro repetiu a frase três vezes na coletiva, a mesma que você ouviu em cada reunião de emergência da sua carreira.',
              'Ilhas, montanhas, desertos: sempre existe um lugar que se acha longe demais.',
              'Não existe.'],
      objetivo: { desc: 'Infecte todos os países do mapa.', teste: s => s.est.paisesInfectados >= s.lista.length, progresso: s => `${s.est.paisesInfectados} / ${s.lista.length} países` },
      epilogo: 'O último país limpo deixou de ser. Longe demais nunca foi uma distância; era só uma esperança.' },
    { id: 'c4', titulo: 'IV. Os antigos colegas', agente: 'Fungo', dificuldade: 'Normal',
      intro: ['Você reconhece os nomes no comunicado da força-tarefa. Dividiu bancada com metade deles.',
              'São bons. Com tempo e um laboratório de pé, eles chegam lá.',
              'Então que não tenham nem um, nem outro.'],
      objetivo: { desc: 'Faça o laboratório que lidera a pesquisa deixar de funcionar.', teste: s => s.est.trocasLider >= 1, progresso: s => s.lider ? `Líder: ${s.paises[s.lider].nome}` : 'Pesquisa ainda não começou' },
      epilogo: 'As luzes do instituto se apagaram num domingo. Alguém, em outro continente, herdou cadernos pela metade.' },
    { id: 'c5', titulo: 'V. A tese', agente: 'Bactéria', dificuldade: 'Normal', vencer: true,
      intro: ['Não há mais banca para convencer, nem revista para publicar.',
              'Resta a demonstração.'],
      objetivo: { desc: 'Extinga a humanidade.', teste: s => false, progresso: s => `${((s.tot.mortos / s.popTotal) * 100).toFixed(1)}% da humanidade` },
      epilogo: 'O mundo ficou do jeito que os gráficos previam. Você tinha razão. Não sobrou ninguém para dizer isso em voz alta.' }
  ];

  /* REDE SOCIAL: posts por nível de ameaça (0 mínimo ... 4 crítico). {praga} e {pais} são trocados na hora. */
  P.REDE = [
    [ // 0: ninguém sabe
      ['@cafe_sem_acucar', 'acordei com uma tosse estranha, deve ser o ar-condicionado do escritório'],
      ['@dona.marlene', 'Minha neta diz que na escola dela faltou metade da turma. Virose, né. Sempre é.'],
      ['@treinohoje', 'dia 3 de gripe e ainda bati o treino 💪 frescura não'],
      ['@farmacia_popular', 'Promoção de vitamina C até sexta!'],
      ['@joaopedro_adv', 'alguém mais com o corpo mole essa semana ou sou só eu'],
      ['@plantao_noturno', 'Pronto-socorro cheio de novo. Nada grave, só muita gente.']
    ],
    [ // 1: boatos
      ['@enf.carla', 'não posso falar muito mas tem coisa estranha chegando no hospital {pais}'],
      ['@verdade_oculta', 'ESTÃO ESCONDENDO. Meu primo trabalha no aeroporto e viu gente de macacão branco.'],
      ['@drpaulo_infecto', 'Calma, pessoal. Casos atípicos aparecem todo ano. Sem pânico.'],
      ['@mae_de_tres', 'a escola mandou bilhete pedindo álcool em gel. em gel! o que eles sabem?'],
      ['@ceticoprofissional', 'toda semana inventam uma doença nova pra vender remédio'],
      ['@noticias24h', 'OMS confirma que “acompanha a situação”. Não disse qual situação.']
    ],
    [ // 2: negação e disputa
      ['@senador_real', 'Não vamos parar a economia por causa de uma gripezinha chamada {praga}.'],
      ['@ceticoprofissional', '{praga} não existe. Mostrem UM caso que não seja ator pago.'],
      ['@drpaulo_infecto', 'Retiro o que disse semana passada. Isso não é atípico, é novo. Cuidem-se.'],
      ['@enf.carla', 'dobrei plantão de novo. acabou máscara no meu andar.'],
      ['@mercadolivre_fake', 'CHÁ que CURA {praga} em 3 dias!!! link na bio'],
      ['@viajante_ana', 'meu voo {pais} foi cancelado e ninguém explica nada'],
      ['@prof.helena', 'Publicamos esse cenário há dez anos. Fomos chamados de alarmistas.']
    ],
    [ // 3: pânico
      ['@mae_de_tres', 'supermercado vazio. VAZIO. peguei o que deu'],
      ['@senador_real', 'Sempre defendi medidas duras contra {praga}.'],
      ['@enf.carla', 'perdemos três colegas essa semana. não estou bem.'],
      ['@cafe_sem_acucar', 'lembram quando eu achei que era o ar-condicionado'],
      ['@ceticoprofissional', 'ok. meu pai está internado. eu estava errado.'],
      ['@joaopedro_adv', 'fecharam a divisa. minha mãe está do outro lado.'],
      ['@noticias24h', 'Governo {pais} pede que a população não saia de casa.']
    ],
    [ // 4: colapso
      ['@enf.carla', 'não tem mais plantão. não tem mais hospital.'],
      ['@dona.marlene', 'Se alguém do prédio 4 estiver lendo: ainda tenho água.'],
      ['@noticias24h', 'Esta é uma transmissão automática. Nossa redação não responde.'],
      ['@prof.helena', 'Estava tudo no artigo. Página 14.'],
      ['@viajante_ana', 'alguém {pais}? qualquer pessoa?'],
      ['@treinohoje', 'faz seis dias que não vejo ninguém na rua'],
      ['@cafe_sem_acucar', '.']
    ]
  ];

  /* MOMENTOS: título e subtítulo das pausas dramáticas. {pais} e {praga} são trocados na hora. */
  P.MOMENTOS = {
    segundoPais:   ['FORA DE CONTROLE', '{praga} cruzou a primeira fronteira: {pais}'],
    primeiraMorte: ['PRIMEIRA MORTE', '{pais} registra a primeira vítima de {praga}'],
    descoberta:    ['VOCÊ FOI NOTADO', 'Laboratórios começam a procurar uma cura'],
    cura50:        ['CURA EM 50%', 'Metade do caminho para apagar {praga}'],
    todosPaises:   ['NENHUM PAÍS LIMPO', '{praga} está em todos os países do mapa'],
    vacina:        ['VACINA LIBERADA', 'Quem ainda está saudável começa a ser protegido'],
    curaPronta:    ['CURA APROVADA', 'A distribuição mundial começou'],
    critico:       ['AMEAÇA EXISTENCIAL', 'O mundo inteiro se volta contra {praga}'],
    liderCaiu:     ['LABORATÓRIO-LÍDER CAIU', 'A pesquisa muda de mãos e perde terreno'],
    combo:         ['COMBINAÇÃO DESCOBERTA', '{pais}'],
    objetivo:      ['OBJETIVO CUMPRIDO', '{pais}']
  };
})(typeof window !== 'undefined' ? window : globalThis);
