%% @title  Charibdis
%% @room   cave
%% @wet    0.24
%% @lufs   -16
%% @bright -0.15
\version "2.24.0"
\include "../lib/orchestra.ily"
\header { title = "Charibdis" subtitle = "Bobert the Adventurer · The flooded sea cave" }

% D Dorian, 36 bars at 120. The beast traces D–F–B–G: a short rise,
% a much wider one, then a fall. Its shadow arrives late and low.
%  1–8   Soundings. Cellos stretch the four pitches over two bars;
%        on the second pass the basses answer from farther down.
%  9–12  A low bassoon sings through the spaces between the bows.
% 13–16  Cellos squeeze the shape into one bar, then half a bar.
% 17–20  First whirlpool. The current goes into triplets under a violin arc.
% 21–24  The water breaks. A horn opens the wide interval into a bite;
%        muted trumpet cuts off its phrases and the tuba shifts the floor.
% 25–27  The water winds up again, quickening under the violin.
% 28–32  Second bite. The horn climbs past the first high note. The muted
%        brass takes one last snap in the space left by the horn.
% 33–36  Low bows again. The last open A points back down to the first D.

waterTime = { \key d \dorian \time 4/4 }
teeth = { d8-. f-. b( g) }
undertow = { \tuplet 3/2 { d8( f b) } g8-. r }

