// Tambah tempat (populer / indoor / outdoor) di posisi mana saja, dan daerah tempat pengguna berada.
Object.assign(TEXT, {
  addPlace: ['+ Tambah tempat', '+ Add place'], pickT: ['Tambah tempat', 'Add a place'], popular: ['Populer', 'Popular'], cIn: ['Indoor', 'Indoor'], cOut: ['Outdoor', 'Outdoor'],
  other: ['Cari tempat, alamat, atau koordinat', 'Search a place, address or coordinates'], find: ['Cari', 'Search'],
  where: ['Taruh di mana?', 'Where should it go?'], posBest: ['Posisi terbaik (otomatis)', 'Best position (automatic)'], posNext: ['Berikutnya', 'Next'],
  posAfter: ['Setelah', 'After'], posLast: ['Paling akhir', 'At the end'], allAdded: ['Semua tempat di kategori ini sudah ada di daftarmu.', 'Everything in this category is already on your list.'],
  hi: ['Halo', 'Hi'], exploring: ['kamu sedang menjelajah', 'you are now exploring'],
  cNear: ['Terdekat', 'Near me'], nearBusy: ['Mencari posisimu…', 'Finding your location…'], nearDenied: ['Lokasi tidak bisa diakses. Aktifkan izin lokasi untuk Searah.', 'Location is unavailable. Allow location access for Searah.'], nearNone: ['Belum ada tempat yang ketemu di sekitarmu. Coba ketik namanya.', 'Nothing found around you yet. Try typing a name.'],
  wasToday: ['Sudah dikunjungi di perjalanan ini', 'Already visited on this trip'], inPlan: ['Sudah ada di jadwal', 'Already in your plan'], wasHere: ['Kamu pernah ke sini', 'You have been here'], addAgain: ['Tambahkan lagi?', 'Add it again?'],
  posNow: ['Sekarang, lalu balik ke', 'Now, then come back to'], posHome: ['Sebelum pulang ke hotel', 'Before going back to the hotel'],
  pickOne: ['Pilih yang kamu maksud.', 'Pick the one you mean.'], already: ['sudah ada di daftar', 'already on your list'],
  areaAsk: ['Aktifkan lokasi', 'Turn on location'], areaOut: ['Di luar Singapura', 'Outside Singapore'],
});

// [nama, lat, lon, buka, tutup, io, populer]. Koordinat dan jam perkiraan.
const CATALOG = [
  ['Gardens by the Bay', 1.2816, 103.8636, '', '', 'mix', 1], ['Merlion Park', 1.2868, 103.8545, '', '', 'out', 1],
  ['Marina Bay Sands SkyPark', 1.2834, 103.8607, '11:00', '21:00', 'out', 1], ['Jewel Changi', 1.3603, 103.9894, '', '', 'in', 1],
  ['Universal Studios Singapore', 1.2540, 103.8238, '10:00', '19:00', 'out', 1], ['Singapore Zoo', 1.4043, 103.7930, '08:30', '18:00', 'out', 1],
  ['Night Safari', 1.4022, 103.7880, '19:15', '23:59', 'out', 1], ['Singapore Botanic Gardens', 1.3138, 103.8159, '05:00', '23:59', 'out', 1],
  ['Maxwell Food Centre', 1.2803, 103.8447, '08:00', '22:00', 'in', 1], ['Lau Pa Sat', 1.2807, 103.8504, '', '', 'mix', 1],
  ['Chinatown', 1.2836, 103.8440, '10:00', '22:00', 'out', 1], ['Haji Lane', 1.3009, 103.8590, '11:00', '22:00', 'out', 1],
  ['National Gallery', 1.2903, 103.8515, '10:00', '19:00', 'in', 0], ['National Museum of Singapore', 1.2966, 103.8485, '10:00', '19:00', 'in', 0],
  ['ArtScience Museum', 1.2863, 103.8593, '10:00', '19:00', 'in', 0], ['S.E.A. Aquarium', 1.2583, 103.8205, '10:00', '19:00', 'in', 0],
  ['The Shoppes at Marina Bay Sands', 1.2840, 103.8590, '10:30', '22:00', 'in', 0], ['ION Orchard', 1.3040, 103.8318, '10:00', '22:00', 'in', 0],
  ['Bugis Junction', 1.2993, 103.8555, '10:00', '22:00', 'in', 0], ['VivoCity', 1.2644, 103.8222, '10:00', '22:00', 'in', 0],
  ['Marina Barrage', 1.2806, 103.8708, '', '', 'out', 0], ['Fort Canning Tree Tunnel', 1.2951, 103.8463, '', '', 'out', 0],
  ['Southern Ridges (Henderson Waves)', 1.2759, 103.8150, '', '', 'out', 0], ['Little India', 1.3066, 103.8518, '', '', 'out', 0],
  ['Clarke Quay', 1.2906, 103.8465, '', '', 'out', 0], ['Siloso Beach, Sentosa', 1.2545, 103.8115, '', '', 'out', 0],
  ['East Coast Park', 1.3008, 103.9122, '', '', 'out', 0],
];
for (const [name, , , open, close, io] of CATALOG) { INDOOR_OUTDOOR[name] ||= io; if (open) HOURS[name] ||= { open, close, est: true }; }

