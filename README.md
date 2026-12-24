# Marginalia — Wren's Hollow

Hand-drawn 3D Studio Ghibli-inspired coastal town leading into the abandoned **Site 9, Wing C** cosmic horror mystery. Built with **Three.js + TypeScript + Vite**.

## Quick Start

```bash
npm install
npm run dev
```

Build check:
```bash
npx tsc --noEmit && npm run build
```

## Controls

| Key | Action |
| --- | --- |
| `WASD` / Arrows | Walk (`Shift` to hurry) |
| Mouse drag / lock | Look around |
| `V` | Toggle 3rd-person / 1st-person view |
| `E` | Interact (NPCs, clues, pets, bench, Site 9 gate) |
| `J` | Open / close Tobi's Notebook |
| `F` | Open / close the **Site 9 Pocket Tuner** (`10.0 – 65.0 Hz`) |
| `Q` / `C` (or slider) | Sweep frequencies (`12.4 Hz`, `33.9 Hz`, `58.2 Hz`) |
| `G` | Set down / drop a carried item (for the `"come empty-handed"` warning) |
| `T` / `Shift+T` / `[` `]` | Step or scrub time of day (morning → golden hour → dusk → night) |

## World & Architecture (`docs/blueprint_v2.jpg`)

- **West — Hangout Beach & Wooden Pier:** Carved golden sandy cove, turquoise ocean + surf foam, striped umbrellas & deck chairs, woven mats, sand volleyball court, rowboats, drinks kiosk, wide stone promenade steps, circling gulls, and rolling surf audio.
- **Center — Dense Coastal Town (`25+` unique procedural buildings):**
  - Hero Square & High Street: *Bakery*, *The Linnet Café*, *Post Office* (clock stuck near `3:12`), *Greengrocer*, *Wren's Hollow Public Library*, *Thimble & Thread* (+ humming `12.4 Hz` vending machine), morning market stalls, festoon string lights, storm drains, fire hydrants, bus stop shelter.
  - Residential & Park: *Tobi's Family House*, 2 compact 3-story coastal apartment blocks, varied infill houses, abandoned slate house near the cliff climb, central *Neighborhood Park* (hollow stone fountain basin, swings with worn dirt hollows).
  - Living world: 10 named townspeople (`npc.ts`, day vs. dusk dialogue shifting toward Site 9), stray dog, mother cat + kittens, gulls, river fish, and spatial Web Audio ambience (`ambientAudio.ts`).
- **East — Curved Cliff Wall, Road Out & Site 9:** Walkable stone climbing road (`cliffRoad.ts`) with signpost & dusk crest beacon leading onto the pine-crowned plateau: **Cliff Shrine**, **Site 9 Gate** (bent sneak-in fence), brutalist **Wing C Compound**, and interactive **Wing C Dossier & Ward 3 (`3107`) Keypad** (`facilityOverlay.ts`).

## Arena.ai Modular Workflow Docs

See [`docs/`](./docs/) for the locked blueprint, style/anti-laziness rules, map contract, story bible, and copy-paste Battle Mode prompt kit:
- `docs/blueprint_v2.jpg`
- `docs/STYLE_AND_DETAIL.md`
- `docs/MAP_CONTRACT.md`
- `docs/STORY.md`
- `docs/ARENA_PROMPTS.md`

