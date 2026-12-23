// The director. Reads the ear, decides what is on the page, and lands it on the beat.
import { Alien } from '../art/alien.js';
import { EDITIONS, blend } from './editions.js';
import { layout, open, random } from './layout.js';
import { guess, best } from './feel.js';
import { Longbox } from './longbox.js';
import { COMIC, tiles, quad, ALL } from './animations.js';
import { NAMES as WHO } from '../art/cast.js';
import { Ink } from '../art/worlds/ink.js';
import { Laser } from '../art/worlds/laser.js';
import { Chrome } from '../art/worlds/chrome.js';
import { Space } from '../art/worlds/space.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = 6.2832;
// The old page may lie under the new one only if both are the same print.
const press_ = (show) => show.now - show.press.turnAt > 0.05 && show.mode === 'play';
export const WORLDS = { ink: Ink, laser: Laser, chrome: Chrome, space: Space };
const ease = (x) => 1 - (1 - clamp(x)) ** 3, FACES = ['disc', 'burst', 'tunnel', 'krackle', 'plate'], SCENES = ['disc', 'burst', 'tunnel', 'sea', 'krackle', 'plates'];

export class Show {
  constructor(press, { sampleRate = 48000 } = {}) {
    this.press = press; this.sr = sampleRate; this.alien = new Alien(); this.box = new Longbox(); this.rnd = random(Math.floor(Math.random() * 1e6)); this.opts = { edition: 'auto', cast: 'both', pace: 1, flash: 1, dots: 1, ink: 1, slip: 1, lead: 0.05, theme: 'auto', who: 'alien', only: {}, paint: {} };
    this.theme = 'comic'; this.world = null; this.wall = null; this.hero = 'alien'; this.dropT = -99; this.worlds = Object.fromEntries(Object.entries(WORLDS).map(([k, W]) => [k, new W(press)]));
    this.f = { spec: new Float32Array(48), chroma: new Float32Array(12), energy: 0, bass: 0, mid: 0, high: 0, voice: 0, tension: 0, conf: 0, bpm: 100, silent: true, root: 0, feel: { heard: 0, four: 0 } };
    this.edition = 'mixtape'; this.look = this.dress('mixtape'); this.votes = {}; this.lastVote = 0; this.dressed = -99;
    this.beats = []; this.last = null; this.count = 0; this.q = 0; this.steady = false; this.kick = this.snare = this.hat = 0; this.hitT = { kick: -9, snare: -9, hat: -9 }; this.words = 0; this.sprites = []; this.drops = new Float32Array(16); this.dropK = 0;
    this.mode = 'sleep'; this.page = null; this.pageT = 0; this.pageBeat = 0; this.lock = 0; this.impactT = -9; this.recap = null; this.recapT = 0; this.wokeT = 0; this.fade = 0; this.fading = null; this.blinkT = -9; this.gaze = [0, 0]; this.gazeTo = [0, 0]; this.mouth = 0; this.joy = 0.3; this.calm = 1; this.mono = 0; this.e = 0; this.jolt = [0, 0]; this.keepAt = null; this.lastKeep = -99; this.used = []; this.tick = -1; this.turns = 0; this.held = 0; this.bassT = -99; this.strain = 0; this.issueT = 0; this.onpage = null; this.now = 0; this.lastTwos = 0;
    this.cover = false; this.alien.move(0, 1, 0.08, this.f.spec); press.pose(this.alien); this.sleepPage(0);
  }

  // ---- hearing
  hear(m) {
    switch (m.type) {
      case 'frame': this.f = m; this.strain = Math.max(m.tension, this.strain * 0.992); this.press.hear(m); this.press.remember(m.t, m.energy, m.bass, m.mid, m.high); this.box.listen(m); if (m.t - this.lastVote > 1) this.vote(m); break;
      case 'kick': case 'snare': case 'hat': this[m.type] = Math.max(this[m.type], m.v); this.hitT[m.type] = m.t; if (m.word) this.shout(m); break;
      case 'beat': this.beats.push(m); break;
      case 'drop': this.drop(m); break;
      case 'section': this.section = true; break;
      case 'chord': this.chord = m; break;
      case 'wake': this.wake(m.t); break;
      case 'hush': this.hush(m.t); break;
    }
  }
  vote(m) {
    this.lastVote = m.t; if (m.silent || m.feel.heard < 5) return;
    // With the drums out, every song looks like something else. Hold the last opinion, but not forever.
    if ((m.tension > 0.04 || m.t - this.bassT < 8) && ++this.held < 30) return; this.held = 0;
    const s = guess(m.feel, m.bpm || 100); for (const k in s) { const a = this.turns ? 0.15 : 0.4; this.votes[k] = Math.max(-6, (this.votes[k] ?? s[k]) * (1 - a) + s[k] * a); }
    if (this.opts.edition !== 'auto' || m.t - this.wokeT < 8.5) return; const b = best(this.votes), lead = this.votes[b] - this.votes[this.edition], first = this.turns === 0, sorry = this.turns < 3 && lead > 0.6 && m.t - this.dressed > 9;
    if (b !== this.edition && lead > 0.25 && (first || sorry || m.t - this.dressed > 25)) this.want = b;
  }
  dress(name) { const E = EDITIONS[name]; return blend(E, E, 0); }
  setEdition(name) { this.opts.edition = name; if (name !== 'auto') { this.want = name === this.edition ? null : name; this.hurry = true; } }

