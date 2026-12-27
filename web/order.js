// Atur urutan manual (dengan peringatan bila tidak optimal) dan sembunyikan langkah yang sudah lewat.

// Urutan optimal untuk bagian yang belum dijalani, beserta titik awal dan akhirnya.
function bestOrder() {
  let { origin, places, start } = openPlaces();
  const h = S.hotel && { ...S.hotel, min: 0, note: '' };
  const end = h && S.toHotel ? h : null;
  const pin = places.find(p => p.last);
  if (pin) places = [...places.filter(p => p !== pin), pin];
  const now = S.running ? clockNow() : minutesOf(S.start);
  const run = (list, fixedEnd) => Engine.optimize(list.map(withHours), S.prefs, fixedEnd, now).map(({ hr, ...p }) => p);
  let list = places;
  if (places.length > 1) {
    if (origin) {
      const tail = !pin && end;
      list = run([origin, ...places, ...(tail ? [end] : [])], !!pin || !!tail).slice(1, tail ? -1 : undefined);
    } else if (end && !pin) list = run([...places, end], true).slice(0, -1);
    else list = run(places, !!pin);
  }
  return { list, origin, end, start };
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
  const key = JSON.stringify([open.places.map(p => [p.name, p.min, p.open, p.close, p.last]), open.origin?.name, S.prefs, S.start, S.toHotel, S.fromHotel, S.hotel?.name, S.via]);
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
  return btn(`🗑️ ${t('remove')}`, e => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = t('sureRemove'); return; }
    keepOriginal();
    const y = scrollY;
    applyOpen(start, places.filter(p => p !== place));
    scrollTo(0, y);
  }, { className: 'swap drop' });
}
function orderBanner() {
  const c = orderCheck();
  if (!c) return null;
  const why = [c.minutes >= 10 ? `+${c.minutes} m ${t('longer')}` : null, c.km >= 1.5 ? `+${c.km.toFixed(1)} km ${t('farther')}` : null, c.closed > 0 ? t('closedMore') : null].filter(Boolean).join(' · ');
  return el('div', { className: 'order-warn' }, el('div', { className: 'warn', textContent: `⚠️ ${t('notBest')}: ${why}` }), btn(t('useBest'), () => $('opt').click(), { className: 'swap' }));
}
render();
