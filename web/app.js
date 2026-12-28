'use strict';
const $ = id => document.getElementById(id);
const KEY = 'jalansg-v1', MIN = 60000;
let S = { lang: 'id', gps: false, via: {}, places: [], start: '09:00', prefs: { mrt: 'prefer', bus: 'ok', walk: 'ok', taxi: 'ok', car: 'avoid' }, hotel: null, fromHotel: true, toHotel: true, max: '', limit: 0, steps: [], index: 0, running: false, tab: 'plan' };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
S.prefs.car ||= 'avoid';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
// [Indonesia, English]
// Dipakai renderList/render sejak awal, sebelum berkas lain dimuat.
let arranging = false, showPast = false;
const TEXT = {
  moreActs: ['Lainnya', 'More'], fewer: ['Tutup', 'Close'], stay: ['Durasi', 'Duration'], byClock: ['Atur berdasarkan jam', 'Set by time'], byClockOpt: ['Atur jam (opsional)', 'Set a time (optional)'], spanFrom: ['Dari jam', 'From'], spanTo: ['Sampai jam', 'To'], spanBad: ['Jam selesai harus setelah jam mulai, paling lama 12 jam', 'The end must be after the start, 12 hours at most'], favTitle: ['Favorit', 'Favourites'], noFavs: ['Belum ada. Tambahkan dari detail tempat di daftar rencana.', 'None yet. Add one from a place’s details in your plan.'], typeStay: ['Atau ketik sendiri (menit)', 'Or type it (minutes)'], useStay: ['Pakai', 'Set'], addedList: ['Sudah ditambahkan', 'Added so far'], planTrip: ['Rencanakan trip (bisa beberapa hari)', 'Plan a trip (one or more days)'], shareAll: ['Semua', 'Everything'], shareRest: ['Dari sekarang', 'From now on'], shareNone: ['Tidak ada tempat tersisa untuk dibagikan.', 'There are no places left to share.'], booking: ['Jam booking', 'Booking time'], bookingNote: ['Harus sudah sampai jam ini. Tempat ini tidak ikut diacak.', 'You must arrive by this time. This place is never reshuffled.'], save2: ['Simpan', 'Save'], unbook: ['Hapus jam booking', 'Remove booking time'],
  browse: ['Populer · Indoor · Outdoor', 'Popular · Indoor · Outdoor'],
  bestAt: ['terbaik', 'best'], atEnd: ['di akhir', 'last'], imHere: ['Saya di sini', "I'm here"],
  pdf: ['Export PDF (tabel)', 'Export PDF (table)'], colTime: ['Jam', 'Time'], colPlace: ['Tempat', 'Place'], colWay: ['Cara ke sana', 'How to get there'], colDur: ['Lama', 'Stay'],
  openLink: ['Buka itinerary ini di Searah >', 'Open this itinerary in Searah >'],
  optimise: ['Optimalkan rute', 'Optimise route'], optimised: ['Urutan baru', 'New order'],
  sureRemove: ['Yakin hapus?', 'Remove it?'],
  notBest: ['Urutan ini belum optimal', 'This order is not optimal'], longer: ['lebih lama di jalan', 'more travel time'], farther: ['lebih jauh', 'farther'],
  closedMore: ['ada tempat yang sudah tutup saat kamu tiba', 'some places will be closed when you arrive'], useBest: ['Pakai urutan optimal', 'Use the best order'],
  showPast: ['langkah sudah lewat', 'past steps'], visitedMark: ['sudah dikunjungi', 'visited'],
  arrange: ['Atur urutan', 'Rearrange'], arranged: ['Selesai mengatur', 'Done rearranging'],
  plan: ['Rencana', 'Plan'], go: ['Jalan', 'Go'], startAt: ['Mulai', 'Start'], transport: ['Transportasi', 'Transport'],
  car: ['Kendaraan pribadi', 'Private vehicle'], walk: ['Jalan kaki', 'Walking'], taxi: ['Taksi / Grab', 'Taxi / Grab'], fastest: ['Tercepat (umum)', 'Fastest (public)'],
  itin: ['Itinerary (baris pertama = titik awal)', 'Itinerary (first row = starting point)'],
  opt: ['Urutkan', 'Optimise'], make: ['Buat jadwal', 'Build schedule'],
  addTitle: ['Tambah tempat', 'Add a place'], add: ['Tambah', 'Add'],
  namePh: ['Nama tempat, hotel, atau stasiun', 'Place, hotel or station name'],
  paste: ['Tempel banyak sekaligus', 'Paste a whole list'], addAll: ['Tambahkan semua', 'Add all'],
  pastePh: ['Satu tempat per baris\nHaji Lane | 45\nHotel saya @1.2900,103.8500', 'One place per line\nHaji Lane | 45\nMy hotel @1.2900,103.8500'],
  sugTitle: ['Saran tempat', 'Suggestions'], wishPh: ['mis. kuliner halal dekat Bugis', 'e.g. halal food near Bugis'],
  ask: ['Tanya', 'Ask'], sample: ['Muat contoh itinerary', 'Load sample itinerary'],
  sure: ['Ketuk lagi untuk mengganti itinerary', 'Tap again to replace your itinerary'],
  limits: ['Waktu tempuh adalah perkiraan. Bus hanya rute langsung dan jam operasinya tidak dicek. LRT belum masuk. Sentosa Express memakai data bawaan, jadi cek jam dan tarif di stasiun.',
    'Travel times are estimates. Buses are direct routes only and operating hours are not checked. LRT is not included. Sentosa Express uses built-in data, so check hours and fare at the station.'],
  minutes: ['menit', 'minutes'], minutesAt: ['Menit di', 'Minutes at'], up: ['Naikkan', 'Move up'], down: ['Turunkan', 'Move down'], del: ['Hapus', 'Remove'],
  empty: ['Kosong. Tambah tempat, pilih saran, atau muat contoh di bawah.', 'Empty. Add a place, pick a suggestion or load the sample below.'],
  steps: ['langkah · selesai sekitar', 'steps · done around'], begin: ['Mulai perjalanan', 'Start trip'],
  late: ['telat', 'late'], ontime: ['tepat waktu', 'on time'], next: ['Berikutnya', 'Next'], done: ['selesai', 'finish'],
  advance: ['Lanjut ▸', 'Next ▸'], back: ['◂ Kembali', '◂ Back'], catchUp: ['Kejar jadwal', 'Catch up'],
  maps: ['Buka di Google Maps ↗', 'Open in Google Maps ↗'], remaining: ['lagi', 'left'],
  overTime: ['lewat', 'over'],
  noPlan: ['Belum ada jadwal. Isi itinerary di tab Rencana lalu ketuk Buat jadwal.', 'No schedule yet. Fill in the Plan tab, then tap Build schedule.'],
  searching: ['Mencari', 'Searching for'], notFound: ['Tidak ketemu', 'Not found'], added: ['Ditambahkan.', 'Added.'], addOne: ['+ Tambah', '+ Add'], addedOne: ['Ditambahkan', 'Added'],
  finding: ['Mencari saran…', 'Finding ideas…'], noIdeas: ['Tidak ada saran yang cocok.', 'No matching suggestions.'], popular: ['tempat wisata populer', 'popular sights'],
  busy: ['Terlalu sering, coba lagi sebentar.', 'Too many requests, try again shortly.'],
  shareTitle: ['Bagikan', 'Share'], share: ['Bagikan link itinerary', 'Share itinerary link'],
  importTitle: ['Buka kiriman teman', "Open a friend's itinerary"], open: ['Buka', 'Open'],
  importPh: ['Tempel link atau kode di sini', 'Paste the link or code here'],
  copiedLink: ['Link disalin. Kirim ke temanmu.', 'Link copied. Send it to your friend.'],
  copiedCode: ['Kode disalin. Temanmu menempelnya di "Buka kiriman teman".', 'Code copied. Your friend pastes it under "Open a friend\'s itinerary".'],
  copyManual: ['Salin teks di atas secara manual.', 'Copy the text above manually.'],
  nothing: ['Isi itinerary dulu.', 'Add some places first.'],
  badCode: ['Kode tidak bisa dibaca. Pastikan tersalin utuh.', 'Could not read that code. Make sure it was copied in full.'],
  incoming: ['Itinerary kiriman', 'Shared itinerary'], places: ['tempat', 'places'],
  accept: ['Pakai (ganti punyaku)', 'Use it (replace mine)'], ignore: ['Abaikan', 'Ignore'],
  hotelTitle: ['Hotel / titik tetap', 'Hotel / fixed point'], hotelPh: ['Nama hotel atau @lat,lon', 'Hotel name or @lat,lon'],
  set: ['Pasang', 'Set'], noHotel: ['Belum dipasang. Tanpa hotel, baris pertama itinerary jadi titik awal.', 'Not set. Without a hotel, the first itinerary row is the start.'],
  removeHotel: ['Hapus hotel', 'Remove hotel'], fromHotel: ['Mulai dari hotel', 'Start from the hotel'], toHotel: ['Kembali ke hotel di akhir', 'Return to the hotel at the end'],
  maxAt: ['Maks. pulang', 'Back by'],
  prefTitle: ['Transportasi', 'Transport'], prefHelp: ['Pilih boleh lebih dari satu. "Utamakan" dipakai dulu; kalau tidak cocok, disarankan yang lain. "Hindari" tidak dipakai.', 'Pick as many as you like. "Prefer" is tried first; if it does not fit, another is suggested. "Avoid" is not used.'],
  prefer: ['Utamakan', 'Prefer'], ok: ['Boleh', 'OK'], avoid: ['Hindari', 'Avoid'], mrt: ['MRT', 'MRT'], bus: ['Bus', 'Bus'],
  clear: ['Hapus semua', 'Clear all'], sureClear: ['Yakin hapus?', 'Really clear?'],
  dupe: ['Ditambahkan lagi, sebelumnya sudah ada', 'Added again, it was already in the list'], wait: ['Tunggu, masih mencari', 'Please wait, still searching'],
  over: ['Lewat batas jam pulang', 'Past your latest finish'], fit: ['Padatkan kunjungan', 'Shorten visits'],
  dropOne: ['Kalau masih lewat, hapus satu tempat lalu buat jadwal lagi.', 'If it is still over, remove a place and rebuild.'],
  addBtn: ['+ Tambah tempat', '+ Add a place'], close: ['Selesai', 'Done'], settings: ['Hotel & favorit', 'Hotel & favourites'],
  emptyTitle: ['Mau ke mana hari ini?', 'Where to today?'], emptyText: ['Tambahkan tempat, kami susun rute dan jamnya.', 'Add places and we will work out the route and times.'],
  noHotelChip: ['Pasang hotel', 'Set hotel'], until: ['pulang', 'by'], remove: ['Hapus', 'Remove'], stop: ['Berhenti', 'Stop'], finishAt: ['Selesai sekitar', 'Done around'],
  pin: ['Kunci di akhir', 'Keep last'], unpin: ['Lepas kunci', 'Unpin'],
  firstHint: ['Urutkan: baris pertama tetap jadi awal (atau hotel). Ketuk tempat untuk mengunci yang terakhir.', 'Optimise keeps the first row as start (or the hotel). Tap a place to pin it last.'],
  direction: ['Arah', 'Direction'],
  searchFail: ['Pencarian tidak bisa dihubungi. Cek internet, atau isi alamat / koordinat (1.3000, 103.8500).', 'Search is unreachable. Check your connection, or enter an address / coordinates (1.3000, 103.8500).'],
  notFoundHint: ['Coba alamat jalan, kode pos, atau koordinat (1.3000, 103.8500).', 'Try a street address, postcode or coordinates (1.3000, 103.8500).'],
  noMax: ['Tanpa batas pulang', 'No finish limit'],
  openAt: ['Buka', 'Open'], anyTime: ['Buka kapan saja', 'Open any time'], noHours: ['Jam buka belum diketahui', 'Opening hours unknown'], estimate: ['perkiraan', 'estimate'], opens: ['Jam buka', 'Opens'], closes: ['Jam tutup', 'Closes'],
  near: ['dekat', 'near'], check: ['Cek di Maps ↗', 'Check on Maps ↗'],
  offline: ['Claude tidak bisa dihubungi. Pakai nama dari daftar atau tambahkan @lat,lon.', 'Cannot reach Claude. Use a name from the list or add @lat,lon.'],
};
// Teks data (catatan tempat, kategori) yang aslinya berbahasa Indonesia.
const DATA_EN = {
  'Ikonik': 'Iconic', 'Foto': 'Photo spots', 'Belanja & Jajan': 'Shopping & Snacks', 'Alam': 'Nature',
  '41 Kreta Ayer Rd, cek jam buka': '41 Kreta Ayer Rd, check opening hours',
  'MRT Bayfront (mulai)': 'Bayfront MRT (start)',
};
const li = () => S.lang === 'en' ? 1 : 0;
const t = k => TEXT[k][li()];
// Teks langkah berbentuk [id, en]; jadwal lama yang tersimpan berupa string biasa.
const tx = v => Array.isArray(v) ? v[li()] : (li() && DATA_EN[v]) || v;
// Zona waktu kota tujuan (Singapura bila belum memilih kota).
const zone = () => S.city?.tz || 'Asia/Singapore';
self.cityNow = () => S.city;
const hm = d => new Date(d).toLocaleTimeString('en-GB', { timeZone: zone(), hour: '2-digit', minute: '2-digit' });
var zoneOffset = ms => { const p = new Date(ms).toLocaleString('sv-SE', { timeZone: zone() }); return Math.round((Date.parse(p.replace(' ', 'T') + 'Z') - ms) / 60000); };
// Tanggal hari yang sedang dibuka dalam rencana beberapa hari.
function tripDate() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: zone() });
  if (!S.trip?.date) return today;
  return S.trip.days?.[S.trip.day]?.date || new Date(Date.parse(S.trip.date + 'T12:00:00Z') + S.trip.day * 86400000).toISOString().slice(0, 10);
}
const atTime = time => { const guess = Date.parse(`${tripDate()}T${time}:00Z`); return guess - zoneOffset(guess) * 60000; };
// Durasi ditulis lengkap supaya tidak terbaca sebagai meter.
const mins = n => `${n} ${li() ? (Math.abs(n) === 1 ? 'minute' : 'minutes') : 'menit'}`;
// Satuan imperial: ubah jarak pada teks; "m" tanpa "±" berarti menit dan dibiarkan.
function units(text) {
  if (typeof text !== 'string' || S.units !== 'imperial') return text;
  return text.replace(/±\s?([\d.]+) ?km|([\d.]+) km/g, (_, a, b) => `${((a || b) / 1.609344).toFixed(1)} mi`).replace(/±\s?(\d+) ?m\b/g, (_, m) => `±${Math.round(m * 3.28084 / 10) * 10} ft`);
}

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v);
  if (typeof props.textContent === 'string') e.textContent = units(props.textContent);
  e.append(...kids.filter(x => x != null).map(units));
  return e;
}
const btn = (label, onclick, extra = {}) => el('button', { type: 'button', textContent: label, onclick, ...extra });
// Ikon garis sederhana, hanya untuk cuaca, hotel, lokasi, dan transportasi.
const ICONS = {
  car: 'M5 11l2-5h10l2 5M4 11h16v6H4zM7 17v2M17 17v2M7.5 14h.01M16.5 14h.01',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  plane: 'M21 15v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5.500z',
  ferry: 'M4 15l1-6h14l1 6-8 3zM8 9V5h8v4M3 21c2-2 4 0 6 0s4-2 6 0 4 0 6 0',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  locate: 'M21 3L3 10.5l7.5 3 3 7.5z',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  hotel: 'M3 20V5M3 15h18v5M21 15v-3a3 3 0 0 0-3-3h-7v6M7 12.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z',
  mrt: 'M7 3h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 10h14M9 14h.01M15 14h.01M8 17l-2 4M16 17l2 4',
  bus: 'M5 4h14a1 1 0 0 1 1 1v12H4V5a1 1 0 0 1 1-1zM4 11h16M8 14h.01M16 14h.01M7 17v3M17 17v3',
  walk: 'M13 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 8l-3 2-1 4M12 8l1 5 3 3 1 5M13 13l-2 3-3 5M12 8l3 3 3 1',
  taxi: 'M5 11l2-5h10l2 5M4 11h16v6H4zM7 17v2M17 17v2M7.5 14h.01M16.5 14h.01M10 3h4v3h-4z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  cloud: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z',
  rain: 'M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6.5 4.3 4.3 0 0 0 7 15zM8 18l-1 3M13 18l-1 3M18 18l-1 3',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ic'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', ICONS[name]); svg.append(path);
  return svg;
}
// Lambang transportasi untuk satu langkah; kunjungan dan waktu tunggu tidak punya.
const stepIcon = s => ({ walk: 'walk', taxi: 'taxi', car: 'car', bus: 'bus', transfer: 'mrt', ride: s.mode === 'ferry' ? 'ferry' : s.mode === 'plane' ? 'plane' : 'mrt' })[s.kind];
// Nomor bus atau kode jalur, ditulis dengan warna jalurnya.
function lineChip(s) {
  const line = s.kind === 'ride' || s.kind === 'bus' ? String(s.badge || '').trim() : '';
  return line && line.toUpperCase() !== 'BUS' ? el('span', { className: 'badge line-chip', textContent: line, style: 'background:' + s.color }) : null;
}
const marker = s => stepIcon(s) ? el('span', { className: 'dot mark', style: 'background:' + s.color }, icon(stepIcon(s))) : el('span', { className: 'dot', style: 'background:' + s.color });
// Lencana berupa lambang dan teks pendek; jalur MRT tetap memakai kode jalurnya.
const badge = s => el('span', { className: 'badge', textContent: { walk: ['Jalan', 'Walk'], taxi: ['Taksi', 'Taxi'], car: ['Nyetir', 'Drive'], bus: ['Bus', 'Bus'], visit: ['Kunjung', 'Visit'], wait: ['Tunggu', 'Wait'] }[s.kind]?.[li()] ?? s.badge, style: 'background:' + s.color });
const iconBadge = s => { const b = badge(s), name = stepIcon(s); if (name) b.prepend(icon(name)); return b; };
const msg = t => $('msg').textContent = t;

