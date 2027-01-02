// Números da física e da sensação de jogo. Unidades: metros, segundos, quilos.
export const FISICA = {
  passo: 1 / 120,
  gravidade: 9.81,
  bola: {
    raio: 0.12, massa: 0.43,
    quique: 0.66, atrito: 0.55,
    arrastoAr: 0.011,          // desaceleração = k * v²
    rolagem: 0.9,              // freio da grama com a bola rolando (m/s²)
    rolagemVel: 0.22,          // freio extra por velocidade (1/s)
    curva: 0.0042,             // efeito: k * (giro x velocidade)
    perdaGiro: 0.55,           // quanto do giro some por segundo
  },
  trave: { quique: 0.62 }, rede: { quique: 0.04, atrito: 0.9 },
};

export const JOGADOR = {
  raio: 0.27, altura: 1.78,
  andar: 2.6, correr: 5.6, pique: 7.9,     // velocidades
  aceleracao: 15, freio: 20, giro: 11,     // giro: rapidez com que vira o corpo
  comBola: 0.9,                            // conduzindo, corre um pouco menos
  folego: { gasto: 0.17, recupera: 0.11, recuperaParado: 0.2, minimo: 0.15 },
};

export const CONTROLE = {
  alcance: 0.95,                 // distância do pé para tocar a bola
  alturaMax: 0.75,               // acima disso não domina
  intervalo: { andar: 0.3, correr: 0.44, pique: 0.56 },      // tempo entre toques
  adianta: { andar: 0.44, correr: 0.56, pique: 0.76 },       // distância da bola no próximo toque
  freioToque: 5.5,               // toque curto: a bola segura na grama e espera o pé (m/s²)
  dominioMax: 13,                // bola mais rápida que isso espirra
  aposChute: 0.45,               // tempo sem poder tocar de novo
};

export const CHUTE = {
  carga: 0.85,                   // segundos até a força máxima
  minima: 13, maxima: 31,
  contato: 0.17, duracao: 0.52,  // animação: quando o pé acerta a bola / total
  elevacao: [0.05, 0.235],         // ângulo de subida com pouca/muita força (rad)
  erro: 0.075,                   // desvio (rad) com força máxima
  ajudaMira: 0.94,               // 0 = direção pura, 1 = sempre no gol
  efeito: 30,                    // giro lateral (rad/s)
};

export const PASSE = {
  carga: 0.6, contato: 0.13, duracao: 0.36,
  minima: 7.5, maxima: 19,
  cone: 0.62,                    // ângulo em que procura um companheiro (rad)
  chegada: 5.2,                  // velocidade desejada ao chegar no companheiro
};
