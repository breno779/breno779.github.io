// Câmera lateral de transmissão: acompanha a bola com atraso suave e antecipa o movimento.
import { CAMPO } from '../config/campo.js';
export class CameraTV {
  constructor(cam) { this.cam = cam; this.x = this.z = 0; this.dist = 26; }
  atualiza(dt, bola, jog, seco = false) {
    const a = this.cam.aspect, retrato = a < 1, k = seco ? 1 : 1 - Math.exp(-dt * 2.6);
    const ax = bola.pos.x * .7 + jog.x * .3 + Math.max(-4, Math.min(4, bola.vel.x * .35)), az = bola.pos.z * .55 + jog.z * .25;
    const lx = CAMPO.comprimento / 2 - (document.body.dataset.aparelho === 'toque' ? 0 : 4);      // no toque, o gol não fica sob os botões
    this.x += (Math.max(-lx, Math.min(lx, ax)) - this.x) * k; this.z += (az - this.z) * k;
    const sep = Math.hypot(bola.pos.x - jog.x, bola.pos.z - jog.z), d = (retrato ? 27 : innerHeight < 500 ? 17.5 : 20.5) + Math.min(8, sep * .35);
    this.dist += (d - this.dist) * (seco ? 1 : 1 - Math.exp(-dt * 1.3));
    this.cam.position.set(this.x * .93, this.dist * .47, this.z + this.dist * .88); this.cam.lookAt(this.x, .6, this.z);
  }
}
