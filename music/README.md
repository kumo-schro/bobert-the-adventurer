# Bobert's music

Every piece of background music is a LilyPond score in `music/scores/<track>.ly`. A build turns it
into an orchestral recording and a seamless loop the game streams:

```
LilyPond score ──lilypond──▶ MIDI (one pass of the loop)
      ──build.py──▶ played 3× in a row, gently humanized (timing ±7 ms, velocity ±5)
      ──fluidsynth + GeneralUser GS soundfont──▶ dry orchestra, 48 kHz
      ──convolution reverb (synthesized hall / chamber / cave / dream impulse)──▶
      ──EQ, glue compressor, loudness normalize (LUFS), peak limiter──▶
      ──middle pass cut out with 0.5 s padding──▶ public/music/<track>.m4a + src/core/musicTracks.js
```

## Setup (once)

```sh
brew install lilypond fluid-synth ffmpeg
python3 -m venv music/.venv
music/.venv/bin/pip install numpy scipy mido soundfile pedalboard pyloudnorm matplotlib
mkdir -p music/soundfonts
curl -fL -o music/soundfonts/GeneralUser-GS.sf2 https://github.com/mrbumpy409/GeneralUser-GS/raw/main/GeneralUser-GS.sf2
```

(`music/.venv`, `music/soundfonts` and `music/build` stay out of git.)

## Building

```sh
music/.venv/bin/python music/tools/build.py            # every track
music/.venv/bin/python music/tools/build.py cave       # one track
```

For each track, `music/build/<track>/` gets the engraved score (`.pdf`), the MIDI, the mastered
loop (`.wav`), `-twice.wav` (the loop played twice, to listen for the seam: `afplay` it) and a
spectrogram with a loudness curve (`.png`, the cyan lines are the loop points).

Two checking tools, since balance and seams are easier to measure than to hear in a game:

```sh
music/.venv/bin/python music/tools/seam.py               # every loop: the music leading into loopStart must match loopEnd
music/.venv/bin/python music/tools/stems.py title --bars 2   # each staff solo, LU below the loudest, per 2 bars
```

Use `stems.py` to check that the melody leads: if an accompaniment staff sits at 0 while the tune
is a few LU down, thin or soften the accompaniment. Reviews of the scores are in `music/reviews/`.

Per-track mix settings are `%% @key value` comment lines at the top of the score: `@title`,
`@room` (hall, chamber, room, cave, dream), `@wet` (reverb, 0–1), `@lufs` (loudness, about -17),
`@gain`, `@bright` (-1 darker … +1 brighter), `@humanize` (0–1.5).

## Writing a score

Start from an existing score. The shape of every file:

```lilypond
%% @title  Crestview by Day
%% @room   hall
%% @wet    0.25
\include "../lib/orchestra.ily"

flute = { ... }   % one variable per instrument, written in \fixed c' { } or absolute pitches
...
music = <<
  \new Staff \with \flute { \tempo 4 = 100 \key f \major \time 4/4 \fluteI }
  \new Staff \with \violinsI { ... }
  ...
>>
\score { \music \layout { } }                              % the PDF
\score { \articulate \unfoldRepeats \music \midi { } }     % the audio
```

`music/lib/orchestra.ily` has every instrument (`\violinsI`, `\cellos`, `\horns`, `\harp`,
`\celesta`, `\timpani`, `\percussion`, …), with its General MIDI sound, a stereo seat and a
balanced level. At most 15 pitched staves per score (one MIDI channel each), plus percussion.

### Rules for every track

- **It loops forever.** The last bar must lead back into bar 1 (end on a dominant, a pickup, or a
  held chord that resolves into the downbeat). Don't end with a big final cadence and a fermata.
  No tempo ritardando at the end (a `\tempo` change is fine mid-piece, but the loop restarts at
  the opening tempo). Keep the meter's bars complete: the loop length is the score's length.
- **Length:** 60–120 seconds of music per loop. A listener should hear at least two contrasting
  sections (A and B) so it doesn't feel like a 4-bar loop.
- **It's background music.** Kids play for hours: memorable, but not tiring. Leave room (dynamics
  mostly p–mf in exploration tracks; f–ff only in boss music and big moments). Vary the texture
  every 4–8 bars: who has the melody, how many instruments play, register.
- **Not 8-bit.** Think film and modern game orchestra: real voice leading in the strings, inner
  voices that move, countermelodies, a bass line that walks between chord tones, harp and
  celesta colour, horn swells, timpani rolls on structural downbeats, suspended cymbal swells into
  new sections. Avoid block chords hammered on every beat and melody doubled at the unison by
  everyone.
- **Expressive markings matter**, because they become the performance: dynamics on every entry,
  hairpins on long notes and phrases, `-.` staccato, `--` tenuto, `->` accents, slurs `( )`,
  `\trill`, and rolls `c2:32` (timpani, cymbals). For string tremolo use `\tremOn c''1 \tremOff`
  (the real tremolo-strings sound) rather than `:32`, which plays choppy repeated notes. Hairpins
  across held notes in strings, winds, brass and voices become real swells (the build adds CC11
  expression curves), so `c1\< d1\f` swells through the first note.
