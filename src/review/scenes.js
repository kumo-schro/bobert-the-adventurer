// Keep game construction out of this module. The editor lists these scenes
// without importing the renderer, world, or a second copy of the database.
import { CHECKPOINTS, applyCheckpoint, skipQuest } from '../checkpoints.js';
import { colliderAt } from '../core/collision.js';
import { Entity } from '../core/Entity.js';

export const SCENES = [];
const setups = new Map();
function scene(group, id, label, hint, checkpoint, setup, links = {}) {
  SCENES.push({ group, id, label, hint, ...links });
  setups.set(id, { checkpoint, setup });
}

export function sceneURL(id, cls = 'warrior') {
  return '/?' + new URLSearchParams({ practice: id, class: cls });
}

// Only called on a fresh world, after main has authorized practice mode.
export function startScene(game, id) {
  const entry = setups.get(id);
  if (!entry) return false;
  applyCheckpoint(game, entry.checkpoint, { quiet: true });
  if (entry.setup) {
    // Suppress old quest rewards and arrival notices from the fast-forward.
    for (const toast of game.questLog.toasts.splice(0)) toast.el.remove();
    entry.setup(game);
  }
  return true;
}

// A checkpoint can include a quest on another island. For practice-only
// activities, follow the local landmark until the player finishes or starts
// the real quest. No practice objective is registered in a normal adventure.
function practiceGuide(game, next) {
  const pin = new Entity();
  const { label, hint } = game.practice;
  const movePin = () => {
    const point = next();
    if (!point) {
      game.questLog.complete('practice');
      game.remove(pin);
      return;
    }
    pin.object3d.position.set(point.x, point.y ?? game.heightAt(point.x, point.z), point.z);
  };
  pin.update = movePin;
  game.add(pin);
  game.practiceQuest = 'practice';
  game.questLog.set('practice', { title: label, objective: hint, target: { questPosition: pin.object3d.position } });
  movePin();
}

// Face the landmark, leaving room to move and avoiding trees, props and cliffs.
function approach(game, { x, z }, distance = 2, facing = 0) {
  for (let i = 0; i < 16; i++) {
    const a = facing + i * Math.PI / 8;
    const px = x - distance * Math.sin(a), pz = z - distance * Math.cos(a);
    if (game.isWalkable(px, pz, .6) && !colliderAt(px, pz, game.colliders)) {
      game.teleport(px, pz, { facing: a });
      return;
    }
  }
  game.teleport(x, z, { facing });
}

for (const [character, task] of [['Pip', 'Singing glass'], ['Jonah', 'Slime meadow'], ['Elda', 'Rainbow stones'], ['Julian', 'Waterwheel']]) {
  scene('Trail camps', 'camp-' + character.toLowerCase(), character + ' · ' + task,
    'Talk to ' + character + ' at the flag to start the side quest.', 'merchant-done', game => {
      const npc = game.entities.find(e => e.name === character && e.camp);
      const { camp } = npc;
      practiceGuide(game, () => npc.quests[0].stage === 'offer' && npc.object3d.position);
      approach(game, camp, 2, Math.atan2(camp.x, camp.z));
    }, { character });
}

for (const [character, id, label, hint] of [
  ['Pip', 'shells', 'The Runaway Minnow', 'Step on the glowing shells to guide the toy boat to its mooring.'],
  ['Jonah', 'planks', 'Slime on the Rebound', 'Raise each fence board just as the slime reaches it.'],
]) {
  scene('Trail camps', 'camp-' + id, character + ' · ' + label, hint, 'merchant-done', game => {
    const npc = game.entities.find(e => e.name === character && e.camp);
    const q = begin(game, npc.quests, id);
    approach(game, q.puzzle.target.questPosition, 1.4);
  }, { character });
}

scene('Trail camps', 'cascade-garden', 'Julian · Cascade Garden',
  'Turn the fork and the bends so both flowers drink at once. Use the fork again to ride the fountain.', 'geared-up', game => {
    const fork = game.cascadeGarden.controls[0].questPosition;
    approach(game, fork, 1.5, Math.PI);
  }, { character: 'Julian' });

