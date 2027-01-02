// Um jogador em campo: corre, conduz com toques, passa e chuta. Recebe um "comando" igual vindo de pessoa ou IA.
import { JOGADOR, CONTROLE, CHUTE, PASSE, FISICA } from '../config/fisica.js';
import { CAMPO } from '../config/campo.js';

const hyp = Math.hypot, lim = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const difAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const comandoVazio = () => ({ x: 0, z: 0, pique: false, passe: false, chute: false });

export class Jogador {
  constructor({ fisica, atributos, x = 0, z = 0, ang = 0, ataca = 1 }) {
    this.bola = fisica.bola; this.corpo = fisica.criaCorpoJogador(x, z); this.at = atributos; this.ataca = ataca;
    this.x = this.xa = x; this.z = this.za = z; this.ang = this.anga = ang;      // ang: 0 olha para +x; positivo gira para +z
    this.vx = this.vz = 0; this.folego = 1; this.cansado = false;
    this.tToque = 0; this.dirToque = 0; this.carga = { passe: -1, chute: -1 }; this.acao = null; this.pedido = null;
    this.companheiros = []; this.eventos = [];
  }
  get vel() { return hyp(this.vx, this.vz); }
  get distBola() { return hyp(this.bola.pos.x - this.x, this.bola.pos.z - this.z); }
  get comBola() { return this.bola.ultimo === this && this.distBola < 1.5 && this.bola.pos.y < 1; }
  teleporta(x, z, ang = this.ang) { Object.assign(this, { x, z, xa: x, za: z, ang, anga: ang, vx: 0, vz: 0, acao: null, pedido: null }); this.carga = { passe: -1, chute: -1 }; this.corpo.teleporta(x, z); }
  fator(a) { return 1 + (this.at[a] - 80) / 100 * .6; }

  passo(dt, cmd) {
    this.xa = this.x; this.za = this.z; this.anga = this.ang; this.tToque -= dt;
    const m = Math.min(1, hyp(cmd.x, cmd.z)), dir = m > .1 ? Math.atan2(cmd.z, cmd.x) : this.ang;
    this.#botoes(dt, cmd, dir, m);
    this.#corre(dt, cmd, dir, m);
    if (this.acao) this.#acao(dt); else this.#conduz(dir, m, cmd.pique);
    this.corpo.move(this.x, this.z);
  }

