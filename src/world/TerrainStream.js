// Only the pictures stream. Heightfields, roads, quest locations and collisions
// stay available even if nobody has visited this island yet.
import * as THREE from 'three';
import { createRng } from '../utils/random.js';
import { surfaces } from './lush/surfaces.js';

const TILE = 32; // aligned with pairs of foliage chunks
const SAMPLE = 4;
const cube = new THREE.BoxGeometry();
const distant = new THREE.MeshLambertMaterial();
const transform = new THREE.Matrix4();
const tint = new THREE.Color();
const frustum = new THREE.Frustum();
const projection = new THREE.Matrix4();

function distance(tile, p) {
  const dx = Math.max(tile.x - p.x, p.x - tile.x - TILE, 0);
  const dz = Math.max(tile.z - p.z, p.z - tile.z - TILE, 0);
  return dx * dx + dz * dz;
}

// Each patch has its own bounds so the renderer skips the ground behind
// the camera, even on a large island. Only the visible instances are drawn.
function makeHorizon(region, tile) {
  const { island, color } = region;
  const { cx, cz } = island.field;
  tile.sampled = true;
  let mesh;
  for (let dx = SAMPLE / 2; dx < TILE; dx += SAMPLE) {
    for (let dz = SAMPLE / 2; dz < TILE; dz += SAMPLE) {
      const x = tile.x + dx, z = tile.z + dz;
      const depth = island.edgeRadius(x - cx, z - cz) - Math.hypot(x - cx, z - cz);
      if (depth < 0) continue;
      if (!mesh) {
        mesh = new THREE.InstancedMesh(cube, distant, (TILE / SAMPLE) ** 2);
        mesh.count = 0;
        mesh.boundingSphere = tile.bounds;
        island.object3d.add(mesh);
        tile.horizon = mesh;
      }
      const h = island.field.heightAt(x, z);
      mesh.setMatrixAt(mesh.count, transform.makeScale(SAMPLE, h + 1, SAMPLE).setPosition(x, (h - 1) / 2, z));
      mesh.setColorAt(mesh.count++, tint.set(color(x, z, depth)));
    }
  }
}

function load(region, tile) {
  const { island, seed } = region;
  // A tile gets the same grass and rock colours whichever direction we arrive from.
  const rng = createRng(seed ^ Math.imul(tile.x, 374761393) ^ Math.imul(tile.z, 668265263));
  const group = new THREE.Group();
  surfaces.beginTile();
  try {
    island.buildGround(group, tile, rng);
  } finally {
    tile.release = surfaces.endTile();
  }
  tile.group = group;
  island.object3d.add(group);
  if (tile.horizon) tile.horizon.visible = false;
  region.loaded.add(tile);
}

function unload(region, tile) {
  tile.release();
  tile.group.removeFromParent();
  // Every geometry here belongs to one patch. Its materials are shared.
  tile.group.traverse(o => o.geometry?.dispose());
  tile.group = tile.release = null;
  if (tile.horizon) tile.horizon.visible = true;
  region.loaded.delete(tile);
}

export class TerrainStream {
  regions = [];
  scenery = [];

  track(island, ...others) {
    this.scenery.push({ field: island.field, roots: [island, ...others].map(e => e.object3d) });
  }

  add(island, seed, color) {
    const tiles = [];
    const { x0, z0, size } = island.field;
    for (let x = Math.floor(x0 / TILE) * TILE; x < x0 + size; x += TILE) {
      for (let z = Math.floor(z0 / TILE) * TILE; z < z0 + size; z += TILE) {
        const bounds = new THREE.Sphere(new THREE.Vector3(x + TILE / 2, 0, z + TILE / 2), TILE);
        tiles.push({ x, z, size: TILE, bounds });
      }
    }
    this.regions.push({ island, seed, color, tiles, loaded: new Set() });
  }

  prepare(game) {
    const camera = game.camera.position;
    const player = game.player.object3d.position;
    const radius = game.graphics.level >= 2 ? 62 : 94;
    // Skip entire off-island subtrees in both the transform and draw passes.
    // Allow extra room for trees, outlying rocks and the illuminated shoreline.
    for (const { field, roots } of this.scenery) {
      const visible = (camera.x - field.cx) ** 2 + (camera.z - field.cz) ** 2 <
        (field.reach + game.camera.far + 80) ** 2;
      for (const root of roots) root.visible = visible;
    }
    for (const region of this.regions) {
      const { island, tiles, loaded } = region;
      const { cx, cz, reach } = island.field;
      const away = Math.hypot(cx - camera.x, cz - camera.z) - reach;
      if (away > game.camera.far + TILE) {
        if (region.active) {
          for (const tile of loaded) unload(region, tile);
          for (const tile of tiles) {
            tile.sampled = false;
            if (!tile.horizon) continue;
            tile.horizon.removeFromParent();
            tile.horizon.dispose();
            tile.horizon = null;
          }
          region.active = false;
        }
        continue;
      }
      region.active = true;
      game.camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(game.camera.projectionMatrix, game.camera.matrixWorldInverse));
      for (const tile of loaded) {
        if (Math.min(distance(tile, camera), distance(tile, player)) > (radius + TILE) ** 2) unload(region, tile);
      }
      // Resolve the landing area synchronously, even on the first frame of a
      // save or teleport. Spread the remaining work over subsequent frames.
      let nearest = null, best = radius ** 2, landed = false;
      for (const tile of tiles) {
        if (tile.group) continue;
        const d = Math.min(distance(tile, camera), distance(tile, player));
        if (d < 7 ** 2) {
          load(region, tile);
          landed = true;
          continue;
        }
        // Sample distant hills only as they come into view. Keep a ring
        // behind the camera too, so a quick turn is inexpensive.
        if (!tile.sampled && (d < radius ** 2 || frustum.intersectsSphere(tile.bounds))) makeHorizon(region, tile);
        if (d < best) {
          nearest = tile;
          best = d;
        }
      }
      if (!landed && nearest) load(region, nearest);
    }
  }
}