for (const [i, id, label, checkpoint, hint] of [
  [0, 'wood', 'The split log', 'dream-powers', 'Land a Sky Strike inside the wooden ring.'],
  [1, 'tide', 'The twin sails', 'dream-powers', 'Dream Dash between the striped sails.'],
  [2, 'vine', 'The sleeping seed', 'summer', 'Ride the jungle flower into the light.'],
  [3, 'frost', 'The broken mast', 'prophecy', 'Hold jump to glide between the ribs of the ship.'],
]) {
  scene('The fourth beat', 'verse-' + id, label, hint + ' Answer when the fourth star lights up.', checkpoint,
    game => {
      const site = game.refrain.sites[i];
      game.refrain.guide(site);
      game.practiceQuest = 'verse-' + site.id;
      const facing = id === 'vine' ? Math.PI : id === 'tide' ? Math.PI / 4 : 0;
      approach(game, site.pos, id === 'tide' ? 3.5 : 1.6, facing);
    });
}

scene('Discoveries', 'rain-lily', 'Rain Lily · Crestview', 'Catch the seed while the flower is open in the rain.', 'geared-up', game => {
  game.weather.set('rain');
  approach(game, game.stormCache.object3d.position, 1.8);
});
for (const [island, label, checkpoint] of [
  ['jungle', 'The kite · Jungle', 'jungle'], ['fireIsland', 'The fox · Fire Island', 'fire-island'],
  ['tulane', 'The crown · Tulane', 'tulane'], ['spring', 'The butterfly · Bloomwake', 'spring'],
  ['summer', 'The little ship · Sunspire', 'summer'], ['frost', 'The star · Frostreach', 'frost'],
]) {
  scene('Discoveries', 'star-' + island, 'Lost star · ' + label, 'Catch the star when it crosses the marked arc.', checkpoint, game => {
    const site = game.constellation.sites.find(s => s.id === island);
    approach(game, site.pos, 1.8, Math.atan2(-site.trail[0], -site.trail[1]));
  });
}

for (const night of [false, true]) {
  scene('Discoveries', night ? 'moonwake' : 'sea-ways', night ? 'Moonwake · The ghost ship' : 'Coral currents · The tower',
    night ? 'Follow the three glowing moorings by the ship.' : 'Swim between the organ pipes to play the reef.',
    'crystal-quest', game => {
      if (night) game.dayNight.time = .68;
      const { end, z } = game.dock;
      const sea = game.seaWays, tower = sea.routes[0];
      const goal = night ? sea.ship : tower.points[0];
      practiceGuide(game, () => {
        if (night) return !sea.moonwake && sea.ship.knots[sea.knots];
        const index = sea.song?.id === tower.id ? sea.song.next : 0;
        return !sea.charted.has(tower.id) && tower.points[index];
      });
      game.teleport(end - 1, z, { facing: Math.atan2(goal.x - end + 1, goal.z - z) });
    });
}

scene('Discoveries', 'sail', 'Sail the sunrise',
  'Send a bow wave with Attack. Brace on gold for a tailwind or steer out of the ring.', 'boat', game => {
    game.weather.set('clear');
    game.dayNight.time = .021;
    game.boat.build(game);
    game.boat.board(game);
    const point = game.seaWays.routes[0].points[0];
    game.boat.sailTo(game, point.x, point.z, Math.PI / 2);
    game.cameraRig.pitch = .2;
  });

scene('Discoveries', 'crystal-travel', 'Fast travel · The dream', 'Open the save crystal and return to a place you know.', 'dream', game => {
  const stone = game.savePoints.find(s => s.route === 'The dream');
  practiceGuide(game, () => !game.crystals.isOpen && stone.object3d.position);
  approach(game, stone.object3d.position, 2.1);
});

