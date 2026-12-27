/* =====================================================================
 * UCM Watchlist — v40 BETA — ☁️ sincronização segura, backup na nuvem,
 * 👥 perfil pra amigo, 🔒 senha/biometria, ⏰ lembretes (calendário),
 * ⚡ atalhos do ícone.
 *
 * A nuvem da beta usa documentos com nome próprio ("v40b-…") — nunca o
 * documento do app de sempre. Nada da nuvem é aplicado sem você escolher.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const FB_VER = '10.13.0';
  const COL = 'syncs';
  const MODE = window.V40_MODE || 'beta';
  const BETA = MODE === 'beta';
  // beta: documentos próprios ("v40b-…"). Oficial/amigo: o MESMO documento da sincronização de
  // sempre (o código), e os extras (backups, perfil) com prefixo "v40-".
  // cada lista do Doomsday tem os extras dela na nuvem (backups, perfil)
  const PREFIX = BETA ? 'v40b-' : (window.V40_LIST ? 'v40' + (window.V40_LIST === 'doomsday' ? 'dd' : 'es') + '-' : 'v40-');
  const docMain = () => BETA ? PREFIX + V40.syncCode() : (typeof syncDocId === 'function' ? syncDocId(V40.syncCode()) : V40.syncCode());

  // =================== FIREBASE (carrega só quando precisa) ===================
  let fbp = null;
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('não carregou ' + src));
      document.head.appendChild(s);
    });
  }
  V40.firestore = function () {
    if (fbp) return fbp;
    fbp = (async () => {
      if (!window.firebase) {
        await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-compat.js`);
        await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore-compat.js`);
      }
      const app = firebase.apps.find(a => a.name === 'v40b') || firebase.initializeApp(FIREBASE_CONFIG, 'v40b');
      return app.firestore();
    })();
    fbp.catch(() => { fbp = null; });
    return fbp;
  };

  // =================== IDENTIDADE ===================
  function genCode(n) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < (n || 6); i++) c += chars[Math.floor(Math.random() * chars.length)];
    return c;
  }
  V40.syncCode = function () {
    if (!BETA && typeof getSyncCode === 'function') return getSyncCode();
    let c = V40.get('sync-code', null);
    if (!c) {
      // usa o MESMO código do app de sempre (só lê), pra o celular e o iPad já se acharem
      const main = window.__v40real && window.__v40real.get('ucm-sync-code');
      c = main || genCode(6);
      V40.set('sync-code', c);
    }
    return c;
  };
  V40.deviceId = function () {
    let d = V40.get('device-id', null);
    if (!d) { d = genCode(8); V40.set('device-id', d); }
    return d;
  };
  V40.deviceName = function () {
    let n = V40.get('device-name', null);
    if (!n) {
      const ua = navigator.userAgent;
      n = /iPad|Macintosh.*Mobile|Macintosh(?=.*Safari)(?!.*Chrome)/.test(ua) && navigator.maxTouchPoints > 1 ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Celular Android' : 'Tablet Android') : 'Computador';
      V40.set('device-name', n);
    }
    return n;
  };

  // =================== ESTADO PRA NUVEM ===================
  const V40_KEYS = ['comemo', 'collections', 'activity', 'knockout', 'liga-edicao', 'liga-campeoes', 'liga-tb', 'liga4', 'liga4-liberta', 'liga4-campeoes', 'liga4-history', 'eps-log', 'eps-res', 'eps-copa', 'mundial', 'mundial-campeoes', 'liga-history', 'rate-history', 'extra-pauses', 'month-goals', 'challenges-done', 'watch-time', 'day-status', 'best-streak', 'quiz-best'];
  function summary(list) {
    const L = list || items;
    return {
      done: L.filter(i => i.done).length,
      rated: L.filter(i => i.rating > 0).length,
      eps: L.reduce((s, i) => s + (Array.isArray(i.epDone) ? i.epDone.filter(Boolean).length : 0), 0),
      total: L.length
    };
  }
  function payload() {
    const v40 = {};
    V40_KEYS.forEach(k => { v40[k] = V40.get(k, null); });
    let streak = null;
    try { streak = localStorage.getItem('ucm-streak-days'); } catch (e) {}
    return {
      items: JSON.parse(JSON.stringify(items)), trash: JSON.parse(JSON.stringify(trash)), listVersion: LIST_VERSION,
      v40: JSON.stringify(v40), streak,
      device: V40.deviceId(), deviceName: V40.deviceName(),
      clientAt: new Date().toISOString(),
      summary: summary()
    };
  }

  // lista "de verdade": a principal tem 100+ itens; as do Doomsday são menores (Essenciais ~16)
  V40.minListSize = function () {
    const n = typeof DEFAULT_ITEMS !== 'undefined' && Array.isArray(DEFAULT_ITEMS) ? DEFAULT_ITEMS.length : 120;
    return Math.max(5, Math.min(100, Math.floor(n * 0.6)));
  };

  // =================== 🤝 JUNTAR SOZINHO (3 vias) ===================
  // guarda como a lista estava na última vez que os dois lados ficaram iguais (base). Na hora de
  // juntar: o que só mudou na nuvem vem pra cá; o que você mudou aqui fica; desmarcar também vale.
  function baseOf(list) {
    const m = {};
    list.forEach(i => {
      m[i.key || ('id' + i.id)] = {
        d: !!i.done, ep: (i.epDone || []).map(Boolean), r: i.rating || 0,
        er: (i.epRatings || []).map(v => typeof v === 'number' ? v : null), f: !!i.favorite, ws: i.watchStart || null, we: i.watchEnd || null
      };
    });
    return m;
  }
  V40.saveSyncBase = function (list) { try { localStorage.setItem('v40-sync-base', JSON.stringify(baseOf(list || items))); } catch (e) {} };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function threeWay(local, remote, base) {
    const byKey = {};
    remote.forEach(r => { byKey[r.key || ('id' + r.id)] = r; });
    let changes = 0;
    const out = local.map(l => {
      const k = l.key || ('id' + l.id);
      const r = byKey[k], b = base[k];
      if (!r) return l;
      const L = baseOf([l])[k], R = baseOf([r])[k];
      if (same(L, R)) return l;
      if (!b) return l;                                   // sem base pra esse item: não mexe
      if (same(L, b)) {   // só a nuvem mudou: vem inteiro…
        changes++;
        const m0 = JSON.parse(JSON.stringify(r));
        // …mas (14/12/2026) juntar sozinho NUNCA tira marcação nem nota daqui: o que está visto/avaliado
        // neste aparelho continua (aparelho desatualizado não apaga mais progresso)
        if (l.done && !m0.done) { m0.done = true; m0.completedAt = l.completedAt; delete m0.watchStart; delete m0.watchEnd; delete m0.watchKind; delete m0.epDates; }
        if (Array.isArray(l.epDone)) { if (!Array.isArray(m0.epDone)) m0.epDone = []; l.epDone.forEach((v, i) => { if (v) m0.epDone[i] = true; }); }
        if ((l.rating || 0) > 0 && !((m0.rating || 0) > 0)) { m0.rating = l.rating; m0.ratingAuto = l.ratingAuto; if (l.plus) m0.plus = l.plus; }
        if (Array.isArray(l.epRatings)) { if (!Array.isArray(m0.epRatings)) m0.epRatings = []; l.epRatings.forEach((v, i) => { if (typeof v === 'number' && typeof m0.epRatings[i] !== 'number') m0.epRatings[i] = v; }); }
        return m0;
      }
      if (same(R, b)) return l;                           // só aqui mudou: fica
      // os dois mudaram: junta campo a campo (o deste aparelho ganha quando os dois mexeram no mesmo)
      const m = JSON.parse(JSON.stringify(l));
      let ch = false;
      if (L.d === b.d && R.d !== b.d && r.done) { m.done = r.done; if (r.done) { m.completedAt = r.completedAt; delete m.watchStart; delete m.watchEnd; delete m.watchKind; delete m.epDates; } ch = true; }
      const n = Math.max(L.ep.length, R.ep.length);
      if (n) {
        const ep = Array.from({ length: n }, (_, i) => {
          const lv = !!L.ep[i], rv = !!R.ep[i], bv = !!b.ep[i];
          if (lv === bv && rv !== bv && rv) { ch = true; return rv; }   // só acrescenta (nunca desmarca sozinho)
          return lv;
        });
        m.epDone = ep;
      }
      if (L.r === b.r && R.r !== b.r && (r.rating || 0) > 0) { m.rating = r.rating; m.ratingAuto = r.ratingAuto; ch = true; }
      const ne = Math.max(L.er.length, R.er.length);
      if (ne) {
        m.epRatings = Array.from({ length: ne }, (_, i) => {
          const lv = L.er[i] ?? null, rv = R.er[i] ?? null, bv = b.er[i] ?? null;
          if (lv === bv && rv !== bv && rv !== null) { ch = true; return rv; }   // nota apagada lá não apaga aqui
          return lv;
        });
      }
      if (L.f === b.f && R.f !== b.f) { m.favorite = r.favorite; ch = true; }
      if (ch) changes++;
      return m;
    });
    return { list: out, changes };
  }
  V40.autoMergeFromCloud = async function (remote) {
    let base = null;
    try { base = JSON.parse(localStorage.getItem('v40-sync-base') || 'null'); } catch (e) {}
    if (!base || !remote || !Array.isArray(remote.items) || remote.items.length < V40.minListSize()) return false;
    const { list, changes } = threeWay(items, remote.items, base);
    V40.syncState.lastSeenCloudAt = remote.clientAt; saveState();
    // jogos da Liga: junta os resultados dos dois aparelhos (o daqui vale se os dois jogaram o mesmo)
    try {
      const rv = remote.v40 ? JSON.parse(remote.v40) : null;
      const rl = rv && rv.liga4;
      const myEp = (V40.get('liga4', null) || {}).ep || V40.L4_EP;
      if (rl && rl.res && (rl.ep || undefined) === (myEp || undefined)) {
        const ll = V40.get('liga4', null) || { res: {}, log: [], ep: myEp };
        let added = 0;
        (rl.log || Object.keys(rl.res)).forEach(k => { if (rl.res[k] && !ll.res[k]) { ll.res[k] = rl.res[k]; ll.log.push(k); added++; } });
        if (added) { V40.set('liga4', ll); V40.toast(`⚽ ${added} jogo(s) da Liga vieram do ${remote.deviceName || 'outro aparelho'}`); }
      }
    } catch (e) {}
    if (!changes) { V40.saveSyncBase(remote.items); return true; }
    // proteção: se juntar sozinho fosse TIRAR episódios ou notas daqui, não junta — pede pra você decidir
    if (V40.guardCounts) {
      const a0 = V40.guardCounts(items), b0 = V40.guardCounts(list);
      if (a0.eps - b0.eps >= 2 || a0.rates - b0.rates >= 1 || a0.done - b0.done >= 1) {
        V40.toast(`⚠️ A nuvem tiraria ${Math.max(0, a0.eps - b0.eps)} episódio(s) e ${Math.max(0, a0.rates - b0.rates)} nota(s) daqui — não juntei sozinho. Abra Config ▸ Nuvem ▸ Comparar.`);
        return false;
      }
    }
    try { localStorage.setItem('v40-snap-before-sync', JSON.stringify({ at: new Date().toISOString(), items, trash })); } catch (e) {}
    V40.noRateRedo = true; items = withOrder(list);
    nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    try { enforceTrioAnchor(); } catch (e) {}
    V40._state = null;
    V40.saveSrc = 'juntou sozinho (nuvem)'; save(); V40.saveSrc = null; render();
    V40.saveSyncBase(items);
    V40.logEvent('plan', { name: '🤝 Juntou sozinho com ' + (remote.deviceName || 'outro aparelho') });
    V40.toast(`🔄 Juntei ${changes} mudança(s) do ${remote.deviceName || 'outro aparelho'}`, () => {
      let prev = null;
      try { prev = JSON.parse(localStorage.getItem('v40-snap-before-sync') || 'null'); } catch (e) {}
      if (!prev) return;
      V40.noRateRedo = true; items = withOrder(prev.items); trash = prev.trash || []; V40._state = null; save(); render();
      V40.toast('↺ Desfeito');
    });
    await V40.syncPush(true);
    return true;
  };

  // =================== ENVIAR / VERIFICAR ===================
  V40.syncState = V40.get('sync-state', { lastPushAt: null, lastPullAt: null, lastSeenCloudAt: null, auto: false });
  function saveState() { V40.set('sync-state', V40.syncState); }
  function setStatus(msg) { V40.syncMsg = msg; const el = document.getElementById('v40SyncStatus'); if (el) el.textContent = msg; }

  // 📅 temporadas (T1…T25, copas, Balsa, Recopa, punições) vão pra nuvem em documentos à parte (19/12/2026)
  const TEMP_RE = /^v40-(temp\d|temp-|fim-|pen-pend|elektra-|demolidor-|nex-resync|liga-excess|eps-move)/;
  const TEMP_SH = 4;
  const tShard = k => { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h % TEMP_SH; };
  const doneCount = obj => Object.keys(obj).filter(k => /^v40-temp\d+$/.test(k)).reduce((n, k) => { try { const v = JSON.parse(obj[k]); return n + (v && v.champAt ? 1 : 0) + Object.keys((v && v.res) || {}).length / 1e6; } catch (e) { return n; } }, 0);
  V40.tempSyncPush = async function (db, safe) {
    if (window.V40_LIST) return;
    if (safe) {
      // envio automático: não cobre a nuvem com temporadas "menos avançadas" (ex.: celular que ainda não trouxe)
      const loc = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && TEMP_RE.test(k)) loc[k] = localStorage.getItem(k); }
      const snaps = await Promise.all(Array.from({ length: TEMP_SH }, (_, i) => db.collection(COL).doc(docMain() + '-temp' + i).get().catch(() => null)));
      const cloud = {}; snaps.forEach(sn => { try { if (sn && sn.exists) Object.assign(cloud, JSON.parse(sn.data().data || '{}')); } catch (e) {} });
      if (doneCount(cloud) > doneCount(loc)) return { skipped: true };
    }
    const parts = Array.from({ length: TEMP_SH }, () => ({}));
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && TEMP_RE.test(k)) parts[tShard(k)][k] = localStorage.getItem(k); }
    const at = new Date().toISOString();
    let nk = 0, bytes = 0;
    for (let i = 0; i < TEMP_SH; i++) { const d = JSON.stringify(parts[i]); nk += Object.keys(parts[i]).length; bytes += d.length; await db.collection(COL).doc(docMain() + '-temp' + i).set({ data: d, at, device: V40.deviceName() }); }
    return { nk, kb: Math.round(bytes / 1024) };
  };
  V40.tempSyncPull = async function (db) {
    if (window.V40_LIST) return 0;
    db = db || await V40.firestore();
    const snaps = await Promise.all(Array.from({ length: TEMP_SH }, (_, i) => db.collection(COL).doc(docMain() + '-temp' + i).get().catch(() => null)));
    const all = {}; snaps.forEach(sn => { try { if (sn && sn.exists) Object.assign(all, JSON.parse(sn.data().data || '{}')); } catch (e) {} });
    const ks = Object.keys(all);
    if (!ks.length) return 0;
    for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && TEMP_RE.test(k) && !(k in all)) localStorage.removeItem(k); }
    ks.forEach(k => { try { localStorage.setItem(k, all[k]); } catch (e) {} });
    try { V40.renderLiga && V40.renderLiga(); } catch (e) {}
    return ks.length;
  };
  V40.syncPush = async function (silent) {
    if (window.__v40BlockPush) { setStatus('⚠️ Aparelho novo: primeiro traga seu progresso (ou escolha começar do zero)'); if (!silent) V40.openFreshDevice(); return false; }
    if (!items || items.length < V40.minListSize()) { setStatus('⚠️ Lista local parece incompleta — não enviei'); return false; }
    try {
      setStatus('⬆️ Enviando…');
      const db = await V40.firestore();
      const p = payload();
      p.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
      await db.collection(COL).doc(docMain()).set(p);
      V40.syncState.lastPushAt = p.clientAt;
      V40.syncState.lastSeenCloudAt = p.clientAt;
      V40.syncState.dirty = false;
      saveState();
      V40.saveSyncBase(p.items);
      try { V40.shareCovers && V40.shareCovers(db); } catch (e) {}
      try { V40.futSyncCloud && V40.futSyncCloud(db, docMain()); } catch (e) {}
      try { await V40.tempSyncPush(db, true); } catch (e) { console.error(e); }
      setStatus('✅ Enviado ' + V40.nowHM());
      if (!silent) V40.toast('☁️ Enviado pra nuvem');
      await maybeCloudBackup(db);
      return true;
    } catch (e) {
      setStatus('⚠️ Não deu pra enviar: ' + (e.message || e));
      if (!silent) V40.toast('⚠️ Não deu pra enviar pra nuvem');
      return false;
    }
  };
  V40.syncFetch = async function () {
    const db = await V40.firestore();
    const snap = await db.collection(COL).doc(docMain()).get();
    try { V40.futSyncCloud && V40.futSyncCloud(db, docMain()); } catch (e) {}
    return snap.exists ? snap.data() : null;
  };

  // diferenças título a título
  function diffLists(local, remote) {
    const byKey = {};
    remote.forEach(r => { byKey[r.key || ('id' + r.id)] = r; });
    const out = [];
    local.forEach(l => {
      const r = byKey[l.key || ('id' + l.id)];
      if (!r) { out.push({ name: V40.cleanName(l), local: 'existe', remote: 'não existe' }); return; }
      const le = Array.isArray(l.epDone) ? l.epDone.filter(Boolean).length : 0;
      const re = Array.isArray(r.epDone) ? r.epDone.filter(Boolean).length : 0;
      const parts = [];
      if (!!l.done !== !!r.done) parts.push(['visto', l.done ? 'sim' : 'não', r.done ? 'sim' : 'não']);
      if ((l.rating || 0) !== (r.rating || 0)) parts.push(['nota', l.rating || '—', r.rating || '—']);
      if (le !== re) parts.push(['episódios', le, re]);
      if (parts.length) out.push({ name: V40.cleanName(l), parts });
      delete byKey[l.key || ('id' + l.id)];
    });
    Object.values(byKey).forEach(r => out.push({ name: V40.cleanName(r), local: 'não existe', remote: 'existe' }));
    return out;
  }
  // juntar: o mais avançado de cada título (visto/episódios somam; nota: a do lado mais novo)
  function mergeLists(local, remote, remoteIsNewer) {
    const byKey = {};
    remote.forEach(r => { byKey[r.key || ('id' + r.id)] = r; });
    const out = local.map(l => {
      const r = byKey[l.key || ('id' + l.id)];
      if (!r) return l;
      const m = JSON.parse(JSON.stringify(l));
      if (r.done && !l.done) { m.done = true; m.completedAt = r.completedAt || l.completedAt; delete m.watchStart; delete m.watchEnd; delete m.watchKind; delete m.epDates; }
      if (Array.isArray(r.epDone)) {
        const n = Math.max((l.epDone || []).length, r.epDone.length);
        m.epDone = Array.from({ length: n }, (_, i) => !!((l.epDone || [])[i] || r.epDone[i]));
      }
      const lr = l.rating || 0, rr = r.rating || 0;
      if (lr !== rr) m.rating = (remoteIsNewer ? (rr || lr) : (lr || rr)) || undefined;
      if (Array.isArray(r.epRatings) || Array.isArray(l.epRatings)) {
        const a = l.epRatings || [], b = r.epRatings || [];
        const n = Math.max(a.length, b.length);
        m.epRatings = Array.from({ length: n }, (_, i) => {
          const x = typeof a[i] === 'number' ? a[i] : null, y = typeof b[i] === 'number' ? b[i] : null;
          if (x === null) return y; if (y === null) return x;
          return remoteIsNewer ? y : x;
        });
      }
      ['favorite', 'rewatch'].forEach(f => { if (r[f] && !l[f]) m[f] = r[f]; });
      if (r.subRatings && !l.subRatings) m.subRatings = r.subRatings;
      return m;
    });
    return out;
  }

  // =================== TELA DE CONFLITO ===================
  V40.openSyncCompare = async function () {
    V40.modal('<h3>☁️ Comparando com a nuvem…</h3><p class="v40-muted">Um instante.</p>');
    let remote;
    try { remote = await V40.syncFetch(); } catch (e) { V40.modal(`<h3>☁️ Nuvem</h3><p>⚠️ Não consegui falar com a nuvem: ${V40.esc(e.message || e)}</p>`); return; }
    if (!remote) {
      V40.modal(`<h3>☁️ Nuvem</h3><p>Ainda não tem nada na nuvem com o código <b>${V40.syncCode()}</b>.</p><button class="v40-primary" id="v40SyncFirst">⬆️ Enviar deste aparelho</button>`);
      document.getElementById('v40SyncFirst').addEventListener('click', async () => { await V40.syncPush(); closeModal(); });
      return;
    }
    const L = summary(), R = remote.summary || summary(remote.items || []);
    const diffs = diffLists(items, remote.items || []);
    const remoteNewer = (remote.clientAt || '') > (V40.syncState.lastPushAt || '');
    const when = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
    V40.modal(`<h3>☁️ Este aparelho × nuvem</h3>
      <div class="v40-sync-cmp">
        <div><b>📱 Este aparelho</b><small>${V40.esc(V40.deviceName())}</small><span>${L.done} vistos · ${L.rated} notas · ${L.eps} eps</span><small>enviado ${when(V40.syncState.lastPushAt)}</small></div>
        <div class="${remoteNewer ? 'newer' : ''}"><b>☁️ Nuvem</b><small>de: ${V40.esc(remote.deviceName || '?')}${remote.device === V40.deviceId() ? ' (este)' : ''}</small><span>${R.done} vistos · ${R.rated} notas · ${R.eps} eps</span><small>${when(remote.clientAt)}${remoteNewer ? ' · MAIS NOVA' : ''}</small></div>
      </div>
      ${diffs.length ? `<h4>${diffs.length} título(s) diferente(s)</h4><div class="v40-sync-diffs">${diffs.slice(0, 40).map(d => `<div class="v40-row"><span style="flex:1">${V40.esc(d.name)}<br><small class="v40-muted">${d.parts ? d.parts.map(p => `${p[0]}: aqui ${p[1]} · nuvem ${p[2]}`).join(' — ') : `aqui ${d.local} · nuvem ${d.remote}`}</small></span></div>`).join('')}${diffs.length > 40 ? `<p class="v40-muted">…e mais ${diffs.length - 40}</p>` : ''}</div>` : '<p>✅ Tudo igual nos dois lados.</p>'}
      ${diffs.length ? `<button class="v40-pick" id="v40SyncMerge"><b>🤝 Juntar os dois</b><br><small>Fica o mais avançado de cada título (o que foi visto em qualquer lado conta). Nota diferente: vale a do lado mais novo.</small></button>
      <button class="v40-pick" id="v40SyncUseRemote"><b>⬇️ Usar o da nuvem</b><br><small>Este aparelho fica igual à nuvem (guardo uma cópia de antes pra desfazer).</small></button>
      <button class="v40-pick" id="v40SyncUseLocal"><b>⬆️ Usar o deste aparelho</b><br><small>A nuvem fica igual a este aparelho.</small></button>` : ''}`);
    const applyRemoteItems = (newItems, label) => {
      try { localStorage.setItem('v40-snap-before-sync', JSON.stringify({ at: new Date().toISOString(), items, trash })); } catch (e) {}
      V40.noRateRedo = true; items = withOrder(newItems);
      nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
      try { enforceTrioAnchor(); } catch (e) {}
      try { autoAdvanceEps(); } catch (e) {}   // 27/12: adiantou episódio no outro aparelho → recalcula aqui também
      V40._state = null;
      V40.saveSrc = V40.saveSrc || label; save(); V40.saveSrc = null; render();
      V40.syncState.lastPullAt = new Date().toISOString();
      V40.syncState.lastSeenCloudAt = remote.clientAt;
      saveState();
      V40.saveSyncBase(items);
      V40.logEvent('plan', { name: label });
      V40.toast(label, () => {
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem('v40-snap-before-sync') || 'null'); } catch (e) {}
        if (!prev) return;
        V40.noRateRedo = true; items = withOrder(prev.items); trash = prev.trash || []; V40._state = null; save(); render();
        V40.toast('↺ Desfeito');
      });
    };
    const m = document.getElementById('v40SyncMerge');
    if (m) m.addEventListener('click', async () => {
      applyRemoteItems(mergeLists(items, remote.items || [], remoteNewer), '🤝 Listas juntadas');
      closeModal();
      await V40.syncPush(true);
    });
    const r = document.getElementById('v40SyncUseRemote');
    if (r) r.addEventListener('click', () => {
      if (!(remote.items && remote.items.length >= V40.minListSize())) { alert('A lista da nuvem parece incompleta — não vou aplicar.'); return; }
      const g0 = V40.guardCounts ? V40.guardCounts(items) : null, g1 = V40.guardCounts ? V40.guardCounts(remote.items) : null;
      const lossTxt = g0 && g1 && (g0.eps > g1.eps || g0.rates > g1.rates) ? `\n\n⚠️ ATENÇÃO: este aparelho vai PERDER ${Math.max(0, g0.eps - g1.eps)} episódio(s) marcado(s) e ${Math.max(0, g0.rates - g1.rates)} nota(s). Se não tem certeza, use "Juntar os dois".` : '';
      if (!confirm('Trocar a lista DESTE aparelho pela da nuvem?' + lossTxt)) return;
      V40.saveSrc = 'usou o da nuvem';
      applyRemoteItems(remote.items, '⬇️ Lista da nuvem aplicada');
      if (remote.v40) {
        try { const v = JSON.parse(remote.v40); Object.keys(v).forEach(k => { if (v[k] !== null) V40.set(k, v[k]); }); V40.activity = V40.get('activity', []); V40.collections = V40.get('collections', V40.collections); } catch (e) {}
      }
      V40.tempSyncPull().then(n => { if (n) V40.toast('📅 Temporadas trazidas da nuvem'); }).catch(() => {});
      closeModal();
    });
    const l = document.getElementById('v40SyncUseLocal');
    if (l) l.addEventListener('click', async () => {
      if (!confirm('Trocar a lista da NUVEM pela deste aparelho?')) return;
      await V40.syncPush(); closeModal();
    });
  };

  // =================== 📲 APARELHO NOVO: TRAGA SEU PROGRESSO ===================
  V40.applyCloudData = function (remote, label) {
    try { localStorage.setItem('v40-snap-before-sync', JSON.stringify({ at: new Date().toISOString(), items, trash })); } catch (e) {}
    V40.noRateRedo = true; items = withOrder(remote.items);
    trash = Array.isArray(remote.trash) ? remote.trash : [];
    nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    if (remote.v40) {
      try { const v = JSON.parse(remote.v40); Object.keys(v).forEach(k => { if (v[k] !== null) V40.set(k, v[k]); }); V40.activity = V40.get('activity', []); V40.collections = V40.get('collections', V40.collections); } catch (e) {}
    }
    if (remote.streak) { try { localStorage.setItem('ucm-streak-days', remote.streak); } catch (e) {} }
    V40.tempSyncPull().then(n => { if (n) V40.toast('📅 Temporadas trazidas da nuvem'); }).catch(() => {});
    try { enforceTrioAnchor(); trimStaleEpisodes(); repairMissingDates(); } catch (e) {}
    V40._state = null;
    V40.saveSrc = label || 'trouxe da nuvem'; save(); V40.saveSrc = null; render();
    V40.syncState.lastPullAt = new Date().toISOString();
    V40.syncState.lastSeenCloudAt = remote.clientAt || null;
    saveState();
    V40.logEvent('plan', { name: label });
  };
  V40.openFreshDevice = function () {
    const isApk = /UCMWatchlistApp\//.test(navigator.userAgent);
    V40.modal(`<h3>📲 ${isApk ? 'Bem-vindo ao app Android' : 'Aparelho novo'}</h3>
      <p>Este ${isApk ? 'app' : 'aparelho/navegador'} ainda <b>não tem o seu progresso</b> — por isso a lista aparece com quase nada marcado. Seus dados estão no outro aparelho (ex.: no Chrome).</p>
      <h4 style="margin:10px 0 4px;">Trazer pela nuvem</h4>
      <ol class="v40-steps"><li>No aparelho onde está tudo certo: <b>Config ▸ ☁️ Sincronização ▸ ⬆️ Enviar agora</b> e veja o <b>Código</b>.</li><li>Digite o mesmo código aqui:</li></ol>
      <div class="v40-inline-form"><input id="v40FreshCode" type="text" maxlength="12" placeholder="CÓDIGO" style="text-transform:uppercase;font-family:'JetBrains Mono',monospace;"><button class="v40-primary" id="v40FreshPull">⬇️ Trazer</button></div>
      <p class="v40-muted" id="v40FreshMsg"></p>
      <h4 style="margin:12px 0 4px;">Ou</h4>
      <button class="v40-pick" id="v40FreshImport"><b>📂 Importar um arquivo de backup</b><br><small>O .json que o app baixa (pasta Downloads).</small></button>
      <button class="v40-pick" id="v40FreshNew"><b>🆕 Este é meu único aparelho / começar do zero</b><br><small>Usa a lista como está e libera a sincronização.</small></button>
      <p class="v40-muted">Enquanto você não escolher, este aparelho não envia nada pra nuvem — assim ele não cobre o seu progresso.</p>`);
    document.getElementById('v40FreshPull').addEventListener('click', async () => {
      const c = document.getElementById('v40FreshCode').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const msg = document.getElementById('v40FreshMsg');
      if (c.length < 4) { msg.textContent = 'Digite o código (6 letras/números).'; return; }
      if (typeof joinSyncCode === 'function') joinSyncCode(c); else V40.set('sync-code', c);
      msg.textContent = 'Buscando na nuvem…';
      try {
        const remote = await V40.syncFetch();
        if (!remote || !Array.isArray(remote.items) || remote.items.length < 100) { msg.textContent = '❌ Não achei uma lista com esse código. Confere o código e se você tocou em "Enviar agora" no outro aparelho.'; return; }
        const done = remote.items.filter(i => i.done).length;
        if (!confirm(`Achei sua lista: ${done}/${remote.items.length} vistos${remote.deviceName ? ', enviada do ' + remote.deviceName : ''}. Trazer pra cá?`)) { msg.textContent = ''; return; }
        window.__v40BlockPush = false;
        try { localStorage.setItem('v40-fresh-handled', '1'); localStorage.removeItem('v40-fresh-pending'); } catch (e) {}
        V40.applyCloudData(remote, '📲 Progresso trazido da nuvem');
        closeModal();
        V40.toast(`✅ Pronto! ${done} vistos trazidos`);
      } catch (e) { msg.textContent = '⚠️ Sem conexão com a nuvem agora: ' + (e.message || e); }
    });
    document.getElementById('v40FreshImport').addEventListener('click', () => {
      window.__v40BlockPush = false;
      try { localStorage.setItem('v40-fresh-handled', '1'); localStorage.removeItem('v40-fresh-pending'); } catch (e) {}
      closeModal();
      document.getElementById('importFile').click();
    });
    document.getElementById('v40FreshNew').addEventListener('click', () => {
      if (!confirm('Usar a lista como está neste aparelho?')) return;
      window.__v40BlockPush = false;
      try { localStorage.setItem('v40-fresh-handled', '1'); localStorage.removeItem('v40-fresh-pending'); } catch (e) {}
      closeModal();
    });
  };

  V40.diffLists = diffLists;
  V40.mergeLists = mergeLists;

  // =================== AUTOMÁTICO (seguro) ===================
  // Envia sozinho depois de mudar algo. Ao abrir, só AVISA se a nuvem tem coisa mais nova
  // de outro aparelho — nunca aplica sozinho.
  let pushTimer = null;
  V40.onChange(() => {
    V40.syncState.dirty = true; saveState();
    if (!V40.syncState.auto) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => V40.syncPush(true), 4000);
  });
  V40.checkCloudOnOpen = async function () {
    if (!V40.syncState.auto || !navigator.onLine) return;
    try {
      const remote = await V40.syncFetch();
      if (!remote || remote.device === V40.deviceId()) return;
      if ((remote.clientAt || '') <= (V40.syncState.lastSeenCloudAt || '')) return;
      const diffs = diffLists(items, remote.items || []);
      if (!diffs.length) { V40.syncState.lastSeenCloudAt = remote.clientAt; saveState(); V40.saveSyncBase(remote.items); return; }
      if (V40.syncState.autoMerge && await V40.autoMergeFromCloud(remote)) return;
      showBanner(`☁️ O ${remote.deviceName || 'outro aparelho'} tem ${diffs.length} mudança(s) mais nova(s)`, 'Ver', V40.openSyncCompare);
    } catch (e) { /* sem internet ou nuvem fora: tudo bem */ }
  };
  function showBanner(text, btn, fn) {
    let b = document.getElementById('v40Banner');
    if (b) b.remove();
    b = document.createElement('div');
    b.id = 'v40Banner';
    b.className = 'v40-banner';
    b.innerHTML = `<span>${V40.esc(text)}</span><button>${btn}</button><button class="x">✕</button>`;
    b.querySelector('button').addEventListener('click', () => { b.remove(); fn(); });
    b.querySelector('.x').addEventListener('click', () => b.remove());
    document.body.appendChild(b);
  }
  V40.showBanner = showBanner;

  // =================== BACKUP NA NUVEM (1 por dia, guarda 7) ===================
  function dayNo(d) { const t = new Date(d); t.setHours(12, 0, 0, 0); return Math.floor(t.getTime() / 86400000); }
  async function maybeCloudBackup(db) {
    const n = dayNo(new Date());
    if (V40.get('cloud-backup-day', null) === n) return;
    const slot = n % 7;
    const p = payload();
    p.backupAt = new Date().toISOString();
    await db.collection(COL).doc(`${PREFIX}bkp-${V40.syncCode()}-${slot}`).set(p);
    V40.set('cloud-backup-day', n);
  }
  V40.openCloudBackups = async function () {
    V40.modal('<h3>🗄 Backups na nuvem</h3><p class="v40-muted">Carregando…</p>');
    try {
      const db = await V40.firestore();
      const docs = await Promise.all([0, 1, 2, 3, 4, 5, 6].map(s => db.collection(COL).doc(`${PREFIX}bkp-${V40.syncCode()}-${s}`).get()));
      const list = docs.filter(d => d.exists).map(d => ({ id: d.id, data: d.data() })).sort((a, b) => (b.data.backupAt || '') < (a.data.backupAt || '') ? -1 : 1);
      V40.modal(`<h3>🗄 Backups na nuvem</h3>
        <p class="v40-muted">Um por dia (quando a sincronização envia algo), guardando os 7 últimos. Código: <b>${V40.syncCode()}</b></p>
        ${list.length ? list.map(x => `<div class="v40-row"><span style="flex:1">${new Date(x.data.backupAt).toLocaleString('pt-BR')}<br><small class="v40-muted">${x.data.deviceName || ''} · ${(x.data.summary || {}).done || 0} vistos · ${(x.data.summary || {}).rated || 0} notas</small></span><button data-bk="${x.id}">Restaurar</button></div>`).join('') : '<p>Nenhum backup ainda. Ele é feito na primeira vez que você enviar pra nuvem em cada dia.</p>'}`);
      document.querySelectorAll('[data-bk]').forEach(b => b.addEventListener('click', () => {
        const x = list.find(y => y.id === b.dataset.bk);
        if (!x || !Array.isArray(x.data.items) || x.data.items.length < 100) { alert('Backup incompleto.'); return; }
        if (!confirm('Voltar a lista pra esse backup? (a de agora fica guardada pra desfazer)')) return;
        try { localStorage.setItem('v40-snap-before-sync', JSON.stringify({ at: new Date().toISOString(), items, trash })); } catch (e) {}
        V40.noRateRedo = true; items = withOrder(x.data.items); trash = x.data.trash || []; V40._state = null; save(); render(); closeModal();
        V40.toast('🗄 Backup restaurado');
      }));
    } catch (e) { V40.modal(`<h3>🗄 Backups</h3><p>⚠️ ${V40.esc(e.message || e)}</p>`); }
  };

  // =================== TELA DE SINCRONIZAÇÃO ===================
  V40.openSync = function () {
    const st = V40.syncState;
    V40.modal(`<h3>☁️ Sincronização${BETA ? ' da beta' : ''}</h3>
      <p class="v40-muted">${BETA ? 'Separada da do app de sempre (documentos próprios na nuvem).' : 'Usa o mesmo código da sincronização de sempre.'} Nada da nuvem entra sem você escolher.</p>
      <div class="v40-form">
        <label>Código <input type="text" id="v40SyncCodeIn" value="${V40.esc(V40.syncCode())}" maxlength="12" style="max-width:9em;font-family:'JetBrains Mono',monospace;text-transform:uppercase;"></label>
        <label>Nome deste aparelho <input type="text" id="v40DevName" value="${V40.esc(V40.deviceName())}" maxlength="24"></label>
      </div>
      <p class="v40-muted">Use o MESMO código no celular e no iPad.</p>
      <label class="v40-check-row"><input type="checkbox" id="v40SyncAuto" ${st.auto ? 'checked' : ''}><span>🔄 Automática: envia sozinha depois de mudar, e AVISA quando o outro aparelho tem algo mais novo</span></label>
      <label class="v40-check-row"><input type="checkbox" id="v40SyncMergeAuto" ${st.autoMerge ? 'checked' : ''}><span>🤝 Juntar sozinho: em vez de só avisar, já traz o que mudou no outro aparelho (marcar, desmarcar, notas). O que você mudou aqui nunca é apagado, e dá pra desfazer. Precisa da automática ligada nos dois.</span></label>
      <div class="v40-sim" id="v40SyncStatus">${V40.syncMsg || (st.lastPushAt ? 'Último envio: ' + new Date(st.lastPushAt).toLocaleString('pt-BR') : 'Ainda não enviou nada')}</div>
      ${window.V40_LIST ? '' : `<div class="v40-sim" style="margin-top:8px;"><b>📅 Temporadas</b> (T1…T25, copas, Balsa, Recopa)<br><small class="v40-muted">Vão junto no "Enviar agora". Se num aparelho elas não aparecerem, envie do aparelho certo e traga no outro:</small>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;"><button id="v40TempPushBtn">⬆️ Enviar temporadas deste aparelho</button><button id="v40TempPullBtn">⬇️ Trazer temporadas da nuvem</button></div><div id="v40TempMsg" class="v40-muted" style="margin-top:4px;"></div></div>`}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button id="v40SyncPushBtn">⬆️ Enviar agora</button>
        <button id="v40SyncCmpBtn" class="v40-primary">🔍 Comparar com a nuvem</button>
        <button id="v40SyncBkBtn">🗄 Backups na nuvem</button>
      </div>`);
    document.getElementById('v40SyncCodeIn').addEventListener('change', e => {
      const c = e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length < 4) { alert('Código muito curto'); e.target.value = V40.syncCode(); return; }
      if (!BETA && typeof joinSyncCode === 'function') joinSyncCode(c); else V40.set('sync-code', c);
      V40.syncState.lastSeenCloudAt = null; saveState(); V40.toast('🔗 Código trocado');
    });
    document.getElementById('v40DevName').addEventListener('change', e => { V40.set('device-name', e.target.value.trim() || V40.deviceName()); });
    document.getElementById('v40SyncAuto').addEventListener('change', e => { st.auto = e.target.checked; saveState(); if (st.auto) V40.syncPush(true); });
    document.getElementById('v40SyncMergeAuto').addEventListener('change', e => {
      st.autoMerge = e.target.checked;
      if (st.autoMerge && !st.auto) { st.auto = true; document.getElementById('v40SyncAuto').checked = true; }
      saveState();
      if (st.autoMerge) V40.openSyncCompare();   // primeira vez: deixa os dois lados iguais (vira a base)
    });
    document.getElementById('v40SyncPushBtn').addEventListener('click', () => V40.syncPush());
    const tm = document.getElementById('v40TempMsg');
    const tp = document.getElementById('v40TempPushBtn');
    if (tp) tp.addEventListener('click', async () => {
      const n = Object.keys(localStorage).filter(k => /^v40-temp\d+$/.test(k)).length;
      if (!confirm(`Enviar as temporadas DESTE aparelho (${n} temporada(s) com dados) pra nuvem? Elas substituem as que estão lá.`)) return;
      tm.textContent = '⬆️ Enviando…';
      try { const r = await V40.tempSyncPush(await V40.firestore()); tm.textContent = `✅ Enviado: ${r.nk} itens (${r.kb} KB).`; } catch (e) { tm.textContent = '⚠️ Não deu: ' + (e.message || e); }
    });
    const tl = document.getElementById('v40TempPullBtn');
    if (tl) tl.addEventListener('click', async () => {
      if (!confirm('Trocar as temporadas DESTE aparelho pelas da nuvem?')) return;
      tm.textContent = '⬇️ Buscando…';
      try {
        try { const bk = {}; Object.keys(localStorage).filter(k => TEMP_RE.test(k)).forEach(k => { bk[k] = localStorage.getItem(k); }); V40.archivePut && V40.archivePut('backup-temp-' + Date.now(), JSON.stringify(bk)); } catch (e) {}
        const n = await V40.tempSyncPull();
        tm.textContent = n ? `✅ Trouxe ${n} itens. As temporadas agora estão iguais às da nuvem.` : '⚠️ A nuvem ainda não tem temporadas — primeiro envie do aparelho certo (com a v40.10.3 ou mais nova).';
      } catch (e) { tm.textContent = '⚠️ Não deu: ' + (e.message || e); }
    });
    document.getElementById('v40SyncCmpBtn').addEventListener('click', V40.openSyncCompare);
    document.getElementById('v40SyncBkBtn').addEventListener('click', V40.openCloudBackups);
  };

  // =================== 👥 PERFIL PRA AMIGO (só leitura) ===================
  V40.profileCode = function () {
    let c = V40.get('profile-code', null);
    if (!c) { c = genCode(7); V40.set('profile-code', c); }
    return c;
  };
  function profileData() {
    const table = V40.ligaStandings().slice(0, 15).map(p => ({ n: p.name, i: p.icon, pts: p.P, r: p.J, pos: p.pos, k: p.items[0] && p.items[0].key }));
    const heroes = V40.heroTable(V40.heroLeague(), 'geral').slice(0, 10).map(x => ({ n: x.r.g.label, e: x.r.g.emoji, v: V40.round1(x.val), id: x.r.g.id }));
    const champ = V40.lastTrue10 ? V40.lastTrue10() : null;
    const lv = V40.levelOf(V40.xp().xp);
    const ratings = {};
    items.forEach(it => { if (it.key && V40.effRating(it) > 0) ratings[it.key] = V40.round1(V40.effRating(it)); });
    return {
      name: V40.get('profile-name', MODE === 'oficial' ? 'Breno' : 'Eu'), at: new Date().toISOString(),
      done: items.filter(i => i.done).length, total: items.length,
      level: lv.level, levelName: lv.cur.name, streak: V40.bestStreak(),
      table, heroes, champ, ratings
    };
  }
  V40.openProfileShare = function () {
    const code = V40.profileCode();
    const link = `${location.origin}${location.pathname}?perfil=${code}`;
    V40.modal(`<h3>👥 Seu perfil pra amigos</h3>
      <p class="v40-muted">Seus amigos veem (só ver, sem mexer) seu progresso, top 15 da Liga, top 10 heróis e o seu "verdadeiro 10". O código do perfil é diferente do código da sincronização — ninguém consegue mudar sua lista com ele.</p>
      <div class="v40-form"><label>Seu nome <input type="text" id="v40ProfName" value="${V40.esc(V40.get('profile-name', MODE === 'oficial' ? 'Breno' : ''))}" placeholder="Seu nome" maxlength="20"></label></div>
      <div class="v40-sim">Código do perfil: <b style="font-family:'JetBrains Mono',monospace;">${code}</b><br><small>${V40.esc(link)}</small></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button class="v40-primary" id="v40ProfPub">📤 Publicar/atualizar e compartilhar</button>
        <button id="v40ProfView">👀 Ver perfil de um amigo</button>
      </div>
      <p class="v40-muted" id="v40ProfMsg"></p>`);
    document.getElementById('v40ProfName').addEventListener('change', e => V40.set('profile-name', e.target.value.trim() || 'Eu'));
    document.getElementById('v40ProfPub').addEventListener('click', async () => {
      const msg = document.getElementById('v40ProfMsg');
      msg.textContent = 'Publicando…';
      try {
        const db = await V40.firestore();
        await db.collection(COL).doc(`${PREFIX}perfil-${code}`).set(profileData());
        msg.textContent = '✅ Publicado ' + V40.nowHM();
        const text = `Olha meu progresso na maratona Marvel: ${link}`;
        try { if (navigator.share) { await navigator.share({ title: 'Meu perfil UCM', text, url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(link); V40.toast('🔗 Link copiado'); } catch (e) {}
      } catch (e) { msg.textContent = '⚠️ ' + (e.message || e); }
    });
    document.getElementById('v40ProfView').addEventListener('click', () => {
      const c = prompt('Código do perfil do seu amigo:');
      if (c) V40.openProfile(c.trim().toUpperCase());
    });
  };
  V40.openProfile = async function (code) {
    V40.modal('<h3>👥 Perfil</h3><p class="v40-muted">Carregando…</p>');
    try {
      const db = await V40.firestore();
      const snap = await db.collection(COL).doc(`${PREFIX}perfil-${code}`).get();
      if (!snap.exists) { V40.modal(`<h3>👥 Perfil</h3><p>Não achei o perfil <b>${V40.esc(code)}</b>.</p>`); return; }
      const p = snap.data();
      // comparar notas com as suas (títulos que os dois avaliaram)
      const mine = {};
      items.forEach(it => { if (it.key && V40.effRating(it) > 0) mine[it.key] = V40.round1(V40.effRating(it)); });
      const both = Object.keys(p.ratings || {}).filter(k => mine[k] != null);
      const diffs = both.map(k => ({ k, a: mine[k], b: p.ratings[k] })).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b));
      const nameOf = k => { const it = items.find(i => i.key === k); return it ? V40.cleanName(it).split(' — ')[0] : k; };
      const isMe = code === V40.get('profile-code', null);
      V40.modal(`<div class="v40-profile">
        <h3>👤 ${V40.esc(p.name || 'Amigo')}</h3>
        <div class="v40-hero-stats">
          <div><b>${p.done}/${p.total}</b><small>VISTOS</small></div>
          <div><b>${p.level}</b><small>NÍVEL</small></div>
          <div><b>${p.streak || 0}</b><small>RECORDE DIAS</small></div>
        </div>
        ${p.champ ? `<p>👑 Verdadeiro 10: <b>${V40.esc(p.champ)}</b></p>` : ''}
        <h4>🥇 Top da Liga</h4>${(p.table || []).map(t => `<div class="v40-row"><span class="v40-pos">${t.pos}º</span><span style="flex:1">${t.i || ''} ${V40.esc(t.n)}</span><b>${t.r}</b></div>`).join('')}
        <h4>🦸 Top heróis</h4>${(p.heroes || []).map((h, i) => `<div class="v40-row"><span class="v40-pos">${i + 1}º</span><span style="flex:1">${h.e} ${V40.esc(h.n)}</span><b>${h.v}</b></div>`).join('')}
        ${!isMe && diffs.length ? `<h4>⚖️ Vocês dois avaliaram ${diffs.length} título(s)</h4><p class="v40-muted">Maiores discordâncias:</p>${diffs.slice(0, 8).map(d => `<div class="v40-row"><span style="flex:1">${V40.esc(nameOf(d.k))}</span><small>você <b>${d.a}</b> · ${V40.esc(p.name || 'amigo')} <b>${d.b}</b></small></div>`).join('')}` : ''}
        <p class="v40-muted">Atualizado em ${p.at ? new Date(p.at).toLocaleString('pt-BR') : '—'}</p>
      </div>`, true);
    } catch (e) { V40.modal(`<h3>👥 Perfil</h3><p>⚠️ ${V40.esc(e.message || e)}</p>`); }
  };

  // =================== 🔒 SENHA / BIOMETRIA ===================
  async function sha(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const b64 = buf => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  V40.lockCfg = function () { return V40.get('lock', null); };
  V40.bioAvailable = async function () {
    try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
  };
  async function bioRegister() {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'UCM Watchlist', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'ucm', displayName: 'UCM Watchlist' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000
    } });
    return b64(cred.rawId);
  }
  async function bioCheck(id) {
    const a = await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: unb64(id) }],
      userVerification: 'required', timeout: 60000, rpId: location.hostname
    } });
    return !!a;
  }
  V40.openLockSettings = async function () {
    const cfg = V40.lockCfg();
    const bio = await V40.bioAvailable();
    V40.modal(`<h3>🔒 Senha / biometria</h3>
      <p class="v40-muted">Pede um PIN (ou digital/rosto) ao abrir o app. É uma trava de privacidade neste aparelho — não criptografa os dados.</p>
      ${cfg ? `<p>✅ Trava ligada${cfg.bio ? ' · com biometria' : ''}.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">${bio && !cfg.bio ? '<button id="v40LockBio">👆 Ativar digital/rosto</button>' : ''}<button id="v40LockOff" class="v40-danger">Desligar trava</button></div>`
      : `<div class="v40-form"><label>Novo PIN (4 a 8 números) <input type="password" inputmode="numeric" id="v40Pin1" maxlength="8" style="max-width:8em;"></label>
        <label>Repita o PIN <input type="password" inputmode="numeric" id="v40Pin2" maxlength="8" style="max-width:8em;"></label></div>
        ${bio ? '<label class="v40-check-row"><input type="checkbox" id="v40PinBio" checked><span>👆 Também desbloquear com digital/rosto</span></label>' : '<p class="v40-muted">Biometria não disponível neste navegador — só PIN.</p>'}
        <button class="v40-primary" id="v40LockOn" style="margin-top:8px;">Ligar trava</button>`}`);
    const on = document.getElementById('v40LockOn');
    if (on) on.addEventListener('click', async () => {
      const a = document.getElementById('v40Pin1').value, b = document.getElementById('v40Pin2').value;
      if (!/^\d{4,8}$/.test(a)) { alert('O PIN precisa ter de 4 a 8 números.'); return; }
      if (a !== b) { alert('Os PINs não são iguais.'); return; }
      const salt = b64(crypto.getRandomValues(new Uint8Array(12)));
      const cfg2 = { salt, hash: await sha(salt + a), bio: null };
      const wantBio = document.getElementById('v40PinBio') && document.getElementById('v40PinBio').checked;
      if (wantBio) { try { cfg2.bio = await bioRegister(); } catch (e) { alert('Não deu pra ativar a biometria agora — fica só o PIN.'); } }
      V40.set('lock', cfg2); closeModal(); V40.toast('🔒 Trava ligada');
    });
    const off = document.getElementById('v40LockOff');
    if (off) off.addEventListener('click', async () => {
      const ok = await V40.unlockPrompt(true);
      if (ok) { V40.del('lock'); closeModal(); V40.toast('🔓 Trava desligada'); }
    });
    const lb = document.getElementById('v40LockBio');
    if (lb) lb.addEventListener('click', async () => {
      try { const id = await bioRegister(); const c = V40.lockCfg(); c.bio = id; V40.set('lock', c); V40.toast('👆 Biometria ativada'); V40.openLockSettings(); } catch (e) { alert('Não deu pra ativar.'); }
    });
  };
  // tela de bloqueio: devolve true quando desbloqueia
  V40.unlockPrompt = function (confirmOnly) {
    const cfg = V40.lockCfg();
    if (!cfg) return Promise.resolve(true);
    return new Promise(resolve => {
      const el = document.createElement('div');
      el.className = 'v40-lock';
      el.innerHTML = `<div class="box"><div class="big">🔒</div><div class="t">${confirmOnly ? 'Confirme com o PIN' : (BETA ? 'UCM beta' : 'UCM Watchlist')}</div>
        <input type="password" inputmode="numeric" maxlength="8" placeholder="PIN" id="v40LockPin">
        <button class="v40-primary" id="v40LockGo">Entrar</button>
        ${cfg.bio ? '<button id="v40LockBioGo">👆 Digital / rosto</button>' : ''}
        ${confirmOnly ? '<button id="v40LockCancel">Cancelar</button>' : '<button id="v40LockForgot" class="v40-link">Esqueci o PIN</button>'}
        <div class="err" id="v40LockErr"></div></div>`;
      document.body.appendChild(el);
      document.body.classList.add('v40-locked');
      const done = ok => { el.remove(); document.body.classList.remove('v40-locked'); resolve(ok); };
      const tryPin = async () => {
        const v = document.getElementById('v40LockPin').value;
        if (await sha(cfg.salt + v) === cfg.hash) done(true);
        else { document.getElementById('v40LockErr').textContent = 'PIN errado'; document.getElementById('v40LockPin').value = ''; }
      };
      document.getElementById('v40LockGo').addEventListener('click', tryPin);
      document.getElementById('v40LockPin').addEventListener('keydown', e => { if (e.key === 'Enter') tryPin(); });
      const bb = document.getElementById('v40LockBioGo');
      const doBio = async () => { try { if (await bioCheck(cfg.bio)) done(true); } catch (e) { document.getElementById('v40LockErr').textContent = 'Biometria cancelada — use o PIN'; } };
      if (bb) { bb.addEventListener('click', doBio); if (!confirmOnly) setTimeout(doBio, 300); }
      const c = document.getElementById('v40LockCancel'); if (c) c.addEventListener('click', () => done(false));
      const f = document.getElementById('v40LockForgot');
      if (f) f.addEventListener('click', () => {
        if (prompt('Pra tirar a trava sem o PIN, digite APAGAR (sua lista não é apagada, só a trava):') === 'APAGAR') { V40.del('lock'); done(true); }
      });
      setTimeout(() => { const i = document.getElementById('v40LockPin'); if (i && !cfg.bio) i.focus(); }, 100);
    });
  };

  // =================== ⏰ LEMBRETES (calendário .ics) ===================
  V40.openReminders = function () {
    const cfg = V40.get('reminder', { time: '20:00', days: 30 });
    V40.modal(`<h3>⏰ Lembretes no calendário</h3>
      <p class="v40-muted">Gera um arquivo de calendário com um evento por dia dizendo o que assistir (com alarme). Abra ele no celular e adicione ao Google Agenda / Calendário do iPhone — os lembretes passam a vir do próprio celular, mesmo com o app fechado.</p>
      <div class="v40-form">
        <label>Horário do lembrete <input type="time" id="v40RemTime" value="${cfg.time}"></label>
        <label>Quantos dias <select id="v40RemDays">${[7, 14, 30, 60, 90].map(n => `<option value="${n}" ${n === cfg.days ? 'selected' : ''}>${n} dias</option>`).join('')}</select></label>
      </div>
      <button class="v40-primary" id="v40RemGo" style="margin-top:10px;">📅 Baixar calendário</button>
      <p class="v40-muted">Se o cronograma mudar (atraso, folga, ritmo), baixe de novo — e apague os eventos antigos (todos começam com "🎬 UCM").</p>`);
    document.getElementById('v40RemGo').addEventListener('click', () => {
      const time = document.getElementById('v40RemTime').value || '20:00';
      const days = +document.getElementById('v40RemDays').value;
      V40.set('reminder', { time, days });
      exportIcs(time, days);
    });
  };
  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function exportIcs(time, days) {
    const map = V40.dayPlanMap();
    const t = V40.today();
    const [hh, mm] = time.split(':');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UCM Watchlist//v40//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:UCM Watchlist'];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    let n = 0;
    for (let i = 0; i < days; i++) {
      const d = V40.addDays(t, i);
      const list = (map[d] || []).filter(e => !e.completed && !e.done);
      if (!list.length) continue;
      const groups = {};
      list.forEach(e => {
        const k = e.it.id;
        groups[k] = groups[k] || { it: e.it, eps: [] };
        if (e.ep) groups[k].eps.push(e.ep);
      });
      const desc = Object.values(groups).map(g => {
        const info = V40.extInfo(g.it);
        let s = '• ' + V40.cleanName(g.it).split(' — ')[0];
        if (g.eps.length) {
          s += ` — ep. ${g.eps.length > 2 ? g.eps[0] + '–' + g.eps[g.eps.length - 1] : g.eps.join(', ')}`;
        }
        return s;
      }).join('\n');
      const count = list.filter(e => e.ep).length;
      const titles = Object.values(groups).filter(g => !g.eps.length).length;
      const summaryTxt = `🎬 UCM: ${count ? count + ' ep.' : ''}${count && titles ? ' + ' : ''}${titles ? titles + ' título(s)' : ''}`;
      const ds = d.replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:ucm-${ds}-${V40.deviceId()}@breno779.github.io`, `DTSTAMP:${stamp}`,
        `DTSTART:${ds}T${hh}${mm}00`, `DURATION:PT1H`, `SUMMARY:${icsEscape(summaryTxt)}`, `DESCRIPTION:${icsEscape(desc + '\n\n' + location.origin + location.pathname.replace(/index\.html$/, ''))}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(summaryTxt)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
      n++;
    }
    // v40.8.26: estreias e finais da Liga também entram (dia inteiro)
    const extra = [['2026-12-17', '🎬 Estreia: Vingadores: Doomsday'], ['2027-12-16', '⚔️ Estreia: Vingadores: Guerras Secretas']];
    try { const f = V40.finals && V40.finals(); if (f) extra.push([f.liga, '🏅 Último dia da Liga do Infinito'], [f.camp, '🏆 Copa dos Campeões'], [f.inf1, '♾️ Copa do Infinito (dia 1)'], [f.inf2, '♾️ Copa do Infinito (final)'], [f.mundial, '🌀 Super Mundial']); } catch (e) {}
    extra.forEach(([d, txt]) => {
      if (d < t || d > V40.addDays(t, Math.max(days, 400))) return;
      const ds = d.replace(/-/g, ''), nx = V40.addDays(d, 1).replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:ucm-x-${ds}-${txt.length}-${V40.deviceId()}@breno779.github.io`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ds}`, `DTEND;VALUE=DATE:${nx}`, `SUMMARY:${icsEscape(txt)}`, 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ucm-lembretes-${t}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    V40.toast(`📅 Calendário com ${n} dia(s) baixado — abra o arquivo pra adicionar`);
  }

  // =================== ⚡ ATALHOS DO ÍCONE / LINKS ===================
  V40.handleUrlActions = function () {
    let q;
    try { q = new URLSearchParams(location.search); } catch (e) { return; }
    const perfil = q.get('perfil');
    if (perfil) setTimeout(() => V40.openProfile(perfil.toUpperCase()), 400);
    const act = q.get('a');
    if (act === 'cinema') setTimeout(V40.openCinema, 300);
    if (act === 'liga') switchTab('tabLiga');
    if (act === 'hoje') { switchTab('tabLista'); V40.view.focus = true; V40.afterViewChange(); }
    if (act === 'sorteio') setTimeout(V40.openDraw, 300);
  };

  // =================== 📲 APP ANDROID ===================
  // o nome do arquivo leva a versão do app Android (preenchida pelo tools/build_v40.py)
  V40.APK_VERSION = window.V40_APK_VERSION || '40.6';
  V40.APK_URL = 'https://github.com/breno779/breno779.github.io/releases/download/apk-latest/ucm-watchlist-v' + V40.APK_VERSION + '.apk';
  V40.isApk = /UCMWatchlistApp\//.test(navigator.userAgent);
  V40.openApk = function () {
    V40.modal(`<h3>📲 App Android (APK)</h3>
      ${V40.isApk ? '<p>✅ Você já está usando o app Android.</p>' : ''}
      <p>Um app de verdade, com ícone próprio, que abre a lista sem passar pelo Chrome (usa o WebView do sistema). Isso deve evitar o problema do modo de suspensão que bloqueia o Chrome.</p>
      <h4 style="margin:10px 0 4px;">Como instalar</h4>
      <ol class="v40-steps">
        <li>No celular, toque em <b>Baixar APK</b> (abre o GitHub e baixa o arquivo <i>ucm-watchlist-v${V40.APK_VERSION}.apk</i>).</li>
        <li>Abra o arquivo baixado. O Android vai pedir pra <b>permitir instalar apps desta fonte</b> (do Chrome ou do app de Arquivos) — permita só pra isso.</li>
        <li>Toque em <b>Instalar</b>. Se o Play Protect avisar, toque em "Instalar mesmo assim" (é porque o app não é da Play Store).</li>
        <li>Abra o <b>UCM Watchlist</b>. Segure o ícone pra ver os atalhos: Hoje, Liga e beta.</li>
      </ol>
      <h4 style="margin:10px 0 4px;">Seus dados</h4>
      <p class="v40-muted">O app guarda os dados dele separados do Chrome. Pra levar seu progresso: no Chrome, <b>Config ▸ ⬆️ Enviar pra nuvem</b>; no app, use o MESMO código e <b>⬇️ Puxar da nuvem</b>. Ou exporte um backup e importe no app.</p>
      <p class="v40-muted">Atualizações: o site atualiza sozinho dentro do app. Só precisa baixar o APK de novo quando eu mudar o próprio app (aí instala por cima, sem perder nada).</p>
      <a class="v40-primary" style="display:block;text-align:center;text-decoration:none;margin-top:10px;" href="${V40.APK_URL}" target="_blank" rel="noopener">⬇️ Baixar APK v${V40.APK_VERSION}</a>`);
  };

  // =================== ⚽ JOGOS NOS 2 APARELHOS (22/12/2026) ===================
  // Simulou no iPad → em poucos segundos sobe pra nuvem; o celular, ao abrir/voltar pro app ou tocar em
  // 🔄 Recarregar, junta os jogos que faltam (Ranking Geral, Ligas das temporadas e copas).
  // Junta, nunca apaga: jogo que só um aparelho tem, entra no outro; se os dois têm, vale o daqui.
  const GAME_K = k => /^(liga4|temp\d+|temp\d+-.+|fim-.+)$/.test(k);
  function mergeGame(k, loc, rem) {
    if (!rem || typeof rem !== 'object' || !rem.res) return null;
    if (!loc || !loc.res) return rem;
    const lk = Object.keys(loc.res), rk = Object.keys(rem.res);
    const ldel = loc.del || {};
    if (rk.length > lk.length && lk.every(x => x in rem.res) && !rk.some(x => ldel[x] && ldel[x] >= ((rem.at || {})[x] || 0))) return rem;   // a nuvem tem tudo daqui e mais
    if (!/^(liga4|temp\d+)$/.test(k)) return null;   // copas: só pega se a da nuvem estiver "na frente"
    let add = 0;
    const ld = loc.del || {}, rd2 = rem.del || {};
    // apagado lá depois de ter sido jogado aqui → apaga aqui também
    Object.keys(rd2).forEach(x => {
      if (!(x in loc.res) || ((loc.at || {})[x] || 0) > rd2[x]) return;
      delete loc.res[x]; if (loc.score) delete loc.score[x]; if (loc.sc) delete loc.sc[x]; if (loc.at) delete loc.at[x];
      loc.log = (loc.log || []).filter(y => y !== x);
      try { if (k === 'liga4' && V40.futForget) V40.futForget('l4|' + x); } catch (e) {}
      add++;
    });
    Object.keys(rd2).forEach(x => { if (!ld[x] || ld[x] < rd2[x]) (loc.del = loc.del || {})[x] = rd2[x]; });
    const scOf = (o, x) => (o.score || {})[x] || (o.sc || {})[x] || null;
    const putSc = (x, sc) => { if (!sc) return; if (k === 'liga4') (loc.score = loc.score || {})[x] = sc; else (loc.sc = loc.sc || {})[x] = sc; };
    rk.forEach(x => {
      if (x in loc.res) {
        // 22/12/2026: o mesmo jogo simulado nos 2 aparelhos → vale o MAIS RECENTE (hora em que foi
        // simulado); jogo antigo sem hora: desempate fixo, igual nos 2 aparelhos. O replay daqui some.
        const a = scOf(loc, x), b = scOf(rem, x);
        if (loc.res[x] === rem.res[x] && JSON.stringify(a) === JSON.stringify(b)) return;
        const ta = (loc.at || {})[x] || 0, tb = (rem.at || {})[x] || 0;
        const remWins = tb > ta || (tb === ta && JSON.stringify([rem.res[x], b]) > JSON.stringify([loc.res[x], a]));
        if (!remWins) { gsAhead = true; return; }
        try { const c = V40.get('sync-conflicts', []) || []; c.unshift({ at: new Date().toISOString(), k: x, comp: k, mine: `${loc.res[x]} ${JSON.stringify(a || '')}`, cloud: `${rem.res[x]} ${JSON.stringify(b || '')}` }); V40.set('sync-conflicts', c.slice(0, 30)); } catch (e) {}
        loc.res[x] = rem.res[x]; putSc(x, b); if (tb) (loc.at = loc.at || {})[x] = tb;
        try { if (k === 'liga4' && V40.futForget) V40.futForget('l4|' + x); } catch (e) {}
        add++; return;
      }
      if (ld[x] && ld[x] >= ((rem.at || {})[x] || 0)) { gsAhead = true; return; }   // apagado aqui depois: não volta
      loc.res[x] = rem.res[x]; putSc(x, scOf(rem, x)); if ((rem.at || {})[x]) (loc.at = loc.at || {})[x] = rem.at[x];
      (loc.log = loc.log || []).push(x); add++;
    });
    if (!add) return null;
    delete loc.rr; delete loc.eq;   // rodada/plano são remontados com os jogos novos
    // limite do dia: os jogos de hoje do outro aparelho também contam
    const rd = rem.day, t0 = V40.today();
    if (rd && rd.d === t0) {
      if (!loc.day || loc.day.d !== t0) loc.day = JSON.parse(JSON.stringify(rd));
      else if (Array.isArray(loc.day.keys) && Array.isArray(rd.keys)) loc.day.keys = [...new Set(loc.day.keys.concat(rd.keys))];
      else if (rd.n != null) loc.day.n = Math.max(loc.day.n || 0, rd.n);
    }
    return loc;
  }
  V40._mergeGame = mergeGame;
  let gsBusy = false, gsApplying = false, gsAhead = false;
  V40.gamesSync = async function (quiet) {
    if (gsBusy || window.V40_LIST || !V40.syncState.auto || !navigator.onLine) return 0;
    gsBusy = true; let n = 0;
    try {
      const db = await V40.firestore();
      const [main, ...sh] = await Promise.all([db.collection(COL).doc(docMain()).get().catch(() => null)].concat(Array.from({ length: TEMP_SH }, (_, i) => db.collection(COL).doc(docMain() + '-temp' + i).get().catch(() => null))));
      const remote = {};
      try { const d = main && main.exists ? main.data() : null; if (d && d.device !== V40.deviceId()) { const rv = d.v40 ? JSON.parse(d.v40) : null; if (rv && rv.liga4) remote['liga4'] = rv.liga4; } } catch (e) {}
      sh.forEach(sn => { try { if (sn && sn.exists) { const o = JSON.parse(sn.data().data || '{}'); Object.keys(o).forEach(lk => { const k = lk.replace(/^v40-/, ''); if (GAME_K(k)) { try { remote[k] = JSON.parse(o[lk]); } catch (e) {} } }); } } catch (e) {} });
      gsApplying = true; gsAhead = false;
      Object.keys(remote).forEach(k => {
        { const l0 = V40.get(k, null); if (l0 && l0.res && Object.keys(l0.res).some(x => !(x in (remote[k].res || {})))) gsAhead = true; }
        const loc = V40.get(k, null), before = loc && loc.res ? Object.keys(loc.res).length : 0;
        if (k === 'liga4' && loc && remote[k].ep !== loc.ep) return;   // outra "época" da Liga: não mistura
        const m = mergeGame(k, loc ? JSON.parse(JSON.stringify(loc)) : null, remote[k]);
        if (!m) return;
        const after = Object.keys(m.res).length;
        if (loc && JSON.stringify(m.res) === JSON.stringify(loc.res) && JSON.stringify(m.score || m.sc || {}) === JSON.stringify(loc.score || loc.sc || {})) return;
        V40.set(k, m); n += Math.max(1, after - before);
      });
    } catch (e) { /* sem internet/nuvem: tudo bem */ }
    finally { gsApplying = false; gsBusy = false; }
    // este aparelho tem jogo que a nuvem não tem (ou ganhou o desempate): sobe pro outro pegar
    if (gsAhead && !quiet) { gsAhead = false; setTimeout(() => V40.syncPush(true), 500); }
    if (n) { try { V40.renderLiga && V40.renderLiga(); } catch (e) {} if (!quiet) V40.toast(`⚽ ${n} jogo(s) acertado(s) com o outro aparelho`); }
    return n;
  };
  // simulou aqui → manda pra nuvem uns segundos depois (junta antes, pra não cobrir o que o outro fez)
  let gsTimer = null;
  const set0 = V40.set;
  V40.set = function (k, v) {
    // hora em que cada jogo foi simulado/mudado aqui (pra saber qual vale se os 2 aparelhos jogaram)
    if (!gsApplying && v && v.res && /^(liga4|temp\d+)$/.test(k)) {
      try {
        const prev = V40.get(k, null) || {}, pr = prev.res || {}, ps = prev.score || prev.sc || {}, vs = v.score || v.sc || {}, now = Date.now();
        v.at = v.at || prev.at || {};
        Object.keys(v.res).forEach(x => { if (pr[x] !== v.res[x] || JSON.stringify(ps[x]) !== JSON.stringify(vs[x])) v.at[x] = now; });
        Object.keys(v.at).forEach(x => { if (!(x in v.res)) delete v.at[x]; });
        // jogo apagado aqui (nota mudou, desfazer, rollback): guarda a hora, pra nuvem não trazer ele de volta
        v.del = v.del || prev.del || {};
        Object.keys(pr).forEach(x => { if (!(x in v.res)) v.del[x] = now; });
        Object.keys(v.res).forEach(x => { if (v.del[x] && v.at[x] >= v.del[x]) delete v.del[x]; });
        const old = now - 30 * 864e5; Object.keys(v.del).forEach(x => { if (v.del[x] < old) delete v.del[x]; });
      } catch (e) {}
    }
    const r = set0.apply(this, arguments);
    if (!gsApplying && GAME_K(k) && V40.syncState && V40.syncState.auto && !window.V40_LIST) {
      clearTimeout(gsTimer);
      gsTimer = setTimeout(async () => { await V40.gamesSync(true); V40.syncPush(true); }, 5000);
    }
    return r;
  };

  V40.initSync = async function () {
    if (V40.lockCfg()) await V40.unlockPrompt(false);
    V40.handleUrlActions();
    setTimeout(V40.checkCloudOnOpen, 3000);
    setTimeout(() => V40.gamesSync(), 2000);
    // o iPad/celular costuma só "voltar" pro app, sem reabrir — confere a nuvem nessa hora também
    let lastCheck = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') V40.gamesSync();
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 30000) return;
      lastCheck = Date.now();
      V40.checkCloudOnOpen();
    });
  };
})();