let lockedAt = null;
function lockPage() {
  const open = !!document.querySelector('dialog[open]');
  if (open === (lockedAt !== null)) return;
  const body = document.body;
  if (open) {
    lockedAt = scrollY;
    Object.assign(body.style, { position: 'fixed', top: `-${lockedAt}px`, left: '0', right: '0' });
  } else {
    Object.assign(body.style, { position: '', top: '', left: '', right: '' });
    window.scrollTo(0, lockedAt);
    lockedAt = null;
  }
}
for (const name of ['showModal', 'close']) {
  const original = HTMLDialogElement.prototype[name];
  HTMLDialogElement.prototype[name] = function (...args) { original.apply(this, args); lockPage(); };
}
// Tutup lewat tombol Escape tidak lewat close() di atas.
document.addEventListener('close', lockPage, true);

// Nama yang bisa dikenali tanpa internet: saran, contoh, dan stasiun MRT.
const known = new Map();
for (const s of Engine.stations.values()) known.set(('MRT ' + s.name).toLowerCase(), { name: 'MRT ' + s.name, lat: s.lat, lon: s.lon, min: 0, note: '' });
for (const p of [...CITY.sample, ...CITY.suggestions.flatMap(g => g.places)]) known.set(p.name.toLowerCase(), p);
$('known').append(...[...known.values()].map(p => el('option', { value: p.name })));

