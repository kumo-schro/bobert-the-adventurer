%% @title  Under Master Oak's Boughs
%% @room   chamber
%% @wet    0.22
%% @lufs   -17.5
%% @bright -0.12
%% @humanize 0.88
\version "2.24.0"
\include "../lib/orchestra.ily"
#(set-global-staff-size 14)
\header { title = "Under Master Oak's Boughs" subtitle = "Jungle Island" }

grove = { \key d \dorian \time 4/4 }
leafCall = \fixed c'' {
  r8 a,\mp( d4.) e8( f e) | c4.\>( a,8) r4 g,8\p( a,) |
  b,4--\mp r8 d( e4. d8) | c4( a,8 g,) r2 |
}
pipes = \fixed c'' {
  \leafCall
  r8 a,\mp( d4.) f8( g a) | b4.\<( g8 e4) r8 d\mf |
  b,8\mp( d e4) g4.( e8) | d4( c8 a,) r2 |
  % A second bird starts the phrase from above.
  a4.\mp( g8) e4( f8 a) | g2\>( e8 d c4\p) |
  r4 d8\mp( g b4. a8) | f2( e4) r4 |
  g8\p( e) r8 b,( d e g4) | a4.\<( g8 f4 d\mp) |
  b,4( d8 e) g4\>( d) | e4--\p r4 r2 |
  R1*4 |
  r2 r8 g\pp( e d) | f2\>( e8 d\ppp) r4 |
  R1 | r2 e8\pp( g e c) |
  % Leave the foreground to the horn's four-bar call.
  R1*4 |
  r4 c4\p( e8 g a4) | g4.( e8) r4 b,8\p( d) |
  e4( g8 a) b4\<( a\mp) | g4\>( e8 d) c4\p r4 |
  \leafCall
  f8\mp( a) r8 c'( a4. g8) | b4\>( g8 e) d4\p r4 |
  r4 e8\p( g e4 c8 d) | e4.\>( c8) r4 g,8\p( a,) |
}

woodCell = \fixed c' {
  d8\mp-. r a-. c'-. r e'-. a-. r |
  d8\p-. r g-. b-. r d'-. g-. e-. |
  g,8\mp-. r d-. a-. r b-. e-. r |
  a,8\p-. e-. r g-. c'4-- r8 e-. |
}
wood = \fixed c' {
  \woodCell
  d8\mp-. r a-. c'-. r f'-. e'-. r | e8\p-. r b-. d'-. r g'-. b-. r |
  g,8-. r d-. a-. r b-. e-. r | a,8-. e-. r g-. c'4-- r4 |
  f8\mp-. r a-. c'-. r e'-. c'-. r | e8\p-. r g-. c'-. r d'-. g-. r |
  g,8\mp-. r d-. a-. r b-. d'-. b-. | a,8-. r f-. a-. r d'-. a-. r |
  e8\p-. r g-. b-. r d'-. g-. r | f8-. r a-. d'-. r c'-. a-. r |
  g,8\mp-. d-. r a-. b4-- r8 d'-. | a,8\>-. r e-. a-. r g-. e4\p |
  % In the clearing the ostinato opens into two answering strokes.
  g,4\p d'8( b) r2 | r4 g8\p( e) d4 r4 |
  f4\p c'8( a) r2 | r4 b8\p( g) e4 r4 |
  g4\p d'8( b) r2 | a4\p f'8( d') r2 |
  c4\p g8( e) r4 g8( d') | a4 r8 e'\p c'4 r4 |
  d8\p r a c' r e' a r | g,8 r d a r b e r |
  e8 r g b a r b d' | a8 e r g b4 r4 |
  f8\mp r a c' r e' c' r | e8 r g b r d' g r |
  g,8 r d a r b d' b | a,8\> e r a d'4 e'8\p r |
  % The returning call hangs in the air; the wooden notes answer between breaths.
  d8\p-. r2 r4 a8-. | r2 e'8\mp( c') r4 |
  g,4\p-. r2 r4 | r2 g8\mp( e) c4-- |
  f8\mp-. r a-. c'-. r e'-. a-. r | g8-. r b-. d'-. r e'-. b-. r |
  e8\p-. r g-. c'-. r d'-. g-. r | a,8-. r e-. g-. c'4-- r8 e-. |
}

roots = \fixed c {
  d,4\mp-. r8 a, d4-. r8 c | d,4-. r8 a, c4-. e8 r |
  g,4-. r8 d b,4-. r8 g, | a,4-. e8 r g4-. e8( c) |
}
plucked = \fixed c {
  \roots
  d,4\mp-. r8 a, d4-. c8 r | e,4-. r8 b, d4-. b,8 r |
  g,4-. r8 d b,4-. r8 g, | a,4-. e8 r g4-. r4 |
  f,4\mp-. r4 c8-. r e-. r | e,4-. r8 b, c4 g,8 r |
  g,4-. r8 d b,4-. r8 g, | a,4-. r4 d8-. c-. a,4 |
  e,4\p-. r8 b, d4-. r8 e | f,4-. r8 c d4 a,8 r |
  g,4\mp-. r8 d b,4 c8 d | a,4\>-. e8 r a,4\p r4 |
  g,4\p-. r2. | g,4-. r4 c4-. r4 | f,4-. r2. | e,4-. r4 b,4-. r4 |
  b,4\p-. r2. | a,4-. r4 d4-. r4 | c4-. r2. | a,4-. r4 e4-. r4 |
  d,4\mp-. r8 a, d4-. r4 | g,4-. r8 d b,4-. r4 |
  e,4-. r8 b, g,4-. d8 r | a,4-. r8 e g4-. e8 r |
  f,4\mp-. r8 c e4-. r4 | e,4-. r8 b, d4-. r8 e |
  g,4-. r8 d b,4-. c8( d) | a,4-. e8 r g4\> e8\p r |
  \roots
  f,4\mp-. r8 c e4-. r8 f | g,4-. r8 d b,4 d8 r |
  e,4\p-. r8 g, c4-. e8 r | a,4-. e8 r g4-. e8( c) |
}

