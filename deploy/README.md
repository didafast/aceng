# Deployment VPS aceng

Semua file proyek berada di `/home/klyrosai/apps/aceng`. Nginx di host melayani satu domain dengan proxy ke `127.0.0.1:5173`. Docker Compose memiliki jaringan sendiri, container web dan PostgreSQL 18. Volume `aceng_pgdata` dan `aceng_covers` menyimpan data tetap. Port database tidak dipublikasikan.

## Instalasi pertama

1. Sebelum membuat direktori baru, periksa listener, binding Docker termasuk container berhenti, nama proyek dan konfigurasi Nginx. `bash deploy/audit-vps.sh DOMAIN PORT` membantu memeriksa instalasi baru. Akses penuh Nginx memerlukan sudo. Hentikan bila ada konflik.
2. Clone branch main ke folder proyek. Buat `.env` langsung di VPS dengan izin 600. Isi `NODE_ENV=production`, `WEB_ORIGIN=https://DOMAIN` tanpa garis miring akhir, `WEB_PORT=5173` atau port kosong hasil audit, `TRUST_PROXY=1` dan `POSTGRES_PASSWORD` acak dari `openssl rand -hex 32`. Jangan gunakan sandi demo. Setiap deploy memakai nama proyek `aceng`.
3. Jalankan `docker compose -p aceng up -d --build --wait --wait-timeout 150`. Startup menjalankan migrasi sebelum server aktif. Cek `docker compose -p aceng ps` dan `curl -fsS http://127.0.0.1:5173/api/health` sesuai port host.
4. Untuk koleksi simulasi, jalankan `docker compose -p aceng exec -T web node backend/prisma/seed.js --catalog-only` sekali. Hanya kategori dan buku yang ditambahkan pada katalog kosong. Siapkan akun pustakawan sebelum membuka pendaftaran publik. Gunakan `backend/prisma/account.js` dengan variabel proses sesuai README utama, tanpa merekam sandi dalam Git atau riwayat terminal.
5. Arahkan DNS ke VPS. Setelah web sehat, jalankan `bash deploy/enable-site.sh` di terminal SSH interaktif. Masukkan sandi sudo secara lokal. Skrip memeriksa konfigurasi, memasang satu situs aceng, menguji challenge HTTP, meminta sertifikat tersendiri melalui Certbot webroot dan menguji HTTPS langsung ke origin. Skrip menggunakan akun Certbot yang sudah terdaftar. Setiap reload didahului `nginx -t`. Sertifikat dan konfigurasi situs lain tetap terpisah.
6. Periksa HTTPS melalui domain publik, daftar, login, stok, QR dan pengembalian. Situs memakai cookie Secure. Simulasi belum memverifikasi kepemilikan NIM terhadap sistem akademik.

## Pembaruan

Jalankan `bash deploy/update.sh` sebagai pemilik proyek. Skrip memeriksa branch, membuat dump database sebelum memperbarui main, membangun ulang hanya web dan memeriksa kesehatan aplikasi. Untuk CI/CD, gunakan key SSH khusus proyek dan host key terverifikasi. Perintah remote yang sama menerima SHA main untuk melewati deploy yang sudah tertinggal. Jangan memakai key proyek lain.

Cadangkan juga volume covers sebelum operasi pemeliharaan. Simpan dump secara privat di backups, periksa ruang disk dan pindahkan salinan penting ke lokasi aman. Jika pembaruan gagal, periksa log web, versi migrasi dan kompatibilitas aplikasi sebelum mengembalikan versi sebelumnya. Jangan menghapus volume untuk mengatasi masalah startup.
