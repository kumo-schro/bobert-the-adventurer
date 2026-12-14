import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { colliderAt } from '../core/collision.js';
import { PLACES, SEA, VILLAGE } from '../config.js';
import { FishKites, pinwheel } from './fishKites.js';

const TAU = Math.PI * 2;
const stamp = new THREE.Object3D();
const tint = new THREE.Color();
const smooth = THREE.MathUtils.smoothstep;

// One light touch on each approach, with more at the far ends of the longer
// roads. Place them after the world's objects, on the verge, clear of doors.
function putWheels(game, root) {
  const wheels = [];
  function place(place, from, dx, dz) {
    const yaw = Math.atan2(-dx, -dz);
    for (let i = 0; i < 24; i++) {
      const r = .14 * i;
      const x = from.x + dx + r * Math.sin(i * 2.4), z = from.z + dz + r * Math.cos(i * 2.4);
      if (!game.isWalkable(x, z, .6) || (place === 'fire' && game.fireIsland.isLava(x, z))) continue;
      const y = game.heightAt(x, z);
      const clear = [-.5, 0, .5].every(a => [-.5, 0, .5].every(b =>
        game.heightAt(x + a, z + b) === y && !colliderAt(x + a, z + b, game.colliders)));
      if (!clear) continue;
      const wheel = pinwheel(place);
      wheel.position.set(x, y, z);
      wheel.root.rotation.y = yaw;
      wheel.rotor.rotation.z = wheels.length * 2.4;
      wheel.root.visible = false;
      root.add(wheel.root);
      wheels.push(wheel);
      break;
    }
  }

  place('home', game.player.spawn, -1.4, -VILLAGE.plazaRadius);
  place('home', game.road.path[Math.floor(game.road.path.length * .5)], 0, -3.4);
  place('home', PLACES.hamlet, 4, -5);
  place('home', game.dock.keeperSpot, -5, -1);
  place('tower', game.towerIsland.center, -game.towerIsland.radius + 5, -3);
  for (const island of SEA.islands) place('coast', island, -2.5, -2);
  place('jungle', game.jungle.arrive, -2.8, -2);
  place('jungle', game.jungle.templeSpot, 6, 11);
  place('fire', game.fireIsland.arrive, -3.2, 2);
  place('tulane', game.tulane.arrive, -3.2, 4);
  for (const town of game.tulane.towns) place('tulane', town.center, 4, 4);
  place('isle', game.pathIsle.arrive, -3.4, 2);
  for (const town of game.pathIsle.villages) place('isle', town.center, -4, 4);
  place('frost', game.frost.arrive, -2.9, 2);
  place('frost', game.frost.harbor, 4.4, 2);
  for (const island of [game.spring, game.summer]) place(island.id, island.arrive, -2.8, 1.5);
  return wheels;
}

// A gust of leaves on the forest floor, blossom on the orchard path, paper
// scraps in the royal colors in Tulane. Rain replaces them with splashes.
const LITTER = {
  home: ['#b9db65', '#f9f796'], jungle: ['#37cc8c', '#a2f55f'],
  spring: ['#ffa2cf', '#fff7eb'], summer: ['#ffbc31', '#fff2a2'],
  isle: ['#ed581b', '#ffb61b'], fire: ['#ff6927', '#ffcf57'],
  tulane: ['#749bff', '#ffe38b'],
};

function mark(mesh, x, y, z, w, h, d, yaw, roll, color) {
  stamp.position.set(x, y, z);
  stamp.rotation.set(0, yaw, roll, 'YXZ');
  stamp.scale.set(w, h, d);
  stamp.updateMatrix();
  mesh.setMatrixAt(mesh.count, stamp.matrix);
  mesh.setColorAt(mesh.count++, tint.set(color));
}

