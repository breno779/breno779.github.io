/* =====================================================================
 * UCM Watchlist — v40.8 — ⚽ Simulação de futebol pras ligas (com o jogo animado, tipo botão)
 *  A nota vira a "força" do time: quanto maior a diferença, maior a chance de vencer — mas sem
 *  garantia (zebra existe). Placar sorteado com distribuição de Poisson (como gols de verdade),
 *  minutos dos gols, prorrogação e pênaltis no mata-mata.
 *  Usado pela Liga do Infinito, Copa do Infinito, Liga dos Episódios e Copa dos Campeões.
 * ===================================================================== */
(function () {
  'use strict';
  const V40 = window.V40;
  const NEUTRAL = 7;          // força de quem ainda não tem nota
  const BASE = 1.3;           // gols esperados num jogo equilibrado (cada lado)
  const K = 0.36;             // peso da diferença de nota

  function poisson(l) {
    const L = Math.exp(-l);
    let k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L);
    return k - 1;
  }
  const lam = (ra, rb) => Math.min(4.2, Math.max(0.18, BASE * Math.exp(K * (ra - rb))));
  const mins = (n, from, to) => Array.from({ length: n }, () => from + Math.floor(Math.random() * (to - from + 1))).sort((x, y) => x - y);
  const force = r => (typeof r === 'number' && r > 0 ? r : NEUTRAL);

  // 🅰️ assistência: e[3] = quem deu o passe ('' = gol sem assistência). ~72% dos gols têm passe,
  // de um companheiro da escalação (quem vem antes no elenco participa mais). Só preenche o que falta.
  V40.futFillAssists = function (s, rnd) {
    if (!s || !Array.isArray(s.ev)) return s;
    rnd = rnd || Math.random;
    s.ev.forEach(e => {
      if (e[3] !== undefined) return;
      const line = e[1] === 'a' ? s.la : s.lb;
      const mates = (line || []).filter(n => n && n !== e[2]);
      if (!e[2] || !mates.length || rnd() >= 0.72) { e[3] = ''; return; }
      const w = mates.map((_, i) => 1 / (1 + i * 0.12));
      let x = rnd() * w.reduce((a, b) => a + b, 0);
      e[3] = mates[mates.length - 1];
      for (let i = 0; i < mates.length; i++) { x -= w[i]; if (x <= 0) { e[3] = mates[i]; break; } }
    });
    return s;
  };
  // simula um jogo. ko = mata-mata (sem empate: prorrogação e pênaltis)
  V40.futSim = function (ra, rb, ko, lineA, lineB) {
    ra = force(ra); rb = force(rb);
    const la = lam(ra, rb), lb = lam(rb, ra);
    const ga = poisson(la), gb = poisson(lb);
    const ev = [];
    mins(ga, 1, 90).forEach(m => ev.push([m, 'a']));
    mins(gb, 1, 90).forEach(m => ev.push([m, 'b']));
    const s = { ga, gb, ev, ra, rb };
    if (ko && ga === gb) {
      // ko === 'pens' (21/12/2026): sem prorrogação, direto pros pênaltis
      if (ko !== 'pens') {
        const ea = poisson(la / 3), eb = poisson(lb / 3);
        mins(ea, 91, 120).forEach(m => ev.push([m, 'a']));
        mins(eb, 91, 120).forEach(m => ev.push([m, 'b']));
        s.et = true; s.ga += ea; s.gb += eb;
      }
      if (s.ga === s.gb) {
        const pA = Math.min(0.92, Math.max(0.6, 0.76 + (ra - rb) * 0.012)), pB = Math.min(0.92, Math.max(0.6, 0.76 + (rb - ra) * 0.012));
        let a = 0, b = 0;
        for (let i = 0; i < 5; i++) { if (Math.random() < pA) a++; if (Math.random() < pB) b++; }
        let guard = 0;
        while (a === b && guard++ < 40) { const x = Math.random() < pA, y = Math.random() < pB; if (x !== y) { if (x) a++; else b++; } }
        if (a === b) a++;
        s.pen = [a, b];
      }
    }
    ev.sort((x, y) => x[0] - y[0]);
    // autores dos gols: sorteados na escalação (quem aparece primeiro no elenco marca mais)
    const scorer = l => { if (!l || !l.length) return null; const w = l.map((_, i) => 1 / (1 + i * 0.18)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) return l[i]; } return l[0]; };
    ev.forEach(e => { e[2] = scorer(e[1] === 'a' ? lineA : lineB); });
    if (lineA) s.la = lineA; if (lineB) s.lb = lineB;
    V40.futFillAssists(s, Math.random);
    s.w = s.pen ? (s.pen[0] > s.pen[1] ? 'a' : 'b') : (s.ga > s.gb ? 'a' : s.ga < s.gb ? 'b' : 'd');
    return s;
  };
  // troca os lados (pra guardar na ordem da chave do par)
  V40.futFlip = function (s) {
    if (!s) return s;
    const fx = x => (x === 'a' ? 'b' : x === 'b' ? 'a' : x);
    const fl = arr => Array.isArray(arr) ? arr.map(e => { const c = e.slice(); c[1] = fx(c[1]); return c; }) : arr;
    const o = Object.assign({}, s, { ga: s.gb, gb: s.ga, ra: s.rb, rb: s.ra, ev: s.ev.map(e => { const c = e.slice(); c[1] = fx(c[1]); return c; }), la: s.lb, lb: s.la, pen: s.pen ? [s.pen[1], s.pen[0]] : undefined, w: s.w === 'd' ? 'd' : (s.w === 'a' ? 'b' : 'a') });
    ['cards', 'subs', 'miss', 'penSeq'].forEach(k => { if (s[k]) o[k] = fl(s[k]); });
    if (s.st) o.st = { pa: 100 - s.st.pa, sa: s.st.sb, sb: s.st.sa, ta: s.st.tb, tb: s.st.ta, ca: s.st.cb, cb: s.st.ca };
    if (s.cap) o.cap = [s.cap[1], s.cap[0]];
    if (s.coach) o.coach = [s.coach[1], s.coach[0]];
    if (s.home) o.home = fx(s.home);
    if (s.pr) o.pr = { a: s.pr.b, b: s.pr.a };
    if (s.motm) o.motm = [fx(s.motm[0]), s.motm[1], s.motm[2]];
    if (s.inj) o.inj = fl(s.inj);
    return o;
  };
  // placar compacto pra guardar: [gols1, gols2] ou [g1, g2, pên1, pên2]
  V40.futPack = s => (s.pen ? [s.ga, s.gb, s.pen[0], s.pen[1]] : [s.ga, s.gb]);
  V40.futTxt = function (sc) {
    if (!sc) return '';
    return `${sc[0]} × ${sc[1]}${sc.length > 2 ? ` (pên. ${sc[2]}×${sc[3]})` : ''}`;
  };
  // gols de um resultado guardado (sem placar = jogo decidido na mão: vitória 1×0, empate 0×0)
  // resultado escolhido na mão (11/12/2026): simula de verdade até sair esse resultado, pra ter
  // placar, gols e lances — r: 'a' (vence o 1º), 'b' (vence o 2º) ou 'd' (empate)
  // placar EXATO (18/12/2026: final da Copa dos Campeões tem que ser 9×0): simula com força
  // máxima de um lado até sair esse placar — os gols saem dos personagens de verdade
  V40.futSimScore = function (ra, rb, ko, la, lb, ga, gb) {
    const hiA = ga >= gb;
    for (let i = 0; i < 6000; i++) {
      const sm = V40.futSim(hiA ? 30 : 1, hiA ? 1 : 30, ko, la, lb);
      if (sm && sm.ga === ga && sm.gb === gb && !sm.pen) { sm.ra = ra; sm.rb = rb; return sm; }
    }
    return null;
  };
  V40.futSimAs = function (ra, rb, ko, la, lb, r) {
    if (ko && r === 'd') ko = false;
    let last = null;
    for (let i = 0; i < 600; i++) { const sm = V40.futSim(ra, rb, ko, la, lb); last = sm; if (sm && sm.w === r) return sm; }
    // quase impossível: inverte as forças pra conseguir o placar com o vencedor certo
    for (let i = 0; i < 600; i++) { const sm = V40.futSim(r === 'a' ? Math.max(ra || 7, rb || 7) + 2 : ra, r === 'b' ? Math.max(ra || 7, rb || 7) + 2 : rb, ko, la, lb); if (sm && sm.w === r) return sm; }
    return null;
  };
  V40.futGoals = function (score, r) {
    if (Array.isArray(score)) return [score[0], score[1]];
    return r === 'a' ? [1, 0] : r === 'b' ? [0, 1] : [0, 0];
  };
  const minTxt = m => `${m}'`;
  // placar animado com os gols (A e B: {name, icon})
  V40.futBoardHtml = function (s, A, B) {
    if (!s) return '';
    const evs = (s.ev || []).map(([m, x, n, as, k]) => `<div class="v40-fut-ev ${x}"><span>${minTxt(m)}</span> ⚽ <b>${V40.esc(n || (x === 'a' ? A : B).name)}</b>${k === 'og' ? ' <small>(contra)</small>' : k === 'p' ? ' <small>(pênalti)</small>' : ''}${as ? ` <small>🅰️ ${V40.esc(as)}</small>` : ''}${n ? ` <small class="v40-muted">(${V40.esc((x === 'a' ? A : B).name)})</small>` : ''}</div>`).join('');
    const lu = (l, T) => l && l.length ? `<div><b>${T.icon || ''} ${V40.esc(T.name)}</b><br><span class="v40-muted">${l.map(V40.esc).join(' · ')}</span></div>` : '';
    const lineups = (s.la && s.la.length) || (s.lb && s.lb.length) ? `<details class="v40-fut-lu"><summary>👕 Escalações</summary>${lu(s.la, A)}${lu(s.lb, B)}</details>` : '';
    return `<div class="v40-fut-board">
      <div class="v40-fut-teams"><span>${A.icon || ''} ${V40.esc(A.name)}</span><b class="v40-fut-score">${s.ga} <i>×</i> ${s.gb}</b><span>${V40.esc(B.name)} ${B.icon || ''}</span></div>
      ${s.et ? `<div class="v40-muted v40-fut-note">⏱ prorrogação${s.pen ? ` · pênaltis ${s.pen[0]} × ${s.pen[1]}` : ''}</div>` : ''}
      <div class="v40-fut-evs">${evs || '<div class="v40-muted">0 × 0 — ninguém marcou.</div>'}</div>
      ${V40.futBoardExtra ? V40.futBoardExtra(s, A, B) : ''}
      ${lineups}
      <div style="text-align:center;margin-top:6px;">${V40.futWatchBtn ? V40.futWatchBtn(s, A, B) : ''}</div>
      <div class="v40-muted v40-fut-note">força (nota): ${V40.fmt1 ? V40.fmt1(s.ra) : s.ra} × ${V40.fmt1 ? V40.fmt1(s.rb) : s.rb}</div>
    </div>`;
  };
  // frase do jogo
  V40.futNarr = function (s, A, B) {
    const nm = t => `${t.icon || ''} ${t.name}`.trim();
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const plac = `${s.ga}×${s.gb}`;
    if (s.pen) { const W = s.pen[0] > s.pen[1] ? A : B; return `🥅 Nos pênaltis! ${nm(W)} passa depois do ${plac} (${s.pen[0]}×${s.pen[1]}).`; }
    if (s.w === 'd') return s.ga === 0 ? pick([`0×0 entre ${nm(A)} e ${nm(B)}. Jogo travado.`, `Ninguém balançou a rede: ${nm(A)} 0×0 ${nm(B)}.`]) : pick([`${plac}! ${nm(A)} e ${nm(B)} empatam num jogo aberto.`, `Empate em ${plac} entre ${nm(A)} e ${nm(B)}.`]);
    const W = s.w === 'a' ? A : B, L = s.w === 'a' ? B : A;
    const wr = s.w === 'a' ? s.ra : s.rb, lr = s.w === 'a' ? s.rb : s.ra;
    const diff = Math.abs(s.ga - s.gb), tot = s.ga + s.gb;
    if (lr - wr >= 1) return pick([`🦓 Zebra! ${nm(W)} vence ${nm(L)} por ${plac}.`, `🦓 Ninguém esperava: ${nm(W)} ${plac} em cima de ${nm(L)}!`]);
    if (diff >= 3) return pick([`💥 Goleada! ${nm(W)} atropela ${nm(L)}: ${plac}.`, `${nm(W)} passeia: ${plac} sobre ${nm(L)}.`]);
    if (tot >= 5) return `🔥 Jogaço! ${nm(W)} vence ${nm(L)} por ${plac}.`;
    const late = (s.ev || []).filter(e => e[1] === s.w).pop();
    if (diff === 1 && late && late[0] >= 85) return `⏱ No finzinho! Gol aos ${late[0]}' e ${nm(W)} vence ${nm(L)} por ${plac}.`;
    return pick([`${nm(W)} vence ${nm(L)} por ${plac}.`, `${plac} pra ${nm(W)} sobre ${nm(L)}.`, `Vitória de ${nm(W)}: ${plac}.`]);
  };
  // 👕 escalação: até 11 personagens do elenco; a cada jogo pelo menos metade muda
  const LASTK = 'v40fut-last';
  function lastGet() { try { return JSON.parse(localStorage.getItem(LASTK) || '{}') || {}; } catch (e) { return {}; } }
  V40.futLineup = function (teamId, pool) {
    pool = (pool || []).slice();
    if (!pool.length) return [];
    // elenco pequeno: escala só 2/3 dele, pra sempre dar pra trocar metade no jogo seguinte
    const size = pool.length >= 17 ? 11 : Math.max(1, Math.min(11, pool.length < 3 ? pool.length : Math.floor(pool.length * 2 / 3)));
    const all = lastGet();
    const prev = (all[teamId] || []).filter(n => pool.includes(n));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // no máximo metade (arredondada pra baixo) repete do jogo anterior
    // o protagonista (1º do elenco) sempre joga; do resto, no máximo metade repete
    const star = pool[0];
    const keep = [star].concat(shuffle(prev.filter(n => n !== star)).slice(0, Math.max(0, Math.floor(size / 2) - 1)));
    const fresh = shuffle(pool.filter(n => !prev.includes(n) && n !== star));
    let lineup = keep.concat(fresh.slice(0, size - keep.length));
    if (lineup.length < size) lineup = lineup.concat(shuffle(prev.filter(n => !lineup.includes(n))).slice(0, size - lineup.length));
    lineup.sort((a, b) => pool.indexOf(a) - pool.indexOf(b));
    all[teamId] = lineup;
    try { const k = Object.keys(all); if (k.length > 800) delete all[k[0]]; localStorage.setItem(LASTK, JSON.stringify(all)); } catch (e) {}
    return lineup;
  };
  // busca o elenco dos dois times (com tempo limite) e já escala
  const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  V40.futPrepare = async function (idA, descA, idB, descB) {
    const get = d => (V40.futCast && d ? withTimeout(V40.futCast(d).catch(() => []), 3500) : Promise.resolve([]));
    const [pa, pb] = await Promise.all([get(descA), get(descB)]);
    let la = V40.futLineup(idA, pa || []), lb = V40.futLineup(idB, pb || []);
    // os dois times entram com o MESMO número de jogadores (o maior dos dois, até 11): quem tem
    // elenco menor completa com o resto do elenco e, se ainda faltar, com figurantes
    if (la.length || lb.length) {
      const n = Math.min(11, Math.max(la.length, lb.length, 5));
      const fill = (l, pool) => {
        const out = l.slice();
        (pool || []).forEach(x => { if (out.length < n && !out.includes(x)) out.push(x); });
        let k = 1;
        while (out.length < n) out.push(`Figurante ${k++}`);
        return out.slice(0, n);
      };
      la = fill(la, pa); lb = fill(lb, pb);
    }
    return [la, lb];
  };
  // 📺 ver o jogo: campinho de botão visto de cima, cada jogador um círculo (tipo "simular partida")
  const REPLAY = {};
  let replayN = 0;
  V40.futWatchBtn = function (s, A, B, small) {
    const id = 'r' + (++replayN);
    REPLAY[id] = { s, A: { name: A.name, icon: A.icon }, B: { name: B.name, icon: B.icon } };
    return small ? `<button class="v40-fut-watch sm" data-futwatch="${id}" title="Ver o jogo">📺</button>` : `<button class="v40-fut-watch" data-futwatch="${id}">📺 Ver o jogo</button>`;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-futwatch]');
    if (!b) return;
    const r = REPLAY[b.dataset.futwatch];
    if (r) V40.futWatch(r.s, r.A, r.B);
  });
  const initials = n => String(n || '?').replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  function formation(n) {
    // linhas (sem o goleiro), do fundo pro ataque
    const out = n - 1;
    if (out <= 0) return [];
    if (out >= 10) return [4, 4, 2];
    if (out >= 7) return [3, out - 5, 2];
    if (out >= 4) return [2, out - 3, 1];
    return [out];
  }
  // avisos que só devem aparecer depois do fim do jogo (bolão, campeão, confete…): enquanto o
  // jogo animado estiver aberto — ou logo depois de gravar um resultado, antes dele abrir — os
  // avisos ficam guardados e saem no apito final (ou ao fechar o jogo).
  V40._fwEndQ = []; V40._fwOpen = false; V40._fwStoreAt = 0;
  let fwTimer = null;
  const holding = () => V40._fwOpen || Date.now() - V40._fwStoreAt < 1500;
  V40.futFlushEnd = function () {
    const q = V40._fwEndQ.splice(0);
    q.forEach((f, i) => setTimeout(() => { try { f(); } catch (e) {} }, 300 + i * 1500));
  };
  function hold(f) {
    V40._fwEndQ.push(f);
    clearTimeout(fwTimer);
    fwTimer = setTimeout(function chk() { if (V40._fwOpen) return; if (Date.now() - V40._fwStoreAt < 1500) { fwTimer = setTimeout(chk, 500); return; } V40.futFlushEnd(); }, 1600);
  }
  V40.futQueueEndMsg = function (m) { hold(() => V40.toast(m)); };
  const toast0 = V40.toast, confetti0 = V40.confetti, sound0 = V40.sound;
  V40.toast = function () { const a = arguments; if (holding()) { hold(() => toast0.apply(V40, a)); return; } return toast0.apply(V40, a); };
  V40.confetti = function () { const a = arguments; if (holding()) { hold(() => confetti0.apply(V40, a)); return; } return confetti0.apply(V40, a); };
  V40.sound = function (k) { const a = arguments; if ((k === 'trophy' || k === 'level') && holding()) { hold(() => sound0.apply(V40, a)); return; } return sound0.apply(V40, a); };
  V40.futWatch = function (s, A, B) {
    if (!s) return;
    V40._fwOpen = true;
    const fb = (T, n) => { const p = V40.futCastSync(T); const out = p.slice(0, n); let k = 1; while (out.length < n) out.push(`Figurante ${k++}`); return out; };
    const nA = s.la && s.la.length ? s.la.length : (s.lb && s.lb.length ? s.lb.length : 11), nB = s.lb && s.lb.length ? s.lb.length : nA;
    const la = (s.la && s.la.length ? s.la : fb(A, nA)).slice(0, 11);
    const lb = (s.lb && s.lb.length ? s.lb : fb(B, nB)).slice(0, 11);
    // gol sem autor (jogo antigo): sorteia um personagem do time
    (s.ev || []).forEach(e => { if (!e[2]) { const l = e[1] === 'a' ? la : lb; e[2] = l[Math.floor(Math.random() * Math.min(l.length, 6))]; } });
    const box = V40.modal(`<div class="v40-fw">
      <div class="v40-fw-hud"><span class="t a">${V40.esc((A.icon || '') + ' ' + A.name)}</span><b id="v40FwScore">0 × 0</b><span class="t b">${V40.esc(B.name + ' ' + (B.icon || ''))}</span></div>
      <div class="v40-fw-clock"><span id="v40FwClock">0'</span> <span id="v40FwTick" class="v40-muted"></span></div>
      <canvas id="v40FwCanvas"></canvas>
      <div id="v40FwFeed" class="v40-fw-feed"></div>
      <div class="v40-fw-ctl"><button data-fwsp="1">1×</button><button data-fwsp="2" class="on">2×</button><button data-fwsp="4">4×</button><button data-fwsp="8">8×</button><button data-fwsp="next">⚽ Próximo gol</button><button data-fwsp="skip">⏭ Fim</button><button onclick="closeModal()">Fechar</button></div>
    </div>`, true);
    const cv = box.querySelector('#v40FwCanvas');
    const W = Math.min(box.clientWidth - 24, 680), H = Math.round(W * 0.62);
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const M = 14, FW = W - 2 * M, FH = H - 2 * M;   // campo
    const R = Math.max(7, Math.min(11, W / 52));
    const endMin = s.et ? 120 : 90;
    let speed = 2, gameMin = 0, last = performance.now(), done = false, pauseUntil = 0, flash = null;
    const REAL_PER_MIN = 0.42;   // segundos por minuto de jogo no 1×
    // jogadores com posição base (time A defende a esquerda, B a direita)
    const mk = (list, side) => {
      const f = formation(list.length), ps = [];
      ps.push({ n: list[0], bx: side === 'a' ? 0.04 : 0.96, by: 0.5, gk: true });
      let k = 1;
      f.forEach((cnt, li) => {
        const x = 0.16 + li * (0.3 / Math.max(1, f.length - 1 || 1));
        for (let j = 0; j < cnt; j++, k++) ps.push({ n: list[k], bx: side === 'a' ? x : 1 - x, by: (j + 1) / (cnt + 1) });
      });
      return ps.map(p => Object.assign(p, { x: p.bx, y: p.by, side, ph: Math.random() * 6 }));
    };
    const PA = mk(la, 'a'), PB = mk(lb, 'b');
    const all = PA.concat(PB);
    const ball = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, holder: null };
    // roteiro: posse alternando, puxada pelo time mais forte; antes de cada gol, o autor ataca
    const goals = (s.ev || []).map(([m, side, name, as, k]) => ({ m, side, name, as, k, done: false }));
    const side2 = (s.cards || []).map(c => ({ m: c[0], t: `${c[3] === 'r' ? '🟥' : '🟨'} ${c[0]}' ${c[2]} (${(c[1] === 'a' ? A : B).name})`, done: false }))
      .concat((s.subs || []).map(c => ({ m: c[0], t: `🔁 ${c[0]}' sai ${c[2]}, entra ${c[3]} (${(c[1] === 'a' ? A : B).name})`, done: false })))
      .concat((s.miss || []).map(c => ({ m: c[0], t: `🧤 ${c[0]}' pênalti de ${c[2]}… ${c[3]} defende!`, done: false })));
    const colA = V40.teamColors ? V40.teamColors(A.name, 0) : null, colB = V40.teamColors ? V40.teamColors(B.name, colA ? colA.h : null) : null;
    let poss = Math.random() < 0.5 ? 'a' : 'b', nextSwitch = 1 + Math.random() * 3, nextPass = 0;
    const pa = 0.5 + Math.max(-0.25, Math.min(0.25, (s.ra - s.rb) * 0.07));
    let sa = 0, sb = 0;
    const feed = box.querySelector('#v40FwFeed');
    const say = t => { const d = document.createElement('div'); d.textContent = t; feed.prepend(d); };  // guarda tudo (a caixa rola)
    say(`Apita o árbitro! Começa o jogo.${s.stad ? ` 🏟 ${s.stad}${s.wx ? ' · ' + s.wx : ''}` : ''}`);
    const team = sd => (sd === 'a' ? PA : PB);
    function passTo(sd, forward) {
      const T = team(sd).filter(p => !p.gk);
      const dir = sd === 'a' ? 1 : -1;
      const cur = ball.holder;
      let c = T.filter(p => p !== cur && (forward ? (p.x - ball.x) * dir > -0.05 : true));
      if (!c.length) c = T.filter(p => p !== cur);
      const p = c[Math.floor(Math.random() * c.length)];
      ball.holder = p; ball.tx = p.x; ball.ty = p.y;
    }
    function kickoff(sd) { ball.x = ball.tx = 0.5; ball.y = ball.ty = 0.5; poss = sd; all.forEach(p => { p.x = p.bx; p.y = p.by; }); ball.holder = null; passTo(sd, false); }
    function step(dt) {
      if (pk) { stepPk(dt); return; }
      const now = performance.now();
      if (now < pauseUntil) return;
      if (flash && now >= pauseUntil) { kickoff(flash.side === 'a' ? 'b' : 'a'); flash = null; }
      const prevMin = gameMin;
      gameMin = Math.min(endMin, gameMin + dt * speed / REAL_PER_MIN);
      const g = goals.find(x => !x.done && x.m <= gameMin);
      const upcoming = goals.find(x => !x.done && x.m - gameMin < 2.2);
      if (upcoming) poss = upcoming.side;
      else if (gameMin >= nextSwitch) { poss = Math.random() < pa ? 'a' : 'b'; nextSwitch = gameMin + 1.5 + Math.random() * 4; }
      side2.forEach(x => { if (!x.done && x.m <= gameMin) { x.done = true; say(x.t); } });
      if (prevMin < 45 && gameMin >= 45 && !s.et && endMin === 90) say('Intervalo… e volta o segundo tempo.');
      if (prevMin < 90 && gameMin >= 90 && s.et) say('Fim do tempo normal: prorrogação!');
      if (g) {
        g.done = true;
        if (g.side === 'a') sa++; else sb++;
        ball.tx = g.side === 'a' ? 1.01 : -0.01; ball.ty = 0.5; ball.holder = null;
        flash = g; pauseUntil = now + 1700 / Math.min(speed, 2);
        box.querySelector('#v40FwScore').textContent = `${sa} × ${sb}`;
        say(`⚽ ${g.m}' GOL! ${g.name || (g.side === 'a' ? A : B).name}${g.k === 'og' ? ' (contra)' : g.k === 'p' ? ' (pênalti)' : ''}${g.as ? ` (passe de ${g.as})` : ''} — ${(g.side === 'a' ? A : B).name}`);
        V40.sound && V40.sound('tick');
        return;
      }
      // passes
      const tgtGoal = poss === 'a' ? 0.97 : 0.03;
      if (gameMin >= nextPass) {
        nextPass = gameMin + 0.35 + Math.random() * 0.6;
        if (upcoming) { ball.holder = null; ball.tx = ball.x + (tgtGoal - ball.x) * 0.45; ball.ty = 0.5 + (Math.random() - 0.5) * 0.3; }
        else passTo(poss, Math.random() < 0.7);
      }
      // jogadores: avançam com a posse, os mais perto vão na bola
      const t = now / 1000;
      all.forEach(p => {
        const att = p.side === poss;
        const dir = p.side === 'a' ? 1 : -1;
        const shift = p.gk ? 0 : (att ? 0.16 : -0.06) * dir + (ball.x - 0.5) * 0.35;
        let tx = p.bx + shift, ty = p.by + Math.sin(t * 0.9 + p.ph) * 0.035 + (ball.y - 0.5) * 0.15;
        const d = Math.hypot(ball.x - p.x, (ball.y - p.y) * 0.62);
        if (!p.gk && d < 0.16) { tx = tx * 0.4 + ball.x * 0.6; ty = ty * 0.4 + ball.y * 0.6; }
        if (p.gk) ty = 0.5 + (ball.y - 0.5) * 0.3;
        p.x += (Math.max(0.02, Math.min(0.98, tx)) - p.x) * Math.min(1, dt * 2.2 * speed);
        p.y += (Math.max(0.04, Math.min(0.96, ty)) - p.y) * Math.min(1, dt * 2.2 * speed);
      });
      if (ball.holder) { ball.tx = ball.holder.x; ball.ty = ball.holder.y; }
      ball.x += (ball.tx - ball.x) * Math.min(1, dt * 4 * speed);
      ball.y += (ball.ty - ball.y) * Math.min(1, dt * 4 * speed);
      if (gameMin >= endMin) finish();
    }
    // 🥅 disputa de pênaltis animada (21/12/2026): depois do tempo normal/prorrogação, cobrança a cobrança
    let pk = null;
    function pkSeq() {
      if (s.penSeq && s.penSeq.length) return s.penSeq.map((p, i) => { const L = p[1] === 'a' ? la : lb, j = Math.floor(i / 2); return { sd: p[1], n: p[2] && p[2] !== '?' ? p[2] : (L[1 + j % Math.max(1, L.length - 1)] || L[0]), hit: !!p[3] }; });
      const n = Math.max(5, s.pen[0], s.pen[1]), out = [];
      const hits = k => { const h = new Array(n).fill(false); Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, s.pen[k]).forEach(i => { h[i] = true; }); return h; };
      const ha = hits(0), hb = hits(1);
      for (let i = 0; i < n; i++) { out.push({ sd: 'a', n: la[1 + i % Math.max(1, la.length - 1)] || la[0], hit: ha[i] }); out.push({ sd: 'b', n: lb[1 + i % Math.max(1, lb.length - 1)] || lb[0], hit: hb[i] }); }
      return out;
    }
    function startPk() {
      const seq = pkSeq();
      // quem perde a cobrança: metade o goleiro pega, metade vai pra fora
      seq.forEach(k => { k.save = !k.hit && Math.random() < 0.6; const side = Math.random() < 0.5 ? -1 : 1; k.ty = k.hit ? 0.5 + side * (0.02 + Math.random() * 0.055) : k.save ? 0.5 + side * (0.02 + Math.random() * 0.05) : 0.5 + side * (0.09 + Math.random() * 0.04); k.gy = k.hit ? 0.5 - side * 0.05 : k.save ? k.ty : 0.5 + side * 0.03; });
      pk = { seq, i: 0, t: 0, a: 0, b: 0, res: { a: [], b: [] } };
      say(`🥅 Vai pros pênaltis!`);
      all.forEach(p => { if (!p.gk) { p.tx2 = p.side === 'a' ? 0.45 : 0.55; } });
    }
    function endPk() {
      if (!pk) return;
      for (; pk.i < pk.seq.length; pk.i++) { const k = pk.seq[pk.i]; if (k.hit) pk[k.sd]++; pk.res[k.sd].push(k.hit); say(`🥅 ${pk.i + 1}ª cobrança — ${k.n} (${(k.sd === 'a' ? A : B).name}): ${k.hit ? '⚽ gol' : k.save ? '🧤 defendeu' : '❌ pra fora'}`); }
      pk.t = 0; pk.over = true; finish(true);
    }
    function stepPk(dt) {
      const k = pk.seq[pk.i]; if (!k) { endPk(); return; }
      const t0 = pk.t; pk.t += dt * Math.min(speed, 4) / 1.25;
      if (t0 < 0.9 && pk.t >= 0.9) { if (k.hit) pk[k.sd]++; pk.res[k.sd].push(k.hit); box.querySelector('#v40FwClock').textContent = `Pênaltis ${pk.a}×${pk.b}`; say(`🥅 ${pk.i + 1}ª cobrança — ${k.n} (${(k.sd === 'a' ? A : B).name}): ${k.hit ? '⚽ gol' : k.save ? '🧤 defendeu' : '❌ pra fora'}`); V40.sound && k.hit && V40.sound('tick'); }
      if (pk.t >= 2) { pk.i++; pk.t = 0; if (pk.i >= pk.seq.length) { pk.over = true; finish(true); } }
    }
    function drawPk() {
      const k = pk.seq[Math.min(pk.i, pk.seq.length - 1)], t = pk.over ? 2 : pk.t;
      const X = v => M + v * FW, Y = v => M + v * FH, e = x => x < 0 ? 0 : x > 1 ? 1 : x;
      const circle = (x, y, fill, trim, txt) => { ctx.beginPath(); ctx.arc(X(x), Y(y), R, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = trim; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(R * 0.9)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, X(x), Y(y) + 0.5); };
      const col = (sd, gk) => { const cc = sd === 'a' ? colA : colB; return cc ? [gk ? cc.gk : cc.main, cc.trim] : sd === 'a' ? [gk ? '#f4a261' : '#e63946', '#ffd166'] : [gk ? '#90e0ef' : '#1d4ed8', '#fff']; };
      // times no meio-campo, de braços dados
      ['a', 'b'].forEach(sd => { const T = team(sd).filter(p => !p.gk); T.forEach((p, j) => { const c = col(sd, false); if (k && sd === k.sd && p.n === k.n && t < 2) return; circle(sd === 'a' ? 0.44 : 0.56, 0.22 + j * (0.56 / Math.max(1, T.length - 1)), c[0], c[1], initials(p.n)); }); });
      if (!k) return;
      const def = k.sd === 'a' ? 'b' : 'a', gkP = team(def).find(p => p.gk) || { n: '?' }, otherGk = team(k.sd).find(p => p.gk) || { n: '?' };
      const cg = col(k.sd, true); circle(0.8, 0.12, cg[0], cg[1], initials(otherGk.n));
      // goleiro pula
      const dv = e((t - 0.5) / 0.35), gy = 0.5 + (k.gy - 0.5) * dv, cd = col(def, true);
      circle(0.975, gy, cd[0], cd[1], initials(gkP.n));
      // batedor corre e chuta
      const run = e(t / 0.5), kx = 0.80 + 0.075 * run, ck = col(k.sd, false);
      circle(kx, 0.5, ck[0], ck[1], initials(k.n));
      const fl = e((t - 0.5) / 0.4), bx = 0.885 + ((k.hit ? 1.005 : k.save ? 0.965 : 1.03) - 0.885) * fl, by = 0.5 + (k.ty - 0.5) * fl;
      ctx.beginPath(); ctx.arc(X(k.save && fl >= 1 ? 0.94 : bx), Y(by), R * 0.45, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.stroke();
      // nome do batedor
      ctx.fillStyle = 'rgba(0,0,0,.55)'; const nt = (k.n || '').slice(0, 22); ctx.font = `600 ${Math.round(R * 0.95)}px system-ui,sans-serif`; const w = ctx.measureText(nt).width + 8; ctx.fillRect(X(kx) - w / 2, Y(0.5) - R * 2.6, w, R * 1.5); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText(nt, X(kx), Y(0.5) - R * 1.85);
      // placar das cobranças (bolinhas)
      const rowY = [0.05, 0.11]; ctx.textAlign = 'left';
      ['a', 'b'].forEach((sd, r) => { const rs = pk.res[sd], n = Math.max(5, rs.length); ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(R)}px system-ui,sans-serif`; ctx.fillText(`${(sd === 'a' ? A : B).name.slice(0, 16)} ${pk[sd]}`, X(0.03), Y(rowY[r])); for (let i = 0; i < n; i++) { const cx = X(0.27) + i * R * 2.1, cy = Y(rowY[r]); ctx.beginPath(); ctx.arc(cx, cy, R * 0.7, 0, Math.PI * 2); ctx.fillStyle = i < rs.length ? (rs[i] ? '#3ecf8e' : '#e5484d') : 'rgba(255,255,255,.25)'; ctx.fill(); } });
      if (t >= 0.9 && t < 2 && !pk.over) {
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, H / 2 - 30, W, 60);
        ctx.textAlign = 'center'; ctx.fillStyle = k.hit ? '#ffd166' : '#ff6b6b'; ctx.font = `900 ${Math.round(W / 16)}px system-ui,sans-serif`; ctx.fillText(k.hit ? 'GOL!' : k.save ? 'DEFENDEU!' : 'PRA FORA!', W / 2, H / 2 + 4);
      }
    }
    function finish(pkDone) {
      if (done) return;
      if (s.pen && !pkDone) {
        if (!pk) {
          gameMin = endMin;
          goals.forEach(g => { if (!g.done) { g.done = true; if (g.side === 'a') sa++; else sb++; } });
          box.querySelector('#v40FwScore').textContent = `${sa} × ${sb}`;
          side2.forEach(x => { if (!x.done) { x.done = true; say(x.t); } });
          startPk(); return;
        }
        endPk(); return;
      }
      done = true; gameMin = endMin;
      goals.forEach(g => { if (!g.done) { g.done = true; if (g.side === 'a') sa++; else sb++; } });
      box.querySelector('#v40FwScore').textContent = `${sa} × ${sb}`;
      side2.forEach(x => { if (!x.done) { x.done = true; say(x.t); } });
      if (s.pen) say(`🥅 Pênaltis: ${s.pen[0]} × ${s.pen[1]} — ${(s.pen[0] > s.pen[1] ? A : B).name} passa!`);
      const gl = (s.ev || []).map(([m, sd, n]) => `${m}' ${n || (sd === 'a' ? A : B).name}`).join(' · ');
      say(`🏁 Fim de jogo: ${A.name} ${sa} × ${sb} ${B.name}${gl ? ` — gols: ${gl}` : ''}`);
      V40._fwOpen = false; V40.futFlushEnd();
    }
    function draw() {
      const now = performance.now();
      // gramado
      for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? '#2f7d3a' : '#348a40'; ctx.fillRect(M + i * FW / 10, M, FW / 10 + 1, FH); }
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(M, M, FW, FH);
      ctx.beginPath(); ctx.moveTo(M + FW / 2, M); ctx.lineTo(M + FW / 2, M + FH); ctx.stroke();
      ctx.beginPath(); ctx.arc(M + FW / 2, M + FH / 2, FH * 0.15, 0, Math.PI * 2); ctx.stroke();
      [[M, 1], [M + FW, -1]].forEach(([x0, d]) => {
        ctx.strokeRect(d > 0 ? x0 : x0 - FW * 0.14, M + FH * 0.22, FW * 0.14, FH * 0.56);
        ctx.strokeRect(d > 0 ? x0 : x0 - FW * 0.05, M + FH * 0.36, FW * 0.05, FH * 0.28);
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(d > 0 ? x0 - 6 : x0, M + FH * 0.42, 6, FH * 0.16);
      });
      const X = v => M + v * FW, Y = v => M + v * FH;
      if (pk) { drawPk(); box.querySelector('#v40FwClock').textContent = done ? `Fim · pênaltis ${s.pen[0]}×${s.pen[1]}` : `Pênaltis ${pk.a}×${pk.b}`; return; }
      all.forEach(p => {
        ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), R, 0, Math.PI * 2);
        const cc = p.side === 'a' ? colA : colB;
        ctx.fillStyle = cc ? (p.gk ? cc.gk : cc.main) : (p.side === 'a' ? (p.gk ? '#f4a261' : '#e63946') : (p.gk ? '#90e0ef' : '#1d4ed8'));
        ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = cc ? cc.trim : (p.side === 'a' ? '#ffd166' : '#ffffff'); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(R * 0.9)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(initials(p.n), X(p.x), Y(p.y) + 0.5);
      });
      // bola
      ctx.beginPath(); ctx.arc(X(ball.x), Y(ball.y), R * 0.45, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.stroke();
      if (ball.holder) { ctx.fillStyle = 'rgba(0,0,0,.55)'; const tx = (ball.holder.n || '').slice(0, 18); ctx.font = `600 ${Math.round(R * 0.95)}px system-ui,sans-serif`; const w = ctx.measureText(tx).width + 8; ctx.fillRect(X(ball.holder.x) - w / 2, Y(ball.holder.y) - R * 2.6, w, R * 1.5); ctx.fillStyle = '#fff'; ctx.fillText(tx, X(ball.holder.x), Y(ball.holder.y) - R * 1.85); }
      if (flash && now < pauseUntil) {
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, H / 2 - 34, W, 68);
        ctx.fillStyle = '#ffd166'; ctx.font = `900 ${Math.round(W / 14)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.fillText('GOOOL!', W / 2, H / 2 - 8);
        ctx.fillStyle = '#fff'; ctx.font = `600 ${Math.round(W / 34)}px system-ui,sans-serif`; ctx.fillText(`${flash.name || (flash.side === 'a' ? A : B).name} · ${flash.m}'`, W / 2, H / 2 + 20);
      }
      box.querySelector('#v40FwClock').textContent = done ? (s.pen ? `Fim · pênaltis ${s.pen[0]}×${s.pen[1]}` : 'Fim de jogo') : `${Math.floor(gameMin)}'${gameMin > 45 && gameMin < 46 ? '' : ''}`;
    }
    kickoff(poss);
    function loop(now) {
      if (!document.body.contains(cv)) { if (!done) { V40._fwOpen = false; V40.futFlushEnd(); } return; }     // fechou
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!done) step(dt);
      draw();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    box.querySelectorAll('[data-fwsp]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.fwsp === 'skip') { finish(); return; }
      if (b.dataset.fwsp === 'next' && pk) { if (!pk.over) { pk.t = Math.max(pk.t, 0.5); } return; }
      if (b.dataset.fwsp === 'next') { const g = goals.find(x => !x.done); if (g) { gameMin = Math.max(gameMin, g.m - 1.2); nextSwitch = gameMin; } else finish(); return; }
      speed = +b.dataset.fwsp;
      box.querySelectorAll('[data-fwsp]').forEach(x => x.classList.toggle('on', x === b));
    }));
  };
  // elenco sem rede (pra rever jogos antigos/decididos na mão): elenco fixo dos filmes ou o que já foi buscado
  let castC = null, castAt = 0;
  const castAll = () => { if (!castC || Date.now() - castAt > 5000) { try { castC = JSON.parse(localStorage.getItem('v40fut-cast') || '{}') || {}; } catch (e) { castC = {}; } castAt = Date.now(); } return castC; };
  V40.futCastSync = function (t) {
    try {
      const d = t && (t.ep ? null : V40.teamCastDesc && t.units ? V40.teamCastDesc(t) : null);
      const it = d ? d.it : (t && t.items && t.items[0]);
      const key = it ? it.key : (t && /^E:/.test(t.pid || '') ? String(t.pid).split(':')[1] : (t && /^T:i?/.test(t.pid || '') ? null : null));
      const cache = castAll();
      if (d) { const id = [d.type, d.it.key, d.season || '', ''].join('|'); if (cache[id] && cache[id].v && cache[id].v.length) return cache[id].v; }
      if (key && V40.FILM_CAST && V40.FILM_CAST[key]) return V40.FILM_CAST[key];
      if (key) { const hit = Object.keys(cache).find(k => k.split('|')[1] === key && cache[k].v && cache[k].v.length); if (hit) return cache[hit].v; }
    } catch (e) {}
    return [];
  };
  // 🎞 guarda os jogos simulados (só neste aparelho, os 600 mais recentes) pra rever qualquer um
  const SIMK = 'v40fut-sims-' + (window.V40_LIST || 'oficial');
  // ⚡ v40.8.35: guarda a leitura (o arquivo de jogos é grande; antes era relido a cada jogo e travava)
  let simC = null, simAt = 0;
  V40.futSimsVer = 0;
  function simsGet() {
    if (simC && Date.now() - simAt < 3000) return simC;
    try { simC = JSON.parse(localStorage.getItem(SIMK) || '{}') || {}; } catch (e) { simC = {}; }
    simAt = Date.now();
    return simC;
  }
  function simsSet(all) { localStorage.setItem(SIMK, JSON.stringify(all)); simC = all; simAt = Date.now(); V40.futSimsVer++; statsMemo.clear(); }
  V40.futSimsAll = simsGet;
  const statsMemo = new Map();
  V40.futStore = function (id, s, a, b) {
    V40._fwStoreAt = Date.now();
    try {
      const all = simsGet();
      all[id] = { s: Object.assign({ ga: s.ga, gb: s.gb, ev: s.ev, la: s.la, lb: s.lb, ra: s.ra, rb: s.rb, et: s.et, pen: s.pen, w: s.w }, V40.futPackEx(s)), a, b, at: Date.now() };
      const ks = Object.keys(all);
      if (ks.length > 2000) ks.sort((x, y) => all[x].at - all[y].at).slice(0, ks.length - 2000).forEach(k => delete all[k]);
      simsSet(all);
    } catch (e) {}
  };
  // extras da partida (v40.8.27) num formato enxuto pra caber no aparelho e na nuvem
  V40.futPackEx = function (s) {
    if (!s || !s.stad) return {};
    const pr = s.pr ? [(s.la || []).map(n => s.pr.a[n] || 0), (s.lb || []).map(n => s.pr.b[n] || 0), (s.subs || []).map(x => (s.pr[x[1]] || {})[x[3]] || 0)] : null;
    return { x: { sd: s.stad, wx: s.wx, ca: s.cards, su: s.subs, mi: s.miss, ij: s.inj, ps: s.penSeq, st: s.st, h: s.home, co: s.coach, pr, m: s.motm } };
  };
  V40.futUnpackEx = function (s) {
    if (!s || !s.x || s.stad) return s;
    const x = s.x, o = Object.assign({}, s, { stad: x.sd, wx: x.wx, cards: x.ca || [], subs: x.su || [], miss: x.mi || [], inj: x.ij || [], penSeq: x.ps, st: x.st, home: x.h, coach: x.co, motm: x.m });
    delete o.x;
    if (s.la && s.la.length) o.cap = [s.la[0], (s.lb || [])[0] || null];
    if (x.pr) { o.pr = { a: {}, b: {} }; (s.la || []).forEach((n, i) => { if (x.pr[0][i]) o.pr.a[n] = x.pr[0][i]; }); (s.lb || []).forEach((n, i) => { if (x.pr[1][i]) o.pr.b[n] = x.pr[1][i]; }); (x.su || []).forEach((sb, i) => { if (x.pr[2] && x.pr[2][i]) o.pr[sb[1]][sb[3]] = x.pr[2][i]; }); }
    return o;
  };
  // 🎲 sorteio com semente (o mesmo jogo dá sempre os mesmos autores dos gols, em qualquer aparelho)
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  // o jogo completo (gols, minutos, autores) de qualquer partida que já teve:
  // simulado = o que foi jogado; decidido na mão/antigo = reconstruído a partir do placar que ficou
  V40.futEnsure = function (id, A, B, score, r) {
    if (!A || !B) return null;
    const st = simsGet()[id];
    if (st && st.s) {
      st.s = V40.futUnpackEx(st.s);
      if (st.s.ev && st.s.ev.some(e => e[3] === undefined)) V40.futFillAssists(st.s, seeded(id + '|ast'));
      const o = st.a === A.pid || st.b === B.pid ? st.s : V40.futFlip(st.s);
      // só vale se bate com o placar que ficou (se o jogo foi desfeito/decidido na mão depois, reconstrói)
      if (Array.isArray(score) && o.ga === score[0] && o.gb === score[1]) return o;
    }
    const rnd = seeded(id + '|' + A.pid + '|' + B.pid);
    const g = V40.futGoals(score, r);
    const mm = (n, f, t) => Array.from({ length: n }, () => f + Math.floor(rnd() * (t - f + 1))).sort((x, y) => x - y);
    const ev = [];
    mm(g[0], 1, 90).forEach(m => ev.push([m, 'a', null]));
    mm(g[1], 1, 90).forEach(m => ev.push([m, 'b', null]));
    ev.sort((x, y) => x[0] - y[0]);
    const pick = pool => { const p = pool.slice(); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } const l = p.slice(0, 11).sort((x, y) => pool.indexOf(x) - pool.indexOf(y)); if (pool[0] && !l.includes(pool[0])) { l.pop(); l.unshift(pool[0]); } return l; };
    const pa = V40.futCastSync(A), pb = V40.futCastSync(B);
    const la = pa.length ? pick(pa) : null, lb = pb.length ? pick(pb) : null;
    const scorer = l => { if (!l || !l.length) return null; const w = l.map((_, i) => 1 / (1 + i * 0.18)); let x = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) { x -= w[i]; if (x <= 0) return l[i]; } return l[0]; };
    ev.forEach(e => { e[2] = scorer(e[1] === 'a' ? la : lb); });
    const s = { ga: g[0], gb: g[1], ev, ra: 7, rb: 7, la, lb, w: g[0] > g[1] ? 'a' : g[0] < g[1] ? 'b' : (r === 'a' || r === 'b' ? r : 'd'), rebuilt: true };
    if (Array.isArray(score) && score.length > 2) s.pen = [score[2], score[3]];
    V40.futFillAssists(s, rnd);
    return s;
  };
  // 🥇 números de cada personagem em TODOS os jogos que já teve: games = [{ id, A, B, sc, r }]
  // → [{ n, t, j (jogos), g (gols), a (assistências) }]
  V40.futPlayerStats = function (games) {
    const mk = V40.futSimsVer + '|' + (games || []).map(g => g ? g.id + (g.r || '') + (g.sc ? g.sc.join('-') : '') : '').join(',');
    if (statsMemo.has(mk)) return statsMemo.get(mk);
    const out = statsCalc(games);
    if (statsMemo.size > 40) statsMemo.clear();
    statsMemo.set(mk, out);
    return out;
  };
  function statsCalc(games) {
    const tally = {};
    const get = (T, n) => { const k = T.pid + '¦' + n; return tally[k] = tally[k] || { n, t: T, j: 0, g: 0, a: 0, og: 0, pg: 0, ht: 0, y: 0, r: 0, rs: 0, rn: 0, motm: 0, cs: 0, gc: 0, gk: 0, sv: 0, best: null }; };
    (games || []).forEach(gm => {
      if (!gm || !gm.A || !gm.B || !gm.r) return;
      const s = V40.futEnsure(gm.id, gm.A, gm.B, gm.sc, gm.r);
      if (!s) return;
      const ins = (s.subs || []).map(x => [x[1], x[3]]);
      [[s.la, gm.A, 'a'], [s.lb, gm.B, 'b']].forEach(([l, T, sd]) => {
        (l || []).forEach((n, i) => { if (!n) return; const p = get(T, n); p.j++; if (i === 0) { p.gk++; const conc = sd === 'a' ? s.gb : s.ga; p.gc += conc; if (!conc) p.cs++; p.sv += (s.miss || []).filter(m => m[1] !== sd).length; } });
        ins.filter(x => x[0] === sd).forEach(x => { if (x[1]) get(T, x[1]).j++; });
      });
      const per = {};
      (s.ev || []).forEach(e => {
        const T = e[1] === 'a' ? gm.A : gm.B;
        if (e[4] === 'og') { const O = e[1] === 'a' ? gm.B : gm.A; if (e[2]) get(O, e[2]).og++; return; }
        if (e[2]) { const p = get(T, e[2]); p.g++; const k = T.pid + '¦' + e[2]; per[k] = (per[k] || 0) + 1; }
        if (e[3]) get(T, e[3]).a++;
        if (e[4] === 'p' && e[2]) get(T, e[2]).pg++;
      });
      Object.keys(per).forEach(k => { if (per[k] >= 3) tally[k].ht++; });
      (s.cards || []).forEach(c => { const T = c[1] === 'a' ? gm.A : gm.B; if (c[2]) get(T, c[2])[c[3] === 'r' ? 'r' : 'y']++; });
      if (s.pr) Object.keys(s.pr).forEach(side => Object.keys(s.pr[side] || {}).forEach(n => { const T = side === 'a' ? gm.A : gm.B; const p = get(T, n); const v = s.pr[side][n]; p.rs += v; p.rn++; if (!p.best || v > p.best.v) p.best = { v, id: gm.id, A: gm.A, B: gm.B, sc: [s.ga, s.gb] }; }));
      if (s.motm) { const T = s.motm[0] === 'a' ? gm.A : gm.B; get(T, s.motm[1]).motm++; }
    });
    return Object.values(tally);
  }
  V40.futScorers = games => V40.futPlayerStats(games).filter(p => p.g > 0).sort((x, y) => y.g - x.g || x.j - y.j || x.n.localeCompare(y.n));
  // tabela (gols ou assistências) — o nome abre a ficha do personagem
  // classificação dos times dentro de um campeonato (pelos jogos dele): pontos ▸ saldo ▸ gols pró
  V40.futTeamOrder = function (games) {
    const t = {};
    const g = pid => t[pid] = t[pid] || { p: 0, sg: 0, gp: 0 };
    (games || []).forEach(gm => {
      if (!gm || !gm.A || !gm.B || !gm.r) return;
      const [ga, gb] = V40.futGoals(gm.sc, gm.r);
      const A = g(gm.A.pid), B = g(gm.B.pid);
      A.gp += ga; B.gp += gb; A.sg += ga - gb; B.sg += gb - ga;
      if (gm.r === 'a') A.p += 3; else if (gm.r === 'b') B.p += 3; else { A.p++; B.p++; }
    });
    const order = Object.keys(t).sort((x, y) => t[y].p - t[x].p || t[y].sg - t[x].sg || t[y].gp - t[x].gp);
    const pos = {}; order.forEach((pid, i) => { pos[pid] = i; });
    return pos;
  };
  // top 10 sem empate de posição: mais gols (ou assistências) ▸ menos jogos ▸ time melhor colocado no campeonato
  V40.futRankHtml = function (rows, field, max, teamPos) {
    max = max || 10;
    teamPos = teamPos || {};
    const tp = p => (teamPos[p.t.pid] != null ? teamPos[p.t.pid] : 9999);
    const L = rows.filter(p => p[field] > 0).sort((x, y) => y[field] - x[field] || x.j - y.j || tp(x) - tp(y) || x.n.localeCompare(y.n));
    if (!L.length) return `<p class="v40-muted" style="margin:4px 0;">${field === 'g' ? 'Nenhum gol ainda.' : 'Nenhuma assistência ainda.'}</p>`;
    return L.slice(0, max).map((p, i) => {
      const pos = i + 1;
      const medal = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : pos + 'º';
      return `<div class="v40-row"><span style="width:2.2em;text-align:center;">${medal}</span><button class="v40-linkbtn" data-player="${V40.esc(p.t.pid)}¦${V40.esc(p.n)}" style="flex:1;text-align:left;background:none;border:0;color:inherit;padding:0;font:inherit;cursor:pointer;"><b style="text-decoration:underline dotted;">${V40.esc(p.n)}</b><br><small class="v40-muted">${p.t.icon || ''} ${V40.esc(p.t.name)}</small></button><span style="font-family:'JetBrains Mono',monospace;white-space:nowrap;text-align:right;"><b>${p[field]} ${field === 'g' ? '⚽' : '🅰️'}</b><br><small class="v40-muted">${p.j} jogo${p.j === 1 ? '' : 's'}</small></span></div>`;
    }).join('');
  };
  // ☁️ os jogos simulados vão pra nuvem junto com a sincronização (4 partes, pra caber), e voltam em qualquer aparelho
  const SHARDS = 4;
  const shardOf = id => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % SHARDS; };
  let futSyncing = false;
  V40.futSyncCloud = async function (db, docBase) {
    if (futSyncing || !db || !docBase) return;
    futSyncing = true;
    try {
      const local = simsGet();
      let got = 0, changed = false;
      const parts = await Promise.all(Array.from({ length: SHARDS }, (_, i) => db.collection('syncs').doc(docBase + '-fut' + i).get().catch(() => null)));
      const remote = {};
      parts.forEach(sn => { try { if (sn && sn.exists) Object.assign(remote, JSON.parse(sn.data().sims || '{}')); } catch (e) {} });
      Object.keys(remote).forEach(id => { const r = remote[id], l = local[id]; if (r && r.s && (!l || (r.at || 0) > (l.at || 0))) { local[id] = r; got++; } });
      const dirty = new Set();
      Object.keys(local).forEach(id => { const r = remote[id], l = local[id]; if (!r || (l.at || 0) > (r.at || 0)) dirty.add(shardOf(id)); });
      if (got) { try { simsSet(local); changed = true; } catch (e) {} }
      for (const i of dirty) {
        const part = {};
        Object.keys(local).forEach(id => { if (shardOf(id) === i) part[id] = local[id]; });
        await db.collection('syncs').doc(docBase + '-fut' + i).set({ sims: JSON.stringify(part), at: new Date().toISOString() });
      }
      if (changed && document.getElementById('tabLiga') && V40.renderLiga) { try { V40.renderLiga(); } catch (e) {} }
    } catch (e) {} finally { futSyncing = false; }
  };
  V40.futForget = function (id) { try { const all = simsGet(); delete all[id]; simsSet(all); } catch (e) {} };
  // botão 📺 pra qualquer jogo: o simulado é revisto igualzinho; o decidido na mão (ou antigo)
  // vira um jogo com o placar que ficou (gols em minutos sorteados)
  V40.futReplayBtn = function (id, A, B, score, r) {
    if (!A || !B) return '';
    const s = V40.futEnsure(id, A, B, score, r);
    if (!s) return '';
    return V40.futWatchBtn(s, A, B, true);
  };

  // de onde vem o elenco de um time da Liga do Infinito
  V40.teamCastDesc = function (t) {
    if (!t || !t.items || !t.items[0]) return null;
    const it = t.items[0];
    if (t.kind === 'serie') return { type: 'season', it, season: typeof t.season === 'number' ? t.season : 1 };
    // episódio avulso (ex.: What If…? T2E7): elenco daquele episódio
    const c = V40.catOf ? V40.catOf(it) : null;
    if (c && c.type === 'ep' && c.x && c.x.s && c.x.e) return { type: 'ep', it, s: +c.x.s, n: +c.x.e };
    return { type: 'movie', it };
  };
  // força de um time da Liga do Infinito: média das notas (episódios da temporada, ou nota do filme)
  V40.teamStrength = function (t) {
    if (!t || !t.units) return null;
    const vals = [];
    // filme: nota do filme · série: nota da série no geral (se já tiver), senão média dos episódios
    // desempate (pedido em 09/12/2026): ♥ favorito +0,3 · nota acima de 10 (10,1 a 10,5)
    t.units.forEach(u => {
      const it = u.it || {};
      const bonus = it.favorite ? 0.3 : 0;
      if (typeof it.rating === 'number' && it.rating > 0) { vals.push(Math.min(10, it.rating) + bonus); return; }
      const eps = Array.isArray(it.epRatings) ? it.epRatings.slice(u.from || 0, u.to == null ? undefined : u.to).filter(v => typeof v === 'number') : [];
      if (eps.length) vals.push(eps.reduce((a, b) => a + b, 0) / eps.length + bonus);
    });
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
})();
