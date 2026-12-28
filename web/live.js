// Data online untuk semua kota: rute transit (Transitous), tempat dan restoran (OpenStreetMap).
// Data bawaan Singapura hanya dipakai bila layanan online gagal.
Object.assign(TEXT, {
  loadRoute: ['Menghitung rute', 'Working out your route'], loadPlace: ['Mencari tempat', 'Finding places'], loadCity: ['Menyiapkan kota', 'Preparing the city'],
  times: ['Jadwal (bukan realtime)', 'Timetable (not live)'], checkTimes: ['Cek jadwal', 'Check times'], noTimes: ['Tidak ada keberangkatan lagi di data ini.', 'No more departures in this data.'],
  estLeg: ['perkiraan, rute online belum tersedia', 'estimate, live route not available'],
});

const Live = (() => {
  const API = 'https://api.transitous.org/api/v6/plan';
  const LEGS = 'searah-legs';
  const cache = new Map();
  try { if (S.offline) for (const [k, v] of JSON.parse(localStorage.getItem(LEGS) || '[]')) cache.set(k, v); } catch {}
  const failed = new Set();
  const persist = () => { try { S.offline ? localStorage.setItem(LEGS, JSON.stringify([...cache].slice(-150))) : localStorage.removeItem(LEGS); } catch {} };

  const km = (a, b) => Math.hypot((b.lon - a.lon) * 111.32 * Math.cos(a.lat * Math.PI / 180), (b.lat - a.lat) * 111.32);
  const walkM = (a, b) => Math.round(km(a, b) * 1300 / 10) * 10;
  const point = p => ({ lat: +(+p.lat).toFixed(5), lon: +(+p.lon).toFixed(5), name: String(p.name ?? '') });
  const RAIL = ['RAIL', 'SUBWAY', 'TRAM', 'SUBURBAN', 'REGIONAL_RAIL', 'REGIONAL_FAST_RAIL', 'LONG_DISTANCE', 'HIGHSPEED_RAIL', 'NIGHT_RAIL', 'METRO', 'FUNICULAR', 'CABLE_CAR', 'AERIAL_LIFT'];
  const keyOf = (a, b, prefs, mode) => ['r3', a.lat.toFixed(4), a.lon.toFixed(4), b.lat.toFixed(4), b.lon.toFixed(4), mode || ['mrt', 'bus', 'walk', 'taxi', 'car'].map(m => (prefs[m] || 'avoid')[0]).join('')].join();

  const walkStep = (title, m, extra = ['', '']) => ({ kind: 'walk', mode: 'walk', m, title, detail: [`Jalan ±${m} m${extra[0]}`, `Walk ±${m} m${extra[1]}`], badge: '', color: '#5B6B7F', minutes: Math.max(1, Math.ceil(m / 70)) });
  const onFoot = (a, b) => walkStep([`Jalan ke ${b.name}`, `Walk to ${b.name}`], walkM(a, b));
  const taxi = (a, b) => {
    const d = km(a, b) * 1.35;
    return { kind: 'taxi', mode: 'taxi', m: Math.round(d * 1000), title: [`Taksi ke ${b.name}`, `Taxi to ${b.name}`], detail: [`±${d.toFixed(1)} km · perkiraan`, `±${d.toFixed(1)} km · estimate`], badge: '', color: '#C2620C', minutes: Math.ceil(6 + d / 0.4) };
  };
  const car = (a, b, meters, seconds) => {
    const d = (meters ?? km(a, b) * 1350) / 1000;
    return { kind: 'car', mode: 'car', m: Math.round(d * 1000), title: [`Berkendara ke ${b.name}`, `Drive to ${b.name}`], detail: [`±${d.toFixed(1)} km · termasuk parkir`, `±${d.toFixed(1)} km · parking included`], badge: '', color: '#7C3AED', minutes: Math.ceil(4 + (seconds ? seconds / 60 : d / 0.4)) };
  };
  const drives = (a, b, prefs, mode) => mode === 'car' || (!mode && prefs.car === 'prefer' && walkM(a, b) > 700);
  // Perkiraan selagi rute online belum ada: dekat jalan kaki, jauh angkutan umum.
  function guess(a, b, prefs, mode) {
    const w = walkM(a, b), d = km(a, b);
    if (drives(a, b, prefs, mode)) return [car(a, b)];
    if (mode === 'walk' || (!mode && (w <= 700 || (prefs.walk === 'prefer' && w <= 1800)))) return [onFoot(a, b)];
    if (mode === 'taxi' || (!mode && prefs.taxi === 'prefer')) return [taxi(a, b)];
    return [{ kind: 'bus', mode: mode || 'transit', m: Math.round(d * 1300), title: [`Angkutan umum ke ${b.name}`, `Public transport to ${b.name}`], detail: [`±${(d * 1.3).toFixed(1)} km`, `±${(d * 1.3).toFixed(1)} km`], badge: '', color: '#5B6B7F', minutes: Math.ceil(8 + d * 3) }];
  }

  const exitNear = (stopName, p) => {
    if (S.city) return null;
    const s = [...Engine.stations.values()].find(x => String(stopName).toUpperCase().includes(x.name.toUpperCase()));
    return s && s.exits.map(([l, lat, lon]) => [l, km({ lat, lon }, p)]).sort((x, y) => x[1] - y[1])[0]?.[0];
  };
  // Ubah satu itinerary Transitous menjadi langkah-langkah aplikasi.
  // Data jadwal Singapura tidak menyertakan warna jalur, jadi pakai warna resmi MRT/LRT.
  const SG_ENDS = { DT: { EXPO: 'SUNGEI BEDOK' }, TE: { BAYSHORE: 'SUNGEI BEDOK' }, NE: { PUNGGOL: 'PUNGGOL COAST' } };
  const SG_LINES = { NS: '#D42E12', EW: '#009645', CG: '#009645', NE: '#9900AA', CC: '#FA9E0D', CE: '#FA9E0D', DT: '#005EC4', TE: '#9D5B25', BP: '#748477', SK: '#748477', PG: '#748477' };
  const inSG = () => !S.city || S.city.cc === 'SG';
  const lineColor = (mode, line, given) => /^[0-9a-f]{6}$/i.test(given || '') ? '#' + given : (mode === 'train' && inSG() && SG_LINES[line]) || '#2563EB';
  // Headsign seperti "TUAS LINK to PASIR RIS" menyebut seluruh jalur; yang dipakai hanya ujung arah kereta ini.
  // Data jadwal masih memakai ujung jalur lama; plang di stasiun sudah memakai yang baru.
  const terminus = (line, name) => (inSG() && SG_ENDS[line]?.[String(name || '').trim().toUpperCase()]) || name;
  const towards = l => terminus(lineOf(l), l.tripTo?.name && String(l.headsign || '').endsWith(` to ${l.tripTo.name}`) ? l.tripTo.name : l.headsign);
  // Jam berangkat jalur yang sama dari halte yang sama, dikumpulkan dari semua pilihan rute.
  const lineOf = l => l.displayName || l.routeShortName || l.routeLongName || '';
  const departures = (all, leg) => [...new Set(all.flatMap(i => i.legs || []).filter(l => l.mode === leg.mode && lineOf(l) === lineOf(leg) && l.from.name === leg.from.name).map(l => Date.parse(l.startTime)).filter(Boolean))].sort((x, y) => x - y);
  function toSteps(it, a, b, all = [it]) {
    const legs = it.legs || [], out = [];
    legs.forEach((l, i) => {
      const m = Math.round(l.distance || walkM(l.from, l.to)), minutes = Math.max(1, Math.ceil(l.duration / 60));
      if (l.mode === 'WALK') {
        if (minutes < 2 && legs.length > 1) return;
        const next = legs[i + 1], prev = legs[i - 1];
        const enter = next && exitNear(next.from.name, a), exit = !next && prev && exitNear(prev.to.name, b);
        const title = next ? [`Jalan ke ${next.from.name}`, `Walk to ${next.from.name}`] : [exit ? `Keluar Exit ${exit} → ${b.name}` : `Jalan ke ${b.name}`, exit ? `Take Exit ${exit} → ${b.name}` : `Walk to ${b.name}`];
        out.push({ ...walkStep(title, Math.round(m / 10) * 10, enter ? [` · masuk Exit ${enter}`, ` · enter via Exit ${enter}`] : ['', '']), minutes });
        return;
      }
      const mode = l.mode === 'BUS' || l.mode === 'COACH' ? 'bus' : l.mode === 'FERRY' ? 'ferry' : l.mode === 'AIRPLANE' ? 'plane' : 'train';
      const line = lineOf(l);
      const word = { bus: ['Bus', 'Bus'], ferry: ['Ferry', 'Ferry'], plane: ['Penerbangan', 'Flight'], train: ['Kereta', 'Train'] }[mode];
      const stops = (l.intermediateStops?.length || 0) + 1, track = l.from.track ? [` · peron ${l.from.track}`, ` · platform ${l.from.track}`] : ['', ''];
      const stop = l.from.stopId && { id: l.from.stopId, head: l.headsign || '', line };
      out.push({ kind: mode === 'bus' ? 'bus' : 'ride', mode, m, stop, dep: departures(all, l), badge: line.slice(0, 8), color: lineColor(mode, line, l.routeColor), minutes,
        title: [`${word[0]} ${line} → turun ${l.to.name}`, `${word[1]} ${line} → alight at ${l.to.name}`],
        detail: ['id', 'en'].map((lang, k) => [`${k ? 'From' : 'Dari'} ${l.from.name}`, towards(l) && `${k ? 'towards' : 'arah'} ${towards(l)}`, `${stops} ${k ? (stops > 1 ? 'stops' : 'stop') : 'pemberhentian'}`].filter(Boolean).join(' · ') + track[k]) });
    });
    // Waktu tunggu di halte ikut dihitung pada langkah naik pertama.
    const spare = Math.round(it.duration / 60) - out.reduce((n, s) => n + s.minutes, 0);
    const ride = out.find(s => s.mode !== 'walk');
    if (ride && spare > 0) ride.minutes += Math.min(spare, 30);
    return out.length ? out : [onFoot(a, b)];
  }

  async function driveRoute(a, b) {
    const q = new URLSearchParams({ fromPlace: `${a.lat},${a.lon}`, toPlace: `${b.lat},${b.lon}`, transitModes: '', directModes: 'CAR', maxDirectTime: '21600' });
    const res = await fetch(`${API}?${q}`);
    if (!res.ok) throw new Error('route ' + res.status);
    const hit = (await res.json()).direct?.[0];
    return car(a, b, hit?.legs?.[0]?.distance, hit?.duration);
  }
  async function ask(job, transit) {
    const q = new URLSearchParams({ fromPlace: `${job.a.lat},${job.a.lon}`, toPlace: `${job.b.lat},${job.b.lon}`, time: new Date(job.at).toISOString(), transitModes: transit.join(','), numItineraries: '6',
      // Bawaannya hanya 15 menit, sehingga stasiun yang agak jauh dianggap tidak ada.
      maxPreTransitTime: String(job.pre || 1800), maxPostTransitTime: '1800' });
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
    try {
      const res = await fetch(`${API}?${q}`, { signal: stop.signal });
      if (!res.ok) throw new Error('route ' + res.status);
      const found = (await res.json()).itineraries || [];
      // Di luar jam layanan, sumber data mengirim keberangkatan pertama besok paginya. Itu bukan pilihan.
      const soon = found.filter(i => !(Date.parse(i.startTime) - job.at > WAIT));
      soon.closed = !soon.length && found.some(i => i.legs?.some(l => l.mode !== 'WALK'));
      return soon;
    } finally { clearTimeout(timer); }
  }
  const WAIT = 45 * 60000, NO_SERVICE = ['Transum tidak beroperasi di jam ini', 'No public transport at this hour'];
  // `okAt` = jam yang dipakai saat rute ini dicek; kalau jadwal bergeser jauh, dicek ulang.
  const keep = (job, steps) => cache.set(job.key, steps.map(s => ({ ...s, okAt: job.at })));
  // Sentosa Express tidak ada di sumber data, jadi dipasang sendiri. Koordinat stasiun perkiraan; tiket S$4 dari VivoCity, gratis di dalam pulau dan saat pulang.
  const GATE = { name: 'VivoCity (Sentosa Station)', lat: 1.2646, lon: 103.8222 };
  const ISLAND = [{ name: 'Resorts World', lat: 1.2552, lon: 103.8222 }, { name: 'Imbiah', lat: 1.254, lon: 103.8176 }, { name: 'Beach', lat: 1.2512, lon: 103.819 }];
  const onSentosa = p => p.lat > 1.238 && p.lat < 1.2597 && p.lon > 103.8 && p.lon < 103.855;
  const seStop = p => [...ISLAND].sort((x, y) => km(x, p) - km(y, p))[0];
  function monorail(job) {
    const { a, b, prefs, mode, at } = job;
    if (!inSG() || (mode && mode !== 'mrt') || (!mode && prefs.mrt === 'avoid') || drives(a, b, prefs, mode) || walkM(a, b) <= 700) return null;
    if (new Date(at).getHours() < 7) return null;
    const from = onSentosa(a), to = onSentosa(b);
    if (!from && !to) return null;
    const on = from ? seStop(a) : GATE, off = to ? seStop(b) : GATE;
    return on === off ? null : { on, off, free: from };
  }
  async function viaMonorail(job, { on, off, free }) {
    const { a, b, at } = job;
    // Ruas ke dan dari stasiun monorel dicari seperti biasa, jadi dari jauh tetap bisa naik MRT dulu.
    const part = async (from, to) => {
      if (walkM(from, to) <= 700) return [onFoot(from, to)];
      const sub = { ...want(from, to, job.prefs, undefined), at };
      await fetchLeg(sub);
      return cache.get(sub.key)?.map(({ okAt, ...s }) => s) || [onFoot(from, to)];
    };
    const fare = free ? ['gratis', 'free'] : ['tiket masuk S$4', 'S$4 entry'];
    const ride = { kind: 'ride', mode: 'train', own: true, m: walkM(on, off), badge: 'SE', color: '#E4572E', minutes: 5 + Math.round(km(on, off) * 2),
      title: [`Sentosa Express → turun ${off.name}`, `Sentosa Express → alight at ${off.name}`],
      detail: ['id', 'en'].map((lang, k) => [`${k ? 'From' : 'Dari'} ${on === GATE ? (k ? 'Sentosa Station, VivoCity level 3' : 'Sentosa Station, level 3 VivoCity') : on.name}`, k ? 'every 5–8 min, 07:00–24:00' : 'tiap 5–8 menit, 07.00–24.00', fare[k]].join(' · ')) };
    keep(job, [...await part(a, on), ride, ...await part(off, b)]);
  }
  async function fetchLeg(job) {
    const { a, b, prefs, mode, at, key } = job;
    const se = monorail(job);
    if (se) return viaMonorail(job, se);
    if (drives(a, b, prefs, mode)) { cache.set(key, [await driveRoute(a, b)]); return; }
    if (mode === 'walk' || (!mode && walkM(a, b) <= 700)) { cache.set(key, [onFoot(a, b)]); return; }
    if (mode === 'taxi') { cache.set(key, [taxi(a, b)]); return; }
    const want = mode ? [mode] : ['mrt', 'bus'].filter(m => prefs[m] !== 'avoid');
    const transit = want.length === 2 ? ['TRANSIT'] : want[0] === 'mrt' ? [...RAIL, 'FERRY'] : want[0] === 'bus' ? ['BUS', 'COACH', 'FERRY'] : [];
    if (!transit.length) { cache.set(key, [prefs.taxi !== 'avoid' ? taxi(a, b) : onFoot(a, b)]); return; }
    let all = await ask(job, transit);
    let best = earliest(all);
    // Sudah lewat jam operasi: jalan kaki kalau dekat, selain itu taksi, dengan keterangan.
    if (!best && all.closed) {
      const fallback = walkM(a, b) / 70 <= 30 ? onFoot(a, b) : taxi(a, b);
      return keep(job, [{ ...fallback, alt: NO_SERVICE }]);
    }
    // Transportasi yang "diutamakan" dipakai selama tidak jauh lebih lama dan jalan kakinya masih wajar.
    const liked = !mode && ['mrt', 'bus'].filter(m => prefs[m] === 'prefer');
    if (liked && liked.length === 1) {
      const fits = list => list.filter(i => uses(i, liked[0]) && (!best || i.duration <= best.duration + 15 * 60) && walkSeconds(i) <= 25 * 60);
      let found = fits(all);
      if (!found.length && want.length === 2) {
        const extra = await ask(job, liked[0] === 'mrt' ? [...RAIL, 'FERRY'] : ['BUS', 'COACH', 'FERRY']);
        all = [...all, ...extra]; found = fits(extra);
      }
      best = earliest(found) || best;
    }
    const walk = walkM(a, b) / 70;
    // Kalau jenisnya dipilih sendiri, pakai itu walaupun jalan kaki lebih cepat.
    if (best && (mode || prefs.walk === 'avoid' || best.duration / 60 < walk || walk > 45)) keep(job, toSteps(best, a, b, all));
    else if (!mode && walk <= 30) keep(job, [onFoot(a, b)]);
    else failed.add(key);
  }
  const isBus = l => l.mode === 'BUS' || l.mode === 'COACH';
  const uses = (it, kind) => it.legs?.some(l => kind === 'bus' ? isBus(l) : RAIL.includes(l.mode)) && !it.legs.some(l => l.mode !== 'WALK' && (kind === 'bus' ? RAIL.includes(l.mode) : isBus(l)));
  const walkSeconds = it => it.legs.filter(l => l.mode === 'WALK').reduce((n, l) => n + l.duration, 0);
  const earliest = list => list.filter(i => i.legs?.some(l => l.mode !== 'WALK')).sort((x, y) => Date.parse(x.endTime) - Date.parse(y.endTime))[0];
  // Jadwal dari peron itu sendiri, mulai sekarang: jalur dan arah yang sama.
  async function fromPlatform(stop, at) {
    const res = await fetch(`https://api.transitous.org/api/v1/stoptimes?stopId=${encodeURIComponent(stop.id)}&time=${new Date(at).toISOString()}&n=60`);
    if (!res.ok) throw new Error('times ' + res.status);
    const found = ((await res.json()).stopTimes || []).filter(x => x.headsign === stop.head && [x.displayName, x.routeShortName, x.routeLongName].includes(stop.line));
    return [...new Set(found.map(x => Date.parse(x.place?.departure)).filter(Boolean))].sort((a, b) => a - b).slice(0, 12);
  }
  // Cek ulang jam berangkat mulai sekarang, tanpa mengubah jadwal. `quiet` = di belakang layar.
  async function refresh(i, quiet) {
    const step = S.steps[i], job = step.req;
    if (!quiet) loading(TEXT.loadRoute[li()]);
    step.depAt = Date.now();
    try {
      const at = Math.max(Date.now(), step.start) - 60000;
      let dep = step.stop ? await fromPlatform(step.stop, at) : [];
      if (!dep.length) {
        const all = await ask({ ...job, at }, ['TRANSIT']);
        dep = all.flatMap(it => toSteps(it, job.a, job.b, all)).find(s => String(s.title) === String(step.title))?.dep || [];
      }
      // Langkahnya mungkin sudah diganti selagi menunggu.
      const now = S.steps.find(s => s === step);
      if (now) { now.dep = dep; now.checked = true; save(); }
    } catch { if (!quiet) msg(TEXT.netFail[li()]); }
    if (!quiet) loading(null);
    render();
  }
  // Langkah yang sedang dijalani selalu memakai jadwal terbaru.
  function freshen() {
    const s = S.running ? S.steps[S.index] : null;
    if (!s?.req || !['ride', 'bus'].includes(s.kind) || window.claude || document.hidden || Date.now() - (s.depAt || 0) < 3 * 60000) return;
    refresh(S.index, true);
  }

  const want = (a, b, prefs, mode) => ({ a: point(a), b: point(b), prefs: { ...prefs }, mode, key: keyOf(point(a), point(b), prefs, mode) });
  // Dipanggil Engine: langkah untuk satu ruas. Yang belum diambil ditandai agar bisa disusulkan.
  function travel(a, b, prefs, mode) {
    const job = want(a, b, prefs, mode), found = cache.get(job.key);
    const dest = { lat: b.lat, lon: b.lon };
    if (found) return found.map(s => ({ ...s, dest, ...(!s.own && (s.dep || s.okAt) && { req: job }) }));
    // Cadangan: data bawaan Singapura.
    if (!S.city && failed.has(job.key)) return null;
    const steps = guess(job.a, job.b, prefs, mode);
    if (failed.has(job.key)) { steps[0].alt = [TEXT.estLeg[0], TEXT.estLeg[1]]; return steps.map(s => ({ ...s, dest })); }
    return steps.map(s => ({ ...s, dest, job }));
  }
  // Pilihan "MRT" harus benar-benar naik kereta, dan "Bus" benar-benar naik bus.
  function choice(a, b, prefs, mode) {
    const steps = travel(a, b, prefs, mode);
    if (mode !== 'mrt' && mode !== 'bus') return steps;
    const rides = list => list?.some(s => mode === 'bus' ? s.kind === 'bus' : s.kind === 'ride');
    // Data bawaan Singapura dipakai sebagai gambaran selama rute online belum ada atau tidak ketemu.
    const built = !S.city && (!steps || steps[0].job) ? Engine.localTravel(a, b, prefs, mode) : null;
    if (rides(built)) return built.map(s => ({ ...s, dest: { lat: b.lat, lon: b.lon }, ...(steps && { job: steps[0].job }) }));
    return steps && (steps[0].job || rides(steps)) ? steps : null;
  }
  const options = (a, b, prefs) => ['mrt', 'bus', 'walk', 'taxi', 'car'].filter(m => m !== 'car' || prefs.car !== 'avoid').map(mode => ({ mode, steps: choice(a, b, prefs, mode) })).filter(o => o.steps);
  const estimate = (a, b, prefs) => { const s = guess(a, b, prefs); return { kind: s[0].kind, minutes: s[0].minutes }; };

  // Ambil ruas yang masih perkiraan, lalu pasang ke jadwal yang sedang tampil.
  let working = false;
  async function refine() {
    if (working || window.claude) return;
    // Rute yang dicek untuk jam lain (terlambat, diundur, atau dimajukan) diambil ulang.
    const checked = new Set();
    S.steps.forEach((s, i) => {
      if (!s.key || checked.has(s.key)) return;
      checked.add(s.key);
      // Ruas yang sudah lewat atau sedang dijalani tidak diganti.
      if (S.running && i <= S.index) return;
      if (s.job || !s.req || failed.has(s.req.key)) return;
      if (s.okAt && Math.abs(Math.max(s.start, Date.now()) - s.okAt) <= WAIT) return;
      cache.delete(s.req.key); s.job = { ...s.req, quiet: true };
    });
    const jobs = new Map();
    S.steps.forEach((s, i) => { if (s.job && !(S.running && i < S.index) && !jobs.has(s.key)) jobs.set(s.key, { ...s.job, at: Math.max(s.start || Date.now(), Date.now()) }); });
    if (!jobs.size) return;
    working = true;
    let n = 0, down = false;
    for (const [legKey, job] of jobs) {
      // Pengecekan ulang berjalan di belakang tanpa menutup layar.
      n++;
      if (!job.quiet) loading(TEXT.loadRoute[li()], n, jobs.size);
      // Jam ruas ini bisa bergeser setelah ruas sebelumnya terisi: pakai jam terbarunya.
      const now = S.steps.find(s => s.key === legKey && s.job);
      if (now) job.at = Math.max(now.start || Date.now(), Date.now());
      try { if (!down && !cache.has(job.key)) await fetchLeg(job); } catch { down = true; }
      if (down) failed.add(job.key);
      const from = S.steps.findIndex(s => s.key === legKey && s.job);
      if (from < 0 || (S.running && from < S.index)) continue;
      const fresh = travel(job.a, job.b, job.prefs, job.mode);
      const steps = fresh || Engine.localTravel(job.a, job.b, job.prefs, job.mode);
      const at = Engine.swapLeg(S.steps, legKey, steps.map(({ job: _, ...s }) => s), S.steps[from].start);
      if (S.running && at === S.index) Engine.schedule(S.steps, S.index, Math.min(Date.now(), S.steps[at].start));
    }
    persist(); save();
    working = false; loading(null);
    render();
  }

  // Tempat menarik dan restoran dari OpenStreetMap.
  async function overpass(query) {
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: `[out:json][timeout:25];(${query});out center 150;` }) });
    if (!res.ok) throw new Error('places ' + res.status);
    return (await res.json()).elements.map(e => ({ tags: e.tags || {}, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon })).filter(e => e.lat && e.tags.name);
  }
  const address = tags => [[tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' '), tags['addr:city']].filter(Boolean).join(', ');
  async function sights(at) {
    const near = `(around:8000,${at.lat},${at.lon})`;
    const found = await overpass(`nwr["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"]["wikidata"]${near};nwr["leisure"~"^(park|garden)$"]["wikidata"]${near};nwr["historic"]["wikipedia"]${near};nwr["shop"="mall"]["wikidata"]${near};nwr["amenity"="marketplace"]["wikidata"]${near};`);
    const seen = new Set();
    return found.sort((a, b) => Object.keys(b.tags).length - Object.keys(a.tags).length).filter(e => !seen.has(e.tags.name) && seen.add(e.tags.name)).slice(0, 40).map(e => ({
      kinds: [e.tags.shop === 'mall' && 'shop', e.tags.amenity === 'marketplace' && 'food', /museum|gallery/.test(e.tags.tourism || '') || e.tags.historic ? 'culture' : false, e.tags.leisure && 'nature', /theme_park|zoo|aquarium/.test(e.tags.tourism || '') && 'family'].filter(Boolean),
      name: e.tags['name:en'] || e.tags.name, lat: e.lat, lon: e.lon, min: 75, note: '', addr: address(e.tags),
      io: /museum|gallery|aquarium/.test(e.tags.tourism || '') ? 'in' : /park|garden/.test(e.tags.leisure || '') || /viewpoint|zoo|theme/.test(e.tags.tourism || '') ? 'out' : 'mix',
    }));
  }
  // Tempat di sekitar posisi: wisata, mal, dan tempat makan.
  async function nearby(at) {
    const near = r => `(around:${r},${at.lat},${at.lon})`;
    const found = await overpass(`nwr["tourism"~"^(attraction|museum|gallery|viewpoint)$"]["name"]${near(1500)};nwr["shop"="mall"]["name"]${near(1500)};nwr["leisure"="park"]["name"]${near(1000)};nwr["amenity"~"^(cafe|restaurant|food_court)$"]["name"]${near(400)};`);
    return found.map(e => {
      const eat = /cafe|restaurant|food_court/.test(e.tags.amenity || '');
      return { name: e.tags['name:en'] || e.tags.name, lat: e.lat, lon: e.lon, min: eat ? 45 : 60, note: '', addr: address(e.tags), io: e.tags.leisure ? 'out' : eat || e.tags.shop || /museum|gallery/.test(e.tags.tourism || '') ? 'in' : 'mix',
        kinds: [eat && 'food', e.tags.shop && 'shop', e.tags.leisure && 'nature', /museum|gallery/.test(e.tags.tourism || '') && 'culture'].filter(Boolean) };
    });
  }
  async function food(at, halal) {
    const near = r => `(around:${r},${at.lat},${at.lon})`;
    const found = await overpass(halal ? `nwr["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["diet:halal"~"^(yes|only)$"]${near(2500)};` : `nwr["amenity"~"^(restaurant|cafe|food_court)$"]${near(600)};`);
    return found.map(e => ({ name: e.tags.name, lat: e.lat, lon: e.lon, min: 45, note: '', addr: address(e.tags), io: 'in', food: true, halal: e.tags['diet:halal'] || '', hours: e.tags.opening_hours || '', d: km(at, e) }))
      .sort((a, b) => a.d - b.d).slice(0, 12);
  }

  // Stasiun dan halte, untuk yang naik dari tempat lain daripada rencana.
  const STOPS = 'https://api.transitous.org/api/v1/';
  const tidy = name => /[a-z]/.test(name) ? name : String(name).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
  const stopOf = s => ({ name: tidy(s.name), lat: +s.lat, lon: +s.lon, bus: !!s.modes?.length && s.modes.every(m => m === 'BUS' || m === 'COACH') });
  // Peron yang namanya sama dijadikan satu, lalu diurutkan dari yang terdekat.
  const nearest = (list, at) => {
    const seen = new Set();
    return list.sort((a, b) => km(at, a) - km(at, b)).filter(s => { const k = `${s.bus}|${s.name.toLowerCase()}`; return !seen.has(k) && seen.add(k); }).slice(0, 8);
  };
  async function getJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('stops ' + res.status);
    return res.json();
  }
  async function stopsNear(at, bus) {
    const d = 0.012, found = await getJson(`${STOPS}map/stops?min=${at.lat - d},${at.lon - d}&max=${at.lat + d},${at.lon + d}`);
    return nearest(found.map(stopOf).filter(s => s.bus === bus), at);
  }
  async function findStops(text, at) {
    const found = await getJson(`${STOPS}geocode?type=STOP&place=${at.lat},${at.lon}&text=${encodeURIComponent(text)}`);
    return found.slice(0, 8).map(stopOf);
  }
  // Rute dari stasiun yang dipilih; yang benar-benar berangkat dari sana didahulukan.
  async function fromStop(stop, dest, prefs) {
    const a = point(stop), b = point(dest), job = { a, b, prefs: { ...prefs }, at: Date.now() };
    let all = await ask(job, ['TRANSIT']);
    const boards = it => { const l = it.legs?.find(x => x.mode !== 'WALK'); return l && km(a, l.from) < 0.35; };
    // Orangnya sudah di dalam stasiun: kalau saran biasa menyuruh pindah, minta lagi tanpa jalan jauh ke stasiun lain.
    if (!all.some(boards)) {
      const extra = await ask({ ...job, pre: 300 }, ['TRANSIT']);
      if (extra.some(boards)) all = extra;
    }
    const best = earliest(all.filter(boards)) || earliest(all);
    const walk = walkM(a, b) / 70;
    const steps = best && (walk > 15 || boards(best)) ? toSteps(best, a, b, all) : walk <= 30 ? [onFoot(a, b)] : null;
    return steps && steps.map(s => ({ ...s, okAt: job.at, req: { a, b, prefs: job.prefs, key: keyOf(a, b, job.prefs) } }));
  }

  function clear() { cache.clear(); failed.clear(); persist(); }
  return { freshen, stopsNear, findStops, fromStop, refresh, travel, options, estimate, refine, sights, nearby, food, clear, persist, retry: () => failed.clear(), cache };
})();

