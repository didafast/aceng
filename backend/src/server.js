import { startExpiry } from './jobs.js'
import { app } from './app.js'
import { db } from './db.js'
import { expire } from './services/circulation.js'
await db.$connect()
await expire()
const task = startExpiry()
const port = Number(process.env.PORT || 4000)
const http = app.listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log('API STTC berjalan di port', port),
)
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () => {
    task.stop()
    http.close(() => db.$disconnect())
  })
