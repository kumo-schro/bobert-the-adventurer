import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { HEART, healthText } from '../config.js';

// The trail points back towards a familiar landmark. The pictures are strokes
// on a little six-by-four star chart, in the order Bobert draws them.
const MEMORIES = [
  {
    id: 'jungle', offset: [-36.5, -24.5], trail: [.94, -.33], color: '#72ffd2',
    clue: 'west of the jungle temple', name: 'The kite',
    memory: 'The prince patched Bobert’s kite with a scrap of his cape.',
    picture: [[0, 2], [2, .6], [0, -1], [-2, .6], [0, 2], [0, -1], [.9, -1.5], [.4, -2]],
  },
  {
    id: 'fireIsland', offset: [48.5, 2.5], trail: [-.75, -.66], color: '#ff8747',
    clue: 'east of the lava rivers', name: 'The fox',
    memory: 'A fox stole their picnic. The prince left it a napkin.',
    picture: [[0, -2], [-2.3, 0], [-2.1, 2], [-1, 1], [1, 1], [2.1, 2], [2.3, 0], [0, -2], [-.9, 0], [.9, 0], [0, -2]],
  },
  {
    id: 'tulane', offset: [-21.5, 31.5], trail: [-.06, -.9], color: '#ffe261',
    clue: 'behind Tulane’s northwest tower', name: 'The crown',
    memory: 'The prince traded his crown for a lesson in juggling.',
    picture: [[-2, -1.3], [-2.7, 1.4], [-1.3, .2], [0, 2], [1.3, .2], [2.7, 1.4], [2, -1.3], [-2, -1.3], [-2.2, -.6], [2.2, -.6]],
  },
  {
    id: 'spring', offset: [33.5, 8.5], trail: [0, -.62], color: '#ff92d8',
    clue: 'north of Bloomwake’s east bud', name: 'The butterfly',
    memory: 'Bobert missed a catch. A butterfly had landed on his thumb.',
    picture: [[0, 0], [-2.3, 2], [-2.6, .4], [-1.3, -.3], [-2, -1.6], [-.7, -1.7], [0, 0], [2.3, 2], [2.6, .4], [1.3, -.3], [2, -1.6], [.7, -1.7], [0, 0]],
  },
  {
    id: 'summer', offset: [-35.5, 44.5], trail: [.05, -1], color: '#ffc66c',
    clue: 'far north of Sunspire’s Sunset light', name: 'The little ship',
    memory: 'They folded their lesson plans into boats and raced them home.',
    picture: [[-3, -.5], [3, -.5], [1.8, -1.8], [-1.8, -1.8], [-3, -.5], [0, -.5], [0, 2.2], [-1.9, .2], [2, .2], [0, 2.2]],
  },
  {
    id: 'frost', offset: [95.5, 18.5], trail: [-.97, -.24], color: '#86edff',
    clue: 'on Frostreach’s eastern headland', name: 'The star',
    memory: 'On cold nights the prince clapped in mittens. Bobert could still hear him.',
    picture: [[0, 2.3], [.7, .6], [2.7, .6], [1.2, -.5], [1.7, -2.1], [0, -1.1], [-1.7, -2.1], [-1.2, -.5], [-2.7, .6], [-.7, .6], [0, 2.3]],
  },
];

const smooth = THREE.MathUtils.smoothstep;
const stamp = new THREE.Object3D();
const tint = new THREE.Color();

// A single batch of cut gems for each of the ground, sky and juggling act.
// All six islands share them. No lights, shadows or transparent surfaces.
function gems(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false; // moving instances, culled by player distance
  mesh.visible = false;
  return mesh;
}

function gem(batch, color, x, y, z, w, h, angle = 0) {
  stamp.position.set(x, y, z);
  stamp.scale.set(w, h, w);
  stamp.rotation.z = angle;
  stamp.updateMatrix();
  batch.setMatrixAt(batch.count, stamp.matrix);
  batch.setColorAt(batch.count++, tint.set(color));
}

function star(batch, x, y, size, angle, color) {
  gem(batch, color, x, y, 0, size * .36, size, angle);
  gem(batch, color, x, y, 0, size * .36, size, angle + Math.PI / 2);
  gem(batch, '#fffbe4', x, y, 0, size * .5, size * .5);
}

function finish(batch) {
  batch.visible = batch.count > 0;
  batch.instanceMatrix.needsUpdate = true;
  batch.instanceColor.needsUpdate = true;
}

