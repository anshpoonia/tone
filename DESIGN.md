# HALFTONE

A comic book that draws itself from whatever is playing in the room.

It has a microphone and no voice. It never makes a sound.

A *halftone* is the smallest step in music and the dot that comics are printed
with. The whole piece lives in that pun.

## What went wrong before
Two earlier versions tried to play along with the room. Anything they played was
a second song on top of the first, and piano chords over hip hop is just noise.
So the job changed from *adding* to *noticing*. A visualizer is good when a
friend says "wait, it knew the drop was coming".

## The story
An alien made of ink is asleep inside a comic book. Sound wakes it up. It has
three eyes, a pair of headphones, tendrils instead of hair, and a grin whose
teeth are the equalizer. It dances to what you play. When the song ends, the book
shows you the page your song drew, then turns it.

## Rules
1. **No sound, ever.**
2. **Hit the beat, don't chase it.** Reacting to a kick is always late, because
   the microphone, the analysis and the screen each take time. So beats are
   *predicted*, and key poses land on them.
3. **What moves is data.** If a line moves, some part of the sound moved it. Only
   the choice of panels and camera angles is left to chance. No random flashing.
4. **It has to read as a comic.** Ink first, then flat colour, then dots.
   Characters move on twos, the camera does not.
5. **Contrast over time.** Calm music gets wide, quiet panels. A drop gets the
   whole page. If everything is loud, nothing is.
6. **No readable text** outside the sidebar.

## Science
| What you see | What it really is |
|---|---|
| Teeth, iris, sunburst, ink sea | Short-time Fourier transform, 48 log-spaced bands |
| Tendrils | Vibrating strings. Harmonic *k* of each string is driven by a band, so its shape is a Fourier sum |
| Three overprinted waves | The signal split into bass, mid and treble plates: cyan, magenta, yellow. They print black where they agree |
| The knot | Takens delay embedding: `x(t), x(t-τ), x(t-2τ)`. A pure tone draws a ring, a chord a knot, noise a scribble |
| The plate | Standing waves of a plate, one mode pair per note of the scale, weighted by the chord. A full mix still makes one clear figure, and it changes when the chord does |
| The tunnel | You fly through the last few seconds of the song. Every ring is the spectrum at one moment |
| Ink blob | Rosensweig spikes of a ferrofluid, one band per spike |
| Dots | Real screening angles (15°, 75°, 0°, 45°), and plates that slip out of register on impact |

## Hearing
- **Whitening.** Laptop microphones barely hear a kick drum's fundamental. Every
  band is scaled by its own recent peak, so a faint kick still counts.
- **Onsets.** Spectral flux with a vibrato-suppressing maximum filter, read
  separately for kick, snare and hat.
- **Beat.** Autocorrelation of the onsets through a comb of multiples, then a
  dynamic-programming tracker that commits to the next beat before it happens.
- **Bar.** Kicks, snares and chord changes vote for which beat is the "one".
- **Tension and drop.** Bass disappears while the top gets busier: tension. Bass
  returns: drop.
- **Music or just noise?** Hiss and fans hold still, music does not. The ear measures
  how many decibels the bands above 500 Hz move, learns how loud the room is while
  nothing moves, and only wakes for something that does.

## The page
One bar is one row of a page: on each beat, the next panel is inked. How often it
cuts depends on the music. On a drop the page breaks into a splash.

**Sound effects** are written in an alien alphabet. Each letter is made of the
strokes that the hit's own spectrum switches on, so the same drum mostly writes
the same word (one word covers 40 to 100% of a song's kicks in the tests, depending
on what else is playing). With patience you could learn to read it.

**Editions** are print styles: palette, dots, line, cutting rhythm and dance.
Feel decides which one is used (tempo, steady kick, backbeat, noisiness, how busy it
is), and the sidebar can overrule it. It listens for about nine seconds before the
first guess and does not judge a song during its breakdown. A noisy climb followed by
the bass at dance speed goes straight to Overdrive.

**The song's page.** While a song plays, finished pages are photographed. When it ends,
up to seven of them become one page, titled with the song's strongest notes and its
average spectrum. Music that never pauses still leaves a page every four minutes.

| Edition | For | Look | Dance |
|---|---|---|---|
| Mixtape | hip hop | purple, acid yellow, heavy black | low bounce, talking hands |
| Bubblegum | pop | pink, cyan, big Ben-Day dots | hips, claps, points |
| Engraving | classical | cream, indigo, vermilion, engraved lines | conducts, never cuts on the beat |
| Mirrorball | electro disco | orange, magenta, teal | the point, the step |
| Xerox | alt rock | black, bone, red, scratchy | headbang, air guitar |
| Machine | techno | black and acid green, line screen | robot |
| Afterglow | house | coral, violet, warm blue | side step |
| Overdrive | EDM | everything, on black | jumps |

