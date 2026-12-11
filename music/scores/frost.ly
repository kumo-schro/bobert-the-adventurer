%% @title  Bells Across the Ice
%% @room   hall
%% @wet    0.31
%% @lufs   -18
%% @bright -0.22
%% @humanize 0.85
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "Bells Across the Ice" subtitle = "Bobert the Adventurer · Frostreach" }

% Three pushes to the bar. The third bell hangs in the air over the last push.
%  1–8   The harbor. Celesta asks, clarinet answers among the trees.
%  9–16  Out on the lake. Flute skates over the offbeat plucks.
% 17–24  Beneath the branches. A fifth in the cello, a shadow in G minor.
% 25–32  Northern lights. Strings sail up over wide ripples in the harp.
% 33–40  Homeward. The bells ring in pairs, then dwindle to one.

iceTime = { \key d \major \time 9/8 }

harborCall = \fixed c'' {
  d4. fis4 a8~ a4. | e'4( d'8 b4. a4.) |
  g8( a b d'4 a8 fis4.) | e2. r4. |
}

snow = \fixed c'' {
  <>\mf \harborCall
  R1*9/8*2 | r2. b8\p( g e) | r4. cis4( e8 a4.) |
  R1*9/8 | r2. fis8\pp( a b) | R1*9/8 | r2. cis'4\p( b8) |
  R1*9/8 | r2. fis'8\p( a fis) | r2. e4( b8) | a4.\> cis4.\pp r4. |
  R1*9/8 | r2. fis4\pp( d8) | R1*9/8 | r2. e4( b,8) |
  R1*9/8 | r4. bes,4.\p( e) | fis2. r4. | r2. e8\p( a cis') |
  R1*9/8*2 | r2. g8\p( b d') | e'4.\> d'4.\pp r4. |
  R1*9/8 | r2. a4\p( e'8) | fis'4.\> d'4( b8) g4.\pp | r2. e4( cis8) |
  d4.\mf fis4 a8~ a4. | <b e'>4( d'8 <fis b>4. a4.) |
  g8( a b d'4 a8 <d fis>4.) | <cis e>2. r4. |
  r4. b4.\p( fis4.) | r4. a4( e8 d4.) |
  r2. g4\p( e8) | cis2.\pp r4. |
}

skates = \fixed c'' {
  R1*9/8*7 | r2. r4 a,8\p |
  <>\p \harborCall
  b4.\p( a4 g8 fis4 e8 | a4. d'4. cis'4 b8) |
  e'4\<( d'8 b4 a8 g4 fis8 | e4.\mp cis4.\> a,4.\pp) |
  R1*9/8*4 |
  r2. b,4\ppp( e8 | g2. bes4 g8 | fis4.\< e4 d8 a,4.\pp) | R1*9/8 |
  R1*9/8 | r2. a4\ppp( fis8) | e2. r4. | R1*9/8 |
  r2. fis4\ppp( b8 | cis'4. b4 a8 e4.) | R1*9/8 | e4.\ppp( cis4.) r4. |
  R1*9/8*3 | r2. a,8\pp( cis e) |
  g4.\p( b4 a8 fis4 e8 | d2.\> a,4.\pp) | R1*9/8*2 |
}

pines = \fixed c' {
  R1*9/8*3 | r2. a,4\p( cis8 |
  d4.\mp b4 a8 g4. | fis4 e8 a4. d4.) |
  e8( fis g b4 fis8 e4. | d4.\> cis4.\p) r4. |
  R1*9/8 | r2. d4\pp( e8 | fis4. g4 e8 d4.) | cis2. r4. |
  R1*9/8 | r2. fis4\p( a8 | g2. e4.) | cis4.\> a,4.\pp r4. |
  R1*9/8*3 | r2. b,4\p( cis8) |
  e4.\mp( g4 b8~ b4. | bes4. g4 e8 d4.) |
  a2.\<( fis4 a8 | b4.\mf a4 g8 e4.) |
  R1*9/8*4 |
  fis2.\pp( d4. | e2. cis4.) | d4.( g4. b4. | a2.\> e4.\ppp) |
  R1*9/8 | r2. d4\pp( fis8) | g4.( fis4 e8 d4.) | cis2. r4. |
  b,2.\p( d4. | fis4. e4. d4.) |
  e8\mp( fis g b4 fis8 e4. | d4.\> cis4.\p a,4.\pp) |
}

ripple = \fixed c' {
  d,8( a, e fis a fis e a, fis,) | b,,8( fis, cis d fis a fis d cis) |
  g,,8( d, a, b, d fis a fis d) | a,,8( e, b, d e g cis e a) |
}

iceHarp = \fixed c' {
  d,4.\p a,4( e8 fis4.) | b,,4. fis,4( d8 e4.) |
  g,,4. d,4( b,8 d4.) | a,,4. e,4( b,8 cis4.) |
  g,,8\p( d, a, b,4.) r4. | fis,,8( d, a, d4.) r4. |
  e,,8( b,, g, d4.) r4. | a,,8( e, b, e4. cis4.) |
  <>\pp \ripple
  g,,8( d, a, b, d fis g fis d) | fis,,8( a,, d, a, d e fis e d) |
  e,,8( b,, e, g, b, d e d b,) | a,,8( e, b, cis4. e4.) |
  R1*9/8 | r4. fis,4.\pp cis4. | R1*9/8 | r4. e,4. b,4. |
  e,4.\p b,4. g4. | g,4. d4. bes4. | a,4. d4. fis4. |
  a,,8\<( e, b, d e g a b cis'\mp) |
  g,,8\p( d, a, b, d fis a b d') | fis,,8( a,, d, a, d e fis a d') |
  c,8( g, d e g b c' b g) | b,,8( d, g, a, b, d g a b) |
  b,,8( fis, cis d fis a b d' fis') | cis,8( e, a, b, cis e a b e') |
  b,,8( g, d fis g b d' b g) | a,,8( e, a, d e g cis4.) |
  <>\pp \ripple
  g,,4.\p d,4( b,8 d4.) | fis,,4. a,,4( d,8 a,4.) |
  e,,4. b,,4( g,8 b,4.) | a,,4. e,4( b,8 e4.) |
}

footsteps = \fixed c' {
  \clef bass R1*9/8*4 |
  g,4.\p r4. d4. | fis,4. r4. a,4. | e,4. r4. b,4. | a,4. r2. |
  r4 a,8\p r4 d8 r4 a,8 | r4 fis,8 r4 b,8 r4 fis,8 |
  r4 d,8 r4 g,8 r4 d8 | r4 e,8 r4 a,8 cis4. |
  r4 d,8\p r4 g,8 r4 b,8 | r4 a,,8 r4 d,8 r4 a,8 |
  r4 b,,8 r4 e,8 r4 g,8 | a,,4. e,4. r4. |
  b,,4.\pp r2. | a,,4. r2. | g,,4. r2. | gis,,4. r2. |
  R1*9/8*12 |
  r4 a,8\pp r4 d8 r4. | r4 fis,8 r4 b,8 r4. |
  r4 d,8 r4 g,8 r4. | r4 e,8 r4 a,8 r4. | R1*9/8*4 |
}

traveler = \fixed c {
  \clef bass R1*9/8*8 |
  d2.\pp( a,4. | b,2. a,4. | g,2. b,4. | a,2.) r4. |
  R1*9/8*3 | r2. fis4\p( e8) |
  d2.\mp( a4. | g4 fis8 e4. fis4.) |
  d2.\<( b,4. | e2.\mf gis4 e8) |
  b,2.\p( e4. | d2. g,4. | a,2. d4.) | a,2.\> e4.\pp |
  g,2.\p( d4. | fis,2. a,4.) | c2.( e4. | b,2. d4.) |
  b,2.\<( fis4. | cis2.\mp e4. | b,2. d4. | a,2.\> e4.\pp) |
  d2.\pp r4. | b,2. r4. | g,2. r4. | a,2. r4. | R1*9/8*4 |
}

glow = \fixed c' {
  R1*9/8*12 |
  b2.\pp( g4. | a2. fis4. | g2. b4. | a2.) r4. |
  R1*9/8*7 | r2. e4\p( fis8 |
  g4.\mf b4 d'8~ d'4. | a2. fis4 a8) |
  e'4.\<( d'4 c'8 b4. | d'2.\mf b4 a8) |
  fis4.\mf( b4 d'8 fis'4. | e'2. cis'4 a8) |
  b8( cis' d' g'4 fis'8 d'4. | e'4.\> cis'4.\p a4.) |
  fis2.\pp r4. | R1*9/8*7 |
}

mist = \fixed c' {
  a2.\pp( fis4. | fis2. d4.) | b,2.( d4. | e2.) r4. |
  R1*9/8*4 |
  fis2.\pp( e4. | d2. b,4. | b,2. d4. | e2.) r4. |
  d2.\pp( b,4. | d2. a,4. | b,2. d4. | e2.) r4. |
  fis2.\pp( d4. | e2. cis4. | d2. b,4. | b,2. gis,4.) |
  g,2.\<( b,4. | bes,2.\p d4. | d2. fis4. | g2. e4.) |
  d2.\p( b,4. | d2. fis4. | g2. e4. | d2. g4.) |
  fis2.\<( b4. | a2.\mp e4. | g2. e4. | g2.\> e4.\pp) |
  a2.\pp( fis4. | fis2. d4. | b,2. d4. | e2.) r4. |
  d2.\pp( b,4. | a,2.) r4. | R1*9/8*2 |
}

iceMusic = <<
  \new Staff \with \flute { \tempo 4 = 120 \iceTime \skates }
  \new Staff \with \clarinet { \iceTime \pines }
  \new Staff \with \celesta \with { midiMaximumVolume = #0.83 } { \iceTime \snow }
  \new Staff \with \harp \with { midiMaximumVolume = #0.65 } { \iceTime \iceHarp }
  \new StaffGroup <<
    \new Staff \with \violinsI \with { midiMaximumVolume = #0.94 } { \iceTime \glow }
    \new Staff \with \stringsSoft { \iceTime \mist }
    \new Staff \with \pizz { \iceTime \footsteps }
    \new Staff \with \soloCello { \iceTime \traveler }
  >>
>>
\score { \iceMusic \layout { } }
\score { \articulate \unfoldRepeats \iceMusic \midi { } }
