%% @title   Sun Through Six Fathoms
%% @room    dream
%% @wet     0.44
%% @lufs    -18
%% @bright  -0.22
%% @humanize 0.55
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "Sun Through Six Fathoms" subtitle = "Bobert the Adventurer · The Deep" }

deepTime = { \key f \lydian \time 6/4 }

% Three falling notes slip across the barline. The water answers an
% octave higher on celesta, then the same contour returns in the flute.
deepFlute = \fixed c' {
  r2. e'4\mp( b4 a4~ | a2. d'4 g2~ |
  g4\p a4\< c'2 b2 | a2.\mp\> e4\p) r2 |
  r2. f'8\ppp-- r8 r2 | R1. |
  r2. g4\ppp( a4 b4~ | b2 g4 e2\ppp) r4 |
  R1.*8 |
  e'2\mf( b4 a2. | d'4\mp g2~ g2 a4 |
  c'2.\< b4\mf g4 e4~ | e2.\p) r2. |
}

deepHarp = \fixed c' {
  \clef bass f,,2\mp( c,4 a,2 c,4) | e,,2\p( b,,4 g,2 b,,4) |
  d,,2\p( a,,4 f,2 a,,4) | cis,,2\p( a,,4 e,2) r4 |
  d,4.\p( a,8 f4) r4 e4( a4) | e,4.\p( b,8 g4) r4 d4( g4) |
  c,2\p( g,4 d2) r8 b8\pp | c,2\p( e,4 b,2) r4 |
  % Paired ripples from the F whole-tone collection.
  \clef treble f,4.\mp( cis8 a4) r8 b8( dis'4 g4) |
  g,4.\mp( dis8 b4) r8 cis'8( f'4 a4) |
  a,4.\mf( f8 cis'4) r8 dis'8( g'4 b4) |
  cis4.\mp( a8 f4) r8 g8( dis'4 cis'4\p) |
  \clef bass r2. a,2\pp( f4) | bes,,2\p( f,4 d2) r8 a8\pp |
  g,,2\pp( d,4 b,2) r4 | c,2\pp( g,4 d2) r4 |
  a,,4.\p( e,8 c4) r4 g4( b4) | b,,4.\p( d,8 g,4) r4 a4( d'4) |
  a,,2\p( e,4 c2) r8 g8\pp | c,2\pp( g,4 d2) r4 |
}

deepLights = \fixed c' {
  R1.*4 |
  r2 e''4\mf( b'2 a'4~ | a'2. d''4 g'2~ |
  g'4\mp a'4\< c''2 b'2 | a'2.\mf\> e'4\mp) r2 |
  % After the solo, the mallets are distant reflections of the harp.
  \set Staff.midiMinimumVolume = #0.10
  \set Staff.midiMaximumVolume = #0.64
  r2. a'8\pp( b'8 cis''4) r4 | r2 b'8\p( cis''8 dis''4) r2 |
  r4 cis''8\p( dis''8 f''4) r2. | r2. b'4\pp-- a'2 |
  R1.*3 | r2. b'4\p( a'4 g'4) |
  R1. | r1 b'4\pp( g'4) | r1 a'4\pp( g'4) | R1. |
}

% A soft piano fifth lingers under the first breath, then answers only
% at the edges of the phrases.
deepCurrent = \fixed c' {
  <c g>2.\p r2. | R1. | r2. a4\pp( e2) | R1. |
  R1.*4 |
  R1.*3 | r2. <dis' a'>2.\p |
  R1.*4 |
  r2. <e b>2.\pp | R1.*2 | r2. <d g>2\pp r4 |
}

deepVoices = \fixed c' {
  R1.*4 |
  a2.\pp\< f2 e4 | g2.\p\> e2 d4 | d2.\pp e2. | R1. |
  R1.*4 |
  % Tulane's ship: the fanfare's intervals and dotted turn stretched
  % to twice their march values, transposed to F and sung on "oo".
  c2\mp( f4.\< g8 a2 | c'2\mf bes4. a8 g4.\> f8 |
  g1.\mp\> | g2.\pp) r2. |
  R1.*4 |
}

deepStrings = \fixed c' {
  \clef bass
  r4 c,2\pp\< f,,2.\p | b,,2.\pp\< e,,2.\p | a,,2.\pp\< d,,2.\p | cis,2.\pp e,2. |
  d,2.\pp r2. | e,2.\pp b,,2. | c,1\p g,,2 | c,2.\pp e,2. |
  f,1.\pp | g,1\pp dis,2 | a,1\p f,2 | cis,2.\pp dis,2. |
  d,2.\pp r2. | bes,,2.\pp r2. | g,,2.\ppp r2. | c,2.\pp g,,2. |
  a,,1.\pp | b,,2.\< d,2. | a,,1\p e,2 | c,2.\> g,,2\pp r4 |
}

deepHalo = \fixed c' {
  R1.*8 |
  <a, cis>1.\pp\< | <b, dis>1.\p | <cis f>1.\mp\> | <b, dis>2.\pp r2. |
  R1.*4 |
  <c e>1.\pp\< | <b, d>1.\p | <c e>1.\> | <b, d>2.\pp r2. |
}

deepMusic = <<
  \new Staff \with \flute \with { midiMinimumVolume = #0.04 midiMaximumVolume = #0.65 }
    { \deepTime \tempo "As if suspended" 4 = 80 \deepFlute }
  \new Staff \with \celesta \with { midiMaximumVolume = #0.94 } { \deepTime \deepLights }
  \new Staff \with \piano \with { midiMaximumVolume = #0.73 } { \deepTime \deepCurrent }
  \new Staff \with \voiceOohs \with { midiMaximumVolume = #0.85 } { \deepTime \deepVoices }
  \new Staff \with \harp { \deepTime \deepHarp }
  \new Staff \with \haloPad { \deepTime \deepHalo }
  \new Staff \with \stringsSoft { \deepTime \deepStrings }
>>

\score { \deepMusic \layout { } }
\score { \articulate \unfoldRepeats \deepMusic \midi { } }