// Layar tunggu: garis rute bergerak.
function loading(text, n, total) {
  const box = $('loading');
  box.hidden = !text;
  if (text) $('loadText').textContent = total > 1 ? `${text} ${n}/${total}` : text;
}

// MRT dan bus Singapura umumnya berhenti sekitar tengah malam sampai pukul 05.30.
function nightWarning(s) {
  if (s.req || (S.city && S.city.cc !== 'SG') || !['ride', 'bus', 'transfer'].includes(s.kind)) return null;
  const clock = Engine.clockMin(s.start);
  return clock < 330 || clock >= 1425 ? ['Di jam ini transum biasanya sudah berhenti. Cek dulu, atau pilih taksi.', 'Public transport has usually stopped by now. Check first, or take a taxi.'] : null;
}

// Baris jadwal keberangkatan untuk satu langkah naik kendaraan.
function timetable(s, i) {
  if (!s.req || !['ride', 'bus'].includes(s.kind)) return null;
  // Hanya jadwal di sekitar jam langkah ini; jadwal dari rencana lama disembunyikan sampai dicek ulang.
  // Untuk langkah yang sedang dijalani, hitung dari jam sekarang.
  const from = S.running && i === S.index ? Math.max(s.start, Date.now()) : s.start;
  const next = (s.dep || []).filter(at => at >= from - 60000 && at <= from + 45 * 60000).slice(0, 4);
  return el('div', { className: 'times' }, next.length ? el('span', { textContent: `${t('times')}: ${next.map(hm).join(' · ')}` }) : s.checked ? el('span', { textContent: t('noTimes') }) : null,
    btn(t('checkTimes'), () => Live.refresh(i), { className: 'swap' }));
}

