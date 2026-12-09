/* =====================================================================
 * UCM Watchlist — v40.8.24 — 🗓 Cronograma (plano da v40.8.30, fase 1)
 *  31 📝 Modo resumo          32 💤 folga tocando num dia do calendário
 *  33 🏁 previsão do fim      34 ⏩ adiantar / ⏪ adiar 1 dia
 *  35 🎨 calendário colorido  37 🐢 semana lenta escolhida por você
 *  86 ⏭ pular por enquanto   89 ⏳ contagem regressiva das estreias
 *  92 📜 histórico de mudanças do cronograma
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const iso2d = iso => new Date(iso + 'T12:00:00');
  const fixedOf = k => { try { return typeof FIXED_DATES !== 'undefined' && FIXED_DATES[k]; } catch (e) { return false; } };
  const trioKeys = () => { try { return typeof TRIOS !== 'undefined' ? TRIOS.flatMap(c => c.keys) : []; } catch (e) { return []; } };
  const pauseDay = iso => { try { return isPauseDay(iso2d(iso)); } catch (e) { return false; } };
  const slowDay = iso => { try { return isSlowDay(iso2d(iso)); } catch (e) { return false; } };
  const restDay = iso => { try { return typeof isRestDay === 'function' && isRestDay(iso2d(iso)); } catch (e) { return false; } };

  // ---------- 92 📜 histórico de mudanças ----------
  V40.cronLog = function (msg, before, after) {
    const L = V40.get('cron-log', []);
    L.push({ d: V40.today(), t: V40.nowHM(), msg, before: before || null, after: after || null });
    while (L.length > 300) L.shift();
    V40.set('cron-log', L);
  };
  const applyAndRecalc0 = V40.applyAndRecalc;
  V40.applyAndRecalc = function (msg) {
    const before = V40.endDate();
    applyAndRecalc0(msg);
    V40.cronLog(msg, before, V40.endDate());
  };
  V40.openCronLog = function () {
    const L = V40.get('cron-log', []).slice().reverse();
    V40.modal(`<h3>📜 Mudanças no cronograma</h3>
      <p class="v40-muted">Tudo que mexeu nas datas: folgas, semana lenta, adiantar, pular, resumo…</p>
      ${L.length ? L.map(e => `<div class="v40-row"><span style="flex:1">${V40.esc(e.msg)}<br><small class="v40-muted">${V40.fmtBR(e.d)} ${e.t}${e.before && e.after && e.before !== e.after ? ` · fim ${V40.fmtBR(e.before, true)} → <b>${V40.fmtBR(e.after, true)}</b>` : (e.after ? ` · fim ${V40.fmtBR(e.after, true)}` : '')}</small></span></div>`).join('') : '<p class="v40-muted">Nada ainda. A partir de agora, toda mudança aparece aqui.</p>'}`);
  };

  // desfazer: guarda a lista antes da mudança
  function snapshot() { return { items: JSON.stringify(items) }; }
  function restore(snap, msg) {
    items = JSON.parse(snap.items);
    save(); render();
    V40.toast('↺ ' + (msg || 'Desfeito'));
    V40.cronLog('↺ Desfeito: ' + (msg || ''), null, V40.endDate());
  }

  // ---------- 37 🐢 semana lenta (o simulador também entende) ----------
  const sim0 = V40.simulate;
  V40.simulate = function (opts) {
    opts = opts || {};
    if (!opts.extraSlow) return sim0(opts);
    const real = localStorage.getItem('v40-extra-slow');
    try {
      localStorage.setItem('v40-extra-slow', JSON.stringify(V40.get('extra-slow', []).concat(opts.extraSlow)));
      return sim0(opts);
    } finally {
      if (real === null) localStorage.removeItem('v40-extra-slow'); else localStorage.setItem('v40-extra-slow', real);
    }
  };
  V40.openSlowWeek = function () {
    const t = V40.today();
    const L = V40.get('extra-slow', []);
    V40.modal(`<h3>🐢 Semana lenta</h3>
      <p class="v40-muted">Nos dias escolhidos é 1 episódio por dia (e filme/curta um por dia). Não para a lista, só desacelera — bom pra semana de prova, jogo novo, viagem…</p>
      <div class="v40-row"><label style="flex:1">De <input type="date" id="v40SlowA" value="${t}" min="${t}"></label><label style="flex:1">até <input type="date" id="v40SlowB" value="${V40.addDays(t, 6)}" min="${t}"></label></div>
      <p id="v40SlowPrev" class="v40-muted"></p>
      <button class="v40-primary" id="v40SlowAdd" style="width:100%;">🐢 Ativar</button>
      <h4 style="margin:12px 0 4px;">Períodos lentos que você marcou</h4>
      ${L.length ? L.map(([a, b], i) => `<div class="v40-row"><span style="flex:1">${V40.fmtBR(a, true)} → ${V40.fmtBR(b, true)}</span><button data-slowdel="${i}">Tirar</button></div>`).join('') : '<p class="v40-muted">Nenhum.</p>'}`);
    const prev = () => {
      const a = document.getElementById('v40SlowA').value, b = document.getElementById('v40SlowB').value;
      if (!a || !b || b < a) { document.getElementById('v40SlowPrev').textContent = 'Escolha um período válido.'; return; }
      const now = V40.endDate(), end = V40.simulate({ extraSlow: [[a, b]] });
      document.getElementById('v40SlowPrev').innerHTML = `Fim da lista: ${now ? V40.fmtBR(now, true) : '—'} → <b>${end ? V40.fmtBR(end, true) : '—'}</b>`;
    };
    ['v40SlowA', 'v40SlowB'].forEach(id => document.getElementById(id).addEventListener('change', prev));
    prev();
    document.getElementById('v40SlowAdd').addEventListener('click', () => {
      if (!V40.guard()) return;
      const a = document.getElementById('v40SlowA').value, b = document.getElementById('v40SlowB').value;
      if (!a || !b || b < a) return;
      const list = V40.get('extra-slow', []); list.push([a, b]); V40.set('extra-slow', list);
      closeModal();
      V40.applyAndRecalc(`🐢 Semana lenta ${V40.fmtBR(a)}–${V40.fmtBR(b)}`);
    });
    document.querySelectorAll('[data-slowdel]').forEach(btn => btn.addEventListener('click', () => {
      if (!V40.guard()) return;
      const list = V40.get('extra-slow', []); const [a, b] = list.splice(+btn.dataset.slowdel, 1)[0] || [];
      V40.set('extra-slow', list);
      closeModal();
      V40.applyAndRecalc(`🐢 Tirou a semana lenta ${a ? V40.fmtBR(a) : ''}–${b ? V40.fmtBR(b) : ''}`);
    }));
  };

  // ---------- 32 💤 folga / dia lento num dia escolhido ----------
  V40.toggleDayOff = function (iso) {
    if (!V40.guard()) return;
    const P = V40.get('extra-pauses', []);
    const mine = P.findIndex(([a, b]) => a === iso && b === iso);
    if (mine >= 0) {
      P.splice(mine, 1); V40.set('extra-pauses', P);
      closeModal(); V40.applyAndRecalc(`↺ Tirou a folga de ${V40.fmtBR(iso)}`);
      return;
    }
    const end = V40.simulate({ extraPauses: [[iso, iso]] });
    if (!confirm(`Folga em ${V40.fmtBR(iso, true)}? O que estava nesse dia anda pra frente.\nFim da lista passa a ser ${end ? V40.fmtBR(end, true) : '—'}.`)) return;
    P.push([iso, iso]); V40.set('extra-pauses', P);
    closeModal(); V40.applyAndRecalc(`💤 Folga em ${V40.fmtBR(iso)}`);
  };
  V40.toggleDaySlow = function (iso) {
    if (!V40.guard()) return;
    const L = V40.get('extra-slow', []);
    const mine = L.findIndex(([a, b]) => a === iso && b === iso);
    if (mine >= 0) { L.splice(mine, 1); V40.set('extra-slow', L); closeModal(); V40.applyAndRecalc(`↺ ${V40.fmtBR(iso)} voltou ao ritmo normal`); return; }
    L.push([iso, iso]); V40.set('extra-slow', L);
    closeModal(); V40.applyAndRecalc(`🐢 Dia lento em ${V40.fmtBR(iso)}`);
  };

  // ---------- 35 🎨 calendário colorido + botões no dia ----------
  const cal0 = V40.openMonthCalendar;
  V40.openMonthCalendar = function (ym) {
    cal0(ym);
    const fin = V40.finals ? V40.finals() : null;
    const finDays = {};
    if (fin) { finDays[fin.liga] = '🏅'; finDays[fin.camp] = '🏆'; finDays[fin.inf1] = '♾️'; finDays[fin.inf2] = '♾️'; finDays[fin.mundial] = '🌀'; }
    const P = V40.get('extra-pauses', []), S = V40.get('extra-slow', []);
    const t = V40.today();
    document.querySelectorAll('.v40-cal-cell[data-day]').forEach(c => {
      const d = c.dataset.day;
      const mineOff = P.some(([a, b]) => d >= a && d <= b);
      if (restDay(d)) c.classList.add('rest');
      if (slowDay(d)) c.classList.add('slow');
      if (mineOff) c.classList.add('off');
      if (finDays[d]) { c.classList.add('final'); c.insertAdjacentHTML('beforeend', `<span class="df">${finDays[d]}</span>`); }
      if (d >= t) c.addEventListener('click', () => setTimeout(() => {
        const out = document.getElementById('v40CalDay');
        if (!out) return;
        const isOff = P.some(([a, b]) => a === d && b === d), isSlow = S.some(([a, b]) => a === d && b === d);
        const fixedPause = pauseDay(d) && !mineOff;
        out.insertAdjacentHTML('beforeend', `<div class="dash-actions" style="margin-top:8px;">
          ${fixedPause ? `<span class="v40-muted">💤 Esse dia já é pausa${restDay(d) ? ' (domingo de folga)' : ''}.</span>` : `<button data-dayoff="${d}">${isOff ? '↺ Tirar a folga' : '💤 Folga neste dia'}</button>`}
          ${fixedPause ? '' : `<button data-dayslow="${d}">${isSlow ? '↺ Ritmo normal' : '🐢 Dia lento'}</button>`}
          ${finDays[d] ? `<span class="v40-muted">${finDays[d]} dia de final na Liga</span>` : ''}</div>`);
        out.querySelectorAll('[data-dayoff]').forEach(b => b.addEventListener('click', () => V40.toggleDayOff(b.dataset.dayoff)));
        out.querySelectorAll('[data-dayslow]').forEach(b => b.addEventListener('click', () => V40.toggleDaySlow(b.dataset.dayslow)));
      }, 0));
    });
    const leg = document.querySelector('#modalBox .v40-muted');
    if (leg) leg.insertAdjacentHTML('beforeend', '<br><span class="v40-cal-leg off">folga sua</span> <span class="v40-cal-leg rest">domingo de folga</span> <span class="v40-cal-leg slow">dia lento</span> <span class="v40-cal-leg final">final da Liga</span> · toque num dia de hoje em diante pra marcar folga ou dia lento.');
  };

  // ---------- 34 ⏩ adiantar 1 dia ----------
  V40.pullForward = function () {
    if (!V40.guard()) return;
    const t = V40.today();
    const tk = trioKeys();
    const pend = sortItems(items.filter(i => !i.done));
    const x = pend.find(i => i.watchStart && i.watchStart > t && !fixedOf(i.key) && !tk.includes(i.key));
    if (!x) { V40.toast('Nada pra adiantar agora.'); return; }
    let d = V40.addDays(x.watchStart, -1), gap = 0;
    while (d >= t && pauseDay(d)) { d = V40.addDays(d, -1); gap++; }
    if (d < t) { V40.toast('O próximo item já está no dia mais cedo possível (o que tem antes é pausa).'); return; }
    let floor = null; try { floor = typeof MARATONA_START !== 'undefined' ? MARATONA_START : null; } catch (e) {}
    if (floor && d < floor) { V40.toast(`A maratona começa em ${V40.fmtBR(floor)} — não dá pra adiantar pra antes disso.`); return; }
    // não atravessa pausa longa (ex.: Maratona Doomsday): só pula folgas soltas de 1–2 dias
    if (gap > 2) { V40.toast(`Antes de "${V40.cleanName ? V40.cleanName(x) : x.text}" tem uma pausa de ${gap} dias — não dá pra adiantar por cima dela.`); return; }
    const snap = snapshot(), before = V40.endDate();
    recomputeSchedule(x.id, d);
    const after = V40.endDate();
    const name = V40.cleanName ? V40.cleanName(x) : x.text;
    items = JSON.parse(snap.items);
    if (!confirm(`Adiantar 1 dia?\n"${name}" passa de ${V40.fmtBR(x.watchStart)} pra ${V40.fmtBR(d)}, e o que vem depois anda junto.\nFim da lista: ${V40.fmtBR(before, true)} → ${V40.fmtBR(after, true)}.\n\n(Vale como plano: se você não assistir e depois mexer em folgas/ritmo, ele pode voltar pro dia normal.)`)) return;
    recomputeSchedule(x.id, d);
    save(); render();
    V40.cronLog(`⏩ Adiantou 1 dia (${name})`, before, after);
    V40.logEvent && V40.logEvent('plan', { name: '⏩ Adiantou 1 dia' });
    V40.toast(`⏩ Adiantado · fim ${V40.fmtBR(after, true)}`, () => restore(snap, 'Adiantar 1 dia'));
  };

  // ---------- 86 ⏭ pular por enquanto ----------
  V40.postponeItem = function (id) {
    if (!V40.guard()) return;
    const it = items.find(i => i.id === id);
    if (!it) return;
    const sib = items.filter(i => i.phase === it.phase).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const k = sib.indexOf(it);
    const nx = sib.slice(k + 1).find(i => !i.done && !fixedOf(i.key));
    if (!nx) { V40.toast('É o último da fase — não tem com quem trocar.'); return; }
    if (!confirm(`Pular "${V40.cleanName ? V40.cleanName(it) : it.text}" por enquanto?\nEle troca de lugar com "${V40.cleanName ? V40.cleanName(nx) : nx.text}".`)) return;
    const snap = snapshot(), before = V40.endDate();
    const steps = sib.indexOf(nx) - k;
    for (let s = 0; s < steps; s++) moveItem(it.id, 1);
    V40.cronLog(`⏭ Pulou por enquanto: ${V40.cleanName ? V40.cleanName(it) : it.text}`, before, V40.endDate());
    V40.toast('⏭ Fica pra depois', () => restore(snap, 'Pular por enquanto'));
  };

  // ---------- 31 📝 modo resumo ----------
  // 09/12/2026: virou "📝 Vou ver resumo" — o título (filme ou série) passa a ocupar 1 dia só no
  // cronograma, e as datas de tudo depois se ajustam sozinhas. Depois de visto fica o selo "resumo".
  V40.toggleResumo = function (it) {
    if (!V40.guard()) return;
    const nm = V40.cleanName ? V40.cleanName(it) : it.text;
    const msg = it.resumo
      ? `Tirar o "resumo" de "${nm}"?${it.done ? '' : ' Ele volta a ocupar os dias normais (as datas da lista mudam).'}`
      : (it.done ? `Marcar "${nm}" como "vi só o resumo"?` : `Vou ver só o resumo de "${nm}"? Ele passa a ocupar 1 dia só e as datas da lista se ajustam.`);
    if (!confirm(msg)) return;
    it.resumo = !it.resumo;
    if (!it.done) {
      try {
        const pend = sortItems(items.filter(i => !i.done));
        const idx = pend.findIndex(i => i.id === it.id);
        const prevEnd = pend.slice(0, idx).reduce((m, i) => (i.watchEnd && i.watchEnd > m ? i.watchEnd : m), '');
        let start = it.watchStart || V40.today();
        if (prevEnd) { const nx = V40.addDays(prevEnd, 1); if (nx < start) start = nx; }
        if (start < V40.today()) start = V40.today();
        recomputeSchedule(it.id, start);
      } catch (e) { try { recomputeSchedule(it.id); } catch (e2) {} }
    }
    save(); render();
    V40.cronLog(`${it.resumo ? '📝 Vai ver resumo' : '↺ Tirou "resumo"'}: ${nm}`);
    V40.toast(it.resumo ? (it.done ? '📝 Marcado: vi só o resumo' : `📝 Resumo: fica em ${V40.fmtBR(it.watchStart, true)} · datas atualizadas`) : (it.done ? '↺ Volta a contar como visto normal' : '↺ Volta a ser completo · datas atualizadas'));
  };

  // 30/11/2026: o "📝 Vi só o resumo" do Ultimate foi tocado sem querer — desfaz 1x
  setTimeout(() => {
    try {
      if (localStorage.getItem('v40-fix-resumo-k52')) return;
      const u = items.find(i => i.key === 'k52');
      if (u && u.resumo) { delete u.resumo; save(); render(); }
      localStorage.setItem('v40-fix-resumo-k52', '1');
    } catch (e) {}
  }, 1500);

  // 01/12/2026: o "🔁 Quero rever" do Ultimate foi tocado sem querer — desfaz 1x
  setTimeout(() => {
    try {
      if (localStorage.getItem('v40-fix-rewatch-k52')) return;
      const u = items.find(i => i.key === 'k52');
      if (u && u.rewatch) { delete u.rewatch; save(); render(); }
      localStorage.setItem('v40-fix-rewatch-k52', '1');
    } catch (e) {}
  }, 1600);

  // ---------- 89 ⏳ contagem regressiva + 33 🏁 previsão ----------
  const PREMIERES = [['2026-12-17', '🎬 Vingadores: Doomsday'], ['2027-12-17', '⚔️ Vingadores: Guerras Secretas']];
  const skipCache = {};
  V40.countdownHtml = function () {
    const t = V40.today();
    const rows = PREMIERES.filter(([d]) => V40.daysBetween(t, d) >= -1).map(([d, n]) => {
      const k = V40.daysBetween(t, d);
      return `<span class="v40-cd"><b>${k > 0 ? k : (k === 0 ? 'HOJE' : 'estreou')}</b>${k > 0 ? ` dia${k === 1 ? '' : 's'}` : ''} · ${n} <small class="v40-muted">${V40.fmtBR(d, true)}</small></span>`;
    });
    const end = V40.endDate();
    // ⚡ v40.8.35: o "se pular hoje" (recalcula a lista inteira) fica guardado e é feito depois de abrir a tela
    const sk = t + '|' + end + '|' + items.filter(i => i.done).length;
    let skip = skipCache[sk];
    if (skip === undefined && end) setTimeout(() => { if (skipCache[sk] !== undefined) return; try { skipCache[sk] = V40.simulate({ extraPauses: [[t, t]] }); } catch (e) { skipCache[sk] = null; } const el = document.getElementById('v40CdSkip'); if (el && skipCache[sk] && skipCache[sk] !== end) el.textContent = `(se pular hoje: ${V40.fmtBR(skipCache[sk], true)})`; }, 1200);
    return `<div class="v40-cd-card">${rows.join('')}
      ${end ? `<span class="v40-cd"><b>🏁 ${V40.fmtBR(end, true)}</b> · fim desta lista<small class="v40-muted" id="v40CdSkip">${skip && skip !== end ? `(se pular hoje: ${V40.fmtBR(skip, true)})` : ''}</small></span>` : ''}</div>`;
  };

  // ---------- encaixe na tela inicial e no item ----------
  function decorateHome() {
    const box = document.getElementById('v40Home');
    if (!box || box.dataset.cron === V40.today() + items.length + (V40.endDate() || '')) return;
    box.querySelectorAll('.v40-cd-card,.v40-cron-actions').forEach(x => x.remove());
    const card = box.querySelector('.v40-today-card');
    const html = V40.countdownHtml();
    if (card) card.insertAdjacentHTML('afterend', html); else box.insertAdjacentHTML('afterbegin', html);
    const acts = box.querySelector('.v40-today-actions');
    if (acts) {
      const sk = acts.querySelector('#v40HomeSkip');
      if (sk && !/Desfazer/.test(sk.textContent)) sk.textContent = '⏪ Adiar 1 dia';
      acts.insertAdjacentHTML('beforeend', '<button id="v40HomePull" class="v40-cron-actions">⏩ Adiantar 1 dia</button><button id="v40HomeSlow" class="v40-cron-actions">🐢 Semana lenta</button><button id="v40HomeCronLog" class="v40-cron-actions">📜 Mudanças</button>');
      acts.querySelector('#v40HomePull').addEventListener('click', V40.pullForward);
      acts.querySelector('#v40HomeSlow').addEventListener('click', V40.openSlowWeek);
      acts.querySelector('#v40HomeCronLog').addEventListener('click', V40.openCronLog);
    }
    // ⏭ ao lado de cada título de hoje que ainda não foi visto
    const plan = V40.todayPlan ? V40.todayPlan() : null;
    if (plan && card) {
      card.querySelectorAll('.v40-today-t').forEach((el, i) => {
        const x = plan.titles[i];
        if (!x || x.done || el.querySelector('.v40-postpone')) return;
        const b = document.createElement('button');
        b.className = 'v40-postpone'; b.textContent = '⏭ depois'; b.title = 'Pular por enquanto';
        b.addEventListener('click', ev => { ev.stopPropagation(); V40.postponeItem(x.it.id); });
        el.appendChild(b);
      });
    }
    box.dataset.cron = V40.today() + items.length + (V40.endDate() || '');
  }
  const home0 = V40.renderHomeExtra;
  if (home0) V40.renderHomeExtra = function () {
    const r = home0.apply(this, arguments);
    try { const b = document.getElementById('v40Home'); if (b) b.dataset.cron = ''; decorateHome(); } catch (e) { console.error(e); }
    return r;
  };

  // botão 📝 nas ações extras do item + selo na lista
  // 30/11/2026: no item do dia (o que tem pra ver HOJE) os botões do título ficam sempre abertos
  const isDayItem = it => {
    try { if (typeof isToday === 'function') return !!isToday(it); } catch (e) {}
    try { if (simpleKind(it) === 'serie') return V40.seriesStatus(it, V40.today()).todayN > 0; } catch (e) {}
    const t = V40.today(); return !!(it.watchStart && it.watchStart <= t && it.watchEnd >= t);
  };
  const deco0 = window.v40DecorateRow;
  if (deco0) window.v40DecorateRow = function (row, it) {
    const r = deco0.apply(this, arguments);
    try { row.classList.toggle('v40-today-item', !it.done && isDayItem(it)); } catch (e) {}
    try {
      const extra = row.querySelector('.v40-row-extra');
      if (extra && !extra.querySelector('[data-act="resumo"]')) {
        const b = document.createElement('button');
        b.dataset.act = 'resumo';
        b.textContent = it.resumo ? (it.done ? '📝 Tirar "só resumo"' : '↺ Vou ver completo') : (it.done ? '📝 Vi só o resumo' : '📝 Vou ver resumo');
        b.addEventListener('click', ev => { ev.stopPropagation(); V40.toggleResumo(it); });
        extra.appendChild(b);
      }
      if (it.resumo && !row.querySelector('.v40-tag.resumo')) {
        const tags = row.querySelector('.v40-tags');
        const tag = '<span class="v40-tag resumo">📝 resumo</span>';
        if (tags) tags.insertAdjacentHTML('beforeend', tag);
        else { const main = extra ? extra.parentElement : null; if (main) main.insertAdjacentHTML('afterbegin', `<div class="v40-tags">${tag}</div>`); }
      }
    } catch (e) {}
    return r;
  };
})();
