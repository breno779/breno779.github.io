/* =====================================================================
 * UCM Watchlist — v40.12 BETA — 🎞️ visual novo estilo Disney+ (25/12/2026, pedido)
 *
 *  v40.12: liga na beta e no oficial (a lista do amigo não muda).
 *  · Filmes e séries: capa maior na lista, marcar/nota direto na linha (sem abrir nada).
 *    Tocar na capa abre, com animação, uma página no estilo do Disney+:
 *      - filme: imagem grande, logo, ano/duração/gênero, sinopse, marcar e nota
 *        (aba VISÃO GERAL) + aba DETALHES (a ficha de sempre: elenco, onde assistir…)
 *      - série: o mesmo topo + aba EPISÓDIOS (todos um embaixo do outro, com a capa
 *        oficial de cada episódio, nome, resuminho, duração, marcar e nota) + DETALHES
 *  · What If…? T1/T2 (episódios avulsos): a linha da lista vira um episódio do Disney+
 *    (capa do episódio na horizontal, nome, resuminho e duração).
 *  Dados: TMDB (chave do aparelho, Config ▸ Dados de fora) e TVmaze, guardados no aparelho.
 * ===================================================================== */
(function () {
  'use strict';
  if (window.V40_MODE !== 'beta' && window.V40_MODE !== 'oficial') return;   // v40.12: oficial também (amigo não)
  const V40 = window.V40;
  if (!V40) return;
  V40.VERSION_LABEL = window.V40_MODE === 'beta' ? 'v40.12.41 beta' : 'v40.12.41';
  const IMG = 'https://image.tmdb.org/t/p/';
  const esc = s => V40.esc ? V40.esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const key = () => ((V40.settings && V40.settings.tmdbKey) || '').trim();
  const catOf = it => (V40.catOf ? V40.catOf(it) : null);
  const infoOf = it => (V40.extInfo ? V40.extInfo(it) : null) || {};
  const isTrio = it => !!it.epDates;
  const fmtMin = m => !m ? '' : m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? (m % 60) + 'min' : ''}` : `${m}min`;

  // ---------- estilo ----------
  const css = `
  body.v40vx .item .v40-thumb.vx-big{width:74px;height:111px;object-fit:cover;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.45);cursor:pointer;flex:0 0 auto;margin-right:12px;transition:transform .15s}
  body.v40vx .item .v40-thumb.vx-big:active{transform:scale(.95)}
  body.v40vx .item .vx-ph{width:74px;height:111px;border-radius:8px;background:linear-gradient(135deg,#232838,#151821);display:flex;align-items:center;justify-content:center;font-size:30px;cursor:pointer;flex:0 0 auto;margin-right:12px}
  body.v40vx .item.vx-eprow-item .v40-thumb,body.v40vx .item.vx-eprow-item .vx-wide{width:min(38%,230px);aspect-ratio:16/9;height:auto;object-fit:cover;border-radius:8px;cursor:pointer;flex:0 0 auto;margin-right:12px;background:#1b1e29}
  body.v40vx .vx-epname{font-weight:800;margin:2px 0}
  body.v40vx .vx-sum{font-size:.82rem;color:var(--paper,#ddd);opacity:.85;margin:3px 0;line-height:1.35}
  body.v40vx .vx-dur{font-size:.78rem;color:var(--muted,#999)}
  /* 🎨 fundo novo (v40.12.1): azul-escuro com brilho em cima, estilo Disney+, sem os pontinhos */
  body.v40vx:not(.light){background:radial-gradient(ellipse 110% 55% at 50% -8%,#2b3657 0%,rgba(26,29,41,0) 62%),linear-gradient(180deg,#1a1d29 0%,#11131b 55%,#0c0d12 100%) !important;background-attachment:fixed !important}
  body.v40vx:not(.light) .halftone{display:none}
  /* 🎨 v40.12.9: o resto do app no mesmo visual (cartões de vidro, destaque azul em vez do dourado, títulos brancos) */
  body.v40vx:not(.light){--gold:#5aa9ff;--ink2:#1a1d27;--line:rgba(255,255,255,.09);--muted:#9aa3b8}
  body.v40vx:not(.light) #modalBox{background:#171a23 !important;border-color:rgba(90,169,255,.55)}
  body.v40vx:not(.light) .stat-card:not(.vxc){background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.08);border-radius:16px;box-shadow:0 6px 20px rgba(0,0,0,.25)}
  body.v40vx:not(.light) .stat-card:not(.vxc) > h4{color:#fff;letter-spacing:.6px}
  body.v40vx:not(.light) .v40-primary{background:linear-gradient(90deg,#0063e5,#3d8bff) !important;color:#fff !important;border:none !important;border-radius:10px}
  body.v40vx:not(.light) .v40-quick button,body.v40vx:not(.light) .v40-goal-card,body.v40vx:not(.light) .v40-liga-home{border:1px solid rgba(255,255,255,.1) !important;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.025)) !important;border-radius:14px !important;box-shadow:0 6px 18px rgba(0,0,0,.25)}
  body.v40vx:not(.light) .v40-quick button:active{transform:scale(.97)}
  body.v40vx:not(.light) .item.today{border-color:#ffd100 !important;background:linear-gradient(90deg,rgba(255,209,0,.16),rgba(255,209,0,.05)) !important;box-shadow:inset 4px 0 0 #ffd100,0 0 0 1px rgba(255,209,0,.7) !important}
  body.v40vx:not(.light) .today-tag{background:#ffd100 !important;color:#1a1400 !important}
  body.v40vx:not(.light) h1,body.v40vx:not(.light) .tab-page > h2,body.v40vx:not(.light) .tab-page > h3{color:#fff}
  body.v40vx:not(.light) .tabbar{background:rgba(14,15,20,.92) !important;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-top:1px solid rgba(255,255,255,.08) !important}
  body.v40vx:not(.light) .v40-l4-team{border-radius:14px;border:1px solid rgba(255,255,255,.1)}
  body.v40vx:not(.light) .item{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.06);border-radius:14px;margin:8px 0;transition:background .2s}
  body.v40vx:not(.light) .item:hover{background:rgba(255,255,255,.06)}
  body.v40vx:not(.light) .sticky-progress{background:rgba(17,19,27,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
  .vx-ov{position:fixed;inset:0;z-index:48;background:rgba(0,0,0,0);transition:background .35s}
  .vx-ov.open{background:rgba(0,0,0,.72)}
  .vx-page{position:absolute;inset:0;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#0e0f14;color:#f2f2f2;transform:scale(.12);opacity:0;border-radius:28px;transition:transform .45s cubic-bezier(.2,.85,.25,1),opacity .3s,border-radius .45s}
  .vx-ov.open .vx-page{transform:none;opacity:1;border-radius:0}
  .vx-x{position:fixed;top:max(14px,env(safe-area-inset-top));right:16px;z-index:3;width:44px;height:44px;border-radius:50%;border:none;background:rgba(20,20,26,.75);color:#fff;font-size:22px;cursor:pointer}
  .vx-hero{position:relative;min-height:min(56.25vw,86vh);background:#14161d center 20%/cover no-repeat;display:flex;align-items:flex-end;margin-top:0}
  .vx-hero::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,15,20,.95) 0%,rgba(14,15,20,.6) 45%,rgba(14,15,20,0) 75%),linear-gradient(0deg,#0e0f14 0%,rgba(14,15,20,0) 40%)}
  .vx-hd{position:relative;z-index:1;padding:28px max(24px,5vw) 18px;max-width:640px}
  .vx-logo{max-width:min(380px,70vw);max-height:150px;object-fit:contain;object-position:left bottom;display:block;margin-bottom:14px;filter:drop-shadow(0 2px 8px rgba(0,0,0,.6))}
  .vx-title{font-family:'Bangers',cursive;font-size:2.4rem;letter-spacing:1px;margin:0 0 10px;line-height:1}
  .vx-meta{font-size:.9rem;opacity:.85;margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .vx-meta .bd{border:1px solid rgba(255,255,255,.35);border-radius:4px;padding:0 6px;font-size:.78rem}
  .vx-acts{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
  .vx-main{border:none;border-radius:10px;padding:12px 26px;font-weight:800;letter-spacing:1.5px;font-size:.95rem;background:#f2f2f2;color:#111;cursor:pointer;min-width:220px}
  .vx-main.on{background:#2fbf71;color:#fff}
  .vx-rate{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.12);border-radius:10px;padding:6px 10px}
  .vx-rate button{background:none;border:none;color:#fff;font-size:1rem;cursor:pointer;padding:4px 6px}
  .vx-rate .rating-num,.vx-rate input{font-weight:800;font-size:1.15rem;min-width:2.2em;text-align:center;cursor:pointer}
  .vx-rate input{width:4em;background:#222;color:#fff;border:1px solid #555;border-radius:6px}
  .vx-ic{background:rgba(255,255,255,.12);border:none;color:#fff;border-radius:10px;padding:10px 14px;font-size:.85rem;cursor:pointer;text-decoration:none}
  .vx-prov{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:-4px 0 14px;font-size:.85rem}
  .vx-prov .pv{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.12);border-radius:20px;padding:4px 12px 4px 4px}
  .vx-prov .pv img{width:26px;height:26px;border-radius:50%}
  .vx-prov small{opacity:.7}
  .vx-ov-p{font-size:1rem;line-height:1.45;opacity:.92;margin:0}
  .vx-body{padding:0 max(24px,5vw) 60px;max-width:1150px}
  .vx-tabs{display:flex;gap:28px;border-bottom:1px solid rgba(255,255,255,.15);margin:8px 0 18px}
  .vx-tabs button{background:none;border:none;color:#ccc;letter-spacing:2.5px;font-size:.95rem;padding:10px 0;cursor:pointer;border-bottom:3px solid transparent}
  .vx-tabs button.on{color:#fff;border-bottom-color:#fff;font-weight:700}
  .vx-sel{appearance:none;-webkit-appearance:none;border:none;color:#fff;font:inherit;font-size:.95rem;cursor:pointer;background:rgba(255,255,255,.1) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='9'%3E%3Cpath d='M1 1l6 6 6-6' stroke='white' stroke-width='2' fill='none'/%3E%3C/svg%3E") no-repeat right 14px center;border-radius:24px;padding:9px 40px 9px 16px;margin-bottom:14px}
  .vx-sel option{color:#111}
  .vx-season{display:inline-block;background:rgba(255,255,255,.1);border-radius:24px;padding:8px 16px;margin-bottom:14px;font-size:.95rem}
  .vx-eps.interleaved-list{max-height:none;overflow:visible}
  .vx-eps .vx-eprow{display:flex;gap:16px;align-items:flex-start;padding:10px;border:none;background:none;margin:0 -10px;cursor:default;border-radius:14px}
  .vx-eps .vx-eprow.iv-today{background:rgba(255,209,0,.13);box-shadow:inset 4px 0 0 #ffd100}
  .vx-eps .vx-eprow.iv-overdue{background:rgba(182,51,44,.16);box-shadow:inset 4px 0 0 #b6332c}
  /* 27/12 (pedido): adiantado → o próximo episódio fica azul clarinho (o amarelo forte é só o do dia) */
  .vx-eps .vx-eprow.iv-next{background:rgba(120,180,255,.10);box-shadow:inset 4px 0 0 rgba(140,195,255,.75)}
  .vx-eps .vx-eprow.iv-next .iv-date{background:rgba(140,195,255,.25);color:#dcebff;font-weight:700;padding:2px 8px;border-radius:8px;opacity:1}
  .vx-eps .vx-eprow.iv-today .iv-date{background:#ffd100;color:#1a1400;font-weight:700;padding:2px 8px;border-radius:8px;opacity:1}
  .vx-eps .vx-eprow.vx-done .vx-st{opacity:.55}
  .vx-st{position:relative;flex:0 0 auto;width:min(36vw,300px);aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#1b1e29 center/cover no-repeat}
  .vx-st .bar{position:absolute;left:0;right:0;bottom:0;height:5px;background:#1fb5e8}
  .vx-st .ck{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:2.2rem;color:#fff;text-shadow:0 2px 8px #000}
  .vx-et{flex:1;min-width:0}
  .vx-et h5{margin:2px 0 6px;font-size:1.02rem;font-weight:800}
  .vx-et p{margin:0 0 8px;font-size:.92rem;opacity:.88;line-height:1.4}
  .vx-et .ln{display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:.88rem;opacity:.95}
  .vx-et label{display:flex;gap:6px;align-items:center;cursor:pointer;background:rgba(255,255,255,.1);border-radius:8px;padding:5px 10px}
  .vx-et input[type=checkbox]{width:18px;height:18px}
  .vx-et .ep-rate{width:4.2em;background:#1c1f2a;color:#fff;border:1px solid #444;border-radius:6px;padding:4px}
  .vx-et .dt{opacity:.6}
  .vx-det .v40-info{color:#eee}
  .vx-note{opacity:.6;font-size:.85rem}
  @media (max-width:600px){.vx-st{width:42vw}.vx-title{font-size:1.9rem}.vx-main{min-width:0;flex:1}}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  document.body.classList.add('v40vx');

  // ---------- TMDB: temporada (capa oficial de cada episódio, nome, resumo, duração) e logo ----------
  // ⚠️ v40.12.10: o cache das temporadas ia pro localStorage e enchia o espaço do aparelho (aí a temporada
  // não salvava). Agora fica no IndexedDB (espaço grande, separado) e o antigo é apagado.
  try { localStorage.removeItem('v40vx-cache'); } catch (e) {}
  let cache = {};
  let dbp = null;
  const idb = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('v40vx', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const ready = (async () => { try { const d = await idb(); await new Promise(res => { const q = d.transaction('kv').objectStore('kv').openCursor(); q.onsuccess = () => { const c = q.result; if (c) { cache[c.key] = c.value; c.continue(); } else res(); }; q.onerror = () => res(); }); } catch (e) {} })();
  const keep = k => { (async () => { try { const d = await idb(); d.transaction('kv', 'readwrite').objectStore('kv').put(cache[k], k); } catch (e) {} })(); };
  const fresh = k => cache[k] && (Date.now() - cache[k].at) < 30 * 864e5;
  async function tmdb(path, params) {
    const p = new URLSearchParams(Object.assign({ api_key: key() }, params || {}));
    const r = await fetch(`https://api.themoviedb.org/3${path}?${p}`);
    if (!r.ok) return null;
    return r.json();
  }
  async function seasonEps(id, s) {
    await ready;
    const k = `se:${id}:${s}`;
    if (fresh(k)) return cache[k].v;
    if (!key()) return null;
    let d = null; try { d = await tmdb(`/tv/${id}/season/${s}`, { language: 'pt-BR' }); } catch (e) {}
    if (!d || !Array.isArray(d.episodes)) return null;
    let en = null;
    if (d.episodes.some(e => !e.overview)) { try { en = await tmdb(`/tv/${id}/season/${s}`, { language: 'en-US' }); } catch (e) {} }
    const byEn = {}; if (en && Array.isArray(en.episodes)) en.episodes.forEach(e => { byEn[e.episode_number] = e; });
    const v = d.episodes.map(e => ({ s, n: e.episode_number, name: e.name || (byEn[e.episode_number] || {}).name || '', ov: e.overview || '', ovEn: e.overview ? '' : ((byEn[e.episode_number] || {}).overview || ''), still: e.still_path || null, rt: e.runtime || null }));
    cache[k] = { at: Date.now(), v }; keep(k);
    return v;
  }
  async function logoOf(kind, id) {
    await ready;
    const k = `logo2:${kind}:${id}`;
    if (fresh(k)) return cache[k].v;
    if (!key()) return null;
    let d = null; try { d = await tmdb(`/${kind}/${id}/images`, { include_image_language: 'pt,en,null' }); } catch (e) {}
    const L = d && Array.isArray(d.logos) ? d.logos : [];
    L.sort((a, b) => ((a.iso_639_1 === 'pt' ? 0 : a.iso_639_1 === 'en' ? 1 : 2) - (b.iso_639_1 === 'pt' ? 0 : b.iso_639_1 === 'en' ? 1 : 2)) || ((b.vote_average || 0) - (a.vote_average || 0)));
    const bds = d && Array.isArray(d.backdrops) ? d.backdrops.filter(b => !b.iso_639_1 && (b.aspect_ratio || 1.78) > 1.7).sort((x, y) => (y.vote_count || 0) - (x.vote_count || 0) || (y.vote_average || 0) - (x.vote_average || 0)) : [];
    const bd = bds[0] || null;
    const v = { logo: L[0] ? L[0].file_path : null, bd: bd ? bd.file_path : null };
    cache[k] = { at: Date.now(), v }; keep(k);
    return v;
  }
  async function epRuntime(id, s, e) {
    await ready;
    const k = `ep:${id}:${s}:${e}`;
    if (fresh(k)) return cache[k].v;
    if (!key()) return null;
    let d = null; try { d = await tmdb(`/tv/${id}/season/${s}/episode/${e}`, { language: 'pt-BR' }); } catch (x) {}
    const v = d ? { rt: d.runtime || null, still: d.still_path || null, name: d.name || null, ov: d.overview || null } : null;
    cache[k] = { at: Date.now(), v }; keep(k);
    return v;
  }

  const PREFIX = { k54: { match: /origin/i, name: 'As Origens', ov: 'Peter usa a ciência para diagnosticar sua picada de aranha.', rt: 23 } };
  // ⏳ série que ainda não estreou (ex.: Seu Amigão da Vizinhança T2, 13/01/2027): sem episódios
  const unreleased = it => { const c = catOf(it); const rel = c && c.x && c.x.rel; return !!(it.noSchedule || (rel && rel > V40.today())); };
  const relOf = it => { const c = catOf(it); return c && c.x && c.x.rel ? c.x.rel.split('-').reverse().join('/') : null; };
  // 🔎 v40.12.9: séries em que a conta de episódios do TMDB não bate com a da lista (aparecem no 🩺 Diagnóstico)
  const MMK = 'v40vx-mismatch';
  function noteMismatch(it, got, want) {
    try { const m = JSON.parse(localStorage.getItem(MMK) || '{}'); if (got === want) delete m[it.key]; else m[it.key] = { n: V40.cleanName(it).slice(0, 40), tmdb: got, lista: want }; localStorage.setItem(MMK, JSON.stringify(m)); } catch (e) {}
  }
  V40.vxMismatchTxt = function () {
    let m = {}; try { m = JSON.parse(localStorage.getItem(MMK) || '{}'); } catch (e) {}
    const L = Object.keys(m).map(k => `${m[k].n} (TMDB ${m[k].tmdb} × lista ${m[k].lista})`);
    const at = localStorage.getItem(MMK + '-at');
    return `Séries com episódios diferentes do TMDB: ${L.length}${at ? ' (conferido ' + at.slice(0, 10) + ')' : ' (ainda não conferido)'}${L.length ? '\n  ' + L.join('\n  ') : ''}`;
  };
  // confere todas as séries 1x por semana, devagar, sem atrapalhar (só com a chave do TMDB)
  setTimeout(async () => {
    try {
      if (!key() || window.V40_LIST) return;
      const at = localStorage.getItem(MMK + '-at'); if (at && Date.now() - new Date(at).getTime() < 7 * 864e5) return;
      for (const it of items.filter(i => { const c = catOf(i); return c && c.type === 'tv' && c.x.s != null && !isTrio(i); })) {
        if (!infoOf(it).tmdbId) continue;
        try { await episodesOf(it); } catch (e) {}
        await new Promise(r => setTimeout(r, 400));
      }
      localStorage.setItem(MMK + '-at', new Date().toISOString());
    } catch (e) {}
  }, 25000);
  // episódios do item, alinhados com a contagem da lista (só usa os dados se a conta bater)
  async function episodesOf(it) {
    const c = catOf(it), info = infoOf(it), eps = extractEpsCount(it.text) || 1;
    const base = Array.from({ length: eps }, (_, e) => ({
      name: (info.epNamesPtSel && info.epNamesPtSel[e]) || (info.epNames && info.epNames[e]) || '',
      ov: (info.epSumsPt && info.epSumsPt[e]) || '', ovEn: (info.epSums && info.epSums[e]) || '',
      img: (info.epImgs && info.epImgs[e]) || null, rt: null,
      code: V40.epCodeFor ? V40.epCodeFor(it, e) : null
    }));
    if (!c || c.type !== 'tv' || c.x.s == null || !info.tmdbId || !key()) return base;
    const seasons = Array.isArray(c.x.s) ? c.x.s : [c.x.s];
    let seq = [];
    // ordem do Disney+ diferente do TMDB: episódio extra no começo (ex.: Homem-Aranha 2017 abre com "As Origens", que no TMDB fica nos especiais)
    const pre = PREFIX[it.key];
    if (pre) { const sp = await seasonEps(info.tmdbId, 0); const hit = sp && sp.find(e => pre.match.test(e.name) || pre.match.test(e.ovEn || '')); seq.push(Object.assign({ s: 0, n: 0, name: pre.name, ov: pre.ov, still: null, rt: pre.rt }, hit ? { still: hit.still } : {}, { name: pre.name, ov: pre.ov })); }
    for (const s of seasons) { const l = await seasonEps(info.tmdbId, s); if (!l) return base; seq = seq.concat(l); }
    if (!Array.isArray(c.x.s) && (c.x.from || c.x.to)) seq = seq.filter(e => e.n >= (c.x.from || 1) && e.n <= (c.x.to || 999));
    if (!unreleased(it)) noteMismatch(it, seq.length, eps); else { try { const m = JSON.parse(localStorage.getItem(MMK) || '{}'); delete m[it.key]; localStorage.setItem(MMK, JSON.stringify(m)); } catch (e) {} }
    if (seq.length !== eps) return base;
    return seq.map((e, i) => ({
      name: e.name || base[i].name, ov: e.ov || base[i].ov, ovEn: e.ov ? '' : (e.ovEn || base[i].ovEn),
      img: e.still ? IMG + 'w400' + e.still : base[i].img, rt: e.rt, code: base[i].code || `T${e.s}E${e.n}`,
      s: e.s === 0 ? seasons[0] : e.s
    }));
  }

  // ---------- marcar episódio (mesma regra da janela de episódios) ----------
  function setEp(it, idx, val, eps) {
    if (!Array.isArray(it.epDone)) it.epDone = new Array(eps).fill(false);
    const pd = val ? episodeDateFor(it, idx, eps) : null;
    it.epDone[idx] = val;
    try { if (window.epMarkHook) epMarkHook(it, idx, val, eps, pd); } catch (e) {}
    save();
    if (syncSeriesRatings()) save();
    try { updateDelayCounter(); updateEndBadge(); } catch (e) {}
    try {
      if (!it.done && !it.epDates) {
        const nx = it.epDone.findIndex((v, e) => e < eps && !v);
        if (nx >= 0) {
          const tmr = new Date(); tmr.setDate(tmr.getDate() + 1); const tIso = fmtDateISO(tmr);
          const due = episodeDateFor(it, nx, eps);
          if (due && due > tIso) { it.epFrom = tIso; recomputeSchedule(it.id); showToast('⏩ Você adiantou: os próximos episódios e o resto da lista vieram pra frente'); }
          else if (window.autoAdvanceEps) autoAdvanceEps();
        }
      }
    } catch (e) { console.error(e); }
    try { render(); } catch (e) {}
  }

  // ---------- outras temporadas da mesma série (cada temporada é um item da lista) ----------
  function siblings(it) {
    const c = catOf(it); if (!c || c.type !== 'tv') return [it];
    const first = x => { const cc = catOf(x); const s = cc && cc.x.s; return (Array.isArray(s) ? s[0] : (s || 0)) * 1000 + ((cc && cc.x.from) || 0); };
    const out = items.filter(i => { const cc = catOf(i); return cc && cc.type === 'tv' && cc.en === c.en && !isTrio(i); });
    if (!out.some(i => i.id === it.id)) out.push(it);
    return out.sort((a, b) => first(a) - first(b));
  }
  function seasonLabel(it) {
    const c = catOf(it); if (!c) return V40.cleanName(it);
    const s = c.x.s;
    if (Array.isArray(s)) return `Temporadas ${s[0]}–${s[s.length - 1]}`;
    if (s == null) return V40.cleanName(it);
    return `Temporada ${s}` + (c.x.from || c.x.to ? ` · ep. ${c.x.from || 1}–${c.x.to || '…'}` : '');
  }
  // ---------- página estilo Disney+ ----------
  let cur = null;
  function close() {
    if (!cur) return;
    const ov = cur.ov; cur = null;
    ov.classList.remove('open');
    document.documentElement.style.overflow = '';
    setTimeout(() => ov.remove(), 420);
  }
  function detailsHtml(it) {
    let h = '';
    const orig = V40.modal;
    try { V40.modal = x => { h = x; return document.createElement('div'); }; V40.openInfo(it); } catch (e) { h = ''; } finally { V40.modal = orig; }
    return h;
  }
  function rateHtml(it) {
    const auto = simpleKind(it) === 'serie' && seriesHasEpRatings(it) && seriesFullyWatched(it);
    if (auto) return `<div class="vx-rate"><span>⭐</span><span class="rating-num" title="Média dos episódios">${it.rating || 0}</span><small>média</small></div>`;
    return `<div class="vx-rate"><span>⭐</span><button data-r="-1">▼</button><span class="rating-num" data-edit="1">${it.rating || 0}</span><button data-r="1">▲</button></div>`;
  }
  function headHtml(it, kind) {
    const c = catOf(it), info = infoOf(it);
    const title = info.titlePt || V40.cleanName(it);
    const date = V40.releaseDate ? V40.releaseDate(it) : null;
    const yr = date ? String(date).slice(0, 4) : (c ? c.year : '');
    const eps = extractEpsCount(it.text) || 0;
    const sn = kind === 'movie' ? fmtMin(info.runtime) : [info.seasonName || (c && typeof c.x.s === 'number' ? `Temporada ${c.x.s}` : (c && Array.isArray(c.x.s) ? `Temporadas ${c.x.s[0]}–${c.x.s[c.x.s.length - 1]}` : '')), eps ? `${eps} episódios` : ''].filter(Boolean).join(' · ');
    const meta = [yr, sn,
      (info.genres || []).slice(0, 2).join(', ')].filter(Boolean);
    const ov = info.overview || '';
    const short = ov.length > 260 ? ov.slice(0, 250).replace(/\s+\S*$/, '') + '…' : ov;
    const watchBtn = kind === 'movie'
      ? `<button class="vx-main ${it.done ? 'on' : ''}" data-act="done">${it.done ? '✓ ASSISTIDO' : '＋ MARCAR COMO VISTO'}</button>`
      : `<button class="vx-main ${it.done ? 'on' : ''}" data-act="eps">${it.done ? '✓ SÉRIE VISTA' : '▶ EPISÓDIOS'}</button>`;
    return `<div class="vx-hd">
      <div class="vx-logo-wrap"><h1 class="vx-title">${esc(title)}</h1></div>
      <div class="vx-meta">${meta.map(m => `<span>${esc(m)}</span>`).join('<span>•</span>')}${info.vote ? `<span class="bd">TMDB ${info.vote.toFixed(1)}</span>` : ''}</div>
      <div class="vx-acts">${watchBtn}${rateHtml(it)}${info.trailer ? `<a class="vx-ic" href="https://www.youtube.com/watch?v=${encodeURIComponent(info.trailer.key)}" target="_blank" rel="noopener">🎞️ TRAILER</a>` : ''}</div>
      ${provHtml(it)}
      ${short ? `<p class="vx-ov-p">${esc(short)}</p>` : ''}
    </div>`;
  }
  // 📺 onde assistir (TMDB, Brasil) — saiu da linha da lista e veio pra cá (v40.12.1)
  function provHtml(it) {
    const p = infoOf(it).providers;
    const L = p && p.stream && p.stream.length ? p.stream : null;
    if (!L) { const w = (typeof whereToWatch === 'function') ? whereToWatch(it) : ''; return w ? `<div class="vx-prov"><small>Onde assistir:</small><span class="pv" style="padding-left:12px">📺 ${esc(w)}</span></div>` : ''; }
    const seen = new Set();
    return `<div class="vx-prov"><small>Onde assistir:</small>${L.filter(x => { const n = x.n.replace(/ Standard with Ads| Amazon Channel| with Ads/i, ''); if (seen.has(n)) return false; seen.add(n); return true; }).slice(0, 4).map(x => `<span class="pv">${x.logo ? `<img src="${IMG}w92${x.logo}" alt="">` : ''}${esc(x.n.replace(/ Standard with Ads| with Ads/i, ''))}</span>`).join('')}</div>`;
  }
  function wireHead(it, kind, root) {
    root.querySelectorAll('.vx-rate [data-r]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); adjustRating(it.id, +b.dataset.r); setTimeout(() => refreshHead(it, kind), 80); }));
    const n = root.querySelector('.vx-rate [data-edit]');
    if (n) n.addEventListener('click', ev => {
      ev.stopPropagation(); startRatingEdit(it.id, n);
      const inp = root.querySelector('.vx-rate input');
      if (inp) { const done = () => setTimeout(() => refreshHead(it, kind), 120); inp.addEventListener('blur', done); inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(); }); }
    });
    const m = root.querySelector('.vx-main');
    if (m) m.addEventListener('click', () => {
      if (m.dataset.act === 'eps') { const t = cur && cur.ov.querySelector('.vx-tabs [data-t="eps"]'); if (t) t.click(); const e = cur && cur.ov.querySelector('.vx-eps'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (!confirm(`${it.done ? 'Desmarcar' : 'Marcar como visto'}: "${V40.cleanName(it).slice(0, 50)}"?`)) return;
      toggleDone(it.id, null);
      setTimeout(() => refreshHead(it, kind), 150);
    });
  }
  function refreshHead(it0, kind) {
    if (!cur) return;
    const it = items.find(i => i.id === it0.id) || it0;
    const hero = cur.ov.querySelector('.vx-hero');
    const old = hero && hero.querySelector('.vx-hd'); if (!old) return;
    const logo = old.querySelector('.vx-logo');
    const tmp = document.createElement('div'); tmp.innerHTML = headHtml(it, kind);
    const nh = tmp.firstElementChild;
    if (logo) { const w = nh.querySelector('.vx-logo-wrap'); w.innerHTML = ''; w.appendChild(logo); }
    old.replaceWith(nh); wireHead(it, kind, nh);
  }
  async function loadArt(it, kind) {
    const info = infoOf(it), c = catOf(it);
    if (!cur) return;
    const hero = cur.ov.querySelector('.vx-hero');
    if (info.backdrop) hero.style.backgroundImage = `url(${IMG}w1280${info.backdrop})`;
    else if (info.still) hero.style.backgroundImage = `url(${IMG}w1280${info.still})`;
    if (!info.tmdbId) return;
    const art = await logoOf(info.tmdbKind || (kind === 'movie' ? 'movie' : 'tv'), info.tmdbId);
    if (!cur || cur.it.id !== it.id || !art) return;
    // imagem sem texto mais votada do TMDB (a principal às vezes vem com faixa preta/letreiro)
    if (art.bd && !(c && c.type === 'ep')) hero.style.backgroundImage = `url(${IMG}w1280${art.bd})`;
    if (art.logo && !(c && c.type === 'ep')) {
      const w = hero.querySelector('.vx-logo-wrap');
      if (w) { const img = new Image(); img.className = 'vx-logo'; img.alt = info.titlePt || ''; img.onload = () => { w.innerHTML = ''; w.appendChild(img); }; img.src = IMG + 'w500' + art.logo; }
    }
  }
  async function renderEps(it, box) {
    const eps = extractEpsCount(it.text) || 1;
    const info = infoOf(it), c = catOf(it);
    let last = null;
    // 🔵 próximo episódio (só quando adiantado: não tem episódio do dia nem atrasado)
    const markNext = () => {
      box.querySelectorAll('.vx-eprow.iv-next').forEach(r => r.classList.remove('iv-next'));
      if (box.querySelector('.vx-eprow.iv-today, .vx-eprow.iv-overdue')) return;
      const nx = [...box.querySelectorAll('.vx-eprow')].find(r => { const c = r.querySelector('input[data-ep]'); return c && !c.checked && !r.classList.contains('vx-done'); });
      if (nx) nx.classList.add('iv-next');
    };
    const draw = list => {
      last = list;
      const it2 = items.find(i => i.id === it.id) || it;
      const done = it2.done ? new Array(eps).fill(true) : (it2.epDone || []);
      // 📂 item com várias temporadas (ex.: Homem-Aranha T1 a T3): uma temporada por vez, como no Disney+
      const ss = [...new Set(list.map(e => e.s).filter(x => x != null))];
      const multi = ss.length > 1;
      if (multi && !ss.includes(+box.dataset.season)) {
        const t = todayIso(); let k = list.findIndex((e, i) => !done[i] && episodeDateFor(it2, i, eps) === t);
        if (k < 0) k = list.findIndex((e, i) => !done[i]);
        box.dataset.season = String(list[k < 0 ? 0 : k].s);
      }
      const curS = multi ? +box.dataset.season : null;
      const pos = []; { const cnt = {}; list.forEach((e, i) => { cnt[e.s] = (cnt[e.s] || 0) + 1; pos[i] = cnt[e.s]; }); }
      const fallImg = info.backdrop ? IMG + 'w400' + info.backdrop : (V40.posterUrl ? V40.posterUrl(it2, 'w342') : null);
      const sib = siblings(it2);
      const opts = [].concat(...sib.map(o => o.id === it2.id && multi ? ss.map(x => ({ v: 's:' + x, t: `Temporada ${x}`, sel: x === curS, ok: list.every((e, i) => e.s !== x || done[i]) })) : [{ v: String(o.id), t: seasonLabel(o), sel: o.id === it2.id, ok: o.done }]));
      box.innerHTML = `${opts.length > 1 ? `<select class="vx-sel">${opts.map(o => `<option value="${o.v}" ${o.sel ? 'selected' : ''}>${esc(o.t)}${o.ok ? ' ✓' : ''}</option>`).join('')}</select>` : `<div class="vx-season">${esc(info.seasonName || (c && typeof c.x.s === 'number' ? 'Temporada ' + c.x.s : V40.cleanName(it2)))}</div>`}
        <div class="interleaved-list vx-eps">${list.map((e, i) => {
          if (multi && e.s !== curS) return '';
          const no = multi ? pos[i] : i + 1, code = multi ? `T${e.s}E${pos[i]}` : e.code;
          const d = episodeDateFor(it2, i, eps), ds = d ? d.split('-').reverse().slice(0, 2).join('/') : '', stc = epRowStatusClass(d, !!done[i]);
          const img = e.img || fallImg;
          const ov = e.ov || (e.ovEn ? e.ovEn : '');
          return `<div class="interleaved-row vx-eprow ${done[i] ? 'vx-done' : ''}${stc}">
            <div class="vx-st" ${img ? `style="background-image:url('${img}')"` : ''}>${done[i] ? '<div class="ck">✓</div><div class="bar"></div>' : ''}</div>
            <div class="vx-et"><h5>${no}. ${esc(e.name || (code || 'Episódio ' + no))}</h5>
              ${ov ? `<p>${esc(ov)}${!e.ov && e.ovEn ? ' <span class="vx-note">(em inglês)</span>' : ''}</p>` : ''}
              <div class="ln">${e.rt ? `<span>${fmtMin(e.rt)}</span>` : ''}${code ? `<span class="dt">${esc(code)}</span>` : ''}${ds && !done[i] ? `<span class="dt iv-date">${stc.includes('today') ? 'HOJE' : '📅 ' + ds}</span>` : ''}
                <label><input type="checkbox" data-ep="${i}" ${done[i] ? 'checked' : ''} ${it2.done ? 'disabled' : ''}> Visto</label>
                ${epRateInputHtml(it2, i) ? `<span>⭐ ${epRateInputHtml(it2, i)}</span>` : ''}</div>
            </div></div>`;
        }).join('')}</div>
        ${!key() && !list.some(e => e.name) ? '<p class="vx-note">Com a chave do TMDB (Config ▸ 🌐 Dados de fora) aparecem a capa oficial, o nome e o resumo de cada episódio.</p>' : ''}`;
      box.querySelectorAll('input[type=checkbox][data-ep]').forEach(cb => cb.addEventListener('change', () => {
        const it3 = items.find(i => i.id === it.id) || it;
        setEp(it3, +cb.dataset.ep, cb.checked, eps);
        const row = cb.closest('.vx-eprow'); row.classList.toggle('vx-done', cb.checked);
        const stx = row.querySelector('.vx-st'); stx.innerHTML = cb.checked ? '<div class="ck">✓</div><div class="bar"></div>' : '';
        if (cb.checked) row.classList.remove('iv-today', 'iv-overdue');
        // 27/12 (pedido): as datas dos episódios que faltam atualizam na hora (adiantou → vêm pra frente)
        try {
          const it4 = items.find(i => i.id === it.id) || it;
          box.querySelectorAll('.vx-eprow').forEach(r => {
            const c2 = r.querySelector('input[data-ep]'), sp = r.querySelector('.iv-date'); if (!c2 || !sp) return;
            sp.style.display = c2.checked ? 'none' : '';
            if (c2.checked) return;
            const d2 = episodeDateFor(it4, +c2.dataset.ep, eps); if (!d2) return;
            const st2 = epRowStatusClass(d2, c2.checked);
            r.classList.remove('iv-today', 'iv-overdue'); st2.trim().split(/\s+/).filter(Boolean).forEach(c => r.classList.add(c));
            sp.textContent = st2.includes('today') ? 'HOJE' : '📅 ' + d2.split('-').reverse().slice(0, 2).join('/');
          });
          markNext();
        } catch (e) {}
      }));
      try { wireEpRateInputs(() => items.find(i => i.id === it.id) || it, () => eps); } catch (e) {}
      const sel = box.querySelector('.vx-sel');
      if (sel) sel.addEventListener('change', () => {
        if (sel.value.startsWith('s:')) { box.dataset.season = sel.value.slice(2); draw(last); try { box.scrollIntoView({ block: 'start' }); } catch (e) {} return; }
        const o = items.find(i => String(i.id) === sel.value); if (o) open(o, null, true);
      });
      markNext();
      if (!box.dataset.scrolled) {
        // 27/12 (pedido): adiantado não tem episódio "de hoje" — vai direto pro próximo episódio a ver
        const find = () => box.querySelector('.vx-eprow.iv-today') || box.querySelector('.vx-eprow.iv-overdue') || box.querySelector('.vx-eprow.iv-next') || box.querySelector('.vx-eprow:not(.vx-done)');
        if (find()) {
          box.dataset.scrolled = '1';
          // 27/12: a lista é redesenhada quando chegam nomes/fotos dos episódios — procura o episódio de novo
          // na hora de rolar (o antigo já tinha saído da tela) e repete enquanto a tela termina de carregar;
          // para se você mexer na tela
          const ovEl = box.closest('.vx-ov') || document;
          let moved = false; ['touchstart', 'wheel', 'mousedown'].forEach(ev => ovEl.addEventListener(ev, () => { moved = true; }, { once: true, passive: true }));
          [450, 1100, 2000].forEach((ms, n) => setTimeout(() => { if (moved && n) return; const t = find(); try { t && t.scrollIntoView({ behavior: n ? 'auto' : 'smooth', block: 'center' }); } catch (e) {} }, ms));
        }
      }
    };
    const base = Array.from({ length: eps }, (_, e) => ({ name: '', ov: '', img: null, code: V40.epCodeFor ? V40.epCodeFor(it, e) : null }));
    draw(base);
    try { const list = await episodesOf(it); if (cur && cur.it.id === it.id) draw(list); } catch (e) { console.error(e); }
  }
  function open(it, fromEl, instant) {
    if (cur) { if (instant) { const o = cur.ov; cur = null; o.remove(); } else close(); }
    const c = catOf(it);
    const kind = simpleKind(it) === 'serie' && !(c && c.type === 'ep') ? 'series' : 'movie';
    if (kind === 'series' && isTrio(it)) { try { showInterleavedModal(it); } catch (e) {} return; }
    const ov = document.createElement('div'); ov.className = 'vx-ov'; ov.setAttribute('data-allow13', '');
    const r = fromEl && fromEl.getBoundingClientRect ? fromEl.getBoundingClientRect() : null;
    const ox = r ? r.left + r.width / 2 : innerWidth / 2, oy = r ? r.top + r.height / 2 : innerHeight / 2;
    ov.innerHTML = `<div class="vx-page" style="transform-origin:${ox}px ${oy}px">
      <button class="vx-x" aria-label="Fechar">✕</button>
      <div class="vx-hero">${headHtml(it, kind)}</div>
      <div class="vx-body">
        <div class="vx-tabs">${kind === 'series' ? '<button data-t="eps" class="on">EPISÓDIOS</button>' : '<button data-t="main" class="on">VISÃO GERAL</button>'}<button data-t="det">DETALHES</button></div>
        <div class="vx-pane" data-p="${kind === 'series' ? 'eps' : 'main'}"></div>
        <div class="vx-pane vx-det" data-p="det" hidden></div>
      </div></div>`;
    document.body.appendChild(ov);
    cur = { ov, it };
    document.documentElement.style.overflow = 'hidden';
    if (instant) { ov.classList.add('open'); const pg = ov.querySelector('.vx-page'); pg.style.transition = 'none'; requestAnimationFrame(() => { pg.style.transition = ''; }); }
    else requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('open')));
    ov.querySelector('.vx-x').addEventListener('click', close);
    ov.addEventListener('click', ev => { if (ev.target === ov) close(); });
    wireHead(it, kind, ov.querySelector('.vx-hd'));
    const first = ov.querySelector(`.vx-pane[data-p="${kind === 'series' ? 'eps' : 'main'}"]`);
    if (kind === 'series' && unreleased(it)) first.innerHTML = `<div class="v40-daydone" style="text-align:center">⏳ <b>Ainda não estreou</b>${relOf(it) ? `<br><span class="v40-muted">Estreia no Disney+ em ${relOf(it)} — os episódios aparecem aqui quando saírem.</span>` : ''}</div>`;
    else if (kind === 'series') renderEps(it, first);
    else {
      const info = infoOf(it);
      const ep = c && c.type === 'ep';
      first.innerHTML = `${ep && (info.epTitlePt || info.epTitleEn) ? `<h3 style="margin:0 0 6px">${esc(info.epTitlePt || info.epTitleEn)}</h3>` : ''}
        ${info.overview ? `<p class="vx-ov-p">${esc(info.overview)}</p>` : `<p class="vx-note">Sem sinopse ainda (os dados de fora chegam pelo Config ▸ 🌐 Dados de fora).</p>`}
        ${it.note ? `<p class="vx-note" style="margin-top:12px">📝 ${esc(it.note)}</p>` : ''}`;
    }
    let detDone = false;
    ov.querySelectorAll('.vx-tabs button').forEach(b => b.addEventListener('click', () => {
      ov.querySelectorAll('.vx-tabs button').forEach(x => x.classList.toggle('on', x === b));
      ov.querySelectorAll('.vx-pane').forEach(p => { p.hidden = p.dataset.p !== b.dataset.t; });
      if (b.dataset.t === 'det' && !detDone) { detDone = true; ov.querySelector('.vx-pane[data-p="det"]').innerHTML = detailsHtml(it) || '<p class="vx-note">Sem ficha.</p>'; }
    }));
    loadArt(it, kind);
  }
  V40.openVisual = open;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  // ---------- linha da lista ----------
  const origDecorate = window.v40DecorateRow;
  window.v40DecorateRow = function (row, it, mainCol, actions) {
    if (origDecorate) origDecorate(row, it, mainCol, actions);
    try {
      const c = catOf(it), info = infoOf(it);
      if (simpleKind(it) === 'jogo') return;
      let th = row.querySelector('.v40-thumb');
      // v40.12.1: sem estimativa de duração e sem o "📺 Disney Plus" na linha — os dois ficam na página da capa
      mainCol.querySelectorAll(':scope > .media-info, :scope > .v40-prov').forEach(x => x.remove());
      if (c && c.type === 'ep') {
        // What If…? avulso: linha no formato de episódio do Disney+
        row.classList.add('vx-eprow-item');
        const still = info.still ? IMG + 'w400' + info.still : (info.epImg || null);
        if (still) {
          if (!th) { th = document.createElement('img'); th.className = 'v40-thumb'; th.alt = ''; th.loading = 'lazy'; row.insertBefore(th, mainCol); }
          th.src = still;
        }
        if (th) { th.classList.add('vx-wide'); const n = th.cloneNode(true); th.replaceWith(n); th = n; th.addEventListener('click', ev => { ev.stopPropagation(); open(it, th); }); th.addEventListener('error', () => th.remove()); }
        const txt = mainCol.querySelector('.item-text');
        const nm = info.epTitlePt || info.epTitleEn;
        if (txt && nm) { const d = document.createElement('div'); d.className = 'vx-epname'; d.textContent = `${c.x.e}. ${nm}`; txt.after(d); }
        if (info.overview || info.epSumEn) {
          const s = document.createElement('div'); s.className = 'vx-sum';
          s.textContent = info.overview || info.epSumEn;
          const after = mainCol.querySelector('.vx-epname') || txt;
          if (after) after.after(s); else mainCol.prepend(s);
          if (info.runtime) { const d = document.createElement('div'); d.className = 'vx-dur'; d.textContent = '⏱ ' + fmtMin(info.runtime); s.after(d); }
        }
        return;
      }
      // filme / série: capa maior e clicável (marcar e nota continuam na linha)
      if (th) {
        const big = V40.posterUrl ? V40.posterUrl(it, 'w185') : null;
        const n = th.cloneNode(true); if (big) n.src = big; n.classList.add('vx-big');
        th.replaceWith(n); th = n;
        th.addEventListener('click', ev => { ev.stopPropagation(); open(it, th); });
        th.addEventListener('error', () => th.remove());
      } else if (c) {
        const ph = document.createElement('div'); ph.className = 'vx-ph'; ph.textContent = V40.kindIcon ? V40.kindIcon(it) : '🎬';
        ph.addEventListener('click', ev => { ev.stopPropagation(); open(it, ph); });
        row.insertBefore(ph, mainCol);
      }
      if (unreleased(it) && !it.done) {
        mainCol.querySelectorAll(':scope > .series-pct-line, :scope > .next-ep-line, :scope > .episode-toggle, :scope > .v40-sbar, :scope > .v40-prog2').forEach(x => x.remove());
        if (!mainCol.querySelector('.vx-soon')) { const d = document.createElement('div'); d.className = 'vx-soon vx-dur'; d.textContent = `⏳ Ainda não estreou${relOf(it) ? ' · estreia ' + relOf(it) : ''}`; (mainCol.querySelector('.rating-widget') || mainCol.firstChild).after(d); }
      }
      // "Ver episódios" também abre a página nova (menos o trio intercalado)
      const tb = mainCol.querySelector('.episode-toggle');
      if (tb && !isTrio(it)) {
        const nb = tb.cloneNode(true); nb.textContent = '▶ Episódios';
        nb.addEventListener('click', ev => { ev.stopPropagation(); open(it, row.querySelector('.vx-big,.vx-ph') || nb); });
        tb.replaceWith(nb);
      }
    } catch (e) { console.error(e); }
  };
  try { render(); } catch (e) {}
})();
