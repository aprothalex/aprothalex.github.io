const $ = id => document.getElementById(id);

// Letters, voice, navigation
$('logo').innerHTML = [...'ALIOTH'].map((c, i) => `<span style="animation-delay:${i * .1}s">${c}</span>`).join('');
let voice = false;
function say(t) {
  if (!voice || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(t));
}
$('voice').onclick = () => {
  voice = !voice;
  $('voice').textContent = voice ? '🔊 Voice' : '🔇 Voice';
  say('Welcome to Alioth');
};
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button, section').forEach(e => e.classList.remove('on'));
  b.classList.add('on');
  $(b.dataset.p).classList.add('on');
  say(b.querySelector('span').textContent);
  if (b.dataset.p === 'eq') plot();
});

function fit(c) {
  if (c.width !== c.clientWidth || c.height !== c.clientHeight) {
    c.width = c.clientWidth; c.height = c.clientHeight;
  }
  return c.getContext('2d');
}

// Tesseract: 4D to 3D to 2D
let ax = 0, ay = 0, t1 = 0, t2 = 0, last = null;
const cube = $('cube');
cube.onpointerdown = e => last = [e.clientX, e.clientY];
cube.onpointerup = cube.onpointercancel = () => last = null;
cube.onpointermove = e => {
  if (!last) return;
  ay += (e.clientX - last[0]) * .01; ax += (e.clientY - last[1]) * .01;
  last = [e.clientX, e.clientY];
};
const rot = (p, i, j, a) => {
  const x = p[i], y = p[j];
  p[i] = x * Math.cos(a) - y * Math.sin(a);
  p[j] = x * Math.sin(a) + y * Math.cos(a);
};
function draw() {
  requestAnimationFrame(draw);
  if (!$('space').classList.contains('on')) return;
  const g = fit(cube), W = cube.width, H = cube.height;
  g.clearRect(0, 0, W, H);
  t1 += $('s1').value / 1000; t2 += $('s2').value / 1000;
  const pts = [...Array(16)].map((_, n) => {
    const p = [0, 1, 2, 3].map(k => n >> k & 1 ? 1 : -1);
    rot(p, 0, 3, t1); rot(p, 1, 2, t2); rot(p, 0, 2, ay); rot(p, 1, 2, ax);
    const w = $('d').value / 10, f4 = w / (w - p[3]);
    const f3 = 4 / (4 - p[2] * f4 * .6), s = Math.min(W, H) * .2 * f4 * f3;
    return [W / 2 + p[0] * s, H / 2 + p[1] * s, p[3]];
  });
  for (let a = 0; a < 16; a++) for (let k = 0; k < 4; k++) {
    const b = a ^ (1 << k);
    if (b < a) continue;
    const m = (pts[a][2] + pts[b][2]) / 2;
    g.strokeStyle = `hsl(${m > 0 ? 348 : 218},100%,${62 + Math.abs(m) * 8}%)`;
    g.lineWidth = 2 + m;
    g.beginPath(); g.moveTo(pts[a][0], pts[a][1]); g.lineTo(pts[b][0], pts[b][1]); g.stroke();
  }
}
draw();

// Equation parser and plotter (only maths words are allowed)
const OK = ['sin','cos','tan','exp','log','sqrt','abs','pow','asin','acos','atan','x','pi','e'];
function parse(text) {
  let s = text.toLowerCase().replace(/^\s*y\s*=/, '');
  const words = s.match(/[a-z]+/g) || [];
  if (/[^a-z0-9+\-*/^().,\s]/.test(s) || words.some(w => !OK.includes(w)))
    throw Error('Use x, numbers, + - * / ^ and functions such as sin(x). Write 2*x, not 2x.');
  s = s.replace(/\^/g, '**').replace(/(^|[(,])\s*-/g, '$1 0-')
    .replace(/[a-z]+/g, w => w === 'x' ? 'x' : w === 'pi' ? 'Math.PI' : w === 'e' ? 'Math.E' : 'Math.' + w);
  return { f: Function('x', 'return ' + s), words };
}
function plot() {
  const c = $('graph'), g = fit(c), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  try {
    const { f, words } = parse($('expr').value);
    const ys = [...Array(W)].map((_, i) => f(i / W * 20 - 10));
    const max = Math.max(1, ...ys.filter(Number.isFinite).map(Math.abs));
    g.strokeStyle = '#ffffff55'; g.beginPath();
    g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#ff3b5c'); gr.addColorStop(1, '#2f7bff');
    g.strokeStyle = gr; g.lineWidth = 3; g.beginPath();
    let pen = false;
    ys.forEach((y, i) => {
      if (!Number.isFinite(y)) return pen = false;
      g[pen ? 'lineTo' : 'moveTo'](i, H / 2 - y / max * H * .45);
      pen = true;
    });
    g.stroke();
    $('info').textContent = `Parsed: ${[...new Set(words)].join(', ') || 'constant'}. x from -10 to 10, y scale ±${max.toPrecision(3)}`;
  } catch (e) { $('info').textContent = e.message; }
}
$('plot').onclick = plot;
let saved = [];
try { saved = JSON.parse(localStorage.getItem('alioth-eq')) || []; } catch {}
function showSaved() {
  $('saved').replaceChildren(...saved.map(s => {
    const b = document.createElement('button');
    b.textContent = s;
    b.onclick = () => { $('expr').value = s; plot(); };
    return b;
  }));
}
$('save').onclick = () => {
  const s = $('expr').value.trim();
  if (s && !saved.includes(s)) saved.push(s);
  localStorage.setItem('alioth-eq', JSON.stringify(saved));
  showSaved();
};
showSaved();

// Equation library: field, name, formula, how to use, keywords, sample plot
const EQ = [
 ['Semiconductor','Shockley diode','I = Is (e^(V/(n VT)) − 1)','VT = kT/q ≈ 25.85 mV at 300 K. Insert Is, n and V, or rearrange for V.','diode current forward bias saturation junction','exp(x/2)-1'],
 ['Semiconductor','Mass action law','n p = ni²','At equilibrium. In n-type with full ionisation n ≈ Nd (if Nd ≫ ni), so p = ni²/Nd.','intrinsic carrier concentration electron hole doping donor acceptor'],
 ['Semiconductor','Drift current density','J = q (n μn + p μp) E','Find carrier densities, then multiply by mobility and field. Keep units consistent.','drift mobility conductivity electric field semiconductor'],
 ['Physics','Newton’s second law','F = m a','Draw a free-body diagram, add forces, then solve a = F/m.','force mass acceleration newton friction'],
 ['Physics','Projectile range','R = v² sin(2θ) / g','Valid for equal launch and landing height, no air drag.','projectile launched angle range thrown trajectory'],
 ['Physics','Ohm’s law','V = I R','Pick the unknown and rearrange. P = V I gives power.','voltage current resistance resistor circuit ohm'],
 ['Quantum','Schrödinger equation','iħ ∂ψ/∂t = Ĥ ψ','For a fixed potential solve Ĥψ = Eψ with boundary conditions, then normalise.','schrodinger wavefunction hamiltonian quantum state'],
 ['Quantum','Particle in a box','En = n² h² / (8 m L²)','Infinite walls of width L, n = 1, 2, 3…','particle box well energy level electron confined','x^2'],
 ['Quantum','Photon energy','E = h f = h c / λ','h = 6.626e-34 J s, c = 2.998e8 m/s.','photon wavelength frequency energy light emitted'],
 ['Relativity','Einstein field equations','Gμν + Λ gμν = (8πG/c⁴) Tμν','Choose a metric by symmetry, compute curvature, match the stress-energy.','einstein field curvature metric spacetime tensor'],
 ['Relativity','Schwarzschild radius','rs = 2 G M / c²','G = 6.674e-11. Insert the mass in kg.','black hole schwarzschild radius event horizon mass'],
 ['Control','First-order step response','y(t) = K (1 − e^(−t/τ))','At t = τ the output is 63.2% of final. 2% settling time ≈ 4τ.','first order step response time constant settling','1-exp(-x)'],
 ['Control','Closed-loop transfer function','T(s) = G / (1 + G H)','For negative feedback. Poles come from 1 + GH = 0; stable if all have negative real parts.','closed loop feedback transfer function stability poles'],
 ['Control','PID controller','u = Kp e + Ki ∫e dt + Kd de/dt','Kp sets strength, Ki removes steady error, Kd damps overshoot.','pid controller proportional integral derivative overshoot']
];
let aliothMathReady = null;
function loadAliothMath() {
  if (window.MathJax?.typesetPromise) return Promise.resolve();
  if (aliothMathReady) return aliothMathReady;
  window.MathJax = {tex:{inlineMath:[['\\\\(','\\\\)']],displayMath:[['\\\\[','\\\\]']],processEscapes:true}};
  aliothMathReady = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
    script.onload = resolve;
    script.onerror = resolve;
    document.head.append(script);
  });
  return aliothMathReady;
}
function formulaTex(value) {
  return String(value).replace(/²/g,'^2').replace(/³/g,'^3').replace(/⁴/g,'^4')
    .replace(/₀/g,'_0').replace(/₁/g,'_1').replace(/₂/g,'_2').replace(/ₙ/g,'_n')
    .replace(/μn/g,'\\\\mu_n').replace(/μp/g,'\\\\mu_p').replace(/ħ/g,'\\\\hbar')
    .replace(/π/g,'\\\\pi').replace(/θ/g,'\\\\theta').replace(/τ/g,'\\\\tau')
    .replace(/ω/g,'\\\\omega').replace(/ε/g,'\\\\epsilon').replace(/ρ/g,'\\\\rho')
    .replace(/λ/g,'\\\\lambda').replace(/σ/g,'\\\\sigma').replace(/β/g,'\\\\beta')
    .replace(/α/g,'\\\\alpha').replace(/∫/g,'\\\\int ').replace(/∂/g,'\\\\partial ')
    .replace(/∇/g,'\\\\nabla ').replace(/√\(([^()]*)\)/g,'\\\\sqrt{$1}')
    .replace(/\bexp\(([^()]*)\)/g,'e^{$1}');
}
function typesetEquation(el, value) {
  const span = document.createElement('div');
  span.className = 'alioth-math';
  span.textContent = '\\\\(' + formulaTex(value) + '\\\\)';
  el.append(span);
  loadAliothMath().then(() => window.MathJax?.typesetPromise?.([span]).catch(() => {}));
}
function card(q) {
  const d = document.createElement('div');
  d.className = 'card';
  const heading = document.createElement('b');
  heading.textContent = q[1] + ' · ' + q[0];
  d.append(heading);
  typesetEquation(d, q[2]);
  const explanation = document.createElement('p');
  explanation.textContent = q[3];
  d.append(explanation);
  if (q[5]) {
    const b = document.createElement('button');
    b.textContent = 'See graph shape';
    b.onclick = () => { document.querySelector('[data-p=eq]').click(); $('expr').value = q[5]; plot(); scrollTo(0, 0); };
    d.append(b);
  }
  return d;
}
const cats = [...new Set(EQ.map(q => q[0]))];
$('cat').append(...cats.map(c => new Option(c)));
$('cat').onchange = () => $('list').replaceChildren(...EQ.filter(q => q[0] === $('cat').value).map(card));
$('cat').onchange();

// Offline question matching by keywords
$('match').onclick = () => {
  const words = new Set($('q').value.toLowerCase().replace(/ö/g, 'o').match(/[a-z]+/g));
  const hits = EQ.map(q => [q, q[4].split(' ').filter(k => words.has(k)).length])
    .filter(h => h[1] >= Math.min(2, h[0][4].split(' ').length)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $('ans').replaceChildren(...hits.map(h => card(h[0])));
  if (!hits.length) $('ans').textContent = 'No confident match. Add more key terms, or this equation is not in the library yet.';
  say(hits.length ? 'Best match: ' + hits[0][0][1] : 'No match found');
};
$('qf').onchange = async e => { if (e.target.files[0]) $('q').value = await e.target.files[0].text(); };

// Projectile simulation
let anim;
$('fire').onclick = () => {
  cancelAnimationFrame(anim);
  const c = $('sim'), g = fit(c), v = +$('v').value, a = $('a').value * Math.PI / 180;
  const T = 2 * v * Math.sin(a) / 9.81, R = v * v * Math.sin(2 * a) / 9.81;
  const scale = (c.width - 30) / 256;
  let t = 0;
  g.clearRect(0, 0, c.width, c.height);
  (function step() {
    const x = 15 + v * Math.cos(a) * t * scale;
    const y = c.height - 15 - (v * Math.sin(a) * t - 4.905 * t * t) * scale;
    g.fillStyle = t < T / 2 ? '#ff3b5c' : '#2f7bff';
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
    if (t < T) { t = Math.min(T, t + T / 80); anim = requestAnimationFrame(step); }
  })();
  $('res').textContent = `Range ${R.toFixed(1)} m, flight time ${T.toFixed(2)} s`;
};

// Python through Pyodide (downloads on first run)
let py;
$('run').onclick = async () => {
  const out = $('out');
  $('run').disabled = true;
  out.textContent = 'Loading Python…';
  try {
    if (!py) {
      await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
        s.onload = ok; s.onerror = () => { s.remove(); no(Error('Connect to the internet and try again.')); };
        document.head.append(s);
      });
      py = await loadPyodide();
    }
    let text = '';
    py.setStdout({ batched: s => text += s + '\n' });
    await py.loadPackagesFromImports($('code').value);
    await py.runPythonAsync($('code').value);
    out.textContent = text || 'Finished with no printed output.';
  } catch (e) { out.textContent = e.message; }
  $('run').disabled = false;
};

// Library stored on the phone with IndexedDB
let db;
const open = indexedDB.open('alioth', 1);
open.onupgradeneeded = () => open.result.createObjectStore('files', { autoIncrement: true });
open.onsuccess = () => { db = open.result; listFiles(); };
const store = mode => db.transaction('files', mode).objectStore('files');
$('up').onchange = e => {
  if (!db) return;
  const s = store('readwrite');
  [...e.target.files].forEach(f => s.add(f));
  s.transaction.oncomplete = listFiles;
  s.transaction.onabort = () => alert('Could not save. Storage may be full.');
};
function listFiles() {
  $('files').replaceChildren();
  store('readonly').openCursor().onsuccess = e => {
    const c = e.target.result;
    if (!c) return;
    const f = c.value, key = c.key, d = document.createElement('div');
    d.className = 'card';
    d.textContent = f.name;
    const row = document.createElement('div');
    row.className = 'row';
    const o = document.createElement('button'), x = document.createElement('button');
    o.textContent = 'Open'; x.textContent = 'Delete';
    o.onclick = () => openFile(f);
    x.onclick = () => { if (confirm('Delete ' + f.name + '?')) store('readwrite').delete(key).onsuccess = listFiles; };
    row.append(o, x); d.append(row); $('files').append(d);
    c.continue();
  };
}
let url;
async function openFile(f) {
  URL.revokeObjectURL(url);
  url = URL.createObjectURL(f);
  const type = f.type.split('/')[0];
  let el;
  if (type === 'image' || type === 'video') {
    el = document.createElement(type === 'image' ? 'img' : 'video');
    el.src = url; el.controls = true;
  } else if (type === 'text' || /\.(py|js|json|css|html|md|csv|c|cpp|java)$/i.test(f.name)) {
    el = document.createElement('pre');
    el.textContent = await f.text();
  } else {
    el = document.createElement('a');
    el.href = url; el.download = f.name; el.textContent = 'Download ' + f.name;
    el.style.color = '#9fc0ff';
  }
  $('view').replaceChildren(el);
  el.scrollIntoView({ behavior: 'smooth' });
}

// Icons
const ICON = {
  home:'M3 11l9-8 9 8M5 10v10h14V10',
  space:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  eq:'M18 4H6l7 8-7 8h12',
  ask:'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
  lab:'M9 3h6M10 3v6l-5 10a1 1 0 001 2h12a1 1 0 001-2L14 9V3M7 16h10',
  lib:'M3 6h7l2 2h9v11H3z'
};
const svg = k => `<svg viewBox="0 0 24 24"><path d="${ICON[k]}"/></svg>`;
document.querySelectorAll('nav button').forEach(b => {
  b.innerHTML = svg(b.dataset.p) + `<span>${b.querySelector('span').textContent}</span>`;
});
const go = p => { document.querySelector(`nav [data-p=${p}]`).click(); scrollTo(0, 0); };
document.querySelector('[data-go]').onclick = () => go('space');

// Sliding rows with 3D touch tilt
function tile(shelf, icon, name, action) {
  const b = document.createElement('button');
  b.className = 'tile';
  b.innerHTML = svg(icon) + `<b>${name}</b>`;
  b.onclick = action;
  b.onpointerdown = b.onpointermove = e => {
    const r = b.getBoundingClientRect(), m = $('tilt').value;
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    b.style.transform = `perspective(500px) rotateY(${x * m * 2}deg) rotateX(${-y * m * 2}deg) scale(1.05)`;
  };
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => b.style.transform = '';
  $(shelf).append(b);
}
[['space','4D space'],['eq','Equation workbench'],['ask','Question solver'],['lab','Simulation lab'],['lib','Videos and files']]
  .forEach(([p, n]) => tile('r1', p, n, () => go(p)));
cats.forEach(c => tile('r2', 'eq', c, () => { go('eq'); $('cat').value = c; $('cat').onchange(); $('cat').scrollIntoView(); }));


// Sound (soft, made on the phone)
let ac;
function chime(notes) {
  try {
    ac = ac || new AudioContext();
    notes.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .12;
      o.frequency.value = f;
      g.gain.setValueAtTime(.001, t);
      g.gain.exponentialRampToValueAtTime(.06, t + .05);
      g.gain.exponentialRampToValueAtTime(.001, t + 1.2);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.3);
    });
  } catch {}
}
$('name').innerHTML = [...'ALIOTH'].map((c, i) => `<span style="animation-delay:${i * .15}s,${1.2 + i * .15}s">${c}</span>`).join('');
$('intro').querySelector('button').onclick = () => { chime([131, 196, 262, 392, 523]); $('intro').classList.add('gone'); };
document.querySelector('nav [data-p=home]').addEventListener('click', () => chime([392, 262]));

// Universe > black hole > tesseract > our universe > atom
let time = 0;
function cosmos() {
  requestAnimationFrame(cosmos);
  if (!$('home').classList.contains('on')) return;
  const c = $('cosmos'), g = fit(c), W = c.width, H = c.height;
  time += $('spin').value / 1500;
  const z = .6 + $('zoom').value / 20;
  g.clearRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2);
  const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (let i = 0; i < 140; i++) {
    const r = (i * 47 % 200) * z * .8 + 10, a = i * 2.4 + time * (i % 3 + 1) * .2;
    dot(r * Math.cos(a), r * Math.sin(a) * .7, i % 9 ? 1 : 2, i % 4 ? '#fff' : '#ff5a70');
  }
  for (let i = 0; i < 5; i++) {
    g.strokeStyle = `rgba(255,${40 + i * 35},60,${.8 - i * .14})`; g.lineWidth = 6 - i;
    g.beginPath(); g.ellipse(0, 0, (70 + i * 12) * z, (20 + i * 5) * z, -.3, 0, 7); g.stroke();
  }
  for (const [size, col] of [[52, '#ff1744'], [24, '#4d8dff']]) {
    const p = [...Array(16)].map((_, n) => {
      const v = [0, 1, 2, 3].map(k => n >> k & 1 ? 1 : -1);
      rot(v, 0, 3, time); rot(v, 0, 2, time * .7); rot(v, 1, 2, .4);
      const s = size * z * 2.5 / (3 - v[3]);
      return [v[0] * s, v[1] * s];
    });
    g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath();
    for (let a = 0; a < 16; a++) for (let k = 0; k < 4; k++) { g.moveTo(...p[a]); g.lineTo(...p[a ^ 1 << k]); }
    g.stroke();
  }
  dot(0, 0, 4 * z, '#fff');
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3, b = time * 5 + i * 2;
    g.strokeStyle = '#ffffff66'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(0, 0, 14 * z, 5 * z, a, 0, 7); g.stroke();
    const x = 14 * z * Math.cos(b), y = 5 * z * Math.sin(b);
    dot(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 2, '#4dd0ff');
  }
  g.restore();
}
cosmos();

