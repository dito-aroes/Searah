// Notifikasi saat app tertutup (Web Push). HP mengirim jadwal pengingat ke server milik sendiri
// (server/searah-push.gs), dan server itu yang membunyikannya tepat waktu.
const PUSH_URL = '';
Object.assign(TEXT, {
  pushT: ['Notifikasi saat app tertutup', 'Notifications when closed'],
  pushHint: ['Server pengingatmu mengirim notifikasi walaupun HP terkunci. Yang dikirim ke server: jam, nama tempat, dan petunjuk rute.', 'Your reminder server sends notifications even when the phone is locked. It receives times, place names and directions.'],
  pushUrl: ['Tempel alamat server (…/exec)', 'Paste the server address (…/exec)'], pushOn: ['Aktifkan', 'Turn on'], pushOff: ['Matikan', 'Turn off'],
  pushActive: ['Aktif di HP ini.', 'On for this phone.'], pushTest: ['Kirim tes (1–2 menit)', 'Send a test (1–2 minutes)'],
  pushSent: ['Terkirim ke server. Tutup Searah dan tunggu.', 'Sent to the server. Close Searah and wait.'],
  pushBad: ['Alamat server tidak menjawab. Cek lagi.', 'The server address did not answer. Check it.'],
  pushDenied: ['Izin notifikasi ditolak. Buka Pengaturan iPhone > Notifikasi > Searah.', 'Notifications are blocked. Open iPhone Settings > Notifications > Searah.'],
  pushNone: ['Buka Searah dari ikon di layar utama untuk memakai ini.', 'Open Searah from its Home Screen icon to use this.'],
  pushTestBody: ['Notifikasi Searah sudah jalan.', 'Searah notifications are working.'],
});

const pushSupported = () => canNotify() && 'PushManager' in window;
const validPushUrl = u => /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u);
const keyBytes = b64 => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)), c => c.charCodeAt(0));

// Pengingat yang tersisa: 10 menit sebelum tiap kunjungan selesai, dan saat waktunya berangkat.
function pushItems() {
  if (!S.running) return [];
  const items = [];
  S.steps.forEach((s, i) => {
    if (i < S.index || s.kind !== 'visit') return;
    const early = Math.min(10, s.minutes / 2), next = legAfter(i).steps.filter(x => x.kind !== 'wait')[0], name = tx(s.title);
    const then = next ? `${tx(next.title)} (${tx(next.detail)})` : t('lastStop');
    items.push({ at: s.end - early * MIN, title: t('soonT'), body: `${Math.ceil(early)} ${t('minLeft')} ${name}. ${then}` },
      { at: s.end, title: t('upT'), body: `${t('timeAt')} ${name}. ${then}` });
  });
  return items.map(x => ({ ...x, at: Math.round(x.at / 1000) * 1000 }));
}

async function postPush(items) {
  const res = await fetch(S.push.url, { method: 'POST', keepalive: true, body: JSON.stringify({ sub: S.push.sub, items: items.filter(x => x.at > Date.now()).slice(0, 16) }) });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error);
}

// Kirim ulang hanya bila jadwalnya berubah (bukan karena waktu berjalan).
let pushTimer = null, pushDirty = false, pushRetryAt = 0;
function pushSync() {
  if (!S.push || pushDirty || Date.now() < pushRetryAt) return;
  const sig = JSON.stringify(pushItems());
  if (sig === (S.push.sig || '[]')) return;
  pushDirty = true; pushTimer = setTimeout(flushPush, 2000);
}
async function flushPush() {
  clearTimeout(pushTimer);
  if (!pushDirty || !S.push) return;
  pushDirty = false;
  const items = pushItems(), sig = JSON.stringify(items), before = S.push.sig;
  S.push.sig = sig; save();
  try { await postPush(items); } catch { if (S.push) { S.push.sig = before; save(); } pushRetryAt = Date.now() + 30000; }
}
setInterval(pushSync, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pushSync(); flushPush(); } });

async function pushSheet() {
  const note = el('p', { className: 'mut', role: 'status' }), area = el('div');
  const draw = () => {
    if (!pushSupported()) return area.replaceChildren(el('p', { className: 'warn', textContent: t('pushNone') }));
    if (S.push) {
      return area.replaceChildren(el('p', { textContent: t('pushActive') }),
        btn(t('pushTest'), async () => {
          // Tes memakai jadwal satu butir; jadwal perjalanan dikirim ulang setelahnya.
          try { await postPush([{ at: Date.now() + 5000, title: 'Searah', body: t('pushTestBody') }]); note.textContent = t('pushSent'); pushRetryAt = Date.now() + 150000; S.push.sig = ''; save(); }
          catch { note.textContent = t('pushBad'); }
        }, { className: 'pri wide' }),
        btn(t('pushOff'), async () => {
          try { await postPush([]); } catch { /* langganan di HP tetap dicabut */ }
          try { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe(); } catch {}
          delete S.push; save(); note.textContent = ''; draw();
        }, { className: 'wide danger' }));
    }
    const input = el('input', { type: 'url', placeholder: t('pushUrl'), value: PUSH_URL, hidden: !!PUSH_URL, autocomplete: 'off' });
    let key = null, asked = '';
    // Kunci diambil lebih dulu: iPhone hanya mau meminta izin langsung dari ketukan tombol.
    const fetchKey = async () => {
      const url = input.value.trim();
      if (!validPushUrl(url) || url === asked) return;
      asked = url; key = null;
      try { key = (await (await fetch(url)).json()).publicKey || null; note.textContent = ''; } catch { asked = ''; }
      if (!key) note.textContent = t('pushBad');
    };
    input.oninput = fetchKey;
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
    area.replaceChildren(input, btn(t('pushOn'), async () => {
      if (!key) { asked = ''; await fetchKey(); if (!key) { note.textContent = t('pushBad'); return; } }
      try {
        if (await Notification.requestPermission() !== 'granted') { note.textContent = t('pushDenied'); return; }
        const reg = await navigator.serviceWorker.ready;
        await (await reg.pushManager.getSubscription())?.unsubscribe();
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
        S.push = { url: input.value.trim(), sub: sub.toJSON(), sig: '' }; save(); note.textContent = ''; draw();
      } catch { note.textContent = t('pushNone'); }
    }, { className: 'pri wide' }));
    fetchKey();
  };
  sheetBox(t('pushT'), back(), el('p', { className: 'mut', textContent: t('pushHint') }), area, note);
  draw();
}
