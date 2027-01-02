// Etapa 1: treino livre. Você, três companheiros que devolvem o passe e um gol para chutar.
import { Fisica } from './fisica.js';
import { Jogador, comandoVazio } from './jogador.js';
import { CAMPO } from '../config/campo.js';
import { TIMES } from '../config/times.js';
import { FISICA } from '../config/fisica.js';

const C = CAMPO.comprimento / 2, L = CAMPO.largura / 2;
const CASA = [[9, -9], [9, 9], [-9, 0]];

export class Treino {
  static async cria(time) { return new Treino(await Fisica.cria(), time); }
  constructor(fisica, time) {
    this.fisica = fisica; this.bola = fisica.bola; this.gols = 0; this.reporEm = 0; this.eventos = []; this.trocaTime(time);
    const at = this.time.atributos;
    this.eu = new Jogador({ fisica, atributos: at, x: 0 });
    this.amigos = CASA.map(([x, z]) => new Jogador({ fisica, atributos: at, x, z, ang: Math.atan2(-z, -x) }));
    this.todos = [this.eu, ...this.amigos]; this.eu.companheiros = this.amigos; this.amigos.forEach(a => a.companheiros = [this.eu]);
    this.tEspera = 0; this.repoe(true);
  }
  trocaTime(t) { this.time = TIMES[t]; this.todos?.forEach(j => j.at = this.time.atributos); }
  repoe(tudo = false) {
    if (tudo) { this.eu.teleporta(0, 0, 0); this.amigos.forEach((a, i) => a.teleporta(...CASA[i], Math.atan2(-CASA[i][1], -CASA[i][0]))); }
    const e = this.eu, x = Math.max(-C + 2, Math.min(C - 3, e.x + Math.cos(e.ang) * .7)), z = Math.max(-L + 1, Math.min(L - 1, e.z + Math.sin(e.ang) * .7));
    this.bola.coloca(x, z); this.reporEm = 0; this.valeu = false;
  }

  // companheiro: busca a bola que vem para ele, domina e devolve
  #amigo(a, i, dt) {
    const cmd = comandoVazio(), b = this.bola, dono = b.ultimo === a;
    const vai = (x, z, folga) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d > folga) { const k = Math.min(1, .35 + d * .35) / d; cmd.x = dx * k; cmd.z = dz * k; } };
    if (this.reporEm > 0) return cmd;
    if (dono && a.distBola < 2.2) {
      if (a.distBola > .95) vai(b.pos.x, b.pos.z, .1);
      else if ((this.tEspera += dt) > .75) { const dx = this.eu.x - a.x, dz = this.eu.z - a.z, d = Math.hypot(dx, dz) || 1; cmd.x = dx / d * .2; cmd.z = dz / d * .2; cmd.passe = this.tEspera < .85; if (this.tEspera > 1.5) this.tEspera = 0; }
      return cmd;
    }
    const v = Math.hypot(b.vel.x, b.vel.z), rx = a.x - b.pos.x, rz = a.z - b.pos.z, d = Math.hypot(rx, rz);
    if (this.alvo === a || (v > 2 && d < 7 && (rx * b.vel.x + rz * b.vel.z) / (d * v) > .93)) {
      // ponto da trajetória mais perto dele
      const k = v > .6 ? Math.max(0, Math.min((rx * b.vel.x + rz * b.vel.z) / v, v * 1.6)) / v : 0; vai(b.pos.x + b.vel.x * k, b.pos.z + b.vel.z * k, .12); this.tEspera = 0;
    } else vai(...CASA[i], .6);
    return cmd;
  }

  passo(dt, cmd) {
    this.eu.passo(dt, this.reporEm > 0 && this.valeu ? { ...cmd, passe: false, chute: false } : cmd);
    this.amigos.forEach((a, i) => a.passo(dt, this.#amigo(a, i, dt)));
    this.fisica.passo();
    for (const j of this.todos) for (const e of j.eventos.splice(0)) { if (e.tipo === 'passe') { this.alvo = j === this.eu ? e.alvo : null; } else if (e.tipo === 'chute' || (e.tipo === 'toque')) this.alvo = null; this.eventos.push({ ...e, quem: j }); }
    const p = this.bola.pos, r = FISICA.bola.raio;
    if (!this.valeu && Math.abs(p.x) > C + r && Math.abs(p.z) < CAMPO.gol.largura / 2 && p.y < CAMPO.gol.altura) {
      this.valeu = true; this.gols++; this.reporEm = 2.2; this.eventos.push({ tipo: 'gol', lado: Math.sign(p.x) });
    } else if (!this.reporEm && (Math.abs(p.x) > C + r || Math.abs(p.z) > L + r)) { this.reporEm = 1.1; this.eventos.push({ tipo: 'fora' }); }
    if (this.valeu && !this.rede && Math.abs(p.x) > C + CAMPO.gol.fundo - .3) { this.rede = true; this.eventos.push({ tipo: 'rede', lado: Math.sign(p.x), pos: { ...p }, forca: 14 }); }
    if (this.reporEm > 0 && (this.reporEm -= dt) <= 0) { this.rede = false; this.repoe(); }
  }
}
