# Marginalia — Wren's Hollow Map Contract (`blueprint_v2.jpg`)

Reference map: [`docs/blueprint_v2.jpg`](./blueprint_v2.jpg)  
**Coordinate System:** `Y` = up (`1 unit = 1 meter`), **North = `-Z`**, **South = `+Z`**, **West = `-X`**, **East = `+X`**.

## West → East Geography (Approved Layout)
- **WEST (left) — BEACH & OCEAN:** Wide, inviting sandy hangout beach (umbrellas, mats, deck chairs, sand volleyball court, painted rowboats near boathouse, striped-awning kiosk + wide stone steps from promenade, driftwood, dune grass along seawall). Wooden **Pier** extends west into calm water. River mouth empties into the bay.
- **CENTER — DENSE TOWN / CITY (No Empty Gaps):**
  - Waterfront strip (promenade, coastal cafés/shops, boathouse).
  - **Main Street** (N–S) & **Town Square** (central stone well/fountain) with **Bakery**, **Café**, **Post Office**, **Library**.
  - **River** cutting roughly East→West from the cliffside woods straight to the beach under **3 bridges**.
  - **Park** & dense **Residential** neighborhood (varied houses, 2 compact 3-story apartment blocks, alleys, courtyards).
  - **Tobi's House** (family home) tucked near the quiet south-east edge against the cliff base.
  - Full street infrastructure: sidewalks, crosswalks, intersections, streetlights, utility poles + sagging catenary wires, benches, drainage grates, street signs, bus stops.
- **CURVED RIGHT WALL — CLIFF:** Tall, steep curved cliff looming along the entire eastern edge of town (dark rock layers, retaining walls at base, weep-hole moss streaks).
- **EAST (far right, above cliff) — FOREST & SITE 9:** Dense pine forest hiding the fenced, government-sealed **Site 9** concrete research complex.
- **OUTSIDE WORLD CONNECTION:** Paved 2-lane **Road Out →** curves north around the cliff edge up into the forest and exits top-right (town is NOT secluded). A smaller fenced gravel branch splits off to **Site 9**.

## Module Plug-In Contract (Every New Building / Landmark)
Put standalone assets under `src/game/modules/<name>.ts`:

```ts
import * as THREE from 'three';

export interface ModuleOptions {
  seed?: number;
}

/**
 * Origin (0,0,0) = center of footprint at ground level.
 * Front door / main facade faces +Z.
 * Foundation extends down to y = -1.2 (never floats on slopes).
 */
export function build<Name>(opts?: ModuleOptions): {
  group: THREE.Group;
  colliders: Array<[number, number, number, number, number]>; // [minX, minZ, maxX, maxZ, maxY]
}
```
- Keep **only** the requested module in your edit — do **not** rewrite unrelated files.
- Keep `npm run build` passing cleanly.

