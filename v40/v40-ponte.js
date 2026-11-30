/* =====================================================================
 * UCM Watchlist — v40.8.34 — 🧪 Ponte entre o app e a beta
 *  - No app: Config ▸ "🧪 Ir pra versão beta" (a beta abre com a sua lista de agora).
 *  - Na beta: "↩️ Voltar pro app oficial" (no Config e tocando na faixa amarela).
 *  - Nada da beta vai pro app sozinho. Quando você volta e marcou algo lá, o app pergunta:
 *    "Trazer as marcações da beta pro app?" → só ACRESCENTA (episódios, títulos vistos e notas
 *    que o app ainda não tem). Nunca desmarca nada do app.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const MODE = window.V40_MODE;
  const LKEY = 'ucm-watchlist-items-v1';

  let isMain = false; try { isMain = STORAGE_KEY === 'ucm-watchlist-items-v1'; } catch (e) {}
  const topGo = rel => { const u = new URL(rel, location.href).href; try { (window.top || window).location.href = u; } catch (e) { location.href = u; } };
  if (MODE === 'oficial' && isMain) {
    // a pergunta antiga ("Bem-vindo à v40: juntar/app/beta") sai — agora é só o botão de trazer
    V40.checkBetaMigration = function () { V40.set('beta-items-decided', true); };
    const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    // ---------- ir pra beta ----------
    V40.goBeta = function () {
      // se a beta não tem nada pendente pra trazer, ela começa com a lista de agora do app
      const pend = betaDiff();
      if (!pend.total) {
        try {
          const keys = []; for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
          keys.forEach(k => {
            if (!k || k.indexOf('v40b:') === 0 || k.indexOf('amigo:') === 0) return;
            if ((k.indexOf('ucm-') !== 0 && k.indexOf('v40-') !== 0) || /sync|reload-tab/i.test(k)) return;
            localStorage.setItem('v40b:' + k, localStorage.getItem(k));
          });
          localStorage.setItem('v40b:v40-copied-at', JSON.stringify(new Date().toISOString()));
          localStorage.setItem('v40-beta-base', raw(LKEY) || '');
        } catch (e) {}
      } else if (!confirm(`A beta tem ${pend.total} marcação(ões) que ainda não vieram pro app. Ela abre do jeito que você deixou (sem copiar a lista de agora). Ir mesmo assim?`)) return;
      topGo('beta/');
    };
    // ---------- o que a beta tem a mais ----------
    function betaDiff() {
      let b = null;
      try { const r = raw('v40b:' + LKEY); b = r ? JSON.parse(r) : null; } catch (e) {}
      const out = { eps: 0, titles: 0, rates: 0, total: 0, list: [] };
      if (!b || !Array.isArray(b.items)) return out;
      const byKey = {}; items.forEach(i => { if (i.key) byKey[i.key] = i; });
      b.items.forEach(bi => {
        const it = byKey[bi.key];
        if (!it) return;
        let e = 0, t = 0, r = 0;
        if (bi.done && !it.done) t++;
        (bi.epDone || []).forEach((v, k) => { if (v && !(it.epDone || [])[k] && !it.done) e++; });
        if (typeof bi.rating === 'number' && bi.rating > 0 && !(it.rating > 0)) r++;
        (bi.epRatings || []).forEach((v, k) => { if (typeof v === 'number' && v > 0 && typeof (it.epRatings || [])[k] !== 'number') r++; });
        if (e || t || r) out.list.push({ it, bi, e, t, r });
        out.eps += e; out.titles += t; out.rates += r;
      });
      out.total = out.eps + out.titles + out.rates;
      return out;
    }
    V40.betaDiff = betaDiff;
    // ---------- trazer ----------
    V40.bringFromBeta = function () {
      if (!V40.guard()) return;
      const d = betaDiff();
      if (!d.total) { V40.toast('Nada novo na beta.'); return; }
      try { V40.dailySnapshot && V40.dailySnapshot(true); localStorage.setItem('v40-snap-before-beta-bring', JSON.stringify({ at: new Date().toISOString(), items, trash })); } catch (e) {}
      const t = V40.today();
      d.list.forEach(({ it, bi }) => {
        if (Array.isArray(bi.epDone)) { it.epDone = Array.isArray(it.epDone) ? it.epDone : []; bi.epDone.forEach((v, k) => { if (v) it.epDone[k] = true; }); }
        if (Array.isArray(bi.epRatings)) { it.epRatings = Array.isArray(it.epRatings) ? it.epRatings : []; bi.epRatings.forEach((v, k) => { if (typeof v === 'number' && v > 0 && typeof it.epRatings[k] !== 'number') it.epRatings[k] = v; }); }
        if (typeof bi.rating === 'number' && bi.rating > 0 && !(it.rating > 0)) it.rating = bi.rating;
        if (bi.done && !it.done) { it.done = true; it.completedAt = bi.completedAt || t; }
        if (bi.epDoneAt && typeof bi.epDoneAt === 'object') it.epDoneAt = Object.assign({}, bi.epDoneAt, it.epDoneAt || {});
      });
      V40.saveSrc = 'trouxe da beta';
      save(); render(); V40.saveSrc = null;
      V40.logEvent && V40.logEvent('plan', { name: '🧪 Trouxe as marcações da beta' });
      V40.set('beta-bring-skip', '');
      try { V40.renderHomeExtra && V40.renderHomeExtra(); } catch (e) {}
      V40.toast(`🧪 Trouxe da beta: ${d.eps} episódio(s), ${d.titles} título(s), ${d.rates} nota(s)`, () => {
        try { const s = JSON.parse(localStorage.getItem('v40-snap-before-beta-bring')); items = withOrder(s.items); save(); render(); V40.toast('↺ Desfeito'); } catch (e) {}
      });
    };
    V40.openBringFromBeta = function () {
      const d = betaDiff();
      if (!d.total) { V40.toast('Nada novo na beta.'); return; }
      V40.modal(`<h3>🧪 Trazer da beta?</h3>
        <p>Na beta você marcou coisas que o app ainda não tem:</p>
        <div class="stat-card">${d.eps ? `<div>📺 <b>${d.eps}</b> episódio(s)</div>` : ''}${d.titles ? `<div>✅ <b>${d.titles}</b> título(s) concluído(s)</div>` : ''}${d.rates ? `<div>⭐ <b>${d.rates}</b> nota(s)</div>` : ''}</div>
        <details class="v40-help"><summary>Ver quais</summary>${d.list.slice(0, 40).map(x => `<div class="v40-row"><span style="flex:1">${V40.esc(V40.cleanName ? V40.cleanName(x.it) : x.it.text)}</span><small>${[x.e ? x.e + ' ep' : '', x.t ? 'concluído' : '', x.r ? x.r + ' nota' : ''].filter(Boolean).join(' · ')}</small></div>`).join('')}</details>
        <p class="v40-muted" style="font-size:.75rem;">Só acrescenta: nada do app é desmarcado. Fica uma cópia de antes (dá pra desfazer).</p>
        <button class="v40-primary" id="v40BringYes" style="width:100%;">⬇️ Trazer pro app</button>
        <button id="v40BringNo" style="width:100%;margin-top:6px;">Agora não</button>`);
      document.getElementById('v40BringYes').addEventListener('click', () => { closeModal(); V40.bringFromBeta(); });
      document.getElementById('v40BringNo').addEventListener('click', () => { V40.set('beta-bring-skip', String(d.total) + ':' + (raw('v40b:ucm-last-saved') || '')); closeModal(); try { V40.renderHomeExtra && V40.renderHomeExtra(); } catch (e) {} });
    };
    // aviso no início + pergunta 1x quando você volta da beta
    function bringBanner() {
      const box = document.getElementById('v40Home');
      if (!box) return;
      box.querySelectorAll('.v40-bring').forEach(x => x.remove());
      const d = betaDiff();
      if (!d.total) return;
      box.insertAdjacentHTML('afterbegin', `<button class="v40-bring" id="v40BringBtn">🧪 Você marcou ${[d.eps ? d.eps + ' episódio(s)' : '', d.titles ? d.titles + ' título(s)' : '', d.rates ? d.rates + ' nota(s)' : ''].filter(Boolean).join(', ')} na beta — <b>trazer pro app?</b></button>`);
      document.getElementById('v40BringBtn').addEventListener('click', V40.openBringFromBeta);
    }
    const home0 = V40.renderHomeExtra;
    if (home0) V40.renderHomeExtra = function () { const r = home0.apply(this, arguments); try { bringBanner(); } catch (e) {} return r; };
    function askOnce() {
      const d = betaDiff();
      if (!d.total) return;
      const sig = String(d.total) + ':' + (raw('v40b:ucm-last-saved') || '');
      if (V40.get('beta-bring-skip', '') === sig || sessionStorage.getItem('v40-bring-asked') === sig) return;
      sessionStorage.setItem('v40-bring-asked', sig);
      V40.openBringFromBeta();
    }
    setTimeout(askOnce, 2500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(askOnce, 800); });
    // botão no Config
    const cfg0 = V40.renderConfigExtra;
    if (cfg0) V40.renderConfigExtra = function () {
      const r = cfg0.apply(this, arguments);
      try {
        const anchor = document.getElementById('v40CfgVersions');
        if (anchor && !document.getElementById('v40CfgGoBeta')) {
          anchor.insertAdjacentHTML('afterend', '<button id="v40CfgGoBeta">🧪 Ir pra versão beta (testes)</button><button id="v40CfgBring">⬇️ Trazer marcações da beta</button>');
          document.getElementById('v40CfgGoBeta').addEventListener('click', V40.goBeta);
          document.getElementById('v40CfgBring').addEventListener('click', V40.openBringFromBeta);
        }
      } catch (e) {}
      return r;
    };
  }

  if (MODE === 'beta') {
    V40.goOfficial = () => topGo('../');
    const rib = document.getElementById('v40BetaRibbon');
    if (rib) { rib.style.cursor = 'pointer'; rib.textContent += ' · toque aqui pra voltar ao app oficial ↩️'; rib.addEventListener('click', () => { if (confirm('Voltar pro app oficial? O que você marcou aqui NÃO vai sozinho — lá ele pergunta se você quer trazer.')) V40.goOfficial(); }); }
    const cfg0 = V40.renderConfigExtra;
    if (cfg0) V40.renderConfigExtra = function () {
      const r = cfg0.apply(this, arguments);
      try {
        const box = document.querySelector('#v40CfgFeats') || document.getElementById('v40CfgVersions') || document.getElementById('v40CfgAppearance');
        if (box && !document.getElementById('v40CfgGoOff')) { box.insertAdjacentHTML('beforebegin', '<button id="v40CfgGoOff" class="v40-primary">↩️ Voltar pro app oficial</button>'); document.getElementById('v40CfgGoOff').addEventListener('click', V40.goOfficial); }
      } catch (e) {}
      return r;
    };
  }
})();
