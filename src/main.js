import { loadWorldArt } from './models/worldArt.js';
import { loadCharacterArt } from './models/characterArt.js';
import * as THREE from 'three';
import { Game } from './core/Game.js';
import { initializeRelief, reliefUniforms } from './core/relief/ReliefMaterial.js';
import { Sky } from './world/Sky.js';
import { Lighting } from './world/Lighting.js';
import { Mountains } from './world/Mountains.js';
import { SeaWays } from './world/SeaWays.js';
import { Water } from './world/Water.js';
import { Ground } from './world/Ground.js';
import { Dock } from './world/Dock.js';
import { TowerIsland } from './world/TowerIsland.js';
import { SmallIsland } from './world/SmallIsland.js';
import { CharibdisCave } from './world/CharibdisCave.js';
import { Road, Lane } from './world/Road.js';
import { IsleVillage } from './world/IsleVillage.js';
import { Cellar } from './world/Cellar.js';
import { Refrain } from './world/Refrain.js';
import { LivingLand } from './world/LivingLand.js';
import { Weather } from './world/Weather.js';
import { DayNight } from './world/DayNight.js';
import { Gathering } from './world/Gathering.js';
import { Jungle } from './world/Jungle.js';
import { FrostReach } from './world/FrostReach.js';
import { FireIsland } from './world/FireIsland.js';
import { Tulane } from './world/Tulane.js';
import { SeasonIsland } from './world/SeasonIsland.js';
import { Seasons } from './quest/seasons.js';
import { PuffinQuest, AuroraQuest, HushQuest } from './quest/frostQuests.js';
import { LanternFair } from './quest/LanternFair.js';
import { ARENA, EchoArena } from './world/EchoArena.js';
import { WindRoad } from './world/WindRoad.js';
import { PathIsle } from './world/PathIsle.js';
import { DeepWorld, DiveSpot } from './world/Deep.js';
import { Dungeon, DungeonDoor } from './world/Dungeon.js';
import { Intro, Ending, introSeen } from './ui/Cutscene.js';
import { Underwater } from './world/Underwater.js';
import { DreamWorld, DreamPortal } from './world/Dream.js';
import { Wisp } from './entities/Wisp.js';
import { Inn } from './world/Inn.js';
import { LostConstellation } from './world/LostConstellation.js';
import { StormCache } from './world/StormCache.js';
import { CascadeGarden } from './world/CascadeGarden.js';
import { TrailCamps } from './world/TrailCamps.js';
import { Village } from './world/Village.js';
import { CavePath } from './world/CavePath.js';
import { Cave } from './world/Cave.js';
import { StoneCircle } from './world/StoneCircle.js';
import { Flowers } from './world/Flowers.js';
import { Foliage } from './world/lush/Foliage.js';
import { lush } from './world/lush/uniforms.js';
import { Forest } from './world/Forest.js';
import { Clouds } from './world/Clouds.js';
import { Butterflies } from './entities/Butterflies.js';
import { Particles } from './entities/Particles.js';
import { Player } from './entities/Player.js';
import { Npc } from './entities/Npc.js';
import { Grayson } from './entities/Grayson.js';
import { CrystalMenu } from './ui/CrystalMenu.js';
import { SavePoint } from './entities/SavePoint.js';
import { colliderAt } from './core/collision.js';
import { Shark } from './entities/Shark.js';
import { addWild } from './entities/Monster.js';
import { Eel } from './entities/Eel.js';
import { Panther } from './entities/JungleMonsters.js';
import { Kraken } from './entities/Kraken.js';
import { Charibdis } from './entities/Charibdis.js';
import { Trapdoor } from './entities/Trapdoor.js';
import { Boat } from './entities/Boat.js';
import { CameraRig } from './entities/CameraRig.js';
import { Trail } from './world/Trail.js';
import { Dialog } from './ui/Dialog.js';
import { Shop } from './ui/Shop.js';
import { QuestLog } from './ui/QuestLog.js';
import { StatusBar } from './ui/StatusBar.js';
import { ControlsMenu } from './ui/ControlsMenu.js';
import { Suggestions } from './ui/Suggestions.js';
import { SaveMenu } from './ui/SaveMenu.js';
import { PauseMenu } from './ui/PauseMenu.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { FloatingText } from './ui/FloatingText.js';
import { FieldGuide } from './ui/FieldGuide.js';
import { BossBar } from './ui/BossBar.js';
import { MapScreen } from './ui/MapScreen.js';
import { TouchControls } from './ui/TouchControls.js';
import { Customizer, storedLook } from './ui/Customizer.js';
import { ClassPicker } from './ui/ClassPicker.js';
import { LevelUp } from './ui/LevelUp.js';
import { Sound } from './core/Sound.js';
import { Music } from './core/Music.js';
import { ArtifactQuest } from './quest/ArtifactQuest.js';
import {
  FindGemsQuest,
  SlimeHuntQuest,
  RainbowStonesQuest,
  CrystalQuest,
  CharibdisQuest,
  JungleQuest,
  OakDuelQuest,
  VineQuest,
  DreamStarsQuest,
  DreamWispsQuest,
  CloudHopQuest,
  FindJacksonQuest,
  SkyStrikeQuest,
  JacksonDuelQuest,
  VelizarQuest,
  ThomageQuest,
  KingQuest,
  DeepQuest,
} from './quest/sideQuests.js';
import { LOOKS } from './models/people.js';
import { createGecko } from './models/critters.js';
import { FROST, DUNGEON_TEXT, SIDE_QUESTS, BAKER, VILLAGER_CHATTER, PIP_CRYSTAL, OLLIE, ZACH, HERALD, TULANE_GUARD, MAX, WARD, WINSTON, ISLE_SHOPS, WILLOWBY, TULANE_TOWN, TULANE_STROLLERS, TULANE_SHOPS, TULANE_QUESTS } from './story.js';
import { IsleHuntQuest, IsleCollectQuest, IslePuzzleQuest, IsleBossQuest, DungeonQuest, createScroll, createGoldFlower } from './quest/isleQuests.js';
import { SlimeKing, BatQueen, AmberColossus } from './entities/IsleBosses.js';
import { FORGE_SHOP, WEAPON_RACK, WEAPON_BAG, BAKERY_SHOP, BOAT_MENU, DREAM_SHRINE, BARRETT_SHOP, PIP_SHOP, FINN_TRIPS, WINSTON_TRIPS, ISLE_SMITH, isleMarket, smithShop, buffShop } from './shops.js';
import { VILLAGE, SEA, PLACES, JACKSON, CLASSES, CHEATS, ISLE, SEED, TULANE, DUNGEONS } from './config.js';
import { lines, monsterStats, editorPractice } from './data/db.js';

const params = new URLSearchParams(location.search);
if (!CHEATS && params.has('practice') && !editorPractice) {
  // The editor may have been locked or closed since the last practice run.
  // Take the player back to that scene's unlock screen, never a real save.
  location.replace('/editor.html?practiceEnded=1#/review/' + encodeURIComponent(params.get('practice')));
}

const game = new Game(document.getElementById('app'));
const worldArt = loadWorldArt();
const characterArt = loadCharacterArt();
const reliefReady = initializeRelief(game.lowPower);

// Let the browser present progress and start the relief worker. A single long
// task here can leave that worker waiting to start until the entire world exists.
const loading = document.getElementById('loading');
function loadingStep(progress, label) {
  loading?.style.setProperty('--progress', progress + '%');
  const step = loading?.querySelector('.loading-step');
  if (step) step.textContent = label;
  return new Promise(resolve => setTimeout(resolve, 0));
}
await loadingStep(8, 'Planting the village gardens…');

