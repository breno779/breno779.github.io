/* =====================================================================
 * UCM Watchlist — v40 — 📅 Temporadas da Guerras Secretas (18/12/2026, pedido)
 *
 * A tabela geral (Liga do Infinito, a lista toda) continua só como visual. À parte, a lista é
 * dividida em 4 TEMPORADAS, pelos cortes de 25%, 50%, 75% e 100% dos títulos concluídos:
 *   · cada temporada é uma Liga nova com todos os títulos terminados até o corte (os antigos jogam
 *     todas; os novos vão entrando) — menos os rebaixados da temporada anterior;
 *   · no fim da temporada: ♾️ Copa do Infinito (os de cima), 🌐 Copa Nexus (os do meio) e os 12
 *     últimos são rebaixados e jogam a ⛓️ Liga da Balsa logo depois (os 4 primeiros sobem de volta,
 *     os outros ficam fora da temporada seguinte) — a Balsa da T8 define os 4 piores da lista;
 *   · 🌀 Super Mundial: campeões das temporadas (Liga, Copa do Infinito, Copa Nexus) + Copa dos
 *     Campeões; o resto pelo 📈 ranking geral (tabela da Liga do Infinito), que entra
 *     nos potes mais fracos (chave mais difícil). Cabeças de chave: campeões da Copa do Infinito, depois
 *     os da Copa Nexus. 🔁 Recopa (campeões da T8) vale só o título.
 *   (18/12/2026: passou de 4 pra 8 temporadas, uma a cada 12,5%)
 *   · Copas extras e Copas Surpresa não dão vaga; contam na 🏛️ Estante de títulos.
 * Resultados das ligas guardados compactos (índices), pra caber no aparelho.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40 || !V40.ligaMainList || !V40._fim) return;
  const F = V40._fim, esc = F.esc;
  // 18/12/2026 (pedido): 8 temporadas, uma a cada 12,5% da lista — mais vagas de campeão no Mundial
  // 19/12/2026 (pedido): temporadas quinzenais — fecham todo dia 01 e 15, até 01/12/2027 (25 no total).
  // T1 e T2 ficam como eram (corte em 12,5% e 25% da lista, congelado).
  const SEASON_DATES = (() => { const out = []; for (let m = 1; m <= 11; m++) { const mm = String(m).padStart(2, '0'); out.push(`2027-${mm}-01`, `2027-${mm}-15`); } out.push('2027-12-01'); return out; })();
  const NT = 2 + SEASON_DATES.length;   // 25
  const OLD_CUTS = [1 / 8, 2 / 8];
  const NAMES = Array.from({ length: NT }, (_, i) => 'T' + (i + 1));
  const LAST = NT;
  const closeDate = k => k >= 3 ? SEASON_DATES[k - 3] : null;
  const dayBefore = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - 1); return x.toISOString().slice(0, 10); };
  const pct = k => String(Math.round(OLD_CUTS[k - 1] * 1000) / 10).replace('.', ',');
  const whenTxt = k => k <= 2 ? `${pct(k)}% da lista` : `${V40.fmtBR(closeDate(k), true)}`;
  const REL = 12;
  // 🔄 27/12/2026 (pedido): da T3 em diante, as copas e a Balsa montadas com a tabela da Tk rodam
  // JUNTO com a Liga da T(k+1) (como a Libertadores/Série B) e todos os campeões saem no fechamento
  // da T(k+1). Por isso elas levam o nome da T(k+1). Quem sobe da Balsa entra só na T(k+2).
  const CL = k => k >= 3 ? (k < NT ? NAMES[k] : 'Final') : NAMES[k - 1];
  const UPTO = k => k >= 3 ? (NAMES[k + 1] || 'próxima temporada') : (NAMES[k] || 'próxima temporada');
  V40.tempCupLabel = CL;
  const d10 = x => String(x || '').slice(0, 10);

  // ---------- quando cada título ficou pronto ----------
  function epsDates() { const m = {}; (V40.get('eps-log', []) || []).forEach(x => { const k = x.k + '|' + x.e; if (!m[k] || x.d > m[k]) m[k] = x.d; }); return m; }
  function teamDate(t, log) {
    let mx = '';
    (t.units || []).forEach(u => {
      let d = '';
      if (u.it.done) d = d10(u.it.completedAt) || '0000-00-00';
      else {
        const to = u.to != null ? u.to : ((typeof extractEpsCount === 'function' ? extractEpsCount(u.it.text) : 0) || 0);
        for (let e = u.from || 0; e < to; e++) { const x = log[u.it.key + '|' + e]; if (x && x > d) d = x; }
        if (!d) d = V40.today();
      }
      if (d > mx) mx = d;
    });
    return mx || '0000-00-00';
  }
  // data em que a lista chegou a 25/50/75/100% (null = ainda não chegou)
  function cutoffs() {
    let old = V40.get('temp-cuts-old', null);
    if (!old || old.length < 2 || !old[0] || !old[1]) {
      const all = (typeof items !== 'undefined' ? items : []);
      const done = all.filter(i => i.done).map(i => d10(i.completedAt) || '0000-00-00').sort();
      old = OLD_CUTS.map(c => { const need = Math.ceil(all.length * c); return done.length >= need ? done[need - 1] : null; });
      if (old[0] && old[1]) V40.set('temp-cuts-old', old);
    }
    const t0 = V40.today();
    // temporada quinzenal: o corte é o dia anterior ao fechamento (quem você terminar no dia 01/15 já é da próxima)
    return Array.from({ length: NT }, (_, i) => i < 2 ? old[i] : (t0 >= SEASON_DATES[i - 2] ? dayBefore(SEASON_DATES[i - 2]) : null));
  }
  V40.tempCutoffs = cutoffs;

  // ---------- estado de cada temporada (compacto) ----------
  const KEY = k => 'temp' + k;
  const get = k => V40.get(KEY(k), null);
  let putWarn = 0;
  const put = (k, st) => { if (!V40.set(KEY(k), st) && Date.now() - putWarn > 60000) { putWarn = Date.now(); V40.toast('⚠️ Não deu pra salvar a temporada — espaço do aparelho cheio (Config ▸ 📦 Espaço usado)'); } };
  const pk = (i, j) => (i < j ? i + '_' + j : j + '_' + i);

  // quem joga a temporada k: tudo pronto até o corte, menos os rebaixados da anterior
  function eligible(k, cuts, live) {
    const log = epsDates();
    const cut = cuts[k - 1];
    let T = live.filter(t => !cut || teamDate(t, log) <= cut);
    if (k >= 4) {
      // jeito novo: quem caiu na T(k-1) joga a Balsa durante a Tk inteira; quem ficou na Balsa anterior também
      const out = new Set(relegated(k - 1).concat(sittingOut(k - 2)));
      T = T.filter(t => !out.has(t.pid));
    } else if (k > 1) { const out = sittingOut(k - 1); T = T.filter(t => !out.includes(t.pid)); }
    return T;
  }
  // a temporada k pode começar? T1 sempre; as outras quando a anterior terminou a liga
  function canOpen(k) { return k === 1 || leagueDone(k - 1); }
  function sync(k) {
    if (!canOpen(k)) return get(k);
    const cuts = cutoffs(), live = V40.ligaTeams();
    let st = get(k);
    if (!st) st = { teams: [], res: {}, sc: {}, log: [], created: new Date().toISOString() };
    const have = new Set(st.teams);
    let add = 0;
    const el = eligible(k, cuts, live), elS = new Set(el.map(t => t.pid));
    el.forEach(t => { if (!have.has(t.pid)) { st.teams.push(t.pid); add++; } });
    // quem virou rebaixado depois (e ainda não jogou nada nesta temporada) sai; quem voltou, volta
    const out0 = JSON.stringify(st.out || []);
    st.out = (st.out || []).filter(p => !elS.has(p));
    if (k > 1) st.teams.forEach((p, i) => { if (elS.has(p) || st.out.includes(p)) return; if (!Object.keys(st.res).some(key => key.split('_').map(Number).includes(i))) st.out.push(p); });
    if (!st.out.length) delete st.out;
    if (JSON.stringify(st.out || []) !== out0) add++;
    if (add || !get(k)) put(k, st);
    return st;
  }
  function members(k, st) { const by = F.liveBy(), out = st.out || [], dq = k >= 3 && V40.ligaDQ ? V40.ligaDQ() : {}; return (st.teams || []).map((p, i) => ({ i, t: by[p] })).filter(x => x.t && !out.includes(x.t.pid) && !dq[x.t.pid]); }
  function standings(k, st) {
    st = st || get(k); if (!st) return [];
    const M = members(k, st), R = {};
    M.forEach(x => { R[x.i] = { i: x.i, pid: x.t.pid, t: x.t, name: x.t.name, icon: x.t.icon, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, P: 0 }; });
    Object.keys(st.res).forEach(key => {
      const [i, j] = key.split('_').map(Number);
      // desclassificado (T3 em diante): some da tabela, quem jogou contra mantém os pontos
      const dq = k >= 3 && V40.ligaDQ ? V40.ligaDQ() : {}, gh = n => dq[(st.teams || [])[n]] ? { J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, P: 0 } : null;
      const A = R[i] || gh(i), B = R[j] || gh(j); if (!A || !B || (!R[i] && !R[j])) return;
      const r = st.res[key], g = V40.futGoals(st.sc[key], r);
      A.J++; B.J++; A.GP += g[0]; A.GC += g[1]; B.GP += g[1]; B.GC += g[0];
      if (r === 'd') { A.E++; B.E++; A.P++; B.P++; } else if (r === 'a') { A.V++; B.D++; A.P += 3; } else { B.V++; A.D++; B.P += 3; }
    });
    // 🏳️ W.O. (25/12/2026, pedido): time desclassificado que estava na temporada (X-Men Animada) — quem
    // nunca jogou contra ele ganha 3 pts (3×0), pra todo mundo ficar com o mesmo número de jogos
    if (k >= 3 && V40.ligaDQ) {
      const dq = V40.ligaDQ();
      (st.teams || []).forEach((p, g) => { if (!dq[p]) return; Object.values(R).forEach(A => { if (A.i === g || st.res[pk(A.i, g)]) return; A.J++; A.V++; A.P += 3; A.GP += 3; A.wo = (A.wo || 0) + 1; }); });
    }
    const out = Object.values(R).map(x => Object.assign(x, { SG: x.GP - x.GC })).sort((p, q) => (q.P - p.P) || (q.V - p.V) || (q.SG - p.SG) || (q.GP - p.GP) || p.name.localeCompare(q.name, 'pt-BR'));
    // troca de posição decidida à mão (ex.: Elektra rebaixada no lugar do 1º da zona, 18/12/2026)
    // ⚠️ punição (18/12/2026, Elektra na T2): escalou jogador irregular — perde os pontos que precisar
    // pra ser a 1ª rebaixada, e o 1º rebaixado (b) se salva. Nenhum jogo é apagado.
    // ⚠️ punição: perde só o necessário pra ficar abaixo do 1º rebaixado (b), podendo ficar negativo;
    // a tabela continua por pontos (sem posição forçada)
    let resort = false;
    // ⚠️ punição manual (botão "Punir time")
    Object.keys(st.pen || {}).forEach(p => { const A = out.find(x => x.pid === p); if (A && st.pen[p]) { A.pen = (A.pen || 0) + st.pen[p]; A.P -= st.pen[p]; resort = true; } });
    (st.swap || []).forEach(([a, b]) => {
      const A = out.find(x => x.pid === a), B = out.find(x => x.pid === b); if (!A || !B) return;
      if (A.P >= B.P) { A.pen = A.P - (B.P - 1); A.P = B.P - 1; resort = true; }
    });
    if (resort) out.sort((p, q) => (q.P - p.P) || (q.V - p.V) || (q.SG - p.SG) || (q.GP - p.GP) || p.name.localeCompare(q.name, 'pt-BR'));
    return out.map((x, n) => Object.assign(x, { pos: n + 1 }));
  }
  function progress(k, st) {
    st = st || get(k); if (!st) return { n: 0, played: 0, total: 0 };
    const M = members(k, st), ids = new Set(M.map(x => x.i));
    const played = Object.keys(st.res).filter(key => { const [i, j] = key.split('_').map(Number); return ids.has(i) && ids.has(j); }).length;
    return { n: M.length, played, total: M.length * (M.length - 1) / 2 };
  }
  function leagueDone(k) {
    const st = get(k); if (!st) return false;
    if (st.closed) return true;
    const cuts = cutoffs(); if (!cuts[k - 1]) return false;
    const p = progress(k, st);
    return p.n >= 2 && p.played >= p.total;
  }
  // divisão da tabela final de uma temporada
  // divisão proporcional (temporadas pequenas também têm as 3 competições): ~20% pra Balsa (até 12),
  // e do resto ~62% pra Copa do Infinito (até 64) e o que sobra pra Copa Nexus — sempre em grupos de 4
  // 21/12/2026 (pedido): da T3 em diante caem só 4 (o mesmo tanto que sobe da Balsa); a sobra que não fecha
  // grupo de 4 vai pra Copa Nexus (alguns grupos ficam com 5)
  const BALSA_MAX = 20;
  // 😮‍💨 desgaste de quem domina (21/12/2026, pedido): títulos nas 2 últimas temporadas fechadas (Liga, Copa do
  // Infinito, Copa Nexus, Recopa, Copa Quântica) tiram de 3% a 5% da força. Ninguém é rebaixado por isso — só complica.
  let fatC = null, fatAt = 0;
  // 22/12/2026: desgaste REMOVIDO a pedido — ninguém perde força por ter ganhado títulos
  V40.teamFatigue = function () { return 0; };
  V40._teamFatigueOld = function (t) {
    if (!t || !t.pid) return 0;
    if (!fatC || Date.now() - fatAt > 4000) {
      fatC = {}; fatAt = Date.now();
      try {
        const done = []; for (let k = NT; k >= 1 && done.length < 2; k--) if (leagueDone(k)) done.push(k);
        done.forEach(k => {
          const add = p => { if (p) fatC[p] = (fatC[p] || 0) + 1; };
          add((standings(k)[0] || {}).pid);
          ['inf', 'nex', 'rc', 'cb'].forEach(x => add(champOf(`temp${k}-${x}`)));
        });
      } catch (e) {}
    }
    const n = fatC[t.pid] || 0;
    return n ? Math.min(0.05, 0.02 + 0.01 * n) : 0;   // 1 título −3%, 2 −4%, 3 ou mais −5%
  };
  function split(n, k) {
    if (k >= 4) {
      // 01/01/2027 (pedido): cai 20% da Liga (arredondado, no mínimo 4) — mais times, mais rebaixados.
      // A Balsa pode ter até metade do tamanho da Liga; quem sobe de lá é calculado em upPlan()
      const pio = Math.max(4, Math.round(n * 0.2)); if (n - pio < 8) return { inf: Math.max(0, n - pio), nex: 0, pio };
      const inf = Math.min(64, 4 * Math.floor(((n - pio) * 0.62) / 4));
      return { inf, nex: n - pio - inf, pio };
    }
    if (k >= 3) {
      // 21/12/2026 (pedido): a Liga da Balsa vai enchendo até 20 times (o máximo) — cai quem falta pra completar 20
      // (no mínimo 4); cheia, cai o mesmo tanto que sobe (4)
      let stuck = 0; try { stuck = sittingOut(k - 1).length; } catch (e) {}
      const pio = Math.max(4, BALSA_MAX - stuck); if (n - pio < 8) return { inf: Math.max(0, n - pio), nex: 0, pio };
      const inf = Math.min(64, 4 * Math.floor(((n - pio) * 0.62) / 4));
      return { inf, nex: n - pio - inf, pio };
    }
    let pio = Math.min(REL, Math.max(4, Math.round(n * 0.2)));
    if (n - pio < 8) return { inf: Math.max(0, n - pio), nex: 0, pio };
    let inf = Math.min(64, 4 * Math.floor(((n - pio) * 0.62) / 4));
    let nex = Math.max(0, n - pio - inf);
    if (nex % 4) { pio += nex % 4; nex -= nex % 4; }
    return { inf, nex, pio };
  }
  V40.tempSplit = split;
  // ⛓️ Liga da Balsa (repescagem dos rebaixados, logo depois da temporada): os 4 primeiros sobem de
  // volta pra temporada seguinte; os outros ficam de fora dela (e voltam na outra)
  const promoN = k => { const ed = V40.get(`temp${k}-sb`, null); const n = ed ? ed.seeds.length : REL; return Math.max(1, Math.floor(n / 3)); };
  // 🟢🟠 regulamento da Série B (21/12/2026, pedido, da T3 em diante): 1º e 2º sobem direto; 3º ao 6º jogam a
  // repescagem (turno e returno) e os 2 primeiros dela sobem também — sempre 4
  const SERIEB = k => k >= 3 && k < LAST;
  // ⬆️ 01/01/2027 (pedido): quantos sobem da Balsa da T(k+1) (montada com a tabela da Tk) — proporcional.
  // Caem R = 20% da Liga que está rodando junto; a Balsa pode ter até metade da Liga. Enquanto ela não
  // enche, sobem 6; cheia, sobe o mesmo tanto que cai. Metade sobe direto, a outra metade sai de uma
  // repescagem com o dobro de times (ex.: 6 → 3 direto + repescagem do 4º ao 9º, sobem 3).
  const upMemo = {};
  function upPlan(k) {
    const m = upMemo[k]; if (m && Date.now() - m.t < 1500) return m.v;
    const v = upPlan0(k); upMemo[k] = { t: Date.now(), v }; return v;
  }
  function upPlan0(k) {
    const sb = V40.get(`temp${k}-sb`, null), B = sb && Array.isArray(sb.seeds) ? sb.seeds.length : 20;
    const rp = V40.get(`temp${k}-sbp`, null);
    if (rp && Array.isArray(rp.seeds) && rp.direct) return { P: rp.direct + rp.seeds.length / 2, direct: rp.direct, rep: rp.seeds.length / 2, B, frozen: true };
    if (sb && sb.up) return Object.assign({ B }, sb.up);
    let n = 0; try { n = standings(k + 1).length; } catch (e) {}
    if (!n) { try { n = eligible(k + 1, cutoffs(), V40.ligaTeams()).length; } catch (e) {} }
    if (!n) return { P: 4, direct: 2, rep: 2, B };
    const R = Math.max(4, Math.round(n * 0.2)), cap = Math.floor(n / 2);
    let P = Math.min(R, Math.max(6, B + R - cap)); P = Math.max(2, Math.min(P, Math.floor(B / 2)));
    const direct = Math.ceil(P / 2), rep = P - direct;
    return { P, direct, rep, B, R, cap, n };
  }
  V40.tempUpPlan = upPlan;
  function promoted(k) {
    if (SERIEB(k)) {
      const ed = V40.get(`temp${k}-sb`, null); if (!ed || !ed.champion) return [];
      const U = upPlan(k);
      let up = []; try { up = (F.solve(ed).table || []).slice(0, U.direct).map(r => r.pid); } catch (e) {}
      const rp = V40.get(`temp${k}-sbp`, null);
      if (rp && rp.champion) { try { up = up.concat((F.solve(rp).table || []).slice(0, U.rep).map(r => r.pid)); } catch (e) {} }
      return up;
    }
    const ed = V40.get(`temp${k}-sb`, null); if (!ed || !ed.champion) return []; try { const S = F.solve(ed); return (S.table || []).slice(0, promoN(k)).map(r => r.pid); } catch (e) { return []; } }
  function sittingOut(k) { const pr = promoted(k); return relegated(k).filter(p => !pr.includes(p)); }
  V40.tempSittingOut = sittingOut;
  function relegated(k) {
    // a Liga da Balsa já montada é quem manda (não muda se a tabela mexer depois)
    const sbEd = V40.get(`temp${k}-sb`, null); if (sbEd && Array.isArray(sbEd.seeds)) return sbEd.seeds.slice();
    if (!leagueDone(k)) return [];
    const tb = standings(k); const s = split(tb.length, k);
    return tb.slice(tb.length - s.pio).map(r => r.pid);
  }
  // 🎉 abertura (18/12/2026): o campeão da Liga da temporada anterior faz o 1º jogo, contra o vice dela.
  // st.order: confrontos marcados pra logo depois da abertura (ex.: um resultado guardado pro 2º jogo)
  function openingPair(k, st, M) {
    if (k < 2 || !leagueDone(k - 1)) return null;
    const tb0 = standings(k - 1); const c = tb0[0], v = tb0[1];
    if (!c) return null;
    const A = M.find(x => x.t.pid === c.pid); if (!A) return null;
    let B = v && M.find(x => x.t.pid === v.pid);
    if (!B) B = M.find(x => x !== A);
    return B ? [A, B] : null;
  }
  // times marcados como vistos HOJE que ainda estão atrás dos outros (quantos jogos faltam pra alcançar)
  function newToday(k, st, M) {
    M = M || members(k, st); const t0 = V40.today(), J = {};
    M.forEach(x => { J[x.i] = 0; });
    Object.keys(st.res || {}).forEach(key => { const [i, j] = key.split('_').map(Number); if (i in J) J[i]++; if (j in J) J[j]++; });
    const isNew = x => (x.t.units || []).some(u => u.it && u.it.done && String(u.it.completedAt || '').slice(0, 10) === t0);
    const nw = M.filter(isNew), set = new Set(nw.map(x => x.i));
    const others = M.filter(x => !set.has(x.i)).map(x => J[x.i]), mx = others.length ? Math.max(...others) : 0;
    const list = nw.map(x => ({ x, need: Math.min(mx - J[x.i], M.filter(y => y.i !== x.i && !st.res[pk(x.i, y.i)]).length) })).filter(o => o.need > 0);
    return { list, set, J, need: list.reduce((a, o) => a + o.need, 0) };
  }
  function seasonEq(k, st, M) {
    M = M || members(k, st);
    const byI = new Set(M.map(x => x.i));
    let eq = st.eq;
    const valid = eq && eq.n === M.length && Array.isArray(eq.keys) && eq.keys.every(key => key.split('_').every(i => byI.has(+i))) && eq.keys.some(key => !st.res[key]);
    if (valid) return eq;
    const had = !!st.eq;
    const ids = M.map(x => x.i), J = {}; ids.forEach(i => { J[i] = 0; });
    const dq = V40.ligaDQ ? V40.ligaDQ() : {}, ghost = n => !!dq[(st.teams || [])[n]];
    Object.keys(st.res || {}).forEach(key => { const [i, j] = key.split('_').map(Number); if ((i in J || ghost(i)) && (j in J || ghost(j))) { if (i in J) J[i]++; if (j in J) J[j]++; } });
    if (k >= 3) (st.teams || []).forEach((p, g) => { if (dq[p]) ids.forEach(i => { if (!st.res[pk(i, g)]) J[i]++; }); });   // W.O. conta como jogo
    const pl = (a, b) => !!st.res[pk(a, b)];
    const r = V40.eqPairs ? (V40.eqPairs(ids, J, pl, pk) || (V40.eqCatchUp && V40.eqCatchUp(ids, J, pl, pk))) : null;
    if (r) { st.eq = { T: r.T, keys: r.keys, n: M.length, catchUp: !!r.catchUp }; put(k, st); return st.eq; }
    if (had) { delete st.eq; put(k, st); }
    return null;
  }
  function nextPair(k, st) {
    const M = members(k, st);
    const op = openingPair(k, st, M);
    if (op && !st.res[pk(op[0].i, op[1].i)] && !(st.log || []).length) return op;
    for (const key of (st.order || [])) { if (st.res[key]) continue; const [i, j] = key.split('_').map(Number); const A = M.find(x => x.i === i), B = M.find(x => x.i === j); if (A && B) return [A, B]; }
    // 🏈 rodadas com folga (21/12/2026): time novo que entrou no meio joga toda rodada, quem está adiantado folga
    const byI = {}; M.forEach(x => { byI[x.i] = x; });
    let rr = st.rr;
    const ok = rr && Array.isArray(rr.keys) && rr.keys.every(key => key.split('_').every(i => byI[i])) && rr.keys.some(key => !st.res[key]);
    const pairOf = key => { const [i, j] = key.split('_').map(Number); return [byI[i], byI[j]]; };
    // 1) rodada começada: termina ela · 2) números diferentes: plano de igualar (22/12/2026, igual ao Ranking Geral)
    if (ok && rr.keys.some(key => st.res[key])) return pairOf(rr.keys.find(x => !st.res[x]));
    const eq = seasonEq(k, st, M);
    if (eq) { if (st.rr) { delete st.rr; put(k, st); } return pairOf(eq.keys.find(x => !st.res[x])); }
    if (!ok) {
      const pairs = V40.byeRound ? V40.byeRound(M.map(x => x.i), (a, b) => !!st.res[pk(a, b)]) : [];
      if (!pairs.length) return null;
      rr = { no: ((st.rr && st.rr.no) || 0) + 1, keys: pairs.map(([a, b]) => pk(a, b)) };
      st.rr = rr; put(k, st);
    }
    const key = rr.keys.find(x => !st.res[x]); if (!key) return null;
    const [i, j] = key.split('_').map(Number);
    return [byI[i], byI[j]];
  }
  // 🔁 nota mudou (18/12/2026): os jogos do time nas temporadas voltam pra simular (e o resultado
  // guardado dele é esquecido, pra sair de novo com a força nova)
  const cupsStarted = k => ['inf', 'nex', 'sb'].some(x => V40.get(`temp${k}-${x}`, null));
  function redoTeam(k, pid) {
    const st = get(k); if (!st) return 0;
    if (cupsStarted(k)) return 0;   // temporada já fechada (copas começaram): não mexe mais
    const idx = st.teams.indexOf(pid); if (idx < 0) return 0;
    const hit = key => key.split('_').map(Number).includes(idx);
    const gone = Object.keys(st.res).filter(hit);
    gone.forEach(key => { delete st.res[key]; delete st.sc[key]; });
    st.log = st.log.filter(key => !hit(key));
    if (st.pre) { Object.keys(st.pre.res || {}).filter(hit).forEach(key => { delete st.pre.res[key]; if (st.pre.sc) delete st.pre.sc[key]; }); }
    delete st.champAt; delete st.champ;
    put(k, st);
    const G = V40.get('temp-pre', null);
    if (G) { let ch = 0; Object.keys(G).forEach(x => { if (x.split('§').includes(pid)) { delete G[x]; ch++; } }); if (ch) V40.set('temp-pre', G); }
    return gone.length;
  }
  V40.tempRedoTeam = redoTeam;
  V40.tempRedoKeys = function (keys) {
    const ks = new Set(keys); let n = 0, names = new Set();
    let teams = []; try { teams = V40.ligaTeams(); } catch (e) { return 0; }
    teams.filter(t => (t.units || []).some(u => u.it && ks.has(u.it.key))).forEach(t => { for (let k = 1; k <= NT; k++) { const g = redoTeam(k, t.pid); if (g) { n += g; names.add(t.name); } } });
    if (n) V40.toast(`📅 Temporadas: ${n} jogo(s) de ${[...names].slice(0, 3).join(', ')} voltaram pra simular`);
    // 25/12/2026: registra no 🩺 Diagnóstico quem teve os jogos refeitos e por quê (nota de qual item mudou)
    if (n) { try { const its = (typeof items !== 'undefined' ? items : []).filter(i => ks.has(i.key)).map(i => `${(i.text || '').replace(/^\S+\s/, '').slice(0, 30)}=${i.rating || 0}`); const a = V40.get('diag-redo', []) || []; a.unshift({ at: new Date().toISOString(), who: [...names].join(', '), n, why: its.join('; ') }); V40.set('diag-redo', a.slice(0, 20)); } catch (e) {} }
    return n;
  };
  // 18/12/2026: a nota que mudou ANTES desta versão — descobre o time pelo backup que a tabela geral
  // guardou na hora (backup-redo-*) e refaz os jogos dele nas temporadas (1x)
  setTimeout(() => {
    try {
      if (V40.get('temp-redo-catch-1218', false)) return;
      V40.set('temp-redo-catch-1218', true);
      const since = new Date('2026-12-18T15:55:00-03:00').getTime();
      const cur = (V40.get('liga4', null) || {}).res || {};
      const pids = new Set();
      Object.keys(localStorage).filter(k => /^v40-backup-redo-(\d+)$/.test(k) && +k.split('-').pop() >= since).forEach(k => {
        let bk = null; try { bk = JSON.parse(localStorage.getItem(k)); } catch (e) {}
        const gone = Object.keys((bk && bk.res) || {}).filter(x => !cur[x] || (bk.score && cur[x] && JSON.stringify((V40.get('liga4', {}).score || {})[x]) !== JSON.stringify(bk.score[x])));
        const cnt = {}; gone.forEach(x => x.split('§').forEach(p => { cnt[p] = (cnt[p] || 0) + 1; }));
        const mx = Math.max(0, ...Object.values(cnt));
        if (mx >= 2) Object.keys(cnt).filter(p => cnt[p] === mx).forEach(p => pids.add(p));
      });
      let n = 0; const names = [];
      pids.forEach(p => { let g = 0; for (let k = 1; k <= NT; k++) g += redoTeam(k, p); n += g; const t = F.liveBy()[p]; if (t) names.push(t.name); });
      if (pids.size) { V40.toast(`📅 Nota mudou: ${names.join(', ')} — ${n} jogo(s) nas temporadas voltaram pra simular`); try { V40.renderLiga(); } catch (e) {} }
    } catch (e) { console.error(e); }
  }, 2500);
  const oldRedo = V40.ligaRedoKeys;
  if (oldRedo) V40.ligaRedoKeys = function (keys, why) { const r = oldRedo.apply(this, arguments); try { V40.tempRedoKeys(keys); } catch (e) {} return r; };
  // 🗓️ limite por dia das temporadas quinzenais (19/12/2026, pedido): total de rodadas de HOJE ÷ dias que faltam
  // pro fechamento. Cada título novo aumenta as rodadas, então o limite sobe junto.
  function ghostN(k, st) {
    if (k < 3 || !V40.ligaDQ) return 0;
    const dq = V40.ligaDQ(); return (st.teams || []).filter(p => dq[p]).length;
  }
  function dayInfo(k, st, pr) {
    // 25/12/2026 (pedido): os jogos contra o X-Men Animada (de verdade ou W.O.) contam como rodadas também
    const gh = ghostN(k, st);
    const n = pr.n, per = Math.max(1, Math.floor(n / 2)), rounds = (n % 2 ? n : Math.max(1, n - 1)) + gh;
    const round = Math.floor(pr.played / per) + 1 + gh, inRound = per - (pr.played % per);
    const remaining = pr.total - pr.played;
    const cd = closeDate(k), t0 = V40.today();
    if (!cd || t0 >= cd) return { limited: false, per, rounds, round, inRound, left: remaining, remaining };
    const days = Math.max(1, Math.round((new Date(cd + 'T12:00:00') - new Date(t0 + 'T12:00:00')) / 864e5));
    // 🐢 25/12/2026: ritmo pelas rodadas que FALTAM ÷ dias que faltam (antes era o total ÷ dias, e acelerava até acabar dias antes)
    const remR = Math.ceil(remaining / per), rpd = Math.max(1, Math.ceil(remR / days)), limit = rpd * per;
    const used = st.day && st.day.d === t0 ? (st.day.n || 0) : 0;
    // 🏦 o que sobrou dos dias anteriores acumula (21/12/2026)
    const bank = 0;   // o que sobrou já volta sozinho (faltam mais rodadas pros dias que restam)
    // ⚖️ fim do dia com todo mundo igual (22/12/2026): termina a rodada começada / joga o plano de igualar fora do limite
    let even = 0, evenTo = 0, inR = 0, catchUp = false;
    try {
      const rr = st.rr; inR = rr && Array.isArray(rr.keys) && rr.keys.some(x => st.res[x]) ? rr.keys.filter(x => !st.res[x]).length : 0;
      if (inR) even = inR; else { const eq = seasonEq(k, st); if (eq) { even = eq.keys.filter(x => !st.res[x]).length; evenTo = eq.T; catchUp = !!eq.catchUp; } }
    } catch (e) {}
    const left0 = Math.max(0, Math.min(limit + bank - used, remaining));
    return { limited: true, per, rounds, round, inRound, days, rpd, limit, bank, used, even, evenTo, inR, catchUp, left: Math.max(left0, Math.min(even, remaining)), remaining };
  }
  async function playLeague(k, n, btn) {
    if (V40.guard && !V40.guard()) return;
    { const st0 = get(k); if (st0) { const di = dayInfo(k, st0, progress(k, st0)); n = Math.min(n, di.left); if (n <= 0) { V40.toast('🗓️ O limite de hoje dessa temporada acabou — amanhã tem mais'); return; } } }
    let done = 0;
    try {
      while (done < n) {
        const st = get(k); const pr = nextPair(k, st); if (!pr) break;
        const [A, B] = pr; const i = Math.min(A.i, B.i), j = Math.max(A.i, B.i);
        const TA = i === A.i ? A.t : B.t, TB = i === A.i ? B.t : A.t;
        if (btn) { btn.disabled = true; btn.textContent = done ? `⏳ ${done} de ${n} jogos…` : '⏳ Escalando os times…'; }
        const key = pk(i, j), st1 = get(k);
        let pre = st1.pre && st1.pre.res ? st1.pre.res[key] : null, preSc = pre ? (st1.pre.sc || {})[key] : null;
        // jogo que já tinha acontecido nas temporadas antigas (antes de virar 8): sai igual (1x)
        if (!pre) { const G = V40.get('temp-pre', null); const pkk = TA.pid < TB.pid ? TA.pid + '§' + TB.pid : TB.pid + '§' + TA.pid; const x = G && G[pkk]; if (x) { const flip = TA.pid > TB.pid; pre = x[0] === 'd' ? 'd' : (flip ? (x[0] === 'a' ? 'b' : 'a') : x[0]); preSc = x[1] != null ? (flip ? [x[2], x[1]] : [x[1], x[2]]) : null; delete G[pkk]; V40.set('temp-pre', G); } }
        const sm = pre ? await F.replayGame({ teams: [] }, { a: TA.pid, b: TB.pid, draw: true }, pre, preSc) : await F.simGame({ teams: [] }, { a: TA.pid, b: TB.pid, draw: true });
        const st2 = get(k);
        const wasNew = (() => { try { const nt = newToday(k, st2); return nt.list.some(o => o.x.i === i || o.x.i === j); } catch (e) { return false; } })();
        st2.res[key] = sm.w; st2.sc[key] = [sm.ga, sm.gb]; st2.log.push(key);
        { const t0 = V40.today();
          if (st2.day && st2.day.d === t0) st2.day.n = (st2.day.n || 0) + 1;
          else { const di0 = dayInfo(k, st2, progress(k, st2)); st2.day = { d: t0, n: 1, bank: st2.day ? V40.bankNow(st2.day, st2.day.n || 0, di0.limit || 0) : 0, limit: di0.limit || 0 }; }
          if (wasNew) (st2.day.nk = st2.day.nk || []).push(key); }
        put(k, st2);
        try { V40.betSettle && V40.betSettle('tl' + k, TA.pid, TB.pid, sm); } catch (e) {}
        done++;
        if (n === 1 && btn && btn.dataset.watch) V40.futWatch(sm, TA, TB);
      }
    } catch (e) { console.error(e); V40.toast('⚠️ Não deu pra simular: ' + (e && e.message || e)); }
    if (leagueDone(k) && !(get(k) || {}).champAt) { const st = get(k); st.champAt = V40.today(); st.champ = (standings(k, st)[0] || {}).pid; put(k, st); V40.toast(`🏅 ${NAMES[k - 1]} encerrada! Campeão: ${(standings(k)[0] || {}).name}`); try { V40.confetti && V40.confetti(true); } catch (e) {} }
    V40.renderLiga();
  }

  // 🎥 One-Shot (18/12/2026, pedido): é só um curta — entra em tudo e pode ter nota 10, mas joga com
  // 20% a menos de força (ataca menos e sofre mais), em qualquer competição
  const isOneShot = t => !!(t && (t.units || []).length && t.units.every(u => { const it = u.it || {}; const c = V40.catOf ? V40.catOf(it) : null; return (c && c.type === 's') || /One-Shot/i.test(it.text || ''); }));
  V40.isOneShot = isOneShot;
  if (!V40._osWrapped) {
    V40._osWrapped = true;
    const strOS = V40.teamStrength;
    V40.teamStrength = function (t) { const r = strOS.apply(this, arguments); return (r != null && isOneShot(t)) ? Math.round(r * 0.8 * 100) / 100 : r; };
  }
  // ---------- copas de cada temporada ----------
  V40._tempCupDef = (k, kind) => cupDef(k, kind);
  // 24/12/2026 (pedido): Motoqueiro Fantasma 0 × 8 Ultimate Homem-Aranha T4 (Liga T3) volta a ser "a jogar",
  // com o MESMO resultado guardado (sai igual quando simular de novo), e a aposta #23 é cancelada (devolve 10 VB)
  setTimeout(() => {
    try {
      if (V40.get('redo-mf-uha4-1224', false) || window.V40_LIST) return;
      const k = 3, st = get(k); if (!st || !st.res) return;
      const by = F.liveBy(), idx = {}; (st.teams || []).forEach((p, i) => { idx[p] = i; });
      const A = Object.values(by).find(t => t && t.name === 'Motoqueiro Fantasma'), B = Object.values(by).find(t => t && t.name === 'Ultimate Homem-Aranha T4');
      if (!A || !B || !(A.pid in idx) || !(B.pid in idx)) return;
      V40.set('redo-mf-uha4-1224', true);
      const i = idx[A.pid], j = idx[B.pid], key = pk(i, j);
      if (st.res[key]) {
        const a = st.teams[Math.min(i, j)], b = st.teams[Math.max(i, j)];
        let r = st.res[key], c = (st.sc || {})[key];
        const pkk = a < b ? a + '§' + b : b + '§' + a;
        if (a > b) { r = r === 'd' ? 'd' : (r === 'a' ? 'b' : 'a'); if (c) c = [c[1], c[0]]; }
        const G = V40.get('temp-pre', {}) || {}; G[pkk] = [r, c ? c[0] : null, c ? c[1] : null]; V40.set('temp-pre', G);
        delete st.res[key]; if (st.sc) delete st.sc[key]; st.log = (st.log || []).filter(x => x !== key);
        if (st.day && st.day.d === V40.today() && st.day.n) st.day.n--;
        put(k, st);
      }
      const bs = V40.get('bet', null);
      if (bs && bs.bets) {
        const bt = bs.bets.find(x => x.id === 23 && x.legs.some(l => l.comp === 'tl3' && [l.a, l.b].includes(A.pid) && [l.a, l.b].includes(B.pid)));
        if (bt && bt.st !== 'void') {
          if (bt.st === 'won' && bt.ret) bs.bal -= bt.ret;
          bt.st = 'void'; bt.ret = bt.stake; bt.legs.forEach(l => { l.st = 'void'; delete l.score; }); bs.bal = Math.round((bs.bal + bt.stake) * 100) / 100;
          if (bs.hist) { bs.hist.staked = Math.max(0, (bs.hist.staked || 0) - bt.stake); }
          V40.set('bet', bs);
        }
      }
      V40.toast && V40.toast('↩️ Motoqueiro Fantasma × Ultimate Homem-Aranha T4 voltou pra Bet (mesmo resultado guardado) · aposta #23 cancelada, 10 VB devolvidos');
      V40.renderLiga && V40.renderLiga();
    } catch (e) { console.error(e); }
  }, 3000);
  // 📊 ficha do time no campeonato de uma temporada (23/12/2026): Liga da temporada ou copa
  V40.tempTeamView = function (k, part, pid) {
    const T = NAMES[k - 1];
    if (part === 'liga') {
      const st = get(k); if (!st) return null;
      const tab = standings(k, st), row = tab.find(r => r.pid === pid); if (!row) return null;
      const byI = {}; (st.teams || []).forEach((p, i) => { byI[i] = p; });
      const by = F.liveBy(), games = [];
      (st.log || []).filter((x, i, a) => a.indexOf(x) === i && st.res[x]).forEach(key => {
        const [i, j] = key.split('_').map(Number), a = byI[i], b = byI[j]; if (a !== pid && b !== pid) return;
        const me = a === pid ? 'a' : 'b', g = V40.futGoals(st.sc[key], st.res[key]);
        games.push({ O: by[me === 'a' ? b : a] || null, gf: me === 'a' ? g[0] : g[1], ga: me === 'a' ? g[1] : g[0], r: st.res[key] === 'd' ? 'E' : st.res[key] === me ? 'V' : 'D' });
      });
      if (k >= 3 && V40.ligaDQ) { const dq = V40.ligaDQ(), me = st.teams.indexOf(pid); (st.teams || []).forEach((p, g) => { if (dq[p] && me >= 0 && !st.res[pk(me, g)]) games.push({ O: dq[p], gf: 3, ga: 0, r: 'V', label: 'W.O.' }); }); }
      return { title: `🏅 Liga ${T}`, row: Object.assign({ pos: tab.indexOf(row) + 1, of: tab.length }, row), games, compKey: null };
    }
    const kind = part === 'sbp' ? 'sbp' : part;
    let ed = null; try { const def = cupDef(k, kind); ed = def && V40.get(def.key, null); } catch (e) {}
    if (!ed || !ed.res) return null;
    let S; try { S = F.solve(ed); } catch (e) { return null; }
    const by = F.liveBy(), games = [];
    let J = 0, V = 0, E = 0, D = 0, GP = 0, GC = 0, P = 0;
    S.games.filter(m => m.done && m.a && m.b && (m.a === pid || m.b === pid)).forEach(m => {
      const me = m.a === pid ? 'a' : 'b', g = V40.futGoals((ed.score || {})[m.key], ed.res[m.key]), gf = me === 'a' ? g[0] : g[1], ga = me === 'a' ? g[1] : g[0];
      const r = ed.res[m.key] === 'd' ? 'E' : ed.res[m.key] === me ? 'V' : 'D';
      J++; GP += gf; GC += ga; if (r === 'V') { V++; P += 3; } else if (r === 'E') { E++; P++; } else D++;
      games.push({ O: by[me === 'a' ? m.b : m.a] || null, gf, ga, r, label: m.label || '' });
    });
    const lab = { inf: '♾️ Copa do Infinito', nex: '🌐 Copa Nexus', sb: '⛓️ Liga da Balsa', sbp: '⛓️ Repescagem da Balsa', rc: '🔁 Recopa', cb: '⚡ Copa Quântica' }[kind] || kind;
    const champ = ed.champion === pid ? '🏆 Campeão' : ed.vice === pid ? '🥈 Vice' : null;
    return { title: `${lab} ${T}`, row: J ? { J, V, E, D, GP, GC, SG: GP - GC, P, champ } : null, games, compKey: `temp${k}${kind}` };
  };
  // 🎰 Multiverso Bet (22/12/2026): próximos jogos das temporadas (Liga em andamento + copas em andamento)
  V40.tempUpcoming = function (max) {
    const out = [];
    for (let k = 1; k <= NT; k++) {
      const st = get(k); if (!st || !(st.teams || []).length || leagueDone(k)) continue;
      try { const lk = k <= 2 ? false : (closeDate(k) && V40.today() >= closeDate(k)); if (lk) continue; } catch (e) {}
      try { nextPair(k, st); } catch (e) {}
      const s2 = get(k), by = {}; members(k, s2).forEach(x => { by[x.i] = x.t; });
      // mesma ordem do nextPair: rodada começada → plano de igualar → rodada nova
      const open = ks => (ks || []).filter(x => !s2.res[x]);
      const rrK = s2.rr && Array.isArray(s2.rr.keys) ? s2.rr.keys : [];
      const keys = rrK.some(x => s2.res[x]) && open(rrK).length ? open(rrK) : (s2.eq && open(s2.eq.keys).length ? open(s2.eq.keys) : open(rrK));
      keys.slice(0, max || 12).forEach(key => { const [i, j] = key.split('_').map(Number); const A = by[Math.min(i, j)], B = by[Math.max(i, j)]; if (A && B) out.push({ comp: 'tl' + k, title: `🏅 Liga ${NAMES[k - 1]}`, a: A, b: B, ko: false }); });
      break;
    }
    for (let k = 1; k <= NT; k++) ['inf', 'nex', 'rc', 'cb', 'sb', 'sbp'].forEach(kind => {
      let def; try { def = cupDef(k, kind); } catch (e) { return; }
      const ed = def && V40.get(def.key, null); if (!ed || ed.champion || !ed.res) return;
      let S; try { S = F.solve(ed); } catch (e) { return; }
      if (S.champion) return;
      const by = F.liveBy();
      S.games.filter(g => !g.done && g.a && g.b).slice(0, max || 12).forEach(g => { const A = by[g.a], B = by[g.b]; if (A && B) out.push({ comp: def.pre, title: def.title, a: A, b: B, ko: g.draw ? false : (g.pensOnly ? 'pens' : true), label: g.label || '' }); });
    });
    return out;
  };
  V40._tempStand = k => standings(k);
  const tb = k => standings(k);
  function cupDef(k, kind) {
    const T = NAMES[k - 1], TL = CL(k);
    const base = {
      inf: { title: `♾️ Copa do Infinito ${TL}`, short: `a Copa do Infinito ${TL}`, pre: 'ti' + k, rules: [`Os primeiros da tabela da ${T} (até 64).`, (k >= 2 ? 'Fase de grupos de 4 (um de cada pote) em turno e returno (6 jogos cada), pode empatar' : 'Fase de grupos de 4 (um de cada pote), pode empatar') + ' → mata-mata em jogo único (prorrogação e pênaltis), com disputa de 3º lugar.', 'Quando não dá pra todos os 2º colocados passarem, entram os melhores; quando sobra vaga, entram os melhores 3º.', 'O campeão tem vaga no 🌀 Super Mundial.'] },
      nex: { title: `🌐 Copa Nexus ${TL}`, short: `a Copa Nexus ${TL}`, pre: 'tn' + k, rules: [`Os do meio da tabela da ${T} (depois da Copa do Infinito, antes dos rebaixados).`, (k >= 2 ? 'Grupos de 4 em turno e returno' : 'Grupos de 4') + ' → mata-mata (2 primeiros + melhores 3º), jogo único, com 3º lugar.', 'O campeão tem vaga no 🌀 Super Mundial.'] },
      rc: { title: `🔁 Recopa ${TL}`, short: `a Recopa ${TL}`, pre: 'tr' + k, rules: [`Campeão da ♾️ Copa do Infinito ${T} × campeão da 🌐 Copa Nexus ${T}.`, 'Jogo único: empate vai pra prorrogação e pênaltis.', 'Vale só o título (entra na 🏛️ Estante). Não dá vaga nem cabeça de chave no Super Mundial.'] },
      cb: { title: `⚡ Copa Quântica ${TL}`, short: `a Copa Quântica ${TL}`, pre: 'tq' + k, rules: [`Todo mundo da ${T} num mata-mata só (Liga + quem está na ⛓️ Balsa), do jeito da Copa do Brasil. A cada temporada entram os títulos novos.`, '🎲 Chave sorteada, mas os 12 melhores da tabela só podem se enfrentar das oitavas em diante.', 'Ida e volta em todas as fases (a preliminar é jogo único). Empate no agregado vai direto pros pênaltis, sem prorrogação.', 'A final é jogo único, numa sede sorteada, com prorrogação e pênaltis — e acontece sempre no dia de fechamento da temporada seguinte (dia 01 ou 15).', '🗓️ Os jogos têm limite por dia, espalhados até a final.', 'Se o número de times não fechar (16, 32, 64, 128…), os de baixo jogam antes uma 🎟️ fase preliminar.', 'Vale só o título (entra na 🏛️ Estante). Não dá vaga no Super Mundial.'] },
      sbp: { title: `🟠 Repescagem da Balsa ${TL}`, short: `a Repescagem da Balsa ${TL}`, pre: 'tp' + k, rules: (() => { const U = k >= 3 ? upPlan(k) : { direct: 2, rep: 2 }; return [`Do ${U.direct + 1}º ao ${U.direct + 2 * U.rep}º da ⛓️ Liga da Balsa ${TL}.`, `Turno e returno entre os ${2 * U.rep} (pode empatar).`, `🟢 Os ${U.rep} primeiros sobem pra ${UPTO(k)} junto com os ${U.direct} primeiros da Balsa. Os outros ${U.rep} continuam na Balsa.`]; })() },
      sb: { title: `⛓️ Liga da Balsa ${TL}`, short: `a Liga da Balsa ${TL}`, pre: 'tb' + k, rules: [`A Balsa é a prisão dos rebaixados: os últimos da ${T} (${k >= 3 ? 'quem cair, mais quem não subiu na Balsa anterior — até 20 times' : 'cerca de 20%, até 12'}) jogam entre si ${k >= 3 ? `durante a ${TL} inteira, junto com a Liga` : 'logo depois da temporada'}, turno e returno (pode empatar).`, k >= 3 && k < LAST ? (() => { const U = upPlan(k); return `🟢 Sobem ${U.P} (proporcional ao tamanho da Liga): do 1º ao ${U.direct}º direto, e do ${U.direct + 1}º ao ${U.direct + 2 * U.rep}º vão pra repescagem (os ${U.rep} primeiros dela também sobem) — entram na Liga da ${UPTO(k)}. Os outros ficam presos na Balsa e jogam a próxima junto com quem cair (20% da Liga). A Balsa pode ter até metade do tamanho da Liga; cheia, sobe o mesmo tanto que cai.`; })() : k < LAST ? `🟢 O primeiro terço sobe de volta e joga a ${NAMES[k]}. Os outros ficam presos na Balsa${k >= 2 ? ` e jogam a Balsa da ${NAMES[k]} junto com quem cair nela` : `: fora da ${NAMES[k]}, voltam na ${NAMES[k + 1]}`} — só sai quem subir.` : 'É a última: o campeão é o melhor dos piores dos piores.', k === LAST ? 'Os 4 últimos desta Liga da Balsa são oficialmente os 4 piores filmes/séries da lista. 🪦' : 'O campeão é o melhor dos piores dos piores.'] }
    }[kind];
    return Object.assign(base, {
      key: `temp${k}-${kind}`,
      preview() {
        if (kind === 'cb') {
          if (!leagueDone(k)) return { ok: false, lock: `🔒 Abre quando a Liga ${T} terminar`, html: `<p class="v40-muted">Entram todos os times da ${T}: abre quando a Liga ${T} terminar.</p>` };
          const by = F.liveBy(), t = tb(k), have = new Set(t.map(r => r.pid));
          let stuck = []; try { stuck = sittingOut(k - 1).filter(p => by[p] && !have.has(p)).map(p => ({ pid: p, name: by[p].name, icon: by[p].icon, P: '—' })); } catch (e) {}
          const list = t.map(r => ({ pid: r.pid, name: r.name, icon: r.icon, P: r.P })).concat(stuck);
          let P2 = 1; while (P2 * 2 <= list.length) P2 *= 2;
          return { ok: list.length >= 4, lock: '🔒 Poucos times', list, html: `<p class="v40-muted">${list.length} times (${t.length} da Liga ${T}${stuck.length ? ` + ${stuck.length} da Balsa` : ''}). ${list.length > P2 ? `Os ${2 * (list.length - P2)} de baixo jogam a 🎟️ fase preliminar; daí sai o mata-mata de ${P2}.` : `Mata-mata de ${P2}.`}</p>` };
        }
        if (kind === 'sbp') {
          const sb = V40.get(`temp${k}-sb`, null);
          if (!sb || !sb.champion) return { ok: false, lock: `🔒 Abre quando a Liga da Balsa ${T} terminar`, html: `<p class="v40-muted">A repescagem começa quando a ⛓️ Liga da Balsa ${T} terminar.</p>` };
          const U = upPlan(k);
          let tb2 = []; try { tb2 = (F.solve(sb).table || []).slice(U.direct, U.direct + 2 * U.rep); } catch (e) {}
          const by = F.liveBy();
          const list = tb2.map(r => ({ pid: r.pid, name: (by[r.pid] || F.teamOf(sb, r.pid) || {}).name || r.pid, icon: (by[r.pid] || {}).icon, P: r.P }));
          return { ok: list.length === 2 * U.rep && U.rep > 0, lock: '🔒 Faltam times', list, direct: U.direct, html: `<p class="v40-muted">Do ${U.direct + 1}º ao ${U.direct + 2 * U.rep}º da Liga da Balsa ${TL}.</p>${list.map((r, n) => `<div class="v40-row"><span style="width:3em">${n + U.direct + 1}º</span><span style="flex:1">${r.icon || ''} ${esc(r.name)}</span><b>${r.P}</b></div>`).join('')}` };
        }
        if (kind === 'rc') {
          const a = champOf(`temp${k}-inf`), b = champOf(`temp${k}-nex`), by = F.liveBy();
          const nmB = p => p && by[p] ? `${by[p].icon || ''} ${esc(by[p].name)}` : '<i class="v40-muted">sem campeão ainda</i>';
          const list = [a, b].filter(Boolean).map(p => ({ pid: p, name: (by[p] || {}).name || p, icon: (by[p] || {}).icon }));
          return { ok: !!(a && b && a !== b), lock: '🔒 Precisa dos campeões da Copa do Infinito e da Copa Nexus', list: a && b ? list : [], a, b, html: `<div class="v40-row"><span style="flex:1">♾️ Copa do Infinito ${T}</span><b>${nmB(a)}</b></div><div class="v40-row"><span style="flex:1">🌐 Copa Nexus ${T}</span><b>${nmB(b)}</b></div>` };
        }
        if (!leagueDone(k)) return { ok: false, lock: `🔒 Abre quando a Liga ${T} terminar`, html: `<p class="v40-muted">A ${T} ainda está em andamento.</p>` };
        const t = tb(k), s = split(t.length, k);
        const list = kind === 'inf' ? t.slice(0, s.inf) : kind === 'nex' ? t.slice(s.inf, s.inf + s.nex) : t.slice(t.length - s.pio);
        const off = kind === 'inf' ? 0 : kind === 'nex' ? s.inf : t.length - s.pio;
        // ⛓️ Série B que acumula (21/12/2026, pedido): da T3 em diante, quem ficou na Balsa e não subiu continua nela
        if (kind === 'sb' && k >= 3) {
          const by = F.liveBy(), have = new Set(list.map(r => r.pid));
          const stuck = sittingOut(k - 1).filter(p => by[p] && !have.has(p)).map(p => ({ pid: p, name: by[p].name, icon: by[p].icon, P: '—', stuck: true }));
          if (stuck.length) {
            const all = list.concat(stuck);
            const pp = V40.get('pen-pend', null) || {};
            return { ok: all.length >= 4, lock: '🔒 Poucos times', list: all, html: `<p class="v40-muted">${all.length} times: ${list.length} que caíram agora (do ${off + 1}º ao ${off + list.length}º da ${T}) + ${stuck.length} que já estavam na Balsa e não subiram.</p>${list.map((r, n) => { const pn = (pp[`temp${k}-${kind}`] || {})[r.pid]; return `<div class="v40-row"><span style="width:3em">${off + n + 1}º</span><span style="flex:1">${r.icon || ''} ${esc(r.name)}${pn ? ` <small style="color:#e05a5a">⚠️ começa com −${pn} pts</small>` : ''}</span><b>${r.P}</b></div>`; }).join('')}<h4 style="margin:8px 0 4px;">⛓️ Continuam na Balsa (não subiram na ${NAMES[k - 2]})</h4>${stuck.map(r => `<div class="v40-row"><span style="width:3em">—</span><span style="flex:1">${r.icon || ''} ${esc(r.name)}</span></div>`).join('')}` };
          }
        }
        return { ok: list.length >= 4, lock: '🔒 Poucos times', list, html: `<p class="v40-muted">${list.length} times (do ${off + 1}º ao ${off + list.length}º da ${T}).</p>${list.map((r, n) => { const pn = ((V40.get('pen-pend', null) || {})[`temp${k}-${kind}`] || {})[r.pid]; return `<div class="v40-row"><span style="width:3em">${off + n + 1}º</span><span style="flex:1">${r.icon || ''} ${esc(r.name)}${pn ? ` <small style="color:#e05a5a">⚠️ começa com −${pn} pts</small>` : ''}</span><b>${r.P}</b></div>`; }).join('')}` };
      },
      start(pv) {
        const seeds = pv.list.map(r => r.pid), by = F.liveBy();
        if (kind === 'rc') { put2(this.key, { n: k, created: new Date().toISOString(), fmt: 'one', seeds, teams: F.snap(seeds, by), res: {}, log: [], score: {} }); return; }
        const pend = (V40.get('pen-pend', null) || {})[this.key]; const pen = {}; if (pend) Object.keys(pend).forEach(p => { if (seeds.includes(p)) pen[p] = pend[p]; });
        if (kind === 'cb') {
          // 🎲 sorteio (21/12/2026): aleatório, mas os 12 melhores da tabela ficam em pedaços diferentes da chave —
          // só podem se cruzar das oitavas em diante. Preliminar sorteada entre os de baixo.
          const N = seeds.length; let P = 1; while (P * 2 <= N) P *= 2; const E = N - P;
          const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
          const low = shuf(seeds.slice(P - E)), prelim = []; for (let i = 0; i < E; i++) prelim.push([low[2 * i], low[2 * i + 1]]);
          const direct = seeds.slice(0, P - E), top = direct.slice(0, 12), rest = shuf(direct.slice(12).concat(prelim.map((_, i) => '§P' + i)));
          const slots = Array(P).fill(null);
          if (P >= 16) { const bs = P / 16, blocks = shuf(Array.from({ length: 16 }, (_, b) => b)); top.forEach((p, i) => { const b = blocks[i]; slots[b * bs + Math.floor(Math.random() * bs)] = p; }); }
          else shuf(top).forEach(p => { rest.push(p); });
          const restS = shuf(rest); for (let i = 0; i < P; i++) if (slots[i] == null) slots[i] = restS.pop();
          const V = ['Wakanda', 'Asgard', 'Nova York', 'Sokovia', 'Kamar-Taj', 'Xandar', 'Knowhere', 'Ta Lo', 'Madripoor', 'Lagos', 'Latvéria', 'Genosha', 'Nova Asgard', 'Talokan', 'Sakaar', 'Mansão X (Westchester)']; put2(this.key, { n: k, created: new Date().toISOString(), fmt: 'ko', koLegs: 2, slots, prelim, venue: V[Math.floor(Math.random() * V.length)], seeds, teams: F.snap(seeds, by), res: {}, log: [], score: {} }); return; }
        if (kind === 'sb' || kind === 'sbp') {
          const ex = {};
          // repescagem: guarda quantos já subiram direto (o acesso fica congelado daqui pra frente)
          if (kind === 'sbp' && k >= 3) { const U = upPlan(k); ex.direct = U.direct; const sbE = V40.get(`temp${k}-sb`, null); if (sbE && !sbE.up) { sbE.up = { P: U.P, direct: U.direct, rep: U.rep }; V40.set(`temp${k}-sb`, sbE); } }
          put2(this.key, Object.assign({ n: k, created: new Date().toISOString(), fmt: 'rr2', seeds, teams: F.snap(seeds, by), res: {}, log: [], score: {}, pen }, ex)); return;
        }
        const G = Math.max(2, Math.floor(seeds.length / 4));
        let ko = 2; while (ko * 2 <= 2 * G) ko *= 2;
        if (ko < 2 * G && ko * 2 - 2 * G <= G && ko * 2 <= 32) ko *= 2;   // completa com os melhores 3º
        const opener = k > 1 ? champOf(`temp${k - 1}-${kind}`) : null;
        V40.set(this.key, { n: k, created: new Date().toISOString(), fmt: 'gk', legs: k >= 2 ? 2 : 1, opener: opener && seeds.includes(opener) ? opener : null, pen, G, ko, seeds: k >= 3 ? seeds.slice() : seeds.slice(0, G * 4), teams: F.snap(seeds, by), res: {}, log: [], score: {} });
      },
      onChampion(ed, S) { V40.toast(`${base.title.split(' ')[0]} ${F.teamOf(ed, S.champion).name} é campeão d${kind === 'sb' ? 'a' : 'a'} ${base.title.replace(/^\S+\s*/, '')}!`); try { V40.confetti && V40.confetti(true); } catch (e) {} if (kind === 'sb' && k === LAST) V40.set('fim-piores-4', S.table.slice(-4).map(r => r.pid)); },
      onUnchampion() { if (kind === 'sb' && k === LAST) V40.set('fim-piores-4', null); },
      dayLimit: kind === 'cb' ? (() => cbLimit(k)) : (k >= 3 && k < NT && ['inf', 'nex', 'sb', 'sbp', 'rc'].includes(kind)) ? (() => cupLimit(k, kind)) : null,
      dayNote: (k >= 3 && k < NT && ['inf', 'nex', 'sb', 'sbp', 'rc'].includes(kind)) ? (() => { const L = cupLimit(k, kind); if (!L) return ''; if (L.free) return L.fd ? `<div class="v40-tp-day">🏆 Dia do fechamento (${V40.fmtBR(L.fd, true)}): liberado jogar tudo — todos os campeões saem hoje.</div>` : ''; if (!L.perDay) return `<div class="v40-tp-day">🗓️ Jogo único no dia do fechamento, ${V40.fmtBR(L.fd, true)}, junto com os outros campeões da ${TL}.</div>`; return `<div class="v40-tp-day">🗓️ Roda junto com a Liga ${TL}: hoje dá pra jogar <b>${L.left}</b> de ${L.perDay} · ${L.lock ? 'a final' : 'o fim'} é no fechamento, ${V40.fmtBR(L.fd, true)}.</div>`; }) : kind === 'cb' ? (() => { const L = cbLimit(k); if (!L || L.free) return L && L.fd ? `<div class="v40-tp-day">🏆 Dia da final (${V40.fmtBR(L.fd, true)}): liberado jogar tudo.</div>` : ''; return `<div class="v40-tp-day">🗓️ <b>Hoje: até ${L.perDay} jogo(s)</b> <span class="v40-muted">· jogados hoje ${L.used} · pode jogar mais <b>${L.left}</b> · faltam ~${L.est} jogos até a final, em ${L.days} dia(s)</span><br><span class="v40-muted">🏟️ A final é em ${V40.fmtBR(L.fd, true)} (fechamento da ${NAMES[k] || 'próxima temporada'})${L.venue ? ', em ' + esc(L.venue) : ''}.</span></div>`; }) : null,
      tableNote: kind === 'sbp' ? `<p class="v40-muted" style="margin-top:-4px;">🟢 Os ${k >= 3 ? upPlan(k).rep : 2} primeiros sobem pra ${UPTO(k)}.</p>` : kind === 'sb' ? (k === LAST ? '<p class="v40-muted" style="margin-top:-4px;">🪦 Os 4 últimos = os piores filmes/séries da lista.</p>' : SERIEB(k) ? (() => { const U = upPlan(k); return `<p class="v40-muted" style="margin-top:-4px;">🟢 1º ao ${U.direct}º sobem direto pra ${UPTO(k)} · 🟠 ${U.direct + 1}º ao ${U.direct + 2 * U.rep}º vão pra repescagem (os ${U.rep} primeiros dela também sobem) · sobem ${U.P} no total${U.frozen || U.R == null ? '' : ` (Liga ${NAMES[k] || ''} com ${U.n} times: caem ${U.R}, Balsa até ${U.cap})`}.</p>`; })() : `<p class="v40-muted" style="margin-top:-4px;">🟢 Os ${promoN(k)} primeiros sobem pra ${UPTO(k)}.</p>`) : '',
      mark: kind === 'sbp' ? (n => n < (k >= 3 ? upPlan(k).rep : 2) ? 'v40-q' : '') : kind === 'sb' ? (n => { if (SERIEB(k)) { const U = upPlan(k); return n < U.direct ? 'v40-q' : n < U.direct + 2 * U.rep ? 'v40-po' : ''; } if (k < LAST) return n < promoN(k) ? 'v40-q' : ''; const ed = V40.get(`temp${LAST}-sb`, null); return ed && n >= ed.seeds.length - 4 ? 'v40-z' : ''; }) : null,
      extraTop: kind === 'sb' && k === LAST ? ((ed, S) => (!S.champion || !S.table) ? '' : `<div class="stat-card" style="margin-top:8px;"><h4>🪦 Os 4 piores da lista</h4>${S.table.slice(-4).reverse().map((r, n) => `<div class="v40-row"><span style="width:2.5em">${S.table.length - n}º</span><span style="flex:1">${F.nm(ed, r.pid)}</span><small class="v40-muted">${r.P} pts</small></div>`).join('')}</div>`) : null
    });
  }
  function put2(key, v) { V40.set(key, v); }
  // 🗓️ Copa Quântica: a final é sempre no fechamento da temporada seguinte (dia 01/15); até lá, jogos por dia
  function cbLimit(k) {
    const ed = V40.get(`temp${k}-cb`, null); if (!ed) return null;
    // T1 e T2 já passaram: liberadas sem limite nem data de final (21/12/2026, pedido)
    const fd = k >= 3 && k + 1 <= NT ? closeDate(k + 1) : null, t0 = V40.today();
    if (!fd || t0 >= fd) return { left: Infinity, free: true, fd, finalLocked: false };
    let S = null; try { S = F.solve(ed); } catch (e) { return null; }
    let P = 1; while (P * 2 <= ed.seeds.length) P *= 2;
    let est = S.games.filter(g => g.phase === 'prelim' && !g.done).length;
    for (let sz = P; sz >= 4; sz /= 2) { const gs = S.games.filter(g => g.phase === 'k' + sz); est += gs.length ? gs.filter(g => !g.done).length : sz; }
    est += S.games.filter(g => g.phase === 'third' && !g.done).length;
    const days = Math.max(1, Math.round((new Date(fd + 'T12:00:00') - new Date(t0 + 'T12:00:00')) / 864e5));
    const perDay = Math.max(1, Math.ceil(est / days)), used = ed.day && ed.day.d === t0 ? (ed.day.n || 0) : 0;
    return { left: Math.max(0, perDay - used), perDay, used, est, days, fd, venue: ed.venue, finalLocked: true,
      msg: `🗓️ O limite de hoje da Copa Quântica acabou (${perDay} jogos) — amanhã tem mais`, finalMsg: `🔒 A final da Copa Quântica é só em ${V40.fmtBR(fd, true)}` };
  }
  // 🗓️ 27/12/2026: copas e Balsa da T(k+1) (montadas com a tabela da Tk) terminam no fechamento da T(k+1):
  // jogos espalhados pelos dias, e a final (Recopa: o jogo) só no dia do fechamento
  function cupLimit(k, kind) {
    const ed = V40.get(`temp${k}-${kind}`, null); if (!ed) return null;
    const fd = closeDate(k + 1), t0 = V40.today();
    if (!fd || t0 >= fd) return { left: Infinity, free: true, fd, finalLocked: false };
    const daysB = Math.max(1, Math.round((new Date(fd + 'T12:00:00') - new Date(t0 + 'T12:00:00')) / 864e5));
    const used = ed.day && ed.day.d === t0 ? (ed.day.n || 0) : 0;
    let S = null; try { S = F.solve(ed); } catch (e) { return null; }
    const nm = cupDef(k, kind).title;
    if (ed.fmt === 'one') return { left: 0, perDay: 0, used, fd, lock: true, finalLocked: true, lockPhase: 'final', msg: `🔒 ${nm} é no dia do fechamento, ${V40.fmtBR(fd, true)}`, finalMsg: `🔒 ${nm} é no dia do fechamento, ${V40.fmtBR(fd, true)}` };
    if (ed.fmt === 'rr2') {
      const n = (ed.seeds || []).length, rem = Math.max(0, n * (n - 1) - S.games.filter(g => g.done).length);
      const perDay = Math.max(1, Math.ceil(rem / (daysB + 1)));
      return { left: Math.max(0, perDay - used), perDay, used, fd, lock: false, finalLocked: false, msg: `🗓️ O limite de hoje d${cupDef(k, kind).short.slice(0, 1) === 'a' ? 'a' : 'o'} ${nm} acabou (${perDay} jogos) — amanhã tem mais` };
    }
    let est = S.games.filter(g => !g.done && g.phase !== 'k2').length;
    for (let sz = ed.ko || 2; sz >= 4; sz /= 2) if (!S.games.some(g => g.phase === 'k' + sz)) est += (sz / 2) * (ed.legs || 1);
    const perDay = Math.max(1, Math.ceil(est / daysB));
    return { left: Math.max(0, perDay - used), perDay, used, est, fd, lock: true, finalLocked: true, lockPhase: 'k2', msg: `🗓️ O limite de hoje da ${nm.replace(/^\S+\s*/, '')} acabou (${perDay} jogos) — amanhã tem mais`, finalMsg: `🔒 A final da ${nm.replace(/^\S+\s*/, '')} é só no fechamento, ${V40.fmtBR(fd, true)}` };
  }
  const champOf = key => { const ed = V40.get(key, null); return ed && ed.champion ? ed.champion : null; };

  // ---------- 📈 ranking geral ----------
  // 2 por vitória, 1 por empate, +4 por passar da fase de grupos, +5 por chegar às oitavas,
  // +1 por fase depois disso (quartas, semi, final)
  // 📈 ranking (18/12/2026, pedido): a tabela geral da Liga do Infinito (a lista toda) é o ranking —
  // os melhores dela que não se classificaram pelas copas completam o Super Mundial
  function ranking() {
    let tab = []; try { tab = V40.ligaStandings(); } catch (e) {}
    return tab.map((r, n) => ({ pid: r.pid, pts: r.P, pos: n + 1 }));
  }
  V40.tempRanking = ranking;

  // 🏟️ convidado (sede): Vingadores: Guerras Secretas — o Mundo Bélico, onde o filme se passa (pedido 18/12/2026)
  const HOST_KEY = 'k166';
  const HOST_LABEL = '🏟️ Convidado (Sede) — Mundo Bélico';
  V40.tempHost = function () {
    let t = null;
    try { t = V40.ligaTeams(true).find(x => (x.units || []).some(u => u.it && u.it.key === HOST_KEY)) || null; } catch (e) {}
    if (t) return t;
    const it = (typeof items !== 'undefined' ? items : []).find(i => i.key === HOST_KEY);
    if (!it) return null;
    return { pid: 'T:x:' + HOST_KEY, base: 'Vingadores: Guerras Secretas', name: 'Vingadores: Guerras Secretas', icon: '🎬', kind: 'filme', units: [{ it, from: 0, to: null }], items: [it], poster: V40.posterUrl ? V40.posterUrl(it, 'w185') : null };
  };
  // ---------- 🌀 Super Mundial e 🔁 Recopa ----------
  V40.tempRecopaPair = () => [champOf(`temp${LAST}-inf`), champOf(`temp${LAST}-nex`)];
  const MUN_N = 64; V40.tempMundialN = MUN_N;
  // ⚡ vagas da Copa Quântica (21/12/2026, regra 2): o ranking fica com 5 vagas fixas e as outras vagas livres
  // são das edições da Copa Quântica, por ordem (T1, T2, …). Cada edição dá vaga pro campeão; se ele já está
  // classificado (por qualquer outra copa, ou por outra Quântica), a vaga vai pro vice; se o vice também já
  // está, a vaga vai pro ranking.
  const RANK_FIX = 5;
  function quantPlan(free, isUsed, by) {
    const Q = Math.max(0, Math.min(NT, free - RANK_FIX)), picks = [], taken = new Set(), toRank = [];
    let pending = 0;
    const used = p => isUsed(p) || taken.has(p);
    for (let k = 1; k <= Q; k++) {
      const ed = V40.get(`temp${k}-cb`, null), c = ed && ed.champion, v = ed && ed.vice;
      if (!c) { pending++; continue; }
      if (by[c] && !used(c)) { picks.push({ k, pid: c, how: 'campeão' }); taken.add(c); }
      else if (v && by[v] && !used(v)) { picks.push({ k, pid: v, how: 'vice', champ: c }); taken.add(v); }
      else toRank.push(k);
    }
    const proj = picks.length + pending;
    return { Q, picks, pending, toRank, proj, rank: free - proj };
  }
  V40.tempMundialSlots = function () {
    const by = F.liveBy(), rows = [], chosen = [], has = p => chosen.some(c => c.t.pid === p);
    const add = (label, pid, wait) => { const t = pid && by[pid]; rows.push({ label, champ: t || null, wait }); if (t && !has(t.pid)) chosen.push({ t, why: label, how: 'campeão' }); };
    // ordem = potes (18/12/2026): cabeças de chave são os campeões da Copa do Infinito, depois os da
    // Copa Nexus, depois Liga / Copa dos Campeões / sede, e por último o ranking. A Recopa vale só o título.
    for (let k = 1; k <= NT; k++) add(`♾️ Copa do Infinito ${CL(k)}`, champOf(`temp${k}-inf`), !champOf(`temp${k}-inf`));
    for (let k = 1; k <= NT; k++) add(`🌐 Copa Nexus ${CL(k)}`, champOf(`temp${k}-nex`), !champOf(`temp${k}-nex`));
    // 19/12/2026: com 25 temporadas o campeão da Liga não tem vaga direta — tem prioridade no ranking
    const ligaChamps = []; for (let k = 1; k <= NT; k++) if (leagueDone(k)) { const p = (standings(k)[0] || {}).pid; if (p) ligaChamps.push({ p, k }); }
    const ec = V40.get('eps-copa', null);
    if (ec && ec.champion) {
      const p = String(ec.champion).split(':'), key = p[1], e = +p[2];
      const t = V40.ligaTeams().find(x => x.kind === 'serie' && (x.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to)));
      add('🏆 Copa dos Campeões (temporada do melhor episódio)', t && t.pid, false);
    } else rows.push({ label: '🏆 Copa dos Campeões', champ: null, wait: true });
    const nChamp = chosen.length;
    const host = V40.tempHost();
    if (host) { by[host.pid] = by[host.pid] || host; rows.push({ label: HOST_LABEL, champ: host, wait: false }); if (!has(host.pid)) chosen.push({ t: host, why: HOST_LABEL, how: 'host' }); }
    const rkAll = ranking(), posOf = p => (rkAll.find(r => r.pid === p) || {}).pos || 999;
    const titles0 = rows.filter(r => r.champ && r.label !== HOST_LABEL).length, dups0 = Math.max(0, titles0 - nChamp);
    const qp = quantPlan(Math.max(0, MUN_N - (2 * NT + 1) - (host ? 1 : 0) + dups0), has, by);
    qp.picks.forEach(q => { if (!has(q.pid)) chosen.push({ t: by[q.pid], why: `⚡ Copa Quântica ${CL(q.k)} — ${q.how === 'vice' ? 'vice (o campeão já estava classificado)' : 'campeão'}`, how: 'quant' }); });
    // prioridade no ranking só pro campeão da Liga T1/T2 (quando a Liga ainda dava vaga), se não entrou por copa
    ligaChamps.filter(x => x.k <= 2).sort((a, b) => posOf(a.p) - posOf(b.p)).forEach(({ p, k }) => { if (chosen.length < MUN_N && by[p] && !has(p)) chosen.push({ t: by[p], why: `📈 Ranking — prioridade: campeão da 🏅 Liga ${NAMES[k - 1]} (${posOf(p)}º geral)`, how: 'rank' }); });
    rkAll.forEach(r => { if (chosen.length < MUN_N && by[r.pid] && !has(r.pid)) chosen.push({ t: by[r.pid], why: `📈 Ranking geral (${r.pos}º da Liga do Infinito) — pote mais fraco`, how: 'rank' }); });
    // vagas que JÁ são do ranking hoje: 64 − (2 por temporada + Copa dos Campeões) − sede + campeões repetidos
    const titles = rows.filter(r => r.champ && r.label !== HOST_LABEL).length, dupsN = Math.max(0, titles - nChamp);
    const freeRank = Math.max(0, MUN_N - (2 * NT + 1) - (host ? 1 : 0) + dupsN - qp.proj);
    const rankQ = chosen.filter(c => c.how === 'rank').slice(0, freeRank);
    return { rows, chosen, nChamp, rankQ, freeRank, quant: qp, F: { table: [], by }, ordered: true };
  };
  const MREG = F.MUNDIAL.rules;
  MREG.length = 0;
  MREG.push('🏟️ Convidado (Sede): Vingadores: Guerras Secretas — o Mundo Bélico, onde o filme se passa, sedia o Super Mundial.');
  MREG.push('64 vagas. Campeões de cada temporada (T1–T25): ♾️ Copa do Infinito e 🌐 Copa Nexus, mais a 🏆 Copa dos Campeões e a sede.', 'O campeão da 🏅 Liga da temporada não tem vaga direta: tem prioridade nas vagas do 📈 ranking.', 'Campeão que já tem vaga não abre vaga de vice: as vagas que sobram vão pelo 📈 ranking geral — a tabela da Liga do Infinito com a lista toda (os melhores que não se classificaram pelas copas).', 'Quem entra pelo ranking vai pros potes mais fracos → cai em grupo com os cabeças de chave (chave mais difícil).', 'Copas extras e Copas Surpresa não dão vaga — contam na 🏛️ Estante de títulos.', '16 grupos de 4 com turno e returno (passam os 2 primeiros) → mata-mata em ida e volta (16-avos, oitavas, quartas e semis; empate no agregado vai pra prorrogação e pênaltis) → 3º lugar e final em jogo único.');

  // ---------- 🏛️ Estante de títulos ----------
  function estante() {
    const by = F.liveBy(), E = {};
    const put3 = (pid, name, icon, comp) => { const id = pid || name; if (!id) return; const t = pid && by[pid]; const e = E[id] = E[id] || { name: t ? t.name : (name || pid), icon: t ? t.icon : (icon || '🏆'), list: [] }; e.list.push(comp); };
    for (let k = 1; k <= NT; k++) {
      const T = NAMES[k - 1];
      if (leagueDone(k)) { const c = standings(k)[0]; if (c) put3(c.pid, c.name, c.icon, `🏅 Liga ${T}`); }
      [['inf', '♾️ Copa do Infinito'], ['nex', '🌐 Copa Nexus'], ['rc', '🔁 Recopa'], ['cb', '⚡ Copa Quântica'], ['sb', '⛓️ Liga da Balsa']].forEach(([kind, lab]) => { const c = champOf(`temp${k}-${kind}`); if (c) put3(c, null, null, `${lab} ${CL(k)}`); });
    }
    const rc = V40.get('fim-recopa', null); if (rc && rc.champion) put3(rc.champion, null, null, '🔁 Recopa');
    // 📈 Ranking Geral: o 1º da Liga do Infinito no fim da lista leva o título
    try { const all = typeof items !== 'undefined' ? items : []; const pg = V40.ligaProgress(); if (all.length && all.every(i => i.done || ['k172', 'k174'].includes(i.key)) && pg.played >= pg.total) { const r1 = ranking()[0]; if (r1) put3(r1.pid, null, null, '📈 Ranking Geral'); } } catch (e) {}
    (V40.get('mundial-campeoes', []) || []).forEach(c => put3(c.pid, c.name, null, `🌀 Super Mundial${c.n > 1 ? ' ' + c.n : ''}`));
    (V40.get('liga4-campeoes', []) || []).forEach(c => put3(c.pid, c.name, null, `♾️ Copa do Infinito (geral) ${c.n || ''}`.trim()));
    const ec = V40.get('eps-copa', null); if (ec && ec.champion) { const inf = (ec.info || []).find(c => c.pid === ec.champion); put3(ec.champion, inf ? inf.name : ec.champion, '📺', '🏆 Copa dos Campeões'); }
    (V40.get('extra-cup-champs', []) || []).forEach(c => put3(c.pid, c.name, null, `${c.comp}${c.n > 1 ? ' ' + c.n : ''}`));
    let geral = []; try { const pr = V40.ligaProgress(); if (pr.total && pr.played >= pr.total) geral = V40.ligaStandings(); } catch (e) {}
    if (geral[0]) put3(geral[0].pid, geral[0].name, geral[0].icon, '🏅 Liga do Infinito (tabela geral)');
    return Object.values(E).sort((a, b) => (b.list.length - a.list.length) || a.name.localeCompare(b.name, 'pt-BR'));
  }
  V40.tempEstante = estante;
  function estanteHtml() {
    const E = estante();
    return `<div class="stat-card"><h4>🏛️ Estante de títulos</h4><p class="v40-muted" style="margin-top:-4px;">Todos os troféus da lista: temporadas, copas, Super Mundial, Copa dos Campeões, copas extras e Copas Surpresa.</p>
      ${E.length ? E.map((e, n) => `<div class="v40-row"><span style="width:2.4em">${n + 1}º</span><span style="flex:1">${e.icon || ''} <b>${esc(e.name)}</b><br><small class="v40-muted">${e.list.map(esc).join(' · ')}</small></span><b style="font-size:1.1rem">${'🏆'.repeat(Math.min(e.list.length, 5))}${e.list.length > 5 ? '+' + (e.list.length - 5) : ''} ${e.list.length}</b></div>`).join('') : '<p class="v40-muted">Ainda ninguém ganhou nada.</p>'}</div>`;
  }

  // ---------- 📉 Rebaixamentos (01/01/2027, pedido) ----------
  // Quantas vezes cada time caiu da Liga (e subiu da Balsa), e o mesmo somado por grupo: Vingadores
  // (filmes dos Vingadores + os dos 6 originais: Hulk, Thor, Homem de Ferro, Capitão América, Viúva Negra
  // e a série do Gavião Arqueiro), Homem-Aranha (filmes, séries e Aranhaverso) e as franquias com 2 ou mais
  // times (Thor, Guardiões da Galáxia, Demolidor…). Quem tem um filme/série só não entra em grupo.
  function relegHistory() {
    const H = {}, by = F.liveBy();
    const info = (p, ed) => { const t = by[p] || (ed && F.teamOf(ed, p)) || {}; return { pid: p, name: t.name || p, icon: t.icon || '', kind: t.kind }; };
    const h = (p, ed) => (H[p] = H[p] || Object.assign(info(p, ed), { fell: [], up: [] }));
    for (let k = 1; k <= NT; k++) {
      let rel = []; try { rel = relegated(k); } catch (e) {}
      if (!rel.length) continue;
      let prev = []; try { prev = k >= 2 ? sittingOut(k - 1) : []; } catch (e) {}
      const ps = new Set(prev), sb = V40.get(`temp${k}-sb`, null);
      rel.filter(p => !ps.has(p)).forEach(p => h(p, sb).fell.push(NAMES[k - 1]));
      let up = []; try { up = promoted(k); } catch (e) {}
      up.forEach(p => h(p, sb).up.push(CL(k)));
    }
    return H;
  }
  const GBASE = nm => String(nm || '').replace(/\s*\([^)]*\)/g, '').split(':')[0].replace(/\s+Vol\.?\s*\d+.*$/i, '').replace(/\s+T\d+.*$/, '').replace(/\s+\d+$/, '').trim();
  function relegGroups(teams) {
    const G = [];
    const avg6 = /Hulk|Thor|Homem de Ferro|Capitão América|Viúva Negra/;
    const isAv = t => { const n = t.name; if (/One-Shot/i.test(n)) return false; if (t.kind !== 'serie' && /Vingadores/.test(n) && !/Thunderbolts|Novos Vingadores/.test(n)) return true; if (t.kind !== 'serie' && avg6.test(n)) return true; return t.kind === 'serie' && /Gavião Arqueiro/.test(n); };
    const isSp = t => /Homem-Aranha|Aranhaverso|Spider-?Man|Spider-Noir/i.test(t.name) && !/One-Shot/i.test(t.name);
    G.push({ name: '🛡️ Vingadores (os 6 originais)', members: teams.filter(isAv) });
    G.push({ name: '🕷️ Homem-Aranha', members: teams.filter(isSp) });
    const auto = {};
    teams.forEach(t => { if (/One-Shot|What If/i.test(t.name)) return; const b = GBASE(t.name); if (!b) return; (auto[b] = auto[b] || []).push(t); });
    Object.keys(auto).sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach(b => { if (auto[b].length >= 2 && !/^(Vingadores|Homem-Aranha)$/.test(b)) G.push({ name: b, members: auto[b] }); });
    return G.filter(g => g.members.length >= 2);
  }
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#v40RebBtn')) V40.openRebaixamentos(); });
  V40.openRebaixamentos = function (tab) {
    const H = relegHistory();
    const live = (V40.ligaTeams ? V40.ligaTeams() : []).map(t => ({ pid: t.pid, name: t.name, icon: t.icon, kind: t.kind }));
    const all = {}; live.forEach(t => { all[t.pid] = Object.assign({ fell: [], up: [] }, t, H[t.pid] || {}); });
    Object.values(H).forEach(x => { if (!all[x.pid]) all[x.pid] = x; });
    const teams = Object.values(all);
    const closed = []; for (let k = 1; k <= NT; k++) { try { if (relegated(k).length) closed.push(NAMES[k - 1]); } catch (e) {} }
    const chip = (arr, c) => arr.map(x => `<span style="display:inline-block;padding:1px 6px;margin:1px;border-radius:6px;font-size:.7rem;background:${c}">${x}</span>`).join('');
    const tabBtn = (id, l) => `<button data-rt="${id}" class="${(tab || 'g') === id ? 'on' : ''}">${l}</button>`;
    let body = '';
    if ((tab || 'g') === 'g') {
      const G = relegGroups(teams).map(g => ({ g, fell: g.members.reduce((s, t) => s + t.fell.length, 0), up: g.members.reduce((s, t) => s + t.up.length, 0), nz: g.members.filter(t => t.fell.length).length }))
        .sort((a, b) => b.fell - a.fell || a.g.name.localeCompare(b.g.name, 'pt-BR'));
      body = G.map(({ g, fell, up, nz }) => `<details class="v40-help" style="margin:4px 0;"><summary style="display:flex;gap:8px;align-items:center;"><span style="flex:1"><b>${esc(g.name)}</b> <small class="v40-muted">· ${g.members.length} times</small></span><span title="rebaixamentos" style="color:#e05a5a;font-weight:700;">📉 ${fell}</span><span title="acessos" style="color:#4cc38a;font-weight:700;">📈 ${up}</span></summary>
        <p class="v40-muted" style="margin:4px 0;">${nz ? `${nz} de ${g.members.length} times já caíram pelo menos uma vez.` : 'Nenhum time do grupo caiu até agora. 💪'}</p>
        ${g.members.slice().sort((a, b) => b.fell.length - a.fell.length || a.name.localeCompare(b.name, 'pt-BR')).map(t => `<div class="v40-row" style="display:flex;gap:6px;align-items:center;padding:3px 0;"><span style="flex:1">${esc((t.icon || '') + ' ' + t.name)}</span>${chip(t.fell, 'rgba(224,90,90,.25)')}${chip(t.up, 'rgba(76,195,138,.25)')}<b style="width:2.2em;text-align:right;color:${t.fell.length ? '#e05a5a' : 'inherit'}">${t.fell.length}</b></div>`).join('')}
      </details>`).join('') || '<p class="v40-muted">Nenhum grupo ainda.</p>';
    } else {
      const L = teams.slice().sort((a, b) => b.fell.length - a.fell.length || b.up.length - a.up.length || a.name.localeCompare(b.name, 'pt-BR'));
      const q = `<input type="search" id="v40RebQ" placeholder="🔍 Procurar time…" style="width:100%;box-sizing:border-box;margin:4px 0 8px;">`;
      body = q + `<div id="v40RebList">${L.map(t => `<div class="v40-row" data-n="${esc(String(t.name).toLowerCase())}" style="display:flex;gap:6px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line)"><span style="flex:1">${esc((t.icon || '') + ' ' + t.name)}</span>${chip(t.fell, 'rgba(224,90,90,.25)')}${chip(t.up, 'rgba(76,195,138,.25)')}<span style="width:3.6em;text-align:right;color:${t.fell.length ? '#e05a5a' : 'inherit'}">📉 ${t.fell.length}</span><span style="width:3.2em;text-align:right;color:#4cc38a">📈 ${t.up.length}</span></div>`).join('')}</div>`;
    }
    V40.modal(`<h3>📉 Rebaixamentos</h3><p class="v40-muted" style="margin:0 0 6px;">📉 quantas vezes caiu da Liga · 📈 quantas vezes subiu da ⛓️ Balsa. Temporadas fechadas: ${closed.join(', ') || 'nenhuma ainda'}.</p>
      <div class="v40-subtabs" style="margin-bottom:8px;">${tabBtn('g', '👥 Grupos')}${tabBtn('t', '🎬 Cada time')}</div>${body}`, true);
    document.querySelectorAll('[data-rt]').forEach(b => b.addEventListener('click', () => V40.openRebaixamentos(b.dataset.rt)));
    const qi = document.getElementById('v40RebQ');
    if (qi) qi.addEventListener('input', () => { const w = qi.value.toLowerCase().trim(); document.querySelectorAll('#v40RebList [data-n]').forEach(r => { r.style.display = !w || r.dataset.n.includes(w) ? '' : 'none'; }); });
  };

  // ---------- tela 📅 Temporadas ----------
  V40.tempSel = V40.tempSel || { k: 1, part: 'liga' };
  function leagueHtml(k) {
    const T = NAMES[k - 1], cuts = cutoffs();
    if (!canOpen(k)) return `<div class="stat-card"><h4>🏅 Liga ${T}</h4><p class="v40-muted">🔒 Começa quando a Liga ${NAMES[k - 2]} terminar (pra saber quem foi rebaixado).</p></div>`;
    const st = sync(k), pr = progress(k, st), tab = standings(k, st), done = leagueDone(k), s = split(tab.length, k);
    // cor da linha: depois que as copas foram montadas, vale onde o time está de verdade
    const edOf = x => V40.get(`temp${k}-${x}`, null), eI = edOf('inf'), eN = edOf('nex'), eB = edOf('sb');
    const zoneOf = (pid, n) => (eI && eI.seeds.includes(pid)) ? 'v40-q' : (eB && eB.seeds.includes(pid)) ? 'v40-z' : (eN && eN.seeds.includes(pid)) ? 'v40-nx' : eB ? '' : (n < s.inf && !eI) ? 'v40-q' : n >= tab.length - s.pio ? 'v40-z' : (!eN && n >= s.inf) ? 'v40-nx' : '';
    const cutTxt = k <= 2 ? `corte em ${pct(k)}% da lista (${V40.fmtBR(cuts[k - 1], true)})` : cuts[k - 1] ? `fechou em ${whenTxt(k)} (entra o que você terminou até ${V40.fmtBR(cuts[k - 1], true)})` : `aberta até ${whenTxt(k)} — títulos novos vão entrando`;
    const locked = k <= 2 && !cuts[k - 1];   // quinzenais: dá pra jogar durante a temporada
    const nxt = !done && !locked && nextPair(k, st);
    const relPrev = k > 1 ? sittingOut(k - 1) : [];
    let h = `<div class="stat-card"><h4>🏅 Liga ${T}</h4>
      <p class="v40-muted" style="margin-top:-4px;">${pr.n} times · ${pr.played + pr.n * ghostN(k, st)}/${pr.total + pr.n * ghostN(k, st)} jogos · ${cutTxt}${relPrev.length ? ` · ${relPrev.length} rebaixados da ${NAMES[k - 2]} de fora${promoted(k - 1).length ? ` (${promoted(k - 1).length} subiram pela ⛓️ Liga da Balsa)` : ' (jogando a ⛓️ Liga da Balsa)'}` : ''}</p>`;
    if (locked) h += `<div class="v40-daydone">🔒 <b>Os jogos da ${T} liberam quando chegar ${whenTxt(k)}.</b><br><span class="v40-muted">Até lá a tabela vai juntando os títulos que você terminar (${pr.n} até agora).</span></div>`;
    else if (done) h += `<div class="v40-daydone">🏆 <b>Campeão da Liga ${T}: ${tab[0] ? `${tab[0].icon} ${esc(tab[0].name)}` : '—'}</b><br><span class="v40-muted">Agora tem ♾️ Copa do Infinito, 🌐 Copa Nexus e ⛓️ Liga da Balsa da ${T} (nos botões acima).</span></div>`;
    else if (nxt) {
      const left = pr.total - pr.played;
      if (k > 1 && !(st.log || []).length) h += `<p style="margin:4px 0;font-weight:800;color:var(--gold,#e8b84a);">🎉 Jogo de abertura: o atual campeão (Liga ${NAMES[k - 2]}) começa a ${T}</p>`;
      { const f = V40.classicPids && V40.classicPids(nxt[0].t.pid, nxt[1].t.pid); if (f && V40.classicBanner) h += V40.classicBanner(f); }
      if (V40.betBanner) h += V40.betBanner('tl' + k, nxt[0].t.pid, nxt[1].t.pid);
      h += `<div class="v40-l4-match">${V40.teamCard ? V40.teamCard(nxt[0].t, '') : `<div class="v40-l4-team">${nxt[0].t.icon} ${esc(nxt[0].t.name)}</div>`}<span class="v40-l4-draw">×</span>${V40.teamCard ? V40.teamCard(nxt[1].t, '') : `<div class="v40-l4-team">${nxt[1].t.icon} ${esc(nxt[1].t.name)}</div>`}</div>
      `;
      const di = dayInfo(k, st, pr), L = di.left;
      h += `<div class="v40-tp-day"><b>🗓️ Rodada ${di.round} de ${di.rounds}</b> <span class="v40-muted">· faltam ${di.inRound} jogo(s) nesta rodada</span><br>${di.even ? `<span style="color:#3ecf8e;font-weight:700">${di.catchUp ? `🆕 Time atrasado (nota mudou / título novo) joga até chegar a ${di.evenTo} jogos: ${di.even} jogo(s) fora do limite` : di.evenTo ? `⚖️ Igualar: todo mundo chega a ${di.evenTo} jogos (${di.even} jogo(s) fora do limite)` : `🔁 Terminar a rodada: ${di.even} jogo(s) (fora do limite)`}</span><br>` : ''}`
        + (di.limited ? `<span class="v40-muted">Limite de hoje: <b>${di.limit + (di.bank || 0)}</b> jogos (${di.rpd} rodada${di.rpd > 1 ? 's' : ''}: ${Math.ceil(di.remaining / di.per)} rodadas que faltam ÷ ${di.days} dia${di.days > 1 ? 's' : ''} até ${whenTxt(k)}${di.bank ? ` · 🏦 +${di.bank} acumulados dos dias anteriores` : ''}) · jogados hoje ${di.used} · pode jogar mais <b>${L}</b></span>` : `<span class="v40-muted">Sem limite por dia — faltam ${left} jogos.</span>`) + `</div>`;
      if (L <= 0) h += `<div class="v40-daydone">🗓️ <b>O limite de hoje da ${T} acabou.</b><br><span class="v40-muted">Amanhã libera mais (e cada título novo que você terminar aumenta o limite).</span></div>`;
      else {
        const pres = [5, 10, 20, 30, 40, 50, 75, 100, 150, 200].filter(x => x < L);
        h += `<div class="v40-fut-btns"><button class="v40-primary" id="v40TpOne" data-watch="1">▶️ Simular jogo</button><button id="v40TpQ">⚡ Direto pro resultado</button></div>
        <div class="v40-tp-ctl">
          <div class="v40-tp-line"><span>🎯 Jogos de uma vez:</span><input id="v40TpN" type="number" min="1" max="${L}" value="${Math.min(10, L)}"><button id="v40TpNGo">Simular</button></div>
          ${pres.length ? `<div class="v40-tp-line">${pres.map(x => `<button class="v40-tp-pre" data-n="${x}">${x}</button>`).join('')}</div>` : ''}
          <div class="v40-tp-line">${di.even ? `<button class="v40-tp-pre" data-n="${Math.min(di.even, L)}">${di.catchUp ? `🆕 Jogos do atrasado (${Math.min(di.even, L)})` : di.evenTo ? `⚖️ Igualar (${Math.min(di.even, L)})` : `🔁 Terminar a rodada (${Math.min(di.even, L)})`}</button>` : Math.min(di.inRound, L) > 1 ? `<button class="v40-tp-pre" data-n="${Math.min(di.inRound, L)}">⏭ Rodada ${di.round} toda (${Math.min(di.inRound, L)})</button>` : ''}
            <span>🔁</span><input id="v40TpR" type="number" min="1" value="2" style="width:4em"><button id="v40TpRGo">rodadas</button>
            <button class="v40-tp-pre" id="v40TpAll" data-n="${L}">⏩ ${di.limited ? `Tudo o que dá hoje (${L})` : `Todas as rodadas (${L})`}</button></div>
        </div>`;
      }
    } else h += `<div class="v40-daydone">⏸️ <b>Todo mundo já se enfrentou.</b><br><span class="v40-muted">A ${T} acaba em ${whenTxt(k)}; até lá, cada título novo entra e joga contra todos.</span></div>`;
    h += `</div>`;
    // 🗒️ últimos resultados logo embaixo do jogo da vez, antes da tabela (21/12/2026)
    const last = (st.log || []).slice(-10).reverse();
    if (last.length) {
      const M = {}; members(k, st).forEach(x => { M[x.i] = x.t; });
      h += `<div class="stat-card v40-recap-list"><h4>🗒️ Últimos resultados</h4>${last.map(key => { const [i, j] = key.split('_').map(Number), A = M[i], B = M[j]; if (!A || !B) return ''; const r = st.res[key], sc = st.sc[key]; return `<div class="v40-row"><span style="flex:1">${A.icon} ${esc(A.name)} <b>×</b> ${B.icon} ${esc(B.name)}${V40.clsTag ? V40.clsTag(A.pid, B.pid) : ''}<br><small class="v40-muted">${sc ? `<b>${sc[0]} × ${sc[1]}</b> · ` : ''}${r === 'd' ? 'empate' : 'venceu ' + esc((r === 'a' ? A : B).name)}</small></span>${V40.futReplayBtn('tp' + k + '|' + key, A, B, sc, r)}</div>`; }).join('')}</div>`;
    }
    // ▲▼ posições desde a rodada anterior (tira os últimos n/2 jogos e compara)
    const prevPos = {};
    // tempo real (21/12/2026): compara com a tabela do começo da rodada atual — cada jogo da rodada já mexe nas setas
    { const per = Math.max(1, Math.floor(tab.length / 2)), lg = st.log || [], cutN = (lg.length % per) || per;
      if (lg.length >= cutN && lg.length) { const cut = new Set(lg.slice(-cutN)); const r0 = {}, s0 = {}; Object.keys(st.res).forEach(key => { if (!cut.has(key)) { r0[key] = st.res[key]; if (st.sc[key]) s0[key] = st.sc[key]; } });
        standings(k, Object.assign({}, st, { res: r0, sc: s0, log: lg.slice(0, -cutN) })).forEach((r, n) => { prevPos[r.pid] = n + 1; }); } }
    const mv = (pid, now) => { const p = prevPos[pid]; if (!p || p === now) return ''; return p > now ? ` <span class="hmove up">▲${p - now}</span>` : ` <span class="hmove down">▼${now - p}</span>`; };
    h += `<div class="stat-card"><h4>📋 Tabela da ${T}</h4><p class="v40-muted" style="margin-top:-4px;">🟢 1º–${s.inf}º Copa do Infinito · 🔵 ${s.inf + 1}º–${s.inf + s.nex}º Copa Nexus · 🔴 ${s.pio} últimos rebaixados (⛓️ Liga da Balsa)</p>
      <div class="v40-l4table"><div class="v40-l4row g9 head"><span class="lpos">#</span><span class="lname">TIME</span><span>J</span><span>V</span><span>E</span><span>D</span><span>Gols</span><span>SG</span><span class="lpts">P</span></div>${tab.map((r, n) => `<div class="v40-l4row g9 ${zoneOf(r.pid, n)}"><span class="lpos">${n + 1}º</span><span class="lname">${r.icon} ${V40.teamLink ? V40.teamLink(r.t) : esc(r.name)}${V40.penBadge(r.pen)}${mv(r.pid, n + 1)}</span><span>${r.J}</span><span>${r.V}</span><span>${r.E}</span><span>${r.D}</span><span>${r.GP}:${r.GC}</span><span>${r.SG > 0 ? '+' : ''}${r.SG}</span><span class="lpts">${r.P}</span></div>`).join('')}</div></div>`;
    if (st.teams && st.teams.length) h += `<div class="stat-card">${V40.penPanelHtml('v40TpPen', members(k, st).map(x => x.t), st.pen)}</div>`;
    return h;
  }
  const PARTS = [['liga', '🏅 Liga'], ['inf', '♾️ Copa do Infinito'], ['nex', '🌐 Copa Nexus'], ['rc', '🔁 Recopa'], ['cb', '⚡ Copa Quântica'], ['sb', '⛓️ Liga da Balsa'], ['sbp', '🟠 Repescagem']];
  function seasonIcon(k) { if (leagueDone(k)) return '✅'; if (canOpen(k)) return cutoffs()[k - 1] ? '⏳' : '▶️'; return '🔒'; }
  function tempHtml() {
    const sel = V40.tempSel;
    const head = `<div class="stat-card"><h4>📅 Temporadas</h4><p class="v40-muted" style="margin:0 0 8px;">25 temporadas: a T1 e a T2 pelo % da lista, e da T3 em diante uma a cada quinzena (fecham todo dia 01 e 15, até 01/12/2027). Cada uma tem Liga, Copa do Infinito, Copa Nexus, 🔁 Recopa, ⚡ Copa Quântica e a ⛓️ Liga da Balsa (Série B). Da T4 em diante tudo roda <b>junto</b>, como no futebol de verdade: as copas usam a tabela da temporada anterior, quem caiu joga a Balsa a temporada inteira (se subir, volta na seguinte) e todos os campeões saem no fechamento. Os campeões vão pro 🌀 Super Mundial; o resto entra pelo 📈 ranking geral (a tabela da Liga do Infinito).</p>
      <div class="v40-subtabs v40-tk-tabs">${NAMES.map((n, i) => `<button data-tk="${i + 1}" class="${sel.k === i + 1 ? 'on' : ''}">${seasonIcon(i + 1)} ${n}<small class="v40-tk-end">${i < 2 ? (i === 0 ? '12,5%' : '25%') : 'até ' + V40.fmtBR(SEASON_DATES[i - 2], true).replace(/\/20(\d\d)$/, '/$1')}</small></button>`).join('')}</div>
      <div class="v40-subtabs" style="margin-top:6px;">${PARTS.filter(([p]) => p !== 'sbp').map(([p, l]) => `<button data-tp="${p}" class="${sel.part === p ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div style="margin-top:8px;"><button id="v40RebBtn">📉 Rebaixamentos</button></div></div>`;
    let body = '';
    if (sel.part === 'sbp') sel.part = 'sb';
    // 🔄 27/12: a T3 só tem a Liga (as copas e a Balsa montadas com a tabela dela são as da T4);
    // da T4 em diante, as copas/Balsa da aba Tk são as montadas com a tabela da T(k-1)
    const dk = sel.part !== 'liga' && sel.k >= 4 ? sel.k - 1 : sel.k;
    const note = sel.k === 3 ? `<div class="stat-card"><p class="v40-muted" style="margin:0;">🔄 A partir da T4, as copas e a ⛓️ Balsa rodam <b>junto</b> com a Liga, e todos os campeões saem no mesmo dia, no fechamento. Copa do Infinito, Nexus, Recopa, Quântica e Balsa montadas com a tabela da T3 são as da <b>T4</b>, de 01/01 a 15/01. Quem cair na T3 joga a Balsa da T4 inteira e, se subir, volta só na T5.</p></div>` : '';
    if (sel.part === 'liga') body = note + leagueHtml(sel.k);
    // 🟠 a Repescagem fica dentro da aba da Liga da Balsa, logo embaixo (21/12/2026)
    else if (sel.part === 'sb' && SERIEB(dk)) body = `<div id="v40SbMain" style="column-span:all;-webkit-column-span:all;">${F.compHtml(cupDef(dk, 'sb'))}</div><div id="v40SbRep" style="column-span:all;">${F.compHtml(cupDef(dk, 'sbp'))}</div>`;
    else body = F.compHtml(cupDef(dk, sel.part));
    // 01/01/2027 (pedido): na aba T3 aparecem as copas e a Balsa montadas com a tabela da T3 — são as mesmas da aba T4
    if (sel.k === 3 && sel.part !== 'liga') body = `<div class="stat-card" style="column-span:all;"><p class="v40-muted" style="margin:0;">🔄 Montada com a tabela da T3 e jogada junto com a Liga T4 (de 01/01 a 15/01). É a mesma da aba T4, aqui só pra consultar depois.</p></div>` + body;
    const rk = ranking();
    const rkHtml = '';
    void rk;
    return head + body + (rkHtml ? `<div class="stat-card">${rkHtml}</div>` : '');
  }
  function tempWire(el) {
    el.querySelectorAll('[data-tk]').forEach(b => b.addEventListener('click', () => { V40.tempSel.k = +b.dataset.tk; V40.set('temp-sel', V40.tempSel); V40.renderLiga(); }));
    el.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => { V40.tempSel.part = b.dataset.tp; V40.set('temp-sel', V40.tempSel); V40.renderLiga(); }));
    const k = V40.tempSel.k;
    if (V40.tempSel.part === 'liga') {
      const o = el.querySelector('#v40TpOne'); if (o) o.addEventListener('click', () => playLeague(k, 1, o));
      const q = el.querySelector('#v40TpQ'); if (q) q.addEventListener('click', () => playLeague(k, 1, q));
      el.querySelectorAll('.v40-tp-pre').forEach(b => b.addEventListener('click', () => playLeague(k, +b.dataset.n || 1, b)));
      const ng = el.querySelector('#v40TpNGo'); if (ng) ng.addEventListener('click', () => { const v = Math.max(1, Math.round(+el.querySelector('#v40TpN').value || 1)); playLeague(k, v, ng); });
      const rg = el.querySelector('#v40TpRGo'); if (rg) rg.addEventListener('click', () => { const st0 = get(k); const di = dayInfo(k, st0, progress(k, st0)); const r = Math.max(1, Math.round(+el.querySelector('#v40TpR').value || 1)); playLeague(k, di.inRound + (r - 1) * di.per, rg); });
      V40.penPanelWire(el, 'v40TpPen', (pid, n) => { const st = get(k); if (!st) return; st.pen = st.pen || {}; st.pen[pid] = n ? (st.pen[pid] || 0) + n : 0; if (!st.pen[pid]) delete st.pen[pid]; put(k, st); });
      if (rb && rs) rb.addEventListener('click', () => { if (V40.guard && !V40.guard()) return; const pid = rs.value; const nm0 = (rs.selectedOptions[0] || {}).textContent || ''; if (!confirm(`Refazer os jogos de ${nm0.replace(/ \(\d+ jogos\)$/, '')} na ${NAMES[k - 1]}?`)) return; const n = redoTeam(k, pid); V40.toast(n ? `🔁 ${n} jogo(s) voltaram pra simular` : 'Esse time ainda não tinha jogos'); V40.renderLiga(); });
    } else {
      const dk = k >= 4 ? k - 1 : k;
      if (V40.tempSel.part === 'sb' && SERIEB(dk) && el.querySelector('#v40SbMain')) {
        F.wireComp(cupDef(dk, 'sb'), el.querySelector('#v40SbMain'));
        F.wireComp(cupDef(dk, 'sbp'), el.querySelector('#v40SbRep'));
      } else F.wireComp(cupDef(dk, V40.tempSel.part), el);
    }
  }
  // 18/12/2026: temporada já fechada (copas começaram) que perdeu jogos (nota mudou) — completa sozinha
  setTimeout(async () => {
    try {
      for (let k = 1; k <= NT; k++) {
        if (!cupsStarted(k)) continue;
        let st = get(k); if (!st) continue;
        const champ = st.champ, champAt = st.champAt;
        const M = members(k, st); let n = 0;
        for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) {
          const i = Math.min(M[a].i, M[b].i), j = Math.max(M[a].i, M[b].i), key = pk(i, j);
          st = get(k); if (st.res[key]) continue;
          const TA = M[a].i === i ? M[a].t : M[b].t, TB = M[a].i === i ? M[b].t : M[a].t;
          const sm = await F.simGame({ teams: [] }, { a: TA.pid, b: TB.pid, draw: true });
          st = get(k); st.res[key] = sm.w; st.sc[key] = [sm.ga, sm.gb]; st.log.push(key); put(k, st); n++;
        }
        st = get(k);
        if (n || !st.champAt) { st.champAt = champAt || st.champAt || V40.today(); st.champ = champ || st.champ || (standings(k, st)[0] || {}).pid; put(k, st); }
        if (n) { V40.toast(`📅 ${NAMES[k - 1]}: ${n} jogo(s) que tinham sumido foram jogados de novo`); try { V40.renderLiga(); } catch (e) {} }
      }
      nexResync();
    } catch (e) { console.error(e); }
  }, 6000);
  // 18/12/2026: a Copa Nexus da temporada da Elektra acompanha a tabela de agora (os jogos dela foram
  // refeitos e a tabela mexeu) — se os times não batem, remonta e zera; Balsa ainda não montada segue a tabela
  function nexResync() {
    try {
      if (V40.get('nex-resync-1218', false)) return;
      if (!V40.get('elektra-down-1218', false)) return;
      let wait = false;
      for (let k = 1; k <= NT; k++) {
        const st = get(k); if (!st || !st.swap) continue;
        if (!leagueDone(k)) { wait = true; continue; }
        const t = standings(k), sp = split(t.length, k);
        const same = (ed, list) => { const h = new Set(ed.seeds); return list.length === ed.seeds.length && list.every(r => h.has(r.pid)); };
        const nx = V40.get(`temp${k}-nex`, null), nl = t.slice(sp.inf, sp.inf + sp.nex);
        if (nx && !same(nx, nl)) { V40.del(`temp${k}-nex`); cupDef(k, 'nex').start({ list: nl }); V40.toast(`🌐 Copa Nexus ${NAMES[k - 1]} remontada pela tabela atual (zerada)`); }
        const sb = V40.get(`temp${k}-sb`, null), bl = t.slice(t.length - sp.pio);
        if (sb && !Object.keys(sb.res || {}).length && !same(sb, bl)) { V40.del(`temp${k}-sb`); cupDef(k, 'sb').start({ list: bl }); }
      }
      if (!wait) V40.set('nex-resync-1218', true);
      try { V40.renderLiga(); } catch (e) {}
    } catch (e) { console.error(e); }
  }
  setTimeout(nexResync, 9000);
  // 19/12/2026 (pedido): Demolidor (2003) cai pra nota 3. Liga do Infinito e as outras temporadas ficam
  // como estão; só os jogos dele na ⛓️ Liga da Balsa T2 voltam pra simular. Da T3 em diante já joga com nota 3.
  setTimeout(() => {
    try {
      if (V40.get('demolidor-nota3-1219', false)) return;
      const by = F.liveBy();
      const pid = Object.keys(by).find(p => /^Demolidor\s*→/.test((by[p].name || '').trim()));
      if (!pid) return;
      const t = by[pid], it = ((t.units || [])[0] || {}).it;
      if (!it) return;
      V40.set('demolidor-nota3-1219', true);
      it.rating = 3; delete it.plus;
      try { V40.rateSnapNow && V40.rateSnapNow(); } catch (e) {}
      try { save(); render(); } catch (e) {}
      try { V40.rateSnapNow && V40.rateSnapNow(); } catch (e) {}
      const ed = V40.get('temp2-sb', null);
      let n = 0;
      if (ed && (ed.seeds || []).includes(pid)) {
        F.solve(ed).games.forEach(g => { if ((g.a === pid || g.b === pid) && ed.res[g.key]) { delete ed.res[g.key]; if (ed.score) delete ed.score[g.key]; n++; } });
        const keep = new Set(Object.keys(ed.res)); ed.log = (ed.log || []).filter(k => keep.has(k));
        if (ed.champion) { ed.champion = null; ed.vice = null; delete ed.finishedAt; }
        V40.set('temp2-sb', ed);
      }
      V40.toast(`😈 Demolidor agora é nota 3 · ${n} jogo(s) dele na Liga da Balsa T2 voltaram pra simular`);
      try { V40.renderLiga(); } catch (e) {}
    } catch (e) { console.error(e); }
  }, 2500);
  // 18/12/2026 (pedido): na ⛓️ Liga da Balsa T2 a Elektra começa com −5 pts (jogador irregular)
  setTimeout(() => {
    try {
      if (V40.get('elektra-sb2-pen', false)) return;
      const by = F.liveBy(); const pid = Object.keys(by).find(p => /^Elektra$/i.test((by[p].name || '').trim())); if (!pid) return;
      V40.set('elektra-sb2-pen', true);
      const ed = V40.get('temp2-sb', null);
      if (ed) { if (ed.seeds.includes(pid)) { ed.pen = ed.pen || {}; ed.pen[pid] = 5; V40.set('temp2-sb', ed); } }
      else { const P = V40.get('pen-pend', null) || {}; P['temp2-sb'] = Object.assign(P['temp2-sb'] || {}, { [pid]: 5 }); V40.set('pen-pend', P); }
    } catch (e) { console.error(e); }
  }, 2000);
  // 18/12/2026 (pedido): Elektra (nota 2) tinha subido pra nota 8 por um bug e caiu na Copa Nexus.
  // Volta a nota 2, ela vai pro rebaixamento no lugar do 1º da zona (que vai pra Copa Nexus),
  // e a Copa Nexus recomeça do zero com os mesmos grupos
  setTimeout(() => {
    try {
      if (V40.get('elektra-down-1218', false)) return;
      const it = (typeof items !== 'undefined' ? items : []).find(x => x.key === 'k32');
      if (it && it.rating !== 2) { it.rating = 2; delete it.ratingAuto; try { save(); render(); } catch (e) {} }
      const by = F.liveBy(); const pid = Object.keys(by).find(p => /^Elektra$/i.test((by[p].name || '').trim()));
      if (!pid) return;
      let did = false;
      for (let k = 1; k <= NT; k++) {
        const nx = V40.get(`temp${k}-nex`, null);
        if (!nx || !(nx.seeds || []).includes(pid)) continue;
        const st = get(k); if (!st) continue;
        const t0 = standings(k), s = split(t0.length), z = t0[t0.length - s.pio];
        if (!z || z.pid === pid) continue;
        st.swap = (st.swap || []).concat([[pid, z.pid]]); put(k, st);
        const zt = { pid: z.pid, name: z.name, icon: z.icon || '🎬' };
        nx.seeds = nx.seeds.map(p => p === pid ? z.pid : p);
        nx.teams = (nx.teams || []).filter(t => t.pid !== pid).concat([zt]);
        nx.res = {}; nx.log = []; nx.score = {}; nx.champion = null; nx.vice = null; delete nx.finishedAt;
        V40.set(`temp${k}-nex`, nx);
        const sb = V40.get(`temp${k}-sb`, null);
        if (sb && (sb.seeds || []).includes(z.pid)) {
          sb.seeds = sb.seeds.map(p => p === z.pid ? pid : p);
          sb.teams = (sb.teams || []).filter(t => t.pid !== z.pid).concat([{ pid, name: by[pid].name, icon: by[pid].icon || '🎬' }]);
          try { F.solve(sb).games.forEach(g => { if ((g.a === pid || g.b === pid) && sb.res[g.key]) { delete sb.res[g.key]; delete (sb.score || {})[g.key]; } }); } catch (e) {}
          const keys = new Set(Object.keys(sb.res)); sb.log = (sb.log || []).filter(x => keys.has(x));
          if (sb.champion) { sb.champion = null; sb.vice = null; delete sb.finishedAt; }
          V40.set(`temp${k}-sb`, sb);
        }
        V40.set('elektra-down-1218', true); did = true;
        V40.toast(`⛓️ Elektra rebaixada na ${NAMES[k - 1]} (nota 2) · ${z.name} vai pra Copa Nexus, que recomeçou do zero`);
      }
      if (!did) V40.set('elektra-down-1218', true);
      try { V40.renderLiga(); } catch (e) {}
    } catch (e) { console.error(e); }
  }, 2500);
  // 18/12/2026 (pedido): o jogo já feito na T2 (Spider-Noir × X-Men: A Série Animada T4) sai dos
  // concluídos, fica guardado e vira o 2º jogo da T2 (o 1º é a abertura do campeão da T1)
  setTimeout(() => {
    try {
      if (V40.get('temp2-open-1218', false)) return;
      const st = get(2); if (!st) return;
      V40.set('temp2-open-1218', true);
      const by = F.liveBy();
      const keys = Object.keys(st.res || {});
      if (!keys.length) return;
      const nm0 = i => ((by[st.teams[i]] || {}).name || '');
      let key = keys.find(x => { const [i, j] = x.split('_').map(Number); const n = [nm0(i), nm0(j)]; return n.some(a => /Spider-Noir/.test(a)) && n.some(a => /Série Animada T4/.test(a)); });
      if (!key && keys.length === 1) key = keys[0];
      if (!key) return;
      st.pre = st.pre || { res: {}, sc: {} }; st.pre.res = st.pre.res || {}; st.pre.sc = st.pre.sc || {};
      st.pre.res[key] = st.res[key]; if (st.sc[key]) st.pre.sc[key] = st.sc[key];
      delete st.res[key]; delete st.sc[key]; st.log = (st.log || []).filter(x => x !== key);
      st.order = [key];
      put(2, st);
      V40.toast('📅 T2: o jogo já feito ficou guardado — vai ser o 2º jogo, depois da abertura do campeão da T1');
      try { V40.renderLiga(); } catch (e) {}
    } catch (e) { console.error(e); }
  }, 2000);
  // 18/12/2026 (pedido): de 4 pra 8 temporadas — tudo das temporadas recomeça, mas os resultados das
  // ligas antigas ficam guardados por confronto ('temp-pre'): o mesmo confronto sai igual na 1ª vez
  try {
    if (!V40.get('temp8-1218', false)) {
      V40.set('temp8-1218', true); V40.set('temp-replay-1218', true);
      const G = {}, arch = {};
      for (let k = 1; k <= 8; k++) {
        const st = V40.get('temp' + k, null);
        if (st) {
          arch['v40-temp' + k] = JSON.stringify(st);
          const add = (res, sc) => Object.keys(res || {}).forEach(key => { const [i, j] = key.split('_').map(Number), a = st.teams[i], b = st.teams[j]; if (!a || !b) return; const pkk = a < b ? a + '§' + b : b + '§' + a; if (G[pkk]) return; let r = res[key], c = (sc || {})[key]; if (a > b) { r = r === 'd' ? 'd' : (r === 'a' ? 'b' : 'a'); if (c) c = [c[1], c[0]]; } G[pkk] = [r, c ? c[0] : null, c ? c[1] : null]; });
          add(st.res, st.sc); if (st.pre) add(st.pre.res, st.pre.sc);
          V40.del('temp' + k);
        }
        ['inf', 'nex', 'sb'].forEach(kind => { const kk = `temp${k}-${kind}`, ed = V40.get(kk, null); if (ed) { arch['v40-' + kk] = JSON.stringify(ed); V40.del(kk); } });
      }
      if (Object.keys(arch).length) {
        try { V40.archivePut && V40.archivePut(arch); } catch (e) {}
        V40.set('temp-pre', G);
        V40.set('fim-piores-4', null);
        setTimeout(() => { try { V40.toast(`📅 Agora são 8 temporadas! Tudo recomeçou, mas ${Object.keys(G).length} confrontos já jogados vão sair com o mesmo resultado.`); } catch (e) {} }, 1500);
      }
    }
  } catch (e) { console.error(e); }
  // 18/12/2026 (pedido): zera a T2 e a Liga da Balsa T1 (jogadas antes da regra nova), mas guarda os
  // resultados — quando simular de novo, cada jogo sai exatamente igual
  try {
    if (!V40.get('temp-replay-1218', false)) {
      V40.set('temp-replay-1218', true);
      const t2 = get(2);
      if (t2 && (t2.log || []).length) { V40.set('backup-temp2-1218', t2); const pre = { res: Object.assign({}, (t2.pre || {}).res, t2.res), sc: Object.assign({}, (t2.pre || {}).sc, t2.sc) }; put(2, { teams: t2.teams, res: {}, sc: {}, log: [], pre, created: t2.created }); }
      ['temp1-sb', 'temp2-inf', 'temp2-nex', 'temp2-sb'].forEach(key => { const ed = V40.get(key, null); if (ed && (ed.log || []).length) { V40.set('backup-' + key + '-1218', ed); V40.set(key, Object.assign({}, ed, { res: {}, score: {}, log: [], champion: null, vice: null, finishedAt: null, pre: { res: ed.res, score: ed.score || {} } })); } });
    }
  } catch (e) { console.error(e); }
  try { const s0 = V40.get('temp-sel', null); if (s0 && s0.k) V40.tempSel = s0; } catch (e) {}
  if (V40.ligaTab === 'mata') V40.ligaTab = 'temporadas';   // a Copa do Infinito da tabela geral saiu da lista principal
  try { const st = document.createElement('style'); st.textContent = '.v40-l4row.v40-nx{box-shadow:inset 3px 0 0 #4a9eff}'; document.head.appendChild(st); } catch (e) {}

  // ---------- 🌍 Classificados (quadro estilo "Todos os classificados do Mundial de Clubes") ----------
  function classHtml() {
    const by = F.liveBy(), used = new Set();
    let dups = 0; const dupNames = [];
    const rc = V40.get('fim-recopa', null), seed1 = rc && rc.champion;
    const card = (label, pid, color, opts) => {
      opts = opts || {};
      const t = pid && by[pid];
      // campeão repetido: pôster colorido, aviso embaixo, e a vaga vira uma plaquinha a mais no ranking
      if (t && used.has(t.pid) && !opts.rank) { dups++; dupNames.push(`${t.name} (${label})`); return `<div class="v40-cl-card on dup2" style="--c:${color}"><div class="lab">${esc(label)}</div><div class="box">${t.poster ? `<img src="${t.poster}" alt="" onerror="this.outerHTML='<span class=&quot;ph&quot;>${t.icon}</span>'">` : `<span class="ph">${t.icon}</span>`}</div><div class="nm">${esc(t.name)}</div><div class="dupnote">🔁 já classificado — vaga vai pro ranking</div></div>`; }
      if (t) { used.add(t.pid); return `<div class="v40-cl-card on" style="--c:${color}"><div class="lab">${esc(label)}</div><div class="box">${t.poster ? `<img src="${t.poster}" alt="" onerror="this.outerHTML='<span class=&quot;ph&quot;>${t.icon}</span>'">` : `<span class="ph">${t.icon}</span>`}</div><div class="nm">${esc(t.name)}</div></div>`; }
      return `<div class="v40-cl-card off" style="--c:${color}"><div class="lab">${esc(label)}</div><div class="box"><span class="ph">${opts.icon || '❔'}</span>${opts.now ? `<i>agora: ${esc(opts.now)}</i>` : ''}</div><div class="nm">&nbsp;</div></div>`;
    };
    const C = { inf: '#e8b84a', nex: '#4a9eff', liga: '#3ecf8e', camp: '#c77dff', rank: '#e5484d', quant: '#00e5ff' };
    const row = (title, color, cards) => `<div class="v40-cl-row"><div class="v40-cl-rt" style="color:${color}">${title}</div><div class="v40-cl-cards">${cards.join('')}</div></div>`;
    const inf = [], nex = [], lig = [];
    for (let k = 1; k <= NT; k++) {
      const T = NAMES[k - 1];
      inf.push(card(`${T}`, champOf(`temp${k}-inf`), C.inf, { icon: '♾️' }));
      nex.push(card(`${T}`, champOf(`temp${k}-nex`), C.nex, { icon: '🌐' }));
      lig.push({ k, pid: leagueDone(k) ? (standings(k)[0] || {}).pid : null });
    }
    let campPid = null;
    const ec = V40.get('eps-copa', null);
    if (ec && ec.champion) { const p = String(ec.champion).split(':'), key = p[1], e = +p[2]; const t = V40.ligaTeams().find(x => x.kind === 'serie' && (x.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to))); campPid = t && t.pid; }
    const camp = [card('Temporada', campPid, C.camp, { icon: '🏆' })];
    const nChamp = used.size;
    const NCH = 2 * NT + 1;
    // convidado (sede): Vingadores: Guerras Secretas
    const host = V40.tempHost();
    const hostCard = host ? (() => { const dupH = used.has(host.pid); used.add(host.pid); return `<div class="v40-cl-card on" style="--c:#ff8a3d"><div class="lab">Mundo Bélico</div><div class="box">${host.poster ? `<img src="${host.poster}" alt="" onerror="this.outerHTML='<span class=&quot;ph&quot;>🏟️</span>'">` : '<span class="ph">🏟️</span>'}${dupH ? '<i>já classificado</i>' : ''}</div><div class="nm">${esc(host.name)}</div></div>`; })() : '';
    let free = Math.max(0, MUN_N - NCH - (host ? 1 : 0) + dups);   // 2 por temporada + Copa dos Campeões + sede; repetido devolve a vaga pro ranking
    // campeões da Liga da temporada têm prioridade no ranking (pela posição na tabela geral)
    const rkAll = ranking(), posOf = p => (rkAll.find(r => r.pid === p) || {}).pos || 999;
    const qp = quantPlan(free, p => used.has(p), by);
    let pend = 0;
    const quantCards = Array.from({ length: qp.Q }, (_, n) => {
      const k = n + 1, q = qp.picks.find(x => x.k === k), lab = `Quântica ${NAMES[k - 1]}`;
      if (q) { const h = card(lab, q.pid, C.quant, { rank: true }); used.add(q.pid); return q.how === 'vice' ? h.replace(/<\/div>$/, `<div class="dupnote" style="background:rgba(0,229,255,.12);color:#7ff0ff">🥈 vice — ${esc((by[q.champ] || {}).name || 'o campeão')} já estava classificado</div></div>`) : h; }
      if (qp.toRank.includes(k)) return card(lab, null, C.quant, { icon: '🔁', now: 'campeão e vice já classificados: vaga foi pro ranking' });
      pend++; return card(lab, null, C.quant, { icon: '⚡' });
    });
    const free0 = free; free = qp.rank;
    const ligP = lig.filter(x => x.k <= 2 && x.pid && by[x.pid] && !used.has(x.pid)).sort((a, b) => posOf(a.pid) - posOf(b.pid));
    const seenL = new Set(); const ligU = ligP.filter(x => !seenL.has(x.pid) && seenL.add(x.pid));
    const rk = ligU.map(x => ({ pid: x.pid, pos: posOf(x.pid), liga: NAMES[x.k - 1] })).concat(rkAll.filter(r => by[r.pid] && !used.has(r.pid) && !seenL.has(r.pid)));
    const base = RANK_FIX;
    const ranks = Array.from({ length: free }, (_, n) => {
      let h = rk[n] && rk[n].liga ? card(`Ranking ${n + 1}`, rk[n].pid, C.liga, {}) : card(`Ranking ${n + 1}`, null, C.rank, { icon: '📈', now: rk[n] ? by[rk[n].pid].name + ` (${rk[n].pos}º geral)` : null });
      if (rk[n] && rk[n].liga) h = h.replace(/<\/div>$/, `<div class="dupnote" style="background:rgba(62,207,142,.15);color:#7ee2b3">🏅 campeão da Liga ${rk[n].liga} (prioridade)</div></div>`);
      if (n >= base) h = h.replace(/<\/div>$/, `<div class="dupnote">🔁 vaga vinda da ⚡ Copa Quântica ${qp.toRank[n - base] ? NAMES[qp.toRank[n - base] - 1] : ''}</div></div>`);
      return h;
    });
    const legend = [['♾️ Copa do Infinito', C.inf], ['🌐 Copa Nexus', C.nex], ['🏅 Campeão da Liga T1/T2 (prioridade no ranking)', C.liga], ['⚡ Copa Quântica', C.quant], ['🏆 Copa dos Campeões', C.camp], ['📈 Ranking geral (pote mais fraco)', C.rank], ['🏟️ Convidado (Sede) — Mundo Bélico', '#ff8a3d']];
    return `<div class="stat-card v40-cl">
      <div class="v40-cl-head"><small>TODOS OS CLASSIFICADOS</small><h3>🌀 SUPER MUNDIAL</h3><small>${nChamp} de ${NCH - dups} campeões definidos · ${free0} vagas livres (${qp.proj} Quântica + ${free} ranking) · ${MUN_N} no total</small></div>
      ${row('♾️ Copa do Infinito · campeões', C.inf, inf)}
      ${row('🌐 Copa Nexus · campeões', C.nex, nex)}
      ${row('🏆 Copa dos Campeões', C.camp, camp)}
      ${quantCards.length ? row(`⚡ Copa Quântica · ${qp.Q} vagas (edições ${NAMES[0]} a ${NAMES[qp.Q - 1]})`, C.quant, quantCards) : ''}
      ${row(`📈 Ranking geral (Liga do Infinito) · ${free} vagas`, C.rank, ranks)}
      ${hostCard ? row('🏟️ Convidado (Sede)', '#ff8a3d', [hostCard]) : ''}
      <div class="v40-cl-leg">${legend.map(([l, c]) => `<span style="border-color:${c};color:${c}">${l}</span>`).join('')}</div>
      <p class="v40-muted" style="margin:8px 0 0;font-size:.75rem;">As vagas do ranking vão pros melhores da tabela geral da Liga do Infinito que não se classificaram pelas copas — só se confirmam no fim da lista (em "agora" está quem ocuparia hoje). Das vagas livres, 5 são sempre do ranking e o resto é das edições da ⚡ Copa Quântica, por ordem (T1, T2, …). Cada edição classifica o campeão; se ele já estiver classificado por outra copa (antes ou depois), a vaga vai pro vice; se o vice também já estiver, vai pro ranking. Quem tem mais de uma vaga fica no pote da mais importante. O campeão da 🏅 Liga T1/T2 tem prioridade no ranking enquanto não ganhar uma copa. Potes: 1º os campeões da Copa do Infinito, 2º os da Copa Nexus, depois Copa dos Campeões e sede, e o ranking no pote mais fraco.</p></div>`;
  }
  try {
    const st = document.createElement('style');
    st.textContent = `.v40-cl{background:radial-gradient(ellipse at top,#2a2433 0%,#141219 70%);column-span:all !important;-webkit-column-span:all !important;display:block !important;width:100% !important;max-width:none !important;box-sizing:border-box}
      .v40-cl-head{text-align:center;margin-bottom:10px}.v40-cl-head h3{margin:2px 0;font-family:Bangers,'Luckiest Guy',Impact,sans-serif;letter-spacing:2px;font-size:1.9rem;color:#e8b84a}
      .v40-cl-head small{letter-spacing:2px;opacity:.75;font-size:.7rem}
      .v40-cl-row{margin:10px 0}.v40-cl-rt{font-weight:800;font-size:.8rem;margin-bottom:4px;letter-spacing:.5px}
      .v40-cl-cards{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px}@media (max-width:640px){.v40-cl-cards{grid-template-columns:repeat(4,minmax(0,1fr))}}
      .v40-cl-card{min-width:0;text-align:center}.v40-cl-card .lab{font-size:.62rem;font-weight:800;border-top:3px solid var(--c);padding-top:3px;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.9}
      .v40-cl-card .box{position:relative;aspect-ratio:2/3;height:auto;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;overflow:hidden}
      .v40-cl-card .box img{width:100%;height:100%;object-fit:cover}.v40-cl-card .ph{font-size:2rem;opacity:.35}
      .v40-cl-card.on .box{border-color:var(--c);box-shadow:0 0 10px color-mix(in srgb,var(--c) 45%,transparent)}
      .v40-cl-card.off .box{background:repeating-linear-gradient(135deg,rgba(255,255,255,.03) 0 6px,transparent 6px 12px)}
      .v40-cl-card .box i{position:absolute;bottom:4px;left:4px;right:4px;font-size:.58rem;font-style:normal;background:rgba(0,0,0,.65);border-radius:4px;padding:2px}
      .v40-cl-card.dup .box img{opacity:.35;filter:grayscale(1)}
      .v40-cl-card .dupnote{font-size:.68em;line-height:1.25;margin-top:3px;padding:3px 4px;border-radius:6px;background:rgba(229,72,77,.15);color:#ff9a9e;text-align:center}
      .v40-cl-card .nm{font-size:.66rem;font-weight:700;margin-top:3px;line-height:1.15;max-height:2.3em;overflow:hidden}
      .v40-cl-card.s1 .box{border-width:2px}.s1b{position:absolute;top:4px;left:4px;background:#e8b84a;color:#000;font-size:.6rem;border-radius:4px;padding:1px 4px}
      .v40-tp-day{margin:8px 0;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.04);font-size:.85rem;line-height:1.5}
      .v40-tp-ctl{margin-top:8px;display:flex;flex-direction:column;gap:6px}.v40-tp-line{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
      .v40-tp-line input{width:5em;padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:inherit}
      .v40-tp-pre{min-width:3em}
      .v40-tk-tabs button{display:inline-flex;flex-direction:column;align-items:center;line-height:1.1}.v40-tk-end{display:block;font-size:.62em;font-weight:600;opacity:.75;margin-top:2px;white-space:nowrap}
      .v40-cl-leg{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.v40-cl-leg span{border:1px solid;border-radius:999px;padding:2px 8px;font-size:.66rem;font-weight:700}`;
    document.head.appendChild(st);
  } catch (e) {}

  // abas: 📅 Temporadas e 🏛️ Estante (a Recopa já vem do fim da lista); a Copa do Infinito da tabela geral sai
  V40.ligaExtraTabs = [{ key: 'temporadas', label: '📅 Temporadas', html: tempHtml, wire: tempWire }].concat((V40.ligaExtraTabs || []).filter(x => x.key !== 'recopa'), [{ key: 'classificados', label: '🌍 Classificados', html: classHtml, wire: () => {} }, { key: 'estante', label: '🏛️ Estante', html: estanteHtml, wire: () => {} }]);
  V40.ligaHideTabs = ['mata'];

  // ⚽ artilharia: copas e Liga da Balsa das temporadas
  V40.artSources = V40.artSources || [];
  V40.artSources.push(function () {
    const out = [];
    for (let k = 1; k <= NT; k++) [['inf', '♾️ Copa do Infinito'], ['nex', '🌐 Copa Nexus'], ['sb', '⛓️ Liga da Balsa'], ['rc', '🔁 Recopa'], ['cb', '⚡ Copa Quântica']].forEach(([kind, lab], o) => {
      const ed = V40.get(`temp${k}-${kind}`, null); if (!ed) return;
      let games = [];
      try { const S = F.solve(ed); const pre = `t${kind === 'inf' ? 'i' : kind === 'nex' ? 'n' : kind === 'rc' ? 'r' : kind === 'cb' ? 'q' : 'b'}${k}`; games = S.games.filter(m => m.done && m.a && m.b).map(m => ({ id: pre + '|' + ed.n + '|' + m.key, A: F.teamOf(ed, m.a), B: F.teamOf(ed, m.b), sc: (ed.score || {})[m.key], r: ed.res[m.key] })); } catch (e) {}
      out.push({ key: `temp${k}${kind}`, order: 2 + k / 10 + o / 100, title: `${lab} ${CL(k)}`, started: true, games });
    });
    return out;
  });
  // 🎬 Retrospectiva: troféus das temporadas
  const oldTro = V40.fimTrophies;
  V40.fimTrophies = function () {
    const t = [];
    try { (oldTro ? oldTro() : []).forEach(x => { if (/Recopa|piores da lista/.test(x.comp)) t.push(x); }); } catch (e) {}
    for (let k = 1; k <= NT; k++) {
      const T = NAMES[k - 1];
      if (leagueDone(k)) { const c = standings(k)[0]; if (c) t.push({ cup: '🏅', comp: `Liga ${T}`, who: c.name, icon: c.icon }); }
      [['inf', '♾️', 'Copa do Infinito'], ['nex', '🌐', 'Copa Nexus'], ['rc', '🔁', 'Recopa'], ['cb', '⚡', 'Copa Quântica'], ['sb', '⛓️', 'Liga da Balsa']].forEach(([kind, cup, lab]) => { const ed = V40.get(`temp${k}-${kind}`, null); if (ed && ed.champion) t.push({ cup, comp: `${lab} ${CL(k)}`, who: F.teamOf(ed, ed.champion).name, icon: F.teamOf(ed, ed.champion).icon }); });
    }
    const E = estante()[0];
    if (E) t.push({ cup: '🏛️', comp: 'Mais títulos na estante', who: E.name, icon: E.icon, sub: `${E.list.length} títulos` });
    return t;
  };
})();
