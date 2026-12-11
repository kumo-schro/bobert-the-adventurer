%% @title  The Hush
%% @room   hall
%% @wet    0.24
%% @lufs   -16
%% @bright -0.10
%% @humanize 0.7
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "The Hush" subtitle = "Bobert the Adventurer · Frostreach" }

% Four beats against a wingbeat in 3+3+2. The owl's C natural keeps
% catching on B, even as the harbor bells try to ring out in D.
%  1–16  The watch. Horns seize the three bell notes, low brass interrupts.
% 17–32  The dive. The call turns upside down in the voices. A single
%        celesta answers before the bows break into running sixteenths.
% 33–48  The thaw. The whole harbor tune escapes in D over the old
%        wingbeat. Bobert answers. The owl draws the music back to B.

owlTime = { \key b \minor \time 4/4 }

wings = \fixed c {
  b,8-> fis-. b,-. b,-> fis-. b,-. d-> cis-. |
  g,8-> d-. g,-. g,-> d-. g,-. b,-> d-. |
  c8-> g-. c-. c-> g-. c-. e-> d-. |
  fis,8-> cis-. fis,-. fis,-> cis-. fis,-. ais,-> cis-. |
}
wind = \fixed c {
  b,16( fis b fis) b,( fis b fis) d( fis b fis) cis( fis b fis) |
  a,16( e a e) a,( e a e) cis( e a e) b,( e a e) |
  g,16( d g d) g,( d g d) b,( d g d) a,( d g d) |
  fis,16( cis fis cis) ais,( cis fis cis) b,( cis fis cis) ais,( cis e cis) |
}

