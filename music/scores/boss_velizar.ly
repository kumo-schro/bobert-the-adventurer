\version "2.24.0"
%% @title  Velizar the Dragon
%% @room   hall
%% @wet    0.2
%% @lufs   -15.5
%% @bright 0.05
\include "../lib/orchestra.ily"

% Velizar the Dragon. B minor, 138 bpm, 48 bars (83 s). The dragon in his lair by the volcano.
% Intense: running sixteenths in the second violins never stop while the dragon is awake. His theme
% is Bobert's Theme turned upside down (a falling fifth, then a twisted climb), on horns, then horns
% and trombones, then the whole brass. Bm - Am - C - F#: the A minor and C chords pull away from
% the key the way a dragon circles.
%   1-4    A tutti hit on B, a timpani roll, the trombones' C-to-B snarl; the sixteenths start.
%   5-12   A: the dragon's theme on horns over the sixteenths and stamping cellos; taiko.
%   13-20  A': horns and trombones in octaves, tuba, choir; first violins hold a burning descant.
%   21-28  B: D major. First violins sing Bobert's courage; the trumpets give his rising fifth.
%   29-32  The dragon draws breath: tremolo cellos, soft choir, the theme far off on one horn.
%   33-36  Fire pours: everything climbs over Em - C - A#dim7 - F#; a trumpet fanfare on the fifth.
%   37-44  A'': the theme on trumpets, horns and trombones together, tremolo descant, snare.
%   45-48  Stabs on Bm and C, a swell on F# back to the hit on B.

global = { \key b \minor \time 4/4 }

