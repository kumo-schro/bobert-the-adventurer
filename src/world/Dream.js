import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { SEED, PLACES } from '../config.js';

const GRASS = ['#bcebe3', '#efccec', '#d6c8ff', '#c8ebff'];
const ROCK = ['#6b4fa8', '#5a3f94', '#7d5fc0'];
const PAD_TOP = 0.5; // a bounce mushroom's cap is this high
const RAINBOW = ['#ff6b6b', '#ffb36b', '#ffe66b', '#7dff8a', '#6bc6ff', '#b47dff'];
const glowMaterial = new THREE.MeshBasicMaterial();
const glowOptions = { material: glowMaterial, castShadow: false, receiveShadow: false };
const _spark = new THREE.Matrix4();

/**
 * The dream dimension: pastel floating islands high in a starry purple sky, joined by rainbow
 * bridges, with a staircase of cloud stones (you have to jump!) up to a summit. Reached through
 * the portal that opens in the jungle once the Viniac is beaten. Registers as walkable land.
 * Glowing bounce mushrooms launch you high into the air (the player asks `bounceAt`).
 * Exposes `arrive`, `keeperSpot`, `shrineSpot`, `wakeSpot`, `summitSpot`, `starSpots`, `wispSpots`.
 */
export class DreamWorld extends Entity {
  constructor({ x, z, y } = PLACES.dream) {
    super();
    this.center = { x, z };
    this.y = y;
    this.rng = createRng(SEED + 151);
    this.circles = []; // { x, z, r, h }
    this.bridges = []; // { ax, az, bx, bz, w, h }
    this.layout();
    this.build();
  }

  layout() {
    const { x: X, z: Z } = this.center;
    const Y = this.y;
    this.circles.push({ x: X, z: Z, r: 13, h: Y }); // the hub
    this.satellites = [30, 150, 270].map((deg) => {
      const a = THREE.MathUtils.degToRad(deg);
      const s = { x: X + Math.cos(a) * 34, z: Z + Math.sin(a) * 34, r: 8, h: Y };
      this.circles.push(s);
      this.bridges.push({ ax: X + Math.cos(a) * 11, az: Z + Math.sin(a) * 11, bx: s.x - Math.cos(a) * 6, bz: s.z - Math.sin(a) * 6, w: 3, h: Y });
      return s;
    });
    // Cloud stones curving up from the hub to the summit, each one higher: jump from stone to stone.
    // Each stone touches the next (so there's no gap to fall through) and is 1 block higher.
    this.stones = [];
    let sx = X;
    let sz = Z + 14;
    let heading = Math.PI / 2; // heading out from the hub, slowly curving round
    for (let i = 0; i < 12; i++) {
      const stone = { x: sx, z: sz, r: 1.4, h: Y + 1 + i, stone: true };
      this.stones.push(stone);
      this.circles.push(stone);
      heading += THREE.MathUtils.degToRad(12);
      sx += Math.cos(heading) * 2.4;
      sz += Math.sin(heading) * 2.4;
    }
    const last = this.stones.at(-1);
    this.summit = { x: last.x + Math.cos(heading) * 4.6, z: last.z + Math.sin(heading) * 4.6, r: 4.5, h: last.h + 1 };
    this.circles.push(this.summit);

    this.arrive = { x: X, z: Z - 6, facing: Math.PI };
    this.wakeSpot = { x: X - 6, z: Z - 9 };
    this.keeperSpot = { x: X + 4, y: Y, z: Z - 2 };
    this.shrineSpot = { x: X - 5, y: Y, z: Z + 3 };
    this.summitSpot = { x: this.summit.x, y: this.summit.h, z: this.summit.z };
    this.starSpots = [
      ...this.satellites.map((s) => ({ x: s.x + 2, y: Y, z: s.z - 2 })),
      { x: X + 9, y: Y, z: Z + 6 },
      { x: X - 9, y: Y, z: Z - 5 },
    ];
    this.wispSpots = this.satellites.flatMap((s) => [
      { x: s.x + 3, y: Y + 2.5, z: s.z },
      { x: s.x - 3, y: Y + 3, z: s.z + 2 },
    ]);
    // Bounce mushrooms, under where the wandering wisps float: bounce up and swing at them!
    this.bouncePads = [
      { x: X + 7, z: Z - 8 },
      { x: X - 8, z: Z + 8 },
      ...this.satellites.map((s) => ({ x: s.x - 3.5, z: s.z + 3 })),
    ].map((p) => ({ ...p, r: 1.3, h: Y, squash: 0 }));
  }

