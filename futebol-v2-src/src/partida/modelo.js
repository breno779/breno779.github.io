// Carrega o jogador uma vez e cria cópias com uniforme próprio.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import url from '../assets/jogador.glb?url';
import { texturaUniforme, texturaRugosidade } from './uniforme.js';

let original;
export async function carregaModelo() { original ??= (await new GLTFLoader().loadAsync(url)).scene; }

export function criaCorpo(time, atleta, g) {
  const raiz = clone(original);
  const kit = atleta.posicao === 'GOL' ? time.goleiro : time.uniforme;
  const mat = new THREE.MeshStandardMaterial({ map: texturaUniforme(kit, atleta, g.texturaJogador), roughnessMap: texturaRugosidade(),
    roughness: 1, metalness: 0, vertexColors: true, side: THREE.DoubleSide });
  raiz.traverse(m => {
    if (!m.isMesh) return;
    m.visible = m.name === g.modelo; m.material = mat; m.castShadow = true; m.receiveShadow = g.sombraNoJogador; m.frustumCulled = false;
  });
  return raiz;
}
