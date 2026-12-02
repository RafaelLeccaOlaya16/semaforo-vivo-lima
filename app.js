/* ================= util / store ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const ROLES = { inspector: 'Inspector', admin: 'Administrador' };

/* ================= AUTH ================= */
let mode = 'login';
const auth = $('#auth');
auth.classList.add('login');

function setMode(m) {
  mode = m;
  auth.classList.toggle('login', m === 'login');
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('#submitBtn').textContent = m === 'login' ? 'Ingresar' : 'Crear cuenta y entrar';
  $('#authSub').textContent = m === 'login'
    ? 'Accede para consultar el estado de la movilidad.'
    : 'Crea tu cuenta con tu correo para empezar.';
  $('#pass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
  showMsg('');
}
function showMsg(t, bad) {
  const el = $('#authMsg'); el.hidden = !t; el.textContent = t; el.classList.toggle('bad', !!bad);
}
$$('.tabs button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('#showPw').onclick = () => {
  const p = $('#pass'); const s = p.type === 'password';
  p.type = s ? 'text' : 'password'; $('#showPw').textContent = s ? 'Ocultar' : 'Mostrar';
};
$('#pass').addEventListener('input', e => {
  const v = e.target.value; let s = 0;
  if (v.length >= 6) s++; if (v.length >= 10) s++; if (/[A-Z]/.test(v) && /\d/.test(v)) s++; if (/[^\w]/.test(v)) s++;
  const bar = $('#bar'); bar.style.width = (s * 25) + '%';
  bar.style.background = ['#dc3b3b', '#dc3b3b', '#e5a00d', '#16a34a', '#16a34a'][s];
});
$('#email').addEventListener('input', () => $('#emailErr').textContent = '');

$('#authForm').addEventListener('submit', e => {
  e.preventDefault();
  const email = $('#email').value.trim().toLowerCase();
  const pass = $('#pass').value;
  const users = store.get('sv_users', []);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $('#emailErr').textContent = 'Ingresa un correo válido.'; return; }
  if (pass.length < 6) return showMsg('La contraseña debe tener mínimo 6 caracteres.', true);

  if (mode === 'register') {
    const name = $('#name').value.trim();
    if (name.length < 2) return showMsg('Escribe tu nombre.', true);
    if (users.some(u => u.email === email)) return showMsg('Ese correo ya está registrado.', true);
    const role = $('input[name=role]:checked').value;
    const u = { name, email, pass: btoa(pass), role };   // demo: en producción usa hash en el servidor
    users.push(u); store.set('sv_users', users); return enter(u);
  }
  const u = users.find(u => u.email === email && u.pass === btoa(pass));
  if (!u) return showMsg('Correo o contraseña incorrectos.', true);
  enter(u);
});

function enter(u) {
  store.set('sv_session', u.email);
  auth.hidden = true; $('#app').hidden = false; stopSim();
  $('#avatar').textContent = u.name[0].toUpperCase();
  $('#uName').textContent = u.name.split(' ')[0];
  $('#uRole').textContent = ROLES[u.role];
  const h = new Date().getHours();
  const hi = h < 12 ? 'Buen día' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  $('#greet').textContent = `${hi}, ${u.name.split(' ')[0]}.`;
  startDash(u);
}
$('#logout').onclick = () => {
  localStorage.removeItem('sv_session'); clearInterval(tick);
  $('#app').hidden = true; auth.hidden = false; setMode('login');
  showMsg('Cerraste sesión correctamente.'); startSim();
};

/* ================= LANDING: simulación de cruce adaptativo ================= */
const cv = $('#sim'), cx2 = cv.getContext('2d');
let W, H, raf, running = true;
const COLORS = ['#4f9cf9', '#f5b50b', '#a78bfa', '#fb7185', '#34d399', '#e5e7eb', '#fb923c'];
const flows = [
  { ax: 'h', dir: 1, off: 20 }, { ax: 'h', dir: -1, off: -20 },
  { ax: 'v', dir: 1, off: -20 }, { ax: 'v', dir: -1, off: 20 },
];
let cars = [], light = { phase: 'h', t: 0, yellow: 0 }, spawnT = 0;
const ROAD = 84;

