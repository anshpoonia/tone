// Everything that can be chosen, in one place. The keys, the wall and the sidebar all ask here.
// One grammar: a letter means the next one, a letter with a number means that one, a letter with 0 means let it decide.
import { EDITIONS, NAMES, MORE } from './story/editions.js';
import { CAST } from './art/cast.js';
import { WORLDS } from './story/director.js';

const STYLES = [...NAMES, ...MORE], css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const letter = (k) => k.toLowerCase();

export function buildControls(app) {
  const { show } = app, hear = new Set(), themes = [{ id: 'comic', name: 'Comic', note: 'everything' }, ...Object.values(WORLDS).map((W) => ({ id: W.id, name: W.title, note: W.note }))];
  const kinds = {
    theme: { key: 'T', title: 'Theme', free: 'Follow the music', list: () => themes, now: () => show.opts.theme, at: () => show.home(), set: (v) => show.setTheme(v ?? 'auto') },
    anim: { key: 'A', title: 'Animation', free: 'Mix them all', list: () => Object.entries(show.animations()).map(([id, a]) => ({ id, name: a.name })), now: () => show.opts.only[show.home()] ?? 'auto', at: () => show.world?.scene?.key, set: (v) => { if (v && show.wall && show.theme === show.home()) return show.choose(show.wall.tiles.findIndex((t) => t.key === v)); show.hold(v); if (show.wall) show.closeWall(); } },
    who: { key: 'C', title: 'Character', free: 'Take turns', list: () => Object.entries(CAST).map(([id, c]) => ({ id, name: c.name })), now: () => show.opts.who, at: () => show.casting ?? show.hero, set: (v) => show.setWho(v ?? 'auto') },
    style: { key: 'E', title: 'Style', free: 'Follow the music', comic: () => show.home() === 'comic', list() { return this.comic() ? STYLES.map((id) => ({ id, name: EDITIONS[id].name, note: EDITIONS[id].note, colors: EDITIONS[id].colors })) : WORLDS[show.home()].palettes.map((p, id) => ({ id, name: p.name, colors: p.colors })); }, now() { return this.comic() ? show.opts.edition : show.opts.paint[show.home()] ?? 'auto'; }, at() { return this.comic() ? show.want ?? show.edition : show.worlds[show.home()].palette; }, set(v) { this.comic() ? show.setEdition(v ?? 'auto') : show.paint(v); } },
  };
  const tell = () => hear.forEach((f) => f()), set = (kind, id) => { kinds[kind].set(id); tell(); };
  show.onchoice = tell;
  return {
    kinds, set, tell, onchange: (f) => (hear.add(f), f()),
    next(kind) { const K = kinds[kind], L = K.list(), i = L.findIndex((x) => x.id === (K.now() === 'auto' ? K.at() : K.now())); set(kind, L[(i + 1) % L.length].id); },
    number(kind, n) { if (n === 0) return set(kind, null); const x = kinds[kind].list()[n - 1]; if (x) set(kind, x.id); },
    // One button for one choice. `n` is its number key, if it has one.
    chip(kind, item, n) {
      const K = kinds[kind], id = item?.id ?? 'auto', b = el('button', { className: `chip ${kind}`, title: item?.note ?? '' }); b.dataset.id = id; if (kind === 'theme') b.classList.add(`t-${id}`);
      if (item?.colors) { const c = item.colors.map(css); b.style.cssText = `--a:${c[4]};--b:${c[5]};--c:${c[3]};--p:${c[1]}`; } if (n !== undefined && n < 10) b.append(el('kbd', { textContent: n })); b.append(el('span', { textContent: item ? item.name : K.free })); b.onclick = () => set(kind, item ? item.id : null); return b;
    },
    // A row of them that keeps itself up to date.
    row(kind, { numbers = false, free = true } = {}) {
      const K = kinds[kind], box = el('div', { className: `chips ${kind}s`, role: 'group', ariaLabel: K.title }); let was = null;
      hear.add(() => { const L = K.list(), sig = L.map((x) => x.id + x.name).join(); if (sig !== was) { was = sig; box.replaceChildren(...(free ? [this.chip(kind, null, numbers ? 0 : undefined)] : []), ...L.map((x, i) => this.chip(kind, x, numbers ? i + 1 : undefined))); } const now = String(K.now()), at = String(K.at()); for (const b of box.children) { b.setAttribute('aria-pressed', b.dataset.id === now); b.classList.toggle('here', now === 'auto' && b.dataset.id === at); } }); return box;
    },
  };
}

