# Football Manager — projeto Godot (scaffold)

Estrutura inicial do jogo na **Godot 4.x**, gerada a partir dos passos combinados.
Isto é **código-fonte**: para jogar é preciso abrir na Godot e, se quiser web/app,
exportar. Não roda sozinho no GitHub Pages (diferente da versão HTML em `../manager/`).

## Como abrir no seu PC
1. Baixe a **Godot 4.x** em https://godotengine.org/download
2. Abra a Godot → **Importar** → selecione o arquivo `godot/project.godot` desta pasta.
3. Aperte **F5** (Rodar). O menu abre; clique em **Novo Modo Carreira**.
   - A aba **Calendário** lista os 20 clubes reais lidos de `database/teams.json`
     (prova de que a base de dados e o `ClubBadgeLoader` estão integrados).

## O que já está montado
- `project.godot` — cena inicial = `scenes/MainMenu.tscn`, orientação retrato (celular).
- `scripts/ClubBadgeLoader.gd` — carrega escudo por `club_id` com **fallback** para
  `default_shield.png` quando o PNG não existe.
- `database/teams.json` — **modelo aberto** (todo clube jogável, sem moedas), já com a
  Série A 2027 completa (nome, id, cores). Adicione mais ligas no mesmo formato.
- `scenes/MainMenu.tscn` (+ `MainMenu.gd`) — menu com botões Novo Carreira / Sair.
- `scenes/CareerDashboard.tscn` (+ `CareerDashboard.gd`) — abas **Calendário, Elenco,
  Transferências, Táticas** (TabContainer).

## Escudos (badges)
Coloque PNGs em `assets/images/clubs/` com o nome do `id` do clube (ex.: `flamengo.png`).
Se faltar, o loader usa `assets/images/clubs/default_shield.png`. Nenhum escudo real é
distribuído aqui — você adiciona os seus localmente, igual à versão HTML.

## Importante
O editor da Godot é gráfico e **não roda neste ambiente de nuvem** — os passos de
montar/rodar cenas são feitos por você no PC. Aqui eu gero e versiono os arquivos.
