// Mundo físico da partida (Rapier): chão, traves, redes, placas e bola. Não depende de gráficos.
import RAPIER from '@dimforge/rapier3d-compat';
import { FISICA, JOGADOR } from '../config/fisica.js';
import { CAMPO } from '../config/campo.js';

export class Fisica {
  static async cria() { await RAPIER.init(); return new Fisica(); }

  constructor() {
    const w = this.mundo = new RAPIER.World({ x: 0, y: -FISICA.gravidade, z: 0 });
    w.timestep = FISICA.passo;
    const fixo = (desc, x, y, z, quique, atrito) => w.createCollider(desc.setTranslation(x, y, z).setRestitution(quique).setFriction(atrito)
      .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min));
    const caixa = (hx, hy, hz, ...r) => fixo(RAPIER.ColliderDesc.cuboid(hx, hy, hz), ...r);
    caixa(80, 1, 80, 0, -1, 0, FISICA.bola.quique, .8);
    const C = CAMPO.comprimento / 2, L = CAMPO.largura / 2, { largura, altura, fundo, trave: t } = CAMPO.gol;
    for (const s of [-1, 1]) {
      for (const z of [-1, 1]) fixo(RAPIER.ColliderDesc.cylinder(altura / 2 + t, t), s * (C + t), altura / 2, z * (largura / 2 + t), FISICA.trave.quique, .3);
      fixo(RAPIER.ColliderDesc.cylinder(largura / 2 + t * 2, t).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }), s * (C + t), altura + t, 0, FISICA.trave.quique, .3);
      // rede: paredes grossas para fora, bola nunca atravessa
      const { quique, atrito } = FISICA.rede, g = .25, x0 = C + t * 2;
      caixa(g, altura / 2 + g, largura / 2 + g * 2, s * (x0 + fundo + g), altura / 2, 0, quique, atrito);
      for (const z of [-1, 1]) caixa(fundo / 2, altura / 2, g, s * (x0 + fundo / 2), altura / 2, z * (largura / 2 + t + g), quique, atrito);
      caixa(fundo / 2, .06, largura / 2 + g, s * (x0 + fundo / 2), altura + t + .06, 0, quique, atrito);
    }
    const mx = C + CAMPO.margem - .5, mz = L + CAMPO.margem - .5;
    for (const s of [-1, 1]) { caixa(.3, 12, mz + 1, s * (mx + .3), 12, 0, .35, .5); caixa(mx + 1, 12, .3, 0, 12, s * (mz + .3), .35, .5); }
    this.bola = new Bola(w);
    this.passos = [];
  }

  criaCorpoJogador(x, z) {
    const h = JOGADOR.altura / 2, r = JOGADOR.raio;
    const c = this.mundo.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, h, z));
    this.mundo.createCollider(RAPIER.ColliderDesc.capsule(h - r, r).setRestitution(.25).setFriction(.4).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min), c);
    return { move: (px, pz) => c.setNextKinematicTranslation({ x: px, y: h, z: pz }), teleporta: (px, pz) => c.setTranslation({ x: px, y: h, z: pz }, true) };
  }
  passo() { this.bola.antes(FISICA.passo); this.mundo.step(); this.bola.depois(); }
}

export class Bola {
  constructor(w) {
    const f = FISICA.bola;
    this.corpo = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, f.raio, 0).setCcdEnabled(true).setCanSleep(false));
    w.createCollider(RAPIER.ColliderDesc.ball(f.raio).setMass(f.massa).setRestitution(f.quique).setFriction(f.atrito), this.corpo);
    this.pos = { x: 0, y: f.raio, z: 0 }; this.ant = { ...this.pos }; this.vel = { x: 0, y: 0, z: 0 };
    this.freio = 0; this.ultimo = null; this.livreEm = 0;      // último a tocar; tempo até poder ser dominada por ele de novo
  }
  get noChao() { return this.pos.y < FISICA.bola.raio + .03 && Math.abs(this.vel.y) < .6; }

  antes(dt) {
    const f = FISICA.bola, c = this.corpo, v = c.linvel(), w = c.angvel(); this.caindo = v.y;
    this.ant = { ...this.pos }; this.livreEm = Math.max(0, this.livreEm - dt);
    const s = Math.hypot(v.x, v.y, v.z); if (s < 1e-4) return;
    let ax = -f.arrastoAr * s * v.x, ay = -f.arrastoAr * s * v.y, az = -f.arrastoAr * s * v.z;
    if (this.noChao) {
      const h = Math.hypot(v.x, v.z), a = Math.min(f.rolagem + f.rolagemVel * h + this.freio, h / dt);
      if (h > 1e-4) { ax -= v.x / h * a; az -= v.z / h * a; }
      if (h < .05) { c.setAngvel({ x: 0, y: 0, z: 0 }, true); }
      else c.setAngvel({ x: w.x + (v.z / f.raio - w.x) * .15, y: w.y * (1 - 2 * dt), z: w.z + (-v.x / f.raio - w.z) * .15 }, true);
    } else {
      ax += f.curva * (w.y * v.z - w.z * v.y); ay += f.curva * (w.z * v.x - w.x * v.z); az += f.curva * (w.x * v.y - w.y * v.x);
      const k = Math.exp(-f.perdaGiro * dt); c.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, true);
    }
    c.setLinvel({ x: v.x + ax * dt, y: v.y + ay * dt, z: v.z + az * dt }, true);
  }
  depois() {
    const p = this.corpo.translation(), v = this.corpo.linvel(), f = FISICA.bola;
    // o Rapier amortece demais o quique no chão; garante a altura configurada
    if (this.caindo < -.8 && p.y < f.raio + .06 && v.y > this.caindo + .4) { v.y = Math.max(v.y, -this.caindo * f.quique); this.corpo.setLinvel(v, true); this.caindo = 0; }
    this.pos = { x: p.x, y: p.y, z: p.z }; this.vel = { x: v.x, y: v.y, z: v.z }; }

  /** Muda a velocidade com um toque do pé. giroY é o efeito lateral. */
  toca(quem, v, giroY = 0, espera = 0, freio = 0) {
    const g = v.y > 1 ? -.06 : .6;                    // pelo alto sai com leve giro para trás; rasteira já sai rolando
    this.freio = freio;
    const r = FISICA.bola.raio;
    this.corpo.setLinvel(v, true); this.corpo.setAngvel({ x: v.z / r * g, y: giroY, z: -v.x / r * g }, true);
    this.vel = { ...v }; this.ultimo = quem; this.livreEm = espera;
  }
  coloca(x, z, y = FISICA.bola.raio) {
    this.corpo.setTranslation({ x, y, z }, true); this.corpo.setLinvel({ x: 0, y: 0, z: 0 }, true); this.corpo.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.caindo = this.freio = 0; this.depois(); this.ant = { ...this.pos }; this.ultimo = null; this.livreEm = 0;
  }
}
