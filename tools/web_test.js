global.self = global;
require('../web/data.js'); require('../web/hours.js'); require('../web/engine.js');
const assert = require('assert');
const start = Date.parse('2026-12-27T09:00:00+08:00');
const P = (mrt, bus, walk, taxi) => ({ mrt, bus, walk, taxi });
const kinds = s => s.reduce((o, x) => (o[x.kind] = (o[x.kind] || 0) + 1, o), {});
const hotel = { name: 'Hotel', lat: 1.2900, lon: 103.8500, min: 0, note: '' };
const places = [hotel, ...CITY.sample.slice(1), hotel];
for (const [label, p] of Object.entries({ mrt: P('prefer', 'ok', 'ok', 'ok'), bus: P('ok', 'prefer', 'ok', 'avoid'), mrtBus: P('prefer', 'prefer', 'ok', 'avoid'),
  taxi: P('ok', 'ok', 'ok', 'prefer'), noTaxiNoBus: P('prefer', 'avoid', 'ok', 'avoid'), walk: P('ok', 'ok', 'prefer', 'avoid') })) {
  const s = Engine.plan(places, start, p), k = kinds(s);
  console.log(label, JSON.stringify(k), 'menit', s.reduce((n, x) => n + x.minutes, 0), 'alt', s.filter(x => x.alt).length);
  if (p.taxi === 'avoid') assert(!k.taxi, label);
  if (p.bus === 'avoid') assert(!k.bus, label);
}
const prefs = P('prefer', 'ok', 'ok', 'avoid');
const o = Engine.optimize(places, prefs, true);
assert(o[0] === hotel && o.at(-1) === hotel && o.length === places.length);
const s = Engine.plan(o, start, prefs);
const target = s.at(-1).end - 45 * 60000;
Engine.catchUp(s, -1, target);
assert.strictEqual(s.at(-1).end, target);
// Pulang-pergi: perhentian pertama harus yang lebih dekat dari titik awal dibanding perhentian terakhir.
const gap = (a, b) => Math.hypot(a.lat - b.lat, a.lon - b.lon);
assert(gap(hotel, o[1]) <= gap(o.at(-2), hotel));
// Jam buka: tidak ada tempat yang dikunjungi setelah tutup, dan berangkat ke yang dekat hotel dulu.
const inn = { name: 'Hotel', lat: 1.3048509, lon: 103.8527848, min: 0, note: '' };
const timedList = [inn, ...CITY.sample.slice(1), inn].map(p => ({ ...p, hr: HOURS[p.name] }));
const t10 = Engine.optimize(timedList, prefs, true, 600);
assert(t10.length === timedList.length && gap(inn, t10[1]) < 0.01);
const day = Engine.plan(t10, Date.parse('2026-12-27T10:00:00+08:00'), prefs);
const hm = x => new Date(x + 8 * 36e5).toISOString().slice(11, 16);
console.log(day.filter(x => x.kind === 'visit' || x.kind === 'wait').map(x => `${hm(x.start)} ${x.kind === 'wait' ? '(tunggu ' + x.minutes + ' m)' : x.title}${Engine.advice(x) ? ' [' + Engine.advice(x)[0] + ']' : ''}`).join('\n'), '\nselesai', hm(day.at(-1).end));
assert(!day.some(x => x.kind === 'visit' && /tutup/i.test(Engine.advice(x)?.[0] || '')));
// Ganti transportasi tiap ruas: jadwal tetap tersambung tanpa celah.
for (let i = 1; i < t10.length; i++) {
  const key = t10[i - 1].name + '>' + t10[i].name;
  for (const o of Engine.legOptions(t10[i - 1], t10[i], prefs)) {
    const copy = day.map(x => ({ ...x }));
    const from = Engine.swapLeg(copy, key, o.steps, copy.find(x => x.key === key).start);
    assert(from >= 0 && copy.every((x, k) => !k || x.start === copy[k - 1].end), key + ' ' + o.mode);
    assert.strictEqual(copy.filter(x => x.kind === 'visit').length, day.filter(x => x.kind === 'visit').length);
  }
}
console.log('ok');
