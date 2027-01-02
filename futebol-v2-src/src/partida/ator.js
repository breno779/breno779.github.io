// Liga um Jogador (simulação) ao corpo 3D animado.
import { criaCorpo } from './modelo.js';
import { Animador } from './animador.js';
const mix = (a, b, t) => a + (b - a) * t;
export class Ator {
  constructor(cena, jogador, time, atleta, g) { this.j = jogador; this.atleta = atleta; this.corpo = criaCorpo(time, atleta, g); this.anim = new Animador(this.corpo); cena.add(this.corpo); }
  evento(e) { if (e.tipo === 'anima') { const j = this.j, lat = -Math.sin(j.acao?.ang ?? j.ang) * (j.bola.pos.x - j.x) + Math.cos(j.acao?.ang ?? j.ang) * (j.bola.pos.z - j.z); this.anim.chutar(e.acao, e.contato, e.duracao, lat < -.12 ? 'L' : 'R'); } }
  atualiza(dt, alfa) {
    const j = this.j, d = Math.atan2(Math.sin(j.ang - j.anga), Math.cos(j.ang - j.anga)), ang = j.anga + d * alfa;
    this.corpo.position.set(mix(j.xa, j.x, alfa), 0, mix(j.za, j.z, alfa)); this.corpo.rotation.y = Math.PI / 2 - ang;
    const v = j.vel, c = Math.cos(ang), s = Math.sin(ang), fr = v > .05 ? (j.vx * c + j.vz * s) / v : 1, di = v > .05 ? (-j.vx * s + j.vz * c) / v : 0;
    this.anim.atualiza(dt, { vel: v, dirX: -di, dirZ: fr, curvaLat: Math.max(-1, Math.min(1, (j.giro || 0) * 1.5)), acel: j.acel || 0 });
  }
}
