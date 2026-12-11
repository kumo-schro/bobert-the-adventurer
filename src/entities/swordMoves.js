// Bobert's sword moves, as keyframes. Swinging again quickly chains them into a combo:
// forehand slash -> backhand slash -> overhead finisher (which slams the ground).
//
// Each keyframe sets some of these (anything left out stays at its resting value):
//   armRx, armRy   sword arm: x lifts it forward/up (negative = up), y swings it sideways
//                  (negative = out to the right, positive = across to the left)
//   armLx, armLy   the other arm, for balance
//   twist          turn the whole body (negative = toward the right)
//   lean           lean forward (positive) or back
//   lunge          step forward (blocks)
//   drop           crouch down (negative)
//   blade          how the sword sits in the hand: 0 = resting, 1 = held straight out along the arm
//   kick           lift the right leg (a monk's kick)
// `ease` is how the move gets INTO that keyframe: 'out' starts fast, 'in' starts slow,
// 'snap' is a very fast whip (for the actual strike), 'smooth' eases both ends.
// `strike` is the part of the move (0..1) that can hit things.

export const MOVES = [
  {
    name: 'forehand slash',
    duration: 0.5,
    strike: [0.3, 0.68],
    keys: [
      { t: 0 },
      { t: 0.28, ease: 'out', armRx: -1.5, armRy: -1.9, armLx: -0.6, armLy: 0.5, twist: -0.55, lean: -0.05, lunge: -0.05, blade: 1 },
      { t: 0.55, ease: 'snap', armRx: -1.3, armRy: 1.5, armLx: 0.3, armLy: -0.3, twist: 0.6, lean: 0.22, lunge: 0.35, drop: -0.06, blade: 1 },
      { t: 1, ease: 'smooth' },
    ],
  },
  {
    name: 'backhand slash',
    duration: 0.5,
    strike: [0.3, 0.68],
    keys: [
      { t: 0 },
      { t: 0.28, ease: 'out', armRx: -1.55, armRy: 1.35, armLx: 0.2, twist: 0.55, lean: -0.05, blade: 1 },
      { t: 0.55, ease: 'snap', armRx: -1.35, armRy: -1.8, armLx: -0.7, armLy: 0.6, twist: -0.65, lean: 0.22, lunge: 0.35, drop: -0.06, blade: 1 },
      { t: 1, ease: 'smooth' },
    ],
  },
  {
    name: 'overhead finisher',
    duration: 0.55,
    strike: [0.4, 0.72],
    slam: 0.55, // when the sword hits the ground: dust and a bigger shake
    keys: [
      { t: 0 },
      { t: 0.32, ease: 'out', armRx: -3.05, armRy: -0.15, armLx: -2.6, armLy: 0.3, twist: -0.15, lean: -0.18, drop: 0.05, blade: 1 },
      { t: 0.55, ease: 'snap', armRx: 0.15, armRy: 0, armLx: -0.2, twist: 0.05, lean: 0.38, lunge: 0.5, drop: -0.18, blade: 1 },
      { t: 0.75, ease: 'smooth', armRx: 0.05, lean: 0.3, lunge: 0.45, drop: -0.15, blade: 1 },
      { t: 1, ease: 'smooth' },
    ],
  },
];

// A monk's combo: a quick jab, a cross with the other fist, then a spinning kick that sends
// monsters flying (`launch`). Faster than sword swings, with a shorter reach (see TECHNIQUES).
export const STRIKES = [
  {
    name: 'jab',
    duration: 0.36,
    strike: [0.28, 0.66],
    keys: [
      { t: 0 },
      { t: 0.25, ease: 'out', armRx: -1.2, armRy: 0.2, armLx: -1.3, armLy: -0.2, twist: -0.25, lean: -0.04 },
      { t: 0.5, ease: 'snap', armRx: -1.62, armRy: -0.05, armLx: -0.9, armLy: -0.25, twist: 0.35, lean: 0.16, lunge: 0.32, drop: -0.05 },
      { t: 1, ease: 'smooth' },
    ],
  },
  {
    name: 'cross',
    duration: 0.36,
    strike: [0.28, 0.66],
    keys: [
      { t: 0 },
      { t: 0.25, ease: 'out', armRx: -1.3, armRy: 0.2, armLx: -1.1, armLy: -0.1, twist: 0.3, lean: -0.04 },
      { t: 0.5, ease: 'snap', armRx: -0.9, armRy: 0.3, armLx: -1.65, armLy: 0.1, twist: -0.45, lean: 0.18, lunge: 0.36, drop: -0.05 },
      { t: 1, ease: 'smooth' },
    ],
  },
  {
    name: 'spinning kick',
    duration: 0.5,
    strike: [0.36, 0.74],
    launch: true, // sends monsters flying, like the sword's finisher (but no ground slam)
    keys: [
      { t: 0 },
      { t: 0.3, ease: 'out', armRx: -1.4, armRy: 0.4, armLx: -1.4, armLy: -0.4, twist: 0.9, lean: -0.12, drop: -0.08, kick: 0.4 },
      { t: 0.58, ease: 'snap', armRx: -0.6, armRy: -0.8, armLx: -0.7, armLy: 0.9, twist: -1.1, lean: -0.22, lunge: 0.3, kick: 1.55 },
      { t: 0.8, ease: 'smooth', armRx: -0.8, armLx: -0.9, twist: -0.4, lean: -0.08, kick: 0.5 },
      { t: 1, ease: 'smooth' },
    ],
  },
];

