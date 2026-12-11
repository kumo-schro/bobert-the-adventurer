#!/usr/bin/env python3
"""Mix balance report: renders every staff of a track on its own and prints how loud each one is
in every 4-bar window (dB, relative to the loudest staff in that window). Use it to check that
the melody sits on top and nothing important is buried.

    music/.venv/bin/python music/tools/stems.py title [--bars 4]
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

import warnings

import mido
import pyloudnorm
import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
import build  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('track')
    ap.add_argument('--bars', type=int, default=4)
    args = ap.parse_args()
    out = build.BUILD / args.track
    src = out / f'{args.track}.midi'
    if not src.exists():
        raise SystemExit(f'build {args.track} first')
    mid = mido.MidiFile(src)
    ts = next((m for tr in mid.tracks for m in tr if m.type == 'time_signature'), None)
    bar_beats = (ts.numerator * 4 / ts.denominator) if ts else 4
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        x3 = tmp / 'x3.mid'
        loop_seconds, bpm = build.loop_midi(src, x3, 1.0, seed=sum(map(ord, args.track)))
        full = mido.MidiFile(x3)
        sec_per_bar = bar_beats * 60 / bpm
        win = args.bars * sec_per_bar
        rows = []
        for i, tr in enumerate(full.tracks):
            if not any(m.type == 'note_on' for m in tr):
                continue
            name = next((m.name for m in tr if m.type == 'instrument_name'), f'track {i}')
            solo = mido.MidiFile(type=1, ticks_per_beat=full.ticks_per_beat)
            solo.tracks.append(full.tracks[0])
            if i != 0:
                solo.tracks.append(tr)
            mf = tmp / f'{i}.mid'
            wav = tmp / f'{i}.wav'
            solo.save(mf)
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-r', str(build.RATE), '-g', '0.6',
                            '-F', str(wav), str(build.SOUNDFONT), str(mf)], check=True, capture_output=True)
            a, r = sf.read(wav, always_2d=True)
            a = a[int(loop_seconds * r): int(2 * loop_seconds * r)].mean(axis=1)  # the middle pass
            levels = []
            meter = pyloudnorm.Meter(r)  # perceived loudness (K-weighted), not raw RMS
            for k in range(int(np.ceil(loop_seconds / win))):
                seg = a[int(k * win * r): int((k + 1) * win * r)]
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore')
                    lufs = meter.integrated_loudness(seg) if len(seg) > r else -100
                levels.append(max(-100, lufs))
            rows.append((name, levels))
    n = max(len(l) for _, l in rows)
    loudest = [max(l[k] for _, l in rows if k < len(l)) for k in range(n)]
    print(f'{args.track}: loudness (LU) below the loudest staff, per {args.bars}-bar window (blank = silent)')
    print(f"{'bars':22s}" + ''.join(f'{k * args.bars + 1:>5d}' for k in range(n)))
    for name, levels in rows:
        cells = ''
        for k in range(n):
            d = levels[k] - loudest[k]
            cells += '     ' if levels[k] < -65 else f'{d:5.0f}'
        print(f'{name[:22]:22s}{cells}')


if __name__ == '__main__':
    main()
