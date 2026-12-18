/* =====================================================================
 * UCM Watchlist — v40.8.8 — 🌀 Super Mundial do Multiverso da Loucura
 *  Reúne os campeões de todas as competições:
 *   🏅 campeão da Liga do Multiverso · ♾️ campeão da Copa do Infinito ·
 *   🏆 campeão da Copa dos Campeões (o melhor episódio)
 *  + 1 convidado (o melhor colocado da Liga que ainda não está no Mundial) → 4 times.
 *  Semifinais e final em jogo único (empate: prorrogação e pênaltis), simulado no futebol.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const KEY = 'mundial';

  // quem já garantiu vaga (e quem ainda falta)
  function slots() {
    const teams = V40.ligaTeams ? V40.ligaTeams() : [];
    const by = {}; teams.forEach(t => { by[t.pid] = t; });
    const out = [];
    // 🏅 Liga do Multiverso: só quando todos os jogos acabaram
    let table = [], ligaDone = false;
    try {
      const prog = V40.ligaProgress(teams);
      table = V40.ligaStandings(teams);
      ligaDone = prog.total > 0 && prog.played >= prog.total;
    } catch (e) {}
    out.push({ id: 'liga', label: '🏅 Campeão da Liga do Multiverso', team: ligaDone && table[0] ? table[0] : null });
    // ♾️ Copa do Infinito
    const lib = V40.get('liga4-liberta', null);
    out.push({ id: 'copa', label: '♾️ Campeão da Copa do Infinito', team: lib && lib.champion && by[lib.champion] ? by[lib.champion] : null });
    // 🏆 Copa dos Campeões (episódios)
    const ec = V40.get('eps-copa', null);
    // o episódio campeão não joga sozinho: quem entra é a TEMPORADA dele (time da Liga do Multiverso)
    let epT = null, epName = null;
    if (ec && ec.champion) {
      const info = (ec.info || []).find(c => c.pid === ec.champion);
      epName = info ? info.name : ec.champion;
      const p = String(ec.champion).split(':'), key = p[1], e = +p[2];
      epT = teams.find(t => t.kind === 'serie' && (t.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to))) || null;
    }
    out.push({ id: 'eps', label: '🏆 Temporada do melhor episódio (Copa dos Campeões)', team: epT, note: epName ? `melhor episódio: ${epName}${epT ? '' : ' — a temporada dele ainda não está completa na Liga'}` : null });
    // 🎟️ convidado: melhor da Liga que ainda não está
    // 🎟️ convidados: completam as 4 vagas com os melhores da Liga que ainda não estão
    // (se um time ganhou duas competições, ele ocupa uma vaga só e entra mais um convidado)
    if (ligaDone && out.every(x => x.team)) {
      const seen = new Set();
      out.forEach(x => { if (seen.has(x.team.pid)) { x.dup = true; } seen.add(x.team.pid); });
      const uniq = out.filter(x => !x.dup);
      // 🏟️ lista Doomsday (18/12/2026): o convidado é o Vingadores: Doomsday — ele sedia o Mundial
      if (typeof FINALS_END !== 'undefined' && uniq.length < 4) {
        const host = teams.find(t => (t.units || []).some(u => u.it && u.it.key === 'k165'));
        if (host && !seen.has(host.pid)) { seen.add(host.pid); const slot = { id: 'guest0', label: '🏟️ Convidado — anfitrião (Vingadores: Doomsday sedia o Mundial)', team: table.find(t => t.pid === host.pid) || host }; out.push(slot); uniq.push(slot); }
      }
      let gi = 1;
      while (uniq.length < 4) {
        const g = table.find(t => !seen.has(t.pid));
        if (!g) break;
        seen.add(g.pid);
        const slot = { id: 'guest' + gi, label: `🎟️ Convidado${gi > 1 ? ' ' + gi : ''} (melhor da Liga que ainda não está)`, team: g };
        out.push(slot); uniq.push(slot); gi++;
      }
    } else out.push({ id: 'guest1', label: '🎟️ Convidado (melhor da Liga que ainda não está)', team: null });
    return out;
  }
  V40.mundialSlots = slots;

  // força e elenco de cada participante (episódio ou time da Liga)
  const epParse = pid => { const p = String(pid).split(':'); const it = items.find(i => i.key === p[1]); return it ? { it, e: +p[2] } : null; };
  function strength(t) {
    if (t.ep) { const x = epParse(t.pid); const r = x && Array.isArray(x.it.epRatings) ? x.it.epRatings[x.e] : null; return typeof r === 'number' ? r : null; }
    return V40.teamStrength(t);
  }
  function castDesc(t) {
    if (t.ep) { const x = epParse(t.pid); if (!x) return null; const code = V40.epCodeFor ? V40.epCodeFor(x.it, x.e) : null; const m = code && /T(\d+)E(\d+)/.exec(code); return m ? { type: 'ep', it: x.it, s: +m[1], n: +m[2] } : null; }
    return V40.teamCastDesc(t);
  }

  function solve(ed) {
    const g = [
      { key: 'sf1', label: 'Semifinal 1', a: ed.seeds[0], b: ed.seeds[3] },
      { key: 'sf2', label: 'Semifinal 2', a: ed.seeds[1], b: ed.seeds[2] }
    ];
    const w = k => ed.res[k] ? (ed.res[k] === 'a' ? g.find(x => x.key === k).a : g.find(x => x.key === k).b) : undefined;
    g.push({ key: 'final', label: '🏆 Grande Final', a: w('sf1'), b: w('sf2') });
    g.forEach(x => { x.done = !!ed.res[x.key]; x.w = x.done ? (ed.res[x.key] === 'a' ? x.a : x.b) : null; });
    const fin = g[2];
    return { games: g, champion: fin.done ? fin.w : null, cur: g.find(x => !x.done && x.a && x.b) || null };
  }

  V40.artSources = V40.artSources || [];
  V40.artSources.push(function () {
    const ed = V40.get(KEY, null);
    let g = [];
    if (ed && (ed.fmt === 'g14' || ed.fmt === 'g32')) return [];
    if (ed) { try { const S = solve(ed); const all = {}; (ed.teams || []).forEach(t => { all[t.pid] = t; }); g = S.games.filter(x => x.done && x.a && x.b).map(x => ({ id: 'mun|' + ed.n + '|' + x.key, A: all[x.a], B: all[x.b], sc: (ed.score || {})[x.key], r: ed.res[x.key] })); } catch (e) {} }
    return [{ key: 'mun', order: 5, title: `🌀 Super Mundial${ed ? ` · edição ${ed.n}` : ''}`, started: !!ed, games: g }];
  });
  V40.mundialHtml = function () {
    const sl = slots();
    const ed = V40.get(KEY, null);
    const ready = sl.filter(s => s.team && !s.dup).length >= 4;
    const rules = `<details class="v40-help"><summary>📜 Regulamento</summary><ol style="margin:6px 0 0 18px;padding:0;font-size:0.8rem;">
      <li>Jogam os campeões de todas as competições: Liga do Multiverso, Copa do Infinito e a <b>temporada</b> do melhor episódio (campeão da Copa dos Campeões). Episódio sozinho não joga: quem representa é a temporada dele.</li>
      <li>A 4ª vaga é de um convidado: o melhor colocado da Liga do Multiverso que ainda não está no Mundial (se um time ocupa duas vagas, entra mais um convidado).</li>
      <li>Semifinais (1º × 4º e 2º × 3º, na ordem das vagas) e Grande Final, em jogo único. Empate: prorrogação e pênaltis.</li>
      <li>Simulação de futebol: a nota é a força de cada time e os personagens são os jogadores.</li>
      <li>Marcado pro último dia da lista (e precisa que as 3 competições tenham campeão).</li></ol></details>`;
    const slotRows = sl.map(s => `<div class="v40-row"><span style="flex:1">${s.label}<br><small class="${s.team ? '' : 'v40-muted'}">${s.team ? `${s.team.icon || ''} <b>${V40.esc(s.team.name)}</b>${s.dup ? ' <i class="v40-muted">(já classificado em outra vaga)</i>' : ''}` : '⏳ ainda não definido'}</small>${s.note ? `<br><small class="v40-muted">${V40.esc(s.note)}</small>` : ''}</span></div>`).join('');
    let body = '';
    if (!ed) {
      body = `<div class="stat-card"><h4>🎫 Vagas</h4>${slotRows}
        ${(() => { const f = V40.finals && V40.finals(); const early = f && V40.today() < f.mundial; return ready && !early ? `<button class="v40-primary" id="v40MunStart" style="margin-top:10px;width:100%;">🌀 Começar o Super Mundial</button>` : `<p class="v40-muted" style="margin-top:8px;">${f ? `📅 Marcado pro último dia da lista: <b>${V40.fmtBR(f.mundial, true)}</b>.` : ''} ${ready ? '' : 'Precisa que as 3 competições tenham campeão.'}</p>`; })()}
        ${V40.finalsHtml ? V40.finalsHtml('mundial') : ''}</div>`;
    } else {
      const S = solve(ed);
      const all = {}; (ed.teams || []).forEach(t => { all[t.pid] = t; });
      const nm = pid => pid && all[pid] ? `${all[pid].icon || ''} ${V40.esc(all[pid].name)}` : '<i class="v40-muted">a definir</i>';
      const champ = S.champion ? `<div class="stat-card v40-champ-card" style="text-align:center;"><h4>🌀 Campeão do Multiverso da Loucura</h4><div style="font-size:1.3rem;font-weight:800;">${nm(S.champion)}</div><p class="v40-muted">Edição ${ed.n} · ${V40.fmtBR ? V40.fmtBR(ed.finishedAt || V40.today(), true) : ''}</p></div>` : '';
      const ls = ed.lastSim && ed.res[ed.lastSim.key] && all[ed.lastSim.a] && all[ed.lastSim.b] ? `<div class="v40-narr">📣 ${V40.esc(V40.futNarr(ed.lastSim.s, all[ed.lastSim.a], all[ed.lastSim.b]))}</div>${V40.futBoardHtml(ed.lastSim.s, all[ed.lastSim.a], all[ed.lastSim.b])}` : '';
      const cur = S.cur;
      const card = cur ? `<div class="stat-card"><h4>⚔️ ${cur.label}</h4><p style="text-align:center;font-weight:700;">${nm(cur.a)} <span class="v40-muted">×</span> ${nm(cur.b)}</p>
        <div class="v40-fut-btns"><button class="v40-primary" id="v40MunSim">▶️ Simular jogo</button><button id="v40MunSimQ">⚡ Direto pro resultado</button></div>
        <div style="display:flex;gap:8px;margin-top:10px;"><button id="v40MunUndo" ${ed.log.length ? '' : 'disabled'}>↺ Desfazer último</button></div>
        ${ls ? `<details class="v40-help" style="margin-top:10px;"><summary>⚽ Último jogo</summary>${ls}</details>` : ''}</div>` : (S.champion ? `<div class="stat-card">${ls}<div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="v40MunUndo">↺ Desfazer último</button><button id="v40MunReset">🔄 Nova edição</button></div></div>` : '');
      const bracket = `<div class="stat-card"><h4>🗺 Chave</h4><div class="v40-ko-bracket">${['Semifinais', 'Final'].map((rn, i) => `<div class="v40-ko-round"><div class="v40-ko-rname">${rn}</div>${S.games.filter(g => (i === 0) === g.key.startsWith('sf')).map(g => `<div class="v40-ko-m">${(ed.score || {})[g.key] ? `<small class="v40-fut-sc">${V40.futTxt(ed.score[g.key])} ${all[g.a] && all[g.b] ? V40.futReplayBtn('mun|' + ed.n + '|' + g.key, all[g.a], all[g.b], ed.score[g.key], ed.res[g.key]) : ''}</small>` : ''}<span class="${g.done && g.w === g.a ? 'win' : (g.done ? 'lose' : '')}">${nm(g.a)}</span><span class="${g.done && g.w === g.b ? 'win' : (g.done ? 'lose' : '')}">${nm(g.b)}</span></div>`).join('')}</div>`).join('')}</div></div>`;
      body = champ + card + bracket;
    }
    const hist = V40.get('mundial-campeoes', []);
    const histHtml = hist.length ? `<div class="stat-card"><h4>🏛 Campeões do Mundial</h4>${hist.slice().reverse().map(h => `<div class="v40-row"><span style="flex:1">${h.icon || ''} <b>${V40.esc(h.name)}</b><br><small class="v40-muted">edição ${h.n} · ${h.d ? h.d.split('-').reverse().join('/') : ''}</small></span></div>`).join('')}</div>` : '';
    return `<div class="stat-card"><h4>🌀 Super Mundial do Multiverso da Loucura</h4><p class="v40-muted" style="margin:0 0 6px;">Os campeões de todas as competições num mata-mata só.</p>${rules}</div>${body}${histHtml}`;
  };

  async function play(watch, btn) {
    if (V40.guard && !V40.guard()) return;
    const ed = V40.get(KEY, null);
    if (!ed) return;
    const S = solve(ed);
    const cur = S.cur;
    if (!cur) return;
    const all = {}; (ed.teams || []).forEach(t => { all[t.pid] = t; });
    const A = all[cur.a], B = all[cur.b];
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Escalando os times…'; }
    const [la, lb] = await V40.futPrepare(cur.a, castDesc(A), cur.b, castDesc(B));
    const sm = V40.futSim(strength(A), strength(B), true, la, lb);
    const ed2 = V40.get(KEY, null);
    ed2.res[cur.key] = sm.w; ed2.log.push(cur.key);
    ed2.score = ed2.score || {}; ed2.score[cur.key] = V40.futPack(sm);
    ed2.lastSim = { key: cur.key, a: cur.a, b: cur.b, s: sm };
    V40.futStore('mun|' + ed2.n + '|' + cur.key, sm, cur.a, cur.b);
    const S2 = solve(ed2);
    if (S2.champion && !ed2.champion) {
      ed2.champion = S2.champion; ed2.finishedAt = V40.today();
      const h = V40.get('mundial-campeoes', []);
      const c = all[S2.champion] || {};
      h.push({ n: ed2.n, pid: S2.champion, name: c.name, icon: c.icon, d: V40.today() });
      V40.set('mundial-campeoes', h);
      V40.confetti && V40.confetti(true); V40.sound && V40.sound('trophy');
    } else V40.sound && V40.sound('tick');
    V40.set(KEY, ed2);
    V40.renderLiga();
    if (watch) V40.futWatch(sm, A, B);
  }

  V40.wireMundial = function (el) {
    const st = el.querySelector('#v40MunStart');
    if (st) st.addEventListener('click', () => {
      if (V40.guard && !V40.guard()) return;
      const sl = slots();
      const ok = sl.filter(s => s.team && !s.dup);
      if (ok.length < 4) return;
      const teams = ok.slice(0, 4).map(s => ({ pid: s.team.pid, name: s.team.name, icon: s.team.icon, ep: false }));
      const n = (V40.get('mundial-campeoes', []) || []).length + 1;
      V40.set(KEY, { n, created: new Date().toISOString(), seeds: teams.map(t => t.pid), teams, res: {}, log: [], score: {}, champion: null });
      V40.renderLiga();
    });
    const s1 = el.querySelector('#v40MunSim'); if (s1) s1.addEventListener('click', () => play(true, s1));
    const s2 = el.querySelector('#v40MunSimQ'); if (s2) s2.addEventListener('click', () => play(false, s2));
    const u = el.querySelector('#v40MunUndo');
    if (u) u.addEventListener('click', () => {
      const ed = V40.get(KEY, null); if (!ed || !ed.log.length) return;
      const k = ed.log.pop(); delete ed.res[k]; if (ed.score) delete ed.score[k]; ed.lastSim = null;
      if (ed.champion) { const h = V40.get('mundial-campeoes', []).filter(x => x.n !== ed.n); V40.set('mundial-campeoes', h); ed.champion = null; delete ed.finishedAt; }
      V40.set(KEY, ed); V40.renderLiga();
    });
    const r = el.querySelector('#v40MunReset');
    if (r) r.addEventListener('click', () => { if (!confirm('Começar uma nova edição do Super Mundial? (o campeão desta continua na galeria)')) return; V40.set(KEY, null); V40.renderLiga(); });
  };

  // 18/12/2026 (lista Doomsday): Mundial refeito com o Vingadores: Doomsday de convidado (anfitrião)
  setTimeout(() => {
    try {
      if (typeof FINALS_END === 'undefined' || V40.get('mundial-redo-1218', false)) return;
      V40.set('mundial-redo-1218', true);
      const ed = V40.get(KEY, null);
      if (!ed) return;
      V40.set('backup-mundial-1218', { ed, hist: V40.get('mundial-campeoes', []) });
      V40.set('mundial-campeoes', (V40.get('mundial-campeoes', []) || []).filter(h => h.n !== ed.n));
      V40.set(KEY, null);
      V40.toast('🌀 Super Mundial vai ser jogado de novo, com o Vingadores: Doomsday de anfitrião');
    } catch (e) {}
  }, 2600);

  // =====================================================================
  // 🌀 18/12/2026 — lista Doomsday: Super Mundial com 14 times (pra ver o melhor filme/série da lista)
  //  · vagas: campeão de cada competição (Liga, Copa do Infinito, Copa dos Campeões → temporada do
  //    episódio, e cada copa extra) + o Vingadores: Doomsday (anfitrião). Campeão repetido, campeão
  //    que não é filme/série (seleção, vilão, dupla…) ou copa sem campeão → vaga de convidado
  //    (o melhor da Liga que ainda não está).
  //  · 2 grupos de 7 (todos contra todos no grupo, pode empatar) → os 4 melhores de cada grupo vão
  //    pras quartas → semifinais → 3º lugar → final (mata-mata: prorrogação e pênaltis).
  // =====================================================================
  if (typeof FINALS_END === 'undefined') return;
  const N14 = 14;
  const liveTeams = () => { const by = {}; try { V40.ligaTeams().forEach(t => { by[t.pid] = t; }); } catch (e) {} return by; };
  const epSeason = (pid, teams) => { const p = String(pid).split(':'), key = p[1], e = +p[2]; return teams.find(t => t.kind === 'serie' && (t.units || []).some(u => u.it && u.it.key === key && e >= (u.from || 0) && (u.to == null || e < u.to))) || null; };
  function slots14() {
    const teams = V40.ligaTeams ? V40.ligaTeams() : [];
    const by = {}; teams.forEach(t => { by[t.pid] = t; });
    let table = [], ligaDone = false;
    try { const prog = V40.ligaProgress(teams); table = V40.ligaStandings(teams); ligaDone = prog.total > 0 && prog.played >= prog.total; } catch (e) {}
    const out = [];
    out.push({ label: '🏅 Liga do Multiverso', team: ligaDone && table[0] ? by[table[0].pid] : null, wait: !ligaDone });
    const lib = V40.get('liga4-liberta', null);
    out.push({ label: '♾️ Copa do Infinito', team: lib && lib.champion ? by[lib.champion] || null : null, wait: !(lib && lib.champion) });
    const ec = V40.get('eps-copa', null);
    const epT = ec && ec.champion ? epSeason(ec.champion, teams) : null;
    out.push({ label: '🏆 Copa dos Campeões (temporada do melhor episódio)', team: epT, wait: !(ec && ec.champion), note: ec && ec.champion && !epT ? 'temporada ainda não está na Liga' : null });
    // copas extras: o último campeão de cada uma. Campeão personagem/seleção/dupla → entra o
    // filme/série dele (o melhor da Liga que ainda não tem vaga)
    const seen = new Set();
    out.forEach(x => { if (x.team) { if (seen.has(x.team.pid)) x.dup = true; else seen.add(x.team.pid); } });
    const last = {};
    (V40.get('extra-cup-champs', []) || []).forEach(c => { last[c.id] = c; });
    const cupDefs = (V40.extraCupList ? V40.extraCupList() : Object.keys(last).map(id => ({ id, title: last[id].comp })));
    cupDefs.forEach(d => {
      const c = last[d.id];
      // copa que não dá pra jogar nesta lista (só serve pra outra) não tem vaga (18/12/2026)
      if (!c && V40.cupPlayable && !V40.cupPlayable(d.id)) return;
      let cands = [], note = null;
      if (c && c.pid) {
        if (by[c.pid]) cands = [by[c.pid]];
        else if (/^E:/.test(c.pid)) { const st = epSeason(c.pid, teams); cands = st ? [st] : []; note = `campeão: ${c.name} → a temporada dele`; }
        else { try { cands = V40.cupRepTeams ? V40.cupRepTeams(c.pid) : []; } catch (e) { cands = []; } note = `campeão: ${c.name} → entra o filme/série dele`; }
        if (!cands.length) note = `campeão: ${c.name} (nenhum filme/série dele na Liga) → entra um substituto`;
      }
      const free = cands.find(t => !seen.has(t.pid));
      const team = free || cands[0] || null;
      const x = { label: d.title, team, wait: !c, note, cup: true, dup: !!(team && !free) };
      if (team && free) seen.add(team.pid);
      out.push(x);
    });
    const host = teams.find(t => (t.units || []).some(u => u.it && u.it.key === 'k165'));
    const hx = { label: '🏟️ Anfitrião — Vingadores: Doomsday', team: host || null, wait: !host, host: true };
    if (host && seen.has(host.pid)) hx.dup = true; else if (host) seen.add(host.pid);
    out.push(hx);
    return { out, table, ligaDone, by, seen };
  }
  // 18/12/2026: convidados são só 2 — o vice da Copa do Infinito e o anfitrião (Vingadores: Doomsday).
  // As outras 12 vagas são dos campeões. Se um campeão repetir ou não for filme/série (ou a copa não
  // tiver campeão na hora de começar), entra um substituto: o melhor da Liga que ainda não está.
  function pick14() {
    const S = slots14();
    const chosen = [];
    const has = pid => chosen.some(c => c.t.pid === pid);
    S.out.forEach(x => { if (!x.host && x.team && !x.dup && !has(x.team.pid)) chosen.push({ t: x.team, why: x.label }); });
    const viceP = V40.libVice ? V40.libVice() : null;
    const vice = viceP && S.by[viceP] ? S.by[viceP] : null;
    S.vice = vice;
    if (vice && !has(vice.pid)) chosen.push({ t: vice, why: '🎟️ Convidado — vice da Copa do Infinito' });
    const host = S.out.find(x => x.host);
    if (host && host.team && !has(host.team.pid)) chosen.push({ t: host.team, why: '🏟️ Convidado — anfitrião' });
    const subs = [];
    for (const row of S.table) { if (chosen.length + subs.length >= N14) break; if (!has(row.pid) && !subs.some(c => c.t.pid === row.pid) && S.by[row.pid]) subs.push({ t: S.by[row.pid], why: '🔁 Substituto (melhor da Liga que ainda não está)' }); }
    return { chosen: chosen.concat(subs), base: chosen, subs, S };
  }
  V40.mundialSlots14 = () => pick14();
  const RR7 = (() => {   // todos contra todos com 7 (1 folga por rodada)
    const n = 8, arr = [0, 1, 2, 3, 4, 5, 6, 7], rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const pr = [];
      for (let i = 0; i < n / 2; i++) { const a = arr[i], b = arr[n - 1 - i]; if (a !== 7 && b !== 7) pr.push([a, b]); }
      rounds.push(pr);
      arr.splice(1, 0, arr.pop());
    }
    return rounds;
  })();
  function gTable(ed, g) {
    const rows = {}; ed.groups[g].forEach(pid => { rows[pid] = { pid, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, P: 0 }; });
    RR7.forEach((pr, r) => pr.forEach(([x, y], i) => {
      const key = 'g' + g + '_' + r + '_' + i, res = ed.res[key]; if (!res) return;
      const a = ed.groups[g][x], b = ed.groups[g][y];
      const gg = V40.futGoals((ed.score || {})[key], res);
      const A = rows[a], B = rows[b];
      A.J++; B.J++; A.GP += gg[0]; A.GC += gg[1]; B.GP += gg[1]; B.GC += gg[0];
      if (res === 'd') { A.E++; B.E++; A.P++; B.P++; } else if (res === 'a') { A.V++; B.D++; A.P += 3; } else { B.V++; A.D++; B.P += 3; }
    }));
    return Object.values(rows).map(r => Object.assign(r, { SG: r.GP - r.GC })).sort((p, q) => (q.P - p.P) || (q.V - p.V) || (q.SG - p.SG) || (q.GP - p.GP) || ed.seeds.indexOf(p.pid) - ed.seeds.indexOf(q.pid));
  }
  function solve14(ed) {
    const games = [];
    for (let r = 0; r < RR7.length; r++) for (let g = 0; g < 2; g++) RR7[r].forEach(([x, y], i) => {
      const key = 'g' + g + '_' + r + '_' + i;
      games.push({ key, a: ed.groups[g][x], b: ed.groups[g][y], label: `Grupo ${'AB'[g]} · rodada ${r + 1}`, phase: 'grupos', draw: true, done: !!ed.res[key], w: ed.res[key] === 'a' ? ed.groups[g][x] : ed.res[key] === 'b' ? ed.groups[g][y] : null });
    });
    const tabs = [gTable(ed, 0), gTable(ed, 1)];
    const gDone = games.every(x => x.done);
    const pos = (g, k) => (gDone ? tabs[g][k].pid : undefined);
    const ko = (key, label, phase, a, b) => { const g = { key, a, b, label, phase, draw: false, done: false, w: undefined }; if (a && b && ed.res[key]) { g.done = true; g.w = ed.res[key] === 'a' ? a : b; } games.push(g); return g; };
    const L = g => (g.done ? (g.w === g.a ? g.b : g.a) : undefined), W = g => (g.done ? g.w : undefined);
    const q = [ko('q0', 'Quartas · 1º A × 4º B', 'quartas', pos(0, 0), pos(1, 3)), ko('q1', 'Quartas · 2º B × 3º A', 'quartas', pos(1, 1), pos(0, 2)), ko('q2', 'Quartas · 1º B × 4º A', 'quartas', pos(1, 0), pos(0, 3)), ko('q3', 'Quartas · 2º A × 3º B', 'quartas', pos(0, 1), pos(1, 2))];
    const sf = [ko('s0', 'Semifinal 1', 'semi', W(q[0]), W(q[1])), ko('s1', 'Semifinal 2', 'semi', W(q[2]), W(q[3]))];
    ko('third', '🥉 Disputa de 3º lugar', 'terceiro', L(sf[0]), L(sf[1]));
    const fin = ko('final', '🏆 Grande Final', 'final', W(sf[0]), W(sf[1]));
    return { games, tabs, gDone, champion: fin.done ? fin.w : null, cur: games.find(x => !x.done && x.a && x.b) || null };
  }
  const isG14 = ed => ed && ed.fmt === 'g14';
  async function play14(watch, btn, phase) {
    if (V40.guard && !V40.guard()) return;
    let n = 0;
    do {
      const ed = V40.get(KEY, null); if (!isG14(ed)) return;
      const S = solve14(ed); const cur = S.cur; if (!cur) break;
      if (phase && cur.phase !== phase) break;
      const live = liveTeams(), all = {}; (ed.teams || []).forEach(t => { all[t.pid] = live[t.pid] || t; });
      const A = all[cur.a], B = all[cur.b];
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Escalando os times…'; }
      const [la, lb] = await V40.futPrepare(cur.a, V40.teamCastDesc(A), cur.b, V40.teamCastDesc(B));
      const sm = V40.futSim(V40.teamStrength(A) || 7, V40.teamStrength(B) || 7, !cur.draw, la, lb);
      const ed2 = V40.get(KEY, null);
      ed2.res[cur.key] = sm.w; ed2.log.push(cur.key);
      ed2.score = ed2.score || {}; ed2.score[cur.key] = V40.futPack(sm);
      ed2.lastSim = { key: cur.key, a: cur.a, b: cur.b, s: sm };
      V40.futStore('mun|' + ed2.n + '|' + cur.key, sm, cur.a, cur.b);
      const S2 = solve14(ed2);
      if (S2.champion && !ed2.champion) {
        ed2.champion = S2.champion; ed2.finishedAt = V40.today();
        const h = V40.get('mundial-campeoes', []); const c = all[S2.champion] || {};
        h.push({ n: ed2.n, pid: S2.champion, name: c.name, icon: c.icon, d: V40.today() }); V40.set('mundial-campeoes', h);
        V40.confetti && V40.confetti(true); V40.sound && V40.sound('trophy');
      }
      V40.set(KEY, ed2);
      n++;
      if (!phase) { V40.renderLiga(); if (watch) V40.futWatch(sm, A, B); return; }
    } while (n < 60);
    V40.renderLiga();
    if (n) V40.toast(`⚽ ${n} jogo(s) simulado(s)`);
  }
  const html0 = V40.mundialHtml, wire0 = V40.wireMundial;
  V40.mundialHtml = function () {
    const ed = V40.get(KEY, null);
    if (ed && !isG14(ed)) return html0();
    const rules = `<details class="v40-help"><summary>📜 Regulamento (lista Doomsday)</summary><ol style="margin:6px 0 0 18px;padding:0;font-size:0.8rem;">
      <li>14 times: o campeão de cada competição (Liga, Copa do Infinito, Copa dos Campeões — pela temporada do melhor episódio — e cada copa extra) + 2 convidados.</li>
      <li>Convidados: o <b>vice da Copa do Infinito</b> e o <b>Vingadores: Doomsday</b> (anfitrião).</li>
      <li>Campeão repetido, campeão que não é filme/série (seleção, vilão, dupla) ou copa sem campeão: entra um substituto, o melhor da Liga que ainda não está.</li>
      <li>2 grupos de 7, todos contra todos dentro do grupo (vitória 3, empate 1). Os 4 melhores de cada grupo vão pras quartas.</li>
      <li>Quartas: 1º A × 4º B, 2º B × 3º A, 1º B × 4º A, 2º A × 3º B. Depois semifinais, 3º lugar e final — sem empate (prorrogação e pênaltis).</li></ol></details>`;
    const live = liveTeams();
    if (!ed) {
      const P = pick14();
      // cada vaga repetida (ou sem filme/série) mostra na própria linha quem entra no lugar
      const subQ = P.subs.slice();
      const rows = P.S.out.filter(x => !x.host).map(x => {
        const needSub = !x.wait && (x.dup || !x.team);
        const sub = needSub ? subQ.shift() : null;
        const main = x.team && !x.dup ? `${x.team.icon || ''} <b>${V40.esc(x.team.name)}</b>`
          : sub ? `<s class="v40-muted">${x.team ? V40.esc(x.team.name) : 'sem filme/série'}</s> → 🔁 ${sub.t.icon || ''} <b>${V40.esc(sub.t.name)}</b> <i class="v40-muted">(substituto)</i>`
          : (x.wait ? '⏳ ainda sem campeão' : x.team ? `${x.team.icon || ''} <b>${V40.esc(x.team.name)}</b> <i class="v40-muted">(já tem vaga)</i>` : '—');
        return `<div class="v40-row"><span style="flex:1">${x.label}<br><small class="${x.team || sub ? '' : 'v40-muted'}">${main}</small>${x.note ? `<br><small class="v40-muted">${V40.esc(x.note)}</small>` : ''}</span></div>`;
      }).join('');
      const hostX = P.S.out.find(x => x.host);
      const hostRow = hostX ? `<div class="v40-row"><span style="flex:1">${hostX.label}<br><small>${hostX.team ? `${hostX.team.icon || ''} <b>${V40.esc(hostX.team.name)}</b>` : '⏳ falta marcar o filme'}</small></span></div>` : '';
      const extraSubs = subQ;   // substitutos que sobraram (vice repetido etc.)
      const pend = P.S.out.filter(x => x.wait).length;
      const viceRow = `<div class="v40-row"><span style="flex:1">🎟️ Convidado — vice da Copa do Infinito<br><small class="${P.S.vice ? '' : 'v40-muted'}">${P.S.vice ? `${P.S.vice.icon || ''} <b>${V40.esc(P.S.vice.name)}</b>` : '⏳ ainda sem final'}</small></span></div>`;
      const can = P.S.ligaDone && P.chosen.length >= N14;
      return `<div class="stat-card"><h4>🌀 Super Mundial — 14 times</h4><p class="v40-muted" style="margin:0 0 6px;">Pra saber qual é o melhor filme ou série da lista Doomsday.</p>${rules}</div>
        <div class="stat-card"><h4>🎫 Vagas (${P.base.length}/14 definidas)</h4>${rows}${viceRow}${hostRow}${extraSubs.length ? `<div class="v40-row"><span style="flex:1">🔁 Outros substitutos (${extraSubs.length})<br><small>${extraSubs.map(c => `${c.t.icon || ''} ${V40.esc(c.t.name)}`).join(' · ')}</small></span></div>` : ''}
        ${!P.S.ligaDone ? '<p class="v40-muted">⏳ A Liga do Multiverso precisa terminar (faltam jogos do Vingadores: Doomsday).</p>' : ''}
        ${pend ? `<p class="v40-muted">⏳ ${pend} competição(ões) ainda sem campeão. Simule todas antes de começar (se começar antes, essas vagas vão pra substitutos).</p>` : ''}
        <button class="v40-primary" id="v40Mun14Start" style="margin-top:10px;width:100%;" ${can ? '' : 'disabled'}>🌀 Começar o Super Mundial (14 times)</button></div>`;
    }
    const all = {}; (ed.teams || []).forEach(t => { all[t.pid] = live[t.pid] || t; });
    const nm = pid => pid && all[pid] ? `${all[pid].icon || ''} ${V40.esc(all[pid].name)}` : '<i class="v40-muted">a definir</i>';
    const S = solve14(ed);
    const tab = (g) => `<div class="v40-lib-group"><div class="v40-ko-rname">Grupo ${'AB'[g]}</div>${S.tabs[g].map((r, k) => `<div class="v40-lib-grow ${k < 4 ? 'q' : ''}"><span>${k + 1}</span><span class="n">${nm(r.pid)}</span><span title="saldo ${r.SG > 0 ? '+' : ''}${r.SG}">${r.J}</span><b>${r.P}</b></div>`).join('')}</div>`;
    const champ = S.champion ? `<div class="stat-card v40-ko-champ" style="text-align:center;"><div class="v40-champ-crown">👑</div><div class="v40-muted">MELHOR FILME/SÉRIE DA LISTA DOOMSDAY · SUPER MUNDIAL ${ed.n}</div><div class="v40-big">${nm(S.champion)}</div></div>` : '';
    const ls = ed.lastSim && ed.res[ed.lastSim.key] && all[ed.lastSim.a] && all[ed.lastSim.b] ? `<div class="v40-narr">📣 ${V40.esc(V40.futNarr(ed.lastSim.s, all[ed.lastSim.a], all[ed.lastSim.b]))}</div>${V40.futBoardHtml(ed.lastSim.s, all[ed.lastSim.a], all[ed.lastSim.b])}` : '';
    const cur = S.cur;
    const card = cur ? `<div class="stat-card"><h4>⚔️ ${cur.label}</h4><p style="text-align:center;font-weight:700;">${nm(cur.a)} <span class="v40-muted">×</span> ${nm(cur.b)}</p>
        <div class="v40-fut-btns"><button class="v40-primary" id="v40Mun14Sim">▶️ Simular jogo</button><button id="v40Mun14SimQ">⚡ Direto pro resultado</button><button id="v40Mun14Phase" data-ph="${cur.phase}">⏩ Simular ${cur.phase === 'grupos' ? 'a fase de grupos' : 'a fase'} inteira</button></div>
        ${ls ? `<details class="v40-help" style="margin-top:10px;"><summary>⚽ Último jogo</summary>${ls}</details>` : ''}</div>` : (ls ? `<div class="stat-card">${ls}</div>` : '');
    const koRow = g => `<div class="v40-ko-m">${(ed.score || {})[g.key] ? `<small class="v40-fut-sc">${V40.futTxt(ed.score[g.key])} ${all[g.a] && all[g.b] ? V40.futReplayBtn('mun|' + ed.n + '|' + g.key, all[g.a], all[g.b], ed.score[g.key], ed.res[g.key]) : ''}</small>` : ''}<span class="${g.done && g.w === g.a ? 'win' : (g.done ? 'lose' : '')}">${nm(g.a)}</span><span class="${g.done && g.w === g.b ? 'win' : (g.done ? 'lose' : '')}">${nm(g.b)}</span></div>`;
    const koG = S.games.filter(g => g.phase !== 'grupos');
    const bracket = `<div class="stat-card"><h4>🗺 Mata-mata</h4><div class="v40-ko-bracket">${[['quartas', 'Quartas'], ['semi', 'Semifinais'], ['terceiro', '🥉 3º lugar'], ['final', 'Final']].map(([ph, t]) => `<div class="v40-ko-round"><div class="v40-ko-rname">${t}</div>${koG.filter(g => g.phase === ph).map(koRow).join('')}</div>`).join('')}</div></div>`;
    const gGames = S.games.filter(g => g.phase === 'grupos' && g.done).slice(-8).reverse().map(g => `<div class="v40-row"><span style="flex:1">${nm(g.a)} <b>×</b> ${nm(g.b)}<br><small class="v40-muted">${(ed.score || {})[g.key] ? `<b>${V40.futTxt(ed.score[g.key])}</b> · ` : ''}${g.label}</small></span>${all[g.a] && all[g.b] ? V40.futReplayBtn('mun|' + ed.n + '|' + g.key, all[g.a], all[g.b], (ed.score || {})[g.key], ed.res[g.key]) : ''}</div>`).join('');
    return `${champ}${card}<div class="stat-card"><h4>🗂 Fase de grupos</h4><div class="v40-lib-groups">${tab(0)}${tab(1)}</div><p class="v40-muted" style="margin:6px 0 0;">Os 4 primeiros de cada grupo (em destaque) vão pras quartas. Colunas: jogos e pontos (empate em pontos: vitórias ▸ saldo ▸ gols).</p></div>
      ${gGames ? `<div class="stat-card"><h4>🗒 Últimos jogos dos grupos</h4>${gGames}</div>` : ''}${bracket}
      <div class="stat-card"><div style="display:flex;gap:8px;flex-wrap:wrap;"><button id="v40MunUndo" ${ed.log.length ? '' : 'disabled'}>↺ Desfazer último</button>${S.champion ? '<button id="v40MunReset">🔄 Nova edição</button>' : ''}</div>${rules}</div>`;
  };
  V40.wireMundial = function (el) {
    const ed = V40.get(KEY, null);
    if (ed && !isG14(ed)) return wire0(el);
    wire0(el);   // desfazer / nova edição continuam iguais
    const st = el.querySelector('#v40Mun14Start');
    if (st) st.addEventListener('click', () => {
      if (V40.guard && !V40.guard()) return;
      const P = pick14();
      if (P.chosen.length < N14) return;
      const pend = P.S.out.filter(x => x.wait).length;
      if (pend && !confirm(`${pend} competição(ões) ainda sem campeão — essas vagas vão pra substitutos (melhores da Liga). Começar assim mesmo?`)) return;
      // ordem = posição na Liga; grupos em zigue-zague (1º A, 2º B, 3º B, 4º A, 5º A…)
      const posOf = pid => { const k = P.S.table.findIndex(r => r.pid === pid); return k < 0 ? 999 : k; };
      const order = P.chosen.map(c => c.t).sort((a, b) => posOf(a.pid) - posOf(b.pid));
      const A = [], B = [];
      order.forEach((t, k) => { const z = k % 4; (z === 0 || z === 3 ? A : B).push(t.pid); });
      const teams = order.map(t => ({ pid: t.pid, name: t.name, icon: t.icon, ep: false }));
      const n = (V40.get('mundial-campeoes', []) || []).length + 1;
      V40.set(KEY, { fmt: 'g14', n, created: new Date().toISOString(), seeds: order.map(t => t.pid), groups: [A, B], teams, why: Object.fromEntries(P.chosen.map(c => [c.t.pid, c.why])), res: {}, log: [], score: {}, champion: null });
      V40.renderLiga();
    });
    const s1 = el.querySelector('#v40Mun14Sim'); if (s1) s1.addEventListener('click', () => play14(true, s1));
    const s2 = el.querySelector('#v40Mun14SimQ'); if (s2) s2.addEventListener('click', () => play14(false, s2));
    const s3 = el.querySelector('#v40Mun14Phase'); if (s3) s3.addEventListener('click', () => play14(false, s3, s3.dataset.ph));
  };
  // a Artilharia também conta os jogos do Mundial de 14
  V40.artSources.push(function () {
    const ed = V40.get(KEY, null);
    if (!isG14(ed)) return [];
    const live = liveTeams(), all = {}; (ed.teams || []).forEach(t => { all[t.pid] = live[t.pid] || t; });
    const g = solve14(ed).games.filter(x => x.done && x.a && x.b).map(x => ({ id: 'mun|' + ed.n + '|' + x.key, A: all[x.a], B: all[x.b], sc: (ed.score || {})[x.key], r: ed.res[x.key] }));
    return [{ key: 'mun14', order: 5, title: `🌀 Super Mundial (14) · edição ${ed.n}`, started: true, games: g }];
  });
})();
