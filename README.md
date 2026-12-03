# Jam Masjid Digital (Android APK)

Aplikasi Display Jam Masjid Digital lengkap dengan tampilan wallpaper berganti, jadwal sholat otomatis (PrayTimes.js), hitung mundur menuju adzan, layar adzan, hitung mundur iqomah + suara beep, layar sholat, mode khutbah Jum'at, slide hadits/informasi, dan running text.

## Fitur Utama
- **Tampilan Asli Display-Masjid**: Layout jam besar, tanggal, jadwal sholat 5 waktu, slide hadits/pengumuman, logo masjid, dan running text berjalan.
- **Pengaturan Offline di Aplikasi**: Ketuk ikon roda gigi (`⚙`) di pojok kanan atas untuk mengubah nama masjid, lokasi, koordinat latitude/longitude, koreksi menit waktu sholat, durasi iqomah, running text, dan tes tampilan/suara tanpa memerlukan server PHP.
- **Build APK Otomatis Tanpa Secret**: Workflow `.github/workflows/build-apk.yml` otomatis membuat keystore tanda tangan, memasang ikon dari `icon.png`, mengatur layar landscape, dan menghasilkan `Jam-Masjid-Digital.apk`.
