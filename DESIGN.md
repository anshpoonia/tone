# ROOMTONE — brainstorm & design

> In film sound, **room tone** is the 30 seconds of "silence" a crew records on set: the
> hum, air, fridge, distant traffic. Every room has one. This machine listens to the
> room tone of wherever you are — voices, laughter, clinks, the mains hum — and answers it
> with a score, and with something to look at.

---

**Run it:** `python3 -m http.server 8765` in this folder, open <http://localhost:8765>, press ENTER.
(Mic/camera need `localhost` or https.) `D` opens the controls drawer.

---

## 0. What you were actually describing (decoding the vibe)

Pulling the threads apart, there are four separate ideas in the request:

1. **"Sounds like Blade Runner / Dune / Inception"** – those scores are recognisable
   because of a handful of *specific, nameable techniques*, not "vibes":
   | Score | The technique that makes it *that* |
   |---|---|
   | Blade Runner (Vangelis, Yamaha CS-80) | Stacks of **detuned sawtooth oscillators** with slow attack, a resonant low-pass filter that "breathes", pitch glides, and a **gigantic reverb** (8–12 s tails). Rain/city noise beds. |
   | Dune (Zimmer) | **Sub-bass** (30–45 Hz) you feel more than hear, **throat singing** (a buzzy source through vowel formant filters), **overtone whistles** (one harmonic boosted by a narrow resonance), distorted metallic hits, wind. |
   | Inception (Zimmer) | The famous "BRAAAM" is brass; the *concept* is **time dilation**: the score is built from a song slowed down massively. Also the **Shepard–Risset glissando** (a pitch that rises forever), used for endless tension. |
   | Interstellar | Pipe organ = **additive synthesis** of a few pure harmonics; a clock tick every 1.25 s. |
   | 2001 (Ligeti) | **Micropolyphony**: dozens of voices clustered a semitone apart, slowly drifting, beating against each other. |

   So "make it sound like a dystopian film" = implement those techniques as a synth.

2. **"Listen to the room / use the camera and turn it into sound"** – that's
   *sonification* and *machine listening*.
3. **"The plate on a speaker with sand"** – that's **cymatics / Chladni figures**, real
   acoustics physics.
4. **"Leave it on while we talk with friends, it complements the room"** – that's the
   interesting one. It's *generative ambient music* (Brian Eno's *Music for Airports*
   idea: music "as ignorable as it is interesting") but **reactive**: it has to know
   when to get out of the way.

The project should fuse all four into one always-on instrument: it **hears**, **sees**,
**decides**, **speaks** and **shows**.

---

## 1. The core design principle: *complement, don't compete*

The naive version ("louder room → louder music") is terrible: you talk, it gets louder,
you talk louder, it gets louder. A good room score does the opposite, like a good
film mixer does under dialogue.

**Psychoacoustics backing this:** the ear splits sound into ~24 *critical bands*
(Bark scale). Two sounds in the same critical band *mask* each other. Speech
intelligibility lives mostly in **300 Hz – 3.4 kHz** (it's literally why telephones
only transmit that band). So:

- **While people talk** → the machine moves its energy *out of* the speech band:
  drop the pads' low-pass filter below ~400 Hz, keep the **sub-bass** (<80 Hz) and the
  **air/shimmer** (>5 kHz). It wraps around the conversation instead of sitting on it.
- **When the room falls silent** (the awkward pause) → it *swells* into the mid band and
  fills the gap.
- **When something sudden happens** (laughter, a clap, a glass) → it answers with a
  sparkle that inherits the event's position in time.

A "Mirror ↔ Complement" slider lets you flip this if you *want* it to chase the room.

### How it knows people are talking (without understanding words)
Speech has a fingerprint in its **amplitude envelope**: syllables come at ~**3–8 Hz**
(peak around 4 Hz) in every language. This is the "modulation spectrum" of speech and
it's used in hearing-aid research and speech-intelligibility metrics (STI).
So: take the energy in the 300–3400 Hz band, track its envelope at ~60 fps, and
measure how much of that envelope's variation sits in the 2–8 Hz modulation range.
High → someone's talking. Music, hum and fans don't wobble like that.

### The feedback problem (the machine hearing itself)
Laptop speakers → laptop mic → analysis → more sound = a howl loop (or, more subtly,
the machine "complementing" itself forever). Three layers of defense:

