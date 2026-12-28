// Atur urutan manual (dengan peringatan bila tidak optimal) dan sembunyikan langkah yang sudah lewat.

// Urutan optimal untuk bagian yang belum dijalani, beserta titik awal dan akhirnya.
function bestOrder(from) {
  let { origin, places, start } = openPlaces();
  if (from) origin = from;
  const h = S.hotel && { ...S.hotel, min: 0, note: '' };
  const end = h && S.toHotel ? h : null;
  const pin = places.find(p => p.last);
  if (pin) places = [...places.filter(p => p !== pin), pin];
  const now = S.running ? clockNow() : minutesOf(S.start);
  const run = (list, fixedEnd) => Engine.optimize(list.map(withHours), S.prefs, fixedEnd, now).map(({ hr, ...p }) => p);
  let list = places;
  const mode = S.order || 'best';
  if (mode !== 'best') list = grouped(mode, origin, places, end, run);
  else if (places.length > 1) {
    if (origin) {
      const tail = !pin && end;
      list = run([origin, ...places, ...(tail ? [end] : [])], !!pin || !!tail).slice(1, tail ? -1 : undefined);
    } else if (end && !pin) list = run([...places, end], true).slice(0, -1);
    else list = run(places, !!pin);
  }
  return { list: placeFixed(list, origin), origin, end, start };
}

// Posisi tetap: tempat menempel sesudah/sebelum tempat lain, atau paling akhir, apa pun urutannya.
Object.assign(TEXT, {
  stickT: ['Posisi tetap', 'Fixed position'], stickFree: ['Bebas (ikut rute)', 'Flexible (follows the route)'], stickHome: ['Sebelum pulang ke hotel', 'Before going back to the hotel'],
  stickEnd: ['Paling akhir', 'At the end'], stickAfter: ['Setelah', 'After'], stickBefore: ['Sebelum', 'Before'],
});
const endLabel = () => t(S.hotel && S.toHotel ? 'stickHome' : 'stickEnd');
const stickText = p => p.last ? endLabel() : p.stick ? `${t(p.stick.type === 'after' ? 'stickAfter' : 'stickBefore')} ${tx(p.stick.name)}` : '';
function stickPlaces(list) {
  let out = [...list];
  const end = out.find(p => p.last);
  if (end) out = [...out.filter(p => p !== end), end];
  // Dua putaran cukup untuk rantai pendek (A setelah B, B setelah C).
  for (let pass = 0; pass < 2; pass++) for (const p of out.filter(x => x.stick && !x.fix)) {
    const { type, name } = p.stick, rest = out.filter(x => x !== p), k = rest.findIndex(x => String(x.name) === name);
    if (k >= 0) rest.splice(type === 'after' ? k + 1 : k, 0, p);
    // Patokannya sudah dikunjungi: "setelah" berarti berikutnya.
    else if (type === 'after' && S.places.some(x => String(x.name) === name)) rest.unshift(p);
    else continue;
    out = rest;
  }
  return out;
}
// value: '' | 'end' | 'after:Nama' | 'before:Nama'
function setStick(name, value) {
  const i = S.places.findIndex(p => String(p.name) === String(name));
  if (i < 0) return;
  const { stick, last, ...place } = S.places[i];
  const at = value.indexOf(':');
  if (value === 'end') { S.places = S.places.map(({ last: _, ...p }) => p); place.last = true; }
  else if (at > 0) place.stick = { type: value.slice(0, at), name: value.slice(at + 1) };
  S.places[i] = place;
  // Dua tempat tidak boleh saling menunggu.
  if (place.stick) S.places = S.places.map(p => p.name === place.stick.name && p.stick?.name === place.name ? (({ stick: _, ...x }) => x)(p) : p);
  const { places, start } = openPlaces();
  keepOriginal();
  applyOpen(start, places);
}
function positionField(name) {
  const place = S.places.find(p => String(p.name) === String(name));
  if (!place || place.fix) return null;
  const others = openPlaces().places.concat(S.places.slice(0, openPlaces().start)).filter(p => p !== place);
  const now = place.last ? 'end' : place.stick ? `${place.stick.type}:${place.stick.name}` : '';
  const options = [['', t('stickFree')], ['end', endLabel()],
    ...['after', 'before'].flatMap(type => others.map(p => [`${type}:${p.name}`, `${t(type === 'after' ? 'stickAfter' : 'stickBefore')} ${tx(p.name)}`]))];
  const select = el('select', { 'aria-label': t('stickT'), className: 'stick', onchange: e => { setStick(name, e.target.value); if ($('d-mode').open) $('d-mode').close(); } },
    ...options.map(([value, textContent]) => el('option', { value, textContent, selected: value === now })));
  return el('div', { className: 'booking' }, el('b', { textContent: t('stickT') }), select);
}

