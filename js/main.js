import { Press } from './art/press.js';
import { Show } from './story/director.js';
import { NAMES } from './story/editions.js';
import { Ear } from './ear/ear.js';
import { buildDrawer } from './ui.js';

const $ = (id) => document.getElementById(id), body = document.body, canvas = $('page');
const app = (window.HALFTONE = { running: false });

const oops = (text) => { $('oops').textContent = text; $('oops').hidden = !text; };
const why = (e) => (e.name === 'NotAllowedError' ? 'The browser said no to the microphone. Allow it for this page and try again.' : e.name === 'NotFoundError' ? 'No microphone found. You can share a tab’s sound instead.' : e.message || String(e));

async function boot() {
  try { app.press = new Press(canvas); await app.press.ready(); } catch (e) { body.className = 'closed'; return oops(e.message); }
  app.show = new Show(app.press); app.show.cover = true; app.show.sleepPage(0); app.ear = new Ear((m) => app.show.hear(m)); app.drawer = buildDrawer(app); app.wake = wake; app.oops = oops;
  app.ear.onlost = () => app.drawer.sync(); body.classList.remove('loading'); let last = performance.now(), slow = 0, late = 0, seen = 0;
  const frame = (ms) => {
    requestAnimationFrame(frame); if (app.byHand) return; const gap = ms - last, dt = Math.min(0.1, gap / 1000); last = ms; app.press.resize(); app.show.sr = app.ear.ctx?.sampleRate ?? 48000; app.show.step(app.ear.now() ?? ms / 1000, dt);
    // Keep it smooth on slower machines by printing on a smaller sheet.
    const g = app.press.gpu; if (g > 14.5 && app.press.scale > 0.5) { if (++slow > 90) { app.press.scale *= 0.88; slow = 0; } } else if (g > 0 && g < 6 && app.press.scale < 1) { if (--slow < -400) { app.press.scale = Math.min(1, app.press.scale * 1.08); slow = 0; } } else slow = 0;
    // Some browsers will not say how busy the graphics card is. There, count late frames instead.
    if (!g && gap < 250) { seen++; if (gap > 23) late++; if (seen >= 120) { if (late > 50 && app.press.scale > 0.5) app.press.scale *= 0.85; seen = late = 0; } }
  };
  requestAnimationFrame(frame); addEventListener('resize', () => { app.press.resize(); if (app.show.cover) app.show.sleepPage(app.show.now); });
}

async function wake(kind, id) {
  oops(''); try { await (kind === 'tab' ? app.ear.tab() : app.ear.mic(id)); } catch (e) { oops(why(e)); app.drawer.sync(); return false; }
  body.classList.remove('closed'); if (app.show.cover) { app.show.cover = false; if (app.show.mode === 'sleep') app.show.sleepPage(app.show.now); } app.running = true; app.drawer.sync(); try { app.lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } return true;
}
document.addEventListener('visibilitychange', async () => { if (!document.hidden && app.running) try { app.lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } });

$('listen').onclick = () => wake('mic'); $('share').onclick = () => wake('tab'); if (!navigator.mediaDevices?.getDisplayMedia) $('share').hidden = true;

app.fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
app.save = (from = null) => { const c = from ?? canvas; if (!from) app.show.step(app.show.now, 0.001); c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `halftone-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); };

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName) && e.key !== 'Escape') return; const k = e.key.toLowerCase(), { show, drawer } = app; if (!show) return;
  if (k === 'd') drawer.toggle(); else if (k === 'escape') drawer.toggle(false); else if (k === 'f') app.fullscreen(); else if (k === 's') app.save(); else if (k === 'n' && show.mode === 'play' && !show.recap) show.newPage(); else if (k === 'e') drawer.edition(NAMES[(NAMES.indexOf(show.want ?? show.edition) + 1) % NAMES.length]); else if (k === '0') drawer.edition('auto'); else if (k >= '1' && k <= '8') drawer.edition(NAMES[+k - 1]);
});
let still; const stir = () => { body.classList.remove('idle'); clearTimeout(still); still = setTimeout(() => body.classList.add('idle'), 2200); }; for (const t of ['pointermove', 'pointerdown', 'keydown']) addEventListener(t, stir); stir();
boot();
