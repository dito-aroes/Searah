// Cuaca (Open-Meteo), penanda indoor/outdoor, dan penyesuaian rencana saat hujan.
Object.assign(TEXT, {
  in: ['Indoor', 'Indoor'], out: ['Outdoor', 'Outdoor'], mix: ['Sebagian beratap', 'Partly sheltered'], unknownIO: ['Indoor/outdoor?', 'Indoor/outdoor?'],
  raining: ['Sedang hujan', 'Raining now'], rainSoon: ['Bakal hujan', 'Rain likely'], dry: ['Tidak hujan', 'No rain'], cloudy: ['Berawan', 'Cloudy'],
  chance: ['peluang hujan', 'chance of rain'], imRain: ['Di sini hujan', 'It is raining here'], notRain: ['Sudah reda', 'Rain stopped'],
  indoorFirst: ['Indoor dulu', 'Indoor first'],
  ideas: ['Ide indoor', 'Indoor ideas'], noOut: ['Tidak ada tempat outdoor yang tersisa.', 'No outdoor places left.'],
  wxFail: ['Cuaca tidak bisa dimuat', 'Weather unavailable'],
});

const ioOf = p => p.io || INDOOR_OUTDOOR[p.name] || '';
const ioText = p => t(ioOf(p) || 'unknownIO');

let wx = null, wxAt = 0, wxFailed = false;
const wet = code => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
async function loadWeather() {
  if (window.claude || document.hidden || Date.now() - wxAt < 10 * MIN) return;
  wxAt = Date.now();
  // Lokasi dibulatkan ±1 km; cukup untuk cuaca.
  const p = S.places[0] || S.hotel || { lat: 1.29, lon: 103.85 };
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&current=temperature_2m,precipitation,weather_code&hourly=precipitation_probability&forecast_hours=4&timezone=Asia%2FSingapore`);
    if (!res.ok) throw new Error(res.status);
    const d = await res.json();
    wx = { temp: Math.round(d.current.temperature_2m), now: d.current.precipitation > 0.1 || wet(d.current.weather_code), code: d.current.weather_code,
      chance: Math.max(0, ...(d.hourly?.precipitation_probability || [0])) };
    wxFailed = false;
  } catch { wx = null; wxFailed = true; wxAt = Date.now() - 9 * MIN; }
  weatherBar();
}

// Tempat yang masih bisa diubah: semua, atau sisa rute saat perjalanan berjalan.
function openPlaces() {
  if (!S.running) return { origin: S.hotel && S.fromHotel ? S.hotel : null, places: S.places, start: 0 };
  return remaining();
}
// Terapkan daftar baru untuk bagian yang belum dijalani, lalu susun ulang jadwal.
function applyOpen(start, list) {
  S.places = [...S.places.slice(0, start), ...list];
  if (S.running) return replan();
  const had = S.steps.length && S.tab === 'go';
  changed();
  if (had && route().length > 1) $('make').onclick();
}
function indoorFirst() {
  keepOriginal();
  const { origin, places, start } = openPlaces();
  const now = S.running ? clockNow() : minutesOf(S.start);
  const sorted = (from, list) => {
    if (list.length < 2) return list;
    const head = from || list[0], rest = from ? list : list.slice(1);
    const out = Engine.optimize([head, ...rest].map(withHours), S.prefs, false, now).slice(1).map(({ hr, ...p }) => p);
    return from ? out : [list[0], ...out];
  };
  // Tiga kelompok berurutan: indoor, sebagian beratap, lalu outdoor. Tidak ada yang dibuang.
  const groups = [p => !['mix', 'out'].includes(ioOf(p)), p => ioOf(p) === 'mix', p => ioOf(p) === 'out'];
  const list = [];
  for (const match of groups) list.push(...sorted(list.at(-1) || origin, places.filter(match)));
  applyOpen(start, list);
}
const clockNow = () => Math.floor(Date.now() / MIN + 480) % 1440;
function indoorIdeas() {
  const { origin, places, start } = openPlaces();
  const from = origin || places[0] || { lat: 1.29, lon: 103.85 };
  const d = $('d-mode');
  const list = RAINY.filter(([name]) => !S.places.some(p => p.name === name))
    .map(([name, lat, lon]) => ({ name, lat, lon, min: 60, note: '', km: Math.hypot(lat - from.lat, lon - from.lon) * 111 }))
    .sort((a, b) => a.km - b.km);
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('ideas') }), btn('✕', () => d.close(), { className: 'ghost' })),
    ...list.map(({ km, ...p }) => {
      const b = btn(p.name, () => { d.close(); keepOriginal(); applyOpen(start, [p, ...openPlaces().places]); }, { className: 'mode' });
      b.append(el('small', { textContent: `±${km.toFixed(1)} km · ${hoursText(p)}` }));
      return b;
    }));
  d.showModal();
}

function weatherBar() {
  const box = $('weather');
  const rain = S.rain || wx?.now, soon = !rain && wx?.chance >= 60;
  const icon = rain ? '' : soon ? '' : wx ? (wx.code <= 1 ? '' : '') : '';
  const label = rain ? t('raining') : soon ? t('rainSoon') : wx ? t(wx.code <= 1 ? 'dry' : 'cloudy') : wxFailed ? t('wxFail') : '';
  const places = openPlaces().places, outdoors = places.filter(p => ioOf(p) === 'out').length;
  box.replaceChildren(...[
    el('div', { className: 'row' }, el('span', { className: 'grow', textContent: [icon, label, wx && `${wx.temp}°`, wx && `${t('chance')} ${wx.chance}%`].filter(Boolean).join(' · ') }),
      wx?.now ? null : btn(t(S.rain ? 'notRain' : 'imRain'), () => { S.rain = !S.rain; save(); render(); }, { className: 'swap' })),
    !(rain || soon) || !places.length || outdoors ? null : el('div', { className: 'mut', textContent: t('noOut') }),
    el('div', { className: 'actions' }, ...[
      places.length > 1 && typeof optimiseNow === 'function' ? btn(t('optimise'), optimiseNow, { className: 'tint' }) : null,
      (rain || soon) && outdoors ? btn(t('indoorFirst'), indoorFirst, { className: 'rain' }) : null,
      (rain || soon) && places.length ? btn(t('ideas'), indoorIdeas, { className: 'rain' }) : null,
      S.backup && typeof restoreOriginal === 'function' ? btn(t('undo'), restoreOriginal) : null,
      !S.running && typeof hereButton === 'function' ? hereButton() : null].filter(Boolean))].filter(Boolean));
}
document.addEventListener('visibilitychange', loadWeather);
setInterval(loadWeather, MIN);
render();
loadWeather();