export class LostConstellation extends Entity {
  onAdd(game) {
    game.constellation = this;
    this.player = game.player;
    this.player.starMemories = [];
    this.sites = MEMORIES.map(site => {
      const center = game[site.id].center;
      const x = center.x + site.offset[0], z = center.z + site.offset[1];
      return { ...site, pos: new THREE.Vector3(x, game.heightAt(x, z), z) };
    });
    this.idle = 0;
    const cut = new THREE.OctahedronGeometry();
    const glow = new THREE.MeshBasicMaterial();
    this.sky = gems(cut, glow, 64);
    this.ground = gems(cut, new THREE.MeshLambertMaterial({ emissive: '#17102f' }), 64);
    this.juggling = gems(cut, glow, 9);
    this.object3d.add(this.ground, this.sky, this.juggling);
  }

  get complete() {
    return this.player.starMemories.length >= this.sites.length &&
      this.sites.every(s => this.player.starMemories.includes(s.id));
  }

  hint(region) {
    const site = this.sites.find(s => s.id === (region === 'fire' ? 'fireIsland' : region));
    if (!site) return '';
    const ids = this.player.starMemories;
    const clue = ids.includes(site.id) ? site.name : 'A glint ' + site.clue;
    return `✦ Memories ${ids.length}/${this.sites.length} · ${clue}`;
  }

