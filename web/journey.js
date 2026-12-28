// Ringkasan trip selesai, serta layar penuh pencapaian dan stempel dengan bola dunia.
Object.assign(TEXT, {
  done2: ['Trip selesai', 'Trip complete'], duration: ['Durasi', 'Duration'], distance2: ['Jarak', 'Distance'], placesN: ['Tempat', 'Places'], seeAll: ['Lihat pencapaian', 'See milestones'], closeIt: ['Tutup', 'Close'],
  airline: ['Maskapai', 'Airline'], flightNo: ['Kode penerbangan', 'Flight number'], fDate: ['Tanggal', 'Date'], fTime: ['Jam berangkat', 'Departure time'], fromAp: ['Bandara asal (nama atau kode, mis. CGK)', 'From airport (name or code, e.g. CGK)'], toAp: ['Bandara tujuan (nama atau kode, mis. SIN)', 'To airport (name or code, e.g. SIN)'], noAirport: ['Bandara tidak ketemu', 'Airport not found'], flights: ['Perjalanan manual', 'Added by hand'],
  scCountry: ['Antar negara', 'Country to country'], scCity: ['Antar kota', 'City to city'], scPlace: ['Tempat', 'Place'],
  searchPlace: ['Cari tempat', 'Search a place'], searchIt: ['Cari', 'Search'], placeName: ['Nama tempat', 'Place name'], placeCity: ['Kota', 'City'], placeCountry: ['Negara', 'Country'], needPlace: ['Isi nama tempat, kota, dan negara.', 'Fill in the place name, city and country.'], noResult: ['Tidak ketemu. Isi manual di bawah.', 'Not found. Fill it in by hand below.'],
  allN: ['Lihat semua', 'Show all'], fewerL: ['Ringkas', 'Show less'],
  fullDate: ['Tanggal', 'Date'], yearOnly: ['Tahun saja', 'Year only'], yearL: ['Tahun', 'Year'], dateOpt: ['Tanggal (opsional)', 'Date (optional)'], otherAirline: ['Lainnya (tulis sendiri)', 'Other (type it)'], transport: ['Transportasi', 'Transport'],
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
  const visits = (S.log || []).filter(v => !v.manual && v.at >= from), moves = (S.moves || []).filter(m => m.at >= from && !m.trip);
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
// Form isian punya layar sendiri; daftar panjang diringkas dulu.
let journeyOpen = false, unfolded = {};
$('d-mode').addEventListener('close', () => { journeyOpen = false; unfolded = {}; });
function fold(key, items, max, draw) {
  if (items.length <= max) return items.map(draw);
  const open = unfolded[key];
  return [...(open ? items : items.slice(0, max)).map(draw), btn(open ? t('fewerL') : `${t('allN')} (${items.length})`, () => { unfolded[key] = !open; const y = $('d-mode').scrollTop; showMiles(); $('d-mode').scrollTop = y; }, { className: 'ghost wide' })];
}
// Tanggal isian tangan boleh hanya tahun, atau kosong.
const dateText = s => !s ? '' : s.length === 4 ? s : fmtDate(Date.parse(s + 'T12:00:00'));
const visitDate = v => v.manual ? dateText(v.date) : fmtDate(v.at);
const dateAt = (date, time) => Date.parse(`${date.length === 4 ? `${date}-07-01` : date}T${time || '12:00'}:00`);
const AIRLINES = ['Aegean', 'Air Canada', 'Air China', 'Air France', 'Air India', 'Air New Zealand', 'AirAsia', 'American Airlines', 'ANA', 'Asiana', 'Austrian', 'Batik Air', 'Batik Air Malaysia', 'British Airways', 'Cathay Pacific', 'Cebu Pacific', 'China Airlines', 'China Eastern', 'China Southern', 'Citilink', 'Delta', 'easyJet', 'Emirates', 'Etihad', 'EVA Air', 'Eurowings', 'Finnair', 'Firefly', 'Garuda Indonesia', 'HK Express', 'Iberia', 'IndiGo', 'Indonesia AirAsia', 'ITA Airways', 'Japan Airlines', 'Jetstar', 'KLM', 'Korean Air', 'Lion Air', 'LOT', 'Lufthansa', 'Malaysia Airlines', 'NAM Air', 'Norwegian', 'Oman Air', 'Peach', 'Pelita Air', 'Philippine Airlines', 'Qantas', 'Qatar Airways', 'Ryanair', 'SAS', 'Saudia', 'Scoot', 'Singapore Airlines', 'Sriwijaya Air', 'Super Air Jet', 'SWISS', 'TAP', 'Thai AirAsia', 'Thai Airways', 'Thai Lion Air', 'TransNusa', 'Transavia', 'Turkish Airlines', 'United', 'VietJet Air', 'Vietnam Airlines', 'Virgin Australia', 'Vueling', 'Wings Air', 'Wizz Air'];
function editVisit(v) {
  flightDraft = { scope: 'place', pname: v.name, pcity: v.city, pcc: v.cc, lat: v.lat, lon: v.lon, yearOnly: v.date?.length === 4, date: v.date?.length === 10 ? v.date : '', year: v.date?.length === 4 ? v.date : '', editVisit: v };
  journeyOpen = true;
  showMiles();
}
// Isi form dari catatan yang sudah ada. Catatan lama belum menyimpan ketikan asli, jadi diambil dari judulnya.
function editMove(move) {
  const [from = '', to = ''] = move.trip.split(' → ');
  flightDraft = { from, to, ...move.input, scope: move.scope === 'place' ? 'city' : move.scope || (move.mode === 'plane' ? 'country' : 'city'), mode: move.mode, airline: move.airline || '', flight: move.flight || '', date: move.date?.length === 10 ? move.date : '', year: move.date?.length === 4 ? move.date : '', yearOnly: move.date?.length === 4, time: move.time || '', edit: move };
  journeyOpen = true;
  showMiles();
}
function showMiles(note = '') {
  // Isian disimpan sementara supaya tidak hilang saat ganti jenis atau bandara tidak ketemu.
  const field = (key, type, label) => el('input', { type, placeholder: t(label), 'aria-label': t(label), value: flightDraft[key] || '', oninput: e => { flightDraft[key] = e.target.value; } });
  const d = flightDraft, scope = d.scope || 'country';
  const modes = ['plane', 'train', 'bus', 'ferry', 'car'];
  const mode = modes.includes(d.mode) ? d.mode : modes[0], flying = mode === 'plane' && scope !== 'place';
  const redraw = note => { const y = $('d-mode').scrollTop; showMiles(note); $('d-mode').scrollTop = y; };
  const modeName = m => t(m === 'walk' ? 'walkT2' : m === 'taxi' ? 'taxiT2' : m + 'T');
  const kind = el('select', { 'aria-label': t('transport'), onchange: e => { d.mode = e.target.value; redraw(); } }, ...modes.map(m => el('option', { value: m, textContent: modeName(m) })));
  kind.value = mode;
  const two = (a, b) => el('div', { className: 'two' }, a, b);
  const labelled = (label, input) => el('label', {}, el('small', { textContent: t(label) }), input);
  const editing = scope !== 'place' && d.edit && (S.moves || []).includes(d.edit) ? d.edit : null;
  const select = (label, value, options, use) => { const node = el('select', { 'aria-label': t(label), onchange: e => use(e.target.value) }, ...options.map(([v, text]) => el('option', { value: v, textContent: text }))); node.value = value; return node; };
  const year = new Date().getFullYear();
  // Lupa tanggalnya: cukup tahun.
  const when = withTime => [
    el('div', { className: 'seg' }, ...[[false, 'fullDate'], [true, 'yearOnly']].map(([v, label]) => btn(t(label), () => { d.yearOnly = v; redraw(); }, { className: !!d.yearOnly === v ? 'on' : '' }))),
    d.yearOnly ? labelled('yearL', select('yearL', d.year || '', [['', '—'], ...Array.from({ length: year - 1949 }, (_, i) => [String(year - i), String(year - i)])], v => { d.year = v; }))
      : withTime ? two(labelled('fDate', field('date', 'date', 'fDate')), labelled('fTime', field('time', 'time', 'fTime'))) : labelled('dateOpt', field('date', 'date', 'fDate'))];
  const chosenDate = () => (d.yearOnly ? d.year : d.date) || '';
  const airline = () => {
    const other = d.otherAirline || (d.airline && !AIRLINES.includes(d.airline));
    return [select('airline', other ? '*' : d.airline || '', [['', t('airline')], ...AIRLINES.map(a => [a, a]), ['*', t('otherAirline')]], v => { d.otherAirline = v === '*'; d.airline = v === '*' ? '' : v; redraw(); }),
      other ? field('airline', 'text', 'airline') : null].filter(Boolean);
  };
  // Tempat: cari lalu kota dan negara terisi sendiri, atau diisi manual.
  const searchPlaces = async () => {
    const q = (d.q || '').trim();
    if (!q) return;
    loading(t('loadPlace'));
    try {
      d.hits = await osm(`search?limit=5&accept-language=${li() ? 'en' : 'id'}&q=${encodeURIComponent(q)}`);
      loading(null); redraw(d.hits.length ? '' : t('noResult'));
    } catch { loading(null); redraw(t('netFail')); }
  };
  const pickHit = hit => {
    const place = cityFrom(hit, d.q);
    Object.assign(d, { pname: hit.name || d.q.trim(), pcity: place.name, pcc: place.cc, lat: place.lat, lon: place.lon, hits: null, q: '' });
    redraw();
  };
  const manual = (key, label) => { const node = field(key, 'text', label); node.oninput = e => { d[key] = e.target.value; if (key === 'pcity') delete d.lat; }; return node; };
  const editingVisit = d.editVisit && (S.log || []).includes(d.editVisit) ? d.editVisit : null;
  const placeForm = () => {
    const q = field('q', 'search', 'searchPlace');
    q.onkeydown = e => { if (e.key === 'Enter') searchPlaces(); };
    const codes = [...new Set([...ISO, d.pcc].filter(Boolean))].map(c => [c, regionName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
    return [
      ...(editingVisit ? [el('p', { className: 'warn', textContent: `${t('editing')}: ${editingVisit.name}` })] : []),
      el('div', { className: 'row' }, q, btn(t('searchIt'), searchPlaces, { className: 'swap' })),
      ...(d.hits || []).map(hit => btn('', () => pickHit(hit), { className: 'mode' })).map((b, i) => (b.append(el('b', { textContent: d.hits[i].name || cityFrom(d.hits[i], '').name }), el('br'), el('small', { className: 'mut', textContent: d.hits[i].display_name || osmAddress(d.hits[i]) })), b)),
      manual('pname', 'placeName'),
      two(manual('pcity', 'placeCity'), select('placeCountry', d.pcc || '', [['', t('placeCountry')], ...codes], v => { d.pcc = v; delete d.lat; })),
      ...when(false)];
  };
  const addPlace = () => {
    const name = (d.pname || '').trim().slice(0, 80), city = (d.pcity || '').trim().slice(0, 60);
    if (!name || !city || !d.pcc) return redraw(t('needPlace'));
    const date = chosenDate();
    const entry = { manual: true, name, city, cc: d.pcc, date, at: date ? dateAt(date) : 0, ...(d.lat != null && { lat: d.lat, lon: d.lon }) };
    if (editingVisit) S.log[S.log.indexOf(editingVisit)] = entry;
    else (S.log ||= []).push(entry);
    flightDraft = { scope: 'place' };
    journeyOpen = false;
    save(); showMiles();
  };
  const form = scope === 'place' ? [] : [
    ...(editing ? [el('p', { className: 'warn', textContent: `${t('editing')}: ${editing.trip}` })] : []),
    kind,
    ...(flying ? [...airline(), field('flight', 'text', 'flightNo')] : []),
    ...when(true),
    ...(flying ? [field('from', 'text', 'fromAp'), field('to', 'text', 'toAp')]
      : scope === 'country' ? [two(field('from', 'text', 'fromCountry'), field('fromSub', 'text', 'cityOpt')), two(field('to', 'text', 'toCountry'), field('toSub', 'text', 'cityOpt'))]
      : [field('from', 'text', 'fromC'), field('to', 'text', 'toC')])];
  const tabs = el('div', { className: 'seg cats scopes' }, ...[['country', 'scCountry'], ['city', 'scCity'], ['place', 'scPlace']].map(([k, label]) => btn(t(label), () => { d.scope = k; redraw(); }, { className: scope === k ? 'on' : '' })));
  // Cari satu ujung perjalanan sesuai kategorinya.
  const locate = async (text, sub) => {
    if (flying) return findAirport(text);
    if (scope === 'city') return findCity(text);
    const query = sub ? `${sub}, ${text}` : text;
    const [hit] = await osm(`search?limit=1&accept-language=${li() ? 'en' : 'id'}&q=${encodeURIComponent(query)}`);
    return hit ? { ...cityFrom(hit, text), name: sub ? `${sub}, ${text}` : hit.name || text } : null;
  };
  const add = async () => {
    const from = (d.from || '').trim(), to = (d.to || '').trim(), fromSub = (d.fromSub || '').trim(), toSub = (d.toSub || '').trim();
    if (!from || !to) return;
    loading(t('loadPlace'));
    try {
      const old = editing?.input || (editing && { from: editing.trip.split(' → ')[0], to: editing.trip.split(' → ')[1] });
      const same = (key, sub) => editing && old[key] === (key === 'from' ? from : to) && (old[sub] || '') === (key === 'from' ? fromSub : toSub) && (editing.scope || scope) === scope && (editing.mode === 'plane') === flying;
      const [names0, names1] = editing ? editing.trip.split(' → ') : [];
      const a = same('from', 'fromSub') ? { name: names0, lat: editing.a[0], lon: editing.a[1] } : await locate(from, fromSub);
      const b = same('to', 'toSub') ? { name: names1, lat: editing.b[0], lon: editing.b[1], cc: editing.cc } : await locate(to, toSub);
      loading(null);
      if (!a || !b) return showMiles(`${t(flying ? 'noAirport' : 'notFound2')}: ${!a ? from : to}`);
      const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
      const m = Math.round(12742000 * Math.asin(Math.sqrt(h)));
      const entry = { at: chosenDate() ? dateAt(chosenDate(), d.yearOnly ? '' : d.time) : Date.now(), mode, scope, m, min: flying ? Math.round(30 + m / 13000) : mode === 'walk' ? Math.round(m / 75) : 0, cc: b.cc, trip: `${a.name} → ${b.name}`, a: [a.lat, a.lon], b: [b.lat, b.lon],
        date: chosenDate(), time: d.yearOnly ? '' : d.time || '', ...(flying && { airline: (d.airline || '').trim().slice(0, 40), flight: (d.flight || '').trim().toUpperCase().slice(0, 10) }), input: { from, to, fromSub, toSub } };
      if (editing) {
        // Tanpa tanggal, waktu catatan lama dipertahankan.
        if (!chosenDate()) entry.at = editing.at;
        S.moves[S.moves.indexOf(editing)] = entry;
      } else (S.moves ||= []).push(entry);
      flightDraft = { scope, mode };
      journeyOpen = false;
      save(); showMiles();
    } catch { loading(null); showMiles(t('netFail')); }
  };
  const log = (S.log || []).slice().reverse().sort((x, y) => y.at - x.at), all = stats().reduce((n, s) => n + s.m, 0);
  const leave = () => { journeyOpen = false; flightDraft = {}; showMiles(); };
  if (journeyOpen) return full(t('addTravel'), btn(`‹ ${t('miles')}`, leave, { className: 'ghost' }), tabs, ...(scope === 'place' ? placeForm() : form), note ? el('p', { className: 'warn', textContent: note }) : null,
    btn(t((scope === 'place' ? editingVisit : editing) ? 'saveEdit' : 'add2'), scope === 'place' ? addPlace : add, { className: 'pri wide' }),
    ...((scope === 'place' ? editingVisit : editing) ? [btn(t('cancelIt'), leave, { className: 'ghost wide' })] : []));
  const manualMoves = (S.moves || []).filter(m => m.trip).sort((x, y) => y.at - x.at);
  const head = (label, n) => el('h3', { textContent: n ? `${t(label)} (${n})` : t(label) });
  full(t('miles'), back(), globe(), el('p', { className: 'mut center', textContent: t('drag') }),
    el('div', { className: 'hero' }, el('b', { textContent: kmText(all) }), el('span', { textContent: `${t('travelled')} · ${(all / 40075000 * 100).toFixed(2)}% ${t('around')}` }),
      el('div', { className: 'meter' }, el('i', { style: `width:${Math.min(100, Math.max(1, all / 400750))}%` }))),
    btn(`+ ${t('addTravel')}`, () => { journeyOpen = true; flightDraft = {}; showMiles(); }, { className: 'pri wide addjourney' }),
    // Jenis yang belum pernah dipakai tidak perlu ditampilkan.
    el('div', { className: 'stats' }, ...stats().filter(s => s.m > 0).map(s => tile(kmText(s.m), t(s.mode === 'walk' ? 'walkT' : s.mode + 'T') + (s.mode === 'walk' && s.min ? ` · ${fmtDur(s.min)}` : ''), modeIcon[s.mode]))),
    all ? el('p', { className: 'mut', textContent: t('estNote') }) : null,
    ...(S.history?.length ? [head('history'), ...fold('history', S.history, 3, h => btn(`${h.city} · ${fmtDate(h.start)}`, () => showSummary(h), { className: 'mode' }))] : []),
    head('visited', log.length),
    ...fold('log', log, 5, v => el('div', { className: 'line' }, el('span', { textContent: v.name }), el('small', { textContent: [v.city, visitDate(v)].filter(Boolean).join(' · ') }),
      ...(v.manual ? [btn(t('editIt'), () => editVisit(v), { className: 'swap' }), btn('✕', () => { S.log.splice(S.log.indexOf(v), 1); save(); showMiles(); }, { className: 'ghost' })] : []))),
    log.length ? null : el('p', { className: 'mut', textContent: t('noLog') }),
    ...(manualMoves.length ? [head('flights', manualMoves.length)] : []),
    ...fold('moves', manualMoves, 5, m => el('div', { className: 'line' },
      el('span', {}, el('b', { textContent: m.trip }), el('br'), el('small', { textContent: [[m.airline, m.flight].filter(Boolean).join(' '), dateText(m.date), m.time, m.scope && t({ country: 'scCountry', city: 'scCity', place: 'scPlace' }[m.scope]), t(m.mode === 'walk' ? 'walkT2' : m.mode === 'taxi' ? 'taxiT2' : m.mode + 'T')].filter(Boolean).join(' · ') })),
      el('b', { textContent: kmText(m.m) }), btn(t('editIt'), () => editMove(m), { className: 'swap' }),
      btn('✕', () => { S.moves.splice(S.moves.indexOf(m), 1); save(); showMiles(); }, { className: 'ghost' }))));
}

function showStamps() {
  const list = countries();
  const pick = el('select', {}, el('option', { value: '', textContent: t('addCountry') }), ...ISO.filter(c => !list.includes(c)).map(c => ({ c, n: regionName(c) })).sort((a, b) => a.n.localeCompare(b.n)).map(x => el('option', { value: x.c, textContent: x.n })));
  pick.onchange = () => { if (!pick.value) return; (S.stamps ||= []).push(pick.value); save(); showStamps(); };
  const first = cc => { const v = (S.log || []).find(x => x.cc === cc && x.at); return v ? visitDate(v) : ''; };
  full(t('stamps'), back(), globe(),
    el('div', { className: 'hero' }, el('b', { textContent: String(list.length) }), el('span', { textContent: `${t('countries')} · ${(list.length / 195 * 100).toFixed(1)}%` }),
      el('div', { className: 'meter' }, el('i', { style: `width:${Math.max(1, list.length / 1.95)}%` }))),
    el('div', { className: 'stamps' }, ...list.map((c, i) => el('div', { className: 'stamp', style: `--tilt:${(i % 5 - 2) * 4}deg;--ink:hsl(${(c.charCodeAt(0) * 37 + c.charCodeAt(1) * 11) % 360} 65% 60%)` },
      el('b', { textContent: c }), el('small', { textContent: regionName(c) }), first(c) ? el('em', { textContent: first(c) }) : null))),
    pick);
}

// Perjalanan yang sudah berjalan sebelum fitur ini ada: catat langkah yang sudah dilewati.
if (S.running && !S.tripStart && S.steps.length) {
  S.tripStart = S.steps[0].start;
  S.steps.slice(0, S.index).forEach(s => record(s, s.start));
  save();
}
$('d-mode').addEventListener('close', () => $('d-mode').classList.remove('full'));
