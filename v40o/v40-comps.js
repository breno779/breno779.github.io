/* =====================================================================
 * UCM Watchlist — v40.12.8 — 🏟️ visual próprio de cada campeonato (25/12/2026, pedido)
 *
 *  Cada competição ganha cores, uma logo (desenhada aqui, em SVG) e uma faixa grande em cima
 *  com o nome e a temporada/edição — estilo tabela de campeonato de TV. Pontos corridos
 *  (Ranking Geral, Liga de cada temporada, Liga da Balsa, Liga do Infinito, Liga dos Piores)
 *  e mata-matas (Copa do Infinito, Nexus, Recopa, Quântica, Repescagem, Super Mundial…).
 *  Os jogos do mata-mata continuam com o mesmo desenho; muda o resto (faixa, cores, fases).
 *  Funciona por cima do que já é desenhado: acha o cartão pelo título e "veste" ele.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  if (!V40 || (window.V40_MODE !== 'oficial' && window.V40_MODE !== 'beta')) return;

  // ---------- logos (SVG 100×100) ----------
  const shield = (c1, c2, inner) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs><path d="M50 4 L90 18 V48 C90 74 72 90 50 97 C28 90 10 74 10 48 V18 Z" fill="url(#g)" stroke="#fff" stroke-width="4"/>${inner}</svg>`;
  const disc = (c1, c2, inner) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></radialGradient></defs><circle cx="50" cy="50" r="45" fill="url(#g)" stroke="#fff" stroke-width="4"/>${inner}</svg>`;
  const LOGO = {
    rg: () => shield('#5a3a00', '#f2b632', `<path d="M26 70 L40 56 L52 63 L74 36" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M64 33 L76 33 L76 45" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 14 l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff"/>`),
    liga: (h) => shield(`hsl(${h},70%,18%)`, `hsl(${h},75%,45%)`, `<circle cx="50" cy="50" r="22" fill="none" stroke="#fff" stroke-width="5"/><path d="M50 28 L56 42 L50 47 L44 42 Z M72 50 L58 56 L53 50 L58 44 Z M50 72 L44 58 L50 53 L56 58 Z M28 50 L42 44 L47 50 L42 56 Z" fill="#fff"/><circle cx="50" cy="50" r="5" fill="#fff"/>`),
    inf: () => disc('#2a0f4d', '#8b3fe0', `<path d="M50 18 L76 33 V67 L50 82 L24 67 V33 Z" fill="none" stroke="#f2c14e" stroke-width="5"/>${['#e63946', '#f4a261', '#ffd60a', '#2a9d8f', '#3a86ff', '#9b5de5'].map((c, i) => { const a = i * Math.PI / 3 - Math.PI / 2; return `<circle cx="${50 + 17 * Math.cos(a)}" cy="${50 + 17 * Math.sin(a)}" r="6.5" fill="${c}" stroke="#fff" stroke-width="1.5"/>`; }).join('')}<circle cx="50" cy="50" r="6" fill="#fff"/>`),
    nex: () => disc('#06264d', '#1fa3ff', `<circle cx="50" cy="50" r="22" fill="none" stroke="#fff" stroke-width="4"/><ellipse cx="50" cy="50" rx="10" ry="22" fill="none" stroke="#fff" stroke-width="3"/><path d="M28 50 H72" stroke="#fff" stroke-width="3"/><ellipse cx="50" cy="50" rx="36" ry="12" fill="none" stroke="#9ef0ff" stroke-width="3" transform="rotate(-25 50 50)"/>`),
    rc: () => disc('#5c1406', '#ff6b2b', `<path d="M30 46 A21 21 0 0 1 68 38" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M64 26 L70 40 L56 42" fill="#fff"/><path d="M70 54 A21 21 0 0 1 32 62" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M36 74 L30 60 L44 58" fill="#fff"/>`),
    cb: () => disc('#3d0a3f', '#e83fd8', `<ellipse cx="50" cy="50" rx="34" ry="12" fill="none" stroke="#7ff6ff" stroke-width="3.5"/><ellipse cx="50" cy="50" rx="34" ry="12" fill="none" stroke="#7ff6ff" stroke-width="3.5" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="34" ry="12" fill="none" stroke="#7ff6ff" stroke-width="3.5" transform="rotate(-60 50 50)"/><path d="M53 30 L42 52 H51 L46 70 L60 45 H51 Z" fill="#fff"/>`),
    sb: () => shield('#0b2e33', '#2a8f8f', `<path d="M20 66 q8 -6 15 0 t15 0 t15 0 t15 0" fill="none" stroke="#9ef0e8" stroke-width="4"/><path d="M24 58 H76 L70 66 H30 Z" fill="#c27a3a" stroke="#fff" stroke-width="2"/><rect x="30" y="26" width="16" height="22" rx="8" fill="none" stroke="#fff" stroke-width="5"/><rect x="42" y="30" width="16" height="22" rx="8" fill="none" stroke="#d7d7d7" stroke-width="5"/><rect x="54" y="26" width="16" height="22" rx="8" fill="none" stroke="#fff" stroke-width="5"/>`),
    sbp: () => disc('#5a2a00', '#ff9a1f', `<circle cx="50" cy="50" r="24" fill="none" stroke="#fff" stroke-width="12"/><circle cx="50" cy="50" r="24" fill="none" stroke="#e63946" stroke-width="12" stroke-dasharray="18.8 18.8"/><circle cx="50" cy="50" r="10" fill="#5a2a00"/>`),
    mun: () => disc('#06301a', '#2ecc71', `<path d="M50 50 m0 -4 a4 4 0 1 1 -4 4 a8 8 0 1 1 8 8 a12 12 0 1 1 -12 -12 a16 16 0 1 1 16 16 a20 20 0 1 1 -20 -20 a24 24 0 1 1 24 24" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>`),
    pio: () => shield('#1a1a1a', '#6b6b6b', `<circle cx="50" cy="44" r="20" fill="#fff"/><rect x="38" y="56" width="24" height="14" rx="3" fill="#fff"/><circle cx="42" cy="44" r="6" fill="#1a1a1a"/><circle cx="58" cy="44" r="6" fill="#1a1a1a"/><path d="M46 62 V70 M50 62 V70 M54 62 V70" stroke="#1a1a1a" stroke-width="2"/>`),
    linf: () => shield('#1b0a2e', '#6a2fd1', `<path d="M30 50 C30 38 44 38 50 50 C56 62 70 62 70 50 C70 38 56 38 50 50 C44 62 30 62 30 50 Z" fill="none" stroke="#f2c14e" stroke-width="6"/><path d="M50 14 l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#f2c14e"/>`),
    x: (h) => disc(`hsl(${h},65%,16%)`, `hsl(${h},75%,48%)`, `<path d="M36 28 H64 V40 C64 52 57 58 50 58 C43 58 36 52 36 40 Z" fill="#fff"/><path d="M36 32 H26 C26 44 32 48 38 48 M64 32 H74 C74 44 68 48 62 48" fill="none" stroke="#fff" stroke-width="4"/><rect x="46" y="58" width="8" height="10" fill="#fff"/><rect x="38" y="68" width="24" height="6" rx="2" fill="#fff"/>`)
  };
  // ---------- campeonatos ----------
  // c1 escuro · c2 cor principal · c3 destaque (texto do selo)
  const COMPS = [
    { id: 'rg', re: /^\S*\s*📈?\s*Ranking Geral/, t: 'RANKING GERAL', c: ['#1b1300', '#c98a12', '#ffd36b'], sub: () => window.V40_LIST ? 'DOOMSDAY' : 'GUERRAS SECRETAS', table: true },
    { id: 'liga', re: /(Tabela da|Liga) T(\d+)$/, t: 'LIGA', sub: m => `TEMPORADA ${m[2]}`, hue: m => (140 + (+m[2]) * 47) % 360, table: m => /Tabela/.test(m[1]) },
    { id: 'sbp', re: /Repescagem da Balsa/, t: 'REPESCAGEM DA BALSA', c: ['#2e1600', '#e8811a', '#ffd08a'] },
    { id: 'sb', re: /Liga da Balsa/, t: 'LIGA DA BALSA', c: ['#062326', '#1f8a8a', '#9ef0e8'] },
    { id: 'inf', re: /Copa do Infinito/, t: 'COPA DO INFINITO', c: ['#1b0838', '#7b2fd6', '#f2c14e'] },
    { id: 'nex', re: /Copa Nexus/, t: 'COPA NEXUS', c: ['#041c38', '#1683e8', '#9ef0ff'] },
    { id: 'rc', re: /Recopa/, t: 'RECOPA', c: ['#3a0c03', '#e8531f', '#ffc49b'] },
    { id: 'cb', re: /Copa Quântica/, t: 'COPA QUÂNTICA', c: ['#2a052c', '#c42fc0', '#7ff6ff'] },
    { id: 'mun', re: /Super Mundial/, t: 'SUPER MUNDIAL', c: ['#04230f', '#1fa35a', '#b6ffd3'], sub: () => 'DO MULTIVERSO' },
    { id: 'pio', re: /Liga dos Piores/, t: 'LIGA DOS PIORES', c: ['#111', '#555', '#ff6b6b'] },
    { id: 'linf', re: /^📋 Classificação$/, t: 'LIGA DO INFINITO', c: ['#150726', '#5a25b8', '#f2c14e'], sub: () => 'DOOMSDAY', table: true }
  ];
  const EXTRA = /^(🦹|🦸|🎨|🏆|📼|🌍|😈|📺|🎬|🏁|👯|🕸️|🎁)\s+(Copa|Liga|Supercopa|Animada|Netflix|Mata-mata)/;
  const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.codePointAt(0)) % 360; return h; };
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

  const css = `
  .vxc-banner{position:relative;overflow:hidden;border-radius:16px;padding:16px 18px;margin:-2px -2px 12px;background:linear-gradient(120deg,var(--c1) 0%,var(--c2) 100%);display:flex;align-items:center;gap:16px;box-shadow:0 10px 26px rgba(0,0,0,.35);color:#fff}
  .vxc-banner::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.07) 0 12px,transparent 12px 30px);pointer-events:none}
  .vxc-banner::after{content:'';position:absolute;right:-40px;top:-40px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,var(--c3) 0%,transparent 65%);opacity:.35;pointer-events:none}
  .vxc-logo{position:relative;z-index:1;width:78px;height:78px;flex:0 0 auto;filter:drop-shadow(0 4px 8px rgba(0,0,0,.45))}
  .vxc-logo svg{width:100%;height:100%}
  .vxc-txt{position:relative;z-index:1;min-width:0}
  .vxc-t{font-family:'Bangers',cursive;font-size:clamp(1.7rem,4.6vw,2.7rem);letter-spacing:1.5px;line-height:.95;text-shadow:0 3px 0 rgba(0,0,0,.35)}
  .vxc-s{display:inline-block;margin-top:7px;background:var(--c3);color:var(--c1);font-weight:800;letter-spacing:2px;font-size:.74rem;padding:3px 11px;border-radius:20px}
  .vxc-e{display:inline-block;margin:7px 0 0 6px;border:1px solid rgba(255,255,255,.5);font-weight:700;letter-spacing:1.5px;font-size:.7rem;padding:2px 9px;border-radius:20px}
  .stat-card.vxc{border:1px solid color-mix(in srgb,var(--c2) 45%,transparent) !important;background:linear-gradient(180deg,color-mix(in srgb,var(--c1) 55%,#14151c) 0%,#14151c 260px) !important}
  .stat-card.vxc > h4{color:var(--c3)}
  .vxc .v40-l4row.head{background:linear-gradient(90deg,var(--c2),color-mix(in srgb,var(--c2) 55%,var(--c1)));color:#fff;border-radius:9px;font-weight:800;letter-spacing:1px}
  .vxc .v40-l4row.head span{color:#fff !important;opacity:1}
  /* 🎨 v40.12.8: linhas da tabela com a cor do campeonato (antes eram 2 pretos intercalados) */
  .vxc .v40-l4row:not(.head){border-top:none !important;margin:4px 0;border-radius:10px;padding:7px 6px;background:linear-gradient(90deg,color-mix(in srgb,var(--c2) 30%,#171821) 0%,color-mix(in srgb,var(--c2) 12%,#171821) 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
  .vxc .v40-l4row:not(.head):nth-child(odd){background:linear-gradient(90deg,color-mix(in srgb,var(--c2) 20%,#14151c) 0%,color-mix(in srgb,var(--c2) 7%,#14151c) 100%)}
  .vxc .v40-l4row:not(.head) > span:not(.lname):not(.lpos):not(.lpts){color:#d9dcea}
  .vxc .v40-l4row:not(.head) .lname{color:#fff;font-weight:600}
  .vxc .v40-l4row:not(.head) .lpos{display:inline-flex;align-items:center;justify-content:center;min-width:2.1em;height:1.9em;padding:0 4px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff !important;font-size:.72rem;font-weight:800;text-align:center !important;white-space:nowrap;letter-spacing:-.02em}
  .vxc .v40-l4row:not(.head) .lpts{justify-self:center;background:color-mix(in srgb,var(--c2) 75%,#000);color:var(--c3) !important;border-radius:8px;padding:2px 7px;font-weight:900;min-width:2.2em}
  .vxc .v40-l4row.v40-q,.vxc .v40-l4row.top1{box-shadow:inset 4px 0 0 #22c55e !important}
  .vxc .v40-l4row.v40-q .lpos,.vxc .v40-l4row.top1 .lpos{background:#16a34a}
  .vxc .v40-l4row.v40-nx,.vxc .v40-l4row.rkq{box-shadow:inset 4px 0 0 #3b82f6 !important}
  .vxc .v40-l4row.v40-nx .lpos,.vxc .v40-l4row.rkq .lpos{background:#2563eb}
  .vxc .v40-l4row.v40-z,.vxc .v40-l4row.rebaixa{box-shadow:inset 4px 0 0 #ef4444 !important;opacity:1}
  .vxc .v40-l4row.v40-z .lpos,.vxc .v40-l4row.rebaixa .lpos{background:#dc2626}
  .vxc .v40-l4row.v40-po{box-shadow:inset 4px 0 0 #f59e0b !important}
  .vxc .v40-l4row.v40-po .lpos{background:#d97706}
  .vxc .v40-l4row.lib .lpos{background:#b8860b}
  .vxc .v40-l4row.lib::before,.vxc .v40-l4row.top1::before,.vxc .v40-l4row.rkq::before{display:none}
  .vxc .v40-l4row:not(.head):hover{filter:brightness(1.15)}
  .vxc .v40-ko-rname,.vxc .bk-ph{background:linear-gradient(90deg,var(--c2),var(--c1));color:#fff !important;border-radius:8px;padding:3px 10px;letter-spacing:1px}
  .vxc .v40-ko-m{border-color:color-mix(in srgb,var(--c2) 55%,transparent)}
  .vxc .v40-primary{background:var(--c2);border-color:var(--c2)}
  .vxc .v40-daydone{border-color:color-mix(in srgb,var(--c2) 60%,transparent)}
  @media (max-width:600px){.vxc-logo{width:60px;height:60px}}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function detect(text, inside) {
    for (const c of COMPS) {
      const m = text.match(c.re);
      if (!m) continue;
      if (c.id === 'linf' && (!window.V40_LIST || inside)) continue;
      return { c, m };
    }
    const x = text.match(EXTRA);
    if (x) return { c: { id: 'x', t: text.replace(/^\S+\s+/, '').replace(/\s*·.*$/, '').toUpperCase() }, m: x };
    return null;
  }
  function vars(c, m, text) {
    let col = c.c;
    if (!col) { const h = c.hue ? c.hue(m) : hash(text); col = [hsl(h, 65, 14), hsl(h, 72, 42), hsl((h + 40) % 360, 90, 78)]; }
    return { col, h: c.hue ? c.hue(m) : hash(text) };
  }
  function banner(c, m, text, col, h) {
    const sub = c.sub ? c.sub(m) : ((text.match(/\bT(\d+)\b/) || [])[1] ? `TEMPORADA ${text.match(/\bT(\d+)\b/)[1]}` : '');
    const ed = (text.match(/edição (\d+)/i) || [])[1];
    const logo = (LOGO[c.id] || LOGO.x)(h);
    const el = document.createElement('div');
    el.className = 'vxc-banner';
    el.innerHTML = `<div class="vxc-logo">${logo.replace(/id="g"/g, `id="g${c.id}${h}"`).replace(/url\(#g\)/g, `url(#g${c.id}${h})`)}</div><div class="vxc-txt"><div class="vxc-t">${V40.esc ? V40.esc(c.t) : c.t}</div>${sub ? `<span class="vxc-s">${sub}</span>` : ''}${ed ? `<span class="vxc-e">EDIÇÃO ${ed}</span>` : ''}</div>`;
    return el;
  }
  function paint(card, col) { card.classList.add('vxc'); card.style.setProperty('--c1', col[0]); card.style.setProperty('--c2', col[1]); card.style.setProperty('--c3', col[2]); }

  function scan() {
    const parents = new Set();
    document.querySelectorAll('.stat-card > h4:first-child').forEach(h => { if (h.parentElement && h.parentElement.parentElement) parents.add(h.parentElement.parentElement); });
    parents.forEach(par => {
      let cur = null;
      Array.from(par.children).forEach(card => {
        if (!card.classList || !card.classList.contains('stat-card')) return;
        const h = card.querySelector(':scope > h4:first-child, :scope > .vxc-banner:first-child');
        const text = h && h.tagName === 'H4' ? h.textContent.replace(/\s+/g, ' ').trim() : (card.dataset.vxcText || '');
        const d = text ? detect(text.replace(/\s*·\s*edição.*$/i, '').trim(), !!cur) : null;
        if (d) {
          const { col, h: hue } = vars(d.c, d.m, text);
          cur = { col };
          paint(card, col);
          const isTable = typeof d.c.table === 'function' ? d.c.table(d.m) : d.c.table;
          const wantBanner = isTable || !('table' in d.c) || d.c.id === 'x';
          if (wantBanner && h && h.tagName === 'H4' && !card.dataset.vxc) {
            card.dataset.vxc = '1'; card.dataset.vxcText = text;
            h.replaceWith(banner(d.c, d.m, text, col, hue));
          }
        } else if (cur && h && !/Temporadas|Estante|Copas extras|Galeria/.test(text)) paint(card, cur.col);
        else if (h && /Temporadas|Estante|Copas extras/.test(text)) cur = null;
      });
    });
  }
  let raf = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { scan(); } catch (e) { console.error(e); } }); };
  const start = () => {
    if (!document.body) return setTimeout(start, 50);
    kick();
    new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length)) kick(); }).observe(document.body, { childList: true, subtree: true });
  };
  start();
  V40.compThemeScan = scan;
})();