// New GATE equations: field, name, formula, exam tip, keywords
EQ.push(
 ['EDC','MOSFET drain current','Id = k[(Vgs−Vt)Vds − Vds²/2]','Saturation when Vds ≥ Vgs−Vt: Id = k(Vgs−Vt)²/2.','mosfet drain current threshold saturation gate'],
 ['EDC','BJT current gain','Ic = β Ib','Active region only. Ie = Ib + Ic.','bjt transistor collector base gain beta'],
 ['EDC','Junction capacitance','Cj = Cj0 / √(1 + VR/Vbi)','Abrupt junction under reverse bias.','junction capacitance reverse bias depletion'],
 ['EDC','Built-in potential','Vbi = VT ln(Na Nd / ni²)','Use the same units for all concentrations.','built potential junction doping acceptor donor'],
 ['Analog','Inverting op-amp','Vo = −(Rf/R1) Vi','Ideal op-amp with negative feedback.','op amp inverting gain feedback resistor'],
 ['Analog','RC low-pass filter','|H| = 1 / √(1 + (ωRC)²)','Cut-off ω = 1/RC, where gain is −3 dB.','low pass filter cutoff capacitor frequency'],
 ['Control','Second-order response','T = ωn² / (s² + 2ζωn s + ωn²)','Overshoot = e^(−πζ/√(1−ζ²)).','second order damping overshoot natural frequency'],
 ['Communication','Amplitude modulation','s = Ac(1 + μ cos ωm t) cos ωc t','Power Pt = Pc(1 + μ²/2).','amplitude modulation am carrier index power'],
 ['Communication','Frequency modulation','s = Ac cos(ωc t + β sin ωm t)','Carson bandwidth = 2(β+1)fm.','frequency modulation fm bandwidth carson deviation'],
 ['Communication','Shannon capacity','C = B log2(1 + S/N)','Convert S/N from dB to a ratio first.','shannon capacity channel bandwidth noise snr'],
 ['Communication','Nyquist sampling','fs ≥ 2 fm','Sampling below this causes aliasing.','nyquist sampling rate aliasing signal'],
 ['Relativity','Gravitational time dilation','dτ = dt √(1 − rs/r)','Outside a non-rotating mass, clock at rest.','time dilation gravity clock black hole']
);

// Lessons: simple story, slider meaning, graph axes, curve(x, k)
const L = {
 'Shockley diode':['A diode is a one-way door for current. Push forward harder and the current grows very fast.','Temperature (simplified)','voltage → current',(x,k)=>Math.exp(x/(1+k/3))-1],
 'Mass action law':['Electrons and holes are like a seesaw. Add more electrons and there are fewer holes.','ni','electrons → holes',(x,k)=>k*k/(x+1)],
 'Drift current density':['An electric field pushes charges like a slope pushes balls. A steeper slope gives more flow.','Conductivity','field → current',(x,k)=>k*x],
 'MOSFET drain current':['A MOSFET is a water tap. Gate voltage opens it; after a point the flow stops rising.','Vgs − Vt','Vds → Id',(x,k)=>x<k?k*x-x*x/2:k*k/2],
 'BJT current gain':['A tiny base current controls a much bigger collector current, like a small lever moving a heavy gate.','Base current','Vce → Ic',(x,k)=>k*(1-Math.exp(-3*x))],
 'Junction capacitance':['The junction is like two plates. Reverse voltage pushes them apart, so they store less charge.','Vbi (scaled)','reverse voltage → capacitance',(x,k)=>1/Math.sqrt(1+x/k)],
 'Built-in potential':['Where p and n meet, charges leave a natural voltage hill. More doping makes it taller.','Na','Nd → hill height',(x,k)=>Math.log(1+x*k)],
 'Inverting op-amp':['The output is a bigger, upside-down copy of the input.','Gain Rf/R1','time → output',(x,k)=>-k*Math.sin(x)],
 'RC low-pass filter':['It lets slow changes through and weakens fast ones, like a wall muffling high sounds.','RC','frequency → gain',(x,k)=>1/Math.hypot(1,x*k/5)],
 'First-order step response':['Like tea warming: quick at first, then slowly settling.','Time constant','time → output',(x,k)=>1-Math.exp(-x/k)],
 'Second-order response':['Like a car on springs. Little damping bounces; more damping settles calmly.','Damping ×10','time → output',(x,k)=>{const z=k/10,w=Math.sqrt(1-z*z);return 1-Math.exp(-z*x*2)/w*Math.sin(2*w*x+Math.acos(z))}],
 'Amplitude modulation':['Your message changes the height of a fast carrier wave.','Index ×10','time → signal',(x,k)=>(1+k/10*Math.cos(x))*Math.cos(12*x)],
 'Frequency modulation':['Your message squeezes and stretches the carrier wave.','β','time → signal',(x,k)=>Math.cos(12*x+k*Math.sin(x))],
 'Shannon capacity':['A wider road and less noise let more information through every second.','Bandwidth','S/N → capacity',(x,k)=>k*Math.log2(1+x)],
 'Nyquist sampling':['To capture a wave, take at least two snapshots in every cycle.','Signal frequency','time → wave',(x,k)=>Math.sin(k*x)],
 'Einstein field equations':['Matter and energy bend space and time, like a ball denting a stretched sheet. Things moving along that curve appear pulled.','Mass','distance → dent (picture only)',(x,k)=>-k/(1+(x-5)**2)],
 'Gravitational time dilation':['Clocks near a heavy object tick slower than clocks far away.','Mass','distance above horizon → clock rate',(x,k)=>Math.sqrt(x/(x+k))],
 'Particle in a box':['A trapped electron can only vibrate in whole wave patterns, like a guitar string.','Level n','position → chance of finding it',(x,k)=>Math.sin(k*Math.PI*x/10)**2]
};
let lesson = 0;
function teach(q) {
  const l = L[q[1]], box = $('lesson'), run = ++lesson;
  box.innerHTML = `<button>Close</button><h2>${q[1]}</h2><code>${q[2]}</code><p>${l ? l[0] : q[3]}</p>` +
    (l ? `<canvas></canvas><p>${l[2]}</p><label>${l[1]} <input type="range" min="1" max="9" value="4"></label>` : '') + `${l ? '<p><b>Exam tip:</b> ' + q[3] + '</p>' : ''}`;
  box.classList.add('on');
  box.querySelector('button').onclick = () => { box.classList.remove('on'); lesson++; };
  if (!l) return;
  const c = box.querySelector('canvas'), s = box.querySelector('input');
  let n = 0;
  (function move() {
    if (run !== lesson) return;
    const g = fit(c), W = c.width, H = c.height;
    const y = [...Array(W)].map((_, i) => l[3](i / W * 10, +s.value));
    let max = 0;
    for (let k = 1; k <= 9; k++) for (let x = 0; x <= 10; x += .1) max = Math.max(max, Math.abs(l[3](x, k)));
    const Y = v => H / 2 - v / max * H * .43;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = '#fff4'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    g.strokeStyle = '#ff1744'; g.lineWidth = 3; g.beginPath();
    y.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](i, Y(v))); g.stroke();
    n = (n + 2) % W;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(n, Y(y[n] || 0), 7, 0, 7); g.fill();
    requestAnimationFrame(move);
  })();
}
card = q => {
  const d = document.createElement('button');
  d.className = 'card';
  d.style.cssText = 'display:block;width:100%;text-align:left';
  d.innerHTML = `<b>${q[1]}</b><code>${q[2]}</code>Tap to understand`;
  d.onclick = () => teach(q);
  return d;
};
const all = [...new Set(EQ.map(q => q[0]))];
$('cat').replaceChildren(...all.map(x => new Option(x)));
$('cat').onchange();
all.filter(x => !cats.includes(x)).forEach(x => tile('r2', 'eq', x, () => { go('eq'); $('cat').value = x; $('cat').onchange(); $('cat').scrollIntoView(); }));

// Python list y becomes a moving graph
const runPython = $('run').onclick;
let pyRun = 0;
$('run').onclick = async () => {
  if (py?.globals.has('y')) py.globals.delete('y');
  await runPython();
  const p = py?.globals.get('y');
  const y = p?.toJs ? Array.from(p.toJs()).map(Number).filter(Number.isFinite) : [];
  p?.destroy?.();
  if (!y.length) return;
  const c = $('pysim'), g = fit(c), id = ++pyRun;
  const lo = Math.min(...y), span = Math.max(...y) - lo || 1;
  let i = 0;
  g.clearRect(0, 0, c.width, c.height);
  (function step() {
    if (id !== pyRun || i >= y.length) return;
    g.fillStyle = '#ff1744'; g.beginPath();
    g.arc(10 + i / Math.max(1, y.length - 1) * (c.width - 20), c.height - 10 - (y[i++] - lo) / span * (c.height - 20), 4, 0, 7); g.fill();
    requestAnimationFrame(step);
  })();
};

// Photo scan (needs internet)
$('scan').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  $('ans').textContent = 'Reading photo…';
  try {
    if (!window.Tesseract) await new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      s.onload = ok; s.onerror = () => { s.remove(); no(); };
      document.head.append(s);
    });
    $('q').value = (await Tesseract.recognize(f, 'eng')).data.text;
    $('match').click();
  } catch { $('ans').textContent = 'Could not scan. Check your internet and try a clearer photo.'; }
};

// Full GATE 2027 EC syllabus: name|formula|idea in plain words
const GATE = {
'Maths':`Vector space and basis|v = c1v1 + c2v2 + …|A basis is the smallest set of independent arrows that builds every vector.
Rank and linear equations|rank(A) = rank([A b])|A solution exists when this holds; it is unique if rank equals the number of unknowns.
Eigenvalues|det(A − λI) = 0|Special directions that a matrix only stretches.
Mean value theorem|f′(c) = (f(b) − f(a)) / (b − a)|Somewhere the instant slope equals the average slope.
Maxima and minima|f′ = 0, check f″|Flat points are hilltops, valley floors or saddles.
Multiple integrals|∬ f dx dy|Adding tiny pieces over an area or volume.
Taylor series|f(x) = Σ f⁽ⁿ⁾(a)(x−a)ⁿ/n!|Build a curve from powers.
Linear differential equations|y = yc + yp|Natural response plus forced response.
Euler-Cauchy equation|x²y″ + axy′ + by = 0|Try y = x^m.
Partial differential equations|u = X(x) T(t)|Separate variables, then apply boundary conditions.
Gradient divergence curl|∇f, ∇·F, ∇×F|Steepest climb, outflow and swirl.
Gauss and Stokes theorems|∮F·dS = ∭∇·F dV ; ∮F·dl = ∬(∇×F)·dS|What crosses the boundary equals what happens inside.
Cauchy integral formula|f(a) = (1/2πj) ∮ f(z)/(z−a) dz|Edge values fix inside values.
Residue theorem|∮ f dz = 2πj Σ Res|Only the poles inside matter.
Mean and variance|σ² = E[X²] − (E[X])²|Centre and spread of data.
Binomial and Poisson|P = nCk p^k q^(n−k) ; e^(−λ) λ^k / k!|Counting successes or rare events.
Normal and exponential|f = e^(−(x−μ)²/2σ²)/(σ√2π) ; λe^(−λx)|The bell curve and waiting times.
Correlation and regression|r = cov(x,y)/(σx σy)|How closely two things move together.`,
'Networks and Signals':`Node and mesh analysis|ΣI = 0 ; ΣV = 0|Charge and energy are conserved.
Superposition and reciprocity|response = sum of each source alone|Works for linear circuits.
Thevenin and Norton|Vth = In Rth|Replace a whole network by one source and resistor.
Phasors and complex power|S = V I* = P + jQ|Rotating arrows describe sine waves.
Maximum power transfer|ZL = Zth*|The load matches the source conjugate.
RL RC RLC transients|x(t) = x∞ + (x0 − x∞)e^(−t/τ)|First-order circuits move smoothly to the final value.
Laplace transform|X(s) = ∫x(t) e^(−st) dt|Turns differential equations into algebra.
Two-port parameters|V = Z I ; I = Y V|Describe a box by its two doors.
Wye delta transformation|R_Y = R_Δ/3 (equal resistors)|Swap triangle and star shapes.
LTI convolution|y = x * h|Output is overlapping echoes of the input.
Causality and stability|∫|h(t)| dt < ∞|Bounded input gives bounded output.
Group and phase delay|τg = −dθ/dω ; τp = −θ/ω|Delay of the envelope and of the carrier.
Fourier series and transform|X(ω) = ∫x(t) e^(−jωt) dt|Any signal is a mix of spinning waves.
DTFT and DFT|X[k] = Σ x[n] e^(−j2πkn/N)|The spectrum of samples.
Z transform|X(z) = Σ x[n] z^(−n)|Stable causal systems have poles inside the unit circle.
FIR and IIR filters|y = Σ b x[n−k] − Σ a y[n−k]|FIR has no feedback; IIR does.`,
'Devices':`Energy bands|Eg = Ec − Ev|Electrons must jump a gap to move freely.
Carrier concentration|n = ni e^((Ef − Ei)/kT)|The Fermi level tells how full the states are.
Direct and indirect band gap|E = hc/λ|Direct gap materials emit light well.
Diffusion current|Jn = q Dn dn/dx|Particles spread from crowded to empty places.
Mobility and Einstein relation|ρ = 1/σ ; D/μ = kT/q|How easily carriers move.
Generation and recombination|U = Δn/τ|Electron-hole pairs are born and vanish.
Poisson and continuity|d²V/dx² = −ρ/ε|Charge bends the voltage; carriers are never lost unnoticed.
Zener diode|V ≈ Vz|Holds voltage steady in reverse breakdown.
MOS capacitor|Cox = εox/tox|Gate voltage gives accumulation, depletion or inversion.
MOSFET scaling|dimensions/S, voltage/S|Smaller transistors switch faster.
LED photodiode solar cell|I = I0(e^(V/nVT) − 1) − IL|Turning current into light and light into current.`,
'Analog':`Clippers clampers rectifiers|Vdc = 2Vm/π (full wave)|Cut, shift or straighten a waveform.
Biasing and AC coupling|gm = Ic/VT|Set a quiet operating point, then add the signal.
Small signal amplifiers|Av = −gm RD|Zoom in on a curve until it looks straight.
Frequency response and Miller|C_in = C(1 − Av)|Gain makes a feedback capacitor look bigger.
Current mirrors and differential amplifiers|CMRR = Ad/Acm|Copy currents; amplify only differences.
Summer integrator differentiator|Vo = −(1/RC)∫Vi dt|Op-amps doing maths.
Active filters|fc = 1/(2πRC)|Filtering with gain.
Schmitt trigger and oscillators|Aβ = 1∠0°|Positive feedback makes switching or oscillation.
Dominant pole and phase margin|PM = 180° + ∠Aβ at |Aβ| = 1|Safety room before ringing.`,
'Digital':`Number systems and floating point|(−1)^s × 1.f × 2^(e−bias)|Ways to write numbers with bits.
Boolean algebra and Karnaugh map|(AB)′ = A′ + B′|Group neighbours to simplify logic.
CMOS gates|P = αCV²f|One network pulls up, the other pulls down.
Adders MUX decoders code converters|S = A⊕B⊕Cin|Logic blocks with no memory.
Latches flip-flops counters FSM|Q+ = JQ′ + K′Q|Circuits that remember.
Setup hold critical path|T ≥ tcq + tlogic + tsetup|The slowest path limits the clock.
Sample hold ADC DAC|step = Vref/2ⁿ|Bridge between analog and digital.
ROM SRAM DRAM|DRAM: 1T1C ; SRAM: 6T|DRAM needs refresh; SRAM is faster.
Instructions and addressing modes|EA = base + offset|How a processor finds its data.
ALU datapath control pipelining|speedup ≤ number of stages|An assembly line for instructions.`,
'Control':`Block diagrams and signal flow|T = ΣPkΔk/Δ|Mason’s rule adds all forward paths.
Steady-state error|Kp = lim G ; ess = 1/(1+Kp)|The leftover gap after settling.
Routh-Hurwitz criterion|sign changes = right half poles|Check stability without solving.
Nyquist criterion|Z = N + P|Count encircling of −1.
Bode plot|dB = 20 log|G||Gain and phase against frequency.
Root locus|1 + KG(s)H(s) = 0|How poles travel as gain rises.
Lead lag compensators|C = K(s+z)/(s+p)|Lead speeds up; lag reduces error.
State space model|x′ = Ax + Bu ; y = Cx + Du|Track the system’s memory.`,
'Communications':`Autocorrelation and power spectrum|S(f) = F{R(τ)}|How a random signal resembles its own past.
White noise through LTI|Sy = |H|² Sx|A filter shapes noise.
Superheterodyne receiver|f_image = fs + 2 f_IF|Shift every station to one frequency.
Entropy and source coding|H = −Σ p log2 p|Average surprise, the compression limit.
Mutual information|I = H(X) − H(X|Y)|What the output tells about the input.
PCM and DPCM|SQNR ≈ 6.02n + 1.76 dB|Turn samples into bits.
ASK PSK FSK QAM|BW = (1+α)Rs|Change height, phase or frequency to carry bits.
ISI and matched filter|h(t) = s(T − t)|Shape pulses and listen for that shape.
MAP ML detection and BER|BPSK BER = Q(√(2Eb/N0))|Pick the most likely symbol.
Hamming codes and CRC|2^r ≥ m + r + 1|Extra bits catch and fix errors.`,
'Electromagnetics':`Maxwell equations differential|∇·D=ρ, ∇·B=0, ∇×E=−∂B/∂t, ∇×H=J+∂D/∂t|The four rules of electricity and magnetism.
Maxwell integral and boundary conditions|Et1 = Et2 ; Bn1 = Bn2|What stays equal across a surface.
Wave equation and Poynting vector|S = E × H|Fields travel and carry power.
Reflection refraction polarization|n1 sinθ1 = n2 sinθ2|Waves bounce, bend and have a direction.
Phase and group velocity|vp = ω/β ; vg = dω/dβ|Speed of ripples and of the message.
Skin depth|δ = 1/√(πfμσ)|High frequencies stay near the surface.
Transmission lines and impedance matching|Γ = (ZL − Z0)/(ZL + Z0)|Mismatch causes echoes.
S parameters and Smith chart|VSWR = (1+|Γ|)/(1−|Γ|)|Measure and map reflections.
Waveguides|fc = c/2a (TE10)|Pipes that pass only high enough frequencies.
Optical fibre|NA = √(n1² − n2²)|Light trapped by total reflection.
Dipole monopole antenna arrays|Rr ≈ 73 Ω (half-wave dipole)|Turning current into radio waves.`
};
// Split on the first and last bar, because some formulas contain |x|
for (const [field, text] of Object.entries(GATE)) text.split('\n').forEach(line => {
  const a = line.indexOf('|'), b = line.lastIndexOf('|'), name = line.slice(0, a);
  EQ.push(['GATE ' + field, name, line.slice(a + 1, b), line.slice(b + 1),
    name.toLowerCase().replace(/ö/g, 'o').match(/[a-z]{2,}/g).filter(w => w !== 'and').join(' ')]);
});

// Learned ticks, saved on the phone
let done = [];
try { done = JSON.parse(localStorage.getItem('alioth-done')) || []; } catch {}
const plainCard = card;
card = q => { const d = plainCard(q); if (done.includes(q[1])) d.prepend('✓ '); return d; };
const openLesson = teach;
teach = q => {
  openLesson(q);
  const b = document.createElement('button');
  b.textContent = done.includes(q[1]) ? 'Learned ✓' : 'Mark as learned';
  b.onclick = () => {
    if (!done.includes(q[1])) done.push(q[1]);
    localStorage.setItem('alioth-done', JSON.stringify(done));
    b.textContent = 'Learned ✓'; $('cat').onchange();
  };
  $('lesson').append(b);
};
const fields = [...new Set(EQ.map(q => q[0]))];
$('cat').replaceChildren(...fields.map(x => new Option(x)));
$('cat').value = 'GATE Maths'; $('cat').onchange();
fields.filter(x => x.startsWith('GATE')).forEach(x => tile('r2', 'eq', x, () => { go('eq'); $('cat').value = x; $('cat').onchange(); $('cat').scrollIntoView(); }));

// More moving graphs
Object.assign(L, {
  'RL RC RLC transients':['A capacitor or inductor cannot jump; it eases toward the final value.','Time constant','time → value',(x,k)=>1-Math.exp(-x/k)],
  'Normal and exponential':['Most values sit near the middle; far values are rare.','Spread','value → likelihood',(x,k)=>Math.exp(-((x-5)**2)/(k/2))],
  'Fourier series and transform':['Adding more odd sine waves builds a square wave.','Number of waves','time → sum',(x,k)=>{let s=0;for(let n=1;n<2*k;n+=2)s+=Math.sin(n*x)/n;return s}],
  'Skin depth':['A high-frequency field fades quickly inside metal.','Frequency','depth → field',(x,k)=>Math.exp(-x*Math.sqrt(k)/3)],
  'Diffusion current':['A crowd of carriers spreads out and thins with distance.','Diffusion length','distance → carriers',(x,k)=>Math.exp(-x/k)]
});

