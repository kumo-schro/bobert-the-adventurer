%% @title  The Viniac
%% @room   hall
%% @wet    0.20
%% @lufs   -15.5
%% @bright -0.06
\version "2.24.0"
\include "../lib/orchestra.ily"
#(set-global-staff-size 14)
\header { title = "The Viniac" subtitle = "Jungle Island" }

% F minor, 4/4 at 100. Each arm has two gestures: a low footfall,
% then a late leap up a minor sixth which buckles by semitones.
%  1–4   One arm. Trombone calls through the gaps between tuba and bass drum blows.
%  5–8   Two arms. The call slips up a semitone; horns catch the impacts.
%  9–12  The arms rise: a broad trumpet inversion over displaced low strokes.
% 13–16  The trumpet strains higher, then sinks to C. A piccolo shriek cuts off.
% 17–20  Coiled underground. Kalimba whispers the call over plucked roots.
% 21–24  The wooden notes climb, with isolated drum taps and a late brass breath.
% 25–28  Three arms. The low call returns; successive falls bunch into bar 28.
% 29–32  The brass reach their highest point. A held C and two short
%        chromatic steps leave the root F for the first footfall of the loop.

meter = { \time 4/4 \key f \minor }

jaw = {
  f4-^ r8 des'8-> c'4-. b8-. r |
  r4 ges4-> f4.-> r8 |
}

vine = {
  <>\ff \jaw
  ees4-^ r8 c'8-> bes4-. a8-. r | aes4->( g8) r des'4-. c'4-. |
  ges4-^ r8 d'8-> des'4-. c'8-. r | r4 g4-> ges4.-> r8 |
  f4-. aes8-. b8-> c'4-> ges4-. | g4-> r8 des'8 c'4-- r4 |

  f4-.\mp r2. | r2 ges4-. r4 | ees4-. r2. | r2 c4-. r4 |
  des4-. r2. | r2 d4-. r4 | ees4-. r2. | c4-. r2. |
  R1*7 | r2 r4 c8--\pp r8 |

  <>\ff \jaw
  aes4-^ r8 e'8-> ees'4-. d'8-. r | des'4-^ r8 c'8-^ r4 ges4-^ |
  f4-> r8 des'8-> c'4-. ees'4-. | e'2-> f'4-^ r4 |
  des'4-> r8 aes8-. b4-. g4-. | c'2--\f r4 e8-. ges-. |
}

reachHorns = {
  R1*3 | r2 <g des'>4-.\mp <g c'>4-. |
  <bes des'>4-.\mf r2. | r4 <bes e'>4-. r2 |
  r2 <aes ees'>4-. r4 | <bes des'>4-. r2. |

  R1*8 |

  R1*8 |
  <aes c'>4-.\mp r2. | r4 <bes des'>4-. r2 |
  ees'4-.\p r2 aes4-. | aes8-.\mp r4 g8-. r4 bes8-. r8 |
  R1 | r2 <aes' c''>4-.\mp r4 | r2 <aes d'>4-. r4 | g4\p r2. |
}