celloLine = \fixed c {
  \clef bass
  d,2.\p r4 | f,4. b,8( g,2) |
  d,2\< r4 f,4 | b,2\mp( g,4) r4 |
  ees,2.\p r4 | ges,4. c8( aes,2) |
  d,2 r4 f,4 | b,4.( g,8) r4 a,4-- |
  d,4\mp r4 f,4 r4 | b,4. g,8 r2 |
  c4 r4 ees4 r4 | a,4( f,4) r2 |
  d4.\mf f8 b4( g) | ees4. ges8 c'4( aes) |
  <>\mf \teeth r4 a,8( c) | d8-. f-. b( g) ees-. ges-. c'( aes) |
  <>\mp \undertow \undertow | \transpose d ees { \undertow } r4 aes8( ges) |
  \undertow \transpose d c { \undertow } | a,8( e g cis') a4-> r4 |
  d4.\mf f8 b4( g) | bes,4 r8 f a4( e) |
  c4. ees8 a4( f) | a,4 e8( g) cis'4 r4 |
  <>\mp \teeth r4 g8( f) | ees8-. ges-. c'( aes) \transpose d ees { \undertow } |
  \undertow a,8( e g cis') |
  d4.\f f8 b4( g) | ees4 r8 ges c'4( aes) |
  f4. aes8 d'4( bes) | a,4. e8 g4( cis') | d2\mf r2 |
  d,2.\mp r4 | f,4. b,8( g,2) |
  d,2\p r4 f,4 | a,2.\> e,4\pp |
}

bassLine = \fixed c {
  \clef bass R1*3 | r2 d,4\pp r4 |
  ees,,2\p r2 | R1 | d,,2.\p r4 | r2 g,,2\pp |
  R1*3 | a,,4\p r2. |
  d,,2\mp r2 | ees,,2 r2 | d,,4 r2. | a,,4. e,8 r2 |
  d,,2\mp r2 | ees,,2 r2 | g,,4 r4 c,4 r4 | a,,2. r4 |
  d,,2->\mf r4 a,,4 | bes,,2 r2 | c,2 r4 g,,4 | a,,4 r2. |
  d,,2\p r2 | ees,,2 r2 | a,,2\< e,4\mf r4 |
  d,,2->\mf r2 | ees,,4 r2. | f,,2 r4 c,4 | a,,4 r4 e,4 r4 | d,,2.\> a,,4\p |
  R1*2 | d,,2\pp r2 | R1 |
}

reedLine = \fixed c {
  \clef bass R1*7 | r2 r4 a,4\ppp |
  f2.\mf( b,4 | d4. a,8 g,2) |
  ees2.\<( a,4 | c2\f\> a,4\mp) r4 |
  R1*3 | r2 ees4\p( c) |
  R1 | r2 ges2\p | R1 | r4 e2\mp\> cis4\p |
  R1 | r2 f4\mp( e) | R1 | cis2\mp r2 |
  R1*3 |
  r2 a,4\mp( d) | ges2 r2 | r2 aes4( f) | e2 r2 | r2 g,4\p( f,) |
  R1*4 |
}

spiral = \fixed c' {
  R1*8 | R1*4 |
  r2 a2\pp | r2 bes2 | r2 d'4\p( a) | ees'2( c'4) r4 |
  f4.\mf( b8 d'4 a) | ges4.( c'8 ees'4 bes) |
  b8( d' g' f') e'4.( b8) | cis'2\<( e'4\f) r4 |
  R1 | r2 a2\p | r2 g4\mp( ees') | e'2\> cis'4\p r4 |
  f4.\mf( b8 d'4 a) | ges4( c'8 ees' f'4 ees'8 c') |
  b8( d' g' f') e'4\<( a'8\f) r8 |
  d'2\mp r2 | r2 ees'4( c') | f'2.( d'4) | e'2\> cis'4\p r4 |
  r2 a2\p | R1*4 |
}

harpLine = \fixed c' {
  R1*8 |
  R1*4 |
  r2 r4 f8\pp( b) | R1 | r2 r4 g8\p( d') | r2 aes8( ees' c' ges) |
  r4 d8\p( g b d' a f) | r4 ees8( aes c' ees' bes ges) |
  r4 g8( b d' f' e' b) | a8( cis' e' g' e'4) r4 |
  R1*4 |
  r4 d8\p( g b d' a f) | r4 ees8( aes c' ees' bes ges) |
  \tuplet 3/2 { e8( a cis' } \tuplet 3/2 { e' g' e') } cis'4 r4 |
  R1*4 | r2 r4 f8\pp( b) |
  R1*4 |
}

jaw = \fixed c' {
  R1*20 |
  f4.->\ff b8( a2) | r4 d'4-> c'8( a f4) |
  ees4.-> a8( g4 c') | b4( g8 e) cis2-> |
  R1*3 |
  f4.->\ff b8( d'2) | r4 ees'4-> c'8( aes ges4) |
  aes4.-> d'8( f'4. d'8) | e'2->( b4 cis') | d'2\> a4\mp r4 |
  R1*4 |
}

muteLine = \fixed c' {
  R1*20 |
  r2 r8 <d a>8-.\mf r4 | <f c'>8-> r8 r2. |
  r2 r4 <ees a>8-. r8 | r2 r8 <e b>8-> r4 |
  R1*3 |
  r2 r8 <f b>8->\f r4 | <ges c'>8-. r8 r2. |
  r2 r4 <aes d'>8-> r8 | r2 <g cis'>8-. r4. | r2. <f b>8->\mf r8 |
  R1*4 |
}

lowBrass = \fixed c {
  \clef bass R1*16 | R1*3 | r2 a,4\mp r4 |
  d,4->\f r2. | bes,,2\mf( f,4) r4 | c,4-> r2. | a,,4. e,8 r2 |
  R1*3 |
  d,4->\f r2. | ees,2\mf( bes,,4) r4 | f,4-> r2. | a,,2( e,4) r4 | d,2\> a,,4\p r4 |
  R1*4 |
}

keysLine = \fixed c {
  \clef bass R1*2 | r2 r4 d,8\pp r8 | R1 |
  R1 | r2 aes,,4\pp r4 | R1*2 |
  R1*4 |
  r2 d,8\p r4. | r2 ees,8 r4. | d,8 r8 r2. | r2 a,,4 r4 |
  R1*3 | r2 r4 a,,8\mp r8 |
  <d,, a,,>4->\mf r2. | r2 bes,,8\mp r4. | c,4 r2. | r2 a,,4 r4 |
  R1*3 |
  <d,, a,,>4->\mf r2. | r2 ees,8 r4. | <f,, c,>4 r2. | r4 a,,4 r2 | d,4\p r2. |
  R1*4 |
}

kettles = \fixed c {
  \clef bass R1*15 | r2. a,8\pp r8 |
  R1*3 | r2. a,8\pp a,8\p |
  d4->\mf r2. | R1 | r2 g,4\mp r4 | a,4 r2. |
  R1*2 | r2 a,4:32\p\< a,8\f r8 |
  d4->\f r2. | R1 | f4\mf r2. | r2 a,4:32\mp r4 | d4\mf r2. |
  R1*4 |
}

waterMusic = <<
  \new Staff \with \bassoon { \tempo 4 = 120 \waterTime \reedLine }
  \new Staff \with \horns { \waterTime \jaw }
  \new Staff \with \trumpets \with {
    instrumentName = "Muted trumpets" shortInstrumentName = "M.Tpt."
    midiInstrument = "muted trumpet"
  } { \waterTime \muteLine }
  \new Staff \with \tuba { \waterTime \lowBrass }
  \new Staff \with \timpani { \waterTime \kettles }
  \new Staff \with \piano { \waterTime \keysLine }
  \new Staff \with \harp { \waterTime \harpLine }
  \new StaffGroup <<
    \new Staff \with \violinsI { \waterTime \spiral }
    \new Staff \with \cellos { \waterTime \celloLine }
    \new Staff \with \basses { \waterTime \bassLine }
  >>
>>
\score { \waterMusic \layout { } }
\score { \articulate \unfoldRepeats \waterMusic \midi { } }