// Cocokkan ejaan yang kurang pas tanpa perlu bertanya ke Claude.
const norm = x => String(x).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const ALIAS = {
  'garden by the way': 'Gardens by the Bay', 'garden by the bay': 'Gardens by the Bay', 'fort canning tunnel': 'Fort Canning Tree Tunnel',
  'old hills police': 'Old Hill Street Police Station', 'old hill police': 'Old Hill Street Police Station',
  'kampong glam': 'Kampong Glam (Masjid Sultan)', 'quiec by olivia': 'Queic by Olivia', 'tokyo milk cheese': 'Tokyo Milk Cheese Factory (Paragon)',
  'beyond the vines': 'Takashimaya / Beyond The Vines', 'takashimaya': 'Takashimaya / Beyond The Vines', 'takashimay': 'Takashimaya / Beyond The Vines',
};
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}
function lookup(text) {
  const q = norm(text);
  if (ALIAS[q]) return known.get(ALIAS[q].toLowerCase());
  for (const name of [q, 'mrt ' + q]) for (const p of known.values()) if (norm(p.name) === name) return p;
  // Toleransi salah ketik kecil.
  for (const p of known.values()) if (q.length > 5 && distance(norm(p.name), q) <= Math.floor(q.length / 7)) return p;
  return null;
}
const has = p => S.places.some(x => norm(x.name) === norm(p.name));

// Lama kunjungan yang wajar menurut jenis tempatnya (menit). Urutan penting: yang khusus lebih dulu.
const STAYS = [
  [/universal studios|disney|legoland|theme park|europa.?park|portaventura/i, 480], [/adventure cove|water ?park|waterbom/i, 240], [/sentosa/i, 240],
  [/singapore zoo|bird ?(paradise|park)|safari park|\bzoo\b|kebun binatang/i, 210], [/night safari/i, 180], [/river wonders|aquarium|oceanarium/i, 150],
  [/gardens by the bay|louvre|vatican/i, 180], [/museum|muzium|gallery|galleria|galeri|rijks|prado|uffizi/i, 120], [/colosseum|colosseo|alhambra|versailles|sagrada/i, 120],
  [/jewel|vivo ?city|takashimaya|\bion\b|\bmall\b|shopping|outlet|plaza singapura|bugis junction|bugis\+|orchard road|mustafa|galeries lafayette/i, 120],
  [/botanic|garden|\bpark\b|taman|beach|pantai|\bpulau\b|island/i, 90], [/chinatown|little india|kampong glam/i, 90],
  [/temple|masjid|mosque|church|cathedral|basilica|shrine|klenteng|gereja/i, 40], [/hawker|food ?(centre|center|court)|market|pasar|lau pa sat|maxwell/i, 60],
  [/cafe|café|coffee|kopi|bakery|dessert|cheese|gelato|quiec|tea\b/i, 40], [/restaurant|resto|dining|kitchen|bistro/i, 60],
  [/barrage|flyer|observation|viewpoint|sky ?deck|tower|eiffel|tunnel/i, 45], [/lane|street|\bst\b|hill|station|merlion|fountain|bridge/i, 40],
];
const typicalMin = name => STAYS.find(([rule]) => rule.test(String(name)))?.[1];
// Atur berdasarkan jam: mulai dan selesai menentukan durasinya.
const toClock = s => +s.slice(0, 2) * 60 + +s.slice(3);
const plusClock = (s, m) => { const t = (toClock(s) + m) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const spanMinutes = (from, to) => { const m = from && to ? (toClock(to) - toClock(from) + 1440) % 1440 : 0; return m >= 5 && m <= 720 ? m : 0; };
// "12:30-16:00" di daftar tempelan atau isian trip.
function parseSpan(text) {
  const x = String(text || '').match(/^(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})$/);
  if (!x || +x[1] > 23 || +x[3] > 23 || +x[2] > 59 || +x[4] > 59) return null;
  const fix = `${x[1].padStart(2, '0')}:${x[2]}`, min = spanMinutes(fix, `${x[3].padStart(2, '0')}:${x[4]}`);
  return min ? { fix, min } : null;
}
// Dua isian jam. `lock` = jam mulai sudah lewat, jadi hanya selesainya yang bisa diubah.
function spanInputs(from = '', to = '', lock = false) {
  const start = el('input', { type: 'time', value: from, disabled: lock }), end = el('input', { type: 'time', value: to });
  const info = el('small', { className: 'mut' });
  const show = () => { const m = spanMinutes(start.value, end.value); info.textContent = m ? `${t('stay')} ${mins(m)}` : start.value && end.value ? t('spanBad') : ''; };
  start.oninput = end.oninput = show;
  show();
  const node = el('div', { className: 'span' }, el('b', { textContent: t('byClock') }),
    el('div', { className: 'two' }, el('label', {}, el('small', { textContent: t('spanFrom') }), start), el('label', {}, el('small', { textContent: t('spanTo') }), end)), info);
  return { node, value: () => { const min = spanMinutes(start.value, end.value); return min ? { fix: start.value, min, to: end.value } : null; } };
}
function spanField(from, to, use, lock) {
  const f = spanInputs(from, to, lock);
  f.node.append(btn(t('useStay'), () => { const v = f.value(); if (v) use(v); }, { className: 'swap tint wide' }));
  return f.node;
}
// Hanya mengganti durasi bawaan; durasi yang diisi sendiri dan hotel dibiarkan.
const withStay = p => p.fix || p.hotel || (p.min && ![30, 45, 60, 75].includes(p.min)) || p.min === 0 ? p : { ...p, min: typicalMin(p.name) || p.min || 60 };
// Tempat yang sama boleh masuk lagi; namanya diberi nomor supaya tidak tertukar.
function numbered(p, list) {
  if (!list.some(x => norm(x.name) === norm(p.name))) return p;
  const { fix, last, ...copy } = p, base = String(p.name).replace(/ · \d+$/, '');
  let n = 2;
  while (list.some(x => norm(x.name) === norm(`${base} · ${n}`))) n++;
  return { ...copy, name: `${base} · ${n}` };
}

