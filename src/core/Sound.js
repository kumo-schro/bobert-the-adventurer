import { Entity } from './Entity.js';
import { SOUND } from '../config.js';

const STORAGE_KEY = 'bobert-sound';

/**
 * Little sound effects, made on the fly with Web Audio (no sound files): game.sound.play('wood').
 *
 *   swish   a sword swing through the air
 *   thwack  the sword hitting a monster
 *   squish  hitting something soft and slimy (slimes, frogs, fly traps)
 *   stone   hitting stone (gargoyles, boulders, walls)
 *   wood    hitting wood (trees, chests, training posts, the Vine)
 *   thump   the extra weight of a finisher or a spin
 *   block   a hit bouncing off your shield
 *   jump, land, splash, swim     moving around (swim is one stroke of the front crawl)
 *   bolt    a mage's magic bolt flying off
 *   coin, pickup, chest, eat, hurt, bow, dash, boing, dodge, magic, quest   everything else
 *
 * Browsers only allow sound after the player has pressed a key or clicked, so the audio starts
 * then. O (or the pause menu) turns sound on and off (remembered in the browser). Lives at game.sound.
 */
export class Sound extends Entity {
  constructor() {
    super();
    this.ctx = null;
    try {
      this.muted = localStorage.getItem(STORAGE_KEY) === 'off';
    } catch {
      this.muted = false;
    }
    // Browsers may interrupt an existing context when the device sleeps.
    // The next real gesture is a safe time to ask for it back.
    const unlock = () => {
      if (!this.muted && this.ctx?.state !== 'running') this.start();
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
    document.addEventListener('visibilitychange', () => this.setVolume());
  }

  onAdd(game) {
    game.sound = this;
  }

  // On some devices opening the output takes over 100 ms. Do it once
  // during loading, before a button press has a frame deadline. Don't expose
  // it to the score or sound effects until a gesture actually unlocks audio.
  prepare() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext || this.muted || this.ctx || this.output) return;
    try {
      this.output = new AudioContext({ latencyHint: 'interactive' });
      if (this.output.state === 'running') this.output.suspend().catch(() => {});
    } catch {
      // No output device, or a browser requiring a gesture. Retry on input.
    }
  }

  setVolume() {
    if (!this.master) return;
    const level = this.muted || document.hidden ? 0 : SOUND.volume;
    this.master.gain.setTargetAtTime(level, this.ctx.currentTime, .025);
  }

  start() {
    if (!this.ctx) {
      this.prepare();
      if (!this.output) return;
      this.ctx = this.output;
      this.master = this.ctx.createGain();
      this.master.gain.value = document.hidden ? 0 : SOUND.volume;
      this.master.connect(this.ctx.destination);
      // A short burst of white noise, reused by every sound that needs a "shhh" or a crack.
      const length = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    // Resume inside the input event, including an interruption on iOS.
    this.ctx.resume().catch(() => {});
  }

  update(_dt, game) {
    if (game.input.hit('mute')) this.toggle(game);
  }

  /** Sound on / off (O, or the pause menu). */
  toggle(game) {
    this.muted = !this.muted;
    if (!this.muted) this.start();
    this.setVolume();
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? 'off' : 'on');
    } catch {
      // storage blocked: just for this visit
    }
    game.questLog?.toast(this.muted ? 'Sound off (turn it back on in the pause menu)' : 'Sound on', { icon: this.muted ? '🔇' : '🔊' });
  }

  /** Play a sound by name. volume 0..1 on top of SOUND.volume. `pitch`: play it higher (2 = an octave up) or lower, for tunes. */
  play(name, { volume = 1, pitch = null } = {}) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const recipe = RECIPES[name];
    if (!recipe) return;
    recipe(this, this.ctx.currentTime, volume, pitch ?? 0.9 + Math.random() * 0.2); // (a little different every time, unless a pitch is asked for)
  }

  // ---- Building blocks ----

  /** A burst of filtered noise. */
  noise(t, { duration, volume, type = 'bandpass', frequency, endFrequency = frequency, q = 1 }) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), t + duration);
    const gain = this.envelope(t, duration, volume);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  /** A short tone that slides from one pitch to another. */
  tone(t, { duration, volume, type = 'sine', frequency, endFrequency = frequency }) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), t + duration);
    const gain = this.envelope(t, duration, volume);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  /** Quick attack, then fade out over `duration`. */
  envelope(t, duration, volume) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    return gain;
  }
}

