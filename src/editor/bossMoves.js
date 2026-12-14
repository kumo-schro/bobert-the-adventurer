import { Box3, Group, MathUtils, Vector3 } from 'three';
import { attackTime } from '../entities/Monster.js';
import { IMPACT_FLASH, MonsterMove } from '../entities/MonsterMove.js';

// Pick a move as the fight would at this stage, without spawning a player, taking
// damage, or altering the game database. The game's getters supply the actual moves.
function choices(m) {
  switch (m.species) {
    case 'charibdis': return ['Whirlpool', 'Bite'];
    case 'thomage': return ['Star fan', 'Runes', 'Furious star fan', 'Footstep runes'];
    case 'shadowWard': return ['Black blade', 'Cross cut', 'Double cut'];
    case 'thornhart': return ['Roots + charge', 'Twin roots + charge'];
    case 'sunscale': return ['Charge', 'Charge + stinger'];
    case 'theHush': return ['Frost ring', 'Snowfall', 'Ice paths', 'Twin gusts', 'Paths + ring', 'Gusts + ring'];
    case 'gelationusSlime': return ['Belly flop', 'Jelly rush'];
    case 'slimeKing': return ['Crown ring', 'Jelly cross'];
    case 'batQueen': return ['Screech', 'Dive', 'Echo ring'];
    case 'amberColossus': return ['Pound', 'Crystal', 'Cracks + aftershock'];
    case 'oldRumble': return ['Pound', 'Crack', 'Shock wave'];
    case 'queenSkitter': return ['Web', 'Twin webs', 'Web cross'];
    case 'goldfang': return ['Pounce', 'Claws'];
  }
  if (m.pound) return m.quake ? ['Pound', 'Quake'] : ['Pound'];
  if (m.splat) return ['Splat'];
  if (m.screech) return ['Screech'];
  if (m.web) return ['Web'];
  if (m.clap) return [m.clap.shape === 'clap' ? 'Clap' : 'Slap'];
  if (m.pounce) return [m.striped ? 'Pounce + sweep' : 'Pounce'];
  if (m.fall) return ['Stone fall'];
  if ('signatureMove' in m && 'specialRange' in m.stats) {
    const label = {
      shark: 'Rush', seaSerpent: 'Spark ring', kraken: 'Tentacle cross', snake: 'Rush', frog: 'Tongue',
      masterOak: 'Staff wave', viniac: 'Roots', masterJackson: 'Running thrust', lavaMonster: 'Lava splash',
      emberBat: 'Twin embers', magmaSlime: 'Magma ring', velizar: 'Fireballs + dive', sandCrab: 'Twin marks',
      clawdia: 'Sand wave', kingStuart: 'Shield charge', tulaneGuard: 'Thrust', wisp: 'Ring',
      rimehare: 'Ice track', bellwing: 'Frost gust',
    };
    return [label[m.species] ?? 'Special attack'];
  }
  return [];
}

function pick(actor, index) {
  if (actor.species === 'theHush') return actor.attackPattern[index % 2];
  if (actor.attackPattern) return actor.attackPattern[index];
  if (actor.pound) return index ? actor.quake : actor.pound;
  return actor.signatureMove ?? actor.splat ?? actor.screech ?? actor.web ?? actor.clap ?? actor.pounce ?? actor.fall;
}

// The stage is reused for idle, walking and every attack. Restore even hidden
// pieces like Ward's planted sword and the changing light in the Hush's crown.
export function poseSnapshot(root) {
  const pieces = [];
  root.traverse(node => {
    const { position, quaternion, scale, visible, material } = node;
    const light = material?.emissive?.clone();
    const intensity = material?.emissiveIntensity;
    const p = position.clone(), q = quaternion.clone(), s = scale.clone();
    pieces.push(() => {
      position.copy(p);
      quaternion.copy(q);
      scale.copy(s);
      node.visible = visible;
      if (light) {
        material.emissive.copy(light);
        material.emissiveIntensity = intensity;
      }
    });
  });
  return () => { for (const restore of pieces) restore(); };
}