let sample = null, canSearch = false, busy = false;
const inSG = p => p && p.lat > 1.15 && p.lat < 1.48 && p.lon > 103.6 && p.lon < 104.1;
// Di dalam kota tujuan (±150 km), atau Singapura bila belum memilih kota.
const inCity = (p, city) => city ? p && Math.hypot(p.lat - city.lat, (p.lon - city.lon) * Math.cos(city.lat * Math.PI / 180)) * 111 < 150 : inSG(p);
const inArea = p => inCity(p, S.city);

async function askClaude(prompt) {
  return sample.json(prompt, canSearch ? { webSearch: true } : {});
}
const askError = e => t(e?.code === 'rate_limited' ? 'busy' : sample ? 'offline' : 'searchFail');

const ADDR = {
  'Merlion Park': '1 Fullerton Rd, Singapore 049213', 'Gardens by the Bay': '18 Marina Gardens Dr, Singapore 018953',
  'Marina Barrage': '8 Marina Gardens Dr, Singapore 018951', 'Jewel Changi': '78 Airport Blvd, Singapore 819666',
  'Chinatown': 'Pagoda St, Chinatown', 'Ann Siang Hill': 'Ann Siang Hill, Chinatown', 'Haji Lane': 'Haji Lane, Kampong Glam',
  'Kampong Glam (Masjid Sultan)': '3 Muscat St, Singapore 198833', 'Little India': 'Serangoon Rd, Little India',
  'Old Hill Street Police Station': '140 Hill St, Singapore 179369', 'Fort Canning Tree Tunnel': 'Fort Canning Park, Penang Rd',
  'National Gallery': "1 St Andrew's Rd, Singapore 178957", 'Takashimaya / Beyond The Vines': '391 Orchard Rd, Singapore 238872',
  'Tokyo Milk Cheese Factory (Paragon)': '290 Orchard Rd, Singapore 238859', 'Queic by Olivia': '41 Kreta Ayer Rd, Singapore 089003',
  'Bugis Street': '3 New Bugis St, Singapore 188867', 'Singapore Botanic Gardens': '1 Cluny Rd, Singapore 259569',
  'Southern Ridges (Henderson Waves)': 'Henderson Rd, Singapore', 'MRT Bayfront (mulai)': 'Bayfront MRT, 11 Bayfront Ave',
};
const addressOf = p => p.addr || ADDR[p.name] || '';
function nearStation(p) {
  if (S.city) return S.city.name;
  const d = s => Math.hypot((s.lat - p.lat) * 111320, (s.lon - p.lon) * 111290);
  const s = [...Engine.stations.values()].reduce((x, y) => d(y) < d(x) ? y : x);
  return `${t('near')} MRT ${s.name} (±${Math.round(d(s) / 10) * 10} m)`;
}
// Jam buka: isian sendiri mengalahkan data bawaan.
// Kunjungan ulang diberi nomor ("Bugis Junction · 2"); data tempatnya tetap dari nama aslinya.
const baseName = n => String(n).replace(/ · \d+$/, '');
function hoursOf(p) {
  const h = { ...HOURS[baseName(p.name)] };
  if (p.open) h.open = p.open;
  if (p.close) h.close = p.close;
  return Object.keys(h).length ? h : null;
}
const withHours = p => ({ ...p, hr: hoursOf(p) });
const minutesOf = hhmm => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3);
function hoursText(p) {
  const h = hoursOf(p);
  if (!h) return t('noHours');
  return [h.open || h.close ? `${t('openAt')} ${h.open || '?'}–${h.close || '?'}` : t('anyTime'),
    h.best ? `${t('bestAt')} ${h.best[0]}–${h.best[1]}` : null, h.est && !p.open && !p.close ? t('estimate') : null].filter(Boolean).join(' · ');
}
const whereIs = p => addressOf(p) || nearStation(p);
const mapLink = p => el('a', { href: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`, target: '_blank', rel: 'noopener', textContent: t('check') });

// Di luar claude.ai: cari lewat OpenStreetMap (Nominatim), maksimal 1 permintaan per detik.
let lastSearch = 0;
async function osm(path) {
  await new Promise(r => setTimeout(r, Math.max(0, lastSearch + 1100 - Date.now())));
  lastSearch = Date.now();
  const res = await fetch(`https://nominatim.openstreetmap.org/${path}&format=jsonv2&addressdetails=1`);
  if (!res.ok) throw new Error('search ' + res.status);
  return res.json();
}
function osmAddress(hit) {
  const a = hit.address || {};
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  const parts = [street, a.suburb || a.neighbourhood, a.postcode && `${a.city || a.town || a.country || ''} ${a.postcode}`.trim()].filter(Boolean);
  return parts.length ? parts.join(', ') : String(hit.display_name || '').split(',').slice(0, 3).join(',');
}
async function geocode(text) {
  // Coba nama lengkap, lalu tanpa embel-embel "by ..." atau keterangan dalam kurung.
  const tries = [...new Set([text, text.replace(/\s+by\s+.*$|\(.*?\)/gi, '').trim()])].filter(Boolean);
  for (const q of tries) {
    const c = S.city, box = c ? `viewbox=${c.lon - 1},${c.lat + 1},${c.lon + 1},${c.lat - 1}&bounded=1` : 'countrycodes=sg';
    const [hit] = await osm(`search?limit=1&${box}&q=${encodeURIComponent(q)}`);
    if (!hit) continue;
    const p = { name: text, lat: +hit.lat, lon: +hit.lon, min: 60,
      note: '', addr: osmAddress(hit) };
    if (inSG(p)) return p;
  }
  return null;
}

async function resolve(text) {
  // "nama @lat,lon" atau tautan Google Maps lengkap (mengandung @lat,lon).
  const at = text.match(/(?:[@=]|^|\s)(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/);
  if (at) {
    const p = { name: text.slice(0, at.index).replace(/https?:\S*/, '').trim() || (li() ? 'Map point' : 'Titik di peta'), lat: +at[1], lon: +at[2], min: 60, note: '' };
    if (!inArea(p)) return null;
    if (!sample) try { p.addr = osmAddress(await osm(`reverse?lat=${p.lat}&lon=${p.lon}`)); } catch { /* alamat opsional */ }
    return p;
  }
  const hit = !S.city && lookup(text);
  if (hit) return { ...hit };
  if (!sample) return geocode(text);
  const r = await askClaude(`Find this place in ${S.city?.name || 'Singapore'}: ${JSON.stringify(text)}. Reply with JSON only: {"found":true|false,"name":"","address":"street address with postcode","lat":0,"lon":0,"note":"at most 15 words in ${li() ? 'English' : 'Indonesian'}: street or mall and opening hours"}. If you are not reasonably sure where it is, found=false.`);
  const p = r && r.found && { name: String(r.name || text), lat: Number(r.lat), lon: Number(r.lon), min: 60, addr: String(r.address || '').slice(0, 160), note: String(r.note || '').slice(0, 140) + (li() ? ' · check Maps' : ' · cek di Maps') };
  return inArea(p) ? p : null;
}

function changed() {
  if (S.running && S.steps.length && S.places.length && typeof replan === 'function') return replan();
  S.steps = []; S.running = false; S.index = 0; delete S.finished; save(); render();
}

// Satu pencarian saja dalam satu waktu: ketukan ulang tidak menggandakan daftar.
function lock(on) {
  busy = on;
  for (const id of ['add', 'addPaste', 'setHotel', 'sample']) $(id).disabled = on;
}
async function addLines(lines) {
  if (busy) { msg(t('wait')); return lines; }
  lock(true);
  const failed = [], again = [], added = [];
  const todo = lines.map(x => x.trim()).filter(Boolean);
  for (const [n, line] of todo.entries()) {
    const [raw, mins] = line.split('|').map(x => x.trim());
    const name = raw.replace(/^(\d+[.)]|[-•*])\s+/, '');
    if (!name) continue;
    msg(`${t('searching')} ${n + 1}/${todo.length}: ${name}…`);
    let p = null;
    try { p = await resolve(name); } catch (e) { msg(askError(e)); failed.push(line); continue; }
    if (!p) { failed.push(line); continue; }
    p = withStay(p);
    if (mins && !isNaN(+mins)) p.min = +mins;
    const span = parseSpan(mins);
    if (has(p)) again.push(name);
    p = numbered(p, S.places);
    if (span) p = { ...p, ...span };
    S.places.push(p); added.push(`${p.name} — ${whereIs(p)}`);
    // Tempat berjam langsung ditaruh di urutan yang keburu.
    if (span && !S.running && typeof placeFixed === 'function') S.places = placeFixed(S.places, openPlaces().origin);
    changed();
  }
  lock(false); render();
  msg([failed.length ? `${t('notFound')}: ${failed.join(', ')}` : added.length === 1 ? `${t('added')} ${added[0]}` : t('added'), again.length ? `${t('dupe')}: ${again.join(', ')}` : ''].filter(Boolean).join(' · '));
  return failed;
}

function move(i, d) {
  const j = i + d;
  if (j < (S.running ? openPlaces().start : 0) || j >= S.places.length || S.places[i].fix) return;
  [S.places[i], S.places[j]] = [S.places[j], S.places[i]];
  const done = S.running ? openPlaces().start : 0;
  S.places = [...S.places.slice(0, done), ...stickPlaces(S.places.slice(done))];
  changed();
}

let openRow = null;
function renderList() {
  if (typeof autoFavs === 'function') autoFavs();
  const fixed = S.running && typeof openPlaces === 'function' ? openPlaces().start : 0;
  $('list').replaceChildren(...S.places.map((p, i) => {
    const open = openRow === p.name && !arranging;
    const minutes = d => { p.min = Math.max(0, p.min + d); changed(); };
    return el('div', { className: 'place' },
      el('button', { type: 'button', className: 'head', 'aria-expanded': open, onclick: () => { openRow = open ? null : p.name; renderList(); } },
        el('span', { className: 'num', textContent: i + 1 }), el('span', { className: 'name' }, tx(p.name) + (p.fix ? ` · ${p.fix}–${plusClock(p.fix, p.min)}` : typeof stickText === 'function' && stickText(p) ? ` · ${stickText(p)}` : ''), el('small', { textContent: whereIs(p) }), el('small', { textContent: (typeof ioText === 'function' ? ioText(p) + ' · ' : '') + '' + hoursText(p) })),
        el('span', { className: 'mut', textContent: i < fixed ? t('visitedMark') : arranging ? '' : mins(p.min) })),
      arranging && i >= fixed ? el('div', { className: 'arrows' },
        btn('↑', () => move(i, -1), { 'aria-label': t('up'), disabled: i === fixed || !!p.fix }),
        btn('↓', () => move(i, 1), { 'aria-label': t('down'), disabled: i === S.places.length - 1 || !!p.fix })) : null,
      open ? el('div', { className: 'tools' },
        el('p', { style: 'margin:0 0 10px' }, el('span', { className: 'mut', textContent: whereIs(p) + ' · ' }), mapLink(p)),
        HOURS[p.name]?.tip ? el('p', { className: 'mut', textContent: tx(HOURS[p.name].tip), style: 'margin:0 0 10px' }) : null,
        el('div', { className: 'wrap', style: 'margin:0 0 10px' }, ...['in', 'mix', 'out'].map(k => btn(t(k), () => { p.io = k; save(); render(); }, { className: 'swap' + (ioOf(p) === k ? ' sel' : '') }))),
        el('div', { className: 'two', style: 'margin:0 0 10px' }, ...['open', 'close'].map(k => el('label', { className: 'mut' }, t(k === 'open' ? 'opens' : 'closes'),
          el('input', { type: 'time', value: hoursOf(p)?.[k] || '', onchange: e => { if (e.target.value) p[k] = e.target.value; else delete p[k]; changed(); } })))),
        p.note ? el('p', { className: 'mut', textContent: tx(p.note), style: 'margin:0 0 10px' }) : null,
        typeof favButton === 'function' ? el('div', { className: 'wrap', style: 'margin:0 0 10px' }, favButton(p, renderList)) : null,
        typeof bookingField === 'function' && i >= fixed ? bookingField(p.name) : null,
        typeof positionField === 'function' && i >= fixed ? positionField(p.name) : null,
        stayInput(p.min, n => minutes(n - p.min)),
        i >= fixed ? spanField(p.fix || '', p.fix ? plusClock(p.fix, p.min) : '', v => setSpan(p.name, v)) : null,
        el('div', { className: 'wrap' },
          btn('−15', () => minutes(-15)), btn('+15', () => minutes(15)),
          btn('↑', () => move(i, -1), { 'aria-label': t('up') }), btn('↓', () => move(i, 1), { 'aria-label': t('down') }),
          btn(t('remove'), () => { S.places.splice(i, 1); changed(); }, { className: 'danger' }))) : null);
  }));
  // Trip baru (kota, tanggal, beberapa hari) bisa dimulai langsung dari sini.
  const planTrip = typeof onboarding === 'function' ? btn(t('planTrip'), () => onboarding(), { className: 'swap tint wide', id: 'planTrip' }) : null;
  if (!S.places.length) $('list').append(el('div', { className: 'empty' }, el('b', { textContent: t('emptyTitle') }), el('span', { className: 'mut', textContent: t('emptyText') }), planTrip || ''));
  else $('list').append(el('div', { className: 'place' }, btn(t('clear'), e => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = t('sureClear'); return; }
    S.places = []; delete S.backup; changed(); msg('');
  }, { className: 'ghost red', disabled: busy })));
  if (S.places.length > 2) $('list').append(el('p', { className: 'mut', textContent: t('firstHint') }));
  if (S.places.length && planTrip) $('list').append(planTrip);
  if (S.places.length > 1 && !S.city) $('list').prepend(btn(t(arranging ? 'arranged' : 'arrange'), () => { arranging = !arranging; renderList(); }, { className: 'swap' + (arranging ? ' sel' : '') }));
  const banner = typeof orderBanner === 'function' ? orderBanner() : null;
  if (banner) $('list').prepend(banner);
  if (S.places.length > 1 && !S.city) $('list').prepend(el('p', { className: 'mut', textContent: `${t('direction')}: ${Engine.areas(route()).join(' → ')}` }));
  $('opt').disabled = S.places.length < 3;
  $('make').disabled = route().length < 2;
}

