// Seleções. Para criar outro time, copie um bloco: uniforme e elenco vêm daqui.
// Nomes fictícios. Atributos de 0 a 100; a soma dos times deve ficar equilibrada.
// pele: cor da pele; cabelo: cor do cabelo.
export const TIMES = {
  brasil: {
    nome: 'Brasil', sigla: 'BRA',
    bandeira: 'brasil',
    atributos: { velocidade: 86, drible: 87, passe: 78, marcacao: 74, chute: 81 },
    uniforme: {
      camisa: { base: '#f7d417', estampa: 'lisa', detalhe: '#0b8a43', numero: '#0b6b38' },
      calcao: { base: '#1d4fb0', detalhe: '#ffffff' }, meiao: { base: '#f4f4f2', detalhe: '#0b8a43' }, chuteira: '#16181c',
    },
    goleiro: { camisa: { base: '#2f3742', estampa: 'lisa', detalhe: '#9fe870', numero: '#ffffff' }, calcao: { base: '#2f3742', detalhe: '#9fe870' }, meiao: { base: '#2f3742', detalhe: '#9fe870' }, chuteira: '#f2f2f2' },
    elenco: [
      { nome: 'Tadeu Rocha', numero: 1, posicao: 'GOL', pele: '#c68f68', cabelo: '#1d1512' },
      { nome: 'Juca Meireles', numero: 4, posicao: 'DEF', pele: '#7a4a30', cabelo: '#120d0b' },
      { nome: 'Caíque Brandão', numero: 8, posicao: 'MEI', pele: '#a86f4a', cabelo: '#17100d' },
      { nome: 'Dudu Sampaio', numero: 11, posicao: 'ALA', pele: '#5f3a27', cabelo: '#0e0a09' },
      { nome: 'Léo Tavares', numero: 10, posicao: 'ATA', pele: '#b9805a', cabelo: '#1d1411' },
    ],
  },
  argentina: {
    nome: 'Argentina', sigla: 'ARG',
    bandeira: 'argentina',
    atributos: { velocidade: 79, drible: 79, passe: 86, marcacao: 82, chute: 80 },
    uniforme: {
      camisa: { base: '#f6f8fa', estampa: 'listras', listra: '#74b9e7', detalhe: '#1b1f27', numero: '#1b1f27' },
      calcao: { base: '#17191e', detalhe: '#ffffff' }, meiao: { base: '#f4f4f2', detalhe: '#74b9e7' }, chuteira: '#e8e8e8',
    },
    goleiro: { camisa: { base: '#d9622b', estampa: 'lisa', detalhe: '#1b1f27', numero: '#ffffff' }, calcao: { base: '#d9622b', detalhe: '#1b1f27' }, meiao: { base: '#d9622b', detalhe: '#1b1f27' }, chuteira: '#1b1f27' },
    elenco: [
      { nome: 'Bruno Salvatierra', numero: 1, posicao: 'GOL', pele: '#dba883', cabelo: '#2b1d14' },
      { nome: 'Nahuel Ibarra', numero: 2, posicao: 'DEF', pele: '#cf9a74', cabelo: '#1c1410' },
      { nome: 'Facundo Lerma', numero: 5, posicao: 'MEI', pele: '#dcae8b', cabelo: '#3b2717' },
      { nome: 'Ciro Benedetto', numero: 7, posicao: 'ALA', pele: '#c48d66', cabelo: '#17110e' },
      { nome: 'Thiago Arrieta', numero: 9, posicao: 'ATA', pele: '#d8a680', cabelo: '#4a311c' },
    ],
  },
};
