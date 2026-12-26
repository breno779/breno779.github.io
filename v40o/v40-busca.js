/* =====================================================================
 * UCM Watchlist — v40.12.21 — 🔎 Buscar partida (26/12/2026, pedido)
 *
 *  Botão "🔎 Partidas" na fileira de abas da Liga. Abre uma busca em TODOS os campeonatos
 *  (Ranking Geral, Ligas e copas das temporadas, Liga da Balsa, Super Mundial, copas extras,
 *  fim da lista…): digita um time (ou dois, "Thor × Loki"), filtra por campeonato e
 *  toca em 📺 pra ver o replay. Jogo cujo replay foi apagado pra liberar espaço é recriado
 *  com o mesmo placar.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40) return;
  const esc = s => V40.esc ? V40.esc(s) : String(s == null ? '' : s);
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function allGames() {
    const out = [];
    (V40.artSources || []).forEach(fn => {
      let comps = [];
      try { comps = fn() || []; } catch (e) { comps = []; }
      comps.forEach(c => (c.games || []).forEach((g, i) => { if (g && g.A && g.B && g.id) out.push({ id: g.id, A: g.A, B: g.B, sc: g.sc, r: g.r, comp: c.title || c.key, order: c.order || 0, i }); }));
    });
    const sims = V40.futSimsAll ? V40.futSimsAll() : {};
    out.forEach(g => { const s = sims[g.id]; g.at = s ? s.at : 0; g.has = !!s; });
    // mais novos primeiro (com replay guardado: pela hora; sem: pela ordem do campeonato)
    out.sort((a, b) => (b.at - a.at) || (b.order - a.order) || (b.i - a.i));
    return out;
  }
  const scoreTxt = g => {
    const sc = Array.isArray(g.sc) ? g.sc : null;
    if (sc) return `${sc[0]} × ${sc[1]}${sc.length > 3 ? ` (pên. ${sc[2]}×${sc[3]})` : ''}`;
    return g.r === 'a' ? 'venceu o 1º' : g.r === 'b' ? 'venceu o 2º' : g.r === 'd' ? 'empate' : '—';
  };

  async function watch(g) {
    const sims = V40.futSimsAll ? V40.futSimsAll() : {};
    const st = sims[g.id];
    if (st && st.s) {
      let s = V40.futUnpackEx ? V40.futUnpackEx(st.s) : st.s;
      // replay guardado com os times na ordem contrária
      if (st.a && g.B.pid && st.a === g.B.pid && V40.futFlip) s = V40.futFlip(s);
      V40.futWatch(s, g.A, g.B); return;
    }
    // sem replay guardado: recria com o mesmo placar
    let la = [], lb = [];
    try { [la, lb] = await Promise.race([V40.futPrepare(g.A.pid, V40.teamCastDesc ? V40.teamCastDesc(g.A) : '', g.B.pid, V40.teamCastDesc ? V40.teamCastDesc(g.B) : ''), new Promise(x => setTimeout(() => x([[], []]), 5000))]) || [[], []]; } catch (e) {}
    const sc = Array.isArray(g.sc) ? g.sc : null;
    const sm = V40.futReplay ? V40.futReplay(V40.teamStrength ? V40.teamStrength(g.A) || 7 : 7, V40.teamStrength ? V40.teamStrength(g.B) || 7 : 7, false, la, lb, g.r, sc) : null;
    if (sm) { if (sc && sc.length > 3) sm.pen = [sc[2], sc[3]]; V40.futWatch(sm, g.A, g.B); }
    else V40.toast('Não deu pra montar o replay desse jogo');
  }

  V40.openMatchSearch = function () {
    const G = allGames();
    const comps = [...new Set(G.map(g => g.comp))];
    const box = V40.modal(`<h3>🔎 Buscar partida</h3>
      <p class="v40-muted" style="margin:0 0 8px">${G.length} jogos em ${comps.length} campeonatos. Digite um time — ou dois, tipo <b>Thor × Loki</b>.</p>
      <input id="v40MsQ" class="v40-input" placeholder="Time (ou Time 1 × Time 2)" autocomplete="off" style="width:100%;margin-bottom:8px">
      <select id="v40MsC" class="v40-input" style="width:100%;margin-bottom:10px"><option value="">Todos os campeonatos</option>${comps.map(c => `<option>${esc(c)}</option>`).join('')}</select>
      <div id="v40MsL" style="max-height:60vh;overflow:auto"></div>`);
    const q = box.querySelector('#v40MsQ'), cs = box.querySelector('#v40MsC'), L = box.querySelector('#v40MsL');
    let shown = [];
    const draw = () => {
      const parts = norm(q.value).split(/\s*(?:×|\bx\b|\bvs\.?\b|\bcontra\b)\s*/).map(s => s.trim()).filter(Boolean);
      const c = cs.value;
      shown = G.filter(g => (!c || g.comp === c) && parts.every(p => norm(g.A.name).includes(p) || norm(g.B.name).includes(p)) && (parts.length < 2 || (norm(g.A.name).includes(parts[0]) && norm(g.B.name).includes(parts[1])) || (norm(g.A.name).includes(parts[1]) && norm(g.B.name).includes(parts[0])))).slice(0, 80);
      L.innerHTML = shown.length ? shown.map((g, i) => `<div class="v40-l4m" style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--line)">
          <div style="flex:1;min-width:0"><div>${esc(g.A.icon || '')} ${esc(g.A.name)} <b>${esc(scoreTxt(g))}</b> ${esc(g.B.name)} ${esc(g.B.icon || '')}</div>
          <small class="v40-muted">${esc(g.comp)}${g.at ? ' · ' + new Date(g.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''}</small></div>
          <button class="v40-fut-watch sm" data-ms="${i}" title="${g.has ? 'Ver o replay' : 'Replay recriado com o mesmo placar'}">📺${g.has ? '' : '↻'}</button></div>`).join('')
        : '<p class="v40-muted">Nenhum jogo encontrado.</p>';
      L.querySelectorAll('[data-ms]').forEach(b => b.addEventListener('click', () => watch(shown[+b.dataset.ms])));
    };
    q.addEventListener('input', draw); cs.addEventListener('change', draw);
    draw(); setTimeout(() => q.focus(), 100);
  };

  // botão na fileira de abas da Liga
  const r0 = V40.renderLiga;
  if (typeof r0 === 'function') V40.renderLiga = function () {
    const r = r0.apply(this, arguments);
    try {
      const row = document.querySelector('.v40-tabgroups');
      if (row && !row.querySelector('#v40MsBtn')) {
        const b = document.createElement('button'); b.id = 'v40MsBtn'; b.textContent = '🔎 Partidas';
        b.addEventListener('click', e => { e.stopPropagation(); V40.openMatchSearch(); });
        row.appendChild(b);
      }
    } catch (e) {}
    return r;
  };
})();
