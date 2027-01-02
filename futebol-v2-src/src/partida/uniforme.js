// Desenha o uniforme inteiro (camisa, calção, meião, chuteira, pele e cabelo) em uma só textura.
// O mapa de regiões é o mesmo de ferramentas/monta_jogador.py (atlas 1024x1024).
import * as THREE from 'three';

function camisa(c, k, numero) {
  c.fillStyle = k.base; c.fillRect(0, 0, 1024, 640);
  if (k.estampa === 'listras') {
    c.fillStyle = k.listra;
    const n = 14, l = 1024 / n;                        // listra branca centrada no peito e nas costas
    for (let i = 0; i < n; i++) if (i % 2) c.fillRect(i * l + 256 % l - l / 2, 0, l, 512);
    for (let x = 0; x < 1024; x += 512) for (let i = 0; i < 7; i += 2) c.fillRect(x + 20 + i * 72, 512, 72, 128);
  }
  // gola, barra e punhos
  c.fillStyle = k.detalhe;
  c.fillRect(0, 0, 1024, 40); c.fillRect(0, 505, 1024, 7); c.fillRect(0, 628, 1024, 12);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = k.numero;
  c.lineJoin = 'round'; c.strokeStyle = k.estampa === 'listras' ? '#ffffff' : k.base;
  const num = (x, y, t) => { c.font = `900 ${t}px "Arial Narrow", Arial, sans-serif`; c.lineWidth = t * .16; c.strokeText(numero, x, y); c.fillText(numero, x, y); };
  num(768, 285, 200); num(256, 265, 84);
}

export function texturaUniforme(kit, atleta, tamanho = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = tamanho;
  const c = cv.getContext('2d'); c.scale(tamanho / 1024, tamanho / 1024);
  camisa(c, kit.camisa, atleta.numero);
  c.fillStyle = kit.calcao.base; c.fillRect(0, 640, 1024, 128);
  c.fillStyle = kit.calcao.detalhe; c.fillRect(244, 640, 24, 128); c.fillRect(756, 640, 24, 128);
  c.fillStyle = kit.meiao.base; c.fillRect(0, 768, 1024, 64);
  c.fillStyle = kit.meiao.detalhe; c.fillRect(0, 771, 1024, 9);
  c.fillStyle = kit.chuteira; c.fillRect(0, 832, 1024, 64);
  c.fillStyle = '#e9e9e9'; c.fillRect(0, 884, 1024, 12);
  c.fillStyle = atleta.pele; c.fillRect(0, 896, 900, 64);
  // olho
  c.fillStyle = '#efe9e4'; c.fillRect(900, 896, 124, 64);
  c.fillStyle = '#3a2416'; c.beginPath(); c.arc(960, 928, 13, 0, 7); c.fill();
  c.fillStyle = '#080605'; c.beginPath(); c.arc(960, 928, 6, 0, 7); c.fill();
  // cabelo com fios
  c.fillStyle = atleta.cabelo; c.fillRect(0, 960, 1024, 64);
  for (let i = 0; i < 1400; i++) { c.fillStyle = i % 2 ? 'rgba(255,235,215,.07)' : 'rgba(0,0,0,.16)'; c.fillRect(Math.random() * 1024, 960 + Math.random() * 60, 1.5, 9); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// Rugosidade por região e trama leve do tecido, compartilhadas por todos os jogadores.
let rug;
export function texturaRugosidade() {
  if (rug) return rug;
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 256;
  const c = cv.getContext('2d');
  const faixa = (y0, y1, r) => { c.fillStyle = `rgb(0,${Math.round(r * 255)},0)`; c.fillRect(0, y0 / 4, 32, (y1 - y0) / 4); };
  faixa(0, 832, .82); faixa(832, 896, .35); faixa(896, 960, .55); faixa(960, 1024, .62);
  rug = new THREE.CanvasTexture(cv); rug.flipY = false; rug.wrapS = THREE.RepeatWrapping;
  return rug;
}
