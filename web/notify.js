// Pengingat: pop-up + notifikasi selama app terbuka, dan file Kalender untuk saat HP terkunci.
Object.assign(TEXT, {
  soonT: ['Waktu hampir habis', 'Time is almost up'], upT: ['Waktunya berangkat', 'Time to go'],
  minLeft: ['menit lagi di', 'min left at'], timeAt: ['Waktu habis di', 'Time is up at'],
  nextRoute: ['Selanjutnya', 'Next'], lastStop: ['Ini perhentian terakhir.', 'This is your last stop.'], ok: ['Oke', 'OK'],
  cal: ['Pengingat ke Kalender', 'Add reminders to Calendar'], goTo: ['berangkat ke', 'leave for'],
  calHint: ['Pengingat Kalender tetap bunyi saat HP terkunci, 10 menit sebelum berangkat. Kalau jadwal berubah, pengingatnya tidak ikut berubah.', 'Calendar reminders ring even when locked, 10 minutes before you leave. They do not follow later schedule changes.'],
});

const canNotify = () => 'Notification' in window && 'serviceWorker' in navigator && location.protocol.startsWith('http') && !window.claude;
function askNotify() {
  if (!canNotify()) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  if (Notification.permission === 'default') Notification.requestPermission();
}
async function systemNotify(title, body) {
  if (!canNotify() || Notification.permission !== 'granted') return;
  try { (await navigator.serviceWorker.ready).showNotification(title, { body, icon: 'icon-192.png', tag: 'searah' }); } catch { /* pop-up tetap tampil */ }
}

// Langkah perjalanan setelah `i` sampai tempat berikutnya.
function legAfter(i) {
  const steps = [];
  for (const s of S.steps.slice(i + 1)) {
    if (s.kind === 'visit') return { steps, to: tx(s.title) };
    steps.push(s);
  }
  return { steps, to: steps.length ? tx(steps.at(-1).title) : '' };
}

function popup(title, lead, steps) {
  const d = $('d-alert');
  d.replaceChildren(el('div', { className: 'sheet-head' }, el('h2', { textContent: title })),
    el('p', { textContent: lead }),
    steps.length ? el('h3', { textContent: t('nextRoute') }) : el('p', { className: 'mut', textContent: t('lastStop') }),
    ...steps.map(s => el('div', { className: 'leg' }, iconBadge(s), el('div', {}, el('b', { textContent: tx(s.title) }), el('div', { className: 'mut', textContent: `${tx(s.detail)} · ${mins(s.minutes)}` })))),
    btn(t('ok'), () => d.close(), { className: 'pri' }));
  if (!d.open) d.showModal();
  navigator.vibrate?.(200);
}

// Dipanggil tiap detik: peringatkan 10 menit sebelum kunjungan selesai, lalu saat habis.
function remind() {
  if (!S.running) return;
  const s = S.steps[S.index];
  if (!s || s.kind !== 'visit') return;
  const left = s.end - Date.now(), early = Math.min(10, s.minutes / 2) * MIN;
  const level = left <= 0 ? 2 : left <= early ? 1 : 0;
  if (level <= (s.warned || 0)) { if (!level && s.warned) { s.warned = 0; save(); } return; }
  s.warned = level; save();
  const leg = legAfter(S.index), name = tx(s.title);
  const title = t(level === 2 ? 'upT' : 'soonT');
  const lead = level === 2 ? `${t('timeAt')} ${name}.` : `${Math.ceil(left / MIN)} ${t('minLeft')} ${name}.`;
  popup(title, lead, leg.steps);
  systemNotify(title, [lead, ...leg.steps.map(x => `${tx(x.title)} (${tx(x.detail)})`)].join('\n'));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

// Satu acara per perjalanan antar tempat, dengan alarm 10 menit sebelumnya.
function calendar() {
  const stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const esc = v => String(v).replace(/\\/g, '\\\\').replace(/[;,]/g, '\\$&').replace(/\n/g, '\\n');
  const fold = line => Array.from(line).reduce((o, c, i) => o + (i && i % 60 === 0 ? '\r\n ' : '') + c, '');
  const events = [];
  S.steps.forEach((s, i) => {
    const prev = S.steps[i - 1];
    if (s.kind === 'visit' || s.kind === 'wait' || (prev && prev.kind !== 'visit')) return;
    const leg = legAfter(i - 1), travel = leg.steps.filter(x => x.kind !== 'wait');
    events.push('BEGIN:VEVENT', `UID:searah-${stamp(S.steps[0].start).slice(0, 8)}-${events.filter(x => x === 'BEGIN:VEVENT').length}@searah`,
      `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(s.start)}`, `DTEND:${stamp(travel.at(-1).end)}`,
      `SUMMARY:${esc(`Searah: ${t('goTo')} ${leg.to}`)}`,
      `DESCRIPTION:${esc(travel.map(x => `${hm(x.start)} ${tx(x.title)} - ${tx(x.detail)}`).join('\n'))}`,
      'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${t('goTo')} ${leg.to}: ${tx(travel[0].title)}`)}`, 'END:VALARM', 'END:VEVENT');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Searah//ID', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
function calendarBox() {
  if (window.claude) return '';
  return el('div', {}, btn(t('cal'), () => {
    const a = el('a', { href: URL.createObjectURL(new Blob([calendar()], { type: 'text/calendar' })), download: 'searah.ics' });
    document.body.append(a); a.click(); a.remove();
  }), el('p', { className: 'mut', textContent: t('calHint'), style: 'font-size:12px;margin:8px 0 0' }));
}
render();