// Background
game.add(new Sky());
game.add(new DayNight());
game.add(new Lighting());
game.mountains = game.add(new Mountains());
game.add(new Water());
game.clouds = game.add(new Clouds());

// The island. Ground comes first, then places that reserve their space (dock, village, road,
// cave mountain, stone circle), then scenery that fills in around them.
const ground = game.add(new Ground());
const dock = game.add(new Dock());
const village = game.add(new Village());
const road = game.add(new Road(village, dock));
// Willowby: a little village north of the road to the dock, with a lane up to it from the road.
const laneStart = road.path.reduce((best, p) => (Math.abs(p.x - PLACES.hamlet.x) < Math.abs(best.x - PLACES.hamlet.x) ? p : best));
const toLane = (() => {
  const dx = laneStart.x - PLACES.hamlet.x;
  const dz = laneStart.z - PLACES.hamlet.z;
  const d = Math.hypot(dx, dz);
  return { x: dx / d, z: dz / d };
})();
const hamlet = game.add(new IsleVillage({ name: WILLOWBY.name, center: PLACES.hamlet, toHall: toLane, roofs: ['#2fa36b', '#d9493f', '#e08a2e'], seed: SEED + 77 }));
game.reservedAreas.push({ ...PLACES.hamlet, radius: hamlet.radius });
game.add(
  new Lane(
    { x: laneStart.x - toLane.x * 2.4, z: laneStart.z - toLane.z * 2.4 }, // (just off the road, so the two don't overlap)
    { x: PLACES.hamlet.x + toLane.x * 6, z: PLACES.hamlet.z + toLane.z * 6 },
    { skipNear: { ...PLACES.hamlet, radius: 6.5 } },
  ),
);
const cellar = game.add(new Cellar());
const trapdoor = game.add(new Trapdoor(road.trapdoorSpot, cellar));
cellar.trapdoor = trapdoor;
const cave = game.add(new Cave());
const stoneCircle = game.add(new StoneCircle());
ground.shape(game); // hills, now the flat places (village, roads, dock, cave...) are known
await Promise.all([worldArt, characterArt]);
const flowers = game.add(new Flowers());
game.add(new Gathering()); // boulders (before the forest, so trees grow around them)
const forest = game.add(new Forest());

// Grass and leaves over the blocks (only drawn near the camera). Not without a graphics card
// (software drawing), where every frame already counts.
if (!game.lowPower) game.add(new Foliage());
else lush.grassFar.value = 0; // (and no shade under grass that isn't there)

// On real GPUs the driver can compile common shaders while JS builds distant islands.
const testing = CHEATS && params.has('test');
if (!testing || params.has('profile')) game.prepare();

await loadingStep(33, 'Charting the islands…');
// Out at sea: the tower island, little islands to rest on, and Charibdis's locked cave.
const towerIsland = game.add(new TowerIsland());
const smallIslands = SEA.islands.map((island, i) => game.add(new SmallIsland(island, i)));
const charibdisCave = game.add(new CharibdisCave());
const jungle = game.add(new Jungle());
const fireIsland = game.add(new FireIsland()); // the volcano island, open once the Viniac is beaten
const tulane = game.add(new Tulane()); // Tulane Kingdom: the intro starts here
const frost = game.add(new FrostReach());
const spring = game.add(new SeasonIsland('spring'));
const summer = game.add(new SeasonIsland('summer'));
await loadingStep(57, 'Laying the roads to Amberfall…');
const pathIsle = game.add(new PathIsle()); // Amberfall (once the Isle of Paths): Winston sails you there after Sunspire, to choose a subclass and help its three villages
// Only visual roots owned by one island. Global systems, actors and quest
// objects still update independently, even across the sea.
game.terrainStream.track(ground, village, hamlet, road, forest, flowers);
game.terrainStream.track(tulane, ...tulane.towns);
game.terrainStream.track(pathIsle, ...pathIsle.villages);
for (const island of [jungle, fireIsland, spring, summer, frost]) game.terrainStream.track(island);
game.add(new WindRoad(pathIsle));
game.add(new EchoArena(pathIsle));
// Amberfall's dungeons, under the wilds past each of its villages (a door in the rocks takes you down).
const dungeons = ['mine', 'caves', 'vault'].map((id, i) => {
  const dungeon = game.add(new Dungeon(id));
  game.add(new DungeonDoor(pathIsle.dungeonDoors[i], dungeon));
  return dungeon;
});
const deep = game.add(new DeepWorld()); // the Deep: a sunken Tulane ship at the bottom of the sea (the merchant's last quest)
const diveSpot = game.add(new DiveSpot()); // ...and where you dive down to it, out at sea
game.add(new DreamPortal(jungle.portalSpot)); // opens once the Vine is beaten
const dream = game.add(new DreamWorld());
dream.addWanderingWisps(game, (spot) => new Wisp(spot)); // (they float back a while after they're popped: see wisp in src/data/monsters.json)

// The quest arrow never points across the sea (or through a mountain): when what you're after
// is somewhere else, it points at the way there first (see QuestLog). Areas far from home are
// told apart by how close they are to their middle.
const AREAS = {
  cave: { inside: (x, z) => !!cave.cells.get(`${Math.floor(x)},${Math.floor(z)}`), from: 'home', way: cave.entrance, out: cave.entrance },
  cellar: { at: PLACES.cellar, r: 80, from: 'home', way: road.trapdoorSpot, out: cellar.ladder },
  jungle: { at: PLACES.jungle, r: 160, from: 'home', way: dock.keeperSpot, out: jungle.finnSpot },
  dream: { at: PLACES.dream, r: 160, from: 'jungle', way: jungle.portalSpot, out: dream.wakeSpot },
  fire: { at: PLACES.fireIsland, r: 160, from: 'home', way: dock.keeperSpot, out: fireIsland.finnSpot },
  tulane: { at: PLACES.tulane, r: 220, from: 'home', way: dock.keeperSpot, out: tulane.captainSpot },
  spring: { at: PLACES.spring, r: 110, from: 'home', way: dock.keeperSpot, out: spring.winstonSpot },
  summer: { at: PLACES.summer, r: 110, from: 'home', way: dock.keeperSpot, out: summer.winstonSpot },
  frost: { at: PLACES.frost, r: 160, from: 'home', way: dock.keeperSpot, out: frost.winstonSpot },
  isle: { at: PLACES.pathIsle, r: 420, from: 'home', way: dock.keeperSpot, out: pathIsle.winstonSpot },
  deep: { at: PLACES.deep, r: 120, from: 'home', way: PLACES.deepDive, out: deep.liftSpot },
};
for (const d of dungeons) AREAS[d.id] = { inside: (x, z) => d.contains(x, z), from: 'isle', way: d.door.front, get out() { return d.exitFor(game.player.object3d.position); } };
const areaIds = Object.keys(AREAS);
const areaOf = (x, z) => areaIds.find((id) => {
  const a = AREAS[id];
  return a.inside ? a.inside(x, z) : (x - a.at.x) ** 2 + (z - a.at.z) ** 2 < a.r * a.r;
}) ?? 'home';
game.areaOf = areaOf;
game.route = (to) => {
  const p = game.player.object3d.position;
  const here = areaOf(p.x, p.z);
  let there = areaOf(to.x, to.z);
  if (here === 'cave') return cave.route(p, there === here ? to : cave.entrance);
  if (here === there) return to;
  if (here === 'tulane' && ['spring', 'summer', 'isle', 'frost'].includes(there)) return tulane.winstonSpot;
  if (here === 'home' && there === 'cave') return game.windmill?.nextBend(p) ?? cave.entrance;
  if (here !== 'home' && AREAS[there]?.from !== here) return AREAS[here].out; // leave this place first
  while (AREAS[there] && AREAS[there].from !== here) there = AREAS[there].from; // the first step on the way
  return AREAS[there]?.way ?? to;
};