;
// ALIOTH: GATE EC 2027 cinema. Load after app.js.
(() => {
const S = Math.sin, C = Math.cos, TAU = 2 * Math.PI;
const RED = '#ff3b5c', BLUE = '#2f7bff', WHITE = '#f4f6ff', GOLD = '#ffc857';

function line(g, f, x0, x1, color, width = 2.5) {
  g.strokeStyle = color; g.lineWidth = width; g.beginPath();
  for (let x = x0; x <= x1; x += 2) x === x0 ? g.moveTo(x, f(x)) : g.lineTo(x, f(x));
  g.stroke();
}
function seg(g, a, b, c, d, color, width = 2) {
  g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
}
function text(g, s, x, y, color = WHITE) {
  g.fillStyle = color; g.font = '600 13px system-ui'; g.fillText(s, x, y);
}

// Each section: name, slider [label, min, max, start], topics, equations, 3 scenes, movie
const DATA = [
['Maths', ['Matrix coupling b', 0, 1.2, .5],
 'Linear algebra|Calculus|Differential equations|Vector analysis|Complex analysis|Probability and statistics',
 ['A v = λ v', '∮ f(z) dz = 2πj Σ Res', '∮ F·dr = ∬ (∇×F)·dS', 'P(k) = e^−λ λ^k / k!'],
 ['A matrix stretches the whole plane.', 'Gold and red arrows never turn: they are eigenvectors.', 'Their stretch factors are the eigenvalues, 1.5 + b and 1.5 − b.'],
 (g, W, H, t, b) => {
   const p = (1 - C(t)) / 2, u = Math.min(W, H) / 9;
   const P = (x, y) => [W / 2 + u * (x + p * (.5 * x + b * y)), H / 2 - u * (y + p * (b * x + .5 * y))];
   for (let i = -3; i <= 3; i++) {
     seg(g, ...P(i, -3), ...P(i, 3), '#2f7bff77', 1);
     seg(g, ...P(-3, i), ...P(3, i), '#2f7bff77', 1);
   }
   seg(g, ...P(0, 0), ...P(1, 1), GOLD, 5); seg(g, ...P(0, 0), ...P(1, -1), RED, 5);
   text(g, `λ = ${(1.5 + b).toFixed(2)} and ${(1.5 - b).toFixed(2)}`, 12, 22);
 }],
['Signals', ['Harmonics', 1, 15, 4],
 'Node and mesh analysis|Network theorems|Phasors and power|RL, RC, RLC and Laplace|Two-port networks|LTI systems|Fourier and sampling|DTFT, DFT, z-transform|FIR and IIR filters',
 ['V_th = I_N R_th', 'y(t) = x(t) * h(t)', 'X(f) = ∫ x(t) e^−j2πft dt', 'f_s > 2 f_max'],
 ['One rotating arrow draws a sine wave.', 'Add faster, smaller arrows: odd harmonics.', 'The sum approaches a square wave. This is a Fourier series.'],
 (g, W, H, t, n) => {
   let x = W * .22, y = H / 2;
   const r = Math.min(W * .15, H * .28);
   for (let i = 0; i < Math.round(n); i++) {
     const k = 2 * i + 1, nx = x + r / k * C(k * t), ny = y - r / k * S(k * t);
     seg(g, x, y, nx, ny, i % 2 ? RED : GOLD); x = nx; y = ny;
   }
   const start = W * .45;
   seg(g, x, y, start, y, '#ffffff55', 1);
   line(g, px => {
     let v = 0;
     for (let i = 0; i < Math.round(n); i++) { const k = 2 * i + 1; v += S(k * (t - (px - start) / 35)) / k; }
     return H / 2 - r * v;
   }, start, W, BLUE);
 }],
['Devices', ['Bias voltage (V)', -2, .6, 0],
 'Energy bands|Carrier concentration|Drift and diffusion|Poisson and continuity|PN and Zener diode|BJT|MOS capacitor and MOSFET|LED, photodiode, solar cell',
 ['n p = n_i²', 'J_n = qnμE + qD ∇n', 'I = I_s (e^(V/ηV_T) − 1)', 'W ∝ √(V_bi − V)'],
 ['Red holes live on the P side, blue electrons on the N side.', 'Between them is the depletion region, emptied of carriers.', 'Forward bias narrows it; reverse bias widens it.'],
 (g, W, H, t, v) => {
   const w = W * .16 * Math.sqrt(.7 - v), l = W / 2 - w / 2, r = W / 2 + w / 2;
   g.fillStyle = '#ffffff18'; g.fillRect(l, 20, w, H - 40);
   for (let i = 0; i < 70; i++) {
     const hole = i < 35, a = (i * .618 + S(t + i) * .03) % 1, y = 30 + (i * 37 % 100) / 100 * (H - 60);
     const x = hole ? Math.abs(a) * (l - 10) + 5 : r + 5 + Math.abs(a) * (W - r - 10);
     g.fillStyle = hole ? RED : BLUE; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
   }
   if (v > .3) for (let i = 0; i < 6; i++) {
     const x = (t * 40 + i * W / 6) % W;
     text(g, '−', W - x, 40 + i * 30, BLUE); text(g, '+', x, 55 + i * 30, RED);
   }
   text(g, 'P', 10, 16, RED); text(g, 'N', W - 20, 16, BLUE);
 }],
['Analog', ['Gain', 1, 8, 3],
 'Clipping, clamping, rectifiers|BJT and MOSFET biasing|Small signal and frequency response|Current mirrors, differential pairs|Op-amp circuits and filters|Schmitt trigger, oscillators|Miller compensation, phase margin',
 ['g_m = I_C / V_T', 'A_v = −R_f / R_in', 'f₀ = 1 / (2πRC)', 'PM = 180° + ∠Aβ at |Aβ| = 1'],
 ['A small blue signal enters the amplifier.', 'The red output is a larger copy.', 'Too much gain hits the supply limits, and the wave clips.'],
 (g, W, H, t, a) => {
   const u = H / 14, m = H / 2;
   for (const s of [-1, 1]) seg(g, 0, m + s * 5 * u, W, m + s * 5 * u, GOLD, 1);
   line(g, x => m - u * S(x / 30 - 3 * t), 0, W, BLUE);
   line(g, x => m - u * Math.max(-5, Math.min(5, a * S(x / 30 - 3 * t))), 0, W, RED, 3);
   text(g, a > 5 ? 'Clipping' : 'Linear', 12, 22);
 }],
['Digital', ['Clock speed', .5, 4, 1.5],
 'Number systems|Boolean algebra and K-maps|CMOS gates|Arithmetic circuits, MUX, decoders|Flip-flops, counters, FSMs|Timing|ADC and DAC|ROM, SRAM, DRAM|Computer organisation',
 ['A + A′B = A + B', 'T_clk ≥ t_cq + t_logic + t_setup', 'LSB = V_ref / 2ⁿ', 'f_out(n) = f_clk / 2ⁿ'],
 ['A clock ticks.', 'Four flip-flops count the ticks in binary.', 'Each bit runs at half the speed of the one before.'],
 (g, W, H, t, sp, mem) => {
   mem.c = (mem.c || 0) + sp / 60;
   ['CLK', 'Q0', 'Q1', 'Q2', 'Q3'].forEach((name, i) => {
     const y = 40 + i * (H - 55) / 5;
     const bit = x => { const c = mem.c - (W - x) / 45; return i ? Math.floor(c) >> (i - 1) & 1 : ((c % 1) + 1) % 1 < .5 ? 0 : 1; };
     text(g, name, 8, y); line(g, x => y - 24 * bit(x), 44, W, i ? BLUE : GOLD);
   });
   text(g, 'Count: ' + (Math.floor(mem.c) & 15), W - 80, 14);
 }],
['Control', ['Damping ratio ζ', .05, 2, .3],
 'Feedback|Transfer functions|Block diagrams, signal flow|Transient and steady state|Routh and Nyquist|Bode and root locus|Compensators and PID|State space',
 ['T = G / (1 + GH)', 'H = ω² / (s² + 2ζωs + ω²)', 'M_p = e^(−πζ/√(1−ζ²))', 'ẋ = Ax + Bu'],
 ['We command a jump to the gold line.', 'Low damping overshoots and rings.', 'High damping is calm but slow. Move ζ and compare.'],
 (g, W, H, t, z) => {
   const at = []; let y = 0, v = 0;
   for (let x = 0; x <= W; x++) { at[x] = y; v += (1 - y - 2 * z * v) * .06; y += v * .06; }
   const Y = q => H - 20 - q * H * .42, x = Math.floor(t * 60 % W);
   seg(g, 0, Y(1), W, Y(1), GOLD, 1); line(g, i => Y(at[i]), 0, Math.floor(W), BLUE);
   g.fillStyle = RED; g.beginPath(); g.arc(x, Y(at[x]), 8, 0, TAU); g.fill();
 }],
['Comms', ['Modulation index', 0, 1.5, .7],
 'Random processes|AM and FM|Superheterodyne receiver|Entropy and capacity|PCM and DPCM|ASK, PSK, FSK, QAM|ISI, matched filter, BER|Hamming and CRC',
 ['s = A_c [1 + μ cos ω_m t] cos ω_c t', 'BW_FM ≈ 2 (Δf + f_m)', 'H = −Σ p log₂ p', 'C = B log₂(1 + S/N)'],
 ['A fast carrier is ready to travel.', 'The slow message shapes its height: the gold envelope.', 'Above an index of 1, the envelope folds and distorts.'],
 (g, W, H, t, m) => {
   const env = x => 1 + m * C(x / 40 - t), A = H * .18;
   line(g, x => H / 2 - A * env(x) * C(x / 5 - 6 * t), 0, W, BLUE, 1.5);
   for (const s of [1, -1]) line(g, x => H / 2 - s * A * env(x), 0, W, GOLD);
   text(g, m > 1 ? 'Over-modulated' : 'μ = ' + m.toFixed(2), 12, 18);
 }],
['EM waves', ['Frequency', .5, 3, 1.2],
 'Maxwell equations|Boundary conditions, Poynting|Reflection, refraction, polarisation|Skin depth|Transmission lines|Smith chart, S-parameters|Waveguides and optical fibres|Antennas and arrays',
 ['∇×E = −∂B/∂t', '∇×H = J + ∂D/∂t', 'Γ = (Z_L − Z₀) / (Z_L + Z₀)', 'δ = 1 / √(πfμσ)'],
 ['A changing electric field (red) creates a magnetic field.', 'The magnetic field (blue) is at right angles to it.', 'Together they travel forward, carrying power.'],
 (g, W, H, t, f) => {
   const m = H / 2, A = H * .32;
   seg(g, 0, m, W, m, '#ffffff66', 1);
   for (let x = 8; x < W; x += 12) {
     const a = S(x * f / 35 - 3 * t) * A;
     seg(g, x, m, x, m - a, RED); seg(g, x, m, x - a * .45, m + a * .35, BLUE);
   }
   text(g, 'E', 8, 20, RED); text(g, 'H', 26, 20, BLUE); text(g, 'Travel →', W - 80, 20, GOLD);
 }]
];

document.head.insertAdjacentHTML('beforeend', `<style>
nav{grid-template-columns:repeat(7,1fr)}
#gate .chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:8px}
#gate .chips button{flex:none}
#gate .chips button:not(.sel),#gate .topics button:not(.done){background:var(--card)}
#gate .topics{display:flex;flex-wrap:wrap;gap:10px}
#gate .eqn{background:var(--card);padding:12px;border-radius:12px;border-left:4px solid var(--red);overflow-x:auto}
#gate #cap{min-height:3em}
</style>`);
document.querySelector('main').insertAdjacentHTML('beforeend', `<section id="gate">
<div class="chips"></div><canvas id="film"></canvas><p id="cap"></p>
<div class="row"><button id="play">Pause</button><button id="next">Next scene</button></div>
<label><span id="klabel"></span><input type="range" id="k"></label>
<h2>Equations</h2><div id="eqs"></div><h2>Topics <small id="count"></small></h2><div class="topics"></div>
<p><small>GATE 2027 EC syllabus, IIT Madras. Tap a topic when you have studied it.</small></p></section>`);
const tab = document.createElement('button');
tab.dataset.p = 'gate';
tab.innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 9l10-5 10 5-10 5zM6 12v5c4 3 8 3 12 0v-5"/></svg><span>GATE</span>';
document.querySelector('nav').appendChild(tab);

const el = q => document.querySelector('#gate ' + q);
let cur = 0, t = 0, scene = 0, clock = 0, playing = true, mem = {}, done = [];
try { done = JSON.parse(localStorage.getItem('alioth-gate')) || []; } catch {}

function caption() {
  const s = DATA[cur][4][scene];
  el('#cap').textContent = s; say(s);
}
function open(i) {
  cur = i; t = scene = clock = 0; mem = {};
  const [, [label, min, max, start], topics, eqs] = DATA[i], k = el('#k');
  el('#klabel').textContent = label;
  k.min = min; k.max = max; k.step = (max - min) / 100; k.value = start;
  el('#eqs').innerHTML = eqs.map(e => `<p class="eqn">${e}</p>`).join('');
  el('.topics').innerHTML = '';
  const list = topics.split('|');
  const tally = () => el('#count').textContent = list.filter(n => done.includes(i + n)).length + ' of ' + list.length;
  list.forEach(name => {
    const b = document.createElement('button');
    b.textContent = name;
    b.className = done.includes(i + name) ? 'done' : '';
    b.onclick = () => {
      done = b.classList.toggle('done') ? [...done, i + name] : done.filter(d => d !== i + name);
      try { localStorage.setItem('alioth-gate', JSON.stringify(done)); } catch {}
      tally();
    };
    el('.topics').appendChild(b);
  });
  tally();
  [...el('.chips').children].forEach((c, j) => c.classList.toggle('sel', i === j));
  caption();
}
DATA.forEach((d, i) => {
  const b = document.createElement('button');
  b.textContent = d[0]; b.onclick = () => open(i);
  el('.chips').appendChild(b);
});
tab.onclick = () => {
  document.querySelectorAll('nav button, section').forEach(e => e.classList.remove('on'));
  tab.classList.add('on'); document.getElementById('gate').classList.add('on');
  open(cur);
};
el('#play').onclick = e => { playing = !playing; e.target.textContent = playing ? 'Pause' : 'Play'; };
el('#next').onclick = () => { scene = (scene + 1) % 3; clock = 0; caption(); };

(function frame() {
  requestAnimationFrame(frame);
  if (!document.getElementById('gate').classList.contains('on')) return;
  const c = el('#film'), g = fit(c);
  if (playing) { t += 1 / 60; if ((clock += 1 / 60) > 7) el('#next').click(); }
  g.clearRect(0, 0, c.width, c.height);
  const saved = mem.c;
  DATA[cur][5](g, c.width, c.height, t, +el('#k').value, mem);
  if (!playing && saved !== undefined) mem.c = saved;
})();
})();

;
// ALIOTH: Code studio. Load after app.js. Also provides addTab() for play.js.
function addTab(id, label, icon, html, onOpen) {
  document.querySelector('main').insertAdjacentHTML('beforeend', `<section id="${id}">${html}</section>`);
  const b = document.createElement('button');
  b.dataset.p = id; b.innerHTML = `<b>${icon}</b><span>${label}</span>`;
  b.onclick = () => {
    document.querySelectorAll('nav button, section').forEach(e => e.classList.remove('on'));
    b.classList.add('on'); document.getElementById(id).classList.add('on');
    if (onOpen) onOpen();
  };
  document.querySelector('nav').appendChild(b);
}
(() => {
document.head.insertAdjacentHTML('beforeend', `<style>
nav{display:flex;overflow-x:auto}
nav button{flex:1 0 58px}
.pills{display:flex;gap:8px;overflow-x:auto;padding-bottom:8px}
.pills button{flex:none}
.pills button:not(.sel){background:var(--card)}
#src{font:13px/1.5 monospace;white-space:pre;min-height:260px}
#frame{width:100%;height:320px;border:0;border-radius:16px;background:#fff}
#log{white-space:pre-wrap;min-height:60px}
</style>`);
const START = {
HTML: '<h2 style="font-family:sans-serif">Hello ALIOTH</h2>',
CSS: 'body { background: #070b24; color: #fff; }',
JS: `// Bouncing ball simulation
const c = document.body.appendChild(document.createElement('canvas'));
const g = c.getContext('2d');
let y = 10, v = 0;
(function step() {
  v += 0.4; y += v;
  if (y > 140) { y = 140; v *= -0.9; }
  g.clearRect(0, 0, 300, 150);
  g.fillStyle = '#ff3b5c';
  g.beginPath(); g.arc(150, y, 10, 0, 7); g.fill();
  requestAnimationFrame(step);
})();`,
Python: `# A list named y is drawn as a graph
y = [20*t - 4.9*t*t for t in [i/10 for i in range(41)]]
print("Highest point:", max(y))`,
C: `#include <stdio.h>
int main(void) {
    printf("Hello ALIOTH\\n");
    return 0;
}`
};
let lang = 'JS', code = { ...START }, py;
try { Object.assign(code, JSON.parse(localStorage.getItem('alioth-code'))); } catch {}

addTab('studio', 'Code', '&lt;/&gt;', `<div class="pills">${Object.keys(START).map(k => `<button>${k}</button>`).join('')}</div>
<textarea id="src" spellcheck="false" autocapitalize="off"></textarea>
<div class="row"><button id="go">Run</button><button id="copy">Copy</button><button id="reset">Reset</button></div>
<iframe id="frame" sandbox="allow-scripts" title="Result"></iframe>
<canvas id="pyplot"></canvas><pre id="log"></pre>`);

const $ = id => document.getElementById(id), pills = [...document.querySelectorAll('#studio .pills button')];
const log = s => $('log').textContent += s + '\n';
function show(k) {
  lang = k; $('src').value = code[k];
  pills.forEach(p => p.classList.toggle('sel', p.textContent === k));
  $('frame').style.display = $('pyplot').style.display = 'none';
  $('log').textContent = k === 'C' ? 'C cannot run inside this app. Write and save it here, then copy it into a C compiler app.' : '';
}
pills.forEach(p => p.onclick = () => show(p.textContent));
$('src').oninput = () => {
  code[lang] = $('src').value;
  try { localStorage.setItem('alioth-code', JSON.stringify(code)); } catch {}
};
$('reset').onclick = () => { if ($('reset').textContent === 'Reset') { $('reset').textContent = 'Tap again to erase'; setTimeout(() => $('reset').textContent = 'Reset', 2500); return; } code[lang] = START[lang]; show(lang); $('src').oninput(); $('reset').textContent = 'Reset'; };
$('copy').onclick = () => { $('src').select(); document.execCommand('copy'); log('Copied.'); };
addEventListener('message', e => { if (e.source === $('frame').contentWindow) log(String(e.data)); });

function plot(y) {
  const c = $('pyplot'); c.style.display = 'block';
  const g = fit(c), lo = Math.min(...y), span = Math.max(...y) - lo || 1;
  let i = 0;
  (function step() {
    g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = '#2f7bff'; g.lineWidth = 3; g.beginPath();
    let px, py;
    for (let j = 0; j <= i; j++) {
      px = 15 + j / (y.length - 1 || 1) * (c.width - 30); py = c.height - 15 - (y[j] - lo) / span * (c.height - 30);
      j ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke(); g.fillStyle = '#ff3b5c'; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill();
    if (++i < y.length) requestAnimationFrame(step);
  })();
}

$('go').onclick = async () => {
  if (lang === 'C') return;
  $('log').textContent = '';
  if (lang !== 'Python') {
    $('frame').style.display = 'block';
    const hook = `<script>console.log=(...a)=>parent.postMessage(a.join(' '),'*');onerror=(m,s,l)=>parent.postMessage('Error: '+m+' (line '+l+')','*')<\/script>`;
    $('frame').srcdoc = hook + `<style>${code.CSS}</style>${code.HTML}<script>\n${code.JS}\n<\/script>`;
    return;
  }
  $('go').disabled = true;
  try {
    if (!py) {
      log('Loading Python (needs internet)...');
      if (!window.loadPyodide) await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
        s.onload = ok; s.onerror = () => { s.remove(); no(Error('Connect to the internet and tap Run again.')); };
        document.head.appendChild(s);
      });
      py = await loadPyodide();
    }
    py.setStdout({ batched: log });
    const ns = py.toPy({});
    await py.runPythonAsync(code.Python, { globals: ns });
    const y = ns.get('y');
    const list = y && y.toJs ? Array.from(y.toJs(), Number) : null;
    if (list && list.length) plot(list);
  } catch (e) { log(e.message); }
  $('go').disabled = false;
};
show('JS');
})();

