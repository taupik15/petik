# Petik Website v3.13.0

Website statis Petik untuk GitHub Pages. Versi ini dipasangkan dengan Petik Universal API v1.25.0.

## Perubahan v3.13.0

- Mempertahankan pemilih Video/Audio setelah inspeksi dan ketika pengguna berpindah mode.
- Memastikan aksi Audio untuk satu video memakai endpoint unduhan tunggal, sedangkan media jamak tetap menggunakan Carousel.
- Memperbaiki ketahanan siklus unduhan berulang dan cache request.
- Menjaga preview TikTok yang menggunakan stream video-only.
- Memakai kembali Carousel, preview tunggal, serta pengaturan format/kualitas media yang tersedia.

## Deployment melalui iPhone

1. Unduh ZIP Website v3.13.0.
2. Buka repository `taupik15/petik` di GitHub melalui Safari.
3. Unggah **isi ZIP** ke root repository, bukan ZIP sebagai satu file. Ganti berkas lama dengan berkas versi baru.
4. Pastikan `index.html` merujuk ke `assets/petik-app-v3_13.js`.
5. Tunggu GitHub Pages selesai menerbitkan pembaruan, lalu buka situs dan lakukan refresh penuh/cache-bypass pada Safari bila masih menampilkan aset lama.
6. Backend tidak perlu diubah untuk perubahan frontend saja, tetapi paket pendamping API v1.25.0 diperlukan untuk seluruh resolver Pinterest/Reddit dan fitur backend pada rilis ini.

## API yang digunakan

- YouTube: `https://petik-universal-api-i3u5.onrender.com`
- Platform sosial lainnya: `https://petik-universal-api-masx.onrender.com`

Arsitektur dua service dan variabel `PETIK_ROLE` tetap dipertahankan. Setelah API v1.25.0 diunggah ke repository backend yang sama, verifikasi `/health` pada kedua service: versi `1.25.0`, role masing-masing `youtube` dan `social`.

## Batas verifikasi

Syntax JavaScript dan kontrak kode diperiksa secara lokal. Pengujian di Safari iPhone, GitHub Pages live, dan ekstraksi langsung dari akun/server X, TikTok, Reddit, serta Pinterest tetap harus diverifikasi setelah deployment. Reddit dapat membatasi akses anonim dari alamat IP server; Petik tidak meminta cookie atau login pengguna.