const kmBetween = (a, b) => Math.hypot(a.lat - b.lat, a.lon - b.lon) * 111;

// Sudah ada di jadwal atau pernah didatangi: tetap boleh ditambah, tapi diberi tahu dulu.
const placeKey = p => norm(baseName(p.name ?? p));
function beenThere(place) {
  const key = placeKey(place), { start } = openPlaces();
  const at = S.places.map((p, i) => placeKey(p) === key ? i : -1).filter(i => i >= 0);
  if (at.some(i => i < start)) return t('wasToday');
  if (at.length) return t('inPlan');
  const old = (S.log || []).findLast(v => placeKey(v) === key);
  if (!old) return '';
  const on = old.manual ? dateText(old.date) : new Date(old.at).toLocaleDateString(li() ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short' });
  return `${t('wasHere')}${on ? ` (${on})` : ''}`;
}
// Nama harus unik karena jadwal mencocokkan tempat lewat namanya.
function uniquePlace(place) {
  if (!S.places.some(x => norm(x.name) === norm(place.name))) return place;
  const { fix, last, ...copy } = place;
  let n = 2;
  while (S.places.some(x => norm(x.name) === norm(`${baseName(place.name)} · ${n}`))) n++;
  return { ...copy, name: `${baseName(place.name)} · ${n}` };
}

// Sisipkan tempat baru ke bagian yang belum dijalani. `k` = indeks di bagian itu; null = paling hemat jarak.
function insertPlace(place, k, span) {
  place = uniquePlace(withStay(place));
  if (span) place = { ...place, fix: span.fix, min: span.min };
  const { origin, places, start } = openPlaces();
  if (k == null) {
    const end = S.hotel && S.toHotel ? S.hotel : null;
    const chain = [origin, ...places, end];
    const extra = i => { const a = chain[i], b = chain[i + 1]; return (a ? kmBetween(a, place) : 0) + (b ? kmBetween(place, b) : 0) - (a && b ? kmBetween(a, b) : 0); };
    // Tanpa hotel awal, tempat pertama tetap jadi titik mulai.
    const from = origin ? 0 : Math.min(1, places.length);
    k = from;
    for (let i = from; i <= places.length; i++) if (extra(i) < extra(k)) k = i;
  }
  keepOriginal();
  applyOpen(start, [...places.slice(0, k), place, ...places.slice(k)]);
}

let category = 'popular', query = '', autoSearch = false;
const sightsFor = {};
async function loadSights() {
  const name = S.city.name;
  loading(t('loadPlace'));
  try { sightsFor[name] = await Live.sights(S.city); loading(null); if ($('d-mode').open) addPlaces(); }
  catch { loading(null); }
}
function sheet(title, ...nodes) {
  const d = $('d-mode');
  d.classList.remove('full');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: title }), btn('✕', () => d.close(), { className: 'ghost' })), ...nodes.filter(Boolean));
  if (!d.open) d.showModal();
}
// Semua celah yang bisa disisipi di sisa perjalanan.
function positionChoices(place, places, item) {
  const now = S.running ? S.steps[S.index] : null, here = now?.kind === 'visit' ? tx(now.title) : null;
  const home = S.hotel && S.toHotel;
  const next = here ? `${t('posAfter')} ${here}` : t('posNext');
  const list = [];
  // Pergi sekarang juga, lalu kembali menghabiskan sisa waktu di tempat ini.
  if (here && S.places.some(p => String(p.name) === String(now.title))) list.push(btn(`${t('posNow')} ${here}`, () => { $('d-mode').close(); goNow(place); }, { className: 'mode' }));
  if (!places.length) { if (S.running) list.push(item(home ? `${next}, ${t('posHome').toLowerCase()}` : next, 0)); else list.push(item(t('posLast'), 0)); return list; }
  list.push(item(next, 0), ...places.slice(0, -1).map((p, i) => item(`${t('posAfter')} ${tx(p.name)}`, i + 1)), item(home ? t('posHome') : t('posLast'), places.length));
  return list;
}
function goNow(place) {
  const s = S.steps[S.index], { places, start } = openPlaces();
  const current = S.places.find(p => String(p.name) === String(s.title));
  const left = Math.max(5, Math.round((s.end - Date.now()) / MIN));
  const added = uniquePlace(withStay(place));
  const { stick, ...again } = uniquePlace({ ...current, min: left });
  keepOriginal();
  s.minutes = Math.max(0, Math.round((Date.now() - s.start) / MIN)); s.end = Date.now();
  applyOpen(start, [added, again, ...places]);
  if (S.steps[S.index + 1]) jumpTo(S.index + 1);
}