1. Ask the browser for acoustic echo cancellation on the mic.
2. **Spectral self-subtraction**: we *know* exactly what we're playing. We analyse our
   own output spectrum too, estimate how much of it leaks into the mic with a
   least-squares fit (`β = Σ in·out / Σ out²`, slowly smoothed, biased low), and subtract
   `β·|Out(f)|` from `|In(f)|` before deciding anything. Musical decisions use the
   *cleaned* room; visuals are allowed to react to everything.
3. Musical decisions are slow (seconds), so any residual loop can't run away.

---

## 2. Listening: features extracted from the mic (all real DSP)

Everything starts from an FFT (Fast Fourier Transform: splits a signal into the
amount of energy at each frequency). From each frame we compute:

| Feature | Formula / idea | What it drives |
|---|---|---|
| **Loudness** | RMS → dBFS, smoothed | arousal, ducking |
| **Spectral centroid** | `Σ f·|X(f)| / Σ |X(f)|` – the "centre of mass" of the spectrum = perceived brightness | filter brightness, colour temperature |
| **Spectral flatness** | geometric mean / arithmetic mean of the spectrum. ~1 = noise (hiss, rain), ~0 = tone | how "tonal" vs "textural" the reply is |
| **Spectral flux** | sum of positive changes between frames → **onsets** (claps, laughs, clinks) | sparkles, particle kicks, BRAAAM |
| **Speechiness** | 2–8 Hz modulation energy of the speech band (above) | complement/ducking |
| **Chroma** | fold every FFT bin into one of 12 pitch classes (`12·log2(f/440)` mod 12) | key detection |
| **Key** | **Krumhansl–Schmuckler**: correlate the long-term chroma with the 24 empirically-measured major/minor *key profiles* (Krumhansl & Kessler 1982) and pick the best | the root/scale everything is tuned to |
| **Dominant peaks** | top spectral peaks with parabolic interpolation for sub-bin accuracy | which Chladni modes resonate |
| **Mains hum** | energy at 50 or 60 Hz | fun: if the room hums at 50 Hz, the drone can lock to it (G♯/A♭-ish @50, B♭-ish @60) |

The key has **hysteresis**: a new key must win for ~10 s before the music modulates,
and when it does it *glides* there (pitch ramps over seconds), like a film cue
modulating.

---

## 3. Seeing: camera → sound

Three established sonification ideas:

1. **The vOICe** (Peter Meijer, 1992) – a real sensory-substitution device for blind
   users: an image is scanned left→right over ~1–2 s; **vertical position = pitch**,
   **brightness = loudness**. People trained on it can "see" shapes. We do this, but the
   pitches are **quantised to the current musical scale** across 3–4 octaves, so the
   room literally plays a chord shaped like what the camera sees.
2. **Colour → key (Scriabin / Newton synaesthesia).** Scriabin mapped the **circle of
   fifths** onto the **colour wheel** (C red, G orange, D yellow, A green, E sky blue,
   B blue, F♯ violet ...). The dominant hue of the camera image biases the key. Point it
   at something red → C; at a blue wall → B/E.
3. **Motion energy** – frame differencing (sum of `|frameₜ − frameₜ₋₁|`) gives how much
   things are moving and *where* (motion centroid). Motion → arousal, and moving
   regions trigger plucked notes panned to where the motion is (x → stereo, y → pitch).

Visually the camera feed is shown "Esper-machine" style: Sobel edge detection,
posterised thermal palette, the vOICe scan line sweeping across it.

---

## 4. Speaking: the sound engine

All synthesis is real-time Web Audio, no samples. Layers:

| Layer | Technique | Film DNA |
|---|---|---|
| **Pad** | 3 detuned saws per chord tone, resonant low-pass with slow LFO, slow ADSR, glides between chords | Vangelis CS-80 |
| **Sub** | sine 1–2 octaves under root, slowly breathing | Dune / everything |
| **Throat** | buzzy saw through 3 parallel band-pass filters at **vowel formants** (F1/F2/F3 for a → o → u), morphing; plus a very narrow resonance that walks up the **harmonic series** (harmonics 6–12) = **overtone singing** | Dune |
| **Shepard–Risset** | 8 octave-spaced sines under a Gaussian loudness envelope in log-frequency, all gliding up together forever — the ear can't find the top | Inception / Dunkirk |
| **Cluster** | 12–16 sines a few cents/semitones apart drifting → slow beating | Ligeti / 2001 |
| **Organ** | additive harmonics with drawbar weights | Interstellar |
| **Glints** | **Karplus–Strong** plucked strings (a noise burst in a delay loop with a low-pass = physical string model) + pure sine pings into ping-pong delay | Blade Runner "tears in rain" |
| **BRAAAM** | low brass stack: saws + a filter envelope opening + waveshaper distortion | Inception |
| **Weather** | rain (filtered noise + random crackle grains), wind (band-pass noise with wandering centre), city hum | Blade Runner / Dune |
| **Dream layer** ⭐ | **PaulStretch** of the room (below) | Inception |
| **Camera choir** | the vOICe oscillator bank | — |

