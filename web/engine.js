// Mesin rute, port dari Core/Sources/SGCore. Tanpa DOM, bisa diuji dengan node.
(function () {
  const C = self.CITY;
  const stations = new Map(C.stations.map(([name, lat, lon, exits]) => [name, { name, lat, lon, exits }]));
  const dist = (a, b) => Math.hypot((b.lon - a.lon) * 111320 * Math.cos(a.lat * Math.PI / 180), (b.lat - a.lat) * 111320);
  const walkM = (a, b) => Math.round(dist(a, b) * 1.3 / 10) * 10;
  const walkMin = m => Math.max(1, Math.ceil(m / 70));
  const nearExit = (s, p) => s.exits.map(([l, lat, lon]) => [l, dist({ lat, lon }, p)]).sort((a, b) => a[1] - b[1])[0]?.[0];
  const hop = (a, b) => Math.max(1.5, dist(stations.get(a), stations.get(b)) / 600 + 0.7);

  const cache = new Map();
  function route(from, to) {
    const key = from + '>' + to;
    if (cache.has(key)) return cache.get(key);
    const open = [], best = new Map();
    const id = s => s.st + '|' + s.v + '|' + s.d;
    C.services.forEach((v, i) => { if (v.stops.includes(from)) { const s = { st: from, v: i, d: 0, cost: 3, prev: null }; best.set(id(s), s); open.push(s); } });
    let end = null;
    while (open.length) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (open[i].cost < open[k].cost) k = i;
      const cur = open.splice(k, 1)[0];
      if (best.get(id(cur)) !== cur) continue;
      if (cur.st === to) { end = cur; break; }
      C.services.forEach((v, s) => {
        const i = v.stops.indexOf(cur.st);
        if (i < 0 || (cur.d === 0 && s !== cur.v)) return;
        for (const d of [1, -1]) {
          let j = i + d;
          if (v.loop) j = (j + v.stops.length) % v.stops.length;
          if (j < 0 || j >= v.stops.length) continue;
          const same = s === cur.v && (cur.d === 0 || d === cur.d);
          const n = { st: v.stops[j], v: s, d, cost: cur.cost + hop(cur.st, v.stops[j]) + (same ? 0 : 5), prev: cur };
          const old = best.get(id(n));
          if (!old || n.cost < old.cost) { best.set(id(n), n); open.push(n); }
        }
      });
    }
    let out = null;
    if (end) {
      const path = [];
      for (let p = end; p; p = p.prev) path.unshift(p);
      const rides = [];
      let start = 0;
      for (let i = 1; i < path.length; i++) {
        if (i + 1 < path.length && path[i + 1].v === path[i].v) continue;
        const seg = path.slice(start, i + 1), v = C.services[path[i].v];
        let minutes = 0;
        for (let j = 1; j < seg.length; j++) minutes += hop(seg[j - 1].st, seg[j].st);
        const a = seg[0].st, b = seg[seg.length - 1].st, d = path[i].d;
        rides.push({ v, from: a, to: b, count: seg.length - 1, minutes, next: seg[1].st,
          fromCode: v.codes[v.stops.indexOf(a)], toCode: v.codes[v.stops.indexOf(b)],
          towards: v.loop ? (d > 0 ? 'Anticlockwise (loop)' : 'Clockwise (loop)') : v.stops[d > 0 ? v.stops.length - 1 : 0] });
        start = i;
      }
      out = { rides, minutes: end.cost };
    }
    cache.set(key, out);
    return out;
  }

  function bestMRT(a, b, force) {
    const walk = walkMin(walkM(a, b));
    const near = p => [...stations.values()].sort((x, y) => dist(x, p) - dist(y, p) || (x.name < y.name ? -1 : 1)).slice(0, 4);
    let best = null, score = force ? Infinity : walk * 1.5;
    for (const s of near(a)) for (const t of near(b)) {
      if (s === t) continue;
      const r = route(s.name, t.name);
      if (!r) continue;
      const foot = walkMin(walkM(a, s)) + walkMin(walkM(t, b));
      const total = r.minutes + 3 + foot;
      if (total + foot * 0.5 < score) { score = total + foot * 0.5; best = { kind: 'mrt', from: s, to: t, rides: r.rides, minutes: total }; }
    }
    return best;
  }

  const stop = code => { const s = C.busStops[code]; return s && { code, lon: s[0], lat: s[1], name: s[2] }; };
  function directBus(a, b) {
    const near = p => { const m = new Map(); for (const code in C.busStops) { const s = stop(code); if (dist(p, s) <= 500) m.set(code, walkM(p, s) / 70); } return m; };
    const start = near(a), end = near(b), found = [];
    for (const num of Object.keys(C.busServices).sort()) for (const r of C.busServices[num]) {
      let best = null;
      r.forEach((code, i) => {
        if (!start.has(code)) return;
        let meters = 0;
        for (let j = i + 1; j < r.length; j++) {
          const p = stop(r[j - 1]), q = stop(r[j]);
          if (p && q) meters += dist(p, q);
          if (!end.has(r[j])) continue;
          const ride = meters * 1.2 / 330 + (j - i) * 0.4, total = start.get(code) + 8 + ride + end.get(r[j]);
          if (!best || total < best.total) best = { num, from: code, to: r[j], count: j - i, ride, total, towards: stop(r[r.length - 1])?.name ?? '' };
        }
      });
      if (best) found.push(best);
    }
    if (!found.length) return null;
    const top = found.reduce((x, y) => y.total < x.total ? y : x);
    return { kind: 'bus', ...top, from: stop(top.from), to: stop(top.to), minutes: top.total,
      numbers: found.filter(f => f.from === top.from && f.to === top.to).map(f => f.num) };
  }

  // prefs: { mrt, bus, walk, taxi } bernilai 'prefer' | 'ok' | 'avoid'.
  const MODES = ['mrt', 'bus', 'walk', 'taxi', 'car'];
  const drive = (a, b) => ({ kind: 'car', minutes: 4 + dist(a, b) * 1.35 / 400 });
  const picks = new Map();
  const live = () => typeof Live !== 'undefined' && !self.claude;
  function choose(a, b, prefs) {
    if (prefs.car === 'prefer' && walkMin(walkM(a, b)) > 8) return { c: drive(a, b) };
    if (live() && self.cityNow?.()) return { c: Live.estimate(a, b, prefs) };
    const key = [a.lat, a.lon, b.lat, b.lon, ...MODES.map(m => prefs[m])].join();
    if (!picks.has(key)) picks.set(key, pick(a, b, prefs));
    return picks.get(key);
  }
  function pick(a, b, prefs) {
    const walk = walkMin(walkM(a, b)), onFoot = { kind: 'walk', minutes: walk };
    // Sangat dekat: selalu jalan kaki.
    if (walk <= 8 || (walk <= 12 && prefs.walk !== 'avoid')) return { c: onFoot };
    const found = [];
    if (prefs.walk !== 'avoid' && walk <= (prefs.walk === 'prefer' ? 30 : 18)) found.push({ c: onFoot, score: walk * 1.5 });
    if (prefs.mrt !== 'avoid') { const r = bestMRT(a, b); if (r) found.push({ c: r, score: r.minutes }); }
    if (prefs.bus !== 'avoid') { const r = directBus(a, b); if (r && (r.minutes < walk || prefs.walk === 'avoid')) found.push({ c: r, score: r.minutes + 3 }); }
    // Taksi diberi penalti biaya kecuali memang dipilih.
    if (prefs.taxi !== 'avoid') { const m = 6 + dist(a, b) * 1.35 / 400; found.push({ c: { kind: 'taxi', minutes: m }, score: m + (prefs.taxi === 'prefer' ? 0 : 20) }); }
    const min = list => list.reduce((x, y) => y.score < x.score ? y : x);
    const wanted = found.filter(f => prefs[f.c.kind] === 'prefer');
    if (wanted.length) return { c: min(wanted).c };
    const names = MODES.filter(m => prefs[m] === 'prefer').map(m => ({ mrt: ['MRT', 'MRT'], bus: ['bus', 'bus'], walk: ['jalan kaki', 'walking'], taxi: ['taksi', 'taxi'], car: ['mobil', 'driving'] })[m]);
    if (found.length) return { c: min(found).c, note: names.length ? [`${names.map(n => n[0]).join('/')} tidak cocok di ruas ini`, `${names.map(n => n[1]).join('/')} does not work for this leg`] : undefined };
    return { c: onFoot, note: ['Tidak ada pilihan lain yang tersedia', 'No other option available'] };
  }

  // Satu pilihan transportasi tertentu, terlepas dari preferensi; null bila tidak tersedia.
  function option(a, b, mode) {
    if (mode === 'walk') return { kind: 'walk', minutes: walkMin(walkM(a, b)) };
    if (mode === 'car') return drive(a, b);
    if (mode === 'taxi') return { kind: 'taxi', minutes: 6 + dist(a, b) * 1.35 / 400 };
    return mode === 'mrt' ? bestMRT(a, b, true) : mode === 'bus' ? directBus(a, b) : null;
  }
  const legOptions = (a, b, prefs) => live() ? Live.options(a, b, prefs) : MODES.filter(m => (m !== 'car' || prefs.car !== 'avoid') && option(a, b, m)).map(mode => ({ mode, steps: travel(a, b, prefs, mode) }));

  // Online untuk semua kota; data bawaan Singapura hanya cadangan.
  function travel(a, b, prefs, mode) {
    return (live() && Live.travel(a, b, prefs, mode)) || localTravel(a, b, prefs, mode);
  }
  function localTravel(a, b, prefs, mode) {
    const forced = mode && option(a, b, mode);
    const { c, note } = forced ? { c: forced } : choose(a, b, prefs);
    const walk = (title, m, extra = ['', '']) => ({ kind: 'walk', mode: 'walk', m, title, detail: [`Jalan ±${m} m${extra[0]}`, `Walk ±${m} m${extra[1]}`], badge: '', color: '#5B6B7F', minutes: walkMin(m) });
    let out;
    if (c.kind === 'walk') out = [walk([`Jalan ke ${b.name}`, `Walk to ${b.name}`], walkM(a, b))];
    else if (c.kind === 'car') { const km = (dist(a, b) * 1.35 / 1000).toFixed(1); out = [{ kind: 'car', mode: 'car', m: Math.round(dist(a, b) * 1.35), title: [`Berkendara ke ${b.name}`, `Drive to ${b.name}`], detail: [`±${km} km · termasuk parkir`, `±${km} km · parking included`], badge: '', color: '#7C3AED', minutes: Math.ceil(c.minutes) }]; }
    else if (c.kind === 'taxi') out = [{ kind: 'taxi', title: [`Taksi/Grab ke ${b.name}`, `Taxi/Grab to ${b.name}`], detail: ['id', 'en'].map((l, i) => `±${(dist(a, b) * 1.35 / 1000).toFixed(1)} km · ${['tarif cek di aplikasi', 'check fare in the app'][i]}`), badge: '', color: '#2E7D32', minutes: Math.ceil(c.minutes) }];
    else if (c.kind === 'bus') out = [
      walk([`Ke halte ${c.from.name}`, `To bus stop ${c.from.name}`], walkM(a, c.from), [` · kode halte ${c.from.code}`, ` · stop code ${c.from.code}`]),
      { kind: 'bus', title: [`Bus ${c.numbers.slice(0, 3).join('/')} → turun ${c.to.name}`, `Bus ${c.numbers.slice(0, 3).join('/')} → alight at ${c.to.name}`], detail: [`Arah ${c.towards} · ${c.count} halte · turun di ${c.to.code}`, `Towards ${c.towards} · ${c.count} stops · alight at ${c.to.code}`], badge: '', color: '#00796B', minutes: Math.ceil(c.ride + 8) },
      walk([`Jalan ke ${b.name}`, `Walk to ${b.name}`], walkM(c.to, b), [` dari halte ${c.to.name}`, ` from stop ${c.to.name}`])];
    else {
      const enter = nearExit(c.from, a), exit = nearExit(c.to, b);
      out = [walk([`Ke MRT ${c.from.name}`, `To ${c.from.name} MRT`], walkM(a, c.from), enter ? [` · masuk Exit ${enter}`, ` · enter via Exit ${enter}`] : undefined)];
      c.rides.forEach((r, i) => {
        if (i) out.push({ kind: 'transfer', title: [`Transit di ${r.from}`, `Change at ${r.from}`], detail: [`Pindah ke ${r.v.lineName} Line (${r.fromCode})`, `Switch to ${r.v.lineName} Line (${r.fromCode})`], badge: r.v.line, color: r.v.color, minutes: 5 });
        out.push({ kind: 'ride', title: [`Turun di ${r.to} (${r.toCode})`, `Alight at ${r.to} (${r.toCode})`], detail: [`${r.v.lineName} arah ${r.towards} · ${r.count} stasiun · berikutnya: ${r.next}`, `${r.v.lineName} towards ${r.towards} · ${r.count} ${r.count > 1 ? 'stops' : 'stop'} · next: ${r.next}`], badge: r.v.line, color: r.v.color, minutes: Math.ceil(r.minutes + (i ? 0 : 3)) });
      });
      out.push(walk(exit ? [`Keluar Exit ${exit} → ${b.name}`, `Take Exit ${exit} → ${b.name}`] : [`Keluar ke ${b.name}`, `Exit to ${b.name}`], walkM(c.to, b), [` dari MRT ${c.to.name}`, ` from ${c.to.name} MRT`]));
    }
    if (note) out[0].alt = note;
    return out.map(s => ({ ...s, dest: { lat: b.lat, lon: b.lon } }));
  }

  const MIN = 60000;
  function schedule(steps, from, at) {
    for (let i = from, t = at; i < steps.length; i++) {
      // Langkah menunggu mengikuti jam buka, jadi ikut memendek atau memanjang.
      if (steps[i].until) steps[i].minutes = Math.max(0, Math.ceil((steps[i].until - t) / MIN));
      steps[i].start = t; t += steps[i].minutes * MIN; steps[i].end = t;
    }
  }
  const toMin = hhmm => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3);
  const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  // Jam buka dihitung dalam waktu setempat kota tujuan.
  const clockMin = ms => Math.floor(ms / MIN + (self.zoneOffset ? self.zoneOffset(ms) : 480)) % 1440;
  const waitStep = (name, open, until, dest) => ({ kind: 'wait', title: [`Tunggu ${name} buka`, `Wait for ${name} to open`], detail: [`Buka ${open}`, `Opens ${open}`], badge: '', color: '#8A6D1D', minutes: 0, until, dest });
  const opensAt = (open, ms) => ms + (toMin(open) - clockMin(ms)) * MIN;
  const bookingStep = (name, time, until, dest) => ({ ...waitStep(name, time, until, dest), title: [`Tunggu jam booking ${name}`, `Wait for your booking at ${name}`], detail: [`Booking ${time}`, `Booked for ${time}`] });
  // Peringatan jam buka untuk satu kunjungan, dihitung dari jadwal saat ini.
  function advice(s) {
    const late = s.fix ? Math.round((s.start - s.fix) / MIN) : 0;
    if (late > 1) return [`Telat ${late} menit dari jam booking ${hhmm(clockMin(s.fix))}`, `${late} minutes late for your ${hhmm(clockMin(s.fix))} booking`];
    const h = s.hr;
    if (!h) return null;
    const from = clockMin(s.start), end = from + s.minutes, mid = from + s.minutes / 2;
    if (h.close && from >= toMin(h.close)) return [`Sudah tutup saat tiba (tutup ${h.close})`, `Closed when you arrive (closes ${h.close})`];
    if (h.close && end > toMin(h.close)) return [`Tutup ${h.close}, sebelum kunjunganmu selesai (${hhmm(end)})`, `Closes ${h.close}, before your visit ends (${hhmm(end)})`];
    if (h.best && (mid < toMin(h.best[0]) || mid > toMin(h.best[1]))) return [`Waktu terbaik ${h.best[0]}–${h.best[1]}`, `Best time ${h.best[0]}–${h.best[1]}`];
    return null;
  }
  // `via` = pilihan transportasi per ruas, kuncinya "asal>tujuan".
  function plan(places, start, prefs, via) {
    const steps = [];
    let t = start;
    const add = list => { for (const s of list) { if (s.until) s.minutes = Math.max(0, Math.ceil((s.until - t) / MIN)); t += s.minutes * MIN; steps.push(s); } };
    places.forEach((p, i) => {
      if (i) {
        const key = places[i - 1].name + '>' + p.name;
        add(travel(places[i - 1], p, prefs, via?.[key]).map(s => ({ ...s, key })));
      }
      if (p.min <= 0) return;
      const h = p.hr || undefined, dest = { lat: p.lat, lon: p.lon };
      // Jam booking: tiba lebih awal berarti menunggu sampai jam itu.
      const fix = p.fix ? opensAt(p.fix, start) : null;
      if (fix && t < fix) add([bookingStep(p.name, p.fix, fix, dest)]);
      else if (h?.open && t < opensAt(h.open, start)) add([waitStep(p.name, h.open, opensAt(h.open, start), dest)]);
      add([{ kind: 'visit', title: p.name, detail: p.note || ['Waktunya menikmati', 'Enjoy your visit'], badge: '', color: '#0F9D8A', minutes: p.min, hr: h, dest, ...(fix && { fix }) }]);
    });
    schedule(steps, 0, start);
    steps.forEach(s => s.planned = s.end);
    return steps;
  }
  // Ganti transportasi satu ruas, lalu hitung ulang jam sesudahnya. `at` = jam mulai ruas itu.
  function swapLeg(steps, key, legSteps, at) {
    const from = steps.findIndex(s => s.key === key);
    if (from < 0) return from;
    let count = steps.filter(s => s.key === key).length;
    if (steps[from + count]?.kind === 'wait') count++;
    const fresh = legSteps.map(s => ({ ...s, key }));
    const visit = steps[from + count];
    const arrive = at + fresh.reduce((n, s) => n + s.minutes, 0) * MIN;
    if (visit?.fix && arrive < visit.fix) fresh.push(bookingStep(visit.title, hhmm(clockMin(visit.fix)), visit.fix, visit.dest));
    else if (visit?.hr?.open && arrive < opensAt(visit.hr.open, at)) fresh.push(waitStep(visit.title, visit.hr.open, opensAt(visit.hr.open, at), visit.dest));
    steps.splice(from, count, ...fresh);
    schedule(steps, from, at);
    fresh.forEach(s => s.planned = s.end);
    return from;
  }
  // Pangkas kunjungan setelah `index` (paling banyak separuh) agar selesai paling lambat `target`.
  function catchUp(steps, index, target) {
    const from = Math.max(index, 0);
    let late = Math.ceil((steps[steps.length - 1].end - target) / MIN);
    const visits = steps.filter((s, i) => i > index && s.kind === 'visit');
    const room = visits.reduce((n, s) => n + Math.floor(s.minutes / 2), 0);
    if (late <= 0 || !room) return;
    const ratio = Math.min(1, late / room);
    for (const s of visits) { const cut = Math.min(late, Math.ceil(Math.floor(s.minutes / 2) * ratio)); s.minutes -= cut; late -= cut; }
    schedule(steps, from, steps[from].start);
  }
  // Pulang-pergi (awal = akhir) sama jauhnya ke dua arah: mulai dari sisi yang dekat titik awal.
  function nearFirst(o, fixedEnd) {
    const a = o[0], z = o[o.length - 1];
    if (!fixedEnd || o.length < 4 || dist(a, z) > 50) return o;
    return dist(a, o[1]) > dist(o[o.length - 2], z) ? [a, ...o.slice(1, -1).reverse(), z] : o;
  }

  // Held-Karp: urutan dengan total biaya terkecil (dipakai sampai 12 tempat bergerak).
  function exact(cost, n, fixedEnd) {
    const k = (fixedEnd ? n - 1 : n) - 1; // tempat yang boleh dipindah: indeks 1..k
    const best = Array.from({ length: 1 << k }, () => Array(k).fill(Infinity));
    const prev = Array.from({ length: 1 << k }, () => Array(k).fill(-1));
    for (let i = 0; i < k; i++) best[1 << i][i] = cost[0][i + 1];
    for (let m = 1; m < 1 << k; m++) for (let i = 0; i < k; i++) {
      if (best[m][i] === Infinity) continue;
      for (let j = 0; j < k; j++) {
        if (m >> j & 1) continue;
        const v = best[m][i] + cost[i + 1][j + 1];
        if (v < best[m | 1 << j][j]) { best[m | 1 << j][j] = v; prev[m | 1 << j][j] = i; }
      }
    }
    let m = (1 << k) - 1, at = 0;
    const tail = i => best[m][i] + (fixedEnd ? cost[i + 1][n - 1] : 0);
    for (let i = 1; i < k; i++) if (tail(i) < tail(at)) at = i;
    const order = fixedEnd ? [n - 1] : [];
    while (at >= 0) { order.unshift(at + 1); const p = prev[m][at]; m ^= 1 << at; at = p; }
    return [0, ...order];
  }

  // Titik pertama tetap; bila `fixedEnd`, titik terakhir juga tetap (pulang ke hotel).
  // `startMin` diisi bila jam buka/waktu terbaik (place.hr) ikut dipertimbangkan.
  function optimize(places, prefs, fixedEnd, startMin) {
    const order = shortest(places, prefs, fixedEnd);
    if (startMin == null || !places.some(p => p.hr)) return order;
    return timed(order, places, prefs, fixedEnd, startMin);
  }
  // Skor = jarak & waktu tempuh + penalti tutup, menunggu, dan di luar waktu terbaik.
  function timed(seed, places, prefs, fixedEnd, startMin) {
    const home = places[0], last = fixedEnd ? seed.length - 1 : seed.length;
    const memo = new Map();
    const leg = (a, b) => {
      let row = memo.get(a); if (!row) memo.set(a, row = new Map());
      let v = row.get(b);
      if (v === undefined) row.set(b, v = { d: dist(a, b) / 1000, m: a === b ? 0 : choose(a, b, prefs).c.minutes });
      return v;
    };
    const score = o => {
      // Utamakan perhentian pertama yang dekat dari titik berangkat.
      let t = startMin, s = o.length > 1 ? 60 * leg(home, o[1]).d : 0;
      t += home.min || 0;
      for (let i = 1; i < o.length; i++) {
        const p = o[i], l = leg(o[i - 1], p), h = p.hr || {};
        t += l.m; s += 15 * l.d + l.m;
        if (h.open && t < toMin(h.open)) { s += toMin(h.open) - t; t = toMin(h.open); }
        if (h.close && t + p.min > toMin(h.close)) s += 600 + 2 * (t + p.min - toMin(h.close));
        if (h.best) { const mid = t + p.min / 2; s += 0.06 * Math.max(0, toMin(h.best[0]) - mid, mid - toMin(h.best[1])); }
        t += p.min || 0;
      }
      return s;
    };
    const improve = o => {
      let best = score(o);
      for (let again = true; again;) {
        again = false;
        for (let i = 1; i < last; i++) for (let j = 1; j < last; j++) {
          if (i === j) continue;
          const a = o.slice(), b = o.slice(), c = o.slice();
          if (i < j) a.splice(i, j - i + 1, ...a.slice(i, j + 1).reverse());
          b.splice(j, 0, b.splice(i, 1)[0]);
          [c[i], c[j]] = [c[j], c[i]];
          for (const x of [a, b, c]) { const v = score(x); if (v < best - 0.01) { o = x; best = v; again = true; } }
        }
      }
      return { o, best };
    };
    const mid = seed.slice(1, last), wrap = m => [seed[0], ...m, ...seed.slice(last)];
    const when = p => p.hr?.best ? toMin(p.hr.best[0]) : p.hr?.open ? toMin(p.hr.open) : 720;
    return [seed, wrap(mid.slice().reverse()), wrap(mid.slice().sort((a, b) => when(a) - when(b)))].map(improve).reduce((x, y) => y.best < x.best ? y : x).o;
  }

  function shortest(places, prefs, fixedEnd) {
    const n = places.length, last = fixedEnd ? n - 1 : n;
    if (last <= 2) return places;
    const cost = places.map(() => Array(n).fill(0));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) cost[i][j] = cost[j][i] = 15 * dist(places[i], places[j]) / 1000 + choose(places[i], places[j], prefs).c.minutes;
    const total = o => o.slice(1).reduce((s, x, i) => s + cost[o[i]][x], 0);
    if (last - 1 <= 12) return nearFirst(exact(cost, n, fixedEnd).map(i => places[i]), fixedEnd);
    let order = [0];
    const left = new Set(places.map((_, i) => i).slice(1, last));
    while (left.size) {
      const at = order[order.length - 1];
      const next = [...left].sort((a, b) => cost[at][a] - cost[at][b] || a - b)[0];
      order.push(next); left.delete(next);
    }
    if (fixedEnd) order.push(n - 1);
    for (let improved = true; improved;) {
      improved = false;
      for (let i = 1; i < last; i++) for (let j = 1; j < last; j++) {
        if (i === j) continue;
        const a = order.slice(), b = order.slice();
        if (i < j) a.splice(i, j - i + 1, ...a.slice(i, j + 1).reverse());
        b.splice(j, 0, b.splice(i, 1)[0]);
        for (const c of [a, b]) if (total(c) < total(order) - 0.01) { order = c; improved = true; }
      }
    }
    return nearFirst(order.map(i => places[i]), fixedEnd);
  }

  // Nama kawasan (stasiun MRT terdekat) berurutan, untuk memperlihatkan arah rute.
  function areas(places) {
    const near = p => [...stations.values()].reduce((x, y) => dist(y, p) < dist(x, p) ? y : x).name;
    return places.map(near).filter((n, i, a) => n !== a[i - 1]);
  }

  self.Engine = { localTravel, clockMin, areas, advice, legOptions, swapLeg, plan, schedule, catchUp, optimize, stations };
})();
