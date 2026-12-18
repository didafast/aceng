# Pengujian implementasi STT Cipasung

Pengujian dilakukan 19 Desember 2026 WIB di Windows x64, Node 24.22.2, npm 11.19.1, PostgreSQL 18.4, Prisma 6.19.0, Vite 7.3.8 dan Chrome headless 159.0.8154.108 melalui Playwright. Database pengujian menggunakan schema acak dengan migrasi yang sama seperti demo. Setiap suite diawali 30 judul, enam kategori dan empat akun fiktif. Server lokal dan browser berada pada komputer yang sama. Tidak ada simulasi pembatasan jaringan.

## Hasil eksekusi

| Perintah | Hasil |
|---|---|
| `npm run setup` | Migrasi terpasang. Pengulangan mendeteksi database terisi dan melewati seed |
| `npm run lint` | Lulus, tanpa kesalahan ESLint |
| `npm run build` | Lulus, 1.771 modul, 5,29 detik |
| `npm test` | Lulus 11 dari 11, terdiri atas 2 unit dan 9 integrasi, 16,41 detik termasuk migrasi dan seed |
| `npm run e2e` | Lulus pada hasil build, termasuk daftar, ganti nama dan kata sandi, masuk ulang, pemesanan, pembatalan, pembacaan QR, penyerahan, pengembalian, unggahan, edit dan hapus buku |
| `npm start` | HTTP 200 pada /, /admin, /api/health, /api/stats dan /api/categories. Login ke server demo mahasiswa dan admin berhasil. Data awal 30 judul, 134 eksemplar, 130 tersedia |
| `docker compose config --quiet` | Konfigurasi diterima dengan nilai lingkungan uji. Ada peringatan akses konfigurasi Docker pengguna. Daemon tidak tersedia untuk uji container |
| `npm run monitor` | Dimulai 19 Desember 2026 pukul 00.58.29 WIB. Lima sampel awal OK pada versi sebelum perubahan sesi. Pengamatan 24 jam belum selesai saat dokumen ini dibuat |

## Matriks Bab IV

| Kode | Pemeriksaan dan hasil |
|---|---|
| FR-001 | Lulus. Sandi salah dan akses tanpa sesi 401. Mahasiswa dan admin masuk. API petugas untuk mahasiswa 403. Navigasi mahasiswa ke /admin kembali ke beranda. Logout membatalkan sesi browser. |
| Revisi akun | Lulus. NIM 001234 dapat mendaftar dan diarahkan kembali ke reservasi. NIM kurang atau lebih dari enam digit, huruf, spasi, duplikat, sandi kosong dan tambahan role ditolak. Ganti nama berhasil. Sandi lama yang salah ditolak. Setelah ganti sandi, sesi lain dan sandi lama tidak dapat digunakan. Sesi baru dapat dipakai setelah refresh dan login ulang. Lihat [pendaftaran](screens/signup.png) dan [profil](screens/profile.png). |
| FR-002 | Lulus. Pencarian judul, penulis, ISBN, filter kategori dan stok, hasil kosong, pagination serta pencarian dari beranda diuji. |
| FR-003 | Lulus. Sistem Basis Data di IF-03 memiliki 1 dari 3 eksemplar tersedia. Kalkulus habis dan tombol pada detail nonaktif. |
| FR-004 | Lulus. Jam 07.00 di luar layanan ditolak 400 tanpa mengurangi stok. Stok nol ditolak 409. Tanggal tidak valid dan jadwal lampau ditolak. |
| FR-005 | Lulus. Permintaan bersamaan pada stok satu menghasilkan satu 201 dan satu 409, stok akhir nol. Format kode dan tenggat dua jam diuji. QR pada tiket RES-202612-010 terbaca kembali sesuai teks tiket. |
| FR-006 | Lulus. Pemilik dapat membatalkan. Dua pembatalan paralel menghasilkan satu 200 dan satu 409, stok kembali satu. Akses dan pembatalan pemilik berbeda ditolak 404. |
| FR-007 | Lulus. NIM salah ditolak 409. NIM cocok mengubah status menjadi confirmed, stok tetap nol. Konfirmasi kedua ditolak. Pemindai menerima video sintetis dari tangkapan QR tiket melalui getUserMedia yang disimulasikan. Kamera fisik belum diuji. |
| FR-008 | Lulus. Dua pengembalian serentak hanya menambah stok sekali. Eksekusi kedaluwarsa serentak dan berulang aman. Konfirmasi lewat waktu ditolak. Pengujian node-cron terpisah memakai tiket dengan tenggat lampau dan interval satu detik tanpa akses HTTP. Produksi setiap menit. |
| FR-009 | Lulus. CRUD kategori dan buku, perpindahan rak, perubahan stok, unggahan asli, penolakan gambar palsu atau lebih dari 2 MB. Penghapusan kategori terpakai dan buku bersejarah ditolak 409. |
| NFR-001 | Memenuhi target dua detik di localhost. Belum ada data jaringan kampus. Lihat waktu di bawah. |
| NFR-002 | Lulus. Selain uji eksemplar terakhir, dua judul berbeda diperebutkan oleh satu pengguna yang hanya memiliki satu kuota tersisa. Hanya satu pesanan diterima. Stok seluruh buku sama dengan total dikurangi tiket aktif. |
| NFR-003 | Lulus secara teknis pada viewport yang diuji. Detail → formulir jadwal dan konfirmasi → tiket. Pengamatan langsung oleh mahasiswa dan pustakawan sesuai Bab IV 4.3 masih diperlukan. |
| NFR-004 | Lulus pada kasus yang diuji. Empat hash bcrypt berbeda untuk sandi demo yang sama. Hash cocok melalui compare, tidak muncul di respons login. Pembatasan peran, pemilik tiket dan Origin diuji. |
| NFR-005 | Dalam pengamatan lokal. Server uji terpisah pada 127.0.0.1:5190. Cek hasil aktual di docs/availability-*.csv. Belum dapat disimpulkan tersedia 24 jam. |

