// Preferências do aparelho (o save da carreira entra na etapa 4, em arquivo próprio).
const CHAVE = 'futebol-v2:preferencias';
const padrao = { graficos: matchMedia('(pointer: coarse)').matches ? 'baixo' : 'alto', time: 'brasil' };
export function lePrefs() { try { return { ...padrao, ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch { return { ...padrao }; } }
export function gravaPrefs(p) { try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* navegação privada */ } }
