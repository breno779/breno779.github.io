// Simplifica a malha crua de monta_jogador.py em dois níveis de detalhe e grava src/assets/jogador.glb
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { quantize, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const DIR = process.env.SAIDA || '/tmp/jogador';
const le = (n, T) => { const b = fs.readFileSync(`${DIR}/${n}.bin`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const pos = le('pos', Float32Array), nor = le('nor', Float32Array), uv = le('uv', Float32Array), cor = le('cor', Float32Array);
const jun = le('jun', Uint16Array), pes = le('pes', Float32Array), ind = le('ind', Uint32Array);
const { ossos } = JSON.parse(fs.readFileSync(`${DIR}/info.json`, 'utf8'));
await MeshoptSimplifier.ready;

const n = pos.length / 3, attr = new Float32Array(n * 8);
for (let i = 0; i < n; i++) attr.set([...nor.slice(i*3, i*3+3), ...uv.slice(i*2, i*2+2), ...cor.slice(i*3, i*3+3)], i * 8);
const doc = new Document(), buf = doc.createBuffer(), cena = doc.createScene('jogador');
const nos = ossos.map(o => doc.createNode(o.nome));
ossos.forEach((o, i) => {
  const p = o.pai < 0 ? [0, 0, 0] : ossos[o.pai].pos;
  nos[i].setTranslation(o.pos.map((v, k) => v - p[k]));
  (o.pai < 0 ? cena : nos[o.pai]).addChild(nos[i]);
});
const inv = new Float32Array(ossos.length * 16);
ossos.forEach((o, i) => inv.set([1,0,0,0, 0,1,0,0, 0,0,1,0, -o.pos[0], -o.pos[1], -o.pos[2], 1], i * 16));
const pele = doc.createSkin('esqueleto').setSkeleton(nos[0]).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(inv).setBuffer(buf));
nos.forEach(x => pele.addJoint(x));

for (const [nome, alvo] of [['alto', 11000], ['baixo', 4200]]) {
  const [idx, erro] = MeshoptSimplifier.simplifyWithAttributes(ind, pos, 3, attr, 8, [.4,.4,.4, 1.5,1.5, .6,.6,.6], null, alvo * 3, .05, []);
  const mapa = new Map(), ord = [];
  const novo = Uint32Array.from(idx, v => { if (!mapa.has(v)) { mapa.set(v, ord.length); ord.push(v); } return mapa.get(v); });
  const pega = (a, k, T) => { const r = new T(ord.length * k); ord.forEach((v, i) => r.set(a.subarray(v*k, v*k+k), i*k)); return r; };
  const ac = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
  const prim = doc.createPrimitive().setIndices(ac('SCALAR', ord.length < 65536 ? Uint16Array.from(novo) : novo))
    .setAttribute('POSITION', ac('VEC3', pega(pos, 3, Float32Array))).setAttribute('NORMAL', ac('VEC3', pega(nor, 3, Float32Array)))
    .setAttribute('TEXCOORD_0', ac('VEC2', pega(uv, 2, Float32Array))).setAttribute('COLOR_0', ac('VEC3', pega(cor, 3, Float32Array)))
    .setAttribute('JOINTS_0', ac('VEC4', pega(jun, 4, Uint16Array))).setAttribute('WEIGHTS_0', ac('VEC4', pega(pes, 4, Float32Array)));
  cena.addChild(doc.createNode(nome).setMesh(doc.createMesh(nome).addPrimitive(prim)).setSkin(pele));
  console.log(nome, 'triângulos', idx.length / 3, 'vértices', ord.length, 'erro', erro.toFixed(4));
}
await doc.transform(quantize({ quantizePosition: 14, quantizeTexcoord: 14 }));
await new NodeIO().write('src/assets/jogador.glb', doc);
console.log((fs.statSync('src/assets/jogador.glb').size / 1024).toFixed(0), 'KB');
