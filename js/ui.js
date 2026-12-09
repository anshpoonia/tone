// Drawer (built from a schema) and HUD telemetry.
import { NOTE_NAMES, SCRIABIN } from './theory.js';

export function buildDrawer(root, schema, state, onChange) {
  const controls = {};
  root.innerHTML = '';
  for (const sec of schema) {
    const s = document.createElement('section');
    s.innerHTML = `<h3>${sec.section}</h3>${sec.note ? `<p class="note">${sec.note}</p>` : ''}`;
    for (const it of sec.items) {
      const row = document.createElement('div');
      row.className = 'row ' + it.type;
      const id = 'c_' + it.id;
      if (it.type === 'range') {
        row.innerHTML = `<label for="${id}">${it.label}</label><input id="${id}" type="range" min="${it.min}" max="${it.max}" step="${it.step ?? 0.01}"><output></output>`;
        const inp = row.querySelector('input'), out = row.querySelector('output');
        const fmt = it.fmt || ((v) => (Math.abs(v) >= 10 ? Math.round(v) : (+v).toFixed(2)));
        inp.value = state[it.id];
        out.textContent = fmt(state[it.id]);
        inp.addEventListener('input', () => { state[it.id] = +inp.value; out.textContent = fmt(+inp.value); onChange(it.id, +inp.value); });
        controls[it.id] = { set: (v) => { inp.value = v; out.textContent = fmt(v); } };
      } else if (it.type === 'select') {
        row.innerHTML = `<label for="${id}">${it.label}</label><select id="${id}">${it.options.map((o) => {
          const [v, t] = Array.isArray(o) ? o : [o, o];
          return `<option value="${v}">${t}</option>`;
        }).join('')}</select>`;
        const sel = row.querySelector('select');
        sel.value = state[it.id];
        sel.addEventListener('change', () => { state[it.id] = sel.value; onChange(it.id, sel.value); });
        controls[it.id] = { set: (v) => { sel.value = v; } };
      } else if (it.type === 'toggle') {
        row.innerHTML = `<label for="${id}">${it.label}</label><button id="${id}" class="tog" aria-pressed="false"></button>`;
        const b = row.querySelector('button');
        const paint = () => { b.setAttribute('aria-pressed', String(!!state[it.id])); b.textContent = state[it.id] ? 'ON' : 'OFF'; };
        paint();
        b.addEventListener('click', () => { state[it.id] = !state[it.id]; paint(); onChange(it.id, state[it.id]); });
        controls[it.id] = { set: (v) => { state[it.id] = v; paint(); } };
      } else if (it.type === 'button') {
        row.innerHTML = `<button id="${id}" class="act">${it.label}</button>`;
        row.querySelector('button').addEventListener('click', () => onChange(it.id, true));
      }
      s.appendChild(row);
    }
    root.appendChild(s);
  }
  return {
    set(id, v) { state[id] = v; controls[id] && controls[id].set(v); },
  };
}

// HUD: only visible with the drawer open. Two looks: a glitchy terminal (dystopian moods)
// and a quiet serif caption (calm moods). Raw numbers live behind the Telemetry toggle.
const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

export class HUD {
  constructor(el, chromaCanvas) {
    this.el = el;
    this.cv = chromaCanvas;
    this.cx = chromaCanvas.getContext('2d');
    el.innerHTML = `
      <div class="h-sys">SYS://ROOMTONE <span class="h-blink">▮</span></div>
      <div class="h-title"></div>
      <div class="h-blurb"></div>
      <div class="h-phrase"></div>
      <div class="h-key"></div>
      <div class="h-meters"><span>IN</span><b class="m"><i class="m-in"></i></b><span>VOX</span><b class="m"><i class="m-sp"></i></b></div>
      <div class="h-tele"></div>`;
    this.n = {};
    for (const k of ['title', 'blurb', 'phrase', 'key', 'tele']) this.n[k] = el.querySelector('.h-' + k);
    this.mIn = el.querySelector('.m-in'); this.mSp = el.querySelector('.m-sp');
    this.last = {};
  }
  put(k, text, animate = false) {
    if (this.last[k] === text) return;
    this.last[k] = text;
    const n = this.n[k];
    n.textContent = text;
    n.dataset.text = text; // for the glitch layers
    if (animate) { n.classList.remove('fresh'); void n.offsetWidth; n.classList.add('fresh'); }
  }
  update(i) {
    this.put('title', i.calm ? i.atmos.toLowerCase() : i.atmos, true);
    this.put('blurb', i.blurb);
    this.put('phrase', i.calm ? i.phrase : '> ' + i.phrase, true);
    this.put('key', i.calm
      ? `${i.key} ${i.mode}`
      : `KEY ${i.key}·${i.mode.toUpperCase()}  //  CHORD ${i.chord}${i.tone ? `  //  TONE ${i.tone} HZ` : ''}  //  ${i.scene.toUpperCase()}`);
    this.mIn.style.width = Math.round(i.level * 100) + '%';
    this.mSp.style.width = Math.round(i.speech * 100) + '%';
    const tele = i.telemetry ? i.telemetry.join('\n') : '';
    if (this.last.tele !== tele) { this.last.tele = tele; this.n.tele.textContent = tele; }
  }
  drawChroma(chroma, rootPc, pcs, calm) {
    const c = this.cx, W = this.cv.width, H = this.cv.height;
    c.clearRect(0, 0, W, H);
    let mx = 1e-6; for (let k = 0; k < 12; k++) mx = Math.max(mx, chroma[k]);
    if (calm) {
      // twelve soft lights in circle-of-fifths order (Scriabin's colour wheel)
      for (let j = 0; j < 12; j++) {
        const k = FIFTHS[j], v = chroma[k] / mx;
        const x = 12 + j * ((W - 24) / 11), y = H / 2;
        const r = 2 + v * 7;
        const g = c.createRadialGradient(x, y, 0, x, y, r * 2.6);
        g.addColorStop(0, SCRIABIN[k]); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = pcs.includes(k) ? 0.95 : 0.3;
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.6, 0, 7); c.fill();
        if (k === rootPc) { c.globalAlpha = 0.9; c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, r + 4, 0, 7); c.stroke(); }
      }
      c.globalAlpha = 1;
      return;
    }
    const bw = W / 12;
    for (let k = 0; k < 12; k++) {
      const v = chroma[k] / mx, h = Math.max(2, v * (H - 16));
      c.globalAlpha = pcs.includes(k) ? 0.95 : 0.3;
      c.fillStyle = SCRIABIN[k];
      for (let y = H - 14; y > H - 14 - h; y -= 4) c.fillRect(k * bw + 3, y - 3, bw - 6, 3); // segmented
      c.globalAlpha = 1;
      c.fillStyle = k === rootPc ? '#fff' : 'rgba(255,255,255,.4)';
      c.font = '9px ui-monospace, Menlo, monospace';
      c.textAlign = 'center';
      c.fillText(NOTE_NAMES[k], k * bw + bw / 2, H - 3);
    }
  }
}
