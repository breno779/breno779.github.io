/* =====================================================================
 * UCM Watchlist — v40.12.9 — ☁️ aviso de sincronização (25/12/2026, item 4 do "pra chegar no 10")
 *
 *  Um selinho no topo (ao lado do "salvo") diz como está a nuvem:
 *    ☁️ ✓ 14:32   tudo certo (última vez que este aparelho enviou ou conferiu a nuvem)
 *    ⬆️ enviando…  · 📴 sem internet · ⚠️ não sincronizou · 🔔 outro aparelho tem novidade
 *  Tocando nele abre o painel: este aparelho, o outro aparelho (quando enviou), e os botões
 *  "Sincronizar agora" e "Comparar os dois".
 *  Só no app oficial, lista principal, com a sincronização ligada.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40 || window.V40_MODE !== 'oficial' || window.V40_LIST) return;
  const S = { state: 'idle', at: null, err: null, remote: null, pending: 0 };
  const st = document.createElement('style');
  st.textContent = `.v40-sync-chip{display:inline-flex;align-items:center;gap:4px;font-size:.7rem;font-weight:700;padding:2px 9px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#cfd6ea;cursor:pointer;margin-right:6px;white-space:nowrap}
  .v40-sync-chip.ok{color:#7ee2a8;border-color:rgba(46,204,113,.45)}
  .v40-sync-chip.busy{color:#9ecbff;border-color:rgba(74,158,255,.5)}
  .v40-sync-chip.warn{color:#ffb4a8;border-color:rgba(229,72,77,.6);background:rgba(229,72,77,.12)}
  .v40-sync-chip.news{color:#ffe08a;border-color:rgba(255,209,0,.6);background:rgba(255,209,0,.1);animation:v40pulse 1.6s ease infinite}
  .v40-sync-box{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}
  .v40-sync-box > div{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px}
  .v40-sync-box b{display:block;margin-bottom:4px}.v40-sync-box small{display:block;color:var(--muted)}`;
  document.head.appendChild(st);
  const hm = iso => { try { const d = new Date(iso); const t = new Date(); const same = d.toDateString() === t.toDateString(); return (same ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return '—'; } };

  function chip() {
    let el = document.getElementById('v40SyncChip');
    if (el) return el;
    const saved = document.getElementById('v40SavedChip');
    if (!saved) return null;
    el = document.createElement('span');
    el.id = 'v40SyncChip'; el.className = 'v40-sync-chip';
    el.addEventListener('click', open);
    saved.parentNode.insertBefore(el, saved);
    return el;
  }
  function paint() {
    const el = chip(); if (!el) return;
    const auto = V40.syncState && V40.syncState.auto;
    el.style.display = auto ? '' : 'none';
    if (!auto) return;
    el.className = 'v40-sync-chip';
    if (!navigator.onLine) { el.textContent = '📴 sem internet'; el.classList.add('warn'); el.title = 'Sem internet: o que você fizer fica salvo aqui e sobe quando voltar'; return; }
    if (S.pending) { el.textContent = '🔔 outro aparelho tem novidade'; el.classList.add('news'); el.title = 'Toque pra ver e juntar'; return; }
    if (S.state === 'busy') { el.textContent = '⬆️ sincronizando…'; el.classList.add('busy'); return; }
    if (S.state === 'err') { el.textContent = '⚠️ não sincronizou'; el.classList.add('warn'); el.title = S.err || ''; return; }
    const last = [V40.syncState.lastPushAt, V40.syncState.lastPullAt, S.at].filter(Boolean).sort().pop();
    el.textContent = last ? `☁️ ✓ ${hm(last)}` : '☁️ —';
    el.classList.add('ok');
    el.title = 'Sincronizado com a nuvem';
  }
  V40.syncChipPaint = paint;

  // ---------- acompanha o que a sincronização faz ----------
  const wrap = (name, fn) => { const o = V40[name]; if (typeof o === 'function') V40[name] = fn(o); };
  wrap('syncPush', o => async function () {
    S.state = 'busy'; paint();
    let ok = false;
    try { ok = await o.apply(this, arguments); } catch (e) { ok = false; S.err = String(e && e.message || e); }
    S.state = ok ? 'ok' : (navigator.onLine ? 'err' : 'idle'); if (ok) { S.at = new Date().toISOString(); S.err = null; S.pending = 0; } else if (!S.err) S.err = V40.syncMsg || 'Não deu pra enviar';
    paint(); return ok;
  });
  wrap('syncFetch', o => async function () {
    const r = await o.apply(this, arguments);
    if (r) { S.remote = { name: r.deviceName || 'outro aparelho', at: r.clientAt || null, device: r.device }; S.at = new Date().toISOString(); if (S.state === 'err') S.state = 'ok'; }
    paint(); return r;
  });
  wrap('gamesSync', o => async function () {
    const n = await o.apply(this, arguments);
    if (navigator.onLine && V40.syncState && V40.syncState.auto) { S.at = new Date().toISOString(); if (S.state !== 'err') S.state = 'ok'; }
    paint(); return n;
  });
  // aviso de "o outro aparelho tem mudanças" (o banner antigo continua; o selinho fica amarelo)
  wrap('checkCloudOnOpen', o => async function () { const r = await o.apply(this, arguments); const bn = document.getElementById('v40Banner'); S.pending = bn && /mudança/.test(bn.textContent) ? 1 : 0; paint(); return r; });
  wrap('openSyncCompare', o => async function () { const r = await o.apply(this, arguments); setTimeout(() => { S.pending = 0; paint(); }, 1500); return r; });
  window.addEventListener('online', paint); window.addEventListener('offline', paint);

  async function open() {
    const me = V40.deviceName ? V40.deviceName() : 'este aparelho';
    const ss = V40.syncState || {};
    const box = V40.modal(`<h3>☁️ Sincronização</h3>
      <p class="v40-muted" style="margin:0">${S.pending ? '🔔 O outro aparelho tem mudanças que este ainda não tem.' : S.state === 'err' ? '⚠️ A última tentativa falhou: ' + V40.esc(S.err || '') : navigator.onLine ? '✓ Tudo certo com a nuvem.' : '📴 Sem internet agora — o que você fizer sobe quando voltar.'}</p>
      <div class="v40-sync-box">
        <div><b>📱 Este aparelho</b><small>${V40.esc(me)}</small><small>enviou: ${ss.lastPushAt ? hm(ss.lastPushAt) : '—'}</small><small>trouxe da nuvem: ${ss.lastPullAt ? hm(ss.lastPullAt) : '—'}</small><small>conferiu: ${S.at ? hm(S.at) : '—'}</small></div>
        <div id="v40SyncOther"><b>🖥️ Outro aparelho</b><small>conferindo…</small></div>
      </div>
      <div class="v40-fut-btns"><button class="v40-primary" id="v40SyncNow">🔄 Sincronizar agora</button><button id="v40SyncCmp">🔍 Comparar os dois</button></div>`);
    box.querySelector('#v40SyncNow').addEventListener('click', async () => {
      const b = box.querySelector('#v40SyncNow'); b.disabled = true; b.textContent = '⏳ Sincronizando…';
      try { await V40.gamesSync(); await V40.checkCloudOnOpen(); await V40.syncPush(true); } catch (e) {}
      closeModal(); V40.toast(S.state === 'err' ? '⚠️ Não deu pra sincronizar' : '☁️ Sincronizado');
    });
    box.querySelector('#v40SyncCmp').addEventListener('click', () => { closeModal(); V40.openSyncCompare(); });
    try {
      const r = await V40.syncFetch();
      const o = box.querySelector('#v40SyncOther'); if (!o) return;
      if (!r) { o.innerHTML = '<b>🖥️ Outro aparelho</b><small>nada na nuvem ainda</small>'; return; }
      const mine = r.device === (V40.deviceId && V40.deviceId());
      o.innerHTML = `<b>${mine ? '☁️ Nuvem' : '🖥️ ' + V40.esc(r.deviceName || 'Outro aparelho')}</b><small>${mine ? 'a última versão na nuvem é deste aparelho' : 'enviou: ' + (r.clientAt ? hm(r.clientAt) : '—')}</small>${!mine && r.clientAt && ss.lastPushAt && r.clientAt < ss.lastPushAt ? '<small>ℹ️ não mudou nada depois do seu último envio — se ele ficou fechado, abra o app nele pra pegar o que você fez</small>' : ''}`;
    } catch (e) { const o = box.querySelector('#v40SyncOther'); if (o) o.innerHTML = '<b>🖥️ Outro aparelho</b><small>não deu pra conferir (sem internet?)</small>'; }
  }
  setTimeout(paint, 1200); setInterval(paint, 60000);
})();