function fit() {
  const r = cv.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1;
  W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; cx2.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', fit); fit();

const C = () => ({ x: W * 0.5, y: H * 0.4 });
const len = f => f.ax === 'h' ? W : H;
const stopS = f => { const c = C(), m = f.ax === 'h' ? c.x : c.y; return f.dir === 1 ? m - ROAD / 2 - 14 : len(f) - (m + ROAD / 2 + 14); };
const pos = (f, s) => { const c = C(); const p = f.dir === 1 ? s : len(f) - s;
  return f.ax === 'h' ? { x: p, y: c.y + f.off } : { x: c.x + f.off, y: p }; };

function queue(ph) {
  let n = 0;
  cars.forEach(c => { const f = flows[c.f]; if (f.ax === ph && c.s < stopS(f) && stopS(f) - c.s < 200) n++; });
  return n;
}
function step(dt) {
  light.t += dt;
  const cur = light.phase, oth = cur === 'h' ? 'v' : 'h';
  if (light.yellow > 0) { light.yellow -= dt; if (light.yellow <= 0) { light.phase = oth; light.t = 0; } }
  else if ((light.t > 4 && queue(oth) > queue(cur) + 1) || light.t > 12) light.yellow = 1.1;

  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = 0.35 + Math.random() * 0.7;
    const f = Math.floor(Math.random() * 4);
    if (!cars.some(c => c.f === f && c.s < 40))
      cars.push({ f, s: -30, v: 0, col: COLORS[Math.random() * COLORS.length | 0], big: Math.random() < .2 });
  }
  for (let fi = 0; fi < 4; fi++) {
    const f = flows[fi], list = cars.filter(c => c.f === fi).sort((a, b) => b.s - a.s);
    const green = f.ax === light.phase && light.yellow <= 0, ss = stopS(f);
    list.forEach((c, i) => {
      let max = Infinity;
      if (!green && c.s < ss) max = ss - 4;
      if (i > 0) max = Math.min(max, list[i - 1].s - (list[i - 1].big ? 30 : 24) - (c.big ? 6 : 0));
      const target = 110;
      c.v += ((c.s + target * dt <= max) ? target - c.v : -c.v) * Math.min(1, dt * 5);
      c.s = Math.min(c.s + c.v * dt, Math.max(max, c.s));
    });
  }
  cars = cars.filter(c => c.s < len(flows[c.f]) + 40);
}
function drawLamp(x, y, vertical, state) {
  cx2.fillStyle = '#05080c'; cx2.beginPath();
  cx2.roundRect(x - (vertical ? 6 : 17), y - (vertical ? 17 : 6), vertical ? 12 : 34, vertical ? 34 : 12, 5); cx2.fill();
  ['r', 'y', 'g'].forEach((k, i) => {
    const px = vertical ? x : x - 11 + i * 11, py = vertical ? y - 11 + i * 11 : y;
    const on = state === k;
    cx2.fillStyle = on ? { r: '#ef4444', y: '#f5b50b', g: '#22c55e' }[k] : '#1b2530';
    if (on) { cx2.shadowColor = cx2.fillStyle; cx2.shadowBlur = 14; }
    cx2.beginPath(); cx2.arc(px, py, 3.6, 0, 7); cx2.fill(); cx2.shadowBlur = 0;
  });
}
function draw() {
  const c = C();
  cx2.clearRect(0, 0, W, H);
  const g = cx2.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b121a'); g.addColorStop(1, '#101c2a');
  cx2.fillStyle = g; cx2.fillRect(0, 0, W, H);
  cx2.fillStyle = '#1a2735'; cx2.fillRect(0, c.y - ROAD / 2, W, ROAD); cx2.fillRect(c.x - ROAD / 2, 0, ROAD, H);
  cx2.strokeStyle = '#e5a00d99'; cx2.lineWidth = 2; cx2.setLineDash([16, 14]);
  cx2.beginPath(); cx2.moveTo(0, c.y); cx2.lineTo(c.x - ROAD / 2, c.y); cx2.moveTo(c.x + ROAD / 2, c.y); cx2.lineTo(W, c.y);
  cx2.moveTo(c.x, 0); cx2.lineTo(c.x, c.y - ROAD / 2); cx2.moveTo(c.x, c.y + ROAD / 2); cx2.lineTo(c.x, H); cx2.stroke(); cx2.setLineDash([]);
  cx2.fillStyle = '#ffffff30';
  for (let i = 0; i < 6; i++) {
    const o = -ROAD / 2 + 6 + i * 13;
    cx2.fillRect(c.x + o, c.y - ROAD / 2 - 14, 8, 10); cx2.fillRect(c.x + o, c.y + ROAD / 2 + 4, 8, 10);
    cx2.fillRect(c.x - ROAD / 2 - 14, c.y + o, 10, 8); cx2.fillRect(c.x + ROAD / 2 + 4, c.y + o, 10, 8);
  }
  const hs = light.phase === 'h' ? (light.yellow > 0 ? 'y' : 'g') : 'r';
  const vs = light.phase === 'v' ? (light.yellow > 0 ? 'y' : 'g') : 'r';
  drawLamp(c.x - ROAD / 2 - 26, c.y - ROAD / 2 - 24, false, hs);
  drawLamp(c.x + ROAD / 2 + 26, c.y + ROAD / 2 + 24, false, hs);
  drawLamp(c.x + ROAD / 2 + 24, c.y - ROAD / 2 - 26, true, vs);
  drawLamp(c.x - ROAD / 2 - 24, c.y + ROAD / 2 + 26, true, vs);

  cars.forEach(car => {
    const f = flows[car.f], p = pos(f, car.s), L = car.big ? 30 : 20, Wd = 11;
    const ang = f.ax === 'h' ? (f.dir === 1 ? 0 : Math.PI) : (f.dir === 1 ? Math.PI / 2 : -Math.PI / 2);
    cx2.save(); cx2.translate(p.x, p.y); cx2.rotate(ang);
    const beam = cx2.createLinearGradient(L / 2, 0, L / 2 + 70, 0); beam.addColorStop(0, '#ffffff26'); beam.addColorStop(1, '#ffffff00');
    cx2.fillStyle = beam; cx2.beginPath(); cx2.moveTo(L / 2, -3); cx2.lineTo(L / 2 + 70, -17); cx2.lineTo(L / 2 + 70, 17); cx2.lineTo(L / 2, 3); cx2.fill();
    cx2.fillStyle = car.col; cx2.beginPath(); cx2.roundRect(-L / 2, -Wd / 2, L, Wd, 4); cx2.fill();
    cx2.fillStyle = '#0006'; cx2.fillRect(-L / 6, -Wd / 2 + 2, L / 3, Wd - 4);
    if (car.v < 12) { cx2.fillStyle = '#ff3b3b'; cx2.fillRect(-L / 2, -Wd / 2 + 1, 2, 3); cx2.fillRect(-L / 2, Wd / 2 - 4, 2, 3); }
    cx2.restore();
  });
  const qh = queue('h'), qv = queue('v');
  $('#hud').innerHTML = `<span>● Fase activa: ${light.phase === 'h' ? 'Este–Oeste' : 'Norte–Sur'}</span><span>Cola E–O: ${qh}</span><span>Cola N–S: ${qv}</span><span>Se adapta a la cola, no al reloj</span>`;
}
let last = 0;
function loop(t) {
  if (!running) return;
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  step(dt); draw(); raf = requestAnimationFrame(loop);
}
function startSim() { running = true; fit(); raf = requestAnimationFrame(loop); }
function stopSim() { running = false; cancelAnimationFrame(raf); }

