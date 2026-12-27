// Pilihan transportasi lain untuk satu ruas perjalanan.
Object.assign(TEXT, {
  swap: ['Transportasi', 'Transport'], swapT: ['Naik apa?', 'How to get there?'], auto: ['Otomatis (saran app)', 'Automatic (app suggestion)'],
  mWalk: ['Jalan kaki', 'Walk'], mMrt: ['MRT', 'MRT'], mBus: ['Bus', 'Bus'], mTaxi: ['Taksi/Grab', 'Taxi/Grab'], mCar: ['Kendaraan pribadi', 'Private vehicle'],
  minutesShort: ['menit', 'min'], route: ['Rute', 'Route'],
});

// Tempat asal dan tujuan sebuah ruas, dari kunci "asal>tujuan".
function legEnds(key) {
  const r = route().map(withHours);
  for (let i = 1; i < r.length; i++) if (r[i - 1].name + '>' + r[i].name === key) return [r[i - 1], r[i]];
  const to = S.here && key.startsWith(S.here.name + '>') && r.find(p => S.here.name + '>' + p.name === key);
  if (to) return [{ ...S.here, min: 0 }, to];
  return null;
}
// Rute satu ruas di Google Maps, dari tempat asal ke tujuan, sesuai jenis transportasinya.
function legMap(i) {
  const key = S.steps[i]?.key, ends = key && legEnds(key);
  if (!ends) return null;
  const kinds = S.steps.filter(s => s.key === key).map(s => s.kind);
  const travel = kinds.includes('taxi') || kinds.includes('car') ? 'driving' : kinds.some(k => k === 'ride' || k === 'bus') ? 'transit' : 'walking';
  const [a, b] = ends.map(p => `${p.lat},${p.lon}`);
  return `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=${travel}`;
}
const mapButton = i => { const href = legMap(i); return href && el('a', { className: 'swap link', href, target: '_blank', rel: 'noopener', textContent: t('route') }); };
function modeButton(i) {
  const key = S.steps[i]?.key;
  if (!key || (S.running && S.index > S.steps.findLastIndex(s => s.key === key))) return null;
  return btn(t('swap'), () => chooseMode(key), { className: 'swap' });
}
function chooseMode(key) {
  const ends = legEnds(key), d = $('d-mode');
  if (!ends) return;
  const total = steps => Math.ceil(steps.reduce((n, s) => n + s.minutes, 0));
  const summary = steps => steps.map(s => tx(s.title)).join(' → ');
  const item = (mode, label, small) => btn(label, () => { setMode(key, mode); d.close(); }, { className: 'mode' + ((S.via[key] || '') === mode ? ' on' : '') });
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('swapT') }), btn('✕', () => d.close(), { className: 'ghost' })),
    item('', t('auto')),
    ...Engine.legOptions(ends[0], ends[1], S.prefs).map(o => {
      const b = item(o.mode, `${t('m' + o.mode[0].toUpperCase() + o.mode.slice(1))} · ${total(o.steps)} ${t('minutesShort')}`);
      b.append(el('small', { textContent: summary(o.steps) }));
      return b;
    }));
  d.showModal();
}
function setMode(key, mode) {
  const ends = legEnds(key);
  const from = S.steps.findIndex(s => s.key === key), to = S.steps.findLastIndex(s => s.key === key);
  if (!ends || from < 0) return;
  if (mode) S.via[key] = mode; else delete S.via[key];
  const option = mode && Engine.legOptions(ends[0], ends[1], S.prefs).find(o => o.mode === mode);
  const steps = option ? option.steps : Engine.plan([{ ...ends[0], min: 0 }, { ...ends[1], min: 0 }], S.steps[from].start, S.prefs);
  // Sedang di ruas ini: mulai lagi dari sekarang.
  const here = S.running && S.index >= from && S.index <= to;
  Engine.swapLeg(S.steps, key, steps, here ? Date.now() : S.steps[from].start);
  if (here) S.index = from;
  save(); render();
}
// Ubah sisa rute saat perjalanan sudah jalan: lewati, dahulukan, atau ganti tempat.
Object.assign(TEXT, {
  edit: ['Ubah tempat', 'Edit places'], editT: ['Tempat berikutnya', 'Upcoming places'],
  skip: ['Lewati', 'Skip'], sureSkip: ['Yakin lewati?', 'Skip it?'], first: ['Ke sini dulu', 'Go here first'], replace: ['Ganti', 'Replace'],
  newPlace: ['Tempat pengganti', 'New place'], use: ['Pakai', 'Use'], nothing: ['Tidak ada tempat lagi yang bisa diubah.', 'No upcoming places left to change.'],
});
// Bagian jadwal yang sudah terjadi (`cut`), dan posisi asal untuk sisanya.
function remaining() {
  const now = S.steps[S.index];
  let cut = S.index + 1;
  if (now.kind !== 'visit') cut = S.steps.slice(0, S.index).findLastIndex(s => s.kind === 'visit') + 1;
  const last = S.steps.slice(0, cut).findLast(s => s.kind === 'visit');
  const r = route();
  const offset = S.hotel && S.fromHotel ? 1 : 0;
  // Ruas pertama bisa berangkat dari lokasi GPS; hotel awal tidak dihitung sebagai tujuan lagi.
  const gpsStart = now.kind !== 'visit' && S.here && now.key?.startsWith(S.here.name + '>');
  const from = last ? Math.max(0, r.findIndex(p => String(p.name) === String(last.title))) : gpsStart ? offset - 1 : 0;
  const start = Math.max(0, from + 1 - offset);
  return { cut, now, origin: gpsStart ? S.here : r[from], rest: r.slice(from + 1), places: S.places.slice(start), start };
}
// Susun ulang jadwal dari posisi sekarang dengan S.places yang baru.
function replan() {
  const { cut, now, origin, rest } = remaining();
  const staying = now.kind === 'visit';
  const at = staying ? Math.max(now.end, Date.now()) : Date.now();
  const fresh = rest.length ? Engine.plan([{ ...withHours(origin), min: 0 }, ...rest.map(withHours)], at, S.prefs, S.via) : [];
  S.steps = [...S.steps.slice(0, cut), ...fresh];
  if (!staying) S.index = Math.min(cut, S.steps.length - 1);
  if (!S.steps.length) S.running = false;
  save(); render();
}
function editPlaces() {
  const d = $('d-mode'), { places, start, now } = remaining();
  const apply = change => { keepOriginal(); change(); replan(); d.close(); };
  const card = (p, i) => {
    const at = start + i, box = el('div', { className: 'edit' });
    const form = () => {
      const input = el('input', { type: 'text', placeholder: t('newPlace') }), note = el('p', { className: 'mut' });
      const use = btn(t('use'), async () => {
        const v = input.value.trim();
        if (!v || busy) return;
        lock(true); note.textContent = `${t('searching')} ${v}…`;
        let found = null, error = null;
        try { found = await resolve(v); } catch (e) { error = askError(e); }
        lock(false);
        if (!found) { note.textContent = error || `${t('notFound')}: ${v}. ${t('notFoundHint')}`; return; }
        if (S.places.some(x => String(x.name) === String(found.name))) { note.textContent = `${t('dupe')}: ${tx(found.name)}`; return; }
        apply(() => S.places.splice(at, 1, { ...found, min: p.min, ...(p.last && { last: true }), ...(p.stick && { stick: p.stick }) }));
      });
      box.append(el('div', { className: 'wrap' }, input, use), note);
      input.focus();
    };
    box.append(el('b', { textContent: tx(p.name) }), el('div', { className: 'mut', textContent: hoursText(p) }),
      el('div', { className: 'wrap' },
        btn(t('skip'), e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = t('sureSkip'); return; } apply(() => S.places.splice(at, 1)); }, { className: 'danger' }),
        i ? btn(t('first'), () => apply(() => S.places.splice(start, 0, ...S.places.splice(at, 1)))) : null,
        btn(t('replace'), e => { e.target.disabled = true; form(); })));
    return box;
  };
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('editT') }), btn('✕', () => d.close(), { className: 'ghost' })),
    ...(places.length ? places.map(card) : [el('p', { className: 'mut', textContent: t('nothing') })]));
  d.showModal();
}
render();