// These two bosses summon separate entities instead of using a MonsterMove.
// Capture the actual spell meshes in the studio and sample their motion without
// inserting them in a running world. Each seek starts at the same cast.
function customAttack(monster, index, stats, time) {
  const actor = Object.create(monster, { enraged: { value: index >= 2 } });
  const target = new Vector3(0, 0, 6);
  const game = { elapsed: 0, player: { dead: true, object3d: { position: target } }, isUiOpen: () => false };
  // A pasted draft can be arbitrarily large. Keep the studio responsive
  // without truncating the owner's data.
  if (monster.species === 'thomage') {
    stats = { ...stats };
    for (const key of ['bolts', 'angryBolts', 'runes', 'angryRunes']) stats[key] = Math.min(stats[key], 64);
  }
  Object.assign(actor, { stats, game, awake: true });
  const effects = [];
  let restore;
  actor.summon = (_, effect) => {
    const object = effect.object3d;
    effects.push({ effect, origin: object.position.clone() });
    actor.object3d.add(object);
  };
  const fish = actor.species === 'charibdis';
  const whirl = fish && index === 0;
  const runes = !fish && index % 2 === 1;
  if (runes && actor.angry) {
    const count = Math.max(1, Math.floor(stats.angryRunes));
    actor.footprints = Array.from({ length: count + 1 }, (_, i) => new Vector3(0, 0, 9 - 9 * i / count));
  }
  const cast = actor.footprints ? time(stats.traceWindup) : fish ? (whirl ? stats.onSeconds : time(stats.biteWindup))
    : time(stats.castWindup) / (actor.angry ? Math.max(.01, stats.angryCastSpeed) : 1);
  const release = fish ? (whirl ? Math.min(2, stats.offSeconds) : time(stats.biteCooldown))
    : runes ? time(stats.runeWarning) : Math.min(3, 12 / Math.max(.01, stats.boltSpeed));
  return {
    duration: Math.max(.01, cast + release + (actor.footprints ? time(stats.traceDelay) * (actor.footprints.length - 1) : 0)),
    span: fish ? Math.max(8, 2 * (whirl ? stats.whirlpoolRadius + 2 * stats.currentRadius : stats.biteRange)) : Math.max(15, 10 + stats.runeRadius * 2),
    centerZ: fish ? 0 : 4,
    sample(t) {
      restore ??= poseSnapshot(actor.object3d);
      restore();
      game.elapsed = t;
      if (fish) {
        actor.whirling = actor.whirlpool.visible = whirl && t < cast;
        if (whirl) actor.markCurrent(target);
        for (const ring of actor.rings) ring.scale.setScalar(stats.whirlpoolRadius / Math.max(.01, actor.whirlpoolRadius));
        actor.biteWindup = whirl ? 0 : cast - t;
        actor.animate(t, game);
        return actor.opening || actor.battleHint;
      }
      actor.object3d.position.y = stats.hover;
      actor.spell = runes ? 'runes' : 'bolts';
      actor.state = 'cast';
      actor.animate(t, game);
      const hint = actor.battleHint;
      if (!effects.length) {
        if (runes) actor.castRunes(game, release, () => .5, time(stats.traceDelay));
        else actor.castBolts(game);
      }
      if (t >= cast) {
        actor.state = 'float';
        actor.animate(t, game);
      }
      actor.castGlow(t < cast ? t / cast : 0);
      for (const { effect, origin } of effects) {
        const object = effect.object3d;
        object.visible = t >= cast && t < cast + (effect.warning ?? release);
        if (!object.visible) continue;
        object.position.copy(origin);
        object.position.y -= stats.hover;
        if (runes) {
          effect.timer = effect.warning;
          effect.ring.rotation.z = 0;
        } else {
          effect.life = release;
          object.rotation.set(0, 0, 0);
        }
        effect.update(t - cast, game);
      }
      return hint;
    },
    dispose() {
      for (const { effect } of effects) {
        effect.object3d.removeFromParent();
        effect.onRemove?.();
      }
      restore?.();
    },
  };
}