  plant(game, site) {
    const { ground } = this;
    const { pos, color, trail: [dx, dz] } = site;
    ground.position.copy(pos);
    ground.count = 0;
    // Faceted flower and small buds winding back towards the road.
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7;
      const x = Math.cos(a), z = Math.sin(a);
      const y = game.heightAt(pos.x + x, pos.z + z) - pos.y;
      gem(ground, '#483e79', x, y, z, .38, .42);
      gem(ground, i % 2 ? color : '#f2e4aa', x, y + .29, z, .2, i % 2 ? .65 : .31, -x * .26);
    }
    for (let i = 1; i <= 8; i++) {
      const wave = Math.sin(i * .9) * 1.3;
      const x = dx * i * 2.2 + dz * wave, z = dz * i * 2.2 - dx * wave;
      const y = game.heightAt(pos.x + x, pos.z + z) - pos.y;
      gem(ground, '#43386e', x, y, z, .28, .29);
      gem(ground, color, x, y + .3, z, .18, .48, -.25);
      gem(ground, '#ffe696', x + .14, y + .18, z, .12, .3, .47);
    }
    finish(ground);
  }

  remember(game, site) {
    const p = game.player;
    const ids = p.starMemories;
    const first = !ids.includes(site.id);
    if (first) ids.push(site.id);
    this.reveal = 0;
    game.sound.play('magic', { volume: .55 });
    game.questLog.toast(`${ids.length}/${this.sites.length} · ${site.name}. ${site.memory}`, { icon: '✦', seconds: 6 });
    if (first && this.complete) {
      p.maxHealth += HEART;
      p.health += HEART;
      game.questLog.toast(`Bobert can juggle again! +${healthText(HEART)} max health`, { icon: '🌠', seconds: 6 });
    } else if (!this.complete) {
      const next = this.sites.find(s => !ids.includes(s.id));
      game.questLog.toast(`Another star glimmers ${next.clue}.`, { icon: '✧', seconds: 6 });
    }
  }

  drawPicture(site, t) {
    const { sky, reveal } = this;
    const points = site.picture;
    const sway = Math.sin(t * 1.8);
    sky.position.y += .1 * sway;
    sky.rotation.z = .035 * sway;
    if (site.id === 'jungle') {
      sky.rotation.z = .26 * sway;
      sky.position.y += .15 * Math.cos(t * 1.8);
    }
    if (site.id === 'fireIsland') sky.rotation.z = .28 * Math.sin(t * 1.2) ** 7;
    if (site.id === 'tulane') sky.rotation.y += .45 * sway;
    if (site.id === 'summer') sky.rotation.z += .12 * Math.cos(t * 1.8);
    if (site.id === 'frost') sky.rotation.z = .24 * t;
    const span = site.id === 'spring' ? .76 + .24 * Math.cos(t * 4) : 1;
    let x = 0, y = 0;
    for (let i = 0; i < points.length; i++) {
      const k = smooth(reveal - i * .065, 0, .36);
      const nx = points[i][0] * .55 * k * span, ny = points[i][1] * .55 * k;
      if (i && k > 0) {
        const length = Math.hypot(nx - x, ny - y);
        gem(sky, site.color, (x + nx) / 2, (y + ny) / 2, 0, .041, length / 2, Math.atan2(x - nx, ny - y));
      }
      const sparkle = .13 + .027 * Math.cos(t * 4 + i);
      star(sky, nx, ny, sparkle * k, .2 * sway, site.color);
      x = nx;
      y = ny;
    }
    if (reveal < 1.45) star(sky, 0, 0, .48 * (1 - smooth(reveal, .08, .62)), reveal * 4, site.color);
  }

  // Alternate left and right tosses, with three stars in the air. Keep this
  // clear of movement and combat, even when a roll interrupts the first throw.
  juggle(dt, free) {
    const p = this.player, batch = this.juggling;
    const still = free && !p.shielding && !p.combat.target && p.velocity.lengthSq() < .01;
    this.idle = still ? (this.idle + dt) % 13 : 0;
    const t = this.idle - 2;
    batch.visible = t > 0 && t < 3.5;
    if (!batch.visible) return;
    // Player.animate resets these poses each frame. One hand dips just
    // before its star arrives and lifts a fraction after the catch.
    const blend = smooth(t, 0, .22) * (1 - smooth(t, 3, 3.5));
    const beat = Math.sin(t * Math.PI / .27);
    const { armL, armR } = p.model;
    armL.rotation.x += (-1.06 + .23 * beat - armL.rotation.x) * blend;
    armR.rotation.x += (-1.06 - .23 * beat - armR.rotation.x) * blend;
    armL.rotation.z = .28 * blend;
    armR.rotation.z = -.28 * blend;
    if (!p.shield.userData.sideways) p.shield.rotation.x = -armL.rotation.x;
    batch.position.copy(p.object3d.position);
    batch.rotation.y = p.model.root.rotation.y;
    batch.count = 0;
    for (let i = 0; i < 3; i++) {
      const phase = Math.max(0, t - i * .27) / .81;
      const u = phase % 1;
      const x = (u * 2 - 1) * (Math.floor(phase + i) % 2 ? -.72 : .72);
      const size = .19 * smooth(phase, 0, .13) * (1 - smooth(t, 3, 3.5));
      star(batch, x, 1.15 + 6.5 * u * (1 - u), size, t * 3, this.sites[i].color);
    }
    batch.position.x += .57 * Math.sin(batch.rotation.y);
    batch.position.z += .57 * Math.cos(batch.rotation.y);
    finish(batch);
  }

  update(dt, game) {
    const p = this.player, pos = p.object3d.position;
    const site = this.sites.find(s => pos.distanceToSquared(s.pos) < 46 ** 2);
    const complete = this.complete;
    if (!site && !this.near && !complete) return;
    const free = !p.dead && p.onGround && !p.boat && !p.swimming && !p.rolling && !p.isAttacking &&
      !p.usingBow && p.stunTimer <= 0 && !game.isUiOpen() && !game.uiWasOpen;
    if (complete) this.juggle(dt, free);
    if (site !== this.near) {
      this.near = site;
      this.reveal = 2;
      this.misses = 0;
      this.sky.visible = this.ground.visible = !!site;
      if (site) this.plant(game, site);
    }
    if (!site) return;
    const { sky } = this;
    const t = game.elapsed, distance = pos.distanceTo(site.pos);
    sky.position.copy(site.pos);
    sky.position.y += 3;
    sky.rotation.set(0, Math.atan2(game.camera.position.x - site.pos.x, game.camera.position.z - site.pos.z), 0, 'YXZ');
    sky.count = 0;
    const close = free && distance < 2.8;
    if (p.starMemories.includes(site.id)) {
      this.reveal += dt;
      this.drawPicture(site, t);
      if (close && this.reveal > 1.4) game.dialog.offerInteraction('Press T to remember ' + site.name.toLowerCase(), distance, () => this.remember(game, site));
    } else {
      // The moving mark on the prompt follows the actual star, in both directions.
      const u = Math.abs(t / 1.65 % 2 - 1);
      const window = .15 + Math.min(.2, this.misses * .055);
      const ready = Math.abs(u - .5) <= window;
      for (let i = 0; i <= 12; i++) {
        const x = i / 6 - 1;
        gem(sky, site.color, x * 1.35, -1.55 * x * x, 0, .05, .05);
      }
      star(sky, (u - .5) * 2.7, -6.2 * (u - .5) ** 2, ready ? .44 : .31, t * 2.2, ready ? '#ffdf5c' : site.color);
      if (close) {
        const prompt = ready ? 'Press T to catch the star' : 'Press T to catch at the top';
        game.dialog.offerInteraction(prompt, distance, () => {
          if (ready) this.remember(game, site);
          else this.misses++;
        }, { start: .5 - window, end: .5 + window, value: u, ready });
      }
    }
    finish(sky);
  }
}
