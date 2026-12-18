import cron from 'node-cron'
import { expire } from './services/circulation.js'
import { db } from './db.js'
export function startExpiry(pattern = '* * * * *') {
  return cron.schedule(
    pattern,
    async () => {
      await expire().catch((e) =>
        console.error('Gagal memeriksa tenggat', e.code),
      )
      await db.session
        .deleteMany({ where: { expires_at: { lte: new Date() } } })
        .catch((e) => console.error('Gagal membersihkan sesi', e.code))
    },
    { timezone: 'Asia/Jakarta', noOverlap: true },
  )
}
