#!/usr/bin/env python3
"""Build Bobert's background music: LilyPond score -> MIDI -> orchestral audio -> game-ready loop.

    music/.venv/bin/python music/tools/build.py            # every score in music/scores/
    music/.venv/bin/python music/tools/build.py cave sea   # just these tracks
    music/.venv/bin/python music/tools/build.py --list     # tracks and their settings

For each music/scores/<track>.ly this writes:
    music/build/<track>/<track>.pdf      the engraved score (for reading and reviewing)
    music/build/<track>/<track>.midi     one pass of the loop, straight from LilyPond
    music/build/<track>/<track>.wav      the mastered loop, 48 kHz (for listening locally)
    music/build/<track>/<track>.png      a spectrogram + loudness plot, to eyeball the mix
    public/music/<track>.m4a             what the game streams (AAC)
and refreshes src/core/musicTracks.js (loop points for the game).

How the loop is made seamless: the MIDI is played three times in a row, and the middle pass is cut
out with half a second of padding each side. Everything in that cut repeats exactly every loop
length (reverb tails from the previous pass included), so the game can loop it with
AudioBufferSourceNode.loopStart/loopEnd and even an encoder delay of a few ms can't cause a click.

Per-track settings are comment lines in the .ly file:
    %% @title  Crestview by Day      (shown in tools only)
    %% @room   hall | chamber | cave | dream | room       (which reverb)
    %% @wet    0.28                  (reverb mix, 0..1)
    %% @lufs   -17                   (target loudness)
    %% @gain   1.0                   (fluidsynth gain before mastering)
    %% @bright 0.0                   (-1 darker .. +1 brighter: a gentle high shelf)
    %% @humanize 1.0                 (0 = robotic, 1 = default timing/velocity looseness)
"""

import argparse
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
from pathlib import Path

import mido
import numpy as np
import pyloudnorm
import soundfile as sf
from pedalboard import Compressor, HighpassFilter, HighShelfFilter, LowShelfFilter, Pedalboard, PeakFilter
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
MUSIC = ROOT / 'music'
SCORES = MUSIC / 'scores'
BUILD = MUSIC / 'build'
PUBLIC = ROOT / 'public' / 'music'
MANIFEST = ROOT / 'src' / 'core' / 'musicTracks.js'
SOUNDFONT = Path(os.environ.get('SOUNDFONT', MUSIC / 'soundfonts' / 'GeneralUser-GS.sf2'))
RATE = 48000
PAD = 0.5  # seconds of music kept either side of the loop

DEFAULTS = {'title': '', 'room': 'hall', 'wet': 0.25, 'lufs': -17.0, 'gain': 0.6, 'bright': 0.0, 'humanize': 1.0}


def settings_for(ly: Path) -> dict:
    s = dict(DEFAULTS)
    s['title'] = ly.stem
    for line in ly.read_text().splitlines():
        m = re.match(r'\s*%%\s*@(\w+)\s+(.+?)\s*$', line)
        if m and m.group(1) in DEFAULTS:
            key, val = m.group(1), m.group(2)
            s[key] = val if isinstance(DEFAULTS[key], str) else float(val)
    return s


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        sys.stderr.write(r.stdout + r.stderr)
        raise SystemExit(f'failed: {" ".join(map(str, cmd))}')
    return r


# ---------------------------------------------------------------- MIDI: loop x3 + humanize

def absolute(track):
    t, out = 0, []
    for msg in track:
        t += msg.time
        out.append([t, msg])
    return out


# Programs whose notes sustain (strings, brass, winds, voices, pads, organ, accordion): these get
# CC11 swells, so a hairpin across a held note really swells instead of jumping at the next note.
SUSTAINED = set(range(40, 45)) | set(range(48, 64)) | set(range(64, 80)) | set(range(88, 96)) | set(range(16, 24)) | {109, 110}
DYNAMIC_DEPTH = 0.6  # how much CC11 follows the written dynamics on top of velocity (0 = not at all)


