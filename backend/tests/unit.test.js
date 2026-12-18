import test from 'node:test'
import assert from 'node:assert/strict'
import { schedule, jakartaDay } from '../src/services/circulation.js'
import { settings, reservation } from '../src/validators.js'
const rules = { open: 8, close: 16, grace: 120, quota: 3 },
  date = '2026-12-21'
test('Tanggal WIB dan batas tutup', () => {
  assert.equal(jakartaDay(new Date('2026-12-20T17:00:00Z')), date)
  for (const [hour, end] of [
    [10, 12],
    [15, 16],
  ]) {
    const result = schedule({ hour, date }, rules, new Date(0))
    assert.equal(
      +result.pickup_deadline,
      +new Date(date + 'T' + end + ':00:00+07:00'),
    )
  }
})
test('Tolak jadwal lampau, di luar layanan, tanggal palsu, dan kuota nol', () => {
  for (const hour of [7, 16])
    assert.throws(() => schedule({ hour, date }, rules, new Date(0)))
  assert.throws(() =>
    schedule({ date, hour: 10 }, rules, new Date('2026-12-21T03:00:00Z')),
  )
  assert.throws(() =>
    reservation.parse({ date: '2026-02-30', hour: 10, book_id: 1 }),
  )
  assert.throws(() => settings.parse({ ...rules, quota: 0 }))
})
