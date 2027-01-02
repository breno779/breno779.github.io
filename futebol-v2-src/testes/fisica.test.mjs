import test from 'node:test';
import assert from 'node:assert/strict';
import { Fisica } from '../src/partida/fisica.js';
import { Jogador, comandoVazio } from '../src/partida/jogador.js';
import { CAMPO } from '../src/config/campo.js';
import { FISICA, JOGADOR } from '../src/config/fisica.js';

const AT = { velocidade: 80, drible: 80, passe: 80, marcacao: 80, chute: 80 }, dt = FISICA.passo, C = CAMPO.comprimento / 2;
const cria = async (o = {}) => { const f = await Fisica.cria(); return { f, j: new Jogador({ fisica: f, atributos: AT, ...o }) }; };
const roda = (f, js, seg, cmd = comandoVazio, ver = () => {}) => { for (let t = 0; t < seg; t += dt) { js.forEach((j, i) => j.passo(dt, cmd(t, j, i))); f.passo(); ver(t); } };

test('bola quica cada vez menos e para', async () => {
  const { f, j } = await cria({ x: 20 }); f.bola.coloca(0, 0, 2); const picos = []; let sobe = false;
  roda(f, [j], 6, comandoVazio, () => { const v = f.bola.vel.y; if (sobe && v <= 0) picos.push(f.bola.pos.y); sobe = v > 0; });
  console.log('   quiques', picos.slice(0,4).map(x=>x.toFixed(2)).join(' ')); assert.ok(picos[0] > .6 && picos[0] < 1.3, `1º quique ${picos[0]}`); assert.ok(picos[1] < picos[0]); assert.ok(f.bola.pos.y < .13);
});

test('grama freia a bola', async () => {
  const { f, j } = await cria({ x: -20, z: 10 }); f.bola.coloca(-15, 0); f.bola.toca(null, { x: 12, y: 0, z: 0 });
  roda(f, [j], 1); const v1 = f.bola.vel.x; roda(f, [j], 9);
  assert.ok(v1 > 7 && v1 < 11, `v1 ${v1}`); assert.ok(Math.hypot(f.bola.vel.x, f.bola.vel.z) < .1, 'parou');
});

test('chutes fortes nunca atravessam a rede', async () => {
  const { f, j } = await cria({ x: -20 }); let dentro = 0;
  for (let i = 0; i < 150; i++) {
    const s = i % 2 ? 1 : -1, z0 = (Math.random() - .5) * 20, zg = (Math.random() - .5) * 4.4, yg = .2 + Math.random() * 1.7, x0 = s * (C - 8), v = 20 + Math.random() * 25;
    const dx = s * C - x0, dz = zg - z0, d = Math.hypot(dx, dz), T = d / v;
    f.bola.coloca(x0, z0); f.bola.toca(null, { x: dx / T, y: (yg - .12 + 4.9 * T * T) / T, z: dz / T });
    let entrou = false;
    for (let t = 0; t < 1.5; t += dt) {
      f.passo(); const p = f.bola.pos;
      if (Math.abs(p.x) > C + .15 && Math.abs(p.z) < CAMPO.gol.largura / 2 && p.y < CAMPO.gol.altura) entrou = true;
      if (entrou) assert.ok(Math.abs(p.x) < C + CAMPO.gol.fundo + .2 && (Math.abs(p.x) < C + .1 || (Math.abs(p.z) < CAMPO.gol.largura / 2 + .1 && p.y < CAMPO.gol.altura + .1)), `atravessou: ${JSON.stringify(p)}`);
    }
    dentro += entrou;
  }
  assert.ok(dentro > 100, `entraram ${dentro}`);
});

test('bola não atravessa jogador', async () => {
  const { f, j } = await cria({ x: 0 }); j.passo = () => j.corpo.move(j.x, j.z);
  for (let i = 0; i < 60; i++) {
    f.bola.coloca(-6, (Math.random() - .5) * .3, .3 + Math.random()); f.bola.toca(null, { x: 15 + Math.random() * 20, y: 1, z: 0 });
    roda(f, [j], .5, comandoVazio, () => assert.ok(Math.hypot(f.bola.pos.x, f.bola.pos.z) > JOGADOR.raio, 'entrou no corpo'));
  }
});