function choosePosition(place) {
  const { places } = openPlaces();
  // Jam boleh dikosongkan; kalau diisi, urutannya mengikuti jam itu.
  // Jam yang sudah diisi di lembar Tambah tempat ikut terbawa.
  const clock = spanInputs($('addFrom').value, $('addTo').value);
  const item = (label, k, extra = '') => btn(label, () => { const span = clock.value(); $('d-mode').close(); $('addFrom').value = $('addTo').value = ''; insertPlace(place, k, span); }, { className: 'mode ' + extra });
  const again = beenThere(place);
  sheet(t('where'), el('p', {}, el('b', { textContent: tx(place.name) }), el('br'), el('span', { className: 'mut', textContent: hoursText(place) })),
    again ? el('div', { className: 'warn', textContent: `${again}. ${t('addAgain')}`, style: 'margin:0 0 10px' }) : '',
    el('div', { className: 'wrap', style: 'margin:0 0 10px' }, favButton(place, () => choosePosition(place))),
    clock.node,
    item(t('posBest'), null, 'on'),
    ...positionChoices(place, places, item));
}
// Tab "Terdekat": posisi diambil saat dibuka, lalu tempat di sekitar dicari di peta.
let nearPos = null, nearList = [], nearState = '';
async function locateNear() {
  nearState = 'busy';
  try {
    const at = await hereNow();
    nearPos = { lat: at.lat, lon: at.lon }; nearList = []; nearState = '';
  } catch { nearState = 'denied'; }
  const redraw = () => { if (category === 'near' && $('d-mode').open && $('d-mode').querySelector('.cats')) addPlaces(); };
  redraw();
  if (nearPos) try { nearList = await Live.nearby(nearPos); redraw(); } catch {}
}
const nearPool = () => {
  const known2 = S.city ? sightsFor[S.city.name] || [] : CATALOG.map(c => ({ name: c[0], lat: c[1], lon: c[2], min: 60, note: '' }));
  const seen = new Set();
  return [...known2, ...nearList].filter(p => !seen.has(norm(p.name)) && seen.add(norm(p.name))).filter(p => kmBetween(p, nearPos) < 5);
};
function addPlaces() {
  const isNear = category === 'near';
  if (isNear && !nearPos && !nearState) locateNear();
  const { origin, places } = openPlaces();
  const from = (isNear && nearPos) || origin || places[0] || S.city || { lat: 1.29, lon: 103.85 };
  const match = { popular: c => c[6], in: c => c[5] === 'in', out: c => c[5] === 'out' }[category];
  // Di tab "Populer", tempat yang cocok dengan minat ikut ditampilkan dan didahulukan.
  const pool = isNear ? (nearPos ? nearPool().map(p => ({ ...p, liked: likesOf(p, false) })) : []) : S.city ? (sightsFor[S.city.name] || []).filter((p, i) => category === 'popular' ? i < 15 || likesOf(p, false).length : p.io === category).map((p, i) => ({ ...p, liked: likesOf(p, i < 15) }))
    : CATALOG.map(c => ({ c, p: { name: c[0], lat: c[1], lon: c[2], min: 60, note: '' } })).filter(({ c, p }) => match(c) || (category === 'popular' && likesOf(p, false).length)).map(({ c, p }) => ({ ...p, liked: likesOf(p, !!c[6]) }));
  if (S.city && !sightsFor[S.city.name]) loadSights();
  const list = pool.filter(p => !S.places.some(x => String(x.name) === p.name))
    .sort((a, b) => (isNear ? 0 : b.liked.length - a.liked.length) || (category === 'popular' ? 0 : kmBetween(a, from) - kmBetween(b, from)))
    .slice(0, isNear ? 20 : undefined);
  // Ketikan menyaring daftar di HP; tombol Cari menambah hasil dari peta. Pengguna selalu memilih sendiri.
  const input = el('input', { type: 'search', placeholder: t('other'), value: query, autocomplete: 'off', name: 'q', enterKeyHint: 'search' });
  input.setAttribute('autocorrect', 'off');
  const box = el('div'), note = el('p', { className: 'mut' });
  const local = S.city ? sightsFor[S.city.name] || [] : [...CATALOG.map(([name, lat, lon]) => ({ name, lat, lon, min: 60, note: '' })), ...[...known.values()]];
  let found = [];
  const row = (p, extra) => {
    const again = beenThere(p);
    const b = btn(p.name, () => choosePosition({ ...p, min: p.min || 30 }), { className: 'mode' });
    b.append(el('small', { textContent: [`±${kmBetween(p, from).toFixed(1)} km`, extra].filter(Boolean).join(' · ') }));
    if (again) b.append(el('small', { className: 'been', textContent: again }));
    return b;
  };
  const draw = () => {
    const q = norm(input.value), seen = new Set();
    const fresh = p => { const k = `${norm(p.name)}|${p.lat.toFixed(3)}`; return !seen.has(k) && seen.add(k); };
    if (!q) {
      box.replaceChildren(...list.map(({ liked, ...p }) => row(p, `${ioText(p)} · ${hoursText(p)}${liked.length ? ` · ${t('forYou')}` : ''}`)), ...(list.length ? [] : [el('p', { className: 'mut', textContent: t(!isNear ? 'allAdded' : nearState === 'denied' ? 'nearDenied' : nearPos ? 'nearNone' : 'nearBusy') })]));
      return;
    }
    const near = local.filter(p => norm(p.name).includes(q)).filter(fresh).slice(0, 8);
    const more = found.filter(fresh);
    box.replaceChildren(...near.map(p => row(p, p.name.startsWith('MRT ') ? 'MRT' : ioText(p))), ...more.map(p => row(p, p.addr)));
  };
  const search = btn(t('find'), async () => {
    const v = input.value.trim();
    if (!v || busy) return;
    lock(true); note.textContent = `${t('searching')} ${v}…`;
    try {
      const c = S.city, area = c ? `viewbox=${c.lon - 1},${c.lat + 1},${c.lon + 1},${c.lat - 1}&bounded=1` : 'countrycodes=sg';
      // Koordinat atau tautan peta dikenali langsung; selain itu minta beberapa kandidat.
      found = /-?\d+\.\d{3,},\s*-?\d+\.\d{3,}/.test(v) ? [await resolve(v)].filter(Boolean)
        : (await osm(`search?limit=10&${area}&q=${encodeURIComponent(v)}`)).map(h => ({ name: h.name || String(h.display_name).split(',')[0], lat: +h.lat, lon: +h.lon, min: 60, note: '', addr: osmAddress(h) })).filter(inArea);
      draw();
      note.textContent = box.childElementCount ? t('pickOne') : `${t('notFound')}: ${v}. ${t('notFoundHint')}`;
    } catch (e) { note.textContent = askError(e); }
    lock(false);
  });
  input.oninput = () => { query = input.value; found = []; note.textContent = ''; draw(); };
  input.onkeydown = e => { if (e.key === 'Enter') { input.blur(); search.click(); } };
  sheet(t('pickT'),
    el('div', { className: 'seg cats' }, ...[['near', 'cNear'], ['popular', 'popular'], ['in', 'cIn'], ['out', 'cOut']].map(([c, k]) => btn(t(k), () => { category = c; query = ''; if (c === 'near') nearPos = null, nearState = ''; addPlaces(); }, { className: category === c ? 'on' : '' }))),
    el('div', { className: 'row', style: 'margin:10px 0' }, input, search), quickRow(choosePosition), note, box);
  draw();
  if (query && autoSearch) { autoSearch = false; search.click(); }
}

