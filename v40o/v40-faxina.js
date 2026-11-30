/* =====================================================================
 * UCM Watchlist — v40.8.31 BETA — 🧹 Faxina (só roda na beta por enquanto)
 *  - Início mais limpo: fica Hoje, contagem/fim da lista, meta da semana, rodada da Liga e avisos.
 *    O resto vai pra "➕ Mais" (abre e fecha, lembra a escolha).
 *  - 🧩 Funções: você liga/desliga cada pacote novo (some da tela quando desligado).
 *  - 🧹 Espaço no aparelho: mostra quanto cada parte ocupa e limpa jogos antigos.
 *  - Corrige botão repetido da Liga na tela inicial.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (window.V40_MODE !== 'beta') return;   // ← só na beta até você aprovar

  const FEATS = [
    ['cron', '🗓 Cronograma extra', 'adiantar, semana lenta, ⏭ depois, mudanças'],
    ['lista', '📋 Lista extra', 'onde parei, tempo restante, ranking, diário, cápsula…'],
    ['telas', '🖥 Telas', 'você × internet, retrospectiva, crossovers, PDF, onde assistir'],
    ['partida', '⚽ Partida completa', 'cartões, substituições, notas, estádio, estatísticas'],
    ['numeros', '📊 Prêmios e recordes', 'Bola/Luva de Ouro, recordes, ranking geral, galeria'],
    ['copas', '🏟 Copas extras', 'a aba com as 15 copas'],
    ['diversao', '🎮 Diversão', 'bolão, técnico, pergunta do dia, moedas, álbum…'],
  ];
  const offs = () => V40.get('feat-off', []);
  V40.featOn = id => !offs().includes(id);

  // ---------- partida completa desligada → jogo "simples" ----------
  const enrich0 = V40.futEnrich;
  if (enrich0) V40.futEnrich = function (s) { if (!V40.featOn('partida')) return s; return enrich0.apply(this, arguments); };

  // ---------- início ----------
  const KEEP = ['v40-today-card', 'v40-cd-card', 'v40-liga-home', 'v40-faxina-keep'];
  function tidyHome() {
    const box = document.getElementById('v40Home');
    if (!box) return;
    // botão repetido da Liga (o antigo "Rodada do dia" já faz isso)
    box.querySelectorAll('#v40HomeFutToday').forEach(x => x.remove());
    // meta da semana e avisos saem do cartão da lista e ficam à vista
    const lc = box.querySelector('.v40-lista-card');
    let keep = box.querySelector('.v40-faxina-keep');
    if (!keep) { keep = document.createElement('div'); keep.className = 'v40-faxina-keep'; const cd = box.querySelector('.v40-cd-card') || box.querySelector('.v40-today-card'); if (cd) cd.insertAdjacentElement('afterend', keep); else box.prepend(keep); }
    keep.innerHTML = '';
    if (lc) {
      if (V40.featOn('lista')) { const wg = lc.querySelector('.v40-wg'); if (wg) keep.appendChild(wg); }
      lc.querySelectorAll('.v40-cx').forEach(x => keep.appendChild(x));
    }
    // desligados somem
    if (!V40.featOn('lista') && lc) lc.remove();
    if (!V40.featOn('diversao')) box.querySelectorAll('.v40-fun-card').forEach(x => x.remove());
    if (!V40.featOn('telas')) box.querySelectorAll('.v40-telas-actions').forEach(x => x.remove());
    if (!V40.featOn('cron')) box.querySelectorAll('.v40-cron-actions, .v40-postpone').forEach(x => x.remove());
    // o resto vai pro "➕ Mais"
    let more = box.querySelector('.v40-more');
    if (!more) {
      more = document.createElement('details'); more.className = 'v40-more';
      more.innerHTML = '<summary>➕ Mais (ferramentas, estatísticas, diversão)</summary><div class="v40-more-body"></div>';
      more.addEventListener('toggle', () => V40.set('home-more-open', more.open));
      box.appendChild(more);
    }
    more.open = !!V40.get('home-more-open', false);
    const body = more.querySelector('.v40-more-body');
    [...box.children].forEach(c => {
      if (c === more || KEEP.some(k => c.classList.contains(k))) return;
      body.appendChild(c);
    });
    box.appendChild(more);
  }
  const home0 = V40.renderHomeExtra;
  if (home0) V40.renderHomeExtra = function () { const r = home0.apply(this, arguments); try { tidyHome(); } catch (e) { console.error(e); } return r; };

  // ---------- Liga: some o que está desligado ----------
  const liga0 = V40.renderLiga;
  V40.renderLiga = function () {
    if (!V40.featOn('copas') && V40.ligaTab === 'copas') V40.ligaTab = 'jogos';
    const r = liga0.apply(this, arguments);
    try {
      const el = document.getElementById('tabLiga');
      if (!V40.featOn('copas')) el.querySelectorAll('[data-liga="copas"]').forEach(x => x.remove());
      if (!V40.featOn('diversao')) el.querySelectorAll('#v40BolBtn, #v40TkBtn, #v40HofBtn, #v40AlbBtn').forEach(x => x.remove());
      if (!V40.featOn('numeros') && V40.ligaTab === 'artilharia') {
        el.querySelectorAll('details.v40-help').forEach(d => { if (/Prêmios|Recordes|Ranking geral|Rivalidades|Mercado/.test(d.querySelector('summary') ? d.querySelector('summary').textContent : '')) d.remove(); });
        el.querySelectorAll('.stat-card').forEach(c => { if (/Galeria de campeões/.test(c.textContent)) c.remove(); });
      }
    } catch (e) {}
    return r;
  };
  // item: botões que somem
  const deco0 = window.v40DecorateRow;
  if (deco0) window.v40DecorateRow = function (row, it) {
    const r = deco0.apply(this, arguments);
    try {
      if (!V40.featOn('telas')) row.querySelectorAll('[data-act="where"]').forEach(x => x.remove());
      if (!V40.featOn('lista')) row.querySelectorAll('[data-act="cinema"],[data-act="diary"],[data-act="skipeps"]').forEach(x => x.remove());
      if (!V40.featOn('cron')) row.querySelectorAll('[data-act="resumo"]').forEach(x => x.remove());
    } catch (e) {}
    return r;
  };

  // ---------- 🧩 Funções + 🧹 Espaço ----------
  V40.openFeatures = function () {
    const o = offs();
    V40.modal(`<h3>🧩 Funções</h3><p class="v40-muted">Desligue o que você não usa — some da tela (nada é apagado, dá pra ligar de novo).</p>
      ${FEATS.map(([id, nm, d]) => `<label class="v40-switch" style="display:flex;"><input type="checkbox" data-feat="${id}" ${o.includes(id) ? '' : 'checked'}><span>${nm}<br><small class="v40-muted">${d}</small></span></label>`).join('')}
      <button id="v40SpaceBtn" style="width:100%;margin-top:10px;">🧹 Espaço no aparelho</button>`);
    document.querySelectorAll('[data-feat]').forEach(c => c.addEventListener('change', () => {
      const L = offs().filter(x => x !== c.dataset.feat); if (!c.checked) L.push(c.dataset.feat);
      V40.set('feat-off', L);
      try { V40.renderHomeExtra && V40.renderHomeExtra(); } catch (e) {}
      try { V40.renderLiga && V40.renderLiga(); } catch (e) {}
      try { render(); } catch (e) {}
    }));
    document.getElementById('v40SpaceBtn').addEventListener('click', V40.openSpace);
  };
  V40.openSpace = function () {
    const groups = {};
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), v = localStorage.getItem(k) || '';
      const sz = (k.length + v.length) * 2;
      total += sz;
      const g = /fut-sims/.test(k) ? '⚽ Jogos simulados' : /fut-cast/.test(k) ? '👥 Elencos baixados' : /items-v1/.test(k) ? '📋 Listas' : /snap|backup|guard/.test(k) ? '🛟 Cópias de segurança' : /eps|ep-/.test(k) ? '📺 Liga dos Episódios' : /cover|poster|ext/.test(k) ? '🖼 Capas e dados de fora' : '⚙️ Outros';
      groups[g] = (groups[g] || 0) + sz;
    }
    const mb = b => (b / 1048576).toFixed(2) + ' MB';
    const pct = Math.min(100, Math.round(100 * total / (5 * 1048576)));
    let nSims = 0; try { nSims = Object.keys(JSON.parse(localStorage.getItem('v40fut-sims-' + (window.V40_LIST || 'oficial')) || '{}')).length; } catch (e) {}
    V40.modal(`<h3>🧹 Espaço no aparelho</h3>
      <div class="stat-card"><div class="v40-big">${mb(total)}</div><small class="v40-muted">de ~5 MB que o navegador costuma dar (${pct}%)</small><div class="v40-today-bar" style="margin-top:6px;"><span class="fill" style="width:${pct}%"></span></div></div>
      ${Object.keys(groups).sort((a, b) => groups[b] - groups[a]).map(g => `<div class="v40-row"><span style="flex:1">${g}</span><b>${mb(groups[g])}</b></div>`).join('')}
      <p class="v40-muted" style="font-size:.75rem;">${nSims} jogos simulados guardados. Os gols dos jogos antigos continuam contando na artilharia mesmo se o "replay" for apagado (eles são refeitos pelo placar).</p>
      <button id="v40TrimSims" style="width:100%;">🧹 Guardar só os 800 jogos mais recentes</button>`);
    document.getElementById('v40TrimSims').addEventListener('click', () => {
      const K = 'v40fut-sims-' + (window.V40_LIST || 'oficial');
      try { const all = JSON.parse(localStorage.getItem(K) || '{}'); const ks = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)); ks.slice(800).forEach(k => delete all[k]); localStorage.setItem(K, JSON.stringify(all)); V40.toast(`🧹 ${Math.max(0, ks.length - 800)} jogos antigos apagados`); } catch (e) {}
      V40.openSpace();
    });
  };
  const cfg0 = V40.renderConfigExtra;
  if (cfg0) V40.renderConfigExtra = function () {
    const r = cfg0.apply(this, arguments);
    try {
      const btn = document.getElementById('v40CfgLayout');
      if (btn && !document.getElementById('v40CfgFeats')) { btn.insertAdjacentHTML('afterend', '<button id="v40CfgFeats">🧩 Funções (ligar/desligar) e 🧹 espaço</button>'); document.getElementById('v40CfgFeats').addEventListener('click', V40.openFeatures); }
    } catch (e) {}
    return r;
  };
})();
