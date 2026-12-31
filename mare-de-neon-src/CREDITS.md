# Créditos e Licenças — Maré de Neon

**Maré de Neon** é um jogo original. Cidade (Porto Aurora), personagens,
veículos, facções, história, missões, interface, identidade visual e sons
são criações próprias deste projeto. Nenhum nome, personagem, mapa, logo,
marca, música, diálogo, som, modelo 3D ou interface de franquias existentes
foi usado, copiado ou adaptado.

## Protagonista e mundo (ficção original)
- **Vera Solano** — protagonista, mecânica de barcos que volta a Porto Aurora
  atrás do irmão desaparecido, Tomás.
- Personagens de apoio: **Elias** (oficina), **Dona Lúcia** (marina).
- Facções fictícias: **Sindicato Coral**, **Patrulha Aurora** (polícia),
  **os Fareiros** (vigília comunitária).
- Veículos fictícios: Beija-Flor Zip, Aurora Corrente, Taipa GT, Serra Bronco,
  Vento 350, Corsário 21, Patrulha Aurora.
- Locais fictícios: Porto Aurora, Praia Dourada, Marina Aurora, Bairro das
  Marés, Zona Industrial Barra Seca, Oficina Corrente, Farol dos Fareiros.

## Assets
Todos os assets são **gerados por procedimento em tempo de execução** —
não há arquivos de imagem, modelo 3D ou áudio de terceiros embarcados no jogo:

| Tipo | Como é feito | Origem |
|------|--------------|--------|
| Modelos 3D (personagem, veículos, prédios, cenário) | Geometria primitiva do Three.js montada em código | Original |
| Texturas (asfalto, concreto, areia) + **normal maps** | Canvas 2D + ruído de valor, normais derivadas da altura | Original |
| Céu / água | Shaders GLSL próprios | Original |
| Partículas (chuva, respingo, fumaça, faíscas) | THREE.Points + sprites de glow desenhados em canvas | Original |
| Efeitos sonoros (motor, pneus, colisão, mar, chuva, passos, sirene, UI) | Síntese com a Web Audio API (osciladores + ruído) | Original |
| Interface (HUD, menus, mapa, estrelas de procurado) | HTML/CSS/Canvas desenhados do zero | Original |

Por construção, 100% do conteúdo artístico é original — não depende de bancos
de assets externos (Kenney, Poly Haven, etc.). Caso futuramente sejam
incorporados assets licenciados, eles devem ser listados aqui com a licença.

## Bibliotecas de software (dependências)
| Biblioteca | Versão | Licença |
|------------|--------|---------|
| [three.js](https://threejs.org) | ^0.188.0 | MIT © three.js authors |
| [Vite](https://vitejs.dev) | ^5.4 | MIT |
| [TypeScript](https://www.typescriptlang.org) | ^5.6 | Apache-2.0 |
| @types/three | ^0.188 | MIT |

As licenças MIT e Apache-2.0 permitem uso, modificação e distribuição,
mantendo os avisos de copyright. O texto completo das licenças acompanha
cada pacote em `node_modules/<pacote>/LICENSE`.

## Chaves de API
O jogo é um site estático e **não usa nenhum serviço externo nem chave de
API**. Nenhuma chave está no código ou no repositório.

## Áudio
Nenhuma música, voz, efeito ou sample de terceiros foi utilizado. Todo o
áudio é sintetizado em tempo real.
