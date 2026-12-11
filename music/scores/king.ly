\version "2.24.0"
%% @title  The Crown of Tulane
%% @room   hall
%% @wet    0.18
%% @lufs   -15.5
\include "../lib/orchestra.ily"

% The Crown of Tulane. E-flat minor, a fast 3/4 scherzo (168 bpm, one in a bar), 80 bars (86 s).
% 1-8: the court's challenge; the harpsichord draws steel over a clipped cello gallop.
% 9-24: Stuart's dotted fanfare. Horns answer the ends of phrases.
% 25-40: Bobert's complete theme in G-flat, passed from trumpet to first violins.
% 41-48: two-bar challenges and replies. F-flat raises the king's second call.
% 49-64: the fanfare returns with choir, rising from trombones to trumpets.
% 65-72: the harpsichord comes back against snapping bows, snare and a climbing bass.
% 73-80: Bobert and Stuart trade calls above the court rhythm; a dominant charge turns the loop.

global = { \key ees \minor \time 3/4 }

% The court's six eighths lean across the bar in two groups of three.
court = { ees''8-> ges'' bes'' ees'''-> bes'' ges'' }
courtReply = { ees''8-> ges'' bes'' ges''16( f'' ees'' d'' ees'' f'') }
courtEight = {
  \court \courtReply
  ces''8-> ees'' ges'' ces'''-> ges'' ees'' |
  ces''8-> ees'' ges'' ees''16( des'' ces'' bes' ces'' des'') |
  \transpose ees aes, { \court \courtReply }
  d''8-> f'' bes'' d'''-> bes'' f'' | d''16( ees'' f'' ges'') f''8-> d'' f'' bes'' |
}

% Three cello strokes: dotted gallop, two-against-three, and a bow that surges into beat one.
gallop = { ees8-> bes,16 bes, ees8-. ges-. bes,-. bes,-. }
crossBow = { ees8-> bes, ees bes,-> ees bes, }
lunge = { ees4-> r8 bes,16 bes, ees8-> bes, }
driveE = { \gallop \crossBow }
driveBb = \transpose ees bes, { \lunge \crossBow }
driveA = {
  \driveE \driveBb
  \gallop \transpose ees ces { \lunge } \transpose ees aes, { \gallop } \lunge
  \driveE \driveBb
  \gallop \transpose ees ces { \lunge } \transpose ees des { \crossBow \lunge }
}

% The Tulane Fanfare, in minor (trombone register).
fanA = { bes,4-> ees8. f16 ges4 | bes2. | aes8. ges16 f8. ees16 f4 | bes,2. | }
fanB = { bes,4-> ees8. f16 ges4 | ces'2. | bes8. aes16 ges8. f16 ges4 | ees2. | }
fanBdb = { bes,4-> ees8. f16 ges4 | ces'2. | des'8. ces'16 bes8. aes16 bes4 | aes2. | }
fanBbb = { bes,4-> ees8. f16 ges4 | ces'2. | bes8. aes16 ges8. f16 ges4 | f2. | }
fanFull = { \fanA \fanB \fanA \fanBdb }

% Bobert's Theme in G-flat (trumpet register).
heroA = { ges'2( des''4~ | des''2.) | ces''4.( bes'8 aes'4 | bes'2.) | ges'2( ees'4~ | ees'2.) | des'2.~ | des'2. | }
heroB = { ges'2( des''4~ | des''2.) | ees''4.( des''8 ces''4 | ees''2.) | des''2( ges''4~ | ges''2.) | f''2.~ | f''2. | }

fluteM = {
  R2.*23 | r2 des''16\mf( ees'' f'' aes'') |
  R2.*16 | R2.*8 |
  R2.*7 | r2 ees''16\f( f'' ges'' bes'') | R2.*7 | r2 d''16( f'' aes'' bes'') |
  R2.*8 | R2.*4 | ees'''4\mf-> r2 | r2 ees'''4-. | d'''2. | R2. |
}

hornsM = {
  ges'4\f-> r2 | R2. | ees'4-> r2 | R2. | ces'4-> r2 | ees'2\mf\< ges'4 |
  f'2\f d'4 | f'4-> r f'8-. f'-. |
  R2.*3 | r4 f'2\f | R2.*3 | r4 ges'2 |
  R2.*3 | r4 aes'4( f') | R2.*3 | f'4( aes' des'') |
  R2.*3 | r4 ges'2\mf | R2.*3 | r4 f'2 |
  R2.*3 | r2 ges'4 | R2.*3 | r2 f'4 |
  R2.*3 | r2 ges'4-.\mf | R2.*3 | r2 f'4-. |
  R2.*2 | d'4\f-> r2 | f'2 d'4 | R2.*2 | ees'4-> r2 | ges'2 ees'4 |
  bes4\f-> r2 | r4 ges'2 | d'4-> r2 | f'2. | ees'4-> r2 | ges'2. | ces''2 aes'4 | f'2 d'4 |
  R2.*5 | r2 ees'4\mf | f'2\< aes'4 | f'2\f d'4 |
  r4 ges'2\f | ges'2 ees'4 | R2.*2 | ges'2-> ees'4 | ges'4-> r ees' | f'2.-> | f'4( aes' d'') |
}