/* ================= DASHBOARD ================= */
const nodes = [
  { id: 'aba', name: 'Abancay / Piérola', dist: 'Cercado de Lima', w: 52.4, ped: 18.5, lat: -12.0510, lng: -77.0270 },
  { id: 'gam', name: 'Universitaria / Gamarra', dist: 'Los Olivos', w: 48.0, ped: 16.0, lat: -11.9780, lng: -77.0700 },
  { id: 'ven', name: 'Universitaria / Venezuela', dist: 'Lima / San Miguel', w: 33.5, ped: 12.0, lat: -12.0680, lng: -77.0820 },
];
const seedInc = [
  { id: 1, txt: 'Vehículo detenido en Av. Abancay con Av. Nicolás de Piérola', who: 'Insp. J. Quispe', st: 'abierta', pri: 'alta' },
  { id: 2, txt: 'Obra en la vía en Av. Abancay con Av. Nicolás de Piérola', who: 'Área de Obras', st: 'proceso', pri: 'media' },
];
const level = w => w >= 50 ? 'alta' : w >= 30 ? 'media' : 'baja';
const lampState = w => w >= 50 ? 'r' : w >= 30 ? 'y' : 'g';
const hist = nodes.map(n => Array(60).fill(n.w));
let tick, me;

function startDash(u) {
  me = u; clearInterval(tick);
  if (!store.get('sv_inc')) store.set('sv_inc', seedInc);
  renderAll(); tick = setInterval(update, 1000);
  setView('dash');
}
function update() {
  nodes.forEach((n, i) => {
    n.w = Math.max(15, Math.min(70, n.w + (Math.random() - .5) * 2.2));
    hist[i].push(n.w); hist[i].shift();
  });
  renderCards(); renderKpis(); drawChart();
  $('#clock').textContent = new Date().toLocaleString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const slow = [...nodes].sort((a, b) => b.w - a.w)[0];
  const hi = nodes.filter(n => level(n.w) === 'alta').length;
  const first = $('#greet').textContent.split('.')[0];
  $('#greet').textContent = `${first}. ${hi} de ${nodes.length} cruces tienen espera alta. El más lento es ${slow.name}, con ${slow.w.toFixed(1)} s por vehículo.`;
}
function renderAll() { renderCards(); renderKpis(); renderRole(); update(); }
function renderCards() {
  $('#cards').innerHTML = [...nodes].sort((a, b) => b.w - a.w).map(n => `
    <div class="card"><div class="lamp">${['r', 'y', 'g'].map(k => `<i class="${k} ${lampState(n.w) === k ? 'on' : ''}"></i>`).join('')}</div>
    <div class="t"><b>${n.name}</b><small>${n.dist} · congestión ${level(n.w)}</small></div>
    <div class="n">${n.w.toFixed(1)}<small> s</small></div></div>`).join('');
}
function renderKpis() {
  const inc = store.get('sv_inc', []), open = inc.filter(i => i.st !== 'resuelta');
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const k = [
    ['Intersecciones monitoreadas', nodes.length, '#2f7bf6'],
    ['Espera prom. vehículos', avg(nodes.map(n => n.w)).toFixed(1) + ' s', '#e5a00d'],
    ['Espera prom. peatones', avg(nodes.map(n => n.ped)).toFixed(1) + ' s', '#e5a00d'],
    ['Incidencias abiertas', open.length, '#dc3b3b'],
  ];
  if (me.role === 'admin') k.push(['Usuarios', store.get('sv_users', []).length, '#16a34a']);
  $('#kpis').innerHTML = k.map(([t, v, c]) => `<div class="kpi" style="border-color:${c}"><small>${t}</small><b>${v}</b></div>`).join('');
}
function drawChart() {
  const c = $('#chart'), d = devicePixelRatio || 1, w = c.clientWidth, h = 220;
  c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, w, h);
  x.strokeStyle = '#e6ebf0'; x.fillStyle = '#8aa0b5'; x.font = '11px sans-serif';
  [0, 25, 50, 75].forEach(v => { const y = h - 20 - v / 75 * (h - 36); x.beginPath(); x.moveTo(30, y); x.lineTo(w, y); x.stroke(); x.fillText(v, 4, y + 4); });
  const cols = ['#dc3b3b', '#e5a00d', '#2f7bf6'];
  hist.forEach((arr, i) => {
    x.strokeStyle = cols[i]; x.lineWidth = 2; x.beginPath();
    arr.forEach((v, j) => { const px = 30 + j / 59 * (w - 34), py = h - 20 - v / 75 * (h - 36); j ? x.lineTo(px, py) : x.moveTo(px, py); });
    x.stroke();
  });
  nodes.forEach((n, i) => { x.fillStyle = cols[i]; x.fillRect(34 + i * 150, h - 11, 9, 9); x.fillStyle = '#586a7c'; x.fillText(n.name, 48 + i * 150, h - 3); });
}