// Nama jalan tempat pengguna sekarang (OpenStreetMap); tanpa jaringan dipakai stasiun MRT terdekat.
let area = null, areaName = '', areaFrom = null, areaAt = 0;
async function nameArea(here) {
  if (areaFrom && kmBetween(areaFrom, here) < 0.1) return;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=en&lat=${here.lat.toFixed(4)}&lon=${here.lon.toFixed(4)}`);
    const a = (await r.json()).address || {};
    areaName = [a.road || a.pedestrian || a.neighbourhood || a.suburb, a.country].filter(Boolean).join(', ');
    areaFrom = here;
    const cc = String(a.country_code || '').toUpperCase();
    if (!cc) return weatherBar();
    S.hereCC = cc; S.hereCity = { name: a.city || a.town || a.county || a.state || a.country, lat: here.lat, lon: here.lon, cc };
    save(); render(); weatherBar();
  } catch (e) { /* pakai stasiun terdekat */ }
}
function locate(force) {
  if (window.claude || !('geolocation' in navigator) || document.hidden) return;
  if (!force && Date.now() - areaAt < MIN) return;
  areaAt = Date.now();
  navigator.geolocation.getCurrentPosition(p => { area = { lat: p.coords.latitude, lon: p.coords.longitude }; weatherBar(); nameArea(area); }, () => { area = null; weatherBar(); }, { maximumAge: 30000, timeout: 15000 });
}
function locationRow() {
  if (window.claude || !('geolocation' in navigator)) return null;
  const near = area && [...Engine.stations.values()].reduce((a, b) => kmBetween(b, area) < kmBetween(a, area) ? b : a);
  const text = !area ? t('areaAsk') : areaName || (inSG(area) ? `${near.name}, Singapore` : `${area.lat.toFixed(3)}, ${area.lon.toFixed(3)}`);
  const row = btn('', area ? myLocation : () => locate(true), { className: 'area' });
  row.append(icon('locate'), el('span', { textContent: text }));
  return S.me ? el('div', {}, el('p', { className: 'hello', textContent: `${t('hi')} ${S.me}, ${t('exploring')}` }), row) : row;
}
document.addEventListener('visibilitychange', () => locate(true));
setInterval(locate, 15000);

$('pick').onclick = () => { $('d-add').close(); query = ''; addPlaces(); };
// Menambah satu nama: tampilkan kandidatnya, jangan langsung dipilihkan.
$('add').onclick = () => {
  const v = $('name').value.trim();
  if (!v) return;
  $('name').value = ''; $('d-add').close(); query = v; autoSearch = true; addPlaces();
};
$('name').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('add').click(); } };
render();
locate(true);
