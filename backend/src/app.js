import { resolve } from 'node:path'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { ZodError } from 'zod'
import { db, check } from './db.js'
import {
  signIn,
  signOut,
  register,
  updateProfile,
  updatePassword,
  limit,
  access,
} from './auth.js'
import catalog from './routes/catalog.js'
import tickets from './routes/tickets.js'

export const app = express()
const origin = process.env.WEB_ORIGIN || 'http://localhost:5173'
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
app.use(
  helmet(),
  cors({ origin, credentials: true }),
  cookieParser(),
  express.json({ limit: '32kb' }),
)
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (!['GET', 'HEAD'].includes(req.method)) {
    check(
      !req.headers.origin || req.headers.origin === origin,
      'Asal permintaan ditolak.',
      403,
    )
    check(req.get('X-STTC') === '1', 'Header permintaan tidak valid.', 403)
  }
  next()
})
app.use('/api/uploads', express.static('uploads', { fallthrough: false }))
app.get('/api/health', async (req, res) => {
  await db.$queryRaw`SELECT 1`
  res.json({ ok: true })
})
app.post('/api/login', limit(), signIn)
app.post('/api/register', limit(), register)
app.post('/api/logout', signOut)
app.get('/api/me', access(), (req, res) => res.json(req.user))
app.patch('/api/me', access(), updateProfile)
app.put('/api/me/password', access(), limit(), updatePassword)
app.use('/api', catalog, tickets)
if (process.env.SERVE_WEB === '1') {
  const site = resolve('../frontend/dist')
  app.use(express.static(site))
  app.get('/{*route}', (req, res, next) =>
    req.path.startsWith('/api/')
      ? next()
      : res.sendFile(resolve(site, 'index.html')),
  )
}
app.use((req, res) =>
  res.status(404).json({ message: 'Alamat tidak ditemukan.' }),
)
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  const known = {
    P2002: [409, 'Data unik sudah digunakan. Periksa nama atau ISBN.'],
    P2003: [
      409,
      'Data masih terhubung dengan koleksi atau riwayat. Periksa kategori dan buku.',
    ],
    P2025: [404, 'Data tidak ditemukan.'],
    LIMIT_FILE_SIZE: [413, 'Maksimal ukuran gambar 2 MB.'],
  }
  let [status, message] = known[error.code] || []
  if (error instanceof ZodError) {
    status = 400
    const issue = error.issues[0]
    message =
      issue.code === 'custom' ||
      issue.message.startsWith('ISBN') ||
      issue.message.startsWith('Periksa')
        ? issue.message
        : 'Periksa kembali isian formulir dan format data.'
  } else if (error.http) {
    status = error.http
    message = error.message
  } else if (!status && (error.name === 'MulterError' || error.status < 500)) {
    status = error.status || 400
    message = 'Permintaan tidak valid.'
  }
  if (!status) console.error(error.name, error.code || 'SERVER_ERROR')
  res
    .status(status || 500)
    .json({ message: message || 'Terjadi gangguan pada server.' })
})
