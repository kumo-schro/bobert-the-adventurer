import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { ashlarTexture, texturedVoxelMaterial, grassMaterial, sandMaterial } from '../core/textures.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { Eel } from '../entities/Eel.js';
import { Gargoyle } from '../entities/Gargoyle.js';
import { addWild } from '../entities/Monster.js';
import { islandGround, bushOrRock, smallIslandEdge } from './SmallIsland.js';
import { Heightfield, slopeBuilders, slopeMeshes } from './terrain.js';
import { SEED, PLACES, SEA } from '../config.js';
import { lantern, pennants } from './Harbor.js';
import { glowMaterial } from './Village.js';

const CELL = 0.5; // the tower and stairs are built from half-size voxels
const TOWER_RADIUS = 5.5;
const STAIR_WIDTH = 2;
const STEPS = 52;
const STEP_HEIGHT = 0.5;
const TOP = STEPS * STEP_HEIGHT; // height of the tower's roof (the last step is level with it)
const SWEEP = THREE.MathUtils.degToRad(340); // the stairs wrap almost all the way round
const STAIR_START = Math.PI; // the first step faces west, toward the dock

const STONE = ['#c9c2b5', '#b8b1a4', '#d3ccbf', '#aaa497'];
const VIOLET = '#7546bd';
const BRASS = '#ffc651';

const stoneMaterial = texturedVoxelMaterial(ashlarTexture); // cut stone walls, cobbles on top

const snap = (v) => (Math.floor(v / CELL) + 0.5) * CELL;

// Inlay the existing bricks. A faceted crystal over each stretch of the spiral hints
// at the prize on the roof. The west one faces the dock, just above the first step.
function mosaic(x, y, z, stone) {
  const across = Math.min(Math.abs(x), Math.abs(z));
  if (y === TOP - 1.5) return VIOLET;
  if (y === TOP - 1) return BRASS;
  if (across > 1.75 || y > TOP - 1) return stone;
  const middle = Math.abs(x) > Math.abs(z) ? (x < 0 ? 11 : 19) : (z < 0 ? 15 : 23);
  const up = y + CELL / 2 - middle;
  if (up < across - 5 || up > 4.5) return stone;
  const diamond = across * 2 + Math.abs(up);
  if (diamond < 2.5) return (Math.abs(x) > Math.abs(z) ? z : x) < 0 ? '#a6fcff' : '#39b5ea';
  if (diamond < 3.5 || up < across - 4.5 || up > 4) return BRASS;
  return across > 1.5 ? '#473274' : VIOLET;
}

/**
 * A little island out at sea with a tall old stone tower. Stairs spiral up the outside to the
 * roof, where the mystery crystal sits. Stone gargoyles perch on the tower and electric eels
 * guard the water around it. Registers as walkable land; `crystalSpot` is where the crystal goes.
 */
export class TowerIsland extends Entity {
  constructor({ x, z, radius } = PLACES.towerIsland) {
    super();
    this.center = { x, z };
    this.stairCell = CELL; // ground warnings follow the half-size stair blocks
    this.swimFromShore = true; // you can walk off the beach into the sea to swim home
    this.radius = radius;
    this.rng = createRng(SEED + 41);
    this.crystalSpot = new THREE.Vector3(x, TOP + 0.5, z);
    this.eelSpots = [];
    this.gargoyleSpots = [];
    // Two headlands sticking out east (away from the dock and the eels' rocks), with hills and a
    // little rocky plateau; flat all round the tower.
    this.edge = smallIslandEdge(radius, SEED + 42, {
      wobble: 0.15,
      lobes: [{ angle: -0.5, width: 0.7, length: 9 }, { angle: 0.75, width: 0.55, length: 6 }],
    });
    this.field = new Heightfield({ center: { x, z }, reach: radius + 18, edge: this.edge, seed: SEED + 43, hills: 2.5, hillScale: 11, cliffs: 1.5, cliffScale: 14, cliffAmount: 0.35, shore: 5, rise: 5, flatBlend: 4 });
    this.field.keepFlat(x, z, TOWER_RADIUS + STAIR_WIDTH + 3);
    this.field.compute();
    this.build();
  }

  onAdd(game) {
    game.lands.push(this);
    game.towerIsland = this;
    game.cameraBlockers.push(this.towerMesh);
    for (const spot of this.eelSpots) addWild(game, () => new Eel(spot));
    for (const spot of this.gargoyleSpots) {
      addWild(game, () => {
        const gargoyle = new Gargoyle(spot);
        gargoyle.perchFacing = spot.facing;
        gargoyle.avoid = this; // flies round the tower, not through its walls
        return gargoyle;
      });
    }
  }

