// Kewarganegaraan dan kedutaan, minat, tempat favorit.
Object.assign(TEXT, {
  nat: ['Kewarganegaraan', 'Nationality'], natPick: ['Pilih kewarganegaraan', 'Choose your nationality'], likes: ['Minat (untuk saran tempat)', 'Interests (for suggestions)'],
  lShop: ['Belanja', 'Shopping'], lNature: ['Alam', 'Nature'], lCulture: ['Budaya & sejarah', 'Culture & history'], lFood: ['Kuliner', 'Food'], lFamily: ['Wahana & keluarga', 'Rides & family'], lPop: ['Paling terkenal', 'Famous sights'],
  embassy: ['Kedutaan negaramu', 'Your embassy'], needNat: ['Isi kewarganegaraan di Profil untuk melihat kontak kedutaanmu.', 'Set your nationality in Profile to see your embassy.'],
  homeCountry: ['Kamu sedang di negaramu sendiri.', 'You are in your own country.'], emLoading: ['Mencari kedutaan…', 'Looking up the embassy…'],
  emNone: ['Data kedutaan tidak ketemu. Cari lewat tautan di bawah.', 'No embassy data found. Use the search link below.'],
  emNote: ['Cek ulang di situs resmi; nomor bisa berubah.', 'Confirm on the official site; numbers can change.'], emSearch: ['Cari di Google', 'Search on Google'],
  emHot: ['Darurat 24 jam', '24-hour emergency'], emPhone: ['Telepon', 'Phone'], emMail: ['Email', 'Email'], emWeb: ['Situs resmi', 'Official site'],
  fav: ['Jadikan favorit', 'Add to favourites'], unfav: ['Hapus favorit', 'Remove favourite'], quick: ['Pintasan', 'Shortcuts'], restStop: ['mampir', 'stop'], forYou: ['Sesuai minatmu', 'For you'],
});

const LIKES = [['pop', 'lPop'], ['shop', 'lShop'], ['nature', 'lNature'], ['culture', 'lCulture'], ['food', 'lFood'], ['family', 'lFamily']];
// Jenis tempat ditebak dari namanya; tempat dari peta juga membawa jenisnya sendiri.
const KIND_WORDS = {
  shop: /shoppes|orchard|\bion\b|mall|junction|vivocity|haji lane|takashimaya|paragon|jewel|bugis|chinatown|little india|market|vines|galeries/i,
  nature: /garden|park|barrage|zoo|safari|ridges|hill|beach|canning|forest|reservoir|botanic|jardin/i,
  culture: /museum|gallery|temple|mosque|masjid|church|cathedral|heritage|police station|glam|little india|chinatown|ann siang|fort|palace|basilica|notre|louvre|orsay|sacre|arc de/i,
  food: /food|hawker|pa sat|maxwell|cheesecake|olivia|tokyo milk|cafe|market/i,
  family: /universal|zoo|safari|aquarium|theme|science|jewel|disney/i,
};
const likesOf = (p, famous) => (S.likes || []).filter(k => k === 'pop' ? famous : p.kinds?.includes(k) || KIND_WORDS[k]?.test(p.name));

// Tempat favorit.
const favKey = p => String(p.name).toLowerCase();
const isFav = p => (S.favs || []).some(f => favKey(f) === favKey(p));
function toggleFav(p) {
  const { name, lat, lon, addr, min, io, open, close } = p;
  const had = isFav(p);
  S.favs = had ? S.favs.filter(f => favKey(f) !== favKey(p)) : [...(S.favs || []), { name, lat, lon, addr, min: min || 45, io, open, close }].slice(-60);
  // Favorit yang kamu hapus tidak ditambahkan otomatis lagi.
  S.unfav = had ? [...(S.unfav || []), favKey(p)].slice(-60) : (S.unfav || []).filter(k => k !== favKey(p));
  save();
}
const favButton = (p, after) => btn(t(isFav(p) ? 'unfav' : 'fav'), () => { toggleFav(p); after(); }, { className: 'swap' + (isFav(p) ? ' sel' : '') });

// Hotel dan tempat yang sudah dibooking otomatis jadi favorit.
function autoFavs() {
  const hotel = S.hotel && { name: S.hotel.name, lat: S.hotel.lat, lon: S.hotel.lon, addr: S.hotel.addr, min: 30, io: 'in' };
  for (const p of [hotel, ...S.places.filter(x => x.fix)]) if (p && !isFav(p) && !(S.unfav || []).includes(favKey(p))) toggleFav(p);
}

// Pintasan di "Tambah tempat": hotel dan favorit di sekitar kota yang sedang dikunjungi.
function quickRow(pick) {
  autoFavs();
  const here = S.city || { lat: 1.29, lon: 103.85 };
  const items = [];
  if (S.hotel && kmBetween(S.hotel, here) < 100) items.push({ name: `${S.hotel.name} (${t('restStop')})`, label: S.hotel.name, lat: S.hotel.lat, lon: S.hotel.lon, addr: S.hotel.addr, min: 30, io: 'in', note: '', hotel: true });
  items.push(...(S.favs || []).filter(f => kmBetween(f, here) < 100 && !(S.hotel && favKey(f) === favKey(S.hotel))).map(f => ({ note: '', ...f, label: f.name })));
  if (!items.length) return null;
  return el('div', {}, el('p', { className: 'mut quickTitle', textContent: t('quick') }), el('div', { className: 'quick' }, ...items.map(({ label, hotel, ...p }) => {
    const b = btn(label, () => pick(p), { className: 'swap' + (hotel ? '' : ' sel'), disabled: S.places.some(x => String(x.name) === p.name) });
    if (hotel) b.prepend(icon('hotel'));
    return b;
  })));
}