// Rute lengkap: hotel sebagai awal dan/atau akhir.
function route(places = S.places) {
  const h = S.hotel && { ...S.hotel, min: 0, note: '' };
  return [...(h && S.fromHotel ? [h] : []), ...places, ...(h && S.toHotel ? [h] : [])];
}
function renderSettings() {
  const wanted = ['mrt', 'bus', 'walk', 'taxi', 'car'].filter(m => S.prefs[m] === 'prefer').map(t).join(', ');
  // Jam dan transportasi diatur di perencana trip; hotel dan favorit di lembarnya sendiri.
  const planAt = id => () => { onboarding(tripDate()); $('d-mode').querySelector(id)?.scrollIntoView({ block: 'start' }); };
  const chip = (text, name, open) => { const b = btn(text, open); if (name) b.prepend(icon(name)); return b; };
  $('chips').replaceChildren(chip(`${S.start}${S.max ? ` – ${S.max}` : ''}`, null, planAt('#gTime')), chip(`${S.hotel ? S.hotel.name : t('noHotelChip')}`, 'hotel', () => $('d-set').showModal()), chip(`${wanted || t('prefTitle')}`, ['mrt', 'bus', 'walk', 'taxi', 'car'].find(m => S.prefs[m] === 'prefer') || 'mrt', planAt('#gWay')));
  $('hotelName').replaceChildren(...(S.hotel
    ? [el('b', { textContent: '' + S.hotel.name }), el('br'), whereIs(S.hotel) + ' · ', mapLink(S.hotel), el('br'), btn(t('removeHotel'), () => { S.hotel = null; changed(); }, { className: 'danger' })]
    : [t('noHotel')]));
  $('fromHotel').checked = S.fromHotel; $('toHotel').checked = S.toHotel;
  $('fromHotel').disabled = $('toHotel').disabled = !S.hotel;
  const favs = S.favs || [];
  $('favs').replaceChildren(...(favs.length ? favs.map(f => el('div', { className: 'line' }, el('span', {}, f.name, f.addr ? el('small', { textContent: f.addr }) : ''),
    btn(t('remove'), () => { toggleFav(f); renderSettings(); }, { className: 'swap danger' }))) : [el('p', { className: 'mut', textContent: t('noFavs') })]));
}
function limitWarning(index) {
  if (!S.limit || !S.steps.length) return null;
  const over = Math.ceil((S.steps.at(-1).end - S.limit) / MIN);
  if (over <= 0) return null;
  return el('div', {}, el('p', { className: 'warn', textContent: `${t('over')} ${hm(S.limit)}: +${mins(over)}` }),
    btn(t('fit'), () => { Engine.catchUp(S.steps, index, S.limit); save(); render(); msg(''); }),
    el('p', { className: 'mut', textContent: t('dropOne') }));
}