  wake(t) { if (this.opts.who === 'auto') this.cast(WHO[(WHO.indexOf(this.hero) + 1) % WHO.length]); this.wokeT = this.issueT = t; this.mode = 'play'; this.steady = false; this.fresh = true; if (this.recap && t - this.recapT < 2.4) this.leaveAt = this.recapT + 2.4; else this.begin(t); }
  begin() { if (this.recap) { this.press.turn(); this.recap = null; } this.leaveAt = null; this.newPage('hello'); if (this.world) { this.world.stale ??= 'song'; this.world.next(this); } }
  hush(t) {
    const long = t - this.wokeT > 25; this.mode = 'sleep'; this.steady = false; this.sprites = []; this.votes = {}; this.turns = 0; const page = long ? this.box.bind(this.inks, this.press.w / this.press.h) : (this.box.fresh(), null);
    if (this.world || this.opts.only.comic) { if (page) this.onpage?.(page); return this.sleepPage(this.now); } // these just calm down
    if (page) { this.press.turn(); this.recap = page; this.recapT = this.now; this.press.load(page); this.onpage?.(page); } else this.sleepPage(this.now);
  }
  sleepPage(now) { this.alien.want('sleep'); const A = COMIC[this.opts.only.comic]; if (A && !A.cast && !this.cover) return this.pageKind === 'solo' || this.solo(); this.pageKind = null; this.page = { asp: 1.6, panels: [this.panel([[0, 0], [1, 0], [1, 1], [0, 1]], { back: 'sea', cast: 'alien', cam: { at: 'hips', dist: 9.5, az: 0.22, el: 0.06, fov: 0.62, spin: 0.012, off: !this.cover ? [0, 1.0, 0] : this.press.w > this.press.h ? [-2.7, 0.55, 0] : [0, -0.5, 0], follow: 0.2 }, seed: 3 }, now - 1)] }; }

