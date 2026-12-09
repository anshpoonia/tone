// The brain: listens, sees, decides, plays, shows.
import { Engine } from './engine.js';
import { Pad, Sub, Throat, Shepard, Cluster, Organ, Weather, Tone, bell, pluck, kalimba, braam, tick, heartbeat, VOWEL_NAMES } from './voices.js';
import { Listener } from './analysis.js';
import { Dream } from './dream.js';
import { Camera } from './camera.js';
import { Visuals, SCENES } from './visuals.js';
import { ATMOS, LAYERS, FX } from './presets.js';
import { buildDrawer, HUD } from './ui.js';
import { NOTE_NAMES, MODES, modeFromValence, scaleNotes, scalePCs, chordFromDegree, hueToPitchClass, clamp, lerp } from './theory.js';

const $ = (s) => document.querySelector(s);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const toneHz = (v) => 60 * Math.pow(50, v);

const state = {
  mic: true, camera: false, volume: 0.8, sensitivity: 1,
  atmos: 'GOLDEN DRIFT', family: 'calm', autoDirector: true, complement: 0.8, responsiveness: 0.7, key: 'auto', mode: 'auto',
  stretch: 12, dreamPitch: '0', tune: 0.6, freeze: false,
  reverb: 10, wet: 0.9,
  tone: false, toneLog: 0.38, plate: 'square', chaos: 1,
  scene: 'auto', trails: 1, warp: 1, bloom: 1, glitch: 1, telemetry: false,
};
for (const k of LAYERS) state['mix_' + k] = 1;
// ?mute starts silent (handy while working); everything else still runs
if (new URLSearchParams(location.search).has('mute')) state.volume = 0;

const B = {
  t: 0, arousal: 0.3, valence: -0.1, walkA: 0, walkV: 0,
  root: 2, mode: 'dorian', keySrc: 'preset', keyCand: null, keyCandT: 0,
  degree: 0, chordT: 999, chordDur: 14, chordName: '—', scale: [],
  silenceT: 0, swell: 0, talkMem: 0, duck: 0,
  nextPulse: 0, braamCool: 10, glintCool: 0, vowelT: 0, overT: 0, overIdx: 0,
  scene: 'cymatics', sceneT: 0, sceneDur: 80, atmosT: 0, atmosDur: 420,
  pal: null, palFrom: null, palTo: null, palT: 1, status: 'BOOTING',
  fx: { ...FX.calm },
};

let E, L, V, D, C, hud, drawer, micGain, micSrc, micStream, dreamAttached = false;
let pad, sub, throat, shep, cluster, organ, weather, tone, glintBus, pulseBus, braamBus;
let bus = {};

// ---------------- boot ----------------
async function start() {
  $('#start').classList.add('gone');
  try {
    V = new Visuals($('#gl'));
  } catch (err) {
    $('#err').textContent = 'Visuals unavailable: ' + err.message;
  }
  E = new Engine();
  await E.resume();
  pad = new Pad(E, 4); sub = new Sub(E); throat = new Throat(E); shep = new Shepard(E);
  cluster = new Cluster(E); organ = new Organ(E); weather = new Weather(E); tone = new Tone(E);
  glintBus = E.bus(0.85, 0.5); pulseBus = E.bus(0.3, 0.05); braamBus = E.bus(0.7, 0.1);
  braamBus.level.gain.value = 0.9;
  micGain = E.ctx.createGain(); micGain.gain.value = state.sensitivity;
  L = new Listener(E.ctx, micGain, E.out);
  D = new Dream(E);
  C = new Camera(E);
  bus = { pad: pad.bus, sub: sub.bus, throat: throat.bus, shepard: shep.bus, cluster: cluster.bus, organ: organ.bus,
    glints: glintBus, weather: weather.bus, dream: D.bus, choir: C.bus, pulse: pulseBus };
  hud = new HUD($('#hud'), $('#chroma'));
  drawer = buildDrawer($('#drawer .inner'), schema(), state, onChange);
  applyAtmos(state.atmos, true);
  E.ramp(E.master.gain, state.volume, 1.5);
  if (state.mic) await enableMic(); else B.status = 'MIC OFF · playing alone';
  if (state.camera) await enableCamera();
  setInterval(brainTick, 33);
  requestAnimationFrame(frame);
  window.RT = { B, state, E, L, V, D, C, bus }; // console handle for poking at it
}

