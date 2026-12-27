// Kota tujuan, landing page, rencana beberapa hari, dan saran makan.
Object.assign(TEXT, {
  start: ['Mulai trip', 'Start trip'], newTrip: ['Trip baru', 'New trip'], whereTo: ['Mau jelajah di mana?', 'Where do you want to explore?'], nearMe: ['Di sekitarku', 'Near me'], cityPh: ['Kota, misalnya Paris', 'City, e.g. Paris'],
  howGo: ['Transportasi pilihan', 'Preferred transport'], howLong: ['Berapa hari?', 'How many days?'], meals: ['Saran makan', 'Meal suggestions'], breakfast: ['Sarapan', 'Breakfast'], lunch: ['Makan siang', 'Lunch'], dinner: ['Makan malam', 'Dinner'],
  general: ['Umum', 'General'], halal: ['Halal', 'Halal'], autoFill: ['Isi otomatis dengan tempat populer', 'Fill with popular places'], startDate: ['Mulai tanggal', 'Start date'], go2: ['Susun', 'Build'], skipNow: ['Nanti saja', 'Not now'],
  replaceTrip: ['Daftar tempat dan jadwal sekarang akan diganti. Ketuk sekali lagi.', 'Your current places and schedule will be replaced. Tap again.'], day: ['Hari', 'Day'], noCity: ['Kota tidak ditemukan', 'City not found'],
  netFail: ['Tidak bisa mengambil data. Cek koneksi lalu coba lagi.', 'Could not fetch data. Check your connection and try again.'], findMeal: ['Cari', 'Find'], near2: ['dekat', 'near'], noFood: ['Belum ketemu di sekitar situ.', 'Nothing found around there.'],
  halalNote: ['Data dari OpenStreetMap, belum tentu lengkap. Cek sertifikat halal di tempat.', 'Data from OpenStreetMap and may be incomplete. Check the halal certificate on site.'], mealIn: ['sudah ada di jadwal', 'already planned'],
});
const MEALS = { breakfast: [420, 600, '08:00'], lunch: [690, 840, '12:30'], dinner: [1080, 1260, '19:00'] };
const DAY_FIELDS = ['places', 'steps', 'index', 'running', 'backup', 'order', 'via', 'here'];
const sheetBox = (title, ...nodes) => sheet(title, ...nodes.flat());

