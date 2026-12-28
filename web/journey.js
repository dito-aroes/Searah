// Ringkasan trip selesai, serta layar penuh pencapaian dan stempel dengan bola dunia.
Object.assign(TEXT, {
  done2: ['Trip selesai', 'Trip complete'], duration: ['Durasi', 'Duration'], distance2: ['Jarak', 'Distance'], placesN: ['Tempat', 'Places'], seeAll: ['Lihat pencapaian', 'See milestones'], closeIt: ['Tutup', 'Close'],
  airline: ['Maskapai', 'Airline'], flightNo: ['Kode penerbangan', 'Flight number'], fDate: ['Tanggal', 'Date'], fTime: ['Jam berangkat', 'Departure time'], fromAp: ['Bandara asal (nama atau kode, mis. CGK)', 'From airport (name or code, e.g. CGK)'], toAp: ['Bandara tujuan (nama atau kode, mis. SIN)', 'To airport (name or code, e.g. SIN)'], noAirport: ['Bandara tidak ketemu', 'Airport not found'], flights: ['Perjalanan manual', 'Added by hand'],
  scCountry: ['Antar negara', 'Country to country'], scCity: ['Antar kota', 'City to city'], scPlace: ['Antar tempat', 'Place to place'], transport: ['Transportasi', 'Transport'],
  fromCountry: ['Negara asal', 'From country'], toCountry: ['Negara tujuan', 'To country'], cityOpt: ['Kota (boleh kosong)', 'City (optional)'], fromPlace: ['Tempat asal', 'From place'], toPlace: ['Tempat tujuan', 'To place'],
  fromCity2: ['Kota asal (kosong = kota sekarang)', 'From city (empty = current city)'], toCity2: ['Kota tujuan (kosong = sama)', 'To city (empty = same city)'], walkT2: ['Jalan kaki', 'Walking'], taxiT2: ['Taksi', 'Taxi'], notFound2: ['Tidak ketemu', 'Not found'],
  editIt: ['Ubah', 'Edit'], saveEdit: ['Simpan perubahan', 'Save changes'], cancelIt: ['Batal', 'Cancel'], editing: ['Sedang mengubah', 'Editing'],
  history: ['Riwayat trip', 'Trip history'], around: ['keliling Bumi', 'around the Earth'], travelled: ['total perjalanan', 'travelled in total'], drag: ['Geser untuk memutar', 'Drag to spin'], carT: ['Kendaraan pribadi', 'Private vehicle'],
});
const fmtDate = ms => new Date(ms).toLocaleDateString(li() ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDur = min => min < 60 ? mins(min) : `${Math.floor(min / 60)} ${li() ? 'h' : 'jam'} ${min % 60} ${li() ? 'min' : 'menit'}`;
const modeIcon = { walk: 'walk', bus: 'bus', train: 'mrt', taxi: 'taxi', car: 'car', plane: 'plane', ferry: 'ferry' };

// Akhiri trip yang berjalan: simpan ringkasannya ke riwayat.
function endTrip(show = true) {
  const from = S.tripStart;
  if (!from) return;
  S.tripStart = null;
  const visits = (S.log || []).filter(v => v.at >= from), moves = (S.moves || []).filter(m => m.at >= from && !m.trip);
  if (!visits.length && !moves.length) return save();
  const m = {};
  for (const x of moves) m[x.mode] = (m[x.mode] || 0) + x.m;
  const sum = { start: from, end: Date.now(), city: S.city?.name || 'Singapore', cc: S.city?.cc || 'SG', m, places: visits.map(v => v.name) };
  (S.history ||= []).unshift(sum);
  S.history.length = Math.min(S.history.length, 100);
  save();
  if (show) showSummary(sum);
}
const total = m => Object.values(m).reduce((a, b) => a + b, 0);
const tile = (value, label, name) => el('div', {}, ...(name ? [icon(name)] : []), el('b', { textContent: value }), el('small', { textContent: label }));
function showSummary(s) {
  sheetBox(`${t('done2')} · ${s.city}`,
    el('p', { className: 'mut', textContent: fmtDate(s.start) }),
    el('div', { className: 'stats' }, tile(fmtDur(Math.max(1, Math.round((s.end - s.start) / 60000))), t('duration')), tile(kmText(total(s.m)), t('distance2')), tile(String(s.places.length), t('placesN')),
      ...Object.entries(s.m).filter(([, v]) => v > 0).map(([mode, v]) => tile(kmText(v), t(mode === 'walk' ? 'walkT' : mode + 'T') || mode, modeIcon[mode]))),
    ...s.places.map((name, i) => el('div', { className: 'line' }, el('span', { textContent: `${i + 1}. ${name}` }))),
    btn(t('seeAll'), () => showMiles(), { className: 'pri wide' }), btn(t('closeIt'), () => $('d-mode').close(), { className: 'ghost wide' }));
}

// Bola dunia (proyeksi ortografis) di kanvas, bisa digeser.
function loadWorld() {
  return self.WORLD ? Promise.resolve() : new Promise((ok, no) => document.head.append(el('script', { src: 'world.js?v=16', onload: ok, onerror: no })));
}
function globe() {
  const canvas = el('canvas', { className: 'globe', width: 700, height: 700 });
  const visited = new Set(countries());
  const points = (S.log || []).filter(v => v.lat != null);
  const flights = (S.moves || []).filter(m => m.a && m.b);
  let lon = 103.8, lat = 15, spin = true, drag = null;
  const focus = points.at(-1) || null;
  if (focus) { lon = focus.lon; lat = Math.max(-35, Math.min(45, focus.lat)); }
  const rad = Math.PI / 180, R = 330, C = 350;
  const project = (x, y) => {
    const dl = (x - lon) * rad, p = y * rad, p0 = lat * rad;
    return [Math.cos(p) * Math.sin(dl), Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl), Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl)];
  };
  // Titik di balik bola ditempelkan ke tepi supaya bentuk negara tidak robek.
  const screen = ([x, y, z]) => { const k = z < 0 ? 1 / (Math.hypot(x, y) || 1) : 1; return [C + x * k * R, C - y * k * R]; };
  function draw() {
    const g = canvas.getContext('2d');
    if (!g || !self.WORLD) return;
    g.clearRect(0, 0, 700, 700);
    const sea = g.createRadialGradient(C - 110, C - 130, 40, C, C, R);
    sea.addColorStop(0, '#1d3a55'); sea.addColorStop(1, '#0a1625');
    g.fillStyle = sea; g.beginPath(); g.arc(C, C, R, 0, 7); g.fill();
    for (const [cc, rings] of WORLD.p) {
      g.fillStyle = visited.has(cc) ? '#2cc3ad' : '#2f3a4a'; g.strokeStyle = '#0d1622'; g.lineWidth = 1;
      for (const ring of rings) {
        const pts = [];
        let front = false;
        for (let i = 0; i < ring.length; i += 2) { const p = project(ring[i] / 10, ring[i + 1] / 10); front ||= p[2] > 0; pts.push(screen(p)); }
        if (!front) continue;
        g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); g.stroke();
      }
    }
    g.strokeStyle = '#f2bd3d'; g.lineWidth = 3;
    for (const f of flights) {
      g.beginPath();
      let pen = false;
      for (let i = 0; i <= 40; i++) {
        let d = f.b[1] - f.a[1]; if (d > 180) d -= 360; if (d < -180) d += 360;
        const p = project(f.a[1] + d * i / 40, f.a[0] + (f.b[0] - f.a[0]) * i / 40);
        if (p[2] < 0) { pen = false; continue; }
        pen ? g.lineTo(...screen(p)) : g.moveTo(...screen(p)); pen = true;
      }
      g.stroke();
    }
    const dot = (x, y, r, color) => { const p = project(x, y); if (p[2] < 0) return; g.fillStyle = color; g.beginPath(); g.arc(...screen(p), r, 0, 7); g.fill(); };
    for (const cc of visited) if (WORLD.c[cc]) { dot(...WORLD.c[cc], 11, '#f2bd3d55'); dot(...WORLD.c[cc], 6, '#f2bd3d'); }
    for (const v of points) dot(v.lon, v.lat, 3.5, '#fff');
  }
  canvas.onpointerdown = e => { spin = false; drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drag) return; lon -= (e.clientX - drag[0]) * 0.4; lat = Math.max(-80, Math.min(80, lat + (e.clientY - drag[1]) * 0.4)); drag = [e.clientX, e.clientY]; draw(); };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  loadWorld().then(() => {
    draw();
    const turn = () => { if (!canvas.isConnected) return; if (spin) { lon += 0.15; draw(); } requestAnimationFrame(turn); };
    requestAnimationFrame(turn);
  }).catch(() => {});
  return canvas;
}
function full(title, ...nodes) {
  sheetBox(title, ...nodes);
  $('d-mode').classList.add('full');
  $('d-mode').scrollTop = 0;
}

