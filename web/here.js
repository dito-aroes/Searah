// Lokasi saat ini, dan kembali ke rencana semula setelah diubah di tengah jalan.
Object.assign(TEXT, {
  me: ['Lokasiku', 'My location'], meT: ['Lokasimu sekarang', 'Your location'], fromHere: ['Buat rute dari sini', 'Route from here'],
  openMaps: ['Lihat di Google Maps ↗', 'View on Google Maps ↗'], outside: ['Lokasimu di luar Singapura.', 'You are outside Singapore.'],
  undo: ['Rencana semula', 'Original plan'], accuracy: ['akurasi', 'accuracy'],
});

// Simpan daftar sebelum perubahan pertama.
function keepOriginal() { S.backup ||= S.places.map(p => ({ ...p })); }
function restoreOriginal() {
  const { places, start } = openPlaces();
  const visited = S.places.slice(0, start), done = new Set(visited.map(p => String(p.name)));
  const list = S.backup.filter(p => !done.has(String(p.name)));
  delete S.backup;
  S.order = 'best';
  applyOpen(start, list.length ? list : places);
  save(); render();
}

function myLocation() {
  const d = $('d-mode');
  const show = (...nodes) => d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('meT') }), btn('✕', () => d.close(), { className: 'ghost' })), ...nodes);
  show(el('p', { textContent: t('gpsWait') }));
  d.showModal();
  navigator.geolocation.getCurrentPosition(async pos => {
    const here = { name: 'Lokasiku', lat: pos.coords.latitude, lon: pos.coords.longitude };
    const info = el('p', { textContent: nearStation(here) });
    const inside = inArea(here);
    show(info, el('p', { className: 'mut', textContent: `${t('accuracy')} ±${Math.round(pos.coords.accuracy)} m` }),
      el('p', {}, mapLink({ ...here })),
      inside && S.places.length ? btn(t('fromHere'), () => { d.close(); routeFromHere(here); }, { className: 'pri' }) : null,
      inside ? '' : el('p', { className: 'warn', textContent: t('outside') }));
    if (inside) try { info.textContent = `${osmAddress(await osm(`reverse?lat=${here.lat}&lon=${here.lon}`))} · ${nearStation(here)}`; } catch { /* stasiun terdekat sudah cukup */ }
  }, () => show(el('p', { textContent: t('gpsDenied') })), { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
}

// Susun ulang sisa perjalanan dengan posisi sekarang sebagai titik awal.
function routeFromHere(here) {
  for (const key in S.via) if (key.startsWith(here.name + '>')) delete S.via[key];
  S.here = here;
  const now = Date.now();
  let cut = 0, rest = route().slice(S.hotel && S.fromHotel ? 1 : 0);
  if (S.running) {
    const s = S.steps[S.index];
    const left = remaining();
    cut = left.cut; rest = left.rest;
    // Sedang berkunjung: kunjungan itu berakhir sekarang.
    if (s.kind === 'visit') { s.minutes = Math.max(0, Math.round((now - s.start) / MIN)); s.end = now; }
  }
  if (!rest.length) return;
  const fresh = Engine.plan([{ ...here, min: 0 }, ...rest.map(withHours)], now, S.prefs, S.via);
  S.steps = [...S.steps.slice(0, cut), ...fresh];
  S.index = S.running ? Math.min(cut, S.steps.length - 1) : 0;
  S.tab = 'go'; save(); render(); scrollTo(0, 0);
}
const hereButton = () => window.claude || !('geolocation' in navigator) ? null : (() => { const b = btn(t('me'), myLocation); b.prepend(icon('pin')); return b; })();
render();
