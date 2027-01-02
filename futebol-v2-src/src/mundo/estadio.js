// Estádio: gramado, linhas, gols com rede que balança, arquibancada, torcida, refletores, placas e árvores.
// Tudo que se repete usa instanciamento.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import corUrl from '../assets/grama_cor.jpg?url';
import normalUrl from '../assets/grama_normal.jpg?url';
import { CAMPO } from '../config/campo.js';
import { desenhaBandeira } from './bandeiras.js';

const C = CAMPO.comprimento / 2, L = CAMPO.largura / 2, M = CAMPO.margem, G = CAMPO.gol;
const sorte = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const tela = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const pinta = (geo, cor) => { const c = new THREE.Color(cor), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.index ? geo.toNonIndexed() : geo; };
const caixa = (w, h, d, x, y, z, cor) => pinta(new THREE.BoxGeometry(w, h, d).translate(x, y, z), cor);

export class Estadio {
  constructor(cena, g) { this.g = g; this.raiz = new THREE.Group(); cena.add(this.raiz); this.tempo = { value: 0 }; this.festa = { value: 0 }; this.redes = []; }

  async monta() {
    const ld = new THREE.TextureLoader(), [cor, normal] = await Promise.all([ld.loadAsync(corUrl), this.g.normalGrama ? ld.loadAsync(normalUrl) : null]);
    for (const t of [cor, normal]) if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.g.anisotropia; }
    cor.colorSpace = THREE.SRGBColorSpace;
    this.#gramado(cor, normal); this.#gols(); this.#arquibancada(); this.#placas(); this.#refletores(); this.#arvores(); if (this.g.grama) this.#tufos();
  }

  #gramado(cor, normal) {
    const px = this.g.normalGrama ? 40 : 24, W = CAMPO.comprimento + 2, H = CAMPO.largura + 2;
    const linhas = tela(W * px, H * px, c => {
      c.scale(px, px); c.translate(W / 2, H / 2); c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = CAMPO.linha;
      c.strokeRect(-C, -L, 2 * C, 2 * L); c.beginPath(); c.moveTo(0, -L); c.lineTo(0, L); c.stroke();
      c.beginPath(); c.arc(0, 0, CAMPO.circulo, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, .16, 0, 7); c.fill();
      const a = CAMPO.area; for (const s of [-1, 1]) {
        c.strokeRect(s > 0 ? C - a.fundo : -C, -a.largura / 2, a.fundo, a.largura); c.beginPath(); c.arc(s * (C - CAMPO.penalti), 0, .13, 0, 7); c.fill();
        for (const z of [-1, 1]) { c.beginPath(); c.arc(s * C, z * L, .8, 0, 7); c.save(); c.beginPath(); c.rect(-C, -L, 2 * C, 2 * L); c.clip(); c.beginPath(); c.arc(s * C, z * L, .8, 0, 7); c.stroke(); c.restore(); }
      }
    });
    linhas.colorSpace = THREE.NoColorSpace; linhas.anisotropy = this.g.anisotropia;
    const geo = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 160, uv.getY(i) * 160);
    const mat = new THREE.MeshStandardMaterial({ map: cor, normalMap: normal, normalScale: new THREE.Vector2(.55, .55), roughness: .92 });
    mat.envMapIntensity = .6;
    mat.onBeforeCompile = s => {
      s.uniforms.linhas = { value: linhas };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCampo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCampo = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vCampo; uniform sampler2D linhas;
        float ruido( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
          #define H( q ) fract( sin( dot( q, vec2( 127.1, 311.7 ) ) ) * 43758.5453 )
          return mix( mix( H( i ), H( i + vec2( 1, 0 ) ), f.x ), mix( H( i + vec2( 0, 1 ) ), H( i + vec2( 1, 1 ) ), f.x ), f.y ); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 perto = diffuseColor.rgb, longe = texture2D( map, vMapUv * .137 ).rgb;       // mistura duas escalas para não repetir
        vec3 grama = mix( perto, longe, .35 ) * vec3( .45, .63, .52 );
        vec2 d = vec2( ${(C + 2.5).toFixed(1)}, ${(L + 2.5).toFixed(1)} ) - abs( vCampo ); float dentro = smoothstep( 0., .05, min( d.x, d.y ) );
        float faixa = smoothstep( -.06, .06, sin( vCampo.x * ${(Math.PI / 2.5).toFixed(5)} ) * .5 );
        grama *= mix( .82, mix( .86, 1.12, faixa ), dentro );
        grama *= .86 + .28 * ruido( vCampo * .35 ) ;
        float gasto = smoothstep( 4.2, .5, length( ( abs( vCampo ) - vec2( ${(C - 1.2).toFixed(1)}, 0. ) ) * vec2( 1., .8 ) ) ) * ruido( vCampo * 2.3 );
        grama = mix( grama, vec3( .17, .14, .07 ), gasto * .38 );
        vec2 uvL = vec2( vCampo.x / ${W.toFixed(1)} + .5, .5 - vCampo.y / ${H.toFixed(1)} );
        float l = all( lessThan( abs( uvL - .5 ), vec2( .5 ) ) ) ? texture2D( linhas, uvL ).r : 0.;
        diffuseColor.rgb = mix( grama, vec3( .80, .84, .78 ) * ( .75 + .5 * perto.g ), l * .88 );`);
    };
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.raiz.add(m);
  }

  #gols() {
    const t = G.trave, mat = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: .3, metalness: .1 });
    const trave = mergeGeometries([new THREE.CylinderGeometry(t, t, G.altura + t * 2, 14).translate(t, G.altura / 2 + t, G.largura / 2 + t), new THREE.CylinderGeometry(t, t, G.altura + t * 2, 14).translate(t, G.altura / 2 + t, -G.largura / 2 - t),
      new THREE.CylinderGeometry(t, t, G.largura + t * 4, 14).rotateX(Math.PI / 2).translate(t, G.altura + t, 0),
      ...[-1, 1].flatMap(s => [new THREE.CylinderGeometry(.03, .03, G.altura, 8).translate(t * 2 + G.fundo, G.altura / 2, s * (G.largura / 2 + t)), new THREE.CylinderGeometry(.03, .03, G.fundo, 8).rotateZ(Math.PI / 2).translate(t + G.fundo / 2, G.altura + t, s * (G.largura / 2 + t))])]);
    const malha = tela(64, 64, c => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#fff'; c.lineWidth = 7; c.strokeRect(0, 0, 64, 64); }); malha.wrapS = malha.wrapT = THREE.RepeatWrapping; malha.anisotropy = this.g.anisotropia;
    const W = G.largura + t * 2, H = G.altura + t, F = G.fundo, tam = .13;
    const pano = (w, h, nx, ny) => { const q = new THREE.PlaneGeometry(w, h, nx, ny), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tam, uv.getY(i) * h / tam); return q; };
    const rede = mergeGeometries([pano(W, H, 24, 12).rotateY(-Math.PI / 2).translate(t * 2 + F, H / 2, 0), pano(F, H, 8, 10).translate(t * 2 + F / 2, H / 2, W / 2), pano(F, H, 8, 10).translate(t * 2 + F / 2, H / 2, -W / 2), pano(F, W, 8, 24).rotateX(-Math.PI / 2).translate(t * 2 + F / 2, H, 0)]);
    for (const s of [1, -1]) {
      const u = { bate: { value: new THREE.Vector3(0, -9, 0) }, forca: { value: 0 } };
      const mr = new THREE.MeshStandardMaterial({ map: malha, transparent: true, side: THREE.DoubleSide, roughness: .9, depthWrite: false, opacity: .8 });
      mr.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 bate; uniform float forca;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float q = exp( -dot( position - bate, position - bate ) * 1.6 ); transformed += normalize( position - vec3( .2, .9, 0. ) ) * q * forca;`); };
      const gr = new THREE.Group(); const a = new THREE.Mesh(trave, mat), b = new THREE.Mesh(rede, mr); a.castShadow = true; gr.add(a, b); gr.position.x = s * C; gr.scale.x = s; mat.side = mr.side; this.raiz.add(gr);
      this.redes.push({ s, u, v: 0, x: 0 });
    }
  }
  balancaRede(s, pos, forca) { const r = this.redes.find(r => r.s === s); r.u.bate.value.set(Math.abs(pos.x) - C, pos.y, pos.z); r.v = Math.min(forca, 25) * .28; }

  #arquibancada() {
    const deg = 9, prof = .85, alt = .45, x0 = C + M + 1.2, z0 = L + M + 1.2, partes = [], lugares = [];
    const lance = (comp, faz) => { for (let i = 0; i < deg; i++) { const h = .9 + i * alt; faz(i, h); for (let p = -comp / 2 + .5; p < comp / 2 - .4; p += .58) if (Math.abs(((p + 100) % 12) - 6) > .6) lugares.push({ i, h, p, f: faz }); } };
    const lados = [[2 * x0 + 2, (i, h) => partes.push(caixa(2 * x0 + 2, h, prof, 0, h / 2, -(z0 + i * prof), '#9a9a97')), (i, p) => [p, -(z0 + i * prof), 0]],
      [2 * z0 - 1, (i, h) => partes.push(caixa(prof, h, 2 * z0 - 1, -(x0 + i * prof), h / 2, 0, '#9a9a97')), (i, p) => [-(x0 + i * prof), p, Math.PI / 2]],
      [2 * z0 - 1, (i, h) => partes.push(caixa(prof, h, 2 * z0 - 1, x0 + i * prof, h / 2, 0, '#9a9a97')), (i, p) => [x0 + i * prof, p, -Math.PI / 2]]];
    for (const [comp, faz, onde] of lados) { const n = lugares.length; lance(comp, faz); for (let k = n; k < lugares.length; k++) lugares[k].q = onde(lugares[k].i, lugares[k].p); }
    // muro de fundo e cobertura do lado principal
    const zf = -(z0 + deg * prof), hf = .9 + deg * alt;
    partes.push(caixa(2 * x0 + 2, hf + 2.6, .4, 0, (hf + 2.6) / 2, zf, '#c9c6bd'), caixa(2 * x0 + 4, .25, 7.5, 0, hf + 2.9, zf + 3.2, '#e6e6e3'));
    for (let x = -x0; x <= x0; x += 8) partes.push(caixa(.25, hf + 2.6, .3, x, (hf + 2.6) / 2, zf + .4, '#55606b'));
    const concreto = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); concreto.receiveShadow = true; concreto.castShadow = true; this.raiz.add(concreto);

    const o = new THREE.Object3D(), cadeira = mergeGeometries([new THREE.BoxGeometry(.44, .06, .4).translate(0, .32, .1), new THREE.BoxGeometry(.44, .42, .05).translate(0, .55, -.1), new THREE.BoxGeometry(.06, .32, .06).translate(0, .16, .05)]);
    const cad = new THREE.InstancedMesh(cadeira, new THREE.MeshStandardMaterial({ roughness: .5 }), lugares.length), cor = new THREE.Color();
    lugares.forEach((l, i) => { o.position.set(l.q[0], l.h, l.q[1]); o.rotation.y = l.q[2]; o.updateMatrix(); cad.setMatrixAt(i, o.matrix); cad.setColorAt(i, cor.set(l.i % 3 ? '#1f5fa8' : '#e8e8e8')); }); this.raiz.add(cad);

    const n = Math.min(this.g.torcida, lugares.length); if (!n) return;
    for (let i = lugares.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [lugares[i], lugares[j]] = [lugares[j], lugares[i]]; }
    // cor 1,1,1 = camisa (recebe a cor da instância); resto já pintado
    const gente = mergeGeometries([pinta(new THREE.CapsuleGeometry(.19, .34, 3, 7).scale(1, 1, .7).translate(0, .78, .02), '#ffffff'), pinta(new THREE.SphereGeometry(.115, 7, 6).translate(0, 1.24, .03), '#a8754f'), pinta(new THREE.SphereGeometry(.122, 7, 4, 0, 6.3, 0, 1.5).translate(0, 1.26, .01), '#20160f'),
      caixa(.34, .16, .42, 0, .44, .2, '#2a3340'), ...[-1, 1].map(s => pinta(new THREE.CapsuleGeometry(.05, .38, 2, 5).rotateX(-.9).translate(s * .24, .82, .17), '#a8754f'))]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), t = this.tempo, f = this.festa;
    mat.onBeforeCompile = s => { s.uniforms.tempo = t; s.uniforms.festa = f; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tempo, festa;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float id = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3, r = fract( sin( id * 12.99 ) * 437.58 );
        transformed.y += abs( sin( tempo * ( 1.5 + r + festa * 6. ) + id ) ) * ( .02 + festa * .38 * r ); transformed.x += sin( tempo * .8 + id ) * .03 * position.y;
        if ( abs( position.x ) > .19 && position.y > .55 ) transformed.y += festa * .5 * step( .35, r );`)
      .replace('#include <color_vertex>', `vColor = vec4( color, 1. ); if ( color.r > .99 && color.b > .99 ) vColor.rgb *= instanceColor;`); };
    const torc = new THREE.InstancedMesh(gente, mat, n), cores = ['#f2cf1a', '#f2cf1a', '#1c8a45', '#7dbde8', '#eef2f5', '#eef2f5', '#2b3a55', '#a83232', '#55585e'];
    for (let i = 0; i < n; i++) { const l = lugares[i]; o.position.set(l.q[0], l.h, l.q[1]); o.rotation.y = l.q[2] + (sorte() - .5) * .5; const k = .9 + sorte() * .18; o.scale.set(k, k, k); o.updateMatrix(); torc.setMatrixAt(i, o.matrix); torc.setColorAt(i, cor.set(cores[Math.floor(sorte() * cores.length)]).multiplyScalar(.75 + sorte() * .3)); }
    this.raiz.add(torc);

    const fl = tela(512, 128, (c) => { c.save(); desenhaBandeira(c, 'brasil', 256, 128); c.translate(256, 0); desenhaBandeira(c, 'argentina', 256, 128); c.restore(); });
    const geos = []; for (let i = 0; i < 8; i++) { const p = new THREE.PlaneGeometry(3.4, 1.9), uv = p.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) / 2 + (i % 2) / 2); geos.push(p.translate(-x0 + 4 + i * 8, hf + 1.3, zf + .62)); }
    this.raiz.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: fl, roughness: .85 })));
  }

  #placas() {
    const marcas = [['PADARIA AURORA', '#123a6b', '#ffd34d'], ['SUCO DO VALE', '#e2571e', '#ffffff'], ['RÁDIO BAIRRO 98', '#101418', '#58e0b0'], ['CAFÉ SERRA ALTA', '#4b2a18', '#ffe9c9'], ['OFICINA DO ZECA', '#c9202c', '#ffffff'], ['FUTEBOL 3D · BETA', '#0d7a3f', '#ffffff']];
    const t = tela(1024, 768, c => marcas.forEach(([txt, a, b], i) => { c.fillStyle = a; c.fillRect(0, i * 128, 1024, 128); c.fillStyle = b; c.font = '900 84px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 512, i * 128 + 68, 960); })); t.anisotropy = this.g.anisotropia;
    const geos = []; let k = 0; const w = 6, h = .85, mx = C + M - .3, mz = L + M - .3;
    const poe = (x, z, r) => { const p = new THREE.BoxGeometry(w - .06, h, .12), uv = p.attributes.uv, i = k++ % marcas.length; for (let q = 0; q < uv.count; q++) { const frente = q >= 16 && q < 20; uv.setXY(q, frente ? uv.getX(q) : .002, (frente ? uv.getY(q) : .5) / 6 * .98 + 1 - (i + 1) / 6 + .002); } geos.push(p.rotateY(r).translate(x, h / 2, z)); };
    for (let x = -mx + w / 2; x < mx - 1; x += w) poe(x, -mz, 0);
    for (let z = -mz + w / 2; z < mz - 1; z += w) { poe(-mx, z, Math.PI / 2); poe(mx, z, -Math.PI / 2); }
    const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: t, roughness: .45 })); m.castShadow = m.receiveShadow = true; this.raiz.add(m);
  }

  #refletores() {
    const geo = mergeGeometries([pinta(new THREE.CylinderGeometry(.16, .3, 17, 10).translate(0, 8.5, 0), '#8d959c'), caixa(4, 2.2, .25, 0, 17.6, 0, '#4b535b'), ...[...Array(12)].map((_, i) => pinta(new THREE.CylinderGeometry(.27, .2, .25, 10).rotateX(Math.PI / 2).translate(-1.45 + (i % 4) * .97, 17 + Math.floor(i / 4) * .62, .2), '#f5f6f0'))]);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 }), 4), o = new THREE.Object3D();
    [[-C - 7, -L - 15], [C + 7, -L - 15], [-C - 15, L + 9], [C + 15, L + 9]].forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.y = Math.atan2(-x, -z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; this.raiz.add(m);
  }

  #arvores() {
    const copa = new THREE.IcosahedronGeometry(1, 2), p = copa.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .2 * Math.sin(p.getX(i) * 7 + p.getY(i) * 5) * Math.cos(p.getZ(i) * 6); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } copa.attributes.normal.copy(p); copa.normalizeNormals();
    const geo = mergeGeometries([pinta(new THREE.CylinderGeometry(.16, .26, 3, 7).translate(0, 1.5, 0), '#5a4331'), ...[[0, 4.3, 0, 1.9], [1, 3.6, .4, 1.3], [-.9, 3.7, -.5, 1.35]].map(([x, y, z, s]) => pinta(copa.clone().scale(s, s * .85, s).translate(x, y, z), '#3f6b2c'))].map(q => { q.deleteAttribute('uv'); return q; }));
    const n = this.g.arvores, m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), n), o = new THREE.Object3D(), cor = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = -Math.PI * sorte() * 1.3 + .47, r = 52 + sorte() * 45; o.position.set(Math.cos(a) * (r + 8), 0, Math.sin(a) * r); o.rotation.y = sorte() * 6; const k = 1.1 + sorte() * 1.3; o.scale.set(k, k * (.9 + sorte() * .3), k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, cor.setHSL(.25 + sorte() * .05, .3, .6 + sorte() * .35)); }
    this.raiz.add(m);
  }

  #tufos() {
    const g = new THREE.BufferGeometry(), v = [], c = []; for (let i = 0; i < 3; i++) { const a = i * 2.1, x = Math.cos(a) * .03, z = Math.sin(a) * .03; v.push(x - .012, 0, z, x + .012, 0, z, x * 2.2, .09 + i * .015, z * 2.2); c.push(.10, .17, .04, .10, .17, .04, .24, .36, .10); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill([0, 1, 0]).flat(), 3));
    const n = this.g.grama, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { let x, z; do { x = (sorte() * 2 - 1) * (C + M); z = (sorte() * 2 - 1) * (L + M); } while (Math.abs(x) < C + 2.6 && Math.abs(z) < L + 2.6); o.position.set(x, 0, z); o.rotation.y = sorte() * 6; const k = .7 + sorte() * .8; o.scale.set(k, k, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.receiveShadow = true; this.raiz.add(m);
  }

  atualiza(dt) {
    this.tempo.value += dt; this.festa.value = Math.max(0, this.festa.value - dt * .28);
    for (const r of this.redes) { r.v += (-130 * r.x - 7 * r.v) * dt; r.x += r.v * dt; r.u.forca.value = Math.max(-.25, Math.min(.5, r.x)); }
  }
}
