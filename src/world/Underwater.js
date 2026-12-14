import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { SEED, SEA, FOG, WORLD } from '../config.js';

const DEEP = new THREE.Color('#14608f');
const DREAMY = new THREE.Color('#3a2470');
const ABYSS = new THREE.Color('#0f4a5e'); // the Deep, at the bottom of the sea
const SEAWEED = ['#2f8f3a', '#3aa84a', '#1f7a35'];
const CORAL = ['#ff6b8a', '#ff9a3d', '#b46bff', '#ffd23f'];

// Dappled sand seen through blue water. Pixel-sized ridges are baked once and
// tile in both directions. The whole sea still takes just one plane.
function sandRipples() {
  const n = 96, pixels = new Uint8Array(n * n * 4);
  const tones = [0x478c9d, 0x529ba7, 0x5aa8b1, 0x71bab8, 0x97d1c2]
    .map(color => [color >> 16, color >> 8 & 255, color & 255, 255]);
  const rand = createRng(SEED + 21);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x * Math.PI * 2 / n, v = y * Math.PI * 2 / n;
    const ripple = Math.sin(7 * v + 1.3 * Math.sin(u * 2 + v) + .5 * Math.sin(4 * u - 3 * v));
    const light = .45 * Math.sin(u - v) + .35 * Math.sin(2 * u + v) + .26 * Math.sin(v * 3 - u * 3);
    const tone = Math.round(1.6 + light + .45 * ripple + (ripple > .93 ? .7 : 0) + rand.range(-.24, .24));
    pixels.set(tones[Math.max(0, Math.min(tones.length - 1, tone))], (y * n + x) * 4);
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

/**
 * Everything below the waves: a sandy seabed with seaweed, coral and rocks, and the underwater
 * look. When the camera dips under the surface the world turns blue and hazy, and the sky and
 * far-off mountains disappear. It also gives the dream dimension its purple, starry sky.
 * Add it AFTER the camera rig so it sees where the camera ended up.
 */
export class Underwater extends Entity {
  constructor() {
    super();
    this.under = false;
    this.buildSeabed();
  }

  buildSeabed() {
    const rng = createRng(SEED + 131);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ map: sandRipples() }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = SEA.floor;
    floor.receiveShadow = true;
    this.object3d.add(floor);
    this.floor = floor;

    const plants = new VoxelBuilder();
    for (let i = 0; i < 900; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(WORLD.islandRadius + 5, SEA.radius + 30);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const roll = rng.next();
      if (roll < 0.6) {
        const h = rng.range(2, 6);
        plants.box(x, SEA.floor + h / 2, z, 0.3, h, 0.3, vary(rng.pick(SEAWEED), rng, 0.06)); // seaweed
        plants.box(x + 0.25, SEA.floor + h * 0.6, z, 0.3, 0.2, 0.2, vary(rng.pick(SEAWEED), rng, 0.06));
      } else if (roll < 0.85) {
        const c = rng.pick(CORAL);
        plants.box(x, SEA.floor + 0.6, z, 0.4, 1.2, 0.4, c); // coral
        plants.box(x + 0.35, SEA.floor + 1.0, z, 0.3, 0.8, 0.3, c);
        plants.box(x - 0.3, SEA.floor + 0.8, z + 0.2, 0.3, 0.6, 0.3, c);
      } else {
        plants.box(x, SEA.floor + 0.5, z, rng.range(1, 2.5), rng.range(0.8, 2), rng.range(1, 2.5), vary('#7d8088', rng, 0.06)); // rock
      }
    }
    this.object3d.add(plants.build({ merge: true, chunk: 96, castShadow: false }));
  }

  onAdd(game) {
    this.game = game;
    game.underwater = this;
  }

  update(_dt, game) {
    const water = game.water;
    const surface = water ? water.mesh.position.y : SEA.level;
    const cam = game.camera.position;
    const p = game.player.object3d.position;
    // One sheet of sand for all three navigable seas. The Jungle and Fire
    // Island both lie beyond the edge of the home sea's sheet.
    const region = game.areaOf(p.x, p.z);
    const shore = region === 'jungle' ? game.jungle : region === 'fire' ? game.fireIsland : null;
    this.floor.position.set(shore?.center.x ?? 0, SEA.floor, shore?.center.z ?? 0);
    // Pick the view from Bobert's location in roofed spaces. The camera
    // can be well outside their walls after a turn or a long zoom.
    let mode = 'normal';
    if (game.dream?.contains(p.x, p.y, p.z) || game.dream?.contains(cam.x, cam.y, cam.z)) mode = 'dream';
    // Zooming all the way out can put the camera beyond the cliffs while Bobert is still below.
    else if (game.deep?.contains(cam.x, cam.z) || game.deep?.contains(p.x, p.z)) mode = 'deep';
    else if (game.dungeons?.some((d) => d.contains(p.x, p.z) || d.contains(cam.x, cam.z))) mode = 'dungeon';
    else if (cam.y < surface) mode = 'under';
    else if (game.cave.inside) mode = 'cave';
    else if (game.charibdisCave.inside) mode = 'grotto';
    const fog = game.scene.fog;
    const look = LOOKS[mode];
    if (mode !== this.mode) {
      this.mode = mode;
      // The seabed spans much of the map. Its bounds can overlap the dream
      // camera even though it is completely hidden by the purple sky.
      this.object3d.visible = mode !== 'dream';
      document.body.classList.toggle('underwater', mode === 'under' || mode === 'deep');
      // Hide the faraway things you couldn't see from down there (or up there) anyway.
      for (const scenery of [game.sky, game.mountains, game.clouds]) scenery.object3d.visible = !look;
      if (water) {
        water.sunlit.value = !look;
        water.mesh.material.side = mode === 'under' ? THREE.BackSide : THREE.FrontSide; // see the surface from below
        water.object3d.visible = mode === 'normal' || mode === 'under' || mode === 'grotto';
      }
      if (fog) {
        fog.near = look?.near ?? FOG.near;
        fog.far = look?.far ?? FOG.far;
        // Don't draw what the fog hides completely (the dream's stars are further out than its fog).
        game.camera.far = Math.max(fog.far, mode === 'dream' ? 400 : 0) + 20;
        game.camera.updateProjectionMatrix();
      }
      game.scene.background = look ? look.color.clone() : null;
    }
    this.under = mode === 'under' || mode === 'deep';
    if (look?.cavern) {
      // The glow reaches the same distance beyond Bobert at any zoom.
      const distance = game.cameraRig.focus.distanceTo(cam);
      fog.near = Math.max(2, distance - 3);
      fog.far = distance + look.reach;
      const { sun, hemi } = game.lighting;
      sun.intensity = .83;
      hemi.intensity = mode === 'grotto' ? 2.6 : 1.38;
      hemi.color.set(look.cavern);
      hemi.groundColor.set('#8a84b8');
    }
    if (look && fog) {
      // The sea gets darker at night, like the sky. The dream is always the same.
      const night = look.night ? (game.dayNight?.nightness ?? 0) * look.night : 0;
      fog.color.copy(look.color).multiplyScalar(1 - night);
      game.scene.background.copy(fog.color);
    }
  }
}

// The fog and background of each special place: its color, how near and far the fog is, and how
// much darker it gets at night.
const LOOKS = {
  under: { color: DEEP, near: 1, far: 55, night: 0.6 },
  deep: { color: ABYSS, near: 4, far: 62, night: 0.4 },
  dream: { color: DREAMY, near: 30, far: 260, night: 0 },
  cave: { color: new THREE.Color('#17172f'), near: 8, far: 62, cavern: '#bdd7ff', reach: 18 },
  grotto: { color: new THREE.Color('#11384f'), near: 8, far: 72, cavern: '#a6f3ee', reach: 29 },
  dungeon: { color: new THREE.Color('#120d0a'), near: 14, far: 60, night: 0 }, // underground, in Amberfall's dungeons
};

