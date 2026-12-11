\version "2.24.0"
%% @title  Face the Beast
%% @room   hall
%% @wet    0.2
%% @lufs   -15.5
%% @bright 0.1
\include "../lib/orchestra.ily"

% Face the Beast. C minor, 152 bpm, 48 bars (76 s). Every boss fight.
% Low strings set a 3+3+2 pulse. After the hush the accents return before the running eighths.
%   1-4    Intro: the ostinato, timpani, piano and trumpet stabs on the accents.
%   5-12   A: the beast's theme on horns and trombones (Cm - Ab - G), violins in tremolo.
%   13-20  A': violins and trumpets take it an octave up; trombone stabs; flute runs.
%   21-28  B: E-flat major. a trumpet challenge and horn answer.
%   29-36  C: quiet cello strokes. Horn and choir enter, then the low accents gather underneath.
%   37-44  A'': upper violins over choir, with a brass arrival on G.
%   45-48  Tag: Ab, Bb, Cm stabs, a roll on G back to the top.

global = { \key c \minor \time 4/4 }

ostC = { c8-> c c c-> c c c-> c }
ostAb = { aes,8-> aes, aes, aes,-> aes, aes, aes,-> aes, }
ostG = { g,8-> g, g, g,-> g, g, g,-> g, }
ostBb = { bes,8-> bes, bes, bes,-> bes, bes, bes,-> bes, }
ostEb = { ees8-> ees ees ees-> ees ees ees-> ees }

lowDrive = {
  <>\mf \ostC | \ostC | \ostC | g,8-> g, d g,-> r d b,-> d |
  \ostC | \ostC | \ostAb | \ostG |
  \ostC | \ostBb | \ostAb | g,4.-> d4.-> b,4-> |
  \ostC | \ostC | \ostAb | \ostG |
  \ostC | \ostBb | \ostAb | bes,8-> f bes, d-> f aes f-> d |
  ees4.->\mp bes,4.-> ees4-> | aes,4.-> ees4.-> c4-> | \ostC | bes,4.-> f4.-> d4-> |
  ees4.-> bes,4.-> ees4-> | aes,4.-> ees4.-> c4-> | c4.-> g,4.-> ees4-> | g,2. r4 |
}

lowReturn = {
  c8->\p\< r4 c8-> r4 c8-> r | c8-> r4 c8-> r4 c8-> r |
  aes,8-> r4 aes,8-> r4 aes,8-> r | g,8-> r4 g,8-> r4 g,8->\mp r |
  <>\p \ostC | \ostC | \ostAb | \ostG |
  \ostC | \ostBb | \ostAb | \ostG |
  \ostAb | \ostBb | \ostC | g,1\mp |
}

celloOst = {
  \lowDrive
  c2\p r2 | c2 r2 | aes,2 r2 | g,2 r2 |
  \lowReturn
}

bassOst = {
  \transpose c c, { \lowDrive }
  R1*4 |
  \transpose c c, { \lowReturn }
}

violaOst = {
  g8->\f g g g-> g g g-> g | g8-> g g g-> g g g-> g | g8-> g g g-> g g g-> g | d'8-> d' d' d'-> d' d' d'-> d' |
  g8-> g g g-> g g g-> g | g8-> g g g-> g g g-> g | ees'8-> ees' ees' ees'-> ees' ees' ees'-> ees' | d'8-> d' d' d'-> d' d' d'-> d' |
  g8-> g g g-> g g g-> g | f'8-> f' f' f'-> f' f' f'-> f' | ees'8-> ees' ees' ees'-> ees' ees' ees'-> ees' | d'8-> d' d' d'-> d' d' d'-> d' |
  g8-> g g g-> g g g-> g | g8-> g g g-> g g g-> g | ees'8-> ees' ees' ees'-> ees' ees' ees'-> ees' | d'8-> d' d' d'-> d' d' d'-> d' |
  g8-> g g g-> g g g-> g | f'8-> f' f' f'-> f' f' f'-> f' | ees'8-> ees' ees' ees'-> ees' ees' ees'-> ees' | f'8-> f' f' f'-> f' f' f'-> f' |
  bes2\mp( g) | aes2( c') | g2( ees') | f'2( d') |
  bes2( g) | c'2( ees') | ees'2( c') | d'2( b) |
  R1*4 |
  \tremOn g1\p\< | g1 | aes1 | b1\mf \tremOff |
  g4.\p ees'4. g4 | g4. ees'4. g4 | aes4. ees'4. c'4 | b4. d'4. g4 |
  g4. ees'4. g4 | bes4. f'4. d'4 | aes4. ees'4. c'4 | b2 d'2 |
  ees'8-> ees' ees' ees'-> ees' ees' ees'-> ees' | f'8-> f' f' f'-> f' f' f'-> f' | g8-> g g g-> g g g-> g | \tremOn b1 \tremOff |
}

