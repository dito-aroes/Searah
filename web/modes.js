// Pilihan transportasi lain untuk satu ruas perjalanan.
Object.assign(TEXT, {
  swap: ['⇄ Ganti transportasi', '⇄ Change transport'], swapT: ['Naik apa?', 'How to get there?'], auto: ['Otomatis (saran app)', 'Automatic (app suggestion)'],
  mWalk: ['🚶 Jalan kaki', '🚶 Walk'], mMrt: ['🚇 MRT', '🚇 MRT'], mBus: ['🚌 Bus', '🚌 Bus'], mTaxi: ['🚕 Taksi/Grab', '🚕 Taxi/Grab'],
  minutesShort: ['menit', 'min'], route: ['🗺️ Rute di Google Maps', '🗺️ Route on Google Maps'],
});

// Tempat asal dan tujuan sebuah ruas, dari kunci "asal>tujuan".
function legEnds(key) {
  const r = route().map(withHours);
  for (let i = 1; i < r.length; i++) if (r[i - 1].name + '>' + r[i].name === key) return [r[i - 1], r[i]];
  return null;
}
// Rute satu ruas di Google Maps, dari tempat asal ke tujuan, sesuai jenis transportasinya.
function legMap(i) {
  const key = S.steps[i]?.key, ends = key && legEnds(key);
  if (!ends) return null;
  const kinds = S.steps.filter(s => s.key === key).map(s => s.kind);
  const travel = kinds.includes('taxi') ? 'driving' : kinds.some(k => k === 'ride' || k === 'bus') ? 'transit' : 'walking';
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
render();