async function enableMic() {
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    });
    micSrc = E.ctx.createMediaStreamSource(micStream);
    micSrc.connect(micGain);
    if (!dreamAttached) { await D.attach(micGain); dreamAttached = true; }
    B.status = 'LISTENING';
  } catch (err) {
    console.warn(err);
    drawer.set('mic', false);
    B.status = 'NO MIC · playing alone';
  }
}
function disableMic() {
  if (micSrc) micSrc.disconnect();
  if (micStream) micStream.getTracks().forEach((t) => t.stop());
  micSrc = micStream = null;
  B.status = 'MIC OFF · playing alone';
}
async function enableCamera() {
  try {
    await C.start();
    C.setNotes(scaleNotes(B.root, B.mode, 43, 91));
  } catch (err) {
    console.warn(err);
    drawer.set('camera', false);
  }
}

function applyAtmos(name, instant = false) {
  const A = ATMOS[name];
  if (!A) return;
  state.atmos = name;
  drawer && drawer.set('atmos', name);
  pad.setTimbre(A.pad.wave, A.pad.spread, A.pad.q);
  weather.setMode(A.weather);
  E.setReverb(A.reverb); drawer && drawer.set('reverb', A.reverb);
  E.setDelayTime(A.delay);
  drawer && drawer.set('stretch', A.stretch); state.stretch = A.stretch;
  drawer && drawer.set('dreamPitch', String(A.dreamPitch)); state.dreamPitch = String(A.dreamPitch);
  drawer && drawer.set('tune', A.tune); state.tune = A.tune;
  document.body.dataset.theme = A.family;
  if (instant || B.keySrc === 'preset') { B.root = A.root; B.keySrc = 'preset'; }
  B.valence = lerp(B.valence, A.bias, 0.5);
  B.palFrom = B.pal ? B.pal.slice() : A.palette.slice();
  B.palTo = A.palette.slice(); B.palT = instant ? 1 : 0;
  if (instant) B.pal = A.palette.slice();
  document.documentElement.style.setProperty('--accent', A.palette[3]);
  document.documentElement.style.setProperty('--accent2', A.palette[2]);
  B.chordT = 999;
  if ((instant || !A.scenes.includes(B.scene)) && state.scene === 'auto') { B.scene = A.scenes[0]; B.sceneT = 0; }
}

function familyPool() {
  return Object.keys(ATMOS).filter((k) => state.family === 'all' || ATMOS[k].family === state.family);
}

// ---------------- harmony ----------------
function nextChord() {
  const A = ATMOS[state.atmos];
  const [lo, hi] = A.chord;
  B.chordDur = lerp(hi, lo, B.arousal) * (0.8 + Math.random() * 0.4);
  B.mode = state.mode === 'auto' ? modeFromValence(B.valence) : state.mode;
  const opts = B.degree === 0 ? [3, 3, 5, 5, 4, 6, 1] : [0, 0, 0, 3, 4, 5, 6];
  let d; do { d = pick(opts); } while (d === B.degree);
  B.degree = d;
  const base = 48 + B.root - (B.root > 6 ? 12 : 0);
  const n = chordFromDegree(B.mode, B.degree, 4).map((r) => base + r);
  const glide = 2 + 5 * (1 - B.arousal);
  pad.setChord([n[0], n[1] + 12, n[2], n[3] + (Math.random() < 0.5 ? 0 : 12)], glide);
  organ.setChord([n[0], n[2], n[1] + 12, n[3] + 12], glide);
  cluster.setChord(n.map((x) => x + 12));
  sub.setNote(n[0]); throat.setNote(n[0]); shep.setRoot(base);
  B.scale = scaleNotes(B.root, B.mode, 36, 98);
  D.setScale(scalePCs(B.root, B.mode));
  if (C.ready) C.setNotes(scaleNotes(B.root, B.mode, 43, 91));
  B.chordName = ROMAN[B.degree];
}