const RECIPES = {
  thunder(s, t, v, p) {
    s.noise(t, { duration: .48, volume: .18 * v, type: 'lowpass', frequency: 530 * p, endFrequency: 100 });
    s.tone(t + .1, { duration: 1.6, volume: .12 * v, type: 'triangle', frequency: 100 * p, endFrequency: 39 });
    s.noise(t + .38, { duration: .47, volume: .13 * v, type: 'lowpass', frequency: 260 * p, endFrequency: 65 });
  },
  swish(s, t, v, p) {
    s.noise(t, { duration: 0.16, volume: 0.12 * v, frequency: 900 * p, endFrequency: 3200 * p, q: 1.5 });
  },
  // Different air sounds make the next beat of a combo audible. The impact
  // itself still comes from the material the player actually hit.
  thrust(s, t, v, p) {
    s.noise(t, { duration: .14, volume: .14 * v, frequency: 3400 * p, endFrequency: 630 * p, q: 2.4 });
  },
  heavy(s, t, v, p) {
    s.noise(t, { duration: .28, volume: .19 * v, frequency: 380 * p, endFrequency: 1250 * p });
    s.tone(t, { duration: .23, volume: .07 * v, type: 'triangle', frequency: 145 * p, endFrequency: 72 * p });
  },
  punch(s, t, v, p) {
    s.noise(t, { duration: .09, volume: .17 * v, frequency: 520 * p, endFrequency: 1550 * p });
    s.tone(t, { duration: .08, volume: .08 * v, frequency: 240 * p, endFrequency: 125 * p });
  },
  sweep(s, t, v, p) {
    s.noise(t, { duration: .2, volume: .13 * v, frequency: 650 * p, endFrequency: 2400 * p, q: 1.4 });
    s.noise(t + .085, { duration: .16, volume: .1 * v, frequency: 1800 * p, endFrequency: 360 * p, q: 1.4 });
  },
  thwack(s, t, v, p) {
    s.noise(t, { duration: 0.09, volume: 0.5 * v, type: 'lowpass', frequency: 2400 * p, endFrequency: 500 });
    s.tone(t, { duration: 0.14, volume: 0.45 * v, frequency: 190 * p, endFrequency: 70 });
  },
  squish(s, t, v, p) {
    s.noise(t, { duration: 0.16, volume: 0.35 * v, type: 'lowpass', frequency: 900 * p, endFrequency: 200 });
    s.tone(t, { duration: 0.18, volume: 0.35 * v, type: 'triangle', frequency: 340 * p, endFrequency: 110 });
  },
  stone(s, t, v, p) {
    s.noise(t, { duration: 0.06, volume: 0.4 * v, type: 'highpass', frequency: 2600 * p });
    s.tone(t, { duration: 0.12, volume: 0.25 * v, type: 'triangle', frequency: 950 * p, endFrequency: 620 * p });
    s.tone(t, { duration: 0.08, volume: 0.25 * v, frequency: 140 * p, endFrequency: 60 });
  },
  wood(s, t, v, p) {
    s.noise(t, { duration: 0.07, volume: 0.45 * v, frequency: 900 * p, q: 3 });
    s.tone(t, { duration: 0.1, volume: 0.35 * v, type: 'square', frequency: 230 * p, endFrequency: 170 * p });
  },
  thump(s, t, v, p) {
    s.tone(t, { duration: 0.25, volume: 0.5 * v, frequency: 110 * p, endFrequency: 40 });
  },
  block(s, t, v, p) {
    s.tone(t, { duration: 0.18, volume: 0.25 * v, type: 'triangle', frequency: 1300 * p, endFrequency: 900 * p });
    s.noise(t, { duration: 0.05, volume: 0.3 * v, type: 'highpass', frequency: 3000 });
  },
  jump(s, t, v, p) {
    s.tone(t, { duration: 0.14, volume: 0.18 * v, type: 'triangle', frequency: 260 * p, endFrequency: 520 * p });
  },
  land(s, t, v, p) {
    s.noise(t, { duration: 0.08, volume: 0.25 * v, type: 'lowpass', frequency: 700 * p, endFrequency: 200 });
    s.tone(t, { duration: 0.08, volume: 0.15 * v, frequency: 90 * p, endFrequency: 50 });
  },
  splash(s, t, v, p) {
    s.noise(t, { duration: 0.45, volume: 0.4 * v, type: 'lowpass', frequency: 3000 * p, endFrequency: 300 });
    s.noise(t + 0.03, { duration: 0.25, volume: 0.2 * v, type: 'highpass', frequency: 4000 * p });
  },
  swim(s, t, v, p) {
    s.noise(t, { duration: 0.22, volume: 0.12 * v, frequency: 700 * p, endFrequency: 1400 * p, q: 0.8 });
  },
  coin(s, t, v, p) {
    s.tone(t, { duration: 0.08, volume: 0.15 * v, type: 'square', frequency: 988 * p });
    s.tone(t + 0.07, { duration: 0.22, volume: 0.15 * v, type: 'square', frequency: 1319 * p });
  },
  pickup(s, t, v, p) {
    [523, 659, 784, 1047].forEach((f, i) => s.tone(t + i * 0.06, { duration: 0.12, volume: 0.15 * v, type: 'triangle', frequency: f * p }));
  },
  chest(s, t, v, p) {
    s.tone(t, { duration: 0.2, volume: 0.15 * v, type: 'sawtooth', frequency: 120 * p, endFrequency: 180 * p });
    [784, 988, 1175].forEach((f, i) => s.tone(t + 0.15 + i * 0.07, { duration: 0.18, volume: 0.13 * v, type: 'triangle', frequency: f * p }));
  },
  eat(s, t, v, p) {
    for (let i = 0; i < 3; i++) s.noise(t + i * 0.09, { duration: 0.05, volume: 0.25 * v, frequency: 1800 * p, q: 2 });
  },
  hurt(s, t, v, p) {
    s.tone(t, { duration: 0.22, volume: 0.22 * v, type: 'square', frequency: 330 * p, endFrequency: 150 * p });
  },
  bow(s, t, v, p) {
    s.tone(t, { duration: 0.2, volume: 0.25 * v, type: 'triangle', frequency: 180 * p, endFrequency: 120 * p });
    s.noise(t, { duration: 0.12, volume: 0.15 * v, frequency: 2500 * p, endFrequency: 800, q: 1 });
  },
  dash(s, t, v, p) {
    s.noise(t, { duration: 0.25, volume: 0.25 * v, frequency: 600 * p, endFrequency: 3000 * p, q: 1 });
  },
  dodge(s, t, v, p) {
    s.noise(t, { duration: 0.18, volume: 0.2 * v, frequency: 2000 * p, endFrequency: 700 * p, q: 1.2 });
  },
  boing(s, t, v, p) {
    s.tone(t, { duration: 0.35, volume: 0.25 * v, frequency: 180 * p, endFrequency: 700 * p });
  },
  magic(s, t, v, p) {
    [880, 1109, 1319].forEach((f, i) => s.tone(t + i * 0.05, { duration: 0.25, volume: 0.1 * v, frequency: f * p }));
  },
  bolt(s, t, v, p) {
    s.tone(t, { duration: 0.2, volume: 0.16 * v, type: 'triangle', frequency: 1400 * p, endFrequency: 500 * p });
    s.noise(t, { duration: 0.14, volume: 0.1 * v, frequency: 3200 * p, endFrequency: 1200, q: 1.2 });
  },
  ice(s, t, v, p) {
    s.tone(t, { duration: .24, volume: .12 * v, frequency: 1570 * p, endFrequency: 1420 * p });
    s.tone(t + .04, { duration: .18, volume: .055 * v, frequency: 2355 * p });
    s.noise(t, { duration: .13, volume: .1 * v, frequency: 4500 * p, endFrequency: 2800 });
  },
  fire(s, t, v, p) {
    s.noise(t, { duration: .34, volume: .22 * v, type: 'lowpass', frequency: 1600 * p, endFrequency: 170 });
    s.tone(t, { duration: .16, volume: .13 * v, type: 'triangle', frequency: 335 * p, endFrequency: 87 });
  },
  storm(s, t, v, p) {
    s.noise(t, { duration: .17, volume: .19 * v, frequency: 3600 * p, endFrequency: 670 * p });
    s.tone(t, { duration: .12, volume: .065 * v, type: 'sawtooth', frequency: 920 * p, endFrequency: 93 });
    s.noise(t + .07, { duration: .08, volume: .13 * v, frequency: 2750 * p, endFrequency: 320 });
  },
  spirit(s, t, v, p) {
    s.tone(t, { duration: .27, volume: .13 * v, frequency: 330 * p, endFrequency: 660 * p });
    s.tone(t + .025, { duration: .24, volume: .08 * v, frequency: 495 * p, endFrequency: 990 * p });
  },
  // A musician's note: a plucked string (give it a `pitch` to play a tune).
  note(s, t, v, p) {
    s.tone(t, { duration: 0.45, volume: 0.2 * v, type: 'triangle', frequency: 392 * p });
    s.tone(t, { duration: 0.2, volume: 0.07 * v, type: 'square', frequency: 784 * p });
  },
  charged(s, t, v) {
    s.tone(t, { duration: 0.18, volume: 0.1 * v, type: 'triangle', frequency: 1320, endFrequency: 1760 });
  },
  step(s, t, v, p) {
    s.noise(t, { duration: 0.06, volume: 0.06 * v, type: 'lowpass', frequency: 900 * p, endFrequency: 250 });
  },
  powder(s, t, v, p) {
    s.noise(t, { duration: .12, volume: .075 * v, frequency: 2900 * p, endFrequency: 810, q: .7 });
    s.noise(t + .045, { duration: .09, volume: .05 * v, frequency: 4800 * p, endFrequency: 1950, q: 1.75 });
  },
  skate(s, t, v, p) {
    s.noise(t, { duration: .45, volume: .065 * v, frequency: 1550 * p, endFrequency: 4600 * p, q: 2.7 });
  },
  leaves(s, t, v, p) {
    s.noise(t, { duration: .14, volume: .06 * v, frequency: 1100 * p, endFrequency: 260 });
    s.noise(t + .03, { duration: .1, volume: .043 * v, frequency: 3650 * p, endFrequency: 1800, q: 1.3 });
  },
  draw(s, t, v, p) {
    s.noise(t, { duration: 0.3, volume: 0.07 * v, frequency: 500 * p, endFrequency: 1400 * p, q: 4 });
  },
  burst(s, t, v, p) {
    s.tone(t, { duration: 0.5, volume: 0.22 * v, type: 'triangle', frequency: 220 * p, endFrequency: 880 * p });
    s.noise(t, { duration: 0.5, volume: 0.2 * v, frequency: 3000 * p, endFrequency: 600, q: 0.7 });
    [1319, 1568, 2093].forEach((f, i) => s.tone(t + 0.08 + i * 0.05, { duration: 0.3, volume: 0.07 * v, frequency: f * p }));
  },
  heart(s, t, v, p) {
    s.tone(t, { duration: 0.12, volume: 0.15 * v, type: 'triangle', frequency: 660 * p, endFrequency: 990 * p });
    s.tone(t + 0.08, { duration: 0.2, volume: 0.13 * v, type: 'triangle', frequency: 990 * p, endFrequency: 1320 * p });
  },
  counter(s, t, v, p) {
    s.tone(t, { duration: 0.35, volume: 0.18 * v, type: 'sawtooth', frequency: 1200 * p, endFrequency: 300 });
    s.noise(t, { duration: 0.2, volume: 0.3 * v, type: 'highpass', frequency: 2500 });
  },
  defeat(s, t, v, p) {
    s.noise(t, { duration: 0.3, volume: 0.25 * v, type: 'lowpass', frequency: 1800 * p, endFrequency: 150 });
    s.tone(t, { duration: 0.18, volume: 0.12 * v, type: 'square', frequency: 520 * p, endFrequency: 1040 * p });
  },
  click(s, t, v) {
    s.tone(t, { duration: 0.05, volume: 0.08 * v, type: 'triangle', frequency: 1200 });
  },
  open(s, t, v) {
    s.tone(t, { duration: 0.12, volume: 0.08 * v, type: 'triangle', frequency: 600, endFrequency: 900 });
  },
  close(s, t, v) {
    s.tone(t, { duration: 0.12, volume: 0.08 * v, type: 'triangle', frequency: 900, endFrequency: 600 });
  },
  buy(s, t, v) {
    [784, 1175].forEach((f, i) => s.tone(t + i * 0.07, { duration: 0.16, volume: 0.13 * v, type: 'square', frequency: f }));
  },
  deny(s, t, v) {
    s.tone(t, { duration: 0.16, volume: 0.12 * v, type: 'square', frequency: 220, endFrequency: 180 });
  },
  quest(s, t, v) {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => s.tone(t + i * 0.09, { duration: 0.2, volume: 0.14 * v, type: 'triangle', frequency: f }));
  },
};