// Tempat ber-jam booking disisipkan di posisi paling akhir yang masih keburu; yang lain mengelilinginya.
function placeFixed(list, origin) {
  const booked = list.filter(p => p.fix).sort((a, b) => a.fix.localeCompare(b.fix));
  if (!booked.length) return stickPlaces(list);
  const now = S.running ? S.steps[S.index] : null;
  const from = now ? Math.max(Date.now(), now.kind === 'visit' ? now.end : 0) : atTime(S.start);
  const lead = origin ? [{ ...withHours(origin), min: 0 }] : [];
  const onTime = order => {
    const steps = Engine.plan([...lead, ...order.map(withHours)], from, S.prefs, S.via);
    return steps.every(s => !s.fix || s.start <= s.fix + MIN);
  };
  let result = stickPlaces(list).filter(p => !p.fix);
  for (const place of booked) {
    let k = result.length;
    while (k > 0 && !onTime([...result.slice(0, k), place, ...result.slice(k)])) k--;
    result = [...result.slice(0, k), place, ...result.slice(k)];
  }
  return result;
}

// Pasang atau hapus jam booking, lalu susun ulang sisa rute.
function setBooking(name, time) {
  const i = S.places.findIndex(p => String(p.name) === String(name));
  if (i < 0) return;
  const place = { ...S.places[i] };
  if (/^\d\d:\d\d$/.test(time)) place.fix = time; else delete place.fix;
  S.places[i] = place;
  const { places, start } = openPlaces();
  keepOriginal();
  applyOpen(start, places);
}
// Jam mulai dan selesai sekaligus: jam mulainya jadi jam tetap, selisihnya jadi durasi.
function setSpan(name, { fix, min }) {
  const i = S.places.findIndex(p => String(p.name) === String(name));
  if (i < 0) return;
  S.places[i] = { ...S.places[i], fix, min };
  delete S.lateOk;
  const { places, start } = openPlaces();
  keepOriginal();
  applyOpen(start, places);
}
function bookingField(name) {
  const place = S.places.find(p => String(p.name) === String(name));
  if (!place) return null;
  const input = el('input', { type: 'time', value: place.fix || '', 'aria-label': t('booking') });
  return el('div', { className: 'booking' }, el('b', { textContent: t('booking') }), el('small', { className: 'mut', textContent: t('bookingNote') }),
    el('div', { className: 'search' }, input, btn(t('save2'), () => { if (input.value) { setBooking(name, input.value); if ($('d-mode').open) $('d-mode').close(); } }, { className: 'swap tint' })),
    place.fix ? btn(t('unbook'), () => { setBooking(name, ''); if ($('d-mode').open) $('d-mode').close(); }, { className: 'swap danger' }) : null);
}

// Mode indoor/outdoor dulu: urutkan per kelompok, masing-masing mulai dari ujung kelompok sebelumnya.
function grouped(mode, origin, places, end, run) {
  const pin = places.find(p => p.last);
  const groups = [p => !['mix', 'out'].includes(ioOf(p)), p => ioOf(p) === 'mix', p => ioOf(p) === 'out'];
  if (mode === 'out') groups.reverse();
  const parts = groups.map(match => places.filter(p => p !== pin && match(p))).filter(g => g.length);
  const list = [];
  parts.forEach((group, i) => {
    const from = list.at(-1) || origin;
    const tail = i === parts.length - 1 ? pin || end : null;
    if (from) list.push(...run([from, ...group, ...(tail ? [tail] : [])], !!tail).slice(1, tail ? -1 : undefined));
    else list.push(...run(group, false));
  });
  return pin ? [...list, pin] : list;
}