// Living things. The player spawns in the middle of the village plaza.
await loadingStep(81, 'Waking the monsters…');
game.add(new Particles());
game.add(new Butterflies());
const player = game.add(new Player({ x: 0, z: 0 }));
for (const spot of SEA.sharks.slice(0, monsterStats('shark').count)) addWild(game, () => new Shark(spot));
// When the editor saves new monster numbers (src/data/monsters.json), monsters already out take them too.
window.addEventListener('gamedata', ({ detail }) => {
  if (detail.changed.includes('monsters')) for (const m of game.monsters) m.refreshStats?.();
  if (detail.changed.includes('weapons')) {
    for (const menu of game.ui) if (menu instanceof Shop && menu.isOpen) menu.render();
  }
});
game.add(new Grayson(game)); // a friendly fish who gives free buffs (and turns up all over the sea)

// Shops (their menus open when you talk to the shopkeeper).
const forgeShop = new Shop(FORGE_SHOP);
const isleShops = []; // shops far from home (Amberfall, Tulane): added with the other menus, below
FORGE_SHOP.game = game; // (the royal treasures go on sale once King Stuart is beaten)
FORGE_SHOP.onBuilt = () => village.upgradeForge(game); // the forge grows a big new wing
const weaponRack = new Shop(WEAPON_RACK); // opened from the forge's menu
FORGE_SHOP.weaponRack = weaponRack;
const weaponBag = new Shop(WEAPON_BAG); // opened with B, or from the pause menu
const bakeryShop = new Shop(BAKERY_SHOP);
const boatMenu = new Shop(BOAT_MENU);
const dreamShrine = new Shop(DREAM_SHRINE);
const barrettShop = new Shop(BARRETT_SHOP);
const pipShop = new Shop(PIP_SHOP);
PIP_SHOP.game = game;
const finnTrips = new Shop(FINN_TRIPS);
FINN_TRIPS.game = game;
/** Captain Finn's trip menu, when travelling between islands. */
const tripsFrom = (here) => () => {
  if (here === 'home' && !player.winstonFreed) return false;
  FINN_TRIPS.here = here;
  finnTrips.open();
};
const winstonTrips = new Shop(WINSTON_TRIPS);
WINSTON_TRIPS.game = game;
BARRETT_SHOP.game = game;
BOAT_MENU.game = game;
game.add(new Boat(dock, boatMenu)); // Build at the dock after bringing Finn the tower crystal.
game.add(new SeaWays());

// Townsfolk. The merchant waits at the market stall with the main quest; the villagers
// stroll around the village with side quests ("!" over their heads) once you've helped the
// merchant, and come up with new ones over time. Everyone in town goes home at night.
const mainQuest = new ArtifactQuest(game, { cave });
game.mainQuest = mainQuest;
const afterMerchant = () => mainQuest.stage === 'complete';
// The merchant's last quest, once Velizar is beaten: bring the Star of Tulane up from the Deep.
const deepQuest = new DeepQuest(game, { deep, dive: diveSpot, requires: () => game.quests.velizar?.stage === 'complete' });
const LATER = 60; // seconds before a villager has a new quest for you
const houses = village.houses.filter(h => h !== village.inn); // Keep the inn doorway clear when everyone wakes up.
const nearestHouse = (spot) => [...houses].sort((a, b) => Math.hypot(a.door.x - spot.x, a.door.z - spot.z) - Math.hypot(b.door.x - spot.x, b.door.z - spot.z))[0];
const merchant = game.add(
  new Npc({
    name: 'Merchant',
    look: LOOKS.merchant,
    position: village.merchantSpot,
    facing: village.merchantFacing,
    quests: [mainQuest, deepQuest],
    home: nearestHouse(village.merchantSpot).door,
  }),
);
// At the forge: the blacksmith for a warrior, the Bookseller for a mage, the Mentor for a monk
// (CLASSES.<class>.shop). Only the one for your class is there.
const forgeKeepers = Object.entries(CLASSES).map(([id, def]) => {
  const keeper = game.add(
    new Npc({
      name: def.shop.keeper,
      look: LOOKS[def.shop.look],
      position: village.blacksmithSpot,
      facing: village.blacksmithFacing,
      interactText: `Press T to see the ${def.shop.keeper.toLowerCase()}`,
      onInteract: () => forgeShop.open(),
      home: village.forgeDoor,
    }),
  );
  keeper.forClass = id;
  return keeper;
});
game.onClassChange = () => {
  for (const keeper of forgeKeepers) keeper.setHidden(keeper.forClass !== player.class);
};
game.onClassChange();
game.add(
  new Npc({
    name: BAKER.name,
    look: LOOKS.baker,
    position: village.bakerSpot,
    facing: village.bakerFacing,
    interactText: 'Press T to buy food',
    onInteract: () => bakeryShop.open(),
    home: nearestHouse(village.bakerSpot).door,
  }),
);
const keeganQuest = new CharibdisQuest(game, {
  cave: charibdisCave,
  makeKraken: () => new Kraken(PLACES.kraken),
  makeSerpent: () => new Eel(PLACES.seaSerpent, { kind: 'serpent' }),
  makeCharibdis: () => new Charibdis(charibdisCave.lairSpot),
});
const crystalQuest = new CrystalQuest(game, { island: towerIsland, trapdoor, requires: afterMerchant });
const jungleQuest = new JungleQuest(game, { jungle, after: crystalQuest, requires: () => keeganQuest.stage === 'complete' });
// The big story quests, by name (the debug menu's checkpoints use these).
game.quests = { main: mainQuest, crystal: crystalQuest, keegan: keeganQuest, jungle: jungleQuest };
const dockFinn = game.add(
  new Npc({
    name: SIDE_QUESTS.crystal.giver,
    look: LOOKS.sailor,
    position: dock.keeperSpot,
    facing: -Math.PI / 2,
    // After Tulane the dock connects directly to every island Finn knows.
    onInteract: tripsFrom('home'),
    // After talking to Finn you can jump in the sea from any beach, not just the dock.
    onTalk: (g) => {
      if (g.player.canSwimFromBeach) return;
      g.player.canSwimFromBeach = true;
      g.questLog.toast('Captain Finn showed you how to swim from any beach!');
    },
    quests: [
      crystalQuest,
      // After Charibdis is slain (and you've told Keegan), Finn takes you to the jungle.
      jungleQuest,
    ],
  }),
);
game.add(
  new Npc({
    name: SIDE_QUESTS.charibdis.giver,
    look: LOOKS.oldMan,
    position: cellar.keeganSpot,
    facing: -2.3,
    quest: keeganQuest,
  }),
);
// Finn waits on the jungle beach to take you home (or, once the Viniac is beaten, to the fire island).
game.jungleFinn = game.add(
  new Npc({
    name: 'Captain Finn',
    look: LOOKS.sailor,
    position: jungle.finnSpot,
    facing: Math.PI,
    interactText: 'Press T to sail with Captain Finn',
    onInteract: tripsFrom('jungle'),
  }),
);

