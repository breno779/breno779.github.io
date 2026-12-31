# Maré de Neon — Porto Aurora

Jogo 3D de ação em mundo aberto, para navegador, **100% original**. Você é
**Vera Solano**, mecânica de barcos que volta à cidade costeira tropical de
**Porto Aurora** atrás do irmão desaparecido — e acaba puxando o fio de um
esquema do **Sindicato Coral** sob o neon da orla.

Feito com **TypeScript + Vite + Three.js (WebGL)**, **Web Audio API** e
**localStorage**. Saída é um **site estático**, sem backend. Roda em notebook
intermediário e em celular com navegador moderno.

---

## Como jogar (preview / rodar)

O jogo é publicado dentro deste repositório na pasta **`/mare-de-neon/`** (build
pronto). Em GitHub Pages fica acessível em `…/mare-de-neon/`.

### Rodar o build pronto localmente
```bash
# a partir da raiz do repositório
npx serve mare-de-neon          # ou: python3 -m http.server -d mare-de-neon 8099
# abra http://localhost:8099/
```

### Desenvolvimento (código-fonte em `mare-de-neon-src/`)
```bash
cd mare-de-neon-src
npm install
npm run dev        # servidor de desenvolvimento (http://localhost:5173)
npm run build      # gera o build estático em ../mare-de-neon/
npm run preview    # serve o build em ../mare-de-neon/
```

No celular: abra a URL do jogo; os **controles de toque** aparecem
automaticamente (manche à esquerda, giro de câmera à direita, botões de ação).

---

## Controles

| Tecla | Ação |
|-------|------|
| **WASD** | Mover (a pé) / Dirigir |
| **Mouse** | Girar a câmera (clique na tela para travar o cursor) |
| **Shift** | Correr |
| **Espaço** | Pular / Freio de mão |
| **E** | Entrar / sair de veículos |
| **Botão esq. do mouse** | Ação principal (oficina, foto) |
| **Botão dir. do mouse** | Ação secundária |
| **Tab** | Mostrar objetivo atual |
| **M** | Mapa |
| **P** | Pausar |
| **N** | Modo foto (AÇÃO captura a imagem) |
| **F11** | Tela cheia |

Os controles podem ser **remapeados** em *Pausa → Controles* (clique no comando
e aperte a tecla nova).

---

## Funcionalidades

- Personagem **em terceira pessoa** com câmera orbital e correção contra paredes.
- Cidade **compacta e densa**: centro com neon, bairro residencial, zona
  industrial, praia, marina, orla, pequenas ilhas e mar aberto.
- **Veículos dirigíveis** (compacto, sedã, esportivo, caminhonete, moto, lancha),
  com física arcade, entrada/saída, colisão, faróis e pesos diferentes.
- **Trânsito** simplificado e **pedestres** com FSM (vagar / fugir).
- **Sistema de procurado de 0 a 6 estrelas**: patrulhas, perseguição, reforços,
  bloqueios, **helicóptero** (4★+), perda de linha de visão e **redução gradual**
  do nível quando você se esconde.
- **7 missões** com objetivos, marcadores, diálogos originais, sucesso/falha,
  recompensas e reinício — incluindo **final com duas consequências**.
- **Oficina** para reparar e melhorar o veículo (velocidade/aceleração).
- **Ciclo de dia e noite** contínuo, **chuva** dinâmica, iluminação urbana e
  faróis à noite.
- **HUD original**: minimapa, objetivo, dinheiro (AU$), vida, fôlego,
  velocímetro, estrelas de procurado, relógio, mensagens e marcador de destino.
- **Mapa** com waypoint, **modo foto**, **salvamento local** (localStorage) com
  autosave.

### Missões
1. **Primeira Maré** — introdução (andar, entrar no veículo, dirigir).
2. **Perseguição na Orla** — fuga de carro, perca as estrelas.
3. **Carga Afundada** — missão de **lancha** entre boias ao largo.
4. **Ferro-Velho** — recuperação na **zona industrial** e fuga.
5. **Estrada da Serra** — corrida contra o tempo por postos de controle.
6. **Infiltração Noturna** — chegar sem levantar procurado demais.
7. **Maré Alta** — final com **dois desfechos** (justiça × liberdade).

---

## Qualidade gráfica

Três níveis (menu inicial e *Pausa → Configurações*): **Baixa / Média / Alta**.
Ajustam resolução, sombras, distância de desenho, nº de pedestres/tráfego e os
efeitos. Cada efeito também tem **interruptor próprio**:

- **PBR** (metal/vidro/pintura), **normal maps** (asfalto/concreto/areia),
  **shadow maps** dinâmicos, **materiais emissivos** (neon/faróis/letreiros),
  **IBL** (ambiente para reflexos), **clear coat** (pintura dos veículos),
  **reflexos** aproximados na água, **partículas** (chuva/respingo/fumaça),
  **HDR bloom**, **luz volumétrica** aproximada e **motion blur**.

Todos os efeitos têm versão simplificada e podem ser desligados — estabilidade e
jogabilidade vêm antes do efeito.

## Nova partida

Menu inicial → **Nova partida** (apaga o save local e começa do zero). Para
continuar de onde parou, use **Continuar**. O jogo salva sozinho a cada ~25 s e
em *Pausa → Salvar jogo*.

---

## Limitações conhecidas

- A física é **arcade** (não simulação realista) — escolha por diversão e
  estabilidade no celular; não usa Rapier (colisões próprias leves em XZ).
- A **"Estrada da Serra"** é um circuito costeiro plano (o terreno é
  majoritariamente plano; elevação de serra é simplificada).
- Reflexos são **aproximados** (fresnel + reflexo do céu na água), não reflexão
  planar completa, para manter desempenho em celulares.
- Luz volumétrica é **aproximada** por névoa + brilho do sol no shader do céu.
- NPCs usam FSM simples e navegação por grafo de ruas (sem NavMesh completo).
- Combate direto não é o foco; o conflito central é perseguição/fuga.
- `?debug` na URL ativa atalhos de QA (apenas para testes).

## Tecnologias

TypeScript · Vite · Three.js / WebGL · Web Audio API · localStorage ·
pós-processamento (UnrealBloomPass / AfterimagePass) · PMREM (IBL).

Licenças e origem de todos os assets: ver **[CREDITS.md](./CREDITS.md)**.
