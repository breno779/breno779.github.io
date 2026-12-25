/* =====================================================================
 * UCM Watchlist — v40.7.4 — 🛟 Proteção contra perda de progresso
 *  - Toda vez que a lista é salva, anota no "diário" quantos episódios/notas tem e quem salvou.
 *  - Se um salvamento TIRA episódios marcados (2+) ou notas, guarda a versão de ANTES (cópia de segurança).
 *  - Também guarda uma cópia automática a cada 20 min de uso (últimas 48), além da cópia diária.
 *  - Tudo fica no aparelho (IndexedDB), aparece no 🕰 Histórico de versões e dá pra voltar.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const LIST = window.V40_LIST || 'oficial';
  const DB = 'ucm-guard', ST = 'snaps';
  const LOGK = 'v40guard-log-' + LIST;
  const KEEP_LOSS = 30, KEEP_AUTO = 48, AUTO_MIN = 20;

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore(ST, { keyPath: 'id' }); s.createIndex('list', 'list'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function put(snap) {
    const db = await idb();
    await new Promise((res, rej) => { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).put(snap); t.oncomplete = res; t.onerror = () => rej(t.error); });
    // limpa as antigas do mesmo tipo
    const all = await listSnaps();
    const same = all.filter(s => s.kind === snap.kind);
    const keep = snap.kind === 'perda' ? KEEP_LOSS : snap.kind === 'marco' ? 20 : KEEP_AUTO;
    const del = same.slice(keep);
    if (del.length) await new Promise(res => { const t = db.transaction(ST, 'readwrite'); del.forEach(s => t.objectStore(ST).delete(s.id)); t.oncomplete = res; t.onerror = res; });
  }
  async function listSnaps() {
    const db = await idb();
    return new Promise((res) => {
      const out = [];
      const t = db.transaction(ST, 'readonly');
      const q = t.objectStore(ST).index('list').openCursor(IDBKeyRange.only(LIST));
      q.onsuccess = () => { const c = q.result; if (c) { out.push(c.value); c.continue(); } else res(out.sort((a, b) => b.at.localeCompare(a.at))); };
      q.onerror = () => res(out);
    });
  }
  async function getSnap(id) {
    const db = await idb();
    return new Promise(res => { const r = db.transaction(ST, 'readonly').objectStore(ST).get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
  }

  // contagem: episódios marcados (+ títulos vistos) e notas dadas
  function counts(list) {
    let eps = 0, rates = 0, done = 0;
    (list || []).forEach(it => {
      if (it.done) done++;
      if (Array.isArray(it.epDone)) eps += it.epDone.filter(Boolean).length;
      if (typeof it.rating === 'number' && it.rating > 0) rates++;
      if (Array.isArray(it.epRatings)) rates += it.epRatings.filter(v => typeof v === 'number').length;
    });
    return { eps, rates, done };
  }
  V40.guardCounts = counts;
  function who() {
    if (V40.saveSrc) return V40.saveSrc;
    const st = (new Error().stack || '').split('\n').slice(3, 8).map(l => (/at ([\w.$]+)/.exec(l) || /^([\w.$]+)@/.exec(l.trim()) || [])[1]).filter(Boolean);
    return st.length ? st.slice(0, 3).join('<') : 'você';
  }
  function logPush(e) {
    try {
      const L = JSON.parse(localStorage.getItem(LOGK) || '[]');
      L.push(e); while (L.length > 200) L.shift();
      localStorage.setItem(LOGK, JSON.stringify(L));
    } catch (er) {}
  }

  const origSave = window.save;
  let lastAuto = 0, last = null;
  window.save = function () {
    let prevRaw = null, prev = null;
    try { prevRaw = localStorage.getItem(STORAGE_KEY); prev = prevRaw ? counts(JSON.parse(prevRaw).items) : null; } catch (e) {}
    let before = null; try { before = localStorage.getItem('ucm-last-saved'); } catch (e) {}
    let r = origSave.apply(this, arguments);
    // 🕵️ 25/12/2026: toda nota de título que mudar fica registrada com a ORIGEM (você, nuvem, correção…),
    // pra descobrir o que trocou a nota de WandaVision / Olhos de Wakanda sozinha. Aparece no 🩺 Diagnóstico.
    try {
      if (prevRaw && !window.V40_LIST) {
        const pv = {}; (JSON.parse(prevRaw).items || []).forEach(x => { if (x && x.key) pv[x.key] = x.rating || 0; });
        const ch = items.filter(x => x.key && x.key in pv && (x.rating || 0) !== pv[x.key]);
        if (ch.length && ch.length <= 6) {
          const src = who(), L = V40.get('diag-rate', []) || [];
          ch.forEach(x => L.unshift({ at: new Date().toISOString(), n: (x.text || '').replace(/^\S+\s/, '').slice(0, 28), de: pv[x.key], para: x.rating || 0, src: String(src).slice(0, 80) }));
          V40.set('diag-rate', L.slice(0, 25));
        }
      }
    } catch (e) {}
    // v40.8.38: se o aparelho encheu, a lista NÃO salva (antes isso passava calado). Libera espaço e tenta de novo.
    try {
      const after = localStorage.getItem('ucm-last-saved');
      if (after === before) {
        const K = 'v40fut-sims-' + LIST;
        try { const all = JSON.parse(localStorage.getItem(K) || '{}'); const ks = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)); if (ks.length > 600) { ks.slice(600).forEach(k => delete all[k]); localStorage.setItem(K, JSON.stringify(all)); } } catch (e) {}
        try { Object.keys(localStorage).filter(k => /^v40-snap-\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(0, -3).forEach(k => localStorage.removeItem(k)); } catch (e) {}
        r = origSave.apply(this, arguments);
        if (localStorage.getItem('ucm-last-saved') === before) V40.toast && V40.toast('⚠️ O aparelho está sem espaço e a lista não foi salva! Apague dados do navegador de outros sites ou me avise.');
        else V40.toast && V40.toast('🧹 O aparelho estava cheio: apaguei jogos simulados antigos e cópias velhas pra conseguir salvar.');
      }
    } catch (e) {}
    try {
      const now = counts(items);
      const src = who();
      if (!last || !prev || now.eps !== prev.eps || now.rates !== prev.rates || now.done !== prev.done) {
        logPush({ t: new Date().toISOString(), eps: now.eps, rates: now.rates, done: now.done, src });
      }
      last = now;
      const lostEps = prev ? prev.eps - now.eps : 0, lostRates = prev ? prev.rates - now.rates : 0;
      if (prevRaw && (lostEps >= 2 || lostRates >= 1 || (prev && prev.done - now.done >= 2))) {
        put({ id: 'p' + Date.now(), list: LIST, kind: 'perda', at: new Date().toISOString(), raw: prevRaw, c: prev, lost: { eps: lostEps, rates: lostRates }, src }).catch(() => {});
      }
      if (Date.now() - lastAuto > AUTO_MIN * 60000) {
        lastAuto = Date.now();
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) put({ id: 'a' + Date.now(), list: LIST, kind: 'auto', at: new Date().toISOString(), raw, c: now, src }).catch(() => {});
      }
    } catch (e) {}
    return r;
  };

  // 📌 cópia marcada antes de uma mudança grande (ex.: reorganização do cronograma) — 1 por rótulo
  V40.guardSnap = function (label) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const flag = 'v40guard-marco-' + LIST + '-' + label;
      if (localStorage.getItem(flag)) return;
      localStorage.setItem(flag, '1');
      put({ id: 'm' + Date.now(), list: LIST, kind: 'marco', at: new Date().toISOString(), raw, c: counts(JSON.parse(raw).items), src: label, label }).catch(() => {});
    } catch (e) {}
  };
  // ---------- tela (dentro do 🕰 Histórico de versões) ----------
  const fmt = iso => { const d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  V40.guardHtml = async function () {
    let snaps = [];
    try { snaps = await listSnaps(); } catch (e) {}
    const loss = snaps.filter(s => s.kind === 'perda'), auto = snaps.filter(s => s.kind === 'auto'), marco = snaps.filter(s => s.kind === 'marco');
    const row = s => `<div class="v40-row"><span style="flex:1">${fmt(s.at)}<br><small class="v40-muted">${s.c.eps} episódios · ${s.c.rates} notas${s.lost ? ` · <b style="color:#e57373">antes de perder ${s.lost.eps > 0 ? s.lost.eps + ' ep.' : ''}${s.lost.eps > 0 && s.lost.rates > 0 ? ' e ' : ''}${s.lost.rates > 0 ? s.lost.rates + ' nota(s)' : ''}</b>` : ''}</small></span><button data-gsnap="${s.id}">Voltar pra essa</button></div>`;
    let log = [];
    try { log = JSON.parse(localStorage.getItem(LOGK) || '[]'); } catch (e) {}
    return `${marco.length ? `<h4 style="margin:14px 0 4px;">📌 Cópias antes de mudanças grandes</h4>${marco.map(s => row(s).replace('<span style="flex:1">', `<span style="flex:1"><b>${V40.esc(s.label || '')}</b><br>`)).join('')}` : ''}
      <h4 style="margin:14px 0 4px;">🛟 Cópias de segurança (antes de perder algo)</h4>
      ${loss.length ? loss.map(row).join('') : '<p class="v40-muted">Nenhuma perda detectada até agora.</p>'}
      <details class="v40-help"><summary>⏱ Cópias automáticas (a cada ${AUTO_MIN} min de uso) · ${auto.length}</summary>${auto.map(row).join('') || '<p class="v40-muted">Ainda sem.</p>'}</details>
      <details class="v40-help"><summary>📜 Diário de mudanças (últimas ${Math.min(log.length, 60)})</summary><div style="font-size:.72rem;font-family:'JetBrains Mono',monospace;">${log.slice(-60).reverse().map(e => `<div>${fmt(e.t)} · ${e.eps} eps · ${e.rates} notas · ${V40.esc(String(e.src || ''))}</div>`).join('') || 'vazio'}</div></details>`;
  };
  V40.wireGuard = function (el) {
    (el || document).querySelectorAll('[data-gsnap]').forEach(b => b.addEventListener('click', async () => {
      if (V40.guard && !V40.guard()) return;
      const s = await getSnap(b.dataset.gsnap);
      let data = null;
      try { data = JSON.parse(s.raw); } catch (e) {}
      if (!data || !Array.isArray(data.items)) { V40.toast('❌ Cópia inválida'); return; }
      if (!confirm(`Voltar a lista pra como estava em ${fmt(s.at)}? (a de agora fica guardada e dá pra desfazer)`)) return;
      try { localStorage.setItem('v40-snap-before-restore', JSON.stringify({ at: new Date().toISOString(), items, trash })); } catch (e) {}
      V40.saveSrc = 'voltou cópia ' + fmt(s.at);
      items = withOrder(data.items);
      trash = Array.isArray(data.trash) ? data.trash : [];
      nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
      V40._state = null;
      save(); render(); V40.saveSrc = null;
      closeModal();
      V40.logEvent && V40.logEvent('restore', { name: fmt(s.at) });
      V40.toast(`🛟 Lista voltou pra ${fmt(s.at)}`, () => {
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem('v40-snap-before-restore') || 'null'); } catch (e) {}
        if (!prev) return;
        items = withOrder(prev.items); trash = prev.trash || []; V40._state = null; save(); render();
        V40.toast('↺ Desfeito');
      });
    }));
  };
  // cópia de antes da reorganização de 29/11 (guardada pela lista antes de recalcular) vira 📌 no histórico
  setTimeout(() => { try { const pre = localStorage.getItem(STORAGE_KEY + '-snap-before-reorg-1129'); const flag = 'v40guard-marco-' + LIST + '-reorg1129'; if (pre && !localStorage.getItem(flag)) { const d = JSON.parse(pre); localStorage.setItem(flag, '1'); put({ id: 'm' + Date.now(), list: LIST, kind: 'marco', at: d.at || new Date().toISOString(), raw: JSON.stringify({ items: d.items, trash: d.trash || [] }), c: counts(d.items), src: 'reorganização 29/11', label: 'Antes da reorganização de 29/11 (maratona até 12/12 + folga aos domingos)' }).catch(() => {}); } } catch (e) {} }, 1500);
  // primeira cópia automática logo ao abrir
  setTimeout(() => { try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) { lastAuto = Date.now(); put({ id: 'a' + Date.now(), list: LIST, kind: 'auto', at: new Date().toISOString(), raw, c: counts(items), src: 'abriu o app' }).catch(() => {}); } } catch (e) {} }, 3000);

  // =====================================================================
  // 🛟 11/12/2026 — recuperação: episódios/títulos marcados e notas que sumiram (ex.: Ultimate
  // Homem-Aranha e Vingadores Unidos). Junta TODAS as cópias de segurança deste aparelho e devolve
  // o que estava marcado/avaliado e hoje não está. Só ACRESCENTA (nunca desmarca nada).
  // =====================================================================
  V40.guardRecover = async function (opts) {
    opts = opts || {};
    const srcs = [];
    try { const all = await listSnaps(); for (const s of all) { if (opts.since && String(s.at) < opts.since) continue; try { const d = JSON.parse(s.raw); if (d && Array.isArray(d.items)) srcs.push({ at: s.at, kind: s.kind, src: s.src, items: d.items }); } catch (e) {} } } catch (e) {}
    (opts.since ? [STORAGE_KEY + '-pre-autosync-backup'] : [STORAGE_KEY + '-pre-autosync-backup', STORAGE_KEY + '-snap-before-reorg-1129']).forEach(k => { try { const d = JSON.parse(localStorage.getItem(k) || 'null'); if (d && Array.isArray(d.items) && !(opts.since && String(d.savedAt || d.at || '') < opts.since)) srcs.push({ at: d.savedAt || d.at || '', kind: 'backup', src: k, items: d.items }); } catch (e) {} });
    try { const d = JSON.parse(localStorage.getItem('v40-snap-before-sync') || 'null'); if (d && Array.isArray(d.items) && d.items.some(x => x.key === 'k162') === (LIST !== 'oficial') && !(opts.since && String(d.at || '') < opts.since)) srcs.push({ at: d.at || '', kind: 'backup', src: 'antes de juntar com a nuvem', items: d.items }); } catch (e) {}
    const skip = (key, e) => { try { return typeof isSkippedEp === 'function' && isSkippedEp(key, e); } catch (er) { return false; } };
    const epSkipV = (() => { try { return V40.get('epSkip', {}) || {}; } catch (e) { return {}; } })();
    const skipV = (key, e) => Array.isArray(epSkipV[key]) && epSkipV[key].includes(e);
    const by = {}; items.forEach(it => { if (it.key) by[it.key] = it; });
    const rep = {};
    const add = (it, what) => { const r = rep[it.key] = rep[it.key] || { name: V40.cleanName ? V40.cleanName(it) : it.text, eps: 0, rates: 0, done: false }; if (what === 'done') r.done = true; else r[what]++; };
    // da mais nova pra mais antiga
    srcs.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    for (const S of srcs) {
      for (const o of S.items) {
        const it = o && by[o.key]; if (!it) continue;
        if (o.done && !it.done && !it.rewatch) { it.done = true; it.completedAt = it.completedAt || o.completedAt; add(it, 'done'); }
        if (Array.isArray(o.epDone)) { if (!Array.isArray(it.epDone)) it.epDone = []; o.epDone.forEach((v, e) => { if (v && !it.epDone[e]) { it.epDone[e] = true; add(it, 'eps'); } }); }
        if (typeof o.rating === 'number' && o.rating > 0 && !(typeof it.rating === 'number' && it.rating > 0) && !o.ratingAuto) { it.rating = o.rating; if (o.plus) it.plus = o.plus; add(it, 'rates'); }
        if (Array.isArray(o.epRatings)) { o.epRatings.forEach((v, e) => { if (typeof v !== 'number' || skip(o.key, e) || skipV(o.key, e)) return; if (!Array.isArray(it.epRatings)) it.epRatings = []; if (typeof it.epRatings[e] !== 'number') { it.epRatings[e] = v; add(it, 'rates'); } }); }
        if (o.subRatings && !it.subRatings) { it.subRatings = JSON.parse(JSON.stringify(o.subRatings)); }
      }
    }
    const keys = Object.keys(rep);
    if (!keys.length) { if (opts.manual) V40.toast('🛟 Nada pra recuperar: as cópias de segurança não têm nada a mais do que a lista atual'); return 0; }
    try { localStorage.setItem(STORAGE_KEY + '-before-recover-1211', JSON.stringify({ at: new Date().toISOString(), raw: localStorage.getItem(STORAGE_KEY) })); } catch (e) {}
    V40.saveSrc = 'recuperação 11/12'; try { save(); } finally { V40.saveSrc = null; } render();
    // de onde veio a perda (pra eu saber o que causou)
    let cause = '';
    try { const loss = (await listSnaps()).filter(s => s.kind === 'perda'); if (loss[0]) cause = `${new Date(loss[0].at).toLocaleString('pt-BR')} · ${loss[0].src || '?'}`; } catch (e) {}
    try { localStorage.setItem('v40-recover-report-' + LIST, JSON.stringify({ at: new Date().toISOString(), rep, cause })); } catch (e) {}
    const lines = keys.map(k => rep[k]).sort((a, b) => (b.eps + b.rates) - (a.eps + a.rates)).map(r => `<div class="v40-row"><span style="flex:1">${V40.esc(r.name)}</span><small>${[r.done ? '✓ visto' : '', r.eps ? r.eps + ' ep.' : '', r.rates ? r.rates + ' nota(s)' : ''].filter(Boolean).join(' · ')}</small></div>`).join('');
    V40.modal(`<h3>🛟 Progresso recuperado</h3><p class="v40-muted">Achei nas cópias de segurança deste aparelho e devolvi (só acrescentei, nada foi desmarcado):</p>${lines}${cause ? `<p class="v40-muted" style="font-size:.75rem;margin-top:8px;">Última perda registrada: ${V40.esc(cause)}</p>` : ''}`);
    return keys.length;
  };
  // Doomsday (14/12/2026): episódios/notas do VisionQuest sumiram — recupera só das cópias dos
  // últimos dias (a maratona começou bem antes, então nada de "visto" antigo volta) e acerta as datas
  if (LIST !== 'oficial' && window.V40_MODE !== 'beta') setTimeout(async () => {
    try {
      if (localStorage.getItem('v40-recover-1214-' + LIST)) return;
      localStorage.setItem('v40-recover-1214-' + LIST, '1');
      // o que você me passou em 14/12/2026: eps 1–7 vistos (notas 7,7,7,7,6,6,7), ep 8 ainda não
      const vq = items.find(i => i.key === 'k162');
      if (vq) {
        const R = [7, 7, 7, 7, 6, 6, 7];
        vq.epDone = [true, true, true, true, true, true, true, false];
        vq.epRatings = R.concat([null]);
        delete vq.rating; delete vq.ratingAuto;
        V40.saveSrc = 'notas do VisionQuest (14/12)'; try { save(); } finally { V40.saveSrc = null; }
      }
      await V40.guardRecover({ since: '2026-12-10' });
      const fp = sortItems(items.filter(i => !i.done && !(typeof FIXED_DATES !== 'undefined' && FIXED_DATES[i.key])))[0];
      if (vq && !vq.done && fp && fp.id === vq.id) { recomputeSchedule(vq.id, '2026-12-11'); save(); render(); }
    } catch (e) {}
  }, 4500);
  // só na Guerras Secretas (na Doomsday, coisas que estavam vistas viraram "pra rever" de propósito)
  if (LIST === 'oficial' && window.V40_MODE !== 'beta') setTimeout(() => { try { if (localStorage.getItem('v40-recover-1211-' + LIST)) return; localStorage.setItem('v40-recover-1211-' + LIST, '1'); V40.guardRecover(); } catch (e) {} }, 4500);
})();
