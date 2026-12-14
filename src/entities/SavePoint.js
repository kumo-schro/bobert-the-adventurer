import { worldPiece } from '../models/worldArt.js';
import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { part } from '../models/character.js';
import { saveGame } from '../saves.js';

const TOUCH = 1.8; // walk this close and it saves
const REARM = 5; // walk this far away and it'll save again next time

/**
 * A save point: a glowing crystal floating over a stone stand. There's one on every island.
 * Walk up to it and the game saves straight away, under the name you're playing as (the save
 * you loaded or last saved). If your adventure has no name yet, it opens the saved games menu so
 * you can give it one. It's also where you get back up if you're knocked out.
 */
export class SavePoint extends Entity {
  constructor({ x, y = 0, z }, name = 'a save point', stop = null, route = stop) {
    super();
    this.name = name;
    this.stop = stop; // local Amberfall network
    this.route = route;
    this.object3d.position.set(x, y, z);
    this.armed = true;
    if (!worldPiece(this.object3d, 'Waystone')) {
      part(this.object3d, [1.0, 0.5, 1.0], '#7d8088', [0, 0.25, 0]);
      part(this.object3d, [0.7, 0.5, 0.7], '#9a9ca3', [0, 0.7, 0]);
    }
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.35, 32),
      new THREE.MeshBasicMaterial({ color: '#7af0ff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;
    this.object3d.add(this.ring);
    this.crystal = new THREE.Group();
    this.crystal.position.y = 1.7;
    this.object3d.add(this.crystal);
    const c = worldPiece(this.crystal, 'Crystal', { emissive: '#3fd0ff' }) ??
      part(this.crystal, [0.4, 0.7, 0.4], '#7af0ff', [0, 0, 0], { emissive: '#3fd0ff' });
    c.material.emissiveIntensity = 0.9;
    c.rotation.set(0.3, 0, 0.3);
    this.collider = { x, z, radius: 0.55, sound: 'stone' };
  }

  onAdd(game) {
    game.colliders.push(this.collider);
    game.savePoints = [...(game.savePoints ?? []), this];
  }

  // Loading, arriving or waking up here mustn't overwrite a manual save.
  resumeAt(p) {
    const pos = this.object3d.position;
    if (Math.hypot(p.x - pos.x, p.z - pos.z) < TOUCH && Math.abs(p.y - pos.y) < 2) this.armed = false;
  }

  update(dt, game) {
    const player = game.player;
    const p = player.object3d.position;
    const pos = this.object3d.position;
    const dist = Math.hypot(p.x - pos.x, p.z - pos.z);
    this.object3d.visible = game.camera.position.distanceToSquared(pos) < 105 ** 2;
    // A knockback can land at the crystal before an arena round has ended.
    if (game.arena?.round) return;
    if (dist > REARM) this.armed = true;
    if (this.stop && dist < 25 && !player.dead && !player.boat && !player.swimming) {
      // The Hall crystal stands at the far edge of its plaza. Count arriving
      // at the Stone or Ida's table from the south, too.
      const centre = this.stop === 'Hall of Paths' ? game.pathIsle.hall : pos;
      if (Math.hypot(p.x - centre.x, p.z - centre.z) < 15) game.crystals.visit(this);
    }
    if (!this.object3d.visible) return;
    this.crystal.rotation.y += dt * 1.5;
    this.crystal.position.y = 1.7 + Math.sin(game.elapsed * 2) * 0.12;
    const near = dist < TOUCH && Math.abs(p.y - pos.y) < 2 && player.onGround && !player.dead && !player.swimming && !player.boat;
    this.ring.material.opacity = 0.35 + Math.sin(game.elapsed * 3) * 0.15 + (near ? 0.3 : 0);
    if (dist < 2.8 && Math.abs(p.y - pos.y) < 2 && !player.swimming && !player.boat && !player.dead && !game.isUiOpen()
        && player.onGround && !game.bossBar.boss) {
      game.crystals.visit(this);
      const prompt = this.stop || player.hasCrystal ? 'Press T to rest or travel' : 'Press T to rest at the crystal';
      game.dialog.offerInteraction(prompt, dist + .45, () => game.crystals.openAt(this));
    }
    if (!near || !this.armed || game.isUiOpen()) return;
    this.armed = false;
    game.crystals.anchor(this);
    if (game.practice) return;
    if (!game.saveName) {
      game.questLog?.toast('A save crystal! Name your adventure, and every crystal will save it for you. (If you get knocked out, you get back up at the last one you touched.)', { seconds: 7, icon: '💎' });
      game.saveMenu?.open();
      return;
    }
    try {
      saveGame(game, game.saveName);
    } catch {
      game.questLog?.toast("Couldn't save: this browser isn't letting the game store anything.");
      return;
    }
    game.questLog?.toast(`💾 Saved “${game.saveName}”`);
    game.particles?.burst(pos.clone().setY(pos.y + 1.7), { count: 24, colors: ['#7af0ff', '#ffffff', '#3fd0ff'], speed: 3, size: 0.12, gravity: -2 });
    game.sound?.play('magic');
  }
}
