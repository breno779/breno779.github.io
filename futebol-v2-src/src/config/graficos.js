// Níveis gráficos. "modelo" escolhe o nível de detalhe do jogador em jogador.glb.
export const GRAFICOS = {
  baixo: { nome: 'Baixo', pixels: 1.25, antialias: true, sombra: 1024, areaSombra: 20, sombraNoJogador: false, modelo: 'baixo', texturaJogador: 512, torcida: 350, grama: 0, arvores: 40, anisotropia: 2, normalGrama: false },
  medio: { nome: 'Médio', pixels: 1.5, antialias: true, sombra: 2048, areaSombra: 24, sombraNoJogador: true, modelo: 'alto', texturaJogador: 1024, torcida: 1000, grama: 5000, arvores: 90, anisotropia: 8, normalGrama: true },
  alto: { nome: 'Alto', pixels: 2, antialias: true, sombra: 4096, areaSombra: 30, sombraNoJogador: true, modelo: 'alto', texturaJogador: 1024, torcida: 2200, grama: 16000, arvores: 160, anisotropia: 16, normalGrama: true },
};
