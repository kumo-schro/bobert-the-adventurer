import { Entity } from './Entity.js';
import { SOUND, PLACES } from '../config.js';
import { MUSIC_TRACKS } from './musicTracks.js';

const STORAGE_KEY = 'bobert-music';
const DECODED_BUDGET = 64 * 1024 * 1024; // total cache, except the playing track always fits
const RESUME_WITHIN = 60; // come back to a track within this many seconds and it carries on where it was

// How long the new place must stay the same before the music changes (so wading in and out of the
// sea at the beach doesn't flip the music back and forth), and how long the crossfade takes.
const RETRY_DELAYS = [5, 20]; // seconds, for an interrupted download or decode
const SETTLE = { normal: 1.5, boss: 0.3, instant: 0 };
const FADE = { normal: 2.5, boss: 0.8 };

// Bosses with their own music (by the name on the boss bar). Every other boss gets 'boss'.
const BOSS_TRACKS = {
  'The Hush': 'boss_hush',
  'King Stuart': 'king',
  'Velizar the Dragon': 'boss_velizar',
  'The Viniac': 'boss_viniac',
  'Thomage, the Nightmare Mage': 'boss_thomage',
  Charibdis: 'boss_charibdis',
};
const isBattle = (track) => track === 'king' || !!track?.startsWith('boss');

/**
 * Background music: orchestral loops written as LilyPond scores in music/scores/ and rendered to
 * public/music/ (see music/README.md). Which track plays follows where Bobert is and what's
 * happening: the title screen, Tulane, the village by day, any island at night, the wilds, the sea,
 * caves (and Amberfall's dungeons), underwater, the jungle, the fire island, the dream, Amberfall, boss fights (Velizar, the
 * Viniac, Thomage, Charibdis and King Stuart have their own).
 * Tracks crossfade, each loops seamlessly (loopStart/loopEnd from src/core/musicTracks.js), and are
 * only downloaded when first needed. Music on/off is in the pause menu (remembered in the browser),
 * and O (all sound) mutes it too. Lives at game.music.
 */
export class Music extends Entity {
  constructor() {
    super();
    try {
      this.enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch {
      this.enabled = true;
    }
    this.track = null; // the track playing (or fading in)
    this.wanted = null; // where we are now, waiting to settle
    this.wantedFor = 0;
    this.voice = null; // { name, source, gain, startedAt, offset }
    this.buffers = new Map(); // name -> AudioBuffer (most recently used last)
    this.loading = new Map(); // name -> Promise<AudioBuffer>
    this.positions = new Map(); // name -> { offset, at } where a track was when it stopped
  }

  onAdd(game) {
    this.game = game;
    game.music = this;
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch {
      // storage blocked: just for this visit
    }
  }

  /** Which track belongs to where we are and what's happening. */
  pickTrack(game) {
    if (game.titleScreen?.isOpen || document.body.classList.contains('title-open')) return 'title';
    if (game.ending?.playing) return 'title';
    if (game.intro?.playing || game.intro?.queued) return 'tulane';
    const boss = game.bossBar?.boss;
    if (boss) return BOSS_TRACKS[boss.boss] ?? 'boss';

    const player = game.player;
    if (!player) return 'village_day';
    const { x, y, z } = player.object3d.position;
    if (game.dream?.contains(x, y, z)) return 'dream';
    if (game.cellar?.isInside(x, z, -2) || game.cave?.isUnderRoof(x, z) || game.charibdisCave?.isInsideCave(x, z) || game.dungeons?.some((d) => d.contains(x, z))) return 'cave';
    if (game.deep?.contains(x, z) || game.underwater?.under) return 'deep';
    if (game.jungle?.isInside(x, z, -6)) return 'jungle';
    if (game.fireIsland?.contains(x, z)) return 'fire';
    if (game.tulane?.contains(x, z)) return 'tulane';
    if (game.pathIsle?.contains(x, z)) return 'amberfall';
    if (game.spring?.contains(x, z)) return 'village_day';
    if (game.summer?.contains(x, z)) return 'jungle';
    if (game.frost?.contains(x, z)) return 'frost';
    if (player.boat) return 'sea';
    // Splashing about just off the beach still counts as being on the island.
    const nearHome = game.terrain?.isInside(x, z, -14);
    if (player.swimming && !nearHome) return 'sea';

    const onHome = nearHome;
    const onLittleIsland = !onHome && game.lands?.some((land) => land.isInside?.(x, z, -3));
    if (!onHome && !onLittleIsland && !game.dock?.isInside(x, z, -1)) return 'sea';
    if (game.dayNight?.isNight) return 'village_night';
    const inVillage = Math.hypot(x, z) < 40 || Math.hypot(x - PLACES.hamlet.x, z - PLACES.hamlet.z) < 28 || game.dock?.isInside(x, z, -1);
    return inVillage ? 'village_day' : 'island';
  }

  update(dt, game) {
    const sound = game.sound;
    const ctx = sound?.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.bus) {
      this.bus = ctx.createGain();
      this.bus.gain.value = 0;
      this.bus.connect(sound.master);
    }
    // Off when muted, and a little softer while you read or pause.
    const on = this.enabled && !sound.muted;
    const quiet = game.dialog?.isOpen || game.inn?.isOpen || game.pauseMenu?.isOpen || game.pauseMenu?.child;
    const scoreVolume = game.bossBar?.boss?.scoreVolume ?? 1;
    const volume = on ? (quiet ? 0.6 : 1) * SOUND.music * scoreVolume : 0;
    if (volume !== this.volume) {
      this.volume = volume;
      this.bus.gain.setTargetAtTime(volume, ctx.currentTime, 0.4);
    }
    if (!on) {
      // Stop decoding/playing while off; it picks up again when turned back on.
      if (this.voice) this.stopVoice(ctx, 0.5);
      this.track = this.wanted = null;
      this.buffers.clear();
      return;
    }

    const want = this.pickTrack(game);
    if (want !== this.wanted) {
      this.wanted = want;
      this.wantedFor = this.retryAt = this.retries = 0;
    } else {
      this.wantedFor += dt;
    }
    const urgent = isBattle(want) || isBattle(this.track);
    const instant = !this.track || want === 'title' || this.track === 'title';
    const settle = instant ? SETTLE.instant : urgent ? SETTLE.boss : SETTLE.normal;
    if (want !== this.track && this.wantedFor >= Math.max(settle, this.retryAt)) this.play(want, ctx, urgent ? FADE.boss : FADE.normal);
  }

