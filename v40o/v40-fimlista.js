/* =====================================================================
 * UCM Watchlist — v40 — 🏁 fim da lista da Guerras Secretas (18/12/2026, pedido)
 *
 * Quando a Liga do Infinito acaba, cada posição tem um rumo:
 *   · 1º ao 64º            → ♾️ Copa do Infinito (a "Libertadores"; fica em v40-liga.js, com 64: 16 grupos)
 *   (a tabela de pontos corridos, antes Liga do Multiverso, agora se chama Liga do Infinito)
 *   · 65º até o 13º de baixo → 🌐 Copa Nexus (a "Sul-Americana": 16-grupos de 4 → mata-mata de 32)
 *   · os 12 últimos         → 💀 Liga dos Piores (turno e returno; os 4 últimos são os piores da lista)
 *   · 🔁 Recopa: campeão da Copa do Infinito × campeão da Copa Nexus (o vencedor é o cabeça nº 1 do Mundial)
 *   · 🌀 Super Mundial com 32 campeões (campeão repetido → vice daquela competição → melhor da Liga),
 *     8 grupos de 4 → oitavas → quartas → semis → 3º lugar → final.
 * Só na lista principal (Guerras Secretas). A lista Doomsday continua como está.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40 || !V40.ligaMainList) return;
  const esc = s => V40.esc(s);
  const PIORES_N = 12;
  const GN = 'ABCDEFGHIJKLMNOP';
  const PAIRS4 = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
  try { const st = document.createElement('style'); st.textContent = '.v40-gt-wrap{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}.v40-gt{width:100%;border-collapse:collapse;font-size:.74rem}.v40-gt th{font-size:.62rem;opacity:.6;font-weight:700;padding:2px 3px;text-align:center}.v40-gt td{padding:4px 3px;text-align:center;border-top:1px solid rgba(255,255,255,.06);font-family:JetBrains Mono,monospace;white-space:nowrap}.v40-gt td.n,.v40-gt th.n{text-align:left;font-family:inherit;white-space:normal;width:100%}.v40-gt td.p{font-weight:800;color:var(--gold,#e8b84a)}.v40-gt tr.q td{background:rgba(232,184,74,.08)}.v40-gt tr.q td:first-child{box-shadow:inset 3px 0 0 #3ecf8e}'; document.head.appendChild(st); } catch (e) {}
  try { const st = document.createElement('style'); st.textContent = '.v40-l4row.v40-q{box-shadow:inset 3px 0 0 #3ecf8e}.v40-l4row.v40-z{box-shadow:inset 3px 0 0 #e5484d;opacity:.9}.v40-l4row.v40-po{box-shadow:inset 3px 0 0 #ff9f1c;background:rgba(255,159,28,.06)}'; document.head.appendChild(st); } catch (e) {}

  // ---------- times ----------
  const liveBy = () => { const by = {}; try { const dq = V40.ligaDQ ? V40.ligaDQ() : {}; Object.keys(dq).forEach(p => { by[p] = dq[p]; }); V40.ligaTeams().forEach(t => { by[t.pid] = t; }); } catch (e) {} return by; };
  const teamOf = (ed, pid) => { const live = liveBy(); return live[pid] || (ed.teams || []).find(t => t.pid === pid) || { pid, name: '(saiu)', icon: '❔' }; };
  const snap = (pids, by) => pids.map(p => { const t = by[p] || {}; return { pid: p, name: t.name || p, icon: t.icon || '🎬' }; });
  const nm = (ed, pid) => { if (pid === undefined) return '<i class="v40-muted">a definir</i>'; if (!pid) return '<i class="v40-muted">—</i>'; const t = teamOf(ed, pid); return `${t.icon || ''} ${V40.teamLink ? V40.teamLink(t) : esc(t.name)}`; };

  // ---------- motor: grupos de 4 + mata-mata · turno e returno · jogo único ----------
  function seedOrderN(size) { let o = [1]; while (o.length < size) { const n = o.length * 2 + 1; o = o.reduce((a, s) => a.concat([s, n - s]), []); } return o; }
  function koName(size) { return size === 2 ? 'Final' : size === 4 ? 'Semifinal' : size === 8 ? 'Quartas de final' : size === 16 ? 'Oitavas de final' : size === 32 ? '16-avos de final' : 'Fase de ' + size; }
  function rowsTable(ed, pids, games) {
    const R = {}; pids.forEach(p => { R[p] = { pid: p, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, P: 0 }; });
    games.forEach(g => {
      const r = ed.res[g.key]; if (!r || !R[g.a] || !R[g.b]) return;
      const gg = V40.futGoals((ed.score || {})[g.key], r), A = R[g.a], B = R[g.b];
      A.J++; B.J++; A.GP += gg[0]; A.GC += gg[1]; B.GP += gg[1]; B.GC += gg[0];
      if (r === 'd') { A.E++; B.E++; A.P++; B.P++; } else if (r === 'a') { A.V++; B.D++; A.P += 3; } else { B.V++; A.D++; B.P += 3; }
    });
    const pen = ed.pen || {}; Object.keys(pen).forEach(p => { if (R[p] && pen[p]) { R[p].P -= pen[p]; R[p].pen = pen[p]; } });
    return Object.values(R).map(x => Object.assign(x, { SG: x.GP - x.GC })).sort((p, q) => (q.P - p.P) || (q.V - p.V) || (q.SG - p.SG) || (q.GP - p.GP) || (ed.seeds.indexOf(p.pid) - ed.seeds.indexOf(q.pid)));
  }
  function solve(ed) {
    const res = ed.res || {}, out = { games: [], groups: null, table: null, champion: null, vice: null, third: null };
    const koFrom = (ranked, size) => {
      let slots = seedOrderN(size).map(s => ranked[s - 1]);
      let round = []; for (let i = 0; i < slots.length; i += 2) round.push([slots[i], slots[i + 1]]);
      let sz = size, r = 0, semis = null;
      while (round.length) {
        const winners = [];
        if (round.length === 2) semis = [];
        round.forEach(([a, b], i) => {
          const key = 'k' + r + '_' + i;
          // ida e volta (19/12/2026, Super Mundial): todas as fases menos a final; soma dos gols decide,
          // empate no agregado → jogo de desempate (prorrogação e pênaltis)
          if (ed.koLegs === 2 && round.length > 1) {
            const lab = koName(sz) + ` · confronto ${i + 1}`;
            const g1 = { key: key + 'i', a, b, label: lab + ' · ida', phase: 'k' + sz, draw: true, done: false, w: undefined };
            const g2 = { key: key + 'v', a: b, b: a, label: lab + ' · volta', phase: 'k' + sz, draw: true, done: false, w: undefined };
            [g1, g2].forEach(g => { if (g.a && g.b && res[g.key]) { g.done = true; g.w = res[g.key] === 'a' ? g.a : res[g.key] === 'b' ? g.b : null; } });
            out.games.push(g1, g2);
            const tie = { a, b, done: false, w: undefined, agg: null };
            if (g1.done && g2.done) {
              const s1 = V40.futGoals((ed.score || {})[g1.key], res[g1.key]), s2 = V40.futGoals((ed.score || {})[g2.key], res[g2.key]);
              const ga = s1[0] + s2[1], gb = s1[1] + s2[0]; tie.agg = [ga, gb];
              g2.label += ` · agregado ${ga}×${gb}`;
              const sc2 = (ed.score || {})[g2.key];
              if (ga !== gb) { tie.done = true; tie.w = ga > gb ? a : b; }
              // 21/12/2026: agregado empatado → pênaltis no fim da volta (sem jogo de desempate)
              else if (Array.isArray(sc2) && sc2.length > 2) { tie.done = true; tie.w = sc2[2] > sc2[3] ? b : a; g2.label += ` · pênaltis ${sc2[3]}×${sc2[2]}`; }
              else {
                const g3 = { key: key + 'p', a, b, label: lab + ` · desempate (agregado ${ga}×${gb}: prorrogação e pênaltis)`, phase: 'k' + sz, draw: false, done: false, w: undefined };
                if (res[g3.key]) { g3.done = true; g3.w = res[g3.key] === 'a' ? a : b; tie.done = true; tie.w = g3.w; }
                out.games.push(g3);
              }
            }
            if (semis) semis.push(tie);
            winners.push(tie.done ? tie.w : undefined);
            return;
          }
          const g = { key, a, b, label: koName(sz) + (round.length > 1 ? ` · jogo ${i + 1}` : ''), phase: 'k' + sz, draw: false, done: false, w: undefined };
          if (a && b && res[key]) { g.done = true; g.w = res[key] === 'a' ? a : b; }
          out.games.push(g); if (semis) semis.push(g);
          winners.push(g.done ? g.w : undefined);
        });
        if (round.length === 1) {
          const f = out.games[out.games.length - 1];
          if (semis && semis.length === 3) semis = semis.slice(0, 2);
          if (semis && semis.length === 2) {
            const L = x => (x.done ? (x.w === x.a ? x.b : x.a) : undefined);
            const t3 = { key: 'third', a: L(semis[0]), b: L(semis[1]), label: '🥉 Disputa de 3º lugar', phase: 'third', draw: false, done: false, w: undefined };
            if (t3.a && t3.b && res.third) { t3.done = true; t3.w = res.third === 'a' ? t3.a : t3.b; }
            out.games.splice(out.games.length - 1, 0, t3);
            out.third = t3.done ? t3.w : null;
          }
          if (f.done) { out.champion = f.w; out.vice = f.w === f.a ? f.b : f.a; }
          break;
        }
        const nx = []; for (let i = 0; i < winners.length; i += 2) nx.push([winners[i], winners[i + 1]]);
        round = nx; sz /= 2; r++;
      }
    };
    if (ed.fmt === 'gk' || ed.fmt === 'g32') {
      const G = ed.G, s = ed.seeds;
      const groups = Array.from({ length: G }, (_, g) => [s[g], s[2 * G - 1 - g], s[2 * G + g], s[4 * G - 1 - g]].filter(Boolean));
      // sobra (21/12/2026): quem passa de 4 por grupo entra nos primeiros grupos, que ficam com 5
      s.slice(4 * G).forEach((p, i) => { if (p && groups[i % G]) groups[i % G].push(p); });
      const pairsOf = m => m.length <= 4 ? PAIRS4 : (() => { const out = []; for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) out.push([i, j]); return out; })();
      const gg = [];
      groups.forEach((m, g) => pairsOf(m).forEach(([x, y], k) => { if (m[x] && m[y]) gg.push({ key: 'g' + g + '_' + k, a: m[x], b: m[y], g, label: `Grupo ${GN[g]} · ${ed.legs === 2 ? 'turno · ' : ''}rodada ${Math.floor(k / 2) + 1}`, phase: 'grupos', draw: true, ord: Math.floor(k / 2) * 100 + g * 2 + (k % 2) }); }));
      // turno e returno nos grupos (18/12/2026: a partir da T2): mesmos confrontos, mando invertido
      if (ed.legs === 2) groups.forEach((m, g) => pairsOf(m).forEach(([x, y], k) => { if (m[x] && m[y]) gg.push({ key: 'g' + g + '_' + k + 'r', a: m[y], b: m[x], g, label: `Grupo ${GN[g]} · returno · rodada ${Math.floor(k / 2) + 4}`, phase: 'grupos', draw: true, ord: 1000 + Math.floor(k / 2) * 100 + g * 2 + (k % 2) }); }));
      // abertura: o campeão da edição anterior faz o 1º jogo (18/12/2026)
      if (ed.opener) { const og = gg.find(x => x.a === ed.opener || x.b === ed.opener); if (og) { og.ord = -1; og.label += ' · 🎉 abertura (atual campeão)'; } }
      gg.sort((p, q) => p.ord - q.ord);
      gg.forEach(x => { x.done = !!res[x.key]; x.w = x.done ? (res[x.key] === 'a' ? x.a : res[x.key] === 'b' ? x.b : null) : undefined; });
      out.games.push(...gg);
      out.groups = groups.map((m, g) => ({ g, members: m, table: rowsTable(ed, m, gg.filter(x => x.g === g)) }));
      const gDone = gg.every(x => x.done);
      let ranked = [];
      if (gDone) {
        const byPerf = (p, q) => (q.P - p.P) || (q.V - p.V) || (q.SG - p.SG) || (q.GP - p.GP) || (ed.seeds.indexOf(p.pid) - ed.seeds.indexOf(q.pid));
        const w = out.groups.map(x => x.table[0] && x.table[0].pid);
        // 2º colocados: todos, ou só os melhores se não couberem todos no mata-mata
        const r2rows = out.groups.map(x => x.table[1]).filter(Boolean);
        const r2 = (G * 2 <= ed.ko ? r2rows : r2rows.slice().sort(byPerf).slice(0, Math.max(0, ed.ko - G))).map(x => x.pid);
        const thirds = out.groups.map(x => x.table[2]).filter(Boolean).sort(byPerf);
        const nT = Math.max(0, ed.ko - G - r2.length);
        ranked = w.concat(r2, thirds.slice(0, nT).map(x => x.pid));
        out.bestThirds = thirds.slice(0, nT).map(x => x.pid);
        out.bestSeconds = G * 2 > ed.ko ? r2 : null;
      } else ranked = Array(ed.ko).fill(undefined);
      koFrom(ranked, ed.ko);
    } else if (ed.fmt === 'rr2') {
      const n = ed.seeds.length, arr = ed.seeds.slice(); if (n % 2) arr.push(null);
      const m = arr.length, rounds = [];
      const a2 = arr.slice();
      for (let r = 0; r < m - 1; r++) { const pr = []; for (let i = 0; i < m / 2; i++) { const a = a2[i], b = a2[m - 1 - i]; if (a && b) pr.push(r % 2 ? [b, a] : [a, b]); } rounds.push(pr); a2.splice(1, 0, a2.pop()); }
      const all = [];
      [0, 1].forEach(leg => rounds.forEach((pr, r) => pr.forEach(([a, b], i) => { const A = leg ? b : a, B = leg ? a : b; all.push({ key: `r${leg}_${r}_${i}`, a: A, b: B, label: `${leg ? 'Returno' : 'Turno'} · rodada ${r + 1 + leg * (m - 1)}`, phase: leg ? 'returno' : 'turno', draw: true }); })));
      all.forEach(x => { x.done = !!res[x.key]; x.w = x.done ? (res[x.key] === 'a' ? x.a : res[x.key] === 'b' ? x.b : null) : undefined; });
      out.games = all;
      out.table = rowsTable(ed, ed.seeds, all);
      if (all.every(x => x.done)) { out.champion = out.table[0].pid; out.vice = out.table[1] && out.table[1].pid; }
    } else if (ed.fmt === 'ko') {
      // ⚡ mata-mata com todo mundo (21/12/2026): se não fechar potência de 2, os de baixo jogam uma fase preliminar
      const s = ed.seeds, N = s.length; let P = 1; while (P * 2 <= N) P *= 2;
      const E = N - P;
      if (Array.isArray(ed.slots)) {
        // 🎲 sorteio guardado (21/12/2026): chave sorteada, com os 12 melhores separados até as oitavas
        const W = (ed.prelim || []).map(([a, b], i) => {
          const key = 'p_' + i, g = { key, a, b, label: `🎟️ Fase preliminar · jogo ${i + 1}`, phase: 'prelim', draw: false, done: !!res[key] };
          g.w = g.done ? (res[key] === 'a' ? a : b) : undefined; out.games.push(g); return g.w;
        });
        const slots = ed.slots.map(x => (typeof x === 'string' && x.indexOf('§P') === 0) ? W[+x.slice(2)] : x);
        const so = seedOrderN(P), ranked = []; so.forEach((seed, i) => { ranked[seed - 1] = slots[i]; });
        koFrom(ranked, P);
      } else {
        const ranked = s.slice(0, P - E);
        for (let i = 0; i < E; i++) {
          const a = s[P - E + i], b = s[N - 1 - i], key = 'p_' + i;
          const g = { key, a, b, label: `🎟️ Fase preliminar · jogo ${i + 1}`, phase: 'prelim', draw: false, done: !!res[key] };
          g.w = g.done ? (res[key] === 'a' ? a : b) : undefined;
          out.games.push(g); ranked.push(g.done ? g.w : undefined);
        }
        koFrom(ranked, P);
      }
      // Copa Quântica (21/12/2026): sem prorrogação — empate vai direto pros pênaltis; só a final (jogo único,
      // sede sorteada) tem prorrogação
      out.games.forEach(g => { if (g.phase === 'final' || g.phase === 'k2') { if (ed.venue) g.label += ` · 🏟️ ${ed.venue}`; } else g.pensOnly = true; });
    } else if (ed.fmt === 'one') {
      const g = { key: 'f', a: ed.seeds[0], b: ed.seeds[1], label: '🔁 Jogo único', phase: 'final', draw: false, done: !!res.f };
      g.w = g.done ? (res.f === 'a' ? g.a : g.b) : undefined;
      out.games = [g];
      if (g.done) { out.champion = g.w; out.vice = g.w === g.a ? g.b : g.a; }
    }
    // ida e volta (21/12/2026): na fase, primeiro todos os jogos de ida, depois todas as voltas, depois os desempates
    { const pend = out.games.filter(x => !x.done && x.a && x.b), f = pend[0];
      const leg = x => { const m = /^k\d+_\d+([ivp])$/.exec(x.key || ''); return m ? 'ivp'.indexOf(m[1]) : 0; };
      out.cur = f ? pend.filter(x => x.phase === f.phase).reduce((b, x) => leg(x) < leg(b) ? x : b, f) : null; }
    return out;
  }

  // ---------- simulação ----------
  // 🥅 volta com agregado empatado: pênaltis no fim do jogo (21/12/2026)
  function addPens(sm, wSide, rnd, fixed) {
    rnd = rnd || Math.random;
    const ra = sm.ra || 7, rb = sm.rb || 7;
    const pA = Math.min(0.92, Math.max(0.6, 0.76 + (ra - rb) * 0.012)), pB = Math.min(0.92, Math.max(0.6, 0.76 + (rb - ra) * 0.012));
    let a = 0, b = 0; for (let i = 0; i < 5; i++) { if (rnd() < pA) a++; if (rnd() < pB) b++; }
    let guard = 0; while (a === b && guard++ < 40) { const x = rnd() < pA, y = rnd() < pB; if (x !== y) { if (x) a++; else b++; } }
    if (a === b) a++;
    if (wSide && (a > b ? 'a' : 'b') !== wSide) [a, b] = [b, a];
    if (fixed) [a, b] = fixed;
    sm.pen = [a, b]; sm.w = a > b ? 'a' : 'b';
    const n = Math.max(5, a, b), seq = [];
    [['a', a, sm.la], ['b', b, sm.lb]].forEach(([sd, h, L]) => {
      const tk = L && L.length > 1 ? L.slice(1) : [(L && L[0]) || '?'];
      const hits = new Array(n).fill(false); Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5).slice(0, h).forEach(i => { hits[i] = true; });
      hits.forEach((x, i) => seq.push([i, sd, tk[i % tk.length], x]));
    });
    sm.penSeq = seq.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1));
    return sm;
  }
  function voltaPens(ed, g, sm) {
    const m = /^(k\d+_\d+)v$/.exec(g.key || ''); if (!sm || !m || sm.pen) return sm;
    const ik = m[1] + 'i'; if (!(ed.res || {})[ik]) return sm;
    const s1 = V40.futGoals((ed.score || {})[ik], ed.res[ik]);
    if (s1[0] + sm.gb === s1[1] + sm.ga) addPens(sm);
    return sm;
  }
  V40._fimPens = { addPens, voltaPens };
  async function simGame(ed, g) {
    const A = teamOf(ed, g.a), B = teamOf(ed, g.b);
    let la = [], lb = [];
    try { [la, lb] = await Promise.race([V40.futPrepare(g.a, V40.teamCastDesc(A), g.b, V40.teamCastDesc(B)), new Promise(r => setTimeout(() => r([[], []]), 6000))]) || [[], []]; } catch (e) {}
    return V40.futSim(V40.teamStrength(A) || 7, V40.teamStrength(B) || 7, g.draw ? false : (g.pensOnly ? 'pens' : true), la, lb);
  }
  // 18/12/2026: resultado "guardado" (jogos zerados que devem sair iguais quando simular de novo)
  async function replayGame(ed, g, r, sc) {
    const A = teamOf(ed, g.a), B = teamOf(ed, g.b);
    let la = [], lb = [];
    try { [la, lb] = await Promise.race([V40.futPrepare(g.a, V40.teamCastDesc(A), g.b, V40.teamCastDesc(B)), new Promise(x => setTimeout(() => x([[], []]), 6000))]) || [[], []]; } catch (e) {}
    return V40.futReplay(V40.teamStrength(A) || 7, V40.teamStrength(B) || 7, g.draw ? false : (g.pensOnly ? 'pens' : true), la, lb, r, sc);
  }
  V40.futReplay = function (ra, rb, ko, la, lb, r, sc) {
    let sm = null;
    if (Array.isArray(sc) && sc.length === 2) sm = V40.futSimScore(ra, rb, ko && sc[0] !== sc[1], la, lb, sc[0], sc[1]);
    if (sm && r && r !== 'd' && sm.w !== r) sm.w = r;
    if (!sm) sm = V40.futSimAs(ra, rb, ko, la, lb, r);
    if (!sm) sm = { ga: r === 'a' ? 1 : 0, gb: r === 'b' ? 1 : 0, ev: [], ra, rb, la, lb, w: r };
    return sm;
  };
  function record(def, key, sm, pickSide) {
    const ed = V40.get(def.key, null); if (!ed) return;
    ed.score = ed.score || {};
    if (sm) { ed.res[key] = sm.w; ed.score[key] = V40.futPack(sm); const g = solve(ed).games.find(x => x.key === key); if (g) V40.futStore(def.pre + '|' + ed.n + '|' + key, sm, g.a, g.b); }
    else { ed.res[key] = pickSide; delete ed.score[key]; }
    ed.log = (ed.log || []).concat([key]);
    { const t0 = V40.today(); ed.day = ed.day && ed.day.d === t0 ? { d: t0, n: (ed.day.n || 0) + 1 } : { d: t0, n: 1 }; }
    const S = solve(ed);
    if (S.champion && !ed.champion) { ed.champion = S.champion; ed.vice = S.vice; ed.finishedAt = V40.today(); try { def.onChampion && def.onChampion(ed, S); } catch (e) {} }
    if (!V40.set(def.key, ed)) V40.toast('⚠️ Não deu pra salvar o resultado');
  }
  async function play(def, mode, btn) {
    if (V40.guard && !V40.guard()) return;
    let n = 0; const ph0 = (() => { const ed = V40.get(def.key, null); const S = ed && solve(ed); return S && S.cur ? S.cur.phase : null; })();
    // 🗓️ limite por dia (Copa Quântica): espalha os jogos até a data da final
    const lim = def.dayLimit ? def.dayLimit() : null;
    if (lim && lim.left <= 0) { V40.toast(lim.msg || '🗓️ O limite de hoje acabou — amanhã tem mais'); return; }
    try {
      while (true) {
        const ed = V40.get(def.key, null); if (!ed) break;
        const S = solve(ed); const g = S.cur; if (!g) break;
        if (mode === 'phase' && g.phase !== ph0) break;
        if (lim && n >= lim.left) break;
        if (lim && lim.finalLocked && g.phase === (lim.lockPhase || 'k2')) { if (!n) V40.toast(lim.finalMsg || '🔒 A final ainda não'); break; }
        if (btn) { btn.disabled = true; btn.textContent = n ? `⏳ ${n} jogo(s)…` : '⏳ Escalando os times…'; }
        const pre = ed.pre && ed.pre.res ? ed.pre.res[g.key] : null;
        const sm = voltaPens(ed, g, pre ? await replayGame(ed, g, pre, (ed.pre.score || {})[g.key]) : await simGame(ed, g));
        record(def, g.key, sm);
        n++;
        if (mode === 'one') { const A = teamOf(ed, g.a), B = teamOf(ed, g.b); if (btn && btn.dataset.watch) V40.futWatch(sm, A, B); break; }
        if (n > 600) break;
      }
    } catch (e) { console.error(e); V40.toast('⚠️ Não deu pra simular: ' + (e && e.message || e)); }
    V40.renderLiga();
  }

  // ---------- telas ----------
  // ⚠️ punição manual (18/12/2026): perde pontos em qualquer campeonato de pontos (liga, grupos, Balsa)
  const penBadge = n => n ? ` <small style="color:#e05a5a;white-space:nowrap;">⚠️ −${n} pts</small>` : '';
  V40.penBadge = penBadge;
  V40.penPanelHtml = function (id, teams, pen) {
    pen = pen || {};
    const cur = Object.keys(pen).filter(p => pen[p]);
    const tn = p => { const t = teams.find(x => x.pid === p) || {}; return `${t.icon || ''} ${esc(t.name || p)}`; };
    return `<details class="v40-help" style="margin-top:8px;"><summary>⚠️ Punir time${cur.length ? ` (${cur.length})` : ''}</summary>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;">
        <select id="${id}T" style="flex:1;min-width:160px;">${teams.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(t => `<option value="${esc(t.pid)}">${esc(t.name)}</option>`).join('')}</select>
        <input id="${id}N" type="number" min="1" max="99" value="3" style="width:4.5em;"> <span class="v40-muted">pts</span>
        <button id="${id}Go">⚠️ Punir</button>
      </div>
      ${cur.length ? `<div style="margin-top:6px;">${cur.map(p => `<div class="v40-row"><span style="flex:1">${tn(p)} <small style="color:#e05a5a">−${pen[p]} pts</small></span><button data-penrm="${esc(p)}" data-penid="${id}">✖ Tirar</button></div>`).join('')}</div>` : '<p class="v40-muted" style="margin:6px 0 0;">Nenhum time punido.</p>'}
    </details>`;
  };
  V40.penPanelWire = function (el, id, apply) {
    const go = el.querySelector('#' + id + 'Go');
    if (go) go.addEventListener('click', () => {
      const pid = el.querySelector('#' + id + 'T').value, n = Math.round(+el.querySelector('#' + id + 'N').value || 0);
      if (!pid || n <= 0) return;
      apply(pid, n); V40.toast(`⚠️ Punição: −${n} pts`); V40.renderLiga();
    });
    el.querySelectorAll(`[data-penid="${id}"]`).forEach(b => b.addEventListener('click', () => { apply(b.dataset.penrm, 0); V40.renderLiga(); }));
  };
  const tableHtml = (ed, rows, opts) => `<div class="v40-l4table"><div class="v40-l4row g9 head"><span class="lpos">#</span><span class="lname">TIME</span><span>J</span><span>V</span><span>E</span><span>D</span><span>Gols</span><span>SG</span><span class="lpts">P</span></div>${rows.map((r, k) => `<div class="v40-l4row g9 ${opts && opts.mark ? opts.mark(k, r) : ''}"><span class="lpos">${k + 1}º</span><span class="lname">${nm(ed, r.pid)}${penBadge(r.pen)}</span><span>${r.J}</span><span>${r.V}</span><span>${r.E}</span><span>${r.D}</span><span>${r.GP}:${r.GC}</span><span>${r.SG > 0 ? '+' : ''}${r.SG}</span><span class="lpts">${r.P}</span></div>`).join('')}</div>`;
  const clsOf = (a, b) => (V40.classicPids ? V40.classicPids(a, b) : null);
  const clsTag = (a, b) => { const f = clsOf(a, b); return f ? ` <small style="color:var(--gold,#e8b84a);white-space:nowrap;">⚡ ${esc(f.name)}</small>` : ''; };
  function clsList(pairs) { const L = []; pairs.forEach(([a, b]) => { const f = clsOf(a, b); if (f) L.push({ a, b, f }); }); return L; }
  function clsCard(L, nmf, title) {
    if (!L.length) return '';
    return `<div class="stat-card"><h4>⚡ ${title || 'Clássicos'} (${L.length})</h4>${L.map(x => `<div class="v40-row"><span style="flex:1">${nmf(x.a)} <b>×</b> ${nmf(x.b)}</span><small class="v40-muted">${x.f.emoji} ${esc(x.f.name)}</small></div>`).join('')}</div>`;
  }
  V40.clsList = clsList; V40.clsCard = clsCard; V40.clsTag = clsTag;


  // 🏆 chaveamento em árvore (21/12/2026): metade de cima desce, metade de baixo sobe, final no meio
  // (3º lugar do lado, taça do outro) — pôsteres redondos no lugar das bandeiras
  function bracketHtml(ed, ko) {
    const by = liveBy(), T = pid => by[pid] || (ed.teams || []).find(t => t.pid === pid) || null;
    const sc = ed.score || {}, res = ed.res || {};
    const info = grp => {
      const g1 = grp.find(m => /i$/.test(m.key)) || grp[0], g2 = grp.find(m => /v$/.test(m.key)), g3 = grp.find(m => /p$/.test(m.key));
      const a = g1.a, b = g1.b; let main = null, pens = null, sub = '', w;
      if (grp.length === 1) {
        if (g1.done) { const x = sc[g1.key]; main = V40.futGoals(x, res[g1.key]); if (Array.isArray(x) && x.length > 2) pens = [x[2], x[3]]; w = g1.w; }
      } else {
        const gl = m => m && m.done ? V40.futGoals(sc[m.key], res[m.key]) : null;
        const s1 = gl(g1), s2r = gl(g2), s2 = s2r ? [s2r[1], s2r[0]] : null;
        if (s1) sub = `ida ${s1[0]}×${s1[1]}` + (s2 ? ` · volta ${s2[0]}×${s2[1]}` : '');
        if (s1 && s2) { main = [s1[0] + s2[0], s1[1] + s2[1]]; if (main[0] !== main[1]) w = main[0] > main[1] ? a : b; }
        { const x2 = g2 && g2.done ? sc[g2.key] : null; if (main && main[0] === main[1] && Array.isArray(x2) && x2.length > 2) { pens = [x2[3], x2[2]]; w = pens[0] > pens[1] ? a : b; } }
        if (g3) { const x = sc[g3.key]; if (g3.done) { w = g3.w; if (Array.isArray(x)) { sub += ` · desemp. ${x[0]}×${x[1]}`; if (x.length > 2) pens = [x[2], x[3]]; } } else sub += ' · desempate'; }
      }
      return { a, b, main, pens, sub, w, cls: a && b && clsOf(a, b) };
    };
    const side = (pid, w) => {
      if (pid === undefined) return `<div class="bk-t"><span class="bk-ph">?</span><span class="bk-n v40-muted">a definir</span></div>`;
      const t = T(pid) || { name: '—', icon: '❔' };
      const ph = t.poster ? `<img class="bk-ph" src="${t.poster}" alt="" loading="lazy" onerror="this.outerHTML='<span class=&quot;bk-ph&quot;>${t.icon || '🎬'}</span>'">` : `<span class="bk-ph">${t.icon || '🎬'}</span>`;
      return `<div class="bk-t ${w ? (w === pid ? 'w' : 'l') : ''}" title="${esc(t.name)}">${ph}<span class="bk-n">${esc(t.name)}</span></div>`;
    };
    const card = (grp, x, y, extra) => {
      const f = info(grp), wa = f.w ? (f.w === f.a ? 'w' : 'l') : '', wb = f.w ? (f.w === f.b ? 'w' : 'l') : '';
      const scH = f.main ? `<span class="${wa}">${f.main[0]}${f.pens ? ` <small>(${f.pens[0]})</small>` : ''}</span> : <span class="${wb}">${f.main[1]}${f.pens ? ` <small>(${f.pens[1]})</small>` : ''}</span>` : '<span class="v40-muted">– : –</span>';
      return `<div class="bk-c${extra ? ' ' + extra : ''}" style="left:${x}px;top:${y}px">${f.cls ? '<i class="bk-cl">⚡</i>' : ''}<div class="bk-ts">${side(f.a, f.w)}${side(f.b, f.w)}</div><div class="bk-sc">${scH}</div>${f.sub ? `<div class="bk-sub">${f.sub}</div>` : ''}</div>`;
    };
    const idx = g => { const m = /^k\d+_(\d+)/.exec(g[0].key); return m ? +m[1] : 0; };
    const rounds = [...new Set(ko.filter(x => /^k\d/.test(x.phase)).map(x => x.phase))].sort((p, q) => +q.slice(1) - +p.slice(1))
      .map(ph => koGroups(ko.filter(x => x.phase === ph)).sort((p, q) => idx(p) - idx(q)));
    const third = ko.filter(x => x.phase === 'third'), pre = ko.filter(x => x.phase === 'prelim');
    const CW = 116, UNIT = 124, CH = 132, RH = 168;
    let h = '';
    if (pre.length) h += `<div class="v40-ko-rname" style="margin:4px 0">🎟️ Fase preliminar</div><div class="bk-pre">${koGroups(pre).map(g => card(g, 0, 0, 'st')).join('')}</div>`;
    if (!rounds.length) return h;
    const R = rounds.length, N0 = rounds[0].length, U = Math.max(1, N0 / 2), W = Math.max(U, 3) * UNIT, ox = (W - U * UNIT) / 2;
    const H = (2 * R - 1) * RH - (RH - CH), box = [], lines = [];
    const put = (r, j, cx, row) => { const x = cx - CW / 2, y = row * RH; box[r] = box[r] || []; box[r][j] = { cx, y }; return [x, y]; };
    let cards = '';
    for (let r = 0; r < R - 1; r++) {
      const n = rounds[r].length, half = n / 2, span = (U / half) * UNIT;
      rounds[r].forEach((g, j) => {
        const top = j < half, jj = top ? j : j - half, cx = ox + (jj + 0.5) * span, row = top ? r : 2 * R - 2 - r;
        const [x, y] = put(r, j, cx, row); cards += card(g, x, y);
      });
    }
    const fx = W / 2, [fX, fY] = put(R - 1, 0, fx, R - 1);
    cards += card(rounds[R - 1][0], fX, fY, 'fin');
    if (third.length) cards += `<div class="bk-lab" style="left:${fx + UNIT - CW / 2}px;top:${fY - 16}px">🥉 3º lugar</div>` + card(koGroups(third)[0], fx + UNIT - CW / 2, fY, 'thd');
    cards += `<div class="bk-cup" style="left:${fx - UNIT - CW / 2}px;top:${fY}px">🏆</div><div class="bk-lab" style="left:${fX}px;top:${fY - 16}px">Final</div>`;
    const link = (c, p) => { const up = c.y < p.y, y1 = up ? c.y + CH : c.y, y2 = up ? p.y : p.y + CH, ym = (y1 + y2) / 2; lines.push(`M${c.cx} ${y1}V${ym}H${p.cx}V${y2}`); };
    for (let r = 1; r < R; r++) (box[r] || []).forEach((p, j) => { if (!p) return; [2 * j, 2 * j + 1].forEach(c => { const cb = (box[r - 1] || [])[c]; if (cb) link(cb, p); }); });
    if (R === 1) { /* só a final */ }
    else if (rounds[R - 2].length === 2) { /* semifinais ligadas acima */ }
    return h + `<div class="bk-scroll"><div class="bk" style="width:${W}px;height:${H + 8}px"><svg class="bk-ln" width="${W}" height="${H}"><path d="${lines.join('')}"/></svg>${cards}</div></div>`;
  }
  // ida e volta num card só (21/12/2026): placar da ida, da volta e o agregado entre parênteses
  function koGroups(gs) { const out = [], by = {}; gs.forEach(m => { const mm = /^(k\d+_\d+)[ivp]$/.exec(m.key || ''); if (!mm) { out.push([m]); return; } if (!by[mm[1]]) { by[mm[1]] = []; out.push(by[mm[1]]); } by[mm[1]].push(m); }); return out; }
  function koTieHtml(ed, grp) {
    const g1 = grp.find(m => /i$/.test(m.key)) || grp[0], g2 = grp.find(m => /v$/.test(m.key)), g3 = grp.find(m => /p$/.test(m.key));
    const a = g1.a, b = g1.b, sc = ed.score || {}, res = ed.res || {};
    const gl = m => m && m.done ? V40.futGoals(sc[m.key], res[m.key]) : null;
    const s1 = gl(g1), s2r = gl(g2), s2 = s2r ? [s2r[1], s2r[0]] : null;
    const agg = s1 && s2 ? [s1[0] + s2[0], s1[1] + s2[1]] : null;
    let w; if (g3 && g3.done) w = g3.w; else if (agg && agg[0] !== agg[1]) w = agg[0] > agg[1] ? a : b; else if (agg && g2 && Array.isArray(sc[g2.key]) && sc[g2.key].length > 2) w = sc[g2.key][2] > sc[g2.key][3] ? b : a;
    const cls = t => w ? (w === t ? 'win' : 'lose') : '';
    const line = (lab, x) => `<small class="v40-ko-leg">${lab} <b>${x ? x[0] + ' × ' + x[1] : '–'}</b></small>`;
    return `<div class="v40-ko-m v40-ko-tie">${a && b && clsOf(a, b) ? '<small>⚡ clássico</small>' : ''}<span class="${cls(a)}">${nm(ed, a)}</span><span class="${cls(b)}">${nm(ed, b)}</span>${line('Ida', s1)}${line('Volta', s2)}${agg ? `<small class="v40-ko-agg">(agregado ${agg[0]} × ${agg[1]}${g2 && Array.isArray(sc[g2.key]) && sc[g2.key].length > 2 ? ` · pên. ${sc[g2.key][3]}×${sc[g2.key][2]}` : ''})</small>` : ''}${g3 ? `<small class="v40-ko-leg">Desempate ${g3.done && sc[g3.key] ? '<b>' + V40.futTxt(sc[g3.key]) + '</b>' : '–'}</small>` : ''}</div>`;
  }
  function compHtml(def) {
    const ed = V40.get(def.key, null);
    const head = `<h4>${def.title}${ed && !/^temp\d/.test(def.key || '') ? ` <small class="v40-muted">· edição ${ed.n}</small>` : ''}</h4><details class="v40-help"><summary>📜 Regulamento</summary><ol style="margin:6px 0 0 18px;padding:0;font-size:0.8rem;">${def.rules.map(r => `<li>${r}</li>`).join('')}</ol></details>`;
    if (!ed) {
      const pv = def.preview();
      return `<div class="stat-card">${head}${pv.html}
        <button class="v40-primary" id="v40FimStart" style="margin-top:10px;width:100%;" ${pv.ok ? '' : 'disabled'}>${pv.ok ? `▶️ Começar ${def.short}` : (pv.lock || '🔒 Ainda não')}</button>${pv.ok && pv.list && pv.list.length ? V40.penPanelHtml('v40FimPen', pv.list.map(r => ({ pid: r.pid, name: r.name, icon: r.icon })), (V40.get('pen-pend', null) || {})[def.key]) + '<p class="v40-muted" style="margin:4px 0 0;font-size:0.75rem;">A punição vale desde o 1º jogo.</p>' : ''}</div>${(() => { const pl = (pv.list || []).map(r => r.pid).filter(Boolean), prs = []; for (let a = 0; a < pl.length; a++) for (let b = a + 1; b < pl.length; b++) prs.push([pl[a], pl[b]]); return clsCard(clsList(prs), p => { const r = pv.list.find(x => x.pid === p) || {}; return `${r.icon || ''} ${esc(r.name || p)}`; }, (def.key || '').endsWith('-sb') ? 'Clássicos' : 'Clássicos possíveis'); })()}`;
    }
    const S = solve(ed);
    const cur = S.cur;
    let h = `<div class="stat-card">${head}${def.dayNote ? def.dayNote(ed, S) : ''}`;
    if (S.champion) h += `<div class="v40-daydone">🏆 <b>Campeão: ${nm(ed, S.champion)}</b>${S.vice ? `<br><span class="v40-muted">vice: ${nm(ed, S.vice)}${S.third ? ` · 3º: ${nm(ed, S.third)}` : ''}</span>` : ''}</div>`;
    if (def.extraTop) h += def.extraTop(ed, S);
    if (cur) {
      const done = S.games.filter(x => x.done).length;
      const A = teamOf(ed, cur.a), B = teamOf(ed, cur.b);
      const card = (t, side) => (V40.teamCard ? V40.teamCard(t, `data-fimpick="${cur.key}" data-side="${side}"`) : `<button class="v40-l4-team" data-fimpick="${cur.key}" data-side="${side}">${t.icon || ''} ${esc(t.name)}</button>`);
      h += `<p class="v40-muted" style="margin:4px 0;">${done} de ${S.games.filter(x => x.a !== null).length} jogos</p>
        <h4 style="margin:6px 0;">⚔️ ${esc(cur.label)}</h4>${(() => { const f = clsOf(cur.a, cur.b); return (f && V40.classicBanner ? V40.classicBanner(f) : '') + (V40.betBanner ? V40.betBanner(def.pre, cur.a, cur.b) : ''); })()}
        <p class="v40-muted" style="margin-top:-4px;">${cur.draw ? 'Simule ou toque no vencedor (= pra empate).' : 'Mata-mata não tem empate: simule (prorrogação e pênaltis se precisar) ou toque no vencedor.'}</p>
        <div class="v40-l4-match">${card(A, 'a')}${cur.draw ? `<button class="v40-l4-draw" data-fimpick="${cur.key}" data-side="d">=</button>` : '<div class="v40-vs">VS</div>'}${card(B, 'b')}</div>
        <div class="v40-fut-btns"><button class="v40-primary" id="v40FimOne" data-watch="1">▶️ Simular jogo</button><button id="v40FimQ">⚡ Direto pro resultado</button><button id="v40FimPhase">⏩ Simular a fase</button><button id="v40FimAll">⏭ Simular tudo</button></div>`;
    }
    h += `</div>`;
    const qual = (k, r) => (k === 0) || (k === 1 && (!S.bestSeconds || S.bestSeconds.includes(r.pid))) || (S.bestThirds || []).includes(r.pid);
    if (S.groups) h += `<div class="stat-card"><h4>🗂 Fase de grupos</h4><div class="v40-gt-wrap">${S.groups.map(gr => V40.groupTableHtml('Grupo ' + GN[gr.g], gr.table, p => nm(ed, p) + penBadge((ed.pen || {})[p]), qual)).join('')}</div><p class="v40-muted" style="margin:6px 0 0;">${ed.legs === 2 ? 'Turno e returno: cada time joga 6 vezes no grupo (2 contra cada um).' : 'Cada time joga 3 vezes no grupo (contra os outros 3).'}${S.groups.some(g => g.members.length > 4) ? ' Grupos com 5: cada time enfrenta os outros 4.' : ''} Em destaque: quem está classificando pro mata-mata.</p>${ed.ko > 2 * ed.G ? `<p class="v40-muted">Passam os 2 primeiros de cada grupo + os ${ed.ko - 2 * ed.G} melhores 3º colocados.</p>` : ed.ko < 2 * ed.G ? `<p class="v40-muted">Passam os 1º de cada grupo + os ${ed.ko - ed.G} melhores 2º colocados.</p>` : ''}</div>`;
    if (S.table) h += `<div class="stat-card"><h4>📋 Classificação</h4>${def.tableNote || ''}${tableHtml(ed, S.table, { mark: def.mark })}</div>`;
    const ko = S.games.filter(x => x.phase !== 'grupos' && x.phase !== 'turno' && x.phase !== 'returno');
    if (ko.length && ed.fmt !== 'one') {
      const phases = [...new Set(ko.map(x => x.phase))];
      // 🗺️ 02/01/2027 (pedido): aba "Chaveamento" — o mata-mata inteiro encolhido pra caber na tela, sem arrastar pro lado
      const fit = (V40._bkFit || {})[def.key];
      h += `<div class="stat-card${fit ? ' bk-fitmode' : ''}" style="${fit ? 'column-span:all;' : ''}"><h4>⚔️ Mata-mata</h4><div class="v40-subtabs" style="margin:0 0 8px;"><button data-bkmode="0" class="${fit ? '' : 'on'}">⚔️ Jogos</button><button data-bkmode="1" class="${fit ? 'on' : ''}">🗺️ Chaveamento</button></div>${bracketHtml(ed, ko)}</div>`;
    }
    const played = (ed.log || []).slice().reverse().slice(0, 12).map(k => S.games.find(x => x.key === k)).filter(x => x && x.done && x.a && x.b);
    if (played.length) h += `<div class="stat-card v40-recap-list"><h4>🗒️ Últimos resultados</h4>${played.map(m => { const A = teamOf(ed, m.a), B = teamOf(ed, m.b), sc = (ed.score || {})[m.key]; return `<div class="v40-row"><span style="flex:1">${nm(ed, m.a)} <b>×</b> ${nm(ed, m.b)}${clsTag(m.a, m.b)}<br><small class="v40-muted">${sc ? `<b>${V40.futTxt(sc)}</b> · ` : ''}${m.w ? 'venceu ' + esc(teamOf(ed, m.w).name) : 'empate'} · ${esc(m.label)}</small></span>${V40.futReplayBtn(def.pre + '|' + ed.n + '|' + m.key, A, B, sc, ed.res[m.key])}</div>`; }).join('')}</div>`;
    { const prs = [], seen = new Set();
      S.games.forEach(g => { if (!g.a || !g.b || !['grupos', 'turno', 'returno'].includes(g.phase)) return; const k2 = g.a < g.b ? g.a + '|' + g.b : g.b + '|' + g.a; if (seen.has(k2)) return; seen.add(k2); prs.push([g.a, g.b]); });
      h += clsCard(clsList(prs), p => nm(ed, p)); }
    h += `<div class="stat-card"><button id="v40FimUndo" ${(ed.log || []).length ? '' : 'disabled'}>↺ Desfazer último</button> <button id="v40FimReset">🗑 Recomeçar</button>${(ed.fmt === 'gk' || ed.fmt === 'g32' || ed.fmt === 'rr2') ? V40.penPanelHtml('v40FimPen', ed.seeds.map(p => teamOf(ed, p)), ed.pen) : ''}</div>`;
    return h;
  }
  // encolhe o chaveamento pra largura da tela (modo 🗺️ Chaveamento)
  function bkFit(root) {
    (root || document).querySelectorAll('.bk-fitmode .bk-scroll').forEach(sc => {
      const bk = sc.querySelector('.bk'); if (!bk) return;
      bk.style.transform = ''; bk.style.zoom = ''; sc.style.height = '';
      const W = bk.offsetWidth, H = bk.offsetHeight, cw = sc.clientWidth || sc.parentElement.clientWidth;
      if (!W || !cw) return;
      const k = Math.min(1, (cw - 2) / W);
      // "zoom" encolhe de verdade (o iPad também entende); sem ele, cai pro scale
      if ('zoom' in bk.style) { bk.style.zoom = k; sc.style.overflow = 'hidden'; }
      else { bk.style.transformOrigin = 'top left'; bk.style.transform = `scale(${k})`; sc.style.overflow = 'hidden'; sc.style.height = Math.ceil(H * k) + 'px'; }
      // o modo normal centraliza rolando pro lado — aqui volta pro começo, senão o desenho encolhido fica fora da vista
      sc.scrollLeft = 0; requestAnimationFrame(() => { sc.scrollLeft = 0; });
    });
  }
  V40.bkFit = bkFit;
  window.addEventListener('resize', () => { try { bkFit(); } catch (e) {} });
  function wireComp(def, el) {
    el.querySelectorAll('[data-bkmode]').forEach(b => b.addEventListener('click', () => {
      V40._bkFit = V40._bkFit || {}; V40._bkFit[def.key] = b.dataset.bkmode === '1';
      if (V40.renderLiga) V40.renderLiga(); else if (typeof render === 'function') render();
    }));
    setTimeout(() => { try { bkFit(el); } catch (e) {} }, 30);
    el.querySelectorAll('.bk-scroll').forEach(b => { if (!b.closest('.bk-fitmode')) b.scrollLeft = (b.scrollWidth - b.clientWidth) / 2; });
    const st = el.querySelector('#v40FimStart');
    if (st) st.addEventListener('click', () => { if (V40.guard && !V40.guard()) return; const pv = def.preview(); if (!pv.ok) return; if (pv.confirm && !confirm(pv.confirm)) return; def.start(pv); V40.renderLiga(); });
    el.querySelectorAll('[data-fimpick]').forEach(b => b.addEventListener('click', async () => {
      if (V40.guard && !V40.guard()) return;
      const ed = V40.get(def.key, null); if (!ed) return;
      const g = solve(ed).games.find(x => x.key === b.dataset.fimpick); if (!g || g.done) return;
      const side = b.dataset.side;
      let sm = null;
      try { const A = teamOf(ed, g.a), B = teamOf(ed, g.b); sm = voltaPens(ed, g, V40.futSimAs(V40.teamStrength(A) || 7, V40.teamStrength(B) || 7, !g.draw, [], [], side)); } catch (e) {}
      record(def, g.key, sm, sm ? null : side); V40.renderLiga();
    }));
    V40.penPanelWire(el, 'v40FimPen', (pid, n) => { const ed = V40.get(def.key, null);
      if (!ed) { const P = V40.get('pen-pend', null) || {}; const m = P[def.key] || {}; m[pid] = n ? (m[pid] || 0) + n : 0; if (!m[pid]) delete m[pid]; P[def.key] = m; V40.set('pen-pend', P); return; } ed.pen = ed.pen || {}; ed.pen[pid] = (n ? (ed.pen[pid] || 0) + n : 0); if (!ed.pen[pid]) delete ed.pen[pid]; V40.set(def.key, ed); });
    const b1 = el.querySelector('#v40FimOne'); if (b1) b1.addEventListener('click', () => play(def, 'one', b1));
    const bq = el.querySelector('#v40FimQ'); if (bq) bq.addEventListener('click', () => play(def, 'one', bq));
    const bp = el.querySelector('#v40FimPhase'); if (bp) bp.addEventListener('click', () => play(def, 'phase', bp));
    const ba = el.querySelector('#v40FimAll'); if (ba) ba.addEventListener('click', () => play(def, 'all', ba));
    const bu = el.querySelector('#v40FimUndo');
    if (bu) bu.addEventListener('click', () => {
      const ed = V40.get(def.key, null); if (!ed || !(ed.log || []).length) return;
      const k = ed.log.pop(); delete ed.res[k]; if (ed.score) delete ed.score[k];
      V40.futForget && V40.futForget(def.pre + '|' + ed.n + '|' + k);
      if (ed.champion) { try { def.onUnchampion && def.onUnchampion(ed); } catch (e) {} ed.champion = null; ed.vice = null; }
      V40.set(def.key, ed); V40.renderLiga();
    });
    const br = el.querySelector('#v40FimReset');
    if (br) br.addEventListener('click', () => {
      const ed = V40.get(def.key, null);
      if (ed && (ed.log || []).length && !confirm(`Recomeçar ${def.short} do zero? Os jogos dela se perdem.`)) return;
      if (ed && ed.champion) { try { def.onUnchampion && def.onUnchampion(ed); } catch (e) {} }
      V40.set(def.key, null); V40.renderLiga();
    });
  }

  // ---------- quem vai pra onde (tabela final da Liga) ----------
  function finalTable() {
    const teams = V40.ligaTeams(); const prog = V40.ligaProgress(teams); const table = V40.ligaStandings(teams);
    const by = {}; teams.forEach(t => { by[t.pid] = t; });
    return { teams, prog, table, by, done: prog.total > 0 && prog.played >= prog.total };
  }
  V40.fimRumos = function (n) {
    const inf = Math.min(V40.libSlots(n), n);
    let pio = n - inf >= PIORES_N ? PIORES_N : Math.max(0, n - inf);
    let nexus = Math.max(0, n - inf - pio);
    // a Copa Nexus precisa de grupos de 4: quem sobrar (1 a 3 times) vai pra Liga dos Piores — ninguém fica sem rumo
    if (nexus % 4) { pio += nexus % 4; nexus -= nexus % 4; }
    return { inf, nexus, piores: pio };
  };
  const lockMsg = () => { const f = V40.finals && V40.finals(); return f && V40.today() < f.inf1 ? `🔒 Abre em ${V40.fmtBR(f.inf1, true)}` : null; };
  const champHist = (id, ed, S) => { const h = V40.get('fim-campeoes', []); h.push({ id, n: ed.n, pid: S.champion, vice: S.vice || null, name: (teamOf(ed, S.champion) || {}).name, at: new Date().toISOString() }); V40.set('fim-campeoes', h); };
  const unChamp = (id, ed) => V40.set('fim-campeoes', V40.get('fim-campeoes', []).filter(c => !(c.id === id && c.n === ed.n)));
  const nextN = id => V40.get('fim-campeoes', []).filter(c => c.id === id).length + 1;

  // 🌐 Copa Nexus
  const NEXUS = {
    key: 'fim-nexus', pre: 'nx', short: 'a Copa Nexus', title: '🌐 Copa Nexus',
    rules: ['Vai do 65º colocado da Liga do Infinito até o 13º de baixo (os 12 últimos vão pra 💀 Liga dos Piores). Com 124 times na Liga, são 48.', 'Fase de grupos: grupos de 4 (um time de cada pote), todos contra todos, pode empatar.', 'Mata-mata de 32: os 2 primeiros de cada grupo + os melhores 3º colocados. Jogo único, empate vai pra prorrogação e pênaltis. Tem disputa de 3º lugar.', 'O campeão vai pro 🌀 Super Mundial e joga a 🔁 Recopa contra o campeão da ♾️ Copa do Infinito.'],
    preview() {
      const F = finalTable(); const R = V40.fimRumos(F.table.length);
      const list = F.table.slice(R.inf, R.inf + R.nexus);
      const lock = lockMsg();
      return { ok: list.length >= 8 && !lock, lock: lock || (list.length < 8 ? '🔒 Precisa de pelo menos 8 times nessa faixa' : null), list, F,
        confirm: F.done ? null : `Ainda faltam ${F.prog.total - F.prog.played} jogos da Liga. Começar a Copa Nexus com a tabela de agora?`,
        html: `<p class="v40-muted">Classificados agora: do <b>${R.inf + 1}º</b> ao <b>${R.inf + R.nexus}º</b> da Liga (${list.length} times).</p>${list.slice(0, 60).map((t, k) => `<div class="v40-row"><span style="width:3em">${R.inf + k + 1}º</span><span style="flex:1">${t.icon} ${esc(t.name)}</span><b>${t.P}</b></div>`).join('')}` };
    },
    start(pv) {
      const seeds = pv.list.map(t => t.pid); const n = seeds.length;
      const G = Math.max(2, Math.floor(n / 4)); const ko = n >= 40 ? 32 : n >= 20 ? 16 : 8;
      V40.set(this.key, { n: nextN('nexus'), created: new Date().toISOString(), fmt: 'gk', G, ko, seeds: seeds.slice(0, G * 4), teams: snap(seeds, pv.F.by), res: {}, log: [], score: {} });
    },
    onChampion(ed, S) { champHist('nexus', ed, S); V40.toast(`🌐 ${teamOf(ed, S.champion).name} é campeão da Copa Nexus!`); try { V40.confetti && V40.confetti(true); } catch (e) {} },
    onUnchampion(ed) { unChamp('nexus', ed); }
  };
  // 💀 Liga dos Piores
  const PIORES = {
    key: 'fim-piores', pre: 'pi', short: 'a Liga dos Piores', title: '💀 Liga dos Piores',
    rules: ['Os 12 últimos da Liga do Infinito são rebaixados pra cá (se a Copa Nexus não fechar em grupos de 4, os que sobram também vêm).', 'Turno e returno: todos contra todos, 2 vezes. Pode empatar.', 'Os 4 últimos da tabela são oficialmente os 4 piores filmes/séries da lista. 🪦', 'O campeão (o "melhor dos piores") ganha vaga no 🌀 Super Mundial.'],
    tableNote: '<p class="v40-muted" style="margin-top:-4px;">🪦 Os 4 últimos = os piores filmes/séries da lista.</p>',
    mark: (k, r) => { const ed = V40.get('fim-piores', null); return ed && k >= ed.seeds.length - 4 ? 'v40-z' : ''; },
    extraTop(ed, S) {
      if (!S.champion || !S.table) return '';
      const w = S.table.slice(-4).reverse();
      return `<div class="stat-card" style="margin-top:8px;"><h4>🪦 Os 4 piores da lista</h4>${w.map((r, k) => `<div class="v40-row"><span style="width:2.5em">${S.table.length - k}º</span><span style="flex:1">${nm(ed, r.pid)}</span><small class="v40-muted">${r.P} pts</small></div>`).join('')}</div>`;
    },
    preview() {
      const F = finalTable(); const R = V40.fimRumos(F.table.length);
      const list = F.table.slice(F.table.length - R.piores);
      const lock = lockMsg();
      return { ok: list.length >= 4 && !lock, lock: lock || (list.length < 4 ? '🔒 Ainda não tem times rebaixados' : null), list, F,
        confirm: F.done ? null : `Ainda faltam ${F.prog.total - F.prog.played} jogos da Liga. Começar a Liga dos Piores com a tabela de agora?`,
        html: `<p class="v40-muted">Rebaixados agora: os ${list.length} últimos da Liga.</p>${list.map((t, k) => `<div class="v40-row"><span style="width:3em">${F.table.length - list.length + k + 1}º</span><span style="flex:1">${t.icon} ${esc(t.name)}</span><b>${t.P}</b></div>`).join('')}` };
    },
    start(pv) { const seeds = pv.list.map(t => t.pid); V40.set(this.key, { n: nextN('piores'), created: new Date().toISOString(), fmt: 'rr2', seeds, teams: snap(seeds, pv.F.by), res: {}, log: [], score: {} }); },
    onChampion(ed, S) { champHist('piores', ed, S); V40.set('fim-piores-4', S.table.slice(-4).map(r => r.pid)); V40.toast('💀 Liga dos Piores encerrada — os 4 piores da lista estão definidos'); },
    onUnchampion(ed) { unChamp('piores', ed); V40.set('fim-piores-4', null); }
  };
  // 🔁 Recopa
  const infChamp = () => { const ed = V40.get('liga4-liberta', null); return ed && ed.champion ? ed.champion : null; };
  const RECOPA = {
    key: 'fim-recopa', pre: 'rc', short: 'a Recopa', title: '🔁 Recopa do Multiverso',
    rules: ['Campeão da ♾️ Copa do Infinito × campeão da 🌐 Copa Nexus.', 'Jogo único: empate vai pra prorrogação e pênaltis.', 'Vale só o título (entra na 🏛️ Estante). Não dá vaga nem cabeça de chave no Super Mundial.'],
    preview() {
      const pr = V40.tempRecopaPair ? V40.tempRecopaPair() : null;
      const a = pr ? pr[0] : infChamp(), b = pr ? pr[1] : (V40.get('fim-nexus', null) || {}).champion; const by = liveBy();
      const html = `<div class="v40-row"><span style="flex:1">♾️ Copa do Infinito</span><b>${a && by[a] ? esc(by[a].name) : '<i class="v40-muted">sem campeão ainda</i>'}</b></div><div class="v40-row"><span style="flex:1">🌐 Copa Nexus</span><b>${b && by[b] ? esc(by[b].name) : '<i class="v40-muted">sem campeão ainda</i>'}</b></div>`;
      return { ok: !!(a && b && a !== b), lock: '🔒 Precisa dos 2 campeões', a, b, by, html };
    },
    start(pv) { V40.set(this.key, { n: nextN('recopa'), created: new Date().toISOString(), fmt: 'one', seeds: [pv.a, pv.b], teams: snap([pv.a, pv.b], pv.by), res: {}, log: [], score: {} }); },
    onChampion(ed, S) { champHist('recopa', ed, S); V40.toast(`🔁 ${teamOf(ed, S.champion).name} é campeão da Recopa!`); try { V40.confetti && V40.confetti(true); } catch (e) {} },
    onUnchampion(ed) { unChamp('recopa', ed); }
  };

  // 🌀 Super Mundial de 32 campeões
  const epSeason = (pid, teams) => { const p = String(pid).split(':'), key = p[1], e = +p[2]; return teams.find(t => t.kind === 'serie' && (t.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to))) || null; };
  function mundialSlots() {
    if (V40.tempMundialSlots) return V40.tempMundialSlots();
    const F = finalTable(); const by = F.by, teams = F.teams;
    const rows = [];
    const add = (label, champ, vice, wait, note) => rows.push({ label, champ: champ && by[champ] ? by[champ] : null, vice: vice && by[vice] ? by[vice] : null, wait, note });
    const rc = V40.get('fim-recopa', null), lib = V40.get('liga4-liberta', null), nx = V40.get('fim-nexus', null), pi = V40.get('fim-piores', null);
    let libVice = null; try { libVice = V40.libVice ? V40.libVice() : null; } catch (e) {}
    add('🔁 Recopa (cabeça nº 1)', rc && rc.champion, rc && rc.vice, !(rc && rc.champion));
    add('♾️ Copa do Infinito', lib && lib.champion, libVice, !(lib && lib.champion));
    add('🌐 Copa Nexus', nx && nx.champion, nx && nx.vice, !(nx && nx.champion));
    add('🏅 Liga do Infinito', F.done && F.table[0] && F.table[0].pid, F.done && F.table[1] && F.table[1].pid, !F.done);
    add('💀 Liga dos Piores (o melhor dos piores)', pi && pi.champion, pi && pi.vice, !(pi && pi.champion));
    const ec = V40.get('eps-copa', null);
    const epT = ec && ec.champion ? epSeason(ec.champion, teams) : null;
    rows.push({ label: '🏆 Copa dos Campeões (temporada do melhor episódio)', champ: epT, vice: null, wait: !(ec && ec.champion) });
    // edições anteriores do Super Mundial e todas as edições das copas extras
    (V40.get('mundial-campeoes', []) || []).forEach(c => add(`🌀 Super Mundial · edição ${c.n}`, c.pid, null, false));
    (V40.get('extra-cup-champs', []) || []).forEach(c => {
      let t = by[c.pid] || null, note = null;
      if (!t && /^E:/.test(c.pid || '')) { t = epSeason(c.pid, teams); note = `campeão: ${c.name} → a temporada dele`; }
      else if (!t && c.pid) { let cs = []; try { cs = V40.cupRepTeams ? V40.cupRepTeams(c.pid) : []; } catch (e) {} t = cs.find(x => !rows.some(r => r.champ && r.champ.pid === x.pid)) || cs[0] || null; note = `campeão: ${c.name} → o filme/série dele`; }
      rows.push({ label: `${c.comp}${c.n > 1 ? ` · edição ${c.n}` : ''}`, champ: t, vice: null, wait: false, note });
    });
    // monta as 32: campeão; se repetir → vice da mesma competição; se não der → melhor da Liga que falta
    const chosen = [], has = p => chosen.some(c => c.t.pid === p);
    rows.forEach(r => {
      if (chosen.length >= 32) return;
      if (r.champ && !has(r.champ.pid)) { chosen.push({ t: r.champ, why: r.label, how: 'campeão' }); r.got = 'champ'; }
      else if (r.vice && !has(r.vice.pid)) { chosen.push({ t: r.vice, why: r.label + ' (vice — o campeão já tinha vaga)', how: 'vice' }); r.got = 'vice'; }
      else if (r.champ) r.got = 'dup';
    });
    for (const row of F.table) { if (chosen.length >= 32) break; if (!has(row.pid) && by[row.pid]) chosen.push({ t: by[row.pid], why: '🔁 Substituto (melhor da Liga que ainda não está)', how: 'sub' }); }
    return { rows, chosen, F };
  }
  V40.mundial32Slots = mundialSlots;
  const MUNDIAL = {
    key: 'mundial', pre: 'mun32', short: 'o Super Mundial', title: '🌀 Super Mundial do Multiverso',
    rules: ['32 vagas, só de campeões: Recopa, Copa do Infinito, Copa Nexus, Liga do Infinito, Liga dos Piores, Copa dos Campeões, cada edição das copas extras (e das Copas Surpresa) e edições anteriores do Mundial.', 'Campeão que já tem vaga (ganhou mais de uma) → a vaga vai pro vice daquela competição. Sem vice → o melhor da Liga que ainda não está.', 'Campeão que é personagem, seleção ou dupla → entra o filme/série dele.', 'Cabeça de chave nº 1: o campeão da 🔁 Recopa. Os outros potes seguem a tabela da Liga.', '8 grupos de 4 → os 2 primeiros vão pras oitavas → quartas → semis → 3º lugar → final. Mata-mata: prorrogação e pênaltis.'],
    preview() {
      const M = mundialSlots(); const pend = M.rows.filter(r => r.wait).length;
      const f = V40.finals && V40.finals(); const lock = f && V40.today() < f.mundial ? `🔒 Abre em ${V40.fmtBR(f.mundial, true)}` : null;
      const html = `<p class="v40-muted">${M.chosen.length} de ${V40.tempMundialN || 32} vagas${pend ? ` · ⏳ ${pend} competição(ões) ainda sem campeão` : ''}.</p>
        ${M.chosen.map((c, k) => `<div class="v40-row"><span style="width:2.4em">${k + 1}</span><span style="flex:1">${c.t.icon || ''} <b>${esc(c.t.name)}</b><br><small class="v40-muted">${esc(c.why)}</small></span></div>`).join('')}`;
      return { ok: M.chosen.length >= 8 && !lock, lock: lock || '🔒 Poucos times', M, html, confirm: pend ? `${pend} competição(ões) ainda sem campeão — essas vagas vão pra vices/substitutos. Começar assim mesmo?` : null };
    },
    start(pv) {
      const ch = pv.M.chosen.slice(0, V40.tempMundialN || 32); const by = pv.M.F.by;
      const rc = V40.get('fim-recopa', null);
      const pos = p => { const i = pv.M.F.table.findIndex(r => r.pid === p); return i < 0 ? 999 : i; };
      let seeds = pv.M.ordered ? ch.map(c => c.t.pid) : ch.map(c => c.t.pid).sort((a, b) => pos(a) - pos(b));
      if (!pv.M.ordered && rc && rc.champion && seeds.includes(rc.champion)) seeds = [rc.champion].concat(seeds.filter(p => p !== rc.champion));   // lista principal: a Recopa não dá mais cabeça de chave
      const n = seeds.length, G = Math.max(2, Math.floor(n / 4)), ko = n >= 64 ? 32 : n >= 32 ? 16 : n >= 16 ? 8 : 4;
      const two = !!pv.M.ordered;   // lista principal (temporadas): turno e returno nos grupos, ida e volta no mata-mata
      V40.set(this.key, { n: (V40.get('mundial-campeoes', []) || []).length + 1, created: new Date().toISOString(), fmt: 'g32', engine: 'gk', G, ko, legs: two ? 2 : 1, koLegs: two ? 2 : 1, seeds: seeds.slice(0, G * 4), teams: snap(seeds, by), why: Object.fromEntries(ch.map(c => [c.t.pid, c.why])), res: {}, log: [], score: {} });
    },
    onChampion(ed, S) { const h = V40.get('mundial-campeoes', []) || []; h.push({ n: ed.n, pid: S.champion, name: teamOf(ed, S.champion).name, at: new Date().toISOString() }); V40.set('mundial-campeoes', h); V40.toast(`🌀 ${teamOf(ed, S.champion).name} é o campeão do Super Mundial!`); try { V40.confetti && V40.confetti(true); } catch (e) {} },
    onUnchampion(ed) { V40.set('mundial-campeoes', (V40.get('mundial-campeoes', []) || []).filter(h => h.n !== ed.n)); }
  };

  // abas novas (no grupo 🏆 Copas da Liga) e o Super Mundial da lista principal
  V40.ligaExtraTabs = [
    { key: 'recopa', label: '🔁 Recopa', html: () => compHtml(RECOPA), wire: el => wireComp(RECOPA, el) }
  ];
  const oldMunHtml = V40.mundialHtml, oldMunWire = V40.wireMundial;
  V40.mundialHtml = function () { const ed = V40.get('mundial', null); if (ed && ed.fmt && ed.fmt !== 'g32' && oldMunHtml) return oldMunHtml(); return compHtml(MUNDIAL); };
  V40.wireMundial = function (el) { const ed = V40.get('mundial', null); if (ed && ed.fmt && ed.fmt !== 'g32' && oldMunWire) return oldMunWire(el); wireComp(MUNDIAL, el); try { V40.wireArt && V40.wireArt(el); } catch (e) {} };

  // usado pelas Temporadas (v40-temporadas.js)
  // 🔧 21/12/2026: confrontos de ida e volta empatados no agregado — o "jogo de desempate" vira pênaltis
  // no fim da volta (mesmo placar, mesmos gols nos mesmos minutos). Se o desempate já tinha sido jogado,
  // o vencedor dele ganha nos pênaltis.
  function migVoltaPens() {
    if (V40.get('ko-volta-pens-1221', false)) return;
    let fixed = 0;
    try {
      const sims = V40.futSimsAll ? V40.futSimsAll() : {};
      for (let i = 0; i < localStorage.length; i++) {
        const lk = localStorage.key(i); if (!lk || lk.indexOf('v40-') !== 0) continue;
        const raw = localStorage.getItem(lk); if (!raw || raw[0] !== '{' || raw.indexOf('"koLegs":2') < 0) continue;
        const key = lk.slice(4), ed = V40.get(key, null); if (!ed || ed.koLegs !== 2 || !ed.res) continue;
        let S; try { S = solve(ed); } catch (e) { continue; }
        let ch = false;
        S.games.filter(g => /^k\d+_\d+v$/.test(g.key) && g.done).forEach(g2 => {
          const base = g2.key.slice(0, -1), g1 = S.games.find(x => x.key === base + 'i'); if (!g1 || !g1.done) return;
          const sc2 = (ed.score || {})[g2.key]; if (Array.isArray(sc2) && sc2.length > 2) return;
          const s1 = V40.futGoals(ed.score[g1.key], ed.res[g1.key]), s2 = V40.futGoals(sc2, ed.res[g2.key]);
          if (s1[0] + s2[1] !== s1[1] + s2[0]) return;
          const pk = base + 'p', rp = ed.res[pk], scp = (ed.score || {})[pk];
          const wSide = rp === 'a' ? 'b' : rp === 'b' ? 'a' : null;   // 'a' do desempate = time de casa da ida = 'b' da volta
          const id = Object.keys(sims).find(x => x.endsWith('|' + ed.n + '|' + g2.key) && sims[x].a === g2.a && sims[x].b === g2.b);
          let sm = id ? V40.futUnpackEx(Object.assign({}, sims[id].s)) : { ga: s2[0], gb: s2[1], ev: [], ra: 7, rb: 7 };
          addPens(sm, wSide, null, Array.isArray(scp) && scp.length > 2 ? [scp[3], scp[2]] : null);
          ed.res[g2.key] = sm.w; ed.score[g2.key] = [s2[0], s2[1], sm.pen[0], sm.pen[1]];
          if (id) V40.futStore(id, sm, g2.a, g2.b);
          delete ed.res[pk]; if (ed.score) delete ed.score[pk]; ed.log = (ed.log || []).filter(x => x !== pk);
          ch = true; fixed++;
        });
        if (ch) V40.set(key, ed);
      }
    } catch (e) { console.error(e); }
    V40.set('ko-volta-pens-1221', true);
    if (fixed) setTimeout(() => { V40.toast && V40.toast(`🥅 ${fixed} confronto(s) empatados no agregado agora decididos nos pênaltis da volta`); V40.renderLiga && V40.renderLiga(); }, 2500);
  }
  setTimeout(migVoltaPens, 1500);
  // 🎰 Multiverso Bet (25/12/2026, pedido): as competições do fim da lista também entram nas apostas
  V40.fimUpcoming = function (max) {
    const out = [];
    [NEXUS, PIORES, RECOPA, MUNDIAL].forEach(def => {
      try {
        const ed = V40.get(def.key, null); if (!ed || ed.champion || !ed.res) return;
        const S = solve(ed); if (S.champion) return;
        S.games.filter(g => !g.done && g.a && g.b).slice(0, max || 12).forEach(g => { const A = teamOf(ed, g.a), B = teamOf(ed, g.b); if (A && B) out.push({ comp: def.pre, title: def.title, a: A, b: B, ko: g.draw ? false : (g.pensOnly ? 'pens' : true), label: g.label || '' }); });
      } catch (e) {}
    });
    return out;
  };
  V40._fim = { replayGame, solve, compHtml, wireComp, teamOf, snap, liveBy, nm, esc, simGame, champHist, unChamp, nextN, tableHtml, GN, MUNDIAL, RECOPA };
  // ⚽ artilharia e Retrospectiva leem os jogos daqui
  V40.artSources = V40.artSources || [];
  V40.artSources.push(function () {
    const out = [];
    [[NEXUS, 'nexus', 3], [PIORES, 'piores', 4], [RECOPA, 'recopa', 4.5], [MUNDIAL, 'mun32', 5]].forEach(([def, key, order]) => {
      const ed = V40.get(def.key, null);
      if (!ed || (def === MUNDIAL && ed.fmt !== 'g32')) return;
      let games = [];
      try { const S = solve(ed); games = S.games.filter(m => m.done && m.a && m.b).map(m => ({ id: def.pre + '|' + ed.n + '|' + m.key, A: teamOf(ed, m.a), B: teamOf(ed, m.b), sc: (ed.score || {})[m.key], r: ed.res[m.key] })); } catch (e) {}
      out.push({ key, order, title: def.title + ` · edição ${ed.n}`, started: true, games });
    });
    return out;
  });
  // troféus da Retrospectiva
  V40.fimTrophies = function () {
    const t = [];
    const add = (def, cup) => { const ed = V40.get(def.key, null); if (ed && ed.champion && (def !== MUNDIAL || ed.fmt === 'g32')) t.push({ cup, comp: def.title.replace(/^\S+\s*/, ''), who: teamOf(ed, ed.champion).name, icon: teamOf(ed, ed.champion).icon, sub: ed.vice ? 'vice: ' + teamOf(ed, ed.vice).name : '' }); };
    add(RECOPA, '🔁'); add(NEXUS, '🌐'); add(PIORES, '💀');
    const w = V40.get('fim-piores-4', null); const pe = V40.get('fim-piores', null);
    if (w && pe) t.push({ cup: '🪦', comp: 'Os 4 piores da lista', who: w.map(p => teamOf(pe, p).name).join(' · ') });
    return t;
  };
})();
