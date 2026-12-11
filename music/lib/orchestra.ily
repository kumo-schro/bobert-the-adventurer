\version "2.24.0"
\include "articulate.ly"

% Bobert's orchestra: one \with block per instrument, each with its General MIDI sound, a seat on
% the stage (stereo pan, -1 left .. +1 right) and a level (midiMaximumVolume, 0..1, so that an
% ff in every section comes out balanced). Use them as:   \new Staff \with \violinsI { ... }
%
% LilyPond gives every Staff its own MIDI channel, and there are 15 (plus drums), so use at most
% 15 pitched staves in a score. Dynamics (\pp .. \ff) and hairpins (\< \>) set the velocity,
% articulations (-. -- -> trills) are played by articulate.ly.

\paper {
  #(set-paper-size "a4")
  indent = 18\mm
  short-indent = 8\mm
}
\header { tagline = ##f }

% ---------------------------------------------------------------- strings
violinsI = \with { instrumentName = "Violins I" shortInstrumentName = "Vn.I" midiInstrument = "string ensemble 1" midiPanPosition = #-0.55 midiMinimumVolume = #0.18 midiMaximumVolume = #0.85 }
violinsII = \with { instrumentName = "Violins II" shortInstrumentName = "Vn.II" midiInstrument = "string ensemble 1" midiPanPosition = #-0.25 midiMinimumVolume = #0.18 midiMaximumVolume = #0.78 }
violas = \with { instrumentName = "Violas" shortInstrumentName = "Va." midiInstrument = "string ensemble 1" midiPanPosition = #0.15 midiMinimumVolume = #0.18 midiMaximumVolume = #0.75 \clef alto }
cellos = \with { instrumentName = "Cellos" shortInstrumentName = "Vc." midiInstrument = "string ensemble 1" midiPanPosition = #0.4 midiMinimumVolume = #0.2 midiMaximumVolume = #0.85 \clef bass }
basses = \with { instrumentName = "Basses" shortInstrumentName = "Cb." midiInstrument = "contrabass" midiPanPosition = #0.55 midiMinimumVolume = #0.2 midiMaximumVolume = #0.85 \clef bass }
% Slow-attack strings: for soft pads and long swells.
stringsSoft = \with { instrumentName = "Strings" shortInstrumentName = "Str." midiInstrument = "string ensemble 2" midiPanPosition = #0.0 midiMinimumVolume = #0.15 midiMaximumVolume = #0.7 }
pizz = \with { instrumentName = "Pizz." shortInstrumentName = "Pz." midiInstrument = "pizzicato strings" midiPanPosition = #-0.3 midiMinimumVolume = #0.3 midiMaximumVolume = #0.95 }
soloViolin = \with { instrumentName = "Solo Violin" shortInstrumentName = "Vn." midiInstrument = "violin" midiPanPosition = #-0.35 midiMinimumVolume = #0.2 midiMaximumVolume = #0.8 }
soloCello = \with { instrumentName = "Solo Cello" shortInstrumentName = "Vc." midiInstrument = "cello" midiPanPosition = #0.3 midiMinimumVolume = #0.15 midiMaximumVolume = #0.75 \clef bass }
fiddle = \with { instrumentName = "Fiddle" shortInstrumentName = "Fd." midiInstrument = "fiddle" midiPanPosition = #-0.2 midiMinimumVolume = #0.2 midiMaximumVolume = #0.75 }

% ---------------------------------------------------------------- woodwinds
piccolo = \with { instrumentName = "Piccolo" shortInstrumentName = "Picc." midiInstrument = "piccolo" midiPanPosition = #-0.05 midiMinimumVolume = #0.15 midiMaximumVolume = #0.6 }
flute = \with { instrumentName = "Flute" shortInstrumentName = "Fl." midiInstrument = "flute" midiPanPosition = #-0.12 midiMinimumVolume = #0.2 midiMaximumVolume = #0.78 }
oboe = \with { instrumentName = "Oboe" shortInstrumentName = "Ob." midiInstrument = "oboe" midiPanPosition = #0.1 midiMinimumVolume = #0.2 midiMaximumVolume = #0.72 }
englishHorn = \with { instrumentName = "English Horn" shortInstrumentName = "E.H." midiInstrument = "english horn" midiPanPosition = #0.12 midiMinimumVolume = #0.2 midiMaximumVolume = #0.72 }
clarinet = \with { instrumentName = "Clarinet" shortInstrumentName = "Cl." midiInstrument = "clarinet" midiPanPosition = #-0.18 midiMinimumVolume = #0.2 midiMaximumVolume = #0.75 }
bassoon = \with { instrumentName = "Bassoon" shortInstrumentName = "Bn." midiInstrument = "bassoon" midiPanPosition = #0.18 midiMinimumVolume = #0.2 midiMaximumVolume = #0.75 \clef bass }
recorder = \with { instrumentName = "Recorder" shortInstrumentName = "Rec." midiInstrument = "recorder" midiPanPosition = #-0.1 midiMinimumVolume = #0.2 midiMaximumVolume = #0.7 }
panFlute = \with { instrumentName = "Pan Flute" shortInstrumentName = "P.Fl." midiInstrument = "pan flute" midiPanPosition = #-0.15 midiMinimumVolume = #0.2 midiMaximumVolume = #0.72 }
shakuhachi = \with { instrumentName = "Shakuhachi" shortInstrumentName = "Shk." midiInstrument = "shakuhachi" midiPanPosition = #0.1 midiMinimumVolume = #0.2 midiMaximumVolume = #0.7 }
ocarina = \with { instrumentName = "Ocarina" shortInstrumentName = "Oc." midiInstrument = "ocarina" midiPanPosition = #-0.1 midiMinimumVolume = #0.2 midiMaximumVolume = #0.7 }

% ---------------------------------------------------------------- brass
horns = \with { instrumentName = "Horns" shortInstrumentName = "Hn." midiInstrument = "french horn" midiPanPosition = #-0.35 midiMinimumVolume = #0.15 midiMaximumVolume = #0.72 }
trumpets = \with { instrumentName = "Trumpets" shortInstrumentName = "Tpt." midiInstrument = "trumpet" midiPanPosition = #0.2 midiMinimumVolume = #0.2 midiMaximumVolume = #0.85 }
trombones = \with { instrumentName = "Trombones" shortInstrumentName = "Tbn." midiInstrument = "trombone" midiPanPosition = #0.38 midiMinimumVolume = #0.2 midiMaximumVolume = #0.75 \clef bass }
tuba = \with { instrumentName = "Tuba" shortInstrumentName = "Tba." midiInstrument = "tuba" midiPanPosition = #0.48 midiMinimumVolume = #0.2 midiMaximumVolume = #0.8 \clef bass }
brass = \with { instrumentName = "Brass" shortInstrumentName = "Br." midiInstrument = "brass section" midiPanPosition = #0.15 midiMinimumVolume = #0.2 midiMaximumVolume = #0.72 }

% ---------------------------------------------------------------- keys, mallets, plucked
piano = \with { instrumentName = "Piano" shortInstrumentName = "Pno." midiInstrument = "acoustic grand" midiPanPosition = #0.0 midiMinimumVolume = #0.15 midiMaximumVolume = #0.8 }
harp = \with { instrumentName = "Harp" shortInstrumentName = "Hp." midiInstrument = "orchestral harp" midiPanPosition = #-0.6 midiMinimumVolume = #0.15 midiMaximumVolume = #0.7 }
celesta = \with { instrumentName = "Celesta" shortInstrumentName = "Cel." midiInstrument = "celesta" midiPanPosition = #0.45 midiMinimumVolume = #0.2 midiMaximumVolume = #0.75 }
glockenspiel = \with { instrumentName = "Glockenspiel" shortInstrumentName = "Glk." midiInstrument = "glockenspiel" midiPanPosition = #0.5 midiMinimumVolume = #0.3 midiMaximumVolume = #0.85 }
musicBox = \with { instrumentName = "Music Box" shortInstrumentName = "M.Bx." midiInstrument = "music box" midiPanPosition = #0.4 midiMinimumVolume = #0.15 midiMaximumVolume = #0.6 }
vibraphone = \with { instrumentName = "Vibraphone" shortInstrumentName = "Vib." midiInstrument = "vibraphone" midiPanPosition = #0.35 midiMinimumVolume = #0.15 midiMaximumVolume = #0.65 }
marimba = \with { instrumentName = "Marimba" shortInstrumentName = "Mar." midiInstrument = "marimba" midiPanPosition = #0.3 midiMinimumVolume = #0.2 midiMaximumVolume = #0.8 }
xylophone = \with { instrumentName = "Xylophone" shortInstrumentName = "Xyl." midiInstrument = "xylophone" midiPanPosition = #0.4 midiMinimumVolume = #0.15 midiMaximumVolume = #0.6 }
kalimba = \with { instrumentName = "Kalimba" shortInstrumentName = "Kal." midiInstrument = "kalimba" midiPanPosition = #-0.3 midiMinimumVolume = #0.2 midiMaximumVolume = #0.75 }
bells = \with { instrumentName = "Tubular Bells" shortInstrumentName = "T.Bl." midiInstrument = "tubular bells" midiPanPosition = #0.3 midiMinimumVolume = #0.15 midiMaximumVolume = #0.6 }
guitar = \with { instrumentName = "Guitar" shortInstrumentName = "Gtr." midiInstrument = "acoustic guitar (nylon)" midiPanPosition = #0.25 midiMinimumVolume = #0.2 midiMaximumVolume = #0.8 \clef "treble_8" }
harpsichord = \with { instrumentName = "Harpsichord" shortInstrumentName = "Hpd." midiInstrument = "harpsichord" midiPanPosition = #0.3 midiMinimumVolume = #0.3 midiMaximumVolume = #0.9 }
accordion = \with { instrumentName = "Accordion" shortInstrumentName = "Acc." midiInstrument = "accordion" midiPanPosition = #0.2 midiMinimumVolume = #0.2 midiMaximumVolume = #0.6 }

% ---------------------------------------------------------------- voices and pads
choir = \with { instrumentName = "Choir" shortInstrumentName = "Ch." midiInstrument = "choir aahs" midiPanPosition = #0.0 midiMinimumVolume = #0.2 midiMaximumVolume = #0.85 }
voiceOohs = \with { instrumentName = "Voices" shortInstrumentName = "Vx." midiInstrument = "voice oohs" midiPanPosition = #0.0 midiMinimumVolume = #0.15 midiMaximumVolume = #0.6 }
warmPad = \with { instrumentName = "Pad" shortInstrumentName = "Pad" midiInstrument = "pad 2 (warm)" midiPanPosition = #0.0 midiMinimumVolume = #0.1 midiMaximumVolume = #0.45 }
haloPad = \with { instrumentName = "Halo Pad" shortInstrumentName = "Pad" midiInstrument = "pad 7 (halo)" midiPanPosition = #0.0 midiMinimumVolume = #0.1 midiMaximumVolume = #0.45 }

% ---------------------------------------------------------------- percussion
timpani = \with { instrumentName = "Timpani" shortInstrumentName = "Timp." midiInstrument = "timpani" midiPanPosition = #-0.15 midiMinimumVolume = #0.2 midiMaximumVolume = #0.8 \clef bass }
taiko = \with { instrumentName = "Taiko" shortInstrumentName = "Tk." midiInstrument = "taiko drum" midiPanPosition = #0.1 midiMinimumVolume = #0.25 midiMaximumVolume = #0.9 \clef bass }
% Orchestral percussion on the MIDI drum channel (GeneralUser's Orchestra Kit). In \drummode:
%   bd  concert bass drum    sn  concert snare     ss  snare (side stick)     cymc  crash (clash) cymbals
%   cymr  suspended cymbal   tri  triangle         tamb  tambourine           wbh/wbl  wood blocks
%   cab  cabasa              mar  maracas          cl  claves                 cgh/cgl  congas
% Rolls: a tremolo, like  sn2:32  or  cymr1:32.
percussion = \with { instrumentName = "Percussion" shortInstrumentName = "Perc." midiInstrument = "orchestra kit" midiPanPosition = #0.0 midiMinimumVolume = #0.2 midiMaximumVolume = #0.85 }
drumKit = \with { instrumentName = "Drums" shortInstrumentName = "Dr." midiInstrument = "standard kit" midiPanPosition = #0.0 midiMinimumVolume = #0.2 midiMaximumVolume = #0.8 }

% ---------------------------------------------------------------- string tremolo
% `c''1:32` plays repeated attacks (right for timpani and cymbal rolls, choppy for strings). For a
% real string tremolo, switch the staff to the tremolo-strings sound around sustained notes:
%   \tremOn c''1 d''1 \tremOff      (the PDF gets a "trem." marking)
tremOn = { \set Staff.midiInstrument = "tremolo strings" <>^\markup \italic "trem." }
tremOff = { \set Staff.midiInstrument = "string ensemble 1" <>^\markup \italic "ord." }