  /** Crossfade to a track (downloading and decoding it first if needed). */
  play(name, ctx, fade) {
    if (!MUSIC_TRACKS[name]) return;
    this.track = name;
    const ready = this.buffers.get(name);
    if (ready) {
      this.start(name, ready, ctx, fade);
      return;
    }
    this.load(name, ctx).then((buffer) => {
      // Never interrupt a working loop on a failed request. If we stay in
      // this area, give the download two more chances without retrying every frame.
      if (this.track !== name) return;
      if (!buffer || this.wanted !== name) {
        this.track = this.voice?.name ?? null;
        if (this.wanted === name) this.retryAt = this.wantedFor + (RETRY_DELAYS[this.retries++] ?? Infinity);
      } else if (this.voice?.name !== name) this.start(name, buffer, ctx, fade);
    });
  }

  load(name, ctx) {
    if (this.loading.has(name)) return this.loading.get(name);
    const info = MUSIC_TRACKS[name];
    const url = `${import.meta.env.BASE_URL}${info.url}`;
    const promise = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        return r.arrayBuffer();
      })
      // A player may have sailed away or muted the music during the fetch.
      .then((data) => this.track === name ? ctx.decodeAudioData(data) : null)
      .then((buffer) => {
        if (!buffer || this.track !== name) return null;
        this.buffers.delete(name);
        this.buffers.set(name, buffer);
        // Sources keep their own buffer alive through the crossfade. Cache just
        // the current track on small devices, and use actual decoded bytes elsewhere.
        const small = this.game.lowPower || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
        let remaining = small ? 0 : DECODED_BUDGET;
        for (const [key, track] of [...this.buffers].reverse()) {
          const bytes = track.length * track.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
          if (key !== name && bytes > remaining) this.buffers.delete(key);
          else remaining -= bytes;
        }
        return buffer;
      })
      .catch((err) => {
        console.warn('music: could not load', name, err);
        return null;
      })
      .finally(() => this.loading.delete(name));
    this.loading.set(name, promise);
    return promise;
  }

  start(name, buffer, ctx, fade) {
    const info = MUSIC_TRACKS[name];
    if (this.voice) this.stopVoice(ctx, fade);
    // Carry on where it was, if we were only away for a little while.
    const loopLength = info.loopEnd - info.loopStart;
    let offset = 0;
    const last = this.positions.get(name);
    if (last && ctx.currentTime - last.at < RESUME_WITHIN) offset = last.offset;
    if (offset >= info.loopEnd) offset = info.loopStart + ((offset - info.loopStart) % loopLength);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = info.loopStart;
    source.loopEnd = info.loopEnd;
    const gain = ctx.createGain();
    const t = ctx.currentTime + 0.05;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(1, t + Math.max(0.3, fade * 0.8));
    source.connect(gain).connect(this.bus);
    source.start(t, offset);
    this.buffers.delete(name);
    this.buffers.set(name, buffer);
    this.voice = { name, source, gain, startedAt: t, offset };
  }

  stopVoice(ctx, fade) {
    const { name, source, gain, startedAt, offset } = this.voice;
    const info = MUSIC_TRACKS[name];
    // Remember where it got to (wrapped into the loop).
    let pos = offset + Math.max(0, ctx.currentTime - startedAt);
    if (pos >= info.loopEnd) pos = info.loopStart + ((pos - info.loopStart) % (info.loopEnd - info.loopStart));
    this.positions.set(name, { offset: pos, at: ctx.currentTime });
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    source.stop(t + fade + 0.05);
    this.voice = null;
  }
}
