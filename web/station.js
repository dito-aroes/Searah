// Salah masuk stasiun atau halte: pilih tempatmu sekarang, lalu sisa ruas itu dihitung ulang dari sana.
Object.assign(TEXT, {
  atStation: ['Naik dari stasiun lain', 'Board at another station'], atStop: ['Naik dari halte lain', 'Board at another stop'],
  whereAt: ['Kamu di stasiun mana?', 'Which station are you at?'], whereStop: ['Kamu di halte mana?', 'Which stop are you at?'],
  stationPh: ['Cari stasiun atau halte', 'Search for a station or stop'], stopsBusy: ['Mencari yang terdekat…', 'Finding the nearest…'],
  stopsNone: ['Tidak ada yang ketemu. Coba ketik namanya.', 'Nothing found. Try typing its name.'],
  noRouteFrom: ['Tidak ada rute dari sana saat ini. Coba pilih yang lain.', 'No route from there right now. Try another one.'],
});

// Langkah naik kendaraan yang sedang atau akan dijalani pada ruas ini.
function rideAhead(i) {
  const key = S.steps[i]?.key;
  return key ? S.steps.slice(i).find(s => s.key === key && !s.own && ['ride', 'bus', 'transfer'].includes(s.kind)) : null;
}
function stationButton(i) {
  const ride = S.running && i === S.index && rideAhead(i);
  if (!ride) return null;
  return btn(t(ride.kind === 'bus' ? 'atStop' : 'atStation'), () => pickStation(i), { className: 'swap tint wide', id: 'elsewhere' });
}

function pickStation(i) {
  const step = S.steps[i], bus = rideAhead(i)?.kind === 'bus', d = $('d-mode');
  const ends = legEnds(step.key), dest = ends?.[1] || { ...step.dest, name: tx(step.title) };
  const input = el('input', { type: 'search', placeholder: t('stationPh'), autocomplete: 'off', name: 'q', enterKeyHint: 'search' });
  input.setAttribute('autocorrect', 'off');
  const note = el('p', { className: 'mut', textContent: t('stopsBusy') }), box = el('div');
  let here = ends?.[0] || step.dest, near = [], asked = 0;
  const list = stops => {
    note.textContent = stops.length ? '' : t('stopsNone');
    box.replaceChildren(...stops.map(stop => {
      const b = btn(stop.name, () => use(stop), { className: 'mode' });
      b.append(el('small', { textContent: `${stop.bus ? 'Bus' : bus ? 'MRT' : t('mMrt')} · ±${Math.round(kmBetween(stop, here) * 1000 / 10) * 10} m` }));
      return b;
    }));
  };
  const use = async stop => {
    note.textContent = ''; loading(TEXT.loadRoute[li()]);
    let steps = null;
    try { steps = await Live.fromStop(stop, dest, S.prefs); } catch { note.textContent = TEXT.netFail[li()]; loading(null); return; }
    loading(null);
    if (!steps) { note.textContent = t('noRouteFrom'); return; }
    // Sisa ruas ini diganti; yang sudah dilewati tetap.
    const last = S.steps.findLastIndex(s => s.key === step.key);
    S.steps.splice(i, last - i + 1, ...steps.map(s => ({ ...s, key: step.key, dest: step.dest })));
    Engine.schedule(S.steps, i, Date.now());
    save(); d.close(); render(); scrollTo(0, 0);
  };
  input.oninput = async () => {
    const q = input.value.trim(), turn = ++asked;
    if (q.length < 3) return list(near);
    try { const found = await Live.findStops(q, here); if (turn === asked) list(found); } catch { if (turn === asked) note.textContent = TEXT.netFail[li()]; }
  };
  d.classList.remove('full');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t(bus ? 'whereStop' : 'whereAt') }), btn('✕', () => d.close(), { className: 'ghost' })), input, note, box);
  if (!d.open) d.showModal();
  const load = async () => {
    try { near = await Live.stopsNear(here, bus); } catch { near = []; }
    if (!input.value && d.contains(box)) list(near);
  };
  // Posisi GPS kalau bisa; kalau tidak, sekitar titik berangkat ruas ini.
  if ('geolocation' in navigator && !window.claude) navigator.geolocation.getCurrentPosition(pos => {
    const at = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    if (inArea(at)) here = at;
    load();
  }, load, { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 });
  else load();
}