  #botoes(dt, cmd, dir, m) {
    // soltar o direcional junto com o botão ainda vale como mira
    if (m > .1) this.mirou = { dir, mira: cmd.z / hyp(cmd.x, cmd.z) * m, t: .22 }; else if (this.mirou && (this.mirou.t -= dt) <= 0) this.mirou = null;
    for (const t of ['passe', 'chute']) {
      if (cmd[t]) { this.carga[t] = Math.min(1, Math.max(0, this.carga[t]) + dt / (t === 'chute' ? CHUTE : PASSE).carga); }
      else if (this.carga[t] >= 0) { this.pedido = { tipo: t, forca: this.carga[t], dir: this.mirou?.dir ?? dir, mira: this.mirou?.mira ?? null, t: .35 }; this.carga[t] = -1; }
    }
    // o pedido espera um instante, para chutar de primeira
    if (this.pedido && !this.acao) {
      if (this.distBola < 1.25 && this.bola.pos.y < 1.1 && !(this.bola.ultimo === this && this.bola.livreEm > 0)) {
        const p = this.pedido, cfg = p.tipo === 'chute' ? CHUTE : PASSE, alvo = this.#mira(p);
        this.acao = { ...p, ...alvo, cfg, t: 0, feito: false }; this.pedido = null;
        this.eventos.push({ tipo: 'anima', acao: p.tipo, contato: cfg.contato, duracao: cfg.duracao });
      } else if ((this.pedido.t -= dt) <= 0) this.pedido = null;
    }
  }

  #mira(p) {                                                   // p.dir é a direção pedida no comando
    const b = this.bola.pos;
    if (p.tipo === 'chute') {
      const gx = this.ataca * CAMPO.comprimento / 2, dist = hyp(gx - b.x, b.z);
      const noGol = Math.atan2((p.mira ?? 0) * (CAMPO.gol.largura / 2 - .5) - b.z, gx - b.x);
      const mirou = Math.abs(difAng(p.dir, Math.atan2(-b.z, gx - b.x))) < 1.15;
      return { ang: mirou ? p.dir + difAng(noGol, p.dir) * CHUTE.ajudaMira : p.dir, dist };
    }
    let melhor = null, nota = 1e9;
    for (const c of this.companheiros) {
      const d = hyp(c.x - b.x, c.z - b.z), a = Math.abs(difAng(Math.atan2(c.z - b.z, c.x - b.x), p.dir));
      if (d > 2 && a < PASSE.cone && a * 14 + d * .25 < nota) { nota = a * 14 + d * .25; melhor = c; }
    }
    if (!melhor) return { ang: p.dir, dist: null };
    const t = hyp(melhor.x - b.x, melhor.z - b.z) / 11, ax = melhor.x + melhor.vx * t, az = melhor.z + melhor.vz * t;
    return { ang: Math.atan2(az - b.z, ax - b.x), dist: hyp(ax - b.x, az - b.z), alvo: melhor };
  }

  #corre(dt, cmd, dir, m) {
    const f = JOGADOR.folego, pique = cmd.pique && m > .5 && !this.cansado && !this.acao;
    this.folego = lim(this.folego + dt * (pique && this.vel > 4 ? -f.gasto : this.vel < 1 ? f.recuperaParado : f.recupera), 0, 1);
    if (this.folego <= 0) this.cansado = true; else if (this.folego > f.minimo * 2) this.cansado = false;
    this.emPique = pique;
    let v = m < .1 ? 0 : m < .55 ? JOGADOR.andar * (m / .55) : mix(JOGADOR.andar, JOGADOR.correr, (m - .55) / .45);
    if (pique) v = JOGADOR.pique;
    v *= this.fator('velocidade') * (this.comBola ? CONTROLE_VEL(this) : 1);
    this.vDes = v;
    let ax = Math.cos(dir) * v, az = Math.sin(dir) * v;
    if (this.acao) { ax = this.vx * .2; az = this.vz * .2; }
    else if (this.comBola && v > 1) {                          // corrige o passo para encontrar a bola
      const rx = this.bola.pos.x - this.x, rz = this.bola.pos.z - this.z, lat = -Math.sin(dir) * rx + Math.cos(dir) * rz;
      if (Math.cos(dir) * rx + Math.sin(dir) * rz > 0) { const k = lim(lat * 5, -1.8, 1.8); ax -= Math.sin(dir) * k; az += Math.cos(dir) * k; }
    }
    if (!this.acao && this.comBola && v > 1 && this.distBola > .75) {          // bola escapando: vai buscar
      const w = lim((this.distBola - .75) / .5, 0, .8), d = this.distBola;
      ax = mix(ax, (this.bola.pos.x - this.x) / d * v, w); az = mix(az, (this.bola.pos.z - this.z) / d * v, w);
    }
    const d0 = this.distBola;
    if (!this.acao && m < .1 && this.bola.ultimo === this && this.bola.freio && d0 > .7 && d0 < 4) {   // soltou o direcional: completa os passos e para com a bola
      v = Math.min(JOGADOR.correr, d0 * 3 + 1); ax = (this.bola.pos.x - this.x) / d0 * v; az = (this.bola.pos.z - this.z) / d0 * v;
    }
    const dx = ax - this.vx, dz = az - this.vz, d = hyp(dx, dz), a = (v < this.vel ? JOGADOR.freio : JOGADOR.aceleracao) * dt, k = d > a ? a / d : 1;
    this.acel = (hyp(ax, az) - this.vel) / 6;
    this.vx += dx * k; this.vz += dz * k; this.x += this.vx * dt; this.z += this.vz * dt;
    const mx = CAMPO.comprimento / 2 + CAMPO.margem - 1, mz = CAMPO.largura / 2 + CAMPO.margem - 1;
    this.x = lim(this.x, -mx, mx); this.z = lim(this.z, -mz, mz);
    if (Math.abs(this.x) > CAMPO.comprimento / 2 - .1 && Math.abs(this.z) < CAMPO.gol.largura / 2 + .5) this.x = lim(this.x, -CAMPO.comprimento / 2 - .1, CAMPO.comprimento / 2 + .1);
    const olha = this.acao ? this.acao.ang : m > .1 ? dir : this.distBola < 9 && !this.comBola ? Math.atan2(this.bola.pos.z - this.z, this.bola.pos.x - this.x) : this.ang;
    const g = difAng(olha, this.ang); this.giro = g;
    this.ang += g * Math.min(1, dt * JOGADOR.giro * (this.acao ? 1.6 : 1));
  }

  #acao(dt) {
    const a = this.acao, b = this.bola; a.t += dt;
    if (!a.feito) {                                            // ajeita o corpo atrás da bola
      const k = Math.min(1, dt / Math.max(dt, a.cfg.contato - a.t)), ax = b.pos.x - Math.cos(a.ang) * .5 , az = b.pos.z - Math.sin(a.ang) * .5;
      const px = (ax - this.x) * k, pz = (az - this.z) * k, mx = 9 * dt, h = hyp(px, pz) || 1;
      this.x += px / h * Math.min(h, mx); this.z += pz / h * Math.min(h, mx);
      if (a.t >= a.cfg.contato) { a.feito = true; Object.assign(a, this.#mira(a)); if (this.distBola < 1.3 && b.pos.y < 1.2) { this.#abre(a.ang); this.#bate(a); } }
    }
    if (a.t >= a.cfg.duracao) this.acao = null;
  }

  // tira o próprio corpo do caminho da bola
  #abre(ang) {
    const ux = Math.cos(ang), uz = Math.sin(ang), rx = this.bola.pos.x - this.x, rz = this.bola.pos.z - this.z;
    const lat = -uz * rx + ux * rz, falta = JOGADOR.raio + FISICA.bola.raio + .05 - Math.abs(lat);
    if (rx * ux + rz * uz > .3 || falta <= 0) return;
    const s = lat >= 0 ? -1 : 1; this.x += -uz * s * falta; this.z += ux * s * falta;
  }

  #bate(a) {
    const r = Math.random, torto = difAng(a.ang, this.ang);
    if (a.tipo === 'chute') {
      const v = mix(CHUTE.minima, CHUTE.maxima, a.forca) * this.fator('chute'), el = mix(...CHUTE.elevacao, a.forca);
      const erro = (r() + r() - 1) * CHUTE.erro * (.25 + a.forca ** 2) * (2 - this.fator('chute'));
      const efeito = lim(torto * 1.2 + (r() - .5) * .3, -1, 1) * CHUTE.efeito * a.forca, ang = a.ang + erro;
      this.bola.toca(this, { x: Math.cos(ang) * Math.cos(el) * v, y: Math.sin(el) * v, z: Math.sin(ang) * Math.cos(el) * v }, efeito, CONTROLE.aposChute);
      this.eventos.push({ tipo: 'chute', forca: a.forca, kmh: v * 3.6 });
    } else {
      const f = FISICA.bola, d = a.dist;
      let v = d ? Math.sqrt(PASSE.chegada ** 2 + 2 * d * f.rolagem) + d * f.rolagemVel + d * .1 : mix(PASSE.minima, PASSE.maxima, a.forca);
      v = lim(v * mix(.97, 1.25, a.forca), PASSE.minima, PASSE.maxima);
      const ang = a.ang + (r() + r() - 1) * .05 * (2 - this.fator('passe'));
      this.bola.toca(this, { x: Math.cos(ang) * v, y: .25, z: Math.sin(ang) * v }, 0, CONTROLE.aposChute);
      this.eventos.push({ tipo: 'passe', alvo: a.alvo, kmh: v * 3.6 });
    }
  }

  #conduz(dir, m, pique) {
    const b = this.bola, d = this.distBola, C = CONTROLE;
    if (d > C.alcance || b.pos.y > C.alturaMax || (b.ultimo === this && b.livreEm > 0)) return;
    const novo = b.ultimo !== this || b.livreEm > 0, virou = m > .1 && Math.abs(difAng(dir, this.dirToque)) > .4;
    if (this.tToque > 0 && !(virou && this.tToque < this.intervalo - .1)) return;
    const rvx = b.vel.x - this.vx, rvz = b.vel.z - this.vz, rel = hyp(rvx, rvz);
    if (novo && rel > C.dominioMax * this.fator('drible') && Math.random() < .7) {   // forte demais: espirra
      b.toca(this, { x: b.vel.x * .3 + this.vx, y: 1.2 + Math.random(), z: b.vel.z * .3 + this.vz + (Math.random() - .5) * 4 }, 0, .25); this.tToque = .3; return;
    }
    if (m < .1 && !novo && d < .62 && hyp(b.vel.x, b.vel.z) < .5) return;            // parado com a bola no pé
    const ritmo = m < .1 || this.vel < 1.5 ? 'andar' : pique && this.emPique ? 'pique' : 'correr';
    let T = C.intervalo[ritmo], frente = C.adianta[ritmo] * (2 - this.fator('drible'));
    const ux = Math.cos(dir), uz = Math.sin(dir), rx = b.pos.x - this.x, rz = b.pos.z - this.z;
    let tx = ux * frente, tz = uz * frente;
    // se a bola teria de passar por dentro do corpo, contorna pelo lado
    const L2 = (tx - rx) ** 2 + (tz - rz) ** 2 || 1, k = lim(-(rx * (tx - rx) + rz * (tz - rz)) / L2, 0, 1);
    if (k > .04 && hyp(rx + (tx - rx) * k, rz + (tz - rz) * k) < JOGADOR.raio + FISICA.bola.raio + .03) {
      const s = -uz * rx + ux * rz >= 0 ? 1 : -1; tx = -uz * s * .55 + ux * .12; tz = ux * s * .55 + uz * .12; T = .16;
    }
    // onde o corpo vai estar daqui a T segundos, contando o tempo de frear e arrancar
    const wx = ux * this.vDes, wz = uz * this.vDes, dx = wx - this.vx, dz = wz - this.vz, t1 = hyp(dx, dz) / JOGADOR.aceleracao;
    T = Math.max(T, Math.min(.5, t1 + .08));
    const q = t1 > T ? T / t1 : 1, ta = Math.min(t1, T), px = (this.vx + dx * q / 2) * ta + wx * (T - ta), pz = (this.vz + dz * q / 2) * ta + wz * (T - ta);
    const ex = px + tx - rx, ez = pz + tz - rz, e = hyp(ex, ez) || 1;
    const freio = FISICA.bola.rolagem + FISICA.bola.rolagemVel * e / T + C.freioToque, v = Math.min(e / T + freio * T / 2, 14);
    const vx = ex / e * v, vz = ez / e * v;
    b.toca(this, { x: vx, y: 0, z: vz }, 0, 0, C.freioToque); this.tToque = this.intervalo = T; this.dirToque = dir;
    this.eventos.push({ tipo: 'toque' });
  }
}
const CONTROLE_VEL = j => JOGADOR.comBola * (1 + (j.at.drible - 80) / 400);
