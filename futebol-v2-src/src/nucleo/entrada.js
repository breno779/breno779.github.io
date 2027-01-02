// Junta teclado, controle e toque em um só comando: { x, z, pique, passe, chute }.
import { TECLAS, PS5, ZONA_MORTA } from '../config/controles.js';

export class Entrada {
  constructor(el) {
    this.teclas = new Set(); this.trava = new Set(); this.toque = { x: 0, z: 0, pique: false, botoes: new Set() };
    this.aparelho = matchMedia('(pointer: coarse)').matches ? 'toque' : 'teclado'; this.antesPad = {}; this.presos = new Set(); this.ouvintes = {};
    addEventListener('keydown', e => {
      if (e.repeat) return; this.#usa('teclado'); this.teclas.add(e.code);
      for (const a in TECLAS) if (TECLAS[a].includes(e.code)) { this.trava.add(a); this.ouvintes[a]?.(); if (!e.target.closest?.('.tela')) e.preventDefault(); }
    });
    addEventListener('keyup', e => this.teclas.delete(e.code));
    addEventListener('blur', () => this.solta()); document.addEventListener('visibilitychange', () => document.hidden && this.solta());
    this.#toque(el);
  }
  em(acao, fn) { this.ouvintes[acao] = fn; }
  solta() { this.teclas.clear(); this.trava.clear(); this.toque.botoes.clear(); this.toque.x = this.toque.z = 0; this.toque.pique = false; this.soltaToque?.(); this.presos = new Set(Object.keys(this.antesPad).filter(a => this.antesPad[a])); }
  #usa(a) { if (this.aparelho !== a) { this.aparelho = a; this.aoTrocar?.(a); } }

  #toque(el) {
    const zona = el.querySelector('#zona'), base = el.querySelector('#manche'), pino = base.firstElementChild, R = 58; let id = null, cx = 0, cy = 0;
    const move = e => {
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1;
      this.toque.pique = d > R * 1.45;                          // empurrar além da borda = correr
      const k = Math.min(1, d / R) / d; this.toque.x = dx * k; this.toque.z = dy * k;
      const p = Math.min(d, R) / d; pino.style.transform = `translate(${dx * p}px,${dy * p}px)`; base.classList.toggle('pique', this.toque.pique);
    };
    const fim = e => { if (e && e.pointerId !== id) return; id = null; this.toque.x = this.toque.z = 0; this.toque.pique = false; pino.style.transform = ''; base.classList.remove('pique', 'ativo'); base.style.left = base.style.top = ''; };
    zona.addEventListener('pointerdown', e => {
      if (id !== null) return; id = e.pointerId; zona.setPointerCapture(id); this.#usa('toque');
      cx = e.clientX; cy = e.clientY; base.classList.add('ativo'); base.style.left = cx + 'px'; base.style.top = cy + 'px'; move(e);
    });
    zona.addEventListener('pointermove', e => e.pointerId === id && move(e));
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zona.addEventListener(ev, fim);
    const bts = [...el.querySelectorAll('[data-acao]')];
    for (const b of bts) {
      const a = b.dataset.acao, larga = () => { this.toque.botoes.delete(a); b.classList.remove('aperta'); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.#usa('toque'); this.toque.botoes.add(a); this.trava.add(a); b.classList.add('aperta'); this.ouvintes[a]?.(); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, larga);
    }
    this.soltaToque = () => { fim(); bts.forEach(b => b.classList.remove('aperta')); };
  }

  /** Lê o controle e devolve só o que mudou agora (para menus) e o que está apertado. */
  #pad() {
    const p = [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected); const r = { x: 0, z: 0, on: {} }; this.novos = new Set();
    if (!p) return r;
    for (const a in PS5) { r.on[a] = PS5[a].some(i => p.buttons[i]?.pressed || p.buttons[i]?.value > .4); if (r.on[a] && !this.antesPad[a]) { this.novos.add(a); this.ouvintes[a]?.(); this.#usa('controle'); } this.antesPad[a] = r.on[a];
      if (!r.on[a]) this.presos.delete(a); else if (this.presos.has(a)) r.on[a] = false; }   // botão que fechou o menu só vale depois de solto
    const x = p.axes[0] || 0, y = p.axes[1] || 0, d = Math.hypot(x, y);
    if (d > ZONA_MORTA) { const k = Math.min(1, (d - ZONA_MORTA) / (.95 - ZONA_MORTA)) / d; r.x = x * k; r.z = y * k; this.#usa('controle'); }
    return r;
  }

  le() {
    const pad = this.#pad(), on = a => TECLAS[a].some(c => this.teclas.has(c)) || this.trava.has(a) || pad.on[a];
    let x = (on('direita') ? 1 : 0) - (on('esquerda') ? 1 : 0), z = (on('baixo') ? 1 : 0) - (on('cima') ? 1 : 0);
    const d = Math.hypot(x, z); if (d > 1) { x /= d; z /= d; }
    if (!d) { x = pad.x || this.toque.x; z = pad.z || this.toque.z; }
    const b = a => on(a) || this.toque.botoes.has(a);
    const cmd = { x, z, pique: b('pique') || this.toque.pique, passe: b('passe'), chute: b('chute') };
    this.trava.clear(); return cmd;                              // trava: toque rapidíssimo não se perde entre quadros
  }
}
