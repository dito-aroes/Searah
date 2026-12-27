// Selesai jalan: konfirmasi, perayaan, lalu tanya mau bikin jadwal baru atau tidak.
Object.assign(TEXT, {
  finishQ: ['Selesaikan perjalanan?', 'End this trip?'], finishNote: ['Jadwal ini ditutup dan disimpan ke Milestones.', 'This schedule is closed and saved to your Milestones.'],
  finishYes: ['Ya, selesai', 'Yes, end it'], finishNo: ['Belum', 'Not yet'], finished: ['Perjalanan selesai!', 'Trip complete!'],
  wellDone: ['Keren, hari ini seru.', 'Nicely done, what a day.'], newQ: ['Mau bikin jadwal baru?', 'Plan a new one?'],
  newYes: ['Buat jadwal baru', 'Plan a new trip'], newLater: ['Nanti saja', 'Maybe later'], nextDay: ['Lanjut ke hari', 'Go to day'], seeRecap: ['Lihat ringkasan', 'View summary'],
});

function askFinish() {
  const d = $('d-alert');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: t('finishQ') })), el('p', { textContent: t('finishNote') }),
    el('div', { className: 'incomingActions' }, btn(t('finishYes'), () => { d.close(); finishTrip(); }, { className: 'pri' }), btn(t('finishNo'), () => d.close())));
  if (!d.open) d.showModal();
}

function finishTrip() {
  const s = S.steps[S.index];
  if (s?.kind === 'visit' && typeof record === 'function') record(s);
  const from = S.tripStart || S.steps[0]?.start || Date.now(), before = S.history?.[0];
  S.tripStart = from; S.running = false;
  endTrip(false);
  const sum = S.history?.[0] !== before ? S.history[0] : { start: from, end: Date.now(), city: S.city?.name || 'Singapore', m: {}, places: [] };
  S.finished = { ...sum, day: S.trip?.day || 0 };
  // Jadwalnya ditutup, supaya tidak muncul lagi sebagai "Mulai perjalanan".
  S.steps = []; S.index = 0; delete S.backup; delete S.here; S.tab = 'go';
  save(); render(); scrollTo(0, 0);
  celebrate(S.finished);
}

function newPlan() {
  S.places = []; S.steps = []; S.via = {}; S.index = 0; delete S.backup; delete S.finished; S.tab = 'plan';
  if (!S.trip?.days.some((d, i) => i !== S.trip.day && d.places?.length)) delete S.trip;
  save(); if ($('d-mode').open) $('d-mode').close(); render(); scrollTo(0, 0);
  onboarding();
}

const finishStats = sum => el('div', { className: 'stats' }, tile(fmtDur(Math.max(1, Math.round((sum.end - sum.start) / 60000))), t('duration')),
  tile(kmText(total(sum.m)), t('distance2')), tile(String(sum.places.length), t('placesN')));

function celebrate(sum) {
  document.querySelectorAll('dialog[open]').forEach(x => x.close());
  const d = $('d-mode'), canvas = el('canvas', { className: 'confetti', 'aria-hidden': 'true' });
  const ring = el('div', { className: 'donemark' });
  ring.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><path d="M36 62l17 17 32-35"/></svg>';
  const day = S.trip && S.trip.day < S.trip.days.length - 1 ? S.trip.day + 1 : 0;
  d.replaceChildren(canvas, ring, el('h2', { className: 'donetitle', textContent: t('finished') }), el('p', { className: 'mut center', textContent: `${t('wellDone')} ${sum.city} · ${fmtDate(sum.start)}` }),
    finishStats(sum),
    el('div', { className: 'donelist' }, ...sum.places.map((name, i) => el('span', { textContent: name, style: `animation-delay:${0.6 + i * 0.08}s` }))),
    el('h3', { className: 'center', textContent: t('newQ') }),
    el('div', { className: 'incomingActions' }, btn(t('newYes'), newPlan, { className: 'pri' }),
      day ? btn(`${t('nextDay')} ${day + 1}`, () => { delete S.finished; d.close(); openDay(day); }) : null,
      btn(t('newLater'), () => d.close()), btn(t('seeAll'), () => showMiles(), { className: 'ghost' })));
  d.classList.add('full'); d.showModal(); d.scrollTop = 0;
  navigator.vibrate?.([80, 60, 160]);
  confetti(canvas);
}

function confetti(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const w = canvas.width = innerWidth, h = canvas.height = innerHeight, g = canvas.getContext('2d');
  const colors = ['#f2bd3d', '#2cc3ad', '#4f94ff', '#ff6b81', '#b98bff', '#ffffff'];
  // Tiga ledakan dari bawah dan tengah, lalu potongannya melayang turun.
  const bits = [[0.2, 0.75, 0], [0.8, 0.7, 250], [0.5, 0.45, 600]].flatMap(([x, y, delay]) => Array.from({ length: 70 }, () => {
    const angle = Math.random() * Math.PI * 2, speed = 3 + Math.random() * 9;
    return { x: w * x, y: h * y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 6, size: 5 + Math.random() * 6, spin: Math.random() * 6, color: colors[Math.floor(Math.random() * colors.length)], delay };
  }));
  const began = performance.now();
  const frame = now => {
    const age = now - began;
    g.clearRect(0, 0, w, h);
    if (age > 4200 || !canvas.isConnected) return;
    g.globalAlpha = Math.min(1, (4200 - age) / 900);
    for (const b of bits) {
      if (age < b.delay) continue;
      b.vy += 0.18; b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy; b.spin += 0.15;
      g.save(); g.translate(b.x, b.y); g.rotate(b.spin); g.fillStyle = b.color;
      g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2 * Math.abs(Math.cos(b.spin)) + 1); g.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Kartu di tab Jalan setelah selesai.
function finishedCard() {
  const day = S.trip && S.trip.day < S.trip.days.length - 1 ? S.trip.day + 1 : 0;
  return el('div', {}, el('div', { className: 'mut', textContent: fmtDate(S.finished.start) }), el('div', { className: 'big', textContent: t('finished') }), finishStats(S.finished),
    el('div', { className: 'incomingActions' }, day ? btn(`${t('nextDay')} ${day + 1}`, () => openDay(day), { className: 'pri' }) : null, btn(t('newYes'), newPlan, { className: day ? '' : 'pri' }), btn(t('seeRecap'), () => celebrate(S.finished))));
}
const showFinished = () => !!S.finished && !S.steps.length && S.finished.day === (S.trip?.day || 0);
render();
