/* =====================================================================
 * UCM Watchlist — v40.8.27 — ⚽ Partida (plano da v40.8.30, fase 4)
 *  11 cartões (vermelho = suspenso no jogo seguinte)   12 lesões (opcional, desligado)
 *  13 nota de cada jogador + ⭐ craque do jogo          18 hat-trick/poker (na ficha)
 *  22 técnico · 23 mando de campo · 24 estádio e clima · 25 pênaltis cobrança a cobrança
 *  61 capitão (C) · 62 substituições · 63 gol contra · 64 pênalti no jogo (e defesa do goleiro)
 *  65 moral (forma nos últimos 5 jogos mexe um pouco na força)
 *  71/72 ⚽ próximo gol e 8× no "ver o jogo" · 73 escudo · 74 cores do time
 *  75 estatísticas (posse, finalizações, escanteios) · 116 minuto a minuto escrito
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const LIST = window.V40_LIST || 'oficial';
  const STADS = ['Estádio de Asgard', 'Arena de Wakanda', 'Torre dos Vingadores (Nova York)', 'Grande Arena de Sakaar', 'Estádio de Xandar', 'Lugar Nenhum', 'Sanctum Sanctorum', 'Base da S.H.I.E.L.D.', 'Mansão X', "Hell's Kitchen", 'Queens', 'Kamar-Taj', 'Titã', 'Vormir', 'TVA (fora do tempo)', 'Nova Asgard', 'Mundo Quântico'];
  const WX = ['☀️ sol', '🌤 nublado', '🌧 chuva', '⛈ tempestade', '🌙 à noite', '❄️ frio', '💨 ventania'];
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  const poisson = (l, r) => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  const force = x => (typeof x === 'number' && x > 0 ? x : 7);

  // ---------- 74 🎨 cores do time · 73 🛡 escudo ----------
  const hash = s => { let h = 0; for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) >>> 0; return h; };
  V40.teamColors = function (nm, avoid) {
    let h = hash(nm) % 360;
    if (avoid != null && Math.min(Math.abs(h - avoid), 360 - Math.abs(h - avoid)) < 50) h = (h + 160) % 360;
    return { h, main: `hsl(${h},68%,44%)`, gk: `hsl(${(h + 40) % 360},75%,62%)`, trim: `hsl(${h},80%,85%)` };
  };
  V40.crestHtml = function (T, avoid) {
    const c = V40.teamColors(T.name, avoid);
    const ini = String(T.name || '?').replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ').trim().split(/\s+/).filter(w => w.length > 2 || /\d/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
    return `<span class="v40-crest" style="background:${c.main};border-color:${c.trim}">${ini}</span>`;
  };

  // ---------- 65 moral (forma) ----------
  const SIMK = 'v40fut-sims-' + LIST;
  // ⚡ v40.8.35: forma calculada 1x pra todos os times (antes relia o arquivo de jogos a cada time)
  let formIdx = null, formVer = -1, formAt = 0;
  function formIndex() {
    if (formIdx && formVer === V40.futSimsVer && Date.now() - formAt < 5000) return formIdx;
    const all = V40.futSimsAll ? V40.futSimsAll() : {};
    formIdx = {};
    Object.values(all).forEach(g => { if (!g || !g.s) return; [g.a, g.b].forEach(p => { if (p) (formIdx[p] = formIdx[p] || []).push(g); }); });
    formVer = V40.futSimsVer; formAt = Date.now();
    return formIdx;
  }
  V40.futForm = function (pid) {
    if (!pid) return { adj: 0, last: [] };
    const games = (formIndex()[pid] || []).slice().sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 5);
    const last = games.map(g => { const me = g.a === pid ? 'a' : 'b'; return g.s.w === 'd' ? 'E' : (g.s.w === me ? 'V' : 'D'); });
    if (!last.length) return { adj: 0, last };
    const pts = last.reduce((s, x) => s + (x === 'V' ? 3 : x === 'E' ? 1 : 0), 0) / last.length;
    return { adj: Math.round(((pts - 1.5) / 1.5) * 0.3 * 100) / 100, last };
  };
  const str0 = V40.teamStrength;
  V40.teamStrength = function (t) {
    const r = str0.apply(this, arguments);
    if (r == null || !t || !t.pid) return r;
    // 🚀 boost por franquia (19/12/2026): Vingadores (filmes) +10%, Homem-Aranha (filmes e séries, Aranhaverso) +10%,
    // Quarteto Fantástico (filmes, menos o de 2015) +5% — vale dos próximos jogos em diante
    return Math.max(1, Math.min(12, (r + V40.futForm(t.pid).adj) * (1 + V40.teamBoost(t) - (V40.teamFatigue ? V40.teamFatigue(t) : 0))));
  };
  V40.teamBoost = function (t) {
    if (!t) return 0;
    const nm = String(t.name || t.base || ''), serie = t.kind === 'serie', txt = (t.units || []).map(u => (u.it && u.it.text) || '').join(' ');
    if (/One-Shot/i.test(nm)) return 0;
    if (/Homem-Aranha|Aranhaverso|Spider-?Man|Spider-Noir/i.test(nm)) return 0.10;
    if (!serie && /Vingadores/.test(nm) && !/Thunderbolts|Novos Vingadores/.test(nm)) return 0.10;
    // 19/12/2026 (pedido): os 6 Vingadores originais — filmes do Hulk, Thor, Homem de Ferro, Capitão América e
    // Viúva Negra, e a série do Gavião Arqueiro: +10%
    if (!serie && /Viúva Negra/.test(nm)) return 0.05;   // 24/12/2026 (pedido): Viúva Negra cai pra +5%
    if (!serie && /Hulk|Thor|Homem de Ferro|Capitão América/.test(nm)) return 0.10;
    if (serie && /Gavião Arqueiro/.test(nm)) return 0.10;
    if (!serie && /Quarteto Fantástico/.test(nm) && !/2015/.test(nm + ' ' + txt)) return 0.05;
    // 24/12/2026 (pedido): Guardiões da Galáxia +5% · X-Men +2% (filmes e séries com "X-Men" no nome)
    if (/Guardiões da Galáxia/.test(nm)) return 0.05;
    // 24/12/2026 (pedido): filmes solo de Deadpool e Wolverine (inclui X-Men Origens: Wolverine e Logan) +3%
    if (!serie && /Deadpool|Wolverine|Logan/.test(nm)) return 0.03;   // inclui o jogo Marvel's Wolverine (24/12/2026)
    if (/X-Men/.test(nm)) return 0.02;
    return 0;
  };

  // ---------- suspensões (vermelho) e lesões ----------
  const SUSK = 'v40fut-susp-' + LIST;
  const susGet = () => { try { return JSON.parse(localStorage.getItem(SUSK) || '{}') || {}; } catch (e) { return {}; } };
  const susSet = m => { try { localStorage.setItem(SUSK, JSON.stringify(m)); } catch (e) {} };
  V40.injuriesOn = () => V40.get('fut-lesoes', false) === true;
  const lineup0 = V40.futLineup;
  V40.futLineup = function (teamId, pool) {
    const m = susGet(), out = m[teamId] || {};
    const banned = Object.keys(out).filter(n => out[n] && out[n].g > 0);
    const res = lineup0.call(this, teamId, (pool || []).filter(n => !banned.includes(n)));
    if (banned.length) { banned.forEach(n => { out[n].g--; if (out[n].g <= 0) delete out[n]; }); m[teamId] = out; susSet(m); }
    return res;
  };
  // guarda o contexto (ids e reservas) do próximo jogo
  const prep0 = V40.futPrepare;
  V40.futPrepare = async function (idA, descA, idB, descB) {
    const res = await prep0.apply(this, arguments);
    let pa = [], pb = [];
    try { pa = (V40.futCast && descA) ? await Promise.race([V40.futCast(descA).catch(() => []), new Promise(r => setTimeout(() => r([]), 800))]) : []; } catch (e) {}
    try { pb = (V40.futCast && descB) ? await Promise.race([V40.futCast(descB).catch(() => []), new Promise(r => setTimeout(() => r([]), 800))]) : []; } catch (e) {}
    const [la, lb] = res || [[], []];
    window.__futCtx = { idA, idB, benchA: (pa || []).filter(n => !la.includes(n)).slice(0, 7), benchB: (pb || []).filter(n => !lb.includes(n)).slice(0, 7) };
    return res;
  };

  // ---------- enriquece a simulação ----------
  V40.futEnrich = function (s, ctx, r) {
    r = r || Math.random;
    const la = s.la || [], lb = s.lb || [];
    s.stad = pick(STADS, r); s.wx = pick(WX, r);
    if (la.length) s.cap = [la[0], lb[0] || null];
    const bench = { a: (ctx && ctx.benchA) || [], b: (ctx && ctx.benchB) || [] };
    s.coach = [bench.a[bench.a.length - 1] || null, bench.b[bench.b.length - 1] || null];
    if (s.coach[0]) bench.a = bench.a.slice(0, -1);
    if (s.coach[1]) bench.b = bench.b.slice(0, -1);
    const L = sd => (sd === 'a' ? la : lb), other = sd => (sd === 'a' ? 'b' : 'a');
    // 63 gol contra · 64 pênalti
    (s.ev || []).forEach(e => {
      const opp = L(other(e[1])).slice(1);
      if (opp.length && r() < 0.04) { e[2] = pick(opp, r); e[3] = ''; e[4] = 'og'; }
      else if (r() < 0.09) { e[3] = ''; e[4] = 'p'; }
    });
    s.miss = [];
    ['a', 'b'].forEach(sd => { if (L(sd).length > 1 && L(other(sd)).length && r() < 0.07) s.miss.push([5 + Math.floor(r() * 84), sd, L(sd)[1 + Math.floor(r() * Math.min(3, L(sd).length - 1))], L(other(sd))[0]]); });
    // 11 cartões
    s.cards = [];
    const goalsAfter = (sd, n, m) => (s.ev || []).some(e => e[1] === sd && e[4] !== 'og' && e[2] === n && e[0] > m) || (s.ev || []).some(e => e[1] === sd && e[3] === n && e[0] > m);
    ['a', 'b'].forEach(sd => {
      const pl = L(sd).slice(1);
      if (!pl.length) return;
      const ny = Math.min(4, poisson(1.5, r));
      for (let i = 0; i < ny; i++) s.cards.push([3 + Math.floor(r() * 87), sd, pick(pl, r), 'y']);
      if (r() < 0.06) {
        const m = 55 + Math.floor(r() * 34);
        const cand = pl.filter(n => !goalsAfter(sd, n, m));
        if (cand.length) s.cards.push([m, sd, pick(cand, r), 'r']);
      }
    });
    s.cards.sort((x, y) => x[0] - y[0]);
    // 62 substituições (e 12 lesões, se ligado)
    s.subs = []; s.inj = [];
    ['a', 'b'].forEach(sd => {
      const bn = bench[sd].slice();
      const reds = s.cards.filter(c => c[1] === sd && c[3] === 'r').map(c => c[2]);
      const can = L(sd).slice(1).filter(n => !reds.includes(n) && !(s.cap && s.cap.includes(n)));
      if (V40.injuriesOn() && can.length && r() < 0.05) {
        const n = pick(can, r), m = 10 + Math.floor(r() * 70);
        s.inj.push([m, sd, n]);
        if (bn.length) { s.subs.push([m, sd, n, bn.shift()]); can.splice(can.indexOf(n), 1); }
      }
      const k = Math.min(3 - s.subs.filter(x => x[1] === sd).length, bn.length, can.length);
      for (let i = 0; i < k; i++) {
        const out = can.splice(Math.floor(r() * can.length), 1)[0];
        s.subs.push([55 + Math.floor(r() * 31), sd, out, bn.shift()]);
      }
    });
    s.subs.sort((x, y) => x[0] - y[0]);
    s.subs.forEach(([m, sd, out, inn]) => (s.ev || []).forEach(e => { if (e[1] === sd && e[0] > m) { if (e[2] === out && e[4] !== 'og') e[2] = inn; if (e[3] === out) e[3] = inn; } }));
    // 75 estatísticas
    const ra = force(s.ra), rb = force(s.rb);
    const pa = Math.max(28, Math.min(72, Math.round(50 + (ra - rb) * 4 + (r() - 0.5) * 12)));
    const sa = s.ga + poisson(Math.max(2, 7 + (ra - rb)), r), sb = s.gb + poisson(Math.max(2, 7 + (rb - ra)), r);
    s.st = { pa, sa, sb, ta: Math.min(sa, s.ga + poisson(2.5, r)), tb: Math.min(sb, s.gb + poisson(2.5, r)), ca: poisson(4.5, r), cb: poisson(4.5, r) };
    // 13 notas dos jogadores + craque do jogo
    s.pr = { a: {}, b: {} };
    const res = sd => (s.w === 'd' ? 0 : (s.w === sd ? 0.3 : -0.3));
    ['a', 'b'].forEach(sd => {
      const conc = sd === 'a' ? s.gb : s.ga;
      const roster = L(sd).concat(s.subs.filter(x => x[1] === sd).map(x => x[3]));
      roster.forEach((n, i) => {
        if (!n) return;
        let v = (i >= L(sd).length ? 6.0 : 6.2) + (r() - 0.5) * 1.2 + res(sd);
        (s.ev || []).forEach(e => { if (e[1] === sd && e[2] === n && e[4] !== 'og') v += 1.0; if (e[1] === sd && e[3] === n) v += 0.6; if (e[1] !== sd && e[2] === n && e[4] === 'og') v -= 1.0; });
        s.cards.forEach(c => { if (c[1] === sd && c[2] === n) v -= c[3] === 'r' ? 1.5 : 0.3; });
        if (i === 0) { v += conc === 0 ? 1.0 : -0.3 * conc; v += 0.8 * s.miss.filter(x => x[1] !== sd).length; }
        s.miss.forEach(x => { if (x[1] === sd && x[2] === n) v -= 0.7; });
        s.pr[sd][n] = Math.round(Math.max(3, Math.min(10, v)) * 10) / 10;
      });
    });
    let best = null;
    ['a', 'b'].forEach(sd => Object.keys(s.pr[sd]).forEach(n => { if (!best || s.pr[sd][n] > best[2]) best = [sd, n, s.pr[sd][n]]; }));
    if (best) s.motm = best;
    // 25 pênaltis cobrança a cobrança
    if (s.pen) {
      const n = Math.max(5, s.pen[0], s.pen[1]);
      const seq = [];
      ['a', 'b'].forEach((sd, k) => {
        const tk = L(sd).length > 1 ? L(sd).slice(1) : [L(sd)[0] || '?'];
        const hits = new Array(n).fill(false);
        const idx = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5).slice(0, s.pen[k]);
        idx.forEach(i => { hits[i] = true; });
        hits.forEach((h, i) => seq.push([i, sd, tk[i % tk.length], h]));
      });
      s.penSeq = seq.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1));
    }
    // 11 vermelho → suspenso no próximo jogo do time · 12 lesão → 1–2 jogos
    if (ctx) {
      const m = susGet();
      const add = (sd, n, g, why) => { const id = sd === 'a' ? ctx.idA : ctx.idB; if (!id || !n) return; m[id] = m[id] || {}; m[id][n] = { g, why }; };
      s.cards.filter(c => c[3] === 'r').forEach(c => add(c[1], c[2], 1, 'vermelho'));
      s.inj.forEach(x => add(x[1], x[2], 1 + Math.floor(r() * 2), 'lesão'));
      susSet(m);
    }
    if (s.ev) V40.futFillAssists && V40.futFillAssists(s, r);
    return s;
  };
  const sim0 = V40.futSim;
  V40.futSim = function (ra, rb, ko, lineA, lineB) {
    const ctx = window.__futCtx; window.__futCtx = null;
    const home = !ko;
    const s = sim0.call(this, home ? force(ra) + 0.25 : ra, rb, ko, lineA, lineB);
    if (home) { s.ra = Math.round((s.ra - 0.25) * 100) / 100; s.home = 'a'; }
    try { V40.futEnrich(s, ctx, Math.random); } catch (e) { console.error(e); }
    return s;
  };

  // ---------- placar: tudo que aconteceu ----------
  V40.futBoardExtra = function (s, A, B) {
    if (!s) return '';
    const nm = sd => (sd === 'a' ? A : B).name;
    const colA = V40.teamColors(A.name), out = [];
    out.push(`<div class="v40-fut-meta">${V40.crestHtml(A)} ${s.stad ? `🏟 ${V40.esc(s.stad)}` : ''}${s.wx ? ` · ${s.wx}` : ''}${s.home ? ` · 🏠 mando: ${V40.esc(nm(s.home))}` : ''} ${V40.crestHtml(B, colA.h)}</div>`);
    if (s.motm) out.push(`<div class="v40-fut-motm">⭐ Craque do jogo: <b>${V40.esc(s.motm[1])}</b> (${V40.esc(nm(s.motm[0]))}) · nota ${s.motm[2]}</div>`);
    if (s.st) {
      const bar = (l, a, b, pct) => `<div class="v40-fut-stat"><b>${a}${pct ? '%' : ''}</b><span>${l}</span><b>${b}${pct ? '%' : ''}</b><div class="bar"><i style="width:${(a / Math.max(1, a + b)) * 100}%"></i></div></div>`;
      out.push(`<details class="v40-fut-lu"><summary>📊 Estatísticas</summary>${bar('Posse de bola', s.st.pa, 100 - s.st.pa, true)}${bar('Finalizações', s.st.sa, s.st.sb)}${bar('No gol', s.st.ta, s.st.tb)}${bar('Escanteios', s.st.ca, s.st.cb)}${bar('Cartões', (s.cards || []).filter(c => c[1] === 'a').length, (s.cards || []).filter(c => c[1] === 'b').length)}</details>`);
    }
    const mm = [];
    mm.push([0, `🏁 Começa o jogo${s.stad ? ` em ${s.stad}` : ''}${s.wx ? ` (${s.wx})` : ''}.`]);
    (s.ev || []).forEach(e => mm.push([e[0], `⚽ GOL de ${e[2] || nm(e[1])}${e[4] === 'og' ? ' (contra)' : e[4] === 'p' ? ' (pênalti)' : ''} — ${nm(e[1])}${e[3] ? `, passe de ${e[3]}` : ''}`]));
    (s.cards || []).forEach(c => mm.push([c[0], `${c[3] === 'r' ? '🟥 Vermelho' : '🟨 Amarelo'} pra ${c[2]} (${nm(c[1])})${c[3] === 'r' ? ' — fica fora do próximo jogo' : ''}`]));
    (s.subs || []).forEach(c => mm.push([c[0], `🔁 ${nm(c[1])}: sai ${c[2]}, entra ${c[3]}`]));
    (s.inj || []).forEach(c => mm.push([c[0], `🚑 ${c[2]} se machuca (${nm(c[1])})`]));
    (s.miss || []).forEach(c => mm.push([c[0], `🧤 ${c[3]} defende o pênalti de ${c[2]}!`]));
    if (!s.et) mm.push([45, '⏸ Intervalo.']);
    mm.push([s.et ? 120 : 90, `🏁 Fim de jogo: ${s.ga} × ${s.gb}${s.pen ? ` (pênaltis ${s.pen[0]} × ${s.pen[1]})` : ''}.`]);
    mm.sort((x, y) => x[0] - y[0]);
    out.push(`<details class="v40-fut-lu"><summary>📝 Minuto a minuto</summary>${mm.map(([m, t]) => `<div class="v40-fut-mm"><span>${m}'</span> ${V40.esc(t)}</div>`).join('')}${s.penSeq ? `<div class="v40-fut-mm"><b>🥅 Pênaltis</b></div>${s.penSeq.map(p => `<div class="v40-fut-mm"><span>${p[0] + 1}ª</span> ${V40.esc(p[2])} (${V40.esc(nm(p[1]))}): ${p[3] ? '⚽' : '❌'}</div>`).join('')}` : ''}</details>`);
    if (s.pr) {
      const side = sd => { const o = s.pr[sd] || {}; const cap = s.cap && s.cap[sd === 'a' ? 0 : 1]; return Object.keys(o).sort((x, y) => o[y] - o[x]).map(n => `<span class="v40-fut-pr">${V40.esc(n)}${n === cap ? ' (C)' : ''} <b>${o[n]}</b></span>`).join(' '); };
      out.push(`<details class="v40-fut-lu"><summary>⭐ Notas dos jogadores</summary><div><b>${V40.esc(A.name)}</b>${s.coach && s.coach[0] ? ` <small class="v40-muted">· técnico: ${V40.esc(s.coach[0])}</small>` : ''}<br>${side('a')}</div><div style="margin-top:6px;"><b>${V40.esc(B.name)}</b>${s.coach && s.coach[1] ? ` <small class="v40-muted">· técnico: ${V40.esc(s.coach[1])}</small>` : ''}<br>${side('b')}</div></details>`);
    }
    return out.join('');
  };

  // ---------- Config: lesões ----------
  V40.openInjuriesSetting = function () {
    V40.modal(`<h3>🚑 Lesões nos jogos</h3><p class="v40-muted">Quando ligado, um jogador pode se machucar no jogo e ficar 1–2 jogos de fora. Começa desligado pra não mexer demais nos campeonatos.</p>
      <button class="v40-primary" id="v40InjTgl" style="width:100%;">${V40.injuriesOn() ? 'Desligar' : 'Ligar'}</button>`);
    document.getElementById('v40InjTgl').addEventListener('click', () => { V40.set('fut-lesoes', !V40.injuriesOn()); closeModal(); V40.toast(V40.injuriesOn() ? '🚑 Lesões ligadas' : 'Lesões desligadas'); });
  };
})();
