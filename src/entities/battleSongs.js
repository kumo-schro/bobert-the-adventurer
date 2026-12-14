import { Vector3 } from 'three';
import { DODGE } from '../config.js';
import { MagicBolt } from './MagicBolt.js';
import { freezeMonster } from './effects.js';
import { obstacle } from './projectile.js';
import { battleSong, tunePose } from './songbook.js';

const effects = { push: wave, pull: wave, bounce: ricochet, storm: ricochet, fire: breath, roots, frost, dream, guard, lights };

export function tuneFinisher(player) {
  const { move, weapon, subclass } = player;
  const score = battleSong(weapon);
  tunePose(move, score);
  // Share the response across every ray of a fan and every hit in a sweep.
  // Capture the power and melody before a flying note can outlive its cast.
  const power = Math.max(1, Math.ceil(player.attackDamage / 2));
  let played = false;
  move.onHit = (game, target) => {
    if (played || player.dead || player.boat || game.windmill.active ||
        player.weapon !== weapon || player.subclass !== subclass) return;
    played = true;
    const at = center(target);
    const { colors } = score;
    player.combat.gain(8);
    game.sound.play('note', { pitch: score.notes[3], volume: .65 });
    const label = center(player);
    label.y += 2.8;
    game.floatText?.(label, score.name, 'perfect');
    game.particles.burst(at, { count: 14, speed: 4, gravity: 6, colors, life: .5 });
    effects[score.effect]?.({ game, player, at, target, colors, power, score });
  };
}

function center(m) {
  const pos = m.object3d.position.clone();
  pos.y += m.radius ?? 1.2;
  return pos;
}

// Check sight from the point of impact, not from Bobert. A note can round
// the corner of a doorway, but it can't jump through a dungeon wall.
function nearby({ game, at, target }, radius, small = false) {
  const others = [];
  for (const m of game.monsters) {
    if (m === target || m.health <= 0 || m.hidden || m.outsideArena || (small && m.boss)) continue;
    if (m.object3d.position.distanceTo(at) > radius + m.radius) continue;
    const to = center(m);
    const delta = to.clone().sub(at);
    if (delta.length() <= radius + m.radius && obstacle(game, at, delta) > 1) others.push({ m, to, delta });
  }
  return others.sort((a, b) => a.delta.lengthSq() - b.delta.lengthSq());
}

function ricochet(ctx) {
  const { game, at, target, power, colors, score } = ctx;
  const storm = score.effect === 'storm';
  const wet = ['rain', 'lightning'].includes(game.weather.kind);
  const count = storm ? (wet ? 3 : 2) : 1;
  const hit = new Set([target]);
  for (const { to } of nearby(ctx, 7).slice(0, count)) {
    game.add(new MagicBolt(at, MagicBolt.aim(at, to, 0), power, {
      colors, hit, range: 8, shape: storm ? null : 'note', element: storm ? 'storm' : 'spirit',
    }));
  }
}

function breath({ game, player, at, target, colors, power }) {
  const from = player.object3d.position;
  const angle = Math.atan2(at.x - from.x, at.z - from.z);
  const hit = new Set([target]);
  for (const turn of [0, -.42, .42]) {
    game.add(new MagicBolt(at, MagicBolt.aim(at, null, angle + turn), power, { colors, hit, range: 7, element: 'fire' }));
  }
  game.sound.play('fire', { volume: .5 });
}

function wave(ctx) {
  const { game, at, power, score, colors } = ctx;
  const pull = score.effect === 'pull';
  for (const { m, delta } of nearby(ctx, pull ? 5 : 3.6, true)) {
    const d = Math.hypot(delta.x, delta.z) || 1;
    delta.multiplyScalar((pull ? 1 : -1) / d);
    // A slam would knock them down and cancel the outward motion.
    m.hit(game, delta, power, { kind: pull ? 'spirit' : 'smash', knockback: pull ? Math.min(d * 4, 12) : 15 });
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const p = at.clone().add(new Vector3(Math.sin(a) * 2, -.45, Math.cos(a) * 2));
    game.particles.burst(p, { count: 2, colors, life: .42, speed: 2, gravity: 4, size: .15 });
  }
}

// Vines stop a wind-up. Bosses keep their footing and their normal openings.
function roots(ctx) {
  const { game, target, colors } = ctx;
  const caught = nearby(ctx, 3.8, true);
  if (!target.boss && target.health > 0) caught.push({ m: target });
  for (const { m } of caught) {
    m.stunTimer = Math.max(m.stunTimer, 1.6);
    m.velocity.x = m.velocity.z = 0;
    const pos = m.object3d.position, p = pos.clone();
    for (let i = 0; i < 15; i++) {
      p.set(pos.x + Math.cos(i) * m.radius, pos.y + i * .1, pos.z + Math.sin(i) * m.radius);
      game.particles.burst(p, { colors, count: 1, speed: .35, gravity: 0, life: 1.2, size: .19 });
    }
  }
}

function frost(ctx) {
  for (const { m } of nearby(ctx, 4, true)) freezeMonster(ctx.game, m, 1.4);
}

function dream({ game, player }) {
  game.slowMo(DODGE.slowMo, DODGE.slowMoScale);
  player.counterTimer = DODGE.counterTime;
  player.dodgeCooldown = 0;
}

function guard({ game, player, colors }) {
  player.invulnerable = Math.max(player.invulnerable, 1);
  game.particles.burst(center(player), { colors, count: 30, speed: 1.7, life: .9, up: .35, gravity: 0 });
}

function lights({ game, player, at, colors }) {
  player.combat.gain(18);
  const end = center(player);
  for (let i = 0; i < 20; i++) {
    const t = i / 20;
    const p = at.clone().lerp(end, t);
    p.y += Math.sin(t * Math.PI) * 2;
    game.particles.burst(p, { colors, count: 2, speed: .8, gravity: -1, life: .45, size: .15 });
  }
}
