/* =====================================================================
 * UCM Watchlist — v40 — 📅 Temporadas da Guerras Secretas (18/12/2026, pedido)
 *
 * A tabela geral (Liga do Infinito, a lista toda) continua só como visual. À parte, a lista é
 * dividida em 4 TEMPORADAS, pelos cortes de 25%, 50%, 75% e 100% dos títulos concluídos:
 *   · cada temporada é uma Liga nova com todos os títulos terminados até o corte (os antigos jogam
 *     todas; os novos vão entrando) — menos os rebaixados da temporada anterior;
 *   · no fim da temporada: ♾️ Copa do Infinito (os de cima), 🌐 Copa Nexus (os do meio) e os 12
 *     últimos são rebaixados e jogam a ⛓️ Liga da Balsa logo depois (os 4 primeiros sobem de volta,
 *     os outros ficam fora da temporada seguinte) — a Balsa da T4 define os 4 piores da lista;
 *   · 🌀 Super Mundial: campeões das temporadas (Liga, Copa do Infinito, Copa Nexus) + Copa dos
 *     Campeões; o resto pelo 📈 ranking das 4 temporadas (pontos estilo FIFA nas copas), que entra
 *     nos potes mais fracos (chave mais difícil). 🔁 Recopa (campeões da T4) = cabeça nº 1.
 *   · Copas extras e Copas Surpresa não dão vaga; contam na 🏛️ Estante de títulos.
 * Resultados das ligas guardados compactos (índices), pra caber no aparelho.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40 || !V40.ligaMainList || !V40._fim) return;
  const F = V40._fim, esc = F.esc;
  const CUTS = [0.25, 0.5, 0.75, 1];
  const NAMES = ['T1', 'T2', 'T3', 'T4'];
  const REL = 12;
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
    const all = (typeof items !== 'undefined' ? items : []);
    const done = all.filter(i => i.done).map(i => d10(i.completedAt) || '0000-00-00').sort();
    return CUTS.map(c => { const need = Math.ceil(all.length * c); return done.length >= need ? done[need - 1] : null; });
  }
  V40.tempCutoffs = cutoffs;

  // ---------- estado de cada temporada (compacto) ----------
  const KEY = k => 'temp' + k;
  const get = k => V40.get(KEY(k), null);
  const put = (k, st) => { if (!V40.set(KEY(k), st)) V40.toast('⚠️ Não deu pra salvar a temporada'); };
  const pk = (i, j) => (i < j ? i + '_' + j : j + '_' + i);

  // quem joga a temporada k: tudo pronto até o corte, menos os rebaixados da anterior
  function eligible(k, cuts, live) {
    const log = epsDates();
    const cut = cuts[k - 1];
    let T = live.filter(t => !cut || teamDate(t, log) <= cut);
    if (k > 1) { const out = sittingOut(k - 1); T = T.filter(t => !out.includes(t.pid)); }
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
    eligible(k, cuts, live).forEach(t => { if (!have.has(t.pid)) { st.teams.push(t.pid); add++; } });
    if (add || !get(k)) put(k, st);
    return st;
  }
  function members(k, st) { const by = F.liveBy(); return (st.teams || []).map((p, i) => ({ i, t: by[p] })).filter(x => x.t); }
  function standings(k, st) {
    st = st || get(k); if (!st) return [];
    const M = members(k, st), R = {};
    M.forEach(x => { R[x.i] = { i: x.i, pid: x.t.pid, t: x.t, name: x.t.name, icon: x.t.icon, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, P: 0 }; });
    Object.keys(st.res).forEach(key => {
      const [i, j] = key.split('_').map(Number), A = R[i], B = R[j]; if (!A || !B) return;
      const r = st.res[key], g = V40.futGoals(st.sc[key], r);
      A.J++; B.J++; A.GP += g[0]; A.GC += g[1]; B.GP += g[1]; B.GC += g[0];
      if (r === 'd') { A.E++; B.E++; A.P++; B.P++; } else if (r === 'a') { A.V++; B.D++; A.P += 3; } else { B.V++; A.D++; B.P += 3; }
    });
    return Object.values(R).map(x => Object.assign(x, { SG: x.GP - x.GC })).sort((p, q) => (q.P - p.P) || (q.V - p.V) || (q.SG - p.SG) || (q.GP - p.GP) || p.name.localeCompare(q.name, 'pt-BR')).map((x, n) => Object.assign(x, { pos: n + 1 }));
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
  function split(n) {
    let inf = Math.min(64, 4 * Math.floor((n * 0.52) / 4));
    let pio = Math.min(REL, Math.max(0, n - inf));
    let nex = Math.max(0, n - inf - pio);
    if (nex % 4) { pio += nex % 4; nex -= nex % 4; }
    return { inf, nex, pio };
  }
  V40.tempSplit = split;
  // ⛓️ Liga da Balsa (repescagem dos rebaixados, logo depois da temporada): os 4 primeiros sobem de
  // volta pra temporada seguinte; os outros ficam de fora dela (e voltam na outra)
  const PROMO = 4;
  function promoted(k) { const ed = V40.get(`temp${k}-sb`, null); if (!ed || !ed.champion) return []; try { const S = F.solve(ed); return (S.table || []).slice(0, PROMO).map(r => r.pid); } catch (e) { return []; } }
  function sittingOut(k) { const pr = promoted(k); return relegated(k).filter(p => !pr.includes(p)); }
  V40.tempSittingOut = sittingOut;
  function relegated(k) {
    if (!leagueDone(k)) return [];
    const tb = standings(k); const s = split(tb.length);
    return tb.slice(tb.length - s.pio).map(r => r.pid);
  }
  function nextPair(k, st) {
    const M = members(k, st); const J = {}; M.forEach(x => { J[x.i] = 0; });
    Object.keys(st.res).forEach(key => { const [i, j] = key.split('_').map(Number); if (i in J && j in J) { J[i]++; J[j]++; } });
    let best = null, bs = Infinity;
    for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) {
      const i = M[a].i, j = M[b].i, key = pk(i, j); if (st.res[key]) continue;
      const sc = Math.max(J[i], J[j]) * 100000 + (J[i] + J[j]) * 1000 + ((a * 131 + b * 977 + st.log.length * 7919) % 997);
      if (sc < bs) { bs = sc; best = [M[a], M[b]]; }
    }
    return best;
  }
  async function playLeague(k, n, btn) {
    if (V40.guard && !V40.guard()) return;
    let done = 0;
    try {
      while (done < n) {
        const st = get(k); const pr = nextPair(k, st); if (!pr) break;
        const [A, B] = pr; const i = Math.min(A.i, B.i), j = Math.max(A.i, B.i);
        const TA = i === A.i ? A.t : B.t, TB = i === A.i ? B.t : A.t;
        if (btn) { btn.disabled = true; btn.textContent = done ? `⏳ ${done} de ${n} jogos…` : '⏳ Escalando os times…'; }
        const key = pk(i, j), st1 = get(k);
        const pre = st1.pre && st1.pre.res ? st1.pre.res[key] : null;
        const sm = pre ? await F.replayGame({ teams: [] }, { a: TA.pid, b: TB.pid, draw: true }, pre, (st1.pre.sc || {})[key]) : await F.simGame({ teams: [] }, { a: TA.pid, b: TB.pid, draw: true });
        const st2 = get(k);
        st2.res[key] = sm.w; st2.sc[key] = [sm.ga, sm.gb]; st2.log.push(key); put(k, st2);
        done++;
        if (n === 1 && btn && btn.dataset.watch) V40.futWatch(sm, TA, TB);
      }
    } catch (e) { console.error(e); V40.toast('⚠️ Não deu pra simular: ' + (e && e.message || e)); }
    if (leagueDone(k) && !(get(k) || {}).champAt) { const st = get(k); st.champAt = V40.today(); st.champ = (standings(k, st)[0] || {}).pid; put(k, st); V40.toast(`🏅 ${NAMES[k - 1]} encerrada! Campeão: ${(standings(k)[0] || {}).name}`); try { V40.confetti && V40.confetti(true); } catch (e) {} }
    V40.renderLiga();
  }

  // ---------- copas de cada temporada ----------
  const tb = k => standings(k);
  function cupDef(k, kind) {
    const T = NAMES[k - 1];
    const base = {
      inf: { title: `♾️ Copa do Infinito ${T}`, short: `a Copa do Infinito ${T}`, pre: 'ti' + k, rules: [`Os primeiros da tabela da ${T} (até 64).`, 'Fase de grupos de 4 (um de cada pote), pode empatar → mata-mata em jogo único (prorrogação e pênaltis), com disputa de 3º lugar.', 'Quando não dá pra todos os 2º colocados passarem, entram os melhores; quando sobra vaga, entram os melhores 3º.', 'O campeão tem vaga no 🌀 Super Mundial. Cada jogo vale pontos pro 📈 ranking das temporadas.'] },
      nex: { title: `🌐 Copa Nexus ${T}`, short: `a Copa Nexus ${T}`, pre: 'tn' + k, rules: [`Do lugar seguinte à Copa do Infinito até o 13º de baixo da ${T}.`, 'Grupos de 4 → mata-mata (2 primeiros + melhores 3º), jogo único, com 3º lugar.', 'O campeão tem vaga no 🌀 Super Mundial. Os jogos também valem pro 📈 ranking.'] },
      sb: { title: `⛓️ Liga da Balsa ${T}`, short: `a Liga da Balsa ${T}`, pre: 'tb' + k, rules: [`A Balsa é a prisão dos rebaixados: os 12 últimos da ${T} jogam entre si logo depois da temporada, turno e returno (pode empatar).`, k < 4 ? `🟢 Os ${PROMO} primeiros sobem de volta e jogam a ${NAMES[k]}. Os outros ficam presos: fora da ${NAMES[k]}, voltam na ${k < 3 ? NAMES[k + 1] : 'temporada seguinte'}.` : 'É a última: o campeão é o melhor dos piores dos piores.', k === 4 ? 'Os 4 últimos desta Liga da Balsa são oficialmente os 4 piores filmes/séries da lista. 🪦' : 'O campeão é o melhor dos piores dos piores.'] }
    }[kind];
    return Object.assign(base, {
      key: `temp${k}-${kind}`,
      preview() {
        if (!leagueDone(k)) return { ok: false, lock: `🔒 Abre quando a Liga ${T} terminar`, html: `<p class="v40-muted">A ${T} ainda está em andamento.</p>` };
        const t = tb(k), s = split(t.length);
        const list = kind === 'inf' ? t.slice(0, s.inf) : kind === 'nex' ? t.slice(s.inf, s.inf + s.nex) : t.slice(t.length - s.pio);
        const off = kind === 'inf' ? 0 : kind === 'nex' ? s.inf : t.length - s.pio;
        return { ok: list.length >= 4, lock: '🔒 Poucos times', list, html: `<p class="v40-muted">${list.length} times (do ${off + 1}º ao ${off + list.length}º da ${T}).</p>${list.map((r, n) => `<div class="v40-row"><span style="width:3em">${off + n + 1}º</span><span style="flex:1">${r.icon || ''} ${esc(r.name)}</span><b>${r.P}</b></div>`).join('')}` };
      },
      start(pv) {
        const seeds = pv.list.map(r => r.pid), by = F.liveBy();
        if (kind === 'sb') { put2(this.key, { n: k, created: new Date().toISOString(), fmt: 'rr2', seeds, teams: F.snap(seeds, by), res: {}, log: [], score: {} }); return; }
        const G = Math.max(2, Math.floor(seeds.length / 4));
        let ko = 2; while (ko * 2 <= 2 * G) ko *= 2;
        if (ko < 2 * G && ko * 2 - 2 * G <= G && ko * 2 <= 32) ko *= 2;   // completa com os melhores 3º
        V40.set(this.key, { n: k, created: new Date().toISOString(), fmt: 'gk', G, ko, seeds: seeds.slice(0, G * 4), teams: F.snap(seeds, by), res: {}, log: [], score: {} });
      },
      onChampion(ed, S) { V40.toast(`${base.title.split(' ')[0]} ${F.teamOf(ed, S.champion).name} é campeão d${kind === 'sb' ? 'a' : 'a'} ${base.title.replace(/^\S+\s*/, '')}!`); try { V40.confetti && V40.confetti(true); } catch (e) {} if (kind === 'sb' && k === 4) V40.set('fim-piores-4', S.table.slice(-4).map(r => r.pid)); },
      onUnchampion() { if (kind === 'sb' && k === 4) V40.set('fim-piores-4', null); },
      tableNote: kind === 'sb' ? (k === 4 ? '<p class="v40-muted" style="margin-top:-4px;">🪦 Os 4 últimos = os piores filmes/séries da lista.</p>' : `<p class="v40-muted" style="margin-top:-4px;">🟢 Os ${PROMO} primeiros sobem pra ${NAMES[k]}.</p>`) : '',
      mark: kind === 'sb' ? (n => { if (k < 4) return n < PROMO ? 'v40-q' : ''; const ed = V40.get(`temp4-sb`, null); return ed && n >= ed.seeds.length - 4 ? 'v40-z' : ''; }) : null,
      extraTop: kind === 'sb' && k === 4 ? ((ed, S) => (!S.champion || !S.table) ? '' : `<div class="stat-card" style="margin-top:8px;"><h4>🪦 Os 4 piores da lista</h4>${S.table.slice(-4).reverse().map((r, n) => `<div class="v40-row"><span style="width:2.5em">${S.table.length - n}º</span><span style="flex:1">${F.nm(ed, r.pid)}</span><small class="v40-muted">${r.P} pts</small></div>`).join('')}</div>`) : null
    });
  }
  function put2(key, v) { V40.set(key, v); }
  const champOf = key => { const ed = V40.get(key, null); return ed && ed.champion ? ed.champion : null; };

  // ---------- 📈 ranking das temporadas (pontos estilo FIFA nas copas) ----------
  // 2 por vitória, 1 por empate, +4 por passar da fase de grupos, +5 por chegar às oitavas,
  // +1 por fase depois disso (quartas, semi, final)
  function ranking() {
    const P = {};
    const add = (pid, n, why) => { if (!pid) return; P[pid] = P[pid] || { pid, pts: 0, info: [] }; P[pid].pts += n; };
    for (let k = 1; k <= 4; k++) ['inf', 'nex'].forEach(kind => {
      const ed = V40.get(`temp${k}-${kind}`, null); if (!ed) return;
      let S; try { S = F.solve(ed); } catch (e) { return; }
      S.games.forEach(g => { if (!g.done || !g.a || !g.b) return; if (g.w) add(g.w, 2); else { add(g.a, 1); add(g.b, 1); } });
      const ko = S.games.filter(g => /^k\d+$/.test(g.phase));
      const sizes = [...new Set(ko.map(g => +g.phase.slice(1)))].sort((a, b) => b - a);
      if (S.games.some(g => g.phase === 'grupos') && sizes.length) ko.filter(g => +g.phase.slice(1) === sizes[0]).forEach(g => { add(g.a, 4); add(g.b, 4); });
      ko.forEach(g => { const sz = +g.phase.slice(1); if (sz === 16) { add(g.a, 5); add(g.b, 5); } else if (sz < 16) { add(g.a, 1); add(g.b, 1); } });
    });
    return Object.values(P).sort((a, b) => b.pts - a.pts);
  }
  V40.tempRanking = ranking;

  // ---------- 🌀 Super Mundial e 🔁 Recopa ----------
  V40.tempRecopaPair = () => [champOf('temp4-inf'), champOf('temp4-nex')];
  V40.tempMundialSlots = function () {
    const by = F.liveBy(), rows = [], chosen = [], has = p => chosen.some(c => c.t.pid === p);
    const add = (label, pid, wait) => { const t = pid && by[pid]; rows.push({ label, champ: t || null, wait }); if (t && !has(t.pid)) chosen.push({ t, why: label, how: 'campeão' }); };
    const rc = V40.get('fim-recopa', null);
    add('🔁 Recopa (cabeça nº 1)', rc && rc.champion, !(rc && rc.champion));
    for (let k = 1; k <= 4; k++) {
      const st = get(k);
      add(`🏅 Liga ${NAMES[k - 1]}`, leagueDone(k) ? (standings(k)[0] || {}).pid : null, !leagueDone(k));
      add(`♾️ Copa do Infinito ${NAMES[k - 1]}`, champOf(`temp${k}-inf`), !champOf(`temp${k}-inf`));
      add(`🌐 Copa Nexus ${NAMES[k - 1]}`, champOf(`temp${k}-nex`), !champOf(`temp${k}-nex`));
      void st;
    }
    const ec = V40.get('eps-copa', null);
    if (ec && ec.champion) {
      const p = String(ec.champion).split(':'), key = p[1], e = +p[2];
      const t = V40.ligaTeams().find(x => x.kind === 'serie' && (x.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to)));
      add('🏆 Copa dos Campeões (temporada do melhor episódio)', t && t.pid, false);
    } else rows.push({ label: '🏆 Copa dos Campeões', champ: null, wait: true });
    const nChamp = chosen.length;
    ranking().forEach(r => { if (chosen.length < 32 && by[r.pid] && !has(r.pid)) chosen.push({ t: by[r.pid], why: `📈 Ranking das temporadas (${r.pts} pts) — pote mais fraco`, how: 'rank' }); });
    // se ainda faltar (copas não jogadas), a tabela geral completa
    if (chosen.length < 32) { let tab = []; try { tab = V40.ligaStandings(); } catch (e) {} tab.forEach(r => { if (chosen.length < 32 && by[r.pid] && !has(r.pid)) chosen.push({ t: by[r.pid], why: '🔁 Substituto (tabela geral)', how: 'sub' }); }); }
    return { rows, chosen, nChamp, F: { table: [], by }, ordered: true };
  };
  const MREG = F.MUNDIAL.rules;
  MREG.length = 0;
  MREG.push('32 vagas. Campeões: 🔁 Recopa (cabeça nº 1), e de cada temporada (T1–T4) o campeão da Liga, da ♾️ Copa do Infinito e da 🌐 Copa Nexus, mais a 🏆 Copa dos Campeões.', 'Campeão que já tem vaga não abre vaga de vice: as vagas que sobram vão pelo 📈 ranking das 4 temporadas (2 por vitória, 1 por empate, +4 por passar dos grupos, +5 por chegar às oitavas, +1 por fase depois disso, na Copa do Infinito e na Copa Nexus).', 'Quem entra pelo ranking vai pros potes mais fracos → cai em grupo com os cabeças de chave (chave mais difícil).', 'Copas extras e Copas Surpresa não dão vaga — contam na 🏛️ Estante de títulos.', '8 grupos de 4 → oitavas → quartas → semis → 3º lugar → final.');

  // ---------- 🏛️ Estante de títulos ----------
  function estante() {
    const by = F.liveBy(), E = {};
    const put3 = (pid, name, icon, comp) => { const id = pid || name; if (!id) return; const t = pid && by[pid]; const e = E[id] = E[id] || { name: t ? t.name : (name || pid), icon: t ? t.icon : (icon || '🏆'), list: [] }; e.list.push(comp); };
    for (let k = 1; k <= 4; k++) {
      const T = NAMES[k - 1];
      if (leagueDone(k)) { const c = standings(k)[0]; if (c) put3(c.pid, c.name, c.icon, `🏅 Liga ${T}`); }
      [['inf', '♾️ Copa do Infinito'], ['nex', '🌐 Copa Nexus'], ['sb', '⛓️ Liga da Balsa']].forEach(([kind, lab]) => { const c = champOf(`temp${k}-${kind}`); if (c) put3(c, null, null, `${lab} ${T}`); });
    }
    const rc = V40.get('fim-recopa', null); if (rc && rc.champion) put3(rc.champion, null, null, '🔁 Recopa');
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

  // ---------- tela 📅 Temporadas ----------
  V40.tempSel = V40.tempSel || { k: 1, part: 'liga' };
  function leagueHtml(k) {
    const T = NAMES[k - 1], cuts = cutoffs();
    if (!canOpen(k)) return `<div class="stat-card"><h4>🏅 Liga ${T}</h4><p class="v40-muted">🔒 Começa quando a Liga ${NAMES[k - 2]} terminar (pra saber quem foi rebaixado).</p></div>`;
    const st = sync(k), pr = progress(k, st), tab = standings(k, st), done = leagueDone(k), s = split(tab.length);
    const cutTxt = cuts[k - 1] ? `corte em ${Math.round(CUTS[k - 1] * 100)}% da lista (${V40.fmtBR(cuts[k - 1], true)})` : `aberta até a lista chegar a ${Math.round(CUTS[k - 1] * 100)}% — títulos novos vão entrando`;
    const locked = !cuts[k - 1];
    const nxt = !done && !locked && nextPair(k, st);
    const relPrev = k > 1 ? sittingOut(k - 1) : [];
    let h = `<div class="stat-card"><h4>🏅 Liga ${T}</h4>
      <p class="v40-muted" style="margin-top:-4px;">${pr.n} times · ${pr.played}/${pr.total} jogos · ${cutTxt}${relPrev.length ? ` · ${relPrev.length} rebaixados da ${NAMES[k - 2]} de fora${promoted(k - 1).length ? ` (${promoted(k - 1).length} subiram pela ⛓️ Liga da Balsa)` : ' (jogando a ⛓️ Liga da Balsa)'}` : ''}</p>`;
    if (locked) h += `<div class="v40-daydone">🔒 <b>Os jogos da ${T} liberam quando a lista chegar a ${Math.round(CUTS[k - 1] * 100)}%.</b><br><span class="v40-muted">Até lá a tabela vai juntando os títulos que você terminar (${pr.n} até agora).</span></div>`;
    else if (done) h += `<div class="v40-daydone">🏆 <b>Campeão da Liga ${T}: ${tab[0] ? `${tab[0].icon} ${esc(tab[0].name)}` : '—'}</b><br><span class="v40-muted">Agora tem ♾️ Copa do Infinito, 🌐 Copa Nexus e ⛓️ Liga da Balsa da ${T} (nos botões acima).</span></div>`;
    else if (nxt) {
      const left = pr.total - pr.played;
      h += `<div class="v40-l4-match"><div class="v40-l4-team">${nxt[0].t.icon} ${esc(nxt[0].t.name)}</div><span class="v40-l4-draw">×</span><div class="v40-l4-team">${nxt[1].t.icon} ${esc(nxt[1].t.name)}</div></div>
        <div class="v40-fut-btns"><button class="v40-primary" id="v40TpOne" data-watch="1">▶️ Simular jogo</button><button id="v40TpQ">⚡ Direto pro resultado</button>${left > 1 ? `<button id="v40TpAll" data-n="${left}">⏭ Simular os ${left} que faltam</button>` : ''}</div>`;
    } else h += `<div class="v40-daydone">⏸️ <b>Todo mundo já se enfrentou.</b><br><span class="v40-muted">A ${T} acaba quando a lista chegar a ${Math.round(CUTS[k - 1] * 100)}%; até lá, cada título novo entra e joga contra todos.</span></div>`;
    h += `</div>`;
    h += `<div class="stat-card"><h4>📋 Tabela da ${T}</h4><p class="v40-muted" style="margin-top:-4px;">🟢 1º–${s.inf}º Copa do Infinito · 🔵 ${s.inf + 1}º–${s.inf + s.nex}º Copa Nexus · 🔴 ${s.pio} últimos rebaixados (⛓️ Liga da Balsa)</p>
      <div class="v40-l4table">${tab.map((r, n) => `<div class="v40-l4row ${n < s.inf ? 'v40-q' : n >= tab.length - s.pio ? 'v40-z' : 'v40-nx'}"><span class="lpos">${n + 1}º</span><span class="lname">${r.icon} ${V40.teamLink ? V40.teamLink(r.t) : esc(r.name)}</span><span>${r.J}</span><span>${r.V}</span><span>${r.E}</span><span>${r.D}</span><span>${r.SG > 0 ? '+' : ''}${r.SG}</span><span class="lpts">${r.P}</span></div>`).join('')}</div></div>`;
    const last = (st.log || []).slice(-10).reverse();
    if (last.length) {
      const M = {}; members(k, st).forEach(x => { M[x.i] = x.t; });
      h += `<div class="stat-card v40-recap-list"><h4>🗒️ Últimos resultados</h4>${last.map(key => { const [i, j] = key.split('_').map(Number), A = M[i], B = M[j]; if (!A || !B) return ''; const r = st.res[key], sc = st.sc[key]; return `<div class="v40-row"><span style="flex:1">${A.icon} ${esc(A.name)} <b>×</b> ${B.icon} ${esc(B.name)}<br><small class="v40-muted">${sc ? `<b>${sc[0]} × ${sc[1]}</b> · ` : ''}${r === 'd' ? 'empate' : 'venceu ' + esc((r === 'a' ? A : B).name)}</small></span>${V40.futReplayBtn('tp' + k + '|' + key, A, B, sc, r)}</div>`; }).join('')}</div>`;
    }
    return h;
  }
  const PARTS = [['liga', '🏅 Liga'], ['inf', '♾️ Copa do Infinito'], ['nex', '🌐 Copa Nexus'], ['sb', '⛓️ Liga da Balsa']];
  function seasonIcon(k) { if (leagueDone(k)) return '✅'; if (canOpen(k)) return cutoffs()[k - 1] ? '⏳' : '▶️'; return '🔒'; }
  function tempHtml() {
    const sel = V40.tempSel;
    const head = `<div class="stat-card"><h4>📅 Temporadas</h4><p class="v40-muted" style="margin:0 0 8px;">A lista em 4 temporadas (25%, 50%, 75% e 100%). Cada uma tem Liga, Copa do Infinito, Copa Nexus e a ⛓️ Liga da Balsa dos rebaixados (os 4 primeiros sobem pra próxima). Os campeões vão pro 🌀 Super Mundial; o resto entra pelo 📈 ranking.</p>
      <div class="v40-subtabs">${NAMES.map((n, i) => `<button data-tk="${i + 1}" class="${sel.k === i + 1 ? 'on' : ''}">${seasonIcon(i + 1)} ${n}</button>`).join('')}</div>
      <div class="v40-subtabs" style="margin-top:6px;">${PARTS.map(([p, l]) => `<button data-tp="${p}" class="${sel.part === p ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
    let body = '';
    if (sel.part === 'liga') body = leagueHtml(sel.k);
    else body = F.compHtml(cupDef(sel.k, sel.part));
    const rk = ranking();
    const rkHtml = rk.length ? `<details class="v40-help"><summary>📈 Ranking das temporadas (vagas extras do Super Mundial)</summary>${rk.slice(0, 40).map((r, n) => { const t = F.liveBy()[r.pid]; return t ? `<div class="v40-row"><span style="width:2.4em">${n + 1}º</span><span style="flex:1">${t.icon} ${esc(t.name)}</span><b>${r.pts}</b></div>` : ''; }).join('')}</details>` : '';
    return head + body + (rkHtml ? `<div class="stat-card">${rkHtml}</div>` : '');
  }
  function tempWire(el) {
    el.querySelectorAll('[data-tk]').forEach(b => b.addEventListener('click', () => { V40.tempSel.k = +b.dataset.tk; V40.set('temp-sel', V40.tempSel); V40.renderLiga(); }));
    el.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => { V40.tempSel.part = b.dataset.tp; V40.set('temp-sel', V40.tempSel); V40.renderLiga(); }));
    const k = V40.tempSel.k;
    if (V40.tempSel.part === 'liga') {
      const o = el.querySelector('#v40TpOne'); if (o) o.addEventListener('click', () => playLeague(k, 1, o));
      const q = el.querySelector('#v40TpQ'); if (q) q.addEventListener('click', () => playLeague(k, 1, q));
      const a = el.querySelector('#v40TpAll'); if (a) a.addEventListener('click', () => playLeague(k, +a.dataset.n || 1, a));
    } else F.wireComp(cupDef(k, V40.tempSel.part), el);
  }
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
    let dups = 0;
    const rc = V40.get('fim-recopa', null), seed1 = rc && rc.champion;
    const card = (label, pid, color, opts) => {
      opts = opts || {};
      const t = pid && by[pid];
      if (t && used.has(t.pid) && !opts.rank) { dups++; return `<div class="v40-cl-card dup" style="--c:${color}"><div class="lab">${esc(label)}</div><div class="box">${t.poster ? `<img src="${t.poster}" alt="" onerror="this.remove()">` : `<span class="ph">${t.icon}</span>`}<i>🔁 já classificado — vaga vai pro ranking</i></div><div class="nm">${esc(t.name)}</div></div>`; }
      if (t) { used.add(t.pid); return `<div class="v40-cl-card on${t.pid === seed1 ? ' s1' : ''}" style="--c:${color}"><div class="lab">${esc(label)}</div><div class="box">${t.poster ? `<img src="${t.poster}" alt="" onerror="this.outerHTML='<span class=&quot;ph&quot;>${t.icon}</span>'">` : `<span class="ph">${t.icon}</span>`}${t.pid === seed1 ? '<b class="s1b">🔁 nº 1</b>' : ''}</div><div class="nm">${esc(t.name)}</div></div>`; }
      return `<div class="v40-cl-card off" style="--c:${color}"><div class="lab">${esc(label)}</div><div class="box"><span class="ph">${opts.icon || '❔'}</span>${opts.now ? `<i>agora: ${esc(opts.now)}</i>` : ''}</div><div class="nm">&nbsp;</div></div>`;
    };
    const C = { inf: '#e8b84a', nex: '#4a9eff', liga: '#3ecf8e', camp: '#c77dff', rank: '#e5484d' };
    const row = (title, color, cards) => `<div class="v40-cl-row"><div class="v40-cl-rt" style="color:${color}">${title}</div><div class="v40-cl-cards">${cards.join('')}</div></div>`;
    const inf = [], nex = [], lig = [];
    for (let k = 1; k <= 4; k++) {
      const T = NAMES[k - 1];
      inf.push(card(`Campeão ${T}`, champOf(`temp${k}-inf`), C.inf, { icon: '♾️' }));
      nex.push(card(`Campeão ${T}`, champOf(`temp${k}-nex`), C.nex, { icon: '🌐' }));
      lig.push(card(`Campeão ${T}`, leagueDone(k) ? (standings(k)[0] || {}).pid : null, C.liga, { icon: '🏅' }));
    }
    let campPid = null;
    const ec = V40.get('eps-copa', null);
    if (ec && ec.champion) { const p = String(ec.champion).split(':'), key = p[1], e = +p[2]; const t = V40.ligaTeams().find(x => x.kind === 'serie' && (x.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to))); campPid = t && t.pid; }
    const camp = [card('Temporada campeã', campPid, C.camp, { icon: '🏆' })];
    const nChamp = used.size;
    const free = 32 - 13 + dups;   // 13 vagas de campeão (4 + 4 + 4 + 1); campeão repetido devolve a vaga pro ranking
    const rk = ranking().filter(r => by[r.pid] && !used.has(r.pid));
    const ranks = Array.from({ length: free }, (_, n) => card(`Ranking ${n + 1}`, null, C.rank, { icon: '📈', now: rk[n] ? by[rk[n].pid].name + ` (${rk[n].pts})` : null }));
    const legend = [['♾️ Copa do Infinito', C.inf], ['🌐 Copa Nexus', C.nex], ['🏅 Liga da temporada', C.liga], ['🏆 Copa dos Campeões', C.camp], ['📈 Ranking (pote mais fraco)', C.rank]];
    return `<div class="stat-card v40-cl">
      <div class="v40-cl-head"><small>TODOS OS CLASSIFICADOS</small><h3>🌀 SUPER MUNDIAL</h3><small>${nChamp} de ${13 - dups} campeões definidos · ${free} vagas pelo ranking · 32 no total</small></div>
      ${row('♾️ Copa do Infinito', C.inf, inf)}
      ${row('🌐 Copa Nexus', C.nex, nex)}
      ${row('🏅 Liga da temporada', C.liga, lig)}
      ${row('🏆 Copa dos Campeões', C.camp, camp)}
      ${row('📈 Ranking das temporadas', C.rank, ranks)}
      <div class="v40-cl-leg">${legend.map(([l, c]) => `<span style="border-color:${c};color:${c}">${l}</span>`).join('')}</div>
      <p class="v40-muted" style="margin:8px 0 0;font-size:.75rem;">As vagas do ranking só se confirmam no fim da lista (quem aparece em "agora" é quem está na frente hoje). Campeão repetido não ocupa vaga dupla: ela vai pro ranking. 🔁 nº 1 = campeão da Recopa.</p></div>`;
  }
  try {
    const st = document.createElement('style');
    st.textContent = `.v40-cl{background:radial-gradient(ellipse at top,#2a2433 0%,#141219 70%);}
      .v40-cl-head{text-align:center;margin-bottom:10px}.v40-cl-head h3{margin:2px 0;font-family:Bangers,'Luckiest Guy',Impact,sans-serif;letter-spacing:2px;font-size:1.9rem;color:#e8b84a}
      .v40-cl-head small{letter-spacing:2px;opacity:.75;font-size:.7rem}
      .v40-cl-row{margin:10px 0}.v40-cl-rt{font-weight:800;font-size:.8rem;margin-bottom:4px;letter-spacing:.5px}
      .v40-cl-cards{display:flex;flex-wrap:wrap;gap:8px}
      .v40-cl-card{width:96px;text-align:center}.v40-cl-card .lab{font-size:.62rem;font-weight:800;border-top:3px solid var(--c);padding-top:3px;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.9}
      .v40-cl-card .box{position:relative;height:132px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;overflow:hidden}
      .v40-cl-card .box img{width:100%;height:100%;object-fit:cover}.v40-cl-card .ph{font-size:2rem;opacity:.35}
      .v40-cl-card.on .box{border-color:var(--c);box-shadow:0 0 10px color-mix(in srgb,var(--c) 45%,transparent)}
      .v40-cl-card.off .box{background:repeating-linear-gradient(135deg,rgba(255,255,255,.03) 0 6px,transparent 6px 12px)}
      .v40-cl-card .box i{position:absolute;bottom:4px;left:4px;right:4px;font-size:.58rem;font-style:normal;background:rgba(0,0,0,.65);border-radius:4px;padding:2px}
      .v40-cl-card.dup .box img{opacity:.35;filter:grayscale(1)}
      .v40-cl-card .nm{font-size:.66rem;font-weight:700;margin-top:3px;line-height:1.15;max-height:2.3em;overflow:hidden}
      .v40-cl-card.s1 .box{border-width:2px}.s1b{position:absolute;top:4px;left:4px;background:#e8b84a;color:#000;font-size:.6rem;border-radius:4px;padding:1px 4px}
      .v40-cl-leg{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.v40-cl-leg span{border:1px solid;border-radius:999px;padding:2px 8px;font-size:.66rem;font-weight:700}`;
    document.head.appendChild(st);
  } catch (e) {}

  // abas: 📅 Temporadas e 🏛️ Estante (a Recopa já vem do fim da lista); a Copa do Infinito da tabela geral sai
  V40.ligaExtraTabs = [{ key: 'temporadas', label: '📅 Temporadas', html: tempHtml, wire: tempWire }].concat(V40.ligaExtraTabs || [], [{ key: 'classificados', label: '🌍 Classificados', html: classHtml, wire: () => {} }, { key: 'estante', label: '🏛️ Estante', html: estanteHtml, wire: () => {} }]);
  V40.ligaHideTabs = ['mata'];

  // ⚽ artilharia: copas e Liga da Balsa das temporadas
  V40.artSources = V40.artSources || [];
  V40.artSources.push(function () {
    const out = [];
    for (let k = 1; k <= 4; k++) [['inf', '♾️ Copa do Infinito'], ['nex', '🌐 Copa Nexus'], ['sb', '⛓️ Liga da Balsa']].forEach(([kind, lab], o) => {
      const ed = V40.get(`temp${k}-${kind}`, null); if (!ed) return;
      let games = [];
      try { const S = F.solve(ed); const pre = `t${kind === 'inf' ? 'i' : kind === 'nex' ? 'n' : 'b'}${k}`; games = S.games.filter(m => m.done && m.a && m.b).map(m => ({ id: pre + '|' + ed.n + '|' + m.key, A: F.teamOf(ed, m.a), B: F.teamOf(ed, m.b), sc: (ed.score || {})[m.key], r: ed.res[m.key] })); } catch (e) {}
      out.push({ key: `temp${k}${kind}`, order: 2 + k / 10 + o / 100, title: `${lab} ${NAMES[k - 1]}`, started: true, games });
    });
    return out;
  });
  // 🎬 Retrospectiva: troféus das temporadas
  const oldTro = V40.fimTrophies;
  V40.fimTrophies = function () {
    const t = [];
    try { (oldTro ? oldTro() : []).forEach(x => { if (/Recopa|piores da lista/.test(x.comp)) t.push(x); }); } catch (e) {}
    for (let k = 1; k <= 4; k++) {
      const T = NAMES[k - 1];
      if (leagueDone(k)) { const c = standings(k)[0]; if (c) t.push({ cup: '🏅', comp: `Liga ${T}`, who: c.name, icon: c.icon }); }
      [['inf', '♾️', 'Copa do Infinito'], ['nex', '🌐', 'Copa Nexus'], ['sb', '⛓️', 'Liga da Balsa']].forEach(([kind, cup, lab]) => { const ed = V40.get(`temp${k}-${kind}`, null); if (ed && ed.champion) t.push({ cup, comp: `${lab} ${T}`, who: F.teamOf(ed, ed.champion).name, icon: F.teamOf(ed, ed.champion).icon }); });
    }
    const E = estante()[0];
    if (E) t.push({ cup: '🏛️', comp: 'Mais títulos na estante', who: E.name, icon: E.icon, sub: `${E.list.length} títulos` });
    return t;
  };
})();
