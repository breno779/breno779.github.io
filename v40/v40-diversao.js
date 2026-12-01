/* =====================================================================
 * UCM Watchlist — v40.8.30 — 🎮 Diversão (plano da v40.8.30, fase 7 — final)
 *  46 🔮 Bolão (palpite antes do jogo da Liga)   47 ✋ modo técnico (você escala)
 *  48 ❓ pergunta do dia   49 🃏 card estilo FIFA   50 🏛 Hall da Fama
 *  95 🌟 personagem do dia   96 🎯 desafio semanal   97 📒 álbum de figurinhas
 *  98 🪙 moedas do Multiverso   99 🎨 temas novos (comprados com moedas)
 *  100 🔀 "E se…?" — a lista na ordem de lançamento
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const esc = s => V40.esc(String(s == null ? '' : s));
  const kindOf = it => { try { return simpleKind(it); } catch (e) { return 'filme'; } };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let x = hash(seed) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; }; };
  const monday = iso => { const d = new Date(iso + 'T12:00:00'); return V40.addDays(iso, -((d.getDay() + 6) % 7)); };

  function allGames() { const g = []; (V40.artSources || []).forEach(fn => { try { (fn() || []).forEach(c => { if (c.started) g.push(...c.games); }); } catch (e) {} }); return g; }
  let statsCache = null, statsAt = 0;
  const allStats = () => { if (!statsCache || Date.now() - statsAt > 5000) { statsCache = V40.futPlayerStats(allGames()).filter(p => !/^Figurante \d+$/.test(p.n)); statsAt = Date.now(); } return statsCache; };
  const sims = () => Object.values(V40.futSimsAll ? V40.futSimsAll() : {});

  // ---------- 98 🪙 moedas (ganhas = calculadas do que você fez; gastas = guardadas) ----------
  let coinCache = null, coinAt = 0;
  V40.coins = function () {
    if (coinCache && Date.now() - coinAt < 30000) return Object.assign({}, coinCache, { spent: V40.get('coins-spent', 0), have: Math.max(0, coinCache.earned - V40.get('coins-spent', 0)) });
    const act = V40.activityByDay ? V40.activityByDay() : {};
    let eps = 0, titles = 0; Object.values(act).forEach(x => { eps += x.eps || 0; titles += x.titles || 0; });
    const ach = (() => { try { return ACHIEVEMENTS.filter(a => { try { return a.test(items.filter(i => i.done).length, items.length, items); } catch (e) { return false; } }).length; } catch (e) { return 0; } })();
    const bonus = V40.get('coins-bonus', 0);
    const earned = eps + titles * 5 + Math.floor(sims().length / 5) + ach * 10 + bonus;
    const spent = V40.get('coins-spent', 0);
    coinCache = { earned, spent, have: Math.max(0, earned - spent) }; coinAt = Date.now();
    return coinCache;
  };
  const addBonus = n => { V40.set('coins-bonus', V40.get('coins-bonus', 0) + n); coinCache = null; };

  // ---------- 99 🎨 temas novos ----------
  const PREMIUM = [
    { id: 'stark', name: 'Stark Industries', gold: '#f2c14e', crimson: '#c0392b', cobalt: '#34495e', price: 150 },
    { id: 'wakanda', name: 'Wakanda', gold: '#b388ff', crimson: '#4a148c', cobalt: '#1b1b2f', price: 150 },
    { id: 'asgard', name: 'Asgard', gold: '#ffd54f', crimson: '#1565c0', cobalt: '#263238', price: 150 },
    { id: 'aranhaverso', name: 'Aranhaverso', gold: '#ff4081', crimson: '#d50000', cobalt: '#2979ff', price: 200 },
    { id: 'vigia', name: 'O Vigia', gold: '#80deea', crimson: '#00838f', cobalt: '#37474f', price: 250 },
  ];
  try { if (V40.HERO_THEMES) PREMIUM.forEach(p => { if (!V40.HERO_THEMES.some(x => x.id === 'p-' + p.id)) V40.HERO_THEMES.push({ id: 'p-' + p.id, name: `🪙 ${p.name}`, gold: p.gold, crimson: p.crimson, cobalt: p.cobalt }); }); } catch (e) {}
  const owned = () => V40.get('themes-owned', []);
  const th0 = V40.applyHeroTheme;
  if (th0) V40.applyHeroTheme = function (id) {
    const p = PREMIUM.find(x => 'p-' + x.id === id);
    if (p && !owned().includes(p.id)) {
      const c = V40.coins();
      if (c.have < p.price) { V40.toast(`🪙 O tema ${p.name} custa ${p.price} moedas — você tem ${c.have}.`); return; }
      if (!confirm(`Comprar o tema ${p.name} por ${p.price} moedas? (você tem ${c.have})`)) return;
      V40.set('coins-spent', V40.get('coins-spent', 0) + p.price);
      V40.set('themes-owned', owned().concat([p.id]));
    }
    return th0.apply(this, arguments);
  };
  V40.openShop = function () {
    const c = V40.coins();
    V40.modal(`<h3>🪙 Moedas do Multiverso</h3>
      <div class="stat-card" style="text-align:center;"><div class="v40-big">${c.have} 🪙</div><small class="v40-muted">ganhou ${c.earned} · gastou ${c.spent}</small></div>
      <p class="v40-muted" style="font-size:.75rem;">Ganha: 1 por episódio · 5 por título · 1 a cada 5 jogos simulados · 10 por troféu · bônus da pergunta do dia e do desafio da semana.</p>
      <h4 style="margin:10px 0 4px;">🎨 Temas</h4>${PREMIUM.map(p => `<div class="v40-row"><span class="sw" style="display:inline-flex;gap:2px;margin-right:6px;"><i style="width:12px;height:12px;border-radius:3px;background:${p.gold}"></i><i style="width:12px;height:12px;border-radius:3px;background:${p.crimson}"></i><i style="width:12px;height:12px;border-radius:3px;background:${p.cobalt}"></i></span><span style="flex:1">${esc(p.name)}</span><button data-buy="${p.id}">${owned().includes(p.id) ? 'Usar' : `${p.price} 🪙`}</button></div>`).join('')}`);
    document.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { V40.applyHeroTheme('p-' + b.dataset.buy); V40.openShop(); }));
  };

  // ---------- 95 🌟 personagem do dia ----------
  V40.personOfDay = function () {
    const st = allStats().filter(p => p.j);
    if (!st.length) return null;
    const r = rng('pod' + V40.today());
    return st[Math.floor(r() * st.length)];
  };
  // ---------- 96 🎯 desafio semanal ----------
  const CHALLENGES = [
    { id: 'eps15', txt: 'Marque 15 episódios', n: 15, prog: w => wkAct(w).eps },
    { id: 'tit3', txt: 'Conclua 3 títulos', n: 3, prog: w => wkAct(w).titles },
    { id: 'sim10', txt: 'Simule 10 jogos de futebol', n: 10, prog: w => sims().filter(s => s.at >= Date.parse(w + 'T00:00:00')).length },
    { id: 'rate5', txt: 'Dê nota a 5 episódios', n: 5, prog: w => (V40.activity || []).filter(e => e.type === 'eprate' && e.d >= w).length },
    { id: 'film8', txt: 'Veja 2 filmes com nota 8+', n: 2, prog: w => items.filter(i => i.done && kindOf(i) === 'filme' && i.completedAt >= w && V40.effRating(i) >= 8).length },
    { id: 'diary2', txt: 'Escreva 2 vezes no diário', n: 2, prog: w => items.reduce((s, i) => s + (i.diary || []).filter(x => x.d >= w).length, 0) },
  ];
  function wkAct(w) { const a = V40.activityByDay ? V40.activityByDay() : {}; let eps = 0, titles = 0; for (let i = 0; i < 7; i++) { const x = a[V40.addDays(w, i)]; if (x) { eps += x.eps || 0; titles += x.titles || 0; } } return { eps, titles }; }
  V40.weekChallenge = function () {
    const w = monday(V40.today());
    const c = CHALLENGES[hash('wk' + w) % CHALLENGES.length];
    const p = Math.min(c.n, c.prog(w) || 0);
    const paid = V40.get('wk-paid', {});
    if (p >= c.n && !paid[w]) { paid[w] = 1; V40.set('wk-paid', paid); addBonus(30); setTimeout(() => V40.toast('🎯 Desafio da semana cumprido! +30 🪙'), 300); }
    return { w, c, p, done: p >= c.n };
  };
  // ---------- 48 ❓ pergunta do dia ----------
  function makeQuestion() {
    const r = rng('q' + V40.today());
    const rated = items.filter(i => i.done && i.rating > 0 && kindOf(i) !== 'serie');
    const kinds = [];
    if (rated.length >= 4) kinds.push('nota');
    const ord = sortItems(items.slice());
    if (ord.length > 10) kinds.push('ordem');
    const st = allStats().filter(p => p.g > 0);
    if (st.length >= 2) kinds.push('gols');
    if (!kinds.length) return null;
    const k = kinds[Math.floor(r() * kinds.length)];
    if (k === 'nota') {
      const it = rated[Math.floor(r() * rated.length)];
      const right = it.rating;
      const opts = [right]; while (opts.length < 4) { const v = Math.max(1, Math.min(10, Math.round((right + (r() * 6 - 3)) * 2) / 2)); if (!opts.includes(v)) opts.push(v); }
      return { q: `Que nota você deu pra ${V40.cleanName(it)}?`, opts: opts.sort(() => r() - 0.5).map(String), a: String(right) };
    }
    if (k === 'ordem') {
      const i = Math.floor(r() * (ord.length - 6)), j = i + 1 + Math.floor(r() * 5);
      const A = ord[i], B = ord[j];
      return { q: 'Na cronologia da lista, o que vem ANTES?', opts: [V40.cleanName(A), V40.cleanName(B)].sort(() => r() - 0.5), a: V40.cleanName(A) };
    }
    const a = st[Math.floor(r() * st.length)]; let b = st[Math.floor(r() * st.length)]; let g = 0; while (b === a && g++ < 10) b = st[Math.floor(r() * st.length)];
    if (a.g === b.g) return { q: `Quem tem mais gols no futebol: ${a.n} ou ${b.n}?`, opts: [a.n, b.n, 'Empatados'], a: 'Empatados' };
    return { q: `Quem tem mais gols no futebol: ${a.n} ou ${b.n}?`, opts: [a.n, b.n, 'Empatados'], a: a.g > b.g ? a.n : b.n };
  }
  V40.openQuestion = function () {
    const Q = makeQuestion();
    const ans = V40.get('quiz', {});
    const t = V40.today();
    if (!Q) { V40.modal('<h3>❓ Pergunta do dia</h3><p class="v40-muted">Ainda não tenho dados suficientes pra perguntar. Volte depois de dar mais notas!</p>'); return; }
    const done = ans[t];
    V40.modal(`<h3>❓ Pergunta do dia</h3><p><b>${esc(Q.q)}</b></p>${Q.opts.map(o => `<button class="v40-quiz-opt ${done ? (o === Q.a ? 'ok' : (o === done.pick ? 'bad' : '')) : ''}" data-q="${esc(o)}" ${done ? 'disabled' : ''} style="display:block;width:100%;margin:4px 0;text-align:left;">${esc(o)}</button>`).join('')}
      ${done ? `<p>${done.ok ? '✅ Acertou! +10 🪙' : `❌ Era: <b>${esc(Q.a)}</b>`}</p>` : ''}<p class="v40-muted" style="font-size:.72rem;">${Object.values(ans).filter(x => x.ok).length} acertos em ${Object.keys(ans).length} dias.</p>`);
    if (!done) document.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
      const ok = b.dataset.q === Q.a;
      ans[t] = { pick: b.dataset.q, ok }; V40.set('quiz', ans);
      if (ok) addBonus(10);
      V40.openQuestion();
    }));
  };
  // ---------- 97 📒 álbum ----------
  V40.openAlbum = function () {
    const st = allStats().filter(p => p.j);
    const have = new Set(st.map(p => p.n));
    const all = new Set(have);
    try { Object.values(V40.FILM_CAST || {}).forEach(l => l.forEach(n => all.add(n))); } catch (e) {}
    try { const c = JSON.parse(localStorage.getItem('v40fut-cast') || '{}'); Object.values(c).forEach(x => (x.v || []).forEach(n => all.add(n))); } catch (e) {}
    [...all].forEach(n => { if (/^Figurante \d+$/.test(n)) all.delete(n); });
    const list = [...all].sort((a, b) => a.localeCompare(b));
    const pct = list.length ? Math.round(100 * [...have].filter(n => all.has(n)).length / list.length) : 0;
    const col = n => (V40.teamColors ? V40.teamColors(n).main : '#555');
    V40.modal(`<h3>📒 Álbum de figurinhas</h3><p class="v40-muted">Todo personagem que entra em campo vira figurinha. ${[...have].filter(n => all.has(n)).length} de ${list.length} (${pct}%).</p>
      <div class="v40-album">${list.map(n => have.has(n) ? `<span class="v40-stk" style="background:${col(n)}" title="${esc(n)}">${esc(n.split(' ').slice(0, 2).map(w => w[0]).join(''))}<small>${esc(n)}</small></span>` : `<span class="v40-stk lock" title="?">?<small>???</small></span>`).join('')}</div>`, true);
  };
  // ---------- 50 🏛 Hall da Fama ----------
  V40.openHallOfFame = function () {
    const st = allStats().filter(p => p.j);
    const top = (f, n) => st.filter(p => f(p) > 0).sort((a, b) => f(b) - f(a) || a.j - b.j).slice(0, n || 10);
    const row = (p, v, i) => `<div class="v40-row"><span style="width:2.2em;text-align:center;">${i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1) + 'º'}</span><button class="v40-linkbtn" data-player="${esc(p.t.pid)}¦${esc(p.n)}" style="flex:1;text-align:left;background:none;border:0;color:inherit;padding:0;font:inherit;cursor:pointer;"><b>${esc(p.n)}</b><br><small class="v40-muted">${p.t.icon || ''} ${esc(p.t.name)}</small></button><b>${v}</b></div>`;
    V40.modal(`<h3>🏛 Hall da Fama</h3><p class="v40-muted">Os maiores de todos os tempos, somando todos os campeonatos.</p>
      <h4 style="margin:8px 0 4px;">⚽ Gols</h4>${top(p => p.g).map((p, i) => row(p, p.g + ' ⚽', i)).join('') || '<p class="v40-muted">—</p>'}
      <h4 style="margin:8px 0 4px;">🅰️ Assistências</h4>${top(p => p.a, 5).map((p, i) => row(p, p.a + ' 🅰️', i)).join('') || '<p class="v40-muted">—</p>'}
      <h4 style="margin:8px 0 4px;">⭐ Craque do jogo</h4>${top(p => p.motm, 5).map((p, i) => row(p, p.motm + '×', i)).join('') || '<p class="v40-muted">—</p>'}
      <h4 style="margin:8px 0 4px;">🧤 Paredões</h4>${top(p => p.cs, 5).map((p, i) => row(p, p.cs + ' jogos sem sofrer', i)).join('') || '<p class="v40-muted">—</p>'}`);
    document.querySelectorAll('#modalBox [data-player]').forEach(b => b.addEventListener('click', () => V40.openPlayer(b.dataset.player)));
  };
  // ---------- 49 🃏 card estilo FIFA ----------
  V40.playerCard = function (key) {
    const st = allStats().filter(p => p.t.pid + '¦' + p.n === key);
    if (!st.length) return;
    const p = st.reduce((a, x) => { Object.keys(x).forEach(k => { if (typeof x[k] === 'number') a[k] = (a[k] || 0) + x[k]; }); a.n = x.n; a.t = x.t; return a; }, {});
    const avgR = p.rn ? p.rs / p.rn : 6;
    const ovr = Math.max(45, Math.min(99, Math.round(50 + avgR * 3 + p.g * 1.5 + p.a + p.motm * 2 + Math.min(10, p.j / 2))));
    const pos = p.gk > p.j / 2 ? 'GOL' : p.g >= p.a * 1.5 ? 'ATA' : p.a > p.g ? 'MEI' : 'ZAG';
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 500;
    const c = cv.getContext('2d');
    const col = V40.teamColors ? V40.teamColors(p.t.name) : { main: '#b6332c', trim: '#ffd' };
    const g = c.createLinearGradient(0, 0, 0, 500); g.addColorStop(0, '#f6d77a'); g.addColorStop(1, '#a87b22');
    c.fillStyle = g; c.beginPath(); c.moveTo(30, 10); c.lineTo(330, 10); c.lineTo(350, 60); c.lineTo(350, 420); c.lineTo(180, 490); c.lineTo(10, 420); c.lineTo(10, 60); c.closePath(); c.fill();
    c.fillStyle = '#2a1d05'; c.font = 'bold 64px system-ui'; c.fillText(String(ovr), 34, 86); c.font = 'bold 26px system-ui'; c.fillText(pos, 40, 118);
    c.fillStyle = col.main; c.beginPath(); c.arc(220, 120, 70, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 48px system-ui'; c.textAlign = 'center'; c.fillText(p.n.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase(), 220, 138);
    c.fillStyle = '#2a1d05'; c.font = 'bold 28px system-ui'; c.fillText(p.n.length > 20 ? p.n.slice(0, 19) + '…' : p.n, 180, 245);
    c.font = '16px system-ui'; c.fillText(p.t.name.length > 34 ? p.t.name.slice(0, 33) + '…' : p.t.name, 180, 272);
    const stats = [['GOL', p.g], ['ASS', p.a], ['JOG', p.j], ['NOT', avgR.toFixed(1)], ['CRQ', p.motm], ['HAT', p.ht]];
    c.font = 'bold 24px system-ui'; c.textAlign = 'left';
    stats.forEach(([k, v], i) => { const x = i < 3 ? 60 : 200, y = 320 + (i % 3) * 36; c.fillText(String(v), x, y); c.font = '20px system-ui'; c.fillText(k, x + 56, y); c.font = 'bold 24px system-ui'; });
    c.textAlign = 'center'; c.font = '13px system-ui'; c.fillText('UCM Watchlist · Multiverso FC', 180, 452);
    const url = cv.toDataURL('image/png');
    V40.modal(`<h3>🃏 Card</h3><img src="${url}" style="width:100%;max-width:300px;display:block;margin:0 auto;" alt="card"><a class="v40-primary" href="${url}" download="card-${esc(p.n).replace(/\s+/g, '-')}.png" style="display:block;text-align:center;margin-top:8px;">⬇️ Baixar imagem</a>`);
  };
  const pl0 = V40.openPlayer;
  if (pl0) V40.openPlayer = function (key) { pl0.apply(this, arguments); const box = document.getElementById('modalBox'); if (box && !box.querySelector('#v40CardBtn')) { box.insertAdjacentHTML('beforeend', '<button id="v40CardBtn" style="width:100%;margin-top:8px;">🃏 Card estilo FIFA</button>'); box.querySelector('#v40CardBtn').addEventListener('click', () => V40.playerCard(key)); } };

  // ---------- 100 🔀 E se…? ----------
  V40.openWhatIfOrder = function () {
    const backup = JSON.stringify(items), realSave = window.save;
    let end = null, first = [];
    const now = V40.endDate();
    try {
      window.save = function () {};
      const pend = items.filter(i => !i.done);
      const ph = pend.length ? pend[0].phase : null;
      const rel = it => (V40.releaseDate ? V40.releaseDate(it) : null) || '9999';
      pend.sort((a, b) => (rel(a) < rel(b) ? -1 : rel(a) > rel(b) ? 1 : 0)).forEach((it, i) => { it.phase = ph; it.order = 100000 + i; });
      V40.recalcAll();
      end = V40.endDate();
      first = sortItems(items.filter(i => !i.done)).slice(0, 8).map(i => [V40.cleanName(i), i.watchStart]);
    } catch (e) { console.error(e); }
    finally { items = JSON.parse(backup); window.save = realSave; }
    V40.modal(`<h3>🔀 E se…? Ordem de lançamento</h3><p class="v40-muted">Simulação: se você visse o que falta na ordem em que cada título saiu (em vez da cronologia). Nada muda na sua lista.</p>
      <div class="stat-card" style="text-align:center;">Fim: <b>${end ? V40.fmtBR(end, true) : '—'}</b> <small class="v40-muted">(hoje: ${now ? V40.fmtBR(now, true) : '—'})</small></div>
      <h4 style="margin:8px 0 4px;">Os próximos seriam</h4>${first.map(([n, d]) => `<div class="v40-row"><span style="flex:1">${esc(n)}</span><small>${d ? V40.fmtBR(d) : ''}</small></div>`).join('')}`);
  };

  // ---------- 46 🔮 Bolão · 47 ✋ modo técnico (na Liga) ----------
  const pend = () => V40.get('bolao-pend', {});
  const store0 = V40.futStore;
  V40.futStore = function (id, s, a, b) {
    const r = store0.apply(this, arguments);
    try {
      const P = pend();
      const k1 = a + '§' + b, k2 = b + '§' + a;
      const g = P[k1] || (P[k2] ? [P[k2][1], P[k2][0]] : null);
      if (g && s) {
        const hit = g[0] === s.ga && g[1] === s.gb;
        const res = Math.sign(g[0] - g[1]) === Math.sign(s.ga - s.gb);
        const L = V40.get('bolao', []); L.push({ id, d: V40.today(), g, real: [s.ga, s.gb], hit, res, pts: hit ? 3 : res ? 1 : 0 }); V40.set('bolao', L.slice(-500));
        delete P[k1]; delete P[k2]; V40.set('bolao-pend', P);
        if (hit) addBonus(20);
        { const msg = hit ? '🔮 Cravou o placar! +3 pts e +20 🪙' : res ? '🔮 Acertou o vencedor: +1 pt' : '🔮 Errou o palpite'; if (V40.futQueueEndMsg) V40.futQueueEndMsg(msg); else setTimeout(() => V40.toast(msg), 400); }
      }
    } catch (e) {}
    return r;
  };
  V40.openBolao = function (ta, tb) {
    const T = V40.ligaTeams(); const A = T.find(t => t.pid === ta), B = T.find(t => t.pid === tb);
    if (!A || !B) return;
    const L = V40.get('bolao', []);
    const pts = L.reduce((s, x) => s + x.pts, 0);
    V40.modal(`<h3>🔮 Bolão</h3><p>${A.icon || ''} <b>${esc(A.name)}</b> × <b>${esc(B.name)}</b> ${B.icon || ''}</p>
      <div class="v40-row" style="justify-content:center;gap:8px;"><input type="number" id="v40BolA" min="0" max="20" value="1" style="width:4em;"> × <input type="number" id="v40BolB" min="0" max="20" value="1" style="width:4em;"></div>
      <button class="v40-primary" id="v40BolOk" style="width:100%;margin-top:8px;">Guardar palpite</button>
      <p class="v40-muted" style="font-size:.75rem;">Placar exato = 3 pts (+20 🪙) · vencedor certo = 1 pt. Você tem <b>${pts} pts</b> em ${L.length} palpites (${L.filter(x => x.hit).length} cravados).</p>`);
    document.getElementById('v40BolOk').addEventListener('click', () => { const P = pend(); P[ta + '§' + tb] = [+document.getElementById('v40BolA').value || 0, +document.getElementById('v40BolB').value || 0]; V40.set('bolao-pend', P); closeModal(); V40.toast('🔮 Palpite guardado — agora simule o jogo'); });
  };
  const TK = 'tecnico-pend';
  const lineup0 = V40.futLineup;
  V40.futLineup = function (teamId, pool) {
    const P = V40.get(TK, {});
    if (P[teamId] && P[teamId].length) { const l = P[teamId].filter(n => (pool || []).includes(n)); delete P[teamId]; V40.set(TK, P); if (l.length) return l; }
    return lineup0.apply(this, arguments);
  };
  V40.openCoach = function (ta, tb) {
    const T = V40.ligaTeams(); const A = T.find(t => t.pid === ta), B = T.find(t => t.pid === tb);
    if (!A || !B) return;
    const pa = V40.futCastSync(A), pb = V40.futCastSync(B);
    const box = (T0, pool, sd) => pool.length ? `<h4 style="margin:8px 0 4px;">${T0.icon || ''} ${esc(T0.name)} <small class="v40-muted" id="v40TkN${sd}"></small></h4>${pool.slice(0, 24).map((n, i) => `<label class="v40-tk"><input type="checkbox" data-tk="${sd}" value="${esc(n)}" ${i < 11 ? 'checked' : ''}> ${esc(n)}${i === 0 ? ' 🧤' : ''}</label>`).join('')}` : `<p class="v40-muted">${esc(T0.name)}: elenco ainda não carregou (simule um jogo dele uma vez).</p>`;
    V40.modal(`<h3>✋ Modo técnico</h3><p class="v40-muted">Escolha quem joga (até 11; o 1º marcado vai pro gol). Vale só pro próximo jogo desses times.</p>${box(A, pa, 'a')}${box(B, pb, 'b')}<button class="v40-primary" id="v40TkOk" style="width:100%;margin-top:8px;">Escalar</button>`, true);
    const upd = () => ['a', 'b'].forEach(sd => { const el = document.getElementById('v40TkN' + sd); if (el) el.textContent = document.querySelectorAll(`[data-tk="${sd}"]:checked`).length + '/11'; });
    document.querySelectorAll('[data-tk]').forEach(c => c.addEventListener('change', () => { if (document.querySelectorAll(`[data-tk="${c.dataset.tk}"]:checked`).length > 11) c.checked = false; upd(); }));
    upd();
    document.getElementById('v40TkOk').addEventListener('click', () => {
      const P = V40.get(TK, {});
      ['a', 'b'].forEach(sd => { const l = [...document.querySelectorAll(`[data-tk="${sd}"]:checked`)].map(x => x.value); if (l.length) P[sd === 'a' ? ta : tb] = l; });
      V40.set(TK, P); closeModal(); V40.toast('✋ Escalação guardada — simule o jogo');
    });
  };
  const liga0 = V40.renderLiga;
  V40.renderLiga = function () {
    const r = liga0.apply(this, arguments);
    try {
      if (V40.ligaTab === 'jogos') {
        const b = document.getElementById('v40L4Sim');
        if (b && !document.getElementById('v40BolBtn')) {
          const P = pend(); const has = P[b.dataset.ta + '§' + b.dataset.tb];
          b.parentElement.insertAdjacentHTML('beforeend', `<button id="v40BolBtn">🔮 ${has ? `Palpite: ${has[0]}×${has[1]}` : 'Palpite'}</button><button id="v40TkBtn">✋ Escalar</button>`);
          document.getElementById('v40BolBtn').addEventListener('click', () => V40.openBolao(b.dataset.ta, b.dataset.tb));
          document.getElementById('v40TkBtn').addEventListener('click', () => V40.openCoach(b.dataset.ta, b.dataset.tb));
        }
      }
      if (V40.ligaTab === 'artilharia') {
        const head = document.querySelector('#tabLiga #v40LigaBody .stat-card');
        if (head && !head.querySelector('#v40HofBtn')) { head.insertAdjacentHTML('beforeend', '<div class="dash-actions" style="margin-top:6px;"><button id="v40HofBtn">🏛 Hall da Fama</button><button id="v40AlbBtn">📒 Álbum</button></div>'); head.querySelector('#v40HofBtn').addEventListener('click', V40.openHallOfFame); head.querySelector('#v40AlbBtn').addEventListener('click', V40.openAlbum); }
      }
    } catch (e) {}
    return r;
  };

  // ---------- tela inicial ----------
  const home0 = V40.renderHomeExtra;
  if (home0) V40.renderHomeExtra = function () {
    const r = home0.apply(this, arguments);
    try {
      const box = document.getElementById('v40Home');
      // v40.8.37: limpa as fileiras repetidas (a linha de botões era "puxada" pra fora do cartão a cada vez)
      document.querySelectorAll('.v40-old-actions').forEach(x => { if (x.querySelector('#v40FunQ, [id^="v40Fun"]')) x.remove(); });
      if (!box || box.querySelector('.v40-fun-card')) return r;
      // ⚡ v40.8.35: as partes pesadas (moedas, personagem do dia) entram depois que a tela abriu
      const pod = statsCache ? V40.personOfDay() : null;
      const wc = V40.weekChallenge();
      const q = V40.get('quiz', {})[V40.today()];
      const coins = coinCache ? V40.coins() : { have: '…' };
      if (!statsCache || !coinCache) setTimeout(() => { try { V40.personOfDay(); V40.coins(); const c = document.querySelector('.v40-fun-card'); if (c) { c.remove(); V40.renderHomeExtra(); } } catch (e) {} }, 1500);
      const html = `<div class="v40-fun-card stat-card">
        <h4 style="margin:0 0 6px;">🎮 Diversão <small class="v40-muted" style="float:right;">${coins.have} 🪙</small></h4>
        ${pod ? `<button class="v40-row v40-pod" data-player="${esc(pod.t.pid)}¦${esc(pod.n)}" style="width:100%;text-align:left;">🌟 <span style="flex:1"><b>Personagem do dia: ${esc(pod.n)}</b><br><small class="v40-muted">${pod.t.icon || ''} ${esc(pod.t.name)} · ${pod.g}⚽ ${pod.a}🅰️ em ${pod.j} jogos</small></span></button>` : ''}
        <div class="v40-row"><span style="flex:1">🎯 Desafio da semana: <b>${esc(wc.c.txt)}</b></span><small>${wc.done ? '✅' : `${wc.p}/${wc.c.n}`}</small></div>
        <div class="dash-actions v40-actions v40-fun-actions" style="margin-top:6px;"><button id="v40FunQ">❓ Pergunta do dia${q ? (q.ok ? ' ✅' : ' ❌') : ''}</button><button id="v40FunShop">🪙 Loja</button><button id="v40FunAlbum">📒 Álbum</button><button id="v40FunHof">🏛 Hall da Fama</button><button id="v40FunWhatIf">🔀 E se…?</button></div></div>`;
      const anchor = box.querySelector('.v40-lista-card') || box.querySelector('.v40-cd-card');
      if (anchor) anchor.insertAdjacentHTML('afterend', html); else box.insertAdjacentHTML('beforeend', html);
      const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
      on('v40FunQ', V40.openQuestion); on('v40FunShop', V40.openShop); on('v40FunAlbum', V40.openAlbum); on('v40FunHof', V40.openHallOfFame); on('v40FunWhatIf', V40.openWhatIfOrder);
      box.querySelectorAll('.v40-pod[data-player]').forEach(b => b.addEventListener('click', () => V40.openPlayer && V40.openPlayer(b.dataset.player)));
    } catch (e) { console.error(e); }
    return r;
  };
})();