function glint(vel, pan = Math.random() * 1.6 - 0.8) {
  const A = ATMOS[state.atmos];
  const [lo, hi] = A.glintRange;
  const notes = B.scale.filter((m) => m >= lo && m <= hi);
  if (!notes.length) return;
  const m = pick(notes);
  B.lastGlintT = B.t;
  if (A.glint === 'bell') bell(E, glintBus.in, m, vel, pan);
  else if (A.glint === 'chime') bell(E, glintBus.in, m, vel * 0.7, pan, E.now, 0.55);
  else if (A.glint === 'kalimba') kalimba(E, glintBus.in, m, vel, pan);
  else pluck(E, glintBus.in, m, vel, pan);
}
function fireBraam() {
  braam(E, braamBus.in, B.root + 36, 1);
  B.braamCool = 30;
  if (V) { V.flash = 1.2 * B.fx.flash; V.glitchPulse = B.fx.glitch; }
}

// ---------------- the control loop (keeps running in background tabs) ----------------
let lastTick = performance.now() / 1000;
function brainTick() {
  const now = performance.now() / 1000;
  const dt = clamp(now - lastTick, 0.001, 0.5); lastTick = now;
  B.t += dt;
  const A = ATMOS[state.atmos];
  const f = L.update(dt);
  const cf = C.ready ? C.update(dt, 1) : null;
  const R = state.responsiveness;

  // mood (Russell circumplex): arousal & valence, each a slow blend of senses + random walk
  B.walkA = clamp(B.walkA + (Math.random() - 0.5) * dt * 0.03, -0.15, 0.15);
  B.walkV = clamp(B.walkV + (Math.random() - 0.5) * dt * 0.03, -0.25, 0.25);
  const arT = clamp(0.18 + R * (0.55 * f.level + 0.25 * clamp(f.onsetRate / 1.5) + (cf ? 0.35 * cf.motion : 0))
    + 0.12 * Math.sin(B.t * 0.013) + B.walkA);
  B.arousal += (arT - B.arousal) * (1 - Math.exp(-dt / 6));
  let vT = A.bias + 0.3 * Math.sin(B.t * 0.009 + 1) + B.walkV + R * (f.brightness - 0.45) * 0.5;
  if (f.key && f.key.r > 0.5) vT += f.key.minor ? -0.2 : 0.2;
  if (cf) vT += R * (cf.brightness - 0.35) * 1.2;
  B.valence += (clamp(vT, -1, 1) - B.valence) * (1 - Math.exp(-dt / 10));

  // key: heard (Krumhansl–Schmuckler) > seen (Scriabin hue) > preset, with 10 s hysteresis
  if (state.key === 'auto') {
    let cand = null, src = '';
    if (f.key && f.key.r > 0.55 && f.key.margin > 0.02) { cand = f.key.root; src = `heard r=${f.key.r.toFixed(2)}`; }
    else if (cf && cf.sat > 0.06) { cand = hueToPitchClass(cf.hue); src = `seen hue ${Math.round(cf.hue)}°`; }
    if (cand !== null && cand !== B.root) {
      if (cand === B.keyCand) B.keyCandT += dt; else { B.keyCand = cand; B.keyCandT = 0; }
      if (B.keyCandT > 10) { B.root = cand; B.keySrc = src; B.chordT = 999; B.keyCandT = 0; }
    } else if (cand !== null) { B.keySrc = src; B.keyCandT = 0; }
  }

  B.chordT += dt;
  if (B.chordT > B.chordDur) { B.chordT = 0; nextChord(); }

  // complement vs mirror
  const comp = state.complement, talk = f.speech;
  const duck = Math.max(0, comp) * talk, mirror = Math.max(0, -comp);
  B.duck = duck;
  if (f.level < 0.08 && talk < 0.15) B.silenceT += dt;
  else { B.silenceT = 0; B.talkMem = Math.min(1, B.talkMem + dt * 0.15); }
  B.talkMem *= Math.exp(-dt / 90);
  const swellT = B.silenceT > 3 && B.silenceT < 30 ? B.talkMem * Math.max(0, comp) : 0;
  B.swell += (swellT - B.swell) * (1 - Math.exp(-dt / 3));
  const open = clamp(0.25 + 0.5 * B.arousal + 0.35 * B.swell - 0.9 * duck + mirror * f.level * 0.6);
  let cut = A.pad.lo * Math.pow(A.pad.hi / A.pad.lo, open);
  if (duck > 0.3) cut = Math.min(cut, 420);
  pad.setCutoff(cut, 1.2);
  E.ramp(E.carve.gain, -15 * duck, 0.6);
  E.ramp(E.air.gain, 4 * duck, 0.6);

  // layer levels (throttled)
  B.lvlT = (B.lvlT || 0) + dt;
  if (B.lvlT > 0.2) {
    B.lvlT = 0;
    const dyn = {
      pad: 1 - 0.3 * duck + 0.3 * B.swell, sub: 1, throat: 1 - 0.5 * duck, shepard: 0.5 + 0.7 * B.arousal - 0.4 * duck,
      cluster: 1 - 0.4 * duck + 0.2 * B.swell, organ: 1 - 0.45 * duck + 0.3 * B.swell, glints: 1, weather: 1,
      dream: 1 - 0.35 * duck + 0.3 * B.swell, choir: 1 - 0.3 * duck, pulse: 0.6 + 0.6 * B.arousal,
    };
    const mm = 1 - mirror + mirror * (0.3 + 1.3 * f.level);
    for (const k of LAYERS) {
      let g = A.levels[k] * state['mix_' + k] * dyn[k] * mm;
      if (k === 'choir' && !C.ready) g = 0;
      E.ramp(bus[k].level.gain, Math.max(0, g), 1.2);
    }
  }

  // events: the room's onsets answered by glints, plus a sparse ambient rain of them
  B.glintCool -= dt;
  // (the 0.35 s guard stops it answering the echo of its own glints)
  if (f.onsetPulse && B.glintCool <= 0 && B.t - (B.lastGlintT || 0) > 0.35) { glint(0.35 + 0.65 * f.onsetPulse); B.glintCool = 0.2; }
  if (Math.random() < dt * (0.05 + 0.3 * B.arousal)) glint(0.15 + Math.random() * 0.35);
  if (cf && cf.motion > 0.2 && Math.random() < dt * cf.motion * 3) {
    const notes = B.scale.filter((m) => m >= 55 && m <= 91);
    const m = notes[Math.floor((1 - cf.my) * (notes.length - 1))];
    if (m) (A.family === 'calm' ? kalimba : pluck)(E, glintBus.in, m, 0.3 + cf.motion * 0.5, cf.mx * 1.6 - 0.8);
  }
  B.braamCool -= dt;
  if (A.braam && f.onsetPulse > 0.85 && f.level > 0.45 && B.braamCool <= 0) fireBraam();

  // pulse (look-ahead scheduled)
  if (A.pulse !== 'none' && state.mix_pulse > 0.01) {
    const period = A.pulse === 'tick' ? 1.25 : 60 / (46 + 30 * B.arousal);
    if (B.nextPulse < E.now) B.nextPulse = E.now + 0.1;
    while (B.nextPulse < E.now + 0.3) {
      if (A.pulse === 'tick') tick(E, pulseBus.in, B.nextPulse);
      else heartbeat(E, pulseBus.in, B.nextPulse, 0.6 + 0.4 * B.arousal);
      B.nextPulse += period;
    }
  }

  // throat: vowels morph, overtone whistle walks the harmonic series
  B.vowelT -= dt; B.overT -= dt;
  if (B.vowelT <= 0) { throat.setVowel(pick(VOWEL_NAMES), 2); B.vowelT = 4 + Math.random() * 6; }
  if (B.overT <= 0) {
    const seq = [6, 8, 9, 10, 12, 10, 9, 8, 7, 8];
    throat.setOvertone(seq[B.overIdx++ % seq.length], 0.4);
    B.overT = 1.2 + Math.random() * 2 * (1 - B.arousal);
  }
  shep.update(dt, 0.012 + 0.05 * B.arousal);
  cluster.update(dt, 0.6 + 1.6 * B.arousal);
  weather.update(dt);

  D.stretch = state.stretch; D.freeze = state.freeze; D.pitch = +state.dreamPitch; D.setTune(state.tune);
  if (dreamAttached) D.update();
  tone.set(toneHz(state.toneLog), state.tone);

  // auto-director
  if (state.autoDirector) {
    B.sceneT += dt; B.atmosT += dt;
    if (B.sceneT > B.sceneDur && state.scene === 'auto') {
      const pool = A.scenes.filter((s) => s !== B.scene && (s !== 'esper' || C.ready));
      if (pool.length) B.scene = pick(pool);
      B.sceneT = 0; B.sceneDur = 50 + Math.random() * 90 * (1.2 - B.arousal);
    }
    if (B.atmosT > B.atmosDur) {
      const pool = familyPool().filter((k) => k !== state.atmos);
      if (pool.length) applyAtmos(pick(pool));
      B.atmosT = 0; B.atmosDur = 300 + Math.random() * 360;
    }
  }
  if (state.scene !== 'auto') B.scene = state.scene;
  if (state.tone) B.scene = 'cymatics';
}

