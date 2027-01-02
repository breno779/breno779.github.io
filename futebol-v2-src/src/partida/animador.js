// Animação procedural: passada com os pés presos ao chão (cinemática inversa), inclinação do corpo e chute.
// O modelo olha para +z; lado L fica em +x.
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), alvo = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();

// curva por pontos [t, valor]
function curva(pts, t) {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) return mix(pts[i-1][1], pts[i][1], ss(t, pts[i-1][0], pts[i][0]));
  return pts[pts.length - 1][1];
}
function base(dir, frente, m) {                       // matriz com y = -dir e z ≈ frente
  v3.copy(dir).multiplyScalar(-1).normalize();
  v4.copy(frente).addScaledVector(v3, -frente.dot(v3)).normalize();
  return m.makeBasis(v2.crossVectors(v3, v4), v3, v4);
}

export class Animador {
  constructor(raiz) {
    this.o = {}; raiz.traverse(b => { if (b.isBone) this.o[b.name] = b; });
    const p = n => { const v = new THREE.Vector3(); for (let b = this.o[n]; b?.isBone; b = b.parent) v.add(b.position); return v; };
    this.quadril0 = this.o.quadril.position.clone();
    this.pernas = ['L', 'R'].map((s, i) => {
      const a = p('coxa' + s), b = p('canela' + s), c = p('pe' + s);
      const d1 = b.clone().sub(a), d2 = c.clone().sub(b);
      return { s, sinal: i ? -1 : 1, quadril: a.clone().sub(this.quadril0), l1: d1.length(), l2: d2.length(), tornozelo: c,
        b1: base(d1, Z, new THREE.Matrix4()).clone().invert(), b2: base(d2, Z, new THREE.Matrix4()).clone().invert() };
    });
    this.bracos = ['L', 'R'].map((s, i) => {
      const d = p('antebraco' + s).sub(p('braco' + s)), sinal = i ? -1 : 1;
      const abre = Math.atan2(Math.abs(d.x), -d.y);
      return { s, sinal, abre, eixo: X.clone().applyAxisAngle(Z, sinal * abre) };
    });
    this.fase = Math.random(); this.t = Math.random() * 9; this.vel = 0;
    this.dx = 0; this.dz = 1; this.chute = null; this.lean = 0;
  }

  chutar(tipo, contato, duracao, perna = 'R') { this.chute = { tipo, contato, duracao, perna, t: 0 }; }

