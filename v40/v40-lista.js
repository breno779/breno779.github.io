/* =====================================================================
 * UCM Watchlist — v40.8.25 — 📋 Lista (plano da v40.8.30, fase 2)
 *  81 ▶️ onde parei            82 ⏱ tempo restante real     83 🎯 meta semanal
 *  84 🏆 ranking das notas      85 🦸 notas por herói        87 🤔 sugestão de pular
 *  88 ⚠️ avisos de crossover    90 🎟 visto no cinema        91 📓 diário
 *  148 ordem de lançamento (já existia: Lista ▸ ordem)       154 🔗 ligar as 2 listas
 *  157 🔁 quero rever (tela)    170 💊 cápsula do tempo
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const name = it => (V40.cleanName ? V40.cleanName(it) : it.text);
  const kindOf = it => { try { return simpleKind(it); } catch (e) { return 'filme'; } };
  const epsOf = it => { try { return extractEpsCount(it.text) || 1; } catch (e) { return 1; } };
  const epMin = it => { try { return perEpisodeMinutes(it); } catch (e) { return 40; } };
  const short = it => { try { return isShortItem(it.text); } catch (e) { return false; } };
  const code = (it, e) => (V40.epCodeFor ? V40.epCodeFor(it, e) : `ep. ${e + 1}`);

  function minutesLeft(it) {
    const k = kindOf(it);
    if (it.done || k === 'jogo') return 0;
    if (k === 'serie') {
      const n = epsOf(it), d = Array.isArray(it.epDone) ? it.epDone.slice(0, n).filter(Boolean).length : 0;
      return Math.max(0, n - d) * epMin(it);
    }
    return short(it) ? 20 : 130;
  }
  const hm = m => `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, '0')}`;

  // ---------- 81 ▶️ onde parei ----------
  V40.openWherePaused = function () {
    const cur = V40.currentItem ? V40.currentItem() : null;
    if (!cur) { V40.toast('Lista concluída! 🎉'); return; }
    let ep = null;
    if (kindOf(cur) === 'serie') {
      const n = epsOf(cur), done = cur.epDone || [];
      for (let e = 0; e < n; e++) if (!done[e]) { ep = e; break; }
    }
    V40.modal(`<h3>▶️ Onde parei</h3>
      <div class="stat-card"><div class="v40-big" style="font-size:1.2rem;">${V40.esc(name(cur))}</div>
      ${ep != null ? `<p style="margin:6px 0 0;">Próximo episódio: <b>${V40.esc(code(cur, ep))}</b> (${ep + 1} de ${epsOf(cur)})</p>` : ''}
      ${cur.watchStart ? `<p class="v40-muted" style="margin:4px 0 0;">Marcado pra ${V40.fmtBR(cur.watchStart, true)}${cur.watchEnd && cur.watchEnd !== cur.watchStart ? ` até ${V40.fmtBR(cur.watchEnd, true)}` : ''}</p>` : ''}</div>
      <button class="v40-primary" id="v40GoItem" style="width:100%;margin-top:8px;">Ir pra ele na lista</button>`);
    document.getElementById('v40GoItem').addEventListener('click', () => {
      closeModal(); switchTab('tabLista');
      setTimeout(() => { const r = document.querySelector(`.item[data-item-id="${cur.id}"]`); if (r) { r.scrollIntoView({ behavior: 'smooth', block: 'center' }); r.classList.add('v40-flash'); setTimeout(() => r.classList.remove('v40-flash'), 1800); } }, 250);
    });
  };

  // ---------- 82 ⏱ tempo restante ----------
  V40.openTimeLeft = function () {
    const pend = sortItems(items.filter(i => !i.done));
    const by = { filme: 0, serie: 0, curta: 0 };
    let total = 0;
    pend.forEach(it => { const m = minutesLeft(it); total += m; const k = kindOf(it) === 'serie' ? 'serie' : (short(it) ? 'curta' : 'filme'); if (by[k] != null) by[k] += m; });
    const t = V40.today();
    const marks = [['2026-12-17', '🎬 Doomsday'], ['2027-12-16', '⚔️ Guerras Secretas']].filter(([d]) => d > t).map(([d, n]) => {
      const m = pend.filter(it => it.watchStart && it.watchStart < d).reduce((a, it) => a + minutesLeft(it), 0);
      const days = Math.max(1, V40.daysBetween(t, d));
      return `<div class="v40-row"><span style="flex:1">Até ${n} (${V40.fmtBR(d, true)})</span><b>${hm(m)}</b><small class="v40-muted" style="margin-left:6px;">~${Math.round(m / days)} min/dia</small></div>`;
    }).join('');
    const end = V40.endDate();
    const days = end ? Math.max(1, V40.daysBetween(t, end)) : 1;
    V40.modal(`<h3>⏱ Tempo restante</h3>
      <div class="stat-card" style="text-align:center;"><div class="v40-big">${hm(total)}</div><small class="v40-muted">pra terminar esta lista${end ? ` (até ${V40.fmtBR(end, true)} · ~${Math.round(total / days)} min por dia)` : ''}</small></div>
      <div class="v40-row"><span style="flex:1">🎬 Filmes</span><b>${hm(by.filme)}</b></div>
      <div class="v40-row"><span style="flex:1">📺 Séries</span><b>${hm(by.serie)}</b></div>
      <div class="v40-row"><span style="flex:1">🎥 Curtas (One-Shots, What If)</span><b>${hm(by.curta)}</b></div>
      ${marks ? `<h4 style="margin:10px 0 4px;">Até as estreias</h4>${marks}` : ''}
      <p class="v40-muted" style="font-size:.72rem;">Estimativa: duração de cada episódio pela série, filme ~2h10, curta ~20 min. Jogos não contam.</p>`);
  };

  // ---------- 83 🎯 meta semanal ----------
  const monday = iso => { const d = new Date(iso + 'T12:00:00'); const k = (d.getDay() + 6) % 7; return V40.addDays(iso, -k); };
  function weekPlanned(w) {
    try { const map = V40.dayPlanMap(); let n = 0; for (let i = 0; i < 7; i++) (map[V40.addDays(w, i)] || []).forEach(e => { if (!e.completed) n += e.ep ? 1 : 1; }); return n; } catch (e) { return 0; }
  }
  function weekDone(w) {
    const m = V40.activityByDay ? V40.activityByDay() : {};
    let n = 0; for (let i = 0; i < 7; i++) { const x = m[V40.addDays(w, i)]; if (x) n += (x.eps || 0) + (x.titles || 0); }
    return n;
  }
  V40.weekGoal = function () {
    const w = monday(V40.today());
    const g = V40.get('week-goal', {});
    const goal = g.custom || 0;
    const planned = weekPlanned(w);
    return { w, goal: goal || planned, auto: !goal, done: weekDone(w) };
  };
  V40.openWeekGoal = function () {
    const g = V40.weekGoal();
    V40.modal(`<h3>🎯 Meta da semana</h3>
      <p class="v40-muted">Semana de ${V40.fmtBR(g.w)} a ${V40.fmtBR(V40.addDays(g.w, 6))}. Conta episódios + filmes/títulos concluídos.</p>
      <div class="stat-card" style="text-align:center;"><div class="v40-big">${g.done} / ${g.goal}</div><small class="v40-muted">${g.auto ? 'meta automática (o que o cronograma planejou)' : 'meta sua'}</small></div>
      <label>Minha meta: <input type="number" id="v40WgN" min="0" max="200" value="${g.auto ? '' : g.goal}" placeholder="automática"></label>
      <div class="dash-actions" style="margin-top:8px;"><button class="v40-primary" id="v40WgSave">Salvar</button><button id="v40WgAuto">Usar automática</button></div>`);
    document.getElementById('v40WgSave').addEventListener('click', () => { const n = +document.getElementById('v40WgN').value || 0; V40.set('week-goal', { custom: n }); closeModal(); V40.renderHomeExtra && V40.renderHomeExtra(); });
    document.getElementById('v40WgAuto').addEventListener('click', () => { V40.set('week-goal', {}); closeModal(); V40.renderHomeExtra && V40.renderHomeExtra(); });
  };

  // ---------- 84 🏆 ranking das notas ----------
  V40.openRatingRanking = function () {
    const films = [], seasons = [], eps = [];
    items.forEach(it => {
      const k = kindOf(it);
      if (k === 'serie') {
        (it.epRatings || []).forEach((r, e) => { if (typeof r === 'number' && r > 0) eps.push({ label: `${name(it)} · ${code(it, e)}`, r }); });
        const er = V40.effRating(it); if (er > 0 && (it.done || (it.epRatings || []).some(x => typeof x === 'number'))) seasons.push({ label: name(it), r: Math.round(er * 10) / 10 });
      } else if (k !== 'jogo' && it.done && it.rating > 0) films.push({ label: name(it), r: it.rating });
    });
    const list = (arr, title) => {
      if (!arr.length) return `<h4 style="margin:10px 0 4px;">${title}</h4><p class="v40-muted">Sem notas ainda.</p>`;
      const top = arr.slice().sort((a, b) => b.r - a.r).slice(0, 10), bot = arr.slice().sort((a, b) => a.r - b.r).slice(0, 5);
      const row = (x, i) => `<div class="v40-row"><span style="width:2em;">${i + 1}º</span><span style="flex:1">${V40.esc(x.label)}</span><b>${x.r}</b></div>`;
      return `<h4 style="margin:10px 0 4px;">${title}</h4>${top.map(row).join('')}<details class="v40-help"><summary>👎 As 5 piores</summary>${bot.map(row).join('')}</details>`;
    };
    V40.modal(`<h3>🏆 Ranking das suas notas</h3>${list(films, '🎬 Filmes e curtas')}${list(seasons, '📺 Temporadas')}${list(eps, '🎞 Episódios')}`);
  };

  // ---------- 87 🤔 sugestão de pular + pular episódios ----------
  function lowSeries() {
    return items.filter(it => kindOf(it) === 'serie' && !it.done && Array.isArray(it.epRatings)).map(it => {
      const rs = it.epRatings.map((r, e) => ({ r, e })).filter(x => typeof x.r === 'number' && x.r > 0);
      const last = rs.slice(-5);
      const avg = last.length ? last.reduce((a, x) => a + x.r, 0) / last.length : 0;
      return { it, avg, n: last.length };
    }).filter(x => x.n >= 3 && x.avg < 6.5);
  }
  V40.openSkipEpisodes = function (id) {
    const it = items.find(i => i.id === id);
    if (!it) return;
    const n = epsOf(it), done = it.epDone || [];
    const rows = [];
    for (let e = 0; e < n; e++) if (!done[e]) rows.push(`<label class="v40-row" style="cursor:pointer;"><input type="checkbox" data-skipep="${e}"> <span style="flex:1">${V40.esc(code(it, e))}</span></label>`);
    V40.modal(`<h3>⏭ Pular episódios</h3><p><b>${V40.esc(name(it))}</b></p>
      <p class="v40-muted">Os marcados contam como "pulados": saem do cronograma (o resto anda pra frente) e não entram em nota nem na Liga dos Episódios.</p>
      ${rows.join('') || '<p class="v40-muted">Não falta episódio.</p>'}
      <button class="v40-primary" id="v40SkipGo" style="width:100%;margin-top:8px;">Pular os marcados</button>`);
    document.getElementById('v40SkipGo').addEventListener('click', () => {
      if (!V40.guard()) return;
      const sel = [...document.querySelectorAll('[data-skipep]:checked')].map(x => +x.dataset.skipep);
      if (!sel.length) return;
      if (!confirm(`Pular ${sel.length} episódio(s) de "${name(it)}"? Eles saem do cronograma.`)) return;
      it.epDone = Array.isArray(it.epDone) ? it.epDone : [];
      it.epSkip = Array.isArray(it.epSkip) ? it.epSkip : [];
      sel.forEach(e => { it.epDone[e] = true; it.epSkip[e] = true; });
      if (it.epDone.slice(0, n).filter(Boolean).length >= n) { it.done = true; it.completedAt = V40.today(); }
      closeModal();
      V40.applyAndRecalc(`⏭ Pulou ${sel.length} ep. de ${name(it)}`);
    });
  };

  // ---------- 88 ⚠️ avisos de crossover ----------
  V40.crossoverNotes = function (days) {
    const t = V40.today(), lim = V40.addDays(t, days || 7);
    return sortItems(items.filter(i => !i.done && i.watchStart && i.watchStart <= lim)).filter(it => /antes d[oa]|obrigat[óo]rio|depois d[oa]|ramifica/i.test(it.text)).map(it => {
      const m = it.text.split(/\s[—-]\s/).slice(1).join(' — ');
      return { it, note: m || it.text };
    }).filter(x => /antes|obrigat|depois|ramifica/i.test(x.note));
  };

  // ---------- 90 🎟 cinema · 91 📓 diário ----------
  V40.toggleCinema = function (it) {
    if (!V40.guard()) return;
    if (!confirm(`${it.cinema ? 'Tirar o "visto no cinema"' : 'Marcar como visto no cinema'}: "${name(it)}"?`)) return;
    it.cinema = it.cinema ? null : V40.today();
    save(); render();
    V40.toast(it.cinema ? '🎟 Visto no cinema!' : '↺ Tirou o "cinema"');
  };
  V40.openDiary = function (it) {
    const L = Array.isArray(it.diary) ? it.diary : [];
    V40.modal(`<h3>📓 Diário</h3><p><b>${V40.esc(name(it))}</b></p>
      ${L.slice().reverse().map(x => `<div class="stat-card" style="margin:4px 0;"><small class="v40-muted">${V40.fmtBR(x.d, true)}</small><div>${V40.esc(x.txt)}</div></div>`).join('') || '<p class="v40-muted">Nada escrito ainda.</p>'}
      <textarea id="v40DiaryTxt" rows="3" style="width:100%;margin-top:8px;" placeholder="O que achou? (uma frase já vale)"></textarea>
      <button class="v40-primary" id="v40DiarySave" style="width:100%;margin-top:6px;">Salvar</button>`);
    document.getElementById('v40DiarySave').addEventListener('click', () => {
      if (!V40.guard()) return;
      const txt = document.getElementById('v40DiaryTxt').value.trim();
      if (!txt) return;
      it.diary = L.concat([{ d: V40.today(), txt: txt.slice(0, 600) }]);
      save(); closeModal(); V40.toast('📓 Anotado no diário');
    });
  };
  V40.openDiaryAll = function () {
    const all = [];
    items.forEach(it => (it.diary || []).forEach(x => all.push({ it, ...x })));
    all.sort((a, b) => (a.d < b.d ? 1 : -1));
    V40.modal(`<h3>📓 Diário</h3>${all.map(x => `<div class="stat-card" style="margin:4px 0;"><small class="v40-muted">${V40.fmtBR(x.d, true)} · ${V40.esc(name(x.it))}</small><div>${V40.esc(x.txt)}</div></div>`).join('') || '<p class="v40-muted">Nada escrito ainda. Toque no nome de um título na Lista ▸ 📓 Diário.</p>'}`);
  };

  // ---------- 157 🔁 quero rever ----------
  V40.openRewatchList = function () {
    const L = items.filter(i => i.rewatch);
    V40.modal(`<h3>🔁 Quero rever um dia</h3>${L.map(it => `<div class="v40-row"><span style="flex:1">${V40.esc(name(it))}</span>${V40.effRating(it) ? `<b>${V40.effRating(it)}</b>` : ''}</div>`).join('') || '<p class="v40-muted">Vazio. Toque no nome de um título na Lista ▸ 🔁 Quero rever.</p>'}`);
  };

  // ---------- 170 💊 cápsula do tempo ----------
  const CAPS = [['doomsday', '2026-12-17', '🎬 Vingadores: Doomsday'], ['gs', '2027-12-16', '⚔️ Vingadores: Guerras Secretas']];
  V40.openCapsule = function () {
    const t = V40.today();
    const C = JSON.parse(localStorage.getItem('ucm-capsulas') || '{}');   // vale pras 2 listas
    const card = ([id, d, n]) => {
      const c = C[id];
      if (c && t >= d) return `<div class="stat-card"><h4>${n} — aberta! 🎉</h4><small class="v40-muted">Escrita em ${V40.fmtBR(c.at, true)}</small><p style="white-space:pre-wrap;">${V40.esc(c.txt)}</p></div>`;
      if (c) return `<div class="stat-card"><h4>${n}</h4><p>🔒 Lacrada em ${V40.fmtBR(c.at, true)}. Abre em <b>${V40.fmtBR(d, true)}</b> (${V40.daysBetween(t, d)} dias).</p></div>`;
      if (t >= d) return '';
      return `<div class="stat-card"><h4>${n}</h4><p class="v40-muted">Escreva sua previsão (quem morre, quem volta, o que acontece…). Ela fica lacrada até ${V40.fmtBR(d, true)}.</p><textarea data-captxt="${id}" rows="4" style="width:100%;"></textarea><button class="v40-primary" data-capsave="${id}" style="width:100%;margin-top:6px;">🔒 Lacrar</button></div>`;
    };
    V40.modal(`<h3>💊 Cápsula do tempo</h3>${CAPS.map(card).join('')}`);
    document.querySelectorAll('[data-capsave]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.capsave, txt = document.querySelector(`[data-captxt="${id}"]`).value.trim();
      if (!txt) return;
      if (!confirm('Lacrar? Depois não dá pra ler nem mudar até o dia da estreia.')) return;
      C[id] = { txt: txt.slice(0, 3000), at: t };
      localStorage.setItem('ucm-capsulas', JSON.stringify(C));
      closeModal(); V40.toast('💊 Cápsula lacrada!');
    }));
  };

  // ---------- 154 🔗 ligar as 2 listas ----------
  const MAIN = 'ucm-watchlist-items-v1', DOOM = 'ucm-doomsday-essenciais-items-v1';
  const otherKey = () => { try { return STORAGE_KEY === MAIN ? DOOM : (STORAGE_KEY === DOOM ? MAIN : null); } catch (e) { return null; } };
  V40.linkOn = () => localStorage.getItem('ucm-link-lists') === '1';
  function propagate(dry) {
    const ok = otherKey();
    if (!ok) return 0;
    let other = null;
    try { other = JSON.parse(localStorage.getItem(ok) || 'null'); } catch (e) {}
    if (!other || !Array.isArray(other.items)) return 0;
    const byKey = {}; items.forEach(i => { if (i.key) byKey[i.key] = i; });
    let n = 0;
    other.items.forEach(o => {
      const m = byKey[o.key];
      if (!m) return;
      let ch = false;
      if (m.done && !o.done) { o.done = true; o.completedAt = o.completedAt || m.completedAt || V40.today(); ch = true; }
      if (Array.isArray(m.epDone)) {
        o.epDone = Array.isArray(o.epDone) ? o.epDone : [];
        m.epDone.forEach((v, e) => { if (v && !o.epDone[e]) { o.epDone[e] = true; ch = true; } });
      }
      if (m.done && kindOf(o) === 'serie') { const k = epsOf(o); o.epDone = o.epDone || []; for (let e = 0; e < k; e++) if (!o.epDone[e]) { o.epDone[e] = true; ch = true; } }
      if (ch) n++;
    });
    if (n && !dry) { try { localStorage.setItem(ok, JSON.stringify(other)); } catch (e) {} }
    return n;
  }
  // v40.8.38: as 2 listas ficam abertas ao mesmo tempo (abas do app). Quando a outra escreve aqui,
  // junto na memória — senão o próximo salvamento desta apagaria o que veio de lá.
  window.addEventListener('storage', ev => {
    try {
      if (!V40.linkOn() || ev.key !== STORAGE_KEY || !ev.newValue) return;
      const d = JSON.parse(ev.newValue); if (!d || !Array.isArray(d.items)) return;
      const by = {}; d.items.forEach(x => { if (x.key) by[x.key] = x; });
      let ch = 0;
      items.forEach(it => { const x = by[it.key]; if (!x) return;
        if (x.done && !it.done) { it.done = true; it.completedAt = it.completedAt || x.completedAt; ch++; }
        if (Array.isArray(x.epDone)) { it.epDone = it.epDone || []; x.epDone.forEach((v, e) => { if (v && !it.epDone[e]) { it.epDone[e] = true; ch++; } }); } });
      if (ch) render();
    } catch (e) {}
  });
  const save0 = window.save;
  window.save = function () {
    const r = save0.apply(this, arguments);
    try { if (V40.linkOn()) propagate(false); } catch (e) {}
    return r;
  };
  // 🔄 v40.8.49/50 — notas iguais nas 2 listas (pedido em 09/12/2026), só pro que foi VISTO nas duas:
  //  · mudou nota / 10,1–10,5 / ♥ / notas detalhadas de um título → vai pra outra lista se lá ele
  //    também já está marcado como visto; nota de episódio → só nos episódios vistos lá também
  //  · marcou como visto (título ou episódio) sem nota → puxa a nota que está na outra lista
  //  (marcar como visto em si continua separado em cada lista)
  const SF = ['rating', 'plus', 'favorite', 'subRatings'];
  const empty = v => v === undefined || v === null || v === false || v === 0;
  // série com nota por episódio: a nota geral é a média automática — não passa direto (vêm os episódios)
  const autoR = it => !!(it && (it.ratingAuto || (Array.isArray(it.epRatings) && it.epRatings.some(v => typeof v === 'number'))));
  const fieldsOf = (...xs) => xs.some(autoR) ? SF.filter(f => f !== 'rating' && f !== 'plus') : SF;
  const fSig = it => JSON.stringify(fieldsOf(it).map(f => empty(it[f]) ? null : it[f]));
  const epArr = it => Array.isArray(it.epRatings) ? it.epRatings : [];
  const epD = (it, e) => !!(it.done || (Array.isArray(it.epDone) && it.epDone[e]));
  const snapOf = () => { const o = {}; items.forEach(it => { if (it.key) o[it.key] = { f: fSig(it), e: epArr(it).map(v => typeof v === 'number' ? v : null), d: !!it.done, ed: Array.isArray(it.epDone) ? it.epDone.map(Boolean) : [] }; }); return o; };
  const copyF = (from, to) => fieldsOf(from, to).forEach(f => { if (empty(from[f])) delete to[f]; else to[f] = JSON.parse(JSON.stringify(from[f])); });
  const readOther = () => { const ok = otherKey(); if (!ok) return null; try { const o = JSON.parse(localStorage.getItem(ok) || 'null'); return o && Array.isArray(o.items) ? { ok, o } : null; } catch (e) { return null; } };
  let syncBusy = false;
  // ⬅️ visto aqui e sem nota (título ou episódio), mas com nota na outra lista → puxa a de lá
  function fillFromOther(other) {
    if (!other) { const R = readOther(); if (!R) return 0; other = R.o; }
    const oby = {}; other.items.forEach(x => { if (x.key) oby[x.key] = x; });
    let n = 0;
    items.forEach(it => {
      const o = oby[it.key]; if (!o) return;
      if (it.done && o.done) {
        if (!autoR(it) && !autoR(o) && empty(it.rating) && !empty(o.rating)) { copyF(o, it); n++; }
        else if (!it.favorite && o.favorite) { it.favorite = true; n++; }
      }
      const oe = epArr(o);
      for (let e = 0; e < oe.length; e++) {
        if (typeof oe[e] !== 'number' || !epD(o, e) || !epD(it, e) || typeof epArr(it)[e] === 'number') continue;
        if (!Array.isArray(it.epRatings)) it.epRatings = [];
        it.epRatings[e] = oe[e]; n++;
      }
    });
    return n;
  }
  function syncOut() {
    if (syncBusy) return;
    const now = snapOf();
    const snap = V40.get('sync-snap', null);
    V40.set('sync-snap', now);
    if (!snap || typeof Object.values(snap)[0] !== 'object') return;   // 1ª vez (ou formato antigo): só grava
    const R = readOther(); if (!R) return;
    const oby = {}; R.o.items.forEach(x => { if (x.key) oby[x.key] = x; });
    let nOut = 0, nIn = 0;
    items.forEach(it => {
      const k = it.key, S = snap[k], N = now[k], o = oby[k];
      if (!k || !S || !N || !o) return;
      // ➡️ mudanças daqui → lá (só se lá também foi visto)
      if (S.f !== N.f && o.done && fSig(o) !== N.f) { copyF(it, o); nOut++; }
      const n = Math.max(S.e.length, N.e.length);
      for (let e = 0; e < n; e++) {
        if (S.e[e] === N.e[e]) continue;
        if (!epD(o, e)) continue;
        const v = N.e[e];
        const oe = Array.isArray(o.epRatings) ? o.epRatings : (o.epRatings = []);
        if (oe[e] !== v) { oe[e] = v; nOut++; }
      }
    });
    if (nOut) { try { localStorage.setItem(R.ok, JSON.stringify(R.o)); } catch (e) {} }
    nIn += fillFromOther(R.o);
    if (nIn) { syncBusy = true; try { save(); render(); V40.toast(`🔄 Nota trazida da outra lista`); } finally { syncBusy = false; } V40.set('sync-snap', snapOf()); }
  }
  // a outra lista (aberta na outra aba do app) mandou notas novas: junta na memória e salva
  window.addEventListener('storage', ev => {
    try {
      if (ev.key !== STORAGE_KEY || !ev.newValue) return;
      const d = JSON.parse(ev.newValue); if (!d || !Array.isArray(d.items)) return;
      const snap = V40.get('sync-snap', {}) || {};
      const by = {}; d.items.forEach(x => { if (x.key) by[x.key] = x; });
      let ch = 0;
      items.forEach(it => {
        const x = by[it.key], S0 = snap[it.key], S = S0 && typeof S0 === 'object' ? S0 : null; if (!x) return;
        if (it.done && fSig(it) !== fSig(x) && (!S || S.f === fSig(it))) { copyF(x, it); ch++; }
        const xe = epArr(x);
        for (let e = 0; e < xe.length; e++) {
          const cur = typeof epArr(it)[e] === 'number' ? epArr(it)[e] : null, inc = typeof xe[e] === 'number' ? xe[e] : null;
          if (cur === inc || !epD(it, e)) continue;
          if (S && S.e && (S.e[e] === undefined ? null : S.e[e]) !== cur) continue;   // mexido aqui: fica o daqui
          if (!Array.isArray(it.epRatings)) it.epRatings = [];
          it.epRatings[e] = inc; ch++;
        }
      });
      if (ch) { V40.set('sync-snap', snapOf()); syncBusy = true; try { save(); render(); } finally { syncBusy = false; } }
    } catch (e) {}
  });
  const save1 = window.save;
  window.save = function () { const r = save1.apply(this, arguments); try { syncOut(); } catch (e) {} return r; };
  // 25/12/2026 (pedido): VisionQuest foi visto na lista Doomsday → marca aqui como visto com a mesma nota;
  // e a nota do WandaVision volta pra que estava antes (a de um backup anterior a 24/12), se tiver mudado
  // 25/12/2026: a nota de Olhos de Wakanda mudou sozinha pra 8 às 15:32 (espaço cheio bagunçou a ponte entre as listas)
  // e depois você pôs 6 na mão — procura nos backups a nota de ANTES das 15:30 e volta pra ela
  if (STORAGE_KEY === MAIN && !window.V40_LIST) setTimeout(async () => {
    try {
      if (V40.get('fix-olhos-1225', false)) return;
      const ow = items.find(i => i.key === 'k2' || /^🎨 Olhos de Wakanda/.test(i.text || ''));
      if (!ow) { V40.set('fix-olhos-1225', true); return; }
      const cands = [];
      const look = (obj, at) => { try { const d = typeof obj === 'string' ? JSON.parse(obj) : obj; const arr = d && (Array.isArray(d.items) ? d.items : Array.isArray(d) ? d : null); if (!arr) return; const x = arr.find(y => y && y.key === ow.key); if (x && !empty(x.rating)) cands.push({ r: x.rating, at: at || d.savedAt || d.exportedAt || d.at || '' }); } catch (e) {} };
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/backup|snap-before|pre-autosync/i.test(k) && k.indexOf('v40b:') !== 0 && k.indexOf('amigo:') !== 0) look(localStorage.getItem(k), ''); } } catch (e) {}
      try { const A = V40._idbAll ? await V40._idbAll() : {}; Object.keys(A).forEach(k => { if (/backup|snap-before|pre-autosync/i.test(k) && !/^v40b:|^amigo:/.test(k)) { const v = A[k]; look(v && v.v !== undefined ? v.v : v, v && v.at ? new Date(v.at).toISOString() : ''); } }); } catch (e) {}
      V40.set('fix-olhos-1225', true);
      const dated = cands.filter(c => c.at && String(c.at) < '2026-12-25T18:30').sort((a, b) => String(b.at).localeCompare(String(a.at)));
      const old = dated[0] || null;
      if (!old) { V40.toast(`🔧 Olhos de Wakanda: não achei a nota de antes nos backups — ficou ${ow.rating || 0}. Se lembrar a certa, me diga.`); return; }
      if (String(old.r) === String(ow.rating)) { V40.toast(`🔧 Olhos de Wakanda: a nota de antes era ${old.r} mesmo — está certa`); return; }
      const was = ow.rating; ow.rating = old.r; save(); render();
      V40.toast(`🔧 Olhos de Wakanda: nota ${was || 0} → ${old.r} (a que estava antes de mudar sozinha)`);
    } catch (e) { console.error(e); }
  }, 4500);
  // 25/12/2026 (pedido): T2 do Seu Amigão da Vizinhança já confirmada — tira o "(ainda sem data…) — eps a confirmar"
  if (STORAGE_KEY === MAIN && !window.V40_LIST) setTimeout(() => {
    try {
      if (V40.get('fix-k89-text-1225', false)) return;
      const it = items.find(i => i.key === 'k89');
      if (it && /ainda sem data|eps a confirmar/.test(it.text || '')) { it.text = it.text.replace(/\s*\(ainda sem data[^)]*\)\s*—?\s*eps a confirmar/, '').replace(/\s*—\s*eps a confirmar/, '').trim(); save(); render(); }
      V40.set('fix-k89-text-1225', true);
    } catch (e) { console.error(e); }
  }, 3000);
  if (STORAGE_KEY === MAIN && !window.V40_LIST) setTimeout(async () => {
    try {
      if (V40.get('fix-vq-wv-1225', false)) return;
      V40.set('fix-vq-wv-1225', true);
      const R = readOther(), msgs = [];
      const vq = items.find(i => /VisionQuest/.test(i.text || '')), ovq = R && R.o.items.find(x => /VisionQuest/.test(x.text || ''));
      if (vq && ovq && ovq.done) {
        if (!vq.done) { vq.done = true; vq.completedAt = ovq.completedAt || new Date().toISOString(); }
        if (!empty(ovq.rating)) copyF(ovq, vq);
        msgs.push(`VisionQuest visto${vq.rating ? ' · nota ' + vq.rating : ''}`);
      }
      const wv = items.find(i => /WandaVision/.test(i.text || ''));
      if (wv) {
        const cands = [];
        const look = (obj, at) => { try { const d = typeof obj === 'string' ? JSON.parse(obj) : obj; const arr = d && (Array.isArray(d.items) ? d.items : Array.isArray(d) ? d : null); if (!arr) return; const x = arr.find(y => y && y.key === wv.key); if (x && !empty(x.rating)) cands.push({ r: x.rating, at: d.savedAt || at || '' }); } catch (e) {} };
        try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/backup|snap-before|pre-autosync/i.test(k) && k.indexOf('v40b:') !== 0 && k.indexOf('amigo:') !== 0) look(localStorage.getItem(k), ''); } } catch (e) {}
        try { const A = V40._idbAll ? await V40._idbAll() : {}; Object.keys(A).forEach(k => { if (/backup|snap-before|pre-autosync/i.test(k) && !/^v40b:|^amigo:/.test(k)) { const v = A[k]; look(v && v.v !== undefined ? v.v : v, v && v.at ? new Date(v.at).toISOString() : ''); } }); } catch (e) {}
        const old = cands.filter(c => String(c.r) !== String(wv.rating) && (!c.at || c.at < '2026-12-24')).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
        if (old) { msgs.push(`WandaVision: nota ${wv.rating || 0} → ${old.r} (como estava antes)`); wv.rating = old.r; }
        else msgs.push(`WandaVision: não achei nota antiga diferente da atual (${wv.rating || 0}) — se não for essa, me diga qual era`);
      }
      if (msgs.length) { save(); render(); V40.toast('🔧 ' + msgs.join(' · ')); }
    } catch (e) { console.error(e); }
  }, 3500);
  setTimeout(() => {
    try {
      { const k = fillFromOther(); if (k) { syncBusy = true; try { save(); render(); } finally { syncBusy = false; } V40.toast(`🔄 ${k} nota(s) trazida(s) da outra lista`); } }
      { const sn = V40.get('sync-snap', null); const any = sn && Object.values(sn)[0]; if (!sn || typeof any === 'string') V40.set('sync-snap', snapOf()); }
      // uma vez: o que já tinha ♥ ou nota acima de 10 numa lista vai pra outra (se lá não tiver)
      if (!V40.get('sync-init-1209b', false)) {
        V40.set('sync-init-1209b', true);
        const ok = otherKey(); let other = null;
        try { other = ok && JSON.parse(localStorage.getItem(ok) || 'null'); } catch (e) {}
        if (other && Array.isArray(other.items)) {
          const mine = {}; items.forEach(it => { if (it.key) mine[it.key] = it; });
          let n = 0;
          other.items.forEach(o => { const m = mine[o.key]; if (!m) return;
            if (!o.done) return;
            if (m.favorite && !o.favorite) { o.favorite = true; n++; }
          });
          if (n) localStorage.setItem(ok, JSON.stringify(other));
        }
      }
    } catch (e) {}
  }, 1200);
  // 🍿 17/12/2026: "Iniciar Maratona Doomsday" (k172, Guerras Secretas) ganha sozinha, ao ser marcada,
  // a MÉDIA das notas de todos os itens da lista Doomsday — e acompanha se essas notas mudarem
  // (até você mexer na nota dela na mão).
  function doomAvg() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DOOM) || 'null'); } catch (e) {}
    if (!d || !Array.isArray(d.items)) return null;
    const vals = [];
    d.items.forEach(x => {
      if (typeof x.rating === 'number' && x.rating > 0) { vals.push(x.rating + (x.rating >= 10 && typeof x.plus === 'number' ? x.plus : 0)); return; }
      const er = Array.isArray(x.epRatings) ? x.epRatings.filter(v => typeof v === 'number') : [];
      if (er.length) vals.push(er.reduce((a, b) => a + b, 0) / er.length);
    });
    if (!vals.length) return null;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10;
  }
  V40.doomAvg = doomAvg;
  let doomBusy = false;
  function doomRate() {
    if (doomBusy || STORAGE_KEY !== MAIN) return;
    const it = items.find(i => i.key === 'k172');
    if (!it || !it.done) return;
    const manual = typeof it.rating === 'number' && it.rating > 0 && it.rating !== it.doomAvgVal;
    if (manual) { if (it.doomAvgVal != null) delete it.doomAvgVal; return; }
    const a = doomAvg();
    if (a == null || it.rating === a) return;
    it.rating = a; it.doomAvgVal = a;
    doomBusy = true;
    try { save(); render(); V40.toast(`🍿 Maratona Doomsday: nota ${a} (média da lista Doomsday)`); } finally { doomBusy = false; }
  }
  const saveD = window.save;
  window.save = function () { const r = saveD.apply(this, arguments); try { if (!doomBusy) setTimeout(doomRate, 0); } catch (e) {} return r; };
  window.addEventListener('storage', ev => { if (ev.key === DOOM) setTimeout(doomRate, 300); });
  setTimeout(doomRate, 2000);
  // 17/12/2026: episódio avulso (ex.: "What If…? T2E4") marcado como visto ficava com 0/1 eps
  setTimeout(() => {
    try {
      if (V40.get('fix-ep1-1217', false)) return;
      V40.set('fix-ep1-1217', true);
      let n = 0;
      items.forEach(it => { if (it.done && simpleKind(it) === 'serie' && !extractEpsCount(it.text) && !(Array.isArray(it.epDone) && it.epDone[0])) { it.epDone = [true]; n++; } });
      if (n) { save(); render(); }
    } catch (e) {}
  }, 1800);
  V40.openLinkLists = function () {
    const ok = otherKey();
    const n = ok ? propagate(true) : 0;
    V40.modal(`<h3>🔗 Ligar as 2 listas</h3>
      <p>Ligado: o que você marcar como visto aqui fica marcado também na outra lista (Guerras Secretas ⇄ Doomsday), quando o título existe nas duas. Só marca — desmarcar não passa pra outra.</p>
      <p class="v40-muted">Agora ${V40.linkOn() ? 'está <b>ligado</b>' : 'está <b>desligado</b>'}.${!V40.linkOn() && n ? ` Ao ligar, ${n} título(s) da outra lista ficam marcados.` : ''}</p>
      <button class="v40-primary" id="v40LinkTgl" style="width:100%;">${V40.linkOn() ? 'Desligar' : '🔗 Ligar'}</button>`);
    document.getElementById('v40LinkTgl').addEventListener('click', () => {
      if (V40.linkOn()) { localStorage.removeItem('ucm-link-lists'); V40.toast('🔗 Listas desligadas'); }
      else { localStorage.setItem('ucm-link-lists', '1'); const k = propagate(false); V40.toast(`🔗 Listas ligadas${k ? ` · ${k} título(s) marcados na outra` : ''}`); }
      closeModal();
    });
  };

  // ---------- tela inicial: cartão da lista ----------
  function decorateHome() {
    const box = document.getElementById('v40Home');
    if (!box) return;
    box.querySelectorAll('.v40-lista-card').forEach(x => x.remove());
    const g = V40.weekGoal();
    const pct = g.goal ? Math.min(100, Math.round(100 * g.done / g.goal)) : 0;
    const low = lowSeries();
    const cx = V40.crossoverNotes(7);
    const html = `<div class="v40-lista-card">
      <button class="v40-wg" id="v40HomeWg"><span>🎯 Meta da semana</span><span class="v40-today-bar" style="flex:1;margin:0 8px;"><span class="fill" style="width:${pct}%"></span></span><b>${g.done}/${g.goal}</b></button>
      ${cx.slice(0, 3).map(x => `<div class="v40-cx">⚠️ <b>${V40.esc(name(x.it))}</b> — ${V40.esc(x.note)}${x.it.watchStart ? ` <small class="v40-muted">(${V40.fmtBR(x.it.watchStart)})</small>` : ''}</div>`).join('')}
      ${low.map(x => `<div class="v40-cx">🤔 <b>${V40.esc(name(x.it))}</b> está com média ${x.avg.toFixed(1)} nas suas últimas notas. <button data-skipser="${x.it.id}">Pular episódios</button></div>`).join('')}
      <div class="dash-actions v40-actions">
        <button id="v40LWhere">▶️ Onde parei</button><button id="v40LTime">⏱ Tempo restante</button><button id="v40LRank">🏆 Ranking das notas</button>
        <button id="v40LHero">🦸 Notas por herói</button><button id="v40LRew">🔁 Quero rever</button><button id="v40LDiary">📓 Diário</button>
        <button id="v40LCaps">💊 Cápsula do tempo</button><button id="v40LLink">🔗 Ligar listas${V40.linkOn() ? ' ✓' : ''}</button>
      </div></div>`;
    const anchor = box.querySelector('.v40-cd-card') || box.querySelector('.v40-today-card');
    if (anchor) anchor.insertAdjacentHTML('afterend', html); else box.insertAdjacentHTML('afterbegin', html);
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
    on('v40HomeWg', V40.openWeekGoal); on('v40LWhere', V40.openWherePaused); on('v40LTime', V40.openTimeLeft); on('v40LRank', V40.openRatingRanking);
    on('v40LHero', () => { V40.ligaTab = 'herois'; V40.set('liga-tab', 'herois'); switchTab('tabLiga'); });
    on('v40LRew', V40.openRewatchList); on('v40LDiary', V40.openDiaryAll); on('v40LCaps', V40.openCapsule); on('v40LLink', V40.openLinkLists);
    box.querySelectorAll('[data-skipser]').forEach(b => b.addEventListener('click', () => V40.openSkipEpisodes(+b.dataset.skipser)));
  }
  const home0 = V40.renderHomeExtra;
  if (home0) V40.renderHomeExtra = function () { const r = home0.apply(this, arguments); try { decorateHome(); } catch (e) { console.error(e); } return r; };

  // ---------- linha do item: id pro "onde parei", 🎟, 📓, selos ----------
  const deco0 = window.v40DecorateRow;
  if (deco0) window.v40DecorateRow = function (row, it) {
    const r = deco0.apply(this, arguments);
    try {
      row.dataset.itemId = it.id;
      const extra = row.querySelector('.v40-row-extra');
      if (extra && !extra.querySelector('[data-act="diary"]')) {
        const add = (act, label, fn) => { const b = document.createElement('button'); b.dataset.act = act; b.textContent = label; b.addEventListener('click', ev => { ev.stopPropagation(); fn(); }); extra.appendChild(b); };
        if (kindOf(it) === 'filme') add('cinema', it.cinema ? '🎟 Tirar "cinema"' : '🎟 Vi no cinema', () => V40.toggleCinema(it));
        add('diary', `📓 Diário${(it.diary || []).length ? ` (${it.diary.length})` : ''}`, () => V40.openDiary(it));
        if (kindOf(it) === 'serie' && !it.done) add('skipeps', '⏭ Pular episódios', () => V40.openSkipEpisodes(it.id));
      }
      const tagsHtml = (it.cinema ? '<span class="v40-tag cinema">🎟 cinema</span>' : '') + ((it.diary || []).length ? '<span class="v40-tag">📓</span>' : '');
      if (tagsHtml && !row.querySelector('.v40-tag.cinema, .v40-tag.diary-t')) {
        const tags = row.querySelector('.v40-tags');
        if (tags) tags.insertAdjacentHTML('beforeend', tagsHtml);
        else if (extra && extra.parentElement) extra.parentElement.insertAdjacentHTML('afterbegin', `<div class="v40-tags">${tagsHtml}</div>`);
      }
    } catch (e) {}
    return r;
  };
  // 18/12/2026: estreia de Guerras Secretas é 16/12/2027 (não 17) — acerta o item já salvo no aparelho
  setTimeout(() => {
    try {
      if (typeof items === 'undefined') return;
      const it = items.find(i => i.key === 'k166');
      if (!it) return;
      let ch = false;
      if (/17\/12\/2027/.test(it.text)) { it.text = it.text.replace(/17\/12\/2027/g, '16/12/2027'); ch = true; }
      if (!it.done && it.watchStart === '2027-12-17') { it.watchStart = '2027-12-16'; it.watchEnd = '2027-12-16'; ch = true; }
      if (ch) { save(); try { render(); } catch (e) {} }
    } catch (e) {}
  }, 1800);
})();