understory = \fixed c' {
  R1*4 |
  f,2.\p\<( e,4) | g,2\mp( b,2) | a,2.\>( g,4) | e,2.\p( g,4) |
  a,2.\p( c4) | b,2( g,2) | d2\<( b,4 a,) | a,2\mp( f,4 e,) |
  g,2\p( b,2) | a,2( c4 d) | e2\>( d4 b,) | a,2\p r2 |
  d1\p\< | e2\mp( d4 c) | c2( a,2) | b,2\>( g,2\p) |
  d2.\p( e4) | f2( d) | e2\<( g4 e) | c2\mp( b,4 a,) |
  a,2\p( fis,2) | b,2( a,4 g,) | g,2( b,2) | d2\>( b,4 a,\pp) |
  c2\p( a,2) | b,2( g,4 e,) | d2\<( e4 d) | c2\mp\>( b,4 a,\p) |
  R1*4 |
  a,2\p\<( c2) | b,2\mp( d2) | c2.\>( g,4) | a,2\p( g,4 e,) |
}

oakHorn = \fixed c' {
  R1*16 |
  r4 b,4\mp( d2) | e4.\<( g8) e2\mf | c4\mp( a,8 c) f4.( e8) | b,2\>( g,4\p) r4 |
  d4.\mp( e8) g4( b,) | a,4( d) f2 | g4.\<( e8) d4( c\mf) | b,2\>( a,4\p) r4 |
  % The bird's offbeat and held-over G turn Bobert's fifth into a Mixolydian call.
  r8 d4.\mf( a4.) g8~ | g8( fis e4) fis8( a g4) |
  r8 d4.\mp( b,4) d8( c) | a,2\p-- r2 |
  R1*12 |
}

canopy = \fixed c' {
  R1*16 |
  <g b>1\pp\< | <g c'>2\p( <e b>2) | <f a>1\> | <e g>2.\pp r4 |
  R1*4 |
  <fis a>1\pp\< | <g b>1\p | <e g>2( <d g>2) | <e g>2\> r2\! |
  R1*12 |
}

trailBeat = \drummode {
  cgl4\p r8 cab wbh4 r8 mar | r8 cab cgh4 r8 wbl cab4 |
  cgl4\mp r8 mar cl4 cab8 r | r8 wbl cgh4 r8 cab cgl8 cgh |
}
handDrums = \drummode {
  \trailBeat
  cgl4\mp r8 cab wbh4 r8 mar | r8 cab cgh4 r8 wbl cab4 |
  cgl4 r8 mar r8 wbh cab4 | r4 cgh8\p cgl r4 mar4 |
  \trailBeat
  cgl4\p r8 mar wbh4 r4 | r8 cab cgh4 r4 wbl8 cgh |
  cgl4\mp r8 cab wbh4 mar8 r | cgh4\> r8 cgl cab4\p r4 |
  r2 wbl4\pp r4 | r4 mar8\p r r2 | cgl4\p r2. | r2 r8 cab\p wbh4 |
  r2 wbl4\pp r4 | r4 mar8\p r r2 | cgl4\p r4 r8 cab wbh4 | r2 cgh8\p r cgl4 |
  cgl4\p r8 mar r2 | r4 wbl8\p r cab4 r4 |
  cgl4\p r8 cab wbh4 r4 | r4 cgh4\p r8 mar wbl4 |
  cgl4\mp r8 cab wbh4 r8 mar | r8 cab cgh4 r8 wbl cab4 |
  cgl4 r8 cab wbh4 mar8 r | r4 cgh8\> cgl r4 cab4\p |
  cgl4\p r2. | r2 cab8\p wbl r4 |
  r4 cgh8\p r r2 | r2 wbh8\p r cab4 |
  cgl4\mp r8 cab wbh4 r8 mar | r8 cab cgh4 r4 wbl8 cgh |
  cgl4\p r8 mar r4 wbh4 | r4 cgh4\p r8 cab wbl8 r |
}
music = <<
  \new Staff \with \panFlute {
    \set Staff.midiMinimumVolume = #0.26
    \set Staff.midiMaximumVolume = #0.93
    \grove \tempo 4 = 104 \pipes
  }
  \new Staff \with \horns { \grove \oakHorn }
  \new Staff \with \choir { \grove \canopy }
  \new Staff \with \marimba { \grove \wood }
  \new Staff \with \cellos { \clef bass \grove \understory }
  \new Staff \with \pizz {
    \set Staff.midiMinimumVolume = #0.23
    \set Staff.midiMaximumVolume = #0.80
    \clef bass \grove \plucked
  }
  \new DrumStaff \with \percussion {
    \set Staff.midiMaximumVolume = #0.74
    \handDrums
  }
>>
\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
