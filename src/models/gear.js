import * as THREE from 'three';
import { tailoredPart as part } from './character.js';

const GOLD = '#ffc93c';
const AURORA_GOLD = '#ffcf63';
const INDIGO = '#38286e';
const LILAC = '#bc97ff';
const SNOW = '#efffff';

/**
 * A warrior's weapon, to hold in a hand: the hand is at the origin and the blade points along +Y
 * (then the whole thing is tipped forward). `look` comes from a weapon in SWORDS (config.js):
 *   kind    'sword' (also daggers and katanas: it's all in the numbers), 'club', 'spear', 'axe' or 'hammer'
 *   length  how long the blade (or the shaft) is
 *   width, guard          a sword's blade and crossguard widths
 *   grip, blade, glow, groove, wood, metal, band   colors
 *   gem     a gem's color in the crossguard;  spikes: the color of little teeth along the blade
 * With no look it's the plain starting sword. userData.tip is how far the tip is from the hand.
 */
export function createSword(look = {}) {
  const sword = new THREE.Group();
  const { kind = 'sword', length = 0.7, glow = '#bfe6ff' } = look;
  let tip = length;
  if (look.aurora) {
    tip = auroraBlade(sword, length, glow);
  } else if (kind === 'club') {
    const { wood = '#7a4a25', metal = '#c9ced6' } = look;
    part(sword, [0.08, 0.34, 0.08], '#3a2a1a', [0, 0, 0]); // grip
    part(sword, [0.1, 0.06, 0.1], metal, [0, -0.18, 0]); // pommel
    part(sword, [0.13, length * 0.45, 0.13], wood, [0, 0.17 + length * 0.225, 0]); // neck
    const head = length * 0.55;
    part(sword, [0.22, head, 0.22], wood, [0, 0.17 + length * 0.45 + head / 2, 0], { emissive: glow }); // head
    const top = 0.17 + length;
    for (const y of [top - head * 0.75, top - head * 0.3]) {
      for (const [x, z] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) part(sword, [0.07, 0.07, 0.07], metal, [x, y, z]); // spikes
    }
    part(sword, [0.07, 0.08, 0.07], metal, [0, top + 0.03, 0]); // the spike on top
    tip = top + 0.07;
  } else if (kind === 'spear') {
    const { wood = '#8a5a35', blade = '#dfe9f2', band = '#c0392b' } = look;
    part(sword, [0.07, length + 0.5, 0.07], wood, [0, length / 2 - 0.25, 0]); // shaft (it sticks out behind the hand too)
    part(sword, [0.1, 0.14, 0.1], band, [0, 0, 0]); // grip wrap
    part(sword, [0.11, 0.06, 0.11], band, [0, length - 0.02, 0]); // collar under the blade
    part(sword, [0.16, 0.22, 0.04], blade, [0, length + 0.12, 0], { emissive: glow }); // blade
    part(sword, [0.08, 0.12, 0.04], blade, [0, length + 0.29, 0], { emissive: glow }); // point
    tip = length + 0.35;
  } else if (kind === 'axe') {
    const { wood = '#5e3b22', blade = '#c9d3dd' } = look;
    part(sword, [0.08, length + 0.3, 0.08], wood, [0, length / 2 - 0.15, 0]); // shaft
    part(sword, [0.11, 0.07, 0.11], GOLD, [0, -0.3, 0], { emissive: GOLD }); // pommel
    part(sword, [0.12, 0.3, 0.12], '#8f98a3', [0, length - 0.2, 0]); // socket
    part(sword, [0.24, 0.34, 0.05], blade, [0.17, length - 0.2, 0]); // the head...
    part(sword, [0.1, 0.5, 0.05], blade, [0.33, length - 0.2, 0], { emissive: glow }); // ...and its wide edge
    part(sword, [0.14, 0.12, 0.05], blade, [-0.12, length - 0.2, 0]); // the spike on the back
    tip = length + 0.05;
  } else if (kind === 'hammer') {
    const { wood = '#4a3a2a', metal = '#8f98a3' } = look;
    part(sword, [0.09, length + 0.3, 0.09], wood, [0, length / 2 - 0.15, 0]); // shaft
    part(sword, [0.12, 0.07, 0.12], GOLD, [0, -0.3, 0], { emissive: GOLD }); // pommel
    part(sword, [0.56, 0.3, 0.3], metal, [0, length - 0.1, 0]); // head
    for (const x of [-0.3, 0.3]) part(sword, [0.06, 0.36, 0.36], GOLD, [x, length - 0.1, 0], { emissive: glow }); // gold faces
    tip = length + 0.08;
  } else {
    const { width = 0.1, guard = 0.36, grip = '#6b3e1f', blade = '#dfe9f2', groove = '#a9bccd', gem, spikes } = look;
    part(sword, [0.08, 0.22, 0.08], grip, [0, 0, 0]); // grip
    part(sword, [0.12, 0.08, 0.12], GOLD, [0, -0.14, 0], { emissive: GOLD }); // pommel
    part(sword, [guard, 0.07, 0.1], GOLD, [0, 0.14, 0], { emissive: GOLD }); // crossguard
    if (gem) part(sword, [0.1, 0.1, 0.12], gem, [0, 0.14, 0], { emissive: gem });
    part(sword, [width, length, 0.04], blade, [0, 0.18 + length / 2, 0], { emissive: glow }); // blade
    part(sword, [0.03, length - 0.04, 0.05], groove, [0, 0.16 + length / 2, 0]); // groove
    part(sword, [Math.max(0.04, width * 0.5), 0.08, 0.04], blade, [0, 0.22 + length, 0], { emissive: glow }); // tip
    if (spikes) {
      // Little teeth down both edges.
      for (let y = 0.34; y < length; y += 0.24) for (const x of [-1, 1]) part(sword, [0.07, 0.07, 0.04], spikes, [x * (width / 2 + 0.03), y, 0]);
    }
    tip = 0.26 + length;
  }
  sword.userData.tip = tip;
  sword.userData.glow = glow;
  sword.rotation.x = Math.PI / 2 - 0.5;
  return sword;
}