def expression(v):
    """CC11 for a note velocity: soft passages get quieter, not just a softer sample."""
    return int(max(24, min(127, round(127 * (max(v, 1) / 127) ** DYNAMIC_DEPTH))))


def add_swells(events, tpb, tempo):
    """events: [abs_tick, msg] of one LilyPond staff. Returns CC11 (expression) events: the level
    follows the dynamics, and a hairpin across a held note swells through it."""
    notes, starts, programs = [], {}, []
    for t, m in events:
        if m.type == 'program_change':
            programs.append((t, m.program))
        elif m.type == 'note_on' and m.velocity > 0:
            starts.setdefault(m.note, []).append((t, m.velocity, m.channel))
        elif m.type == 'note_off' or (m.type == 'note_on' and m.velocity == 0):
            if starts.get(m.note):
                t0, v, ch = starts[m.note].pop(0)
                notes.append((t0, t, v, ch))
    if not notes or notes[0][3] == 9:
        return []

    def program_at(t):
        p = 0
        for pt, pr in programs:
            if pt <= t:
                p = pr
        return p

    groups = {}
    for t0, t1, v, ch in notes:
        g = groups.setdefault(t0, [0, 0, ch])
        g[0] = max(g[0], v)
        g[1] = max(g[1], t1)
    times = sorted(groups)
    ticks_per_sec = tpb * 1e6 / tempo
    out = []
    for i, t in enumerate(times):
        v, end, ch = groups[t]
        level = expression(v)
        out.append((t, mido.Message('control_change', channel=ch, control=11, value=level)))
        if i + 1 >= len(times) or program_at(t) not in SUSTAINED:
            continue
        t_next = times[i + 1]
        target = expression(groups[t_next][0])
        held = end >= t_next - tpb // 8
        if held and (t_next - t) >= 0.5 * ticks_per_sec and abs(target - level) >= 3:
            steps = max(2, int((t_next - t) / (tpb / 8)))
            for k in range(1, steps):
                frac = k / steps
                # Ease in, so a crescendo blooms towards the end like a real one.
                shaped = frac ** 1.6 if target > level else frac ** 0.8
                val = int(round(level + (target - level) * shaped))
                out.append((t + (t_next - t) * frac, mido.Message('control_change', channel=ch, control=11, value=val)))
    return out


def assign_channels(mid) -> dict:
    """LilyPond hands out only 14 pitched channels when there's a drum staff (it skips 9 and 10) and
    then wraps around, so two staves can end up sharing a channel. Give every pitched staff its own
    channel (0-8, 10-15), keeping voices of one staff (same channel, sound and pan) together."""
    free = [c for c in range(16) if c != 9]
    mapping, seen = {}, {}
    for ti, tr in enumerate(mid.tracks):
        chans = {m.channel for m in tr if hasattr(m, 'channel')}
        if not chans or chans == {9}:
            continue
        prog = next((m.program for m in tr if m.type == 'program_change'), None)
        pan = next((m.value for m in tr if m.type == 'control_change' and m.control == 10), None)
        key = (min(chans), prog, pan)
        if key not in seen:
            if not free:
                raise SystemExit('more than 15 pitched staves: merge some parts')
            seen[key] = free.pop(0)
        mapping[ti] = seen[key]
    return mapping