hornsM = {
  R1*4 |
  c'2->\ff g4. c'8 | ees'2 d'4 c'4 | aes2-> ees'4. d'8 | d'1 | c'2-> g4. c'8 | f'2 ees'4 d'4 | c'4-- d'-- ees'-- f'-- | g'1 |
  <ees' g'>1\p | <ees' g'>1 | <ees' aes'>1 | <d' g'>1 | <ees' g'>1 | <d' f'>1 | <ees' aes'>1 | <d' f'>1 |
  R1*2 | c'2->\ff g4. c'8 | f'2( ees'4 d') |
  R1 | aes2->\f ees'4. c'8 | g2( c'4 ees') | d'2. r4 |
  R1*2 | c'1\p\<( | d'1\mp) |
  g1\p~ | g1 | aes1\< | b1\mp |
  R1 | g2\p( c') | R1 | d'2( b) | R1 | bes2( d') | r2 ees'4\mf( f') | g'1->\ff |
  <c' ees'>8-> r r <c' ees'>8-> r r <c' ees'>8-> r | <d' f'>8-> r r <d' f'>8-> r r <d' f'>8-> r | <ees' g'>8-> r r <ees' g'>8-> r r <ees' g'>8-> r | <d' g'>1 |
}

trumpetsM = {
  <g' c''>8->\f r r <g' c''>8-> r r <g' c''>8-> r | R1 | <g' c''>8-> r r <g' c''>8-> r r <g' c''>8-> r | <g' b'>8-> r r <g' b'>8-> r r <g' b'>8-> r |
  R1*8 |
  c''2->\f g'4. c''8 | ees''2 d''4 c''4 | aes'2-> ees''4. d''8 | d''1 | c''2-> g'4. c''8 | f''2 ees''4 d''4 | c''4-- d''-- ees''-- f''-- | g''2 f''4 d''4 |
  ees'2\ff( bes') | aes'4.( g'8 f'4) r4 | R1*2 |
  ees'2->( bes') | R1*2 | r2 r4 d''4--\mf |
  R1*4 |
  R1*2 | <ees' aes'>1\mf\< | <d' g'>1\mf |
  R1*3 | g'2\p r2 | R1*2 | r2 ees''4\mf( f'') | g''1->\ff |
  <ees'' aes''>8-> r r <ees'' aes''>8-> r r <ees'' aes''>8-> r | <f'' bes''>8-> r r <f'' bes''>8-> r r <f'' bes''>8-> r | <g'' c'''>8-> r r <g'' c'''>8-> r r <g'' c'''>8-> r | <g' b'>2-> r2 |
}

trombonesM = {
  R1*4 |
  c2->\f g,4. c8 | ees2 d4 c4 | aes,2-> ees4. d8 | d1 | c2-> g,4. c8 | f2 ees4 d4 | c4-- d-- ees-- f-- | g1 |
  <c g>8->\f r r <c g>8-> r r <c g>8-> r | R1 | <aes, ees>8-> r r <aes, ees>8-> r r <aes, ees>8-> r | <g, d>8-> r r <g, d>8-> r r <g, d>8-> r |
  <c g>8-> r r <c g>8-> r r <c g>8-> r | <bes, f>8-> r r <bes, f>8-> r r <bes, f>8-> r | <aes, ees>8-> r r <aes, ees>8-> r r <aes, ees>8-> r | <bes, f>8-> r r <bes, f>8-> r r <bes, f>8-> r |
  ees2\p r2 | R1 | c2 r2 | bes,2 r2 | ees2 r2 | R1 | c2 r2 | g,2 r2 |
  R1*4 |
  R1*2 | <aes, ees>1\mf\< | <g, d>1\ff |
  c4->\p r2. | R1 | aes,4-> r2. | R1 | c4-> r2. | R1 | r2 ees4\mf( f) | g1->\ff |
  <aes, ees>8-> r r <aes, ees>8-> r r <aes, ees>8-> r | <bes, f>8-> r r <bes, f>8-> r r <bes, f>8-> r | <c g>8-> r r <c g>8-> r r <c g>8-> r | <g, d>1 |
}

tubaM = {
  c,1\f | c,1 | c,1 | g,,1 |
  c,1 | c,1 | aes,,1 | g,,1 | c,1 | bes,,1 | aes,,1 | g,,1 |
  c,1 | c,1 | aes,,1 | g,,1 | c,1 | bes,,1 | aes,,1 | bes,,1 |
  ees,2\p r2 | aes,,2 r2 | c,2 r2 | bes,,2 r2 | ees,2 r2 | aes,,2 r2 | c,2 r2 | g,,2 r2 |
  R1*4 |
  c,1\pp\< | c,1 | aes,,1 | g,,1\mp |
  c,1 | c,1 | aes,,1 | g,,1 | c,1 | bes,,1 | aes,,1 | g,,1 |
  aes,,1 | bes,,1 | c,1 | g,,1 |
}

pianoLow = {
  <c, c>8->\mf r8 r2. | <c, c>8-> r r <c, c>8-> r r <c, c>8-> r | <c, c>8-> r r <c, c>8-> r r <c, c>8-> r | <g,, g,>8-> r r <g,, g,>8-> r r <g,, g,>8-> r |
  <c, c>8->\p r8 r2. | R1 | <aes,, aes,>8-> r8 r2. | <g,, g,>8-> r8 r2. |
  R1*20 |
  <c, c>4\pp r r2 | R1 | <aes,, aes,>4 r r2 | <g,, g,>4 r r2 |
  <c, c>4\mf r r2 | <c, c>4 r r2 | <aes,, aes,>4\f r r2 | <g,, g,>4\ff r r2 |
  <c, c>4\p r2. | R1 | <aes,, aes,>4 r2. | R1 |
  R1*4 |
  <aes,, aes,>8-> r r <aes,, aes,>8-> r r <aes,, aes,>8-> r | <bes,, bes,>8-> r r <bes,, bes,>8-> r r <bes,, bes,>8-> r | <c, c>8-> r r <c, c>8-> r r <c, c>8-> r | <g,, g,>2-> r2 |
}

choirM = {
  R1*28 |
  R1*2 | c'1\p\<( | d'1\mf) |
  ees'1\mf\<( | g'1 | aes'1 | g'1\ff) |
  <c' g'>1\p | <c' g'>1 | <c' aes'>1 | <b d' g'>1 | <c' g'>1 | <d' f'>1 | <c' ees' aes'>1 | <b d' g'>1 |
  <c' ees' aes'>1 | <d' f' bes'>1 | <ees' g' c''>1 | <d' g' b'>1 |
}

fluteM = {
  R1*11 | r2 g''16\p( a'' b'' c''' d''' ees''' f''' g''') |
  R1*7 | r2 f''16\p( g'' a'' bes'' c''' d''' ees''' f''') |
  R1*8 |
  R1*4 |
  R1*3 | g'16\mf\<( a' b' c'' d'' ees'' f'' g'' a'' b'' c''' d''' ees''' f''' g'''8\ff) |
  R1*6 | c'''4\mp( d''' ees''' f''') | R1 |
  R1*4 |
}

