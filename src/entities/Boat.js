import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { colliderAt, pushOut } from '../core/collision.js';
import { sailboat } from '../models/Boat.js';
import { BoatSurf } from './BoatSurf.js';
import { SEA, BOAT } from '../config.js';

const RADIUS = 1.3;
const _seat = new THREE.Vector3();

/** Finn's skiff. Use steps ashore near land and opens the chart in open sea. */
export class Boat extends Entity {
  constructor(dock, menu) {
    super();
    this.dock = dock;
    this.menu = menu; // the boat map (a Shop menu with sailing choices)
    this.built = false;
    this.velocity = new THREE.Vector3();
    this.heading = 0;
    this.object3d.visible = false;
    this.surf = new BoatSurf();
    this.spray = 0;
    const { hull, sail } = sailboat();
    this.model = hull;
    this.sail = sail;
    this.object3d.add(hull);
  }

  onAdd(game) {
    this.game = game;
    game.boat = this;
    game.scene.add(this.surf.art);
    this.mooring = { x: this.dock.end + 2.2, z: this.dock.z + 3.4 };
    this.moor();
  }

  onRemove(game) {
    game.scene.remove(this.surf.art);
  }

  moor() {
    this.object3d.position.set(this.mooring.x, SEA.level, this.mooring.z);
    this.velocity.set(0, 0, 0);
    this.heading = Math.PI / 2;
    this.surf.reset();
  }

  build(game) {
    const player = game.player;
    if (player.coins < BOAT.price) {
      game.questLog.toast(`You need ${BOAT.price - player.coins} more coins to build a boat.`, { icon: '⛵' });
      game.sound?.play('deny');
      return;
    }
    player.coins -= BOAT.price;
    game.sound?.play('buy');
    this.built = true;
    this.object3d.visible = true;
    game.particles?.burst(this.object3d.position.clone().setY(1), { count: 50, colors: ['#a0522d', '#ffffff', '#ffd23f'], speed: 6, size: 0.18 });
    game.questLog.toast('You built a boat!', { icon: '⛵' });
  }

  get boarded() {
    return this.game?.player.boat === this;
  }

  board(game) {
    const player = game.player;
    this.velocity.set(0, 0, 0);
    this.surf.reset();
    player.resetCombat();
    player.combat.clear();
    player.boat = this;
    player.swimming = player.onGround = player.gliding = player.skating = false;
    player.prone = player.coyote = player.jumpBuffer = 0;
    player.velocity.set(0, 0, 0);
    this.heading = player.model.root.rotation.y;
    player.object3d.position.copy(this.seat());
    player.animateSailing(game);
    game.questLog.toast('Send a bow wave or steer out of the ring. Brace on gold for a tailwind!', { icon: '⛵' });
  }

  /** Step out onto the nearest bit of land (or the dock). */
  getOut(game) {
    const player = game.player;
    const spot = this.nearestLand(game);
    if (!spot) return;
    this.leave(player);
    player.onGround = true;
    player.object3d.position.set(spot.x, game.heightAt(spot.x, spot.z), spot.z);
  }

  leave(player) {
    this.surf.reset();
    this.velocity.set(0, 0, 0);
    player.boat = null;
    player.swimming = player.onGround = false;
    player.model.root.position.set(0, 0, 0);
    player.velocity.set(0, 0, 0);
  }

  /** Jump over the side into the sea. */
  hopOut(game) {
    const player = game.player;
    this.leave(player);
    const pos = this.object3d.position;
    player.object3d.position.set(pos.x + Math.cos(this.heading) * 2, SEA.level, pos.z - Math.sin(this.heading) * 2);
  }

  /** Sail somewhere far away (the jungle, or home to the dock). */
  sailTo(game, x, z, heading = 0) {
    this.object3d.position.set(x, SEA.level, z);
    this.heading = heading;
    this.surf.reset();
    this.velocity.set(0, 0, 0);
    const seat = this.seat();
    game.teleport(seat.x, seat.z, { y: seat.y, facing: heading });
    game.player.boat = this; // teleport doesn't take you out of the boat
  }

