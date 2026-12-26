/* =====================================================================
 * UCM Watchlist — v40 BETA — 🥇 Liga (campeonatos)
 *  - Pontos corridos por título (nota exata = pontos; empate = mesma posição)
 *  - Campeonato de heróis/grupos: Filmes · Séries · Geral
 *  - Mata-mata dos títulos nota 10 (você escolhe o "verdadeiro 10")
 *  - Por fase · Duelo · Histórico de posições · Artilheiro e melhor defesa
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;

  V40.ligaTab = V40.get('liga-tab', 'titulos');

  // ---------- tabela de pontos corridos (regulamento v40.3) ----------
  // ordem: 1) pontos (nota exata) ▸ 2) ⭐ favorito ▸ 3) consistência (% de episódios com nota 9+;
  // filme conta como 1 episódio) ▸ 4) decisão sua num duelo (só quando o empate vale vaga).
  // Posição: empate sem decisão = mesma posição (1º, 1º, 3º…).
  V40.LIGA_DIRECT = 2;     // 1º e 2º vão direto pro mata-mata
  V40.LIGA_REP_END = 10;   // 3º ao 10º vão pra repescagem
  function consistency(p) {
    let n = 0, good = 0;
    p.items.forEach(it => {
      const eps = Array.isArray(it.epRatings) ? it.epRatings.filter(v => typeof v === 'number') : [];
      if (eps.length) { n += eps.length; good += eps.filter(v => v >= 9).length; }
      else if (V40.effRating(it) > 0) { n += 1; if (V40.effRating(it) >= 9) good += 1; }
    });
    return n ? good / n : 0;
  }
  const tbRank = () => V40.get('liga-tb', []);
  V40.leagueTable = function (list) {
    const parts = (list || V40.participants()).filter(p => p.rating > 0);
    const rank = tbRank();
    const idx = {};
    rank.forEach((pid, i) => { idx[pid] = i; });
    parts.forEach(p => {
      p.fav = p.items.some(it => it.favorite) ? 1 : 0;
      p.cons = Math.round(consistency(p) * 1000) / 1000;
      p.autoKey = `${p.pts}|${p.fav}|${p.cons}`;
    });
    parts.sort((a, b) => (b.pts - a.pts) || (b.fav - a.fav) || (b.cons - a.cons)
      || ((idx[a.pid] != null && idx[b.pid] != null) ? idx[a.pid] - idx[b.pid] : 0)
      || ((idx[a.pid] != null ? 0 : 1) - (idx[b.pid] != null ? 0 : 1))
      || (a.order - b.order));
    // grupos de empate (mesmos critérios automáticos)
    let i = 0;
    while (i < parts.length) {
      let j = i;
      while (j + 1 < parts.length && parts[j + 1].autoKey === parts[i].autoKey) j++;
      const group = parts.slice(i, j + 1);
      const doneMembers = group.filter(p => p.done);
      const resolved = group.length === 1 || (doneMembers.length > 0 && doneMembers.every(p => idx[p.pid] != null));
      let pos = i + 1;
      group.forEach((p, k) => {
        p.tieSize = group.length;
        p.tieStart = i;
        p.tieResolved = resolved;
        if (resolved && idx[p.pid] != null) p.pos = i + 1 + k;
        else if (resolved) p.pos = i + 1 + group.filter(x => idx[x.pid] != null).length;
        else p.pos = pos;
      });
      i = j + 1;
    }
    // zonas: só títulos concluídos ocupam vaga
    let n = 0;
    parts.forEach(p => {
      p.zone = '';
      p.seed = null;
      if (!p.done) return;
      n++;
      p.seed = n;
      if (n <= V40.LIGA_DIRECT) p.zone = 'direto';
      else if (n <= V40.LIGA_REP_END) p.zone = 'rep';
    });
    return parts;
  };
  // empates que decidem vaga (cortam a linha 2|3 ou 10|11 entre os concluídos) e ainda não foram decididos
  V40.pendingTies = function (table) {
    table = table || V40.leagueTable();
    const out = [];
    const seen = new Set();
    table.forEach(p => {
      if (p.tieResolved || p.tieSize < 2 || seen.has(p.tieStart)) return;
      seen.add(p.tieStart);
      const members = table.filter(x => x.tieStart === p.tieStart && x.done);
      if (members.length < 2) return;
      const seeds = members.map(x => x.seed);
      const lo = Math.min.apply(null, seeds), hi = Math.max.apply(null, seeds);
      const cuts = [V40.LIGA_DIRECT, V40.LIGA_REP_END].filter(c => lo <= c && hi > c);
      if (cuts.length) out.push({ members, cuts, lo, hi });
    });
    return out;
  };
  V40.resolveTie = function (orderedPids) {
    const rank = tbRank().filter(pid => !orderedPids.includes(pid)).concat(orderedPids);
    V40.set('liga-tb', rank);
  };
  V40.openTieResolver = function (tie) {
    const chosen = [];
    const draw = () => {
      V40.modal(`<h3>⚖️ Desempate valendo vaga</h3>
        <p class="v40-muted">Esses títulos empataram em tudo (nota${tie.members[0].fav ? ', favorito' : ''} e consistência) e o empate decide ${tie.cuts.map(c => c === V40.LIGA_DIRECT ? 'quem vai direto pro mata-mata' : 'quem entra na repescagem').join(' e ')}.<br>Toque do <b>melhor</b> pro <b>pior</b>.</p>
        <div class="v40-tie-list">${tie.members.map(p => {
          const k = chosen.indexOf(p.pid);
          return `<button class="v40-tie-btn ${k >= 0 ? 'on' : ''}" data-tie="${p.pid}"><b class="v40-tie-n">${k >= 0 ? k + 1 + 'º' : ''}</b> ${p.icon} ${V40.esc(p.name)} <small class="v40-muted">${V40.fmt1(p.rating)}</small></button>`;
        }).join('')}</div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button id="v40TieClear">↺ Limpar</button>
          <button class="v40-primary" id="v40TieOk" ${chosen.length >= tie.members.length - 1 ? '' : 'disabled'}>✔ Confirmar ordem</button>
        </div>`);
      document.querySelectorAll('[data-tie]').forEach(b => b.addEventListener('click', () => {
        const pid = b.dataset.tie;
        const k = chosen.indexOf(pid);
        if (k >= 0) chosen.splice(k); else chosen.push(pid);
        draw();
      }));
      document.getElementById('v40TieClear').addEventListener('click', () => { chosen.length = 0; draw(); });
      document.getElementById('v40TieOk').addEventListener('click', () => {
        const rest = tie.members.map(p => p.pid).filter(pid => !chosen.includes(pid));
        V40.resolveTie(chosen.concat(rest));
        closeModal();
        V40.toast('⚖️ Desempate decidido');
        V40.renderLiga();
      });
    };
    draw();
  };
  V40.rodada = function (parts) {
    return (parts || V40.participants()).filter(p => p.rating > 0 && p.done).length;
  };

  // ---------- campeonato de heróis ----------
  V40.heroLeague = function () {
    const parts = V40.participants().filter(p => p.rating > 0);
    const rows = HERO_GROUPS.map(g => ({ g, filmes: [], series: [] }));
    const byId = {};
    rows.forEach(r => { byId[r.g.id] = r; });
    parts.forEach(p => (p.heroes || []).forEach(g => {
      const r = byId[g.id];
      if (!r) return;
      (p.kind === 'serie' ? r.series : r.filmes).push(p);
    }));
    const avg = l => l.length ? l.reduce((s, p) => s + p.rating, 0) / l.length : null;
    rows.forEach(r => {
      r.avgFilmes = avg(r.filmes);
      r.avgSeries = avg(r.series);
      const ps = [r.avgFilmes, r.avgSeries].filter(v => v != null);
      r.avgGeral = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null;
      r.all = r.filmes.concat(r.series);
      r.pts = V40.round1(r.all.reduce((s, p) => s + p.pts, 0));
      r.tens = r.all.filter(p => p.pts === 10).length;
      r.min = r.all.length ? Math.min.apply(null, r.all.map(p => p.rating)) : null;
    });
    return rows;
  };
  V40.heroTable = function (rows, which) {
    const key = which === 'filmes' ? 'avgFilmes' : which === 'series' ? 'avgSeries' : 'avgGeral';
    const listKey = which === 'filmes' ? 'filmes' : which === 'series' ? 'series' : 'all';
    const ranked = rows.filter(r => r[key] != null).map(r => ({ r, val: r[key], n: r[listKey].length, pts: V40.round1(r[listKey].reduce((s, p) => s + p.pts, 0)) }));
    ranked.sort((a, b) => (b.val - a.val) || (b.pts - a.pts) || (b.n - a.n));
    ranked.forEach((x, i) => { x.pos = i + 1; });
    return ranked;
  };

  // ---------- histórico de posições (1 registro por rodada) ----------
  function recordHistory(table, heroRows) {
    const hist = V40.get('liga-history', []);
    const r = V40.rodada();
    const last = hist[hist.length - 1];
    const titles = {};
    table.forEach(p => { titles[p.pid] = p.pos; });
    const heroes = {};
    V40.heroTable(heroRows, 'geral').forEach(x => { heroes[x.r.g.id] = x.pos; });
    if (!last || last.r !== r) {
      hist.push({ r, d: V40.today(), titles, heroes });
      while (hist.length > 120) hist.shift();
      V40.set('liga-history', hist);
    } else {
      // mesma rodada (ex.: nota mudou): atualiza o registro dela
      last.titles = titles; last.heroes = heroes; last.d = V40.today();
      V40.set('liga-history', hist);
    }
    return hist;
  }
  function prevSnapshot(hist) {
    return hist.length >= 2 ? hist[hist.length - 2] : null;
  }
  const moveHtml = (prev, now) => {
    if (prev == null || now == null) return '';
    const d = prev - now;
    if (d > 0) return `<span class="hmove up">▲${d}</span>`;
    if (d < 0) return `<span class="hmove down">▼${-d}</span>`;
    return '';
  };

  // =====================================================================
  // v40.4 — CAMPEONATO DE VERDADE: todos contra todos, você escolhe cada jogo
  //   vitória 3 · empate 1 · derrota 0. Séries viram 1 time só (todas as temporadas/partes
  //   juntas, What If T1+T2+T3 também). Entram os concluídos e os em andamento.
  //   Copa do Infinito: 8 vagas até 51 times, +1 por time novo, até 32 (com fase de grupos).
  // =====================================================================
  const L4_KEY = 'liga4';
  function teamBase(name) {
    return String(name).replace(/\s+T\d.*$/, '').replace(/\s+\(\d+ eps\)$/, '').replace(/\s*⏳\s*$/, '').trim();
  }
  // tamanho de cada temporada nos itens que juntam várias temporadas num item só
  // 26/12/2026 (pedido): Homem-Aranha (2017) — 1 item na lista, mas nos campeonatos cada temporada é um time (T1 26 · T2 19 · T3 13)
  const EXTRA_SEASON_SIZES = { k19: [13, 13, 19, 17, 14] };   // (26/12: Homem-Aranha 2017 agora é 3 itens na lista)
  function seasonSizesOf(it) {
    if (EXTRA_SEASON_SIZES[it.key]) return EXTRA_SEASON_SIZES[it.key];
    for (const cfg of (typeof TRIOS !== 'undefined' ? TRIOS : [])) {
      const k = cfg.keys.indexOf(it.key);
      if (k >= 0) return cfg.seasonSizes[k];
    }
    return null;
  }
  // v40.4.3: cada TEMPORADA é um time (partes da mesma temporada juntam; ex.: Agents of SHIELD T1
  // em 3 partes vira "T1"). Filme é sempre independente. Só entra o que você CONCLUIU (temporada
  // inteira vista / filme visto) — o que não lançou ou você não terminou fica de fora até terminar.
  // ⭐ times especiais: entram no campeonato numa data, mesmo sem o título estar marcado na lista
  // (ex.: Vingadores: Doomsday visto no cinema na estreia — na lista ele continua desmarcado
  // até chegar a vez dele na ordem). Se depois ele for marcado na lista, NÃO vira um time a mais.
  // 17/12/2026: o Doomsday NÃO entra mais sozinho no dia da estreia. Ele entra como qualquer filme:
  // quando for marcado como visto (na lista Doomsday, hoje no cinema; na Guerras Secretas, quando
  // você rever lá no fim da lista).
  const SPECIAL_TEAMS = [];
  // 18/12/2026: a série inteira como time foi desfeita a pedido ("volta ao normal") — temporadas separadas
  V40.ligaWholeSeries = false;
  V40.ligaMainList = !window.V40_LIST && window.V40_MODE !== 'amigo';
  V40.LIGA_SPECIALS = SPECIAL_TEAMS;
  V40.teamBase = teamBase;
  V40.seasonSizesOf = seasonSizesOf;
  const _ligaTeamsRaw = function (projectAll) {
    const today = V40.today();
    const activeSpecial = SPECIAL_TEAMS.filter(x => projectAll || today >= x.from);
    const specialKeys = new Set(activeSpecial.map(x => x.key));
    const map = new Map();
    const seriesSeasons = {};
    const add = (key, base, season, icon, kind, unit, order) => {
      if (!map.has(key)) map.set(key, { pid: key, base, season, icon, kind, units: [], order });
      const t = map.get(key);
      t.units.push(unit);
      t.order = Math.min(t.order, order);
    };
    V40.participants().forEach(p => p.items.forEach(it => {
      if (it.key === 'k172' || it.key === 'k174') return;   // marcador da maratona / vídeo-resumo: não são títulos
      // (18/12/2026: na lista Doomsday o filme ENTRA na Liga quando marcado — a lista é pra ele)
      const order = p.order;
      if (p.kind !== 'serie') {
        if (specialKeys.has(it.key)) return;   // já está no campeonato como time especial
        add('T:i' + it.id, V40.shortName(it), null, p.icon, 'filme', { it, from: 0, to: null }, order);
        return;
      }
      const base = teamBase(V40.shortName(it));
      const c = V40.catOf(it);
      let seasons = c && c.x && c.x.s != null ? c.x.s : null;
      if (seasons == null) { const m = /\bT(\d+)\b/.exec(it.text); seasons = m ? +m[1] : 1; }
      const list = Array.isArray(seasons) ? seasons : [seasons];
      seriesSeasons[base] = seriesSeasons[base] || new Set();
      list.forEach(s => seriesSeasons[base].add(s));
      const sizes = list.length > 1 ? seasonSizesOf(it) : null;
      if (list.length > 1 && sizes && sizes.length === list.length) {
        let from = 0;
        list.forEach((s, k) => { add('T:s:' + base + '|' + s, base, s, p.icon, 'serie', { it, from, to: from + sizes[k] }, order); from += sizes[k]; });
      } else if (list.length > 1) {
        add('T:s:' + base + '|' + list.join('-'), base, 'T' + list[0] + '–T' + list[list.length - 1], p.icon, 'serie', { it, from: 0, to: null }, order);
      } else {
        add('T:s:' + base + '|' + list[0], base, list[0], p.icon, 'serie', { it, from: 0, to: null }, order);
      }
    }));
    const unitDone = u => {
      // temporada de série abandonada (com episódios pulados por abandono) não conta como concluída
      if (typeof isDroppedEp === 'function') {
        const n0 = u.to != null ? u.to : (extractEpsCount(u.it.text) || 0);
        for (let i = u.from; i < n0; i++) if (isDroppedEp(u.it.key, i)) return false;
      }
      if (u.it.done) return true;
      if (u.to == null) return false;
      const d = Array.isArray(u.it.epDone) ? u.it.epDone : [];
      for (let i = u.from; i < u.to; i++) if (!d[i]) return false;
      return true;
    };
    // projeção: todos os times que vão existir quando a lista acabar (lançados até o fim da lista)
    const endD = projectAll ? (V40.endDate && V40.endDate()) : null;
    const released = t => !endD || t.units.every(u => { const c = V40.catOf(u.it); const r = c && c.x && c.x.rel; return !r || r <= endD; });
    let pool = [...map.values()];
    // 18/12/2026 (pedido): na Guerras Secretas a SÉRIE INTEIRA é um time só — força = média das
    // temporadas que você já viu (cada temporada com a nota dela). Entra quando a 1ª temporada acaba.
    if (V40.ligaWholeSeries) {
      const byBase = new Map(), rest = [];
      pool.forEach(t => {
        if (t.kind !== 'serie') { rest.push(t); return; }
        const units = projectAll ? (released(t) ? t.units : []) : (t.units.every(unitDone) ? t.units : []);
        if (!units.length) return;
        if (!byBase.has(t.base)) byBase.set(t.base, { pid: 'T:S:' + t.base, base: t.base, season: null, seasons: [], icon: t.icon, kind: 'serie', units: [], order: t.order, whole: true });
        const g = byBase.get(t.base);
        g.units.push(...units); g.seasons.push(t.season); g.order = Math.min(g.order, t.order);
        if (g.season == null && typeof t.season === 'number') g.season = t.season;
      });
      pool = rest.concat([...byBase.values()]);
    }
    // 19/12/2026 (pedido): nomes repetidos (ex.: Quarteto Fantástico de 2005 e de 2015) ganham o ano em todas as tabelas
    const baseCnt = {}; pool.forEach(t => { if (t.kind !== 'serie') baseCnt[t.base] = (baseCnt[t.base] || 0) + 1; });
    const yearOfT = t => { for (const u of t.units) { const tx = String((u.it && u.it.text) || ''); const m = tx.match(/\((\d{4})\)/); if (m) return m[1]; const p2 = tx.match(/Parte\s+(\d+)/i); if (p2) return 'Parte ' + p2[1]; } return ''; };
    const list = pool.filter(t => t.whole || (projectAll ? released(t) : t.units.every(unitDone))).map(t => {
      const multi = !t.whole && t.kind === 'serie' && seriesSeasons[t.base] && seriesSeasons[t.base].size > 1;
      t.name = t.kind === 'serie' && multi ? `${t.base} ${typeof t.season === 'number' ? 'T' + t.season : t.season}` : t.base;
      // Homem-Aranha (2017, animado): série inteira = 1 time; o nome não pode confundir com o filme de 2002
      if (t.units.some(u => u.it && /^k54[bc]?$/.test(u.it.key || ''))) t.name = `Homem-Aranha (2017) T${t.season}`;
      else if (t.kind !== 'serie' && baseCnt[t.base] > 1) { const y = yearOfT(t); if (y) t.name = `${t.base} (${y})`; }
      t.items = t.units.map(u => u.it);
      t.done = true; t.inProgress = false;
      t.poster = null;
      for (const it of t.items) { const u = V40.posterUrl && V40.posterUrl(it, 'w185'); if (u) { t.poster = u; break; } }
      t.franchise = franchiseOf(t);
      return t;
    });
    activeSpecial.forEach(x => {
      const it = items.find(i => i.key === x.key) || { key: x.key, id: 0, text: '🎬 ' + x.name, done: true };
      const t = { pid: 'T:x:' + x.key, base: x.name, name: x.name, season: null, icon: '🎬', kind: 'filme', units: [{ it, from: 0, to: null }], order: -1, special: x.tag };
      t.items = [it]; t.done = true; t.inProgress = false;
      t.poster = V40.posterUrl ? V40.posterUrl({ key: x.key }, 'w185') : null;
      t.franchise = franchiseOf(t);
      list.push(t);
    });
    return list.sort((a, b) => a.order - b.order);
  };
  const _ligaTeamsMemo = V40.memoRev(_ligaTeamsRaw);
  V40.ligaTeams = function (projectAll) { return _ligaTeamsMemo(!!projectAll); };
  // ---------- ⚡ clássicos: mesma franquia / mesma série ----------
  const FRANCHISES = [
    { id: 'aranha-holland', re: /^Spider-Man: (Homecoming|Far From Home|No Way Home|Brand New Day)/, name: 'Clássico do Aranha de Holland', emoji: '🕷️', c: ['#c8102e', '#0b3d91'], pat: 'web' },
    { id: 'aranhaverso', re: /Spider-Verse/, name: 'Clássico do Aranhaverso', emoji: '🌀', c: ['#ff2e88', '#00b3ff'], pat: 'glitch' },
    { id: 'aranha-garfield', re: /Amazing Spider-Man/, name: 'Clássico do Espetacular', emoji: '🕸️', c: ['#d7263d', '#1b1f3b'], pat: 'web' },
    { id: 'aranha-raimi', re: /^Spider-Man( 2| 3)?$/, name: 'Clássico do Aranha de Raimi', emoji: '🕸️', c: ['#8e0e1a', '#1c2d6b'], pat: 'web' },
    { id: 'aranha-animado', re: /^(Ultimate Spider-Man|Marvel's Spider-Man|Your Friendly Neighborhood Spider-Man)/, name: 'Clássico do Aranha Animado', emoji: '🕸️', c: ['#e63946', '#1d3557'], pat: 'web' },
    { id: 'venom', re: /Venom/, name: 'Clássico Simbionte', emoji: '🖤', c: ['#050505', '#7d7d7d'], pat: 'goo' },
    { id: 'wolverine', re: /Wolverine|Logan|Deadpool/, name: 'Clássico das Garras', emoji: '🗡️', c: ['#e8b511', '#1d3c78'], pat: 'claw' },
    { id: 'xmen', re: /X-Men/, name: 'Clássico dos Mutantes', emoji: '🧬', c: ['#141428', '#f2c94c'], pat: 'x' },
    { id: 'vingadores', re: /^(The )?Avengers|^Marvel's Avengers/, name: 'Clássico dos Vingadores', emoji: '🛡️', c: ['#1d3557', '#c1121f'], pat: 'bolt' },
    { id: 'ferro', re: /^Iron Man/, name: 'Clássico do Homem de Ferro', emoji: '🔧', c: ['#a4161a', '#e0a100'], pat: 'grid' },
    { id: 'thor', re: /^Thor/, name: 'Clássico do Trovão', emoji: '⚡', c: ['#1b263b', '#7fb7e6'], pat: 'bolt' },
    { id: 'capitao', re: /^Captain America/, name: 'Clássico do Capitão', emoji: '⭐', c: ['#0a3161', '#b31942'], pat: 'stars' },
    { id: 'guardioes', re: /Guardians of the Galaxy|I Am Groot/, name: 'Clássico dos Guardiões', emoji: '🚀', c: ['#f77f00', '#3a0ca3'], pat: 'cosmic' },
    { id: 'formiga', re: /Ant-Man/, name: 'Clássico Quântico', emoji: '🐜', c: ['#9d0208', '#14213d'], pat: 'hex' },
    { id: 'wakanda', re: /Black Panther|Wakanda/, name: 'Clássico de Wakanda', emoji: '🐾', c: ['#3c1361', '#9a9ab0'], pat: 'hex' },
    { id: 'estranho', re: /Doctor Strange/, name: 'Clássico Místico', emoji: '🔮', c: ['#3d1a5b', '#ff9f1c'], pat: 'rings' },
    { id: 'quarteto', re: /Fantastic Four/, name: 'Clássico Fantástico', emoji: '🔵', c: ['#1f4e9c', '#dfe7f5'], pat: 'rings' },
    { id: 'hulk', re: /Hulk/, name: 'Clássico Esmaga', emoji: '💚', c: ['#1b5e20', '#6a1b9a'], pat: 'grid' },
    { id: 'blade', re: /^Blade/, name: 'Clássico do Caçador de Vampiros', emoji: '🧛', c: ['#2b0000', '#9d0208'], pat: 'goo' },
    { id: 'motoqueiro', re: /Ghost Rider|Motoqueiro Fantasma/, name: 'Clássico do Inferno', emoji: '🔥', c: ['#1a1a1a', '#e85d04'], pat: 'bolt' },
    { id: 'demolidor', re: /Daredevil|Elektra|Demolidor/, name: "Clássico de Hell's Kitchen", emoji: '😈', c: ['#6a040f', '#111111'], pat: 'city' },
    { id: 'ruas', re: /Jessica Jones|Luke Cage|Iron Fist|Defenders|Punisher/, name: 'Clássico das Ruas', emoji: '🏙️', c: ['#2b2d42', '#ef233c'], pat: 'city' },
    { id: 'westview', re: /WandaVision|Agatha|VisionQuest/, name: 'Clássico de Westview', emoji: '📺', c: ['#ad1457', '#ffca28'], pat: 'tv' },
    { id: 'loki', re: /^Loki/, name: 'Clássico da TVA', emoji: '🐍', c: ['#14532d', '#d4af37'], pat: 'clock' },
    { id: 'whatif', re: /What If/, name: 'Clássico do Multiverso', emoji: '👁️', c: ['#240046', '#7b2cbf'], pat: 'cosmic' },
    { id: 'shield', re: /S\.H\.I\.E\.L\.D|Agent Carter/, name: 'Clássico da S.H.I.E.L.D.', emoji: '🦅', c: ['#0d1b2a', '#8d99ae'], pat: 'grid' }
  ];
  function franchiseOf(t) {
    for (const it of t.items) {
      const c = V40.catOf(it);
      const names = [c && c.en, V40.shortName(it)].filter(Boolean);
      const f = FRANCHISES.find(f => names.some(n => f.re.test(n)));
      if (f) return f;
    }
    if (t.kind === 'serie') return { id: 'serie:' + t.base, name: 'Clássico de ' + t.base, emoji: '🔥', c: ['#5a189a', '#d9a441'], pat: 'plain' };
    return null;
  }
  // tema da franquia de um título (cores/padrão/emoji) — usado como capa provisória
  V40.franchiseForItem = function (it) {
    if (!it) return null;
    const kind = simpleKind(it) === 'serie' ? 'serie' : 'filme';
    const f = franchiseOf({ items: [it], kind, base: V40.shortName(it) });
    return f && f.pat ? f : null;
  };
  V40.classicBanner = f => classicBanner(f);
  // ⚡ clássico entre dois times pelo id (qualquer competição)
  V40.classicPids = function (a, b) {
    if (!a || !b || a === b) return null;
    let by = V40._clsBy; if (!by || Date.now() - (V40._clsAt || 0) > 3000) { by = {}; try { V40.ligaTeams().forEach(t => { by[t.pid] = t; }); } catch (e) {} V40._clsBy = by; V40._clsAt = Date.now(); }
    const A = by[a], B = by[b];
    return V40.isClassic(A, B) ? A.franchise : null;
  };
  V40.isClassic = (a, b) => !!(a && b && a.franchise && b.franchise && a.franchise.id === b.franchise.id);
  const classicBanner = f => `<div class="v40-classic" data-pat="${f.pat}" style="--c1:${f.c[0]};--c2:${f.c[1]}">
      <span class="v40-classic-emo">${f.emoji}</span>
      <div class="v40-classic-txt"><small>⚡ CLÁSSICO ⚡</small><b>${V40.esc(f.name)}</b></div>
      <span class="v40-classic-emo r">${f.emoji}</span>
    </div>`;
  // 18/12/2026: Liga recomeçada com a série inteira como time (só na Guerras Secretas). 'ep' marca a
  // edição nova — jogos de antes (por temporada), vindos de outro aparelho ou da nuvem, não voltam.
  // 18/12/2026: Liga com a série inteira como time (só na Guerras Secretas). 'ep' marca a edição —
  // jogos de uma edição diferente, vindos de outro aparelho ou da nuvem, não se misturam.
  // 'serie-1218b' (pedido): NÃO é Liga nova — os jogos antigos (por temporada) voltam, cada temporada
  // vira a série inteira; se duas temporadas já tinham jogado contra o mesmo time, fica o 1º jogo.
  const L4_EP = V40.ligaWholeSeries ? 'serie-1218d' : undefined;
  V40.L4_EP = L4_EP;
  const toWhole = id => { const m = /^T:s:(.+)\|[^|]*$/.exec(id); return m ? 'T:S:' + m[1] : id; };
  (function wholeSeriesMerge() {
    if (!L4_EP) return;
    try {
      const cur = V40.get(L4_KEY, null);
      if (cur && cur.ep === L4_EP) return;
      // 'serie-1218d' (pedido): confronto repetido NÃO soma (fica só o 1º jogo, senão a série com 5
      // temporadas ficava com 100 jogos). Só T1 × T2 da mesma série continua dando os pontos pra série.
      if (cur && cur.ep === 'serie-1218c') {
        try { V40.set('backup-liga-1218c', { legacy: cur.legacy }); } catch (e) {}
        cur.legacy = (cur.legacy || []).filter(g => g.a === g.b);
        cur.ep = L4_EP;
        V40.set(L4_KEY, cur);
        setTimeout(() => { try { V40.toast('↩️ Corrigido: confronto repetido conta só o 1º jogo — cada série tem os jogos normais de novo'); } catch (e) {} }, 1200);
        return;
      }
      let bk = V40.get('backup-liga-1218', null);
      // aparelho que ainda não tinha passado pelo reset: a Liga daqui É a antiga
      if (!bk && cur && !cur.ep) { bk = { liga4: cur, history: V40.get('liga4-history', null), liberta: V40.get('liga4-liberta', null), at: new Date().toISOString() }; V40.set('backup-liga-1218', bk); }
      if (cur && cur.ep && !V40.get('backup-liga-1218b', null)) V40.set('backup-liga-1218b', cur);
      // 'serie-1218c' (pedido): nada se perde — confronto repetido (T1 × X e T2 × X) e temporada contra
      // temporada da mesma série (T1 × T2) continuam valendo pontos pra série, guardados em st.legacy.
      // Só não tem jogo NOVO da série contra ela mesma nem confronto repetido.   // a "Liga nova" de hoje, por garantia
      const old = (bk && bk.liga4) || { res: {}, log: [] };
      const out = { res: {}, log: [], score: {}, legacy: [], ep: L4_EP, day: null, months: old.months || {} };
      let dup = 0, same = 0;
      const addFrom = (src, map, keepAll) => {
        const log = (src.log || []).filter((k, i, arr) => src.res && src.res[k] && arr.indexOf(k) === i);
        Object.keys(src.res || {}).forEach(k => { if (!log.includes(k)) log.push(k); });
        log.forEach(k => {
          const [a0, b0] = k.split('§'); const a = map(a0), b = map(b0);
          const v0 = src.res[k], sc0 = (src.score || {})[k];
          // v0/sc0 são do ponto de vista de a0 (1º do par antigo) → a
          if (a === b) { if (keepAll) { same++; out.legacy.push({ a, b, v: v0, sc: sc0 || null, at: out.log.length }); } return; }
          const nk = a < b ? a + '§' + b : b + '§' + a;
          if (out.res[nk]) { if (keepAll) dup++; return; }   // confronto repetido: fica só o 1º
          let v = v0, sc = sc0;
          if (nk.split('§')[0] !== a) {                      // ordem do par virou: vira o resultado
            if (v !== 'd') v = v === 'a' ? 'b' : 'a';
            if (Array.isArray(sc)) sc = sc.length > 2 ? [sc[1], sc[0], sc[3], sc[2]] : [sc[1], sc[0]];
          }
          out.res[nk] = v; out.log.push(nk); if (sc) out.score[nk] = sc;
        });
      };
      addFrom(old, toWhole, true);                           // 1º: os jogos da Liga antiga (todos valem)
      if (cur && cur.ep) addFrom(cur, toWhole, false);               // depois: os que você jogou hoje na edição zerada
      if (cur && cur.ep && cur.day && cur.day.d === V40.today()) out.day = { d: cur.day.d, keys: (cur.day.keys || []).filter(k => out.res[k]) };
      V40.set(L4_KEY, out);
      V40.set('liga4-history', []);
      V40.set('liga4-liberta', (bk && bk.liberta) || null);
      if (Object.keys(out.res).length) setTimeout(() => { try { V40.toast(`↩️ Liga antiga de volta: ${out.log.length} jogos, agora com cada série como um time só` + (dup ? (same ? ` (+${same} jogo(s) T1×T2 contando pontos pra série)` : '') : '')); } catch (e) {} }, 1200);
    } catch (e) { console.error(e); }
  })();
  // ↩️ 18/12/2026 (pedido: "esquece tudo, volta ao normal"): a Liga da Guerras Secretas volta a ser
  // exatamente a de antes da junção das séries (backup-liga-1218), com as temporadas separadas.
  (function restoreNormal() {
    if (!V40.ligaMainList) return;
    try {
      if (V40.get('liga-volta-1218', false)) return;
      const cur = V40.get(L4_KEY, null);
      if (!cur || !cur.ep) { V40.set('liga-volta-1218', true); return; }   // já era a Liga normal
      const apply = bk => {
        if (!bk || !bk.liga4) return false;
        try { V40.archivePut && V40.archivePut({ 'v40-backup-liga-serie-1218': cur }); } catch (e) {}
        const lg = Object.assign({}, bk.liga4); delete lg.ep;
        V40.set(L4_KEY, lg);
        V40.set('liga4-history', bk.history || []);
        V40.set('liga4-liberta', bk.liberta || null);
        V40.set('liga-volta-1218', true);
        setTimeout(() => { try { V40.toast(`↩️ Liga de volta ao normal: ${Object.keys(lg.res || {}).length} jogos, temporadas separadas`); V40.renderLiga && V40.renderLiga(); } catch (e) {} }, 800);
        return true;
      };
      if (apply(V40.get('backup-liga-1218', null))) return;
      // o backup pode ter ido pro arquivo do navegador (falta de espaço)
      if (V40.archiveGet) V40.archiveGet('v40-backup-liga-1218').then(v => { try { apply(typeof v === 'string' ? JSON.parse(v) : v); } catch (e) {} });
    } catch (e) { console.error(e); }
  })();
  // nº de rodadas que a Liga tinha antes do reset (backup-liga-1218) × tamanho da rodada de agora
  V40.ligaOldRounds = function () {
    const bk = V40.get('backup-liga-1218', null);
    if (!bk) return 0;
    const h = Array.isArray(bk.history) ? bk.history : [];
    const r = h.length ? (h[h.length - 1].r || 0) : 0;
    if (r) return r;
    const res = (bk.liga4 && bk.liga4.res) || {};
    const ids = new Set(); Object.keys(res).forEach(k => k.split('§').forEach(x => ids.add(x)));
    return Math.floor(Object.keys(res).length / Math.max(1, Math.floor(ids.size / 2)));
  };
  V40.ligaCatchTarget = function () { return 0; };   // 18/12: a Liga antiga voltou, não precisa mais recuperar rodadas
  const l4 = () => { const s = V40.get(L4_KEY, null); return s && s.res ? migrateL4(s) : (L4_EP ? { res: {}, log: [], ep: L4_EP } : { res: {}, log: [] }); };
  // v40.4 → v40.4.1: filmes passaram a ter id próprio (antes 'T:filme:Nome')
  function migrateL4(st) {
    if (!JSON.stringify(st).includes('T:filme:')) return st;
    const byName = {};
    V40.participants().forEach(p => { if (p.kind !== 'serie') byName['T:filme:' + p.name] = 'T:' + p.pid; });
    const fix = id => byName[id] || id;
    const fixKey = k => { const [a, b] = k.split('§').map(fix); return a < b ? a + '§' + b : b + '§' + a; };
    const res = {};
    Object.keys(st.res).forEach(k => {
      const [a0] = k.split('§'); const nk = fixKey(k); const [na] = nk.split('§');
      let v = st.res[k];
      if (v !== 'd' && fix(a0) !== na) v = v === 'a' ? 'b' : 'a';   // a ordem do par mudou
      res[nk] = v;
    });
    st.res = res; st.log = st.log.map(fixKey);
    V40.set(L4_KEY, st);
    const ed = V40.get('liga4-liberta', null);
    if (ed) { ed.seeds = ed.seeds.map(fix); if (ed.champion) ed.champion = fix(ed.champion); V40.set('liga4-liberta', ed); }
    return st;
  }
  const pairKey = (a, b) => (a < b ? a + '§' + b : b + '§' + a);
  V40.ligaStandings = function (teams) {
    teams = teams || V40.ligaTeams();
    const st = l4();
    const by = {};
    teams.forEach(t => { by[t.pid] = Object.assign(t, { J: 0, V: 0, E: 0, D: 0, P: 0, GP: 0, GC: 0, SG: 0 }); });
    Object.keys(st.res).forEach(k => {
      const [a, b] = k.split('§');
      // desclassificado (22/12/2026): ele some, mas quem jogou contra ele mantém os pontos
      const dq = V40.ligaDQ(), Z = { J: 0, V: 0, E: 0, D: 0, P: 0, GP: 0, GC: 0, SG: 0 };
      const A = by[a] || (dq[a] ? Object.assign({}, Z) : null), B = by[b] || (dq[b] ? Object.assign({}, Z) : null);
      if (!A || !B || (!by[a] && !by[b])) return;
      const r = st.res[k];
      A.J++; B.J++;
      const g = V40.futGoals((st.score || {})[k], r);
      A.GP += g[0]; A.GC += g[1]; B.GP += g[1]; B.GC += g[0]; A.SG = A.GP - A.GC; B.SG = B.GP - B.GC;
      if (r === 'd') { A.E++; B.E++; A.P++; B.P++; }
      else if (r === 'a') { A.V++; B.D++; A.P += 3; }
      else { B.V++; A.D++; B.P += 3; }
    });
    // jogos antigos que não viram confronto (repetidos / temporada × temporada): pontos pra série
    (st.legacy || []).forEach(g => {
      const A = by[g.a], B = by[g.b];
      if (!A || !B) return;
      const gg = V40.futGoals(g.sc, g.v);
      if (A === B) {   // T1 × T2: a série ganha só os PONTOS (3 vitória, 1 empate) — não conta como jogo,
        A.P += g.v === 'd' ? 1 : 3; A.bonus = (A.bonus || 0) + (g.v === 'd' ? 1 : 3);   // pra todo mundo ter o mesmo nº de jogos
        return;
      }
      A.J++; B.J++;
      A.GP += gg[0]; A.GC += gg[1]; B.GP += gg[1]; B.GC += gg[0]; A.SG = A.GP - A.GC; B.SG = B.GP - B.GC;
      if (g.v === 'd') { A.E++; B.E++; A.P++; B.P++; }
      else if (g.v === 'a') { A.V++; B.D++; A.P += 3; }
      else { B.V++; A.D++; B.P += 3; }
    });
    const list = teams.slice();
    list.forEach(t => { t.apr = t.J ? t.P / (t.J * 3) : 0; t.mp = 0; });
    // igual Brasileirão: pontos ▸ vitórias ▸ confronto direto (mini-tabela só com os empatados)
    // ▸ aproveitamento ▸ jogo extra pelo título ▸ ordem alfabética. Posição sempre 1º, 2º, 3º…
    const alpha = (x, y) => x.name.localeCompare(y.name, 'pt-BR', { sensitivity: 'base' });
    // ⚽ futebol: pontos ▸ vitórias ▸ saldo de gols ▸ gols marcados ▸ confronto direto ▸ …
    list.sort((x, y) => (y.P - x.P) || (y.V - x.V) || (y.SG - x.SG) || (y.GP - x.GP) || alpha(x, y));
    const ex = st.extra || null;
    for (let i = 0; i < list.length;) {
      let j = i;
      while (j + 1 < list.length && list[j + 1].P === list[i].P && list[j + 1].V === list[i].V && list[j + 1].SG === list[i].SG && list[j + 1].GP === list[i].GP) j++;
      if (j > i) {
        const grp = list.slice(i, j + 1);
        const ids = new Set(grp.map(t => t.pid));
        grp.forEach(t => { t.mp = 0; });
        Object.keys(st.res).forEach(k => {
          const [a, b] = k.split('§');
          if (!ids.has(a) || !ids.has(b)) return;
          const r = st.res[k];
          if (r === 'd') { by[a].mp++; by[b].mp++; } else if (r === 'a') by[a].mp += 3; else by[b].mp += 3;
        });
        const exRank = t => (ex && ex.w && ex.pids.includes(t.pid)) ? (t.pid === ex.w ? 0 : 1) : 2;
        grp.sort((x, y) => (y.mp - x.mp) || (y.apr - x.apr) || ((exRank(x) < 2 && exRank(y) < 2) ? exRank(x) - exRank(y) : 0) || alpha(x, y));
        list.splice(i, grp.length, ...grp);
      }
      i = j + 1;
    }
    list.forEach((t, i) => {
      t.pos = i + 1;
      t.zone = i < V40.libSlots(list.length) ? 'liberta' : '';
    });
    return list;
  };
  // empate na liderança com o campeonato completo: precisa de jogo extra (sem empate)
  V40.ligaTitleTie = function (table, prog) {
    if (!table || table.length < 2 || !prog || !prog.total || prog.played < prog.total) return null;
    const L = table[0];
    const tied = table.filter(t => t.P === L.P && t.V === L.V && t.SG === L.SG && t.GP === L.GP && t.mp === L.mp && Math.abs(t.apr - L.apr) < 1e-9);
    if (tied.length < 2) return null;
    const ex = l4().extra;
    const ids = tied.map(t => t.pid).sort();
    if (ex && ex.w && ex.pids.slice().sort().join('|') === ids.join('|')) return null;
    return tied;
  };
  V40.ligaProgress = function (teams) {
    teams = teams || V40.ligaTeams();
    const n = teams.length;
    const ids = new Set(teams.map(t => t.pid));
    const st = l4();
    const played = Object.keys(st.res).filter(k => { const [a, b] = k.split('§'); return ids.has(a) && ids.has(b); }).length;
    const total = n * (n - 1) / 2;
    const perRound = Math.max(1, Math.floor(n / 2));
    return { n, played, total, rodada: Math.floor(played / perRound) };
  };
  let skipped = new Set();
  // 🆕 visto hoje (18/12/2026, pedido): filme ou temporada marcado como visto HOJE joga contra todo mundo
  // na hora, fora do limite do dia. (21/12: só até igualar o nº de jogos da maioria.)
  // ⚖️ 21/12/2026 (pedido): no fim do dia todo mundo com o MESMO nº de jogos. Meta = quem tem mais jogos
  // (ou a meta liberada do dia, ex.: 42). Conta só jogos possíveis (2 times abaixo da meta que ainda não se
  // enfrentaram); se sobrar 1 time sozinho, ele joga com alguém da meta e a meta sobe 1 (todos completam).
  function evenPlan(teams, st) {
    const J = {}; teams.forEach(t => { J[t.pid] = 0; });
    Object.keys(st.res || {}).forEach(k => { const [a, b] = k.split('§'); { const dq = V40.ligaDQ(); if ((a in J || dq[a]) && (b in J || dq[b])) { if (a in J) J[a]++; if (b in J) J[b]++; } } });
    const vals = Object.values(J); let T = vals.length ? Math.max(...vals) : 0;
    const fr = V40.get('liga-free-to', null);
    if (fr && fr.d === V40.today() && fr.to > T) T = fr.to;
    // nº ímpar de times (65): todo mundo igual só dá em nº PAR de jogos (cada jogo soma 2) → meta par
    if (teams.length % 2 === 1 && T % 2 === 1) T++;
    const T0 = T, J2 = Object.assign({}, J), played = new Set(Object.keys(st.res || {}));
    let need = 0, bumps = 0;
    for (let guard = 0; guard < 20000; guard++) {
      const below = teams.filter(t => J2[t.pid] < T).sort((a, b) => J2[a.pid] - J2[b.pid]);
      if (!below.length) break;
      let pair = null;
      outer: for (let i = 0; i < below.length; i++) for (let j = i + 1; j < below.length; j++) { const k = pairKey(below[i].pid, below[j].pid); if (!played.has(k)) { pair = [below[i].pid, below[j].pid, k]; break outer; } }
      if (!pair && bumps < 2) {
        const x = below[0], y = teams.find(t => J2[t.pid] >= T && !played.has(pairKey(x.pid, t.pid)));
        if (y) { pair = [x.pid, y.pid, pairKey(x.pid, y.pid)]; T++; bumps++; }
      }
      if (!pair) break;
      played.add(pair[2]); J2[pair[0]]++; J2[pair[1]]++; need++;
    }
    return { need, T: T0, J };
  }
  V40.ligaEvenPlan = teams => evenPlan(teams || V40.ligaTeams(), l4());
  // 🆕 visto hoje (21/12/2026, corrigido): joga fora do limite só ATÉ IGUALAR o nº de jogos da maioria dos outros times
  function aheadInfo(teams, st) {
    const t0 = V40.today();
    const A0 = new Set(teams.filter(t => (t.units || []).some(u => u.it && u.it.done && String(u.it.completedAt || '').slice(0, 10) === t0)).map(t => t.pid));
    const J = {}; teams.forEach(t => { J[t.pid] = 0; });
    Object.keys(st.res || {}).forEach(k => { const [a, b] = k.split('§'); { const dq = V40.ligaDQ(); if ((a in J || dq[a]) && (b in J || dq[b])) { if (a in J) J[a]++; if (b in J) J[b]++; } } });
    const fq = {}; teams.forEach(t => { if (!A0.has(t.pid)) fq[J[t.pid]] = (fq[J[t.pid]] || 0) + 1; });
    const ks = Object.keys(fq); const TGT = ks.length ? Math.max(...ks.map(Number)) : 0;   // até quem tem mais jogos
    const A = new Set([...A0].filter(p => J[p] < TGT));
    let need = 0; A.forEach(p => { let free = 0; teams.forEach(t => { if (t.pid !== p && !st.res[pairKey(p, t.pid)]) free++; }); need += Math.min(TGT - J[p], free); });
    return { A, A0, need, total: A0.size, TGT, J };
  }
  V40.ligaAhead = teams => aheadInfo(teams || V40.ligaTeams(), l4());
  // 🏈 rodadas com folga, estilo NFL (21/12/2026): cada rodada cada time joga no máximo 1 vez; quem tem
  // MAIS jogos pela frente joga sempre, quem está adiantado folga. Assim todo mundo termina junto (todos
  // contra todos = mesmo nº de jogos no fim), mesmo com time novo entrando com 0 jogos.
  V40.byeRound = function (ids, played, rnd) {
    rnd = rnd || Math.random;
    const av = {}, rem = {};
    ids.forEach(a => { av[a] = ids.filter(b => b !== a && !played(a, b)); rem[a] = av[a].length; });
    const live = ids.filter(a => rem[a] > 0); if (live.length < 2) return [];
    const L = Math.max(...live.map(a => rem[a])), S = live.reduce((x, a) => x + rem[a], 0);
    let m = Math.round(S / L); if (m % 2) m++; m = Math.max(2, Math.min(m, live.length - (live.length % 2)));
    const order = live.map(a => [a, rem[a] + rnd() * 0.9]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
    const match = sel => {
      const S2 = new Set(sel), un = new Set(sel), out = [];
      const deg = a => av[a].filter(b => un.has(b)).length;
      while (un.size) {
        const a = [...un].sort((x, y) => deg(x) - deg(y) || rem[y] - rem[x])[0];
        const cand = av[a].filter(b => un.has(b) && b !== a);
        if (!cand.length) return null;
        cand.sort((x, y) => rem[y] - rem[x] + (rnd() - 0.5) * 0.8);
        const b = cand[0]; un.delete(a); un.delete(b); out.push([a, b]);
      }
      void S2; return out;
    };
    for (let mm = m; mm >= 2; mm -= 2) {
      for (let t = 0; t < 40; t++) {
        let pool = order.slice();
        if (t) { const must = pool.filter(a => rem[a] === L), rest = pool.filter(a => rem[a] !== L); for (let i = rest.length - 1; i > 0; i--) { if (rnd() < 0.35) { const j = Math.max(0, i - 1 - Math.floor(rnd() * 3)); [rest[i], rest[j]] = [rest[j], rest[i]]; } } pool = must.concat(rest); }
        const r = match(pool.slice(0, mm)); if (r) return r;
      }
    }
    // último recurso: emparelha o que der, priorizando quem tem mais jogos pela frente
    const used = new Set(), out = [];
    order.forEach(a => { if (used.has(a)) return; const b = av[a].find(x => !used.has(x)); if (b) { used.add(a); used.add(b); out.push([a, b]); } });
    return out;
  };
  // ⚖️ plano de igualar (21/12/2026): quando os nº de jogos estão diferentes (time novo entrou com 0, rodada
  // pela metade…), monta de uma vez a lista de jogos que deixa TODO MUNDO com o mesmo nº T. T é o menor
  // possível ≥ quem tem mais jogos: ex. todos com 40 e 1 novo → T = 41 (o novo joga 41, os 24 que não
  // pegaram ele jogam 12 jogos entre si) — porque cada jogo do novo também dá +1 pro adversário.
  // ⚖️ plano de igualar genérico (Ranking Geral e Ligas das temporadas): ids, J (jogos de cada um),
  // played(a,b) e key(a,b) → { T, keys } com a menor meta T que todos alcançam sem repetir confronto
  V40.eqPairs = function (ids, J, played, key) {
    const vals = ids.map(p => J[p]); if (!vals.length) return null;
    const mx = Math.max(...vals);
    if (Math.min(...vals) === mx) return null;
    for (let T = mx; T <= mx + 6; T++) {
      const d0 = {}; let sum = 0, okT = true;
      ids.forEach(p => { d0[p] = T - J[p]; sum += d0[p]; });
      if (sum % 2) continue;
      ids.forEach(p => { if (d0[p] > ids.filter(q => q !== p && !played(p, q)).length) okT = false; });
      if (!okT) continue;
      for (let tr = 0; tr < 30; tr++) {
        const d = Object.assign({}, d0), keys = [], used = new Set();
        let fail = false;
        while (true) {
          const pend = ids.filter(p => d[p] > 0); if (!pend.length) break;
          pend.sort((x, y) => d[y] - d[x] || Math.random() - 0.5);
          const a = pend[0];
          const cand = pend.slice(1).filter(b => !played(a, b) && !used.has(key(a, b))).sort((x, y) => d[y] - d[x] || Math.random() - 0.5);
          if (cand.length < d[a]) { fail = true; break; }
          cand.slice(0, d[a]).forEach(b => { const k = key(a, b); used.add(k); keys.push([a, k]); d[b]--; });
          d[a] = 0;
        }
        if (!fail) {
          // ordem: intercala pra não ficar 40 jogos seguidos do mesmo time
          const byT = {}; keys.forEach(([a, k]) => { (byT[a] = byT[a] || []).push(k); });
          const ord = []; let left = keys.length, r = 0; const qs = Object.values(byT);
          while (left && r < 5000) { qs.forEach(q => { if (q.length) { ord.push(q.shift()); left--; } }); r++; }
          return { T, keys: ord };
        }
      }
    }
    return null;
  };
  // quando não dá pra igualar todo mundo (o atrasado já não tem adversários suficientes), libera só os
  // jogos que faltam de quem está bem atrás (nota mudou e os jogos dele foram refeitos, título novo…)
  V40.eqCatchUp = function (ids, J, played, key) {
    const vals = ids.map(p => J[p]); if (!vals.length) return null;
    const srt = vals.slice().sort((a, b) => a - b), med = srt[Math.floor(srt.length / 2)], behind = ids.filter(p => J[p] <= med - 3);   // só quem está bem atrás da maioria
    if (!behind.length) return null;
    // 24/12/2026: só ATÉ IGUALAR com a maioria (não todos os jogos do campeonato)
    const keys = [], seen = new Set(), J2 = Object.assign({}, J);
    behind.sort((a, b) => J[a] - J[b]).forEach(p => {
      const opp = ids.filter(q => q !== p && !played(p, q)).sort((a, b) => J2[a] - J2[b]);
      for (const q of opp) {
        if (J2[p] >= med) break;
        const k = key(p, q); if (seen.has(k)) continue;
        seen.add(k); keys.push(k); J2[p]++; J2[q]++;
      }
    });
    return keys.length ? { T: med, keys, catchUp: true } : null;
  };
  function eqPlan(teams, st) {
    const ids = teams.map(t => t.pid), J = {}; ids.forEach(p => { J[p] = 0; });
    Object.keys(st.res || {}).forEach(k => { const [a, b] = k.split('§'); { const dq = V40.ligaDQ(); if ((a in J || dq[a]) && (b in J || dq[b])) { if (a in J) J[a]++; if (b in J) J[b]++; } } });
    const pl = (a, b) => !!st.res[pairKey(a, b)];
    const r = V40.eqPairs(ids, J, pl, pairKey) || V40.eqCatchUp(ids, J, pl, pairKey);
    return r ? { T: r.T, keys: r.keys, n: ids.length, catchUp: !!r.catchUp } : null;
  }
  function eqActive(teams, st) {
    const by = new Set(teams.map(t => t.pid));
    let eq = st.eq;
    const valid = eq && eq.n === teams.length && Array.isArray(eq.keys) && eq.keys.every(k => k.split('§').every(p => by.has(p))) && eq.keys.some(k => !st.res[k]);
    if (!valid) {
      const had = !!st.eq;
      eq = eqPlan(teams, st);
      if (eq) st.eq = eq; else delete st.eq;
      if (eq || had) V40.set(L4_KEY, st);
    }
    return eq || null;
  }
  V40.ligaEq = teams => eqActive(teams || V40.ligaTeams(), l4());
  function nextMatch(teams) {
    const st = l4();
    const by = {}; teams.forEach(t => { by[t.pid] = t; });
    const pickFrom = keys => { const open = keys.filter(k => !st.res[k]); let k = open.find(x => !skipped.has(x)); if (!k) { skipped = new Set(); k = open[0]; } if (!k) return null; const [a, b] = k.split('§'); return by[a] && by[b] ? [by[a], by[b]] : null; };
    // 1) rodada começada: termina ela
    let rr = st.rr;
    const rrOk = rr && Array.isArray(rr.keys) && rr.keys.every(k => k.split('§').every(p => by[p]));
    if (rrOk && rr.keys.some(k => st.res[k]) && rr.keys.some(k => !st.res[k])) return pickFrom(rr.keys);
    // 2) números diferentes: plano de igualar
    const eq = eqActive(teams, st);
    if (eq) { if (st.rr) { delete st.rr; V40.set(L4_KEY, st); } return pickFrom(eq.keys); }
    // 3) todo mundo igual: rodada nova (todos jogam 1 vez; com nº ímpar, 1 folga)
    if (!(rrOk && rr.keys.some(k => !st.res[k]))) {
      const pairs = V40.byeRound(teams.map(t => t.pid), (a, b) => !!st.res[pairKey(a, b)]);
      if (!pairs.length) return null;
      rr = { no: ((st.rr && st.rr.no) || 0) + 1, keys: pairs.map(([a, b]) => pairKey(a, b)) };
      st.rr = rr; V40.set(L4_KEY, st);
    }
    return pickFrom(rr.keys);
  }
  // 🎰 Multiverso Bet: próximos jogos do Ranking Geral (na ordem em que vão sair)
  V40.ligaUpcoming = function (max) {
    const teams = V40.ligaTeams(); if (teams.length < 2) return [];
    try { nextMatch(teams); } catch (e) { return []; }
    const st = l4(), by = {}; teams.forEach(t => { by[t.pid] = t; });
    const open = ks => (ks || []).filter(k => !st.res[k]);
    let keys = [];
    const rr = st.rr && Array.isArray(st.rr.keys) ? st.rr.keys : null;
    if (rr && rr.some(k => st.res[k]) && open(rr).length) keys = open(rr);
    else if (st.eq && open(st.eq.keys).length) keys = open(st.eq.keys);
    else keys = open(rr);
    return keys.slice(0, max || 12).map(k => { const [a, b] = k.split('§'); return by[a] && by[b] ? { comp: 'l4', title: '📈 Ranking Geral', a: by[a], b: by[b], ko: false } : null; }).filter(Boolean);
  };
  function l4Result(aPid, bPid, r, sim, quiet, guarded) {
    if (!quiet && !guarded && !V40.guard()) return;
    const st = l4();
    const k = pairKey(aPid, bPid);
    st.score = st.score || {};
    if (sim) {
      const ks = k.split('§')[0] === aPid ? sim : V40.futFlip(sim);
      st.score[k] = V40.futPack(ks);
      st.lastSim = { k, a: aPid, b: bPid, s: sim };
      V40.futStore('l4|' + k, sim, aPid, bPid);
      r = sim.w;
    } else { delete st.score[k]; st.lastSim = null; V40.futForget('l4|' + k); }
    // r é do ponto de vista do botão: 'a' = venceu aPid, 'b' = venceu bPid, 'd' = empate
    let val = 'd';
    if (r !== 'd') { const winner = r === 'a' ? aPid : bPid; val = k.split('§')[0] === winner ? 'a' : 'b'; }
    const before = V40.ligaStandings();
    st.res[k] = val;
    st.log.push(k);
    const day = V40.today();
    if (!st.day || st.day.d !== day) {
      let lim = 0; try { lim = 3 * Math.max(1, Math.floor(V40.ligaTeams().length / 2)); } catch (e) {}
      st.day = { d: day, keys: [], bank: st.day ? bankNow(st.day, (st.day.keys || []).length, lim) : 0, limit: lim };
    }
    st.day.keys.push(k);
    st.months = st.months || {};
    st.months[day.slice(0, 7)] = (st.months[day.slice(0, 7)] || 0) + 1;
    const bt = {}; before.forEach(t => { bt[t.pid] = t; });
    st.narr = sim && bt[aPid] && bt[bPid] ? V40.futNarr(sim, bt[aPid], bt[bPid]) : narrate(before, aPid, bPid, r);
    V40.set(L4_KEY, st);
    if (quiet) return;
    V40.sound('tick');
    const lim = V40.ligaDaily();
    if (lim.flex && lim.done === lim.min) { V40.set('liga4-rodadas-cheias', (V40.get('liga4-rodadas-cheias', 0) || 0) + 1); V40.toast(`✅ Rodada obrigatória feita! Dá pra jogar mais ${lim.left} hoje, se quiser.`); try { checkAchievements(); } catch (e) {} }
    else if (lim.left === 0 && lim.waiting) V40.toast('⏸️ Todos os times de agora já se enfrentaram — mais jogos quando entrar um filme/série novo.');
    else if (lim.left === 0) { if (!lim.flex) V40.set('liga4-rodadas-cheias', (V40.get('liga4-rodadas-cheias', 0) || 0) + 1); V40.toast(lim.flex ? '🛑 Limite de hoje atingido. Amanhã tem mais (o que sobrar acumula).' : '✅ Rodada do dia completa! Amanhã tem mais.'); try { checkAchievements(); } catch (e) {} }
    else if (st.log.length % 10 === 0) { try { checkAchievements(); } catch (e) {} }
    V40.renderLiga();
  }
  // 📣 frase do jogo (usa a tabela de antes do resultado)
  function narrate(before, aPid, bPid, r) {
    const pos = {};
    before.forEach(t => { pos[t.pid] = t; });
    const A = pos[aPid], B = pos[bPid];
    if (!A || !B) return '';
    const n = before.length;
    const cl = V40.isClassic(A, B) ? A.franchise : null;
    const nm = t => `${t.icon} ${t.name}`;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    if (r === 'd') {
      if (cl) return pick([`${cl.emoji} ${cl.name} termina empatado. Ninguém quis ceder!`, `Empate no ${cl.name}: a rivalidade continua.`]);
      if (A.pos === 1 || B.pos === 1) return `O líder ${nm(A.pos === 1 ? A : B)} só empatou com ${nm(A.pos === 1 ? B : A)}.`;
      return pick([`Tudo igual entre ${nm(A)} e ${nm(B)}.`, `${nm(A)} e ${nm(B)} dividem os pontos.`, `Empate sem graça entre ${nm(A)} e ${nm(B)}.`]);
    }
    const W = r === 'a' ? A : B, L = r === 'a' ? B : A;
    if (cl) return pick([`${cl.emoji} Deu ${nm(W)} no ${cl.name}!`, `${cl.emoji} ${nm(W)} leva o ${cl.name} e tira onda com ${nm(L)}.`]);
    if (L.pos === 1 && L.J > 0) return `💥 O líder caiu! ${nm(W)} derrubou ${nm(L)}.`;
    if (W.pos - L.pos >= Math.max(10, Math.round(n / 4)) && L.J > 0) return pick([`🦓 Zebra! ${nm(W)} (${W.pos}º) venceu ${nm(L)} (${L.pos}º).`, `🦓 Ninguém esperava: ${nm(W)} bateu ${nm(L)}!`]);
    if (W.pos === 1 && W.J > 0) return `👑 O líder ${nm(W)} segue firme: venceu ${nm(L)}.`;
    return pick([`${nm(W)} venceu ${nm(L)}.`, `Vitória de ${nm(W)} sobre ${nm(L)}.`, `${nm(W)} passou por ${nm(L)}.`, `3 pontos pra ${nm(W)}!`]);
  }
  // 🎯 ritmo pra Liga acabar junto com a lista: a Liga até 2 dias antes do fim da lista e a
  // Copa do Infinito nos 2 últimos dias (dia 1: grupos/1ª fase · dia 2: mata-mata até a final). Conta os times que ainda vão entrar (tudo lançado até lá).
  // 🗓 calendário das finais (última semana da lista), marcado a pedido em 14/11/2026:
  //  Liga do Infinito até D-4 · Copa dos Campeões D-3 · Copa do Infinito D-2 e D-1 · 🌀 Super Mundial no último dia
  // fim dos campeonatos: o fim da lista — na lista Doomsday os campeonatos podem ir até a véspera
  // do filme (FINALS_END = 16/12), mesmo a maratona acabando antes (14/12, pedido em 11/12/2026)
  V40.champEnd = function () {
    const end = V40.endDate && V40.endDate();
    const fe = typeof FINALS_END !== 'undefined' ? FINALS_END : null;
    return end && fe && fe > end ? fe : end;
  };
  V40.finals = function () {
    const end = V40.champEnd();
    if (!end) return null;
    return { end, liga: V40.addDays(end, -4), camp: V40.addDays(end, -3), inf1: V40.addDays(end, -2), inf2: V40.addDays(end, -1), mundial: end };
  };
  V40.finalsHtml = function (hl) {
    const f = V40.finals();
    if (!f) return '';
    const row = (id, d, txt) => `<div class="v40-row" style="${hl === id ? 'font-weight:800;color:var(--gold,#e8b84a);' : ''}"><span style="width:6.2em;font-family:'JetBrains Mono',monospace;">${V40.fmtBR(d, true)}</span><span style="flex:1">${txt}</span></div>`;
    return `<details class="v40-help"><summary>🗓 Calendário das finais</summary>
      ${row('liga', f.liga, '🏅 Último dia da Liga do Infinito')}
      ${row('camp', f.camp, '🏆 Copa dos Campeões (episódios)')}
      ${row('inf', f.inf1, V40.ligaMainList ? '♾️ Copa do Infinito, 🌐 Copa Nexus e 💀 Liga dos Piores — dia 1' : '♾️ Copa do Infinito — dia 1')}
      ${row('inf', f.inf2, V40.ligaMainList ? '♾️ Copa do Infinito e 🌐 Copa Nexus até a final · 🔁 Recopa' : '♾️ Copa do Infinito — dia 2 (até a final)')}
      ${row('mundial', f.mundial, '🌀 Super Mundial do Multiverso da Loucura (último dia da lista)')}
      <p class="v40-muted" style="margin:6px 0 0;">As datas acompanham o fim da lista: se a lista andar, o calendário anda junto.</p></details>`;
  };
  V40.ligaPace = function (teams) {
    const st = l4();
    const end = V40.champEnd();
    const projN = V40.ligaTeams(true).length;
    const nowN = (teams || V40.ligaTeams()).length;
    const totalProj = Math.max(projN, nowN) * (Math.max(projN, nowN) - 1) / 2;
    const playedAll = st.log.filter(k => st.res[k]).length;
    const todayDone = st.day && st.day.d === V40.today() ? st.day.keys.length : 0;
    const remaining = Math.max(0, totalProj - (playedAll - todayDone));   // conta a partir do começo de hoje
    let days = end ? Math.max(1, V40.daysBetween(V40.today(), end) - 3) : 365;  // de hoje até 4 dias antes do fim (depois: finais)
    const perDay = Math.ceil(remaining / days);
    const copa1 = end ? V40.addDays(end, -2) : null;
    return { end, projN, totalProj, remaining, days, perDay, copa1, copa2: end ? V40.addDays(end, -1) : null, ligaEnd: end ? V40.addDays(end, -4) : null };
  };
  // ⚽ limite por dia: 1 rodada (metade dos times) — ou mais, se for preciso pra acabar junto com a lista
  // 18/12/2026: o limite nunca passa dos jogos que dá pra jogar AGORA (pares ainda não jogados entre os
  // times que já estão na Liga). Antes, o "faltam N" podia contar jogos que não existem → botão travado.
  V40.ligaDaily = function (teams) {
    teams = teams || V40.ligaTeams();
    const d = ligaDailyRaw(teams);
    const st = l4(); let avail = 0;
    // 18/12/2026 (pedido): se uns têm mais jogos que outros, libera além do limite do dia os jogos
    // que faltam pra todo mundo ficar com o mesmo número de jogos (completar a rodada)
    if (!d.unlimited && teams.length > 1) {   // ⚖️ igualar (21/12/2026): fim do dia sempre com todo mundo igual
      let need = 0, T = 0, below = 0;
      const rr = st.rr, inRound = rr && Array.isArray(rr.keys) && rr.keys.some(k => st.res[k]) ? rr.keys.filter(k => !st.res[k]).length : 0;
      if (inRound) need = inRound;
      else { const eq = eqActive(teams, st); if (eq) { need = eq.keys.filter(k => !st.res[k]).length; T = eq.T; d.catchUp = !!eq.catchUp; const J = {}; Object.keys(st.res).forEach(k => k.split('§').forEach(p => { J[p] = (J[p] || 0) + 1; })); below = teams.filter(t => (J[t.pid] || 0) < T).length; } }
      d.evenNeed = need; d.evenTo = T; d.evenBelow = below;
      if (need > d.left) { d.even = need; d.left = need; d.size = d.done + need; d.flex = true; }
    }
    if (!d.unlimited) {
      const ah = aheadInfo(teams, st);
      // o extra do dia é fixo: todos os confrontos de quem foi visto hoje (jogados ou não) — não gasta o limite normal
      if (ah.total) {
        const T0 = V40.today(), todayK = st.day && st.day.d === T0 ? st.day.keys : [];
        const used = todayK.filter(k => k.split('§').some(p => ah.A0.has(p))).length;
        d.ahead = 0; d.aheadNames = teams.filter(t => ah.A0.has(t.pid)).map(t => t.name);
        // 21/12/2026: o extra de quem foi visto hoje já está no ⚖️ igualar (até quem tem mais jogos) — não soma de novo
        void used;
      }
    }
    // 🔒 21/12/2026 (pedido): dia encerrado — não simula mais nada hoje, volta amanhã
    if (!d.unlimited && V40.get('liga-closed-day', null) === V40.today()) { d.left = 0; d.minLeft = 0; d.size = d.done; d.even = 0; d.evenNeed = 0; d.ahead = 0; d.closedDay = true; }
    for (let i = 0; i < teams.length; i++) for (let j = i + 1; j < teams.length; j++) if (!st.res[pairKey(teams[i].pid, teams[j].pid)]) avail++;
    d.avail = avail;
    if (d.left > avail) { d.left = avail; d.size = d.done + avail; }
    if (d.minLeft > avail) d.minLeft = avail;
    if (!avail) d.waiting = true;
    return d;
  };
  try { if (!V40.get('liga-close-1221', false)) { V40.set('liga-close-1221', true); if (V40.today() === '2026-12-21') { V40.set('liga-closed-day', '2026-12-21'); V40.set('liga-free-to', null); } } } catch (e) {}
  // 22/12/2026: a nota de Olhos de Wakanda mudou no iPad antes da sincronização guardar "jogo apagado" —
  // marca os jogos antigos dele como apagados (com hora), pra nuvem não trazer de volta e o outro aparelho apagar também
  setTimeout(() => {
    try {
      if (V40.get('tomb-olhos-1222', false) || !V40.ligaMainList || window.V40_LIST) return;
      const T = V40.ligaTeams(), O = T.find(t => t.name === 'Olhos de Wakanda'); if (!O) return;
      const st = l4(), mine = Object.keys(st.res).filter(k => k.split('§').includes(O.pid)).length;
      V40.set('tomb-olhos-1222', true);
      if (mine >= 10) return;   // este aparelho ainda tem os jogos antigos: quem apaga é a nuvem
      const now = Date.now(); st.del = st.del || {};
      T.forEach(t => { if (t.pid === O.pid) return; const k = pairKey(O.pid, t.pid); if (!st.res[k]) st.del[k] = now; });
      V40.set(L4_KEY, st);
    } catch (e) { console.error(e); }
  }, 2600);
  // 22/12/2026 (pedido): Homem-Aranha 2 × Motoqueiro Fantasma foi simulado nos 2 aparelhos (iPad 5×0,
  // celular 7×0). Vale o do iPad: 5×0 — com hora nova, pra ganhar na sincronização dos 2 lados.
  setTimeout(() => {
    try {
      if (V40.get('fix-ha2-mf-1222', false) || !V40.ligaMainList || window.V40_LIST) return;
      const T = V40.ligaTeams(), A = T.find(t => t.name === 'Homem-Aranha 2'), B = T.find(t => t.name === 'Motoqueiro Fantasma');
      if (!A || !B) return;
      V40.set('fix-ha2-mf-1222', true);
      const st = l4(), k = pairKey(A.pid, B.pid), aFirst = k.split('§')[0] === A.pid;
      const want = aFirst ? [5, 0] : [0, 5];
      const cur = (st.score || {})[k];
      if (!st.res[k] || (cur && cur[0] === want[0] && cur[1] === want[1])) return;
      if (cur && V40.futForget) V40.futForget('l4|' + k);   // replay do 7×0 daqui
      st.res[k] = aFirst ? 'a' : 'b'; (st.score = st.score || {})[k] = want;
      V40.set(L4_KEY, st);
      V40.toast('⚽ Homem-Aranha 2 × Motoqueiro Fantasma acertado pro resultado do iPad: 5 × 0');
      V40.renderLiga && V40.renderLiga();
    } catch (e) { console.error(e); }
  }, 2400);
  // 🚫 desclassificados (22/12/2026): times que saíram da lista mas deixaram jogos — somem das tabelas
  // (Ranking Geral e temporadas da T3 em diante), os adversários mantêm os pontos; T1/T2 ficam como história.
  V40.ligaDQ = () => V40.get('liga-dq', {}) || {};
  setTimeout(() => {
    try {
      if (!V40.ligaMainList || window.V40_LIST) {
        // conserto: a v40.10.41 tirou a série também das outras listas (Doomsday, amigo) — devolve
        if (V40.get('dq-xmen-animada-1222', false) && !V40.get('dq-xmen-undo-1222', false)) {
          V40.set('dq-xmen-undo-1222', true);
          const ti = (typeof trash !== 'undefined' ? trash : []).findIndex(i => /X-Men: A Série Animada/.test(i.text) && !/'97/.test(i.text));
          if (ti >= 0 && !items.some(i => i.id === trash[ti].id)) { items.push(trash[ti]); trash.splice(ti, 1); V40.del('liga-dq'); V40.del('dq-xmen-animada-1222'); save(); render(); }
        }
        return;   // só na lista principal
      }
      if (V40.get('dq-xmen-animada-1222', false)) return;
      const it = (typeof items !== 'undefined' ? items : []).find(i => /X-Men: A Série Animada/.test(i.text) && !/'97/.test(i.text));
      if (!it) { V40.set('dq-xmen-animada-1222', true); return; }
      const dq = V40.ligaDQ();
      const T = _ligaTeamsRaw(false).filter(t => (t.units || []).some(u => u.it && u.it.id === it.id));
      const st0 = l4(), P0 = new Set(T.map(t => t.pid));
      if (!T.length || !Object.keys(st0.res || {}).some(k => k.split('§').some(p => P0.has(p)))) return;   // sem jogos ainda (lista nova/teste) — não mexe
      V40.set('dq-xmen-animada-1222', true);
      T.forEach(t => { dq[t.pid] = { pid: t.pid, name: t.name, base: t.base, season: t.season, icon: t.icon, kind: t.kind, poster: t.poster || null, franchise: t.franchise || null, dq: true, units: [], items: [] }; });
      V40.set('liga-dq', dq);
      const pendingBefore = sortItems(items.filter(i => !i.done));
      const myIdx = pendingBefore.findIndex(i => i.id === it.id);
      const nextItem = myIdx >= 0 ? pendingBefore[myIdx + 1] : null;
      trash.push(it); items = items.filter(i => i.id !== it.id);
      save(); render();
      try { if (nextItem && typeof autoReschedule === 'function') autoReschedule('item removido', nextItem.id); } catch (e) {}
      V40.toast && V40.toast(`🚫 X-Men: A Série Animada saiu da lista (${T.length} times desclassificados — os adversários mantêm os pontos)`);
      V40.renderLiga && V40.renderLiga();
    } catch (e) { console.error(e); }
  }, 2200);
  // 21/12/2026 (pedido): Thor: O Mundo Sombrio ficou com 64 jogos (regra antiga do "visto hoje" = contra todos).
  // Apaga os jogos mais recentes de quem passou muito dos outros até ficar igual a quem tem mais jogos entre
  // o resto; e hoje libera o limite até todo mundo ter 42 jogos.
  setTimeout(() => {
    try {
      if (typeof FINALS_END !== 'undefined' || V40.get('liga-thor-1221', false)) return;
      const teams = V40.ligaTeams(); if (teams.length < 3) return;
      const st = l4(); V40.set('liga-thor-1221', true);
      if (V40.today() <= '2026-12-21') V40.set('liga-free-to', { d: V40.today(), to: 42 });
      const J = {}; teams.forEach(t => { J[t.pid] = 0; });
      Object.keys(st.res || {}).forEach(k => { const [a, b] = k.split('§'); if (a in J && b in J) { J[a]++; J[b]++; } });
      const drop = [], who = [];
      teams.forEach(t => {
        const others = teams.filter(x => x.pid !== t.pid).map(x => J[x.pid]), m = Math.max(...others);
        if (J[t.pid] - m < 5) return;
        who.push(t.name);
        const mine = (st.log || []).filter(k => st.res[k] && k.split('§').includes(t.pid) && !drop.includes(k));
        let over = J[t.pid] - m;
        for (let i = mine.length - 1; i >= 0 && over > 0; i--) { drop.push(mine[i]); over--; const o = mine[i].split('§').find(x => x !== t.pid); J[t.pid]--; if (o in J) J[o]--; }
      });
      if (!drop.length) { V40.renderLiga && V40.renderLiga(); return; }
      try { V40.archivePut && V40.archivePut('backup-liga-thor-1221', JSON.stringify({ res: st.res, log: st.log, score: st.score, day: st.day })); } catch (e) {}
      const D = new Set(drop);
      drop.forEach(k => { delete st.res[k]; if (st.score) delete st.score[k]; try { V40.futForget('l4|' + k); } catch (e) {} });
      st.log = (st.log || []).filter(k => !D.has(k));
      if (st.day && Array.isArray(st.day.keys)) st.day.keys = st.day.keys.filter(k => !D.has(k));
      const ym = V40.today().slice(0, 7); if (st.months && st.months[ym]) st.months[ym] = Math.max(0, st.months[ym] - drop.length);
      if (st.lastSim && D.has(st.lastSim.k)) st.lastSim = null;
      V40.set(L4_KEY, st);
      V40.toast && V40.toast(`↺ ${drop.length} jogos a mais de ${who.join(', ')} foram desfeitos · hoje o limite vai até todo mundo ter 42 jogos`);
      V40.renderLiga && V40.renderLiga();
    } catch (e) { console.error(e); }
  }, 2600);
  // 18/12/2026 (pedido): o ⚖️ igualar soltou a Liga inteira (1830 jogos num dia). Desfaz o excesso de hoje:
  // fica cada jogo de hoje (na ordem) enquanto os 2 times estiverem abaixo de (máximo de antes de hoje + 3 rodadas)
  setTimeout(() => {
    try {
      if (typeof FINALS_END !== 'undefined' || V40.get('liga-excess-1218', false)) return;
      const st = l4();
      if (!st.day || st.day.d !== '2026-12-18' || !Array.isArray(st.day.keys) || !st.day.keys.length) { V40.set('liga-excess-1218', true); return; }
      const teams = V40.ligaTeams(); if (!teams.length) return;
      V40.set('liga-excess-1218', true);
      try { V40.archivePut && V40.archivePut('backup-liga-excess-1218', JSON.stringify({ res: st.res, log: st.log, score: st.score, day: st.day })); } catch (e) {}
      const dayK = st.day.keys.slice(), dayS = new Set(dayK), J = {};
      teams.forEach(t => { J[t.pid] = 0; });
      Object.keys(st.res).forEach(k => { if (dayS.has(k)) return; const [a, b] = k.split('§'); if (a in J) J[a]++; if (b in J) J[b]++; });
      const cap = Math.max(...Object.values(J)) + 3;
      const drop = [];
      dayK.forEach(k => { if (!st.res[k]) return; const [a, b] = k.split('§'); if ((J[a] || 0) < cap && (J[b] || 0) < cap) { J[a] = (J[a] || 0) + 1; J[b] = (J[b] || 0) + 1; } else drop.push(k); });
      if (!drop.length) return;
      const D = new Set(drop);
      drop.forEach(k => { delete st.res[k]; if (st.score) delete st.score[k]; try { V40.futForget('l4|' + k); } catch (e) {} });
      st.log = (st.log || []).filter(k => !D.has(k));
      st.day.keys = st.day.keys.filter(k => !D.has(k));
      const ym = V40.today().slice(0, 7); if (st.months && st.months[ym]) st.months[ym] = Math.max(0, st.months[ym] - drop.length);
      if (st.lastSim && D.has(st.lastSim.k)) st.lastSim = null;
      st.narr = '';
      V40.set(L4_KEY, st);
      V40.toast(`↩️ Liga do Infinito: ${drop.length} jogos de hoje passaram do limite e voltaram pra jogar (cada time até ${cap} jogos)`);
      try { V40.renderLiga(); } catch (e) {}
    } catch (e) { console.error(e); }
  }, 3000);
  // 🏦 acumula o limite que sobrou (21/12/2026, pedido): o que não foi jogado num dia passa pro seguinte;
  // dia sem jogar nada passa o limite inteiro
  const dBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  function bankNow(day, used, limitToday) {
    const t0 = V40.today();
    if (!day || !day.d) return 0;
    if (day.d === t0) return day.bank || 0;
    const gap = Math.max(1, dBetween(day.d, t0));
    return (day.bank || 0) + Math.max(0, (day.limit || limitToday) - used) + (gap - 1) * limitToday;
  }
  V40.bankNow = bankNow;
  function ligaDailyRaw(teams) {
    const st = l4();
    const n = (teams || V40.ligaTeams()).length;
    const rodada = Math.max(1, Math.floor(n / 2));
    let pace = null;
    try { pace = V40.ligaPace(teams); } catch (e) {}
    const today = st.day && st.day.d === V40.today() ? st.day.keys.length : 0;
    // lista Doomsday (18/12/2026): sem limite por dia — dá pra jogar todos os que faltam de uma vez
    if (typeof FINALS_END !== 'undefined') {
      const tot = n * (n - 1) / 2, playedAll = Object.keys(st.res || {}).length;
      const size = Math.max(today + Math.max(0, tot - playedAll), rodada);
      return { size, min: 0, rodada, pace, flex: true, unlimited: true, done: today, left: Math.max(0, size - today), minLeft: 0 };
    }
    // 18/12/2026 (pedido): depois do reset da série inteira, dá pra jogar sem o limite do dia até a
    // Liga voltar ao nº de rodadas que tinha antes do reset; daí volta o normal (1 obrigatória, até 3)
    const catchT = V40.ligaCatchTarget ? V40.ligaCatchTarget(rodada) : 0;
    const playedNow = Object.keys(st.res || {}).length;
    if (catchT > playedNow) {
      const size = Math.max(3 * rodada, today + (catchT - playedNow)), min = rodada;
      return { size, min, rodada, pace, flex: true, catchUp: catchT, done: Math.min(today, size), left: Math.max(0, size - today), minLeft: Math.max(0, min - today) };
    }
    // a partir de 14/11/2026 (pedido): 1 rodada obrigatória por dia, podendo jogar até 3
    if (V40.today() >= '2026-11-14') {
      const bank = st.day ? bankNow(st.day, (st.day.keys || []).length, 3 * rodada) : 0;
      const size = 3 * rodada + bank, min = rodada;
      return { size, min, rodada, pace, flex: true, bank, done: Math.min(today, size), left: Math.max(0, size - today), minLeft: Math.max(0, min - today) };
    }
    const size = Math.max(rodada, pace ? pace.perDay : 0);
    return { size, min: size, rodada, pace, done: Math.min(today, size), left: Math.max(0, size - today), minLeft: Math.max(0, size - today) };
  };
  function l4Undo() {
    const st = l4();
    const k = st.log.pop();
    if (!k) return;
    delete st.res[k];
    if (st.score) delete st.score[k];
    st.lastSim = null;
    if (st.day && st.day.d === V40.today()) { const i = st.day.keys.lastIndexOf(k); if (i >= 0) st.day.keys.splice(i, 1); }
    const ymNow = V40.today().slice(0, 7);
    if (st.months && st.months[ymNow]) st.months[ymNow]--;
    st.narr = '';
    V40.set(L4_KEY, st);
    V40.renderLiga();
  }
  const teamCard = (t, attrs) => `<button class="v40-l4-team" ${attrs}>
      ${t.poster ? `<img src="${t.poster}" alt="" onerror="this.outerHTML='<span class=&quot;ph&quot;>${t.icon}</span>'">` : `<span class="ph">${t.icon}</span>`}
      <span class="nm">${V40.esc(t.name)}</span>${t.special ? `<small class="v40-muted">${t.special}</small>` : ''}
    </button>`;
  // posições da tabela nova a cada rodada (n/2 jogos), pras setinhas ▲▼
  V40.teamCard = teamCard;
  function recordL4History(table, rodada) {
    const hist = V40.get('liga4-history', []);
    const titles = {};
    table.forEach(t => { titles[t.pid] = t.pos; });
    const last = hist[hist.length - 1];
    if (!last || last.r !== rodada) { hist.push({ r: rodada, d: V40.today(), titles }); while (hist.length > 200) hist.shift(); }
    else { last.titles = titles; last.d = V40.today(); }
    V40.set('liga4-history', hist);
    return hist;
  }
  function l4TableHtml(table, prog, hist) {
    if (!table.length) return '<div class="stat-card"><p>Ninguém em campo ainda. Conclua um filme ou uma temporada e ele entra no campeonato.</p></div>';
    const prev = prevSnapshot(hist);
    const leader = table[0];
    // lista principal (19/12/2026): é o 📈 Ranking Geral — sem zona de vaga; só o 1º em verde (vale título no fim da lista)
    const RG = !!V40.ligaMainList;
    // 🔵 quem está entrando no Super Mundial pelo ranking agora (muda sozinho conforme saem os campeões)
    let rkSet = new Set(); if (RG) { try { rkSet = new Set((V40.tempMundialSlots().rankQ || []).filter(c => c.t).map(c => c.t.pid)); } catch (e) {} }
    const rows = table.map(t => `<div class="v40-l4row g9 ${RG ? (t.pos === 1 && t.J ? 'top1' : rkSet.has(t.pid) ? 'rkq' : '') : t.zone === 'liberta' ? 'lib' : ''}">
        <span class="lpos">${t.pos}º</span>
        <span class="lname">${t.pos === 1 && t.J ? '👑 ' : ''}${t.icon} ${V40.teamLink(t)}${t.special ? ` <small class="v40-prog">${t.special}</small>` : ''}${t.inProgress ? ' <small class="v40-prog">em andamento</small>' : ''}${t.bonus ? ` <small class="v40-prog" title="pontos dos jogos entre as temporadas (T1 × T2…)">+${t.bonus} pts T×T</small>` : ''} ${moveHtml(prev && prev.titles[t.pid], t.pos)}</span>
        <span>${t.J}</span><span>${t.V}</span><span>${t.E}</span><span>${t.D}</span><span>${t.GP}:${t.GC}</span><span>${t.SG > 0 ? '+' : ''}${t.SG}</span>
        <span class="lpts">${t.P}</span>
      </div>`).join('');
    return `
      <div class="stat-card v40-champ-card">
        <div class="v40-champ-crown">🏆</div>
        ${prog.played ? `<div><b>Líder:</b> ${leader.icon} ${V40.esc(leader.name)} — ${leader.P} pts</div>` : '<div><b>Campeonato zerado</b> — todo mundo com 0 pontos</div>'}
        <div class="v40-muted">${prog.played} de ${prog.total} jogos · ${Math.round(prog.played / Math.max(1, prog.total) * 1000) / 10}%</div>
        <div class="v40-l4-bar"><i style="width:${prog.played / Math.max(1, prog.total) * 100}%"></i></div>
        <button class="v40-link" data-goto="jogos">⚽ Jogar a próxima partida ›</button>
      </div>
      <div class="stat-card">
        <h4>${RG ? '📈 Ranking Geral' : '📋 Classificação'}</h4>
        <div class="v40-l4row g9 head"><span class="lpos">#</span><span class="lname">TIME</span><span>J</span><span>V</span><span>E</span><span>D</span><span>Gols</span><span>SG</span><span class="lpts">P</span></div>
        ${rows}
        ${RG ? `<div class="v40-legend"><span><i class="zc" style="background:#3ecf6e"></i>1º lugar: no fim da lista é campeão do 📈 Ranking Geral (vale título na 🏛️ Estante).</span><span><i class="zc" style="background:#4a9eff"></i>Entrando hoje no 🌀 Super Mundial pelo ranking (${rkSet.size}) — muda sozinho conforme saem os campeões das copas.</span></div>` : `<div class="v40-legend"><span><i class="zc"></i>1º ao ${V40.libSlots(table.length)}º: Copa do Infinito${V40.libSlots(table.length) < LIB_MAX() ? ` (cada time novo abre mais 1 vaga, até ${LIB_MAX()})` : ''}</span></div>`}
        <p class="v40-muted" style="margin:6px 0 0;">Vitória 3 · empate 1 · derrota 0. Desempate: vitórias ▸ saldo de gols ▸ gols marcados ▸ confronto direto ▸ ordem alfabética. Jogo decidido na mão conta 1×0 (ou 0×0 no empate). Cada temporada é um time; só entra o que você concluiu. ⚡ Clássico = mesma franquia ou mesma série. ▲▼ = desde a rodada anterior.</p>
      </div>
      <button class="big-action v40-share-btn" id="v40ShareLiga">📤 Compartilhar a tabela como imagem</button>`;
  }

  // linha de um jogo já disputado (a mesma de "Últimos resultados")
  function l4ResultRow(k, by, st) {
    const [a, b] = k.split('§');
    const A = by[a], B = by[b];
    if (!A || !B) return '';
    const r = st.res[k];
    const sc = (st.score || {})[k];
    const res = (sc ? `<b>${V40.futTxt(sc)}</b> · ` : '') + (r === 'd' ? 'empate' : (r === 'a' ? 'venceu ' + V40.esc(A.name) : 'venceu ' + V40.esc(B.name)));
    return `<div class="v40-row"><span style="flex:1">${V40.isClassic(A, B) ? `<small class="v40-classic-tag" style="--c1:${A.franchise.c[0]};--c2:${A.franchise.c[1]}">${A.franchise.emoji} clássico</small> ` : ''}${A.icon} ${V40.teamLink(A)} <b>×</b> ${B.icon} ${V40.teamLink(B)}<br><small class="v40-muted">${res}</small></span>${V40.futReplayBtn('l4|' + k, A, B, sc, r)}</div>`;
  }
  // =====================================================================
  // 🔎 v40.8.45 — procurar um confronto (time 1 × time 2). Jogo feito: placar + 📺 rever.
  // Jogo que ainda não aconteceu: data prevista, calculada pelo cronograma da lista (quando cada
  // time entra) e pelo ritmo da Liga. Recalcula sozinha a cada vez que a tela abre — se a lista
  // atrasar ou adiantar, a data muda junto.
  // =====================================================================
  const FKEY = 'l4-filtro';
  function teamEntry(t) {
    if (t.special) { const x = SPECIAL_TEAMS.find(z => 'T:x:' + z.key === t.pid); return x ? x.from : null; }
    let d = '';
    for (const u of t.units) {
      const it = u.it;
      if (it.done) continue;
      let e = null;
      if (u.to != null && Array.isArray(it.epDates)) e = it.epDates[u.to - 1] || null;
      if (!e && Array.isArray(it.epDates) && it.epDates.length) e = it.epDates.filter(Boolean).sort().pop() || null;
      e = e || it.watchEnd || null;
      if (!e) return null;
      if (e > d) d = e;
    }
    return d || V40.today();
  }
  let projMemo = { sig: '', map: null };
  function projectDates(allTeams, nowSet) {
    const st = l4();
    const today = V40.today();
    const entry = {};
    allTeams.forEach(t => { entry[t.pid] = nowSet.has(t.pid) ? today : teamEntry(t); });
    const sig = st.log.length + '|' + today + '|' + allTeams.map(t => t.pid + '@' + entry[t.pid]).join(',');
    if (projMemo.sig === sig) return projMemo.map;
    const J = {};
    allTeams.forEach(t => { J[t.pid] = 0; });
    const played = new Set();
    Object.keys(st.res).forEach(k => { played.add(k); const [a, b] = k.split('§'); if (a in J) J[a]++; if (b in J) J[b]++; });
    const valid = allTeams.filter(t => entry[t.pid]);
    const total = valid.length * (valid.length - 1) / 2;
    let left = 0;
    for (let i = 0; i < valid.length; i++) for (let j = i + 1; j < valid.length; j++) if (!played.has(pairKey(valid[i].pid, valid[j].pid))) left++;
    const fin = V40.finals && V40.finals();
    const ligaEnd = fin ? fin.liga : null;
    const todayDone = st.day && st.day.d === today ? st.day.keys.length : 0;
    const out = {};
    let day = today, guard = 0;
    while (left > 0 && guard++ < 800) {
      const avail = valid.filter(t => entry[t.pid] <= day);
      const rod = Math.max(1, Math.floor(avail.length / 2));
      const daysLeft = ligaEnd && ligaEnd >= day ? V40.daysBetween(day, ligaEnd) + 1 : 1;
      let budget = Math.min(3 * rod, Math.max(rod, Math.ceil(left / daysLeft)));
      if (day === today) budget = Math.max(0, budget - todayDone);
      if (budget > 0 && avail.length >= 2) {
        const cand = [];
        for (let i = 0; i < avail.length; i++) for (let j = i + 1; j < avail.length; j++) {
          const a = avail[i].pid, b = avail[j].pid, k = pairKey(a, b);
          if (played.has(k)) continue;
          cand.push([Math.max(J[a], J[b]) * 100000 + (J[a] + J[b]) * 1000 + ((i * 131 + j * 977) % 997), k, a, b]);
        }
        cand.sort((x, y) => x[0] - y[0]);
        const used = new Set();
        let n = 0;
        for (let pass = 0; pass < 2 && n < budget; pass++) {
          for (const c of cand) {
            if (n >= budget) break;
            if (played.has(c[1])) continue;
            if (pass === 0 && (used.has(c[2]) || used.has(c[3]))) continue;
            played.add(c[1]); used.add(c[2]); used.add(c[3]); J[c[2]]++; J[c[3]]++;
            out[c[1]] = day; n++; left--;
          }
        }
      }
      day = V40.addDays(day, 1);
    }
    projMemo = { sig, map: out };
    return out;
  }
  function l4FinderHtml(teams) {
    let all = [];
    try { all = V40.ligaTeams(true); } catch (e) { all = []; }
    const nowSet = new Set(teams.map(t => t.pid));
    const seen = new Set(all.map(t => t.pid));
    teams.forEach(t => { if (!seen.has(t.pid)) all.push(t); });
    if (all.length < 2) return '';
    const by = {}; all.forEach(t => { by[t.pid] = t; });
    const sel = V40.get(FKEY, { a: '', b: '' }) || { a: '', b: '' };
    // 18/12/2026: nomes repetidos (ex.: Quarteto Fantástico 2005 e 2015) ganham o ano pra dar pra diferenciar
    const cnt = {}; all.forEach(t => { cnt[t.name] = (cnt[t.name] || 0) + 1; });
    const yearOf = t => { for (const u of (t.units || [])) { const m = String((u.it && u.it.text) || '').match(/\((\d{4})\)/); if (m) return m[1]; } const m2 = String(t.base || '').match(/\((\d{4})\)/); return m2 ? m2[1] : ''; };
    const label = t => cnt[t.name] > 1 && yearOf(t) ? `${t.name} (${yearOf(t)})` : t.name;
    const opts = cur => '<option value="">— escolha —</option>' + all.slice().sort((x, y) => label(x).localeCompare(label(y), 'pt')).map(t =>
      `<option value="${V40.esc(t.pid)}" ${t.pid === cur ? 'selected' : ''}>${t.icon} ${V40.esc(label(t))}${nowSet.has(t.pid) ? '' : ' ⏳'}</option>`).join('');
    let res = '';
    if (sel.a && sel.b && sel.a !== sel.b && by[sel.a] && by[sel.b]) {
      const st = l4();
      const k = pairKey(sel.a, sel.b);
      const A = by[sel.a], B = by[sel.b];
      if (st.res[k]) {
        res = l4ResultRow(k, by, st);
      } else {
        let when = '';
        try {
          const nm = nowSet.has(A.pid) && nowSet.has(B.pid) ? nextMatch(teams) : null;
          if (nm && pairKey(nm[0].pid, nm[1].pid) === k && V40.ligaDaily(teams).left > 0) when = '⚽ é o próximo jogo!';
          else {
            const d = projectDates(all, nowSet)[k];
            const fz = V40.finals && V40.finals();
            when = d ? `📅 previsto pra <b>${d === V40.today() ? 'hoje' : V40.fmtBR(d, true)}</b>${fz && d > fz.liga ? '<br><span class="v40-muted">(depois do fim previsto da Liga)</span>' : ''}` : '📅 sem data prevista ainda (depende de quando os times entram na lista)';
          }
        } catch (e) { when = '📅 sem data prevista'; }
        const notIn = [A, B].filter(t => !nowSet.has(t.pid)).map(t => { const e = teamEntry(t); return `${V40.esc(t.name)} entra ${e ? 'em ' + V40.fmtBR(e, true) : 'mais pra frente'}`; });
        res = `<div class="v40-row"><span style="flex:1">${V40.isClassic(A, B) ? `<small class="v40-classic-tag" style="--c1:${A.franchise.c[0]};--c2:${A.franchise.c[1]}">${A.franchise.emoji} clássico</small> ` : ''}${A.icon} ${V40.teamLink(A)} <b>×</b> ${B.icon} ${V40.teamLink(B)}<br><small class="v40-muted">ainda não aconteceu${notIn.length ? ' · ' + notIn.join(' · ') : ''}</small></span><small style="text-align:right;max-width:9.5em;">${when}</small></div>`;
      }
    } else if (sel.a && sel.a === sel.b) res = '<p class="v40-muted">Escolha dois times diferentes.</p>';
    else if ((sel.a && !sel.b) || (sel.b && !sel.a)) {
      // 21/12/2026 (pedido): só um time escolhido → os próximos jogos dele (na ordem prevista) e os últimos resultados
      const pid = sel.a || sel.b, T = by[pid];
      if (T && !nowSet.has(pid)) { const e = teamEntry(T); res = `<p class="v40-muted">⏳ ${V40.esc(T.name)} ainda não entrou na Liga — entra ${e ? 'em ' + V40.fmtBR(e, true) : 'mais pra frente'}. Aí os jogos dele aparecem aqui.</p>`; }
      else if (T) {
        const st = l4(), list = teams.slice(), J = {};
        list.forEach(t => { J[t.pid] = 0; });
        Object.keys(st.res).forEach(k => { const [a, b] = k.split('§'); if (a in J && b in J) { J[a]++; J[b]++; } });
        // fila prevista: a mesma regra do sorteio (quem jogou menos entra primeiro), andando jogo a jogo
        const left = []; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const k = pairKey(list[i].pid, list[j].pid); if (!st.res[k]) left.push([list[i].pid, list[j].pid, (i * 131 + j * 977) % 997]); }
        const mine = left.filter(p => p[0] === pid || p[1] === pid).length;
        const nexts = []; let step = 0;
        const pool = left.slice();
        while (pool.length && nexts.length < 8 && step < 4000) {
          let bi = 0, bs = Infinity;
          for (let i = 0; i < pool.length; i++) { const [a, b, r] = pool[i]; const sc = Math.max(J[a], J[b]) * 100000 + (J[a] + J[b]) * 1000 + r; if (sc < bs) { bs = sc; bi = i; } }
          const [a, b] = pool.splice(bi, 1)[0]; J[a]++; J[b]++; step++;
          if (a === pid || b === pid) nexts.push({ o: a === pid ? b : a, n: step });
        }
        const daily = V40.ligaDaily(teams), per = Math.max(1, daily.size || 1);
        const whenTxt = n => { if (n <= daily.left) return 'hoje'; const d = Math.ceil((n - daily.left) / per); return d === 1 ? 'amanhã' : `em ~${d} dias`; };
        let pos = 0, pts = 0; try { const tb = V40.ligaStandings(teams); const r = tb.find(x => x.pid === pid); if (r) { pos = r.pos; pts = r.P; } } catch (e) {}
        const lastK = st.log.filter(k => k.split('§').includes(pid)).slice(-5).reverse();
        res = `<p style="margin:0 0 6px;">${T.icon} <b>${V40.teamLink(T)}</b>${pos ? ` · <b>${pos}º</b> no Ranking Geral com ${pts} pts` : ''} · faltam <b>${mine}</b> jogo(s)</p>
          ${nexts.length ? `<h4 style="margin:8px 0 4px;">⏭ Próximos jogos (ordem prevista)</h4>${nexts.map((x, i) => { const O = by[x.o]; return O ? `<div class="v40-row"><span style="width:1.8em">${i + 1}.</span><span style="flex:1">${V40.isClassic(T, O) ? '⚡ ' : ''}${O.icon} ${V40.esc(O.name)}</span><small class="v40-muted">${whenTxt(x.n)}</small></div>` : ''; }).join('')}` : '<p class="v40-muted">Já enfrentou todo mundo que está na Liga.</p>'}
          ${lastK.length ? `<h4 style="margin:10px 0 4px;">🗒 Últimos jogos</h4>${lastK.map(k => l4ResultRow(k, by, st)).join('')}` : ''}
          <p class="v40-muted" style="font-size:.72rem;margin:6px 0 0;">A ordem é uma previsão: muda se entrar time novo, se você pular jogo ou escolher outro confronto.</p>`;
      }
    }
    return `<div class="stat-card v40-finder"><h4>🔎 Procurar jogo</h4>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
        <div style="flex:1;min-width:9em;display:flex;flex-direction:column;gap:4px;"><input type="search" class="v40-find-q" data-for="v40FindA" placeholder="🔍 Digite o nome…" autocomplete="off" style="width:100%;box-sizing:border-box;"><select id="v40FindA" style="width:100%;">${opts(sel.a)}</select></div><b>×</b><div style="flex:1;min-width:9em;display:flex;flex-direction:column;gap:4px;"><input type="search" class="v40-find-q" data-for="v40FindB" placeholder="🔍 Digite o nome…" autocomplete="off" style="width:100%;box-sizing:border-box;"><select id="v40FindB" style="width:100%;">${opts(sel.b)}</select></div>
        ${sel.a || sel.b ? '<button id="v40FindClr" title="Limpar">✕</button>' : ''}
      </div>${res ? `<div style="margin-top:8px;">${res}</div>` : ''}
      <p class="v40-muted" style="margin:6px 0 0;font-size:.72rem;">⏳ = ainda não entrou na Liga. A data prevista acompanha o cronograma da lista e o ritmo da Liga: se atrasar ou adiantar algo, ela muda sozinha.</p></div>`;
  }
  function wireFinder(root) {
    const a = root.querySelector('#v40FindA'), b = root.querySelector('#v40FindB'), c = root.querySelector('#v40FindClr');
    const upd = () => { V40.set(FKEY, { a: a.value, b: b.value }); V40.renderLiga(); };
    if (a) a.addEventListener('change', upd);
    if (b) b.addEventListener('change', upd);
    if (c) c.addEventListener('click', () => { V40.set(FKEY, { a: '', b: '' }); V40.renderLiga(); });
    // 🔍 digitar o nome: filtra a lista do menu; se sobrar 1 time só, ele já é escolhido
    const norm = x => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    root.querySelectorAll('.v40-find-q').forEach(q => {
      const sl = root.querySelector('#' + q.dataset.for);
      if (!sl) return;
      const all = [...sl.options].map(o => { const n = norm(o.textContent); return { v: o.value, t: o.textContent, n, c: n.replace(/ /g, '') }; });
      q.addEventListener('input', () => {
        const words = norm(q.value).split(' ').filter(Boolean);
        const cur = sl.value;
        const hit = all.filter(o => !o.v || words.every(w => o.n.includes(w) || o.c.includes(w)));
        sl.innerHTML = hit.map(o => `<option value="${V40.esc(o.v)}">${V40.esc(o.t)}</option>`).join('');
        const real = hit.filter(o => o.v);
        if (words.length && real.length === 1) { sl.value = real[0].v; if (real[0].v !== cur) upd(); }
        else sl.value = hit.some(o => o.v === cur) ? cur : '';
      });
    });
  }
  V40.ligaProjectDates = () => { const t = V40.ligaTeams(); let all = V40.ligaTeams(true); const s = new Set(all.map(x => x.pid)); t.forEach(x => { if (!s.has(x.pid)) all.push(x); }); return projectDates(all, new Set(t.map(x => x.pid))); };
  function l4GamesHtml(teams, prog) {
    const st = l4();
    const by = {};
    teams.forEach(t => { by[t.pid] = t; });
    const daily = V40.ligaDaily(teams);
    const tieTitle = V40.ligaTitleTie(V40.ligaStandings(teams), prog);
    const m = teams.length >= 2 && daily.left > 0 ? nextMatch(teams) : null;
    const last = st.log.slice(-12).reverse().map(k => l4ResultRow(k, by, st)).join('');
    const extraHtml = tieTitle ? `<div class="stat-card v40-champ-card"><h4>🏆 Jogo extra pelo título</h4>
        <p class="v40-muted">O campeonato acabou com ${tieTitle.length} times empatados em tudo na liderança. ${tieTitle.length === 2 ? 'Toque no campeão (sem empate):' : 'Escolha o campeão:'}</p>
        <div class="${tieTitle.length === 2 ? 'v40-l4-match' : 'v40-l4-many'}">${tieTitle.map((t, k) => (k === 1 && tieTitle.length === 2 ? '<div class="v40-vs">VS</div>' : '') + teamCard(t, `data-l4extra="${V40.esc(t.pid)}"`)).join('')}</div></div>` : '';
    let ls = st.lastSim && by[st.lastSim.a] && by[st.lastSim.b] && st.res[st.lastSim.k] ? V40.futBoardHtml(st.lastSim.s, by[st.lastSim.a], by[st.lastSim.b]) : '';
    // 📈 v40.8.28: posição dos dois na tabela depois do jogo
    if (ls) { try { const T = V40.ligaStandings(teams); const p = pid => T.findIndex(t => t.pid === pid) + 1; const pa = p(st.lastSim.a), pb = p(st.lastSim.b); if (pa && pb) ls += `<div class="v40-posnow v40-muted" style="text-align:center;font-size:.75rem;margin:-4px 0 8px;">📈 Na tabela agora: ${V40.esc(by[st.lastSim.a].name)} em ${pa}º · ${V40.esc(by[st.lastSim.b].name)} em ${pb}º</div>`; } catch (e) {} }
    const narr = (st.narr ? `<div class="v40-narr">📣 ${V40.esc(st.narr)}</div>` : '') + ls;
    const pc = daily.pace;
    const dailyBar = daily.unlimited ? `<div class="v40-daily"><span>📅 Jogos de hoje: <b>${daily.done}</b> <small class="v40-muted">· sem limite na lista Doomsday · faltam ${daily.left}</small></span></div>` : `<div class="v40-daily"><span>📅 Jogos de hoje: <b>${daily.done}/${daily.flex ? daily.min : daily.size}</b>${daily.flex ? ` <small class="v40-muted">${daily.minLeft ? 'rodada obrigatória' : '✓ obrigatória feita'} · máximo ${daily.size} (3 rodadas${daily.bank ? ` + 🏦 ${daily.bank} acumulados` : ''})</small>` : (daily.size > daily.rodada ? ` <small class="v40-muted">(${Math.round(daily.size / daily.rodada * 10) / 10} rodadas)</small>` : '')}</span><div class="v40-l4-bar"><i style="width:${Math.min(100, daily.done / (daily.flex ? daily.min : daily.size) * 100)}%"></i></div>${daily.flex && !daily.minLeft ? `<div class="v40-l4-bar" style="margin-top:4px;opacity:.7"><i style="width:${daily.done / daily.size * 100}%"></i></div>` : ''}${pc && pc.end ? `<small class="v40-muted">🎯 Pra acabar até ${V40.fmtBR(pc.ligaEnd || pc.end, true)} (depois vêm as finais): ~${pc.perDay} jogos/dia · faltam ~${pc.remaining} jogos contando os ${pc.projN} times do fim</small>` : ''}</div>`;
    const finished = prog.played >= prog.total;
    return `${extraHtml}
      <div class="stat-card">
        <h4>⚽ Jogo ${Math.min(prog.played + 1, prog.total)} de ${prog.total}</h4>
        ${st.narr ? `<div class="v40-narr">📣 ${V40.esc(st.narr)}</div>` : ''}${finished ? '' : dailyBar}
        ${!m && !finished && teams.length >= 2 && daily.waiting ? `<div class="v40-daydone">⏸️ <b>Todo mundo já se enfrentou!</b><br><span class="v40-muted">Os ${teams.length} times que estão na Liga já jogaram entre si. Os próximos jogos aparecem quando você terminar um filme ou uma temporada nova — aí o time novo entra e joga contra todos.</span></div><button id="v40L4Undo" ${st.log.length ? '' : 'disabled'}>↺ Desfazer último</button>` : ''}
        ${!m && !finished && teams.length >= 2 && !daily.waiting ? `<div class="v40-daydone">✅ <b>${daily.flex ? 'Limite de hoje atingido!' : 'Rodada de hoje completa!'}</b><br><span class="v40-muted">${daily.flex ? `Hoje: ${daily.size} jogos (3 rodadas, o máximo por dia).` : `Limite de hoje: ${daily.size} jogos (1 rodada${daily.size > daily.rodada ? ', ou mais pra acabar junto com a lista' : ''}).`} Volta amanhã.</span></div><button id="v40L4Undo" ${st.log.length ? '' : 'disabled'}>↺ Desfazer último</button>` : ''}
        ${m ? `${V40.isClassic(m[0], m[1]) ? classicBanner(m[0].franchise) : ''}${V40.betBanner ? V40.betBanner('l4', m[0].pid, m[1].pid) : ''}<p class="v40-muted" style="margin-top:-4px;">▶️ Simule o jogo (a nota é a força de cada time), ou decida na mão: toque no vencedor ou no = pra empate.</p>
        <div class="v40-l4-match${V40.isClassic(m[0], m[1]) ? ' classic' : ''}" ${V40.isClassic(m[0], m[1]) ? `style="--c1:${m[0].franchise.c[0]};--c2:${m[0].franchise.c[1]}"` : ''}>
          ${teamCard(m[0], `data-l4="a" data-ta="${V40.esc(m[0].pid)}" data-tb="${V40.esc(m[1].pid)}"`)}
          <button class="v40-l4-draw" data-l4="d" data-ta="${V40.esc(m[0].pid)}" data-tb="${V40.esc(m[1].pid)}">=</button>
          ${teamCard(m[1], `data-l4="b" data-ta="${V40.esc(m[0].pid)}" data-tb="${V40.esc(m[1].pid)}"`)}
        </div>
        <div class="v40-fut-btns">
          <button class="v40-primary" id="v40L4Sim" data-ta="${V40.esc(m[0].pid)}" data-tb="${V40.esc(m[1].pid)}">▶️ Simular jogo</button>
          <button id="v40L4SimQ" data-ta="${V40.esc(m[0].pid)}" data-tb="${V40.esc(m[1].pid)}">⚡ Direto pro resultado</button>
          ${daily.unlimited ? (daily.left > 1 ? `<button class="v40-l4simday" data-n="${daily.left}" data-full="1">⏩ Simular todos os ${daily.left} jogos que faltam</button>` : '') : daily.flex ? `${daily.ahead ? `<button class="v40-l4simday" data-n="${daily.ahead}">🆕 ${V40.esc((daily.aheadNames || []).join(', '))} até igualar os outros — visto hoje (${daily.ahead} jogos)</button>` : ''}${daily.minLeft > 1 ? `<button class="v40-l4simday" data-n="${daily.minLeft}">⏩ Simular a rodada obrigatória (${daily.minLeft} jogos)</button>` : ''}${daily.evenNeed > 0 ? `<button class="v40-l4simday" data-n="${Math.min(daily.evenNeed, daily.left)}">${daily.catchUp ? `🆕 Time atrasado chega a ${daily.evenTo} jogos (${Math.min(daily.evenNeed, daily.left)}` : daily.evenTo ? `⚖️ Igualar: ${daily.evenBelow} time(s) chegam a ${daily.evenTo} jogos (${Math.min(daily.evenNeed, daily.left)}` : `🔁 Terminar a rodada (${Math.min(daily.evenNeed, daily.left)}`} jogos)</button>` : ''}${daily.left > Math.max(daily.minLeft, daily.evenNeed || 0) ? `<button class="v40-l4simday" data-n="${daily.left}" data-full="1">⏩ Simular até o máximo de hoje (${daily.left} jogos)</button>` : ''}` : (daily.left > 1 ? `<button class="v40-l4simday" data-n="${daily.left}" data-full="1">⏩ Simular os ${daily.left} jogos de hoje</button>` : '')}
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button id="v40L4Skip" data-k="${V40.esc(pairKey(m[0].pid, m[1].pid))}">⏭ Pular este jogo</button>
          <button id="v40L4Undo" ${st.log.length ? '' : 'disabled'}>↺ Desfazer último</button>
        </div>${ls ? `<details class="v40-help" style="margin-top:10px;"><summary>⚽ Último jogo (placar e gols)</summary>${ls}</details>` : ''}` : (teams.length < 2 ? '<p>Precisa de pelo menos 2 times em campo.</p>' : !finished ? '' : (V40.ligaTeams(true).length > teams.length ? `<div class="v40-daydone">⏸️ <b>Todo mundo já se enfrentou!</b><br><span class="v40-muted">Os ${teams.length} times que estão na Liga já jogaram entre si. Os próximos jogos aparecem quando você terminar um filme ou uma série nova — o time novo entra e joga contra todos.</span></div><button id="v40L4Undo" ${st.log.length ? '' : 'disabled'}>↺ Desfazer último</button>` : `<p>🎉 Todos os jogos foram disputados! Hora da <button class="v40-link" data-goto="mata">♾️ Copa do Infinito ›</button></p><button id="v40L4Undo" ${st.log.length ? '' : 'disabled'}>↺ Desfazer último</button>`))}
        <div class="v40-l4-bar" style="margin-top:10px;"><i style="width:${prog.played / Math.max(1, prog.total) * 100}%"></i></div>
        <p class="v40-muted">Rodada ${prog.rodada} · ${prog.n} times · cada time enfrenta todos os outros uma vez. Quem jogou menos entra em campo primeiro. Por dia (desde 14/11/2026): 1 rodada obrigatória (metade dos times), podendo jogar até 3 rodadas. Time novo (temporada ou filme que você concluir) entra com 0 pontos e os jogos dele vão aparecendo.</p>
      </div>
      ${l4FinderHtml(teams)}
      ${last ? `<div class="stat-card"><h4>🗒 Últimos resultados</h4>${last}</div>` : ''}`;
  }
  // ---------- 📊 números do campeonato ----------
  V40.ligaStats = function (teams) {
    teams = teams || V40.ligaTeams();
    const st = l4();
    const by = {};
    teams.forEach(t => { by[t.pid] = { t, seq: [] }; });
    let classics = 0;
    const fr = {};
    st.log.forEach(k => {
      const r = st.res[k];
      if (!r) return;
      const [a, b] = k.split('§');
      const A = by[a], B = by[b];
      if (!A || !B) return;
      A.seq.push(r === 'd' ? 'E' : r === 'a' ? 'V' : 'D');
      B.seq.push(r === 'd' ? 'E' : r === 'b' ? 'V' : 'D');
      if (V40.isClassic(A.t, B.t)) {
        classics++;
        const f = A.t.franchise;
        fr[f.id] = fr[f.id] || { f, n: 0, d: 0 };
        fr[f.id].n++; if (r === 'd') fr[f.id].d++;
      }
    });
    const runs = seq => {
      let w = 0, bw = 0, u = 0, bu = 0;
      seq.forEach(x => { w = x === 'V' ? w + 1 : 0; u = x !== 'D' ? u + 1 : 0; bw = Math.max(bw, w); bu = Math.max(bu, u); });
      return { bw, bu };
    };
    const rows = Object.values(by).map(x => Object.assign({ t: x.t }, runs(x.seq), { V: x.seq.filter(c => c === 'V').length, E: x.seq.filter(c => c === 'E').length, D: x.seq.filter(c => c === 'D').length, J: x.seq.length }));
    const top = (key, min) => rows.filter(r => r.J >= (min || 1) && r[key] > 0).sort((p, q) => (q[key] - p[key]) || p.t.name.localeCompare(q.t.name))[0] || null;
    return {
      classics, franchises: Object.values(fr).sort((p, q) => q.n - p.n),
      winStreak: top('bw'), unbeaten: top('bu'), mostWins: top('V'), mostDraws: top('E'), mostLosses: top('D'),
      invictos: rows.filter(r => r.J >= 5 && r.D === 0).map(r => r.t),
      played: st.log.filter(k => st.res[k]).length
    };
  };
  function numbersHtml(teams, table, prog) {
    const S = V40.ligaStats(teams);
    const card = (ic, label, r, val) => `<div class="v40-num"><span class="ic">${ic}</span><div><small>${label}</small><b>${r ? `${r.t.icon} ${V40.esc(r.t.name)}` : '—'}</b>${r ? `<small class="v40-muted">${val(r)}</small>` : ''}</div></div>`;
    // rei de cada franquia: o time da franquia mais bem colocado
    const kings = {};
    table.forEach(t => { if (!t.franchise || t.franchise.id.indexOf('serie:') === 0) return; const id = t.franchise.id; (kings[id] = kings[id] || { f: t.franchise, list: [] }).list.push(t); });
    const kingRows = Object.values(kings).filter(k => k.list.length >= 2).sort((p, q) => p.list[0].pos - q.list[0].pos);
    const champs = V40.get('liga4-campeoes', []);
    return `
      <div class="stat-card"><h4>📊 Números da Liga do Infinito</h4>
        <div class="v40-nums">
          ${card('🔥', 'Maior sequência de vitórias', S.winStreak, r => r.bw + ' seguidas')}
          ${card('🛡️', 'Maior invencibilidade', S.unbeaten, r => r.bu + ' jogos sem perder')}
          ${card('🏅', 'Mais vitórias', S.mostWins, r => r.V + ' vitórias')}
          ${card('🤝', 'Rei do empate', S.mostDraws, r => r.E + ' empates')}
          ${card('🪦', 'Saco de pancadas', S.mostLosses, r => r.D + ' derrotas')}
          <div class="v40-num"><span class="ic">⚡</span><div><small>Clássicos disputados</small><b>${S.classics}</b><small class="v40-muted">${prog.played} jogos no total</small></div></div>
        </div>
        ${S.invictos.length ? `<p class="v40-muted" style="margin:8px 0 0;">🛡️ Invictos (5+ jogos, nenhuma derrota): ${S.invictos.map(t => V40.esc(t.name)).join(' · ')}</p>` : ''}
      </div>
      ${S.franchises.length ? `<div class="stat-card"><h4>⚡ Clássicos por franquia</h4>${S.franchises.map(x => `<div class="v40-row"><span style="flex:1"><small class="v40-classic-tag" style="--c1:${x.f.c[0]};--c2:${x.f.c[1]}">${x.f.emoji}</small> ${V40.esc(x.f.name)}</span><span class="v40-muted">${x.n} jogo(s)${x.d ? ` · ${x.d} empate(s)` : ''}</span></div>`).join('')}</div>` : ''}
      ${kingRows.length ? `<div class="stat-card"><h4>👑 Rei de cada franquia</h4><p class="v40-muted" style="margin-top:-4px;">O mais bem colocado de cada franquia na tabela.</p>${kingRows.map(k => `<div class="v40-row"><span style="flex:1">${k.f.emoji} <b>${V40.esc(k.list[0].name)}</b> <small class="v40-muted">${V40.esc(k.f.name.replace('Clássico ', ''))}</small></span><span class="v40-muted">${k.list[0].pos}º · ${k.list[0].P} pts</span></div>`).join('')}</div>` : ''}
      ${V40.selecaoHtml ? V40.selecaoHtml(table) : ''}
      ${galleryHtml(champs)}`;
  }
  // 🧤 galeria das Manoplas (campeões da Copa do Infinito)
  function galleryHtml(champs) {
    if (!champs.length) return '<div class="stat-card"><h4>🧤 Galeria das Manoplas</h4><p class="v40-muted">Os campeões da Copa do Infinito aparecem aqui, edição por edição.</p></div>';
    const all = V40.ligaTeams();
    return `<div class="stat-card"><h4>🧤 Galeria das Manoplas</h4><div class="v40-gallery">${champs.slice().reverse().map(c => {
      const t = all.find(x => x.pid === c.pid);
      return `<div class="v40-gal">${t && t.poster ? `<img src="${t.poster}" alt="" onerror="this.remove()">` : `<span class="ph">${t ? t.icon : '🏆'}</span>`}<b>${V40.esc(c.name)}</b><small>Edição ${c.n} · ${V40.fmtBR((c.at || '').slice(0, 10), true)}</small></div>`;
    }).join('')}</div></div>`;
  }

  // ---------- 🏆 Copa do Infinito ----------
  // vagas: 8 com até 51 times; cada time a mais abre 1 vaga, até parar em 32.
  // Com 32: fase de grupos (8 grupos de 4, todos contra todos no grupo, pode empatar) → os 2
  // primeiros de cada grupo vão pras oitavas. Com 8 a 31: mata-mata direto; quando não fecha
  // 8/16/32, os melhores colocados passam direto da 1ª fase (como bye).
  const LIB_KEY = 'liga4-liberta';
  // 18/12/2026 (pedido): na Guerras Secretas a Copa do Infinito vai até 64 (a Libertadores do Multiverso)
  // 18/12/2026 (pedido): na Guerras Secretas a Copa do Infinito (a "Libertadores") vai até 64; a tabela de pontos corridos
  // passou a se chamar Liga do Infinito (antes: Liga do Multiverso)
  const LIB_MAX = () => (V40.ligaMainList ? 64 : 32);
  V40.libSlots = n => Math.max(0, Math.min(LIB_MAX(), n <= 51 ? Math.min(8, n) : 8 + (n - 51)));
  const GROUP_NAMES = 'ABCDEFGHIJKLMNOP';
  const GROUP_PAIRS = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
  function koRoundName(size) {
    if (size === 2) return 'Final';
    if (size === 4) return 'Semifinal';
    if (size === 8) return 'Quartas de final';
    if (size === 16) return 'Oitavas de final';
    if (size === 32) return '16-avos de final';
    return 'Fase de ' + size;
  }
  function seedOrderN(size) {
    let order = [1];
    while (order.length < size) { const n = order.length * 2 + 1; order = order.reduce((acc, s) => acc.concat([s, n - s]), []); }
    return order;
  }
  function libGroups(ed) {
    // potes: 1–G, G+1–2G, 2G+1–3G, 3G+1–4G (um de cada pote por grupo) — G = 8 (32 times) ou 16 (64)
    const G = Math.floor(ed.seeds.length / 4);
    return Array.from({ length: G }, (_, g) => [ed.seeds[g], ed.seeds[2 * G - 1 - g], ed.seeds[2 * G + g], ed.seeds[4 * G - 1 - g]]);
  }
  function groupTable(ed, g, members) {
    const rows = members.map((pid, k) => ({ pid, k, J: 0, V: 0, E: 0, D: 0, P: 0, GP: 0, GC: 0, SG: 0, seed: ed.seeds.indexOf(pid) }));
    GROUP_PAIRS.forEach(([x, y], m) => {
      const r = ed.res['g' + g + '_' + m];
      if (!r) return;
      const A = rows[x], B = rows[y];
      A.J++; B.J++;
      const gg = V40.futGoals((ed.score || {})['g' + g + '_' + m], r);
      A.GP += gg[0]; A.GC += gg[1]; B.GP += gg[1]; B.GC += gg[0]; A.SG = A.GP - A.GC; B.SG = B.GP - B.GC;
      if (r === 'd') { A.E++; B.E++; A.P++; B.P++; } else if (r === 'a') { A.V++; B.D++; A.P += 3; } else { B.V++; A.D++; B.P += 3; }
    });
    return rows.sort((a, b) => (b.P - a.P) || (b.V - a.V) || (b.SG - a.SG) || (b.GP - a.GP) || (a.seed - b.seed));
  }
  // resolve tudo a partir dos resultados: lista de jogos {key, a, b, label, phase, w, done, played, draw}
  function libSolve(ed) {
    const res = ed.res || {};
    const out = { games: [], groups: null, champion: null };
    let slots;
    if (ed.format === 'groups') {
      const groups = libGroups(ed);
      out.groups = groups.map((members, g) => {
        GROUP_PAIRS.forEach(([x, y], m) => {
          const key = 'g' + g + '_' + m;
          out.games.push({ key, a: members[x], b: members[y], label: `Grupo ${GROUP_NAMES[g]} · rodada ${Math.floor(m / 2) + 1}`, phase: 'grupos', draw: true, w: res[key] ? (res[key] === 'a' ? members[x] : res[key] === 'b' ? members[y] : null) : undefined, done: !!res[key], played: !!res[key], order: Math.floor(m / 2) * 100 + g * 2 + (m % 2) });
        });
        return { g, members, table: groupTable(ed, g, members) };
      });
      out.games.sort((p, q) => p.order - q.order);
      const groupsDone = out.games.every(x => x.done);
      // 1A×2B, 1C×2D, … (metade de cima) · 1B×2A, 1D×2C, … (metade de baixo): o 1º (grupo A) e o
      // 2º (grupo B) da Liga ficam em lados opostos e só podem se cruzar na final
      const pos = (g, k) => groupsDone ? out.groups[g].table[k].pid : undefined;
      slots = [];
      const G = groups.length, pairs = [];
      for (let i = 0; i < G; i += 2) pairs.push([i, i + 1]);
      for (let i = 0; i < G; i += 2) pairs.push([i + 1, i]);
      pairs.forEach(([g1, g2]) => { slots.push(pos(g1, 0), pos(g2, 1)); });
    } else {
      const N = ed.seeds.length;
      let size = 2; while (size < N) size *= 2;
      slots = seedOrderN(size).map(s => (s <= N ? ed.seeds[s - 1] : null));
    }
    // mata-mata
    let round = [];
    for (let i = 0; i < slots.length; i += 2) round.push([slots[i], slots[i + 1]]);
    let size = slots.length, r = 0;
    let semis = null;
    while (round.length) {
      const winners = [];
      if (round.length === 2) semis = [];
      round.forEach(([a, b], i) => {
        const key = 'k' + r + '_' + i;
        const g = { key, a, b, label: koRoundName(size) + (round.length > 1 ? ` · jogo ${i + 1}` : ''), phase: 'k' + size, size, draw: false, w: undefined, done: false, played: false };
        if (a !== undefined && b !== undefined) {
          if (!a || !b) { g.w = a || b || null; g.done = true; g.bye = true; }
          else if (res[key]) { g.w = res[key] === 'a' ? a : b; g.done = true; g.played = true; }
        }
        out.games.push(g);
        if (round.length === 2) semis.push(g);
        winners.push(g.done ? g.w : undefined);
      });
      if (round.length === 1) {
        const f = out.games[out.games.length - 1]; if (f.done && f.w) out.champion = f.w;
        // 🥉 disputa de 3º lugar entre os perdedores das semifinais (18/12/2026)
        if (semis && semis.length === 2 && semis.every(x => !x.bye)) {
          const loser = x => (x.played && x.a && x.b ? (x.w === x.a ? x.b : x.a) : undefined);
          const t3 = { key: 'third', a: loser(semis[0]), b: loser(semis[1]), label: '🥉 Disputa de 3º lugar', phase: 'third', size: 2, draw: false, w: undefined, done: false, played: false };
          if (t3.a && t3.b && res.third) { t3.w = res.third === 'a' ? t3.a : t3.b; t3.done = true; t3.played = true; }
          out.games.splice(out.games.length - 1, 0, t3);
          out.third = t3.done ? t3.w : null;
        }
        break;
      }
      const next = [];
      for (let i = 0; i < winners.length; i += 2) next.push([winners[i], winners[i + 1]]);
      round = next; size /= 2; r++;
    }
    return out;
  }
  // vice da Copa do Infinito (perdedor da final) — vaga de convidado no Mundial da lista Doomsday
  V40.libVice = function () {
    try {
      const ed = V40.get(LIB_KEY, null); if (!ed) return null;
      const S = libSolve(ed);
      const f = S.games.filter(g => g.phase !== 'third').pop();
      return f && f.done && f.a && f.b ? (f.w === f.a ? f.b : f.a) : null;
    } catch (e) { return null; }
  };
  // ⚽ fontes da aba Artilharia (todos os jogos já disputados de cada campeonato)
  V40.artSources = V40.artSources || [];
  V40.artSources.push(function () {
    const teams = V40.ligaTeams();
    const by = {}; teams.forEach(t => { by[t.pid] = t; });
    const st = l4();
    const lg = (st.log || []).filter((k, i, a) => a.indexOf(k) === i && st.res[k]).map(k => { const [a, b] = k.split('§'); return { id: 'l4|' + k, A: by[a], B: by[b], sc: (st.score || {})[k], r: st.res[k] }; });
    const ed = V40.get(LIB_KEY, null);
    let lib = [];
    if (ed) { try { const S = libSolve(ed); lib = S.games.filter(m => m.played && m.a && m.b).map(m => ({ id: 'lib|' + m.key, A: by[m.a], B: by[m.b], sc: (ed.score || {})[m.key], r: m.w === m.a ? 'a' : m.w === m.b ? 'b' : 'd' })); } catch (e) {} }
    return [
      { key: 'liga', order: 1, title: '🏅 Liga do Infinito', started: lg.length > 0, games: lg },
      { key: 'lib', order: 2, title: `♾️ Copa do Infinito${ed ? ` · edição ${ed.n}` : ''}`, started: !!ed, games: lib },
    ];
  });
  function libHtml(teams, table, prog) {
    const by = {};
    teams.forEach(t => { by[t.pid] = t; });
    const ed = V40.get(LIB_KEY, null);
    const champs = V40.get('liga4-campeoes', []);
    const slotsNow = V40.libSlots(teams.length);
    const nm = pid => pid && by[pid] ? `${by[pid].icon} ${V40.esc(by[pid].name)}` : (pid ? '(saiu)' : (pid === null ? '<i class="v40-muted">passa direto</i>' : '<i class="v40-muted">a definir</i>'));
    const rules = `<details class="v40-help"><summary>📜 Regulamento</summary><ol style="margin:6px 0 0 18px;padding:0;font-size:0.8rem;">
        <li>Pontos corridos, todos contra todos (1 jogo cada). Você escolhe o vencedor de cada jogo ou dá empate.</li>
        <li>Vitória 3 · empate 1 · derrota 0. Desempate: vitórias ▸ saldo de gols ▸ gols marcados ▸ confronto direto ▸ ordem alfabética.</li>
        <li>⚽ Simulação: a nota vira a força do time (média das notas da temporada, ou a nota do filme); quanto maior a diferença, maior a chance de vencer — mas zebra existe. Jogo decidido na mão conta 1×0.</li>
        <li>Cada temporada é um time (partes da mesma temporada juntam). Filme é sempre independente. Só entra o que você concluiu.</li>
        <li>⚡ Clássico: jogo entre títulos da mesma franquia ou temporadas da mesma série.</li>
        <li>Vagas na Copa do Infinito: 8 com até 51 times; cada time novo abre mais 1 vaga, até ${LIB_MAX()}.</li>
        <li>Com ${LIB_MAX() === 64 ? '64 vagas: fase de grupos (16 grupos de 4, pode empatar) e os 2 primeiros de cada grupo vão pros 16-avos. O 1º e o 2º da Liga ficam em lados opostos da chave: só se cruzam na final' : '32 vagas: fase de grupos (8 grupos de 4, pode empatar) e os 2 primeiros de cada grupo vão pras oitavas'}. Com menos: mata-mata direto, e os melhores colocados passam direto da 1ª fase quando a chave não fecha.</li>
        ${V40.ligaMainList ? '<li>Fim da lista: do 1º ao 64º → ♾️ Copa do Infinito · do 65º até o 13º de baixo → 🌐 Copa Nexus · os 12 últimos → 💀 Liga dos Piores. Campeões da Copa do Infinito e da Copa Nexus se enfrentam na 🔁 Recopa (o vencedor é o cabeça de chave nº 1 do Super Mundial).</li>' : ''}
        <li>No mata-mata não tem empate: na simulação, empate vai pra prorrogação e pênaltis.</li>
      </ol></details>`;
    if (!ed) {
      const top = table.slice(0, slotsNow);
      return `<div class="stat-card">
        <h4>♾️ Copa do Infinito — edição ${champs.length + 1}</h4>
        ${slotsNow < 2 ? `<p>Precisa de pelo menos 2 times no campeonato. Agora: ${teams.length}.</p>` : `
        <p class="v40-muted" style="margin-top:-4px;"><b>${slotsNow} vagas</b> (${teams.length} times${slotsNow < LIB_MAX() ? ` · a próxima vaga abre com o ${Math.max(52, teams.length + 1)}º time` : ' · máximo'}) · ${(slotsNow === 32 || slotsNow === 64) ? 'com fase de grupos' : 'mata-mata direto'} · ${prog.played} de ${prog.total} jogos disputados</p>
        ${top.map((t, k) => `<div class="v40-l4row lib"><span class="lpos">${k + 1}º</span><span class="lname">${t.icon} ${V40.esc(t.name)}</span><span></span><span></span><span></span><span></span><span></span><span class="lpts">${t.P}</span></div>`).join('')}
        ${(() => { const f = V40.finals(); const early = f && V40.today() < f.inf1; return `<button class="v40-primary" id="v40LibStart" style="margin-top:10px;width:100%;" ${early ? 'disabled' : ''}>${early ? `🔒 Abre em ${V40.fmtBR(f.inf1, true)}` : '▶️ Começar a Copa do Infinito'}</button>`; })()}
        ${prog.played < prog.total ? `<p class="v40-muted">Ainda faltam ${prog.total - prog.played} jogos dos pontos corridos — o ideal é começar quando acabarem.</p>` : ''}
        ${(() => { try { const pc = V40.ligaPace(teams); return pc.end ? `<p class="v40-muted">📅 Marcada pra <b>${V40.fmtBR(pc.copa1, true)}</b> ${(slotsNow === 32 || slotsNow === 64) ? 'fase de grupos' : '1ª metade dos jogos'} · <b>${V40.fmtBR(pc.copa2, true)}</b> ${slotsNow === 64 ? '16-avos até a final' : slotsNow === 32 ? 'oitavas até a final' : 'até a final'} (no dia seguinte é o 🌀 Super Mundial).</p>` : ''; } catch (e) { return ''; } })()}`}
        ${V40.finalsHtml('inf')}
        ${rules}
      </div>${champs.length ? galleryHtml(champs) : ''}`;
    }
    const S = libSolve(ed);
    const cur = S.games.find(g => !g.done && g.a && g.b);
    let stage = '';
    if (S.champion) {
      stage = `<div class="stat-card v40-ko-champ"><div class="v40-champ-crown">👑</div><div class="v40-muted">CAMPEÃO DA COPA DO INFINITO · EDIÇÃO ${ed.n} · CONQUISTOU A MANOPLA 🧤</div><div class="v40-big">${nm(S.champion)}</div><div class="v40-muted">${V40.fmtBR((ed.finishedAt || V40.today()).slice(0, 10), true)}</div></div>`;
    }
    if (ed.lastSim && ed.res[ed.lastSim.key]) {
      const lg = S.games.find(g => g.key === ed.lastSim.key);
      if (lg && by[lg.a] && by[lg.b]) stage = `<div class="stat-card"><h4>⚽ Último jogo · ${lg.label}</h4><div class="v40-narr">📣 ${V40.esc(V40.futNarr(ed.lastSim.s, by[lg.a], by[lg.b]))}</div>${V40.futBoardHtml(ed.lastSim.s, by[lg.a], by[lg.b])}</div>` + (S.champion ? stage : '');
      else if (!S.champion) stage = '';
    } else if (!S.champion) stage = '';
    if (cur) {
      const A = by[cur.a] || { name: '(saiu)', icon: '❔' }, B = by[cur.b] || { name: '(saiu)', icon: '❔' };
      const cl = V40.isClassic(by[cur.a], by[cur.b]);
      stage += `<div class="stat-card"><h4>⚔️ ${cur.label}</h4>${cl ? classicBanner(A.franchise) : ''}
        <p class="v40-muted" style="margin-top:-4px;">${cur.draw ? 'Fase de grupos: simule ou toque no vencedor (= pra empate).' : 'Mata-mata não tem empate: simule (prorrogação e pênaltis se precisar) ou toque no vencedor.'}</p>
        <div class="v40-l4-match${cl ? ' classic' : ''}" ${cl ? `style="--c1:${A.franchise.c[0]};--c2:${A.franchise.c[1]}"` : ''}>
          ${teamCard(A, `data-lib="${cur.key}" data-side="a"`)}
          ${cur.draw ? `<button class="v40-l4-draw" data-lib="${cur.key}" data-side="d">=</button>` : '<div class="v40-vs">VS</div>'}
          ${teamCard(B, `data-lib="${cur.key}" data-side="b"`)}
        </div>
        <div class="v40-fut-btns"><button class="v40-primary" id="v40LibSim">▶️ Simular jogo</button><button id="v40LibSimQ">⚡ Direto pro resultado</button><button id="v40LibSimPhase">⏩ Simular ${cur.phase === 'grupos' ? 'a fase de grupos' : 'a fase'} inteira</button></div></div>`;
    }
    const seedTag = pid => { const k = ed.seeds.indexOf(pid); return k >= 0 ? `<small class="v40-muted">${k + 1}º</small> ` : ''; };
    const groupsHtml = S.groups ? `<div class="stat-card"><h4>🗂 Fase de grupos</h4><div class="v40-gt-wrap">${S.groups.map(gr => V40.groupTableHtml('Grupo ' + GROUP_NAMES[gr.g], gr.table, nm, k => k < 2)).join('')}</div>
        <p class="v40-muted" style="margin:6px 0 0;">Cada time joga 3 vezes no grupo. Os 2 primeiros de cada grupo (em destaque) vão pro mata-mata.</p></div>` : '';
    const koGames = S.games.filter(g => g.phase !== 'grupos');
    const phases = [...new Set(koGames.map(g => g.phase))];
    const bracket = phases.map(ph => {
      const gs = koGames.filter(g => g.phase === ph);
      return `<div class="v40-ko-round"><div class="v40-ko-rname">${gs[0].phase === 'third' ? '🥉 3º lugar' : koRoundName(gs[0].size)}</div>${gs.map(m => `
        <div class="v40-ko-m">${(ed.score || {})[m.key] || (m.played && m.a && m.b) ? `<small class="v40-fut-sc">${(ed.score || {})[m.key] ? V40.futTxt(ed.score[m.key]) : ''} ${by[m.a] && by[m.b] ? V40.futReplayBtn('lib|' + m.key, by[m.a], by[m.b], (ed.score || {})[m.key], m.w === m.a ? 'a' : m.w === m.b ? 'b' : 'd') : ''}</small>` : ''}<span class="${m.done && m.w && m.w === m.a ? 'win' : (m.played ? 'lose' : '')}">${m.a === undefined ? '<i class="v40-muted">a definir</i>' : seedTag(m.a) + nm(m.a)}</span>
        <span class="${m.done && m.w && m.w === m.b ? 'win' : (m.played ? 'lose' : '')}">${m.b === undefined ? '<i class="v40-muted">a definir</i>' : seedTag(m.b) + nm(m.b)}</span></div>`).join('')}</div>`;
    }).join('');
    return `${stage}${groupsHtml}
      ${S.champion ? galleryHtml(V40.get('liga4-campeoes', [])) : ''}
      <div class="stat-card"><h4>🗂 Mata-mata — edição ${ed.n} (${ed.seeds.length} times)</h4><div class="v40-ko-bracket">${bracket}</div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button id="v40LibUndo" ${(ed.log || []).length ? '' : 'disabled'}>↺ Desfazer último jogo</button>
          <button id="v40LibReset" class="v40-danger">🔄 Recomeçar</button>
          ${S.champion ? '<button id="v40LibNew">▶️ Nova edição</button>' : ''}
        </div>${rules}</div>`;
  }
  function libSyncChampion(ed) {
    const S = libSolve(ed);
    const list = V40.get('liga4-campeoes', []).filter(c => c.created !== ed.created);
    if (S.champion) {
      if (!ed.champion) {
        ed.finishedAt = new Date().toISOString();
        V40.confetti(true); V40.sound('trophy');
        const t0 = V40.ligaTeams().find(x => x.pid === S.champion);
        V40.logEvent('ko-champion', { name: t0 ? t0.name : S.champion });
      }
      ed.champion = S.champion;
      const t = V40.ligaTeams().find(x => x.pid === S.champion);
      list.push({ n: ed.n, pid: S.champion, name: t ? t.name : S.champion, at: ed.finishedAt, created: ed.created });
    } else { ed.champion = null; delete ed.finishedAt; }
    V40.set('liga4-campeoes', list);
  }
  function libPick(key, side, sim, quiet) {
    if (!quiet && !V40.guard()) return;
    const ed = V40.get(LIB_KEY, null);
    if (!ed) return;
    ed.res = ed.res || {}; ed.log = ed.log || []; ed.score = ed.score || {};
    if (sim) { side = sim.w; ed.score[key] = V40.futPack(sim); ed.lastSim = { key, s: sim }; }
    else { delete ed.score[key]; ed.lastSim = null; }
    ed.res[key] = side; ed.log.push(key);
    libSyncChampion(ed);
    if (!ed.champion && !quiet) V40.sound('tick');
    V40.set(LIB_KEY, ed);
    if (!quiet) V40.renderLiga();
  }
  // ⚽ simula o jogo atual da Copa do Infinito (ou a fase inteira)
  async function libSim(all, btn, noWatch) {
    if (!V40.guard()) return;
    const teams = V40.ligaTeams();
    const byP = {}; teams.forEach(t => { byP[t.pid] = t; });
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Escalando os times…'; }
    let ed = V40.get(LIB_KEY, null);
    if (!ed) return;
    const first = libSolve(ed).games.find(g => !g.done && g.a && g.b);
    if (!first) return;
    let n = 0, guardN = 0, lastOne = null;
    while (guardN++ < 200) {
      ed = V40.get(LIB_KEY, null);
      const cur = libSolve(ed).games.find(g => !g.done && g.a && g.b);
      if (!cur || (n > 0 && (!all || cur.phase !== first.phase))) break;
      const A = byP[cur.a], B = byP[cur.b];
      const [la, lb] = await V40.futPrepare(cur.a, V40.teamCastDesc(A), cur.b, V40.teamCastDesc(B));
      const sm = V40.futSim(A ? V40.teamStrength(A) : null, B ? V40.teamStrength(B) : null, !cur.draw, la, lb);
      libPick(cur.key, null, sm, true);
      V40.futStore('lib|' + cur.key, sm, cur.a, cur.b);
      lastOne = { sm, A, B };
      n++;
    }
    V40.sound('tick');
    if (n > 1) V40.toast(`⚽ ${n} jogos simulados.`);
    V40.renderLiga();
    if (!all && !noWatch && lastOne && lastOne.A && lastOne.B) V40.futWatch(lastOne.sm, lastOne.A, lastOne.B);
  }
  function libUndo() {
    const ed = V40.get(LIB_KEY, null);
    if (!ed || !(ed.log || []).length) return;
    const kk = ed.log.pop();
    delete ed.res[kk];
    if (ed.score) delete ed.score[kk];
    ed.lastSim = null;
    libSyncChampion(ed);
    V40.set(LIB_KEY, ed);
    V40.renderLiga();
  }
  function wireL4(el) {
    el.querySelectorAll('[data-l4]').forEach(b => b.addEventListener('click', async () => {
      // escolhido na mão: gera um jogo com esse resultado (placar + gols), não só "venceu X"
      if (!V40.guard()) return;
      const ta = b.dataset.ta, tb = b.dataset.tb, r = b.dataset.l4;
      let sm = null;
      try {
        const teams = V40.ligaTeams();
        const A = teams.find(x => x.pid === ta), B = teams.find(x => x.pid === tb);
        if (A && B) {
          el.querySelectorAll('[data-l4]').forEach(x => { x.disabled = true; });
          const [la, lb] = await V40.futPrepare(A.pid, V40.teamCastDesc(A), B.pid, V40.teamCastDesc(B));
          sm = V40.futSimAs(V40.teamStrength(A), V40.teamStrength(B), false, la, lb, r);
        }
      } catch (e) { sm = null; }
      if (sm) l4Result(ta, tb, null, sm, false, true); else l4Result(ta, tb, r, null, false, true);
    }));
    el.querySelectorAll('[data-l4extra]').forEach(b => b.addEventListener('click', () => {
      if (!V40.guard()) return;
      const tie = V40.ligaTitleTie(V40.ligaStandings(), V40.ligaProgress());
      if (!tie) return;
      const st = l4();
      st.extra = { pids: tie.map(t => t.pid), w: b.dataset.l4extra, at: new Date().toISOString() };
      V40.set(L4_KEY, st);
      V40.confetti(true); V40.sound('trophy');
      V40.toast('🏆 Campeão da Liga do Infinito decidido no jogo extra!');
      V40.renderLiga();
    }));
    // ⚽ simula: escala os personagens de cada time e joga
    const simMatch = async (A, B, ko) => {
      // elenco com tempo máximo: se a internet engasgar, o jogo sai sem esperar (não trava a simulação)
      let la = [], lb = [];
      try { [la, lb] = await Promise.race([V40.futPrepare(A.pid, V40.teamCastDesc(A), B.pid, V40.teamCastDesc(B)), new Promise(r => setTimeout(() => r([[], []]), 6000))]) || [[], []]; } catch (e) {}
      return V40.futSim(V40.teamStrength(A), V40.teamStrength(B), ko, la, lb);
    };
    V40._simMatch = simMatch;
    const busy = btn => { btn.disabled = true; btn.textContent = '⏳ Escalando os times…'; };
    [['v40L4Sim', true], ['v40L4SimQ', false]].forEach(([id, watch]) => {
      const sim1 = document.getElementById(id);
      if (sim1) sim1.addEventListener('click', async () => {
        if (!V40.guard()) return;
        const teams = V40.ligaTeams();
        const A = teams.find(x => x.pid === sim1.dataset.ta), B = teams.find(x => x.pid === sim1.dataset.tb);
        if (!A || !B) { V40.toast('⚠️ Time não encontrado — recarregando a Liga'); V40.renderLiga(); return; }
        busy(sim1);
        try {
          const sm = await simMatch(A, B, false);
          l4Result(A.pid, B.pid, null, sm);
          if (!l4().res[pairKey(A.pid, B.pid)]) throw new Error('o resultado não ficou salvo');
          if (watch) V40.futWatch(sm, A, B);
        } catch (e) {
          console.error(e);
          V40.toast('⚠️ Não deu pra simular: ' + (e && e.message || e));
          try { V40.renderLiga(); } catch (e2) {}
        }
      });
    });
    document.querySelectorAll('.v40-l4simday').forEach(simD => simD.addEventListener('click', async () => {
      if (!V40.guard()) return;
      const teams = V40.ligaTeams();
      const target = +simD.dataset.n || 0;
      busy(simD);
      let n = 0, guardN = 0;
      let err = null;
      let tgt = target;
      while (guardN++ < 5000) {
        if (n >= tgt) { if (!simD.dataset.full) break; const L = V40.ligaDaily(teams).left; if (L <= 0) break; tgt = n + L; }
        if (n % 20 === 0 && V40.ligaDaily(teams).left <= 0) break;
        const m = nextMatch(teams);
        if (!m) break;
        try { l4Result(m[0].pid, m[1].pid, null, await simMatch(m[0], m[1], false), true); }
        catch (e) { err = e; console.error(e); break; }
        n++;
        simD.textContent = `⏳ ${n} de ${tgt} jogos…`;
      }
      if (err) V40.toast('⚠️ Parou num jogo com erro: ' + (err && err.message || err));
      V40.sound('tick');
      const lim = V40.ligaDaily();
      if (lim.flex ? (lim.done >= lim.min && lim.done - n < lim.min) : lim.left === 0) { V40.set('liga4-rodadas-cheias', (V40.get('liga4-rodadas-cheias', 0) || 0) + 1); try { checkAchievements(); } catch (e) {} }
      V40.toast(`⚽ ${n} jogo(s) simulado(s)! Veja os placares em "Últimos resultados".`);
      V40.renderLiga();
    }));
    try { wireFinder(el); } catch (e) {}
    const sk = document.getElementById('v40L4Skip');
    if (sk) sk.addEventListener('click', () => { skipped.add(sk.dataset.k); V40.renderLiga(); });
    const un = document.getElementById('v40L4Undo');
    if (un) un.addEventListener('click', l4Undo);
    el.querySelectorAll('[data-lib]').forEach(b => b.addEventListener('click', async () => {
      if (!V40.guard()) return;
      const key = b.dataset.lib, side = b.dataset.side;
      let sm = null;
      try {
        const ed = V40.get(LIB_KEY, null);
        const g = ed && libSolve(ed).games.find(x => x.key === key);
        const byP = {}; V40.ligaTeams().forEach(t => { byP[t.pid] = t; });
        const A = g && byP[g.a], B = g && byP[g.b];
        if (A && B && (side === 'a' || side === 'b' || side === 'd')) {
          el.querySelectorAll('[data-lib]').forEach(x => { x.disabled = true; });
          const [la, lb] = await V40.futPrepare(g.a, V40.teamCastDesc(A), g.b, V40.teamCastDesc(B));
          sm = V40.futSimAs(V40.teamStrength(A), V40.teamStrength(B), !g.draw, la, lb, side);
          if (sm) V40.futStore('lib|' + key, sm, g.a, g.b);
        }
      } catch (e) { sm = null; }
      libPick(key, sm ? null : side, sm, false);
    }));
    const ls = document.getElementById('v40LibStart');
    if (ls) ls.addEventListener('click', () => {
      if (!V40.guard()) return;
      const fz = V40.finals(); if (fz && V40.today() < fz.inf1) { V40.toast(`🔒 A Copa do Infinito está marcada pra ${V40.fmtBR(fz.inf1, true)}.`); return; }
      const prog = V40.ligaProgress();
      if (prog.played < prog.total && !confirm(`Ainda faltam ${prog.total - prog.played} jogos dos pontos corridos. Começar a Copa do Infinito com a tabela de agora mesmo assim?`)) return;
      const table = V40.ligaStandings();
      const n = V40.libSlots(table.length);
      V40.set(LIB_KEY, { n: V40.get('liga4-campeoes', []).length + 1, created: new Date().toISOString(), seeds: table.slice(0, n).map(t => t.pid), format: (n === 32 || n === 64) ? 'groups' : 'ko', res: {}, log: [], champion: null });
      V40.renderLiga();
    });
    const lsim = document.getElementById('v40LibSim'); if (lsim) lsim.addEventListener('click', () => libSim(false, lsim));
    const lsq = document.getElementById('v40LibSimQ'); if (lsq) lsq.addEventListener('click', () => libSim(false, lsq, true));
    const lsp = document.getElementById('v40LibSimPhase'); if (lsp) lsp.addEventListener('click', () => libSim(true, lsp));
    const lu = document.getElementById('v40LibUndo'); if (lu) lu.addEventListener('click', libUndo);
    const lr = document.getElementById('v40LibReset');
    if (lr) lr.addEventListener('click', () => {
      const ed = V40.get(LIB_KEY, null);
      if (ed && (ed.log || []).length && !confirm('Recomeçar a Copa do Infinito do zero? Os jogos já decididos nela se perdem.')) return;
      if (ed) V40.set('liga4-campeoes', V40.get('liga4-campeoes', []).filter(c => c.created !== ed.created));
      V40.set(LIB_KEY, null); V40.renderLiga();
    });
    const ln = document.getElementById('v40LibNew'); if (ln) ln.addEventListener('click', () => { V40.set(LIB_KEY, null); V40.renderLiga(); });
  }

  // ---------- render da aba ----------
  V40.renderLiga = function () {
    const el = document.getElementById('tabLiga');
    if (!el) return;
    const all = V40.participants();
    const teams = V40.ligaTeams();
    const table = V40.ligaStandings(teams);
    const prog = V40.ligaProgress(teams);
    const heroRows = V40.heroLeague();
    const hist = recordHistory(V40.leagueTable(all), heroRows);
    const hist4 = recordL4History(table, prog.rodada);
    const tabs = [['titulos', V40.ligaMainList ? '📈 Ranking Geral' : '📋 Tabela'], ['jogos', '⚽ Jogos'], ['mata', '♾️ Copa do Infinito'], ['eps', '📺 Episódios'], ['mundial', '🌀 Super Mundial'], ['numeros', '📊 Números'], ['herois', '🦸 Heróis'], ['fases', '🗂 Por fase'], ['duelo', '🥊 Duelo'], ['historico', '📈 Histórico'], ['artilharia', '⚽ Artilharia'], ['copas', '🏟 Copas extras'], ['recap', '🎬 Retrospectiva'], ['bet', '🎰 Multiverso Bet']];
    // 18/12/2026: competições do fim da lista (Copa Nexus, Liga dos Piores, Recopa) vêm de v40-fimlista.js
    const extra = (V40.ligaExtraTabs || []);
    extra.forEach(x => tabs.push([x.key, x.label]));
    const ex = extra.find(x => x.key === V40.ligaTab);
    let body = '';
    if (ex) { try { body = ex.html(); } catch (e) { console.error(e); body = '<div class="stat-card"><p>⚠️ ' + V40.esc(e.message) + '</p></div>'; } }
    else if (V40.ligaTab === 'titulos') body = l4TableHtml(table, prog, hist4);
    else if (V40.ligaTab === 'jogos') body = l4GamesHtml(teams, prog);
    else if (V40.ligaTab === 'herois') body = heroesHtml(heroRows, hist);
    else if (V40.ligaTab === 'mata') body = libHtml(teams, table, prog);
    else if (V40.ligaTab === 'numeros') body = numbersHtml(teams, table, prog);
    else if (V40.ligaTab === 'eps') body = V40.epsLeagueHtml ? V40.epsLeagueHtml() : '';
    else if (V40.ligaTab === 'mundial') body = V40.mundialHtml ? V40.mundialHtml() : '';
    else if (V40.ligaTab === 'fases') body = phasesHtml(all);
    else if (V40.ligaTab === 'duelo') body = duelHtml(all);
    else if (V40.ligaTab === 'artilharia') body = V40.artHtml ? V40.artHtml() : '';
    else if (V40.ligaTab === 'copas') body = V40.copasHtml ? V40.copasHtml() : '';
    else if (V40.ligaTab === 'recap') body = recapHtml(teams, table, prog);
    else if (V40.ligaTab === 'bet') body = V40.betHtml ? V40.betHtml() : '';
    else body = historyHtml(heroRows, hist);
    el.innerHTML = `
      <h2 class="v40-page-title">🥇 Liga do Infinito</h2>
      <p class="v40-muted" style="margin-top:-6px;">Rodada <b>${prog.rodada}</b> · ${prog.n} times · ${prog.played}/${prog.total} jogos · vitória 3, empate 1, derrota 0</p>
      ${(() => {
        // v40.8.36: abas compactadas em 5 grupos; o grupo aberto mostra as dele embaixo
        const GROUPS = [['liga', '🏅 Liga', ['titulos', 'jogos']], ...(V40.ligaMainList ? [['bet', '🎰 Bet', ['bet']]] : []), ['copas', '🏆 Copas', ['mata'].filter(x => !(V40.ligaHideTabs || []).includes(x)).concat(extra.map(x => x.key), ['mundial', 'copas'])], ['eps', '📺 Episódios', ['eps']], ['nums', '📊 Números', ['artilharia', 'numeros', 'historico']], ['mais', '➕ Mais', ['herois', 'fases', 'duelo']], ['recap', '🎬 Retrospectiva', ['recap']]];
        const lab = Object.fromEntries(tabs);
        const cur = GROUPS.find(g => g[2].includes(V40.ligaTab)) || GROUPS[0];
        V40.set('liga-last-' + cur[0], V40.ligaTab);   // cada grupo lembra a última aba aberta
        const last = g => { const t = V40.get('liga-last-' + g[0], null); return g[2].includes(t) ? t : g[2][0]; };
        return `<div class="v40-subtabs v40-tabgroups">${GROUPS.map(g => `<button data-liga="${last(g)}" data-grp="${g[0]}" class="${g === cur ? 'on' : ''}">${g[1]}</button>`).join('')}</div>
          ${cur[2].length > 1 ? `<div class="v40-subtabs v40-tabsub">${cur[2].map(k => `<button data-liga="${k}" class="${V40.ligaTab === k ? 'on' : ''}">${lab[k] || k}</button>`).join('')}</div>` : ''}`;
      })()}
      <div id="v40LigaBody">${body}</div>`;
    el.querySelectorAll('[data-liga]').forEach(b => b.addEventListener('click', () => {
      V40.ligaTab = b.dataset.liga; V40.set('liga-tab', V40.ligaTab); V40.renderLiga();
    }));
    wireLiga(el, all, table, heroRows);
    wireL4(el);
    if (V40.ligaTab === 'eps' && V40.wireEps) V40.wireEps(el);
    if (V40.ligaTab === 'mundial' && V40.wireMundial) V40.wireMundial(el);
    if (ex && ex.wire) { try { ex.wire(el); V40.wireArt && V40.wireArt(el); } catch (e) { console.error(e); } }
    if (V40.ligaTab === 'recap') { try { wireRecap(el); } catch (e) {} }
    if (V40.ligaTab === 'artilharia' && V40.wireArt) V40.wireArt(el);
    if (V40.ligaTab === 'copas' && V40.wireCopas) { V40.wireCopas(el); V40.wireArt && V40.wireArt(el); }
    if (V40.ligaTab === 'bet' && V40.wireBet) V40.wireBet(el);
    ensureTabReloadBtn('tabLiga');
  };

  // ---------- 📋 títulos ----------
  function zoneOf(p, maxPos) {
    if (p.zone === 'direto') return 'champ';
    if (p.zone === 'rep') return 'g';
    if (maxPos >= 12 && p.pos === maxPos) return 'z';
    return '';
  }
  function tiesHtml(table) {
    const ties = V40.pendingTies(table);
    if (!ties.length) return '';
    return `<div class="stat-card v40-warn">⚖️ <b>Empate valendo vaga</b><br>${ties.map((t, k) => `${t.members.length} títulos empatados em tudo disputam ${t.cuts.map(c => c === V40.LIGA_DIRECT ? 'vaga direta no mata-mata' : 'vaga na repescagem').join(' e ')}. <button class="v40-link" data-tiefix="${k}">Decidir ›</button>`).join('<br>')}</div>`;
  }
  function titlesHtml(all, table, hist) {
    if (!table.length) return '<div class="stat-card"><p>Nenhum título com nota ainda. Dê nota a um filme ou série e ele estreia na tabela.</p></div>';
    const prev = prevSnapshot(hist);
    const maxPos = table[table.length - 1].pos;
    const champs = table.filter(p => p.pos === 1);
    const unrated = all.filter(p => !(p.rating > 0)).sort((a, b) => a.order - b.order);
    let lastPos = null;
    const rows = table.map(p => {
      const showPos = p.pos !== lastPos; lastPos = p.pos;
      const z = zoneOf(p, maxPos);
      return `<div class="v40-lrow ${z}${showPos ? ' first' : ''}" data-pid="${p.pid}">
        <span class="lpos">${showPos ? p.pos + 'º' : ''}</span>
        <span class="lname">${p.pos === 1 ? '👑 ' : ''}${p.icon} ${V40.esc(p.name)}${p.inProgress ? ' <small class="v40-prog">em andamento</small>' : ''} ${moveHtml(prev && prev.titles[p.pid], p.pos)}</span>
        <span class="lpts">${V40.fmt1(p.pts)}</span>
        <span class="lrat">${V40.fmt1(p.rating)}</span>
      </div>`;
    }).join('');
    return `
      ${tiesHtml(table)}
      <div class="stat-card v40-champ-card">
        <div class="v40-champ-crown">🏆</div>
        <div><b>${champs.length === 1 ? 'Líder' : champs.length + ' líderes empatados'}</b> com ${V40.fmt1(champs[0].pts)} pontos</div>
        <div class="v40-muted">${champs.slice(0, 6).map(p => V40.esc(p.name)).join(' · ')}${champs.length > 6 ? ' …' : ''}</div>
        <button class="v40-link" data-goto="mata">🏆 Quem é o verdadeiro 10? Ver o mata-mata ›</button>
      </div>
      <div class="stat-card">
        <h4>📋 Classificação — pontos corridos</h4>
        <div class="v40-lrow head"><span class="lpos">#</span><span class="lname">TÍTULO</span><span class="lpts">PTS</span><span class="lrat">NOTA</span></div>
        ${rows}
        <div class="v40-legend">
          <span><i class="zc"></i>1º e 2º: direto pro mata-mata</span><span><i class="zg"></i>3º ao 10º: repescagem</span>${maxPos >= 12 ? '<span><i class="zz"></i>Lanterna</span>' : ''}
        </div>
        <p class="v40-muted" style="margin:6px 0 0;">Desempate: ⭐ favorito ▸ consistência (% de episódios com nota 9+; filme conta como 1 episódio) ▸ você decide, se o empate valer vaga. Só títulos concluídos ocupam vaga. ▲▼ = posições desde a rodada anterior.</p>
      </div>
      <div class="stat-card">
        <button class="v40-collapse" data-toggle="v40Unrated">🕓 Ainda não estrearam (sem nota): ${unrated.length} ▾</button>
        <div id="v40Unrated" hidden>${unrated.map(p => `<div class="v40-lrow"><span class="lpos"></span><span class="lname">${p.icon} ${V40.esc(p.name)}</span><span class="lpts">—</span><span class="lrat"></span></div>`).join('')}</div>
      </div>
      <button class="big-action v40-share-btn" id="v40ShareLiga">📤 Compartilhar a tabela como imagem</button>`;
  }

  // ---------- 🦸 heróis ----------
  V40.heroWhich = V40.get('hero-which', 'geral');
  function heroesHtml(heroRows, hist) {
    const which = V40.heroWhich;
    const ranked = V40.heroTable(heroRows, which);
    const prev = prevSnapshot(hist);
    const withAny = heroRows.filter(r => r.all.length);
    const scorer = withAny.slice().sort((a, b) => (b.tens - a.tens) || (b.pts - a.pts))[0];
    const defense = withAny.filter(r => r.all.length >= 2).sort((a, b) => (b.min - a.min) || (b.all.length - a.all.length))[0];
    const none = heroRows.filter(r => !ranked.some(x => x.r === r));
    const label = { filmes: '🎬 Só filmes', series: '📺 Só séries', geral: '⭐ Geral' };
    const rows = ranked.map(x => `
      <div class="v40-hrow" data-hero="${x.r.g.id}">
        <span class="lpos">${x.pos}º</span>
        <span class="lname">${x.pos === 1 ? '👑 ' : ''}${x.r.g.emoji} ${V40.esc(x.r.g.label)} ${which === 'geral' ? moveHtml(prev && prev.heroes[x.r.g.id], x.pos) : ''}</span>
        <span class="lnum">${x.n}</span>
        <span class="lpts">${V40.fmt1(x.pts)}</span>
        <span class="lrat">${V40.fmt1(x.val)}</span>
      </div>`).join('');
    return `
      <div class="v40-grid2">
        <div class="stat-card v40-mini">
          <h4>⚽ Artilheiro</h4>
          ${scorer ? `<div class="v40-big">${scorer.g.emoji} ${V40.esc(scorer.g.label)}</div><div class="v40-muted">${scorer.tens} título(s) nota 10 · ${V40.fmt1(scorer.pts)} pts</div>` : '<div class="v40-muted">—</div>'}
        </div>
        <div class="stat-card v40-mini">
          <h4>🧱 Melhor defesa</h4>
          ${defense ? `<div class="v40-big">${defense.g.emoji} ${V40.esc(defense.g.label)}</div><div class="v40-muted">pior nota dele: ${V40.fmt1(defense.min)} (${defense.all.length} títulos)</div>` : '<div class="v40-muted">precisa de 2+ títulos</div>'}
        </div>
      </div>
      <div class="v40-subtabs small">${['geral', 'filmes', 'series'].map(k => `<button data-hw="${k}" class="${which === k ? 'on' : ''}">${label[k]}</button>`).join('')}</div>
      <div class="stat-card">
        <h4>${label[which]} — média de nota</h4>
        <div class="v40-hrow head"><span class="lpos">#</span><span class="lname">HERÓI / GRUPO (toque pro cartão)</span><span class="lnum">TÍT.</span><span class="lpts">PTS</span><span class="lrat">MÉDIA</span></div>
        ${rows || '<p class="v40-muted">Ninguém com nota nessa tabela ainda.</p>'}
        <p class="v40-muted" style="margin:8px 0 0;">${which === 'geral' ? 'Geral = média da média dos filmes com a média das séries (ou a única que existir). ' : ''}Empate na média: desempata por pontos e depois por nº de títulos. Os episódios de What If…? T1/T2 jogam como um título só (sem herói).</p>
      </div>
      ${none.length ? `<div class="stat-card"><button class="v40-collapse" data-toggle="v40HeroNone">Sem título com nota nessa tabela: ${none.length} ▾</button><div id="v40HeroNone" hidden class="v40-muted">${none.map(r => `${r.g.emoji} ${V40.esc(r.g.label)}`).join(' · ')}</div></div>` : ''}`;
  }

  // ---------- 🗂 por fase ----------
  V40.ligaPhase = V40.get('liga-phase', null);
  function phasesHtml(all) {
    const phases = PHASE_ORDER.filter(ph => all.some(p => p.phase === ph));
    if (!V40.ligaPhase || !phases.includes(V40.ligaPhase)) V40.ligaPhase = phases[0];
    const list = V40.leagueTable(all.filter(p => p.phase === V40.ligaPhase));
    const total = all.filter(p => p.phase === V40.ligaPhase).length;
    const champs = list.filter(p => p.pos === 1);
    const summary = phases.map(ph => {
      const t = V40.leagueTable(all.filter(p => p.phase === ph));
      const avg = t.length ? t.reduce((s, p) => s + p.rating, 0) / t.length : null;
      return { ph, avg, n: t.length, champ: t.filter(p => p.pos === 1) };
    });
    return `
      <div class="stat-card">
        <h4>🗂 Campeonato por fase</h4>
        <select id="v40PhaseSel" class="v40-select">${phases.map(ph => `<option value="${V40.esc(ph)}" ${ph === V40.ligaPhase ? 'selected' : ''}>${V40.esc(ph)}</option>`).join('')}</select>
        <p class="v40-muted">${list.length}/${total} títulos com nota nessa fase${champs.length ? ` · campeão: ${champs.map(p => V40.esc(p.name)).join(', ')}` : ''}</p>
        <div class="v40-lrow head"><span class="lpos">#</span><span class="lname">TÍTULO</span><span class="lpts">PTS</span><span class="lrat">NOTA</span></div>
        ${list.map(p => `<div class="v40-lrow ${p.pos === 1 ? 'champ' : ''}"><span class="lpos">${p.pos}º</span><span class="lname">${p.icon} ${V40.esc(p.name)}</span><span class="lpts">${V40.fmt1(p.pts)}</span><span class="lrat">${V40.fmt1(p.rating)}</span></div>`).join('') || '<p class="v40-muted">Nada com nota nessa fase ainda.</p>'}
      </div>
      <div class="stat-card">
        <h4>🏁 Resumo das fases</h4>
        ${summary.map(s => `<div class="v40-phase-sum"><span>${V40.esc(s.ph.length > 34 ? s.ph.slice(0, 32) + '…' : s.ph)}</span><b>${s.avg != null ? V40.fmt1(s.avg) : '—'}</b><small>${s.n} c/ nota</small></div>`).join('')}
      </div>`;
  }

  // ---------- 🥊 duelo ----------
  V40.duelA = null; V40.duelB = null;
  function duelHtml(all) {
    const opts = all.slice().sort((a, b) => a.order - b.order);
    const optHtml = sel => opts.map(p => `<option value="${p.pid}" ${sel === p.pid ? 'selected' : ''}>${p.icon} ${V40.esc(p.name)}${p.rating > 0 ? ' — ' + V40.fmt1(p.rating) : ''}</option>`).join('');
    if (!V40.duelA) { const t = V40.leagueTable(all); V40.duelA = t[0] ? t[0].pid : opts[0].pid; V40.duelB = t[1] ? t[1].pid : opts[1].pid; }
    return `<div class="stat-card">
      <h4>🥊 Duelo entre dois títulos</h4>
      <select id="v40DuelA" class="v40-select">${optHtml(V40.duelA)}</select>
      <div class="v40-vs">VS</div>
      <select id="v40DuelB" class="v40-select">${optHtml(V40.duelB)}</select>
      <div id="v40DuelOut">${duelResultHtml(all, V40.duelA, V40.duelB)}</div>
    </div>`;
  }
  function durationMin(p) {
    return p.items.reduce((s, it) => {
      const k = simpleKind(it);
      if (k === 'serie') return s + (extractEpsCount(it.text) || 1) * perEpisodeMinutes(it);
      if (isShortItem(it.text)) return s + 20;
      return s + 130;
    }, 0);
  }
  function duelResultHtml(all, a, b) {
    const pa = all.find(p => p.pid === a), pb = all.find(p => p.pid === b);
    if (!pa || !pb) return '';
    if (pa === pb) return '<p class="v40-muted">Escolha dois títulos diferentes.</p>';
    const table = V40.leagueTable(all);
    const posOf = p => { const x = table.find(t => t.pid === p.pid); return x ? x.pos : null; };
    const heroes = p => (p.heroes || []).map(g => g.emoji + ' ' + g.label).join(', ') || '—';
    const rows = [
      ['⭐ Nota', pa.rating > 0 ? V40.fmt1(pa.rating) : '—', pb.rating > 0 ? V40.fmt1(pb.rating) : '—', (pa.rating || 0) - (pb.rating || 0)],
      ['🏅 Pontos', V40.fmt1(pa.pts), V40.fmt1(pb.pts), pa.pts - pb.pts],
      ['📋 Posição', posOf(pa) ? posOf(pa) + 'º' : '—', posOf(pb) ? posOf(pb) + 'º' : '—', (posOf(pb) || 999) - (posOf(pa) || 999)],
      ['⏱ Duração', Math.round(durationMin(pa) / 60 * 10) / 10 + 'h', Math.round(durationMin(pb) / 60 * 10) / 10 + 'h', 0],
      ['🦸 Herói', heroes(pa), heroes(pb), 0],
      ['🗓 Visto em', pa.completedAt ? V40.fmtBR(pa.completedAt, true) : (pa.done ? 'antes da lista' : 'ainda não'), pb.completedAt ? V40.fmtBR(pb.completedAt, true) : (pb.done ? 'antes da lista' : 'ainda não'), 0]
    ];
    const score = rows.slice(0, 3).reduce((s, r) => s + Math.sign(r[3]), 0);
    let verdict;
    if (!(pa.rating > 0) && !(pb.rating > 0)) verdict = 'Nenhum dos dois tem nota ainda — duelo adiado ⏳';
    else if (score > 0) verdict = `🏆 ${V40.esc(pa.name)} vence o duelo`;
    else if (score < 0) verdict = `🏆 ${V40.esc(pb.name)} vence o duelo`;
    else verdict = '🤝 Empate técnico — só o mata-mata resolve';
    return `<table class="v40-duel"><tr><th></th><th>${V40.esc(pa.name)}</th><th>${V40.esc(pb.name)}</th></tr>
      ${rows.map(r => `<tr><td>${r[0]}</td><td class="${r[3] > 0 ? 'win' : ''}">${V40.esc(String(r[1]))}</td><td class="${r[3] < 0 ? 'win' : ''}">${V40.esc(String(r[2]))}</td></tr>`).join('')}
    </table><div class="v40-verdict">${verdict}</div>`;
  }
  V40.openDuel = function (pid) {
    V40.duelA = pid;
    const t = V40.leagueTable();
    const other = t.find(p => p.pid !== pid);
    V40.duelB = other ? other.pid : null;
    V40.ligaTab = 'duelo'; V40.set('liga-tab', 'duelo');
    closeModal();
    switchTab('tabLiga');
  };

  // ---------- 📈 histórico ----------
  V40.histHero = V40.get('hist-hero', null);
  function historyHtml(heroRows, hist) {
    const ranked = V40.heroTable(heroRows, 'geral');
    if (!V40.histHero && ranked[0]) V40.histHero = ranked[0].r.g.id;
    const g = HERO_GROUPS.find(x => x.id === V40.histHero);
    const pts = hist.filter(h => h.heroes && h.heroes[V40.histHero] != null).map(h => ({ r: h.r, pos: h.heroes[V40.histHero] }));
    // maiores subidas desde o primeiro registro
    const first = hist[0], last = hist[hist.length - 1];
    let movers = [];
    if (first && last && first !== last) {
      movers = Object.keys(last.heroes).map(id => ({ id, d: (first.heroes[id] || last.heroes[id]) - last.heroes[id] }))
        .filter(m => m.d !== 0).sort((a, b) => b.d - a.d);
    }
    const name = id => { const x = HERO_GROUPS.find(h => h.id === id); return x ? x.emoji + ' ' + V40.esc(x.label) : id; };
    return `<div class="stat-card">
        <h4>📈 Histórico de posições (Geral)</h4>
        <select id="v40HistSel" class="v40-select">${ranked.map(x => `<option value="${x.r.g.id}" ${x.r.g.id === V40.histHero ? 'selected' : ''}>${x.r.g.emoji} ${V40.esc(x.r.g.label)}</option>`).join('')}</select>
        ${pts.length >= 2 ? posChartSvg(pts) : `<p class="v40-muted">O gráfico aparece depois de pelo menos 2 rodadas registradas${g ? ' com ' + V40.esc(g.label) + ' na tabela' : ''}. Cada título concluído com nota = 1 rodada.</p>`}
      </div>
      <div class="stat-card">
        <h4>🚀 Quem mais subiu / caiu</h4>
        ${movers.length ? movers.slice(0, 5).map(m => `<div class="v40-row">${name(m.id)} <span class="hmove up">▲${m.d}</span></div>`).join('') + movers.slice(-3).reverse().filter(m => m.d < 0).map(m => `<div class="v40-row">${name(m.id)} <span class="hmove down">▼${-m.d}</span></div>`).join('') : '<p class="v40-muted">Ainda sem movimento registrado — a partir de agora cada rodada fica guardada.</p>'}
        <p class="v40-muted">Registro começou na rodada ${first ? first.r : '—'} (${first ? V40.fmtBR(first.d, true) : ''}).</p>
      </div>`;
  }
  function posChartSvg(pts) {
    const W = 320, H = 150, pad = 26;
    const maxPos = Math.max.apply(null, pts.map(p => p.pos).concat([3]));
    const minR = pts[0].r, maxR = pts[pts.length - 1].r;
    const x = r => pad + (maxR === minR ? 0 : (r - minR) / (maxR - minR)) * (W - pad * 2);
    const y = pos => pad / 2 + (pos - 1) / Math.max(1, maxPos - 1) * (H - pad * 1.5);
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.r).toFixed(1)},${y(p.pos).toFixed(1)}`).join(' ');
    const dots = pts.map(p => `<circle cx="${x(p.r).toFixed(1)}" cy="${y(p.pos).toFixed(1)}" r="3.2"><title>Rodada ${p.r}: ${p.pos}º</title></circle>`).join('');
    return `<svg class="v40-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Posição por rodada">
      <text x="2" y="${y(1) + 4}" class="ax">1º</text><text x="2" y="${y(maxPos) + 4}" class="ax">${maxPos}º</text>
      <line x1="${pad}" x2="${W - pad}" y1="${y(1)}" y2="${y(1)}" class="grid"/>
      <path d="${path}" class="line"/>${dots}
      <text x="${pad}" y="${H - 2}" class="ax">rod. ${minR}</text><text x="${W - pad}" y="${H - 2}" class="ax" text-anchor="end">rod. ${maxR}</text>
    </svg>`;
  }

  // ---------- 🏆 mata-mata (regulamento v40.3) ----------
  // 1º e 2º (entre os concluídos) vão direto pra semifinal. 3º ao 10º jogam a repescagem:
  //   1ª fase: 3×10 · 6×7 (lado A) e 4×9 · 5×8 (lado B) → final da repescagem de cada lado.
  // Semifinais: 1º × vencedor B e 2º × vencedor A. Depois a final: o campeão é o Verdadeiro 10.
  // Guardamos só a classificação do início (seeds) e os seus palpites; o resto é recalculado.
  const KO_KEY = 'liga-edicao';
  const MATCHES = [
    { a: { s: 3 }, b: { s: 10 }, phase: 'rep1', label: 'Repescagem · lado A' },
    { a: { s: 6 }, b: { s: 7 }, phase: 'rep1', label: 'Repescagem · lado A' },
    { a: { s: 4 }, b: { s: 9 }, phase: 'rep1', label: 'Repescagem · lado B' },
    { a: { s: 5 }, b: { s: 8 }, phase: 'rep1', label: 'Repescagem · lado B' },
    { a: { m: 0 }, b: { m: 1 }, phase: 'rep2', label: 'Final da repescagem · vaga A' },
    { a: { m: 2 }, b: { m: 3 }, phase: 'rep2', label: 'Final da repescagem · vaga B' },
    { a: { s: 1 }, b: { m: 5 }, phase: 'semi', label: 'Semifinal 1' },
    { a: { s: 2 }, b: { m: 4 }, phase: 'semi', label: 'Semifinal 2' },
    { a: { m: 6 }, b: { m: 7 }, phase: 'final', label: 'Final' }
  ];
  const PHASES = [['rep1', 'Repescagem — 1ª fase'], ['rep2', 'Repescagem — final'], ['semi', 'Semifinais'], ['final', 'Final']];
  function currentSeeds(table) {
    const done = (table || V40.leagueTable()).filter(p => p.done && p.seed && p.seed <= V40.LIGA_REP_END);
    const seeds = [];
    done.forEach(p => { seeds[p.seed - 1] = p.pid; });
    return seeds;
  }
  // resolve a chave: cada jogo vira {a, b, w, ready, done}; undefined = ainda não definido
  function solve(ed) {
    const picks = {};
    (ed.picks || []).forEach(x => { picks[x.i] = x.side; });
    const res = [];
    const side = src => {
      if (src.s) return ed.seeds[src.s - 1] || null;
      const m = res[src.m];
      return m.done ? m.w : undefined;
    };
    MATCHES.forEach((def, i) => {
      const a = side(def.a), b = side(def.b);
      const m = { i, def, a, b, w: undefined, done: false, bye: false, played: false };
      if (a !== undefined && b !== undefined) {
        if (!a || !b) { m.w = a || b || null; m.done = true; m.bye = true; }
        else if (picks[i]) { m.w = picks[i] === 'a' ? a : b; m.done = true; m.played = true; }
      }
      res.push(m);
    });
    return res;
  }
  V40.ligaEdition = function () { return V40.get(KO_KEY, null); };
  // último Verdadeiro 10 (edições novas; se ainda não teve, o do mata-mata antigo)
  V40.lastTrue10 = function () {
    const l4c = V40.get('liga4-campeoes', []);
    if (l4c.length) return l4c[l4c.length - 1].name;
    const list = V40.get('liga-campeoes', []);
    if (list.length) return list[list.length - 1].name;
    const ko = V40.get('knockout', null);
    if (ko && ko.champion) { const p = V40.participants().find(x => x.pid === ko.champion); return p ? p.name : null; }
    return null;
  };
  V40.newEdition = function () {
    const table = V40.leagueTable();
    const seeds = currentSeeds(table);
    const editions = V40.get('liga-campeoes', []);
    const ed = { n: editions.length + 1, created: new Date().toISOString(), seeds, picks: [], champion: null };
    V40.set(KO_KEY, ed);
    return ed;
  };
  function koPick(i, s) {
    if (!V40.guard()) return;
    const ed = V40.ligaEdition();
    if (!ed) return;
    ed.picks.push({ i, side: s });
    const res = solve(ed);
    const fin = res[res.length - 1];
    if (fin.done && fin.w && !ed.champion) {
      ed.champion = fin.w;
      ed.finishedAt = new Date().toISOString();
      const list = V40.get('liga-campeoes', []);
      const p = V40.participants().find(x => x.pid === fin.w);
      list.push({ n: ed.n, pid: fin.w, name: p ? p.name : fin.w, rating: p ? p.rating : null, at: ed.finishedAt, created: ed.created });
      V40.set('liga-campeoes', list);
      V40.confetti(true); V40.sound('trophy');
      V40.logEvent('ko-champion', { name: p ? p.name : fin.w });
    } else V40.sound('tick');
    V40.set(KO_KEY, ed);
    V40.renderLiga();
  }
  function koUndo() {
    const ed = V40.ligaEdition();
    if (!ed || !ed.picks.length) return;
    ed.picks.pop();
    if (ed.champion) {
      V40.set('liga-campeoes', V40.get('liga-campeoes', []).filter(c => c.created !== ed.created));
      ed.champion = null; delete ed.finishedAt;
    }
    V40.set(KO_KEY, ed);
    V40.renderLiga();
  }
  function knockoutHtml(all) {
    const table = V40.leagueTable(all);
    const byPid = {};
    all.forEach(p => { byPid[p.pid] = p; });
    const tbl = {};
    table.forEach(p => { tbl[p.pid] = p; });
    const nm = pid => pid && byPid[pid] ? `${byPid[pid].icon} ${V40.esc(byPid[pid].name)}` : (pid ? '(saiu da lista)' : '<i class="v40-muted">—</i>');
    const seedTag = (ed, pid) => { const k = ed.seeds.indexOf(pid); return k >= 0 ? `<small class="v40-muted">${k + 1}º</small> ` : ''; };
    const ties = V40.pendingTies(table);
    const seedsNow = currentSeeds(table);
    const ed = V40.ligaEdition();
    const doneCount = table.filter(p => p.done).length;
    const rules = `<details class="v40-help"><summary>📜 Regulamento</summary>
      <ol style="margin:6px 0 0 18px;padding:0;font-size:0.8rem;">
        <li>Pontos corridos: a pontuação é a nota exata.</li>
        <li>Desempate: ⭐ favorito ▸ consistência (% de episódios com nota 9+; filme conta como 1 episódio) ▸ você decide num duelo, se o empate valer vaga.</li>
        <li>Só títulos concluídos ocupam vaga. 1º e 2º vão direto pras semifinais.</li>
        <li>3º ao 10º jogam a repescagem: 3×10 e 6×7 (lado A), 4×9 e 5×8 (lado B). Cada lado dá 1 vaga.</li>
        <li>Semifinais: 1º × vencedor B e 2º × vencedor A. O campeão da final é o 👑 Verdadeiro 10.</li>
        <li>A chave usa a classificação do dia em que a edição começa.</li>
      </ol></details>`;
    if (!ed) {
      const list = seedsNow.map((pid, k) => `<div class="v40-lrow ${k < V40.LIGA_DIRECT ? 'champ' : 'g'}"><span class="lpos">${k + 1}º</span><span class="lname">${nm(pid)}</span><span class="lpts">${tbl[pid] ? V40.fmt1(tbl[pid].pts) : ''}</span><span class="lrat">${k < V40.LIGA_DIRECT ? 'direto' : 'repesc.'}</span></div>`).join('');
      return `${tiesHtml(table)}
        <div class="stat-card">
          <h4>🏆 Mata-mata — edição ${V40.get('liga-campeoes', []).length + 1}</h4>
          ${doneCount < 2 ? `<p>Precisa de pelo menos 2 títulos concluídos com nota. Agora: ${doneCount}.</p>` : `
          <p class="v40-muted" style="margin-top:-4px;">Classificados pela tabela de agora:</p>
          ${list}
          <button class="v40-primary" id="v40EdStart" style="margin-top:10px;width:100%;" ${ties.length ? 'disabled' : ''}>▶️ Começar a edição</button>
          ${ties.length ? '<p class="v40-muted">Decida o empate acima antes de começar.</p>' : ''}`}
          ${rules}
        </div>`;
    }
    const res = solve(ed);
    const cur = res.find(m => !m.done && m.a && m.b);
    const changed = seedsNow.join('|') !== ed.seeds.join('|');
    let stage = '';
    if (ed.champion) {
      const c = byPid[ed.champion];
      stage = `<div class="stat-card v40-ko-champ">
        <div class="v40-champ-crown">👑</div>
        <div class="v40-muted">O VERDADEIRO 10 · EDIÇÃO ${ed.n}</div>
        <div class="v40-big">${nm(ed.champion)}</div>
        ${c ? `<div class="v40-muted">nota ${V40.fmt1(c.rating)} · ${seedTag(ed, ed.champion).replace(/<[^>]+>/g, '')}na tabela · campeão em ${V40.fmtBR((ed.finishedAt || V40.today()).slice(0, 10), true)}</div>` : ''}
      </div>`;
    } else if (cur) {
      const pa = byPid[cur.a], pb = byPid[cur.b];
      const card = (p, s, pid) => `<button class="v40-ko-pick" data-kopick="${cur.i}" data-side="${s}">
          ${p && V40.posterUrl && V40.posterUrl(p.items[0], 'w185') ? `<img class="v40-ko-img" src="${V40.posterUrl(p.items[0], 'w185')}" alt="">` : `<span class="ico">${p ? p.icon : '❔'}</span>`}
          <span class="nm">${p ? V40.esc(p.name) : '(saiu)'}</span>
          <span class="v40-muted">${ed.seeds.indexOf(pid) + 1}º na tabela${p ? ' · nota ' + V40.fmt1(p.rating) : ''}</span>
        </button>`;
      stage = `<div class="stat-card">
        <h4>⚔️ ${cur.def.label}</h4>
        <p class="v40-muted" style="margin-top:-4px;">Qual dos dois é <b>mais 10</b>? Toque no vencedor.</p>
        <div class="v40-ko-match">${card(pa, 'a', cur.a)}<div class="v40-vs">VS</div>${card(pb, 'b', cur.b)}</div>
      </div>`;
    }
    const bracket = PHASES.map(([ph, name]) => {
      const ms = res.filter(m => m.def.phase === ph);
      return `<div class="v40-ko-round"><div class="v40-ko-rname">${name}</div>${ms.map(m => `
        <div class="v40-ko-m" title="${V40.esc(m.def.label)}">
          <span class="${m.done && m.w && m.w === m.a ? 'win' : (m.played ? 'lose' : '')}">${m.a === undefined ? '<i class="v40-muted">a definir</i>' : seedTag(ed, m.a) + nm(m.a)}</span>
          <span class="${m.done && m.w && m.w === m.b ? 'win' : (m.played ? 'lose' : '')}">${m.b === undefined ? '<i class="v40-muted">a definir</i>' : seedTag(ed, m.b) + nm(m.b)}</span>
        </div>`).join('')}</div>`;
    }).join('');
    return `
      ${changed && !ed.champion ? `<div class="stat-card v40-warn">📋 A classificação mudou desde que esta edição começou. <button class="v40-link" id="v40EdReset2">Recomeçar com a tabela de agora ›</button></div>` : ''}
      ${stage}
      <div class="stat-card">
        <h4>🗂 Chave — edição ${ed.n}</h4>
        <div class="v40-ko-bracket">${bracket}</div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button id="v40KoUndo" ${ed.picks.length ? '' : 'disabled'}>↺ Desfazer último jogo</button>
          <button id="v40EdReset" class="v40-danger">🔄 Recomeçar</button>
          ${ed.champion ? '<button id="v40EdNew">▶️ Nova edição</button>' : ''}
        </div>
        ${rules}
      </div>`;
  }

  // ---------- imagem pra compartilhar ----------
  V40.shareLigaImage = function () {
    const table = V40.ligaStandings().map(t => Object.assign({}, t, { pts: t.P, rating: t.J }));
    const heroes = V40.heroTable(V40.heroLeague(), 'geral').slice(0, 5);
    const W = 1080, H = 1350;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#15141b'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < W; x += 24) for (let y = 0; y < H; y += 24) ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = '#b6332c'; ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = '#efe4c8';
    ctx.font = 'bold 76px Bangers, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LIGA DO INFINITO 🥇', W / 2, 120);
    ctx.font = '600 34px "Baloo 2", sans-serif';
    ctx.fillStyle = '#d9a441';
    ctx.fillText(`Rodada ${V40.ligaProgress().rodada} · ${V40.fmtBR(V40.today(), true)}`, W / 2, 175);
    ctx.textAlign = 'left';
    let y = 250;
    ctx.font = 'bold 30px "Baloo 2", sans-serif';
    ctx.fillStyle = '#9a927e';
    ctx.fillText('#', 70, y); ctx.fillText('TIME', 150, y); ctx.textAlign = 'right'; ctx.fillText('PTS', 900, y); ctx.fillText('J', 1010, y); ctx.textAlign = 'left';
    y += 20;
    let lastPos = null;
    table.slice(0, 12).forEach(p => {
      y += 58;
      if (p.pos === 1) { ctx.fillStyle = 'rgba(217,164,65,0.16)'; ctx.fillRect(50, y - 42, W - 100, 56); }
      ctx.fillStyle = p.pos === 1 ? '#d9a441' : '#efe4c8';
      ctx.font = 'bold 34px "JetBrains Mono", monospace';
      if (p.pos !== lastPos) ctx.fillText(p.pos + 'º', 66, y);
      lastPos = p.pos;
      ctx.font = '600 34px "Baloo 2", sans-serif';
      let name = (p.pos === 1 ? '👑 ' : '') + p.name;
      while (ctx.measureText(name).width > 680 && name.length > 4) name = name.slice(0, -2);
      if (name !== (p.pos === 1 ? '👑 ' : '') + p.name) name += '…';
      ctx.fillText(name, 150, y);
      ctx.textAlign = 'right';
      ctx.font = 'bold 34px "JetBrains Mono", monospace';
      ctx.fillText(String(p.pts), 900, y);
      ctx.fillStyle = '#9a927e';
      ctx.fillText(String(p.rating), 1010, y);
      ctx.textAlign = 'left';
    });
    y += 90;
    ctx.fillStyle = '#d9a441';
    ctx.font = 'bold 46px Bangers, Impact, sans-serif';
    ctx.fillText('TOP 5 HERÓIS (GERAL)', 66, y);
    heroes.forEach(x => {
      y += 56;
      ctx.fillStyle = '#efe4c8';
      ctx.font = '600 34px "Baloo 2", sans-serif';
      ctx.fillText(`${x.pos}º  ${x.r.g.emoji} ${x.r.g.label}`, 66, y);
      ctx.textAlign = 'right';
      ctx.font = 'bold 34px "JetBrains Mono", monospace';
      ctx.fillStyle = '#d9a441';
      ctx.fillText(V40.fmt1(x.val), 1010, y);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#9a927e';
    ctx.font = '500 26px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Cronologia UCM — watchlist', W / 2, H - 40);
    cv.toBlob(async blob => {
      if (!blob) { V40.toast('❌ Não deu pra gerar a imagem'); return; }
      const file = new File([blob], 'liga-ucm.png', { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Liga do Infinito' });
          return;
        }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'liga-ucm.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      V40.toast('🖼️ Imagem salva!');
    }, 'image/png');
  };

  // ---------- 🦸 cartão do herói ----------
  V40.openHeroCard = function (id) {
    const g = HERO_GROUPS.find(x => x.id === id);
    if (!g) return;
    const rows = V40.heroLeague();
    const r = rows.find(x => x.g.id === id);
    const posIn = which => { const t = V40.heroTable(rows, which); const x = t.find(y => y.r.g.id === id); return x ? x.pos + 'º/' + t.length : '—'; };
    // títulos do herói (com e sem nota)
    const mine = items.filter(it => simpleKind(it) !== 'jogo' && heroGroupsOf(it).some(h => h.id === id));
    const seen = mine.filter(it => it.done).length;
    const rated = r.all.slice().sort((a, b) => b.rating - a.rating);
    const best = rated[0], worst = rated[rated.length - 1];
    const hist = V40.get('liga-history', []).filter(h => h.heroes && h.heroes[id] != null).map(h => ({ r: h.r, pos: h.heroes[id] }));
    V40.modal(`
      <div class="v40-hero-card">
        <div class="v40-hero-emoji">${g.emoji}</div>
        <h3 style="text-align:center;margin-bottom:2px;">${V40.esc(g.label)}</h3>
        ${g._origLabel && g._origLabel !== g.label ? `<p class="v40-muted" style="text-align:center;margin:0;">(${V40.esc(g._origLabel)})</p>` : ''}
        <div class="v40-hero-stats">
          <div><b>${r.avgGeral != null ? V40.fmt1(r.avgGeral) : '—'}</b><small>GERAL · ${posIn('geral')}</small></div>
          <div><b>${r.avgFilmes != null ? V40.fmt1(r.avgFilmes) : '—'}</b><small>FILMES · ${posIn('filmes')}</small></div>
          <div><b>${r.avgSeries != null ? V40.fmt1(r.avgSeries) : '—'}</b><small>SÉRIES · ${posIn('series')}</small></div>
          <div><b>${seen}/${mine.length}</b><small>VISTOS</small></div>
          <div><b>${V40.fmt1(r.pts)}</b><small>PONTOS</small></div>
          <div><b>${r.tens}</b><small>NOTAS 10</small></div>
        </div>
        ${best ? `<p>🏆 Melhor: <b>${V40.esc(best.name)}</b> (${V40.fmt1(best.rating)})${worst && worst !== best ? `<br>📉 Pior: <b>${V40.esc(worst.name)}</b> (${V40.fmt1(worst.rating)})` : ''}</p>` : '<p class="v40-muted">Nenhum título dele com nota ainda.</p>'}
        ${hist.length >= 2 ? '<p class="v40-muted" style="margin-bottom:0;">Posição na Geral por rodada:</p>' + posChartSvg(hist) : ''}
        <div class="v40-hero-list">${mine.map(it => {
          const er = V40.effRating(it);
          return `<div class="v40-row"><span style="flex:1">${it.done ? '✅' : (V40.inProgress(it) ? '▶️' : '⬜')} ${V40.esc(V40.cleanName(it))}</span><b>${er > 0 ? V40.fmt1(er) : '—'}</b></div>`;
        }).join('')}</div>
        <button id="v40HeroGoList" class="v40-primary" style="width:100%;margin-top:10px;">Ver na lista</button>
      </div>`);
    document.getElementById('v40HeroGoList').addEventListener('click', () => {
      closeModal(); switchTabSilent('tabLista'); setHeroFilter(id);
    });
  };

  // ---------- eventos ----------
  function wireLiga(el, all) {
    el.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      const t = document.getElementById(b.dataset.toggle);
      if (t) t.hidden = !t.hidden;
    }));
    el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => {
      V40.ligaTab = b.dataset.goto; V40.set('liga-tab', V40.ligaTab); V40.renderLiga();
    }));
    el.querySelectorAll('[data-hw]').forEach(b => b.addEventListener('click', () => {
      V40.heroWhich = b.dataset.hw; V40.set('hero-which', V40.heroWhich); V40.renderLiga();
    }));
    el.querySelectorAll('.v40-hrow[data-hero]').forEach(r => r.addEventListener('click', () => V40.openHeroCard(r.dataset.hero)));
    el.querySelectorAll('.v40-lrow[data-pid]').forEach(r => r.addEventListener('click', () => {
      V40.duelA = r.dataset.pid; V40.duelB = null;
      const t = V40.leagueTable();
      const other = t.find(p => p.pid !== r.dataset.pid);
      V40.duelB = other ? other.pid : null;
      V40.ligaTab = 'duelo'; V40.set('liga-tab', 'duelo'); V40.renderLiga();
    }));
    const share = document.getElementById('v40ShareLiga');
    if (share) share.addEventListener('click', V40.shareLigaImage);
    const ps = document.getElementById('v40PhaseSel');
    if (ps) ps.addEventListener('change', () => { V40.ligaPhase = ps.value; V40.set('liga-phase', ps.value); V40.renderLiga(); });
    const da = document.getElementById('v40DuelA'), db = document.getElementById('v40DuelB');
    const upd = () => { V40.duelA = da.value; V40.duelB = db.value; document.getElementById('v40DuelOut').innerHTML = duelResultHtml(all, da.value, db.value); };
    if (da) { da.addEventListener('change', upd); db.addEventListener('change', upd); }
    const hs = document.getElementById('v40HistSel');
    if (hs) hs.addEventListener('change', () => { V40.histHero = hs.value; V40.set('hist-hero', hs.value); V40.renderLiga(); });
    el.querySelectorAll('[data-kopick]').forEach(b => b.addEventListener('click', () => koPick(+b.dataset.kopick, b.dataset.side)));
    el.querySelectorAll('[data-tiefix]').forEach(b => b.addEventListener('click', () => {
      const t = V40.pendingTies()[+b.dataset.tiefix];
      if (t) V40.openTieResolver(t);
    }));
    const undo = document.getElementById('v40KoUndo');
    if (undo) undo.addEventListener('click', koUndo);
    const start = document.getElementById('v40EdStart');
    if (start) start.addEventListener('click', () => { if (!V40.guard()) return; V40.newEdition(); V40.renderLiga(); });
    const reset = () => {
      const ed = V40.ligaEdition();
      if (ed && ed.picks.length && !confirm('Recomeçar a edição do zero com a tabela de agora? Os jogos já decididos nela se perdem.')) return;
      if (ed && ed.champion) V40.set('liga-campeoes', V40.get('liga-campeoes', []).filter(c => c.created !== ed.created));
      V40.set(KO_KEY, null); V40.renderLiga();
    };
    const r1 = document.getElementById('v40EdReset'); if (r1) r1.addEventListener('click', reset);
    const r2 = document.getElementById('v40EdReset2'); if (r2) r2.addEventListener('click', reset);
    const nw = document.getElementById('v40EdNew');
    if (nw) nw.addEventListener('click', () => { V40.set(KO_KEY, null); V40.renderLiga(); });
  }

  // =====================================================================
  // v40.8.43 — mudou a nota de um título? os jogos dele na Liga voltam pra simular de novo
  //   (pedido em 01/12/2026). Vale pras 2 listas, cada uma com a sua liga.
  // =====================================================================
  const RSNAP = 'rate-snap';
  const rateSig = it => JSON.stringify([typeof it.rating === 'number' ? it.rating : 0, Array.isArray(it.epRatings) ? it.epRatings : null].concat(it.plus || it.favorite ? [!!it.plus, !!it.favorite] : []));
  const curSigs = () => { const o = {}; (typeof items !== 'undefined' ? items : []).forEach(it => { if (it && it.key) o[it.key] = rateSig(it); }); return o; };
  V40.ligaRedoKeys = function (keys, why) {
    const ks = new Set(keys);
    let teams = []; try { teams = V40.ligaTeams(); } catch (e) { return 0; }
    const T = teams.filter(t => (t.units || []).some(u => u.it && ks.has(u.it.key)));
    if (!T.length) return 0;
    const pids = new Set(T.map(t => t.pid));
    const st = l4();
    const gone = Object.keys(st.res || {}).filter(k => { const [a, b] = k.split('§'); return pids.has(a) || pids.has(b); });
    if (!gone.length) return 0;
    try { V40.set('backup-redo-' + Date.now(), { res: st.res, log: st.log, score: st.score }); } catch (e) {}
    const G = new Set(gone);
    gone.forEach(k => { delete st.res[k]; if (st.score) delete st.score[k]; try { V40.futForget('l4|' + k); } catch (e) {} });
    st.log = (st.log || []).filter(k => !G.has(k));
    if (st.lastSim && G.has(st.lastSim.k)) st.lastSim = null;
    if (st.day && Array.isArray(st.day.keys)) st.day.keys = st.day.keys.filter(k => !G.has(k));
    V40.set(L4_KEY, st);
    // limpa backups antigos (guarda só os 3 últimos)
    try { Object.keys(localStorage).filter(k => /backup-redo-\d+$/.test(k)).sort().slice(0, -3).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    const names = T.map(t => t.name).slice(0, 3).join(', ');
    V40.toast(`🔁 ${why || 'Nota mudou'}: ${gone.length} jogo${gone.length > 1 ? 's' : ''} de ${names} volta${gone.length > 1 ? 'm' : ''} pra simular`);
    try { if (document.getElementById('v40L4') || document.querySelector('#tabLiga.tab-visible')) V40.renderLiga(); } catch (e) {}
    return gone.length;
  };
  V40.rateSnapNow = () => V40.set(RSNAP, curSigs());   // grava as notas atuais sem refazer jogos
  // 19/12/2026 (pedido): acabou o 10,1–10,5 — quem tinha volta pra 10 (o boost por franquia substitui), sem refazer jogos
  setTimeout(() => {
    try {
      if (V40.get('plus-off-1219', false) || typeof items === 'undefined') return;
      let n = 0; items.forEach(it => { if (it && it.plus) { delete it.plus; n++; } });
      V40.set('plus-off-1219', true);
      if (n) { V40.noRateRedo = true; save(); try { render(); } catch (e) {} V40.toast(`🔟 ${n} nota(s) de 10,1–10,5 viraram 10 (agora vale o boost por franquia)`); }
    } catch (e) { console.error(e); }
  }, 2000);
  // 🔎 lupa em toda tabela de pontos corridos: digita o nome e mostra a posição (19/12/2026)
  const normS = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function addTableSearch(root) {
    root.querySelectorAll('.v40-l4row.head').forEach(head => {
      const table = head.parentElement; if (!table || table.dataset.srch) return;
      const rows = [...table.querySelectorAll('.v40-l4row:not(.head)')]; if (rows.length < 6) return;
      table.dataset.srch = '1';
      const box = document.createElement('div'); box.className = 'v40-tsearch';
      box.innerHTML = `<input type="search" placeholder="🔎 Procurar time na tabela…"><div class="v40-tsearch-out"></div>`;
      table.parentElement.insertBefore(box, table);
      const inp = box.querySelector('input'), out = box.querySelector('.v40-tsearch-out');
      inp.addEventListener('input', () => {
        rows.forEach(r => r.classList.remove('v40-tsearch-hit'));
        const q = normS(inp.value.trim()); if (q.length < 2) { out.innerHTML = ''; return; }
        const hits = rows.filter(r => normS((r.querySelector('.lname') || r).textContent).includes(q));
        if (!hits.length) { out.innerHTML = '<span class="v40-muted">Nenhum time com esse nome nesta tabela.</span>'; return; }
        hits.forEach(r => r.classList.add('v40-tsearch-hit'));
        out.innerHTML = hits.slice(0, 6).map(r => { const pos = (r.querySelector('.lpos') || {}).textContent || ''; const nm = ((r.querySelector('.lname') || {}).textContent || '').trim(); const pts = (r.querySelector('.lpts') || {}).textContent || ''; return `<div><b>${V40.esc(pos.trim())}</b> ${V40.esc(nm)} · ${V40.esc(pts)} pts</div>`; }).join('') + (hits.length > 6 ? `<small class="v40-muted">+${hits.length - 6}</small>` : '');
        hits[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    });
  }
  V40.addTableSearch = addTableSearch;
  (function watchSearch() {
    let tm = null;
    const run = () => { clearTimeout(tm); tm = setTimeout(() => { const el = document.getElementById('tabLiga'); if (el) addTableSearch(el); }, 120); };
    const start = () => { const el = document.getElementById('tabLiga'); if (!el) return setTimeout(start, 500); new MutationObserver(run).observe(el, { childList: true, subtree: true }); run(); };
    start();
  })();
  function rateWatch() {
    const now = curSigs();
    const snap = V40.get(RSNAP, null);
    V40.set(RSNAP, now);
    // v40.8.48: a assinatura passou a incluir ♥/10+ — na 1ª vez só regrava, sem refazer jogos
    if (!V40.get('rate-snap-v2', false)) { V40.set('rate-snap-v2', true); return; }
    if (!snap) return;
    const doneBefore = V40.get(RSNAP + '-done', null);
    V40.set(RSNAP + '-done', (typeof items !== 'undefined' ? items : []).filter(it => it && it.done).map(it => it.key));
    let changed = Object.keys(now).filter(k => snap[k] !== undefined && snap[k] !== now[k]);
    // série inteira (Guerras Secretas): temporada nova que acabou de terminar não é "nota mudou"
    if (V40.ligaWholeSeries && Array.isArray(doneBefore)) { const D = new Set(doneBefore); changed = changed.filter(k => D.has(k) || !(items.find(i => i.key === k) || {}).done); }
    if (changed.length) V40.ligaRedoKeys(changed);
  }
  let rwT = null;
  const saveR = window.save;
  // 19/12/2026: lista que veio da nuvem/backup (outro aparelho) não é "nota mudou" — só regrava as notas,
  // senão o celular apagava os jogos de todo mundo que teve nota mudada no iPad
  window.save = function () {
    const r = saveR.apply(this, arguments);
    if (V40.noRateRedo) { V40.noRateRedo = false; clearTimeout(rwT); try { V40.set(RSNAP, curSigs()); V40.set(RSNAP + '-done', (typeof items !== 'undefined' ? items : []).filter(it => it && it.done).map(it => it.key)); } catch (e) {} return r; }
    clearTimeout(rwT); rwT = setTimeout(() => { try { rateWatch(); } catch (e) {} }, 800); return r;
  };
  setTimeout(() => {
    try {
      // uma vez: X-Men, X-Men 2 e Loki T1 tiveram a nota mudada em 01/12/2026, antes disso existir
      if (!V40.get('redo-1201', false)) { V40.set('redo-1201', true); V40.ligaRedoKeys(['k26', 'k30', 'k121'], 'Notas novas'); }
      if (!V40.get(RSNAP, null) || !V40.get('rate-snap-v2', false)) { V40.set(RSNAP, curSigs()); V40.set('rate-snap-v2', true); }
    } catch (e) {}
  }, 1500);

  // =====================================================================
  // 📋 v40.8.47 — ficha do time (pedido em 09/12/2026): toque no nome de um filme/série na
  // tabela ou nos jogos e vê a campanha inteira — posição, números, forma, artilheiros,
  // todos os jogos (com 📺 rever) e os próximos com data prevista.
  // =====================================================================
  if (!document.getElementById('v40TeamLinkCss')) {
    const cs = document.createElement('style'); cs.id = 'v40TeamLinkCss';
    cs.textContent = '.v40-tlink{cursor:pointer;text-decoration:underline dotted rgba(232,184,74,.55);text-underline-offset:3px}.v40-tlink:hover{color:var(--gold,#e8b84a)}.v40-form{display:inline-flex!important;flex-direction:row!important;flex-wrap:nowrap;white-space:nowrap;width:auto!important;gap:3px}.v40-form i{display:inline-block;flex:0 0 auto;width:1.45em;height:1.45em;line-height:1.45em;text-align:center;border-radius:5px;font-style:normal;font-weight:800;font-size:.72rem;margin-right:3px;color:#111}.v40-form .V{background:#4caf50}.v40-form .E{background:#9e9e9e}.v40-form .D{background:#e05252}';
    document.head.appendChild(cs);
  }
  V40.teamLink = (t, txt) => t ? `<span class="v40-tlink" data-team="${V40.esc(t.pid)}">${txt != null ? txt : V40.esc(t.name)}</span>` : (txt || '');
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('[data-team]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    // 23/12/2026: a ficha mostra o campeonato de onde você tocou (Ranking Geral, ou a Liga/copa daquela temporada)
    let ctx = { type: 'all' };
    const inModal = el.closest('#modalBox, .modal-overlay, .v40-modal');
    if (inModal && V40._teamCtx) ctx = V40._teamCtx;
    else if (el.closest('#tabLiga')) {
      if (V40.ligaTab === 'temporadas' && V40.tempSel && ['liga', 'inf', 'nex', 'sb', 'sbp', 'rc', 'cb'].includes(V40.tempSel.part)) ctx = { type: 'season', k: V40.tempSel.k, part: V40.tempSel.part };
      else if (['titulos', 'jogos'].includes(V40.ligaTab)) ctx = { type: 'rank' };
    }
    V40._teamCtx = ctx;
    V40.openTeam(el.dataset.team, ctx);
  }, true);
  V40.openTeam = function (pid, ctx) {
    ctx = ctx || { type: 'all' };
    if (ctx.type === 'season' && V40.tempTeamView) { try { if (openSeasonTeam(pid, ctx)) return; } catch (e) { console.error(e); } }
    let teams = [];
    try { teams = V40.ligaTeams(); } catch (e) { return; }
    let all = []; try { all = V40.ligaTeams(true); } catch (e) {}
    const T = teams.find(t => t.pid === pid) || all.find(t => t.pid === pid);
    if (!T) return;
    const inLiga = teams.some(t => t.pid === pid);
    const st = l4();
    const by = {}; teams.concat(all).forEach(t => { if (!by[t.pid]) by[t.pid] = t; });
    // tabela da Liga
    let row = null, nT = teams.length;
    try { const tb = V40.ligaStandings(teams); row = tb.find(t => t.pid === pid) || null; } catch (e) {}
    // jogos da Liga, do mais antigo pro mais novo
    const keys = (st.log || []).filter((k, i, a) => a.indexOf(k) === i && st.res[k] && k.split('§').includes(pid));
    const games = keys.map(k => {
      const [a, b] = k.split('§');
      const me = a === pid ? 'a' : 'b';
      const O = by[me === 'a' ? b : a];
      const g = V40.futGoals((st.score || {})[k], st.res[k]);
      const gf = me === 'a' ? g[0] : g[1], ga = me === 'a' ? g[1] : g[0];
      const r = st.res[k] === 'd' ? 'E' : (st.res[k] === me ? 'V' : 'D');
      return { k, O, gf, ga, r, sc: (st.score || {})[k] };
    });
    const form = games.slice(-5).map(g => `<i class="${g.r}">${g.r}</i>`).join('');
    let big = null, worst = null;
    games.forEach(g => { const d = g.gf - g.ga; if (d > 0 && (!big || d > big.gf - big.ga || (d === big.gf - big.ga && g.gf > big.gf))) big = g; if (d < 0 && (!worst || d < worst.gf - worst.ga)) worst = g; });
    let streak = '';
    if (games.length) { const last = games[games.length - 1].r; let n = 0; for (let i = games.length - 1; i >= 0 && games[i].r === last; i--) n++; if (n >= 2) streak = `${n} ${last === 'V' ? 'vitórias' : last === 'E' ? 'empates' : 'derrotas'} seguidas`; }
    // outros campeonatos (mesmos dados da Artilharia)
    const comps = [];
    (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => comps.push(c)); } catch (e) {} });
    comps.sort((a, b) => (a.order || 9) - (b.order || 9));
    const perComp = comps.filter(c => c.started && (ctx.type !== 'rank' || c.key === 'liga')).map(c => {
      const gs = (c.games || []).filter(g => g && g.A && g.B && g.r && (g.A.pid === pid || g.B.pid === pid));
      if (!gs.length) return null;
      let V = 0, E = 0, D = 0, GP = 0, GC = 0;
      gs.forEach(g => { const me = g.A.pid === pid ? 'a' : 'b'; const gg = V40.futGoals(g.sc, g.r); const f = me === 'a' ? gg[0] : gg[1], a = me === 'a' ? gg[1] : gg[0]; GP += f; GC += a; if (g.r === 'd') E++; else if (g.r === me) V++; else D++; });
      return { c, gs, J: gs.length, V, E, D, GP, GC };
    }).filter(Boolean);
    // artilheiros do time em todos os campeonatos
    const pl = {};
    perComp.forEach(x => { let ps = []; try { ps = V40.futPlayerStats(x.c.games); } catch (e) {} ps.filter(p => p.t && p.t.pid === pid).forEach(p => { const q = pl[p.n] = pl[p.n] || { n: p.n, j: 0, g: 0, a: 0 }; q.j += p.j; q.g += p.g; q.a += p.a; }); });
    const scorers = Object.values(pl).filter(p => p.g || p.a).sort((a, b) => (b.g - a.g) || (b.a - a.a) || (a.j - b.j)).slice(0, 6);
    // próximos jogos (com data prevista)
    let next = [];
    try {
      const proj = V40.ligaProjectDates();
      next = Object.keys(proj).filter(k => k.split('§').includes(pid)).map(k => { const [a, b] = k.split('§'); return { d: proj[k], O: by[a === pid ? b : a] }; }).filter(x => x.O).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
    } catch (e) {}
    // títulos
    const tit = [];
    try { const n = (V40.get('liga4-campeoes', []) || []).filter(c => c.pid === pid).length; if (n) tit.push(`♾️ ${n}× Copa do Infinito`); } catch (e) {}
    const box = (v, l) => `<div class="stat-card" style="flex:1;text-align:center;margin:0;padding:8px 4px;"><div class="v40-big" style="font-size:1.35rem;">${v}</div><small class="v40-muted">${l}</small></div>`;
    const res = g => `${g.gf}×${g.ga}`;
    const kind = T.kind === 'serie' ? `Série${T.season != null ? ' · temporada ' + T.season : ''}` : (T.special ? `Filme · ${T.special}` : 'Filme');
    const gameRow = g => `<div class="v40-row"><span class="v40-form" style="flex:0 0 auto;"><i class="${g.r}">${g.r}</i></span><span style="flex:1">× ${g.O ? `${g.O.icon} ${V40.teamLink(g.O)}` : '(saiu)'}<br><small class="v40-muted"><b>${res(g)}</b></small></span>${g.O ? V40.futReplayBtn('l4|' + g.k, by[g.k.split('§')[0]], by[g.k.split('§')[1]], g.sc, st.res[g.k]) : ''}</div>`;
    const apr = row && row.J ? Math.round(row.P / (row.J * 3) * 100) : 0;
    const html = `<div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;">
        ${T.poster ? `<img src="${T.poster}" alt="" style="width:62px;border-radius:8px;" onerror="this.remove()">` : `<span style="font-size:2rem">${T.icon}</span>`}
        <div><h3 style="margin:0;">${V40.esc(T.name)}</h3><small class="v40-muted">${kind}</small>${tit.length ? `<div style="margin-top:4px;">${tit.map(x => `<span class="v40-tag">${x}</span>`).join(' ')}</div>` : ''}</div></div>
      ${!inLiga ? `<p class="v40-muted">⏳ Ainda não entrou na Liga — entra quando você concluir ${T.kind === 'serie' ? 'a temporada' : 'o filme'}.</p>` : ''}
      ${row ? `<h4 style="margin:6px 0 4px;">📈 Ranking Geral</h4>
      <div style="display:flex;gap:6px;margin-bottom:6px;">${box(row.J ? row.pos : '—', 'º lugar de ' + nT)}${box(row.P, 'pontos')}${box(row.J, 'jogos')}${box(apr + '%', 'aproveit.')}</div>
      <div style="display:flex;gap:6px;margin-bottom:6px;">${box(row.V, 'vitórias')}${box(row.E, 'empates')}${box(row.D, 'derrotas')}${box(`${row.GP}:${row.GC}`, 'gols (SG ' + (row.SG > 0 ? '+' : '') + row.SG + ')')}</div>
      ${games.length ? `<div class="v40-row"><span style="flex:1">📈 Últimos 5</span><span class="v40-form">${form}</span></div>` : ''}
      ${streak ? `<div class="v40-row"><span style="flex:1">🔥 Sequência</span><b>${streak}</b></div>` : ''}
      ${big ? `<div class="v40-row"><span style="flex:1">💥 Maior vitória</span><b>${res(big)} × ${V40.esc(big.O ? big.O.name : '?')}</b></div>` : ''}
      ${worst ? `<div class="v40-row"><span style="flex:1">💔 Pior derrota</span><b>${res(worst)} × ${V40.esc(worst.O ? worst.O.name : '?')}</b></div>` : ''}` : ''}
      ${perComp.length > 1 || (perComp.length === 1 && perComp[0].c.key !== 'liga') ? `<h4 style="margin:10px 0 4px;">🏆 Por campeonato</h4>${perComp.map(x => `<div class="v40-row"><span style="flex:1">${x.c.title}</span><small style="font-family:'JetBrains Mono',monospace;white-space:nowrap;">${x.J}J · ${x.V}V ${x.E}E ${x.D}D · ${x.GP}:${x.GC}</small></div>`).join('')}` : ''}
      ${scorers.length ? `<h4 style="margin:10px 0 4px;">⚽ Artilheiros do time</h4>${scorers.map((p, i) => `<div class="v40-row"><span style="flex:1">${i + 1}. <button class="v40-link" data-player="${V40.esc(pid + '¦' + p.n)}">${V40.esc(p.n)}</button></span><small style="font-family:'JetBrains Mono',monospace;">${p.j}J · ${p.g} ⚽ · ${p.a} 🅰️</small></div>`).join('')}` : ''}
      ${games.length ? `<details class="v40-help" ${games.length <= 8 ? 'open' : ''}><summary>⚽ Jogos na Liga (${games.length})</summary>${games.slice().reverse().map(gameRow).join('')}</details>` : ''}
      ${next.length ? `<details class="v40-help"><summary>📅 Próximos jogos (${next.length})</summary>${next.slice(0, 40).map(x => `<div class="v40-row"><span style="flex:1">× ${x.O.icon} ${V40.teamLink(x.O)}</span><small>${x.d === V40.today() ? 'hoje' : V40.fmtBR(x.d, true)}</small></div>`).join('')}${next.length > 40 ? `<p class="v40-muted">+ ${next.length - 40} jogos depois</p>` : ''}<p class="v40-muted" style="font-size:.72rem;margin:4px 0 0;">Datas previstas: acompanham o cronograma da lista e o ritmo da Liga.</p></details>` : ''}`;
    const mb = V40.modal(html);
    try { V40.wireArt(mb); } catch (e) {}
  };

  function openSeasonTeam(pid, ctx) {
    const v = V40.tempTeamView(ctx.k, ctx.part, pid); if (!v) return false;
    let T = null; try { T = V40.ligaTeams(true).find(t => t.pid === pid) || (V40.ligaDQ ? V40.ligaDQ()[pid] : null); } catch (e) {}
    if (!T) return false;
    const games = v.games, row = v.row;
    const box = (x, l) => `<div class="stat-card" style="flex:1;text-align:center;margin:0;padding:8px 4px;"><div class="v40-big" style="font-size:1.35rem;">${x}</div><small class="v40-muted">${l}</small></div>`;
    const res = g => `${g.gf}×${g.ga}`;
    const form = games.slice(-5).map(g => `<i class="${g.r}">${g.r}</i>`).join('');
    let big = null, worst = null;
    games.forEach(g => { const d = g.gf - g.ga; if (d > 0 && (!big || d > big.gf - big.ga || (d === big.gf - big.ga && g.gf > big.gf))) big = g; if (d < 0 && (!worst || d < worst.gf - worst.ga)) worst = g; });
    let streak = '';
    if (games.length) { const last = games[games.length - 1].r; let n = 0; for (let i = games.length - 1; i >= 0 && games[i].r === last; i--) n++; if (n >= 2) streak = `${n} ${last === 'V' ? 'vitórias' : last === 'E' ? 'empates' : 'derrotas'} seguidas`; }
    let scorers = [];
    if (v.compKey) {
      try {
        let comp = null; (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => { if (c.key === v.compKey) comp = c; }); } catch (e) {} });
        if (comp) scorers = V40.futPlayerStats(comp.games).filter(p => p.t && p.t.pid === pid && (p.g || p.a)).sort((a, b) => (b.g - a.g) || (b.a - a.a)).slice(0, 6);
      } catch (e) {}
    }
    const apr = row && row.J ? Math.round(row.P / (row.J * 3) * 100) : 0;
    const gameRow = g => `<div class="v40-row"><span class="v40-form" style="flex:0 0 auto;"><i class="${g.r}">${g.r}</i></span><span style="flex:1">× ${g.O ? `${g.O.icon || ''} ${V40.teamLink(g.O)}` : '(saiu)'}<br><small class="v40-muted"><b>${res(g)}</b>${g.label ? ' · ' + V40.esc(g.label) : ''}</small></span></div>`;
    const html = `<div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;">
        ${T.poster ? `<img src="${T.poster}" alt="" style="width:62px;border-radius:8px;" onerror="this.remove()">` : `<span style="font-size:2rem">${T.icon || '🎬'}</span>`}
        <div><h3 style="margin:0;">${V40.esc(T.name)}</h3><small class="v40-muted">${v.title}</small>${row && row.champ ? `<div style="margin-top:4px;"><span class="v40-tag">${row.champ}</span></div>` : ''}</div></div>
      ${row ? `<h4 style="margin:6px 0 4px;">${v.title}</h4>
      <div style="display:flex;gap:6px;margin-bottom:6px;">${row.pos ? box(row.J ? row.pos : '—', 'º lugar de ' + row.of) : ''}${box(row.P, 'pontos')}${box(row.J, 'jogos')}${box(apr + '%', 'aproveit.')}</div>
      <div style="display:flex;gap:6px;margin-bottom:6px;">${box(row.V, 'vitórias')}${box(row.E, 'empates')}${box(row.D, 'derrotas')}${box(`${row.GP}:${row.GC}`, 'gols (SG ' + ((row.GP - row.GC) > 0 ? '+' : '') + (row.GP - row.GC) + ')')}</div>
      ${games.length ? `<div class="v40-row"><span style="flex:1">📈 Últimos 5</span><span class="v40-form">${form}</span></div>` : ''}
      ${streak ? `<div class="v40-row"><span style="flex:1">🔥 Sequência</span><b>${streak}</b></div>` : ''}
      ${big ? `<div class="v40-row"><span style="flex:1">💥 Maior vitória</span><b>${res(big)} × ${V40.esc(big.O ? big.O.name : '?')}</b></div>` : ''}
      ${worst ? `<div class="v40-row"><span style="flex:1">💔 Pior derrota</span><b>${res(worst)} × ${V40.esc(worst.O ? worst.O.name : '?')}</b></div>` : ''}` : `<p class="v40-muted">Ainda não jogou nesse campeonato.</p>`}
      ${scorers.length ? `<h4 style="margin:10px 0 4px;">⚽ Artilheiros do time</h4>${scorers.map((p, i) => `<div class="v40-row"><span style="flex:1">${i + 1}. ${V40.esc(p.n)}</span><small>${p.g} gol(s) · ${p.a} assist.</small></div>`).join('')}` : ''}
      ${games.length ? `<details class="v40-help" ${games.length <= 8 ? 'open' : ''}><summary>⚽ Jogos (${games.length})</summary>${games.slice().reverse().map(gameRow).join('')}</details>` : ''}`;
    const mb = V40.modal(html);
    try { V40.wireArt(mb); } catch (e) {}
    return true;
  }
  // 11/12/2026: jogos da Liga escolhidos na mão antes desta versão ficaram sem placar —
  // gera, uma vez, um jogo com o mesmo resultado (placar + gols) pra cada um deles
  setTimeout(async () => {
    try {
      if (V40.get('l4-backfill-1211', false)) return;
      const st = l4();
      const by = {}; V40.ligaTeams().forEach(t => { by[t.pid] = t; });
      const miss = Object.keys(st.res || {}).filter(k => !(st.score || {})[k] && by[k.split('§')[0]] && by[k.split('§')[1]]);
      let n = 0;
      for (const k of miss) {
        const [a, b] = k.split('§'); const A = by[a], B = by[b];
        let la = null, lb = null;
        try { [la, lb] = await V40.futPrepare(a, V40.teamCastDesc(A), b, V40.teamCastDesc(B)); } catch (e) {}
        const sm = V40.futSimAs(V40.teamStrength(A), V40.teamStrength(B), false, la, lb, st.res[k]);
        if (!sm) continue;
        const cur = l4();
        if (cur.res[k] !== st.res[k] || (cur.score || {})[k]) continue;
        cur.score = cur.score || {}; cur.score[k] = V40.futPack(sm);
        V40.set(L4_KEY, cur);
        V40.futStore('l4|' + k, sm, a, b);
        n++;
      }
      V40.set('l4-backfill-1211', true);
      if (n) { V40.toast(`⚽ ${n} jogo${n > 1 ? 's' : ''} decidido${n > 1 ? 's' : ''} na mão ganhou${n > 1 ? 'ram' : ''} placar`); try { if (document.querySelector('#tabLiga.tab-visible')) V40.renderLiga(); } catch (e) {} }
    } catch (e) {}
  }, 3500);

  // 17/12/2026: tira da Liga os jogos que o "Vingadores: Doomsday" (time especial) já tinha jogado
  setTimeout(() => {
    try {
      if (V40.get('l4-nodoom-1217', false)) return;
      V40.set('l4-nodoom-1217', true);
      const st = l4();
      const gone = Object.keys(st.res || {}).filter(k => k.split('§').includes('T:x:k165'));
      if (!gone.length) return;
      const G = new Set(gone);
      gone.forEach(k => { delete st.res[k]; if (st.score) delete st.score[k]; try { V40.futForget('l4|' + k); } catch (e) {} });
      st.log = (st.log || []).filter(k => !G.has(k));
      if (st.lastSim && G.has(st.lastSim.k)) st.lastSim = null;
      if (st.day && Array.isArray(st.day.keys)) st.day.keys = st.day.keys.filter(k => !G.has(k));
      V40.set(L4_KEY, st);
      V40.toast(`🎬 Vingadores: Doomsday saiu da Liga (${gone.length} jogo${gone.length > 1 ? 's' : ''} desfeito${gone.length > 1 ? 's' : ''}) — entra quando você marcar o filme`);
      try { if (document.querySelector('#tabLiga.tab-visible')) V40.renderLiga(); } catch (e) {}
    } catch (e) {}
  }, 2500);

  // =====================================================================
  // 🎬 18/12/2026 — Retrospectiva: quem ganhou o quê (troféus animados), Chuteira de Ouro, Bola de
  // Ouro (melhor do Super Mundial), Garçom de Ouro, a chave da Copa do Infinito e o resumo de
  // goleadas, vergonhas, zebras e decepções. Na Guerras Secretas só abre quando a lista terminar.
  // =====================================================================
  if (!document.getElementById('v40RecapCss')) {
    const cs = document.createElement('style'); cs.id = 'v40RecapCss';
    cs.textContent = `
      .v40-recap-hero{text-align:center;padding:18px 10px;border-radius:14px;background:radial-gradient(circle at 50% 0,rgba(232,184,74,.25),transparent 70%)}
      .v40-trophies{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
      .v40-trophy{position:relative;overflow:hidden;text-align:center;padding:14px 8px 12px;border-radius:14px;background:linear-gradient(160deg,rgba(232,184,74,.16),rgba(0,0,0,.25));border:1px solid rgba(232,184,74,.35);opacity:0;animation:v40TrIn .8s cubic-bezier(.2,1.4,.4,1) forwards}
      .v40-trophy .cup{font-size:2.6rem;display:inline-block;animation:v40TrFloat 3s ease-in-out infinite;filter:drop-shadow(0 4px 10px rgba(232,184,74,.55))}
      .v40-trophy .comp{font-size:.72rem;opacity:.75;margin-top:4px;text-transform:uppercase;letter-spacing:.04em}
      .v40-trophy .who{font-weight:800;margin-top:4px;line-height:1.2}
      .v40-trophy .tsub{font-size:.72rem;opacity:.7;margin-top:3px}
      .v40-trophy::after{content:'';position:absolute;top:-60%;left:-60%;width:40%;height:220%;transform:rotate(25deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent);animation:v40TrShine 3.5s ease-in-out infinite}
      .v40-trophy.big{grid-column:1/-1;padding:22px 10px}
      .v40-trophy.big .cup{font-size:4rem}.v40-trophy.big .who{font-size:1.4rem}
      @keyframes v40TrIn{0%{opacity:0;transform:translateY(-30px) scale(.7) rotate(-6deg)}100%{opacity:1;transform:none}}
      @keyframes v40TrFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
      @keyframes v40TrShine{0%,60%{left:-60%}100%{left:140%}}
      .v40-recap-list .v40-row small b{color:var(--gold,#e8b84a)}`;
    document.head.appendChild(cs);
  }
  function recapFinished() {
    if (typeof FINALS_END !== 'undefined') return true;   // lista Doomsday: já acabou
    const ed = V40.get('mundial', null);
    if (ed && ed.champion) return true;
    return items.filter(i => !i.done).length === 0;
  }
  function recapData(teams, table, prog) {
    const by = {}; teams.forEach(t => { by[t.pid] = t; });
    const nm = pid => (by[pid] ? by[pid].name : null);
    const tro = [];
    // 🌀 Super Mundial
    const mu = V40.get('mundial', null);
    if (mu && mu.champion) {
      const t = (mu.teams || []).find(x => x.pid === mu.champion) || by[mu.champion] || {};
      tro.push({ big: true, cup: '🏆', comp: typeof FINALS_END !== 'undefined' ? 'Super Mundial · melhor filme/série da lista Doomsday' : 'Super Mundial do Multiverso da Loucura', who: t.name || mu.champion, icon: t.icon || '' });
    }
    if (prog.total && prog.played >= prog.total && table[0]) tro.push({ cup: '🥇', comp: 'Liga do Infinito', who: table[0].name, icon: table[0].icon, sub: `${table[0].P} pts · vice: ${table[1] ? table[1].name : '—'}` });
    const lib = V40.get(LIB_KEY, null);
    let libS = null;
    if (lib) { try { libS = libSolve(lib); } catch (e) {} }
    if (libS && libS.champion) {
      const vice = V40.libVice ? V40.libVice() : null;
      tro.push({ cup: '🧤', comp: 'Copa do Infinito', who: nm(libS.champion) || libS.champion, icon: (by[libS.champion] || {}).icon, sub: [vice ? `vice: ${nm(vice) || vice}` : '', libS.third ? `3º: ${nm(libS.third)}` : ''].filter(Boolean).join(' · ') });
    }
    const ec = V40.get('eps-copa', null);
    if (ec && ec.champion) { const inf = (ec.info || []).find(c => c.pid === ec.champion); tro.push({ cup: '📺', comp: 'Copa dos Campeões · melhor episódio', who: inf ? inf.name : ec.champion }); }
    const last = {}; (V40.get('extra-cup-champs', []) || []).forEach(c => { last[c.id] = c; });
    const defs = V40.extraCupList ? V40.extraCupList() : [];
    defs.forEach(d => { const c = last[d.id]; if (c && c.name) tro.push({ cup: (d.title.match(/^\S+/) || ['🏆'])[0], comp: d.title.replace(/^\S+\s*/, ''), who: c.name }); });
    if (V40.fimTrophies) { try { tro.push(...V40.fimTrophies()); } catch (e) {} }
    // jogos e jogadores
    const comps = []; (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => { if (c.started && c.games && c.games.length) comps.push(c); }); } catch (e) {} });
    const games = []; comps.forEach(c => c.games.forEach(g => { if (g && g.A && g.B) games.push(Object.assign({ comp: c.title }, g)); }));
    const stats = V40.futPlayerStats(games) || [];
    const topBy = f => stats.filter(p => p[f] > 0).sort((a, b) => (b[f] - a[f]) || (a.j - b.j))[0] || null;
    const boot = topBy('g'), assist = topBy('a');
    let ball = null;
    const munC = comps.find(c => /Super Mundial/.test(c.title));
    if (munC) { const ms = V40.futPlayerStats(munC.games) || []; ball = ms.slice().sort((a, b) => ((b.g * 3 + b.a * 2 + b.motm * 2) - (a.g * 3 + a.a * 2 + a.motm * 2)) || (a.j - b.j))[0] || null; }
    const str = t => { if (!t) return 0; if (typeof t.r === 'number') return t.r; const m = /^E:(.+):(\d+)$/.exec(t.pid || ''); if (m) { const it = items.find(i => i.key === m[1]); const r = it && Array.isArray(it.epRatings) ? it.epRatings[+m[2]] : null; return typeof r === 'number' ? r : 0; } try { return V40.teamStrength(by[t.pid] || t) || 0; } catch (e) { return 0; } };
    const gl = games.map(g => { const gg = V40.futGoals(g.sc, g.r); const W = g.r === 'a' ? g.A : g.r === 'b' ? g.B : null, L = g.r === 'a' ? g.B : g.r === 'b' ? g.A : null; return { g, ga: gg[0], gb: gg[1], diff: Math.abs(gg[0] - gg[1]), W, L, gap: W && L ? str(L) - str(W) : 0, wg: g.r === 'a' ? gg[0] : gg[1], lg: g.r === 'a' ? gg[1] : gg[0] }; }).filter(x => x.g.sc);
    const goleadas = gl.filter(x => x.W).sort((a, b) => (b.diff - a.diff) || (b.wg - a.wg)).slice(0, 5);
    const zebras = gl.filter(x => x.W && x.gap > 0.4).sort((a, b) => b.gap - a.gap).slice(0, 5);
    // vergonhas: favoritos que levaram as maiores surras + lanterna da Liga
    const vergonhas = gl.filter(x => x.W && x.gap > 0 && x.diff >= 3).sort((a, b) => (b.diff - a.diff) || (b.gap - a.gap)).slice(0, 4);
    const lant = prog.total && prog.played >= prog.total && table.length ? table[table.length - 1] : null;
    // decepções: nota alta, posição ruim na Liga
    const rk = table.slice().map(r => ({ r, s: str(by[r.pid] || r) })).sort((a, b) => b.s - a.s);
    const decep = rk.map((x, k) => ({ t: x.r, s: x.s, exp: k + 1, pos: table.findIndex(r => r.pid === x.r.pid) + 1 })).filter(x => x.pos - x.exp >= 3).sort((a, b) => (b.pos - b.exp) - (a.pos - a.exp)).slice(0, 4);
    return { tro, boot, assist, ball, goleadas, zebras, vergonhas, lant, decep, libS, lib, by };
  }
  // 👑 liderança da Liga (pedido em 18/12/2026): refaz a tabela jogo a jogo, na ordem em que foram
  // jogados, e conta quantos jogos cada time ficou em 1º e quantas vezes ele assumiu a ponta
  V40.ligaLeadership = function (teams) {
    teams = teams || V40.ligaTeams();
    const st = l4();
    const ids = new Set(teams.map(t => t.pid));
    const T = {}; teams.forEach(t => { T[t.pid] = { pid: t.pid, name: t.name, icon: t.icon, P: 0, V: 0, SG: 0, GP: 0, games: 0, times: 0, longest: 0, run: 0 }; });
    const log = (st.log || []).filter((k, i, a) => st.res[k] && a.indexOf(k) === i).filter(k => { const [a, b] = k.split('§'); return ids.has(a) && ids.has(b); });
    let leader = null, total = 0;
    const better = (x, y) => (x.P - y.P) || (x.V - y.V) || (x.SG - y.SG) || (x.GP - y.GP) || (String(y.name).localeCompare(String(x.name)));
    // jogos antigos guardados à parte (st.legacy) entram na ordem em que aconteceram
    const fullLog = (st.log || []).filter((k, i, a) => st.res[k] && a.indexOf(k) === i);
    const legAt = {}; (st.legacy || []).forEach(g => { if (T[g.a] && T[g.b]) (legAt[g.at] = legAt[g.at] || []).push(g); });
    const seq = [];
    fullLog.forEach((k, i) => { (legAt[i] || []).forEach(g => seq.push(g)); const [a, b] = k.split('§'); if (ids.has(a) && ids.has(b)) seq.push({ a, b, v: st.res[k], sc: (st.score || {})[k] }); });
    Object.keys(legAt).filter(i => +i >= fullLog.length).forEach(i => legAt[i].forEach(g => seq.push(g)));
    seq.forEach(x => {
      const A = T[x.a], B = T[x.b], r = x.v;
      const g = V40.futGoals(x.sc, r);
      if (A === B) { A.P += r === 'd' ? 1 : 3; }
      else {
        A.GP += g[0]; B.GP += g[1]; A.SG += g[0] - g[1]; B.SG += g[1] - g[0];
        if (r === 'd') { A.P++; B.P++; } else if (r === 'a') { A.P += 3; A.V++; } else { B.P += 3; B.V++; }
      }
      let top = null; Object.values(T).forEach(x => { if (!top || better(x, top) > 0) top = x; });
      if (!top || !top.P) return;
      total++;
      if (top !== leader) { if (leader) leader.run = 0; top.times++; leader = top; }
      top.games++; top.run++; top.longest = Math.max(top.longest, top.run);
    });
    const rows = Object.values(T).filter(x => x.games).sort((x, y) => (y.games - x.games) || (y.times - x.times));
    return { rows, total };
  };
  function leadHtml(teams, table, prog) {
    let L = null; try { L = V40.ligaLeadership(teams); } catch (e) { return ''; }
    if (!L || !L.rows.length) return '';
    const esc = V40.esc, top = L.rows[0];
    // 🍿 Time Pipoqueiro (pedido em 18/12/2026): liderou muitos jogos seguidos, tinha tudo pra ser
    // campeão e perdeu o título da Liga. Só sai com a Liga terminada.
    const fin = prog && prog.total && prog.played >= prog.total && table && table[0];
    let pipo = null;
    if (fin) {
      const champ = table[0].pid;
      pipo = L.rows.filter(x => x.pid !== champ && x.longest >= 3).sort((x, y) => (y.longest - x.longest) || (y.games - x.games))[0] || null;
      if (pipo) { const r = table.find(t => t.pid === pipo.pid); pipo.pos = r ? r.pos : null; pipo.champ = table[0]; }
    }
    const pipoHtml = fin
      ? (pipo ? `<div class="v40-trophy" style="animation-delay:.3s"><span class="cup">🍿</span><div class="comp">Time Pipoqueiro</div><div class="who">${pipo.icon || ''} ${esc(pipo.name)}</div><div class="tsub">liderou <b>${pipo.longest}</b> jogos seguidos (${pipo.games} no total) e terminou em <b>${pipo.pos}º</b><br>o título ficou com ${esc(pipo.champ.name)}</div></div>`
              : `<div class="v40-trophy" style="animation-delay:.3s"><span class="cup">🍿</span><div class="comp">Time Pipoqueiro</div><div class="who">Ninguém amarelou</div><div class="tsub">quem liderou de verdade levou o título</div></div>`)
      : `<div class="v40-trophy" style="animation-delay:.3s;opacity:.6"><span class="cup">🍿</span><div class="comp">Time Pipoqueiro</div><div class="who">🔒</div><div class="tsub">sai quando a Liga terminar</div></div>`;
    const most = L.rows.slice().sort((x, y) => (y.times - x.times) || (y.games - x.games))[0];
    const pct = x => Math.round(x.games / Math.max(1, L.total) * 100);
    return `<div class="stat-card v40-recap-list"><h4>👑 Liderança da Liga</h4>
      <div class="v40-trophies">
        <div class="v40-trophy"><span class="cup">⏱️</span><div class="comp">Mais tempo na liderança</div><div class="who">${top.icon || ''} ${esc(top.name)}</div><div class="tsub"><b>${top.games}</b> jogos em 1º (${pct(top)}% da Liga)<br>maior sequência: ${top.longest} jogos</div></div>
        <div class="v40-trophy" style="animation-delay:.15s"><span class="cup">🔁</span><div class="comp">Mais vezes assumiu a ponta</div><div class="who">${most.icon || ''} ${esc(most.name)}</div><div class="tsub"><b>${most.times}</b> vez${most.times === 1 ? '' : 'es'}</div></div>
        ${pipoHtml}
      </div>
      <div class="v40-row head" style="font-size:.8em;opacity:.7;margin-top:8px;"><span style="flex:1">Time</span><span style="width:4.5em;text-align:right">vezes</span><span style="width:6em;text-align:right">jogos em 1º</span></div>
      ${L.rows.map(x => `<div class="v40-row"><span style="flex:1">${x.icon || ''} ${esc(x.name)}</span><span style="width:4.5em;text-align:right">${x.times}×</span><span style="width:6em;text-align:right"><b>${x.games}</b> <small class="v40-muted">${pct(x)}%</small></span></div>`).join('')}
      <p class="v40-muted" style="margin:6px 0 0;">Contado jogo a jogo, na ordem em que a Liga foi jogada (${L.total} jogos com líder).</p></div>`;
  }
  function recapHtml(teams, table, prog) {
    const isDoom = typeof FINALS_END !== 'undefined';
    if (!isDoom) {
      const fin = recapFinished();
      const open = fin && V40.get('recap-open', false);
      if (!open) return `<div class="stat-card v40-recap-hero"><div style="font-size:3rem">🎬</div><h3 style="margin:4px 0;">Retrospectiva da Guerras Secretas</h3>
        <p class="v40-muted">${fin ? 'A lista terminou! Bora ver quem ganhou o quê.' : 'Abre quando a lista terminar.'}</p>
        <button class="v40-primary" id="v40RecapOpen" ${fin ? '' : 'disabled'} style="width:100%;">${fin ? '🎬 Abrir a retrospectiva' : '🔒 Disponível no fim da lista'}</button></div>`;
    }
    const D = recapData(teams, table, prog);
    const esc = V40.esc;
    const trophy = (t, k) => `<div class="v40-trophy${t.big ? ' big' : ''}" style="animation-delay:${k * 0.12}s"><span class="cup">${t.cup}</span><div class="comp">${esc(t.comp)}</div><div class="who">${t.icon ? t.icon + ' ' : ''}${esc(t.who)}</div>${t.sub ? `<div class="tsub">${esc(t.sub)}</div>` : ''}</div>`;
    const award = (cup, title, p, line, k) => p ? `<div class="v40-trophy" style="animation-delay:${k * 0.15}s"><span class="cup">${cup}</span><div class="comp">${title}</div><div class="who"><button class="v40-link" data-player="${esc(p.t.pid + '¦' + p.n)}">${esc(p.n)}</button></div><div class="tsub">${esc(p.t.name || '')}<br>${line}</div></div>` : '';
    const gRow = (x, extra) => `<div class="v40-row"><span style="flex:1">${esc(x.g.A.name)} <b>${x.ga} × ${x.gb}</b> ${esc(x.g.B.name)}<br><small class="v40-muted">${esc(x.g.comp)}${extra ? ' · ' + extra : ''}</small></span>${V40.futReplayBtn(x.g.id, x.g.A, x.g.B, x.g.sc, x.g.r)}</div>`;
    // chave da Copa do Infinito
    let libPic = '';
    if (D.libS && D.lib) {
      const ko = D.libS.games.filter(g => g.phase !== 'grupos' && !g.bye);
      const phases = [...new Set(ko.map(g => g.phase))];
      const n2 = pid => (pid && D.by[pid] ? `${D.by[pid].icon} ${esc(D.by[pid].name)}` : '<i class="v40-muted">—</i>');
      libPic = `<div class="stat-card"><h4>📸 A chave da Copa do Infinito</h4><div class="v40-ko-bracket">${phases.map(ph => { const gs = ko.filter(g => g.phase === ph); return `<div class="v40-ko-round"><div class="v40-ko-rname">${ph === 'third' ? '🥉 3º lugar' : koRoundName(gs[0].size)}</div>${gs.map(m => `<div class="v40-ko-m">${(D.lib.score || {})[m.key] ? `<small class="v40-fut-sc">${V40.futTxt(D.lib.score[m.key])}</small>` : ''}<span class="${m.done && m.w === m.a ? 'win' : (m.played ? 'lose' : '')}">${n2(m.a)}</span><span class="${m.done && m.w === m.b ? 'win' : (m.played ? 'lose' : '')}">${n2(m.b)}</span></div>`).join('')}</div>`; }).join('')}</div></div>`;
    }
    return `<div class="stat-card v40-recap-hero"><div style="font-size:2.4rem">🎬</div><h3 style="margin:4px 0;">Retrospectiva da lista ${isDoom ? 'Doomsday' : 'Guerras Secretas'}</h3><p class="v40-muted" style="margin:0;">Quem ganhou o quê, os prêmios e o que rolou de mais louco.</p></div>
      <div class="stat-card"><h4>🏆 Campeões</h4>${D.tro.length ? `<div class="v40-trophies">${D.tro.map(trophy).join('')}</div>` : '<p class="v40-muted">Nenhuma competição terminou ainda.</p>'}</div>
      <div class="stat-card"><h4>🎖️ Prêmios individuais</h4><div class="v40-trophies">
        ${award('👟', 'Chuteira de Ouro · artilheiro', D.boot, D.boot ? `<b>${D.boot.g}</b> gols em ${D.boot.j} jogos` : '', 0)}
        ${award('⚽', 'Bola de Ouro · melhor do Super Mundial', D.ball, D.ball ? `${D.ball.g} gols · ${D.ball.a} assist. · ${D.ball.motm}× craque do jogo` : '', 1)}
        ${award('🅰️', 'Garçom de Ouro · mais assistências', D.assist, D.assist ? `<b>${D.assist.a}</b> assistências em ${D.assist.j} jogos` : '', 2)}
        ${!D.boot && !D.ball && !D.assist ? '<p class="v40-muted">Sem jogos com placar ainda.</p>' : ''}</div>
        ${!D.ball ? '<p class="v40-muted" style="margin:6px 0 0;">⚽ A Bola de Ouro sai quando o Super Mundial for jogado.</p>' : ''}</div>
      ${leadHtml(teams, table, prog)}
      ${libPic}
      <div class="stat-card v40-recap-list"><h4>💥 Goleadas</h4>${D.goleadas.map(x => gRow(x)).join('') || '<p class="v40-muted">—</p>'}</div>
      <div class="stat-card v40-recap-list"><h4>🦓 Zebras</h4>${D.zebras.map(x => gRow(x, `${esc(x.W.name)} era o mais fraco (força ${x.gap.toFixed(1)} menor)`)).join('') || '<p class="v40-muted">Nenhuma zebra — os favoritos mandaram.</p>'}</div>
      <div class="stat-card v40-recap-list"><h4>😳 Vergonhas</h4>${D.vergonhas.map(x => gRow(x, `${esc(x.L.name)} era favorito e levou ${x.wg}`)).join('')}${D.lant ? `<div class="v40-row"><span style="flex:1">🔦 Lanterna da Liga: <b>${esc(D.lant.name)}</b><br><small class="v40-muted">${D.lant.P} pts · ${D.lant.V}V ${D.lant.E}E ${D.lant.D}D · saldo ${D.lant.SG}</small></span></div>` : ''}${!D.vergonhas.length && !D.lant ? '<p class="v40-muted">—</p>' : ''}</div>
      <div class="stat-card v40-recap-list"><h4>😞 Decepções</h4>${D.decep.map(x => `<div class="v40-row"><span style="flex:1">${x.t.icon || ''} <b>${esc(x.t.name)}</b><br><small class="v40-muted">força ${x.s.toFixed(1)} (era pra ser o ${x.exp}º) · terminou a Liga em <b>${x.pos}º</b></small></span></div>`).join('') || '<p class="v40-muted">Ninguém decepcionou — cada um ficou onde a nota dizia.</p>'}</div>
      ${!isDoom ? '<div class="stat-card"><button id="v40RecapClose">↩️ Fechar a retrospectiva</button></div>' : ''}`;
  }
  function wireRecap(el) {
    const o = el.querySelector('#v40RecapOpen'); if (o) o.addEventListener('click', () => { V40.set('recap-open', true); V40.renderLiga(); });
    const c = el.querySelector('#v40RecapClose'); if (c) c.addEventListener('click', () => { V40.set('recap-open', false); V40.renderLiga(); });
    try { V40.wireArt(el); } catch (e) {}
    if (recapFinished() && !V40.get('recap-confetti', false) && el.querySelector('.v40-trophy')) { V40.set('recap-confetti', true); try { V40.confetti(true); } catch (e) {} }
  }
})();