// The fire island: Finn waits on the beach, and Ani (who studies the volcano) asks you to
// defeat Velizar the dragon.
game.add(
  new Npc({
    name: 'Captain Finn',
    look: LOOKS.sailor,
    position: fireIsland.finnSpot,
    facing: Math.PI,
    interactText: 'Press T to sail with Captain Finn',
    onInteract: tripsFrom('fire'),
  }),
);
const velizarQuest = new VelizarQuest(game, { island: fireIsland });
game.add(new Npc({ name: 'Ani', look: LOOKS.ember, position: fireIsland.emberSpot, facing: Math.PI, quest: velizarQuest }));

// Master Oak, in his jungle clearing: beat him to learn the spin attack, then he teaches the Sky
// Strike, then you take on the Viniac. After that he sends you to find his old friend Master
// Jackson, who dodges everything but a spin attack, and teaches you to dodge.
const oakDuel = new OakDuelQuest(game);
const skyStrike = new SkyStrikeQuest(game, { place: jungle.oakSpot, after: oakDuel });
const vineQuest = new VineQuest(game, { jungle, after: skyStrike });
const findJackson = new FindJacksonQuest(game, { after: vineQuest });
const oakNpc = game.add(
  new Npc({
    name: 'Master Oak',
    look: LOOKS.oak,
    position: jungle.oakSpot,
    facing: Math.PI / 2,
    quests: [oakDuel, skyStrike, vineQuest, findJackson],
  }),
);
const jacksonDuel = new JacksonDuelQuest(game, { requires: () => findJackson.stage === 'complete' });
findJackson.jackson = game.add(
  new Npc({
    name: 'Master Jackson',
    look: LOOKS.jackson,
    position: JACKSON.island,
    facing: -Math.PI / 2,
    quests: [jacksonDuel],
    onTalk: () => findJackson.found(), // Oak sent you to find him: found him!
  }),
);

// Barrett the gecko, near the jungle beach: he loves coins, and sells buffs for them.
game.add(
  new Npc({
    name: 'Barrett',
    createModel: createGecko,
    position: jungle.barrettSpot,
    facing: Math.PI,
    interactText: 'Press T to see Barrett the gecko',
    onInteract: () => barrettShop.open(),
  }),
);

// The dream dimension: each of the Dream Keeper's quests teaches two dream abilities. Aleli's shrine
// sells the magic conduit they run on (defeating monsters fills it with magic).
const starsQuest = new DreamStarsQuest(game, { dream });
const wispsQuest = new DreamWispsQuest(game, { dream, makeWisp: (spot) => new Wisp(spot), after: starsQuest });
const hopQuest = new CloudHopQuest(game, { dream, after: wispsQuest });
const thomageQuest = new ThomageQuest(game, { dream, after: hopQuest, delay: 20 });
for (const q of [starsQuest, wispsQuest, hopQuest]) for (const id of q.abilities) DREAM_SHRINE.quests[id] = q;
game.add(
  new Npc({
    name: 'Dream Keeper',
    look: LOOKS.dreamKeeper,
    position: dream.keeperSpot,
    facing: Math.PI,
    quests: [starsQuest, wispsQuest, hopQuest, thomageQuest],
  }),
);
game.add(
  new Npc({
    name: 'Aleli',
    look: LOOKS.sprite,
    position: dream.shrineSpot,
    facing: Math.PI,
    interactText: 'Press T to visit the dream shrine',
    onInteract: () => dreamShrine.open(),
  }),
);

const strolling = { x: 0, z: 0, radius: VILLAGE.wanderRadius };
const gemsQuest = new FindGemsQuest(game, { requires: afterMerchant });
const huntQuest = new SlimeHuntQuest(game, { requires: afterMerchant });
const puzzleQuest = new RainbowStonesQuest(game, { circle: stoneCircle, requires: afterMerchant });
const camps = game.add(new TrailCamps());
const villagers = [
  {
    name: SIDE_QUESTS.gems.giver,
    look: LOOKS.kid,
    position: camps.dig.spot,
    quests: [
      gemsQuest,
      new FindGemsQuest(game, {
        id: 'shells',
        story: SIDE_QUESTS.shells,
        reward: 30,
        after: gemsQuest,
        delay: LATER,
      }),
    ],
  },
  {
    name: SIDE_QUESTS.hunt.giver,
    look: LOOKS.farmer,
    position: camps.farm.spot,
    quests: [
      huntQuest,
      new FindGemsQuest(game, {
        id: 'planks',
        story: SIDE_QUESTS.wood,
        reward: 35,
        after: huntQuest,
        delay: LATER,
      }),
    ],
  },
  {
    name: SIDE_QUESTS.puzzle.giver,
    look: LOOKS.elder,
    position: camps.grove.spot,
    quests: [puzzleQuest, new RainbowStonesQuest(game, { circle: stoneCircle, reverse: true, after: puzzleQuest, delay: LATER })],
  },
  {
    name: SIDE_QUESTS.stone.giver,
    look: LOOKS.villager,
    position: camps.spring.spot,
    quests: [
      new FindGemsQuest(game, {
        id: 'wellStones',
        story: SIDE_QUESTS.stone,
        reward: 30,
        requires: afterMerchant,
      }),
    ],
  },
];
// A traveler can still turn in a quest by the flag after dark.
for (const v of villagers) {
  const giver = game.add(new Npc({ ...v, facing: Math.atan2(-v.position.x, -v.position.z) }));
  giver.camp = v.position; // the collecting trails stay here even after Pip opens his shop
}
// Pip collects crystals. Show him the mystery crystal and he tells you about Old Man Keegan, then
// sells you crystals from his collection (after that, his shop opens unless he has a quest to talk about).
const pip = game.entities.find((e) => e.name === SIDE_QUESTS.gems.giver);
game.pip = pip;
crystalQuest.pip = pip;
/** Pip opens his crystal shop on the plaza for good: from now on he works at his stall. */
pip.openShop = () => {
  pip.crystalShown = true;
  pip.home = houses[0].door;
  pip.post = { x: village.pipShopSpot.x, z: village.pipShopSpot.z, facing: village.pipShopFacing };
  // Put him behind the counter while his shop screen covers the move.
  const { x, z, facing } = pip.post;
  pip.object3d.position.set(x, game.heightAt(x, z), z);
  pip.model.root.rotation.y = facing;
  pip.collider.move(x, z, game.colliders);
};
pip.onInteract = (g) => {
  if (!g.player.hasCrystal) return false; // just his quests until then
  if (!pip.crystalShown) {
    pip.say(g, PIP_CRYSTAL.first, () => {
      pip.openShop();
      crystalQuest.pointToTrapdoor();
      pipShop.open();
    });
    return true;
  }
  if (pip.quest?.marker) return false; // a quest to give or hand in comes first
  pipShop.open();
  return true;
};
// More villagers, living in the outer ring of houses.
const neighbours = [
  { name: 'Clara', look: LOOKS.gardener },
  { name: 'Emi', look: LOOKS.fisher },
  { name: 'Hatty', look: LOOKS.grandma },
  { name: 'Eve', look: LOOKS.guard },
  { name: 'Evie', look: LOOKS.painter },
];
houses
  .filter((h) => h.outer)
  .forEach((house, i) => {
    const v = neighbours[i % neighbours.length];
    const at = { x: house.door.x + house.front.x * 2, z: house.door.z + house.front.z * 2 };
    game.add(new Npc({ ...v, lines: VILLAGER_CHATTER[v.name], position: at, wander: strolling, home: house.door }));
  });

