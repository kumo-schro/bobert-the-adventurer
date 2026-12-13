\version "2.24.0"
%% @title  Crestview by Day
%% @room   chamber
%% @wet    0.22
%% @lufs   -17.5
%% @bright 0.2
\include "../lib/orchestra.ily"

% Crestview by Day. F major, 104 bpm, 40 bars (92 s). Stardew warmth: a fingerpicked guitar, pizzicato,
% a folk tune on flute, then clarinet, a lyrical string B section, and a fuller return.
%   1-4    Intro: guitar and pizzicato, a marimba answers in short pairs.
%   5-12   A: the tune on flute; the clarinet answers at the ends of phrases.
%   13-20  A2: clarinet takes the tune an octave down, flute answers the clarinet’s breaths, strings enter.
%   21-28  B: Dm - Bb - F - C, violins sing, horn and cellos underneath.
%   29-36  A3: first violins carry the tune over walking bass; flute and shaker answer late.
%   37-40  Turn: it settles and leans on C7 back into the intro.

global = { \key f \major \time 4/4 }

% Guitar fingerpicking, one pattern per chord (sounding pitch).
gF = { f,8 c f a c' a f c }
gBbF = { f,8 d f a bes a f d }
gBb = { bes,8 f bes d' f' d' bes f }
gDmGm = { d8 a d' f' g, d g bes }
gC = { c8 g c' e' g' e' c' g }
gCsus = { c8 g c' f' g' f' c' g }
gGmC = { g,8 d g bes c g bes e' }
gDm = { d8 a d' f' a' f' d' a }
gFA = { a,8 f a c' f' c' a f }
gFAm = { f,8 c f a a, e a c' }

fluteM = {
  R1*4 |
  c''4\mf( a'8 c'' f''4 e''8 d'' | d''4 c''8 a' bes'4 a'8 g' | a'4. f'8 g'4 a'8 bes' | c''2) r4 a'8( bes' |
  c''4 a'8 c'' f''4 g''8 a'' | g''4 f''8 d'' bes'4 d''8 f'' | bes'4. a'8 g'4 e'8 g' | f'2) r2 |
  R1*3 | r2 a'8\pp( g') r4 |
  R1*3 | r2 g'4\ppp( a') |
  R1*4 |
  r2 a''4\pp( g'') | R1 | r2 c''2\pp( | d''2 e''2) |
  R1*5 | r2 f''4\ppp( e'') | R1 | f''2\ppp r2 |
  c''2\p( f''4 a''4 | g''2 d''2 | f''2 e''4 d''4 | f''2 e''2) |
}

clarinetM = {
  R1*4 |
  R1*3 | r2 r4 f'8\mp( g' |
  a'4) r r2 | R1 | r2 r4 bes8( c' | a2) r2 |
  c'4\f( a8 c' f'4 e'8 d' | d'4 c'8 a bes4 a8 g | a4. f8 g4 a8 bes | c'2) r4 a8( bes |
  c'4 a8 c' f'4 g'8 a' | g'4 f'8 d' bes4 d'8 f' | bes4. a8 g4 a8 bes | c'2) r2 |
  f'1\p( | f'1 | e'2 f'2 | e'1) |
  f'1( | d'1 | c'2 e'2 | d'2 e'2) |
  R1 | r2 d''2\pp( | c''2 bes'2 | a'2) r2 |
  R1 | bes'1\pp( | d''2 c''4 bes' | a'2) r2 |
  R1*4 |
}

bassoonM = {
  R1*20 |
  d2\p( a,2 | bes,2 f2 | a,2 f,2 | c2 c,2 |
  d2 a,2 | bes,2 d2 | f,2 a,2 | g,2 c2) |
  f,4\p-- a,-- c-- a,-- | bes,4-- d-- f-- d-- | d4-- f-- g,-- bes,-- | c4-- e-- g-- e-- |
  f,4-- a,-- c-- a,-- | bes,4-- d-- f-- bes,-- | g,4-- bes,-- c-- c,-- | f,2 r2 |
  R1*4 |
}

hornM = {
  R1*20 |
  f'1\pp( | f'1 | f'2 e'2 | e'1) |
  f'1( | d'1 | c'2 e'2 | d'2 g'2) |
  R1*4 | a1\pp( | bes2 d' | d'2 e'2 | f'2) r2 |
  R1*4 |
}

marimbaM = {
  r2 c'''4\mf a'' | d'''2 r2 | r2 c'''4 a'' | g''2 r2 |
  R1*24 |
  c''''4\mf r r2 | R1*3 |
  c''''4 r r2 | R1 | r2 r4 bes'''4 | a'''2 r2 |
  r2 c'''4\mp a'' | R1*3 |
}

guitarM = {
  f,8\mf c f a c' a f c | \gBbF | \gF | \gCsus |
  \gF | \gBb | \gDmGm | \gCsus |
  \gF | \gBb | \gGmC | f,8 c f a c'4 r4 |
  f,8\p c f a c' a f c | \gBb | \gDmGm | c8 g c' e' g'4 r4 |
  \gF | \gBb | \gGmC | \gC |
  d8\p a d' f' a' f' d' a | \gBb | \gFA | \gCsus |
  \gDm | \gBb | \gFAm | g,8 d g bes c4 <bes e'>4 |
  f,8\p c f a c' a f c | \gBb | \gDmGm | c8 g c' f' g'4 r4 |
  \gF | \gBb | \gGmC | \gF |
  f,8\mp c f a c' a f c | \gBbF | \gDmGm | c8 g c' f' g' bes e' g |
}

pizzM = {
  f,4\mp r c4 r | f,4 r d4 r | f,4 r c4 r | c4 r g,4 r |
  f,4\mp r c4 r | bes,4 r f4 r | d4 r g,4 r | c4 r c4 r |
  f,4 r c4 r | bes,4 r f4 r | g,4 r c4 r | f,4 r c4 r |
  f,4\pp r c4 r | bes,4 r f4 r | d4 r g,4 r | c4 r c4 r |
  f,4 r c4 r | bes,4 r f4 r | g,4 r c4 r | c4 r c,4 r |
  R1*8 |
  f,4\p c a, c | bes, f d f | d a g, d | c g e g |
  f, c a, c | bes, f d bes, | g, d c c, | f,4 r c r |
  f,4\p r c4 r | f,4 r d4 r | d4 r g,4 r | c4 r c4 r |
}

violinsIM = {
  R1*12 |
  c''1\pp( | d''1 | c''2 bes'2 | c''1) |
  c''1\pp( | d''1 | d''2 bes'2 | c''1) |
  a'4.\f( d''8 d''2 | d''4 c''8 d'' f''2 | e''4 d''8 c'' c''4. a'8 | d''2 c''2) |
  a'4.( d''8 d''2 | d''4 c''8 d'' g''2\< | f''4 e''8 d'' e''4 c''4 | d''2 e''2\f) |
  c''4\mf( a'8 c'' f''4 e''8 d'' | d''4 c''8 a' bes'4 a'8 g' | a'4. f'8 g'4 a'8 bes' | c''2) r4 a'8( bes' |
  c''4 a'8 c'' f''4 g''8 a'' | g''4 f''8 d'' bes'4 d''8 f'' | bes'4. a'8 g'4 e'8 g' | f'2) r2 |
  R1*4 |
}

violinsIIM = {
  R1*12 |
  a'1\pp( | bes'1 | a'2 g'2 | g'1) |
  a'1( | bes'1 | bes'2 g'2 | g'1) |
  f'1\mp( | f'1 | g'2 f'2 | f'2 e'2) |
  f'1( | f'2 bes'2 | a'2 g'2 | bes'1) |
  a'2\p( c''2 | f'2 bes'2 | a'2 bes'2 | g'2) r2 |
  a'2( c''2 | bes'2 f'2 | e'2 c'2 | c'2) r2 |
  R1*4 |
}