trumpetsM = {
  R2.*6 | r2 bes'4\mf-> | f''4-> r d''8-. f''-. |
  R2.*15 | r2 des'8\f-. f'-. |
  <>\ff \heroA
  R2.*8 |
  R2.*2 | ges'2\ff( des''4 | ces''2.) | R2.*2 | aes'2( ees''4 | d''2.) |
  R2.*3 | r2 f''4\f | R2.*3 | r4 ges'4\mf( bes') |
  <>\ff \transpose c c' { \fanA \fanBbb }
  R2.*6 | r2 f''4\mf | d''4-. f''-. bes''-> |
  ees''2\ff( bes''4~ | bes''2.) | R2.*2 |
  ces''4-> ees''8. f''16 ges''4 | ees''2 ces''4 | d''2-> f''4 | bes'8-> d'' f'' aes''-> f'' d'' |
}

trombonesM = {
  ees4\ff-> r bes, | ees2-> ges4 | ces4-> r ges, | ces2-> ees4 |
  aes,4-> ees8. f16 ges4 | aes2 ces'4 | bes,4-> d8. ees16 f4 | bes2-> f4 |
  <>\ff \fanFull
  R2.*16 |
  bes,4->\ff ees8. f16 ges4 | bes2. | R2.*2 | ces4-> fes8. ges16 aes4 | ces'2. | R2.*2 |
  <>\ff \fanA \fanB
  bes,4\f-> r2 | r4 ees2 | bes,4-> r2 | r4 f2 | ees4-> r2 | ces2 ges4 | aes,2 ees4 | bes,2 f4 |
  ees4\mf-> r2 | r2 bes,4 | ces4-> r2 | r2 ges,4 | aes,4-> r2 | ees2 ges4 | bes,4-> d8. ees16 f4 | bes2-> f4 |
  R2.*2 | bes,4->\ff ees8. f16 ges4 | bes2. | ces'4\f-> r2 | ges2 ees4 | bes,2-> f4 | bes,4-> f8. ges16 aes4 |
}

tubaM = {
  ees,4\f-> r2 | R2. | ces,4-> r2 | R2. | aes,,4-> r2 | R2. | bes,,2. | bes,,4-> r2 |
  R2.*8 | ees,4\f-> r2 | R2. | bes,,4-> r2 | R2. | ees,4-> r2 | ces,4-> r2 | des,2. | R2. |
  R2.*16 | R2.*8 |
  ees,2\f r4 | R2. | bes,,2 r4 | R2. | ees,2 r4 | ces,2 r4 | aes,,2 r4 | ees,2 r4 |
  ees,2. | ees,4-> r2 | bes,,2. | bes,,4-> r2 | ees,2. | ces,2. | aes,,2. | bes,,2. |
  R2.*8 | ees,2\f r4 | R2. | ees,2 r4 | R2. | ces,2. | ces,4-> r2 | bes,,2. | bes,,4-> r2 |
}