## Volume two: themes
The comic stays as it is, down to the pixel. Everything new stands next to it.

A theme is not a colour filter. Each one needs its own material, its own kind of
motion and its own way of answering a drop. All of them hear the same ear and share
the same clock, and turning to another theme is turning a page.

| Theme | Made of | Moves | A drop is | At home with |
|---|---|---|---|---|
| Comic | ink, dots, paper | on twos, in cuts | impact frames and a splash page | everything |
| Ink | wet pigment on rice paper | slowly, by itself, no cuts | there is none, it swells | classical, piano, ambient |
| Laser | light and smoke in a dark room | snaps to the beat, sweeps between | strobe, every beam opens | techno, house, EDM |
| Chrome | liquid metal under studio lights | smooth, heavy, sixty times a second | the lights slam on, the metal splashes | hip hop, pop, disco |
| Space | gravity, sand, distance | camera drifts, never cuts fast | a shock wave through everything | alt rock, trap, long mixes |

### What is real in them
- **Ink:** pigments multiply like filters, pool at the wet edge and settle in the
  paper's grain. The mountains are a recording: the ridge is the loudness of the last
  minute and a half, scrolling past. Koi swim with the travelling wave that real fish use.
- **Laser:** a beam is only visible because smoke scatters it, so every beam and sheet
  is multiplied by drifting smoke, and shines brighter when it points at you (forward
  scattering). The sheets are ruled surfaces: straight lines from one point to a curve,
  and the curve is the waveform.
- **Chrome:** a mirror has no colour, only surroundings. The studio lights are the
  equalizer, so the reflections are the music.
- **Space:** light is bent around the black hole by integrating its path, and the side of
  the disc that turns towards you is brighter (Doppler beaming). Kicks travel through the
  sand as rings, at a finite speed.

### Characters
The same skeleton, so everyone knows every dance: the alien, Bones (skull, equalizer
mohawk), Channel (a television for a head, its face is a scope), Major Tom's lost
cousin Cosmo (the visor reflects the spectrum) and Grim (horns, fangs, fur).

### Controls
One grammar for everything: **a letter alone means next, letter + number means that
one, letter + 0 means let it decide.** T for theme, A for animation, C for character,
E for style. Space opens *the wall*: every animation of the theme alive at once, each
in its own panel. Click one and it takes over the page.

Tap for next, hold to see the numbered choices, or tap and then press the number: all
three work, because nobody reads instructions at a party. Left to itself the show stays
a comic. Only calm music without drums goes to the ink.

## How it was checked
All of it silently, with nine songs synthesized for the purpose (one per genre), each
also in a version degraded to sound like a laptop microphone in a room.

- Tempo right on all songs with a steady beat (trap is counted double, as people often
  do). 85 to 98% of beats found, within about 10 ms. All three bass drops found.
- Known weak spots: big choruses are usually seen as a new section, not a drop. Now and
  then it sees a small drop that is not there. Without chords, the "one" of the bar is a guess.
- Sleeps through hiss, hum and steady fans. A fan being switched on wakes it for about ten
  seconds. Still wakes for music at 1% of normal volume.
- Every song ends up in its intended edition, usually within 10 to 15 seconds. The print
  styles were tuned on the same nine songs, so real music will surprise it more often.
- Seventeen minutes of songs back to back: no errors, steady memory.
- The app's audio output measured exactly zero.

### Volume two
- **The comic did not change.** The first version and this one ran side by side on the
  same nine songs (and one of them again, recorded in a noisy room) with the same dice. All 115 pairs of frames were identical, pixel for
  pixel, and the print style changed at the same second in both. (For the classical song
  the theme was fixed to Comic, because left to itself it now goes to the ink.)
- **Whole evenings, faster than real time:** songs, silences and commands in a row.
  Classical went to the ink by itself and the next techno song brought the comic back.
- **Cost:** at 1833 x 1146 every animation took between 2 and 14 ms per frame on the
  laptop it was built on. A 60 Hz screen allows 16.6.
- **Not checked:** Safari, Firefox, a real phone, and a real room with real speakers.

## Things considered and dropped
- *City skylines*: asked not to, and they say nothing about sound.
- *A plain sand plate*: a full mix excites too many modes and turns to mush.
  Driving it from the chord instead of the raw spectrum fixes that.
- *Naming the genre with a neural net*: heavy, and a wrong label is worse than no
  label. A few honest measurements pick a print style instead.
- *Lettering like BOOM and POW*: cute once, and it breaks rule 6.
