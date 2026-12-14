// This module is loaded only for a visible preview. Animation sampling does not
// start a game, read a player's save, or run attack and quest side effects.
import * as THREE from 'three';
import { CLASSES, PLAYER } from '../config.js';
import { initializeRelief, reliefUniforms } from '../core/relief/ReliefMaterial.js';
import { Player } from '../entities/Player.js';
import { alternate, finisherFor } from '../entities/combat.js';
import { battleSong, tunePose } from '../entities/songbook.js';
import { createCharacter, poseWalk } from '../models/character.js';
import { loadCharacterArt } from '../models/characterArt.js';
import { createFish, createGecko } from '../models/critters.js';
import { LOOKS } from '../models/people.js';
import { loadWorldArt, worldPiece } from '../models/worldArt.js';
import { Owlet } from '../quest/frostQuests.js';
import { bossMoves, poseSnapshot } from './bossMoves.js';
import { speakers } from './modelStage.js';
import { createMonster } from './monsterModels.js';

let assets;
export function loadStudio() {
  reliefUniforms.uWaterY.value = -100;
  return assets ??= Promise.all([loadCharacterArt(), loadWorldArt(), initializeRelief(true)]).catch(error => {
    assets = null;
    throw error;
  });
}

export function studioModel(file, id, entry, getMonsters) {
  if (file === 'scenery') {
    const object = new THREE.Group();
    if (!worldPiece(object, id)) throw new Error('Missing scenery model ' + id);
    return { object, clips: [{ label: 'Turntable', duration: () => 10, sample(t) { object.rotation.y = t * Math.PI / 5; } }] };
  }
  if (file === 'weapons' || id === 'Bobert') return adventurer(id, entry);
  if (file === 'monsters' || Object.hasOwn(speakers, id)) {
    return creature(file === 'monsters' ? id : speakers[id], getMonsters);
  }
  if (id === 'The Owlet') return owlet();
  const look = LOOKS[entry.look];
  const model = id === 'Grayson' ? createFish() : id === 'Barrett' ? createGecko() : createCharacter(look.colors);
  look?.decorate?.(model);
  return {
    object: model.root,
    clips: ['Walk', 'Talk', 'Idle'].map(label => ({
      label, duration: () => Math.PI * 2,
      sample(t) {
        poseWalk(model, t * 4, label === 'Walk' ? .7 : 0);
        model.idle?.(t);
        if (label === 'Talk') model.armR.rotation.x = -.9 + Math.sin(t * 6) * .25;
      },
    })),
  };
}

function owlet() {
  const quest = {};
  const bird = new Owlet({ frost: { roost: { x: 7, z: -13 } }, heightAt: () => 0 }, quest);
  bird.object3d.rotation.y = 0;
  const position = new THREE.Vector3(0, 0, -5);
  const clips = ['Watch', 'Sleep'].map(label => ({
    label, duration: () => Math.PI * 2,
    sample(t) {
      quest.stage = label === 'Sleep' ? 'complete' : 'active';
      position.x = 5 * Math.sin(t);
      bird.update(2, { elapsed: t, player: { object3d: { position } } });
    },
  }));
  return { object: bird.object3d, clips };
}

function creature(id, getMonsters) {
  const monster = createMonster(id);
  monster.object3d.position.set(0, 0, 0);
  const frame = { elapsed: 0, player: { object3d: { position: new THREE.Vector3(0, 0, 10) } } };
  const restore = poseSnapshot(monster.object3d);
  const velocity = new THREE.Vector3();
  const travel = monster.aquatic ? 'Swim' : monster.flying ? 'Fly' : 'Run';
  const clips = [travel, 'Idle'].map(label => ({
    label, duration: () => 4,
    sample(t) {
      const speed = label === travel ? getMonsters()[id].stats.speed?.value ?? 3 : 0;
      // Animate the shared rig with a fresh set of clocks, so seeking back
      // does not accumulate turns, wingbeats, or the eel's swimming phase.
      restore();
      const actor = Object.create(monster);
      actor.velocity = velocity.set(0, 0, speed);
      actor.moving = speed;
      frame.elapsed = t;
      actor.animate(t, frame);
    },
    dispose: restore,
  }));
  clips.push(...bossMoves(monster, getMonsters));
  return { object: monster.object3d, clips };
}

function adventurer(id, entry) {
  const player = new Player();
  const clips = [];
  function pose(t, moving = false) {
    player.velocity.z = moving ? PLAYER.runSpeed : 0;
    player.walkPhase = player.velocity.z * t * 1.6;
    player.animate(0, false, { elapsed: t });
  }
  if (id === 'bow') {
    player.giveBow();
    player.holdBow();
    player.sword.visible = false;
    player.drawing = true;
    const duration = () => Math.max(.01, entry.stats.drawTime.value);
    clips.push({ label: 'Draw', duration, sample(t) {
      player.charge = t / duration() * player.drawTime;
      pose(t);
    } });
  } else {
    if (id !== 'Bobert') {
      const job = Object.keys(CLASSES).find(job => CLASSES[job].weapons.some(w => w.id === id));
      player.setClass(job);
      player.giveWeapon(id);
    }
    const duration = move => Math.max(.18, move.duration / (entry.stats?.speed?.value || 1));
    const attack = (label, moves, song) => ({
      label,
      duration: () => moves.reduce((sum, move) => sum + duration(move), song ? .35 : 0),
      sample(t) {
        const elapsed = t;
        if (song && t > duration(moves[0])) {
          t -= .35;
          if (t <= duration(moves[0])) {
            player.attackTimer = 0;
            pose(elapsed);
            return '♪ Wait for gold';
          }
        }
        for (const move of moves) {
          player.move = move;
          player.attackDuration = duration(move);
          t -= player.attackDuration;
          if (t <= 0) break;
        }
        player.attackTimer = Math.max(0, -t);
        pose(elapsed);
        if (song) return player.move.finisher ? song.hint : player.move.name;
      },
      dispose() { player.attackTimer = 0; },
    });
    clips.push(attack('Full combo', player.moves));
    player.moves.forEach((move, i) => clips.push(attack((i + 1) + ' · ' + move.name, [move])));
    const song = battleSong(player.weapon);
    const timed = [...player.moves];
    timed[1] = alternate(player);
    timed[timed.length - 1] = tunePose(finisherFor(timed.at(-1), null, player.weapon), song);
    clips.push(attack('♪ ' + song.name, timed, song));
    clips.push({
      label: 'Roll', duration: () => player.dodgeLength,
      sample(t) { player.dodgeTimer = player.dodgeLength - t; pose(t); },
      dispose() { player.dodgeTimer = 0; },
    });
  }
  clips.push({
    label: 'Run', duration: () => Math.PI * 8 / (PLAYER.runSpeed * 1.6),
    sample: t => pose(t, true),
  }, { label: 'Idle', duration: () => Math.PI * 2 / 2.8, sample: t => pose(t) });
  return { object: player.object3d, clips };
}
