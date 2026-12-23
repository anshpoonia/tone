// The sidebar: the only place with words in it.
import { EDITIONS } from './story/editions.js';
import { best } from './story/feel.js';
import { CAST } from './art/cast.js';
import { el } from './controls.js';
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;

export function buildDrawer(app) {
  const { show, controls } = app, box = document.getElementById('drawer'), handle = document.getElementById('handle'), o = show.opts;
  const section = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), ...kids);
  const slider = (label, key, min, max, map = (v) => v, un = (v) => v) => { const i = el('input', { type: 'range', min, max, step: (max - min) / 100, value: un(o[key]) }); const paint = () => i.style.setProperty('--at', `${((i.value - min) / (max - min)) * 100}%`); i.oninput = () => { o[key] = map(+i.value); paint(); }; paint(); return el('label', { className: 'row' }, el('span', { textContent: label }), i); };

  // Listening
  const meter = el('canvas', { width: 560, height: 120, className: 'meter' }), mic = el('button', { textContent: 'Microphone', onclick: () => app.wake('mic', pick.value || undefined) }), tab = el('button', { textContent: 'A browser tab', onclick: () => app.wake('tab') }), pick = el('select', { ariaLabel: 'Which microphone', onchange: () => app.wake('mic', pick.value) }), feels = el('p', { className: 'feels' });
  if (!navigator.mediaDevices?.getDisplayMedia) tab.hidden = true;
  // What is on the page
  const casts = [['both', 'Everything'], ['alien', 'Characters'], ['waves', 'Only the sound']].map(([k, t]) => { const b = el('button', { textContent: t }); b.dataset.k = k; b.onclick = () => { o.cast = k; casts.forEach((c) => c.setAttribute('aria-pressed', c === b)); if (show.mode === 'play' && !show.recap) show.newPage(); }; b.setAttribute('aria-pressed', k === o.cast); return b; });
  const flash = el('input', { type: 'checkbox', checked: true, onchange: () => (o.flash = flash.checked ? 1 : 0) });
  // Pages of tonight's songs
  const shelf = el('div', { className: 'shelf' }), none = el('p', { className: 'hint', textContent: 'When a song ends, the page it drew lands here.' });
  show.onpage = (c) => { none.hidden = true; const t = el('canvas', { width: 280, height: Math.round((280 * c.height) / c.width) }); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); shelf.prepend(el('button', { className: 'issue', title: 'Save this page', ariaLabel: 'Save this page as a picture', onclick: () => app.save(c) }, t)); while (shelf.children.length > 16) shelf.lastChild.remove(); };

  box.append(
    el('header', {}, el('b', { className: 'logo', textContent: 'Halftone' })),
    section('Listen to', el('div', { className: 'seg' }, mic, tab), pick, meter, feels),
    section('Theme', controls.row('theme'), el('button', { className: 'big', onclick: () => app.wall.toggle(true) }, el('kbd', { textContent: 'Space' }), 'Pick an animation')),
    section('Character', controls.row('who')),
    section('Style', controls.row('style')),
    section('On the page', el('div', { className: 'seg comic-only' }, ...casts), slider('Cuts', 'pace', 0.2, 2), el('div', { className: 'comic-only' }, slider('Ink', 'ink', 0.5, 2), slider('Dots', 'dots', 0.6, 2), slider('Misprint', 'slip', 0, 2.5)), slider('Early / late', 'lead', -0.15, 0.25, (v) => 0.1 - v, (v) => 0.1 - v), el('label', { className: 'row' }, el('span', { textContent: 'Flashes on the drop' }), flash)),
    section('Tonight’s issues', none, shelf),
    section('Keys', el('dl', { className: 'keys' }, ...[['Space', 'all animations at once'], ['T', 'next theme'], ['A', 'next animation, and only that'], ['C', 'next character'], ['E', 'next style'], ['N', 'same again, but different'], ['F', 'full screen'], ['S', 'save the picture'], ['D', 'this panel']].flatMap(([k, t]) => [el('dt', { textContent: k }), el('dd', { textContent: t })])), el('p', { className: 'hint', textContent: 'Hold T, A, C or E and press a number to pick one. 0 lets the music decide. A number alone picks a style.' })),
  ); controls.onchange(() => document.body.classList.toggle('not-comic', show.home() !== 'comic'));

  const g = meter.getContext('2d'); let raf = 0, line = '';
  const draw = () => {
    raf = requestAnimationFrame(draw); const f = show.f, W = meter.width, H = meter.height, c = show.inks.colors.map(css); g.clearRect(0, 0, W, H); const n = 24, w = W / n;
    for (let i = 0; i < n; i++) { const v = f.silent ? 0.02 : (f.spec[i * 2] + f.spec[i * 2 + 1]) / 2, h = 6 + v * (H - 14); g.fillStyle = '#120a1c'; g.fillRect(i * w + 5, H - h + 1, w - 6, h); g.fillStyle = i % 3 === 0 ? c[4] : i % 3 === 1 ? c[5] : c[6]; g.fillRect(i * w + 2, H - h - 2, w - 6, h - 2); }
    const text = !app.ear.kind ? 'Not listening.' : f.silent ? `Quiet. ${show.hero === 'alien' ? 'The alien' : CAST[show.hero].name} is asleep.` : show.steady ? `Nodding along at ${Math.round(f.bpm)}. Feels like ${EDITIONS[o.edition === 'auto' || !Object.keys(show.votes).length ? show.edition : best(show.votes)].note}.` : 'No steady beat, so it drifts.'; if (text !== line) feels.textContent = line = text;
  };
  const sync = async () => { mic.setAttribute('aria-pressed', app.ear.kind === 'mic'); tab.setAttribute('aria-pressed', app.ear.kind === 'tab'); const d = await app.ear.devices(); pick.hidden = d.length < 2; pick.replaceChildren(...d.map((x) => el('option', { value: x.deviceId, textContent: x.label, selected: x.deviceId === app.ear.device }))); };
  const toggle = (on = !document.body.classList.contains('open')) => { document.body.classList.toggle('open', on); handle.setAttribute('aria-expanded', on); box.inert = !on; cancelAnimationFrame(raf); if (on) draw(); };
  handle.onclick = () => toggle(); document.getElementById('page').addEventListener('click', () => toggle(false)); toggle(false); sync(); return { toggle, sync };
}
