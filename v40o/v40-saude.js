/* 🩺 Saúde do app (v40.11.25 · 24/12/2026)
 * 1. 🛟 Backup completo: TUDO (lista, Liga, temporadas, copas, Bet, replays, configurações) num arquivo só
 *    — e restaurar. O backup automático de 7 em 7 dias passa a ser completo também.
 * 2. ⚡ Mais leve: a Liga só é redesenhada quando está na tela; faxina automática do espaço quando enche.
 * 3. ❓ Ajuda: explicação curta de cada coisa da Liga, das temporadas e da Bet.
 * 4. 🧹 Menos botões: Pular / Desfazer / Escalar / Apostar ficam em "⋯ Mais opções".
 * 5. 🩺 Diagnóstico: versão, espaço, jogos, sincronização, erros e conflitos — com botão de copiar
 *    (pra mandar pro Claude quando algo der errado no aparelho).
 */
(function () {
  'use strict';
  if (!window.V40) return;
  const esc = V40.esc;

  // ---------- erros (pro diagnóstico) ----------
  const ERR_K = 'diag-errors';
  const logErr = (msg) => { try { const a = V40.get(ERR_K, []) || []; a.unshift({ at: new Date().toISOString(), msg: String(msg).slice(0, 300) }); V40.set(ERR_K, a.slice(0, 20)); } catch (e) {} };
  window.addEventListener('error', e => logErr((e.message || 'erro') + (e.filename ? ` @ ${String(e.filename).split('/').pop()}:${e.lineno}` : '')));
  window.addEventListener('unhandledrejection', e => logErr('promise: ' + ((e.reason && (e.reason.message || e.reason)) || '?')));

  // ---------- 🛟 backup completo ----------
  function idbAll() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('v40-archive', 1);
        r.onupgradeneeded = () => { try { r.result.createObjectStore('kv'); } catch (e) {} };
        r.onerror = () => res({});
        r.onsuccess = () => {
          try {
            const out = {}, tx = r.result.transaction('kv', 'readonly'), os = tx.objectStore('kv'), cur = os.openCursor();
            cur.onsuccess = () => { const c = cur.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
            cur.onerror = () => res(out);
          } catch (e) { res({}); }
        };
      } catch (e) { res({}); }
    });
  }
  V40._idbAll = idbAll;
  V40.fullBackup = async function (filename) {
    const ls = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); } } catch (e) {}
    const idb = await idbAll();
    const data = { app: 'ucm-watchlist', full: true, version: (V40.VERSION_LABEL || ''), at: new Date().toISOString(), items: (typeof items !== 'undefined' ? items : []), trash: (typeof trash !== 'undefined' ? trash : []), ls, idb };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename || `ucm-backup-completo-${V40.today()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return Math.round(blob.size / 1024);
  };
  V40.fullRestore = function (file) {
    const rd = new FileReader();
    rd.onload = () => {
      let d; try { d = JSON.parse(rd.result); } catch (e) { return V40.toast('⚠️ Arquivo inválido'); }
      if (!d || !d.full || !d.ls) return V40.toast('⚠️ Esse arquivo não é um backup completo (use ⬆ Importar backup na Config pra backup só da lista)');
      if (!confirm(`Restaurar o backup completo de ${new Date(d.at).toLocaleString('pt-BR')}? Tudo neste aparelho (lista, Liga, temporadas, Bet…) volta a ficar igual ao do backup.`)) return;
      try {
        const keep = {}; ['v40-sync-code', 'v40-device-id'].forEach(k => { const v = localStorage.getItem(k); if (v != null) keep[k] = v; });
        localStorage.clear();
        Object.keys(d.ls).forEach(k => { try { localStorage.setItem(k, d.ls[k]); } catch (e) {} });
        Object.keys(keep).forEach(k => { try { localStorage.setItem(k, keep[k]); } catch (e) {} });
        if (d.idb && V40.archivePut) { const o = {}; Object.keys(d.idb).forEach(k => { o[k] = d.idb[k] && d.idb[k].v !== undefined ? d.idb[k].v : d.idb[k]; }); V40.archivePut(o); }
        V40.toast('🛟 Backup restaurado — recarregando…'); setTimeout(() => location.reload(), 900);
      } catch (e) { V40.toast('⚠️ Não deu pra restaurar: ' + e.message); }
    };
    rd.readAsText(file);
  };
  // o backup automático de 7 em 7 dias vira completo (continua abrindo no ⬆ Importar normal, que lê só a lista)
  if (typeof window.downloadBackup === 'function' && !window.V40_LIST) {
    const db0 = window.downloadBackup;
    window.downloadBackup = function (filename) { if (/auto/.test(filename || '')) { V40.fullBackup(String(filename).replace('backup-auto', 'backup-completo-auto')).catch(() => db0(filename)); return; } return db0.apply(this, arguments); };
  }

  // ---------- ⚡ Liga só redesenha quando está na tela ----------
  let ligaDirty = false;
  const visible = () => { const t = document.getElementById('tabLiga'); return !t || t.classList.contains('tab-visible'); };
  const rl0 = V40.renderLiga;
  if (typeof rl0 === 'function') {
    V40.renderLiga = function () {
      if (!visible()) { ligaDirty = true; return; }
      ligaDirty = false;
      const r = rl0.apply(this, arguments);
      try { tidy(); } catch (e) {}
      return r;
    };
    const sw0 = window.switchTab;
    if (typeof sw0 === 'function') window.switchTab = function (name) { const r = sw0.apply(this, arguments); if (name === 'tabLiga' && ligaDirty) { try { V40.renderLiga(); } catch (e) {} } return r; };
  }
  // faxina automática: se o espaço passar de ~80%, libera backups velhos/replays antigos (1x por dia)
  setTimeout(() => {
    try {
      if (V40.get('auto-faxina-dia', '') === V40.today()) return;
      let used = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); used += k.length + (localStorage.getItem(k) || '').length; }
      if (used * 2 > 4.2 * 1024 * 1024 && V40.freeSpace) { const f = V40.freeSpace(''); V40.set('auto-faxina-dia', V40.today()); if (f > 50000) V40.toast(`🧹 Faxina automática: ${(f / 1024).toFixed(0)} KB liberados (o app fica mais leve)`); }
    } catch (e) {}
  }, 8000);

  // 🚨 25/12/2026: espaço lotado (5,27 MB de ~5) → a temporada e as notas não salvavam direito.
  // Sempre que passar de ~4,4 MB: 1) a cópia da beta (v40b:*) vai pro arquivo do aparelho (IndexedDB) —
  // a beta copia de novo do app quando for aberta; 2) replays de jogo: ficam só os 150 mais novos de cada lista
  // (o placar continua salvo na competição; só o "📺 rever" dos jogos velhos some).
  function usedBytes() { let u = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); u += k.length + (localStorage.getItem(k) || '').length; } } catch (e) {} return u * 2; }
  V40.emergencyFree = function (min) {
    const before = usedBytes();
    if (before < (min != null ? min : 4.4 * 1024 * 1024)) return 0;
    try {
      if (window.V40_MODE !== 'beta' && window.__v40real === undefined) {
        const mv = {}; Object.keys(localStorage).filter(k => k.indexOf('v40b:') === 0).forEach(k => { mv[k] = localStorage.getItem(k); });
        if (Object.keys(mv).length && V40.archivePut) { V40.archivePut(mv); Object.keys(mv).forEach(k => localStorage.removeItem(k)); }
      }
    } catch (e) {}
    if (usedBytes() > (min != null ? min : 4.0 * 1024 * 1024)) {
      ['v40fut-sims-oficial', 'v40fut-sims-essenciais', 'v40fut-sims-doomsday'].forEach(sk => {
        try { const raw = localStorage.getItem(sk); if (!raw) return; const all = JSON.parse(raw) || {}; const ids = Object.keys(all); if (ids.length <= 150) return; ids.sort((x, y) => (all[y].at || 0) - (all[x].at || 0)).slice(150).forEach(id => delete all[id]); localStorage.setItem(sk, JSON.stringify(all)); } catch (e) {}
      });
    }
    const freed = before - usedBytes();
    if (freed > 50000) setTimeout(() => V40.toast(`🧹 O espaço do aparelho estava cheio — liberei ${(freed / 1048576).toFixed(1)} MB (cópia da beta e replays antigos)`), 1500);
    return freed;
  };
  try { V40.emergencyFree(); } catch (e) {}
  // ---------- 🧹 menos botões + ❓ na Liga ----------
  function tidy() {
    const body = document.getElementById('v40LigaBody') || document.getElementById('tabLiga');
    if (!body) return;
    const ids = ['v40L4Skip', 'v40L4Undo', 'v40TkBtn', 'v40BolBtn'];
    const btns = ids.map(i => document.getElementById(i)).filter(Boolean);
    if (btns.length >= 2 && !document.getElementById('v40MoreOpts')) {
      const d = document.createElement('details'); d.id = 'v40MoreOpts'; d.className = 'v40-more';
      d.innerHTML = '<summary>⋯ Mais opções (apostar, escalar, pular, desfazer)</summary><div class="v40-more-in"></div>';
      const first = btns[0], host = first.parentElement;
      host.parentElement.insertBefore(d, host.nextSibling);
      const inn = d.querySelector('.v40-more-in');
      ['v40BolBtn', 'v40TkBtn', 'v40L4Skip', 'v40L4Undo'].forEach(i => { const b = document.getElementById(i); if (b) inn.appendChild(b); });
      if (host && !host.children.length) host.remove();
      try { if (V40.get('more-open', false)) d.open = true; d.addEventListener('toggle', () => V40.set('more-open', d.open)); } catch (e) {}
    }
    if (!document.getElementById('v40HelpBtn')) {
      const tb = body.querySelector('.v40-ltabs, .v40-ltab-row, [data-ltab]');
      const host = tb ? (tb.closest('.dash-actions') || tb.parentElement) : null;
      const b = document.createElement('button'); b.id = 'v40HelpBtn'; b.className = 'v40-helpbtn'; b.textContent = '❓ Como funciona'; b.addEventListener('click', V40.ligaHelp);
      if (host) host.appendChild(b); else body.prepend(b);
    }
  }

  // ---------- ❓ ajuda ----------
  const HELP = [
    ['📈 Ranking Geral', 'Todos os títulos vistos jogam contra todos, uma vez cada. A tabela é o placar geral da lista.'],
    ['📅 Limite do dia', 'Quantos jogos dá pra simular hoje. O que sobra de um dia vai pro dia seguinte (🏦 acumulado).'],
    ['🔁 Terminar a rodada', 'Se você parou no meio de uma rodada, termina ela (não gasta o limite), pra todo mundo ficar com o mesmo nº de jogos.'],
    ['⚖️ Igualar', 'Quando os times estão com nº de jogos diferente, o app joga só o que falta pra todo mundo ficar igual (não gasta o limite).'],
    ['🆕 Jogos do atrasado', 'Título novo ou com nota mudada (os jogos dele são refeitos): joga até chegar no nº de jogos da maioria, fora do limite.'],
    ['🏈 Folga', 'Numa rodada, quem está adiantado folga e quem está atrás joga — no fim todos terminam com o mesmo nº de jogos.'],
    ['⏩ Simular até o máximo', 'Joga o limite do dia + termina a rodada + iguala. Para com todo mundo igual.'],
    ['🗓️ Temporadas', 'De 15 em 15 dias fecha uma temporada (T3 fecha 01/01). Entra nela tudo que você vê até o dia antes de fechar.'],
    ['⛓️ Liga da Balsa', 'Os rebaixados jogam a Série B: 1º e 2º sobem direto, 3º–6º disputam a repescagem (2 sobem).'],
    ['💪 Força / boost', 'Força = nota × boost (Homem-Aranha, Vingadores originais +10%, Guardiões e Quarteto +5%, Deadpool/Wolverine +3%, X-Men +2%, One-Shot −20%).'],
    ['🎰 Bet · Resultado', 'Quem vence nos 90 minutos (ou empate).'],
    ['🎰 Bet · Dupla chance', 'Duas das três opções (ex.: "A ou empate").'],
    ['🎰 Bet · Margem de vitória', '"por 1" e "por 2" = diferença EXATA; "por 3+" = 3 gols ou mais.'],
    ['🎰 Bet · Handicap asiático', 'Soma/tira gols do time antes de comparar. −1,5 = precisa ganhar por 2+. Linha inteira (−1) empatada = devolve.'],
    ['🎰 Bet · Faixa de gols', 'Total de gols do jogo (dos dois times) dentro do intervalo: 0–1, 2–3, 4–5 ou 6+.'],
    ['🎰 Bet · Múltipla e Bet Builder', 'Vários jogos no mesmo cupom = múltipla (as odds multiplicam; errou uma, perdeu tudo). Várias do MESMO jogo = Bet Builder.'],
    ['☁️ Dois aparelhos', 'Simulou num, uns segundos depois sobe; o outro pega ao abrir/voltar/🔄 Recarregar. Mesmo jogo nos dois: vale o mais recente (fica registrado no 🩺 Diagnóstico).'],
  ];
  V40.ligaHelp = function () {
    V40.modal(`<h3>❓ Como funciona</h3>${HELP.map(([t, d]) => `<details class="v40-help"><summary>${t}</summary><p style="margin:4px 0 8px">${esc(d)}</p></details>`).join('')}`);
  };

  // ---------- 🩺 diagnóstico ----------
  V40.openDiag = async function () {
    let used = 0, big = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), n = k.length + (localStorage.getItem(k) || '').length; used += n; big.push([k, n]); } } catch (e) {}
    big.sort((a, b) => b[1] - a[1]);
    const l4 = V40.get('liga4', {}) || {}, nGames = Object.keys(l4.res || {}).length;
    let nTeams = 0; try { nTeams = V40.ligaTeams().length; } catch (e) {}
    const errs = V40.get(ERR_K, []) || [], conf = V40.get('sync-conflicts', []) || [];
    const ss = V40.syncState || {};
    const lines = [
      `Versão: ${V40.VERSION_LABEL || '?'} · ${navigator.userAgent.replace(/\(.*?\)/, '').slice(0, 60)}`,
      `Lista: ${(typeof items !== 'undefined' ? items : []).filter(i => i.done).length}/${(typeof items !== 'undefined' ? items : []).length} vistos`,
      `Ranking Geral: ${nTeams} times · ${nGames} jogos`,
      `Espaço: ${(used * 2 / 1048576).toFixed(2)} MB de ~5 MB · maiores: ${big.slice(0, 4).map(([k, n]) => `${k} ${(n * 2 / 1024).toFixed(0)}KB`).join(', ')}`,
      `Nuvem: ${ss.auto ? 'envio automático ligado' : 'envio automático DESLIGADO'}${ss.lastPushAt ? ' · último envio ' + new Date(ss.lastPushAt).toLocaleString('pt-BR') : ''}`,
      `Erros recentes: ${errs.length}${errs.length ? '\n  ' + errs.slice(0, 5).map(e => `${e.at.slice(5, 16)} ${e.msg}`).join('\n  ') : ''}`,
      `Jogos refeitos por nota: ${(V40.get('diag-redo', []) || []).length}${(V40.get('diag-redo', []) || []).length ? '\n  ' + (V40.get('diag-redo', []) || []).slice(0, 5).map(r => `${r.at.slice(5, 16)} ${r.who} (${r.n} jogos) ← ${r.why}`).join('\n  ') : ''}`,
      (() => { const R = V40.get('diag-rate', []) || []; return `Notas que mudaram (com a origem): ${R.length}${R.length ? '\n  ' + R.slice(0, 8).map(x => `${x.at.slice(5, 16)} ${x.n}: ${x.de} → ${x.para} · ${x.src}`).join('\n  ') : ''}`; })(),
      V40.vxMismatchTxt ? V40.vxMismatchTxt() : '',
      window.curSeriesDiag ? '📺 Série da vez (adiantamento):\n' + window.curSeriesDiag() : '',
      `Conflitos de sincronização: ${conf.length}${conf.length ? '\n  ' + conf.slice(0, 5).map(c => `${c.at.slice(5, 16)} ${c.name || c.k}: daqui ${c.mine} → nuvem ${c.cloud}`).join('\n  ') : ''}`,
    ];
    const txt = lines.filter(Boolean).join('\n');
    const mb = V40.modal(`<h3>🩺 Diagnóstico</h3><p class="v40-muted">Se algo der errado, toque em copiar e cole pro Claude.</p><pre style="white-space:pre-wrap;font-size:.75rem;background:#16161c;padding:10px;border-radius:10px">${esc(txt)}</pre>
      <div class="dash-actions"><button class="v40-primary" id="v40DiagCopy">📋 Copiar</button><button id="v40DiagClr">🧽 Limpar erros e conflitos</button></div>`);
    mb.querySelector('#v40DiagCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(txt); V40.toast('📋 Copiado'); } catch (e) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); V40.toast('📋 Copiado'); } catch (e2) {} ta.remove(); } });
    mb.querySelector('#v40DiagClr').addEventListener('click', () => { V40.set(ERR_K, []); V40.set('sync-conflicts', []); V40.openDiag(); });
  };
  V40.openBackup = function () {
    const mb = V40.modal(`<h3>🛟 Backup completo</h3><p>Salva <b>tudo</b> num arquivo: lista, notas, Ranking Geral, temporadas, copas, Mundial, Bet, replays e configurações. Guarde no Arquivos/Drive.</p>
      <div class="dash-actions"><button class="v40-primary" id="v40BkSave">⬇ Salvar backup completo</button><button id="v40BkLoad">⬆ Restaurar de um arquivo</button></div>
      <input type="file" id="v40BkFile" accept="application/json,.json" style="display:none">
      <p class="v40-muted" style="font-size:.75rem">O app já baixa um desses sozinho a cada 7 dias. Restaurar troca tudo deste aparelho pelo que está no arquivo.</p>`);
    mb.querySelector('#v40BkSave').addEventListener('click', async () => { const kb = await V40.fullBackup(); V40.set('last-full-backup', V40.today()); V40.toast(`🛟 Backup completo salvo (${kb} KB)`); });
    mb.querySelector('#v40BkLoad').addEventListener('click', () => mb.querySelector('#v40BkFile').click());
    mb.querySelector('#v40BkFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) V40.fullRestore(f); });
  };

  const css = document.createElement('style');
  css.textContent = `.v40-more{margin:8px 0}.v40-more>summary{cursor:pointer;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.05);font-size:.85rem}
  .v40-more-in{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.v40-more-in button{flex:1 1 140px}
  .v40-helpbtn{font-size:.8rem;margin-left:6px}`;
  document.head.appendChild(css);
})();
