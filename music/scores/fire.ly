%% @title  The Cinder Stair
%% @room   hall
%% @wet    0.22
%% @lufs   -17
%% @bright -0.18
%% @humanize 0.58
\version "2.24.0"
\include "../lib/orchestra.ily"
#(set-global-staff-size 13)
\header { title = "The Cinder Stair" subtitle = "Volcano Island" }
stair = { \key e \phrygian \time 3,2 5/4 }

% Five footfalls, in groups of three and two. The last two carry the tune uphill.
embers = \fixed c {
  e8\mp-> b,-. e-. f( e) b,-. g4-- r8 b,-. |
  f8\p-> c-. f-. a( g) c-. f4-- e8( c) |
  e8\mp-> b,-. e-. g( f) b,-. e4-- r8 g-. |
  e8-> b,-. e-. g( e) b,-. d4-- a,8( d) |
}
celloSteps = \fixed c {
  \embers
  c8\mp-> g,-. c-. e( d) g,-. c4-- e8( g) |
  b,8-> g,-. b,-. d( b,) g,-. d4-- g8( d) |
  f8\<-> c-. f-. a( g) c-. f4-- e8( c) |
  b,8\mf-> f-. b,-. d( f) b,-. d4\> r4\! |
  e4\mp-> b,2\p-- e4 g8( b) |
  d8\p-> a,-. d-. f( e) a,-. d4 a,8( d) |
  f8-> c-. f-. a( g) c-. f4 e8( c) |
  e8-> b,-. e-. g( e) b,-. e4 r4 |
  a,4\mp-> e2\p-- a,4 c8( e) |
  c8-> g,-. c-. e( g) e-. c4 g,8( c) |
  f8\<-> c-. f-. a( g) c-. f4 c8( f) |
  b,8\mf-> fis-. b,-. dis( fis) b,-. dis4\> r4\! |
  % Ember bed: bowed, connected, only a trace of the original footfalls.
  e2.\pp\<( f4 g\p) | e2.\>( b,2\pp) |
  d2.\pp( f4 e) | c2( b,4 a,2) |
  a,4\p( c8 f) a,4 c2 | g,4( c8 e) g,4 b,2 |
  f8\p c f4( a) g4( f) | b,8\< fis b, dis fis4 b,4\mp r8 dis |
  % The last two bars follow the horn's falling bass, then the raised leading tone.
  e8\mp-> b,-. e-. f( e) b,-. g4-- r8 b,-. |
  f8\p-> c-. f-. a( g) c-. f4-- e8( c) |
  e8\mp-> b,-. e-. g( e) b,-. c4-- g,8( c) |
  b,8\p-> fis-. b,-. dis( fis) b,-. dis4-- r4 |
  c8\mp-> g,-. c-. e( d) g,-. e4-- g8( e) |
  a,8-> e-. a,-. c( b,) e-. c4-- b,8( a,) |
  f8\>-> c-. f-. a( g) c-. f4-- e8( c) |
  f8\p-> c-. f-. g( f) c-. b,8( dis) r4 |
}

summitHorn = \fixed c' {
  r2. b,4\mf( c) | a,2.\>( g,4\p) r4 |
  r4 b,4\mf( e4.) f8( e4) | g2( e4) d4.\>( b,8\p) |
  e2\mf( g4) a4.( g8) | d2.\mp\<( g4 b\mf) |
  a4.\mp( g8 f4) e4( c) | d2.\>( b,4\p) r4 |
  % Give the longer phrase to the trombone, answer it from a distance.
  R1*5/4*3 | r2. g4\pp( e) |
  R1*5/4*3 | r2. fis4\pp( dis) |
  R1*5/4*4 |
  r2. c4\pp( f) | e2.\p r2 | r2. f4\p( c) | dis2.\>( b,4\pp) r4 |
  % Bobert's four-bar theme in E Phrygian. The fifth beat is a breath or a tie.
  e2\mf-- b2-- r4 | a4.\mf( g8 f4 g2) |
  e2\mf( c2.) | b,1\> r4\! |
  g4.\mf( e8 d4) e2 | c2( e4) a,2 |
  a,4.\mp( c8 f4) e4( c) | b,2.\> r2\! |
}

lowBrass = \fixed c {
  R1*5/4*4 |
  r2. g4\p-- r4 | r2. d4\p--( g) |
  r2 <f a>4\mp-. r4 <c f>4-. | <b, f>2.\> r2\! |
  \set Staff.midiMaximumVolume = #0.88
  b,4\mf( e4.) f8 g4( e) | a,2\<( d4) f4.( e8) |
  c4.\f( f8 a4) g4( f) | e2.\mf\>( b,4\mp) r4 |
  c4\mf( e4.) g8 a4( e) | g2( e4) d4( c) |
  c4.\<( f8 a4) g4( f) | fis2\f( dis4) b,4\mp r4 |
  \set Staff.midiMaximumVolume = #0.75
  R1*5/4*6 |
  r2. c2\p\< | dis2\mp( fis4) b,4-. r4 |
  r2. <e g>4\p-- r4 | r2. <c f>4-. r4 |
  g2\p( e4) c2 | dis2.\>( fis4\p) r4 |
  r2. <c e>4\mp-. r4 | r2. <c e>4-. r4 |
  c2.\p( a,2) | f2.\>( b,4\pp) r4 |
}