scene('Combat', 'combat', 'King Stuart · Lock on, quick swap and ultimate', 'Try a full ultimate, switch gear and dodge a charge in the Echo Arena.', 'prophecy', game => {
  game.arena.start('kingStuart');
  game.player.ultimateCharge = 100;
}, { monster: 'kingStuart', character: 'Bobert' });
for (const [monster, label] of [
  ['gelationusSlime', 'Gelationus Slime'], ['kraken', 'Kraken'], ['seaSerpent', 'Sea Serpent'],
  ['charibdis', 'Charibdis'], ['masterOak', 'Master Oak'], ['viniac', 'The Viniac'],
  ['thomage', 'Thomage'], ['masterJackson', 'Master Jackson'], ['velizar', 'Velizar the Dragon'],
  ['clawdia', 'Clawdia the Giant Crab'], ['oldRumble', 'Old Rumble'],
  ['queenSkitter', 'Queen Skitter'], ['goldfang', 'Goldfang'],
]) {
  scene('Echo rematches', 'echo-' + monster, label, 'Fight ' + label + ' in the Echo Arena. Leave the ring to end the round.',
    'prophecy', game => game.arena.start(monster), { monster });
}
scene('Combat', 'echo', 'Echo Arena', 'Pick a rival at the arena gate to replay a boss fight.', 'prophecy', game => {
  game.teleport(game.arena.gate.x, game.arena.gate.z, { facing: 0 });
});
scene('Amberfall', 'wind-road', 'Wind Road', 'Run through all eight rings in a single pass.', 'isle', game => approach(game, game.windRoad.rings[0], 5));

// Use the actual quests and their normal victory callbacks, including retries.
function begin(game, chain, id) {
  const quest = chain.find(q => q.id === id);
  for (const q of chain.slice(0, chain.indexOf(quest))) skipQuest(game, q);
  quest.start();
  game.practiceQuest = id;
  return quest;
}
for (const [island, id, label, hint, character, monster] of [
  ['spring', 'buds', 'Bloomwake · Sleeping buds', 'Wake the first bud, then follow the trail to the other two.', 'Briar'],
  ['spring', 'thornhart', 'Thornhart', 'Lead the charge into a blossom to open a weak spot.', 'Briar', 'thornhart'],
  ['summer', 'beacons', 'Sunspire · Three lights', 'Start at Sunrise, then light Noon and Sunset.', 'Sol'],
  ['summer', 'sunscale', 'Sunscale', 'Watch the warning and dodge the stinger.', 'Sol', 'sunscale'],
]) {
  scene(monster ? 'Bosses' : 'Season quests', id, label, hint, island, game => {
    const q = begin(game, game[island].giver.quests, id);
    if (monster) approach(game, q.boss.object3d.position, 8);
    else approach(game, q.stations[0].questPosition);
  }, { character, monster });
}
for (const [id, label, hint, monster] of [
  ['lanterns', 'Maplewood · Lantern ring', 'Light all five lanterns. Each one flips its neighbours.'],
  ['bells', 'Hollowmere · Moon grove', 'Follow the moon moth to wake the flowers after dark.'],
  ['chimes', 'Emberbrook · Ember stones', 'Touch the pillar and repeat the sequence.'],
  ['slimeKing', 'Gloopus the Slime King', 'Fight in the clearing past Maplewood.', 'slimeKing'],
  ['batQueen', 'Duskwing the Bat Queen', 'Dodge her dive beneath the night sky.', 'batQueen'],
  ['colossus', 'Amber Colossus', 'Watch the ground in Emberbrook and dodge the impact.', 'amberColossus'],
]) {
  const key = { bells: 'moon-grove', chimes: 'ember-stones' }[id] ?? id;
  scene(monster ? 'Bosses' : 'Amberfall', key, label, hint, 'dungeons', game => {
    if (id === 'bells' || id === 'batQueen') game.dayNight.time = .72;
    const village = game.pathIsle.villages.find(v => v.elder.quests.some(q => q.id === id));
    const q = begin(game, village.elder.quests, id);
    if (monster) approach(game, q.boss.object3d.position, 8);
    else {
      const target = q.puzzle.lanterns?.[0] ?? q.puzzle.flowers?.[0] ?? q.puzzle.questPosition;
      approach(game, target, 1.55);
    }
  }, { monster });
}

