# Bobert and the islanders

Run this from the repository root using Blender 5.2 and its bundled glTF exporter.

```sh
blender -b --factory-startup --python-exit-code 1 --python art/v2/characters/build.py
```

The script builds a fresh Blender scene and writes `public/models/v2/characters/bobert.glb`. It clears the scene, so run it in a new process. The parts off to the sides are spare hairstyles and profiles used for clothing, accessories and beards.

The game mounts each mesh at its own joint. Keep the arm, leg and head origins at their pivots. The script draws in game coordinates with +Y up and +Z forward, converting to Blender coordinates at export. The pack is exclusive to the player.

The vertex attribute `_DYE` uses ten times the palette slot plus a brightness multiplier. Slots 1–5 are skin, shirt, pants, shoes and hair. Zero preserves the painted vertex color. Every actor shares the geometry and has its own palette and pose.

Open the game with `?art=classic` for a comparison. The classic character also loads automatically if the GLB is unavailable or invalid.