def loop_midi(src: Path, dst: Path, humanize: float, seed: int) -> tuple[float, float]:
    """Writes the MIDI played three times, a little humanized. Returns (loop seconds, bpm)."""
    mid = mido.MidiFile(src)
    tpb = mid.ticks_per_beat
    length = max(sum(m.time for m in tr) for tr in mid.tracks)  # ticks in one pass (LilyPond keeps trailing rests)
    tempos = sorted((t, m.tempo) for tr in mid.tracks for t, m in absolute(tr) if m.type == 'set_tempo')
    if not tempos or tempos[0][0] > 0:
        tempos.insert(0, (0, 500000))

    def seconds(tick):
        s, last_t, last_tempo = 0.0, 0, tempos[0][1]
        for t, tempo in tempos:
            if t >= tick:
                break
            s += (t - last_t) * last_tempo / tpb / 1e6
            last_t, last_tempo = t, tempo
        return s + (tick - last_t) * last_tempo / tpb / 1e6

    # fluidsynth plays MIDI events on 64-sample blocks. If a pass isn't a whole number of blocks
    # long, each pass rounds its notes differently (~1 ms) and the loop isn't exactly periodic. So
    # nudge a single tempo (by well under 0.01%) until one pass is a whole number of blocks.
    retempo = None
    if len({tp for _, tp in tempos}) == 1:
        beats = length / tpb
        base = tempos[0][1]
        for d in range(0, 5000):
            for cand in (base + d, base - d):
                blocks = beats * cand * 1e-6 * RATE / 64
                if abs(blocks - round(blocks)) < 1e-6:
                    retempo = cand
                    break
            if retempo:
                break
        if retempo:
            tempos = [(0, retempo)]
    loop_seconds = seconds(length)
    bpm = 60e6 / tempos[0][1]
    ms_to_ticks = tpb * 1e3 / tempos[0][1]  # ticks per millisecond at the opening tempo

    rng = random.Random(seed)
    out = mido.MidiFile(type=1, ticks_per_beat=tpb)
    channels = assign_channels(mid)
    for ti, tr in enumerate(mid.tracks):
        events = [[t, m.copy(channel=channels[ti]) if hasattr(m, 'channel') and ti in channels else m] for t, m in absolute(tr)]
        if retempo:
            events = [[t, m.copy(tempo=retempo) if m.type == 'set_tempo' else m] for t, m in events]
        body = [(t, m) for t, m in events if m.type != 'end_of_track']
        body += add_swells(body, tpb, tempos[0][1])
        body.sort(key=lambda e: e[0])
        is_setup = [t == 0 and (m.is_meta or m.type in ('program_change', 'control_change')) for t, m in body]
        setup = [e for e, flag in zip(body, is_setup) if flag]
        notes = [e for e, flag in zip(body, is_setup) if not flag]
        is_drums = any(getattr(m, 'channel', -1) == 9 for _, m in body)

        # One timing and velocity nudge per note, the same in every pass, so the loop is exactly
        # periodic (pass 1 -> 2 sounds the same as pass 2 -> 3).
        nudges, open_notes = {}, {}
        for i, (t, m) in enumerate(notes):
            if m.type == 'note_on' and m.velocity > 0:
                jitter = rng.gauss(0, (4 if is_drums else 7) * humanize) * ms_to_ticks
                if t % tpb == 0:
                    jitter *= 0.5  # downbeats stay tighter so the ensemble locks together
                jitter = max(-25 * ms_to_ticks, min(25 * ms_to_ticks, jitter))
                vel = max(1, min(127, int(round(m.velocity + rng.gauss(0, 5 * humanize)))))
                nudges[i] = (jitter, vel)
                open_notes.setdefault((m.channel, m.note), []).append(jitter)
            elif m.type == 'note_off' or (m.type == 'note_on' and m.velocity == 0):
                stack = open_notes.get((m.channel, m.note))
                # Ends land a touch late, so legato lines overlap instead of gapping.
                nudges[i] = ((stack.pop(0) if stack else 0) + (0 if is_drums else 6 * ms_to_ticks), None)

        new = [(t, m) for t, m in setup]
        for rep in range(3):
            offset = rep * length
            if rep > 0:
                # Each pass starts like the first: opening sounds, controllers and tempo again.
                new += [(offset, m) for t, m in setup if not m.is_meta or m.type == 'set_tempo']
            for i, (t, m) in enumerate(notes):
                if m.is_meta and rep > 0 and t == 0:
                    continue
                if i in nudges:
                    jitter, vel = nudges[i]
                    new.append((max(0, t + offset + jitter), m.copy(velocity=vel) if vel is not None else m))
                else:
                    new.append((t + offset, m))

        def is_off(m):
            return m.type == 'note_off' or (m.type == 'note_on' and m.velocity == 0)

        # Note-offs before note-ons at the same tick, so a repeated note isn't cut off.
        new.sort(key=lambda e: (e[0], 0 if e[1].is_meta else (1 if is_off(e[1]) else 2)))
        # A late note-off must never land after the next attack of the same pitch (it would cut it).
        next_on = {}
        for k in range(len(new) - 1, -1, -1):
            t, m = new[k]
            if m.type == 'note_on' and m.velocity > 0:
                next_on[(m.channel, m.note)] = t
            elif is_off(m):
                limit = next_on.get((m.channel, m.note))
                if limit is not None and t >= limit:
                    new[k] = (limit - 1, m)
        new.sort(key=lambda e: (e[0], 0 if e[1].is_meta else (1 if is_off(e[1]) else 2)))
        track = mido.MidiTrack()
        last = 0
        for t, m in new:
            t = int(round(t))
            track.append(m.copy(time=max(0, t - last)))
            last = max(last, t)
        track.append(mido.MetaMessage('end_of_track', time=max(0, 3 * length - last)))
        out.tracks.append(track)
    out.save(dst)
    return loop_seconds, bpm