// Daftar yang sudah masuk, langsung di lembar Tambah tempat.
function renderAdded() {
  const done = S.running && typeof openPlaces === 'function' ? openPlaces().start : 0;
  $('added').replaceChildren(...(S.places.length ? [el('h3', { textContent: `${t('addedList')} (${S.places.length})` })] : []),
    ...S.places.map((p, i) => el('div', { className: 'line' }, el('span', { textContent: `${i + 1}. ${tx(p.name)}` }),
      i < done ? el('small', { className: 'mut', textContent: t('visitedMark') })
        : btn(t('remove'), () => { S.places.splice(i, 1); changed(); }, { className: 'swap danger' }))));
}
function stayInput(value, use) {
  const input = el('input', { type: 'number', inputMode: 'numeric', min: 5, max: 720, value });
  const apply = () => { const n = Math.round(+input.value); if (n) use(Math.min(720, Math.max(5, n))); };
  input.onkeydown = e => { if (e.key === 'Enter') apply(); };
  return el('div', { className: 'stayrow' }, el('label', {}, el('small', { textContent: t('typeStay') }), input), btn(t('useStay'), apply));
}
function renderSuggestions() {
  $('sug').replaceChildren(...(S.city ? [] : CITY.suggestions).map(g => el('div', {},
    el('h2', { textContent: tx(g.category) }),
    el('div', { className: 'wrap' }, ...g.places.map(p => {
      const has = S.places.some(x => x.name === p.name);
      return btn((has ? '' : '+ ') + p.name, () => {
        const i = S.places.findIndex(x => x.name === p.name);
        if (busy) return;
        i < 0 ? S.places.push(withStay({ ...p })) : S.places.splice(i, 1);
        changed();
      }, { className: has ? 'on' : '' });
    })))));
}

function warning(s) {
  const text = s.alt || (typeof nightWarning === 'function' && nightWarning(s)) || (s.kind === 'visit' && Engine.advice(s));
  return text ? el('div', { className: 'warn', textContent: '' + tx(text) }) : null;
}
// Tombol jarang dipakai disembunyikan di balik "Lainnya"; tertutup lagi begitu pindah langkah.
let moreAt = -1;
function liveCard() {
  const box = $('live');
  const over = typeof showFinished === 'function' && showFinished();
  box.hidden = !S.steps.length && !over;
  if (box.hidden) return;
  if (over) return box.replaceChildren(finishedCard());
  if (!S.running) {
    box.replaceChildren(el('div', { className: 'mut', textContent: t('finishAt') }),
      el('div', { className: 'big', textContent: hm(S.steps.at(-1).end) }),
      limitWarning(-1) ?? '',
      typeof calendarBox === 'function' ? calendarBox() : '',
      btn(t('begin'), () => { if (typeof askNotify === 'function') askNotify(); Engine.schedule(S.steps, 0, Date.now()); S.index = 0; S.running = true; S.tripStart = Date.now(); save(); render(); scrollTo(0, 0); }, { className: 'pri' }));
    return;
  }
  const s = S.steps[S.index], next = S.steps[S.index + 1];
  const late = Math.round((s.end - s.planned) / MIN);
  const travel = { taxi: 'driving', car: 'driving', walk: 'walking' }[s.kind] || 'transit';
  box.replaceChildren(...[
    el('div', { className: 'row' }, iconBadge(s), s.kind === 'bus' ? lineChip(s) : null, el('span', { className: 'mut grow', textContent: `${S.index + 1}/${S.steps.length}` }),
      el('b', { textContent: hm(s.end), style: 'color:#6fd08c' })),
    el('div', { className: 'big', textContent: tx(s.title) }),
    el('div', { className: 'mut', textContent: tx(s.detail) }),
    warning(s),
    typeof timetable === 'function' ? timetable(s, S.index) : null,
    el('div', { className: 'bar' }, el('i', { id: 'fill', style: 'background:' + s.color })),
    el('div', { className: 'row' }, el('b', { id: 'left', className: 'grow' }),
      el('span', { textContent: late > 1 ? `${t('late')} ${mins(late)}` : t('ontime'), style: 'color:' + (late > 1 ? '#ffae57' : '#6fd08c') })),
    btn(typeof advanceLabel === 'function' ? advanceLabel() : t('advance'), () => {
      if (!next) return askFinish();
      if (typeof record === 'function') record(s);
      Engine.schedule(S.steps, S.index + 1, Date.now()); S.index++;
      save(); render();
    }, { className: 'pri' }),
    el('div', { className: 'quickrow' }, ...[
      // Saat berkunjung bisa dikurangi atau ditambah; sisa 10 menit atau kurang tidak bisa dipotong lagi.
      s.kind === 'visit' ? btn(`−${mins(10)}`, () => setDuration(S.index, s.minutes - 10), { id: 'less', disabled: s.end - Date.now() <= 10 * MIN }) : null,
      s.kind === 'visit' ? btn(`+${mins(10)}`, () => setDuration(S.index, s.minutes + 10)) : typeof modeButton === 'function' ? modeButton(S.index) : null,
      btn(t(moreAt === S.index ? 'fewer' : 'moreActs'), () => { moreAt = moreAt === S.index ? -1 : S.index; liveCard(); }, { id: 'more', ariaExpanded: String(moreAt === S.index) })].filter(Boolean)),
    moreAt !== S.index ? null : el('div', { className: 'actions' }, ...[
      typeof stationButton === 'function' ? stationButton(S.index) : null,
      s.kind === 'visit' && typeof modeButton === 'function' ? modeButton(S.index) : null,
      typeof editPlaces === 'function' ? btn(t('edit'), editPlaces) : null,
      typeof hereButton === 'function' ? hereButton() : null,
      typeof gpsBox === 'function' ? gpsBox() : null,
      s.kind === 'visit' ? null : btn(`+${mins(10)}`, () => { s.minutes += 10; Engine.schedule(S.steps, S.index, s.start); save(); render(); }),
      btn(t('back'), () => { S.index--; save(); render(); }, { disabled: !S.index }),
      late > 1 ? btn(t('catchUp'), () => { Engine.catchUp(S.steps, S.index, S.steps.at(-1).planned); save(); render(); }) : null,
      btn(t('stop'), () => askFinish(), { className: 'danger' })].filter(Boolean)),
    typeof gpsText === 'function' && gpsText() !== null ? el('div', { id: 'gpsinfo', className: 'mut', textContent: gpsText() }) : null,
    el('div', { className: 'next', textContent: `${t('next')}: ${next ? tx(next.title) : t('done')}` }),
    s.dest ? el('p', { style: 'margin:8px 0 0' }, el('a', { href: `https://www.google.com/maps/dir/?api=1&destination=${s.dest.lat},${s.dest.lon}&travelmode=${travel}`, target: '_blank', rel: 'noopener', textContent: t('maps') })) : null,
    limitWarning(S.index)].filter(Boolean));
  tick();
}

function tick() {
  if (typeof gpsSync === 'function') gpsSync();
  if (typeof remind === 'function') remind();
  if (typeof Live !== 'undefined') Live.freshen();
  if (!S.running || !$('left')) return;
  const s = S.steps[S.index], left = s.end - Date.now();
  const sec = Math.max(0, Math.round(left / 1000));
  if ($('less')) $('less').disabled = left <= 10 * MIN;
  // Lewat waktu: hitung maju supaya kelihatan sudah kelebihan berapa lama.
  const over = Math.max(0, Math.floor(-left / 1000)), span = left > 0 ? sec : over;
  const clock = [Math.floor(span / 3600), Math.floor(span / 60) % 60, span % 60].filter((n, i) => i || n).map((n, i) => i ? String(n).padStart(2, '0') : n).join(':');
  $('left').textContent = left > 0 ? `${clock} ${t('remaining')}` : `+${clock} ${t('overTime')}`;
  $('left').style.color = left > 0 ? '' : '#ffae57';
  $('fill').style.width = Math.min(100, Math.max(0, (Date.now() - s.start) / (s.end - s.start) * 100)) + '%';
}

