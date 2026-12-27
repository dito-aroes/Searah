// Profil: satuan, offline, pencapaian, stempel negara, budget, info negara, dan rekap.
Object.assign(TEXT, {
  profile: ['Profil', 'Profile'], myName: ['Namaku', 'My name'], units: ['Satuan', 'Units'], metric: ['Metric (km)', 'Metric (km)'], imperial: ['Imperial (mil)', 'Imperial (miles)'],
  offline: ['Simpan rute untuk offline', 'Keep routes for offline'], offOn: ['Aktif', 'On'], offOff: ['Nonaktif', 'Off'], miles: ['Pencapaian', 'Milestones'], stamps: ['Stempel negara', 'Country stamps'], budget: ['Budget', 'Budget'], info: ['Info negara', 'Country info'], recap: ['Rekap trip', 'Trip recap'],
  visited: ['Tempat dikunjungi', 'Places visited'], walkT: ['Jalan kaki', 'Walking'], busT: ['Bus', 'Bus'], trainT: ['Kereta / metro', 'Train / metro'], planeT: ['Pesawat', 'Plane'], ferryT: ['Ferry', 'Ferry'], taxiT: ['Taksi', 'Taxi'], hours: ['jam', 'h'],
  noLog: ['Belum ada. Terisi saat kamu menekan lanjut di perjalanan.', 'Nothing yet. It fills in as you move through a trip.'], estNote: ['Jarak dan waktu adalah perkiraan dari rute yang kamu selesaikan.', 'Distances and times are estimates from the legs you complete.'],
  addTravel: ['Tambah perjalanan manual', 'Add a journey by hand'], fromC: ['Dari kota', 'From city'], toC: ['Ke kota', 'To city'], add2: ['Tambah', 'Add'], addCountry: ['Tambah negara', 'Add a country'], amount: ['Jumlah', 'Amount'], cur: ['Mata uang', 'Currency'], what: ['Untuk apa', 'What for'], total: ['Total', 'Total'],
  plug: ['Colokan', 'Plug'], money: ['Mata uang', 'Currency'], sos: ['Darurat', 'Emergency'], volt: ['Listrik', 'Power'], entry: ['Syarat masuk dan visa sering berubah. Cek situs resmi sebelum berangkat.', 'Entry and visa rules change often. Check the official site before you go.'], shareR: ['Bagikan kartu', 'Share card'], countries: ['Negara', 'Countries'], days2: ['Hari', 'Days'],
});
const MILE = 1.609344;
const kmText = m => S.units === 'imperial' ? `${(m / 1000 / MILE).toFixed(1)} mi` : `${(m / 1000).toFixed(1)} km`;
const regionName = cc => { try { return new Intl.DisplayNames([li() ? 'en' : 'id'], { type: 'region' }).of(cc); } catch { return cc; } };
const CC = () => S.city?.cc || 'SG';

// Catat langkah yang benar-benar diselesaikan.
function record(step) {
  if (!step) return;
  S.log ||= []; S.moves ||= [];
  const at = Date.now();
  if (step.kind === 'visit') {
    const name = String(Array.isArray(step.title) ? step.title[0] : step.title);
    if (!S.log.some(v => v.name === name && at - v.at < 12 * 3600000)) S.log.push({ at, name, city: S.city?.name || 'Singapore', cc: CC() });
    return;
  }
  const mode = step.mode || { walk: 'walk', taxi: 'taxi', bus: 'bus', ride: 'train' }[step.kind];
  if (mode) S.moves.push({ at, mode, m: step.m ?? step.minutes * { walk: 70, bus: 300, train: 550, taxi: 400 }[mode === 'transit' ? 'bus' : mode] ?? 0, min: step.minutes, cc: CC() });
}

const back = () => btn(`‹ ${t('profile')}`, openProfile, { className: 'ghost' });
function openProfile() {
  const name = el('input', { type: 'text', value: S.me || '', placeholder: t('myName'), onchange: e => { S.me = e.target.value.slice(0, 40); save(); } });
  const pair = (label, options, current, set) => el('div', { className: 'pref' }, el('span', { textContent: label }), el('div', { className: 'seg' }, ...options.map(([v, text]) => btn(text, () => { set(v); save(); render(); openProfile(); }, { className: current === v ? 'on' : '' }))));
  sheetBox(t('profile'), name,
    pair(t('units'), [['metric', t('metric')], ['imperial', t('imperial')]], S.units || 'metric', v => { S.units = v; }),
    pair(t('offline'), [[true, t('offOn')], [false, t('offOff')]], !!S.offline, setOffline),
    ...[[t('newTrip'), onboarding], [t('miles'), showMiles], [t('stamps'), showStamps], [t('budget'), showBudget], [t('info'), showInfo], [t('recap'), showRecap]].map(([label, open]) => btn(label, open, { className: 'mode' })));
}
async function setOffline(on) {
  S.offline = on; Live.persist();
  if (!('caches' in window) || !location.protocol.startsWith('http') || window.claude) return;
  if (!on) return caches.delete('searah-offline');
  await navigator.serviceWorker.register('sw.js');
  const files = ['./', 'index.html', ...[...document.scripts].map(s => s.getAttribute('src')).filter(Boolean), 'manifest.webmanifest', 'icon-192.png'];
  (await caches.open('searah-offline')).addAll(files).catch(() => {});
}