# ---------------------------------------------------------------- reverb impulse responses

ROOMS = {
    # rt60 (s) per band: low, low-mid, high-mid, high; pre-delay (s); early reflection density
    'hall': {'rt': (2.6, 2.3, 1.7, 1.0), 'pre': 0.024, 'early': 14},
    'chamber': {'rt': (1.5, 1.3, 1.0, 0.6), 'pre': 0.012, 'early': 18},
    'room': {'rt': (0.9, 0.8, 0.6, 0.35), 'pre': 0.006, 'early': 22},
    'cave': {'rt': (4.2, 3.8, 2.6, 1.2), 'pre': 0.045, 'early': 9},
    'dream': {'rt': (5.5, 5.0, 4.2, 3.0), 'pre': 0.03, 'early': 6},
}
BANDS = [(20, 250), (250, 1500), (1500, 6000), (6000, 20000)]


def impulse(room: str, seed: int = 3) -> np.ndarray:
    p = ROOMS[room]
    rng = np.random.default_rng(seed)
    n = int(RATE * (max(p['rt']) + 0.3))
    t = np.arange(n) / RATE
    ir = np.zeros((n, 2))
    for ch in range(2):
        tail = np.zeros(n)
        for (lo, hi), rt in zip(BANDS, p['rt']):
            noise = rng.standard_normal(n)
            sos = signal.butter(4, [lo, min(hi, RATE / 2 - 100)], btype='band', fs=RATE, output='sos')
            band = signal.sosfilt(sos, noise)
            tail += band * np.exp(-6.91 * t / rt)  # -60 dB at rt
        # Fade the diffuse tail in, so the early reflections speak first.
        tail *= np.clip((t - p['pre']) / 0.06, 0, 1)
        er = np.zeros(n)
        for _ in range(p['early']):
            d = p['pre'] + rng.uniform(0.002, 0.07)
            er[int(d * RATE)] += rng.uniform(0.25, 0.8) * rng.choice([-1, 1]) * math.exp(-d * 18)
        ir[:, ch] = tail / (np.sqrt(np.sum(tail ** 2)) + 1e-9) + 0.6 * er
    return ir / np.max(np.abs(ir))


def reverb(dry: np.ndarray, room: str, wet: float, send: np.ndarray | None = None) -> np.ndarray:
    """Mixes the hall into the dry orchestra. `send` is what goes into the hall (each section at its
    own depth, see render_stems); without it, the whole orchestra goes in equally."""
    if send is None:
        send = dry
    ir = impulse(room)
    out = np.zeros((send.shape[0] + ir.shape[0] - 1, 2))
    for ch in range(2):
        # Mostly matched channels, a little crossfeed for width.
        out[:, ch] += signal.fftconvolve(send[:, ch], ir[:, ch])
        out[:, ch] += 0.35 * signal.fftconvolve(send[:, 1 - ch], ir[:, 1 - ch])
    out = out[: send.shape[0]]
    # Keep the reverb out of the low end so the bass stays clear.
    out = signal.sosfilt(signal.butter(2, 180, btype='high', fs=RATE, output='sos'), out, axis=0)
    rms_send = np.sqrt(np.mean(send ** 2)) + 1e-9
    rms_wet = np.sqrt(np.mean(out ** 2)) + 1e-9
    out *= rms_send / rms_wet
    return dry * (1 - wet * 0.5) + out * wet