// ---------------- visuals ----------------
let lastFrame = 0, hudT = 0;
function hexLerp(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}
function frame(ts) {
  const t = ts / 1000, dt = clamp(t - lastFrame, 0.001, 0.1); lastFrame = t;
  if (B.palT < 1) {
    B.palT = Math.min(1, B.palT + dt / 5);
    B.pal = B.palTo.map((c, i) => hexLerp(B.palFrom[i], c, B.palT));
  }
  const fxT = FX[ATMOS[state.atmos].family];
  for (const k in fxT) B.fx[k] += (fxT[k] - B.fx[k]) * Math.min(1, dt / 2);
  if (V) {
    V.setPalette(B.pal);
    Object.assign(V.p, {
      scene: B.scene, trails: state.trails, warp: state.warp, bloom: state.bloom * B.fx.bloom,
      glitch: state.glitch * B.fx.glitch, ca: B.fx.ca, grain: B.fx.grain, scan: B.fx.scan, flashAmt: B.fx.flash, bg: 1 - B.fx.scan, exposure: B.fx.exposure, bloomLo: B.fx.bloomLo,
      plate: state.plate === 'circle' ? 1 : 0, chaos: state.chaos,
    });
    const peaks = state.tone ? [{ hz: toneHz(state.toneLog), a: 1 }] : L.f.peaks;
    V.render(dt, t, L, {
      peaks, tone: state.tone ? 1 : 0, cam: C, scanX: C.f.scanX, motion: [C.f.mx, C.f.my],
    });
  }
  hudT += dt;
  if (hudT > 0.15) { hudT = 0; updateHud(); }
  requestAnimationFrame(frame);
}

