// Jam buka [buka, tutup] dan waktu terbaik [dari, sampai]. Dicek lewat web pada 27 Des 2026,
// kecuali yang bertanda est (perkiraan). Jam bisa berubah, apalagi musim libur.
self.HOURS = {
  'Gardens by the Bay': { open: '05:00', close: '23:59', best: ['17:30', '20:45'], tip: ['Kubah 09:00–21:00. Light show 19:45 & 20:45 (27 Des ada tambahan 19:10 & 21:35).', 'Domes 09:00–21:00. Light show 19:45 & 20:45 (extra 19:10 & 21:35 on 27 Dec).'] },
  'Marina Barrage': { best: ['17:00', '19:30'], tip: ['Atap hijau buka 24 jam; paling enak sore menjelang sunset.', 'Green roof open 24 h; best late afternoon for sunset.'] },
  'Fort Canning Tree Tunnel': { best: ['08:00', '10:00'], tip: ['Taman 24 jam. Datang pagi; siang antrean foto bisa 30–90 menit atau lebih.', 'Park open 24 h. Go early; later the photo queue can be 30–90 min or more.'] },
  'Queic by Olivia': { open: '10:00', close: '19:00', tip: ['Jumat–Sabtu sampai 20:00.', 'Until 20:00 Fri–Sat.'] },
  'Takashimaya / Beyond The Vines': { open: '10:00', close: '21:30' },
  'Tokyo Milk Cheese Factory (Paragon)': { open: '11:00', close: '21:00', tip: ['Sumber berbeda-beda soal jamnya.', 'Sources disagree on hours.'] },
  'Kampong Glam (Masjid Sultan)': { best: ['10:00', '16:00'], tip: ['Masuk masjid biasanya 10:00–12:00 & 14:00–16:00, Jumat tutup untuk turis. Info hari Minggu berbeda-beda.', 'Mosque visits usually 10:00–12:00 & 14:00–16:00, closed to tourists Fri. Sources differ on Sundays.'] },
  'Haji Lane': { open: '11:00', close: '22:00', best: ['14:00', '20:00'], est: true },
  'Chinatown': { open: '10:00', close: '22:00', est: true },
  'Ann Siang Hill': { best: ['16:00', '21:00'], est: true },
  'Old Hill Street Police Station': { best: ['08:00', '18:30'], est: true, tip: ['Foto dari luar; jendelanya paling bagus saat terang.', 'Photograph from outside, best in daylight.'] },
};

// Penanda 'in' (indoor), 'out' (outdoor), 'mix' (sebagian beratap).
self.INDOOR_OUTDOOR = {
  'Gardens by the Bay': 'mix', 'Marina Barrage': 'out', 'Fort Canning Tree Tunnel': 'out', 'Queic by Olivia': 'in',
  'Takashimaya / Beyond The Vines': 'in', 'Tokyo Milk Cheese Factory (Paragon)': 'in', 'Kampong Glam (Masjid Sultan)': 'mix',
  'Haji Lane': 'out', 'Chinatown': 'out', 'Ann Siang Hill': 'out', 'Old Hill Street Police Station': 'out', 'Merlion Park': 'out',
  'Little India': 'out', 'National Gallery': 'in', 'Jewel Changi': 'in', 'Bugis Street': 'in', 'Singapore Botanic Gardens': 'out',
  'Southern Ridges (Henderson Waves)': 'out', 'MRT Bayfront (mulai)': 'in',
};
// Ide tempat indoor saat hujan. Koordinat dan jam perkiraan.
self.RAINY = [
  ['National Gallery', 1.2903, 103.8515, '10:00', '19:00'], ['National Museum of Singapore', 1.2966, 103.8485, '10:00', '19:00'],
  ['ArtScience Museum', 1.2863, 103.8593, '10:00', '19:00'], ['The Shoppes at Marina Bay Sands', 1.2840, 103.8590, '10:30', '22:00'],
  ['Bugis Junction', 1.2993, 103.8555, '10:00', '22:00'], ['VivoCity', 1.2644, 103.8222, '10:00', '22:00'],
];
for (const [name, , , open, close] of self.RAINY) { self.INDOOR_OUTDOOR[name] = 'in'; self.HOURS[name] ||= { open, close, est: true }; }
