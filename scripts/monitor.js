import { appendFileSync, mkdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'
process.chdir('backend')
const { isolate } = await import('../backend/tests/isolated.js')
const clean = await isolate()
const origin = 'http://127.0.0.1:5190'
process.env.SERVE_WEB = '1'
process.env.WEB_ORIGIN = origin
const { app } = await import('../backend/src/app.js')
const { startExpiry } = await import('../backend/src/jobs.js')
const { db } = await import('../backend/src/db.js')
const { jakartaDay } = await import('../backend/src/services/circulation.js')
const server = app.listen(5190, '127.0.0.1')
const task = startExpiry()
const begin = Date.now(),
  step = 300000,
  periods = 288
mkdirSync('../docs', { recursive: true })
const path = '../docs/availability-' + begin + '.csv'
appendFileSync(path, 'scheduled_utc,checked_utc,result,ms\n')
let cookie = ''
async function call(route, data) {
  const result = await fetch(origin + route, {
    method: data ? 'POST' : 'GET',
    headers: {
      'X-STTC': '1',
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: cookie,
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
  })
  if (!result.ok) throw Error(route + ' HTTP ' + result.status)
  if (result.headers.has('set-cookie'))
    cookie = result.headers.get('set-cookie').split(';')[0]
  return route === '/katalog' ? result.text() : result.json()
}
async function probe() {
  assert.ok((await call('/katalog')).includes('id="root"'))
  assert.ok((await call('/api/books')).items.length)
  await call('/api/login', {
    nim_nip: '20260001',
    password: process.env.DEMO_PASSWORD,
  })
  const data = await call('/api/reservations', {
    book_id: 25,
    date: jakartaDay(new Date(Date.now() + 86400000)),
    hour: 10,
  })
  assert.equal(
    (await call('/api/reservations/' + data.booking_code + '/cancel', {}))
      .status,
    'cancelled',
  )
}
try {
  await once(server, 'listening')
  for (let i = 0; i <= periods; i++) {
    const due = begin + i * step
    await delay(Math.max(0, due - Date.now()))
    const start = Date.now()
    let result = 'OK'
    if (start - due > 60000) result = 'MISSED'
    else
      try {
        await probe()
      } catch (e) {
        result = 'FAIL ' + e.message.replace(/[\r\n,]/g, ' ')
      }
    const line = [
      new Date(due).toISOString(),
      new Date(start).toISOString(),
      result,
      Date.now() - start,
    ].join(',')
    appendFileSync(path, line + '\n')
    console.log(line)
  }
} finally {
  task.stop()
  server.close()
  await db.$disconnect()
  await clean()
}