  /** vel: m/s; dirX/dirZ: direção do movimento no espaço do jogador; curvaLat: aceleração lateral (-1..1) */
  atualiza(dt, { vel = 0, dirX = 0, dirZ = 1, curvaLat = 0, acel = 0 } = {}) {
    const { o } = this; this.t += dt;
    this.vel += (vel - this.vel) * Math.min(1, dt * 14);
    const k = Math.min(1, dt * 12); this.dx += (dirX - this.dx) * k; this.dz += (dirZ - this.dz) * k;
    this.lean += (curvaLat - this.lean) * Math.min(1, dt * 8);
    const v = this.vel, mov = ss(v, .15, 1.2), corre = ss(v, 2.2, 5), pique = ss(v, 5.5, 8);
    const T = curva([[0, 1.25], [1.5, 1.05], [3, .78], [5.5, .66], [8, .54]], v);
    const apoio = curva([[0, .64], [1.8, .6], [3.5, .42], [8, .27]], v);
    const sobe = curva([[0, .05], [1.5, .1], [3.5, .26], [5.5, .4], [8, .52]], v);
    this.fase = (this.fase + dt / T) % 1;
    const ph = this.fase * Math.PI * 2;

    // chute em andamento
    let ck = null, peso = 0, ct = 0;
    if (this.chute) {
      ck = this.chute; ck.t += dt;
      ct = ck.t < ck.contato ? ck.t / ck.contato * .5 : .5 + (ck.t - ck.contato) / (ck.duracao - ck.contato) * .5;
      if (ct >= 1) { this.chute = ck = null; } else peso = Math.min(ss(ct, 0, .2), 1 - ss(ct, .78, 1));
    }
    const forte = ck?.tipo === 'chute' ? 1 : .5;

    // quadril
    const bob = Math.cos(ph * 2) * mix(.012, .035, corre) * mov;
    const altura = this.quadril0.y - mix(.035, .05, mov) - corre * .035 + (corre > .01 ? -bob : bob) + Math.sin(this.t * 1.7) * .003 * (1 - mov) - peso * .05;
    o.quadril.position.set(Math.sin(ph) * .018 * mov * (1 - corre), altura, this.quadril0.z);
    const incl = corre * .1 + pique * .1 + clamp(acel, -1, 1) * .1;
    const giroQ = Math.sin(ph) * mix(.07, .16, corre) * mov;
    const sinalCk = ck ? (ck.perna === 'R' ? 1 : -1) : 0;
    const torce = ck ? curva([[0, 0], [.3, -.5], [.5, .1], [.75, .5], [1, 0]], ct) * forte * sinalCk : 0;
    o.quadril.quaternion.setFromAxisAngle(Y, giroQ * this.dz + torce)
      .multiply(q1.setFromAxisAngle(X, incl * this.dz)).multiply(q2.setFromAxisAngle(Z, -this.lean * .2 * mov - incl * this.dx * .5));

    // pernas
    for (const p of this.pernas) {
      const f = (this.fase + (p.sinal > 0 ? 0 : .5)) % 1, passo = v * apoio * T;
      let ao, y, pitch;
      if (f < apoio) {
        const u = f / apoio; ao = passo * (.5 - u) + corre * .06; const e = ss(u, .55, 1);
        y = e * mix(.07, .1, corre); pitch = mix(-.18 * (1 - corre), 0, ss(u, 0, .2)) * mov + e * .75 * mov;
      } else {
        const u = (f - apoio) / (1 - apoio); ao = passo * mix(-.5, .5, u * u * (3 - 2 * u)) + corre * (.06 + .14 * Math.sin(Math.PI * u));
        const arco = Math.sin(Math.PI * Math.pow(u, .72));
        y = mix(mix(.07, .1, corre), 0, u) + sobe * arco; pitch = mix(.75, -.18, ss(u, .1, .95)) + corre * .5 * arco;
      }
      y *= mov; pitch *= mov; ao *= mov;
      alvo.set(p.tornozelo.x * mix(1.12, .72, corre) + ao * this.dx, p.tornozelo.y + y, p.tornozelo.z + ao * this.dz + (1 - mov) * p.sinal * .05);
      if (ck) {
        const chuta = ck.perna === p.s;
        if (chuta) {
          v1.set(p.sinal * curva([[0, .1], [.3, .2], [.5, .08], [.8, -.05]], ct),
            p.tornozelo.y + curva([[0, .05], [.28, .5 * forte], [.5, .03], [.75, .62 * forte], [1, .1]], ct),
            curva([[0, 0], [.3, -.62 * forte], [.5, .34], [.75, .78 * forte + .1], [1, .1]], ct));
          pitch = mix(pitch, curva([[0, .3], [.3, 1], [.5, ck.tipo === 'chute' ? .75 : .1], [1, .2]], ct), peso);
        } else v1.set(p.sinal * .15, p.tornozelo.y, curva([[0, .2], [.5, .02], [1, -.25]], ct));
        alvo.lerp(v1, peso); if (!chuta) pitch *= 1 - peso;
      }
      this.#perna(p, alvo, pitch);
    }

    // tronco, cabeça e braços
    const resp = Math.sin(this.t * 1.7) * .015 * (1 - mov);
    const giroT = -giroQ * 1.9 * this.dz - torce * 1.3;
    const curvaFrente = corre * .05 + resp + (ck ? curva([[0, 0], [.3, -.16], [.55, .22], [1, 0]], ct) * forte : 0);
    o.coluna.quaternion.setFromAxisAngle(Y, giroT * .5).multiply(q1.setFromAxisAngle(X, curvaFrente));
    o.peito.quaternion.setFromAxisAngle(Y, giroT * .5).multiply(q1.setFromAxisAngle(X, curvaFrente));
    o.pescoco.quaternion.setFromAxisAngle(X, -incl * .5 + .06);
    o.cabeca.quaternion.setFromAxisAngle(Y, (giroQ * .8 * this.dz + torce * .3)).multiply(q1.setFromAxisAngle(X, -incl * .4 - curvaFrente + .1 * peso));
    for (const b of this.bracos) {
      const osc = -Math.sin(ph + .25) * b.sinal;      // braço oposto à perna
      let gira = (osc * mix(.38, .8, corre) * this.dz + corre * .12) * mov, cot = mix(.14, mix(.35 + .18 * -osc, 1.55 - .25 * osc, corre), mov), abre = mix(.1, .2, corre);
      if (ck) {
        const opos = ck.perna !== b.s; const a = curva([[0, 0], [.3, 1], [.6, .6], [1, 0]], ct) * forte;
        gira = mix(gira, opos ? curva([[0, 0], [.3, .5], [.6, -.9], [1, 0]], ct) : .5, peso); abre = mix(abre, opos ? .25 + a * 1 : .25 + a * .5, peso); cot = mix(cot, .5, peso);
      }
      const ab = b.abre - abre;
      o['ombro' + b.s].quaternion.setFromAxisAngle(Y, -gira * .12 * b.sinal);
      o['braco' + b.s].quaternion.setFromAxisAngle(X, gira).multiply(q1.setFromAxisAngle(Z, -b.sinal * ab));
      o['antebraco' + b.s].quaternion.setFromAxisAngle(b.eixo, -cot);
      o['mao' + b.s].quaternion.setFromAxisAngle(Z, b.sinal * .08);
    }
  }