/**
 * Townsfolk for a little village (an IsleVillage: Willowby, or Tulane's two squares), one for each
 * house: the first stands by the well, the rest stroll round the square. Each { name, look, lines }.
 */
const addTownsfolk = (town, folk, quests = {}) => {
  folk.forEach((v, i) => {
    const door = town.houses[i].door;
    const spot = i === 0 ? town.elderSpot : i < 3 ? town.chatterSpots[i - 1] : { x: door.x + (town.center.x - door.x) * 0.3, z: door.z + (town.center.z - door.z) * 0.3 };
    const wander = i === 0 ? null : { x: town.center.x, z: town.center.z, radius: 9 };
    game.add(new Npc({ name: v.name, look: LOOKS[v.look], lines: v.lines, quests: quests[v.name], position: spot, facing: town.elderFacing, wander, home: door }));
  });
};
addTownsfolk(hamlet, WILLOWBY.folk);
// Tulane: townsfolk in both squares, two of them with quests (once you've sailed there with the
// herald), merchants, and a few more people strolling up and down the road.
const [westgate, eastgate] = tulane.towns;
const inTulane = () => player.visitedTulane;
const tq = TULANE_QUESTS;
const withLocked = (story) => ({ ...story, text: { ...story.text, locked: tq.locked } });
const scrolls = new IsleCollectQuest(game, { id: 'tulaneScrolls', story: withLocked(tq.scrolls), count: 6, island: tulane, village: westgate, itemName: 'scroll', model: createScroll, color: '#f3e6c4', requires: inTulane, reward: TULANE.rewards.scrolls });
const royalSlimes = new IsleHuntQuest(game, { id: 'royalSlimes', story: tq.slimes, count: 5, what: 'royal slimes', match: (m) => m.isRoyalSlime, near: null, after: scrolls, reward: TULANE.rewards.slimes });
const goldFlowers = new IsleCollectQuest(game, { id: 'goldFlowers', story: withLocked(tq.flowers), count: 6, island: tulane, village: eastgate, itemName: 'golden flower', model: createGoldFlower, requires: inTulane, reward: TULANE.rewards.flowers });
const panthers = new IsleHuntQuest(game, { id: 'tulanePanthers', story: tq.panthers, count: 4, what: 'panthers', match: (m) => m instanceof Panther && tulane.contains(m.object3d.position.x, m.object3d.position.z), near: null, after: goldFlowers, reward: TULANE.rewards.panthers });
addTownsfolk(westgate, TULANE_TOWN.Westgate, { Agnes: [scrolls, royalSlimes] });
addTownsfolk(eastgate, TULANE_TOWN.Eastgate, { Hazel: [goldFlowers, panthers] });
const tulaneRoad = { x: tulane.center.x, z: westgate.center.z, radius: 22 };
TULANE_STROLLERS.forEach((v, i) => {
  const town = i % 2 ? eastgate : westgate;
  game.add(new Npc({ name: v.name, look: LOOKS[v.look], lines: v.lines, position: { x: tulane.center.x + (i % 2 ? 4 : -4), z: westgate.center.z + (i - 1.5) * 8 }, wander: tulaneRoad, home: town.houses[5 - (i >> 1)].door }));
});
for (const def of Object.values(TULANE_SHOPS)) {
  const town = tulane.towns.find((t) => t.name === def.town);
  const shop = def === TULANE_SHOPS.market ? isleMarket(def.name, def) : def === TULANE_SHOPS.smith ? smithShop(def) : buffShop(def);
  const menu = new Shop(shop);
  isleShops.push(menu);
  const what = def === TULANE_SHOPS.market ? 'buy food from' : 'see';
  game.add(new Npc({ name: def.name, look: LOOKS[def.look], position: town[def.spot], facing: town.shopFacing, interactText: `Press T to ${what} ${def.name}`, onInteract: () => menu.open(), home: town.houses[3].door }));
}