timpaniM = {
  ees4\f-> r bes,8 bes, | ees4 r8 ees bes,4 | ces4-> r ges,8 ges, | ces4 r8 ces ges,4 |
  aes,4-> r ees | aes,4 ees8 ees aes,4 | bes,4-> r f | bes,2:32\mf\< bes,4\f |
  ees4\f-> r bes, | ees4 r8 bes, ees4 | bes,4-> r f | bes,4 r8 f bes,4 |
  ees4-> r bes, | ces4 ges,8 ges, ces4 | aes,4 r ees | ees4 r bes, |
  ees4-> r bes, | ees4 r8 bes, ees4 | bes,4-> r f | bes,4 r8 f bes,4 |
  ees4-> r bes, | ces4 ges,8 ges, ces4 | des4 r aes, | des2:32\mf\< des4\f |
  ges,4\f-> r des | ges,4 r8 des ges,4 | ces4-> r ges, | ges,4 des8 des ges,4 |
  ees4-> r bes, | ees4 r8 bes, ees4 | des4-> r aes, | des2:32\mf\< des4\f |
  ges,4 r des | r4 ges, des | ces4 r ges, | r4 ces ges, |
  ges,4 r des | ees4 r bes, | des4 r aes, | bes,2:32\mf\< bes,4\f |
  ees4\f r bes, | r4 ees8 ees bes,4 | ges,4 r des | ces4 r ges, |
  fes4 r ces | r4 fes8 fes ces4 | bes,4 r f | bes,2:32\mf\< bes,4\f |
  ees4\f-> r ees8 ees | ees4 r bes, | bes,4-> r bes,8 bes, | bes,4 r f |
  ees4-> r bes, | ces4 r ges, | aes,4 r ees | ees4 r8 bes, ees4 |
  ees4\f-> r8 bes, ees4 | ees4 bes,8 bes, ees4 | bes,4-> r8 f bes,4 | bes,4 f8 f bes,4 |
  ees4-> r bes, | ces4 r ges, | aes,4 ees8 ees aes,4 | bes,2:32\f\< bes,4\ff |
  ees4\f-> r bes,8 bes, | ees4 r8 bes, ees4 | ces4-> r ges,8 ges, | ces4 r8 ges, ces4 |
  aes,4-> r ees | aes,4 ees8 ees aes,4 | bes,4 f bes, | bes,2:32\mf\< bes,4\f |
  ees4\f-> r bes, | ees4 r8 bes, ees4 | ees4-> r bes, | ees4 r bes,8 bes, |
  ces4-> r ges, | ces4 ges,8 ges, ces4 | bes,4 f bes, | bes,2:32\f\< bes,4\ff |
}

percM = \drummode {
  bd4\f r2 | r2 sn8\mf sn | R2. | r2 sn4 | bd4 r2 | R2. | r2 sn8 sn | r4 sn4:16 sn4 |
  <bd cymc>4\f r2 | R2.*6 | r2 sn4\mf | bd4 r2 | R2.*6 | r2 sn8 sn |
  cymc4\f r2 | R2.*6 | r2 sn4\mf | bd4 r2 | R2.*6 | r2 sn8 sn |
  R2.*3 | r2 sn4\mf | R2.*3 | r2 sn4:16 |
  <bd cymc>4\f r2 | r2 sn4\mf | R2. | r2 sn4 | R2.*4 |
  bd4\f r2 | r2 sn8\mf sn | bd4 r2 | r4 sn8 sn sn4 | bd4 r2 | R2.*2 | r2 sn4:16 |
  r4 sn8\mf sn r4 | r2 sn4 | r4 sn8 sn r4 | r2 sn4 | bd4 r2 | r2 sn8 sn | r4 sn4 sn | r4 sn4:16 sn4 |
  <bd cymc>4\f r2 | R2.*3 | bd4 r2 | r2 sn4\mf | cymc4\f r2 | r2 sn8\mf sn |
}