// Bagian profil.
function profileExtra() {
  const select = el('select', { 'aria-label': t('nat'), onchange: e => { S.nat = e.target.value; save(); } }, el('option', { value: '', textContent: t('natPick') }),
    ...ISO.map(cc => [cc, regionName(cc)]).sort((a, b) => a[1].localeCompare(b[1])).map(([cc, name]) => el('option', { value: cc, textContent: name })));
  select.value = S.nat || '';
  const chips = el('div', { className: 'quick' }, ...LIKES.map(([k, label]) => btn(t(label), e => {
    S.likes = (S.likes || []).includes(k) ? S.likes.filter(x => x !== k) : [...(S.likes || []), k];
    save(); e.target.classList.toggle('sel', S.likes.includes(k));
  }, { className: 'swap' + ((S.likes || []).includes(k) ? ' sel' : '') })));
  return el('div', {}, el('h3', { textContent: t('nat') }), select, el('h3', { textContent: t('likes') }), chips);
}

// Kedutaan. Yang sudah dicek manual ditulis di sini; selain itu dicari di OpenStreetMap.
const EMBASSIES = {
  'ID-SG': [{ name: ['KBRI Singapura', 'Embassy of Indonesia in Singapore'], addr: '7 Chatsworth Road, Singapore 249761', phone: '+65 6737 7422', hot: '+65 9648 0017', email: 'singapura.kbri@kemlu.go.id', web: 'https://kemlu.go.id/singapore' }],
};
const enName = cc => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc); } catch { return cc; } };
async function findEmbassy(nat, cc) {
  const key = `${nat}-${cc}`;
  if (EMBASSIES[key]) return EMBASSIES[key];
  if ((S.embassy ||= {})[key]) return S.embassy[key];
  const mine = enName(nat), there = enName(cc);
  let found = [];
  for (const q of [`embassy of ${mine}, ${there}`, `${mine} embassy, ${there}`]) {
    const hits = await osm(`search?limit=5&extratags=1&accept-language=en&q=${encodeURIComponent(q)}`);
    found = hits.filter(h => h.type === 'diplomatic' || h.type === 'embassy').filter(h => h.address?.country_code?.toUpperCase() === cc
      && (h.extratags?.country ? h.extratags.country === nat : String(h.name).toLowerCase().includes(mine.toLowerCase()))).slice(0, 2).map(h => {
      const x = h.extratags || {};
      return { name: h.name || `${mine} embassy`, addr: osmAddress(h), phone: x.phone || x['contact:phone'] || '', email: x.email || x['contact:email'] || '', web: x.website || x['contact:website'] || '' };
    });
    if (found.length) break;
  }
  S.embassy[key] = found; save();
  return found;
}
function embassyCard(e) {
  const phone = String(e.phone || '').split(';')[0].trim(), number = v => v.replace(/[^\d+]/g, '');
  const row = (label, text, href) => text ? el('div', { className: 'line' }, el('span', { textContent: t(label) }), href ? el('a', { className: 'contact', href, target: '_blank', rel: 'noopener', textContent: text }) : el('b', { textContent: text })) : null;
  return el('div', { className: 'embassy' }, el('b', { textContent: tx(e.name) }), el('p', { className: 'mut', textContent: e.addr }),
    ...[row('emHot', e.hot, e.hot && `tel:${number(e.hot)}`), row('emPhone', phone, phone && `tel:${number(phone)}`),
      row('emMail', e.email, /^[^\s@<>"?&]+@[^\s@<>"?&]+$/.test(e.email || '') ? `mailto:${e.email}` : null),
      row('emWeb', e.web && e.web.replace(/^https?:\/\/(www\.)?/, '').slice(0, 34), /^https?:\/\//.test(e.web || '') ? e.web : null)].filter(Boolean));
}
function embassySection() {
  const box = el('div'), cc = CC(), nat = S.nat;
  const wrap = el('div', {}, el('h3', { textContent: t('embassy') }), box);
  const note = key => el('p', { className: 'mut', textContent: t(key) });
  if (!nat) box.append(note('needNat'));
  else if (nat === cc) box.append(note('homeCountry'));
  else {
    const link = el('a', { className: 'swap link', target: '_blank', rel: 'noopener', textContent: t('emSearch'), href: `https://www.google.com/search?q=${encodeURIComponent(`${enName(nat)} embassy in ${enName(cc)} official`)}` });
    box.append(note('emLoading'), link);
    findEmbassy(nat, cc).then(list => box.replaceChildren(...(list.length ? [...list.map(embassyCard), note('emNote')] : [note('emNone')]), link))
      .catch(() => box.replaceChildren(note('netFail'), link));
  }
  return wrap;
}