async function findAirport(text) {
  const hits = await osm(`search?limit=8&accept-language=en&q=${encodeURIComponent(/airport|bandara/i.test(text) ? text : text + ' airport')}`);
  const hit = hits.find(h => h.type === 'aerodrome');
  if (!hit) return null;
  const code = /^[a-z]{3}$/i.test(text) ? text.toUpperCase() : '';
  return { ...cityFrom(hit, text), name: code || hit.name };
}
let flightDraft = {};
// Isi form dari catatan yang sudah ada. Catatan lama belum menyimpan ketikan asli, jadi diambil dari judulnya.
function editMove(move) {
  const [from = '', to = ''] = move.trip.split(' → ');
  flightDraft = { from, to, ...move.input, scope: move.scope || (move.mode === 'plane' ? 'country' : 'city'), mode: move.mode, airline: move.airline || '', flight: move.flight || '', date: move.date || '', time: move.time || '', edit: move };
  showMiles();
  document.querySelector('#d-mode .journeyForm')?.scrollIntoView({ block: 'start' });
}
function showMiles(note = '') {
  // Isian disimpan sementara supaya tidak hilang saat ganti jenis atau bandara tidak ketemu.
  const field = (key, type, label) => el('input', { type, placeholder: t(label), 'aria-label': t(label), value: flightDraft[key] || '', oninput: e => { flightDraft[key] = e.target.value; } });
  const d = flightDraft, scope = d.scope || 'country';
  const modes = scope === 'place' ? ['walk', 'taxi', 'bus', 'train', 'car', 'ferry'] : ['plane', 'train', 'bus', 'ferry', 'car'];
  const mode = modes.includes(d.mode) ? d.mode : modes[0], flying = mode === 'plane';
  const modeName = m => t(m === 'walk' ? 'walkT2' : m === 'taxi' ? 'taxiT2' : m + 'T');
  const kind = el('select', { 'aria-label': t('transport'), onchange: e => { d.mode = e.target.value; showMiles(); } }, ...modes.map(m => el('option', { value: m, textContent: modeName(m) })));
  kind.value = mode;
  const two = (a, b) => el('div', { className: 'two' }, a, b);
  const labelled = (label, input) => el('label', {}, el('small', { textContent: t(label) }), input);
  const editing = d.edit && (S.moves || []).includes(d.edit) ? d.edit : null;
  const form = [
    ...(editing ? [el('p', { className: 'warn', textContent: `${t('editing')}: ${editing.trip}` })] : []),
    el('div', { className: 'seg cats scopes' }, ...[['country', 'scCountry'], ['city', 'scCity'], ['place', 'scPlace']].map(([k, label]) => btn(t(label), () => { d.scope = k; showMiles(); }, { className: scope === k ? 'on' : '' }))),
    kind,
    ...(flying ? [two(field('airline', 'text', 'airline'), field('flight', 'text', 'flightNo'))] : []),
    two(labelled('fDate', field('date', 'date', 'fDate')), labelled('fTime', field('time', 'time', 'fTime'))),
    ...(flying ? [field('from', 'text', 'fromAp'), field('to', 'text', 'toAp')]
      : scope === 'country' ? [two(field('from', 'text', 'fromCountry'), field('fromSub', 'text', 'cityOpt')), two(field('to', 'text', 'toCountry'), field('toSub', 'text', 'cityOpt'))]
      : scope === 'city' ? [field('from', 'text', 'fromC'), field('to', 'text', 'toC')]
      : [field('from', 'text', 'fromPlace'), field('fromSub', 'text', 'fromCity2'), field('to', 'text', 'toPlace'), field('toSub', 'text', 'toCity2')])];
  // Cari satu ujung perjalanan sesuai kategorinya.
  const locate = async (text, sub, otherSub) => {
    if (flying) return findAirport(text);
    if (scope === 'city') return findCity(text);
    const query = scope === 'country' ? (sub ? `${sub}, ${text}` : text) : `${text}, ${sub || otherSub || S.city?.name || 'Singapore'}`;
    const [hit] = await osm(`search?limit=1&accept-language=${li() ? 'en' : 'id'}&q=${encodeURIComponent(query)}`);
    return hit ? { ...cityFrom(hit, text), name: scope === 'country' ? (sub ? `${sub}, ${text}` : hit.name || text) : hit.name || text } : null;
  };
  const add = async () => {
    const from = (d.from || '').trim(), to = (d.to || '').trim(), fromSub = (d.fromSub || '').trim(), toSub = (d.toSub || '').trim();
    if (!from || !to) return;
    loading(t('loadPlace'));
    try {
      const old = editing?.input || (editing && { from: editing.trip.split(' → ')[0], to: editing.trip.split(' → ')[1] });
      const same = (key, sub) => editing && old[key] === (key === 'from' ? from : to) && (old[sub] || '') === (key === 'from' ? fromSub : toSub) && (editing.scope || scope) === scope && (editing.mode === 'plane') === flying;
      const [names0, names1] = editing ? editing.trip.split(' → ') : [];
      const a = same('from', 'fromSub') ? { name: names0, lat: editing.a[0], lon: editing.a[1] } : await locate(from, fromSub, '');
      const b = same('to', 'toSub') ? { name: names1, lat: editing.b[0], lon: editing.b[1], cc: editing.cc } : await locate(to, toSub, fromSub);
      loading(null);
      if (!a || !b) return showMiles(`${t(flying ? 'noAirport' : 'notFound2')}: ${!a ? from : to}`);
      const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
      const m = Math.round(12742000 * Math.asin(Math.sqrt(h)));
      const entry = { at: d.date ? Date.parse(`${d.date}T${d.time || '12:00'}:00`) : Date.now(), mode, scope, m, min: flying ? Math.round(30 + m / 13000) : mode === 'walk' ? Math.round(m / 75) : 0, cc: b.cc, trip: `${a.name} → ${b.name}`, a: [a.lat, a.lon], b: [b.lat, b.lon],
        date: d.date || '', time: d.time || '', ...(flying && { airline: (d.airline || '').trim().slice(0, 40), flight: (d.flight || '').trim().toUpperCase().slice(0, 10) }), input: { from, to, fromSub, toSub } };
      if (editing) {
        // Tanpa tanggal, waktu catatan lama dipertahankan.
        if (!d.date) entry.at = editing.at;
        S.moves[S.moves.indexOf(editing)] = entry;
      } else (S.moves ||= []).push(entry);
      flightDraft = { scope, mode };
      save(); showMiles();
    } catch { loading(null); showMiles(t('netFail')); }
  };
  const log = (S.log || []).slice().reverse(), all = stats().reduce((n, s) => n + s.m, 0);
  full(t('miles'), back(), globe(), el('p', { className: 'mut center', textContent: t('drag') }),
    el('div', { className: 'hero' }, el('b', { textContent: kmText(all) }), el('span', { textContent: `${t('travelled')} · ${(all / 40075000 * 100).toFixed(2)}% ${t('around')}` }),
      el('div', { className: 'meter' }, el('i', { style: `width:${Math.min(100, Math.max(1, all / 400750))}%` }))),
    el('div', { className: 'stats' }, ...stats().map(s => tile(kmText(s.m), t(s.mode === 'walk' ? 'walkT' : s.mode + 'T') + (s.mode === 'walk' && s.min ? ` · ${fmtDur(s.min)}` : ''), modeIcon[s.mode]))),
    el('p', { className: 'mut', textContent: t('estNote') }),
    ...(S.history?.length ? [el('h3', { textContent: t('history') }), ...S.history.slice(0, 20).map(h => btn(`${h.city} · ${fmtDate(h.start)}`, () => showSummary(h), { className: 'mode' }))] : []),
    el('h3', { textContent: `${t('visited')} (${log.length})` }),
    ...log.slice(0, 80).map(v => el('div', { className: 'line' }, el('span', { textContent: v.name }), el('small', { textContent: `${v.city} · ${fmtDate(v.at)}` }))),
    log.length ? null : el('p', { className: 'mut', textContent: t('noLog') }),
    el('h3', { className: 'journeyForm', textContent: t('addTravel') }), ...form, note ? el('p', { className: 'warn', textContent: note }) : null, btn(t(editing ? 'saveEdit' : 'add2'), add, { className: 'pri wide' }),
    ...(editing ? [btn(t('cancelIt'), () => { flightDraft = {}; showMiles(); }, { className: 'ghost wide' })] : []),
    ...((S.moves || []).some(m => m.trip) ? [el('h3', { textContent: t('flights') })] : []),
    ...(S.moves || []).filter(m => m.trip).sort((x, y) => y.at - x.at).map(m => el('div', { className: 'line' },
      el('span', {}, el('b', { textContent: m.trip }), el('br'), el('small', { textContent: [[m.airline, m.flight].filter(Boolean).join(' '), m.date && fmtDate(Date.parse(m.date + 'T12:00:00')), m.time, m.scope && t({ country: 'scCountry', city: 'scCity', place: 'scPlace' }[m.scope]), t(m.mode === 'walk' ? 'walkT2' : m.mode === 'taxi' ? 'taxiT2' : m.mode + 'T')].filter(Boolean).join(' · ') })),
      el('b', { textContent: kmText(m.m) }), btn(t('editIt'), () => editMove(m), { className: 'swap' }),
      btn('✕', () => { S.moves.splice(S.moves.indexOf(m), 1); if (flightDraft.edit === m) flightDraft = {}; save(); showMiles(); }, { className: 'ghost' }))));
}