stoneBass = \fixed c {
  e,2.\mp-- r2 | f,2.\p-- r2 | e,2.\mp-- b,4 r4 | e,2. d,2 |
  c2.\mp g,4 r4 | g,2. d4 r4 | f,2.\<( c2) | b,,2.\mf\> r2\! |
  e,2.\mp b,4 r4 | d,2. a,4 r4 | f,2. c4 r4 | e,2. r2 |
  a,2.\p e4 r4 | c2. g,4 r4 | f,2.\<( c2) | b,,2.\mf\> r2\! |
  R1*5/4*4 |
  a,2.\pp r2 | g,2.\p r2 | f,2.\<( c2) | b,,2.\mp r2 |
  e,2.\mf b,4 r4 | f,2.\mp c4 r4 | e,2. c2 | b,,2.\>( fis,4\p) r4 |
  c2.\mp g,4 r4 | a,2. e4 r4 | f,2.\> c2\p | f,2.\p b,,4 r4 |
}

ashLine = \fixed c' {
  R1*5/4*4 |
  g2.\p\<( e2) | b2.\mp( g4 d) | a2.\<( c'4 b) | a2\mp\>( f4 d2\p) |
  g2.\p( b2) | a2( f4) d2 | a2.\<( c'4 a) | b2.\mp\>( g4\p) r4 |
  e2.\p( a2) | g2( e4) d4( e) | f2.\<( a2) | fis2\mp\>( dis4 b,2\p) |
  % The pulse recedes and the viola takes a five-beat cantilena.
  a4.\mp( g8 f4) c'2 | b2\<( g4) e4.( f8) |
  a2.\mf( d'4 c') | e'2~\> e'8( c'8) b4( a\p) |
  \set Staff.midiMaximumVolume = #0.84
  c'4.\mf( b8 a4) f2 | g2.( e4 d) |
  c'2.\mp\<( a4 f) | fis2\mf( a4) b4-- r4 |
  \set Staff.midiMaximumVolume = #0.75
  g2.\mp( e2) | f2( a4) c'2 | b2.\>( g2) | fis2\p( dis4) b,2 |
  g2.\mp( e4 g) | a2( e4) c2 | f2.\>( a4 g) | f2\p( c4) b,4 r4 |
}

kettle = \fixed c {
  R1*5/4*2 | e,4\p r2 r2 | r2. d4\p r4 |
  R1*5/4 | g,4\mp r2 r2 | f,4\p r2 r2 | b,2.:16\pp\< b,4\mp r4 |
  e,4\mp-> r2 r2 | R1*5/4 | f,4\mp r2 r2 | e,4\p r2 r2 |
  a,4\mp r2 r2 | R1*5/4 | f,4\p r2 r2 | b,2.:16\pp\< b,4\mp r4 |
  R1*5/4*6 | f,4\pp r2 r2 | r2. b,4:16\pp b,8\ppp r8 |
  e,4\mf-> r2 b,4\p r4 | f,4\mp r2 r2 | e,4\p r2 r2 | b,2.\mp r2 |
  R1*5/4 | a,4\p r2 r2 | f,4\p r2 r2 | r2. b,4\p r4 |
}

hideDrum = \fixed c {
  r4 e4\p r4 r8 e e4 | r2. e4\mp r4 |
  e4\mp r4 e8\p e r2 | r2. e4\mp e8\p r |
  c4\mp r2 r8 c\p c4 | r2. d4\mp r4 |
  f4\mp r2 r4 f8 f | b,4\mp r2 r2 |
  e4\mp r2 r2 | r2. d4\p d8 r |
  f4\mp r4 f8\p f r2 | r2. e4\mp r4 |
  c4\mp r2 r8 c\p c4 | r2. d4\mp r4 |
  f4\mp r2 r4 f8 f | b,4\mp r2 r2 |
  R1*5/4*4 |
  r2. c4\pp r4 | r2. c4\p r4 | f4\mp r2 r4 f8 f | b,4\mp r4 b,8\p b, r2 |
  e4\mf r2 r8 e\mp e4 | r2. e4\mp r4 |
  e4\mp r4 e8\p e r2 | b,4\mp r2 r2 |
  c4\mp r2 r8 c\p c4 | r2. c4\p r4 | f4\p r2 r2 | r2. b,4\p r4 |
}
smoke = \drummode {
  R1*5/4*7 | r2. cymr2:16\pp\< |
  cymr4\mp r2 r2 | R1*5/4*6 | r4 cymr4:16\p\> cymr4:16\pp r2 |
  R1*5/4*7 | r1 cymr4\pp |
  cymc4\p r2 r2 | R1*5/4*5 | cymr2.:16\pp\< cymr4\p r4 | R1*5/4 |
}

music = <<
  \new Staff \with \horns { \stair \tempo 4 = 112 \summitHorn }
  \new Staff \with \trombones { \clef bass \stair \lowBrass }
  \new Staff \with \tuba { \set Staff.midiMinimumVolume = #0.3 \set Staff.midiMaximumVolume = #0.9 \clef bass \stair \stoneBass }
  % The stone bass an octave lower on the contrabasses, so the low notes are felt.
  \new Staff \with \basses { \set Staff.midiMinimumVolume = #0.35 \set Staff.midiMaximumVolume = #1.0 \clef bass \stair \transpose c c, \stoneBass }
  \new Staff \with \violas { \clef alto \stair \ashLine }
  \new Staff \with \cellos { \clef bass \stair \celloSteps }
  \new Staff \with \taiko { \set Staff.midiMaximumVolume = #0.76 \clef bass \stair \hideDrum }
  \new Staff \with \timpani { \stair \kettle }
  \new DrumStaff \with \percussion { \set Staff.midiMaximumVolume = #0.61 \time 3,2 5/4 \smoke }
>>
\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
