import { z } from 'zod'
import bcrypt from 'bcrypt'
import { db } from '../src/db.js'
import { nim } from '../src/validators.js'
const {
  ACCOUNT_ID,
  ACCOUNT_PASSWORD,
  ACCOUNT_EMAIL,
  ACCOUNT_NAME,
  ACCOUNT_ROLE,
} = process.env
const password = z
  .string()
  .min(12)
  .refine((p) => Buffer.byteLength(p) <= 72)
  .parse(ACCOUNT_PASSWORD)
const data = {
  nim_nip: nim.parse(ACCOUNT_ID),
  email: z.email().max(100).parse(ACCOUNT_EMAIL),
  full_name: z.string().trim().min(2).max(100).parse(ACCOUNT_NAME),
  role: z.enum(['admin', 'mahasiswa']).parse(ACCOUNT_ROLE),
  password_hash: await bcrypt.hash(password, 12),
}
try {
  await db.user.create({ data })
  console.log('Akun berhasil dibuat.')
} finally {
  await db.$disconnect()
}
