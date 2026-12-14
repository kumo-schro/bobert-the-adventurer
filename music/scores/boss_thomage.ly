\version "2.24.0"
%% @title  Thomage, the Nightmare Mage
%% @room   dream
%% @wet    0.28
%% @lufs   -16.5
%% @bright -0.1
\include "../lib/orchestra.ily"

% Thomage, the Nightmare Mage. F minor, 132 bpm, 48 bars (87 s). The fight in the dream.
% Two layers: fast notes on top (sixteenth-note spells spinning in harp, violins, flute and
% celesta, each with a wrong-note B or F-sharp in it) and slow, legato dream bass underneath
% (cellos, basses, pad and voices sinking by half steps, one note every two bars, each one swelling
% and fading like breathing).
%   1-4    Intro: the harp spins alone over a low F.
%   5-12   A: first violins spin; the bass sinks F - E - Eb - D (Fm, C/E, Ab/Eb, Bdim7/D).
%   13-20  A': flute and celesta spin an octave higher; the horns sing Thomage's sly tune
%          over Db - C - Bb - C; marimba star bolts.
%   21-28  B: he casts faster. Horns drag Bobert's Theme down in whole steps (Db, B, A minor, G7);
%          trombones join the bass; timpani, crash.
%   29-32  He sinks down, tired: no spinning, only the dream bass, voices and a celesta clock.
%   33-36  He wakes: the violins spin again from nothing.
%   37-44  A'': everything: Thomage's opening tune on horns over the spinning and the sinking bass.
%   45-48  Tag: the spinning fades over Db and C7; the harp takes it back to the start.

global = { \key f \minor \time 4/4 }