  /** The bounce mushroom you've just landed on at (x, y, z), if any. */
  bounceAt(x, y, z) {
    return this.bouncePads.find((p) => Math.abs(y - (p.h + PAD_TOP)) < 0.2 && Math.hypot(x - p.x, z - p.z) < p.r) ?? null;
  }

  /** Squish the mushroom and puff some sparkles (call when someone bounces on it). */
  boing(pad, game) {
    game.sound?.play('boing');
    pad.squash = 1;
    game.particles?.burst(new THREE.Vector3(pad.x, pad.h + 0.5, pad.z), { count: 14, colors: ['#ff8fe0', '#ffe66b', '#ffffff'], speed: 5, size: 0.16 });
    if (!this.toldAboutBouncing) {
      this.toldAboutBouncing = true;
      game.questLog?.toast('Boing! Bounce mushrooms throw you way up high.');
    }
  }

  buildBouncePads(ground) {
    const cap = new VoxelBuilder();
    cap.box(0, 0.1, 0, 2.4, 0.2, 2.4, '#e632a5');
    cap.box(0, 0.26, 0, 1.8, 0.12, 1.8, '#ff78cc');
    for (const [x, z] of [[-0.6, 0.5], [0.6, -0.4], [0.1, 0.64], [-0.4, -0.6], [0, 0]]) {
      cap.box(x, 0.34, z, 0.3, 0.04, 0.3, '#fff4fb');
    }
    for (const pad of this.bouncePads) {
      ground.box(pad.x, pad.h + 0.15, pad.z, 0.5, 0.3, 0.5, '#fff4fb');
      pad.cap = cap.build(glowOptions);
      pad.cap.position.set(pad.x, pad.h + 0.3, pad.z);
      this.object3d.add(pad.cap);
    }
  }

  /** On a dream island, bridge or cloud stone? */
  isInside(x, z, margin = 0) {
    return this.heightAt(x, z, margin) !== null;
  }

  /** No hills here (see Game.hillHeightAt): the islands and stones float, so the camera can go under them. */
  hillHeightAt() {
    return null;
  }

  heightAt(x, z, margin = 0) {
    let h = null;
    for (const c of this.circles) {
      if (Math.hypot(x - c.x, z - c.z) < c.r - margin && (h === null || c.h > h)) h = c.h;
    }
    for (const p of this.bouncePads ?? []) {
      if (Math.hypot(x - p.x, z - p.z) < p.r) h = Math.max(h ?? p.h, p.h + PAD_TOP);
    }
    for (const b of this.bridges) {
      const dx = b.bx - b.ax;
      const dz = b.bz - b.az;
      const len2 = dx * dx + dz * dz;
      const t = THREE.MathUtils.clamp(((x - b.ax) * dx + (z - b.az) * dz) / len2, 0, 1);
      const d = Math.hypot(x - (b.ax + dx * t), z - (b.az + dz * t));
      if (d < b.w / 2 - margin && (h === null || b.h > h)) h = b.h;
    }
    return h;
  }