// The Hush spreads her wings across the hilt. The owl and the inset run through
// the guard so they read from both sides when the sword swings.
function auroraBlade(sword, length, glow) {
  part(sword, [0.09, 0.34, 0.09], INDIGO, [0, 0, 0]);
  part(sword, [0.13, 0.07, 0.13], AURORA_GOLD, [0, -0.18, 0]);
  part(sword, [0.085, 0.085, 0.09], LILAC, [0, -0.23, 0]).rotation.z = Math.PI / 4;

  const base = 0.22;
  const tip = base + length;
  part(sword, [0.21, length, 0.045], SNOW, [0, base + length / 2, 0]);
  part(sword, [0.13, length + 0.09, 0.06], glow, [0, base + (length + 0.09) / 2, 0], { emissive: glow }).material.emissiveIntensity = 0.6;
  part(sword, [0.065, 0.08, 0.05], SNOW, [0, tip + 0.13, 0]);
  part(sword, [0.065, length * 0.54, 0.075], INDIGO, [0, base + length * 0.27, 0]);
  part(sword, [0.105, 0.105, 0.08], INDIGO, [0, base + length * 0.54, 0]).rotation.z = Math.PI / 4;
  part(sword, [0.065, 0.065, 0.09], LILAC, [0, base + length * 0.54, 0]).rotation.z = Math.PI / 4;
  part(sword, [0.055, 0.055, 0.08], SNOW, [0, base + length * 0.69, 0]).rotation.z = Math.PI / 4;

  part(sword, [0.38, 0.09, 0.12], AURORA_GOLD, [0, 0.2, 0]);
  part(sword, [0.24, 0.16, 0.14], INDIGO, [0, 0.23, 0]);
  for (const s of [-1, 1]) {
    part(sword, [0.25, 0.075, 0.07], SNOW, [s * 0.26, 0.34, 0]).rotation.z = s * 0.78;
    part(sword, [0.22, 0.08, 0.08], glow, [s * 0.27, 0.27, 0]).rotation.z = s * 0.5;
    part(sword, [0.18, 0.065, 0.09], LILAC, [s * 0.25, 0.2, 0]).rotation.z = s * 0.18;
    part(sword, [0.065, 0.065, 0.16], AURORA_GOLD, [s * 0.065, 0.23, 0]);
    part(sword, [0.15, 0.04, 0.17], SNOW, [s * 0.08, 0.305, 0]).rotation.z = s * 0.42;
  }
  part(sword, [0.07, 0.07, 0.18], AURORA_GOLD, [0, 0.16, 0]).rotation.z = Math.PI / 4;
  return tip + 0.17;
}

/**
 * A mage's staff, held like the sword (the hand is at the origin, the top points along +Y).
 * `look` comes from a weapon in STAFFS (config.js):
 *   top     how tall it is above the hand;  wood, gem: colors;  size: how big the gem is
 *   claw    a gold claw round the gem;  goldGrip: a gold grip;  ring: a ring of this color under the gem
 *   thick   a heavier shaft;  short: a wand (nothing sticks out below the hand)
 * With no look it's the Apprentice Staff (wood, a purple gem).
 */
