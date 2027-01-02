import { GRAFICOS } from './config/graficos.js';
import { TIMES } from './config/times.js';
import { FISICA } from './config/fisica.js';
import { Cena } from './mundo/cena.js';
import { Estadio } from './mundo/estadio.js';
import { bandeira, desenhaBandeira } from './mundo/bandeiras.js';
import { carregaModelo } from './partida/modelo.js';
import { Ator } from './partida/ator.js';
import { Treino } from './partida/treino.js';
import { CameraTV } from './partida/camera.js';
import { criaMalhaBola } from './partida/bola3d.js';
import { Entrada } from './nucleo/entrada.js';
import { lePrefs, gravaPrefs } from './save/preferencias.js';

const $ = id => document.getElementById(id), prefs = lePrefs(), g = GRAFICOS[prefs.graficos] ?? GRAFICOS.medio;
const ehToque = matchMedia('(pointer: coarse)').matches;
let rodando = false, treino, atores = [], cena, estadio, tv, malhaBola;

// ---------- menu
for (const [id, t] of Object.entries(TIMES)) {
  const b = document.createElement('button'), s = document.createElement('span'), sm = document.createElement('small');
  s.textContent = t.nome; sm.textContent = id === 'brasil' ? 'Mais rápido e driblador' : 'Melhor no passe e na marcação'; s.append(sm); b.append(bandeira(t.bandeira, 108, 72), s);
  b.onclick = () => { if (prefs.time === id) return; prefs.time = id; gravaPrefs(prefs); marca(); if (treino) { treino.trocaTime(id); vesteTodos(); } }; b.dataset.time = id; document.querySelector('.times').append(b);
}
for (const [id, n] of Object.entries(GRAFICOS)) {
  const b = document.createElement('button'); b.textContent = n.nome; b.dataset.nivel = id;
  b.onclick = () => { if (prefs.graficos !== id) { prefs.graficos = id; gravaPrefs(prefs); location.reload(); } }; document.querySelector('.nivel').append(b);
}
function marca() {
  document.querySelectorAll('[data-time]').forEach(b => b.setAttribute('aria-pressed', b.dataset.time === prefs.time));
  document.querySelectorAll('[data-nivel]').forEach(b => b.setAttribute('aria-pressed', b.dataset.nivel === prefs.graficos));
  const t = TIMES[prefs.time]; $('sigla').textContent = t.sigla; desenhaBandeira($('bandeira').getContext('2d'), t.bandeira, 96, 64);
}
const AJUDA = {
  toque: [['Andar', 'arraste no lado esquerdo'], ['Correr', 'arraste até a borda ou segure Correr'], ['Passe', 'toque em Passe'], ['Chute', 'segure Chute e solte']],
  teclado: [['Andar', 'WASD ou setas'], ['Correr', 'Shift'], ['Passe', 'J'], ['Chute', 'segure K ou Espaço e solte'], ['Bola de volta', 'R'], ['Pausa', 'Esc']],
  controle: [['Andar', 'analógico esquerdo'], ['Correr', 'R2'], ['Passe', '✕'], ['Chute', 'segure ○ e solte'], ['Bola de volta', '△'], ['Pausa', 'Options']],
};
function mostraAjuda(a) {
  document.body.dataset.aparelho = a; $('controles').replaceChildren(...AJUDA[a].map(([x, y]) => { const r = document.createElement('tr'), h = document.createElement('th'), d = document.createElement('td'); h.textContent = x; d.textContent = y; r.append(h, d); return r; }));
  const d = a === 'controle' ? [['✕', 'passe'], ['○', 'chute'], ['R2', 'correr'], ['△', 'bola']] : [['J', 'passe'], ['K', 'chute'], ['Shift', 'correr'], ['R', 'bola']];
  $('dicas').replaceChildren(...d.flatMap(([k, t]) => { const q = document.createElement('kbd'); q.textContent = k; return [q, ` ${t}`]; }));
}
const entrada = new Entrada(document); entrada.aoTrocar = mostraAjuda; mostraAjuda(entrada.aparelho); marca();

function pausa(p) {
  if (!treino) return; rodando = !p; $('menu').hidden = !p; document.body.classList.toggle('jogando', !p); entrada.solta();
  if (p) { $('jogar').textContent = 'Continuar'; $('reiniciar').hidden = false; $('sub').textContent = 'Jogo pausado.'; $('jogar').focus(); } else { $('hud').hidden = false; document.activeElement?.blur(); ultimo = performance.now(); }
}
$('jogar').onclick = () => { pausa(false); if (ehToque) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); };
$('reiniciar').onclick = () => { treino.gols = 0; $('gols').textContent = 0; treino.repoe(true); tv.atualiza(0, treino.bola, treino.eu, true); pausa(false); };
$('btPausa').onclick = () => pausa(true);
entrada.em('pausa', () => { if (!treino) return; if (rodando) pausa(true); else if (!$('hud').hidden) pausa(false); });
entrada.em('repor', () => rodando && treino.repoe());
document.addEventListener('visibilitychange', () => document.hidden && rodando && pausa(true));
function menuNoControle() {                                      // navega o menu com o direcional e ✕
  const n = entrada.novos; if (!n?.size) return; const bs = [...document.querySelectorAll('#menu button:not([hidden]):not(:disabled)')]; let i = bs.indexOf(document.activeElement);
  if (n.has('passe')) { (bs[i] ?? $('jogar')).click(); return; }
  if (n.has('baixo') || n.has('direita')) i = (i + 1) % bs.length; else if (n.has('cima') || n.has('esquerda')) i = (i - 1 + bs.length) % bs.length; else return; bs[i].focus();
}

