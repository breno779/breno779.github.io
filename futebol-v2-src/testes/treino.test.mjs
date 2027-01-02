import test from 'node:test';
import assert from 'node:assert/strict';
import { Treino } from '../src/partida/treino.js';
import { comandoVazio } from '../src/partida/jogador.js';
const dt = 1 / 120;
const roda = (t, s, cmd = comandoVazio) => { const ev = []; for (let k = 0; k < s; k += dt) { t.passo(dt, cmd(k)); ev.push(...t.eventos.splice(0)); } return ev; };

test('companheiro domina e devolve o passe', async () => {
  let ida = 0, volta = 0; const N = 24;
  for (let n = 0; n < N; n++) {
    const t = await Treino.cria(n % 2 ? 'brasil' : 'argentina'), a = t.amigos[n % 3], d = Math.hypot(a.x, a.z), x = a.x / d, z = a.z / d;
    roda(t, .3); const ev = roda(t, 6, k => k < .1 ? { ...comandoVazio(), x, z, passe: true } : comandoVazio());
    ida += ev.some(e => e.tipo === 'toque' && e.quem === a); volta += ev.findLastIndex(e => e.tipo === 'toque' && e.quem === t.eu) > ev.findIndex(e => e.tipo === 'passe' && e.quem === a) && ev.some(e => e.tipo === 'passe' && e.quem === a);
  }
  console.log(`   dominou ${ida}/${N}, voltou ${volta}/${N}`); assert.ok(ida >= 22 && volta >= 20);
});
test('gol conta uma vez e a bola volta', async () => {
  const t = await Treino.cria('brasil'); t.bola.coloca(18, 0); t.bola.toca(null, { x: 22, y: 2, z: 0 }); const ev = roda(t, 5);
  assert.equal(ev.filter(e => e.tipo === 'gol').length, 1); assert.equal(ev.filter(e => e.tipo === 'rede').length, 1); assert.equal(t.gols, 1); assert.ok(Math.abs(t.bola.pos.x) < 25);
});
test('bola fora volta para o jogador', async () => {
  const t = await Treino.cria('brasil'); t.bola.coloca(0, 14); t.bola.toca(null, { x: 0, y: 0, z: 12 }); const ev = roda(t, 3);
  assert.equal(ev.filter(e => e.tipo === 'fora').length, 1); assert.ok(t.eu.distBola < 1.5);
});