lowBows = \fixed c {
  \clef bass <>\mf \wings
  b,8-> fis-. b,-. b,-> fis-. b,-. d-> fis-. |
  a,8-> e-. a,-. a,-> e-. a,-. cis-> e-. |
  g,8-> d-. g,-. b,-> d-. g,-. d-> g-. | fis4-> r8 cis-. ais,4-> r4 |
  e,8\mp( b, e) g4( fis8 e b,) | c8( g c') e4( d8 c g,) |
  d8( a d') fis4( e8 d a,) | fis,8( cis fis) ais4( g8 fis e) |
  b,8->\mf fis-. b,-. b,-> fis-. b,-. d-> cis-. |
  bes,8-> f-. bes,-. bes,-> f-. bes,-. d-> c-. |
  g,8-> d-. g,-. b,-> d-. g,-. d-> g-. | fis,4-> r4 r2 |
  g,2.\p( d4 | fis,2. a,4 | e,2. b,4 | b,2) r2 |
  c4.\mp( g8) c4. e8 | b,4.( d8) g4. d8 |
  e,4.\<( b,8) e4. g8 | fis,8->\mf cis-. fis,-. ais,-> cis( fis g ais) |
  <>\mp \wind
  e,16( b, e b,) g,( b, e b,) b,( e g e) b,( e g e) |
  c16( g c' g) c( g c' g) e( g c' g) d( g c' g) |
  fis,8->\mf cis-. fis,-. fis,-> cis-. fis,-. ais,-> cis-. |
  fis8-. r8 r4 r4 cis8\mp( e) |
  d8->\mf a-. d-. d-> a-. d-. fis-> e-. |
  cis8-> a-. cis-. cis-> a-. cis-. e-> cis-. |
  b,8-> fis-. b,-. b,-> fis-. b,-. d-> fis-. |
  g,8-> d-. g,-. b,-> d-. g,-. d-> g-. |
  d4.\mp( a8) fis4.( e8) | c4.( g8) e4.( d8) |
  e,4.\<( b,8) e4.( g8) | fis,8->\mf cis-. fis,-. ais,-> cis-. fis-. g-> ais-. |
  b,16( fis b fis) b,( fis b fis) d( fis b fis) cis( fis b fis) |
  bes,16( f bes f) bes,( f bes f) d( f bes f) c( f bes f) |
  g,16( d g d) g,( d g d) b,( d g d) a,( d g d) |
  c8-> g-. c-. c-> g-. c-. e-> d-. |
  <>\mp \wings
}

perch = \fixed c {
  \clef bass
  b,,4->\mf r2 fis,4 | g,,4. r8 r2 | c,4-> r2 g,,4 | fis,,2. r4 |
  b,,4.\mp r8 r2 | a,,4. r8 r2 | g,,4. r8 r4 d,4 | fis,,4-> r2. |
  R1*4 |
  b,,2\mf r2 | bes,,2 r2 | g,,2 r2 | fis,,4 r2. |
  R1*8 |
  b,,2.\mp fis,4 | a,,2. e,4 | g,,2. d,4 | fis,,2. cis,4 |
  e,,2. b,,4 | c,2.\< g,,4 | fis,,2\mf r4 cis,4 | fis,,8 r8 r2. |
  d,4->\mf r2 a,,4 | cis,4. r8 r2 | b,,4-> r2 fis,4 | g,,2 r2 |
  R1*3 | fis,,2\mp r2 |
  b,,2->\mf r2 | bes,,2 r2 | g,,2. d,4 | c,2. g,,4 |
  b,,4-> r2. | g,,4\mp r2. | c,2\> r2 | fis,,2\p r2 |
}

watch = \fixed c' {
  d4.->\f fis4.-> a4-- | g2( fis4 d) |
  c'4.->( b8 g4 e) | cis2( ais,4) r4 |
  r4 d4\mf( fis4 a | e'4. cis'8 a2) |
  b4\<( a8 g fis4 d) | cis4->\f r8 e8-. ais,4-> r4 |
  R1*4 |
  d4.->\f fis4.-> a4 | d4.-> f4.-> bes4 | b2\>( g4 d) | cis4\mp r2. |
  R1*8 |
  r2 fis2\pp( | e4 cis a,2) | r2 d2\pp( | cis4 ais, fis,2) |
  g,4.\p\<( b,8 e2 | g4 c' b g) | ais2->\f fis4 cis | ais,8-. r8 r2. |
  % D–F sharp–A and the tumbling reply from Bells Across the Ice.
  d4.\ff fis4 a8~ a4 | e'4( d'8 b4. a4) |
  g8( a b d'4 a8 fis4) | e2.\> d4\mf |
  R1*2 | r2 b,4\p( e) | ais,2\< cis2\mf |
  R1 | r4 d4->\f f4 bes | b2( g4 d) | c'4.->( b8 g4 e) |
  d4.->\f fis4.-> a4 | g2\>( fis4 d\mp) | R1*2 |
}

talons = \fixed c {
  \clef bass R1 | r4 <g b>8->\mf r8 r4 <d b>8-. r8 |
  R1 | r4 <fis ais>8-> r8 r4 <cis ais>8-. r8 |
  b,4->\mf r2. | r4 <e a>8-. r8 r2 | r4 <d b>8-. r8 r2 |
  <fis ais>4-> r8 <cis e>8-. <fis, cis>4-> r4 |
  R1*7 | fis,4->\mf r2. |
  R1*8 |
  r4 b,8->\mp r8 r4 d8-. r8 | r4 a,8-> r8 r4 cis8-. r8 |
  r4 g,8-> r8 r4 b,8-. r8 | r4 fis,8-> r8 r4 ais,8-. r8 |
  e4->\mf r4 b,4-> r4 | c4-> r4 g,4-> r4 |
  fis,4->\mp r8 cis8-> r4 <fis ais>4-> | <fis, cis>8-> r8 r2. |
  d4->\mf r2. | r2. <e a>8-. r8 | b,4-> r2. | r2. <d b>8-. r8 |
  R1*3 | r2 r4 <fis ais>8\mf r8 |
  b,4->\f r8 fis8-> r4 d4 | bes,4-> r2. |
  g,4-> r8 d8-> r4 b,4 | c4-> r2. |
  b,4->\mf r2. | R1*3 |
}

flight = \fixed c'' {
  \tremOn fis1\pp\<( | g2\p fis2 | e1 | cis2\> ais,4\pp) r4 \tremOff |
  R1 | r2 a,8\p( cis e a) | g2( d2) | r2 r4 b,8\mp( cis) |
  e4.\mf( b8 g4 fis8 e) | g4.( e8 c4 b,8 c) |
  d4.\<( a8 fis4 e8 d) | cis4( e8 fis g4\f fis8 e) |
  d2\mp( b,4 fis,) | f,2( bes,4 d) | g2.\> d4\p | cis8-. r8 r2. |
  R1*4 |
  r2 e2\pp( | d2 g,2 | b,2\< e2 | cis2\mp ais,4 cis) |
  b,4.\mf( fis8 d4 cis8 b,) | cis4.( e8 a2) |
  g4.( d8 b,4 a,8 g,) | ais,4.( cis8 fis2) |
  e8\<( g fis e b4 g8 e) | c'4.( b8 g4 e8 c) |
  cis4->\f( fis8 g ais4-> cis') | fis'8-> r8 r2. |
  r2 fis2\p( | e2 cis2 | d2 b,2 | a,2 b,4 cis) |
  % Bobert's fifth, with the answer over C natural.
  d2\f( a2 | g4. fis8 e4 fis4 | d2 b,2 | ais,2 cis2) |
  fis4.->\f( b8 d'4 cis'8 b) | bes2\mp( f2) |
  d4.( g8 b4 g) | e2( c2) |
  d2.\p( fis4 | g2 d2 | e4. c8 b,2 | ais,2\> fis,4\pp) r4 |
}

flurries = \fixed c'' {
  R1*3 | r2 r4 cis16\p( e g ais) |
  b8-. r8 r2. | R1 | r2. d16\p( g b d') | cis'8-. r8 r2. |
  r2 r4 g16\pp( fis e d) | r2 r4 e16( d c b,) |
  r2 r4 fis16( e d cis) | r2. cis16\p( e g ais) |
  b8-. r8 r2. | bes8-. r8 r2. | R1*2 |
  R1*4 |
  c'4.\mp( b8 g4 e) | d2( b,4 d) | e4.\<( g8 b4 fis) | g2\> fis4\p r4 |
  R1 | r2. a16\pp( e cis a,) | R1 | r2. fis16( cis ais, fis,) |
  R1 | r2 g4\p( e8 c) | cis4 r4 r2 | R1 |
  R1*3 | r2. d16\p( g b d') |
  R1 | r2. g16\pp( e c g,) | R1 | r2. cis16\mp( e g ais) |
  b8-. r8 r2. | R1 | r2. g16\p( b d' g') | R1 |
  R1*2 | c'4.\mp( b8 g4 e) | cis2\> ais,4\pp r4 |
}

echo = \fixed c' {
  R1*16 |
  a4.\mf( fis4. d4 | fis2 e4 d) |
  b4.\<( g4. e4 | fis2\mf d2) |
  e2\p( g2 | d2 b,2 | g,2\< b,2 | cis2\mp ais,2) |
  R1*4 | g2\p( b2 | c'2 g2) | fis2\< ais2\mf | R1 |
  fis2\mp( a2 | e1 | d2 fis2 | g2 b2) |
  R1*4 | d1\mp( | f1 | g1 | e2 c2) |
  R1*4 |
}

lostBells = \fixed c'' {
  R1*8 |
  r4. b8\p g4 e | r4. g8 e4 g, |
  r4. a8 fis4 d | r4. ais8 e4 cis |
  d4.\mf fis4. a4 | d4. f4. bes4 | b2\> g4\p d | R1 |
  R1 | r2. fis8\p( a) | R1 | r2. d8( fis) |
  r2. e8\p( g) | r2. d8( g) | r2. e8( b) | r2. ais8( cis') |
  R1*6 | R1 | r8 d4\f fis4 a4 r8 |
  R1*3 | r2. g4\p | fis4. a4. d'4 | e'2 c'2 |
  r2. g4\mp | ais4.( cis'8) e'4 cis' |
  R1*4 |
  d4.\mf fis4. a4 | g2\> fis4 d\p | R1 | r2. cis8\p( ais,) |
}

harbor = \fixed c' {
  d2\mf r2 | R1*3 | R1*8 | R1*4 |
  R1*8 | R1*8 |
  d4.\mf fis4 a8~ a4 | R1*3 | d2\mp r2 | R1*3 |
  R1*4 | d2\mp r2 | R1*3 |
}

thunder = \fixed c {
  \clef bass b,4->\mf r2. | r2 d4\mp r4 | c4-> r2. | r2. fis,8\p fis,8 |
  b,4->\mf r2. | R1 | g,4\mp r2. | fis,4->\p r8 cis8-. fis,4-> r4 |
  R1*3 | r2. fis,4:32\p |
  b,4->\mf r2. | bes,4-> r2. | g,4\mp r2 d4 | fis,4-> r2. |
  R1*6 |
  r2. e8\p e8 | fis2:32\p\< fis4\mf r4 |
  b,4->\mf r4 fis,4\mp r4 | R1 | g,4-> r4 d4 r4 | R1 |
  e4->\mp r4 b,4 r4 | c4-> r4 g,4 r4 | fis,2.:32\p\< fis,4\mf | fis,8->\mp r8 r2. |
  d4->\f r2. | R1 | b,4->\mf r2. | g,4 r2. |
  R1*3 | r2 fis,4:32\p\< fis,4\mf |
  b,4->\f r2. | bes,4->\mf r2. | g,4-> r2 d4 | c4-> r2. |
  b,4->\mf r2. | R1 | r2 c4\p r4 | r2 r4 fis,8\p fis,8 |
}

feathers = \drummode {
  bd4\mp r2. | R1*3 | R1*3 | r2 r4 cymr4:32\pp |
  R1*3 | r2 r4 sn8\p sn16 sn | bd4\mp r2. | R1 | r2 sn4:32\p r4 | bd4\mp r2. |
  R1*8 |
  r4 sn8\p r8 r4 sn8 r8 | r4 sn8 r8 r4 sn16 sn8. |
  r4 sn8 r8 r4 sn8 r8 | r4 sn8 r8 r4 sn16 sn8. |
  bd4\mp r2 sn4:32\p | bd4\mp r2 sn4:32\p | r2 sn4:32\p\< sn4\mf | bd8\mp r8 r2 cymr4:32\pp |
  cymc4\p r2. | r4 sn8\p r8 r4 sn8 r8 | bd4\mp r2. | r4 sn8\p r8 r4 sn8 r8 |
  R1*3 | r2. sn4:32\p |
  bd4\mp r2 sn8\p r8 | bd4\mp r2 sn8\p r8 | bd4\mp r2 sn4:32\p | bd4\mp r2. |
  R1*4 |
}

owlMusic = <<
  \new Staff \with \flute { \tempo 4 = 144 \owlTime \flurries }
  \new Staff \with \horns { \owlTime \watch }
  \new Staff \with \trombones { \owlTime \talons }
  \new Staff \with \timpani \with { midiMaximumVolume = #0.65 } { \owlTime \thunder }
  \new DrumStaff \with \percussion \with { midiMinimumVolume = #0.14 midiMaximumVolume = #0.63 } { \time 4/4 \feathers }
  \new Staff \with \celesta \with { midiMaximumVolume = #0.92 } { \owlTime \lostBells }
  \new Staff \with \bells \with { midiMaximumVolume = #0.95 } { \owlTime \harbor }
  \new Staff \with \choir { \owlTime \echo }
  \new StaffGroup <<
    \new Staff \with \violinsI \with { midiMaximumVolume = #0.95 } { \owlTime \flight }
    \new Staff \with \cellos \with { midiMaximumVolume = #0.78 } { \owlTime \lowBows }
    \new Staff \with \basses { \owlTime \perch }
  >>
>>
\score { \owlMusic \layout { } }
\score { \articulate \unfoldRepeats \owlMusic \midi { } }