  /** If stone blocks the way, head for a point outside the next bend. The
   * same line of sight prevents a perched statue striking through the roof. */
  routeFlight(pos, goal) {
    const dx = goal.x - pos.x, dz = goal.z - pos.z;
    const samples = Math.ceil(Math.hypot(dx, dz) / (CELL * .75));
    for (let i = 1; i < samples; i++) {
      const t = i / samples;
      const floor = this.towerHeightAt(pos.x + dx * t, pos.z + dz * t);
      if (floor === null || floor <= pos.y + (goal.y - pos.y) * t + .05) continue;
      const { x, z } = this.center;
      const at = Math.atan2(pos.z - z, pos.x - x);
      const turn = Math.atan2(goal.z - z, goal.x - x) - at;
      const around = at + THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.55, .55);
      const outside = TOWER_RADIUS + STAIR_WIDTH + 1;
      const y = goal.y >= TOP ? Math.max(TOP + 1.5, goal.y) : goal.y;
      goal.set(x + Math.cos(around) * outside, y, z + Math.sin(around) * outside);
      return true;
    }
    return false;
  }

  /** Resolve a sideways impact before the generic hill check can lift a
   * gargoyle to the top of the column. It can still fly up over a step. */
  keepOutOfTower(pos, prevX, prevZ) {
    if (pos.y >= TOP + 1) return;
    const dx = pos.x - this.center.x, dz = pos.z - this.center.z;
    const d = Math.hypot(dx, dz);
    const min = TOWER_RADIUS + CELL;
    if (d > 0 && d < min && pos.y < TOP && Math.hypot(prevX - this.center.x, prevZ - this.center.z) >= min - .01) {
      pos.x = this.center.x + dx * min / d;
      pos.z = this.center.z + dz * min / d;
    }
    const limit = pos.y + STEP_HEIGHT;
    if ((this.towerHeightAt(pos.x, pos.z) ?? -Infinity) <= limit) return;
    // Slide along the free edge. Rolling back both axes traps a diving
    // statue on the corner of its stair, high above a player at the foot.
    if ((this.towerHeightAt(prevX, pos.z) ?? -Infinity) <= limit) pos.x = prevX;
    else if ((this.towerHeightAt(pos.x, prevZ) ?? -Infinity) <= limit) pos.z = prevZ;
    else {
      pos.x = prevX;
      pos.z = prevZ;
    }
  }

  /** On the island (keeping off the wet beach edge like the main island does)? */
  isInside(x, z, margin = 0) {
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edge(dx, dz) - 2 - margin;
  }

  /** Height of the ground: the tower and its stairs, else the hills. null off the island. */
  heightAt(x, z) {
    const h = this.towerHeightAt(x, z);
    if (h !== null) return h;
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  /** The hills alone (see Game.hillHeightAt): the tower turns see-through for the camera instead. */
  hillHeightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  /** Height of the tower roof, the parapet and each stair. null on plain ground. */
  towerHeightAt(x, z) {
    const cx = snap(x) - this.center.x;
    const cz = snap(z) - this.center.z;
    const d = Math.hypot(cx, cz);
    if (d < 0.6) return TOP + 0.5; // the crystal's pedestal
    if (d < TOWER_RADIUS) return this.isParapet(cx, cz, d) ? TOP + 1 : TOP;
    if (d < TOWER_RADIUS + STAIR_WIDTH) {
      const step = this.stepAt(cx, cz);
      return step === null ? null : (step + 1) * STEP_HEIGHT;
    }
    return null;
  }

  /** Which stair (0 = bottom) is at this spot around the tower, or null for the gap. */
  stepAt(cx, cz) {
    let a = Math.atan2(cz, cx) - STAIR_START;
    a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const step = Math.floor(a / (SWEEP / STEPS));
    return step < STEPS ? step : null;
  }

  /** Wooden posts and a handrail along the outside edge of the stairs, all the way up. */
  buildRailing(b, glow) {
    const { x: X, z: Z } = this.center;
    const r = TOWER_RADIUS + STAIR_WIDTH - 0.12;
    const tops = [];
    for (let i = 1; i < STEPS; i += 2) {
      const a = STAIR_START + (i + 0.5) * (SWEEP / STEPS);
      const floor = (i + 1) * STEP_HEIGHT;
      const x = X + Math.cos(a) * r;
      const z = Z + Math.sin(a) * r;
      b.box(x, floor + 0.5, z, 0.14, 1, 0.14, '#6b4226'); // post
      if (i % 8 === 1) lantern(b, glow, x, floor + 1, z);
      tops.push(new THREE.Vector3(x, floor + 1, z));
    }
    const dir = new THREE.Vector3();
    const along = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i + 1 < tops.length; i++) {
      dir.subVectors(tops[i + 1], tops[i]);
      const length = dir.length();
      const mid = tops[i].clone().addScaledVector(dir, 0.5);
      const q = new THREE.Quaternion().setFromUnitVectors(along, dir.normalize());
      b.box(mid.x, mid.y, mid.z, length + 0.1, 0.1, 0.1, '#a0703f', q); // handrail
    }
  }

  /**
   * The railing stops you walking off the side of the stairs (or off their top end) once you're
   * up off the ground. Called by the player before each step.
   */
  railingBlocks(from, x, z) {
    if (from.y < 0.75) return false; // on the bottom step you can still hop off
    const { x: X, z: Z } = this.center;
    const d0 = Math.hypot(from.x - X, from.z - Z);
    if (d0 > TOWER_RADIUS + STAIR_WIDTH) return false; // not on the tower
    // Never drop off onto a much lower step (from the edge of the roof, or across the spiral): a
    // roll used to carry you off the roof and down ten steps.
    // (A gap in the stairs, where heightAt() is null, drops all the way to the ground.)
    const h = this.towerHeightAt(x, z) ?? 0;
    if (h < from.y - 1.2 && from.y - (this.towerHeightAt(from.x, from.z) ?? 0) < 0.6) return true;
    if (d0 < TOWER_RADIUS - 0.3) return false; // on the roof
    const d1 = Math.hypot(x - X, z - Z);
    if (d1 > TOWER_RADIUS + STAIR_WIDTH - 0.3) return true; // over the side
    return d1 >= TOWER_RADIUS && this.stepAt(snap(x) - X, snap(z) - Z) === null; // off the top end
  }

  /** The low wall round the roof, with an opening where the stairs arrive. */
  isParapet(cx, cz, d) {
    if (d < TOWER_RADIUS - CELL) return false;
    const arrive = STAIR_START + SWEEP - SWEEP / STEPS / 2;
    const a = Math.atan2(cz, cx);
    const off = Math.atan2(Math.sin(a - arrive), Math.cos(a - arrive));
    return Math.abs(off) > 0.5;
  }

  build() {
    const { rng } = this;
    const ground = new VoxelBuilder(); // bushes and rocks
    const land = { grass: new VoxelBuilder(), sand: new VoxelBuilder(), ...slopeBuilders() };
    const tower = new VoxelBuilder();
    const { x: X, z: Z } = this.center;
    const r = this.radius;

    islandGround(land, rng, X, Z, r, { edge: this.edge, field: this.field });
    for (let i = 0; i < 12; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(TOWER_RADIUS + STAIR_WIDTH + 1.5, this.edge(Math.cos(a), Math.sin(a)) - 4);
      const x = X + Math.cos(a) * d;
      const z = Z + Math.sin(a) * d;
      bushOrRock(ground, rng, x, z, this.field.heightAt(x, z));
    }

    // Rocky spots in the water around the island: that's where the eels live.
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 0.55 + i * (Math.PI * 0.32); // spread around the side facing the dock
      const d = r + 4;
      const x = X + Math.cos(a) * d;
      const z = Z + Math.sin(a) * d;
      for (let k = 0; k < 4; k++) {
        const rx = x + rng.range(-1.5, 1.5);
        const rz = z + rng.range(-1.5, 1.5);
        const h = rng.range(0.6, 1.6);
        const top = SEA.level + h - 1;
        tower.box(rx, (top + SEA.floor) / 2, rz, rng.range(0.8, 1.6), top - SEA.floor, rng.range(0.8, 1.6), vary(rng.pick(STONE), rng, 0.08));
      }
      if (i === 0 || i === 2) this.eelSpots.push({ x: X + Math.cos(a) * (d - 0.5), z: Z + Math.sin(a) * (d - 0.5) });
    }

    // The tower and stairs, column by column on the half-size grid.
    const reach = TOWER_RADIUS + STAIR_WIDTH;
    for (let cx = -reach; cx <= reach; cx += CELL) {
      for (let cz = -reach; cz <= reach; cz += CELL) {
        const x = snap(X + cx);
        const z = snap(Z + cz);
        const lx = x - X;
        const lz = z - Z;
        const d = Math.hypot(lx, lz);
        if (d >= reach) continue;
        const h = this.towerHeightAt(x, z);
        if (h === null) continue;

        if (d < TOWER_RADIUS) {
          const shell = d > TOWER_RADIUS - CELL * 1.5;
          if (d < 0.6) {
            tower.box(x, (TOP + 0.5) / 2, z, CELL, TOP + 0.5, CELL, '#9d968a'); // pedestal
            continue;
          }
          if (!shell) {
            // Compass rose set flush into the roof around the crystal.
            const wood = vary('#a06c3b', rng, 0.05);
            const spoke = Math.min(Math.abs(lx), Math.abs(lz));
            const board = d > 4 ? VIOLET : d > 3.5 || spoke < 0.5 ? BRASS : d + spoke < 2.7 ? VIOLET : wood;
            tower.box(x, TOP / 2, z, CELL, TOP, CELL, board);
            continue;
          }
          // Outer wall, brick by brick, with dark window slits and a door.
          const angle = Math.atan2(lz, lx);
          for (let y = 0; y < h; y += CELL) {
            let color = vary(rng.pick(STONE), rng, 0.05);
            const facing = (k) => Math.abs(Math.atan2(Math.sin(angle - k), Math.cos(angle - k))) < 0.18;
            if (y >= 3 && y < 4 && (facing(0.4) || facing(2.5))) color = '#2b3a55'; // windows
            if (y >= 6.5 && y < 7.5 && facing(-1.7)) color = '#2b3a55';
            if (y >= 10 && y < 11 && (facing(1.2) || facing(-0.6))) color = '#2b3a55';
            if (y < 1.5 && facing(STAIR_START - 0.17)) color = y < 1 ? '#7a4a24' : '#5e3b22'; // door
            if (Math.abs(y - 5) < 0.01 || Math.abs(y - 9.5) < 0.01 || Math.abs(y - (TOP - 1)) < 0.01) color = '#9d968a'; // stone bands
            tower.box(x, y + CELL / 2, z, CELL, CELL, CELL, mosaic(lx, y, lz, color));
          }
          continue;
        }
        // A stair: stone column with a wooden tread on top.
        tower.box(x, (h - 0.1) / 2, z, CELL, h - 0.1, CELL, vary(rng.pick(STONE), rng, 0.04));
        tower.box(x, h - 0.05, z, CELL, 0.1, CELL, vary('#b07a45', rng, 0.05));
      }
    }

    // Gargoyle perches: on the parapet, and on stone ledges sticking out of the wall above the stairs.
    const arrive = STAIR_START + SWEEP;
    for (const off of [1.2, 2.4, 3.6, 4.8]) {
      const a = arrive + off;
      this.gargoyleSpots.push({ x: X + Math.cos(a) * (TOWER_RADIUS - 0.3), y: TOP + 1, z: Z + Math.sin(a) * (TOWER_RADIUS - 0.3), facing: Math.atan2(Math.cos(a), Math.sin(a)) });
    }
    for (const frac of [0.25, 0.5, 0.75]) {
      const a = STAIR_START + SWEEP * frac;
      const y = (Math.floor((STEPS * frac)) + 1) * STEP_HEIGHT + 2.6;
      const r = TOWER_RADIUS + 0.4;
      tower.box(X + Math.cos(a) * r, y - 0.15, Z + Math.sin(a) * r, 0.9, 0.3, 0.9, '#9d968a'); // ledge
      this.gargoyleSpots.push({ x: X + Math.cos(a) * (r + 0.1), y, z: Z + Math.sin(a) * (r + 0.1), facing: Math.atan2(Math.cos(a), Math.sin(a)) });
    }

    const glow = new VoxelBuilder();
    this.buildRailing(tower, glow);

    // Flag on the roof.
    const pole = { x: X - 1.6, z: Z - 1.6, y: TOP + 3.5, scale: 1.45 };
    tower.box(pole.x, TOP + 2.25, pole.z, 0.15, 4.5, 0.15, '#5e3b22');
    tower.add(pole.x, TOP + 4.5, pole.z, BRASS, 0.3);

    this.object3d.add(
      pennants([pole], VIOLET, BRASS),
      glow.build({ merge: true, material: glowMaterial, castShadow: false }),
      ground.build({ merge: true }),
      land.grass.build({ merge: true, cullBottom: true, castShadow: false, material: grassMaterial }),
      land.sand.build({ merge: true, cullBottom: true, castShadow: false, material: sandMaterial }),
      ...slopeMeshes(land),
    );
    this.towerMesh = tower.build({ merge: true, material: stoneMaterial });
    this.object3d.add(this.towerMesh);
  }
}