  build() {
    const { rng } = this;
    const flowers = createRng(SEED + 193);
    const ground = new VoxelBuilder();
    const glow = new VoxelBuilder();
    for (const c of this.circles) {
      const r = c.r;
      for (let ix = Math.floor(c.x - r); ix < c.x + r; ix++) {
        for (let iz = Math.floor(c.z - r); iz < c.z + r; iz++) {
          const x = ix + 0.5;
          const z = iz + 0.5;
          const d = Math.hypot(x - c.x, z - c.z);
          if (d > r) continue;
          if (c.stone) {
            glow.box(x, c.h - 0.25, z, 1, 0.5, 1, '#fff6ff');
            glow.box(x, c.h - 0.65, z, 1, 0.3, 1, '#c2bcff');
            continue;
          }
          ground.box(x, c.h - 0.25, z, 1, 0.5, 1, vary(rng.pick(GRASS), rng, 0.05));
          // A rocky underside that tapers to a point.
          const depth = (1 - d / r) * r * 1.1 + 1;
          ground.box(x, c.h - 0.5 - depth / 2, z, 1, depth, 1, vary(rng.pick(ROCK), rng, 0.06));
        }
      }
      if (!c.stone && c.r > 5) {
        // Little sprays of crystal buds, low and out by the rim to keep the fight clear.
        for (let i = 0; i < c.r; i++) {
          const a = (i + flowers.next()) * Math.PI * 2 / c.r;
          const x = c.x + Math.cos(a) * (c.r - 1.2), z = c.z + Math.sin(a) * (c.r - 1.2);
          if (this.bridges.some(b => Math.hypot(x - b.ax, z - b.az) < 3 || Math.hypot(x - b.bx, z - b.bz) < 3)) continue;
          if (this.bouncePads.some(p => Math.hypot(x - p.x, z - p.z) < 2)) continue;
          const color = flowers.pick(['#ff80ba', '#79c5ff', '#b388ff']);
          for (let j = -1; j <= 1; j++) {
            const h = flowers.range(0.2, 0.8);
            glow.box(x + j * 0.26, c.h + h / 2, z + j * 0.15, 0.22, h, 0.22, color);
            glow.add(x + j * 0.26, c.h + h + 0.07, z + j * 0.15, '#fff8ba', 0.14);
          }
        }
        // Crystal trees and glowing mushrooms
        for (let i = 0; i < Math.round(c.r / 2.5); i++) {
          const a = rng.range(0, Math.PI * 2);
          const d = rng.range(2, c.r - 2);
          const x = c.x + Math.cos(a) * d;
          const z = c.z + Math.sin(a) * d;
          if (Math.hypot(x - this.keeperSpot.x, z - this.keeperSpot.z) < 3 || Math.hypot(x - this.shrineSpot.x, z - this.shrineSpot.z) < 3) continue;
          if (this.bouncePads.some((p) => Math.hypot(x - p.x, z - p.z) < 2.5)) continue;
          if (rng.chance(0.5)) {
            ground.box(x, c.h + 1, z, 0.3, 2, 0.3, '#e8e0ff');
            const color = rng.pick(['#b47dff', '#6bc6ff', '#ff8fe0']);
            glow.box(x, c.h + 2.4, z, 1.4, 1.2, 1.4, color);
            glow.box(x, c.h + 3.25, z, 0.9, 0.5, 0.9, '#ffe2fa');
            for (const side of [-1, 1]) {
              glow.add(x + side * 0.84, c.h + 2.24, z + 0.25 * side, color, 0.76);
              glow.add(x + side * 0.84, c.h + 1.7, z + 0.25 * side, '#ffe994', 0.25);
            }
          } else {
            // Keep Bobert's feet clear at the landing without rerolling the decorations.
            const mx = Math.hypot(x - this.arrive.x, z - this.arrive.z) < 2 ? this.arrive.x - 2.7 : x;
            ground.box(mx, c.h + 0.3, z, 0.2, 0.6, 0.2, '#ffffff');
            glow.box(mx, c.h + 0.7, z, 0.7, 0.25, 0.7, rng.pick(['#ff8fe0', '#7dff8a', '#ffe66b']));
          }
        }
      }
    }
    this.buildBouncePads(ground);
    this.buildBridges(glow);
    this.object3d.add(ground.build({ merge: true }), glow.build({ ...glowOptions, merge: true }));

    // The way home: a glowing doorway on the hub.
    this.wakePortal = createPortalModel('#ffe66b');
    this.wakePortal.position.set(this.wakeSpot.x, this.y, this.wakeSpot.z);
    this.object3d.add(this.wakePortal);
    this.buildSky();
  }

