// Cuaca (Open-Meteo), penanda indoor/outdoor, dan penyesuaian rencana saat hujan.
Object.assign(TEXT, {
  in: ['Indoor', 'Indoor'], out: ['Outdoor', 'Outdoor'], mix: ['Sebagian beratap', 'Partly sheltered'], unknownIO: ['Indoor/outdoor?', 'Indoor/outdoor?'],
  raining: ['Sedang hujan', 'Raining now'], rainSoon: ['Bakal hujan', 'Rain likely'], dry: ['Tidak hujan', 'No rain'], cloudy: ['Berawan', 'Cloudy'],
  chance: ['peluang hujan', 'chance of rain'], imRain: ['Di sini hujan', 'It is raining here'], notRain: ['Sudah reda', 'Rain stopped'],
  orderMode: ['Urutan', 'Order'], order_best: ['Optimal', 'Optimised'], order_in: ['Indoor dulu', 'Indoor first'], order_out: ['Outdoor dulu', 'Outdoor first'],
   
  wxFail: ['Cuaca tidak bisa dimuat', 'Weather unavailable'],
});

const ioOf = p => p.io || INDOOR_OUTDOOR[baseName(p.name)] || '';
const ioText = p => t(ioOf(p) || 'unknownIO');

let wx = null, wxAt = 0, wxFailed = false;
const wet = code => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
async function loadWeather() {
  if (window.claude || document.hidden || Date.now() - wxAt < 10 * MIN) return;
  wxAt = Date.now();
  // Lokasi dibulatkan ±1 km; cukup untuk cuaca.
  const p = S.places[0] || S.hotel || S.city || { lat: 1.29, lon: 103.85 };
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

// Prakiraan harian (Open-Meteo, sampai 16 hari ke depan), disimpan sebentar di memori per lokasi.
Object.assign(TEXT, {
  fcSun: ['Cerah', 'Sunny'], fcCloud: ['Berawan', 'Cloudy'], fcFog: ['Berkabut', 'Foggy'], fcRain: ['Hujan', 'Rain'], fcStorm: ['Hujan petir', 'Thunderstorms'], fcSnow: ['Salju', 'Snow'],
  fcFar: ['Prakiraan cuaca baru ada sampai 16 hari ke depan', 'The forecast only reaches 16 days ahead'], fcTip: ['Siapkan payung atau pilih tempat indoor.', 'Take an umbrella or pick indoor places.'],
});
const fcStore = {};
const fcPlace = () => S.hotel || S.city || { lat: 1.29, lon: 103.85 };
function forecast(place, done) {
  const key = `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`, hit = fcStore[key] ||= { at: 0, days: null, waiting: [] };
  // Gagal dicoba lagi setelah semenit; yang berhasil dipakai selama satu jam.
  if (Date.now() - hit.at > (hit.days ? 60 * MIN : MIN) && !window.claude) {
    hit.at = Date.now();
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat.toFixed(2)}&longitude=${place.lon.toFixed(2)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=16&timezone=auto`)
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(({ daily: d }) => { hit.days = Object.fromEntries(d.time.map((day, i) => [day, { code: d.weather_code[i], max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i] }])); })
      .catch(() => { hit.failed = true; })
      .finally(() => hit.waiting.splice(0).forEach(f => f()));
    hit.waiting = [];
  }
  if (done && !hit.days && !hit.failed) hit.waiting.push(done);
  return hit;
}
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const fcSky = c => c >= 95 ? ['rain', 'fcStorm'] : (c >= 71 && c <= 77) || c === 85 || c === 86 ? ['cloud', 'fcSnow'] : wet(c) ? ['rain', 'fcRain'] : c >= 45 && c <= 48 ? ['cloud', 'fcFog'] : c <= 1 ? ['sun', 'fcSun'] : ['cloud', 'fcCloud'];
// Satu baris prakiraan untuk satu tanggal, terisi sendiri begitu datanya sampai.
function forecastLine(date, place = fcPlace(), tip = true) {
  const box = el('div', { className: 'fcline' });
  const fill = () => {
    const hit = forecast(place, fill), day = hit.days?.[date];
    const name = new Date(date + 'T12:00:00Z').toLocaleDateString(li() ? 'en-GB' : 'id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    if (!day) return box.replaceChildren(...(hit.days ? [el('span', { className: 'mut', textContent: t('fcFar') })] : hit.failed ? [el('span', { className: 'mut', textContent: t('wxFail') })] : []));
    const [sky, label] = fcSky(day.code), rainy = day.rain >= 60;
    box.replaceChildren(el('div', { className: 'row' }, icon(sky), el('span', { className: 'grow', textContent: [name, t(label), `${day.min}–${day.max}°`, day.rain != null && `${t('chance')} ${day.rain}%`].filter(Boolean).join(' · ') })),
      ...(tip && rainy ? [el('small', { className: 'mut', textContent: t('fcTip') })] : []));
  };
  fill();
  return box;
}

// Tempat yang masih bisa diubah: semua, atau sisa rute saat perjalanan berjalan.
function openPlaces() {
  if (!S.running) return { origin: S.hotel && S.fromHotel ? S.hotel : null, places: S.places, start: 0 };
  return remaining();
}
// Terapkan daftar baru untuk bagian yang belum dijalani, lalu susun ulang jadwal.
function applyOpen(start, list) {
  if (typeof placeFixed === 'function' && list.some(p => p.fix || p.stick || p.last)) list = placeFixed(list, openPlaces().origin);
  S.places = [...S.places.slice(0, start), ...list];
  if (S.running) return replan();
  const had = S.steps.length && S.tab === 'go';
  changed();
  if (had && route().length > 1) $('make').onclick();
}
const clockNow = () => Engine.clockMin(Date.now());
function weatherBar() {
  const box = $('weather');
  const rain = S.rain || wx?.now, soon = !rain && wx?.chance >= 60;
  const sky = rain || soon ? 'rain' : wx && wx.code <= 1 ? 'sun' : 'cloud';
  const label = rain ? t('raining') : soon ? t('rainSoon') : wx ? t(wx.code <= 1 ? 'dry' : 'cloudy') : wxFailed ? t('wxFail') : '';
  const places = openPlaces().places;
  // Cukup satu baris: cuaca sekarang untuk hari ini, prakiraan untuk hari lain.
  const date = tripDate(), today = date === new Date().toLocaleDateString('en-CA', { timeZone: zone() });
  const line = today ? el('div', { className: 'row' }, el('span', { className: 'grow' }, icon(sky), [label, wx && `${wx.temp}°`, wx && `${t('chance')} ${wx.chance}%`].filter(Boolean).join(' · ')),
    wx?.now ? null : btn(t(S.rain ? 'notRain' : 'imRain'), () => { S.rain = !S.rain; save(); render(); }, { className: 'swap' }))
    : forecastLine(date, fcPlace(), false);
  // Di tab Rencana letaknya tepat di atas daftar tempat.
  const inPlan = S.tab === 'plan';
  $('planWx').replaceChildren(...(inPlan ? [line] : []));
  box.replaceChildren(...[
    typeof locationRow === 'function' ? locationRow() : null,
    inPlan ? null : line,
    places.length > 1 && typeof setOrder === 'function' ? el('div', { className: 'seg modes', role: 'group', 'aria-label': t('orderMode') },
      ...['best', 'in', 'out'].map(m => btn(t('order_' + m), () => setOrder(m), { className: (S.order || 'best') === m ? 'on' : '' }))) : null,
    el('div', { className: 'actions' }, ...[
      typeof addPlaces === 'function' ? btn(t('addPlace'), addPlaces, { className: (rain || soon) ? 'rain' : 'tint' }) : null,
      S.backup && typeof restoreOriginal === 'function' ? btn(t('undo'), restoreOriginal) : null,
      !S.running && typeof hereButton === 'function' ? hereButton() : null].filter(Boolean))].filter(Boolean));
}
document.addEventListener('visibilitychange', loadWeather);
setInterval(loadWeather, MIN);
render();
loadWeather();
