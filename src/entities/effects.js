import * as THREE from 'three';

// Things a hit can do besides damage. Magic bolts use them (a fire mage's burst, a frost mage's
// ice, a storm mage's lightning) and so do weapons (see SWORDS and STAFFS in config.js).

/** Stuck in ice for `seconds`: the monster can't move, and can't hurt you. */
export function freezeMonster(game, monster, seconds) {
  monster.stunTimer = Math.max(monster.stunTimer, seconds);
  monster.frozenUntil = Math.max(monster.frozenUntil ?? 0, game.elapsed + seconds);
  monster.flashTimer = Math.max(monster.flashTimer, seconds);
  monster.velocity.x = monster.velocity.z = 0;
  const mp = monster.object3d.position;
  game.particles?.burst(new THREE.Vector3(mp.x, mp.y + monster.radius, mp.z), { count: 14, colors: ['#e8fbff', '#7ad8ff', '#ffffff'], speed: 2.5, size: 0.16, life: 0.7, gravity: 6 });
  game.sound?.play('charged', { volume: 0.9 });
}

/** A burst at `pos`: every monster within `radius` (except `struck`, the one that was hit) takes `damage`. */
export function burnNearby(game, pos, struck, radius, damage, colors = ['#ff7a2a', '#ffd23f', '#ff4a12'], hit, kind = 'fire') {
  for (const m of [...game.monsters]) {
    if (m === struck || hit?.has(m) || m.health <= 0 || m.hidden) continue;
    const mp = m.object3d.position;
    const dx = mp.x - pos.x;
    const dz = mp.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d - m.radius > radius || Math.abs(mp.y - pos.y) > 3 + m.radius) continue;
    hit?.add(m);
    m.hit(game, { x: -dx / (d || 1), z: -dz / (d || 1) }, damage, { knockback: 5, bolt: true, splash: true, kind });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    game.particles?.burst(new THREE.Vector3(pos.x + Math.cos(a) * radius * 0.5, pos.y, pos.z + Math.sin(a) * radius * 0.5), { count: 2, colors, speed: 4, size: 0.18, life: 0.45, up: 0.6 });
  }
  game.sound?.play('thump', { volume: 0.7 });
  game.cameraRig?.shake(0.2);
}

/** Lightning jumps from `struck` to the nearest other monster within `range`, for `damage`. */
export function chainLightning(game, struck, range, damage, colors = ['#ffe14a', '#ffffff', '#9ad8ff'], knockback = 3, hit) {
  const from = struck.object3d.position;
  let next = null;
  let best = range;
  for (const m of game.monsters) {
    if (m === struck || hit?.has(m) || m.health <= 0 || m.hidden) continue;
    const mp = m.object3d.position;
    const d = Math.hypot(mp.x - from.x, mp.z - from.z) - m.radius;
    if (d < best && Math.abs(mp.y - from.y) < 5 + m.radius) {
      next = m;
      best = d;
    }
  }
  if (!next) return;
  const to = next.object3d.position;
  const a = new THREE.Vector3(from.x, from.y + struck.radius, from.z);
  const b = new THREE.Vector3(to.x, to.y + next.radius, to.z);
  // A jagged line of sparks from one to the other.
  const steps = Math.max(3, Math.ceil(a.distanceTo(b) / 0.6));
  for (let i = 1; i < steps; i++) {
    const p = a.clone().lerp(b, i / steps);
    p.x += (Math.random() - 0.5) * 0.5;
    p.y += (Math.random() - 0.5) * 0.5;
    p.z += (Math.random() - 0.5) * 0.5;
    game.particles?.burst(p, { count: 1, colors, speed: 0.4, size: 0.14, life: 0.3, gravity: 0 });
  }
  const d = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  hit?.add(next);
  next.hit(game, { x: (from.x - to.x) / d, z: (from.z - to.z) / d }, damage, { knockback, bolt: true, chain: true, kind: 'storm' });
  game.sound?.play('charged', { volume: 0.8 });
  return next;
}
