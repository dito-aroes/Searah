// Booking yang akan terlewat: pilih tetap sesuai rencana, berangkat lebih awal, atau persingkat kunjungan sebelumnya.
Object.assign(TEXT, {
  lateTitle: ['Kamu akan telat ke booking', 'You will be late for your booking'], leaveLine: ['Kalau berangkat jam', 'If you leave at'], arriveLine: ['baru sampai', 'you arrive at'], lateBy: ['telat', 'late by'],
  leaveEarly: ['Berangkat jam', 'Leave at'], onTimeEnd: ['supaya tepat waktu', 'to make it'], leaveNowBtn: ['Berangkat sekarang juga', 'Leave right now'], shorten: ['Persingkat kunjungan sebelumnya', 'Shorten the visits before it'],
  stillLate: ['masih telat', 'still late by'], keepTime: ['Tetap sesuai jadwal', 'Keep my times'], tooLate: ['Waktunya sudah tidak cukup. Pertimbangkan ubah jam booking.', 'There is not enough time left. Consider changing your booking.'],
});

// Kunjungan ber-booking pertama yang belum dijalani dan akan terlewat.
function lateBooking() {
  const k = S.steps.findIndex((s, i) => s.fix && (!S.running || i > S.index) && s.start - s.fix > MIN);
  if (k < 0) return null;
  const s = S.steps[k];
  return { k, step: s, late: Math.ceil((s.start - s.fix) / MIN), key: `${s.title}|${s.fix}` };
}
// Jam berangkat (belum jalan) yang membuat sampai 5 menit sebelum booking; dicoba dulu karena jam buka bisa membuat tetap telat.
function earlierStart({ step, late }) {
  let from = S.steps[0].start;
  for (let n = 0, over = late + 5; n < 3; n++) {
    from = Math.floor((from - over * MIN) / (5 * MIN)) * 5 * MIN;
    const visit = Engine.plan(route().map(withHours), from, S.prefs, S.via).find(s => s.fix && String(s.title) === String(step.title));
    if (!visit) return null;
    over = Math.ceil((visit.start - visit.fix) / MIN);
    if (over <= 0) return from;
  }
  return null;
}
// Menit yang bisa dipangkas dari kunjungan sebelum booking: paling banyak separuh, dan tidak di bawah yang sudah dijalani.
function cuttable(k) {
  return S.steps.map((s, i) => {
    if (s.kind !== 'visit' || i >= k || (S.running && i < S.index)) return null;
    const used = S.running && i === S.index ? Math.max(0, Math.ceil((Date.now() - s.start) / MIN)) : 0;
    const room = Math.min(Math.floor(s.minutes / 2), s.minutes - used - 5);
    return room > 0 ? { i, room } : null;
  }).filter(Boolean);
}
function shortenFor({ late }, list) {
  let left = late;
  const total = list.reduce((n, v) => n + v.room, 0);
  for (const { i, room } of list) {
    const cut = Math.min(left, room, Math.ceil(late * room / total));
    left -= cut;
    const step = S.steps[i];
    step.minutes -= cut;
    const at = S.places.findIndex(p => String(p.name) === String(step.title));
    if (at >= 0) S.places[at] = { ...S.places[at], min: step.minutes };
  }
  const from = S.running ? S.index : 0;
  Engine.schedule(S.steps, from, S.steps[from].start);
  save(); render();
}
function lateCard() {
  const hit = S.steps.length && lateBooking();
  if (!hit || S.lateOk === hit.key) return null;
  const { k, step, late } = hit, leave = S.running ? Math.max(Date.now(), S.steps[S.index].end) : S.steps[0].start;
  const early = !S.running && earlierStart(hit);
  const list = cuttable(k), room = list.reduce((n, v) => n + v.room, 0);
  const buttons = [];
  if (early && early >= Date.now() - MIN) buttons.push(btn(`${t('leaveEarly')} ${hm(early)} ${t('onTimeEnd')}`, () => { S.start = hm(early); $('make').onclick(); }, { className: 'pri' }));
  else if (early && S.steps[0].start - Date.now() > 5 * MIN) {
    const over = late - Math.floor((S.steps[0].start - Date.now()) / MIN);
    buttons.push(btn(over > 0 ? `${t('leaveNowBtn')} (${t('stillLate')} ${mins(over)})` : t('leaveNowBtn'), () => { S.start = hm(Date.now()); $('make').onclick(); }, { className: 'pri' }));
  }
  if (room > 0) buttons.push(btn(room >= late ? t('shorten') : `${t('shorten')} (${t('stillLate')} ${mins(late - room)})`, () => shortenFor(hit, list), { className: buttons.length ? 'swap tint' : 'pri' }));
  return el('div', { className: 'card latecard' }, el('b', { textContent: `${t('lateTitle')} ${tx(step.title)} (${hm(step.fix)})` }),
    el('p', { textContent: `${t('leaveLine')} ${hm(leave)}, ${t('arriveLine')} ${hm(step.start)} · ${t('lateBy')} ${mins(late)}` }),
    buttons.length ? null : el('p', { className: 'mut', textContent: t('tooLate') }),
    el('div', { className: 'incomingActions' }, ...buttons, btn(`${t('keepTime')} (${hm(leave)})`, () => { S.lateOk = hit.key; save(); render(); }, { className: 'swap' })));
}
if (S.steps.length) render();