% Second violins: a rocking sixteenth figure for each chord.
oBm = \repeat unfold 4 { b16 fis' d' fis' }
oAm = \repeat unfold 4 { a16 e' c' e' }
oC = \repeat unfold 4 { g16 e' c' e' }
oFs = \repeat unfold 4 { ais16 fis' cis' fis' }
oD = \repeat unfold 4 { a16 fis' d' fis' }
oA = \repeat unfold 4 { a16 e' cis' e' }
oG = \repeat unfold 4 { b16 g' d' g' }
oEm = \repeat unfold 4 { b16 g' e' g' }
oAsd = \repeat unfold 4 { ais16 g' e' cis' }

% Cellos: the dragon's stamp, twice a bar.
sB = { b,4-> r8 b, b,4-> r8 b, }
sA = { a,4-> r8 a, a,4-> r8 a, }
sC = { c4-> r8 c c4-> r8 c }
sFs = { fis,4-> r8 fis, fis,4-> r8 fis, }
sD = { d4-> r8 d d4-> r8 d }

% A run of flame up to the high F-sharp (F# Phrygian dominant).
flame = { r2 fis''16( g'' ais'' b'' cis''' d''' e''' fis''') }

fluteM = {
  R1*7 | <>\p \flame |
  R1*3 | \flame |
  R1*7 | <>\mp \flame |
  R1*7 | <>\p \flame |
  R1*7 | <>\mp \flame |
  R1*7 | <>\mf \flame |
  R1*4 |
}

hornsM = {
  <b fis'>4\ff-> r r2 | R1*3 |
  fis'2\f-> b2 | c'4.( d'8 e'4 d'4) | c'2( g'2) | fis'1 |
  fis'2-> b2 | c'4.( d'8 e'4 g'4) | fis'2( e'4 d'4) | cis'1 |
  fis'2\ff-> b2 | c'4.( d'8 e'4 d'4) | c'2( g'2) | fis'1 |
  fis'2-> b2 | c'4.( d'8 e'4 g'4) | fis'2( e'4 d'4) | cis'1 |
  fis'1\mp | e'1 | d'1 | d'2 b2 | a1 | cis'1 | d'1 | cis'1 |
  fis'2\p( b2 | c'1) | R1*2 |
  R1*2 | <e' g'>1\mf\< | <fis' ais'>2 <fis' cis''>2\ff |
  fis'2\ff-> b2 | c'4.( d'8 e'4 d'4) | c'2( g'2) | fis'1 |
  fis'2-> b2 | c'4.( d'8 e'4 g'4) | fis'2( e'4 d'4) | cis'1 |
  <b fis'>4\ff-> r8 <b fis'>8-> r2 | <c' g'>4-> r8 <c' g'>8-> r2 | <c' e'>2.-> r4 | <ais cis'>2.\p\< <ais cis'>4\f |
}

trumpetsM = {
  <fis' b'>4\ff-> r r2 | R1*19 |
  R1*3 | r2 r4 \tuplet 3/2 { d'8\mf d' d' } | d'2( a'2) | R1*3 |
  R1*6 | r2 \tuplet 3/2 { fis'8\f fis' fis' } fis'4 | cis''2 fis''2\ff |
  fis''2\ff-> b'2 | c''4.( d''8 e''4 d''4) | c''2( g''2) | fis''1 |
  fis''2-> b'2 | c''4.( d''8 e''4 g''4) | fis''2( e''4 d''4) | cis''1 |
  <fis' d''>4\ff-> r8 <fis' d''>8-> r2 | <g' e''>4-> r8 <g' e''>8-> r2 | <g' e''>2.-> r4 | R1 |
}

trombonesM = {
  <b, fis>4\ff-> r r2 | c1\p\< | b,4\f-> r r2 | R1 |
  R1*8 |
  fis2\ff-> b,2 | c4.( d8 e4 d4) | c2( g2) | fis1 |
  fis2-> b,2 | c4.( d8 e4 g4) | fis2( e4 d4) | cis1 |
  R1*8 |
  R1*2 | c1\pp\< | cis1\mf |
  R1*2 | <e g>1\mf\< | <fis ais>2 <fis cis'>2\ff |
  fis2\ff-> b,2 | c4.( d8 e4 d4) | c2( g2) | fis1 |
  fis2-> b,2 | c4.( d8 e4 g4) | fis2( e4 d4) | cis1 |
  <b, fis>4\ff-> r8 <b, fis>8-> r2 | <c g>4-> r8 <c g>8-> r2 | <c e>2.-> r4 | fis2.\p\< fis4\f |
}

tubaM = {
  b,,4\ff-> r r2 | R1*11 |
  b,,1\f | a,,1 | c,1 | fis,,1 | b,,1 | a,,1 | d,1 | fis,,1 |
  R1*8 |
  R1*4 |
  R1*2 | ais,,1\mf\< | fis,,2 fis,,2\ff |
  b,,1\ff | a,,1 | c,1 | fis,,1 | b,,1 | a,,1 | d,1 | fis,,1 |
  b,,4\ff-> r8 b,,8-> r2 | c,4-> r8 c,8-> r2 | c,2.-> r4 | fis,,2.\p\< fis,,4\f |
}

timpaniM = {
  b,4\ff r fis,2:32\p\< | fis,1:32 | b,4\f r r2 | b,4 r b,4 r |
  b,4\mf r r2 | R1*2 | fis,2:32\pp\< fis,4\mp r | b,4\mf r r2 | R1 | d4 r r2 | fis,2:32\pp\< fis,4\mp r |
  b,4\f r b,8 b, r4 | a,4 r r2 | c4 r r2 | fis,4 r fis,8 fis, fis,4 | b,4 r b,8 b, r4 | a,4 r r2 | d4 r r2 | fis,2:32\f\< fis,4\ff r |
  d4\mp r r2 | R1 | b,4 r r2 | R1 | d4 r r2 | a,4 r r2 | R1 | fis,2:32\p\< fis,4\mf r |
  b,4\pp r r2 | b,4 r r2 | c4 r r2 | c2:32\pp\< c4\mf r |
  e,4\p r r2 | c4 r r2 | ais,4 r r2 | fis,2.:32\< fis,4\ff |
  b,4\ff r b,8 b, r4 | a,4 r r2 | c4 r r2 | fis,4 r fis,8 fis, fis,4 | b,4 r b,8 b, r4 | a,4 r r2 | d4 r r2 | fis,2:32\f\< fis,4\ff r |
  b,4\ff r8 b,8 r2 | c4 r8 c8 r2 | c2.:32 r4 | fis,2.:32\p\< fis,4\f |
}

taikoM = {
  c4\ff r r2 | R1 | c4\mp r r8 c8 c4 | c4 r r8 c8 c4 |
  \repeat unfold 7 { c4 r r8 c8 c4 } | c4 c8 c c4 c |
  <>\mf \repeat unfold 7 { c4 r r8 c8 c4 } | c8 c c c c4 c |
  R1*8 |
  c4\pp r r2 | R1 | c4 r r2 | R1 |
  c4\p\< r c4 r | c4 r c4 r | c4 c c c | c8 c c c c4\ff c |
  <>\f \repeat unfold 7 { c4 r r8 c8 c4 } | c8 c c c c4 c |
  c4\ff r8 c8 r2 | c4 r8 c8 r2 | c2 r2 | R1 |
}

percM = \drummode {
  <cymc bd>4\ff r r2 | R1*3 |
  cymc4\f r r2 | R1*7 |
  <cymc bd>4\ff r r2 | R1*6 | sn2:32\p\< sn4\mf r |
  cymc4\mf r r2 | R1*7 |
  R1*3 | r2 cymr2:32\pp\< |
  bd4\p r r2 | bd4 r r2 | sn1:32\p\< | sn2.:32 sn4\ff |
  <cymc bd>4\ff r r2 | R1*3 | <cymc bd>4\f r r2 | R1*2 | sn2:32\mp\< sn4\f r |
  <cymc bd>4\ff r8 bd8 r2 | <cymc bd>4 r8 bd8 r2 | <cymc bd>2 r2 | sn2.:32\p\< sn4\f |
}

choirM = {
  R1*12 |
  <d' fis' b'>1\mf | <c' e' a'>1 | <c' e' g'>1 | <cis' fis' ais'>1 | <d' fis' b'>1 | <c' e' a'>1 | <d' fis' a'>1 | <cis' fis' ais'>1 |
  R1*8 |
  <d' fis'>1\pp | <d' fis'>1 | <e' g'>1 | <e' g'>1 |
  <e' g' b'>1\p\< | <e' g' c''>1 | <e' g' cis''>1 | <fis' ais' cis''>2 <fis' ais' cis''>2\f |
  <d' fis' b'>1\mf | <c' e' a'>1 | <c' e' g'>1 | <cis' fis' ais'>1 | <d' fis' b'>1 | <c' e' a'>1 | <d' fis' a'>1 | <cis' fis' ais'>1 |
  R1*4 |
}

violinsIM = {
  <fis' b'>4\ff-> r r2 | R1*11 |
  b''1\f | a''1 | g''1 | ais''1 | b''1 | c'''1 | a''2( b''2) | ais''1 |
  d''2\f( a''2) | g''4.( fis''8 e''4 cis''4) | d''2( fis''4 b''4) | a''2.( g''4) |
  fis''2( a''2) | e''4.( fis''8 g''4 a''4) | b''2( d'''2) | cis'''1 |
  R1*4 |
  \tremOn e''1\p\< | g''1 | cis'''1 | cis'''2 fis'''2\ff |
  b''1\ff | a''1 | g''1 | ais''1 | b''1 | c'''1 | a''2 b''2 | ais''1 \tremOff |
  <d'' b''>4\ff-> r8 <d'' b''>8-> r2 | <c'' g''>4-> r8 <c'' g''>8-> r2 | <c'' e''>2.-> r4 | \tremOn cis''2.\p\< cis''4\f \tremOff |
}

violinsIIM = {
  R1*2 | <>\p\< \oBm | \oBm |
  <>\f \oBm | \oAm | \oC | \oFs | \oBm | \oAm | \oD | \oFs |
  <>\ff \oBm | \oAm | \oC | \oFs | \oBm | \oAm | \oD | \oFs |
  <>\mp \oD | \oA | \oBm | \oG | \oD | \oA | \oG | \oFs |
  R1*4 |
  <>\p\< \oEm | \oC | \oAsd | \oFs |
  <>\ff \oBm | \oAm | \oC | \oFs | \oBm | \oAm | \oD | \oFs |
  <d' fis'>4\ff-> r8 <d' fis'>8-> r2 | <c' e'>4-> r8 <c' e'>8-> r2 | <c' g'>2.-> r4 | <cis' ais'>2.\p\< <cis' ais'>4\f |
}

violasM = {
  b4\ff-> r r2 | R1*3 |
  \tremOn d'1\mp | c'1 | e'1 | cis'1 | d'1 | c'1 | d'1 | cis'1 |
  d'1\f | c'1 | e'1 | cis'1 | d'1 | e'1 | fis'1 | cis'1 \tremOff |
  fis'1\mp | e'1 | d'1 | d'1 | d'1 | cis'1 | d'1 | cis'1 |
  R1*4 |
  \tremOn b1\p\< | c'1 | e'1 | ais2 cis'2\ff |
  d'1\ff | c'1 | e'1 | cis'1 | d'1 | e'1 | fis'1 | cis'1 \tremOff |
  d'4\ff-> r8 d'8-> r2 | c'4-> r8 c'8-> r2 | c'2.-> r4 | R1 |
}

cellosM = {
  b,4\ff-> r r2 | R1 | <>\mf \sB | \sB |
  \sB | \sA | \sC | \sFs | \sB | \sA | \sD | \sFs |
  <>\f \sB | \sA | \sC | \sFs | \sB | \sA | \sD | \sFs |
  d2\mp( a,2) | cis2( e2) | b,2( fis,2) | g,2( d2) | d2( a,2) | a,2( cis2) | g,2( b,2) | fis,1 |
  \tremOn b,1\pp | b,1 | c1 | c1 \tremOff |
  e,8\mp\<-> e, e, e, e,-> e, e, e, | c8-> c c c c-> c c c | ais,8-> ais, ais, ais, ais,-> ais, ais, ais, | fis,8-> fis, fis, fis, fis,8\ff-> fis, fis, fis, |
  <>\f \sB | \sA | \sC | \sFs | \sB | \sA | \sD | \sFs |
  b,4\ff-> r8 b,8-> r2 | c4-> r8 c8-> r2 | c2.-> r4 | fis,2.\p\< fis,4\f |
}

bassesM = {
  b,,4\ff-> r r2 | R1 | b,,2\mf b,,2 | b,,2 b,,2 |
  b,,2 b,,2 | a,,2 a,,2 | c,2 c,2 | fis,,2 fis,,2 | b,,2 b,,2 | a,,2 a,,2 | d,2 d,2 | fis,,2 fis,,2 |
  b,,2\f b,,2 | a,,2 a,,2 | c,2 c,2 | fis,,2 fis,,2 | b,,2 b,,2 | a,,2 a,,2 | d,2 d,2 | fis,,2 fis,,2 |
  d,1\mp | cis,1 | b,,1 | g,,1 | d,1 | a,,1 | g,,1 | fis,,1 |
  b,,1\pp | b,,1 | c,1 | c,1 |
  e,,1\p\< | c,1 | ais,,1 | fis,,2 fis,,2\ff |
  b,,2 b,,2 | a,,2 a,,2 | c,2 c,2 | fis,,2 fis,,2 | b,,2 b,,2 | a,,2 a,,2 | d,2 d,2 | fis,,2 fis,,2 |
  b,,4\ff-> r8 b,,8-> r2 | c,4-> r8 c,8-> r2 | c,2.-> r4 | fis,,2.\p\< fis,,4\f |
}

music = <<
  \new Staff \with \flute { \tempo 4 = 138 \global \fluteM }
  \new StaffGroup <<
    \new Staff \with \horns { \global \hornsM }
    \new Staff \with \trumpets { \global \trumpetsM }
    \new Staff \with \trombones { \global \trombonesM }
    \new Staff \with \tuba { \global \tubaM }
  >>
  \new Staff \with \timpani { \global \timpaniM }
  \new Staff \with \taiko { \global \taikoM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \choir { \global \choirM }
  \new StaffGroup <<
    \new Staff \with \violinsI { \global \violinsIM }
    \new Staff \with \violinsII { \global \violinsIIM }
    \new Staff \with \violas { \global \violasM }
    \new Staff \with \cellos { \global \cellosM }
    \new Staff \with \basses { \global \bassesM }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