function showStamps() {
  const list = countries();
  const pick = el('select', {}, el('option', { value: '', textContent: t('addCountry') }), ...ISO.filter(c => !list.includes(c)).map(c => ({ c, n: regionName(c) })).sort((a, b) => a.n.localeCompare(b.n)).map(x => el('option', { value: x.c, textContent: x.n })));
  pick.onchange = () => { if (!pick.value) return; (S.stamps ||= []).push(pick.value); save(); showStamps(); };
  const first = cc => (S.log || []).find(v => v.cc === cc)?.at;
  full(t('stamps'), back(), globe(),
    el('div', { className: 'hero' }, el('b', { textContent: String(list.length) }), el('span', { textContent: `${t('countries')} · ${(list.length / 195 * 100).toFixed(1)}%` }),
      el('div', { className: 'meter' }, el('i', { style: `width:${Math.max(1, list.length / 1.95)}%` }))),
    el('div', { className: 'stamps' }, ...list.map((c, i) => el('div', { className: 'stamp', style: `--tilt:${(i % 5 - 2) * 4}deg;--ink:hsl(${(c.charCodeAt(0) * 37 + c.charCodeAt(1) * 11) % 360} 65% 60%)` },
      el('b', { textContent: c }), el('small', { textContent: regionName(c) }), first(c) ? el('em', { textContent: fmtDate(first(c)) }) : null))),
    pick);
}

// Perjalanan yang sudah berjalan sebelum fitur ini ada: catat langkah yang sudah dilewati.
if (S.running && !S.tripStart && S.steps.length) {
  S.tripStart = S.steps[0].start;
  S.steps.slice(0, S.index).forEach(s => record(s, s.start));
  save();
}
$('d-mode').addEventListener('close', () => $('d-mode').classList.remove('full'));
