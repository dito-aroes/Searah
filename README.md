# Searah: itinerary + rute searah + Live Activity (iOS 17+)

## Pasang di iPhone (perlu Mac + Xcode 15 atau lebih baru)
1. `brew install xcodegen`
2. Di folder ini: `xcodegen && open JalanSG.xcodeproj`
3. Untuk **kedua** target (JalanSG dan JalanWidgetExtension), di Signing & Capabilities pilih Team (Apple ID gratis bisa).
   Kalau bundle ID ditolak, ganti `com.example` di `project.yml` lalu jalankan `xcodegen` lagi.
4. Colok iPhone, aktifkan Developer Mode, tekan Run.

Dengan Apple ID gratis, aplikasi perlu dipasang ulang setiap 7 hari.

## Pakai
- Tab **Itinerary**: tombol + (cari, tempel daftar, minta saran, muat contoh), pilih transportasi,
  "Urutkan searah", lalu "Buat jadwal & rute". Baris pertama adalah titik awal (hotel/stasiun).
- Tab **Jalan**: "Mulai & tampilkan Live Activity". Ketuk **Lanjut** tiap selesai satu langkah;
  jam berikutnya dihitung dari jam nyata. **+10m** memperpanjang, **Kejar jadwal** memangkas durasi kunjungan.
- Setelah ganti preferensi transportasi atau urutan, buat jadwal lagi.

## Batasan
- Langkah tidak maju otomatis (belum pakai GPS). Waktu tempuh adalah perkiraan, bukan jadwal resmi.
- Bus: hanya rute langsung tanpa ganti bus; tidak tahu jam operasi atau posisi bus.
- LRT dan Sentosa Express belum masuk. Tarif taksi tidak dihitung.
- Saran tempat adalah daftar tetap di `Catalog.swift`, bukan AI.
- iOS membatasi satu Live Activity sekitar 8 jam. Buka aplikasi dan mulai lagi bila hilang.
- Koordinat tempat contoh, serta stasiun Bedok South/Xilin/Sungei Bedok, adalah perkiraan.

## Tambah kota/negara
Buat `City` baru (`Core/Sources/SGCore/City.swift`): jalur, stasiun, saran, data bus; lalu set `City.current`.

## Uji
`tools/test.sh` (perlu Swift): tes logika rute, jadwal, dan preferensi. Tampilan SwiftUI hanya bisa diuji di Xcode.

## Sumber data
- Cuaca: Open-Meteo (lokasi dibulatkan ±1 km dikirim ke layanan itu).
- Jam buka dan waktu terbaik: `web/hours.js` (dicek lewat web 27 Des 2026; yang bertanda `est` perkiraan).
- Pencarian tempat di versi web: Nominatim (© OpenStreetMap contributors). Teks yang dicari dikirim ke layanan itu.
- Pintu keluar dan kode stasiun: LTA DataMall / data.gov.sg (Singapore Open Data Licence), lewat paket `@olano/mcp-rail-sg`.
- Bus: github.com/cheeaun/sgbusdata (MIT, lihat `Data/Singapore/LICENSE-sgbusdata`).

## Versi web (web/)
Buka `web/index.html`, atau host folder `web/` di GitHub Pages. Tanpa Live Activity. Saran dan pencarian lewat Claude hanya aktif di halaman claude.ai. Data dibuat dari kode Swift; uji dengan `node tools/web_test.js`.

Bahasa: tombol ID/EN. Share: tombol "Bagikan itinerary" membuat link (di hosting sendiri) atau kode (di claude.ai); penerima menghitung rute yang sama di perangkatnya.

## Kota lain dan data online

- Rute dan jadwal keberangkatan diambil online dari [Transitous](https://transitous.org) untuk semua kota. Data MRT/bus bawaan Singapura hanya cadangan bila layanan gagal.
- Tempat populer dan restoran (termasuk tag halal) dari OpenStreetMap lewat Overpass; pencarian alamat lewat Nominatim; cuaca dan zona waktu dari Open-Meteo.
- Layanan di atas gratis dan punya batas pemakaian. Periksa kebijakannya sebelum app dibagikan ke banyak orang.
- Rute tidak disimpan untuk offline kecuali dinyalakan di Profil.
