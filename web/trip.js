// Kota tujuan, landing page, rencana beberapa hari, dan saran makan.
Object.assign(TEXT, {
  start: ['Mulai trip', 'Start trip'], emergency: ['Darurat', 'Emergency'], countryInfo: ['Info negara', 'Country info'], runningNote: ['Ada trip yang sedang berjalan. Kalau kota atau daftar tempat diganti, trip ini diakhiri dan ringkasannya disimpan.', 'A trip is running. Changing the city or the places ends it and saves its summary.'],
  endFirst: ['Trip berjalan akan diakhiri dan ringkasannya disimpan. Ketuk sekali lagi.', 'The running trip will end and its summary will be saved. Tap again.'], onText: ['Aktif', 'On'], offText: ['Nonaktif', 'Off'], newTrip: ['Trip baru', 'New trip'], whereTo: ['Mau jelajah di mana?', 'Where do you want to explore?'], nearMe: ['Di sekitarku', 'Near me'], cityPh: ['Kota, misalnya Paris', 'City, e.g. Paris'],
  howGo: ['Transportasi pilihan', 'Preferred transport'], howLong: ['Berapa hari?', 'How many days?'], meals: ['Saran makan', 'Meal suggestions'], breakfast: ['Sarapan', 'Breakfast'], lunch: ['Makan siang', 'Lunch'], dinner: ['Makan malam', 'Dinner'],
  general: ['Umum', 'General'], halal: ['Halal', 'Halal'], autoFill: ['Itinerary-nya', 'Your itinerary'], fillAuto: ['Buatkan otomatis', 'Make it for me'], fillOwn: ['Tulis sendiri', 'Write my own'],
  autoNote: ['Diisi tempat populer yang muat di jam hari itu dan saling berdekatan.', 'Filled with popular places that fit that day’s hours and sit close together.'],
  dayStart: ['Mulai', 'Start'], dayEnd: ['Selesai (opsional)', 'End (optional)'], endsOn: ['Berakhir', 'Ends'], ownNote: ['Cari tempatnya, atau ketik sendiri satu per baris. Hari boleh dikosongkan dulu.', 'Search for places, or type them one per line. A day can stay empty for now.'], searchPh: ['Cari tempat', 'Search a place'],
  ownPh: ['Gardens by the Bay\nChinatown\nHaji Lane', 'Gardens by the Bay\nChinatown\nHaji Lane'], lookingUp: ['Mencari tempatmu', 'Looking up your places'], notAdded: ['Tidak ketemu, tambahkan manual', 'Not found, add these yourself'], startDate: ['Mulai tanggal', 'Start date'], go2: ['Susun', 'Build'], skipNow: ['Nanti saja', 'Not now'], planTitle: ['Atur trip', 'Trip plan'], youAreIn: ['Kamu sekarang di', 'You are now in'], planStill: ['Rencanamu masih untuk', 'Your plan is still for'], switchTo: ['Pindah ke', 'Switch to'], already: ['Sudah ada jadwal', 'Already planned'], alreadyNote: ['Tanggal lain akan ditambahkan, jadwal lama tetap ada.', 'Other dates are added and your current plan stays.'],
  dayTaken: ['Sudah ada jadwal di', 'You already have a plan on'], dayTakenAsk: ['Ganti? Ketuk sekali lagi.', 'Replace it? Tap again.'],
  replaceTrip: ['Daftar tempat dan jadwal sekarang akan diganti. Ketuk sekali lagi.', 'Your current places and schedule will be replaced. Tap again.'], day: ['Hari', 'Day'], noCity: ['Kota tidak ditemukan', 'City not found'],
  netFail: ['Tidak bisa mengambil data. Cek koneksi lalu coba lagi.', 'Could not fetch data. Check your connection and try again.'], findMeal: ['Cari', 'Find'], near2: ['dekat', 'near'], noFood: ['Belum ketemu di sekitar situ.', 'Nothing found around there.'],
  halalNote: ['Data dari OpenStreetMap, belum tentu lengkap. Cek sertifikat halal di tempat.', 'Data from OpenStreetMap and may be incomplete. Check the halal certificate on site.'], mealIn: ['sudah ada di jadwal', 'already planned'],
});
const MEALS = { breakfast: [420, 600, '08:00'], lunch: [690, 840, '12:30'], dinner: [1080, 1260, '19:00'] };
const DAY_FIELDS = ['places', 'steps', 'index', 'running', 'backup', 'order', 'via', 'here', 'start', 'max', 'limit'];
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