  buildBridges(glow) {
    const lights = new VoxelBuilder();
    this.sparks = [];
    for (const b of this.bridges) {
      const len = Math.hypot(b.bx - b.ax, b.bz - b.az);
      const dx = (b.bx - b.ax) / len, dz = (b.bz - b.az) / len;
      const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0));
      // One stripe end to end, just proud of the island so the join won't flicker.
      const width = b.w / RAINBOW.length;
      RAINBOW.forEach((color, i) => {
        const off = (i + 0.5) * width - b.w / 2;
        glow.box(b.ax + dx * len / 2 - dz * off, b.h - 0.12, b.az + dz * len / 2 + dx * off, width, 0.3, len, color, rotation);
      });
      for (let t = 2; t < len - 1; t += 1.6) {
        for (const side of [-1, 1]) {
          const off = side * (b.w / 2 + 0.18);
          const x = b.ax + dx * t - dz * off, z = b.az + dz * t + dx * off;
          this.sparks.push({ x, z, phase: t + side, heat: 0 });
          lights.add(x, b.h, z, '#ffffef', 0.1);
          lights.add(x, b.h, z, '#ffffef', 0.1);
        }
      }
    }
    this.lights = lights.build(glowOptions);
    this.lights.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.lights.boundingSphere.radius += 2;
    this.object3d.add(this.lights);
  }

  /** Stars lift up in pairs as you pass, then settle back into the rainbow. */
  lightBridges(dt, p, reduced) {
    let i = 0;
    for (const s of this.sparks) {
      const d2 = (p.x - s.x) ** 2 + (p.z - s.z) ** 2 + (p.y - this.y) ** 2;
      const near = Math.max(0, 1 - d2 / 27);
      s.heat += (near - s.heat) * Math.min(1, dt * (near > s.heat ? 9 : 2));
      const pulse = reduced ? 0 : Math.sin(this.wakePortal.rotation.y * 2 + s.phase);
      const size = 0.06 + 0.11 * s.heat + 0.016 * pulse;
      const y = this.y + 0.14 + (reduced ? 0 : 0.85 * s.heat + 0.04 * pulse);
      this.lights.setMatrixAt(i++, _spark.makeScale(size, size * 4, size).setPosition(s.x, y, s.z));
      this.lights.setMatrixAt(i++, _spark.makeScale(size * 3, size, size * 3).setPosition(s.x, y, s.z));
    }
    this.lights.instanceMatrix.needsUpdate = true;
  }

  buildSky() {
    const { rng } = this;
    // Stars all around (this sky is always night).
    const positions = [];
    for (let i = 0; i < 900; i++) {
      const a = rng.range(0, Math.PI * 2);
      const b = rng.range(-0.3, 1);
      const r = rng.range(160, 260);
      positions.push(this.center.x + Math.cos(a) * r * Math.cos(b), this.y + Math.sin(b) * r, this.center.z + Math.sin(a) * r * Math.cos(b));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.object3d.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#ffffff', size: 2.5, sizeAttenuation: false, fog: false })));

    // Each bridge looks out on a different sleeping planet. The cloud sea sits well
    // below the paths so the real cloud steps stand out as the ones you can jump on.
    const sky = new VoxelBuilder();
    const { x, z } = this.center;
    const colors = [
      ['#83fff5', '#50bee8', '#4671be'],
      ['#ffe395', '#ff9682', '#e75e8d'],
      ['#ffb8e0', '#e277cf', '#9949a9'],
    ];
    this.satellites.forEach((s, i) => {
      const a = Math.atan2(s.x - x, s.z - z) + (i === 1 ? -0.43 : 0.49);
      sleepingPlanet(sky, x + Math.sin(a) * 96, this.y + 3, z + Math.cos(a) * 96, a, colors[i]);
    });
    const clouds = createRng(SEED + 195);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const r = clouds.range(74, 125);
      const cx = x + Math.sin(a) * r, cz = z + Math.cos(a) * r;
      const y = this.y - clouds.range(10, 42);
      const color = clouds.pick(['#8764bc', '#846fd4', '#6959ba']);
      const size = clouds.range(0.6, 1.4);
      sky.box(cx, y, cz, 23 * size, 2, 10, '#584895');
      for (let j = -1; j <= 1; j++) {
        const h = size * clouds.range(1, 5) + (j === 0 ? 2 : 0);
        sky.box(cx + j * 6 * size, y + h / 2 + 1, cz, 6 * size, h, 7, color);
      }
      const sx = cx + 12, sy = y + clouds.range(12, 32);
      sky.box(sx, sy, cz, 0.55, 3, 0.55, '#ffeebe');
      sky.box(sx, sy, cz, 2, 0.55, 2, '#ffeebe');
    }
    this.object3d.add(sky.build(glowOptions));
  }

  onAdd(game) {
    game.lands.push(this);
    game.dream = this;
  }

  /**
   * Wandering wisps float around the islands. Like any monster they give magic points when
   * popped, and they come back after a while. `makeWisp(spot)` builds one.
   */
  addWanderingWisps(game, makeWisp) {
    const spots = [
      ...this.satellites.map((s) => ({ x: s.x - 4, y: this.y + 3, z: s.z + 3 })),
      { x: this.center.x + 8, y: this.y + 3.5, z: this.center.z - 8 },
      { x: this.center.x - 9, y: this.y + 3, z: this.center.z + 7 },
    ];
    const spawn = (spot) => {
      const wisp = game.add(makeWisp(spot));
      wisp.respawn = spawn;
      return wisp;
    };
    spots.forEach(spawn);
  }

  /** Is (x, y, z) up in the dream dimension? */
  contains(x, y, z) {
    return y > this.y - 40 && Math.hypot(x - this.center.x, z - this.center.z) < 120;
  }

  update(dt, game) {
    const player = game.player;
    const p = player.object3d.position;
    const cam = game.camera.position;
    this.object3d.visible = this.contains(p.x, p.y, p.z) || this.contains(cam.x, cam.y, cam.z);
    if (!this.object3d.visible) return;
    this.wakePortal.rotation.y += dt;
    this.lightBridges(dt, p, game.weather?.reduced.matches);
    for (const pad of this.bouncePads) {
      if (!pad.squash) continue;
      pad.squash = Math.max(0, pad.squash - dt * 4);
      const s = Math.sin(pad.squash * Math.PI) * 0.45; // squish down, then spring back
      pad.cap.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
    }
    if (player.dead || game.isUiOpen()) return;
    const d = Math.hypot(p.x - this.wakeSpot.x, p.z - this.wakeSpot.z);
    if (d < 2.5 && Math.abs(p.y - this.y) < 2) {
      game.dialog.offerInteraction('Press T to wake up (back to the jungle)', d, () => game.dreamPortal.goBack(game));
    }
  }
}

