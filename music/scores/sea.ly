%% @title  Finn and the Following Wind
%% @room   hall
%% @wet    0.27
%% @lufs   -17
\version "2.24.0"
\include "../lib/orchestra.ily"
#(set-global-staff-size 13)
\header { title = "Finn and the Following Wind" }
seaTime = { \key d \major \time 6/8 }

% The long-short-short "haul away" tune follows the bow across two swells.
haul = \fixed c' {
  a4--\mf( fis8 d4) e8-. | fis8\<( a d' b4) a8\! |
  g4( e8 b,8 d e) | a4.\>( g4) e8\! |
  fis4--\mf( d8 a4) b8-. | d'4( b8 g4) fis8 |
  e8\>( g b cis'4) b8 | a4.\mp~ a8 r8 e8 |
}
seaFiddle = {
  R2.*4 | \haul
  \fixed c' {
    fis4.\mp\<( a) | b4.\mf( a4) fis8 | e4.( g4 fis8) | e4.\>( cis4.)\! |
    d'4\mp( a8 fis4) e8 | g4( fis8 e4) d8 | cis4.\<( e4 g8) | fis4.\>( e4) r8\! |
    % The fiddle leaves the foreground to the clarinet.
    R2.*4 | b4.\pp( a4 g8) | fis2. | gis4.\<( b) | a2.\p |
    R2.*4 |
    a4--\mf( fis8 d4) e8-. | fis8\<( a d' e'4) d'8\! | b4( g8 e4) fis8 | a4.( cis'4) e'8 |
    fis'4--\f( d'8 a4) b8 | d'4( e'8 fis'4) d'8 | e'8\>( cis' a g4) e8 | d'4.->\mp~ d'4 r8 |
    b4.\p( a4 fis8) | g4.( fis4 e8) | d4.\<( fis4 a8) | b4.\mp( a4.) |
    g4.\>( e) | fis4.\p( d) | e4.( d4 cis8) | e4.\>( cis4) r8\! |
  }
}
seaFlute = \fixed c' {
  % Keep the high replies behind the bows. The eight-bar solo uses the full flute sound.
  \set Staff.midiMaximumVolume = #0.55
  R2.*3 | r4. r8 a'16\pp( g' fis' e') |
  R2.*3 | r4. cis'8\pp( e' a') | R2.*3 | r4. r8 fis'16\pp( g' a' cis'') |
  \set Staff.midiMaximumVolume = #0.78
  d''4\mf( a'8 fis'4) e'8 | g'4( b'8 a'4) fis'8 | e'8\>( fis' g' b'4) g'8 | a'4.\mp~ a'8 r4 |
  fis'8\mp( a' d'' cis''4) a'8 | b'4\<( d''8 e''4) b'8 | cis''4.( b'4 g'8) | a'4.\>( e'4) r8\! |
  \set Staff.midiMaximumVolume = #0.55
  R2.*3 | r4. e'8\pp( fis' g') | R2.*3 | r4. cis'4\pp( e'8) |
  R2.*4 |
  R2. | r4. g'8\pp( b' d'') | R2. | r4. cis''4\pp( a'8) |
  R2. | r4. a'4.\pp | r4. g'16\p( a' b' cis'' d'' e'') | r4. fis'8\pp r4 |
  R2.*4 | r4. b16\pp( d' e' g' b' a') | fis'4.\ppp r4. | R2.*2 |
}
seaReed = \fixed c' {
  R2.*6 | b4.\p\<( g4.) | e4.\mp( cis4) r8 | R2.*2 |
  g8\p( b cis' e'4) d'8 | cis'4.\>( a4) r8\! |
  R2.*2 | b4.\mp\<( d'4) b8 | cis'4.\>( e'4) r8\! |
  a4.\p( fis4) d8 | e8( g a b4) g8 | a4.\<( g4 e8) | cis4.\>( e4) r8\! |
  % Under the lee: a cantilena in the clarinet's middle register.
  fis4.\mf( b4 cis'8) | d'4( b8 a4) g8 | a8\>( fis d fis4) a8 | g2.\mp |
  b4.\mp( d'4 b8) | a4( fis8 d4) fis8 | e8\<( gis b d'4) b8 | cis'4.\>( a4) r8\! |
  R2.*4 |
  fis4.\mp( a4 fis8) | g4.( fis4 d8) | e8\<( g a b4) g8 | cis'4.\>( a4) r8\! |
  R2.*2 | e'4.\p( cis'4 b8) | a4.( fis4) r8 |
  fis4\mp( d8 b,4) d8 | e4( g8 b4) a8 | fis4.\<( a) | d'4.\mp( b4 a8) |
  g4.\mp( b,4 e8) | d4.( fis) | g4\>( e8 cis4) d8 | cis4.\p( a,4) r8 |
}
seaHorn = \fixed c' {
  r4. a,4.\mf\< | d2.\f | r4. b,4.\mp\< | e4.\mf\>( cis4) r8\! |
  R2.*4 | d4.\p\<( fis) | g4.\mp( d4) r8 | R2.*2 |
  d4.\mp( a,) | g,4.\<( b,4 d8) | e4.\>( b,4) r8\! | R2. |
  fis4.\mp( a4) fis8 | g4.\<( b4) g8 | e4.\mf( g4 e8) | cis4.\>( a,4) r8\! |
  R2.*8 |
  % Bobert's Theme; one call across still water, in compound time.
  d4.\mp( a) | g4\<( fis8 e8 fis4) | d4.\mf( b,) | a,2.\> |
  d4.\mp( fis) | g4.\<( b4 g8) | e4.\mf( b,4) e8 | a4.\>( e4) r8\! |
  r4. a4\p( fis8) | r8 g4\p( b4 g8) | e4.\p( cis4) a,8 | d2.\> |
  R2.*4\! | e4.\pp( b,) | d4.( a,) | b,4.\>( g,) | a,4.\ppp r4. |
}
% Each cello bow traces one slope. In the lee the rocking motion slows to two strokes.
swell = \fixed c {
  d8\p\<( a d' fis'\> d' a)\! | g,8\<( d g b\> g d)\! |
  e8\<( b e' g'\> e' b)\! | a,8\<( e a cis'\> a e)\! |
}
seaCello = {
  \swell \swell
  \fixed c { fis,8\mp( d fis a4.) | g,8( d g b g d) | e8\<( b e' g' e' cis') | a,8\>( e a cis' a e)\! | }
  \swell
  \fixed c {
    d8\mp( a d' fis' d' a) | g,8( d g b d' b) | a,8\<( e a cis' e' g') | a8\>( e' a' g' e' cis')\! |
    b,4.\p( fis) | g,4.( d) | fis,4.\<( a) | e4.\mp( b,) |
    g,4.\p( b,) | fis,4.( d) | e4.\<( gis) | a4.\>( e)\! |
    d8\pp( fis a) r4. | g,8( d g) r4. | b,8( fis b) r4. | a,8\<( e a cis' e' g')\! |
  }
  \swell
  \fixed c {
    r8 fis,4\p( a8 d' fis') | r8 g,4( b8 d' g') | a,8\<( e a cis' e' g') | d8\>( a fis' d' a fis)\! |
    b,4\p( fis8 d'4 b8) | e4( b8 g'4 e'8) | d4\<( a8 fis'4 d'8) | g,4\mp( d8 b4 g8) |
    e8\pp( b e') r4. | fis,8( d fis a4.) | a,8\<( e a d' a e) | a,8\>( e a cis'\pp a) r8 |
  }
}
seaViola = \fixed c' {
  fis,4.\p\<( a,) | b,4.\mp( d4 b,8) | g,4.\>( b,) | cis4.\p( e4 cis8) |
  r8 fis,\mp( a, d4 a,8) | r8 g,( b, d4 b,8) | r8 g,( b, e4 b,8) | r8 e,( a, cis4 e8) |
  d4.\p\<( fis) | g4.\mp( d4 b,8) | g,8( b, e g4 e8) | e4.\>( cis4) r8\! |
  fis,4\mp( a,8 d4 fis8) | g,4( b,8 d4 g8) | g,4( b,8 e4 g8) | a,4\>( cis8 e4 cis8)\! |
  a,8\p( d fis a fis d) | b,8( d g b g d) | cis8\<( e g a g e) | cis4.\>( e4 cis8)\! |
  d4.\p( cis4 b,8) | b,4.( d) | d4.\<( fis4 d8) | e4.\mp( g,4 b,8) |
  d4.\p( g,4 b,8) | a,4.( d) | b,4.\<( d) | cis4.\>( e4) r8\! |
  fis,2.\pp | b,4.( g,) | fis,4.( d) | e4.\<( cis4.)\! |
  fis,4.--\mp( d4 a,8) | r8 g,( b, d g b) | r8 g,( b, e g b) | r8 a,( cis e a cis') |
  r8 d4\p( fis4.) | r8 g4( b4 g8) | cis'4.\>( a4 e8) | fis4.\p( d4 a,8) |
  d4.\p( fis4 d8) | e4.( b,4 g,8) | a,8\<( d fis a4 fis8) | g4.\mp( d4 b,8) |
  b,4.\p( e4 b,8) | a,4.( d4 a,8) | g,4.\>( b,4 d8) | cis4.\pp( e8) r4 |
}
seaHarp = \fixed c' {
  d,4.\p <fis a>4. | R2. | g,4.\p <b e'>4. | r4. a,16\p\<( cis e a cis' e')\! |
  R2.*3 | r4. e'16\p( cis' a e cis a,) | R2.*2 |
  r4. e16\p\<( g b cis' e' g')\! | a4.\p r4. |
  d,4.\p <a d'>4. | R2. | e,4.\p <b e'>4. | R2. |
  d4.\p <a d'>4. | g,4. <b d'>4. | r4. a,16\mp\<( e a cis' e' g')\! | a'4.\p r4. |
  b,,4.\pp <fis b>4. | g,,4. <g b>4. | fis,,4. <fis a>4. | e,4. <g b>4. |
  g,,4.\p <b d'>4. | fis,,4. <a d'>4. | e,4. <gis b>4. | r4. a,16\p( e a cis' e' a') |
  d,4.\pp <fis a>4. | g,4. <b d'>4. | b,,4. <fis b>4. | a,,4. a,16\p\<( cis e a cis' e')\! |
  d'4.\mp r4. | R2. | e,4.\p g16\<( b e' g' b' d'')\! | cis''4.\mp r4. |
  r4. <a d'>4.\p | r4. <b d'>4. | a,8\p( cis e) r4. | fis'4.\pp r4. |
  R2.*3 | r4. g,16\p( b, d g b d') | R2.*2 | r4. d'8\pp( a e) | a,4. <cis e>8\pp r4 |
}
seaDrums = \fixed c {
  d4.\p r4. | R2.*6 | r4. a,4.:16\pp\< | d4.\mp r4. | R2.*10 |
  r4. a,4.:16\pp\< | b,4.\p r4. | R2.*10 |
  r4. a,4.:16\pp\< | d4.\mp r4. | R2.*5 | r4. a,4.:16\pp | d4.\p r4. | R2.*8 |
}
seaMetal = \drummode {
  R2.*11 | r4. cymr4.:16\pp\< | cymr4.\p r4. | R2.*18 |
  r4. cymr4.:16\pp\< | cymr4.\mp r4. | R2.*5 | r4. cymr4.:16\pp\< | cymr4.\p r4. | R2.*8 |
}
seaScore = <<
  \new Staff \with \flute { \seaTime \tempo 4. = 64 \seaFlute }
  \new Staff \with \clarinet { \seaTime \seaReed }
  \new Staff \with \horns { \seaTime \seaHorn }
  \new Staff \with \timpani { \clef bass \seaTime \seaDrums }
  \new DrumStaff \with \percussion { \time 6/8 \seaMetal }
  \new Staff \with \harp { \seaTime \seaHarp }
  \new Staff \with \violinsI { \set Staff.midiMaximumVolume = #0.98 \seaTime \seaFiddle }
  \new Staff \with \violas { \clef alto \seaTime \seaViola }
  \new Staff \with \cellos { \clef bass \seaTime \seaCello }
>>
\score { \seaScore \layout { } }
\score { \articulate \unfoldRepeats \seaScore \midi { } }
