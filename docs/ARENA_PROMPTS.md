# Arena.ai Battle Mode — Copy-Paste Prompt Kit

> **How to use:** Paste the **same prompt** into 3–4 Arena.ai Battle Mode chats. Pick the single most detailed, charming Studio Ghibli result, merge only that file into `RajdeepSaini/Sketch`, verify `npm run build`, push, and move to the next module.

## Base Template (Always Paste Rules Inline!)

```text
Clone https://github.com/RajdeepSaini/Sketch and read:
- docs/STYLE_AND_DETAIL.md
- docs/MAP_CONTRACT.md
- docs/blueprint_v2.jpg

TASK: Build ONLY `<PATH_TO_ONE_MODULE>` exporting `build<NAME>(opts?: { seed?: number }) -> { group, colliders }`.
Also add a minimal standalone preview mode or test harness ONLY if needed to visually inspect it from all 360° angles. Do NOT rewrite unrelated files.

NON-NEGOTIABLE RULES (even if you skim the docs):
1. Aesthetic: Studio Ghibli hand-drawn coastal town (warm cream plaster, weathered timber, terracotta/slate roofs, crisp ink outlines via EdgesGeometry).
2. Origin (0,0,0) = center of footprint at ground level; front faces +Z; footprint fits inside <W>m x <D>m; extend foundation down to y = -1.2.
3. NO plain flat-colored BoxGeometry walls. Use procedural offscreen <canvas> textures (grain, stains, tiles, wood planks).
4. ALL windows/doors must be recessed >= 0.08m with real frames, sills, and mullions.
5. Include CAUSAL weathering & imperfections:
   - <SPECIFIC_DETAIL_1>
   - <SPECIFIC_DETAIL_2>
   - <SPECIFIC_DETAIL_3>
   - Subtle tilt (0.4°–1.6°), real downspouts, overhanging eaves.
6. Only import `three` (no extra npm packages, no external image URLs). Keep `npm run build` passing.
```

---

## Starter Queue (Run 1 Module at a Time)
1. **`src/game/modules/weathering.ts`** — Shared procedural canvas textures (plaster, aged wood, roof tile, mossy stone, wet sand) + reusable causal detail helpers (plinth moss band, runoff streak decal, seam weed tuft, sagging catenary wire, downspout pipe).
2. **`src/game/modules/bakery.ts`** (`11m × 9m`) — Half-timbered facade, brick chimney w/ soot stain, striped awning w/ drip stain below, chalk A-frame, bread crates + leaning broom + damp mat, recessed shopfront windows, worn step dip.
3. **`src/game/modules/beachPier.ts`** — Wide sandy hangout section, wooden pier on dark wet-ringed pilings, mooring bollards, lanterns, colorful striped umbrellas, mats, rowboats, striped-awning kiosk & wide stone promenade steps.
4. **`src/game/modules/tobisHouse.ts`** (`10m × 9m`) — Cozy lived-in family house for parents + grandparents + Tobi: stepped stone plinth, veranda/porch, sagging awning, potted herbs, laundry line, bike leaning on rail, mailbox, AC unit dripping onto moss patch below.
5. **`src/game/modules/site9Gate.ts`** (`14m × 10m`) — Government-sealed cliffside facility entrance: leaning rusted chain-link fence w/ peeling warning sign, cracked concrete guard booth, ivy swallowing north pillar, gravel turnaround w/ faded paint, hidden sneak-in gap.

