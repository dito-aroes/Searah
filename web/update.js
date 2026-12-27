// Beri tahu bila ada versi baru. Naikkan angka di sini, di version.txt, dan ?v= di index.html setiap rilis.
const VERSION = '3';
Object.assign(TEXT, { newVersion: ['🔄 Ada versi baru, ketuk untuk memuat ulang', '🔄 New version, tap to reload'] });
async function checkVersion() {
  if (window.claude || document.hidden || !location.protocol.startsWith('http')) return;
  try {
    const latest = (await (await fetch('version.txt?' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (!/^\d+$/.test(latest) || latest === VERSION) return;
    const b = $('update');
    b.textContent = t('newVersion');
    b.hidden = false;
    b.onclick = async () => {
      try { await fetch('./', { cache: 'reload' }); } catch { /* tetap muat ulang */ }
      location.replace('./?v=' + latest);
    };
  } catch { /* offline */ }
}
document.addEventListener('visibilitychange', checkVersion);
setInterval(checkVersion, 5 * MIN);
checkVersion();
