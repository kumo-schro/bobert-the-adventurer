%% @title   The Well Beneath the Mountain
%% @room    cave
%% @wet     0.41
%% @lufs    -18.5
%% @bright  -0.25
%% @humanize 0.65
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "The Well Beneath the Mountain" subtitle = "Bobert the Adventurer · Cave" }

caveTime = { \key d \dorian \time 4/4 }

% The cello starts on the second footfall. Its little falling semitone
% becomes a rising sixth when the passage opens into the cistern.
caveSong = \fixed c' {
  r2 r4 a,4\p( | c2.\< b,4 | a,4.\mp g,8 e,4\> f,4) | d,2.\p r4 |
  r4 a,4\p( c4. b,8 | d2\< e4 g4 | f4.\mp e8 c4\> b,4) | a,2\p r2 |
  g,4\mp( e2\< d4 | c2\mf b,4 a,4 | g,4.\> a,8 c2~ | c2\p) r2 |
  r4 e4\p( g4.\< a8 | b2.\mf) r4 | r4 d4\mp( e4.\> d8 | a,2\p) r2 |
  % Bobert, far from home. Keep the fifth bare above the piano.
  d,2\mp( a,2 | g,4. f,8 e,4 f,4 | d,2\> b,,2 | a,,2.\p) r4 |
  r2 r4 c4\p( | b,2\< e4 d4 | c4.\mp b,8 a,4\> g,4) | e,2\pp r2 |
}

caveKeys = \fixed c' {
  \clef bass
  d,,4\p-- r8 a,8( e4) r4 | r4 f,8\pp( a,8) d2-- |
  c,4\p-- r8 g,8( d4) r4 | r2 a,8\pp( c8 g,4) |
  d,,4\p-- r8 a,8( e4) r4 | f,,4\p-- r8 c,8( g,4 a,4) |
  g,,4\p-- r8 d,8( a,4 b,4) | a,,2\pp e,4 r4 |
  r8 b,8\p( d4 g4\< a4) | r4 e,4\mp( g4 b,4) |
  r8 f,8\p( a,4 c4 e4) | c,2\> g,4\pp( d4) |
  r8 g,8\p( c4 e4 g4) | r8 d8\mp( g4 fis4 d4) |
  e,4\p( b,8 d8 g4\> f4) | a,,2\pp e,4 r4 |
  d,,4\p-- r8 a,8( e4) r4 | c,4\p-- r8 g,8( d4) r4 |
  r4 g,,4\pp( d,4 g,4) | r2 e,4\pp( b,4) |
  f,,4\p-- r8 c,8( g,4) r4 | g,,4\p-- r8 d,8( a,4) r4 |
  c,2\p g,4\> e,4 | a,,4\pp-- r8 e,8\pp( a,4) r4 |
}

caveFloor = \fixed c' {
  \clef bass
  R1*2 | a,,1\pp\< | g,,2\p\> a,,2\pp |
  d,1\pp~ | d,2 c,2 | b,,2\< g,,2 | a,,2\p\> e,2\pp |
  g,,1\p | e,,2( b,,2) | f,,1\< | c,2\mp\> b,,2\p |
  c,1\pp\< | b,,2\p d,2 | e,2( g,4 f,4) | e,2\> a,,2\pp |
  R1*2 | g,,1\pp | e,,2 r2 |
  f,,1\pp\< | g,,2\p b,,2 | c,2\> g,,2\pp | R1 |
}

caveChimes = \fixed c' {
  R1 | r2. e''8\pp-. r8 | R1 | r4 a'8\pp-. r8 r2 |
  R1*3 | r2 d''8\p-. r4 a'8\pp-. |
  R1*3 | r2. r8 g''8\pp-. |
  R1*2 | r4 b'8\pp-. r8 r2 | R1 |
  R1*3 | r2. e''8\pp-. r8 |
  R1*2 | r2 g'8\pp-. r4. | R1 |
}

caveAir = \fixed c' {
  R1*8 |
  b,1\pp\< | c2\p( b,2) | a,1\> | g,2\pp r2 |
  R1 | r2. d4\p( | c2\< b,4 d4 | e2\mp b,4\pp) r4 |
  R1*8 |
}

caveMusic = <<
  \new Staff \with \soloCello { \clef bass \caveTime \tempo "Quietly, with space" 4 = 64 \caveSong }
  \new Staff \with \celesta { \caveTime \caveChimes }
  \new Staff \with \choir { \caveTime \caveAir }
  \new Staff \with \piano { \caveTime \caveKeys }
  \new Staff \with \stringsSoft { \caveTime \caveFloor }
>>

\score { \caveMusic \layout { } }
\score { \articulate \unfoldRepeats \caveMusic \midi { } }