export function createStaff(look = {}) {
  const staff = new THREE.Group();
  const { top = 0.9, wood = '#8a5a35', gem = '#b98cff', size = 0.18, claw = false, goldGrip = false, thick = false, short = false, ring, aurora } = look;
  const w = thick ? 0.11 : 0.08;
  const below = short ? 0.12 : 0.45; // how far it sticks out under the hand
  const tip = top + 0.06 + size / 2;
  const neck = aurora ? tip - 0.29 : top;
  part(staff, [w, neck + below, w], wood, [0, (neck - below) / 2, 0]); // shaft
  part(staff, [w + 0.03, 0.14, w + 0.03], aurora ? LILAC : goldGrip ? GOLD : '#5e3b22', [0, 0, 0], goldGrip ? { emissive: GOLD } : {}); // grip
  if (aurora) auroraCrescent(staff, tip, gem, size);
  else part(staff, [w + 0.08, 0.06, w + 0.08], GOLD, [0, top, 0], { emissive: GOLD }); // collar under the gem
  if (ring) part(staff, [w + 0.14, 0.04, w + 0.14], ring, [0, top - 0.12, 0], { emissive: ring });
  if (claw) {
    const r = size / 2;
    for (const [x, z] of [[r, 0], [-r, 0], [0, r], [0, -r]]) part(staff, [0.04, size * 0.9, 0.04], GOLD, [x, top + size * 0.5, z], { emissive: GOLD });
  }
  const orb = part(staff, [size, size, size], gem, [0, tip, 0], { emissive: gem });
  orb.material.emissiveIntensity = 0.9;
  if (aurora) orb.rotation.z = Math.PI / 4;
  else orb.rotation.y = Math.PI / 4;
  staff.userData.tip = tip; // where the magic comes out
  staff.userData.glow = gem;
  staff.rotation.x = 0.35;
  if (aurora) staff.rotation.z = 0.16; // lean the crescent clear of the brim
  return staff;
}

// The crescent curls around a floating north star, away from the wizard's hat.
function auroraCrescent(staff, tip, gem, size) {
  part(staff, [0.12, 0.08, 0.12], AURORA_GOLD, [0, -0.44, 0]);
  part(staff, [0.12, 0.06, 0.12], LILAC, [0, tip - 0.46, 0]);
  part(staff, [0.17, 0.09, 0.17], AURORA_GOLD, [0, tip - 0.36, 0]);
  part(staff, [0.15, 0.24, 0.11], LILAC, [-0.275, tip, 0]);
  part(staff, [0.075, 0.23, 0.13], AURORA_GOLD, [-0.225, tip, 0]);
  for (const s of [-1, 1]) {
    part(staff, [0.245, 0.115, 0.12], AURORA_GOLD, [-0.205, tip + s * 0.192, 0]).rotation.z = s * 0.82;
    part(staff, [0.19, 0.1, 0.13], SNOW, [-0.04, tip + s * 0.27, 0]);
    part(staff, [0.13, 0.065, 0.09], gem, [0.092, tip + s * 0.24, 0]).rotation.z = -s * 0.46;
  }
  part(staff, [0.09, 0.09, size + 0.015], SNOW, [0, tip, 0]).rotation.z = Math.PI / 4;
  part(staff, [0.065, 0.065, 0.065], AURORA_GOLD, [0.25, tip, 0]).rotation.z = Math.PI / 4;
}

/**
 * A monk's fighting technique, worn on the right hand: cloth wraps round the fist (the hand is at
 * the origin). `look` comes from a technique in TECHNIQUES (config.js): wrap, band (the stripe),
 * glow (the knuckles and the swoosh), and spikes (little studs on the knuckles). The left hand
 * gets the same wraps (createWraps on its own).
 */
export function createFists(look = {}) {
  const fists = new THREE.Group();
  const { glow = '#fff3c4' } = look;
  fists.add(createWraps(look, -1));
  fists.userData.tip = 0.3; // the swoosh is short: it's a fist
  fists.userData.base = -0.15;
  fists.userData.glow = glow;
  fists.rotation.x = 0;
  return fists;
}

/** Cloth wraps round one hand and wrist (see createFists). */
export function createWraps({ wrap = '#f4ecd8', band = '#c0392b', glow = '#fff3c4', spikes, aurora } = {}, side = 1) {
  const g = new THREE.Group();
  if (aurora) {
    // Sweep the feathers back along the outside of each arm, clear of the guard.
    part(g, [0.29, 0.28, 0.32], wrap, [0, 0, 0]);
    part(g, [0.32, 0.08, 0.35], band, [0, 0.105, 0]);
    part(g, [0.3, 0.1, 0.18], glow, [0, -0.095, 0.085], { emissive: glow }).material.emissiveIntensity = 0.55;
    for (const [i, color] of [SNOW, glow, LILAC].entries()) {
      part(g, [0.075, 0.36 - 0.035 * i, 0.09], color, [side * (0.18 + 0.008 * i), 0.17 - 0.055 * i, -0.085 - 0.055 * i]).rotation.x = -0.42 - 0.35 * i;
    }
    part(g, [0.09, 0.16, 0.16], band, [side * 0.19, 0.035, 0]).rotation.x = Math.PI / 4;
    part(g, [0.06, 0.1, 0.1], glow, [side * 0.215, 0.035, 0]).rotation.x = Math.PI / 4;
    return g;
  }
  part(g, [0.25, 0.24, 0.29], wrap, [0, 0.0, 0]); // fist
  part(g, [0.27, 0.07, 0.31], band, [0, 0.1, 0]); // stripe round the wrist
  const knuckles = part(g, [0.26, 0.07, 0.1], glow, [0, -0.1, 0.1], { emissive: glow }); // knuckles
  knuckles.material.emissiveIntensity = 0.5;
  if (spikes) for (const x of [-0.08, 0.08]) part(g, [0.06, 0.06, 0.06], spikes, [x, -0.12, 0.17], { emissive: spikes });
  return g;
}