// Ganti mode urutan lalu susun ulang sisa rute. Menekan mode yang sama = optimalkan lagi.
function setOrder(mode) {
  S.order = mode;
  keepOriginal();
  optimiseNow();
}

// Waktu tempuh, jarak, dan jumlah tempat yang sudah tutup untuk satu urutan.
function measure(list, origin, end) {
  const stops = [...(origin ? [{ ...origin, min: 0 }] : []), ...list, ...(end ? [end] : [])];
    const from = S.running ? Date.now() : atTime(S.start);
  const steps = Engine.plan(stops.map(withHours), from, S.prefs, S.via);
  return {
    minutes: steps.filter(s => s.kind !== 'visit' && s.kind !== 'wait').reduce((n, s) => n + s.minutes, 0),
    km: stops.slice(1).reduce((n, p, i) => n + Math.hypot(p.lat - stops[i].lat, p.lon - stops[i].lon) * 111, 0),
    closed: steps.filter(s => s.kind === 'visit' && /tutup/i.test(Engine.advice(s)?.[0] || '')).length,
  };
}

// Dihitung ulang hanya bila daftar atau pengaturannya berubah.
let checkKey = '', check = null;
function orderCheck() {
  const open = openPlaces();
  if (open.places.length < 3) return null;
  const key = JSON.stringify([open.places.map(p => [p.name, p.min, p.open, p.close, p.last, p.stick]), open.origin?.name, S.prefs, S.order, S.start, S.toHotel, S.fromHotel, S.hotel?.name, S.via]);
  if (key !== checkKey) {
    checkKey = key;
    const best = bestOrder(), a = measure(open.places, best.origin, best.end), b = measure(best.list, best.origin, best.end);
    check = { minutes: Math.round(a.minutes - b.minutes), km: a.km - b.km, closed: a.closed - b.closed };
    // Urutan optimal boleh sedikit lebih jauh demi jam buka; jangan salahkan itu.
    if (check.closed < 0 || (check.minutes < 10 && check.km < 1.5 && check.closed <= 0)) check = null;
  }
  return check;
}
// Hapus tempat langsung dari pratinjau jadwal, hanya untuk yang belum dikunjungi.
function removeButton(step) {
  if (step.kind !== 'visit') return null;
  const { places, start } = openPlaces();
  const place = places.find(p => String(p.name) === String(step.title));
  if (!place) return null;
  return btn(`${t('remove')}`, e => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = t('sureRemove'); return; }
    keepOriginal();
    const y = scrollY;
    applyOpen(start, places.filter(p => p !== place));
    scrollTo(0, y);
  }, { className: 'swap drop danger' });
}
// Susun ulang semua tempat yang belum dikunjungi, mulai dari posisi sekarang.
function optimiseNow() {
  const done = () => {
    const names = openPlaces().places.map(p => tx(p.name));
    const d = $('d-alert');
    d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('optimised') })),
      el('p', { textContent: names.join(' → ') }), btn(t('ok'), () => d.close(), { className: 'pri' }));
    if (!d.open) d.showModal();
  };
  const fromPlan = () => { const { list, start } = bestOrder(); applyOpen(start, list); done(); };
  // Belum mulai atau sedang berkunjung: titik awalnya sudah diketahui (hotel atau tempat ini).
  if (!S.running || S.steps[S.index].kind === 'visit' || !('geolocation' in navigator) || window.claude) return fromPlan();
  // Sedang di jalan: pakai GPS kalau bisa.
  navigator.geolocation.getCurrentPosition(pos => {
    const here = { name: 'Lokasiku', lat: pos.coords.latitude, lon: pos.coords.longitude, min: 0, note: '' };
    if (!inArea(here) || pos.coords.accuracy > 300) return fromPlan();
    const { list, start } = bestOrder(here);
    S.places = [...S.places.slice(0, start), ...list];
    routeFromHere({ name: here.name, lat: here.lat, lon: here.lon });
    done();
  }, fromPlan, { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 });
}
// Lompat ke satu tujuan bila lupa menekan lanjut: jam sesudahnya dihitung dari sekarang.
function jumpTo(i) {
  S.tripStart ||= Date.now();
  if (S.running && i > S.index && typeof record === 'function') record(S.steps[S.index]);
  delete S.steps[i].warned;
  Engine.schedule(S.steps, i, Date.now());
  S.tripStart ||= Date.now();
  S.index = i; S.running = true; save(); render(); scrollTo(0, 0);
}
// Ubah lama kunjungan saat perjalanan berjalan. `replan` = ubah rencana, bukan molor.
function setDuration(i, minutes, replanned) {
  const step = S.steps[i], current = S.running && i === S.index;
  // Kunjungan yang sedang berjalan tidak bisa lebih pendek dari waktu yang sudah dilewati.
  const least = current ? Math.max(1, Math.ceil((Date.now() - step.start) / MIN)) : 5;
  const next = Math.min(720, Math.max(least, minutes)), delta = (next - step.minutes) * MIN;
  step.minutes = next; delete step.warned;
  const at = S.places.findIndex(p => String(p.name) === String(step.title));
  if (at >= 0) S.places[at] = { ...S.places[at], min: next };
  if (replanned) for (const s of S.steps.slice(i)) s.planned += delta;
  Engine.schedule(S.steps, i, step.start); save(); render();
}
function editDuration(i) {
  const d = $('d-mode'), step = S.steps[i];
  const set = n => { setDuration(i, n, true); editDuration(i); };
  d.classList.remove('full');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: `${t('stay')} · ${tx(step.title)}` }), btn('✕', () => d.close(), { className: 'ghost' })),
    el('p', { className: 'duration' }, mins(step.minutes), el('small', { textContent: `${hm(step.start)} – ${hm(step.end)}` })),
    el('div', { className: 'grid', style: '--cols:4' }, ...[-15, -5, 5, 15].map(n => btn(`${n > 0 ? '+' : '−'}${Math.abs(n)}`, () => set(step.minutes + n)))),
    el('div', { className: 'grid', style: '--cols:3' }, ...[15, 30, 45, 60, 90, 120, 180, 240, 480].map(n => btn(mins(n), () => set(n), { className: 'pick' + (step.minutes === n ? ' on' : '') }))),
    stayInput(step.minutes, set),
    // Kunjungan yang sedang berjalan sudah dimulai, jadi hanya jam selesainya yang diatur.
    spanField(hm(step.start), hm(step.end), v => {
      if (S.running && i === S.index) return set(v.min);
      d.close(); setSpan(step.title, v);
    }, S.running && i === S.index),
    bookingField(step.title) ?? '',
    positionField(step.title) ?? '',
    btn(t('close'), () => d.close(), { className: 'pri wide' }));
  if (!d.open) d.showModal();
}
function visitButtons(step, i) {
  if (step.kind !== 'visit') return null;
  const here = S.running && i === S.index ? null : btn(t('imHere'), () => jumpTo(i), { className: 'swap go' });
  const drop = removeButton(step);
  const stay = !S.running || i >= S.index ? btn(step.fix ? `${t('booking')} ${hm(step.fix)}` : t('stay'), () => editDuration(i), { className: 'swap' + (step.fix ? ' sel' : '') }) : null;
  return here || stay || drop ? el('div', { className: 'wrap' }, ...[here, stay, drop].filter(Boolean)) : null;
}
function orderBanner() {
  const c = orderCheck();
  if (!c) return null;
  const why = [c.minutes >= 10 ? `+${mins(c.minutes)} ${t('longer')}` : null, c.km >= 1.5 ? `+${c.km.toFixed(1)} km ${t('farther')}` : null, c.closed > 0 ? t('closedMore') : null].filter(Boolean).join(' · ');
  return el('div', { className: 'order-warn' }, el('div', { className: 'warn', textContent: `${t('notBest')}: ${why}` }), btn(t('useBest'), () => $('opt').click(), { className: 'swap' }));
}
render();
