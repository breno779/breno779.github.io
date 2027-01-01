// Service worker da watchlist UCM — deixa o app abrir sem internet depois da primeira vez.
//
// Estratégia:
// - Pedido de recarregar com "?nocache=" (o botão 🔄 do app) nunca passa por aqui, vai
//   direto na rede — respeita a intenção de forçar a versão mais nova.
// - Abrir o app (navegação): tenta rede primeiro (pega atualização na hora se tiver
//   internet) e só cai pro cache se estiver offline.
// - Outros arquivos (manifest, ícones, fontes): serve do cache na hora (rápido) e atualiza
//   o cache em segundo plano pra próxima vez (stale-while-revalidate).
//
// Bump o CACHE_NAME sempre que fizer uma mudança que valha a pena forçar todo mundo a
// buscar de novo (ele mesmo já limpa o cache antigo quando o nome muda).
const CACHE_NAME = 'ucm-watchlist-v40.12.44';
const PAGES = ['index.html', 'principal.html', 'doomsday.html', 'doomsday-essenciais.html'];
// 27/12/2026: os módulos do v40 (visual Disney+, capas clicáveis, fundo novo, Liga…) também ficam
// guardados JÁ na instalação de cada versão. Antes só eram guardados quando a página os pedia, e logo
// depois de uma atualização (cache novo) abrir sem internet deixava o app com o visual antigo.
// A lista abaixo é escrita pelo tools/build_v40.py.
const V40_FILES = ["v40-catalog.js", "v40-core.js", "v40-futcast.js", "v40-futebol.js", "v40-fut2.js", "v40-liga.js", "v40-stats.js", "v40-fun.js", "v40-data.js", "v40-content.js", "v40-sync.js", "v40-pedidos.js", "v40-eps.js", "v40-mundial.js", "v40-fimlista.js", "v40-temporadas.js", "v40-artilharia.js", "v40-numeros.js", "v40-copas.js", "v40-diversao.js", "v40-bet.js", "v40-cron.js", "v40-lista.js", "v40-comemo.js", "v40-telas.js", "v40-guard.js", "v40-extra.js", "v40-system.js", "v40-faxina.js", "v40-ponte.js", "v40-saude.js", "v40-visual.js", "v40-comps.js", "v40-syncui.js", "v40-busca.js", "v40.css"];
const CORE_ASSETS = [
  './',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  ...PAGES.map((p) => `./${p}`),
  ...V40_FILES.map((f) => `./v40o/${f}`),
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // um por um: se um arquivo falhar, os outros continuam guardados (addAll desistia de tudo)
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(CORE_ASSETS.map((u) => cache.add(u).catch(() => {}))))
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.searchParams.has('nocache')) return;

  if (req.mode === 'navigate') {
    // fallback por página: se a rede falhar (offline, ou um 404 momentâneo de deploy) e não
    // tiver essa página específica em cache ainda, cai pro app PRINCIPAL só se for mesmo o
    // app principal que foi pedido — nunca serve o index.html no lugar de outra página (era
    // o bug: qualquer navegação com falha caía sempre no index.html, mesmo pedindo outra
    // lista, mostrando a lista errada).
    const matchedPage = PAGES.find((p) => url.pathname.endsWith('/' + p));
    const fallbackAsset = matchedPage ? `./${matchedPage}` : './index.html';
    event.respondWith(
      fetch(req)
        .then((res) => {
          // só guarda em cache resposta de verdade (200) — um 404 (ex.: página ainda não
          // propagou no deploy) nunca deve virar cache permanente.
          if (res && res.ok) {
            caches.open(CACHE_NAME).then((cache) => cache.put(req, res.clone())).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((res) => res || caches.match(fallbackAsset)))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(req, res.clone())).catch(() => {});
          }
          return res;
        })
        // 26/12/2026: sem internet e sem essa versão exata em cache (ex.: v40o/x.js?b=<build novo>),
        // usa a cópia guardada do mesmo arquivo de outra versão — o app abre completo, nunca "pelado"
        .catch(() => cached || caches.match(req, { ignoreSearch: true }));
      return cached || network;
    })
  );
});
