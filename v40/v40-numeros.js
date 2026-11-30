/* =====================================================================
 * UCM Watchlist — v40.8.28 — 📊 Números do futebol (plano da v40.8.30, fase 5)
 *  15 🏅 Bola de Ouro · 16 🧤 Luva de Ouro · 67 🌱 Revelação · 113 🤝 Fair Play
 *  19 📈 Recordes · 20 ficha com gráfico · 68 🌐 artilharia geral · 69 🅰️ Garçom (selos)
 *  26 zonas (já existiam) · 27 rebaixamento (opcional) · 28 ⚔️ confrontos · 29/80 🏛 galeria
 *  30 🌍 ranking geral · 66 🔥 rivalidades · 70 ⚽ jogos de hoje na tela inicial
 *  76 📈 posição depois do jogo · 21 🔁 mercado da bola (rumores)
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const esc = s => V40.esc(String(s == null ? '' : s));

  function comps() {
    const out = [];
    (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => out.push(c)); } catch (e) {} });
    return out.sort((a, b) => (a.order || 9) - (b.order || 9));
  }
  const allGames = cs => [].concat(...cs.filter(c => c.started).map(c => c.games.map(g => Object.assign({ comp: c.title }, g))));
  const bola = p => p.g * 3 + p.a * 2 + p.motm * 2 + (p.rn ? (p.rs / p.rn - 6) * p.rn * 0.5 : 0);
  const avgR = p => (p.rn ? Math.round(p.rs / p.rn * 10) / 10 : null);
  const plBtn = p => `<button class="v40-linkbtn" data-player="${esc(p.t.pid)}¦${esc(p.n)}" style="flex:1;text-align:left;background:none;border:0;color:inherit;padding:0;font:inherit;cursor:pointer;"><b style="text-decoration:underline dotted;">${esc(p.n)}</b><br><small class="v40-muted">${p.t.icon || ''} ${esc(p.t.name)}</small></button>`;
  const med = i => (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1) + 'º');

  // totais por time num conjunto de jogos
  V40.futTeamTotals = function (games) {
    const t = {};
    const g = T => t[T.pid] = t[T.pid] || { T, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, y: 0, r: 0, p: 0 };
    (games || []).forEach(gm => {
      if (!gm || !gm.A || !gm.B || !gm.r) return;
      const s = V40.futEnsure(gm.id, gm.A, gm.B, gm.sc, gm.r);
      const [ga, gb] = s ? [s.ga, s.gb] : V40.futGoals(gm.sc, gm.r);
      const A = g(gm.A), B = g(gm.B);
      A.j++; B.j++; A.gp += ga; A.gc += gb; B.gp += gb; B.gc += ga;
      if (gm.r === 'a') { A.v++; B.d++; A.p += 3; } else if (gm.r === 'b') { B.v++; A.d++; B.p += 3; } else { A.e++; B.e++; A.p++; B.p++; }
      ((s && s.cards) || []).forEach(c => { const X = c[1] === 'a' ? A : B; X[c[3] === 'r' ? 'r' : 'y']++; });
    });
    return Object.values(t);
  };

  // ---------- prêmios de um conjunto de estatísticas ----------
  function awardsHtml(stats, games) {
    if (!stats.length) return '';
    const bo = stats.filter(p => p.j).sort((a, b) => bola(b) - bola(a)).slice(0, 3);
    const gk = stats.filter(p => p.gk >= 1).sort((a, b) => b.cs - a.cs || a.gc / a.gk - b.gc / b.gk).slice(0, 3);
    const rev = stats.filter(p => p.j && !p.gk).sort((a, b) => bola(b) - bola(a)).filter(p => !bo.slice(0, 1).includes(p)).slice(0, 1);
    const fp = V40.futTeamTotals(games).filter(x => x.j).sort((a, b) => (a.y + 3 * a.r) / a.j - (b.y + 3 * b.r) / b.j).slice(0, 1);
    const row = (p, extra, i) => `<div class="v40-row"><span style="width:2.2em;text-align:center;">${med(i)}</span>${plBtn(p)}<small style="white-space:nowrap;font-family:'JetBrains Mono',monospace;">${extra}</small></div>`;
    return `<details class="v40-help"><summary>🏅 Prêmios</summary>
      <h5 style="margin:6px 0 2px;">🏅 Bola de Ouro</h5>${bo.map((p, i) => row(p, `${p.g}⚽ ${p.a}🅰️ ${p.motm}⭐${avgR(p) ? ' · ' + avgR(p) : ''}`, i)).join('')}
      ${gk.length ? `<h5 style="margin:8px 0 2px;">🧤 Luva de Ouro</h5>${gk.map((p, i) => row(p, `${p.cs} sem sofrer · ${p.gk ? (p.gc / p.gk).toFixed(1) : 0} gols/jogo${p.sv ? ` · ${p.sv} pên. defendido` : ''}`, i)).join('')}` : ''}
      ${rev.length ? `<h5 style="margin:8px 0 2px;">🌱 Revelação</h5>${row(rev[0], `${rev[0].g}⚽ ${rev[0].a}🅰️`, 0)}` : ''}
      ${fp.length ? `<h5 style="margin:8px 0 2px;">🤝 Fair Play</h5><div class="v40-row"><span style="flex:1">${fp[0].T.icon || ''} <b>${esc(fp[0].T.name)}</b></span><small>${fp[0].y}🟨 ${fp[0].r}🟥 em ${fp[0].j} jogos</small></div>` : ''}
      <p class="v40-muted" style="font-size:.7rem;margin:4px 0 0;">Bola de Ouro = gols ×3 + assistências ×2 + craque do jogo ×2 + nota média. Luva = goleiro (o 1º do elenco) com mais jogos sem sofrer gol.</p></details>`;
  }
  // ---------- 19 recordes ----------
  function recordsHtml(games) {
    let big = null, most = null, hat = [], bestR = null;
    (games || []).forEach(gm => {
      if (!gm || !gm.A || !gm.B || !gm.r) return;
      const s = V40.futEnsure(gm.id, gm.A, gm.B, gm.sc, gm.r);
      if (!s) return;
      const d = Math.abs(s.ga - s.gb), t = s.ga + s.gb;
      if (!big || d > big.d) big = { d, gm, s };
      if (!most || t > most.t) most = { t, gm, s };
      const per = {};
      (s.ev || []).forEach(e => { if (e[2] && e[4] !== 'og') { const k = e[1] + '¦' + e[2]; per[k] = (per[k] || 0) + 1; } });
      Object.keys(per).forEach(k => { if (per[k] >= 3) { const [sd, n] = k.split('¦'); hat.push({ n, c: per[k], T: sd === 'a' ? gm.A : gm.B, gm, s }); } });
      if (s.motm && (!bestR || s.motm[2] > bestR.v)) bestR = { v: s.motm[2], n: s.motm[1], T: s.motm[0] === 'a' ? gm.A : gm.B, gm, s };
    });
    if (!big) return '';
    const g = x => `${esc(x.gm.A.name)} ${x.s.ga}×${x.s.gb} ${esc(x.gm.B.name)}`;
    return `<details class="v40-help"><summary>📈 Recordes</summary>
      <div class="v40-row"><span style="flex:1">💥 Maior goleada</span><small>${g(big)}</small></div>
      <div class="v40-row"><span style="flex:1">🔥 Mais gols num jogo</span><small>${g(most)}</small></div>
      ${bestR ? `<div class="v40-row"><span style="flex:1">⭐ Maior nota num jogo</span><small>${esc(bestR.n)} (${bestR.v})</small></div>` : ''}
      ${hat.length ? `<div class="v40-row"><span style="flex:1">🎩 Hat-tricks (${hat.length})</span><small>${hat.slice(0, 6).map(h => `${esc(h.n)}${h.c >= 4 ? ' (' + h.c + '!)' : ''}`).join(', ')}</small></div>` : ''}</details>`;
  }

  // ---------- 29/80 galeria · 30 ranking geral · 66 rivalidades · 21 mercado ----------
  function galleryHtml() {
    const rows = [];
    V40.get('liga4-campeoes', []).forEach(c => rows.push({ comp: '♾️ Copa do Infinito', n: c.n, name: c.name, d: (c.at || '').slice(0, 10) }));
    V40.get('mundial-campeoes', []).forEach(c => rows.push({ comp: '🌀 Super Mundial', n: c.n, name: c.name, d: c.d }));
    (V40.get('extra-cup-champs', []) || []).forEach(c => rows.push({ comp: c.comp, n: c.n, name: c.name, d: c.d }));
    const count = {};
    rows.forEach(r => { count[r.name] = (count[r.name] || 0) + 1; });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 10);
    return `<div class="stat-card"><h4>🏛 Galeria de campeões</h4>${rows.length ? rows.slice().reverse().map(r => `<div class="v40-row"><span style="flex:1">🏆 <b>${esc(r.name)}</b><br><small class="v40-muted">${r.comp}${r.n ? ' · edição ' + r.n : ''}${r.d ? ' · ' + r.d.split('-').reverse().join('/') : ''}</small></span></div>`).join('') : '<p class="v40-muted">Nenhum campeão ainda — as finais são no fim da lista.</p>'}
      ${top.length ? `<h5 style="margin:8px 0 2px;">🏆 Troféus por time</h5>${top.map(n => `<div class="v40-row"><span style="flex:1">${esc(n)}</span><b>${count[n]}×</b></div>`).join('')}` : ''}</div>`;
  }
  function rankingGeralHtml(games) {
    const T = V40.futTeamTotals(games).filter(x => x.j);
    if (!T.length) return '';
    const tro = {}; V40.get('liga4-campeoes', []).concat(V40.get('mundial-campeoes', [])).forEach(c => { tro[c.pid] = (tro[c.pid] || 0) + 1; });
    const sc = x => x.p + (tro[x.T.pid] || 0) * 10;
    return `<details class="v40-help"><summary>🌍 Ranking geral (todos os campeonatos)</summary>${T.sort((a, b) => sc(b) - sc(a) || (b.gp - b.gc) - (a.gp - a.gc)).slice(0, 15).map((x, i) => `<div class="v40-row"><span style="width:2.2em;text-align:center;">${med(i)}</span><span style="flex:1">${x.T.icon || ''} ${esc(x.T.name)}<br><small class="v40-muted">${x.j}J ${x.v}V ${x.e}E ${x.d}D · ${x.gp}:${x.gc}${tro[x.T.pid] ? ` · ${tro[x.T.pid]}🏆` : ''}</small></span><b>${sc(x)}</b></div>`).join('')}<p class="v40-muted" style="font-size:.7rem;">Pontos de todos os jogos (vitória 3, empate 1) + 10 por título.</p></details>`;
  }
  function pairsOf(games) {
    const m = {};
    (games || []).forEach(gm => {
      if (!gm || !gm.A || !gm.B || !gm.r) return;
      const k = [gm.A.pid, gm.B.pid].sort().join('§');
      const s = V40.futEnsure(gm.id, gm.A, gm.B, gm.sc, gm.r);
      (m[k] = m[k] || []).push({ gm, s });
    });
    return m;
  }
  function rivalsHtml(games) {
    const m = pairsOf(games);
    const L = Object.values(m).filter(x => x.length >= 2).sort((a, b) => b.length - a.length).slice(0, 8);
    if (!L.length) return '';
    return `<details class="v40-help"><summary>🔥 Rivalidades (times que mais se enfrentaram)</summary>${L.map(x => { const A = x[0].gm.A, B = x[0].gm.B; let wa = 0, wb = 0, e = 0; x.forEach(({ gm }) => { const w = gm.r === 'a' ? gm.A.pid : gm.r === 'b' ? gm.B.pid : null; if (!w) e++; else if (w === A.pid) wa++; else wb++; }); return `<div class="v40-row"><span style="flex:1">${A.icon || ''} ${esc(A.name)} × ${esc(B.name)} ${B.icon || ''}</span><small>${x.length} jogos · ${wa}–${e}–${wb}</small></div>`; }).join('')}</details>`;
  }
  V40.openH2H = function () {
    const games = allGames(comps());
    const T = V40.futTeamTotals(games).map(x => x.T).sort((a, b) => a.name.localeCompare(b.name));
    if (T.length < 2) { V40.toast('Ainda não tem jogos suficientes.'); return; }
    const opts = T.map(t => `<option value="${esc(t.pid)}">${esc(t.name)}</option>`).join('');
    V40.modal(`<h3>⚔️ Confronto direto</h3><div class="v40-row"><select id="v40H2a" style="flex:1">${opts}</select><span>×</span><select id="v40H2b" style="flex:1">${opts}</select></div><div id="v40H2out"></div>`);
    const a = document.getElementById('v40H2a'), b = document.getElementById('v40H2b');
    b.selectedIndex = Math.min(1, T.length - 1);
    const draw = () => {
      const pa = a.value, pb = b.value;
      const L = games.filter(g => g.A && g.B && g.r && ((g.A.pid === pa && g.B.pid === pb) || (g.A.pid === pb && g.B.pid === pa)));
      let wa = 0, wb = 0, e = 0;
      const rows = L.map(g => { const s = V40.futEnsure(g.id, g.A, g.B, g.sc, g.r); const w = g.r === 'a' ? g.A.pid : g.r === 'b' ? g.B.pid : null; if (!w) e++; else if (w === pa) wa++; else wb++; return `<div class="v40-row"><span style="flex:1">${esc(g.A.name)} <b>${s ? s.ga : '?'}×${s ? s.gb : '?'}</b> ${esc(g.B.name)}<br><small class="v40-muted">${g.comp}</small></span>${V40.futWatchBtn && s ? V40.futWatchBtn(s, g.A, g.B, true) : ''}</div>`; }).join('');
      document.getElementById('v40H2out').innerHTML = L.length ? `<div class="stat-card" style="text-align:center;"><b>${wa}</b> vitórias × <b>${e}</b> empates × <b>${wb}</b> vitórias</div>${rows}` : '<p class="v40-muted">Esses dois ainda não se enfrentaram.</p>';
    };
    a.addEventListener('change', draw); b.addEventListener('change', draw); draw();
  };
  function marketHtml(stats) {
    const teams = V40.ligaStandings ? (() => { try { return V40.ligaStandings(V40.ligaTeams()); } catch (e) { return []; } })() : [];
    if (!teams.length || !stats.length) return '';
    const half = Math.ceil(teams.length / 2), lowPids = new Set(teams.slice(half).map(t => t.pid));
    const L = stats.filter(p => lowPids.has(p.t.pid) && p.j >= 2).sort((a, b) => bola(b) - bola(a)).slice(0, 5);
    if (!L.length) return '';
    const dest = teams.slice(0, 5);
    return `<details class="v40-help"><summary>🔁 Mercado da bola (rumores)</summary>${L.map((p, i) => `<div class="v40-row">${plBtn(p)}<small>👀 ${esc(dest[i % dest.length].name)} quer contratar</small></div>`).join('')}<p class="v40-muted" style="font-size:.7rem;">Só por diversão: os destaques de times da metade de baixo da Liga, "sondados" pelos de cima. Não muda os elencos.</p></details>`;
  }

  // ---------- encaixe na aba Artilharia ----------
  const art0 = V40.artHtml;
  V40.artHtml = function () {
    let html = art0.apply(this, arguments);
    const cs = comps().filter(c => c.started);
    const games = allGames(cs);
    const geral = games.length ? V40.futPlayerStats(games) : [];
    const geralPos = V40.futTeamOrder(games);
    const head = `<div class="stat-card"><h4>🌐 Geral — todos os campeonatos</h4>${geral.length ? `<h5 style="margin:6px 0 2px;">🥇 Artilheiros</h5>${V40.futRankHtml(geral, 'g', 10, geralPos)}<details class="v40-help"><summary>🅰️ Assistências</summary>${V40.futRankHtml(geral, 'a', 10, geralPos)}</details>${awardsHtml(geral, games)}${recordsHtml(games)}${rankingGeralHtml(games)}${rivalsHtml(games)}${marketHtml(geral)}` : '<p class="v40-muted">Sem jogos ainda.</p>'}
      <div class="dash-actions" style="margin-top:8px;"><button id="v40ArtH2H">⚔️ Confronto direto</button><button id="v40ArtInj">🚑 Lesões: ${V40.injuriesOn && V40.injuriesOn() ? 'ligadas' : 'desligadas'}</button><button id="v40ArtRel">⬇️ Rebaixamento: ${V40.get('liga-rebaixa', false) ? 'ligado' : 'desligado'}</button></div></div>`;
    // prêmios e recordes de cada campeonato
    cs.forEach(c => {
      const st = V40.futPlayerStats(c.games);
      const extra = awardsHtml(st, c.games) + recordsHtml(c.games);
      const marker = `<h4>${c.title}</h4>`;
      const i = html.indexOf(marker);
      if (i >= 0) { const j = html.indexOf('</details></div>', i); if (j >= 0) html = html.slice(0, j + 10) + extra + html.slice(j + 10); }
    });
    const i0 = html.indexOf('</div>') + 6;
    return html.slice(0, i0) + head + html.slice(i0) + galleryHtml();
  };
  const wire0 = V40.wireArt;
  V40.wireArt = function (el) {
    wire0.apply(this, arguments);
    const on = (id, fn) => { const e = (el || document).querySelector('#' + id); if (e) e.addEventListener('click', fn); };
    on('v40ArtH2H', V40.openH2H);
    on('v40ArtInj', () => V40.openInjuriesSetting && V40.openInjuriesSetting());
    on('v40ArtRel', () => { V40.set('liga-rebaixa', !V40.get('liga-rebaixa', false)); V40.renderLiga(); V40.toast(V40.get('liga-rebaixa', false) ? '⬇️ Zona de rebaixamento ligada na tabela (só visual)' : 'Rebaixamento desligado'); });
  };

  // ---------- 20 ficha com gráfico + selos ----------
  const pl0 = V40.openPlayer;
  V40.openPlayer = function (key) {
    pl0.apply(this, arguments);
    const box = document.getElementById('modalBox');
    if (!box) return;
    const cs = comps().filter(c => c.started);
    const rows = cs.map(c => ({ c, p: V40.futPlayerStats(c.games).find(x => x.t.pid + '¦' + x.n === key) })).filter(r => r.p);
    if (!rows.length) return;
    const sum = k => rows.reduce((a, r) => a + (r.p[k] || 0), 0);
    const rs = sum('rs'), rn = sum('rn'), gk = sum('gk');
    const badges = [];
    if (sum('ht')) badges.push(`🎩 ${sum('ht')} hat-trick${sum('ht') > 1 ? 's' : ''}`);
    if (sum('a') >= 10) badges.push('🅰️ Garçom');
    if (sum('g') >= 20) badges.push('🥇 Artilheiro Lendário');
    if (sum('cs') >= 5) badges.push('🧤 Paredão');
    if (sum('motm') >= 3) badges.push(`⭐ ${sum('motm')}× craque do jogo`);
    const mx = Math.max(1, ...rows.map(r => r.p.g + r.p.a));
    const chart = rows.map(r => `<div class="v40-bar"><span class="bl" style="width:9em;">${r.c.title.replace(/ · .*/, '')}</span><span class="bt"><span class="bf" style="width:${Math.max(2, 100 * r.p.g / mx)}%;background:#e8b84a"></span><span class="bf" style="width:${Math.max(0, 100 * r.p.a / mx)}%;background:#64b5f6"></span></span><span class="bv">${r.p.g}⚽ ${r.p.a}🅰️</span></div>`).join('');
    const extra = `<div class="stat-card" style="margin-top:8px;">
      ${badges.length ? `<div style="margin-bottom:6px;">${badges.map(b => `<span class="v40-tag">${b}</span>`).join(' ')}</div>` : ''}
      <div class="v40-row"><span style="flex:1">⭐ Nota média</span><b>${rn ? (rs / rn).toFixed(1) : '—'}</b></div>
      <div class="v40-row"><span style="flex:1">🟨 / 🟥</span><b>${sum('y')} / ${sum('r')}</b></div>
      ${sum('pg') ? `<div class="v40-row"><span style="flex:1">🎯 Gols de pênalti</span><b>${sum('pg')}</b></div>` : ''}
      ${sum('og') ? `<div class="v40-row"><span style="flex:1">🙈 Gols contra</span><b>${sum('og')}</b></div>` : ''}
      ${gk ? `<div class="v40-row"><span style="flex:1">🧤 No gol: jogos sem sofrer</span><b>${sum('cs')} de ${gk}</b></div><div class="v40-row"><span style="flex:1">🧤 Gols sofridos por jogo</span><b>${(sum('gc') / gk).toFixed(1)}</b></div>` : ''}
      <h5 style="margin:8px 0 2px;">📊 Gols e assistências por campeonato</h5>${chart}</div>`;
    box.insertAdjacentHTML('beforeend', extra);
  };

  // ---------- 27 rebaixamento (visual) e 76 posição depois do jogo ----------
  const liga0 = V40.renderLiga;
  V40.renderLiga = function () {
    const r = liga0.apply(this, arguments);
    try {
      if (V40.ligaTab === 'titulos' && V40.get('liga-rebaixa', false)) {
        const rows = [...document.querySelectorAll('#tabLiga .v40-l4row')];
        rows.slice(-4).forEach(x => x.classList.add('rebaixa'));
        if (rows.length > 4) rows[rows.length - 4].insertAdjacentHTML('beforebegin', '<div class="v40-muted" style="font-size:.7rem;text-align:center;margin:4px 0;">⬇️ zona de rebaixamento (Série B do Multiverso)</div>');
      }
    } catch (e) {}
    return r;
  };

  // ---------- 70 jogos de hoje na tela inicial ----------
  const home0 = V40.renderHomeExtra;
  if (home0) V40.renderHomeExtra = function () {
    const r = home0.apply(this, arguments);
    try {
      const box = document.getElementById('v40Home');
      if (box && !box.querySelector('.v40-fut-today') && !box.querySelector('#v40HomeLiga') && V40.ligaDaily) {
        const d = V40.ligaDaily(V40.ligaTeams());
        if (d && (d.left > 0 || d.minLeft > 0)) {
          const html = `<button class="v40-fut-today" id="v40HomeFutToday">⚽ Liga hoje: <b>${d.minLeft > 0 ? `faltam ${d.minLeft} jogo(s) obrigatório(s)` : `pode jogar mais ${d.left}`}</b> ›</button>`;
          const anchor = box.querySelector('.v40-cd-card') || box.querySelector('.v40-today-card');
          if (anchor) anchor.insertAdjacentHTML('afterend', html);
          const b = document.getElementById('v40HomeFutToday');
          if (b) b.addEventListener('click', () => { V40.ligaTab = 'jogos'; V40.set('liga-tab', 'jogos'); switchTab('tabLiga'); });
        }
      }
    } catch (e) {}
    return r;
  };
})();
