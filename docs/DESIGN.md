# Keputusan desain dan pemeliharaan

## Analisis

Acuan utama adalah Laporan Sistem Reservasi & Katalog Perpustakaan Kampus (1), Bab I sampai V, dilengkapi versi awal dan instruksi implementasi. Kendala di Bab I meliputi ketidakpastian stok, kode rak yang sulit diketahui, dan pengambilan saat petugas belum siap. Katalog menampilkan stok dan rak sebelum login. Panduan dan tiket menjelaskan kapan pesanan menjadi pinjaman. Untuk istilah tombol, dua kolom ponsel dan bcrypt, proyek mengikuti instruksi implementasi. Laporan revisi memakai istilah “Pesan buku” dan menyebut Argon2id. Logo STT Cipasung diambil dari halaman judul. Foto beranda berasal dari berkas sttc.png milik pengguna, berukuran 246 × 138 piksel.

## Perancangan

Relasi mengikuti Gambar 2.3. Satu kategori memiliki banyak buku. Setiap tiket mengacu ke satu buku, satu mahasiswa dan paling banyak satu admin verifikator. Banyak tiket dapat merujuk ke judul yang sama. Tiap tiket mengalokasikan satu eksemplar tanpa nomor inventaris fisik.

| Entitas | Keputusan dan alasan |
|---|---|
| users | nim_nip unik. Email opsional dan unik bila diisi. Nama awal untuk akun baru memakai NIM dan bisa diperbarui dari profil. Kata sandi disimpan sebagai bcrypt cost 12 dengan salt terpisah. Peran dibaca ulang di server. |
| sessions | Sesi delapan jam menggunakan cookie HttpOnly dengan nilai acak 32 byte. PostgreSQL hanya menyimpan hash SHA-256, user_id dan waktu kedaluwarsa. Logout mencabut sesi aktif. Perubahan kata sandi mencabut seluruh sesi dan membuat satu sesi baru. |
| categories | Nama unik, relasi penghapusan dibatasi selama kategori menampung buku. |
| books | description untuk sinopsis, cover_url untuk gambar opsional, created_at dan updated_at untuk waktu pencatatan. ISBN unik dinormalisasi tanpa spasi atau tanda hubung agar stok satu edisi tidak terpecah. Tahun memakai integer. Total boleh nol. |
| reservations | pickup_at untuk jadwal pilihan, confirmed_at dan returned_at untuk kejadian aktual, updated_at untuk urutan aktivitas. Timestamp memakai timestamptz. confirmed_by merujuk petugas yang menyerahkan. Kode unik memakai sequence PostgreSQL booking_serial dengan prefiks RES dan bulan WIB, minimal tiga digit. Nomor dapat melompat ketika transaksi gagal dan tidak diulang per bulan. |
| reviews | Satu ulasan per pasangan buku dan mahasiswa, kunci gabungan book_id dan user_id, rating 1–5, comment dan updated_at. Hanya mahasiswa dengan transaksi returned yang bisa menulis atau mengganti ulasan. |
| settings | Satu baris aturan bersama agar semua server menggunakan parameter yang sama. open dan close dalam jam, grace dalam menit dan quota dalam jumlah tiket. Hanya admin yang dapat mengubahnya. |

Indeks kategori dan stok mendukung filter. Indeks reservasi menurut pengguna, buku, status dan tenggat mendukung pemeriksaan kuota, referensi, dan kedaluwarsa. Pencarian substring menggunakan filter ORM. Migrasi SQL menambahkan CHECK untuk rentang stok, waktu dan status, aturan layanan, serta bintang ulasan. Pastikan migrasi dijalankan, karena db push saja tidak memasang sequence dan semua CHECK.

## Transaksi

| Peristiwa | Sebelum | Sesudah | Perubahan tersedia |
|---|---|---|---|
| Pesan | belum ada | pending | −1 |
| Serahkan | pending | confirmed | 0 |
| Kembali | confirmed | returned | +1 |
| Batal | pending | cancelled | +1 |
| Tenggat tercapai | pending | expired | +1 |

Saat membuat tiket, PostgreSQL mengunci pengguna agar dua permintaan berbeda tidak melewati kuota. UPDATE bersyarat mengurangi stok hanya bila masih positif. Server memvalidasi jadwal dan menyimpan tiket dalam transaksi yang sama. Kegagalan membatalkan perubahan stok. Transisi berikutnya mengunci baris tiket dan memeriksa pemilik, status dan tenggat setelah kunci didapat. Pembaruan jumlah eksemplar mengunci buku dan menghitung kembali tersedia sebagai total baru dikurangi jumlah yang masih dialokasikan. Admin tidak dapat menetapkan total di bawah alokasi.

Cron berjalan tiap menit dan pemeriksaan juga terjadi saat startup dan akses katalog, tiket atau dashboard. Frontend menyegarkan data terkait secara berkala tiap 10–15 detik dan saat jendela kembali aktif. Saat mengonfirmasi pemesanan server selalu membaca stok di database. Pengambilan lebih awal diperbolehkan setelah verifikasi identitas selama tiket masih pending dan belum mencapai batas.

Aturan demo berlaku setiap hari pukul 08.00–16.00 WIB dengan slot per jam, tenggat dua jam setelah jadwal atau saat tutup, dan maksimal tiga tiket pending ditambah confirmed per mahasiswa. Pemesanan daring dapat dilakukan sepanjang hari. Jadwal dan kuota perlu dikonfirmasi pustakawan sebelum penggunaan kampus. Tidak ada batas jumlah hari ke depan dalam laporan. Semua akun, kontak, metadata koleksi, dan transaksi seed adalah simulasi.

## Operasional

Setiap perubahan kebijakan perlu dicatat dan diuji dengan tiket baru. Secara berkala cocokkan hasil kueri berikut dengan rak dan catatan petugas. Hasil yang diharapkan dari kueri adalah nol baris.

```sql
SELECT b.book_id, b.title, b.available_copies, b.total_copies,
       COUNT(r.reservation_id) AS dialokasikan
FROM books b LEFT JOIN reservations r
  ON b.book_id = r.book_id AND r.status IN ('pending','confirmed')
GROUP BY b.book_id
HAVING b.available_copies <> b.total_copies - COUNT(r.reservation_id);
```

Jaga sinkronisasi jam server, periksa log kegagalan cron, kapasitas volume, dan cadangan. Berkas unggahan yang tidak dipakai setelah edit atau formulir gagal dapat tertinggal. Saat membersihkan berkas, cocokkan nama dengan cover_url dan buat cadangan lebih dahulu.