/** A monk's guard (instead of a shield): wrapped forearm guards. `tier` 1 is the Stone Guard. */
export function createGuard(tier = 0) {
  const guard = new THREE.Group();
  const cloth = tier >= 1 ? '#8f98a3' : '#c9a46b';
  part(guard, [0.28, 0.34, 0.3], cloth, [0, 0.22, 0]);
  for (const y of [0.1, 0.22, 0.34]) part(guard, [0.3, 0.04, 0.32], tier >= 1 ? '#5f6670' : '#8a5a35', [0, y, 0]);
  if (tier >= 1) part(guard, [0.08, 0.08, 0.05], '#ffc93c', [0, 0.22, 0.17], { emissive: '#ffc93c' });
  guard.userData.sideways = true; // stays along the arm (doesn't turn to face forward like a shield)
  return guard;
}

/** A mage's ward (instead of a shield): a floating disc of glowing runes. `tier` 1 is the strong one. */
export function createWard(tier = 0) {
  const ward = new THREE.Group();
  const color = tier >= 1 ? '#ffd23f' : '#7af0ff';
  const r = tier >= 1 ? 0.36 : 0.3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rune = part(ward, [0.12, 0.12, 0.03], color, [Math.cos(a) * r, Math.sin(a) * r, 0], { emissive: color });
    rune.rotation.z = a;
    rune.castShadow = false;
  }
  const middle = part(ward, [0.16, 0.16, 0.03], '#ffffff', [0, 0, 0], { emissive: color });
  middle.rotation.z = Math.PI / 4;
  middle.castShadow = false;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r + 0.08, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  ward.add(disc);
  ward.position.set(0.06, 0.2, 0.25);
  return ward;
}

/** A little spell book worn on a mage's belt, in the color of the book they're using. */
export function createSpellBook(cover = '#5b3fa8', glow = '#ffe66b') {
  const book = new THREE.Group();
  part(book, [0.09, 0.3, 0.24], cover, [0, 0, 0]); // cover
  part(book, [0.1, 0.27, 0.2], '#f4ecd8', [0.006, 0, 0.01]); // pages
  part(book, [0.1, 0.06, 0.06], glow, [0.01, 0.05, 0], { emissive: glow }); // the clasp
  return book;
}

const HEADBANDS = {
  monk: { cloth: '#d9293f', mark: '#ffe66b' },
  tiger: { cloth: '#ff8a1f', mark: '#ffffff' },
  crane: { cloth: '#f4f8ff', mark: '#7ab8ff' },
  turtle: { cloth: '#3f8a45', mark: '#ffe66b' },
  dragon: { cloth: '#c9302c', mark: '#ffd23f', tail: '#ff8a1f' },
  sage: { cloth: '#7a4fd1', mark: '#7af0ff' },
};

const WIZARD_HATS = {
  wizard: { cloth: '#5b3fa8', band: GOLD, star: '#ffe66b' },
  fire: { cloth: '#c9302c', band: '#ff9a2a', star: '#ffe66b' },
  frost: { cloth: '#4fa8e0', band: '#e8fbff', star: '#ffffff' },
  summoner: { cloth: '#2b1b4f', band: '#7dffb0', star: '#b8ffd6' },
  storm: { cloth: '#2f3f8f', band: '#ffe14a', star: '#ffffff' },
};

/**
 * A class's (or subclass's) hat, to sit on a character's head (add it to model.head):
 * 'wizard' (purple and pointed), 'fire', 'frost', 'summoner' and 'storm' (the same hat in that
 * subclass's colors), 'musician' (a floppy cap with a big feather), 'knight' (a steel helmet with a
 * red plume), 'berserker' (an iron cap with horns), 'ranger' (a green cap with a feather), 'rogue'
 * (a dark hood and mask) or 'paladin' (a golden helmet with white wings).
 */