// Isi otomatis per hari: mulai dari tempat terpopuler yang tersisa, lalu yang terdekat, selama masih muat di jam hari itu dan masih buka.
const clockOf = s => +s.slice(0, 2) * 60 + +s.slice(3);
function fillDay(pool, { start, end }) {
  const from = clockOf(start || '09:00');
  let to = clockOf(end || '21:00');
  if (to <= from) to += 1440;
  const places = [];
  let now = from;
  const fits = p => {
    const h = HOURS[p.name], open = h?.open ? clockOf(h.open) : 0, close = h?.close && clockOf(h.close) > open ? clockOf(h.close) : 2880;
    const arrive = Math.max(now + (places.length ? 30 : 0), open);
    // Kunjungan panjang boleh terpotong sedikit, asal paling tidak tiga perempatnya muat.
    return arrive + p.min * 0.75 <= Math.min(to, close);
  };
  while (pool.length) {
    const last = places.at(-1);
    const next = (last ? [...pool].sort((x, y) => Math.hypot(x.lat - last.lat, x.lon - last.lon) - Math.hypot(y.lat - last.lat, y.lon - last.lon)) : pool).find(fits);
    if (!next) break;
    const h = HOURS[next.name];
    now = Math.max(now + (places.length ? 30 : 0), h?.open ? clockOf(h.open) : 0) + next.min;
    places.push(next);
    pool.splice(pool.indexOf(next), 1);
  }
  return { places };
}
// Tiap hari menyimpan tanggalnya sendiri, jadi boleh tidak berurutan.
const dayDate = i => S.trip.days[i]?.date || addDays(S.trip.date, i);
// Tanggal yang sudah punya tempat.
function plannedDays() {
  const days = S.trip ? S.trip.days.map((d, i) => ({ date: dayDate(i), places: i === S.trip.day ? S.places : d.places })) : [{ date: tripDate(), places: S.places }];
  return days.filter(d => d.places?.length);
}
const dayName = date => new Date(date + 'T12:00:00Z').toLocaleDateString(li() ? 'en-GB' : 'id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const emptyDay = () => ({ places: [], steps: [], index: 0, running: false, via: {} });
function saveDay() {
  if (!S.trip) return;
  S.trip.days[S.trip.day] = { ...Object.fromEntries(DAY_FIELDS.map(k => [k, S[k]])), date: dayDate(S.trip.day) };
}
function openDay(i) {
  saveDay();
  S.trip.day = i;
  const d = { ...emptyDay(), ...S.trip.days[i] };
  // Hari lama belum menyimpan jamnya sendiri: pakai jam yang sekarang.
  for (const k of DAY_FIELDS) if (d[k] !== undefined || (k !== 'start' && k !== 'max')) S[k] = d[k];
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
function onboarding(date) {
  Object.assign(setup, { city: S.city || null, label: S.city?.name || 'Singapore', days: 1, prefs: { ...S.prefs }, meals: { on: [], halal: false, ...S.meals }, sel: 0, plan: [], texts: [], picked: {}, date: date || new Date().toLocaleDateString('en-CA', { timeZone: zone() }), armed: false, ...setup.keep });
  drawSetup();
}
function drawSetup(note = '') {
  const grid = (cols, items, on, pick) => el('div', { className: 'grid', style: `--cols:${cols}` }, ...items.map(([v, label, name]) => {
    const b = btn(label, () => { pick(v); drawSetup(); }, { className: 'pick' + (on(v) ? ' on' : ''), 'aria-pressed': on(v) });
    if (name) b.prepend(icon(name));
    return b;
  }));
  const group = (title, ...nodes) => el('div', { className: 'group' }, el('h3', { textContent: title }), ...nodes);
  const input = el('input', { type: 'text', placeholder: t('cityPh') });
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
  const ends = el('p', { className: 'mut' });
  const showEnd = () => { ends.textContent = setup.date ? `${t('endsOn')} ${fmtDate(Date.parse(setup.date + 'T12:00:00Z') + (setup.days - 1) * 864e5)}` : ''; };
  const date = el('input', { type: 'date', value: setup.date, onchange: e => { setup.date = e.target.value; showEnd(); const line = $('d-mode').querySelector('.fcline'); if (line && setup.date) line.replaceWith(forecastLine(addDays(setup.date, setup.sel), setup.city || fcPlace())); } });
  showEnd();
  // Cara mengisi dan jam tiap hari.
  setup.sel = Math.min(setup.sel, setup.days - 1);
  while (setup.plan.length < setup.days) {
    const on = addDays(setup.date, setup.plan.length), j = S.trip ? S.trip.days.findIndex((d, k) => dayDate(k) === on) : -1;
    const saved = S.trip ? (j === S.trip.day ? S : S.trip.days[j]) : S;
    setup.plan.push({ auto: false, start: saved?.start || S.start || '09:00', end: saved?.max ?? S.max ?? '' });
  }
  const plan = setup.plan[setup.sel];
  const step = d => { setup.days = Math.min(21, Math.max(1, setup.days + d)); drawSetup(); };
  sheetBox(t('planTitle'),
    S.running ? el('p', { className: 'warn', textContent: t('runningNote') }) : null,
    group(t('whereTo'), el('p', { className: 'pickedCity' }, icon('locate'), setup.label),
      el('div', { className: 'search' }, input, btn(t('find'), search)),
      grid(2, [['me', t('nearMe'), 'locate'], ['sg', 'Singapore', 'pin']], v => v === 'sg' && !setup.city, v => {
        if (v === 'sg') { setup.city = null; setup.label = 'Singapore'; return; }
        setTimeout(() => setCity(async () => { const at = await hereNow(); return cityFrom(await osm(`reverse?accept-language=en&zoom=10&lat=${at.lat}&lon=${at.lon}`), t('nearMe')); }));
      }),
      note ? el('p', { className: 'warn', textContent: note }) : null),
    group(t('howLong'), el('div', { className: 'pair' }, el('div', { className: 'stepper' }, btn('−', () => step(-1)), el('b', { textContent: setup.days }), btn('+', () => step(1))), el('label', {}, el('small', { textContent: t('startDate') }), date)), ends,
      plannedDays().length ? el('p', { className: 'mut', textContent: `${t('already')}: ${plannedDays().map(d => dayName(d.date)).join(', ')}. ${t('alreadyNote')}` }) : null),
    Object.assign(group(t('autoFill'),
      setup.days > 1 ? grid(Math.min(setup.days, 4), Array.from({ length: setup.days }, (_, i) => [i, `${t('day')} ${i + 1}`]), i => setup.sel === i, i => { setup.sel = i; }) : null,
      setup.date ? forecastLine(addDays(setup.date, setup.sel), setup.city || fcPlace()) : null,
      el('div', { className: 'pair daytimes' }, ...[['start', 'dayStart'], ['end', 'dayEnd']].map(([k, label]) => el('label', {}, el('small', { textContent: t(label) }),
        el('input', { type: 'time', value: plan[k], onchange: e => { plan[k] = e.target.value; setup.armed = false; } })))),
      grid(2, [[true, t('fillAuto')], [false, t('fillOwn')]], v => plan.auto === v, v => { plan.auto = v; setup.armed = false; }),
      el('p', { className: 'mut', textContent: t(plan.auto ? 'autoNote' : 'ownNote') }),
      plan.auto ? null : ownDay(setup.sel)), { id: 'gTime' }),
    Object.assign(group(t('howGo'), ...['mrt', 'bus', 'walk', 'taxi', 'car'].map(m => el('div', { className: 'pref' }, el('span', {}, icon(m), t(m)),
      el('div', { className: 'seg' }, ...['prefer', 'ok', 'avoid'].map(v => btn(t(v), () => { setup.prefs[m] = v; drawSetup(); },
        { className: setup.prefs[m] === v ? (v === 'avoid' ? 'no' : 'on') : '', 'aria-pressed': setup.prefs[m] === v }))))),
      el('p', { className: 'mut', textContent: t('prefHelp') })), { id: 'gWay' }),
    group(t('meals'), grid(3, Object.keys(MEALS).map(m => [m, t(m)]), m => setup.meals.on.includes(m), m => { setup.meals.on = setup.meals.on.includes(m) ? setup.meals.on.filter(x => x !== m) : [...setup.meals.on, m]; }),
      grid(2, [[false, t('general')], [true, t('halal')]], v => setup.meals.halal === v, v => { setup.meals.halal = v; })),
    btn(t('go2'), finishSetup, { className: 'pri wide' }),
    btn(t('skipNow'), () => { S.onboarded = true; save(); $('d-mode').close(); }, { className: 'ghost wide' }));
}
// Satu hari di "Tulis sendiri": kotak cari di atas, daftar yang bisa diketik bebas di bawahnya.
function ownDay(i) {
  const area = el('textarea', { rows: 3, placeholder: i ? '' : t('ownPh'), value: setup.texts[i] || '', oninput: e => { setup.texts[i] = e.target.value; setup.armed = false; } });
  const input = el('input', { type: 'search', placeholder: t('searchPh'), autocomplete: 'off', enterKeyHint: 'search' });
  input.setAttribute('autocorrect', 'off');
  const hits = el('div'), note = el('p', { className: 'mut' });
  const city = setup.city;
  const local = city ? [] : CATALOG.map(([name, lat, lon]) => ({ name, lat, lon, min: 60, note: '' }));
  let found = [];
  const add = p => {
    setup.picked[norm(p.name)] = p;
    area.value = [area.value.trim(), p.name].filter(Boolean).join('\n');
    setup.texts[i] = area.value; setup.armed = false;
    input.value = ''; found = []; draw();
    note.textContent = `${t('added')} ${p.name}`;
  };
  const draw = () => {
    const q = norm(input.value), seen = new Set();
    const list = q ? [...local.filter(p => norm(p.name).includes(q)).slice(0, 5), ...found].filter(p => !seen.has(norm(p.name)) && seen.add(norm(p.name))) : [];
    hits.replaceChildren(...list.map(p => {
      const b = btn(p.name, () => add(p), { className: 'mode' });
      if (p.addr) b.append(el('small', { textContent: p.addr }));
      return b;
    }));
  };
  const search = async () => {
    const v = input.value.trim();
    if (!v) return;
    note.textContent = `${t('searching')} ${v}…`;
    try {
      const box = city ? `viewbox=${city.lon - 1},${city.lat + 1},${city.lon + 1},${city.lat - 1}&bounded=1` : 'countrycodes=sg';
      found = (await osm(`search?limit=8&${box}&q=${encodeURIComponent(v)}`)).map(h => ({ name: h.name || String(h.display_name).split(',')[0], lat: +h.lat, lon: +h.lon, min: 60, note: '', addr: osmAddress(h) }));
      draw();
      note.textContent = hits.childElementCount ? t('pickOne') : `${t('notFound')}: ${v}`;
    } catch { note.textContent = t('netFail'); }
  };
  input.oninput = () => { found = []; note.textContent = ''; draw(); };
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); search(); } };
  return el('div', { className: 'own' },
    el('div', { className: 'search' }, input, btn(t('find'), search)), note, hits, area);
}
async function finishSetup() {
  const moved = (setup.city?.name || '') !== (S.city?.name || '');
  const plans = setup.plan.slice(0, setup.days);
  const wantsAuto = plans.some(p => p.auto);
  // Hanya hari yang diisi (otomatis atau ditulis) yang diganti; hari lain dibiarkan.
  const touched = plans.map((p, i) => p.auto || !!setup.texts[i]?.trim());
  const dates = plans.map((p, i) => addDays(setup.date, i));
  const old = plannedDays();
  const taken = moved ? old : old.filter(d => touched[dates.indexOf(d.date)]);
  if (taken.length && !setup.armed) {
    setup.armed = true;
    return drawSetup(S.running ? t('endFirst') : `${t('dayTaken')} ${taken.map(d => dayName(d.date)).join(', ')}. ${t('dayTakenAsk')}`);
  }
  const center = setup.city || (S.hotel && !moved ? S.hotel : { lat: 1.2903, lon: 103.8515 });
  const filled = Array(setup.days).fill(null);
  let pool = [];
  if (wantsAuto) {
    loading(t('loadPlace'));
    try {
      const list = setup.city ? await Live.sights(center) : CATALOG.filter(c => c[6]).concat(CATALOG.filter(c => !c[6])).map(([name, lat, lon]) => ({ name, lat, lon, min: 75, note: '' }));
      pool = list.map(withStay);
    } catch { loading(null); return drawSetup(t('netFail')); }
    loading(null);
  }
  const failed = [];
  if (plans.some((p, i) => !p.auto && touched[i])) {
    // Kota tujuan dipakai dulu untuk mencari; dikembalikan lagi sebelum jadwal lama disimpan.
    const city = S.city;
    S.city = setup.city;
    loading(t('lookingUp'));
    for (let i = 0; i < setup.days; i++) {
      if (plans[i].auto || !touched[i]) continue;
      const places = [];
      for (const line of setup.texts[i].split('\n').map(x => x.trim()).filter(Boolean)) {
        const [name, typed] = line.split('|').map(x => x.trim()), picked = setup.picked[norm(name)];
        let p = null;
        try { p = picked ? { ...picked } : await resolve(name); } catch { /* dicatat sebagai tidak ketemu */ }
        if (!p) failed.push(line);
        else places.push({ ...numbered(+typed ? { ...p, name, min: +typed } : withStay(p), places), ...parseSpan(typed) });
      }
      if (places.length) filled[i] = { places };
    }
    S.city = city;
    loading(null);
    if (!wantsAuto && !filled.some(Boolean)) return drawSetup(`${t('notAdded')}: ${failed.join(', ')}`);
  }
  // Tempat yang sudah dipakai di hari lain tidak diisikan lagi.
  const used = new Set([...(moved ? [] : old.filter(d => !taken.includes(d))), ...filled.filter(Boolean)].flatMap(d => d.places.map(x => norm(x.name))));
  pool = pool.filter(p => !used.has(norm(p.name)));
  plans.forEach((p, i) => { if (p.auto) filled[i] = fillDay(pool, p); });
  const changedWay = JSON.stringify(S.prefs) !== JSON.stringify(setup.prefs);
  const ending = S.running && (moved || taken.some(d => d.date === tripDate()));
  if (ending) { endTrip(false); S.running = false; }
  S.trip ||= { day: 0, date: tripDate(), days: [{}] };
  saveDay();
  const viewed = dayDate(S.trip.day), before = [S.start, S.max];
  let days = moved ? [] : S.trip.days.map((d, i) => ({ ...d, date: dayDate(i) }));
  dates.forEach((date, i) => {
    const j = days.findIndex(d => d.date === date);
    const next = { ...(filled[i] ? { ...emptyDay(), ...filled[i] } : days[j] || emptyDay()), date, start: plans[i].start || '09:00', max: plans[i].end };
    if (j < 0) days.push(next); else days[j] = next;
  });
  // Hari kosong di luar yang baru diatur dibuang, lalu diurutkan menurut tanggal.
  days = days.filter(d => d.places?.length || dates.includes(d.date)).sort((a, b) => a.date.localeCompare(b.date));
  // Trip yang sedang berjalan tetap di layar; selain itu buka hari yang baru diisi.
  const target = S.running ? viewed : dates.find((d, i) => filled[i]) || dates[0];
  if (moved) { S.city = setup.city; S.hotel = null; Live.clear(); }
  S.prefs = { ...setup.prefs }; S.meals = setup.meals; S.onboarded = true;
  S.trip = { date: days[0].date, days, day: days.findIndex(d => d.date === target) };
  const { date: _, ...day } = days[S.trip.day];
  Object.assign(S, emptyDay(), { backup: undefined, here: undefined, order: 'best', limit: 0 }, day);
  const fresh = filled[dates.indexOf(target)];
  applyModeNames(); S.tab = 'plan'; save(); $('d-mode').close(); render(); scrollTo(0, 0);
  const changedTime = target === viewed && (S.start !== before[0] || S.max !== before[1]);
  if (!moved && !fresh && (changedWay || changedTime) && S.steps.length) { if (S.running) replan(); else $('make').onclick(); }
  if (ending && S.history?.[0]) showSummary(S.history[0]);
  delete S.finished;
  msg(failed.length ? `${t('notAdded')}: ${failed.join(', ')}` : '');
  setup.texts = [];
  render();
}