function moodPhrase(f, calm) {
  if (!micSrc && !C.ready) return calm ? 'playing for no one in particular' : 'NO INPUT // SELF-GENERATING';
  if (B.duck > 0.15) return calm ? 'voices nearby · stepping back' : 'VOICES DETECTED // RECEDING';
  if (B.swell > 0.2) return calm ? 'a quiet moment · filling it in' : 'SILENCE // FILLING THE VOID';
  if (f.onset > 0.5) return calm ? 'something stirred' : 'TRANSIENT // ANSWERING';
  if (D.activity > 0.5 && f.level < 0.1) return calm ? 'dreaming of what was said' : 'REPLAYING MEMORY ×' + state.stretch;
  if (f.level > 0.15) return calm ? 'listening' : 'SIGNAL ACQUIRED';
  return calm ? 'the room is still' : 'MONITORING';
}

function updateHud() {
  const f = L.f, A = ATMOS[state.atmos], calm = A.family === 'calm';
  const info = {
    calm, atmos: state.atmos, blurb: A.blurb,
    key: NOTE_NAMES[B.root], mode: B.mode, chord: B.chordName,
    phrase: moodPhrase(f, calm), scene: B.scene,
    level: f.level, speech: f.speech, arousal: B.arousal, valence: B.valence,
    tone: state.tone ? Math.round(toneHz(state.toneLog)) : 0,
    telemetry: state.telemetry ? [
      `room ${f.db.toFixed(0)} dB (floor ${f.floor === null ? '—' : f.floor.toFixed(0)}) · speech mod ${f.modDepth.toFixed(1)} dB`,
      `centroid ${Math.round(f.centroid)} Hz · flatness ${f.flatness.toFixed(2)} · self-leak β ${f.beta.toFixed(2)}`,
      `key ${state.key === 'auto' ? B.keySrc : 'manual'} · ${B.scene === 'cymatics' && V ? 'plate mode ' + V.modeLabel : 'scene ' + B.scene}`,
      C.ready ? `eye ${Math.round(C.f.hue)}° → ${NOTE_NAMES[hueToPitchClass(C.f.hue)]} · motion ${C.f.motion.toFixed(2)}` : '',
      dreamAttached ? `dream ×${state.freeze ? '∞' : state.stretch} · ${D.activity > 0.5 ? 'active' : 'waiting'}` : '',
    ].filter(Boolean) : null,
  };
  hud.update(info);
  hud.drawChroma(f.chroma, B.root, scalePCs(B.root, B.mode), calm);
}