timpaniM = {
  c4->\mp r8 c8-> r4 c8 c | c4-> r8 c8-> r4 c8 c | c4-> r8 c8-> r4 c8 c | g,4-> r8 g,8-> r4 g,8 g, |
  c4-> r r2 | R1 | aes,4-> r r2 | g,2:32\p\< g,4\mp r |
  c4-> r r2 | bes,4-> r r2 | aes,4-> r r2 | r2 g,2:32\p\< |
  c4->\mp r8 c8-> r4 c8 c | c4-> r8 c8-> r4 c8 c | aes,4-> r8 aes,8-> r4 aes,8 aes, | g,4-> r8 g,8-> r4 g,8 g, |
  c4-> r8 c8-> r4 c8 c | bes,4-> r8 bes,8-> r4 bes,8 bes, | aes,4-> r8 aes,8-> r4 aes,8 aes, | r2 bes,2:32\p\< |
  ees4->\mp r r2 | aes,4-> r r2 | c4-> r r2 | bes,4-> r r2 | ees4-> r r2 | aes,4-> r r2 | c4-> r r2 | g,4\pp r2. |
  R1*2 | aes,4\pp r r2 | g,4 r r2 |
  R1*2 | r2 aes,2:32\pp\< | g,2:32\p r2 |
  c4->\p r2. | R1 | aes,4 r2. | g,4 r2. |
  c4\p r2. | R1 | aes,4 r2. | g,2:32\mp r2 |
  aes,4-> r8 aes,8-> r4 aes,8 aes, | bes,4-> r8 bes,8-> r4 bes,8 bes, | c4-> r8 c8-> r4 c8 c | g,1:32 |
}