/* panel según rol */
function renderRole() {
  const box = $('#rolePanel'), inc = store.get('sv_inc', []);
  if (me.role === 'inspector') {
    box.innerHTML = `<h3>Mis incidencias</h3>` + (inc.map(i => `
      <div class="inc ${i.st === 'proceso' ? 'm' : i.st === 'resuelta' ? 'ok' : ''}">
        <div><b>${i.st[0].toUpperCase() + i.st.slice(1)}</b> · ${i.txt}<small>${i.who} · prioridad ${i.pri}</small></div>
        ${i.st === 'abierta' ? `<button data-a="take" data-id="${i.id}">Tomar</button>` : ''}
        ${i.st === 'proceso' ? `<button class="alt" data-a="done" data-id="${i.id}">Resolver</button>` : ''}
      </div>`).join('') || '<p class="muted">Sin incidencias.</p>') +
      `<button class="ghost" style="color:#0d3b5c;border-color:#cfd8e1;margin-top:6px" id="newInc">+ Reportar incidencia</button>`;
  } else {
    const users = store.get('sv_users', []);
    box.innerHTML = `<h3>Gestión de usuarios</h3><table><tr><th>Nombre</th><th>Correo</th><th>Rol</th></tr>` +
      users.map(u => `<tr><td>${u.name}</td><td>${u.email}</td><td>
        <select data-em="${u.email}"><option value="inspector" ${u.role === 'inspector' ? 'selected' : ''}>Inspector</option>
        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrador</option></select></td></tr>`).join('') + `</table>
      <h3 style="margin-top:18px">Incidencias</h3>` + inc.map(i => `<div class="inc ${i.st === 'resuelta' ? 'ok' : i.st === 'proceso' ? 'm' : ''}"><div>${i.txt}<small>${i.st} · ${i.who}</small></div></div>`).join('');
  }
}
$('#rolePanel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  let inc = store.get('sv_inc', []);
  if (b.id === 'newInc') {
    const t = prompt('Describe la incidencia:'); if (!t) return;
    inc.unshift({ id: Date.now(), txt: t, who: me.name, st: 'abierta', pri: 'media' });
  } else {
    const i = inc.find(x => x.id == b.dataset.id);
    if (b.dataset.a === 'take') { i.st = 'proceso'; i.who = me.name; } else i.st = 'resuelta';
  }
  store.set('sv_inc', inc); renderRole(); renderKpis();
});
$('#rolePanel').addEventListener('change', e => {
  if (!e.target.dataset.em) return;
  const users = store.get('sv_users', []); users.find(u => u.email === e.target.dataset.em).role = e.target.value;
  store.set('sv_users', users);
});

