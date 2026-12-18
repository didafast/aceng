import { db, check, policy, person } from '../db.js'
export const active = ['pending', 'confirmed']
export const relations = { book: true, user: { select: person } }
export const jakartaDay = (date) =>
  new Date(+date + 7 * 3600000).toISOString().slice(0, 10)
export function schedule({ date, hour }, rules, now = new Date()) {
  const pickup_at = new Date(
    `${date}T${String(hour).padStart(2, '0')}:00:00+07:00`,
  )
  check(
    Number.isFinite(+pickup_at) &&
      jakartaDay(pickup_at) === date &&
      pickup_at > now,
    'Pilih jadwal pengambilan yang akan datang.',
  )
  check(
    hour >= rules.open && hour < rules.close,
    'Jam pengambilan di luar jam layanan.',
  )
  const minutes = Math.min(rules.grace, (rules.close - hour) * 60)
  return { pickup_at, pickup_deadline: new Date(+pickup_at + minutes * 60000) }
}
export async function nextCode(tx) {
  const [{ serial }] =
    await tx.$queryRaw`SELECT nextval('booking_serial') AS serial`
  return (
    'RES-' +
    jakartaDay(new Date()).slice(0, 7).replace('-', '') +
    '-' +
    String(serial).padStart(3, '0')
  )
}
export const usage = (tx, user_id) =>
  tx.reservation.count({ where: { user_id, status: { in: active } } })
export async function reserve(user_id, input) {
  return db.$transaction(async (tx) => {
    // Serialisasi kuota per pemesan, termasuk untuk dua judul berbeda.
    await tx.$queryRaw`SELECT user_id FROM users WHERE user_id=${user_id} FOR UPDATE`
    const rules = await policy(tx)
    check(
      (await usage(tx, user_id)) < rules.quota,
      'Kuota reservasi aktif sudah penuh.',
      409,
    )
    const { book_id, notes } = input
    const locked = await tx.book.updateMany({
      where: { book_id, available_copies: { gt: 0 } },
      data: { available_copies: { decrement: 1 } },
    })
    check(locked.count, 'Stok habis. Silakan cek ketersediaan kembali.', 409)
    return tx.reservation.create({
      data: {
        user_id,
        book_id,
        notes,
        ...schedule(input, rules),
        booking_code: await nextCode(tx),
      },
    })
  })
}
export async function change(booking_code, target, actor, nim) {
  return db.$transaction(async (tx) => {
    const [row] =
      await tx.$queryRaw`SELECT * FROM reservations WHERE booking_code=${booking_code} FOR UPDATE`
    check(
      row && (target !== 'cancelled' || row.user_id === actor),
      'Tiket tidak ditemukan.',
      404,
    )
    const expected = target === 'returned' ? 'confirmed' : 'pending'
    if (target === 'expired' && row.status !== 'pending') return
    check(
      row.status === expected,
      'Status tiket sudah berubah. Muat ulang data.',
      409,
    )
    const now = new Date()
    const overdue = expected === 'pending' && row.pickup_deadline <= now
    if (target === 'expired' && !overdue) return
    const status = overdue ? 'expired' : target
    const data = { status }
    if (status === 'confirmed') {
      const user = await tx.user.findUniqueOrThrow({
        where: { user_id: row.user_id },
      })
      check(user.nim_nip === nim, 'NIM tidak cocok dengan pemesan.', 409)
      Object.assign(data, { confirmed_at: now, confirmed_by: actor })
    } else {
      if (status === 'returned') data.returned_at = now
      await tx.book.update({
        where: { book_id: row.book_id },
        data: { available_copies: { increment: 1 } },
      })
    }
    return tx.reservation.update({ where: { booking_code }, data })
  })
}
export async function expire() {
  const rows = await db.reservation.findMany({
    where: { status: 'pending', pickup_deadline: { lte: new Date() } },
    select: { booking_code: true },
  })
  for (const row of rows) await change(row.booking_code, 'expired')
}