;
// ALIOTH: 3D physics and study games. Load after code.js.
(() => {
const { sin: S, cos: C, exp: E, sqrt: Q, hypot: H, atan2, PI } = Math;
const $ = id => document.getElementById(id);
document.head.insertAdjacentHTML('beforeend', `<style>
.card3d{width:100%;min-height:150px;padding:20px;border-radius:20px;border:2px solid #8b4dff;background:var(--card);box-shadow:0 14px 30px #0008;font-size:18px;transition:transform .25s}
.card3d.flip{transform:rotateY(90deg)}
#opts{display:grid;gap:10px}
</style>`);

// name, [surface height(x, y, t, k)], equations, slider meaning
const W3 = [
['Black hole', (x, y, t, k) => 1.3 * Q(k * Math.max(H(x, y) - k, 0)) - 2, ['r_s = 2GM/c²', 'ds² = −(1−r_s/r)c²dt² + dr²/(1−r_s/r) + r²dΩ²', 'G_μν + Λg_μν = 8πG T_μν/c⁴'], 'Mass'],
['Gravity waves', (x, y, t, k) => 1.8 * k * C(2 * atan2(y, x) - 4 * t + 2.5 * H(x, y)) / (1 + H(x, y)), ['□h̄_μν = −16πG T_μν/c⁴', 'h₊ ∝ cos(2ω(t − r/c)) / r'], 'Strength'],
['Wave packet', (x, y, t, k) => { const u = (t % 6) - 3; return 1.6 * E(-((x - u) ** 2 + y * y)) * C(6 * k * x - 6 * t); }, ['iħ ∂ψ/∂t = Ĥψ', 'p = ħk', 'Δx Δp ≥ ħ/2'], 'Momentum'],
['Particle in a box', (x, y, t, k) => { const n = 1 + Math.round(3 * k); return 1.6 * (S(n * PI * (x + 3) / 6) * S(PI * (y + 3) / 6)) ** 2; }, ['ψ = (2/L) sin(n_xπx/L) sin(n_yπy/L)', 'E = ħ²π²(n_x² + n_y²) / 2mL²'], 'Quantum number n'],
['Double slit', (x, y, t, k) => { const a = H(x + 3, y - k), b = H(x + 3, y + k); return .45 * (C(5 * a - 5 * t) + C(5 * b - 5 * t)); }, ['ψ = ψ₁ + ψ₂', 'P = |ψ₁ + ψ₂|²', 'd sin θ = mλ'], 'Slit spacing']
];

// question, right answer, wrong, wrong
const CARDS = {
Semiconductor: [
['Doping silicon with phosphorus gives', 'n-type material', 'p-type material', 'an insulator'],
['Under forward bias the depletion region', 'narrows', 'widens', 'stays the same'],
['In equilibrium, n × p equals', 'n_i²', 'n_i', '2n_i'],
['Which current comes from a concentration gradient?', 'Diffusion', 'Drift', 'Leakage only']],
Relativity: [
['A moving clock, seen by you, runs', 'slow', 'fast', 'backwards'],
['The speed of light in vacuum for all inertial observers is', 'the same', 'added to the source speed', 'zero at the source'],
['In general relativity, gravity is', 'curvature of spacetime', 'a pressure from light', 'an electric force'],
['Clocks deeper in a gravity well run', 'slower', 'faster', 'identically']],
Quantum: [
['Photon energy equals', 'hf', 'h/f', 'f/h'],
['|ψ|² gives the', 'probability density', 'particle charge', 'momentum'],
['A measurement of a superposition gives', 'one of its possible values', 'always the average', 'all values at once'],
['Tunnelling probability with a wider barrier', 'falls', 'rises', 'is unchanged']]
};

addTab('games', 'Play', '🎮', `<h2>3D physics cinema</h2><div class="pills" id="worlds"></div>
<canvas id="surf"></canvas><label><span id="wl"></span><input type="range" id="wk" min="0.2" max="1.4" step="0.01" value="0.8"></label><div id="weq"></div>
<h2>Card battle</h2><div class="pills" id="decks"></div><p id="score"></p><div class="card3d" id="card">Pick a deck to start.</div><div id="opts"></div>
<h2>Gravity slingshot</h2><p>Drag from the white probe to launch it around the black hole into the gold ring.</p><canvas id="sling"></canvas><p id="lvl">Level 1</p>`);

const pill = (box, label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { [...box.children].forEach(c => c.classList.toggle('sel', c === b)); fn(); }; box.appendChild(b); };

// 3D worlds
let w = 0, turn = .6, drag = null;
const pick = i => { w = i; $('wl').textContent = W3[i][3]; $('weq').innerHTML = W3[i][2].map(e => `<p style="padding:8px 12px;border-left:4px solid var(--blue)">${e}</p>`).join(''); };
W3.forEach((s, i) => pill($('worlds'), s[0], () => pick(i)));
$('worlds').firstChild.click();
const surf = $('surf');
surf.onpointerdown = e => drag = e.clientX;
surf.onpointerup = surf.onpointercancel = () => drag = null;
surf.onpointermove = e => { if (drag !== null) { turn += (e.clientX - drag) * .01; drag = e.clientX; } };
function world(t) {
  const g = fit(surf), W = surf.width, h = surf.height, k = +$('wk').value, u = Math.min(W, h * 1.5) / 9;
  const P = (x, y) => { const z = W3[w][1](x, y, t, k), a = x * C(turn) - y * S(turn), b = x * S(turn) + y * C(turn); return [W / 2 + a * u, h / 2 + (b * .45 - z) * u, z]; };
  g.clearRect(0, 0, W, h);
  for (let dir = 0; dir < 2; dir++) for (let i = -3; i <= 3; i += .3) {
    let prev = null;
    for (let j = -3; j <= 3; j += .2) {
      const p = dir ? P(j, i) : P(i, j);
      if (prev) { g.strokeStyle = `hsl(${p[2] > 0 ? 348 : 218},100%,66%)`; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke(); }
      prev = p;
    }
  }
}

// Card battle
let deck, n = 0, streak = 0, best = 0;
try { best = +localStorage.getItem('alioth-best') || 0; } catch {}
const score = () => $('score').textContent = `Streak ${streak}. Best ${best}.`;
function ask() {
  const [q, ...a] = CARDS[deck][n % CARDS[deck].length];
  $('card').textContent = q; $('opts').innerHTML = ''; score();
  [...a].sort(() => Math.random() - .5).forEach(text => {
    const b = document.createElement('button'); b.textContent = text;
    b.onclick = () => {
      const ok = text === a[0];
      streak = ok ? streak + 1 : 0; best = Math.max(best, streak);
      try { localStorage.setItem('alioth-best', best); } catch {}
      score(); $('card').classList.add('flip'); $('opts').innerHTML = '';
      setTimeout(() => {
        $('card').textContent = (ok ? 'Correct: ' : 'The answer is: ') + a[0]; $('card').classList.remove('flip');
        const next = document.createElement('button'); next.textContent = 'Next card'; next.onclick = () => { n++; ask(); }; $('opts').appendChild(next);
      }, 250);
    };
    $('opts').appendChild(b);
  });
}
Object.keys(CARDS).forEach(k => pill($('decks'), k, () => { deck = k; n = 0; streak = 0; ask(); }));

// Slingshot (simplified Newtonian gravity)
const sl = $('sling');
let ship = null, aim = null, level = 1;
const at = e => { const r = sl.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
sl.onpointerdown = e => { if (!ship || !ship.v) { aim = at(e); sl.setPointerCapture(e.pointerId); } };
sl.onpointermove = e => { if (aim) aim = at(e); };
sl.onpointercancel = () => aim = null;
sl.onpointerup = () => { if (aim && ship) ship.v = [(aim[0] - ship.x) / 35, (aim[1] - ship.y) / 35]; aim = null; };
function game() {
  const g = fit(sl), W = sl.width, h = sl.height, cx = W / 2, cy = h / 2;
  const goal = [W - 35, 40 + (level * 83) % (h - 80)];
  if (!ship) ship = { x: 30, y: h - 40, v: null, age: 0 };
  if (ship.v) {
    const dx = cx - ship.x, dy = cy - ship.y, r = H(dx, dy);
    ship.v[0] += 600 * dx / r ** 3; ship.v[1] += 600 * dy / r ** 3;
    ship.x += ship.v[0]; ship.y += ship.v[1];
    const win = H(ship.x - goal[0], ship.y - goal[1]) < 18;
    if (win) $('lvl').textContent = 'Level ' + ++level;
    if (win || r < 18 || ++ship.age > 600 || ship.x < -50 || ship.x > W + 50 || ship.y < -50 || ship.y > h + 50) ship = null;
  }
  g.clearRect(0, 0, W, h);
  const dot = (x, y, r, fill, edge) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = 3; g.stroke(); };
  dot(cx, cy, 18, '#000', '#ff3b5c');
  dot(goal[0], goal[1], 18, 'transparent', '#ffc857');
  if (ship) {
    dot(ship.x, ship.y, 7, '#fff', '#2f7bff');
    if (aim) { g.beginPath(); g.moveTo(ship.x, ship.y); g.lineTo(aim[0], aim[1]); g.stroke(); }
  }
}

(function frame(ms) {
  requestAnimationFrame(frame);
  if (!$('games').classList.contains('on')) return;
  world((ms || 0) / 1000); game();
})();
})();

;
// ALIOTH 3D: space background, GATE Flight game, Equation Galaxy
(() => {
const $ = id => document.getElementById(id), R = Math.random, TAU = Math.PI * 2;
// name, equations "formula~meaning", questions "question|right|wrong|wrong"
const WORLDS = [
['Maths', ['det(A − λI) = 0~Finds eigenvalues', 'Σλ = trace, Πλ = det~Quick eigenvalue check', '∮F·dr = ∬(∇×F)·dS~Stokes: edge circulation equals surface curl', 'e^jθ = cos θ + j sin θ~Rotation as an exponential'],
 ['Eigenvalues of [[2,0],[0,5]]|2, 5|0, 7|10, 1', 'Divergence of a curl is|0|1|the Laplacian', 'Trick: sum of eigenvalues equals|trace|rank|determinant']],
['Signals', ['y = x * h~LTI output is a convolution', 'f_s > 2f_max~Sample fast enough to avoid aliasing', 'X(z) = Σ x[n] z^−n~z-transform', 'V_th = I_N R_th~Source transformation'],
 ['Nyquist rate for a 4 kHz signal|8 kHz|4 kHz|2 kHz', 'Convolution in time becomes|multiplication|addition|division', 'Max power transfer (resistive)|R_L = R_th|R_L = 0|R_L = 2R_th']],
['Devices', ['np = n_i²~Mass action law at equilibrium', 'D/μ = kT/q~Einstein relation', 'I = I_s(e^(V/ηV_T) − 1)~Diode current', 'V_bi = V_T ln(N_A N_D / n_i²)~Junction built-in voltage'],
 ['Reverse bias makes depletion width|grow|shrink|vanish', 'Majority carriers in P type|holes|electrons|photons', 'kT/q at 300 K is about|26 mV|0.7 V|260 mV']],
['Analog', ['g_m = I_C/V_T~BJT transconductance', 'A = 1 + R_f/R_1~Non-inverting op-amp gain', 'A_f = A/(1 + Aβ)~Negative feedback', 'f = 1/(2πRC√6)~RC phase-shift oscillator'],
 ['Ideal op-amp input current|zero|infinite|1 A', 'Negative feedback makes bandwidth|wider|narrower|zero', 'Barkhausen loop gain magnitude|1|0|100']],
['Digital', ['(AB)′ = A′ + B′~De Morgan', 'f_max = 1/(t_cq + t_logic + t_su)~Fastest clock', 'MOD 2ⁿ~n flip-flop binary counter', 'LSB = V_ref/2ⁿ~Converter step size'],
 ['(A + B)′ equals|A′B′|A′ + B′|AB', 'States of a 4 bit counter|16|4|8', 'Universal gate|NAND|XOR|OR']],
['Control', ['T = G/(1 + GH)~Closed loop gain', 'PM = 180° + ∠GH~At gain crossover', 't_s ≈ 4/(ζω_n)~2% settling time', 'Z = N + P~Nyquist, clockwise encirclements'],
 ['ζ = 0 gives|sustained oscillation|no overshoot|instability growth', 'Stable poles lie in the|left half plane|right half plane|whole plane', 'Integral action removes|step steady-state error|all noise|all delay']],
['Comms', ['C = B log₂(1 + S/N)~Shannon capacity', 'H = −Σp log₂p~Entropy', 'BW = 2(Δf + f_m)~Carson rule', 'η = μ²/(2 + μ²)~Tone AM efficiency'],
 ['AM efficiency at μ = 1|33%|50%|100%', 'Entropy of a fair coin|1 bit|0 bit|2 bits', 'AM bandwidth for message f_m|2f_m|f_m|4f_m']],
['EM waves', ['∇×E = −∂B/∂t~Faraday', 'Γ = (Z_L − Z₀)/(Z_L + Z₀)~Reflection coefficient', 'Z_in = Z₀²/Z_L~Quarter-wave transformer', 'δ = 1/√(πfμσ)~Skin depth'],
 ['Γ for a matched load|0|1|−1', 'Higher frequency makes skin depth|smaller|larger|unchanged', 'Free space impedance|377 Ω|50 Ω|75 Ω']],
['Quantum', ['E = hf~Photon energy', 'λ = h/p~de Broglie wavelength', 'iħ ∂ψ/∂t = Ĥψ~Schrödinger equation', 'Δx Δp ≥ ħ/2~Uncertainty principle'],
 ['Faster particle has wavelength|shorter|longer|equal', '|ψ|² means|probability density|energy|charge', 'Box energy levels scale as|n²|n|1/n']],
['Relativity', ['γ = 1/√(1 − v²/c²)~Lorentz factor', 'E² = (pc)² + (mc²)²~Energy and momentum', 'r_s = 2GM/c²~Schwarzschild radius', 'G_μν + Λg_μν = 8πGT_μν/c⁴~Einstein field equations'],
 ['γ at v = 0.6c|1.25|0.6|1.67', 'Gravity in GR is|spacetime curvature|a light force|magnetism', 'Moving rulers measure|shorter|longer|unchanged']]
];

document.head.insertAdjacentHTML('beforeend', `<style>
#starfield{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.card{box-shadow:0 14px 28px #000a,inset 0 1px #ffffff22}
#files .card{animation:rise .7s both;transform-origin:50% 100%}
#files{perspective:700px}
#files .card:nth-child(odd){rotate:y 4deg}
#files .card:nth-child(even){rotate:y -4deg}
@keyframes rise{from{opacity:0;transform:translateZ(-300px) rotateX(50deg)}}
#fly{width:100%;height:420px}
#gal{width:100%;height:400px}
#qask{min-height:3em;font-size:18px}
</style>`);
document.body.insertAdjacentHTML('afterbegin', '<canvas id="starfield"></canvas>');

// Background: stars flying past and a moving floor grid
const bg = $('starfield'), b = bg.getContext('2d');
const stars = Array.from({ length: 160 }, () => [R() * 2 - 1, R() * 2 - 1, R()]);
let mx = 0, my = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
function space(t) {
  if (bg.width !== innerWidth || bg.height !== innerHeight) { bg.width = innerWidth; bg.height = innerHeight; }
  const W = bg.width, H = bg.height, cx = W / 2 - mx * 60, cy = H * .45 - my * 40 - (scrollY % 600) * .05;
  b.clearRect(0, 0, W, H);
  stars.forEach((s, i) => {
    s[2] -= .003; if (s[2] < .05) s[2] = 1;
    b.fillStyle = i % 5 ? '#fff' : i % 2 ? '#ff3b5c' : '#2f7bff';
    b.globalAlpha = 1 - s[2];
    b.fillRect(cx + s[0] * W * .3 / s[2], cy + s[1] * H * .3 / s[2], 2 / s[2] ** .5, 2 / s[2] ** .5);
  });
  b.globalAlpha = .22; b.strokeStyle = '#8b4dff'; b.beginPath();
  for (let i = -10; i <= 10; i++) { b.moveTo(cx, cy); b.lineTo(cx + i * W * .25, H); }
  for (let i = 0; i < 12; i++) { const y = cy + (H - cy) / (12 - (i + t) % 12 + .2) * .9; b.moveTo(0, y); b.lineTo(W, y); }
  b.stroke(); b.globalAlpha = 1;
}

const chips = (box, pick) => WORLDS.forEach((w, i) => {
  const c = document.createElement('button'); c.textContent = w[0];
  c.onclick = () => { [...box.children].forEach(x => x.classList.toggle('sel', x === c)); pick(i); };
  box.appendChild(c);
});

// GATE Flight
addTab('quest', 'Quest', '🚀', `<h2>Concept Flight</h2><div class="pills" id="qw"></div><p id="hud">Choose a world.</p><p id="qask"></p><canvas id="fly"></canvas><p id="why"></p><p>Tap left, middle or right to steer into the correct portal.</p>`);
let q = null, lane = 1, ship = 1, z = 1, world = 0, num = 0, lives = 3, score = 0, wait = 0, sparks = [], stars3 = [];
try { stars3 = JSON.parse(localStorage.getItem('alioth-stars')) || []; } catch {}
function next() {
  const list = WORLDS[world][2];
  if (!lives || num >= list.length) {
    if (lives) { stars3[world] = Math.max(stars3[world] || 0, lives); try { localStorage.setItem('alioth-stars', JSON.stringify(stars3)); } catch {} }
    $('qask').textContent = lives ? `World cleared ${'★'.repeat(lives)}` : 'Shields down. Tap the world to retry.';
    q = null; return;
  }
  const [text, ...a] = list[num++].split('|');
  q = { right: a[0], doors: [...a].sort(() => R() - .5) }; z = 1;
  $('qask').textContent = text; $('why').textContent = '';
  $('hud').textContent = `Shields ${'◆'.repeat(lives)}  Score ${score}  Best ${'★'.repeat(stars3[world] || 0) || 'none'}`;
}
chips($('qw'), i => { world = i; num = score = wait = 0; lives = 3; next(); });
$('fly').onpointerdown = e => { const r = e.target.getBoundingClientRect(); lane = Math.min(2, Math.floor((e.clientX - r.left) / r.width * 3)); };

function flight(t) {
  const c = $('fly'), g = fit(c), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  ship += (lane - ship) * .15;
  g.strokeStyle = '#2f7bff66'; g.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    const d = ((i - t * 3) % 10 + 10) % 10 / 10, s = (1 - d) ** 3;
    g.beginPath(); g.ellipse(W / 2, H * .35, 20 + s * W, 14 + s * H * .8, 0, 0, TAU); g.stroke();
  }
  if (q) {
    if (!wait) z -= 1 / 480;
    const s = .3 + .7 * (1 - Math.max(z, 0)) ** 1.5;
    q.doors.forEach((label, i) => {
      const x = W / 2 + (i - 1) * W / 3 * s, y = H * .35 + H * .28 * s, r = W * .155 * s;
      g.save(); g.shadowBlur = 25; g.shadowColor = g.strokeStyle = wait ? (label === q.right ? '#39ff9c' : '#ff3b5c') : '#ffc857';
      g.lineWidth = 4; g.fillStyle = '#14040add'; g.beginPath(); g.ellipse(x, y, r, r * 1.25, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
      const size = Math.max(9, 15 * s), words = label.split(' '), rows = [''];
      g.font = `700 ${size}px system-ui`; g.fillStyle = '#fff'; g.textAlign = 'center';
      words.forEach(w => { const n = rows.length - 1, joined = (rows[n] + ' ' + w).trim(); if (rows[n] && g.measureText(joined).width > r * 1.8) rows.push(w); else rows[n] = joined; });
      rows.forEach((row, j) => g.fillText(row, x, y + (j - (rows.length - 1) / 2) * size * 1.15));
    });
    if (z <= 0 && !wait) {
      const ok = q.doors[lane] === q.right;
      ok ? score += 100 : lives--;
      $('why').textContent = ok ? 'Correct! +100' : 'Answer: ' + q.right;
      if (ok) for (let i = 0; i < 60; i++) sparks.push([(lane + .5) * W / 3, H * .63, R() * 10 - 5, R() * 10 - 5, 50]);
      wait = 120;
    }
    if (wait && !--wait) next();
  }
  sparks = sparks.filter(p => p[4]-- > 0);
  sparks.forEach(p => { p[0] += p[2]; p[1] += p[3]; g.fillStyle = p[4] % 2 ? '#ffc857' : '#39ff9c'; g.fillRect(p[0], p[1], 4, 4); });
  const x = (ship + .5) * W / 3, y = H - 40;
  g.fillStyle = '#ff3b5c'; g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x + 24, y + 18); g.lineTo(x, y + 6); g.lineTo(x - 24, y + 18); g.fill();
  g.fillStyle = '#2f7bff'; g.fillRect(x - 4, y + 10, 8, 10 + R() * 18);
}

// Equation Galaxy
addTab('galaxy', 'Galaxy', '✨', `<h2>Equation Galaxy</h2><div class="pills" id="gw"></div><canvas id="gal"></canvas><p id="mean">Drag to spin. Tap an equation.</p>`);
const gc = $('gal');
let eqs = [], rx = -.3, ry = 0, last = null, moved = 0, hits = [];
chips($('gw'), i => { eqs = WORLDS[i][1].map(e => e.split('~')); $('mean').textContent = 'Drag to spin. Tap an equation.'; });
$('gw').firstChild.click();
gc.onpointerdown = e => { last = [e.clientX, e.clientY]; moved = 0; };
gc.onpointermove = e => {
  if (!last) return;
  const dx = e.clientX - last[0], dy = e.clientY - last[1];
  ry += dx * .01; rx += dy * .006; moved += Math.abs(dx) + Math.abs(dy); last = [e.clientX, e.clientY];
};
gc.onpointercancel = () => last = null;
gc.onpointerup = e => {
  last = null;
  if (moved > 10) return;
  const r = gc.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const hit = [...hits].reverse().find(h => Math.abs(x - h.x) < h.w / 2 && Math.abs(y - h.y) < 24);
  if (hit) { $('mean').textContent = `${hit.e[0]}: ${hit.e[1]}`; say(hit.e[1]); }
};
function galaxy() {
  const g = fit(gc), W = gc.width, H = gc.height;
  if (!last) ry += .004;
  g.clearRect(0, 0, W, H); g.textAlign = 'center';
  hits = eqs.map((e, i) => {
    const a = i / eqs.length * TAU + ry, x = Math.sin(a), y0 = (i - (eqs.length - 1) / 2) * .5, z0 = Math.cos(a);
    const y = y0 * Math.cos(rx) - z0 * Math.sin(rx), d = y0 * Math.sin(rx) + z0 * Math.cos(rx), s = 1 / (1.8 - d * .6);
    return { e, x: W / 2 + x * W * .34 * s, y: H / 2 + y * H * .4 * s, s, d };
  }).sort((p, n) => p.d - n.d);
  hits.forEach(h => {
    g.font = `700 ${18 * h.s}px system-ui`;
    h.w = Math.min(g.measureText(h.e[0]).width + 24, W - 12);
    h.x = Math.max(h.w / 2 + 4, Math.min(W - h.w / 2 - 4, h.x));
    g.globalAlpha = .45 + .55 * Math.max(0, (h.d + 1) / 2);
    g.strokeStyle = '#2f7bff55'; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(h.x, h.y); g.stroke();
    g.fillStyle = '#1c0710'; g.fillRect(h.x - h.w / 2, h.y - 22 * h.s, h.w, 40 * h.s);
    g.strokeStyle = '#ff3b5c'; g.strokeRect(h.x - h.w / 2, h.y - 22 * h.s, h.w, 40 * h.s);
    g.fillStyle = '#fff'; g.fillText(h.e[0], h.x, h.y + 5 * h.s, h.w - 12);
  });
  g.globalAlpha = 1;
}

(function frame(ms) {
  requestAnimationFrame(frame);
  const t = (ms || 0) / 1000;
  space(t);
  if ($('quest').classList.contains('on')) flight(t);
  if ($('galaxy').classList.contains('on')) galaxy();
})();
})();