// ---------------- controls ----------------
function schema() {
  const r = (id, label, min, max, step, fmt) => ({ type: 'range', id, label, min, max, step, fmt });
  return [
    { section: 'INPUTS', items: [
      { type: 'toggle', id: 'mic', label: 'Microphone' }, { type: 'toggle', id: 'camera', label: 'Camera' },
      r('sensitivity', 'Mic sensitivity', 0, 4, 0.01), r('volume', 'Master volume', 0, 1.2, 0.01),
    ] },
    { section: 'CHARACTER', items: [
      { type: 'select', id: 'family', label: 'Mood', options: [['calm', 'calm'], ['cyber', 'dystopian'], ['all', 'everything']] },
      { type: 'select', id: 'atmos', label: 'Atmosphere', options: Object.keys(ATMOS) },
      { type: 'toggle', id: 'autoDirector', label: 'Auto-director' },
      r('complement', 'Mirror ↔ Complement', -1, 1, 0.01), r('responsiveness', 'Responsiveness', 0, 1, 0.01),
      { type: 'select', id: 'key', label: 'Key', options: [['auto', 'auto (hear/see)'], ...NOTE_NAMES.map((n, i) => [String(i), n])] },
      { type: 'select', id: 'mode', label: 'Mode', options: ['auto', ...Object.keys(MODES)] },
      { type: 'button', id: 'braam', label: 'BRAAAM  (space)' },
    ] },
    { section: 'LAYERS', items: LAYERS.map((k) => r('mix_' + k, k, 0, 2, 0.01)) },
    { section: 'DREAM', note: 'PaulStretch of the last 45 s of the room: random phases, tuned to the key.', items: [
      r('stretch', 'Stretch ×', 2, 60, 1), { type: 'select', id: 'dreamPitch', label: 'Pitch', options: [['0', '0'], ['-12', '−12'], ['-24', '−24'], ['12', '+12']] },
      r('tune', 'Pull into key', 0, 1, 0.01), { type: 'toggle', id: 'freeze', label: 'Freeze' },
    ] },
    { section: 'SPACE', items: [r('reverb', 'Reverb T60 (s)', 1, 16, 0.5), r('wet', 'Reverb level', 0, 1.6, 0.01)] },
    { section: 'CHLADNI PLATE', note: 'A pure sine drives the plate. Sweep it: the sand finds the nodal lines.', items: [
      { type: 'toggle', id: 'tone', label: 'Tone generator (T)' },
      r('toneLog', 'Frequency', 0, 1, 0.001, (v) => `${Math.round(toneHz(v))} Hz`),
      { type: 'select', id: 'plate', label: 'Plate', options: ['square', 'circle'] },
      r('chaos', 'Sand agitation', 0, 3, 0.01),
    ] },
    { section: 'VISUALS', items: [
      { type: 'select', id: 'scene', label: 'Scene', options: ['auto', ...SCENES] },
      r('trails', 'Trails', 0, 1.25, 0.01), r('warp', 'Warp', 0, 4, 0.01), r('bloom', 'Bloom', 0, 3, 0.01), r('glitch', 'Glitch', 0, 2, 0.01),
      { type: 'toggle', id: 'telemetry', label: 'Telemetry' },
    ] },
  ];
}