// ---------- mundo
let tAviso;
function aviso(t, s = '', ms = 1500) { const a = $('aviso'), sm = document.createElement('small'); sm.textContent = s; a.replaceChildren(t, sm); a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), ms); }
function vesteTodos() {
  for (const a of atores) { cena.cena.remove(a.corpo); a.corpo.traverse(m => { if (m.isMesh) { m.material.map?.dispose(); m.material.dispose(); m.skeleton?.dispose(); } }); }
  const t = TIMES[prefs.time], e = [4, 1, 3, 2].map(i => t.elenco[i]); atores = treino.todos.map((j, i) => new Ator(cena.cena, j, t, e[i], g)); $('nome').textContent = `${e[0].numero}  ${e[0].nome}`;
  atores.forEach(a => a.atualiza(.016, 1));
}
function trataEventos() {
  for (const e of treino.eventos.splice(0)) {
    if (e.quem) atores.find(a => a.j === e.quem).evento(e);
    if (e.tipo === 'chute' && e.quem === treino.eu) ultimoChute = Math.round(e.kmh);
    if (e.tipo === 'gol') { $('gols').textContent = treino.gols; aviso('GOOOL!', ultimoChute ? `${ultimoChute} km/h` : '', 2000); estadio.festa.value = 1; }
    if (e.tipo === 'rede') estadio.balancaRede(e.lado, e.pos, e.forca);
    if (e.tipo === 'fora') aviso('Fora', '', 800);
  }
}

let ultimo = performance.now(), sobra = 0, ultimoChute = 0, nq = 0, tq = performance.now(), pior = 0, fpsNovo = 0;
function quadro(agora) {
  requestAnimationFrame(quadro); const real = (agora - ultimo) / 1000, dt = Math.min(Math.max(real, 0), .05); ultimo = agora; const cmd = entrada.le();
  if (rodando) {
    sobra += dt; while (sobra >= FISICA.passo) { treino.passo(FISICA.passo, cmd); sobra -= FISICA.passo; }
    trataEventos(); const k = sobra / FISICA.passo; atores.forEach(a => a.atualiza(dt, k)); malhaBola.atualiza(treino.bola, k, dt); tv.atualiza(dt, treino.bola, treino.eu);
    const e = treino.eu, c = Math.max(e.carga.chute, e.carga.passe); $('folego').firstElementChild.style.transform = `scaleX(${e.folego})`; $('folego').classList.toggle('baixo', e.cansado); $('forca').classList.toggle('on', c >= 0); if (c >= 0) $('forca').firstElementChild.style.transform = `scaleX(${c})`;
  } else menuNoControle();
  if (fpsNovo) { cena.adapta(fpsNovo); fpsNovo = 0; }      // antes de desenhar: mudar o tamanho apaga a tela
  estadio.atualiza(dt); cena.foca(tv.x, tv.z); cena.desenha();
  nq++; pior = Math.max(pior, real * 1000);
  if (agora - tq > 1000) { const f = nq * 1000 / (agora - tq); $('fps').textContent = `${Math.round(f)} FPS`; $('fps').title = `pior quadro ${pior.toFixed(0)} ms`; if (ehToque && rodando) fpsNovo = f; nq = 0; tq = agora; pior = 0; }
}

try {
  cena = new Cena($('jogo'), g); estadio = new Estadio(cena.cena, g);
  [treino] = await Promise.all([Treino.cria(prefs.time), cena.carrega(), estadio.monta(), carregaModelo()]);
  tv = new CameraTV(cena.cam); malhaBola = criaMalhaBola(cena.cena); vesteTodos(); malhaBola.atualiza(treino.bola, 1, 0); tv.atualiza(0, treino.bola, treino.eu, true); cena.foca(0, 0); cena.r.compile(cena.cena, cena.cam);
  $('jogar').disabled = false; $('jogar').textContent = 'Entrar em campo'; requestAnimationFrame(quadro);
  window.__jogo = { treino, cena, tv, entrada };                 // usado pelos testes no navegador
} catch (e) { console.error(e); $('jogar').textContent = 'Não carregou'; $('sub').textContent = `Algo falhou ao abrir o jogo (${e.message}). Recarregue a página.`; }