/** Stepped bands, sleepy eyelids, rosy cheeks and a tilted ring of golden blocks. */
function sleepingPlanet(sky, x, y, z, a, colors) {
  const c = Math.cos(a), s = Math.sin(a);
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0));
  const block = (u, v, d, w, h, depth, color) =>
    sky.box(x + c * u + s * d, y + v, z - s * u + c * d, w, h, depth, color, turn);
  for (let i = -5; i <= 5; i++) {
    const width = [21, 21, 19, 17, 15, 9][Math.abs(i)];
    block(0, i * 2, 0, width, 2, 9, colors[i < -2 ? 2 : i < 0 ? 1 : 0]);
  }
  for (const side of [-1, 1]) {
    block(side * 4, 1, -4.7, 2.8, 0.75, 0.5, '#412861');
    block(side * 5.7, 1.7, -4.7, 0.7, 0.8, 0.5, '#412861');
    block(side * 6.2, -0.6, -4.7, 2.8, 1.1, 0.5, '#ff7198');
  }
  block(0, -0.7, -4.7, 1.4, 0.8, 0.5, '#412861');
  block(4, 7, -4.7, 3.3, 1.4, 0.5, '#fff6d5');
  block(6.5, 5.3, -4.7, 1.1, 1.1, 0.5, '#fff6d5');
  for (let i = 0; i < 56; i++) {
    const b = (i / 56) * Math.PI * 2;
    block(16 * Math.cos(b), 3 * Math.cos(b) + 4 * Math.sin(b), 11 * Math.sin(b), 2.1, 1.1, 1.8, i % 3 ? '#ffcf73' : '#fff6c4');
  }
}

/** A spinning ring of glowing blocks: a doorway between worlds. */
function createPortalModel(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.8 });
  const ring = new VoxelBuilder();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ring.add(Math.cos(a) * 1.6, 1.8 + Math.sin(a) * 1.6, 0, '#ffffff', 0.45);
  }
  g.add(ring.build({ material: mat, castShadow: false, receiveShadow: false }));
  const middle = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  middle.position.y = 1.8;
  g.add(middle);
  return g;
}

/**
 * The dream portal in the jungle. Hidden until the Viniac is defeated; then press T next to it
 * to enter the dream dimension. Lives at game.dreamPortal.
 */
export class DreamPortal extends Entity {
  constructor({ x, z }) {
    super();
    this.spot = { x, z };
    this.isOpen = false; // not a menu: "open" means the portal has appeared
    this.model = createPortalModel('#b47dff');
    this.object3d.add(this.model);
    this.object3d.position.set(x, 0, z);
    this.object3d.visible = false;
  }

  onAdd(game) {
    game.dreamPortal = this;
  }

  open(game) {
    this.opened = true;
    this.object3d.visible = true;
    game.particles?.burst(this.object3d.position.clone().setY(1.8), { count: 60, colors: ['#b47dff', '#ff8fe0', '#ffffff'], speed: 6, size: 0.2 });
    game.questLog?.toast('A shimmering portal opened where the Viniac was! It leads to the dream dimension.', 5);
  }

  enter(game) {
    const a = game.dream.arrive;
    game.teleport(a.x, a.z, { y: game.dream.y, facing: a.facing });
    game.questLog.toast('You stepped into the dream dimension...');
  }

  goBack(game) {
    game.teleport(this.spot.x, this.spot.z + 2.5, { facing: 0 });
  }

  update(dt, game) {
    if (!this.opened) return;
    this.model.rotation.y += dt;
    const player = game.player;
    if (player.dead || game.isUiOpen()) return;
    const p = player.object3d.position;
    const d = Math.hypot(p.x - this.spot.x, p.z - this.spot.z);
    if (d < 2.6 && p.y < 5) game.dialog.offerInteraction('Press T to enter the dream dimension', d, () => this.enter(game));
  }
}
