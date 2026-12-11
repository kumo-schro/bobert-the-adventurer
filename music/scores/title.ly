%% @title  Bobert's Theme
%% @room   hall
%% @wet    0.26
%% @lufs   -16.5
\include "../lib/orchestra.ily"

% Bobert's Theme. D major, 96 bpm, 32 bars (80 s).
%   1-4    Intro: a horn calls the motif over string tremolo, harp and a timpani roll; B-flat (bVI) colours it.
%   5-12   A: the theme on horns, answered (climbing) by the violins.
%   13-20  B: a lyrical woodwind melody (G - D/F# - Em7 - A7), then the heroic bVI-bVII swing (B-flat, C).
%   21-28  A': tutti. Trumpets with a triplet pickup, violins and flute an octave up, a march in the low strings.
%   29-32  Tag: B-flat, C, D (rising thirds), then it falls back to a soft A for the loop.

global = { \key d \major \time 4/4 }

fluteM = {
  R1*2 | r2 bes''8\mp( a'' f'' d'') | e''2.\> r4\! |
  R1*8 |
  d''2\mp( b'4 g') | a'2.( fis'4) | g'4( a' b' d'') | cis''2( a'2) |
  r2 f''2\mp\< | g''1 | f''2 bes''2 | g''2 a''2\f |
  R1*7 | r2. cis'''4\pp |
  d''2\ff( f''2) | e''2( g''2) | fis''1\> | R1\! |
}

oboeM = {
  R1*4 |
  R1 | r2 b'4\p( a'4) | d''2( cis''4 b'4) | a'2 r2 |
  R1*4 |
  r2 d'4\p( e' | fis'2 a'2 | b'2 g'2 | a'1) |
  R1*4 |
  a'2\f fis'2 | b'2 g'2 | fis'2 d'2 | e'2 cis'2 |
  a'2\mp fis'2 | g'2 b'2 | a'2 b'2 | a'1 |
  f'2\ff bes'2 | g'2 c''2 | a'1\> | R1\! |
}

clarinetM = {
  R1*2 | d'1\pp | d'2( cis'2) |
  R1*3 | r4 e'8\p( fis' g'4 a'4) |
  a1\pp | b1 | a2 b2 | a1 |
  d'2\mp( b4 g) | a2.( fis4) | g4( a b d') | cis'2( a2) |
  f'1\mp\< | e'1 | f'1 | g'2 g'2\f |
  d'2\f( a'2) | g'4.( fis'8 e'4 fis'4) | d'2( b2) | a1 |
  R1*2 | a'2\mf( d''2) | cis''1 |
  d'2\ff f'2 | e'2 g'2 | fis'1\> | R1\! |
}

bassoonM = {
  R1*2 | bes,1\pp | a,1 |
  R1*8 |
  b2\p( d'4 b4 | a2. d4 | e2 g4 b4 | a2 g2) |
  bes,1\mp\< | c1 | bes,1 | c2 a,2\f |
  d2\f d2 | g,2 e2 | b,2 fis2 | a,2 a,2 |
  d2\mp d2 | g,2 g,2 | fis,2 b,2 | a,2 a,2 |
  bes,2\ff bes,2 | c2 c2 | d1\> | R1\! |
}

hornsM = {
  r4 a4\mp( d'2) | a'2( g'4. fis'8) | f'2( d'2) | e'1\> |
  d'2\mf( a'2) | g'4.( fis'8 e'4 fis'4) | d'2( b2) | a1 |
  <fis' a'>1\pp | <g' b'>1 | <fis' a'>2 <fis' b'>2 | <e' a'>1 |
  <d' g'>1\pp | <d' fis'>1 | <e' g'>1 | <e' g'>2 <cis' g'>2 |
  <d' f'>1\mf\< | <e' g'>1 | <f' bes'>1 | <g' c''>2 <g' cis''>2\f |
  d'2\f( a'2) | g'4.( fis'8 e'4 fis'4) | d'2( b2) | a1 |
  R1*2 | a'2\mf( d''2) | cis''1 |
  <f' bes'>2\ff <bes' d''>2 | <g' c''>2 <c'' e''>2 | <a' d''>1\> | <e' a'>1\p |
}

trumpetsM = {
  R1*19 |
  r2 r4 \tuplet 3/2 { a'8\ff a' a' } |
  d''2( a''2) | g''4.( fis''8 e''4 fis''4) | d''2( b'2) | a'1 |
  R1*4 |
  d''2\ff f''2 | e''2 g''2 | fis''1\> | R1\! |
}

trombonesM = {
  R1*2 | <bes, f>1\pp | <a, e>1 |
  R1*12 |
  <bes, f>1\mp\< | <c g>1 | <bes, f bes>1 | <c g>2 <a, e g>2\f |
  <d a>1\f | <d g>2 <e g>2 | <d fis>1 | <a, d>2 <a, cis>2 |
  <d a>1\mp | <d g>1 | <d fis>2 <d fis>2 | <cis e>1 |
  <bes, f>2\ff <d f>2 | <c g>2 <e g>2 | <d a>1\> | R1\! |
}

tubaM = {
  R1*2 | bes,,1\pp | a,,1 |
  R1*12 |
  bes,,1\mp\< | c,1 | bes,,1 | c,2 a,,2\f |
  d,1\f | g,,2 e,2 | b,,1 | a,,1 |
  d,1 | g,,1 | fis,,2 b,,2 | a,,1 |
  bes,,1\ff | c,1 | d,1\> | R1\! |
}

timpaniM = {
  d,1:32\pp\< | d,4\mf r r2 | r2 bes,4\p r | a,1:32\pp\< |
  d,4\p r r2 | R1*3 |
  d,4\p r r2 | R1*2 | a,2:32\pp\< a,4\mp r |
  R1*3 | a,1:32\pp\< |
  R1*3 | c2:32\p\< a,2:32 |
  d,4\f r d,8 d, a,4 | g,4 r e,4 r | b,,4 r fis,4 r | a,4 r a,8 a, a,4 |
  d,4 r d,8 d, a,4 | g,4 r g,8 g, b,4 | fis,4 r b,4 r | r2. a,4:32\p\< |
  bes,4\ff bes,8 bes, bes,4 bes, | c4 c8 c c4 c | d,1:32\> | a,1:32\pp |
}

harpM = {
  d8\p a d' a' d'' a' d' a | d8 a d' fis' a' fis' d' a | bes, f bes d' f' d' bes f | a, e a cis' e' cis' a e |
  d8 a d' fis' a' fis' d' a | g, d g b e b e' g' | b, fis b d' fis' d' b fis | a, e a cis' e' cis' a e |
  d8 a d' fis' a' fis' d' a | g, d g b d' b g d | fis, d a d' b, fis b d' | a, e a cis' e' a' e' cis' |
  g,8\p d g b d' g' b' g' | fis, d a d' fis' a' d'' a' | e, b, e g b d' g' d' | a, e a cis' e' g' a' g' |
  bes,8\mp f bes d' f' bes' d'' bes' | c g c' e' g' c'' e'' c'' | bes, f bes d' f' bes' d'' bes' | c g c' e' a, e a cis' |
  d8\mf a d' fis' a' fis' d' a | g, d g b e b e' g' | b, fis b d' fis' d' b fis | a, e a cis' e' cis' a e |
  d8 a d' fis' a' fis' d' a | g, d g b d' b g d | fis, d a d' b, fis b d' | a, e a cis' e' a' e' cis' |
  bes,8\ff f bes d' f' bes' d'' f'' | c g c' e' g' c'' e'' g'' | d a d' fis' a' d'' fis'' a'' | a,8\p e a d' e' a' d'' e'' |
}

violinsIM = {
  \tremOn fis''1\pp | fis''1 | f''1 | e''1\< \tremOff |
  R1*4\! |
  d''2\f( a''2) | b''4.( a''8 g''4 b''4) | a''2( d'''2) | cis'''1\> |
  g''1\p | fis''1 | e''2( g''2) | e''1 |
  d''2\mf\<( f''4 d''4) | c''2.( bes'4) | bes'4( c'' d'' f'') | e''2( cis''2\f) |
  fis''1\f | g''2( b''2) | fis''1 | e''1 |
  d''2\ff( a''2) | b''4.( a''8 g''4 b''4) | a''2( d'''2) | cis'''1 |
  d'''2\ff( f'''2) | e'''2( g'''2) | fis'''1\> | e''1\p |
}

violinsIIM = {
  \tremOn d''1\pp | d''1 | d''1 | cis''1\< \tremOff |
  a'1\mp | b'2 b'2 | b'1 | a'1 |
  fis'1\mp | g'1 | fis'2 fis'2 | e'1 |
  b'1\p | a'1 | b'2 b'2 | a'2 g'2 |
  bes'1\mf\< | g'1 | d''1 | c''2 a'2\f |
  a'2\f fis'2 | b'2 g'2 | fis'2 d'2 | e'8( fis' g' a' b' cis'' d'' e'') |
  a'2 fis'2 | g'2 b'2 | a'2 b'2 | a'8( b' cis'' d'' e'' fis'' g'' a'') |
  f''2\ff bes''2 | g''2 c'''2 | a''1\> | a'1\p |
}

violasM = {
  \tremOn a1\pp | a1 | bes1 | a1\< \tremOff |
  d'2\mp a2 | b2 b2 | d'1 | d'2 cis'2 |
  d'1 | d'2 b2 | d'2 d'2 | cis'1 |
  d'1\p | d'1 | e'2 d'2 | cis'2 cis'2 |
  f'1\mf\< | e'1 | f'1 | e'2 e'2\f |
  d'8\f-- d'-- d'-- d'-- d'-- d'-- d'-- d'-- | d'-- d'-- d'-- d'-- e'-- e'-- e'-- e'-- | d'-- d'-- d'-- d'-- d'-- d'-- d'-- d'-- | d'-- d'-- d'-- d'-- cis'-- cis'-- cis'-- cis'-- |
  d'2\mp d'8-- d'-- d'-- d'-- | d'-- d'-- d'-- d'-- d'-- d'-- d'-- d'-- | d'-- d'-- d'-- d'-- d'-- d'-- d'-- d'-- | cis'-- cis'-- cis'-- cis'-- cis'-- cis'-- cis'-- cis'-- |
  f'8\ff-- f'-- f'-- f'-- f'-- f'-- f'-- f'-- | e'-- e'-- e'-- e'-- e'-- e'-- e'-- e'-- | fis'1\> | e'1\p |
}

cellosM = {
  d1\pp | d1 | bes,1 | a,1 |
  d2\mp fis4( a4) | g2( e2) | b,2( d4 fis4) | a,1 |
  d2 a,2 | g,2( b,4 d4) | fis,2( b,2) | a,1 |
  g,2\p( b,2) | fis,2( a,2) | e,2( g,2) | a,2( cis2) |
  bes,2\mf\< d2 | c2 e2 | bes,2 d2 | c2 a,2\f |
  d4\f-> d8 d d4 a, | g,4-> g,8 g, e4 e, | b,4-> b,8 b, fis4 fis, | a,4-> a,8 a, a,4 a, |
  d4\mp-> d8 d d4 a, | g,4-> g,8 g, g,4 b, | fis,4-> fis,8 fis, b,4 b,8 b, | a,4-> a,8 a, a,4 a, |
  bes,4\ff-> bes,8 bes, bes,4 bes, | c4-> c8 c c4 c | d1\> | a,1\p |
}

bassesM = {
  d,1\pp | d,1 | bes,,1 | a,,1 |
  d,1\mp | g,,2 e,2 | b,,1 | a,,1 |
  d,1 | g,,1 | fis,,2 b,,2 | a,,1 |
  g,,1\p | fis,,1 | e,,1 | a,,1 |
  bes,,1\mf\< | c,1 | bes,,1 | c,2 a,,2\f |
  d,2\f d,2 | g,,2 e,2 | b,,2 fis,2 | a,,2 a,,2 |
  d,2 d,2 | g,,2 g,,2 | fis,,2 b,,2 | a,,2 a,,2 |
  bes,,2\ff bes,,2 | c,2 c,2 | d,1\> | a,,1\p |
}

percM = \drummode {
  R1*3 | cymr1:32\pp\< |
  R1*11\! | cymr1:32\pp\< |
  R1*3\! | sn1:32\p\< |
  <cymc bd>4\f r r2 | R1*3 |
  sn4\mp sn8 sn sn4 sn | sn4 sn8 sn sn4 sn | sn4 sn8 sn sn4 sn | r2. sn4:32\p\< |
  <cymc bd>4\ff r r2 | R1 | <cymc bd>4\ff r cymr2:32\> | R1\! |
}

music = <<
  \new StaffGroup <<
    \new Staff \with \flute { \tempo 4 = 96 \global \fluteM }
    \new Staff \with \oboe { \global \oboeM }
    \new Staff \with \clarinet { \global \clarinetM }
    \new Staff \with \bassoon { \global \bassoonM }
  >>
  \new StaffGroup <<
    \new Staff \with \horns { \global \hornsM }
    \new Staff \with \trumpets { \global \trumpetsM }
    \new Staff \with \trombones { \global \trombonesM }
    \new Staff \with \tuba { \global \tubaM }
  >>
  \new Staff \with \timpani { \global \timpaniM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \harp { \global \harpM }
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