harpsichordM = {
  <>\ff \courtEight
  R2.*8 | ees''4\f-. r2 | r2 ges''8-. bes''-. | d''4-. r2 | r2 f''8-. bes''-. |
  ees''4-. r2 | ges''4-. r2 | aes''4-. r2 | r2 des''16( ees'' f'' aes'') |
  R2.*16 | R2.*8 | R2.*16 |
  \set Staff.midiMaximumVolume = #1.0
  <>\ff \courtEight
  \set Staff.midiMaximumVolume = #0.9
  R2.*4 | ees''4\f-> r2 | r2 ges''8-. ees''-. | d''4-> r2 | d''16( ees'' f'' ges'' aes'' bes'' aes'' ges'' f'' ees'' d'' bes') |
}

choirM = {
  R2.*48 |
  ges'2.\f | ees'2. | f'2. | d'2. | ges'2. | ees'2. | aes'2. | ges'2. |
  <ees' ges'>2.\f | q2. | <d' f'>2. | q2. | <ees' ges'>2. | <ees' ges'>2. | <ees' aes'>2. | <d' f'>2. |
  R2.*4 | ces'2.\mf\< | ees'2. | f'2. | aes'2\f f'4 |
  ges'2.\f | ees'2. | R2.*2 | ges'2. | ees'2. | f'2. | d'2. |
}

violinsIM = {
  R2.*4 | \tremOn ees''2.\mf | ges''2. | f''2\< aes''4 | f''2\f d''4 \tremOff |
  R2.*4 | \tremOn bes'2.\mf | ces''2. | ees''2. | bes'2. |
  ges''2.\f | ees''2. | f''2. | d''2. | ees''2. | ges''2. | aes''2. | f''2. \tremOff |
  R2.*6 | r2 aes'4\mf | des''4( ees'' f'') |
  \set Staff.midiMaximumVolume = #1.0
  <>\ff \transpose c c' { \heroB }
  \set Staff.midiMaximumVolume = #0.85
  R2.*8 |
  \tremOn bes'2.\f | ees''2. | d''2. | f''2. | ees''2. | ges''2. | aes''2. | bes''2. \tremOff |
  ges''2\f( bes''4) | ees''2( ges''4) | f''2( aes''4) | d''2( f''4) |
  ges''2. | ges''4( bes'' ces''') | ces'''2( aes''4) | bes''2. |
  R2.*4 | \tremOn ces''2.\f\< | ees''2. | f''2. | aes''2\ff f''4 \tremOff |
  ges''2\f( bes''4) | ges''2 ees''4 | R2.*2 |
  ees''2-> ges''4 | ges''2 ees''4 | f''2-> aes''4 | f''16( ges'' aes'' bes'' aes'' ges'' f'' ees'' d'' ees'' f'' d'') |
}

violinsIIM = {
  R2.*8 |
  ees'8\f-> ges' bes' ges'-> ees' ges' | ees'4-> r8 ges' bes'4 | d'8-> f' bes' f'-> d' f' | d'4-> r8 f' bes'4 |
  ees'8-> ges' bes' ges'-> ees' ges' | ees'4-> r8 ges' ces''4 | ees'8-> aes' ces'' aes'-> ees' aes' | ges'4-> r8 ees' bes'4 |
  r4 ges'8\mf( bes' ges' ees') | ees'2 bes'4 | r4 f'8( bes' f' d') | d'2 f'4 |
  r4 ges'8( bes' ges' ees') | ces'2 ges'4 | r4 f'8( aes' f' des') | des'2 aes'4 |
  bes'8\f-. r des''-. bes'-. r ges'-. | r4 des''8-. bes'-. ges'4 | ces''8-. r ges'-. ees'-. r ges'-. | r4 des''8-. bes'-. ges'4 |
  bes'8-. r ees''-. bes'-. r ges'-. | r4 bes'8-. ges'-. ees'4 | aes'8-. r des''-. aes'-. r f'-. | r4 f'8-. aes'-. des''4 |
  bes'2\mf ges'4 | des''2 bes'4 | ces''2 ges'4 | ees'2 ges'4 | bes'2 ges'4 | ges'2 ees'4 | aes'2 f'4 | f'2 d'4 |
  r8 ges'\mf-. bes'-. r ges'-. bes'-. | r8 ges'-. bes'-. r ges'-. bes'-. | r8 ges'-. des''-. r ges'-. des''-. | r8 ges'-. ces''-. r ges'-. ces''-. |
  r8 fes'-. aes'-. r fes'-. aes'-. | r8 fes'-. aes'-. r fes'-. aes'-. | r8 f'-. bes'-. r f'-. bes'-. | r8 f'-. bes'-. r f'-. d''-. |
  R2.*8 |
  ees'8\f-> ges' bes' ees''-> bes' ges' | r4 ges'8 bes' ees''4 | d'8-> f' bes' d''-> bes' f' | r4 f'8 bes' d''4 |
  ees'8-> ges' bes' ees''-> bes' ges' | ees'8-> ges' ces'' ees''-> ces'' ges' | ees'8-> aes' ces'' ees''-> ces'' aes' | d'8-> f' bes' d''-> bes' f' |
  ees'8\f-> r r bes'-> r r | ges'8-> r r bes'-> r r | ees'8-> r r ces''-> r r | ges'8-> r r ces''-> r r |
  ees'8-> r r ces''-> r r | aes'8-> r r ees''-> r r | f'8-> r r d''-> r r | f'4-> bes'-> d''-> |
  R2.*4 | ges'4\f-> r ees'' | ges'4-> r ces'' | f'4-> r d'' | d''4-> bes'-> f'-> |
}