/* navegación */
function setView(v) {
  $$('.view').forEach(s => s.hidden = s.id !== 'v-' + v);
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  if (v === 'map') initMap();
  if (v === 'inc') $('#incFull').innerHTML = store.get('sv_inc', []).map(i => `<div class="inc ${i.st === 'resuelta' ? 'ok' : i.st === 'proceso' ? 'm' : ''}"><div>${i.txt}<small>${i.st} · ${i.who}</small></div></div>`).join('');
}
$$('#nav button').forEach(b => b.onclick = () => setView(b.dataset.view));

/* mapa de ejemplo (REEMPLAZAR por el tuyo, con rutas y franjas rojas) */
let map;
function initMap() {
  if (map) return setTimeout(() => map.invalidateSize(), 50);
  map = L.map('map').setView([-12.03, -77.05], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
  nodes.forEach(n => L.circleMarker([n.lat, n.lng], { radius: 9, color: '#fff', weight: 2, fillColor: '#e5a00d', fillOpacity: 1 })
    .bindPopup(`<b>${n.name}</b><br>Espera: ${n.w.toFixed(1)} s`).addTo(map));
}

/* ================= arranque ================= */
const sess = store.get('sv_session');
const su = store.get('sv_users', []).find(u => u.email === sess);
if (su) enter(su); else startSim();