export function createHat(kind = 'wizard') {
  const hat = new THREE.Group();
  if (HEADBANDS[kind]) {
    // A monk's headband, its two tails flying out behind.
    const { cloth, mark, tail = cloth } = HEADBANDS[kind];
    part(hat, [0.64, 0.12, 0.64], cloth, [0, 0.5, 0]);
    if (mark) part(hat, [0.14, 0.12, 0.03], mark, [0, 0.5, 0.325], { emissive: mark });
    part(hat, [0.08, 0.08, 0.26], tail, [-0.08, 0.46, -0.42]).rotation.x = 0.5;
    part(hat, [0.08, 0.08, 0.22], tail, [0.08, 0.42, -0.4]).rotation.x = 0.8;
    if (kind === 'crane') part(hat, [0.04, 0.34, 0.1], '#ffffff', [0.3, 0.7, -0.05]).rotation.z = -0.3; // a white feather
    if (kind === 'tiger') for (const x of [-0.2, 0.2]) part(hat, [0.05, 0.13, 0.03], '#2b1d10', [x, 0.5, 0.325]); // stripes
    return hat;
  }
  hat.userData.coversHair = true;
  if (kind === 'knight') {
    const steel = '#b9c2cc';
    part(hat, [0.7, 0.28, 0.7], steel, [0, 0.64, 0]); // dome
    part(hat, [0.72, 0.08, 0.72], '#7d8590', [0, 0.5, 0]); // rim
    for (const side of [-1, 1]) part(hat, [0.07, 0.34, 0.46], steel, [side * 0.335, 0.32, -0.02]); // cheek guards
    part(hat, [0.7, 0.4, 0.08], steel, [0, 0.3, -0.33]); // neck guard
    part(hat, [0.08, 0.2, 0.06], steel, [0, 0.42, 0.335]); // nose guard
    part(hat, [0.12, 0.26, 0.5], '#d9293f', [0, 0.9, -0.06], { emissive: '#d9293f' }); // plume
    return hat;
  }
  if (kind === 'berserker') {
    const iron = '#6f7780';
    const horn = '#f2ead8';
    part(hat, [0.7, 0.22, 0.7], iron, [0, 0.62, 0]); // cap
    part(hat, [0.72, 0.08, 0.72], '#8a5a35', [0, 0.52, 0]); // fur band
    part(hat, [0.12, 0.12, 0.74], '#4a5058', [0, 0.75, 0]); // ridge
    for (const side of [-1, 1]) {
      part(hat, [0.2, 0.14, 0.14], horn, [side * 0.43, 0.64, 0]); // horns: out...
      part(hat, [0.12, 0.26, 0.12], horn, [side * 0.52, 0.82, 0]); // ...and up
      part(hat, [0.08, 0.12, 0.08], horn, [side * 0.52, 1.0, 0]);
    }
    return hat;
  }
  if (kind === 'ranger') {
    const green = '#3f8a45';
    part(hat, [0.7, 0.2, 0.7], green, [0, 0.62, 0]); // cap
    part(hat, [0.5, 0.16, 0.5], '#357a3b', [0, 0.78, -0.04]);
    part(hat, [0.46, 0.06, 0.3], green, [0, 0.55, 0.44]); // a pointed brim...
    part(hat, [0.24, 0.06, 0.16], green, [0, 0.55, 0.64]);
    part(hat, [0.06, 0.42, 0.16], '#e23b4a', [0.33, 0.9, -0.12], { emissive: '#e23b4a' }); // ...and a red feather
    return hat;
  }
  if (kind === 'rogue') {
    const cloth = '#2b2b3a';
    part(hat, [0.72, 0.2, 0.72], cloth, [0, 0.62, 0]); // hood
    for (const side of [-1, 1]) part(hat, [0.07, 0.56, 0.62], cloth, [side * 0.345, 0.26, -0.03]);
    part(hat, [0.72, 0.56, 0.08], cloth, [0, 0.26, -0.34]);
    part(hat, [0.3, 0.14, 0.2], cloth, [0, 0.72, -0.34]); // its point, at the back
    part(hat, [0.64, 0.2, 0.05], '#3d3d52', [0, 0.1, 0.31]); // a mask over the mouth
    return hat;
  }
  if (kind === 'paladin') {
    const gold = '#f2c94c';
    part(hat, [0.7, 0.26, 0.7], gold, [0, 0.64, 0], { emissive: gold }); // dome
    part(hat, [0.72, 0.08, 0.72], '#fff6d6', [0, 0.5, 0]); // rim
    part(hat, [0.14, 0.14, 0.05], '#3fd0ff', [0, 0.66, 0.36], { emissive: '#3fd0ff' }); // a blue gem
    for (const side of [-1, 1]) {
      part(hat, [0.06, 0.3, 0.34], '#ffffff', [side * 0.4, 0.74, -0.06]); // wings
      part(hat, [0.06, 0.22, 0.22], '#ffffff', [side * 0.4, 0.96, -0.18]);
    }
    return hat;
  }
  if (kind === 'musician') {
    const teal = '#2f9e8f';
    part(hat, [0.74, 0.1, 0.74], '#24806f', [0, 0.57, 0]); // band
    part(hat, [0.92, 0.16, 0.86], teal, [0.08, 0.68, 0]); // a floppy cap, off to one side
    part(hat, [0.6, 0.1, 0.56], teal, [0.14, 0.8, 0]);
    part(hat, [0.08, 0.5, 0.2], '#ffe66b', [-0.3, 0.98, -0.14], { emissive: '#ffe66b' }); // a big yellow feather
    part(hat, [0.08, 0.2, 0.14], '#ffe66b', [-0.3, 1.26, -0.26], { emissive: '#ffe66b' });
    return hat;
  }
  hat.userData.brim = true;
  const { cloth, band, star } = WIZARD_HATS[kind] ?? WIZARD_HATS.wizard;
  part(hat, [0.92, 0.07, 0.92], cloth, [0, 0.72, 0]); // brim
  part(hat, [0.66, 0.12, 0.66], band, [0, 0.81, 0], { emissive: band }); // band
  part(hat, [0.56, 0.2, 0.56], cloth, [0, 0.96, 0]);
  part(hat, [0.42, 0.2, 0.42], cloth, [0, 1.15, -0.03]);
  part(hat, [0.28, 0.2, 0.28], cloth, [0, 1.33, -0.08]);
  part(hat, [0.15, 0.18, 0.15], cloth, [0, 1.5, -0.15]); // the tip flops back a little
  part(hat, [0.1, 0.1, 0.02], star, [0.12, 1.02, 0.285], { emissive: star }); // a star
  return hat;
}

