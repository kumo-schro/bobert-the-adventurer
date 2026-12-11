# Art direction explorations

Twelve deliberately different looks for Bobert the Adventurer, each rendered as one screenshot
of the **same little island diorama**, so they can be compared side by side. They're
explorations: nothing here is used by the game.

## The shared scene

- `scene.js`: the diorama (no three.js inside). A hilly island in a sea at y = 0, a cottage with a
  purple roof and glowing windows, a big round tree, two pines, rocks, a lantern post, a stone path,
  Bobert (2 units tall, red shirt, blue trousers, sword) and a green slime. It gives you:
  - `terrainHeight(x, z)`, `groundMaterial(x, z, depth)`, material ids `M` and `MATERIALS` (colors)
  - `PRIMS`: every object as simple shapes (box, ellipsoid, cylinder, cone, roof), with a material
  - `materialAt(x, y, z)` and `voxelize(step, { bounds, water, objects })`: the scene as voxels at
    any size (step 1 = today's blocks; 0.125 = eight times finer)
  - `GLSL`: the same scene for ray marchers: `mapScene(p)` → `vec2(distance, material)`,
    `hitMaterial(p, m)`, `terrainHeight(xz)`, `matColor(m)`
  - `FLOWERS` and `TUFTS`: positions for small details; `CAMERA`; `SUN_DIRECTION`
- `common.js`: three.js helpers: `renderer()`, `camera()`, `ready()`, `voxelGeometry(vox)`
  (visible faces only, vertex colors, per-corner AO), `primMeshes(PRIMS)`, `rng(seed)`.
- `00-current.html`: today's look, as the baseline. `_raymarch-example.html`: the smallest raw
  WebGL2 page using `GLSL`.

Every page renders at 1600×900 with the shared camera and sets `window.__ready = true` when
the frame is done.

## Taking the screenshots

```sh
npm i --no-save playwright           # once
npx vite --port 5199 &               # from the repo root
CHROME="<path to a Chromium>" node art/style-directions/shoot.mjs [filter]
```

Screenshots land in `shots/` (JPEG).

## The twelve directions

Each page's top comment has its pitch, techniques and what it would take in the game.

| # | Page | Look | Real-time in the game? |
| --- | --- | --- | --- |
| 01 | `01-microvoxel.html` | Blocks 1/8 the size: real grass blades, cobbles, shingles, bark | Yes, with chunked meshing and LOD (~20–35 ms now, unoptimised) |
| 02 | `02-relief.html` | Today's blocks with baked height/normal maps, parallax and bevels | Yes: easiest drop-in (~4–7 ms) |
| 03 | `03-clay.html` | Ray-marched plasticine (raw WebGL2 SDF) | No; fake it with smooth meshes and thumbprint normals |
| 04 | `04-pathtraced.html` | Path-traced voxels at golden hour (raw WebGL2) | No; bake the lighting into voxels instead |
| 05 | `05-ink.html` | Comic-book ink, cel bands, halftone | Yes (~4–7 ms) |
| 06 | `06-painterly.html` | Oil painting (anisotropic Kuwahara, impasto) | Heavy; half resolution (~6–10 ms) |
| 07 | `07-watercolor.html` | Watercolor picture book | Yes (~5–8 ms) |
| 08 | `08-toybox.html` | Wooden toy diorama, macro photo | Materials yes; photo look needs SSAO and tilt-shift |
| 09 | `09-pixeldither.html` | 400×225 pixel art with palette ramps and Bayer dither | Yes: cheapest of all |
| 10 | `10-neon.html` | Bioluminescent night, glowing block edges, fireflies | Yes (~4–7 ms) |
| 11 | `11-yarnfelt.html` | Knitted and felt craft world, shell fuzz | Partly: fabric yes, fuzz only on characters/trees |
| 12 | `12-lush.html` | Same blocks buried in 180k instanced grass blades, god rays | Yes, within a radius (~2–4 ms grass) |

Note: the shared camera's top edge sits just below the horizon, so pages that wanted a sky
(05–07) bend the sea down past the island to bring one into view.

## In the real game (one branch each)

Six of the directions were started in the actual game (graphics only), each on its own branch off
this one. They were stopped part-way on 2026-12-08 and committed as work in progress: none has
passed `npm test` yet, and frame cost is only partly measured.

Compare them with `node art/game-shots.mjs` (in this branch): it takes the same eight views of the
game (village, closeup, wide, fight, sunset, night, jungle, fire) with the HUD hidden, into
`art/game-shots/<branch name>/`. Today's look is in `art/game-shots/today/`. Every frame is
drawn through `game.render()` (`src/core/Game.js`), so a look's post effects hook in there.

| Branch | From | Where it stopped |
| --- | --- | --- |
| `art/relief-blocks` | 02 | Baked height/normal maps on the blocks. Too slow so far: 52–65 ms a frame at 1080p on an M1 (today 18–24 ms); next was profiling and scaling it down (`src/core/Graphics.js` quality levels). |
| `art/micro-voxels` | 01 | Finer blocks and detail; tuning shadows and the bevel on Bobert's face; mid frame-cost comparison. |
| `art/lush` | 12 | Grass, foliage, motes, thinner haze; latest shots taken; frame cost not measured. |
| `art/comic-ink` | 05 | Outlines and cel colors, plus extra shots (cave, deep, dream, sea, underwater) in `comic-extra/`. Open bug: a swimming Bobert disappears under the solid sea (fix: sea back to 85% see-through). |
| `art/pixel-art` | 09 | Low-res palette and dither; shots done; mid frame-cost comparison. |
| `art/glow-night` | 10 | Glowing nights, water reflections, tuned day and dusk; mid profiling of the glow passes. |

To finish one: check out its branch, run `node art/game-shots.mjs`, measure frame cost against
today, and run `npm run check`.

## What we went with (2026-12-10)

A light mix, in the game on this branch (screenshots in `art/game-shots/picked/`, with a new
`dream` view):

- **A little lush** (not on computers without a graphics card): patches of swaying grass blades, leaves over the tree blocks, a fern or a
  mushroom at the foot of a tree, dune grass and dry tufts (`src/world/lush/`, a lighter take on
  `art/lush`: no ivy, vines, pebbles, haze or motes).
- **Characters with a few more blocks** (from `art/micro-voxels`, as geometry only): a nose,
  eyebrows, ears, a collar, cuffs, a hem, white soles and a fringe on everyone, and extra detail
  on the slime, spider, night bat and gorilla.
- **The dream drawn like a comic**: violet ink outlines, banded light and halftone shade, only up
  in the dream (`src/core/DreamInk.js`).

Cost: about 1.5–3 ms more per frame at 1080p on an M1 (the grass).
