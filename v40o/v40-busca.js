/* =====================================================================
 * UCM Watchlist — v40.12.22 — 🔎 Procurar jogo em TODOS os campeonatos (26/12/2026, pedido)
 *
 *  O mesmo cartão "🔎 Procurar jogo" do Ranking Geral (dois campos: digita o nome e escolhe
 *  o time) agora aparece embaixo da faixa de cada campeonato: Liga de cada temporada, Copa do
 *  Infinito, Nexus, Recopa, Copa Quântica, Liga da Balsa, Repescagem, Super Mundial, copas
 *  extras, Liga do Infinito (Doomsday)… Mostra o(s) jogo(s) entre os dois naquele campeonato,
 *  com placar e 📺 replay (se o replay não estiver guardado, recria com o mesmo placar).
 *  Escolhendo só um time, mostra todos os jogos dele ali.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40 || (window.V40_MODE !== 'oficial' && window.V40_MODE !== 'beta')) return;
  const esc = s => V40.esc ? V40.esc(s) : String(s == null ? '' : s);
  const norm = x => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

  // ---------- jogos de cada campeonato ----------
  function seasonLeague(k) {
    const st = V40.get('temp' + k, null); if (!st || !st.res) return null;
    const live = V40._fim && V40._fim.liveBy ? V40._fim.liveBy() : {};
    const dq = V40.ligaDQ ? V40.ligaDQ() : {};
    const tm = n => { const p = (st.teams || [])[n]; return live[p] || dq[p] || (p ? { pid: p, name: '(saiu)', icon: '❔' } : null); };
    const games = Object.keys(st.res).map(key => { const [i, j] = key.split('_').map(Number); const A = tm(i), B = tm(j); return A && B ? { A, B, r: st.res[key], sc: (st.sc || {})[key], id: 'tl' + k + '|' + key } : null; }).filter(Boolean);
    let teams = []; try { teams = V40._tempStand(k).map(x => x.t); } catch (e) {}
    return { teams, games };
  }
  function fromArt(test) {
    const games = [];
    (V40.artSources || []).forEach(fn => { let cs = []; try { cs = fn() || []; } catch (e) {} cs.forEach(c => { if (test(String(c.title || ''))) (c.games || []).forEach(g => { if (g && g.A && g.B) games.push(g); }); }); });
    if (!games.length) return null;
    const by = {}; games.forEach(g => { by[g.A.pid || g.A.name] = g.A; by[g.B.pid || g.B.name] = g.B; });
    return { teams: Object.values(by), games };
  }
  // faixa do campeonato → jogos
  function dataFor(title, sub) {
    const T = (sub.match(/TEMPORADA (\d+)/) || [])[1];
    const ed = (sub.match(/EDIÇÃO (\d+)/) || [])[1];
    if (title === 'RANKING GERAL') return null;   // já tem o dele
    if (title === 'LIGA' && T) return seasonLeague(+T);
    const name = norm(title);
    return fromArt(t => { const n = norm(t); if (!n.includes(name)) return false; if (T) return new RegExp('\\bt' + T + '\\b').test(n); if (ed) return n.includes('edicao ' + ed) || !/edicao \d/.test(n); return true; });
  }

  // ---------- replay ----------
  async function watch(g) {
    const sims = V40.futSimsAll ? V40.futSimsAll() : {};
    const st = g.id && sims[g.id];
    if (st && st.s) {
      let s = V40.futUnpackEx ? V40.futUnpackEx(st.s) : st.s;
      if (st.a && g.B.pid && st.a === g.B.pid && V40.futFlip) s = V40.futFlip(s);
      V40.futWatch(s, g.A, g.B); return;
    }
    let la = [], lb = [];
    try { [la, lb] = await Promise.race([V40.futPrepare(g.A.pid, V40.teamCastDesc ? V40.teamCastDesc(g.A) : '', g.B.pid, V40.teamCastDesc ? V40.teamCastDesc(g.B) : ''), new Promise(x => setTimeout(() => x([[], []]), 5000))]) || [[], []]; } catch (e) {}
    const sc = Array.isArray(g.sc) ? g.sc : null;
    const str = t => (V40.teamStrength ? V40.teamStrength(t) : 0) || 7;
    const sm = V40.futReplay ? V40.futReplay(str(g.A), str(g.B), false, la, lb, g.r, sc) : null;
    if (sm) { if (sc && sc.length > 3) sm.pen = [sc[2], sc[3]]; V40.futWatch(sm, g.A, g.B); }
    else V40.toast('Não deu pra montar o replay desse jogo');
  }
  const scoreTxt = g => { const sc = Array.isArray(g.sc) ? g.sc : null; if (sc) return `${sc[0]} × ${sc[1]}${sc.length > 3 ? ` <small>(pên. ${sc[2]}×${sc[3]})</small>` : ''}`; return g.r === 'd' ? 'empate' : '✓'; };

  // ---------- cartão ----------
  const SEL = {};   // escolha de cada campeonato (só enquanto o app está aberto)
  function cardHtml(key, D) {
    const s = SEL[key] || {};
    const opts = id => `<option value="">— escolha —</option>` + D.teams.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt')).map(t => `<option value="${esc(t.pid || t.name)}" ${s[id] === (t.pid || t.name) ? 'selected' : ''}>${esc((t.icon || '') + ' ' + t.name)}</option>`).join('');
    const pidOf = t => t.pid || t.name;
    let res = '';
    if (s.a || s.b) {
      const L = D.games.filter(g => { const pa = pidOf(g.A), pb = pidOf(g.B); if (s.a && s.b) return (pa === s.a && pb === s.b) || (pa === s.b && pb === s.a); const x = s.a || s.b; return pa === x || pb === x; });
      res = L.length ? L.slice(-40).reverse().map((g, i) => `<div class="v40-row" style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><span style="flex:1">${esc((g.A.icon || '') + ' ' + g.A.name)} <b>${scoreTxt(g)}</b> ${esc(g.B.name + ' ' + (g.B.icon || ''))}${g.label ? ` <small class="v40-muted">· ${esc(g.label)}</small>` : ''}</span><button class="v40-fut-watch sm" data-msg="${i}" title="Ver o jogo">📺</button></div>`).join('')
        : `<p class="v40-muted" style="margin:6px 0 0">${s.a && s.b ? 'Esses dois ainda não se enfrentaram neste campeonato.' : 'Esse time ainda não jogou neste campeonato.'}</p>`;
      SEL[key]._list = L.slice(-40).reverse();
    }
    return `<h4>🔎 Procurar jogo</h4>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
        <div style="flex:1;min-width:9em;display:flex;flex-direction:column;gap:4px;"><input type="search" class="v40-find-q" data-for="a" placeholder="🔍 Digite o nome…" autocomplete="off" style="width:100%;box-sizing:border-box"><select data-sel="a" style="width:100%">${opts('a')}</select></div>
        <b>×</b>
        <div style="flex:1;min-width:9em;display:flex;flex-direction:column;gap:4px;"><input type="search" class="v40-find-q" data-for="b" placeholder="🔍 Digite o nome…" autocomplete="off" style="width:100%;box-sizing:border-box"><select data-sel="b" style="width:100%">${opts('b')}</select></div>
        ${s.a || s.b ? '<button data-clr="1" title="Limpar">✕</button>' : ''}
      </div>${res ? `<div style="margin-top:8px;">${res}</div>` : ''}
      <p class="v40-muted" style="margin:6px 0 0;font-size:.72rem;">Escolha dois times pra ver o confronto, ou um só pra ver todos os jogos dele neste campeonato. 📺 abre o replay.</p>`;
  }
  function wire(card, key, D) {
    const redraw = () => { card.innerHTML = cardHtml(key, D); wire(card, key, D); };
    card.querySelectorAll('select[data-sel]').forEach(sl => sl.addEventListener('change', () => { SEL[key] = SEL[key] || {}; SEL[key][sl.dataset.sel] = sl.value; redraw(); }));
    const c = card.querySelector('[data-clr]'); if (c) c.addEventListener('click', () => { SEL[key] = {}; redraw(); });
    card.querySelectorAll('[data-msg]').forEach(b => b.addEventListener('click', () => { const g = (SEL[key]._list || [])[+b.dataset.msg]; if (g) watch(g); }));
    card.querySelectorAll('.v40-find-q').forEach(q => {
      const sl = card.querySelector(`select[data-sel="${q.dataset.for}"]`); if (!sl) return;
      const all = [...sl.options].map(o => { const n = norm(o.textContent); return { v: o.value, t: o.textContent, n, c: n.replace(/ /g, '') }; });
      q.addEventListener('input', () => {
        const words = norm(q.value).split(' ').filter(Boolean), cur = sl.value;
        const hit = all.filter(o => !o.v || words.every(w => o.n.includes(w) || o.c.includes(w)));
        sl.innerHTML = hit.map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('');
        const real = hit.filter(o => o.v);
        if (words.length && real.length === 1) { sl.value = real[0].v; if (real[0].v !== cur) { SEL[key] = SEL[key] || {}; SEL[key][q.dataset.for] = sl.value; redraw(); } }
        else sl.value = hit.some(o => o.v === cur) ? cur : '';
      });
    });
  }
  function scan() {
    document.querySelectorAll('.stat-card.vxc > .vxc-banner').forEach(bn => {
      const card = bn.parentElement;
      if (card.dataset.msf) return;
      const title = (bn.querySelector('.vxc-t') || {}).textContent || '';
      const sub = Array.from(bn.querySelectorAll('.vxc-s,.vxc-e')).map(x => x.textContent).join(' ');
      let D = null; try { D = dataFor(title.trim(), sub); } catch (e) { D = null; }
      card.dataset.msf = '1';
      if (!D || !D.teams.length) return;
      const key = title + '|' + sub;
      // 26/12 (pedido): fica EM CIMA, logo abaixo da faixa/legenda, antes da tabela
      const f = document.createElement('div');
      f.className = 'v40-finder vxf';
      f.style.cssText = 'margin:8px 0 12px;padding:10px 12px;border:1px solid rgba(255,255,255,.12);border-radius:14px;background:rgba(0,0,0,.18)';
      f.innerHTML = cardHtml(key, D);
      wire(f, key, D);
      let at = null; const q = card.querySelector('input[type=search]:not(.v40-find-q), table, .v40-row');
      if (q) { at = q; while (at && at.parentElement !== card) at = at.parentElement; }
      if (at && at !== bn) card.insertBefore(f, at); else bn.after(f);
    });
  }
  let rq = 0;
  const start = () => { if (!document.body) return setTimeout(start, 50); scan(); new MutationObserver(() => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; try { scan(); } catch (e) {} }); }).observe(document.body, { childList: true, subtree: true }); };
  start();
})();