let verbTimer;
function onChange(id, v) {
  switch (id) {
    case 'mic': v ? enableMic() : disableMic(); break;
    case 'camera': v ? enableCamera() : C.stop(); break;
    case 'volume': E.ramp(E.master.gain, v, 0.2); break;
    case 'sensitivity': E.ramp(micGain.gain, v, 0.1); break;
    case 'atmos': applyAtmos(v); B.atmosT = 0; break;
    case 'family': if (!familyPool().includes(state.atmos)) { applyAtmos(familyPool()[0]); B.atmosT = 0; } break;
    case 'reverb': clearTimeout(verbTimer); verbTimer = setTimeout(() => E.setReverb(v), 250); break;
    case 'wet': E.ramp(E.verbOut.gain, v, 0.3); break;
    case 'braam': fireBraam(); break;
    case 'scene': if (v !== 'auto') B.scene = v; break;
    case 'key': if (v !== 'auto') { B.root = +v; B.keySrc = 'manual'; } B.chordT = 999; break;
    case 'mode': B.chordT = 999; break;
  }
}

addEventListener('keydown', (e) => {
  if (!E || e.target.tagName === 'SELECT' || e.metaKey || e.ctrlKey) return;
  const k = e.key.toLowerCase();
  const names = Object.keys(ATMOS);
  const cycle = (list, cur) => list[(list.indexOf(cur) + 1) % list.length];
  if (k === 'd') toggleDrawer();
  else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  else if (k === ' ') { e.preventDefault(); fireBraam(); }
  else if (k === 't') { drawer.set('tone', !state.tone); }
  else if (k >= '1' && k <= String(names.length)) { applyAtmos(names[+k - 1]); B.atmosT = 0; }
  else if (k === 'a') { applyAtmos(cycle(familyPool(), state.atmos)); B.atmosT = 0; }
  else if (k === 's') { const sc = cycle(SCENES, B.scene); drawer.set('scene', sc); B.scene = sc; }
  else if (k === 'escape') document.body.classList.remove('drawer-open');
});

function toggleDrawer() { document.body.classList.toggle('drawer-open'); }

// hide the cursor and the menu button when the mouse rests (it's meant to be left running)
let idleTimer;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 2500);
}
addEventListener('mousemove', wake);
addEventListener('pointerdown', wake);

$('#go').addEventListener('click', () => {
  state.mic = $('#useMic').checked;
  state.camera = $('#useCam').checked;
  state.family = document.querySelector('input[name=mood]:checked').value;
  state.atmos = familyPool()[0];
  wake();
  start().catch((err) => { console.error(err); $('#err').textContent = String(err); });
});
$('#drawerBtn').addEventListener('click', toggleDrawer);
