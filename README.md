# Perpustakaan STT Cipasung

Katalog publik dan reservasi buku kampus Sekolah Tinggi Teknologi Cipasung. Proyek mengikuti tahap analisis Bab I–II, perancangan Bab III, implementasi, pengujian Bab IV dan pemeliharaan. [Catatan desain](docs/DESIGN.md) menjelaskan keputusan yang melengkapi laporan. [Hasil uji](docs/TESTING.md) memuat bukti dan batas pengukuran.

## Demo lokal

Gunakan Node.js 24, npm 11, PostgreSQL 18 dengan utilitas server dan koneksi internet saat instalasi. Jalankan perintah dari folder yang berisi file ini. Di PowerShell, gunakan `npm.cmd` jika eksekusi skrip npm.ps1 dibatasi.

```sh
npm ci
npm run setup
npm run build
npm start
```

Buka [localhost:5173](http://localhost:5173). Gunakan alamat persis ini karena pemeriksaan Origin. `npm start` melayani hasil build dan REST API dalam satu proses. Tekan Ctrl+C untuk menghentikan aplikasi. Sesudah menyalakan ulang komputer jalankan `npm run setup` lalu `npm start`. Build ulang bila sumber frontend berubah.

Setup mencari `initdb` dan `pg_ctl` di PATH atau D:/Program Files/Postgresql/bin. Untuk instalasi berbeda, atur misalnya `$env:PG_BIN="C:\Program Files\PostgreSQL\18\bin"` sebelum setup. Gunakan akun Windows biasa yang sama untuk membuat dan menjalankan klaster. Setup menyimpan database terpisah di `.local/pgdata`, hanya mendengarkan 127.0.0.1 port 15432. Pengaturan dan sandi acak dibuat sekali di `backend/.env`. Simpan file ini. Jangan memasukkannya ke Git. `npm run stop-db` menghentikan klaster ini. Hentikan proses aplikasi dan pemantauan lebih dulu.

Setelah dependensi terpasang, perintah ringkas `npm run demo` menggabungkan setup, build dan start. Untuk pengujian gunakan `npm run lint`, `npm test` dan `npm run e2e` setelah build. Pemantauan 24 jam dapat dijalankan dengan `npm run monitor`. Rincian hasil dan prasyarat ada di [TESTING.md](docs/TESTING.md).

### Daftar dan ganti kata sandi

Tekan **Daftar** di beranda atau halaman masuk. Pendaftaran mahasiswa hanya membutuhkan NIM baru tepat enam angka dan kata sandi yang tidak kosong. Angka nol di awal dipertahankan. Batas teknis bcrypt adalah 72 byte. Pendaftaran langsung membuka sesi dan akan melanjutkan pemesanan bila dimulai dari halaman buku.

Di **Profil Saya**, tekan ikon pensil untuk mengganti nama yang tampil pada tiket. **Ganti kata sandi** meminta sandi lama dan sandi baru. Perangkat ini tetap masuk, sedangkan sesi lain berakhir. Pendaftaran umum hanya membuat akun mahasiswa. Petugas menggunakan NIP. Nomor akun demo lama tetap dapat dipakai.

Simulasi tidak memeriksa kepemilikan NIM terhadap data akademik. Sebelum digunakan dengan data mahasiswa sungguhan, hubungkan verifikasi identitas kampus dan tetapkan kebijakan sandi bersama pengelola.

### Akun demo

| Peran | NIM atau NIP |
|---|---|
| Mahasiswa | 20260001, 20260002, 20260003 |
| Pustakawan | 900001 |

Keempat akun bawaan menggunakan nilai `DEMO_PASSWORD` lokal. Untuk menampilkan hanya sandi demo di PowerShell, jalankan `Get-Content backend/.env | Select-String '^DEMO_PASSWORD='`. Instalasi baru memiliki sandi berbeda. Seeder hanya bekerja pada basis data kosong dengan NODE_ENV selain production. Mengubah variabel sesudah seed tidak mengubah sandi yang telah di-hash.

### Pengembangan dan database mandiri

Untuk menggunakan PostgreSQL sendiri, buat database khusus beserta pengguna yang dapat menjalankan migrasi. Salin `backend/.env.example` ke `backend/.env` sebelum pertama kali menjalankan aplikasi. Isi DATABASE_URL dan DEMO_PASSWORD untuk demo. Jangan jalankan setup otomatis pada konfigurasi mandiri.

```sh
npm ci
npm run generate -w backend
npm run migrate
npm run seed
npm run dev
```

Vite pada localhost:5173 meneruskan /api ke Express pada 127.0.0.1:4000. Untuk terminal terpisah jalankan `npm run dev -w backend` dan `npm run dev -w frontend`. Hindari menjalankan dev dan start bersamaan. `npm run migrate` menjalankan Prisma migrate deploy. Setelah perubahan skema pengembang dapat membuat migrasi baru dengan `npx prisma migrate dev --name nama_perubahan` di backend pada database pengembangan.

### Konfigurasi

| Variabel | Fungsi |
|---|---|
| DATABASE_URL | URL PostgreSQL dengan skema postgresql, pengguna, sandi yang di-encode, host, port dan nama database |
| WEB_ORIGIN | Origin web tanpa garis miring akhir, misalnya http://localhost:5173 |
| WEB_PORT | Port host Docker di 127.0.0.1, default 5173. Pilih port kosong sebelum deploy dan samakan dengan upstream Nginx. Port web internal container tetap 5173. |
| HOST, PORT | Default API 127.0.0.1 dan 4000. Start terpadu memakai 5173 bila PORT tidak ditetapkan oleh shell |
| NODE_ENV | production mengaktifkan cookie Secure dan menolak seed |
| TRUST_PROXY | 1 hanya jika ada satu proxy tepercaya yang mengganti header IP klien |
| DEMO_PASSWORD | Khusus seed simulasi, minimal 10 karakter dan maksimal 72 byte |
| VITE_API_URL, API_PROXY | Opsi frontend/.env, default /api dan http://127.0.0.1:4000. Gunakan proxy satu origin untuk cookie |
| PG_BIN | Lokasi alat PostgreSQL lokal bila tidak ada di PATH |

## Panduan presentasi

1. Buka beranda tanpa login. Cari **Sistem Basis Data**. Data awal menunjukkan rak IF-03 dan 1 dari 3 eksemplar tersedia. Kalkulus memiliki stok nol. Data akan berubah setelah transaksi atau kedaluwarsa.
2. Masuk sebagai 20260001. Dari detail tekan **Reservasi Sekarang**, pilih tanggal dan jam, lalu **Konfirmasi Reservasi**. Simpan tiket melalui dialog cetak. Tiket mengalokasikan satu eksemplar.
3. Gunakan jendela privat untuk masuk sebagai 900001. Di Dashboard ketik kode atau pindai QR. Buka Detail, periksa identitas dan masukkan NIM dari kartu mahasiswa. Tekan **Konfirmasi pengambilan** ketika menyerahkan buku. Kamera membutuhkan izin dan localhost atau HTTPS.
4. Di **Pengembalian** cari kode, buka Detail, lalu konfirmasi. Periksa stok di katalog dan riwayat mahasiswa. Mahasiswa yang telah mengembalikan buku dapat menyimpan atau memperbarui ulasan dari detail.
5. Coba pesanan baru lalu batalkan dari **Reservasi Saya**. Buka **Riwayat** untuk melihat status. Gunakan **Profil** untuk melihat akun dan keluar.
6. Pustakawan mengatur koleksi lewat Data Buku dan Kategori Buku. Pindahkan buku sebelum menghapus kategori. Buku dengan riwayat tetap disimpan. Pengaturan mengubah jam layanan, tenggat dan kuota untuk transaksi baru.

## Struktur dan arsitektur

- `frontend/src` memuat halaman React, React Router, komponen, hook Axios, Tailwind CSS, gaya khusus, Lucide, pembuat QR dan pembaca jsQR. `frontend/public` berisi logo laporan dan foto kampus STT Cipasung.
- `backend/src` memuat Express, sesi PostgreSQL, bcrypt, Helmet, pembatasan login, validasi Zod, rute, transaksi Prisma dan node-cron. Cover unggahan divalidasi oleh Multer dan Sharp lalu disimpan di `backend/uploads`.
- `backend/prisma` berisi skema, migrasi SQL, pembuat akun dan seed. PostgreSQL menyimpan data utama, ulasan dan aturan layanan.
- `backend/tests` dan `scripts` memuat pengujian dan utilitas lokal. Browser mengakses REST API lewat /api. Hanya server yang terhubung ke database.

## REST API

Semua path di bawah berawalan `/api`. Permintaan mutasi memakai header `X-STTC: 1`, Origin yang cocok dari browser dan JSON kecuali multipart untuk sampul. Login mengatur cookie sttc HttpOnly SameSite=Lax untuk delapan jam. Kirim ulang cookie pada permintaan berikutnya. Respons kesalahan memuat `message`. Kode utama 400 data tidak valid, 401 sesi tidak valid, 403 hak akses, 404 tidak ditemukan, 409 konflik, 413 unggahan besar, 429 pembatasan login.

| Metode dan path | Akses dan masukan |
|---|---|
| GET /health, /stats, /categories, /settings | Publik, kesehatan database, statistik, kategori dan aturan |
| GET /books | Publik. q, category (ID), stock (yes/no), order (new/title/stock), page dan limit 1–48. Hasil items, total, page, limit |
| GET /books/:id, /uploads/:file | Publik, detail dengan ulasan dan berkas sampul |
| POST /register | Publik, nim_nip berupa string enam angka dan password. Membuat akun mahasiswa dan sesi |
| POST /login, /logout | nim_nip dan password untuk login. Logout mencabut sesi dan menghapus cookie |
| PATCH /me | Pengguna yang masuk, full_name untuk nama pemesan |
| PUT /me/password | Pengguna yang masuk, current_password dan new_password. Mengganti sesi |
| GET /me | Profil pemilik sesi |
| GET /quota | Mahasiswa, aturan dan pemakaian kuota |
| POST /reservations | Mahasiswa, book_id, date (YYYY-MM-DD), hour (bilangan bulat WIB), notes opsional |
| GET /reservations, /reservations/:code | Pemilik atau admin. Daftar mendukung q, page, limit dan status (active, closed atau status database) |
| POST /reservations/:code/cancel | Mahasiswa pemilik tiket pending |
| POST /reservations/:code/confirm, /return di bawah kode yang sama | Admin, confirm memerlukan nim_nip dari kartu. Return tanpa data |
| POST /books/:id/reviews | Peminjam setelah pengembalian, rating 1–5 dan comment |
| GET /dashboard | Admin, hitungan status, aktivitas dan grafik |
| POST /categories, PUT atau DELETE /categories/:id | Admin, category_name dan description |
| POST /covers | Admin, multipart field cover JPG/PNG/WebP maksimal 2 MB dan 16 MP, hasil cover_url |
| POST /books, PUT atau DELETE /books/:id | Admin, title, author, isbn, category_id, publisher, publication_year, shelf_location, description, total_copies dan cover_url opsional. Stok tersedia dihitung server |
| PUT /settings | Admin, open, close, grace (menit) dan quota |

## Deployment

**Docker Compose**. Salin .env.example di root ke .env. Isi POSTGRES_PASSWORD berupa nilai acak heksadesimal, WEB_ORIGIN dan DEMO_PASSWORD untuk demo. Pastikan port 5173 bebas. Jalankan `docker compose up -d --build`, periksa `docker compose logs web` lalu `docker compose exec web npm run seed` hanya untuk demo. Database dan sampul menggunakan volume terpisah. Hentikan dengan `docker compose down`. Untuk produksi gunakan database kosong baru, NODE_ENV=production, HTTPS melalui proxy di depan 127.0.0.1:5173 dan kosongkan DEMO_PASSWORD.

**Backend dan PostgreSQL**. Di VPS gunakan PostgreSQL dengan backup, URL TLS sesuai penyedia dan hak pengguna yang dibatasi. Jalankan npm ci, generate serta migrate seperti di atas. Untuk API saja jalankan `npm run start -w backend` di bawah service manager dengan restart otomatis. Untuk aplikasi terpadu jalankan build dan npm start. Pasang volume persisten pada backend/uploads. Lindungi akses langsung ke port internal, arahkan proxy HTTPS ke server dan sesuaikan WEB_ORIGIN. Pantau /api/health, log cron, ruang disk, masa berlaku TLS dan kecocokan stok fisik. Cadangkan database dan unggahan sebelum migrasi. Uji pemulihan di database terpisah.

**Akun produksi**. Jalankan `node prisma/account.js` dari backend dengan variabel proses ACCOUNT_ID, ACCOUNT_NAME, ACCOUNT_EMAIL, ACCOUNT_ROLE (admin atau mahasiswa) dan ACCOUNT_PASSWORD (minimal 12 karakter, maksimal 72 byte) dari pengelola rahasia. Buat tiap akun secara terpisah. Hindari menyimpan sandi di riwayat terminal. Jangan gunakan data simulasi di produksi.

**Netlify**. Hubungkan repositori dengan base direktori root. Ganti api.example.invalid di netlify.toml dengan domain API HTTPS yang sebenarnya. Konfigurasi menjalankan npm run build, menerbitkan frontend/dist, meneruskan /api ke backend dan mendukung refresh rute SPA. Gunakan VITE_API_URL=/api dan WEB_ORIGIN sesuai domain Netlify atau domain kustom. Pastikan proxy meneruskan Origin dan Set-Cookie. Uji login, refresh, QR, unggahan, dan pembatalan setelah deploy. Jangan menyimpan secret dalam variabel VITE_.