# ---------------------------------------------------------------- staging: each section at its own depth

# How far back each section sits on the stage: its send to the hall, relative to the strings, and
# a touch of EQ (distance softens the top; voices and pads don't need low end).
STAGE = {
    'strings': {'send': 1.0, 'eq': [HighShelfFilter(cutoff_frequency_hz=8000, gain_db=-0.5)]},
    'keys': {'send': 1.05, 'eq': []},
    'winds': {'send': 1.2, 'eq': [HighShelfFilter(cutoff_frequency_hz=7000, gain_db=-0.8)]},
    'brass': {'send': 1.35, 'eq': [HighShelfFilter(cutoff_frequency_hz=5000, gain_db=-1.5), PeakFilter(cutoff_frequency_hz=250, gain_db=0.8, q=0.8)]},
    'voices': {'send': 1.5, 'eq': [HighpassFilter(cutoff_frequency_hz=110)]},
    'percussion': {'send': 1.1, 'eq': []},
    'bass': {'send': 0.45, 'eq': []},
}


def section(program: int | None, drums: bool) -> str:
    if drums or program in (47, 116, 117, 118, 115):
        return 'percussion'
    if program is None:
        return 'keys'
    if 32 <= program <= 39 or program in (43, 58):
        return 'bass'
    if 40 <= program <= 51 and program not in (45, 46):
        return 'strings'
    if program == 45:  # pizzicato: close and dry-ish like the strings
        return 'strings'
    if 56 <= program <= 63:
        return 'brass'
    if 64 <= program <= 79 or program in (109, 110, 111):
        return 'winds'
    if 52 <= program <= 55 or 88 <= program <= 95:
        return 'voices'
    return 'keys'


def render_stems(looped: Path, out: Path, gain: float) -> tuple[np.ndarray, np.ndarray]:
    """Renders every staff on its own (in parallel), staged at its section's depth. Returns the dry
    mix and the reverb send."""
    from concurrent.futures import ThreadPoolExecutor
    mid = mido.MidiFile(looped)
    # fluidsynth stops rendering at a file's last event, so a staff that falls silent early would
    # lose its ring-out (and the third pass would differ from the second). Every stem gets a silent
    # controller at the end of the whole piece, plus two beats for the tails.
    end = max(sum(m.time for m in tr) for tr in mid.tracks) + 2 * mid.ticks_per_beat
    jobs = []
    for i, tr in enumerate(mid.tracks[1:], start=1):
        if not any(m.type == 'note_on' for m in tr):
            continue
        program = next((m.program for m in tr if m.type == 'program_change'), None)
        drums = any(getattr(m, 'channel', -1) == 9 for m in tr)
        channel = next(m.channel for m in tr if m.type == 'note_on')
        events = [m for m in tr if m.type != 'end_of_track']
        at = sum(m.time for m in events)
        tr = mido.MidiTrack(events + [mido.Message('control_change', channel=channel, control=110, value=0, time=end - at),
                                      mido.MetaMessage('end_of_track', time=0)])
        stem = mido.MidiFile(type=1, ticks_per_beat=mid.ticks_per_beat)
        stem.tracks.append(mid.tracks[0])
        stem.tracks.append(tr)
        path = out / f'stem{i}.mid'
        stem.save(path)
        jobs.append((path, section(program, drums)))

    def render(job):
        path, _ = job
        wav = path.with_suffix('.wav')
        run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-r', str(RATE), '-g', str(gain),
             '-o', 'synth.polyphony=256', '-F', str(wav), str(SOUNDFONT), str(path)])
        audio, rate = sf.read(wav, always_2d=True)
        assert rate == RATE
        path.unlink()
        wav.unlink()
        return audio

    with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as pool:
        stems = list(pool.map(render, jobs))
    length = max(a.shape[0] for a in stems)
    dry = np.zeros((length, 2))
    send = np.zeros((length, 2))
    for audio, (_, sect) in zip(stems, jobs):
        stage = STAGE[sect]
        if stage['eq']:
            audio = Pedalboard(stage['eq'])(audio.T.astype(np.float32), RATE).T
        dry[: audio.shape[0]] += audio
        send[: audio.shape[0]] += audio * stage['send']
    return dry, send


