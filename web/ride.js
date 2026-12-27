// Panduan cara naik transum: pembayaran, langkah naik, dan aturan. Diisi per negara setelah dicek.
Object.assign(TEXT, {
  ride: ['Cara naik transum', 'How to ride'], payWith: ['Bisa bayar pakai', 'Ways to pay'], howTo: ['Cara naik', 'Step by step'], rules: ['Aturan penting', 'Rules to know'],
  rideNone: ['Panduan negara ini belum ada. Sementara, ikuti petunjuk di stasiun atau halte dan cek situs operator setempat.', 'No guide for this country yet. Follow the signs at stations and stops, and check the local operator’s site.'],
  rideNote: ['Disusun 27 Des 2026, sebagian dari sumber tidak resmi. Tarif dan aturan bisa berubah.', 'Compiled 27 Dec 2026, partly from unofficial sources. Fares and rules can change.'],
  yes: ['Bisa', 'Yes'], no: ['Tidak', 'No'], partly: ['Bus saja', 'Buses only'], official: ['Situs resmi', 'Official site'],
});

const RIDE = {
  SG: {
    site: 'https://simplygo.com.sg',
    pay: [
      ['Visa / Mastercard contactless', 'yes', ['Termasuk di Apple Pay atau Google Pay. Kartu luar negeri kena biaya S$0.60 per hari pakai, di luar biaya dari bankmu.', 'Including via Apple Pay or Google Pay. Foreign cards pay a S$0.60 fee per day of use, plus any bank charges.']],
      ['American Express', 'yes', ['Pastikan transaksi luar negeri aktif.', 'Make sure overseas transactions are enabled.']],
      [['Kartu EZ-Link / NETS FlashPay', 'EZ-Link / NETS FlashPay card'], 'yes', ['EZ-Link S$10, isinya S$5. Dijual di stasiun MRT dan minimarket.', 'EZ-Link costs S$10 with S$5 credit. Sold at MRT stations and convenience stores.']],
      ['Singapore Tourist Pass', 'yes', ['Bebas naik: S$17 (1 hari), S$24 (2), S$29 (3). Baru untung kalau naik lebih dari 5 kali sehari.', 'Unlimited rides: S$17 (1 day), S$24 (2), S$29 (3). Worth it only above about 5 rides a day.']],
      [['Uang tunai', 'Cash'], 'partly', ['Di bus harus uang pas, tidak ada kembalian. Gerbang MRT tidak menerima tunai.', 'On buses pay the exact fare; no change is given. MRT gates do not take cash.']],
      [['QR (GoPay, GrabPay, dll.)', 'QR wallets'], 'no', ['Tidak bisa dipakai di gerbang atau bus.', 'Not accepted at gates or on buses.']],
    ],
    how: [
      ['MRT / LRT', [['Tap kartu atau HP di gerbang masuk.', 'Tap your card or phone at the entry gate.'], ['Ikuti warna jalur dan nama stasiun ujung arah tujuanmu.', 'Follow the line colour and the end station in your direction.'], ['Berdiri di belakang garis, dahulukan penumpang turun.', 'Wait behind the line and let riders off first.'], ['Tap lagi di gerbang keluar dengan kartu atau HP yang sama.', 'Tap out with the same card or phone.']]],
      ['Bus', [['Lambaikan tangan supaya bus berhenti.', 'Put your hand out to stop the bus.'], ['Naik dari pintu depan, tap di dekat sopir.', 'Board at the front and tap by the driver.'], ['Tekan bel sebelum haltemu.', 'Press the bell before your stop.'], ['Turun dari pintu belakang dan tap lagi. Lupa tap bisa kena tarif lebih mahal.', 'Leave by the rear door and tap out. Forgetting can cost you more.']]],
      [['Taksi / Grab', 'Taxi / Grab'], [['Pesan lewat app Grab, atau tunggu di pangkalan taksi.', 'Book in the Grab app, or wait at a taxi stand.'], ['Jam sibuk dan tengah malam ada biaya tambahan.', 'Peak-hour and late-night surcharges apply.']]],
    ],
    rules: [['Dilarang makan dan minum di MRT dan bus, termasuk air putih. Denda sampai S$500.', 'No eating or drinking on trains and buses, including water. Fines up to S$500.'], ['Jangan putar audio keras atau menaruh kaki di kursi.', 'No loud audio and no feet on seats.'], ['Durian tidak boleh dibawa naik MRT.', 'Durians are not allowed on the MRT.'], ['Beri kursi prioritas untuk yang membutuhkan.', 'Give up priority seats to those who need them.']],
  },
};

function showRide() {
  const cc = CC(), guide = RIDE[cc];
  if (!guide) return sheetBox(`${t('ride')}: ${regionName(cc)}`, back(), el('p', { className: 'mut', textContent: t('rideNone') }));
  sheetBox(`${t('ride')}: ${regionName(cc)}`, back(),
    el('h3', { textContent: t('payWith') }),
    ...guide.pay.map(([name, can, note]) => el('div', { className: 'payrow' }, el('div', {}, el('b', { textContent: tx(name) }), el('small', { textContent: tx(note) })), el('span', { className: `can ${can}`, textContent: t(can) }))),
    el('h3', { textContent: t('howTo') }),
    ...guide.how.map(([name, steps]) => el('div', { className: 'howto' }, el('b', { textContent: tx(name) }), el('ol', {}, ...steps.map(s => el('li', { textContent: tx(s) }))))),
    el('h3', { textContent: t('rules') }), el('ul', { className: 'howto' }, ...guide.rules.map(r => el('li', { textContent: tx(r) }))),
    el('a', { className: 'swap link', href: guide.site, target: '_blank', rel: 'noopener', textContent: t('official') }),
    el('p', { className: 'mut', textContent: t('rideNote') }));
}
