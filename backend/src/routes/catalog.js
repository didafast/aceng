import { Router } from 'express'
import multer from 'multer'
import { mkdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { db, check, policy } from '../db.js'
import { admin, student } from '../auth.js'
import * as v from '../validators.js'
import { expire } from '../services/circulation.js'

const router = Router()
const include = { category: true }
const titleWhere = (req) => ({ book_id: v.id.parse(req.params.id) })
router.get('/settings', async (req, res) => res.json(await policy(db)))
router.put('/settings', admin, async (req, res) =>
  res.json(
    await db.settings.update({
      where: { id: 1 },
      data: v.settings.parse(req.body),
    }),
  ),
)
router.get('/categories', async (req, res) =>
  res.json(
    await db.category.findMany({
      orderBy: { category_id: 'asc' },
      include: { _count: { select: { books: true } } },
    }),
  ),
)
router.post('/categories', admin, async (req, res) =>
  res
    .status(201)
    .json(await db.category.create({ data: v.category.parse(req.body) })),
)
router.put('/categories/:id', admin, async (req, res) =>
  res.json(
    await db.category.update({
      where: { category_id: v.id.parse(req.params.id) },
      data: v.category.parse(req.body),
    }),
  ),
)
router.delete('/categories/:id', admin, async (req, res) => {
  const result = await db.category.deleteMany({
    where: { category_id: v.id.parse(req.params.id), books: { none: {} } },
  })
  check(
    result.count,
    'Kategori tidak ditemukan atau masih digunakan. Pindahkan buku ke kategori lain dahulu.',
    409,
  )
  res.sendStatus(204)
})
router.get('/stats', async (req, res) => {
  await expire()
  const result = await db.book.aggregate({
    _count: true,
    _sum: { total_copies: true, available_copies: true },
  })
  res.json({
    titles: result._count,
    total: result._sum.total_copies || 0,
    stock: result._sum.available_copies || 0,
    categories: await db.category.count(),
  })
})
router.get('/books', async (req, res) => {
  const { q, category, stock, page, limit, order } = v.catalog.parse(req.query)
  await expire()
  const match = { contains: q.replace(/[\\_%]/g, '\\$&'), mode: 'insensitive' }
  const isbn = match.contains.replace(/[- ]/g, '')
  const where = {
    category_id: category,
    available_copies:
      stock === 'yes' ? { gt: 0 } : stock === 'no' ? 0 : undefined,
    ...(q && {
      OR: [
        { title: match },
        { author: match },
        ...(isbn ? [{ isbn: { ...match, contains: isbn } }] : []),
      ],
    }),
  }
  const orderBy = [
    ...(order === 'title'
      ? [{ title: 'asc' }]
      : order === 'stock'
        ? [{ available_copies: 'desc' }]
        : []),
    { book_id: 'desc' },
  ]
  const [items, total] = await db.$transaction([
    db.book.findMany({
      where,
      include,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.book.count({ where }),
  ])
  res.json({ items, total, page, limit })
})
router.get('/books/:id', async (req, res) => {
  await expire()
  res.json(
    await db.book.findUniqueOrThrow({
      where: titleWhere(req),
      include: {
        ...include,
        reviews: {
          include: { user: { select: { full_name: true } } },
          orderBy: { updated_at: 'desc' },
        },
      },
    }),
  )
})
router.post('/books/:id/reviews', student, async (req, res) => {
  const keys = { ...titleWhere(req), user_id: req.user.user_id }
  const data = v.review.parse(req.body)
  check(
    await db.reservation.findFirst({ where: { ...keys, status: 'returned' } }),
    'Ulasan tersedia setelah buku dikembalikan.',
    403,
  )
  res.json(
    await db.review.upsert({
      where: { book_id_user_id: keys },
      create: { ...keys, ...data },
      update: data,
    }),
  )
})
router.post('/books', admin, async (req, res) => {
  const data = v.book.parse(req.body)
  res
    .status(201)
    .json(
      await db.book.create({
        data: { ...data, available_copies: data.total_copies },
      }),
    )
})
router.put('/books/:id', admin, async (req, res) => {
  const where = titleWhere(req),
    data = v.book.parse(req.body)
  await expire()
  res.json(
    await db.$transaction(async (tx) => {
      const [book] =
        await tx.$queryRaw`SELECT * FROM books WHERE book_id=${where.book_id} FOR UPDATE`
      check(book, 'Buku tidak ditemukan.', 404)
      const available_copies =
        data.total_copies - (book.total_copies - book.available_copies)
      check(
        available_copies >= 0,
        'Jumlah eksemplar kurang dari jumlah yang dipesan atau dipinjam.',
        409,
      )
      return tx.book.update({ where, data: { ...data, available_copies } })
    }),
  )
})
router.delete('/books/:id', admin, async (req, res) => {
  const result = await db.book.deleteMany({
    where: { ...titleWhere(req), reservations: { none: {} } },
  })
  check(
    result.count,
    'Buku tidak ditemukan atau memiliki riwayat transaksi sehingga tidak dapat dihapus.',
    409,
  )
  res.sendStatus(204)
})
const upload = multer({
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 },
})
router.post('/covers', admin, upload.single('cover'), async (req, res) => {
  check(
    ['image/jpeg', 'image/png', 'image/webp'].includes(req.file?.mimetype),
    'Pilih JPG, PNG atau WebP.',
  )
  const img = sharp(req.file.buffer, { limitInputPixels: 16000000 })
  const meta = await img.metadata().catch(() => null)
  check(
    meta && 'image/' + meta.format === req.file.mimetype,
    'Sampul tidak valid atau resolusi terlalu besar.',
  )
  const buffer = await img
    .rotate()
    .resize(640, 960, { fit: 'inside', withoutEnlargement: true })
    .webp()
    .toBuffer()
    .catch(() => null)
  check(buffer, 'Gambar tidak dapat dibaca.')
  await mkdir('uploads', { recursive: true })
  const name = 'uploads/' + randomUUID() + '.webp'
  const { writeFile } = await import('node:fs/promises')
  await writeFile(name, buffer)
  res.status(201).json({ cover_url: '/' + name })
})
export default router
