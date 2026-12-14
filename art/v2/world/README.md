# Blender scenery and creatures

From the project root, rebuild the library with Blender 5.2 and its bundled glTF exporter.

```sh
blender -b --factory-startup --python-exit-code 1 --python art/v2/world/build.py
node scripts/guide-portraits.mjs
```

The script starts a fresh scene and exports `public/models/v2/world/grove.glb`. The game uses +Y for height and +Z for forward. The exporter converts those coordinates to Blender and back. Keep object names and pivots stable. Paint vertex colors in the generator so a whole tree can render as one mesh.

- **Orchard and Cedar** stand on the same trunk centers as classic trees. The location generator consumes the original random sequence so saves, trails and collisions agree in both art modes.
- **Meadow and Bloom** use small instanced patches. The camera can skip faraway patches. Outcrop scales to each boulder. The spinning Crystal floats separately above its Waystone.
- **Jelly and JellyFace** share the squash animation. Only the body is translucent so the artifact can show through. Both Webling variants share the same animated SpiderLeg geometry.
- Other creatures use profiles from the [character library](../characters/README.md) for their major forms. Small accents retain simple geometry. Buildings and terrain still use the original construction system.

Use `?art=classic` to compare the original models. Each library can also fall back independently if its download fails.
