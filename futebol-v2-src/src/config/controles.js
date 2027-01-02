// Teclas (KeyboardEvent.code) e botões do controle (mapeamento padrão do navegador; PS5: 0=✕ 1=○ 7=R2 9=Options).
export const TECLAS = {
  cima: ['KeyW', 'ArrowUp'], baixo: ['KeyS', 'ArrowDown'], esquerda: ['KeyA', 'ArrowLeft'], direita: ['KeyD', 'ArrowRight'],
  pique: ['ShiftLeft', 'ShiftRight'], passe: ['KeyJ'], chute: ['KeyK', 'Space'], repor: ['KeyR'], pausa: ['Escape', 'KeyP'],
};
export const PS5 = { passe: [0], chute: [1], pique: [7, 5], repor: [3], pausa: [9], cima: [12], baixo: [13], esquerda: [14], direita: [15] };
export const ZONA_MORTA = 0.18;
