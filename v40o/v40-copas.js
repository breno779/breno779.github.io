/* =====================================================================
 * UCM Watchlist — v40.8.29 — 🏟 Copas extras + conquistas (plano da v40.8.30, fase 6)
 *  1 Copa dos Vilões · 2 Liga dos Heróis · 4 Animada × Live-action · 6 Supercopa
 *  7 👑 Desafio do Rei · 8 Copa Retrô · 51 Copa das Franquias · 52 Anti-heróis
 *  53 Netflix × Disney+ · 55 Pilotos · 56 Finais de temporada · 57 Duplas (pênaltis)
 *  59 Spider-Verse · 60 Desafio Eterno · 107 Copa Surpresa do Mês
 *  77 sorteio animado · 78 repescagem · 109 gol fora (ida e volta) · 110 os melhores só se
 *  cruzam na semifinal · 42 conquistas novas
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const esc = s => V40.esc(String(s == null ? '' : s));
  const kindOf = it => { try { return simpleKind(it); } catch (e) { return 'filme'; } };
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const today = () => V40.today();
  const KEY = id => 'cup-' + id;

  // ---------- times ----------
  const ligaTeams = () => { try { return V40.ligaTeams().map(t => ({ pid: t.pid, name: t.name, icon: t.icon, r: V40.teamStrength(t) || 7, cast: V40.futCastSync(t).slice(0, 20), src: t })); } catch (e) { return []; } };
  const castOfItem = it => { try { return V40.futCastSync({ pid: 'x', items: [it], units: [{ it }] }) || []; } catch (e) { return []; } };
  const doneRated = () => items.filter(it => it.done && V40.effRating(it) > 0 && kindOf(it) !== 'jogo');
  function selection(pid, name, icon, its) {
    const pool = [];
    its.sort((a, b) => V40.effRating(b) - V40.effRating(a)).forEach(it => castOfItem(it).slice(0, 3).forEach(n => { if (pool.length < 20 && !pool.includes(n)) pool.push(n); }));
    return { pid, name, icon, r: avg(its.map(i => V40.effRating(i))) || 7, cast: pool };
  }
  function epTeams(filter) {
    const out = [];
    items.forEach(it => {
      if (kindOf(it) !== 'serie' || !Array.isArray(it.epRatings)) return;
      const n = (() => { try { return extractEpsCount(it.text) || 1; } catch (e) { return 1; } })();
      it.epRatings.forEach((r, e) => {
        if (typeof r !== 'number' || r <= 0 || !filter(it, e, n)) return;
        const code = V40.epCodeFor ? V40.epCodeFor(it, e) : `ep ${e + 1}`;
        const base = V40.shortName ? V40.shortName(it) : it.text;
        out.push({ pid: 'E:' + it.key + ':' + e, name: `${base} ${code}`, icon: '📺', r, cast: castOfItem(it).slice(0, 20) });
      });
    });
    return out.sort((a, b) => b.r - a.r);
  }
  const inEpsLeague = (() => { let s = null; return (k, e) => { if (!s) { s = new Set((V40.get('eps-log', []) || []).map(x => x.k + ':' + x.e)); setTimeout(() => { s = null; }, 2000); } return s.has(k + ':' + e); }; })();
  const VILLAINS = [
    ['Loki', '🐍', /Thor \(|Os Vingadores \(2012\)|Mundo Sombrio|Loki T/], ['Thanos', '🟣', /Guerra Infinita|Ultimato|Guardiões da Galáxia \(2014\)/], ['Ultron', '🤖', /Era de Ultron/],
    ['Caveira Vermelha', '💀', /Primeiro Vingador/], ['Hela', '🖤', /Ragnarok/], ['Killmonger', '🐆', /Pantera Negra \(2016\)/], ['Abutre', '🦅', /De Volta ao Lar/], ['Mysterio', '🫧', /Longe de Casa/],
    ['Duende Verde', '🎃', /Sem Volta Para Casa|Homem-Aranha \(2002\)/], ['Kang', '⏳', /Quantumania|Loki T2/], ['Magneto', '🧲', /X-Men/], ['Rei do Crime', '🎩', /Demolidor|Gavião Arqueiro|Echo/],
    ['Venom', '🕷️', /Venom/], ['Dormammu', '🔥', /Doutor Estranho \(2016/], ['Ego', '🌍', /Vol\. 2/], ['Zemo', '🎭', /Guerra Civil|Falcão e o Soldado/], ['Obadiah Stane', '⚙️', /Homem de Ferro \(2008\)|Homem de Ferro$/],
    ['Mandarim', '💍', /Homem de Ferro 3|Shang-Chi/], ['Apocalipse', '🗿', /Apocalipse/], ['Galactus', '🪐', /Primeiros Passos/],
  ];
  const FRANCHISES = [
    ['Vingadores', '🅰️', /Vingadores/], ['X-Men', '❌', /X-Men|Wolverine|Logan|Deadpool/], ['Homem-Aranha', '🕷️', /Homem-Aranha|Aranhaverso|Spider/], ['Guardiões', '🌌', /Guardiões|Groot/],
    ['Thor', '⚡', /Thor/], ['Capitão América', '🛡️', /Capitão América|Falcão e o Soldado/], ['Homem de Ferro', '⚙️', /Homem de Ferro|Coração de Ferro/], ['Pantera Negra', '🐆', /Pantera Negra|Wakanda/],
    ['Doutor Estranho', '🔮', /Doutor Estranho|What If/], ['Defensores', '👊', /Demolidor|Jessica Jones|Luke Cage|Punho de Ferro|Defensores|Justiceiro/], ['S.H.I.E.L.D.', '🦅', /Agents of S\.H\.I\.E\.L\.D|Agente Carter|One-Shot/],
    ['Sony', '🕸️', /Venom|Morbius|Kraven|Madame Teia/], ['Quarteto Fantástico', '4️⃣', /Quarteto Fantástico/], ['Homem-Formiga', '🐜', /Homem-Formiga/], ['Hulk', '💚', /Hulk/], ['Feitiçaria', '✨', /WandaVision|Agatha|Cavaleiro da Lua|Werewolf/],
  ];
  const groupTeams = (defs, prefix) => defs.map(([name, icon, re]) => { const its = doneRated().filter(it => re.test(it.text)); return its.length ? Object.assign(selection(prefix + name, name, icon, its), { cast: [name].concat(selection('', '', '', its).cast.filter(n => n !== name)).slice(0, 20) }) : null; }).filter(Boolean);

  // ---------- as competições ----------
  const CUPS = [
    { id: 'viloes', title: '🦹 Copa dos Vilões', fmt: 'ko', max: 16, build: () => groupTeams(VILLAINS, 'V:'), desc: 'Cada vilão é um time; os jogadores são os personagens dos títulos onde ele aparece; força = média das notas desses títulos.' },
    { id: 'herois', title: '🦸 Liga dos Heróis', fmt: 'league', build: () => { let G = []; try { G = HERO_GROUPS; } catch (e) {} return G.map(g => { const its = doneRated().filter(it => { try { return heroGroupsOf(it).some(x => x.id === g.id); } catch (e) { return false; } }); return its.length ? selection('H:' + g.id, g.label, g.emoji, its) : null; }).filter(Boolean); }, desc: 'Todos contra todos entre os heróis/grupos (cada um com os títulos dele).' },
    { id: 'animlive', title: '🎨 Animada × Live-action', fmt: '2legs', build: () => { const its = doneRated(); const a = its.filter(i => i.text.includes('🎨')), l = its.filter(i => !i.text.includes('🎨')); return a.length && l.length ? [selection('S:anim', 'Seleção Animada', '🎨', a), selection('S:live', 'Seleção Live-action', '🎬', l)] : []; }, desc: 'Seleção das animações contra a dos live-actions, ida e volta (gol fora desempata).' },
    { id: 'supercopa', title: '🏆 Supercopa', fmt: 'single', build: () => { const T = ligaTeams(); const st = (() => { try { return V40.ligaStandings(V40.ligaTeams()); } catch (e) { return []; } })(); const c = V40.get('liga4-campeoes', []).slice(-1)[0]; if (!c || !st.length) return []; const a = T.find(t => t.pid === st[0].pid), b = T.find(t => t.pid === c.pid); if (!a || !b || a.pid === b.pid) return []; return [a, b]; }, wait: 'Abre quando a Copa do Infinito tiver campeão (líder da Liga × campeão da Copa).', desc: 'Jogo único entre o líder da Liga do Infinito e o campeão da Copa do Infinito.' },
    { id: 'retro', title: '📼 Copa Retrô', fmt: 'ko', max: 16, build: () => epTeams((it, e) => !inEpsLeague(it.key, e)).slice(0, 16), desc: 'Os episódios de nota mais alta vistos ANTES da Liga dos Episódios (antes de 19/10/2026).' },
    { id: 'franquias', title: '🌍 Copa do Mundo das Franquias', fmt: 'ko', max: 16, build: () => groupTeams(FRANCHISES, 'F:'), desc: 'Seleções por franquia, com os personagens dos títulos dela.' },
    { id: 'anti', title: '😈 Liga dos Anti-heróis', fmt: 'ko', max: 16, build: () => ligaTeams().filter(t => /Deadpool|Venom|Justiceiro|Loki|Thunderbolts|Morbius|Kraven|Logan|Wolverine|Hit-Monkey|M\.O\.D\.O\.K|Cavaleiro da Lua|Agatha|Echo|Viúva Negra|Blade/i.test(t.name)).sort((a, b) => b.r - a.r).slice(0, 16), desc: 'Deadpool, Venom, Justiceiro, Loki, Thunderbolts…' },
    { id: 'netflix', title: '📺 Netflix × Disney+', fmt: '2legs', build: () => { const its = doneRated().filter(i => i.text.includes('📺')); const nf = its.filter(i => /Demolidor T[1-3]|Jessica Jones|Luke Cage|Punho de Ferro|Defensores|Justiceiro T/.test(i.text) && !/Renascido/.test(i.text)); const dp = its.filter(i => !nf.includes(i)); return nf.length && dp.length ? [selection('S:netflix', 'Seleção Netflix', '🟥', nf), selection('S:disney', 'Seleção Disney+', '🟦', dp)] : []; }, desc: 'As séries da Netflix contra as do Disney+, ida e volta.' },
    { id: 'pilotos', title: '🎬 Mata-mata dos Pilotos', fmt: 'ko', max: 16, build: () => epTeams((it, e) => e === 0).slice(0, 16), desc: 'O primeiro episódio de cada temporada que você deu nota.' },
    { id: 'finais', title: '🏁 Copa dos Finais de Temporada', fmt: 'ko', max: 16, build: () => epTeams((it, e, n) => e === n - 1).slice(0, 16), desc: 'O último episódio de cada temporada que você deu nota.' },
    { id: 'duplas', title: '👯 Liga das Duplas', fmt: 'ko', max: 8, pens: true, build: () => duplas(), desc: 'Duplas dos melhores jogadores do futebol; cada confronto é uma disputa de pênaltis.' },
    { id: 'spider', title: '🕸️ Copa Spider-Verse', fmt: 'ko', max: 16, build: () => ligaTeams().filter(t => /Aranha|Spider|Aranhaverso|Miles Morales/i.test(t.name)).sort((a, b) => b.r - a.r).slice(0, 16), desc: 'Todos os Homens-Aranha que você já terminou.' },
  ];
  function duplas() {
    const games = [];
    (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => { if (c.started) games.push(...c.games); }); } catch (e) {} });
    const st = V40.futPlayerStats(games).filter(p => p.j).sort((a, b) => (b.g * 3 + b.a * 2) - (a.g * 3 + a.a * 2)).slice(0, 16);
    const out = [];
    for (let i = 0; i + 1 < st.length; i += 2) out.push({ pid: 'D:' + st[i].n + '+' + st[i + 1].n, name: `${st[i].n} & ${st[i + 1].n}`, icon: '👯', r: 6 + Math.min(4, (st[i].g + st[i + 1].g) / 3), cast: [st[i].n, st[i + 1].n] });
    return out;
  }
  // 107 copa surpresa do mês
  function surpriseCup() {
    const ym = today().slice(0, 7);
    let h = 0; for (const ch of ym) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const themes = [['Só filmes', t => t.src && t.src.kind !== 'serie'], ['Só séries', t => t.src && t.src.kind === 'serie'], ['Nota 8 ou mais', t => t.r >= 8], ['Só animações', t => /🎨/.test(t.icon || '')], ['Nota até 7', t => t.r <= 7]];
    const [nm, f] = themes[h % themes.length];
    return { id: 'surpresa-' + ym, title: `🎁 Copa Surpresa de ${['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][+ym.slice(5) - 1]}: ${nm}`, fmt: 'ko', max: 8, build: () => ligaTeams().filter(f).sort((a, b) => b.r - a.r).slice(0, 8), desc: 'Todo mês um tema diferente, sorteado. 8 times, mata-mata.' };
  }
  const allCups = () => CUPS.concat([surpriseCup()]);
  V40.extraCupList = () => allCups().map(d => ({ id: d.id, title: d.title }));
  // dá pra jogar essa copa nesta lista? (já começou, ou tem times suficientes)
  V40.cupPlayable = function (id) {
    if (V40.get(KEY(id), null)) return true;
    const def = allCups().find(d => d.id === id);
    try { return !!(def && makeCup(def)); } catch (e) { return false; }
  };
  // 18/12/2026: campeão que é personagem/seleção/dupla → os filmes/séries que ele representa,
  // do melhor colocado na Liga pro pior (pro Super Mundial de 14 da lista Doomsday)
  const NF_RE = /Demolidor T[1-3]|Jessica Jones|Luke Cage|Punho de Ferro|Defensores|Justiceiro T/;
  V40.cupRepTeams = function (pid) {
    const teams = V40.ligaTeams();
    let table = []; try { table = V40.ligaStandings(teams); } catch (e) {}
    const rank = p => { const k = table.findIndex(r => r.pid === p); return k < 0 ? 999 : k; };
    const its = t => (t.units || []).map(u => u.it).filter(Boolean);
    let match = null;
    if (/^V:/.test(pid)) { const d = VILLAINS.find(v => 'V:' + v[0] === pid); if (d) match = it => d[2].test(it.text); }
    else if (/^F:/.test(pid)) { const d = FRANCHISES.find(v => 'F:' + v[0] === pid); if (d) match = it => d[2].test(it.text); }
    else if (/^H:/.test(pid)) { const id = pid.slice(2); match = it => { try { return heroGroupsOf(it).some(x => x.id === id); } catch (e) { return false; } }; }
    else if (pid === 'S:anim') match = it => it.text.includes('🎨');
    else if (pid === 'S:live') match = it => !it.text.includes('🎨');
    else if (pid === 'S:netflix') match = it => NF_RE.test(it.text) && !/Renascido/.test(it.text);
    else if (pid === 'S:disney') match = it => it.text.includes('📺') && !(NF_RE.test(it.text) && !/Renascido/.test(it.text));
    else if (/^D:/.test(pid)) {
      // dupla: os filmes/séries onde esses dois jogadores mais fizeram gols/assistências
      const names = pid.slice(2).split('+');
      const games = [];
      (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => { if (c.started) games.push(...c.games); }); } catch (e) {} });
      const score = {};
      V40.futPlayerStats(games).filter(p => names.includes(p.n) && p.t && p.t.pid).forEach(p => {
        let tp = p.t.pid;
        if (/^E:/.test(tp)) { const q = tp.split(':'), k = q[1], e = +q[2]; const st = teams.find(t => t.kind === 'serie' && (t.units || []).some(u => u.it && u.it.key === k && e >= (u.from || 0) && (u.to == null || e < u.to))); tp = st ? st.pid : null; }
        if (tp) score[tp] = (score[tp] || 0) + p.g * 3 + p.a * 2 + p.j;
      });
      return teams.filter(t => score[t.pid]).sort((a, b) => (score[b.pid] - score[a.pid]) || (rank(a.pid) - rank(b.pid)));
    }
    if (!match) return [];
    return teams.filter(t => its(t).some(it => match(it))).sort((a, b) => rank(a.pid) - rank(b.pid));
  };

  // ---------- chave: 110 os melhores só se cruzam na semifinal · 78 repescagem ----------
  function seedOrder(n) { let o = [1]; while (o.length < n) { const m = o.length * 2 + 1; o = [].concat(...o.map(x => [x, m - x])); } return o; }
  function makeCup(def) {
    let teams = def.build().filter(t => t && t.pid);
    const uniq = {}; teams = teams.filter(t => (uniq[t.pid] ? false : (uniq[t.pid] = 1)));
    if (def.fmt === 'ko') {
      teams.sort((a, b) => b.r - a.r);
      let size = 1; while (size * 2 <= Math.min(def.max || 16, teams.length)) size *= 2;
      if (size < 2) return null;
      const rep = teams.length > size ? [teams[size - 1], teams[size]] : null;   // repescagem: último que entra × primeiro que fica de fora
      return { fmt: 'ko', teams: teams.slice(0, size + (rep ? 1 : 0)), size, rep: rep ? rep.map(t => t.pid) : null, seeds: teams.slice(0, size).map(t => t.pid) };
    }
    if (def.fmt === 'league') return teams.length >= 3 ? { fmt: 'league', teams } : null;
    if (def.fmt === '2legs' || def.fmt === 'single') return teams.length === 2 ? { fmt: def.fmt, teams } : null;
    return null;
  }
  // monta a lista de jogos a partir do estado
  function solve(ed) {
    const by = {}; ed.teams.forEach(t => { by[t.pid] = t; });
    const games = [];
    const res = ed.res || {};
    const win = k => { const r = res[k]; return r ? r.w : null; };
    if (ed.fmt === 'league') {
      for (let i = 0; i < ed.teams.length; i++) for (let j = i + 1; j < ed.teams.length; j++) { const k = ed.teams[i].pid + '§' + ed.teams[j].pid; games.push({ key: k, a: ed.teams[i].pid, b: ed.teams[j].pid, round: 'Liga', done: !!res[k] }); }
      const tab = {}; ed.teams.forEach(t => { tab[t.pid] = { t, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0 }; });
      games.forEach(g => { const r = res[g.key]; if (!r) return; const A = tab[g.a], B = tab[g.b]; A.J++; B.J++; A.GP += r.ga; A.GC += r.gb; B.GP += r.gb; B.GC += r.ga; if (r.w === g.a) { A.V++; A.P += 3; B.D++; } else if (r.w === g.b) { B.V++; B.P += 3; A.D++; } else { A.E++; B.E++; A.P++; B.P++; } });
      const table = Object.values(tab).sort((x, y) => y.P - x.P || y.V - x.V || (y.GP - y.GC) - (x.GP - x.GC) || y.GP - x.GP);
      const champion = games.every(g => g.done) ? table[0].t.pid : null;
      return { games, table, champion, by };
    }
    if (ed.fmt === '2legs' || ed.fmt === 'single') {
      const [a, b] = ed.teams.map(t => t.pid);
      games.push({ key: 'J1', a, b, round: ed.fmt === 'single' ? 'Final' : 'Ida', done: !!res.J1 });
      if (ed.fmt === '2legs') games.push({ key: 'J2', a: b, b: a, round: 'Volta', done: !!res.J2 });
      let champion = null;
      if (ed.fmt === 'single' && res.J1) champion = res.J1.w;
      if (ed.fmt === '2legs' && res.J1 && res.J2) champion = res.J2.tieW || aggWinner(ed);
      return { games, champion, by };
    }
    // ko
    let round = ed.seeds.slice();
    if (ed.rep) {
      const k = 'R';
      games.push({ key: k, a: ed.rep[0], b: ed.rep[1], round: 'Repescagem', done: !!res[k] });
      const w = win(k);
      round[round.length - 1] = w || null;
    }
    const order = seedOrder(ed.size).map(s => round[s - 1]);
    let cur = order, size = ed.size, ri = 0;
    while (size >= 2) {
      const next = [];
      for (let i = 0; i < cur.length; i += 2) {
        const k = `K${size}_${i / 2}`;
        const g = { key: k, a: cur[i], b: cur[i + 1], round: size === 2 ? 'Final' : size === 4 ? 'Semifinal' : size === 8 ? 'Quartas' : size === 16 ? 'Oitavas' : `${size} avos`, done: !!res[k], size };
        games.push(g);
        next.push(win(k));
      }
      cur = next; size /= 2; ri++;
    }
    return { games, champion: cur[0] || null, by };
  }
  function aggWinner(ed) {
    const r1 = ed.res.J1, r2 = ed.res.J2, [a, b] = ed.teams.map(t => t.pid);
    const ga = r1.ga + r2.gb, gb = r1.gb + r2.ga;   // a mandante no J1, b mandante no J2
    if (ga !== gb) return ga > gb ? a : b;
    const fa = r2.gb, fb = r1.gb;                    // 109 gol fora: a fora no J2, b fora no J1
    if (fa !== fb) return fa > fb ? a : b;
    return null;
  }

  // ---------- simular ----------
  function penDuel(ra, rb) {
    const pA = Math.min(0.9, Math.max(0.55, 0.74 + (ra - rb) * 0.02)), pB = Math.min(0.9, Math.max(0.55, 0.74 + (rb - ra) * 0.02));
    let a = 0, b = 0; for (let i = 0; i < 5; i++) { if (Math.random() < pA) a++; if (Math.random() < pB) b++; }
    let g = 0; while (a === b && g++ < 30) { const x = Math.random() < pA, y = Math.random() < pB; if (x !== y) { if (x) a++; else b++; } }
    if (a === b) a++;
    return [a, b];
  }
  async function playGame(def, ed, g, quick) {
    const A = ed.teams.find(t => t.pid === g.a), B = ed.teams.find(t => t.pid === g.b);
    if (!A || !B) return null;
    let s;
    if (def.pens) {
      const p = penDuel(A.r, B.r);
      s = { ga: 0, gb: 0, ev: [], ra: A.r, rb: B.r, et: false, pen: p, w: p[0] > p[1] ? 'a' : 'b', la: A.cast.slice(0, 2), lb: B.cast.slice(0, 2) };
      s.penSeq = []; for (let i = 0; i < Math.max(5, p[0], p[1]); i++) { s.penSeq.push([i, 'a', A.cast[i % A.cast.length], i < p[0]]); s.penSeq.push([i, 'b', B.cast[i % B.cast.length], i < p[1]]); }
    } else {
      const fill = (l, pool, n) => { const out = l.slice(); pool.forEach(x => { if (out.length < n && !out.includes(x)) out.push(x); }); let k = 1; while (out.length < n) out.push(`Figurante ${k++}`); return out.slice(0, n); };
      let la = V40.futLineup('cup:' + def.id + ':' + A.pid, A.cast), lb = V40.futLineup('cup:' + def.id + ':' + B.pid, B.cast);
      const n = Math.min(11, Math.max(la.length, lb.length, 5));
      la = fill(la, A.cast, n); lb = fill(lb, B.cast, n);
      window.__futCtx = { idA: 'cup:' + def.id + ':' + A.pid, idB: 'cup:' + def.id + ':' + B.pid, benchA: A.cast.filter(x => !la.includes(x)).slice(0, 7), benchB: B.cast.filter(x => !lb.includes(x)).slice(0, 7) };
      const ko = ed.fmt === 'ko' || ed.fmt === 'single';
      s = V40.futSim(A.r, B.r, ko, la, lb);
    }
    const r = { ga: s.ga, gb: s.gb, w: s.w === 'a' ? A.pid : s.w === 'b' ? B.pid : null, pen: s.pen || null };
    ed.res = ed.res || {}; ed.res[g.key] = r;
    // 109: volta empatada no agregado e no gol fora → pênaltis
    if (ed.fmt === '2legs' && g.key === 'J2' && !aggWinner(ed)) { const p = penDuel(A.r, B.r); s.pen = p; r.pen = p; r.tieW = p[0] > p[1] ? A.pid : B.pid; }
    V40.futStore(`cup|${def.id}|${ed.n}|${g.key}`, s, A.pid, B.pid);
    ed.log = (ed.log || []).concat([g.key]);
    ed.last = { key: g.key };
    return { s, A, B };
  }
  function finishIfChampion(def, ed) {
    const S = solve(ed);
    if (S.champion && !ed.champion) {
      ed.champion = S.champion; ed.finishedAt = today();
      const t = S.by[S.champion] || {};
      const h = V40.get('extra-cup-champs', []); h.push({ comp: def.title, id: def.id, n: ed.n, name: t.name, pid: t.pid, d: today() }); V40.set('extra-cup-champs', h);
      V40.confetti && V40.confetti(true); V40.sound && V40.sound('trophy');
      if (def.id === 'rei') reiCrown(ed, S.champion);
    }
  }

  // ---------- 7 👑 Desafio do Rei e 60 Desafio Eterno ----------
  function kingNow() {
    const k = V40.get('rei', null);
    if (k) return k;
    const top = epTeams(() => true)[0];
    return top ? { pid: top.pid, name: top.name, icon: '👑', r: top.r, cast: top.cast, since: today(), defs: 0 } : null;
  }
  function reiCrown(ed, w) {
    const k = kingNow();
    const ch = ed.teams.find(t => t.pid === w);
    const H = V40.get('rei-hist', []);
    if (k && w === k.pid) { k.defs = (k.defs || 0) + 1; V40.set('rei', k); H.push({ d: today(), name: k.name, txt: 'defendeu a coroa' }); }
    else if (ch) { V40.set('rei', { pid: ch.pid, name: ch.name, icon: '👑', r: ch.r, cast: ch.cast, since: today(), defs: 0 }); H.push({ d: today(), name: ch.name, txt: 'virou o novo Rei' }); }
    V40.set('rei-hist', H);
  }
  CUPS.push({ id: 'rei', title: '👑 Desafio do Rei', fmt: '2legs', build: () => {
    const k = kingNow();
    const copa = V40.get('eps-copa', null);
    if (!k || !copa || !copa.champion) return [];
    const m = /^E:(.+):(\d+)$/.exec(copa.champion); if (!m) return [];
    const it = items.find(i => i.key === m[1]); if (!it) return [];
    const ch = epTeams((x, e) => x.key === m[1] && e === +m[2])[0];
    if (!ch || ch.pid === k.pid) return [];
    return [ch, Object.assign({}, k)];
  }, wait: 'O Rei é o episódio de maior nota que você já deu. Ele defende a coroa contra o campeão da Copa dos Campeões (que é no fim da lista).', desc: 'Ida e volta (gol fora desempata). Se o desafiante ganhar, vira o novo Rei e defende a coroa na próxima edição.' });
  CUPS.push({ id: 'eterno', title: '♾️ Desafio Eterno', fmt: 'single', build: () => {
    const c = V40.get('mundial-campeoes', []).slice(-1)[0];
    if (!c) return [];
    const st = V40.get('eterno', { champ: c.pid, done: [] });
    const T = ligaTeams();
    const champ = T.find(t => t.pid === st.champ) || T.find(t => t.pid === c.pid);
    const nxt = T.find(t => t.pid !== (champ && champ.pid) && !(st.done || []).includes(t.pid) && t.src && (t.src.items || []).some(it => it.completedAt && it.completedAt > c.d));
    return champ && nxt ? [champ, nxt] : [];
  }, wait: 'Começa depois do 1º Super Mundial: o campeão defende o título contra cada título novo que você terminar.', desc: 'Jogo único: campeão × título novo. Quem vencer fica com o título.' });

  // ---------- estado e tela ----------
  V40.cupsList = allCups;
  function getEd(def) { return V40.get(KEY(def.id), null); }
  function setEd(def, ed) { V40.set(KEY(def.id), ed); }
  function animateDraw(def, ed) {
    const S = solve(ed);
    const first = S.games.filter(g => g.a && g.b).slice(0, 16);
    V40.modal(`<h3>🎲 Sorteio — ${esc(def.title)}</h3><div id="v40Draw"></div><p class="v40-muted" style="font-size:.72rem;">Os mais fortes ficam em lados opostos: só se cruzam a partir da semifinal.</p>`);
    const box = document.getElementById('v40Draw');
    first.forEach((g, i) => setTimeout(() => { if (!document.body.contains(box)) return; box.insertAdjacentHTML('beforeend', `<div class="v40-row v40-draw-in"><span style="flex:1">${S.by[g.a].icon || ''} ${esc(S.by[g.a].name)}</span><b>×</b><span style="flex:1;text-align:right">${esc(S.by[g.b].name)} ${S.by[g.b].icon || ''}</span></div>`); }, 500 * (i + 1)));
  }
  function startCup(def) {
    if (!V40.guard()) return;
    const c = makeCup(def);
    if (!c) { V40.toast('Ainda não tem times suficientes pra essa competição.'); return; }
    const prev = getEd(def);
    const ed = Object.assign({ n: prev ? (prev.n || 0) + 1 : 1, created: new Date().toISOString(), res: {}, log: [] }, c);
    setEd(def, ed);
    V40.renderLiga();
    if (ed.fmt === 'ko') animateDraw(def, ed);
  }
  async function simNext(def, all, watch) {
    if (!V40.guard()) return;
    let ed = getEd(def); if (!ed) return;
    let n = 0, last = null;
    for (let guard = 0; guard < 600; guard++) {
      const S = solve(ed);
      const g = S.games.find(x => !x.done && x.a && x.b);
      if (!g) break;
      last = await playGame(def, ed, g);
      n++;
      finishIfChampion(def, ed);
      if (!all) break;
    }
    if (def.id === 'eterno' && ed.champion) { const st = V40.get('eterno', { done: [] }); st.champ = ed.champion; st.done = (st.done || []).concat(ed.teams.map(t => t.pid)); V40.set('eterno', st); }
    setEd(def, ed);
    V40.renderLiga();
    if (n > 1) V40.toast(`⚽ ${n} jogos simulados`);
    if (watch && last && !def.pens) V40.futWatch(last.s, last.A, last.B);
  }
  function undoCup(def) {
    const ed = getEd(def); if (!ed || !(ed.log || []).length) return;
    const k = ed.log.pop(); delete ed.res[k];
    V40.futForget && V40.futForget(`cup|${def.id}|${ed.n}|${k}`);
    if (ed.champion) { const h = V40.get('extra-cup-champs', []).filter(c => !(c.id === def.id && c.n === ed.n)); V40.set('extra-cup-champs', h); ed.champion = null; }
    setEd(def, ed); V40.renderLiga();
  }
  function cupCard(def) {
    const ed = getEd(def);
    const can = (() => { try { return !!makeCup(def); } catch (e) { return false; } })();
    const head = `<h4>${esc(def.title)}</h4><p class="v40-muted" style="margin:0 0 6px;font-size:.75rem;">${esc(def.desc)}</p>`;
    if (!ed) return `<div class="stat-card">${head}${can ? `<button class="v40-primary" data-cupstart="${def.id}" style="width:100%;">▶️ Começar</button>` : `<p class="v40-muted" style="margin:0;">${esc(def.wait || 'Ainda não tem times suficientes — vai abrindo conforme você assiste e dá nota.')}</p>`}</div>`;
    const S = solve(ed);
    const nm = pid => pid && S.by[pid] ? `${S.by[pid].icon || ''} ${esc(S.by[pid].name)}` : '<i class="v40-muted">a definir</i>';
    const res = ed.res || {};
    const row = g => { const r = res[g.key]; return `<div class="v40-row"><small style="width:5.5em;" class="v40-muted">${g.round}</small><span style="flex:1">${nm(g.a)} <b>${r ? `${r.ga}×${r.gb}${r.pen ? ` (${r.pen[0]}×${r.pen[1]} pên.)` : ''}` : '×'}</b> ${nm(g.b)}</span>${r && V40.futReplayBtn && S.by[g.a] && S.by[g.b] && !def.pens ? V40.futReplayBtn(`cup|${def.id}|${ed.n}|${g.key}`, S.by[g.a], S.by[g.b], [r.ga, r.gb], r.w === g.a ? 'a' : r.w === g.b ? 'b' : 'd') : ''}</div>`; };
    let body = '';
    if (ed.fmt === 'league') {
      body = `<div class="v40-l4row g9 v40-l4head"><span class="lpos">#</span><span class="lname">Time</span><span>J</span><span>V</span><span>E</span><span>D</span><span>Gols</span><span>SG</span><span class="lpts">P</span></div>${S.table.map((x, i) => `<div class="v40-l4row g9"><span class="lpos">${i + 1}º</span><span class="lname">${x.t.icon || ''} ${esc(x.t.name)}</span><span>${x.J}</span><span>${x.V}</span><span>${x.E}</span><span>${x.D}</span><span>${x.GP}:${x.GC}</span><span>${x.GP - x.GC}</span><span class="lpts">${x.P}</span></div>`).join('')}<p class="v40-muted" style="font-size:.72rem;">${S.games.filter(g => g.done).length}/${S.games.length} jogos</p>`;
    } else body = S.games.map(row).join('');
    if (ed.fmt === '2legs' && res.J1 && res.J2) { const [a, b] = ed.teams.map(t => t.pid); body += `<p class="v40-muted" style="font-size:.75rem;">Agregado: ${nm(a)} ${res.J1.ga + res.J2.gb} × ${res.J1.gb + res.J2.ga} ${nm(b)}</p>`; }
    const pending = S.games.some(g => !g.done && g.a && g.b);
    return `<div class="stat-card">${head}
      ${ed.champion ? `<div class="v40-ko-champ" style="padding:8px;border-radius:10px;margin-bottom:6px;"><div class="v40-champ-crown">👑</div><div class="v40-big">${nm(ed.champion)}</div><small class="v40-muted">campeão · edição ${ed.n}</small></div>` : ''}
      ${pending ? `<div class="v40-fut-btns"><button class="v40-primary" data-cupsim="${def.id}">▶️ Próximo jogo</button><button data-cupq="${def.id}">⚡ Direto</button><button data-cupall="${def.id}">⏩ Tudo</button></div>` : ''}
      <details class="v40-help" ${pending ? 'open' : ''}><summary>${ed.fmt === 'league' ? '📋 Tabela' : '🗂 Jogos'}</summary>${body}</details>
      <div style="display:flex;gap:8px;margin-top:6px;"><button data-cupundo="${def.id}" ${(ed.log || []).length ? '' : 'disabled'}>↺ Desfazer</button>${ed.champion || !pending ? `<button data-cupstart="${def.id}">🔄 Nova edição</button>` : ''}</div></div>`;
  }
  V40.copasHtml = function () {
    const k = kingNow();
    const H = V40.get('rei-hist', []);
    return `<div class="stat-card"><h4>🏟 Copas extras</h4><p class="v40-muted" style="margin:0;">Competições com os títulos que você já terminou e deu nota. Começam quando você quiser e não mexem nas outras.</p>
      ${k ? `<p style="margin:8px 0 0;">👑 Rei dos Episódios: <b>${esc(k.name)}</b> (nota ${k.r})${k.defs ? ` · ${k.defs} defesa(s)` : ''}</p>` : ''}${H.length ? `<details class="v40-help"><summary>📜 História da coroa</summary>${H.slice().reverse().map(h => `<div class="v40-row"><small>${V40.fmtBR(h.d)}</small><span style="flex:1;margin-left:6px;">${esc(h.name)} ${esc(h.txt)}</span></div>`).join('')}</details>` : ''}</div>
      ${allCups().map(cupCard).join('')}`;
  };
  V40.wireCopas = function (el) {
    const find = id => allCups().find(d => d.id === id);
    el.querySelectorAll('[data-cupstart]').forEach(b => b.addEventListener('click', () => { const d = find(b.dataset.cupstart); if (d && (!getEd(d) || confirm('Começar uma nova edição? A atual fica guardada só na galeria de campeões.'))) startCup(d); }));
    el.querySelectorAll('[data-cupsim]').forEach(b => b.addEventListener('click', () => { const d = find(b.dataset.cupsim); if (d) simNext(d, false, true); }));
    el.querySelectorAll('[data-cupq]').forEach(b => b.addEventListener('click', () => { const d = find(b.dataset.cupq); if (d) simNext(d, false, false); }));
    el.querySelectorAll('[data-cupall]').forEach(b => b.addEventListener('click', () => { const d = find(b.dataset.cupall); if (d) simNext(d, true, false); }));
    el.querySelectorAll('[data-cupundo]').forEach(b => b.addEventListener('click', () => { const d = find(b.dataset.cupundo); if (d) undoCup(d); }));
  };
  // artilharia: os jogos das copas extras também contam
  V40.artSources = V40.artSources || [];
  V40.artSources.push(function () {
    return allCups().map((def, i) => {
      const ed = getEd(def);
      if (!ed) return { key: 'cup-' + def.id, order: 20 + i, title: def.title, started: false, games: [] };
      const S = solve(ed); const res = ed.res || {};
      const games = def.pens ? [] : S.games.filter(g => res[g.key] && S.by[g.a] && S.by[g.b]).map(g => ({ id: `cup|${def.id}|${ed.n}|${g.key}`, A: S.by[g.a], B: S.by[g.b], sc: [res[g.key].ga, res[g.key].gb], r: res[g.key].w === g.a ? 'a' : res[g.key].w === g.b ? 'b' : 'd' }));
      return { key: 'cup-' + def.id, order: 20 + i, title: `${def.title} · edição ${ed.n}`, started: games.length > 0, games };
    }).filter(c => c.started);
  });

  // ---------- 42 🏆 conquistas novas ----------
  try {
    const ACH = typeof ACHIEVEMENTS !== 'undefined' ? ACHIEVEMENTS : null;
    if (ACH) {
      const act = () => (V40.activityByDay ? V40.activityByDay() : {});
      const films = d => items.filter(it => it.done && it.completedAt === d && kindOf(it) === 'filme' && !/One-Shot|What If/.test(it.text)).length;
      const anyDay = f => Object.keys(act()).some(f);
      const sims = () => Object.values(V40.futSimsAll ? V40.futSimsAll() : {});
      const allStats = () => { const g = []; (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => { if (c.started) g.push(...c.games); }); } catch (e) {} }); return V40.futPlayerStats(g); };
      const C = '🌟 Novas (v40.8)';
      const add = (id, icon, name, hint, test) => ACH.push({ cat: C, id: 'v408-' + id, icon, name, hint, test });
      add('tripla', '🎬', 'Tripla Sessão', '3 filmes no mesmo dia', () => anyDay(d => films(d) >= 3));
      add('suico', '⌚', 'Relógio Suíço', '30 dias seguidos sem atrasar', () => !!(V40.perfectMonth && V40.perfectMonth()));
      add('faxina', '🧹', 'Faxina', 'zerar os atrasados depois de ficar atrasado', () => !!(V40.recovered && V40.recovered()));
      add('serie', '🏁', 'Fim de Série', 'terminar todas as temporadas de uma série', () => { const by = {}; items.filter(i => kindOf(i) === 'serie').forEach(i => { const b = (V40.teamBase ? V40.teamBase(V40.shortName(i)) : i.text).split(' T')[0]; (by[b] = by[b] || []).push(i); }); return Object.values(by).some(l => l.length >= 2 && l.every(i => i.done)); });
      add('obra', '🔟', 'Obra-prima', 'dar nota 10 pra 10 títulos', () => items.filter(i => V40.effRating(i) >= 10).length >= 10);
      add('critico', '🧊', 'Crítico Exigente', 'dar uma nota abaixo de 5', () => items.some(i => i.done && i.rating > 0 && i.rating < 5) || items.some(i => (i.epRatings || []).some(v => typeof v === 'number' && v > 0 && v < 5)));
      add('coruja', '🌙', 'Coruja', 'marcar algo depois da meia-noite', () => (V40.activity || []).some(e => e.t && e.t < '04:00' && (e.type === 'ep' || e.type === 'title')));
      add('madruga', '🌅', 'Madrugador', 'marcar algo antes das 8h', () => (V40.activity || []).some(e => e.t && e.t >= '04:00' && e.t < '08:00' && (e.type === 'ep' || e.type === 'title')));
      add('natal', '🎄', 'Natal no Multiverso', 'ver um título 🎄 no Natal', () => items.some(i => i.done && /🎄/.test(i.text) && /-12-2[45]$/.test(i.completedAt || '')));
      add('maratona', '🍿', 'Maratona Concluída', 'terminar a Maratona Doomsday até 14/12/2026', () => { try { const m = JSON.parse(localStorage.getItem('ucm-doomsday-essenciais-items-v1') || 'null'); return !!(m && m.items && m.items.length && m.items.filter(i => i.key !== 'k165').every(i => i.done && (!i.completedAt || i.completedAt <= '2026-12-14'))); } catch (e) { return false; } });
      add('resumo', '📝', 'Direto ao Ponto', 'marcar um título como "vi só o resumo"', () => items.some(i => i.resumo));
      add('cinema', '🎟', 'Tela Grande', 'marcar um filme como visto no cinema', () => items.some(i => i.cinema));
      add('diario', '📓', 'Querido Diário', 'escrever no diário de 5 títulos', () => items.filter(i => (i.diary || []).length).length >= 5);
      add('capsula', '💊', 'Viajante do Tempo', 'lacrar uma cápsula do tempo', () => { try { return Object.keys(JSON.parse(localStorage.getItem('ucm-capsulas') || '{}')).length > 0; } catch (e) { return false; } });
      add('sim1', '⚽', 'Primeira Simulação', 'simular um jogo de futebol', () => sims().length >= 1);
      add('sim100', '🏟️', '100 Jogos Simulados', 'simular 100 jogos', () => sims().length >= 100);
      add('goleada', '💥', 'Goleada', 'um jogo com 5+ gols de diferença', () => sims().some(x => x.s && Math.abs(x.s.ga - x.s.gb) >= 5));
      add('zebra', '🦓', 'Zebra', 'o time mais fraco vencer por 3+ gols', () => sims().some(x => x.s && ((x.s.ga - x.s.gb >= 3 && x.s.ra < x.s.rb - 0.5) || (x.s.gb - x.s.ga >= 3 && x.s.rb < x.s.ra - 0.5))));
      add('penaltis', '🥅', 'Pênaltis Dramáticos', 'um jogo decidido nos pênaltis', () => sims().some(x => x.s && x.s.pen));
      add('tudo', '👑', 'Campeão de Tudo', 'o mesmo time vencer 2 competições', () => { const n = {}; V40.get('liga4-campeoes', []).concat(V40.get('mundial-campeoes', []), V40.get('extra-cup-champs', [])).forEach(c => { if (c.pid) n[c.pid] = (n[c.pid] || 0) + 1; }); return Object.values(n).some(v => v >= 2); });
      add('lenda', '🥇', 'Artilheiro Lendário', 'um personagem chegar a 20 gols', () => allStats().some(p => p.g >= 20));
      add('garcom', '🅰️', 'Garçom', 'um personagem chegar a 10 assistências', () => allStats().some(p => p.a >= 10));
      add('hat', '🎩', 'Hat-trick', 'um personagem marcar 3 gols num jogo', () => allStats().some(p => p.ht > 0));
      add('vidente', '🔮', 'Vidente', 'acertar o placar no Bolão', () => (V40.get('bolao', []) || []).some(b => b.hit));
      add('organizado', '🧾', 'Organizado', 'usar o adiar/adiantar e terminar a semana em dia', () => (V40.get('cron-log', []) || []).some(e => /Adiantou|Folga/.test(e.msg)) && !!(V40.perfectWeek && V40.perfectWeek()));
      add('copas', '🏟', 'Colecionador de Copas', 'ganhar 5 copas extras', () => (V40.get('extra-cup-champs', []) || []).length >= 5);
      add('rei', '👑', 'Longa Vida ao Rei', 'o Rei dos Episódios defender a coroa', () => ((V40.get('rei', null) || {}).defs || 0) >= 1);
    }
  } catch (e) { console.error(e); }

})();