;
// ALIOTH Cinema: subject folders, 3D equation reels, boss battles
(() => {
const { sin: S, cos: C, exp: E, abs: A, sqrt: Q, log2: L, min: MIN, max: MAX } = Math;
// name, symbol, hue, cards "formula~meaning", graphs {cardIndex: function of x from 0 to 10}
const SUB = [
['Maths', '∫', 350, ['Av = λv~Eigenvector keeps its direction', 'det(A − λI) = 0~Characteristic equation', 'rank + nullity = n~Rank-nullity', 'f(x) = Σ f⁽ⁿ⁾(a)(x−a)ⁿ/n!~Taylor series', 'f′(c) = [f(b) − f(a)]/(b − a)~Mean value theorem', 'y′ + Py = Q ⇒ IF = e^∫P dx~Linear first order equation', 'x²y″ + axy′ + by = 0~Euler-Cauchy, try y = x^m', '∮F·dr = ∬(∇×F)·dS~Stokes theorem', '∯F·dS = ∭∇·F dV~Gauss theorem', 'u_x = v_y, u_y = −v_x~Cauchy-Riemann', '∮f(z)dz = 2πj ΣRes~Residue theorem', 'P(A|B) = P(B|A)P(A)/P(B)~Bayes rule', 'P(k) = e^−λ λ^k/k!~Poisson', 'f(x) = e^−(x−μ)²/2σ² / σ√2π~Normal density', 'f(x) = λe^−λx~Exponential density'], { 3: x => E(x / 4), 13: x => E(-((x - 5) ** 2) / 3), 14: x => E(-x / 2) }],
['Networks', '⏚', 20, ['ΣI = 0, ΣV = 0~Kirchhoff laws', 'V_th = I_N R_th~Thevenin and Norton', 'P_max = V_th²/4R_th~Maximum power, matched load', 'Z_L = Z_th*~Maximum power for AC', 'S = VI* = P + jQ~Complex power (rms)', 'v_C = V(1 − e^−t/RC)~Capacitor charging', 'i_L = (V/R)(1 − e^−Rt/L)~Inductor current rise', 'ω₀ = 1/√(LC)~Resonance', 'Q = (1/R)√(L/C)~Series RLC quality factor', 'V = ZI~Z parameters for two ports', 'R_a = R_ab R_ca/ΣR~Delta to wye'], { 5: x => 1 - E(-x / 2), 6: x => 1 - E(-x / 1.5), 7: x => S(3 * x) * E(-x / 4) }],
['Signals', '∿', 210, ['y(t) = x(t) * h(t)~LTI output', 'h(t) = 0 for t < 0~Causality', '∫|h(t)|dt < ∞~BIBO stability', 'X(f) = ∫x(t)e^−j2πft dt~Fourier transform', 'c_n = (1/T)∫x(t)e^−jnω₀t dt~Fourier series', '∫|x|²dt = ∫|X|²df~Parseval', 'f_s > 2f_max~Nyquist sampling', 'X(z) = Σx[n]z^−n~z-transform', 'X[k] = Σx[n]e^−j2πkn/N~DFT', 'τ_g = −dφ/dω~Group delay', 'τ_p = −φ/ω~Phase delay', 'h[n] = h[N−1−n]~Linear phase FIR'], { 0: x => E(-x / 3) * S(2 * x), 3: x => x === 5 ? 1 : S(3 * (x - 5)) / (3 * (x - 5)), 6: x => S(4 * x) }],
['Devices', '⚛', 280, ['np = n_i²~Mass action law', 'n = n_i e^(E_F−E_i)/kT~Electron concentration', 'σ = q(nμ_n + pμ_p)~Conductivity', 'J = qnμE + qD_n dn/dx~Drift plus diffusion', 'D/μ = kT/q~Einstein relation', 'd²V/dx² = −ρ/ε~Poisson', '∂n/∂t = (1/q)∂J_n/∂x + G − R~Continuity', 'V_bi = V_T ln(N_A N_D/n_i²)~Built-in voltage', 'I = I_s(e^V/ηV_T − 1)~Diode equation', 'I_C = βI_B~BJT current gain', 'C_ox = ε_ox/t_ox~Oxide capacitance', 'I_D = (k/2)(V_GS − V_T)²~MOSFET saturation, k = μC_ox W/L', 'E = hc/λ ≥ E_g~Photon absorption'], { 8: x => E(x - 7) - .02, 11: x => MAX(0, x - 3) ** 2 }],
['Analog', '▷', 160, ['V_dc = V_m/π~Half wave rectifier', 'V_dc = 2V_m/π~Full wave rectifier', 'g_m = I_C/V_T~BJT transconductance', 'r_π = β/g_m~BJT input resistance', 'A_v ≈ −g_m R_C~Common emitter gain', 'CMRR = |A_d/A_cm|~Differential amplifier quality', 'A = −R_f/R_in~Inverting op-amp', 'A = 1 + R_f/R_1~Non-inverting op-amp', 'v_o = −(1/RC)∫v_i dt~Integrator', 'v_o = −RC dv_i/dt~Differentiator', 'f_c = 1/2πRC~First order filter cutoff', 'f = 1/2πRC~Wien bridge oscillator, gain 3', 'PM = 180° + ∠Aβ~Phase margin at unity loop gain'], { 0: x => MAX(0, S(2 * x)), 1: x => A(S(2 * x)), 10: x => 1 / Q(1 + (x / 2) ** 2) }],
['Digital & micro', '⊕', 120, ['(AB)′ = A′ + B′~De Morgan', 'AB + A′C + BC = AB + A′C~Consensus theorem', 'S = A⊕B⊕C~Full adder sum', 'C_out = AB + C(A⊕B)~Full adder carry', '−N = N′ + 1~Two’s complement', 'Q⁺ = JQ′ + K′Q~JK flip-flop', 'T_clk ≥ t_cq + t_pd + t_su~Setup timing', 't_cq + t_pd ≥ t_h~Hold timing', 'LSB = V_ref/2ⁿ~Data converter step', 'Flash ADC: 2ⁿ − 1 comparators~Fastest ADC type', 'Size = 2^address × data bits~Memory capacity', 'Speedup = nk/(k + n − 1)~Ideal k-stage pipeline', 'CPU time = IC × CPI × T~Processor performance'], { 8: x => Math.floor(x) / 10, 11: x => 5 * x / (4 + x) }],
['Control', '⟳', 40, ['T = G/(1 + GH)~Closed loop', 'T = ΣP_kΔ_k/Δ~Mason gain formula', 'e_ss = lim sE(s)~Final value, stable systems', 'ω_d = ω_n√(1 − ζ²)~Damped frequency', 'M_p = e^−πζ/√(1−ζ²)~Peak overshoot', 't_p = π/ω_d~Peak time', 't_s ≈ 4/ζω_n~Settling time, 2%', 'Z = N + P~Nyquist, clockwise N', 'σ_A = (Σp − Σz)/(P − Z)~Root locus centroid', 'C(s) = K_p + K_i/s + K_d s~PID', 'ẋ = Ax + Bu, y = Cx + Du~State space', 'φ(t) = e^At~State transition matrix', 'G(s) = C(sI − A)⁻¹B + D~Transfer function from states'], { 3: x => S(3 * x), 4: x => 1 - E(-x / 2) * C(2.5 * x), 9: x => 1 - E(-x) }],
['Communication', '📡', 190, ['R_X(τ) = E[X(t)X(t+τ)]~Autocorrelation', 'S_Y = |H(f)|² S_X~Noise through LTI system', 's = A_c(1 + μ cos ω_m t)cos ω_c t~AM', 'P_t = P_c(1 + μ²/2)~AM power', 'BW = 2(Δf + f_m)~Carson rule', 'f_image = f_s + 2f_IF~Superhet image, high side LO', 'H = −Σp log₂p~Entropy', 'H ≤ L̄ < H + 1~Source coding', 'I(X;Y) = H(X) − H(X|Y)~Mutual information', 'C = B log₂(1 + S/N)~Channel capacity', 'SQNR = 6.02n + 1.76 dB~PCM with full scale sine', 'BER = Q(√(2E_b/N₀))~BPSK', 'd_min ≥ 2t + 1~Correct t errors', '2^r ≥ m + r + 1~Hamming parity bits'], { 2: x => (1 + .7 * C(x)) * C(9 * x), 9: x => L(1 + x) }],
['Electromagnetics', '⚡', 330, ['∇·D = ρ_v~Gauss law', '∇·B = 0~No magnetic monopoles', '∇×E = −∂B/∂t~Faraday', '∇×H = J + ∂D/∂t~Ampere-Maxwell', 'S = E × H~Poynting vector', 'n₁ sin θ₁ = n₂ sin θ₂~Snell', 'v_p = ω/β, v_g = dω/dβ~Phase and group velocity', 'δ = 1/√(πfμσ)~Skin depth', 'Γ = (Z_L − Z₀)/(Z_L + Z₀)~Reflection', 'VSWR = (1 + |Γ|)/(1 − |Γ|)~Standing wave ratio', 'Z_in = Z₀(Z_L + jZ₀tan βl)/(Z₀ + jZ_L tan βl)~Line input impedance', 'f_c = (c/2)√((m/a)² + (n/b)²)~Rectangular waveguide, air', 'NA = √(n₁² − n₂²)~Fibre numerical aperture', 'D = 4πU_max/P_rad~Antenna directivity'], { 2: x => S(2 * x), 7: x => E(-x / 2) * C(3 * x), 9: x => (1 + x / 11) / (1 - x / 11) }],
['Aptitude', '🧠', 55, ['% change = (new − old)/old × 100~Percentage', 'SP = CP(1 + profit%/100)~Profit', 'A = P(1 + r/100)ⁿ~Compound interest', 'avg speed = 2uv/(u + v)~Equal distances', 'time = ab/(a + b)~Two workers together', 'nCr = n!/r!(n−r)!~Combinations', 'S_n = n(2a + (n−1)d)/2~Arithmetic series', 'S_n = a(rⁿ − 1)/(r − 1)~Geometric series', 'log ab = log a + log b~Logarithms', 'n(A∪B) = n(A) + n(B) − n(A∩B)~Sets', 'P(E) = favourable/total~Equally likely outcomes'], { 2: x => 1.3 ** x }]
];

document.head.insertAdjacentHTML('beforeend', `<style>
#folders{display:grid;grid-template-columns:1fr 1fr;gap:14px;perspective:800px}
.folder{--c:hsl(var(--h),100%,60%);height:150px;border:1px solid var(--c);background:linear-gradient(150deg,hsl(var(--h),80%,22%),#09030c);box-shadow:0 0 22px hsl(var(--h),100%,50%,.45),inset 0 0 30px #000;transform:rotateX(12deg);border-radius:8px 30px}
.orb{display:grid;place-items:center;width:72px;height:72px;margin:0 auto 8px;font-size:36px;position:relative;text-shadow:0 0 14px var(--c),0 0 30px var(--c);animation:float 3s ease-in-out infinite}
.orb:after{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid transparent;border-top-color:var(--c);border-bottom-color:#2f7bff;animation:orbit 2.5s linear infinite}
@keyframes orbit{from{transform:rotateX(68deg) rotateZ(0)}to{transform:rotateX(68deg) rotateZ(360deg)}}
@keyframes float{50%{translate:0 -8px}}
.reel{--c:hsl(var(--h),100%,62%);min-height:230px;margin:26px 0;padding:18px;border-radius:24px;text-align:center;border:1px solid var(--c);background:linear-gradient(160deg,hsl(var(--h),70%,16%),#08020a 70%);box-shadow:0 20px 40px #000,0 0 26px hsl(var(--h),100%,50%,.35);opacity:.15;transform:perspective(700px) rotateX(55deg) scale(.8);transition:.7s}
.reel.in{opacity:1;transform:none}
.reel h3{font-size:21px;text-shadow:0 0 12px var(--c);overflow-wrap:anywhere;margin:12px 0}
.reel svg{width:100%;height:100px;overflow:visible}
.reel polyline{fill:none;stroke:var(--c);stroke-width:3;filter:drop-shadow(0 0 6px var(--c));stroke-dasharray:1;stroke-dashoffset:1}
.reel.in polyline{animation:draw 2.5s forwards}
@keyframes draw{to{stroke-dashoffset:0}}
#boss{display:grid;gap:12px;text-align:center}
#boss.hit{animation:shake .4s}
@keyframes shake{25%{translate:-10px}75%{translate:10px}}
</style>`);
addTab('cinema', 'Cinema', '🎬', `<div id="hall"></div>`);
const nav = document.querySelector('nav'); nav.insertBefore(nav.lastChild, nav.children[1]);
const hall = document.getElementById('hall');
const make = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.appendChild(e); return e; };
const watch = new IntersectionObserver(list => list.forEach(x => x.target.classList.toggle('in', x.isIntersecting)), { threshold: .25 });

function home() {
  watch.disconnect(); hall.innerHTML = '<h2>Choose your universe</h2><div id="folders"></div>';
  SUB.forEach(s => {
    const b = make('button', hall.lastChild, '', 'folder');
    b.style.setProperty('--h', s[2]); make('span', b, s[1], 'orb'); make('b', b, s[0]);
    b.onclick = () => reel(s);
  });
}
function graph(box, f) {
  const y = Array.from({ length: 201 }, (_, i) => f(i / 20)), lo = MIN(...y), span = MAX(...y) - lo || 1;
  box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 200 100" preserveAspectRatio="none"><polyline pathLength="1" points="${y.map((v, i) => i + ',' + (95 - (v - lo) / span * 90).toFixed(1)).join(' ')}"/></svg>`);
}
function top2(s, label, fn) {
  watch.disconnect(); hall.innerHTML = '';
  const row = make('div', hall, '', 'row');
  make('button', row, '← Subjects').onclick = home;
  make('button', row, label).onclick = fn;
  make('h2', hall, `${s[1]} ${s[0]}`); scrollTo(0, 0);
}
function reel(s) {
  top2(s, '⚔ Boss battle', () => battle(s));
  s[3].forEach((card, i) => {
    const [eq, meaning] = card.split('~'), d = make('div', hall, '', 'reel');
    d.style.setProperty('--h', s[2]); make('span', d, s[1], 'orb'); make('h3', d, eq); make('p', d, meaning);
    if (s[4][i]) graph(d, s[4][i]);
    d.onclick = () => say(meaning);
    watch.observe(d);
  });
}
function battle(s) {
  top2(s, '🎬 Study reel', () => reel(s));
  const box = make('div', hall); box.id = 'boss';
  const cards = s[3].map(c => c.split('~')).sort(() => Math.random() - .5);
  let i = 0, hp = 8, lives = 3;
  (function round() {
    box.innerHTML = '';
    make('span', box, s[1], 'orb').style.setProperty('--c', `hsl(${s[2]},100%,60%)`);
    if (!hp || !lives) { make('h3', box, hp ? 'The boss wins. Study the reel and try again.' : 'Boss defeated!'); return; }
    make('p', box, `Boss ${'▮'.repeat(hp)}   You ${'♥'.repeat(lives)}`);
    const [eq, meaning] = cards[i++ % cards.length];
    make('h3', box, meaning);
    const wrong = cards.filter(c => c[0] !== eq).sort(() => Math.random() - .5).slice(0, 2).map(c => c[0]);
    [eq, ...wrong].sort(() => Math.random() - .5).forEach(option => {
      make('button', box, option).onclick = () => {
        box.querySelectorAll('button').forEach(b => { b.disabled = true; if (b.textContent === eq) b.style.background = '#0a8f4d'; });
        option === eq ? hp-- : lives--;
        if (option !== eq) box.classList.add('hit');
        setTimeout(() => { box.classList.remove('hit'); round(); }, 1200);
      };
    });
  })();
}
home();
})();
;
// ALIOTH Arena: 3D holograms and tough numericals
(() => {
const { sin: S, cos: C, exp: E, PI, random: R } = Math, T = 2 * PI;
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const mesh = (f, m = 16) => [0, 1].flatMap(d => curve(m, a => curve(32, b => d ? f(b * 2 - 1, a * 2 - 1) : f(a * 2 - 1, b * 2 - 1))));
// name, hue, hologram(t) -> lines of [x,y,z], questions [question, answer, wrong, wrong, wrong, solution]
const W = [
['Maths', 350, t => mesh((x, z) => [x, .7 * (x * x - z * z) * C(t) + .12 * S(6 * x + 3 * t), z]), [
['Eigenvalues of [[4,1],[2,3]]?', '5, 2', '4, 3', '6, 1', '7, 10', 'Trace 7, determinant 10. λ² − 7λ + 10 = 0.'],
['∫₀^∞ x e^(−2x) dx = ?', '1/4', '1/2', '1', '2', '∫x e^(−ax) dx from 0 to ∞ is 1/a².'],
['X is Poisson with mean 2. P(X = 0)?', '0.135', '0.270', '0.500', '0.865', 'P(0) = e^−2.']]],
['Networks', 20, t => [curve(300, u => [(u * 2 - 1) * 1.2, .5 * S(u * 16 * T + 3 * t), .5 * C(u * 16 * T + 3 * t)])], [
['10 V source, 4 Ω in series, 12 Ω across the output. Maximum power an added load can draw?', '4.69 W', '6.25 W', '8.33 W', '14.06 W', 'V_th = 7.5 V, R_th = 3 Ω, P = V_th²/4R_th.'],
['Series RLC: 10 Ω, 10 mH, 1 µF. Quality factor?', '10', '1', '100', '0.1', 'Q = (1/R)√(L/C) = 100/10.'],
['5 V step on RC (1 kΩ, 1 µF), initially uncharged. v_C at 1 ms?', '3.16 V', '1.84 V', '5 V', '2.5 V', '5(1 − e^−1).']]],
['Signals', 215, t => curve(12, a => curve(60, b => [b * 2 - 1, S(b * T * (1 + a * 5) - 4 * t) * .35 * (1 - a * .7), a * 2 - 1])), [
['Nyquist rate of cos(200πt)·cos(600πt)?', '800 Hz', '600 Hz', '400 Hz', '1200 Hz', 'Product gives 200 Hz and 400 Hz. Twice 400.'],
['Convolve {1, 2} with {1, 1}.', '{1, 3, 2}', '{1, 2}', '{2, 3, 1}', '{1, 4, 2}', 'Slide, multiply and add.'],
['DC gain of H(z) = 1/(1 − 0.5z⁻¹)?', '2', '0.5', '1', '1.5', 'Put z = 1.']]],
['Devices', 275, t => { const l = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = 0; d < 3; d++) l.push([-1, 1].map(e => { const p = [a * .8, b * .8]; p.splice(d, 0, e * .8); return p; })); for (let k = 0; k < 4; k++) l.push(curve(40, u => [C(u * 2 + t * 2 + k) * (.3 + k * .25), S(t + k) * .6, S(u * 2 + t * 2 + k) * (.3 + k * .25)])); return l; }, [
['Si: n_i = 1.5×10¹⁰, N_D = 10¹⁶ cm⁻³. Hole concentration?', '2.25×10⁴', '1.5×10¹⁰', '10¹⁶', '6.7×10⁵', 'p = n_i²/N_D.'],
['μ_n = 1350 cm²/Vs at 300 K. D_n is about?', '35 cm²/s', '12 cm²/s', '135 cm²/s', '52 cm²/s', 'D = μV_T = 1350 × 0.0259.'],
['MOSFET: k = 2 mA/V², V_T = 1 V, V_GS = 3 V, saturation. I_D?', '4 mA', '8 mA', '2 mA', '9 mA', '(k/2)(V_GS − V_T)².']]],
['Analog', 160, t => mesh((x, z) => [x, (.12 + .25 * (z + 1)) * S(5 * x - 3 * t), z], 12), [
['Inverting op-amp: R_f = 47 kΩ, R_in = 4.7 kΩ, input 0.2 V. Output?', '−2 V', '2 V', '−2.2 V', '−0.02 V', 'Gain = −R_f/R_in = −10.'],
['CE stage: I_C = 1 mA, V_T = 25 mV, R_C = 4 kΩ. Gain?', '−160', '−40', '−100', '−4', 'g_m = 40 mS, A = −g_m R_C.'],
['Wien bridge with R = 10 kΩ, C = 10 nF oscillates at?', '1.59 kHz', '10 kHz', '650 Hz', '15.9 kHz', 'f = 1/2πRC.']]],
['Digital', 120, t => { const l = []; for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) { const p = j => [j & 1 ? .8 : -.8, j & 2 ? .8 : -.8, j & 4 ? .8 : -.8], a = p(i), b = p(i | bit), u = (t + i * .2) % 1; l.push([a, b], curve(3, q => a.map((v, k) => v + (b[k] - v) * (u * .9 + q * .1)))); } return l; }, [
['F(A,B,C) = Σm(1,3,5,7) simplifies to?', 'C', 'A', "C'", 'A + B', 'All odd minterms: the LSB is 1.'],
['t_cq = 2 ns, logic = 5 ns, setup = 1 ns. Maximum clock?', '125 MHz', '200 MHz', '143 MHz', '500 MHz', 'T ≥ 8 ns.'],
['8 bit DAC, V_ref = 5.12 V. Step size?', '20 mV', '40 mV', '10 mV', '64 mV', '5.12/256.']]],
['Control', 45, t => curve(5, k => curve(120, u => { const a = u * 18 + k * T + t, r = 1.3 * E(-u * 2.5); return [r * C(a), u * 1.8 - .9, r * S(a)]; })), [
['Unity feedback, G = K/[s(s+2)]. K for ζ = 0.5?', '4', '2', '1', '8', '2ζω_n = 2, so ω_n = 2 and K = ω_n².'],
['s³ + 6s² + 11s + K is stable for?', '0 < K < 66', 'K > 66', '0 < K < 17', 'all K > 0', 'Routh: 6 × 11 > K > 0.'],
['G = 10/[s(s+5)], unity feedback. Unit ramp error?', '0.5', '2', '0.1', '0', 'K_v = 2, error = 1/K_v.']]],
['Communication', 190, t => mesh((x, a) => { const r = .5 * (1 + .7 * C(5 * x - 2 * t)); return [x * 1.2, r * S(a * PI), r * C(a * PI)]; }), [
['B = 3 kHz, SNR = 30 dB. Capacity is about?', '29.9 kbps', '90 kbps', '3 kbps', '14.9 kbps', 'B log₂(1 + 1000).'],
['AM carrier 100 W, index 0.5. Total power?', '112.5 W', '125 W', '150 W', '106.25 W', 'P_c(1 + μ²/2).'],
['FM: Δf = 75 kHz, f_m = 15 kHz. Carson bandwidth?', '180 kHz', '150 kHz', '90 kHz', '30 kHz', '2(Δf + f_m).']]],
['EM waves', 320, t => { const l = [[[-1.4, 0, 0], [1.4, 0, 0]]]; for (const d of [1, 2]) { l.push(curve(80, u => { const p = [u * 2.8 - 1.4, 0, 0]; p[d] = .8 * S(u * 3 * T - 3 * t); return p; })); for (let i = 0; i < 30; i++) { const x = i / 29 * 2.8 - 1.4, p = [x, 0, 0]; p[d] = .8 * S((x + 1.4) / 2.8 * 3 * T - 3 * t); l.push([[x, 0, 0], p]); } } return l; }, [
['Z₀ = 50 Ω, Z_L = 100 Ω. VSWR?', '2', '3', '0.33', '1.5', 'Γ = 1/3, VSWR = (1 + Γ)/(1 − Γ).'],
['Quarter wave section to match 50 Ω to 200 Ω?', '100 Ω', '125 Ω', '250 Ω', '75 Ω', '√(50 × 200).'],
['Air filled guide, a = 2.286 cm. TE₁₀ cutoff?', '6.56 GHz', '13.1 GHz', '3.28 GHz', '9.84 GHz', 'f_c = c/2a.']]],
['Aptitude', 55, t => curve(8, k => curve(160, u => { const a = u * T, r = .8 + .3 * C(3 * a + k * .25 + t); return [r * C(2 * a), .4 * S(3 * a + k * .25 + t), r * S(2 * a)]; })), [
['A takes 12 days, B takes 24. Together?', '8 days', '18 days', '6 days', '10 days', '12×24/36.'],
['Equal distances at 40 and 60 km/h. Average speed?', '48 km/h', '50 km/h', '45 km/h', '52 km/h', '2uv/(u + v).'],
['Price up 10%, then down 10%. Net change?', '1% fall', 'no change', '1% rise', '2% fall', '1.1 × 0.9 = 0.99.']]]
];
document.head.insertAdjacentHTML('beforeend', `<style>
#holo{width:100%;height:46vh;min-height:300px;border-radius:28px;background:radial-gradient(#1b0b3a,#000 75%);box-shadow:0 0 35px #8b4dff88,0 0 70px #ff3b5c44}
#quiz{margin-top:14px;padding:16px;border-radius:24px;border:1px solid #ff3b5c;background:#0d0413dd;box-shadow:0 0 28px #ff3b5c66;display:grid;gap:12px;animation:warp .7s}
@keyframes warp{from{opacity:0;transform:perspective(600px) rotateX(70deg) scale(.6)}}
</style>`);
addTab('arena', 'Arena', '💠', `<div class="pills" id="aw"></div><canvas id="holo"></canvas><div id="quiz"></div>`);
const nav = document.querySelector('nav'), tab = nav.lastChild; nav.prepend(tab);
const $ = id => document.getElementById(id), cv = $('holo'), quiz = $('quiz');
let w = 0, n = 0, score = 0, ry = 0, last = null, sparks = [];
const add = (tag, text, parent = quiz) => { const e = document.createElement(tag); e.textContent = text; parent.appendChild(e); return e; };
function ask() {
  const [q, ...rest] = W[w][3][n % 3], sol = rest.pop();
  quiz.innerHTML = ''; quiz.style.animation = 'none'; quiz.offsetWidth; quiz.style.animation = '';
  add('small', `${W[w][0]}  •  question ${n % 3 + 1} of 3  •  score ${score}`); add('h3', q);
  [...rest].sort(() => R() - .5).forEach(o => add('button', o).onclick = () => {
    quiz.querySelectorAll('button').forEach(b => { b.disabled = true; if (b.textContent === rest[0]) b.style.background = '#08854a'; });
    if (o === rest[0]) { score += 100; for (let i = 0; i < 140; i++) sparks.push([cv.width / 2, cv.height / 2, (R() - .5) * 14, (R() - .5) * 14, 60]); }
    add('p', (o === rest[0] ? 'Correct. ' : 'Not this one. ') + sol);
    add('button', 'Next challenge ▶').onclick = () => { n++; ask(); };
  });
}
W.forEach((s, i) => add('button', s[0], $('aw')).onclick = () => { w = i; n = 0; [...$('aw').children].forEach((c, j) => c.classList.toggle('sel', i === j)); ask(); });
$('aw').firstChild.click();
tab.addEventListener('click', () => scrollTo(0, 0));
document.querySelector('#intro button').addEventListener('click', () => tab.click());
cv.onpointerdown = e => last = e.clientX;
cv.onpointerup = cv.onpointercancel = () => last = null;
cv.onpointermove = e => { if (last !== null) { ry += (e.clientX - last) * .01; last = e.clientX; } };
(function frame(ms) {
  requestAnimationFrame(frame);
  if (!$('arena').classList.contains('on')) return;
  const t = (ms || 0) / 1000, g = fit(cv), W2 = cv.width, H = cv.height, hue = W[w][1], k = Math.min(W2, H) * .9;
  if (last === null) ry += .006;
  const P = ([x, y, z]) => { const a = x * C(ry) - z * S(ry), b = x * S(ry) + z * C(ry), c = y * C(.45) - b * S(.45), d = y * S(.45) + b * C(.45), f = k / (3.3 + d); return [W2 / 2 + a * f, H / 2 - c * f]; };
  g.clearRect(0, 0, W2, H); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) { const [x, y] = P([S(i * 91) * 2, ((i * .137 + t * .1) % 1) * 4 - 2, C(i * 47) * 2]); g.fillStyle = `hsla(${hue + i % 3 * 60},100%,75%,.7)`; g.fillRect(x, y, 2, 2); }
  W[w][2](t).forEach((line, i) => {
    const path = new Path2D(); line.forEach((p, j) => j ? path.lineTo(...P(p)) : path.moveTo(...P(p)));
    const h = hue + (i % 2 ? 0 : -110);
    g.strokeStyle = `hsla(${h},100%,55%,.16)`; g.lineWidth = 7; g.stroke(path);
    g.strokeStyle = `hsla(${h},100%,72%,.85)`; g.lineWidth = 1.3; g.stroke(path);
  });
  sparks = sparks.filter(p => p[4]-- > 0);
  sparks.forEach(p => { p[0] += p[2]; p[1] += p[3]; g.fillStyle = `hsl(${p[4] * 6},100%,65%)`; g.fillRect(p[0], p[1], 3, 3); });
  g.globalCompositeOperation = 'source-over';
})();
})();
;
// ALIOTH Warp: full screen equation movie and Equation Strike game
// Notation: {top|bottom} fraction, ^[..] power, _[..] subscript
(() => {
const R = Math.random;
const D = [
['Maths', 350, [
['A v = λ v', 'A matrix only stretches this special vector.', 'A: matrix; v: eigenvector; λ: stretch factor', 'Sum of λ = trace. Product of λ = determinant.'],
['∮ F · dr = ∬ (∇ × F) · dS', 'Flow around an edge equals the total swirl inside it.', 'F: vector field; dr: step along edge; dS: surface patch', 'Use it when one side is much easier to integrate.'],
['P(A | B) = {P(B | A) P(A)|P(B)}', 'Update a belief after seeing evidence.', 'P(A): before; P(A|B): after seeing B', 'Find P(B) by adding all the ways B can happen.']]],
['Networks', 20, [
['P_[max] = {V_[th]^[2]|4 R_[th]}', 'The most power a source can give a resistive load.', 'V_[th]: open circuit voltage; R_[th]: source resistance', 'It happens when the load equals R_[th].'],
['v(t) = V (1 − e^[−t/RC])', 'A capacitor charges quickly at first, then slowly.', 'V: supply; R: resistance; C: capacitance', 'After one RC it reaches 63%.'],
['ω_[0] = {1|√(LC)}', 'The frequency where L and C swap energy naturally.', 'L: inductance; C: capacitance', 'At resonance the series impedance is just R.']]],
['Signals', 215, [
['y(t) = ∫ x(τ) h(t − τ) dτ', 'The output adds up delayed copies of the system response.', 'x: input; h: impulse response; y: output', 'Flip, shift, multiply, integrate.'],
['X(f) = ∫ x(t) e^[−j2πft] dt', 'Finds how much of each frequency is in a signal.', 'x(t): signal; f: frequency; X(f): spectrum', 'Narrow in time means wide in frequency.'],
['f_[s] > 2 f_[max]', 'Sample fast enough and nothing is lost.', 'f_[s]: sampling rate; f_[max]: highest frequency', 'Multiplying two tones creates sum and difference.']]],
['Devices', 275, [
['n p = n_[i]^[2]', 'More electrons means fewer holes at equilibrium.', 'n: electrons; p: holes; n_[i]: intrinsic value', 'Minority carriers = n_[i]^[2] / doping.'],
['I = I_[s] (e^[V/ηV_T] − 1)', 'Diode current rises exponentially with voltage.', 'I_[s]: saturation current; V_[T]: about 26 mV; η: ideality', 'Reverse current is about −I_[s].'],
['I_[D] = {μ_[n] C_[ox] W|2L} (V_[GS] − V_[T])^[2]', 'Gate voltage above threshold controls the current.', 'W/L: channel shape; C_[ox]: oxide capacitance', 'Valid only in saturation: V_[DS] ≥ V_[GS] − V_[T].']]],
['Analog', 160, [
['g_[m] = {I_[C]|V_[T]}', 'How strongly base voltage controls collector current.', 'I_[C]: bias current; V_[T]: thermal voltage', 'At 1 mA it is about 40 mS.'],
['A_[v] = −{R_[f]|R_[in]}', 'Two resistors set the gain of an inverting amplifier.', 'R_[f]: feedback; R_[in]: input resistor', 'The minus sign means the output flips.'],
['A_[f] = {A|1 + Aβ}', 'Negative feedback trades gain for stability.', 'A: open loop gain; β: feedback fraction', 'If Aβ is large, gain is about 1/β.']]],
['Digital', 120, [
['(A · B)′ = A′ + B′', 'NOT of AND becomes OR of NOTs.', 'A, B: logic inputs; ′: NOT', 'Break the bar, change the sign.'],
['T_[clk] ≥ t_[cq] + t_[logic] + t_[su]', 'The clock must wait for data to arrive safely.', 't_[cq]: flip flop delay; t_[su]: setup time', 'Use the longest path for maximum speed.'],
['LSB = {V_[ref]|2^[n]}', 'The smallest step a converter can make.', 'V_[ref]: reference; n: number of bits', 'One more bit halves the step.']]],
['Control', 45, [
['T(s) = {G|1 + GH}', 'Feedback reshapes what a system does.', 'G: forward path; H: feedback path', 'Poles come from 1 + GH = 0.'],
['M_[p] = e^[−πζ/√(1−ζ²)]', 'How far the response shoots past its target.', 'ζ: damping ratio', 'ζ = 0.5 gives about 16%.'],
['ẋ = A x + B u', 'The next change depends on the state and the input.', 'x: state; u: input; A, B: system matrices', 'Poles are the eigenvalues of A.']]],
['Communication', 190, [
['C = B log_[2] (1 + {S|N})', 'The speed limit of a noisy channel.', 'B: bandwidth; S/N: signal to noise ratio', 'Convert dB to a ratio first.'],
['P_[t] = P_[c] (1 + {μ^[2]|2})', 'Modulation adds sideband power to the carrier.', 'P_[c]: carrier power; μ: modulation index', 'At μ = 1 only a third carries information.'],
['BW ≈ 2 (Δf + f_[m])', 'The bandwidth an FM signal needs.', 'Δf: frequency deviation; f_[m]: message frequency', 'This is Carson’s rule, an estimate.']]],
['EM waves', 320, [
['∇ × E = −{∂B|∂t}', 'A changing magnetic field makes a curling electric field.', 'E: electric field; B: magnetic flux density', 'The minus sign is Lenz’s law.'],
['Γ = {Z_[L] − Z_[0]|Z_[L] + Z_[0]}', 'The fraction of a wave that bounces back.', 'Z_[L]: load; Z_[0]: line impedance', 'Matched load: Γ = 0.'],
['δ = {1|√(πfμσ)}', 'How deep a wave gets into a conductor.', 'f: frequency; μ: permeability; σ: conductivity', 'Four times the frequency halves the depth.']]],
['Aptitude', 55, [
['v_[avg] = {2uv|u + v}', 'Average speed over two equal distances.', 'u, v: the two speeds', 'It is not the simple average.'],
['A = P (1 + {r|100})^[n]', 'Money grows on top of earlier growth.', 'P: principal; r: rate; n: periods', 'For 2 years, extra over simple interest is P(r/100)².'],
['T = {ab|a + b}', 'Time when two workers work together.', 'a, b: time each takes alone', 'The answer is less than the smaller time.']]]
];
const math = s => s.replace(/\^\[([^\]]*)\]/g, '<sup>$1</sup>').replace(/_\[([^\]]*)\]/g, '<sub>$1</sub>').replace(/\{([^{}|]*)\|([^{}]*)\}/g, '<span class="fr"><span>$1</span><span>$2</span></span>');

