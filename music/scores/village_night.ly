%% @title  Nocturne for Crestview
%% @room   hall
%% @wet    0.32
%% @lufs   -19
%% @bright -0.2
\include "../lib/orchestra.ily"

% Nocturne for Crestview. A-flat major, 63 bpm, 28 bars (107 s). Any island at night.
%   1-2    Intro: piano arpeggios.
%   3-10   A: the tune on piano over its own arpeggios; soft strings; celesta stars.
%   11-18  A2: a solo cello sings the tune; the harp takes over the arpeggios.
%   19-22  B: a clarinet remembers Bobert's Theme, in F minor shading (Fm7 - Db - Bbm7 - Eb).
%   23-26  B2: the strings swell, then turn to D-flat minor (iv) for a moment of homesickness.
%   27-28  Coda: piano and celesta alone, leaning on E-flat back to the start.

global = { \key aes \major \time 4/4 }

pAb = { aes,8 ees aes c' ees' c' aes ees }
pDbM = { des8 aes c' f' aes' f' c' aes }
pFm = { f,8 c ees aes c' aes ees c }
pEbs = { ees,8 bes, ees aes ees, bes, ees g }
pAbC = { c8 aes c' ees' aes' ees' c' aes }
pDb = { des8 aes des' f' aes' f' des' aes }
pBbm = { bes,8 f aes des' f' des' aes f }
pEbSeven = { ees,8 bes, des g bes g des bes, }
pDbm = { des8 aes des' fes' aes' fes' des' aes }
pBbmEb = { bes,8 f aes des' ees, bes, des g }

pianoRH = {
  R1 | r2 aes'4\p( c''4) |
  c''2\mf( ees''4 aes''4 | g''2. f''8 ees'' | f''2 c''4 des''4 | bes'1) |
  c''2( ees''4 aes''4 | bes''2.\< aes''8 f'' | aes''4\> g''8 f'' f''4. ees''8) | ees''2\!( des''4 c''4) |
  <ees'' aes''>2\pp r2 | <c'' ees''>2 r2 | <c'' f''>2 r2 | <aes' ees''>2 <g' ees''>2 |
  <c'' ees''>2 r2 | <des'' f''>2 r2 | <des'' f''>2 r2 | <des'' g''>2 r2 |
  R1*4 |
  <aes' des'' f''>2\pp r2 | <aes' des'' fes''>2 r2 | <aes' c'' ees''>2 r2 | <aes' des'' f''>2 <g' bes' des''>2 |
  r2 r4 c'''8\pp( ees''') | ees'''2 r2 |
}

pianoLH = {
  \pAb\p | \pDbM |
  \pAb\pp | \pFm | \pDbM | \pEbs |
  \pAbC | \pDb | \pBbm | \pEbSeven |
  R1*8 |
  \pFm\pp | \pDb | \pBbm | \pEbs |
  des2.\p r4 | des2. r4 | \pAbC | \pBbmEb |
  \pAb\pp | \pEbs |
}

celestaM = {
  R1*2 |
  R1*3 | r2 aes''8\p( bes'' ees''' g''') |
  R1*3 | r2 r8 g''( bes'' des''') |
  R1*3 | r2 aes''8( bes'' ees''' g''') |
  R1*3 | r2 r8 g''( bes'' des''') |
  r4 c'''4\pp( aes'' f'') | r4 aes''4( f'' des'') | r4 f''4( des'' bes') | r4 bes''4( g'' ees'') |
  R1*4 |
  r2 ees'''4\pp( c''') | aes''2 r2 |
}

harpM = {
  R1*10 |
  \pAb\p | \pFm | \pDbM | \pEbs |
  \pAbC | \pDb | \pBbm | \pEbSeven |
  R1*4 |
  r4 f''2\pp r4 | r4 fes''2 r4 | R1*2 |
  R1*2 |
}

clarinetM = {
  R1*18 |
  aes2\mf( ees'2 | des'4. c'8 bes4 c'4 | aes2 f2 | ees1) |
  f'1\pp\<( | fes'1\p\> | ees'2 c'2 | des'2\pp des'2) |
  R1*2 |
}

celloM = {
  R1*10 |
  c'2\mp( ees'4 aes'4 | g'2. f'8 ees' | f'2 c'4 des'4 | bes1) |
  c'2( ees'4 aes'4 | bes'2.\< aes'8 f' | aes'4\> g'8 f' f'4. ees'8) | ees'2\!( des'2) |
  f1\pp( | aes2 f2 | des2 f2 | ees1) |
  R1*3 | r2 ees2\pp( |
  aes,4) r r2 | R1 |
}

violinsM = {
  R1*2 |
  ees'1\pp( | ees'1 | f'1 | aes'2 g'2) |
  ees'1( | f'1 | f'1 | g'1) |
  ees'1( | ees'1 | f'1 | aes'2 g'2) |
  ees'1( | f'1 | f'1 | g'1) |
  aes'1( | aes'1 | f'1 | aes'2 g'2) |
  aes''2\mf\<( f''4 des''4 | ees''1\f\> | ees''2 c''4 aes'4 | bes'2\p g'2) |
  aes'2\pp r2 | R1 |
}

lowStringsM = {
  R1*2 |
  c'1\pp( | c'1 | c'1 | bes2 bes2) |
  c'1( | des'1 | des'1 | des'1) |
  c'1( | c'1 | c'1 | bes2 bes2) |
  c'1( | des'1 | des'1 | des'1) |
  c'1( | des'1 | des'1 | bes2 bes2) |
  des'1\mp( | fes'1 | c'1 | des'2 des'2) |
  c'2\pp r2 | R1 |
}

music = <<
  \new Staff \with \clarinet { \tempo 4 = 63 \global \clarinetM }
  \new Staff \with \celesta { \global \celestaM }
  \new Staff \with \harp { \global \harpM }
  \new PianoStaff \with { instrumentName = "Piano" } <<
    \new Staff \with \piano { \global \pianoRH }
    \new Staff \with \piano { \global \clef bass \pianoLH }
  >>
  \new Staff \with \soloCello { \global \celloM }
  \new StaffGroup <<
    \new Staff \with \stringsSoft { \set Staff.instrumentName = "Violins" \global \violinsM }
    \new Staff \with \stringsSoft { \set Staff.instrumentName = "Violas" \set Staff.midiPanPosition = #0.3 \global \clef alto \lowStringsM }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