function stats() {
  const sum = (mode, key) => (S.moves || []).filter(m => m.mode === mode).reduce((n, m) => n + (m[key] || 0), 0);
  return ['walk', 'bus', 'train', 'plane', 'ferry', 'taxi'].map(mode => ({ mode, m: sum(mode, 'm'), min: sum(mode, 'min') }));
}
function showMiles(note = '') {
  const from = el('input', { type: 'text', placeholder: t('fromC') }), to = el('input', { type: 'text', placeholder: t('toC') });
  const kind = el('select', {}, ...['plane', 'train', 'bus', 'ferry'].map(m => el('option', { value: m, textContent: t(m + 'T') })));
  const add = async () => {
    if (!from.value.trim() || !to.value.trim()) return;
    loading(t('loadPlace'));
    try {
      const a = await findCity(from.value.trim()), b = await findCity(to.value.trim());
      loading(null);
      if (!a || !b) return showMiles(t('noCity'));
      const rad = x => x * Math.PI / 180, h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
      (S.moves ||= []).push({ at: Date.now(), mode: kind.value, m: Math.round(12742000 * Math.asin(Math.sqrt(h))), min: 0, cc: b.cc, trip: `${a.name} → ${b.name}` });
      save(); showMiles();
    } catch { loading(null); showMiles(t('netFail')); }
  };
  const log = (S.log || []).slice().reverse();
  sheetBox(t('miles'), back(),
    el('div', { className: 'stats' }, ...stats().map(s => el('div', {}, el('b', { textContent: kmText(s.m) }), el('small', { textContent: t(s.mode + 'T') + (s.mode === 'walk' && s.min ? ` · ${(s.min / 60).toFixed(1)} ${t('hours')}` : '') })))),
    el('p', { className: 'mut', textContent: t('estNote') }),
    el('h3', { textContent: `${t('visited')} (${log.length})` }),
    ...log.slice(0, 60).map(v => el('div', { className: 'line' }, el('span', { textContent: v.name }), el('small', { textContent: `${v.city} · ${new Date(v.at).toLocaleDateString(li() ? 'en-GB' : 'id-ID')}` }))),
    log.length ? null : el('p', { className: 'mut', textContent: t('noLog') }),
    el('h3', { textContent: t('addTravel') }), from, to, kind, btn(t('add2'), add, { className: 'pri wide' }),
    ...(S.moves || []).filter(m => m.trip).map(m => el('div', { className: 'line' }, el('span', { textContent: m.trip }), el('small', { textContent: `${t(m.mode + 'T')} · ${kmText(m.m)}` }), btn('✕', () => { S.moves.splice(S.moves.indexOf(m), 1); save(); showMiles(); }, { className: 'ghost' }))),
    note ? el('p', { className: 'warn', textContent: note }) : null);
}

const ISO = 'AD AE AL AM AR AT AU AZ BA BD BE BG BH BN BR BY CA CH CL CN CO CY CZ DE DK DZ EE EG ES FI FR GB GE GR HK HR HU ID IE IL IN IR IS IT JO JP KE KG KH KR KW KZ LA LB LI LK LT LU LV MA MC MD ME MK MM MN MO MT MV MX MY NL NO NP NZ OM PE PH PK PL PT QA RO RS RU SA SE SG SI SK SM TH TJ TM TN TR TW UA US UZ VA VN ZA'.split(' ');
const countries = () => [...new Set([...(S.stamps || []), ...(S.log || []).map(v => v.cc), ...(S.moves || []).map(m => m.trip && m.cc)].filter(Boolean))];
function showStamps() {
  const list = countries();
  const pick = el('select', {}, el('option', { value: '', textContent: t('addCountry') }), ...ISO.filter(c => !list.includes(c)).map(c => ({ c, n: regionName(c) })).sort((a, b) => a.n.localeCompare(b.n)).map(x => el('option', { value: x.c, textContent: x.n })));
  pick.onchange = () => { if (!pick.value) return; (S.stamps ||= []).push(pick.value); save(); showStamps(); };
  sheetBox(t('stamps'), back(),
    el('div', { className: 'stamps' }, ...list.map((c, i) => el('div', { className: 'stamp', style: `--tilt:${(i % 5 - 2) * 4}deg;--ink:hsl(${(c.charCodeAt(0) * 37 + c.charCodeAt(1) * 11) % 360} 60% 55%)` }, el('b', { textContent: c }), el('small', { textContent: regionName(c) })))),
    pick);
}