document.head.insertAdjacentHTML('beforeend', `<style>
#warp{position:fixed;inset:0;z-index:15;background:#02000a;overflow:hidden;color:#fff;text-align:center}
#warp canvas{position:absolute;inset:0;width:100%;height:100%}
#stage{position:absolute;inset:0;overflow-y:auto;scroll-snap-type:y mandatory}
.scene{height:100%;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:70px 18px 30px;perspective:800px;overflow:hidden}
.scene>*{opacity:0;transform:translateZ(-900px) rotateX(60deg);transition:1s cubic-bezier(.2,.9,.2,1)}
.scene.in>*{opacity:1;transform:none}
.scene.in>:nth-child(2){transition-delay:.15s}.scene.in>:nth-child(3){transition-delay:.9s}.scene.in>:nth-child(4){transition-delay:1.5s}.scene.in>:nth-child(5){transition-delay:2.1s}
.eq{font:italic 26px/1.5 Georgia,serif;padding:22px 10px;border-radius:22px;border:1px solid hsl(var(--h),100%,65%);background:#0b0418cc;box-shadow:0 0 30px hsl(var(--h),100%,55%,.7),inset 0 0 30px hsl(var(--h),100%,40%,.35);text-shadow:0 0 12px hsl(var(--h),100%,70%)}
.fr{display:inline-flex;flex-direction:column;vertical-align:middle;margin:0 4px}.fr>span{padding:0 6px}.fr>span+span{border-top:2px solid}
.syms p{background:#ffffff14;border-radius:10px;padding:5px;margin:5px 0}
#top{position:absolute;top:10px;left:10px;right:10px;display:flex;justify-content:space-between;z-index:2}
#menu{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:70px 16px 24px;perspective:700px}
#menu button{height:92px;font-size:18px;border:1px solid hsl(var(--h),100%,65%);background:radial-gradient(circle at 30% 20%,hsl(var(--h),90%,45%),#0b0418 75%);box-shadow:0 0 22px hsl(var(--h),100%,55%,.6);transform:rotateX(10deg)}
.fly{position:absolute;left:50%;top:0;width:88%;margin-left:-44%;font-size:21px!important;color:#fff;transition:none}
</style>`);
document.body.insertAdjacentHTML('beforeend', `<div id="warp"><canvas></canvas><div id="stage"></div><div id="top"><button id="back">☰ Subjects</button><button id="mode"></button></div></div>`);
const box = document.getElementById('warp'), stage = document.getElementById('stage'), back = document.getElementById('back'), mode = document.getElementById('mode'), cv = box.querySelector('canvas'), g = cv.getContext('2d');
let cur = null, game = null, seen = null;
const make = (tag, parent, html, cls) => { const e = document.createElement(tag); e.innerHTML = html || ''; if (cls) e.className = cls; parent.appendChild(e); return e; };
function clear() { game = null; if (seen) seen.disconnect(); stage.innerHTML = ''; stage.scrollTop = 0; }
function menu() {
  clear(); cur = null; back.textContent = 'Lab tools'; mode.style.display = 'none';
  const m = make('div', stage, ''); m.id = 'menu';
  D.forEach(d => { const b = make('button', m, d[0]); b.style.setProperty('--h', d[1]); b.onclick = () => movie(d); });
}
function movie(d) {
  clear(); cur = d; back.textContent = '☰ Subjects'; mode.style.display = ''; mode.textContent = '🎯 Play';
  seen = new IntersectionObserver(l => l.forEach(x => x.target.classList.toggle('in', x.isIntersecting)), { root: stage, threshold: .5 });
  d[2].forEach(([eq, meaning, syms, tip], i) => {
    const s = make('div', stage, '', 'scene'); s.style.setProperty('--h', d[1]);
    make('small', s, `${d[0]} ${i + 1} / ${d[2].length}  •  swipe up`);
    make('div', s, math(eq), 'eq').onclick = () => say(meaning);
    make('h3', s, meaning); make('div', s, syms.split('; ').map(x => `<p>${math(x)}</p>`).join(''), 'syms'); make('p', s, '⚡ ' + math(tip));
    seen.observe(s);
  });
}
function strike(d) {
  clear(); mode.textContent = '🎬 Watch';
  const hud = make('div', stage, ''), ask = make('h3', stage, ''), field = make('div', stage, '');
  hud.style.paddingTop = '64px'; ask.style.padding = '8px 16px';
  field.style.cssText = 'position:relative;height:66%';
  const st = game = { score: 0, lives: 3, combo: 0, items: [], live: false, time: 0 };
  const all = D.flatMap(x => x[2]);
  function round() {
    if (game !== st) return;
    field.innerHTML = ''; st.items = [];
    if (!st.lives) { ask.textContent = `Game over. Score ${st.score}`; make('button', field, 'Play again').onclick = () => strike(d); return; }
    const right = d[2][Math.floor(R() * d[2].length)];
    const wrong = all.filter(q => q !== right).sort(() => R() - .5).slice(0, 2);
    ask.textContent = 'Shoot: ' + right[1];
    hud.textContent = `${'♥'.repeat(st.lives)}   Score ${st.score}   Combo ×${st.combo}`;
    st.live = true; st.time = 0;
    st.items = [right, ...wrong].sort(() => R() - .5).map((q, i) => {
      const e = make('button', field, math(q[0]), 'eq fly'); e.style.setProperty('--h', d[1]);
      e.onclick = () => end(q === right, e);
      return { e, i };
    });
    st.end = end;
    function end(ok, e) {
      if (!st.live) return; st.live = false;
      if (ok) { st.combo++; st.score += 100 * st.combo; boom = 60; } else { st.lives--; st.combo = 0; }
      st.items.forEach(o => o.e.style.opacity = .15);
      if (e) { e.style.opacity = 1; e.style.background = ok ? '#0a7a45' : '#8d001c'; }
      ask.innerHTML = ok ? 'Direct hit!' : 'It was: ' + math(right[0]);
      setTimeout(round, 1800);
    }
  }
  round();
}
back.onclick = () => cur ? menu() : box.style.display = 'none';
mode.onclick = () => game ? movie(cur) : strike(cur);
const open = () => { box.style.display = ''; menu(); };
addTab('warpTab', 'Warp', '🌌', '', open);
document.querySelector('nav').prepend(document.querySelector('nav').lastChild);
document.querySelector('nav button').onclick = open;
document.querySelector('#intro button').addEventListener('click', open);
box.style.display = 'none';

