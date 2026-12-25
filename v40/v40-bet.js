/* 🎰 Multiverso Bet (v40.11 · 22/12/2026)
 * Casa de apostas 100% de mentira, com 🪙 Vibranium (VB). Substitui o 🔮 palpite.
 * - odds calculadas simulando o jogo ~1200 vezes com o MESMO motor da Liga (força, boost, mando)
 * - aposta simples, múltipla (jogos diferentes) e Bet Builder (várias seleções do mesmo jogo — odd conjunta)
 * - liquida sozinha quando o jogo é simulado (Ranking Geral, Liga da temporada, copas das temporadas)
 * - recarga: +50 VB por título assistido, mesada diária de 25 VB e 🆘 resgate do Nick Fury quando zera
 */
(function () {
  'use strict';
  if (!window.V40) return;
  const esc = V40.esc, K = 'bet', START = 1000, MARGIN = 0.92, N_MC = 1200;
  const VB = n => `🪙 ${fmtN(n)} VB`;
  function fmtN(n) { n = Math.round(n * 100) / 100; return n.toLocaleString('pt-BR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  const fmtO = o => o.toFixed(2).replace('.', ',');

  // ---------- carteira ----------
  function S() {
    let s = V40.get(K, null);
    if (!s) { s = { bal: START, bets: [], seq: 0, day: null, fury: null, seenDone: null, hist: { staked: 0, won: 0, bestOdd: 0, streak: 0, bestStreak: 0 } }; V40.set(K, s); }
    return s;
  }
  const put = s => V40.set(K, s);
  function doneCount() { try { return (typeof items !== 'undefined' ? items : []).filter(i => i.done).length; } catch (e) { return 0; } }
  // recargas automáticas: título assistido e mesada do dia
  function topUps() {
    const s = S(), msgs = [];
    const dc = doneCount();
    if (s.seenDone == null) s.seenDone = dc;
    if (dc > s.seenDone) { const n = dc - s.seenDone; s.bal += 50 * n; msgs.push(`+${50 * n} VB por ${n} título(s) assistido(s)`); }
    s.seenDone = dc;
    const t = V40.today();
    if (s.day !== t) { if (s.day) { s.bal += 25; msgs.push('+25 VB de mesada do dia'); } s.day = t; }
    put(s);
    return msgs;
  }

  // ---------- resultado "lido" de uma simulação (lado a = time da casa da aposta) ----------
  function read(s) {
    const ev = (s.ev || []).filter(e => e[0] <= 90);
    const R = { ga: 0, gb: 0, h1a: 0, h1b: 0, h2a: 0, h2b: 0, first: 'n', last: 'n', fgm: 0, sc: {}, as: {}, pl: new Set(), cd: {}, red: false, fk: 'n' };
    ev.forEach(e => { const sd = e[1]; if (sd === 'a') R.ga++; else R.gb++; if (e[0] <= 45) { if (sd === 'a') R.h1a++; else R.h1b++; } else { if (sd === 'a') R.h2a++; else R.h2b++; } if (e[4] !== 'og' && e[2]) R.sc[sd + '|' + e[2]] = (R.sc[sd + '|' + e[2]] || 0) + 1; if (e[3]) R.as[sd + '|' + e[3]] = (R.as[sd + '|' + e[3]] || 0) + 1; });
    if (ev.length) { R.first = ev[0][1]; R.last = ev[ev.length - 1][1]; R.fgm = ev[0][0]; R.fsc = ev[0][4] !== 'og' ? ev[0][1] + '|' + ev[0][2] : null; R.lsc = ev[ev.length - 1][4] !== 'og' ? ev[ev.length - 1][1] + '|' + ev[ev.length - 1][2] : null; }
    (s.la || []).forEach(n => R.pl.add('a|' + n)); (s.lb || []).forEach(n => R.pl.add('b|' + n)); (s.subs || []).forEach(x => R.pl.add(x[1] + '|' + x[3]));
    R.ka = 0; R.kb = 0;
    (s.cards || []).filter(c => c[0] <= 90).forEach((c, i) => { const v = c[3] === 'r' ? 2 : 1; if (c[1] === 'a') R.ka += v; else R.kb += v; if (c[3] === 'r') R.red = true; if (i === 0) R.fk = c[1]; R.cd[c[1] + '|' + c[2]] = 1; });
    const st = s.st || {}; R.ca = st.ca || 0; R.cb = st.cb || 0; R.pa = st.pa == null ? 50 : st.pa; R.sa = st.sa || 0; R.sb = st.sb || 0; R.ta = st.ta || 0; R.tb = st.tb || 0;
    R.w = s.w; R.motm = s.motm ? s.motm[0] + '|' + s.motm[1] : null;
    return R;
  }
  const res3 = (a, b) => (a > b ? 'a' : a < b ? 'b' : 'd');
  // avalia uma seleção: 1 ganhou · 0 perdeu · 'v' anulada (devolve)
  function judge(mk, sel, R) {
    const [m, p] = mk.split('|'), L = p != null ? +p : 0, T = R.ga + R.gb;
    const ou = (v, l) => (sel === 'o' ? (v > l ? 1 : 0) : (v < l ? 1 : 0));
    const pl = () => { const [sd, n] = sel.split('§'); return R.pl.has(sd + '|' + n) ? sd + '|' + n : null; };
    switch (m) {
      case '1x2': return res3(R.ga, R.gb) === sel ? 1 : 0;
      case 'dc': { const r = res3(R.ga, R.gb); return sel.includes(r === 'a' ? '1' : r === 'b' ? '2' : 'x') ? 1 : 0; }
      case 'dnb': { const r = res3(R.ga, R.gb); return r === 'd' ? 'v' : r === sel ? 1 : 0; }
      case 'wtn': return sel === 'a' ? (R.ga > R.gb && R.gb === 0 ? 1 : 0) : (R.gb > R.ga && R.ga === 0 ? 1 : 0);
      case 'marg': { const d = R.ga - R.gb; if (sel === 'd') return d === 0 ? 1 : 0; const sd = sel[0], n = +sel[1], dd = sd === 'a' ? d : -d; return n === 3 ? (dd >= 3 ? 1 : 0) : (dd === n ? 1 : 0); }
      case 'heu': return res3(R.ga + L, R.gb) === sel ? 1 : 0;
      case 'ha': { const d = (R.ga - R.gb + L) * (sel === 'a' ? 1 : -1); return d > 0 ? 1 : d === 0 ? 'v' : 0; }
      case 'qual': return R.w === sel ? 1 : 0;
      case 'ou': return ou(T, L);
      case 'ex': return sel === '6' ? (T >= 6 ? 1 : 0) : (T === +sel ? 1 : 0);
      case 'fx': { const [xs, ys] = sel.split('-'), x = +xs, y = ys === '' || ys == null ? Infinity : +ys; return T >= x && T <= y ? 1 : 0; }
      case 'btts': return ((R.ga > 0 && R.gb > 0) === (sel === 's')) ? 1 : 0;
      case 'bttsr': { const [r, b] = sel.split('_'); return res3(R.ga, R.gb) === r && ((R.ga > 0 && R.gb > 0) === (b === 's')) ? 1 : 0; }
      case 'btou': { const [b, o] = sel.split('_'); return ((R.ga > 0 && R.gb > 0) === (b === 's')) && (o === 'o' ? T > 2.5 : T < 2.5) ? 1 : 0; }
      case 'tga': return ou(R.ga, L);
      case 'tgb': return ou(R.gb, L);
      case 'h1ou': return ou(R.h1a + R.h1b, L);
      case 'h2ou': return ou(R.h2a + R.h2b, L);
      case 'fs': return R.first === sel ? 1 : 0;
      case 'ls': return R.last === sel ? 1 : 0;
      case 'bh': return (((R.h1a + R.h1b) > 0 && (R.h2a + R.h2b) > 0) === (sel === 's')) ? 1 : 0;
      case 'mh': { const x = R.h1a + R.h1b, y = R.h2a + R.h2b; return (x > y ? '1' : x < y ? '2' : 'x') === sel ? 1 : 0; }
      case 'sbh': return (sel === 'a' ? (R.h1a > 0 && R.h2a > 0) : (R.h1b > 0 && R.h2b > 0)) ? 1 : 0;
      case 'fgt': { if (sel === 'n') return T === 0 ? 1 : 0; if (!T) return 0; const [x, y] = sel.split('-').map(Number); return R.fgm >= x && R.fgm <= y ? 1 : 0; }
      case 'h1': return res3(R.h1a, R.h1b) === sel ? 1 : 0;
      case 'h2': return res3(R.h2a, R.h2b) === sel ? 1 : 0;
      case 'htft': { const [x, y] = sel.split('-'); return res3(R.h1a, R.h1b) === x && res3(R.ga, R.gb) === y ? 1 : 0; }
      case 'wbh': return res3(R.h1a, R.h1b) === sel && res3(R.h2a, R.h2b) === sel ? 1 : 0;
      case 'wah': return res3(R.h1a, R.h1b) === sel || res3(R.h2a, R.h2b) === sel ? 1 : 0;
      case 'come': { const h = res3(R.h1a, R.h1b), f = res3(R.ga, R.gb); const v = h !== 'd' && f !== 'd' && h !== f; return v === (sel === 's') ? 1 : 0; }
      case 'ewh': { const x = res3(R.h1a, R.h1b), y = res3(R.h2a, R.h2b); const v = x !== 'd' && y !== 'd' && x !== y; return v === (sel === 's') ? 1 : 0; }
      case 'cs': { if (sel === 'o') return (R.ga > 4 || R.gb > 4) ? 1 : 0; const [x, y] = sel.split('-').map(Number); return R.ga === x && R.gb === y ? 1 : 0; }
      case 'cs1': { if (sel === 'o') return (R.h1a > 2 || R.h1b > 2) ? 1 : 0; const [x, y] = sel.split('-').map(Number); return R.h1a === x && R.h1b === y ? 1 : 0; }
      case 'cou': return ou(R.ca + R.cb, L);
      case 'caou': return ou(R.ca, L);
      case 'cbou': return ou(R.cb, L);
      case 'c1x2': return res3(R.ca, R.cb) === sel ? 1 : 0;
      case 'kou': return ou(R.ka + R.kb, L);
      case 'k1x2': return res3(R.ka, R.kb) === sel ? 1 : 0;
      case 'red': return R.red === (sel === 's') ? 1 : 0;
      case 'fk': return R.fk === sel ? 1 : 0;
      case 'poss': return (R.pa > 50 ? 'a' : R.pa < 50 ? 'b' : 'd') === sel ? 1 : 0;
      case 'shou': return ou(R.sa + R.sb, L);
      case 'sotou': return ou(R.ta + R.tb, L);
      // jogadores: não entrou em campo = anulada
      case 'pgs': { const k = pl(); return !k ? 'v' : (R.sc[k] || 0) >= 1 ? 1 : 0; }
      case 'p2': { const k = pl(); return !k ? 'v' : (R.sc[k] || 0) >= 2 ? 1 : 0; }
      case 'pfs': { const k = pl(); return !k ? 'v' : R.fsc === k ? 1 : 0; }
      case 'pls': { const k = pl(); return !k ? 'v' : R.lsc === k ? 1 : 0; }
      case 'pas': { const k = pl(); return !k ? 'v' : (R.as[k] || 0) >= 1 ? 1 : 0; }
      case 'pga': { const k = pl(); return !k ? 'v' : ((R.sc[k] || 0) + (R.as[k] || 0)) >= 1 ? 1 : 0; }
      case 'pcd': { const k = pl(); return !k ? 'v' : R.cd[k] ? 1 : 0; }
      case 'motm': { const k = pl(); return !k ? 'v' : R.motm === k ? 1 : 0; }
    }
    return 'v';
  }

  // ---------- mercados (o cardápio de cada jogo) ----------
  function markets(A, B, ko, players) {
    const a = A.name, b = B.name, G = [];
    const add = (g, title, mk, sels) => { let x = G.find(y => y.g === g); if (!x) G.push(x = { g, list: [] }); x.list.push({ title, mk, sels: sels.map(([sel, label]) => ({ sel, label })) }); };
    const r3 = [['a', a], ['d', 'Empate'], ['b', b]];
    // principais
    add('⭐ Principais', 'Resultado final (90 min)', '1x2', r3);
    add('⭐ Principais', 'Dupla chance', 'dc', [['1x', `${a} ou empate`], ['12', `${a} ou ${b}`], ['x2', `Empate ou ${b}`]]);
    add('⭐ Principais', 'Empate anula a aposta', 'dnb', [['a', a], ['b', b]]);
    if (ko) add('⭐ Principais', 'Quem se classifica (com prorrogação/pênaltis)', 'qual', [['a', a], ['b', b]]);
    add('⭐ Principais', 'Vencer sem sofrer gol', 'wtn', [['a', a], ['b', b]]);
    add('⭐ Principais', 'Margem de vitória', 'marg', [['a1', `${a} por 1`], ['a2', `${a} por 2`], ['a3', `${a} por 3+`], ['d', 'Empate'], ['b1', `${b} por 1`], ['b2', `${b} por 2`], ['b3', `${b} por 3+`]]);
    [-2, -1, 1, 2].forEach(l => add('⚖️ Handicap', `Handicap europeu: ${a} ${l > 0 ? '+' : ''}${l}`, 'heu|' + l, [['a', `${a} (${l > 0 ? '+' : ''}${l})`], ['d', 'Empate (handicap)'], ['b', `${b} (${-l > 0 ? '+' : ''}${-l})`]]));
    [-2.5, -1.5, -1, -0.5, 0.5, 1, 1.5].forEach(l => { const f = x => (x > 0 ? '+' : '') + String(x).replace('.', ','); add('⚖️ Handicap', `Handicap asiático ${f(l)} / ${f(-l)}`, 'ha|' + l, [['a', `${a} ${f(l)}`], ['b', `${b} ${f(-l)}`]]); });
    // gols
    [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].forEach(l => add('⚽ Gols', `Total de gols ${String(l).replace('.', ',')}`, 'ou|' + l, [['o', `Mais de ${String(l).replace('.', ',')}`], ['u', `Menos de ${String(l).replace('.', ',')}`]]));
    add('⚽ Gols', 'Total exato de gols', 'ex', [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6 ou mais']]);
    add('⚽ Gols', 'Faixa de gols', 'fx', [['0-1', '0–1'], ['2-3', '2–3'], ['4-5', '4–5'], ['6-', '6 ou mais']]);
    add('⚽ Gols', 'Ambas marcam', 'btts', [['s', 'Sim'], ['n', 'Não']]);
    add('⚽ Gols', 'Ambas marcam + resultado', 'bttsr', [['a_s', `${a} e sim`], ['a_n', `${a} e não`], ['d_s', 'Empate e sim'], ['d_n', 'Empate e não'], ['b_s', `${b} e sim`], ['b_n', `${b} e não`]]);
    add('⚽ Gols', 'Ambas marcam + total 2,5', 'btou', [['s_o', 'Sim e mais de 2,5'], ['s_u', 'Sim e menos de 2,5'], ['n_o', 'Não e mais de 2,5'], ['n_u', 'Não e menos de 2,5']]);
    [0.5, 1.5, 2.5].forEach(l => { add('⚽ Gols', `Gols de ${a} ${String(l).replace('.', ',')}`, 'tga|' + l, [['o', 'Mais'], ['u', 'Menos']]); add('⚽ Gols', `Gols de ${b} ${String(l).replace('.', ',')}`, 'tgb|' + l, [['o', 'Mais'], ['u', 'Menos']]); });
    add('⚽ Gols', 'Primeiro time a marcar', 'fs', [['a', a], ['n', 'Nenhum gol'], ['b', b]]);
    add('⚽ Gols', 'Último time a marcar', 'ls', [['a', a], ['n', 'Nenhum gol'], ['b', b]]);
    add('⚽ Gols', 'Gol nos dois tempos', 'bh', [['s', 'Sim'], ['n', 'Não']]);
    add('⚽ Gols', 'Tempo com mais gols', 'mh', [['1', '1º tempo'], ['x', 'Igual'], ['2', '2º tempo']]);
    add('⚽ Gols', 'Marca nos dois tempos', 'sbh', [['a', a], ['b', b]]);
    add('⚽ Gols', 'Minuto do 1º gol', 'fgt', [['1-15', "1'–15'"], ['16-30', "16'–30'"], ['31-45', "31'–45'"], ['46-60', "46'–60'"], ['61-75', "61'–75'"], ['76-90', "76'–90'"], ['n', 'Sem gol']]);
    // tempos
    add('⏱ Tempos', 'Resultado do 1º tempo', 'h1', r3);
    add('⏱ Tempos', 'Resultado do 2º tempo (só gols do 2º)', 'h2', r3);
    const nm = x => (x === 'a' ? a : x === 'b' ? b : 'Empate');
    add('⏱ Tempos', 'Intervalo / Final', 'htft', ['a', 'd', 'b'].flatMap(x => ['a', 'd', 'b'].map(y => [x + '-' + y, `${nm(x)} / ${nm(y)}`])));
    add('⏱ Tempos', 'Vence os dois tempos', 'wbh', [['a', a], ['b', b]]);
    add('⏱ Tempos', 'Vence pelo menos um tempo', 'wah', [['a', a], ['b', b]]);
    add('⏱ Tempos', 'Cada time vence um tempo', 'ewh', [['s', 'Sim'], ['n', 'Não']]);
    add('⏱ Tempos', 'Virada (perde no intervalo e vence no fim)', 'come', [['s', 'Sim'], ['n', 'Não']]);
    [0.5, 1.5, 2.5].forEach(l => { add('⏱ Tempos', `Gols no 1º tempo ${String(l).replace('.', ',')}`, 'h1ou|' + l, [['o', 'Mais'], ['u', 'Menos']]); add('⏱ Tempos', `Gols no 2º tempo ${String(l).replace('.', ',')}`, 'h2ou|' + l, [['o', 'Mais'], ['u', 'Menos']]); });
    // placar
    const cs = []; for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) cs.push([x + '-' + y, `${x} × ${y}`]); cs.push(['o', 'Outro placar']);
    add('🎯 Placar', 'Placar exato (90 min)', 'cs', cs);
    const c1 = []; for (let x = 0; x <= 2; x++) for (let y = 0; y <= 2; y++) c1.push([x + '-' + y, `${x} × ${y}`]); c1.push(['o', 'Outro placar']);
    add('🎯 Placar', 'Placar do 1º tempo', 'cs1', c1);
    // escanteios
    [7.5, 8.5, 9.5, 10.5, 11.5].forEach(l => add('🚩 Escanteios', `Total de escanteios ${String(l).replace('.', ',')}`, 'cou|' + l, [['o', 'Mais'], ['u', 'Menos']]));
    [3.5, 4.5, 5.5].forEach(l => { add('🚩 Escanteios', `Escanteios de ${a} ${String(l).replace('.', ',')}`, 'caou|' + l, [['o', 'Mais'], ['u', 'Menos']]); add('🚩 Escanteios', `Escanteios de ${b} ${String(l).replace('.', ',')}`, 'cbou|' + l, [['o', 'Mais'], ['u', 'Menos']]); });
    add('🚩 Escanteios', 'Quem tem mais escanteios', 'c1x2', r3);
    // cartões
    [1.5, 2.5, 3.5, 4.5].forEach(l => add('🟨 Cartões', `Total de cartões ${String(l).replace('.', ',')} (vermelho vale 2)`, 'kou|' + l, [['o', 'Mais'], ['u', 'Menos']]));
    add('🟨 Cartões', 'Quem leva mais cartões', 'k1x2', r3);
    add('🟨 Cartões', 'Vai ter cartão vermelho', 'red', [['s', 'Sim'], ['n', 'Não']]);
    add('🟨 Cartões', 'Primeiro time a levar cartão', 'fk', [['a', a], ['n', 'Nenhum'], ['b', b]]);
    // estatísticas
    add('📊 Estatísticas', 'Mais posse de bola', 'poss', r3);
    [14.5, 17.5, 20.5].forEach(l => add('📊 Estatísticas', `Finalizações no jogo ${String(l).replace('.', ',')}`, 'shou|' + l, [['o', 'Mais'], ['u', 'Menos']]));
    [6.5, 8.5, 10.5].forEach(l => add('📊 Estatísticas', `Finalizações no gol ${String(l).replace('.', ',')}`, 'sotou|' + l, [['o', 'Mais'], ['u', 'Menos']]));
    // jogadores
    if (players.length) {
      const ps = players.map(([sd, n]) => [sd + '§' + n, `${n} (${sd === 'a' ? a : b})`]);
      add('🦸 Jogadores', 'Marca a qualquer momento', 'pgs', ps);
      add('🦸 Jogadores', 'Primeiro a marcar', 'pfs', ps);
      add('🦸 Jogadores', 'Último a marcar', 'pls', ps);
      add('🦸 Jogadores', 'Marca 2 ou mais', 'p2', ps);
      add('🦸 Jogadores', 'Dá assistência', 'pas', ps);
      add('🦸 Jogadores', 'Marca ou dá assistência', 'pga', ps);
      add('🦸 Jogadores', 'Leva cartão', 'pcd', ps);
      add('🦸 Jogadores', 'Craque do jogo', 'motm', ps);
    }
    return G;
  }

  // ---------- simulação de Monte Carlo (mesmo motor da Liga) ----------
  const MC = {};
  const QUICK = ['1x2', 'dc', 'btts'];   // aparecem direto no card do jogo (22/12/2026)
  function lineupLike(pool) {
    if (!pool.length) return [];
    const size = pool.length >= 17 ? 11 : Math.max(1, Math.min(11, pool.length < 3 ? pool.length : Math.floor(pool.length * 2 / 3)));
    const rest = pool.slice(1).sort(() => Math.random() - 0.5).slice(0, size - 1);
    return [pool[0]].concat(rest).sort((x, y) => pool.indexOf(x) - pool.indexOf(y));
  }
  function mc(m) {
    const ra = V40.teamStrength(m.a) || 7, rb = V40.teamStrength(m.b) || 7;
    const id = [m.comp, m.a.pid, m.b.pid, ra, rb, m.ko].join('|');
    if (MC[id]) return MC[id];
    const pa = (V40.futCastSync ? V40.futCastSync(m.a) : []) || [], pb = (V40.futCastSync ? V40.futCastSync(m.b) : []) || [];
    const keep = window.__futCtx, Rs = [];
    try {
      for (let i = 0; i < N_MC; i++) { const s = V40.futSim(ra, rb, m.ko, lineupLike(pa), lineupLike(pb)); Rs.push(read(s)); }
    } finally { window.__futCtx = keep; }
    const players = [];
    [['a', pa], ['b', pb]].forEach(([sd, pool]) => pool.slice(0, 14).forEach(n => players.push([sd, n])));
    const G = markets(m.a, m.b, m.ko, players);
    // só o resultado final é calculado na lista; o resto quando abre "Todos os mercados" (mais leve no iPad)
    G.forEach(g => g.list.forEach(x => { if (QUICK.includes(x.mk)) x.sels.forEach(s => { s.odds = oddsOf(Rs, [[x.mk, s.sel]]); }); }));
    Object.keys(MC).length > 40 && delete MC[Object.keys(MC)[0]];
    return (MC[id] = { Rs, G, ra, rb, full: false });
  }
  function full(M) {
    if (M.full) return M;
    M.G.forEach(g => g.list.forEach(x => x.sels.forEach(s => { if (s.odds === undefined) s.odds = oddsOf(M.Rs, [[x.mk, s.sel]]); })));
    M.full = true; return M;
  }
  function oddsOf(Rs, legs) {
    let w = 0, n = 0;
    Rs.forEach(R => { let all = 1, v = false; for (const [mk, sel] of legs) { const j = judge(mk, sel, R); if (j === 'v') { v = true; break; } if (!j) { all = 0; break; } } if (v) return; n++; w += all; });
    if (!n) return null;
    if (!w && legs.length > 1) return null;   // combinação que nunca aconteceu nas simulações = incompatível
    // zebra (22/12/2026): mesmo quando quase nunca acontece, mostra uma odd alta (até 100) em vez de "—"
    const p = Math.max(w, 0.5) / n;
    let o = Math.max(1.01, Math.min(100, Math.round((MARGIN / p) * 100) / 100));
    while (/(^|[^0-9])13(?![0-9])|\.13$|^13/.test(o.toFixed(2)) || /(^|\D)13(\D|$)/.test(fmtO(o))) o = Math.round((o + 0.01) * 100) / 100;   // nada de 13 na odd
    return o;
  }

  // ---------- cupom ----------
  let slip = [];   // [{mid, m, mk, sel, label, title, odds}]
  const mid = m => m.comp + '|' + m.a.pid + '|' + m.b.pid;
  function slipLegs() {
    const by = {};
    slip.forEach(x => { (by[x.mid] = by[x.mid] || { m: x.m, sels: [] }).sels.push(x); });
    return Object.values(by).map(g => {
      const odds = g.sels.length === 1 ? g.sels[0].odds : oddsOf(mc(g.m).Rs, g.sels.map(s => [s.mk, s.sel]));
      return { m: g.m, sels: g.sels, odds };
    });
  }
  function slipOdds() { const L = slipLegs(); if (!L.length || L.some(l => !l.odds)) return null; return Math.round(L.reduce((p, l) => p * l.odds, 1) * 100) / 100; }

  function placeBet(stake) {
    const s = S(), L = slipLegs(), odds = slipOdds();
    if (!L.length) return V40.toast('O cupom está vazio');
    if (!odds) return V40.toast('Essa combinação não pode (as seleções se contradizem)');
    stake = Math.round(stake * 100) / 100;
    if (!(stake >= 1)) return V40.toast('Aposta mínima: 1 VB');
    if (stake > s.bal) return V40.toast(`Saldo insuficiente: você tem ${VB(s.bal)}`);
    s.bal = Math.round((s.bal - stake) * 100) / 100; s.seq = (s.seq || 0) + 1;
    s.bets.unshift({ id: s.seq, t: V40.today(), stake, odds, st: 'open', legs: L.map(l => ({ comp: l.m.comp, ct: l.m.title, a: l.m.a.pid, b: l.m.b.pid, an: l.m.a.name, bn: l.m.b.name, odds: l.odds, st: 'open', sels: l.sels.map(x => ({ mk: x.mk, sel: x.sel, label: x.label, title: x.title })) })) });
    s.hist.staked = (s.hist.staked || 0) + stake;
    s.bets = s.bets.slice(0, 400);
    put(s); slip = [];
    V40.toast(`🎰 Aposta feita: ${VB(stake)} @ ${fmtO(odds)} — retorno possível ${VB(stake * odds)}`);
    V40.renderLiga && V40.renderLiga();
  }

  // ---------- liquidação (chamada quando o jogo é simulado) ----------
  V40.betSettle = function (comp, aPid, bPid, sm) {
    if (!sm) return;
    const s = V40.get(K, null); if (!s || !s.bets) return;
    let ch = false; const msgs = [];
    s.bets.forEach(bt => {
      if (bt.st !== 'open') return;
      bt.legs.forEach(l => {
        if (l.st !== 'open' || l.comp !== comp) return;
        let o;
        if (l.a === aPid && l.b === bPid) o = sm; else if (l.a === bPid && l.b === aPid) o = V40.futFlip(sm); else return;
        const R = read(o), js = l.sels.map(x => judge(x.mk, x.sel, R));
        l.st = js.includes(0) ? 'lost' : js.includes('v') ? 'void' : 'won';
        l.score = `${R.ga}×${R.gb}`; ch = true;
      });
      if (bt.legs.some(l => l.st === 'lost')) { bt.st = 'lost'; bt.ret = 0; }
      else if (bt.legs.every(l => l.st !== 'open')) {
        const odd = bt.legs.reduce((p, l) => p * (l.st === 'won' ? l.odds : 1), 1);
        bt.st = bt.legs.every(l => l.st === 'void') ? 'void' : 'won';
        bt.ret = Math.round(bt.stake * odd * 100) / 100; s.bal = Math.round((s.bal + bt.ret) * 100) / 100;
      } else return;
      bt.done = V40.today();
      const H = s.hist;
      if (bt.st === 'won') { H.won = (H.won || 0) + bt.ret; H.streak = (H.streak || 0) + 1; H.bestStreak = Math.max(H.bestStreak || 0, H.streak); H.bestOdd = Math.max(H.bestOdd || 0, bt.odds); msgs.push(`🎰 Multiverso Bet: GREEN! +${VB(bt.ret)}`); }
      else if (bt.st === 'lost') { H.streak = 0; msgs.push(`🎰 Multiverso Bet: aposta #${bt.id} perdeu (${VB(bt.stake)})`); }
      else msgs.push(`🎰 Multiverso Bet: aposta #${bt.id} anulada — ${VB(bt.ret)} devolvidos`);
    });
    if (ch) { V40.set(K, s); msgs.forEach(m => (V40.futQueueEndMsg ? V40.futQueueEndMsg(m) : V40.toast(m))); }
  };
  const store0 = V40.futStore;
  V40.futStore = function (id, sm, a, b) {
    const r = store0.apply(this, arguments);
    try { V40.betSettle(String(id).split('|')[0], a, b, sm); } catch (e) { console.error(e); }
    return r;
  };

  // ---------- faixa "você apostou nesse jogo" (igual a do clássico) ----------
  V40.betBanner = function (comp, aPid, bPid) {
    const s = V40.get(K, null); if (!s || !s.bets) return '';
    const hits = [];
    s.bets.forEach(bt => { if (bt.st !== 'open') return; bt.legs.forEach(l => { if (l.st === 'open' && l.comp === comp && ((l.a === aPid && l.b === bPid) || (l.a === bPid && l.b === aPid))) hits.push({ bt, l }); }); });
    if (!hits.length) return '';
    const n = new Set(hits.map(x => x.bt.id)).size, stake = [...new Map(hits.map(x => [x.bt.id, x.bt.stake])).values()].reduce((a, b) => a + b, 0);
    const sels = hits.flatMap(x => x.l.sels.map(y => `${y.title.replace(/ \(90 min\)/, '')}: <b>${esc(y.label)}</b>`)).slice(0, 3);
    return `<div class="v40-classic bt-banner"><span class="v40-classic-emo">🎰</span><div class="v40-classic-txt"><small>🪙 VOCÊ APOSTOU NESSE JOGO 🪙</small><b>${n > 1 ? n + ' apostas' : 'Aposta #' + hits[0].bt.id} · ${VB(stake)}</b><span class="bt-bn-sels">${sels.join(' · ')}</span></div><span class="v40-classic-emo r">🎰</span></div>`;
  };

  // ---------- tela ----------
  let compSel = V40.get('bet-comp', 'all'), openMatch = null, tab = 'jogos';
  function upcoming() {
    let L = [];
    try { L = L.concat(V40.ligaUpcoming ? V40.ligaUpcoming(40) : []); } catch (e) {}
    try { L = L.concat(V40.tempUpcoming ? V40.tempUpcoming(40) : []); } catch (e) {}
    try { L = L.concat(V40.fimUpcoming ? V40.fimUpcoming(40) : []); } catch (e) {}
    // ✕ recusar (22/12/2026): some do dia e entra o próximo jogo daquele campeonato
    const hid = hidden(), per = {};
    return L.filter(m => !hid.includes(mid(m))).filter(m => { per[m.comp] = (per[m.comp] || 0) + 1; return per[m.comp] <= 10; });
  }
  function selBtn(m, x, s) {
    const on = slip.some(y => y.mid === mid(m) && y.mk === x.mk && y.sel === s.sel);
    return s.odds ? `<button class="bt-o${on ? ' on' : ''}" data-bmk="${esc(x.mk)}" data-bsel="${esc(s.sel)}" data-bmid="${esc(mid(m))}"><span>${esc(s.label)}</span><b>${fmtO(s.odds)}</b></button>` : `<button class="bt-o off" disabled><span>${esc(s.label)}</span><b>—</b></button>`;
  }
  let curMatches = [];
  function hidden() { const h = V40.get('bet-hide', null); return h && h.d === V40.today() ? h.ids : []; }
  function hide(id) { const ids = hidden().concat([id]); V40.set('bet-hide', { d: V40.today(), ids: ids.slice(-300) }); }
  V40.betHtml = function () {
    const msgs = topUps(); if (msgs.length) setTimeout(() => V40.toast('🪙 ' + msgs.join(' · ')), 300);
    const s = S();
    let h = `<div class="stat-card bt-head"><div><h3 style="margin:0">🎰 Multiverso Bet</h3><small class="v40-muted">Dinheiro 100% de mentira · odds tiradas de ${N_MC} simulações de cada jogo</small></div><div class="bt-bal">${VB(s.bal)}</div></div>`;
    if (s.bal < 10) h += `<div class="stat-card" style="text-align:center"><b>🆘 Saldo no fim?</b> O Nick Fury pode te resgatar uma vez por dia.<br><button class="v40-primary" id="btFury" ${s.fury === V40.today() ? 'disabled' : ''}>🆘 Resgate do Nick Fury (+250 VB)</button></div>`;
    h += `<div class="dash-actions bt-tabs">${[['jogos', '⚽ Jogos'], ['minhas', `🧾 Minhas apostas (${s.bets.filter(b => b.st === 'open').length})`], ['extrato', '📊 Extrato']].map(([k, l]) => `<button data-btab="${k}" class="${tab === k ? 'v40-primary' : ''}">${l}</button>`).join('')}</div>`;
    if (slip.length) {
      const L = slipLegs(), od = slipOdds(), kind = L.length > 1 ? `Múltipla (${L.length} jogos)` : slip.length > 1 ? 'Bet Builder' : 'Simples';
      h += `<div class="stat-card bt-slip"><h4 style="margin:0 0 6px">🧾 Cupom · ${kind}</h4>${L.map(l => `<div class="bt-leg"><small class="v40-muted">${esc(l.m.title)} · ${esc(l.m.a.name)} × ${esc(l.m.b.name)}${l.sels.length > 1 ? ` · Bet Builder @ ${l.odds ? fmtO(l.odds) : '—'}` : ''}</small>${l.sels.map(x => `<div class="v40-row"><span style="flex:1">${esc(x.title)}: <b>${esc(x.label)}</b></span><b>${fmtO(x.odds)}</b><button class="bt-x" data-bdel="${esc(x.mid + '#' + x.mk + '#' + x.sel)}">✕</button></div>`).join('')}</div>`).join('')}
        <div class="v40-row" style="margin-top:6px"><span style="flex:1">Odd total</span><b style="font-size:1.2rem">${od ? fmtO(od) : '— (seleções incompatíveis)'}</b></div>
        <div class="v40-row" style="gap:6px;flex-wrap:wrap"><input type="number" id="btStake" min="1" step="1" value="${Math.min(50, Math.floor(s.bal)) || 1}" style="width:7em"> ${[10, 50, 100, 250].map(v => `<button data-bstk="${v}">${v}</button>`).join('')}<button data-bstk="all">Tudo</button></div>
        <div class="v40-row"><span style="flex:1" id="btRet" class="v40-muted"></span></div>
        <div class="dash-actions"><button class="v40-primary" id="btGo" ${od ? '' : 'disabled'}>✅ Apostar</button><button id="btClr">Limpar cupom</button></div></div>`;
    }
    if (tab === 'jogos') {
      curMatches = upcoming();
      const comps = [...new Map(curMatches.map(m => [m.comp, m.title])).entries()];
      if (!comps.some(([c]) => c === compSel)) compSel = 'all';
      h += `<div class="dash-actions bt-chips"><button data-bcomp="all" class="${compSel === 'all' ? 'v40-primary' : ''}">Todos</button>${comps.map(([c, t]) => `<button data-bcomp="${esc(c)}" class="${compSel === c ? 'v40-primary' : ''}">${esc(t)} <small>(${curMatches.filter(x => x.comp === c).length})</small></button>`).join('')}</div>`;
      const list = curMatches.filter(m => compSel === 'all' || m.comp === compSel);
      if (!list.length) h += `<div class="stat-card v40-muted">Nenhum jogo pra apostar agora.</div>`;
      let lastComp = null;
      list.forEach(m => {
        if (m.comp !== lastComp) { h += `${lastComp ? '</div>' : ''}<div class="bt-sec"><span>${esc(m.title)}</span><small>${list.filter(x => x.comp === m.comp).length} jogos</small></div><div class="bt-grid">`; lastComp = m.comp; }
        const id = mid(m), M = mc(m), main = M.G[0].list[0];
        const q = mk => { let r = null; M.G.forEach(g => g.list.forEach(x => { if (x.mk === mk) r = x; })); return r; };
        const quick = ['dc', 'btts'].map(q).filter(Boolean);
        if (openMatch === id) full(M);
        const isOpen = openMatch === id;
        h += `<div class="stat-card bt-match"><button class="bt-skip" data-bskip="${esc(id)}" title="Recusar: mostra o próximo jogo">✕</button><small class="v40-muted">${m.label ? esc(m.label) : ''}${m.ko ? (m.label ? ' · ' : '') + 'mata-mata' : ''}</small>
          <div class="bt-teams"><span>${m.a.icon || ''} <b>${esc(m.a.name)}</b></span><span class="v40-muted">×</span><span><b>${esc(m.b.name)}</b> ${m.b.icon || ''}</span></div>
          <div class="bt-row3">${main.sels.map(sx => selBtn(m, main, sx)).join('')}</div>
          ${quick.map(x => `<div class="bt-qt">${esc(x.title)}</div><div class="bt-row3">${x.sels.map(sx => selBtn(m, x, sx)).join('')}</div>`).join('')}
          <button class="bt-more" data-bopen="${esc(id)}">${isOpen ? '▲ Fechar mercados' : `▼ Todos os mercados (${M.G.reduce((n, g) => n + g.list.length, 0)})`}</button>
          ${isOpen ? M.G.map(g => `<details class="bt-grp" ${g.g === '⭐ Principais' ? 'open' : ''}><summary>${esc(g.g)}</summary>${g.list.map(x => `<div class="bt-mk"><div class="bt-mkt">${esc(x.title)}</div><div class="bt-sels">${x.sels.map(sx => selBtn(m, x, sx)).join('')}</div></div>`).join('')}</details>`).join('') : ''}</div>`;
      });
      if (lastComp) h += '</div>';
      h += `<p class="v40-muted" style="font-size:.72rem">Resultado, gols, tempos, escanteios e cartões valem os 90 minutos (sem prorrogação/pênaltis), menos "Quem se classifica". Jogador que não entrar em campo: seleção anulada. Várias seleções do mesmo jogo viram Bet Builder (odd calculada junta); jogos diferentes viram múltipla.</p>`;
    } else if (tab === 'minhas') {
      const open = s.bets.filter(b => b.st === 'open'), done = s.bets.filter(b => b.st !== 'open').slice(0, 40);
      const card = bt => `<div class="stat-card bt-bet ${bt.st}"><div class="v40-row"><b style="flex:1">#${bt.id} · ${bt.legs.length > 1 ? 'Múltipla' : bt.legs[0].sels.length > 1 ? 'Bet Builder' : 'Simples'} @ ${fmtO(bt.odds)}</b><span>${{ open: '⏳ aberta', won: '✅ GREEN', lost: '❌ RED', void: '↩️ anulada' }[bt.st]}</span></div>
        ${bt.legs.map(l => `<div class="bt-leg ${l.st}"><small class="v40-muted">${esc(l.ct)} · ${esc(l.an)} × ${esc(l.bn)}${l.score ? ` · <b>${l.score}</b>` : ''} ${{ open: '⏳', won: '✅', lost: '❌', void: '↩️' }[l.st]}</small>${l.sels.map(x => `<div>${esc(x.title)}: <b>${esc(x.label)}</b></div>`).join('')}</div>`).join('')}
        <div class="v40-row"><span style="flex:1">Apostou ${VB(bt.stake)}</span>${bt.st === 'open' ? `<span class="v40-muted">retorno possível ${VB(bt.stake * bt.odds)}</span>` : `<b>${bt.st === 'lost' ? '−' + VB(bt.stake) : '+' + VB(bt.ret)}</b>`}</div>
        ${bt.st === 'open' && bt.legs.every(l => l.st === 'open') ? `<button class="bt-cancel" data-bcancel="${bt.id}">❌ Cancelar (devolve ${VB(bt.stake)})</button>` : ''}</div>`;
      h += open.length ? `<h4>⏳ Abertas</h4>${open.map(card).join('')}` : '<div class="stat-card v40-muted">Nenhuma aposta aberta.</div>';
      if (done.length) h += `<h4>Resolvidas</h4>${done.map(card).join('')}`;
    } else {
      const H = s.hist, done = s.bets.filter(b => b.st !== 'open');
      const won = done.filter(b => b.st === 'won').length, lost = done.filter(b => b.st === 'lost').length;
      const lucro = (H.won || 0) - done.filter(b => b.st !== 'void').reduce((x, b) => x + b.stake, 0);
      h += `<div class="stat-card"><div class="v40-row"><span style="flex:1">Saldo</span><b>${VB(s.bal)}</b></div><div class="v40-row"><span style="flex:1">Total apostado</span><b>${VB(H.staked || 0)}</b></div><div class="v40-row"><span style="flex:1">Total ganho</span><b>${VB(H.won || 0)}</b></div><div class="v40-row"><span style="flex:1">Lucro / prejuízo</span><b style="color:${lucro >= 0 ? '#3ecf8e' : '#e5484d'}">${lucro >= 0 ? '+' : ''}${fmtN(lucro)} VB</b></div><div class="v40-row"><span style="flex:1">Apostas</span><b>${won} ✅ · ${lost} ❌ · ${done.length - won - lost} ↩️</b></div><div class="v40-row"><span style="flex:1">Maior odd que bateu</span><b>${H.bestOdd ? fmtO(H.bestOdd) : '—'}</b></div><div class="v40-row"><span style="flex:1">Sequência de greens (atual / recorde)</span><b>${H.streak || 0} / ${H.bestStreak || 0}</b></div></div>
        <div class="stat-card"><h4 style="margin:0 0 4px">🪙 Como ganhar Vibranium</h4><div>• Começa com ${VB(START)}</div><div>• +50 VB por título assistido</div><div>• +25 VB de mesada por dia (ao abrir a Bet)</div><div>• 🆘 Resgate do Nick Fury: +250 VB, 1x por dia, quando o saldo está abaixo de 10 VB</div></div>`;
    }
    return `<div class="bt-wrap">${h}</div>`;
  };
  V40.wireBet = function (el) {
    const rer = () => V40.renderLiga();
    el.querySelectorAll('[data-btab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.btab; rer(); }));
    el.querySelectorAll('[data-bcomp]').forEach(b => b.addEventListener('click', () => { compSel = b.dataset.bcomp; V40.set('bet-comp', compSel); rer(); }));
    el.querySelectorAll('[data-bskip]').forEach(b => b.addEventListener('click', () => { hide(b.dataset.bskip); slip = slip.filter(y => y.mid !== b.dataset.bskip); if (openMatch === b.dataset.bskip) openMatch = null; rer(); }));
    el.querySelectorAll('[data-bopen]').forEach(b => b.addEventListener('click', () => { openMatch = openMatch === b.dataset.bopen ? null : b.dataset.bopen; rer(); }));
    el.querySelectorAll('[data-bmk]').forEach(b => b.addEventListener('click', () => {
      const m = curMatches.find(x => mid(x) === b.dataset.bmid); if (!m) return;
      const mk = b.dataset.bmk, sel = b.dataset.bsel, i = slip.findIndex(y => y.mid === mid(m) && y.mk === mk && y.sel === sel);
      if (i >= 0) slip.splice(i, 1);
      else {
        const M = full(mc(m)); let x = null, sx = null; M.G.forEach(g => g.list.forEach(y => { if (y.mk === mk) { x = y; sx = y.sels.find(z => z.sel === sel); } }));
        if (!x || !sx) return;
        slip = slip.filter(y => !(y.mid === mid(m) && y.mk === mk));   // 1 seleção por mercado
        slip.push({ mid: mid(m), m, mk, sel, label: sx.label, title: x.title, odds: sx.odds });
      }
      rer();
    }));
    el.querySelectorAll('[data-bdel]').forEach(b => b.addEventListener('click', () => { const [m, mk, sel] = b.dataset.bdel.split('#'); slip = slip.filter(y => !(y.mid === m && y.mk === mk && y.sel === sel)); rer(); }));
    const stk = el.querySelector('#btStake'), ret = el.querySelector('#btRet');
    const upd = () => { const od = slipOdds(); if (ret && stk) ret.textContent = od ? `Retorno possível: ${VB((+stk.value || 0) * od)}` : ''; };
    if (stk) { stk.addEventListener('input', upd); upd(); }
    el.querySelectorAll('[data-bstk]').forEach(b => b.addEventListener('click', () => { if (stk) { stk.value = b.dataset.bstk === 'all' ? Math.floor(S().bal * 100) / 100 : b.dataset.bstk; upd(); } }));
    const go = el.querySelector('#btGo'); if (go) go.addEventListener('click', () => placeBet(+(stk && stk.value) || 0));
    const clr = el.querySelector('#btClr'); if (clr) clr.addEventListener('click', () => { slip = []; rer(); });
    el.querySelectorAll('[data-bcancel]').forEach(b => b.addEventListener('click', () => {
      const s = S(), bt = s.bets.find(x => x.id === +b.dataset.bcancel); if (!bt || bt.st !== 'open') return;
      if (!confirm(`Cancelar a aposta #${bt.id} e receber ${fmtN(bt.stake)} VB de volta?`)) return;
      bt.st = 'void'; bt.ret = bt.stake; bt.legs.forEach(l => { l.st = 'void'; }); bt.done = V40.today(); s.bal = Math.round((s.bal + bt.stake) * 100) / 100; s.hist.staked = Math.max(0, (s.hist.staked || 0) - bt.stake); put(s); rer();
    }));
    const f = el.querySelector('#btFury'); if (f) f.addEventListener('click', () => { const s = S(); if (s.fury === V40.today() || s.bal >= 10) return; s.fury = V40.today(); s.bal += 250; put(s); V40.toast('🆘 Nick Fury mandou +250 VB. Usa com sabedoria.'); rer(); });
  };

  // ---------- o 🔮 palpite vira 🎰 Apostar ----------
  const liga0 = V40.renderLiga;
  V40.renderLiga = function () {
    const r = liga0.apply(this, arguments);
    try {
      const bol = document.getElementById('v40BolBtn');
      if (bol && !bol.dataset.bet) {
        bol.dataset.bet = '1'; bol.textContent = '🎰 Apostar';
        const nb = bol.cloneNode(true); bol.replaceWith(nb);
        nb.addEventListener('click', () => { const b = document.getElementById('v40L4Sim'); if (b) openMatch = 'l4|' + b.dataset.ta + '|' + b.dataset.tb; tab = 'jogos'; compSel = 'l4'; V40.ligaTab = 'bet'; V40.set('liga-tab', 'bet'); V40.renderLiga(); });
      }
    } catch (e) {}
    return r;
  };
})();