// Save points: one on every island. Walk up to one and it saves your adventure straight away
// (and if you're knocked out, you get back up at the last one you touched).
const freeSpotNear = (x, z, y = null) => {
  for (let r = 0; r <= 6; r += 1.5) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const sx = x + Math.cos(a) * r;
      const sz = z + Math.sin(a) * r;
      if (game.isWalkable(sx, sz, 1) && !colliderAt(sx, sz, game.colliders) && !colliderAt(sx + 1, sz, game.colliders) && !colliderAt(sx - 1, sz, game.colliders)) {
        return { x: sx, y: y ?? game.heightAt(sx, sz), z: sz };
      }
      if (r === 0) break;
    }
  }
  return { x, y: y ?? game.heightAt(x, z), z };
};
const towerSide = PLACES.towerIsland;
const villageSave = freeSpotNear(-4, 4);
for (const [spot, name, stop, route] of [
  [villageSave, 'the village save point', null, 'Crestview'],
  [freeSpotNear(towerSide.x - towerSide.radius + 6, towerSide.z), 'the tower island save point', null, 'Sea tower'],
  ...smallIslands.map((s, i) => [freeSpotNear(s.center.x - 2, s.center.z + 2), 'a little island save point', null, game.seaWays.routes.find(r => r.id === 'islet' + i).name + ' Islet']),
  [freeSpotNear(jungle.arrive.x + 5, jungle.arrive.z - 3), 'the jungle save point', null, 'Jungle landing'],
  [freeSpotNear(fireIsland.arrive.x - 5, fireIsland.arrive.z + 3), 'the fire island save point', null, 'Fire Island'],
  [freeSpotNear(dream.arrive.x + 3, dream.arrive.z - 2, dream.y), 'the dream save point', null, 'The dream'],
  [freeSpotNear(tulane.captainSpot.x - 4, tulane.captainSpot.z - 2), 'the Tulane save point', null, 'Tulane'],
  [freeSpotNear(pathIsle.arrive.x - 4, pathIsle.arrive.z + 3), `the ${ISLE.name} beach save point`, 'South beach'],
  ...pathIsle.villages.map((v) => [freeSpotNear(v.saveSpot.x, v.saveSpot.z), `the ${v.name} save point`, v.name]),
  [freeSpotNear(pathIsle.hall.x, pathIsle.hall.z + 9), 'the Hall of Paths save point', 'Hall of Paths'], // on the Hall's floor, north of the Stone (between two roads)
  [freeSpotNear(pathIsle.arenaGate.x - 4.5, pathIsle.arenaGate.z), 'the Echo Arena save point', ARENA],
  [freeSpotNear(frost.saveSpot.x, frost.saveSpot.z), 'the Frostreach harbor save point', null, 'Starhaven'],
  [freeSpotNear(frost.roostSave.x, frost.roostSave.z), 'the owl roost save point', null, 'Owl roost'],
  ...[spring, summer].map(s => [freeSpotNear(s.saveSpot.x, s.saveSpot.z), 'the ' + s.name + ' save point', null, s.name]),
  [freeSpotNear(deep.saveSpot.x, deep.saveSpot.z), 'the Deep save point', null, 'The Deep'],
  ...dungeons.map((d) => [freeSpotNear(d.saveSpot.x, d.saveSpot.z), `the save point in ${d.name}`, null, d.name]),
]) {
  game.add(new SavePoint(spot, name, stop, route));
}
// Master Zach, who taught Master Oak and Master Jackson, lives on the island toward the sunset.
const zachIsland = smallIslands.find((s) => s.center.x < 0 && s.center.z > 0) ?? smallIslands[0];
game.add(new Npc({ name: 'Master Zach', look: LOOKS.zach, lines: ZACH, position: freeSpotNear(zachIsland.center.x + 2, zachIsland.center.z - 1), facing: Math.PI / 2 }));
// Tulane Kingdom: King Stuart on his throne (once the Star of Tulane is found), his guards,
// and Captain Finn at the pier to sail you home.
const kingQuest = new KingQuest(game, { requires: () => deepQuest.stage === 'complete' });
game.kingNpc = game.add(new Npc({ name: 'King Stuart', look: LOOKS.king, position: tulane.kingSpot, facing: Math.PI, quest: kingQuest }));
for (const spot of tulane.guardSpots) game.add(new Npc({ name: 'Tulane Guard', look: LOOKS.soldier, lines: TULANE_GUARD, position: spot, facing: spot.facing }));
game.add(
  new Npc({
    name: 'Captain Finn',
    look: LOOKS.sailor,
    position: tulane.captainSpot,
    facing: Math.PI,
    interactText: 'Press T to sail with Captain Finn',
    onInteract: tripsFrom('tulane'),
  }),
);
// Once Bobert brings the Star of Tulane up from the Deep, Tulane's herald waits in Crestview Village to take him back.
const herald = game.add(new Npc({ name: 'Tulane Herald', look: LOOKS.herald, position: freeSpotNear(3, -3.5), facing: 0 }));
herald.onInteract = (g) => {
  if (kingQuest.stage === 'complete') return false; // (he's gone home by then)
  herald.say(g, HERALD, () => {
    tulane.travel(g);
    g.questLog.set('tulane', { title: 'The King of Tulane', objective: 'Face King Stuart on his throne', target: g.kingNpc });
    g.questLog.toast('Tulane Kingdom. Home... sort of.', 4);
  });
  return true;
};
const updateHerald = () => {
  const heard = deepQuest.stage === 'complete' && kingQuest.stage !== 'complete'; // Tulane has heard the tale
  herald.setHidden(!heard);
  if (heard && kingQuest.stage === 'offer' && !game.questLog.entries.has('tulane')) {
    const p = player.object3d.position;
    if (tulane.isInside(p.x, p.z, -8)) game.questLog.set('tulane', { title: 'The King of Tulane', objective: 'Face King Stuart on his throne', target: game.kingNpc }); // (loaded a save made in Tulane)
    else game.questLog.set('tulane', { title: 'The King of Tulane', objective: 'The tale of the Star of Tulane has crossed the sea! A herald from Tulane is waiting in Crestview Village.', target: herald });
  }
};
game.onHeraldCame = () => {
  updateHerald();
  game.questLog.toast('The tale of the Star of Tulane crosses the sea... A herald from Tulane Kingdom has come to Crestview!', { icon: '📯', seconds: 6 });
};
// Max (Captain Finn's young deckhand) fishes on the beach on the other side of the dock from the
// captain, and Ward the woodcutter works on the way from the village to the mountain cave.
game.add(new Npc({ name: 'Max', look: LOOKS.max, lines: MAX, position: freeSpotNear(dock.keeperSpot.x, dock.z + 3.5), facing: Math.PI / 2 }));
const ward = game.add(new Npc({ name: 'Ward', look: LOOKS.ward, onInteract: g => {
  const home = g.player.wardFreed && g.refrain.complete;
  ward.say(g, home ? lines('refrain.home') : WARD, () => {
    g.guide.learn('spider');
    if (home) g.refrain.homecoming();
  });
}, position: freeSpotNear(PLACES.cave.x * 0.72, PLACES.cave.z * 0.72), facing: Math.PI }));
// Winston the wayfinder: locked in a cage in Tulane's courtyard until King Stuart is beaten. Open
// his cage to begin the voyage through the seasons.
const winston = game.add(new Npc({ name: 'Winston', look: LOOKS.winston, position: tulane.cageSpot, facing: Math.PI / 2, lines: WINSTON.caged }));
game.winston = winston;
const sailWithWinston = (here) => {
  if (game.seasons.showAurora()) return;
  WINSTON_TRIPS.here = here;
  winstonTrips.open();
};
/** Winston stands outside his open cage (straight away when a save is loaded; otherwise he walks out). */
const letWinstonOut = (quiet) => {
  const { x, z, facing } = tulane.winstonSpot;
  tulane.openCage(game, { quiet });
  if (quiet) {
    winston.post = { x, z, facing };
    winston.object3d.position.set(x, 0, z);
  } else {
    winston.moveTo({ x, z, facing });
  }
};
winston.onInteract = (g) => {
  if (kingQuest.stage !== 'complete') return false; // still locked in: he tells you why
  if (player.winstonFreed) {
    sailWithWinston('tulane');
    return true;
  }
  player.winstonFreed = true;
  letWinstonOut(false);
  g.questLog.complete('winston');
  winston.say(g, WINSTON.freed, updateWinston);
  return true;
};
/** Winston's prompt and the quest log, for how far along things are (also after loading a save). */
const updateWinston = () => {
  const kingBeaten = kingQuest.stage === 'complete';
  if (player.winstonFreed) {
    if (!tulane.cageOpen) letWinstonOut(true);
    if (game.questLog.entries.get('winston')?.target) game.questLog.remove('winston');
    winston.interactText = 'Press T to sail with Winston';
  } else if (kingBeaten) {
    winston.interactText = "Press T to open Winston's cage";
    game.questLog.set('winston', { title: 'The prisoner of Tulane', objective: "Open the cage in Tulane's courtyard and set Winston free", target: winston });
  }
  pathIsle.updateQuest(game);
};
game.onKingDefeated = () => {
  updateHerald(); // he goes home
  updateWinston();
  // Tulane's royal treasury sends its finest things to the forge (see ROYAL in config.js).
  game.questLog.toast(`Tulane's royal treasures have come to the ${player.classDef.shop.keeper.toLowerCase()} at the forge in Crestview!`, { icon: '👑', seconds: 7 });
};
const isleWinston = game.add(new Npc({ name: 'Winston', look: LOOKS.winston, position: pathIsle.winstonSpot, facing: Math.PI, interactText: 'Press T to talk to Winston' }));
isleWinston.onInteract = (g) => {
  if (player.subclass || isleWinston.greeted) sailWithWinston('isle');
  else isleWinston.say(g, WINSTON.isle, () => (isleWinston.greeted = true)); // the first time: where to go
  return true;
};
for (const [here, island] of Object.entries({ spring, summer, frost })) {
  island.winston = game.add(new Npc({
    name: 'Winston', look: LOOKS.winston, position: island.winstonSpot, facing: Math.PI,
    interactText: 'Press T to talk to Winston', onInteract: () => sailWithWinston(here),
  }));
}
// Amberfall's three villages: each elder has three quests, one after another (a job, a puzzle,
// then a boss: see isleQuests.js), and a couple of neighbours stroll round the square.
const [mapleVillage, hollowVillage, emberVillage] = pathIsle.villages;
const meadowNear = (v) => ({ questPosition: new THREE.Vector3(v.bossSpot.x, 0, v.bossSpot.z) }); // out past the houses
const isleQuests = {
  Maplewood: (q, v) => {
    const slimes = new IsleHuntQuest(game, { id: 'amberSlimes', story: q.amberSlimes, count: 4, what: 'amber slimes', match: (m) => m.isAmberSlime, near: meadowNear(v), reward: 60 });
    const lanterns = new IslePuzzleQuest(game, { id: 'lanterns', story: q.lanterns, puzzle: pathIsle.puzzles.lanterns, objective: 'Light all five lanterns (each one flips its neighbours too)', after: slimes, reward: 40 });
    const king = new IsleBossQuest(game, { id: 'slimeKing', story: q.slimeKing, make: () => new SlimeKing(v.bossSpot), objective: 'Defeat Gloopus the Slime King in the clearing past Maplewood', after: lanterns, reward: ISLE.slimeKing.reward });
    return [slimes, lanterns, king];
  },
  Hollowmere: (q, v) => {
    const bats = new IsleHuntQuest(game, { id: 'nightBats', story: q.nightBats, count: 5, what: 'night bats in the meadow', match: (m) => m.isNightBat, near: meadowNear(v), reward: 60 });
    const grove = new IslePuzzleQuest(game, { id: 'bells', story: q.bells, puzzle: pathIsle.puzzles.bells, objective: 'Follow the moon moth to wake four flowers in the meadow', after: bats, reward: 40 });
    const queen = new IsleBossQuest(game, { id: 'batQueen', story: q.batQueen, make: () => new BatQueen(v.bossSpot), objective: 'Defeat Duskwing the Bat Queen past Hollowmere', after: grove, reward: ISLE.batQueen.reward });
    return [bats, grove, queen];
  },
  Emberbrook: (q, v) => {
    // Bram asks you to stop the Amber Colossus straight away (the ground is shaking!), then has a job and a puzzle.
    const colossus = new IsleBossQuest(game, { id: 'colossus', story: q.colossus, make: () => new AmberColossus(v.bossSpot), objective: 'Defeat the Amber Colossus past Emberbrook. When the ground glows red, run!', reward: ISLE.colossus.reward });
    const acorns = new IsleCollectQuest(game, { id: 'goldenAcorns', story: q.goldenAcorns, count: 6, island: pathIsle, village: v, itemName: 'golden acorn', after: colossus, reward: 60 });
    const embers = new IslePuzzleQuest(game, { id: 'chimes', story: q.chimes, puzzle: pathIsle.puzzles.chimes, objective: 'Touch the pillar, then step on the ember stones in the same order', after: acorns, reward: 40 });
    return [colossus, acorns, embers];
  },
};
for (const v of [mapleVillage, hollowVillage, emberVillage]) {
  const def = v.def;
  const home = { x: v.center.x, z: v.center.z, radius: 6 };
  v.elder = game.add(new Npc({ name: def.elder, look: LOOKS[def.look], position: v.elderSpot, facing: v.elderFacing, quests: isleQuests[def.name](def.quests, v), home: def.quests.nightBats ? null : v.houses[0].door }));
  def.neighbours.forEach((n, i) => {
    game.add(new Npc({ name: n.name, look: LOOKS[n.look], lines: n.lines, position: v.chatterSpots[i], wander: home, home: v.houses[i + 1].door }));
  });
  // A market stall in every village, and a blacksmith in one (they charge more: COINS.islePrices).
  const seller = ISLE_SHOPS.merchants[def.name];
  if (seller) {
    const market = new Shop(isleMarket(seller.name));
    isleShops.push(market);
    game.add(new Npc({ name: seller.name, look: LOOKS[seller.look], position: v.marketSpot, facing: v.shopFacing, interactText: `Press T to buy food from ${seller.name}`, onInteract: () => market.open(), home: v.houses[3].door }));
  }
  if (ISLE_SHOPS.smith.village === def.name) {
    const forge = new Shop(ISLE_SMITH);
    isleShops.push(forge);
    const smith = ISLE_SHOPS.smith.name;
    game.add(new Npc({ name: smith, look: LOOKS.blacksmith, position: v.smithSpot, facing: v.shopFacing, interactText: `Press T to see ${smith} the blacksmith`, onInteract: () => forge.open(), home: v.houses[4].door }));
  }
}

