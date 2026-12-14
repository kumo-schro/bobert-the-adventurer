import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { colliderAt } from '../core/collision.js';
import { mergeParts } from '../models/character.js';
import { part } from '../entities/creaturePart.js';
import { PLACES } from '../config.js';
import { RAINBOW } from './StoneCircle.js';

// Find a patch of open, nearly level ground after the trees and rocks have
// grown. Leave the approach open on every side, including for a waking NPC.
function clearing(game, x, z) {
  for (let r = 0; r <= 12; r++) {
    for (let i = 0; i < Math.max(1, r * 6); i++) {
      const a = i * Math.PI / (3 * r || 1);
      const cx = x + r * Math.cos(a), cz = z + r * Math.sin(a);
      if (!game.terrain.isInside(cx, cz, 3)) continue;
      const y = game.heightAt(cx, cz);
      let clear = true;
      for (let dx = -2; dx <= 2 && clear; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          if (Math.abs(game.heightAt(cx + dx, cz + dz) - y) > .32 || colliderAt(cx + dx, cz + dz, game.colliders)) {
            clear = false;
            break;
          }
        }
      }
      if (clear) return { x: cx, z: cz };
    }
  }
  throw new Error('Cannot place trail camp near ' + x + ', ' + z);
}

export class TrailCamps extends Entity {
  onAdd(game) {
    this.dig = this.build(game, game.dock.start - 6, game.dock.z + 15, '#45e2ed');
    this.farm = this.build(game, PLACES.slimeMeadow.x + 12, PLACES.slimeMeadow.z - 8, '#ee5c43');
    this.grove = this.build(game, PLACES.stoneCircle.x + 10, PLACES.stoneCircle.z + 6, '#bd8fff');
    this.spring = this.build(game, PLACES.hamlet.x - 16, PLACES.hamlet.z - 14, '#478ae7');
    this.sites = [this.dig, this.farm, this.grove, this.spring];

    // A cluster of sea glass, a half-mended fence, Elda's pocket rainbow
    // and the blue stone source of the village well.
    for (let i = -1; i <= 1; i++) {
      const h = i ? .62 : 1.12;
      const gem = part(this.dig.prop, [.32, h, .32], i ? '#55b4ed' : '#75fff0', [i * .32, h * .5, 0]);
      gem.rotation.z = -i * .3;
      part(this.farm.prop, [.24, 1 + i * .2, .18], '#c04b38', [i * .46, .44, 0]).rotation.z = i * .15;
      for (const side of [-1, 1]) {
        part(this.farm.prop, [.47, .48, .5], i ? '#65ad49' : '#95d557', [i * .52, .19, side * .5]);
      }
    }
    part(this.farm.prop, [1.5, .18, .13], '#893825', [0, .54, .11]).rotation.z = .22;
    RAINBOW.forEach(({ color }, i) => {
      const a = i * Math.PI / (RAINBOW.length - 1);
      part(this.grove.prop, [.27, .52, .27], color, [Math.cos(a) * .65, .35 + Math.sin(a) * .65, 0]).rotation.z = a - Math.PI / 2;
    });
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      part(this.spring.prop, [.41, .6, .3], i % 2 ? '#6686a5' : '#8cbad5', [Math.sin(a) * .52, .2, Math.cos(a) * .52]).rotation.y = a;
    }
    part(this.spring.prop, [.86, .1, .86], '#45d4fc', [0, .38, 0]);
    for (const site of this.sites) mergeParts(site.prop);
  }

  build(game, x, z, color) {
    const spot = clearing(game, x, z);
    const prop = new THREE.Group(), vane = new THREE.Group();
    // Face the flag and its diorama toward the approach from Crestview.
    const yaw = Math.atan2(-spot.x, -spot.z);
    const px = spot.x + Math.cos(yaw) * 1.7, pz = spot.z - Math.sin(yaw) * 1.7;
    prop.rotation.y = yaw;
    prop.position.set(px, game.heightAt(px, pz), pz);
    this.object3d.add(prop);
    game.colliders.push({ x: px, z: pz, radius: .65, sound: 'wood' });
    part(prop, [.12, 3.9, .12], '#754638', [0, 1.86, 0]);
    part(prop, [.23, .25, .23], '#ffce65', [0, 3.85, 0]);
    prop.add(vane);
    vane.position.y = 3.53;
    for (let i = 0; i < 5; i++) {
      part(vane, [.26, .82 - i * .15, .06], i === 1 ? '#fff2c8' : color, [(.13 + i * .24), -.08 * Math.sin(i * 1.3), 0]);
    }
    return { spot, prop, vane };
  }

  update(_dt, game) {
    const p = game.player.object3d.position;
    for (const { prop, vane } of this.sites) {
      prop.visible = prop.position.distanceToSquared(p) < 85 ** 2;
      if (!prop.visible) continue;
      const t = game.elapsed * 3 + prop.position.x;
      vane.rotation.y = game.effects.reduced ? .18 : .15 + Math.sin(t) * .32 + Math.sin(t * 1.7) * .14;
      vane.rotation.z = game.effects.reduced ? 0 : Math.cos(t * 1.7) * .075;
    }
  }
}
