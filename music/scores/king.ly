\version "2.24.0"
%% @title  The Crown of Tulane
%% @room   hall
%% @wet    0.22
%% @lufs   -15.5
\include "../lib/orchestra.ily"

% The Crown of Tulane. E-flat minor, a fast 3/4 scherzo (168 bpm, one in a bar), 80 bars (86 s).
% The King Stuart fight: Tulane's court dance turned sinister, the Tulane Fanfare in minor, against
% Bobert's Theme.
%   1-8    Intro: low strings, timpani and the harpsichord (Tulane's court) in a dark dance.
%   9-24   A: the Tulane Fanfare in minor on trombones and horns, a violin ostinato.
%   25-40  B: G-flat major. Bobert's Theme on the trumpets, then the violins take it higher.
%   41-48  C: the duel. Two bars of fanfare (trombones), two of Bobert (trumpets), climbing.
%   49-64  A': the fanfare, tutti with choir.
%   65-72  D: the court dance hollowed out: pizzicato, harpsichord, a whispering choir, a snare roll.
%   73-80  Tag: Bobert's rising fifth, the fanfare's head, stabs on C-flat and B-flat, back to the top.

global = { \key ees \minor \time 3/4 }

% Ostinato figures (violins II; the violas play them an octave down).
oEbm = { ees'8-> ges' bes' ges' ees' ges' }
oCb = { ees'8-> ges' ces'' ges' ees' ges' }
oAbm = { ees'8-> aes' ces'' aes' ees' aes' }
oBb = { d'8-> f' bes' f' d' f' }
oGb = { des'8-> ges' bes' ges' des' ges' }
oDb = { des'8-> f' aes' f' des' f' }
oFb = { ces'8-> fes' aes' fes' ces' fes' }

% Low strings, one bar each.
lEbm = { ees4-> bes, bes, }
lCb = { ces4-> ges, ges, }
lAbm = { aes,4-> ees ees }
lBb = { bes,4-> f f }
lGb = { ges,4-> des des }
lDb = { des4-> aes, aes, }
lFb = { fes,4-> ces ces }

ostA = { \oEbm \oEbm \oBb \oBb  \oEbm \oCb \oAbm \oEbm  \oEbm \oEbm \oBb \oBb  \oEbm \oCb \oDb \oDb }
ostB = { \oGb \oGb \oCb \oGb  \oEbm \oEbm \oDb \oDb  \oGb \oGb \oCb \oCb  \oGb \oEbm \oDb \oBb }
ostC = { \oEbm \oEbm \oGb \oCb  \oFb \oFb \oBb \oBb }
ostAp = { \oEbm \oEbm \oBb \oBb  \oEbm \oCb \oAbm \oEbm  \oEbm \oEbm \oBb \oBb  \oEbm \oCb \oAbm \oBb }

lowIntro = { \lEbm \lEbm \lEbm \lEbm \lCb \lCb \lBb \lBb }
lowA = { \lEbm \lEbm \lBb \lBb  \lEbm \lCb \lAbm \lEbm  \lEbm \lEbm \lBb \lBb  \lEbm \lCb \lDb \lDb }
lowB = { \lGb \lGb \lCb \lGb  \lEbm \lEbm \lDb \lDb  \lGb \lGb \lCb \lCb  \lGb \lEbm \lDb \lBb }
lowC = { \lEbm \lEbm \lGb \lCb  \lFb \lFb \lBb \lBb }
lowAp = { \lEbm \lEbm \lBb \lBb  \lEbm \lCb \lAbm \lEbm  \lEbm \lEbm \lBb \lBb  \lEbm \lCb \lAbm \lBb }
lowD = { ees4 r r | ees4 r r | ces4 r r | ces4 r r | aes,4 r r | aes,4 r r | bes,4 r bes, | bes,4 bes, bes, }
lowTag = { \lEbm \lEbm ees2.\p | bes,2. | <>\mf  ces4-> r r | ces4-> ces ces | bes,2.-> | bes,2. }

% The Tulane Fanfare, in minor (trombone register).
fanA = { bes,4-> ees8. f16 ges4 | bes2. | aes8. ges16 f8. ees16 f4 | bes,2. | }
fanB = { bes,4-> ees8. f16 ges4 | ces'2. | bes8. aes16 ges8. f16 ges4 | ees2. | }
fanBdb = { bes,4-> ees8. f16 ges4 | ces'2. | des'8. ces'16 bes8. aes16 bes4 | aes2. | }
fanBbb = { bes,4-> ees8. f16 ges4 | ces'2. | bes8. aes16 ges8. f16 ges4 | f2. | }
fanFull = { \fanA \fanB \fanA \fanBdb }
fanFullP = { \fanA \fanB \fanA \fanBbb }

% Bobert's Theme in G-flat (trumpet register).
heroA = { ges'2( des''4~ | des''2.) | ces''4.( bes'8 aes'4 | bes'2.) | ges'2( ees'4~ | ees'2.) | des'2.~ | des'2. | }
heroB = { ges'2( des''4~ | des''2.) | ees''4.( des''8 ces''4 | ees''2.) | des''2( ges''4~ | ges''2.) | f''2.~ | f''2. | }

fluteM = {
  R2.*32 |
  R2.*8 |
  R2.*8 |
  R2.*8 | r2 bes''4\mp | R2.*3 | r2 ges''4 | R2. | aes''4.\p( ges''8 f''4) | f''2. |
  R2.*8 |
  ees'''2\ff bes'''4~ | bes'''2. | R2.*2 | ees'''4-> r r | ees'''4-> ees''' ees''' | d'''2.-> | R2. |
}

hornsM = {
  R2.*4 | ges'2.\mf\<( | ces''2.) | <d' f'>4->\f r r | <d' f'>4-> q q |
  <>\ff \transpose c c' { \fanFull }
  bes2.\mp~ | bes2. | ces'2.~ | ces'2. | bes2.~ | bes2. | aes2.~ | aes2. |
  bes2.~ | bes2. | ces'2.~ | ces'2. | des'2. | bes2. | aes2. | aes2. |
  R2.*3 | r2 <ees' ges'>4\p | R2.*3 | r2 <d' f'>4\p |
  <>\ff \transpose c c' { \fanFullP }
  R2.*8 |
  ees'2\ff bes'4~ | bes'2. | R2.*2 | <ces' ees' ges'>4-> r r | <ces' ees' ges'>4-> q q | <bes d' f'>2.-> | R2. |
}

trumpetsM = {
  R2.*6 | <d'' f''>4->\f r r | <d'' f''>4-> q q |
  <ges' bes'>4\pp r r | R2.*3 | <ges' bes'>4 r r | R2.*3 | <ges' bes'>4 r r | R2.*3 | <ges' bes'>4 r r | R2.*3 |
  <>\ff \heroA
  R2.*8 |
  R2.*2 | ges'2\ff( des''4 | ces''2.) | R2.*2 | aes'2( ees''4 | d''2.) |
  <>\ff \transpose c c' { \fanFullP }
  R2.*8 |
  ees'2\ff bes'4~ | bes'2. | R2.*2 | <ces'' ees''>4-> r r | <ces'' ees''>4-> q q | <bes' d''>2.-> | R2. |
}

trombonesM = {
  R2.*8 |
  <>\ff \fanFull
  R2.*16 |
  bes,4->\ff ees8. f16 ges4 | bes2. | R2.*2 | ces4-> fes8. ges16 aes4 | ces'2. | R2.*2 |
  <>\ff \fanFullP
  R2.*8 |
  R2.*2 | bes,4->\ff ees8. f16 ges4 | bes2. | <ces ges>4-> r r | <ces ges>4-> q q | <bes, f>2.-> | R2. |
}

tubaM = {
  ees,2.\f | ees,2. | ees,2. | ees,2. | ces,2. | ces,2. | bes,,2. | bes,,2. |
  ees,2. | ees,2. | bes,,2. | bes,,2. | ees,2. | ces,2. | aes,,2. | ees,2. |
  ees,2. | ees,2. | bes,,2. | bes,,2. | ees,2. | ces,2. | des,2. | des,2. |
  R2.*16 |
  ees,2.\p | ees,2. | ges,,2. | ces,2. | fes,,2. | fes,,2. | bes,,2. | bes,,2. |
  ees,2.\ff | ees,2. | bes,,2. | bes,,2. | ees,2. | ces,2. | aes,,2. | ees,2. |
  ees,2. | ees,2. | bes,,2. | bes,,2. | ees,2. | ces,2. | aes,,2. | bes,,2. |
  R2.*8 |
  ees,2.\mf | ees,2. | R2.*2 | ces,4->\mf r r | ces,4-> ces, ces, | bes,,2.-> | R2. |
}

timpaniM = {
  ees4->\f r r | ees4-> r r | ees4-> r r | ees4-> r ees | ces4-> r r | ces4-> r r | bes,4-> r r | bes,2.:32\< |
  \repeat unfold 4 { ees4->\f r r | R2. | bes,4-> r r | R2. | }
  ges,4->\mp r r | R2.*7 | ges,4->\p r r | R2.*6 | r2 bes,4:32\pp |
  ees4\pp r2 | R2. | ges,4 r2 | R2. | fes,4 r2 | R2. | bes,4 r2 | r2 bes,4:32\pp |
  ees4->\mf r ees | ees4-> r r | bes,4-> r bes, | bes,4-> r r |
  ees4-> r r | ces4 r r | aes,4 r r | ees4 r r |
  ees4->\f r ees | ees4-> r r | bes,4-> r bes, | bes,4-> r r |
  ees4->\mf r r | ces4 r r | aes,4\p r r | bes,2.:32\pp |
  ees4\p r r | R2. | ces4 r r | R2. | aes,4\pp r2 | R2. | bes,2.:32\pp\< | bes,2.:32\mp |
  ees4->\mf r r | ees4-> r r | R2.*2 | ces4-> r r | ces4-> ces ces | bes,2.-> | bes,2.:32\mf |
}

percM = \drummode {
  R2.*8 |
  <cymc bd>4\f r r | R2.*15 |
  <cymc bd>4\f r r | R2.*15 |
  bd4\pp r r | R2.*6 | r2 cymr4:32\pp |
  <cymc bd>4\mf r2 | r2 sn4\mp | R2. | r2 sn4 | R2.*4 |
  <cymc bd>4\mf sn8\mp sn sn4 | bd4 sn8 sn sn4 | bd4 sn8 sn sn4 | bd4 sn8 sn sn8 sn |
  bd4\mp r2 | R2.*3 |
  R2.*6 | r2 sn4:32\ppp\< | sn2:32 sn4:32\mp |
  <cymc bd>4 r r | R2.*3 | <cymc bd>4 r r | bd4 bd bd | <cymc bd>2. | R2. |
}

harpsichordM = {
  \transpose c c' { <>\f \oEbm \oEbm \oEbm \oEbm \oCb \oCb \oBb \oBb }
  <>\p \transpose c c' { \ostA }
  R2.*40 |
  \transpose c c' { <>\f \oEbm \oEbm \oCb \oCb \oAbm \oAbm \oBb \oBb }
  R2.*8 |
}

choirM = {
  R2.*48 |
  <ees' ges'>2.\f | q2. | <d' f'>2. | q2. | <ees' ges'>2. | <ees' ges'>2. | <ees' aes'>2. | <ees' ges'>2. |
  <ees' ges'>2. | q2. | <d' f'>2. | q2. | <ees' ges'>2. | <ees' ges'>2. | <ees' aes'>2. | <d' f'>2. |
  ees'2.\mp~ | ees'2. | ees'2.\<~ | ees'2. | ees'2.~ | ees'2. | d'2.~ | d'2.\ff |
  <ees' bes'>2.\mf | q2. | R2.*2 | <ces' ees' ges'>4-> r r | <ces' ees' ges'>4-> q q | <bes d' f'>2.-> | R2. |
}

violinsIM = {
  R2.*8 |
  \tremOn ges''2.\mp | ges''2. | f''2. | f''2. | ges''2. | ges''2. | ces'''2. | bes''2. |
  ges''2. | ges''2. | f''2. | f''2. | ges''2. | ges''2. | f''2. | f''2. \tremOff |
  R2.*8 |
  <>\ff \transpose c c' { \heroB }
  \tremOn bes''2.\pp | bes''2. | bes''2. | ces'''2. | ces'''2. | ces'''2. | d'''2. | d'''2.\p \tremOff |
  <>\ff \transpose c c'' { \fanFullP }
  R2.*8 |
  ees''2\ff bes''4~ | bes''2. | \tremOn bes''2. | bes''2. \tremOff | <ces'' ees'' ges''>4-> r r | <ces'' ees'' ges''>4-> q q | <bes' d'' f''>2.-> | R2. |
}

violinsIIM = {
  R2.*8 |
  <>\mf \ostA
  \ostB
  <>\mp \ostC
  <>\mf \ostAp
  R2.*8 |
  \oEbm \oEbm \oEbm \oEbm <ces'' ees''>4-> r r | <ces'' ees''>4-> q q | <bes' d''>2.-> | R2. |
}

violasM = {
  R2.*8 |
  <>\mf \transpose c c, { \ostA }
  bes2.\mp | bes2. | ces'2. | bes2. | bes2. | bes2. | aes2. | aes2. |
  bes2. | bes2. | ces'2. | ces'2. | bes2. | bes2. | aes2. | aes2. |
  R2.*8 |
  <>\mp \transpose c c, { \ostAp }
  \set Staff.midiInstrument = "pizzicato strings"
  ges4\mf r r | ges4 r r | ges4 r r | ges4 r r | ces'4 r r | ces'4 r r | d'4 r d' | d'4 d' d' |
  \set Staff.midiInstrument = "string ensemble 1"
  \transpose c c, { \oEbm \oEbm \oEbm \oEbm } <ges ces'>4-> r r | <ges ces'>4-> q q | <f bes>2.-> | R2. |
}

cellosM = {
  <>\f \lowIntro
  <>\mp \lowA
  <>\p \lowB
  <>\pp \lowC
  <>\mf \lowAp
  \set Staff.midiInstrument = "pizzicato strings"
  <>\mf \lowD
  \set Staff.midiInstrument = "string ensemble 1"
  <>\mf \lowTag
}

bassesM = {
  <>\f \transpose c c, { \lowIntro \lowA }
  ges,,4\mp r2 | ges,,4 r2 | ces,4 r2 | ges,,4 r2 |
  ees,4 r2 | ees,4 r2 | des,4 r2 | des,4 r2 |
  \transpose c c, { \lGb \lGb \lCb \lCb  \lGb \lEbm \lDb \lBb }
  <>\p \transpose c c, { \lowC \lowAp }
  \set Staff.midiInstrument = "pizzicato strings"
  <>\mf \transpose c c, { \lowD }
  \set Staff.midiInstrument = "contrabass"
  <>\ff \transpose c c, { \lowTag }
}

music = <<
  \new Staff \with \flute { \tempo 4 = 168 \global \fluteM }
  \new StaffGroup <<
    \new Staff \with \horns { \global \hornsM }
    \new Staff \with \trumpets { \global \trumpetsM }
    \new Staff \with \trombones { \global \trombonesM }
    \new Staff \with \tuba { \global \tubaM }
  >>
  \new Staff \with \timpani { \global \timpaniM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \harpsichord { \global \harpsichordM }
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