function render() {
  document.documentElement.lang = S.lang;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-p]')) e.placeholder = t(e.dataset.p);
  $('lang').replaceChildren(icon('globe'));
  $('lang').setAttribute('aria-label', li() ? 'Language' : 'Bahasa');
  $('plan').hidden = S.tab !== 'plan';
  $('go').hidden = S.tab !== 'go';
  $('t-plan').className = S.tab === 'plan' ? 'on' : '';
  $('t-go').className = S.tab === 'go' ? 'on' : '';
  renderSettings(); renderList(); renderSuggestions(); renderAdded(); liveCard();
  $('late').replaceChildren((typeof lateCard === 'function' && lateCard()) || '');
  if (typeof weatherBar === 'function') weatherBar();
  if (typeof showIncoming === 'function' && !$('incoming').hidden) showIncoming();
  $('steps').replaceChildren(...S.steps.map((s, i) => el('div', { className: ['step', s.kind, S.running && i < S.index ? 'done' : '', S.running && i === S.index ? 'now' : ''].join(' ') },
    el('time', { textContent: hm(s.start) }), marker(s),
    el('div', { className: 'body' }, lineChip(s), el('b', { textContent: tx(s.title) }),
      el('div', { className: 'mut', textContent: s.kind === 'visit' ? mins(s.minutes) : `${tx(s.detail)} · ${mins(s.minutes)}` }),
      warning(s),
      typeof timetable === 'function' ? timetable(s, i) : null,
      typeof visitButtons === 'function' ? visitButtons(s, i) : null,
      typeof modeButton === 'function' && s.key && s.key !== S.steps[i - 1]?.key ? el('div', { className: 'wrap' }, mapButton(i), modeButton(i) || '') : null))));
  // Ketuk langkah perjalanan untuk membuka rutenya.
  if (typeof legMap === 'function') [...$('steps').children].forEach((node, i) => {
    const href = legMap(i);
    if (!href) return;
    node.classList.add('tap');
    node.onclick = e => { if (!e.target.closest('a, button')) window.open(href, '_blank', 'noopener'); };
  });
  if (S.running && S.index > 0 && typeof orderCheck === 'function') {
    [...$('steps').children].forEach((node, i) => { node.hidden = !showPast && i < S.index; });
    $('steps').prepend(btn(`${showPast ? '▾' : '▸'} ${S.index} ${t('showPast')}`, () => { showPast = !showPast; render(); }, { className: 'past' }));
  }
  if (typeof dayBar === 'function') { dayBar(); mealCard(); }
  if (typeof Live !== 'undefined' && S.steps.length) setTimeout(Live.refine, 0);
  if (!S.steps.length && !(typeof showFinished === 'function' && showFinished())) $('steps').append(el('div', { className: 'empty' }, el('span', { className: 'mut', textContent: t('noPlan') })));
}

function setLang(lang) {
  S.lang = lang; delete $('sample').dataset.sure; $('msg').textContent = ''; $('ideas').replaceChildren(); save(); render();
}
$('lang').onclick = () => {
  const d = $('d-mode');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: li() ? 'Language' : 'Bahasa' }), btn('✕', () => d.close(), { className: 'ghost' })),
    ...[['id', 'Bahasa Indonesia'], ['en', 'English']].map(([code, name]) => btn(name, () => { d.close(); setLang(code); }, { className: 'mode' + ((li() ? 'en' : 'id') === code ? ' on' : '') })));
  d.showModal();
};
$('t-plan').onclick = () => { S.tab = 'plan'; save(); render(); };
$('t-go').onclick = () => { S.tab = 'go'; save(); render(); };
$('fromHotel').onchange = e => { S.fromHotel = e.target.checked; changed(); };
$('toHotel').onchange = e => { S.toHotel = e.target.checked; changed(); };
$('setHotel').onclick = async () => {
  const v = $('hotel').value.trim();
  if (!v || busy) return;
  lock(true); msg(`${t('searching')} ${v}…`);
  $('hotelName').textContent = `${t('searching')} ${v}…`;
  let p = null, error = null;
  try { p = await resolve(v); } catch (e) { error = askError(e); }
  lock(false);
  if (p) { S.hotel = { name: p.name, lat: p.lat, lon: p.lon, addr: addressOf(p) }; $('hotel').value = ''; changed(); msg(''); }
  else { render(); $('hotelName').textContent = error || `${t('notFound')}: ${v}. ${t('notFoundHint')}`; }
};
$('add').onclick = async () => { const v = $('name').value.trim(); if (v && !(await addLines([v])).length) $('name').value = ''; };
$('name').onkeydown = e => { if (e.key === 'Enter') $('add').click(); };
$('addPaste').onclick = async () => { $('paste').value = (await addLines($('paste').value.split('\n'))).join('\n'); };
$('openAdd').onclick = () => $('d-add').showModal();
$('openShare').onclick = () => { drawShareScope(); $('code').hidden = true; $('d-share').showModal(); };
for (const d of document.querySelectorAll('dialog')) d.onclick = e => { if ((e.target === d && !d.classList.contains('typing')) || 'close' in e.target.dataset) d.close(); };
$('opt').onclick = () => {
  delete S.backup;
  const { list, start } = bestOrder();
  S.places = [...S.places.slice(0, start), ...list];
  changed();
};
$('make').onclick = () => {
  if (typeof Live !== 'undefined') Live.retry();
  delete S.finished;
    const at = atTime;
  S.steps = Engine.plan(route().map(withHours), at(S.start), S.prefs, S.via);
  // Batas sebelum jam mulai berarti lewat tengah malam.
  S.limit = S.max ? at(S.max) + (S.max <= S.start ? 864e5 : 0) : 0;
  S.index = 0; S.running = false; S.tab = 'go'; save(); render(); scrollTo(0, 0);
};
// Konfirmasi di dalam halaman (confirm() diblokir di sebagian tampilan).
$('sample').onclick = e => {
  if (S.places.length && !e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = t('sure'); return; }
  delete e.target.dataset.sure; e.target.textContent = t('sample');
  S.places = CITY.sample.map(p => ({ ...p })); changed(); $('d-add').close(); scrollTo(0, 0);
};
$('ask').onclick = async () => {
  const wish = $('wish').value.trim() || t('popular');
  $('ask').disabled = true;
  $('ideas').replaceChildren(el('p', { className: 'mut', textContent: t('finding') }));
  try {
    const r = await askClaude(`Suggest up to 6 places in Singapore for this request: ${JSON.stringify(wish)}. Current itinerary: ${S.places.map(p => p.name).join(', ') || 'empty'}; prefer places near it and not already in it. Reply with JSON only: an array of {"name":"","lat":0,"lon":0,"min":60,"note":"one short ${li() ? 'English' : 'Indonesian'} sentence; say if hours or location are unsure"}.`);
    const list = (Array.isArray(r) ? r : []).map(x => ({ name: String(x.name || ''), lat: +x.lat, lon: +x.lon, min: +x.min || 60, note: String(x.note || '') })).filter(p => p.name && inSG(p));
    $('ideas').replaceChildren(...list.map(p => el('div', { className: 'place' }, el('b', { textContent: p.name }), el('div', { className: 'mut', textContent: p.note }),
      btn(t('addOne'), e => { if (busy) return; if (!has(p)) { S.places.push(withStay(p)); changed(); } e.target.disabled = true; e.target.textContent = t('addedOne'); }))));
    if (!list.length) $('ideas').textContent = t('noIdeas');
  } catch (e) { $('ideas').textContent = askError(e); }
  $('ask').disabled = false;
};

// Bagikan semua, atau hanya yang tersisa mulai sekarang.
let shareRest = false;
function restStart() {
  if (S.running) return S.index;
  const i = S.steps.findIndex(s => s.start + s.minutes * MIN > Date.now());
  return i < 0 ? S.steps.length : i;
}
function sharedPlaces(rest) {
  if (!rest || !S.steps.length) return S.places;
  const left = new Set(S.steps.slice(restStart()).filter(s => s.kind === 'visit').map(s => String(s.title)));
  return S.places.filter(p => left.has(String(p.name)));
}
function drawShareScope() {
  $('scope').hidden = !S.steps.length;
  if (!S.steps.length) shareRest = false;
  $('scope').replaceChildren(...[[false, 'shareAll'], [true, 'shareRest']].map(([v, k]) => btn(t(k), () => { shareRest = v; $('code').hidden = true; $('shareMsg').textContent = ''; drawShareScope(); }, { className: shareRest === v ? 'on' : '' })));
}

