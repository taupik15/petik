# Petik Website v3.14.0

Website statis Petik untuk GitHub Pages. Rilis ini dipasangkan dengan Petik Universal API v1.27.0.

## Perubahan v3.14.0

- Tombol **X** di sebelah Tempel mengosongkan kolom tautan dengan satu sentuhan.
- SoundCloud, Spotify, dan Apple Music tetap dikenali melalui kolom tautan, tetapi sengaja tidak ditampilkan di daftar chip platform.
- Spotify menggunakan metadata oEmbed dan pemutar resmi Spotify; Apple Music menggunakan metadata katalog publik serta preview resmi jika tersedia.
- Petik tidak menawarkan unduhan file lagu penuh dari katalog Spotify atau Apple Music. Pencocokan lagu ke file penuh dari sumber ketiga belum diterapkan karena belum ada penyedia audio yang tervalidasi legal dan konsisten. Tombol unduh hanya muncul saat sumber benar-benar menyediakan media yang dapat diunduh.
- Perbaikan Pinterest menginstruksikan browser menerima file sebagai attachment, bukan menampilkan foto sebagai halaman gambar.
- Fallback pemeriksaan tetap mengikuti urutan API kustom pengguna (jika diatur) → API Petik sesuai platform → Cobalt 1 → Cobalt 2. Cobalt hanya digunakan jika server menyatakan platform tersebut didukung.
- Reddit mendapat fallback HTML publik `old.reddit.com` secara terbatas saat domain utama mengembalikan status blokir/gangguan tertentu. Ini tidak melewati login, CAPTCHA, atau pembatasan akses.

## Deployment melalui iPhone

1. Unduh ZIP Website v3.14.0.
2. Buka repository `taupik15/petik` di GitHub melalui Safari.
3. Unggah **isi ZIP** ke root repository yang digunakan GitHub Pages, bukan ZIP sebagai satu file. Ganti aset lama dengan aset rilis baru.
4. Pastikan `index.html` merujuk ke `assets/petik-app-v3_14.js`.
5. Setelah GitHub Pages selesai menerbitkan perubahan, buka situs dan lakukan refresh penuh/cache-bypass bila aset lama masih muncul.

## API yang digunakan

- YouTube: `https://petik-universal-api-i3u5.onrender.com`
- Platform sosial dan layanan lainnya: `https://petik-universal-api-masx.onrender.com`

Arsitektur dua service tidak berubah. Untuk rilis backend, unggah isi ZIP API v1.27.0 ke repository backend yang sama dan branch yang dipakai kedua service Render. Pertahankan `PETIK_ROLE=youtube` pada service YouTube dan `PETIK_ROLE=social` pada service sosial.

## Batas verifikasi

Tes otomatis API dan pemeriksaan sintaks dijalankan secara lokal. Pengujian live pada Render, GitHub Pages, Safari iPhone, dan ekstraksi akun/tautan eksternal belum dilakukan. Reddit masih best-effort karena akses anonim dapat dibatasi oleh Reddit. Perilaku unduhan Pinterest di browser iPhone tetap perlu dikonfirmasi setelah API baru dideploy.