function showBudget() {
  const amount = el('input', { type: 'text', inputMode: 'decimal', placeholder: t('amount') });
  const cur = el('input', { type: 'text', value: S.cur || COUNTRY[CC()]?.[0] || 'EUR', placeholder: t('cur'), maxLength: 3 });
  const note = el('input', { type: 'text', placeholder: t('what') });
  const add = () => {
    const v = parseFloat(String(amount.value).replace(',', '.'));
    if (!(v > 0)) return;
    S.cur = cur.value.toUpperCase();
    (S.costs ||= []).push({ at: Date.now(), v, cur: S.cur, note: note.value.slice(0, 80) }); save(); showBudget();
  };
  const totals = {};
  for (const c of S.costs || []) totals[c.cur] = (totals[c.cur] || 0) + c.v;
  sheetBox(t('budget'), back(),
    el('div', { className: 'stats' }, ...Object.entries(totals).map(([c, v]) => el('div', {}, el('b', { textContent: `${c} ${v.toLocaleString('en', { maximumFractionDigits: 2 })}` }), el('small', { textContent: t('total') })))),
    amount, cur, note, btn(t('add2'), add, { className: 'pri wide' }),
    ...(S.costs || []).slice().reverse().map(c => el('div', { className: 'line' }, el('span', { textContent: c.note || '-' }), el('small', { textContent: `${c.cur} ${c.v}` }), btn('✕', () => { S.costs.splice(S.costs.indexOf(c), 1); save(); showBudget(); }, { className: 'ghost' }))));
}

// [mata uang, colokan, listrik, darurat]
const EU = ['EUR', 'C / F', '230 V', '112'];
const COUNTRY = {
  SG: ['SGD', 'G', '230 V', '999 / 995'], ID: ['IDR', 'C / F', '230 V', '112'], MY: ['MYR', 'G', '240 V', '999'], TH: ['THB', 'A / B / C', '220 V', '191 / 1669'], JP: ['JPY', 'A / B', '100 V', '110 / 119'],
  FR: ['EUR', 'C / E', '230 V', '112'], DE: EU, NL: EU, BE: ['EUR', 'C / E', '230 V', '112'], ES: EU, PT: EU, AT: EU, FI: EU, GR: EU, IT: ['EUR', 'C / F / L', '230 V', '112'], IE: ['EUR', 'G', '230 V', '112 / 999'],
  GB: ['GBP', 'G', '230 V', '999 / 112'], CH: ['CHF', 'C / J', '230 V', '112 / 117'], CZ: ['CZK', 'C / E', '230 V', '112'], PL: ['PLN', 'C / E', '230 V', '112'], HU: ['HUF', 'C / F', '230 V', '112'],
  DK: ['DKK', 'C / E / F / K', '230 V', '112'], SE: ['SEK', 'C / F', '230 V', '112'], NO: ['NOK', 'C / F', '230 V', '112 / 113'], IS: ['ISK', 'C / F', '230 V', '112'], HR: EU, TR: ['TRY', 'C / F', '230 V', '112'],
};
function showInfo() {
  const i = COUNTRY[CC()];
  sheetBox(`${t('info')}: ${regionName(CC())}`, back(),
    ...(i ? ['money', 'plug', 'volt', 'sos'].map((k, n) => el('div', { className: 'line' }, el('span', { textContent: t(k) }), el('b', { textContent: i[n] }))) : []),
    el('p', { className: 'mut', textContent: t('entry') }));
}

function recapData() {
  const walk = stats()[0].m, all = stats().reduce((n, s) => n + s.m, 0);
  return [[String((S.log || []).length), t('visited')], [String(countries().length), t('countries')], [String(S.trip?.days.length || 1), t('days2')], [kmText(walk), t('walkT')], [kmText(all), t('total')]];
}
function drawRecap() {
  const c = el('canvas', { width: 1080, height: 1350 }), g = c.getContext('2d');
  g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, 1080, 1350);
  g.strokeStyle = '#2cc3ad'; g.lineWidth = 14; g.lineCap = 'round';
  g.beginPath(); g.moveTo(80, 250); g.bezierCurveTo(400, 90, 640, 330, 1000, 180); g.stroke();
  g.fillStyle = '#f2bd3d'; g.font = 'bold 84px -apple-system, sans-serif'; g.fillText('Searah', 80, 140);
  g.fillStyle = '#f3f4f6'; g.font = 'bold 56px -apple-system, sans-serif'; g.fillText([S.me, S.city?.name || 'Singapore'].filter(Boolean).join(' · ').slice(0, 30), 80, 390);
  recapData().forEach(([v, label], i) => { const y = 520 + i * 160; g.fillStyle = '#2cc3ad'; g.font = 'bold 88px -apple-system, sans-serif'; g.fillText(v, 80, y); g.fillStyle = '#8d93a1'; g.font = '38px -apple-system, sans-serif'; g.fillText(label, 80, y + 52); });
  return c;
}
function showRecap() {
  const canvas = drawRecap();
  const share = () => canvas.toBlob(async blob => {
    const file = new File([blob], 'searah-rekap.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    el('a', { href: URL.createObjectURL(blob), download: file.name }).click();
  });
  sheetBox(t('recap'), back(), el('img', { src: canvas.toDataURL('image/png'), alt: t('recap'), style: 'width:100%;border-radius:16px' }), btn(t('shareR'), share, { className: 'pri wide' }));
}

$('openProfile').onclick = openProfile;