for (const [nome, pique] of [['correndo', false], ['no pique', true]])
  test(`conduz ${nome}, com a bola solta do pé`, async () => {
    const { f, j } = await cria({ x: -18 }); f.bola.coloca(-17.4, 0); let min = 9, max = 0, tq = 0;
    roda(f, [j], 3.8, () => ({ ...comandoVazio(), x: 1, pique }), t => { tq += j.eventos.splice(0).filter(e => e.tipo === 'toque').length; if (t > .8) { min = Math.min(min, j.distBola); max = Math.max(max, j.distBola); } });
    assert.ok(j.x > 0, `andou até ${j.x}`); assert.ok(max < 1.5, `máx ${max}`); assert.ok(max - min > .08, `variação ${max - min}`); assert.ok(tq >= 4 && tq < 20, `toques ${tq}`);
  });

test('conduz em qualquer direção sem perder a bola', async () => {
  let perdas = 0, dentro = 0; const N = 40;
  for (let n = 0; n < N; n++) {
    const { f, j } = await cria(); f.bola.coloca(.6, 0); let a = 0, prox = .5, perdeu = false;
    roda(f, [j], 6, t => { if (t > prox) { a += (Math.random() - .5) * Math.PI * 2; prox += .5 + Math.random() * .6; } if (Math.hypot(j.x, j.z) > 11) a = Math.atan2(-j.z, -j.x); return { ...comandoVazio(), x: Math.cos(a), z: Math.sin(a) }; },
      () => { perdeu ||= j.distBola > 2.5; dentro += j.distBola < JOGADOR.raio; });
    perdas += perdeu;
  }
  assert.equal(dentro, 0, 'bola dentro do corpo'); assert.ok(perdas <= N * .15, `perdeu ${perdas}/${N}`);
});

test('passe chega dominável no companheiro', async () => {
  let ok = 0; const N = 24;
  for (let n = 0; n < N; n++) {
    const { f, j } = await cria(); const a = n / N * Math.PI * 2, d = 6 + n % 5 * 2, c = new Jogador({ fisica: f, atributos: AT, x: Math.cos(a) * d, z: Math.sin(a) * d });
    j.companheiros = [c]; f.bola.coloca(.5, 0);
    roda(f, [j, c], 3, (t, q) => q === j && t > .3 && t < .4 ? { ...comandoVazio(), x: Math.cos(a), z: Math.sin(a), passe: true } : q === j && t <= .3 ? comandoVazio() : comandoVazio());
    ok += f.bola.ultimo === c && c.distBola < 1;
  }
  assert.ok(ok >= N * .85, `chegou ${ok}/${N}`);
});

test('chute mirado vai ao gol e força demais sobe', async () => {
  const gol = async (forca, x0) => { let n = 0;
    for (let i = 0; i < 40; i++) {
      const { f, j } = await cria({ x: x0, z: (i % 9) - 4 }); f.bola.coloca(x0 + .6, j.z); let g = false;
      roda(f, [j], .1 + forca * .85 + 1.8, t => ({ ...comandoVazio(), x: t > .05 ? .8 : 0, z: t > .05 ? (i % 3 - 1) * .5 : 0, chute: t > .05 && t < .05 + forca * .85 }), () => { const p = f.bola.pos; g ||= p.x > C + .2 && Math.abs(p.z) < CAMPO.gol.largura / 2 && p.y < CAMPO.gol.altura; });
      n += g;
    } return n / 40; };
  const medio = await gol(.5, 9), forte = await gol(1, 2);
  console.log('   gols sem goleiro: força média', medio, '| força total de longe', forte);
  assert.ok(medio > .7, `médio ${medio}`); assert.ok(forte < medio, `forte ${forte}`);
});

test('ao parar depois do pique, fica com a bola', async () => {
  for (let i = 0; i < 12; i++) {
    const { f, j } = await cria({ x: -18 }); f.bola.coloca(-17.4, 0); const a = (i - 6) * .1;
    roda(f, [j], 1.6 + i * .07, () => ({ ...comandoVazio(), x: Math.cos(a), z: Math.sin(a), pique: true })); roda(f, [j], 2.5);
    assert.ok(j.distBola < .95 && j.vel < .1, `ficou a ${j.distBola.toFixed(2)} m, vel ${j.vel.toFixed(2)}`);
  }
});

test('fôlego acaba no pique e volta', async () => {
  const { f, j } = await cria({ x: -20 }); let d = 1;
  roda(f, [j], 8, () => { if (j.x > 20) d = -1; if (j.x < -20) d = 1; return { ...comandoVazio(), x: d, pique: true }; }); assert.ok(j.folego < .35);
  roda(f, [j], 5); assert.ok(j.folego > .8);
});
