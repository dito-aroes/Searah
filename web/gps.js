// Deteksi sampai pakai GPS (bisa dimatikan). Hanya bekerja selama app terbuka; posisi tidak dikirim ke mana pun.
Object.assign(TEXT, {
  arrived: ['✅ Sudah sampai', '✅ I have arrived'], stepDone: ['Selesai, lanjut ▸', 'Done, next ▸'], leave: ['Berangkat sekarang ▸', 'Leave now ▸'],
  gpsOn: ['📍 GPS aktif · matikan', '📍 GPS on · turn off'], gpsOff: ['📍 Nyalakan deteksi GPS', '📍 Turn on GPS detection'],
  gpsWait: ['Mencari posisi…', 'Finding your position…'], gpsFar: ['dari tujuan', 'from destination'], gpsWeak: ['Sinyal GPS lemah, konfirmasi manual saja.', 'Weak GPS signal, confirm manually.'],
  gpsDenied: ['Izin lokasi ditolak. Aktifkan di Pengaturan iPhone, atau konfirmasi manual.', 'Location permission denied. Enable it in iPhone Settings, or confirm manually.'],
  arrivedQ: ['Sudah sampai?', 'Arrived?'], youNear: ['Kamu sudah dekat', 'You are close to'], notYet: ['Belum', 'Not yet'],
});

// Label tombol utama sesuai langkah sekarang.
function advanceLabel() {
  const s = S.steps[S.index], next = S.steps[S.index + 1];
  if (s.kind === 'visit' || s.kind === 'wait') return t(s.kind === 'visit' ? 'leave' : 'stepDone');
  return t(!next || next.key !== s.key ? 'arrived' : 'stepDone');
}

let watchId = null, fix = null, gpsError = '', snoozed = {};
const meters = (a, b) => Math.hypot((b.lat - a.lat) * 111320, (b.lon - a.lon) * 111290);

// Nyalakan pemantauan hanya saat perjalanan berjalan, GPS diizinkan pengguna, dan app terlihat.
function gpsSync() {
  const want = S.gps && S.running && !document.hidden && 'geolocation' in navigator;
  if (want && watchId === null) watchId = navigator.geolocation.watchPosition(
    p => { fix = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }; gpsError = ''; gpsCheck(); },
    e => { if (e.code === 1) { gpsError = t('gpsDenied'); S.gps = false; save(); render(); } },
    { enableHighAccuracy: true, maximumAge: 5000 });
  if (!want && watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; fix = null; }
}
function gpsText() {
  const s = S.steps[S.index];
  if (gpsError) return gpsError;
  if (!S.gps || !s?.key || !s.dest) return '';
  if (!fix) return t('gpsWait');
  if (fix.accuracy > 120) return t('gpsWeak');
  const d = meters(fix, s.dest);
  return `±${d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'} ${t('gpsFar')}`;
}
function gpsCheck() {
  const info = $('gpsinfo'), s = S.steps[S.index];
  if (info) info.textContent = gpsText();
  if (!S.running || !s?.key || !s.dest || !fix || fix.accuracy > 120 || meters(fix, s.dest) > 80) return;
  const key = s.key, d = $('d-alert');
  if (d.open || Date.now() < (snoozed[key] || 0)) return;
  const last = S.steps.findLastIndex(x => x.key === key), ends = legEnds(key), name = ends ? tx(ends[1].name) : '';
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('arrivedQ') })),
    el('p', { textContent: `${t('youNear')} ${name}.` }),
    btn(t('arrived'), () => {
      d.close();
      if (S.steps[S.index]?.key !== key) return;
      if (last + 1 < S.steps.length) { Engine.schedule(S.steps, last + 1, Date.now()); S.index = last + 1; } else S.running = false;
      save(); render();
    }, { className: 'pri' }),
    btn(t('notYet'), () => { snoozed[key] = Date.now() + 3 * MIN; d.close(); }, { className: 'ghost' }));
  d.showModal();
  navigator.vibrate?.(200);
}
function gpsBox() {
  if (window.claude || !('geolocation' in navigator)) return '';
  return el('div', { style: 'margin:10px 0 0' },
    btn(t(S.gps ? 'gpsOn' : 'gpsOff'), () => { S.gps = !S.gps; gpsError = ''; snoozed = {}; save(); render(); }),
    el('div', { id: 'gpsinfo', className: 'mut', textContent: gpsText(), style: 'margin-top:6px' }));
}
document.addEventListener('visibilitychange', gpsSync);
render();
