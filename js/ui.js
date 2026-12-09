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

const bar = (v, n = 8) => {
  const k = Math.max(0, Math.min(n, Math.round(v * n)));
  return '▮'.repeat(k) + '▯'.repeat(n - k);
};

export class HUD {
  constructor(el, chromaCanvas) {
    this.el = el;
    this.cv = chromaCanvas;
    this.cx = chromaCanvas.getContext('2d');
  }
  update(i) {
    this.el.innerHTML = `
      <div class="t">ROOMTONE <span class="dim">// ${i.status}</span></div>
      <div>ATMOS <b>${i.atmos}</b> <span class="dim">${i.blurb}</span></div>
      <div>KEY <b>${i.key}</b> <span class="dim">${i.keySrc}</span> · CHORD <b>${i.chord}</b></div>
      <div>ROOM <b>${i.db}</b> dB <span class="dim">floor ${i.floor}</span> · ${bar(i.level)}</div>
      <div>SPEECH ${bar(i.speech)} <span class="dim">mod ${i.mod} dB · ${i.duck}</span></div>
      <div>MOOD <span class="dim">arousal</span> ${bar(i.arousal, 6)} <span class="dim">valence</span> ${bar((i.valence + 1) / 2, 6)}</div>
      <div>BRIGHT <b>${i.centroid}</b> Hz · FLAT ${i.flat} · SELF-LEAK β ${i.beta}</div>
      <div>${i.sceneLine}</div>
      ${i.cam ? `<div>EYE <span class="dim">hue</span> ${i.cam}</div>` : ''}
      <div class="dim">DREAM ${i.dream}</div>`;
  }
  drawChroma(chroma, rootPc, pcs) {
    const c = this.cx, W = this.cv.width, H = this.cv.height;
    c.clearRect(0, 0, W, H);
    let mx = 1e-6; for (let k = 0; k < 12; k++) mx = Math.max(mx, chroma[k]);
    const bw = W / 12;
    for (let k = 0; k < 12; k++) {
      const v = chroma[k] / mx, h = Math.max(2, v * (H - 16));
      c.globalAlpha = pcs.includes(k) ? 0.95 : 0.35;
      c.fillStyle = SCRIABIN[k];
      c.fillRect(k * bw + 2, H - 14 - h, bw - 4, h);
      c.globalAlpha = 1;
      c.fillStyle = k === rootPc ? '#fff' : 'rgba(255,255,255,.45)';
      c.font = '9px ui-monospace, Menlo, monospace';
      c.textAlign = 'center';
      c.fillText(NOTE_NAMES[k], k * bw + bw / 2, H - 3);
    }
  }
}