reachTrumpets = {
  R1*8 |

  c''2.->\f aes'4-. | a'4( bes'8 c'') ges'4-- r4 |
  bes'2.-> g'4-. | aes'4( a'8 bes') e'2-- |
  des''2-> c''4. aes'8 | d''2-> des''4. bes'8 |
  ees''4.->( des''8) c''4( g') | aes'4( g'8 ges') c'4-- r4 |

  R1*16 |
}

bowed = {
  f,4-^\mf r8 des8-> c4-. b,8-. r | r4 ges,4-> f,4. r8 |
  ees,4-. r2. | aes,4-. r4 des4-. c4-. |
  ges,4-^ r8 d8-> des4-. c8-. r | r4 g,4-. ges,4. r8 |
  f,4-. r4 c4-. ges,4-. | g,4-> r4 c4-. r4 |

  f,2\mp r4 e,8( f,) | ges,4-. r8 des8 r2 |
  ees,2 r4 d,8( ees,) | c4-. r8 g,8 r2 |
  des2 r4 c8( des) | d4-. r8 a,8 r2 |
  ees2\> des4 c4\p | c4 r2. |

  R1*8 |
  f,4-^\mf r8 des8-> c4-. b,8-. r | r4 ges,4-> f,4. r8 |
  aes,4-. r8 e8 ees4-. d8-. r | des4-> r8 c8-> r4 ges,4-> |
  f,4-. r4 c4-. r4 | c4-. r4 f4-. r4 |
  des4-> r4 g,4-. r4 | c2\mp r4 e,8-. ges,-. |
}

blows = {
  f,4->\mf r2. | r4 ges,4-> r2 |
  ees,4-> r2. | r2 aes,4-. g,4-. |
  ges,4-> r2. | r4 g,4-> r2 |
  r2 g,4-. ges,4-. | g,4-> r2. |
  R1*3 | r2 g,4-.\mp r4 |
  R1*2 | bes,4-.\mp r2. | g,4-. r2. |
  R1*8 |
  f,4->\f r2. | r4 ges,4-> r2 |
  aes,4-. r2 a,4-. | aes,4-> r8 g,8-> r4 ges,4-> |
  f,4-> r2. | r2 c4-> r4 |
  aes,4-. r2. | g,2\mp r2 |
}

thuds = \drummode {
  bd4->\mf r2. | r4 bd4-> r2 |
  bd4-> r2. | r2 bd4-. bd4-. |
  bd4-> r2. | r4 bd4-> r2 |
  r2 bd4-. bd4-. | bd4-> r2. |
  R1*3 | r2 bd4-.\mp r4 |
  R1*2 | bd4-.\mp r2. | bd4-. r2. |
  R1*8 |
  bd4->\f r2. | r4 bd4-> r2 |
  bd4-. r2 bd4-. | bd4-> r8 bd8-> r4 bd4-> |
  bd4-> r2. | r2 bd4-> r4 |
  bd4-. r2. | bd2\mp r2 |
}

pods = {
  R1*16 |
  f,4-.\p r2 c4-. | ges,4-. r2. | ees,4-. r2 bes,4-. | c4-. r2. |
  des4-.\mp r2 aes,4-. | d4-. r2. | ees4-. r2 des4-. | c4-. r2. |
  R1*8 |
}

wood = {
  R1*8 |
  r2 r4 f'8-.\p c'-. | R1 | r2 r4 ees'8-. bes-. | R1 |
  r2 r4 aes'8-. des'-. | r2 r4 a'8-. d'-. | R1*2 |
  f'4--\mp r8 des''8-. c''4-. b'8-. r | r4 ges'8( aes') f'4. r8 |
  ees'4-- r8 c''8-. bes'4-. a'8-. r | aes'4( g'8) r des''4-. c''4-. |
  des''4.\mp aes'8 r4 c''8-. des''-. | d''4. a'8 r4 des''8-. d''-. |
  ees''4->\mf r8 g''8 f''4-. e''8-. r | des''4( c''8) r g'4-- r4 |
  R1*8 |
}

reed = {
  R1*3 | r4 r8 g''16\p( ges'') f''8-. r r4 |
  R1*3 | r2 r4 c'''16\mp( b'' ges'' f'') |
  R1*6 | r2 r4 ees'''8\p( des''') | c'''8-. r r2. |
  R1*8 |
  R1*2 | r2 r4 d'''16\mp( c''' b'' aes'') | des'''8-. r r2. |
  R1*3 | R1 |
}

kettles = {
  f,4->\mp r2. | R1 | ees4->\mp r2. | r2 c4-. r4 |
  ges,4->\mp r2. | R1 | r2 c4-. r4 | g,4-. r2. |
  f,4\p r2. | R1 | ees4\p r2. | R1 |
  des4\p r2. | R1 | ees4\mp r2. | c4\p r2. |
  R1*8 |
  f,4->\mf r2. | R1 |
  aes,4->\mp r2 d4-. | des4-> r8 c8-> r4 ges,4-> |
  f,4-> r2. | r2 f,4-> r4 |
  des4-. r2. | c4\p r4 c4:16\pp r4 |
}

logs = {
  R1 | r4 d4-.\mp r2 | R1 | r2 g4-. d4-. |
  c4-.\mp r2. | r4 d4-. r2 | R1 | c4-. r2. |
  R1 | r4 r8 g8\p r4 d4 | R1 | r4 r8 f8 r2 |
  R1 | r4 r8 g8\p r2 | R1*2 |
  R1 | r2 r4 d4-.\pp | R1 | r2 g4-. r4 |
  R1 | r2 r4 d4-.\pp | R1 | r2 d8\p r r4 |
  c4->\mp r2. | r4 d4-. r2 | c4-. r2 g4-. |
  d4-> r8 c8-> r4 d4-> | R1 | r2 d4->\mf r4 | R1*2 |
}

music = <<
  \new Staff \with \piccolo { \set Staff.midiMaximumVolume = #0.9 \meter \tempo 4 = 100 \reed }
  \new Staff \with \horns { \meter \reachHorns }
  \new Staff \with \trumpets { \meter \reachTrumpets }
  \new Staff \with \trombones { \set Staff.midiMaximumVolume = #0.98 \meter \vine }
  \new Staff \with \cellos { \meter \bowed }
  \new Staff \with \pizz { \set Staff.midiMinimumVolume = #0.21 \set Staff.midiMaximumVolume = #0.73 \clef bass \meter \pods }
  \new Staff \with \tuba { \set Staff.midiMaximumVolume = #0.9 \meter \blows }
  \new DrumStaff \with \percussion { \time 4/4 \thuds }
  \new Staff \with \kalimba { \set Staff.midiMaximumVolume = #0.9 \meter \wood }
  \new Staff \with \timpani { \meter \kettles }
  \new Staff \with \taiko { \set Staff.midiMinimumVolume = #0.12 \set Staff.midiMaximumVolume = #0.70 \meter \logs }
>>

\score { \music \layout { } }
\score { \articulate \unfoldRepeats \music \midi { } }
