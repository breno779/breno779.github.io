/* 🎄 Itens comemorativos (24/12/2026)
 * Uma "cópia" de um título que aparece em outro ponto da lista só pra assistir numa data especial.
 * - não conta nos itens da lista (172), na %, no cronograma, na Liga nem em nenhum campeonato
 * - o original continua no lugar dele; quando ele for marcado como visto, recebe sozinho a nota
 *   que você deu no comemorativo (se ainda estiver sem nota)
 */
(function () {
  'use strict';
  if (!window.V40 || window.V40_LIST) return;
  const K = 'comemo';
  // cada comemorativo: aparece logo depois de "after" (texto do item) e copia "of" (key do original)
  const DEFS = [
    { id: 'gotg-natal-2026', of: 'k149', after: /Guardiões da Galáxia Vol\. 2/, title: '🎬 Guardiões da Galáxia: Especial de Festas 🎄', note: '🎄 Comemorativo de Natal' }
  ];
  const all = () => V40.get(K, {}) || {};
  const put = o => V40.set(K, o);
  const orig = d => (typeof items !== 'undefined' ? items : []).find(i => i.key === d.of);
  const fmt = iso => { if (!iso) return ''; const [y, m, dd] = iso.slice(0, 10).split('-'); return `${dd}/${m}/${y.slice(2)}`; };

  function card(d) {
    const st = all()[d.id] || {}, O = orig(d);
    const afterIt = (typeof items !== 'undefined' ? items : []).find(i => d.after.test(i.text || ''));
    const when = afterIt && afterIt.watchStart ? fmt(afterIt.watchStart) : '';
    const el = document.createElement('div');
    el.className = 'item comemo' + (st.done ? ' done' : '');
    el.dataset.comemo = d.id;
    el.innerHTML = `<div class="comemo-row">
        <button class="comemo-check" title="${st.done ? 'Desmarcar' : 'Marcar como visto'}">${st.done ? '✓' : ''}</button>
        <div style="flex:1;min-width:0">
          <div class="item-text" style="${st.done ? 'text-decoration:line-through;opacity:.7' : ''}">${V40.esc(d.title)}</div>
          <div class="comemo-tag">${d.note} · não conta na lista nem nos campeonatos${O ? ` · o original fica em ${fmt(O.watchStart)}` : ''}</div>
          <div class="comemo-rate"><button data-cr="-1">▼</button><span>${st.rating || 0}</span><button data-cr="1">▲</button>${when ? `<span class="comemo-date">▸ ${when}</span>` : ''}</div>
          ${st.rating ? `<small class="v40-muted">Quando você marcar o original como visto, ele recebe essa nota (${st.rating}) sozinho.</small>` : ''}
        </div></div>`;
    el.querySelector('.comemo-check').addEventListener('click', () => {
      const o = all(), s = o[d.id] = o[d.id] || {};
      if (!confirm(`${s.done ? 'Desmarcar' : 'Marcar como visto'}: ${d.title.replace(/^\S+\s/, '')}?`)) return;
      s.done = !s.done; s.doneAt = s.done ? V40.today() : null; put(o); inject();
    });
    el.querySelectorAll('[data-cr]').forEach(b => b.addEventListener('click', () => {
      const o = all(), s = o[d.id] = o[d.id] || {};
      s.rating = Math.max(0, Math.min(10, (s.rating || 0) + (+b.dataset.cr)));
      if (s.rating > 0 && !s.done) { s.done = true; s.doneAt = V40.today(); }
      put(o); inject();
    }));
    return el;
  }
  function inject() {
    document.querySelectorAll('[data-comemo]').forEach(e => e.remove());
    DEFS.forEach(d => {
      const rows = [...document.querySelectorAll('.item')].filter(r => !r.dataset.comemo);
      const row = rows.find(r => { const t = r.querySelector('.item-text'); return t && d.after.test(t.textContent || ''); });
      if (row && row.parentNode) row.parentNode.insertBefore(card(d), row.nextSibling);
    });
  }
  const render0 = window.render;
  if (typeof render0 === 'function') {
    window.render = function () { const r = render0.apply(this, arguments); try { inject(); } catch (e) {} return r; };
  }
  setTimeout(() => { try { inject(); } catch (e) {} }, 1500);

  // original marcado como visto sem nota → recebe a nota do comemorativo
  const save0 = window.save;
  window.save = function () {
    try {
      const o = all();
      DEFS.forEach(d => { const s = o[d.id], O = orig(d); if (s && s.rating && O && O.done && !(O.rating > 0)) O.rating = s.rating; });
    } catch (e) {}
    return save0.apply(this, arguments);
  };

  const css = document.createElement('style');
  css.textContent = `.item.comemo{border:1px dashed #e8b84a;background:linear-gradient(90deg,rgba(232,184,74,.10),transparent)}
  .comemo-row{display:flex;gap:12px;align-items:flex-start;padding:10px 12px}
  .comemo-check{width:30px;height:30px;border-radius:50%;border:2px solid #e8b84a;background:transparent;color:#e8b84a;font-weight:900;flex:0 0 auto}
  .item.comemo.done .comemo-check{background:#e8b84a;color:#111}
  .comemo-tag{font-size:.72rem;color:#e8b84a;margin:2px 0 6px}
  .comemo-rate{display:flex;align-items:center;gap:8px}
  .comemo-rate button{background:#c0392b;color:#fff;border:none;border-radius:8px;padding:4px 10px}
  .comemo-rate span{font-family:ui-monospace,monospace;font-weight:700;min-width:1.5em;text-align:center}
  .comemo-rate .comemo-date{font-weight:500;color:var(--muted);margin-left:6px}`;
  document.head.appendChild(css);
})();