- **Original melodies.** Take *style* from the references below, never their tunes.

### Inspirations

- **John Williams**: the leitmotif (a theme that comes back in many guises), heroic horn and
  trumpet melodies built on rising fifths and fourths, lush divided strings, bright woodwind
  runs, modal mixture (♭VI and ♭VII chords in a major key, e.g. B♭ and C in D major), celesta
  magic, march rhythms, swelling suspensions.
- **Stardew Valley** (Eric Barone): cozy, warm, pastoral; acoustic textures (plucked strings,
  flute, clarinet, light piano), gentle syncopation, added-ninth and major-seventh chords,
  folk-like singable tunes, seasons and times of day each with their own colour.
- **Hollow Knight** (Christopher Larkin): melancholy chamber writing, solo cello or viola and
  piano, sparse and lonely, minor modes with a raised sixth (Dorian), slow ostinatos, harp and
  piano arpeggios, ghostly choir, big dynamic swells, silence used as an instrument.

## Leitmotifs (quote them)

**Bobert's Theme**, the hero's leitmotif: a rising fifth, then a dotted fall that turns back up.
In D major (the title music):

```lilypond
\fixed c' { \key d \major \time 4/4  d2 a2 | g4. fis8 e4 fis4 | d2 b,2 | a,1 }
%            "Bo - bert,   the ad-ven-tur-er,    far from home"
```

Its answering phrase climbs instead of falling: `d2 a2 | b4. a8 g4 b4 | a2 d'2 | cis'1`.
Use the motif in other tracks: slow and minor in the cave (`d2 a2 | g4. f8 e4 f4`), as a waltz
in the dream, on a solo horn far away at sea, just the rising fifth as a challenge in the boss
music, and complete again against King Stuart. One quote per track is plenty, and many tracks
(the island wilds, for one) are better without it: it should feel like a wink, not a medley.

**The Tulane Fanfare**, King Stuart's kingdom: pompous, dotted, ceremonial. In E♭ major:

```lilypond
\fixed c' { \key es \major \time 4/4  bes,4 es8. f16 g4 bes4 | as8. g16 f8. es16 f2 }
```

Grand in Tulane, distorted (minor, low brass, over a pounding ostinato) in the King Stuart fight.

## The tracks

| Track | Where it plays | Style |
|---|---|---|
| `title` | Title screen, the ending | Bobert's Theme, full orchestra: a horn call, the theme, a lyrical B section, tutti return |
| `tulane` | Tulane Kingdom, the intro | Regal court music: the Tulane Fanfare, brass, harpsichord, strings; proud but a little pompous |
| `village_day` | Crestview, Willowby, the home island in the day | Stardew warmth: pizzicato, guitar, flute and clarinet, a folk tune |
| `village_night` | Any island at night | A nocturne: piano, harp, solo cello, soft strings, celesta stars |
| `island` | The wilds (forest, meadows, mountains, little islands, tower island) | Open-air adventure: strings and horns, a striding, hopeful theme |
| `cave` | The mountain cave, Keegan's cellar, Charibdis's cave | Hollow Knight: sparse piano and solo cello, low drones, drips (harp harmonics, celesta) |
| `sea` | Sailing and swimming on the open sea | Rolling 6/8, swelling strings, horn calls across the waves, an adventurous lilt |
| `deep` | Underwater and the Deep | Weightless and strange: harp, celesta, voices, slow pads, whole-tone shimmer |
| `jungle` | The jungle island | Marimba and hand drums ostinato, pan flute, mysterious and lush, wooden textures |
| `fire` | The fire island | Volcanic menace: low brass, taiko and timpani, driving string ostinato, Phrygian colour |
| `dream` | The dream dimension | Floating 3/4: celesta, harp, choir, Lydian shimmer, Bobert's Theme as a waltz |
| `amberfall` | Amberfall (the Hall of Paths and its three villages) | Golden autumn: fiddle and oboe, Celtic lilt, warm and nostalgic |
| `boss` | Every other boss fight | Driving battle: string ostinato, brass stabs, timpani, choir, Bobert's rising fifth as a challenge |
| `boss_charibdis` | Charibdis | A creeping low-string figure (D–F–B–G) that tightens like a predator closing in, then bites |
| `boss_viniac` | The Viniac | Kaiju-film weight: loud, staccato low brass and strings, stomping drums, marimba in the quiet part |
| `boss_thomage` | Thomage, the Nightmare Mage | Fast spinning sixteenths over slow, legato dream bass sinking by half steps |
| `boss_velizar` | Velizar the Dragon | Intense: nonstop sixteenths, the dragon's theme (Bobert's Theme upside down) on brass |
| `king` | The King Stuart fight | Final battle: the Tulane Fanfare made menacing, against Bobert's Theme |