const stars = Array.from({ length: 220 }, () => [R() * 2 - 1, R() * 2 - 1, R()]);
let boom = 0, then = 0;
(function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - then) / 1000 || 0); then = ms;
  if (box.style.display === 'none') return;
  const W = box.clientWidth, H = box.clientHeight;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  g.fillStyle = '#02000a55'; g.fillRect(0, 0, W, H);
  const hue = cur ? cur[1] : 280, speed = boom > 0 ? 1.6 : .18;
  stars.forEach((s, i) => {
    const old = s[2]; s[2] -= dt * speed; if (s[2] < .04) { s[2] = 1; return; }
    g.strokeStyle = `hsla(${hue + (i % 3) * 70},100%,72%,${1 - s[2]})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(W / 2 + s[0] * W * .25 / old, H / 2 + s[1] * H * .25 / old); g.lineTo(W / 2 + s[0] * W * .25 / s[2] + 1, H / 2 + s[1] * H * .25 / s[2]); g.stroke();
  });
  boom--;
  if (game && game.live) {
    game.time += dt;
    const p = Math.min(1, game.time / Math.max(6, 11 - game.combo * .5));
    game.items.forEach(o => {
      const s = .5 + p * .55;
      o.e.style.transform = `perspective(600px) translateY(${o.i * (105 + p * 45) + 10 + p * 20}px) rotateY(${Math.sin(game.time * 1.5 + o.i * 2) * 14}deg) scale(${s})`;
    });
    if (p === 1) game.end(false);
  }
})();
})();

;addTab('worldTab', 'World', '🏰', '', () => location.href = 'world.html');

;
// ALIOTH Home: one launcher for everything
(() => {
const IMG = {"hole": "data:image/jpeg;base64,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", "world": "data:image/jpeg;base64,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", "movie": "data:image/jpeg;base64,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", "strike": "data:image/jpeg;base64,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", "arena": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCADIAUoDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDy+Qfvn/3j/OgCnyD96/8AvGlVa9BIEhAtPCU9VpHmhh++4B9KrRasqwBKUJ7VF/aVoP4m/wC+aX+07T+83/fNTzw7j0JdlLsqH+1LT+83/fNL/alp/eb/AL5p89PuPQl2UbKi/tS0/vN/3zR/alp/eb/vmjnp9w0JdlGyov7Us/7zf980f2pZ/wB5v++aOen3HoS7KNlRf2pZ/wB5v++aP7Us/Vv++aXPT7hdEuyl2Gof7Us/Vv8Avmj+1LT1b/vmnz0+4XRYYAoq7ACvf1pmyov7UtPVv++aX+07TBO5uPajnp9w0JNlGyov7UtPVv8Avmj+1LT1b/vmjnh3C6JdlGyov7UtPVv++aP7UtPVv++aOeHcLol2UbKi/tS09W/75o/tS09W/wC+aOeHcLol2UoQg5FQ/wBqWnq3/fNH9qWnq3/fNHPT7hdExQk5NJsqL+1LP1b/AL5o/tSz9W/75pc9PuF0S7KNlRf2pZ+rf980f2pZ/wB5v++aOen3C6JdlGyov7Us/wC83/fNH9qWn95v++aftKfcNCXZR5dRf2paf3m/75o/tS0/vN/3zRz0+4tCTZQUqL+1LT+83/fNH9p2n95v++aOen3DQeUppSm/2laf3m/75pyXdvLwsgB9DxS54PqLQaVphFWStRMtU0JogIrRi/1Kf7oqiRWhEP3Kf7orNkWKjj96/wDvGnqtDD96/wDvGmXMvkWzOOvQVd7K7LRWvb7YTFEee7VmEljknJ96luFgHlmGVpCyAyblxhu4HqPeoq4JTcndiYUUUVIgooooAKKKKACiijFABViKeKO0nhe2WSSXbslJ5jwcnHrnpUFFFrgFFFFMAopaKYCUUtGKAEopcUYoGJRS0UCEopaSiwBSYpaKQCUUtJikAUUUUAFFFFABRRRQAUUUUAX9PnuCzIqNKiKWbAztUdT9K0DhlDKcg1hRzSw7vKkdNylW2sRkHqD7VpaZMXiaI/w9K6KE3flew0ydhV2Ifuk/3RVVxVyIfuk/3RXRJDsVmH71/wDeNVNW4t092q4f9a3+8ap6x/x7x/739KVX+GxvYyaKKK4CAooqZ4YBZJKtxumZiGh2/dHY5oAhooooAKKKWgAoopaYCUtGKWmMTFFLRTAKKKMUAFFLijFOwCUUuKMUWASilxRigBKSlopAJRS0UANopcUUgEpMUtFIQlFLSUgCiiigAooooAKu6V/x9kf7JqlV3Sf+Pz/gJq6fxoa3NNxVyL/VJ/uiqrircX+qT/dFd8imVT/rX/3jVPWP+PeP/e/pV0/61/8AeNUtZ/494/8Ae/pU1f4bG9jIooorzzMKKKKACilopgFFFLTAnubOW08rzdv71A67WzwagpaKEAUUtTzRQLDA0Mxkd0JlUrjyznpnvxzVDK+KXFLtNFOzQCUUtFABRRS0AJRS0UAJSUtFACUUtFACYpKdSUgEopcUlIBKSnUlIBKKnFnO1k14I8wI4jZ8jhiMgY69qgpCEopaSkAUUUUAFXdJ/wCP3/gJqlV3SP8Aj9/4Caun8a9Rrc1nq1H/AKpP90VWk71ai/1Sf7or0JGjKp/1r/7xqlrP/HvF/vf0q6f9a/8AvGqWs/8AHvF/vf0qKv8ADYnsZFFFFeeZhRRS0wCiinLjcN2duecdcUxiUtST+R57/Zg4iz8nmY3Y98VHTAKXFFORDI4VQSScADvVJNuyAltLSS7mEUa5J5JPAA9SfSujs7awtZBaxxxzTTRgwXUnKl/QKeADyvPOcU2J49EjjtJAksN0pFyyjn3UH1U8/Wq5t3jkk06Rgzg+ZbyA8EkZ4Pow/Wu+MVTfsvtNbmsIpJVHquqNKC6t7h8XljAUkHkSgxhfJkz8rAjBAOP51mavoK21uLq13FASs0TfehcHkH1HTBq0ZxPGt+4yjgQXg757Nj36/UGtC0unXc07Kzw7Y5mIyGX+CT3H8J9iKtTVRXmvL0Zs6MX7i9V5o4jGODRWtr2mGyui6JtikyUGc7eeVJ9R/gayq8+1nZmE4OErMSilxRiixAlFLijFFgEopcUUWASilpKQhKKWigBKSlopANopaSkAZOMZOPSkpaSkAlFLSVIhKKKKQBV3SP8Aj9/4CapVd0j/AI/f+Amrp/GvUa3NeSrUf+qT/dFVZKtR/wCqT/dFehI0Kp/1rf7xqlrP/HvF/vf0q6f9a3+8apaz/wAe8f8Avf0qKv8ADYnsZFFFFeeZi0UUtUAUtJS0xhS0UtMArb0CG1idru9YomfLibHRyPvfRev4iseGNpZVjQbmYgAeprcvRDNaCztgPMsAckf8tR/G31B/T6V2Yem2nPtt6gpJSVyJY3WebTbk4ZnPlknhZO3Po3T8RVm0t5tUsxborfa7NsIo6lM8j6qefoTUWxtW09JEGbm12o2Orp0U/UHj8RWzc3q6KsNxbIDdyHZet12tjlB7EdT65FZuTqQ/vRPQp04wm2/gY8R6ZYP513MZlvAY544CNsb8Zy3qDhuKkjudMTck1rPG1sDDMokDb4j7EDof5isOeJYrqS0U7re6CyW7Hseqn+ampRN5lrFeMu54MW9yh6un8J+uPl/AVpo2pt6S39S1VcbwS1jt6G9f6ObnT2hWWOdPlCTKehI/dsR/DuHyn3xXASxNFIyMCCDgg9q7TTb97AHJ81bYbXHaW2c9fwJB9s1T8Yadbbk1C0IxKSsq5yVfrn6MMEH61FSMr3fowrQjUpqcTlKKWiszzRKKWigBKKWigBMUlLRSASkpaKQCUlLRSEJSUtFIBtFLSUgEpKdSVICUlLRSEJV3SP8Aj9/4CapVd0j/AI/f+Amqp/GvUa3NeSrUf+qT/dFVZKtR/wCqT/dFehI0ZVP+tb/eNUtZ/wCPeP8A3v6VdP8ArW/3jVPWf+PeL/e/pUVf4bE9jMb7P9mTb5nn7jvzjbjtjvmo6SlrgRAUtFLTAKWkpaoApaKUDJxVJAa2hPHZStqMsayCDAjRujOeg/LJp16n2C/jvbTmCT54s9x3U/TkGpngjOmLpyqFukXzzjq5I+79QuCPxpdEjOqxHSiAZGbfbk9n7j6EfqBXXXUqKhbp+Zvh0qqdN9djR08RaAw1YZaK4GLdPUH73/fPT64rMZPKv5rKWTMVwAEkPTPVH/z6mrGoXKXsLadCMLZLm39WA+/+JOWqtt+3aOHXmazO1veMng/gf51N+Soqq2kdErTg6C+yOj3XWlvAykT2RLr6hCfmH4HB/E1asw9xdrJ5bGG9UxT7VJCt3P54b8aktzFYvba1cqWE3yvbrwXIGGz6KRz70t1cz/aJdOSTZbzASWoj+VfVenqOPrXTGjGLdKT0lqjH2jcY1VutGKttd6a4a5tpA1oximVlOHiPB/Dk/mKk8lP3llPJmLATzD3jPMb/AIHg+xpkWq3IghvxLIdn+j3S5+8MYBI+nH1Wr8Jt9QiMc5SK4tPlLKuEmgb27EE59OaajCqrr0f6G0W4Pl36r06nFXMD29w8Ui7WViCPQ1FXReItOkRPNdcTQN5M/ucZR/8AgS/yrnsVwuLi7M5qsFGWmzEopcUYpWMhKSnYpKAEopaKQEhij+yiXzh5m/HlY5x65qGlpKQCUlOpKQCVNeWj2Uqxu8blkD5jbcAD/WoaMUhCUhpaSkAlTPalLOO582MiRiuwN8wx3I9KhoqWIbRS0lIBKu6R/wAfv/ATVOrmkf8AH7/wE06fxr1GtzXkq1H/AKpP90VVkq1H/qk/3RXoSNGVT/rW/wB41T1n/j3i/wB7+lXD/rW/3jVPWf8Aj3i/3v6VFX+GxPYyKKKWuAzClpBS1QxRS0lLVAFXdKtkur+NJW2xD5pD6KOT+lU61bS3li0S5vFHDssWQeQOp4/IV0YeHNP0E3YdrEclpqxuY3LJIRLFJjGVPI/Lp+Fake3TLU63CdjXXywY/gb/AJaH8On/AAKqOn51WxNgRumiJkgHdv7yD69R9DVm/kDIdEXGIF/d47yjlvzyR+AohN1b05dT0OVUl7eO3Qrai3l3cGrWwCrP8+B0Vx95fz/Q1d01INPvzqEq7tPkX/V5/wBYG4Kfh/SqekRPqVvNpigtIf3kI/2h1H4r/KpLuVbiyNjA25bD54zj74P3z+fP0row0b05Rl02MK0rTjVj1JrvymuZLIvI807HczY27hzGV9scfjVVXa60sLyJ7JtwPfYTz+Tc/jSTZvNKiulY+da4ikPfb/A34dPyq5ZQTz3sOowRBo5AfPU8KD0cEngAjn8fasnJ1KfM370TWMOWryr4ZDIJYzcCST5be/UpN/sP3P4HDfjT4ZHs5MyrmSzYxTJ/fiPH+fqKvHTtKtJ5bCW7kmEwD27RINpOPl+YnuOOnWpFj0y8SO7W5kjdB5Fys0fBGMAkr06Y6dRV88XLm6S39TWNGaXLf3o7ehZg8m9ibTbtskKIUuD/ABRtzET9Dxn3xXEX1pJZXclvMpR42Ksp7Eda66SwnsodlwhZLcFDIvKywMeCD32k5/GsjXbaWVBdyMXmVvKnbOcsB8rf8CXH5UVHzRUuq0ZNWm7W+aMCinVJb2811OsFvE8sr/dRBkmsNjgIaKcRjikoASkpaKQCUlLT5YJYQhljZBIu5Mj7w9RUhYiopwRmOACTVmPSr+UZjtJmHshq1TnLZCuinSVebR9RAJNnNgDJ+Q1UeKSM4dSp9CMUpUpx3QXRHRSkYpKyAQ0lLSVICUlOpKkBKu6R/wAf3/ATVKruk/8AH7/wE1UPjQLc1pKtR/6pP90VVkq1H/qk/wB0V3yNGVT/AK1v941T1n/j3i/3v6VcP+tb/eNU9Z/1EX+9/Soq/wANiexkUtJS1wkC0UUopgFLSUtUA5Rk1sy3QspoLNwTEkeyZQepblvxHH5VW0C0W91i3ido0TduZpW2qAOeT2HFWtethJN9vg2lJnbcEOQjg/MPp3Hsa66dT2ML9WUqTmm10LWiWrWGsvcbl222JEdjhWJOE59CSPyNV9diNrqwu4GGyQiRGXkZzzj6NmrdwT/wicMIP74HzW45MWdq/kST+NVdNifVbB7BctPEfMhX1zw4/kfwNZTi1UU47M7lZ0vYPfcsK40zbrFv8jXP+oH91v4/y6fjVa+ZbTUor62XEMwEir2weGX8DkVJcslzBJpsbbvsg3REfxEff/Pr+FMsEbU7BrEAtLETJEB1I/iX+R/A114qThOM47HNh17SLpPfoW9KtFi1R1Y/8S+WMmRz0ER7/UHp7ipLu6Mc0uiKBBbOf3fP3n/hdj3J/LBovpUj0r+yIHzNaHe7A8SH+JR7L2+pqgSNS0xSD/pFouD6vH2/75P6H2rBtQqKql7rOr/l26KfvIkjD3ti9s4IurTLRj+Ir/Ev4dR+NSQXKrKLxgTFMPKulHYkdfx6j3FMtYrq9K31rkXNuR5xHAA7OT29DWrdw6UCl9C2IJF8u6igUsA/U8np6j6V0KjZuD+GWxiqjklNfFHfzQWWoT6aHt5cXEcIw0ZPyzQH0/PII9av3elW5tC0M3mWkyiMueqKeY2b6HjPoaracscc9t9hvwt5Ad9k80fyyKc5Q9R3PB6cirVos9jIqyRF4nDbYicrLGf9ZFnuR94d6J0p219H+jOulUT03T2/VHB3MD29w8UilXRiGB7EdaYjvGwZGZGHQqcGur8XaNsSPUrdhLDKAPMH8XHBPuR19xXJ1y+TOKvSdOdh0SLJOiSSCNGYBnIztHc0Tokc7pHIJUVsK4GNw9abSUWMBKSnhWIJCkgdSB0oSNpXCICSegFK1wGqpdgFGSa200J7cWz6ixzPxFAG+bGcZb+6P/r1dsNKfT8wNBu1KVhEmf8Algep/wCBAflmtC40oC3udRu72K2WIC3t45DmRhjBYKOemTz611xjCjJc+r3NYUZTpuXyRm2moJayXdzZRx29tApEYAyzMeFyTye5/CswXcsemzTNK5kuG8tSWJ+Uct/QVsXn9k2FjBYhbiV5P3rhdqEk/dB69uce9QX8ujtcQ2Mdtc/6OAh/eqctnLdvXj8KyhiJ2lU6dDerh4pRpcyuUkuJbPQWYSMHupNowx+4vJ/NiPyptrqNzFps8sziUMRGiygOM9ScH2FaGsQ6VNMlnFePF9nQRjzEyMjJbkH1PpVfVdEuoLG2igAnRUMjtCdwyx7gcjjb1Heow9WUVKbZOJoSbUY6pFewisdWeRJ4RalI2cyw9AAM8oevpwRVOXSnIZ7SRLlF6+X94fVetWrWM2miXU7Aq0zLCv0+838hWdZ+Y95GsbEOzgAg4IyfWlCqqsuWa+4wq01TjHuViCOopDXQz6rYz3t0t7ZxybwyRzRqAyc8MR/F0+vNZN5p72yLMrrLA5wsqdCfT2PsaVWhy3cXdIwTuU6SlpK5ShKu6T/x+/8AATVKruk/8fv/AAE04fGgW5rSVaj/ANUn+6KqyVaj/wBUn+6K75GjKp/1rf7xqnrH/HvH/vf0q4f9a3+8ap6z/wAe8f8Avf0qKv8ADYnsZFLSUorhIFpRSUoqkAtFFKBzVLUDUtbeSPRLq8C/K7rDnPTPJ/kB+NWfDY+3XJ0tyMXZCIT/AAyZ+U/0/GmPdCx+zWrDdGIv3y+u/k/iBj8qsafbHS57u83ZEEf7px/EX4Uj8CT+FdmKglTVumhvg2/ar+tCPULwW+vsMHyIz5O094wNpH8zUmlhtE1KW9wHFrgxknhyfu/mMmoNYUXscOpx9Zfll9nHU/iMH86n1AFtAtYx/rYOZvXDfc/IZH41eEtKk01sGJbhX5l1K2oIdO1YT25zGSJYW9VPI/wNadqF0YnWIgAHI+yq3TceT/3z0/EVUsoW1nTltUXdcWzZjHdkJ5H4Hn8TU2oTR3cB0mHDfYx+4I/5aEf6z8zyPpXPTbqxdJ7nS0qT9utun9eRV1AG1vor61P7uUebHnt6qfocip7W2MV1HqUDmK0zuZyM7D3T3PbHcGotGH9o/wDEpkxmVswseiP7n0PQ/nUlzdLYytpTIxtEYrID1Z+7j39PaunDJcrhV26HPWb5lVh1LGo3A2peaQvlWStgw5zsY9n/ALwPY/hUVgsvmmewj86NxtmtiCTg9RjuPQjpTdNsryK6V7Rllt3BzIR+72994PT6H8K0Te6ZE3l6VM1lN0MxUndx/CRyg9sfjWc6k03TqK6OmnTjO1WL5X+ZYt9BZ1CqyJHI24280wWaI+qjqfyrodK0u6mlZIZ4Lo7hvUPgyEdG2kArIPUcGsCG1gjIfU72zmc4Koqv5je5IGR/Ount9cuNNWKKCB5ZyMLDGmxYzj+J3JYn24rpjGUbK93/AFubx5LN8tl6l658I309pPaxWzNBOMNGVOY265/A8j2JFcnF8JdZLsbqW2tAOvmzDP4AZrpbX4g6zHfLBBbrdszDd+93g/7KjP610WrXmmXenvqgtFaWP5bjagZ4TjqezD3xionTmp+8lqS2q1r2a7/1Y8/X4UgOVl1XYB1f7JJs/wC+jgUy4+F9tEm6PxFYNzj5iQPzGcVpbdTud9/ZeIZbi0BIdGiO4KOxiJwf+A5qnaeINAkuW+z2zWt3jCzzZ8pz33RqcL+JNV7J2u/0M+Sje1mZFx4C1yxiljtJ4J0nAVxBOrbx1HBwT+FWPD/hO+0p1vri3Iuhu8qGVSNuOAx9Bn+RrsfDba7fX6WktrHawp+8dordDDKvXpjvxyDXZ3qzTJ5MkNuiD5fLnICt/ukHIwBn8ayShCXu9Q9nGFRXR47e38dhDJ9jzLMpMEdyfvSSk5kdfQds9TkVjrp13f3kcXlStb24JlfacE9WOTjk8CvWtR8CpcW4l0eNbWeJWEKTYfkn7wbmvP8AWPCniW0j/s8QTSs7B5pd3DdcDr90Z69zVfu3F2d2/wAEOTdSV1tH8zBTT7+a9uNSkt2Ih+cDg/N/CMf56VW02xuLeeXULqF1S2HmHzFPzN/COffn6A0t/pt5H5VlDbylEYgtsP7x+5H8hTr3UbjTLSPTra4f5W3zEHIL4xj0IHT65qK0qFlSic0IVIydaaMq3jN5qCh24Zsux9OpP86WXUZ31FriJ2Ql8qVOCB2rThvYItNeW7tl825BjSSL5HVR95vQ56fnUOn6INRvY1s5hMhb5xjDovc49gO1VUo8tLlhr1OenKUqhoahqVu1haWeowb2aPzWliwrjd09m+UDr+dVbLRtsjahZyrcW8CNIWA5QgcBl7c49qy9XuftWoSyBSqlsKv91RwB+AAqxp91Np+mz3MbsjyOsSken3m/ktcmHg1O/bU669eE5OMlddzKk3bzu61qvmHw0Aes1wevoq/4mpRJY6wMShLW7PRwMRyHPcAfKffpSeIIXsreyspOHjhLMAQeWYnt7AVzyk2xxpKnCU07qxhUlLSGg4RKu6T/AMfv/ATVKruk/wDH7/wE04fGgW5rSVaj/wBUn+6KqyVaj/1Sf7orvkaMqn/Wt/vGqesf8e8f+9/Srh/1rf7xqnrH/HvH/vf0qKv8NiexkUopKUVwkC0opKUVSAWpbcqLhC4yoYbh6jvUVKKpO2qBGnrkDJqTyq2+Ob95G/8AeU9D/T8K17olvB9vD/y2VjMw7mLO1fyO786p6VH/AGvZ/wBn4zcRtvg9wfvL/X86be3yQ62QmGt4/wBzgdGjA2/r1rWlUcqnLPrud04RhTdSGz2JfDMa6jK+lSnAnwyH0dcn9RkfiKrC8DavL53yQzko4P8ACp4H5cflUkUb6R9qlDfMGEUbDPOed35AfnTNYhWSeO+iH7q6Hmcdm/iH4H+ddDbwzUe+phb21K/VF7Qy2iXFxezLk258sJ2ZmyPyxk/lWfqMRstRE1u5MbEPC/qvY/0P0rS13/kE2kSEebAo+0gdd7AbST/u4H1qHRo11uJdLkYLMpLQOe3dl+mOR7/WsXBxqqUdmdLcZQ9g91+YtwiQacNTtxtkusqVHHlf3vwY9PxptvNDrKxWtySlyuEjmxncOyt/Q1Unvnhv32pmIDyhG44KDjBHb/Gta0sbWHT21C2lVJpcxwwzMAQcfMwJ4OM4Hua6sSlV+B6o58M3GTUtupJdwahotr9jsFkZX/4+JIxvSRv7uRkYHv3pbO3u4YhdyaPFLPJ80WYWAH+2cED6VU0zT9TWVriRZY4IgHcq23dzwuc9T/jV+ETXMkuo6xfIYYufKEhk3N/CgxwPz6Cqpxr0abb/ABNXKjXqJa2LqGTTITNc3dta3s3KKigugP8AFxk7j25qhdtp8Aa3fULqW5kA81/KztB528tn61XF5YqZNSmWe4bfiPewUM/rgdhx+lO0+bToIX1O6tHDK2IQJc7n9SCOcdfriqkpwjec/eZSqQnLlhD3UWGs7bT4Ghsr2P7bKPm8wbGRT/CDyMnv+VXvDOvap4TnM18zvavlPsz8+aO+M9B71gW9hHqNw9zHdb0XLyo/yyHnt2JPtSx6rd3VytrNbrNDkIlu4OE7AKeq1moToRc563D20K0lCKsei6vYf2jLDrWgpFMjKGjRXMToPbGBgdDnpWZLqWkPdCM6RDJqScSZycH1UcB8e/4ZqDTdZtLNBpmnX4iG8lmlG7DEYIU4wynoQetdj4e0W1t7ttQvRFG0K73Ebh0gx2AOevbHSlCVOqm530O2XtKcVy2Zt6ajaV4eSXU71VhZd8okXYEXsoUdDXFeJfiCLTE2g2cbwyDYJpcuQfTaThT9c5rJ8c+MIPEs7xQLOwtSf3IkAUj+8MDk+tcfYeI5NPkKwW8SQuMSJjJcf7x5B9COlOVL2a5pPfocXtlztS3f3L/M66z8f+KrpAs119mOcxzSqiKT6MCOnvitiz8ezXSSad4k+wzq3BJYAg+oI4rzLVbYnbe28rzQS9Gc5ZT/AHW9/wCdQW9ylxGtrcnGOI5ccx+x9V/lVwq0KmijZ/19xg5VKM9df66HrN14eaWBpvC90sErJuKu+5nH+w/IYfQZrjdSsbOxSH+3IwZmU7zbgK24HgAj5WGOpPNZ+ka5qfh+6FtI0qxqwYBHwUP95e34dDXcprGma/bm21iCLzpV/dXAysdx9cdGrJKnKdpLU7+adWF09DzrULM6pK82nyeeiDiFVw8ajoNvcc9RSQb9G0x5y2y5uRsiwcFUz8ze2SMD8a6DUtHtNFuS9raXP2hfmSGWQY+qEcuPpg1hXWrprkx/tQ7JuguFXnjoGXpj6c1yVo1Yy5pGajSjtpIoi+ivsrfqS56TqBuH+8P4h+tTazZSWVrawKQ8W0vvX7rM3P8ALFKmiS21z5tyAbWNfMMinKuvYKe+elUxqs4uZJGw6Skl4mGUP4e3au2NROl+83fU8ucJRlZlW3VmnVV+8TgfWr3iKQNqssanKw4iGOmFAX+lX9Jsbea8S+tn/dW486WJzlo9vP8AwIZx/WsG5kaa4d2OSxyT7151Sm4TszpTtQ9X+RDSGlpDUHOJV3Sf+P3/AICapVd0n/j9/wCAmqh8aBbmtJVqP/VJ/uiqslWo/wDVJ/uiu6Royqf9a3+8ap6z/wAe8X+9/Srh/wBa3+8ap6z/AMe8X+9/Soq/w2J7GRS0lLXCZi0opKBTQx1FJS1QFqwu5LK8iuImKvGwYEHHNW9Ztliu1mhJME4EkRP909vqDkfhWXXR6PCNYsfsjH5rZ/NH/XP+P8sA1UYtzVjppvmg4P1Q3Vv3mi2SdZLZdsv/AALlf04qfwxGuoJJaTAMkWbhc/7Iyw/EfyFZkV4JtSmWX5YrklGH90Hofw4q7bNLounSScxzyyiMewTlv1wK68baaU4+gYJ8tTXYqf2gzanNJc5dJyRKPUH0+nb6VNJA2kWsrhgWuDsjcfxR9SR9eB+dN1OzE9xFeWqjyrs5UD+F/wCJfwP6Gpbm8t52Gmzv+5tx5cM2PuEdT/uk5rXCyUqWvojLEKUarJrNbfxDMiTuIbvgecfuPju2Bwcd/wA6dq2mX09yqW1uz20Y2RGL51wPcdycn8aYlhNpOlS3jjLTZihdDlcdWbP0wPxPpVXSmmV5LvlhD8wUfxP/AAj+v4Vy06E3UsjtnWgqaU1q+xpT6DeRJDYuI4AMNKZWC7nPb1OOn51PdQ6bCYNKE0s7xNhhENqs5+8SW546dO1VtNsbuNZtUvHEG0fJJMcEyN0OOpxyaihGn2ltLdyXE00suY4zGgXGfvNk8+3TvXUqVStUvN2iiPa06NP3Fqyy95pt5fR2Vpp4aFDsQtM2cd27D3o1CTSdRnjtbd5bdYQI48/vFbnk8cgk5PejT4LFbF2hNwlzdnyIchW/3umOvAqtHpU9ilzfDEvkExrs5KydOR1GP54qFQdWre+iHLEezpqLWrG6vYTackdpEQ8QO5pUOVd+hwfbp+dWl1Aadpw+1xCS6uE+VwQrpGff1Pv2+tVNBuJYrhp5GzbRDfKrchh2GD1JPH41bS803Wbt59QtpY9oLSPbvgYHQYIOOwHNT7WrOpyrYcYUow507N7D9GsLR7iGSF7r7TcPtgRUUlR03Zz+XHvXoev67Y+E9Gt9AeEt58QMx3Zdcnjnv6/jVTwHYWs8sutNaGCFQx82R8sEUcheAB6ce9eceLtbk13xBc3jMdrOSoPYdh+WK6Ks046KyX5/1r9wRf1Zd3v/AJC3mlTW961xpkv2qFW3JNFyce46g+tNutFuruxGp21sRGX2Soo+6/qB1wf0rJiuJYXDxyMrDoQcGrJ1vUihX7bPtbgjzDzXHGpKMXF6oxk6M3zO6ZpaZaXVlu+2iOK1lGJEuG2hh7Drn0IFQzzaLZTN9njkvMH5Wl+Rf++RyfzFY8k8khyzkk9yajrDk1uy3iUoqMVt31NebxLeuFWPyokQbUVIlG0dcAkE09fFN60Bt7gRTwk7irxjk+uRgg1iUU2le/UyWJqrqehaZ4l03UbAWl0VjZTuWOdiUY9tr9Ub3PXuaqazpems6tLBPE7/AOrnDALIf7r8fKR6jOa4cEqcg1u6T4mktU+y30YvLNhhopCeB6qeqn0roWKqR31Rqp0qy5amj6MV9ZltN2nS2qrZ7svbt/Ef727+971SvdNRo2u7FjLbZ5JHzRk9mH9ehrWjgsNVQ263a7OsfnELJF7Z6MPXH1qO206fQ71jd3UMUQBDbXWTzF9Ao6g+9ZYhqX7yL+RVOnJ/u5q67lKBTY6FNK/D3TeUg7lRyx/kKxScnPrWjrGojULotHEsEK/LHEvRF9Pf61nGudX6nPXkm1GOyEpKWkoMBKu6T/x+/wDATVKruk/8fv8AwA04fGgW5rSVaj/1Sf7oqrJVqP8A1Sf7orvkaMqn/Wt/vGqes/8AHvF/vf0ooqKv8NiexkUtFFcKMxaKKKYxaWiiqAWr2kXpsdQim52g4cD+JTww/EE0UU+hpTk4yTQ6/smtNSMQO9cgow/jU8g/iK1/E586C2KOGNtGsM4HaTqW49f6UUVvh/fvF9jqrRUFPl7kfhu6SGO5NyxECrkNtyUkPCsPcZNZ9xps8N8sWN+/BRk5Dg9CPWiiit7kYpddRUIqrH3ujLmp6hNaXa2trM6JbKIshupHU+nUmpL3U9RWCCx+0SbseZKFOPmPQHHoMfnRRW1KrOOHbTMqkVPEWZau9M1CeGCyiicrEMyuxwPMbGcseOBgUl3oge8isIr20/c4jVRLnc2eTwPU0UVzxqS9i3fc9Sph6ftVdDNb026Eqx2q+bbWq+WrwsH6HknHTJJNUrqaSzuoLZGYC3++VbBZjy3P6fhRRWlCbjRk1ucmMpR9omamqajapAlrLa7PNHmy+U21gT90HscD+dLaWliz2+nQpcSSykSSqcDHHAOOuBk/U0UV1UKsvYufUzlBSxSg9juPFGpnw54ESxQrHcX3yhEH+qiH8P8AnuTXjrMWYk9SaKK5Z7hitGkJSUUVmcYlFFFIBKSiikAlFFFSABmXocUGRj1NFFILsZSUUVIgpKKKQCVpaRMA5g8pMklvMx83TGPpRRTh8a9Rp6mjJVqP/VJ/uiiiu+RbP//Z", "cinema": "data:image/jpeg;base64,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", "play": "data:image/jpeg;base64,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", "lab": "data:image/jpeg;base64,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", "space": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCADIAUoDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDyqX/XP/vH+dNp0v8Arn/3j/Om13GQVKbmY2wti58pW3Bff1qKigAooooAKKKKACiiigAooooAKfsTyd/mDdnGzHb1plFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAVpw/6lP90fyrMrTh/1Kf7o/lQwM6X/AFz/AO8f502nS/65/wDeP86bQAUUUUAFFFFABRRRQAAEnAGaCMHBqS3uJLWdJ4iA6HIyM02WRppWkf7znJxQA2iiigBxicRCXYdhON3bNIyOoBZSA3QkdaXzHMYj3HYDnb2zSvNJKqK7lggwo9BQAyiiigAoopUAZgC20epoASig9aKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAop0QjaVRKxVCfmI6gUsojWVhExZAflJ6kUAMooooAKKKKACtOH/Up/uj+VZlacP+pT/dH8qGBnS/65/wDeP86bTpf9c/8AvH+dNoAKKKKAJrlIEZPIkMgKgtkYwfSoaKKACiiigAooooAKKKKACinALsJJO7sKbTAKKKKQBRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABWnD/qU/3R/KsytOH/Up/uj+VDAzpf8AXP8A7x/nTadL/rn/AN4/zptABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRSgZ74pKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACtOH/Up/uj+VZlacP+pT/dH8qGBnS/65/94/zptOl/1z/7x/nTaACiiigAp8TIsyNIu9AQWUdxTKKAJLhonndoUMcZPyqTnAqOiigAooooAKKKKACiiigAooooAKKKKACiiigB8qKkhVHDj+8KZRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAVpw/wCpT/dH8qzK04f9Sn+6P5UMDOl/1z/7x/nTadL/AK5/94/zptABRRRQAUUUUAFFFFAAOSBV7VLCGweFYbtLkSRhmKfwH0qjRQAUUUUAFFFFABRRRQAUUUUAFFFFABRSqCzADqaGUqxU9RQAlFFFABRRRQAUUUUAFFFFACoFZ1DHCk8n0p0yokrLG29QeG9aZRTvoAUUUUgCiiigAooooAKKKKACtOH/AFKf7o/lWZWnD/qU/wB0fyoYGdL/AK5/94/zptOl/wBc/wDvH+dNoAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKluGgZ1+zoyLtG4Mc5PegCKiiigAooooAKKKKACiiigApVG5gucZOMntSUUAS3MIt52iWVZQP4l6GmtIGiVNgBX+LuaZRTuAUUUUgCiiigAooooAK04f9Sn+6P5VmVpw/wCpT/dH8qGBnS/65/8AeP8AOm06X/XP/vH+dNoAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooqSKJXjkYuFKDIHrQBHRRRQAUU52DnOAD7U2mAUUE5PSikAUUUUAFOkKEjYCBjvTaKYDmZSiqEAI6n1ptFFIAooooAK04f8AUp/uj+VZlacP+pT/AHR/KhgZ0v8Arn/3j/Om06X/AFz/AO8f502gAooooAKKKKACiiigAooooAKKKKACiiigAoowcZwcetFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABWnD/qU/3R/KsytOH/Up/uj+VDAzpf8AXP8A7x/nTadL/rn/AN4/zptABRRRQAUUUUAFFFFABRRRQAUUrKynDAg+hpKACiiigCTz38jyeNuc9KjoooG23uFFFFAgoopzuXbJA6Y4FADaKKKACiiriPp/9lOrxyfbt42MPu7ff3oAp0UUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABWnD/AKlP90fyrMrTh/1Kf7o/lQwM6X/XP/vH+dNp0v8Arn/3j/Om0AFFFFABRRRQAUUUUAFFFFACkljknJpKKKACiiigAooooAKKKKACiiigAooooAkhgeffsx8iljk44qOjJFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFacP+pT/dH8qzK04f9Sn+6P5UMDOl/wBc/wDvH+dNp0v+uf8A3j/Om0AFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUU94ikaPuU7x0B5FOwDKKKKQBWnD/AKlP90fyrMrTh/1Kf7o/lQwM6X/XP/vH+dNoooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAqSAxCTMwJT0FFFA07O5GcZOOnaiiigQUUUUAFXBYKdKN99piyH2+Tn5/rj0oooYFOiiigArTh/1Kf7o/lRRQwP/9k="};
const $ = s => document.querySelector(s), tab = id => $(`nav button[data-p="${id}"]`);
const open = id => { $('#hub').style.display = 'none'; tab(id).click(); scrollTo(0, 0); };
const python = () => { open('studio'); [...document.querySelectorAll('#studio .pills button')].find(b => b.textContent === 'Python').click(); };
// title, note, picture, action
const GROUPS = [
['Explore in 3D', [['3D Worlds', '9 worlds to walk through', 'world', () => location.href = 'world.html'], ['Black Hole', 'Light bending, live', 'hole', () => location.href = 'blackhole.html'], ['4D Space', 'Tesseract lab', 'space', () => open('space')], ['Cosmic Visualizer', 'Standalone 3D experience', 'space', () => location.href = 'Index(2).html']]],
['Equations', [['Equation Movie', 'Swipe and watch', 'movie', () => tab('warpTab').click()], ['3D Textbook', 'Equations, examples and games', 'movie', () => location.href = 'book.html'], ['GATE EC Equation Library', 'Textbook equations with connected concepts', 'movie', () => location.href = 'Book.html'], ['Study Atlas', 'Connected GATE EC and JEST subject folders, guided lessons and equation links', 'cinema', () => location.href = 'study-atlas.html'], ['All Subjects', 'Formula reels', 'cinema', () => open('cinema')], ['Workbench', 'Test and save', 'lab', () => open('eq')]]],
['Games', [['Advanced Challenge Arena', 'GATE and JEST visual questions, MOSFET region lab and physics simulations', 'arena', () => location.href = 'challenge-arena.html']]],
['Lab', [['Simulations', 'Experiment window', 'lab', () => open('lab')], ['Python', 'Write, run, graph', 'space', python], ['Code Studio', 'HTML, CSS, JS', 'cinema', () => open('studio')], ['Scan and Solve', 'Read a photo', 'movie', () => open('ask')], ['My Library', 'Your files', 'world', () => open('lib')]]]
];
document.head.insertAdjacentHTML('beforeend', `<style>
nav{display:none!important}
#hub{position:fixed;inset:0;z-index:12;overflow-y:auto;padding:18px 14px 40px;background:radial-gradient(circle at 50% 0,#3a0d55,#05070d 60%)}
#hub h1{margin:0;letter-spacing:8px;text-align:center;text-shadow:0 0 18px #00d4ff}
#hub h2{margin:22px 0 10px;color:#ffd700}
#hub .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#hub .grid button{padding:0;overflow:hidden;text-align:left;background:#0e1020;border:1px solid #00d4ff66;border-radius:18px;box-shadow:0 10px 24px #000,0 0 16px #00d4ff33}
#hub img{display:block;width:100%}
#hub span{display:block;padding:8px 10px;color:#f8fafc}#hub small{display:block;opacity:.7}
#homeBtn{position:fixed;left:50%;bottom:12px;translate:-50%;z-index:11;border-radius:30px;padding:12px 26px}
</style>`);
document.body.insertAdjacentHTML('beforeend', '<div id="hub" style="display:none"><h1>ALIOTH</h1></div><button id="homeBtn" hidden>⌂ Home</button>');
const show = () => { $('#hub').style.display = ''; $('#warp').style.display = 'none'; $('#homeBtn').hidden = false; };
GROUPS.forEach(([name, cards]) => {
  $('#hub').insertAdjacentHTML('beforeend', `<h2>${name}</h2><div class="grid"></div>`);
  cards.forEach(([title, note, img, action]) => {
    const b = document.createElement('button');
    b.innerHTML = `<img src="${IMG[img]}" alt=""><span><b>${title}</b><small>${note}</small></span>`;
    b.onclick = action;
    $('#hub').lastChild.appendChild(b);
  });
});
$('#homeBtn').onclick = show;
$('#back').addEventListener('click', () => { if ($('#warp').style.display === 'none') show(); });
const relabel = () => { if ($('#back').textContent === 'Lab tools') $('#back').textContent = '⌂ Home'; };
new MutationObserver(relabel).observe($('#back'), { childList: true }); relabel();
$('#intro button').addEventListener('click', show);
if (location.hash === '#home') { $('#intro').className = 'gone'; show(); }
})();