  // ---- shots
  roll(list) { const fresh = list.filter((x) => !this.used.includes(x)), pool = fresh.length ? fresh : list, x = pool[Math.floor(this.rnd() * pool.length)]; this.used.push(x); if (this.used.length > 4) this.used.shift(); return x; }
  near(list) { const own = list.filter((b) => this.look.backs.includes(b)); return this.roll(own.length > 1 ? own : list); }
  shot(kind, asp) {
    const r = this.rnd, s = r() < 0.5 ? -1 : 1, seed = 1 + Math.floor(r() * 90), key = [-0.65 * s, 0.7, 0.75], spin = (r() - 0.5) * 0.12;
    switch (kind) {
      case 'face': return { back: this.near(FACES), cast: 'alien', seed, key, out: r() < 0.35, cam: { at: 'head', dist: 3.5 + r() * 0.9, az: s * (0.12 + r() * 0.5), el: -0.12 + r() * 0.25, fov: 0.62, wide: 0.85, roll: s * r() * 0.12, spin, follow: 0.7 } };
      case 'bust': return { back: this.near(SCENES), cast: 'alien', seed, key, out: r() < 0.5, cam: { at: 'chest', dist: 6.6 + r(), az: s * r() * 0.6, el: -0.1 + r() * 0.2, fov: 0.62, wide: 0.8, roll: s * r() * 0.1, spin, off: [0, 0.35, 0] } };
      case 'body': return { back: this.near(SCENES), cast: 'alien', seed, key, out: r() < 0.5, cam: { at: 'body', dist: 11.6 + r(), az: s * r() * 0.55, el: 0.02 + r() * 0.08, fov: 0.6, wide: 0.62, roll: s * r() * 0.06, spin, off: [0, 0.35, 0] } };
      case 'low': return { back: this.near(['burst', 'krackle', 'tunnel', 'disc']), cast: 'alien', seed, key, out: true, cam: { at: 'chest', dist: 6.8, az: s * (0.25 + r() * 0.4), el: -0.46, fov: 0.8, wide: 0.75, roll: s * 0.12, spin, off: [0, 0.1, 0] } };
      case 'high': return { back: this.near(['plate', 'burst', 'tunnel']), cast: 'alien', seed, key, cam: { at: 'chest', dist: 8.2, az: s * 0.4, el: 0.95, fov: 0.7, wide: 0.8, roll: s * 0.2, spin } };
      case 'feet': return { back: this.near(['plates', 'burst', 'plate']), cast: 'alien', seed, key, cam: { at: 'zero', dist: 4.6, az: s * (0.4 + r() * 0.5), el: 0.13, fov: 0.6, wide: 1, off: [0, 0.75, 0], spin } };
      case 'crowd': return { back: this.near(['burst', 'krackle', 'disc', 'sea']), cast: 'crowd', seed, key, cam: { at: 'body', dist: 12.5 + r() * 2.5, az: s * r() * 0.3, el: 0.1 + r() * 0.12, fov: 0.72, wide: 1, roll: s * r() * 0.08, spin, off: [0, 0.9, 0] } };
      case 'blob': return { back: this.near(['plates', 'plate', 'burst', 'tunnel']), cast: 'blob', seed, key, cam: { at: 'zero', dist: 5.6, az: s * r(), el: 0.1, fov: 0.62, wide: 0.95, spin: 0.25 * s } };
      case 'knot': return { back: this.near(['plate', 'disc', 'krackle', 'burst']), cast: 'knot', seed, key, cam: { at: 'zero', dist: 6.2, az: s * r(), el: 0.35, fov: 0.62, wide: 0.95, spin: 0.35 * s } };
      default: return { back: kind, cast: 'none', seed };
    }
  }
  pick(alien, asp, n) {
    const r = this.rnd(), L = this.look, tall = asp < 0.75;
    if (alien) { if (tall) return this.shot(r < 0.55 ? 'body' : r < 0.8 ? 'face' : 'low', asp); return this.shot(r < 0.34 ? 'face' : r < 0.55 ? 'bust' : r < 0.72 ? 'body' : r < 0.86 ? 'low' : r < 0.94 ? 'high' : n > 2 ? 'feet' : 'face', asp); }
    if (r < 0.12) return this.shot('blob', asp); if (r < 0.24) return this.shot('knot', asp); const ok = L.backs.filter((b) => (asp > 1.1 || (b !== 'grin' && b !== 'sea' && b !== 'eye')) && !(this.opts.cast === 'waves' && (b === 'grin' || b === 'eye')) && !(b === 'disc' && n > 1)); return this.shot(this.roll(ok), asp);
  }
  panel(home, shot, born) { const w = home[1][0] - home[0][0], h = home[3][1] - home[0][1]; return { home, quad: home, shot, born, open: 1, tall: h > w * 0.7 }; }
  aspect(q) { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return ((Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys))) * (this.press.w / this.press.h); }

  newPage(kind) {
    if (this.opts.only.comic) return this.solo(kind);
    const { rnd, look, opts, now } = this, asp = this.press.w / this.press.h, e = this.e, c = look.cut * opts.pace, tense = kind === 'build'; let n = 1, bars = 2;
    if (kind === 'hello' || kind === 'drop') n = 1; else if (tense) n = Math.min(9, 3 + Math.floor(this.f.tension * 6)); else if (!this.steady) n = rnd() < 0.55 ? 1 : 2; else { const x = rnd() * 0.55 + e * 0.6 * clamp(c, 0.4, 1.3); n = x < 0.3 ? 1 : x < 0.48 ? 2 : x < 0.68 ? 3 : x < 0.86 ? 4 : 5; if (n === this.page?.panels.length && rnd() < 0.7) n = n > 2 ? n - 1 : n + 1; }
    const quads = layout(n, { seed: 1 + Math.floor(rnd() * 1e5), slant: 0.03 + 0.09 * e, asp, gutter: n === 1 ? 0.012 : 0.0075, slices: tense }); let lead = -1; if (opts.cast !== 'waves' && (n > 1 || opts.cast === 'alien' || rnd() < 0.62)) lead = n > 1 ? quads.map((q, i) => [this.aspect(q) > 0.5 ? (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) * (0.6 + rnd()) : 0, i]).sort((a, b) => b[0] - a[0])[0][1] : 0;
    const gap = tense && this.pageKind === 'build' ? 0 : this.steady ? (15 / (this.f.bpm || 100)) * (n > 4 ? 0.5 : 1) : 0.09;
    const seen = new Set(), once = (make) => { let s = make(); for (let i = 0; i < 7 && seen.has(s.back); i++) s = make(); seen.add(s.back); return s; };
    const under = this.page && !this.fading && kind !== 'drop' && press_(this) ? this.page.panels.filter((p) => p.born <= now).slice(-5) : [];
    this.page = { under, until: now + n * gap + 0.12, panels: quads.map((q, i) => { const a = this.aspect(q); let s; if (kind === 'hello') s = this.shot(opts.cast === 'waves' ? 'eye' : 'face', a); else if (kind === 'drop') s = opts.cast === 'waves' ? this.shot(rnd() < 0.5 ? 'tunnel' : 'burst', a) : this.shot(rnd() < 0.6 ? 'crowd' : rnd() < 0.5 ? 'low' : 'body', a); else if (tense) s = this.shot(opts.cast === 'waves' ? ['burst', 'plates', 'tunnel'][i % 3] : ['face', 'eye', 'burst', 'grin', 'tunnel'][(i + this.count) % 5], a); else { const alien = opts.cast === 'alien' || i === lead || (opts.cast === 'both' && n > 3 && rnd() < 0.28); s = once(() => this.pick(alien, a, n)); } const p = this.panel(q, s, now + i * gap); p.whole = kind === 'drop' || kind === 'hello'; return p; }) };
    if (kind === 'hello') Object.assign(this.page.panels[0].shot, { back: 'disc', out: false }), Object.assign(this.page.panels[0].shot.cam ?? {}, { az: 0.05, el: 0.02, roll: 0, dist: 3.9 });
    bars = tense ? 0.5 : n === 1 ? (e > 0.6 ? 1 : 2) : c * e > 0.75 ? 2 : 3; if (this.f.bpm > 125) bars *= 2; if (tense) bars = 0.5; this.pageT = now; this.pageBeat = this.count + Math.round((bars * 4) / clamp(opts.pace, 0.4, 2)); this.pageKind = kind; this.section = false;
  }
  // One animation and nothing else, all over the page. Again is the same thing with other dice.
  sole(key) { const A = COMIC[key], s = this.shot(A.cast ? this.roll(A.cast) : key); s.out = false; return s; }
  solo(kind = 'solo') { const A = COMIC[this.opts.only.comic]; this.fill(this.sole(this.opts.only.comic), kind); this.pageBeat = this.count + Math.round((A.cast ? (this.e > 0.6 ? 4 : 8) : 64) / clamp(this.opts.pace, 0.4, 2)); }
  fill(shot, kind, born = this.now) { const p = this.panel(quad(ALL), shot, born); p.whole = true; this.page = { under: [], until: this.now, panels: [p] }; this.pageT = this.now; this.pageBeat = this.count + 32; this.pageKind = kind; this.section = false; }
  reshoot(i) { const p = this.page.panels[i]; if (!p) return; const alien = p.shot.cast === 'alien' ? this.rnd() < 0.75 : this.rnd() < 0.18, a = this.aspect(p.home); const others = this.page.panels.filter((o) => o !== p).map((o) => o.shot.back); let s; for (let k = 0; k < 7 && (!s || others.includes(s.back)); k++) s = this.pick(this.opts.cast === 'alien' || (this.opts.cast === 'both' && alien), a, this.page.panels.length); this.page.panels[i] = this.panel(p.home, s, this.now - 1 / 14); }
  keepSoon(worth, wait) { if (this.keepAt && this.keepAt.worth > worth) return; this.keepAt = { t: this.now + wait, worth }; }

  drop(m) {
    if (this.mode !== 'play' || this.recap) return; const big = m.why === 'bass'; this.dropT = this.now; if (big) this.bassT = m.t;
    // A long noisy climb and then the bass slams back in, at dance speed: that is a rave, whatever came before.
    if (big && this.opts.edition === 'auto' && this.strain > 0.6 && this.f.feel.flat > 0.19 && this.f.bpm > 121 && this.f.bpm < 156 && this.edition !== 'overdrive') { this.edition = 'overdrive'; this.look = this.dress('overdrive'); this.dressed = this.now; this.turns++; this.want = null; this.votes = {}; this.onedition?.('overdrive'); }
    if (this.look.flash > 0) this.impactT = this.now; this.lock = this.count + (big ? 8 : 4); this.newPage('drop'); this.pageBeat = this.lock; this.hyped = big; this.blinkT = -9; this.gazeTo = [0, 0]; this.jolt = [this.rnd() < 0.5 ? -1 : 1, 1];
    if (this.look.flash > 0) this.sprites = [{ at: [(this.rnd() - 0.5) * 0.5, -0.42, 0.52, 0.52], spin: (this.rnd() - 0.5) * 0.3, born: this.now + 0.2, life: 1.5, seed: this.rnd() * 99, word: this.lastWord ?? [0x2d3, 0xa1c, 0x95], v: 1 }]; this.keepSoon(1.2, 0.6); if (this.world && !this.wall) this.world.drop(this, big);
  }
  shout(m) {
    this.lastWord = m.word; if (this.sprites.length > 9 || this.now - m.t > 1) return; const n = this.now; if (this.mode !== 'play' || !this.steady || this.look.flash <= 0 || this.e < 0.35) return;
    if (m.type === 'snare' && (this.edition === 'xerox' || this.edition === 'mixtape' || this.edition === 'overdrive') && this.rnd() < 0.22 * m.v) this.sprites.push({ at: [(this.rnd() - 0.5) * 1.7, (this.rnd() - 0.5) * 1.6, 0.2 + 0.2 * this.rnd(), 0.2 + 0.2 * this.rnd()], spin: this.rnd() * TAU, born: n, life: 1.6, seed: this.rnd() * 99, tint: Math.floor(this.rnd() * 3), v: 1 });
    if (m.v < 0.55 || n - this.words < 2.1 / clamp(this.look.cut * this.opts.pace, 0.5, 2) || this.rnd() > 0.55) return; this.words = n; const side = this.rnd() < 0.5 ? -1 : 1, z = 0.2 + 0.13 * m.v;
    this.sprites.push({ at: [side * (0.42 + 0.3 * this.rnd()), (this.rnd() < 0.5 ? -1 : 1) * (0.35 + 0.28 * this.rnd()), z, z], spin: side * (this.rnd() - 0.35) * 0.45, born: n, life: 0.85, seed: this.rnd() * 99, word: m.word, v: m.v });
  }

  onBeat(bar) {
    const { opts, look } = this; if (this.mode !== 'play' || this.recap) return; if (this.count % 2 === 0) this.gazeTo = this.rnd() < 0.4 ? [0, 0] : [(this.rnd() - 0.5) * 1.6, (this.rnd() - 0.5) * 0.8]; if (this.rnd() < 0.2) this.blinkT = this.now;
    this.jolt = [-this.jolt[0] || 1, this.rnd() - 0.5]; if (!this.steady) return; if (this.world && !this.wall) this.world.onBeat(this, bar);
    const only = COMIC[this.opts.only.comic]; if (only && !only.cast) { if (this.want && (bar === 0 || this.hurry)) this.change(); else if (this.count >= this.pageBeat && bar === 0) this.newPage(); return; }
    const tense = this.f.tension > 0.32 && this.count > this.lock;
    if (this.want && (bar === 0 || this.hurry)) return this.change(); if (tense) { if (this.count % 2 === 0) this.newPage('build'); return; }
    if (this.pageKind === 'build' && this.f.tension < 0.2 && bar === 0) return this.newPage(); if (this.count >= this.pageBeat && (bar === 0 || this.count >= this.pageBeat + 4)) return this.newPage(); if (this.section && bar === 0 && this.count > this.lock) { this.keepSoon(0.8, 0.5); return this.newPage(); }
    const n = this.page.panels.length; if (n > 1 && this.count > this.lock && this.now - this.pageT > 0.6 && this.rnd() < clamp(look.cut * opts.pace * (0.35 + 0.6 * this.e), 0, 0.95)) this.reshoot((bar + Math.floor(this.count / 4)) % n);
  }
  change() { this.hurry = false; if (!this.want) return; if (!this.world) this.press.turn(); this.edition = this.want; this.want = null; this.look = this.dress(this.edition); this.dressed = this.now; this.turns++; this.onedition?.(this.edition); if (this.mode === 'play') this.newPage(); this.onchoice?.(); }

  // ---- themes. The comic is the show's own; every other one is a World that listens to the same show.
  get inks() { return this.world ? this.world.D.palettes[this.world.palette] : this.look; }
  // Left to itself it stays a comic, except for calm music without drums, which belongs to the ink.
  home() { const t = this.opts.theme; return this.cover ? 'comic' : t !== 'auto' ? t : this.edition === 'engraving' && this.opts.edition === 'auto' ? 'ink' : 'comic'; }
  setTheme(id) { this.opts.theme = id; }
  load(id) { const w = this.worlds[id]; return (w.loading ??= w.build().catch((e) => { console.warn(`The ${id} theme does not work here.`, e); if (this.opts.theme === id) this.opts.theme = 'comic'; w.broken = true; this.onchoice?.(); })); }
  travel(beat) {
    const to = this.home(); if (to === this.theme) return void (this.asked = null); const w = this.worlds[to]; if (w && !w.ready) return void (w.broken || this.load(to));
    this.asked ??= this.now; if (this.steady && !beat && this.now - this.asked < 0.7) return; this.asked = null; const old = this.world;
    this.press.turn(); this.recap = null; this.theme = to; this.world = w ?? null; old?.free(); this.fading = null; this.fade = 0; this.swapped = false; if (w) { this.sprites = []; w.next(this, 'cut'); } else if (this.mode === 'play') this.newPage(); else this.sleepPage(this.now); if (this.wall) this.hang(); this.onchoice?.();
  }
  // The one thing that should play in this theme, or null for all of them.
  animations(theme = this.home()) { return theme === 'comic' ? COMIC : WORLDS[theme].scenes; }
  hold(key, theme = this.home()) { if (key) this.opts.only[theme] = key; else delete this.opts.only[theme]; if (theme === this.theme) this.again(); }
  again() { if (this.recap || this.cover) return; if (this.world) this.world.next(this); else if (this.mode === 'play' || this.opts.only.comic) this.newPage(); else this.sleepPage(this.now); }
  paint(i, theme = this.home()) { if (i === null) delete this.opts.paint[theme]; else this.opts.paint[theme] = i; const w = this.worlds[theme]; if (w === this.world) { if (i === null) w.stale = 'song'; w.dissolve(this.now); w.dress(this); } }
  setWho(name) { this.opts.who = name; if (name !== 'auto') this.cast(name, true); }
  cast(name, bow) { this.casting = name; return this.press.enter(name, this.alien, () => this.casting === name).then((ok) => { if (!ok) return; this.hero = name; this.onchoice?.(); if (!bow || this.recap || this.wall || this.cover) return; if (this.world) { if (!this.opts.only[this.theme]) this.world.next(this, null, this.world.D.star); } else if (this.mode === 'play' && !this.opts.only.comic) this.newPage('hello'); }).catch((e) => console.warn(e)); }

  // ---- the wall: every animation of this theme at the same time, each in its own panel.
  openWall(area) { this.wall = { area, born: this.now }; this.hang(); }
  closeWall() { this.wall = null; this.onwall?.(null); }
  hang() {
    const W = this.wall, list = Object.entries(this.animations(this.theme)), rects = tiles(list.length, W.area, this.press.w / this.press.h); W.born = this.now; W.pick = null;
    W.tiles = list.map(([key, A], i) => { const t = { key, name: A.name, rect: rects[i] }; if (this.world) { const now = this.world.scene; t.scene = now?.key === key ? now : this.world.make(key, this); if (t.scene !== now) this.world.enter?.(t.scene, this); } else { t.shot = key === 'dancer' ? { ...this.shot('bust'), out: false, back: 'disc' } : this.sole(key); if (A.cast) Object.assign(t.shot.cam, key === 'crowd' ? { dist: 9.5, roll: 0 } : { dist: 6.2, roll: 0, az: 0.2 }); } return t; }); this.onwall?.(W.tiles);
  }
  choose(i) { const W = this.wall; if (!W?.tiles[i] || W.pick) return; W.pick = { i, t: this.now }; this.opts.only[this.theme] = W.tiles[i].key; this.onwall?.(null); }
  // Where every tile is right now. The chosen one grows until it is the page.
  hung() {
    const W = this.wall, { now } = this, k = W.pick ? ease((now - W.pick.t) / 0.42) : 0; const all = W.tiles.map((t, i) => { const [x, y, w, h] = t.rect, s = ease((now - W.born - i * 0.014) / 0.24), chosen = W.pick?.i === i; return { ...t, chosen, rect: chosen ? t.rect.map((v, j) => v + (ALL[j] - v) * k) : [x + (w * (1 - s)) / 2, y + (h * (1 - s)) / 2, w * s, h * s] }; }).filter((t) => t.rect[2] > 0.004).sort((a, b) => a.chosen - b.chosen);
    if (k >= 1) { const t = W.tiles[W.pick.i]; this.wall = null; if (this.world) this.world.put(t.scene, this); else { this.fill(t.shot, 'solo', W.born); this.sprites = []; } } return all;
  }

  // The cover runs on the page's clock, the show on the ear's. Forget every moment that is suddenly in the future.
  rewind(now) { this.press.turnAt = this.impactT = this.blinkT = -9; this.dressed = this.lastKeep = this.bassT = this.dropT = -99; this.lastTwos = this.pageT = this.recapT = now; this.lastVote = this.words = this.inkT = 0; this.sprites = []; this.keepAt = null; this.fading = null; this.swapped = false; this.fade = 0; for (const p of this.page.panels) p.born = now - 1; }

  // ---- one frame. `now` is the ear's clock.
  step(now, dt) {
    if (Math.abs(now - this.now) > 0.9 && now < this.now) this.rewind(now); const { f, press, opts } = this; this.now = now; const ahead = now + opts.lead; dt = clamp(dt, 0, 0.1);
    const steady = !f.silent && f.conf > (this.steady ? 0.2 : 0.32) && f.bpm > 0; if (steady && !this.steady) this.fresh = true; this.steady = steady;
    let beat = false; while (this.beats.length && this.beats[0].t <= ahead) { this.last = this.beats.shift(); if (!this.steady || ahead - this.last.t > 1.5) continue; let k = this.count + 1; const off = (((this.last.bar - k) % 4) + 4) % 4; if (off && (this.fresh || this.last.bar === 0)) k += off; this.fresh = false; this.count = k; beat = true; this.onBeat(((k % 4) + 4) % 4); }
    if (this.steady && this.last) { const p = 60 / f.bpm; this.q = this.count + clamp((ahead - this.last.t) / p, 0, 0.999); }
    else { const was = Math.floor(this.q); this.q += dt * (this.mode === 'sleep' ? 0.5 : 0.9 + 0.7 * this.e); if (Math.floor(this.q) !== was) { this.count = Math.floor(this.q); this.onBeat(this.count % 4); } }
    this.travel(beat); const world = this.world, phase = this.q - Math.floor(this.q);

    this.e += (f.energy - this.e) * (1 - Math.exp(-dt * 2.2)); const fall = (k, s) => (this[k] *= Math.exp(-dt / s)); fall('kick', 0.13); fall('snare', 0.12); fall('hat', 0.06);
    const pulse = this.steady ? clamp((f.feel.four - 0.55) * 2.5) * clamp((f.conf - 0.4) * 2.5) * Math.exp((-phase * 60) / f.bpm / 0.12) * (f.tension > 0.25 ? 0.2 : 0.85) : 0, kick = Math.max(this.kick, pulse);
    this.mouth += (clamp(f.voice * 1.15 - 0.08) * (0.25 + 0.75 * this.e) - this.mouth) * 0.5; this.joy += (clamp(this.e * 1.2 - 0.15 + (this.count < this.lock ? 0.6 : 0)) - this.joy) * 0.08; this.calm += ((f.silent ? 1 : 0.15) - this.calm) * 0.05; for (let i = 0; i < 2; i++) this.gaze[i] += (this.gazeTo[i] - this.gaze[i]) * 0.25;

    // Without a beat to cut on, pages change slowly, through a wash of paper.
    if (this.leaveAt && now > this.leaveAt) this.begin(now);
    if (this.recap && this.mode === 'sleep' && now - this.recapT > 14) { press.turn(); this.recap = null; this.sleepPage(now); }
    const still_ = opts.only.comic && !COMIC[opts.only.comic].cast;
    if (this.want && now - this.pageT > 2 && !this.steady && this.mode === 'play' && (world || (opts.theme === 'auto' && this.want === 'engraving' && this.worlds.ink.ready))) this.change();
    if (world) { if (!this.wall && !this.steady && this.mode === 'play' && now > world.leave) world.next(this); world.hearNotes(this); }
    else if (this.mode === 'play' && !this.steady && !this.recap && !this.fading && ((!still_ && now - this.pageT > 13 / clamp(opts.pace, 0.5, 2)) || (!still_ && this.section && now - this.pageT > 7) || (this.want && now - this.pageT > 2))) this.fading = now;
    if (this.want && this.hurry && (this.mode === 'sleep' || this.recap)) { if (this.recap) this.recap = null; this.change(); this.sleepPage(now); }
    if (this.fading) { const a = now - this.fading; if (a < 0.7) this.fade = a / 0.7; else { if (!this.swapped) { this.swapped = true; if (this.want) this.change(); else this.newPage(); this.page.panels.forEach((p) => (p.born = now - 1)); } this.fade = 1 - (a - 0.7) / 1; if (this.fade <= 0) { this.fade = 0; this.fading = null; this.swapped = false; } } if (this.steady && !this.swapped) { this.fading = null; this.fade = 0; } }

    // Characters move on twos, locked to the beat so that poses land on it.
    const per = this.steady ? [12, 8, 6, 4].reduce((a, b) => (Math.abs(b - 720 / f.bpm) < Math.abs(a - 720 / f.bpm) ? b : a)) : 12, tick = Math.floor(this.q * per);
    if (world) { const D = world.D.dance; this.alien.want(this.mode === 'sleep' ? 'sleep' : !this.steady ? 'conduct' : this.count < this.lock && this.hyped && world.D.flash >= 1 ? 'jump' : D[Math.floor(this.count / 32) % D.length]); this.alien.move(this.q, clamp(0.35 + this.e * 0.85), clamp(dt, 0.004, 0.1), f.spec); press.pose(this.alien); this.tick = tick; this.lastTwos = now; }
    else if (tick !== this.tick) { this.tick = tick; const D = this.look.dance, name = this.mode === 'sleep' ? 'sleep' : !this.steady ? 'conduct' : this.count < this.lock && this.hyped ? 'jump' : f.tension > 0.35 ? 'robot' : D[Math.floor(this.count / 32) % D.length]; this.alien.want(name); this.alien.move(this.q, clamp(0.35 + this.e * 0.85), clamp(now - this.lastTwos, 0.02, 0.15), f.spec); this.lastTwos = now; press.pose(this.alien); }

    const tens = clamp(f.tension), look = this.look, u = now - this.impactT, two = Math.floor(u * 13), impact = opts.flash > 0 && look.flash > 0 && u >= 0 && two < 4 ? [1, 2, 1, 3][two] : 0; this.mono += ((this.mode === 'play' ? clamp((tens - 0.25) * 1.5) : 0) - this.mono) * 0.15;
    if (this.page.under?.length && now > this.page.until) this.page.under = [];
    for (const p of this.page.panels) { const age = now - p.born; p.open = age < 0 ? 0 : 1; p.quad = age < 0 || p.whole ? p.home : open(p.home, this.steady ? age : 9, p.tall); }
    this.sprites = this.sprites.filter((s) => now - s.born < s.life); for (const s of this.sprites) s.age = now - s.born;
    const N = f.chroma, d = this.drops; if ((!this.steady || this.wall || opts.only.comic === 'wash') && !f.silent && f.flux > 0.35 && now - (this.inkT ?? 0) > 0.12) { this.inkT = now; this.dropK = (this.dropK + 1) % 4; const a = (f.root / 12) * TAU + this.rnd() * 0.7, r = 0.12 + 0.3 * this.rnd(); d.set([0.5 + Math.cos(a) * r, 0.52 + Math.sin(a) * r * 0.8, 0.5 + 1.3 * f.flux * (0.4 + this.e), Math.floor(this.rnd() * 2.99)], this.dropK * 4); } for (let i = 0; i < 4; i++) d[i * 4 + 2] *= Math.exp(-dt * 2.6);
    const blink = this.mode === 'sleep' ? 1 : now - this.wokeT < 0.5 && now >= this.wokeT ? [1, 0.55, 0.9, 0.3, 0][Math.min(4, Math.floor((now - this.wokeT) * 10))] : now - this.blinkT < 0.17 ? 1 : 0, sl = look.slip * opts.slip * (1 + 2.2 * kick * look.flash + 2 * tens), dir = this.count * 2.4, shake = (tens * 0.006 + this.snare * 0.0016) * look.flash;
    const calmly = this.recap ? 0.95 : this.mode === 'sleep' ? 0.75 : 1; this.dim = (this.dim ?? 0) + (calmly - (this.dim ?? 0)) * 0.04; const T8 = Math.floor(now * 9), j = random(T8 + 5);
    const s = {
      time: now, dt, twos: Math.floor(now * 12) / 12, beat: this.q, kick: kick * (0.4 + 0.6 * this.e), snare: this.snare, hat: this.hat, bass: f.bass, mid: f.mid, high: f.high, energy: this.e, voice: f.voice * (0.3 + 0.7 * this.e), tension: tens, chroma: N, blink, gaze: this.gaze, mouth: this.mouth, joy: this.joy, third: this.mode === 'sleep' ? 0 : clamp(Math.max(kick, Math.exp(-phase * 3.2) * (this.steady ? 0.9 : 0.3))), drops: d,
      page: this.page.under?.length ? { panels: [...this.page.under, ...this.page.panels] } : this.page, look, sprites: this.sprites.filter((s) => s.age >= 0).slice(-7), slip: [Math.cos(dir) * sl, Math.sin(dir) * sl * 0.7], boil: T8 % 97, mono: this.mono, impact, fade: this.fade * 0.96, glow: 1, zoom: 1.006 + 0.011 * kick * look.flash * this.e + (impact ? 0.03 : 0), tilt: (0.0035 * this.jolt[0] * kick + tens * 0.004 * (j() - 0.5)) * look.flash, shove: [shake * (j() - 0.5) * 2, shake * (j() - 0.5) * 2], split: (0.0007 + 0.0035 * kick * this.e * look.flash + (impact ? 0.006 : 0)) * opts.slip, dim: this.dim, dotSize: opts.dots, lineSize: opts.ink, calm: this.calm, tau: this.sr / (440 * 2 ** ((f.root - 9) / 12)) / 4, recap: this.recap ? 1 : 0,
    }; if (world || this.wall) this.stage(s); else press.render(s);
    if (this.mode === 'play' && now - this.issueT > 240 && this.box.shots.length > 4) { this.issueT = now; const page = this.box.bind(this.inks, press.w / press.h); if (page) this.onpage?.(page); }
    if (this.mode === 'play' && !this.recap && !this.keepAt && now - this.lastKeep > 6.5 && now - this.wokeT > 5) this.keepSoon(0.4 + 0.4 * this.e, 0);
    // Only photograph a page that has finished landing, with its eyes open.
    const still = !blink && !this.fade && now - press.turnAt > 1.6 && this.page.panels.every((p) => now - p.born > 0.24); if (this.keepAt && now > this.keepAt.t + 5) this.keepAt = null;
    if (this.keepAt && now > this.keepAt.t && (world ? now - world.scene.born > 1.2 && now - press.turnAt > 1.6 : still && !impact) && !this.wall && !this.recap && this.mode === 'play') { this.box.keep(press.canvas, this.keepAt.worth); this.lastKeep = now; this.keepAt = null; }
  }
  // Everything that is not the comic's own page: other themes, and the wall.
  stage(s) {
    const { world, press } = this, born = this.wall?.born, hung = this.wall && this.hung(); if (hung) Object.assign(s, { zoom: 1, tilt: 0, shove: [0, 0], split: 0.0006, dim: 1, impact: 0, fade: 0, mono: 0, recap: 0, sprites: [] });
    const fine = hung ? 0.42 + 0.58 * Math.max(...hung.map((t) => (t.chosen ? t.rect[3] : 0))) ** 2 : 1; // small panels want a finer pen
    if (!world) return press.render({ ...s, lineSize: s.lineSize * fine, dotSize: s.dotSize * (0.4 + 0.6 * fine), page: { panels: hung.map((t) => this.panel(quad(t.rect), t.shot, born)) } });
    const k = world.D.flash * this.opts.flash; Object.assign(s, { dropT: this.dropT, flash: k, dance: 1 }, hung ? null : { zoom: 1 + 0.012 * s.kick * s.energy * k, tilt: 0, shove: s.shove.map((v) => v * k * 0.6), split: 0.0022 * s.kick * s.energy * k * this.opts.slip, impact: 0, fade: 0 }); world.render(s, this, hung || undefined);
  }
}