function frostQuest(game, id) {
  const { puffins, frostBells, hush } = game.quests;
  return begin(game, [puffins, frostBells, hush], id);
}
scene('Frostreach', 'puffins', 'Puffin rescue', 'Whistle to the first bird and lead the flock back to Mira.', 'frost', game => {
  approach(game, frostQuest(game, 'puffins').birds[0].questPosition);
}, { character: 'Mira' });
for (const [i, name] of ['Pine Run', 'Tide Run', 'Crown Run'].entries()) {
  scene('Frostreach', 'trail-' + (i + 1), 'Aurora trail · ' + name, 'Skate through the starred arches in order.', 'frost', game => {
    const trail = frostQuest(game, 'frostBells').trails[i];
    approach(game, trail.gates[0], 5, trail.arches[0].rotation.y);
  }, { character: 'Tavi' });
}
scene('Bosses', 'hush', 'The Hush', 'Face the owl at the northern roost. Dodge the cross and jump over rings.', 'frost', game => {
  approach(game, frostQuest(game, 'hush').boss.object3d.position, 8);
}, { character: 'Tavi', monster: 'theHush' });

function allies(game) {
  Object.assign(game.player, { shownAurora: true, heardProphecy: true, briarAlly: true, solAlly: true });
  game.player.useWeapon(game.seasons.aurora.id);
}
scene('The Aurora', 'forge', 'Master Cinder’s prophecy', 'Meet the smith on Sunspire with the Aurora.', 'prophecy', game => {
  game.player.shownAurora = true;
  approach(game, game.summer.forge);
}, { character: 'Master Cinder' });
scene('The Aurora', 'sparks', 'Seasons of Yore', 'Water the vines by the middle bud on Bloomwake.', 'prophecy', game => {
  allies(game);
  const { trials } = game.seasons;
  trials.prepare();
  approach(game, trials.next(game.seasons.master).target.questPosition, 3);
});
for (const [i, id, label, hint] of [
  [1, 'beam', 'Sunspire · Guiding light', 'Stand behind Sunrise and direct its beam through the hoop.'],
  [2, 'leaf', 'Amberfall · Wind mosaic', 'Steer the leaf to the stars using the four fans.'],
  [3, 'ice', 'Frostreach · Ice song', 'Repeat the tune using the three ice keys.'],
]) {
  scene('The Aurora', 'yore-' + id, label, hint, 'prophecy', game => {
    allies(game);
    const trials = game.seasons.trials;
    trials.prepare();
    trials.state.found = trials.puzzles.slice(0, i).flatMap(p => p.ids);
    approach(game, trials.next(game.seasons.master).target.questPosition, 3);
  });
}

scene('The Aurora', 'trials', 'Trials of Yore', 'Choose a harder guardian fight at the Echo Arena gate.', 'prophecy', game => {
  allies(game);
  const { trials } = game.seasons;
  trials.prepare();
  trials.state.found = trials.puzzles.flatMap(p => p.ids);
  game.teleport(game.arena.gate.x, game.arena.gate.z, { facing: 0 });
});
scene('Bosses', 'ward', 'Ward · The final duel', 'Speak to Ward. Dodge each stripe and strike while the blade is stuck.', 'prophecy', game => {
  allies(game);
  game.player.reforged = true;
  game.seasons.ward.setHidden(false);
  approach(game, game.summer.arena);
}, { character: 'Ward', monster: 'shadowWard' });

scene('The fourth beat', 'homecoming', 'Ward · Welcome home', 'Talk to Ward by the cave road and finish the song together.', 'prophecy', game => {
  allies(game);
  game.player.reforged = game.player.wardFreed = true;
  for (const site of game.refrain.sites) game.player.verses[site.id] = 'answered';
  const ward = game.seasons.homeWard.object3d.position;
  practiceGuide(game, () => !game.player.verses.home && ward);
  approach(game, ward, 1.65);
}, { character: 'Ward' });

scene('Echo rematches', 'encore', 'Echo Encore · Trophy cups', 'Try three fights in a row and choose how to recover.', 'prophecy', game => {
  allies(game);
  game.player.reforged = game.player.wardFreed = true;
  game.teleport(game.arena.gate.x, game.arena.gate.z, { facing: 0 });
  practiceGuide(game, () => !game.arena.round && game.arena.gate);
  game.arena.encore.open();
});

for (const c of CHECKPOINTS) {
  scene(c.practice ? 'Combat' : 'Story', c.id, c.label, c.practice ? 'Try your class’s Aurora at the windmill.' : 'Start at this point in the story.', c.id);
}