function timeline(monster, index, stats, all) {
  const time = seconds => attackTime(seconds, Math.max(.01, all.attackSpeed));
  if (monster.species === 'charibdis' || monster.species === 'thomage') return customAttack(monster, index, stats, time);
  const stage = monster.species === 'theHush' ? 1 + Math.floor(index / 2)
    : monster.species === 'shadowWard' ? index + 1
    : index > (monster.pound ? 1 : 0) ? 2 : 1;
  const actor = Object.create(monster, { stage: { value: stage }, enraged: { value: stage > 1 } });
  const player = { object3d: { position: new Vector3(0, 0, (stats.specialRange ?? 0) * .42) } };
  Object.assign(actor, {
    stats, cracks: stage - 1, stageTwoMoves: index === 2 && !monster.pound ? 1 : 0,
    game: { player, heightAt: () => 0 }, object3d: new Group(), body: new Group(),
    velocity: new Vector3(), moving: 0, awake: true,
  });
  const first = pick(actor, index);
  const pound = first.shape === 'pound';
  const rest = pound ? stats.poundCooldown / 2 : stats.stuckTime ?? (stage === 3 ? stats.finalRest : all.specialRest);
  const moves = [];
  const box = new Box3();
  const dir = new Vector3(0, 0, 1);
  let end = 0;

  // Plan in a detached group. Asking for the length or camera bounds must
  // never change the displayed pose or put a warning on the idle model.
  function add(spec, windup) {
    const move = new MonsterMove(actor, spec.dir ?? dir, spec, time(windup), time(all.rushTime));
    move.start = end;
    end += move.windup + move.rushTime;
    move.end = end;
    moves.push(move);
    // Sunscale's stinger starts at the far end of the charge.
    actor.object3d.updateMatrixWorld();
    box.expandByObject(move.group);
    if (move.rushTime) actor.object3d.position.addScaledVector(move.dir, move.range);
    return move;
  }
  const move = add(first, pound ? stats.poundWindup : stats.specialWindup);
  const next = actor.followUp?.(move);
  if (next) add(next, next.windup);

  const centerZ = (box.min.z + box.max.z) / 2;
  const span = Math.max(box.max.z - box.min.z, box.max.x - box.min.x, Math.abs(centerZ) * 2 + monster.radius * 2);
  const duration = end + Math.max(IMPACT_FLASH, time(next && stats.diveRest !== undefined ? stats.diveRest : rest));
  let restore, model, clock;

  function rewind() {
    if (!restore) {
      restore = poseSnapshot(monster.object3d);
      for (const part of moves) monster.object3d.add(part.group);
    } else restore();
    model = Object.create(actor);
    model.object3d = monster.object3d;
    model.body = monster.body;
    model.seals?.forEach((seal, i) => { seal.visible = i >= model.cracks; });
    clock = 0;
  }

  function advance(t) {
    const dt = t - clock;
    clock = t;
    const active = moves.find(part => t < part.end);
    const part = active ?? moves.at(-1);
    part.time = part.windup - (t - part.start);
    part.released = part.time <= 0;
    const pos = model.object3d.position;
    pos.copy(part.origin);
    model.velocity.set(0, 0, 0);
    if (part.rushTime && part.released) {
      pos.addScaledVector(part.dir, part.range * MathUtils.smoothstep(-part.time, 0, part.rushTime));
      if (active) model.velocity.copy(part.dir).multiplyScalar(part.range / part.rushTime);
    }
    if (part.shape === 'target') model.dive?.(part);
    model.special = active;
    model.afterglow = moves.some(m => t >= m.end && t < m.end + IMPACT_FLASH);
    model.exposed = !active;
    model.rest = active ? 0 : Math.max(0, duration - t);
    model.game.elapsed = t;
    model.animatePose(dt, model.game);
  }

  return {
    duration, span, centerZ,
    sample(t) {
      if (!model || t < clock) rewind();
      // Replay the same easing on a backward seek. Cap the work even for
      // unusually long draft timings and only update geometry once per frame.
      const start = clock;
      const steps = Math.max(1, Math.min(180, Math.ceil((t - start) * 60)));
      for (let i = 1; i <= steps; ++i) advance(start + (t - start) * i / steps);
      for (const part of moves) {
        part.group.visible = t >= part.start && t < part.end + IMPACT_FLASH;
        if (!part.group.visible) continue;
        part.group.position.copy(part.origin).sub(model.object3d.position);
        if (part.refrain) {
          part.refrain.root.visible = t < part.end;
          part.refrain.pose(part);
        }
        const flash = t < part.end ? 0 : 1 - (t - part.end) / IMPACT_FLASH;
        part.fill.uniforms.progress.value = flash ? 1 : part.progress;
        part.fill.uniforms.flash.value = flash;
        part.edge.opacity = flash || .72 + .28 * part.progress;
      }
      return model.special?.hint ?? model.opportunity ?? '';
    },
    dispose() {
      for (const part of moves) part.dispose();
      restore?.();
    },
  };
}

export function bossMoves(monster, getMonsters) {
  return choices(monster).map((label, index) => {
    let sequence, stats, all;
    function current() {
      const db = getMonsters();
      const local = db[monster.species].stats, shared = db.all.stats;
      if (!sequence || changed(local, stats) || changed(shared, all)) {
        sequence?.dispose();
        stats = values(local);
        all = values(shared);
        sequence = timeline(monster, index, stats, all);
      }
      return sequence;
    }
    return {
      id: 'attack-' + index, label,
      get span() { return current().span; },
      get centerZ() { return current().centerZ; },
      duration: () => current().duration,
      sample: seconds => current().sample(seconds),
      dispose() { sequence?.dispose(); sequence = null; },
    };
  });
}

function changed(fields, snapshot) {
  for (const key in fields) if (fields[key].value !== snapshot[key]) return true;
  return false;
}
function values(fields) {
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
}