# ---------------------------------------------------------------- mastering

def master(audio: np.ndarray, s: dict) -> np.ndarray:
    bright = s['bright']
    board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=32),
        LowShelfFilter(cutoff_frequency_hz=120, gain_db=1.0),
        PeakFilter(cutoff_frequency_hz=320, gain_db=-1.5, q=0.9),  # take the GM boxiness out
        PeakFilter(cutoff_frequency_hz=3200, gain_db=0.8 + bright, q=0.8),
        HighShelfFilter(cutoff_frequency_hz=9000, gain_db=1.0 + 2.0 * bright),
        Compressor(threshold_db=-18, ratio=1.4, attack_ms=40, release_ms=300),
    ])
    out = board(audio.T.astype(np.float32), RATE).T
    meter = pyloudnorm.Meter(RATE)
    loud = meter.integrated_loudness(out)
    out = pyloudnorm.normalize.loudness(out, loud, s['lufs'])
    return limit(out, ceiling_db=-1.0)


def limit(audio: np.ndarray, ceiling_db: float, look_ms: float = 4.0, release_ms: float = 80.0) -> np.ndarray:
    """A look-ahead peak limiter that only ever turns things down (pedalboard's Limiter adds make-up gain)."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    ceiling = 10 ** (ceiling_db / 20)
    peak = np.max(np.abs(audio), axis=1)
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    look = max(1, int(RATE * look_ms / 1000))
    held = minimum_filter1d(need, size=2 * look + 1, mode='nearest')
    smooth = uniform_filter1d(held, size=look, mode='nearest')
    # Release: let the gain come back up slowly.
    alpha = math.exp(-1 / (RATE * release_ms / 1000))
    gain = signal.lfilter([1 - alpha], [1, -alpha], smooth - 1.0) + 1.0
    gain = np.minimum(gain, smooth)
    return audio * gain[:, None]


def plot(audio: np.ndarray, png: Path, title: str, loop_start: float, loop_end: float):
    try:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
    except ImportError:
        return
    mono = audio.mean(axis=1)
    fig, (a, b) = plt.subplots(2, 1, figsize=(14, 6), sharex=True, gridspec_kw={'height_ratios': [3, 1]})
    a.specgram(mono, NFFT=4096, Fs=RATE, noverlap=2048, cmap='magma', vmin=-120)
    a.set_ylim(0, 8000)
    a.set_ylabel('Hz')
    a.set_title(title)
    win = RATE // 2
    rms = [20 * np.log10(np.sqrt(np.mean(mono[i:i + win] ** 2)) + 1e-9) for i in range(0, len(mono) - win, win // 2)]
    b.plot(np.arange(len(rms)) * 0.25 + 0.25, rms)
    b.set_ylabel('dB RMS')
    b.set_ylim(-50, 0)
    for x in (loop_start, loop_end):
        a.axvline(x, color='cyan', lw=0.8)
        b.axvline(x, color='cyan', lw=0.8)
    fig.tight_layout()
    fig.savefig(png, dpi=80)
    plt.close(fig)


# ---------------------------------------------------------------- one track

def build(name: str) -> dict:
    ly = SCORES / f'{name}.ly'
    s = settings_for(ly)
    out = BUILD / name
    out.mkdir(parents=True, exist_ok=True)
    run(['lilypond', '-s', '-dno-point-and-click', '-o', str(out / name), str(ly)], cwd=SCORES)
    midi = out / f'{name}.midi'
    if not midi.exists():
        raise SystemExit(f'{name}: LilyPond made no MIDI (does the score have a \\midi block?)')

    looped = out / f'{name}-x3.mid'
    loop_seconds, bpm = loop_midi(midi, looped, s['humanize'], seed=sum(map(ord, name)))
    dry, send = render_stems(looped, out, s['gain'])
    wet = reverb(dry, s['room'], s['wet'], send=send)
    mastered = master(wet, s)

    # The middle pass, with padding: [loop start - PAD, loop end + PAD].
    a = int(round((loop_seconds - PAD) * RATE))
    b = int(round((2 * loop_seconds + PAD) * RATE))
    cut = mastered[a:b]
    loop_start, loop_end = PAD, PAD + loop_seconds

    wav = out / f'{name}.wav'
    sf.write(wav, cut, RATE, subtype='PCM_16')
    # A listening copy that plays the loop twice, to hear the seam.
    seam = np.concatenate([cut[: int(loop_end * RATE)], cut[int(loop_start * RATE): int(loop_end * RATE)]])
    sf.write(out / f'{name}-twice.wav', seam, RATE, subtype='PCM_16')

    PUBLIC.mkdir(parents=True, exist_ok=True)
    m4a = PUBLIC / f'{name}.m4a'
    codec = ['-c:a', 'aac_at', '-b:a', '112k'] if 'aac_at' in run(['ffmpeg', '-hide_banner', '-encoders']).stdout else ['-c:a', 'aac', '-b:a', '128k']
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), *codec, '-movflags', '+faststart', str(m4a)])

    meter = pyloudnorm.Meter(RATE)
    stats = {
        'lufs': round(float(meter.integrated_loudness(cut)), 1),
        'peak_db': round(float(20 * np.log10(np.max(np.abs(cut)) + 1e-9)), 2),
        'seconds': round(loop_seconds, 2),
        'kb': m4a.stat().st_size // 1024,
    }
    plot(cut, out / f'{name}.png', f"{name} ({s['title']})  {stats}", loop_start, loop_end)
    looped.unlink(missing_ok=True)
    print(f"{name:16s} {loop_seconds:6.1f}s  {bpm:5.0f} bpm  {stats['lufs']:6.1f} LUFS  peak {stats['peak_db']:5.1f} dB  {stats['kb']:5d} KB  [{s['room']} {s['wet']}]")
    return {'title': s['title'], 'url': f'music/{name}.m4a', 'loopStart': round(loop_start, 4), 'loopEnd': round(loop_end, 6), 'bpm': round(bpm, 2)}


def write_manifest():
    tracks = {}
    for ly in sorted(SCORES.glob('*.ly')):
        meta = BUILD / ly.stem / 'loop.json'
        if meta.exists():
            tracks[ly.stem] = json.loads(meta.read_text())
    body = json.dumps(tracks, indent=2)
    MANIFEST.write_text(
        '// Generated by music/tools/build.py from the LilyPond scores in music/scores/. Do not edit by hand.\n'
        '// Each track is a seamless loop: play from 0, loop between loopStart and loopEnd (seconds).\n'
        f'export const MUSIC_TRACKS = {body};\n'
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('tracks', nargs='*')
    ap.add_argument('--list', action='store_true')
    args = ap.parse_args()
    if not shutil.which('lilypond') or not shutil.which('fluidsynth') or not shutil.which('ffmpeg'):
        raise SystemExit('needs lilypond, fluidsynth and ffmpeg (brew install lilypond fluid-synth ffmpeg)')
    if not SOUNDFONT.exists():
        raise SystemExit(f'missing soundfont {SOUNDFONT} (see music/README.md)')
    names = args.tracks or [p.stem for p in sorted(SCORES.glob('*.ly'))]
    if args.list:
        for n in names:
            print(n, settings_for(SCORES / f'{n}.ly'))
        return
    for n in names:
        info = build(n)
        (BUILD / n / 'loop.json').write_text(json.dumps(info))
    write_manifest()


if __name__ == '__main__':
    main()
