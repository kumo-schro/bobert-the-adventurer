%% @title  The King's Two Gates
%% @room   hall
%% @wet    0.22
%% @bright -0.15
%% @lufs   -17
\version "2.24.0"
\include "../lib/orchestra.ily"
#(set-global-staff-size 12)
\header { title = "The King's Two Gates" }
courtTime = { \key es \major \time 4/4 }
% The public face of the court. The rest of the pavane borrows the little dotted bow.
royalCall = \fixed c' {
  bes,4--\mf es8.\<( f16 g4--) bes4->\! | as8.\>( g16 f8. es16 f2--)\mp |
}
courtTrumpet = {
  \royalCall
  \fixed c' {
    r4 g8.\mp\<( as16 bes4) es'4-- | d'4.\mf( c'8 bes4) r4 |
    R1*6 | R1 | r2. g8.\pp( bes16) |
    R1*12 |
    r2. bes8.\p( es'16) | d'4\p( bes8. as16 g4) f-- |
    r4 as8.\mp( bes16 c'4--) es' | d'2\>( bes4) r4\! | R1*4 |
  }
}
courtHorn = \fixed c' {
  es2\mp\<( g4) f | f4\>( es d2)\p |
  es4.\mp( f8 g4--) as-- | f4( es8 d bes,4) r4 |
  R1*2 | r2 f4\pp( d) | R1 |
  R1*2 | c2\pp( es4 f) | es2\>( bes,4) r4\! |
  R1*8 | R1 | r2 es4\pp( c) | as,2( c4 es) | f2\>( d4) r4\! |
  bes,4--\mf es8.\<( f16 g4--) bes4->\! | as8.\>( g16 f8. es16 d2)\mp |
  es4.\mp( c8 as,4) c | d2\>( bes,4) r4\! |
  R1*2 | r2 f4\pp( g) | f4\>( es d8)\ppp r4. |
}
courtTrombone = \fixed c {
  es2\mp\<( bes4) g | as4\>( es bes,2)\p |
  c4.\mp( es8 g4) as-- | bes4( as8 f bes,4) r4 |
  R1*8 | R1*12 |
  es2\mp\<( g4) bes | bes4\>( as f2)\p |
  as4.\mp( g8 f4 es) | bes,2\>( f4) r4\! |
  R1*3 | bes,2\pp r2 |
}
courtViolin = \fixed c' {
  g2\mp\<( bes4) es'-- | c'4\>( bes as2)\p |
  g8\mp( bes es' d' c'4) bes-- | as8( g f es d4) r4 |
  % The processional: a long first step, then a tiny flourish at the heel.
  bes4.\mf( g8 es4) f8.( g16) | as4( c'8 bes g4) es'-- |
  d'8.\mf( c'16 bes4 f4) as-- | g2\>( es4) r8 bes\! |
  c'4.\mf( as8 es4) g8.( as16) | bes4( g8 f es4) d'-- |
  c'8.\mf( bes16 as4 f8 g as f) | g2\>( es4) r4\! |
  % Leave the streets to the oboe and bassoon. A high thread reappears at Eastgate.
  R1*4 | es'2\pp( c'2) | d'2\pp( bes4 g) | as2\pp( g4 f) | g2\>( c'4) r4\! |
  bes4.\mp( g8 es4) f8.( g16) | as4\<( c'8 bes as4) es'-- |
  c'4\mf( as8 g f4) c'-- | d'2\>( bes4) r4\! |
  g'2\p( es'4 bes) | f'4\pp( d'8 bes g4 bes) |
  c'8\mp( es' as' g' f'4) es'-- | d'2\>( bes4) r8 bes\! |
  c'4.\mf( as8 es4) g8.( as16) | bes4( g8 f es4) bes-- |
  as4.\mp( f8 c'4 as) | f4\>( es8 d f4) r4\! |
}
courtOboe = \fixed c' {
  R1*3 | r2 bes4\p( d'8 es') |
  g4.\p( es8 bes,4) r4 | c'2\<( bes4) g | f4.\mp( g8 as4) f | es2\>( g4) r4\! |
  R1*2 | as4.\p\<( g8 f4) d | es2\>( g4) r4\! |
  % Westgate, in C minor: after the herald's rigid dotted rhythms, an unhurried voice.
  g4.\mf( es8 c4) d | es2( g4 as) | f4.\mp( es8 d4) c | b,2\>( d4) r8 g\! |
  as4.\mf( c'8 es'4) c' | bes4( g8 as bes4) d' |
  c'8.\mp( bes16 as4 f4) d | es2\>( c4) d8\p( f) |
  es4.\p( f8 g4) bes-- | c'2\<( as4 es) | f4.\mp( g8 as4) c' | bes2\>( f4) r4\! |
  R1*4 | es'2\p\<( c'4 as) | g8\mp( bes es' d' bes4) g | f4\>( as8 g f4 es) | d2\p r2 |
}
courtBassoon = \fixed c {
  R1*4 | r2 g4\pp( es) | as4( es8 f g4) es | bes4.\<( as8 f4) d | es2\p( g4) r4 |
  as4.\p( c'8 as4) es | g4( bes8 as g4) es | f8\<( as c' bes as4) f | g2\>( es4) r4\! |
  es2\pp r2 | c4.\p( d8 es4) c | as4( f8 es d4) f | g4\>( f d2)\! |
  r2 as4\pp( g) | d4\p( g8 f d4) g | f4.( as8 f4) d | es2\>( g4) bes8\p( as) |
  g4.\p( bes8 g4) es | as4( es8 f as4) c' | as2\<( f4 es) | d4\>( f bes,4) r4\! |
  R1*4 | r2 as4\pp( es) | g4( bes8 as g4) es | f2( as4 c') | bes4\>( as f8)\ppp r4. |
}
courtViola = \fixed c' {
  es2\mp\<( g4) bes, | c4\>( bes, as,2)\p | es4.\mp( d8 es4) c | d4( c8 bes, f,4) r4 |
  g,4\p( bes,8 c es4) d | es4.\<( as,8 bes,4) es | f4\mp( d8 c bes,4) d | bes,2\>( g,4) r4\! |
  c4.\p( es8 c4) as, | bes,4( es8 d bes,4) g, | c4\<( es f) d | bes,2\>( g,4) r4\! |
  es2\pp( d4 c) | c2\<( es4 g,) | as,4.\p( c8 f4) es | d2\>( b,4) r4\! |
  es4\p( as, c es) | d2( g,4 bes,) | c2\<( f4 d) | c2\>( g,4) r4\! |
  bes,4\p( es8 d bes,4) g, | c2( es4 as,) | c4.\<( es8 f4) c | d2\>( f4) r4\! |
  es4.\mp( g8 bes4) g | f4( as8 g f4) d | es4.\<( as8 c'4 as) | f2\>( d4) r4\! |
  c4.\p( es8 as4) es | bes,4( es8 d bes,4) g, | c2\<( es4 as,) | d4\>( c bes,4)\pp r4 |
}
courtCello = \fixed c {
  es4--\mf bes, g-- es | as,4\>( c bes,2)\mp | c4( g, as, c) | bes,4.\>( f8 bes,4) r4\! |
  es4--\mp bes, g,-- bes, | c4( as, es g) | bes,4( d f d) | es4\>( bes, g, bes,)\! |
  as,4--\mp es c-- as, | g,4( bes, es g) | f4\<( c as, bes,) | es2\>( bes,4) d8\p( b,8) |
  c2\p( g,4 bes,) | as,2( c4 es) | f4.\p( c8 as,4 f,) | g,2\>( b,4 g,)\pp |
  as,2\p( c4 es) | g,2( bes,4 d) | f4.\pp\<( c8 as,4 g,\p) | c2\>( g,4) r4\! |
  g,4--\p bes, es-- g | as,4( c es c) | f,4\<( as, c f) | bes,4\>( f d bes,)\! |
  es4--\mp bes, g,-- es | d4( f bes, d) | as,4\<( es c as,) | bes,4\>( f d bes,)\! |
  as,4--\p es c-- as, | g,4( bes, es g) | f4\<( c as, f,) | bes,4\>( f d8 bes,8)\pp r4 |
}
courtContinuo = \fixed c' {
  <g, bes,>4\mp r8 es <g bes>4-. r8 g | <c es>4\>( <bes, d>) <as, d>2\p |
  r8 c\mp( es g) <c es>4-. r8 as, | <bes, d>4\>( f8 d bes,4) r4\! |
  r8 g,\mf bes, es <g bes>4-. <d f>8( es) | r8 as, c es <es g>4-. bes,8( es) |
  r8 bes, d f <d as>4-. <bes, f>-. | r8 g, bes, es <bes, g>4-. r4 |
  r8 as,\p c es <es as>4-. c8( es) | r8 g, bes, es <es g>4-. <d bes>-. |
  f,8\<( as, c es) <c as>4-. <d f>-. | <bes, es g>2\> r2\! |
  c4\pp r8 g, <c es>4 r4 | as,4 r8 es <as, c>2 |
  f,4\<( as,8 c) <c f>4 r4 | g,4\p r8 d <b, d>4 r4 |
  as,4\pp r8 es <c es>4 r4 | g,4 r8 d <bes, d>2 |
  as,8\<( c es f) <c f>4 <b, d> | <g, c es>2\> r2\! |
  r8 g,\p bes, es <g bes>4-. r4 | r8 as, c es <es as>4-. r4 |
  r8 as,\< c f <c as>4-. r8 c | <d f>2\> r2\! |
  <g, bes,>4\mp r8 es <g bes>4-. r8 g | <bes, d>4 f8( d) <bes, f>4-. r4 |
  r8 as,\< c es <c as>4-. r8 es | <d f>2\> r2\! |
  r8 as,\p c es <es as>4-. r8 c | r8 g, bes, es <es g>4-. r8 bes, |
  f,8\<( as, c es) <c as>4-. r8 es | <bes, f>4\>( <c es> <bes, d>)\pp r4 |
}
courtKettle = \fixed c {
  es4--\mp r4 bes,4-- r4 | R1 | r2 r4 bes,4:16\p\< | bes,4\mp r2. |
  R1*8 | R1*12 | es4--\mp r2. | R1 | r2 r4 bes,4:16\pp\< | bes,4\p r2. | R1*4 |
}
courtSnare = \drummode {
  r4 sn8.\p sn16 r4 sn4-- | r4 sn2:16\pp\< sn8\p r8 |
  r4 sn8.\p sn16 r4 sn8. sn16 | sn4--\mp r2. |
  R1*6 | r2 r4 sn8.\pp sn16 | sn4\p r2. |
  R1*12 | r4 sn8.\p sn16 r4 sn4-- | r4 sn2:16\pp\< sn8\p r8 |
  r4 sn8.\pp sn16 r4 sn8. sn16 | sn4--\pp r2. | R1*4 |
}
courtScore = <<
  \new Staff \with \oboe { \courtTime \tempo 4 = 90 \courtOboe }
  \new Staff \with \bassoon { \clef bass \courtTime \courtBassoon }
  \new Staff \with \horns { \courtTime \courtHorn }
  \new Staff \with \trumpets { \courtTime \courtTrumpet }
  \new Staff \with \trombones { \clef bass \courtTime \courtTrombone }
  \new Staff \with \timpani { \clef bass \courtTime \courtKettle }
  \new DrumStaff \with \percussion { \time 4/4 \courtSnare }
  \new Staff \with \harpsichord { \courtTime \courtContinuo }
  \new Staff \with \violinsI { \set Staff.midiMaximumVolume = #0.94 \courtTime \courtViolin }
  \new Staff \with \violas { \clef alto \courtTime \courtViola }
  \new Staff \with \cellos { \clef bass \courtTime \courtCello }
>>
\score { \courtScore \layout { } }
\score { \articulate \unfoldRepeats \courtScore \midi { } }