async function cityZone(c) {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(2)}&longitude=${c.lon.toFixed(2)}&current=temperature_2m&timezone=auto`);
    return (await r.json()).timezone || deviceZone();
  } catch { return deviceZone(); }
}
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const isSG = c => c && c.cc === 'SG';
async function findCity(text) {
  const [hit] = await osm('search?limit=1&accept-language=en&q=' + encodeURIComponent(text));
  return hit ? cityFrom(hit, text) : null;
}
function cityFrom(hit, fallback) {
  const a = hit.address || {};
  return { name: a.city || a.town || a.village || a.state || hit.name || fallback, lat: +hit.lat, lon: +hit.lon, cc: String(a.country_code || '').toUpperCase() };
}
const hereNow = () => new Promise((ok, no) => navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), no, { timeout: 15000, maximumAge: 60000 }));

function applyModeNames() { TEXT.mrt = S.city ? ['Kereta / Metro / Tram', 'Train / Metro / Tram'] : ['MRT', 'MRT']; }

// Susun beberapa hari: tempat dibagi per arah dari pusat kota, supaya satu hari satu kawasan.
function spread(list, center, days, perDay = 4) {
  const chosen = list.slice(0, days * perDay).sort((a, b) => Math.atan2(a.lat - center.lat, a.lon - center.lon) - Math.atan2(b.lat - center.lat, b.lon - center.lon));
  return Array.from({ length: days }, (_, i) => ({ places: chosen.slice(Math.floor(i * chosen.length / days), Math.floor((i + 1) * chosen.length / days)) }));
}
const emptyDay = () => ({ places: [], steps: [], index: 0, running: false, via: {} });
function saveDay() {
  if (!S.trip) return;
  S.trip.days[S.trip.day] = Object.fromEntries(DAY_FIELDS.map(k => [k, S[k]]));
}
function openDay(i) {
  saveDay();
  S.trip.day = i;
  const d = { ...emptyDay(), ...S.trip.days[i] };
  for (const k of DAY_FIELDS) S[k] = d[k];
  showPast = false; save(); render(); scrollTo(0, 0);
}
function setDays(count) {
  S.trip ||= { day: 0, date: tripDate(), days: [{}] };
  saveDay();
  while (S.trip.days.length < count) S.trip.days.push(emptyDay());
  S.trip.days.length = count;
  if (S.trip.day >= count) { S.trip.day = 0; Object.assign(S, emptyDay(), S.trip.days[0]); }
  save(); render();
}

const setup = {};
function onboarding() {
  Object.assign(setup, { city: S.city || null, label: S.city?.name || 'Singapore', days: S.trip?.days.length || 1, prefs: { ...S.prefs }, meals: { on: [], halal: false, ...S.meals }, auto: false, date: tripDate(), armed: false, ...setup.keep });
  drawSetup();
}
function drawSetup(note = '') {
  const chips = (items, on, pick) => el('div', { className: 'wrap' }, ...items.map(([v, label]) => btn(label, () => { pick(v); drawSetup(); }, { className: 'pick' + (on(v) ? ' on' : '') })));
  const input = el('input', { type: 'text', placeholder: t('cityPh'), className: 'grow' });
  const setCity = async get => {
    drawSetup(t('loadCity') + '…');
    try {
      const c = await get();
      if (!c) return drawSetup(t('noCity'));
      if (c.cc === 'SG') { setup.city = null; setup.label = 'Singapore'; }
      else { setup.city = { ...c, tz: await cityZone(c) }; setup.label = `${c.name}, ${c.cc}`; }
      drawSetup();
    } catch { drawSetup(t('netFail')); }
  };
  const search = () => input.value.trim() && setCity(() => findCity(input.value.trim()));
  input.onkeydown = e => { if (e.key === 'Enter') search(); };
  const date = el('input', { type: 'date', value: setup.date, onchange: e => { setup.date = e.target.value; } });
  sheetBox(t('newTrip'),
    el('h3', { textContent: t('whereTo') }), el('p', { className: 'pickedCity' }, icon('locate'), setup.label),
    el('div', { className: 'row' }, input, btn(t('find'), search)),
    el('div', { className: 'wrap' }, btn(t('nearMe'), () => setCity(async () => { const at = await hereNow(); return cityFrom(await osm(`reverse?accept-language=en&zoom=10&lat=${at.lat}&lon=${at.lon}`), t('nearMe')); }), { className: 'pick' }),
      btn('Singapore', () => { setup.city = null; setup.label = 'Singapore'; drawSetup(); }, { className: 'pick' })),
    note ? el('p', { className: 'warn', textContent: note }) : null,
    el('h3', { textContent: t('howGo') }), chips(['mrt', 'bus', 'walk', 'taxi'].map(m => [m, t(m)]), m => setup.prefs[m] === 'prefer', m => { setup.prefs[m] = setup.prefs[m] === 'prefer' ? 'ok' : 'prefer'; }),
    el('h3', { textContent: t('howLong') }), el('div', { className: 'row' }, btn('−', () => { setup.days = Math.max(1, setup.days - 1); drawSetup(); }), el('b', { textContent: setup.days }), btn('+', () => { setup.days = Math.min(21, setup.days + 1); drawSetup(); })),
    el('label', { className: 'row' }, el('span', { textContent: t('startDate') }), date),
    el('h3', { textContent: t('meals') }), chips(Object.keys(MEALS).map(m => [m, t(m)]), m => setup.meals.on.includes(m), m => { setup.meals.on = setup.meals.on.includes(m) ? setup.meals.on.filter(x => x !== m) : [...setup.meals.on, m]; }),
    chips([[false, t('general')], [true, t('halal')]], v => setup.meals.halal === v, v => { setup.meals.halal = v; }),
    el('h3', { textContent: '' }), chips([[true, t('autoFill')]], () => setup.auto, () => { setup.auto = !setup.auto; }),
    btn(t('go2'), finishSetup, { className: 'pri wide' }),
    btn(t('skipNow'), () => { S.onboarded = true; save(); $('d-mode').close(); }, { className: 'ghost wide' }));
}
async function finishSetup() {
  const moved = (setup.city?.name || '') !== (S.city?.name || '');
  const losing = (moved || setup.auto) && (S.places.length || S.trip?.days.some(d => d.places?.length));
  if (losing && !setup.armed) { setup.armed = true; return drawSetup(t('replaceTrip')); }
  const center = setup.city || (S.hotel && !moved ? S.hotel : { lat: 1.2903, lon: 103.8515 });
  let filled = null;
  if (setup.auto) {
    loading(t('loadPlace'));
    try {
      const list = setup.city ? await Live.sights(center) : CATALOG.filter(c => c[6]).concat(CATALOG.filter(c => !c[6])).map(([name, lat, lon]) => ({ name, lat, lon, min: 75, note: '' }));
      filled = spread(list, center, setup.days);
    } catch { loading(null); return drawSetup(t('netFail')); }
    loading(null);
  }
  saveDay();
  if (moved) { S.city = setup.city; S.hotel = null; Live.clear(); }
  S.prefs = { ...setup.prefs }; S.meals = setup.meals; S.onboarded = true;
  if (moved || filled) S.trip = { day: 0, date: setup.date, days: Array.from({ length: setup.days }, (_, i) => ({ ...emptyDay(), ...filled?.[i] })) };
  else { setDays(setup.days); S.trip.date = setup.date; }
  if (moved || filled) Object.assign(S, emptyDay(), S.trip.days[0], { backup: undefined, here: undefined, order: 'best' });
  applyModeNames(); S.tab = 'plan'; save(); $('d-mode').close(); render(); scrollTo(0, 0);
}

function dayBar() {
  const box = $('days');
  const n = S.trip?.days.length || 1;
  box.replaceChildren(
    el('button', { type: 'button', className: 'city', onclick: onboarding }, icon('locate'), S.city ? S.city.name : 'Singapore'),
    ...(n > 1 ? Array.from({ length: n }, (_, i) => btn(`${t('day')} ${i + 1}`, () => openDay(i), { className: i === S.trip.day ? 'on' : '' })) : []));
}

const isFood = p => p.food || /resto|restaurant|cafe|café|food|hawker|kitchen|bakery|cheese|makan|bistro|lau pa sat/i.test(String(p.name));
// Kartu saran makan: hanya untuk jam makan yang belum ada tempat makannya di jadwal.
function mealCard() {
  const box = $('meals'), on = S.meals?.on || [];
  box.hidden = !on.length || !S.steps.length;
  if (box.hidden) return;
  const minute = ms => Engine.clockMin(ms);
  const visits = S.steps.filter(s => s.kind === 'visit');
  const rows = on.map(meal => {
    const [from, to] = MEALS[meal];
    const planned = visits.find(s => { const p = S.places.find(x => String(x.name) === String(s.title)); return p && isFood(p) && minute(s.start) < to && minute(s.end) > from; });
    if (planned) return el('p', { className: 'mut', textContent: `${t(meal)}: ${tx(planned.title)} ${t('mealIn')}` });
    const mid = (from + to) / 2;
    const near = visits.filter(s => minute(s.end) <= to + 60 && minute(s.end) >= from - 60).sort((a, b) => Math.abs(minute(a.end) - mid) - Math.abs(minute(b.end) - mid))[0];
    if (!near) return null;
    return btn(`${t('findMeal')} ${t(meal).toLowerCase()} ${t('near2')} ${tx(near.title)}`, () => pickFood(meal, near), { className: 'swap tint' });
  }).filter(Boolean);
  box.replaceChildren(el('b', { textContent: `${t('meals')} · ${t(S.meals.halal ? 'halal' : 'general')}` }), ...rows);
  box.hidden = !rows.length;
}
async function pickFood(meal, near) {
  loading(t('loadPlace'));
  let list;
  try { list = await Live.food(near.dest, S.meals.halal); } catch { loading(null); return sheetBox(t(meal), el('p', { className: 'warn', textContent: t('netFail') })); }
  loading(null);
  sheetBox(`${t(meal)} ${t('near2')} ${tx(near.title)}`,
    ...list.map(p => {
      const b = btn(p.name, () => {
        const { places } = openPlaces(), at = places.findIndex(x => String(x.name) === String(near.title));
        $('d-mode').close(); insertPlace(p, at + 1);
      }, { className: 'mode' });
      b.append(el('small', { textContent: [`±${Math.round(p.d * 1000)} m`, p.halal && 'Halal', p.hours].filter(Boolean).join(' · ') }));
      return b;
    }),
    list.length ? null : el('p', { className: 'mut', textContent: t('noFood') }),
    S.meals.halal ? el('p', { className: 'mut', textContent: t('halalNote') }) : null);
}

applyModeNames();