cellosM = {
  <>\ff \driveE \transpose ees ces { \crossBow \lunge } \transpose ees aes, { \driveE } \driveBb
  <>\f \driveA
  \transpose ees ges { \crossBow \lunge } \transpose ees ces { \crossBow } \transpose ees ges { \lunge }
  \crossBow \lunge \transpose ees des { \crossBow \lunge }
  \transpose ees ges { \lunge \crossBow } \transpose ees ces { \lunge \crossBow }
  \transpose ees ges { \lunge } \crossBow \transpose ees des { \lunge } \transpose ees bes, { \crossBow }
  <>\f \lunge \crossBow \transpose ees ges { \lunge } \transpose ees ces { \crossBow }
  \transpose ees fes { \lunge \crossBow } \driveBb
  <>\ff \driveE \driveBb \gallop \transpose ees ces { \lunge } \transpose ees aes, { \gallop } \crossBow
  \driveE \driveBb \gallop \transpose ees ces { \crossBow } \transpose ees aes, { \gallop } \transpose ees bes, { \lunge }
  <>\ff \driveE \transpose ees ces { \crossBow \lunge } \transpose ees aes, { \driveE } \driveBb
  \gallop \crossBow \gallop \lunge \transpose ees ces { \crossBow \lunge }
  bes,8-> f bes d'-> bes f | bes,8-> f16 ges aes8-> f d bes, |
}

bassesM = {
  ees,4\f-> r bes,, | ees,4 r8 bes,, ees,4 | ces,4-> r ges,, | ces,4 r8 ges,, ces,4 |
  aes,,4-> r ees, | aes,,4 r ees, | bes,,4-> r f, | bes,,4 f, bes,, |
  ees,2\f bes,,4 | ees,4 r2 | bes,,2 f,4 | bes,,4 r2 | ees,2 bes,,4 | ces,2 ges,,4 | aes,,2 ees,4 | ees,4 r2 |
  ees,2 bes,,4 | ees,4 r2 | bes,,2 f,4 | bes,,4 r2 | ees,2 bes,,4 | ces,2 ges,,4 | des,2 aes,,4 | des,4 aes,, des, |
  ges,,4\f-> r2 | ges,,2 des,4 | ces,4-> r2 | ges,,2 des,4 | ees,4-> r2 | ees,2 bes,,4 | des,4-> r2 | des,2 aes,,4 |
  ges,,2 des,4 | ges,,4 r2 | ces,2 ges,,4 | ces,4 r2 | ges,,2 des,4 | ees,4 r2 | des,2 aes,,4 | bes,,2 f,4 |
  ees,4\f-> r2 | ees,4 r bes,, | ges,,4-> r2 | ces,4 r ges,, | fes,4-> r2 | fes,4 r ces, | bes,,4-> r2 | bes,,4 f, bes,, |
  ees,2\f bes,,4 | ees,4 r bes,, | bes,,2 f,4 | bes,,4 r f, | ees,2 bes,,4 | ces,2 ges,,4 | aes,,2 ees,4 | ees,4 bes,, ees, |
  ees,2 bes,,4 | ees,4 r bes,, | bes,,2 f,4 | bes,,4 r f, | ees,2 bes,,4 | ces,2 ges,,4 | aes,,2 ees,4 | bes,,2 f,4 |
  ees,2\f bes,,4 | ees,4 ges, bes, | ces,2 ges,,4 | ces,4 ees, ges, | aes,,2 ees,4 | aes,,4 ces, ees, | bes,,2 f,4 | bes,,4 d, f, |
  ees,2\ff bes,,4 | ees,4 bes,, ees, | ees,2 bes,,4 | ees,4 bes,, ees, | ces,2 ges,,4 | ces,4 ges,, ces, | bes,,2 f,4 | bes,,4 f, bes,, |
}

music = <<
  \new Staff \with \flute { \tempo 4 = 168 \global \fluteM }
  \new StaffGroup <<
    \new Staff \with { \horns midiMaximumVolume = #0.65 } { \global \hornsM }
    \new Staff \with { \trumpets midiMaximumVolume = #1 } { \global \trumpetsM }
    \new Staff \with { \trombones midiMaximumVolume = #1 } { \global \trombonesM }
    \new Staff \with { \tuba midiMaximumVolume = #0.62 } { \global \tubaM }
  >>
  \new Staff \with { \timpani midiMaximumVolume = #0.61 } { \global \timpaniM }
  \new DrumStaff \with { \percussion midiMaximumVolume = #0.54 } { \time 3/4 \percM }
  \new Staff \with \harpsichord { \global \harpsichordM }
  \new Staff \with { \choir midiMaximumVolume = #0.8 } { \global \choirM }
  \new StaffGroup <<
    \new Staff \with \violinsI { \global \violinsIM }
    \new Staff \with { \violinsII midiMaximumVolume = #0.67 } { \global \violinsIIM }
    \new Staff \with { \cellos midiMaximumVolume = #0.7 } { \global \cellosM }
    \new Staff \with { \basses midiMaximumVolume = #0.7 } { \global \bassesM }
  >>
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
