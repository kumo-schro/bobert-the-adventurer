\version "2.24.0"
%% @title  Over the Green Hills
%% @room   hall
%% @wet    0.24
%% @lufs   -17
\include "../lib/orchestra.ily"

% Over the Green Hills. G major, 116 bpm, 40 bars (83 s). The wilds of the home island, the forest,
% the meadows, the mountain path and the little islands: open-air adventure.
%   1-4    Intro: a running violin ostinato, violas on the off-beats, pizzicato basses.
%   5-12   A: the striding theme on horns; a flute answers at the phrase ends.
%   13-20  A': first violins take the theme up an octave; flute answers the bow releases.
%   21-24  B: the ostinato stops; oboe and clarinet sing over sustained strings and harp (Em - C - G/B - D).
%   25-28  B': the oboe opens its answering phrase over G - C - Em - D; trumpet pickup.
%   29-36  A'': trumpet takes the stride, then first violins carry the higher answer.
%   37-40  Turn: the ostinato and a horn chord lean on D; flute turns us back into the intro.

global = { \key g \major \time 4/4 }

% Violin II alternates the running figure with longer strokes and phrase-end breaths.
oGtail = { b'8( g' d'' g') b'4 r4 }
oC = { c''8 g' e'' g' c'' g' e'' g' }
oAmD = { c''8 a' e'' a' a' fis' d'' fis' }
oEm = { b'8 g' e'' g' b' g' e'' g' }
oDs = { a'8 g' d'' g' a' fis' d'' fis' }

fluteM = {
  R1*3 | r2 r8 d''8\p( e'' fis'') |
  g''4\p r r2 | R1*2 | r2 e''8\p( d'' c'' b') |
  R1*3 | r2 fis''8\p( e'' d'' c'') |
  R1*3 | r2. d''8\p( e'') |
  R1*3 | r2. d''8\p( b') |
  R1*15 | g''2.\p r4 |
  R1*3 | r2 a''8\p( g'' fis'' e'') |
}

oboeM = {
  R1*20 |
  b'2.\mf( a'8 g' | g'4 e'4 c''2 | b'2. a'8 g' | a'1) |
  b'2.\mf( a'4 | g'2 e''2 | d''2 b'2 | a'2.) r4 |
  R1*12 |
}

clarinetM = {
  R1*12 |
  g'1\p( | e'1 | e'2 fis'2 | g'1) |
  g'1( | e'1 | e'2 d'2 | d'1) |
  g'2.\mp( fis'8 e' | e'4 c'4 e'2 | d'2. c'8 b | fis'1) |
  g'1\p( | g'1 | e'2 e'2 | fis'1) |
  R1*12 |
}

hornsM = {
  R1*4 |
  d'4\mf( g'4. a'8 b'4 | c''4 b'8 a' g'4 e'4 | a'2 d'4 e'8 fis' | g'2.) r4 |
  b'4\mf( e''4. d''8 b'4 | c''4 a'8 b' c''4 e''4 | c''2 a'4 b'8 c'' | d''2.) r4 |
  <b d'>1\pp | <c' e'>1 | <c' e'>2 <d' fis'>2 | <b d'>1 |
  <b e'>1 | <c' e'>1 | <c' e'>2 <c' fis'>2 | <b d'>1 |
  R1*8 |
  b1\p( | c'1 | e'2 fis'2 | g'1) |
  R1*4 |
  <b d'>1\p | <c' e'>1 | <b d'>1 | <a d'>2 <a c'>2 |
}

trumpetsM = {
  R1*27 | r2 r4 \tuplet 3/2 { d'8\mp d' d' } |
  d'4\mf( g'4. a'8 b'4 | c''4 b'8 a' g'4 e'4 | a'2 d'4 e'8 fis' | g'2.) r4 |
  R1*8 |
}

trombonesM = {
  R1*32 | e2\p( g2 | c1 | c2 d2 | g,2) r2 |
  R1*4 |
}

timpaniM = {
  g,4\p r r2 | R1*2 | r2 d2:32\ppp\< |
  g,4\p r r2 | R1*3 |
  R1*3 | r2 d4:32\pp d4\p |
  g,4\p r r2 | R1*3 |
  R1*3 | g,4 r r2 |
  R1*7 | r2 d2:32\pp\< |
  g,4\p r r2 | R1*3 | e4\p r r2 | R1*3 |
  R1*3 | d2:32\ppp r2 |
}

percM = \drummode {
  R1*27 | r2 r4 cymr4:32\ppp\< |
  cymc4\pp r r2 | R1*6 | tri4\pp r r2 |
  R1*4 |
}

harpM = {
  R1*20 |
  e8\p( b e' g' b' g' e' b) | c8( g c' e' g' e' c' g) | b,8( g b d' g' d' b g) | d8( a d' fis' a' fis' d' a) |
  g,8( d g b d' b g d) | c8( g c' e' g' e' c' g) | e8( b e' g' b' g' e' b) | d8( a d' fis' a' fis' d' a) |
  R1*3 | r2 d'4\p( b') |
  e8\p( b e' g') b'4 r | c4 g'2 r4 | a,4 e' d8( fis a d') | g,4 d'2 r4 |
  R1*4 |
}

violinsIM = {
  R1*12 |
  d''4\f( g''4. a''8 b''4 | c'''4 b''8 a'' g''4 e''4 | a''2 d''4 e''8 fis'' | g''2.) r4 |
  b''4( e'''4. d'''8 b''4 | c'''4 a''8 b'' c'''4 e'''4 | c'''2 a''4 fis''4 | g''2.) r4 |
  e''1\pp( | e''1 | d''1 | d''2 fis''2) |
  d''1( | e''1 | e''2 g''2 | fis''2) r2 |
  R1*4 |
  b''4\f( e'''4. d'''8 b''4 | c'''4 a''8 b'' c'''4 e'''4 | c'''2 a''4 fis''4 | g''2.) r4 |
  R1*4 |
}

violinsIIM = {
  b'8\mf g' d'' g' b' g' d'' g' | \oC | \oGtail | \oDs |
  b'8\p( g' d'' g') b'2 | \oC | \oAmD | \oGtail |
  \oEm | c''8( g' e'' g') c''2 | \oAmD | a'4( g' fis'2) |
  b'2\p( d''4 b') | c''2( e''4 c'') | c''2( a'4 fis') | b'2 r2 |
  \oEm | \oC | c''8( a' e'' a') a'4( fis') | g'2 r2 |
  b'1\pp( | g'1 | g'1 | a'1) |
  b'1( | g'1 | g'1 | a'2) r2 |
  b'8\p g' d'' g' b' g' d'' g' | \oC | \oAmD | \oGtail |
  b'2( g'4 b') | c''2( g'4 c'') | c''2( a'4 fis') | g'2 r2 |
  b'8\mf g' d'' g' b' g' d'' g' | \oC | \oGtail | a'8( g' d'' g') a'4( fis') |
}

violasM = {
  r8 d'\p r d' r d' r d' | r e' r e' r e' r e' | r d' r d' r d' r d' | r d' r d' r d' r d' |
  r8 d' r d' r d' r d' | r e' r e' r e' r e' | r e' r e' r d' r d'~ | d'4 r4 r2 |
  r8 e' r e' r e' r e' | r e' r e' r e' r e' | r e' r e' r d' r d' | r d' r d' r d' r d' |
  r8 d' r d' r d' r d' | r e' r e' r e' r e' | r e' r e' r d' r d' | r d' r d' r d' r d' |
  r8 e' r e' r e' r e' | r e' r e' r e' r e' | r e' r e' r d' r d' | r d' r d' r d' r d' |
  e'1\pp( | c'1 | d'1 | d'1) |
  d'1( | c'1 | b2 e'2 | d'1) |
  r4 d'2\p( b4) | r4 e'2( c'4) | e'2( d'2) | b2 r2 |
  r8 e' r e' r4 e'4 | r8 e' r e' r4 e'4 | e'2( d'2) | d'2 r2 |
  r8 d'\p r d' r4 d'4 | r8 e' r e' r4 e'4 | r8 d' r d' r4 d'4 | d'2 r2 |
}

cellosM = {
  g1\p( | g1 | g1 | d1) |
  g2\mp( d2 | c2 e2 | a,2 d2 | g,2 b,2) |
  e2( b,2 | c2 g,2 | a,2 d2 | d1) |
  g2( d2 | c2 e2 | a,2 d2 | g,2 b,2) |
  e2( b,2 | c2 g,2 | a,2 d2 | g,1) |
  e1\p( | c1 | b,1 | d1) |
  g,1( | c1 | e1 | d1) |
  g2\p( d2 | c2 e2 | a,2 d2 | g,2 b,2) |
  e2( b,2 | c2 g,2 | a,2 d2 | g,1) |
  g1\p( | g1 | g1 | d1) |
}

bassesM = {
  g,4\pp r d4 r | c4 r g,4 r | g,4 r d4 r | d4 r a,4 r |
  g,4\p r d4 r | c4 r g,4 r | a,4 r d4 r | g,4 r d4 r |
  e,4 r b,4 r | c4 r g,4 r | a,4 r d4 r | d4 r a,4 r |
  g,4 r d4 r | c4 r g,4 r | a,4 r d4 r | g,4 r d4 r |
  e,4 r b,4 r | c4 r g,4 r | a,4 r d4 r | g,4 r d4 r |
  e,4\p r b,4 r | c4 r g,4 r | b,,4 r d4 r | d4 r a,4 r |
  g,4 r d4 r | c4 r g,4 r | e,4 r b,4 r | d4 r a,4 r |
  g,4\mp d g, d | c g, c e | a, e d fis | g, d g, b, |
  e,4\p b, e, g, | c g, c e | a, e d fis | g, d g, r |
  g,4\p r d4 r | c4 r g,4 r | g,4 r d4 r | d4 r a,4 r |
}

music = <<
  \new StaffGroup <<
    \new Staff \with \flute \with { midiMinimumVolume = #0.14 midiMaximumVolume = #0.66 } { \tempo 4 = 116 \global \fluteM }
    \new Staff \with \oboe { \global \oboeM }
    \new Staff \with \clarinet { \global \clarinetM }
  >>
  \new StaffGroup <<
    \new Staff \with \horns { \global \hornsM }
    \new Staff \with \trumpets { \global \trumpetsM }
    \new Staff \with \trombones { \global \trombonesM }
  >>
  \new Staff \with \timpani \with { midiMinimumVolume = #0.10 midiMaximumVolume = #0.62 } { \global \timpaniM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \harp { \global \harpM }
  \new StaffGroup <<
    \new Staff \with \violinsI \with { midiMaximumVolume = #0.96 } { \global \violinsIM }
    \new Staff \with \violinsII { \global \violinsIIM }
    \new Staff \with \violas { \global \violasM }
    \new Staff \with \cellos { \global \cellosM }
    \new Staff \with \pizz { \global \clef bass \bassesM }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