  #perna(p, alvoModelo, pitch) {
    const { o } = this, hip = o.quadril;
    q1.copy(hip.quaternion).invert();
    const A = v1.copy(alvoModelo).sub(hip.position).applyQuaternion(q1).sub(p.quadril);   // alvo no espaço do quadril
    const d = clamp(A.length(), .25, (p.l1 + p.l2) * .997), dir = A.normalize();
    const a = Math.acos(clamp((p.l1 * p.l1 + d * d - p.l2 * p.l2) / (2 * p.l1 * d), -1, 1));
    const polo = v2.copy(Z).applyAxisAngle(Y, p.sinal * .12).addScaledVector(dir, -dir.dot(Z)).normalize();
    const joelho = polo.multiplyScalar(Math.sin(a)).addScaledVector(dir, Math.cos(a)).multiplyScalar(p.l1);
    const jx = joelho.x, jy = joelho.y, jz = joelho.z, ax = dir.x * d, ay = dir.y * d, az = dir.z * d;
    const fx = p.sinal * Math.sin(.12), fz = Math.cos(.12);
    const coxa = o['coxa' + p.s].quaternion.setFromRotationMatrix(m2.multiplyMatrices(base(v1.set(jx, jy, jz), alvoFrente.set(fx, 0, fz).addScaledVector(Y, jz > .3 ? .6 : 0), m1), p.b1));
    q3.setFromRotationMatrix(m2.multiplyMatrices(base(v1.set(ax - jx, ay - jy, az - jz), alvoFrente.set(fx, .25, fz), m1), p.b2));
    o['canela' + p.s].quaternion.copy(q2.copy(coxa).invert()).multiply(q3);
    // pé: no espaço do modelo, só inclina
    q2.copy(hip.quaternion).multiply(q3).invert();
    o['pe' + p.s].quaternion.copy(q2).multiply(q1.setFromAxisAngle(Y, p.sinal * .12)).multiply(q3.setFromAxisAngle(X, pitch));
    o['dedos' + p.s].quaternion.setFromAxisAngle(X, -Math.max(0, pitch) * .5);
  }
}
const alvoFrente = new THREE.Vector3();