violasM = {
  R1*12 |
  f'1\pp( | f'1 | f'2 e'2 | e'1) |
  f'1( | f'1 | d'2 e'2 | e'1) |
  d'1\mp( | d'1 | c'2 a2 | g2 g2) |
  d'1( | d'1 | c'2 c'2 | d'2 c'2) |
  f'2\p( a'2 | d'2 f'2 | f'2 d'2 | e'2) r2 |
  f'2( a'2 | f'2 d'2 | d'2 bes2 | a2) r2 |
  R1*4 |
}

cellosM = {
  R1*12 |
  f1\pp( | bes,1 | d2 g,2 | c1) |
  f1( | bes,1 | g,2 c2 | c1) |
  d2\mp( a,2 | bes,2 f2 | a,2 f,2 | c2 c,2) |
  d2( a,2 | bes,2 d2 | f,2 a,2 | g,2 c2) |
  R1*2 | d2\p( g,2 | c2 e2) |
  f2( c2 | bes,2 d2 | g,2 c2 | f,2) r2 |
  R1*4 |
}

percM = \drummode {
  R1*32 |
  r4 cab8\pp r8 r4 cab8 r8 | r4 cab8 r8 r4 cab8 r8 | r4 cab8 r8 r4 cab8 r8 | R1 |
  R1*4 |
}

music = <<
  \new StaffGroup <<
    \new Staff \with \flute { \tempo 4 = 104 \global \fluteM }
    \new Staff \with \clarinet { \global \clarinetM }
    \new Staff \with \bassoon { \global \bassoonM }
    \new Staff \with \horns { \global \hornM }
  >>
  \new Staff \with \marimba { \global \transpose c' c \marimbaM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \guitar { \global \guitarM }
  \new StaffGroup <<
    \new Staff \with \violinsI \with { midiMaximumVolume = #0.98 } { \global \violinsIM }
    \new Staff \with \violinsII { \global \violinsIIM }
    \new Staff \with \violas { \global \violasM }
    \new Staff \with \cellos { \global \cellosM }
    \new Staff \with \pizz { \global \clef bass \pizzM }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