// Share: itinerary dikodekan ke teks (base64url), tanpa server. Penerima menghitung rute yang sama.
function encode(rest = false) {
  const c = S.city;
  // Sisa perjalanan dimulai dari jam sekarang dan tidak lagi berangkat dari hotel.
  const from = rest && S.steps.length ? hm(S.running ? Date.now() : Math.max(Date.now(), S.steps[restStart()]?.start || 0)) : S.start;
  const json = JSON.stringify({ v: 2, c: c && [c.name, c.lat, c.lon, c.cc, c.tz], s: from, x: S.max, f: S.prefs, h: S.hotel && [S.hotel.name, S.hotel.lat, S.hotel.lon, S.hotel.addr], a: rest && restStart() > 0 ? false : S.fromHotel, b: S.toHotel, p: sharedPlaces(rest).map(p => [p.name, p.lat, p.lon, p.min, p.note, p.addr, p.open, p.close, p.io, p.fix || '', p.last ? 'end' : p.stick ? `${p.stick.type}:${p.stick.name}` : '']) });
  const bin = String.fromCharCode(...new TextEncoder().encode(json));
  return 'i-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Data dari orang lain: periksa setiap field.
function decode(text) {
  try {
    const m = String(text).match(/i-([A-Za-z0-9_-]{20,20000})/);
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    const places = d.p.slice(0, 40).map(([name, lat, lon, min, note, addr, open, close, io, fix, pos]) => ({
      ...(pos === 'end' && { last: true }),
      ...(/^(after|before):./.test(pos) && { stick: { type: pos.split(':')[0], name: pos.slice(pos.indexOf(':') + 1).slice(0, 120) } }),
      ...(/^\d\d:\d\d$/.test(fix) && { fix }),
      ...(['in', 'out', 'mix'].includes(io) && { io }),
      ...(/^\d\d:\d\d$/.test(open) && { open }), ...(/^\d\d:\d\d$/.test(close) && { close }),
      addr: String(addr || '').slice(0, 160),
      name: String(name).slice(0, 120), lat: Number(lat), lon: Number(lon),
      min: Math.min(480, Math.max(0, Number(min) || 0)), note: String(note || '').slice(0, 300) }));
    const c = Array.isArray(d.c) ? { name: String(d.c[0]).slice(0, 80), lat: +d.c[1], lon: +d.c[2], cc: String(d.c[3]).slice(0, 2), tz: String(d.c[4]).slice(0, 40) } : null;
    if (c) new Intl.DateTimeFormat('en', { timeZone: c.tz });
    if (d.v !== 2 || !places.length || !places.every(p => inCity(p, c))) return null;
    const time = v => /^\d\d:\d\d$/.test(v) ? v : '';
    const hotel = d.h ? { name: String(d.h[0]).slice(0, 120), lat: Number(d.h[1]), lon: Number(d.h[2]), addr: String(d.h[3] || '').slice(0, 160) } : null;
    if (hotel && !inCity(hotel, c)) return null;
    const prefs = Object.fromEntries(['mrt', 'bus', 'walk', 'taxi', 'car'].map(m => [m, ['prefer', 'ok', 'avoid'].includes(d.f?.[m]) ? d.f[m] : m === 'car' ? 'avoid' : 'ok']));
    return { city: c, places, prefs, hotel, fromHotel: !!d.a, toHotel: !!d.b, start: time(d.s) || '09:00', max: time(d.x) };
  } catch { return null; }
}
let pending = null;
// Ganti itinerary dengan kiriman: jejak rencana lama (cadangan, pilihan urutan dan transportasi) ikut dibuang.
function useIncoming() {
  if (!pending) return;
  if (S.running && typeof endTrip === 'function') endTrip(false);
  delete S.backup; delete S.order;
  Object.assign(S, pending, { trip: null, via: {}, running: false, steps: [], index: 0 });
  applyModeNames(); dropIncoming(); $('make').onclick();
}
function dropIncoming() {
  pending = null; showIncoming();
  if ($('d-mode').open) $('d-mode').close();
  if (location.hash.startsWith('#i-')) history.replaceState(null, '', location.pathname + location.search);
}
const incomingButtons = () => [btn(t('accept'), useIncoming, { className: 'pri' }), btn(t('ignore'), dropIncoming)];
const incomingText = () => `${t('incoming')}: ${pending.places.length} ${t('places')} · ${pending.start}`;
function showIncoming() {
  $('incoming').hidden = !pending;
  if (!pending) return;
  $('incoming').replaceChildren(el('b', { textContent: incomingText() }),
    el('p', { className: 'mut', textContent: pending.places.map(p => tx(p.name)).join(' → ') }),
    el('div', { className: 'wrap' }, ...incomingButtons()));
}
// Konfirmasi muncul di depan layar supaya tidak terlewat.
function askIncoming() {
  if (!pending) return;
  const d = $('d-mode');
  document.querySelectorAll('dialog[open]').forEach(x => x.close());
  d.classList.remove('full');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: incomingText() })),
    ...pending.places.map((p, i) => el('div', { className: 'line' }, el('span', { textContent: `${i + 1}. ${tx(p.name)}` }))),
    el('div', { className: 'incomingActions' }, ...incomingButtons()));
  d.showModal();
}
function receive(text) {
  pending = decode(text);
  if (pending) { $('d-share').close(); S.tab = 'plan'; render(); showIncoming(); scrollTo(0, 0); setTimeout(askIncoming, 50); }
  return !!pending;
}
$('share').onclick = async () => {
  if (!sharedPlaces(shareRest).length) { $('shareMsg').textContent = t(S.places.length ? 'shareNone' : 'nothing'); return; }
  const code = encode(shareRest);
  // Di hosting sendiri bisa berupa link; di claude.ai halaman ini privat, jadi kirim kodenya.
  const hosted = location.protocol.startsWith('http') && !window.claude;
  const text = hosted ? `${location.origin}${location.pathname}#${code}` : code;
  $('code').value = text; $('code').hidden = false; $('shareMsg').textContent = '';
  if (hosted && navigator.share) {
    try { await navigator.share({ title: 'Searah', url: text }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); $('shareMsg').textContent = t(hosted ? 'copiedLink' : 'copiedCode'); }
  catch { $('code').select(); $('shareMsg').textContent = t('copyManual'); }
};
$('import').onclick = () => {
  if (receive($('incode').value)) { $('incode').value = ''; $('shareMsg').textContent = ''; }
  else $('shareMsg').textContent = t('badCode');
};
addEventListener('hashchange', () => receive(location.hash));

{
  const before = S.places.length, seen = new Set();
  S.places = S.places.filter(p => !seen.has(norm(p.name)) && seen.add(norm(p.name)));
  if (S.places.length !== before) { S.steps = []; S.running = false; S.index = 0; }
  delete S.mode; save();
}
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
render();
receive(location.hash);
if (S.hotel && !S.hotel.addr && location.protocol.startsWith('http') && !window.claude) {
  const h = S.hotel;
  osm(`reverse?lat=${h.lat}&lon=${h.lon}`).then(r => { if (S.hotel === h) { h.addr = osmAddress(r); save(); render(); } }).catch(() => {});
}
setInterval(tick, 1000);
(async () => {
  try {
    sample = await window.claude?.use('sample') ?? null;
    if (sample) { $('ai').hidden = false; canSearch = !!(await sample.limits()).webSearch; }
  } catch { /* di luar claude.ai: fitur saran Claude disembunyikan */ }
})();

// Keyboard iPhone menutupi lembar bawah; angkat lembarnya sebatas area yang masih terlihat.
if (window.visualViewport) {
  const view = window.visualViewport, root = document.documentElement.style;
  const fit = () => {
    const keyboard = Math.max(0, Math.round(innerHeight - view.height - view.offsetTop));
    root.setProperty('--kb', `${keyboard > 80 ? keyboard : 0}px`);
    root.setProperty('--vh', `${Math.round(view.height)}px`);
    root.setProperty('--vt', `${Math.round(view.offsetTop)}px`);
  };
  view.addEventListener('resize', fit); view.addEventListener('scroll', fit); fit();
}

// Selama mengetik, lembar memenuhi area di atas keyboard dan kolom yang aktif digeser ke atas, di kolom mana pun.
// Kelasnya dibiarkan sampai lembar ditutup: kalau dilepas saat keyboard turun, tombol yang sedang diketuk bergeser.
for (const sheetEl of document.querySelectorAll('dialog')) {
  const typable = e => e.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=date]):not([type=time]):not([type=datetime-local]):not([type=file])');
  const reveal = e => { if (sheetEl.open && document.activeElement === e) e.scrollIntoView({ block: 'start' }); };
  sheetEl.addEventListener('focusin', ({ target }) => {
    if (!typable(target)) return;
    // Ditunda sampai ketukan selesai, supaya letaknya tidak bergeser di bawah jari. Diulang setelah keyboard iPhone naik penuh.
    setTimeout(() => { if (!sheetEl.open) return; sheetEl.classList.add('typing'); reveal(target); }, 300);
    setTimeout(() => reveal(target), 700);
  });
  sheetEl.addEventListener('close', () => sheetEl.classList.remove('typing'));
  new MutationObserver(() => { if (!sheetEl.querySelector('input, textarea')) sheetEl.classList.remove('typing'); }).observe(sheetEl, { childList: true });
}