/**
 * A mage's magic bolt: a glowing gem that tumbles as it flies. `big`: every third one. `color`: a
 * subclass's own. `shape: 'note'`: a musician's music note instead.
 */
export function createBolt(big = false, color = null, shape = null) {
  const bolt = new THREE.Group();
  const size = big ? 0.44 : 0.32;
  if (shape === 'note') {
    const ink = new THREE.MeshBasicMaterial({ color: color ?? '#ff7ac8' });
    const box = (w, h, d, x, y) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ink);
      mesh.position.set(x, y, 0);
      bolt.add(mesh);
    };
    const k = big ? 1.5 : 1;
    box(0.26 * k, 0.2 * k, 0.14 * k, 0, -0.16 * k); // the round part
    box(0.06 * k, 0.5 * k, 0.08 * k, 0.1 * k, 0.1 * k); // the stem
    box(0.2 * k, 0.1 * k, 0.08 * k, 0.2 * k, 0.3 * k); // the flag
    if (big) {
      box(0.26 * k, 0.2 * k, 0.14 * k, -0.34 * k, -0.24 * k); // a second note, joined to the first: a chord
      box(0.06 * k, 0.5 * k, 0.08 * k, -0.24 * k, 0.02 * k);
      box(0.4 * k, 0.08 * k, 0.08 * k, -0.07 * k, 0.3 * k);
    }
    return bolt;
  }
  const glow = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial({ color: color ?? (big ? '#ffe66b' : '#a66bff') }));
  const core = new THREE.Mesh(new THREE.BoxGeometry(size * 0.85, size * 0.85, size * 0.85), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glow.rotation.set(0.6, 0.6, 0);
  core.rotation.set(0, Math.PI / 4, Math.PI / 4); // its corners poke out of the colored box, like a star
  bolt.add(glow, core);
  return bolt;
}

/** One of a summoner's spirits: a little glowing ghost with a wispy tail. It faces +Z. */
export function createSpirit(color = '#7dffb0') {
  const spirit = new THREE.Group();
  const glow = (size, at, c = color) => {
    const mesh = part(spirit, size, c, at, { emissive: c });
    mesh.material.emissiveIntensity = 0.9;
    mesh.castShadow = false;
    return mesh;
  };
  glow([0.36, 0.34, 0.34], [0, 0, 0]); // head and body in one
  glow([0.26, 0.16, 0.26], [0, -0.22, -0.02]);
  glow([0.14, 0.14, 0.14], [0, -0.36, -0.06]); // tail
  for (const side of [-1, 1]) {
    part(spirit, [0.07, 0.1, 0.03], '#12202b', [side * 0.09, 0.03, 0.172]).castShadow = false; // eyes
    glow([0.08, 0.1, 0.1], [side * 0.22, -0.04, 0.02]); // stubby arms
  }
  return spirit;
}

/**
 * A shield that faces forward (+Z). tier 0 = the blue wooden shield,
 * tier 1 = the Iron Shield from the forge (bigger, steel with a red emblem and studs).
 */
export function createShield(tier = 0) {
  const shield = new THREE.Group();
  const iron = tier >= 1;
  const rim = iron ? '#8a929c' : '#c3cad3';
  const [w, h] = iron ? [0.66, 0.78] : [0.56, 0.66];
  part(shield, [w, h, 0.07], iron ? '#b9c2cc' : '#2f6fd6', [0, 0, 0]); // face
  part(shield, [w + 0.06, 0.06, 0.09], rim, [0, h / 2 + 0.01, 0]);
  part(shield, [w + 0.06, 0.06, 0.09], rim, [0, -h / 2 - 0.01, 0]);
  part(shield, [0.06, h, 0.09], rim, [-w / 2, 0, 0]);
  part(shield, [0.06, h, 0.09], rim, [w / 2, 0, 0]);
  const emblem = iron ? '#d9293f' : GOLD;
  part(shield, [0.08, 0.4, 0.03], emblem, [0, 0, 0.045], { emissive: emblem }); // emblem
  part(shield, [0.3, 0.08, 0.03], emblem, [0, 0.04, 0.045], { emissive: emblem });
  part(shield, [0.12, 0.12, 0.04], iron ? '#ffc93c' : '#ffe08a', [0, 0.04, 0.05], { emissive: GOLD });
  if (iron) {
    for (const [x, y] of [[-0.24, 0.3], [0.24, 0.3], [-0.24, -0.3], [0.24, -0.3]]) {
      part(shield, [0.07, 0.07, 0.05], '#5f6670', [x, y, 0.05]); // studs
    }
  }
  shield.position.set(0.06, 0.2, 0.2);
  return shield;
}

