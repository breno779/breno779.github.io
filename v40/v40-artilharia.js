/* =====================================================================
 * UCM Watchlist — v40.8.20 — ⚽ Aba Artilharia (pedido em 30/11/2026)
 *  - Artilheiros e assistências de TODOS os campeonatos numa aba só (depois do Histórico)
 *  - Campeonato que ainda não começou aparece só com o nome
 *  - Toque no nome do personagem: ficha com time (série/temporada, episódio ou filme),
 *    jogos, gols e assistências em cada campeonato e no total
 *  - Conta todos os jogos que já teve (assistências dos jogos antigos são reconstruídas
 *    com sorteio fixo, iguais em qualquer aparelho)
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  let cache = null;

  function collect() {
    const out = [];
    (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => out.push(c)); } catch (e) {} });
    out.sort((a, b) => (a.order || 9) - (b.order || 9));
    out.forEach(c => { c.stats = c.started ? V40.futPlayerStats(c.games) : []; c.pos = c.started ? V40.futTeamOrder(c.games) : {}; });
    cache = out;
    return out;
  }

  function teamKind(t) {
    if (!t) return '';
    const d = V40.teamCastDesc ? V40.teamCastDesc(t) : null;
    if (d && d.type === 'season') return `Série · temporada ${d.season}`;
    if (d && d.type === 'ep') return `Episódio · T${d.s}E${d.n}`;
    if (t.kind === 'serie') return 'Série';
    if (t.kind === 'ep' || /T\d+E\d+/.test(t.name || '')) return 'Episódio';
    return 'Filme';
  }

  V40.artHtml = function () {
    const comps = collect();
    const head = `<div class="stat-card"><h4>⚽ Artilharia</h4><p class="v40-muted" style="margin:0;">Gols e assistências de todos os jogos de cada campeonato. Toque no nome do personagem pra ver a ficha dele.</p></div>`;
    const cards = comps.map(c => {
      if (!c.started) return `<div class="stat-card"><h4>${c.title}</h4><p class="v40-muted" style="margin:0;">Ainda não começou.</p></div>`;
      const n = c.games.filter(g => g && g.A && g.B && g.r).length;
      return `<div class="stat-card"><h4>${c.title}</h4><p class="v40-muted" style="margin:0 0 6px;font-size:.75rem;">${n} jogo${n === 1 ? '' : 's'} disputado${n === 1 ? '' : 's'}</p>
        <h5 style="margin:6px 0 2px;">🥇 Artilheiros · top 10</h5>${V40.futRankHtml(c.stats, 'g', 10, c.pos)}
        <details class="v40-help"><summary>🅰️ Assistências · top 10</summary>${V40.futRankHtml(c.stats, 'a', 10, c.pos)}</details></div>`;
    }).join('');
    return head + cards;
  };

  V40.openPlayer = function (key) {
    const comps = cache || collect();
    const rows = [];
    let T = null, name = '';
    comps.forEach(c => {
      const p = (c.stats || []).find(x => x.t.pid + '¦' + x.n === key);
      if (p) { rows.push({ c, p }); T = T || p.t; name = p.n; }
    });
    if (!rows.length) return;
    const tot = rows.reduce((a, r) => ({ j: a.j + r.p.j, g: a.g + r.p.g, a: a.a + r.p.a }), { j: 0, g: 0, a: 0 });
    const box = (v, l) => `<div class="stat-card" style="flex:1;text-align:center;margin:0;"><div class="v40-big" style="font-size:1.6rem;">${v}</div><small class="v40-muted">${l}</small></div>`;
    V40.modal(`<h3 style="margin:0 0 2px;">${V40.esc(name)}</h3>
      <p style="margin:0 0 10px;">${T.icon || ''} <b>${V40.esc(T.name)}</b><br><small class="v40-muted">${teamKind(T)}</small></p>
      <div style="display:flex;gap:8px;margin-bottom:10px;">${box(tot.j, 'jogos')}${box(tot.g, 'gols ⚽')}${box(tot.a, 'assistências 🅰️')}</div>
      <h4 style="margin:8px 0 4px;">Por campeonato</h4>
      ${rows.map(r => `<div class="v40-row"><span style="flex:1">${r.c.title}</span><small style="font-family:'JetBrains Mono',monospace;white-space:nowrap;">${r.p.j} J · ${r.p.g} ⚽ · ${r.p.a} 🅰️</small></div>`).join('')}
      <p class="v40-muted" style="margin:8px 0 0;font-size:.72rem;">Jogos = partidas em que estava escalado.</p>`);
  };

  V40.wireArt = function (el) {
    (el || document).querySelectorAll('[data-player]').forEach(b => b.addEventListener('click', () => V40.openPlayer(b.dataset.player)));
  };
})();
