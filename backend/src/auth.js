import bcrypt from 'bcrypt'
import { createHash, randomBytes } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { db, check, person } from './db.js'
import { login, registration, changePassword, profile } from './validators.js'

const lifetime = 8 * 3600000
const hashToken = (token) => createHash('sha256').update(token).digest('hex')
const fields = {
  ...person,
  role: true,
  email: true,
  phone_number: true,
  created_at: true,
}
const cookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api',
}
const fake = bcrypt.hashSync('invalid', 12)
export const limit = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { message: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' },
  })
async function createSession(tx, user_id, previous) {
  if (previous) {
    await tx.session.deleteMany({ where: { token_hash: hashToken(previous) } })
  }
  const token = randomBytes(32).toString('hex')
  await tx.session.create({
    data: {
      user_id,
      token_hash: hashToken(token),
      expires_at: new Date(Date.now() + lifetime),
    },
  })
  return token
}
function sendSession(res, token, user) {
  res.cookie('sttc', token, { ...cookie, maxAge: lifetime }).json(user)
}
export async function register(req, res) {
  const { nim_nip, password } = registration.parse(req.body)
  const password_hash = await bcrypt.hash(password, 12)
  const result = await db
    .$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          nim_nip,
          full_name: 'Mahasiswa ' + nim_nip,
          role: 'mahasiswa',
          password_hash,
        },
        select: fields,
      })
      const token = await createSession(tx, user.user_id, req.cookies.sttc)
      return { user, token }
    })
    .catch((error) => {
      if (error.code === 'P2002')
        check(false, 'NIM sudah terdaftar. Silakan masuk.', 409)
      throw error
    })
  sendSession(res.status(201), result.token, result.user)
}
export async function signIn(req, res) {
  const { nim_nip, password } = login.parse(req.body)
  const user = await db.user.findUnique({
    where: { nim_nip },
    select: { ...fields, password_hash: true },
  })
  const valid = await bcrypt.compare(password, user?.password_hash ?? fake)
  check(user && valid, 'Nomor induk atau kata sandi salah.', 401)
  const token = await db.$transaction(async (tx) => {
    // Jangan terbitkan sesi dari sandi lama bila pengguna baru saja menggantinya.
    const [current] =
      await tx.$queryRaw`SELECT password_hash FROM users WHERE user_id=${user.user_id} FOR UPDATE`
    check(
      current?.password_hash === user.password_hash,
      'Kata sandi berubah. Masuk kembali.',
      401,
    )
    return createSession(tx, user.user_id, req.cookies.sttc)
  })
  delete user.password_hash
  sendSession(res, token, user)
}
export async function updatePassword(req, res) {
  const { current_password, new_password } = changePassword.parse(req.body)
  const { user_id } = req.user
  const { password_hash } = await db.user.findUniqueOrThrow({
    where: { user_id },
    select: { password_hash: true },
  })
  check(
    await bcrypt.compare(current_password, password_hash),
    'Kata sandi lama salah.',
    400,
  )
  check(
    current_password !== new_password,
    'Kata sandi baru harus berbeda dari yang lama.',
  )
  const nextHash = await bcrypt.hash(new_password, 12)
  const token = await db.$transaction(async (tx) => {
    const changed = await tx.user.updateMany({
      where: { user_id, password_hash },
      data: { password_hash: nextHash },
    })
    check(changed.count, 'Kata sandi sudah berubah. Masuk kembali.', 409)
    await tx.session.deleteMany({ where: { user_id } })
    return createSession(tx, user_id)
  })
  sendSession(res, token, req.user)
}
export async function updateProfile(req, res) {
  const data = profile.parse(req.body)
  res.json(
    await db.user.update({
      where: { user_id: req.user.user_id },
      data,
      select: fields,
    }),
  )
}
export async function signOut(req, res) {
  if (req.cookies.sttc) {
    await db.session.deleteMany({
      where: { token_hash: hashToken(req.cookies.sttc) },
    })
  }
  res.clearCookie('sttc', cookie).sendStatus(204)
}
export const access = (role) => async (req, res, next) => {
  if (!req.user) {
    const token = req.cookies.sttc
    check(
      typeof token === 'string' && /^[a-f0-9]{64}$/.test(token),
      'Silakan masuk kembali.',
      401,
    )
    const session = await db.session.findUnique({
      where: { token_hash: hashToken(token), expires_at: { gt: new Date() } },
      select: { user: { select: fields } },
    })
    check(session, 'Sesi berakhir. Silakan masuk kembali.', 401)
    req.user = session.user
  }
  check(!role || req.user.role === role, 'Akses ditolak.', 403)
  next()
}
export const admin = access('admin'),
  student = access('mahasiswa')
