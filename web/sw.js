// Notifikasi, dan salinan offline hanya bila pengguna menyalakannya.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(list => list[0] ? list[0].focus() : clients.openWindow('./')));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Selalu coba jaringan dulu; salinan dipakai hanya saat gagal.
  e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
