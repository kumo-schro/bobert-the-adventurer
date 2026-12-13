import { COLLISION_PADDING } from '../core/collision.js';
import { SEA } from '../config.js';

// All contacts are fractions of this frame's flight. Infinity means a miss.
// Clip the horizontal circle crossing to the monster's height as well: a close
// shot can be aimed steeply down, or a flying target can pass overhead.
function cylinder(from, step, center, radius, monsterRadius) {
  const x = center.x - from.x, z = center.z - from.z;
  if (Math.abs(x) > radius + Math.abs(step.x) || Math.abs(z) > radius + Math.abs(step.z)) return Infinity;
  let enter = 0, leave = 1;
  const a = step.x ** 2 + step.z ** 2;
  const c = x * x + z * z - radius * radius;
  if (a) {
    const b = x * step.x + z * step.z;
    const disc = b * b - a * c;
    if (disc < 0) return Infinity;
    const root = Math.sqrt(disc);
    enter = Math.max(enter, (b - root) / a);
    leave = Math.min(leave, (b + root) / a);
  } else if (c > 0) return Infinity;
  if (monsterRadius !== undefined) {
    // Like the old point test, allow a block above the head and below the feet.
    const y = center.y + monsterRadius - from.y;
    const halfHeight = monsterRadius + 1;
    if (!step.y && Math.abs(y) > halfHeight) return Infinity;
    if (step.y) {
      const mid = y / step.y, half = halfHeight / Math.abs(step.y);
      enter = Math.max(enter, mid - half);
      leave = Math.min(leave, mid + half);
    }
  }
  return enter <= leave ? enter : Infinity;
}

function box(from, step, c) {
  let enter = 0, leave = 1;
  for (const axis of ['x', 'z']) {
    const offset = c[axis] - from[axis];
    const size = axis === 'x' ? c.halfX : c.halfZ;
    if (Math.abs(offset) > size + Math.abs(step[axis])) return Infinity;
    if (!step[axis]) continue;
    const mid = offset / step[axis], half = size / Math.abs(step[axis]);
    enter = Math.max(enter, mid - half);
    leave = Math.min(leave, mid + half);
  }
  return enter <= leave ? enter : Infinity;
}

// Hills and cave walls occupy whole grid cells. Visit only the cells crossed,
// including a short diagonal across a corner, regardless of the shot's slope.
function terrain(game, grids, from, step) {
  const sx = Math.sign(step.x), sz = Math.sign(step.z);
  let ix = Math.floor(from.x), iz = Math.floor(from.z);
  let tx = sx ? (ix + (sx > 0 ? 1 : 0) - from.x) / step.x : Infinity;
  let tz = sz ? (iz + (sz > 0 ? 1 : 0) - from.z) / step.z : Infinity;
  let t = 0;
  while (t <= 1) {
    for (const grid of grids) if (grid.isSolid(ix, iz)) return t;
    const end = Math.min(tx, tz, 1);
    const mid = (t + end) / 2;
    const x = from.x + step.x * mid, z = from.z + step.z * mid;
    const ground = game.isWalkable(x, z) ? game.heightAt(x, z) : SEA.floor;
    if (from.y + step.y * t <= ground) return t;
    if (from.y + step.y * end <= ground) return (ground - from.y) / step.y;
    if (tx > 1 && tz > 1) break;
    t = Math.min(tx, tz);
    if (tx === t) { ix += sx; tx += 1 / Math.abs(step.x); }
    if (tz === t) { iz += sz; tz += 1 / Math.abs(step.z); }
  }
  return Infinity;
}

/** Move up to the range limit or the first obstruction. A piercing strike can
 * continue through the remaining contacts in this very frame, in flight order. */
export function fly(shot, game, dt, speed, range, reach) {
  const pos = shot.object3d.position;
  const distance = Math.min(speed * dt, Math.max(0, range - shot.travelled));
  const step = shot.velocity.clone().multiplyScalar(distance / speed);
  const stop = obstacle(game, pos, step, distance);
  const contacts = [];
  for (const monster of game.monsters) {
    if (monster.health <= 0 || monster.hidden || shot.hit.has(monster)) continue;
    const t = cylinder(pos, step, monster.object3d.position, monster.radius + reach, monster.radius);
    if (t < stop) contacts.push({ t, monster });
  }
  contacts.sort((a, b) => a.t - b.t);
  let previous = 0;
  for (const { t, monster } of contacts) {
    if (monster.health <= 0 || monster.hidden) continue; // an earlier explosion may have beaten it
    pos.addScaledVector(step, t - previous);
    shot.travelled += distance * (t - previous);
    previous = t;
    shot.hit.add(monster);
    if (!shot.strike(game, monster)) return 'hit';
  }
  const rest = Math.min(stop, 1) - previous;
  pos.addScaledVector(step, rest);
  shot.travelled += distance * rest;
  if (stop <= 1) return 'blocked';
  if (shot.travelled >= range) return 'range';
}

// Shared by shots, target acquisition and area attacks.
export function obstacle(game, pos, step, distance = step.length()) {
  const grids = [];
  let stop = Infinity;
  // Normal shots stay inside the padding of the collision grid.
  const nearby = distance < COLLISION_PADDING ? game.colliders.near?.(pos.x, pos.z) : null;
  for (const c of nearby ?? game.colliders) {
    if (c === game.player.collider || c.isMonster) continue;
    if (c.isSolid) grids.push(c);
    else stop = Math.min(stop, c.halfX !== undefined ? box(pos, step, c) : cylinder(pos, step, c, c.radius));
  }
  return Math.min(stop, terrain(game, grids, pos, step));
}
