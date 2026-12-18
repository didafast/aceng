import { z } from 'zod'
const str = (max) => z.string().trim().min(1).max(max)
const integer = (min, max) => z.number().int().min(min).max(max)
export const id = z.coerce.number().int().positive().max(2147483647)
export const nim = str(20).regex(/^[a-zA-Z0-9.-]+$/)
const password = z
  .string()
  .refine((v) => v.length > 0, 'Kata sandi wajib diisi.')
  .refine(
    (v) => Buffer.byteLength(v) <= 72,
    'Kata sandi terlalu panjang. Maksimal 72 byte.',
  )
export const login = z.strictObject({ nim_nip: nim, password })
export const registration = z.strictObject({
  nim_nip: z
    .string()
    .refine((v) => /^[0-9]{6}$/.test(v), 'NIM harus tepat 6 angka.'),
  password,
})
export const changePassword = z.strictObject({
  current_password: password,
  new_password: password,
})
export const profile = z.strictObject({ full_name: str(100) })
export const category = z.strictObject({
  category_name: str(100),
  description: z.string().trim().max(2000).default(''),
})
export const book = z.strictObject({
  category_id: id,
  title: str(200),
  author: str(150),
  publisher: str(100),
  shelf_location: str(50),
  isbn: str(20)
    .transform((s) => s.replace(/[- ]/g, ''))
    .pipe(
      z
        .string()
        .regex(/^(\d{9}[\dX]|\d{13})$/, 'ISBN harus 10 atau 13 karakter.'),
    ),
  publication_year: integer(1000, new Date().getFullYear() + 1),
  total_copies: integer(0, 100000),
  description: str(5000),
  cover_url: z
    .string()
    .regex(/^\/uploads\/[a-f0-9-]{36}\.webp$/)
    .nullable()
    .optional(),
})
export const settings = z
  .strictObject({
    open: integer(0, 22),
    close: integer(1, 23),
    grace: integer(1, 720),
    quota: integer(1, 20),
  })
  .refine((r) => r.open < r.close, 'Jam tutup harus setelah jam buka.')
export const reservation = z.strictObject({
  book_id: id,
  date: z.iso.date(),
  hour: integer(0, 23),
  notes: z.string().trim().max(500).default(''),
})
export const review = z.strictObject({
  rating: integer(1, 5),
  comment: str(800),
})
export const code = str(20)
  .toUpperCase()
  .regex(/^RES-\d{6}-\d{3,9}$/, 'Periksa format kode booking.')
export const confirm = z.strictObject({ nim_nip: nim })
const page = {
  q: z.string().trim().max(200).default(''),
  page: id.max(100000).default(1),
  limit: id.max(48).default(12),
}
export const catalog = z.strictObject({
  ...page,
  category: id.optional(),
  stock: z.enum(['yes', 'no']).optional(),
  order: z.enum(['new', 'title', 'stock']).default('new'),
})
export const history = z.strictObject({
  ...page,
  status: z
    .enum([
      'active',
      'closed',
      'pending',
      'confirmed',
      'returned',
      'expired',
      'cancelled',
    ])
    .optional(),
})
