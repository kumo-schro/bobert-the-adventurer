%% @title Winston's Spyglass
%% @room chamber
%% @wet 0.23
%% @humanize 0.95
%% @lufs -17.5
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "Winston's Spyglass" subtitle = "An air for Amberfall" }
#(set-global-staff-size 14)

isle = { \key d \mixolydian \time 6/8 }
% Strike both open strings, then change bow for the three falling eighths.
openBow = \fixed c' { <d a>4.--\mf a8( g fis) | }
roadCall = \fixed c' {
  \openBow r8 d\mp\<( fis a4\mf g8) |
  fis4.\>( e8 fis a) | g4.\mp( e4) r8 |
  b4\mp( d'8 b4 a8) | g4.( fis8 e d) |
  e8\<( g a c'4 b8) | a4.\mp~ a4 r8 |
}
fiddleLine = \fixed c' {
  % 1–16. Winston's travelling air.
  \roadCall
  \openBow c'4.\mp( b8 a e) |
  g8\<( a b d'4 e'8) | fis'4.\mf( d'4 a8) |
  b4.\>( g8 fis e) | g4\mp( e8 d4 c8) |
  b,8( d e g4 fis8) | d4.~ d4 r8 |
  % 17–32. The English horn takes the road; the fiddle answers at a distance.
  R2.*4 | r4. d'4\pp( b8) | fis'4.\pp( d'4 b8) |
  e'4.\pp( c'4 g8) | a4.\pp( e4) r8 |
  R2.*4 | r4. a4\pp( fis8) | g4.( e4 c8) |
  r4. g4\pp( b8) | a4.\pp( cis'4 e'8) |
  % 33–48. The Hall of Paths opens out into longer bow strokes.
  fis'4.\mp\<( d'4 b8) | g'4.( fis'8 e' d') |
  a'4.\mf~ a'4 fis'8 | e'4.( cis'4 a8) |
  d'4.\mp( fis'4 d'8) | e'4.( b4 g8) |
  b8\<( d' e' g'4 fis'8) | e'4.\mf~ e'4 r8 |
  d'4.\mp( b4 a8) | a4.( fis'4 e'8) |
  g'4.\<( fis'8 e' b) | c'4.\mf( e'4 g'8) |
  d'4.\>( b4 g8) | fis4.\mp( b4 d'8) |
  e'4( b8 g4 e8) | a4.\>( e4\p) r8 |
  % 49–64. The open-string call returns over a half-bar of space in the guitar.
  \openBow r8 d\mp( fis a4 g8) |
  fis4.( e8 fis a) | g4.\>( e4\p) r8 |
  b4\mp( d'8 b4 a8) | g4.( fis8 e d) |
  e8\<( g a c'4 b8) | a4.\mp~ a4 r8 |
  d'4\mp( a8 fis4 a8) | c'4.( a4 e8) |
  g8\<( a b d'4 e'8) | fis'4.\mf( a4 d'8) |
  b4.\>( g8 fis e) | g4\p( e8 d8. c16 b,8) |
  b,8( d e a4 g8) | e4.\>( cis4\pp) r8 |
}
reedLine = \fixed c' {
  R2.*3 | r4. e4\p( g8) | d4.\<( g4 fis8) | e4.\mp( b,4) r8 |
  R2. | r4. e8\p( fis g) | fis4.\p( d4) r8 | R2.*2 |
  r4. a4\p( fis8) | g4.\<( b4 g8) | e4.\mp( c4 e8) |
  d4.\>( e4 cis8) | d4.\p r4. |
  \set Staff.midiMaximumVolume = #0.84
  g4\mf\<( d8 b,4 d8) | a4.\f( fis4 d8) |
  e8\>( fis g b4 g8) | e4.\mf~ e4 r8 |
  b4\mf( g8 d4 b,8) | d4.( fis4 b8) |
  g4\<( e8 c4 d8) | e4.\mf~ e4 r8 |
  a4\mf( fis8 e4 d8) | e8\<( a b cis'4 a8) |
  d'4.\f( b4 fis8) | g4.( d4 b,8) |
  a,8\>( d fis a4 fis8) | e4.\mf( c4 e8) |
  d4( g8 b4 g8) | e4.\>( cis4\mp) r8 |
  \set Staff.midiMaximumVolume = #0.72
  R2.*4 | b4.\p\<( fis4 b8) | g4.( e4 g8) |
  d'4.\mp( b4 g8) | a4.\>( e4\p) r8 |
  g4.\p\<( d4 g8) | fis4.( a4 d'8) |
  b4.\mp( g4 e8) | e4.( g4 c'8) |
  b4.\>( g4) r8 | R2. | r4. g4\p( b8) | a4.( e4) r8 |
  R2.*2 | r4. a4\p( fis8) | e4.\<( g4 c'8) |
  b4.\mp( d'4 b8) | g4.\>( b4 g8) | e4.\p( g4 e8) | r4. cis4\p( e8) |
  fis4.\p( a4 fis8) | e4.( c4) r8 | R2.*2 |
  e4.\p( g4 e8) | c4.( e4 g8) | d4.\>( e4 b,8) | a,4.\pp r4. |
}
% Lute-like alternating thumb, with upper notes entering a quaver late.
pickD = \fixed c' { d,8\p a, d fis4 a,8 | }
pickG = \fixed c' { g,,8\p d, b, d4 g,8 | }
pickC = \fixed c' { c,8\p g, c e4 g,8 | }
pickE = \fixed c' { e,8\p b, e g4 b,8 | }
pickB = \fixed c' { b,,8\p fis, b, d4 fis,8 | }
pickA = \fixed c' { a,,8\p e, a, cis4 e,8 | }
roadAnswer = \fixed c' {
  d,8\p g, b, d4 g,8 | fis,8\p a, d fis4 a,8 | \pickC |
  \pickG \pickE \pickC a,,8\p e, a, <d e>4 cis8 |
}
guitarLine = \fixed c' {
  \pickD \roadAnswer
  \pickD a,,8\p e, a, c4 e,8 | \pickG fis,8\p a, d fis4 a,8 |
  \pickE \pickC a,,8\p d, g, b,4 a,8 | d,4.\p <fis, a, d>4 r8 |
  % Broader strokes clear space for the lower reed.
  g,,4.\p <b, d>4 r8 | d,4.\p <a, fis>4 r8 | \pickE \pickC
  g,,4.\p <d b>4 r8 | b,,4.\p <b, d>4 r8 | \pickC \pickA
  \pickD cis,8\p e, a, e4 a,8 | \pickB \pickG
  fis,8\p a, d a4 d8 | \pickC \pickG a,,4.\mp <a, cis e>4 r8 |
  % The long strings carry the crest, so the guitar leaves the downbeat open.
  R2.*2 | r4. <d fis>4\pp r8 | r4. <cis e>4\p r8 |
  r8 <fis, b,>4\p r8 <b, d>4 | r8 <g, b,>4\p r8 <b, e>4 |
  r8 <g, b,>4\p r8 <b, d>4 | a,,4.\p <cis e>4 r8 |
  \pickG fis,8\p a, d fis4 a,8 | \pickE \pickC
  \pickG \pickB \pickE \pickA
  d,8\pp a, d r4. | \roadAnswer
  \pickD a,,8\p e, a, c4 e,8 | \pickG fis,8\p a, d fis4 a,8 |
  \pickE \pickC a,,8\p e, a, <b, d>4 g,8 | a,,4.\pp <e, a, cis>4 r8 |
}
bassSteps = \fixed c {
  d,4-.\mp r8 a,4-. r8 | d,4.-. r4. | fis,4-. e,8 d,4-. r8 | c4.-. g,4-. r8 |
  g,4-.\p r8 d4-. r8 | e,4.-. b,4-. r8 | c4.\< g,4-. r8 | a,4.\mp e4-. r8 |
}
pizzLine = \fixed c {
  \bassSteps
  d,4.\mp a,4-. r8 | a,4. e4-. r8 | g,4. d4-. r8 | fis,4. a,4-. r8 |
  e,4-.\p fis,8 g,4-. r8 | c4. g,4-. r8 | a,4. e4-. r8 | d4-. a,8 d,4-. r8 |
  R2.*4 | g,4.\p d4-. r8 | b,4. fis4-. r8 | c4. g,4-. r8 | a,4. e4-. r8 |
  d4.\mp a,4-. r8 | cis4. a,4-. r8 | b,4. fis4-. r8 | g,4. d4-. r8 |
  fis,4.\p a,4-. r8 | c4. e4-. r8 | g,4. b,4-. r8 | a,4-. b,8 cis4-. r8 |
  b,4.\p r4. | g,4. r4. | d4. r4. | a,4. r4. |
  b,4.\p fis4-. r8 | e4. b,4-. r8 | g,4. d4-. r8 | a,4. e4-. r8 |
  g,4.\mp d4-. r8 | fis,4. a,4-. r8 | e,4. b,4-. r8 | c4. e4-. r8 |
  g,4.\p d4-. r8 | b,4. fis4-. r8 | e4-. d8 b,4-. r8 | a,4. e4-. r8 |
  \bassSteps
  d,4.\mp a,4-. r8 | a,4. e4-. r8 | g,4. d4-. r8 | fis,4. a,4-. r8 |
  e,4-.\p fis,8 g,4-. r8 | c4. g,4-. r8 | a,4. e4-. r8 | a,4.-.\pp r4. |
}
bassoonLine = \fixed c {
  R2.*8 | fis4.\p\<( a4 fis8) | e4.( a4 c'8) | b4.\mp( g4 d8) | a4.\>( fis4\p) r8 |
  g4.\p( e4 b,8) | c4.( g4 e8) | d4.\>( cis4 a,8) | d4.\pp r4. |
  g,4.\pp r4. | fis4.\pp r4. | e4.\pp r4. | c4.\pp r4. |
  b,4.\pp( d4 g8) | fis4.( d4 b,8) | e4.\pp( g4 e8) | cis4.( a,4) r8 |
  R2.*8 |
  b,4.\p( d4 fis8) | g4.( b4 g8) | fis4.\mp( d4 fis8) | e4.( cis4 a,8) |
  d4.\mp( fis4 d8) | e4.( g4 e8) | d4.\>( b,4 d8) | cis4.\p r4. |
  R2.*4 | d4.\p\<( b,4 d8) | fis4.( d4 b,8) | g4.\mp( e4 b,8) | cis4.\>( e4\p) r8 |
  R2.*8 | fis4.\p( d4 fis8) | e4.( a4 c'8) | b4.\<( g4 d8) | a4.\mp( fis4 d8) |
  g4.\>( e4 b,8) | c4.\p( e4 g8) | g4.( d4 b,8) | cis4.\pp r4. |
}
bowLine = \fixed c' {
  R2.*24 | fis2.\pp\<( | e2. | d2. | b,2.\p) |
  a,4.( d4 fis8) | e2.( | d4. g4 fis8 | e2.) |
  <d fis>2.\p\<( | <d g>4. <g b>4. | <fis a>4.\mf <a d'>4. | <a cis'>4. <e a>4.) |
  <fis b>4.\mp( <d fis>4.) | <e g>2.( | <d g>4. <g b>4. | <e cis'>2.) |
  <g b>2.\mp\<( | <fis a>2. | <g b>2.\mf | <g c'>2.) |
  <g b>4.\>( <d g>4.) | <d fis>2. | <b, e>2.( | <cis e>2.\p) |
  <d a>2.\p( | <d b>2. | <fis a>2. | <e g>2.) |
  d2.\>( | b,2. | c2. | cis2.\pp) | R2.*8 |
}
music = <<
  \new Staff \with \fiddle { \isle \tempo "With an easy lilt" 4. = 80 \fiddleLine }
  \new Staff \with \englishHorn { \isle \reedLine }
  \new Staff \with \stringsSoft { \isle \bowLine }
  \new Staff \with \guitar { \isle \clef "treble_8" \guitarLine }
  \new Staff \with \bassoon { \set Staff.midiMaximumVolume = #0.64 \isle \clef bass \bassoonLine }
  \new Staff \with \pizz { \set Staff.midiMaximumVolume = #0.78 \isle \clef bass \pizzLine }
>>
\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
