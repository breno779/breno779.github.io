# Ashlock: The Winter Term

An original 3D top-down action-RPG for the browser — Diablo-style camera and combat set in
**Hollowmere College**, an ancient British school of magic, mid-winter, after dark things have
started to stir beneath the cloisters.

You are **Wren Ashlock**, sixteen, copper curls and a patched teal greatcoat, armed with a
silver tuning fork. Magic here is **Resonance**: you strike notes, and the world answers.

## Play

The game is a static site — just open the built `ashlock/` folder on any web server, or visit the
deployed GitHub Pages path `/ashlock/`.

### Controls
| Input | Action |
|-------|--------|
| `WASD` / Arrows | Move |
| Left mouse | Cast the selected note (aim with the cursor) |
| `1` `2` `3` `4` | Switch note — Glint · Kindle · Gust · Ward |
| `Space` | Attunement dash |
| `E` | Interact |

**Chords:** land two *different* notes on the same foe in quick succession to trigger a combined
effect — Searing, Shatter chains, Firestorm, Aegis, Emberward, Tempest Ward. Scenery fights too:
lit braziers scorch anything cold that strays too close.

## Features
- Dense continuous castle map with landmarks, shortcuts, hidden lore shards and a buried relic.
- Full day/night cycle — torches, windows and braziers wake at dusk, and the dark brings company.
- Falling snow, footprints, dynamic shadows, bloom, fog and a cold winter colour grade.
- Original adaptive score *"The Winter Term"* and all SFX, synthesised live via Web Audio.
- Bilingual UI (Português / English) with English voice-acting-style subtitles.
- Quality tiers (Low / Medium / High) for smooth play on modest laptops.

## Build
```bash
cd ashlock-src
npm install
npm run build   # outputs the static site to ../ashlock
```

## Originality & assets
World, school, characters, spells, creatures, symbols and music are **100% original**. Every 3D
model is procedural geometry built in code (no third-party models, no T-pose risk); all audio is
synthesised at runtime (no files shipped). See [`../CREDITS.md`](../CREDITS.md). No API keys are
present in the repository or the build.