/** A wooden bow (string toward -Z). Held in the left hand when shooting, otherwise worn on the back. */
export function createBow() {
  const bow = new THREE.Group();
  const wood = '#8a5a35';
  part(bow, [0.08, 0.26, 0.08], '#5e3b22', [0, 0, 0]); // grip
  part(bow, [0.07, 0.3, 0.07], wood, [0, 0.27, 0.06]).rotation.x = -0.35;
  part(bow, [0.07, 0.3, 0.07], wood, [0, -0.27, 0.06]).rotation.x = 0.35;
  part(bow, [0.06, 0.18, 0.06], wood, [0, 0.5, 0.0]).rotation.x = 0.4;
  part(bow, [0.06, 0.18, 0.06], wood, [0, -0.5, 0.0]).rotation.x = -0.4;
  part(bow, [0.015, 1.06, 0.015], '#f4ecd8', [0, 0, -0.08]); // string
  return bow;
}

/** An arrow pointing along +Z. A charged power-bow arrow glows. */
export function createArrow(charged = false) {
  const arrow = new THREE.Group();
  part(arrow, [0.05, 0.05, 0.8], '#c58b52', [0, 0, 0]); // shaft
  const head = part(arrow, [0.1, 0.1, 0.14], charged ? '#ffe08a' : '#b9c2cc', [0, 0, 0.44], charged ? { emissive: '#ffb300' } : {});
  if (charged) head.material.emissiveIntensity = 1;
  part(arrow, [0.16, 0.02, 0.16], '#ff4d6d', [0, 0, -0.34]); // feathers
  part(arrow, [0.02, 0.16, 0.16], '#ffffff', [0, 0, -0.34]);
  return arrow;
}

/** Steel armor that fits over a character from createCharacter(): chest plate and shoulder pads. */
export function addArmor({ root, armL, armR }) {
  const steel = '#b9c2cc';
  const dark = '#7d8590';
  const parts = [
    part(root, [0.68, 0.6, 0.42], steel, [0, 1.15, 0]), // chest plate
    part(root, [0.7, 0.1, 0.44], dark, [0, 0.86, 0]), // bottom rim
    part(root, [0.24, 0.24, 0.03], '#d9293f', [0, 1.2, 0.215], { emissive: '#d9293f' }), // red crest
  ];
  for (const arm of [armL, armR]) parts.push(part(arm, [0.3, 0.16, 0.32], dark, [0, -0.02, 0])); // shoulder pads
  return parts;
}

/** The sea tower's mystery crystal: a tall swirling gem with smaller shards around it. */
export function createMysteryCrystal() {
  const crystal = new THREE.Group();
  const glow = (c) => ({ emissive: c });
  part(crystal, [0.34, 0.7, 0.34], '#5ef2e0', [0, 0, 0], glow('#2fd4c4')).material.emissiveIntensity = 0.9;
  part(crystal, [0.22, 0.22, 0.22], '#e0fffb', [0, 0.45, 0], glow('#5ef2e0')).material.emissiveIntensity = 0.8;
  part(crystal, [0.22, 0.22, 0.22], '#5ef2e0', [0, -0.45, 0], glow('#2fd4c4')).material.emissiveIntensity = 0.9;
  for (const [x, z, c] of [[0.32, 0, '#ff8fe0'], [-0.32, 0, '#ffd23f'], [0, 0.32, '#b46bff']]) {
    part(crystal, [0.12, 0.3, 0.12], c, [x, -0.1, z], glow(c)).material.emissiveIntensity = 0.8;
  }
  return crystal;
}

/** The village's precious artifact: a glowing crystal on a golden stand. */
export function createArtifact() {
  const artifact = new THREE.Group();
  part(artifact, [0.5, 0.1, 0.5], GOLD, [0, 0.05, 0], { emissive: GOLD });
  part(artifact, [0.18, 0.24, 0.18], GOLD, [0, 0.22, 0], { emissive: GOLD });
  part(artifact, [0.42, 0.1, 0.42], GOLD, [0, 0.38, 0], { emissive: GOLD });
  const crystal = new THREE.Group();
  crystal.position.y = 0.68;
  crystal.rotation.y = Math.PI / 4;
  const glow = { emissive: '#b46bff' };
  part(crystal, [0.3, 0.46, 0.3], '#c78bff', [0, 0, 0], glow).material.emissiveIntensity = 0.8;
  part(crystal, [0.18, 0.18, 0.18], '#e4c4ff', [0, 0.3, 0], glow).material.emissiveIntensity = 0.8;
  artifact.add(crystal);
  return artifact;
}