// Letters are held or tapped. A tap is "next". Held for a moment, the choices appear with their numbers.
export function buildKeys(app) {
  const { controls, show } = app, kinds = Object.fromEntries(Object.entries(controls.kinds).map(([k, v]) => [letter(v.key), k])), strip = document.getElementById('strip'), rows = {}; let held = null, after = null;
  for (const k of Object.keys(controls.kinds)) strip.append((rows[k] = el('div', { className: 'pack', hidden: true }, el('h2', { textContent: controls.kinds[k].title }), controls.row(k, { numbers: true })))); controls.tell();
  const reveal = (kind) => { controls.tell(); for (const k in rows) rows[k].hidden = k !== kind; strip.classList.toggle('on', !!kind); }, drop = () => { clearTimeout(held?.timer); held = null; reveal(null); };
  // Shift and a number mean the second row of styles. Some keyboards need Shift to type a number at all, so look at both.
  const digit = (e) => (/^[0-9]$/.test(e.key) ? [+e.key, 0] : /^Digit[0-9]$/.test(e.code) ? [+e.code[5], e.shiftKey ? 8 : 0] : null);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (/INPUT|SELECT/.test(e.target.tagName) && e.key !== 'Escape' && e.target.type !== 'range' && e.target.type !== 'checkbox')) return; const k = letter(e.key), d = digit(e), covered = document.body.classList.contains('closed');
    if (d) { const [n, more] = d, kind = held?.kind ?? (after && performance.now() < after.until ? after.kind : null); if (e.repeat) return; if (kind) { if (held) held.used = true; after = null; controls.number(kind, n); } else if (show.wall && !more) n ? show.choose(n - 1) : controls.set('anim', null); else if (n === 0) controls.number('style', 0); else if (n <= 8) controls.number('style', n + more); if (!show.wall) controls.tell(); return; }
    if (kinds[k]) { if (e.repeat || covered) return; clearTimeout(held?.timer); held = { kind: kinds[k], key: k, used: false, shown: false }; held.timer = setTimeout(() => { if (held) { held.shown = true; reveal(held.kind); } }, 350); return; }
    if (e.key === 'Escape') { if (held) drop(); else if (show.wall) app.wall.toggle(false); else app.drawer.toggle(false); return; }
    if (e.repeat || covered) return; if (e.key === ' ') { if (e.target.matches?.('button:focus-visible, input')) return; e.preventDefault(); document.activeElement?.blur(); after = null; app.wall.toggle(); }
    else if (k === 'd') app.drawer.toggle(); else if (k === 'f') app.fullscreen(); else if (k === 's') app.save(); else if (k === 'n') show.again();
  });
  addEventListener('keyup', (e) => { if (!held || letter(e.key) !== held.key) return; const { kind, used, shown } = held; drop(); if (used) return; after = { kind, until: performance.now() + 1200 }; if (!shown) controls.next(kind); });
  addEventListener('blur', drop);
}

// The wall: all the animations at once, in the picture itself. Here are only the labels, and the bar below.
export function buildWall(app) {
  const { show, controls } = app, wall = document.getElementById('wall'), spots = el('div', { className: 'spots' }), side = (t, kind, o) => el('div', { className: 'side' }, el('h2', { textContent: t }), controls.row(kind, o));
  const mix = el('button', { className: 'mix', onclick: () => controls.set('anim', null) }, el('kbd', { textContent: 0 }), el('span', { textContent: 'Mix them all' })), bar = el('div', { className: 'bar' }, side('Theme', 'theme'), side('Character', 'who'), side('Style', 'style'), mix); wall.append(spots, bar); controls.tell();
  const area = () => { app.press.resize(); const h = bar.offsetHeight / innerHeight; return [0, h, 1, 1 - h]; }, pc = (v) => `${v * 100}%`;
  show.onwall = (tiles) => {
    document.body.classList.toggle('walled', !!tiles); wall.inert = !tiles; if (!tiles) return controls.tell(); const only = controls.kinds.anim.now();
    spots.replaceChildren(...tiles.map((t, i) => { const [x, y, w, h] = t.rect, b = el('button', { className: 'spot', onclick: () => show.choose(i) }, el('span', {}, ...(i < 9 ? [el('kbd', { textContent: i + 1 })] : []), t.name)); b.setAttribute('aria-pressed', t.key === only); b.style.cssText = `left:${pc(x)};top:${pc(1 - y - h)};width:${pc(w)};height:${pc(h)}`; return b; }));
    requestAnimationFrame(() => { const a = area(); if (show.wall && Math.abs(a[1] - show.wall.area[1]) > 0.004) show.openWall(a); }); // another theme, another height of the bar
  };
  const toggle = (on = !show.wall) => { if (on && !document.body.classList.contains('closed')) { app.drawer.toggle(false); show.openWall(area()); } else if (!on && show.wall) show.closeWall(); };
  addEventListener('resize', () => show.wall && show.openWall(area())); wall.inert = true; return { toggle };
}