// Langkah yang tersimpan sebelum warna jalur dan arah diperbaiki ikut dibetulkan.
{
  const SG_OLD = { NS: '#D42E12', EW: '#009645', CG: '#009645', NE: '#9900AA', CC: '#FA9E0D', CE: '#FA9E0D', DT: '#005EC4', TE: '#9D5B25', BP: '#748477', SK: '#748477', PG: '#748477' };
  let fixed = false;
  for (const s of !S.city || S.city.cc === 'SG' ? S.steps || [] : []) {
    if (s.kind !== 'ride' || s.color !== '#2563EB' || !SG_OLD[s.badge]) continue;
    s.color = SG_OLD[s.badge];
    s.detail = s.detail?.map(d => d.replace(/(arah|towards) [^·]+? to ([^·]+?)( ·|$)/, '$1 $2$3').replace('· 1 stops', '· 1 stop'));
    fixed = true;
  }
  if (fixed) { save(); setTimeout(render); }
}
// Arah di langkah yang sudah tersimpan ikut diganti ke ujung jalur yang baru.
{
  const ENDS = { DT: ['EXPO', 'SUNGEI BEDOK'], TE: ['BAYSHORE', 'SUNGEI BEDOK'], NE: ['PUNGGOL', 'PUNGGOL COAST'] };
  let changed = false;
  for (const s of !S.city || S.city.cc === 'SG' ? [S, ...(S.trip?.days || [])].flatMap(d => d.steps || []) : []) {
    const end = s.kind === 'ride' && ENDS[s.badge];
    if (!end) continue;
    const old = new RegExp(`(arah|towards) ${end[0]}(?= ·|$)`, 'i');
    s.detail = s.detail?.map(d => { if (!old.test(d)) return d; changed = true; return d.replace(old, `$1 ${end[1]}`); });
  }
  if (changed) { save(); setTimeout(render); }
}