## Pengukuran waktu

Eksekusi akhir dimulai pukul 01.19.51 WIB. Pengukuran dari awal navigasi atau pengiriman pencarian sampai judul pada kartu hasil terlihat di Chrome 1440 × 900. Browser yang sama digunakan lima kali tanpa membersihkan cache antarpercobaan. Daftar berisi 12 judul per halaman. Pencarian memakai kata Kalkulus. Ini mengukur waktu sampai daftar terbaca, termasuk perjalanan HTTP dan render React.

| Pengukuran (ms) | 1 | 2 | 3 | 4 | 5 | Rata-rata |
|---|---:|---:|---:|---:|---:|---:|
| Katalog | 251 | 93 | 117 | 111 | 84 | 131,2 |
| Pencarian | 70 | 73 | 82 | 83 | 77 | 77,0 |

Uji viewport beranda, katalog dan detail pada 320 × 700, 390 × 844, 768 × 1024 dan 1440 × 980 memeriksa lebar halaman dan mengambil screenshot. Alur pesanan diuji di desktop dan seluler, dasbor di 1366 × 900, CRUD admin di 390 × 844. Lihat [beranda](screens/home1440.png), [ponsel](screens/home390.png), [detail](screens/detail390.png), [form](screens/booking30.png), [tiket](screens/ticket.png), [dashboard](screens/admin.png) dan [koleksi admin](screens/admin-mobile.png). Gambar memakai data uji sehingga dapat berbeda dari demo.

## Pengulangan dan batas hasil

1. Ikuti instalasi lokal README. Gunakan database lokal dengan izin membuat schema. Jalankan lint, build, test dan e2e berurutan. E2E memerlukan Chrome, port 5188 bebas dan hasil build terbaru. Hasil tangkapan baru ada di .local/screens. Refresh versi dokumentasi setelah memeriksa hasil.
2. `npm run monitor` menyiapkan schema sementara dan instance tersendiri. Tiap lima menit proses membaca halaman, memeriksa API katalog, login, memesan dan membatalkan satu buku. Ada 289 titik termasuk awal dan akhir selama 24 jam. Waktu CSV dalam UTC. Baris MISSED menandakan sampel terlambat lebih dari satu menit. FAIL menandakan kegagalan. Durasi mencakup semua langkah, berbeda dari waktu muat katalog. Matikan mode tidur bila menguji penuh. Jika proses berhenti atau jumlah sampel kurang, tandai hasil belum lengkap.
3. Untuk validasi kampus, ulangi di perangkat pengguna dan jaringan kampus, catat jumlah koleksi, waktu, peramban, operator dan gangguan. Minta mahasiswa menjelaskan tiket, meja layanan dan tenggat. Minta petugas menjelaskan alasan penolakan identitas salah dan tiket kedaluwarsa. Belum ada observasi peserta manusia pada pengujian otomatis ini.
4. Temuan yang sudah diperbaiki mencakup konflik port Windows 55432, impor font Vite, respons penghapusan kategori terpakai yang awalnya 500, penantian navigasi pada skrip browser, serta aksi admin yang sebelumnya perlu digeser horizontal di layar sempit. Docker, Netlify dan VPS belum dijalankan secara langsung.
