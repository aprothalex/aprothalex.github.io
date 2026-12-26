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
function card(q) {
  const d = document.createElement('div');
  d.className = 'card';
  d.innerHTML = `<b>${q[1]}</b> · ${q[0]}<code>${q[2]}</code><p>${q[3]}</p>`;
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
const make = (tag, parent, html, cls) => { const e = document