function drawStep(mesh, step) {
  const { x, y, z, kind, yaw, size, colors, age, life, phase } = step;
  const u = age / life;
  const fade = 1 - smooth(u, .58, 1);
  const scale = size * fade;
  if (kind === 'print') {
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    mark(mesh, x + dx * .08, y + .018, z + dz * .08, .29 * scale, .02, .2 * scale, yaw, 0, colors[0]);
    mark(mesh, x + dx * .21, y + .018, z + dz * .21, .21 * scale, .02, .06 * scale, yaw, 0, colors[0]);
    mark(mesh, x - dx * .14, y + .018, z - dz * .14, .22 * scale, .02, .14 * scale, yaw, 0, colors[0]);
    return;
  }
  if (kind === 'bloom') {
    const s = scale * smooth(u, 0, .28);
    const top = y + .22 * s;
    mark(mesh, x, y + .11 * s, z, .055, .22 * s, .055, 0, 0, '#438f50');
    for (let i = 0; i < 5; i++) {
      const a = phase + TAU * i / 5;
      mark(mesh, x + Math.sin(a) * .17 * s, top, z + Math.cos(a) * .17 * s,
        .18 * s, .085 * s, .23 * s, a, .24, colors[i % 2]);
    }
    mark(mesh, x, top + .052 * s, z, .19 * s, .12 * s, .19 * s, phase, 0, '#ffbb28');
    return;
  }
  if (kind === 'skate') {
    mark(mesh, x, y + .022, z, .06 * scale, .018, .94 * scale, yaw, 0, '#caffff');
    return;
  }
  if (kind === 'splash') {
    // A broken, expanding crown, with bright drops in between the ripples.
    const radius = size * (.11 + .52 * Math.sqrt(u));
    for (let i = 0; i < 8; i++) {
      const a = yaw + TAU * i / 8;
      const drop = i % 2 && u < .65;
      const h = drop ? size * 2.5 * u * (.65 - u) : 0;
      mark(mesh, x + Math.sin(a) * radius, y + .088 + h, z + Math.cos(a) * radius,
        (drop ? .07 : radius * .62) * fade, (drop ? .12 : .025) * fade, .045 * scale, a, 0, drop ? '#efffff' : '#8fd9ff');
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const a = phase + i * 2.4;
    const r = size * (.13 + u * (.32 + i * .13));
    const h = kind === 'ember' ? u * 1.3 : Math.sin(u * Math.PI) * (.26 + i * .09);
    const length = kind === 'ember' ? .08 : .2;
    mark(mesh, x + r * Math.sin(a), y + .09 + size * h, z + r * Math.cos(a),
      scale * length, .055 * scale, .1 * scale, a + 4 * u, 5 * u + a, colors[i % 2]);
  }
}

/** Small, transient reactions to movement. No quest, input or save state. */
export class LivingLand extends Entity {
  onAdd(game) {
    game.livingLand = this;
    this.wheels = putWheels(game, this.object3d);
    this.kites = new FishKites();
    this.tracks = [];
    this.marks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 128);
    this.marks.frustumCulled = false;
    this.marks.visible = false;
    this.marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.object3d.add(this.marks, this.kites);
    this.clock = 0;
    this.last = new THREE.Vector3(Infinity, 0, 0);
  }

  step(game, pos, stride, landing) {
    const { player, weather } = game;
    const { region, kind } = weather;
    const yaw = Math.atan2(player.velocity.x, player.velocity.z);
    const side = landing ? 0 : stride % 2 ? .16 : -.16;
    const x = pos.x + side * Math.cos(yaw), z = pos.z - side * Math.sin(yaw);
    const sea = player.swimming && pos.y <= SEA.level;
    if (!sea && (!game.isWalkable(x, z) || game.heightAt(x, z) !== pos.y)) return;
    const step = { x, y: pos.y, z, yaw, age: 0, life: .68, phase: stride * 2.4, size: landing ? 1.45 : 1,
      colors: LITTER[region], kind: 'leaf', sea };
    if (sea || kind === 'rain' || kind === 'lightning') step.kind = 'splash';
    else if (region === 'frost' && game.frost.onIce(x, z)) {
      step.kind = 'skate';
      step.life = 1.5;
    } else if (region === 'spring') {
      step.kind = 'bloom';
      step.life = 1.9;
    } else if (region === 'frost' || region === 'summer' || (region === 'home' &&
        !game.terrain.isGrass(x, z) && !game.dock.isInside(x, z) && !game.towerIsland.isInside(x, z))) {
      step.kind = 'print';
      step.life = 3.5;
      step.colors = region === 'frost' ? ['#85b0d0'] : ['#c99e60'];
    } else if (region === 'fire') step.kind = 'ember';
    else if (region === 'jungle' && game.dayNight.isNight) {
      step.kind = 'ember';
      step.life = 1.3;
      step.colors = ['#64ffc9', '#c6ff52'];
    } else if (!step.colors || (region === 'home' && game.isReserved(x, z)) || (!landing && !player.running && stride % 2)) return;
    if (this.tracks.length >= (game.lowPower || game.graphics?.level >= 2 ? 8 : 16)) this.tracks.shift();
    this.tracks.push(step);
  }

  update(dt, game) {
    const { player, weather, effects } = game;
    const p = player.object3d.position;
    // Keep the last footprints and the pinwheels visible from the shallows.
    const visible = weather.outside && !player.boat && !player.dead;
    this.object3d.visible = visible;
    const stride = Math.floor(player.walkPhase / Math.PI);
    const reset = !visible || this.last.distanceToSquared(p) > 6 ** 2 || this.region !== weather.region;
    if (reset) {
      this.tracks.length = 0;
      this.kites.visible = this.marks.visible = false;
      this.stride = stride;
      this.grounded = player.onGround;
    }
    const splashed = !reset && player.swimming && this.last.y > SEA.level && p.y <= SEA.level;
    this.region = weather.region;
    this.last.copy(p);
    if (!visible) return;
    const paused = game.uiWasOpen || game.isUiOpen();
    const reduced = effects.reduced;
    if (!paused) this.clock += dt;
    game.lighting.lightLand(game, reduced ? 0 : this.clock);
    if (paused && !reset) return;
    const busy = paused || player.stunTimer > 0 || player.isAttacking || player.usingBow ||
      game.bossBar.boss || game.windmill.active || game.arena?.round;
    const jumped = !busy && this.grounded && !player.onGround && player.velocity.y > 0;
    const landed = !this.grounded && player.onGround && player.landTimer > 0;
    this.grounded = player.onGround;

    let nearby;
    const range = game.lowPower || game.graphics?.level >= 2 ? 30 : 56;
    for (const wheel of this.wheels) {
      const d2 = wheel.position.distanceToSquared(p);
      wheel.root.visible = d2 < range * range;
      if (!wheel.root.visible) continue;
      if (d2 < 4.5 ** 2) nearby = wheel;
      const breeze = 1 - smooth((p.x - wheel.position.x) ** 2 + (p.z - wheel.position.z) ** 2, 1, 25);
      if (!reduced && !paused) {
        // Rise just above Bobert's head as he comes up to the post.
        wheel.root.scale.setScalar(1 + .42 * breeze);
        wheel.gust = Math.max(0, wheel.gust - dt * 2);
        if (player.rolling || landed) wheel.gust = Math.max(wheel.gust, breeze * 4);
        const wind = weather.kind === 'lightning' ? 2.2 : 1 + (weather.gust || 0);
        wheel.rotor.rotation.z -= dt * (wind + breeze * 3.4 + wheel.gust);
      } else if (reduced) wheel.root.scale.setScalar(1.18);
    }
    if (nearby && !busy && !this.kites.visible && !this.hinted && player.onGround && !game.questLog.toasts.length) {
      game.questLog.toast('Jump by a pinwheel to fly the fish kites!', { icon: '🎏' });
      this.hinted = true;
    }
    if (jumped && nearby) {
      if (!this.kites.visible) this.kites.launch(game, nearby);
      else if (this.kites.flip <= 0) this.kites.flip = 1;
      this.hinted = true;
      nearby.gust = 5;
    }
    if (this.kites.visible) this.kites.fly(dt, weather, reduced);

    if (reduced || game.bossBar.boss || game.arena?.round) this.tracks.length = 0;
    else if (!busy && !player.rolling && (splashed || landed || (stride !== this.stride && (player.onGround || player.swimming)))) {
      this.step(game, p, stride, landed || splashed);
    }
    this.stride = stride;
    const mesh = this.marks;
    mesh.count = 0;
    for (let i = this.tracks.length - 1; i >= 0; i--) {
      const step = this.tracks[i];
      step.age += dt;
      if (step.sea) step.y = game.water.mesh.position.y - .055;
      if (step.age >= step.life) this.tracks.splice(i, 1);
      else drawStep(mesh, step);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.material.color.setScalar(.5 + .5 * game.dayNight.daylight);
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }
}