percM = \drummode {
  sn8->\mf sn sn sn-> sn sn sn-> sn | sn8-> sn sn sn-> sn sn sn-> sn | sn8-> sn sn sn-> sn sn sn-> sn | sn2:32\< <cymc bd>4\f r |
  R1*7 | r2 cymr2:32\pp\< |
  <cymc bd>4\f r r2 | R1*6 | r2 cymr2:32\pp\< |
  <cymc bd>4\mf r r2 | R1*3 | bd4\mp r r2 | R1*3 |
  R1*4 |
  R1*2 | r2 sn2:32\pp | sn2:32\< cymc4\mp r |
  bd4\p r2. | r2 r4 sn8\pp sn | R1 | r2 sn4\p r |
  bd4\p r2. | r2 r4 sn8\pp sn | R1 | r2 cymr2:32\p\< |
  <cymc bd>8->\mf r r <cymc bd>8-> r r <cymc bd>8-> r | bd8-> r r bd8-> r r bd8-> r | <cymc bd>8-> r r <cymc bd>8-> r r <cymc bd>8-> r | R1 |
}

violinsIM = {
  R1*4 |
  \tremOn c'''1\p | c'''1 | c'''1 | b''1 | c'''1 | d'''1 | c'''1 | b''1 \tremOff |
  c''2->\f g'4. c''8 | ees''2 d''4 c''4 | aes'2-> ees''4. d''8 | d''1 | c''2-> g'4. c''8 | f''2 ees''4 d''4 | c''4-- d''-- ees''-- f''-- | g''2 f''4 d''4 |
  g''2\mp~ g'' | aes''2( f'') | g''2( ees'') | f''2( d'') |
  g''2~ g'' | aes''2~ aes'' | g''2~ g'' | g''2( b'') |
  R1*4 |
  \tremOn g'1\p\< | c''1 | ees''1 | d''1\ff \tremOff |
  c'''2->\mf g''4. c'''8 | ees'''2( d'''4 c''') | aes''2-> ees'''4. d'''8 | d'''1 | c'''2-> g''4. c'''8 | f'''2( ees'''4 d''') | c'''4-- d'''-- ees'''-- f'''-- | g'''2\> r2\! |
  ees'''8-> ees''' ees''' ees'''-> ees''' ees''' ees'''-> ees''' | f'''8-> f''' f''' f'''-> f''' f''' f'''-> f''' | g'''8-> g''' g''' g'''-> g''' g''' g'''-> g''' | \tremOn g''1 \tremOff |
}

violinsIIM = {
  R1*4 |
  \tremOn g''1\p | g''1 | aes''1 | g''1 | g''1 | f''1 | aes''1 | g''1 \tremOff |
  ees''8->\f ees'' ees'' ees''-> ees'' ees'' ees''-> ees'' | ees''8-> ees'' ees'' ees''-> ees'' ees'' ees''-> ees'' | c''8-> c'' c'' c''-> c'' c'' c''-> c'' | b'8-> b' b' b'-> b' b' b'-> b' |
  ees''8-> ees'' ees'' ees''-> ees'' ees'' ees''-> ees'' | d''8-> d'' d'' d''-> d'' d'' d''-> d'' | c''8-> c'' c'' c''-> c'' c'' c''-> c'' | d''8-> d'' d'' d''-> d'' d'' d''-> d'' |
  ees''2\p~ ees'' | ees''2( c'') | ees''2( c'') | d''2( bes') |
  ees''2~ ees'' | ees''2~ ees'' | ees''2~ ees'' | d''2~ d'' |
  R1*4 |
  \tremOn ees'1\p\< | g'1 | c''1 | b'1\ff \tremOff |
  ees''2\mp( g') | g'2( ees'') | c''2( aes') | b'1 | ees''2( g') | d''2( bes') | aes'2( c'') | b'1 |
  c''8-> c'' c'' c''-> c'' c'' c''-> c'' | d''8-> d'' d'' d''-> d'' d'' d''-> d'' | ees''8-> ees'' ees'' ees''-> ees'' ees'' ees''-> ees'' | \tremOn d''1 \tremOff |
}

music = <<
  \new Staff \with \flute { \tempo 4 = 152 \global \fluteM }
  \new StaffGroup <<
    \new Staff \with \horns { \global \hornsM }
    \new Staff \with \trumpets { \global \trumpetsM }
    \new Staff \with \trombones { \global \trombonesM }
    \new Staff \with \tuba { \global \tubaM }
  >>
  \new Staff \with \timpani { \global \timpaniM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \piano { \global \clef bass \pianoLow }
  \new Staff \with \choir { \global \choirM }
  \new StaffGroup <<
    \new Staff \with \violinsI { \global \violinsIM }
    \new Staff \with \violinsII { \global \violinsIIM }
    \new Staff \with \violas { \global \violaOst }
    \new Staff \with \cellos { \global \celloOst }
    \new Staff \with \basses { \global \bassOst }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
