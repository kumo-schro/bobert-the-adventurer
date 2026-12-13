%% @title The Dream Keeper's Orrery
%% @room dream
%% @wet 0.31
%% @bright -0.3
%% @humanize 0.8
%% @lufs -18
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "The Dream Keeper's Orrery" subtitle = "Dream dimension" }
#(set-global-staff-size 15)

sky = { \time 3/4 \key f \lydian }
% Each bar is one slow pulse. The long notes and the holes between
% constellations let the harp and celesta throw light across the stereo field.
starCall = \fixed c'' {
  r8 a4.\p\<( b4 | e'2.\mp) | d'2( b4 | g2.\p) |
  r4 c'2\p( | a2 g4 | fis2.\< | gis2.\mp) |
}
starAnswer = \fixed c'' {
  cis'2.\mp( | b2 gis4 | e2.\> | fis2\p) r4 |
  r4 g4\p( a | e'2 d'4 | b2.\> | c'2\pp) r4 |
}
keysLine = \fixed c'' {
  % 1–16. The shrine call; A major slips in under the held common E.
  \starCall \starAnswer
  % 17–32. The call changes hands; small falling arpeggios answer from above.
  \set Staff.midiMaximumVolume = #0.56
  R2.*2 | r4 e'\p( b | g2.) | R2.*2 | r4 fis'\p( cis' | a2.) |
  d'4\p\<( fis' a' | e'2\mp) r4 | R2.*2 |
  r4 d'\p( a | g2 fis4 | e2.\> | g2\pp) r4 |
  % 33–48. Waltz version of Bobert's Theme. Preserve the dotted turn.
  \set Staff.midiMaximumVolume = #0.92
  f2.\mp\<( | c'2.\mf) | bes4.\>( a8 g4 | a2.\mp) |
  f2.\mp( | d2. | c2.~ | c2) r4 |
  R2.*2 | r4 e'\pp( b | a2.) | R2.*2 | r4 fis'\p( cis' | b2.) |
  % 49–64. Leave the rising line to the choir.
  R2.*8 |
  r4 a\p( d' | fis'2.) | R2.*2 | r4 gis\pp( b | e'2.\>) | R2.*2\! |
  % 65–80. Weightless exchange, then the high answer turns home.
  a'2.\p\>( | e'2\pp) r4 | R2.*2 | fis'2.\p( | cis'2) r4 | R2.*2 |
  \starAnswer
  % 81–96. Return; the end of the call opens in a different direction.
  \starCall
  cis'2\mp( e'4 | fis'2.) | e'2( b4 | cis'2.\p) |
  a2.\p( | g2 b4 | d'2.\> | c'2\pp) r4 |
  % 97–112. A few close reflections over a C pedal.
  R2.*2 | r4 e'\pp( b | g2.) | R2.*2 | r4 d'\pp( a | f2.) |
  R2.*4 | r4 g\pp( b | d'2.) | e'2\>( c'4\ppp) | R2. |
}
% Rocking open fifths become little three-note ladders. A lettered cell
% lasts two bars, and its second bar always leaves room for the resonance.
floatF = \fixed c' { f,2\p c4 | g4( a2) | }
floatG = \fixed c' { g,2\p d4 | a4( b2) | }
floatA = \fixed c' { a,2\p e4 | b4( cis'2) | }
floatD = \fixed c' { d,2\p a,4 | e4( fis2) | }
floatC = \fixed c' { c,2\p g,4 | d4( e2) | }
moonArc = { \floatF \floatG \floatF \floatD \floatA \floatA \floatG \floatC }
harpLine = \fixed c' {
  r8 f,4.\pp c4 | g4( a2) | \floatG \floatF \floatD
  \floatA \floatA \floatG \floatC
  f,4\p( c g | a2) r4 | e,4\p( b, g | b2) r4 |
  d,4\p( a, f | a2) r4 | a,4\p( e b | cis'2) r4 |
  \floatD \floatA \floatG \floatC
  % The hero walks down an F, B-flat, D minor, C stair.
  f,2.\p( | a,2 c4) | bes,2.\<( | c2.\mp) |
  d,2.\p( | f,2 a,4 | c2.\> | g,2\pp) r4 |
  \floatF \floatC \floatD \floatG
  % One pendulum swing per pair until the choir reaches G; then the harp rolls again.
  d,2.\pp | r2 a4 | c,2. | r2 g4 |
  f,2.\pp | r2 a4 | g,2. | r2 d'4 |
  d,4\p( a, d | fis a d') | b,4( fis b | d' a fis) |
  e,4\pp( b, e | gis2 b4) | a,2( e4 | cis'2) r4 |
  \floatA \floatF \floatD \floatG \floatA \floatA \floatG \floatC
  \moonArc
  \floatF \floatG d,2.\p | a,2 d4 | \floatD
  c,2.\pp( | g,2 c4) | r4 e\pp( g | d'2.) |
  c,2.\pp( | g,2 b,4) | <e g>4\ppp r2 | R2. |
}
veilLine = \fixed c' {
  r8 c'4.\pp\<( e'4~ | e'2. | d'2.\p | b2.) |
  a2.\>( | g2.\pp) | R2.*2 |
  e'2.\pp( | cis'2. | b2. | gis2.) | g2.\p( | b2. | a2.\> | g2.\pp) |
  % The strings borrow the celesta's call, an octave lower.
  \set Staff.midiMaximumVolume = #0.85
  a2\mf\<( b4 | e'2.\f) | d'2( b4 | g2.\mf) |
  f2.\mp( | a2 c'4 | cis'2.\< | e'2.\mf) |
  fis'2.\mf( | e'2 cis'4 | b2. | a2.\mp) |
  g2.\mf( | d'2 b4 | a2.\> | g2.\mp) |
  \set Staff.midiMaximumVolume = #0.7
  a2.\p( | g2. | f2.\< | e2.\mp) | d2.\p( | f2. | e2.\> | d2.\pp) |
  a2.\pp( | b2. | c'2. | g2.) | fis2.\p( | a2. | b2.\> | g2.\pp) |
  f2.\pp( | a2. | g2. | e2.) | a2.( | c'2. | b2.) | R2. |
  d'2.\p( | cis'2. | b2. | fis2.) | e2.\>( | b2. | cis'2. | a2.\pp) |
  e'2.\pp( | cis'2. | c'2. | a2.) | fis2.\p( | a2. | b2. | d'2.) |
  cis'2.\p( | e'2. | b2. | gis2.) | g2.( | d'2. | b2.\> | g2.\pp) |
  c'2.\pp\<( | e'2. | d'2.\p | b2.) | a2.( | g2. | fis2. | a2.) |
  e'2.\p( | cis'2. | b2. | gis2.) | a2.( | b2. | g2.\> | e2.\pp) |
  R2.*8 | g2.\pp\<( | a2. | b2.\p | g2.) | e2.( | d2. | g2\> e4\ppp) | R2. |
}
% The cello only casts a shadow under the hero and the star choir.
% Its downward steps give the high, near-stationary voices a sense of lift.
celloLine = \fixed c {
  R2.*32 |
  f,2\pp r4 | a,2 r4 | bes,2 r4 | c2 r4 |
  d4\pp r2 | a,4 r2 | g,4 r2 | R2. | R2.*8 |
  d2.\pp | R2. | e2.\pp | R2. | f2.\pp | R2. | d2.\pp | R2. |
  fis,2\pp r4 | R2. | b,2\pp r4 | R2. | e2\pp r4 | R2. | a,4\pp r2 | R2. |
  R2.*48 |
}
voicesLine = \fixed c' {
  R2.*8 | a2.\pp\<( | b2. | cis'2.\p | b2.) | d'2.( | b2. | g2.\> | e2.\pp) |
  R2.*16 | R2.*8 |
  c'2.\pp\<( | a2. | g2. | e2.) | a2.\p( | fis2. | g2.\> | b2.\pp) |
  % B. A vocalise grows out of the last note of the shrine call.
  \set Staff.midiMaximumVolume = #0.95
  d'2.\mf\<( | f'2.\f | e'2 d'4 | b2.\mf) |
  c'2.\mf( | e'2. | d'2.\mp\< | g'2\mf\<~ <b g'>4\f) |
  fis'2.\f( | e'2 d'4 | fis'2. | d'2.\mf) |
  b2.\mf( | gis2. | <e a>2.\> | <cis a>2\mp) r4 |
  \set Staff.midiMaximumVolume = #0.65
  cis'2.\p( | e'2. | c'2. | a2.) | R2.*4 |
  a2.\pp\<( | cis'2. | e'2.\mp | b2.) | d'2.\>( | b2. | g2. | e2.\pp) |
  R2.*8 | a2.\pp\<( | b2. | cis'2.\p | e'2.) | d'2.\>( | b2. | g2. | e2.\pp) |
  R2.*16 |
}
sparkLine = \fixed c''' {
  R2.*6 | r2 a4-.\pp | R2. | R2.*6 | r4 e2\pp | R2. |
  R2.*4 | r2 a4-.\pp | R2.*3 | r2 fis4-.\p | R2.*3 | r2 d4-.\pp | R2.*3 |
  R2.*7 | r2 g4-.\ppp | R2.*4 | r2 a4-.\pp | R2.*3 |
  R2.*6 | r2 b4-.\pp | R2. | r2 fis4-.\pp | R2.*7 |
  R2.*2 | r2 c'4-.\pp | R2.*3 | r2 b4-.\pp | R2. | R2.*8 |
  R2.*6 | r2 a4-.\pp | R2. | R2.*4 | r2 d4-.\pp | R2.*3 |
  r2 a4-.\pp | R2.*5 | r2 fis4-.\pp | R2.*9 |
}
music = <<
  \new Staff \with \celesta { \set Staff.midiMaximumVolume = #0.92 \sky \tempo "In one, weightlessly" 2. = 80 \keysLine }
  \new Staff \with \flute { \sky \transpose c' c \sparkLine }
  \new Staff \with \choir { \sky \voicesLine }
  \new Staff \with \stringsSoft { \sky \veilLine }
  \new Staff \with \soloCello { \sky \clef bass \celloLine }
  \new Staff \with \harp { \set Staff.midiMaximumVolume = #0.53 \sky \harpLine }
>>
\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
