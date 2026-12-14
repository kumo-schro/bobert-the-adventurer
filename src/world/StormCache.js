import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { part } from '../entities/creaturePart.js';
import { mergeParts } from '../models/character.js';
import { BUFFS, COINS, PLACES } from '../config.js';

const GOLD = Math.round(60 * COINS.earn);
const PETALS = 9;

// Six sections, each with a raised gold vein and folded copper edges.
// Curl back towards the centre at the tip so the closed petals form a bud.
function petal() {
  const positions = [], colors = [], indices = [];
  const sections = [
    [0, .24, 0], [.3, .37, .23], [.86, .54, .4],
    [1.43, .46, .32], [1.92, .26, .02], [2.32, .018, -.31],
  ];
  const blue = new THREE.Color('#138790'), orange = new THREE.Color('#ff8744');
  const gold = new THREE.Color('#ffdd8b');
  for (const [y, width, depth] of sections) {
    const n = positions.length / 3;
    for (const side of [-1, -.8, 0, .8, 1]) {
      positions.push(width * side, y, depth + width * (side ** 2 - .15) * .54);
      const color = Math.abs(side) === 1 ? orange : !side ? gold : blue;
      colors.push(color.r, color.g, color.b);
    }
    if (n) for (let i = n; i < n + 4; i++) indices.push(i - 5, i - 4, i, i, i - 4, i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class StormCache extends Entity {
  onAdd(game) {
    // The flat crown of the southern ridge, due south of the rainbow stones.
    const x = PLACES.stoneCircle.x + 1.5, z = PLACES.stoneCircle.z - 99.5;
    this.object3d.position.set(x, game.heightAt(x, z), z);
    this.object3d.visible = false;
    game.colliders.push({ x, z, radius: .79, sound: 'stone' });
    game.player.stormCache = false;
    this.bloom = 0;
  }

  // Don't build any of the art until the player explores this end of the island.
  build(game) {
    const root = this.object3d;
    const { x, y, z } = root.position;
    const pedestal = new THREE.Group();
    root.add(pedestal);
    for (let i = 0; i < PETALS; i++) {
      const a = i * Math.PI * 2 / PETALS;
      const dx = Math.sin(a), dz = Math.cos(a);
      part(pedestal, [.67, .88, .56], i % 2 ? '#1d4262' : '#295776', [.6 * dx, .34, .6 * dz]).rotation.y = a;
      part(pedestal, [.57, .1, .57], '#ffc664', [.6 * dx, .7, .6 * dz]).rotation.y = a;
    }
    part(pedestal, [1.48, .2, 1.48], '#54e9f5', [0, .81, 0]);
    // Little oxidised leaves mark the way up the slope from the stone circle.
    for (let i = 0; i < 10; i++) {
      const dx = 1.8 * Math.sin(i * .8), dz = 4 + 1.7 * i;
      const dy = game.heightAt(x + dx, z + dz) - y;
      for (const s of [-1, 1]) {
        part(pedestal, [.29, .7, .25], s < 0 ? '#149a9a' : '#52e2cf', [dx + s * .2, dy + .22, dz]).rotation.z = -s * .83;
      }
      part(pedestal, [.21, .32, .21], '#ffb333', [dx, dy + .51, dz]);
    }
    mergeParts(pedestal);
    const copper = new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, metalness: .22, roughness: .4, emissive: '#32160c',
    });
    this.petals = new THREE.InstancedMesh(petal(), copper, PETALS);
    const drop = new THREE.LatheGeometry([[0, -.43], [.36, -.25], [.43, .01], [.31, .28], [0, .85]]
      .map(([r, h]) => new THREE.Vector2(r, h)), 9);
    this.seed = new THREE.Mesh(drop, new THREE.MeshStandardMaterial({
      color: '#ffc93e', emissive: '#f67b19', roughness: .32, flatShading: true,
    }));
    this.drops = new THREE.InstancedMesh(drop, new THREE.MeshBasicMaterial({ color: '#a1fdff' }), 16);
    this.stamp = new THREE.Object3D();
    // The whole flower is distance culled. Its moving instances need no stale
    // bounding sphere from before they unfurled.
    this.petals.frustumCulled = this.drops.frustumCulled = false;
    root.add(this.petals, this.seed, this.drops);
  }

  unfold(bloom) {
    const stamp = this.stamp;
    stamp.scale.setScalar(1);
    for (let i = 0; i < PETALS; i++) {
      const a = i * Math.PI * 2 / PETALS;
      const amount = THREE.MathUtils.smoothstep(bloom, i * .025, .8 + i * .025);
      stamp.position.set(.46 * Math.sin(a), .73, .46 * Math.cos(a));
      stamp.rotation.set(-.045 + amount * 1.21, a, 0, 'YXZ');
      stamp.updateMatrix();
      this.petals.setMatrixAt(i, stamp.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;
  }

  // A spring running backwards. Drops spiral up the hill, then fall into the seed.
  drawDrops(t) {
    const { stamp, drops } = this;
    stamp.rotation.set(0, 0, 0);
    for (let i = 0; i < drops.count; i++) {
      const u = (t * .48 + i / drops.count) % 1;
      const a = i * 2.4 + u * 3.2;
      const r = 3.5 * (1 - u);
      const arc = Math.sin(u * Math.PI);
      stamp.position.set(Math.sin(a) * r, .3 + 1.7 * u + arc * 3, Math.cos(a) * r);
      stamp.scale.setScalar(.2 * arc);
      stamp.updateMatrix();
      drops.setMatrixAt(i, stamp.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  }

  collect(game) {
    const { player } = game;
    if (player.stormCache) return;
    // Credit immediately, including a save made during the animation. This
    // isn't an ordinary chest, so the indices of old treasure never change.
    player.stormCache = true;
    player.addCoins(GOLD);
    player.buffs.quickFeet = BUFFS.seconds;
    this.seed.visible = this.drops.visible = false;
    game.sound.play('splash', { pitch: 1.55, volume: .55 });
    if (!game.effects.reduced) {
      const point = this.object3d.position.clone().add(this.seed.position);
      game.particles.burst(point, { colors: ['#74ffed', '#ffd066', '#fffcee'], count: 21, speed: 3, size: .1, gravity: -1, life: 1 });
    }
    game.questLog.toast(`Rain Lily · +${GOLD} coins and ${BUFFS.quickFeet.name} for ${BUFFS.seconds / 60} minutes!`, { icon: '💧', seconds: 5 });
  }

  update(dt, game) {
    const { player, weather } = game;
    const d2 = player.object3d.position.distanceToSquared(this.object3d.position);
    this.object3d.visible = d2 < 78 ** 2;
    if (!this.object3d.visible) return;
    const first = !this.petals;
    if (first) this.build(game);
    const wet = weather.kind === 'rain' || weather.kind === 'lightning';
    const reduced = game.effects.reduced;
    const target = wet || player.stormCache ? 1 : 0;
    if (first || target !== this.bloom) {
      this.bloom = reduced ? target : THREE.MathUtils.clamp(this.bloom + dt * (target ? 1 : -1), 0, 1);
      this.unfold(this.bloom);
    }
    const t = reduced ? 0 : game.elapsed;
    this.seed.visible = !player.stormCache && this.bloom > .15;
    this.seed.position.y = 1.25 + this.bloom * (.81 + .13 * Math.sin(t * 2));
    this.seed.rotation.y = t;
    this.drops.visible = wet && !reduced && d2 < 42 ** 2 && this.bloom === 1 && !player.stormCache;
    if (this.drops.visible) this.drawDrops(t);
    if (player.stormCache || d2 > 3 ** 2 || !player.onGround || player.rolling || player.isAttacking ||
        player.dead || player.stunTimer > 0 || game.isUiOpen() || game.uiWasOpen) return;
    if (wet) {
      game.dialog.offerInteraction('Press T to take the golden seed', Math.sqrt(d2), () => this.collect(game));
    } else {
      game.dialog.offerInteraction('Press T to inspect the copper flower', Math.sqrt(d2), () => {
        game.questLog.toast('The Rain Lily opens in rain or thunder. Check tomorrow’s forecast at a save crystal.', { icon: '💧', seconds: 6 });
      });
    }
  }
}
