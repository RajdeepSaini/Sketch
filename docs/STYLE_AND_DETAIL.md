# Marginalia — Style & Causal Detail Rules (Read Before Editing)

## Aesthetic
- **Studio Ghibli coastal town** rendered as **true 3D** with hand-drawn ink & warm watercolor paper shading (existing `sketch.ts` / `post.ts` pipeline).
- **Camera-independent:** Every prop and building must read cleanly from **all 360° angles** (no flat 2D billboard cutouts for buildings/characters).
- **Color shift with story & time:** Warm cream/terracotta/sage in daylight (`Wren's Hollow`) → cooler, darker, heavier ink toward the cliff, dusk/night, and `Site 9`.

## Anti-Laziness Bans (Hard Rules)
- **NO** single plain `BoxGeometry` with a flat solid color for walls or buildings.
- **NO** painted sticker windows or doors — **every window/door must be recessed ≥ 0.08 m** with a real frame, sill, and mullions/panes.
- **NO** floating geometry — extend stone foundations/plinths down to **`y = -1.2`** so slopes never reveal gaps.
- **NO** random clutter or randomly scattered weeds/moss.
- **NO** new npm dependencies or external image URLs — use `three` + procedural `<canvas>` textures only.

## Causal Detail Checklist (Required on Every Asset)
Every imperfection must have a **physical cause**:
1. **Dampness & Moss:** Only on north/shaded plinth bottoms, beneath AC unit drip lines, under leaking gutters/awnings, around retaining-wall weep-holes, bridge piers, and tide-line rocks.
2. **Weeds & Grass Tufts:** *Only* along seams (wall-to-pavement, curb cracks, fence posts, abandoned stair edges). Never in the middle of busy asphalt.
3. **Drainage & Weathering:** Overhanging eaves, real gutter downspouts running to the ground, dark water-runoff streaks below sills/awnings, slightly mismatched cement repair patches.
4. **Human Wear & Imperfection:** Subtle tilt (`0.4°–1.6°`), uneven plank/fence heights, worn dips in front steps, slightly crooked signs, curled flyers with tape residue on poles.
5. **Story Clusters:** Group props logically (e.g., shop doorway = milk crates + leaning broom + damp mat + chalk A-frame; bench = scuffed gravel + tilted slat + forgotten cup).
6. **Procedural Textures:** Generate subtle grain, plaster variation, wood planks, stone courses, or roof tiles via offscreen `<canvas>` instead of flat hex fills.