/** A sparkly gem for collect quests. */
export function createGem(color = '#3fd0ff') {
  const gem = new THREE.Group();
  const glow = { emissive: color };
  part(gem, [0.34, 0.34, 0.34], color, [0, 0, 0], glow).material.emissiveIntensity = 0.7;
  part(gem, [0.2, 0.2, 0.2], '#ffffff', [0, 0.24, 0], glow).material.emissiveIntensity = 0.5;
  part(gem, [0.2, 0.2, 0.2], color, [0, -0.24, 0], glow).material.emissiveIntensity = 0.7;
  gem.rotation.z = Math.PI / 4;
  return gem;
}

/** A treasure chest. `lid` pivots at the back edge so it can swing open. */
export function createChest() {
  const root = new THREE.Group();
  const wood = '#9a5b2a';
  const dark = '#5e3b22';
  part(root, [1.0, 0.55, 0.7], wood, [0, 0.275, 0]);
  part(root, [1.04, 0.08, 0.74], dark, [0, 0.12, 0]);
  part(root, [0.08, 0.57, 0.74], GOLD, [-0.36, 0.28, 0], { emissive: GOLD });
  part(root, [0.08, 0.57, 0.74], GOLD, [0.36, 0.28, 0], { emissive: GOLD });

  const lid = new THREE.Group();
  lid.position.set(0, 0.55, -0.35);
  root.add(lid);
  part(lid, [1.04, 0.28, 0.74], wood, [0, 0.14, 0.35]);
  part(lid, [0.08, 0.3, 0.76], GOLD, [-0.36, 0.14, 0.35], { emissive: GOLD });
  part(lid, [0.08, 0.3, 0.76], GOLD, [0.36, 0.14, 0.35], { emissive: GOLD });
  part(lid, [0.16, 0.2, 0.06], GOLD, [0, 0, 0.73], { emissive: GOLD }); // lock

  // Treasure glow inside, only visible once the lid opens.
  const loot = part(root, [0.86, 0.06, 0.56], '#ffe08a', [0, 0.53, 0], { emissive: GOLD });
  loot.material.emissiveIntensity = 0.9;

  return { root, lid };
}

/** The big golden key that opens Charibdis's cave. */
export function createKey() {
  const key = new THREE.Group();
  const gold = { emissive: GOLD };
  part(key, [0.5, 0.5, 0.12], GOLD, [0, 0.45, 0], gold); // ring
  part(key, [0.24, 0.24, 0.14], '#1f6f78', [0, 0.45, 0]); // hole (with a sea-blue gem)
  part(key, [0.12, 0.8, 0.12], GOLD, [0, -0.15, 0], gold); // shaft
  part(key, [0.28, 0.1, 0.12], GOLD, [0.14, -0.45, 0], gold); // teeth
  part(key, [0.2, 0.1, 0.12], GOLD, [0.1, -0.28, 0], gold);
  return key;
}

/** A spiral seashell for the beach-combing quest. */
export function createShell(color = '#ffb3c7') {
  const shell = new THREE.Group();
  const glow = { emissive: color };
  part(shell, [0.4, 0.3, 0.34], color, [0, 0, 0], glow).material.emissiveIntensity = 0.4;
  part(shell, [0.28, 0.22, 0.24], '#ffffff', [0.1, 0.2, 0], glow).material.emissiveIntensity = 0.3;
  part(shell, [0.16, 0.14, 0.14], color, [0.16, 0.34, 0], glow).material.emissiveIntensity = 0.4;
  part(shell, [0.2, 0.1, 0.4], '#ffe0e8', [-0.2, -0.1, 0]);
  return shell;
}

/** A red-painted fence plank (Jonah's fence quest). */
export function createPlank(color = '#e0483e') {
  const plank = new THREE.Group();
  const glow = { emissive: color };
  part(plank, [0.22, 1.1, 0.1], color, [0, 0, 0], glow).material.emissiveIntensity = 0.25;
  part(plank, [0.12, 0.12, 0.11], '#ffffff', [0, 0.36, 0.01]);
  part(plank, [0.12, 0.12, 0.11], '#ffffff', [0, -0.36, 0.01]);
  plank.rotation.z = 0.35;
  return plank;
}

/** One of the well's old blue stones (Julian's well quest). */
export function createWellStone(color = '#5fa8e8') {
  const stone = new THREE.Group();
  const glow = { emissive: color };
  part(stone, [0.5, 0.36, 0.42], color, [0, 0, 0], glow).material.emissiveIntensity = 0.3;
  part(stone, [0.32, 0.18, 0.3], '#bfe6ff', [0.06, 0.24, 0], glow).material.emissiveIntensity = 0.3;
  return stone;
}
