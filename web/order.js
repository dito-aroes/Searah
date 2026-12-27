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
  return { list, origin, end, start };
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
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' });
  const from = S.running ? Date.now() : Date.parse(`${day}T${S.start}:00+08:00`);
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
  const key = JSON.stringify([open.places.map(p => [p.name, p.min, p.open, p.close, p.last]), open.origin?.name, S.prefs, S.order, S.start, S.toHotel, S.fromHotel, S.hotel?.name, S.via]);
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
    if (!inSG(here) || pos.coords.accuracy > 300) return fromPlan();
    const { list, start } = bestOrder(here);
    S.places = [...S.places.slice(0, start), ...list];
    routeFromHere({ name: here.name, lat: here.lat, lon: here.lon });
    done();
  }, fromPlan, { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 });
}
// Lompat ke satu tujuan bila lupa menekan lanjut: jam sesudahnya dihitung dari sekarang.
function jumpTo(i) {
  delete S.steps[i].warned;
  Engine.schedule(S.steps, i, Date.now());
  S.index = i; S.running = true; save(); render(); scrollTo(0, 0);
}
function visitButtons(step, i) {
  if (step.kind !== 'visit') return null;
  const here = S.running && i === S.index ? null : btn(t('imHere'), () => jumpTo(i), { className: 'swap go' });
  const drop = removeButton(step);
  return here || drop ? el('div', { className: 'wrap' }, ...[here, drop].filter(Boolean)) : null;
}
function orderBanner() {
  const c = orderCheck();
  if (!c) return null;
  const why = [c.minutes >= 10 ? `+${c.minutes} m ${t('longer')}` : null, c.km >= 1.5 ? `+${c.km.toFixed(1)} km ${t('farther')}` : null, c.closed > 0 ? t('closedMore') : null].filter(Boolean).join(' · ');
  return el('div', { className: 'order-warn' }, el('div', { className: 'warn', textContent: `${t('notBest')}: ${why}` }), btn(t('useBest'), () => $('opt').click(), { className: 'swap' }));
}
render();
