# Petik Website v3.12.1

Website static, responsif untuk iPhone, yang memakai dua backend Petik:
- YouTube: `https://petik-universal-api-i3u5.onrender.com`
- Selain YouTube: `https://petik-universal-api-masx.onrender.com`

Kedua URL routing tersebut tidak berubah. Pengaturan role Render juga tidak berubah: API YouTube memakai `PETIK_ROLE=youtube` dan Universal API sosial memakai `PETIK_ROLE=social`.

## Aturan media

- Satu foto: preview foto + Simpan Foto.
- Satu video: preview video + Simpan Video; unduhan video mempertahankan audio sumber jika tersedia.
- Satu audio: preview audio + Simpan Audio.
- Dua atau lebih media apa pun: semua item ditampilkan dan diunduh melalui Carousel. Ini berlaku untuk beberapa foto, beberapa video, beberapa audio, dan kombinasi ketiganya.
- Audio yang melekat pada video tidak ditampilkan sebagai item audio terpisah.

Menu unduhan tunggal dan Carousel menggunakan pengaturan format/kualitas yang disediakan API. Opsi yang ditampilkan tetap dibatasi pada kemampuan extractor/sumber. Konversi menggunakan FFmpeg backend; stream fallback eksternal tetap tidak menjanjikan konversi Petik.

## Unduhan browser

Unduhan tunggal dan ZIP diserahkan sebagai URL berkas ke browser. Untuk beberapa file tanpa ZIP, website menyediakan tautan per item agar Safari/Chrome mobile tidak memblokir unduhan otomatis berulang.

## Deployment

Unggah isi ZIP website v3.12.1 ke root repository `taupik15/petik` melalui GitHub. Jangan unggah ZIP sebagai satu file. Pasangkan dengan Petik Universal API v1.24.1 pada repository `taupik15/petik-universal-api`. Kedua service Render tetap memakai repo/branch yang sama dengan role masing-masing.

Paket ini belum mengubah GitHub Pages atau deployment Render. Setelah deployment manual, periksa `/health` pada kedua API dan tes minimal satu tautan per platform, termasuk media tunggal, Carousel campuran, dan video dengan suara.


## Revisi v3.12.1 — Mode Video/Audio
Pemilih Video/Audio tetap tampil setelah pemeriksaan untuk video tunggal maupun Carousel yang memiliki video/audio. Mode Audio pada satu video menggunakan item yang sudah diekstrak jika tersedia; jika tidak, pemrosesan unduhan langsung yt-dlp digunakan. Untuk Carousel, Mode Audio melewati foto, mengekstrak trek suara dari setiap video, dan menyertakan audio mandiri. Mode Video mengunduh foto dan video serta melewati audio mandiri. Video hasil unduhan Mode Video tetap mempertahankan suara sumber.
