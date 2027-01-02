# Futebol 3D — Beta v2
Código-fonte. O jogo pronto fica em `../futebol-v2/` (gerado; não edite à mão). A v1 está em `../futebol/` (commit `27e00a8`).

- `npm install`, depois `npm run dev` (desenvolver), `npm test` (física e treino) e `npm run build` (gera o jogo).
- `visor.html` mostra o jogador em poses (`?m=corpo|rosto|corrida&v=7|chute`).
- `npm run modelo` refaz o jogador a partir do MakeHuman (ver o topo de `ferramentas/monta_jogador.py`).

| Pasta | O que tem |
|---|---|
| `src/config` | times, física, campo, controles e gráficos: os números para ajustar |
| `src/partida` | bola, jogador, animação, treino e câmera. `fisica.js` e `jogador.js` não dependem de gráficos |
| `src/mundo` | luz, céu e estádio (o bairro entra na etapa 3) |
| `src/save` | preferências (o save da carreira entra na etapa 4) |
| `src/economia` | criada na etapa 4 |
