// Shared by the encounter, the hint above a monster and its page in the field guide.
// The order is the portrait sheet order (scripts/guide-portraits.mjs).
export const attacks = {
  slash: 'Slashes', thrust: 'Thrusts', smash: 'Heavy blows', kick: 'Kicks', bolt: 'Magic bolts',
  spin: 'Spins', slam: 'Sky Strike', bash: 'Shield Bash', arrow: 'Arrows', fire: 'Fire', ice: 'Ice',
  storm: 'Lightning', spirit: 'Spirit magic',
};

// Translate move types once, keeping the quick cue and the book in sync.
function entry(region, weakTo, tell, later) {
  const items = weakTo.map(w => ['slam', 'bash'].includes(w) ? attacks[w] : attacks[w].toLowerCase());
  const last = items.pop();
  const counter = 'Try ' + (items.length ? items.join(', ') + ' or ' : '') + last;
  return { region, weakTo, tell, later, counter };
}
const coast = 'Crestview', sea = 'Open sea', vines = 'Jungle', fire = 'Fire Island', deep = 'The Deep';
const castle = 'Tulane', fall = 'Amberfall', below = 'Underground', dream = 'The Dream', snow = 'Frostreach';
const jelly = ['thrust', 'ice'];
const stone = ['smash', 'slam', 'ice'];