% One bar of spinning for each chord: up and down, then up again from a neighbour note.
sFm = { f'16 aes' c'' f'' aes'' f'' c'' aes' b' c'' f'' aes'' c''' aes'' f'' c'' }
sCE = { e'16 g' c'' e'' g'' e'' c'' g' fis' g' c'' e'' g'' e'' c'' g' }
sAbEb = { ees'16 aes' c'' ees'' aes'' ees'' c'' aes' a' c'' ees'' aes'' c''' aes'' ees'' c'' }
sBdim = { d'16 f' aes' b' d'' b' aes' f' e' f' aes' b' d'' f'' d'' b' }
sDbM = { des'16 f' aes' c'' f'' c'' aes' f' g' aes' c'' f'' aes'' f'' c'' aes' }
sC = { c'16 e' g' bes' e'' bes' g' e' fis' g' bes' e'' g'' e'' bes' g' }
sBbm = { bes16 des' f' bes' des'' bes' f' des' e' f' bes' des'' f'' des'' bes' f' }
sDb = { des'16 f' aes' des'' f'' des'' aes' f' g' aes' des'' f'' aes'' f'' des'' aes' }
sB = { b16 dis' fis' b' dis'' b' fis' dis' e' fis' b' dis'' fis'' dis'' b' fis' }
sAm = { a16 c' e' a' c'' a' e' c' dis' e' a' c'' e'' c'' a' e' }
sG = { g16 b d' f' b' f' d' b cis' d' f' b' d'' b' f' d' }

spinA = { \sFm \sFm \sCE \sCE \sAbEb \sAbEb \sBdim \sBdim }
spinAp = { \sDbM \sDbM \sC \sC \sBbm \sBbm \sC \sC }

fluteM = {
  R1*12 |
  <>\pp \transpose c c' \spinAp |
  R1*16 |
  <>\p \spinA |
  R1*4 |
}

hornsM = {
  R1*12 |
  f'2\mp( aes'4 g'4 | f'1) | e'2( g'4 bes'4 | a'2 g'2) | f'2( des'4 bes4 | c'1) | e'2( g'4 bes'4 | c''1) |
  des'2\mf( aes'2) | ges'4.( f'8 ees'4 f'4) | b2( fis'2) | e'4.( dis'8 cis'4 dis'4) |
  a2\f( e'2) | d'4.( c'8 b4 c'4) | g2( d'2) | f'1 |
  R1*8 |
  c'2\f( aes4 b4 | c'1) | e'2( d'4 c'4 | g1) | aes2( c'4 ees'4 | d'2 c'2) | b2( d'4 f'4 | aes'1) |
  R1*4 |
}

trombonesM = {
  R1*20 |
  <des aes>1\p\< | <des aes>1\> | <b, fis>1\p\< | <b, fis>1\> | <a, e>1\p\< | <a, e>1\> | <g, d>1\p\< | <g, f>2.\> r4\! |
  R1*8 |
  <f, c>1\mp\< | <f, c>1\> | <e, c>1\mp\< | <e, c>1\> | <ees, c>1\mp\< | <ees, c>1\> | <d, aes,>1\mp\< | <d, aes,>1\> |
  <des, aes,>1\p | <des, aes,>2.\> r4\! | R1*2 |
}

timpaniM = {
  R1*12 |
  f,4\p r r2 | R1 | c4 r r2 | R1 | bes,4 r r2 | R1 | c2:32\pp\< c4\mp r | R1 |
  des4\mf r r2 | R1 | b,4 r r2 | R1 | a,4 r r2 | R1 | g,4 r r2 | g,2:32\p\< g,4\f r |
  R1*4 | d4\pp r r2 | R1 | c1:32\pp\< | c2.:32 c4\f |
  f,4\f r r2 | R1 | e,4 r r2 | R1 | ees,4 r r2 | R1 | d,4 r r2 | d,2:32\mp\< d,4\f r |
  des4\p r r2 | R1 | c4\pp r r2 | R1 |
}

percM = \drummode {
  R1*4 | tri4\pp r r2 | R1*7 |
  tri4\pp r r2 | R1*6 | r2 cymr2:32\ppp\< |
  cymc4\mp r r2 | R1*6 | sn2:32\pp\< sn4\mp r |
  R1*6 | cymr1:32\ppp\< | cymr2.:32 cymr4\mp |
  cymc4\mf r r2 | R1*6 | r2 cymr2:32\ppp\< |
  cymc4\mp r r2 | R1*3 |
}

marimbaM = {
  R1*12 |
  r2 c'''8-.\mp f'''-. aes'''-. r | R1 | r2 bes''8-. e'''-. g'''-. r | R1 | r2 des'''8-. f'''-. bes'''-. r | R1*3 |
  r2 aes''8-.\mf des'''-. f'''-. r | R1 | r2 fis''8-. b''-. dis'''-. r | R1 | r2 e''8-. a''-. c'''-. r | R1 | r2 f''8-. b''-. d'''-. r | R1 |
  R1*8 |
  r2 c'''8-.\f f'''-. aes'''-. r | R1 | r2 c'''8-. e'''-. g'''-. r | R1 | r2 c'''8-. ees'''-. aes'''-. r | R1 | r2 b''8-. d'''-. f'''-. r | R1 |
  R1*4 |
}

celestaM = {
  R1*12 |
  <>\p \transpose c c' \spinAp |
  R1*8 |
  \repeat unfold 2 { c''8\pp e'' g'' bes'' c''' bes'' g'' e'' } |
  \repeat unfold 2 { des''8 f'' aes'' c''' f''' c''' aes'' f'' } |
  \repeat unfold 2 { d''8 f'' aes'' b'' d''' b'' aes'' f'' } |
  \repeat unfold 2 { c''8 e'' g'' bes'' c''' bes'' g'' e'' } |
  R1*12 |
}

harpM = {
  <>\p \sFm \sFm \sDbM \sDbM |
  R1*24 |
  c,2\p r2 | R1 | des,2 r2 | R1 | d,2 r2 | R1 | c,2 r2 | R1 |
  R1*10 |
  <>\p \sC <>\pp \sC |
}

voicesM = {
  R1*28 |
  <e g bes>1\pp~ | <e g bes>1 | <f aes c'>1~ | <f aes c'>1 | <f aes b>1\<~ | <f aes b>1 | <e g bes>1~ | <e g bes>1 |
  <f aes c'>1\mp~ | <f aes c'>1 | <e g c'>1~ | <e g c'>1 | <ees aes c'>1~ | <ees aes c'>1 | <d f b>1~ | <d f b>1 |
  R1*4 |
}

padM = {
  <f aes c'>1\p~ | <f aes c'>1 | <f aes des'>1~ | <f aes des'>1 |
  <f aes c'>1~ | <f aes c'>1 | <e g c'>1~ | <e g c'>1 | <ees aes c'>1~ | <ees aes c'>1 | <d f b>1~ | <d f b>1 |
  <des f c'>1~ | <des f c'>1 | <c e bes>1~ | <c e bes>1 | <bes, des f>1~ | <bes, des f>1 | <c e bes>1~ | <c e bes>1 |
  <des f aes>1\mp~ | <des f aes>1 | <b, dis fis>1~ | <b, dis fis>1 | <a, c e>1~ | <a, c e>1 | <g, b, d f>1~ | <g, b, d f>1 |
  <c e bes>1\p~ | <c e bes>1 | <des f c'>1~ | <des f c'>1 | <d f b>1~ | <d f b>1 | <c e bes>1~ | <c e bes>1 |
  <f aes c'>1\mp~ | <f aes c'>1 | <e g c'>1~ | <e g c'>1 | <ees aes c'>1~ | <ees aes c'>1 | <d f b>1~ | <d f b>1 |
  <des f c'>1\p~ | <des f c'>1 | <c e bes>1~ | <c e bes>1 |
}

violinsIM = {
  R1*4 |
  <>\mf \spinA |
  R1*8 |
  <>\f \sDb \sDb \sB \sB \sAm \sAm \sG \sG |
  R1*4 |
  <>\pp\< \sBdim \sBdim \sC \sC |
  <>\f \spinA |
  <>\mp \sDbM <>\p \sDbM | R1*2 |
}

violinsIIM = {
  R1*20 |
  \tremOn f'1\mp | aes'1 | dis'1 | fis'1 | e'1 | c'1 | f'1 | d'1 \tremOff |
  R1*4 |
  \tremOn d'1\pp\< | f'1 | e'1 | bes'1 |
  aes'1\f | c''1 | g'1 | e'1 | ees'1 | c''1 | f'1 | b'1 |
  aes'1\mp\> | f'1 | g'1 | e'1\pp \tremOff |
}

violasM = {
  R1*12 |
  aes1\p | aes1 | g1 | g1 | f1 | f1 | g1 | g1 |
  des'1\mp( | des'1 | b1 | b1 | a1 | a1 | g1 | g1) |
  c'1\pp( | bes1 | des'1 | c'1 | b1\< | aes1 | bes1 | bes1) |
  c'1\f | c'1 | c'1 | c'1 | c'1 | c'1 | d'1 | d'1 |
  c'1\mp\> | c'1 | bes1 | bes1\pp |
}

cellosM = {
  f,1\pp( | f,1 | f,1 | f,1) |
  f,1\pp\< | f,1\> | e,1\pp\< | e,1\> | ees,1\pp\< | ees,1\> | d,1\pp\< | d,1\> |
  des,1\p\< | des,1\> | c,1\p\< | c,1\> | bes,1\p\< | bes,1\> | c,1\p\< | c,1\> |
  des1\p\< | des1\> | b,1\p\< | b,1\> | a,1\p\< | a,1\> | g,1\p\< | g,1\> |
  c,1\pp | c,1 | des,1 | des,1 | d,1\< | d,1 | c,1 | c,1 |
  f,1\mp\< | f,1\> | e,1\mp\< | e,1\> | ees,1\mp\< | ees,1\> | d,1\mp\< | d,1\> |
  des,1\mp | des,1\> | c,1 | c,1\pp |
}

music = <<
  \new Staff \with \flute { \tempo 4 = 132 \global \fluteM }
  \new StaffGroup <<
    \new Staff \with \horns { \global \hornsM }
    \new Staff \with \trombones { \global \trombonesM }
  >>
  \new Staff \with \timpani { \global \timpaniM }
  \new DrumStaff \with \percussion { \percM }
  \new Staff \with \marimba { \global \transpose c' c \marimbaM }
  \new Staff \with \celesta { \global \celestaM }
  \new Staff \with \harp { \global \harpM }
  \new Staff \with \voiceOohs { \global \voicesM }
  \new Staff \with \haloPad { \global \clef bass \padM }
  \new StaffGroup <<
    \new Staff \with \violinsI { \global \violinsIM }
    \new Staff \with \violinsII { \global \violinsIIM }
    \new Staff \with \violas { \global \violasM }
    \new Staff \with \cellos { \global \cellosM }
    \new Staff \with \basses { \global \transpose c c, \cellosM }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