Everything goes into a **convolution reverb** whose impulse response is *generated*:
stereo-decorrelated noise with an exponential decay (`e^{-6.9 t / T60}`) and a low-pass
that closes over time (high frequencies die faster in real halls). T60 up to ~12 s.
Then a master compressor/limiter so it can't clip.

### ⭐ The dream layer: the room, slowed down 8–40×
This is the most "Inception" thing possible and it's built on a real algorithm:
**PaulStretch** (Nasca Paul, 2006). For extreme time-stretching:

1. Keep a rolling recording of the last ~40 s of the room.
2. Read through it **very slowly** (stretch factor S: 1 second of room → S seconds of output).
3. For each step take a big window (32768 samples ≈ 0.7 s), FFT it, **keep the magnitudes
   but randomise every phase**, inverse-FFT, window again, overlap-add at 50 %.
4. Random phases destroy the transients and the words, but keep the *timbre and
   harmony*. Your friends' conversation becomes a slow choir-like haze.

Two extra spectral tricks while we're in the frequency domain:
- **Spectral pitch-shift** (remap bin `k → k·ratio`) to drop it an octave → BRAAAM-ish weight.
- **Spectral tuning ("harmonic comb")**: multiply each bin by `exp(−(Δcents/w)²)` where
  `Δcents` is the distance to the nearest note of the current scale. The haze of voices
  is *pulled into the key* — the room's own voices become a chord that fits the music.

Silence in the recording is skipped fast, so it always dreams about something that
actually happened.

### Harmony: a mood space, not random notes
Russell's **circumplex model of affect** puts emotions on two axes: **arousal**
(calm ↔ excited) and **valence** (dark ↔ bright).

- **Arousal** ← room loudness, onset rate, camera motion.
- **Valence** ← camera brightness, spectral centroid, whether the detected key is major/minor.

Valence picks the **mode** using the classic "brightness ladder" of modes (each step
flattens one more scale degree):
**Lydian → Ionian → Mixolydian → Dorian → Aeolian → Phrygian**.
Arousal sets event density, filter openness, chord-change rate, Shepard speed.
The mood itself drifts as a slow random walk, so even an empty room never repeats.

---

## 5. Showing: visuals

One WebGL2 pipeline, every scene renders into the same post chain:
**scene → feedback (previous frame, zoomed/rotated/warped, decayed) → bloom →
chromatic aberration → grain/scanlines/vignette**. The feedback loop is the same trick
as pointing a video camera at its own monitor; it gives trails and "infinite tunnel" depth.

### Scenes
1. **CYMATICS** ⭐ – a simulated **Chladni plate** with ~260 000 grains of "sand"
   computed on the GPU.
   - Physics: a vibrating plate is a sum of standing-wave **eigenmodes**. For a square
     plate the classic approximation is
     `u(x,y) = cos(nπx)cos(mπy) − cos(mπx)cos(nπy)`; for a round plate the modes are
     **Bessel functions** `J_n(k·r)·cos(nθ)`.
   - Each mode has a resonant frequency `f_nm ∝ n² + m²` (plate stiffness makes
     frequency go with wavenumber squared).
   - The sound drives the plate like a **driven damped oscillator**: each mode's
     amplitude is `A = 1/√((1 − (f/f_nm)²)² + (f/(Q·f_nm))²)` summed over the strongest
     spectral peaks. So the pattern is what the real plate would do with that sound.
   - Sand grains get kicked proportionally to `|u|` (how hard the plate moves under them)
     and slide down the gradient of `|u|²`: they pile up on the **nodal lines**, exactly
     like the real thing. Change the note → the sand explodes and re-settles into a new figure.
   - Manual **tone generator**: drag a frequency slider, it plays a pure sine and the
     plate shows its figure — the YouTube speaker-plate experiment in your browser.