// Ida the explorer, at the Hall of Paths, sends you down Amberfall's dungeons one after another
// (once you've chosen your path).
const dungeonQuests = [];
dungeons.forEach((dungeon, i) => {
  const story = DUNGEON_TEXT[dungeon.id].quest;
  const text = { ...story.text, locked: DUNGEON_TEXT.ida.locked };
  dungeonQuests.push(new DungeonQuest(game, { id: `dungeon-${dungeon.id}`, story: { ...story, text }, dungeon, reward: DUNGEONS.rewards[dungeon.id], requires: () => !!player.subclass, after: dungeonQuests[i - 1] ?? null }));
});
game.ida = game.add(new Npc({ name: DUNGEON_TEXT.ida.name, look: LOOKS.explorer, position: freeSpotNear(pathIsle.hall.x - 8, pathIsle.hall.z - 4), facing: Math.PI, quests: dungeonQuests }));

// Pella keeps track of all three villages and Ida's finds, in any order.
game.fair = new LanternFair(game, dungeonQuests);
game.add(new Npc({ name: 'Pella', look: LOOKS.lamplighter, position: freeSpotNear(pathIsle.hall.x + 7, pathIsle.hall.z - 5), facing: Math.PI, quest: game.fair }));

// Starhaven. A lost flock, three trails and the light under the ice.
const puffins = new PuffinQuest(game);
const frostBells = new AuroraQuest(game, puffins);
const hush = new HushQuest(game, frostBells);
const mira = game.add(new Npc({ name: 'Mira', look: LOOKS.keeper, position: frost.miraSpot, facing: Math.PI, quest: puffins }));
const tavi = game.add(new Npc({ name: 'Tavi', look: LOOKS.bellmaker, position: frost.taviSpot, facing: 2.25, quests: [frostBells, hush] }));
const lumi = new Shop(isleMarket('Lumi', FROST.lumi));
isleShops.push(lumi);
game.add(new Npc({ name: 'Lumi', look: LOOKS.cook, position: frost.shopSpot, facing: -1.8, interactText: 'Press T to buy food from Lumi', onInteract: () => lumi.open() }));
game.add(new Npc({ name: FROST.fenn.name, look: LOOKS.angler, lines: FROST.fenn.lines, position: frost.fennSpot, facing: -.8 }));

// Ollie (new in town) stands by the village save point and tells you how it works.
game.add(new Npc({ name: 'Ollie', look: LOOKS.ollie, lines: OLLIE, position: freeSpotNear(villageSave.x + 2.2, villageSave.z), facing: Math.PI }));
game.add(new Inn(village.inn));
game.add(new Trail());
game.add(new CavePath());
game.seasons = game.add(new Seasons(game, ward));

// UI after the characters, so the key that closes a dialog doesn't also swing the sword.
game.add(new LostConstellation());
game.add(new Refrain());
game.stormCache = game.add(new StormCache());
const wellKeeper = game.entities.find(e => e.name === SIDE_QUESTS.stone.giver && e.camp);
game.cascadeGarden = game.add(new CascadeGarden(wellKeeper.quests[0]));
game.add(new Dialog());
game.add(new CrystalMenu());
game.add(forgeShop);
game.add(weaponRack);
game.add(weaponBag);
game.weaponBag = weaponBag;
game.add(bakeryShop);
game.add(boatMenu);
game.add(dreamShrine);
game.add(barrettShop);
game.add(pipShop);
game.add(finnTrips);
game.add(winstonTrips);
for (const shop of isleShops) game.add(shop);
game.add(new QuestLog());
game.add(new StatusBar());
game.guide = new FieldGuide(game);
game.add(new BossBar()); // a big health bar while you fight a boss
game.add(new TouchControls()); // a stick and buttons on phones and tablets
game.add(new ControlsMenu());
let debugMenu;
if (import.meta.env.DEV) {
  const { DebugMenu } = await import('./ui/DebugMenu.js');
  debugMenu = game.add(new DebugMenu());
}
game.add(new Suggestions()); // /: click on something and suggest a change
const saveMenu = game.add(new SaveMenu()); // name and save your adventure, or load one
const customizer = game.add(new Customizer()); // P: pick how Bobert looks
const classPicker = game.add(new ClassPicker()); // warrior or mage, when a new adventure starts (and subclasses, at the Hall of Paths)
game.add(new LevelUp()); // pick a boost (or learn an ability) when you reach a new level
game.add(new MapScreen()); // M: where you are, and where your quest is
game.add(new PauseMenu()); // Esc (after the menus it opens, so it knows when they close)
const titleScreen = game.add(new TitleScreen());
game.add(new Sound()); // sword swishes and hits (O turns sound off)
if (!testing || params.has('profile')) game.sound.prepare();
game.add(new Music()); // background music that follows the mood (pause menu turns it off)
mainQuest.announce();