export const FIELD_GUIDE = {
  gelationusSlime: entry(coast, jelly, 'Wait for the jelly to squash down. Step out of the circle and strike where it lands.',
    'Watch for a long stripe between flops. Dodge sideways to miss the rush.'),
  spider: entry(coast, ['slash', 'fire'], 'The web lands right where you stood when the circle appeared. Walk out, then close in. A second spider circles first and aims its web after the first one falls.'),
  blueSlime: entry(coast, jelly, 'Watch the little hops. Back up when it squashes down, then rush in after the splash.'),

  shark: entry(sea, ['thrust', 'storm'], 'The fin points straight down the path of a charge. Swim across that path and turn to catch the shark as it passes.'),
  eel: entry(sea, jelly, 'When the stripes start to spark, swim sideways. Turn and strike as the eel shoots past.'),
  seaSerpent: entry(sea, jelly, 'Let the serpent aim its nose at you. Swim sideways when it crackles and strike as it slides past.',
    'Swim inside the ring of sparks. Leave room for the next lunge.'),
  kraken: entry(sea, ['slash', 'storm'], 'A raised tentacle marks the start of a slam. Swim out of the circle, then rush in while the arm is down.',
    'When the water lights up in a cross, swim between the arms.'),
  gargoyle: entry(sea, ['smash', 'bolt'], 'The statues on the tower can fly. Step off the glowing spot, then turn to face the one diving at you.'),
  charibdis: entry(sea, ['thrust', 'storm'], 'Swim through the outer gold hoop, then the inner mint one to stop the whirlpool early. Or keep your distance until the water settles.',
    'The hoops switch sides. Circle past the fan of spray, then ride the current in through both hoops.'),

  flyTrap: entry(vines, ['slash', 'fire'], 'Those teeth look scary, but the jaws are soft inside. Strike while they’re open and back away before they snap.'),
  snake: entry(vines, ['slash', 'ice'], 'The snake lines up a straight dash through the grass. Let it come to you, step aside and catch its tail.'),
  gorilla: entry(vines, ['kick', 'fire'], 'The shock wave fans out in front. Run past one shoulder while the gorilla winds up and kick from the side.'),
  frog: entry(vines, ['thrust', 'bolt'], 'Watch the patch of ground in front of its nose. Step out of that narrow strip and strike between hops.'),
  panther: entry(vines, ['thrust', 'storm'], 'Keep a little space so you can see the pounce coming. Sidestep the stripe and turn to strike when the paws land. If another panther circles, watch where it springs next.'),
  masterOak: entry(vines, ['kick', 'arrow'], 'Get close while Oak charges his staff. When he starts to spin, give him room.',
    'Watch for a wave from his staff. The middle of the circle is safe.'),
  viniac: entry(vines, ['slash', 'fire'], 'Keep circling the big flower. Lure two red circles close enough to overlap. Dodge both and the vines tie themselves in a knot!',
    'The roots draw a cross. Run diagonally into a gap.'),

  masterJackson: entry(sea, ['spin'], 'Hold attack while Jackson draws back his practice sword. Release your spin just as he jabs, or catch him as he recovers.',
    'He can charge across the ring. Step to the side and spin as he passes.'),
  lavaMonster: entry(fire, ['smash', 'ice'], 'Watch your feet. A hot patch opens where you’re standing. Move to cool ground before striking back.'),
  emberBat: entry(fire, ['arrow', 'ice'], 'The bat marks two hot spots at once. Stay in the gap and take aim while it hovers.'),
  magmaSlime: entry(fire, ['smash', 'ice'], 'The red ring burns around the slime. Step inside the ring to hit the soft center.'),
  obsidianGolem: entry(fire, stone, 'Watch both fists. Jump as they come down or roll out of the circle, then hit the stone before the fists rise again.'),
  velizar: entry(fire, ['ice', 'thrust'], 'When his mouth glows, run to the side. Stay there through the flames and strike when he’s out of breath.',
    'Stand between the two fireballs, then dodge the dragon’s shadow or jump at the last moment. Strike as he lands.'),

  sandCrab: entry(deep, ['smash', 'storm'], 'The pincers leave two marks in the sand. Stand between them, then step in and crack the shell.'),
  anglerfish: entry(deep, ['arrow', 'storm'], 'See the light out in front? That’s the lure. Hit it while it glows, then get out of the way of the lunge.'),
  clawdia: entry(deep, ['smash', 'storm'], 'Circle behind her to avoid a snap. When both claws rise, roll away. They’ll stick in the sand long enough for a combo.',
    'A ring of sand follows the slam. Move close to her shell.'),

  kingStuart: entry(castle, ['spin', 'slam'], 'Get behind the shield or spin past it. When he sweeps, dodge toward his back and strike as he lowers his guard.',
    'Let a guard get between you and the charging King. Step aside as he rushes past. They’ll both fall!'),
  tulaneGuard: entry(castle, ['kick', 'bash', 'storm'], 'Move sideways when a guard lines up a thrust. A kick or shield bash can make room to get back to the King.'),
  royalSlime: entry(castle, jelly, 'A royal splat leaves a little lane between two puddles. Hold your ground in the lane, then jab when the puddles fade.'),

  amberGargoyle: entry(fall, ['smash', 'bolt'], 'Watch the gold horns on the pillars. The first stones fall in a ring around you. Hold still in the clear spot, then turn to meet the swoop.'),
  amberPanther: entry(fall, ['thrust', 'storm'], 'The striped ones whip their tails when they land. Sidestep the pounce, jump the sweep and strike when the tail stops.'),
  amberGorilla: entry(fall, ['kick', 'fire'], 'When one gold cuff goes up and the other goes back, the clap hits both ways. Get beside a shoulder and kick.'),
  amberGolem: entry(fall, stone, 'A ring of sparks circles the golem. Step through the middle to hit it. When the fists go up high, jump the pound.'),
  amberSlime: entry(fall, jelly, 'A circle follows your last step. Lead the splat away from the other slimes, then turn and jab.'),
  nightBat: entry(fall, ['arrow', 'fire'], 'Look above the meadows after dark. A bat’s screech spreads out as it travels. Dodge past the wing or shoot first.'),
  slimeKing: entry(fall, jelly, 'Gloopus calls little slimes to his side. Slip inside his crown ring and try to catch the whole family in a spin.',
    'A cross of jelly splits the meadow. Go diagonally, then return to the middle for the next ring.'),
  slimeKingSlime: entry(fall, jelly, 'These little ones hop out from under Gloopus. Back away from their splashes and bring them together for a wide swing.'),
  batQueen: entry(fall, ['arrow', 'fire'], 'Duskwing calls a flock to the meadow. Move past the narrow end of her screech and keep aiming at the silver crown.',
    'Sidestep the dive, then get close before the echo ring strikes.'),
  amberColossus: entry(fall, stone, 'Leave the crystal mark as soon as it appears. Watch the fists too. That ground pound reaches well past its toes.',
    'Slip between the cracks on the diagonal. When the cross turns, step onto an old crack.'),

  dungeonGolem: entry(below, stone, 'Two hot cracks split the floor. Run up the path between them to get close, then jump when the fists come down.'),
  amberSpider: entry(below, ['slash', 'fire'], 'A red spider strings a web across the passage. Cross it before it snaps tight, or take two steps back and wait.'),
  oldRumble: entry(below, stone, 'A straight crack runs down the mine floor. Step across it while Rumble is winding up, then strike from the side.',
    'Watch for a ring after the crack. Move inside it.'),
  queenSkitter: entry(below, ['slash', 'fire'], 'Keep moving around the cave. Once she marks the ground, you can leave the web behind and turn back to strike.',
    'Stand between the two webs. When the cross appears, move diagonally.'),
  goldfang: entry(below, ['thrust', 'storm'], 'Leave space on both sides in the vault. Dodge across the pounce and turn to meet Goldfang as the paws land.',
    'The claws sweep out in a fan. Slip past one shoulder.'),

  wisp: entry(dream, ['bolt', 'spirit'], 'Wisps float right up to you. Move inside the ring of light and pop the wisp before it drifts away.'),
  thomage: entry(dream, ['spirit', 'arrow'], 'Roll through the fan of stars and run clear of the runes. When his feet touch down, get close and hit him while he rests.',
    'He copies your steps into golden rings. Run beneath him, then keep moving. His own trail will pull him to the ground.'),

  rimehare: entry(snow, ['thrust', 'fire'], 'Watch the ears dip. Step off the ice track, or stop the charge with a well-timed thrust.'),
  bellwing: entry(snow, ['arrow', 'spirit'], 'When the bird raises its tail, leave the marked spot. An arrow can bring the bird down to the snow.'),
  theHush: entry(snow, ['fire', 'spirit'], 'Slip inside the ring, then dodge the cross. Stand on the gold star for the last note. Each time you answer, the owl bows a little longer.',
    'Watch for the ring and crossing paths together. The star keeps you safe even in red. Answer three times to bring the music back.'),
  thornhart: entry('Bloomwake', ['slash', 'fire'], 'Dodge the roots and put a blossom behind you. Step aside when his charge lane appears.', 'Stand between the twin roots, then step sideways as he lowers his antlers.'),
  sunscale: entry('Sunspire', ['smash', 'ice'], 'Dodge across the charge and turn to follow the tail.', 'His stinger sweeps back down the charge lane. Stay off to one side until the tail lands.'),
  shadowWard: entry('Sunspire', ['spirit', 'thrust'], 'Step off the stripe or hold the gold star on the last note. Ward can then stop one more cut. Hit the stuck blade to break a seal.', 'Go diagonally through the cross. The last seal takes two dodges. Answer on the star to save a shield for the second cut.'),
};
