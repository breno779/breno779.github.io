/* =====================================================================
 * UCM Watchlist — v40.8.26 — 🖥 Telas e dados (plano da v40.8.30, fase 3)
 *  36 ⏰ lembretes (já existia; agora a tela inicial tem atalho e o calendário leva as estreias)
 *  39 🌐 você × internet       40/41 🗓 retrospectiva do período (Maratona Doomsday, ano, livre)
 *  43/44 🔀 mapa de crossovers 45 📍 onde assistir           93 🖨 exportar em PDF
 *  94 📲 atalhos do app (Hoje / Lista / Liga) direto da tela do celular
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const name = it => (V40.cleanName ? V40.cleanName(it) : it.text);
  const kindOf = it => { try { return simpleKind(it); } catch (e) { return 'filme'; } };

  // ---------- 39 🌐 você × internet ----------
  V40.openVsInternet = function () {
    const rows = [];
    items.forEach(it => {
      const my = V40.effRating(it);
      const info = V40.extInfo ? V40.extInfo(it) : null;
      const net = info && (info.vote || info.ratingTv);
      if (my > 0 && net) rows.push({ it, my, net: Math.round(net * 10) / 10, d: Math.round((my - net) * 10) / 10 });
    });
    if (!rows.length) {
      V40.modal(`<h3>🌐 Você × internet</h3><p class="v40-muted">Ainda não tenho a nota do público dos seus títulos. Ela vem dos "dados de fora" (Config ▸ 🌐 Dados de fora): com a chave do TMDB no aparelho ou pelo TVmaze nas séries. Depois de buscar, volte aqui.</p>`);
      return;
    }
    const avg = rows.reduce((a, r) => a + r.d, 0) / rows.length;
    const row = r => `<div class="v40-row"><span style="flex:1">${V40.esc(name(r.it))}</span><small style="font-family:'JetBrains Mono',monospace;white-space:nowrap;">você ${r.my} · público ${r.net} · <b style="color:${r.d >= 0 ? '#81c784' : '#e57373'}">${r.d > 0 ? '+' : ''}${r.d}</b></small></div>`;
    V40.modal(`<h3>🌐 Você × internet</h3>
      <div class="stat-card" style="text-align:center;"><div class="v40-big">${avg > 0 ? '+' : ''}${avg.toFixed(1)}</div><small class="v40-muted">em média você dá ${avg >= 0 ? 'mais' : 'menos'} que o público (${rows.length} títulos)</small></div>
      <h4 style="margin:10px 0 4px;">😍 Você gostou bem mais</h4>${rows.slice().sort((a, b) => b.d - a.d).slice(0, 8).map(row).join('')}
      <h4 style="margin:10px 0 4px;">😒 Você gostou bem menos</h4>${rows.slice().sort((a, b) => a.d - b.d).slice(0, 8).map(row).join('')}
      <p class="v40-muted" style="font-size:.72rem;">Público = TMDB (ou TVmaze nas séries), escala de 0 a 10.</p>`);
  };

  // ---------- 40/41 🗓 retrospectiva de um período ----------
  V40.periodStats = function (a, b) {
    const act = V40.activityByDay ? V40.activityByDay() : {};
    let eps = 0, titles = 0, days = 0;
    Object.keys(act).forEach(d => { if (d >= a && d <= b) { eps += act[d].eps || 0; titles += act[d].titles || 0; if ((act[d].eps || 0) + (act[d].titles || 0)) days++; } });
    const done = items.filter(it => it.done && it.completedAt && it.completedAt >= a && it.completedAt <= b);
    const rated = done.map(it => ({ it, r: V40.effRating(it) })).filter(x => x.r > 0).sort((x, y) => y.r - x.r);
    const mins = done.reduce((m, it) => { const k = kindOf(it); if (k === 'serie') { try { return m + (extractEpsCount(it.text) || 1) * perEpisodeMinutes(it); } catch (e) { return m; } } return m + (k === 'jogo' ? 0 : 130); }, 0);
    let games = 0;
    try { const all = JSON.parse(localStorage.getItem('v40fut-sims-' + (window.V40_LIST || 'oficial')) || '{}'); const t0 = Date.parse(a + 'T00:00:00'), t1 = Date.parse(b + 'T23:59:59'); Object.values(all).forEach(s => { if (s.at >= t0 && s.at <= t1) games++; }); } catch (e) {}
    return { eps, titles, days, done, rated, mins, games, avg: rated.length ? rated.reduce((s, x) => s + x.r, 0) / rated.length : 0 };
  };
  V40.openPeriodRecap = function (preset) {
    const t = V40.today();
    const presets = { maratona: ['2026-12-01', '2026-12-16', '🍿 Maratona Doomsday'], ano: [t.slice(0, 4) + '-01-01', t, `📅 ${t.slice(0, 4)} até agora`], mes: [t.slice(0, 7) + '-01', t, '🗓 Este mês'] };
    const [a, b, title] = presets[preset || 'maratona'] || presets.maratona;
    const S = V40.periodStats(a, b);
    const box = (v, l) => `<div class="stat-card" style="flex:1;text-align:center;margin:0;"><div class="v40-big" style="font-size:1.4rem;">${v}</div><small class="v40-muted">${l}</small></div>`;
    V40.modal(`<h3>${title}</h3><p class="v40-muted">${V40.fmtBR(a, true)} → ${V40.fmtBR(b, true)}${b > t ? ' (ainda rolando)' : ''}</p>
      <div class="dash-actions" style="margin-bottom:8px;"><button data-recap="maratona">🍿 Maratona</button><button data-recap="mes">🗓 Mês</button><button data-recap="ano">📅 Ano</button></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">${box(S.done.length, 'títulos concluídos')}${box(S.eps, 'episódios')}${box(Math.round(S.mins / 60) + 'h', 'de tela (aprox.)')}${box(S.avg ? S.avg.toFixed(1) : '—', 'nota média')}${box(S.days, 'dias assistindo')}${box(S.games, 'jogos simulados')}</div>
      ${S.rated.length ? `<h4 style="margin:10px 0 4px;">🏆 Melhores</h4>${S.rated.slice(0, 5).map(x => `<div class="v40-row"><span style="flex:1">${V40.esc(name(x.it))}</span><b>${x.r}</b></div>`).join('')}
      <h4 style="margin:10px 0 4px;">👎 Piores</h4>${S.rated.slice(-3).reverse().map(x => `<div class="v40-row"><span style="flex:1">${V40.esc(name(x.it))}</span><b>${x.r}</b></div>`).join('')}` : '<p class="v40-muted">Nenhum título concluído com nota nesse período ainda.</p>'}`);
    document.querySelectorAll('[data-recap]').forEach(btn => btn.addEventListener('click', () => V40.openPeriodRecap(btn.dataset.recap)));
  };

  // ---------- 43/44 🔀 mapa de crossovers ----------
  V40.openCrossMap = function () {
    let trios = [];
    try { trios = typeof TRIOS !== 'undefined' ? TRIOS : []; } catch (e) {}
    const groups = trios.map(c => {
      const its = c.keys.map(k => items.find(i => i.key === k)).filter(Boolean);
      if (its.length < 2) return '';
      return `<div class="stat-card"><h4>🔀 Intercaladas</h4>${its.map(i => `<div>• ${V40.esc(name(i))}${i.done ? ' ✅' : ''}</div>`).join('')}<p class="v40-muted" style="margin:4px 0 0;font-size:.75rem;">Vistas juntas, episódio a episódio, por causa dos crossovers entre elas.</p></div>`;
    }).join('');
    const links = sortItems(items.slice()).filter(it => /antes d[oa]|obrigat[óo]rio|depois d[oa]|ramifica|continua[çc][aã]o|crossover/i.test(it.text)).map(it => {
      const note = it.text.split(/\s[—-]\s/).slice(1).join(' — ') || it.text;
      return `<div class="v40-row"><span style="flex:1"><b>${V40.esc(name(it).split(' — ')[0])}</b><br><small class="v40-muted">${V40.esc(note)}</small></span>${it.done ? '✅' : (it.watchStart ? `<small>${V40.fmtBR(it.watchStart)}</small>` : '')}</div>`;
    }).join('');
    V40.modal(`<h3>🔀 Mapa de crossovers</h3>${groups || '<p class="v40-muted">Nenhuma série intercalada pendente.</p>'}<h4 style="margin:10px 0 4px;">🔗 Ligações na ordem da lista</h4>${links || '<p class="v40-muted">Nada.</p>'}
      <button id="v40CrossTl" style="width:100%;margin-top:8px;">🗺 Abrir a linha do tempo</button>`);
    const b = document.getElementById('v40CrossTl'); if (b) b.addEventListener('click', () => { closeModal(); V40.openTimeline && V40.openTimeline(); });
  };

  // ---------- 45 📍 onde assistir ----------
  V40.whereToWatch = function (it) {
    const q = encodeURIComponent(name(it).split(' — ')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim());
    window.open(`https://www.justwatch.com/br/busca?q=${q}`, '_blank', 'noopener');
  };

  // ---------- 93 🖨 exportar em PDF ----------
  V40.exportPdf = function (which) {
    const list = sortItems(items.filter(i => which === 'all' ? true : !i.done));
    let html = `<div class="v40-print"><h2>UCM Watchlist — ${which === 'all' ? 'lista completa' : 'o que falta'}</h2><p>${V40.fmtBR(V40.today(), true)} · ${list.length} itens${V40.endDate() ? ` · fim previsto ${V40.fmtBR(V40.endDate(), true)}` : ''}</p><table><tr><th>#</th><th>Título</th><th>Quando</th><th>Nota</th></tr>`;
    let phase = null;
    list.forEach((it, i) => {
      if (it.phase !== phase) { phase = it.phase; html += `<tr class="ph"><td colspan="4">${V40.esc(phase || '')}</td></tr>`; }
      const when = it.done ? `✓ ${it.completedAt ? V40.fmtBR(it.completedAt) : ''}` : (it.watchStart ? `${V40.fmtBR(it.watchStart)}${it.watchEnd && it.watchEnd !== it.watchStart ? '–' + V40.fmtBR(it.watchEnd) : ''}` : '');
      html += `<tr><td>${i + 1}</td><td>${V40.esc(name(it))}</td><td>${when}</td><td>${V40.effRating(it) || ''}</td></tr>`;
    });
    html += '</table></div>';
    const old = document.getElementById('v40PrintArea'); if (old) old.remove();
    const div = document.createElement('div'); div.id = 'v40PrintArea'; div.innerHTML = html;
    document.body.appendChild(div);
    document.body.classList.add('v40-printing');
    const done = () => { document.body.classList.remove('v40-printing'); div.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { try { window.print(); } catch (e) {} setTimeout(done, 60000); }, 100);
  };
  V40.openPdfMenu = function () {
    V40.modal(`<h3>🖨 Exportar em PDF</h3><p class="v40-muted">Abre a tela de impressão do aparelho — escolha "Salvar como PDF".</p>
      <div class="dash-actions"><button class="v40-primary" id="v40PdfPend">📋 Só o que falta</button><button id="v40PdfAll">📚 Lista completa</button></div>`);
    document.getElementById('v40PdfPend').addEventListener('click', () => { closeModal(); V40.exportPdf('pend'); });
    document.getElementById('v40PdfAll').addEventListener('click', () => { closeModal(); V40.exportPdf('all'); });
  };

  // ---------- 94 📲 atalhos (#hoje, #lista, #liga, #artilharia) ----------
  function goHash() {
    const h = (location.hash || '').replace('#', '');
    if (!h) return;
    const map = { hoje: 'tabInicio', lista: 'tabLista', liga: 'tabLiga', artilharia: 'tabLiga' };
    if (!map[h]) return;
    if (h === 'artilharia') { V40.ligaTab = 'artilharia'; V40.set('liga-tab', 'artilharia'); }
    try { switchTab(map[h]); } catch (e) {}
  }
  window.addEventListener('hashchange', goHash);
  setTimeout(goHash, 800);
  V40.openShortcuts = function () {
    const base = location.href.split('#')[0];
    V40.modal(`<h3>📲 Atalhos</h3><p class="v40-muted">Segure o ícone do app na tela do celular pra ver os atalhos (Android). Ou salve estes links na tela inicial (no iPhone: abra o link ▸ Compartilhar ▸ Adicionar à Tela de Início):</p>
      ${[['hoje', '🏠 Hoje'], ['lista', '🎬 Lista'], ['liga', '🥇 Liga'], ['artilharia', '⚽ Artilharia']].map(([h, l]) => `<div class="v40-row"><span style="flex:1">${l}</span><a href="${base}#${h}" target="_blank" rel="noopener">abrir</a></div>`).join('')}
      <p class="v40-muted" style="font-size:.72rem;">Widget de verdade (aquele quadradinho na tela) não dá pra fazer numa página da web — os atalhos são o mais perto disso.</p>`);
  };

  // ---------- tela inicial + item ----------
  function decorateHome() {
    const box = document.getElementById('v40Home');
    if (!box || box.querySelector('.v40-telas-actions')) return;
    const acts = box.querySelector('.v40-actions:last-of-type') || box.querySelector('.v40-actions');
    const html = `<div class="dash-actions v40-actions v40-telas-actions">
      <button id="v40TVs">🌐 Você × internet</button><button id="v40TRecap">🍿 Retrospectiva</button><button id="v40TCross">🔀 Crossovers</button>
      <button id="v40TPdf">🖨 PDF</button><button id="v40TShort">📲 Atalhos</button></div>`;
    if (acts) acts.insertAdjacentHTML('afterend', html); else box.insertAdjacentHTML('beforeend', html);
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
    on('v40TVs', V40.openVsInternet); on('v40TRecap', () => V40.openPeriodRecap(V40.today() >= '2026-12-01' && V40.today() <= '2026-12-31' ? 'maratona' : 'mes'));
    on('v40TCross', V40.openCrossMap); on('v40TPdf', V40.openPdfMenu); on('v40TShort', V40.openShortcuts);
  }
  const home0 = V40.renderHomeExtra;
  if (home0) V40.renderHomeExtra = function () { const r = home0.apply(this, arguments); try { decorateHome(); } catch (e) { console.error(e); } return r; };
  const deco0 = window.v40DecorateRow;
  if (deco0) window.v40DecorateRow = function (row, it) {
    const r = deco0.apply(this, arguments);
    try {
      const extra = row.querySelector('.v40-row-extra');
      if (false && extra && !extra.querySelector('[data-act="where"]') && kindOf(it) !== 'jogo') {
        const b = document.createElement('button'); b.dataset.act = 'where'; b.textContent = '📍 Onde assistir';
        b.addEventListener('click', ev => { ev.stopPropagation(); V40.whereToWatch(it); });
        extra.appendChild(b);
      }
    } catch (e) {}
    return r;
  };
})();