// Camera last so it follows the player's final position each frame
game.add(new CameraRig(player));
game.add(new Underwater()); // after the camera: switches to the underwater look when it dips below the waves
game.add(new Weather({ seed: testing ? 1 : undefined, today: CHEATS && params.get('weather') }));
game.add(new LivingLand());
const intro = game.add(new Intro()); // after the camera, so it can move the camera during the cutscene
game.add(new Ending());
game.add(new FloatingText()); // last, so the damage numbers follow the camera's final position

game.quests.oak = oakDuel;
game.quests.vine = vineQuest;
game.quests.findJackson = findJackson;
game.quests.skyStrike = skyStrike;
game.quests.jacksonDuel = jacksonDuel;
game.quests.velizar = velizarQuest;
game.quests.king = kingQuest;
game.quests.deep = deepQuest;
game.quests.fair = game.fair;
Object.assign(game.quests, { puffins, frostBells, hush });
game.quests.stars = starsQuest;
game.quests.thomage = thomageQuest;
dungeonQuests.forEach((q) => (game.quests[q.id] = q));
pathIsle.placeWildTreasure(game); // (after the rest of the world's chests: see placeWildTreasure)
for (const d of dungeons) d.placeTreasure(game);
frost.placeTreasure(game); // keep saved chest indices stable

// Opened with ?checkpoint=... (from the debug menu)? Jump to that point in the story
// (add &class=mage to try it as another class). Only when running locally (CHEATS).
const checkpoint = debugMenu?.hasCheckpoint();
const practice = (CHEATS || editorPractice) && params.has('practice') ? await import('./review/scenes.js') : null;
game.practice = practice?.SCENES.find(scene => scene.id === params.get('practice'));
if ((checkpoint || game.practice) && Object.hasOwn(CLASSES, params.get('class'))) player.setClass(params.get('class'));
await loadingStep(94, 'Lighting the lanterns…');
if (game.practice) {
  practice.startScene(game, game.practice.id);
  const label = document.createElement('div');
  label.className = 'practice-label';
  label.textContent = 'Practice · ' + game.practice.label + ' · Saving off';
  document.body.append(label);
} else debugMenu?.start();
// Bobert's look from last time, then a saved game to load (the page reloaded for it), which
// brings its own look.
const firstVisit = !storedLook() && !checkpoint;
customizer.start();
const loaded = !game.practice && saveMenu.start();
updateHerald();
updateWinston();
// Between the big story quests, the quest log says who to see next (until their quest starts).
const NEXT_STEPS = [
  { ready: () => player.visitedFrost, quest: puffins, objective: 'Meet Mira in the orange coat at Starhaven', who: mira },
  { ready: () => puffins.stage === 'complete', quest: frostBells, objective: 'Visit Tavi by Starhaven’s purple cottage', who: tavi },
  { ready: () => frostBells.stage === 'complete', quest: hush, objective: 'Ask Tavi how to reach the owl roost', who: tavi },
  { ready: () => player.visitedIsle && !!player.subclass && (!player.visitedFrost || hush.stage === 'complete'), quest: game.fair, objective: 'Find Pella with her little lantern at the Hall of Paths', who: game.fair.giver },
  { ready: () => mainQuest.stage === 'complete', quest: crystalQuest, objective: 'Captain Finn at the dock is looking for a brave swimmer', who: dockFinn },
  { ready: () => keeganQuest.stage === 'complete', quest: jungleQuest, objective: 'Captain Finn at the dock has something to show you', who: dockFinn },
  { ready: () => jungleQuest.stage === 'complete', quest: oakDuel, objective: 'Master Oak waits in his clearing in the jungle', who: oakNpc },
  { ready: () => velizarQuest.stage === 'complete', quest: deepQuest, objective: 'The merchant in Crestview has heard of your adventures. Go and see him!', who: merchant },
];
game.onStoryStep = () => {
  game.fair.refresh();
  if (player.visitedFrost) game.questLog.remove('passage');
  else if (game.fair.pieces > 0) {
    if (!game.questLog.entries.has('passage') && game.elapsed > 0) game.questLog.toast('Winston has found a passage to Frostreach!', { icon: '❄️', seconds: 6 });
    game.questLog.set('passage', { title: 'The ice passage', objective: 'Sail to Frostreach with Winston from Amberfall’s south beach', target: isleWinston, focus: false });
  }
  const season = game.seasons.next();
  if (season) {
    game.questLog.set('next', { title: player.shownAurora ? 'The Aurora' : 'Four seasons', ...season });
    return;
  }
  const step = NEXT_STEPS.find((s) => s.ready() && s.quest.stage === 'offer' && s.quest.available);
  if (step) game.questLog.set('next', { title: 'Next', objective: step.objective, target: step.who });
  else game.questLog.remove('next');
};
game.onStoryStep();
if (game.practiceQuest) game.questLog.track(game.practiceQuest);
// Restore the player's choice after all offers have been registered. Older
// saves and duels that restart on load can use the normal story suggestion.
if (loaded?.tracked?.startsWith('verse-')) game.refrain.guide(game.refrain.sites.find(s => loaded.tracked === 'verse-' + s.id));
if (loaded?.tracked && game.questLog.entries.has(loaded.tracked)) game.questLog.track(loaded.tracked);
// Otherwise, the title screen. A new adventure starts by picking a class, then how Bobert looks
// (the first time), then the intro in Tulane Kingdom.
if (!loaded && !checkpoint && !game.practice) {
  titleScreen.open({
    onNew: () => {
      classPicker.open({
        onPick: () => {
          if (firstVisit) customizer.open();
          if (!introSeen(player.class)) intro.queue();
        },
      });
    },
  });
}

// Locally, game.test drives the game for the tests in tests/ (see testing/TestDriver.js). With ?test in
// the URL, time only moves when a test says so.
if (import.meta.env.DEV) import('./testing/TestDriver.js').then(({ TestDriver }) => (game.test = new TestDriver(game)));
// Keep the loader until the shaders are ready and the first frame has been submitted.
function showGame() {
  loading?.style.setProperty('--progress', '100%');
  loading?.classList.add('done');
  setTimeout(() => loading?.remove(), 600);
}
if (testing) showGame();
else game.start().then(showGame);

// Handy for poking at things from the browser console (only locally: it's a cheat too).
if (CHEATS) window.game = game;
if (CHEATS) {
  game.reliefReady = reliefReady; // (art/game-shots.mjs waits for the relief textures)
  game.relief = reliefUniforms; // handy for trying things from the console
}
