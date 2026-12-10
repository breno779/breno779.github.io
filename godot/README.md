# Football Manager — projeto Godot 4

Versão **nativa** do jogo (motor próprio em GDScript). É **código-fonte**: abra na
Godot para jogar/exportar. Não roda sozinho no GitHub Pages (a versão web instantânea
continua em `../manager/`).

## Como abrir e jogar (no seu PC)
1. Baixe a **Godot 4.3** em https://godotengine.org/download
2. Godot → **Importar** → selecione `godot/project.godot`.
3. **F5** (Rodar) → **Novo Modo Carreira** → escolha um clube → painel da carreira.
   - **Calendário**: próxima rodada + botão **Simular rodada** + resultados.
   - **Tabela**: classificação ao vivo (seu clube destacado).
   - **Elenco**: jogadores reais com posição, idade, nota e valor.
   - **Transferências / Táticas**: próximas partes.

## Arquitetura
**Singletons (autoloads)** em `scripts/`:
- `GameData.gd` — carrega `database/world.json`; calcula força/overall e valor do elenco.
- `MatchEngine.gd` — simula uma partida (gols via Poisson a partir de ataque×defesa + mando).
- `Career.gd` — clube escolhido, calendário (returno completo), tabela e progresso da temporada.

**Cenas** em `scenes/` (UI montada em código):
- `MainMenu.tscn` → `ClubSelect.tscn` → `CareerDashboard.tscn`.
- `Test.tscn` — teste headless (simula uma temporada e confere a tabela). Rodar:
  `godot --headless --path godot scenes/Test.tscn`

## Banco de dados
- `database/world.json` — **base viva do jogo**: 9 ligas reais, 177 clubes, ~7.000
  jogadores (Premier League, Championship, LaLiga, Bundesliga, Ligue 1, Primeira Liga,
  Liga Profesional ARG, Brasileirão Série A e B). Nomes, cores e — onde havia dado —
  valores reais de mercado. Modelo **aberto**: todo clube jogável, sem moedas.
  - Ligas com preço real (Transfermarkt): Premier League, Championship, LaLiga.
  - Ligas só com nome/posição (ESPN): notas e valores são **estimados** pelo nível da liga.
- `database/teams.json` — exemplo simples dos passos iniciais (não usado pelo jogo).

## Escudos (badges)
`scripts/ClubBadgeLoader.gd` carrega `assets/images/clubs/<id>.png` com **fallback** para
`default_shield.png`. Nenhum escudo real é distribuído — adicione os seus localmente.

## Próximos passos
Mais ligas no `world.json`, telas de Transferências e Táticas, animação de partida,
e as Partes 4 (finanças) e 5 (carreira/imersão) do GDD.

## Importante
O editor da Godot é gráfico e **não roda no ambiente de nuvem** — a montagem/execução
visual é feita por você no PC. Aqui os arquivos são gerados e validados via Godot headless.
