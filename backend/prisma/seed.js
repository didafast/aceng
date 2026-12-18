import bcrypt from 'bcrypt'
import { db, check } from '../src/db.js'
import { nextCode, jakartaDay, schedule } from '../src/services/circulation.js'

const names = [
  'Teknik Informatika',
  'Teknik Industri',
  'Matematika',
  'Sains',
  'Manajemen',
  'Umum',
]
const rows = [
  [
    0,
    'Sistem Basis Data',
    'Dimas Pratama',
    'Pemodelan data, relasi antartabel, normalisasi, dan latihan SQL untuk membangun katalog kampus.',
  ],
  [
    2,
    'Kalkulus',
    'Ratna Wijaya',
    'Limit, turunan dan integral dijelaskan lewat grafik serta soal bertahap untuk mahasiswa teknik.',
  ],
  [
    1,
    'Ergonomi Industri',
    'Bayu Santosa',
    'Perancangan ruang kerja, pengukuran postur dan evaluasi beban kerja pada lini produksi.',
  ],
  [
    4,
    'Manajemen Proyek',
    'Nadia Lestari',
    'Panduan menyusun jadwal, anggaran dan pembagian tanggung jawab dalam tim proyek.',
  ],
  [
    0,
    'Algoritma dan Pemrograman',
    'Raka Saputra',
    'Latihan berpikir komputasional melalui algoritma pengurutan, pencarian, dan rekursi.',
  ],
  [
    3,
    'Fisika Dasar',
    'Intan Pertiwi',
    'Percobaan mekanika, gelombang dan energi menggunakan peralatan sederhana.',
  ],
  [5, 'Seni Berkomunikasi', 'Fitri Ananda'],
  [0, 'Jaringan Komputer', 'Dimas Pratama'],
  [2, 'Aljabar Linear', 'Ratna Wijaya'],
  [3, 'Biologi Sel', 'Intan Pertiwi'],
  [1, 'Sistem Produksi', 'Bayu Santosa'],
  [4, 'Strategi Bisnis', 'Nadia Lestari'],
  [0, 'Rekayasa Perangkat Lunak', 'Ardi Putra'],
  [1, 'Riset Operasi', 'Hana Kusuma'],
  [2, 'Statistika Terapan', 'Dian Maharani'],
  [3, 'Geografi Nusantara', 'Bima Kurnia'],
  [4, 'Ekonomi Mikro', 'Dewi Rahayu'],
  [5, 'Bahasa Indonesia Akademik', 'Citra Widya'],
  [0, 'Struktur Data', 'Yoga Perdana'],
  [1, 'Pengendalian Mutu', 'Hana Kusuma'],
  [2, 'Matematika Diskrit', 'Dian Maharani'],
  [3, 'Kimia Organik', 'Ayu Wulandari'],
  [4, 'Akuntansi Dasar', 'Arif Nugraha'],
  [5, 'Etika Profesi', 'Ratih Permata'],
  [0, 'Kecerdasan Buatan', 'Rizki Utama'],
  [1, 'Logistik dan Distribusi', 'Hendra Gunawan'],
  [2, 'Metode Numerik', 'Yoga Perdana'],
  [3, 'Energi Terbarukan', 'Ardi Putra'],
  [4, 'Perilaku Organisasi', 'Fitri Ananda'],
  [5, 'Metodologi Penelitian', 'Nanda Putri'],
]
const password = process.env.DEMO_PASSWORD
const catalogOnly = process.argv.includes('--catalog-only')
check(
  catalogOnly ||
    (process.env.NODE_ENV !== 'production' &&
      password?.length >= 10 &&
      Buffer.byteLength(password) <= 72),
  'Seed khusus demo. Atur DEMO_PASSWORD 10–72 byte.',
)
function isbn(i) {
  const digits = String(978602990100 + i)
  return (
    digits +
    ((10 - ([...digits].reduce((s, n, j) => s + n * (j % 2 ? 3 : 1), 0) % 10)) %
      10)
  )
}
async function seed() {
  if (
    (!catalogOnly && (await db.user.count())) ||
    (await db.book.count()) ||
    (await db.category.count())
  ) {
    console.log('Database sudah berisi data. Seed dilewati.')
    return
  }
  const users = catalogOnly
    ? []
    : await Promise.all(
        ['Alya Permata', 'Reno Aditya', 'Nisa Kirana', 'Andi Pustaka'].map(
          async (full_name, i) => ({
            full_name,
            nim_nip: i === 3 ? '900001' : String(20260001 + i),
            email: 'demo' + i + '@example.test',
            phone_number: '08000000000' + i,
            role: i === 3 ? 'admin' : 'mahasiswa',
            password_hash: await bcrypt.hash(password, 12),
          }),
        ),
      )
  await db.$transaction(
    async (tx) => {
      const people = []
      for (const data of users)
        people.push((await tx.user.create({ data })).user_id)
      const cats = []
      for (const category_name of names)
        cats.push(
          (
            await tx.category.create({
              data: {
                category_name,
                description: 'Koleksi referensi bidang ' + category_name,
              },
            })
          ).category_id,
        )
      const books = []
      for (let i = rows.length - 1; i >= 0; i--) {
        const [c, title, author, description] = rows[i]
        const total_copies = i === 0 ? 3 : i === 1 ? 1 : 2 + (i % 6)
        const shelf_location =
          ['IF', 'TI', 'MT', 'SA', 'MJ', 'UM'][c] +
          '-' +
          String(i === 0 ? 3 : i + 1).padStart(2, '0')
        const book = await tx.book.create({
          data: {
            title,
            author,
            category_id: cats[c],
            isbn: isbn(i),
            publication_year: 2025 - (i % 7),
            publisher: ['Lentera Ilmu', 'Pustaka Timur', 'Aksara Mandiri'][
              i % 3
            ],
            shelf_location,
            total_copies,
            available_copies: total_copies,
            description:
              description ||
              `Pengantar ${title} untuk mahasiswa. Setiap bab memadukan konsep dasar, studi kasus di bidang ${names[c].toLowerCase()}, dan soal untuk diskusi kelompok.`,
          },
        })
        books[i] = book.book_id
      }
      if (catalogOnly) return
      const now = Date.now()
      for (const [idx, student, status, days] of [
        [0, 0, 'returned', 6],
        [5, 1, 'returned', 4],
        [2, 2, 'expired', 3],
        [3, 1, 'cancelled', 2],
        [0, 1, 'confirmed', 2],
        [1, 2, 'confirmed', 1],
        [0, 2, 'pending', -1],
        [4, 0, 'pending', -1],
      ]) {
        const date = jakartaDay(new Date(now - days * 86400000))
        const { pickup_at, pickup_deadline } = schedule(
          { date, hour: 10 },
          { open: 8, close: 16, grace: 120 },
          new Date(0),
        )
        const confirmed = ['confirmed', 'returned'].includes(status)
        const book_id = books[idx],
          user_id = people[student]
        await tx.reservation.create({
          data: {
            book_id,
            user_id,
            status,
            booking_code: await nextCode(tx),
            reserved_at: days < 0 ? new Date() : new Date(+pickup_at - 7200000),
            pickup_at,
            pickup_deadline,
            confirmed_by: confirmed ? people[3] : null,
            confirmed_at: confirmed ? pickup_at : null,
            returned_at:
              status === 'returned' ? new Date(+pickup_at + 86400000) : null,
            updated_at:
              days < 0
                ? new Date()
                : new Date(
                    +pickup_at + (status === 'returned' ? 86400000 : 7200000),
                  ),
          },
        })
        if (['pending', 'confirmed'].includes(status))
          await tx.book.update({
            where: { book_id },
            data: { available_copies: { decrement: 1 } },
          })
        if (status === 'returned')
          await tx.review.create({
            data: {
              book_id,
              user_id,
              rating: 5,
              comment: idx
                ? 'Contoh percobaannya mudah diikuti.'
                : 'Contoh relasi antartabel membantu saya memahami normalisasi.',
            },
          })
      }
    },
    { timeout: 15000 },
  )
  console.log(
    catalogOnly
      ? '30 judul siap tanpa akun dan transaksi demo.'
      : '30 judul dan 4 akun demo siap.',
  )
}
try {
  await seed()
} finally {
  await db.$disconnect()
}