  nearestLand(game) {
    const pos = this.object3d.position;
    // Most of a voyage is in clear water. Only search along the actual shore.
    if (!game.isWalkable(pos.x, pos.z, -6)) return null;
    for (let r = 1.5; r <= 4.5; r += 0.5) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        const x = pos.x + Math.cos(a) * r;
        const z = pos.z + Math.sin(a) * r;
        if (game.isWalkable(x, z, .35) && game.heightAt(x, z) < 1 && !colliderAt(x, z, game.colliders)) return { x, z };
      }
    }
    return null;
  }

  /** Can the boat be here? Open water in the home sea, or around the jungle or the fire island. */
  canSail(game, x, z) {
    if (game.isWalkable(x, z, -1.6)) return false;
    return Boat.inSea(game, x, z);
  }

  /** Is (x, z) out in one of the seas (the home sea, or round the jungle or the fire island)? Swimming uses this too. */
  static inSea(game, x, z) {
    if (Math.hypot(x, z) < SEA.radius) return true;
    return [game.jungle, game.fireIsland].some((isle) => isle && Math.hypot(x - isle.center.x, z - isle.center.z) < isle.radius + 45);
  }

  seat() {
    const pos = this.object3d.position;
    return _seat.set(pos.x - Math.sin(this.heading) * 0.4, pos.y + 0.5, pos.z - Math.cos(this.heading) * 0.4);
  }

  /** Called by the player each frame while aboard: steer with the camera-relative move direction. */
  drive(dt, game, move, fast) {
    if (game.isUiOpen() || game.uiWasOpen) return this.seat();
    const wind = this.surf.boost > 0 ? 1.35 : 1;
    const speed = (fast ? BOAT.fastSpeed : BOAT.speed) * (game.seaWays?.speed ?? 1) * wind;
    const k = 1 - Math.exp(-(move.lengthSq() ? 4 : 10) * dt);
    this.velocity.x += (move.x * speed - this.velocity.x) * k;
    this.velocity.z += (move.z * speed - this.velocity.z) * k;
    const pos = this.object3d.position;
    const nx = pos.x + this.velocity.x * dt;
    const nz = pos.z + this.velocity.z * dt;
    if (this.canSail(game, nx, pos.z)) pos.x = nx;
    else this.velocity.x = 0;
    if (this.canSail(game, pos.x, nz)) pos.z = nz;
    else this.velocity.z = 0;
    pushOut(pos, RADIUS, game.colliders);
    if (Math.hypot(this.velocity.x, this.velocity.z) > 0.5) {
      const target = Math.atan2(this.velocity.x, this.velocity.z);
      this.heading += Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading)) * (1 - Math.exp(-6 * dt));
    }
    if (this.velocity.lengthSq() > 9 && !game.effects.reduced && (this.spray -= dt) <= 0) {
      this.spray = game.lowPower ? .15 : .075;
      const colors = this.surf.boost ? ['#ffe77c', '#fffce4'] : ['#8ef8ed', '#e7ffff'];
      for (const side of [-1, 1]) {
        const spray = pos.clone();
        spray.x += 1.08 * side * Math.cos(this.heading) - Math.sin(this.heading);
        spray.z -= 1.08 * side * Math.sin(this.heading) + Math.cos(this.heading);
        game.particles.burst(spray, { count: 3, size: .14, speed: 1.6, up: .8, gravity: -5, life: .52, colors });
      }
    }
    return this.seat();
  }

  update(dt, game) {
    const player = game.player;
    const dockDistance = Math.hypot(player.object3d.position.x - this.dock.end, player.object3d.position.z - this.dock.z);
    if (!this.built) {
      if (!player.dead && !game.isUiOpen() && (player.hasCrystal || player.visitedJungle) && dockDistance < 4) {
        game.dialog.offerInteraction(`Press T to build a boat (${BOAT.price} coins)`, dockDistance, () => this.build(game));
      }
      return;
    }
    const pos = this.object3d.position;
    pos.y = SEA.level + (game.effects.reduced ? 0 : Math.sin(game.elapsed * 1.6) * .08);
    this.object3d.rotation.y = this.heading;
    this.model.rotation.z = game.effects.reduced ? 0 : Math.sin(game.elapsed * 1.3) * .04;
    this.sail.rotation.y = .52 + (game.effects.reduced ? 0 : Math.sin(game.elapsed * 2.6) * .07);
    this.surf.art.visible = this.boarded && !player.dead;
    if (player.dead || game.isUiOpen()) return;
    const p = player.object3d.position;

    if (this.boarded) {
      if (!game.uiWasOpen) this.surf.update(dt, game, this);
      if (player.dead || game.isUiOpen()) return;
      if (this.nearestLand(game)) game.dialog.offerInteraction('Press T to get out of the boat', 0.5, () => this.getOut(game));
      else game.dialog.offerInteraction('Press T to open the boat map', 0.5, () => this.menu.open());
      return;
    }
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    const moored = pos.x === this.mooring.x && pos.z === this.mooring.z;
    if (d < 5.6 || (moored && dockDistance < 4)) game.dialog.offerInteraction('Press T to get in the boat', d, () => this.board(game));
    else if (dockDistance < 4) game.dialog.offerInteraction('Press T to call your boat back', dockDistance, () => {
      this.moor();
      game.sound.play('note', { pitch: 1.5 });
      game.particles.burst(pos, { count: 24, colors: ['#8ef8ed', '#ffffff'], speed: 4, size: .18 });
    });
  }
}