// A mage's attack: swing the staff up and thrust it forward. Instead of `strike` it has `cast`,
// the moment (0..1) the magic bolt flies off. Every third one in a row is the big bolt.
const castKeys = (lift, thrust) => [
  { t: 0 },
  { t: 0.3, ease: 'out', armRx: -2.5 * lift, armRy: -0.25, armLx: -0.5, armLy: 0.3, twist: -0.3 * lift, lean: -0.1 * lift, blade: 0.35 },
  { t: 0.5, ease: 'snap', armRx: -1.5, armRy: 0.1, armLx: 0.2, twist: 0.22 * thrust, lean: 0.16 * thrust, lunge: 0.14 * thrust, drop: -0.04, blade: 1 },
  { t: 0.72, ease: 'smooth', armRx: -1.45, lean: 0.1, lunge: 0.1, blade: 1 },
  { t: 1, ease: 'smooth' },
];
export const CASTS = [
  { name: 'magic bolt', duration: 0.55, cast: 0.42, keys: castKeys(1, 1) },
  { name: 'magic bolt', duration: 0.55, cast: 0.42, keys: castKeys(1, 1) },
  { name: 'big bolt', duration: 0.65, cast: 0.45, big: true, keys: castKeys(1.2, 1.8) },
];

export const POSE_KEYS = ['armRx', 'armRy', 'armLx', 'armLy', 'twist', 'lean', 'lunge', 'drop', 'blade', 'kick'];

const EASES = {
  linear: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  smooth: (u) => u * u * (3 - 2 * u),
  snap: (u) => 1 - (1 - u) ** 4,
};

/** The pose (all POSE_KEYS) of `move` at time t (0..1). */
export function poseAt(move, t, out = {}) {
  const keys = move.keys;
  let i = 1;
  while (i < keys.length - 1 && keys[i].t < t) i++;
  const a = keys[i - 1];
  const b = keys[i];
  const u = EASES[b.ease ?? 'smooth'](Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1))));
  for (const k of POSE_KEYS) out[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * u;
  return out;
}

// Distinct poses keep the hit area readable. Straight punches and thrusts travel forward,
// heavy blows wind up overhead, and low sweeps come around the sides.
export const THRUST = {
  name: 'Thrust', kind: 'thrust', arc: 28, extend: 0.8,
  duration: 0.42, strike: [0.29, 0.62],
  keys: [
    { t: 0 },
    { t: 0.28, ease: 'out', armRx: -1.1, armRy: -0.6, armLx: -1.35, twist: -0.55, lean: -0.12, lunge: -0.08, drop: -0.13, blade: 1 },
    { t: 0.49, ease: 'snap', armRx: -1.7, armRy: 0.05, armLx: 0.65, twist: 0.25, lean: 0.25, lunge: 0.62, drop: -0.12, blade: 1 },
    { t: 0.67, armRx: -1.65, lean: 0.23, lunge: 0.55, drop: -0.1, blade: 1 },
    { t: 1 },
  ],
};

export const LIFT = {
  name: 'Lift', kind: 'smash', arc: 54,
  duration: 0.46, strike: [0.26, 0.66],
  keys: [
    { t: 0 },
    { t: 0.26, ease: 'out', armRx: 0.38, armRy: -0.8, armLx: -1.28, twist: -0.48, lean: 0.12, drop: -0.25, blade: 1 },
    { t: 0.54, ease: 'snap', armRx: -2.75, armRy: 0.1, armLx: -0.5, twist: 0.44, lean: -0.13, lunge: 0.4, drop: 0.15, blade: 1 },
    { t: 0.72, armRx: -2.4, armRy: 0.18, twist: 0.3, lunge: 0.26, blade: 0.9 },
    { t: 1 },
  ],
};

export const SIDE_KICK = {
  name: 'Kick', kind: 'kick', arc: 42, extend: 0.9,
  duration: 0.41, strike: [0.3, 0.69],
  keys: [
    { t: 0 },
    { t: 0.26, ease: 'out', armRx: -1.3, armLx: -1.3, twist: -0.8, drop: -0.14, kick: 0.9 },
    { t: 0.54, ease: 'snap', armRx: -0.8, armRy: -1, armLx: -1.48, twist: 0.15, lean: -0.35, lunge: 0.55, drop: 0.1, kick: 1.53 },
    { t: 0.76, armRx: -0.96, armLx: -1.25, lean: -0.18, lunge: 0.3, kick: 0.8 },
    { t: 1 },
  ],
};

export const PALM = {
  name: 'Palm', kind: 'smash', arc: 65, extend: 0.4,
  duration: 0.45, strike: [0.28, 0.67],
  keys: [
    { t: 0 },
    { t: 0.28, ease: 'out', armRx: -1.2, armRy: -1.15, armLx: -1.2, armLy: 1.15, drop: -0.23, lean: -0.12 },
    { t: 0.5, ease: 'snap', armRx: -1.65, armRy: 0.28, armLx: -1.65, armLy: -0.28, lean: 0.17, lunge: 0.48, drop: -0.17 },
    { t: 0.72, armRx: -1.56, armLx: -1.56, lunge: 0.4, drop: -0.14 },
    { t: 1 },
  ],
};

export const FAN_CAST = {
  name: 'Fan', kind: 'bolt', duration: 0.57, cast: 0.43, fan: true,
  keys: [
    { t: 0 },
    { t: 0.31, ease: 'out', armRx: -2.4, armRy: 0.7, armLx: -1.7, twist: 0.6, lean: -0.1, blade: 0.5 },
    { t: 0.58, ease: 'snap', armRx: -1.5, armRy: -1.15, armLx: -1.45, armLy: 1.15, twist: -0.28, drop: -0.14, blade: 1 },
    { t: 1 },
  ],
};