2. **PULSAR** – a scrolling 3D ridgeline spectrogram. This is the *Unknown Pleasures*
   image, which is actually a real plot of the radio pulsar **CP 1919** (Harold Craft, 1970).
3. **ESPER** – the camera as a Blade-Runner photo-analysis terminal: Sobel edges,
   thermal palette, sweeping vOICe scan line, crosshair telemetry.
4. **HORIZON** – a black hole: the spectrum becomes an accretion disc (angle = frequency,
   brightness = energy) seen through a **gravitational lensing** approximation
   (rays bent by `~1/r`), with a photon ring that flares on onsets.

5. **DUNES** – the calm scene: a sky gradient with a wandering sun, stars once it's dark,
   thin clouds, a luminous ribbon across the sky drawn by a slowly-smoothed spectrum (the room's
   sound as a melody line), motes rising off the sand, and five parallax dune layers. Each layer
   "hears" a different band (near dunes the bass, far dunes the treble), is lit by which side faces
   the sun, catches rim light on its crest, and fades into haze with distance.

Calm moods use soft post-processing (no glitch, flashes or scanlines, gentle bloom); dystopian moods
keep the corrupted-terminal look. The auto-director stays inside the mood family you picked.

An **auto-director** wanders between scenes and atmospheres every few minutes, biased by
mood (loud room → more aggressive scenes), so it can be left running all evening.

---

## 6. Atmospheres (presets)

| Atmosphere | Sound | Palette |
|---|---|---|
| **GOLDEN DRIFT** *(calm)* | soft triangle pads, kalimba notes, warm wind, dream an octave up | violet / rose / gold / cream |
| **BLUE HOUR** *(calm)* | wide pads, soft FM chimes, faint cluster shimmer | navy / blue / pink / ice |
| **FIRST LIGHT** *(calm)* | pads + additive organ, kalimba, Lydian leaning | periwinkle / pink / peach / ivory |
| **NEON RAIN** | CS-80 pads, rain, Karplus glints, wide reverb | magenta / cyan / amber on black |
| **DEEP DESERT** | throat + overtone whistle, sub, wind, distorted hits | ochre / burnt orange / spice-blue accent |
| **DREAM COLLAPSE** | heavy dream layer, Shepard–Risset, BRAAAM | steel blue / gold |
| **EVENT HORIZON** | organ, 1.25 s tick, sub | white-gold / black |
| **MONOLITH** | Ligeti cluster, formant choir | blood red / bone white |

Every atmosphere is just a set of numbers over the same engine, so the drawer sliders can
push any of them anywhere.

---

## 7. The controls drawer

- Inputs: mic on/off, camera on/off, input sensitivity.
- Character: atmosphere, **complement ↔ mirror**, responsiveness, key (auto / fixed), mode (auto / fixed).
- Layer mix: pad, sub, throat, shepard, cluster, organ, glints, weather, dream, camera choir.
- Dream: stretch factor, pitch (0 / −12), tuning strength.
- Space: reverb size, wetness.
- Plate: tone generator (frequency, on/off), plate shape (square / circle), particle chaos.
- Visuals: scene (auto / fixed), trails, warp, bloom, glitch intensity.
- Keys: `D` drawer, `F` fullscreen, `H` hide HUD, `1–5` atmospheres, `Q/W/E/R` scenes, `T` tone generator, `Space` BRAAAM.

---

## 8. Architecture

Plain ES modules, no build step, no dependencies (`python3 -m http.server` and open it;
the mic and camera need `localhost` or https).

```
index.html      UI shell, start screen, drawer, HUD
style.css       the look
js/fft.js       radix-2 complex FFT (for PaulStretch + analysis helpers)
js/analysis.js  features, speechiness, chroma, Krumhansl key finder, self-subtraction
js/theory.js    scales, modes, Scriabin colours, mood → harmony
js/engine.js    audio graph, generated reverb IR, master bus, layer voices
js/dream.js     PaulStretch dream layer + recorder worklet
js/camera.js    camera capture, motion/hue/brightness, vOICe choir
js/gl.js        WebGL2 helpers
js/visuals.js   scenes + feedback + post
js/main.js      the brain: control loop, director, UI wiring
```

The "brain" runs on a timer (not `requestAnimationFrame`) so the music keeps evolving
when the window is in the background; visuals run on `requestAnimationFrame`.