// Sudah di negara lain, tapi rencananya masih untuk kota lama.
function awayCard() {
  const to = S.hereCity;
  if (!to || typeof regionName !== 'function' || S.hereCC === CC()) return null;
  return el('div', { className: 'card away' }, el('p', { textContent: `${t('youAreIn')} ${regionName(to.cc)}. ${t('planStill')} ${S.city ? S.city.name : 'Singapore'}.` }),
    btn(`${t('switchTo')} ${to.name}`, switchHere, { className: 'pri wide' }));
}
async function switchHere() {
  const to = S.hereCity;
  loading(t('loadPlace'));
  let city = null;
  try { if (to.cc !== 'SG') city = { ...to, tz: await cityZone(to) }; } catch { loading(null); return msg(t('netFail')); }
  loading(null);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: city?.tz || 'Asia/Singapore' });
  // Masih ada jadwal hari ini atau nanti: lewat perencana, supaya ada peringatan sebelum diganti.
  if (S.running || plannedDays().some(d => d.date >= today)) {
    onboarding();
    Object.assign(setup, { city, label: city ? `${city.name}, ${city.cc}` : 'Singapore' });
    return drawSetup();
  }
  S.city = city; S.hotel = null; delete S.trip; delete S.backup; delete S.here;
  S.places = []; S.steps = []; S.index = 0;
  Live.clear(); applyModeNames(); save(); render();
}
function dayBar() {
  const n = S.trip?.days.length || 1;
  $('days').replaceChildren(typeof showInfo === 'function' ? el('button', { type: 'button', className: 'sos', onclick: () => showInfo() }, icon('phone'), `${t('emergency')} ${COUNTRY[hereCC()]?.[3] || '112'} · ${t('countryInfo')} ${hereCC() !== CC() ? regionName(hereCC()) : S.city ? S.city.name : 'Singapore'}`) : '');
  const away = awayCard();
  if (away) $('days').append(away);
  // Pilihan hari punya baris sendiri, lengkap dengan tanggalnya.
  const tabs = $('daytabs');
  // Baru muncul kalau sudah ada tempat di salah satu hari.
  tabs.hidden = n < 2 || !(S.places.length || S.trip.days.some((d, i) => i !== S.trip.day && d.places?.length));
  tabs.replaceChildren(...(n > 1 ? Array.from({ length: n }, (_, i) => {
    const b = btn(`${t('day')} ${i + 1}`, () => openDay(i), { className: i === S.trip.day ? 'on' : '' });
    if (S.trip.date) b.append(el('small', { textContent: dayName(dayDate(i)) }));
    // Prakiraan singkat di tiap tab; digambar ulang begitu datanya sampai.
    const day = S.trip.date && forecast(fcPlace(), render).days?.[dayDate(i)];
    if (day) b.append(el('small', { className: 'fc' }, icon(fcSky(day.code)[0]), `${day.max}° · ${day.rain ?? 0}%`));
    return b;
  }) : []));
  tabs.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
