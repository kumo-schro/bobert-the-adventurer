#!/usr/bin/env python3
"""Checks that each built loop is seamless. The game plays up to loopEnd and jumps back to loopStart,
so what follows loopStart must be the natural continuation of what comes before loopEnd. The music
after loopStart was rendered following the music before loopStart, so the loop is seamless when the
music leading into loopStart matches the music leading into loopEnd. That lead-in mismatch is the
verdict, in dB below the music.

The mismatch just after the two points is printed too, for information only. A synth can place an
attack a few samples differently in the third pass, but the game never plays past loopEnd, so it
can't be heard."""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf

BUILD = Path(__file__).resolve().parents[1] / 'build'


def mismatch(x, y):
    return 20 * np.log10((np.sqrt(np.mean((x - y) ** 2)) + 1e-12) / (np.sqrt(np.mean(x ** 2)) + 1e-12))


names = sys.argv[1:] or sorted(p.name for p in BUILD.iterdir() if (p / 'loop.json').exists())
for n in names:
    info = json.loads((BUILD / n / 'loop.json').read_text())
    a, r = sf.read(BUILD / n / f'{n}.wav', always_2d=True)
    s, e = int(round(info['loopStart'] * r)), int(round(info['loopEnd'] * r))
    w = min(s, int(0.5 * r))
    lead = mismatch(a[s - w:s], a[e - w:e])
    after = mismatch(a[s:s + w], a[e:e + w])
    print(f'{n:14s} seam lead-in mismatch {lead:7.1f} dB  ({"ok" if lead < -40 else "AUDIBLE"})   after: {after:6.1f} dB')
